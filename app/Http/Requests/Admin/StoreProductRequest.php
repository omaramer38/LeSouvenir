<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * StoreProductRequest — إنشاء منتج (أدمن).
 * scents/collections عبارة عن معرفات pivots — لا بيانات عشوائية.
 */
class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    public function rules(): array
    {
        return [
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:180', 'unique:products,slug'],
            'subtitle' => ['nullable', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'original_price' => ['nullable', 'numeric', 'min:0'],
            'discount_percent' => ['nullable', 'numeric', 'between:0,100'],
            'image' => ['nullable', 'string', 'max:500'],
            'images' => ['nullable', 'array', 'max:4'],
            'images.*' => ['string', 'max:500'],
            'is_featured' => ['nullable', 'boolean'],
            'is_box' => ['nullable', 'boolean'],
            'box_items_count' => ['nullable', 'integer', 'min:2', 'max:50', 'required_if:is_box,true'],
            'allow_customer_notes' => ['nullable', 'boolean'],
            'customer_notes_placeholder' => ['nullable', 'string', 'max:255'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'burn_time' => ['nullable', 'string', 'max:80'],
            'ingredients' => ['nullable', 'string'],
            'how_to_use' => ['nullable', 'string'],
            'safety' => ['nullable', 'string'],
            'notes' => ['nullable', 'array'],
            'scents' => ['nullable', 'array'],
            'scents.*' => ['integer', 'exists:scents,id'],
            'collections' => ['nullable', 'array'],
            'collections.*' => ['integer', 'exists:collections,id'],
        ];
    }
}
