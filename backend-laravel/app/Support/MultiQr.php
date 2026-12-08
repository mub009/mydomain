<?php

namespace App\Support;

use App\Models\Business;
use App\Models\ReviewQrCode;

/**
 * Multi QR (a feature the dealer gives the business,
 * BusinessFeatures::MULTI_QR): one of the QR boards already generated in
 * the system (ReviewQrCode, MK-xxxxxx) for each of the business's links —
 * Instagram, Facebook, Save Us, WhatsApp, Google review, email, website,
 * location and its other social media — where One Review puts them all
 * behind a single code.
 *
 * Nothing new is generated: a free board (or a spare one already attached
 * to the business) is assigned to a link by setting its channel, and a scan
 * goes through the board's usual address, /r/q/<code>, which counts it and
 * sends the customer on to the link as it is now. Assigning another code to
 * a link changes its code; the old one stays with the business as a spare.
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

    /** The address a board's QR code carries (QrCodeController::scan). */
    public static function boardUrl(string $code): string
    {
        $base = rtrim((string) config('frontend.qr_origin'), '/') ?: rtrim((string) config('app.url'), '/');

        return "{$base}/r/q/{$code}";
    }

    /**
     * One entry per link the business has set up, each with the board
     * assigned to it (null when none yet), for the dashboard.
     */
    public static function items(Business $business): array
    {
        $boards = ReviewQrCode::where('businessId', $business->id)->where('status', 'ASSIGNED')
            ->orderByDesc('assignedAt')->get(['id', 'code', 'channel', 'scanCount'])->groupBy('channel');

        return array_map(function ($t) use ($boards) {
            $board = $boards[$t['key']][0] ?? null;

            return [
                'key' => $t['key'],
                'label' => self::LABELS[$t['key']] ?? (OneReview::LINKS[$t['key']]['label'] ?? $t['label']),
                'headline' => self::HEADLINES[$t['key']] ?? $t['label'],
                'href' => $t['href'],
                'board' => $board ? ['code' => $board->code, 'url' => self::boardUrl($board->code), 'scans' => (int) $board->scanCount] : null,
                'icon' => BrandIcons::icon($t['key']),
                'tint' => BrandIcons::tint($t['key']),
                // The tint's colours, for the downloaded picture's icon.
                'colors' => self::colors($t['key']),
            ];
        }, self::tiles($business));
    }

    /** The links a board can be assigned to. */
    public static function keys(Business $business): array
    {
        return array_column(self::tiles($business), 'key');
    }

    /**
     * Codes that can be assigned: the business's own boards not on any of
     * its links, and — for a dealer or admin — free boards they can hand
     * out (a dealer's own; the admin's, the oldest first).
     *
     * @return array{spare: string[], free: string[]}
     */
    public static function availableCodes(Business $business, array $actor): array
    {
        $spare = ReviewQrCode::where('businessId', $business->id)->where('status', 'ASSIGNED')
            ->where(fn ($q) => $q->whereNull('channel')->orWhereNotIn('channel', self::keys($business)))
            ->orderBy('code')->pluck('code')->all();
        $free = [];
        if (in_array($actor['role'] ?? null, ['DEALER', 'ADMIN'], true)) {
            $query = ReviewQrCode::where('status', 'UNASSIGNED')->whereNull('businessId');
            if ($actor['role'] === 'DEALER') {
                $query->where('createdById', $actor['sub']);
            }
            $free = $query->orderBy('code')->limit(100)->pluck('code')->all();
        }

        return ['spare' => $spare, 'free' => $free];
    }

    /** A tint's colours, in order; none for an icon in its own colours. */
    public static function colors(string $key): array
    {
        preg_match_all('/#[0-9a-fA-F]{3,6}\b/', BrandIcons::tint($key), $m);

        return $m[0];
    }

    private static function tiles(Business $business): array
    {
        return OneReview::tiles($business);
    }
}
