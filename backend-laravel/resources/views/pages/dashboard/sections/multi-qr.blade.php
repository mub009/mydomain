{{-- Multi QR (a feature the dealer gives the business, App\Support\MultiQr):
     one of the QR codes already generated in the system (the MK-xxxxxx
     boards) for each link the business has set up — Instagram, Facebook,
     Save Us, WhatsApp and the rest. Each link's code is assigned or changed
     here, and downloaded as a picture ready to print, with its scans. The
     links themselves are edited in Social Media and Contact. Driven by
     resources/js/pages/multi-qr-manager.js. --}}
@php $m = $multiQr ?? null; @endphp

@if (! $m)
  <p class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Could not load your QR codes.</p>
@else
  @php
      $items = collect($m['items']);
      $assigned = $items->whereNotNull('board');
      $codes = $m['codes'];
  @endphp
  <div class="space-y-5" data-multi-qr>
    @if (! $m['published'])
      <p class="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">Your QR codes start working once your listing is published. You can assign and print them now.</p>
    @endif

    <div class="card p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="flex items-center gap-1.5 font-bold text-ink-900"><x-icon name="qr-code" :size="16" class="text-brand-600" /> Multi QR</h3>
          <p class="mt-0.5 max-w-2xl text-sm text-ink-500">Give each of your links its own QR code: type the code printed on a QR sticker or board (like MK-100123), or pick one of your codes. Each opens straight to that link. To change a link's code, tap <b>Change code</b>. A link without a code can be written to an NFC tag instead: tap <b>Write NFC</b>.</p>
        </div>
        @if ($assigned->isNotEmpty())
          <button type="button" class="btn-primary shrink-0 px-4 py-2 text-sm" data-download-all><x-icon name="download" :size="15" /> <span>Download all</span></button>
        @endif
      </div>
      <dl class="mt-4 grid grid-cols-2 gap-3 sm:max-w-sm">
        <div class="rounded-xl bg-gray-50 px-3 py-2.5">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Links with a code</dt>
          <dd class="mt-0.5 text-xl font-bold tabular-nums text-ink-900">{{ $assigned->count() }} <span class="text-sm font-semibold text-ink-500">of {{ $items->count() }}</span></dd>
        </div>
        <div class="rounded-xl bg-gray-50 px-3 py-2.5">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Total scans</dt>
          <dd class="mt-0.5 text-xl font-bold tabular-nums text-ink-900">{{ number_format($assigned->sum(fn ($q) => $q['board']['scans'])) }}</dd>
        </div>
      </dl>
    </div>

    @if ($items->isEmpty())
      <div class="card p-6 text-center">
        <p class="text-sm text-ink-600">No links yet. Add your Instagram, Facebook, Google review and other links in <a href="?section={{ urlencode('Social Media') }}" class="font-semibold text-brand-700 hover:underline">Social Media</a>, and your WhatsApp and email in <a href="?section=Contact" class="font-semibold text-brand-700 hover:underline">Contact</a> — then give each one a QR code here.</p>
      </div>
    @else
      <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        @foreach ($items as $i => $q)
          @php $b = $q['board']; @endphp
          <li class="card flex min-w-0 flex-col p-4" data-qr-item="{{ $i }}">
            <div class="flex items-center gap-3">
              <span class="mq-icon {{ $q['tint'] === 'none' ? 'is-bare' : '' }}" @if ($q['tint'] !== 'none') style="background:{{ $q['tint'] }}" @endif>{!! $q['icon'] !!}</span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-ink-900">{{ $q['label'] }}</span>
                <span class="block truncate text-[11px] text-ink-500" title="{{ $q['href'] }}">{{ $q['key'] === 'SAVE' ? 'Saves your contact to the phone' : $q['href'] }}</span>
              </span>
              @if ($b)
                <span class="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-600">{{ number_format($b['scans']) }} {{ $b['scans'] === 1 ? 'scan' : 'scans' }}</span>
              @endif
            </div>

            @if ($b)
              <div class="mt-4 flex flex-1 flex-col items-center rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-4">
                <img alt="QR code {{ $b['code'] }} for {{ $q['label'] }}" class="h-40 w-40 rounded-lg bg-white" data-qr />
                <p class="mt-2 text-center text-sm font-semibold text-ink-800">{{ $q['headline'] }}</p>
                <p class="mt-0.5 font-mono text-xs font-semibold text-ink-500">{{ $b['code'] }}</p>
              </div>
              <div class="mt-3 grid grid-cols-2 gap-2">
                <button type="button" class="btn-secondary justify-center px-3 py-2 text-sm" data-download><x-icon name="download" :size="15" /> Download</button>
                <button type="button" class="btn-secondary justify-center px-3 py-2 text-sm" data-change><x-icon name="refresh-cw" :size="15" /> Change code</button>
              </div>
            @else
              <div class="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 px-3 py-6 text-center">
                <x-icon name="qr-code" :size="28" class="text-ink-300" />
                <p class="mt-1.5 text-sm font-semibold text-ink-700">No QR code yet</p>
                <p class="text-xs text-ink-500">Assign one below, or write the link to an NFC tag.</p>
                <button type="button" class="btn-secondary mt-3 px-3 py-1.5 text-sm" data-write-nfc><x-icon name="radio" :size="15" /> Write NFC</button>
              </div>
            @endif

            <form class="mt-3 space-y-2 {{ $b ? 'hidden' : '' }}" data-assign>
              <label class="block text-xs font-semibold text-ink-700" for="mq-code-{{ $i }}">{{ $b ? 'New QR code for '.$q['label'] : 'QR code for '.$q['label'] }}</label>
              <div class="flex gap-2">
                <input id="mq-code-{{ $i }}" name="code" class="input min-w-0 flex-1 font-mono uppercase" placeholder="MK-100123" list="mq-codes" autocomplete="off" required />
                <button type="submit" class="btn-primary shrink-0 px-3 py-2 text-sm">{{ $b ? 'Change' : 'Assign' }}</button>
              </div>
              <p class="text-xs text-red-700" data-assign-error hidden></p>
              @if ($b)
                <div class="flex items-center justify-between gap-2">
                  <p class="text-[11px] text-ink-500">{{ $b['code'] }} stays with you as a spare code.</p>
                  <button type="button" class="shrink-0 text-xs font-semibold text-red-700 hover:underline" data-unassign>Remove code</button>
                </div>
              @endif
            </form>
          </li>
        @endforeach
      </ul>
      <datalist id="mq-codes">
        @foreach ($codes['spare'] as $c)
          <option value="{{ $c }}">Your spare code</option>
        @endforeach
        @foreach ($codes['free'] as $c)
          <option value="{{ $c }}">Free code</option>
        @endforeach
      </datalist>
      <p class="text-xs text-ink-500">Each code opens your link as it is now: change a username in <a href="?section={{ urlencode('Social Media') }}" class="font-semibold text-brand-700 hover:underline">Social Media</a> and your printed codes follow. Add more links there or in <a href="?section=Contact" class="font-semibold text-brand-700 hover:underline">Contact</a>.</p>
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
