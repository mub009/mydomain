import { downloadDataUrl, renderQrDataUrl } from "../lib/channels";
import { zip } from "../lib/zip";
import { $, $$, pageData } from "../lib/ui";

// The "Multi QR" section of a business's Manage page
// (pages/dashboard/sections/multi-qr.blade.php): one QR code per link, each
// downloaded as a picture ready to print — the link's icon, what it's for,
// the code and the business's name.

const biz = pageData("manage-data");
const data = pageData("multi-qr-data");
const root = $("[data-multi-qr]");

const W = 1080;
const H = 1350;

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
  const qr = await renderQrDataUrl(item.url, 1024);
  const colors = item.colors.length ? item.colors : ["#ffffff"];
  const accent = item.colors.length ? colors[colors.length > 2 ? Math.floor(colors.length * 0.6) : colors.length - 1] : "#0f172a";
  const stops = colors.map((c, i) => `<stop offset="${colors.length === 1 ? 0 : i / (colors.length - 1)}" stop-color="${c}"/>`).join("");
  const bare = !item.colors.length;
  const iconBox = 170;
  const ix = (W - iconBox) / 2;
  const inner = bare ? 120 : 104;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0">${stops}</linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="56" fill="none" stroke="${accent}" stroke-width="10"/>
  <rect x="${ix}" y="80" width="${iconBox}" height="${iconBox}" rx="44" fill="${bare ? "#ffffff" : "url(#g)"}" ${bare ? 'stroke="#e5e7eb" stroke-width="4"' : ""}/>
  ${placeIcon(item.icon, ix + (iconBox - inner) / 2, 80 + (iconBox - inner) / 2, inner)}
  <text x="${W / 2}" y="335" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif" font-size="60" font-weight="800" fill="#111827">${esc(item.headline)}</text>
  <image x="${(W - 760) / 2}" y="380" width="760" height="760" href="${qr}"/>
  <text x="${W / 2}" y="1210" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif" font-size="50" font-weight="700" fill="#111827">${esc(biz.name)}</text>
  <text x="${W / 2}" y="1268" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif" font-size="32" fill="#6b7280">Scan with your phone camera</text>
</svg>`;
}

async function cardPng(item) {
  const svg = await cardSvg(item);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  canvas.getContext("2d").drawImage(img, 0, 0, W, H);
  return canvas.toDataURL("image/png");
}

const fileName = (item) => `${biz.slug}-${item.key.toLowerCase()}-qr.png`;

function dataUrlBytes(dataUrl) {
  const bin = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

if (root && data) {
  $$("[data-qr-item]", root).forEach((card) => {
    const item = data.items[Number(card.dataset.qrItem)];
    if (!item) return;
    renderQrDataUrl(item.url, 400).then((url) => {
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
    $("[data-copy]", card)?.addEventListener("click", async (e) => {
      const label = $("span", e.currentTarget);
      try {
        await navigator.clipboard.writeText(item.url);
        label.textContent = "Copied";
      } catch {
        label.textContent = "Copy failed";
      }
      setTimeout(() => (label.textContent = "Copy link"), 1600);
    });
  });

  $("[data-download-all]", root)?.addEventListener("click", async (e) => {
    const button = e.currentTarget;
    const label = $("span", button);
    button.disabled = true;
    label.textContent = "Preparing…";
    try {
      const files = [];
      for (const item of data.items) files.push({ name: fileName(item), data: dataUrlBytes(await cardPng(item)) });
      const url = URL.createObjectURL(zip(files));
      downloadDataUrl(url, `${biz.slug}-qr-codes.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      button.disabled = false;
      label.textContent = "Download all";
    }
  });
}
