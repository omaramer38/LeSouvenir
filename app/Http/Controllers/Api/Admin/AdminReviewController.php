<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ModerateReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Review;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminReviewController extends Controller
{
    public function __construct(private readonly ReviewService $reviews)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', 'string', 'in:pending,approved,hidden'],
        ]);

        return ReviewResource::collection(
            $this->reviews->paginateAdmin($filters['status'] ?? null, $this->perPage($request, 20))
        )->response();
    }

    /** اعتدال: pending → approved/hidden. */
    public function moderate(ModerateReviewRequest $request, int $reviewId): JsonResponse
    {
        $review = $this->reviews->find($reviewId);
        $this->authorize('moderate', $review);

        $updated = $this->reviews->moderate($reviewId, $request->validated('status'), $request->user()->id);

        return (new ReviewResource($updated))->response();
    }

    public function destroy(Request $request, int $reviewId): JsonResponse
    {
        $review = $this->reviews->find($reviewId);
        $this->authorize('delete', $review);

        $this->reviews->delete($reviewId, $request->user()->id);

        return response()->json(['message' => 'Review deleted.']);
    }
}
