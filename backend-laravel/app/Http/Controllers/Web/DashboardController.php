<?php

namespace App\Http\Controllers\Web;

use App\Exceptions\ApiException;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\AiReviewController;
use App\Http\Controllers\BusinessController;
use App\Http\Controllers\CardController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\Controller;
use App\Http\Controllers\LeadController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PointsController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\QrCodeController;
use App\Http\Controllers\ReviewLinkController;
use App\Http\Controllers\SeoController;
use App\Http\Controllers\SiteController;
use App\Http\Controllers\UserController;
use App\Models\Business;
use App\Models\GoldRate;
use App\Models\GoldRateTemplate;
use App\Support\BusinessFeatures;
use App\Support\InternalApi;
use App\Support\Privileges;
use App\Support\WebAuth;
use Illuminate\Http\Request;

// The business owner / dealer dashboard. Lists and forms are rendered here;
// the page scripts save changes through the /api/v1 endpoints.
class DashboardController extends Controller
{
    public const TABS = [
        'businesses' => ['label' => 'Businesses', 'icon' => 'layout-grid', 'privilege' => 'MANAGE_LISTINGS'],
        // A shop's own enquiries and bookings: not shown to dealers.
        'leads' => ['label' => 'Leads', 'icon' => 'message-square', 'privilege' => 'MANAGE_LEADS', 'ownerOnly' => true],
        'bookings' => ['label' => 'Bookings', 'icon' => 'calendar-clock', 'privilege' => 'MANAGE_BOOKINGS', 'ownerOnly' => true],
        // The accounts a dealer created for business teams (dealers only).
        'logins' => ['label' => 'Business logins', 'icon' => 'key-round', 'privilege' => 'MANAGE_LISTINGS', 'dealerOnly' => true],
        // Collected, commission, paid and due to the admin (dealers only).
        'commission' => ['label' => 'Commission', 'icon' => 'receipt', 'privilege' => 'MANAGE_LISTINGS', 'dealerOnly' => true],
        // The QR boards a dealer generated or attached (dealers only).
        'qr' => ['label' => 'QR Boards', 'icon' => 'qr-code', 'privilege' => 'MANAGE_LISTINGS', 'dealerOnly' => true],
        // Read an NFC tag, or write any link to one (dealers only).
        'nfc' => ['label' => 'NFC Tags', 'icon' => 'radio', 'privilege' => 'MANAGE_LISTINGS', 'dealerOnly' => true],
    ];

    // "Show 5 / 10 / 20 / 50" on the Listings and Business logins lists
    // (?perPage=); 50 is the API's own ceiling.
    public const PER_PAGE_OPTIONS = [5, 10, 20, 50];

    public const DEFAULT_PER_PAGE = 20;

    // WhatsApp broadcasts and Poster Studio are not part of the Laravel
    // backend yet (see README), so the manager doesn't offer them.
    public const SECTIONS = ['Contact', 'Logo', 'Slider', 'Services', 'Our Gallery', 'Reviews & QR', 'Social Media', 'Hours', 'AI Google Review', 'One Review', 'Multi QR', 'Visiting Card', 'Gold Rate', 'Website', 'SEO', 'Products', 'Orders', 'Customers', 'Your Plan'];

