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

// Read NFC: a popup waits for a tag, reads what's on it and passes the records
// to describe(), which returns extra HTML (e.g. a board's details), possibly
// after a lookup. Used by a dealer's NFC Tags tab.
export function readNfc({ describe } = {}) {
  const controller = new AbortController();
  const modal = openModal("Read NFC tag", "", { onClose: () => controller.abort() });
  const shell = (tone, iconName, title, text, extra = "", again = false) => {
    const tint = { wait: "bg-brand-50 text-brand-600", ok: "bg-green-50 text-green-600", bad: "bg-red-50 text-red-600" }[tone];
    modal.body.innerHTML = `<div class="flex flex-col items-center py-4 text-center">
        <span class="grid h-20 w-20 place-items-center rounded-full ${tint} ${tone === "wait" ? "animate-pulse" : ""}">${icon(iconName, { size: 36 })}</span>
        <p class="mt-4 text-lg font-bold text-ink-900" data-nfc-title>${esc(title)}</p>
        <p class="mt-1 max-w-sm text-sm text-ink-500">${text}</p>
        <div class="mt-3 w-full text-left" data-nfc-result>${extra}</div>
        <div class="mt-5 flex gap-2">
          ${again ? '<button type="button" class="btn-primary px-4 py-2 text-sm" data-nfc-again>Read another tag</button>' : ""}
          <button type="button" class="btn-secondary px-4 py-2 text-sm" data-close>${tone === "wait" ? "Cancel" : "Close"}</button>
        </div>
      </div>`;
    $("[data-nfc-again]", modal.body)?.addEventListener("click", start);
  };

  async function start() {
    if (!("NDEFReader" in window)) {
      shell("bad", "alert-triangle", "NFC isn't available here", "Open this page in <b>Chrome on an Android phone</b> with NFC turned on, then tap <b>Read NFC tag</b> again.");
      return;
    }
    shell("wait", "radio", "Put the NFC tag on your phone", "Hold the tag flat against the back of your phone. It's read automatically.");
    const reader = new window.NDEFReader();
    const done = new AbortController();
    controller.signal.addEventListener("abort", () => done.abort());
    reader.onreadingerror = () => {
      done.abort();
      shell("bad", "alert-triangle", "Couldn't read the tag", "Keep the tag still against the phone. This tag may be empty in a format the phone can't read.", "", true);
    };
    reader.onreading = async (event) => {
      done.abort();
      const records = [...(event.message?.records ?? [])].map(recordText);
      const serial = event.serialNumber ? `<p class="mt-2 text-center text-[11px] text-ink-400">Tag ID ${esc(event.serialNumber)}</p>` : "";
      if (!records.length) {
        shell("ok", "check-circle-2", "This tag is empty", "Nothing is written on it yet. You can write a board or a link to it.", serial, true);
        return;
      }
      const list = records
        .map((r) =>
          r.kind === "link"
            ? `<a href="${esc(r.value)}" target="_blank" rel="noopener" class="block break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-brand-700 underline">${esc(r.value)}</a>`
            : `<p class="break-all rounded-lg bg-gray-50 px-3 py-2 text-xs text-ink-700">${r.kind === "text" ? esc(r.value) : `A ${esc(r.value)} record`}</p>`,
        )
        .join("");
      shell("ok", "check-circle-2", "Tag read", records.length === 1 ? "This is on the tag:" : `${records.length} records are on the tag:`, `<div class="space-y-2">${list}</div>${serial}`, true);
      if (describe) {
        const extra = await describe(records).catch(() => "");
        if (extra && $("[data-nfc-result]", modal.body)) $("[data-nfc-result]", modal.body).insertAdjacentHTML("beforeend", extra);
      }
    };
    try {
      await reader.scan({ signal: done.signal });
    } catch (err) {
      if (controller.signal.aborted || done.signal.aborted) return;
      const text = err?.name === "NotAllowedError"
        ? "Allow NFC for this site when your phone asks, and make sure NFC is turned on in its settings."
        : "The phone couldn't start reading. Check that NFC is on and try again.";
      shell("bad", "alert-triangle", "Couldn't start reading", text, "", true);
    }
  }

  start();
}
