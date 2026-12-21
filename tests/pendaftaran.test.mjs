import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();

function muatHelpers() {
  const code = fs.readFileSync(path.join(ROOT, "js/himpalubi-helpers.js"), "utf8");
  const mod = { exports: {} };
  const sandbox = {
    module: mod,
    exports: mod.exports,
    globalThis,
    crypto: globalThis.crypto,
    URL,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Uint8Array,
    Set,
    Map,
  };
  vm.runInNewContext(code, sandbox, { filename: "js/himpalubi-helpers.js" });
  return mod.exports;
}

const helpers = muatHelpers();

test("validasiMetadataFotoPendaftar menerima JPG/PNG/WebP valid dan menolak format/ukuran tidak aman", () => {
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "pasfoto.jpg", type: "image/jpeg", size: 500_000 }, 2).valid, true);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "foto.png", type: "image/png", size: 1_024 * 1_024 }, 2).valid, true);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "foto.webp", type: "image/webp", size: 2 * 1024 * 1024 }, 2).valid, true);
  // Tanpa MIME, fallback ke ekstensi aman
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "foto.JPEG", type: "", size: 100_000 }, 2).valid, true);

  // Format terlarang
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "xss.svg", type: "image/svg+xml", size: 1000 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "palsu.svg", type: "image/jpeg", size: 1000 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "doc.pdf", type: "application/pdf", size: 1000 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "halaman.html", type: "text/html", size: 1000 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "anim.gif", type: "image/gif", size: 1000 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "run.exe", type: "", size: 1000 }, 2).valid, false);

  // Ukuran kosong atau melebihi batas
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "kosong.jpg", type: "image/jpeg", size: 0 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "besar.jpg", type: "image/jpeg", size: 2 * 1024 * 1024 + 1 }, 2).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar(null, 2).valid, false);

  // Batas MB dijepit maksimal 5 MB meskipun input konfigurasi lebih besar
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "enam.jpg", type: "image/jpeg", size: 6 * 1024 * 1024 }, 20).valid, false);
  assert.equal(helpers.validasiMetadataFotoPendaftar({ name: "lima.jpg", type: "image/jpeg", size: 5 * 1024 * 1024 }, 20).valid, true);
});

test("apakahMagicBytesFotoValid memverifikasi header JPEG, PNG, dan WebP asli", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
  const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
  const riffLain = new TextEncoder().encode("RIFF1234WAVE");

  assert.equal(helpers.apakahMagicBytesFotoValid(jpeg), true);
  assert.equal(helpers.apakahMagicBytesFotoValid(png), true);
  assert.equal(helpers.apakahMagicBytesFotoValid(webp), true);
  assert.equal(helpers.apakahMagicBytesFotoValid(html), false);
  assert.equal(helpers.apakahMagicBytesFotoValid(svg), false);
  assert.equal(helpers.apakahMagicBytesFotoValid(riffLain), false);
  assert.equal(helpers.apakahMagicBytesFotoValid(new Uint8Array([0xff, 0xd8])), false);
  assert.equal(helpers.apakahMagicBytesFotoValid(null), false);
});

test("apakahPathFotoPendaftarAman dan buatNamaFileFotoPendaftar menolak traversal dan menghasilkan path aman", () => {
  const generated = helpers.buatNamaFileFotoPendaftar(1760000000000, "ab12cd34ef56");
  assert.equal(generated, "pendaftar/1760000000000-ab12cd34ef56.jpg");
  assert.equal(helpers.apakahPathFotoPendaftarAman(generated), true);

  const acak = helpers.buatNamaFileFotoPendaftar();
  assert.equal(helpers.apakahPathFotoPendaftarAman(acak), true);

  const berbahaya = [
    "../foto/1234567890123-abcdef.jpg",
    "pendaftar/../../secret.jpg",
    "pendaftar/1760000000000-abcdef.svg",
    "pendaftar/1760000000000-abc def.jpg",
    "https://evil.example/a.jpg",
    "lain/1760000000000-abcdef.jpg",
    "pendaftar/123-short.jpg",
    "",
    null,
  ];
  for (const p of berbahaya) {
    assert.equal(helpers.apakahPathFotoPendaftarAman(p), false, `Harus menolak: ${String(p)}`);
  }
});

test("pecahDaftarKetentuanFoto memecah baris ketentuan panitia dan fallback ke default saat kosong", () => {
  assert.deepEqual(helpers.pecahDaftarKetentuanFoto(""), helpers.KETENTUAN_FOTO_DEFAULT);
  assert.deepEqual(helpers.pecahDaftarKetentuanFoto("   \n  "), helpers.KETENTUAN_FOTO_DEFAULT);

  const hasil = helpers.pecahDaftarKetentuanFoto("- Ukuran 3x4 terbaru\r\n• Latar merah polos\n\n  Berpakaian rapi  ");
  assert.deepEqual(Array.from(hasil), [
    "Ukuran 3x4 terbaru",
    "Latar merah polos",
    "Berpakaian rapi",
  ]);
});

