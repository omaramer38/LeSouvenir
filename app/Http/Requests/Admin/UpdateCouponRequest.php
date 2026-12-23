<?php

namespace App\Http\Requests\Admin;

use App\Models\Coupon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCouponRequest extends FormRequest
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
        $couponId = $this->route('coupon');

        return [
            'code' => ['sometimes', 'string', 'max:50', Rule::unique('coupons', 'code')->ignore($couponId)],
            'type' => ['sometimes', 'string', Rule::in(['percentage', 'fixed'])],
            'value' => [
                'sometimes', 'numeric', 'gt:0',
                function ($attribute, $value, $fail) use ($couponId) {
                    $type = $this->input('type') ?? Coupon::whereKey($couponId)->value('type');
                    if ($type === 'percentage' && (float) $value > 100) {
                        $fail('Percentage value must not exceed 100.');
                    }
                },
            ],
            'expires_at' => ['sometimes', 'nullable', 'date'],
            'usage_limit' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'min_order' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'applies_to' => ['sometimes', 'string', Rule::in(['all', 'products', 'collections'])],
            'is_active' => ['sometimes', 'boolean'],
            'product_ids' => ['sometimes', 'nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
            'collection_ids' => ['sometimes', 'nullable', 'array'],
            'collection_ids.*' => ['integer', 'exists:collections,id'],
        ];
    }
}
