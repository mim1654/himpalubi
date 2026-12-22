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

test("cekStatusJadwalRekrutmen memvalidasi status nonaktif, belum dibuka, dibuka, dan ditutup", () => {
  const buka = "2026-12-20T08:00:00.000Z";
  const tutup = "2026-12-25T16:00:00.000Z";
  assert.equal(rekrutmen.cekStatusJadwalRekrutmen({ aktif: false, tanggalBuka: buka, tanggalTutup: tutup }, Date.parse("2026-12-21T00:00:00.000Z")).status, "nonaktif");
  assert.equal(rekrutmen.cekStatusJadwalRekrutmen({ aktif: true, tanggalBuka: buka, tanggalTutup: tutup }, Date.parse("2026-12-19T00:00:00.000Z")).status, "belum_dibuka");
  assert.equal(rekrutmen.cekStatusJadwalRekrutmen({ aktif: true, tanggalBuka: buka, tanggalTutup: tutup }, Date.parse("2026-12-21T00:00:00.000Z")).bolehDaftar, true);
  assert.equal(rekrutmen.cekStatusJadwalRekrutmen({ aktif: true, tanggalBuka: buka, tanggalTutup: tutup }, Date.parse("2026-12-26T00:00:00.000Z")).status, "ditutup");
});

test("validasiMetadataDokumenRekrutmen menerima PDF/JPG/PNG/WebP <= 5 MB dan menolak tipe/ukuran lain", () => {
  assert.equal(rekrutmen.validasiMetadataDokumenRekrutmen(null).valid, true);
  assert.equal(rekrutmen.validasiMetadataDokumenRekrutmen({ type: "application/pdf", size: 1024 }).valid, true);
  assert.equal(rekrutmen.validasiMetadataDokumenRekrutmen({ type: "image/webp", size: 5000 }).valid, true);
  assert.equal(rekrutmen.validasiMetadataDokumenRekrutmen({ type: "text/html", size: 100 }).valid, false);
  assert.equal(rekrutmen.validasiMetadataDokumenRekrutmen({ type: "application/pdf", size: 6 * 1024 * 1024 }).valid, false);
});

test("pengumuman-oprec hanya mengeluarkan field non-PII dan hanya menampilkan peserta Diterima", () => {
  const pengumuman = require(path.join(ROOT, "js/pengumuman-oprec.js"));
  const diterima = pengumuman.normalisasiBarisPengumuman({
    kode_referensi: "OPR-2026-001",
    nama: "Nadia Putri",
    nim: "231F10999",
    email: "nadia@unipar.ac.id",
    no_wa: "081234567890",
    bidang_utama: "LITBANG",
    nilai_seleksi: 92,
    catatan_internal: "Rahasia admin",
    status: "Diterima",
    penempatan_akhir: "Public Relation",
    jabatan_penempatan: "Anggota",
  }, true);
  assert.equal(diterima.status_hasil, "Diterima");
  assert.equal(diterima.penempatan_akhir, "Public Relation");
  assert.equal(diterima.jabatan_penempatan, "Anggota");
  assert.ok(!("nim" in diterima));
  assert.ok(!("email" in diterima));
  assert.ok(!("no_wa" in diterima));
  assert.ok(!("bidang_utama" in diterima));
  assert.ok(!("nilai_seleksi" in diterima));
  assert.ok(!("catatan_internal" in diterima));

  // Cadangan, Tidak Diterima, Ditolak, dan Menunggu tidak boleh tampil di publik
  assert.equal(pengumuman.normalisasiBarisPengumuman({
    kode_referensi: "OPR-2026-002",
    nama: "Bima Sakti",
    status: "Cadangan",
    penempatan_akhir: "IT",
  }, true), null);
  assert.equal(pengumuman.normalisasiBarisPengumuman({
    nama: "Roni",
    status: "Tidak Diterima",
  }, true), null);
  assert.equal(pengumuman.normalisasiBarisPengumuman({
    nama: "Sinta",
    status: "Ditolak",
  }, true), null);
  assert.equal(pengumuman.normalisasiBarisPengumuman({
    nama: "Draft",
    status: "Menunggu",
  }, true), null);

  // filterLokalHasilPengumuman juga selalu menyaring hanya Diterima
  const barisCampur = [
    diterima,
    { kode_referensi: "OPR-2026-002", nama: "Bima Sakti", status_hasil: "Cadangan" },
    { kode_referensi: "OPR-2026-003", nama: "Roni", status_hasil: "Tidak Diterima" },
  ];
  assert.equal(pengumuman.filterLokalHasilPengumuman(barisCampur).length, 1);
  assert.equal(pengumuman.filterLokalHasilPengumuman(barisCampur, { kata: "OPR-2026-001" }).length, 1);
  assert.equal(pengumuman.filterLokalHasilPengumuman(barisCampur, { kata: "Bima" }).length, 0);
});

