{{-- A dealer's NFC Tags tab: read a tag (its link, and the board's number,
     status and shop when it holds an MK board), write a board's link to a
     tag, or write any link. Web NFC works in Chrome on Android; the buttons
     are pages/dashboard.js + lib/nfc.js. --}}
<div class="space-y-4" data-nfc-tools>
  <p class="hidden rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800" data-nfc-unsupported>
    NFC works in <b>Chrome on an Android phone</b> with NFC turned on. Open this page there to read or write tags.
  </p>

  <p class="hidden items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800" data-nfc-ready>
    <x-icon name="check-circle-2" :size="15" /> NFC is ready. While this page is open, a tag held to the phone won't open its link.
  </p>

  <div class="card p-4">
    <p class="flex items-center gap-2 font-bold text-ink-900"><x-icon name="search" :size="16" class="text-brand-600" /> Read a tag</p>
    <p class="mb-3 mt-0.5 text-xs text-ink-500">See what's on an NFC tag. If it holds a Markkito board, you also see its number, status and shop.</p>
    <button type="button" class="btn-primary w-full py-2.5 sm:w-auto sm:px-5" data-nfc-read><x-icon name="radio" :size="15" /> Read NFC tag</button>
  </div>

  <form class="card p-4" data-nfc-write-board>
    <p class="flex items-center gap-2 font-bold text-ink-900"><x-icon name="qr-code" :size="16" class="text-brand-600" /> Write a QR board to a tag</p>
    <p class="mb-3 mt-0.5 text-xs text-ink-500">The tag opens the same link as the printed QR, so tapping it works just like scanning the board.</p>
    <div data-nfc-board-error></div>
    <label class="mb-1 block text-xs font-semibold text-ink-700" for="nfc-code">QR board number</label>
    <div class="flex flex-col gap-2 sm:flex-row">
      <input id="nfc-code" name="code" class="input font-mono uppercase" placeholder="MK-100065" list="nfc-codes" autocomplete="off" required />
      <button class="btn-primary whitespace-nowrap px-5 py-2.5" data-submit><x-icon name="radio" :size="15" /> Write NFC</button>
    </div>
    <datalist id="nfc-codes">
      @foreach ($nfcCodes ?? [] as $code)
        <option value="{{ $code }}"></option>
      @endforeach
    </datalist>
  </form>

  <form class="card p-4" data-nfc-write-link>
    <p class="flex items-center gap-2 font-bold text-ink-900"><x-icon name="link-2" :size="16" class="text-brand-600" /> Write a link to a tag</p>
    <p class="mb-3 mt-0.5 text-xs text-ink-500">Any web address: a shop's website, Google review link, Instagram, WhatsApp chat…</p>
    <div data-nfc-link-error></div>
    <label class="mb-1 block text-xs font-semibold text-ink-700" for="nfc-link">Link</label>
    <div class="flex flex-col gap-2 sm:flex-row">
      <input id="nfc-link" name="link" type="text" inputmode="url" class="input" placeholder="https://…" autocomplete="off" required />
      <button class="btn-primary whitespace-nowrap px-5 py-2.5" data-submit><x-icon name="radio" :size="15" /> Write NFC</button>
    </div>
  </form>
</div>
