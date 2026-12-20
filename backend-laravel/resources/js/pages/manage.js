import { initAiDescription } from "../lib/ai-describe";
import { initAssistant } from "../lib/assistant";
import { api, errorMessage, uploadImage, uploadVideo } from "../lib/api";
import { CHANNEL_LABELS, boardUrl, downloadDataUrl, renderBoardQrDataUrl, renderQrDataUrl } from "../lib/channels";
import { initSearchableSelects } from "../lib/searchable-select";
import { initStateCity } from "../lib/state-city";
import { icon } from "../lib/icons";
import { $, $$, esc, openModal, pageData } from "../lib/ui";
import { boardPreviewModal, copyField, initCloneButtons, initDetectLocation, initUploadFields, reloadWithFlash, showError, showFlash } from "../lib/widgets";
import { otherCategory, categoryFields } from "../lib/other-category.js";

// Managing one business: each section is server-rendered; these handlers
// save through the API and reload so the page shows the saved state.

const biz = pageData("manage-data");
const base = `/businesses/${biz.id}`;
const errorBox = $("[data-error]");
const fail = (err) => showError(errorBox, errorMessage(err));

showFlash();
initUploadFields();
initStateCity();
initSearchableSelects();
initAssistant(biz.id);
initCloneButtons();

// --- Share ------------------------------------------------------------------
// The header's "Share" button: the website (once published) and the listing
// page (once live), to copy or send on WhatsApp / Facebook — or the phone's
// own share sheet. Shared links show the logo card (ShareImageController).
$("[data-share-business]")?.addEventListener("click", (e) => {
  const share = JSON.parse(e.currentTarget.dataset.shareBusiness);
  const links = [
    share.website && { label: "Website", url: share.website },
    share.listing && { label: "Markkito listing page", url: share.listing },
    share.aiReview && { label: "Review us on Google", url: share.aiReview },
    share.oneReview && { label: "Review & follow us", url: share.oneReview },
  ].filter(Boolean);
  const main = links[0]?.url;
  const message = [`*${share.name}*`, ...links.map((l) => `${l.label}: ${l.url}`)].join("\n");
  // Open them right here too — the header has no separate buttons for this.
  const openLinks = [
    share.website && `<a href="${esc(share.website)}" target="_blank" rel="noopener" class="btn-secondary flex-1 justify-center py-2.5 text-sm">${icon("globe", { size: 15 })} View page</a>`,
    share.listing && `<a href="${esc(share.listing)}" target="_blank" rel="noopener" class="btn-secondary flex-1 justify-center py-2.5 text-sm">${icon("external-link", { size: 15 })} View public page</a>`,
    share.aiReview && `<a href="${esc(share.aiReview)}" target="_blank" rel="noopener" class="btn-secondary flex-1 justify-center py-2.5 text-sm">${icon("sparkles", { size: 15 })} AI review page</a>`,
    share.oneReview && `<a href="${esc(share.oneReview)}" target="_blank" rel="noopener" class="btn-secondary flex-1 justify-center py-2.5 text-sm">${icon("qr-code", { size: 15 })} One QR page</a>`,
  ].filter(Boolean);
  const body = links.length
    ? `<div class="space-y-3">
        <div class="flex flex-col gap-2 sm:flex-row">${openLinks.join("")}</div>
        <div class="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3">${links.map((l) => copyField(l.label, l.url)).join("")}</div>
        <a href="https://wa.me/?text=${encodeURIComponent(message)}" target="_blank" rel="noopener" class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1ebe5b]">${icon("message-square", { size: 16 })} Share on WhatsApp</a>
        <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(main)}" target="_blank" rel="noopener" class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166fe0]">${icon("facebook", { size: 16 })} Share on Facebook</a>
        ${navigator.share ? `<button type="button" data-native-share class="btn-secondary w-full py-2.5">${icon("share-2", { size: 15 })} More apps (Instagram, Telegram…)</button>` : ""}
      </div>`
    : `<p class="text-sm text-ink-600">Nothing to share yet. <strong>Publish</strong> the listing, or publish the website from the <strong>Website</strong> section — then its link can be shared from here.</p>`;
  const modal = openModal(`Share ${share.name}`, body);
  $("[data-native-share]", modal.body)?.addEventListener("click", () =>
    navigator.share({ title: share.name, text: share.name, url: main }).catch(() => {}),
  );
});

// Runs an API call with the button showing a busy label.
async function busy(button, label, work) {
  const before = button?.innerHTML;
  if (button) {
    button.disabled = true;
    button.textContent = label;
  }
  try {
    return await work();
  } finally {
    if (button) {
      button.disabled = false;
      button.innerHTML = before;
    }
  }
}

$("[data-submit-approval]")?.addEventListener("click", async (e) => {
  // Dealers and admins publish straight away; owners wait for review.
  const publishes = "publishes" in e.currentTarget.dataset;
  try {
    await api.post(`${base}/submit`);
    reloadWithFlash(publishes ? "Published — the listing is live." : "Submitted for approval.");
  } catch (err) {
    fail(err);
  }
});

