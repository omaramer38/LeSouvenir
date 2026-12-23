<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Review;
use App\Models\SiteVisit;
use App\Models\User;
use App\Services\AuditLogService;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/**
 * AdminSystemController — إعادة ضبط البيانات التشغيلية فقط (أدمن فقط).
 *
 * يحذف: الطلبات، عناصر الطلبات، المدفوعات وإثباتاتها، العملاء (غير الأدمن)،
 * التقييمات، المفضلات، زيارات الموقع، عدادات المشاهدة، واستهلاك الكوبونات.
 * يحفظ بالكامل: الأدمن، المنتجات، الصور، الفئات، المجموعات، الروائح، الملاحظات،
 * الأسئلة الشائعة، الكوبونات نفسها، المحافظات، وإعدادات المتجر.
 */
class AdminSystemController extends Controller
{
    public function __construct(private readonly AuditLogService $audit)
    {
    }

    public function resetOperationalData(Request $request): JsonResponse
    {
        $data = $request->validate([
            'confirm' => ['required', 'string', 'in:RESET'],
            'password' => ['required', 'string'],
        ]);

        if (! Hash::check($data['password'], $request->user()->password_hash)) {
            return response()->json([
                'message' => 'Incorrect admin password. Reset aborted.',
            ], 422);
        }

        $summary = DB::transaction(function () use ($request) {
            $ordersCount = Order::count();
            $paymentsCount = Payment::count();
            $customersCount = User::where('role', '!=', 'admin')->count();
            $visitsCount = SiteVisit::count();

            CouponRedemption::query()->delete();
            Payment::query()->delete();
            OrderItem::query()->delete();
            Order::query()->delete();

            SiteVisit::query()->delete();
            Product::withTrashed()->update(['views_count' => 0]);
            Coupon::query()->update(['used_count' => 0]);

            DB::table('wishlist_items')->delete();
            Review::query()->delete();

            $customerIds = User::where('role', '!=', 'admin')->pluck('id')->all();
            if ($customerIds !== []) {
                DB::table('personal_access_tokens')
                    ->where('tokenable_type', User::class)
                    ->whereIn('tokenable_id', $customerIds)
                    ->delete();

                User::whereIn('id', $customerIds)->delete();
            }

            $this->audit->record(
                'system.operational_data_reset',
                'system',
                null,
                [
                    'orders' => $ordersCount,
                    'payments' => $paymentsCount,
                    'customers' => $customersCount,
                    'site_visits' => $visitsCount,
                ],
                ['reset' => true],
                $request->user()->id,
                'admin',
                $request->ip(),
                $request->userAgent(),
            );

            return [
                'deleted_orders' => $ordersCount,
                'deleted_payments' => $paymentsCount,
                'deleted_customers' => $customersCount,
                'deleted_visits' => $visitsCount,
            ];
        });

        // حذف كل ملفات إثباتات الدفع الخاصة من القرص (Storage::disk('local'))
        $deletedProofFiles = 0;
        foreach (Storage::disk('local')->files('proofs') as $file) {
            if (MediaStorage::deletePrivateProof($file)) {
                $deletedProofFiles++;
            }
        }
        $summary['deleted_proof_files'] = $deletedProofFiles;

        // مسح كاش التحليلات
        foreach ([7, 30, 90, 365] as $days) {
            Cache::forget("admin_analytics_report_{$days}");
        }

        return response()->json([
            'message' => 'All orders, payments, customers, and analytics have been reset. Catalog, images, notes, and settings were preserved.',
            'summary' => $summary,
        ]);
    }
}
