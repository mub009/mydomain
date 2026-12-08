<?php

use App\Http\Controllers\QrCodeController;
use App\Http\Controllers\Web\AdminPageController;
use App\Http\Controllers\Web\AuthPageController;
use App\Http\Controllers\Web\BusinessPageController;
use App\Http\Controllers\Web\CardPageController;
use App\Http\Controllers\Web\DashboardController;
use App\Http\Controllers\Web\GoldRatePageController;
use App\Http\Controllers\Web\HomeController;
use App\Http\Controllers\Web\SearchPageController;
use App\Http\Controllers\Web\ShareImageController;
use App\Http\Controllers\Web\SitePageController;
use App\Http\Controllers\Web\SitemapController;
use App\Support\SiteUrl;
use Illuminate\Support\Facades\Route;

// A business's own website on its subdomain (config/sites.php). Registered
// first so <slug>.<domain>/ is the website rather than the Markkito home
// page; everything else on a subdomain (assets, the API) works as usual.
if ($siteDomain = config('sites.domain')) {
    Route::domain('{slug}.'.$siteDomain)->where(['slug' => SiteUrl::slugPattern()])->group(function () {
        Route::get('/', SitePageController::class);
    });
}

Route::get('/health', function () {
    return response()->json(['status' => 'ok', 'timestamp' => now()->toIso8601String()]);
});

// For search engines: every live listing and website, and where to find them.
Route::get('/sitemap.xml', [SitemapController::class, 'index']);
Route::get('/sitemap-{n}.xml', [SitemapController::class, 'page'])->whereNumber('n');
Route::get('/robots.txt', [SitemapController::class, 'robots']);

// The logo card shown when a business link is shared on WhatsApp/Facebook/etc.
Route::get('/share/{slug}.jpg', ShareImageController::class)->where('slug', '[A-Za-z0-9_-]+');

// A business's digital visiting card (what its card QR code opens), and the
// card's "Save contact" file.
Route::get('/card/{slug}.vcf', [CardPageController::class, 'vcard'])->where('slug', '[A-Za-z0-9_-]+');
Route::get('/card/{slug}.pdf', [CardPageController::class, 'pdf'])->where('slug', '[A-Za-z0-9_-]+')->middleware('throttle:30,1');
Route::get('/card/{slug}', [CardPageController::class, 'show'])->where('slug', '[A-Za-z0-9_-]+');

// A business's AI Google Review page: the AI writes the customer a review
// to copy and post on the business's Google page.
Route::get('/review/{slug}', \App\Http\Controllers\Web\AiReviewPageController::class)->where('slug', '[A-Za-z0-9_-]+');

// A business's One Review page: all its review and social links, from one QR code.
// Its "Save Us" tile: the business's contact, to save on the phone.
Route::get('/one/{slug}.vcf', [\App\Http\Controllers\Web\OneReviewPageController::class, 'vcard'])->where('slug', '[A-Za-z0-9_-]+');
Route::get('/one/{slug}', \App\Http\Controllers\Web\OneReviewPageController::class)->where('slug', '[A-Za-z0-9_-]+');
// Multi QR: one printed code per link, /m/<slug>/<link> (instagram, whatsapp, save, ...).
Route::get('/m/{slug}/{key}', \App\Http\Controllers\Web\MultiQrScanController::class)->where(['slug' => '[A-Za-z0-9_-]+', 'key' => '[A-Za-z_]+'])->middleware('throttle:120,1');

// Short public path encoded on a printed QR board: /r/q/<code>
Route::get('/r/q/{code}', [QrCodeController::class, 'scan']);
// A set of QR boards shared as one link (e.g. on WhatsApp): see every QR,
// download each one or all of them. The link is signed (?c=…&s=…).
Route::get('/qr-share', [QrCodeController::class, 'sharePage'])->middleware('throttle:60,1,qr-share');
Route::get('/qr-share.zip', [QrCodeController::class, 'shareZip'])->middleware('throttle:10,1,qr-share-zip');
Route::get('/qr-share/{code}.png', [QrCodeController::class, 'sharePng'])->where('code', '[A-Za-z0-9-]+')->middleware('throttle:1200,1,qr-share-png');

