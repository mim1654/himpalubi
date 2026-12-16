import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const a11y = require(path.join(ROOT, "js", "accessibility", "settings.js"));

function createMockRoot() {
  const attrs = new Map();
  const classes = new Set();
  const props = new Map();
  return {
    attrs,
    classes,
    props,
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    classList: {
      add(c) {
        classes.add(c);
      },
      remove(c) {
        classes.delete(c);
      },
      contains(c) {
        return classes.has(c);
      },
    },
    style: {
      setProperty(k, v) {
        props.set(k, String(v));
      },
      removeProperty(k) {
        props.delete(k);
      },
    },
  };
}

function createMockStorage() {
  const map = new Map();
  return {
    map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

test("default settings keep existing site untouched", () => {
  const d = a11y.cloneDefaults();
  assert.equal(d.theme, "terang");
  assert.equal(d.textScale, 100);
  assert.equal(d.letterSpacing, 0);
  assert.equal(d.lineHeight, 0);
  assert.equal(a11y.isDefaultSettings(d), true);
  assert.equal(a11y.countActiveSettings(d), 0);
  for (const key of a11y.BOOLEAN_KEYS) {
    assert.equal(d[key], false, `${key} harus false secara bawaan`);
  }
});

test("normalizeSettings rejects invalid values and strips unknown keys", () => {
  const clean = a11y.normalizeSettings({
    theme: "neon-ungu",
    textScale: 999,
    letterSpacing: 7,
    lineHeight: 1.5,
    grayscale: "true",
    readingGuide: true,
    email: "rahasia@contoh.id",
    nama: "Data Pribadi",
  });
  assert.equal(clean.theme, "terang");
  assert.equal(clean.textScale, 140);
  assert.equal(clean.letterSpacing, 0);
  assert.equal(clean.lineHeight, 0);
  assert.equal(clean.grayscale, false);
  assert.equal(clean.readingGuide, true);
  assert.equal("email" in clean, false);
  assert.equal("nama" in clean, false);
});

test("normalizeSettings handles null, arrays, and clamps low text scale", () => {
  assert.deepEqual(a11y.normalizeSettings(null), a11y.cloneDefaults());
  assert.deepEqual(a11y.normalizeSettings(["gelap"]), a11y.cloneDefaults());
  assert.equal(a11y.normalizeSettings({ textScale: 20 }).textScale, 80);
  assert.equal(a11y.normalizeSettings({ textScale: 114 }).textScale, 110);
  assert.equal(a11y.normalizeSettings({ textScale: NaN }).textScale, 100);
});

test("resolveTheme resolves all 5 display modes accurately", () => {
  assert.equal(a11y.resolveTheme("terang", true), "terang");
  assert.equal(a11y.resolveTheme("gelap", false), "gelap");
  assert.equal(a11y.resolveTheme("kontras", false), "kontras");
  assert.equal(a11y.resolveTheme("sepia", true), "sepia");
  assert.equal(a11y.resolveTheme("otomatis", true), "gelap");
  assert.equal(a11y.resolveTheme("otomatis", false), "terang");
  assert.equal(a11y.resolveTheme("tidak-valid", true), "terang");
});

test("stepTextScale steps by 10 and clamps between 80 and 140", () => {
  assert.equal(a11y.stepTextScale(100, 1), 110);
  assert.equal(a11y.stepTextScale(100, -1), 90);
  assert.equal(a11y.stepTextScale(80, -1), 80);
  assert.equal(a11y.stepTextScale(140, 1), 140);
  assert.equal(a11y.stepTextScale(120, 0), 120);
});

test("countActiveSettings counts only non-default preferences", () => {
  assert.equal(
    a11y.countActiveSettings({
      theme: "sepia",
      textScale: 120,
      letterSpacing: 1,
      grayscale: true,
      highlightLinks: true,
    }),
    5
  );
  assert.equal(a11y.countActiveSettings({ theme: "otomatis" }), 1);
});

test("sanitizeMediaUrl allows safe https and relative paths and blocks unsafe schemes", () => {
  assert.equal(
    a11y.sanitizeMediaUrl("https://cdn.contoh.id/bisindo/beranda.mp4"),
    "https://cdn.contoh.id/bisindo/beranda.mp4"
  );
  assert.equal(a11y.sanitizeMediaUrl("media/bisindo-beranda.mp4"), "media/bisindo-beranda.mp4");
  assert.equal(a11y.sanitizeMediaUrl("/himpalubi/media/sub.vtt"), "/himpalubi/media/sub.vtt");
  assert.equal(a11y.sanitizeMediaUrl("javascript:alert(1)"), null);
  assert.equal(a11y.sanitizeMediaUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(a11y.sanitizeMediaUrl("http://tidak-aman.contoh.id/a.mp4"), null);
  assert.equal(a11y.sanitizeMediaUrl("//evil.contoh.id/a.mp4"), null);
  assert.equal(a11y.sanitizeMediaUrl("https://user:pass@contoh.id/a.mp4"), null);
  assert.equal(a11y.sanitizeMediaUrl("../rahasia/a.mp4"), null);
  assert.equal(a11y.sanitizeMediaUrl(""), null);
});

test("readSettings and writeSettings persist sanitized JSON and clear storage on reset", () => {
  const store = createMockStorage();
  a11y.writeSettings({ theme: "gelap", textScale: 120, bigCursor: true, token: "abc" }, store);
  const raw = store.getItem(a11y.STORAGE_KEY);
  assert.ok(raw);
  assert.equal(raw.includes("token"), false);

  const loaded = a11y.readSettings(store);
  assert.equal(loaded.theme, "gelap");
  assert.equal(loaded.textScale, 120);
  assert.equal(loaded.bigCursor, true);

  a11y.writeSettings(a11y.cloneDefaults(), store);
  assert.equal(store.getItem(a11y.STORAGE_KEY), null);

  store.setItem(a11y.STORAGE_KEY, "{rusak");
  assert.deepEqual(a11y.readSettings(store), a11y.cloneDefaults());
});

test("applySettingsToRoot sets attributes and classes cleanly and removes them on reset", () => {
  const root = createMockRoot();
  a11y.applySettingsToRoot(
    root,
    {
      theme: "otomatis",
      textScale: 130,
      letterSpacing: 2,
      lineHeight: 1,
      grayscale: true,
      focusHighlight: true,
      readingMode: true,
    },
    true
  );

  assert.equal(root.getAttribute("data-a11y-theme"), "gelap");
  assert.equal(root.getAttribute("data-a11y-theme-pref"), "otomatis");
  assert.equal(root.getAttribute("data-a11y-text"), "130");
  assert.equal(root.props.get("--a11y-scale"), "1.3");
  assert.equal(root.getAttribute("data-a11y-ls"), "2");
  assert.equal(root.getAttribute("data-a11y-lh"), "1");
  assert.equal(root.classes.has("a11y-grayscale"), true);
  assert.equal(root.classes.has("a11y-focus-strong"), true);
  assert.equal(root.classes.has("a11y-reading-mode"), true);

  // Switch otomatis to light system
  a11y.applySettingsToRoot(root, { theme: "otomatis" }, false);
  assert.equal(root.getAttribute("data-a11y-theme"), null);
  assert.equal(root.getAttribute("data-a11y-theme-pref"), "otomatis");

  // Full reset
  a11y.applySettingsToRoot(root, a11y.cloneDefaults(), true);
  assert.equal(root.attrs.size, 0);
  assert.equal(root.classes.size, 0);
  assert.equal(root.props.size, 0);
});

test("all 19 active HTML pages load accessibility assets exactly once with matching prefix", () => {
  const targets = [
    ...["index", "tentang", "struktur", "program-kerja", "hmps", "kampus", "kegiatan", "lomba", "galeri", "berita", "detail", "pendaftaran", "kontak", "privasi"].map(
      (n) => ({ file: `${n}.html`, prefix: "" })
    ),
    { file: "templates/artikel.html", prefix: "" },
    { file: "404.html", prefix: "/himpalubi/" },
    { file: "admin/login.html", prefix: "../" },
    { file: "admin/daftar.html", prefix: "../" },
    { file: "admin/dashboard.html", prefix: "../" },
  ];

  for (const { file, prefix } of targets) {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    assert.equal(
      (html.match(/css\/accessibility\.css/g) || []).length,
      1,
      `${file} harus memuat css/accessibility.css tepat sekali`
    );
    assert.ok(
      html.includes(`href="${prefix}css/accessibility.css?v=1.0"`),
      `${file} harus memakai prefix CSS ${prefix}`
    );
    assert.equal(
      (html.match(/js\/accessibility\/settings\.js/g) || []).length,
      1,
      `${file} harus memuat settings.js tepat sekali`
    );
    assert.equal(
      (html.match(/js\/accessibility\/index\.js/g) || []).length,
      1,
      `${file} harus memuat index.js tepat sekali`
    );
    const headClose = html.lastIndexOf("</head>");
    const settingsPos = html.indexOf("js/accessibility/settings.js");
    assert.ok(settingsPos > 0 && settingsPos < headClose, `${file}: settings.js harus di dalam <head>`);
    assert.ok(html.includes('href="#konten"') && html.includes("Langsung ke konten"), `${file} harus memiliki tautan lewati ke konten`);
  }
});

test("admin login and register pages start heading order at h1 and do not leave h2 before h1", () => {
  for (const file of ["admin/login.html", "admin/daftar.html"]) {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    const headings = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
    assert.ok(headings.length >= 2);
    assert.equal(headings[0], 1, `${file} heading pertama harus h1`);
  }
});
