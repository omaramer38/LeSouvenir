<?php

namespace App\Services;

use App\Exceptions\Domain\InsufficientStock;
use App\Exceptions\Domain\InvalidCoupon;
use App\Exceptions\Domain\ProductUnavailable;
use App\Mail\NewOrderAdminNotification;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\CouponRedemption;
use App\Models\Setting;
use App\Models\User;
use App\Repositories\Contracts\CouponRepositoryInterface;
use App\Repositories\Contracts\ProductRepositoryInterface;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

/**
 * CheckoutService — المعاملة الحرجة رقم 1 (التصميم §3.2): إنشاء الطلب كاملًا.
 *
 * 🔒 معاملة واحدة شاملة: أي فشل في أي خطوة = ROLLBACK كامل، لا حالة جزئية أبدًا.
 *   لا طلب بلا عناصر، لا كوبون مستهلك بلا طلب، لا مخزون منقوص بلا طلب.
 *
 * الأمان (Non-Negotiable):
 * - لا يُقبل user_id/total/subtotal/discount/shipping/unit_price/status/payment_status
 *   من العميل إطلاقًا — كل المجاميع تُحسب خادميًا من أسعار الـDB المقفولة.
 * - user_id يأتي من السياق المصادق عليه (auth()->id()) في الـController لاحقًا — معامل هنا.
 * - proof_path يُعتبر قيمة صادرة عن طبقة الرفع/التخزين (مُتحقق منها هناك) — الـService
 *   يرفض أي مسار يبدو غير موثوق (traversal / data-URL / URL مطلق / امتداد غير صورة).
 * - المخزون: تحديث ذرّي مشروط (compare-and-set) — لا بيع زائد ولا مخزون سالب.
 * - الكوبون: استهلاك ذرّي مشروط + قيد UNIQUE(order_id) في coupon_redemptions.
 */
class CheckoutService
{
    private const PAYMENT_METHODS = ['instapay', 'vodafone'];

    private const PROOF_REQUIRED_METHODS = ['instapay', 'vodafone'];

    /** نمط مسار إثبات الدفع: مسار نسبي بامتداد صورة فقط (لا data-URL/URL/مسارات مطلقة). */
    private const PROOF_PATH_PATTERN = '/^[a-zA-Z0-9_\-]+(?:\/[a-zA-Z0-9_\-]+)*\.(?:jpg|jpeg|png|webp)$/';

    public function __construct(
        private readonly ProductRepositoryInterface $products,
        private readonly CouponRepositoryInterface $coupons,
        private readonly CouponService $couponService,
        private readonly AuditLogService $audit,
        private readonly MailConfigService $mailConfig,
    ) {
    }

