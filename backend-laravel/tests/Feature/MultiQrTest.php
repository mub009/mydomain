<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Category;
use App\Models\User;
use App\Support\MultiQr;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// Multi QR: a QR code of its own for each link the business has set up,
// each sending the customer to that link and counting the scan.
class MultiQrTest extends TestCase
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
            'status' => 'PUBLISHED', 'phone' => '9876543210', 'addressLine1' => '1 Main St', 'city' => 'Kochi', 'state' => 'KL', 'postalCode' => '682001', 'latitude' => 9.9, 'longitude' => 76.2,
            'googlePlaceId' => 'ChIJ_test_place', 'instagramUsername' => 'spicegarden', 'facebookPageUrl' => 'spicegardenkochi',
        ]);
    }

    public function test_each_link_has_its_own_code_in_the_one_qr_order(): void
    {
        $items = collect(MultiQr::items($this->business));
        $this->assertSame(['INSTAGRAM', 'FACEBOOK', 'SAVE', 'WHATSAPP', 'GOOGLE'], $items->pluck('key')->take(5)->all());
        $instagram = $items->firstWhere('key', 'INSTAGRAM');
        $this->assertStringEndsWith('/m/spice-garden/instagram', $instagram['url']);
        $this->assertSame('Follow us on Instagram', $instagram['headline']);
        $this->assertStringContainsString('<svg', $instagram['icon']);
        $this->assertNotEmpty($instagram['colors']);
        // Links not set up get no code.
        $this->assertNull($items->firstWhere('key', 'YOUTUBE'));
    }

    public function test_a_scan_counts_and_sends_the_customer_to_the_link(): void
    {
        $this->get('/m/spice-garden/instagram')->assertRedirect('https://www.instagram.com/spicegarden/');
        $this->get('/m/spice-garden/instagram')->assertRedirect('https://www.instagram.com/spicegarden/');
        $this->get('/m/spice-garden/google')->assertRedirect('https://search.google.com/local/writereview?placeid=ChIJ_test_place');
        $this->get('/m/spice-garden/whatsapp')->assertRedirectContains('https://wa.me/');
        // Save Us hands over the contact itself.
        $vcf = $this->get('/m/spice-garden/save')->assertOk()->assertHeader('Content-Type', 'text/vcard; charset=UTF-8');
        $this->assertStringContainsString('BEGIN:VCARD', $vcf->getContent());

        $this->assertSame(['INSTAGRAM' => 2, 'GOOGLE' => 1, 'WHATSAPP' => 1, 'SAVE' => 1], $this->business->fresh()->multiQrScans);

        // A printed code follows the link when it changes.
        $this->business->update(['instagramUsername' => 'spicegarden.kochi']);
        $this->get('/m/spice-garden/instagram')->assertRedirect('https://www.instagram.com/spicegarden.kochi/');

        // Unknown links, links not set up and unknown businesses go nowhere.
        $this->get('/m/spice-garden/youtube')->assertNotFound();
        $this->get('/m/spice-garden/nope')->assertNotFound();
        $this->get('/m/no-such-shop/instagram')->assertNotFound();
    }

    public function test_codes_work_only_with_the_feature_on_a_published_listing(): void
    {
        $this->business->update(['features' => ['WEBSITE']]);
        $this->get('/m/spice-garden/instagram')->assertNotFound();
        $this->business->update(['features' => ['MULTI_QR'], 'status' => 'DRAFT']);
        $this->get('/m/spice-garden/instagram')->assertNotFound();
        $this->business->update(['status' => 'PUBLISHED']);
        $this->get('/m/spice-garden/instagram')->assertRedirect();
    }

    public function test_the_dashboard_has_the_multi_qr_section(): void
    {
        $this->withoutVite();
        $this->business->update(['multiQrScans' => ['INSTAGRAM' => 7]]);
        $this->post('/login', ['email' => $this->ownerEmail, 'password' => 'Password123!']);
        $this->get("/dashboard/businesses/{$this->business->id}")->assertOk()->assertSee('Multi QR');
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('Multi QR'))->assertOk()
            ->assertSee('Follow us on Instagram')->assertSee('Review us on Google')->assertSee('Save our contact')
            ->assertSee('7 scans')->assertSee('Download all')
            ->assertSee('m\\/spice-garden\\/instagram', false);

        $token = $this->postJson('/api/v1/auth/login', ['email' => $this->ownerEmail, 'password' => 'Password123!'])->json('data.accessToken');
        $this->getJson("/api/v1/businesses/{$this->business->id}/multi-qr", ['Authorization' => "Bearer {$token}"])->assertOk()
            ->assertJsonPath('data.live', true)->assertJsonPath('data.items.0.key', 'INSTAGRAM');

        // Without the feature the section isn't offered.
        $this->business->update(['features' => ['WEBSITE']]);
        $this->get("/dashboard/businesses/{$this->business->id}?section=".urlencode('Multi QR'))->assertOk()->assertDontSee('Follow us on Instagram');
        $this->getJson("/api/v1/businesses/{$this->business->id}/multi-qr", ['Authorization' => "Bearer {$token}"])->assertForbidden();
    }
}
