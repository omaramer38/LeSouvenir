<?php

namespace App\Repositories;

use App\Models\Order;
use App\Repositories\Contracts\OrderRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

/**
 * OrderRepository — Data Access فقط.
 * لا Business Logic (انتقالات الحالة/التحقق من الدفع = Service)، لا Authorization.
 */
class OrderRepository implements OrderRepositoryInterface
{
    public function find(int $id): ?Order
    {
        return Order::find($id);
    }

    public function findWithRelations(int $id, array $relations = []): ?Order
    {
        return Order::with($relations)->find($id);
    }

    public function findByNumber(string $orderNumber): ?Order
    {
        return Order::where('order_number', $orderNumber)->first();
    }

    public function findOwnedBy(int $userId, int $orderId): ?Order
    {
        return Order::where('id', $orderId)->where('user_id', $userId)->first();
    }

    public function paginateAdmin(array $filters, int $perPage = 20): LengthAwarePaginator
    {
        return Order::query()
            // عناصر الطلب + الدفعات لعرض/طباعة الفاتورة من لوحة الأدمن (بلا N+1)
            ->with(['items', 'payments'])
            ->when(! empty($filters['search']), function ($query) use ($filters) {
                $term = '%'.$filters['search'].'%';
                $query->where(function ($q) use ($term) {
                    $q->where('order_number', 'like', $term)
                        ->orWhere('customer_name', 'like', $term)
                        ->orWhere('customer_email', 'like', $term)
                        ->orWhere('city', 'like', $term)
                        ->orWhere('governorate_name', 'like', $term);
                });
            })
            ->when(! empty($filters['status']), fn ($query) => $query->where('status', $filters['status']))
            ->orderByDesc('placed_at')
            ->paginate($perPage);
    }

    public function paginateByUser(int $userId, int $perPage = 20): LengthAwarePaginator
    {
        return Order::where('user_id', $userId)
            ->with(['items', 'payments.order'])
            ->orderByDesc('placed_at')
            ->paginate($perPage);
    }

    public function latestForDashboard(int $limit = 5): Collection
    {
        return Order::with('items')
            ->orderByDesc('placed_at')
            ->limit($limit)
            ->get();
    }

    public function statusCounts(): Collection
    {
        return Order::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->get();
    }

    public function sumTotalByStatuses(array $statuses): ?string
    {
        if ($statuses === []) {
            return null;
        }

        return Order::whereIn('status', $statuses)->sum('total');
    }

    public function count(): int
    {
        return Order::count();
    }
}
