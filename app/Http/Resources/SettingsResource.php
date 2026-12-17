<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * SettingsResource — إعدادات المتجر.
 * (الإعدادات لا تحتوي credentials — مفاتيح تشغيل فقط؛ لا تسريب محتمل.)
 */
class SettingsResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'contact' => $this['contact'] ?? [],
            'delivery' => $this['delivery'] ?? [],
            'payment' => $this['payment'] ?? [],
            'homepage' => $this['homepage'] ?? [],
            'policies' => $this['policies'] ?? [],
            'mail' => $this->when(isset($this['mail']), fn () => $this['mail']),
        ];
    }
}
