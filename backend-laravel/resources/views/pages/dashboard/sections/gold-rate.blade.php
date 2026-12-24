{{-- Gold Rate (a feature the dealer gives the business): the business's gold
     rate page. Today's rates (editable for the day), ready-made poster makers
     (N1, N2, Silver N3), one-tap WhatsApp designs, a simple poster maker, the
     posters the admin designed for this business, and daily status videos.
     Everything is drawn in the browser: resources/js/pages/gold-posters.js with
     resources/js/lib/gold-studio.js (and gold-rate-render.js for the admin's
     posters). --}}
@php
    use Illuminate\Support\Carbon;
    $gold = $goldRate ?? ['templates' => [], 'rates' => [], 'updatedAt' => null, 'business' => null];
    $makers = [
        ['key' => 'n1', 'title' => 'N1 Poster Maker', 'tag' => 'Design N1', 'note' => 'Custom Rate Box, Gradients & Frames (1080x1350)',
         'icon' => 'crown', 'iconClass' => 'text-amber-300', 'badge' => 'bg-amber-400 text-ink-900', 'bg' => 'linear-gradient(115deg,#4a0a12,#8b1a1a 55%,#a11d1d)'],
        ['key' => 'n2', 'title' => 'N2 Poster Maker', 'tag' => 'Design N2', 'note' => 'Custom Rate Box, Gradients & Frames (1080x1350)',
         'icon' => 'crown', 'iconClass' => 'text-amber-300', 'badge' => 'bg-amber-400 text-ink-900', 'bg' => 'linear-gradient(115deg,#4c1d95,#2563eb 50%,#38bdf8)'],
        ['key' => 'n3', 'title' => 'Silver Poster (N3)', 'tag' => 'Silver Design N3', 'note' => 'Silver Edition Rate Cards & Frames (1080x1350)',
         'icon' => 'gem', 'iconClass' => 'text-white', 'badge' => 'bg-white text-ink-900', 'bg' => 'linear-gradient(115deg,#1f2937,#4b5563 40%,#9ca3af 60%,#374151)'],
    ];
    $whatsapp = [
        'd1' => ['label' => 'Design 1', 'bg' => '#111827', 'glow' => '#111827'],
        'd2' => ['label' => 'Design 2', 'bg' => '#c0392b', 'glow' => '#c0392b'],
        'd3' => ['label' => 'Design 3', 'bg' => '#4f3bd9', 'glow' => '#4f3bd9'],
        'd4' => ['label' => 'Design 4', 'bg' => '#6b3f86', 'glow' => '#6b3f86'],
        'normal' => ['label' => 'Normal Design', 'bg' => '#16a34a', 'glow' => '#16a34a'],
    ];
    $videos = [
        ['key' => 'rate', 'word' => 'Daily Rate', 'note' => "Today's rates, animated for your WhatsApp status.",
         'bg' => 'linear-gradient(115deg,#fde68a,#d4a017 55%,#b8860b)', 'border' => '#b8860b', 'text' => 'text-ink-900', 'chip' => 'bg-white/60 text-ink-900'],
        ['key' => 'voice', 'word' => 'Voice Over', 'note' => 'The rate video with your own voice recorded over it.',
         'bg' => 'linear-gradient(115deg,#34d399,#10b981 50%,#047857)', 'border' => '#059669', 'text' => 'text-white', 'chip' => 'bg-white/25 text-white'],
        ['key' => 'content', 'word' => 'Content', 'note' => 'Your offers or message as slides, then the rates.',
         'bg' => 'linear-gradient(115deg,#f472b6,#d946ef 50%,#9333ea)', 'border' => '#c026d3', 'text' => 'text-white', 'chip' => 'bg-white/25 text-white'],
    ];
