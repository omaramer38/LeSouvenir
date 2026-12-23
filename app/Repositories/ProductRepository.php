<?php

namespace App\Repositories;

use App\Models\Product;
use App\Repositories\Contracts\ProductRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

/**
 * ProductRepository — Data Access فقط (Eloquent, Parameterized, بلا Raw SQL).
 * لا Business Logic (الخصومات/التوفر = Service)، لا Authorization.
 */
class ProductRepository implements ProductRepositoryInterface
{
    public function find(int $id): ?Product
    {
        return Product::find($id);
    }

    public function findBySlug(string $slug): ?Product
    {
        return Product::where('slug', $slug)->first();
    }

    public function findWithRelations(int $id, array $relations = []): ?Product
    {
        return Product::with($relations)->find($id);
    }

    public function findBySlugWithRelations(string $slug, array $relations = []): ?Product
    {
        return Product::with($relations)
            ->withCount(['reviews as reviews_count' => fn ($q) => $q->where('status', 'approved')])
            ->withAvg(['reviews as rating' => fn ($q) => $q->where('status', 'approved')], 'rating')
            ->where('slug', $slug)
            ->first();
    }

    public function findByIdsForUpdate(array $ids): Collection
    {
        return Product::whereIn('id', $ids)->lockForUpdate()->get();
    }

    public function paginateStorefront(array $filters, int $perPage = 12): LengthAwarePaginator
    {
        return Product::query()
            // تجميعات التقييمات المعتمدة (rating/reviews_count) — لعرض المتجر بلا N+1
            ->withCount(['reviews as reviews_count' => fn ($q) => $q->where('status', 'approved')])
            ->withAvg(['reviews as rating' => fn ($q) => $q->where('status', 'approved')], 'rating')
            // علاقات العرض المطلوبة من الـFrontend (البطاقات/التفاصيل) بلا N+1
            ->with(['category', 'scents', 'collections', 'images'])
            ->when(! empty($filters['categorySlug']), function ($query) use ($filters) {
                $query->whereHas('category', fn ($q) => $q->where('slug', $filters['categorySlug']));
            })
            ->when(! empty($filters['collectionSlug']), function ($query) use ($filters) {
                $query->whereHas('collections', fn ($q) => $q->where('slug', $filters['collectionSlug']));
            })
            ->when(! empty($filters['search']), function ($query) use ($filters) {
                $term = '%'.$filters['search'].'%';
                $query->where(function ($q) use ($term) {
                    $q->where('name', 'like', $term)
                        ->orWhere('subtitle', 'like', $term)
                        ->orWhere('description', 'like', $term);
                });
            })
            ->when($filters['sort'] ?? null, function ($query, $sort) {
                match ($sort) {
                    'price_asc' => $query->orderBy('price'),
                    'price_desc' => $query->orderByDesc('price'),
                    default => $query->orderBy('created_at', 'desc'),
                };
            }, fn ($query) => $query->orderBy('created_at', 'desc'))
            ->paginate($perPage);
    }

    public function paginateFeatured(int $perPage = 12): LengthAwarePaginator
    {
        return Product::where('is_featured', true)
            ->withCount(['reviews as reviews_count' => fn ($q) => $q->where('status', 'approved')])
            ->withAvg(['reviews as rating' => fn ($q) => $q->where('status', 'approved')], 'rating')
            ->with(['category', 'scents', 'collections', 'images'])
            ->orderBy('created_at', 'desc')
            ->paginate($perPage);
    }

    public function paginateAdmin(array $filters, int $perPage = 20): LengthAwarePaginator
    {
        $categoryId = $filters['category_id'] ?? $filters['categoryId'] ?? null;
        $collectionId = $filters['collection_id'] ?? $filters['collectionId'] ?? null;
        $stock = $filters['stock'] ?? null;
        $sort = $filters['sort'] ?? 'newest';

        return Product::query()
            ->with(['category', 'scents', 'collections', 'images'])
            ->when(! empty($filters['search']), function ($query) use ($filters) {
                $term = '%'.$filters['search'].'%';
                $query->where(function ($q) use ($term) {
                    $q->where('name', 'like', $term)
                        ->orWhere('subtitle', 'like', $term)
                        ->orWhereHas('category', fn ($c) => $c->where('name', 'like', $term));
                });
            })
            ->when(! empty($categoryId), fn ($query) => $query->where('category_id', $categoryId))
            ->when(! empty($collectionId), function ($query) use ($collectionId) {
                $query->whereHas('collections', fn ($c) => $c->where('collections.id', $collectionId));
            })
            ->when($stock, function ($query, $stock) {
                match ($stock) {
                    'in_stock' => $query->where(fn ($q) => $q->whereNull('stock_quantity')->orWhere('stock_quantity', '>', 0)),
                    'low_stock' => $query->whereNotNull('stock_quantity')->whereBetween('stock_quantity', [1, 5]),
                    'out_of_stock' => $query->where('stock_quantity', 0),
                    'unlimited' => $query->whereNull('stock_quantity'),
                    default => null,
                };
            })
            ->when(array_key_exists('discounted', $filters) && $filters['discounted'] !== null, function ($query) use ($filters) {
                if ((bool) $filters['discounted']) {
                    $query->whereNotNull('discount_percent')->where('discount_percent', '>', 0);
                } else {
                    $query->where(fn ($q) => $q->whereNull('discount_percent')->orWhere('discount_percent', '<=', 0));
                }
            })
            ->when(true, function ($query) use ($sort) {
                match ($sort) {
                    'name_asc' => $query->orderBy('name'),
                    'price_asc' => $query->orderBy('price'),
                    'price_desc' => $query->orderByDesc('price'),
                    'views_desc' => $query->orderByDesc('views_count'),
                    'stock_asc' => $query->orderByRaw('stock_quantity IS NULL ASC, stock_quantity ASC'),
                    default => $query->orderByDesc('created_at'),
                };
            })
            ->paginate($perPage);
    }

    public function count(): int
    {
        return Product::count();
    }

    /**
     * خصم مخزون ذرّي مشروط (compare-and-set — التصميم §4/§5):
     *
     *   UPDATE products SET stock_quantity = stock_quantity - :qty
     *   WHERE id = :id AND stock_quantity IS NOT NULL AND stock_quantity >= :qty
     *
     * - UPDATE واحد = ذرّي في MySQL/MariaDB — لا بيع زائد ولا مخزون سالب أبدًا.
     * - stock_quantity IS NULL (مخزون غير متتبَّع) = متاح دائمًا: لا نُنقص، نعيد true.
     *   (سببان: NULL − qty يبقى NULL في SQL، وMySQL يعيد affected=0 لعملية بلا تغيير —
     *   لذلك نتعامل مع NULL في خطوة منفصلة بدل دمجه في WHERE.)
     * - يُستدعى داخل معاملة الـCheckout (الصف مقفول FOR UPDATE)؛ قرار الرد = الـService.
     */
    public function decrementStockQuantity(int $productId, int $quantity): bool
    {
        if ($quantity < 1) {
            return false;
        }

        $affected = Product::where('id', $productId)
            ->whereNotNull('stock_quantity')
            ->where('stock_quantity', '>=', $quantity)
            ->decrement('stock_quantity', $quantity);

        if ($affected > 0) {
            return true;
        }

        // 0 صفوف: إما مخزون غير كافٍ أو مخزون غير متتبَّع (NULL) — غير المتتبَّع متاح دائمًا
        return Product::where('id', $productId)->whereNull('stock_quantity')->exists();
    }
}
