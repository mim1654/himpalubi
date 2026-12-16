(function (root) {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function makeIcon(name) {
    var span = el("span", "material-symbols-outlined", name);
    span.setAttribute("aria-hidden", "true");
    return span;
  }

  function makeUniversalAccessibilitySvg(size) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size || 26));
    svg.setAttribute("height", String(size || 26));
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "a11y-fab__icon");

    var circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "4.5");
    circle.setAttribute("r", "2.1");

    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute(
      "d",
      "M19.5 8.2a1 1 0 0 0-1.08-.77l-4.92.57h-3l-4.92-.57a1 1 0 1 0-.23 1.98l4.15.49v3.2l-1.92 6.32a1.05 1.05 0 0 0 2 .62L11.6 14h.8l2.02 6.04a1.05 1.05 0 0 0 2-.62L14.5 13.1V9.9l4.15-.49a1 1 0 0 0 .85-1.21Z"
    );

    svg.appendChild(circle);
    svg.appendChild(path);
    return svg;
  }

  function getFocusable(container) {
    var nodes = container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
    );
    var visible = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.offsetParent !== null || n.getClientRects().length > 0) {
        visible.push(n);
      }
    }
    return visible;
  }

  function bindRadioArrows(buttons, onSelect) {
    for (var i = 0; i < buttons.length; i++) {
      (function (idx) {
        buttons[idx].addEventListener("keydown", function (ev) {
          var next = -1;
          if (ev.key === "ArrowRight" || ev.key === "ArrowDown") {
            next = (idx + 1) % buttons.length;
          } else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") {
            next = (idx - 1 + buttons.length) % buttons.length;
          } else if (ev.key === "Home") {
            next = 0;
          } else if (ev.key === "End") {
            next = buttons.length - 1;
          }
          if (next !== -1) {
            ev.preventDefault();
            onSelect(buttons[next].dataset.value);
            buttons[next].focus();
          }
        });
      })(i);
    }
  }

  function createPanel(container, handlers) {
    // 1. Live region untuk pengumuman screen reader
    var announcer = el("div", "a11y-sr-only");
    announcer.setAttribute("role", "status");
    announcer.setAttribute("aria-live", "polite");
    announcer.setAttribute("aria-atomic", "true");
    container.appendChild(announcer);

    // 2. Banner status visual (informasi tanpa audio)
    var visualBanner = el("div", "a11y-visual-banner");
    visualBanner.setAttribute("aria-hidden", "true");
    visualBanner.hidden = true;
    var visualBannerText = el("span", "");
    visualBanner.appendChild(makeIcon("notifications_active"));
    visualBanner.appendChild(visualBannerText);
    container.appendChild(visualBanner);

    // 3. Penanda posisi navigasi aktif (opsional)
    var navPill = el("div", "a11y-nav-pill");
    navPill.setAttribute("role", "status");
    navPill.setAttribute("aria-live", "off");
    navPill.hidden = true;
    container.appendChild(navPill);

    // 4. Tombol mengambang (Floating Action Button)
    var fabWrap = el("div", "a11y-fab-wrap");
    var tooltip = el("span", "a11y-fab-tooltip", "Menu Aksesibilitas");
    tooltip.id = "a11y-fab-tooltip";
    tooltip.setAttribute("role", "tooltip");

    var fab = el("button", "a11y-fab");
    fab.type = "button";
    fab.id = "a11y-fab-btn";
    fab.setAttribute("aria-label", "Menu Aksesibilitas");
    fab.setAttribute("aria-describedby", "a11y-fab-tooltip");
    fab.setAttribute("aria-haspopup", "dialog");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-controls", "a11y-panel");
    fab.setAttribute("title", "Menu Aksesibilitas (Alt+A)");
    fab.appendChild(makeUniversalAccessibilitySvg(26));

    var fabBadge = el("span", "a11y-fab__badge");
    fabBadge.setAttribute("aria-hidden", "true");
    fabBadge.hidden = true;
    fab.appendChild(fabBadge);

    fabWrap.appendChild(tooltip);
    fabWrap.appendChild(fab);
    container.appendChild(fabWrap);

    // 5. Backdrop & Dialog Panel
    var backdrop = el("div", "a11y-backdrop");
    backdrop.hidden = true;
    container.appendChild(backdrop);

    var panel = el("div", "a11y-panel");
    panel.id = "a11y-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "a11y-panel-title");
    panel.setAttribute("aria-describedby", "a11y-panel-subtitle");
    panel.hidden = true;

    // Header
    var header = el("div", "a11y-panel__header");
    var brand = el("div", "a11y-panel__brand");
    var emblem = el("div", "a11y-panel__emblem");
    emblem.appendChild(makeUniversalAccessibilitySvg(22));
    var titleWrap = el("div", "");
    var title = el("h2", "a11y-panel__title", "AKSESIBILITAS");
    title.id = "a11y-panel-title";
    var subtitle = el(
      "p",
      "a11y-panel__subtitle",
      "Sesuaikan pengalaman menjelajah website sesuai kebutuhan Anda."
    );
    subtitle.id = "a11y-panel-subtitle";
    titleWrap.appendChild(title);
    titleWrap.appendChild(subtitle);
    brand.appendChild(emblem);
    brand.appendChild(titleWrap);

    var closeTopBtn = el("button", "a11y-icon-btn");
    closeTopBtn.type = "button";
    closeTopBtn.setAttribute("aria-label", "Tutup menu aksesibilitas");
    closeTopBtn.appendChild(makeIcon("close"));

    header.appendChild(brand);
    header.appendChild(closeTopBtn);
    panel.appendChild(header);

    // Body
    var body = el("div", "a11y-panel__body");
    var toggleButtons = {};
    var themeButtons = [];
    var lsButtons = [];
    var lhButtons = [];

    function makeSection(id, iconName, headingText) {
      var sec = el("section", "a11y-section");
      sec.setAttribute("aria-labelledby", id);
      var head = el("div", "a11y-section__head");
      var h3 = el("h3", "a11y-section__title");
      h3.id = id;
      h3.appendChild(makeIcon(iconName));
      h3.appendChild(document.createTextNode(headingText));
      head.appendChild(h3);
      sec.appendChild(head);
      return sec;
    }

    function makeToggle(key, iconName, label, desc) {
      var btn = el("button", "a11y-toggle");
      btn.type = "button";
      btn.setAttribute("aria-pressed", "false");
      btn.setAttribute("data-a11y-key", key);

      var lead = el("span", "a11y-toggle__lead");
      lead.appendChild(makeIcon(iconName));
      var copy = el("span", "a11y-toggle__copy");
      copy.appendChild(el("span", "", label));
      if (desc) {
        copy.appendChild(el("span", "a11y-toggle__desc", desc));
      }
      lead.appendChild(copy);

      var state = el("span", "a11y-toggle__state");
      state.setAttribute("aria-hidden", "true");
      state.appendChild(el("span", "a11y-toggle__thumb"));

      btn.appendChild(lead);
      btn.appendChild(state);
      btn.addEventListener("click", function () {
        handlers.onToggle(key);
      });
      toggleButtons[key] = btn;
      return btn;
    }

    function makeSegmented(groupLabel, key, items, storeArr) {
      var wrap = el("div", "a11y-segment");
      wrap.setAttribute("role", "radiogroup");
      wrap.setAttribute("aria-label", groupLabel);
      for (var i = 0; i < items.length; i++) {
        var btn = el("button", "a11y-segment__btn", items[i].label);
        btn.type = "button";
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", "false");
        btn.dataset.value = String(items[i].value);
        btn.addEventListener(
          "click",
          (function (val) {
            return function () {
              handlers.onSpacing(key, val);
            };
          })(items[i].value)
        );
        wrap.appendChild(btn);
        storeArr.push(btn);
      }
      bindRadioArrows(storeArr, function (rawVal) {
        handlers.onSpacing(key, Number(rawVal));
      });
      return wrap;
    }

    // --- A. Pengaturan Penglihatan ---
    var secVision = makeSection("a11y-sec-vision", "visibility", "Penglihatan");
    secVision.appendChild(el("p", "a11y-field-label", "Mode Tampilan"));

    var themeOptions = [
      { value: "terang", label: "Terang", icon: "light_mode" },
      { value: "gelap", label: "Gelap", icon: "dark_mode" },
      { value: "otomatis", label: "Otomatis", icon: "brightness_auto" },
      { value: "kontras", label: "Kontras Tinggi", icon: "contrast" },
      { value: "sepia", label: "Sepia", icon: "menu_book" },
    ];
    var themeGrid = el("div", "a11y-theme-grid");
    themeGrid.setAttribute("role", "radiogroup");
    themeGrid.setAttribute("aria-label", "Pilih mode tampilan");

    for (var t = 0; t < themeOptions.length; t++) {
      var opt = themeOptions[t];
      var tBtn = el("button", "a11y-theme-btn");
      tBtn.type = "button";
      tBtn.setAttribute("role", "radio");
      tBtn.setAttribute("aria-checked", "false");
      tBtn.dataset.value = opt.value;
      var swatch = el("span", "a11y-theme-swatch a11y-theme-swatch--" + opt.value);
      swatch.setAttribute("aria-hidden", "true");
      swatch.appendChild(makeIcon(opt.icon));
      tBtn.appendChild(swatch);
      tBtn.appendChild(el("span", "", opt.label));
      tBtn.addEventListener(
        "click",
        (function (val) {
          return function () {
            handlers.onTheme(val);
          };
        })(opt.value)
      );
      themeGrid.appendChild(tBtn);
      themeButtons.push(tBtn);
    }
    bindRadioArrows(themeButtons, function (val) {
      handlers.onTheme(val);
    });
    secVision.appendChild(themeGrid);

    var autoStatus = el("p", "a11y-auto-status");
    autoStatus.hidden = true;
    secVision.appendChild(autoStatus);

    secVision.appendChild(el("p", "a11y-field-label", "Ukuran Teks"));
    var stepper = el("div", "a11y-stepper");
    var decTextBtn = el("button", "a11y-stepper__btn", "A−");
    decTextBtn.type = "button";
    decTextBtn.setAttribute("aria-label", "Perkecil teks");
    decTextBtn.addEventListener("click", function () {
      handlers.onTextStep(-1);
    });

    var textValue = el("span", "a11y-stepper__value", "100%");
    textValue.setAttribute("aria-live", "polite");

    var incTextBtn = el("button", "a11y-stepper__btn", "A+");
    incTextBtn.type = "button";
    incTextBtn.setAttribute("aria-label", "Perbesar teks");
    incTextBtn.addEventListener("click", function () {
      handlers.onTextStep(1);
    });

    stepper.appendChild(decTextBtn);
    stepper.appendChild(textValue);
    stepper.appendChild(incTextBtn);
    secVision.appendChild(stepper);

    var visionList = el("div", "a11y-toggle-list");
    visionList.appendChild(
      makeToggle("grayscale", "filter_b_and_w", "Skala abu-abu (Grayscale)", "Mengubah warna halaman menjadi abu-abu.")
    );
    visionList.appendChild(
      makeToggle("readingGuide", "horizontal_rule", "Panduan membaca", "Garis bantu horizontal mengikuti kursor atau sentuhan.")
    );
    secVision.appendChild(visionList);
    body.appendChild(secVision);

    // --- B. Pengaturan Pendengaran ---
    var secHearing = makeSection("a11y-sec-hearing", "hearing", "Pendengaran");
    var hearingList = el("div", "a11y-toggle-list");
    var subtitleToggle = makeToggle(
      "subtitles",
      "closed_caption",
      "Subtitle video",
      "Menampilkan subtitle jika video memiliki berkas teks."
    );
    hearingList.appendChild(subtitleToggle);
    hearingList.appendChild(
      makeToggle(
        "visualCues",
        "notifications_active",
        "Informasi tanpa audio",
        "Tampilkan notifikasi perubahan status secara visual."
      )
    );
    secHearing.appendChild(hearingList);

    var subtitleStatus = el("p", "a11y-hint", "Memeriksa media pada halaman ini...");
    secHearing.appendChild(subtitleStatus);

    var transcriptBtn = el("button", "a11y-action-btn");
    transcriptBtn.type = "button";
    var trLead = el("span", "a11y-toggle__lead");
    trLead.appendChild(makeIcon("description"));
    trLead.appendChild(el("span", "", "Transkrip audio"));
    var transcriptTag = el("span", "a11y-action-btn__tag", "0 tersedia");
    transcriptBtn.appendChild(trLead);
    transcriptBtn.appendChild(transcriptTag);
    transcriptBtn.addEventListener("click", function () {
      handlers.onOpenTranscript(transcriptBtn);
    });
    secHearing.appendChild(transcriptBtn);

    var bisindoBtn = el("button", "a11y-action-btn");
    bisindoBtn.type = "button";
    var biLead = el("span", "a11y-toggle__lead");
    biLead.appendChild(makeIcon("sign_language"));
    biLead.appendChild(el("span", "", "Video bahasa isyarat BISINDO"));
    var bisindoTag = el("span", "a11y-action-btn__tag", "0 video");
    bisindoBtn.appendChild(biLead);
    bisindoBtn.appendChild(bisindoTag);
    bisindoBtn.addEventListener("click", function () {
      handlers.onToggleBisindo(bisindoBtn);
    });
    secHearing.appendChild(bisindoBtn);

    secHearing.appendChild(
      el(
        "p",
        "a11y-hint",
        "Video BISINDO hanya memuat rekaman penerjemah terverifikasi dan tidak menggunakan terjemahan otomatis."
      )
    );
    body.appendChild(secHearing);

    // --- C. Pengaturan Motorik ---
    var secMotor = makeSection("a11y-sec-motor", "touch_app", "Motorik");
    var motorList = el("div", "a11y-toggle-list");
    motorList.appendChild(
      makeToggle("bigCursor", "arrow_selector_tool", "Kursor besar", "Memperbesar penunjuk tetikus agar mudah terlihat.")
    );
    motorList.appendChild(
      makeToggle("bigTargets", "open_in_full", "Area klik lebih besar", "Memperluas tombol, tautan utama, dan kolom formulir.")
    );
    motorList.appendChild(
      makeToggle("focusHighlight", "center_focus_strong", "Penanda fokus keyboard", "Garis tepi tegas pada elemen yang sedang difokuskan.")
    );
    secMotor.appendChild(motorList);

    var kbdDetails = el("details", "a11y-details");
    var kbdSummary = el("summary", "a11y-details__summary");
    kbdSummary.appendChild(el("span", "", "Panduan navigasi keyboard"));
    var kbdCaret = makeIcon("expand_more");
    kbdCaret.classList.add("a11y-details__caret");
    kbdSummary.appendChild(kbdCaret);
    var kbdBody = el("div", "a11y-details__body");
    var kbdUl = el("ul", "a11y-kbd-list");
    var shortcuts = [
      ["Buka atau tutup menu", "Alt + A"],
      ["Pindah ke elemen berikutnya", "Tab"],
      ["Kembali ke elemen sebelumnya", "Shift + Tab"],
      ["Aktifkan tombol atau tautan", "Enter / Space"],
      ["Tutup panel yang terbuka", "Esc"],
    ];
    for (var s = 0; s < shortcuts.length; s++) {
      var li = document.createElement("li");
      li.appendChild(el("span", "", shortcuts[s][0]));
      li.appendChild(el("kbd", "a11y-kbd", shortcuts[s][1]));
      kbdUl.appendChild(li);
    }
    kbdBody.appendChild(kbdUl);
    kbdDetails.appendChild(kbdSummary);
    kbdDetails.appendChild(kbdBody);
    secMotor.appendChild(kbdDetails);
    body.appendChild(secMotor);

    // --- D. Pengaturan Kognitif ---
    var secCognitive = makeSection("a11y-sec-cognitive", "psychology", "Kognitif");
    var cogList = el("div", "a11y-toggle-list");
    cogList.appendChild(
      makeToggle("readableFont", "font_download", "Font mudah dibaca", "Menggunakan huruf sans-serif jelas tanpa ligatur.")
    );
    cogList.appendChild(
      makeToggle("readingMode", "chrome_reader_mode", "Mode membaca", "Membatasi lebar baris teks agar lebih nyaman dibaca.")
    );
    cogList.appendChild(
      makeToggle("reduceMotion", "motion_photos_off", "Kurangi animasi", "Menghentikan teks berjalan dan memperpendek transisi.")
    );
    cogList.appendChild(
      makeToggle("simplify", "layers_clear", "Sederhanakan tampilan", "Mengurangi elemen dekoratif tanpa mengubah isi teks.")
    );
    secCognitive.appendChild(cogList);

    secCognitive.appendChild(el("p", "a11y-field-label", "Jarak antarhuruf"));
    secCognitive.appendChild(
      makeSegmented(
        "Jarak antarhuruf",
        "letterSpacing",
        [
          { value: 0, label: "Normal" },
          { value: 1, label: "Sedang" },
          { value: 2, label: "Lebar" },
        ],
        lsButtons
      )
    );

    secCognitive.appendChild(el("p", "a11y-field-label", "Jarak antarbaris"));
    secCognitive.appendChild(
      makeSegmented(
        "Jarak antarbaris",
        "lineHeight",
        [
          { value: 0, label: "Normal" },
          { value: 1, label: "Nyaman" },
          { value: 2, label: "Lega" },
        ],
        lhButtons
      )
    );

    secCognitive.appendChild(
      el("p", "a11y-hint", "Isi informasi tetap asli dan tidak disederhanakan otomatis tanpa peninjauan redaksi.")
    );
    body.appendChild(secCognitive);

    // --- E. Pengaturan Navigasi ---
    var secNav = makeSection("a11y-sec-nav", "explore", "Navigasi");
    var locBox = el("div", "a11y-loc-box");
    locBox.appendChild(document.createTextNode("Posisi saat ini: "));
    var locLabel = el("strong", "", "Beranda");
    locBox.appendChild(locLabel);
    secNav.appendChild(locBox);

    var skipBtn = el("button", "a11y-action-btn");
    skipBtn.type = "button";
    var skipLead = el("span", "a11y-toggle__lead");
    skipLead.appendChild(makeIcon("south"));
    skipLead.appendChild(el("span", "", "Langsung ke konten utama"));
    skipBtn.appendChild(skipLead);
    skipBtn.appendChild(makeIcon("arrow_forward"));
    skipBtn.addEventListener("click", function () {
      handlers.onSkipToContent();
    });
    secNav.appendChild(skipBtn);

    var navList = el("div", "a11y-toggle-list");
    navList.appendChild(
      makeToggle("highlightLinks", "link", "Sorot seluruh tautan", "Menambahkan garis bawah tegas dan penanda pada tautan.")
    );
    navList.appendChild(
      makeToggle("navIndicator", "pin_drop", "Penanda posisi navigasi", "Menampilkan label halaman aktif di sudut kiri bawah.")
    );
    secNav.appendChild(navList);

    var headingDetails = el("details", "a11y-details");
    var headingSummary = el("summary", "a11y-details__summary");
    var headingSummaryText = el("span", "", "Struktur heading halaman");
    headingSummary.appendChild(headingSummaryText);
    var headingCaret = makeIcon("expand_more");
    headingCaret.classList.add("a11y-details__caret");
    headingSummary.appendChild(headingCaret);
    var headingBody = el("div", "a11y-details__body");
    var headingList = el("ul", "a11y-heading-list");
    headingBody.appendChild(headingList);
    headingDetails.appendChild(headingSummary);
    headingDetails.appendChild(headingBody);
    secNav.appendChild(headingDetails);
    body.appendChild(secNav);

    // --- F. Dukungan Screen Reader ---
    var secSr = makeSection("a11y-sec-sr", "record_voice_over", "Dukungan Screen Reader");
    secSr.appendChild(
      el(
        "p",
        "a11y-hint",
        "Screen reader berjalan pada perangkat Anda (misalnya NVDA, JAWS, VoiceOver, atau TalkBack). Situs web tidak dapat menyalakan screen reader sistem secara otomatis."
      )
    );
    var srList = el("ul", "a11y-check-list");
    var srItems = [
      "Landmark semantik (header, navigasi, konten utama, dan footer).",
      "Label aksesibel pada tombol, tautan ikon, dan kolom formulir.",
      "Teks alternatif pada gambar informatif dan penyembunyian ikon dekoratif.",
      "Panel dapat dibuka, dinavigasi, dan ditutup penuh lewat keyboard.",
      "Setiap perubahan pengaturan diumumkan lewat area status langsung.",
    ];
    for (var r = 0; r < srItems.length; r++) {
      srList.appendChild(el("li", "", srItems[r]));
    }
    secSr.appendChild(srList);
    body.appendChild(secSr);

    panel.appendChild(body);

    // Sticky Footer
    var footer = el("div", "a11y-panel__footer");
    var resetBtn = el("button", "a11y-btn a11y-btn--secondary", "RESET PENGATURAN");
    resetBtn.type = "button";
    resetBtn.addEventListener("click", function () {
      handlers.onReset();
    });

    var closeBottomBtn = el("button", "a11y-btn a11y-btn--primary", "TUTUP");
    closeBottomBtn.type = "button";
    footer.appendChild(resetBtn);
    footer.appendChild(closeBottomBtn);
    panel.appendChild(footer);
    container.appendChild(panel);

    // State & Interaksi Panel
    var isOpen = false;
    var closeTimer = 0;
    var bannerTimer = 0;
    var lastFocused = null;

    function open() {
      if (isOpen) return;
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = 0;
      }
      isOpen = true;
      lastFocused = document.activeElement;
      if (handlers.onBeforeOpen) handlers.onBeforeOpen();
      backdrop.hidden = false;
      panel.hidden = false;
      fab.setAttribute("aria-expanded", "true");
      window.requestAnimationFrame(function () {
        backdrop.classList.add("is-open");
        panel.classList.add("is-open");
      });
      closeTopBtn.focus();
    }

    function close(options) {
      if (!isOpen) return;
      var restoreFocus = !options || options.restoreFocus !== false;
      isOpen = false;
      fab.setAttribute("aria-expanded", "false");
      backdrop.classList.remove("is-open");
      panel.classList.remove("is-open");
      closeTimer = window.setTimeout(function () {
        backdrop.hidden = true;
        panel.hidden = true;
        closeTimer = 0;
      }, 210);
      if (restoreFocus) {
        if (lastFocused && typeof lastFocused.focus === "function" && lastFocused !== document.body) {
          lastFocused.focus();
        } else {
          fab.focus();
        }
      }
    }

    fab.addEventListener("click", function () {
      if (isOpen) close();
      else open();
    });
    closeTopBtn.addEventListener("click", function () {
      close();
    });
    closeBottomBtn.addEventListener("click", function () {
      close();
    });
    backdrop.addEventListener("click", function () {
      close();
    });

    panel.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        close();
        return;
      }
      if (ev.key === "Tab") {
        var focusables = getFocusable(panel);
        if (focusables.length === 0) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (ev.shiftKey) {
          if (document.activeElement === first || !panel.contains(document.activeElement)) {
            ev.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    });

    function syncRadios(buttons, currentValue) {
      var strVal = String(currentValue);
      for (var i = 0; i < buttons.length; i++) {
        var checked = buttons[i].dataset.value === strVal;
        buttons[i].setAttribute("aria-checked", checked ? "true" : "false");
        buttons[i].setAttribute("tabindex", checked ? "0" : "-1");
      }
    }

    function renderState(settings, meta) {
      syncRadios(themeButtons, settings.theme);
      syncRadios(lsButtons, settings.letterSpacing);
      syncRadios(lhButtons, settings.lineHeight);

      if (settings.theme === "otomatis") {
        autoStatus.textContent =
          "Mengikuti perangkat: " + (meta.resolvedTheme === "gelap" ? "Gelap" : "Terang");
        autoStatus.hidden = false;
      } else {
        autoStatus.hidden = true;
      }

      textValue.textContent = settings.textScale + "%";
      decTextBtn.disabled = settings.textScale <= meta.minScale;
      incTextBtn.disabled = settings.textScale >= meta.maxScale;

      var keys = Object.keys(toggleButtons);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        toggleButtons[k].setAttribute("aria-pressed", settings[k] ? "true" : "false");
      }

      if (meta.activeCount > 0) {
        fabBadge.textContent = String(meta.activeCount);
        fabBadge.hidden = false;
        fab.setAttribute(
          "aria-label",
          "Menu Aksesibilitas, " + meta.activeCount + " pengaturan aktif"
        );
      } else {
        fabBadge.hidden = true;
        fab.setAttribute("aria-label", "Menu Aksesibilitas");
      }
    }

    function renderMediaStatus(status, subtitlesEnabled) {
      if (status.videoCount === 0) {
        subtitleStatus.textContent = "Belum ada video pada halaman ini.";
      } else if (status.videoWithTracks === 0) {
        subtitleStatus.textContent =
          status.videoCount + " video ditemukan, tetapi belum memiliki berkas subtitle.";
      } else if (subtitlesEnabled) {
        subtitleStatus.textContent =
          "Subtitle aktif untuk " + status.videoWithTracks + " dari " + status.videoCount + " video.";
      } else {
        subtitleStatus.textContent =
          status.videoWithTracks + " video menyediakan subtitle (saat ini nonaktif).";
      }

      transcriptTag.textContent =
        status.transcriptCount > 0 ? status.transcriptCount + " tersedia" : "Belum tersedia";
      bisindoTag.textContent =
        status.bisindoCount > 0 ? status.bisindoCount + " video" : "Belum tersedia";
    }

    function renderHeadings(headings, onJump) {
      headingList.textContent = "";
      headingSummaryText.textContent = "Struktur heading halaman (" + headings.length + ")";
      if (headings.length === 0) {
        headingList.appendChild(el("li", "a11y-hint", "Tidak ada heading yang ditemukan."));
        return;
      }
      for (var i = 0; i < headings.length; i++) {
        var h = headings[i];
        var li = document.createElement("li");
        var btn = el("button", "a11y-heading-item");
        btn.type = "button";
        btn.dataset.level = String(h.level);
        btn.appendChild(el("span", "a11y-heading-item__lvl", "H" + h.level));
        btn.appendChild(el("span", "", h.text));
        btn.addEventListener(
          "click",
          (function (node) {
            return function () {
              onJump(node);
            };
          })(h.element)
        );
        li.appendChild(btn);
        headingList.appendChild(li);
      }
    }

    function setLocation(label, showPill) {
      locLabel.textContent = label;
      navPill.textContent = "Halaman: " + label;
      navPill.hidden = !showPill;
    }

    function announce(message, showVisual) {
      announcer.textContent = "";
      window.requestAnimationFrame(function () {
        announcer.textContent = message;
      });
      if (showVisual) {
        if (bannerTimer) window.clearTimeout(bannerTimer);
        visualBannerText.textContent = message;
        visualBanner.hidden = false;
        bannerTimer = window.setTimeout(function () {
          visualBanner.hidden = true;
          bannerTimer = 0;
        }, 3200);
      }
    }

    return {
      fab: fab,
      panel: panel,
      open: open,
      close: close,
      isOpen: function () {
        return isOpen;
      },
      renderState: renderState,
      renderMediaStatus: renderMediaStatus,
      renderHeadings: renderHeadings,
      setLocation: setLocation,
      announce: announce,
    };
  }

  root.HimpalubiA11yPanel = {
    create: createPanel,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
