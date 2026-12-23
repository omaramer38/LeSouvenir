<?php

namespace App\Services;

use App\Exceptions\Domain\DomainException;
use App\Models\Product;
use App\Models\ProductImage;
use App\Repositories\Contracts\ProductRepositoryInterface;
use App\Support\MediaStorage;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * ProductService — إدارة الكتالوج (أدمن) + استعلامات المتجر.
 *
 * Business Rules:
 * - الخصم (منطق الكود الحرفي من applyProductDiscount في StoreContext):
 *   base = original_price ?? price؛ price = round(base × (100−pct)/100, 2)؛
 *   original_price = base؛ discount_percent = pct.
 *   الإزالة: price = original_price ?? price وتصفير الحقلين (removeProductDiscount).
 *   قيود الـDB تحمي: original_price >= price و discount_percent بين 0 و100.
 * - مزامنة pivots (عطور/مجموعات) مع المنتج في نفس المعاملة + تدقيق.
 * - الحذف SoftDelete (deleted_at) — لا حذف فعلي للمنتجات المرتبطة بطلبات.
 *
 * الأمان:
 * - الأسعار تُحسب خادميًا فقط (لا قبول price/original_price محسوب من العميل).
 * - لا قبول معرفات نطاقات عشوائية — sync يستقبل قوائم معرفات فقط.
 * - كل عملية متعددة الجداول داخل DB::transaction.
 */
class ProductService
{
    public function __construct(
        private readonly ProductRepositoryInterface $products,
        private readonly AuditLogService $audit,
    ) {
    }

    /** إنشاء منتج + مزامنة العطور والمجموعات والصور (بحد أقصى 4 صور). */
    public function create(array $data, array $scentIds = [], array $collectionIds = [], array $images = []): Product
    {
        return DB::transaction(function () use ($data, $scentIds, $collectionIds, $images) {
            $clean = $this->sanitizeData($data);
            $clean['slug'] = $this->uniqueSlug($clean['name'] ?? '', $clean['slug'] ?? null);

            $normalizedImages = $this->normalizeImages($images, $clean['image'] ?? null);
            if ($normalizedImages !== []) {
                $clean['image'] = $normalizedImages[0];
            }

            $product = new Product();
            $product->fill($clean);
            $product->save();

            $this->syncScopes($product, $scentIds, $collectionIds);
            $this->syncImages($product, $normalizedImages);

            $this->audit->record('product.created', 'product', $product->id, null, $this->auditable($product), null, 'admin');

            return $product->fresh(['category', 'scents', 'collections', 'images']);
        });
    }

    /** تحديث منتج + مزامنة النطاقات والصور (null = بلا تغيير) + حذف الصور القديمة المستبدلة. */
    public function update(int $id, array $data, ?array $scentIds = null, ?array $collectionIds = null, ?array $images = null): Product
    {
        return DB::transaction(function () use ($id, $data, $scentIds, $collectionIds, $images) {
            $product = $this->find($id);
            $before = $this->auditable($product);
            $oldImage = $product->image;
            $oldGalleryPaths = $images !== null ? $product->images()->pluck('path')->all() : [];

            $clean = $this->sanitizeData($data);

            // إعادة توليد slug عند تغيير الاسم (سلوك الكود: slug من الاسم)
            if (isset($clean['name']) && $clean['name'] !== $product->name) {
                $clean['slug'] = $this->uniqueSlug($clean['name'], $clean['slug'] ?? null, $product->id);
            } elseif (isset($clean['slug'])) {
                $clean['slug'] = $this->uniqueSlug($clean['name'] ?? $product->name, $clean['slug'], $product->id);
            }

            $normalizedImages = $images !== null ? $this->normalizeImages($images, $clean['image'] ?? null) : null;
            if ($normalizedImages !== null) {
                $clean['image'] = $normalizedImages[0] ?? null;
            }

            $product->fill($clean);
            $product->save();

            if ($scentIds !== null || $collectionIds !== null) {
                $this->syncScopes($product, $scentIds ?? [], $collectionIds ?? [], $scentIds !== null, $collectionIds !== null);
            }

            if ($normalizedImages !== null) {
                $this->syncImages($product, $normalizedImages);
                foreach ($oldGalleryPaths as $oldPath) {
                    if (! in_array($oldPath, $normalizedImages, true) && $oldPath !== $product->image) {
                        MediaStorage::deletePublicImage($oldPath);
                    }
                }
            }

            if (array_key_exists('image', $clean)) {
                $stillInGallery = $normalizedImages !== null && in_array($oldImage, $normalizedImages, true);
                if (! $stillInGallery) {
                    MediaStorage::deleteReplacedPublicImage($oldImage, $product->image);
                }
            }

            if ($scentIds !== null || $collectionIds !== null) {
                $this->syncScopes($product, $scentIds ?? [], $collectionIds ?? [], $scentIds !== null, $collectionIds !== null);
            }

            $this->audit->record('product.updated', 'product', $product->id, $before, $this->auditable($product), null, 'admin');

            return $product->fresh(['category', 'scents', 'collections', 'images']);
        });
    }

