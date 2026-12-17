<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessPhoto;
use App\Models\BusinessSite;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SiteBuilderTest extends TestCase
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
        $category = Category::create(['name' => 'Restaurants', 'slug' => 'restaurants']);

        return Business::create([
            'ownerId' => $owner->id, 'name' => "Alice's Diner", 'slug' => 'diner-'.uniqid(), 'categoryId' => $category->id,
            'status' => 'PUBLISHED', 'phone' => '+91 98765 43210', 'addressLine1' => '1 Main St',
            'city' => 'Pune', 'state' => 'MH', 'postalCode' => '411001', 'latitude' => 18.5, 'longitude' => 73.8,
            ...$overrides,
        ]);
    }

    public function test_editor_returns_a_starter_page_for_every_template_before_anything_is_saved(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        $response = $this->getJson("/api/v1/businesses/{$business->id}/site", ['Authorization' => "Bearer {$token}"]);

        $response->assertStatus(200)
            ->assertJsonPath('data.hasSavedDraft', false)
            ->assertJsonPath('data.templateId', 'standard')
            ->assertJsonPath('data.renderedTemplateId', 'standard')
            ->assertJsonCount(8, 'data.templates');

        $html = $response->json('data.starterHtml');
        $this->assertStringContainsString("Alice&#039;s Diner", $html);
        // ctx.phone (used in tel: links) is the phone as entered, not the
        // digits-only form — matches Node exactly.
        $this->assertStringContainsString('tel:+91 98765 43210', $html);
        $this->assertStringContainsString('https://wa.me/919876543210', $html);
    }

    public function test_editor_can_preview_a_different_template_without_saving(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        $response = $this->getJson("/api/v1/businesses/{$business->id}/site?templateId=vibrant", ['Authorization' => "Bearer {$token}"]);

        $response->assertStatus(200)
            ->assertJsonPath('data.templateId', 'standard')
            ->assertJsonPath('data.renderedTemplateId', 'vibrant');
    }

    public function test_preview_template_renders_any_known_design_and_rejects_unknown_ones(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        foreach (['classic', 'showcase', 'modern', 'elegant', 'vibrant', 'fresh', 'standard', 'folder'] as $id) {
            $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", ['Authorization' => "Bearer {$token}"])
                ->assertStatus(200)
                ->assertJsonPath('data.templateId', $id);
        }

        $this->getJson("/api/v1/businesses/{$business->id}/site/templates/nonexistent", ['Authorization' => "Bearer {$token}"])
            ->assertStatus(400);
    }

    public function test_owner_saves_a_draft_and_it_is_sanitized_and_persisted(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        $dirtyHtml = '<h1>Welcome</h1><script>alert(1)</script><button onclick="evil()">Click</button>';
        $dirtyCss = 'body{color:red} .x{behavior:url(#default#time2)}';

        $response = $this->putJson("/api/v1/businesses/{$business->id}/site", [
            'html' => $dirtyHtml, 'css' => $dirtyCss, 'templateId' => 'modern',
            'projectData' => ['blocks' => ['hero']],
        ], ['Authorization' => "Bearer {$token}"]);

        $response->assertStatus(200)->assertJsonPath('data.templateId', 'modern');

        $editor = $this->getJson("/api/v1/businesses/{$business->id}/site", ['Authorization' => "Bearer {$token}"]);
        $editor->assertStatus(200)
            ->assertJsonPath('data.hasSavedDraft', true)
            ->assertJsonPath('data.templateId', 'modern')
            ->assertJsonPath('data.projectData.blocks.0', 'hero');

        $this->assertDatabaseHas('business_sites', ['businessId' => $business->id]);
        $site = \App\Models\BusinessSite::where('businessId', $business->id)->first();
        $this->assertStringNotContainsString('<script', $site->html);
        $this->assertStringNotContainsString('onclick', $site->html);
        $this->assertStringContainsString('<h1>Welcome</h1>', $site->html);
        $this->assertStringNotContainsString('behavior', $site->css);
    }

    public function test_saving_rejects_an_unknown_template(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        $this->putJson("/api/v1/businesses/{$business->id}/site", ['templateId' => 'nope'], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(400);
    }

    public function test_a_website_is_live_without_publishing(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($owner);

        // Never opened in the builder: the default design, from the listing.
        $this->getJson("/api/v1/sites/{$business->slug}")->assertOk()
            ->assertJsonPath('data.templateId', 'standard')
            ->assertJsonPath('data.html', fn ($html) => str_contains($html, 'Alice&#039;s Diner'));

        // A save goes straight out, no publish step.
        $this->putJson("/api/v1/businesses/{$business->id}/site", ['html' => '<h1>Hi</h1>'], ['Authorization' => "Bearer {$token}"])
            ->assertStatus(200);
        $this->getJson("/api/v1/sites/{$business->slug}")->assertOk()->assertJsonPath('data.html', '<h1>Hi</h1>');

        // Only while the listing itself is live.
        $business->update(['status' => 'DRAFT']);
        $this->getJson("/api/v1/sites/{$business->slug}")->assertNotFound();
    }

    public function test_only_the_owner_can_edit_or_save_the_site(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $other = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $token = $this->token($other);

        $this->getJson("/api/v1/businesses/{$business->id}/site", ['Authorization' => "Bearer {$token}"])->assertStatus(403);
        $this->putJson("/api/v1/businesses/{$business->id}/site", ['html' => '<h1>x</h1>'], ['Authorization' => "Bearer {$token}"])->assertStatus(403);
    }

    public function test_owner_picks_slider_photos_and_the_templates_use_them(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        BusinessPhoto::create(['businessId' => $business->id, 'url' => 'https://cdn.example.com/listing.jpg', 'sortOrder' => 0]);
        $auth = ['Authorization' => "Bearer {$this->token($owner)}"];
        $url = "/api/v1/businesses/{$business->id}/site/slider";

        // The slider never borrows the listing's photos.
        $this->getJson($url, $auth)->assertOk()->assertJsonPath('data.images', []);
        $this->getJson("/api/v1/businesses/{$business->id}/site", $auth)->assertJsonPath('data.businessData.slideCount', 0);

        // An empty gallery shows sample tiles in the builder and previews only.
        $this->assertStringContainsString('gallery-placeholder.svg', $this->getJson("/api/v1/businesses/{$business->id}/site/templates/classic", $auth)->json('data.html'));

        $picked = ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg'];
        // Plain URLs are photos without a caption; each is saved as {url, caption}
        // and read back with its type and category too.
        $asPhotos = array_map(fn ($u) => ['url' => $u, 'caption' => ''], $picked);
        $this->putJson($url, ['images' => $picked], $auth)->assertOk()->assertJsonPath('data.images', $asPhotos);
        $this->getJson($url, $auth)->assertJsonPath('data.images', array_map(fn ($p) => [...$p, 'type' => 'image', 'category' => ''], $asPhotos));

        foreach (['classic', 'showcase', 'standard'] as $id) {
            $html = $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", $auth)->json('data.html');
            $this->assertStringContainsString('b.jpg', $html);
            $this->assertStringNotContainsString('mk-slide-caption', $html);
        }

        // A slider photo's caption shows over it on every template (escaped).
        $this->putJson($url, ['images' => [['url' => 'https://cdn.example.com/a.jpg', 'caption' => 'Fresh <daily>'], ['url' => 'https://cdn.example.com/b.jpg', 'caption' => '']]], $auth)->assertOk();
        $this->getJson($url, $auth)->assertJsonPath('data.images.0', ['url' => 'https://cdn.example.com/a.jpg', 'caption' => 'Fresh <daily>', 'type' => 'image', 'category' => '']);
        foreach (['standard', 'classic', 'showcase', 'modern', 'fresh', 'elegant', 'vibrant', 'folder'] as $id) {
            $html = $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", $auth)->json('data.html');
            $this->assertSame(1, substr_count($html, '<span class="mk-slide-caption">Fresh &lt;daily&gt;</span>'), $id);
        }
        // A slider saved before captions existed (plain URLs) still shows.
        BusinessSite::where('businessId', $business->id)->update(['sliderImages' => json_encode(['https://cdn.example.com/old.jpg', 'https://cdn.example.com/old2.jpg'])]);
        $this->assertStringContainsString('old2.jpg', $this->getJson("/api/v1/businesses/{$business->id}/site/templates/classic", $auth)->json('data.html'));
        $this->getJson($url, $auth)->assertJsonPath('data.images.0', ['url' => 'https://cdn.example.com/old.jpg', 'caption' => '', 'type' => 'image', 'category' => '']);

        // Clearing the list leaves the slider empty.
        $this->putJson($url, ['images' => []], $auth)->assertOk()->assertJsonPath('data.images', []);
        $this->assertNull(BusinessSite::where('businessId', $business->id)->first()->sliderImages);

        $this->putJson($url, ['images' => ['javascript:alert(1)']], $auth)->assertStatus(400);
        $this->putJson($url, ['images' => array_fill(0, 9, 'https://cdn.example.com/x.jpg')], $auth)->assertStatus(400);

        // A gallery photo can carry a caption, shown under it on the website.
        $this->putJson("/api/v1/businesses/{$business->id}/site/gallery", ['images' => [['url' => 'https://cdn.example.com/g.jpg', 'caption' => 'Our dining hall']]], $auth)->assertOk();
        $this->getJson($url, $auth)->assertJsonPath('data.images', []);
        $this->getJson("/api/v1/businesses/{$business->id}/site/gallery", $auth)
            ->assertJsonPath('data.images', [['url' => 'https://cdn.example.com/g.jpg', 'caption' => 'Our dining hall']])
            ->assertJsonPath('data.max', 24);
        $this->getJson("/api/v1/businesses/{$business->id}/site/other", $auth)->assertStatus(404);
        // A caption-less entry (how it was saved before captions existed) still works.
        $this->putJson("/api/v1/businesses/{$business->id}/site/gallery", ['images' => ['https://cdn.example.com/plain.jpg']], $auth)->assertOk();
        $this->getJson("/api/v1/businesses/{$business->id}/site/gallery", $auth)
            ->assertJsonPath('data.images', [['url' => 'https://cdn.example.com/plain.jpg', 'caption' => '']]);

        // The caption shows under the photo on the website itself.
        $this->putJson("/api/v1/businesses/{$business->id}/site/gallery", ['images' => [['url' => 'https://cdn.example.com/g.jpg', 'caption' => 'Our dining hall']]], $auth)->assertOk();
        $html = $this->getJson("/api/v1/businesses/{$business->id}/site/templates/standard", $auth)->json('data.html');
        $this->assertStringContainsString('Our dining hall', $html);

        // The section is "Our Gallery" until the business renames it, on every template.
        $gallery = "/api/v1/businesses/{$business->id}/site/gallery";
        $this->getJson($gallery, $auth)->assertJsonPath('data.title', 'Our Gallery');
        $this->assertStringContainsString('<h2>Our Gallery</h2>', $html);
        $this->putJson("{$gallery}/title", ['title' => '  Our <Work>  '], $auth)->assertOk()->assertJsonPath('data.title', 'Our <Work>');
        $this->getJson($gallery, $auth)->assertJsonPath('data.title', 'Our <Work>');
        foreach (['standard', 'classic', 'showcase', 'modern', 'fresh', 'elegant', 'vibrant', 'folder'] as $id) {
            $html = $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", $auth)->json('data.html');
            $this->assertStringContainsString('Our &lt;Work&gt;', $html, $id);
            $this->assertStringNotContainsString('Our Gallery', $html, $id);
        }
        // Empty goes back to the default.
        $this->putJson("{$gallery}/title", ['title' => ''], $auth)->assertOk()->assertJsonPath('data.title', 'Our Gallery');
        $this->assertNull(BusinessSite::where('businessId', $business->id)->value('galleryTitle'));
        $this->putJson("{$gallery}/title", ['title' => str_repeat('x', 61)], $auth)->assertStatus(400);

        // Both sliders move by themselves until told otherwise, at a pace the business picks.
        $slider = "/api/v1/businesses/{$business->id}/site/slider";
        $this->putJson($slider, ['images' => ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg']], $auth)->assertOk();
        $this->getJson($slider, $auth)->assertJsonPath('data.settings', ['auto' => true, 'seconds' => null]);
        $this->getJson($gallery, $auth)->assertJsonPath('data.settings', ['auto' => true, 'seconds' => 3, 'perView' => 3]);
        $preview = fn ($id) => $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", $auth)->json('data');
        $this->assertStringContainsString('data-autoplay="3000"', $preview('standard')['html']);
        $this->assertStringContainsString('animation-duration:6s', $preview('standard')['css']); // 2 photos x 3s
        $this->assertStringContainsString('mk-slideshow 10s', $preview('classic')['css']);        // 2 photos x 5s

        $this->putJson("{$slider}/settings", ['auto' => true, 'seconds' => 7], $auth)->assertOk()->assertJsonPath('data', ['auto' => true, 'seconds' => 7]);
        $this->putJson("{$gallery}/settings", ['auto' => true, 'seconds' => 5], $auth)->assertOk();
        $this->assertStringContainsString('data-per-view="3"', $preview('standard')['html']);
        // Photos at a time on phones: 1 to 4.
        $this->putJson("{$gallery}/settings", ['auto' => true, 'seconds' => 5, 'perView' => 1], $auth)->assertOk()->assertJsonPath('data.perView', 1);
        foreach (['standard', 'classic', 'showcase'] as $id) {
            $this->assertStringContainsString('per-view-1" data-per-view="1"', $preview($id)['html'], $id);
        }
        $this->putJson("{$gallery}/settings", ['auto' => true, 'seconds' => 5, 'perView' => 5], $auth)->assertStatus(400);
        // Saving without it keeps the choice.
        $this->putJson("{$gallery}/settings", ['auto' => true, 'seconds' => 5], $auth)->assertOk()->assertJsonPath('data.perView', 1);
        $this->assertStringContainsString('data-autoplay="5000"', $preview('standard')['html']);
        $this->assertStringContainsString('animation-duration:14s', $preview('standard')['css']);
        $this->assertStringContainsString('mk-slideshow 14s', $preview('classic')['css']);
        $this->assertStringContainsString('animation-duration:14s', $preview('showcase')['css']);

        // Switched off: the top slider stays on its first photo, the gallery stays still.
        $this->putJson("{$slider}/settings", ['auto' => false, 'seconds' => null], $auth)->assertOk();
        $this->putJson("{$gallery}/settings", ['auto' => false, 'seconds' => 5], $auth)->assertOk();
        $this->assertStringNotContainsString('data-autoplay', $preview('standard')['html']);
        $this->assertStringContainsString('.owl-item-1{opacity:1}', $preview('standard')['css']);
        $this->assertStringNotContainsString('mk-slideshow', $preview('classic')['css']);
        $this->getJson($slider, $auth)->assertJsonPath('data.settings', ['auto' => false, 'seconds' => null]);
        $this->putJson("{$slider}/settings", ['auto' => true, 'seconds' => 1], $auth)->assertStatus(400);

        $stranger = $this->user(['role' => 'BUSINESS_OWNER']);
        $this->putJson($url, ['images' => $picked], ['Authorization' => "Bearer {$this->token($stranger)}"])->assertStatus(403);
    }

    public function test_a_published_site_follows_the_listing_without_a_rebuild(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $auth = ['Authorization' => "Bearer {$this->token($owner)}"];

        foreach (['classic', 'showcase', 'modern', 'elegant', 'vibrant', 'fresh', 'standard', 'folder'] as $id) {
            // Saved as the builder would, plus a block the owner added themselves.
            $starter = $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", $auth)->json('data');
            $this->putJson("/api/v1/businesses/{$business->id}/site", [
                'html' => $starter['html'].'<section class="my-own"><p>Our own words</p></section>',
                'css' => $starter['css'], 'templateId' => $id,
            ], $auth)->assertOk();
            $this->postJson("/api/v1/businesses/{$business->id}/site/publish", ['isPublished' => true], $auth)->assertOk();

            $business->update(['phone' => '+91 90000 11111', 'email' => 'new@example.com']);
            $this->putJson("/api/v1/businesses/{$business->id}/site/slider", ['images' => ['https://cdn.example.com/new-slide.jpg']], $auth)->assertOk();
            // The page was saved with no gallery; uploading some adds the section.
            $this->putJson("/api/v1/businesses/{$business->id}/site/gallery", ['images' => ['https://cdn.example.com/gallery-1.jpg']], $auth)->assertOk();

            $site = $this->getJson("/api/v1/sites/{$business->slug}")->assertOk()->json('data');
            $this->assertStringContainsString('+91 90000 11111', $site['html'], $id);
            $this->assertStringNotContainsString('98765 43210', $site['html'], $id);
            $this->assertStringContainsString('new-slide.jpg', $site['html'], $id);
            $this->assertStringContainsString('Our own words', $site['html'], $id);
            $this->assertStringNotContainsString('gallery-placeholder.svg', $site['html'], $id);
            $this->assertStringContainsString('gallery-1.jpg', $site['html'], $id);
            $this->assertStringContainsString('Our Gallery', $site['html'], $id);
            $this->assertStringContainsString('new@example.com', $site['html'], $id);

            // The builder opens on the same up-to-date page.
            $this->assertStringContainsString('new-slide.jpg', $this->getJson("/api/v1/businesses/{$business->id}/site", $auth)->json('data.liveHtml'), $id);

            $business->update(['phone' => '+91 98765 43210', 'email' => null]);
            $this->putJson("/api/v1/businesses/{$business->id}/site/slider", ['images' => []], $auth);
            $this->putJson("/api/v1/businesses/{$business->id}/site/gallery", ['images' => []], $auth);
        }
    }

    public function test_the_standard_template_shows_an_icon_only_social_row(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner, ['facebookPageUrl' => null, 'instagramUsername' => null, 'googlePlaceId' => null, 'phone' => null]);
        $auth = ['Authorization' => "Bearer {$this->token($owner)}"];
        $url = fn () => $this->getJson("/api/v1/businesses/{$business->id}/site/templates/standard", $auth)->json('data.html');

        // Nothing set: no social section at all.
        $this->assertStringNotContainsString('socail_feeds', $url());

        // Facebook only — icon, no "Follow us" text.
        $business->update(['facebookPageUrl' => 'https://facebook.com/alicesdiner']);
        $html = $url();
        $this->assertStringContainsString('socail_feeds', $html);
        $this->assertStringContainsString('social-fb', $html);
        $this->assertStringContainsString('https://www.facebook.com/alicesdiner', $html);
        $this->assertStringNotContainsString('Follow Us On', $html);
        $this->assertStringNotContainsString('social-ig', $html);
        $this->assertStringNotContainsString('social-google', $html);
        $this->assertStringNotContainsString('social-call', $html);

        // Instagram, Google review and a call button all join it.
        $business->update(['instagramUsername' => 'alicesdiner', 'googlePlaceId' => 'ChIJ123', 'phone' => '+91 98765 43210']);
        $html = $url();
        $this->assertStringContainsString('social-ig', $html);
        $this->assertStringContainsString('https://www.instagram.com/alicesdiner/', $html);
        $this->assertStringContainsString('social-google', $html);
        $this->assertStringContainsString('writereview?placeid=ChIJ123', $html);
        $this->assertStringContainsString('social-call', $html);
        $this->assertStringContainsString('tel:919876543210', $html);
    }

    public function test_the_owner_picks_the_about_us_text_font_and_size(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $auth = ['Authorization' => "Bearer {$this->token($owner)}"];
        $url = "/api/v1/businesses/{$business->id}/site/about/style";

        // Georgia, small, until one is chosen.
        $this->getJson($url, $auth)->assertOk()->assertJsonPath('data', ['font' => 'georgia', 'size' => 'small']);
        $site = $this->getJson("/api/v1/sites/{$business->slug}")->assertOk()->json('data');
        $this->assertNull($site['aboutText']['fontUrl']);
        $this->assertStringContainsString('font-family:Georgia,serif', $site['aboutText']['css']);
        $this->assertStringContainsString('font-size:14px', $site['aboutText']['css']);

        $this->putJson($url, ['font' => 'playfair', 'size' => 'large'], $auth)->assertOk()->assertJsonPath('data', ['font' => 'playfair', 'size' => 'large']);
        $site = $this->getJson("/api/v1/sites/{$business->slug}")->json('data');
        $this->assertStringContainsString('family=Playfair+Display', $site['aboutText']['fontUrl']);
        $this->assertStringContainsString("font-family:'Playfair Display',serif", $site['aboutText']['css']);
        $this->assertStringContainsString('font-size:19px', $site['aboutText']['css']);
        $this->assertStringContainsString('mk-about-text', $site['html']);

        // Every template marks its About us text.
        foreach (['classic', 'showcase', 'modern', 'elegant', 'vibrant', 'fresh', 'standard', 'folder'] as $id) {
            $html = $this->getJson("/api/v1/businesses/{$business->id}/site/templates/{$id}", $auth)->json('data.html');
            $this->assertSame(1, substr_count($html, 'mk-about-text'), $id);
        }

        // The published page loads the font and applies it.
        $page = $this->get("/site/{$business->slug}")->assertOk()->getContent();
        $this->assertStringContainsString('fonts.googleapis.com/css2?family=Playfair+Display', $page);
        $this->assertStringContainsString('#mk-site-root .mk-about-text{', $page);

        // Nothing chosen goes back to the default.
        $this->putJson($url, ['font' => null, 'size' => null], $auth)->assertOk()->assertJsonPath('data', ['font' => 'georgia', 'size' => 'small']);
        $about = $this->getJson("/api/v1/sites/{$business->slug}")->json('data.aboutText');
        $this->assertNull($about['fontUrl']);
        $this->assertStringContainsString('font-size:14px', $about['css']);

        $this->putJson($url, ['font' => 'comic-sans', 'size' => null], $auth)->assertStatus(400);
        $this->putJson($url, ['font' => null, 'size' => 'huge'], $auth)->assertStatus(400);

        $stranger = $this->user(['role' => 'BUSINESS_OWNER']);
        $this->putJson($url, ['font' => 'lora', 'size' => null], ['Authorization' => "Bearer {$this->token($stranger)}"])->assertStatus(403);
    }

    public function test_the_website_address_leaves_out_the_city(): void
    {
        $business = $this->business($this->user(['role' => 'BUSINESS_OWNER']));
        $ctx = \App\Support\SiteBuilder\Helpers::buildContext($business->fresh());
        $this->assertSame('1 Main St, MH, 411001', $ctx['address']);
        $this->get("/site/{$business->slug}")->assertOk()->assertSee('1 Main St, MH, 411001')->assertDontSee('1 Main St, Pune');
    }

    public function test_the_owner_sees_a_bar_on_top_of_their_own_website(): void
    {
        $owner = $this->user(['role' => 'BUSINESS_OWNER']);
        $business = $this->business($owner);
        $page = "/site/{$business->slug}";

        // Visitors: no bar.
        $this->get($page)->assertOk()->assertDontSee('data-owner-bar', false);

        // Another business's owner: no bar either.
        $stranger = $this->user(['role' => 'BUSINESS_OWNER']);
        $this->withSession(['auth_user_id' => $stranger->id])->get($page)->assertOk()->assertDontSee('data-owner-bar', false);

        // The owner: the bar, with their dashboard, and never shared-cached.
        $response = $this->withSession(['auth_user_id' => $owner->id])->get($page)->assertOk();
        $response->assertSee('data-owner-bar', false);
        $response->assertSee("/dashboard/businesses/{$business->id}?section=Website", false);
        $response->assertSee('/logout" class="contents"', false);
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));

        // An admin too.
        $admin = $this->user(['role' => 'ADMIN']);
        $this->withSession(['auth_user_id' => $admin->id])->get($page)->assertOk()->assertSee('data-owner-bar', false);
    }
}
