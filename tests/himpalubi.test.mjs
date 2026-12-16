import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const helpers = require("../js/himpalubi-helpers.js");

test("klasifikasi & urutan divisi struktur menempatkan Pelindung, Pembina, DPO, BPH lalu divisi lain", () => {
  const acak = [
    "Divisi Kominfo",
    "BPH",
    "Divisi Advokasi",
    "Dewan Pertimbangan Organisasi (DPO)",
    "Pembina Dosen",
    "Pelindung & Penanggung Jawab",
  ];
  const terurut = helpers.urutkanDivisiStruktur(acak);
  assert.deepEqual(terurut, [
    "Pelindung & Penanggung Jawab",
    "Pembina Dosen",
    "Dewan Pertimbangan Organisasi (DPO)",
    "BPH",
    "Divisi Advokasi",
    "Divisi Kominfo",
  ]);
});

test("susunBaganStruktur menempatkan Dekan kiri, Kaprodi kanan, Pembina, DPO, dan Ketua Umum terpisah dari BPH lain", () => {
  const kartu = [
    { divisi: "Pelindung & Penanggung Jawab", orang: { nama: "Dr. Bima", jabatan: "Kaprodi PLB" } },
    { divisi: "Pelindung & Penanggung Jawab", orang: { nama: "Prof. Sari", jabatan: "Dekan FKIP" } },
    { divisi: "Pembina Dosen", orang: { nama: "Bu Rina, M.Pd", jabatan: "Dosen Pembina Himpunan" } },
    { divisi: "Dewan Pertimbangan Organisasi (DPO)", orang: { nama: "Fajar", jabatan: "Koordinator DPO" } },
    { divisi: "BPH", orang: { nama: "Nadia", jabatan: "Sekretaris Umum" } },
    { divisi: "BPH", orang: { nama: "Rafi", jabatan: "Ketua Umum" } },
    { divisi: "Divisi Humas", orang: { nama: "Tania", jabatan: "Kepala Divisi" } },
  ];

  const bagan = helpers.susunBaganStruktur(kartu);
  assert.equal(bagan.punyaHierarkiAtas, true);
  assert.equal(bagan.pelindung.length, 2);
  assert.equal(bagan.pelindung[0].nama, "Prof. Sari");
  assert.equal(bagan.pelindung[1].nama, "Dr. Bima");
  assert.equal(bagan.pembina[0].nama, "Bu Rina, M.Pd");
  assert.equal(bagan.dpo[0].nama, "Fajar");
  assert.equal(bagan.ketuaUmum.nama, "Rafi");
  assert.equal(bagan.bphLain.length, 1);
  assert.equal(bagan.bphLain[0].nama, "Nadia");
  assert.equal(bagan.divisiLain.length, 1);
  assert.equal(bagan.divisiLain[0].nama, "Divisi Humas");
});

test("apakahPimpinanNonMahasiswa menyaring Dekan/Kaprodi/Pembina tanpa angkatan 4 digit dari daftar mahasiswa", () => {
  assert.equal(
    helpers.apakahPimpinanNonMahasiswa(
      { nama: "Dr. Bima", angkatan: "Dosen", jabatan: "Kaprodi PLB" },
      [{ divisi: "Pelindung & Penanggung Jawab", aktif: true }]
    ),
    true
  );
  assert.equal(
    helpers.apakahPimpinanNonMahasiswa(
      { nama: "Rafi", angkatan: "2023", jabatan: "Ketua Umum" },
      [{ divisi: "BPH", aktif: true }]
    ),
    false
  );
  assert.equal(
    helpers.apakahPimpinanNonMahasiswa(
      { nama: "Bu Rina", angkatan: "", jabatan: "Pembina Dosen" },
      [{ divisi: "Pembina Dosen", aktif: true }]
    ),
    true
  );
});

test("siapkanSheetPendaftar menempatkan sheet detail data lengkap terlebih dahulu mulai dari Nama sampai Alasan Bergabung", () => {
  assert.equal(helpers.KOLOM_PENDAFTAR_EXCEL[0], "Nama");
  assert.ok(helpers.KOLOM_PENDAFTAR_EXCEL.includes("Alasan Bergabung"));
  assert.ok(helpers.KOLOM_PENDAFTAR_EXCEL.indexOf("Nama") < helpers.KOLOM_PENDAFTAR_EXCEL.indexOf("Alasan Bergabung"));

  const rows = [
    {
      Nama: "Alya Putri",
      NIM: "241F10001",
      "Program Studi": "PLB",
      Angkatan: "2024",
      "No. WhatsApp": "08123456789",
      Email: "alya@example.com",
      "Tempat Lahir": "Jember",
      "Tanggal Lahir": "2006-02-14",
      "Alasan Bergabung": "Ingin berkontribusi di pendidikan inklusif.",
      Status: "Menunggu",
      "Waktu Daftar (WIB)": "2026-08-01 09:00",
      "Persetujuan Data (WIB)": "2026-08-01 09:00",
      "ID Pendaftar": "p-1",
    },
  ];
  const sheets = helpers.siapkanSheetPendaftar(rows, "semua");
  assert.equal(sheets[0].nama, "Semua Pendaftar");
  assert.equal(sheets[0].baris[0]["Alasan Bergabung"], "Ingin berkontribusi di pendidikan inklusif.");
  assert.equal(sheets[sheets.length - 1].nama, "Ringkasan");
});

