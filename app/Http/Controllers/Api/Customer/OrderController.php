<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * OrderController (عميل) — طلبات العميل فقط.
 * IDOR protection: findOwnedByUser (user_id من auth) → 404 إن لم يملك —
 * لا نكشف حتى وجود طلبات مستخدمين آخرين.
 */
class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $paginator = $this->orders->paginateByUser($request->user()->id, $this->perPage($request, 20));

        return OrderResource::collection($paginator)->response();
    }

    public function show(Request $request, int $orderId): JsonResponse
    {
        $order = $this->orders->findOwnedByUser($request->user()->id, $orderId);

        abort_unless($order, 404, 'Order not found.');

        $order->load(['items', 'payments.order']);

        return (new OrderResource($order))->response();
    }
}
