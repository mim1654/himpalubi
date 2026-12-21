import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const rekrutmen = require(path.join(ROOT, "js/rekrutmen.js"));

test("skema bawaan tidak mengarang isi dan berstatus nonaktif secara default", () => {
  assert.equal(rekrutmen.KONFIG_OPREC_KOSONG.aktif, false);
  assert.equal(rekrutmen.KONFIG_OPREC_KOSONG.deskripsi, "");
  assert.deepEqual(rekrutmen.KONFIG_OPREC_KOSONG.persyaratan, []);
  assert.deepEqual(rekrutmen.KONFIG_OPREC_KOSONG.tahapan, []);
  assert.deepEqual(rekrutmen.KONFIG_OPREC_KOSONG.manfaat, []);
  assert.deepEqual(rekrutmen.KONFIG_OPREC_KOSONG.formFields, []);

  assert.equal(rekrutmen.BIDANG_OPREC_KERANGKA.length, 7);
  assert.deepEqual(
    rekrutmen.BIDANG_OPREC_KERANGKA.map((b) => b.kelompok),
    ["BPH", "IT", "LITBANG", "PM", "PSDA", "Public Relation", "Sarana dan Prasarana"]
  );
  for (const b of rekrutmen.BIDANG_OPREC_KERANGKA) {
    assert.equal(b.deskripsi, "");
    assert.equal(b.peran, "");
    assert.deepEqual(b.tugas, []);
    assert.deepEqual(b.kualifikasi, []);
  }

  assert.equal(rekrutmen.KONFIG_PANITIA_KOSONG.aktif, false);
  assert.deepEqual(rekrutmen.KONFIG_PANITIA_KOSONG.kegiatan, []);
  assert.deepEqual(rekrutmen.KONFIG_PANITIA_KOSONG.daftarSie, []);
  assert.deepEqual(rekrutmen.KONFIG_PANITIA_KOSONG.persyaratan, []);
  assert.deepEqual(rekrutmen.KONFIG_PANITIA_KOSONG.mekanisme, []);
  assert.deepEqual(rekrutmen.KONFIG_PANITIA_KOSONG.formFields, []);
});

test("ambilSieUntukKegiatan mengembalikan sie spesifik kegiatan tanpa mencampur bidang pengurus", () => {
  const cfg = rekrutmen.normalisasiKonfigKepanitiaan({
    aktif: true,
    kegiatan: [
      { nama: "Dies Natalis PLB", status: "dibuka", sieList: ["Sie Acara", "Sie Logistik"] },
      { nama: "Seminar Inklusi", status: "dibuka", sieList: [] },
    ],
    daftarSie: [{ nama: "Sie Dokumentasi", deskripsi: "", tugas: [] }],
  });

  assert.deepEqual(rekrutmen.ambilSieUntukKegiatan(cfg, "Dies Natalis PLB"), ["Sie Acara", "Sie Logistik"]);
  assert.deepEqual(rekrutmen.ambilSieUntukKegiatan(cfg, "Seminar Inklusi"), ["Sie Dokumentasi"]);
  assert.equal(rekrutmen.ambilSieUntukKegiatan(cfg, "Dies Natalis PLB").includes("LITBANG"), false);
});

