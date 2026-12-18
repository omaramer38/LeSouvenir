<?php

namespace App\Services;

use App\Exceptions\Domain\DomainException;
use App\Models\Category;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use App\Support\MediaStorage;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * CategoryService — الفئات (تنقل المتجر + لوحة الأدمن).
 *
 * Business Rules:
 * - الأرشفة (is_archived) بدل الحذف للفئات المستخدمة — لا كسر لمرجعية المنتجات.
 * - الحذف الفعلي مسموح فقط لفئة بلا منتجات (FK: products.category_id RESTRICT
 *   في الـDB — نتحقق خادميًا لرسالة واضحة قبل أن يرفضه الـDB).
 * - تغيير اسم الفئة ينتقل للمنتجات المرتبطة (سلوك الكود: updateCategoryCard يحدّث
 *   اسم الفئة على منتجاتها — هنا عبر العلاقة category_id فلا حاجة لتكرار النص).
 */
class CategoryService
{
    public function __construct(
        private readonly CategoryRepositoryInterface $categories,
        private readonly AuditLogService $audit,
    ) {
    }

    public function create(array $data): Category
    {
        return DB::transaction(function () use ($data) {
            $category = new Category();
            $category->fill($this->sanitizeData($data, null));
            $category->save();

            $this->audit->record('category.created', 'category', $category->id, null, ['name' => $category->name, 'slug' => $category->slug], null, 'admin');

            return $category->fresh();
        });
    }

    public function update(int $id, array $data): Category
    {
        return DB::transaction(function () use ($id, $data) {
            $category = $this->find($id);
            $before = ['name' => $category->name, 'slug' => $category->slug, 'is_archived' => $category->is_archived];
            $oldImage = $category->image;

            $clean = $this->sanitizeData($data, $category);
            $category->fill($clean);
            $category->save();

            if (array_key_exists('image', $clean)) {
                MediaStorage::deleteReplacedPublicImage($oldImage, $category->image);
            }

            $this->audit->record('category.updated', 'category', $category->id, $before, ['name' => $category->name, 'slug' => $category->slug, 'is_archived' => $category->is_archived], null, 'admin');

            return $category->fresh();
        });
    }

    public function archive(int $id): Category
    {
        return $this->setArchived($id, true);
    }

    public function restore(int $id): Category
    {
        return $this->setArchived($id, false);
    }

    /** حذف فعلي — ممنوع إن كانت الفئة تحتوي منتجات (RESTRICT في الـDB + رسالة واضحة هنا). */
    public function delete(int $id): void
    {
        DB::transaction(function () use ($id) {
            $category = $this->find($id);

            if ($category->products()->exists()) {
                throw new DomainException('Cannot delete a category that still has products. Archive it instead.');
            }

            $this->audit->record('category.deleted', 'category', $category->id, ['name' => $category->name, 'slug' => $category->slug], null, null, 'admin');

            $oldImage = $category->image;
            $category->delete();
            MediaStorage::deletePublicImage($oldImage);
        });
    }

    public function find(int $id): Category
    {
        $category = $this->categories->find($id);
        if (! $category) {
            throw (new ModelNotFoundException())->setModel(Category::class, $id);
        }

        return $category;
    }

    public function findBySlug(string $slug): ?Category
    {
        return $this->categories->findBySlug($slug);
    }

    public function listActiveOrdered()
    {
        return $this->categories->listActiveOrdered();
    }

    public function listAdmin()
    {
        return $this->categories->listAdmin();
    }

    private function setArchived(int $id, bool $archived): Category
    {
        return DB::transaction(function () use ($id, $archived) {
            $category = $this->find($id);
            $category->forceFill(['is_archived' => $archived])->save();

            $this->audit->record('category.updated', 'category', $category->id, null, ['is_archived' => $archived], null, 'admin');

            return $category->fresh();
        });
    }

    private function sanitizeData(array $data, ?Category $existing): array
    {
        $allowed = ['name', 'slug', 'copy', 'image', 'is_archived', 'display_order'];

        $clean = [];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $clean[$field] = $data[$field];
            }
        }

        if (isset($clean['name'])) {
            $clean['name'] = trim((string) $clean['name']);
            if ($clean['name'] === '') {
                throw new DomainException('Category name is required.');
            }
            if (! isset($clean['slug'])) {
                $clean['slug'] = Str::slug($clean['name']);
            }
        }

        if (isset($clean['slug'])) {
            $clean['slug'] = Str::slug(trim((string) $clean['slug']));
            if ($clean['slug'] === '') {
                throw new DomainException('Category slug cannot be empty.');
            }
        }

        return $clean;
    }
}