    /**
     * تنفيذ الطلب — خطوات التصميم §3.2 بالترتيب داخل DB::transaction واحدة.
     *
     * @param  array<int, array{product_id: int, quantity: int, scent_name?: string|null}>  $items
     * @param  array{name: string, email?: string|null, phone?: string|null, secondary_phone?: string|null, city?: string|null, district?: string|null, street_address?: string|null}  $customer
     */
    public function checkout(
        array $items,
        array $customer,
        string $paymentMethod,
        ?string $governorateName = null,
        ?string $couponCode = null,
        ?string $proofPath = null,
        ?string $notes = null,
        ?int $userId = null,
        ?string $idempotencyKey = null,
    ): Order {
        // تحقق سريع من المدخلات (لا Business Logic — منع البيانات الخبيثة فقط)
        $this->assertValidInput($items, $customer, $paymentMethod, $proofPath);

        if ($idempotencyKey !== null && trim($idempotencyKey) !== '') {
            $existingPayment = Payment::where('idempotency_key', mb_substr(trim($idempotencyKey), 0, 100))->first();
            if ($existingPayment?->order) {
                return $existingPayment->order->fresh(['items', 'payments', 'coupon', 'redemption']);
            }
        }

        $order = DB::transaction(function () use ($items, $customer, $paymentMethod, $governorateName, $couponCode, $proofPath, $notes, $userId, $idempotencyKey) {
            // 1) قفل صفوف المنتجات (SELECT ... FOR UPDATE) — أسعار ومخزون متسقان
            if (in_array($paymentMethod, self::PROOF_REQUIRED_METHODS, true)) {
                $this->assertProofNotReused($proofPath);
            }
            $productIds = array_values(array_unique(array_column($items, 'product_id')));
            $lockedProducts = $this->products->findByIdsForUpdate($productIds);
            $lockedProducts->load(['collections', 'scents']);

            // 2) تحقق من وجود المنتجات والكميات
            $this->assertProductsAvailable($items, $lockedProducts);

            // 3+4) حساب الأسعار والمجاميع خادميًا من أسعار الـDB المقفولة
            [$subtotalCents, $priceCentsMap] = $this->computeSubtotal($items, $lockedProducts);

            // 5) التحقق من الكوبون (على الصف المقفول FOR UPDATE)
            $coupon = null;
            $discountCents = 0;
            if ($couponCode !== null && trim($couponCode) !== '') {
                $coupon = $this->coupons->findActiveByCodeForUpdate(trim($couponCode));
                if (! $coupon) {
                    throw new InvalidCoupon('This discount code is invalid.');
                }
                $cartProductIds = $lockedProducts->pluck('id')->all();
                $cartCollectionIds = $lockedProducts->flatMap(fn ($p) => $p->collections->pluck('id'))->unique()->values()->all();
                $this->couponService->assertValidCoupon($coupon, $subtotalCents, $cartProductIds, $cartCollectionIds);
                $discountCents = $this->couponService->computeEligibleDiscountCents($coupon, $lockedProducts, $items);
            }

            // 6) الشحن: يُحسب حد الشحن المجاني على الصافي بعد الخصم (subtotal - discount)
            $netSubtotalCents = max(0, $subtotalCents - $discountCents);
            $shippingCents = $this->computeShipping($netSubtotalCents, $governorateName);

            // 7) الإجمالي = max(0, subtotal − discount + shipping)
            $totalCents = max(0, $subtotalCents - $discountCents + $shippingCents);

            // 8) خصم المخزون الذرّي المشروط لكل منتج — أي فشل = ROLLBACK
            foreach ($items as $item) {
                if (! $this->products->decrementStockQuantity((int) $item['product_id'], (int) $item['quantity'])) {
                    throw new InsufficientStock('Not enough stock for one or more products.', (int) $item['product_id']);
                }
            }

            // 9) استهلاك الكوبون الذرّي المشروط — فشل (بلغ الحد) = ROLLBACK
            if ($coupon !== null && ! $this->coupons->incrementUsedCount($coupon->id)) {
                throw new InvalidCoupon('This discount code has reached its usage limit.');
            }

            // 10) إنشاء الطلب (Snapshots + مجاميع محسوبة خادميًا) — رقم متسلسل فريد
            $paymentStatus = in_array($paymentMethod, self::PROOF_REQUIRED_METHODS, true) ? 'awaiting_proof' : 'pending';
            $order = $this->createOrder($customer, $paymentMethod, $paymentStatus, $subtotalCents, $discountCents, $shippingCents, $totalCents, $coupon?->id, $governorateName, $notes, $userId);

            // 11) عناصر الطلب (Snapshots + unit_price/line_total خادمية)
            $this->createOrderItems($order->id, $items, $lockedProducts, $priceCentsMap);

            // 12) سجل الدفع (دورة حياة مستقلة — التصميم §2.2)
            $this->createPayment($order->id, $paymentMethod, $paymentStatus, $totalCents, $proofPath, $idempotencyKey);

            // 13) سجل استهلاك الكوبون (UNIQUE(order_id) يمنع المعالجة المزدوجة)
            if ($coupon !== null) {
                $this->createRedemption($coupon->id, $order->id, $userId, $discountCents, $customer);
            }

            // 14) التدقيق (داخل نفس المعاملة)
            $this->audit->record(
                'order.created',
                'order',
                $order->id,
                null,
                ['order_number' => $order->order_number, 'total' => $order->total, 'payment_method' => $paymentMethod, 'payment_status' => $paymentStatus],
                $userId,
                $userId !== null ? 'customer' : 'system',
            );

            return $order->fresh(['items', 'payments', 'coupon', 'redemption']);
        });

        $this->notifyAdminOfNewOrder($order);

        return $order;
    }

