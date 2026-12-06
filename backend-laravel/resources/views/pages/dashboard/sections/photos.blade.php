{{-- Services: the listing's photos, shown in the website's Services section
     in this order (first uploaded first). Each has Edit (change the photo and
     its caption) and Remove; arrows change the order; Add photos takes
     several at once, each with its caption. Wired up in resources/js/pages/manage.js. --}}
@php
    $photos = array_values($biz['photos'] ?? []);
    $servicePhotos = array_map(fn ($p) => ['id' => $p['id'], 'url' => $p['url'], 'caption' => $p['caption'] ?? ''], $photos);
@endphp
<div class="space-y-4">
  <div class="card p-5">
    <h3 class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="image-plus" :size="16" class="text-brand-600" /> Services</h3>
    <p class="mt-0.5 mb-3 text-xs text-ink-500">These photos show in the Services section of your website, in this order: the first photo you upload shows first, and new ones go to the end. Use the arrows to change the order, and Edit to change a photo or its caption.</p>
    @if (count($photos) > 0)
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        @foreach ($photos as $i => $p)
          @php $caption = trim((string) ($p['caption'] ?? '')); @endphp
          <div class="overflow-hidden rounded-lg border border-gray-200 bg-gray-100" data-service-photo="{{ $p['id'] }}">
            <div class="relative aspect-[4/3]">
              <img src="{{ $p['url'] }}" alt="{{ $caption }}" class="h-full w-full object-cover" />
              <span class="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-bold text-white">{{ $i + 1 }}</span>
              <div class="absolute right-2 top-2 flex gap-1">
                <button type="button" data-service-move="{{ $i }}" data-to="{{ $i - 1 }}" @disabled($i === 0) class="h-7 w-7 flex items-center justify-center rounded-full bg-white/90 text-ink-700 shadow disabled:opacity-30" title="Move earlier"><x-icon name="chevron-left" :size="14" /></button>
                <button type="button" data-service-move="{{ $i }}" data-to="{{ $i + 1 }}" @disabled($i === count($photos) - 1) class="h-7 w-7 flex items-center justify-center rounded-full bg-white/90 text-ink-700 shadow disabled:opacity-30" title="Move later"><x-icon name="chevron-right" :size="14" /></button>
              </div>
            </div>
            <p class="truncate border-t border-gray-200 bg-white px-2.5 py-1.5 text-xs {{ $caption !== '' ? 'font-medium text-ink-700' : 'italic text-ink-400' }}" title="{{ $caption }}">{{ $caption !== '' ? $caption : 'No caption' }}</p>
            <div class="grid grid-cols-2 divide-x divide-gray-200 border-t border-gray-200">
              <button type="button" data-service-edit="{{ $i }}" class="flex items-center justify-center gap-1.5 bg-white py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50">
                <x-icon name="pencil" :size="13" /> Edit
              </button>
              <button type="button" data-service-remove="{{ $p['id'] }}" class="flex items-center justify-center gap-1.5 bg-white py-2 text-xs font-semibold text-red-600 hover:bg-red-50">
                <x-icon name="trash-2" :size="13" /> Remove
              </button>
            </div>
          </div>
        @endforeach
      </div>
    @else
      <p class="text-sm text-ink-500">No photos yet. Upload some below to show them in your Services section.</p>
    @endif
  </div>

  <div class="card p-5 space-y-3">
    <h3 class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="plus" :size="16" class="text-brand-600" /> Add photos</h3>
    <label class="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 px-4 py-8 text-sm font-semibold text-ink-500 hover:border-brand-400 hover:text-brand-600">
      <x-icon name="upload" :size="20" />
      <span>Upload photos</span>
      <span class="text-xs font-normal text-ink-400">PNG, JPG, GIF or WebP. You can type a caption for each before they are added.</span>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple class="hidden" data-service-upload />
    </label>
  </div>
</div>
<script type="application/json" id="service-photos-data">@json($servicePhotos)</script>