@endphp
@include('pages.admin.partials.gold-rate-fonts')
<div class="space-y-5" data-gold-posters>
  <p hidden class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" data-gold-error></p>

  {{-- Today's rates --}}
  <div class="card p-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="flex items-center gap-1.5 font-bold text-ink-900"><x-icon name="coins" :size="16" class="text-amber-600" /> Today's rates</h3>
        <p class="mt-0.5 text-sm text-ink-500">
          Every poster and video on this page uses these rates, per gram.
          @if ($gold['updatedAt'])
            Markkito's rates were updated {{ Carbon::parse($gold['updatedAt'])->timezone(config('app.timezone'))->format('j M Y, g:i a') }}.
          @endif
          Change one for your shop and it stays until tomorrow.
        </p>
      </div>
      <button type="button" class="btn-secondary px-3 py-1.5 text-xs" data-reset-rates><x-icon name="rotate-ccw" :size="13" /> Use Markkito's rates</button>
    </div>
    <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5" data-rates-form>
      @foreach (['24K', '22K', '21K', '18K'] as $purity)
        <label class="rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2.5">
          <span class="text-[11px] font-semibold uppercase tracking-wide text-amber-800">{{ $purity }} gold</span>
          <span class="mt-0.5 flex items-center gap-1 text-lg font-bold text-ink-900">₹<input type="number" min="0" step="0.01" inputmode="decimal" class="w-full border-0 bg-transparent p-0 text-lg font-bold tabular-nums focus:ring-0" data-rate="{{ $purity }}" placeholder="—" /></span>
        </label>
      @endforeach
      <label class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
        <span class="text-[11px] font-semibold uppercase tracking-wide text-slate-600">Silver</span>
        <span class="mt-0.5 flex items-center gap-1 text-lg font-bold text-ink-900">₹<input type="number" min="0" step="0.01" inputmode="decimal" class="w-full border-0 bg-transparent p-0 text-lg font-bold tabular-nums focus:ring-0" data-rate="silver" placeholder="—" /></span>
      </label>
    </div>
    <label class="mt-3 inline-flex items-center gap-2 text-sm text-ink-700"><input type="checkbox" class="rounded border-gray-300 text-brand-600" data-pavan /> Also show the price of 1 pavan (8 g)</label>
  </div>

  {{-- Daily Gold Rate Posters: the poster makers, the WhatsApp designs and
       the simple poster maker, as gradient option buttons. --}}
  <section class="space-y-4" style="font-family:Poppins,Inter,sans-serif">
    <div class="flex justify-center">
      <span class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm font-semibold text-ink-900 shadow-sm"><x-icon name="image" :size="15" class="text-amber-500" /> Daily Gold Rate Posters</span>
    </div>
    <div class="grid gap-4 md:grid-cols-3">
      @foreach ($makers as $m)
        <button type="button" data-open-maker="{{ $m['key'] }}" class="group flex items-center gap-3 rounded-2xl px-4 py-4 text-left text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl" style="background:{{ $m['bg'] }}">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15"><x-icon :name="$m['icon']" :size="22" class="{{ $m['iconClass'] }}" /></span>
          <span class="min-w-0 flex-1">
            <span class="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase {{ $m['badge'] }}">{{ $m['tag'] }}</span>
            <span class="mt-1 block font-bold">{{ $m['title'] }}</span>
            <span class="block text-xs leading-snug text-white/75">{{ $m['note'] }}</span>
          </span>
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 group-hover:bg-white/30"><x-icon name="arrow-right" :size="17" /></span>
        </button>
      @endforeach
    </div>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      @foreach ($whatsapp as $key => $w)
        <button type="button" data-open-whatsapp="{{ $key }}" class="{{ $loop->last ? 'col-span-2 sm:col-span-1' : '' }} flex items-center justify-center gap-2.5 rounded-xl px-3 py-3 font-bold text-white shadow-lg transition hover:-translate-y-0.5" style="background:{{ $w['bg'] }};box-shadow:0 8px 18px -8px {{ $w['glow'] }}">
          <span class="flex h-8 w-8 items-center justify-center rounded-full bg-white/20"><x-icon name="message-circle" :size="16" /></span> {{ $w['label'] }}
        </button>
      @endforeach
    </div>
    <div class="flex justify-center">
      <button type="button" data-open-maker="simple" class="group flex w-full max-w-2xl items-center gap-3 rounded-2xl px-4 py-4 text-left text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl" style="background:linear-gradient(115deg,#065f46,#0d9488 55%,#047857)">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15"><x-icon name="wand-sparkles" :size="22" class="text-amber-300" /></span>
        <span class="min-w-0 flex-1">
          <span class="inline-block rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-ink-900">Custom - Poster</span>
          <span class="mt-1 block font-bold">Simple Poster Maker</span>
          <span class="block text-xs leading-snug text-white/75">Pick Colors, Fonts &amp; Instant HD Download</span>
        </span>
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 group-hover:bg-white/30"><x-icon name="arrow-right" :size="17" /></span>
      </button>
    </div>
  </section>

  {{-- The admin's posters for this business --}}
  @if (count($gold['templates']))
    <div class="card p-5">
      <h3 class="font-bold text-ink-900">Your posters</h3>
      <p class="mt-0.5 text-sm text-ink-500">Designed for your business by Markkito. They use Markkito's rates for today.</p>
      <div class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        @foreach ($gold['templates'] as $t)
          <div class="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div class="aspect-square bg-gray-100">
              <img src="{{ $t['thumbUrl'] }}" alt="{{ $t['name'] }}" loading="lazy" class="h-full w-full object-contain" />
            </div>
            <div class="space-y-2 border-t border-gray-100 p-3">
              <p class="truncate text-sm font-semibold text-ink-900">{{ $t['name'] }}</p>
              <button type="button" class="btn-primary w-full px-3 py-1.5 text-xs" data-download-poster="{{ $t['id'] }}"><x-icon name="download" :size="13" /> <span>Download</span></button>
            </div>
          </div>
        @endforeach
      </div>
    </div>
  @endif

  {{-- Daily Status Video --}}
  <section class="space-y-4 border-t border-gray-200 pt-6" style="font-family:Poppins,Inter,sans-serif">
    <div class="flex justify-center">
      <span class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm font-semibold text-ink-900 shadow-sm"><x-icon name="circle-play" :size="15" class="text-amber-500" /> Daily Status Video</span>
    </div>
    <div class="grid gap-4 md:grid-cols-3">
      @foreach ($videos as $v)
        <button type="button" data-open-video="{{ $v['key'] }}" title="{{ $v['note'] }}" class="flex items-center justify-center gap-3 rounded-2xl border px-4 py-4 shadow-lg transition hover:-translate-y-0.5 {{ $v['text'] }}" style="background:{{ $v['bg'] }};border-color:{{ $v['border'] }};box-shadow:0 10px 22px -12px {{ $v['border'] }}">
          <span class="flex h-10 w-10 items-center justify-center rounded-xl {{ $v['chip'] }}"><x-icon name="play" :size="16" fill="currentColor" /></span>
          <span class="text-left leading-tight">
            <span class="block text-[10px] font-bold uppercase opacity-80">Play video</span>
            <span class="block text-sm font-extrabold"><span class="uppercase">{{ $v['word'] }}</span> Video</span>
          </span>
        </button>
      @endforeach
    </div>
  </section>
</div>
<script type="application/json" id="gold-posters-data">@json($gold)</script>
