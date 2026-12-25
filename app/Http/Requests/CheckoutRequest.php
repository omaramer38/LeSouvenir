<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * CheckoutRequest — يستقبل فقط ما يحتاجه CheckoutService.
 *
 * 🚫 يُرفض (أو يُتجاهل) أي حقل يجب أن يحسبه السيرفر:
 *   total / subtotal / discount / shipping / unit_price / status /
 *   payment_status / user_id / role / verified_by / used_count.
 * (Laravel يتجاهل الحقول غير المعلنة تلقائيًا — هذه القائمة تبقى كتوثيق ودفاع:
 *  الحقول المالية ليست موجودة في rules إطلاقًا.)
 */
class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // ضيوف وعملاء — الـController يضبط user_id من auth فقط
    }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
            'items.*.scent_name' => ['nullable', 'string', 'max:500'],
            'items.*.customer_note' => ['nullable', 'string', 'max:500'],

            'customer.name' => ['required', 'string', 'max:150'],
            'customer.email' => ['nullable', 'string', 'email', 'max:255'],
            'customer.phone' => ['required', 'string', 'min:8', 'max:20'],
            'customer.secondary_phone' => ['nullable', 'string', 'max:20'],
            'customer.city' => ['required', 'string', 'max:100'],
            'customer.district' => ['required', 'string', 'max:100'],
            'customer.street_address' => ['required', 'string', 'max:255'],

            'payment_method' => ['required', 'string', 'in:instapay,vodafone'],
            'governorate' => ['required', 'string', 'max:100'],
            'coupon_code' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],

            // proof_path: مسار صادر عن طبقة الرفع (UploadProofRequest) — نمط مسار صورة نسبي فقط
            'proof_path' => ['nullable', 'string', 'max:500', 'regex:/^[a-zA-Z0-9_\-]+(?:\/[a-zA-Z0-9_\-]+)*\.(?:jpg|jpeg|png|webp)$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'items.min' => 'Your cart is empty.',
            'items.*.quantity.min' => 'Quantity must be at least 1.',
            'proof_path.regex' => 'The payment proof path is invalid.',
        ];
    }
}
