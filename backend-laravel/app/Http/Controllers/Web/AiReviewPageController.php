<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Support\AiReview;
use App\Support\BusinessAccess;
use App\Support\BusinessFeatures;
use App\Support\WebAuth;
use App\Support\Cards\CardEngine;
use App\Support\ReviewChannels;

// The public AI Google Review page at /review/<slug> (App\Support\AiReview):
// what the business's review QR code or shared link opens.
class AiReviewPageController extends Controller
{
    public function __invoke(string $slug)
    {
        $business = Business::with('category')->where('slug', $slug)->first();
        abort_unless($business && BusinessFeatures::has($business, BusinessFeatures::AI_REVIEW), 404);
        $live = AiReview::live($business);
        // Before it's live, the owner (or their dealer / an admin) can still open it to see it.
        if (! $live) {
            $user = WebAuth::user();
            abort_unless($user && BusinessAccess::canManage(['role' => $user->role, 'sub' => $user->id], $business), 404);
        } else {
            Business::whereKey($business->id)->increment('aiReviewViews');
        }

        $settings = AiReview::settings($business);

        return response()->view('ai-review.page', [
            'b' => CardEngine::details($business),
            'slug' => $business->slug,
            'googleUrl' => ReviewChannels::google($business),
            'languages' => collect($settings['languages'])->map(fn ($code) => ['code' => $code, 'label' => AiReview::LANGUAGES[$code][1]])->all(),
            'theme' => AiReview::themeColors($settings['theme']),
            'themeKey' => $settings['theme'],
            'askRating' => $settings['askRating'],
            'previewNote' => $live ? null : AiReview::notLiveReason($business),
        ])->header('Cache-Control', 'no-store');
    }
}
