<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Multi QR (App\Support\MultiQr): scans per link's QR code,
    // { INSTAGRAM: 12, WHATSAPP: 3, ... }.
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $table) {
            $table->json('multiQrScans')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('businesses', fn (Blueprint $table) => $table->dropColumn('multiQrScans'));
    }
};