test("kontrak keamanan tahap 32: RPC aman, migrasi non-destruktif, dan edge function Google Sheets bebas kredensial di frontend", () => {
  const sql32 = fs.readFileSync(path.join(ROOT, "sql/migrasi_tahap32_oprec_terintegrasi.sql"), "utf8");
  const edgeFn = fs.readFileSync(path.join(ROOT, "supabase/functions/sync-google-sheets/index.ts"), "utf8");
  const pubHtml = fs.readFileSync(path.join(ROOT, "pengumuman-oprec.html"), "utf8");
  const pubJs = fs.readFileSync(path.join(ROOT, "js/pengumuman-oprec.js"), "utf8");
  const oprecJs = fs.readFileSync(path.join(ROOT, "js/rekrutmen.js"), "utf8");
  const adminJs = fs.readFileSync(path.join(ROOT, "js/admin-rekrutmen.js"), "utf8");

  assert.doesNotMatch(sql32, /drop\s+table/i);
  assert.doesNotMatch(sql32, /truncate\s+/i);
  assert.doesNotMatch(sql32, /alter table public\.pendaftaran\b/i);
  assert.match(sql32, /create or replace function public\.info_publikasi_oprec/i);
  assert.match(sql32, /create or replace function public\.cari_hasil_oprec/i);
  assert.match(sql32, /and lower\(o\.status\) = 'diterima'/i);
  assert.match(sql32, /and lower\(k\.status\) = 'diterima'/i);
  assert.doesNotMatch(sql32, /in \('diterima', 'cadangan', 'tidak diterima', 'ditolak'\)/i);
  assert.match(sql32, /security definer/i);
  assert.match(sql32, /set search_path = public/i);

  assert.match(pubHtml, /id="daftar-hasil-oprec"/);
  assert.doesNotMatch(pubHtml, /id="stat-hasil-cadangan"/);
  assert.doesNotMatch(pubHtml, /id="stat-hasil-tidak"/);
  assert.doesNotMatch(pubHtml, /id="filter_hasil_status"/);
  assert.match(pubJs, /rpc\("info_publikasi_oprec"/);
  assert.match(pubJs, /rpc\("cari_hasil_oprec"/);
  assert.doesNotMatch(pubJs, /\.from\("oprec_pengurus"\)/);
  assert.doesNotMatch(pubJs, /\.from\("pendaftaran_kepanitiaan"\)/);

  // Kredensial Google Sheets hanya ada di Edge Function server-side
  assert.match(edgeFn, /GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY/);
  assert.match(edgeFn, /x-sync-secret/);
  assert.doesNotMatch(oprecJs, /GOOGLE_SERVICE_ACCOUNT|PRIVATE KEY|sheets\.googleapis\.com/i);
  assert.doesNotMatch(adminJs, /GOOGLE_SERVICE_ACCOUNT|PRIVATE KEY|sheets\.googleapis\.com/i);
  assert.doesNotMatch(pubJs, /GOOGLE_SERVICE_ACCOUNT|PRIVATE KEY|sheets\.googleapis\.com/i);
});

test("menu pendaftaran utama langsung menuju Anggota Baru jika OPREC dan Kepanitiaan belum aktif", () => {
  const helpers = require(path.join(ROOT, "js/himpalubi-helpers.js"));
  const header = fs.readFileSync(path.join(ROOT, "partials/header.html"), "utf8");
  const publicJs = fs.readFileSync(path.join(ROOT, "js/public.js"), "utf8");
  const componentsJs = fs.readFileSync(path.join(ROOT, "js/components.js"), "utf8");

  // Kedua jalur nonaktif -> tautan langsung saja
  const stKosong = helpers.hitungStatusRekrutmenDariBaris([]);
  assert.deepEqual(helpers.tentukanMenuPendaftaran(stKosong), {
    mode: "langsung",
    pakaiDropdown: false,
    tampilOprec: false,
    tampilPanitia: false,
    tampilPengumuman: false,
    jumlahPilihan: 1,
  });

  // Baris explicit nonaktif
  const stMati = helpers.hitungStatusRekrutmenDariBaris([
    { kunci: "oprec", aktif: false, pengumuman_terbit: false },
    { kunci: "kepanitiaan", aktif: false, pengumuman_terbit: false },
  ]);
  assert.equal(helpers.tentukanMenuPendaftaran(stMati).pakaiDropdown, false);
  assert.equal(helpers.tentukanMenuPendaftaran(stMati).jumlahPilihan, 1);

  // Hanya OPREC Pengurus aktif
  const stOprec = helpers.hitungStatusRekrutmenDariBaris([
    { kunci: "oprec", aktif: true, pengumuman_terbit: false },
    { kunci: "kepanitiaan", aktif: false, pengumuman_terbit: false },
  ]);
  assert.deepEqual(helpers.tentukanMenuPendaftaran(stOprec), {
    mode: "dropdown",
    pakaiDropdown: true,
    tampilOprec: true,
    tampilPanitia: false,
    tampilPengumuman: false,
    jumlahPilihan: 2,
  });

  // Hanya Kepanitiaan aktif + pengumuman terbit
  const stPanitia = helpers.hitungStatusRekrutmenDariBaris([
    { kunci: "oprec", aktif: false, pengumuman_terbit: false },
    { kunci: "kepanitiaan", aktif: true, pengumuman_terbit: true },
  ]);
  assert.deepEqual(helpers.tentukanMenuPendaftaran(stPanitia), {
    mode: "dropdown",
    pakaiDropdown: true,
    tampilOprec: false,
    tampilPanitia: true,
    tampilPengumuman: true,
    jumlahPilihan: 2,
  });

  // Keduanya aktif
  const stSemua = helpers.hitungStatusRekrutmenDariBaris([
    { kunci: "oprec", aktif: true, pengumuman_terbit: true },
    { kunci: "kepanitiaan", aktif: true, pengumuman_terbit: false },
  ]);
  assert.deepEqual(helpers.tentukanMenuPendaftaran(stSemua), {
    mode: "dropdown",
    pakaiDropdown: true,
    tampilOprec: true,
    tampilPanitia: true,
    tampilPengumuman: true,
    jumlahPilihan: 3,
  });

  // Kontrak HTML awal: tautan langsung tampil, dropdown & mobile group & opsi OPREC/Panitia tersembunyi default
  assert.match(header, /id="nav-link-pendaftaran-langsung"[^>]*href="pendaftaran\.html"/);
  assert.match(header, /id="nav-dropdown-pendaftaran"[^>]*hidden/);
  assert.match(header, /id="nav-daftar-item-oprec"[^>]*hidden/);
  assert.match(header, /id="nav-daftar-item-panitia"[^>]*hidden/);
  assert.match(header, /id="mobile-link-pendaftaran-langsung"[^>]*href="pendaftaran\.html"/);
  assert.match(header, /id="mobile-group-pendaftaran"[^>]*hidden/);
  assert.match(header, /id="mobile-daftar-item-oprec"[^>]*hidden/);
  assert.match(header, /id="mobile-daftar-item-panitia"[^>]*hidden/);
  assert.match(publicJs, /function sinkronMenuPendaftaran\(/);
  assert.match(componentsJs, /sinkronMenuPendaftaran/);
});


