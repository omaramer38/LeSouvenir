<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->boolean('is_box')->default(false)->after('is_featured');
            $table->unsignedSmallInteger('box_items_count')->nullable()->after('is_box');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('scent_name', 500)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['is_box', 'box_items_count']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('scent_name', 80)->nullable()->change();
        });
    }
};
