<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use App\Models\Business;
use App\Models\BusinessSite;
use App\Models\Product;
use App\Support\ApiResponse;
use App\Support\BusinessAccess;
use App\Support\BusinessFeatures;
use App\Support\SiteBuilder\LiveSite;
use App\Support\SiteBuilder\Sanitizer;
use App\Support\SiteBuilder\TemplateRegistry;
use App\Support\SiteThemes;
use App\Support\SiteUrl;
use Illuminate\Http\Request;

// Owner-facing storefront settings and the drag-and-drop brochure-website
// builder (starter/preview rendering, save, publish).
class SiteController extends Controller
{
    // The website's own photo sets: where each is stored and how many it holds.
    public const IMAGE_SETS = [
        'slider' => ['column' => 'sliderImages', 'max' => 8],
        'gallery' => ['column' => 'galleryImages', 'max' => 24],
    ];

    // Everything the builder needs to seed a first draft from what the
    // owner already entered in their listing.
    private function loadBusinessForTemplate(string $businessId): Business
    {
        $business = Business::with([
            'category',
            'photos' => fn ($q) => $q->orderBy('sortOrder'),
            'hours' => fn ($q) => $q->orderBy('dayOfWeek'),
            'services' => fn ($q) => $q->where('isActive', true)->orderBy('createdAt'),
            'site',
        ])->find($businessId);
        if (! $business) {
            throw ApiException::notFound('Business not found');
        }

        return $business;
    }

    private function assertOwnerOrAdmin(array $actor, Business $business): void
    {
        BusinessAccess::assertCanManage($actor, $business);
        // The website is a feature the dealer gives the business.
        BusinessFeatures::assert($business, BusinessFeatures::WEBSITE);
    }

    private function ownedBusiness(array $actor, string $businessId): Business
    {
        $business = Business::find($businessId);
        if (! $business) {
            throw ApiException::notFound('Business not found');
        }
        $this->assertOwnerOrAdmin($actor, $business);

        return $business;
    }

    // Open the editor for a business. On first visit there is no saved
    // document, so we hand back a starter page built from the listing's own
    // data — name, contact details, opening hours, services and photos —
    // which the owner then edits. Nothing is persisted until they save.
    //
    // `templateId` (query param) lets the editor preview a different design
    // without committing to it; when omitted the business's own saved
    // choice is used.
    public function show(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->loadBusinessForTemplate($id);
        $this->assertOwnerOrAdmin($actor, $business);

        $data = $request->validate(['templateId' => ['sometimes', 'nullable', 'string', 'max:40']]);

        $site = BusinessSite::where('businessId', $id)->first();
        $selectedId = $data['templateId'] ?? $site->templateId ?? TemplateRegistry::DEFAULT_TEMPLATE_ID;
        // The builder shows sample tiles in an empty gallery so its place is
        // visible; the published page leaves them out.
        $starter = TemplateRegistry::buildTemplate($business, $selectedId, true);
        // The saved page as visitors see it, kept in step with the listing.
        $live = $site && $site->html ? LiveSite::render($business, $site, true) : null;

        return ApiResponse::ok([
            'businessId' => $id,
            'slug' => $business->slug,
            // Null until the owner saves for the first time.
            'projectData' => $site->projectData ?? null,
            'liveHtml' => $live['html'] ?? null,
            'liveCss' => $live['css'] ?? null,
            'isPublished' => $site->isPublished ?? false,
            // A website is live whenever the listing is (see published()).
            'listingLive' => $business->status === 'PUBLISHED',
            'publicUrl' => SiteUrl::for($business->slug),
            'publishedAt' => $site->publishedAt ?? null,
            'updatedAt' => $site->updatedAt ?? null,
            // A row made only by uploading slider or gallery photos has no page yet.
            'hasSavedDraft' => (bool) ($site?->html || $site?->projectData),
            // The hero slider's own photos, separate from the listing's gallery.
            'sliderImages' => $site->sliderImages ?? [],
            // Brochure website or storefront. A storefront is rendered by
            // the app, so the builder document is only used by WEBSITE.
            'siteType' => $site->siteType ?? 'WEBSITE',
            'storefront' => [
                'deliveryFeeCents' => $site->deliveryFeeCents ?? 0,
                'freeDeliveryAboveCents' => $site->freeDeliveryAboveCents ?? null,
                'productCount' => Product::where('businessId', $id)->count(),
            ],
            // What the site is saved as, vs. what this response was rendered with.
            'templateId' => $site->templateId ?? TemplateRegistry::DEFAULT_TEMPLATE_ID,
            'renderedTemplateId' => $starter['templateId'],
            'templates' => TemplateRegistry::choices(),
            'starterHtml' => $starter['html'],
            'starterCss' => $starter['css'],
            // Handy for "reset to my account data" in the editor.
            'businessData' => $starter['data'],
        ]);
    }