test("siapkanSheetAnggota menempatkan sheet detail anggota lengkap sebagai sheet pertama dan menyertakan Alasan Bergabung", () => {
  assert.ok(helpers.KOLOM_ANGGOTA_EXCEL.includes("Alasan Bergabung"));
  assert.ok(helpers.KOLOM_ANGGOTA_EXCEL.includes("No. WhatsApp"));

  const rows = [
    {
      Nama: "Rafi Ahmad",
      NIM: "231F10008",
      Angkatan: "2023",
      Status: "Aktif",
      "Kepengurusan Saat Ini": "Ketua Umum · BPH (2025/2026)",
      "Riwayat Pengurus": "",
      "Jabatan / Keterangan": "Ketua Umum",
      "Program Studi": "PLB",
      "No. WhatsApp": "081999999",
      Email: "rafi@example.com",
      "Tempat Lahir": "Bondowoso",
      "Tanggal Lahir": "2005-05-05",
      "Alasan Bergabung": "Mengembangkan organisasi mahasiswa PLB.",
      "Tanggal Mendaftar (WIB)": "2025-09-01 10:00",
      "Status Pendaftaran": "Diterima",
      "Dicatat di Data (WIB)": "2025-09-02 10:00",
      _pengurusAktif: true,
    },
  ];

  const sheets = helpers.siapkanSheetAnggota(rows, "semua");
  assert.equal(sheets[0].nama, "Semua Angkatan");
  assert.equal(sheets[0].baris[0].Nama, "Rafi Ahmad");
  assert.equal(sheets[0].baris[0]["Alasan Bergabung"], "Mengembangkan organisasi mahasiswa PLB.");
  assert.equal("_pengurusAktif" in sheets[0].baris[0], false);
  assert.equal(sheets[sheets.length - 1].nama, "Ringkasan");
});

test("cariKandidatAnggota dan rencanaSimpanStruktur mendukung cari nama/NIM, tambah inline, dan sinkronisasi otomatis", () => {
  const daftar = [
    { id: "a1", nama: "Siti Aminah", nim: "", angkatan: "2024", foto_url: null },
    { id: "a2", nama: "Budi Santoso", nim: "231F10022", angkatan: "2023", foto_url: "https://ex/f.jpg" },
  ];

  assert.equal(helpers.cariKandidatAnggota(daftar, "231F10022").length, 1);
  assert.equal(helpers.cariKandidatAnggota(daftar, "tidak ada").length, 0);

  // Cocok nama yang sudah ada tanpa NIM -> otomatis sinkron + lengkapi NIM
  const rencanaSinkron = helpers.rencanaSimpanStruktur(daftar, {
    mode: "baru",
    nama: "  siti aminah ",
    nim: "241F10099",
    angkatan: "2024",
    foto_url: "https://ex/baru.jpg",
  });
  assert.equal(rencanaSinkron.valid, true);
  assert.equal(rencanaSinkron.aksi, "sinkron_ada");
  assert.equal(rencanaSinkron.anggotaId, "a1");
  assert.deepEqual(rencanaSinkron.patch, { nim: "241F10099", foto_url: "https://ex/baru.jpg" });

  // Orang benar-benar baru -> buat record anggota baru
  const rencanaBaru = helpers.rencanaSimpanStruktur(daftar, {
    mode: "baru",
    nama: "Dr. Hendra, M.Pd",
    nim: "19800101",
    angkatan: "Dosen",
    foto_url: null,
  });
  assert.equal(rencanaBaru.valid, true);
  assert.equal(rencanaBaru.aksi, "buat_baru");
  assert.equal(rencanaBaru.dataBaru.nama, "Dr. Hendra, M.Pd");
});

