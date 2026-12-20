import { icon } from "./icons";
import { $, esc, openModal } from "./ui";

// Web NFC (Chrome on Android). While a page is listening for tags, Chrome
// hands every tag held to the phone to the page; when it isn't, Android opens
// the link on the tag itself — which jumps away from the page, and a tag
// that's still on the phone after it's written opens straight away. So one
// shared listener is started (and kept running) before reading or writing,
// and tags it hears are ignored unless a Read popup is waiting for one.

let listener = null; // { reader, onTag, onError }

const supported = () => "NDEFReader" in window;

// Start listening, once per page. The first time needs a tap (the phone asks
// for NFC permission); after that it can start on its own. Throws on failure.
export async function holdTags() {
  if (!supported()) throw Object.assign(new Error("NFC not available"), { name: "NotSupportedError" });
  if (listener) return listener;
  const reader = new window.NDEFReader();
  const state = { reader, onTag: null, onError: null };
  reader.onreading = (event) => state.onTag?.(event);
  reader.onreadingerror = () => state.onError?.();
  await reader.scan();
  listener = state;
  document.dispatchEvent(new CustomEvent("nfc:listening"));
  return listener;
}

// On pages with NFC buttons: start listening straight away when the site
// already has NFC permission, so a tag held to the phone never opens its link.
export async function holdTagsIfAllowed() {
  if (!supported() || listener) return Boolean(listener);
  try {
    const status = await navigator.permissions.query({ name: "nfc" });
    if (status.state !== "granted") return false;
    await holdTags();
    return true;
  } catch {
    return false;
  }
}

export const isListening = () => Boolean(listener);

const problemText = (err, action) => {
  if (err?.name === "NotAllowedError") return "Allow NFC for this site when your phone asks, and make sure NFC is turned on in its settings.";
  if (err?.name === "NotReadableError") return "NFC is turned off or busy. Turn NFC on in your phone's settings, then try again.";
  if (err?.name === "NotSupportedError") return "This phone's NFC can't be used from the browser. Use Chrome on an Android phone with NFC.";
  return action === "write"
    ? "Keep the tag still and flat against the phone until it says done. Locked or read-only tags can't be written."
    : "Keep the tag still against the phone and try again.";
};

function popup(title, onClose) {
  const modal = openModal(title, "", { onClose });
  const show = ({ tone, iconName, heading, text, extra = "", again = null }) => {
    const tint = { wait: "bg-brand-50 text-brand-600", ok: "bg-green-50 text-green-600", bad: "bg-red-50 text-red-600" }[tone];
    modal.body.innerHTML = `<div class="flex flex-col items-center py-4 text-center">
        <span class="grid h-20 w-20 place-items-center rounded-full ${tint} ${tone === "wait" ? "animate-pulse" : ""}">${icon(iconName, { size: 36 })}</span>
        <p class="mt-4 text-lg font-bold text-ink-900" data-nfc-title>${esc(heading)}</p>
        <p class="mt-1 max-w-sm text-sm text-ink-500">${text}</p>
        <div class="mt-3 w-full" data-nfc-result>${extra}</div>
        <div class="mt-5 flex gap-2">
          ${again ? `<button type="button" class="btn-primary px-4 py-2 text-sm" data-nfc-again>${esc(again.label)}</button>` : ""}
          <button type="button" class="btn-secondary px-4 py-2 text-sm" data-close>${tone === "wait" ? "Cancel" : "Close"}</button>
        </div>
      </div>`;
    if (again) $("[data-nfc-again]", modal.body).addEventListener("click", again.run);
  };
  return { modal, show };
}

// Write NFC: a popup asks for a tag, writes the link on it when it's held to
// the phone and says when it's done. Used by Multi QR, the /qr page and a
// dealer's NFC Tags / QR Boards.
export function writeNfc({ label, url }) {
  let controller = new AbortController();
  const { show } = popup(`Write ${label} to NFC`, () => controller.abort());
  const link = `<p class="max-w-full truncate rounded-lg bg-gray-50 px-3 py-1.5 font-mono text-xs text-ink-600">${esc(url)}</p>`;

  async function start() {
    controller.abort();
    controller = new AbortController();
    const { signal } = controller;
    if (!supported()) {
      show({ tone: "bad", iconName: "alert-triangle", heading: "NFC isn't available here", text: "Open this page in <b>Chrome on an Android phone</b> with NFC turned on, then tap <b>Write NFC</b> again.", extra: link });
      return;
    }
    show({ tone: "wait", iconName: "radio", heading: "Getting NFC ready…", text: "Allow NFC if your phone asks.", extra: link });
    let reader;
    try {
      // Listening first stops the phone opening the tag's link instead.
      ({ reader } = await holdTags());
    } catch (err) {
      if (signal.aborted) return;
      show({ tone: "bad", iconName: "alert-triangle", heading: "NFC isn't ready", text: problemText(err, "write"), extra: link, again: { label: "Try again", run: start } });
      return;
    }
    if (signal.aborted) return;
    show({ tone: "wait", iconName: "radio", heading: "Put the NFC tag on your phone", text: "Hold the tag flat against the back of your phone and keep it there. It's written automatically.", extra: link });
    try {
      await reader.write({ records: [{ recordType: "url", data: url }] }, { signal, overwrite: true });
      if (signal.aborted) return;
      show({ tone: "ok", iconName: "check-circle-2", heading: "NFC tag written", text: `Done! Tapping this tag now opens <b>${esc(label)}</b>. You can take it off the phone.`, extra: link, again: { label: "Write another tag", run: start } });
    } catch (err) {
      if (signal.aborted) return;
      show({ tone: "bad", iconName: "alert-triangle", heading: "Couldn't write the tag", text: problemText(err, "write"), extra: link, again: { label: "Try again", run: start } });
    }
  }

  start();
}

