import Swiper from "swiper";
import { Autoplay, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import GLightbox from "glightbox";
import "glightbox/dist/css/glightbox.min.css";
import { api, errorMessage } from "../lib/api";

// The page's contact form is plain markup with no action (the sanitizer
// strips those), so submissions are handled here and delivered to the
// business's Leads inbox.
const root = document.getElementById("mk-site-root");
const businessId = root?.dataset.businessId;

// The gallery: a swipeable, draggable slider with a lightbox popup on tap.
// Lives here, not in the stored site HTML — embedded <script> tags are
// stripped from it once a business saves anything in the builder.
root?.querySelectorAll(".gallery_slider").forEach((el) => {
  const slides = el.querySelectorAll(".swiper-slide").length;
  // Phones: three photos at a time; wider screens: as many as fit. It moves
  // along by itself every data-autoplay ms (set in the Our Gallery section),
  // pausing while pointed at, and carries on after a swipe.
  const delay = Number(el.dataset.autoplay) || 0;
  // How many photos a phone shows at a time (1 to 4, set in Our Gallery).
  const perView = Math.min(4, Math.max(1, Number(el.dataset.perView) || 3));
  new Swiper(el, {
    modules: [Autoplay, Pagination],
    autoplay: delay > 0 ? { delay, pauseOnMouseEnter: true, disableOnInteraction: false } : false,
    slidesPerView: perView,
    spaceBetween: perView === 1 ? 0 : 6,
    breakpoints: { 640: { slidesPerView: "auto", spaceBetween: 10 } },
    loop: slides > perView,
    grabCursor: true,
    pagination: { el: el.querySelector(".swiper-pagination"), clickable: true },
  });
});
if (root?.querySelector(".glightbox2")) {
  GLightbox({ selector: ".glightbox2" });
}

// The Folder template's products: tap a category tab and only that
// category's products show ("All" shows every one). A slider slide linked
// to a category opens its tab.
root?.querySelectorAll("[data-folder-products]").forEach((folder) => {
  const tabs = [...folder.querySelectorAll("[data-category]")];
  const show = (category) => {
    tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.category === category));
    folder.querySelectorAll("[data-product-category]").forEach((item) => {
      item.hidden = category !== "" && item.dataset.productCategory !== category;
    });
  };
  tabs.forEach((tab) => tab.addEventListener("click", () => show(tab.dataset.category)));
  root.querySelectorAll("[data-open-category]").forEach((link) =>
    link.addEventListener("click", (e) => {
      if (!tabs.some((tab) => tab.dataset.category === link.dataset.openCategory)) return;
      e.preventDefault();
      show(link.dataset.openCategory);
      folder.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }),
  );
});

root?.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();

  const data = new FormData(form);
  const value = (key) => String(data.get(key) ?? "").trim();
  const name = value("name");
  const phone = value("phone");
  const email = value("email");
  const subject = value("subject");
  const body = value("message");

  let status = form.querySelector("[data-mk-status]");
  if (!status) {
    status = document.createElement("p");
    status.setAttribute("data-mk-status", "");
    status.style.cssText = "margin:10px 0 0;font-size:14px";
    form.appendChild(status);
  }

  // The lead API needs a phone number; fall back to the email when the form
  // has no phone field so the enquiry is still deliverable.
  if (!name || !(phone || email)) {
    status.style.color = "#b91626";
    status.textContent = "Please add your name and a phone number or email.";
    return;
  }

  status.style.color = "#555";
  status.textContent = "Sending…";
  try {
    await api.post(`/businesses/${businessId}/leads`, {
      name,
      phone: phone || "0000000000",
      email: email || undefined,
      message: [subject, body].filter(Boolean).join(" — ") || undefined,
      source: "BUSINESS_PROFILE",
    });
    form.reset();
    status.style.color = "#0f7a3d";
    status.textContent = "Thank you! We have received your message and will get back to you.";
  } catch (err) {
    status.style.color = "#b91626";
    status.textContent = errorMessage(err);
  }
});
