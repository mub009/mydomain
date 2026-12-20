<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessSite;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// The Folder website template: a slider of photos and videos (a slide can
// open one product category) and the products under category tabs.
class FolderTemplateTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private array $auth;

    protected function setUp(): void
    {
        parent::setUp();
        $owner = User::create([
            'email' => 'owner'.uniqid().'@example.com', 'passwordHash' => Hash::make('Password123!'),
            'firstName' => 'O', 'lastName' => 'W', 'status' => 'ACTIVE', 'role' => 'BUSINESS_OWNER',
        ]);
        $category = Category::create(['name' => 'Bakery', 'slug' => 'bakery']);
        $this->business = Business::create([
            'ownerId' => $owner->id, 'name' => 'Sweet Folder', 'slug' => 'sweet-folder', 'categoryId' => $category->id,
            'status' => 'PUBLISHED', 'phone' => '9876543210', 'addressLine1' => '1 Main St',
            'city' => 'Kochi', 'state' => 'KL', 'postalCode' => '682001', 'latitude' => 9.9, 'longitude' => 76.2,
        ]);
        $token = $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'Password123!'])->json('data.accessToken');
        $this->auth = ['Authorization' => "Bearer {$token}"];
    }

    private function product(array $data)
    {
        return $this->postJson("/api/v1/businesses/{$this->business->id}/products", ['priceCents' => 10000, ...$data], $this->auth);
    }

    public function test_a_product_keeps_its_category_and_matching_spellings_join_one(): void
    {
        $this->product(['name' => 'Chocolate cake', 'category' => '  Cakes '])->assertCreated()->assertJsonPath('data.category', 'Cakes');
        // "cakes" joins the existing "Cakes" rather than starting a new one.
        $this->product(['name' => 'Red velvet', 'category' => 'cakes'])->assertCreated()->assertJsonPath('data.category', 'Cakes');
        $id = $this->product(['name' => 'Bread', 'category' => 'Breads'])->json('data.id');
        $this->patchJson("/api/v1/businesses/{$this->business->id}/products/{$id}", ['category' => ''], $this->auth)
            ->assertOk()->assertJsonPath('data.category', null);
    }

    public function test_the_slider_takes_videos_and_category_links_the_gallery_does_not(): void
    {
        $url = "/api/v1/businesses/{$this->business->id}/site/slider";
        $this->putJson($url, ['images' => [
            ['url' => 'https://cdn.example.com/intro.mp4', 'caption' => 'New', 'type' => 'video', 'category' => 'Cakes'],
            ['url' => 'https://cdn.example.com/a.jpg', 'caption' => ''],
        ]], $this->auth)->assertOk();
        $this->getJson($url, $this->auth)
            ->assertJsonPath('data.images.0', ['url' => 'https://cdn.example.com/intro.mp4', 'caption' => 'New', 'type' => 'video', 'category' => 'Cakes'])
            ->assertJsonPath('data.images.1.type', 'image');

        $this->putJson("/api/v1/businesses/{$this->business->id}/site/gallery", ['images' => [
            ['url' => 'https://cdn.example.com/v.mp4', 'type' => 'video'],
        ]], $this->auth)->assertStatus(400);
    }

    public function test_the_folder_template_lists_products_under_category_tabs(): void
    {
        $this->product(['name' => 'Chocolate cake', 'category' => 'Cakes', 'compareAtCents' => 12000]);
        $this->product(['name' => 'Sourdough', 'category' => 'Breads']);
        $this->product(['name' => 'Gift box']);
        $this->product(['name' => 'Old stock', 'category' => 'Hidden', 'isActive' => false]);
        BusinessSite::updateOrCreate(['businessId' => $this->business->id], ['sliderImages' => [
            ['url' => 'https://cdn.example.com/intro.mp4', 'caption' => '', 'type' => 'video', 'category' => 'Cakes'],
            ['url' => 'https://cdn.example.com/a.jpg', 'caption' => '', 'category' => 'Gone'],
        ]]);

        $html = $this->getJson("/api/v1/businesses/{$this->business->id}/site/templates/folder", $this->auth)
            ->assertOk()->assertJsonPath('data.templateId', 'folder')->json('data.html');

        // The slider: the video plays silently; a slide linked to a category opens it,
        // and a category with no products left isn't linked.
        $this->assertStringContainsString('<video class="mk-slide-video" src="https://cdn.example.com/intro.mp4" autoplay muted loop playsinline', $html);
        $this->assertStringContainsString('data-open-category="Cakes"', $html);
        $this->assertStringNotContainsString('data-open-category="Gone"', $html);

        // Tabs: All, then each category; only active products, each tagged with its category.
        $this->assertStringContainsString('data-category="">All<small>3</small>', $html);
        $this->assertStringContainsString('data-category="Cakes">Cakes<small>1</small>', $html);
        $this->assertStringContainsString('data-category="Breads">Breads', $html);
        $this->assertStringNotContainsString('Old stock', $html);
        $this->assertStringContainsString('data-product-category="Cakes"', $html);
        $this->assertStringContainsString('Gift box', $html);
        $this->assertStringContainsString('<s>₹120</s>', $html);
        $this->assertStringContainsString('https://wa.me/9876543210?text=', $html);

        // Other templates show the video too.
        $this->assertStringContainsString('intro.mp4', $this->getJson("/api/v1/businesses/{$this->business->id}/site/templates/fresh", $this->auth)->json('data.html'));
    }

    public function test_every_website_template_has_a_login_link_in_its_header(): void
    {
        $business = $this->business->fresh(['category', 'photos', 'hours', 'services', 'site']);
        foreach (\App\Support\SiteBuilder\TemplateRegistry::choices() as $template) {
            $html = \App\Support\SiteBuilder\TemplateRegistry::buildTemplate($business, $template['id'])['html'];
            $withLogin = \App\Support\SiteBuilder\SiteLogin::inject($html, 'https://mydomainbook.com/login');
            $header = substr($withLogin, 0, strpos($withLogin, '</header>'));
            $this->assertStringContainsString('href="https://mydomainbook.com/login"', $header, "{$template['id']} has no Login in its header");
        }

        // The published page shows it; it isn't saved into the page itself.
        $this->business->update(['features' => ['WEBSITE']]);
        $built = \App\Support\SiteBuilder\TemplateRegistry::buildTemplate($business, 'folder');
        BusinessSite::updateOrCreate(['businessId' => $this->business->id], ['templateId' => 'folder', 'html' => $built['html'], 'css' => $built['css'], 'isPublished' => true]);
        $this->get('/site/sweet-folder')->assertOk()->assertSee('class="mk-site-login-item"', false)->assertSee('class="mk-site-login-phone"', false)
            ->assertSee('href="'.config('frontend.origin').'/login"', false);
        $this->assertStringNotContainsString('mk-site-login', (string) BusinessSite::where('businessId', $this->business->id)->value('html'));
    }

    public function test_a_saved_folder_page_keeps_its_product_list_up_to_date(): void
    {
        $this->product(['name' => 'Chocolate cake', 'category' => 'Cakes']);
        $site = BusinessSite::updateOrCreate(['businessId' => $this->business->id], ['templateId' => 'folder']);
        $built = \App\Support\SiteBuilder\TemplateRegistry::buildTemplate($this->business->fresh(['category', 'photos', 'hours', 'services', 'site']), 'folder');
        $site->update(['html' => $built['html'], 'css' => $built['css']]);

        $this->product(['name' => 'Fresh muffin', 'category' => 'Muffins']);
        $live = \App\Support\SiteBuilder\LiveSite::render($this->business->fresh(['category', 'photos', 'hours', 'services', 'site']), $site->fresh());
        $this->assertStringContainsString('Fresh muffin', $live['html']);
        $this->assertStringContainsString('data-category="Muffins"', $live['html']);
    }

    public function test_a_slider_video_uploads_and_other_files_are_refused(): void
    {
        \Illuminate\Support\Facades\Storage::fake('spaces');
        // A real one-second MP4 (tests/fixtures/clip.mp4).
        $video = new \Illuminate\Http\UploadedFile(base_path('tests/fixtures/clip.mp4'), 'clip.mp4', 'video/mp4', null, true);
        $url = $this->post('/api/v1/uploads/video', ['file' => $video], $this->auth + ['Accept' => 'application/json'])->assertOk()->json('data.url');
        $this->assertStringContainsString('businesses/slider-videos/', $url);
        $this->assertStringEndsWith('.mp4', $url);

        $text = \Illuminate\Http\UploadedFile::fake()->createWithContent('clip.mp4', 'not a video');
        $this->post('/api/v1/uploads/video', ['file' => $text], $this->auth + ['Accept' => 'application/json'])->assertStatus(400);
    }
}