// The text of one NDEF record: a link, plain text, or nothing readable.
function recordText(record) {
  try {
    if (record.recordType === "url" || record.recordType === "absolute-url") {
      return { kind: "link", value: new TextDecoder().decode(record.data) };
    }
    if (record.recordType === "text") {
      return { kind: "text", value: new TextDecoder(record.encoding || "utf-8").decode(record.data) };
    }
  } catch {
    // Unreadable record: fall through.
  }
  return { kind: "other", value: record.recordType };
}

// Read NFC: a popup waits for a tag, shows what's on it, and adds whatever
// describe(records) returns (e.g. a board's details). The tag's link is shown,
// never opened. Used by a dealer's NFC Tags tab.
export function readNfc({ describe } = {}) {
  let active = true;
  const stopWaiting = () => {
    if (listener) {
      listener.onTag = null;
      listener.onError = null;
    }
  };
  const { modal, show } = popup("Read NFC tag", () => {
    active = false;
    stopWaiting();
  });

  async function start() {
    if (!supported()) {
      show({ tone: "bad", iconName: "alert-triangle", heading: "NFC isn't available here", text: "Open this page in <b>Chrome on an Android phone</b> with NFC turned on, then tap <b>Read NFC tag</b> again." });
      return;
    }
    show({ tone: "wait", iconName: "radio", heading: "Getting NFC ready…", text: "Allow NFC if your phone asks." });
    let state;
    try {
      state = await holdTags();
    } catch (err) {
      if (!active) return;
      show({ tone: "bad", iconName: "alert-triangle", heading: "NFC isn't ready", text: problemText(err, "read"), again: { label: "Try again", run: start } });
      return;
    }
    if (!active) return;
    show({ tone: "wait", iconName: "radio", heading: "Put the NFC tag on your phone", text: "Hold the tag flat against the back of your phone. It's read automatically — its link won't open." });
    state.onError = () => {
      stopWaiting();
      show({ tone: "bad", iconName: "alert-triangle", heading: "Couldn't read the tag", text: "Keep the tag still against the phone. It may be empty in a format the phone can't read.", again: { label: "Read another tag", run: start } });
    };
    state.onTag = async (event) => {
      stopWaiting();
      const records = [...(event.message?.records ?? [])].map(recordText);
      const serial = event.serialNumber ? `<p class="mt-2 text-center text-[11px] text-ink-400">Tag ID ${esc(event.serialNumber)}</p>` : "";
      if (!records.length) {
        show({ tone: "ok", iconName: "check-circle-2", heading: "This tag is empty", text: "Nothing is written on it yet. You can write a board or a link to it.", extra: serial, again: { label: "Read another tag", run: start } });
        return;
      }
      const list = records
        .map((r) =>
          r.kind === "link"
            ? `<a href="${esc(r.value)}" target="_blank" rel="noopener" class="block break-all rounded-lg bg-gray-50 px-3 py-2 text-left font-mono text-xs text-brand-700 underline">${esc(r.value)}</a>`
            : `<p class="break-all rounded-lg bg-gray-50 px-3 py-2 text-left text-xs text-ink-700">${r.kind === "text" ? esc(r.value) : `A ${esc(r.value)} record`}</p>`,
        )
        .join("");
      show({
        tone: "ok", iconName: "check-circle-2", heading: "Tag read",
        text: records.length === 1 ? "This is on the tag:" : `${records.length} records are on the tag:`,
        extra: `<div class="space-y-2">${list}</div>${serial}`,
        again: { label: "Read another tag", run: start },
      });
      if (describe) {
        const extra = await describe(records).catch(() => "");
        const slot = $("[data-nfc-result]", modal.body);
        if (extra && slot && active) slot.insertAdjacentHTML("beforeend", `<div class="text-left">${extra}</div>`);
      }
    };
  }

  start();
}
