<?php

namespace App\Support;

use App\Models\Business;

// Resolves a business's review/contact channels to a URL. $source is any
// array-ish (Eloquent model or plain array) carrying the same field names as
// the Business model: googlePlaceId, googleReviewUrl, instagramUsername,
// facebookPageUrl, youtubeUrl, website, latitude, longitude, slug.
class ReviewChannels
{
    public const ALL = [
        'GOOGLE', 'INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WEBSITE', 'DIRECTIONS', 'MARKKITO', 'MARKKITO_REVIEW', 'AI_REVIEW', 'ONE_REVIEW',
        // The business's contacts and other social media, for Multi QR boards.
        'SAVE', 'WHATSAPP', 'EMAIL', 'TIKTOK', 'X', 'LINKEDIN', 'SNAPCHAT', 'THREADS', 'PINTEREST', 'TELEGRAM',
    ];

    // Social networks kept in businesses.socialLinks (SocialLinks), by channel.
    private const SOCIAL = ['TIKTOK' => 'tiktok', 'X' => 'x', 'LINKEDIN' => 'linkedin', 'SNAPCHAT' => 'snapchat', 'THREADS' => 'threads', 'PINTEREST' => 'pinterest', 'TELEGRAM' => 'telegram'];

    private static function get(mixed $source, string $key): mixed
    {
        return is_array($source) ? ($source[$key] ?? null) : $source->{$key} ?? null;
    }

    // Google's canonical "write a review" deep link. Scanning it on a phone
    // opens the Maps app straight on the review composer for that place.
    public static function google(mixed $source): ?string
    {
        if ($url = self::get($source, 'googleReviewUrl')) {
            return $url;
        }
        if ($placeId = self::get($source, 'googlePlaceId')) {
            return 'https://search.google.com/local/writereview?placeid='.rawurlencode($placeId);
        }

        return null;
    }

    public static function instagram(mixed $source): ?string
    {
        $username = self::instagramUsername((string) self::get($source, 'instagramUsername'));

        return $username ? "https://www.instagram.com/{$username}/" : null;
    }

