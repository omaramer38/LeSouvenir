<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterCustomerRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * AuthController — المصادقة عبر Sanctum Tokens (Bearer).
 *
 * الأمان:
 * - لا يُقبل role من العميل إطلاقًا — الدور يُضبط 'customer' خادميًا عند التسجيل.
 * - كلمة المرور تُهشّش تلقائيًا عبر cast 'hashed' في الـModel (لا نص صريح).
 * - فشل تسجيل الدخول: رسالة عامة واحدة (لا تكشف أي إيميل مسجل) + dummy hash لمنع timing enumeration.
 * - Rate limiting على /login و /admin/login عبر throttle:auth (5 محاولات/دقيقة).
 * - الأدمن لا يُسجَّل من endpoint عام — حسابه يُنشأ من الـSeeder فقط.
 * - توكن الأدمن له مدة صلاحية قصيرة (120 دقيقة افتراضيًا، قابلة للضبط عبر SANCTUM_ADMIN_EXPIRATION).
 */
class AuthController extends Controller
{
    // هاش bcrypt صالح لثبات زمن الاستجابة عند عدم وجود المستخدم
    private const DUMMY_HASH = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

    public function __construct(private readonly AuditLogService $audit)
    {
    }

    /** تسجيل عميل جديد — role = customer دائمًا (خادمي). */
    public function register(RegisterCustomerRequest $request): JsonResponse
    {
        $user = new User();
        $user->fill($request->safe()->only(['name', 'email', 'phone']));
        $user->password_hash = $request->validated('password'); // cast 'hashed' يهشّش
        $user->role = 'customer'; // ✋ خادمي فقط — لا من الطلب
        $user->save();

        $token = $user->createToken('api', ['customer'])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => new UserResource($user),
        ], 201);
    }

    /** تسجيل دخول عميل فقط — يرفض حسابات الأدمن لحماية بوابة العملاء. */
    public function login(LoginRequest $request): JsonResponse
    {
        return $this->attemptRoleLogin($request, 'customer');
    }

    /** تسجيل دخول أدمن فقط عبر مسار مستقل — يرفض حسابات العملاء. */
    public function adminLogin(LoginRequest $request): JsonResponse
    {
        return $this->attemptRoleLogin($request, 'admin');
    }

    private function attemptRoleLogin(LoginRequest $request, string $requiredRole): JsonResponse
    {
        $email = (string) $request->validated('email');
        $password = (string) $request->validated('password');
        $user = User::where('email', $email)->first();

        $hashToCheck = $user?->password_hash ?: self::DUMMY_HASH;
        $passwordMatches = Hash::check($password, $hashToCheck);

        if (! $user || $user->role !== $requiredRole || ! $passwordMatches) {
            if ($requiredRole === 'admin') {
                $this->audit->record(
                    'auth.admin_login_failed',
                    'user',
                    $user?->id,
                    null,
                    ['email' => strtolower(trim($email))],
                    $user?->id,
                    'guest',
                    $request->ip(),
                    $request->userAgent(),
                );
            }

            throw ValidationException::withMessages([
                'email' => ['Invalid credentials.'],
            ]);
        }

        // مدة صلاحية أقصر لتوكن الأدمن (ساعتين افتراضيًا)
        $expiresAt = $requiredRole === 'admin'
            ? now()->addMinutes((int) config('sanctum.admin_expiration', 120))
            : null;

        $token = $user->createToken('api', [$requiredRole], $expiresAt)->plainTextToken;

        if ($requiredRole === 'admin') {
            $this->audit->record(
                'auth.admin_login_succeeded',
                'user',
                $user->id,
                null,
                ['expires_at' => $expiresAt?->toIso8601String()],
                $user->id,
                'admin',
                $request->ip(),
                $request->userAgent(),
            );
        }

        return response()->json([
            'token' => $token,
            'expires_at' => $expiresAt?->toIso8601String(),
            'user' => new UserResource($user),
        ]);
    }

    /** إلغاء التوكن الحالي (Logout). */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out successfully.']);
    }

    /** المستخدم الحالي. */
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }
}
