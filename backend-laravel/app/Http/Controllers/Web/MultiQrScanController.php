<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Support\Cards\CardEngine;
use App\Support\MultiQr;

// A scanned Multi QR code (App\Support\MultiQr): /m/<slug>/<link> counts the
// scan and sends the customer to the business's link — or, for Save Us,
// hands the phone the business's contact to save.
class MultiQrScanController extends Controller
{
    public function __invoke(string $slug, string $key)
    {
        $key = strtoupper($key);
        $business = Business::with(['category', 'hours' => fn ($q) => $q->orderBy('dayOfWeek')])->where('slug', $slug)->first();
        abort_unless($business && MultiQr::live($business), 404);
        $target = MultiQr::target($business, $key);
        abort_unless($target !== null, 404);
        MultiQr::countScan($business, $key);

        if ($key === 'SAVE') {
            return response(CardEngine::vcard(CardEngine::details($business)))
                ->header('Content-Type', 'text/vcard; charset=UTF-8')
                ->header('Content-Disposition', 'inline; filename="'.$business->slug.'.vcf"')
                ->header('Cache-Control', 'no-store');
        }

        return redirect()->away($target)->header('Cache-Control', 'no-store');
    }
}
