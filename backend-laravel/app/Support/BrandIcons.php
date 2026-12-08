<?php

namespace App\Support;

// The brand icons the One Review page and Multi QR codes show for each
// link: an SVG per link, and the colour of the tile behind it, as the apps
// themselves look. A tint of "none": the icon is its own colours (Google,
// Gmail, Maps).
class BrandIcons
{
    public const TINTS = [
        'GOOGLE' => 'none', 'AI_REVIEW' => '#0f9e68', 'FACEBOOK' => '#1877f2', 'MARKKITO_REVIEW' => '#0f172a',
        'INSTAGRAM' => 'radial-gradient(circle at 28% 108%,#ffdc80 0%,#fcaf45 14%,#f77737 26%,#f56040 36%,#fd1d1d 46%,#e1306c 58%,#c13584 70%,#833ab4 84%,#5851db 100%)', 'FACEBOOK_PAGE' => '#1877f2', 'YOUTUBE' => '#ff0000',
        'TIKTOK' => '#010101', 'X' => '#000000', 'LINKEDIN' => '#0a66c2', 'SNAPCHAT' => '#fffc00', 'THREADS' => '#000000',
        'PINTEREST' => '#e60023', 'TELEGRAM' => '#229ed9',
        'WHATSAPP' => 'linear-gradient(180deg,#5ff07f,#1fb84a)', 'SAVE' => 'linear-gradient(180deg,#5ff07f,#1fb84a)', 'WEBSITE' => 'linear-gradient(180deg,#3b8cf5,#1565d8)',
        'DIRECTIONS' => 'none', 'EMAIL' => 'none',
    ];

