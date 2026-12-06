<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// One Review: one QR code opens a page with every review and social link
// the business has set up; taps on each link are counted for the owner.
class OneReviewTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private string $ownerEmail;

    protected function setUp(): void
    {
        parent::setUp();
        $category = Category::create(['name' => 'Restaurants', 'slug' => 'restaurants']);
        $owner = User::create([
            'email' => 'owner-'.uniqid().'@example.com', 'passwordHash' => Hash::make('Password123!'),
            'firstName' => 'O', 'lastName' => 'W', 'status' => 'ACTIVE', 'role' => 'BUSINESS_OWNER',
        ]);
        $this->ownerEmail = $owner->email;
        $this->business = Business::create([
            'ownerId' => $owner->id, 'name' => 'Spice Garden', 'slug' => 'spice-garden', 'categoryId' => $category->id,
            'status' => 'PUBLISHED', 'phone' => '98765 43210', 'addressLine1' => '1 Main St', 'city' => 'Kochi', 'state' => 'KL', 'postalCode' => '682001', 'latitude' => 9.9, 'longitude' => 76.2,
            'googlePlaceId' => 'ChIJ_test_place', 'instagramUsername' => 'spicegarden',
        ]);
    }

    public function test_the_public_page_shows_only_the_links_that_are_set_up(): void
    {
        $html = $this->get('/one/spice-garden')->assertOk()
            ->assertSee('Spice Garden')
            ->assertSee('Review Us on Google')
            ->assertSee('search.google.com/local/writereview?placeid=ChIJ_test_place', false)
            ->assertSee('https://www.instagram.com/spicegarden/', false)
            // The business's own contacts too: Save Us (its contact file) and WhatsApp.
            ->assertSee('Save Us')->assertSee('/one/spice-garden.vcf', false)->assertSee('https://wa.me/', false)
            // Links not set up don't show.
            ->assertDontSee('youtube.com', false)->assertDontSee('tiktok.com', false)
            ->getContent();
        // In the order asked for: Instagram, Facebook, Save Us, WhatsApp, Google review, …, Location.
        preg_match_all('~data-link="([A-Z_]+)"~', $html, $m);
        $order = array_values(array_intersect(\App\Support\OneReview::TILE_ORDER, $m[1]));
        $this->assertSame($order, array_values(array_filter($m[1], fn ($k) => in_array($k, \App\Support\OneReview::TILE_ORDER, true))));
        $this->assertSame('INSTAGRAM', $m[1][0]);
        $this->assertLessThan(array_search('WHATSAPP', $m[1]), array_search('SAVE', $m[1]));
        // Save Us gives the business's contact to save on the phone.
        $vcf = $this->get('/one/spice-garden.vcf')->assertOk()->assertHeader('Content-Type', 'text/vcard; charset=UTF-8');
        $this->assertStringContainsString('BEGIN:VCARD', $vcf->getContent());
        $this->assertStringContainsString('Spice Garden', $vcf->getContent());
        $this->get('/one/no-such-shop.vcf')->assertNotFound();
        // Taps on a contact count too.
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'SAVE'])->assertOk();
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'NOPE'])->assertStatus(400);
        $this->assertSame(1, $this->business->fresh()->oneReviewViews);
    }

    public function test_every_social_network_entered_in_reviews_and_qr_shows_on_the_page(): void
    {
        $token = $this->postJson('/api/v1/auth/login', ['email' => $this->ownerEmail, 'password' => 'Password123!'])->json('data.accessToken');
        $this->patchJson("/api/v1/businesses/{$this->business->id}/review-links", [
            'facebookPageUrl' => 'spicegardenkochi', 'youtubeUrl' => '@spicegarden',
            'socialTiktok' => '@spice.garden', 'socialX' => 'spicegarden', 'socialLinkedin' => 'https://www.linkedin.com/company/spice-garden',
            'socialSnapchat' => 'spicesnap', 'socialThreads' => '@spicegarden', 'socialPinterest' => 'spicegarden', 'socialTelegram' => 'spicegarden',
        ], ['Authorization' => "Bearer {$token}"])->assertOk()->assertJsonPath('data.socialTiktok', 'spice.garden');

        $this->get('/one/spice-garden')->assertOk()
            ->assertSee('https://www.facebook.com/spicegardenkochi/reviews', false)
            ->assertSee('https://www.youtube.com/@spicegarden', false)
            ->assertSee('https://www.tiktok.com/@spice.garden', false)
            ->assertSee('https://x.com/spicegarden', false)
            ->assertSee('https://www.linkedin.com/company/spice-garden', false)
            ->assertSee('https://www.snapchat.com/add/spicesnap', false)
            ->assertSee('https://www.threads.net/@spicegarden', false)
            ->assertSee('https://www.pinterest.com/spicegarden', false)
            ->assertSee('https://t.me/spicegarden', false);

        // Clearing a field removes it.
        $this->patchJson("/api/v1/businesses/{$this->business->id}/review-links", ['socialTiktok' => ''], ['Authorization' => "Bearer {$token}"])->assertOk();
        $this->get('/one/spice-garden')->assertDontSee('tiktok.com', false)->assertSee('https://x.com/spicegarden', false);
    }

    public function test_social_links_copied_from_the_apps_are_tidied(): void
    {
        $token = $this->postJson('/api/v1/auth/login', ['email' => $this->ownerEmail, 'password' => 'Password123!'])->json('data.accessToken');
        $auth = ['Authorization' => "Bearer {$token}"];
        $this->patchJson("/api/v1/businesses/{$this->business->id}/review-links", [
            'facebookPageUrl' => 'https://www.facebook.com/furnitech1?mibextid=ZbWKwL',
            'youtubeUrl' => 'https://youtube.com/@furnitech1?si=abc123',
            'socialTiktok' => 'https://www.tiktok.com/@furnitech1?_t=8abc&_r=1',
            'socialX' => 'https://x.com/furnitech1?s=21&t=abc',
            'socialLinkedin' => 'https://www.linkedin.com/in/john-doe?utm_source=share&utm_medium=android_app',
            'socialSnapchat' => 'https://www.snapchat.com/add/furnitech1?share_id=abc&locale=en-IN',
            'socialThreads' => 'https://www.threads.net/@furnitech1?igshid=abc',
            'socialTelegram' => 't.me/furnitech1',
        ], $auth)->assertOk()
            ->assertJsonPath('data.facebookPageUrl', 'furnitech1')
            ->assertJsonPath('data.youtubeUrl', '@furnitech1')
            ->assertJsonPath('data.socialTiktok', 'furnitech1')
            ->assertJsonPath('data.socialX', 'furnitech1')
            ->assertJsonPath('data.socialLinkedin', 'https://www.linkedin.com/in/john-doe')
            ->assertJsonPath('data.socialSnapchat', 'furnitech1');

        $this->get('/one/spice-garden')->assertOk()
            ->assertSee('https://www.facebook.com/furnitech1/reviews', false)
            ->assertSee('https://www.youtube.com/@furnitech1', false)
            ->assertSee('https://www.tiktok.com/@furnitech1', false)
            ->assertSee('https://t.me/furnitech1', false)
            ->assertDontSee('mibextid', false)->assertDontSee('_t=8abc', false);

        $this->patchJson("/api/v1/businesses/{$this->business->id}/review-links", ['socialX' => 'not a username!'], $auth)->assertStatus(400);
    }

    public function test_save_us_opens_the_contact_instead_of_downloading(): void
    {
        $this->get('/one/spice-garden.vcf')->assertOk()
            ->assertHeader('Content-Type', 'text/vcard; charset=UTF-8')
            ->assertHeader('Content-Disposition', 'inline; filename="spice-garden.vcf"');
    }

    public function test_the_owner_picks_one_of_ten_styles(): void
    {
        $this->assertCount(11, \App\Support\OneReview::STYLES);
        $this->get('/one/spice-garden')->assertSee('class="t-cream"', false);

        $token = $this->postJson('/api/v1/auth/login', ['email' => $this->ownerEmail, 'password' => 'Password123!'])->json('data.accessToken');
        $auth = ['Authorization' => "Bearer {$token}"];
        $this->getJson("/api/v1/businesses/{$this->business->id}/one-review", $auth)->assertOk()
            ->assertJsonPath('data.style', 'cream')->assertJsonCount(11, 'data.styles');
        $this->putJson("/api/v1/businesses/{$this->business->id}/one-review", ['style' => 'gold'], $auth)->assertOk()->assertJsonPath('data.style', 'gold');
        $this->putJson("/api/v1/businesses/{$this->business->id}/one-review", ['style' => 'nope'], $auth)->assertStatus(400);

        $this->get('/one/spice-garden')->assertSee('class="t-gold"', false);
        // The dashboard's Preview shows another style without saving it or counting a visit.
        $views = $this->business->fresh()->oneReviewViews;
        $this->get('/one/spice-garden?style=neon')->assertSee('class="t-neon"', false);
        $this->get('/one/spice-garden?style=bogus')->assertSee('class="t-gold"', false);
        $this->assertSame('gold', $this->business->fresh()->oneReviewStyle);
        $this->assertSame($views + 1, $this->business->fresh()->oneReviewViews);
    }

    public function test_taps_are_counted_per_link(): void
    {
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'GOOGLE'])->assertOk();
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'GOOGLE'])->assertOk();
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'INSTAGRAM'])->assertOk();
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'NOPE'])->assertStatus(400);

        $this->assertSame(['GOOGLE' => 2, 'INSTAGRAM' => 1], $this->business->fresh()->oneReviewTaps);
    }

    public function test_the_page_needs_the_feature_and_a_published_listing(): void
    {
        $this->business->update(['features' => ['WEBSITE']]);
        $this->get('/one/spice-garden')->assertNotFound();
        $this->postJson('/api/v1/one-review/spice-garden/tap', ['link' => 'GOOGLE'])->assertNotFound();

        $this->business->update(['features' => ['ONE_REVIEW'], 'status' => 'DRAFT']);
        $this->get('/one/spice-garden')->assertNotFound();
    }

    public function test_the_dashboard_has_the_one_review_section(): void
    {
        $this->withoutVite();
        $this->post('/login', ['email' => $this->ownerEmail, 'password' => 'Password123!']);
        $this->get("/dashboard/businesses/{$this->business->id}")->assertOk()->assertSee('One Review');
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('One Review'))->assertOk()
            ->assertSee('Your One Review page')->assertSee('/one/spice-garden')
            ->assertSee('Not set up yet')->assertSee('TikTok');

        // Without the feature the section isn't offered.
        $this->business->update(['features' => ['WEBSITE']]);
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('One Review'))->assertOk()
            ->assertDontSee('Your One Review page');
    }
}
