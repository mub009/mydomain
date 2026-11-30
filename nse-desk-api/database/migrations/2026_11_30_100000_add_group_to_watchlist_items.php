<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Watchlist groups: each stock can sit in one named group (e.g. "Long term", "Swing"). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('watchlist_items', function (Blueprint $table) {
            $table->string('group_name', 40)->nullable()->after('symbol');
            $table->index(['user_id', 'group_name']);
        });
    }

    public function down(): void
    {
        Schema::table('watchlist_items', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'group_name']);
            $table->dropColumn('group_name');
        });
    }
};
