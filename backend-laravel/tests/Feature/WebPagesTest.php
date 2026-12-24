<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessSite;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Support\VisitorLocation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// The Blade pages: every page, tab and section renders for the people who
// may see it, and keeps out the people who may not.
class WebPagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function user(array $overrides = []): User
    {
        return User::create([
            'email' => 'user'.uniqid().'@example.com',
            'passwordHash' => Hash::make('Password123!'),
            'firstName' => 'Test', 'lastName' => 'User', 'status' => 'ACTIVE', 'role' => 'CUSTOMER',
            ...$overrides,
        ]);
    }

    private function signIn(User $user): void
    {
        $this->post('/login', ['email' => $user->email, 'password' => 'Password123!'])
            ->assertRedirect(match ($user->role) {
                'ADMIN' => '/admin',
                'DEALER', 'BUSINESS_OWNER' => '/dashboard',
                default => '/',
            });
    }

    private function business(User $owner, array $overrides = []): Business
    {
        $category = Category::firstOrCreate(['slug' => 'restaurants'], ['name' => 'Restaurants']);

        return Business::create([
            'ownerId' => $owner->id, 'name' => "Alice's Diner", 'slug' => 'diner-'.uniqid(), 'categoryId' => $category->id,
            'status' => 'PUBLISHED', 'phone' => '+91 98765 43210', 'addressLine1' => '1 Main St',
            'city' => 'Pune', 'state' => 'MH', 'postalCode' => '411001', 'latitude' => 18.5, 'longitude' => 73.8,
            ...$overrides,
        ]);
    }

    public function test_public_pages_render(): void
    {
        $business = $this->business($this->user(['role' => 'BUSINESS_OWNER']));

        $this->get('/')->assertOk()->assertSee('Top rated businesses')->assertSee("Alice's Diner");
        $this->get('/search?q=Diner&sort=rating')->assertOk()->assertSee('data-enquiry', false);
        // The unrated listing drops out under a rating filter, and the filter shows as a removable chip.
        $this->get('/search?q=Diner&minRating=3')->assertOk()->assertDontSee('data-enquiry', false)->assertSee('3★ &amp; above', false);
        $this->get('/search?category=restaurants')->assertOk()->assertSee('Popular Restaurants');
        $this->get('/search?category=nope')->assertOk()->assertSee('No businesses found');
        $this->get('/b2b')->assertRedirect('/search?businessType=B2B');
        $this->get("/business/{$business->slug}")->assertOk()->assertSee('Reviews &amp; Ratings', false);
        $this->get("/business/{$business->slug}?review=1")->assertOk()->assertSee('Sign in to leave your review');
        $this->get('/business/does-not-exist')->assertNotFound();
        $this->get('/qr/mk-abc123')->assertOk()->assertSee('"code":"MK-ABC123"', false);
        $this->get('/login')->assertOk();
        $this->get('/register')->assertOk();
    }

    public function test_search_narrows_to_the_location_cookie(): void
    {
        $this->business($this->user(['role' => 'BUSINESS_OWNER']));

        $this->withUnencryptedCookie(VisitorLocation::COOKIE, json_encode(['city' => 'Mumbai', 'geo' => null]))
            ->get('/search')->assertOk()->assertSee('in Mumbai')->assertSee('Only listings in Mumbai are being shown.');
        // (A "near me" point uses MySQL's distance maths, which the SQLite
        // test database can't run, so only the city form is exercised here.)
    }

    public function test_published_sites_render_and_unpublished_ones_say_so(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $website = $this->business($owner);
        $shop = $this->business($owner);
        // A website is live whenever its listing is, so only a draft listing has none.
        $hidden = $this->business($owner, ['status' => 'DRAFT']);

        BusinessSite::create(['businessId' => $website->id, 'siteType' => 'WEBSITE', 'html' => '<h1>Hello there</h1>', 'css' => 'h1{color:red}', 'isPublished' => true]);
        BusinessSite::create(['businessId' => $shop->id, 'siteType' => 'ECOMMERCE', 'templateId' => 'modern', 'isPublished' => true, 'deliveryFeeCents' => 4000]);
        Product::create(['businessId' => $shop->id, 'name' => 'Masala Dosa', 'slug' => 'masala-dosa', 'priceCents' => 12000]);

        // Each site is on its own subdomain, and links back to Markkito proper.
        $this->get("https://{$website->slug}.mydomainbook.test/")->assertOk()->assertSee('<h1>Hello there</h1>', false)
            ->assertSee('on Markkito')->assertSee(config('app.url')."/business/{$website->slug}", false);
        $this->get("https://{$shop->slug}.mydomainbook.test/")->assertOk()->assertSee('Delivery ₹40')->assertSee('Masala Dosa');
        $this->get("https://{$hidden->slug}.mydomainbook.test/")->assertNotFound()->assertSee('Website not available');
        // The /site/<slug> address keeps working too, naming the subdomain as canonical.
        $this->get("/site/{$website->slug}")->assertOk()->assertSee('<h1>Hello there</h1>', false)
            ->assertSee("<link rel=\"canonical\" href=\"https://{$website->slug}.mydomainbook.test/\"", false);
        // Reserved names are never a business website.
        $this->get('https://www.mydomainbook.test/')->assertOk()->assertSee('Top rated businesses');
    }

    public function test_login_register_logout_and_session_token(): void
    {
        $user = $this->user();

        $this->post('/login', ['email' => $user->email, 'password' => 'wrong'])->assertSessionHasErrors('email');
        $this->getJson('/session/token')->assertUnauthorized();

        $this->post('/login', ['email' => $user->email, 'password' => 'Password123!', 'next' => '//evil.test'])->assertRedirect('/');
        // A same-site next wins over the usual landing page.
        $this->post('/logout');
        $this->post('/login', ['email' => $user->email, 'password' => 'Password123!', 'next' => '/search?q=x'])->assertRedirect('/search?q=x');
        $token = $this->getJson('/session/token')->assertOk()->json('accessToken');
        $this->getJson('/api/v1/auth/me', ['Authorization' => "Bearer {$token}"])->assertOk()->assertJsonPath('data.id', $user->id);

        $this->post('/logout')->assertRedirect('/');
        $this->getJson('/session/token')->assertUnauthorized();

        $this->post('/register', ['firstName' => 'New', 'lastName' => 'Owner', 'email' => 'new@example.com', 'password' => 'Password123!', 'role' => 'BUSINESS_OWNER'])
            ->assertRedirect('/dashboard');
        $this->assertSame('BUSINESS_OWNER', User::where('email', 'new@example.com')->value('role'));
        $this->get('/dashboard')->assertOk();
    }

    public function test_a_suspended_account_cannot_sign_in(): void
    {
        $user = $this->user(['status' => 'SUSPENDED']);

        $this->post('/login', ['email' => $user->email, 'password' => 'Password123!'])->assertSessionHasErrors('email');
    }

    public function test_dashboards_keep_out_the_wrong_people(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
        $this->get('/admin')->assertRedirect('/login');

        $this->signIn($this->user(['role' => 'CUSTOMER']));
        $this->get('/dashboard')->assertRedirect('/');
        $this->get('/admin')->assertRedirect('/');
    }

    public function test_manage_page_offers_sharing_the_listing(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $this->signIn($owner);

        $business->update(['status' => 'PUBLISHED']);

        // A live listing's website is shareable straight away — no separate
        // website publish step — at its subdomain when one is configured.
        config(['sites.domain' => 'markkito.test', 'sites.scheme' => 'https']);
        $this->get("/dashboard/businesses/{$business->id}")->assertOk()
            ->assertSee('data-share-business', false)
            ->assertSee(e(json_encode("https://{$business->slug}.markkito.test")), false)
            ->assertSee(e(json_encode(\App\Support\Seo\SeoTracker::listingUrl($business->slug))), false)
            // A direct "View page" button sits in the header on every page;
            // the listing link stays inside the Share pop-up only.
            ->assertSee('href="https://'.$business->slug.'.markkito.test"', false)->assertSee('View page')
            ->assertDontSee('View public page');
    }

    public function test_add_business_has_its_own_page(): void
    {
        $this->signIn($this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS'], 'points' => 3]));

        $this->get('/dashboard')->assertOk()
            ->assertSee('href="/dashboard/businesses/new"', false)
            ->assertDontSee('data-create-business', false);
        $this->get('/dashboard/businesses/new')->assertOk()
            ->assertSee('Add a business')
            ->assertSee('data-create-business', false)
            ->assertSee('Create a login for the business team');
    }

    public function test_owner_dashboard_and_every_manage_section_render(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        // A second listing, so a bare /dashboard here shows the list, not
        // the single-business shortcut (covered in its own test below).
        $this->business($owner, ['name' => 'Second Shop']);
        $other = $this->business($this->user(['role' => 'BUSINESS_OWNER']));
        $this->signIn($owner);

        $this->get('/dashboard')->assertOk()->assertSee('My business')->assertSee('Add business')->assertSee("/dashboard/businesses/{$business->id}", false);
        // Search narrows the listings; the totals still cover all of them.
        $this->get('/dashboard?search=Diner')->assertOk()->assertSee("/dashboard/businesses/{$business->id}", false);
        $this->get('/dashboard?search=nothing-like-it')->assertOk()->assertSee('No listings match')
            ->assertDontSee("/dashboard/businesses/{$business->id}", false);
        // A work screen: no big site footer, no visitor popup.
        $this->get('/dashboard')->assertDontSee('Some of our services that will prove useful to you')->assertDontSee('id="welcome-modal"', false);
        $this->get('/dashboard?tab=leads')->assertOk()->assertSee('No leads yet.');
        $this->get('/dashboard?tab=bookings')->assertOk()->assertSee('No bookings yet.');

        // Reviews & QR is covered separately (FeaturePlansTest): a full
        // website business — this one — doesn't get it on its menu.
        foreach (['Contact', 'Logo', 'Slider', 'Services', 'Our Gallery', 'Social Media', 'Hours', 'Website', 'SEO', 'Products', 'Orders', 'Customers'] as $section) {
            $this->get("/dashboard/businesses/{$business->id}?section=".urlencode($section))
                ->assertOk()->assertDontSee('Could not', false);
        }

        // With no section picked, the page is a menu of them all.
        $this->get("/dashboard/businesses/{$business->id}")->assertOk()
            ->assertSee('?section=Our+Gallery', false)->assertSee('Banner photos that slide on your website');

        $this->get("/dashboard/businesses/{$other->id}")->assertForbidden();
        $this->get('/dashboard/businesses/no-such-id')->assertNotFound();
    }

    public function test_a_business_owner_with_one_listing_goes_straight_to_manage(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $this->signIn($owner);

        // A bare visit has nothing to choose from — straight into Manage.
        $this->get('/dashboard')->assertRedirect("/dashboard/businesses/{$business->id}");
        // Anything deliberate (a chosen tab, a search) still shows the list.
        $this->get('/dashboard?tab=businesses')->assertOk()->assertSee('My business');
        $this->get('/dashboard?search=Diner')->assertOk()->assertSee('My business');

        // A second listing: nothing to shortcut to any more.
        $this->business($owner, ['name' => 'Second Shop']);
        $this->get('/dashboard')->assertOk()->assertSee('My business');

        // A dealer always sees the list, even owning just one business.
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS'], 'points' => 3]);
        $this->business($dealer);
        $this->signIn($dealer);
        $this->get('/dashboard')->assertOk()->assertSee('Dealer dashboard');
    }

    public function test_the_manage_page_shows_only_the_features_a_business_has(): void
    {
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS'], 'points' => 4]);
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner, ['createdById' => $dealer->id, 'features' => ['GOLD_RATE']]);
        $template = \App\Models\GoldRateTemplate::create([
            'name' => 'Diwali Rates', 'imagePath' => 'gold-rates/x.png', 'imageWidth' => 1080, 'imageHeight' => 1080,
            'businessId' => $business->id, 'layout' => [],
        ]);

        // The owner: only the gold-rate section of the three features, and no features panel.
        $this->signIn($owner);
        $menu = $this->get("/dashboard/businesses/{$business->id}")->assertOk();
        $menu->assertSee('?section=Gold+Rate', false)->assertDontSee('?section=Visiting+Card', false)
            ->assertDontSee('?section=Website', false)->assertDontSee('?section=Our+Gallery', false)
            ->assertSee('?section=Contact', false)->assertDontSee('data-features-panel', false);
        $this->get("/dashboard/businesses/{$business->id}?section=Gold+Rate")->assertOk()
            ->assertSee('Diwali Rates')->assertSee("/dashboard/businesses/{$business->id}/gold-rates/{$template->id}/thumb", false);
        // A section of a feature it doesn't have falls back to the menu.
        $this->get("/dashboard/businesses/{$business->id}?section=Website")->assertOk()->assertDontSee('data-site-builder', false);
        $this->post('/logout');

        // The dealer who set it up gets the features panel, with its points.
        $this->signIn($dealer);
        $this->get("/dashboard/businesses/{$business->id}")->assertOk()->assertSee('data-features-panel', false)->assertSee('Features for this business');
        $this->get('/dashboard/businesses/new')->assertOk()->assertSee('data-features-picker', false)->assertSee('Priced per feature');

        // Without the feature, the poster images are off limits.
        $business->update(['features' => []]);
        $this->get("/dashboard/businesses/{$business->id}/gold-rates/{$template->id}/image")->assertNotFound();
        $this->get("/dashboard/businesses/{$business->id}?section=Gold+Rate")->assertOk()->assertDontSee('Diwali Rates');
    }

    public function test_the_gold_rate_page_offers_the_poster_makers_and_status_videos(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner, ['features' => ['GOLD_RATE'], 'phone' => '9876543210']);
        \App\Models\GoldRate::create(['purity' => '22K', 'rate' => 7160]);

        $this->signIn($owner);
        $page = $this->get("/dashboard/businesses/{$business->id}?section=Gold+Rate")->assertOk();
        foreach (['N1 Poster Maker', 'N2 Poster Maker', 'Silver Poster (N3)', 'Design 1', 'Design 4', 'Normal Design',
            'Simple Poster Maker', 'Daily Status Video', 'Daily Rate', 'Voice Over', 'Pick Colors, Fonts &amp; Instant HD Download'] as $option) {
            $page->assertSee($option, false);
        }
        foreach (['data-open-maker="n1"', 'data-open-maker="n3"', 'data-open-maker="simple"', 'data-open-whatsapp="normal"', 'data-open-video="voice"', 'data-rate="silver"'] as $hook) {
            $page->assertSee($hook, false);
        }

        // The page data carries the business's own details for the posters,
        // and the rates.
        preg_match('#<script type="application/json" id="gold-posters-data">(.*?)</script>#s', $page->getContent(), $m);
        $data = json_decode(html_entity_decode($m[1] ?? ''), true);
        $this->assertSame($business->name, $data['business']['name']);
        $this->assertSame('9876543210', $data['business']['vars']['phone']);
        $this->assertEquals(7160, $data['rates']['22K']);
    }

    public function test_dealer_dashboard_follows_privileges(): void
    {
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LEADS'], 'points' => 3]);
        $this->signIn($dealer);

        // No MANAGE_LISTINGS: the listings tab and the manager are off limits.
        $this->get('/dashboard')->assertOk()->assertSee('Dealer dashboard')->assertSee('1 per feature')->assertDontSee('Add business');
        // Leads and Bookings are a shop's own: dealers don't get those tabs.
        $this->get('/dashboard?tab=leads')->assertOk()->assertDontSee('No leads yet.')->assertDontSee('?tab=leads', false);
        $this->get('/dashboard/businesses/anything')->assertRedirect('/dashboard');

        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS', 'MANAGE_LEADS', 'MANAGE_BOOKINGS'], 'points' => 3]);
        $this->signIn($dealer);
        $this->get('/dashboard')->assertOk()->assertDontSee('?tab=leads', false)->assertDontSee('?tab=bookings', false)
            ->assertSee('?tab=qr', false);
        $this->get('/dashboard?tab=bookings')->assertOk()->assertDontSee('No bookings yet.');
    }

    public function test_dealer_business_logins_have_their_own_searchable_paged_tab(): void
    {
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS'], 'points' => 3]);
        $ravi = $this->user(['role' => 'BUSINESS_OWNER', 'createdById' => $dealer->id, 'firstName' => 'Ravi', 'lastName' => 'Kumar', 'phone' => '9876500001']);
        $this->business($ravi, ['name' => 'Kumar Sweets']);
        $ravi->forceFill(['createdAt' => now()->subDay()])->save();
        // 21 more, so the list runs to a second page of 20.
        foreach (range(1, 21) as $i) {
            $this->user(['role' => 'BUSINESS_OWNER', 'createdById' => $dealer->id, 'firstName' => "Owner{$i}", 'lastName' => 'Test']);
        }
        $this->user(['role' => 'BUSINESS_OWNER', 'firstName' => 'Someone', 'lastName' => 'Else']); // another dealer's
        $this->signIn($dealer);

        // No longer squeezed under the listings.
        $this->get('/dashboard')->assertOk()->assertSee('/dashboard?tab=logins', false)->assertDontSee('Accounts you created for business teams');

        $this->get('/dashboard?tab=logins')->assertOk()
            ->assertSee('Business logins')->assertSee('Reset password')
            ->assertSee('?tab=logins&amp;page=2', false)
            ->assertDontSee('Someone Else');
        $this->get('/dashboard?tab=logins&page=2')->assertOk()->assertSee('Ravi Kumar'); // oldest last

        foreach (['Ravi Kumar', '98765000', 'Kumar Sweets'] as $term) {
            $this->get('/dashboard?tab=logins&search='.urlencode($term))->assertOk()
                ->assertSee('Ravi Kumar')->assertDontSee('Owner1 Test');
        }
        $this->get('/dashboard?tab=logins&search=nobody-here')->assertOk()->assertSee('No logins match');

        // Business owners don't have the tab. (Ravi owns one business, which
        // would otherwise send a bare /dashboard straight into Manage.)
        $this->signIn($ravi);
        $this->get('/dashboard?tab=businesses')->assertOk()->assertDontSee('tab=logins', false);
        $this->get('/dashboard?tab=logins')->assertOk()->assertDontSee('Reset password');
    }

    public function test_listings_show_as_many_per_page_as_chosen(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        foreach (range(1, 7) as $i) {
            $this->business($owner, ['name' => "Shop {$i}"]);
        }
        $this->signIn($owner);

        $this->get('/dashboard')->assertOk()->assertSee('Showing 1–7 of 7')->assertDontSee('page=2', false);
        $this->get('/dashboard?perPage=5')->assertOk()
            ->assertSee('Showing 1–5 of 7')
            ->assertSee('<option value="5" selected>', false)
            // The pager and the search keep the choice.
            ->assertSee('perPage=5&amp;page=2', false)
            ->assertSee('name="perPage" value="5"', false);
        $this->get('/dashboard?perPage=5&page=2')->assertOk()->assertSee('Showing 6–7 of 7');
        // Anything off the menu falls back to 20.
        $this->get('/dashboard?perPage=1000')->assertOk()->assertSee('<option value="20" selected>', false);
    }

    public function test_admin_console_tabs_render(): void
    {
        $admin = $this->user(['role' => 'ADMIN']);
        $this->business($this->user(['role' => 'DEALER']), ['status' => 'PENDING_APPROVAL']);
        $this->signIn($admin);

        foreach (['Overview', 'Users', 'Businesses', 'Approvals', 'QR Boards', 'Visitors', 'Analytics', 'SEO', 'Reports'] as $tab) {
            $this->get('/admin?tab='.urlencode($tab))->assertOk()->assertDontSee('Could not load', false);
        }
        $this->get('/admin?tab=Users&role=DEALER&search=Test')->assertOk();
        $this->get('/admin/online')->assertOk()->assertHeader('X-Online-Count');
    }
}
