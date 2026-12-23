<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->boolean('allow_customer_notes')->default(true)->after('box_items_count');
            $table->string('customer_notes_placeholder', 255)->nullable()->after('allow_customer_notes');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('customer_note', 500)->nullable()->after('scent_name');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['allow_customer_notes', 'customer_notes_placeholder']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('customer_note');
        });
    }
};
