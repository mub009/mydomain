<?php

namespace App\Support\SiteBuilder;

/**
 * A "Login" link in a business website's header, so the shop's owner can
 * sign in to Markkito from their own site. It's an ordinary menu link, the
 * last one after Home, About, Contact…, styled like the others. It's added
 * when the page is shown (not saved into the page), so every website has it,
 * old or new.
 *
 * Most templates hide their menu on phones and keep only the call button;
 * there the same plain "Login" link sits beside that button instead, so it
 * can still be reached. Showcase and Standard fold their menu behind a ☰ on
 * phones, and Login stays in it with the other links.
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

        // The last link of the header menu (all but Standard).
        $html = (string) preg_replace(
            '/(<nav class="mk-nav">.*?)(<\/nav>)/s',
            '$1<a class="mk-site-login-item" href="'.$url.'" rel="nofollow">Login</a>$2',
            $html, 1,
        );

        // Standard: the last item of its navbar list.
        $html = (string) preg_replace(
            '/(<ul class="navbar-nav[^"]*main_nav">.*?)(<\/ul>)/s',
            '$1<li class="nav-item"><a class="nav-link mk-site-login-item" href="'.$url.'" rel="nofollow">Login</a></li>$2',
            $html, 1,
        );

        // Phones, where the menu is hidden: the same link beside the call button.
        return (string) preg_replace(
            '/<a class="mk-header-cta"/',
            '<a class="mk-site-login-phone" href="'.$url.'" rel="nofollow">Login</a><a class="mk-header-cta"',
            $html, 1,
        );
    }
}