// The site's pages are server-rendered Blade (resources/views/pages), with
// small plain-JS modules (resources/js/pages) for the interactive parts.
Route::get('/', HomeController::class);
Route::get('/search', SearchPageController::class);
// B2B is the same directory as B2C, just pre-filtered — a business picks
// B2B/B2C at registration, not a separate marketplace.
Route::redirect('/b2b', '/search?businessType=B2B');
Route::get('/business/{slug}', BusinessPageController::class);
// The same website at a path on the main domain. It keeps working alongside
// the subdomain, which the page names as its canonical address.
Route::get('/site/{slug}', SitePageController::class);
// Landing point for a scanned (or hand-typed) pre-printed QR board.
Route::get('/qr/{code?}', fn (\Illuminate\Http\Request $request, ?string $code = null) => view('pages.qr-claim', [
    'code' => $code ? strtoupper($code) : '',
    'unknown' => $request->boolean('unknown'),
]));

Route::middleware('web.role:BUSINESS_OWNER,DEALER,ADMIN')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index']);
    // Before {id}, so "new" isn't taken for a business id.
    Route::get('/dashboard/businesses/new', [DashboardController::class, 'create']);
    Route::get('/dashboard/businesses/{id}', [DashboardController::class, 'manage']);
    Route::get('/dashboard/businesses/{id}/card.pdf', [CardPageController::class, 'ownerPdf']);
    Route::get('/dashboard/businesses/{id}/card.vcf', [CardPageController::class, 'ownerVcard']);
    // Manage → Gold Rate: the posters made for the business, drawn in the browser.
    Route::get('/dashboard/businesses/{id}/gold-rates/logo', [GoldRatePageController::class, 'ownerLogo']);
    Route::get('/dashboard/businesses/{id}/gold-rates/{templateId}/image', [GoldRatePageController::class, 'ownerTemplateImage']);
    Route::get('/dashboard/businesses/{id}/gold-rates/{templateId}/thumb', [GoldRatePageController::class, 'ownerTemplateThumb']);
});

// QR boards as images, one PNG per code, in a ZIP (?codes=MK-100001,MK-100002),
// and a shareable link to the same boards, for WhatsApp. A dealer gets only
// the boards they generated or attached.
Route::middleware('web.role:DEALER,ADMIN')->group(function () {
    Route::get('/qr-codes.zip', [QrCodeController::class, 'downloadZip']);
    Route::get('/qr-codes/share-link', [QrCodeController::class, 'shareLink']);
    // The admin page's older paths.
    Route::get('/admin/qr-codes.zip', [QrCodeController::class, 'downloadZip']);
    Route::get('/admin/qr-codes/share-link', [QrCodeController::class, 'shareLink']);
});

Route::middleware('web.role:ADMIN')->group(function () {
    Route::get('/admin', AdminPageController::class);
    Route::get('/admin/online', [AdminPageController::class, 'online']);
    // The digital-visiting-card template editor.
    Route::get('/admin/card-templates/{id}', [AdminPageController::class, 'cardTemplate']);
    // A website template's CSS override editor, full screen.
    Route::get('/admin/site-templates/{templateId}', [AdminPageController::class, 'siteTemplate']);
    // The gold-rate template editor, and the stored images it draws on —
    // kept off public URLs, so they're served here to admins only.
    Route::get('/admin/gold-rates/templates/{id}', [GoldRatePageController::class, 'editor']);
    Route::get('/admin/gold-rates/templates/{id}/image', [GoldRatePageController::class, 'templateImage']);
    Route::get('/admin/gold-rates/templates/{id}/thumb', [GoldRatePageController::class, 'templateThumb']);
    Route::get('/admin/gold-rates/businesses/{id}/logo', [GoldRatePageController::class, 'businessLogo']);
});

Route::get('/login', [AuthPageController::class, 'showLogin']);
Route::post('/login', [AuthPageController::class, 'login'])->middleware('throttle:20,15');
Route::get('/register', [AuthPageController::class, 'showRegister']);
Route::post('/register', [AuthPageController::class, 'register'])->middleware('throttle:20,15');
Route::post('/logout', [AuthPageController::class, 'logout']);
// A short-lived API token for the signed-in session; see resources/js/lib/api.js.
Route::get('/session/token', [AuthPageController::class, 'token']);
