<?php

namespace App\Services;

use App\Exceptions\Domain\InvalidOrderTransition;
use App\Exceptions\Domain\InvalidPaymentTransition;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Repositories\Contracts\OrderRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;

/**
 * OrderService — دورة حياة الطلب والدفع + مقاييس لوحة التحكم.
 *
 * Business Rules (خادمية فقط — لا حالة يختارها العميل):
 * - انتقالات الحالة مُتحقق منها: pending→preparing→shipped→delivered؛
 *   cancelled من pending/preparing فقط؛ لا تغيير بعد delivered/cancelled.
 * - انتقالات الدفع: pending→awaiting_proof|verified|failed؛
 *   awaiting_proof→verified|failed؛ verified→refunded؛ failed/refunded طرفية.
 * - التحقق من الدفع يضبط verified_by/verified_at + يزامن order.payment_status.
 * - الإيراد = SUM(total) مستثنيًا cancelled (قرار موثّق في التصميم §1.2/§8).
 * - كل تغيير حالة + تدقيقه داخل معاملة واحدة (المعاملة الحرجة رقم 2 — التصميم §3.2).
 *
 * الأمان:
 * - لا Authorization هنا (Policies لاحقًا) — لكن findOwnedBy يستقبل userId
 *   من السياق المصادق عليه فقط، ويعيد null إن لم يملك الطلب.
 * - لا HTTP — ip_address/user_agent يمررهما الـController للتدقيق.
 */
class OrderService
{
    /** خريطة الانتقالات المسموحة لحالة الطلب. */
    private const ORDER_TRANSITIONS = [
        'pending' => ['preparing', 'cancelled'],
        'preparing' => ['shipped', 'cancelled'],
        'shipped' => ['delivered'],
        'delivered' => [],
        'cancelled' => [],
    ];

    /** خريطة الانتقالات المسموحة لحالة الدفع. */
    private const PAYMENT_TRANSITIONS = [
        'pending' => ['awaiting_proof', 'verified', 'failed'],
        'awaiting_proof' => ['verified', 'failed'],
        'verified' => ['refunded'],
        'failed' => [],
        'refunded' => [],
    ];

    /** حالات الطلب التي تُعد إيرادًا (مستبعد: cancelled). */
    public const REVENUE_STATUSES = ['pending', 'preparing', 'shipped', 'delivered'];

    public function __construct(
        private readonly OrderRepositoryInterface $orders,
        private readonly AuditLogService $audit,
    ) {
    }

    /**
     * تغيير حالة طلب بعد التحقق من انتقال الحالة المسموح (المعاملة الحرجة رقم 2).
     *
     * @param  array<string, mixed>  $context  ip_address/user_agent للتدقيق (اختياري من الـController)
     */
    public function changeStatus(int $orderId, string $newStatus, ?int $actorId = null, string $actorRole = 'admin', array $context = []): Order
    {
        return DB::transaction(function () use ($orderId, $newStatus, $actorId, $actorRole, $context) {
            $order = Order::whereKey($orderId)->lockForUpdate()->first();
            if (! $order) {
                throw (new ModelNotFoundException())->setModel(Order::class, [$orderId]);
            }
            $oldStatus = $order->status;

            if ($oldStatus === $newStatus) {
                return $order; // no-op — إعادة اختيار نفس الحالة من القائمة
            }

            $allowed = self::ORDER_TRANSITIONS[$oldStatus] ?? [];
            if (! in_array($newStatus, $allowed, true)) {
                throw new InvalidOrderTransition("Cannot change order status from {$oldStatus} to {$newStatus}.");
            }

            $order->forceFill(['status' => $newStatus])->save();

            // استعادة المخزون المتتبع عند إلغاء الطلب
            if ($newStatus === 'cancelled') {
                $order->loadMissing('items');
                foreach ($order->items as $item) {
                    if ($item->product_id !== null && $item->quantity > 0) {
                        Product::where('id', $item->product_id)
                            ->whereNotNull('stock_quantity')
                            ->increment('stock_quantity', (int) $item->quantity);
                    }
                }
            }

            $this->audit->record(
                'order.status_changed',
                'order',
                $order->id,
                ['status' => $oldStatus, 'order_number' => $order->order_number],
                ['status' => $newStatus, 'order_number' => $order->order_number],
                $actorId,
                $actorRole,
                $context['ip_address'] ?? null,
                $context['user_agent'] ?? null,
            );

            return $order->fresh();
        });
    }

