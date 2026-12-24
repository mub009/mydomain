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
        ['key' => 'n1', 'title' => 'N1 Poster Maker', 'tag' => 'Design N1', 'note' => 'Custom rate box, gradients & frames (1080×1350)'],
        ['key' => 'n2', 'title' => 'N2 Poster Maker', 'tag' => 'Design N2', 'note' => 'Big 22K medallion with rate cards (1080×1350)'],
        ['key' => 'n3', 'title' => 'Silver Poster (N3)', 'tag' => 'Design N3', 'note' => 'Silver edition rate cards & frames (1080×1350)'],
    ];
    $whatsapp = ['d1' => 'Design 1', 'd2' => 'Design 2', 'd3' => 'Design 3', 'd4' => 'Design 4', 'normal' => 'Normal Design'];
    $videos = [
        ['key' => 'rate', 'title' => 'Daily Rate Video', 'note' => "Today's rates, animated for your WhatsApp status."],
        ['key' => 'voice', 'title' => 'Voice Over Video', 'note' => 'The rate video with your own voice recorded over it.'],
        ['key' => 'content', 'title' => 'Content Video', 'note' => 'Your offers or message as slides, then the rates.'],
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

  {{-- Poster makers --}}
  <div class="card p-5">
    <h3 class="flex items-center gap-1.5 font-bold text-ink-900"><x-icon name="image" :size="16" class="text-amber-600" /> Daily Gold Rate Posters</h3>
    <p class="mt-0.5 text-sm text-ink-500">Pick a design, choose its colours and frame, and download it in HD — with your logo, phone and today's rates.</p>
    <div class="mt-4 grid gap-4 sm:grid-cols-3">
      @foreach ($makers as $m)
        <div class="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div class="aspect-[4/5] bg-gray-100"><img alt="{{ $m['title'] }}" class="h-full w-full object-cover" data-thumb="{{ $m['key'] }}" /></div>
          <div class="flex flex-1 flex-col gap-1 border-t border-gray-100 p-3">
            <span class="w-fit rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{{ $m['tag'] }}</span>
            <p class="font-semibold text-ink-900">{{ $m['title'] }}</p>
            <p class="flex-1 text-xs text-ink-500">{{ $m['note'] }}</p>
            <button type="button" class="btn-primary mt-2 w-full px-3 py-1.5 text-xs" data-open-maker="{{ $m['key'] }}"><x-icon name="palette" :size="13" /> Open maker</button>
          </div>
        </div>
      @endforeach
    </div>
  </div>

  {{-- WhatsApp designs --}}
  <div class="card p-5">
    <h3 class="flex items-center gap-1.5 font-bold text-ink-900"><x-icon name="message-circle" :size="16" class="text-green-600" /> WhatsApp designs</h3>
    <p class="mt-0.5 text-sm text-ink-500">Square posters ready in one tap. Share straight to WhatsApp, or download.</p>
    <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
      @foreach ($whatsapp as $key => $label)
        <button type="button" class="group overflow-hidden rounded-xl border border-gray-200 bg-white text-left hover:border-green-400" data-open-whatsapp="{{ $key }}">
          <div class="aspect-square bg-gray-100"><img alt="{{ $label }}" class="h-full w-full object-cover" data-thumb="{{ $key }}" /></div>
          <span class="flex items-center justify-center gap-1.5 bg-green-600 px-2 py-2 text-xs font-semibold text-white group-hover:bg-green-700"><x-icon name="message-circle" :size="13" /> {{ $label }}</span>
        </button>
      @endforeach
    </div>
  </div>

  {{-- Simple poster maker --}}
  <div class="card p-5">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div class="w-full shrink-0 overflow-hidden rounded-xl border border-gray-200 sm:w-36"><img alt="Simple poster" class="aspect-[4/5] w-full object-cover" data-thumb="simple" /></div>
      <div class="flex-1">
        <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Custom poster</span>
        <h3 class="mt-1 font-bold text-ink-900">Simple Poster Maker</h3>
        <p class="mt-0.5 text-sm text-ink-500">Pick your colours and font, write your own headline and message, and download it in HD.</p>
        <button type="button" class="btn-primary mt-3 px-4 py-2 text-sm" data-open-maker="simple"><x-icon name="sparkles" :size="14" /> Make a poster</button>
      </div>
    </div>
  </div>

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

  {{-- Status videos --}}
  <div class="card p-5">
    <h3 class="flex items-center gap-1.5 font-bold text-ink-900"><x-icon name="video" :size="16" class="text-amber-600" /> Daily Status Video</h3>
    <p class="mt-0.5 text-sm text-ink-500">Short 9:16 videos for your WhatsApp or Instagram status, made in your browser.</p>
    <div class="mt-4 grid gap-4 sm:grid-cols-3">
      @foreach ($videos as $v)
        <div class="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div class="relative h-80 bg-gray-900">
            <img alt="{{ $v['title'] }}" class="h-full w-full object-contain" data-thumb="video-{{ $v['key'] }}" />
            <span class="absolute inset-0 flex items-center justify-center"><span class="flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-white"><x-icon name="play" :size="24" fill="currentColor" /></span></span>
          </div>
          <div class="flex flex-1 flex-col gap-1 border-t border-gray-100 p-3">
            <p class="font-semibold uppercase text-ink-900">{{ $v['title'] }}</p>
            <p class="flex-1 text-xs text-ink-500">{{ $v['note'] }}</p>
            <button type="button" class="btn-primary mt-2 w-full px-3 py-1.5 text-xs" data-open-video="{{ $v['key'] }}"><x-icon name="play" :size="13" /> Play Video</button>
          </div>
        </div>
      @endforeach
    </div>
  </div>
</div>
<script type="application/json" id="gold-posters-data">@json($gold)</script>
