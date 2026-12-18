<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterCustomerRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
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
 * - فشل تسجيل الدخول: رسالة عامة واحدة (لا تكشف أي إيميل مسجل).
 * - Rate limiting على /login عبر throttle:auth (5 محاولات/دقيقة).
 * - الأدمن لا يُسجَّل من endpoint عام — حسابه يُنشأ من الـSeeder فقط.
 */
class AuthController extends Controller
{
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
        $user = User::where('email', $request->validated('email'))->first();

        if (! $user || $user->role !== $requiredRole || ! Hash::check($request->validated('password'), $user->password_hash)) {
            throw ValidationException::withMessages([
                'email' => ['Invalid credentials.'],
            ]);
        }

        $token = $user->createToken('api', [$requiredRole])->plainTextToken;

        return response()->json([
            'token' => $token,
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
