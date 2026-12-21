import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const rekrutmen = require(path.join(ROOT, "js/rekrutmen.js"));

test("validasiFormOprec menerima data valid dan menolak input tidak aman atau duplikat bidang", () => {
  const valid = rekrutmen.validasiFormOprec({
    nama: "Siti Rahmawati",
    nim: "231F10014",
    program_studi: "Pendidikan Luar Biasa",
    angkatan: "2024",
    no_wa: "081234567890",
    email: "siti@unipar.ac.id",
    bidang_utama: "Informasi Teknologi (IT)",
    bidang_cadangan: "Public Relation",
    tautan_portofolio: "https://example.com/cv",
    rencana_kontribusi: "Menginisiasi pembaruan portal aksesibel dan media edukasi mahasiswa PLB.",
    setuju: true,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.bersih.tautan_portofolio, "https://example.com/cv");

  assert.equal(
    rekrutmen.validasiFormOprec({ ...valid.bersih, setuju: true, honeypot: "bot" }).valid,
    false
  );
  assert.equal(
    rekrutmen.validasiFormOprec({
      ...valid.bersih,
      setuju: true,
      bidang_cadangan: valid.bersih.bidang_utama,
    }).valid,
    false
  );
  assert.equal(
    rekrutmen.validasiFormOprec({
      ...valid.bersih,
      setuju: true,
      tautan_portofolio: "javascript:alert(1)",
    }).valid,
    false
  );
  assert.equal(
    rekrutmen.validasiFormOprec({
      ...valid.bersih,
      setuju: false,
    }).valid,
    false
  );
});

test("validasiFormKepanitiaan menerima data valid dan menolak duplikat divisi atau kegiatan kosong", () => {
  const valid = rekrutmen.validasiFormKepanitiaan({
    kegiatan: "Seminar & Workshop Pendidikan Inklusif",
    nama: "Budi Santoso",
    nim: "241F10022",
    program_studi: "Pendidikan Luar Biasa",
    angkatan: "2025",
    no_wa: "085712345678",
    email: "budi@unipar.ac.id",
    divisi_utama: "Acara & Konsep",
    divisi_cadangan: "Pendamping Inklusi & Aksesibilitas",
    motivasi: "Ingin membantu jalannya seminar inklusif dan belajar koordinasi acara.",
    setuju: true,
  });
  assert.equal(valid.valid, true);

  assert.equal(
    rekrutmen.validasiFormKepanitiaan({ ...valid.bersih, setuju: true, kegiatan: "" }).valid,
    false
  );
  assert.equal(
    rekrutmen.validasiFormKepanitiaan({
      ...valid.bersih,
      setuju: true,
      divisi_cadangan: valid.bersih.divisi_utama,
    }).valid,
    false
  );
  assert.equal(
    rekrutmen.validasiFormKepanitiaan({ ...valid.bersih, setuju: true, no_wa: "12345" }).valid,
    false
  );
});

test("OPREC Pengurus memiliki tepat 7 bidang resmi HIMPALUBI dan filter bekerja akurat", () => {
  assert.equal(rekrutmen.BIDANG_OPREC.length, 7);
  assert.deepEqual(
    rekrutmen.BIDANG_OPREC.map((b) => b.kelompok),
    ["BPH", "IT", "LITBANG", "PM", "PSDA", "Public Relation", "Sarana dan Prasarana"]
  );
  assert.equal(rekrutmen.filterBidangOprec("semua").length, 7);
  assert.equal(rekrutmen.filterBidangOprec("BPH").length, 1);
  assert.equal(rekrutmen.filterBidangOprec("LITBANG")[0].id, "litbang");
  assert.equal(rekrutmen.filterBidangOprec("Public Relation")[0].id, "public-relation");
  assert.equal(rekrutmen.filterBidangOprec("Sarana dan Prasarana")[0].id, "sarpras");

  assert.equal(rekrutmen.filterKegiatanPanitia("semua").length, rekrutmen.KEGIATAN_PANITIA.length);
  assert.ok(rekrutmen.filterKegiatanPanitia("dibuka").length >= 1);
  assert.ok(rekrutmen.filterKegiatanPanitia("akan-datang").length >= 1);

  const kegCustom = rekrutmen.parseDaftarKegiatanPanitiaText(
    "Dies Natalis PLB | dibuka | Perayaan | Oktober 2026 | Aula | Acara, Humas"
  );
  assert.equal(kegCustom.length, 1);
  assert.equal(kegCustom[0].nama, "Dies Natalis PLB");
  assert.equal(kegCustom[0].status, "dibuka");

  const divCustom = rekrutmen.parseDaftarDivisiPanitiaText(
    "Sie Keamanan | Menjaga ketertiban lokasi acara"
  );
  assert.equal(divCustom.length, 1);
  assert.equal(divCustom[0].nama, "Sie Keamanan");
});

test("escapeHtml dan urlAman menetralkan karakter berbahaya", () => {
  assert.equal(rekrutmen.escapeHtml("<script>\"'&"), "&lt;script&gt;&quot;&#39;&amp;");
  assert.equal(rekrutmen.urlAman("javascript:alert(1)"), "");
  assert.equal(rekrutmen.urlAman("data:text/html,hi"), "");
  assert.equal(rekrutmen.urlAman("https://himpalubi.example/cv"), "https://himpalubi.example/cv");
});

test("kontrak navigasi 3 jalur pendaftaran, form ketentuan sementara admin, dan isolasi halaman terpenuhi", () => {
  const header = fs.readFileSync(path.join(ROOT, "partials/header.html"), "utf8");
  const oprec = fs.readFileSync(path.join(ROOT, "oprec-pengurus.html"), "utf8");
  const panitia = fs.readFileSync(path.join(ROOT, "pendaftaran-kepanitiaan.html"), "utf8");
  const pendaftaran = fs.readFileSync(path.join(ROOT, "pendaftaran.html"), "utf8");
  const dash = fs.readFileSync(path.join(ROOT, "admin/dashboard.html"), "utf8");

  // Header memuat ketiga halaman pendaftaran di desktop & mobile dan menjaga kait lama
  assert.match(header, /id="nav-dropdown-pendaftaran"/);
  assert.match(header, /data-mobile-group="pendaftaran"/);
  assert.match(header, /href="pendaftaran\.html"/);
  assert.match(header, /href="oprec-pengurus\.html"/);
  assert.match(header, /href="pendaftaran-kepanitiaan\.html"/);
  assert.match(header, /id="nav-oprec-pengurus"[^>]*hidden/);
  assert.match(header, /id="mobile-nav-oprec-pengurus"[^>]*hidden/);

  // Dua halaman baru memiliki formulir terpisah (tidak memakai form-pendaftaran)
  assert.match(oprec, /id="form-oprec-pengurus"/);
  assert.doesNotMatch(oprec, /id="form-pendaftaran"/);
  assert.match(panitia, /id="form-kepanitiaan"/);
  assert.doesNotMatch(panitia, /id="form-pendaftaran"/);

  // Dashboard admin memiliki form ketentuan sementara untuk OPREC & Kepanitiaan
  assert.match(dash, /id="form-ketentuan-oprec"/);
  assert.match(dash, /id="editor-bidang-oprec-list"/);
  assert.match(dash, /id="form-ketentuan-kepanitiaan"/);
  assert.match(dash, /id="tab-pengaturan-kepanitiaan"/);

  // Halaman Pendaftaran Anggota Baru lama tetap utuh
  assert.match(pendaftaran, /id="form-pendaftaran"/);
  assert.match(pendaftaran, /pasangFormPendaftaran\("form-pendaftaran"\)/);
});
