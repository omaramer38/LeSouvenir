<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * EnsureUserIsAdmin — حارس Authorization لمسارات الأدمن.
 *
 * يفحص أن المستخدم مصادق عليه وأن role = admin (من الـDB، وليس من أي مدخل عميل).
 * الدور لا يُقبل من الـrequest إطلاقًا — يُقرأ من السياق المصادق عليه فقط.
 * (Policies تبقى طبقة الحماية الثانية داخل الـControllers للموارد الفردية.)
 */
class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->isAdmin()) {
            throw new AccessDeniedHttpException('Administrator access required.');
        }

        $token = $user->currentAccessToken();
        if ($token && method_exists($token, 'can') && ! $token->can('admin')) {
            throw new AccessDeniedHttpException('Administrator token ability required.');
        }

        return $next($request);
    }
}
