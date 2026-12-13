<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\ReviewQrCode;
use App\Models\User;
use App\Support\MultiQr;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// Multi QR: one of the QR codes already generated in the system for each
// link the business has set up — assigned, changed or removed from its
// dashboard — each scan going to that link.
class MultiQrTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    private User $dealer;

    protected function setUp(): void
    {
        parent::setUp();
        $category = Category::create(['name' => 'Restaurants', 'slug' => 'restaurants']);
        $this->owner = $this->user('BUSINESS_OWNER');
        $this->dealer = $this->user('DEALER', ['privileges' => ['MANAGE_LISTINGS']]);
        $this->business = Business::create([
            'ownerId' => $this->owner->id, 'createdById' => $this->dealer->id, 'name' => 'Spice Garden', 'slug' => 'spice-garden', 'categoryId' => $category->id,
            'status' => 'PUBLISHED', 'phone' => '9876543210', 'addressLine1' => '1 Main St', 'city' => 'Kochi', 'state' => 'KL', 'postalCode' => '682001', 'latitude' => 9.9, 'longitude' => 76.2,
            'googlePlaceId' => 'ChIJ_test_place', 'instagramUsername' => 'spicegarden', 'facebookPageUrl' => 'spicegardenkochi',
        ]);
        foreach (['MK-100001', 'MK-100002', 'MK-100003'] as $code) {
            ReviewQrCode::create(['code' => $code, 'status' => 'UNASSIGNED', 'scanCount' => 0, 'createdById' => $this->dealer->id]);
        }
    }

    private function user(string $role, array $extra = []): User
    {
        return User::create([
            'email' => strtolower($role).'-'.uniqid().'@example.com', 'passwordHash' => Hash::make('Password123!'),
            'firstName' => 'T', 'lastName' => 'U', 'status' => 'ACTIVE', 'role' => $role, ...$extra,
        ]);
    }

    private function auth(User $user): array
    {
        $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password123!'])->json('data.accessToken');

        return ['Authorization' => "Bearer {$token}"];
    }

    private function assign(User $user, string $link, string $code)
    {
        return $this->putJson("/api/v1/businesses/{$this->business->id}/multi-qr", ['link' => $link, 'code' => $code], $this->auth($user));
    }

    public function test_an_existing_code_is_assigned_to_each_link_and_scans_go_there(): void
    {
        // Nothing is generated: every link starts without a code.
        $items = collect(MultiQr::items($this->business));
        $this->assertSame(['INSTAGRAM', 'FACEBOOK', 'SAVE', 'WHATSAPP', 'GOOGLE'], $items->pluck('key')->take(5)->all());
        $this->assertTrue($items->every(fn ($i) => $i['board'] === null));
        $this->assertSame(3, ReviewQrCode::count());

        // The dealer is offered their free codes.
        $this->getJson("/api/v1/businesses/{$this->business->id}/multi-qr", $this->auth($this->dealer))->assertOk()
            ->assertJsonPath('data.codes.free', ['MK-100001', 'MK-100002', 'MK-100003']);

        $this->assign($this->dealer, 'INSTAGRAM', 'mk 100001')->assertOk()
            ->assertJsonPath('data.items.0.board.code', 'MK-100001')
            ->assertJsonPath('data.codes.free', ['MK-100002', 'MK-100003']);
        $this->assign($this->owner, 'WHATSAPP', 'MK-100002')->assertOk();
        $this->assign($this->owner, 'SAVE', 'MK-100003')->assertOk();
        $board = ReviewQrCode::where('code', 'MK-100001')->first();
        $this->assertSame([$this->business->id, 'ASSIGNED', 'INSTAGRAM'], [$board->businessId, $board->status, $board->channel]);
        $this->assertStringEndsWith('/r/q/MK-100001', MultiQr::items($this->business->fresh())[0]['board']['url']);

        // Scans go through the board's usual address and are counted there.
        $this->get('/r/q/MK-100001')->assertRedirect('https://www.instagram.com/spicegarden/');
        $this->get('/r/q/MK-100002')->assertRedirectContains('https://wa.me/919876543210');
        $this->get('/r/q/MK-100003')->assertRedirectContains('/contact/spice-garden.vcf');
        $this->assertSame(1, $board->fresh()->scanCount);
        // Save Us hands the phone the business's contact.
        $vcf = $this->get('/contact/spice-garden.vcf')->assertOk()->assertHeader('Content-Type', 'text/vcard; charset=UTF-8');
        $this->assertStringContainsString('BEGIN:VCARD', $vcf->getContent());

        // A printed code follows the link when it changes.
        $this->business->update(['instagramUsername' => 'spicegarden.kochi']);
        $this->get('/r/q/MK-100001')->assertRedirect('https://www.instagram.com/spicegarden.kochi/');
    }

    public function test_a_links_code_can_be_changed_and_removed(): void
    {
        $this->assign($this->dealer, 'INSTAGRAM', 'MK-100001')->assertOk();
        // Changing the code: the old one stays with the business as a spare.
        $this->assign($this->dealer, 'INSTAGRAM', 'MK-100002')->assertOk()
            ->assertJsonPath('data.items.0.board.code', 'MK-100002')
            ->assertJsonPath('data.codes.spare', ['MK-100001']);
        $old = ReviewQrCode::where('code', 'MK-100001')->first();
        $this->assertSame([$this->business->id, null], [$old->businessId, $old->channel]);

        // A spare goes on another link.
        $this->assign($this->owner, 'FACEBOOK', 'MK-100001')->assertOk()->assertJsonPath('data.items.1.board.code', 'MK-100001');
        $this->get('/r/q/MK-100001')->assertRedirect('https://www.facebook.com/spicegardenkochi/reviews');

        // Removing: the link has no code; the code is a spare again.
        $this->deleteJson("/api/v1/businesses/{$this->business->id}/multi-qr/facebook", [], $this->auth($this->owner))->assertOk()
            ->assertJsonPath('data.items.1.board', null)
            ->assertJsonPath('data.codes.spare', ['MK-100001']);
    }

    public function test_codes_that_cannot_be_used_are_refused(): void
    {
        $other = Business::create([
            'ownerId' => $this->owner->id, 'name' => 'Other', 'slug' => 'other', 'categoryId' => $this->business->categoryId,
            'status' => 'PUBLISHED', 'phone' => '9876543211', 'addressLine1' => '1', 'city' => 'Kochi', 'state' => 'KL', 'postalCode' => '682001', 'latitude' => 9.9, 'longitude' => 76.2,
        ]);
        ReviewQrCode::create(['code' => 'MK-200001', 'status' => 'ASSIGNED', 'businessId' => $other->id, 'scanCount' => 0]);
        ReviewQrCode::create(['code' => 'MK-200002', 'status' => 'DISABLED', 'scanCount' => 0]);
        ReviewQrCode::create(['code' => 'MK-200003', 'status' => 'UNASSIGNED', 'scanCount' => 0, 'createdById' => $this->user('DEALER')->id]);

        $this->assign($this->owner, 'INSTAGRAM', 'MK-999999')->assertNotFound();
        $this->assign($this->owner, 'INSTAGRAM', 'MK-200001')->assertStatus(409);
        $this->assign($this->owner, 'INSTAGRAM', 'MK-200002')->assertStatus(400);
        // Another dealer's free codes are theirs to hand out.
        $this->assign($this->dealer, 'INSTAGRAM', 'MK-200003')->assertForbidden();
        // Only links the business has set up.
        $this->assign($this->owner, 'YOUTUBE', 'MK-100001')->assertStatus(400);

        // Without the feature: nothing.
        $this->business->update(['features' => ['WEBSITE']]);
        $this->assign($this->owner, 'INSTAGRAM', 'MK-100001')->assertForbidden();
    }

    public function test_the_dashboard_has_the_multi_qr_section(): void
    {
        $this->withoutVite();
        ReviewQrCode::where('code', 'MK-100001')->update(['businessId' => $this->business->id, 'status' => 'ASSIGNED', 'channel' => 'INSTAGRAM', 'scanCount' => 7]);
        $this->post('/login', ['email' => $this->owner->email, 'password' => 'Password123!']);
        $this->get("/dashboard/businesses/{$this->business->id}")->assertOk()->assertSee('Multi QR');
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('Multi QR'))->assertOk()
            ->assertSee('Follow us on Instagram')->assertSee('MK-100001')->assertSee('7 scans')
            ->assertSee('Change code')->assertSee('No QR code yet')->assertSee('Write NFC')->assertSee('Download all');

        // Without the feature the section isn't offered.
        $this->business->update(['features' => ['WEBSITE']]);
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('Multi QR'))->assertOk()->assertDontSee('Follow us on Instagram');
    }

    public function test_reviews_and_qr_offers_the_multi_qr_links_as_board_destinations(): void
    {
        $this->withoutVite();
        // Multi QR without a website or One Review: Reviews & QR stays on the menu.
        $this->business->update(['features' => ['VISITING_CARD', 'MULTI_QR'], 'whatsappNumber' => '9876543210']);
        ReviewQrCode::where('code', 'MK-100001')->update(['businessId' => $this->business->id, 'status' => 'ASSIGNED', 'channel' => 'WHATSAPP']);
        $this->post('/login', ['email' => $this->owner->email, 'password' => 'Password123!']);
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('Reviews & QR'))->assertOk()
            ->assertSee('Issued QR boards')->assertSee('MK-100001')
            ->assertSee('<option value="WHATSAPP" selected', false)
            ->assertSee('Save Us (contact)')->assertSee('Telegram — add link first')
            ->assertSee('section=Multi+QR', false);

        // A board can be pointed at one of those links from there too.
        $board = ReviewQrCode::where('code', 'MK-100001')->first();
        $this->patchJson("/api/v1/businesses/{$this->business->id}/qr-codes/{$board->id}", ['channel' => 'SAVE'], $this->auth($this->owner))->assertOk();
        $this->assertSame('SAVE', $board->fresh()->channel);
    }

    public function test_a_multi_qr_business_menu_has_only_its_qr_pages(): void
    {
        $multi = ['features' => ['MULTI_QR']];
        foreach (['Contact', 'Social Media', 'Multi QR', 'Reviews & QR', 'Your Plan'] as $section) {
            $this->assertTrue(\App\Support\BusinessFeatures::allowsSection($multi, $section), $section);
        }
        foreach (['Logo', 'Hours', 'Services', 'SEO', 'Slider', 'Website', 'One Review', 'Visiting Card'] as $section) {
            $this->assertFalse(\App\Support\BusinessFeatures::allowsSection($multi, $section), $section);
        }
        // Another feature keeps its own page, and the logo it uses.
        $withCard = ['features' => ['MULTI_QR', 'VISITING_CARD']];
        $this->assertTrue(\App\Support\BusinessFeatures::allowsSection($withCard, 'Visiting Card'));
        $this->assertTrue(\App\Support\BusinessFeatures::allowsSection($withCard, 'Logo'));
        $this->assertTrue(\App\Support\BusinessFeatures::allowsSection($withCard, 'Reviews & QR'));
        // With a website nothing changes.
        $withSite = ['features' => ['MULTI_QR', 'WEBSITE']];
        $this->assertTrue(\App\Support\BusinessFeatures::allowsSection($withSite, 'Hours'));
        $this->assertTrue(\App\Support\BusinessFeatures::allowsSection($withSite, 'Logo'));
    }

    public function test_a_dealer_detaches_a_code_from_its_shop(): void
    {
        $this->assign($this->dealer, 'INSTAGRAM', 'MK-100001')->assertOk();
        $board = ReviewQrCode::where('code', 'MK-100001')->first();
        $this->assertSame('ASSIGNED', $board->status);

        // Another dealer can't touch it.
        $other = $this->user('DEALER', ['privileges' => ['MANAGE_LISTINGS']]);
        $this->postJson("/api/v1/qr-codes/mine/{$board->id}/detach", [], $this->auth($other))->assertNotFound();

        $this->postJson("/api/v1/qr-codes/mine/{$board->id}/detach", [], $this->auth($this->dealer))->assertOk();
        $board->refresh();
        $this->assertSame(['UNASSIGNED', null, null], [$board->status, $board->businessId, $board->channel]);
        // Once free, detaching again is refused.
        $this->postJson("/api/v1/qr-codes/mine/{$board->id}/detach", [], $this->auth($this->dealer))->assertStatus(400);

        // The dealer's QR Boards tab offers Detach on an attached board.
        $this->assign($this->dealer, 'INSTAGRAM', 'MK-100002')->assertOk();
        $this->withoutVite();
        $this->post('/login', ['email' => $this->dealer->email, 'password' => 'Password123!']);
        $this->get('/dashboard?tab=qr')->assertOk()->assertSee('data-detach-board', false);
    }
}
