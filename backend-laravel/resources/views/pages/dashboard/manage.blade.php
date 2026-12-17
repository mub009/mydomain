@extends('layouts.app')

@section('title', $biz['name'].' · Manage')

@php
    use App\Http\Controllers\Web\DashboardController as D;
    $statusBadge = match ($biz['status']) {
        'PUBLISHED' => 'bg-emerald-50 text-emerald-700',
        'PENDING_APPROVAL' => 'bg-amber-50 text-amber-700',
        'SUSPENDED' => 'bg-red-50 text-red-700',
        default => 'bg-gray-100 text-gray-600',
    };
    $base = "/dashboard/businesses/{$biz['id']}";
@endphp

@section('content')
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <div class="flex min-w-0 items-center gap-3">
        <a href="{{ $section ? $base : '/dashboard' }}" class="btn-secondary shrink-0 px-3 py-2 text-sm"><x-icon name="arrow-left" :size="15" /> {{ $section ? 'Menu' : 'Back' }}</a>
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-ink-900 break-words">{{ $biz['name'] }}</h2>
          <span class="badge {{ $statusBadge }}">{{ preg_replace('/_/', ' ', $biz['status'], 1) }}</span>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        @if ($canChangeFeatures)
          {{-- Opens the "Features for this business" panel below the header. --}}
          @php
              // Timed features past, or within 30 days of, their end date (FeaturePlans).
              $renewDue = collect($features)->filter(fn ($f) => ($e = \App\Support\BusinessFeatures::expiry($biz, $f)) && $e->lte(now()->addDays(30)))->count();
          @endphp
          <button type="button" data-features-toggle aria-expanded="false" class="btn-secondary px-3 py-2 text-sm"><x-icon name="sliders-horizontal" :size="15" /> Features
            @if ($renewDue)
              <span class="rounded-md bg-red-50 px-1.5 text-xs font-semibold text-red-700">{{ $renewDue }} to renew</span>
            @endif
            @if ($dealerPoints !== null)
              <span class="rounded-md bg-amber-50 px-1.5 text-xs font-semibold text-amber-700">{{ $dealerPoints }} pts</span>
            @endif
          </button>
        @endif
        @if ($authUser?->role === 'DEALER')
          <button type="button" data-clone-business="{{ json_encode(['id' => $biz['id'], 'name' => $biz['name']]) }}" class="btn-secondary px-3 py-2 text-sm"><x-icon name="copy" :size="15" /> Clone</button>
        @endif
        {{-- On every page, not just the Website section — this is the one place it's always in reach. --}}
        @if (! empty($share['website']))
          <a href="{{ $share['website'] }}" target="_blank" rel="noopener" class="btn-secondary px-3 py-2 text-sm"><x-icon name="globe" :size="15" /> View page</a>
        @endif
        @if (! empty($aiReviewPage))
          <a href="{{ $aiReviewPage['url'] }}" target="_blank" rel="noopener" class="btn-secondary px-3 py-2 text-sm" data-open-ai-review><x-icon name="sparkles" :size="15" /> {{ $aiReviewPage['live'] ? 'AI review page' : 'Preview AI review page' }}</a>
        @endif
        @if (! empty($share['oneReview']))
          <a href="{{ $share['oneReview'] }}" target="_blank" rel="noopener" class="btn-secondary px-3 py-2 text-sm" data-open-one-review><x-icon name="qr-code" :size="15" /> One QR page</a>
        @endif
        <button type="button" data-share-business="{{ json_encode($share) }}" class="btn-secondary px-3 py-2 text-sm"><x-icon name="share-2" :size="15" /> Share</button>
        {{-- Opening the website and the public page is in the Share pop-up (manage.js). --}}
        @if (! in_array($biz['status'], ['PUBLISHED', 'PENDING_APPROVAL'], true))
          @if (in_array($authUser?->role, ['DEALER', 'ADMIN'], true))
            <button type="button" data-submit-approval data-publishes class="btn-primary px-3 py-2 text-sm"><x-icon name="send" :size="15" /> Publish</button>
          @else
            <button type="button" data-submit-approval class="btn-primary px-3 py-2 text-sm"><x-icon name="send" :size="15" /> Submit for approval</button>
          @endif
        @endif
      </div>
    </div>

    <p class="text-sm text-brand-700 bg-brand-50 rounded-md px-3 py-2" data-flash hidden></p>
    <p class="text-sm text-red-700 bg-red-50 rounded-md px-3 py-2" data-error hidden></p>

    @include('pages.dashboard.partials.features')

    @if (! $section)
      {{-- The menu: every section as an icon tile. --}}
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        @foreach ($sections as $s)
          @php $tile = D::SECTION_TILES[$s]; @endphp
          <a href="{{ $base }}?section={{ urlencode($s) }}" class="card group flex flex-col items-center gap-2.5 p-5 text-center transition hover:-translate-y-0.5 hover:shadow-md hover:ring-1 hover:ring-brand-200">
            <span class="flex h-14 w-14 items-center justify-center rounded-2xl {{ $tile['tint'] }} transition-transform group-hover:scale-105"><x-icon :name="$tile['icon']" :size="26" /></span>
            <span class="text-sm font-bold text-ink-900">{{ $s }}</span>
            <span class="hidden text-xs leading-snug text-ink-500 sm:block">{{ $tile['blurb'] }}</span>
          </a>
        @endforeach
      </div>

      {{-- For undoing a listing made by mistake. --}}
      <div class="card flex flex-col gap-3 border border-red-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="font-semibold text-ink-900">Delete this business</p>
          <p class="mt-0.5 text-sm text-ink-500">
            Removes the listing, its website, photos, reviews, leads, bookings and orders for good.
            @if ($authUser?->role === 'DEALER')
              Any points you paid for its features come back to you.
            @endif
          </p>
        </div>
        <button type="button" data-delete-business class="btn-secondary shrink-0 px-3 py-2 text-sm !text-red-700 hover:!bg-red-50"><x-icon name="trash-2" :size="15" /> Delete business</button>
      </div>
    @else
      {{-- Section tabs, for hopping between sections. --}}
      <div class="flex gap-1 overflow-x-auto border-b border-gray-200">
        @foreach ($sections as $s)
          <a href="{{ $base }}?section={{ urlencode($s) }}" @class([
              'flex items-center gap-1.5 whitespace-nowrap px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors',
              'border-brand-600 text-brand-600' => $section === $s,
              'border-transparent text-ink-500 hover:text-ink-900' => $section !== $s,
          ])><x-icon :name="D::SECTION_TILES[$s]['icon']" :size="14" /> {{ $s }}</a>
        @endforeach
      </div>
    @endif

    @switch($section)
      @case('Contact') @include('pages.dashboard.sections.details') @break
      @case('Logo') @include('pages.dashboard.sections.logo') @break
      @case('Hours') @include('pages.dashboard.sections.hours') @break
      @case('Services') @include('pages.dashboard.sections.photos') @break
      @case('Slider') @include('pages.dashboard.sections.image-set', [
          'title' => 'Slider photos & videos',
          'blurb' => 'These photos and videos slide across the banner at the top of your website, in this order: the first one you upload shows first, and new ones go to the end. Use the arrows to change the order, and Edit to change one, give it a caption or link it to a product category.',
          'empty' => 'No slider photos or videos yet. Upload some below — they only appear in the slider.',
          'hint' => 'Wide photos look best.',
      ]) @break
      @case('Our Gallery') @include('pages.dashboard.sections.image-set', [
          'title' => 'Our Gallery',
          'blurb' => 'These photos make up the gallery section of your website, in this order. Use Edit on a photo to change it or give it a caption, shown under the photo there. On phones, three photos show at a time.',
          'empty' => 'No gallery photos yet. Upload some below to add an Our Gallery section to your website.',
          'hint' => 'Square or landscape photos look best.',
      ]) @break
      @case('Reviews & QR') @include('pages.dashboard.sections.reviews-qr') @break
      @case('Social Media') @include('pages.dashboard.sections.social-media') @break
      @case('AI Google Review') @include('pages.dashboard.sections.ai-review') @break
      @case('One Review') @include('pages.dashboard.sections.one-review') @break
      @case('Multi QR') @include('pages.dashboard.sections.multi-qr') @break
      @case('Visiting Card') @include('pages.dashboard.sections.card') @break
      @case('Gold Rate') @include('pages.dashboard.sections.gold-rate') @break
      @case('Website') @include('pages.dashboard.sections.website') @break
      @case('SEO') @include('pages.dashboard.sections.seo') @break
      @case('Products') @include('pages.dashboard.sections.products') @break
      @case('Orders') @include('pages.dashboard.sections.orders') @break
      @case('Customers') @include('pages.dashboard.sections.customers') @break
      @case('Your Plan') @include('pages.dashboard.partials.plan') @break
    @endswitch
  </div>

  @php
      $manageData = ['id' => $biz['id'], 'slug' => $biz['slug'], 'name' => $biz['name'], 'section' => $section, 'features' => $features];
  @endphp
  <script type="application/json" id="manage-data">@json($manageData)</script>

  @include('pages.dashboard.partials.assistant')
@endsection

@push('scripts')
  @vite('resources/js/pages/manage.js')
  @if ($section === 'Website')
    @vite('resources/js/pages/site-builder.js')
  @endif
  @if ($section === 'Visiting Card')
    @vite('resources/js/pages/card-manager.js')
  @endif
  @if ($section === 'Gold Rate')
    @vite('resources/js/pages/gold-posters.js')
  @endif
  @if ($section === 'AI Google Review')
    @vite('resources/js/pages/ai-review-manager.js')
  @endif
  @if ($section === 'One Review')
    @vite('resources/js/pages/one-review-manager.js')
  @endif
  @if ($section === 'Multi QR')
    @vite('resources/js/pages/multi-qr-manager.js')
  @endif
@endpush
