<?php

use App\Http\Controllers\Api\Admin\AdminAnalyticsController;
use App\Http\Controllers\Api\Admin\AdminAuditLogController;
use App\Http\Controllers\Api\Admin\AdminCategoryController;
use App\Http\Controllers\Api\Admin\AdminCollectionController;
use App\Http\Controllers\Api\Admin\AdminCouponController;
use App\Http\Controllers\Api\Admin\AdminCustomerController;
use App\Http\Controllers\Api\Admin\AdminFaqController;
use App\Http\Controllers\Api\Admin\AdminGovernorateController;
use App\Http\Controllers\Api\Admin\AdminNoteController;
use App\Http\Controllers\Api\Admin\AdminOrderController;
use App\Http\Controllers\Api\Admin\AdminProductController;
use App\Http\Controllers\Api\Admin\AdminReviewController;
use App\Http\Controllers\Api\Admin\AdminScentController;
use App\Http\Controllers\Api\Admin\AdminUploadController;
use App\Http\Controllers\Api\Admin\AdminSettingsController;
use App\Http\Controllers\Api\Admin\AdminSystemController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\Customer\CheckoutController;
use App\Http\Controllers\Api\Customer\CustomerController;
use App\Http\Controllers\Api\Customer\OrderController;
use App\Http\Controllers\Api\Customer\ReviewController;
use App\Http\Controllers\Api\Customer\WishlistController;
use App\Http\Controllers\Api\Public\AnalyticsController;
use App\Http\Controllers\Api\Public\CategoryController;
use App\Http\Controllers\Api\Public\CollectionController;
use App\Http\Controllers\Api\Public\CouponController;
use App\Http\Controllers\Api\Public\FaqController;
use App\Http\Controllers\Api\Public\ProductController;
use App\Http\Controllers\Api\Public\ReviewController as PublicReviewController;
use App\Http\Controllers\Api\Public\ScentController;
use App\Http\Controllers\Api\Public\StoreController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| LeSouvenir API Routes (v1)
|--------------------------------------------------------------------------
| الترتيب مهم: المسارات الأكثر تحديدًا (featured/apply-discount) تُعلن
| قبل المسارات ذات المعامل ({slug}/{product}) لتجنب الالتقاط الخاطئ.
| كل معاملات الـID مقيدة رقميًا (whereNumber) → 404 بدل أخطاء داخلية.
| الحماية: throttle:api عام + throttle:auth على تسجيل الدخول +
| throttle:checkout/uploads على العمليات الحساسة + auth:sanctum + admin.
*/

