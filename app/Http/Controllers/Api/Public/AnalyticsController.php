<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\SiteVisit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * AnalyticsController (عام) — تسجيل زيارات المتجر ومشاهدات المنتجات بدقة
 * مع استبعاد الزواحف (Bots) ومسارات الأدمن لمنع تضخيم الأرقام.
 */
class AnalyticsController extends Controller
{
    private const BOT_PATTERN = '/bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegram|curl|wget|python|headless|lighthouse/i';

    public function recordVisit(Request $request): JsonResponse
    {
        if ($this->isBot($request)) {
            return response()->json(['recorded' => false], 200);
        }

        $data = $request->validate([
            'visitor_id' => ['nullable', 'string', 'max:100'],
            'path' => ['nullable', 'string', 'max:255'],
        ]);

        $path = trim((string) ($data['path'] ?? '/'));
        if (str_starts_with($path, '/admin')) {
            return response()->json(['recorded' => false], 200);
        }

        $rawIdentity = ! empty($data['visitor_id'])
            ? 'vid:'.$data['visitor_id']
            : 'ip:'.$request->ip().'|'.$request->userAgent();

        $visitorHash = hash('sha256', $rawIdentity);
        $today = now()->toDateString();

        // Upsert ذرّي: صف واحد لكل زائر فريد يوميًا + زيادة page_views
        DB::statement(
            'INSERT INTO site_visits (visitor_hash, visit_date, first_path, page_views, created_at, updated_at)
             VALUES (?, ?, ?, 1, NOW(), NOW())
             ON DUPLICATE KEY UPDATE page_views = page_views + 1, updated_at = NOW()',
            [$visitorHash, $today, mb_substr($path ?: '/', 0, 255)]
        );

        return response()->json(['recorded' => true], 200);
    }

    public function recordProductView(Request $request, string $slug): JsonResponse
    {
        if ($this->isBot($request)) {
            return response()->json(['recorded' => false], 200);
        }

        // منع تضخيم المشاهدات: مشاهدة واحدة لكل (IP + منتج) كل 10 دقائق
        $dedupeKey = 'pv:'.hash('sha256', $request->ip().'|'.$slug);
        if (! Cache::add($dedupeKey, 1, now()->addMinutes(10))) {
            return response()->json(['recorded' => false], 200);
        }

        $affected = Product::where('slug', $slug)->increment('views_count');

        return response()->json(['recorded' => $affected > 0], 200);
    }

    private function isBot(Request $request): bool
    {
        $ua = (string) $request->userAgent();
        if ($ua === '') {
            return true;
        }

        return (bool) preg_match(self::BOT_PATTERN, $ua);
    }
}
