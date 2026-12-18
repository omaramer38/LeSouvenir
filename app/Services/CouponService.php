<?php

namespace App\Services;

use App\Exceptions\Domain\InvalidCoupon;
use App\Models\Coupon;
use App\Models\Product;
use App\Repositories\Contracts\CouponRepositoryInterface;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;

/**
 * CouponService — أكواد الخصم.
 *
 * المسؤولية:
 * - قواعد صلاحية الكوبون (نشط/لم ينتهِ/حد أدنى/نطاق/حد الاستخدام) — منطق مشترك
 *   يُستخدم في معاينة الخصم (validateForCheckout) وداخل معاملة الـCheckout
 *   (assertValidCoupon على الكوبون المقفول).
 * - CRUD الأدمن + مزامنة النطاقات (products/collections).
 *
 * الأمان:
 * - الاستهلاك (incrementUsedCount) ذرّي مشروط ويحدث حصريًا داخل معاملة الـCheckout
 *   (CouponRepository::incrementUsedCount) — وليس هنا.
 * - الحقول الحساسة للعداد (used_count) خارج $fillable في الـModel.
 * - العمليات المتعددة الجداول داخل DB::transaction مع تدقيق.
 */
class CouponService
{
    public function __construct(
        private readonly CouponRepositoryInterface $coupons,
        private readonly AuditLogService $audit,
    ) {
    }

    /**
     * قواعد الصلاحية المشتركة — تُنفَّذ على كائن Coupon محمّل.
     * تُستدعى من المعاينة ومن الـCheckout (على الكوبون المقفول FOR UPDATE).
     *
     * @param  array<int>  $cartProductIds      معرفات منتجات السلة
     * @param  array<int>  $cartCollectionIds   معرفات مجموعات منتجات السلة
     */
    public function assertValidCoupon(Coupon $coupon, int $subtotalCents, array $cartProductIds, array $cartCollectionIds): void
    {
        if (! $coupon->is_active) {
            throw new InvalidCoupon('This discount code is not active.');
        }

        if ($coupon->expires_at !== null && $coupon->expires_at->endOfDay()->lt(now())) {
            throw new InvalidCoupon('This discount code has expired.');
        }

        if ($coupon->usage_limit !== null && $coupon->used_count >= $coupon->usage_limit) {
            throw new InvalidCoupon('This discount code has reached its usage limit.');
        }

        if ($coupon->min_order !== null && $subtotalCents < Money::toCents($coupon->min_order)) {
            throw new InvalidCoupon('This discount code requires a minimum order value.');
        }

        if ($coupon->applies_to === 'products' && array_intersect($cartProductIds, $coupon->products->pluck('id')->all()) === []) {
            throw new InvalidCoupon("This discount code doesn't apply to the products in your cart.");
        }

        if ($coupon->applies_to === 'collections' && array_intersect($cartCollectionIds, $coupon->collections->pluck('id')->all()) === []) {
            throw new InvalidCoupon("This discount code doesn't apply to the items in your cart.");
        }
    }

    /**
     * التحقق من أن المنتج لا يجمع بين عرض/خصم حالي وكوبون خصم، وحساب قيمة الخصم
     * على المنتجات غير المخفضة المؤهلة فقط (منع تكديس الخصومات).
     *
     * @param  array<int, array{product_id: int, quantity: int}>  $items
     */
    public function computeEligibleDiscountCents(Coupon $coupon, EloquentCollection $products, array $items): int
    {
        $allowedProductIds = $coupon->applies_to === 'products' ? $coupon->products->pluck('id')->all() : null;
        $allowedCollectionIds = $coupon->applies_to === 'collections' ? $coupon->collections->pluck('id')->all() : null;

        $eligibleSubtotalCents = 0;
        $matchedSaleItem = false;

        foreach ($items as $item) {
            $product = $products->firstWhere('id', (int) $item['product_id']);
            if (! $product) {
                continue;
            }

            if ($allowedProductIds !== null && ! in_array($product->id, $allowedProductIds, true)) {
                continue;
            }
            if ($allowedCollectionIds !== null) {
                $productColIds = $product->collections->pluck('id')->all();
                if (array_intersect($productColIds, $allowedCollectionIds) === []) {
                    continue;
                }
            }

            if ($this->isProductOnSale($product)) {
                $matchedSaleItem = true;
                continue;
            }

            $eligibleSubtotalCents += Money::toCents($product->price) * (int) $item['quantity'];
        }

        if ($eligibleSubtotalCents === 0) {
            if ($matchedSaleItem) {
                throw new InvalidCoupon('Discount codes cannot be applied to products that are already on sale.');
            }
            throw new InvalidCoupon("This discount code doesn't apply to the items in your cart.");
        }

        return $coupon->type === 'percentage'
            ? Money::percentDiscount($eligibleSubtotalCents, $coupon->value)
            : Money::fixedDiscount($eligibleSubtotalCents, $coupon->value);
    }

    public function isProductOnSale(Product $product): bool
    {
        if ($product->discount_percent !== null && (float) $product->discount_percent > 0) {
            return true;
        }

        return $product->original_price !== null
            && Money::toCents($product->original_price) > Money::toCents($product->price);
    }

    /**
     * معاينة صلاحية كوبون (قبل إتمام الطلب — نقطة نهاية مستقبلية).
     * ملاحظة: لا قفل هنا (خارج معاملة) — التحقق النهائي يحدث داخل معاملة الـCheckout.
     */
    public function validateForCheckout(string $code, int $subtotalCents, array $cartProductIds, array $cartCollectionIds): Coupon
    {
        $coupon = $this->coupons->findByCode($code);
        if (! $coupon) {
            throw new InvalidCoupon('This discount code is invalid.');
        }
        $coupon->load(['products', 'collections']);

        $this->assertValidCoupon($coupon, $subtotalCents, $cartProductIds, $cartCollectionIds);

        return $coupon;
    }