// --- Delete business --------------------------------------------------------
// Can't be undone, so the name has to be typed before the button unlocks.
$("[data-delete-business]")?.addEventListener("click", () => {
  const modal = openModal(
    "Delete business",
    `<form class="space-y-3">
      <p class="text-sm text-ink-700">This permanently deletes <strong>${esc(biz.name)}</strong> with its website, photos, reviews, leads, bookings and orders. Any QR boards go back to the unassigned pool.</p>
      <div>
        <label class="block text-xs font-semibold text-ink-700 mb-1">Type the business name to confirm</label>
        <input name="confirmName" class="input" autocomplete="off" />
      </div>
      <p class="text-sm text-red-700 bg-red-50 rounded-md px-3 py-2" data-delete-error hidden></p>
      <div class="flex justify-end gap-2">
        <button type="button" data-close class="btn-secondary px-4 py-2 text-sm">Keep it</button>
        <button disabled data-confirm class="btn-primary !bg-red-600 hover:!bg-red-700 px-4 py-2 text-sm disabled:opacity-50">Delete for good</button>
      </div>
    </form>`,
  );
  const form = $("form", modal.body);
  const confirm = $("[data-confirm]", form);
  form.confirmName.focus();
  form.confirmName.addEventListener("input", () => {
    confirm.disabled = form.confirmName.value.trim().toLowerCase() !== biz.name.trim().toLowerCase();
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (confirm.disabled) return;
    try {
      const { data } = await busy(confirm, "Deleting…", () => api.delete(base));
      const refund = data?.refundedPoints ? ` ${data.refundedPoints} point${data.refundedPoints === 1 ? "" : "s"} returned to your balance.` : "";
      reloadWithFlash(`Deleted “${biz.name}”.${refund}`, "/dashboard");
    } catch (err) {
      showError($("[data-delete-error]", form), errorMessage(err));
    }
  });
});

// --- Logo ---------------------------------------------------------------
const logoForm = $("[data-logo-form]");
if (logoForm) {
  const preview = $("[data-logo-preview]", logoForm);
  const letter = $("[data-logo-letter]", logoForm);
  const logoInput = $('[data-upload-field="business-logo"] [data-upload-url]', logoForm);
  const syncLogo = () => {
    const url = logoInput.value.trim();
    preview.hidden = !url;
    letter.hidden = Boolean(url);
    if (url) {
      preview.style.visibility = "visible";
      preview.src = url;
    }
  };
  preview.addEventListener("error", () => (preview.style.visibility = "hidden"));
  logoInput.addEventListener("input", syncLogo);

  // An uploaded logo or cover is saved at once — no need to press a button.
  $$("[data-upload-field]", logoForm).forEach((field) => {
    const input = $("[data-upload-url]", field);
    const saved = $("[data-upload-saved]", field);
    const error = $("[data-upload-error]", field);
    const what = input.name === "logoUrl" ? "Logo" : "Cover image";
    const save = async (value, done, failed) => {
      error.hidden = true;
      saved.hidden = false;
      saved.textContent = "Saving…";
      try {
        await api.patch(base, { [input.name]: value });
        saved.textContent = done;
      } catch (err) {
        saved.hidden = true;
        error.textContent = `${failed}: ${errorMessage(err)}`;
        error.hidden = false;
      }
    };
    field.addEventListener("upload:done", (e) => save(e.detail.url, `${what} saved.`, "Uploaded, but not saved"));
    field.addEventListener("upload:cleared", () => save(null, `${what} removed.`, "Could not remove"));
  });
}

// --- Details ----------------------------------------------------------------
const details = $("[data-details-form]");
otherCategory(details);
initAiDescription(details);
if (details) {
  initDetectLocation(details);

  details.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(details));
    showError(errorBox, "");
    try {
      await busy($("[data-save]", details), "Saving…", () =>
        api.patch(base, {
          name: f.name,
          description: f.description,
          ...categoryFields(f),
          businessType: f.businessType,
          phone: f.phone,
          whatsappNumber: f.whatsappNumber?.trim() || null,
          addressLine1: f.addressLine1,
          city: f.city,
          state: f.state,
          // Optional: an emptied box clears it.
          postalCode: f.postalCode?.trim() || null,
          latitude: Number(f.latitude),
          longitude: Number(f.longitude),
          email: f.email || undefined,
          website: f.website || undefined,
          addressLine2: f.addressLine2 || undefined,
        }),
      );
      reloadWithFlash("Details saved.");
    } catch (err) {
      fail(err);
    }
  });
}

// --- Hours ------------------------------------------------------------------
const hoursForm = $("[data-hours-form]");
if (hoursForm) {
  $$("[data-day]", hoursForm).forEach((row) =>
    $("[data-closed]", row).addEventListener("change", (e) => ($("[data-times]", row).hidden = e.target.checked)),
  );
  hoursForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const hours = $$("[data-day]", hoursForm).map((row) => ({
      dayOfWeek: Number(row.dataset.day),
      openTime: $("[data-open]", row).value,
      closeTime: $("[data-close]", row).value,
      isClosed: $("[data-closed]", row).checked,
    }));
    try {
      await busy($("[data-save]", hoursForm), "Saving…", () => api.put(`${base}/hours`, { hours }));
      reloadWithFlash("Opening hours saved.");
    } catch (err) {
      fail(err);
    }
  });
}

// --- Services (the business's photos, shown under that tab) -----------------
// --- Photo boxes shared by Services, Slider and Our Gallery ------------------
// Adding photos: each chosen photo gets its caption box straight away; they
// upload together, in the order chosen, then onAdd gets [{url, caption}].
const isVideo = (file) => file.type.startsWith("video/");

