(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    var api = factory();
    root.HimpalubiA11ySettings = api;
    api.bootstrapEarly();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STORAGE_KEY = "himpalubi_a11y_v1";

  var THEMES = Object.freeze(["terang", "gelap", "otomatis", "kontras", "sepia"]);
  var TEXT_SCALES = Object.freeze([80, 90, 100, 110, 120, 130, 140]);
  var SPACING_LEVELS = Object.freeze([0, 1, 2]);

  var BOOLEAN_KEYS = Object.freeze([
    "grayscale",
    "readingGuide",
    "subtitles",
    "visualCues",
    "bigCursor",
    "bigTargets",
    "focusHighlight",
    "readableFont",
    "readingMode",
    "reduceMotion",
    "simplify",
    "highlightLinks",
    "navIndicator",
  ]);

  var CLASS_MAP = Object.freeze({
    grayscale: "a11y-grayscale",
    bigCursor: "a11y-big-cursor",
    bigTargets: "a11y-big-targets",
    focusHighlight: "a11y-focus-strong",
    readableFont: "a11y-readable-font",
    readingMode: "a11y-reading-mode",
    reduceMotion: "a11y-reduce-motion",
    simplify: "a11y-simplify",
    highlightLinks: "a11y-highlight-links",
    navIndicator: "a11y-nav-indicator",
  });

  var DEFAULTS = Object.freeze({
    theme: "terang",
    textScale: 100,
    letterSpacing: 0,
    lineHeight: 0,
    grayscale: false,
    readingGuide: false,
    subtitles: false,
    visualCues: false,
    bigCursor: false,
    bigTargets: false,
    focusHighlight: false,
    readableFont: false,
    readingMode: false,
    reduceMotion: false,
    simplify: false,
    highlightLinks: false,
    navIndicator: false,
  });

  function cloneDefaults() {
    var out = {};
    var keys = Object.keys(DEFAULTS);
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = DEFAULTS[keys[i]];
    }
    return out;
  }

  function normalizeTextScale(value) {
    var num = Number(value);
    if (!Number.isFinite(num)) return DEFAULTS.textScale;
    var min = TEXT_SCALES[0];
    var max = TEXT_SCALES[TEXT_SCALES.length - 1];
    var clamped = Math.max(min, Math.min(max, Math.round(num / 10) * 10));
    return TEXT_SCALES.indexOf(clamped) !== -1 ? clamped : DEFAULTS.textScale;
  }

  function normalizeSpacing(value) {
    var num = Number(value);
    if (!Number.isInteger(num)) return 0;
    return SPACING_LEVELS.indexOf(num) !== -1 ? num : 0;
  }

  function normalizeSettings(raw) {
    var out = cloneDefaults();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return out;
    }

    if (typeof raw.theme === "string" && THEMES.indexOf(raw.theme) !== -1) {
      out.theme = raw.theme;
    }

    out.textScale = normalizeTextScale(raw.textScale);
    out.letterSpacing = normalizeSpacing(raw.letterSpacing);
    out.lineHeight = normalizeSpacing(raw.lineHeight);

    for (var i = 0; i < BOOLEAN_KEYS.length; i++) {
      var key = BOOLEAN_KEYS[i];
      if (typeof raw[key] === "boolean") {
        out[key] = raw[key];
      }
    }

    return out;
  }

  function resolveTheme(theme, prefersDark) {
    if (theme === "otomatis") {
      return prefersDark ? "gelap" : "terang";
    }
    if (THEMES.indexOf(theme) !== -1) {
      return theme;
    }
    return "terang";
  }

  function stepTextScale(current, delta) {
    var normalized = normalizeTextScale(current);
    var idx = TEXT_SCALES.indexOf(normalized);
    var step = delta > 0 ? 1 : delta < 0 ? -1 : 0;
    var nextIdx = Math.max(0, Math.min(TEXT_SCALES.length - 1, idx + step));
    return TEXT_SCALES[nextIdx];
  }

  function countActiveSettings(raw) {
    var s = normalizeSettings(raw);
    var count = 0;
    if (s.theme !== DEFAULTS.theme) count += 1;
    if (s.textScale !== DEFAULTS.textScale) count += 1;
    if (s.letterSpacing !== DEFAULTS.letterSpacing) count += 1;
    if (s.lineHeight !== DEFAULTS.lineHeight) count += 1;
    for (var i = 0; i < BOOLEAN_KEYS.length; i++) {
      if (s[BOOLEAN_KEYS[i]] === true) count += 1;
    }
    return count;
  }

  function isDefaultSettings(raw) {
    return countActiveSettings(raw) === 0;
  }

  function sanitizeMediaUrl(rawUrl) {
    if (typeof rawUrl !== "string") return null;
    var trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return null;
    if (trimmed.indexOf("//") === 0) return null;

    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      try {
        var parsed = new URL(trimmed);
        if (parsed.protocol !== "https:") return null;
        if (parsed.username || parsed.password) return null;
        return parsed.href;
      } catch (_) {
        return null;
      }
    }

    var pathOnly = trimmed.split(/[?#]/)[0];
    if (/(^|\/)\.\.(\/|$)/.test(pathOnly)) return null;
    if (trimmed.charAt(0) === "/") return trimmed;
    if (/^[a-zA-Z0-9._-]+(\/[a-zA-Z0-9._~:@!$&'()*+,;=%-]+)*$/.test(pathOnly)) {
      return trimmed;
    }
    return null;
  }

  function prefersDarkSystem() {
    try {
      return (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    } catch (_) {
      return false;
    }
  }

  function readSettings(storage) {
    var store = storage;
    if (!store) {
      try {
        store = typeof window !== "undefined" ? window.localStorage : null;
      } catch (_) {
        store = null;
      }
    }
    if (!store || typeof store.getItem !== "function") {
      return cloneDefaults();
    }
    try {
      var raw = store.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      return normalizeSettings(JSON.parse(raw));
    } catch (_) {
      return cloneDefaults();
    }
  }

  function writeSettings(raw, storage) {
    var clean = normalizeSettings(raw);
    var store = storage;
    if (!store) {
      try {
        store = typeof window !== "undefined" ? window.localStorage : null;
      } catch (_) {
        store = null;
      }
    }
    if (!store) return clean;
    try {
      if (isDefaultSettings(clean)) {
        if (typeof store.removeItem === "function") {
          store.removeItem(STORAGE_KEY);
        }
      } else if (typeof store.setItem === "function") {
        store.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (_) {
      // Abaikan jika penyimpanan peramban dibatasi (mis. mode privat ketat).
    }
    return clean;
  }

  function applySettingsToRoot(rootEl, raw, prefersDark) {
    var s = normalizeSettings(raw);
    if (!rootEl) return s;

    var resolved = resolveTheme(s.theme, Boolean(prefersDark));
    if (resolved === "terang") {
      rootEl.removeAttribute("data-a11y-theme");
    } else {
      rootEl.setAttribute("data-a11y-theme", resolved);
    }

    if (s.theme === "otomatis") {
      rootEl.setAttribute("data-a11y-theme-pref", "otomatis");
    } else {
      rootEl.removeAttribute("data-a11y-theme-pref");
    }

    if (s.textScale !== 100) {
      rootEl.setAttribute("data-a11y-text", String(s.textScale));
      if (rootEl.style && typeof rootEl.style.setProperty === "function") {
        rootEl.style.setProperty("--a11y-scale", String(s.textScale / 100));
      }
    } else {
      rootEl.removeAttribute("data-a11y-text");
      if (rootEl.style && typeof rootEl.style.removeProperty === "function") {
        rootEl.style.removeProperty("--a11y-scale");
      }
    }

    if (s.letterSpacing > 0) {
      rootEl.setAttribute("data-a11y-ls", String(s.letterSpacing));
    } else {
      rootEl.removeAttribute("data-a11y-ls");
    }

    if (s.lineHeight > 0) {
      rootEl.setAttribute("data-a11y-lh", String(s.lineHeight));
    } else {
      rootEl.removeAttribute("data-a11y-lh");
    }

    var classKeys = Object.keys(CLASS_MAP);
    for (var i = 0; i < classKeys.length; i++) {
      var key = classKeys[i];
      var cls = CLASS_MAP[key];
      if (rootEl.classList) {
        if (s[key]) {
          rootEl.classList.add(cls);
        } else {
          rootEl.classList.remove(cls);
        }
      }
    }

    return s;
  }

  function bootstrapEarly() {
    if (typeof document === "undefined" || !document.documentElement) return;
    var settings = readSettings();
    applySettingsToRoot(document.documentElement, settings, prefersDarkSystem());
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    THEMES: THEMES,
    TEXT_SCALES: TEXT_SCALES,
    SPACING_LEVELS: SPACING_LEVELS,
    BOOLEAN_KEYS: BOOLEAN_KEYS,
    CLASS_MAP: CLASS_MAP,
    DEFAULTS: DEFAULTS,
    cloneDefaults: cloneDefaults,
    normalizeSettings: normalizeSettings,
    resolveTheme: resolveTheme,
    stepTextScale: stepTextScale,
    countActiveSettings: countActiveSettings,
    isDefaultSettings: isDefaultSettings,
    sanitizeMediaUrl: sanitizeMediaUrl,
    prefersDarkSystem: prefersDarkSystem,
    readSettings: readSettings,
    writeSettings: writeSettings,
    applySettingsToRoot: applySettingsToRoot,
    bootstrapEarly: bootstrapEarly,
  };
});
