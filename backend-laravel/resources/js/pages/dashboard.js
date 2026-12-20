import { api, errorMessage } from "../lib/api";
import { initCommissionCharts } from "../lib/commission-charts";
import { icon } from "../lib/icons";
import { CHANNEL_LABELS, boardUrl } from "../lib/channels";
import { holdTagsIfAllowed, isListening, readNfc, writeNfc } from "../lib/nfc";
import { initQrBoards } from "../lib/qr-boards";
import { $, $$, alertBox, esc } from "../lib/ui";
import { copyField, initCloneButtons, reloadWithFlash, initLiveSearch, resetPasswordModal, showFlash, statusBadgeClass, whatsappShareButton } from "../lib/widgets";

showFlash();
initCloneButtons();
// The Listings and Business logins search boxes.
initLiveSearch();

// Credentials of a business login created just before this page load.
(function ownerCreds() {
  let creds = null;
  try {
    creds = JSON.parse(sessionStorage.getItem("mk-owner-creds") || "null");
    sessionStorage.removeItem("mk-owner-creds");
  } catch {
    creds = null;
  }
  const target = $("[data-owner-creds]");
  if (!creds || !target) return;
  target.innerHTML = `<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 mb-4">
    <div class="flex items-start justify-between gap-3">
      <p class="min-w-0 break-words font-bold text-emerald-800 flex items-start gap-1.5"><span class="mt-0.5 shrink-0">${icon("key-round", { size: 16 })}</span> <span class="min-w-0">Login for “${esc(creds.businessName)}”</span></p>
      <button type="button" data-dismiss-creds class="shrink-0 text-xs text-emerald-700/70 hover:text-emerald-900 underline">Dismiss</button>
    </div>
    <p class="text-xs text-emerald-700/90 mt-1 mb-3">${
      creds.created
        ? "A welcome email with these login details has been sent to the owner. You can also share them directly — the password won't be shown here again."
        : "This listing was linked to an existing account — the business team signs in with the username below and their existing password. A welcome email has been sent."
    }</p>
    <div class="space-y-2.5">
      ${copyField("Username", creds.username)}
      ${creds.created ? copyField("Password", creds.password) : ""}
      ${whatsappShareButton({
        businessName: creds.businessName,
        username: creds.username,
        password: creds.created ? creds.password : "",
        phone: creds.phone,
      })}
    </div>
  </div>`;
  $("[data-dismiss-creds]", target).addEventListener("click", () => (target.innerHTML = ""));
})();

// --- Created accounts -------------------------------------------------------
$$("[data-reset-password]").forEach((button) =>
  button.addEventListener("click", () => resetPasswordModal(JSON.parse(button.dataset.resetPassword))),
);

// --- Lead / booking status --------------------------------------------------
$$("[data-status-update]").forEach((select) => {
  let previous = select.value;
  select.addEventListener("change", async () => {
    try {
      await api.patch(select.dataset.statusUpdate, { status: select.value });
      select.className = `badge border-0 shrink-0 ${statusBadgeClass(select.value)}`;
      previous = select.value;
    } catch (err) {
      select.value = previous;
      select.title = errorMessage(err);
    }
  });
});

// Commission charts (Commission tab).
initCommissionCharts();

// A dealer's QR Boards tab: generate, print, download and share boards.
if ($("[data-dealer-qr]")) {
  initQrBoards({
    batchUrl: "/qr-codes/mine/batch",
    max: 100,
    onError: (message) => ($("[data-qr-error]").innerHTML = alertBox(message)),
  });
  // Detach: takes a board off its shop and link, back to waiting.
  $$("[data-detach-board]").forEach((button) =>
    button.addEventListener("click", async () => {
      const { detachBoard: id, code, shop } = button.dataset;
      if (!window.confirm(`Detach ${code}${shop ? ` from ${shop}` : ""}? Scans stop opening its link, and the code is free to attach again.`)) return;
      button.disabled = true;
      try {
        await api.post(`/qr-codes/mine/${id}/detach`);
        reloadWithFlash(`${code} detached. It's free to attach again.`);
      } catch (err) {
        $("[data-qr-error]").innerHTML = alertBox(errorMessage(err));
        button.disabled = false;
      }
    }),
  );
}

// NFC Tags and QR Boards: listen for tags straight away (when NFC is already
// allowed), so a tag held to the phone is never opened as a link.
if ($("[data-nfc-tools]") || $("[data-board-nfc]")) holdTagsIfAllowed();

