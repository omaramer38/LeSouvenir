<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\ScentResource;
use App\Models\Scent;
use Illuminate\Http\JsonResponse;

/**
 * ScentController — الروائح النشطة المتاحة في المتجر.
 */
class ScentController extends Controller
{
    public function index(): JsonResponse
    {
        $scents = Scent::where('is_active', true)
            ->orderBy('name')
            ->get();

        return ScentResource::collection($scents)->response();
    }
}
