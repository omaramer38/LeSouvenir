<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ApplyDiscountRequest;
use App\Http\Requests\Admin\StoreProductRequest;
use App\Http\Requests\Admin\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\ProductService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * AdminProductController — إدارة المنتجات (أدمن فقط — middleware admin + Policy).
 * كل العمليات تذهب إلى ProductService (Business Logic — لا منطق هنا).
 */
class AdminProductController extends Controller
{
    public function __construct(private readonly ProductService $products)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'collection_id' => ['nullable', 'integer', 'exists:collections,id'],
            'stock' => ['nullable', 'string', 'in:in_stock,low_stock,out_of_stock,unlimited'],
            'discounted' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'string', 'in:newest,name_asc,price_asc,price_desc,views_desc,stock_asc'],
        ]);

        return ProductResource::collection(
            $this->products->paginateAdmin($filters, $this->perPage($request, 20))
        )->response();
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $this->authorize('create', Product::class);

        $product = $this->products->create(
            $request->safe()->except(['scents', 'collections', 'images']),
            $request->validated('scents') ?? [],
            $request->validated('collections') ?? [],
            $request->validated('images') ?? [],
        );

        return (new ProductResource($product->load(['category', 'images', 'scents', 'collections'])))->response()->setStatusCode(201);
    }

    public function show(int $productId): JsonResponse
    {
        $product = $this->products->find($productId);

        return (new ProductResource($product->load(['category', 'images', 'scents', 'collections'])))->response();
    }

    public function update(UpdateProductRequest $request, int $productId): JsonResponse
    {
        $product = $this->products->find($productId);
        $this->authorize('update', $product);

        $updated = $this->products->update(
            $productId,
            $request->safe()->except(['scents', 'collections', 'images']),
            array_key_exists('scents', $request->validated()) ? $request->validated('scents') ?? [] : null,
            array_key_exists('collections', $request->validated()) ? $request->validated('collections') ?? [] : null,
            array_key_exists('images', $request->validated()) ? $request->validated('images') ?? [] : null,
        );

        return (new ProductResource($updated->load(['category', 'images', 'scents', 'collections'])))->response();
    }

    public function destroy(int $productId): JsonResponse
    {
        $product = $this->products->find($productId);
        $this->authorize('delete', $product);

        $this->products->delete($productId);

        return response()->json(['message' => 'Product deleted.'], 200);
    }

    /** تطبيق خصم نسبة على منتجات مختارة (حسابات خادمية). */
    public function applyDiscount(ApplyDiscountRequest $request): JsonResponse
    {
        $this->authorize('applyDiscount', Product::class);

        $count = $this->products->applyDiscount(
            $request->validated('product_ids'),
            (float) $request->validated('percent'),
        );

        return response()->json(['updated' => $count]);
    }

    /** إزالة الخصم عن منتجات مختارة. */
    public function removeDiscount(Request $request): JsonResponse
    {
        $this->authorize('applyDiscount', Product::class);

        $data = $request->validate([
            'product_ids' => ['required', 'array', 'min:1'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ]);

        $count = $this->products->removeDiscount($data['product_ids']);

        return response()->json(['updated' => $count]);
    }

    /** تحديث المخزون يدويًا. */
    public function updateStock(Request $request, int $productId): JsonResponse
    {
        $product = $this->products->find($productId);
        $this->authorize('update', $product);

        $data = $request->validate([
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
        ]);

        $updated = $this->products->updateStock($productId, $data['stock_quantity'] ?? null);

        return (new ProductResource($updated))->response();
    }
}