test("normalisasiPengaturanPendaftaran dan tentukanJalurPendaftaran menjaga Oprec nonaktif secara bawaan", () => {
  const def = helpers.normalisasiPengaturanPendaftaran({});
  assert.equal(def.fotoWajib, true);
  assert.equal(def.fotoMaksMb, 2);
  assert.equal(def.fotoKetentuan, "");
  assert.equal(def.oprecAktif, false);

  const clampedLow = helpers.normalisasiPengaturanPendaftaran({ pendaftaran_foto_maks_mb: 0, pendaftaran_foto_wajib: false });
  assert.equal(clampedLow.fotoMaksMb, 1);
  assert.equal(clampedLow.fotoWajib, false);

  const clampedHigh = helpers.normalisasiPengaturanPendaftaran({ pendaftaran_foto_maks_mb: 99, oprec_aktif: true });
  assert.equal(clampedHigh.fotoMaksMb, 5);
  assert.equal(clampedHigh.oprecAktif, true);

  // Query ?jalur=oprec tidak boleh membuka Oprec jika admin belum mengaktifkannya
  assert.equal(helpers.tentukanJalurPendaftaran(false, "oprec"), "anggota");
  assert.equal(helpers.tentukanJalurPendaftaran(false, "pengurus"), "anggota");
  assert.equal(helpers.tentukanJalurPendaftaran(undefined, "oprec"), "anggota");
  assert.equal(helpers.tentukanJalurPendaftaran(true, "oprec"), "oprec");
  assert.equal(helpers.tentukanJalurPendaftaran(true, "PENGURUS"), "oprec");
  assert.equal(helpers.tentukanJalurPendaftaran(true, "anggota"), "anggota");
  assert.equal(helpers.tentukanJalurPendaftaran(true, ""), "anggota");

  // Saat gagal memuat pengaturan (fetchError), oprecAktif harus tetap false (fail-closed)
  const errState = helpers.tentukanTampilanPendaftaran({ oprec_aktif: true }, true);
  assert.equal(errState.mode, "error");
  assert.equal(errState.cfg.oprecAktif, false);
});

test("kontrak statis migrasi tahap 28, pendaftaran.html, header, dan dashboard admin terpenuhi", () => {
  const sql = fs.readFileSync(path.join(ROOT, "sql/migrasi_tahap28_foto_dan_oprec.sql"), "utf8");
  assert.match(sql, /'foto_pendaftar',\s*'foto_pendaftar',\s*false,\s*5242880/i);
  assert.match(sql, /allowed_mime_types\s*=\s*array\['image\/jpeg'\]/i);
  assert.match(sql, /coalesce\(pendaftaran_dibuka,\s*false\)\s*=\s*true/i);
  assert.match(sql, /public\.is_admin\(\)/i);
  assert.match(sql, /oprec_aktif\s+boolean\s+not\s+null\s+default\s+false/i);
  assert.match(sql, /add\s+column\s+if\s+not\s+exists\s+foto_path\s+text/i);

  const rollback = fs.readFileSync(path.join(ROOT, "sql/rollback_tahap28.sql"), "utf8");
  assert.match(rollback, /drop\s+column\s+if\s+exists\s+foto_path/i);
  assert.match(rollback, /drop\s+column\s+if\s+exists\s+oprec_aktif/i);

  const pendaftaran = fs.readFileSync(path.join(ROOT, "pendaftaran.html"), "utf8");
  assert.match(pendaftaran, /id="foto_pendaftar"/);
  assert.match(pendaftaran, /id="pendaftaran-foto-ketentuan-list"/);
  assert.match(pendaftaran, /id="pendaftaran-jalur-switch"[^>]*hidden/);
  assert.match(pendaftaran, /id="panel-jalur-oprec"[^>]*hidden/);

  const header = fs.readFileSync(path.join(ROOT, "partials/header.html"), "utf8");
  assert.match(header, /id="nav-oprec-pengurus"[^>]*hidden/);
  assert.match(header, /id="mobile-nav-oprec-pengurus"[^>]*hidden/);

  const admin = fs.readFileSync(path.join(ROOT, "admin/dashboard.html"), "utf8");
  assert.match(admin, /data-tab-target="tab-oprec-pengurus"/);
  assert.match(admin, /id="pendaftaran_foto_ketentuan"/);
  assert.match(admin, /id="oprec_aktif"/);
  assert.match(admin, /muatFormPengaturanOprec\(\)/);
});
