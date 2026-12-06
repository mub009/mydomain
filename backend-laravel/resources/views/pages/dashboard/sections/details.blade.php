<form class="card p-5 space-y-3" data-details-form>
  <h3 class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="phone" :size="16" class="text-brand-600" /> Contact</h3>
  <div>
    <label class="block text-xs font-semibold text-ink-700 mb-1">Business name</label>
    <input required name="name" value="{{ $biz['name'] }}" class="input" />
  </div>
  <x-ai-description :value="$biz['description'] ?? ''" />
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">Category</label>
      <select required name="categoryId" class="input" data-search-select data-search-placeholder="Search or type your category…" data-search-add="__other__" data-search-add-label="category">
        <option value="">Select category</option>
        @foreach ($categories as $c)
          <option value="{{ $c['id'] }}" @selected(($biz['category']['id'] ?? null) === $c['id'])>{{ $c['name'] }}</option>
        @endforeach
        <option value="__other__" data-pinned="1">Other — type your own</option>
      </select>
      {{-- "Other": the business types its own category (resources/js/lib/other-category.js). --}}
      <div data-other-category hidden>
        <input name="categoryName" maxlength="60" minlength="2" class="input mt-2" placeholder="Type your category, e.g. Furniture shop" />
        <p class="mt-1 text-[11px] text-ink-500">Not in the list? Type what your business is — it's added as a new category.</p>
      </div>
    </div>
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">Who does this business serve?</label>
      <div class="grid grid-cols-2 gap-2">
        @foreach (['B2C' => 'Consumer (B2C)', 'B2B' => 'Business (B2B)'] as $value => $label)
          <label class="cursor-pointer">
            <input type="radio" name="businessType" value="{{ $value }}" class="peer sr-only" @checked(($biz['businessType'] ?? 'B2C') === $value) />
            <span class="block rounded-lg border px-3 py-2.5 text-left text-sm font-semibold transition-colors border-gray-300 text-ink-700 hover:bg-gray-50 peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-700">{{ $label }}</span>
          </label>
        @endforeach
      </div>
    </div>
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">Phone</label>
      <input required name="phone" value="{{ $biz['phone'] }}" class="input" />
    </div>
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">WhatsApp number <span class="font-normal text-ink-400">(optional — the phone is used if empty)</span></label>
      <input type="tel" inputmode="tel" maxlength="20" name="whatsappNumber" value="{{ $biz['whatsappNumber'] ?? '' }}" class="input" placeholder="e.g. 98765 43210" />
    </div>
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">Email</label>
      <input type="email" name="email" value="{{ $biz['email'] ?? '' }}" class="input" />
    </div>
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">Website</label>
      <input name="website" value="{{ $biz['website'] ?? '' }}" class="input" placeholder="https://…" />
    </div>
  </div>

  <div>
    <label class="block text-xs font-semibold text-ink-700 mb-1">Address line 1</label>
    <input required name="addressLine1" value="{{ $biz['addressLine1'] ?? '' }}" class="input" />
  </div>
  <div>
    <label class="block text-xs font-semibold text-ink-700 mb-1">Address line 2</label>
    <input name="addressLine2" value="{{ $biz['addressLine2'] ?? '' }}" class="input" />
  </div>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
    <x-state-city :state="$biz['state'] ?? ''" :city="$biz['city'] ?? ''" labels />
    <div>
      <label class="block text-xs font-semibold text-ink-700 mb-1">Postal code <span class="font-normal text-ink-400">(optional)</span></label>
      <input inputmode="numeric" autocomplete="postal-code" maxlength="20" name="postalCode" value="{{ $biz['postalCode'] ?? '' }}" class="input" />
    </div>
  </div>
  <div>
    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="block text-xs font-semibold text-ink-700 mb-1">Latitude</label>
        <input required name="latitude" value="{{ $biz['latitude'] }}" class="input" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-ink-700 mb-1">Longitude</label>
        <input required name="longitude" value="{{ $biz['longitude'] }}" class="input" />
      </div>
    </div>
    <button type="button" data-detect-location class="btn-secondary mt-2 px-3 py-1.5 text-sm"><x-icon name="locate-fixed" :size="14" /> <span>Use my current location</span></button>
    <p class="mt-1 text-xs text-red-600" data-location-error hidden></p>
  </div>
  <button class="btn-primary px-5 py-2.5" data-save>Save details</button>
</form>

{{-- The About us text on the website (the description above): its font and
     size. Wired up in resources/js/pages/manage.js. --}}
@php
    $aboutFonts = \App\Support\SiteBuilder\Helpers::ABOUT_FONTS;
    $aboutSizes = \App\Support\SiteBuilder\Helpers::ABOUT_SIZES;
    $about = $aboutStyle ?? ['font' => \App\Support\SiteBuilder\Helpers::ABOUT_FONT_DEFAULT, 'size' => \App\Support\SiteBuilder\Helpers::ABOUT_SIZE_DEFAULT];
@endphp
<form class="card mt-4 p-5 space-y-3" data-about-style-form>
  <h3 class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="pencil" :size="16" class="text-brand-600" /> About us text style</h3>
  <p class="-mt-1 text-xs text-ink-500">How the description shows in the About us section of your website.</p>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <label class="text-xs font-semibold text-ink-700">
      <span class="mb-1 block">Font</span>
      <select name="font" class="input" data-about-font>
        @foreach ($aboutFonts as $key => [$label, $stack, $google])
          <option value="{{ $key }}" data-stack="{{ $stack }}" data-google="{{ $google }}" @selected($about['font'] === $key)>{{ $label }}{{ $key === \App\Support\SiteBuilder\Helpers::ABOUT_FONT_DEFAULT ? ' (default)' : '' }}</option>
        @endforeach
      </select>
    </label>
    <label class="text-xs font-semibold text-ink-700">
      <span class="mb-1 block">Text size</span>
      <select name="size" class="input" data-about-size>
        @foreach ($aboutSizes as $key => [$label, $px])
          <option value="{{ $key }}" data-px="{{ $px }}" @selected($about['size'] === $key)>{{ $label }}{{ $key === \App\Support\SiteBuilder\Helpers::ABOUT_SIZE_DEFAULT ? ' (default)' : '' }}</option>
        @endforeach
      </select>
    </label>
  </div>
  <div class="rounded-lg border border-gray-200 bg-gray-50 p-4">
    <p class="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">Preview</p>
    <p class="text-ink-700" style="line-height:1.65" data-about-preview>{{ \Illuminate\Support\Str::limit(trim((string) ($biz['description'] ?? '')) ?: 'Tell customers about your business — this is how it will look on your website.', 220) }}</p>
  </div>
  <button class="btn-primary px-5 py-2.5" data-save>Save text style</button>
</form>
