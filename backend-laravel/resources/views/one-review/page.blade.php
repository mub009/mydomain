{{-- The public One Review page (App\Http\Controllers\Web\OneReviewPageController):
     what the business's One Review QR code opens — every review and social
     link it has set up (App\Support\OneReview), on one page. Self-contained
     like the visiting card and AI review page: no app CSS or JS. $b is
     escaped by Blade. --}}
@php
    $tint = \App\Support\BrandIcons::TINTS;
    // Square app icons (rounded corners) rather than circles.
    $squareIcon = ['INSTAGRAM', 'YOUTUBE', 'LINKEDIN', 'TIKTOK', 'X', 'THREADS', 'SNAPCHAT'];
    $star = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
    $icons = \App\Support\BrandIcons::ICONS;
    $icons['FACEBOOK_PAGE'] = $icons['FACEBOOK'];
    $chevron = '<svg class="go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    $external = fn ($l) => ! in_array($l['key'], ['CALL', 'EMAIL', 'SAVE'], true);
@endphp
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="color-scheme" content="only light" />
  <meta name="robots" content="noindex" />
  <meta name="format-detection" content="telephone=no" />
  <title>{{ $b['name'] }} · Review &amp; follow us</title>
  <meta property="og:title" content="{{ $b['name'] }} — review &amp; follow us" />
  @if ($b['logoUrl'])<meta property="og:image" content="{{ $b['logoUrl'] }}" />@endif
  <style>
    /* Shared layout; each .t-<style> below only changes the variables (and a few touches). */
    :root{--accent:#0f9e68;--ink:#0f172a;--ink2:#334155;--muted:#64748b;--line:#e8edf3;--star:#f5b301;
      --bg:#f1f5f9;--card:#ffffff;--pill:#f8fafc;--hero:linear-gradient(135deg,#0f172a,#134e4a 55%,#0f9e68);
      --logo-bg:#ecfdf5;--radius:22px;--shadow:0 14px 36px -16px rgba(15,23,42,.28);--font:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;color-scheme:only light;
      --tile:var(--pill);--tile-edge:var(--line);--tile-shadow:0 6px 14px -10px rgba(15,23,42,.4);--label:var(--ink)}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0}
    body{min-height:100vh;background:var(--bg);background-attachment:fixed;color:var(--ink);font-family:var(--font);-webkit-font-smoothing:antialiased;line-height:1.45}
    a{color:inherit;text-decoration:none}
    .page{position:relative;max-width:480px;margin:0 auto;padding:0 0 calc(28px + env(safe-area-inset-bottom))}
    .hero{position:relative;height:150px;background:var(--hero);overflow:hidden}
    .hero img{width:100%;height:100%;object-fit:cover;display:block}
    .hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,23,42,0) 40%,rgba(15,23,42,.35))}
    .profile,.social{background:var(--card);border-radius:var(--radius);box-shadow:var(--shadow)}
    .profile{position:relative;margin:-56px 16px 0;padding:0 18px 20px;text-align:center}
    .logo{width:88px;height:88px;margin:0 auto;transform:translateY(-38px);margin-bottom:-26px;border-radius:24px;overflow:hidden;background:var(--logo-bg);border:4px solid var(--card);box-shadow:0 6px 18px -6px rgba(15,23,42,.3);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:28px;color:var(--accent)}
    {{-- Any logo, any shape, shown whole: the box is the logo's own height and width (no space around it). --}}
    .logo.has-img{width:fit-content;height:auto;min-width:0;min-height:0;padding:0;border-radius:16px;background:#fff}
    .logo.has-img img{display:block;width:auto;height:auto;min-height:64px;max-height:100px;max-width:min(240px,72vw);object-fit:contain}
    h1{margin:0;font-size:22px;line-height:1.2;font-weight:800;letter-spacing:-.01em}
    .tagline{margin:4px 0 0;font-size:13.5px;color:var(--muted)}
    .meta{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:12px}
    .pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;background:var(--pill);border:1px solid var(--line);color:var(--ink2)}
    .pill.ok{color:var(--accent)}
    .pill svg{width:13px;height:13px}
    .pill .st{color:var(--star)}
    .thanks{margin:14px 0 0;font-size:14px;color:var(--ink2)}
    section{margin:18px 16px 0}
    h2{margin:0 0 14px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
    .social{padding:18px 14px 16px;text-align:center}
    {{-- Each link a rounded tile: its app icon in full colour, its name under it. --}}
    {{-- 4 to a row (3 on very small phones); a last row that isn't full sits in the middle. --}}
    .icons{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
    .icons .tile{flex:0 0 calc((100% - 20px) / 3);min-width:0}
    @media (min-width:370px){.icons .tile{flex-basis:calc((100% - 30px) / 4)}}
    .tile{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:7px;min-height:112px;padding:14px 4px 10px;border-radius:18px;
      background:var(--tile);border:1.5px solid var(--tile-edge);box-shadow:var(--tile-shadow);transition:transform .12s;-webkit-tap-highlight-color:transparent}
    .tile:active{transform:scale(.95)}
    {{-- Every icon the same size: a 52px circle (or rounded square), or a brand mark filling the same box. --}}
    .icon{width:52px;height:52px;flex:0 0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px -6px rgba(0,0,0,.45)}
    .icon.sq{border-radius:15px}
    {{-- Instagram's camera fills most of its square, as in the app's icon. --}}
    .icon svg.ig{width:36px;height:36px}
    .icon.bare{box-shadow:none;background:none!important}
    .icon svg{width:29px;height:29px}
    .icon.bare svg{width:52px;height:52px}
    .tile .name{flex:1;display:flex;align-items:center;font-size:12.5px;font-weight:700;line-height:1.15;color:var(--label);text-align:center;overflow-wrap:anywhere}
    .tile .stars{display:flex;gap:1px;color:#f5a623;margin-top:-3px}
    .tile .stars svg{width:12px;height:12px}
    .hint{margin:14px 0 0;font-size:12.5px;color:var(--muted)}
    .empty{background:var(--card);border-radius:16px;padding:18px;text-align:center;color:var(--muted);font-size:14px}
    footer{margin-top:28px;text-align:center;font-size:11.5px;color:var(--muted)}
    footer a{font-weight:700;color:var(--ink2)}
    .backdrop{display:none}

    /* 1 Cream & Gold (default): warm cream page, cream tiles with a gold edge, full-colour brand icons. */
    .t-cream{--bg:radial-gradient(120% 80% at 50% 0%,#fdf8ef,#f3e8d4);--card:#fffaf2;--ink:#2b2418;--ink2:#4a3f2c;--muted:#8a7a5c;--line:#ecdcbc;--pill:#fbf3e4;--accent:#b8860b;--logo-bg:#fbf3e4;
      --hero:linear-gradient(135deg,#f1dfb8,#d4ac5c 55%,#b8862e);--shadow:0 14px 34px -18px rgba(120,90,30,.45);
      --tile:linear-gradient(180deg,#fffdf8,#f7eddc);--tile-edge:#d9b45f;--tile-shadow:0 1px 0 #fff inset,0 8px 16px -10px rgba(140,100,30,.55);--label:#1f1a12}
    html:has(body.t-cream){background:#f3e8d4}
    .t-cream .hero::after{background:linear-gradient(180deg,rgba(0,0,0,0) 50%,rgba(90,60,10,.25))}
    .t-cream .logo{border-color:#f3e3c3}
    .t-cream .social{background:transparent;box-shadow:none;padding:6px 0 0}
    .t-cream h2{color:#9a7b3c}

    /* 2 Minimal: plain white, no banner, hairlines instead of shadows, square icons. */
    .t-minimal{--bg:#ffffff;--shadow:none;--pill:#ffffff;--line:#e5e7eb;--ink:#111827;--ink2:#374151;--accent:#111827;--logo-bg:#f3f4f6}
    .t-minimal .hero{display:none}
    .t-minimal .profile{margin-top:36px;padding-top:4px}
    .t-minimal .logo{transform:none;margin-bottom:14px;border-radius:50%;border-color:#f3f4f6}
    .t-minimal .social{border-top:1px solid var(--line);border-radius:0;padding-top:22px}
    .t-minimal .icon{border-radius:14px;box-shadow:none}

    /* 3 Midnight: deep navy, soft glow. */
    .t-midnight{--bg:#0b1120;--card:#111a2e;--ink:#f1f5f9;--ink2:#cbd5e1;--muted:#94a3b8;--line:#1e293b;--pill:#0f172a;--accent:#22d3ee;--logo-bg:#0f172a;
      --hero:linear-gradient(135deg,#1e1b4b,#0f172a 60%,#0e7490);--shadow:0 20px 40px -20px rgba(0,0,0,.8)}

    /* 4 Sunset: warm gradient page, white cards. */
    .t-sunset{--bg:linear-gradient(160deg,#ff9a5a,#ff5e7e 55%,#a855f7);--hero:transparent;--ink:#3b0a2a;--ink2:#5b2140;--muted:#9d4b6c;--accent:#e11d48;--pill:#fff1f2;--line:#fde2e8;--logo-bg:#fff1f2;--radius:26px}
    .t-sunset .hero::after,.t-ocean .hero::after{display:none}
    .t-sunset footer,.t-sunset footer a,.t-ocean footer,.t-ocean footer a{color:#fff}

    /* 5 Ocean: blue gradient page, white cards. */
    .t-ocean{--bg:linear-gradient(160deg,#0ea5e9,#2563eb 60%,#1e3a8a);--hero:transparent;--ink:#0c1e4a;--ink2:#1e3a8a;--muted:#5b6b94;--accent:#2563eb;--pill:#eff6ff;--line:#dbeafe;--logo-bg:#eff6ff}

    /* 6 Forest: deep green with a cream card. */
    .t-forest{--bg:#14532d;--card:#fefce8;--ink:#1a2e05;--ink2:#3f4f24;--muted:#6b7a4d;--line:#e7e5c8;--pill:#f7f5dc;--accent:#15803d;--logo-bg:#f7f5dc;
      --hero:linear-gradient(135deg,#052e16,#166534);--font:Georgia,"Times New Roman",serif}
    .t-forest footer,.t-forest footer a{color:#d9f99d}

    /* 7 Royal Gold: black and gold, serif — suits jewellers. */
    .t-gold{--bg:#0a0a0a;--card:#141414;--ink:#f5e6c4;--ink2:#e7d3a6;--muted:#a8946b;--line:#3a3224;--pill:#1c1813;--accent:#e7c873;--logo-bg:#1c1813;
      --hero:linear-gradient(135deg,#3a2a10,#b8860b 50%,#1a1206);--shadow:0 0 0 1px #3a3224,0 20px 40px -20px rgba(0,0,0,.9)}
    .t-gold h1{font-family:Georgia,"Times New Roman",serif;color:#e7c873;letter-spacing:.02em}
    .t-gold .logo{border-color:#c9a227}
    .t-gold .icon{box-shadow:0 0 0 2px #141414,0 0 0 3.5px #c9a227}

    /* 8 Pastel: soft pink and lilac, extra round. */
    .t-pastel{--bg:linear-gradient(180deg,#fdf2f8,#ede9fe);--ink:#4c1d95;--ink2:#6d28d9;--muted:#8b5cf6;--line:#ede9fe;--pill:#faf5ff;--accent:#a21caf;--logo-bg:#fdf4ff;
      --hero:linear-gradient(135deg,#fbcfe8,#c4b5fd);--radius:32px;--shadow:0 16px 34px -18px rgba(139,92,246,.45)}
    .t-pastel .logo{border-radius:50%}

    /* 9 Neon: black with glowing rings. */
    .t-neon{--bg:#05010f;--card:#0d0620;--ink:#f5f3ff;--ink2:#ddd6fe;--muted:#a78bfa;--line:#2e1065;--pill:#140a2e;--accent:#e879f9;--logo-bg:#140a2e;
      --hero:linear-gradient(135deg,#7c3aed,#db2777 50%,#06b6d4);--shadow:0 0 0 1px #2e1065,0 0 40px -10px rgba(168,85,247,.55)}
    .t-neon h1{text-shadow:0 0 14px rgba(232,121,249,.8)}
    .t-neon .icon{box-shadow:0 0 0 2px #0d0620,0 0 0 4px #a855f7,0 0 18px #a855f7}

    /* 10 Glass: the cover photo (or a gradient) blurred behind frosted cards. */
    .t-glass{--bg:#0f172a;--card:rgba(255,255,255,.14);--ink:#ffffff;--ink2:rgba(255,255,255,.9);--muted:rgba(255,255,255,.75);--line:rgba(255,255,255,.25);--pill:rgba(255,255,255,.12);--accent:#a7f3d0;--logo-bg:rgba(255,255,255,.2);
      --hero:transparent;--shadow:0 20px 40px -20px rgba(0,0,0,.6)}
    .t-glass .backdrop{display:block;position:fixed;inset:-40px;z-index:0;background:linear-gradient(135deg,#334155,#64748b 50%,#0f9e68) center/cover;filter:blur(28px) saturate(1.2);transform:scale(1.1)}
    .t-glass .hero::after{display:none}
    .t-glass .profile,.t-glass .social{-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.25)}
    .t-glass .logo{border-color:rgba(255,255,255,.5)}
    .t-glass .page{z-index:1}
  </style>
</head>
<body class="t-{{ $style }}">
  {{-- Glass: the cover photo, blurred, behind everything. --}}
  <div class="backdrop" @if ($b['coverImageUrl']) style="background-image:url('{{ $b['coverImageUrl'] }}')" @endif></div>
  <div class="page">
    <div class="hero">@if ($b['coverImageUrl'])<img src="{{ $b['coverImageUrl'] }}" alt="" />@endif</div>

    <header class="profile">
      <div class="logo {{ $b['logoUrl'] ? 'has-img' : '' }}">@if ($b['logoUrl'])<img src="{{ $b['logoUrl'] }}" alt="{{ $b['name'] }} logo" />@else{{ $b['initials'] }}@endif</div>
      <h1>{{ $b['name'] }}</h1>
      @if ($b['tagline'])<p class="tagline">{{ $b['tagline'] }}</p>@endif
      <div class="meta">
        <span class="pill ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg> Verified business</span>
        @if ($rating)
          <span class="pill"><span class="st">{!! $star !!}</span> {{ number_format($rating['avg'], 1) }} · {{ number_format($rating['count']) }} {{ $rating['count'] === 1 ? 'review' : 'reviews' }}</span>
        @endif
      </div>
      <p class="thanks">Thank you for visiting! Your review helps us grow.</p>
    </header>

    @if (! $links)
      <section><p class="empty">Links are coming soon.</p></section>
    @endif

    @if ($links)
      <section class="social">
        <h2>Review &amp; follow us</h2>
        <nav class="icons" aria-label="Review and follow {{ $b['name'] }}">
          @foreach ($links as $l)
            @php $t = $tint[$l['key']] ?? '#64748b'; @endphp
            <a class="tile" href="{{ $l['href'] }}" data-link="{{ $l['key'] }}" @if ($external($l)) target="_blank" @endif rel="noopener" title="{{ $l['label'] }}">
              <span class="icon {{ $t === 'none' ? 'bare' : '' }} {{ in_array($l['key'], $squareIcon, true) ? 'sq' : '' }}" @if ($t !== 'none') style="background:{{ $t }}" @endif>{!! $icons[$l['key']] ?? '' !!}</span>
              <span class="name">{{ $l['label'] }}</span>
              @if ($l['key'] === 'GOOGLE')<span class="stars" aria-hidden="true">{!! str_repeat($star, 5) !!}</span>@endif
            </a>
          @endforeach
        </nav>
        <p class="hint">Tap to call, chat, review or follow us</p>
      </section>
    @endif

    <footer>Powered by <a href="{{ config('frontend.origin') }}" rel="noopener">Markkito</a></footer>
  </div>

  <script>
    (function () {
      var slug = @json($slug);
      document.querySelectorAll("[data-link]").forEach(function (a) {
        a.addEventListener("click", function () {
          try {
            fetch("/api/v1/one-review/" + encodeURIComponent(slug) + "/tap", {
              method: "POST", keepalive: true,
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ link: a.dataset.link }),
            }).catch(function () {});
          } catch (e) {}
        });
      });
    })();
  </script>
</body>
</html>
