<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;

/**
 * MailConfigService — تطبيق إعدادات الـSMTP المحفوظة من لوحة الأدمن ديناميكيًا وقت الإرسال،
 * مع تشفير كلمة مرور الـSMTP في قاعدة البيانات وعدم كشفها في أي استجابة API.
 */
class MailConfigService
{
    public function applyFromSettings(): void
    {
        $mail = Setting::find('mail')?->value;
        if (! is_array($mail)) {
            return;
        }

        $host = trim((string) ($mail['host'] ?? ''));
        $port = (int) ($mail['port'] ?? 0);
        $username = trim((string) ($mail['username'] ?? ''));
        $encryptedPassword = (string) ($mail['encryptedPassword'] ?? '');
        $encryption = trim((string) ($mail['encryption'] ?? 'tls'));
        $fromAddress = trim((string) ($mail['fromAddress'] ?? ''));
        $fromName = trim((string) ($mail['fromName'] ?? 'Le Souvenir'));

        if ($host !== '' && $port > 0) {
            Config::set('mail.default', 'smtp');
            Config::set('mail.mailers.smtp.host', $host);
            Config::set('mail.mailers.smtp.port', $port);
            Config::set('mail.mailers.smtp.scheme', match ($encryption) {
                'ssl' => 'smtps',
                'tls' => 'smtp',
                default => null,
            });
            if ($username !== '') {
                Config::set('mail.mailers.smtp.username', $username);
            }
            if ($encryptedPassword !== '') {
                try {
                    Config::set('mail.mailers.smtp.password', Crypt::decryptString($encryptedPassword));
                } catch (\Throwable) {
                    // تجاهل إذا تعذر فك التشفير (يبقى من .env)
                }
            }
            Mail::purge('smtp');
        }

        if ($fromAddress !== '' && filter_var($fromAddress, FILTER_VALIDATE_EMAIL)) {
            Config::set('mail.from.address', $fromAddress);
        }
        if ($fromName !== '') {
            Config::set('mail.from.name', $fromName);
        }
    }

    public function getNotificationEmail(): ?string
    {
        $mail = Setting::find('mail')?->value ?? [];
        $email = trim((string) ($mail['notificationEmail'] ?? ''));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $email;
        }

        $contact = Setting::find('contact')?->value ?? [];
        $fallback = trim((string) ($contact['notificationEmail'] ?? ''));

        return ($fallback !== '' && filter_var($fallback, FILTER_VALIDATE_EMAIL)) ? $fallback : null;
    }
}
