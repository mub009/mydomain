<?php

namespace App\Support\SiteBuilder;

use App\Models\Business;

class Helpers
{
    private const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    public const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // Everything rendered into a page comes from the owner's account, so
    // escape it — a stray quote or angle bracket in a business name must not
    // break (or inject into) the generated markup.
    public static function escapeHtml(?string $value): string
    {
        if (! $value) {
            return '';
        }

        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    // Indian digit grouping (lakh/crore: 2-digit groups after the first 3
    // from the right) — matches JS's (n).toLocaleString("en-IN").
    private static function indianGroup(string $intPart): string
    {
        if (strlen($intPart) <= 3) {
            return $intPart;
        }
        $last3 = substr($intPart, -3);
        $rest = substr($intPart, 0, -3);
        $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);

        return "{$rest},{$last3}";
    }

    public static function formatPrice(int $cents, string $currency): string
    {
        if ($cents === 0) {
            return 'Free';
        }
        $symbol = $currency === 'INR' ? '₹' : '';
        $rupees = intdiv(abs($cents), 100);
        $paise = abs($cents) % 100;
        $decimals = $paise === 0 ? '' : ($paise % 10 === 0 ? '.'.intdiv($paise, 10) : '.'.str_pad((string) $paise, 2, '0', STR_PAD_LEFT));
        $sign = $cents < 0 ? '-' : '';

        return "{$symbol}{$sign}".self::indianGroup((string) $rupees).$decimals;
    }

    public static function to12Hour(string $time): string
    {
        $parts = explode(':', $time);
        if (! isset($parts[0]) || ! is_numeric($parts[0])) {
            return $time;
        }
        $h = (int) $parts[0];
        $m = isset($parts[1]) && is_numeric($parts[1]) ? (int) $parts[1] : 0;
        $period = $h >= 12 ? 'pm' : 'am';
        $hour = $h % 12 === 0 ? 12 : $h % 12;

        return $m ? "{$hour}.".str_pad((string) $m, 2, '0', STR_PAD_LEFT).$period : "{$hour}{$period}";
    }

    // "9.30am to 8pm" when every open day shares the same window, otherwise a
    // per-day list — matching how shops actually describe their hours.
    public static function summariseHours(iterable $hours): string
    {
        $hours = collect($hours);
        $open = $hours->filter(fn ($h) => ! $h->isClosed);
        if ($open->isEmpty()) {
            return '';
        }
        $windows = $open->map(fn ($h) => "{$h->openTime}-{$h->closeTime}")->unique();
        if ($windows->count() === 1) {
            $first = $open->first();
            $closedDays = $hours->filter(fn ($h) => $h->isClosed)->map(fn ($h) => self::DAY_SHORT[$h->dayOfWeek]);
            $range = self::to12Hour($first->openTime).' to '.self::to12Hour($first->closeTime);

            return $closedDays->isNotEmpty() ? "{$range} (closed ".$closedDays->implode(', ').')' : $range;
        }

        return $open->map(fn ($h) => self::DAY_SHORT[$h->dayOfWeek].' '.self::to12Hour($h->openTime).'–'.self::to12Hour($h->closeTime))->implode(', ');
    }

