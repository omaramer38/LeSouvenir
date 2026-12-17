<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_visits', function (Blueprint $table) {
            $table->id();
            $table->string('visitor_hash', 64)->index();
            $table->date('visit_date')->index();
            $table->string('first_path', 255)->default('/');
            $table->unsignedInteger('page_views')->default(1);
            $table->timestamps();

            // زائر واحد فريد لكل يوم — يمنع التكرار ويحافظ على دقة الإحصائيات وحجم الجدول صغيرًا
            $table->unique(['visitor_hash', 'visit_date'], 'site_visits_visitor_date_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_visits');
    }
};