    public const ICONS = [
        'GOOGLE' => '<svg viewBox="4 4 40 40" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
        'AI_REVIEW' => '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
        'FACEBOOK' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21z"/></svg>',
        'MARKKITO_REVIEW' => '<svg viewBox="0 0 24 24" fill="#f5b301" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>',
        'INSTAGRAM' => '<svg class="ig" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" aria-hidden="true"><rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.6"/><circle cx="12" cy="12" r="4.5"/><circle cx="17.6" cy="6.4" r="1.25" fill="#fff" stroke="none"/></svg>',
        'YOUTUBE' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M10 8.5v7l6-3.5z"/></svg>',
        'TIKTOK' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#25f4ee" transform="translate(-.8 -.6)" d="M16.5 3c.3 2.1 1.6 3.6 3.5 3.9v3a7.3 7.3 0 0 1-3.5-1.1v6.4A5.8 5.8 0 1 1 10.7 9.4v3.1a2.8 2.8 0 1 0 2.8 2.8V3z"/><path fill="#fe2c55" transform="translate(.8 .6)" d="M16.5 3c.3 2.1 1.6 3.6 3.5 3.9v3a7.3 7.3 0 0 1-3.5-1.1v6.4A5.8 5.8 0 1 1 10.7 9.4v3.1a2.8 2.8 0 1 0 2.8 2.8V3z"/><path fill="#fff" d="M16.5 3c.3 2.1 1.6 3.6 3.5 3.9v3a7.3 7.3 0 0 1-3.5-1.1v6.4A5.8 5.8 0 1 1 10.7 9.4v3.1a2.8 2.8 0 1 0 2.8 2.8V3z"/></svg>',
        'X' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>',
        'LINKEDIN' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M6.9 8.8H3.6V20h3.3zM5.2 3.5a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM20.4 13.4c0-3-1.6-4.9-4.3-4.9-1.6 0-2.6.9-3 1.6V8.8H9.9V20h3.3v-5.9c0-1.5.6-2.6 2-2.6s1.9 1.1 1.9 2.6V20h3.3z"/></svg>',
        'SNAPCHAT' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round" d="M12 3c3 0 5 2.2 5 5v2.2l1.6-.5c.6-.1 1 .6.5 1l-1.8 1.1c.6 1.9 1.9 3.2 3.7 3.7-.3.8-1.4 1.1-2.6 1.2l-.4 1.3-1.9-.2c-.9 0-1.6.9-4.1 1.7-2.5-.8-3.2-1.7-4.1-1.7l-1.9.2-.4-1.3c-1.2-.1-2.3-.4-2.6-1.2 1.8-.5 3.1-1.8 3.7-3.7l-1.8-1.1c-.5-.4-.1-1.1.5-1l1.6.5V8c0-2.8 2-5 5-5z"/></svg>',
        'THREADS' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M16.6 11.2l-.3-.1c-.2-2.9-1.8-4.6-4.5-4.6-1.6 0-3 .7-3.8 2l1.5 1c.6-.9 1.5-1.1 2.3-1.1 1 0 1.7.3 2.1.9.3.4.5 1 .6 1.7-.8-.1-1.6-.2-2.5-.1-2.5.1-4.1 1.6-4 3.7.1 1 .6 2 1.5 2.5.8.5 1.7.7 2.7.7 1.3-.1 2.3-.6 3-1.5.5-.7.9-1.6 1-2.7.6.4 1.1.9 1.3 1.5.4 1 .4 2.6-.9 3.9-1.1 1.1-2.5 1.6-4.6 1.7-2.3 0-4.1-.8-5.2-2.2-1.1-1.3-1.6-3.2-1.6-5.5s.5-4.2 1.6-5.5c1.1-1.4 2.9-2.1 5.2-2.2 2.3 0 4.1.8 5.3 2.2.6.7 1 1.6 1.3 2.6l1.7-.5c-.4-1.3-.9-2.4-1.7-3.3-1.6-1.8-3.8-2.7-6.7-2.8-2.9 0-5.1 1-6.6 2.8C4.1 7 3.4 9.3 3.4 12s.7 5 2 6.7c1.5 1.8 3.7 2.8 6.6 2.8 2.6 0 4.4-.7 5.9-2.2 2-2 1.9-4.4 1.3-5.9-.5-1-1.3-1.8-2.6-2.2zm-4.5 4.4c-1.1.1-2.2-.4-2.3-1.4 0-.8.6-1.6 2.4-1.7h.7c.6 0 1.2.1 1.7.2-.2 2.4-1.4 2.8-2.5 2.9z"/></svg>',
        'PINTEREST' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-3.5 18.3c-.1-.8-.2-2 0-2.8l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.5 1.8-2.5.9 0 1.3.6 1.3 1.4 0 .9-.5 2.1-.8 3.3-.2 1 .5 1.8 1.5 1.8 1.8 0 3.2-1.9 3.2-4.7 0-2.4-1.8-4.1-4.3-4.1-2.9 0-4.6 2.2-4.6 4.4 0 .9.3 1.8.8 2.3l.1.3-.3 1.2c0 .2-.2.2-.4.1-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2.9-.9 2.1-1.3 2.8A9.5 9.5 0 1 0 12 2.5z"/></svg>',
        'TELEGRAM' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M20.7 4.3 2.9 11.2c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 1.7 5.4c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.4-2.3 4.8 3.6c.9.5 1.5.2 1.7-.8l3.2-15c.3-1.3-.5-1.9-1.4-1.5zM8.4 13.8l9.4-5.9c.5-.3.9-.1.5.2l-8 7.3-.3 3.3z"/></svg>',
        'WHATSAPP' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2.5a9.4 9.4 0 0 0-8.1 14.2L2.5 21.5l4.9-1.3A9.4 9.4 0 1 0 12 2.5zm0 17.2c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A7.8 7.8 0 1 1 12 19.7zm4.3-5.8c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8 1-.3.2-.5.1a6.4 6.4 0 0 1-3.2-2.8c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1s.2-1.1.1-1.1-.2-.2-.4-.3z"/></svg>',
        'CALL' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
        'SAVE' => '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><circle cx="9.5" cy="7.5" r="4"/><path d="M2 20.2c0-4 3.4-6.7 7.5-6.7s7.5 2.7 7.5 6.7c0 .5-.4.8-.8.8H2.8c-.4 0-.8-.3-.8-.8z"/><path d="M19 7.5v6M16 10.5h6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
        'EMAIL' => '<svg viewBox="3 3 42 42" aria-hidden="true"><path fill="#4caf50" d="M45 16.2l-5 2.75-5 4.75V40h7c1.657 0 3-1.343 3-3V16.2z"/><path fill="#1e88e5" d="M3 16.2l3.614 1.71L13 23.7V40H6c-1.657 0-3-1.343-3-3V16.2z"/><polygon fill="#e53935" points="35,11.2 24,19.45 13,11.2 12,17 13,23.7 24,31.95 35,23.7 36,17"/><path fill="#c62828" d="M3 12.298V16.2l10 7.5V11.2L9.876 8.859C9.132 8.301 8.228 8 7.298 8 4.924 8 3 9.924 3 12.298z"/><path fill="#fbc02d" d="M45 12.298V16.2l-10 7.5V11.2l3.124-2.341C38.868 8.301 39.772 8 40.702 8 43.076 8 45 9.924 45 12.298z"/></svg>',
        'WEBSITE' => '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
        'DIRECTIONS' => '<svg viewBox="1.2 1.2 21.6 21.6" aria-hidden="true"><defs><clipPath id="mk-pin"><path d="M12 1.2a7.6 7.6 0 0 0-7.6 7.6c0 5.6 7.6 14 7.6 14s7.6-8.4 7.6-14A7.6 7.6 0 0 0 12 1.2z"/></clipPath></defs><g clip-path="url(#mk-pin)"><rect x="0" y="0" width="12" height="9" fill="#1a73e8"/><rect x="12" y="0" width="12" height="9" fill="#ea4335"/><rect x="0" y="9" width="12" height="6" fill="#fbbc04"/><rect x="12" y="9" width="12" height="6" fill="#34a853"/><rect x="0" y="15" width="24" height="9" fill="#34a853"/></g><circle cx="12" cy="8.8" r="2.9" fill="#fff"/></svg>',
    ];

    public static function icon(string $key): string
    {
        return self::ICONS[$key === 'FACEBOOK_PAGE' ? 'FACEBOOK' : $key] ?? '';
    }

    public static function tint(string $key): string
    {
        return self::TINTS[$key] ?? '#0f172a';
    }
}
