{{-- Multi QR (a feature the dealer gives the business, App\Support\MultiQr):
     a QR code of its own for each link the business has set up — Instagram,
     Facebook, Save Us, WhatsApp and the rest — each to download as a picture
     ready to print, with how often it was scanned. The links themselves are
     edited in Social Media and Contact. Driven by
     resources/js/pages/multi-qr-manager.js. --}}
@php $m = $multiQr ?? null; @endphp

@if (! $m)
  <p class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Could not load your QR codes.</p>
@else
  @php $items = collect($m['items']); @endphp
  <div class="space-y-5" data-multi-qr>
    @if (! $m['published'])
      <p class="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">Your QR codes start working once your listing is published. You can download and print them now.</p>
    @endif

    <div class="card p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="flex items-center gap-1.5 font-bold text-ink-900"><x-icon name="qr-code" :size="16" class="text-brand-600" /> Multi QR</h3>
          <p class="mt-0.5 max-w-2xl text-sm text-ink-500">A separate QR code for each of your links. Print the Instagram one by the counter, the WhatsApp one on your bill, the Google review one on the table — each opens straight to that link.</p>
        </div>
        @if ($items->isNotEmpty())
          <button type="button" class="btn-primary shrink-0 px-4 py-2 text-sm" data-download-all><x-icon name="download" :size="15" /> <span>Download all</span></button>
        @endif
      </div>
      <dl class="mt-4 grid grid-cols-2 gap-3 sm:max-w-sm">
        <div class="rounded-xl bg-gray-50 px-3 py-2.5">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-ink-500">QR codes</dt>
          <dd class="mt-0.5 text-xl font-bold tabular-nums text-ink-900">{{ $items->count() }}</dd>
        </div>
        <div class="rounded-xl bg-gray-50 px-3 py-2.5">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Total scans</dt>
          <dd class="mt-0.5 text-xl font-bold tabular-nums text-ink-900">{{ number_format($items->sum('scans')) }}</dd>
        </div>
      </dl>
    </div>

    @if ($items->isEmpty())
      <div class="card p-6 text-center">
        <p class="text-sm text-ink-600">No links yet. Add your Instagram, Facebook, Google review and other links in <a href="?section={{ urlencode('Social Media') }}" class="font-semibold text-brand-700 hover:underline">Social Media</a>, and your WhatsApp and email in <a href="?section=Contact" class="font-semibold text-brand-700 hover:underline">Contact</a> — each gets its own QR code here.</p>
      </div>
    @else
      <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        @foreach ($items as $i => $q)
          <li class="card flex min-w-0 flex-col p-4" data-qr-item="{{ $i }}">
            <div class="flex items-center gap-3">
              <span class="mq-icon {{ $q['tint'] === 'none' ? 'is-bare' : '' }}" @if ($q['tint'] !== 'none') style="background:{{ $q['tint'] }}" @endif>{!! $q['icon'] !!}</span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-ink-900">{{ $q['label'] }}</span>
                <span class="block truncate text-[11px] text-ink-500" title="{{ $q['href'] }}">{{ $q['key'] === 'SAVE' ? 'Saves your contact to the phone' : $q['href'] }}</span>
              </span>
              <span class="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-600">{{ number_format($q['scans']) }} {{ $q['scans'] === 1 ? 'scan' : 'scans' }}</span>
            </div>
            <div class="mt-4 flex flex-1 flex-col items-center rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-4">
              <img alt="QR code for {{ $q['label'] }}" class="h-40 w-40 rounded-lg bg-white" data-qr />
              <p class="mt-2 text-center text-sm font-semibold text-ink-800">{{ $q['headline'] }}</p>
            </div>
            <div class="mt-3 grid grid-cols-2 gap-2">
              <button type="button" class="btn-secondary justify-center px-3 py-2 text-sm" data-download><x-icon name="download" :size="15" /> Download</button>
              <button type="button" class="btn-secondary justify-center px-3 py-2 text-sm" data-copy><x-icon name="copy" :size="15" /> <span>Copy link</span></button>
            </div>
          </li>
        @endforeach
      </ul>
      <p class="text-xs text-ink-500">Each code opens your link as it is now: change a username in <a href="?section={{ urlencode('Social Media') }}" class="font-semibold text-brand-700 hover:underline">Social Media</a> and your printed codes follow. Add more links there or in <a href="?section=Contact" class="font-semibold text-brand-700 hover:underline">Contact</a> to get more codes.</p>
    @endif
  </div>
  <style>
    .mq-icon{display:inline-flex;height:40px;width:40px;flex:none;align-items:center;justify-content:center;border-radius:12px;background:#0f172a}
    .mq-icon svg{width:22px;height:22px}
    .mq-icon.is-bare{background:#fff;box-shadow:inset 0 0 0 1px #e5e7eb}
    .mq-icon.is-bare svg{width:26px;height:26px}
  </style>
  <script type="application/json" id="multi-qr-data">@json(['items' => $m['items']])</script>
@endif
