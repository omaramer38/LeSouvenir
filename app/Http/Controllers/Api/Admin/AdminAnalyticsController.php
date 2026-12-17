<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\SiteVisit;
use Illuminate\Http\JsonResponse;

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
}
