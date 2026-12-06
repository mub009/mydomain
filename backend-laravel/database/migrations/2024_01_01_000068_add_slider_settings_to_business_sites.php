<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// How the website's two sliders move, set from the dashboard's Slider and
// Our Gallery sections: {heroAuto, heroSeconds, galleryAuto, gallerySeconds}.
// Null means the defaults: both move by themselves at their usual pace.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('business_sites', function (Blueprint $table) {
            $table->json('sliderSettings')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('business_sites', function (Blueprint $table) {
            $table->dropColumn('sliderSettings');
        });
    }
};
