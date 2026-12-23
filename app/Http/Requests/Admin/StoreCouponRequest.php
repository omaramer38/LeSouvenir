<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * StoreCouponRequest — إنشاء كوبون (أدمن).
 * used_count لا يُقبل — عداد يديره النظام ذرّيًا.
 */
class StoreCouponRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('code') && is_string($this->input('code'))) {
            $this->merge(['code' => mb_strtoupper(trim($this->input('code')))]);
        }
    }

    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:50', 'unique:coupons,code'],
            'type' => ['required', 'string', Rule::in(['percentage', 'fixed'])],
            'value' => [
                'required', 'numeric', 'gt:0',
                function ($attribute, $value, $fail) {
                    if ($this->input('type') === 'percentage' && (float) $value > 100) {
                        $fail('Percentage value must not exceed 100.');
                    }
                },
            ],
            'expires_at' => ['nullable', 'date'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'min_order' => ['nullable', 'numeric', 'min:0'],
            'applies_to' => ['nullable', 'string', Rule::in(['all', 'products', 'collections'])],
            'is_active' => ['nullable', 'boolean'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
            'collection_ids' => ['nullable', 'array'],
            'collection_ids.*' => ['integer', 'exists:collections,id'],
        ];
    }
}
