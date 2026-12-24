import { errorMessage } from "../lib/api";
import { downloadSavedTemplate, loadImage, posterBlob, saveBlob } from "../lib/gold-rate-render";
import {
  BOX_STYLES,
  FONTS,
  FRAMES,
  GOLD_PURITIES,
  POSTER,
  SILVER_THEMES,
  SQUARE,
  STORY,
  THEMES,
  VIDEOS,
  WHATSAPP_DESIGNS,
  canvasFor,
  drawN1,
  drawN2,
  drawN3,
  drawSimple,
  drawVideoFrame,
  drawWhatsApp,
  ensureFamily,
  fileName,
  hasRate,
  rateMessage,
  recordVideo,
  videoFormat,
  videoLength,
  voiceScript,
} from "../lib/gold-studio";
import { icon } from "../lib/icons";
import { $, $$, esc, openModal, pageData } from "../lib/ui";
import { showError } from "../lib/widgets";

// Manage → Gold Rate (pages/dashboard/sections/gold-rate.blade.php): today's
// rates, the poster makers, the WhatsApp designs, the admin's posters and the
// status videos. Every image and video is drawn in the browser.

const data = pageData("gold-posters-data") ?? { templates: [], rates: {} };
const errorBox = $("[data-gold-error]");
const business = data.business ?? null;
const name = business?.name ?? "";

// --- Rates (Markkito's, or the shop's own for today) --------------------------
const storeKey = `mk-gold-rates:${business?.id ?? "x"}`;
const today = new Date().toISOString().slice(0, 10);

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(storeKey) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

const saved = loadSaved();
const state = {
  rates: { ...(data.rates ?? {}), ...(saved.day === today ? saved.rates ?? {} : {}) },
  silver: saved.silver ?? null,
  pavan: saved.pavan ?? true,
};

function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify({ day: today, rates: state.rates, silver: state.silver, pavan: state.pavan }));
  } catch {
    // Private mode: the rates just aren't kept.
  }
}

const rateInputs = $$("[data-rate]");
const pavanBox = $("[data-pavan]");
function fillInputs() {
  rateInputs.forEach((input) => {
    const value = input.dataset.rate === "silver" ? state.silver : state.rates[input.dataset.rate];
    input.value = hasRate(value) ? String(value) : "";
  });
  if (pavanBox) pavanBox.checked = state.pavan;
}
fillInputs();

rateInputs.forEach((input) =>
  input.addEventListener("input", () => {
    const value = input.value.trim() === "" ? null : Number(input.value);
    if (input.dataset.rate === "silver") state.silver = value;
    else state.rates[input.dataset.rate] = value;
    persist();
    refreshThumbs();
  }),
);
pavanBox?.addEventListener("change", () => {
  state.pavan = pavanBox.checked;
  persist();
  refreshThumbs();
});
$("[data-reset-rates]")?.addEventListener("click", () => {
  state.rates = { ...(data.rates ?? {}) };
  persist();
  fillInputs();
  refreshThumbs();
});

// The purities to show by default: those with a rate today.
function defaultPurities() {
  // 21K is left out when the other three are there — few shops sell it.
  const withRate = GOLD_PURITIES.filter((p) => hasRate(state.rates[p]));
  if (!withRate.length) return ["24K", "22K", "18K"];
  return withRate.length === 4 ? withRate.filter((p) => p !== "21K") : withRate;
}

let logo = null;
const logoReady = business?.logoUrl ? loadImage(business.logoUrl).then((img) => (logo = img)).catch(() => null) : Promise.resolve(null);

function base(extra = {}) {
  return { rates: state.rates, silver: state.silver, pavan: state.pavan, business, name, logo, purities: defaultPurities(), ...extra };
}