    /** إلغاء طلب (اختصار موثّق لـ changeStatus مع التحقق من الانتقال). */
    public function cancel(int $orderId, ?int $actorId = null, array $context = []): Order
    {
        return $this->changeStatus($orderId, 'cancelled', $actorId, 'admin', $context);
    }

    /**
     * تغيير حالة دفع بعد التحقق من الانتقال المسموح.
     * عند الانتقال إلى verified: يُضبط verified_by/verified_at وتُزامَن حالة دفع الطلب.
     */
    public function changePaymentStatus(int $paymentId, string $newStatus, ?int $actorId = null, string $actorRole = 'admin', array $context = []): Payment
    {
        return DB::transaction(function () use ($paymentId, $newStatus, $actorId, $actorRole, $context) {
            $payment = Payment::with('order')->whereKey($paymentId)->lockForUpdate()->first();
            if (! $payment) {
                throw (new ModelNotFoundException())->setModel(Payment::class, [$paymentId]);
            }
            $oldStatus = $payment->status;

            if ($oldStatus === $newStatus) {
                return $payment;
            }

            $allowed = self::PAYMENT_TRANSITIONS[$oldStatus] ?? [];
            if (! in_array($newStatus, $allowed, true)) {
                throw new InvalidPaymentTransition("Cannot change payment status from {$oldStatus} to {$newStatus}.");
            }

            $updates = ['status' => $newStatus];
            if ($newStatus === 'verified') {
                $updates['verified_by'] = $actorId;
                $updates['verified_at'] = now();
            }
            $payment->forceFill($updates)->save();

            $order = $payment->order;
            if ($order && $order->payment_status !== $newStatus) {
                $order->forceFill(['payment_status' => $newStatus])->save();
            }

            $this->audit->record(
                'payment.status_changed',
                'payment',
                $payment->id,
                ['status' => $oldStatus, 'method' => $payment->method],
                ['status' => $newStatus, 'method' => $payment->method],
                $actorId,
                $actorRole,
                $context['ip_address'] ?? null,
                $context['user_agent'] ?? null,
            );

            return $payment->fresh();
        });
    }

    /**
     * التحقق من إثبات دفع (أدمن): awaiting_proof → verified.
     * verifierId = المستخدم المصادق عليه (يُمرره الـController من auth()->id()).
     */
    public function verifyPayment(int $paymentId, int $verifierId, array $context = []): Payment
    {
        return $this->changePaymentStatus($paymentId, 'verified', $verifierId, 'admin', $context);
    }

    /** طلب يملكه مستخدم محدد — يمرر الـController userId من auth()->id() فقط. */
    public function findOwnedByUser(int $userId, int $orderId): ?Order
    {
        return $this->orders->findOwnedBy($userId, $orderId);
    }

    /** فاتورة كاملة (عناصر + مدفوعات + كوبون + استهلاك) — تُبنى من الـSnapshots المخزنة. */
    public function getInvoice(int $orderId): Order
    {
        $order = $this->orders->findWithRelations($orderId, ['items', 'payments', 'coupon', 'redemption']);
        if (! $order) {
            throw (new ModelNotFoundException())->setModel(Order::class, $orderId);
        }

        return $order;
    }

    public function paginateByUser(int $userId, int $perPage = 20): LengthAwarePaginator
    {
        return $this->orders->paginateByUser($userId, $perPage);
    }

    public function paginateAdmin(array $filters, int $perPage = 20): LengthAwarePaginator
    {
        return $this->orders->paginateAdmin($filters, $perPage);
    }

    /** مقاييس لوحة التحكم — الإيراد مستثنيًا الملغي (قرار التصميم §1.2). */
    public function dashboardMetrics(): array
    {
        return [
            'statusCounts' => $this->orders->statusCounts(),
            'revenue' => $this->orders->sumTotalByStatuses(self::REVENUE_STATUSES) ?? '0.00',
            'totalOrders' => $this->orders->count(),
            'latestOrders' => $this->orders->latestForDashboard(5),
        ];
    }

    public function find(int $orderId): Order
    {
        $order = $this->orders->find($orderId);
        if (! $order) {
            throw (new ModelNotFoundException())->setModel(Order::class, $orderId);
        }

        return $order;
    }

    private function findPayment(int $paymentId): Payment
    {
        $payment = Payment::find($paymentId);
        if (! $payment) {
            throw (new ModelNotFoundException())->setModel(Payment::class, $paymentId);
        }

        return $payment;
    }
}
