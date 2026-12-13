import { api, errorMessage } from "../lib/api";
import { downloadDataUrl, renderQrDataUrl } from "../lib/channels";
import { zip } from "../lib/zip";
import { icon } from "../lib/icons";
import { $, $$, esc as escHtml, openModal, pageData } from "../lib/ui";
import { showError } from "../lib/widgets";

// The "Multi QR" section of a business's Manage page
// (pages/dashboard/sections/multi-qr.blade.php): one of the QR boards already
// in the system for each link — assigned, changed or removed here — each
// downloaded as a picture ready to print: the link's icon, what it's for,
// the code and the business's name.

const biz = pageData("manage-data");
const data = pageData("multi-qr-data");
const root = $("[data-multi-qr]");

const W = 1080;
const H = 1350;
const FONT = "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

// The icon's SVG placed in a box, keeping its own viewBox.
function placeIcon(svg, x, y, size) {
  return svg
    .replace(/^<svg\b/, `<svg x="${x}" y="${y}" width="${size}" height="${size}"`)
    .replace(/\saria-hidden="true"/g, "")
    .replace(/\sclass="[^"]*"/, "");
}

// The printable picture as an SVG: a card with the link's icon, headline,
// QR code and the business's name.
async function cardSvg(item) {
  const qr = await renderQrDataUrl(item.board.url, 1024);
  const bare = !item.colors.length;
  const colors = bare ? ["#ffffff"] : item.colors;
  const accent = bare ? "#0f172a" : colors[colors.length > 2 ? Math.floor(colors.length * 0.6) : colors.length - 1];
  const stops = colors.map((c, i) => `<stop offset="${colors.length === 1 ? 0 : i / (colors.length - 1)}" stop-color="${c}"/>`).join("");
  const iconBox = 170;
  const ix = (W - iconBox) / 2;
  const inner = bare ? 120 : 104;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0">${stops}</linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="56" fill="none" stroke="${accent}" stroke-width="10"/>
  <rect x="${ix}" y="80" width="${iconBox}" height="${iconBox}" rx="44" fill="${bare ? "#ffffff" : "url(#g)"}" ${bare ? 'stroke="#e5e7eb" stroke-width="4"' : ""}/>
  ${placeIcon(item.icon, ix + (iconBox - inner) / 2, 80 + (iconBox - inner) / 2, inner)}
  <text x="${W / 2}" y="335" text-anchor="middle" font-family="${FONT}" font-size="60" font-weight="800" fill="#111827">${esc(item.headline)}</text>
  <image x="${(W - 760) / 2}" y="380" width="760" height="760" href="${qr}"/>
  <text x="${W / 2}" y="1210" text-anchor="middle" font-family="${FONT}" font-size="50" font-weight="700" fill="#111827">${esc(biz.name)}</text>
  <text x="${W / 2}" y="1268" text-anchor="middle" font-family="${FONT}" font-size="32" fill="#6b7280">Scan with your phone camera · ${esc(item.board.code)}</text>
</svg>`;
}

async function cardPng(item) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await cardSvg(item))}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  canvas.getContext("2d").drawImage(img, 0, 0, W, H);
  return canvas.toDataURL("image/png");
}

const fileName = (item) => `${biz.slug}-${item.key.toLowerCase()}-${item.board.code}.png`;

function dataUrlBytes(dataUrl) {
  const bin = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// Write NFC: a popup asks for an NFC tag, notices it on its own when it's
// held to the phone, writes the link on it and says when it's done. Web NFC
// works in Chrome on Android; elsewhere the popup says so.
function writeNfc(item) {
  const controller = new AbortController();
  const modal = openModal(`Write ${item.label} to NFC`, "", { onClose: () => controller.abort() });
  const show = (tone, iconName, title, text, again = false) => {
    const tint = { wait: "bg-brand-50 text-brand-600", ok: "bg-green-50 text-green-600", bad: "bg-red-50 text-red-600" }[tone];
    modal.body.innerHTML = `<div class="flex flex-col items-center py-4 text-center">
        <span class="grid h-20 w-20 place-items-center rounded-full ${tint} ${tone === "wait" ? "animate-pulse" : ""}">${icon(iconName, { size: 36 })}</span>
        <p class="mt-4 text-lg font-bold text-ink-900" data-nfc-title>${escHtml(title)}</p>
        <p class="mt-1 max-w-sm text-sm text-ink-500">${text}</p>
        <p class="mt-3 max-w-full truncate rounded-lg bg-gray-50 px-3 py-1.5 font-mono text-xs text-ink-600">${escHtml(item.href)}</p>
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
      await new window.NDEFReader().write({ records: [{ recordType: "url", data: item.href }] }, { signal: controller.signal });
      show("ok", "check-circle-2", "NFC tag written", `Done! Tapping this tag now opens your <b>${escHtml(item.label)}</b> link.`, true);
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

if (root && data) {
  $$("[data-qr-item]", root).forEach((card) => {
    const item = data.items[Number(card.dataset.qrItem)];
    if (!item) return;
    const form = $("[data-assign]", card);
    const error = $("[data-assign-error]", card);

    if (item.board) {
      renderQrDataUrl(item.board.url, 400).then((url) => {
        $("[data-qr]", card).src = url;
      });
      $("[data-download]", card)?.addEventListener("click", async (e) => {
        const button = e.currentTarget;
        button.disabled = true;
        try {
          downloadDataUrl(await cardPng(item), fileName(item));
        } finally {
          button.disabled = false;
        }
      });
      // Change code: shows the box to type or pick the new code.
      $("[data-change]", card)?.addEventListener("click", () => {
        form.classList.toggle("hidden");
        if (!form.classList.contains("hidden")) $("input", form).focus();
      });
    }

    $("[data-write-nfc]", card)?.addEventListener("click", () => writeNfc(item));

    // Assigns a code to the link, or changes its code.
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError(error, "");
      const button = $('button[type="submit"]', form);
      button.disabled = true;
      try {
        await api.put(`/businesses/${biz.id}/multi-qr`, { link: item.key, code: $("input", form).value });
        window.location.reload();
      } catch (err) {
        showError(error, errorMessage(err));
        button.disabled = false;
      }
    });

    $("[data-unassign]", card)?.addEventListener("click", async (e) => {
      const button = e.currentTarget;
      if (!window.confirm(`Take QR code ${item.board.code} off ${item.label}? It stays with you as a spare code.`)) return;
      button.disabled = true;
      try {
        await api.delete(`/businesses/${biz.id}/multi-qr/${item.key.toLowerCase()}`);
        window.location.reload();
      } catch (err) {
        showError(error, errorMessage(err));
        button.disabled = false;
      }
    });
  });

  $("[data-download-all]", root)?.addEventListener("click", async (e) => {
    const button = e.currentTarget;
    const label = $("span", button);
    button.disabled = true;
    label.textContent = "Preparing…";
    try {
      const files = [];
      for (const item of data.items.filter((i) => i.board)) {
        files.push({ name: fileName(item), data: dataUrlBytes(await cardPng(item)) });
      }
      const url = URL.createObjectURL(zip(files));
      downloadDataUrl(url, `${biz.slug}-qr-codes.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      button.disabled = false;
      label.textContent = "Download all";
    }
  });
}
