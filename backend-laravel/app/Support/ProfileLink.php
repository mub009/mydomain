<?php

namespace App\Support;

/**
 * A social profile as the owner typed or pasted it — a username, "@name",
 * or a link copied from the app with tracking after it
 * (facebook.com/myshop?mibextid=…, tiktok.com/@myshop?_t=…&_r=1,
 * x.com/myshop?s=21, youtube.com/@myshop?si=…) — tidied to what is saved:
 * the bare username where the network has one, else the link without its
 * tracking. url() turns either back into the profile's link.
 */
class ProfileLink
{
    // network => [host pattern, profile URL for a username (%s)]
    public const NETWORKS = [
        'facebook' => ['(?:[a-z]+\.)?(?:facebook\.com|fb\.com|fb\.me)', 'https://www.facebook.com/%s'],
        'youtube' => ['(?:[a-z]+\.)?(?:youtube\.com|youtu\.be)', 'https://www.youtube.com/@%s'],
        'tiktok' => ['(?:[a-z]+\.)?tiktok\.com', 'https://www.tiktok.com/@%s'],
        'x' => ['(?:[a-z]+\.)?(?:x\.com|twitter\.com)', 'https://x.com/%s'],
        'linkedin' => ['(?:[a-z]+\.)?linkedin\.com', 'https://www.linkedin.com/company/%s'],
        'snapchat' => ['(?:[a-z]+\.)?snapchat\.com', 'https://www.snapchat.com/add/%s'],
        'threads' => ['(?:[a-z]+\.)?threads\.(?:net|com)', 'https://www.threads.net/@%s'],
        'pinterest' => ['(?:[a-z]+\.)?(?:pinterest\.[a-z.]+|pin\.it)', 'https://www.pinterest.com/%s'],
        'telegram' => ['(?:t\.me|telegram\.me)', 'https://t.me/%s'],
    ];

    // Query parameters apps add when a link is shared; dropped from kept links.
    private const TRACKING = '/^(utm_\w+|si|s|t|_t|_r|igsh|igshid|mibextid|fbclid|share_id|sender_web_id|is_from_webapp|feature|ref|ref_src|rdid|sk|locale|trk|lipi|invite_link_id|sh)$/i';

    /** What to save for $raw: a username, a tidied link, or null when there is nothing usable in it. */
    public static function clean(string $network, ?string $raw): ?string
    {
        $raw = trim((string) $raw);
        if ($raw === '' || ! isset(self::NETWORKS[$network])) {
            return null;
        }
        $hosts = self::NETWORKS[$network][0];
        $isLink = preg_match('#^https?://#i', $raw) || preg_match('#^(?:www\.)?'.$hosts.'(?:/|$)#i', $raw)
            || preg_match('#^[\w-]+(\.[\w-]+)+/#', $raw);
        if (! $isLink) {
            return self::handle($network, $raw);
        }

        $url = preg_match('#^https?://#i', $raw) ? $raw : "https://{$raw}";
        $parts = parse_url($url);
        $host = strtolower($parts['host'] ?? '');
        if ($host === '') {
            return null;
        }
        $path = trim($parts['path'] ?? '', '/');
        $segments = $path === '' ? [] : explode('/', $path);
        if (preg_match('#^'.$hosts.'$#i', $host)) {
            $name = self::nameFromPath($network, $host, $segments);
            if ($name !== null && ($handle = self::handle($network, $name)) !== null) {
                return $handle;
            }
            if ($segments === [] && ! isset($parts['query'])) {
                return null; // Just the network's home page.
            }
        }

        // Any other link: kept, without the sharing tracking.
        parse_str($parts['query'] ?? '', $query);
        $query = array_filter($query, fn ($k) => ! preg_match(self::TRACKING, (string) $k), ARRAY_FILTER_USE_KEY);

        return 'https://'.$host.($path !== '' ? '/'.$path : '').($query ? '?'.http_build_query($query) : '');
    }

    /** The profile's link for what was saved (or typed), or null. */
    public static function url(string $network, ?string $raw): ?string
    {
        $value = self::clean($network, $raw);
        if ($value === null) {
            return null;
        }
        if (preg_match('#^https://#', $value)) {
            return $value;
        }

        return sprintf(self::NETWORKS[$network][1], ltrim($value, '@'));
    }

    // The username in a link's path on the network's own site, or null when the link is to something else.
    private static function nameFromPath(string $network, string $host, array $s): ?string
    {
        $first = $s[0] ?? '';
        $second = $s[1] ?? null;

        return match ($network) {
            'facebook' => in_array(strtolower($first), ['', 'profile.php', 'share', 'groups', 'pages', 'people', 'p', 'watch', 'events', 'story.php', 'permalink.php', 'photo', 'reel'], true)
                || str_ends_with($host, 'fb.me') ? null : $first,
            'youtube' => str_starts_with($first, '@') ? $first : null,
            'tiktok' => str_starts_with($first, '@') ? $first : null,
            'x' => in_array(strtolower($first), ['', 'i', 'intent', 'home', 'search', 'hashtag', 'share', 'explore'], true) ? null : $first,
            'linkedin' => strtolower($first) === 'company' ? $second : null,
            'snapchat' => strtolower($first) === 'add' ? $second : (str_starts_with($first, '@') ? $first : null),
            'threads' => str_starts_with($first, '@') ? $first : null,
            'pinterest' => $host === 'pin.it' || in_array(strtolower($first), ['', 'pin', 'search', 'ideas', 'today'], true) ? null : $first,
            'telegram' => strtolower($first) === 's' ? $second : (in_array(strtolower($first), ['', 'joinchat', 'addstickers', 'share'], true) || str_starts_with($first, '+') ? null : $first),
            default => null,
        };
    }

    // A bare username: the "@" dropped (kept for YouTube, whose handles start with one).
    private static function handle(string $network, string $name): ?string
    {
        $name = rawurldecode(ltrim(trim($name), '@'));
        if (! preg_match('/^[\w.-]{1,100}$/u', $name)) {
            return null;
        }

        return $network === 'youtube' ? "@{$name}" : $name;
    }
}