function addPhotosWithCaptions(files, { purpose, where, onAdd }) {
  const modal = openModal(
    `Add ${files.length} photo${files.length === 1 ? "" : "s"}`,
    `<form class="space-y-3">
      <p class="text-xs text-ink-500">Type a caption for any photo — it shows ${where} on your website. Leave it empty for none.</p>
      <div class="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
        ${files
          .map(
            (f, i) => `<div class="flex items-center gap-3 rounded-lg border border-gray-200 p-2">
              ${
                isVideo(f)
                  ? `<video src="${URL.createObjectURL(f)}" muted playsinline class="h-16 w-24 shrink-0 rounded-md bg-gray-100 object-cover"></video>`
                  : `<img src="${URL.createObjectURL(f)}" alt="" class="h-16 w-24 shrink-0 rounded-md bg-gray-100 object-cover" />`
              }
              <div class="min-w-0 flex-1">
                <p class="mb-1 truncate text-[11px] text-ink-400">${i + 1}. ${esc(f.name)}</p>
                <input name="caption-${i}" maxlength="200" class="input py-1.5 text-sm" placeholder="Caption (optional)" />
              </div>
            </div>`,
          )
          .join("")}
      </div>
      <button class="btn-primary w-full py-2.5" data-save>Add ${files.length === 1 ? "photo" : `${files.length} photos`}</button>
    </form>`,
  );
  const form = $("form", modal.body);
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const button = $("[data-save]", form);
    button.disabled = true;
    const added = [];
    for (const [i, file] of files.entries()) {
      button.textContent = `Uploading ${i + 1} of ${files.length}…`;
      try {
        const caption = form.elements[`caption-${i}`].value.trim();
        added.push(isVideo(file) ? { url: await uploadVideo(file), caption, type: "video" } : { url: await uploadImage(file, purpose), caption });
      } catch (err) {
        showError(errorBox, `${file.name}: ${errorMessage(err)}`);
      }
    }
    modal.close();
    if (added.length) await onAdd(added);
  });
}

// Edit: change a photo and/or its caption; onSave gets {url, caption}.
function editPhotoModal({ title, url, caption, purpose, where, onSave }) {
  const modal = openModal(
    title,
    `<form class="space-y-3">
      <img src="${esc(url)}" alt="" class="aspect-video w-full rounded-lg bg-gray-100 object-cover" data-edit-preview />
      <label class="btn-secondary w-full cursor-pointer py-2 text-sm">${icon("upload", { size: 14 })} <span data-edit-change>Change photo</span>
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden" data-edit-file />
      </label>
      <div>
        <label class="mb-1 block text-xs font-semibold text-ink-700" for="edit-caption">Caption (optional)</label>
        <input id="edit-caption" name="caption" maxlength="200" class="input" value="${esc(caption ?? "")}" placeholder="e.g. Our dining hall" />
        <p class="mt-1 text-[11px] text-ink-500">Shown ${where} on your website. Leave it empty for none.</p>
      </div>
      <button class="btn-primary w-full py-2.5" data-save>Save</button>
    </form>`,
  );
  const form = $("form", modal.body);
  let file = null;
  $("[data-edit-file]", form).addEventListener("change", (e) => {
    file = e.target.files[0] ?? null;
    if (!file) return;
    $("[data-edit-preview]", form).src = URL.createObjectURL(file);
    $("[data-edit-change]", form).textContent = file.name;
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveButton = $("[data-save]", form);
    saveButton.disabled = true;
    saveButton.textContent = file ? "Uploading…" : "Saving…";
    try {
      await onSave({ url: file ? await uploadImage(file, purpose) : url, caption: form.elements.caption.value.trim() });
    } catch (err) {
      showError(errorBox, errorMessage(err));
      saveButton.disabled = false;
      saveButton.textContent = "Save";
    }
  });
}

// Edit one top-slider slide: its photo or video, caption, and the product
// category it opens on the website (the Folder template's product list).
function editSlideModal({ title, slide, categories, onSave }) {
  const media = (url, video) =>
    video
      ? `<video src="${esc(url)}" muted loop playsinline autoplay class="aspect-video w-full rounded-lg bg-gray-100 object-cover" data-edit-preview></video>`
      : `<img src="${esc(url)}" alt="" class="aspect-video w-full rounded-lg bg-gray-100 object-cover" data-edit-preview />`;
  const options = [...new Set([...categories, ...(slide.category ? [slide.category] : [])])];
  const modal = openModal(
    title,
    `<form class="space-y-3">
      <div data-edit-media>${media(slide.url, slide.type === "video")}</div>
      <label class="btn-secondary w-full cursor-pointer py-2 text-sm">${icon("upload", { size: 14 })} <span data-edit-change>Change photo or video</span>
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm" class="hidden" data-edit-file />
      </label>
      <div>
        <label class="mb-1 block text-xs font-semibold text-ink-700" for="edit-caption">Caption (optional)</label>
        <input id="edit-caption" name="caption" maxlength="200" class="input" value="${esc(slide.caption ?? "")}" placeholder="e.g. New arrivals" />
      </div>
      <div>
        <label class="mb-1 block text-xs font-semibold text-ink-700" for="edit-category">When tapped, show products in</label>
        <select id="edit-category" name="category" class="input">
          <option value="">No category</option>
          ${options.map((c) => `<option value="${esc(c)}" ${c === slide.category ? "selected" : ""}>${esc(c)}</option>`).join("")}
        </select>
        <p class="mt-1 text-[11px] text-ink-500">${
          options.length
            ? "On the Folder website template, tapping this slide lists only these products."
            : "Give your products a category in Products, then pick one here."
        }</p>
      </div>
      <p class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" data-slide-error hidden></p>
      <button class="btn-primary w-full py-2.5" data-save>Save</button>
    </form>`,
  );
  const form = $("form", modal.body);
  let file = null;
  $("[data-edit-file]", form).addEventListener("change", (e) => {
    file = e.target.files[0] ?? null;
    if (!file) return;
    $("[data-edit-media]", form).innerHTML = media(URL.createObjectURL(file), isVideo(file));
    $("[data-edit-change]", form).textContent = file.name;
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveButton = $("[data-save]", form);
    saveButton.disabled = true;
    saveButton.textContent = file ? "Uploading…" : "Saving…";
    try {
      let { url, type } = slide;
      if (file) {
        type = isVideo(file) ? "video" : "image";
        url = type === "video" ? await uploadVideo(file) : await uploadImage(file, "site-slider");
      }
      await onSave({ url, type, caption: form.elements.caption.value.trim(), category: form.elements.category.value });
    } catch (err) {
      showError($("[data-slide-error]", form), errorMessage(err));
      saveButton.disabled = false;
      saveButton.textContent = "Save";
    }
  });
}

