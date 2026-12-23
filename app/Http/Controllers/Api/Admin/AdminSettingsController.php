<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateSettingsRequest;
use App\Http\Resources\SettingsResource;
use App\Models\Setting;
use App\Services\MailConfigService;
use App\Services\StoreSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class AdminSettingsController extends Controller
{
    public function __construct(
        private readonly StoreSettingsService $settings,
        private readonly MailConfigService $mailConfig,
    ) {
    }

    public function show(): SettingsResource
    {
        $this->authorize('viewAny', Setting::class);

        return new SettingsResource($this->settings->allForAdmin());
    }

    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        $this->authorize('update', Setting::class);

        $updated = $this->settings->update($request->validated(), $request->user()->id);

        return (new SettingsResource($updated))->response();
    }

    /** إرسال رسالة اختبار لتأكيد عمل إعدادات الـSMTP قبل استخدامها مع العملاء. */
    public function testEmail(Request $request): JsonResponse
    {
        $this->authorize('update', Setting::class);

        $data = $request->validate([
            'to' => ['required', 'email', 'max:255'],
        ]);

        try {
            $this->mailConfig->applyFromSettings();
            Mail::raw(
                "This is a test email from Le Souvenir Admin Studio.\nYour SMTP settings are working correctly!",
                function ($msg) use ($data) {
                    $msg->to($data['to'])->subject('Le Souvenir — SMTP Test Email');
                }
            );

            return response()->json(['message' => "Test email sent successfully to {$data['to']}."]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Failed to send test email. Please check your SMTP host, port, encryption, and credentials.',
            ], 422);
        }
    }
}
