<?php

namespace App\Providers;

use App\Repositories\CategoryRepository;
use App\Repositories\CollectionRepository;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use App\Repositories\Contracts\CollectionRepositoryInterface;
use App\Repositories\Contracts\CouponRepositoryInterface;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Repositories\Contracts\ProductRepositoryInterface;
use App\Repositories\Contracts\ReviewRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Repositories\CouponRepository;
use App\Repositories\OrderRepository;
use App\Repositories\ProductRepository;
use App\Repositories\ReviewRepository;
use App\Repositories\UserRepository;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Repository Layer — ربط كل Interface بتطبيقه (Data Access فقط)
        $this->app->bind(ProductRepositoryInterface::class, ProductRepository::class);
        $this->app->bind(OrderRepositoryInterface::class, OrderRepository::class);
        $this->app->bind(ReviewRepositoryInterface::class, ReviewRepository::class);
        $this->app->bind(CouponRepositoryInterface::class, CouponRepository::class);
        $this->app->bind(UserRepositoryInterface::class, UserRepository::class);
        $this->app->bind(CategoryRepositoryInterface::class, CategoryRepository::class);
        $this->app->bind(CollectionRepositoryInterface::class, CollectionRepository::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // متطلب أمني (Models): أي محاولة Mass Assignment لحقل غير موجود في $fillable
        // تُفشل بصوت عالٍ (MassAssignmentException) بدل التجاهل الصامت.
        Model::preventSilentlyDiscardingAttributes();

        $this->configureRateLimiting();
    }

    /**
     * Rate limiting — حماية العمليات الحساسة (التصميم §1.2: Rate limiting requirements).
     * تُستخدم في routes/api.php عبر throttle:{limiter}.
     */
    private function configureRateLimiting(): void
    {
        // في بيئة الاختبار نرفع الحدود لمنع 429 زائف أثناء تشغيل الـSuite كاملًا
        // (الحدود الحقيقية تبقى مفعلة في Production).
        $multiplier = app()->environment('testing') ? 1000 : 1;

        // تسجيل الدخول: 5 محاولات/دقيقة لكل (إيميل موحّد + IP) + 20 محاولة/دقيقة لكل IP — يمنع brute force
        RateLimiter::for('auth', function ($request) use ($multiplier) {
            $email = strtolower(trim((string) $request->input('email', '')));

            return [
                Limit::perMinute(5 * $multiplier)->by($email.'|'.$request->ip()),
                Limit::perMinute(20 * $multiplier)->by('ip:'.$request->ip()),
            ];
        });

        // إتمام الطلب: 10 طلبات/دقيقة لكل IP/مستخدم
        RateLimiter::for('checkout', function ($request) use ($multiplier) {
            return Limit::perMinute(10 * $multiplier)->by($request->user()?->id ?? $request->ip());
        });

        // رفع ملفات إثبات الدفع: 10/دقيقة — منع إغراق التخزين
        RateLimiter::for('uploads', function ($request) use ($multiplier) {
            return Limit::perMinute(10 * $multiplier)->by($request->user()?->id ?? $request->ip());
        });

        // إرسال الإيميلات من لوحة الأدمن (العروض واختبار SMTP): 5 طلبات/دقيقة
        RateLimiter::for('admin-mail', function ($request) use ($multiplier) {
            return Limit::perMinute(5 * $multiplier)->by($request->user()?->id ?? $request->ip());
        });

        // واجهة الـAPI العامة: 120 طلبًا/دقيقة لكل IP
        RateLimiter::for('api', function ($request) use ($multiplier) {
            return Limit::perMinute(120 * $multiplier)->by($request->user()?->id ?: $request->ip());
        });
    }
}