Route::prefix('v1')->middleware('throttle:api')->group(function () {

    // ── Public (متجر عام) ────────────────────────────────────────────
    Route::get('products', [ProductController::class, 'index']);
    Route::get('products/featured', [ProductController::class, 'featured']);
    Route::get('products/{slug}/reviews', [ProductController::class, 'reviews']);
    Route::post('products/{slug}/view', [AnalyticsController::class, 'recordProductView']);
    Route::get('products/{slug}', [ProductController::class, 'show']);

    Route::post('analytics/visit', [AnalyticsController::class, 'recordVisit']);

    Route::get('categories', [CategoryController::class, 'index']);
    Route::get('collections', [CollectionController::class, 'index']);
    Route::get('scents', [ScentController::class, 'index']);
    Route::get('faqs', [FaqController::class, 'index']);
    Route::get('reviews', [PublicReviewController::class, 'index']);

    Route::get('store/settings', [StoreController::class, 'settings']);
    Route::get('store/governorates', [StoreController::class, 'governorates']);

    // ── Auth (ضيوف وعملاء) ───────────────────────────────────────────
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:auth');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:auth');
    Route::post('admin/login', [AuthController::class, 'adminLogin'])->middleware('throttle:auth');

    // رفع إثبات الدفع (ضيوف وعملاء قبل إتمام الطلب — محدود بالمعدل)
    Route::post('checkout/upload-proof', [CheckoutController::class, 'uploadProof'])->middleware('throttle:uploads');

    // معاينة صلاحية كوبون الخصم قبل إتمام الطلب
    Route::post('coupons/validate', [CouponController::class, 'validateCode'])->middleware('throttle:checkout');

    // ── Checkout (ضيوف وعملاء) — user_id يُضبط من auth فقط إن وُجد ──
    Route::post('checkout', [CheckoutController::class, 'store'])->middleware('throttle:checkout');

    // ── Customer authenticated ───────────────────────────────────────
    Route::middleware(['auth:sanctum', 'customer'])->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);

        Route::get('profile', [CustomerController::class, 'show']);
        Route::put('profile', [CustomerController::class, 'update']);

        Route::get('orders', [OrderController::class, 'index']);
        Route::get('orders/{order}', [OrderController::class, 'show'])->whereNumber('order');

        Route::post('reviews', [ReviewController::class, 'store']);

        Route::get('wishlist', [WishlistController::class, 'index']);
        Route::post('wishlist', [WishlistController::class, 'store']);
        Route::delete('wishlist/{product}', [WishlistController::class, 'destroy'])->whereNumber('product');
        Route::post('wishlist/{product}/toggle', [WishlistController::class, 'toggle'])->whereNumber('product');
    });

    // ── Admin (auth + admin middleware + Policies) ───────────────────
    Route::prefix('admin')->middleware(['auth:sanctum', 'admin'])->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);

        // Products
        Route::get('products', [AdminProductController::class, 'index']);
        Route::post('products', [AdminProductController::class, 'store']);
        Route::post('products/apply-discount', [AdminProductController::class, 'applyDiscount']);
        Route::post('products/remove-discount', [AdminProductController::class, 'removeDiscount']);
        Route::get('products/{product}', [AdminProductController::class, 'show'])->whereNumber('product');
        Route::put('products/{product}', [AdminProductController::class, 'update'])->whereNumber('product');
        Route::delete('products/{product}', [AdminProductController::class, 'destroy'])->whereNumber('product');
        Route::put('products/{product}/stock', [AdminProductController::class, 'updateStock'])->whereNumber('product');

        // Categories
        Route::get('categories', [AdminCategoryController::class, 'index']);
        Route::post('categories', [AdminCategoryController::class, 'store']);
        Route::get('categories/{category}', [AdminCategoryController::class, 'show'])->whereNumber('category');
        Route::put('categories/{category}', [AdminCategoryController::class, 'update'])->whereNumber('category');
        Route::delete('categories/{category}', [AdminCategoryController::class, 'destroy'])->whereNumber('category');
        Route::post('categories/{category}/archive', [AdminCategoryController::class, 'archive'])->whereNumber('category');
        Route::post('categories/{category}/restore', [AdminCategoryController::class, 'restore'])->whereNumber('category');

        // Collections
        Route::get('collections', [AdminCollectionController::class, 'index']);
        Route::post('collections', [AdminCollectionController::class, 'store']);
        Route::get('collections/{collection}', [AdminCollectionController::class, 'show'])->whereNumber('collection');
        Route::put('collections/{collection}', [AdminCollectionController::class, 'update'])->whereNumber('collection');
        Route::delete('collections/{collection}', [AdminCollectionController::class, 'destroy'])->whereNumber('collection');
        Route::post('collections/{collection}/toggle-visibility', [AdminCollectionController::class, 'toggleVisibility'])->whereNumber('collection');

        // Coupons
        Route::get('coupons', [AdminCouponController::class, 'index']);
        Route::post('coupons', [AdminCouponController::class, 'store']);
        Route::get('coupons/{coupon}', [AdminCouponController::class, 'show'])->whereNumber('coupon');
        Route::put('coupons/{coupon}', [AdminCouponController::class, 'update'])->whereNumber('coupon');
        Route::delete('coupons/{coupon}', [AdminCouponController::class, 'destroy'])->whereNumber('coupon');
        Route::put('coupons/{coupon}/active', [AdminCouponController::class, 'setActive'])->whereNumber('coupon');

        // Orders + Payments
        Route::get('orders', [AdminOrderController::class, 'index']);
        Route::get('orders/{order}', [AdminOrderController::class, 'show'])->whereNumber('order');
        Route::put('orders/{order}/status', [AdminOrderController::class, 'updateStatus'])->whereNumber('order');
        Route::put('payments/{payment}/status', [AdminOrderController::class, 'updatePaymentStatus'])->whereNumber('payment');
        Route::get('payments/{payment}/proof', [AdminOrderController::class, 'paymentProof'])->whereNumber('payment');
        Route::delete('payments/{payment}/proof', [AdminOrderController::class, 'deletePaymentProof'])->whereNumber('payment');
        Route::post('payments/proofs/bulk-delete', [AdminOrderController::class, 'bulkDeletePaymentProofs']);
        Route::post('payments/proofs/cleanup', [AdminOrderController::class, 'cleanupOldPaymentProofs']);

        // Customers
        Route::get('customers', [AdminCustomerController::class, 'index']);
        Route::post('customers/send-offer', [AdminCustomerController::class, 'sendOffer'])->middleware('throttle:admin-mail');
        Route::get('customers/{customer}', [AdminCustomerController::class, 'show'])->whereNumber('customer');
        Route::get('customers/{customer}/orders', [AdminCustomerController::class, 'orders'])->whereNumber('customer');

        // Scents
        Route::get('scents', [AdminScentController::class, 'index']);
        Route::post('scents', [AdminScentController::class, 'store']);
        Route::put('scents/{scent}', [AdminScentController::class, 'update'])->whereNumber('scent');
        Route::delete('scents/{scent}', [AdminScentController::class, 'destroy'])->whereNumber('scent');

        // Notes
        Route::get('notes', [AdminNoteController::class, 'index']);
        Route::post('notes', [AdminNoteController::class, 'store']);
        Route::put('notes/{note}', [AdminNoteController::class, 'update'])->whereNumber('note');
        Route::delete('notes/{note}', [AdminNoteController::class, 'destroy'])->whereNumber('note');
        Route::post('notes/{note}/toggle-pin', [AdminNoteController::class, 'togglePin'])->whereNumber('note');
        Route::post('notes/{note}/toggle-archive', [AdminNoteController::class, 'toggleArchive'])->whereNumber('note');

        // System Reset (Orders, Payments, Customers & Analytics only)
        Route::post('system/reset-operational-data', [AdminSystemController::class, 'resetOperationalData'])->middleware('throttle:auth');

        // Reviews
        Route::get('reviews', [AdminReviewController::class, 'index']);
        Route::put('reviews/{review}/status', [AdminReviewController::class, 'moderate'])->whereNumber('review');
        Route::delete('reviews/{review}', [AdminReviewController::class, 'destroy'])->whereNumber('review');

        // FAQs
        Route::get('faqs', [AdminFaqController::class, 'index']);
        Route::post('faqs', [AdminFaqController::class, 'store']);
        Route::get('faqs/{faq}', [AdminFaqController::class, 'show'])->whereNumber('faq');
        Route::put('faqs/{faq}', [AdminFaqController::class, 'update'])->whereNumber('faq');
        Route::delete('faqs/{faq}', [AdminFaqController::class, 'destroy'])->whereNumber('faq');
        Route::post('faqs/{faq}/move', [AdminFaqController::class, 'move'])->whereNumber('faq');

        // Settings + Governorates
        Route::get('settings', [AdminSettingsController::class, 'show']);
        Route::put('settings', [AdminSettingsController::class, 'update']);
        Route::post('settings/test-email', [AdminSettingsController::class, 'testEmail'])->middleware('throttle:admin-mail');

        Route::get('governorates', [AdminGovernorateController::class, 'index']);
        Route::post('governorates', [AdminGovernorateController::class, 'store']);
        Route::put('governorates/{governorate}', [AdminGovernorateController::class, 'update'])->whereNumber('governorate');
        Route::delete('governorates/{governorate}', [AdminGovernorateController::class, 'destroy'])->whereNumber('governorate');

        // Audit Logs — Read-only
        Route::get('audit-logs', [AdminAuditLogController::class, 'index']);
        Route::get('audit-logs/{log}', [AdminAuditLogController::class, 'show'])->whereNumber('log');

        // Analytics — إحصائيات زوار المتجر ومشاهدات المنتجات
        Route::get('analytics', [AdminAnalyticsController::class, 'summary']);
        Route::get('analytics/report', [AdminAnalyticsController::class, 'report']);

        // Uploads (صور المنتجات) — محدود بالمعدل
        Route::post('uploads/product-image', [AdminUploadController::class, 'productImage'])->middleware('throttle:uploads');
    });
});
