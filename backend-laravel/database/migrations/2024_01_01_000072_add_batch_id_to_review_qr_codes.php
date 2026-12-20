<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

// Which "Generate boards" run made a board, so a dealer's QR Boards tab can
// list each generated batch with its own share link. Boards made before this
// are grouped by who made them, their label and the minute they were made.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('review_qr_codes', function (Blueprint $table) {
            $table->string('batchId', 36)->nullable();
            $table->index('batchId');
        });

        $groups = [];
        DB::table('review_qr_codes')->whereNull('batchId')->whereNotNull('createdById')
            ->orderBy('createdAt')->select(['id', 'createdById', 'batchLabel', 'createdAt'])
            ->chunk(500, function ($rows) use (&$groups) {
                foreach ($rows as $row) {
                    $key = $row->createdById.'|'.$row->batchLabel.'|'.substr((string) $row->createdAt, 0, 16);
                    $groups[$key] ??= (string) Str::uuid();
                    DB::table('review_qr_codes')->where('id', $row->id)->update(['batchId' => $groups[$key]]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('review_qr_codes', function (Blueprint $table) {
            $table->dropIndex(['batchId']);
            $table->dropColumn('batchId');
        });
    }
};