// --- Services -----------------------------------------------------------------
// The listing's photos, shown in the website's Services section in this order.
const servicePhotos = pageData("service-photos-data");
if (servicePhotos) {
  const ids = servicePhotos.map((p) => p.id);
  $("[data-service-upload]")?.addEventListener("change", (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    addPhotosWithCaptions(files, {
      purpose: "business-photos",
      where: "with the photo",
      onAdd: async (added) => {
        let saved = 0;
        for (const p of added) {
          try {
            await api.post(`${base}/photos`, { url: p.url, caption: p.caption || undefined });
            saved += 1;
          } catch (err) {
            fail(err);
          }
        }
        if (saved) reloadWithFlash(`${saved} photo${saved === 1 ? "" : "s"} added to Services.`);
      },
    });
  });
  $$("[data-service-edit]").forEach((button) =>
    button.addEventListener("click", () => {
      const i = Number(button.dataset.serviceEdit);
      const photo = servicePhotos[i];
      editPhotoModal({
        title: `Edit photo ${i + 1}`,
        url: photo.url,
        caption: photo.caption,
        purpose: "business-photos",
        where: "with the photo",
        onSave: async ({ url, caption }) => {
          await api.patch(`${base}/photos/${photo.id}`, { url, caption: caption || null });
          reloadWithFlash(`Photo ${i + 1} saved.`);
        },
      });
    }),
  );
  $$("[data-service-move]").forEach((button) =>
    button.addEventListener("click", async () => {
      const from = Number(button.dataset.serviceMove);
      const to = Number(button.dataset.to);
      [ids[from], ids[to]] = [ids[to], ids[from]];
      try {
        await api.put(`${base}/photos/order`, { ids });
        reloadWithFlash("Order saved.");
      } catch (err) {
        fail(err);
      }
    }),
  );
  $$("[data-service-remove]").forEach((button) =>
    button.addEventListener("click", async () => {
      try {
        await api.delete(`${base}/photos/${button.dataset.serviceRemove}`);
        reloadWithFlash("Photo removed from Services.");
      } catch (err) {
        fail(err);
      }
    }),
  );
}

// --- Slider / Our Gallery ----------------------------------------------------
// The website's own photo sets. Every change saves the whole list straight
// away; the website picks it up on its next visit.
const imageSet = pageData("image-set-data");
if (imageSet) {
  const { kind, max } = imageSet;
  const images = [...imageSet.images];
  const where = kind === "slider" ? "your slider" : "your gallery";
  const save = async (message) => {
    try {
      await api.put(`${base}/site/${kind}`, { images });
      reloadWithFlash(message);
    } catch (err) {
      fail(err);
    }
  };

  const shownWhere = kind === "gallery" ? "under the photo" : "over the bottom of the photo in your slider";
  // Adding photos, each with its caption, in the order chosen.
  $("[data-image-upload]")?.addEventListener("change", (e) => {
    const files = [...e.target.files].slice(0, max - images.length);
    e.target.value = "";
    if (!files.length) return;
    addPhotosWithCaptions(files, {
      purpose: `site-${kind}`,
      where: shownWhere,
      onAdd: async (added) => {
        images.push(...added);
        await save(`${added.length} photo${added.length === 1 ? "" : "s"} added to ${where}.`);
      },
    });
  });
  $$("[data-image-move]").forEach((button) =>
    button.addEventListener("click", () => {
      const from = Number(button.dataset.imageMove);
      const to = Number(button.dataset.to);
      [images[from], images[to]] = [images[to], images[from]];
      save("Order saved.");
    }),
  );
  // Edit: change a photo and its caption, keeping its place in the list.
  $$("[data-image-edit]").forEach((button) =>
    button.addEventListener("click", () => {
      const i = Number(button.dataset.imageEdit);
      const current = typeof images[i] === "string" ? { url: images[i], caption: "" } : images[i];
      if (kind === "slider") {
        editSlideModal({
          title: `Edit slide ${i + 1}`,
          slide: current,
          categories: imageSet.categories ?? [],
          onSave: async (slide) => {
            images[i] = slide;
            await save(`Slide ${i + 1} saved.`);
          },
        });
        return;
      }
      editPhotoModal({
        title: `Edit photo ${i + 1}`,
        url: current.url,
        caption: current.caption,
        purpose: `site-${kind}`,
        where: shownWhere,
        onSave: async (photo) => {
          images[i] = photo;
          await save(`Photo ${i + 1} saved.`);
        },
      });
    }),
  );
  $$("[data-image-remove]").forEach((button) =>
    button.addEventListener("click", () => {
      images.splice(Number(button.dataset.imageRemove), 1);
      save(`Photo removed from ${where}.`);
    }),
  );
  // Whether the slider moves by itself, and how long each photo shows.
  const moveForm = $("[data-slider-settings]");
  moveForm?.elements.auto.addEventListener("change", () => (moveForm.elements.seconds.disabled = !moveForm.elements.auto.checked));
  moveForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const seconds = moveForm.elements.seconds.value;
    try {
      const { data } = await busy($("[data-save]", moveForm), "Saving…", () =>
        api.put(`${base}/site/${kind}/settings`, {
          auto: moveForm.elements.auto.checked,
          seconds: seconds ? Number(seconds) : null,
          ...(moveForm.elements.perView ? { perView: Number(moveForm.elements.perView.value) } : {}),
        }),
      );
      const pace = (data.seconds ? `, ${data.seconds} seconds a photo` : "") + (data.perView ? `, ${data.perView} at a time on phones` : "");
      reloadWithFlash(data.auto ? `Saved: ${where} moves by itself${pace}.` : `Saved: ${where} stays still until a visitor moves it.`);
    } catch (err) {
      fail(err);
    }
  });
  $("[data-gallery-title-form]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      const { data } = await busy($("[data-save]", form), "Saving…", () =>
        api.put(`${base}/site/gallery/title`, { title: form.elements.title.value.trim() }),
      );
      reloadWithFlash(`Section name saved: “${data.title}”.`);
    } catch (err) {
      fail(err);
    }
  });
}

