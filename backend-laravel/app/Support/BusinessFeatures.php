<?php

namespace App\Support;

use App\Exceptions\ApiException;
use App\Models\Business;
use Illuminate\Support\Carbon;

// What a business gets beyond its listing — chosen by the dealer who sets it
// up, for the admin's price in points (FeaturePlans, Points::buyFeature): its own website on a
// subdomain, the digital visiting card, gold-rate posters, and AI-written
// Google reviews for its customers. A business
// sees and uses only the features it has.
//
// businesses.features null means every feature: listings from before
// features existed keep what they had, and listings made by an admin or by
// the owner themselves get them all, free.
class BusinessFeatures
{
    public const WEBSITE = 'WEBSITE';

    public const VISITING_CARD = 'VISITING_CARD';

    public const GOLD_RATE = 'GOLD_RATE';

    public const AI_REVIEW = 'AI_REVIEW';

    public const ONE_REVIEW = 'ONE_REVIEW';

    public const MULTI_QR = 'MULTI_QR';

    public const ALL = [self::WEBSITE, self::VISITING_CARD, self::GOLD_RATE, self::AI_REVIEW, self::ONE_REVIEW, self::MULTI_QR];

    public const LABELS = [
        self::WEBSITE => 'Website (subdomain)',
        self::VISITING_CARD => 'Digital visiting card',
        self::GOLD_RATE => 'Gold rate',
        self::AI_REVIEW => 'AI Google Review',
        self::ONE_REVIEW => 'One Review',
        self::MULTI_QR => 'Multi QR',
    ];

    public const BLURBS = [
        self::WEBSITE => 'Its own website on a subdomain, with slider, gallery and online shop.',
        self::VISITING_CARD => 'A digital visiting card with its link, QR code and PDF.',
        self::GOLD_RATE => "Today's gold-rate posters with its logo, ready to share.",
        self::AI_REVIEW => 'A review page where AI writes the review for customers to post on Google.',
        self::ONE_REVIEW => 'One QR code that opens all its review and social media links on one page.',
        self::MULTI_QR => 'A separate QR code for each social media and contact link — Instagram, Facebook, WhatsApp and more.',
    ];

    // The Manage-page sections each feature brings.
    public const SECTIONS = [
        self::WEBSITE => ['Website', 'Slider', 'Our Gallery', 'Products', 'Orders', 'Customers'],
        self::VISITING_CARD => ['Visiting Card'],
        self::GOLD_RATE => ['Gold Rate'],
        self::AI_REVIEW => ['AI Google Review'],
        self::ONE_REVIEW => ['One Review'],
        self::MULTI_QR => ['Multi QR'],
    ];

    // Manage-page sections a visiting-card-only business doesn't see.
    // Social Media too: the card's own links (Instagram, Facebook, YouTube, Google review) are set in its Card details.
    public const CARD_ONLY_HIDDEN = ['Hours', 'Services', 'Reviews & QR', 'Social Media', 'SEO'];

    // Manage-page sections a business taken for its One Review QR code (no
    // website) doesn't see: its page shows only contacts and social links.
    public const ONE_REVIEW_HIDDEN = ['Hours', 'Services', 'Reviews & QR', 'SEO'];

    // Manage-page sections a Multi QR business without a website doesn't see:
    // its menu is kept to its QR codes and the links they open (Contact,
    // Social Media, Multi QR, Reviews & QR), plus its other features' pages.
    public const MULTI_QR_HIDDEN = ['Logo', 'Hours', 'Services', 'SEO'];

    // Manage-page sections an AI Google Review business without a website
    // doesn't see. Social Media stays (its Google review link is set there),
    // and Reviews & QR comes back with Multi QR, which uses it.
    public const AI_REVIEW_HIDDEN = ['Hours', 'Services', 'Reviews & QR', 'SEO'];

    /** Has AI Google Review but no website. */
    public static function aiReviewWithoutWebsite(Business|array $business): bool
    {
        return self::has($business, self::AI_REVIEW) && ! self::has($business, self::WEBSITE);
    }

    /** Has Multi QR but no website. */
    public static function multiQrWithoutWebsite(Business|array $business): bool
    {
        return self::has($business, self::MULTI_QR) && ! self::has($business, self::WEBSITE);
    }

    /** Has the One Review QR code but no website. */
    public static function oneReviewWithoutWebsite(Business|array $business): bool
    {
        return self::has($business, self::ONE_REVIEW) && ! self::has($business, self::WEBSITE);
    }

