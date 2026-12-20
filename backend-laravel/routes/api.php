<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AiReviewController;
use App\Http\Controllers\AiController;
use App\Http\Controllers\AssistantController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\BusinessController;
use App\Http\Controllers\CardController;
use App\Http\Controllers\CardTemplateController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ClassifiedCategoryController;
use App\Http\Controllers\ClassifiedConversationController;
use App\Http\Controllers\ClassifiedFavoriteController;
use App\Http\Controllers\ClassifiedFollowController;
use App\Http\Controllers\ClassifiedListingController;
use App\Http\Controllers\ClassifiedReportController;
use App\Http\Controllers\ClassifiedStatsController;
use App\Http\Controllers\GoldRateController;
use App\Http\Controllers\LeadController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PointsController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\QrCodeController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\ReviewLinkController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\SeoController;
use App\Http\Controllers\SiteController;
use App\Http\Controllers\StorefrontController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\VisitorController;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:auth')->prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});
Route::prefix('auth')->group(function () {
    Route::post('/refresh', [AuthController::class, 'refresh']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me'])->middleware('auth.jwt');
});

// Behind every "upload an image" button — see UploadController for the
// purposes it accepts and what each is gated to.
Route::post('/uploads/image', [UploadController::class, 'image'])->middleware('auth.jwt');
Route::post('/uploads/video', [UploadController::class, 'video'])->middleware(['auth.jwt', 'throttle:20,1']);

// States and their cities, for the State / City drop-downs.
Route::get('/locations', [\App\Http\Controllers\LocationController::class, 'index']);

Route::prefix('categories')->group(function () {
    Route::get('/', [CategoryController::class, 'index']);
    Route::get('/{slug}', [CategoryController::class, 'show']);
    Route::middleware(['auth.jwt', 'role:ADMIN'])->group(function () {
        Route::post('/', [CategoryController::class, 'store']);
        Route::patch('/{id}', [CategoryController::class, 'update']);
        Route::delete('/{id}', [CategoryController::class, 'destroy']);
    });
});

Route::prefix('classified-categories')->group(function () {
    Route::get('/', [ClassifiedCategoryController::class, 'index']);
    Route::get('/{slug}', [ClassifiedCategoryController::class, 'show']);
    Route::middleware(['auth.jwt', 'role:ADMIN'])->group(function () {
        Route::post('/', [ClassifiedCategoryController::class, 'store']);
        Route::patch('/{id}', [ClassifiedCategoryController::class, 'update']);
        Route::delete('/{id}', [ClassifiedCategoryController::class, 'destroy']);
    });
});

// OLX-style classifieds — any signed-in user can post, edit, and manage
// their own listings; browsing and viewing a listing is public.
Route::prefix('classifieds')->group(function () {
    Route::get('/', [ClassifiedListingController::class, 'index']);
    // All of these must be registered ahead of the "/{id}" show route below,
    // or they'd be swallowed as a listing id.
    Route::middleware('auth.jwt')->group(function () {
        Route::get('/mine', [ClassifiedListingController::class, 'mine']);
        Route::get('/favorites', [ClassifiedFavoriteController::class, 'index']);
        Route::post('/', [ClassifiedListingController::class, 'store']);
        Route::get('/following', [ClassifiedFollowController::class, 'index']);
        Route::get('/conversations', [ClassifiedConversationController::class, 'index']);
        Route::get('/conversations/unread-count', [ClassifiedConversationController::class, 'unreadCount']);
        Route::get('/conversations/{id}/messages', [ClassifiedConversationController::class, 'messages']);
        Route::post('/conversations/{id}/messages', [ClassifiedConversationController::class, 'reply']);
        Route::post('/conversations/{id}/read', [ClassifiedConversationController::class, 'markRead']);
    });
    Route::get('/sellers/{sellerId}', [ClassifiedListingController::class, 'sellerProfile']);
    Route::get('/sellers/{sellerId}/follow', [ClassifiedFollowController::class, 'status'])->middleware('auth.optional');
    Route::middleware('auth.jwt')->group(function () {
        Route::post('/sellers/{sellerId}/follow', [ClassifiedFollowController::class, 'store']);
        Route::delete('/sellers/{sellerId}/follow', [ClassifiedFollowController::class, 'destroy']);
    });
    Route::get('/batch', [ClassifiedListingController::class, 'batch']);
    Route::get('/{id}', [ClassifiedListingController::class, 'show']);

    Route::middleware('auth.jwt')->group(function () {
        Route::patch('/{id}', [ClassifiedListingController::class, 'update']);
        Route::delete('/{id}', [ClassifiedListingController::class, 'destroy']);
        Route::post('/{id}/sold', [ClassifiedListingController::class, 'markSold']);
        Route::post('/{id}/pause', [ClassifiedListingController::class, 'pause']);
        Route::post('/{id}/activate', [ClassifiedListingController::class, 'activate']);
        Route::post('/{id}/renew', [ClassifiedListingController::class, 'renew']);
        Route::post('/{id}/favorite', [ClassifiedFavoriteController::class, 'store']);
        Route::delete('/{id}/favorite', [ClassifiedFavoriteController::class, 'destroy']);
        Route::post('/{id}/messages', [ClassifiedConversationController::class, 'store']);
        Route::post('/{id}/reports', [ClassifiedReportController::class, 'store']);
    });
});

// Drafts a listing's description from its name and category (Claude).
Route::post('/ai/business-description', [AiController::class, 'businessDescription'])
    ->middleware(['auth.jwt', 'role:BUSINESS_OWNER,DEALER,ADMIN', 'throttle:30,60']);

// The colour/design bar on the open card (/card/<slug>): saves with the card's owner pass.
Route::post('/cards/{slug}/owner', [\App\Http\Controllers\Web\CardPageController::class, 'ownerUpdate'])
    ->where('slug', '[A-Za-z0-9_-]+')->middleware('throttle:30,1');
// …and its "Change picture" for a free-image box (a file upload, same pass).
Route::post('/cards/{slug}/owner/picture', [\App\Http\Controllers\Web\CardPageController::class, 'ownerPicture'])
    ->where('slug', '[A-Za-z0-9_-]+')->middleware('throttle:12,1');

// The visiting-card designs offered for a category (the "Add a business" picker).
Route::get('/card-templates', [CardController::class, 'templates'])
    ->middleware(['auth.jwt', 'role:BUSINESS_OWNER,DEALER,ADMIN']);

Route::prefix('businesses')->group(function () {
    Route::get('/', [BusinessController::class, 'index']);
    Route::get('/mine', [BusinessController::class, 'mine'])
        ->middleware(['auth.jwt', 'role:BUSINESS_OWNER,DEALER,ADMIN']);
    Route::get('/{id}/manage', [BusinessController::class, 'manage'])->middleware('auth.jwt');
    Route::get('/{slug}', [BusinessController::class, 'show']);

    Route::middleware(['auth.jwt', 'privilege:MANAGE_LISTINGS'])->group(function () {
        Route::post('/', [BusinessController::class, 'store'])->middleware('role:BUSINESS_OWNER,DEALER,ADMIN');
        Route::patch('/{id}', [BusinessController::class, 'update']);
        Route::delete('/{id}', [BusinessController::class, 'destroy']);
        Route::post('/{id}/submit', [BusinessController::class, 'submit']);
        Route::post('/{id}/clone', [BusinessController::class, 'duplicate'])->middleware('role:DEALER');
        // Which features (website, visiting card, gold rate) the business has; a point each for dealers.
        Route::put('/{id}/features', [BusinessController::class, 'updateFeatures'])->middleware('role:DEALER,ADMIN');
        // A timed feature (FeaturePlans): another term for its points.
        Route::post('/{id}/features/{feature}/renew', [BusinessController::class, 'renewFeature'])->middleware('role:DEALER,ADMIN');

        Route::post('/{id}/photos', [BusinessController::class, 'addPhoto']);
        Route::put('/{id}/photos/order', [BusinessController::class, 'reorderPhotos']);
        Route::patch('/{id}/photos/{photoId}', [BusinessController::class, 'updatePhoto']);
        Route::delete('/{id}/photos/{photoId}', [BusinessController::class, 'removePhoto']);

        Route::put('/{id}/hours', [BusinessController::class, 'setHours']);

        // The website assistant: say what to change, confirm, apply.
        Route::post('/{id}/assistant', [AssistantController::class, 'plan'])->middleware('throttle:40,60');
        Route::post('/{id}/assistant/apply', [AssistantController::class, 'apply']);
        // Drafts the SEO title, description and keywords (AI, or the free built-in writer).
        Route::post('/{id}/seo/generate', [SeoController::class, 'generate'])->middleware('throttle:30,60');

        Route::post('/{id}/services', [BusinessController::class, 'addService']);
        Route::patch('/{id}/services/{serviceId}', [BusinessController::class, 'updateService']);
        Route::delete('/{id}/services/{serviceId}', [BusinessController::class, 'deleteService']);
    });

    Route::post('/{businessId}/reviews', [ReviewController::class, 'store'])->middleware('auth.jwt');
    Route::get('/{businessId}/reviews', [ReviewController::class, 'index']);

    // Anonymous visitors can leave a lead (e.g. a contact-form callback
    // request); listing them still requires owning the business.
    Route::post('/{businessId}/leads', [LeadController::class, 'store'])->middleware('auth.optional');
    Route::get('/{businessId}/leads', [LeadController::class, 'index'])->middleware(['auth.jwt', 'privilege:MANAGE_LEADS']);

    Route::post('/{businessId}/bookings', [BookingController::class, 'store'])->middleware('auth.jwt');
    Route::get('/{businessId}/bookings', [BookingController::class, 'forBusiness'])->middleware(['auth.jwt', 'privilege:MANAGE_BOOKINGS']);

    // Storefront settings (site type, delivery fee, publish) and the
    // drag-and-drop brochure-website builder (starter page, template
    // preview, save-with-sanitization).
    // The digital visiting card: its design and whether it's live.
    Route::middleware(['auth.jwt', 'privilege:MANAGE_LISTINGS'])->group(function () {
        Route::get('/{id}/card', [CardController::class, 'show']);
        Route::put('/{id}/card', [CardController::class, 'update']);
        Route::post('/{id}/card/publish', [CardController::class, 'publish']);
        // The editor's unsaved image and actions, drawn with the business's details.
        Route::post('/{id}/card/preview', [CardController::class, 'preview']);
        // Image generation is slow and may be billed: kept to a few an hour.
        Route::post('/{id}/card/background', [CardController::class, 'generateBackground'])->middleware('throttle:12,60');
    });

    Route::middleware('auth.jwt')->group(function () {
        Route::get('/{id}/site', [SiteController::class, 'show']);
        Route::put('/{id}/site', [SiteController::class, 'save']);
        Route::get('/{id}/site/templates/{templateId}', [SiteController::class, 'previewTemplate']);
        // The website's own photo sets (hero slider, "Our Gallery").
        Route::put('/{id}/site/gallery/title', [SiteController::class, 'updateGalleryTitle']);
        Route::get('/{id}/site/about/style', [SiteController::class, 'aboutStyle']);
        Route::put('/{id}/site/about/style', [SiteController::class, 'updateAboutStyle']);
        Route::put('/{id}/site/{kind}/settings', [SiteController::class, 'updateSliderSettings'])->whereIn('kind', ['slider', 'gallery']);
        Route::get('/{id}/site/{kind}', [SiteController::class, 'images'])->whereIn('kind', ['slider', 'gallery']);
        Route::put('/{id}/site/{kind}', [SiteController::class, 'updateImages'])->whereIn('kind', ['slider', 'gallery']);
        Route::patch('/{id}/site/type', [SiteController::class, 'updateType']);
        Route::post('/{id}/site/publish', [SiteController::class, 'publish']);
    });

    // Owner-facing catalogue, orders, and customer report.
    Route::middleware('auth.jwt')->group(function () {
        Route::get('/{id}/products', [ProductController::class, 'index']);
        Route::get('/{id}/orders', [OrderController::class, 'index']);
        Route::get('/{id}/orders/{orderId}', [OrderController::class, 'show']);
        Route::get('/{id}/customers', [OrderController::class, 'customers']);

        Route::middleware('privilege:MANAGE_LISTINGS')->group(function () {
            Route::post('/{id}/products', [ProductController::class, 'store']);
            Route::patch('/{id}/products/{productId}', [ProductController::class, 'update']);
            Route::delete('/{id}/products/{productId}', [ProductController::class, 'destroy']);
            Route::patch('/{id}/orders/{orderId}/status', [OrderController::class, 'updateStatus']);
        });
    });

    // AI Google Review: what the AI's reviews mention, in which languages, and a sample.
    Route::middleware('auth.jwt')->group(function () {
        Route::get('/{id}/ai-review', [AiReviewController::class, 'show']);
        Route::get('/{id}/one-review', [\App\Http\Controllers\OneReviewController::class, 'show']);
        Route::put('/{id}/one-review', [\App\Http\Controllers\OneReviewController::class, 'update'])->middleware('privilege:MANAGE_LISTINGS');
        Route::get('/{id}/multi-qr', [\App\Http\Controllers\MultiQrController::class, 'show']);
        Route::put('/{id}/multi-qr', [\App\Http\Controllers\MultiQrController::class, 'assign'])->middleware('privilege:MANAGE_LISTINGS');
        Route::delete('/{id}/multi-qr/{link}', [\App\Http\Controllers\MultiQrController::class, 'unassign'])->middleware('privilege:MANAGE_LISTINGS');
        Route::put('/{id}/ai-review', [AiReviewController::class, 'update'])->middleware('privilege:MANAGE_LISTINGS');
        Route::post('/{id}/ai-review/sample', [AiReviewController::class, 'sample'])->middleware('throttle:30,60');
    });

    // Review links (Google/Instagram/Facebook/YouTube/website) + the QR
    // boards attached to this business.
    Route::middleware('auth.jwt')->group(function () {
        Route::get('/{id}/review-links', [ReviewLinkController::class, 'show']);
        Route::patch('/{id}/review-links', [ReviewLinkController::class, 'update'])->middleware('privilege:MANAGE_LISTINGS');
        // Google Places search is billed per call: a few an hour.
        Route::get('/{id}/review-links/google-places', [ReviewLinkController::class, 'searchPlaces'])->middleware(['privilege:MANAGE_LISTINGS', 'throttle:20,60']);
        Route::get('/{id}/qr-codes', [QrCodeController::class, 'businessQrCodes']);
        // SEO: what Google is shown, a checklist, and whether the pages are
        // in Google yet. The SEO text itself saves through PATCH /{id}.
        Route::get('/{id}/seo', [SeoController::class, 'forBusiness']);
        Route::patch('/{id}/qr-codes/{qrId}', [QrCodeController::class, 'setBoardChannel'])->middleware('privilege:MANAGE_LISTINGS');
    });
});

// Public: what a shopper on a published storefront can reach. Checkout is
// open to guests — most buyers will not have an account.
Route::prefix('sites')->group(function () {
    Route::get('/{slug}', [SiteController::class, 'published']);
    Route::get('/{slug}/products', [StorefrontController::class, 'publicProducts']);
    Route::post('/{slug}/orders', [StorefrontController::class, 'checkout'])->middleware('auth.optional');
});

Route::prefix('reviews')->middleware('auth.jwt')->group(function () {
    Route::post('/{reviewId}/reply', [ReviewController::class, 'reply']);
    Route::delete('/{reviewId}', [ReviewController::class, 'destroy']);
});

Route::prefix('leads')->middleware(['auth.jwt', 'privilege:MANAGE_LEADS'])->group(function () {
    Route::patch('/{leadId}/status', [LeadController::class, 'updateStatus']);
});

Route::prefix('bookings')->middleware('auth.jwt')->group(function () {
    Route::get('/mine', [BookingController::class, 'mine']);
    Route::patch('/{bookingId}/status', [BookingController::class, 'updateStatus'])->middleware('privilege:MANAGE_BOOKINGS');
});

Route::prefix('points')->middleware(['auth.jwt', 'role:DEALER,ADMIN'])->group(function () {
    Route::get('/mine', [PointsController::class, 'mine']);
    // The dealer's commission report: collected, commission, paid and due.
    Route::get('/commission', [\App\Http\Controllers\CommissionController::class, 'mine']);
    Route::get('/mine/transactions', [PointsController::class, 'mineTransactions']);
});

Route::prefix('search')->group(function () {
    Route::get('/cities', [SearchController::class, 'cities']);
    Route::get('/', [SearchController::class, 'index']);
});

Route::prefix('users')->middleware(['auth.jwt', 'role:DEALER,ADMIN'])->group(function () {
    Route::get('/created', [UserController::class, 'listCreated']);
    Route::patch('/{id}/password', [UserController::class, 'resetPassword']);
});

// Shop-facing QR board lookup/claim (the admin side is under /admin below).
Route::prefix('qr-codes')->group(function () {
    Route::get('/lookup/{code}', [QrCodeController::class, 'lookup']);
    Route::middleware(['auth.jwt', 'role:BUSINESS_OWNER,DEALER,ADMIN'])->group(function () {
        Route::get('/assignable-businesses', [QrCodeController::class, 'assignableBusinesses']);
        Route::post('/claim', [QrCodeController::class, 'claim']);
    });
    // A dealer's own boards: generate a batch, and list them.
    Route::middleware(['auth.jwt', 'role:DEALER', 'privilege:MANAGE_LISTINGS'])->group(function () {
        Route::get('/mine', [QrCodeController::class, 'index']);
        Route::post('/mine/batch', [QrCodeController::class, 'generateBatch']);
        Route::get('/mine/batches', [QrCodeController::class, 'batches']);
        Route::post('/mine/{id}/detach', [QrCodeController::class, 'detach']);
    });
});

// Public: the welcome popup posts here once the visitor consents.
Route::prefix('visitors')->group(function () {
    Route::post('/', [VisitorController::class, 'store']);
    Route::patch('/{id}/location', [VisitorController::class, 'updateLocation']);
});

// Public: every page load pings here (frontend's usePageViewTracking
// hook) — no visitor action needed. auth.optional so a logged-in view is
// attributed to that user without requiring one.
Route::post('/analytics/pageview', [AnalyticsController::class, 'pageview'])->middleware('auth.optional');

// Admin. Poster Studio is not part of this Laravel port yet — see
// backend-laravel/README.md.
Route::prefix('admin')->middleware(['auth.jwt', 'role:ADMIN'])->group(function () {
    Route::get('/stats', [AdminController::class, 'stats']);
    Route::get('/reports/business-creators', [AdminController::class, 'businessCreatorsReport']);

    Route::get('/users', [AdminController::class, 'listUsers']);
    Route::post('/users', [AdminController::class, 'createUser']);
    Route::patch('/users/{id}', [AdminController::class, 'updateUser']);
    Route::patch('/users/{id}/points', [AdminController::class, 'adjustPoints']);
    Route::get('/users/{id}/points/transactions', [AdminController::class, 'userTransactions']);
    // A dealer's commission report, and commission received from them.
    // Every dealer's commission, with totals and the latest payments.
    Route::get('/commission', [\App\Http\Controllers\CommissionController::class, 'adminIndex']);
    Route::get('/users/{id}/commission', [\App\Http\Controllers\CommissionController::class, 'forDealer']);
    Route::post('/users/{id}/commission-payments', [\App\Http\Controllers\CommissionController::class, 'storePayment']);
    Route::delete('/commission-payments/{id}', [\App\Http\Controllers\CommissionController::class, 'deletePayment']);

    Route::get('/businesses', [AdminController::class, 'listBusinesses']);
    Route::get('/businesses/pending', [AdminController::class, 'listPendingBusinesses']);
    Route::patch('/businesses/{id}', [AdminController::class, 'updateBusiness']);
    Route::post('/businesses/{id}/approve', [AdminController::class, 'approveBusiness']);
    Route::post('/businesses/{id}/reject', [AdminController::class, 'rejectBusiness']);
    Route::post('/businesses/{id}/suspend', [AdminController::class, 'suspendBusiness']);
    Route::post('/businesses/{id}/reassign', [AdminController::class, 'reassignBusiness']);

    Route::get('/visitors', [VisitorController::class, 'index']);

    Route::get('/analytics/online', [AnalyticsController::class, 'online']);
    Route::get('/analytics/pages', [AnalyticsController::class, 'pages']);

    Route::get('/qr-codes', [QrCodeController::class, 'index']);
    Route::post('/qr-codes/batch', [QrCodeController::class, 'generateBatch']);
    Route::get('/qr-codes/batches', [QrCodeController::class, 'batches']);
    Route::patch('/qr-codes/{id}', [QrCodeController::class, 'updateAdmin']);

    Route::get('/classifieds', [AdminController::class, 'listClassifieds']);
    Route::post('/classifieds/{id}/remove', [AdminController::class, 'removeClassified']);
    Route::delete('/classifieds/{id}', [AdminController::class, 'deleteClassified']);

    Route::get('/classifieds/reports', [ClassifiedReportController::class, 'index']);
    Route::patch('/classifieds/reports/{id}', [ClassifiedReportController::class, 'updateStatus']);

    Route::get('/classifieds/stats', [ClassifiedStatsController::class, 'overview']);
    // Which business pages are in Google, against the two-day target.
    // Feature pricing: points and duration per feature (FeaturePlans).
    Route::get('/feature-plans', [\App\Http\Controllers\FeaturePlanController::class, 'index']);
    Route::put('/feature-plans', [\App\Http\Controllers\FeaturePlanController::class, 'update']);
    // Pricing groups: each has its own feature pricing; dealers are put in one.
    Route::post('/pricing-groups', [\App\Http\Controllers\FeaturePlanController::class, 'createGroup']);
    Route::patch('/pricing-groups/{id}', [\App\Http\Controllers\FeaturePlanController::class, 'updateGroup']);
    Route::delete('/pricing-groups/{id}', [\App\Http\Controllers\FeaturePlanController::class, 'deleteGroup']);
    Route::get('/seo', [SeoController::class, 'adminIndex']);
    Route::post('/seo/run', [SeoController::class, 'adminRun'])->middleware('throttle:10,1');
    Route::post('/seo/pages/{id}/submit', [SeoController::class, 'adminSubmit']);
    Route::post('/seo/pages/{id}/check', [SeoController::class, 'adminCheck']);

    // Website templates: an admin's CSS overrides for one of the 7 designs,
    // applied on top of what every business using it already gets.
    Route::prefix('site-templates')->group(function () {
        Route::get('/{templateId}', [\App\Http\Controllers\SiteTemplateStyleController::class, 'show']);
        Route::put('/{templateId}', [\App\Http\Controllers\SiteTemplateStyleController::class, 'update']);
        Route::post('/{templateId}/preview', [\App\Http\Controllers\SiteTemplateStyleController::class, 'preview']);
    });

    // Gold-rate poster maker: today's rates and templates (a master PNG plus
    // where the business's logo and the rates go on it).
    Route::prefix('card-templates')->group(function () {
        Route::get('/', [CardTemplateController::class, 'index']);
        Route::get('/options', [CardTemplateController::class, 'options']);
        Route::post('/', [CardTemplateController::class, 'store']);
        Route::post('/preview', [CardTemplateController::class, 'preview']);
        Route::post('/background', [CardTemplateController::class, 'generateBackground'])->middleware('throttle:30,60');
        Route::get('/{id}', [CardTemplateController::class, 'show']);
        Route::patch('/{id}', [CardTemplateController::class, 'update']);
        Route::post('/{id}/duplicate', [CardTemplateController::class, 'duplicate']);
        Route::delete('/{id}', [CardTemplateController::class, 'destroy']);
    });

    Route::prefix('gold-rates')->group(function () {
        Route::get('/rates', [GoldRateController::class, 'rates']);
        Route::put('/rates', [GoldRateController::class, 'updateRates']);

        Route::get('/businesses/{id}/card', [GoldRateController::class, 'businessCard']);

        Route::get('/presets', [GoldRateController::class, 'presets']);
        Route::post('/presets', [GoldRateController::class, 'storePreset']);
        Route::delete('/presets/{id}', [GoldRateController::class, 'destroyPreset']);

        Route::get('/templates', [GoldRateController::class, 'templates']);
        Route::post('/templates', [GoldRateController::class, 'storeTemplate']);
        Route::get('/templates/{id}', [GoldRateController::class, 'showTemplate']);
        Route::patch('/templates/{id}', [GoldRateController::class, 'updateTemplate']);
        Route::post('/templates/{id}/image', [GoldRateController::class, 'replaceTemplateImage']);
        Route::post('/templates/{id}/duplicate', [GoldRateController::class, 'duplicateTemplate']);
        Route::delete('/templates/{id}', [GoldRateController::class, 'destroyTemplate']);
    });
});

// The public AI Google Review page (/review/<slug>): no sign-in. Writing a
// review calls the AI, so a visitor gets a handful a minute.
// The public One Review page counting a tapped link: no sign-in.
Route::post('/one-review/{slug}/tap', [\App\Http\Controllers\OneReviewController::class, 'tap'])->middleware('throttle:60,1');

Route::prefix('ai-review')->group(function () {
    Route::post('/{slug}/generate', [AiReviewController::class, 'generate'])->middleware('throttle:60,1');
    Route::post('/{slug}/copied', [AiReviewController::class, 'copied'])->middleware('throttle:20,1');
});
