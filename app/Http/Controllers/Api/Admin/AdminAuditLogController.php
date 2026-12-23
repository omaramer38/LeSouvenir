<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * AdminAuditLogController — سجل التدقيق: Read-only فقط.
 * لا توجد أي طريقة تعديل/حذف عبر الـAPI — AuditLogService هو الكاتب الوحيد
 * من كود النظام داخل معاملات العمليات الحساسة.
 */
class AdminAuditLogController extends Controller
{
    public function __construct(private readonly AuditLogService $audit)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', AuditLog::class);

        $filters = $request->validate([
            'action' => ['nullable', 'string', 'max:80'],
            'entity_type' => ['nullable', 'string', 'max:80'],
        ]);

        return AuditLogResource::collection(
            $this->audit->paginate(
                $filters['action'] ?? null,
                $filters['entity_type'] ?? null,
                $this->perPage($request, 20),
            )
        )->response();
    }

    public function show(int $logId): JsonResponse
    {
        $log = $this->audit->find($logId);
        $this->authorize('view', $log);

        return (new AuditLogResource($log))->response();
    }
}
