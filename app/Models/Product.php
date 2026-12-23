<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'category_id',
        'name',
        'slug',
        'subtitle',
        'description',
        'price',
        'original_price',
        'discount_percent',
        'image',
        'is_featured',
        'is_box',
        'box_items_count',
        'allow_customer_notes',
        'customer_notes_placeholder',
        'stock_quantity',
        'burn_time',
        'ingredients',
        'how_to_use',
        'safety',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'original_price' => 'decimal:2',
            'discount_percent' => 'decimal:2',
            'is_featured' => 'boolean',
            'is_box' => 'boolean',
            'box_items_count' => 'integer',
            'allow_customer_notes' => 'boolean',
            'stock_quantity' => 'integer',
            'notes' => 'array',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class);
    }

    public function scents(): BelongsToMany
    {
        return $this->belongsToMany(Scent::class, 'product_scents')
            ->withPivot('price_adjustment', 'is_available', 'image', 'display_order')
            ->using(ProductScent::class);
    }

    public function collections(): BelongsToMany
    {
        return $this->belongsToMany(Collection::class, 'product_collection')
            ->withPivot('display_order')
            ->using(ProductCollection::class);
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function wishlistedBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'wishlist_items')
            ->using(WishlistItem::class);
    }

    public function coupons(): BelongsToMany
    {
        return $this->belongsToMany(Coupon::class, 'coupon_products')
            ->using(CouponProduct::class);
    }
}