    /** إرسال إشعار بريد إلكتروني للأدمن عند تأكيد طلب جديد (لا يوقف الطلب عند فشل الـSMTP). */
    private function notifyAdminOfNewOrder(Order $order): void
    {
        try {
            $adminEmail = $this->mailConfig->getNotificationEmail()
                ?: (string) (User::where('role', 'admin')->value('email') ?? '');

            if ($adminEmail === '' || ! filter_var($adminEmail, FILTER_VALIDATE_EMAIL)) {
                return;
            }

            $this->mailConfig->applyFromSettings();
            Mail::to($adminEmail)->send(new NewOrderAdminNotification($order));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** إنشاء الطلب مع توليد order_number متسلسل آمن (LS-{id}). */
    private function createOrder(
        array $customer,
        string $paymentMethod,
        string $paymentStatus,
        int $subtotalCents,
        int $discountCents,
        int $shippingCents,
        int $totalCents,
        ?int $couponId,
        ?string $governorateName,
        ?string $notes,
        ?int $userId,
    ): Order {
        $order = new Order();
        $order->forceFill([
            // مؤقت فريد (ضمن VARCHAR(20)) أثناء المعاملة — يُستبدل فورًا بالرقم المتسلسل LS-{id}
            'order_number' => 'TMP-'.Str::lower(Str::random(12)),
            'user_id' => $userId,
            'status' => 'pending',
            'payment_method' => $paymentMethod,
            'payment_status' => $paymentStatus,
            'subtotal' => Money::fromCents($subtotalCents),
            'discount_amount' => Money::fromCents($discountCents),
            'shipping_cost' => Money::fromCents($shippingCents),
            'total' => Money::fromCents($totalCents),
            'coupon_id' => $couponId,
            'customer_name' => $customer['name'] ?? '',
            'customer_email' => $customer['email'] ?? null,
            'customer_phone' => $customer['phone'] ?? null,
            'customer_secondary_phone' => $customer['secondary_phone'] ?? null,
            'governorate_name' => $governorateName,
            'city' => $customer['city'] ?? null,
            'district' => $customer['district'] ?? null,
            'street_address' => $customer['street_address'] ?? null,
            'notes' => $notes !== null && trim($notes) !== '' ? trim($notes) : null,
        ]);
        $order->save();

        // الرقم المتسلسل: AUTO_INCREMENT يضمن التفرد حتى مع الطلبات المتزامنة (التصميم §2.2)
        $order->forceFill(['order_number' => 'LS-'.$order->id])->save();

        return $order;
    }

    private function createOrderItems(int $orderId, array $items, EloquentCollection $lockedProducts, array $priceCentsMap): void
    {
        foreach ($items as $item) {
            $product = $lockedProducts->firstWhere('id', (int) $item['product_id']);
            $unitPriceCents = $priceCentsMap[$product->id] ?? 0;
            $lineTotalCents = $unitPriceCents * (int) $item['quantity'];

            $orderItem = new OrderItem();
            $orderItem->forceFill([
                'order_id' => $orderId,
                'product_id' => $product->id,
                'product_name' => $product->name,
                'scent_name' => isset($item['scent_name']) && $item['scent_name'] !== '' ? (string) $item['scent_name'] : null,
                'customer_note' => isset($item['customer_note']) && trim((string) $item['customer_note']) !== ''
                    ? mb_substr(trim((string) $item['customer_note']), 0, 500)
                    : null,
                'unit_price' => Money::fromCents($unitPriceCents),
                'quantity' => (int) $item['quantity'],
                'line_total' => Money::fromCents($lineTotalCents),
                'image_path' => $product->image,
            ]);
            $orderItem->save();
        }
    }

    private function createPayment(int $orderId, string $method, string $status, int $amountCents, ?string $proofPath, ?string $idempotencyKey): void
    {
        $payment = new Payment();
        $payment->forceFill([
            'order_id' => $orderId,
            'method' => $method,
            'amount' => Money::fromCents($amountCents),
            'status' => $status,
            'proof_path' => in_array($method, self::PROOF_REQUIRED_METHODS, true) ? $proofPath : null,
            'idempotency_key' => $idempotencyKey !== null && $idempotencyKey !== '' ? mb_substr($idempotencyKey, 0, 100) : null,
        ]);
        $payment->save();
    }

    private function createRedemption(int $couponId, int $orderId, ?int $userId, int $amountCents, array $customer = []): void
    {
        // منع مبكر لـ UNIQUE(coupon_id, user_id) — القيد الفريد يبقى الحارس الأخير
        if ($userId !== null) {
            $alreadyUsed = CouponRedemption::where('coupon_id', $couponId)
                ->where('user_id', $userId)
                ->exists();
            if ($alreadyUsed) {
                throw new InvalidCoupon('This discount code has already been used by this account.');
            }
        } else {
            $email = isset($customer['email']) ? strtolower(trim((string) $customer['email'])) : '';
            $rawPhone = isset($customer['phone']) ? trim((string) $customer['phone']) : '';
            $normalizedPhone = $this->normalizePhone($rawPhone);

            if ($email !== '' || $normalizedPhone !== '') {
                $guestUsed = CouponRedemption::where('coupon_id', $couponId)
                    ->whereHas('order', function ($q) use ($email, $rawPhone, $normalizedPhone) {
                        $q->where(function ($inner) use ($email, $rawPhone, $normalizedPhone) {
                            if ($email !== '') {
                                $inner->orWhereRaw('LOWER(customer_email) = ?', [$email]);
                            }
                            if ($normalizedPhone !== '') {
                                // مقارنة مرنة لتفادي تخطي الكوبون بإضافة +20 / 0020 / مسافات / شرطات
                                $inner->orWhere('customer_phone', $rawPhone)
                                    ->orWhere('customer_phone', $normalizedPhone)
                                    ->orWhereRaw(
                                        "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(customer_phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '') IN (?, ?, ?)",
                                        [
                                            $normalizedPhone,
                                            '2'.$normalizedPhone,
                                            '002'.$normalizedPhone,
                                        ]
                                    );
                            }
                        });
                    })
                    ->exists();
                if ($guestUsed) {
                    throw new InvalidCoupon('This discount code has already been used with these contact details.');
                }
            }
        }

        $redemption = new CouponRedemption();
        $redemption->forceFill([
            'coupon_id' => $couponId,
            'order_id' => $orderId,
            'user_id' => $userId,
            'amount_applied' => Money::fromCents($amountCents),
        ]);
        $redemption->save();
    }

    /** توحيد صيغة رقم الهاتف (إزالة الرموز والمسافات و +20 / 0020 للرقم المصري). */
    public function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '0020') && strlen($digits) >= 13) {
            return '0'.substr($digits, 4);
        }
        if (str_starts_with($digits, '20') && strlen($digits) >= 12) {
            return '0'.substr($digits, 2);
        }

