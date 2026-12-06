{{-- Shown on the public card (/card/<slug>) only to someone signed in who
     manages the business (CardPageController::show): change the card's colour
     and its image (another ready-made design for the category) right here. Saved through the card API, then the page reloads so the
     card, its buttons and text all wear the new colour. Self-contained: the
     card page has none of the app's CSS or scripts. --}}
@php
    $c = $colour ?? null;
    $on = ! $c ? 'original' : (! $c['tint'] ? ($c['saturation'] === 0 ? 'mono' : 'original')
        : (collect($swatches)->first(fn ($s) => $s[3] && strcasecmp($s[3], $c['tint']) === 0)[0] ?? 'custom'));
@endphp
<div id="mk-owner-bar" role="region" aria-label="Change your card colour and design">
  <style>
    #mk-owner-bar{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147483000;width:min(560px,calc(100% - 24px));box-sizing:border-box;
      background:#fff;color:#111827;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:10px 12px;font:13px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
    #mk-owner-bar *{box-sizing:border-box}
    #mk-owner-bar .top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    #mk-owner-bar b{font-size:13px}
    #mk-owner-bar .note{font-size:11px;color:#6b7280;font-weight:600}
    #mk-owner-bar .links{display:flex;align-items:center;gap:6px}
    #mk-owner-bar a.edit{font-size:12px;font-weight:600;color:#047857;text-decoration:none;white-space:nowrap}
    #mk-owner-bar button.x{border:0;background:#f3f4f6;border-radius:999px;width:24px;height:24px;cursor:pointer;color:#374151;font-size:14px;line-height:1}
    #mk-owner-bar .row{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 4px}
    #mk-owner-bar .sw{flex:0 0 auto;width:34px;height:34px;border-radius:999px;border:2px solid #fff;box-shadow:0 0 0 2px transparent,0 1px 3px rgba(0,0,0,.3);cursor:pointer;padding:0;position:relative}
    #mk-owner-bar .sw[aria-checked="true"]{box-shadow:0 0 0 2px #059669,0 1px 3px rgba(0,0,0,.3)}
    #mk-owner-bar .sw input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
    #mk-owner-bar .own{background:#fff;border:2px dashed #9ca3af;display:flex;align-items:center;justify-content:center;color:#6b7280;font-size:18px}
    #mk-owner-bar .lbl{font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin:4px 2px 4px}
    #mk-owner-bar .ds{flex:0 0 auto;width:46px;height:76px;border-radius:8px;border:2px solid #e5e7eb;padding:0;overflow:hidden;cursor:pointer;background:#f3f4f6;position:relative}
    #mk-owner-bar .ds img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
    #mk-owner-bar .ds[aria-checked="true"]{border-color:#059669;box-shadow:0 0 0 2px #a7f3d0}
    #mk-owner-bar .ds[aria-checked="true"]::after{content:"✓";position:absolute;top:2px;right:2px;width:16px;height:16px;border-radius:999px;background:#059669;color:#fff;font-size:10px;line-height:16px;text-align:center}
    #mk-owner-bar[data-busy] .row{opacity:.5;pointer-events:none}
    #mk-owner-bar .pk{flex:0 0 auto;display:flex;align-items:center;gap:6px;border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:5px 10px 5px 5px;font:600 12px system-ui,sans-serif;color:#111827;cursor:pointer}
    #mk-owner-bar .pk img{width:26px;height:26px;border-radius:999px;object-fit:cover;background:#f3f4f6}
    #mk-owner-bar .pk.add{border-style:dashed;border-color:#059669;color:#047857;background:#ecfdf5}
    #mk-owner-bar .pk.add .plus{display:flex;width:26px;height:26px;align-items:center;justify-content:center;border-radius:999px;background:#059669;color:#fff;font-size:18px;line-height:1}
    #mk-owner-bar .tools button.del{border-color:#fecaca;color:#b91c1c;background:#fff}
    #mk-owner-bar .arr{display:none}
    #mk-owner-bar[data-arranging] .arr{display:block}
    #mk-owner-bar[data-arranging] .main{display:none}
    #mk-owner-bar .arr p{margin:0 0 8px;font-size:12px;color:#4b5563}
    #mk-owner-bar .tools{display:flex;flex-wrap:wrap;gap:6px}
    #mk-owner-bar .tools button{border:1px solid #d1d5db;background:#fff;border-radius:10px;min-width:40px;height:38px;padding:0 12px;font:600 14px system-ui,sans-serif;color:#111827;cursor:pointer}
    #mk-owner-bar .tools button.go{background:#059669;border-color:#059669;color:#fff}
    #mk-owner-bar .tools button.big{font-size:20px;line-height:1}
    #mk-owner-bar[data-busy] .tools{opacity:.5;pointer-events:none}
    #mk-owner-bar [hidden]{display:none !important}
    #mk-owner-bar .shapes{margin-top:8px;align-items:center}
    #mk-owner-bar .shapes .lbl{margin:0 4px 0 2px}
    #mk-owner-bar .shapes button{display:flex;align-items:center;gap:6px;font-size:13px}
    #mk-owner-bar .shapes i{display:inline-block;width:14px;height:14px;border:2px solid currentColor;box-sizing:border-box}
    #mk-owner-bar .tools button[aria-pressed="true"]{border-color:#059669;background:#ecfdf5;color:#047857}
    #mk-owner-bar .sizes{margin-top:8px;align-items:center}
    #mk-owner-bar .sizes output{min-width:48px;text-align:center;font:600 14px system-ui,sans-serif}
    .spot.pic[data-arranging]{outline:2px dashed #059669;outline-offset:2px;cursor:move;touch-action:none;z-index:5}
    @media print{#mk-owner-bar{display:none}}
  </style>
  <div class="top">
    <span><b>Your card</b> <span class="note" data-status>Only you see this bar</span></span>
    <span class="links">
      @if ($isAdmin ?? false)
        {{-- Admins: mark where the business team's colour may go (opens the editor in Manage → Visiting Card). --}}
        <a class="edit" href="{{ $manageUrl.'&areas=1#colour-areas' }}" style="color:#7c3aed">Colour areas →</a>
      @endif
      <a class="edit" href="{{ $manageUrl }}">Edit card →</a>
      <button type="button" class="x" data-close aria-label="Hide this bar">×</button>
    </span>
  </div>
  <div class="main">
  <p class="lbl">Colour</p>
  @if (count($variants ?? []))
    {{-- The design's own colour versions (images the admin made): picking one shows that image. --}}
    <div class="row" role="radiogroup" aria-label="Card colour">
      <button type="button" role="radio" class="sw" title="Original" aria-label="Original" aria-checked="{{ $variantId ? 'false' : 'true' }}"
              style="background: conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7,#ef4444)" data-variant=""></button>
      @foreach ($variants as $v)
        <button type="button" role="radio" class="sw" title="{{ $v['colour'] }}" aria-label="Colour {{ $v['colour'] }}" aria-checked="{{ $variantId === $v['id'] ? 'true' : 'false' }}"
                style="background: {{ $v['colour'] }}" data-variant="{{ $v['id'] }}"></button>
      @endforeach
    </div>
  @else
  <div class="row" role="radiogroup" aria-label="Card colour">
    @foreach ($swatches as [$key, $label, $bg, $tint, $sat])
      <button type="button" role="radio" class="sw" title="{{ $label }}" aria-label="{{ $label }}" aria-checked="{{ $on === $key ? 'true' : 'false' }}"
              style="background: {{ $bg }}" data-tint="{{ $tint ?? '' }}" data-saturation="{{ $sat }}"></button>
    @endforeach
    <label role="radio" class="sw own" title="Your own colour" aria-checked="{{ $on === 'custom' ? 'true' : 'false' }}"
           @if ($on === 'custom') style="background: {{ $c['tint'] }};border-style:solid;border-color:#fff" @endif>
      @unless ($on === 'custom')+@endunless
      <input type="color" value="{{ $on === 'custom' ? $c['tint'] : '#2563eb' }}" aria-label="Pick your own colour" data-custom />
    </label>
  </div>
  @endif
  @if (count($designs ?? []) > 1)
    {{-- The card's image: another ready-made design (as "Use this design" in the dashboard). --}}
    <p class="lbl">Design</p>
    <div class="row" role="radiogroup" aria-label="Card design">
      @foreach ($designs as $d)
        <button type="button" role="radio" class="ds" title="{{ $d['name'] }}" aria-label="{{ $d['name'] }}" aria-checked="{{ $d['inUse'] ? 'true' : 'false' }}" data-design="{{ $d['id'] }}">
          <img src="{{ $d['imageUrl'] }}" alt="" loading="lazy" />
        </button>
      @endforeach
    </div>
  @endif
  {{-- Pictures on the card (logo, free images): move and zoom each one. Filled in by the script.
       "Add image" puts a new picture of the business's own on the card. --}}
  <div data-pictures>
    <p class="lbl">Arrange pictures</p>
    <div class="row" data-picture-list>
      <button type="button" class="pk add" data-add-image><span class="plus">+</span>Add image</button>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" data-add-file hidden />
    </div>
  </div>
  </div>
  <div class="arr">
    <p><b data-arrange-name>Picture</b> — drag to move, − / + to zoom in or out. Pick “Whole box” to move it anywhere on the card.</p>
    <div class="tools">
      <button type="button" class="big" data-zoom="-1" aria-label="Zoom out">−</button>
      <button type="button" class="big" data-zoom="1" aria-label="Zoom in">+</button>
      <button type="button" data-arrange-reset>Auto fit</button>
      {{-- Free images only: put a different picture in the box. --}}
      <button type="button" data-arrange-change hidden>Change picture</button>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" data-arrange-file hidden />
      <button type="button" data-arrange-cancel>Cancel</button>
      <button type="button" class="go" data-arrange-save>Save</button>
    </div>
    {{-- What a drag moves: the picture inside its box, or the whole box anywhere on the card. --}}
    <div class="tools sizes" data-drag-modes>
      <span class="lbl">Drag</span>
      <button type="button" data-drag-mode="picture" aria-pressed="true">Picture</button>
      <button type="button" data-drag-mode="box" aria-pressed="false">Whole box</button>
    </div>
    {{-- Free images only: cut the picture to a ready shape. --}}
    <div class="tools shapes" data-arrange-shapes hidden>
      <span class="lbl">Shape</span>
      <button type="button" data-shape-preset="normal" aria-pressed="false"><i style="border-style:dashed"></i>Normal</button>
      <button type="button" data-shape-preset="square" aria-pressed="false"><i></i>Square</button>
      <button type="button" data-shape-preset="round" aria-pressed="false"><i style="border-radius:50%"></i>Round</button>
      <button type="button" data-shape-preset="oval" aria-pressed="false"><i style="width:18px;border-radius:50%"></i>Oval</button>
    </div>
    {{-- The shape's size inside its box: smaller or bigger, seen at once, kept with Save. --}}
    <div class="tools sizes" data-arrange-sizes hidden>
      <span class="lbl">Shape size</span>
      <button type="button" class="big" data-shape-size="-10" aria-label="Smaller shape">−</button>
      <output data-shape-size-value>100%</output>
      <button type="button" class="big" data-shape-size="10" aria-label="Bigger shape">+</button>
    </div>
    {{-- A picture the business added: its box's size on the card, and taking it off. --}}
    <div class="tools sizes" data-box-size-row hidden>
      <span class="lbl">Picture size</span>
      <button type="button" class="big" data-box-size="-1" aria-label="Smaller picture">−</button>
      <output data-box-size-value>36%</output>
      <button type="button" class="big" data-box-size="1" aria-label="Bigger picture">+</button>
      <button type="button" class="del" data-remove-image>Remove picture</button>
    </div>
    {{-- Square only: round its 4 corners, from sharp to fully round. --}}
    <div class="tools sizes" data-arrange-corners-row hidden>
      <span class="lbl">Corners</span>
      <button type="button" class="big" data-shape-corners="-5" aria-label="Sharper corners">−</button>
      <output data-shape-corners-value>0%</output>
      <button type="button" class="big" data-shape-corners="5" aria-label="Rounder corners">+</button>
    </div>
  </div>
  <script>
    (function () {
      var bar = document.getElementById("mk-owner-bar");
      var status = bar.querySelector("[data-status]");
      var current = @json($c);
      bar.querySelector("[data-close]").addEventListener("click", function () { bar.remove(); });

      // Why a save was refused, in words: an expired editing pass says how to get a new one.
      function failed(r) {
        if (r.status === 403) return Promise.reject(new Error("Your editing time ran out — open the card again from your dashboard (Open card)."));
        return r.json().then(
          function (j) { throw new Error((j && j.error && j.error.message) || "Couldn't save — try again"); },
          function () { throw new Error("Couldn't save — try again"); }
        );
      }
      function showFailure(err, fallback) {
        bar.removeAttribute("data-busy");
        status.textContent = err && err.message && err.message !== "Failed to fetch" ? err.message : fallback;
        status.style.color = "#b91c1c";
      }

      function put(body) {
        bar.setAttribute("data-busy", "");
        status.textContent = "Saving…";
        // Saved with this page's owner pass, so it works even where the browser isn't signed in here.
        body.owner = @json($ownerToken);
        fetch(@json('/api/v1/cards/'.$slug.'/owner'), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body)
        })
          .then(function (r) { return r.ok ? location.reload() : failed(r); })
          .catch(function (err) { showFailure(err, "Couldn't save — check your connection and try again"); });
      }

      function save(tint, saturation) {
        var colour = tint || saturation !== 100 ? {
          tint: tint, hue: 0, saturation: saturation,
          // Full strength: the picked colour replaces the design's own (its shading kept), not a mix of the two.
          strength: 100,
          brightness: current ? current.brightness : 100,
          // Keeps where the colour goes (areas marked in the dashboard).
          areas: current && current.areas ? current.areas : []
          // "Original": no colour, but the marked areas stay for the next colour.
        } : (current && current.areas && current.areas.length ? { areas: current.areas } : null);
        put({ imageColour: colour });
      }

      bar.querySelectorAll("button.sw").forEach(function (b) {
        b.addEventListener("click", function () {
          // A colour version of the design (its own image), or else the colour laid over the image.
          if (b.hasAttribute("data-variant")) {
            if (b.getAttribute("aria-checked") === "true") return;
            return put({ colourVariant: b.dataset.variant || null });
          }
          save(b.dataset.tint || null, Number(b.dataset.saturation));
        });
      });
      var custom = bar.querySelector("[data-custom]");
      if (custom) custom.addEventListener("change", function (e) { save(e.target.value, 100); });
      bar.querySelectorAll("[data-design]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (b.getAttribute("aria-checked") === "true") return;
          put({ templateId: b.dataset.design });
        });
      });

      // --- Add image: a new picture of the business's own, in a new box on the card ---
      var addButton = bar.querySelector("[data-add-image]");
      var addFile = bar.querySelector("[data-add-file]");
      addButton.addEventListener("click", function () { addFile.click(); });
      addFile.addEventListener("change", function () {
        var file = addFile.files && addFile.files[0];
        if (!file) return;
        var form = new FormData();
        form.append("owner", @json($ownerToken));
        form.append("add", "1");
        form.append("file", file);
        bar.setAttribute("data-busy", "");
        status.textContent = "Adding your picture…";
        fetch(@json('/api/v1/cards/'.$slug.'/owner/picture'), { method: "POST", headers: { Accept: "application/json" }, body: form })
          .then(function (r) {
            if (!r.ok) return failed(r);
            // Opens the new picture to arrange once the page is back.
            try { sessionStorage.setItem("mk-arrange-new", "1"); } catch (e) {}
            location.reload();
          })
          .catch(function (err) {
            addFile.value = "";
            showFailure(err, "Couldn't add that picture — try another");
          });
      });

      // --- Arrange a picture: drag to move, − / + to zoom (saved as the box's "fit") ---
      var boxes = Array.prototype.slice.call(document.querySelectorAll(".spot.pic[data-arrange]"));
      if (!boxes.length) return;
      var list = bar.querySelector("[data-picture-list]");
      boxes.forEach(function (box) {
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "pk";
        var thumb = document.createElement("img");
        thumb.src = box.querySelector("img").src;
        thumb.alt = "";
        chip.appendChild(thumb);
        chip.appendChild(document.createTextNode(box.dataset.arrangeLabel));
        chip.addEventListener("click", function () { start(box); });
        list.appendChild(chip);
      });

      var box = null, img = null, fit = null, saved = "", drag = null;
      var MIN = {{ \App\Support\Cards\ImageCard::FIT_MIN }}, MAX = {{ \App\Support\Cards\ImageCard::FIT_MAX }};

      // Where the picture sits now, in percent of its box: its own fit, or how it is shown (cover / contain).
      function fitNow() {
        var st = img.style;
        if (st.position === "absolute" && st.width.slice(-1) === "%") {
          return { l: parseFloat(st.left), t: parseFloat(st.top), w: parseFloat(st.width), h: parseFloat(st.height) };
        }
        var bw = box.clientWidth, bh = box.clientHeight, iw = img.naturalWidth || bw, ih = img.naturalHeight || bh;
        var cover = getComputedStyle(img).objectFit === "cover";
        var k = cover ? Math.max(bw / iw, bh / ih) : Math.min(bw / iw, bh / ih);
        var w = iw * k / bw * 100, h = ih * k / bh * 100;
        return { l: (100 - w) / 2, t: (100 - h) / 2, w: w, h: h };
      }
      // As the server keeps it: bigger than the box, its edges never come inside; smaller, it stays within.
      function place(v, size) { return size >= 100 ? Math.min(0, Math.max(100 - size, v)) : Math.min(100 - size, Math.max(0, v)); }
      function show() {
        fit.l = place(fit.l, fit.w);
        fit.t = place(fit.t, fit.h);
        img.style.cssText = "position:absolute;left:" + fit.l + "%;top:" + fit.t + "%;width:" + fit.w + "%;height:" + fit.h + "%;max-width:none;object-fit:cover";
      }
      function start(b) {
        box = b;
        img = box.querySelector("img");
        saved = img.getAttribute("style") || "";
        fit = fitNow();
        box.setAttribute("data-arranging", "");
        bar.setAttribute("data-arranging", "");
        bar.querySelector("[data-arrange-name]").textContent = box.dataset.arrangeLabel;
        bar.querySelector("[data-arrange-change]").hidden = box.dataset.arrangeKind !== "custom_image";
        bar.querySelector("[data-arrange-shapes]").hidden = box.dataset.arrangeKind !== "custom_image";
        dragMode = "picture";
        boxPlace = { x: parseFloat(box.style.left) || 0, y: parseFloat(box.style.top) || 0 };
        savedPlace = { left: box.style.left, top: box.style.top };
        placeDirty = false;
        showDragMode();
        shape = box.dataset.arrangeShape || "normal";
        size = Number(box.dataset.arrangeSize) || 100;
        corners = Number(box.dataset.arrangeCorners) || 0;
        shapeDirty = false;
        savedClip = box.style.clipPath;
        showShape(false);
        added = box.hasAttribute("data-arrange-added");
        bar.querySelector("[data-box-size-row]").hidden = !added;
        boxSize = { w: parseFloat(box.style.width) || 0, h: parseFloat(box.style.height) || 0 };
        savedSize = { width: box.style.width, height: box.style.height };
        sizeDirty = false;
        showBoxSize();
        show();
      }
      function stop() {
        box.removeAttribute("data-arranging");
        bar.removeAttribute("data-arranging");
        box = img = fit = null;
      }
      function zoom(dir) {
        var f = dir > 0 ? 1.15 : 1 / 1.15;
        var w = fit.w * f, h = fit.h * f;
        if (Math.min(w, h) < MIN || Math.max(w, h) > MAX) return;
        var cx = fit.l + fit.w / 2, cy = fit.t + fit.h / 2;
        fit = { l: cx - w / 2, t: cy - h / 2, w: w, h: h };
        show();
      }
      bar.querySelectorAll("[data-zoom]").forEach(function (b) {
        b.addEventListener("click", function () { zoom(Number(b.dataset.zoom)); });
      });
      bar.querySelector("[data-arrange-cancel]").addEventListener("click", function () {
        img.setAttribute("style", saved);
        box.style.width = savedSize.width;
        box.style.height = savedSize.height;
        box.style.clipPath = savedClip;
        box.style.left = savedPlace.left;
        box.style.top = savedPlace.top;
        stop();
      });
      bar.querySelector("[data-arrange-reset]").addEventListener("click", function () {
        put({ spotFit: { id: box.dataset.arrange, fit: null } });
      });
      // "Change picture": upload a new one into this free-image box, with the page's pass.
      var fileInput = bar.querySelector("[data-arrange-file]");
      bar.querySelector("[data-arrange-change]").addEventListener("click", function () { fileInput.click(); });
      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file || !box) return;
        var form = new FormData();
        form.append("owner", @json($ownerToken));
        form.append("spotId", box.dataset.arrange);
        form.append("file", file);
        bar.setAttribute("data-busy", "");
        status.textContent = "Uploading…";
        fetch(@json('/api/v1/cards/'.$slug.'/owner/picture'), { method: "POST", headers: { Accept: "application/json" }, body: form })
          .then(function (r) { return r.ok ? location.reload() : failed(r); })
          .catch(function (err) {
            fileInput.value = "";
            showFailure(err, "Couldn't upload that picture — try another");
          });
      });
      // A ready shape and its size: seen at once on the card, kept with Save.
      var shape = "normal", size = 100, corners = 0, shapeDirty = false, savedClip = "";
      // "Whole box": the box's own place on the card (its top-left corner, in percent of the card).
      var dragMode = "picture", boxPlace = { x: 0, y: 0 }, savedPlace = null, placeDirty = false;
      function showDragMode() {
        bar.querySelectorAll("[data-drag-mode]").forEach(function (b) {
          b.setAttribute("aria-pressed", b.dataset.dragMode === dragMode ? "true" : "false");
        });
      }
      bar.querySelectorAll("[data-drag-mode]").forEach(function (b) {
        b.addEventListener("click", function () {
          dragMode = b.dataset.dragMode;
          showDragMode();
        });
      });
      var MIN_SIZE = {{ \App\Support\Cards\ImageCard::SHAPE_MIN_SIZE }};
      // As the server draws it (ImageCard::presetShape): the biggest square / circle that fit the box, or an oval filling it, scaled by size.
      function shapePoints() {
        var k = size / 100, bw = box.clientWidth, bh = box.clientHeight;
        var sx = (bw && bh ? Math.min(1, bh / bw) : 1) * k, sy = (bw && bh ? Math.min(1, bw / bh) : 1) * k;
        var ring = function (rx, ry) {
          var pts = [];
          for (var i = 0; i < 64; i++) pts.push([50 + rx * Math.cos(2 * Math.PI * i / 64), 50 + ry * Math.sin(2 * Math.PI * i / 64)]);
          return pts;
        };
        if (shape === "square") {
          var hx = 50 * sx, hy = 50 * sy, c = corners / 100;
          if (c <= 0) return [[50 - hx, 50 - hy], [50 + hx, 50 - hy], [50 + hx, 50 + hy], [50 - hx, 50 + hy]];
          // Each corner a quarter circle (as ImageCard::presetShape draws it).
          var rx = 2 * hx * c, ry = 2 * hy * c, out = [];
          [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(function (q) {
            var cx = 50 + q[0] * (hx - rx), cy = 50 + q[1] * (hy - ry);
            for (var i = 0; i <= 8; i++) {
              var a = (q[2] + 90 * i / 8) * Math.PI / 180;
              out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
            }
          });
          return out;
        }
        if (shape === "round") return ring(50 * sx, 50 * sy);
        if (shape === "oval") return ring(50 * k, 50 * k);
        return null;
      }
      function showShape(draw) {
        bar.querySelectorAll("[data-shape-preset]").forEach(function (b) {
          b.setAttribute("aria-pressed", b.dataset.shapePreset === shape ? "true" : "false");
        });
        bar.querySelector("[data-arrange-sizes]").hidden = box.dataset.arrangeKind !== "custom_image" || shape === "normal";
        bar.querySelector("[data-shape-size-value]").textContent = size + "%";
        bar.querySelector("[data-arrange-corners-row]").hidden = box.dataset.arrangeKind !== "custom_image" || shape !== "square";
        bar.querySelector("[data-shape-corners-value]").textContent = corners + "%";
        if (!draw) return;
        var pts = shapePoints();
        box.style.clipPath = pts ? "polygon(" + pts.map(function (p) { return (Math.round(p[0] * 10) / 10) + "% " + (Math.round(p[1] * 10) / 10) + "%"; }).join(",") + ")" : "none";
      }
      bar.querySelectorAll("[data-shape-preset]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!box) return;
          shape = b.dataset.shapePreset;
          shapeDirty = true;
          showShape(true);
        });
      });
      bar.querySelectorAll("[data-shape-corners]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!box || shape !== "square") return;
          corners = Math.min(50, Math.max(0, corners + Number(b.dataset.shapeCorners)));
          shapeDirty = true;
          showShape(true);
        });
      });
      bar.querySelectorAll("[data-shape-size]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!box || shape === "normal") return;
          size = Math.min(100, Math.max(MIN_SIZE, size + Number(b.dataset.shapeSize)));
          shapeDirty = true;
          showShape(true);
        });
      });
      // An added picture's size on the card: its box, bigger or smaller around its middle.
      var added = false, boxSize = { w: 0, h: 0 }, savedSize = null, sizeDirty = false;
      var BOX_MIN = {{ \App\Support\Cards\ImageCard::ADDED_MIN_W }}, BOX_MAX = {{ \App\Support\Cards\ImageCard::ADDED_MAX_W }};
      function showBoxSize() {
        bar.querySelector("[data-box-size-value]").textContent = Math.round(boxSize.w) + "%";
      }
      bar.querySelectorAll("[data-box-size]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!box || !added || !boxSize.w) return;
          var ratio = boxSize.h / boxSize.w;
          var w = Math.min(BOX_MAX, Math.max(BOX_MIN, boxSize.w * (Number(b.dataset.boxSize) > 0 ? 1.12 : 1 / 1.12)));
          w = Math.min(w, 100 / ratio);
          var h = w * ratio;
          var cx = boxPlace.x + boxSize.w / 2, cy = boxPlace.y + boxSize.h / 2;
          boxPlace.x = Math.min(100 - w, Math.max(0, cx - w / 2));
          boxPlace.y = Math.min(100 - h, Math.max(0, cy - h / 2));
          boxSize = { w: w, h: h };
          box.style.width = w + "%";
          box.style.height = h + "%";
          box.style.left = boxPlace.x + "%";
          box.style.top = boxPlace.y + "%";
          sizeDirty = true;
          showBoxSize();
          if (shape !== "normal") showShape(true);
        });
      });
      bar.querySelector("[data-remove-image]").addEventListener("click", function () {
        if (!box || !added) return;
        if (!confirm("Take this picture off your card?")) return;
        put({ spotRemove: { id: box.dataset.arrange } });
      });

      function send(body) {
        body.owner = @json($ownerToken);
        return fetch(@json('/api/v1/cards/'.$slug.'/owner'), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body)
        }).then(function (r) { return r.ok ? null : failed(r); });
      }
      bar.querySelector("[data-arrange-save]").addEventListener("click", function () {
        var r = function (v) { return Math.round(v * 100) / 100; };
        var id = box.dataset.arrange;
        var spotFit = { id: id, fit: { l: r(fit.l), t: r(fit.t), w: r(fit.w), h: r(fit.h) } };
        if (!shapeDirty && !placeDirty && !sizeDirty) return put({ spotFit: spotFit });
        // The picture's position first, then its size on the card, then the box's place, then the shape and its size.
        bar.setAttribute("data-busy", "");
        status.textContent = "Saving…";
        send({ spotFit: spotFit })
          .then(function () { return sizeDirty ? send({ spotSize: { id: id, w: r(boxSize.w) } }) : null; })
          .then(function () { return placeDirty || sizeDirty ? send({ spotPlace: { id: id, x: r(boxPlace.x), y: r(boxPlace.y) } }) : null; })
          .then(function () { return shapeDirty ? send({ spotShape: { id: id, shape: shape, size: size, corners: shape === "square" ? corners : 0 } }) : null; })
          .then(function () { location.reload(); })
          .catch(function (err) { showFailure(err, "Couldn't save — try again"); });
      });
      try {
        if (sessionStorage.getItem("mk-arrange-new")) {
          sessionStorage.removeItem("mk-arrange-new");
          var mine = boxes.filter(function (b) { return b.hasAttribute("data-arrange-added"); });
          if (mine.length) start(mine[mine.length - 1]);
        }
      } catch (e) {}
      document.addEventListener("pointerdown", function (e) {
        if (!box || !box.contains(e.target)) return;
        e.preventDefault();
        drag = { x: e.clientX, y: e.clientY, l: fit.l, t: fit.t, px: boxPlace.x, py: boxPlace.y };
        box.setPointerCapture && box.setPointerCapture(e.pointerId);
      });
      document.addEventListener("pointermove", function (e) {
        if (!drag) return;
        if (dragMode === "box") {
          // The whole box, anywhere on the card, never past its edges.
          var card = box.parentElement.getBoundingClientRect();
          var w = parseFloat(box.style.width) || 0, h = parseFloat(box.style.height) || 0;
          boxPlace.x = Math.min(100 - w, Math.max(0, drag.px + (e.clientX - drag.x) / card.width * 100));
          boxPlace.y = Math.min(100 - h, Math.max(0, drag.py + (e.clientY - drag.y) / card.height * 100));
          box.style.left = boxPlace.x + "%";
          box.style.top = boxPlace.y + "%";
          placeDirty = true;
          return;
        }
        fit.l = drag.l + (e.clientX - drag.x) / box.clientWidth * 100;
        fit.t = drag.t + (e.clientY - drag.y) / box.clientHeight * 100;
        show();
      });
      document.addEventListener("pointerup", function () { drag = null; });
      // The mouse wheel zooms too.
      document.addEventListener("wheel", function (e) {
        if (!box || !box.contains(e.target)) return;
        e.preventDefault();
        zoom(e.deltaY < 0 ? 1 : -1);
      }, { passive: false });
    })();
  </script>
</div>
