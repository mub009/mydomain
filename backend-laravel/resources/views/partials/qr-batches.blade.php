{{-- The QR Boards "Generated batches" list (a dealer's tab and the admin's):
     every "Generate boards" run, newest first, 10 a page (?bpage=), each with
     its share link and Share / Copy / Open / Print buttons. The admin also
     sees who made each batch. Buttons: lib/qr-boards.js. --}}
@php
    $batchList = $qrBatches['data'] ?? [];
    $batchMeta = $qrBatches['meta'] ?? ['page' => 1, 'totalPages' => 1, 'total' => count($batchList)];
@endphp
@if (! empty($batchList))
  <div class="card mb-4 scroll-mt-20" id="batches" data-qr-batches>
    <div class="border-b border-gray-100 p-4">
      <p class="flex items-center gap-2 font-bold text-ink-900"><x-icon name="link-2" :size="16" class="text-brand-600" /> Generated batches <span class="badge bg-gray-100 text-gray-600">{{ $batchMeta['total'] }}</span></p>
      <p class="mt-0.5 text-xs text-ink-500">Share a batch's link: whoever opens it sees every QR in the batch and can download them.</p>
    </div>
    <div class="divide-y divide-gray-100">
      @foreach ($batchList as $batch)
        @php
          $range = $batch['count'] > 1 ? "{$batch['first']} – {$batch['last']}" : $batch['first'];
          $shareText = "Markkito QR boards ({$batch['count']}): open the link to see and download each QR code";
        @endphp
        <div class="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between" data-batch="{{ $batch['batchId'] }}">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p class="font-mono text-sm font-bold text-ink-900">{{ $range }}</p>
              <span class="badge bg-gray-100 text-gray-600">{{ $batch['count'] }} {{ $batch['count'] === 1 ? 'board' : 'boards' }}</span>
              @if ($batch['assigned'] > 0)
                <span class="badge bg-emerald-50 text-emerald-700">{{ $batch['assigned'] }} active</span>
              @endif
            </div>
            <p class="mt-0.5 text-[11px] text-ink-400">
              @if (! empty($batch['batchLabel'])){{ $batch['batchLabel'] }} · @endif
              @if (! empty($batch['madeBy']))By {{ $batch['madeBy'] }} · @endif
              {{ \Illuminate\Support\Carbon::parse($batch['createdAt'])->timezone(config('app.timezone'))->format('j M Y, g:i a') }}
            </p>
            <a href="{{ $batch['shareUrl'] }}" target="_blank" rel="noopener" class="mt-0.5 block truncate font-mono text-[11px] text-brand-700 hover:underline" data-batch-url>{{ $batch['shareUrl'] }}</a>
          </div>
          <div class="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
            <button type="button" class="btn-primary px-3 py-1.5 text-xs" data-share-batch="{{ $batch['shareUrl'] }}" data-share-text="{{ $shareText }}"><x-icon name="share-2" :size="13" /> Share</button>
            <button type="button" class="btn-secondary px-3 py-1.5 text-xs" data-copy-batch="{{ $batch['shareUrl'] }}"><x-icon name="copy" :size="13" /> <span>Copy</span></button>
            <button type="button" class="btn-secondary px-3 py-1.5 text-xs" data-print-codes="{{ json_encode($batch['codes']) }}"><x-icon name="printer" :size="13" /> Print</button>
          </div>
        </div>
      @endforeach
    </div>
    <x-pager :page="$batchMeta['page']" :total-pages="$batchMeta['totalPages']" param="bpage" fragment="batches" class="mb-4" />
  </div>
@endif
