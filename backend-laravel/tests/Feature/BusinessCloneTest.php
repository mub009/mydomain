<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessHours;
use App\Models\BusinessPhoto;
use App\Models\BusinessSite;
use App\Models\Category;
use App\Models\Product;
use App\Models\Review;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// Dealers can make a draft copy of a listing they manage.
class BusinessCloneTest extends TestCase
{
    use RefreshDatabase;

    private function user(array $overrides = []): User
    {
        return User::create([
            'email' => 'user'.uniqid().'@example.com',
            'passwordHash' => Hash::make('Password123!'),
            'firstName' => 'Test', 'lastName' => 'User', 'status' => 'ACTIVE',
            ...$overrides,
        ]);
    }

    private function auth(User $user): array
    {
        $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password123!'])->json('data.accessToken');

        return ['Authorization' => "Bearer {$token}"];
    }

    private function business(User $creator, array $overrides = []): Business
    {
        $category = Category::firstOrCreate(['slug' => 'restaurants'], ['name' => 'Restaurants']);

        return Business::create([
            'ownerId' => $creator->id, 'createdById' => $creator->id, 'name' => 'Spice Route', 'slug' => 'spice-'.uniqid(),
            'categoryId' => $category->id, 'status' => 'PUBLISHED', 'isVerified' => true, 'phone' => '+91 98765 43210',
            'addressLine1' => '1 Main St', 'city' => 'Pune', 'state' => 'MH', 'postalCode' => '411001',
            'latitude' => 18.5, 'longitude' => 73.8, 'googleReviewUrl' => 'https://g.page/r/original',
            'avgRating' => 4.5, 'reviewCount' => 3, 'viewCount' => 99,
            ...$overrides,
        ]);
    }

    private const LOGIN = ['owner' => ['firstName' => 'Asha', 'lastName' => 'M', 'username' => 'branch2@shop.test', 'password' => 'Secret123!']];

    private function dealer(int $points = 6): User
    {
        return $this->user(['role' => 'DEALER', 'privileges' => ['MANAGE_LISTINGS'], 'points' => $points]);
    }

