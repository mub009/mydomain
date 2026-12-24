// The business's Gold Rate page (Manage → Gold Rate): ready-made posters and
// status videos drawn in the browser with today's rates and the business's
// own name, logo and phone. Nothing is rendered on the server.
//
//   N1 / N2 poster makers and the Silver poster (N3): 1080x1350, with a
//   choice of colours, rate-box style, frame, font and headline.
//   WhatsApp designs 1–4 and "Normal": 1080x1080 one-tap posters.
//   Simple poster maker: the business's own colours, font and message.
//   Status videos: 1080x1920 animations recorded with MediaRecorder.

export const POSTER = { width: 1080, height: 1350 };
export const SQUARE = { width: 1080, height: 1080 };
export const STORY = { width: 1080, height: 1920 };

export const GOLD_PURITIES = ["24K", "22K", "21K", "18K"];
const FINENESS = { "24K": "999", "22K": "916", "21K": "875", "18K": "750" };
export const PAVAN_GRAMS = 8;

export const FONTS = ["Poppins", "Playfair Display", "Montserrat", "Oswald", "Noto Serif", "Noto Sans Malayalam", "Roboto", "Inter"];

// Colour themes. bg is the background gradient (top → bottom), ink the main
// text, accent the gold or silver highlight.
export const THEMES = {
  maroon: { name: "Royal maroon", bg: ["#6b0f24", "#2a0410"], ink: "#fff7e0", accent: "#f6d27a", dark: "#3a0714" },
  emerald: { name: "Emerald", bg: ["#0d5c46", "#03241b"], ink: "#f3fff9", accent: "#f2cf73", dark: "#04281e" },
  midnight: { name: "Midnight blue", bg: ["#13245c", "#060b22"], ink: "#eef2ff", accent: "#f4d47c", dark: "#0a1438" },
  black: { name: "Black & gold", bg: ["#262626", "#000000"], ink: "#fffaf0", accent: "#f0c75e", dark: "#111111" },
  purple: { name: "Royal purple", bg: ["#561a70", "#1e0629"], ink: "#fbf2ff", accent: "#f6d27a", dark: "#2a0a38" },
  cream: { name: "Ivory", bg: ["#fffaf0", "#f1dcaa"], ink: "#4a2a00", accent: "#a87412", dark: "#4a2a00", light: true },
};

export const SILVER_THEMES = {
  steel: { name: "Steel", bg: ["#434c5e", "#11151c"], ink: "#f5f7fa", accent: "#dfe4ea", dark: "#1b2029", silver: true },
  navy: { name: "Navy", bg: ["#1d2f57", "#070d1d"], ink: "#eef3ff", accent: "#e3e8ef", dark: "#0b1530", silver: true },
  pearl: { name: "Pearl", bg: ["#ffffff", "#d9dee5"], ink: "#27303b", accent: "#5d6875", dark: "#27303b", light: true, silver: true },
};

export const BOX_STYLES = { gradient: "Gold gradient", glass: "Glass", solid: "Solid colour" };
export const FRAMES = { classic: "Double line", ornate: "Ornate corners", arch: "Arch", none: "No frame" };

// Whole rupees as they are; a rate with paise always shows two places (₹98.50).
const money = {
  format: (n) => new Intl.NumberFormat("en-IN", Number.isInteger(n) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n),
};
const wholeMoney = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function hasRate(rate) {
  return rate !== null && rate !== undefined && rate !== "" && !Number.isNaN(Number(rate)) && Number(rate) > 0;
}

export function rupees(rate, whole = false) {
  return hasRate(rate) ? `₹${(whole ? wholeMoney : money).format(Number(rate))}` : "₹ —";
}

export function todayLabel(date = new Date()) {
  const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(date);
  const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long" }).format(date);
  return `${day} · ${weekday}`;
}

export function shortDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

// --- Drawing helpers ---------------------------------------------------------

function font(weight, size, family) {
  return `${weight} ${Math.round(size)}px "${family}", "Poppins", sans-serif`;
}