test("validasiAksiPeranAdmin mencegah turun/hapus diri sendiri atau Admin Utama terakhir, dan mengizinkan tambah/kelola rekan utama", () => {
  const admins = [
    { id: "u1", email: "utama1@example.com", peran: "utama" },
    { id: "u2", email: "biasa@example.com", peran: "admin" },
  ];

  // Blokir cabut diri sendiri
  assert.equal(
    helpers.validasiAksiPeranAdmin({ semuaAdmin: admins, callerId: "u1", targetId: "u1", aksi: "cabut" }).diizinkan,
    false
  );
  // Izinkan promosi admin biasa jadi Admin Utama
  assert.equal(
    helpers.validasiAksiPeranAdmin({
      semuaAdmin: admins,
      callerId: "u1",
      targetId: "u2",
      aksi: "ubah_peran",
      peranBaru: "utama",
    }).diizinkan,
    true
  );

  // Jika sudah ada 2 Admin Utama, boleh turunkan/cabut rekan utama selain diri sendiri
  const duaUtama = [
    { id: "u1", email: "utama1@example.com", peran: "utama" },
    { id: "u2", email: "utama2@example.com", peran: "utama" },
  ];
  assert.equal(
    helpers.validasiAksiPeranAdmin({
      semuaAdmin: duaUtama,
      callerId: "u1",
      targetId: "u2",
      aksi: "ubah_peran",
      peranBaru: "admin",
    }).diizinkan,
    true
  );
});

test("navigasi periode struktur memetakan slug URL dan halaman sebelum/sesudah tiap periode", () => {
  const daftar = ["2026/2027", "2025/2026", "2024/2025"];
  assert.equal(helpers.formatSlugPeriode("2025/2026"), "2025-2026");
  assert.equal(helpers.cocokkanPeriodeDariParameter(daftar, "2025-2026"), "2025/2026");
  assert.equal(helpers.cocokkanPeriodeDariParameter(daftar, "2024/2025"), "2024/2025");
  assert.equal(helpers.cocokkanPeriodeDariParameter(daftar, "2020-2021"), null);

  const nav = helpers.navigasiPeriodeStruktur(daftar, "2025/2026");
  assert.equal(nav.halamanKe, 2);
  assert.equal(nav.total, 3);
  assert.equal(nav.sebelumnya, "2026/2027");
  assert.equal(nav.berikutnya, "2024/2025");
});

test("susunTautanBagikanArtikel membangun tautan langsung WhatsApp, Facebook, Instagram, TikTok, dan X tanpa em dash", () => {
  const bagikan = helpers.susunTautanBagikanArtikel({
    judul: "Pelatihan Bahasa Isyarat",
    url: "https://mim1654.github.io/himpalubi/detail.html?id=12",
  });
  assert.ok(bagikan.whatsapp.startsWith("https://api.whatsapp.com/send?text="));
  assert.ok(bagikan.facebook.startsWith("https://www.facebook.com/sharer/sharer.php?u="));
  assert.equal(bagikan.instagram, "https://www.instagram.com/");
  assert.equal(bagikan.tiktok, "https://www.tiktok.com/");
  assert.ok(bagikan.twitter.startsWith("https://twitter.com/intent/tweet?text="));
  assert.equal(bagikan.captionSalin.includes("—"), false);
});

test("buatUrlCallbackOauth dan ekstrakPayloadCallbackOauth menangani PKCE code, implicit hash, dan error secara aman", () => {
  assert.equal(
    helpers.buatUrlCallbackOauth("https://mim1654.github.io/himpalubi/admin/login.html?akses=ditolak#bagian"),
    "https://mim1654.github.io/himpalubi/admin/auth-callback.html"
  );
  assert.equal(
    helpers.buatUrlCallbackOauth("https://ais-dev.run.app/admin/daftar.html"),
    "https://ais-dev.run.app/admin/auth-callback.html"
  );

  const pkce = helpers.ekstrakPayloadCallbackOauth("?code=abc123&state=xyz", "");
  assert.equal(pkce.code, "abc123");
  assert.equal(pkce.error, "");

  const implicit = helpers.ekstrakPayloadCallbackOauth("", "#access_token=tok1&refresh_token=ref1");
  assert.equal(implicit.accessToken, "tok1");
  assert.equal(implicit.refreshToken, "ref1");

  const gagal = helpers.ekstrakPayloadCallbackOauth("?error=access_denied&error_description=Dibatalkan", "");
  assert.equal(gagal.error, "access_denied");
  assert.equal(gagal.errorDescription, "Dibatalkan");
});

