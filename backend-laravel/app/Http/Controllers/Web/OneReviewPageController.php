<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Support\Cards\CardEngine;
use App\Support\OneReview;
use Illuminate\Http\Request;

// The public One Review page at /one/<slug> (App\Support\OneReview): what the
// business's One Review QR code opens — all its review and social links.
class OneReviewPageController extends Controller
{
    public function __invoke(Request $request, string $slug)
    {
        $business = Business::with('category')->where('slug', $slug)->first();
        abort_unless($business && OneReview::live($business), 404);
        $preview = isset(OneReview::STYLES[$request->query('style')]) ? $request->query('style') : null;
        // A style preview from the dashboard isn't a customer visit.
        if (! $preview) {
            Business::whereKey($business->id)->increment('oneReviewViews');
        }

        return response()->view('one-review.page', [
            'b' => CardEngine::details($business),
            'slug' => $business->slug,
            'rating' => $business->reviewCount > 0 ? ['avg' => round((float) $business->avgRating, 1), 'count' => (int) $business->reviewCount] : null,
            // Instagram, Facebook, Save Us, WhatsApp, Google review, Email, Website, Location, then the rest.
            'links' => OneReview::tiles($business),
            // ?style= previews another look from the dashboard's style picker.
            'style' => $preview ?? OneReview::style($business),
        ])->header('Cache-Control', 'no-store');
    }

    // "Save Us": the business's contact as a .vcf, which the phone offers to save.
    public function vcard(string $slug)
    {
        $business = Business::with(['category', 'hours' => fn ($q) => $q->orderBy('dayOfWeek')])->where('slug', $slug)->first();
        abort_unless($business && OneReview::live($business), 404);

        return self::vcardResponse($business);
    }

    // The same contact for any published listing: where a QR board set to
    // Save Us (Multi QR) sends the phone.
    public function contact(string $slug)
    {
        $business = Business::with(['category', 'hours' => fn ($q) => $q->orderBy('dayOfWeek')])->where('slug', $slug)->first();
        abort_unless($business && $business->status === 'PUBLISHED', 404);

        return self::vcardResponse($business);
    }

    private static function vcardResponse(Business $business)
    {
        return response(CardEngine::vcard(CardEngine::details($business)))
            ->header('Content-Type', 'text/vcard; charset=UTF-8')
            ->header('Content-Disposition', 'inline; filename="'.$business->slug.'.vcf"');
    }
}
