<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreGovernorateRequest;
use App\Http\Requests\Admin\UpdateGovernorateRequest;
use App\Http\Resources\GovernorateResource;
use App\Models\Governorate;
use App\Services\StoreSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminGovernorateController extends Controller
{
    public function __construct(private readonly StoreSettingsService $settings)
    {
    }

    public function index(): JsonResponse
    {
        return GovernorateResource::collection($this->settings->governorates())->response();
    }

    public function store(StoreGovernorateRequest $request): JsonResponse
    {
        $this->authorize('create', Governorate::class);

        $governorate = $this->settings->createGovernorate($request->validated(), $request->user()?->id);

        return (new GovernorateResource($governorate))->response()->setStatusCode(201);
    }

    public function update(UpdateGovernorateRequest $request, int $governorateId): JsonResponse
    {
        $governorate = Governorate::findOrFail($governorateId);
        $this->authorize('update', $governorate);

        return (new GovernorateResource($this->settings->updateGovernorate($governorateId, $request->validated(), $request->user()?->id)))->response();
    }

    public function destroy(Request $request, int $governorateId): JsonResponse
    {
        $governorate = Governorate::findOrFail($governorateId);
        $this->authorize('delete', $governorate);

        $this->settings->deleteGovernorate($governorateId, $request->user()?->id);

        return response()->json(['message' => 'Governorate deleted.']);
    }
}
