<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\ReviewQrCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ReviewQrTest extends TestCase
{
    use RefreshDatabase;

    private function user(array $overrides = []): User
    {
        return User::create([
            'email' => $overrides['email'] ?? 'user'.uniqid().'@example.com',
            'passwordHash' => Hash::make('Password123!'),
            'firstName' => 'Test', 'lastName' => 'User', 'status' => 'ACTIVE',
            ...$overrides,
        ]);
    }

    private function token(User $user): string
    {
        return $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password123!'])
            ->json('data.accessToken');
    }

    private function business(User $owner, array $overrides = []): Business
    {
        $category = Category::firstOrCreate(['slug' => 'restaurants'], ['name' => 'Restaurants']);

        return Business::create([
            'ownerId' => $owner->id, 'name' => 'Shop', 'slug' => 'shop-'.uniqid(), 'categoryId' => $category->id,
            'status' => 'PUBLISHED', 'phone' => '9998887777', 'addressLine1' => '1 Main St',
            'city' => 'Pune', 'state' => 'MH', 'postalCode' => '411001', 'latitude' => 18.5, 'longitude' => 73.8,
            ...$overrides,
        ]);
    }

    public function test_admin_generates_a_batch_of_unique_codes(): void
    {
        $admin = $this->user(['role' => 'ADMIN']);
        $token = $this->token($admin);

        $response = $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 5, 'batchLabel' => 'Diwali'], ['Authorization' => "Bearer {$token}"]);

        $response->assertStatus(201)->assertJsonPath('data.created', 5)->assertJsonPath('data.batchLabel', 'Diwali');
        $codes = $response->json('data.codes');
        $this->assertCount(5, array_unique($codes));
        foreach ($codes as $code) {
            $this->assertMatchesRegularExpression('/^MK-[A-Z0-9]{6}$/', $code);
        }
    }

    public function test_only_an_admin_can_generate_or_list_codes(): void
    {
        $token = $this->token($this->user(['role' => 'BUSINESS_OWNER']));

        $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 1], ['Authorization' => "Bearer {$token}"])->assertStatus(403);
        $this->getJson('/api/v1/admin/qr-codes', ['Authorization' => "Bearer {$token}"])->assertStatus(403);
    }

    public function test_owner_looks_up_and_claims_an_unassigned_code(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner, ['googlePlaceId' => 'abc123']);
        ReviewQrCode::create(['code' => 'MK-ABC123', 'status' => 'UNASSIGNED', 'scanCount' => 0]);

        $this->getJson('/api/v1/qr-codes/lookup/mk-abc123')
            ->assertStatus(200)->assertJsonPath('data.status', 'UNASSIGNED');

        $token = $this->token($owner);
        $claim = $this->postJson('/api/v1/qr-codes/claim', ['code' => 'MK-ABC123', 'businessId' => $business->id], ['Authorization' => "Bearer {$token}"]);
        $claim->assertStatus(200)
            ->assertJsonPath('data.status', 'ASSIGNED')
            ->assertJsonPath('data.effectiveChannel', 'GOOGLE');
    }

    public function test_a_disabled_code_cannot_be_claimed(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        ReviewQrCode::create(['code' => 'MK-DEAD01', 'status' => 'DISABLED', 'scanCount' => 0]);

        $token = $this->token($owner);
        $this->postJson('/api/v1/qr-codes/claim', ['code' => 'MK-DEAD01', 'businessId' => $business->id], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(400);
    }

    public function test_claiming_an_already_assigned_code_conflicts(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $other = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $otherBusiness = $this->business($other, ['slug' => 'other-shop']);
        ReviewQrCode::create(['code' => 'MK-TAKEN1', 'status' => 'ASSIGNED', 'businessId' => $business->id, 'assignedAt' => now(), 'scanCount' => 0]);

        $otherToken = $this->token($other);
        $this->postJson('/api/v1/qr-codes/claim', ['code' => 'MK-TAKEN1', 'businessId' => $otherBusiness->id], ['Authorization' => "Bearer {$otherToken}"])
            ->assertStatus(409);
    }

    public function test_a_dealer_can_claim_for_a_business_they_registered_but_not_others(): void
    {
        $dealer = $this->user(['role' => 'DEALER']);
        $stranger = $this->user(['role' => 'BUSINESS_OWNER']);
        $registered = $this->business($stranger, ['createdById' => $dealer->id, 'slug' => 'registered-shop']);
        $unrelated = $this->business($stranger, ['slug' => 'unrelated-shop']);
        ReviewQrCode::create(['code' => 'MK-DEAL01', 'status' => 'UNASSIGNED', 'scanCount' => 0]);
        ReviewQrCode::create(['code' => 'MK-DEAL02', 'status' => 'UNASSIGNED', 'scanCount' => 0]);

        $token = $this->token($dealer);
        $this->postJson('/api/v1/qr-codes/claim', ['code' => 'MK-DEAL01', 'businessId' => $registered->id], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(200);
        $this->postJson('/api/v1/qr-codes/claim', ['code' => 'MK-DEAL02', 'businessId' => $unrelated->id], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(403);
    }

    public function test_admin_detaches_a_board_back_to_the_pool(): void
    {
        $admin = $this->user(['role' => 'ADMIN']);
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $qr = ReviewQrCode::create(['code' => 'MK-DETACH', 'status' => 'ASSIGNED', 'businessId' => $business->id, 'assignedAt' => now(), 'scanCount' => 0]);

        $token = $this->token($admin);
        $this->patchJson("/api/v1/admin/qr-codes/{$qr->id}", ['businessId' => null], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(200)->assertJsonPath('data.status', 'UNASSIGNED');
    }

    public function test_deleting_a_business_releases_its_boards(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $qr = ReviewQrCode::create(['code' => 'MK-RELEAS', 'status' => 'ASSIGNED', 'businessId' => $business->id, 'assignedAt' => now(), 'scanCount' => 0]);

        $token = $this->token($owner);
        $this->deleteJson("/api/v1/businesses/{$business->id}", [], ['Authorization' => "Bearer {$token}"])->assertStatus(200);

        $qr->refresh();
        $this->assertSame('UNASSIGNED', $qr->status);
        $this->assertNull($qr->businessId);
    }

    public function test_owner_manages_review_links_and_the_preferred_channel_must_be_configured(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        $this->patchJson("/api/v1/businesses/{$business->id}/review-links", ['preferredReviewChannel' => 'INSTAGRAM'], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(400);

        $this->patchJson("/api/v1/businesses/{$business->id}/review-links", [
            'instagramUsername' => 'myshop', 'preferredReviewChannel' => 'INSTAGRAM',
        ], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(200)
            ->assertJsonPath('data.resolved.INSTAGRAM', 'https://www.instagram.com/myshop/')
            ->assertJsonPath('data.preferredReviewChannel', 'INSTAGRAM');
    }

    public function test_instagram_takes_a_username_or_any_profile_link(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $auth = ['Authorization' => 'Bearer '.$this->token($owner)];
        $url = "/api/v1/businesses/{$business->id}/review-links";

        foreach ([
            'furnitech1', '@furnitech1', 'instagram.com/furnitech1', 'www.instagram.com/furnitech1/',
            'https://www.instagram.com/furnitech1?knvt=Y20yZjhnNDhoaXhr',
            'https://instagram.com/furnitech1/?igsh=MWx0ZnB3Z3lnZ3B4',
            'https://m.instagram.com/furnitech1/reels/',
        ] as $typed) {
            $this->patchJson($url, ['instagramUsername' => $typed], $auth)->assertOk()
                ->assertJsonPath('data.instagramUsername', 'furnitech1')
                ->assertJsonPath('data.resolved.INSTAGRAM', 'https://www.instagram.com/furnitech1/');
        }

        // A post link has no username in it.
        $this->patchJson($url, ['instagramUsername' => 'https://www.instagram.com/p/C8abc/'], $auth)->assertStatus(400);
        // Clearing it.
        $this->patchJson($url, ['instagramUsername' => ''], $auth)->assertOk()->assertJsonPath('data.instagramUsername', null);
        // A full link saved before this still makes the right link.
        $business->update(['instagramUsername' => 'https://www.instagram.com/furnitech1?knvt=Y20yZjhnNDhoaXhr']);
        $this->assertSame('https://www.instagram.com/furnitech1/', \App\Support\ReviewChannels::instagram($business->fresh()));
    }

    public function test_scanning_an_assigned_board_redirects_to_its_channel(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner, ['instagramUsername' => 'myshop']);
        ReviewQrCode::create(['code' => 'MK-SCAN01', 'status' => 'ASSIGNED', 'businessId' => $business->id, 'channel' => 'INSTAGRAM', 'assignedAt' => now(), 'scanCount' => 0]);

        $response = $this->get('/r/q/mk-scan01');
        $response->assertRedirect('https://www.instagram.com/myshop/');

        $this->assertDatabaseHas('review_scans', ['businessId' => $business->id, 'channel' => 'INSTAGRAM']);
        $this->assertSame(1, ReviewQrCode::where('code', 'MK-SCAN01')->first()->scanCount);
    }

    public function test_scanning_an_unclaimed_board_sends_the_shop_to_the_claim_screen(): void
    {
        ReviewQrCode::create(['code' => 'MK-UNCLM1', 'status' => 'UNASSIGNED', 'scanCount' => 0]);

        $this->get('/r/q/MK-UNCLM1')->assertRedirect(config('frontend.origin').'/qr/MK-UNCLM1');
    }

    public function test_scanning_an_unknown_code_redirects_with_the_unknown_flag(): void
    {
        $this->get('/r/q/MK-NOPE01')->assertRedirect(config('frontend.origin').'/qr/MK-NOPE01?unknown=1');
    }

    public function test_new_boards_are_numbered_in_order(): void
    {
        $token = $this->token($this->user(['role' => 'ADMIN']));
        $auth = ['Authorization' => "Bearer {$token}"];
        // An older board with a letter code doesn't get in the way.
        ReviewQrCode::create(['code' => 'MK-ABC123', 'status' => 'UNASSIGNED', 'scanCount' => 0]);

        $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 3], $auth)->assertStatus(201)
            ->assertJsonPath('data.codes', ['MK-100001', 'MK-100002', 'MK-100003']);
        // The next batch carries on.
        $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 2], $auth)->assertStatus(201)
            ->assertJsonPath('data.codes', ['MK-100004', 'MK-100005']);

        // Typed by hand, the number is enough.
        $this->getJson('/api/v1/qr-codes/lookup/mk 100004')->assertStatus(200)->assertJsonPath('data.code', 'MK-100004');
    }

    public function test_the_admin_downloads_boards_as_qr_images_in_a_zip(): void
    {
        $admin = $this->user(['role' => 'ADMIN']);
        $token = $this->token($admin);
        $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 2], ['Authorization' => "Bearer {$token}"])->assertStatus(201);

        $this->post('/login', ['email' => $admin->email, 'password' => 'Password123!']);
        $response = $this->get('/admin/qr-codes.zip?codes=MK-100001,mk-100002,MK-999999')->assertOk()
            ->assertHeader('Content-Type', 'application/zip');
        $this->assertStringContainsString('qr-boards-MK-100001-to-MK-100002.zip', $response->headers->get('Content-Disposition'));
        $zip = new \ZipArchive;
        $zip->open($response->getFile()->getPathname());
        $this->assertSame(2, $zip->numFiles);
        $this->assertSame(['MK-100001.png', 'MK-100002.png'], [$zip->getNameIndex(0), $zip->getNameIndex(1)]);
        // A real PNG of the board's scan address.
        $this->assertStringStartsWith("\x89PNG", $zip->getFromName('MK-100001.png'));
        $zip->close();

        // Only admins.
        $this->post('/logout');
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $this->post('/login', ['email' => $owner->email, 'password' => 'Password123!']);
        $this->get('/admin/qr-codes.zip?codes=MK-100001')->assertRedirect();
    }

    public function test_a_dealer_generates_boards_and_lists_only_their_own(): void
    {
        $admin = $this->user(['role' => 'ADMIN']);
        $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 2], ['Authorization' => 'Bearer '.$this->token($admin)])->assertStatus(201);
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS']]);
        $auth = ['Authorization' => 'Bearer '.$this->token($dealer)];

        // Numbered after the admin's boards.
        $made = $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 3, 'batchLabel' => 'Kochi'], $auth)->assertStatus(201);
        $this->assertSame(['MK-100003', 'MK-100004', 'MK-100005'], $made->json('data.codes'));
        $this->assertSame($dealer->id, ReviewQrCode::where('code', 'MK-100003')->value('createdById'));
        // Up to 100 at a time.
        $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 101], $auth)->assertStatus(400);

        $list = $this->getJson('/api/v1/qr-codes/mine', $auth)->assertOk();
        $this->assertEqualsCanonicalizing(['MK-100003', 'MK-100004', 'MK-100005'], collect($list->json('data'))->pluck('code')->all());
        $this->assertSame(['unassigned' => 3, 'assigned' => 0], $list->json('summary'));
        // Not the admin's list, and not for shop owners.
        $this->getJson('/api/v1/admin/qr-codes', $auth)->assertForbidden();
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $this->getJson('/api/v1/qr-codes/mine', ['Authorization' => 'Bearer '.$this->token($owner)])->assertForbidden();

        // The dashboard tab, and the ZIP / share link with only their own boards.
        $this->post('/login', ['email' => $dealer->email, 'password' => 'Password123!']);
        $this->get('/dashboard?tab=qr')->assertOk()->assertSee('QR Boards')->assertSee('MK-100004')->assertDontSee('MK-100001')
            ->assertSee('Generate boards');
        $zip = $this->get('/qr-codes.zip?codes=MK-100001,MK-100003')->assertOk();
        $this->assertStringContainsString('MK-100003-qr.zip', $zip->headers->get('Content-Disposition'));
        $this->get('/qr-codes.zip?codes=MK-100001')->assertNotFound();
        $this->assertStringContainsString('c=100003-100005&', $this->getJson('/qr-codes/share-link?codes=MK-100001,MK-100003,MK-100004,MK-100005')->json('url'));
    }

    public function test_a_dealer_finds_each_generated_batch_with_its_share_link(): void
    {
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS']]);
        $auth = ['Authorization' => 'Bearer '.$this->token($dealer)];
        $first = $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 3, 'batchLabel' => 'Kochi'], $auth)->assertStatus(201);
        $this->assertStringStartsWith('https://mydomainbook.com/qr-share?c=100001-100003&s=', $first->json('data.shareUrl'));
        $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 2], $auth)->assertStatus(201);
        // Another dealer's batch isn't theirs.
        $other = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS']]);
        $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 1], ['Authorization' => 'Bearer '.$this->token($other)])->assertStatus(201);

        $batches = $this->getJson('/api/v1/qr-codes/mine/batches', $auth)->assertOk()->json('data');
        $this->assertCount(2, $batches);
        $byFirst = collect($batches)->keyBy('first');
        $this->assertSame(['MK-100004', 'MK-100005'], $byFirst['MK-100004']['codes']);
        $kochi = $byFirst['MK-100001'];
        $this->assertSame([3, 'MK-100003', 'Kochi', 0], [$kochi['count'], $kochi['last'], $kochi['batchLabel'], $kochi['assigned']]);
        $this->assertSame($first->json('data.shareUrl'), $kochi['shareUrl']);

        // The link opens that batch, no login needed.
        $path = substr($kochi['shareUrl'], strpos($kochi['shareUrl'], '/qr-share'));
        $this->get($path)->assertOk()->assertSee('3 QR boards')->assertSee('MK-100002')->assertDontSee('MK-100004');

        // The QR Boards tab lists both batches with their links.
        $this->post('/login', ['email' => $dealer->email, 'password' => 'Password123!']);
        $this->get('/dashboard?tab=qr')->assertOk()->assertSee('Generated batches')
            ->assertSee('MK-100001 – MK-100003')->assertSee('MK-100004 – MK-100005')
            ->assertSee(e($kochi['shareUrl']), false)->assertDontSee('MK-100006');

        // Every earlier batch too, a page at a time (10 a page on the tab).
        for ($i = 0; $i < 10; $i++) {
            $this->travel(1)->minutes();
            $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 1], $auth)->assertStatus(201);
        }
        $page = $this->getJson('/api/v1/qr-codes/mine/batches?page=2&pageSize=10', $auth)->assertOk();
        $this->assertSame(['page' => 2, 'pageSize' => 10, 'total' => 12, 'totalPages' => 2], $page->json('meta'));
        $this->assertCount(2, $page->json('data'));
        $this->get('/dashboard?tab=qr')->assertOk()->assertSee('bpage=2#batches', false)->assertDontSee('MK-100001 – MK-100003');
        $this->get('/dashboard?tab=qr&bpage=2')->assertOk()->assertSee('MK-100001 – MK-100003')->assertSee('MK-100004 – MK-100005')
            ->assertSee('data-share-batch', false)->assertDontSee('(dealer)');
        $this->post('/logout');

        // The admin's QR Boards lists every batch, with who made it.
        $admin = $this->user(['role' => 'ADMIN']);
        $adminAuth = ['Authorization' => 'Bearer '.$this->token($admin)];
        $all = $this->getJson('/api/v1/admin/qr-codes/batches?pageSize=50', $adminAuth)->assertOk();
        $this->assertSame(13, $all->json('meta.total'));
        $this->assertSame(trim("{$dealer->firstName} {$dealer->lastName}").' (dealer)', collect($all->json('data'))->firstWhere('first', 'MK-100001')['madeBy']);
        $this->getJson('/api/v1/admin/qr-codes/batches', $auth)->assertForbidden();
        $this->post('/login', ['email' => $admin->email, 'password' => 'Password123!']);
        $this->get('/admin?tab=QR+Boards')->assertOk()->assertSee('Generated batches')->assertSee('By '.e(trim("{$dealer->firstName} {$dealer->lastName}")).' (dealer)', false)
            ->assertSee('data-share-batch', false);
    }

    public function test_a_dealer_has_an_nfc_tags_tab_to_read_and_write_tags(): void
    {
        $dealer = $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS']]);
        $auth = ['Authorization' => 'Bearer '.$this->token($dealer)];
        $this->postJson('/api/v1/qr-codes/mine/batch', ['count' => 2], $auth)->assertStatus(201);
        ReviewQrCode::where('code', 'MK-100002')->update(['status' => 'DISABLED']);

        $this->post('/login', ['email' => $dealer->email, 'password' => 'Password123!']);
        $this->get('/dashboard?tab=nfc')->assertOk()->assertSee('NFC Tags')
            ->assertSee('Read NFC tag')->assertSee('Write a QR board to a tag')->assertSee('Write a link to a tag')
            ->assertSee('<option value="MK-100001">', false)->assertDontSee('<option value="MK-100002">', false);
        // Each board in QR Boards has an NFC button.
        $this->get('/dashboard?tab=qr')->assertOk()->assertSee('data-board-nfc="MK-100001"', false);
        // Writing a board checks its number and uses the board's own link.
        $this->getJson('/api/v1/qr-codes/lookup/MK-100001')->assertOk()->assertJsonPath('data.url', 'https://mydomainbook.com/r/q/MK-100001');
        $this->post('/logout');

        // Not a shop owner's tab.
        $owner = $this->user(['role' => 'BUSINESS_OWNER', 'privileges' => ['MANAGE_LISTINGS']]);
        $this->post('/login', ['email' => $owner->email, 'password' => 'Password123!']);
        $this->get('/dashboard?tab=nfc')->assertOk()->assertDontSee('Read NFC tag');
    }

    public function test_the_admin_shares_boards_as_one_link_where_each_qr_downloads(): void
    {
        $admin = $this->user(['role' => 'ADMIN']);
        $token = $this->token($admin);
        $this->postJson('/api/v1/admin/qr-codes/batch', ['count' => 3], ['Authorization' => "Bearer {$token}"])->assertStatus(201);
        ReviewQrCode::create(['code' => 'MK-7F3K2A', 'status' => 'UNASSIGNED', 'scanCount' => 0]);

        $this->post('/login', ['email' => $admin->email, 'password' => 'Password123!']);
        $url = $this->getJson('/admin/qr-codes/share-link?codes=MK-100001,MK-100002,MK-100003,MK-7F3K2A')->assertOk()->json('url');
        // Short: the numbered boards as a range.
        $this->assertStringStartsWith('https://mydomainbook.com/qr-share?c=100001-100003_7F3K2A&s=', $url);
        $this->post('/logout');

        // Anyone with the link — no login.
        $path = substr($url, strpos($url, '/qr-share'));
        $query = substr($path, strpos($path, '?') + 1);
        $page = $this->get($path)->assertOk()
            ->assertSee('4 QR boards')->assertSee('MK-100002')->assertSee('MK-7F3K2A')
            ->assertSee('Share on WhatsApp')->assertSee('https://wa.me/?text=', false);
        $page->assertSee("/qr-share/MK-100003.png?".e($query)."&amp;download=1", false);

        $png = $this->get("/qr-share/MK-100003.png?{$query}&download=1")->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->assertStringStartsWith("\x89PNG", $png->getContent());
        $this->assertStringContainsString('MK-100003-qr.png', $png->headers->get('Content-Disposition'));
        // The board's number is written in the white border under the QR,
        // with no extra space: the image stays square.
        [$w, $h] = getimagesizefromstring($png->getContent());
        $this->assertSame($w, $h);
        $img = imagecreatefromstring($png->getContent());
        $dark = 0;
        for ($x = 0; $x < $w; $x += 2) {
            $dark += (imagecolorat($img, $x, (int) ($h - $w * 2 / 37)) & 0xFF) < 128 ? 1 : 0;
        }
        $this->assertGreaterThan(10, $dark);
        $zip = $this->get("/qr-share.zip?{$query}")->assertOk();
        $this->assertStringContainsString('qr-boards-MK-100001-to-MK-7F3K2A.zip', $zip->headers->get('Content-Disposition'));

        // An edited link, or a board outside it, shows nothing.
        $this->get(str_replace('100003', '100009', $path))->assertNotFound();
        $this->get("/qr-share/MK-100004.png?{$query}")->assertNotFound();
        $this->get('/qr-share?c=100001-100003')->assertNotFound();
    }

    public function test_a_board_can_open_the_ai_review_or_one_review_page(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner, ['slug' => 'spice-shop', 'features' => ['AI_REVIEW', 'ONE_REVIEW']]);
        $origin = config('frontend.origin');
        $ai = ReviewQrCode::create(['code' => 'MK-100001', 'status' => 'ASSIGNED', 'businessId' => $business->id, 'channel' => 'AI_REVIEW', 'scanCount' => 0]);
        ReviewQrCode::create(['code' => 'MK-100002', 'status' => 'ASSIGNED', 'businessId' => $business->id, 'channel' => 'ONE_REVIEW', 'scanCount' => 0]);
        // Not attached yet: it waits (the claim screen).
        ReviewQrCode::create(['code' => 'MK-100003', 'status' => 'UNASSIGNED', 'scanCount' => 0]);

        $this->get('/r/q/MK-100001')->assertRedirect("{$origin}/review/spice-shop");
        $this->get('/r/q/MK-100002')->assertRedirect("{$origin}/one/spice-shop");
        $this->get('/r/q/MK-100003')->assertRedirect("{$origin}/qr/MK-100003");
        $this->assertSame(1, $ai->fresh()->scanCount);

        // Without the feature, the board falls back to what the shop has.
        $business->update(['features' => ['VISITING_CARD']]);
        $this->get('/r/q/MK-100001')->assertRedirect('https://www.google.com/maps/dir/?api=1&destination=18.5,73.8');
    }
}