// --- About us text style (Contact) --------------------------------------------
const aboutForm = $("[data-about-style-form]");
if (aboutForm) {
  const preview = $("[data-about-preview]", aboutForm);
  const loaded = new Set();
  // Shows the chosen font and size in the preview, loading the font once.
  const showPreview = () => {
    const font = aboutForm.elements.font.selectedOptions[0];
    const size = aboutForm.elements.size.selectedOptions[0];
    const google = font?.dataset.google;
    if (google && !loaded.has(google)) {
      loaded.add(google);
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${google}&display=swap`;
      document.head.append(link);
    }
    preview.style.fontFamily = font?.dataset.stack ?? "";
    preview.style.fontSize = size?.dataset.px ?? "";
  };
  aboutForm.elements.font.addEventListener("change", showPreview);
  aboutForm.elements.size.addEventListener("change", showPreview);
  showPreview();
  aboutForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await busy($("[data-save]", aboutForm), "Saving…", () =>
        api.put(`${base}/site/about/style`, {
          font: aboutForm.elements.font.value || null,
          size: aboutForm.elements.size.value || null,
        }),
      );
      reloadWithFlash("About us text style saved. Your website shows it now.");
    } catch (err) {
      fail(err);
    }
  });
}

// --- Reviews & QR -----------------------------------------------------------
$("[data-review-links-form]")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const f = Object.fromEntries(new FormData(form));
  try {
    await busy($("[data-save]", form), "Saving…", () =>
      api.patch(`${base}/review-links`, { ...f, preferredReviewChannel: f.preferredReviewChannel || null }),
    );
    reloadWithFlash("Saved. Your QR board is ready to print.");
  } catch (err) {
    fail(err);
  }
});

// --- Social Media -----------------------------------------------------------
// Same endpoint as Reviews & QR; it only changes the fields this form sends.
$("[data-social-links-form]")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  // The WhatsApp number belongs to the listing itself (the same as in Contact); the rest are review links.
  const { whatsappNumber, ...links } = Object.fromEntries(new FormData(form));
  try {
    await busy($("[data-save]", form), "Saving…", async () => {
      if (whatsappNumber !== undefined) {
        await api.patch(base, { whatsappNumber: whatsappNumber.trim() || null });
      }
      return api.patch(`${base}/review-links`, links);
    });
    reloadWithFlash("WhatsApp number, Google Maps and social media links saved.");
  } catch (err) {
    fail(err);
  }
});

// "Find your business on Google" (Google Places): pick a match, its Place ID is saved.
const places = $("[data-places-search]");
if (places) {
  const go = $("[data-places-go]", places);
  const query = $("[data-places-query]", places);
  const list = $("[data-places-results]", places);
  const note = (text) => (list.innerHTML = `<li class="text-xs text-ink-500">${esc(text)}</li>`);
  const mapsUrl = () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.value.trim())}`;
  // Google Maps itself, for when the search here can't be used: find the business there and copy its Share link.
  const mapsHelp = (lead) =>
    (list.innerHTML = `<li class="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-ink-700">${esc(lead)}
      <a href="${esc(mapsUrl())}" target="_blank" rel="noopener" class="font-semibold text-brand-700 hover:underline">Open Google Maps</a>,
      find your business, tap <b>Share</b>, copy the link and paste it in the box below.</li>`);
  const search = async () => {
    // No Google Places key on this server: Search opens Google Maps for what's typed.
    if (places.dataset.placesApi === "0") {
      window.open(mapsUrl(), "_blank", "noopener");
      return mapsHelp("Google Maps opened in a new tab.");
    }
    showError(errorBox, "");
    go.disabled = true;
    note("Searching Google…");
    try {
      const res = await api.get(`${base}/review-links/google-places`, { q: query.value.trim() });
      const found = res.data.places;
      if (!found.length) return note("No match on Google. Try another name, or paste your Google Maps share link below.");
      list.innerHTML = found
        .map(
          (p, i) => `<li><button type="button" data-place="${i}" class="flex w-full items-start gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left hover:border-brand-500 hover:bg-brand-50">
            <span class="mt-0.5 text-brand-600">${icon("map-pin", 15)}</span>
            <span class="min-w-0"><span class="block text-sm font-semibold text-ink-900">${esc(p.name)}</span><span class="block text-[11px] text-ink-500">${esc(p.address)}</span></span>
          </button></li>`,
        )
        .join("");
      $$("[data-place]", list).forEach((button) =>
        button.addEventListener("click", async () => {
          const place = found[Number(button.dataset.place)];
          // On the Visiting Card's details: fill the field; the form's one Save saves it.
          if (places.hasAttribute("data-places-fill")) {
            const row = places.parentElement;
            $("[data-place-id]", row).value = place.id;
            const reviewUrl = $("[data-review-url]", row);
            // A pasted link would win over the Place ID, so it is cleared.
            reviewUrl.value = "";
            reviewUrl.dataset.cleared = "1";
            list.innerHTML = `<li class="flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-50 px-3 py-2 text-xs"><span class="text-brand-600">${icon("check", 14)}</span><span><b>${esc(place.name)}</b> selected — press Save.</span></li>`;
            return;
          }
          try {
            await busy(button, "Saving…", () => api.patch(`${base}/review-links`, { googlePlaceId: place.id, googleReviewUrl: null }));
            reloadWithFlash(`Connected to ${place.name} on Google. Customers now go straight to its review box.`);
          } catch (err) {
            fail(err);
          }
        }),
      );
    } catch (err) {
      // Shown right here (the page's error box is out of sight up top), with Google Maps to fall back on.
      mapsHelp(errorMessage(err));
    } finally {
      go.disabled = false;
    }
  };
  go.addEventListener("click", search);
  query.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      search();
    }
  });
}

