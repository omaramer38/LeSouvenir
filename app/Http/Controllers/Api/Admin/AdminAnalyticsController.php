<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\SiteVisit;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AdminAnalyticsController extends Controller
{
    public function summary(): JsonResponse
    {
        $today = now()->toDateString();
        $weekAgo = now()->subDays(6)->toDateString();

        $todayVisitors = SiteVisit::where('visit_date', $today)->count();
        $last7DaysVisitors = SiteVisit::where('visit_date', '>=', $weekAgo)
            ->distinct('visitor_hash')
            ->count('visitor_hash');
        $totalUniqueVisitors = SiteVisit::distinct('visitor_hash')->count('visitor_hash');
        $totalPageViews = (int) SiteVisit::sum('page_views');

        $topProducts = Product::select(['id', 'name', 'slug', 'views_count'])
            ->orderByDesc('views_count')
            ->limit(5)
            ->get();

        return response()->json([
            'today_visitors' => $todayVisitors,
            'last_7_days_visitors' => $last7DaysVisitors,
            'total_unique_visitors' => $totalUniqueVisitors,
            'total_page_views' => $totalPageViews,
            'top_products' => $topProducts,
        ]);
    }

    /**
     * تقرير تحليلي شامل للمبيعات والطلبات والزيارات — محسوب بالكامل عبر استعلامات SQL
     * مجمّعة ومخزّن مؤقتًا لمدة 60 ثانية لتفادي أي ضغط على السيرفر.
     */
    public function report(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'days' => ['nullable', 'integer', 'in:7,30,90,365'],
        ]);

        $days = (int) ($validated['days'] ?? 30);
        $forceRefresh = $request->boolean('refresh');
        $cacheKey = "admin_analytics_report_{$days}";

        if ($forceRefresh) {
            Cache::forget($cacheKey);
        }

        $data = Cache::remember($cacheKey, 60, function () use ($days) {
            $endDate = now()->endOfDay();
            $startDate = now()->subDays($days - 1)->startOfDay();
            $startDateStr = $startDate->toDateString();

            // 1) ملخص الطلبات والمبيعات (الإيراد يستبعد الطلبات الملغاة دائمًا)
            $orderSummary = Order::where('placed_at', '>=', $startDate)
                ->selectRaw("
                    COUNT(*) as total_orders,
                    SUM(CASE WHEN status != 'cancelled' THEN 1 ELSE 0 END) as active_orders,
                    SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
                    COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) as revenue
                ")
                ->first();

            $totalOrders = (int) ($orderSummary->total_orders ?? 0);
            $activeOrders = (int) ($orderSummary->active_orders ?? 0);
            $cancelledOrders = (int) ($orderSummary->cancelled_orders ?? 0);
            $revenue = round((float) ($orderSummary->revenue ?? 0), 2);
            $aov = $activeOrders > 0 ? round($revenue / $activeOrders, 2) : 0;

            // 2) ملخص الزيارات الفريدة ومشاهدات الصفحات (بدون Bots أو أدمن)
            $uniqueVisitors = (int) SiteVisit::where('visit_date', '>=', $startDateStr)
                ->distinct('visitor_hash')
                ->count('visitor_hash');
            $pageViews = (int) SiteVisit::where('visit_date', '>=', $startDateStr)
                ->sum('page_views');
            $conversionRate = $uniqueVisitors > 0
                ? round(($activeOrders / $uniqueVisitors) * 100, 2)
                : 0;

            // 3) السلاسل الزمنية اليومية (مبيعات + طلبات + زوار)
            $dailyOrders = Order::where('placed_at', '>=', $startDate)
                ->selectRaw("
                    DATE(placed_at) as day,
                    SUM(CASE WHEN status != 'cancelled' THEN 1 ELSE 0 END) as orders_count,
                    COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) as revenue
                ")
                ->groupBy(DB::raw('DATE(placed_at)'))
                ->get()
                ->keyBy('day');

            $dailyVisits = SiteVisit::where('visit_date', '>=', $startDateStr)
                ->selectRaw('visit_date as day, COUNT(*) as visitors, COALESCE(SUM(page_views), 0) as views')
                ->groupBy('visit_date')
                ->get()
                ->keyBy('day');

            $timeline = [];
            foreach (CarbonPeriod::create($startDate, $endDate) as $date) {
                $key = $date->toDateString();
                $o = $dailyOrders->get($key);
                $v = $dailyVisits->get($key);
                $timeline[] = [
                    'date' => $key,
                    'label' => $days <= 30 ? $date->format('M j') : $date->format('M j'),
                    'revenue' => round((float) ($o->revenue ?? 0), 2),
                    'orders' => (int) ($o->orders_count ?? 0),
                    'visitors' => (int) ($v->visitors ?? 0),
                    'page_views' => (int) ($v->views ?? 0),
                ];
            }

            // 4) توزيع حالات الطلبات
            $statusBreakdown = Order::where('placed_at', '>=', $startDate)
                ->selectRaw('status, COUNT(*) as count')
                ->groupBy('status')
                ->get()
                ->map(fn ($row) => [
                    'status' => $row->status,
                    'count' => (int) $row->count,
                ])
                ->values();

            // 5) توزيع طرق الدفع (غير الملغاة)
            $paymentBreakdown = Order::where('placed_at', '>=', $startDate)
                ->where('status', '!=', 'cancelled')
                ->selectRaw('payment_method, COUNT(*) as count, COALESCE(SUM(total), 0) as revenue')
                ->groupBy('payment_method')
                ->get()
                ->map(fn ($row) => [
                    'method' => $row->payment_method ?: 'other',
                    'count' => (int) $row->count,
                    'revenue' => round((float) $row->revenue, 2),
                ])
                ->values();

            // 6) أعلى المنتجات مبيعًا (عبر order_items لطلبات غير ملغاة)
            $topSelling = OrderItem::query()
                ->join('orders', 'order_items.order_id', '=', 'orders.id')
                ->where('orders.placed_at', '>=', $startDate)
                ->where('orders.status', '!=', 'cancelled')
                ->selectRaw('order_items.product_name, SUM(order_items.quantity) as units_sold, COALESCE(SUM(order_items.line_total), 0) as revenue')
                ->groupBy('order_items.product_name')
                ->orderByDesc('units_sold')
                ->limit(5)
                ->get()
                ->map(fn ($row) => [
                    'name' => $row->product_name,
                    'units_sold' => (int) $row->units_sold,
                    'revenue' => round((float) $row->revenue, 2),
                ])
                ->values();

            // 7) أعلى المنتجات مشاهدةً
            $mostViewed = Product::select(['id', 'name', 'slug', 'views_count'])
                ->orderByDesc('views_count')
                ->limit(5)
                ->get()
                ->map(fn ($p) => [
                    'id' => $p->id,
                    'name' => $p->name,
                    'views' => (int) $p->views_count,
                ])
                ->values();

            // 8) أعلى المحافظات طلبًا
            $topGovernorates = Order::where('placed_at', '>=', $startDate)
                ->where('status', '!=', 'cancelled')
                ->whereNotNull('governorate_name')
                ->where('governorate_name', '!=', '')
                ->selectRaw('governorate_name, COUNT(*) as orders_count, COALESCE(SUM(total), 0) as revenue')
                ->groupBy('governorate_name')
                ->orderByDesc('orders_count')
                ->limit(6)
                ->get()
                ->map(fn ($row) => [
                    'name' => $row->governorate_name,
                    'orders' => (int) $row->orders_count,
                    'revenue' => round((float) $row->revenue, 2),
                ])
                ->values();

            return [
                'days' => $days,
                'summary' => [
                    'revenue' => $revenue,
                    'total_orders' => $totalOrders,
                    'active_orders' => $activeOrders,
                    'cancelled_orders' => $cancelledOrders,
                    'average_order_value' => $aov,
                    'unique_visitors' => $uniqueVisitors,
                    'page_views' => $pageViews,
                    'conversion_rate' => $conversionRate,
                ],
                'timeline' => $timeline,
                'status_breakdown' => $statusBreakdown,
                'payment_breakdown' => $paymentBreakdown,
                'top_selling' => $topSelling,
                'most_viewed' => $mostViewed,
                'top_governorates' => $topGovernorates,
            ];
        });

        return response()->json($data);
    }
}
