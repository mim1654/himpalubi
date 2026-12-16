(function (root) {
  "use strict";

  var PAGE_LABELS = {
    beranda: "Beranda",
    tentang: "Tentang HIMPALUBI",
    struktur: "Struktur Organisasi",
    "program-kerja": "Program Kerja",
    hmps: "Direktori HMPS & UKM",
    kampus: "Informasi Kampus",
    kegiatan: "Kegiatan",
    lomba: "Informasi Lomba",
    galeri: "Galeri Dokumentasi",
    berita: "Berita & Artikel",
    pendaftaran: "Pendaftaran Anggota",
    kontak: "Kontak & Aspirasi",
    privasi: "Kebijakan Privasi",
    "404": "Halaman Tidak Ditemukan",
  };

  var THEME_LABELS = {
    terang: "Mode terang",
    gelap: "Mode gelap",
    otomatis: "Mode otomatis mengikuti perangkat",
    kontras: "Mode kontras tinggi",
    sepia: "Mode baca sepia",
  };

  var TOGGLE_LABELS = {
    grayscale: "Skala abu-abu",
    readingGuide: "Panduan membaca",
    subtitles: "Subtitle video",
    visualCues: "Informasi tanpa audio",
    bigCursor: "Kursor besar",
    bigTargets: "Area klik lebih besar",
    focusHighlight: "Penanda fokus keyboard",
    readableFont: "Font mudah dibaca",
    readingMode: "Mode membaca",
    reduceMotion: "Pengurangan animasi",
    simplify: "Penyederhanaan tampilan",
    highlightLinks: "Sorot seluruh tautan",
    navIndicator: "Penanda posisi navigasi",
  };

  var LS_LABELS = ["Normal", "Sedang", "Lebar"];
  var LH_LABELS = ["Normal", "Nyaman", "Lega"];

  function init() {
    var settingsApi = root.HimpalubiA11ySettings;
    var guideApi = root.HimpalubiA11yReadingGuide;
    var mediaApi = root.HimpalubiA11yMedia;
    var panelApi = root.HimpalubiA11yPanel;

    if (!settingsApi || !guideApi || !mediaApi || !panelApi) return;
    if (document.getElementById("a11y-root")) return;

    var container = document.createElement("div");
    container.id = "a11y-root";
    container.className = "a11y-root";
    document.body.appendChild(container);

    var state = settingsApi.readSettings();
    var mql =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    function getPrefersDark() {
      return Boolean(mql && mql.matches);
    }

    function getPageKey() {
      var raw = document.body && document.body.dataset ? document.body.dataset.page : "";
      return String(raw || "").trim().toLowerCase();
    }

    function getMainElement() {
      return document.getElementById("konten") || document.querySelector("main");
    }

    // Pastikan elemen <main> dapat menerima fokus keyboard saat skip-link ditekan
    var mainEl = getMainElement();
    if (mainEl && !mainEl.hasAttribute("tabindex")) {
      mainEl.setAttribute("tabindex", "-1");
    }

    function collectHeadings() {
      var scope = getMainElement() || document.body;
      var nodes = scope.querySelectorAll("h1, h2, h3");
      var list = [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.closest && n.closest("#a11y-root")) continue;
        if (n.offsetParent === null && n.getClientRects().length === 0) continue;
        var text = String(n.textContent || "").replace(/\s+/g, " ").trim();
        if (!text) continue;
        list.push({
          level: Number(n.tagName.charAt(1)),
          text: text.length > 72 ? text.slice(0, 69) + "..." : text,
          element: n,
        });
      }
      return list;
    }

    function getCurrentLocationLabel() {
      var key = getPageKey();
      var base = PAGE_LABELS[key];
      if (!base) {
        if (document.body && document.body.classList.contains("admin-shell")) {
          base = "Dashboard Admin";
        } else if (window.location.pathname.indexOf("/admin/login") !== -1) {
          base = "Masuk Admin";
        } else if (window.location.pathname.indexOf("/admin/daftar") !== -1) {
          base = "Daftar Admin";
        } else {
          var firstH1 = document.querySelector("main h1");
          base = firstH1 ? String(firstH1.textContent || "").trim() : "Halaman Aktif";
        }
      }

      if (state.navIndicator) {
        var headings = collectHeadings();
        var activeSection = "";
        for (var i = 0; i < headings.length; i++) {
          if (headings[i].level === 2) {
            var rect = headings[i].element.getBoundingClientRect();
            if (rect.top <= 160) {
              activeSection = headings[i].text;
            }
          }
        }
        if (activeSection && activeSection !== base) {
          return base + " / " + activeSection;
        }
      }
      return base;
    }

    function focusAndScroll(target) {
      if (!target) return;
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
      }
      var behavior = state.reduceMotion ? "auto" : "smooth";
      try {
        target.scrollIntoView({ behavior: behavior, block: "start" });
      } catch (_) {
        target.scrollIntoView(true);
      }
      try {
        target.focus({ preventScroll: true });
      } catch (_) {
        target.focus();
      }
    }

    var panel = null;
    var guide = guideApi.create(container);
    var media = mediaApi.create(container, settingsApi, {
      getPageKey: getPageKey,
      onAnnounce: function (msg) {
        if (panel) panel.announce(msg, state.visualCues);
      },
    });

    function refreshDynamicInfo() {
      if (!panel) return;
      panel.renderMediaStatus(media.getStatus(), state.subtitles);
      panel.renderHeadings(collectHeadings(), function (node) {
        panel.close({ restoreFocus: false });
        focusAndScroll(node);
        var label = String(node.textContent || "").trim();
        panel.announce("Berpindah ke bagian " + label + ".", state.visualCues);
      });
      panel.setLocation(getCurrentLocationLabel(), state.navIndicator);
    }

    function applyAndSync(nextState, persist, announcement) {
      state = settingsApi.applySettingsToRoot(
        document.documentElement,
        nextState,
        getPrefersDark()
      );
      if (persist) {
        settingsApi.writeSettings(state);
      }
      guide.setActive(state.readingGuide);
      media.syncSubtitles(state.subtitles);

      if (panel) {
        panel.renderState(state, {
          resolvedTheme: settingsApi.resolveTheme(state.theme, getPrefersDark()),
          activeCount: settingsApi.countActiveSettings(state),
          minScale: settingsApi.TEXT_SCALES[0],
          maxScale: settingsApi.TEXT_SCALES[settingsApi.TEXT_SCALES.length - 1],
        });
        panel.renderMediaStatus(media.getStatus(), state.subtitles);
        panel.setLocation(getCurrentLocationLabel(), state.navIndicator);
        if (announcement) {
          panel.announce(announcement, state.visualCues);
        }
      }
    }

    panel = panelApi.create(container, {
      onBeforeOpen: refreshDynamicInfo,
      onTheme: function (theme) {
        var next = Object.assign({}, state, { theme: theme });
        applyAndSync(next, true, (THEME_LABELS[theme] || "Mode tampilan") + " diaktifkan.");
      },
      onTextStep: function (delta) {
        var nextScale = settingsApi.stepTextScale(state.textScale, delta);
        if (nextScale === state.textScale) return;
        var next = Object.assign({}, state, { textScale: nextScale });
        applyAndSync(next, true, "Ukuran teks diubah menjadi " + nextScale + " persen.");
      },
      onSpacing: function (key, value) {
        if (state[key] === value) return;
        var next = Object.assign({}, state);
        next[key] = value;
        var label =
          key === "letterSpacing"
            ? "Jarak antarhuruf diatur ke " + (LS_LABELS[value] || "Normal") + "."
            : "Jarak antarbaris diatur ke " + (LH_LABELS[value] || "Normal") + ".";
        applyAndSync(next, true, label);
      },
      onToggle: function (key) {
        var next = Object.assign({}, state);
        next[key] = !state[key];
        var label = TOGGLE_LABELS[key] || key;
        applyAndSync(next, true, label + (next[key] ? " diaktifkan." : " dinonaktifkan."));
      },
      onOpenTranscript: function (trigger) {
        media.openTranscript(trigger);
      },
      onToggleBisindo: function () {
        if (media.isBisindoOpen()) {
          media.closeBisindo();
        } else {
          panel.close({ restoreFocus: false });
          media.openBisindo(panel.fab);
        }
      },
      onSkipToContent: function () {
        var target = getMainElement();
        panel.close({ restoreFocus: false });
        focusAndScroll(target);
        panel.announce("Berpindah ke konten utama.", state.visualCues);
      },
      onReset: function () {
        var alreadyDefault = settingsApi.isDefaultSettings(state);
        applyAndSync(
          settingsApi.cloneDefaults(),
          true,
          alreadyDefault
            ? "Seluruh pengaturan sudah berada pada kondisi awal."
            : "Seluruh pengaturan aksesibilitas dikembalikan ke kondisi awal."
        );
      },
    });

    // Terapkan status awal saat modul siap
    applyAndSync(state, false, "");

    // Ikuti perubahan tema sistem saat mode Otomatis dipilih
    if (mql) {
      var onSchemeChange = function () {
        if (state.theme === "otomatis") {
          var resolved = settingsApi.resolveTheme("otomatis", getPrefersDark());
          applyAndSync(
            state,
            false,
            "Tema otomatis menyesuaikan perangkat: " + (resolved === "gelap" ? "gelap." : "terang.")
          );
        }
      };
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", onSchemeChange);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(onSchemeChange);
      }
    }

    // Sinkronisasi antar tab
    window.addEventListener("storage", function (ev) {
      if (ev.key === settingsApi.STORAGE_KEY) {
        applyAndSync(settingsApi.readSettings(), false, "");
      }
    });

    // Pintasan keyboard Alt + A
    document.addEventListener("keydown", function (ev) {
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && String(ev.key).toLowerCase() === "a") {
        ev.preventDefault();
        if (panel.isOpen()) panel.close();
        else panel.open();
      }
    });

    // Perbarui penanda posisi saat scroll jika aktif
    var scrollRaf = 0;
    window.addEventListener(
      "scroll",
      function () {
        if (!state.navIndicator || scrollRaf) return;
        scrollRaf = window.requestAnimationFrame(function () {
          scrollRaf = 0;
          panel.setLocation(getCurrentLocationLabel(), true);
        });
      },
      { passive: true }
    );

    root.HimpalubiA11y = {
      open: panel.open,
      close: panel.close,
      getState: function () {
        return Object.assign({}, state);
      },
      reset: function () {
        applyAndSync(settingsApi.cloneDefaults(), true, "Pengaturan aksesibilitas direset.");
      },
      refresh: refreshDynamicInfo,
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