    public function test_a_dealer_clones_a_listing_into_a_draft_copy(): void
    {
        $dealer = $this->dealer();
        $source = $this->business($dealer);
        BusinessPhoto::create(['businessId' => $source->id, 'url' => 'https://cdn.example.com/p.jpg', 'sortOrder' => 0]);
        BusinessHours::create(['businessId' => $source->id, 'dayOfWeek' => 1, 'openTime' => '09:00', 'closeTime' => '18:00', 'isClosed' => false]);
        Service::create(['businessId' => $source->id, 'name' => 'Catering', 'priceCents' => 50000]);
        Product::create(['businessId' => $source->id, 'name' => 'Dosa', 'slug' => 'dosa', 'priceCents' => 12000]);
        BusinessSite::create(['businessId' => $source->id, 'templateId' => 'showcase', 'html' => '<h1>Hi</h1>', 'isPublished' => true,
            'sliderImages' => ['https://cdn.example.com/s.jpg'], 'galleryImages' => ['https://cdn.example.com/g.jpg']]);
        Review::create(['businessId' => $source->id, 'userId' => $dealer->id, 'rating' => 5, 'comment' => 'Great']);

        // The copy's own login is required.
        $this->postJson("/api/v1/businesses/{$source->id}/clone", [], $this->auth($dealer))->assertStatus(400);

        $copy = $this->postJson("/api/v1/businesses/{$source->id}/clone", self::LOGIN, $this->auth($dealer))
            ->assertCreated()
            ->assertJsonPath('data.name', 'Spice Route (Copy)')
            ->assertJsonPath('data.status', 'DRAFT')
            ->assertJsonPath('data.ownerAccount.username', 'branch2@shop.test')
            ->assertJsonPath('data.ownerAccount.created', true)
            ->json('data');

        $this->assertNotSame($source->slug, $copy['slug']);
        $clone = Business::find($copy['id']);
        // Assigned to the new login, which can sign in; the dealer still manages it.
        $account = User::where('email', 'branch2@shop.test')->first();
        $this->assertSame('BUSINESS_OWNER', $account->role);
        $this->assertSame($dealer->id, $account->createdById);
        $this->assertSame($account->id, $clone->ownerId);
        $this->assertSame($dealer->id, $clone->createdById);
        $this->postJson('/api/v1/auth/login', ['email' => 'branch2@shop.test', 'password' => 'Secret123!'])->assertOk();
        $this->assertNull($clone->googleReviewUrl);
        $this->assertSame(0, (int) $clone->reviewCount);
        $this->assertSame(1, BusinessPhoto::where('businessId', $clone->id)->count());
        $this->assertSame(1, BusinessHours::where('businessId', $clone->id)->count());
        $this->assertSame('Catering', Service::where('businessId', $clone->id)->value('name'));
        $this->assertSame('dosa', Product::where('businessId', $clone->id)->value('slug'));
        $this->assertSame(0, Review::where('businessId', $clone->id)->count());

        $site = BusinessSite::where('businessId', $clone->id)->first();
        $this->assertSame('showcase', $site->templateId);
        $this->assertFalse($site->isPublished);
        $this->assertSame(['https://cdn.example.com/g.jpg'], $site->galleryImages);

        // The copy gets the original's features (here all four), a point each.
        $this->assertSame(['WEBSITE', 'VISITING_CARD', 'GOLD_RATE', 'AI_REVIEW', 'ONE_REVIEW', 'MULTI_QR'], $clone->features);
        $this->assertSame(0, $dealer->fresh()->points);
        // The original is untouched.
        $this->assertSame('PUBLISHED', $source->fresh()->status);
        $this->assertSame(1, BusinessPhoto::where('businessId', $source->id)->count());

        // The dealer publishes the draft straight away, as with a new listing.
        $this->postJson("/api/v1/businesses/{$clone->id}/submit", [], $this->auth($dealer))->assertOk();
        $this->assertSame('PUBLISHED', $clone->fresh()->status);
    }

    public function test_the_copy_takes_the_name_the_dealer_enters(): void
    {
        $dealer = $this->dealer();
        $source = $this->business($dealer);

        $copy = $this->postJson("/api/v1/businesses/{$source->id}/clone", [...self::LOGIN, 'name' => '  Spice Route Kochi  '], $this->auth($dealer))
            ->assertCreated()
            ->assertJsonPath('data.name', 'Spice Route Kochi')
            ->json('data');
        $this->assertStringStartsWith('spice-route-kochi', $copy['slug']);

        $this->postJson("/api/v1/businesses/{$source->id}/clone", [...self::LOGIN, 'name' => str_repeat('x', 151)], $this->auth($dealer))->assertStatus(400);
    }

    public function test_only_dealers_can_clone(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $admin = $this->user(['role' => 'ADMIN']);
        $source = $this->business($owner);

        $this->postJson("/api/v1/businesses/{$source->id}/clone", self::LOGIN, $this->auth($owner))->assertForbidden();
        $this->postJson("/api/v1/businesses/{$source->id}/clone", self::LOGIN, $this->auth($admin))->assertForbidden();
        $this->assertSame(1, Business::count());
    }

    public function test_a_dealer_can_only_clone_listings_they_manage_and_needs_a_point(): void
    {
        $dealer = $this->dealer();
        $someoneElses = $this->business($this->user(['role' => 'BUSINESS_OWNER']));
        $this->postJson("/api/v1/businesses/{$someoneElses->id}/clone", self::LOGIN, $this->auth($dealer))->assertForbidden();

        $broke = $this->dealer(0);
        $own = $this->business($broke);
        $this->postJson("/api/v1/businesses/{$own->id}/clone", self::LOGIN, $this->auth($broke))->assertForbidden();
        $this->assertSame(2, Business::count());

        $this->postJson('/api/v1/businesses/no-such-id/clone', self::LOGIN, $this->auth($dealer))->assertNotFound();
        // No account is made when the clone is refused.
        $this->assertSame(0, User::where('email', 'branch2@shop.test')->count());
    }
}