// --- Designs -----------------------------------------------------------------
const MAKERS = {
  n1: { title: "N1 Poster Maker", size: POSTER, draw: drawN1, defaults: { theme: "maroon", box: "gradient", frame: "classic", font: "Poppins", headline: "Today's Gold Rate" } },
  n2: { title: "N2 Poster Maker", size: POSTER, draw: drawN2, defaults: { theme: "cream", box: "glass", frame: "none", font: "Playfair Display", headline: "Today's Gold Rate" } },
  n3: { title: "Silver Poster (N3)", size: POSTER, draw: drawN3, silver: true, defaults: { theme: "steel", box: "gradient", frame: "ornate", font: "Montserrat", headline: "Today's Silver Rate", withGold: true } },
  simple: {
    title: "Simple Poster Maker",
    size: POSTER,
    draw: drawSimple,
    simple: true,
    defaults: { color1: "#7a1022", color2: "#2a0410", textColor: "#ffffff", accentColor: "#f6d27a", font: "Poppins", headline: "Today's Gold Rate", message: "", direction: "vertical", showRates: true, showLogo: true },
  },
};

// Each maker remembers its last choices on this device.
const choiceKey = (key) => `mk-gold-design:${key}`;
function choices(key) {
  try {
    return { ...MAKERS[key].defaults, ...(JSON.parse(localStorage.getItem(choiceKey(key)) ?? "{}") ?? {}) };
  } catch {
    return { ...MAKERS[key].defaults };
  }
}
function keepChoices(key, value) {
  try {
    localStorage.setItem(choiceKey(key), JSON.stringify(value));
  } catch {
    // ignore
  }
}

async function render(size, draw, options) {
  await logoReady;
  await ensureFamily(options.font ?? "Poppins");
  const canvas = canvasFor(size);
  draw(canvas.getContext("2d"), base(options));
  return canvas;
}

// --- Thumbnails --------------------------------------------------------------
function thumbOf(canvas, width) {
  const t = document.createElement("canvas");
  t.width = width;
  t.height = Math.round((canvas.height / canvas.width) * width);
  t.getContext("2d").drawImage(canvas, 0, 0, t.width, t.height);
  return t.toDataURL("image/jpeg", 0.85);
}

let thumbTimer = 0;
function refreshThumbs() {
  clearTimeout(thumbTimer);
  thumbTimer = setTimeout(drawThumbs, 250);
}

async function drawThumbs() {
  for (const img of $$("[data-thumb]")) {
    const key = img.dataset.thumb;
    try {
      let canvas;
      if (MAKERS[key]) canvas = await render(MAKERS[key].size, MAKERS[key].draw, choices(key));
      else if (WHATSAPP_DESIGNS[key]) canvas = await render(SQUARE, (ctx, o) => drawWhatsApp(ctx, key, o), {});
      else if (key.startsWith("video-")) {
        const kind = key.slice(6);
        const o = videoOptions(kind);
        await logoReady;
        await ensureFamily(o.font);
        canvas = canvasFor(STORY);
        const full = base(o);
        const at = kind === "content" && full.lines.length ? 3.5 : videoLength(full) - 4.5;
        drawVideoFrame(canvas.getContext("2d"), at, full);
      }
      if (canvas) img.src = thumbOf(canvas, 420);
    } catch {
      // A thumbnail that can't be drawn just stays blank.
    }
  }
}
drawThumbs();

