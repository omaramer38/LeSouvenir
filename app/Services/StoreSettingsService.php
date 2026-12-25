<?php

namespace App\Services;

use App\Exceptions\Domain\DomainException;
use App\Models\Governorate;
use App\Models\Setting;
use App\Support\MediaStorage;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * StoreSettingsService — إعدادات المتجر (Key-Value في settings + جدول governorates).
 *
 * Business Rules:
 * - القراءة = دمج عميق مع الافتراضيات (مثل normalizeSettings في الكود): أي مفتاح
 *   مفقود من الـDB يُستكمل من الافتراضي — لا انهيار عند نقص مفتاح.
 * - الكتابة: updateOrInsert على المفاتيح المسموحة فقط (contact/payment/homepage/
 *   policies/delivery) + تدقيق.
 * - delivery.governorates خرجت لجدول مستقل (التصميم §2.2) — تُقرأ من governorates.
 *
 * الأمان:
 * - لا قيم حساسة في الإعدادات (بوابات الدفع = مفاتيح تشغيل فقط، لا credentials).
 * - مفاتيح غير معروفة تُرفض (لا إنشاء مفاتيح عشوائية في الـDB).
 */
class StoreSettingsService
{
    /** المفاتيح العامة الظاهرة في المتجر. */
    private const PUBLIC_KEYS = ['contact', 'payment', 'homepage', 'policies', 'delivery'];

    /** المفاتيح المسموحة كطبقة أولى (تطابق التصميم §2.2 + إعدادات البريد للأدمن فقط). */
    private const ALLOWED_KEYS = ['contact', 'payment', 'homepage', 'policies', 'delivery', 'mail'];

    /** الافتراضيات — تطابق SettingsSeeder (مصدر القراءة عند نقص مفتاح). */
    private const DEFAULT_SETTINGS = [
        'contact' => [
            'phone' => '01012345678',
            'whatsapp' => '01012345678',
            'instagram' => 'lesouvenir',
            'facebook' => 'lesouvenir',
            'tiktok' => 'lesouvenir',
        ],
        'delivery' => [
            'defaultShippingCost' => 65,
            'freeShippingAbove' => 500,
        ],
        'payment' => [
            'instapay' => true,
            'vodafone' => true,
            'instapayHandle' => '',
            'vodafoneNumber' => '',
        ],
        'homepage' => [
            'bannerImage' => '',
            'heading' => 'Scent the Moment',
            'description' => 'Handcrafted wax melts, candles, burners, tealights, and gift rituals designed to make your home feel personal, warm, and remembered.',
        ],
        'policies' => [
            'privacy' => '',
            'refund' => '',
            'shipping' => '',
            'terms' => '',
        ],
        'mail' => [
            'host' => '',
            'port' => 465,
            'encryption' => 'ssl',
            'username' => '',
            'fromAddress' => '',
            'fromName' => 'Le Souvenir',
            'notificationEmail' => '',
        ],
    ];

    public function __construct(
        private readonly AuditLogService $audit,
    ) {
    }

    /** كل الإعدادات العامة مدموجة مع الافتراضيات (لا تكشف إعدادات الـSMTP أبدًا). */
    public function all(): array
    {
        $rows = Setting::whereIn('key', self::PUBLIC_KEYS)->get()->keyBy('key');

        $result = [];
        foreach (self::PUBLIC_KEYS as $key) {
            $setting = $rows->get($key);
            $base = self::DEFAULT_SETTINGS[$key] ?? [];
            $result[$key] = ($setting !== null && is_array($setting->value))
                ? array_replace_recursive($base, $setting->value)
                : ($setting?->value ?? $base);
        }

        unset($result['contact']['notificationEmail']);

        return $result;
    }

    /** إعدادات لوحة الأدمن شاملةً إعدادات البريد (بدون كشف كلمة المرور). */
    public function allForAdmin(): array
    {
        $result = $this->all();
        $result['mail'] = $this->sanitizeMailForOutput($this->get('mail'));

        unset($result['contact']['notificationEmail']);

        return $result;
    }

    private function sanitizeMailForOutput(array $mail): array
    {
        $hasPassword = ! empty($mail['encryptedPassword']);
        unset($mail['encryptedPassword'], $mail['password']);
        $mail['hasPassword'] = $hasPassword;
        $mail['password'] = '';

        return $mail;
    }

    /**
     * قراءة مفتاح واحد مدموجًا مع افتراضياته (عميق — مثل normalizeSettings):
     * أي مفتاح فرعي مفقود من الـDB يُكتمل من الافتراضي.
     * مفتاح غير معروف يُرجع الـdefault الصريح (أو null) بلا دمج.
     */
    public function get(string $key, mixed $default = null): mixed
    {
        $setting = Setting::find($key);
        if ($setting === null) {
            return $default ?? self::DEFAULT_SETTINGS[$key] ?? null;
        }

        $base = $default ?? self::DEFAULT_SETTINGS[$key] ?? [];

        return is_array($base) && is_array($setting->value)
            ? array_replace_recursive($base, $setting->value)
            : $setting->value;
    }

