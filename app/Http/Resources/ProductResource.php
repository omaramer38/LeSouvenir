<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * ProductResource — بيانات المنتج العامة.
 * لا شيء حساس في المنتج؛ rating/reviews تُحسب عبر endpoints التقييمات (لا تُخزَّن).
 */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'subtitle' => $this->subtitle,
            'description' => $this->description,
            'price' => $this->price,
            'original_price' => $this->original_price,
            'discount_percent' => $this->discount_percent,
            // تجميعات التقييمات المعتمدة (تظهر في استعلامات المتجر فقط — 0/0 خارجها)
            'rating' => round((float) ($this->rating ?? 0), 1),
            'reviews_count' => (int) ($this->reviews_count ?? 0),
            'image' => $this->image,
            'is_featured' => $this->is_featured,
            'is_box' => (bool) $this->is_box,
            'box_items_count' => $this->box_items_count !== null ? (int) $this->box_items_count : null,
            'allow_customer_notes' => $this->allow_customer_notes !== false,
            'customer_notes_placeholder' => $this->customer_notes_placeholder,
            'stock_quantity' => $this->stock_quantity,
            'views_count' => (int) ($this->views_count ?? 0),
            'burn_time' => $this->burn_time,
            'ingredients' => $this->ingredients,
            'how_to_use' => $this->how_to_use,
            'safety' => $this->safety,
            'notes' => $this->notes,
            'category' => $this->whenLoaded('category', fn () => new CategoryResource($this->category)),
            'images' => $this->whenLoaded('images', fn () => $this->images->map(fn ($img) => [
                'path' => $img->path,
                'is_primary' => $img->is_primary,
                'sort_order' => $img->sort_order,
            ])),
            'scents' => $this->whenLoaded('scents', fn () => ScentResource::collection($this->scents)),
            'collections' => $this->whenLoaded('collections', fn () => $this->collections->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
            ])),
        ];
    }
}