    /** Has the digital visiting card but no website. */
    public static function cardOnly(Business|array $business): bool
    {
        return self::has($business, self::VISITING_CARD) && ! self::has($business, self::WEBSITE);
    }

    public static function rules(): array
    {
        return [
            'features' => ['sometimes', 'array'],
            'features.*' => ['string', 'distinct', 'in:'.implode(',', self::ALL)],
        ];
    }

    /** The features a business has, in the standard order. */
    public static function of(Business|array $business): array
    {
        $raw = $business instanceof Business ? $business->features : ($business['features'] ?? null);

        return $raw === null ? self::ALL : self::clean($raw);
    }

    /** Whether the business has the feature and it hasn't run out (FeaturePlans). */
    public static function has(Business|array $business, string $feature): bool
    {
        if (! in_array($feature, self::of($business), true)) {
            return false;
        }
        $expiry = self::expiry($business, $feature);

        return $expiry === null || $expiry->isFuture();
    }

    /** A timed feature's end date; null for an unlimited one. */
    public static function expiry(Business|array $business, string $feature): ?Carbon
    {
        $raw = $business instanceof Business ? $business->featureExpiry : ($business['featureExpiry'] ?? null);
        $date = is_array($raw) ? ($raw[$feature] ?? null) : null;

        return $date ? Carbon::parse($date) : null;
    }

    /** Listed but past its end date: switched off until the dealer renews it. */
    public static function expired(Business|array $business, string $feature): bool
    {
        return in_array($feature, self::of($business), true) && ! self::has($business, $feature);
    }

    public static function assert(Business $business, string $feature): void
    {
        if (! self::has($business, $feature)) {
            throw ApiException::forbidden('This business doesn’t have the '.mb_strtolower(self::LABELS[$feature]).'. Ask your dealer to add it.');
        }
    }

    /** Known features only, each once, in the standard order. */
    public static function clean(mixed $list): array
    {
        return is_array($list) ? array_values(array_intersect(self::ALL, $list)) : [];
    }

    /** Whether a Manage-page section is open to this business. */
    public static function allowsSection(Business|array $business, string $section): bool
    {
        // A full website has its own channels, so the QR board is redundant.
        if ($section === 'Reviews & QR' && self::has($business, self::WEBSITE)) {
            return false;
        }
        // Multi QR without a website: only its QR pages and the links they
        // open. The logo stays when another feature (card, posters) uses it.
        if (in_array($section, self::MULTI_QR_HIDDEN, true) && self::multiQrWithoutWebsite($business)
            && ! ($section === 'Logo' && array_filter([self::VISITING_CARD, self::GOLD_RATE, self::AI_REVIEW, self::ONE_REVIEW], fn ($f) => self::has($business, $f)))) {
            return false;
        }
        // AI Google Review without a website: none of the listing extras,
        // except Reviews & QR when Multi QR needs it.
        if (in_array($section, self::AI_REVIEW_HIDDEN, true) && self::aiReviewWithoutWebsite($business)
            && ! ($section === 'Reviews & QR' && self::has($business, self::MULTI_QR))) {
            return false;
        }
        // Otherwise Multi QR, which puts the business's QR boards on its
        // links, keeps the page that lists those boards and their scans.
        if ($section === 'Reviews & QR' && self::has($business, self::MULTI_QR)) {
            return true;
        }
        // A business taken for its visiting card alone (no website) is kept
        // to what the card needs: these listing extras are left off its menu.
        // Reviews & QR only comes back for it with Multi QR (above) — a mini website has no QR
        // board to manage — but Social Media does with One Review, AI
        // Google Review or Multi QR, which draw on those links.
        if (in_array($section, self::CARD_ONLY_HIDDEN, true) && self::cardOnly($business)
            && ! ($section === 'Social Media' && (self::has($business, self::ONE_REVIEW) || self::has($business, self::AI_REVIEW) || self::has($business, self::MULTI_QR)))) {
            return false;
        }
        // One Review without a website: no listing extras either.
        if (in_array($section, self::ONE_REVIEW_HIDDEN, true) && self::oneReviewWithoutWebsite($business)) {
            return false;
        }
        foreach (self::SECTIONS as $feature => $sections) {
            if (in_array($section, $sections, true)) {
                return self::has($business, $feature);
            }
        }

        return true;
    }
}