test("normalisasiFieldForm, renderFieldDinamisHtml, dan validasiJawabanTambahan bekerja aman", () => {
  const fields = [
    rekrutmen.normalisasiFieldForm({ id: "link_cv", label: "Link CV", tipe: "url", wajib: true }),
    rekrutmen.normalisasiFieldForm({ id: "shift", label: "Waktu Siaga", tipe: "select", wajib: true, opsi: ["Pagi", "Sore"] }),
    rekrutmen.normalisasiFieldForm({ id: "alat", label: "Keahlian", tipe: "checkbox", wajib: false, opsi: ["Kamera", "Desain"] }),
  ];

  const html = rekrutmen.renderFieldDinamisHtml(fields, "uji");
  assert.match(html, /type="url"/);
  assert.match(html, /<select[^>]*data-dyn-id="shift"/);
  assert.match(html, /type="checkbox"/);

  assert.equal(
    rekrutmen.validasiJawabanTambahan(fields, { link_cv: "javascript:alert(1)", shift: "Pagi" }).valid,
    false
  );
  assert.equal(
    rekrutmen.validasiJawabanTambahan(fields, { link_cv: "https://example.com/cv", shift: "Malam" }).valid,
    false
  );
  const ok = rekrutmen.validasiJawabanTambahan(fields, {
    link_cv: "https://example.com/cv",
    shift: "Pagi",
    alat: ["Kamera", "Palsu"],
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.bersih, {
    "Link CV": "https://example.com/cv",
    "Waktu Siaga": "Pagi",
    Keahlian: "Kamera",
  });
});

test("validasiFormOprec dan validasiFormKepanitiaan memvalidasi field utama dan tambahan", () => {
  const dynFields = [{ id: "akun_ig", label: "Username Instagram", tipe: "text", wajib: true }];
  const validOprec = rekrutmen.validasiFormOprec({
    nama: "Siti Rahmawati",
    nim: "231F10014",
    program_studi: "Pendidikan Luar Biasa",
    angkatan: "2024",
    no_wa: "081234567890",
    email: "siti@unipar.ac.id",
    bidang_utama: "Informasi Teknologi (IT)",
    bidang_cadangan: "Public Relation",
    tautan_portofolio: "https://example.com/cv",
    rencana_kontribusi: "Menginisiasi pembaruan portal aksesibel mahasiswa PLB.",
    jawaban_tambahan_raw: { akun_ig: "@siti" },
    setuju: true,
  }, dynFields);
  assert.equal(validOprec.valid, true);
  assert.deepEqual(validOprec.bersih.jawaban_tambahan, { "Username Instagram": "@siti" });

  assert.equal(
    rekrutmen.validasiFormOprec({ ...validOprec.bersih, setuju: true, jawaban_tambahan_raw: { akun_ig: "" } }, dynFields).valid,
    false
  );

  const validPanitia = rekrutmen.validasiFormKepanitiaan({
    kegiatan: "Dies Natalis PLB",
    nama: "Budi Santoso",
    nim: "241F10022",
    program_studi: "Pendidikan Luar Biasa",
    angkatan: "2025",
    no_wa: "085712345678",
    email: "budi@unipar.ac.id",
    sie_utama: "Sie Acara",
    sie_cadangan: "Sie Logistik",
    motivasi: "Ingin berkontribusi dalam kelancaran kegiatan mahasiswa.",
    setuju: true,
  });
  assert.equal(validPanitia.valid, true);
  assert.equal(validPanitia.bersih.divisi_utama, "Sie Acara");
  assert.equal(
    rekrutmen.validasiFormKepanitiaan({ ...validPanitia.bersih, sie_utama: "Sie Acara", sie_cadangan: "Sie Acara", setuju: true }).valid,
    false
  );
});

test("escapeHtml dan urlAman menetralkan karakter berbahaya", () => {
  assert.equal(rekrutmen.escapeHtml("<script>\"'&"), "&lt;script&gt;&quot;&#39;&amp;");
  assert.equal(rekrutmen.urlAman("javascript:alert(1)"), "");
  assert.equal(rekrutmen.urlAman("data:text/html,hi"), "");
  assert.equal(rekrutmen.urlAman("https://himpalubi.example/cv"), "https://himpalubi.example/cv");
});

test("kontrak navigasi 3 jalur pendaftaran, istilah Sie pada kepanitiaan, dan migrasi tahap 31 terpenuhi", () => {
  const header = fs.readFileSync(path.join(ROOT, "partials/header.html"), "utf8");
  const oprec = fs.readFileSync(path.join(ROOT, "oprec-pengurus.html"), "utf8");
  const panitia = fs.readFileSync(path.join(ROOT, "pendaftaran-kepanitiaan.html"), "utf8");
  const pendaftaran = fs.readFileSync(path.join(ROOT, "pendaftaran.html"), "utf8");
  const dash = fs.readFileSync(path.join(ROOT, "admin/dashboard.html"), "utf8");
  const sql31 = fs.readFileSync(path.join(ROOT, "sql/migrasi_tahap31_pengaturan_dinamis_rekrutmen.sql"), "utf8");

  assert.match(header, /id="nav-dropdown-pendaftaran"/);
  assert.match(header, /data-mobile-group="pendaftaran"/);
  assert.match(header, /href="pendaftaran\.html"/);
  assert.match(header, /href="oprec-pengurus\.html"/);
  assert.match(header, /href="pendaftaran-kepanitiaan\.html"/);
  assert.match(header, /id="nav-oprec-pengurus"[^>]*hidden/);
  assert.match(header, /id="mobile-nav-oprec-pengurus"[^>]*hidden/);

  // Dua halaman terpisah & tidak memakai form-pendaftaran
  assert.match(oprec, /id="form-oprec-pengurus"/);
  assert.doesNotMatch(oprec, /id="form-pendaftaran"/);
  assert.match(oprec, /id="oprec-closed-banner"/);
  assert.match(oprec, /id="oprec-fields-dinamis"/);

  assert.match(panitia, /id="form-kepanitiaan"/);
  assert.doesNotMatch(panitia, /id="form-pendaftaran"/);
  assert.match(panitia, /id="panitia-closed-banner"/);
  assert.match(panitia, /id="panitia-fields-dinamis"/);
  assert.match(panitia, /Sie Utama/);
  assert.match(panitia, /Sie Cadangan/);
  assert.doesNotMatch(panitia, /\bdivisi\b/i, "Halaman kepanitiaan wajib memakai istilah Sie, bukan Divisi");

  // Dashboard admin memiliki kontrol penuh & Form Builder
  assert.match(dash, /id="form-ketentuan-oprec"/);
  assert.match(dash, /id="ket_oprec_aktif"/);
  assert.match(dash, /id="editor-form-oprec-list"/);
  assert.match(dash, /id="form-ketentuan-kepanitiaan"/);
  assert.match(dash, /id="ket_panitia_aktif"/);
  assert.match(dash, /id="editor-kegiatan-panitia-list"/);
  assert.match(dash, /id="editor-form-panitia-list"/);

  // Halaman Anggota Baru lama tetap utuh
  assert.match(pendaftaran, /id="form-pendaftaran"/);
  assert.match(pendaftaran, /pasangFormPendaftaran\("form-pendaftaran"\)/);

  // Migrasi tahap 31 non-destruktif & ketat RLS admin
  assert.doesNotMatch(sql31, /drop\s+table/i);
  assert.doesNotMatch(sql31, /truncate\s+/i);
  assert.match(sql31, /create table if not exists public\.pengaturan_rekrutmen_dinamis/i);
  assert.match(sql31, /using \(public\.is_admin\(\)\)/i);
  assert.match(sql31, /alter table public\.oprec_pengurus\s+add column if not exists jawaban_tambahan jsonb/i);
  assert.match(sql31, /alter table public\.pendaftaran_kepanitiaan\s+add column if not exists jawaban_tambahan jsonb/i);
  assert.doesNotMatch(sql31, /alter table public\.pendaftaran\b/i);
});