// Scannable thumbnails of the shop's boards.
$$("[data-board-thumb]").forEach((slot) =>
  renderQrDataUrl(boardUrl(slot.dataset.boardThumb), 160)
    .then((url) => (slot.outerHTML = `<img src="${url}" alt="QR code ${slot.dataset.boardThumb}" class="h-14 w-14" />`))
    .catch(() => undefined),
);
$$("[data-board-preview]").forEach((button) =>
  button.addEventListener("click", () => boardPreviewModal(button.dataset.boardPreview, biz.name, button.dataset.boardChannel || null)),
);
$$("[data-board-download]").forEach((button) =>
  button.addEventListener("click", async () => {
    const code = button.dataset.boardDownload;
    try {
      downloadDataUrl(await renderBoardQrDataUrl(code), `${code}-qr.png`);
    } catch {
      showError(errorBox, "Could not generate that QR image. Try the View option instead.");
    }
  }),
);
// Re-point an issued board at a different platform.
$$("[data-board-channel-select]").forEach((select) =>
  select.addEventListener("change", async () => {
    try {
      const { data: updated } = await api.patch(`${base}/qr-codes/${select.dataset.boardChannelSelect}`, { channel: select.value || null });
      reloadWithFlash(
        `${select.dataset.boardCode} now sends people to ${updated.channel ? CHANNEL_LABELS[updated.channel] : "your default channel"}.`,
      );
    } catch (err) {
      fail(err);
    }
  }),
);

// --- SEO --------------------------------------------------------------------
// Character counters and a live Google-result preview while typing; an
// empty box previews the text written from the listing.
const seoForm = $("[data-seo-form]");
if (seoForm) {
  const preview = {
    seoTitle: $("[data-preview-title]", seoForm),
    seoDescription: $("[data-preview-description]", seoForm),
  };
  const sync = () => {
    $$("[data-counter]", seoForm).forEach((counter) => {
      const length = seoForm[counter.dataset.counter].value.trim().length;
      const max = Number(counter.dataset.max);
      counter.textContent = `${length}/${max}`;
      counter.classList.toggle("text-red-600", length > max);
    });
    Object.entries(preview).forEach(([name, el]) => {
      el.textContent = seoForm[name].value.trim() || el.dataset.fallback;
    });
  };
  ["seoTitle", "seoDescription"].forEach((name) => seoForm[name].addEventListener("input", sync));
  sync();

  // "Generate with AI" fills all three boxes from the listing (nothing is
  // saved until the owner presses Save), with an Undo back to what was there.
  const fields = ["seoTitle", "seoDescription", "seoKeywords"];
  const generateButton = $("[data-seo-generate]", seoForm);
  const aiStatus = $("[data-seo-ai-status]", seoForm);
  const showAi = (text, tone = "muted", undo = null) => {
    aiStatus.hidden = !text;
    aiStatus.className = `-mt-2 text-[11px] ${tone === "error" ? "text-red-600" : "text-ink-500"}`;
    aiStatus.textContent = text;
    if (undo) {
      const link = document.createElement("button");
      link.type = "button";
      link.className = "ml-1 font-semibold text-brand-600 hover:underline";
      link.textContent = "Undo";
      link.addEventListener("click", () => {
        fields.forEach((name) => (seoForm[name].value = undo[name]));
        sync();
        showAi("");
      });
      aiStatus.append(link);
    }
  };
  async function generateSeo() {
    const before = Object.fromEntries(fields.map((name) => [name, seoForm[name].value]));
    generateButton.disabled = true;
    fields.forEach((name) => (seoForm[name].readOnly = true));
    showAi("✨ Writing your Google title, description and keywords…");
    try {
      const { data } = await api.post(`${base}/seo/generate`);
      fields.forEach((name) => (seoForm[name].value = data[name]));
      sync();
      const hadText = fields.some((name) => before[name].trim());
      showAi(
        data.source === "builtin"
          ? "Suggested from your listing — edit it, then press Save."
          : "Written by AI — check it, edit anything that isn't right, then press Save.",
        "muted",
        hadText ? before : null,
      );
    } catch (err) {
      showAi(errorMessage(err), "error");
    } finally {
      generateButton.disabled = false;
      fields.forEach((name) => (seoForm[name].readOnly = false));
    }
  }
  generateButton.addEventListener("click", generateSeo);
  // Nothing written yet: start them off with a draft straight away.
  if (fields.every((name) => !seoForm[name].value.trim())) generateSeo();

  seoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(seoForm));
    showError(errorBox, "");
    try {
      await busy($("[data-save]", seoForm), "Saving…", () =>
        api.patch(base, {
          seoTitle: f.seoTitle.trim() || null,
          seoDescription: f.seoDescription.trim() || null,
          seoKeywords: f.seoKeywords.trim() || null,
        }),
      );
      reloadWithFlash("SEO saved.");
    } catch (err) {
      fail(err);
    }
  });
}