    /**
     * Every value a template needs, derived once from the business record so
     * the individual designs only deal with presentation. $business must
     * have category, photos (sortOrder asc), hours (dayOfWeek asc),
     * services (active, createdAt asc) and site already loaded.
     *
     * $placeholders fills an empty gallery with sample tiles, so the builder
     * and template previews show where it goes. Visitors never see them.
     */
    public static function buildContext(Business $business, bool $placeholders = false): array
    {
        // Most listings have no dedicated logo, so fall back to their first
        // photo and finally to a lettermark — a header should never look
        // unfinished.
        $logoSrc = self::escapeHtml($business->logoUrl ?? $business->photos->first()?->url ?? '');
        $initial = self::escapeHtml(strtoupper(mb_substr(trim($business->name), 0, 1) ?: 'M'));
        $name = self::escapeHtml($business->name);
        $phoneDigits = preg_replace('/[^0-9]/', '', (string) $business->phone);

        // The hero slider has its own photos (the Slider section), kept
        // apart from the listing's photo gallery. With none, the templates
        // draw their plain banner.
        // Each can carry a caption, shown over the bottom of its photo.
        // A slide can be a video, and can open one product category (the
        // Folder template's product list) when tapped.
        $slides = collect($business->site?->sliderImages ?? [])
            ->map(fn ($img) => [
                'url' => self::escapeHtml(is_array($img) ? ($img['url'] ?? '') : $img),
                'caption' => self::escapeHtml(is_array($img) ? trim((string) ($img['caption'] ?? '')) : ''),
                'type' => is_array($img) && ($img['type'] ?? '') === 'video' ? 'video' : 'image',
                'category' => self::escapeHtml(is_array($img) ? trim((string) ($img['category'] ?? '')) : ''),
            ])->values()->all();

        return [
            'name' => $name,
            'category' => self::escapeHtml($business->category?->name ?? ''),
            'city' => self::escapeHtml($business->city),
            'description' => self::escapeHtml(
                $business->description ?: "{$business->name} — ".($business->category?->name ?? 'local business')." in {$business->city}."
            ),
            'address' => self::escapeHtml(
                // The website's address leaves out the city: street, area, state and PIN only.
                collect([$business->addressLine1, $business->addressLine2, $business->state, $business->postalCode])
                    ->filter()->implode(', ')
            ),
            'phone' => self::escapeHtml($business->phone),
            'phoneDigits' => $phoneDigits,
            'email' => self::escapeHtml($business->email),
            'logoSrc' => $logoSrc,
            'initial' => $initial,
            'logoHtml' => $logoSrc
                ? "<img class=\"mk-logo\" src=\"{$logoSrc}\" alt=\"{$name}\"/>"
                : "<span class=\"mk-logo mk-logo-text\">{$initial}</span>",
            'workingTime' => self::escapeHtml(self::summariseHours($business->hours)),
            'instagram' => self::escapeHtml(\App\Support\ReviewChannels::instagramUsername($business->instagramUsername) ?? ''),
            'facebookUrl' => self::escapeHtml(\App\Support\ProfileLink::url('facebook', $business->facebookPageUrl) ?? ''),
            'googleReviewUrl' => self::escapeHtml(\App\Support\ReviewChannels::google($business) ?? ''),
            'mapsQuery' => "{$business->latitude},{$business->longitude}",
            'directionsUrl' => "https://www.google.com/maps/dir/?api=1&destination={$business->latitude},{$business->longitude}",
            'mapEmbedUrl' => "https://maps.google.com/maps?q={$business->latitude},{$business->longitude}&amp;z=16&amp;output=embed",
            'whatsappUrl' => "https://wa.me/{$phoneDigits}",
            'siteUrl' => self::escapeHtml(\App\Support\SiteUrl::for($business->slug)),
            'year' => (int) date('Y'),
            'rating' => $business->avgRating > 0 ? number_format($business->avgRating, 1) : '',
            'reviewCount' => $business->reviewCount,
            'photos' => $business->photos->map(fn ($p) => [
                'url' => self::escapeHtml($p->url),
                'caption' => self::escapeHtml($p->caption ?: $business->name),
            ])->values(),
            'slides' => $slides,
            // The "Our Gallery" section's own photos (the Our Gallery
            // section of the panel), separate from the listing's photos.
            'gallery' => self::gallery($business, $name, $placeholders),
            // The gallery section's heading — the business can rename it;
            // the menu link says "Gallery" unless it's been renamed.
            'galleryTitle' => self::escapeHtml(self::galleryTitle($business)),
            // How the two sliders move (set from the Slider and Our Gallery
            // sections): heroSeconds null means the template's own pace.
            ...self::sliderContext($business),
            'galleryNav' => self::escapeHtml(self::galleryTitle($business) === self::GALLERY_TITLE ? 'Gallery' : self::galleryTitle($business)),
            'services' => $business->services->map(fn ($s) => [
                'name' => self::escapeHtml($s->name),
                'description' => self::escapeHtml($s->description ?? ''),
                'price' => self::formatPrice($s->priceCents, $s->currency),
            ])->values(),
            // The shop's products (shown by the Folder template), and their
            // categories in the order they first appear.
            ...self::productContext($business),
            'hours' => $business->hours->map(fn ($h) => [
                'day' => self::DAY_NAMES[$h->dayOfWeek],
                'value' => $h->isClosed ? 'Closed' : self::to12Hour($h->openTime).' – '.self::to12Hour($h->closeTime),
                'closed' => $h->isClosed,
            ])->values(),
        ];
    }

