<?php

namespace App\Http\Controllers\Web;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Controllers\SiteController;
use App\Http\Controllers\StorefrontController;
use App\Models\Business;
use App\Support\BusinessAccess;
use App\Support\InternalApi;
use App\Support\WebAuth;

// A business's own published website, rendered standalone — no Markkito
// header, footer or page container — so its full-width hero, map and
// sticky nav behave the way they do on a normal site.
class SitePageController extends Controller
{
    public const STOREFRONT_PAGE_SIZE = 12;

    public function __invoke(string $slug)
    {
        try {
            $site = InternalApi::call([SiteController::class, 'published'], [], ['slug' => $slug])['data'];
        } catch (ApiException $e) {
            return response()->view('pages.site-unavailable', ['slug' => $slug, 'message' => $e->getMessage()], 404);
        }

        if ($site['siteType'] === 'ECOMMERCE') {
            // Storefronts are rendered by the app rather than served as
            // authored markup — published builder pages have their scripts
            // stripped, so a cart could not run there.
            $products = InternalApi::tryCall([StorefrontController::class, 'publicProducts'], ['page' => 1, 'pageSize' => self::STOREFRONT_PAGE_SIZE], ['slug' => $slug]);

            return view('pages.storefront', [
                'site' => $site,
                'products' => $products['data'] ?? [],
                'total' => $products['meta']['total'] ?? 0,
            ]);
        }

        // Whoever can manage this business (its owner, an admin) sees a slim
        // bar on top of the website, back to its dashboard; visitors don't.
        $user = WebAuth::user();
        $business = $user ? Business::find($site['business']['id']) : null;
        $manager = $business && BusinessAccess::canManage(['role' => $user->role, 'sub' => $user->id], $business) ? $user : null;

        // A Login link in the website's header, for the shop's owner.
        $site['html'] = \App\Support\SiteBuilder\SiteLogin::inject((string) $site['html']);

        $response = response()->view('pages.site', ['site' => $site, 'manager' => $manager]);

        // The owner's copy carries their bar: never keep it in a shared cache.
        return $user ? $response->header('Cache-Control', 'private, no-store') : $response;
    }
}
