import { icon } from "./icons";
import { $, esc, openModal } from "./ui";

// Write NFC: a popup asks for an NFC tag, notices it on its own when it's
// held to the phone, writes the link on it and says when it's done. Web NFC
// works in Chrome on Android; elsewhere the popup says so.
// Used by Multi QR (a link's address) and the /qr page (a board's address).
export function writeNfc({ label, url }) {
  const controller = new AbortController();
  const modal = openModal(`Write ${label} to NFC`, "", { onClose: () => controller.abort() });
  const show = (tone, iconName, title, text, again = false) => {
    const tint = { wait: "bg-brand-50 text-brand-600", ok: "bg-green-50 text-green-600", bad: "bg-red-50 text-red-600" }[tone];
    modal.body.innerHTML = `<div class="flex flex-col items-center py-4 text-center">
        <span class="grid h-20 w-20 place-items-center rounded-full ${tint} ${tone === "wait" ? "animate-pulse" : ""}">${icon(iconName, { size: 36 })}</span>
        <p class="mt-4 text-lg font-bold text-ink-900" data-nfc-title>${esc(title)}</p>
        <p class="mt-1 max-w-sm text-sm text-ink-500">${text}</p>
        <p class="mt-3 max-w-full truncate rounded-lg bg-gray-50 px-3 py-1.5 font-mono text-xs text-ink-600">${esc(url)}</p>
        <div class="mt-5 flex gap-2">
          ${again ? '<button type="button" class="btn-primary px-4 py-2 text-sm" data-nfc-again>Write another tag</button>' : ""}
          <button type="button" class="btn-secondary px-4 py-2 text-sm" data-close>${tone === "wait" ? "Cancel" : "Close"}</button>
        </div>
      </div>`;
    $("[data-nfc-again]", modal.body)?.addEventListener("click", start);
  };

  async function start() {
    if (!("NDEFReader" in window)) {
      show("bad", "alert-triangle", "NFC isn't available here", "Open this page in <b>Chrome on an Android phone</b> with NFC turned on, then tap <b>Write NFC</b> again.");
      return;
    }
    show("wait", "radio", "Put the NFC tag on your phone", "Hold the tag flat against the back of your phone. It's detected and written automatically.");
    try {
      await new window.NDEFReader().write({ records: [{ recordType: "url", data: url }] }, { signal: controller.signal });
      show("ok", "check-circle-2", "NFC tag written", `Done! Tapping this tag now opens <b>${esc(label)}</b>.`, true);
    } catch (err) {
      if (controller.signal.aborted) return;
      const text = err?.name === "NotAllowedError"
        ? "Allow NFC for this site when your phone asks, and make sure NFC is turned on in its settings."
        : "Keep the tag still against the phone until it's done. Locked or full tags can't be written.";
      show("bad", "alert-triangle", "Couldn't write the tag", text, true);
    }
  }

  start();
}
