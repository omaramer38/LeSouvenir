<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Http\Resources\UserResource;
use App\Mail\PromotionalOfferMail;
use App\Models\Order;
use App\Models\User;
use App\Services\CustomerService;
use App\Services\MailConfigService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class AdminCustomerController extends Controller
{
    public function __construct(
        private readonly CustomerService $customers,
        private readonly MailConfigService $mailConfig,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
        ]);

        return UserResource::collection(
            $this->customers->paginate($validated['search'] ?? null, $this->perPage($request, 20))
        )->response();
    }

    public function show(int $customerId): JsonResponse
    {
        $customer = $this->customers->find($customerId);

        abort_unless($customer, 404, 'Customer not found.');

        return (new UserResource($customer))->response();
    }

    public function orders(Request $request, int $customerId): JsonResponse
    {
        // تأكد أن المعرّف فعليًا لعميل (لا أدمن) — قائمة العملاء تستبعد الأدمن
        $customer = $this->customers->find($customerId);
        abort_unless($customer && ! $customer->isAdmin(), 404, 'Customer not found.');

        return OrderResource::collection(
            $this->customers->orders($customerId, $this->perPage($request, 20))
        )->response();
    }

    /** إرسال بريد ترويجي / عرض جديد للعملاء (مسجّلين + ضيوف). */
    public function sendOffer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'subject' => ['required', 'string', 'max:150'],
            'headline' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:4000'],
            'coupon_code' => ['nullable', 'string', 'max:50'],
            'cta_text' => ['nullable', 'string', 'max:60'],
        ]);

        $recipients = [];

        User::where('role', 'customer')
            ->whereNotNull('email')
            ->select(['id', 'name', 'email'])
            ->chunkById(200, function ($users) use (&$recipients) {
                foreach ($users as $user) {
                    $key = strtolower(trim($user->email));
                    if ($key !== '' && filter_var($key, FILTER_VALIDATE_EMAIL)) {
                        $recipients[$key] = $user->name;
                    }
                }
            });

        Order::whereNotNull('customer_email')
            ->select(['id', 'customer_name', 'customer_email'])
            ->chunkById(200, function ($orders) use (&$recipients) {
                foreach ($orders as $order) {
                    $key = strtolower(trim((string) $order->customer_email));
                    if ($key !== '' && ! isset($recipients[$key]) && filter_var($key, FILTER_VALIDATE_EMAIL)) {
                        $recipients[$key] = $order->customer_name;
                    }
                }
            });

        $this->mailConfig->applyFromSettings();

        $sent = 0;
        $failed = 0;
        $couponCode = isset($data['coupon_code']) && trim($data['coupon_code']) !== '' ? trim($data['coupon_code']) : null;
        $ctaText = isset($data['cta_text']) && trim($data['cta_text']) !== '' ? trim($data['cta_text']) : 'Shop the Collection';

        foreach ($recipients as $email => $name) {
            try {
                Mail::to($email)->send(new PromotionalOfferMail(
                    emailSubject: trim($data['subject']),
                    headline: trim($data['headline']),
                    bodyText: trim($data['message']),
                    couponCode: $couponCode,
                    ctaText: $ctaText,
                    customerName: $name ?: null,
                ));
                $sent++;
            } catch (\Throwable $e) {
                $failed++;
                report($e);
            }
        }

        return response()->json([
            'sent' => $sent,
            'failed' => $failed,
            'total' => count($recipients),
        ]);
    }
}