    // Paths on instagram.com that aren't a profile.
    private const INSTAGRAM_NOT_PROFILES = ['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'accounts', 'direct', 'about', 'legal', 'developer', 'share'];

    /**
     * The Instagram username in whatever was typed or pasted: "furnitech1",
     * "@furnitech1", "instagram.com/furnitech1" or a link copied from the app,
     * like https://www.instagram.com/furnitech1?igsh=… (the part after ? is
     * dropped). null = no username in it (empty, or a post / reel link).
     */
    public static function instagramUsername(?string $raw): ?string
    {
        $raw = trim((string) $raw);
        if ($raw === '') {
            return null;
        }
        if (preg_match('#^(?:https?://)?(?:[a-z]+\.)?(?:instagram\.com|instagr\.am)(?:/|$)(.*)$#i', $raw, $m)) {
            // The first part of the path, without ?… or #….
            $first = explode('/', trim(preg_split('/[?#]/', $m[1])[0], '/'))[0] ?? '';
            if ($first === '' || in_array(strtolower($first), self::INSTAGRAM_NOT_PROFILES, true)) {
                return null;
            }
            $raw = $first;
        }
        $username = ltrim(preg_split('/[?#\/\s]/', $raw)[0], '@');

        // Instagram usernames: letters, numbers, dots and underscores, up to 30.
        return preg_match('/^[A-Za-z0-9._]{1,30}$/', $username) ? $username : null;
    }

    public static function facebook(mixed $source): ?string
    {
        $base = ProfileLink::url('facebook', self::get($source, 'facebookPageUrl'));
        if (! $base) {
            return null;
        }
        // The reviews tab of a page; a link with ?… (profile.php?id=…) opens as it is.
        $base = rtrim($base, '/');

        return str_contains($base, '/reviews') || str_contains($base, '?') ? $base : "{$base}/reviews";
    }

    public static function youtube(mixed $source): ?string
    {
        return ProfileLink::url('youtube', self::get($source, 'youtubeUrl'));
    }

    // Turn-by-turn navigation to the shop. Built from the coordinates
    // already on the listing, so it needs no setup from the owner and is
    // always available.
    public static function directions(mixed $source): ?string
    {
        $lat = self::get($source, 'latitude');
        $lng = self::get($source, 'longitude');
        if ($lat === null || $lng === null) {
            return null;
        }

        return "https://www.google.com/maps/dir/?api=1&destination={$lat},{$lng}";
    }

    public static function website(mixed $source): ?string
    {
        $raw = trim((string) self::get($source, 'website'));
        if ($raw === '') {
            return null;
        }

        return preg_match('#^https?://#i', $raw) ? $raw : "https://{$raw}";
    }

    // The shop's own page on Markkito. Unlike every other channel this
    // needs nothing from the owner — the slug exists as soon as the listing
    // does — so a board pointed here works from the moment it is assigned.
    public static function markkito(mixed $source): ?string
    {
        $slug = self::get($source, 'slug');
        if (! $slug) {
            return null;
        }

        return config('frontend.origin')."/business/{$slug}";
    }

    // Same page, opened on the review composer, for boards whose whole
    // purpose is collecting reviews on Markkito.
    public static function markkitoReview(mixed $source): ?string
    {
        $base = self::markkito($source);

        return $base ? "{$base}?review=1" : null;
    }

    // The business's AI Google Review page (customers get a review written
    // for them, then post it on Google) — when it has that feature.
    public static function aiReview(mixed $source): ?string
    {
        return self::featurePage($source, BusinessFeatures::AI_REVIEW, 'review');
    }

    // Its One Review page: every review and social link on one screen — when it has that feature.
    public static function oneReview(mixed $source): ?string
    {
        return self::featurePage($source, BusinessFeatures::ONE_REVIEW, 'one');
    }

    /**
     * Save Us, WhatsApp and Email: the business's own contacts, from its
     * listing (a saved business only, as on its visiting card). Save Us is
     * its contact as a .vcf, which the phone offers to save.
     */
    public static function contact(mixed $source, string $channel): ?string
    {
        if (! $source instanceof Business) {
            return null;
        }
        $d = \App\Support\Cards\CardEngine::details($source);

        return match ($channel) {
            'SAVE' => ($d['phone'] || $d['whatsappHref'] || $d['email']) && $source->slug
                ? config('frontend.origin')."/contact/{$source->slug}.vcf" : null,
            'WHATSAPP' => $d['whatsappHref'],
            'EMAIL' => $d['email'] ? 'mailto:'.$d['email'] : null,
            default => null,
        };
    }

    private static function featurePage(mixed $source, string $feature, string $path): ?string
    {
        $slug = self::get($source, 'slug');
        if (! $slug || (($source instanceof Business || is_array($source)) && ! BusinessFeatures::has($source, $feature))) {
            return null;
        }

        return config('frontend.origin')."/{$path}/{$slug}";
    }

    public static function resolve(mixed $source, string $channel): ?string
    {
        return match ($channel) {
            'GOOGLE' => self::google($source),
            'INSTAGRAM' => self::instagram($source),
            'FACEBOOK' => self::facebook($source),
            'YOUTUBE' => self::youtube($source),
            'WEBSITE' => self::website($source),
            'DIRECTIONS' => self::directions($source),
            'MARKKITO' => self::markkito($source),
            'MARKKITO_REVIEW' => self::markkitoReview($source),
            'AI_REVIEW' => self::aiReview($source),
            'ONE_REVIEW' => self::oneReview($source),
            'SAVE', 'WHATSAPP', 'EMAIL' => self::contact($source, $channel),
            'TIKTOK', 'X', 'LINKEDIN', 'SNAPCHAT', 'THREADS', 'PINTEREST', 'TELEGRAM' => $source instanceof Business ? SocialLinks::url($source, self::SOCIAL[$channel]) : null,
            default => null,
        };
    }

    // Which channels this business has actually configured, in display order.
    public static function available(mixed $source): array
    {
        // Markkito channels are last on purpose: they always resolve, so
        // putting them earlier would silently become the fallback for every
        // board that has no channel set.
        $order = ['GOOGLE', 'INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WEBSITE', 'DIRECTIONS', 'AI_REVIEW', 'ONE_REVIEW', 'MARKKITO_REVIEW', 'MARKKITO'];

        return array_values(array_filter($order, fn ($channel) => self::resolve($source, $channel) !== null));
    }
}
