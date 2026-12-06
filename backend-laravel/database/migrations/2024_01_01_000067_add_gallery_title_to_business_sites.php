<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The website's gallery section can be renamed ("Our Work", "Our Shop"…).
// Null means the default, "Our Gallery".
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('business_sites', function (Blueprint $table) {
            $table->string('galleryTitle', 60)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('business_sites', function (Blueprint $table) {
            $table->dropColumn('galleryTitle');
        });
    }
};
