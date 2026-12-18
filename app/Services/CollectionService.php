<?php

namespace App\Services;

use App\Exceptions\Domain\DomainException;
use App\Models\Collection;
use App\Repositories\Contracts\CollectionRepositoryInterface;
use App\Support\MediaStorage;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * CollectionService — المجموعات (الرئيسية + لوحة الأدمن).
 *
 * Business Rules:
 * - الرؤية (is_visible) تتحكم بظهور المجموعة في المتجر.
 * - مزامنة منتجات المجموعة عبر pivot product_collection (sync).
 * - الحذف الفعلي مسموح (pivot CASCADE في الـDB) — مع تدقيق.
 */
class CollectionService
{
    public function __construct(
        private readonly CollectionRepositoryInterface $collections,
        private readonly AuditLogService $audit,
    ) {
    }

    public function create(array $data, array $productIds = []): Collection
    {
        return DB::transaction(function () use ($data, $productIds) {
            $collection = new Collection();
            $collection->fill($this->sanitizeData($data, null));
            $collection->save();

            if ($productIds !== []) {
                $collection->products()->sync($productIds);
            }

            $this->audit->record('collection.created', 'collection', $collection->id, null, ['name' => $collection->name, 'slug' => $collection->slug], null, 'admin');

            return $collection->fresh(['products']);
        });
    }

    public function update(int $id, array $data, ?array $productIds = null): Collection
    {
        return DB::transaction(function () use ($id, $data, $productIds) {
            $collection = $this->find($id);
            $before = ['name' => $collection->name, 'slug' => $collection->slug, 'is_visible' => $collection->is_visible];
            $oldImage = $collection->image;

            $clean = $this->sanitizeData($data, $collection);
            $collection->fill($clean);
            $collection->save();

            if (array_key_exists('image', $clean)) {
                MediaStorage::deleteReplacedPublicImage($oldImage, $collection->image);
            }

            if ($productIds !== null) {
                $collection->products()->sync($productIds);
            }

            $this->audit->record('collection.updated', 'collection', $collection->id, $before, ['name' => $collection->name, 'slug' => $collection->slug, 'is_visible' => $collection->is_visible], null, 'admin');

            return $collection->fresh(['products']);
        });
    }

    /** إظهار/إخفاء مجموعة في المتجر. */
    public function toggleVisibility(int $id, bool $visible): Collection
    {
        return DB::transaction(function () use ($id, $visible) {
            $collection = $this->find($id);
            $collection->forceFill(['is_visible' => $visible])->save();

            $this->audit->record('collection.updated', 'collection', $collection->id, null, ['is_visible' => $visible], null, 'admin');

            return $collection->fresh();
        });
    }

    public function delete(int $id): void
    {
        DB::transaction(function () use ($id) {
            $collection = $this->find($id);

            $this->audit->record('collection.deleted', 'collection', $collection->id, ['name' => $collection->name, 'slug' => $collection->slug], null, null, 'admin');

            $oldImage = $collection->image;
            $collection->products()->detach();
            $collection->delete();
            MediaStorage::deletePublicImage($oldImage);
        });
    }

    public function find(int $id): Collection
    {
        $collection = $this->collections->find($id);
        if (! $collection) {
            throw (new ModelNotFoundException())->setModel(Collection::class, $id);
        }

        return $collection;
    }

    public function findBySlug(string $slug): ?Collection
    {
        return $this->collections->findBySlug($slug);
    }

    public function listVisibleWithProducts()
    {
        return $this->collections->listVisibleWithProducts();
    }

    public function listAdmin()
    {
        return $this->collections->listAdmin();
    }

    private function sanitizeData(array $data, ?Collection $existing): array
    {
        $allowed = ['name', 'slug', 'type', 'description', 'image', 'accent', 'is_visible', 'display_order'];

        $clean = [];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $clean[$field] = $data[$field];
            }
        }

        if (isset($clean['type'])) {
            $clean['type'] = strtolower((string) $clean['type']);
            if (! in_array($clean['type'], ['core', 'seasonal', 'festival'], true)) {
                throw new DomainException('Collection type must be core, seasonal or festival.');
            }
        }

        if (isset($clean['name'])) {
            $clean['name'] = trim((string) $clean['name']);
            if ($clean['name'] === '') {
                throw new DomainException('Collection name is required.');
            }
            if (! isset($clean['slug'])) {
                $clean['slug'] = Str::slug($clean['name']);
            }
        }

        if (isset($clean['slug'])) {
            $clean['slug'] = Str::slug(trim((string) $clean['slug']));
            if ($clean['slug'] === '') {
                throw new DomainException('Collection slug cannot be empty.');
            }
        }

        return $clean;
    }
}