    private const GALLERY_PLACEHOLDERS = 4;

    public const GALLERY_TITLE = 'Our Gallery';

    // The gallery moves on by itself every 3 seconds unless told otherwise.
    public const GALLERY_SECONDS = 3;

    // A phone shows three gallery photos at a time unless told otherwise.
    public const GALLERY_PER_VIEW = 3;

    // Fonts the About us text can use: key => [label, CSS font stack,
    // Google Fonts family (null for a font every phone already has)].
    public const ABOUT_FONTS = [
        'poppins' => ['Poppins', "'Poppins',sans-serif", 'Poppins:wght@400;600'],
        'roboto' => ['Roboto', "'Roboto',sans-serif", 'Roboto:wght@400;700'],
        'open-sans' => ['Open Sans', "'Open Sans',sans-serif", 'Open+Sans:wght@400;600'],
        'lato' => ['Lato', "'Lato',sans-serif", 'Lato:wght@400;700'],
        'montserrat' => ['Montserrat', "'Montserrat',sans-serif", 'Montserrat:wght@400;600'],
        'nunito' => ['Nunito', "'Nunito',sans-serif", 'Nunito:wght@400;700'],
        'raleway' => ['Raleway', "'Raleway',sans-serif", 'Raleway:wght@400;600'],
        'playfair' => ['Playfair Display', "'Playfair Display',serif", 'Playfair+Display:wght@400;600'],
        'merriweather' => ['Merriweather', "'Merriweather',serif", 'Merriweather:wght@400;700'],
        'lora' => ['Lora', "'Lora',serif", 'Lora:wght@400;600'],
        'georgia' => ['Georgia', 'Georgia,serif', null],
        'dancing' => ['Dancing Script', "'Dancing Script',cursive", 'Dancing+Script:wght@400;600'],
        'caveat' => ['Caveat', "'Caveat',cursive", 'Caveat:wght@400;600'],
        'malayalam' => ['Manjari (Malayalam)', "'Manjari',sans-serif", 'Manjari:wght@400;700'],
    ];

    // Text sizes for the About us text: key => [label, CSS size].
    public const ABOUT_SIZES = [
        'small' => ['Small', '14px'],
        'medium' => ['Medium', '16px'],
        'large' => ['Large', '19px'],
        'xlarge' => ['Extra large', '22px'],
    ];

    // The About us text is Georgia, small, until the business picks another.
    public const ABOUT_FONT_DEFAULT = 'georgia';

    public const ABOUT_SIZE_DEFAULT = 'small';

    /** The About us text's font and size, the defaults filled in. */
    public static function textStyles(?\App\Models\BusinessSite $site): array
    {
        $s = (array) ($site?->textStyles ?? []);

        return [
            'aboutFont' => isset(self::ABOUT_FONTS[$s['aboutFont'] ?? '']) ? $s['aboutFont'] : self::ABOUT_FONT_DEFAULT,
            'aboutSize' => isset(self::ABOUT_SIZES[$s['aboutSize'] ?? '']) ? $s['aboutSize'] : self::ABOUT_SIZE_DEFAULT,
        ];
    }

