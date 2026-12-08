<?php

namespace App\Support;

use App\Models\Business;

/**
 * Multi QR (a feature the dealer gives the business,
 * BusinessFeatures::MULTI_QR): a QR code of its own for each of the
 * business's links — Instagram, Facebook, Save Us, WhatsApp, Google review,
 * email, website, location and its other social media — to print or share
 * one by one, where One Review puts them all behind a single QR code.
 *
 * Each code carries a short address on Markkito, /m/<slug>/<link>, which
 * counts the scan and sends the customer on to the link as it is now, so a
 * printed code keeps working when the business changes a username.
 * businesses.multiQrScans counts scans per link: { INSTAGRAM: 12, ... }.
 * The links are the ones the One Review page shows (OneReview::tiles), in
 * the same order.
 */
class MultiQr
{
    // What a printed code says above it, per link.
    public const HEADLINES = [
        'INSTAGRAM' => 'Follow us on Instagram',
        'FACEBOOK' => 'Follow us on Facebook',
        'SAVE' => 'Save our contact',
        'WHATSAPP' => 'Chat with us on WhatsApp',
        'GOOGLE' => 'Review us on Google',
        'EMAIL' => 'Email us',
        'WEBSITE' => 'Visit our website',
        'DIRECTIONS' => 'Find our location',
        'YOUTUBE' => 'Subscribe on YouTube',
        'TIKTOK' => 'Follow us on TikTok',
        'X' => 'Follow us on X',
        'LINKEDIN' => 'Follow us on LinkedIn',
        'SNAPCHAT' => 'Add us on Snapchat',
        'THREADS' => 'Follow us on Threads',
        'PINTEREST' => 'Follow us on Pinterest',
        'TELEGRAM' => 'Join us on Telegram',
    ];

    // Short names on the dashboard.
    public const LABELS = ['GOOGLE' => 'Google review', 'SAVE' => 'Save contact', 'DIRECTIONS' => 'Location', 'EMAIL' => 'Email', 'WEBSITE' => 'Website', 'X' => 'X (Twitter)'];

    /** The codes work while the listing is live and has the feature. */
    public static function live(Business $business): bool
    {
        return $business->status === 'PUBLISHED' && BusinessFeatures::has($business, BusinessFeatures::MULTI_QR);
    }

    /** The address a link's QR code carries. */
    public static function scanUrl(Business $business, string $key): string
    {
        return rtrim((string) config('app.url'), '/')."/m/{$business->slug}/".strtolower($key);
    }

    /**
     * One entry per link the business has set up, for the dashboard.
     *
     * @return array<int, array{key: string, label: string, headline: string, href: string, url: string, scans: int, icon: string, tint: string, colors: string[]}>
     */
    public static function items(Business $business): array
    {
        $scans = is_array($business->multiQrScans) ? $business->multiQrScans : [];

        return array_map(fn ($t) => [
            'key' => $t['key'],
            'label' => self::LABELS[$t['key']] ?? (OneReview::LINKS[$t['key']]['label'] ?? $t['label']),
            'headline' => self::HEADLINES[$t['key']] ?? $t['label'],
            'href' => $t['href'],
            'url' => self::scanUrl($business, $t['key']),
            'scans' => (int) ($scans[$t['key']] ?? 0),
            'icon' => BrandIcons::icon($t['key']),
            'tint' => BrandIcons::tint($t['key']),
            // The tint's colours, for the downloaded picture's icon.
            'colors' => self::colors($t['key']),
        ], OneReview::tiles($business));
    }

    /** A tint's colours, in order; none for an icon in its own colours. */
    public static function colors(string $key): array
    {
        preg_match_all('/#[0-9a-fA-F]{3,6}\b/', BrandIcons::tint($key), $m);

        return $m[0];
    }

    /** Where a link's code sends the customer now; null when it isn't set up. */
    public static function target(Business $business, string $key): ?string
    {
        foreach (OneReview::tiles($business) as $t) {
            if ($t['key'] === $key) {
                return $t['href'];
            }
        }

        return null;
    }

    public static function countScan(Business $business, string $key): void
    {
        $scans = is_array($business->multiQrScans) ? $business->multiQrScans : [];
        $scans[$key] = (int) ($scans[$key] ?? 0) + 1;
        $business->forceFill(['multiQrScans' => $scans])->saveQuietly();
    }
}