// --- Products ---------------------------------------------------------------
function openProductForm(product) {
  const template = $("#product-form-template");
  const modal = openModal(product ? `Edit ${product.name}` : "Add a product", template.innerHTML);
  const form = $("[data-product-form]", modal.body);
  initUploadFields(form);

  const stockField = $("[data-stock-field]", form);
  const trackStock = $("[data-track-stock]", form);
  const preview = $("[data-image-preview]", form);
  trackStock.addEventListener("change", () => (stockField.hidden = !trackStock.checked));
  const syncPreview = () => {
    const url = form.imageUrl.value.trim();
    preview.hidden = !url;
    if (url) preview.src = url;
  };
  preview.addEventListener("error", () => (preview.hidden = true));
  form.imageUrl.addEventListener("input", syncPreview);

  if (product) {
    form.name.value = product.name;
    form.description.value = product.description ?? "";
    form.price.value = String(product.priceCents / 100);
    form.compareAt.value = product.compareAtCents == null ? "" : String(product.compareAtCents / 100);
    form.imageUrl.value = product.imageUrl ?? "";
    form.sku.value = product.sku ?? "";
    form.category.value = product.category ?? "";
    trackStock.checked = product.trackStock;
    form.stock.value = String(product.stock);
    form.isActive.checked = product.isActive ?? true;
    stockField.hidden = !product.trackStock;
    $("[data-submit]", form).textContent = "Save changes";
    syncPreview();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name.value.trim(),
      description: form.description.value.trim() || null,
      priceCents: Math.round(Number(form.price.value || 0) * 100),
      compareAtCents: form.compareAt.value.trim() === "" ? null : Math.round(Number(form.compareAt.value) * 100),
      imageUrl: form.imageUrl.value.trim() || null,
      sku: form.sku.value.trim() || null,
      category: form.category.value.trim() || null,
      trackStock: trackStock.checked,
      stock: Math.max(0, Math.round(Number(form.stock.value || 0))),
      isActive: form.isActive.checked,
    };
    const formError = $("[data-form-error]", form);
    showError(formError, "");
    try {
      await busy($("[data-submit]", form), "Saving…", () =>
        product ? api.patch(`${base}/products/${product.id}`, payload) : api.post(`${base}/products`, payload),
      );
      reloadWithFlash(
        product ? `Updated “${payload.name}”.` : `Added “${payload.name}” to your catalogue.`,
        product ? undefined : "?section=Products",
      );
    } catch (err) {
      showError(formError, errorMessage(err));
    }
  });
}
$$("[data-product-create]").forEach((button) => button.addEventListener("click", () => openProductForm(null)));
$$("[data-product-edit]").forEach((button) =>
  button.addEventListener("click", () => openProductForm(JSON.parse(button.dataset.productEdit))),
);
// Quick on/off without opening the form — the switch shops reach for most.
$$("[data-product-toggle]").forEach((button) =>
  button.addEventListener("click", async () => {
    try {
      await api.patch(`${base}/products/${button.dataset.productToggle}`, { isActive: button.dataset.active !== "1" });
      window.location.reload();
    } catch (err) {
      fail(err);
    }
  }),
);
$$("[data-product-delete]").forEach((button) =>
  button.addEventListener("click", () => {
    const name = button.dataset.name;
    const modal = openModal(
      "Remove product",
      `<p class="text-sm text-ink-700">Remove “${name.replace(/</g, "&lt;")}” from your catalogue? Past orders keep their details.</p>
      <div class="mt-4 flex justify-end gap-2">
        <button type="button" data-close class="btn-secondary px-4 py-2 text-sm">Keep it</button>
        <button type="button" data-confirm class="btn-primary !bg-red-600 hover:!bg-red-700 px-4 py-2 text-sm">Remove</button>
      </div>`,
    );
    $("[data-confirm]", modal.body).addEventListener("click", async () => {
      try {
        await api.delete(`${base}/products/${button.dataset.productDelete}`);
        reloadWithFlash(`Removed “${name}”.`);
      } catch (err) {
        modal.close();
        fail(err);
      }
    });
  }),
);

// --- Orders -----------------------------------------------------------------
$$("[data-order-expand]").forEach((button) =>
  button.addEventListener("click", () => {
    const details = $(`[data-order-details="${button.dataset.orderExpand}"]`);
    details.hidden = !details.hidden;
    $('[data-when="closed"]', button).hidden = !details.hidden;
    $('[data-when="open"]', button).hidden = details.hidden;
    button.setAttribute("aria-label", details.hidden ? "Show order details" : "Hide order details");
  }),
);

async function setOrderStatus(button) {
  const orderId = button.dataset.order;
  const buttons = $$(`[data-order="${orderId}"]`);
  buttons.forEach((b) => (b.disabled = true));
  showError(errorBox, "");
  try {
    await api.patch(`${base}/orders/${orderId}/status`, { status: button.dataset.orderStatus });
    window.location.reload();
  } catch (err) {
    buttons.forEach((b) => (b.disabled = false));
    fail(err);
  }
}
$$("[data-order-status]").forEach((button) =>
  button.addEventListener("click", () => {
    if (button.dataset.orderStatus !== "CANCELLED") return setOrderStatus(button);
    const modal = openModal(
      "Cancel order",
      `<p class="text-sm text-ink-700">Cancel order ${button.dataset.number}? Any counted stock goes back.</p>
      <div class="mt-4 flex justify-end gap-2">
        <button type="button" data-close class="btn-secondary px-4 py-2 text-sm">Keep order</button>
        <button type="button" data-confirm class="btn-primary !bg-red-600 hover:!bg-red-700 px-4 py-2 text-sm">Cancel order</button>
      </div>`,
    );
    $("[data-confirm]", modal.body).addEventListener("click", () => {
      modal.close();
      setOrderStatus(button);
    });
  }),
);

