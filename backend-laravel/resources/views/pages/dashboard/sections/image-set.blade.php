{{-- One of the website's own photo sets (the slider, or Our Gallery) —
     separate from the listing's Photos and from each other. Every change
     saves straight away and the website shows it on its next visit, with
     no rebuild or publish needed. Wired up in resources/js/pages/manage.js.
     Expects $title, $blurb, $empty and $hint from the include. --}}
@php
    $kind = $imageSet['kind'] ?? 'slider';
    $images = $imageSet['images'] ?? [];
    $max = $imageSet['max'] ?? 8;
    $isSlider = $kind === 'slider';
    $setData = ['kind' => $kind, 'images' => $images, 'max' => $max, 'categories' => $imageSet['categories'] ?? []];
    // How this slider moves on the website (auto on, and its pace).
    $move = $imageSet['settings'] ?? ['auto' => true, 'seconds' => $kind === 'gallery' ? 3 : null];
    $secondsChoices = [2, 3, 4, 5, 6, 8, 10, 15];
@endphp
<div class="space-y-4">
  <form class="card p-5" data-slider-settings>
    <p class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="play" :size="16" class="text-brand-600" /> {{ $kind === 'gallery' ? 'Gallery movement' : 'Slider movement' }}</p>
    <p class="mt-0.5 mb-3 text-xs text-ink-500">{{ $kind === 'gallery' ? 'The gallery photos move along by themselves. Visitors can still swipe them.' : 'The photos at the top of your website change by themselves.' }} It pauses while someone points at it.</p>
    <div class="flex flex-wrap items-end gap-3">
      <label class="flex items-center gap-2 text-sm font-semibold text-ink-800">
        <input type="checkbox" name="auto" class="h-4 w-4 rounded border-gray-300 text-brand-600" @checked($move['auto']) />
        Move automatically
      </label>
      <label class="text-xs font-semibold text-ink-700">
        <span class="mb-1 block">Each photo shows for</span>
        <select name="seconds" class="input py-2 text-sm" @disabled(! $move['auto'])>
          @if ($kind !== 'gallery')
            <option value="" @selected($move['seconds'] === null)>Usual speed</option>
          @endif
          @foreach ($secondsChoices as $s)
            <option value="{{ $s }}" @selected($move['seconds'] === $s)>{{ $s }} seconds</option>
          @endforeach
        </select>
      </label>
      @if ($kind === 'gallery')
        <label class="text-xs font-semibold text-ink-700">
          <span class="mb-1 block">Photos at a time on phones</span>
          <select name="perView" class="input py-2 text-sm">
            @foreach ([1, 2, 3, 4] as $n)
              <option value="{{ $n }}" @selected(($move['perView'] ?? 3) === $n)>{{ $n }} {{ $n === 1 ? 'photo' : 'photos' }}</option>
            @endforeach
          </select>
        </label>
      @endif
      <button class="btn-primary px-4 py-2" data-save>Save</button>
    </div>
    @if ($kind === 'gallery')
      <p class="mt-2 text-[11px] text-ink-400">On computers and tablets, the gallery shows as many photos as fit across the screen.</p>
    @endif
  </form>
  @if ($kind === 'gallery')
    {{-- The section's name on the website: "Our Gallery" unless renamed. --}}
    <form class="card p-5" data-gallery-title-form>
      <label for="gallery-title" class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="pencil" :size="16" class="text-brand-600" /> Section name</label>
      <p class="mt-0.5 mb-3 text-xs text-ink-500">The heading of this section on your website, e.g. “Our Work” or “Our Shop”. Leave it empty for “Our Gallery”.</p>
      <div class="flex gap-2">
        <input id="gallery-title" name="title" type="text" maxlength="60" value="{{ $imageSet['title'] ?? 'Our Gallery' }}" placeholder="Our Gallery" class="input flex-1" />
        <button class="btn-primary px-4" data-save>Save</button>
      </div>
    </form>
  @endif
  <div class="card p-5">
    <h3 class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="image" :size="16" class="text-brand-600" /> {{ $title }}</h3>
    <p class="mt-0.5 mb-3 text-xs text-ink-500">{{ $blurb }} Up to {{ $max }}, kept separate from your Photos. Changes show on your website straight away.</p>
    @if (count($images) > 0)
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        @foreach ($images as $i => $img)
          @php
              $url = is_array($img) ? ($img['url'] ?? '') : $img;
              $caption = is_array($img) ? ($img['caption'] ?? '') : '';
              $isVideo = is_array($img) && ($img['type'] ?? '') === 'video';
              $slideCategory = is_array($img) ? ($img['category'] ?? '') : '';
          @endphp
          <div class="overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
            <div class="relative aspect-video">
              @if ($isVideo)
                <video src="{{ $url }}" class="h-full w-full object-cover" muted loop playsinline autoplay preload="metadata"></video>
              @else
                <img src="{{ $url }}" alt="Photo {{ $i + 1 }}" class="h-full w-full object-cover" />
              @endif
              <span class="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-bold text-white">{{ $i + 1 }}@if ($isVideo) · Video @endif</span>
              <div class="absolute right-2 top-2 flex gap-1">
                <button type="button" data-image-move="{{ $i }}" data-to="{{ $i - 1 }}" @disabled($i === 0) class="h-7 w-7 flex items-center justify-center rounded-full bg-white/90 text-ink-700 shadow disabled:opacity-30" title="Move earlier"><x-icon name="chevron-left" :size="14" /></button>
                <button type="button" data-image-move="{{ $i }}" data-to="{{ $i + 1 }}" @disabled($i === count($images) - 1) class="h-7 w-7 flex items-center justify-center rounded-full bg-white/90 text-ink-700 shadow disabled:opacity-30" title="Move later"><x-icon name="chevron-right" :size="14" /></button>
              </div>
            </div>
            {{-- The caption shown with the photo on your website. --}}
            <p class="truncate border-t border-gray-200 bg-white px-2.5 py-1.5 text-xs {{ $caption !== '' ? 'font-medium text-ink-700' : 'italic text-ink-400' }}" title="{{ $caption }}">{{ $caption !== '' ? $caption : 'No caption' }}</p>
            @if ($isSlider && $slideCategory !== '')
              <p class="truncate border-t border-gray-200 bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700" title="Tapping it shows these products">Opens: {{ $slideCategory }}</p>
            @endif
            {{-- Edit: change the photo and its caption, in the same place. --}}
            <div class="grid grid-cols-2 divide-x divide-gray-200 border-t border-gray-200">
              <button type="button" data-image-edit="{{ $i }}" class="flex items-center justify-center gap-1.5 bg-white py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50">
                <x-icon name="pencil" :size="13" /> Edit
              </button>
              <button type="button" data-image-remove="{{ $i }}" class="flex items-center justify-center gap-1.5 bg-white py-2 text-xs font-semibold text-red-600 hover:bg-red-50">
                <x-icon name="trash-2" :size="13" /> Remove
              </button>
            </div>
          </div>
        @endforeach
      </div>
    @else
      <p class="text-sm text-ink-500">{{ $empty }}</p>
    @endif
  </div>

  @if (count($images) < $max)
    <div class="card p-5 space-y-3">
      <h3 class="font-bold text-ink-900 flex items-center gap-1.5"><x-icon name="plus" :size="16" class="text-brand-600" /> {{ $isSlider ? 'Add photos or videos' : 'Add photos' }}</h3>
      <label class="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 px-4 py-8 text-sm font-semibold text-ink-500 hover:border-brand-400 hover:text-brand-600" data-image-drop>
        <x-icon name="upload" :size="20" />
        <span data-image-label>{{ $isSlider ? 'Upload photos or videos' : 'Upload photos' }}</span>
        <span class="text-xs font-normal text-ink-400">PNG, JPG, GIF or WebP{{ $isSlider ? ', or an MP4 / WebM video up to 30MB (it plays silently on a loop)' : '' }}. {{ $hint }} You can type a caption for each before they are added.</span>
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp{{ $isSlider ? ',video/mp4,video/webm' : '' }}" multiple class="hidden" data-image-upload />
      </label>
    </div>
  @endif
</div>
<script type="application/json" id="image-set-data">@json($setData)</script>