    // Renders one of the designs for a business without saving it, so the
    // picker can preview a template before the owner commits to it.
    public function previewTemplate(Request $request, string $id, string $templateId)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->loadBusinessForTemplate($id);
        $this->assertOwnerOrAdmin($actor, $business);

        if (! TemplateRegistry::isKnown($templateId)) {
            throw ApiException::badRequest("Unknown website template \"{$templateId}\"");
        }

        $built = TemplateRegistry::buildTemplate($business, $templateId, true);

        return ApiResponse::ok(['templateId' => $built['templateId'], 'html' => $built['html'], 'css' => $built['css']]);
    }

    public function save(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);

        $data = $request->validate([
            'projectData' => ['sometimes'],
            'html' => ['sometimes', 'nullable', 'string', 'max:500000'],
            'css' => ['sometimes', 'nullable', 'string', 'max:200000'],
            'templateId' => ['sometimes', 'nullable', 'string', 'max:40'],
        ]);

        if (! empty($data['templateId']) && ! TemplateRegistry::isKnown($data['templateId'])) {
            throw ApiException::badRequest("Unknown website template \"{$data['templateId']}\"");
        }

        // The rendered output is served on our own origin, so strip
        // anything executable before it is stored. The editor document is
        // kept as authored — it is only ever loaded back into the builder,
        // never rendered as a page.
        $payload = [
            'projectData' => $data['projectData'] ?? null,
            'html' => ! empty($data['html']) ? Sanitizer::sanitizeSiteHtml($data['html']) : null,
            'css' => ! empty($data['css']) ? Sanitizer::sanitizeSiteCss($data['css']) : null,
        ];
        // Only overwritten when the editor actually applied a template, so
        // an ordinary content save keeps the design the owner already picked.
        if (! empty($data['templateId'])) {
            $payload['templateId'] = $data['templateId'];
        }

        $site = BusinessSite::where('businessId', $id)->first();
        if ($site) {
            $site->update($payload);
        } else {
            $site = BusinessSite::create([...$payload, 'businessId' => $id, 'templateId' => $data['templateId'] ?? TemplateRegistry::DEFAULT_TEMPLATE_ID]);
        }

        return ApiResponse::ok(['savedAt' => $site->updatedAt, 'isPublished' => $site->isPublished, 'templateId' => $site->templateId]);
    }

    // The website's own photo sets, each separate from the listing's photos
    // and from each other: the hero slider and the "Our Gallery" section.
    public function images(Request $request, string $id, string $kind)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);
        $set = self::IMAGE_SETS[$kind];
        $images = BusinessSite::where('businessId', $id)->value($set['column']) ?? [];

        // Each photo can carry a caption, shown with it on the website;
        // normalize older, caption-less entries saved as a plain URL.
        $images = collect($images)->map(fn ($img) => self::imageEntry($img, $kind))->all();

        $out = ['images' => $images, 'max' => $set['max'], 'settings' => self::movement(BusinessSite::where('businessId', $id)->first(), $kind === 'slider' ? 'hero' : 'gallery')];
        if ($kind === 'gallery') {
            $out['title'] = BusinessSite::where('businessId', $id)->value('galleryTitle') ?: \App\Support\SiteBuilder\Helpers::GALLERY_TITLE;
        }

        return ApiResponse::ok($out);
    }

    // How one slider moves: {auto, seconds}; the top slider's seconds are
    // null while it keeps its template's own pace.
    private static function movement(?BusinessSite $site, string $kind): array
    {
        $s = \App\Support\SiteBuilder\Helpers::sliderSettings($site);

        $out = ['auto' => $s["{$kind}Auto"], 'seconds' => $s["{$kind}Seconds"]];
        if ($kind === 'gallery') {
            $out['perView'] = $s['galleryPerView'];
        }

        return $out;
    }

    // Whether a slider moves by itself, and how many seconds each photo shows.
    public function updateSliderSettings(Request $request, string $id, string $kind)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);
        $data = $request->validate([
            'auto' => ['required', 'boolean'],
            'seconds' => ['present', 'nullable', 'integer', 'min:2', 'max:15'],
            // The gallery only: photos a phone shows at a time.
            'perView' => ['sometimes', 'integer', 'in:1,2,3,4'],
        ]);
        $key = $kind === 'slider' ? 'hero' : 'gallery';
        $site = BusinessSite::firstOrCreate(['businessId' => $id], ['templateId' => TemplateRegistry::DEFAULT_TEMPLATE_ID]);
        $settings = (array) ($site->sliderSettings ?? []);
        $settings["{$key}Auto"] = (bool) $data['auto'];
        $settings["{$key}Seconds"] = $data['seconds'];
        if ($key === 'gallery' && isset($data['perView'])) {
            $settings['galleryPerView'] = (int) $data['perView'];
        }
        $site->update(['sliderSettings' => $settings]);

        return ApiResponse::ok(self::movement($site->fresh(), $key));
    }

    // The About us text's font and size: {font, size}; Georgia, small by default.
    public function aboutStyle(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);

        return ApiResponse::ok(self::aboutPayload(BusinessSite::where('businessId', $id)->first()));
    }

    public function updateAboutStyle(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);
        $fonts = array_keys(\App\Support\SiteBuilder\Helpers::ABOUT_FONTS);
        $sizes = array_keys(\App\Support\SiteBuilder\Helpers::ABOUT_SIZES);
        $data = $request->validate([
            'font' => ['present', 'nullable', 'string', 'in:'.implode(',', $fonts)],
            'size' => ['present', 'nullable', 'string', 'in:'.implode(',', $sizes)],
        ]);
        $site = BusinessSite::firstOrCreate(['businessId' => $id], ['templateId' => TemplateRegistry::DEFAULT_TEMPLATE_ID]);
        $styles = (array) ($site->textStyles ?? []);
        $styles['aboutFont'] = $data['font'] ?: null;
        $styles['aboutSize'] = $data['size'] ?: null;
        $site->update(['textStyles' => $styles]);

        return ApiResponse::ok(self::aboutPayload($site->fresh()));
    }

    private static function aboutPayload(?BusinessSite $site): array
    {
        $s = \App\Support\SiteBuilder\Helpers::textStyles($site);

        return ['font' => $s['aboutFont'], 'size' => $s['aboutSize']];
    }

    // The gallery section's name on the website ("Our Gallery" by default).
    public function updateGalleryTitle(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);
        $data = $request->validate(['title' => ['present', 'nullable', 'string', 'max:60']]);
        $title = trim((string) $data['title']);
        $default = \App\Support\SiteBuilder\Helpers::GALLERY_TITLE;
        BusinessSite::updateOrCreate(['businessId' => $id], ['galleryTitle' => ($title === '' || $title === $default) ? null : $title]);

        return ApiResponse::ok(['title' => $title !== '' ? $title : $default]);
    }

    // One saved photo or slide as the dashboard edits it; older entries are a plain URL.
    // Top-slider slides also say whether they're a video, and the product category they open.
    private static function imageEntry(mixed $img, string $kind): array
    {
        $img = is_array($img) ? $img : ['url' => $img];
        $entry = ['url' => $img['url'] ?? '', 'caption' => $img['caption'] ?? ''];

        return $kind === 'slider' ? [
            ...$entry,
            'type' => ($img['type'] ?? 'image') === 'video' ? 'video' : 'image',
            'category' => $img['category'] ?? '',
        ] : $entry;
    }

    // Replaces one set, in order. The website picks it up the next time it
    // is shown (see LiveSite) — no rebuild or publish needed.
    public function updateImages(Request $request, string $id, string $kind)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);
        $set = self::IMAGE_SETS[$kind];

        // Each photo is {url, caption}; a plain URL is a photo with no caption.
        // A top-slider slide can also be a video, and can open one product
        // category on the website when tapped.
        $request->merge(['images' => collect($request->input('images', []))
            ->map(fn ($img) => is_array($img) ? $img : ['url' => $img, 'caption' => null])->all()]);
        $data = $request->validate([
            'images' => ['present', 'array', 'max:'.$set['max']],
            'images.*.url' => ['required', 'string', 'url:http,https', 'max:2048'],
            'images.*.caption' => ['nullable', 'string', 'max:200'],
            'images.*.type' => ['sometimes', 'nullable', $kind === 'slider' ? 'in:image,video' : 'in:image'],
            'images.*.category' => ['sometimes', 'nullable', 'string', 'max:60'],
        ]);
        $stored = collect($data['images'])->map(function ($img) use ($kind) {
            $entry = ['url' => $img['url'], 'caption' => trim((string) ($img['caption'] ?? ''))];
            if ($kind === 'slider') {
                if (($img['type'] ?? 'image') === 'video') {
                    $entry['type'] = 'video';
                }
                if ($category = trim((string) ($img['category'] ?? ''))) {
                    $entry['category'] = $category;
                }
            }

            return $entry;
        })->values()->all();

        $site = BusinessSite::updateOrCreate(['businessId' => $id], [$set['column'] => $stored ?: null]);

        return ApiResponse::ok(['images' => $site->{$set['column']} ?? []]);
    }

    // Switching between a brochure website and a storefront, plus the
    // storefront's delivery settings.
    public function updateType(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $this->ownedBusiness($actor, $id);

        $data = $request->validate([
            'siteType' => ['sometimes', 'in:WEBSITE,ECOMMERCE'],
            'deliveryFeeCents' => ['sometimes', 'integer', 'min:0', 'max:10000000'],
            'freeDeliveryAboveCents' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100000000'],
        ]);

        $site = BusinessSite::updateOrCreate(['businessId' => $id], $data);
        if ($site->wasRecentlyCreated) {
            $site->refresh();
        }

        return ApiResponse::ok([
            'siteType' => $site->siteType,
            'isPublished' => $site->isPublished,
            'deliveryFeeCents' => $site->deliveryFeeCents,
            'freeDeliveryAboveCents' => $site->freeDeliveryAboveCents,
        ]);
    }

    public function publish(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->ownedBusiness($actor, $id);

        $data = $request->validate(['isPublished' => ['required', 'boolean']]);

        $site = BusinessSite::where('businessId', $id)->first();
        if (! $site) {
            throw ApiException::badRequest('Save your website before publishing it');
        }

        if ($data['isPublished']) {
            // A storefront is rendered by the app from the catalogue, so it
            // has no builder document to check — what it needs is something
            // to sell.
            if ($site->siteType === 'ECOMMERCE') {
                if (Product::where('businessId', $id)->where('isActive', true)->count() === 0) {
                    throw ApiException::badRequest('Add at least one product before opening your shop');
                }
            } elseif (! $site->html) {
                throw ApiException::badRequest('There is nothing to publish yet — add some content and save first');
            }
        }

        $site->update(['isPublished' => $data['isPublished'], 'publishedAt' => $data['isPublished'] ? now() : null]);

        return ApiResponse::ok([
            'isPublished' => $site->isPublished,
            'publishedAt' => $site->publishedAt,
            'url' => SiteUrl::for($business->slug),
        ]);
    }

    // Public: what a visitor sees at a business's own page — either the
    // e-commerce storefront (products rendered by the app, themed from the
    // chosen template), once the owner opens it, or the brochure website.
    // The website needs no publishing: it is live whenever the listing is,
    // as saved in the builder or, until then, the default design filled in
    // from the listing.
    public function published(string $slug)
    {
        $business = Business::where('slug', $slug)->with([
            'photos' => fn ($q) => $q->orderBy('sortOrder')->select(['businessId', 'url', 'caption']),
            'hours' => fn ($q) => $q->orderBy('dayOfWeek')->select(['businessId', 'dayOfWeek', 'openTime', 'closeTime', 'isClosed']),
            'category:id,name',
        ])->first([
            'id', 'name', 'slug', 'status', 'city', 'description', 'phone', 'email', 'logoUrl',
            'addressLine1', 'addressLine2', 'state', 'postalCode', 'latitude', 'longitude',
            'instagramUsername', 'avgRating', 'reviewCount',
            'categoryId', 'country', 'coverImageUrl', 'seoTitle', 'seoDescription', 'seoKeywords', 'features',
        ]);
        if (! $business) {
            throw ApiException::notFound('Business not found');
        }
        if (! BusinessFeatures::has($business, BusinessFeatures::WEBSITE)) {
            throw ApiException::notFound('This business has no website');
        }

        $site = BusinessSite::where('businessId', $business->id)->first();
        if ($site?->siteType === 'ECOMMERCE' && ! $site->isPublished) {
            throw ApiException::notFound('This shop is not open yet');
        }
        if ($site?->siteType !== 'ECOMMERCE' && $business->status !== 'PUBLISHED') {
            throw ApiException::notFound('This business is not live yet');
        }

        $businessPayload = [
            ...$business->only([
                'id', 'name', 'slug', 'city', 'description', 'phone', 'email', 'logoUrl',
                'addressLine1', 'addressLine2', 'state', 'postalCode', 'latitude', 'longitude',
                'instagramUsername', 'avgRating', 'reviewCount',
                'country', 'coverImageUrl', 'seoTitle', 'seoDescription', 'seoKeywords',
            ]),
            // For the page's search tags (App\Support\Seo\SeoMeta).
            'category' => $business->category?->only(['id', 'name']),
            'photos' => $business->photos->map->only(['url', 'caption']),
            'hours' => $business->hours->map->only(['dayOfWeek', 'openTime', 'closeTime', 'isClosed']),
        ];

        if ($site?->siteType === 'ECOMMERCE') {
            return ApiResponse::ok([
                'siteType' => 'ECOMMERCE',
                'business' => $businessPayload,
                'theme' => SiteThemes::resolve($site->templateId),
                'templateId' => $site->templateId,
                'storefront' => [
                    'deliveryFeeCents' => $site->deliveryFeeCents,
                    'freeDeliveryAboveCents' => $site->freeDeliveryAboveCents,
                ],
                'html' => '',
                'css' => '',
                'publishedAt' => $site->publishedAt,
            ]);
        }

        $full = $this->loadBusinessForTemplate($business->id);
        $templateId = $site->templateId ?? TemplateRegistry::DEFAULT_TEMPLATE_ID;
        $page = $site?->html
            ? LiveSite::render($full, $site)
            : TemplateRegistry::buildTemplate($full, $templateId);

        return ApiResponse::ok([
            'siteType' => 'WEBSITE',
            'business' => $businessPayload,
            'theme' => SiteThemes::resolve($templateId),
            'templateId' => $templateId,
            'storefront' => null,
            'html' => $page['html'],
            'css' => $page['css'],
            // The About us text's own font and size, if the business chose one.
            'aboutText' => \App\Support\SiteBuilder\Helpers::aboutTextCss($site),
            'publishedAt' => $site?->updatedAt,
        ]);
    }
}