test("apakahJalurServerDiblokir memblokir folder/berkas internal dan tetap mengizinkan rute publik", () => {
  const harusDiblokir = [
    "/tests/himpalubi.test.mjs",
    "/anti-slop/audit-001-2026-11-30.md",
    "/AUDIT-HIMPALUBI.md",
    "/package.json",
    "/bun.lock",
    "/metadata.json",
    "/server.js",
    "/tailwind.config.js",
    "/.env.example",
    "/sql/schema_lengkap.sql",
    "/himpalubi/tests/himpalubi.test.mjs",
    "/himpalubi/AUDIT-HIMPALUBI.md",
    "/LANGKAH-PASANG.txt",
    "/_referensi-perubahan.patch",
    "/public/assets/aistudio/image_496e8def.png",
  ];
  for (const jalur of harusDiblokir) {
    assert.equal(helpers.apakahJalurServerDiblokir(jalur), true, `Seharusnya diblokir: ${jalur}`);
  }

  const harusDiizinkan = [
    "/",
    "/index.html",
    "/robots.txt",
    "/sitemap.xml",
    "/peta-artikel.json",
    "/admin/login.html",
    "/admin/auth-callback.html",
    "/himpalubi/admin/login.html",
    "/js/public.js",
    "/css/tailwind.css",
  ];
  for (const jalur of harusDiizinkan) {
    assert.equal(helpers.apakahJalurServerDiblokir(jalur), false, `Seharusnya diizinkan: ${jalur}`);
  }
});

test("ringkasDivisiBeranda mengelompokkan divisi aktif tanpa pimpinan non-mahasiswa dan menghitung sisa divisi", () => {
  const rows = [
    { periode: "2026/2027", divisi: "Pelindung & Penanggung Jawab", jabatan: "Dekan", aktif: true, anggota: { nama: "Prof. Sari" } },
    { periode: "2026/2027", divisi: "BPH", jabatan: "Ketua Umum", aktif: true, anggota: { nama: "Rafi" } },
    { periode: "2026/2027", divisi: "BPH", jabatan: "Sekretaris", aktif: true, anggota: { nama: "Nadia" } },
    { periode: "2026/2027", divisi: "Divisi Advokasi", jabatan: "Koordinator", aktif: true, anggota: { nama: "Bima" } },
    { periode: "2026/2027", divisi: "Divisi Humas", jabatan: "Koordinator", aktif: true, anggota: { nama: "Tania" } },
    { periode: "2026/2027", divisi: "Divisi Kominfo", jabatan: "Koordinator", aktif: true, anggota: { nama: "Dika" } },
    { periode: "2026/2027", divisi: "Divisi Kaderisasi", jabatan: "Koordinator", aktif: true, anggota: { nama: "Laras" } },
    { periode: "2025/2026", divisi: "Divisi Lama", jabatan: "Koordinator", aktif: false, anggota: { nama: "Arif" } },
  ];

  const hasil = helpers.ringkasDivisiBeranda(rows, 4);
  assert.equal(hasil.periode, "2026/2027");
  assert.equal(hasil.totalDivisi, 5);
  assert.equal(hasil.utama.length, 4);
  assert.equal(hasil.utama[0].nama, "BPH");
  assert.equal(hasil.utama[0].jumlah, 2);
  assert.equal(hasil.sisaCount, 1);
  assert.equal(helpers.ringkasDivisiBeranda([], 4).totalDivisi, 0);
});

test("susunBeritaEditorialBeranda memisahkan berita utama dan daftar samping maksimal batas", () => {
  const daftar = [
    { id: 1, judul: "Berita Utama" },
    { id: 2, judul: "Berita Kedua" },
    { id: 3, judul: "Berita Ketiga" },
    { id: 4, judul: "Berita Keempat" },
    { id: 5, judul: "Berita Kelima" },
  ];
  const susunan = helpers.susunBeritaEditorialBeranda(daftar, 4);
  assert.equal(susunan.utama.id, 1);
  assert.equal(susunan.samping.length, 3);
  assert.equal(susunan.samping[2].id, 4);

  const kosong = helpers.susunBeritaEditorialBeranda([]);
  assert.equal(kosong.utama, null);
  assert.deepEqual(kosong.samping, []);
});