        return $digits;
    }

    /** حساب الشحن: تكلفة المحافظة النشطة، أو defaultShippingCost، أو 0 فوق حد الشحن المجاني. */
    private function computeShipping(int $subtotalCents, ?string $governorateName): int
    {
        $delivery = \App\Models\Setting::find('delivery')?->value ?? [];
        $freeShippingAbove = $delivery['freeShippingAbove'] ?? null;
        if ($freeShippingAbove !== null && $subtotalCents >= Money::toCents($freeShippingAbove)) {
            return 0;
        }

        if ($governorateName !== null && trim($governorateName) !== '') {
            $governorate = Governorate::where('is_active', true)
                ->where(fn ($q) => $q->where('name_en', $governorateName)->orWhere('name_ar', $governorateName))
                ->first();
            if ($governorate) {
                return Money::toCents($governorate->shipping_cost);
            }
        }

        return Money::toCents($delivery['defaultShippingCost'] ?? 0);
    }

    /** حساب subtotal من الأسعار المقفولة + خريطة سعر الوحدة لكل منتج. */
    private function computeSubtotal(array $items, EloquentCollection $lockedProducts): array
    {
        $subtotalCents = 0;
        $priceCentsMap = [];

        foreach ($items as $item) {
            $product = $lockedProducts->firstWhere('id', (int) $item['product_id']);
            $priceCents = Money::toCents($product->price);
            $priceCentsMap[$product->id] = $priceCents;
            $subtotalCents += $priceCents * (int) $item['quantity'];
        }

        return [$subtotalCents, $priceCentsMap];
    }

    private function assertProductsAvailable(array $items, EloquentCollection $lockedProducts): void
    {
        foreach ($items as $item) {
            $product = $lockedProducts->firstWhere('id', (int) $item['product_id']);
            if (! $product) {
                throw new ProductUnavailable('A product in your cart is no longer available.', (int) $item['product_id']);
            }
            if ((int) $item['quantity'] < 1) {
                throw new InvalidArgumentException('Quantity must be at least 1 for every item.');
            }
            // ممنوع البيع الزائد: الكمية المطلوبة تتجاوز المخزون المتتبع
            if ($product->stock_quantity !== null && $product->stock_quantity < (int) $item['quantity']) {
                throw new InsufficientStock('Not enough stock for one or more products.', $product->id);
            }
            if ($product->is_box && $product->box_items_count !== null && $product->box_items_count >= 2 && $product->scents->isNotEmpty()) {
                $this->assertValidBoxSelection($product, $item['scent_name'] ?? null);
            } elseif (isset($item['scent_name']) && is_string($item['scent_name']) && trim($item['scent_name']) !== '' && $product->scents->isNotEmpty()) {
                $requestedScent = mb_strtolower(trim($item['scent_name']));
                $validScent = $product->scents->contains(
                    fn ($s) => $s->is_active && mb_strtolower(trim((string) $s->name)) === $requestedScent
                );
                if (! $validScent) {
                    throw new InvalidArgumentException('The selected scent is not available for this product.');
                }
            }
        }
    }

    private function assertValidInput(array $items, array $customer, string $paymentMethod, ?string $proofPath): void
    {
        if ($items === []) {
            throw new InvalidArgumentException('Cart cannot be empty.');
        }
        if (! in_array($paymentMethod, self::PAYMENT_METHODS, true)) {
            throw new InvalidArgumentException('Unsupported payment method.');
        }
        $name = $customer['name'] ?? '';
        if (! is_string($name) || trim($name) === '' || mb_strlen(trim($name)) > 150) {
            throw new InvalidArgumentException('Customer name is required (max 150 chars).');
        }
        if (isset($customer['email']) && $customer['email'] !== null && mb_strlen((string) $customer['email']) > 255) {
            throw new InvalidArgumentException('Customer email is too long.');
        }

        if (in_array($paymentMethod, self::PROOF_REQUIRED_METHODS, true)) {
            $this->assertValidProofPath($proofPath);
        }
    }

    /**
     * تحقق دفاعي من مسار إثبات الدفع.
     * القاعدة: قيمة صادرة عن طبقة الرفع/التخزين (Storage) — هنا نرفض أي شيء قد يكون
     * مسارًا غير موثوق: traversal (..)، مسار مطلق، data-URL، URL، أو امتداد غير صورة.
     */
    private function assertValidProofPath(?string $proofPath): void
    {
        if ($proofPath === null || trim($proofPath) === '') {
            throw new InvalidArgumentException('A payment proof screenshot is required for this payment method.');
        }
        $path = trim($proofPath);
        if (str_contains($path, '..') || str_starts_with($path, '/') || str_contains($path, '\\')
            || str_contains($path, ':') || str_contains($path, '//')
            || ! preg_match(self::PROOF_PATH_PATTERN, $path)) {
            throw new InvalidArgumentException('Invalid payment proof path.');
        }

        if (! Storage::disk('local')->exists($path)) {
            throw new InvalidArgumentException('The uploaded payment proof file could not be found. Please upload it again.');
        }
    }

    /** فحص عدم إعادة استخدام إيصال الدفع داخل المعاملة لمنع الـ race condition. */
    private function assertProofNotReused(?string $proofPath): void
    {
        if ($proofPath === null || trim($proofPath) === '') {
            throw new InvalidArgumentException('A payment proof screenshot is required for this payment method.');
        }
        $path = trim($proofPath);
        if (Payment::where('proof_path', $path)->lockForUpdate()->exists()) {
            throw new InvalidArgumentException('This payment proof screenshot has already been used for another order.');
        }
    }

    /**
     * التحقق من اختيارات البوكس: يجب أن يطابق مجموع القطع المطلوب (box_items_count)
     * وأن تكون كل رائحة مختارة فعالة ومرتبطة بالمنتج.
     */
    private function assertValidBoxSelection(\App\Models\Product $product, mixed $rawScentName): void
    {
        if (! is_string($rawScentName) || trim($rawScentName) === '') {
            throw new InvalidArgumentException("Please select {$product->box_items_count} scent(s) for {$product->name}.");
        }

        // فصل الملاحظة الاختيارية إن وُجدت: "Vanilla ×2, Rose ×2 | Note: ..."
        $scentsPart = explode('| Note:', $rawScentName, 2)[0];
        $parts = array_filter(array_map('trim', explode(',', $scentsPart)), static fn ($p) => $p !== '');

        $activeScentNames = $product->scents
            ->filter(fn ($s) => $s->is_active)
            ->map(fn ($s) => mb_strtolower(trim((string) $s->name)))
            ->all();

        $totalPicked = 0;
        foreach ($parts as $part) {
            if (preg_match('/^(.+?)\s*[×x]\s*(\d+)$/u', $part, $m)) {
                $name = mb_strtolower(trim($m[1]));
                $count = (int) $m[2];
            } else {
                $name = mb_strtolower(trim($part));
                $count = 1;
            }

            if ($count < 1 || ! in_array($name, $activeScentNames, true)) {
                throw new InvalidArgumentException('One or more selected box scents are unavailable.');
            }
            $totalPicked += $count;
        }

        if ($totalPicked !== (int) $product->box_items_count) {
            throw new InvalidArgumentException("Please select exactly {$product->box_items_count} items for {$product->name}.");
        }
    }
}
