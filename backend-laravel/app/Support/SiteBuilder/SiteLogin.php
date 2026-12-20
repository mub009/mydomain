<?php

namespace App\Support\SiteBuilder;

/**
 * A "Login" link in a business website's header, so the shop's owner can
 * sign in to Markkito from their own site. It's added when the page is shown
 * (not saved into the page), so every website has it, old or new:
 *  - beside the header's Call / Reserve button (most templates), so it shows
 *    on phones too;
 *  - otherwise as the last item of the header's menu (Showcase, Standard),
 *    with a button beside the ☰ on phones, where that menu folds away.
 */
class SiteLogin
{
    public static function url(): string
    {
        return rtrim((string) config('frontend.origin'), '/').'/login';
    }

    public static function inject(string $html, ?string $url = null): string
    {
        $url = e($url ?? self::url());
        $icon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/></svg>';

        // Beside the header's call button.
        $count = 0;
        $html = preg_replace(
            '/<a class="mk-header-cta"/',
            '<a class="mk-site-login" href="'.$url.'" rel="nofollow">'.$icon.'<span>Login</span></a><a class="mk-header-cta"',
            $html, 1, $count,
        );
        if ($count) {
            return $html;
        }

        // Showcase and Standard keep it in their menu on wide screens; on
        // phones, where the menu folds away, a button beside the ☰ instead.
        $phone = '<a class="mk-site-login mk-site-login-phone" href="'.$url.'" rel="nofollow">'.$icon.'<span>Login</span></a>';
        $html = preg_replace('/<input type="checkbox" id="(mk-nav-toggle|mkd-nav)"/', $phone.'$0', $html, 1);

        // Showcase: the last link of the header menu.
        $html = preg_replace(
            '/(<nav class="mk-nav">.*?)(<\/nav>)/s',
            '$1<a class="mk-site-login-item" href="'.$url.'" rel="nofollow">Login</a>$2',
            $html, 1, $count,
        );
        if ($count) {
            return $html;
        }

        // Standard: the last item of the navbar list.
        return (string) preg_replace(
            '/(<ul class="navbar-nav[^"]*main_nav">.*?)(<\/ul>)/s',
            '$1<li class="nav-item"><a class="nav-link mk-site-login-item" href="'.$url.'" rel="nofollow">Login</a></li>$2',
            $html, 1,
        );
    }
}