test("hitungStatusSidebarAdmin menentukan visibilitas dan label tombol untuk desktop maupun mobile", () => {
  assert.equal(helpers.apakahViewportDesktopAdmin(1024), true);
  assert.equal(helpers.apakahViewportDesktopAdmin(1023), false);

  const desktopTerlihat = helpers.hitungStatusSidebarAdmin({
    lebarLayar: 1280,
    desktopTersembunyi: false,
    mobileTerbuka: false,
  });
  assert.equal(desktopTerlihat.mode, "desktop");
  assert.equal(desktopTerlihat.terlihat, true);
  assert.equal(desktopTerlihat.desktopTersembunyi, false);
  assert.equal(desktopTerlihat.labelTombol, "Sembunyikan menu samping");

  const desktopSembunyi = helpers.hitungStatusSidebarAdmin({
    lebarLayar: 1280,
    desktopTersembunyi: true,
    mobileTerbuka: true,
  });
  assert.equal(desktopSembunyi.terlihat, false);
  assert.equal(desktopSembunyi.desktopTersembunyi, true);
  assert.equal(desktopSembunyi.mobileTerbuka, false);
  assert.equal(desktopSembunyi.labelTombol, "Tampilkan menu samping");

  const mobileTertutup = helpers.hitungStatusSidebarAdmin({
    lebarLayar: 390,
    desktopTersembunyi: true,
    mobileTerbuka: false,
  });
  assert.equal(mobileTertutup.mode, "mobile");
  assert.equal(mobileTertutup.terlihat, false);
  assert.equal(mobileTertutup.desktopTersembunyi, false);

  const mobileTerbuka = helpers.hitungStatusSidebarAdmin({
    lebarLayar: 390,
    desktopTersembunyi: false,
    mobileTerbuka: true,
  });
  assert.equal(mobileTerbuka.terlihat, true);
  assert.equal(mobileTerbuka.mobileTerbuka, true);
});

test("formatTeksDenganTebalHtml hanya menebalkan bagian **teks** dan aman terhadap HTML injection", () => {
  const biasa = helpers.formatTeksDenganTebalHtml("Paragraf biasa diikuti **kata penting** dan **frasa kedua**.", null, "font-bold text-on-surface");
  assert.equal(
    biasa,
    'Paragraf biasa diikuti <strong class="font-bold text-on-surface">kata penting</strong> dan <strong class="font-bold text-on-surface">frasa kedua</strong>.'
  );

  // Penanda tak berpasangan atau spasi kosong saja tidak berubah jadi tag HTML
  assert.equal(helpers.formatTeksDenganTebalHtml("Tanpa **penutup tetap aman"), "Tanpa **penutup tetap aman");
  assert.equal(helpers.formatTeksDenganTebalHtml("Hanya **   ** spasi tetap aman"), "Hanya **   ** spasi tetap aman");

  // XSS harus ter-escape sebelum dikonversi
  const xss = helpers.formatTeksDenganTebalHtml("**<img src=x onerror=alert(1)>**");
  assert.equal(xss, "<strong>&lt;img src=x onerror=alert(1)&gt;</strong>");

  // Pembersih ringkasan menghapus penanda ** yang sah
  assert.equal(
    helpers.bersihkanPenandaTebal("Awal biasa **bagian tebal** akhir **penutup**."),
    "Awal biasa bagian tebal akhir penutup."
  );
});

test("toggleTeksTebalTextarea membungkus, melepas, atau menyisipkan penanda bold di textarea", () => {
  const bungkus = helpers.toggleTeksTebalTextarea("Acara ini gratis untuk mahasiswa.", 10, 16);
  assert.equal(bungkus.value, "Acara ini **gratis** untuk mahasiswa.");
  assert.equal(bungkus.value.slice(bungkus.selectionStart, bungkus.selectionEnd), "gratis");

  const lepasDalam = helpers.toggleTeksTebalTextarea(bungkus.value, bungkus.selectionStart, bungkus.selectionEnd);
  assert.equal(lepasDalam.value, "Acara ini gratis untuk mahasiswa.");

  const lepasLuar = helpers.toggleTeksTebalTextarea("Acara ini **gratis** untuk mahasiswa.", 10, 20);
  assert.equal(lepasLuar.value, "Acara ini gratis untuk mahasiswa.");

  const sisipKosong = helpers.toggleTeksTebalTextarea("Catatan: ", 9, 9);
  assert.equal(sisipKosong.value, "Catatan: **teks tebal**");
  assert.equal(sisipKosong.value.slice(sisipKosong.selectionStart, sisipKosong.selectionEnd), "teks tebal");
});

test("normalisasiPengaturanPendaftaran memakai default aman saat kolom kosong dan menghormati status tutup", () => {
  const def = helpers.normalisasiPengaturanPendaftaran(null);
  assert.equal(def.dibuka, true);
  assert.equal(def.judul, "Pendaftaran Anggota Baru HIMPALUBI");
  assert.equal(def.tombol, "Kirim Pendaftaran");

  const custom = helpers.normalisasiPengaturanPendaftaran({
    pendaftaran_dibuka: false,
    pendaftaran_judul: "Open Recruitment Anggota 2026",
    pendaftaran_info: "Wajib **mahasiswa aktif PLB**.",
    pendaftaran_pesan_tutup: "Gelombang 1 sudah selesai.",
    pendaftaran_tombol: "Ajukan Sekarang",
  });
  assert.equal(custom.dibuka, false);
  assert.equal(custom.judul, "Open Recruitment Anggota 2026");
  assert.equal(custom.info, "Wajib **mahasiswa aktif PLB**.");
  assert.equal(custom.pesanTutup, "Gelombang 1 sudah selesai.");
  assert.equal(custom.tombol, "Ajukan Sekarang");

  for (const nilaiTutup of ["false", "FALSE", "0", 0, "tutup", "ditutup"]) {
    const parsed = helpers.normalisasiPengaturanPendaftaran({ pendaftaran_dibuka: nilaiTutup });
    assert.equal(parsed.dibuka, false, `Nilai ${String(nilaiTutup)} harus terbaca tertutup`);
  }
});

