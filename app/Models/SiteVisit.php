<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteVisit extends Model
{
    protected $fillable = [
        'visitor_hash',
        'visit_date',
        'first_path',
        'page_views',
    ];

    protected function casts(): array
    {
        return [
            'visit_date' => 'date',
            'page_views' => 'integer',
        ];
    }
}