    /**
     * تطبيق خصم نسبة مئوية على منتجات مختارة (المعاملة الحرجة رقم 3 — التصميم §3.2).
     * المنطق مطابق حرفيًا للكود: base = originalPrice ?? price.
     */
    public function applyDiscount(array $productIds, float $percent): int
    {
        if ($percent < 0 || $percent > 100) {
            throw new DomainException('Discount percent must be between 0 and 100.');
        }

        $ids = array_values(array_unique(array_map('intval', $productIds)));
        if ($ids === []) {
            return 0;
        }

        return DB::transaction(function () use ($ids, $percent) {
            $products = Product::whereIn('id', $ids)->get();
            $updated = 0;

            foreach ($products as $product) {
                $this->applyDiscountToProduct($product, $percent);
                $updated++;
            }

            return $updated;
        });
    }

    /** إزالة الخصم عن منتجات مختارة (استعادة السعر الأصلي وتصفير حقول الخصم). */
    public function removeDiscount(array $productIds): int
    {
        $ids = array_values(array_unique(array_map('intval', $productIds)));
        if ($ids === []) {
            return 0;
        }

        return DB::transaction(function () use ($ids) {
            $products = Product::whereIn('id', $ids)
                ->whereNotNull('discount_percent')
                ->get();

            $updated = 0;
            foreach ($products as $product) {
                $before = $this->auditable($product);

                $product->forceFill([
                    'price' => $product->original_price ?? $product->price,
                    'original_price' => null,
                    'discount_percent' => null,
                ])->save();

                $this->audit->record('product.price_updated', 'product', $product->id, $before, $this->auditable($product), null, 'admin');
                $updated++;
            }

            return $updated;
        });
    }

    /** تعديل المخزون يدويًا (أدمن) — أداة DB وليست منطق Checkout. */
    public function updateStock(int $id, ?int $quantity): Product
    {
        return DB::transaction(function () use ($id, $quantity) {
            $product = $this->find($id);
            $before = $this->auditable($product);

            if ($quantity !== null && $quantity < 0) {
                throw new DomainException('Stock quantity cannot be negative.');
            }

            $product->forceFill(['stock_quantity' => $quantity])->save();

            $this->audit->record('product.stock_updated', 'product', $product->id, $before, $this->auditable($product), null, 'admin');

            return $product->fresh();
        });
    }

    /** تفعيل/إلغاء تمييز المنتج. */
    public function setFeatured(int $id, bool $featured): Product
    {
        return DB::transaction(function () use ($id, $featured) {
            $product = $this->find($id);
            $product->forceFill(['is_featured' => $featured])->save();

            $this->audit->record('product.updated', 'product', $product->id, null, ['is_featured' => $featured], null, 'admin');

            return $product->fresh();
        });
    }

    /** حذف ناعم (SoftDeletes) + حذف ملفات صور المنتج من السيرفر لتوفير المساحة. */
    public function delete(int $id): void
    {
        DB::transaction(function () use ($id) {
            $product = $this->find($id);
            $product->loadMissing('images');

            $this->audit->record('product.deleted', 'product', $product->id, $this->auditable($product), null, null, 'admin');

            $mainImage = $product->image;
            $galleryPaths = $product->images->pluck('path')->all();

            $product->delete();

            MediaStorage::deletePublicImage($mainImage);
            foreach ($galleryPaths as $path) {
                MediaStorage::deletePublicImage($path);
            }
        });
    }

    public function find(int $id): Product
    {
        $product = $this->products->find($id);
        if (! $product) {
            throw (new ModelNotFoundException())->setModel(Product::class, $id);
        }

        return $product;
    }

    /** صفحة المتجر بالـslug مع العلاقات (بما فيها soft-deleted: not found). */
    public function show(string $slug, array $relations = ['category', 'images', 'scents', 'collections']): ?Product
    {
        return $this->products->findBySlugWithRelations($slug, $relations);
    }