test("tentukanTampilanPendaftaran menyembunyikan formulir saat ditutup atau gagal memuat dan hanya menampilkan saat terbuka", () => {
  const saatTutup = helpers.tentukanTampilanPendaftaran({
    pendaftaran_dibuka: false,
    pendaftaran_info: "Info yang tidak boleh muncul saat tutup",
    pendaftaran_pesan_tutup: "Pendaftaran gelombang 1 telah ditutup.",
  });
  assert.equal(saatTutup.mode, "tutup");
  assert.equal(saatTutup.tampilForm, false);
  assert.equal(saatTutup.tampilTutup, true);
  assert.equal(saatTutup.tampilInfo, false);

  const saatTutupString = helpers.tentukanTampilanPendaftaran({ pendaftaran_dibuka: "false" });
  assert.equal(saatTutupString.mode, "tutup");
  assert.equal(saatTutupString.tampilForm, false);
  assert.equal(saatTutupString.tampilTutup, true);

  const saatError = helpers.tentukanTampilanPendaftaran(null, true);
  assert.equal(saatError.mode, "error");
  assert.equal(saatError.tampilForm, false);
  assert.equal(saatError.tampilTutup, false);

  const saatBuka = helpers.tentukanTampilanPendaftaran({
    pendaftaran_dibuka: true,
    pendaftaran_info: "Terbuka untuk mahasiswa aktif PLB.",
  });
  assert.equal(saatBuka.mode, "buka");
  assert.equal(saatBuka.tampilForm, true);
  assert.equal(saatBuka.tampilTutup, false);
  assert.equal(saatBuka.tampilInfo, true);
});

test("helper editor tebal visual menyusun token, menormalisasi spasi, mengonversi HTML, dan meringkas aman", () => {
  // Menggabungkan token tebal berdekatan & memindahkan spasi tepi keluar penanda **
  const baris = helpers.susunBarisTebalDariToken([
    { text: "Halo ", bold: false },
    { text: "HIMPA", bold: true },
    { text: "LUBI ", bold: true },
    { text: "biasa ", bold: false },
    { text: "   ", bold: true },
    { text: "UNIPAR", bold: true },
  ]);
  assert.equal(baris, "Halo **HIMPALUBI** biasa    **UNIPAR**");

  // Normalisasi CRLF, nbsp, dan batas baris
  assert.equal(
    helpers.normalisasiPenandaTebal("Baris **satu **\r\n\r\n\r\n**dua**\u00A0akhir  \n"),
    "Baris **satu**\n\n**dua** akhir"
  );

  // Konversi teks ke HTML editor dengan escape XSS
  assert.equal(
    helpers.teksKeHtmlEditorTebal("Awal **<script>x</script>**\n\nParagraf kedua"),
    "<p>Awal <strong>&lt;script&gt;x&lt;/script&gt;</strong></p><p>Paragraf kedua</p>"
  );
  assert.equal(helpers.teksKeHtmlEditorTebal("   \n  "), "");

  // Tanda bintang tunggal di dalam teks tebal tetap terbaca
  assert.equal(
    helpers.formatTeksDenganTebalHtml("Rumus **2 * 3 = 6** benar."),
    "Rumus <strong>2 * 3 = 6</strong> benar."
  );

  // Ringkasan menjaga tag <strong> tetap tertutup saat terpotong di tengah frasa tebal
  const ringkas = helpers.ringkasTeksDenganTebalHtml(
    "Acara **Pendidikan Inklusif Nasional** berlangsung meriah di Jember.",
    26,
    null,
    "font-bold"
  );
  assert.equal(ringkas, 'Acara <strong class="font-bold">Pendidikan Inklusif</strong>...');
  assert.ok(!ringkas.includes("**"));

  // Ringkasan aman terhadap HTML injection
  const ringkasXss = helpers.ringkasTeksDenganTebalHtml("**<b>halo</b>** dunia", 50);
  assert.equal(ringkasXss, "<strong>&lt;b&gt;halo&lt;/b&gt;</strong> dunia");
});