    /**
     * What the published page adds for the About us text: a Google Fonts
     * link (or null) and a CSS rule for .mk-about-text (or '').
     */
    public static function aboutTextCss(?\App\Models\BusinessSite $site): array
    {
        $s = self::textStyles($site);
        $font = $s['aboutFont'] ? self::ABOUT_FONTS[$s['aboutFont']] : null;
        $rules = [];
        if ($font) {
            $rules[] = "font-family:{$font[1]} !important";
        }
        if ($s['aboutSize']) {
            $size = self::ABOUT_SIZES[$s['aboutSize']][1];
            $rules[] = "font-size:{$size} !important";
            $rules[] = 'line-height:1.65 !important';
        }

        return [
            'fontUrl' => $font && $font[2] ? "https://fonts.googleapis.com/css2?family={$font[2]}&display=swap" : null,
            'css' => $rules ? '#mk-site-root .mk-about-text{'.implode(';', $rules).'}' : '',
        ];
    }

    /** The sliders' settings with their defaults filled in. */
    public const PRODUCT_LIMIT = 60;

    private static function productContext(Business $business): array
    {
        $products = $business->products()->where('isActive', true)
            ->orderBy('sortOrder')->orderByDesc('createdAt')->limit(self::PRODUCT_LIMIT)->get();

        return [
            'products' => $products->map(fn ($p) => [
                'name' => self::escapeHtml($p->name),
                'description' => self::escapeHtml($p->description ?? ''),
                'price' => self::formatPrice($p->priceCents, $p->currency),
                'was' => $p->compareAtCents && $p->compareAtCents > $p->priceCents ? self::formatPrice($p->compareAtCents, $p->currency) : '',
                'imageUrl' => self::escapeHtml($p->imageUrl ?? ''),
                'category' => self::escapeHtml($p->category ?? ''),
                'soldOut' => $p->trackStock && $p->stock <= 0,
                // The WhatsApp message a visitor sends to ask about it.
                'ask' => rawurlencode("Hi, I'm interested in {$p->name}"),
            ])->values()->all(),
            'productCategories' => $products->pluck('category')->filter()->unique()->map(fn ($c) => self::escapeHtml($c))->values()->all(),
        ];
    }

    public static function sliderSettings(?\App\Models\BusinessSite $site): array
    {
        $s = (array) ($site?->sliderSettings ?? []);
        $seconds = fn ($v) => is_numeric($v) ? max(2, min(15, (int) $v)) : null;

        return [
            'heroAuto' => (bool) ($s['heroAuto'] ?? true),
            'heroSeconds' => $seconds($s['heroSeconds'] ?? null),
            'galleryAuto' => (bool) ($s['galleryAuto'] ?? true),
            'gallerySeconds' => $seconds($s['gallerySeconds'] ?? null) ?? self::GALLERY_SECONDS,
            // How many gallery photos a phone shows at a time: 1 to 4.
            'galleryPerView' => in_array((int) ($s['galleryPerView'] ?? 0), [1, 2, 3, 4], true) ? (int) $s['galleryPerView'] : self::GALLERY_PER_VIEW,
        ];
    }

    private static function sliderContext(Business $business): array
    {
        $s = self::sliderSettings($business->site);

        return [
            'heroAuto' => $s['heroAuto'],
            'heroSeconds' => $s['heroSeconds'],
            // Milliseconds between gallery moves; 0 when it stays still.
            'galleryAutoplay' => $s['galleryAuto'] ? $s['gallerySeconds'] * 1000 : 0,
            'galleryPerView' => $s['galleryPerView'],
        ];
    }

    public static function galleryTitle(Business $business): string
    {
        $title = trim((string) ($business->site?->galleryTitle ?? ''));

        return $title !== '' ? $title : self::GALLERY_TITLE;
    }

