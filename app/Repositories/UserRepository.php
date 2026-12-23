<?php

namespace App\Repositories;

use App\Models\User;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * UserRepository — Data Access فقط.
 * لا مصادقة/صلاحيات هنا — فقط استعلامات (المصادقة = Laravel Auth، الصلاحيات = Policies لاحقًا).
 */
class UserRepository implements UserRepositoryInterface
{
    public function find(int $id): ?User
    {
        return User::find($id);
    }

    public function findByEmail(string $email): ?User
    {
        return User::where('email', $email)->first();
    }

    public function paginateCustomers(?string $search, int $perPage = 20): LengthAwarePaginator
    {
        return User::where('role', 'customer')
            // إحصاءات الطلبات للوحة الأدمن (AdminCustomers) — بلا N+1
            ->withCount('orders as orders_count')
            ->withSum(['orders as total_spent' => fn ($q) => $q->where('status', '!=', 'cancelled')], 'total')
            ->when($search !== null && $search !== '', function ($query) use ($search) {
                $term = '%'.$search.'%';
                $query->where(function ($q) use ($term) {
                    $q->where('name', 'like', $term)
                        ->orWhere('email', 'like', $term)
                        ->orWhere('phone', 'like', $term);
                });
            })
            ->orderByDesc('created_at')
            ->paginate($perPage);
    }

    public function countCustomers(): int
    {
        return User::where('role', 'customer')->count();
    }
}