// Writes one line, shrinking it until it fits in max (when given). Returns
// the size used.
function text(ctx, str, x, y, { size, weight = 700, family = "Poppins", color = "#000", align = "center", max = 0, baseline = "middle", spacing = 0 }) {
  let s = size;
  ctx.font = font(weight, s, family);
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  while (max && ctx.measureText(str).width > max && s > 12) {
    s -= 2;
    ctx.font = font(weight, s, family);
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  return s;
}

// Breaks text into lines that fit max at the given font.
function wrap(ctx, str, max) {
  const lines = [];
  for (const para of String(str).split(/\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > max && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

function rounded(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// A metallic gradient across a box — gold, or silver for the silver theme.
function metal(ctx, x, y, w, h, silver = false, shift = 0) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  const stops = silver
    ? ["#7d8791", "#f4f6f8", "#aab3bc", "#ffffff", "#6e7781"]
    : ["#8a6212", "#f9e08b", "#c9a13a", "#fff1b8", "#a67c1a"];
  stops.forEach((c, i) => g.addColorStop(Math.min(1, Math.max(0, i / (stops.length - 1) + shift * 0.15)), c));
  return g;
}

function background(ctx, W, H, theme) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(1, theme.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // A soft light behind the header.
  const glow = ctx.createRadialGradient(W / 2, H * 0.12, 0, W / 2, H * 0.12, W * 0.7);
  glow.addColorStop(0, theme.light ? "rgba(255,255,255,0.7)" : "rgba(255,230,160,0.22)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
}

// A faint diamond pattern, for a little texture.
function pattern(ctx, W, H, theme, step = 90) {
  ctx.save();
  ctx.strokeStyle = theme.light ? "rgba(120,80,0,0.07)" : "rgba(255,255,255,0.05)";
  ctx.lineWidth = 2;
  for (let x = -H; x < W + H; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.moveTo(x + H, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  ctx.restore();
}

function frame(ctx, W, H, kind, theme) {
  if (kind === "none") return;
  ctx.save();
  ctx.strokeStyle = metal(ctx, 0, 0, W, H, theme.silver);
  if (kind === "classic" || kind === "ornate") {
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, W - 88, H - 88);
  }
  if (kind === "ornate") {
    ctx.fillStyle = metal(ctx, 0, 0, W, H, theme.silver);
    for (const [cx, cy, sx, sy] of [
      [44, 44, 1, 1],
      [W - 44, 44, -1, 1],
      [44, H - 44, 1, -1],
      [W - 44, H - 44, -1, -1],
    ]) {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 70, sx > 0 ? (sy > 0 ? 0 : -Math.PI / 2) : sy > 0 ? Math.PI / 2 : Math.PI, sx > 0 ? (sy > 0 ? Math.PI / 2 : 0) : sy > 0 ? Math.PI : (Math.PI * 3) / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - 20);
      ctx.lineTo(cx + 20, cy);
      ctx.lineTo(cx, cy + 20);
      ctx.lineTo(cx - 20, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (kind === "arch") {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(40, H - 40);
    ctx.lineTo(40, 400);
    ctx.arc(W / 2, 400, W / 2 - 40, Math.PI, 0);
    ctx.lineTo(W - 40, H - 40);
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, H - 58);
    ctx.lineTo(58, 400);
    ctx.arc(W / 2, 400, W / 2 - 58, Math.PI, 0);
    ctx.lineTo(W - 58, H - 58);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

// The logo (contained in the box) or, without one, the business name in
// large letters. Returns the bottom edge drawn to.
function brand(ctx, { logo, name }, cx, top, maxW, maxH, theme, family, { showName = true, align = "center" } = {}) {
  let bottom = top;
  if (logo) {
    const scale = Math.min(maxW / logo.width, maxH / logo.height);
    const w = logo.width * scale;
    const h = logo.height * scale;
    const x = align === "left" ? cx : cx - w / 2;
    ctx.drawImage(logo, x, top, w, h);
    bottom = top + h;
    if (showName && name) {
      text(ctx, name, align === "left" ? cx : cx, bottom + 44, { size: 44, weight: 700, family, color: theme.ink, align, max: maxW * 2.2 });
      bottom += 74;
    }
  } else if (name) {
    text(ctx, name.toUpperCase(), cx, top + maxH / 2, { size: 76, weight: 800, family, color: theme.ink, align, max: maxW * 2.6, spacing: 2 });
    bottom = top + maxH;
  }
  return bottom;
}

function footer(ctx, W, H, business, theme, family, top) {
  const vars = business?.vars ?? {};
  ctx.save();
  ctx.strokeStyle = theme.light ? "rgba(74,42,0,0.25)" : "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, top);
  ctx.lineTo(W - 120, top);
  ctx.stroke();
  ctx.restore();
  const phone = vars.phone ? `Call / WhatsApp: ${vars.phone}` : "";
  const address = vars.address || vars.city || "";
  if (phone) text(ctx, phone, W / 2, top + 50, { size: 38, weight: 700, family, color: theme.accent, max: W - 200 });
  if (address) text(ctx, address, W / 2, top + (phone ? 100 : 50), { size: 28, weight: 500, family, color: theme.ink, max: W - 200 });
}

function datePill(ctx, cx, cy, theme, family, w = 600) {
  rounded(ctx, cx - w / 2, cy - 34, w, 68, 34);
  ctx.fillStyle = theme.light ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.25)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = theme.accent;
  ctx.stroke();
  text(ctx, todayLabel(), cx, cy + 2, { size: 32, weight: 600, family, color: theme.ink, max: w - 40 });
}

function headline(ctx, str, cx, cy, theme, family, size = 84, max = 900) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = theme.light ? 0 : 12;
  ctx.shadowOffsetY = theme.light ? 0 : 4;
  const s = text(ctx, str.toUpperCase(), cx, cy, { size, weight: 800, family, color: "#000", max, spacing: 3 });
  ctx.restore();
  // Paint the same text again with the metal gradient on top.
  ctx.save();
  ctx.font = font(800, s, family);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.light ? theme.accent : metal(ctx, cx - max / 2, cy - s, max, s * 2, theme.silver);
  ctx.fillText(str.toUpperCase(), cx, cy);
  ctx.restore();
}

// The purities with a rate, in order (all of them when none has one, so a
// layout still shows).
function shownPurities(rates, picked) {
  const list = (picked?.length ? picked : GOLD_PURITIES).filter((p) => GOLD_PURITIES.includes(p));
  return list.length ? list : ["22K"];
}

// One rate row: the purity on the left, the price per gram on the right and,
// with pavan on, the 8-gram price under it.
function rateRow(ctx, x, y, w, h, { label, sub, value, extra }, style, theme, family) {
  ctx.save();
  rounded(ctx, x, y, w, h, Math.min(28, h / 3));
  if (style === "gradient") {
    ctx.fillStyle = metal(ctx, x, y, w, h, theme.silver);
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fill();
  } else if (style === "glass") {
    ctx.fillStyle = theme.light ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();
  } else {
    ctx.fillStyle = theme.accent;
    ctx.fill();
  }
  ctx.restore();
  const onMetal = style !== "glass";
  const main = onMetal ? theme.dark : theme.ink;
  const hi = onMetal ? theme.dark : theme.accent;
  const big = Math.min(64, h * 0.42);
  const twoLines = extra && h >= 110;
  text(ctx, label, x + 40, y + h / 2 - (sub ? big * 0.3 : 0), { size: big * 0.78, weight: 800, family, color: main, align: "left", max: w * 0.42 });
  if (sub) text(ctx, sub, x + 40, y + h / 2 + big * 0.48, { size: big * 0.42, weight: 600, family, color: main, align: "left", max: w * 0.42 });
  text(ctx, value, x + w - 40, y + h / 2 - (twoLines ? big * 0.3 : 0), { size: big, weight: 800, family, color: hi, align: "right", max: w * 0.5 });
  if (twoLines) text(ctx, extra, x + w - 40, y + h / 2 + big * 0.5, { size: big * 0.42, weight: 600, family, color: main, align: "right", max: w * 0.5 });
}

function goldRow(purity, rates, pavan) {
  const rate = rates?.[purity];
  return {
    label: `${purity} GOLD`,
    sub: `${FINENESS[purity]} · per gram`,
    value: rupees(rate),
    extra: pavan && hasRate(rate) ? `1 Pavan (8 g): ${rupees(Number(rate) * PAVAN_GRAMS, true)}` : "",
  };
}

// --- N1: rate boxes under a headline ----------------------------------------

export function drawN1(ctx, o) {
  const { width: W, height: H } = POSTER;
  const theme = THEMES[o.theme] ?? THEMES.maroon;
  const family = o.font ?? "Poppins";
  background(ctx, W, H, theme);
  pattern(ctx, W, H, theme);
  frame(ctx, W, H, o.frame ?? "classic", theme);

  const top = o.frame === "arch" ? 150 : 90;
  const brandBottom = brand(ctx, o, W / 2, top, 380, 150, theme, family);
  headline(ctx, o.headline || "Today's Gold Rate", W / 2, brandBottom + 80, theme, family);
  datePill(ctx, W / 2, brandBottom + 170, theme, family);

  const list = shownPurities(o.rates, o.purities);
  const areaTop = brandBottom + 240;
  const areaBottom = H - 210;
  const gap = 26;
  const h = Math.min(170, (areaBottom - areaTop - gap * (list.length - 1)) / list.length);
  const used = h * list.length + gap * (list.length - 1);
  let y = areaTop + (areaBottom - areaTop - used) / 2;
  for (const p of list) {
    rateRow(ctx, 110, y, W - 220, h, goldRow(p, o.rates, o.pavan), o.box ?? "gradient", theme, family);
    y += h + gap;
  }
  footer(ctx, W, H, o.business, theme, family, H - 190);
}

// --- N2: one big medallion with the others in cards --------------------------

export function drawN2(ctx, o) {
  const { width: W, height: H } = POSTER;
  const theme = THEMES[o.theme] ?? THEMES.cream;
  const family = o.font ?? "Playfair Display";
  background(ctx, W, H, theme);
  // A diagonal band across the top corner.
  ctx.save();
  ctx.fillStyle = metal(ctx, 0, 0, W, 400, theme.silver);
  ctx.globalAlpha = theme.light ? 0.9 : 0.85;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 150);
  ctx.lineTo(0, 300);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  frame(ctx, W, H, o.frame ?? "none", theme);

  // Logo / name on the band, left.
  const bandTheme = { ...theme, ink: theme.dark };
  brand(ctx, o, o.logo ? 80 : W / 2, 50, 300, 130, bandTheme, family, { showName: !o.logo, align: o.logo ? "left" : "center" });
  if (o.logo && o.name) text(ctx, o.name, W - 80, 110, { size: 44, weight: 800, family, color: theme.dark, align: "right", max: 560 });

  headline(ctx, o.headline || "Today's Gold Rate", W / 2, 360, theme, family, 80);
  text(ctx, todayLabel(), W / 2, 430, { size: 32, weight: 600, family, color: theme.ink, max: 800 });

  const list = shownPurities(o.rates, o.purities);
  const star = list.includes("22K") ? "22K" : list[0];
  const rest = list.filter((p) => p !== star);
  const cy = rest.length ? 690 : 760;
  const r = 230;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(W / 2, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, W / 2 - r, cy - r, r * 2, r * 2, theme.silver);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(W / 2, cy, r - 22, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.dark;
  ctx.globalAlpha = 0.5;
  ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, `${star} · ${FINENESS[star]}`, W / 2, cy - 110, { size: 44, weight: 700, family, color: theme.dark, max: r * 1.5 });
  text(ctx, rupees(o.rates?.[star]), W / 2, cy - 10, { size: 96, weight: 800, family, color: theme.dark, max: r * 1.7 });
  text(ctx, "per gram", W / 2, cy + 66, { size: 34, weight: 600, family, color: theme.dark });
  if (o.pavan && hasRate(o.rates?.[star])) text(ctx, `Pavan ${rupees(Number(o.rates[star]) * PAVAN_GRAMS, true)}`, W / 2, cy + 128, { size: 40, weight: 800, family, color: theme.dark, max: r * 1.6 });

  if (rest.length) {
    const cols = Math.min(3, rest.length);
    const gap = 24;
    const cw = (W - 160 - gap * (cols - 1)) / cols;
    const ch = 150;
    rest.slice(0, 3).forEach((p, i) => {
      const x = 80 + i * (cw + gap);
      const y = 965;
      const style = o.box ?? "glass";
      rounded(ctx, x, y, cw, ch, 24);
      if (style === "glass") {
        ctx.fillStyle = theme.light ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.08)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = theme.accent;
        ctx.stroke();
      } else {
        ctx.fillStyle = style === "gradient" ? metal(ctx, x, y, cw, ch, theme.silver) : theme.accent;
        ctx.fill();
      }
      const color = style === "glass" ? theme.ink : theme.dark;
      text(ctx, `${p} GOLD`, x + cw / 2, y + 44, { size: 34, weight: 700, family, color, max: cw - 30 });
      text(ctx, rupees(o.rates?.[p]), x + cw / 2, y + 100, { size: 50, weight: 800, family, color: style === "glass" ? theme.accent : theme.dark, max: cw - 30 });
    });
  }

  // Contact bar.
  ctx.fillStyle = metal(ctx, 0, H - 170, W, 170, theme.silver);
  ctx.fillRect(0, H - 170, W, 170);
  const vars = o.business?.vars ?? {};
  if (vars.phone) text(ctx, `Call / WhatsApp: ${vars.phone}`, W / 2, H - 110, { size: 40, weight: 800, family, color: theme.dark, max: W - 120 });
  const address = vars.address || vars.city || "";
  if (address) text(ctx, address, W / 2, H - 55, { size: 28, weight: 600, family, color: theme.dark, max: W - 120 });
}

// --- N3: the silver edition --------------------------------------------------

export function drawN3(ctx, o) {
  const { width: W, height: H } = POSTER;
  const theme = SILVER_THEMES[o.theme] ?? SILVER_THEMES.steel;
  const family = o.font ?? "Montserrat";
  background(ctx, W, H, theme);
  pattern(ctx, W, H, theme, 70);
  frame(ctx, W, H, o.frame ?? "ornate", theme);

  const brandBottom = brand(ctx, o, W / 2, o.frame === "arch" ? 150 : 90, 380, 150, theme, family);
  headline(ctx, o.headline || "Today's Silver Rate", W / 2, brandBottom + 80, theme, family);
  datePill(ctx, W / 2, brandBottom + 170, theme, family);

  const silver = o.silver;
  const top = brandBottom + 250;
  const box = { x: 110, y: top, w: W - 220, h: 330 };
  ctx.save();
  rounded(ctx, box.x, box.y, box.w, box.h, 36);
  ctx.fillStyle = (o.box ?? "gradient") === "glass" ? (theme.light ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.08)") : metal(ctx, box.x, box.y, box.w, box.h, true);
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 24;
  ctx.fill();
  ctx.restore();
  const glass = (o.box ?? "gradient") === "glass";
  if (glass) {
    rounded(ctx, box.x, box.y, box.w, box.h, 36);
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();
  }
  const c = glass ? theme.ink : "#1b2029";
  text(ctx, "SILVER · 1 GRAM", W / 2, box.y + 62, { size: 40, weight: 700, family, color: c, max: box.w - 60, spacing: 2 });
  text(ctx, rupees(silver), W / 2, box.y + 150, { size: 110, weight: 800, family, color: c, max: box.w - 80 });
  const per10 = hasRate(silver) ? rupees(Number(silver) * 10, true) : "₹ —";
  const perKg = hasRate(silver) ? rupees(Number(silver) * 1000, true) : "₹ —";
  text(ctx, `10 g: ${per10}`, box.x + box.w * 0.27, box.y + 262, { size: 40, weight: 700, family, color: c, max: box.w * 0.44 });
  text(ctx, `1 kg: ${perKg}`, box.x + box.w * 0.73, box.y + 262, { size: 40, weight: 700, family, color: c, max: box.w * 0.44 });

  // Gold alongside, when asked.
  const gold = (o.purities ?? []).filter((p) => GOLD_PURITIES.includes(p)).slice(0, 2);
  if (o.withGold && gold.length) {
    const gy = box.y + box.h + 40;
    const gap = 24;
    const gw = (box.w - gap * (gold.length - 1)) / gold.length;
    gold.forEach((p, i) => {
      const x = box.x + i * (gw + gap);
      rounded(ctx, x, gy, gw, 130, 24);
      ctx.fillStyle = metal(ctx, x, gy, gw, 130, false);
      ctx.fill();
      text(ctx, `${p} Gold / g`, x + gw / 2, gy + 40, { size: 32, weight: 700, family, color: "#3a2500", max: gw - 30 });
      text(ctx, rupees(o.rates?.[p]), x + gw / 2, gy + 92, { size: 48, weight: 800, family, color: "#3a2500", max: gw - 30 });
    });
  }
  footer(ctx, W, H, o.business, theme, family, H - 190);
}

// --- WhatsApp designs (1080 square) ------------------------------------------

function squareRates(ctx, o, x, y, w, rowH, { color, accent, line, family }) {
  const list = shownPurities(o.rates, o.purities);
  list.forEach((p, i) => {
    const ry = y + i * rowH;
    text(ctx, `${p} (${FINENESS[p]})`, x, ry + rowH / 2, { size: rowH * 0.36, weight: 700, family, color, align: "left", max: w * 0.45 });
    text(ctx, `${rupees(o.rates?.[p])}/g`, x + w, ry + rowH / 2, { size: rowH * 0.44, weight: 800, family, color: accent, align: "right", max: w * 0.52 });
    if (i < list.length - 1 && line) {
      ctx.fillStyle = line;
      ctx.fillRect(x, ry + rowH - 1, w, 2);
    }
  });
  return list.length * rowH;
}

function squareContact(ctx, o, y, color, family) {
  const vars = o.business?.vars ?? {};
  if (vars.phone) text(ctx, `Call: ${vars.phone}`, 540, y, { size: 38, weight: 700, family, color, max: 940 });
  const address = vars.address || vars.city || "";
  if (address) text(ctx, address, 540, y + 50, { size: 26, weight: 500, family, color, max: 940 });
}

export const WHATSAPP_DESIGNS = {
  d1: { name: "Design 1", note: "Gold background, maroon text" },
  d2: { name: "Design 2", note: "Dark with a glowing 22K rate" },
  d3: { name: "Design 3", note: "Colour header with a rate table" },
  d4: { name: "Design 4", note: "Festive rays" },
  normal: { name: "Normal Design", note: "Plain white, easy to read" },
};

export function drawWhatsApp(ctx, key, o) {
  const W = SQUARE.width;
  const H = SQUARE.height;
  const family = o.font ?? "Poppins";
  const name = o.name ?? "";
  if (key === "d1") {
    ctx.fillStyle = metal(ctx, 0, 0, W, H, false);
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#6b0f24";
    ctx.lineWidth = 8;
    ctx.strokeRect(30, 30, W - 60, H - 60);
    const theme = { ...THEMES.maroon, ink: "#4a0716" };
    const b = brand(ctx, o, W / 2, 60, 300, 120, theme, family);
    text(ctx, "TODAY'S GOLD RATE", W / 2, b + 60, { size: 66, weight: 800, family, color: "#6b0f24", max: 900, spacing: 2 });
    text(ctx, todayLabel(), W / 2, b + 118, { size: 30, weight: 600, family, color: "#4a0716" });
    rounded(ctx, 110, b + 160, W - 220, H - b - 340, 30);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fill();
    const rowH = Math.min(120, (H - b - 380) / shownPurities(o.rates, o.purities).length);
    squareRates(ctx, o, 160, b + 180, W - 320, rowH, { color: "#4a0716", accent: "#6b0f24", line: "rgba(107,15,36,0.2)", family });
    squareContact(ctx, o, H - 130, "#4a0716", family);
  } else if (key === "d2") {
    const theme = THEMES.black;
    background(ctx, W, H, theme);
    const list = shownPurities(o.rates, o.purities);
    const star = list.includes("22K") ? "22K" : list[0];
    const b = brand(ctx, o, W / 2, 50, 280, 110, theme, family);
    headline(ctx, "Gold Rate Today", W / 2, b + 55, theme, family, 60);
    text(ctx, todayLabel(), W / 2, b + 110, { size: 28, weight: 500, family, color: theme.ink });
    ctx.save();
    ctx.shadowColor = "rgba(246,210,122,0.9)";
    ctx.shadowBlur = 60;
    text(ctx, rupees(o.rates?.[star]), W / 2, b + 250, { size: 150, weight: 800, family, color: theme.accent, max: 900 });
    ctx.restore();
    text(ctx, `${star} (${FINENESS[star]}) per gram`, W / 2, b + 350, { size: 38, weight: 600, family, color: theme.ink });
    const rest = list.filter((p) => p !== star);
    rest.forEach((p, i) => {
      const cw = (W - 160 - 20 * (rest.length - 1)) / rest.length;
      const x = 80 + i * (cw + 20);
      rounded(ctx, x, b + 410, cw, 120, 20);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, p, x + cw / 2, b + 445, { size: 30, weight: 600, family, color: theme.ink });
      text(ctx, rupees(o.rates?.[p]), x + cw / 2, b + 495, { size: 44, weight: 800, family, color: theme.accent, max: cw - 20 });
    });
    squareContact(ctx, o, H - 110, theme.ink, family);
  } else if (key === "d3") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, 380);
    g.addColorStop(0, "#0d5c46");
    g.addColorStop(1, "#03241b");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 380);
    const theme = THEMES.emerald;
    if (o.logo) brand(ctx, o, W / 2, 40, 260, 110, theme, family, { showName: false });
    text(ctx, name, W / 2, o.logo ? 200 : 110, { size: 52, weight: 800, family, color: "#ffffff", max: 940 });
    text(ctx, "Today's Gold Rate", W / 2, o.logo ? 270 : 200, { size: 56, weight: 800, family, color: theme.accent, max: 940 });
    text(ctx, todayLabel(), W / 2, o.logo ? 330 : 270, { size: 30, weight: 500, family, color: "#e7fff6" });
    const list = shownPurities(o.rates, o.purities);
    const rowH = Math.min(130, 480 / list.length);
    list.forEach((p, i) => {
      const y = 420 + i * rowH;
      ctx.fillStyle = i % 2 ? "#f3faf7" : "#ffffff";
      ctx.fillRect(80, y, W - 160, rowH);
    });
    squareRates(ctx, o, 120, 420, W - 240, rowH, { color: "#033a2b", accent: "#0d5c46", line: "#d7ebe3", family });
    squareContact(ctx, o, H - 110, "#033a2b", family);
  } else if (key === "d4") {
    const theme = THEMES.purple;
    background(ctx, W, H, theme);
    ctx.save();
    ctx.translate(W / 2, 330);
    for (let i = 0; i < 24; i++) {
      ctx.rotate((Math.PI * 2) / 24);
      ctx.fillStyle = i % 2 ? "rgba(246,210,122,0.10)" : "rgba(255,255,255,0.04)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-60, -900);
      ctx.lineTo(60, -900);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 3 ? "rgba(246,210,122,0.8)" : "rgba(255,255,255,0.8)";
      const x = (i * 197) % W;
      const y = (i * 131) % 380;
      ctx.beginPath();
      ctx.arc(x, y, 3 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
    const b = brand(ctx, o, W / 2, 50, 280, 110, theme, family);
    headline(ctx, "Today's Gold Rate", W / 2, b + 60, theme, family, 66);
    text(ctx, todayLabel(), W / 2, b + 118, { size: 28, weight: 500, family, color: theme.ink });
    const list = shownPurities(o.rates, o.purities);
    const rowH = Math.min(120, (H - b - 360) / list.length);
    list.forEach((p, i) => rateRow(ctx, 110, b + 170 + i * (rowH + 16), W - 220, rowH, { ...goldRow(p, o.rates, false), sub: "" }, "gradient", theme, family));
    squareContact(ctx, o, H - 110, theme.ink, family);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    const theme = { ...THEMES.cream, ink: "#222222" };
    const b = brand(ctx, o, W / 2, 60, 280, 110, theme, family);
    text(ctx, "Today's Gold Rate", W / 2, b + 60, { size: 60, weight: 800, family, color: "#222222" });
    text(ctx, todayLabel(), W / 2, b + 115, { size: 30, weight: 500, family, color: "#555555" });
    const list = shownPurities(o.rates, o.purities);
    const rowH = Math.min(120, (H - b - 360) / list.length);
    ctx.strokeStyle = "#dddddd";
    ctx.lineWidth = 2;
    rounded(ctx, 120, b + 160, W - 240, rowH * list.length, 16);
    ctx.stroke();
    squareRates(ctx, o, 160, b + 160, W - 320, rowH, { color: "#222222", accent: "#a87412", line: "#eeeeee", family });
    squareContact(ctx, o, H - 120, "#333333", family);
  }
}

// The same rates as a WhatsApp text message.
export function rateMessage(o) {
  const lines = [`*${o.name ?? ""}*`, `Today's Gold Rate — ${shortDate()}`, ""];
  for (const p of shownPurities(o.rates, o.purities)) {
    lines.push(`${p} (${FINENESS[p]}): ${rupees(o.rates?.[p])}/g${o.pavan && hasRate(o.rates?.[p]) ? ` · Pavan ${rupees(Number(o.rates[p]) * PAVAN_GRAMS, true)}` : ""}`);
  }
  if (hasRate(o.silver)) lines.push(`Silver: ${rupees(o.silver)}/g`);
  const vars = o.business?.vars ?? {};
  if (vars.phone) lines.push("", `Call: ${vars.phone}`);
  return lines.join("\n").trim();
}

// --- Simple poster maker -----------------------------------------------------

export function drawSimple(ctx, o) {
  const { width: W, height: H } = POSTER;
  const family = o.font ?? "Poppins";
  const g = ctx.createLinearGradient(0, 0, o.direction === "diagonal" ? W : 0, H);
  g.addColorStop(0, o.color1 ?? "#7a1022");
  g.addColorStop(1, o.color2 ?? "#2a0410");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const ink = o.textColor ?? "#ffffff";
  const accent = o.accentColor ?? "#f6d27a";
  const theme = { ink, accent, dark: "#222", bg: [o.color1, o.color2] };

  let y = 90;
  if (o.showLogo !== false) y = brand(ctx, o, W / 2, 80, 360, 150, theme, family) + 30;
  ctx.font = font(800, 80, family);
  const headLines = wrap(ctx, o.headline || "Today's Gold Rate", W - 160).slice(0, 2);
  headLines.forEach((line) => {
    y += 90;
    text(ctx, line, W / 2, y, { size: 80, weight: 800, family, color: accent, max: W - 160 });
  });
  y += 70;
  text(ctx, todayLabel(), W / 2, y, { size: 32, weight: 500, family, color: ink });

  if (o.message) {
    ctx.font = font(600, 40, family);
    const lines = wrap(ctx, o.message, W - 200).slice(0, 4);
    y += 40;
    lines.forEach((line) => {
      y += 56;
      text(ctx, line, W / 2, y, { size: 40, weight: 600, family, color: ink, max: W - 200 });
    });
  }

  if (o.showRates !== false) {
    const list = shownPurities(o.rates, o.purities);
    const rowH = 100;
    const top = Math.max(y + 60, H - 230 - rowH * list.length - 40);
    rounded(ctx, 110, top, W - 220, rowH * list.length + 40, 30);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    squareRates(ctx, o, 160, top + 20, W - 320, rowH, { color: ink, accent, line: "rgba(255,255,255,0.18)", family });
  }
  footer(ctx, W, H, o.business, theme, family, H - 190);
}

// --- Status videos (1080x1920) -----------------------------------------------

export const VIDEOS = {
  rate: { name: "Daily Rate Video", note: "Today's rates, animated for your WhatsApp status", seconds: 12 },
  voice: { name: "Voice Over Video", note: "The rate video with your own voice recorded over it", seconds: 15 },
  content: { name: "Content Video", note: "Your offers or message as slides, then today's rates", seconds: 0 },
};

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

// The video's length: the intro, the rates, a slide for each content line,
// and the contact slide.
export function videoLength(o) {
  const lines = (o.lines ?? []).filter((l) => l.trim());
  if (o.kind === "content") return 2.5 + lines.length * 3 + 5 + 3;
  return Math.max(8, Number(o.seconds) || 12);
}

function sparkles(ctx, W, H, t, theme) {
  for (let i = 0; i < 50; i++) {
    const x = (i * 211) % W;
    const y = ((i * 337) % H) - ((t * 40 * (1 + (i % 3))) % H);
    const yy = y < 0 ? y + H : y;
    const a = 0.25 + 0.6 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = theme.silver ? `rgba(255,255,255,${a})` : `rgba(255,225,150,${a})`;
    ctx.beginPath();
    ctx.arc(x, yy, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
}

// One frame at t seconds.
export function drawVideoFrame(ctx, t, o) {
  const { width: W, height: H } = STORY;
  const theme = THEMES[o.theme] ?? THEMES.maroon;
  const family = o.font ?? "Poppins";
  const total = videoLength(o);
  background(ctx, W, H, theme);
  pattern(ctx, W, H, theme, 120);
  sparkles(ctx, W, H, t, theme);
  frame(ctx, W, H, "classic", theme);

  const lines = (o.lines ?? []).filter((l) => l.trim());
  const contentEnd = o.kind === "content" ? 2.5 + lines.length * 3 : 2.5;
  const outroStart = total - 3;

  // Intro: the logo / name grows in, then rises to the top.
  const intro = ease(t / 1.2);
  const rise = ease((t - 1.6) / 0.9);
  ctx.save();
  ctx.globalAlpha = intro;
  const logoTop = 520 - rise * 400;
  const scale = 0.6 + 0.4 * intro;
  ctx.translate(W / 2, logoTop);
  ctx.scale(scale, scale);
  brand(ctx, o, 0, 0, 520 - rise * 160, 220 - rise * 70, theme, family);
  ctx.restore();

  if (t < 1.6) {
    ctx.globalAlpha = ease((t - 0.6) / 0.8);
    text(ctx, "Welcome", W / 2, 1100, { size: 70, weight: 700, family, color: theme.accent });
    ctx.globalAlpha = 1;
  }

  // Content slides, one line at a time.
  if (o.kind === "content" && t >= 2.5 && t < contentEnd) {
    const i = Math.floor((t - 2.5) / 3);
    const local = (t - 2.5 - i * 3) / 3;
    const fade = Math.min(ease(local * 4), ease((1 - local) * 4));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate((1 - ease(local * 4)) * 120, 0);
    rounded(ctx, 90, 700, W - 180, 520, 40);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();
    ctx.font = font(800, 74, family);
    const rows = wrap(ctx, lines[i], W - 300).slice(0, 5);
    const startY = 960 - ((rows.length - 1) * 92) / 2;
    rows.forEach((row, r) => text(ctx, row, W / 2, startY + r * 92, { size: 74, weight: 800, family, color: theme.ink, max: W - 260 }));
    ctx.restore();
  }

  // Rates.
  const ratesStart = contentEnd;
  if (t >= ratesStart && t < outroStart) {
    const local = t - ratesStart;
    const fadeOut = ease((outroStart - t) / 0.4);
    ctx.save();
    ctx.globalAlpha = Math.min(ease(local / 0.5), fadeOut);
    headline(ctx, o.headline || "Today's Gold Rate", W / 2, 480, theme, family, 92, 940);
    datePill(ctx, W / 2, 580, theme, family, 660);
    ctx.restore();
    const list = shownPurities(o.rates, o.purities);
    const rowH = Math.min(220, 860 / list.length - 30);
    list.forEach((p, i) => {
      const k = ease((local - 0.5 - i * 0.45) / 0.6);
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.min(k, fadeOut);
      ctx.translate((1 - k) * W, 0);
      rateRow(ctx, 90, 700 + i * (rowH + 30), W - 180, rowH, goldRow(p, o.rates, o.pavan), "gradient", theme, family);
      ctx.restore();
    });
    if (hasRate(o.silver) && o.withSilver) {
      const k = ease((local - 0.5 - list.length * 0.45) / 0.6);
      ctx.save();
      ctx.globalAlpha = Math.min(k, fadeOut);
      text(ctx, `Silver: ${rupees(o.silver)} / g`, W / 2, 1640, { size: 56, weight: 700, family, color: theme.ink });
      ctx.restore();
    }
  }

  // Outro: the contact details.
  if (t >= outroStart) {
    const k = ease((t - outroStart) / 0.6);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(0, (1 - k) * 80);
    const vars = o.business?.vars ?? {};
    text(ctx, "Visit us today", W / 2, 800, { size: 80, weight: 800, family, color: theme.accent });
    if (vars.phone) {
      rounded(ctx, 140, 900, W - 280, 140, 70);
      ctx.fillStyle = metal(ctx, 140, 900, W - 280, 140, theme.silver, Math.sin(t * 2));
      ctx.fill();
      text(ctx, vars.phone, W / 2, 972, { size: 70, weight: 800, family, color: theme.dark, max: W - 340 });
    }
    const address = vars.address || vars.city || "";
    if (address) {
      ctx.font = font(500, 42, family);
      wrap(ctx, address, W - 240)
        .slice(0, 3)
        .forEach((row, r) => text(ctx, row, W / 2, 1130 + r * 60, { size: 42, weight: 500, family, color: theme.ink, max: W - 240 }));
    }
    ctx.restore();
  }
}

// A spoken script for the voice-over video, to read while recording.
export function voiceScript(o) {
  const rates = shownPurities(o.rates, o.purities)
    .filter((p) => hasRate(o.rates?.[p]))
    .map((p) => `${p.replace("K", " carat")} gold is ${rupees(o.rates[p])} per gram`);
  const parts = [`Good morning from ${o.name ?? "us"}!`, `Today's gold rate: ${rates.join(", ") || "please visit us for today's rate"}.`];
  if (o.pavan && hasRate(o.rates?.["22K"])) parts.push(`One pavan of 22 carat is ${rupees(Number(o.rates["22K"]) * PAVAN_GRAMS, true)}.`);
  const phone = o.business?.vars?.phone;
  parts.push(phone ? `Call us on ${phone}. Visit us today!` : "Visit us today!");
  return parts.join(" ");
}

// --- Output ------------------------------------------------------------------

export function canvasFor({ width, height }) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function ensureFamily(family, sample = "₹0123456789 Today's Gold Rate") {
  if (!document.fonts?.load) return;
  await Promise.all([400, 500, 600, 700, 800].map((w) => document.fonts.load(font(w, 40, family), sample).catch(() => undefined)));
}

// The best format this browser can record: MP4 where it can (WhatsApp takes
// it as a status), else WebM.
export function videoFormat(withAudio) {
  const options = withAudio
    ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    : ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const mime = options.find((m) => window.MediaRecorder?.isTypeSupported?.(m));
  if (!mime) return null;
  return { mime, ext: mime.startsWith("video/mp4") ? "mp4" : "webm" };
}

// Plays the animation on the canvas in real time while recording it (and
// the microphone, when given). onProgress gets 0..1. Resolves with the video.
export function recordVideo(canvas, o, { audio = null, onProgress, signal } = {}) {
  const format = videoFormat(Boolean(audio));
  if (!format || !canvas.captureStream) {
    return Promise.reject(new Error("This browser can't record videos. Try Chrome on Android or a computer."));
  }
  const ctx = canvas.getContext("2d");
  const total = videoLength(o);
  const stream = canvas.captureStream(30);
  audio?.getAudioTracks().forEach((track) => stream.addTrack(track));
  const recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: 6_000_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  return new Promise((resolve, reject) => {
    let start = 0;
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      if (recorder.state !== "inactive") recorder.stop();
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (signal?.aborted) return reject(new DOMException("Stopped", "AbortError"));
      resolve({ blob: new Blob(chunks, { type: format.mime.split(";")[0] }), ext: format.ext });
    };
    recorder.onerror = (e) => reject(e.error ?? new Error("Recording failed"));
    signal?.addEventListener("abort", stop);
    drawVideoFrame(ctx, 0, o);
    recorder.start(250);
    const tick = (now) => {
      if (stopped) return;
      start ||= now;
      const t = (now - start) / 1000;
      drawVideoFrame(ctx, Math.min(t, total), o);
      onProgress?.(Math.min(1, t / total));
      if (t >= total + 0.2) stop();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function fileName(name, kind, ext) {
  const slug =
    String(name ?? "gold")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "gold";
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `${slug}-${kind}-${day}.${ext}`;
}