// --- Customers --------------------------------------------------------------
function csvCell(value) {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Walks every page so the download is the whole list, not just what is on
// screen — a shop exporting its customers wants all of them.
const exportButton = $("[data-export-customers]");
exportButton?.addEventListener("click", async () => {
  exportButton.disabled = true;
  $("span", exportButton).textContent = "Preparing…";
  showError(errorBox, "");
  try {
    const rows = [];
    let current = 1;
    let pages = 1;
    do {
      const res = await api.get(`${base}/customers`, { page: current, pageSize: 50 });
      rows.push(...res.data);
      pages = res.meta.totalPages;
      current += 1;
    } while (current <= pages);

    const header = ["Name", "Phone", "Email", "City", "Address", "Orders", "Total spent", "First order", "Last order"];
    const body = rows.map((c) =>
      [
        c.name,
        c.phone,
        c.email ?? "",
        c.city,
        c.address,
        c.orderCount,
        (c.totalSpentCents / 100).toFixed(2),
        new Date(c.firstOrderAt).toLocaleDateString(),
        new Date(c.lastOrderAt).toLocaleDateString(),
      ]
        .map(csvCell)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...body].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${biz.slug}-customers.csv`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    fail(err);
  } finally {
    exportButton.disabled = false;
    $("span", exportButton).textContent = "Export CSV";
  }
});

// --- Features ----------------------------------------------------------------
// The dealer who set the business up (a point each, returned when turned
// off) or an admin (free) picks what the business gets: its website, the
// digital visiting card, gold-rate posters (partials/features.blade.php).
const featuresPanel = $("[data-features-panel]");
// The "Features" button by Clone opens and closes the panel.
const featuresToggle = $("[data-features-toggle]");
if (featuresPanel && featuresToggle) {
  featuresToggle.addEventListener("click", () => {
    const open = featuresPanel.hidden;
    featuresPanel.hidden = !open;
    featuresToggle.setAttribute("aria-expanded", String(open));
    if (open) featuresPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}
if (featuresPanel) {
  const boxes = $$("[data-feature]", featuresPanel);
  const saveFeatures = $("[data-save-features]", featuresPanel);
  const summary = $("[data-features-summary]", featuresPanel);
  const balanceEl = $("[data-points-balance]", featuresPanel);
  const charged = !!balanceEl;
  const balance = charged ? Number(balanceEl.textContent) : 0;
  const before = new Set(boxes.filter((b) => b.checked).map((b) => b.value));
  const chosen = () => boxes.filter((b) => b.checked).map((b) => b.value);

  // Each feature's price comes from the admin's pricing (FeaturePlans).
  const costOf = (key) => Number(boxes.find((b) => b.value === key)?.dataset.cost || 0);
  const pts = (n) => `${n} point${n === 1 ? "" : "s"}`;

  const refresh = () => {
    const now = new Set(chosen());
    const added = [...now].filter((f) => !before.has(f));
    const removed = [...before].filter((f) => !now.has(f));
    const cost = added.reduce((sum, f) => sum + costOf(f), 0);
    const changed = added.length + removed.length > 0;
    const short = charged && cost > balance;
    const timedAdded = added.some((f) => boxes.find((b) => b.value === f)?.dataset.timed === "1");
    saveFeatures.disabled = !changed || short;
    summary.classList.toggle("text-red-700", short);
    summary.textContent = !changed
      ? ""
      : short
        ? `You need ${pts(cost)} but have ${balance}. Ask the admin to add more.`
        : charged
          ? `${[cost && `Uses ${pts(cost)}`, removed.length && "unlimited features give their points back"].filter(Boolean).join("; ")}${
              timedAdded ? ". Features with an end date need renewing and aren't refunded" : ""
            }.`
          : "Unsaved changes.";
  };
  boxes.forEach((b) => b.addEventListener("change", refresh));

  // Renew a timed feature: another term for its points.
  $$("[data-renew-feature]", featuresPanel).forEach((button) =>
    button.addEventListener("click", async () => {
      const cost = Number(button.dataset.renewCost || 0);
      if (charged && cost > balance) {
        return showError(errorBox, `Renewing ${button.dataset.renewLabel} needs ${pts(cost)} but you have ${balance}. Ask the admin to add more.`);
      }
      showError(errorBox, "");
      button.disabled = true;
      try {
        const { data } = await api.post(`${base}/features/${button.dataset.renewFeature}/renew`);
        const until = data.expiresAt ? new Date(data.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null;
        reloadWithFlash(
          `${button.dataset.renewLabel} renewed${until ? ` until ${until}` : ""}${data.spentPoints ? ` — ${pts(data.spentPoints)} used` : ""}.`,
        );
      } catch (err) {
        fail(err);
        button.disabled = false;
      }
    }),
  );

  saveFeatures.addEventListener("click", async () => {
    showError(errorBox, "");
    saveFeatures.disabled = true;
    try {
      const { data } = await api.put(`${base}/features`, { features: chosen() });
      const parts = [];
      if (data.spentPoints) parts.push(`${data.spentPoints} point${data.spentPoints === 1 ? "" : "s"} used`);
      if (data.refundedPoints) parts.push(`${data.refundedPoints} returned`);
      reloadWithFlash(`Features saved${parts.length ? ` — ${parts.join(", ")}` : ""}.`);
    } catch (err) {
      fail(err);
      refresh();
    }
  });
}
