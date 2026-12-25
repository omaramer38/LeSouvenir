<?php

use App\Exceptions\Domain\DomainException;
use App\Exceptions\Domain\InsufficientStock;
use App\Exceptions\Domain\InvalidOrderTransition;
use App\Exceptions\Domain\InvalidPaymentTransition;
use App\Exceptions\Domain\ProductUnavailable;
use App\Http\Middleware\EnsureUserIsAdmin;
use App\Http\Middleware\EnsureUserIsCustomer;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(SecurityHeaders::class);

        $middleware->alias([
            // حارس صلاحيات الأدمن: يتحقق أن المستخدم المصادق عليه role = admin
            'admin' => EnsureUserIsAdmin::class,
            // حارس صلاحيات العميل: يمنع استخدام توكن الأدمن على مسارات المتجر
            'customer' => EnsureUserIsCustomer::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // ربط استثناءات الـDomain (Business Rules) باستجابات HTTP آمنة موحدة:
        //  - 409 Conflict: تغيّر حالة الموارد (مخزون/انتقالات حالة)
        //  - 404 Not Found: منتج غير متاح
        //  - 422 Unprocessable: بقية قواعد الأعمال (كوبون غير صالح...)
        // لا تُكشف أبدًا تفاصيل استثناءات داخلية — فقط message آمن.
        $exceptions->render(function (DomainException $e, Request $request) {
            if (! ($request->is('api/*') || $request->expectsJson())) {
                return null; // يمر للتعامل الافتراضي (ويب)
            }

            $status = match (true) {
                $e instanceof InsufficientStock,
                $e instanceof InvalidOrderTransition,
                $e instanceof InvalidPaymentTransition => 409,
                $e instanceof ProductUnavailable => 404,
                default => 422,
            };

            return response()->json(['message' => $e->getMessage()], $status);
        });

        // حارس مدخلات الـServices (InvalidArgumentException: سلة فارغة، طريقة دفع غير
        // مدعومة، إثبات دفع ناقص/خبيث...) → 422 — لا 500 أبدًا.
        $exceptions->render(function (InvalidArgumentException $e, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            return null;
        });
    })->create();
