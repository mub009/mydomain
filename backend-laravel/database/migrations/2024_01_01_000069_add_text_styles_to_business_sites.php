<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// How the website's About us text looks, set from the dashboard's Contact
// section: {aboutFont, aboutSize}. Null means the default: Georgia, small.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('business_sites', function (Blueprint $table) {
            $table->json('textStyles')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('business_sites', function (Blueprint $table) {
            $table->dropColumn('textStyles');
        });
    }
};
