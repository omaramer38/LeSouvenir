<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * UpdateProductRequest — تحديث منتج (أدمن). كل الحقول اختيارية (sometimes).
 */
class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    public function rules(): array
    {
        $productId = $this->route('product');

        return [
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'string', 'max:150'],
            'slug' => ['sometimes', 'string', 'max:180', Rule::unique('products', 'slug')->ignore($productId)],
            'subtitle' => ['sometimes', 'nullable', 'string', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'original_price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'discount_percent' => ['sometimes', 'nullable', 'numeric', 'between:0,100'],
            'image' => ['sometimes', 'nullable', 'string', 'max:500'],
            'images' => ['sometimes', 'nullable', 'array', 'max:4'],
            'images.*' => ['string', 'max:500'],
            'is_featured' => ['sometimes', 'boolean'],
            'is_box' => ['sometimes', 'boolean'],
            'box_items_count' => ['sometimes', 'nullable', 'integer', 'min:2', 'max:50'],
            'allow_customer_notes' => ['sometimes', 'boolean'],
            'customer_notes_placeholder' => ['sometimes', 'nullable', 'string', 'max:255'],
            'stock_quantity' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'burn_time' => ['sometimes', 'nullable', 'string', 'max:80'],
            'ingredients' => ['sometimes', 'nullable', 'string'],
            'how_to_use' => ['sometimes', 'nullable', 'string'],
            'safety' => ['sometimes', 'nullable', 'string'],
            'notes' => ['sometimes', 'nullable', 'array'],
            'scents' => ['sometimes', 'nullable', 'array'],
            'scents.*' => ['integer', 'exists:scents,id'],
            'collections' => ['sometimes', 'nullable', 'array'],
            'collections.*' => ['integer', 'exists:collections,id'],
        ];
    }
}
