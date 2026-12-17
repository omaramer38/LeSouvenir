<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\CouponService;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * CouponController (عام) — معاينة صلاحية كود الخصم قبل إتمام الطلب.
 * الحساب النهائي والاستهلاك الفعلي يتمان داخل معاملة CheckoutService المقفولة.
 */
class CouponController extends Controller
{
    public function __construct(private readonly CouponService $coupons)
    {
    }

    public function validateCode(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
        ]);

        $productIds = array_values(array_unique(array_column($data['items'], 'product_id')));
        $products = Product::with('collections')->whereIn('id', $productIds)->get();

        $subtotalCents = 0;
        foreach ($data['items'] as $item) {
            $product = $products->firstWhere('id', (int) $item['product_id']);
            if ($product) {
                $subtotalCents += Money::toCents($product->price) * (int) $item['quantity'];
            }
        }

        $cartCollectionIds = $products
            ->flatMap(fn ($p) => $p->collections->pluck('id'))
            ->unique()
            ->values()
            ->all();

        $coupon = $this->coupons->validateForCheckout(
            trim($data['code']),
            $subtotalCents,
            $products->pluck('id')->all(),
            $cartCollectionIds,
        );

        $discountCents = $coupon->type === 'percentage'
            ? Money::percentDiscount($subtotalCents, $coupon->value)
            : Money::fixedDiscount($subtotalCents, $coupon->value);

        return response()->json([
            'valid' => true,
            'code' => $coupon->code,
            'type' => $coupon->type,
            'value' => (float) $coupon->value,
            'discount_amount' => Money::fromCents($discountCents),
        ]);
    }
}
