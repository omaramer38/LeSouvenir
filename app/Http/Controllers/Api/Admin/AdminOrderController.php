<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateOrderStatusRequest;
use App\Http\Requests\Admin\VerifyPaymentRequest;
use App\Http\Resources\OrderResource;
use App\Models\Payment;
use App\Services\AuditLogService;
use App\Services\OrderService;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * AdminOrderController — إدارة الطلبات (أدمن فقط).
 * - تغيير حالة الطلب/الدفع: انتقالات مُتحقق منها في OrderService.
 * - الفاتورة من الـSnapshots المخزنة (لا إعادة حساب).
 * - بث إثبات الدفع: الوصول للملف من Storage خاص بصلاحية أدمن فقط.
 */
class AdminOrderController extends Controller
{
    public function __construct(
        private readonly OrderService $orders,
        private readonly AuditLogService $audit,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'string', 'in:pending,preparing,shipped,delivered,cancelled'],
        ]);

        return OrderResource::collection(
            $this->orders->paginateAdmin($filters, $this->perPage($request, 20))
        )->response();
    }

    public function show(int $orderId): JsonResponse
    {
        $order = $this->orders->getInvoice($orderId);

        return (new OrderResource($order))->response();
    }

    /** تغيير حالة الطلب (انتقالات مُتحقق منها — 409 عند المخالفة). */
    public function updateStatus(UpdateOrderStatusRequest $request, int $orderId): JsonResponse
    {
        $order = $this->orders->find($orderId);
        $this->authorize('update', $order);

        $updated = $this->orders->changeStatus(
            $orderId,
            $request->validated('status'),
            $request->user()->id,
            'admin',
            ['ip_address' => $request->ip(), 'user_agent' => $request->userAgent()],
        );

        return (new OrderResource($updated->load('items')))->response();
    }

    /** التحقق من إثبات دفع / تغيير حالة دفع (أدمن). */
    public function updatePaymentStatus(VerifyPaymentRequest $request, int $paymentId): JsonResponse
    {
        $payment = Payment::findOrFail($paymentId);
        $this->authorize('update', $payment->order);

        $updated = $this->orders->changePaymentStatus(
            $paymentId,
            $request->validated('status', 'verified'),
            $request->user()->id,
            'admin',
            ['ip_address' => $request->ip(), 'user_agent' => $request->userAgent()],
        );

        return response()->json([
            'payment' => [
                'id' => $updated->id,
                'status' => $updated->status,
                'verified_by' => $updated->verified_by,
                'verified_at' => $updated->verified_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * بث ملف إثبات الدفع من Storage خاص — أدمن فقط.
     * (الملف ليس في public — لا يمكن الوصول له بدون هذه الصلاحية.)
     */
    public function paymentProof(int $paymentId): StreamedResponse|JsonResponse
    {
        $payment = Payment::with('order')->findOrFail($paymentId);
        $this->authorize('update', $payment->order);

        if (! $payment->proof_path || ! Storage::disk('local')->exists($payment->proof_path)) {
            return response()->json(['message' => 'No proof file found.'], 404);
        }

        return Storage::disk('local')->response($payment->proof_path);
    }

    /** حذف ملف إثبات الدفع لطلب واحد من السيرفر وتفريغ proof_path. */
    public function deletePaymentProof(Request $request, int $paymentId): JsonResponse
    {
        $payment = Payment::with('order')->findOrFail($paymentId);
        $this->authorize('update', $payment->order);

        $oldPath = $payment->proof_path;
        if ($oldPath) {
            MediaStorage::deletePrivateProof($oldPath);
            $payment->forceFill(['proof_path' => null])->save();

            $this->audit->record(
                'payment.proof_deleted',
                'payment',
                $payment->id,
                ['proof_path' => $oldPath],
                ['proof_path' => null],
                $request->user()->id,
                'admin',
                $request->ip(),
                $request->userAgent(),
            );
        }

        return response()->json(['deleted' => true, 'payment_id' => $payment->id]);
    }

    /** حذف مجموعة من إثباتات الدفع المحددة دفعة واحدة من السيرفر. */
    public function bulkDeletePaymentProofs(Request $request): JsonResponse
    {
        $data = $request->validate([
            'payment_ids' => ['required', 'array', 'min:1', 'max:200'],
            'payment_ids.*' => ['required', 'integer', 'exists:payments,id'],
        ]);

        $ids = array_values(array_unique(array_map('intval', $data['payment_ids'])));
        $payments = Payment::with('order')->whereIn('id', $ids)->whereNotNull('proof_path')->get();

        $pathsToDelete = [];
        $deletedCount = DB::transaction(function () use ($payments, $request, &$pathsToDelete) {
            $idsToClear = [];
            foreach ($payments as $payment) {
                $this->authorize('update', $payment->order);
                if ($payment->proof_path) {
                    $pathsToDelete[] = $payment->proof_path;
                }
                $idsToClear[] = $payment->id;
            }

            $count = count($idsToClear);
            if ($count > 0) {
                Payment::whereIn('id', $idsToClear)->update(['proof_path' => null]);

                $this->audit->record(
                    'payment.proofs_bulk_deleted',
                    'payment',
                    null,
                    ['payment_ids' => $idsToClear],
                    ['deleted_count' => $count],
                    $request->user()->id,
                    'admin',
                    $request->ip(),
                    $request->userAgent(),
                );
            }

            return $count;
        });

        // حذف الملفات فقط بعد نجاح commit على قاعدة البيانات
        foreach ($pathsToDelete as $oldPath) {
            MediaStorage::deletePrivateProof($oldPath);
        }

        return response()->json(['deleted_count' => $deletedCount]);
    }

    /** حذف إثباتات الدفع الأقدم من عدد أيام محدد (بما في ذلك الملفات اليتيمة غير المرتبطة بطلبات). */
    public function cleanupOldPaymentProofs(Request $request): JsonResponse
    {
        $data = $request->validate([
            'older_than_days' => ['required', 'integer', 'min:0', 'max:3650'],
        ]);

        $days = (int) $data['older_than_days'];
        $cutoff = now()->subDays($days);

        $pathsToDelete = [];
        $dbCount = DB::transaction(function () use ($cutoff, &$pathsToDelete) {
            $pathsToDelete = Payment::whereNotNull('proof_path')
                ->where('created_at', '<=', $cutoff)
                ->pluck('proof_path')
                ->all();

            return Payment::whereNotNull('proof_path')
                ->where('created_at', '<=', $cutoff)
                ->update(['proof_path' => null]);
        });

        foreach ($pathsToDelete as $path) {
            MediaStorage::deletePrivateProof($path);
        }

        // تنظيف الملفات اليتيمة في storage/app/private/proofs التي لا يرتبط بها أي Payment نشط
        $referenced = Payment::whereNotNull('proof_path')->pluck('proof_path')->flip()->all();
        $orphanCount = 0;
        foreach (Storage::disk('local')->files('proofs') as $file) {
            if (isset($referenced[$file])) {
                continue;
            }
            if ($days === 0 || Storage::disk('local')->lastModified($file) <= $cutoff->getTimestamp()) {
                if (MediaStorage::deletePrivateProof($file)) {
                    $orphanCount++;
                }
            }
        }

        $this->audit->record(
            'payment.proofs_cleaned_up',
            'payment',
            null,
            ['older_than_days' => $days],
            ['deleted_db_proofs' => $dbCount, 'deleted_orphan_files' => $orphanCount],
            $request->user()->id,
            'admin',
            $request->ip(),
            $request->userAgent(),
        );

        return response()->json([
            'deleted_db_proofs' => $dbCount,
            'deleted_orphan_files' => $orphanCount,
            'total_deleted' => $dbCount + $orphanCount,
        ]);
    }
}