// --- Saving and sharing ------------------------------------------------------
async function share(blob, file, message) {
  const shared = new File([blob], file, { type: blob.type });
  if (navigator.canShare?.({ files: [shared] })) {
    try {
      await navigator.share({ files: [shared], text: message });
      return;
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
  }
  saveBlob(blob, file);
  alertNote("Saved to your downloads. Open WhatsApp and attach it from there.");
}

function alertNote(message) {
  showError(errorBox, "");
  const note = document.createElement("div");
  note.className = "fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-ink-900 px-4 py-2 text-sm text-white shadow-popover";
  note.textContent = message;
  document.body.appendChild(note);
  setTimeout(() => note.remove(), 4000);
}

async function busy(button, label, work) {
  const before = button.innerHTML;
  button.disabled = true;
  button.textContent = label;
  try {
    return await work();
  } finally {
    button.disabled = false;
    button.innerHTML = before;
  }
}

// --- Form controls -----------------------------------------------------------
const select = (field, label, options, value) => `
  <label class="block text-xs font-semibold text-ink-700">${esc(label)}
    <select class="input mt-1 w-full text-sm" data-field="${field}">
      ${Object.entries(options)
        .map(([k, v]) => `<option value="${esc(k)}" ${k === value ? "selected" : ""}>${esc(v)}</option>`)
        .join("")}
    </select>
  </label>`;
const textInput = (field, label, value, max = 60) => `
  <label class="block text-xs font-semibold text-ink-700">${esc(label)}
    <input type="text" maxlength="${max}" class="input mt-1 w-full text-sm" data-field="${field}" value="${esc(value ?? "")}" />
  </label>`;
const colour = (field, label, value) => `
  <label class="flex items-center justify-between gap-2 rounded-md border border-gray-200 px-2 py-1.5 text-xs font-semibold text-ink-700">${esc(label)}
    <input type="color" class="h-7 w-10 cursor-pointer rounded border-0 p-0" data-field="${field}" value="${esc(value)}" />
  </label>`;
const check = (field, label, value) => `
  <label class="flex items-center gap-2 text-sm text-ink-700"><input type="checkbox" class="rounded border-gray-300 text-brand-600" data-field="${field}" ${value ? "checked" : ""} /> ${esc(label)}</label>`;
const fontOptions = Object.fromEntries(FONTS.map((f) => [f, f]));

function purityChecks(picked) {
  return `<fieldset><legend class="text-xs font-semibold text-ink-700">Rates to show</legend>
    <div class="mt-1 flex flex-wrap gap-3">${GOLD_PURITIES.map(
      (p) => `<label class="flex items-center gap-1.5 text-sm"><input type="checkbox" class="rounded border-gray-300 text-brand-600" data-purity="${p}" ${picked.includes(p) ? "checked" : ""} /> ${p}</label>`,
    ).join("")}</div></fieldset>`;
}

function readForm(body, into) {
  $$("[data-field]", body).forEach((el) => {
    into[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value;
  });
  const picked = $$("[data-purity]", body).filter((el) => el.checked).map((el) => el.dataset.purity);
  if ($$("[data-purity]", body).length) into.purities = picked.length ? picked : ["22K"];
  return into;
}

// --- Poster maker modal ------------------------------------------------------
function previewLayout(controls, ratio, actions) {
  return `<div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_300px]">
      <div class="flex items-start justify-center rounded-xl bg-gray-100 p-3">
        <canvas class="h-auto w-full max-w-md rounded-lg shadow" style="aspect-ratio:${ratio}" data-preview></canvas>
      </div>
      <div class="space-y-3">${controls}
        <p hidden class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" data-modal-error></p>
        <div class="flex flex-wrap gap-2 pt-1">${actions}</div>
      </div>
    </div>`;
}

const actionButtons = `
  <button type="button" class="btn-primary px-4 py-2 text-sm" data-download>${icon("download", { size: 14 })} Download HD</button>
  <button type="button" class="btn-secondary !border-green-600 !text-green-700 px-4 py-2 text-sm" data-share>${icon("message-circle", { size: 14 })} Share</button>`;

function openMaker(key) {
  const maker = MAKERS[key];
  const opts = choices(key);
  opts.purities ??= defaultPurities();
  let controls;
  if (maker.simple) {
    controls = `
      <div class="grid grid-cols-2 gap-2">${colour("color1", "Top colour", opts.color1)}${colour("color2", "Bottom colour", opts.color2)}${colour("textColor", "Text", opts.textColor)}${colour("accentColor", "Headline", opts.accentColor)}</div>
      ${select("direction", "Gradient", { vertical: "Top to bottom", diagonal: "Diagonal" }, opts.direction)}
      ${select("font", "Font", fontOptions, opts.font)}
      ${textInput("headline", "Headline", opts.headline)}
      <label class="block text-xs font-semibold text-ink-700">Message
        <textarea rows="3" maxlength="200" class="input mt-1 w-full text-sm" data-field="message" placeholder="e.g. Making charges from 3% this week only!">${esc(opts.message ?? "")}</textarea>
      </label>
      ${check("showRates", "Show today's rates", opts.showRates)}
      ${purityChecks(opts.purities)}
      ${check("showLogo", "Show logo / name", opts.showLogo)}`;
  } else {
    controls = `
      ${select("theme", "Colours", Object.fromEntries(Object.entries(maker.silver ? SILVER_THEMES : THEMES).map(([k, t]) => [k, t.name])), opts.theme)}
      ${select("box", "Rate box", BOX_STYLES, opts.box)}
      ${select("frame", "Frame", FRAMES, opts.frame)}
      ${select("font", "Font", fontOptions, opts.font)}
      ${textInput("headline", "Headline", opts.headline)}
      ${maker.silver ? check("withGold", "Also show gold rates (first two picked)", opts.withGold) : ""}
      ${purityChecks(opts.purities)}
      ${maker.silver && !hasRate(state.silver) ? `<p class="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">Type today's silver rate in the Today's rates box to show it here.</p>` : ""}`;
  }
  const modal = openModal(maker.title, previewLayout(controls, `${maker.size.width}/${maker.size.height}`, actionButtons), { wide: true });
  const canvas = $("[data-preview]", modal.body);
  canvas.width = maker.size.width;
  canvas.height = maker.size.height;
  const modalError = $("[data-modal-error]", modal.body);

  const draw = async () => {
    readForm(modal.body, opts);
    keepChoices(key, opts);
    await logoReady;
    await ensureFamily(opts.font);
    maker.draw(canvas.getContext("2d"), base(opts));
  };
  modal.body.addEventListener("input", () => draw().then(refreshThumbs));
  modal.body.addEventListener("change", () => draw().then(refreshThumbs));
  draw();

  const output = async () => {
    await draw();
    return posterBlob(canvas);
  };
  bindOutput(modal, output, () => fileName(name, `${key}-poster`, "png"), modalError);
}

function bindOutput(modal, output, file, modalError, message = "") {
  $("[data-download]", modal.body).addEventListener("click", async (e) => {
    try {
      await busy(e.currentTarget, "Drawing…", async () => saveBlob(await output(), file()));
    } catch (err) {
      showError(modalError, errorMessage(err));
    }
  });
  $("[data-share]", modal.body).addEventListener("click", async (e) => {
    try {
      await busy(e.currentTarget, "Preparing…", async () => share(await output(), file(), message));
    } catch (err) {
      showError(modalError, errorMessage(err));
    }
  });
}

$$("[data-open-maker]").forEach((button) => button.addEventListener("click", () => openMaker(button.dataset.openMaker)));

// --- WhatsApp designs --------------------------------------------------------
function openWhatsApp(key) {
  const design = WHATSAPP_DESIGNS[key];
  const opts = { purities: defaultPurities(), font: "Poppins" };
  const controls = `
    <p class="text-sm text-ink-500">${esc(design.note)}.</p>
    ${select("font", "Font", fontOptions, opts.font)}
    ${purityChecks(opts.purities)}
    ${key === "normal" ? `<button type="button" class="btn-secondary w-full px-4 py-2 text-sm" data-text>${icon("message-square", { size: 14 })} Send rates as a text message</button>` : ""}`;
  const modal = openModal(design.name, previewLayout(controls, "1/1", actionButtons), { wide: true });
  const canvas = $("[data-preview]", modal.body);
  canvas.width = SQUARE.width;
  canvas.height = SQUARE.height;
  const draw = async () => {
    readForm(modal.body, opts);
    await logoReady;
    await ensureFamily(opts.font);
    drawWhatsApp(canvas.getContext("2d"), key, base(opts));
  };
  modal.body.addEventListener("change", draw);
  draw();
  bindOutput(modal, async () => (await draw(), posterBlob(canvas)), () => fileName(name, `whatsapp-${key}`, "png"), $("[data-modal-error]", modal.body));
  $("[data-text]", modal.body)?.addEventListener("click", () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(rateMessage(base(opts)))}`, "_blank", "noopener");
  });
}

$$("[data-open-whatsapp]").forEach((button) => button.addEventListener("click", () => openWhatsApp(button.dataset.openWhatsapp)));

// --- Status videos -----------------------------------------------------------
const videoKey = (kind) => `mk-gold-video:${kind}`;
function videoOptions(kind) {
  let kept = {};
  try {
    kept = JSON.parse(localStorage.getItem(videoKey(kind)) ?? "{}") ?? {};
  } catch {
    // ignore
  }
  return {
    kind,
    theme: "maroon",
    font: "Poppins",
    headline: "Today's Gold Rate",
    seconds: VIDEOS[kind].seconds || 12,
    withSilver: true,
    lines: kind === "content" ? ["Wedding collection now in store", "Making charges from 3%", "Old gold exchange at the best price"] : [],
    ...kept,
    purities: defaultPurities(),
  };
}

function openVideo(kind) {
  const info = VIDEOS[kind];
  const opts = videoOptions(kind);
  const voice = kind === "voice";
  const controls = `
    <p class="text-sm text-ink-500">${esc(info.note)}.</p>
    ${select("theme", "Colours", Object.fromEntries(Object.entries(THEMES).filter(([k]) => k !== "cream").map(([k, t]) => [k, t.name])), opts.theme)}
    ${select("font", "Font", fontOptions, opts.font)}
    ${textInput("headline", "Headline", opts.headline)}
    ${kind !== "content" ? select("seconds", "Length", { 10: "10 seconds", 15: "15 seconds", 20: "20 seconds", 30: "30 seconds" }, String(opts.seconds)) : ""}
    ${
      kind === "content"
        ? `<label class="block text-xs font-semibold text-ink-700">Your slides (one per line, up to 5)
            <textarea rows="4" maxlength="400" class="input mt-1 w-full text-sm" data-lines>${esc(opts.lines.join("\n"))}</textarea></label>`
        : ""
    }
    ${check("withSilver", "Show silver rate (when entered)", opts.withSilver)}
    ${purityChecks(opts.purities)}
    ${
      voice
        ? `<div class="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900"><p class="font-semibold">Read this while it records:</p><p class="mt-1" data-script></p></div>`
        : ""
    }
    <div hidden class="h-2 overflow-hidden rounded-full bg-gray-100" data-progress-bar><div class="h-full w-0 bg-brand-600 transition-[width]" data-progress></div></div>
    <div hidden class="space-y-2" data-result><video controls playsinline class="w-full rounded-lg bg-black" data-video></video>
      <div class="flex flex-wrap gap-2"><button type="button" class="btn-primary px-4 py-2 text-sm" data-save-video>${icon("download", { size: 14 })} Download video</button>
      <button type="button" class="btn-secondary !border-green-600 !text-green-700 px-4 py-2 text-sm" data-share-video>${icon("message-circle", { size: 14 })} Share</button></div></div>`;
  const actions = `
    <button type="button" class="btn-secondary px-4 py-2 text-sm" data-play>${icon("play", { size: 14 })} Play video</button>
    <button type="button" class="btn-primary px-4 py-2 text-sm" data-make>${icon(voice ? "mic" : "video", { size: 14 })} ${voice ? "Record with my voice" : "Make video"}</button>
    <button type="button" hidden class="btn-secondary !border-red-500 !text-red-600 px-4 py-2 text-sm" data-stop>Stop</button>`;

  let raf = 0;
  let abort = null;
  let mic = null;
  const cleanup = () => {
    cancelAnimationFrame(raf);
    abort?.abort();
    mic?.getTracks().forEach((t) => t.stop());
  };
  const modal = openModal(info.name, previewLayout(controls, "9/16", actions), { wide: true, onClose: cleanup });
  const body = modal.body;
  const canvas = $("[data-preview]", body);
  canvas.width = STORY.width;
  canvas.height = STORY.height;
  canvas.classList.replace("max-w-md", "max-w-[300px]");
  const ctx = canvas.getContext("2d");
  const modalError = $("[data-modal-error]", body);
  let result = null;

  const options = () => {
    readForm(body, opts);
    opts.seconds = Number(opts.seconds) || 12;
    const lines = $("[data-lines]", body);
    if (lines) opts.lines = lines.value.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 5);
    try {
      const { purities, ...keep } = opts;
      localStorage.setItem(videoKey(kind), JSON.stringify(keep));
    } catch {
      // ignore
    }
    const full = base(opts);
    const script = $("[data-script]", body);
    if (script) script.textContent = voiceScript(full);
    return full;
  };

  const still = async () => {
    const o = options();
    await logoReady;
    await ensureFamily(o.font);
    cancelAnimationFrame(raf);
    drawVideoFrame(ctx, kind === "content" && o.lines.length ? 3.5 : videoLength(o) - 4.5, o);
  };
  body.addEventListener("change", still);
  body.addEventListener("input", (e) => e.target.matches("[data-lines], input[type=text]") && still());

  const play = async () => {
    const o = options();
    await logoReady;
    await ensureFamily(o.font);
    cancelAnimationFrame(raf);
    const total = videoLength(o);
    let start = 0;
    const tick = (now) => {
      start ||= now;
      const t = (now - start) / 1000;
      drawVideoFrame(ctx, Math.min(t, total), o);
      if (t < total) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  $("[data-play]", body).addEventListener("click", play);

  const progressBar = $("[data-progress-bar]", body);
  const progress = $("[data-progress]", body);
  const stopButton = $("[data-stop]", body);
  const makeButton = $("[data-make]", body);
  stopButton.addEventListener("click", () => abort?.abort());

  makeButton.addEventListener("click", async () => {
    showError(modalError, "");
    if (!videoFormat(voice)) {
      showError(modalError, "This browser can't record videos. Try Chrome on Android or a computer.");
      return;
    }
    const o = options();
    await logoReady;
    await ensureFamily(o.font);
    if (voice) {
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch {
        showError(modalError, "Allow the microphone to record your voice, then try again.");
        return;
      }
    }
    cancelAnimationFrame(raf);
    abort = new AbortController();
    makeButton.disabled = true;
    stopButton.hidden = false;
    progressBar.hidden = false;
    $("[data-result]", body).hidden = true;
    try {
      result = await recordVideo(canvas, o, { audio: mic, signal: abort.signal, onProgress: (p) => (progress.style.width = `${Math.round(p * 100)}%`) });
      const video = $("[data-video]", body);
      if (video.src) URL.revokeObjectURL(video.src);
      video.src = URL.createObjectURL(result.blob);
      $("[data-result]", body).hidden = false;
      if (result.ext === "webm") {
        showError(modalError, "This browser saves videos as WebM. If WhatsApp won't take it, make the video in Chrome on Android.");
      }
    } catch (err) {
      if (err?.name !== "AbortError") showError(modalError, errorMessage(err));
    } finally {
      mic?.getTracks().forEach((t) => t.stop());
      mic = null;
      makeButton.disabled = false;
      stopButton.hidden = true;
      progressBar.hidden = true;
    }
  });

  const videoFile = () => fileName(name, `${kind}-video`, result?.ext ?? "mp4");
  $("[data-save-video]", body).addEventListener("click", () => result && saveBlob(result.blob, videoFile()));
  $("[data-share-video]", body).addEventListener("click", () => result && share(result.blob, videoFile(), ""));

  still();
}

$$("[data-open-video]").forEach((button) => button.addEventListener("click", () => openVideo(button.dataset.openVideo)));

// --- The admin's posters -----------------------------------------------------
$$("[data-download-poster]").forEach((button) =>
  button.addEventListener("click", async () => {
    const template = data?.templates.find((t) => t.id === button.dataset.downloadPoster);
    if (!template) return;
    showError(errorBox, "");
    const label = $("span", button);
    button.disabled = true;
    label.textContent = "Drawing…";
    try {
      await downloadSavedTemplate(template, data.rates);
    } catch (err) {
      showError(errorBox, errorMessage(err));
    } finally {
      button.disabled = false;
      label.textContent = "Download";
    }
  }),
);
