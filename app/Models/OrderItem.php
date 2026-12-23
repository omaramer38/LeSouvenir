<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * OrderItem — عناصر الطلب (Snapshots، بلا timestamps).
 *
 * ⚠️ الأمان: unit_price وline_total (مالية محسوبة خادميًا) وorder_id وproduct_id
 * خارج $fillable — تُضبط داخل معاملة الـCheckout فقط (لا ثقة بأرقام العميل).
 */
class OrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'product_name',
        'scent_name',
        'customer_note',
        'quantity',
        'image_path',
    ];

    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
            'line_total' => 'decimal:2',
            'quantity' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