    private static function gallery(Business $business, string $name, bool $placeholders): \Illuminate\Support\Collection
    {
        $raw = collect($business->site?->galleryImages ?? []);
        if ($raw->isEmpty() && $placeholders) {
            return collect(array_fill(0, self::GALLERY_PLACEHOLDERS, [
                // Relative, so it works on whichever host the builder is open on.
                'url' => '/images/gallery-placeholder.svg',
                'caption' => 'Upload photos in Our Gallery',
                'alt' => 'Upload photos in Our Gallery',
            ]));
        }

        // Each photo can carry its own caption, shown under it on the
        // website (set from the Our Gallery dashboard section); older
        // entries saved before captions existed are just a plain URL.
        return $raw->map(function ($img) use ($name) {
            $url = is_array($img) ? ($img['url'] ?? '') : $img;
            $caption = is_array($img) ? trim((string) ($img['caption'] ?? '')) : '';

            return ['url' => self::escapeHtml($url), 'caption' => self::escapeHtml($caption), 'alt' => self::escapeHtml($caption !== '' ? $caption : $name)];
        })->values();
    }

    /**
     * The gallery as a swipeable, draggable Swiper carousel with a GLightbox
     * popup on tap — swiper > swiper-wrapper of slides, each a lightbox
     * link, with pagination dots. Unlike the hero slideshow, this one is
     * real JS (resources/js/pages/site.js), not CSS-only, because the touch
     * drag and the lightbox need actual script; both still work on a
     * published page since that JS ships separately from the stored HTML
     * that the sanitizer strips <script> tags from.
     */
    public static function gallerySlider(\Illuminate\Support\Collection $images, int $autoplayMs = 0, int $perView = self::GALLERY_PER_VIEW): string
    {
        if ($images->isEmpty()) {
            return '';
        }
        $slides = $images->map(function ($g) {
            $caption = $g['caption'] !== '' ? "<span class=\"mk-gallery-caption\">{$g['caption']}</span>" : '';

            return "<div class=\"swiper-slide\"><a href=\"{$g['url']}\" class=\"glightbox2\" data-gallery=\"gallery2\"><img src=\"{$g['url']}\" alt=\"{$g['alt']}\" loading=\"lazy\"/></a>{$caption}</div>";
        })->implode('');

        // site.js moves it on by itself every data-autoplay milliseconds.
        $autoplay = $autoplayMs > 0 ? " data-autoplay=\"{$autoplayMs}\"" : '';

        // data-per-view: how many photos a phone shows at a time.
        return "<div class=\"swiper gallery_slider per-view-{$perView}\" data-per-view=\"{$perView}\"{$autoplay}><div class=\"swiper-wrapper\">{$slides}</div><div class=\"swiper-pagination\"></div></div>";
    }

    /**
     * Shared pure-CSS hero slideshow. Published pages have scripts stripped,
     * so the slider is a track of N slides stepped along by a keyframe
     * animation, generated to match the number of photos the shop actually
     * has.
     */
    // A top-slider slide's picture: its photo, or its video playing silently
    // on a loop (phones only autoplay muted, inline video).
    public static function slideMedia(array $slide, string $alt): string
    {
        if (($slide['type'] ?? 'image') === 'video') {
            return "<video class=\"mk-slide-video\" src=\"{$slide['url']}\" autoplay muted loop playsinline preload=\"metadata\" style=\"width:100%;height:100%;object-fit:cover;display:block\"></video>";
        }

        return "<img src=\"{$slide['url']}\" alt=\"{$alt}\"/>";
    }

    // A top-slider photo's caption, laid over the bottom of the photo.
    public static function slideCaption(array $slide): string
    {
        return ($slide['caption'] ?? '') !== '' ? "<span class=\"mk-slide-caption\">{$slide['caption']}</span>" : '';
    }