// QR Boards: write a board's link to an NFC tag.
$$("[data-board-nfc]").forEach((button) =>
  button.addEventListener("click", () => writeNfc({ label: button.dataset.boardNfc, url: boardUrl(button.dataset.boardNfc) })),
);

// A dealer's NFC Tags tab: read a tag, write a board's link, or write any link.
if ($("[data-nfc-tools]")) {
  const tools = $("[data-nfc-tools]");
  if (!("NDEFReader" in window)) $("[data-nfc-unsupported]", tools).classList.remove("hidden");
  const showReady = () => {
    const ready = $("[data-nfc-ready]", tools);
    ready.classList.remove("hidden");
    ready.classList.add("flex");
  };
  document.addEventListener("nfc:listening", showReady);
  if (isListening()) showReady();
  const STATUS = { UNASSIGNED: "Waiting to be attached", ASSIGNED: "Active at a shop", DISABLED: "Disabled" };

  // A board's details, for a tag that holds a Markkito board link.
  const boardDetails = (board) => {
    const shop = board.business ? `${esc(board.business.name)}${board.business.city ? ` · ${esc(board.business.city)}` : ""}` : "Not attached to a shop yet";
    const opens = board.status === "ASSIGNED" ? `<p class="text-xs text-ink-500">Opens: <b>${esc(board.channel ? CHANNEL_LABELS[board.channel] || board.channel : "Shop default")}</b></p>` : "";
    const attach = board.status === "UNASSIGNED" ? `<a href="/qr/${encodeURIComponent(board.code)}" class="btn-secondary mt-2 w-full py-2 text-xs">${icon("link-2", { size: 13 })} Attach to a shop</a>` : "";
    return `<div class="mt-3 rounded-xl border border-brand-100 bg-brand-50/50 p-3">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-brand-700">Markkito QR board</p>
      <p class="mt-1 font-mono text-base font-bold text-ink-900">${esc(board.code)}</p>
      <p class="text-xs text-ink-700">${esc(STATUS[board.status] || board.status)} · ${shop}</p>
      ${opens}
      ${board.scanCount ? `<p class="text-xs text-ink-500">${board.scanCount} scans</p>` : ""}
      ${attach}
    </div>`;
  };

  $("[data-nfc-read]", tools).addEventListener("click", () =>
    readNfc({
      describe: async (records) => {
        const link = records.find((r) => r.kind === "link")?.value || "";
        const match = link.match(/\/(?:r\/q|qr)\/([A-Za-z0-9-]+)\/?(?:[?#].*)?$/);
        if (!match) return "";
        try {
          const { data: board } = await api.get(`/qr-codes/lookup/${encodeURIComponent(match[1])}`);
          return boardDetails(board);
        } catch {
          return `<p class="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">This looks like a QR board link, but board ${esc(match[1])} wasn't found.</p>`;
        }
      },
    }),
  );

  // Write a board: check the number first, then write the board's own link.
  const boardForm = $("[data-nfc-write-board]", tools);
  boardForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const error = $("[data-nfc-board-error]", boardForm);
    const submit = $("[data-submit]", boardForm);
    error.innerHTML = "";
    let code = boardForm.code.value.trim().toUpperCase().replace(/\s+/g, "");
    if (/^\d+$/.test(code)) code = `MK-${code}`;
    submit.disabled = true;
    try {
      const { data: board } = await api.get(`/qr-codes/lookup/${encodeURIComponent(code)}`);
      boardForm.code.value = board.code;
      writeNfc({ label: board.code, url: board.url });
    } catch (err) {
      error.innerHTML = alertBox(errorMessage(err));
    } finally {
      submit.disabled = false;
    }
  });

  // Write any link: "example.com" becomes https://example.com.
  const linkForm = $("[data-nfc-write-link]", tools);
  linkForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const error = $("[data-nfc-link-error]", linkForm);
    error.innerHTML = "";
    let link = linkForm.link.value.trim();
    if (link && !/^[a-z][a-z0-9+.-]*:/i.test(link)) link = `https://${link}`;
    let url;
    try {
      url = new URL(link);
    } catch {
      url = null;
    }
    if (!url || !["http:", "https:", "tel:", "mailto:", "sms:"].includes(url.protocol) || (url.protocol.startsWith("http") && !url.hostname.includes("."))) {
      error.innerHTML = alertBox("Type a full web address, like https://example.com.");
      return;
    }
    linkForm.link.value = url.href;
    writeNfc({ label: "this link", url: url.href });
  });
}
