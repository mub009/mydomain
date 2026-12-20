<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\CardTemplateController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\Controller;
use App\Http\Controllers\GoldRateController;
use App\Http\Controllers\QrCodeController;
use App\Http\Controllers\SeoController;
use App\Http\Controllers\VisitorController;
use App\Support\InternalApi;
use App\Support\SiteBuilder\TemplateRegistry;
use Illuminate\Http\Request;

// The admin console. Each tab is its own server-rendered view of one admin
// list; the page script performs the actions through /api/v1/admin.
class AdminPageController extends Controller
{
    // Poster Studio is not part of the Laravel backend yet (see README).
    public const TABS = ['Overview', 'Users', 'Businesses', 'Approvals', 'QR Boards', 'Visitors', 'Analytics', 'SEO', 'Reports', 'Gold Rates', 'Card Templates', 'Website Templates', 'Feature Pricing', 'Commission'];

    public const ROLES = ['CUSTOMER', 'BUSINESS_OWNER', 'DEALER', 'ADMIN'];

    public const STATUSES = ['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION'];

    public const BIZ_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'SUSPENDED'];

    public const PRIVILEGE_LABELS = ['MANAGE_LISTINGS' => 'Manage listings', 'MANAGE_LEADS' => 'Manage leads', 'MANAGE_BOOKINGS' => 'Manage bookings'];

    public const REPORT_PAGE_SIZE = 10;

    public const PAGE_RANGES = ['today' => 'Today', '7d' => '7 days', '30d' => '30 days', 'all' => 'All time'];

    public function __invoke(Request $request)
    {
        $tab = in_array($request->query('tab'), self::TABS, true) ? $request->query('tab') : 'Overview';
        $page = max(1, (int) $request->query('page', 1));
        $q = fn (string $key) => is_string($request->query($key)) && $request->query($key) !== '' ? $request->query($key) : null;

        $data = ['stats' => InternalApi::tryCall([AdminController::class, 'stats'], [], [], true)['data'] ?? []];

        switch ($tab) {
            case 'Users':
                // For the dealer's pricing group picker and badge.
                $data['pricingGroups'] = \App\Models\PricingGroup::orderByDesc('isDefault')->orderBy('name')->get(['id', 'name', 'isDefault'])->toArray();
                $data['users'] = InternalApi::tryCall([AdminController::class, 'listUsers'], array_filter([
                    'search' => $q('search'), 'role' => $q('role'), 'page' => $page,
                ]), [], true);
                break;
            case 'Businesses':
                $data['businesses'] = InternalApi::tryCall([AdminController::class, 'listBusinesses'], array_filter([
                    'search' => $q('search'), 'status' => $q('status'), 'businessType' => $q('businessType'), 'page' => $page,
                ]), [], true);
                $data['categories'] = InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [];
                break;
            case 'Approvals':
                $data['pending'] = InternalApi::tryCall([AdminController::class, 'listPendingBusinesses'], ['page' => $page], [], true);
                break;
            case 'QR Boards':
                $data['qr'] = InternalApi::tryCall([QrCodeController::class, 'index'], array_filter([
                    'search' => $q('search'), 'status' => $q('status'), 'page' => $page,
                ]), [], true);
                // Every generated batch, with its share link (10 a page, ?bpage=).
                $data['qrBatches'] = InternalApi::tryCall([QrCodeController::class, 'batches'], ['page' => max(1, (int) $request->query('bpage', 1))], [], true);
                break;
            case 'Visitors':
                $data['visitors'] = InternalApi::tryCall([VisitorController::class, 'index'], array_filter([
                    'search' => $q('search'), 'withLocation' => $request->boolean('located') ? 'true' : null, 'page' => $page,
                ]), [], true);
                break;
            case 'Analytics':
                $range = array_key_exists($q('range') ?? '', self::PAGE_RANGES) ? $q('range') : '7d';
                $data['range'] = $range;
                $data['online'] = InternalApi::tryCall([AnalyticsController::class, 'online'], [], [], true)['data'] ?? null;
                $data['pageStats'] = InternalApi::tryCall([AnalyticsController::class, 'pages'], ['range' => $range], [], true)['data'] ?? null;
                break;
            case 'SEO':
                $data['seo'] = InternalApi::tryCall([SeoController::class, 'adminIndex'], array_filter([
                    'search' => $q('search'), 'stage' => $q('stage'), 'kind' => $q('kind'), 'page' => $page,
                ]), [], true);
                break;
            case 'Gold Rates':
                $data['goldRates'] = InternalApi::tryCall([GoldRateController::class, 'rates'], [], [], true)['data'] ?? null;
                $data['goldTemplates'] = InternalApi::tryCall([GoldRateController::class, 'templates'], [], [], true)['data'] ?? null;
                break;
            case 'Card Templates':
                $data['cardTemplates'] = InternalApi::tryCall([CardTemplateController::class, 'index'], array_filter([
                    'categoryId' => $q('category'), 'status' => $q('status'), 'search' => $q('search'),
                ]), [], true)['data'] ?? null;
                $data['categories'] = InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [];
                break;
            case 'Website Templates':
                $data['siteTemplates'] = TemplateRegistry::choices();
                break;
            case 'Commission':
                $data['commissionReport'] = InternalApi::tryCall([\App\Http\Controllers\CommissionController::class, 'adminIndex'], array_filter([
                    'search' => $q('search'), 'sort' => $q('sort'), 'due' => $request->boolean('due') ? '1' : null, 'page' => $page,
                ]), [], true)['data'] ?? null;
                break;
            case 'Feature Pricing':
                $data['featurePlans'] = InternalApi::tryCall([\App\Http\Controllers\FeaturePlanController::class, 'index'], array_filter(['groupId' => $q('group')]), [], true)['data'] ?? null;
                break;
            case 'Reports':
                $data['report'] = InternalApi::tryCall([AdminController::class, 'businessCreatorsReport'], [], [], true)['data'] ?? null;
                break;
        }

        return view('pages.admin.index', ['tab' => $tab, 'page' => $page, ...$data]);
    }

    // The card-template editor: /admin/card-templates/<id>, or /new for a blank one.
    public function cardTemplate(string $id)
    {
        $template = null;
        if ($id !== 'new') {
            $template = InternalApi::tryCall([CardTemplateController::class, 'show'], [], ['id' => $id], true)['data'] ?? null;
            abort_unless($template, 404);
        }

        return view('pages.admin.card-template-editor', [
            'template' => $template,
            'options' => InternalApi::call([CardTemplateController::class, 'options'], [], [], true)['data'],
            'categories' => InternalApi::tryCall([CategoryController::class, 'index'])['data'] ?? [],
        ]);
    }

    // The website-template style editor: /admin/site-templates/<id>, full
    // screen — no dashboard chrome, just the CSS editor and its preview.
    public function siteTemplate(string $templateId)
    {
        abort_unless(TemplateRegistry::isKnown($templateId), 404);
        $meta = collect(TemplateRegistry::choices())->firstWhere('id', $templateId);

        return view('pages.admin.site-template-editor', ['templateId' => $templateId, 'meta' => $meta]);
    }

    // The "Online now" list alone, for the Analytics tab's 15-second refresh.
    public function online()
    {
        $online = InternalApi::tryCall([AnalyticsController::class, 'online'], [], [], true)['data'] ?? null;

        return response()
            ->view('pages.admin.partials.online', ['visitors' => $online['online'] ?? [], 'failed' => $online === null])
            ->header('X-Online-Count', (string) count($online['online'] ?? []));
    }

    public static function roleBadge(string $role): string
    {
        return match ($role) {
            'ADMIN' => 'bg-brand-50 text-brand-700',
            'DEALER' => 'bg-violet-50 text-violet-700',
            'BUSINESS_OWNER' => 'bg-sky-50 text-sky-700',
            default => 'bg-gray-100 text-gray-600',
        };
    }

    public static function statusBadge(string $status): string
    {
        return match ($status) {
            'ACTIVE', 'PUBLISHED' => 'bg-emerald-50 text-emerald-700',
            'SUSPENDED' => 'bg-red-50 text-red-700',
            'PENDING_VERIFICATION', 'PENDING_APPROVAL' => 'bg-amber-50 text-amber-700',
            default => 'bg-gray-100 text-gray-600',
        };
    }

    // "PENDING_APPROVAL" -> "PENDING APPROVAL" (only the first underscore,
    // the way the dashboards have always shown it).
    public static function label(string $value): string
    {
        return preg_replace('/_/', ' ', $value, 1);
    }
}