    /**
     * تحديث إعدادات — patch: [key => value, ...] حيث key من ALLOWED_KEYS فقط.
     * دمج عميق مع القيم الحالية (لا مسح للإعدادات غير المذكورة).
     */
    public function update(array $patch, ?int $actorId = null): array
    {
        return DB::transaction(function () use ($patch, $actorId) {
            $updated = [];

            foreach ($patch as $key => $value) {
                if (! in_array($key, self::ALLOWED_KEYS, true)) {
                    throw new DomainException("Unknown settings key: {$key}");
                }
                if (! is_array($value)) {
                    throw new DomainException("Settings value for '{$key}' must be an object.");
                }

                $current = $this->get($key); // مدموج مع الافتراضيات

                if ($key === 'mail') {
                    $plainPassword = trim((string) ($value['password'] ?? ''));
                    unset($value['password'], $value['hasPassword'], $value['encryptedPassword']);
                    $merged = array_replace_recursive($current, $value);
                    if ($plainPassword !== '') {
                        $merged['encryptedPassword'] = Crypt::encryptString($plainPassword);
                    }
                    $auditBefore = $this->sanitizeMailForOutput($current);
                    $auditAfter = $this->sanitizeMailForOutput($merged);
                } else {
                    $merged = array_replace_recursive($current, $value);
                    $auditBefore = $current;
                    $auditAfter = $merged;

                    if ($key === 'homepage' && array_key_exists('bannerImage', $value)) {
                        MediaStorage::deleteReplacedPublicImage(
                            $current['bannerImage'] ?? null,
                            $merged['bannerImage'] ?? null,
                        );
                    }
                }

                Setting::updateOrInsert(
                    ['key' => $key],
                    ['value' => json_encode($merged), 'updated_at' => now()]
                );

                $this->audit->record('settings.updated', 'settings', null, ['key' => $key, 'value' => $auditBefore], ['key' => $key, 'value' => $auditAfter], $actorId, 'admin');

                $updated[$key] = $key === 'mail' ? $this->sanitizeMailForOutput($merged) : $merged;
            }

            return $updated;
        });
    }

    /** محافظات الشحن النشطة (تُقرأ في كل Checkout — التصميم §2.2). */
    public function activeGovernorates()
    {
        return Governorate::where('is_active', true)
            ->orderBy('sort_order')
            ->get();
    }

    /** كل المحافظات (لوحة الأدمن). */
    public function governorates(): Collection
    {
        return Governorate::orderBy('sort_order')->get();
    }

    public function createGovernorate(array $data, ?int $actorId = null): Governorate
    {
        return DB::transaction(function () use ($data, $actorId) {
            $governorate = Governorate::create($this->sanitizeGovernorate($data));

            $this->audit->record('governorate.created', 'governorate', $governorate->id, null, ['name_en' => $governorate->name_en, 'shipping_cost' => $governorate->shipping_cost], $actorId, 'admin');

            return $governorate->fresh();
        });
    }

    public function updateGovernorate(int $id, array $data, ?int $actorId = null): Governorate
    {
        return DB::transaction(function () use ($id, $data, $actorId) {
            $governorate = $this->findGovernorate($id);
            $before = ['name_en' => $governorate->name_en, 'shipping_cost' => $governorate->shipping_cost, 'is_active' => $governorate->is_active];

            $governorate->fill($this->sanitizeGovernorate($data));
            $governorate->save();

            $this->audit->record('governorate.updated', 'governorate', $governorate->id, $before, ['name_en' => $governorate->name_en, 'shipping_cost' => $governorate->shipping_cost, 'is_active' => $governorate->is_active], $actorId, 'admin');

            return $governorate->fresh();
        });
    }

    public function deleteGovernorate(int $id, ?int $actorId = null): void
    {
        DB::transaction(function () use ($id, $actorId) {
            $governorate = $this->findGovernorate($id);

            $this->audit->record('governorate.deleted', 'governorate', $governorate->id, ['name_en' => $governorate->name_en], null, $actorId, 'admin');

            $governorate->delete();
        });
    }

    private function findGovernorate(int $id): Governorate
    {
        $governorate = Governorate::find($id);
        if (! $governorate) {
            throw (new ModelNotFoundException())->setModel(Governorate::class, $id);
        }

        return $governorate;
    }

    private function sanitizeGovernorate(array $data): array
    {
        $allowed = ['name_en', 'name_ar', 'shipping_cost', 'is_active', 'sort_order'];

        $clean = [];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $clean[$field] = $data[$field];
            }
        }

        if (isset($clean['shipping_cost']) && ((float) $clean['shipping_cost'] < 0)) {
            throw new DomainException('Shipping cost cannot be negative.');
        }
        if (isset($clean['sort_order']) && ((int) $clean['sort_order'] < 0)) {
            throw new DomainException('Sort order cannot be negative.');
        }

        return $clean;
    }
}
