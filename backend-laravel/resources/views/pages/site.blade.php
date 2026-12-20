@extends('layouts.bare')

@section('title', ($site['business']['seoTitle'] ?? null) ?: $site['business']['name'].' — Website')
@section('description', \App\Support\Seo\SeoMeta::description($site['business']))

@push('head')
  {{-- Served at both <slug>.<domain> and /site/<slug>; search engines are
       told the subdomain (when there is one) is the one to list. --}}
  @include('partials.seo-tags', ['biz' => $site['business'], 'url' => \App\Support\Seo\SeoTracker::websiteUrl($site['business']['slug'])])
  @if ($fontUrl = \App\Support\SiteBuilder\TemplateRegistry::fontUrl($site['templateId'] ?? null))
    <link rel="stylesheet" href="{{ $fontUrl }}" />
  @endif
  {{-- The About us text's own font, chosen in the dashboard's Contact section. --}}
  @if ($aboutFontUrl = $site['aboutText']['fontUrl'] ?? null)
    <link rel="stylesheet" href="{{ $aboutFontUrl }}" />
  @endif
  {{-- The site owns the whole page. Its CSS was namespaced under the root
       when it was saved, but the root itself must stay a plain block in
       normal flow — no transform, filter or overflow — or the page's own
       `position: sticky` header would have nothing to stick to. --}}
  <style>
    .mk-site-page{background:#fff}
    #mk-site-root{display:block;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1a1a1a;line-height:1.5}
    #mk-site-root *{box-sizing:border-box}
    #mk-site-root img{max-width:100%}
    /* The header's Login link (SiteLogin), beside the call button. */
    #mk-site-root .mk-site-login{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;margin-left:auto;margin-right:10px;padding:8px 14px;border:1.5px solid currentColor;border-radius:999px;color:inherit;font-size:13px;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap;opacity:.85}
    #mk-site-root .mk-site-login:hover{opacity:1}
    #mk-site-root .mk-site-login + .mk-header-cta{margin-left:0}
    @media (max-width:639px){#mk-site-root .mk-site-login{padding:7px 10px;margin-right:6px;font-size:12px}}
    #mk-site-root .mk-site-login-phone{display:none}
    @media (max-width:991px){#mk-site-root .mk-site-login-phone{display:inline-flex}#mk-site-root .mk-site-login-item{display:none !important}}
    #mk-site-root .navbar .mk-site-login-phone{margin-right:34px}
    {{-- The gallery slider (App\Support\SiteBuilder\Helpers::gallerySlider):
         shared across every template, since the carousel is the same widget
         everywhere even though each template's own CSS gives it a different
         surrounding section. --}}
    #mk-site-root .gallery_slider{padding-bottom:34px}
    #mk-site-root .gallery_slider .swiper-slide{width:280px;flex-shrink:0;border-radius:10px;overflow:hidden;border:4px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,.12);background:#fff}
    #mk-site-root .gallery_slider .swiper-slide a{display:block}
    #mk-site-root .gallery_slider .swiper-slide img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}
    #mk-site-root .gallery_slider .mk-gallery-caption{display:block;padding:8px 10px;font-size:13px;font-weight:600;line-height:1.3;text-align:center;color:#1a1a1a}
    #mk-site-root .gallery_slider .swiper-pagination-bullet{background:#1a1a1a}
    {{-- A top-slider photo's caption (Helpers::slideCaption), over the bottom of the photo. --}}
    #mk-site-root .mk-track>.mk-slide{position:relative}
    #mk-site-root .mk-slide-caption{position:absolute;left:50%;bottom:88px;transform:translateX(-50%);z-index:3;max-width:86%;padding:6px 16px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font-size:15px;font-weight:600;line-height:1.3;text-align:center;pointer-events:none}
    @media (max-width:639px){#mk-site-root .mk-slide-caption{bottom:40px;padding:4px 12px;font-size:12.5px}}
    {{-- The Standard template's floating WhatsApp button sits bottom right,
         also on sites saved while it was on the left; its chat box opens
         above it, lined up on the right. --}}
    #mk-site-root .floating-wpp{right:20px !important;left:auto !important;bottom:20px !important}
    #mk-site-root .floating-wpp .floating-wpp-popup{right:0;left:auto}
    #mk-site-root #mkd-wpp:checked ~ .floating-wpp-popup{bottom:66px !important}
    {{-- The share button and the WhatsApp button: the same size, one above
         the other on the same line, with a gap between. --}}
    #mk-site-root .floating-wpp .floating-wpp-button{width:56px !important;height:56px !important}
    #mk-site-root #social-share{right:20px !important;bottom:90px !important}
    #mk-site-root #social-share .btn-share{width:56px !important;height:56px !important;margin-top:14px !important}
    #mk-site-root #social-share .btn-share svg{width:26px !important;height:26px !important}
    #mk-site-root .floating-wpp .floating-wpp-button svg{width:28px !important;height:28px !important}
    {{-- The call button: the One Review page's green (sites saved with the old red too). --}}
    #mk-site-root .social-call{background:linear-gradient(180deg,#5ff07f,#1fb84a) !important}
    {{-- The social icons at a normal size (sites saved with the old 64px ones too). --}}
    #mk-site-root .social-icon-row{gap:14px !important}
    #mk-site-root .social-icon-btn{width:46px !important;height:46px !important}
    #mk-site-root .social-icon-btn svg{width:22px !important;height:22px !important}
    {{-- The About us text's font and size (Helpers::aboutTextCss). --}}
    {!! $site['aboutText']['css'] ?? '' !!}
    {{-- Phones show three photos at a time (resources/js/pages/site.js), so
         the frame and caption shrink to suit. --}}
    @media (max-width:639px){
      #mk-site-root .gallery_slider{padding-bottom:28px}
      #mk-site-root .gallery_slider .swiper-slide{width:auto;border-width:2px;border-radius:6px;box-shadow:0 3px 10px rgba(0,0,0,.12)}
      #mk-site-root .gallery_slider .swiper-slide img{aspect-ratio:1/1}
      #mk-site-root .gallery_slider .mk-gallery-caption{padding:4px 3px;font-size:10.5px;line-height:1.25}
      {{-- Fewer photos at a time (data-per-view): bigger frame and caption. --}}
      #mk-site-root .gallery_slider.per-view-1 .swiper-slide img{aspect-ratio:4/3}
      #mk-site-root .gallery_slider.per-view-1 .mk-gallery-caption{padding:8px 10px;font-size:14px}
      #mk-site-root .gallery_slider.per-view-2 .mk-gallery-caption{padding:6px 6px;font-size:12.5px}
      #mk-site-root .gallery_slider.per-view-1 .swiper-slide,#mk-site-root .gallery_slider.per-view-2 .swiper-slide{border-width:3px;border-radius:8px}
    }
    {!! str_ireplace('</style', '<\/style', $site['css']) !!}
  </style>
@endpush

@section('content')
  <div class="mk-site-page">
    {{-- The owner's bar: only for someone logged in who manages this
         business, never for visitors. It scrolls away with the page so the
         site's own sticky menu keeps the top. --}}
    @if ($manager ?? null)
      @php
          $manageUrl = \App\Support\SiteUrl::markkito('/dashboard/businesses/'.$site['business']['id']);
      @endphp
      <div class="mk-owner-bar bg-ink-900 text-white" data-owner-bar>
        <div class="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 text-xs sm:gap-3 sm:px-4 sm:text-sm">
          <a href="{{ $manageUrl }}" class="flex min-w-0 items-center gap-1.5 font-semibold">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-600"><x-icon name="building-2" :size="14" /></span>
            <span class="truncate"><span class="hidden sm:inline">Your website · </span>{{ $site['business']['name'] }}</span>
          </a>
          <div class="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a href="{{ $manageUrl }}?section=Website" class="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 font-semibold hover:bg-white/20"><x-icon name="pencil" :size="13" /> <span>Edit<span class="hidden sm:inline"> website</span></span></a>
            <a href="{{ $manageUrl }}" class="flex items-center gap-1 rounded-md bg-brand-600 px-2.5 py-1.5 font-semibold hover:bg-brand-700"><x-icon name="layout-grid" :size="13" /> <span>Dashboard</span></a>
            <form method="POST" action="{{ \App\Support\SiteUrl::markkito('/logout') }}" class="contents">
              @csrf
              <button class="flex items-center gap-1 rounded-md px-2 py-1.5 font-semibold text-white/80 hover:bg-white/10 hover:text-white" title="Log out"><x-icon name="log-out" :size="13" /><span class="hidden sm:inline">Log out</span></button>
            </form>
          </div>
        </div>
      </div>
    @endif
    {{-- Builder markup, sanitized (scripts and handlers stripped) on save. --}}
    <div id="mk-site-root" data-business-id="{{ $site['business']['id'] }}">{!! $site['html'] !!}</div>

    {{-- Small attribution back to the listing, kept out of the site's design. --}}
    <p class="bg-white py-4 text-center text-xs text-gray-400">
      <a href="{{ \App\Support\SiteUrl::markkito('/business/'.$site['business']['slug']) }}" class="hover:text-brand-600 hover:underline">{{ $site['business']['name'] }} on Markkito</a>
    </p>
  </div>
@endsection

@push('scripts')
  @vite('resources/js/pages/site.js')
@endpush
