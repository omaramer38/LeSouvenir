<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\CheckoutRequest;
use App\Http\Requests\UploadProofRequest;
use App\Http\Resources\OrderResource;
use App\Services\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;

/**
 * CheckoutController — إتمام الطلب (أهم endpoint في المرحلة).
 *
 * Flow: CheckoutRequest → (auth اختياري — الضيوف مسموحون) → CheckoutService
 *       (معاملة واحدة + أقفال + حسابات خادمية) → OrderResource.
 *
 * 🔒 الأمان:
 * - user_id من السياق فقط (جلسة أو bearer token عبر Sanctum، أو null للضيف) — أبدًا من الـbody.
 * - total/subtotal/discount/shipping/unit_price/status/payment_status
 *   غير موجودة في الـrules إطلاقًا — لا يمكن للعميل تمريرها.
 * - proof_path من طبقة الرفع (uploadProof) — مسار نسبي مُتحقق منه.
 * - Rate limiting عبر throttle:checkout على المسار.
 */
class CheckoutController extends Controller
{
    public function __construct(private readonly CheckoutService $checkout)
    {
    }

    public function store(CheckoutRequest $request): JsonResponse
    {
        // user_id من السياق فقط (أبدًا من الـbody):
        // 1) $request->user() — جلسة/actingAs إن وُجدت.
        // 2) وإلا Auth::guard('sanctum')->user() — يحلّ الـbearer token يدويًا لأن مسار
        //    checkout بلا auth:sanctum عمدًا (الضيوف مسموحون) — فلا تحلّل المصادقة تلقائيًا.
        //    الزبون المسجّل يُربط بحسابه، والضيف يبقى null، والـtoken غير الصالح يُعامَل كضيف.
        $user = $request->user() ?? Auth::guard('sanctum')->user();
        $customerUserId = ($user && ! $user->isAdmin()) ? $user->id : null;

        $idempotencyKey = $request->header('Idempotency-Key') ?: $request->validated('idempotency_key');

        $order = $this->checkout->checkout(
            items: $request->validated('items'),
            customer: $request->validated('customer'),
            paymentMethod: $request->validated('payment_method'),
            governorateName: $request->validated('governorate'),
            couponCode: $request->validated('coupon_code'),
            proofPath: $request->validated('proof_path'),
            notes: $request->validated('notes'),
            userId: $customerUserId, // ✋ من السياق فقط (لا يُربط بحساب الأدمن)
            idempotencyKey: is_string($idempotencyKey) ? $idempotencyKey : null,
        );

        return (new OrderResource($order))->response()->setStatusCode(201);
    }

    /**
     * رفع سكرين شوت إثبات الدفع (InstaPay/Vodafone) — قبل إتمام الطلب.
     * التخزين: disk 'local' (خاص — storage/app/private) باسم عشوائي آمن
     * (Laravel يولي اسمًا عشوائيًا — لا اسم ملف العميل، لا traversal ممكن).
     * الوصول للملف لاحقًا عبر endpoint أدمن محمي يبثّه من Storage.
     */
    public function uploadProof(UploadProofRequest $request): JsonResponse
    {
        $file = $request->file('proof');

        // store() يولّد اسمًا عشوائيًا آمنًا + يحافظ على الامتداد الصحيح
        $path = $file->store('proofs', 'local');

        return response()->json(['proof_path' => $path], 201);
    }
}
