<?php

namespace App\Support\SiteBuilder\Templates;

use App\Support\SiteBuilder\Helpers;
use App\Support\SiteBuilder\Icons;

/**
 * Folder — a shop catalogue. A tall slider of photos and videos (each slide
 * can open one product category), then the products laid out under
 * folder-style category tabs: pick a tab and only that category's products
 * show (resources/js/pages/site.js). Each product has its own WhatsApp
 * "Ask" button, since this is a website, not a cart.
 */
class FolderTemplate
{
    public const ID = 'folder';

    private const ACCENT = '#4338ca';

    public static function meta(): array
    {
        return [
            'id' => self::ID,
            'name' => 'Folder',
            'description' => 'Photo and video slider, then your products under category tabs — tap a tab to see only that category.',
            'accent' => self::ACCENT,
            'bestFor' => 'Shops with many products: fashion, mobiles, bakeries, furniture, gifts',
        ];
    }

    public static function build(array $ctx): array
    {
        $slides = self::slides($ctx);
        $floats = Helpers::floatButtons($ctx, self::ACCENT);
        $accent = self::ACCENT;
        $phone = Icons::PHONE;
        $whatsapp = Icons::WHATSAPP;
        $pin = Icons::PIN;
        $clock = Icons::CLOCK;
        $mail = Icons::MAIL;
        $instagram = Icons::INSTAGRAM;

        $productsSection = self::products($ctx, $whatsapp);
        $galleryHtml = Helpers::gallerySlider(collect($ctx['gallery']), $ctx['galleryAutoplay'], $ctx['galleryPerView']);
        $gallerySection = $galleryHtml ? <<<HTML
            <section class="mk-section mk-section-tint" id="gallery">
              <div class="mk-wrap">
                <h2>{$ctx['galleryTitle']}</h2>
                {$galleryHtml}
              </div>
            </section>
            HTML : '';

        $hoursHtml = collect($ctx['hours'])->map(function ($h) {
            $cls = $h['closed'] ? ' class="mk-closed"' : '';

            return "<li{$cls}><span>{$h['day']}</span><span>{$h['value']}</span></li>";
        })->implode('');
        $hoursBlock = $hoursHtml ? "<div class=\"mk-hours-card\"><h3>{$clock}<span>Opening hours</span></h3><ul class=\"mk-hours\">{$hoursHtml}</ul></div>" : '';

        $categoryLine = $ctx['category'] ? '<small>'.$ctx['category'].($ctx['city'] ? " · {$ctx['city']}" : '').'</small>' : '';
        $navProducts = count($ctx['products']) ? '<a href="#products">Products</a>' : '';
        $navGallery = count($ctx['gallery']) ? '<a href="#gallery">'.$ctx['galleryNav'].'</a>' : '';
        $socialLink = $ctx['instagram'] ? "<a class=\"mk-insta\" href=\"https://www.instagram.com/{$ctx['instagram']}/\" target=\"_blank\" rel=\"noreferrer\">{$instagram}<span>@{$ctx['instagram']}</span></a>" : '';
        $contactEmail = $ctx['email'] ? "<h3>{$mail}<span>Email</span></h3><p><a href=\"mailto:{$ctx['email']}\">{$ctx['email']}</a></p>" : '';
        $mapSection = Helpers::mapSection($ctx, 'Get directions');
        $enquiryForm = Helpers::enquiryForm('Send message');
        $heroButton = count($ctx['products']) ? '<a class="mk-btn mk-btn-light" href="#products"><span>See our products</span></a>' : '';

        $html = <<<HTML
        <header class="mk-header">
          <div class="mk-header-inner">
            <a class="mk-brand" href="#home">
              {$ctx['logoHtml']}
              <span class="mk-brand-text">
                <strong>{$ctx['name']}</strong>
                {$categoryLine}
              </span>
            </a>
            <nav class="mk-nav">
              <a href="#home">Home</a>
              {$navProducts}
              <a href="#about">About</a>
              {$navGallery}
              <a href="#contact">Contact</a>
            </nav>
            <a class="mk-header-cta" href="tel:{$ctx['phone']}">{$phone}<span>Call</span></a>
          </div>
        </header>

        <section class="mk-hero" id="home">
          <div class="mk-track">{$slides['html']}</div>
          <div class="mk-hero-shade"></div>
          <div class="mk-hero-copy">
            <h1>{$ctx['name']}</h1>
            <div class="mk-hero-actions">
              {$heroButton}
              <a class="mk-btn mk-btn-primary" href="{$ctx['whatsappUrl']}" target="_blank" rel="noreferrer">{$whatsapp}<span>WhatsApp</span></a>
            </div>
          </div>
        </section>

        {$productsSection}

        <section class="mk-section" id="about">
          <div class="mk-wrap mk-wrap-narrow">
            <h2>About {$ctx['name']}</h2>
            <p class="mk-lead mk-about-text">{$ctx['description']}</p>
            <a class="mk-link" href="{$ctx['directionsUrl']}" target="_blank" rel="noreferrer">{$pin}<span>{$ctx['address']}</span></a>
          </div>
        </section>

        {$gallerySection}

        {$mapSection}

        <section class="mk-section" id="contact">
          <div class="mk-wrap">
            <h2>Get in touch</h2>
            <div class="mk-contact">
              <div class="mk-contact-info">
                <h3>{$pin}<span>Address</span></h3>
                <p>{$ctx['address']}</p>
                <h3>{$phone}<span>Phone</span></h3>
                <p><a href="tel:{$ctx['phone']}">{$ctx['phone']}</a></p>
                {$contactEmail}
                {$hoursBlock}
                {$socialLink}
              </div>
              {$enquiryForm}
            </div>
          </div>
        </section>

        <footer class="mk-footer">
          <div class="mk-footer-inner">
            <p class="mk-footer-name">{$ctx['name']}</p>
            <p>{$ctx['address']}</p>
            <p class="mk-footer-copy">&copy; {$ctx['year']} {$ctx['name']}. All rights reserved.</p>
          </div>
        </footer>

        {$floats['html']}
        HTML;

        $slidesCss = $slides['css'];
        $floatsCss = $floats['css'];

        $css = <<<CSS
        :root{--mk-accent:{$accent};--mk-accent-dark:#3730a3;--mk-soft:#eef2ff;--mk-tab:#e0e7ff;--mk-ink:#1e1b4b;--mk-muted:#5b5f7a;--mk-line:#e4e6f2;--mk-paper:#fbfaf7}
        #mk-site-root{background:var(--mk-paper);color:var(--mk-ink)}
        .mk-header{position:sticky;top:0;z-index:40;background:#fff;border-bottom:1px solid var(--mk-line)}
        .mk-header-inner{max-width:1200px;margin:0 auto;padding:10px 20px;display:flex;align-items:center;gap:20px}
        .mk-brand{display:flex;align-items:center;gap:11px;text-decoration:none;color:var(--mk-ink);margin-right:auto;min-width:0}
        .mk-logo{width:44px;height:44px;object-fit:cover;border-radius:12px;flex:0 0 auto}
        .mk-logo-text{display:flex;align-items:center;justify-content:center;background:var(--mk-accent);color:#fff;font-size:20px;font-weight:700}
        .mk-brand-text{display:flex;flex-direction:column;line-height:1.25;min-width:0}
        .mk-brand-text strong{font-size:17px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .mk-brand-text small{font-size:12px;color:var(--mk-muted)}
        .mk-nav{display:flex;gap:24px}
        .mk-nav a{color:var(--mk-muted);text-decoration:none;font-size:14px;font-weight:600}
        .mk-nav a:hover{color:var(--mk-accent)}
        .mk-header-cta{display:inline-flex;align-items:center;gap:8px;background:var(--mk-accent);color:#fff;text-decoration:none;padding:9px 16px;border-radius:10px;font-size:13.5px;font-weight:700}
        .mk-header-cta svg{width:15px;height:15px}
        .mk-hero{position:relative;overflow:hidden;height:min(72vh,560px);background:var(--mk-ink)}
        {$slidesCss}
        .mk-slide{position:relative}
        .mk-slide img,.mk-slide video{width:100%;height:100%;object-fit:cover;display:block}
        .mk-slide-link{display:block;width:100%;height:100%;color:inherit}
        .mk-slide-tag{position:absolute;top:18px;right:18px;z-index:2;background:#fff;color:var(--mk-accent);font-size:12.5px;font-weight:800;padding:7px 13px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.18)}
        #mk-site-root .mk-slide-caption{top:18px;left:18px;bottom:auto;transform:none;max-width:calc(100% - 200px);text-align:left}
        .mk-slide-empty{display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--mk-accent),#7c3aed)}
        .mk-slide-empty span{display:none}
        .mk-hero-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,12,50,.05) 40%,rgba(15,12,50,.7) 100%);pointer-events:none}
        .mk-hero-copy{position:absolute;left:0;right:0;bottom:0;max-width:1200px;margin:0 auto;padding:0 20px 34px;color:#fff;pointer-events:none}
        .mk-hero-copy a{pointer-events:auto}
        .mk-hero h1{margin:0 0 14px;font-size:clamp(30px,5.5vw,58px);line-height:1.05;font-weight:800;letter-spacing:-1px}
        .mk-hero-actions{display:flex;flex-wrap:wrap;gap:10px}
        .mk-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:12px;text-decoration:none;font-size:14.5px;font-weight:700}
        .mk-btn svg{width:17px;height:17px}
        .mk-btn-primary{background:var(--mk-accent);color:#fff}
        .mk-btn-light{background:#fff;color:var(--mk-ink)}
        .mk-section{padding:64px 20px}
        .mk-section-tint{background:var(--mk-soft)}
        .mk-wrap{max-width:1200px;margin:0 auto}
        .mk-wrap-narrow{max-width:780px}
        .mk-section h2{margin:0 0 22px;font-size:clamp(24px,3.4vw,34px);font-weight:800;letter-spacing:-.6px}
        .mk-products{padding-top:48px}
        #products{scroll-margin-top:64px}
        .mk-folder{position:relative}
        .mk-tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:0 6px;margin-bottom:-1px;position:relative;z-index:1}
        .mk-tabs::-webkit-scrollbar{display:none}
        .mk-tab{flex:0 0 auto;border:1px solid var(--mk-line);border-bottom:0;background:var(--mk-tab);color:var(--mk-ink);font:inherit;font-size:14px;font-weight:700;padding:11px 18px 12px;border-radius:14px 14px 0 0;cursor:pointer}
        .mk-tab.is-active{background:#fff;color:var(--mk-accent);box-shadow:0 -3px 0 var(--mk-accent) inset}
        .mk-tab small{font-weight:600;color:var(--mk-muted);margin-left:4px}
        .mk-folder-body{background:#fff;border:1px solid var(--mk-line);border-radius:0 18px 18px 18px;padding:22px;box-shadow:0 10px 30px rgba(30,27,75,.06)}
        .mk-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
        .mk-product{display:flex;flex-direction:column;border:1px solid var(--mk-line);border-radius:14px;overflow:hidden;background:#fff}
        .mk-product[hidden]{display:none}
        .mk-product-img{position:relative;aspect-ratio:1/1;background:var(--mk-soft)}
        .mk-product-img img{width:100%;height:100%;object-fit:cover;display:block}
        .mk-product-noimg{display:flex;align-items:center;justify-content:center;width:100%;height:100%;color:var(--mk-accent);font-size:34px;font-weight:800}
        .mk-badge{position:absolute;left:10px;top:10px;background:#111827;color:#fff;font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px}
        .mk-product-body{display:flex;flex-direction:column;gap:4px;padding:12px 13px 14px;flex:1}
        .mk-product-cat{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:var(--mk-accent)}
        .mk-product h3{margin:0;font-size:15px;font-weight:700;line-height:1.35}
        .mk-product p{margin:0;color:var(--mk-muted);font-size:13px;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .mk-price{margin-top:auto;padding-top:8px;display:flex;align-items:baseline;gap:8px}
        .mk-price strong{font-size:16.5px;font-weight:800}
        .mk-price s{color:var(--mk-muted);font-size:13px}
        .mk-ask{display:inline-flex;align-items:center;justify-content:center;gap:7px;margin-top:10px;background:#16a34a;color:#fff;text-decoration:none;font-size:13.5px;font-weight:700;padding:9px 12px;border-radius:10px}
        .mk-ask svg{width:15px;height:15px}
        .mk-empty-cat{display:none;text-align:center;color:var(--mk-muted);padding:30px 0}
        .mk-lead{margin:0 0 18px;color:var(--mk-muted);font-size:16px;line-height:1.85}
        .mk-link{display:inline-flex;align-items:center;gap:8px;color:var(--mk-accent);font-weight:700;font-size:14.5px;text-decoration:none}
        .mk-link svg{width:16px;height:16px;flex:0 0 auto}
        .mk-map-section{position:relative;padding:0 20px 40px;text-align:center}
        .mk-map{max-width:1200px;margin:0 auto;height:380px;border-radius:18px;overflow:hidden;border:1px solid var(--mk-line)}
        .mk-map iframe{width:100%;height:100%;border:0;display:block}
        .mk-btn-map{display:inline-flex;align-items:center;gap:9px;margin-top:-24px;position:relative;background:var(--mk-accent);color:#fff;padding:12px 28px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14.5px}
        .mk-btn-map svg{width:16px;height:16px}
        .mk-contact{display:grid;grid-template-columns:1fr 1.3fr;gap:44px}
        .mk-contact-info h3{display:flex;align-items:center;gap:9px;margin:0 0 6px;font-size:13.5px;font-weight:700;color:var(--mk-accent)}
        .mk-contact-info h3 svg{width:16px;height:16px}
        .mk-contact-info h3+p{margin:0 0 18px;color:var(--mk-muted);font-size:14.5px;line-height:1.7}
        .mk-contact-info a{color:var(--mk-muted);text-decoration:none}
        .mk-hours-card{background:var(--mk-soft);border-radius:14px;padding:16px 18px;margin:4px 0 18px}
        .mk-hours{list-style:none;margin:0;padding:0}
        .mk-hours li{display:flex;justify-content:space-between;gap:14px;padding:6px 0;font-size:14px;border-bottom:1px dashed #c7d2fe}
        .mk-hours li:last-child{border-bottom:0}
        .mk-hours li span:last-child{color:var(--mk-muted)}
        .mk-hours .mk-closed span:last-child{color:#b45309}
        .mk-insta{display:inline-flex;align-items:center;gap:9px;font-weight:700;font-size:14.5px}
        .mk-insta svg{width:18px;height:18px;color:#c13584}
        .mk-contact-form{display:flex;flex-direction:column;gap:12px;background:#fff;border:1px solid var(--mk-line);border-radius:18px;padding:26px}
        .mk-contact-form input,.mk-contact-form textarea{width:100%;background:var(--mk-paper);border:1px solid var(--mk-line);border-radius:10px;padding:12px 14px;font-size:14.5px;color:var(--mk-ink);font-family:inherit}
        .mk-contact-form textarea{resize:vertical;min-height:120px}
        .mk-contact-form button{align-self:flex-start;background:var(--mk-accent);color:#fff;border:0;border-radius:10px;padding:12px 32px;font-size:15px;font-weight:700;cursor:pointer}
        .mk-footer{background:var(--mk-ink);color:#b8bbd8;text-align:center;padding:40px 20px}
        .mk-footer-inner{max-width:740px;margin:0 auto;display:grid;gap:6px;font-size:14px;line-height:1.7}
        .mk-footer-name{color:#fff;font-size:19px;font-weight:800;margin:0}
        .mk-footer-copy{margin-top:12px;padding-top:14px;border-top:1px solid rgba(255,255,255,.12);font-size:12.5px;color:#8a8db0}
        {$floatsCss}
        @media(max-width:1024px){.mk-nav{display:none}.mk-grid{grid-template-columns:repeat(3,1fr)}}
        @media(max-width:760px){.mk-contact{grid-template-columns:1fr;gap:28px}.mk-hero{height:min(64vh,460px)}.mk-grid{grid-template-columns:repeat(2,1fr);gap:12px}.mk-folder-body{padding:12px;border-radius:0 14px 14px 14px}.mk-header-cta span{display:none}.mk-header-cta{padding:10px 12px}}
        @media(max-width:560px){#mk-site-root .mk-slide-caption{top:14px;left:14px;max-width:calc(100% - 150px)}.mk-slide-tag{top:14px;right:14px;font-size:12px;padding:6px 11px}.mk-section{padding:48px 14px}.mk-product h3{font-size:14px}.mk-product-body{padding:10px}.mk-ask{font-size:12.5px;padding:8px}.mk-tab{padding:10px 14px 11px;font-size:13px}.mk-contact-form{padding:18px}}
        @media(prefers-reduced-motion:reduce){.mk-track{animation:none}}
        CSS;

        return ['html' => trim($html), 'css' => trim($css), 'liveCss' => trim($slidesCss)];
    }

    // The shared CSS slideshow, with each slide linked to its product
    // category when it has one: tapping it opens that tab.
    private static function slides(array $ctx): array
    {
        $shown = Helpers::slideshow($ctx, 'mk-slide-empty');
        if (! count($ctx['slides'])) {
            return $shown;
        }
        $html = collect($ctx['slides'])->map(function ($s) use ($ctx) {
            $inner = Helpers::slideMedia($s, $ctx['name']).Helpers::slideCaption($s);
            if (($s['category'] ?? '') !== '' && in_array($s['category'], $ctx['productCategories'], true)) {
                $inner = "<a class=\"mk-slide-link\" href=\"#products\" data-open-category=\"{$s['category']}\"><span class=\"mk-slide-tag\">Shop {$s['category']} &rarr;</span>{$inner}</a>";
            }

            return "<div class=\"mk-slide\">{$inner}</div>";
        })->implode('');

        return ['html' => $html, 'css' => $shown['css']];
    }

    // Products under folder tabs: "All" plus one tab per category.
    private static function products(array $ctx, string $whatsapp): string
    {
        if (! count($ctx['products'])) {
            return '';
        }
        $cats = $ctx['productCategories'];
        $count = fn ($c) => count(array_filter($ctx['products'], fn ($p) => $p['category'] === $c));
        $tabs = count($cats)
            ? '<div class="mk-tabs" role="tablist"><button type="button" class="mk-tab is-active" data-category="">All<small>'.count($ctx['products']).'</small></button>'
                .collect($cats)->map(fn ($c) => "<button type=\"button\" class=\"mk-tab\" data-category=\"{$c}\">{$c}<small>{$count($c)}</small></button>")->implode('')
                .'</div>'
            : '';
        $digits = $ctx['phoneDigits'];
        $items = collect($ctx['products'])->map(function ($p) use ($ctx, $whatsapp, $digits) {
            $img = $p['imageUrl'] !== ''
                ? "<img src=\"{$p['imageUrl']}\" alt=\"{$p['name']}\" loading=\"lazy\"/>"
                : '<span class="mk-product-noimg">'.mb_substr(html_entity_decode($p['name']), 0, 1).'</span>';
            $badge = $p['soldOut'] ? '<span class="mk-badge">Sold out</span>' : '';
            $cat = $p['category'] !== '' ? "<span class=\"mk-product-cat\">{$p['category']}</span>" : '';
            $desc = $p['description'] !== '' ? "<p>{$p['description']}</p>" : '';
            $was = $p['was'] !== '' ? "<s>{$p['was']}</s>" : '';

            return <<<HTML
              <article class="mk-product" data-product-category="{$p['category']}">
                <div class="mk-product-img">{$img}{$badge}</div>
                <div class="mk-product-body">
                  {$cat}
                  <h3>{$p['name']}</h3>
                  {$desc}
                  <div class="mk-price"><strong>{$p['price']}</strong>{$was}</div>
                  <a class="mk-ask" href="https://wa.me/{$digits}?text={$p['ask']}" target="_blank" rel="noreferrer">{$whatsapp}<span>Ask on WhatsApp</span></a>
                </div>
              </article>
            HTML;
        })->implode('');

        return <<<HTML
            <section class="mk-section mk-products" id="products">
              <div class="mk-wrap">
                <h2>Our products</h2>
                <div class="mk-folder" data-folder-products>
                  {$tabs}
                  <div class="mk-folder-body">
                    <div class="mk-grid">{$items}</div>
                  </div>
                </div>
              </div>
            </section>
            HTML;
    }
}
