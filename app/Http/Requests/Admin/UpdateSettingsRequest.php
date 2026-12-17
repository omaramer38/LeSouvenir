<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * UpdateSettingsRequest — تحديث إعدادات المتجر.
 * يتحقق أن كل مفتاح طبقة أولى من المفاتيح المسموحة (الـService يرفض أي شيء آخر).
 */
class UpdateSettingsRequest extends FormRequest
{
    private const ALLOWED_KEYS = ['contact', 'payment', 'homepage', 'policies', 'delivery', 'mail'];

    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    public function rules(): array
    {
        $rules = [];
        foreach (self::ALLOWED_KEYS as $key) {
            $rules[$key] = ['sometimes', 'array'];
        }

        return $rules;
    }
}
