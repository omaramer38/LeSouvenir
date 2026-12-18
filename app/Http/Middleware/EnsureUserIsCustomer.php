<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * EnsureUserIsCustomer — حارس Authorization لمسارات العميل.
 *
 * يمنع استخدام توكن الأدمن على مسارات المتجر (الملف الشخصي، الطلبات، التقييمات، الأمنيات)
 * لضمان عزل تام بين بوابة الأدمن وبوابة العملاء.
 */
class EnsureUserIsCustomer
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || $user->isAdmin()) {
            throw new AccessDeniedHttpException('Customer account required.');
        }

        $token = $user->currentAccessToken();
        if ($token && method_exists($token, 'can') && ! $token->can('customer')) {
            throw new AccessDeniedHttpException('Customer token ability required.');
        }

        return $next($request);
    }
}
