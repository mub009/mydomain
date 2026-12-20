import QRCode from "qrcode";

// Review/contact destinations a QR board can send a scan to.

// The two Markkito destinations are built from the listing's slug, so they
// work the moment a business exists — nothing for the shop to set up first.
export const MARKKITO_CHANNELS = ["MARKKITO_REVIEW", "MARKKITO"];

// Destination options offered in the QR "purpose" dropdowns.
export const REVIEW_CHANNELS = [
  { value: "GOOGLE", label: "Google review" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "YOUTUBE", label: "YouTube" },
  { value: "WEBSITE", label: "Website" },
  { value: "DIRECTIONS", label: "Directions to shop" },
  // The business's own review pages — when it has those features.
  { value: "AI_REVIEW", label: "AI Google Review page" },
  { value: "ONE_REVIEW", label: "One Review page" },
  { value: "MARKKITO_REVIEW", label: "Markkito review" },
  { value: "MARKKITO", label: "Markkito business page" },
];

// Links a board can also be set to from Multi QR (the business's contacts
// and other social media), named wherever boards are listed.
const MULTI_QR_CHANNELS = {
  SAVE: "Save contact",
  WHATSAPP: "WhatsApp",
  EMAIL: "Email",
  TIKTOK: "TikTok",
  X: "X (Twitter)",
  LINKEDIN: "LinkedIn",
  SNAPCHAT: "Snapchat",
  THREADS: "Threads",
  PINTEREST: "Pinterest",
  TELEGRAM: "Telegram",
};

export const CHANNEL_LABELS = { ...Object.fromEntries(REVIEW_CHANNELS.map((c) => [c.value, c.label])), ...MULTI_QR_CHANNELS };

// A printed board encodes this short URL. The server resolves it to the
// shop's own link for the board's platform and records the scan.
// It's on the QR domain (mydomainbook.com), set on the page by the server.
export function boardUrl(code) {
  const origin = document.querySelector('meta[name="qr-origin"]')?.content || window.location.origin;
  return `${origin}/r/q/${code}`;
}

// A clear QR: medium error correction keeps it to 29×29 squares (bigger and
// easier to scan than high's 37×37, still readable with 15% scuffed), with
// the standard 4-square white border.
export function renderQrDataUrl(text, width = 640) {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 4,
    width,
    color: { dark: "#000000", light: "#ffffff" },
  });
}

// A board's QR with its number (MK-100065) written small in the white border
// under the squares (no extra space), as a PNG data URL,
// so a shop can still type the number in if the camera struggles.
export async function renderBoardQrDataUrl(code, width = 740) {
  const qr = await renderQrDataUrl(boardUrl(code), width);
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qr;
  });
  // The border is 4 squares of the 37 across; the number sits in its middle.
  const border = (width * 4) / 37;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, width, width);
  ctx.fillStyle = "#000000";
  ctx.font = `bold ${Math.round(width * 0.046)}px ui-sans-serif, system-ui, Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(code, width / 2, width - border / 2);
  return canvas.toDataURL("image/png");
}

// Board wording follows its purpose, so a customer knows what they'll get.
export function boardHeadline(channel) {
  if (!channel || channel === "GOOGLE") return "Scan to review us";
  if (channel === "WEBSITE") return "Scan to visit our website";
  if (channel === "DIRECTIONS") return "Scan for directions to our shop";
  return `Scan to find us on ${CHANNEL_LABELS[channel]}`;
}

export function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

export function channelOptions(selected = "", { emptyLabel = "My default channel" } = {}) {
  return `<option value="">${emptyLabel}</option>${REVIEW_CHANNELS.map(
    (c) => `<option value="${c.value}" ${c.value === selected ? "selected" : ""}>${c.label}</option>`,
  ).join("")}`;
}