    // How each section appears on the business's menu page: its icon, the
    // icon's colours, and one line on what it is for.
    public const SECTION_TILES = [
        'Contact' => ['icon' => 'phone', 'tint' => 'bg-blue-50 text-blue-600', 'blurb' => 'Name, category, contact details and address'],
        'Logo' => ['icon' => 'image', 'tint' => 'bg-cyan-50 text-cyan-600', 'blurb' => 'Your logo and cover image'],
        'Hours' => ['icon' => 'clock', 'tint' => 'bg-amber-50 text-amber-600', 'blurb' => 'Opening and closing times for each day'],
        'Services' => ['icon' => 'image-plus', 'tint' => 'bg-pink-50 text-pink-600', 'blurb' => 'Photos on your listing page'],
        'Slider' => ['icon' => 'play', 'tint' => 'bg-orange-50 text-orange-600', 'blurb' => 'Banner photos that slide on your website'],
        'Our Gallery' => ['icon' => 'layout-grid', 'tint' => 'bg-teal-50 text-teal-600', 'blurb' => 'The gallery section of your website'],
        'Reviews & QR' => ['icon' => 'qr-code', 'tint' => 'bg-yellow-50 text-yellow-600', 'blurb' => 'QR boards and where they send customers'],
        'Social Media' => ['icon' => 'share-2', 'tint' => 'bg-pink-50 text-pink-600', 'blurb' => 'Google Maps, Instagram, Facebook, YouTube and other social profiles'],
        'AI Google Review' => ['icon' => 'sparkles', 'tint' => 'bg-emerald-50 text-emerald-700', 'blurb' => 'A page where AI writes the review your customers post on Google'],
        'One Review' => ['icon' => 'qr-code', 'tint' => 'bg-indigo-50 text-indigo-600', 'blurb' => 'One QR code that opens all your review and social links'],
        'Multi QR' => ['icon' => 'qr-code', 'tint' => 'bg-violet-50 text-violet-600', 'blurb' => 'A separate QR code for each social media and contact link'],
        'Your Plan' => ['icon' => 'shield-check', 'tint' => 'bg-slate-100 text-slate-700', 'blurb' => 'Your features, which are active and when they expire'],
        'Visiting Card' => ['icon' => 'layout-template', 'tint' => 'bg-fuchsia-50 text-fuchsia-600', 'blurb' => 'Your digital visiting card, its design, link and QR code'],
        'Gold Rate' => ['icon' => 'coins', 'tint' => 'bg-amber-50 text-amber-700', 'blurb' => "Today's gold-rate posters with your logo, to download and share"],
        'Website' => ['icon' => 'globe', 'tint' => 'bg-sky-50 text-sky-600', 'blurb' => 'Design and publish your website'],
        'SEO' => ['icon' => 'search-check', 'tint' => 'bg-lime-50 text-lime-700', 'blurb' => 'How you appear on Google, and whether you are listed'],
        'Products' => ['icon' => 'package', 'tint' => 'bg-emerald-50 text-emerald-600', 'blurb' => 'Items for your online shop'],
        'Orders' => ['icon' => 'receipt', 'tint' => 'bg-indigo-50 text-indigo-600', 'blurb' => 'Orders placed in your shop'],
        'Customers' => ['icon' => 'users', 'tint' => 'bg-rose-50 text-rose-600', 'blurb' => 'People who have ordered from you'],
    ];