    /**
     * إنشاء كوبون + مزامنة نطاقه (products/collections) في معاملة واحدة مع تدقيق.
     *
     * @param  array<int>  $productIds
     * @param  array<int>  $collectionIds
     */
    public function create(array $data, array $productIds = [], array $collectionIds = []): Coupon
    {
        return DB::transaction(function () use ($data, $productIds, $collectionIds) {
            $coupon = new Coupon();
            $coupon->fill($this->sanitizeData($data));
            $coupon->save();

            $coupon->products()->sync($productIds);
            $coupon->collections()->sync($collectionIds);

            $this->audit->record('coupon.created', 'coupon', $coupon->id, null, $this->auditable($coupon), null, 'admin');

            return $coupon->fresh(['products', 'collections']);
        });
    }

    /**
     * تحديث كوبون + مزامنة النطاق.
     *
     * @param  array<int>|null  $productIds      null = لا تغيير للنطاق
     * @param  array<int>|null  $collectionIds   null = لا تغيير للنطاق
     */
    public function update(int $id, array $data, ?array $productIds = null, ?array $collectionIds = null): Coupon
    {
        return DB::transaction(function () use ($id, $data, $productIds, $collectionIds) {
            $coupon = $this->find($id);
            $before = $this->auditable($coupon);

            $coupon->fill($this->sanitizeData($data));
            $coupon->save();

            if ($productIds !== null) {
                $coupon->products()->sync($productIds);
            }
            if ($collectionIds !== null) {
                $coupon->collections()->sync($collectionIds);
            }

            $this->audit->record('coupon.updated', 'coupon', $coupon->id, $before, $this->auditable($coupon), null, 'admin');

            return $coupon->fresh(['products', 'collections']);
        });
    }

    /** تفعيل/تعطيل كوبون. */
    public function setActive(int $id, bool $active): Coupon
    {
        return DB::transaction(function () use ($id, $active) {
            $coupon = $this->find($id);
            $before = $this->auditable($coupon);

            $coupon->forceFill(['is_active' => $active])->save();

            $this->audit->record('coupon.updated', 'coupon', $coupon->id, $before, $this->auditable($coupon), null, 'admin');

            return $coupon->fresh();
        });
    }

    /**
     * حذف كوبون. الـFK في coupon_redemptions هو ON DELETE CASCADE (التصميم §2.2) —
     * يُنفَّذ الحذف حسب التصميم، مع تسجيل تدقيق قبل الحذف.
     */
    public function delete(int $id): void
    {
        DB::transaction(function () use ($id) {
            $coupon = $this->find($id);

            $this->audit->record('coupon.deleted', 'coupon', $coupon->id, $this->auditable($coupon), null, null, 'admin');

            $coupon->products()->detach();
            $coupon->collections()->detach();
            $coupon->delete();
        });
    }

    public function find(int $id): Coupon
    {
        $coupon = $this->coupons->find($id);
        if (! $coupon) {
            throw (new ModelNotFoundException())->setModel(Coupon::class, $id);
        }

        return $coupon;
    }

    public function paginate(?string $search, int $perPage = 20): LengthAwarePaginator
    {
        return $this->coupons->paginateAdmin($search, $perPage);
    }

    /**
     * قبول حقول الكوبون الآمنة فقط + تحقق أساسي من النوع/القيمة
     * (التحقق الكامل لاحقًا في Form Requests — هنا نمنع البيانات الخبيثة فقط).
     */
    private function sanitizeData(array $data): array
    {
        $allowed = ['code', 'type', 'value', 'expires_at', 'usage_limit', 'min_order', 'applies_to', 'is_active'];

        $clean = [];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $clean[$field] = $data[$field];
            }
        }

        if (isset($clean['code'])) {
            $clean['code'] = mb_strtoupper(trim((string) $clean['code']));
            if ($clean['code'] === '' || mb_strlen($clean['code']) > 50) {
                throw new InvalidCoupon('Coupon code must be 1-50 characters.');
            }
        }

        if (isset($clean['type'])) {
            if (! in_array($clean['type'], ['percentage', 'fixed'], true)) {
                throw new InvalidCoupon('Coupon type must be percentage or fixed.');
            }
            if (isset($clean['value']) && $clean['type'] === 'percentage' && ((float) $clean['value'] <= 0 || (float) $clean['value'] > 100)) {
                throw new InvalidCoupon('Percentage value must be between 0 and 100.');
            }
        }

        if (isset($clean['applies_to']) && ! in_array($clean['applies_to'], ['all', 'products', 'collections'], true)) {
            throw new InvalidCoupon('applies_to must be all, products or collections.');
        }

        if (isset($clean['usage_limit']) && (int) $clean['usage_limit'] < 0) {
            throw new InvalidCoupon('usage_limit cannot be negative.');
        }

        return $clean;
    }

    /** لقطة آمنة للكوبون للتدقيق (بدون used_count? — العداد ليس سرًا، يُضمَّن). */
    private function auditable(Coupon $coupon): array
    {
        return [
            'code' => $coupon->code,
            'type' => $coupon->type,
            'value' => $coupon->value,
            'applies_to' => $coupon->applies_to,
            'is_active' => $coupon->is_active,
            'expires_at' => $coupon->expires_at?->toDateString(),
            'usage_limit' => $coupon->usage_limit,
            'min_order' => $coupon->min_order,
        ];
    }
}
