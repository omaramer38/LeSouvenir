<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * OrderItemResource — عنصر طلب (Snapshots مخزنة وقت الشراء — لا إعادة حساب).
 */
class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product_name' => $this->product_name,
            'scent_name' => $this->scent_name,
            'customer_note' => $this->customer_note,
            'unit_price' => $this->unit_price,
            'quantity' => $this->quantity,
            'line_total' => $this->line_total,
            'image_path' => $this->image_path,
        ];
    }
}