    public const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];

    public const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

    private function can(string $privilege): bool
    {
        $user = WebAuth::user();

        return Privileges::has($user->role, $user->privileges, $privilege);
    }

    /** The dealer who set a business up, for its owner to contact; null when that's the viewer or not a dealer. */
    private static function planContact(?string $creatorId, string $viewerId): ?array
    {
        if (! $creatorId || $creatorId === $viewerId) {
            return null;
        }
        $dealer = \App\Models\User::where('id', $creatorId)->where('role', 'DEALER')->first(['firstName', 'lastName', 'phone']);

        return $dealer ? ['name' => trim("{$dealer->firstName} {$dealer->lastName}"), 'phone' => $dealer->phone] : null;
    }

    public function index(Request $request)
    {
        $user = WebAuth::user();
        $isDealer = $user->role === 'DEALER';

        // A business owner with exactly one listing has nothing to choose:
        // skip the businesses list and open it straight in Manage. Only on a
        // bare visit (no query at all) — not a search, a chosen tab, a page,
        // or anything else that means they're deliberately using this page.
        if (! $isDealer && $user->role === 'BUSINESS_OWNER' && $request->query() === []) {
            $mineIds = Business::where('ownerId', $user->id)->pluck('id');
            if ($mineIds->count() === 1) {
                return redirect("/dashboard/businesses/{$mineIds->first()}");
            }
        }

        // Dealers are gated by their granted privileges; business owners and
        // admins implicitly hold every privilege on their own resources.
        $visibleTabs = array_keys(array_filter(self::TABS, fn ($t) => $this->can($t['privilege'])
            && ($isDealer ? empty($t['ownerOnly']) : empty($t['dealerOnly']))));
        $tab = in_array($request->query('tab'), $visibleTabs, true) ? $request->query('tab') : ($visibleTabs[0] ?? null);

        $bizPage = max(1, (int) $request->query('page', 1));
        $perPage = in_array((int) $request->query('perPage'), self::PER_PAGE_OPTIONS, true) ? (int) $request->query('perPage') : self::DEFAULT_PER_PAGE;
        $search = in_array($tab, ['businesses', 'logins'], true) ? trim((string) $request->query('search')) : '';
        $mine = InternalApi::call([BusinessController::class, 'mine'], array_filter([
            'page' => $tab === 'businesses' ? $bizPage : 1,
            'pageSize' => $tab === 'businesses' ? $perPage : self::DEFAULT_PER_PAGE,
            'search' => $tab === 'businesses' ? $search : '',
        ]), [], true);
        $businesses = $mine['data'];

        // Totals across every listing the user manages, not just this page.
        $scope = $isDealer
            ? Business::where(fn ($q) => $q->where('ownerId', $user->id)->orWhere('createdById', $user->id))
            : Business::where('ownerId', $user->id);
        $totals = $scope->selectRaw(
            "count(*) as listings, sum(case when status = 'PUBLISHED' then 1 else 0 end) as live,"
            .' coalesce(sum(viewCount), 0) as views, coalesce(sum(leadCount), 0) as leads,'
            .' coalesce(sum(reviewCount), 0) as reviews, coalesce(sum(avgRating * reviewCount), 0) as weighted'
        )->first();
        $stats = [
            'listings' => (int) $totals->listings,
            'live' => (int) $totals->live,
            'totalViews' => (int) $totals->views,
            'totalLeads' => (int) $totals->leads,
            'ratedReviews' => (int) $totals->reviews,
            'avgRating' => $totals->reviews > 0 ? $totals->weighted / $totals->reviews : 0,
        ];

        $points = $isDealer ? (InternalApi::tryCall([PointsController::class, 'mine'], [], [], true)['data'] ?? null) : null;
        $accounts = null;
        if ($tab === 'logins') {
            $accounts = InternalApi::tryCall([UserController::class, 'listCreated'], array_filter([
                'page' => $bizPage, 'pageSize' => $perPage, 'search' => $search,
            ]), [], true);
        }

        // Leads and bookings are per business, chosen from a dropdown.
        $selectedId = $request->query('business');
        if (! collect($businesses)->contains('id', $selectedId)) {
            $selectedId = $businesses[0]['id'] ?? null;
        }
        $list = null;
        if ($selectedId && in_array($tab, ['leads', 'bookings'], true)) {
            $action = $tab === 'leads' ? [LeadController::class, 'index'] : [BookingController::class, 'forBusiness'];
            $list = InternalApi::tryCall($action, ['page' => $bizPage], ['businessId' => $selectedId], true);
        }

        // Timed features (FeaturePlans) on the dealer's businesses that have
        // run out or end within 30 days, soonest first: what to renew.
        // A business owner sees the same for their own businesses.
        $renewals = [];
        if ($isDealer || $user->role === 'BUSINESS_OWNER') {
            $soon = now()->addDays(30);
            $renewScope = $isDealer ? Business::where('createdById', $user->id) : Business::where('ownerId', $user->id);
            foreach ($renewScope->whereNotNull('featureExpiry')->get(['id', 'name', 'features', 'featureExpiry']) as $b) {
                foreach (BusinessFeatures::of($b) as $f) {
                    $e = BusinessFeatures::expiry($b, $f);
                    if ($e && $e->lte($soon)) {
                        $renewals[] = ['id' => $b->id, 'name' => $b->name, 'feature' => BusinessFeatures::LABELS[$f], 'date' => $e, 'expired' => ! $e->isFuture()];
                    }
                }
            }
            usort($renewals, fn ($a, $b) => $a['date'] <=> $b['date']);
        }

        // The dealer's commission account with the admin (Commission): the
        // summary on every tab, the full report on the Commission tab.
        $commission = $isDealer ? \App\Support\Commission::summary($user->id) : null;
        $commissionReport = $tab === 'commission'
            ? (InternalApi::tryCall([\App\Http\Controllers\CommissionController::class, 'mine'], ['page' => $bizPage], [], true)['data'] ?? null)
            : null;

        $qr = $tab === 'qr'
            ? InternalApi::tryCall([QrCodeController::class, 'index'], array_filter([
                'search' => trim((string) $request->query('search')) ?: null,
                'status' => in_array($request->query('status'), ['UNASSIGNED', 'ASSIGNED', 'DISABLED'], true) ? $request->query('status') : null,
                'page' => $bizPage,
            ]), [], true)
            : null;

        // Every batch they generated, each with its share link (10 a page, ?bpage=).
        $qrBatches = $tab === 'qr'
            ? InternalApi::tryCall([QrCodeController::class, 'batches'], ['page' => max(1, (int) $request->query('bpage', 1))], [], true)
            : null;

        return view('pages.dashboard.index', [
            'user' => $user,
            'qr' => $qr,
            'qrBatches' => $qrBatches,
            'renewals' => $renewals,
            'commission' => $commission,
            'commissionReport' => $commissionReport,
            'isDealer' => $isDealer,
            'canAssignOwner' => $isDealer || $user->role === 'ADMIN',
            'visibleTabs' => $visibleTabs,
            'tab' => $tab,
            'businesses' => $businesses,
            'bizMeta' => $mine['meta'],
            'search' => $search,
            'perPage' => $perPage,
            'stats' => $stats,
            'points' => $points,
            'outOfPoints' => $isDealer && $points !== null && $points['points'] <= 0,
            'accounts' => $accounts,
            'categories' => InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [],
            'selectedId' => $selectedId,
            'list' => $list,
        ]);
    }

    // The "Add a business" form, on its own page.
    public function create()
    {
        $user = WebAuth::user();
        $isDealer = $user->role === 'DEALER';
        if (! $this->can('MANAGE_LISTINGS')) {
            return redirect('/dashboard');
        }
        $points = $isDealer ? (InternalApi::tryCall([PointsController::class, 'mine'], [], [], true)['data'] ?? null) : null;

        return view('pages.dashboard.create', [
            'isDealer' => $isDealer,
            'canAssignOwner' => $isDealer || $user->role === 'ADMIN',
            'points' => $points,
            'outOfPoints' => $isDealer && $points !== null && $points['points'] <= 0,
            'categories' => InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [],
        ]);
    }

    public function manage(Request $request, string $id)
    {
        if (! $this->can('MANAGE_LISTINGS')) {
            return redirect('/dashboard');
        }

        try {
            $biz = InternalApi::call([BusinessController::class, 'manage'], [], ['id' => $id], true)['data'];
        } catch (ApiException $e) {
            abort($e->statusCode === 403 ? 403 : 404);
        }

        // Only the sections of the features this business has (BusinessFeatures).
        $sections = array_values(array_filter(self::SECTIONS, fn ($s) => BusinessFeatures::allowsSection($biz, $s)));
        // With no section picked, the page is the menu of all of them.
        $section = in_array($request->query('section'), $sections, true) ? $request->query('section') : null;
        $page = max(1, (int) $request->query('page', 1));
        $data = [];

        // Each section loads only what it shows.
        switch ($section) {
            case 'Contact':
                $data['categories'] = InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [];
                $data['aboutStyle'] = InternalApi::tryCall([SiteController::class, 'aboutStyle'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'Reviews & QR':
                $data['links'] = InternalApi::tryCall([ReviewLinkController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                $data['boards'] = InternalApi::tryCall([QrCodeController::class, 'businessQrCodes'], [], ['id' => $id], true)['data'] ?? [];
                break;
            case 'Social Media':
                $data['links'] = InternalApi::tryCall([ReviewLinkController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'Slider':
            case 'Our Gallery':
                $kind = $section === 'Slider' ? 'slider' : 'gallery';
                $data['imageSet'] = ['kind' => $kind, ...InternalApi::tryCall([SiteController::class, 'images'], [], ['id' => $id, 'kind' => $kind], true)['data'] ?? []];
                // A slide can open one product category on the website.
                if ($kind === 'slider') {
                    $data['imageSet']['categories'] = \App\Models\Product::where('businessId', $id)->where('isActive', true)->whereNotNull('category')
                        ->distinct()->orderBy('category')->pluck('category')->all();
                }
                break;
            case 'AI Google Review':
                $data['aiReview'] = InternalApi::tryCall([AiReviewController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'One Review':
                $data['oneReview'] = InternalApi::tryCall([\App\Http\Controllers\OneReviewController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'Multi QR':
                $data['multiQr'] = InternalApi::tryCall([\App\Http\Controllers\MultiQrController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'Visiting Card':
                $data['card'] = InternalApi::tryCall([CardController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                // For the card's "Category & city" detail, picked from a drop-down.
                $data['categories'] = InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [];
                break;
            case 'Gold Rate':
                $data['goldRate'] = self::goldPosters($id);
                break;
            case 'Website':
                $data['site'] = InternalApi::tryCall([SiteController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'SEO':
                $data['seo'] = InternalApi::tryCall([SeoController::class, 'forBusiness'], [], ['id' => $id], true)['data'] ?? null;
                break;
            case 'Products':
                $data['products'] = InternalApi::tryCall([ProductController::class, 'index'], array_filter([
                    'page' => $page, 'pageSize' => 10, 'search' => $request->query('search'),
                ]), ['businessId' => $id], true);
                // The categories already in use, offered in the product form.
                $data['productCategories'] = \App\Models\Product::where('businessId', $id)->whereNotNull('category')
                    ->distinct()->orderBy('category')->pluck('category')->all();
                break;
            case 'Orders':
                $data['orders'] = InternalApi::tryCall([OrderController::class, 'index'], array_filter([
                    'page' => $page, 'pageSize' => 10, 'status' => $request->query('status'), 'search' => $request->query('search'),
                ]), ['businessId' => $id], true);
                break;
            case 'Customers':
                $data['customers'] = InternalApi::tryCall([OrderController::class, 'customers'], array_filter([
                    'page' => $page, 'pageSize' => 20, 'search' => $request->query('search'),
                ]), ['businessId' => $id], true);
                break;
        }

        // What the header's "Share" button can hand out: the website (its
        // <slug>.<domain> subdomain) and the listing page, whenever they're
        // live — the same rule SiteController::published() serves by: a
        // website is up once the listing is published; an online shop only
        // once the shop itself is published.
        $site = \App\Models\BusinessSite::where('businessId', $id)->first(['siteType', 'isPublished']);
        $websiteLive = $site?->siteType === 'ECOMMERCE' ? (bool) $site->isPublished : $biz['status'] === 'PUBLISHED';
        // The AI Google Review and One Review pages, once they're up.
        $model = \App\Models\Business::find($id);
        $share = array_filter([
            'name' => $biz['name'],
            'aiReview' => $model && \App\Support\AiReview::live($model) ? \App\Support\AiReview::url($model) : null,
            'oneReview' => $model && \App\Support\OneReview::live($model) ? \App\Support\OneReview::url($model) : null,
            'website' => $websiteLive && BusinessFeatures::has($biz, BusinessFeatures::WEBSITE) ? \App\Support\SiteUrl::for($biz['slug']) : null,
            'listing' => $biz['status'] === 'PUBLISHED' ? \App\Support\Seo\SeoTracker::listingUrl($biz['slug']) : null,
        ]);

        // The features panel on the menu: the dealer who set the business up
        // (a point each) or an admin (free) can change them.
        $user = WebAuth::user();
        $canChangeFeatures = $user->role === 'ADMIN' || ($user->role === 'DEALER' && ($biz['createdById'] ?? null) === $user->id);

        return view('pages.dashboard.manage', [
            'biz' => $biz,
            'share' => $share,
            // The header's AI review button: the page, or its preview before it's live.
            'aiReviewPage' => $model && BusinessFeatures::has($model, BusinessFeatures::AI_REVIEW)
                ? ['url' => \App\Support\AiReview::url($model), 'live' => \App\Support\AiReview::live($model)] : null,
            'section' => $section,
            'sections' => $sections,
            'features' => BusinessFeatures::of($biz),
            'canChangeFeatures' => $canChangeFeatures,
            'dealerPoints' => $canChangeFeatures && $user->role === 'DEALER' ? (int) $user->points : null,
            // "Your plan": who the business asks to renew or add features.
            'planContact' => self::planContact($biz['createdById'] ?? null, $user->id),
            ...$data,
        ]);
    }

    // A small closure-free helper for the views: the dashboard URL with
    // some query values changed.
    public static function url(array $patch, string $path = '/dashboard'): string
    {
        $query = array_filter(array_merge(request()->query(), $patch), fn ($v) => $v !== null && $v !== '');
        $qs = http_build_query($query);

        return $path.($qs ? "?{$qs}" : '');
    }

    /**
     * The gold-rate posters the admin made for this business, with today's
     * rates — drawn in the browser (resources/js/lib/gold-rate-render.js).
     * Their images come through the business's own dashboard routes, never
     * the admin-only ones.
     */
    private static function goldPosters(string $id): array
    {
        $base = "/dashboard/businesses/{$id}/gold-rates";
        $templates = GoldRateTemplate::with('business.hours')->where('businessId', $id)->orderBy('name')->get()
            ->map(function (GoldRateTemplate $t) use ($base) {
                $item = $t->toArray();
                $v = fn (?string $path) => substr(md5((string) $path), 0, 10);
                $item['imageUrl'] = "{$base}/{$t->id}/image?v=".$v($t->imagePath);
                $item['thumbUrl'] = "{$base}/{$t->id}/thumb?v=".$v($t->thumbPath ?? $t->imagePath);
                if (! empty($item['businessCard']['logoUrl'])) {
                    $item['businessCard']['logoUrl'] = "{$base}/logo?v=".$v($t->business?->logoUrl);
                }

                return $item;
            })->values()->all();

        // The business itself, for the ready-made posters and videos: its
        // name, phone, address and logo (served from this site so the canvas
        // can export it).
        $business = \App\Models\Business::find($id);
        $card = \App\Support\GoldRates\BusinessCard::for($business);
        if ($card) {
            $card['logoUrl'] = $card['logoUrl'] ? "{$base}/logo?v=".substr(md5((string) $business->logoUrl), 0, 10) : null;
        }

        return ['templates' => $templates, 'business' => $card, ...GoldRate::current()];
    }
}