    public function paginateStorefront(array $filters, int $perPage = 12): LengthAwarePaginator
    {
        return $this->products->paginateStorefront($filters, $perPage);
    }

    public function paginateFeatured(int $perPage = 12): LengthAwarePaginator
    {
        return $this->products->paginateFeatured($perPage);
    }

    public function paginateAdmin(array $filters, int $perPage = 20): LengthAwarePaginator
    {
        return $this->products->paginateAdmin($filters, $perPage);
    }

    /** تطبيق الخصم على منتج واحد في معاملة مع تدقيق. */
    private function applyDiscountToProduct(Product $product, float $percent): void
    {
        DB::transaction(function () use ($product, $percent) {
            $before = $this->auditable($product);

            $baseCents = Money::toCents($product->original_price ?? $product->price);
            $newPriceCents = (int) round($baseCents * (100 - $percent) / 100);

            $product->forceFill([
                'price' => Money::fromCents($newPriceCents),
                'original_price' => Money::fromCents($baseCents),
                'discount_percent' => $percent,
            ])->save();

            $this->audit->record('product.price_updated', 'product', $product->id, $before, $this->auditable($product), null, 'admin');
        });
    }

    private function syncScopes(Product $product, array $scentIds, array $collectionIds, bool $syncScents = true, bool $syncCollections = true): void
    {
        if ($syncScents) {
            $product->scents()->sync($scentIds);
        }
        if ($syncCollections) {
            $product->collections()->sync($collectionIds);
        }
    }

    /**
     * @param  array<int, string>  $images
     * @return array<int, string>
     */
    private function normalizeImages(array $images, ?string $fallbackImage): array
    {
        $clean = array_values(array_unique(array_filter(array_map(
            static fn ($img) => is_string($img) ? trim($img) : '',
            $images,
        ), static fn ($img) => $img !== '')));

        if ($clean === [] && is_string($fallbackImage) && trim($fallbackImage) !== '') {
            $clean = [trim($fallbackImage)];
        }

        return array_slice($clean, 0, 4);
    }

    /**
     * مزامنة معرض صور المنتج (بحد أقصى 4 صور).
     *
     * @param  array<int, string>  $images
     */
    private function syncImages(Product $product, array $images): void
    {
        $product->images()->delete();
        foreach ($images as $index => $path) {
            ProductImage::create([
                'product_id' => $product->id,
                'path' => $path,
                'sort_order' => $index,
                'is_primary' => $index === 0,
            ]);
        }
    }

    /** قبول الحقول الآمنة فقط + تحويلات الأنواع. */
    private function sanitizeData(array $data): array
    {
        $allowed = [
            'category_id', 'name', 'slug', 'subtitle', 'description', 'price', 'original_price',
            'discount_percent', 'image', 'is_featured', 'is_box', 'box_items_count',
            'allow_customer_notes', 'customer_notes_placeholder', 'stock_quantity', 'burn_time',
            'ingredients', 'how_to_use', 'safety', 'notes',
        ];

        $clean = [];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $clean[$field] = $data[$field];
            }
        }

        if (isset($clean['price']) && Money::toCents($clean['price']) < 0) {
            throw new DomainException('Product price cannot be negative.');
        }
        if (isset($clean['discount_percent'])) {
            $pct = (float) $clean['discount_percent'];
            if ($pct < 0 || $pct > 100) {
                throw new DomainException('Discount percent must be between 0 and 100.');
            }
        }

        return $clean;
    }

    /** توليد slug فريد (مطابق لتحويل الكود) مع ضمان عدم التصادم عبر UNIQUE. */
    private function uniqueSlug(string $name, ?string $slug, ?int $ignoreId = null): string
    {
        $base = $slug !== null && trim($slug) !== ''
            ? Str::slug(trim($slug))
            : Str::slug($name);

        if ($base === '') {
            $base = 'product-'.Str::lower(Str::random(6));
        }

        $candidate = $base;
        $i = 2;
        while (Product::where('slug', $candidate)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()) {
            $candidate = $base.'-'.$i;
            $i++;
        }

        return $candidate;
    }

    /** لقطة آمنة للتدقيق (لا شيء حساس في المنتج). */
    private function auditable(Product $product): array
    {
        return [
            'name' => $product->name,
            'slug' => $product->slug,
            'price' => $product->price,
            'original_price' => $product->original_price,
            'discount_percent' => $product->discount_percent,
            'is_featured' => $product->is_featured,
            'stock_quantity' => $product->stock_quantity,
            'category_id' => $product->category_id,
        ];
    }
}