test("penanda tebal ganda dan karakter nol-lebar tidak menghilangkan format tebal", () => {
  const kalimat = "**Pada hari ini Kamis,10 Desember 2026**, telah dilaksanakan kegiatan.";
  assert.equal(
    helpers.formatTeksDenganTebalHtml(kalimat),
    "<strong>Pada hari ini Kamis,10 Desember 2026</strong>, telah dilaksanakan kegiatan."
  );
  assert.equal(
    helpers.normalisasiPenandaTebal("****Pada hari ini Kamis,10 Desember 2026****"),
    "**Pada hari ini Kamis,10 Desember 2026**"
  );
  assert.equal(
    helpers.normalisasiPenandaTebal("**HIMPA****LUBI**"),
    "**HIMPALUBI**"
  );
  assert.equal(
    helpers.normalisasiPenandaTebal("**Resmi**\u200B dibuka"),
    "**Resmi** dibuka"
  );
  assert.equal(
    helpers.susunBarisTebalDariToken([
      { text: "**Pada hari ini Kamis,10 Desember 2026**", bold: true },
      { text: "\u200B, telah dilaksanakan", bold: false },
    ]),
    "**Pada hari ini Kamis,10 Desember 2026**, telah dilaksanakan"
  );
  assert.equal(
    helpers.susunBarisTebalDariToken([{ text: "**2 * 3 = 6**", bold: true }]),
    "**2 * 3 = 6**"
  );
});

test("apakahJalurServerDiblokir menolak null byte, traversal ganda, garis miring akhir, dan ekstensi internal", () => {
  const harusDiblokir = [
    "/index.html\0.png",
    "/index.html%00.png",
    "/%252e%252e/package.json",
    "/%252fetc/passwd",
    "/%255cserver.js",
    "/../server.js",
    "/himpalubi/../package.json",
    "/server.js/",
    "/package.json//",
    "/%E0%A4%A",
    "/scripts/bangun-halaman.mjs",
    "/supabase/functions/reset-password/index.ts",
    "/.env.example",
    "/walkthrough.md",
    "/backup.bak",
    "/debug.log",
    "/deploy.sh",
    "/config.yaml",
    "/himpalubi/sql/migrasi_tahap27_keamanan_pendaftaran.sql",
  ];
  for (const jalur of harusDiblokir) {
    assert.equal(helpers.apakahJalurServerDiblokir(jalur), true, `Seharusnya diblokir: ${jalur}`);
  }

  const harusDiizinkan = [
    "/",
    "/index.html",
    "/berita.html",
    "/himpalubi/pendaftaran.html",
    "/admin/login.html",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
    "/css/style.css",
    "/js/public.js",
  ];
  for (const jalur of harusDiizinkan) {
    assert.equal(helpers.apakahJalurServerDiblokir(jalur), false, `Seharusnya diizinkan: ${jalur}`);
  }
});

test("amankanSelExcel menetralkan rumus termasuk yang diawali spasi, tab, atau baris baru", () => {
  const berbahaya = [
    "=CMD('calc')",
    "+1+1",
    "-2+3",
    "@SUM(A1:A2)",
    "|calc",
    " =HYPERLINK(\"https://contoh.id\")",
    "\t=1+1",
    "\r\n+1",
    "  -SUM(1)",
  ];
  for (const sel of berbahaya) {
    assert.equal(helpers.amankanSelExcel(sel), "'" + sel, `Gagal menetralkan: ${JSON.stringify(sel)}`);
  }
  assert.equal(helpers.amankanSelExcel("Budi Santoso"), "Budi Santoso");
  assert.equal(helpers.amankanSelExcel("08123456789"), "08123456789");
  assert.equal(helpers.amankanSelExcel(42), 42);
  assert.equal(helpers.amankanSelExcel(null), null);
});

test("idAtributAman hanya menerima karakter ID yang aman", () => {
  assert.equal(
    helpers.idAtributAman("87bb15bf-7c66-421c-90b2-08e447f9b8f6"),
    "87bb15bf-7c66-421c-90b2-08e447f9b8f6"
  );
  assert.equal(helpers.idAtributAman("item_123"), "item_123");
  assert.equal(helpers.idAtributAman("1');alert(1)//"), "");
  assert.equal(helpers.idAtributAman('abc" onclick="alert(1)'), "");
  assert.equal(helpers.idAtributAman(""), "");
  assert.equal(helpers.idAtributAman(null), "");
  assert.equal(helpers.idAtributAman("a".repeat(129)), "");
});

