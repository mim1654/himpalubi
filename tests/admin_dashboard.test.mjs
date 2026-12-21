import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "..");
const Helpers = require(path.join(ROOT, "js/himpalubi-helpers.js"));

test("grupSidebarUntukBagian memetakan seluruh seksi admin ke grup akordion yang tepat", () => {
  assert.equal(Helpers.grupSidebarUntukBagian("ringkasan"), null);
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-anggota"), "organisasi");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-struktur"), "organisasi");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-mitra"), "organisasi");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-pendaftaran"), "pendaftaran");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-oprec"), "pendaftaran");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-kepanitiaan"), "pendaftaran");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-aspirasi"), "pendaftaran");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-konten"), "konten");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-galeri"), "konten");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-lomba"), "konten");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-faq"), "konten");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-testimoni"), "konten");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-pengaturan"), "sistem");
  assert.equal(Helpers.grupSidebarUntukBagian("kelola-admin"), "sistem");
  assert.equal(Helpers.grupSidebarUntukBagian("tidak-ada"), null);
});

test("hitungDistribusiStatusPendaftaran menghitung jumlah dan persentase status dengan aman", () => {
  const kosong = Helpers.hitungDistribusiStatusPendaftaran([]);
  assert.deepEqual(kosong, {
    total: 0,
    menunggu: 0,
    diterima: 0,
    ditolak: 0,
    persenMenunggu: 0,
    persenDiterima: 0,
    persenDitolak: 0,
  });

  const hasil = Helpers.hitungDistribusiStatusPendaftaran([
    { status: "Diterima" },
    { status: "Diterima" },
    { status: "Menunggu" },
    { status: "Ditolak" },
  ]);
  assert.equal(hasil.total, 4);
  assert.equal(hasil.diterima, 2);
  assert.equal(hasil.menunggu, 1);
  assert.equal(hasil.ditolak, 1);
  assert.equal(hasil.persenDiterima, 50);
  assert.equal(hasil.persenMenunggu, 25);
  assert.equal(hasil.persenDitolak, 25);
});

test("sidebar akordion dan navbar admin memisahkan 3 menu manajemen pendaftaran tanpa duplikasi", () => {
  const sidebar = fs.readFileSync(path.join(ROOT, "admin/partials/sidebar.html"), "utf8");
  const navbar = fs.readFileSync(path.join(ROOT, "admin/partials/navbar.html"), "utf8");

  for (const grup of ["organisasi", "pendaftaran", "konten", "sistem"]) {
    assert.match(sidebar, new RegExp(`data-nav-group="${grup}"`));
    assert.match(sidebar, new RegExp(`data-nav-toggle="${grup}"`));
    assert.match(sidebar, new RegExp(`id="nav-sub-${grup}"[^>]*hidden`));
  }

  for (const seksi of [
    "ringkasan",
    "kelola-anggota",
    "kelola-struktur",
    "kelola-mitra",
    "kelola-pendaftaran",
    "kelola-oprec",
    "kelola-kepanitiaan",
    "kelola-aspirasi",
    "kelola-konten",
    "kelola-galeri",
    "kelola-lomba",
    "kelola-faq",
    "kelola-testimoni",
    "kelola-pengaturan",
  ]) {
    assert.match(sidebar, new RegExp(`data-section="${seksi}"`));
  }

  assert.match(sidebar, /id="grup-admin-slot"/);
  assert.match(sidebar, /id="badge-aspirasi"/);
  assert.match(sidebar, /id="badge-pendaftar"/);
  assert.match(sidebar, /id="badge-oprec"/);
  assert.match(sidebar, /id="badge-kepanitiaan"/);
  assert.match(sidebar, /data-open-tab="tab-kegiatan"/);
  assert.match(sidebar, /data-open-tab="tab-program"/);

  // Tombol duplikat "Lihat Web" di navbar utama sudah dibersihkan
  assert.doesNotMatch(navbar, /<span>Lihat Web<\/span>/);
  assert.match(navbar, /id="tombol-buka-sidebar"/);
  assert.match(navbar, /id="btn-profil-navbar"/);
});

test("dashboard admin memuat ringkasan monitoring, 3 section pendaftaran terpisah, ekspor mandiri, dan warna DESIGN.MD", () => {
  const dash = fs.readFileSync(path.join(ROOT, "admin/dashboard.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "css/admin.css"), "utf8");

  assert.match(dash, /id="jumlah-aspirasi-baru"/);
  assert.match(dash, /id="ringkasan-status-pendaftaran"/);
  assert.match(dash, /id="ringkasan-status-oprec"/);
  assert.match(dash, /id="publikasi-terbaru"/);
  assert.match(dash, /id="dist-bar-diterima"/);

  // Ringkasan monitoring gabungan (tanpa mencampur tabel pengelolaan)
  assert.match(dash, /id="ringkasan-total-anggota-baru"/);
  assert.match(dash, /id="ringkasan-total-oprec"/);
  assert.match(dash, /id="ringkasan-total-kepanitiaan"/);
  assert.match(dash, /id="ringkasan-gabungan-menunggu"/);
  assert.match(dash, /id="ringkasan-gabungan-diterima"/);
  assert.match(dash, /id="ringkasan-gabungan-ditolak"/);

  // Tiga section terpisah beserta tombol ekspor Excel, CSV, PDF, Dokumen ZIP
  for (const id of [
    "kelola-pendaftaran",
    "kelola-oprec",
    "kelola-kepanitiaan",
    "tombol-unduh-excel-pendaftar",
    "tombol-unduh-csv-pendaftar",
    "tombol-unduh-pdf-pendaftar",
    "tombol-unduh-dokumen-pendaftar",
    "btn-oprec-xlsx",
    "btn-oprec-csv",
    "btn-oprec-pdf",
    "btn-oprec-zip",
    "btn-panitia-xlsx",
    "btn-panitia-csv",
    "btn-panitia-pdf",
    "btn-panitia-zip",
    "grup-kegiatan-kepanitiaan",
    "paginasi-anggota-baru",
    "paginasi-oprec",
    "paginasi-kepanitiaan",
  ]) {
    assert.match(dash, new RegExp(`id="${id}"`));
  }

  assert.match(dash, /\.\.\/js\/admin-export\.js/);
  assert.match(dash, /\.\.\/js\/admin-rekrutmen\.js/);
  assert.match(dash, /data-cari-tabel="tabel-berita"/);
  assert.match(dash, /data-cari-tabel="tabel-kegiatan"/);
  assert.match(dash, /data-cari-tabel="tabel-anggota"/);
  assert.match(dash, /data-cari-tabel="tabel-pendaftaran"/);
  assert.match(dash, /data-cari-tabel="tabel-aspirasi"/);
  assert.match(dash, /href="\.\.\/pendaftaran\.html"/);
  assert.match(dash, /href="\.\.\/oprec-pengurus\.html"/);
  assert.match(dash, /href="\.\.\/pendaftaran-kepanitiaan\.html"/);

  // Warna biru langit lama sudah diganti ke token DESIGN.MD
  assert.doesNotMatch(dash, /#0369A1|#38BDF8|#1E40AF|#C7D2FE/);
  assert.match(dash, /#ECFDF5/);
  assert.match(css, /\.admin-nav-accordion__trigger/);
  assert.match(css, /\.admin-overview-grid/);
  assert.match(css, /\.admin-reg-summary-grid/);
  assert.match(css, /\.admin-event-chip/);
});