    public static function slideshow(array $ctx, string $emptyClass = 'mk-slide-empty'): array
    {
        $slides = $ctx['slides'];
        $count = count($slides);
        $slidesHtml = $count
            ? collect($slides)->map(fn ($s) => '<div class="mk-slide">'.self::slideMedia($s, $ctx['name']).self::slideCaption($s).'</div>')->implode('')
            : "<div class=\"mk-slide {$emptyClass}\"><span>{$ctx['name']}</span></div>";

        if ($count <= 1) {
            return [
                'html' => $slidesHtml,
                'css' => '.mk-track{display:flex;width:100%;height:100%;animation:none;transform:none}.mk-slide{width:100%;height:100%}',
            ];
        }
        $trackWidth = $count * 100;
        $stepFmt = number_format(100 / $count, 4, '.', '');
        // Set not to move by itself: it stays on the first photo.
        if (! ($ctx['heroAuto'] ?? true)) {
            return [
                'html' => $slidesHtml,
                'css' => ".mk-track{display:flex;width:{$trackWidth}%;height:100%;animation:none;transform:none}.mk-slide{width:{$stepFmt}%;height:100%}",
            ];
        }

        $step = 100 / $count;
        $stops = collect($slides)->map(function ($_, $i) use ($step) {
            $from = number_format($i * $step, 3, '.', '');
            $to = number_format($i * $step + $step - 4, 3, '.', '');
            $shift = number_format(-$i * $step, 4, '.', '');

            return "{$from}%,{$to}%{transform:translateX({$shift}%)}";
        })->implode('');

        // Each photo shows for heroSeconds (5 unless the business changed it).
        $duration = $count * ($ctx['heroSeconds'] ?? 5);

        return [
            'html' => $slidesHtml,
            'css' => ".mk-track{display:flex;width:{$trackWidth}%;height:100%;animation:mk-slideshow {$duration}s infinite}
.mk-hero:hover .mk-track{animation-play-state:paused}
.mk-slide{width:{$stepFmt}%;height:100%}
@keyframes mk-slideshow{{$stops}100%{transform:translateX(0%)}}",
        ];
    }

    // The floating call/WhatsApp pair every template carries.
    public static function floatButtons(array $ctx, string $accent): array
    {
        $wa = Icons::WHATSAPP;
        $phoneIcon = Icons::PHONE;

        return [
            'html' => <<<HTML
            <div class="mk-float">
              <a class="mk-float-btn mk-float-wa" href="{$ctx['whatsappUrl']}" target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">{$wa}</a>
              <a class="mk-float-btn mk-float-call" href="tel:{$ctx['phone']}" aria-label="Call us">{$phoneIcon}</a>
            </div>
            HTML,
            'css' => ".mk-float{position:fixed;right:20px;bottom:22px;display:flex;flex-direction:column;gap:12px;z-index:60}
.mk-float-btn{width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.26);transition:transform .18s}
.mk-float-btn svg{width:28px;height:28px}
.mk-float-btn:hover{transform:scale(1.08)}
.mk-float-wa{background:#25d366}
.mk-float-call{background:{$accent}}
.mk-float-call svg{width:25px;height:25px}
@media(max-width:560px){.mk-float-btn{width:50px;height:50px}.mk-float-btn svg{width:25px;height:25px}}",
        ];
    }

    // The enquiry form. Submissions are picked up by the published page and
    // delivered to the business's Leads inbox.
    public static function enquiryForm(string $submitLabel = 'Submit'): string
    {
        return <<<HTML
        <form class="mk-contact-form" data-mk-form="enquiry">
          <input type="text" name="name" placeholder="Name" required/>
          <input type="tel" name="phone" placeholder="Phone number"/>
          <input type="email" name="email" placeholder="Email address"/>
          <input type="text" name="subject" placeholder="Subject"/>
          <textarea name="message" placeholder="Message..." rows="5"></textarea>
          <button type="submit">{$submitLabel}</button>
        </form>
        HTML;
    }

    public static function mapSection(array $ctx, string $buttonLabel = 'Goto Shop'): string
    {
        $pin = Icons::PIN;

        return <<<HTML
        <section class="mk-map-section">
          <div class="mk-map">
            <iframe src="{$ctx['mapEmbedUrl']}" loading="lazy" title="Map to {$ctx['name']}"></iframe>
          </div>
          <a class="mk-btn-map" href="{$ctx['directionsUrl']}" target="_blank" rel="noreferrer">{$pin}<span>{$buttonLabel}</span></a>
        </section>
        HTML;
    }
}
