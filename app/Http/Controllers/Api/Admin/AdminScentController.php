<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ScentResource;
use App\Models\Scent;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * AdminScentController — إدارة الروائح (أدمن فقط) مع حفظ دائم في قاعدة البيانات.
 */
class AdminScentController extends Controller
{
    public function __construct(private readonly AuditLogService $audit)
    {
    }

    public function index(): JsonResponse
    {
        $scents = Scent::withCount('products')
            ->orderBy('name')
            ->get();

        return ScentResource::collection($scents)->response();
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $scent = DB::transaction(function () use ($data, $request) {
            $scent = new Scent();
            $scent->fill([
                'name' => trim($data['name']),
                'slug' => $this->uniqueSlug($data['name']),
                'description' => isset($data['description']) && trim($data['description']) !== '' ? trim($data['description']) : null,
                'is_active' => $data['is_active'] ?? true,
            ]);
            $scent->save();

            $this->audit->record(
                'scent.created',
                'scent',
                $scent->id,
                null,
                ['name' => $scent->name, 'slug' => $scent->slug, 'is_active' => $scent->is_active],
                $request->user()->id,
                'admin',
            );

            return $scent->loadCount('products');
        });

        return (new ScentResource($scent))->response()->setStatusCode(201);
    }

    public function update(Request $request, int $scentId): JsonResponse
    {
        $scent = Scent::findOrFail($scentId);

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $updated = DB::transaction(function () use ($scent, $data, $request) {
            $before = ['name' => $scent->name, 'slug' => $scent->slug, 'is_active' => $scent->is_active];

            if (array_key_exists('name', $data)) {
                $newName = trim($data['name']);
                if ($newName !== $scent->name) {
                    $scent->slug = $this->uniqueSlug($newName, $scent->id);
                }
                $scent->name = $newName;
            }
            if (array_key_exists('description', $data)) {
                $scent->description = $data['description'] !== null && trim($data['description']) !== ''
                    ? trim($data['description'])
                    : null;
            }
            if (array_key_exists('is_active', $data)) {
                $scent->is_active = (bool) $data['is_active'];
            }

            $scent->save();

            $this->audit->record(
                'scent.updated',
                'scent',
                $scent->id,
                $before,
                ['name' => $scent->name, 'slug' => $scent->slug, 'is_active' => $scent->is_active],
                $request->user()->id,
                'admin',
            );

            return $scent->loadCount('products');
        });

        return (new ScentResource($updated))->response();
    }

    public function destroy(Request $request, int $scentId): JsonResponse
    {
        $scent = Scent::findOrFail($scentId);

        DB::transaction(function () use ($scent, $request) {
            $this->audit->record(
                'scent.deleted',
                'scent',
                $scent->id,
                ['name' => $scent->name, 'slug' => $scent->slug],
                null,
                $request->user()->id,
                'admin',
            );

            $scent->products()->detach();
            $scent->delete();
        });

        return response()->json(['message' => 'Scent deleted.']);
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug(trim($name)) ?: 'scent-'.Str::lower(Str::random(6));
        $candidate = $base;
        $i = 2;

        while (Scent::where('slug', $candidate)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()) {
            $candidate = $base.'-'.$i;
            $i++;
        }

        return $candidate;
    }
}