test("urlOauthSupabaseAman hanya menerima origin HTTPS Supabase atau Google tanpa kredensial", () => {
  const sb = "https://jqdobmeghtqhljfeorfm.supabase.co";
  assert.equal(
    helpers.urlOauthSupabaseAman(`${sb}/auth/v1/authorize?provider=google`, sb),
    `${sb}/auth/v1/authorize?provider=google`
  );
  assert.equal(
    helpers.urlOauthSupabaseAman("https://accounts.google.com/o/oauth2/v2/auth", sb),
    "https://accounts.google.com/o/oauth2/v2/auth"
  );
  assert.equal(helpers.urlOauthSupabaseAman("https://jqdobmeghtqhljfeorfm.supabase.co.evil.com/auth", sb), "");
  assert.equal(helpers.urlOauthSupabaseAman("https://evil.example/phish", sb), "");
  assert.equal(helpers.urlOauthSupabaseAman("http://jqdobmeghtqhljfeorfm.supabase.co/auth", sb), "");
  assert.equal(helpers.urlOauthSupabaseAman("https://user:pass@jqdobmeghtqhljfeorfm.supabase.co/auth", sb), "");
  assert.equal(helpers.urlOauthSupabaseAman("javascript:alert(1)", sb), "");
});

test("hrefInternalAtauHttpAman menolak skema berbahaya, protocol-relative, dan kredensial", () => {
  assert.equal(helpers.hrefInternalAtauHttpAman("berita.html"), "berita.html");
  assert.equal(helpers.hrefInternalAtauHttpAman("/himpalubi/kontak.html"), "/himpalubi/kontak.html");
  assert.equal(helpers.hrefInternalAtauHttpAman("https://himpalubi.org/info"), "https://himpalubi.org/info");
  assert.equal(helpers.hrefInternalAtauHttpAman("javascript:alert(1)"), "");
  assert.equal(helpers.hrefInternalAtauHttpAman("data:text/html,<script>"), "");
  assert.equal(helpers.hrefInternalAtauHttpAman("//evil.example"), "");
  assert.equal(helpers.hrefInternalAtauHttpAman("\\\\evil\\share"), "");
  assert.equal(helpers.hrefInternalAtauHttpAman("https://u:p@example.com"), "");
});

test("bundle xlsx self-hosted adalah SheetJS 0.20.3 dan membaca xlsx/csv tanpa formula atau HTML mentah", () => {
  const akar = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const kode = readFileSync(resolve(akar, "js/vendor/xlsx.full.min.js"), "utf8");
  const ctx = vm.createContext({ console });
  ctx.self = ctx;
  ctx.window = ctx;
  vm.runInContext(kode, ctx);
  assert.equal(ctx.XLSX.version, "0.20.3");

  const VmU8 = vm.runInContext("Uint8Array", ctx);
  const wbBuat = ctx.XLSX.utils.book_new();
  const wsBuat = ctx.XLSX.utils.aoa_to_sheet([
    ["Nama", "NIM", "Nilai"],
    ["Budi", "231F10014", { t: "n", v: 2, f: "1+1" }],
  ]);
  ctx.XLSX.utils.book_append_sheet(wbBuat, wsBuat, "Data");
  const buf = ctx.XLSX.write(wbBuat, { type: "array", bookType: "xlsx" });

  const wbBaca = ctx.XLSX.read(buf, { cellFormula: false, cellHTML: false, sheetStubs: false });
  assert.equal(wbBaca.Sheets.Data.C2.f, undefined);
  assert.equal(wbBaca.Sheets.Data.C2.h, undefined);
  assert.equal(wbBaca.Sheets.Data.A2.v, "Budi");

  const csvBytes = new VmU8(Buffer.from("Nama,NIM\nSiti,241F10002\n", "utf8"));
  const wbCsv = ctx.XLSX.read(csvBytes.buffer, { cellFormula: false, cellHTML: false, sheetStubs: false });
  const barisCsv = ctx.XLSX.utils.sheet_to_json(wbCsv.Sheets[wbCsv.SheetNames[0]], { header: 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(barisCsv)), [["Nama", "NIM"], ["Siti", "241F10002"]]);

  const dash = readFileSync(resolve(akar, "admin/dashboard.html"), "utf8");
  assert.ok(dash.includes("../js/vendor/xlsx.full.min.js"));
  assert.ok(!dash.includes("cdn.jsdelivr.net/npm/xlsx@"));
});

test("templates/artikel.html memakai Tailwind terkompilasi, SRI Supabase, dan himpalubi-helpers", () => {
  const akar = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const tpl = readFileSync(resolve(akar, "templates/artikel.html"), "utf8");
  assert.ok(!tpl.includes("cdn.tailwindcss.com"));
  assert.ok(tpl.includes('href="css/tailwind.css?v=1.0"'));
  assert.ok(tpl.includes('href="css/style.css?v=7.9"'));
  assert.ok(tpl.includes("js/himpalubi-helpers.js"));
  assert.match(tpl, /supabase-js@2\.117\.3\/dist\/umd\/supabase\.js"[^>]*integrity="sha384-/);
});





