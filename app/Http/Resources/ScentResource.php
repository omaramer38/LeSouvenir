<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ScentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'is_active' => $this->is_active,
            'products_count' => $this->whenCounted('products'),
            // حقول pivot (عند تحميل scents عبر علاقة المنتج)
            'price_adjustment' => $this->whenPivotLoaded('product_scents', fn () => $this->pivot->price_adjustment),
            'is_available' => $this->whenPivotLoaded('product_scents', fn () => (bool) $this->pivot->is_available),
            'image' => $this->whenPivotLoaded('product_scents', fn () => $this->pivot->image),
            'display_order' => $this->whenPivotLoaded('product_scents', fn () => $this->pivot->display_order),
        ];
    }
}
