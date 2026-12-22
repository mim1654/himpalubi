import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "..");
const ExportUtil = require(path.join(ROOT, "js/admin-export.js"));
const Rekrutmen = require(path.join(ROOT, "js/admin-rekrutmen.js"));

test("netralisasiFormula dan escapeCsvCell melindungi CSV/Excel dari formula injection dan format RFC-4180", () => {
  assert.equal(ExportUtil.netralisasiFormula("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(ExportUtil.netralisasiFormula("+6281234"), "'+6281234");
  assert.equal(ExportUtil.netralisasiFormula("-100"), "'-100");
  assert.equal(ExportUtil.netralisasiFormula("@cmd"), "'@cmd");
  assert.equal(ExportUtil.netralisasiFormula("  =1+1"), "'  =1+1");
  assert.equal(ExportUtil.netralisasiFormula("Rina Safitri"), "Rina Safitri");

  const csv = ExportUtil.buatCsvString(
    ["Nama", "Catatan"],
    [{ Nama: 'Budi "Ketua", S.Kom', Catatan: "=HYPERLINK(\"http://evil\")" }]
  );
  assert.ok(csv.startsWith("\uFEFF"), "CSV wajib memiliki UTF-8 BOM untuk Excel");
  assert.ok(csv.includes("\r\n"), "CSV menggunakan pemisah baris CRLF");
  assert.ok(csv.includes('"Budi ""Ketua"", S.Kom"'));
  assert.ok(csv.includes("\"'=HYPERLINK(") || csv.includes("'=HYPERLINK("));
});

test("sanitasiPathZip menghapus path traversal dan karakter berbahaya", () => {
  assert.equal(ExportUtil.sanitasiPathZip("../../etc/passwd.txt"), "etc/passwd.txt");
  assert.equal(ExportUtil.sanitasiPathZip("oprec/Bidang: Humas/foto?.png"), "oprec/Bidang-Humas/foto.png");
  assert.equal(ExportUtil.sanitasiNamaFile("A/B:C*D?"), "A-B-C-D");
});

test("buatPdfBytes menghasilkan dokumen PDF 1.4 valid multi-halaman dengan xref dan EOF", () => {
  const rows = Array.from({ length: 45 }, (_, idx) => ({
    No: idx + 1,
    Nama: `Mahasiswa ${idx + 1}`,
    NIM: `231000${String(idx + 1).padStart(3, "0")}`,
    Status: idx % 2 === 0 ? "Diterima" : "Menunggu",
    Catatan: "Memenuhi seluruh berkas administrasi pendaftaran.",
  }));
  const bytes = ExportUtil.buatPdfBytes({
    judul: "Laporan Pendaftaran Uji",
    subjudul: "HIMPALUBI UNIPAR",
    meta: ["Total: 45"],
    kolom: ["No", "Nama", "NIM", "Status", "Catatan"],
    baris: rows,
  });
  const text = Buffer.from(bytes).toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4\n"));
  assert.ok(text.includes("xref\n"));
  assert.ok(text.includes("startxref\n"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
  assert.ok(text.includes("Halaman 1 dari "), "PDF multi-halaman wajib memiliki nomor halaman");
  assert.ok(text.includes("Halaman 2 dari "), "45 baris harus terbagi lebih dari 1 halaman");
});

test("buatZipBytes menghasilkan arsip ZIP STORE valid dengan CRC-32 dan duplikasi nama aman", () => {
  const zip = ExportUtil.buatZipBytes([
    { name: "anggota-baru/2025/budi.txt", data: "Berkas pertama" },
    { name: "../anggota-baru/2025/budi.txt", data: "Berkas kedua" },
  ]);
  const buf = Buffer.from(zip);
  // Local file header signature PK\x03\x04
  assert.equal(buf.readUInt32LE(0), 0x04034b50);
  // End of central directory signature PK\x05\x06 di 22 byte terakhir
  assert.equal(buf.readUInt32LE(buf.length - 22), 0x06054b50);
  // Jumlah total entry = 2
  assert.equal(buf.readUInt16LE(buf.length - 12), 2);
  // Tidak boleh ada path traversal ../ di dalam header ZIP
  assert.equal(buf.toString("utf8").includes("../"), false);
  // Duplikat otomatis di-rename menjadi budi-2.txt
  assert.ok(buf.toString("utf8").includes("anggota-baru/2025/budi-2.txt"));
});

test("filter ketiga jenis pendaftaran bekerja mandiri tanpa mencampur kategori", () => {
  const anggota = [
    { id: "a1", nama: "Siti Aminah", nim: "2301", angkatan: "2024", status: "Menunggu", verifikasi_admin: "Lengkap" },
    { id: "a2", nama: "Bagas Pratama", nim: "2302", angkatan: "2023", status: "Diterima", verifikasi_admin: "Belum Diverifikasi" },
  ];
  const oprec = [
    { id: "o1", kode_referensi: "OPR-01", nama: "Dina Larasati", bidang_utama: "PSDM", bidang_cadangan: "Kominfo", periode: "2026/2027", status: "Wawancara" },
    { id: "o2", kode_referensi: "OPR-02", nama: "Raka Wijaya", bidang_utama: "Humas", periode: "2025/2026", status: "Diterima" },
  ];
  const panitia = [
    { id: "k1", kode_referensi: "PAN-01", kegiatan: "Seminar Nasional", divisi_utama: "Acara", periode: "2026", status: "Menunggu" },
    { id: "k2", kode_referensi: "PAN-02", kegiatan: "Bakti Sosial", divisi_utama: "Logistik", periode: "2026", status: "Diterima" },
    { id: "k3", kode_referensi: "PAN-03", kegiatan: "Seminar Nasional", divisi_utama: "Humas", periode: "2026", status: "Ditolak" },
  ];

  assert.equal(Rekrutmen.filterPendaftarAnggota(anggota, { verifikasi: "Lengkap" }).length, 1);
  assert.equal(Rekrutmen.filterPendaftarAnggota(anggota, { angkatan: "2023", status: "Diterima" }).length, 1);

  assert.equal(Rekrutmen.filterPendaftarOprec(oprec, { bidang: "Kominfo" }).length, 1);
  assert.equal(Rekrutmen.filterPendaftarOprec(oprec, { periode: "2026/2027", status: "Wawancara" }).length, 1);

  assert.equal(Rekrutmen.filterPendaftarKepanitiaan(panitia, { kegiatan: "Seminar Nasional" }).length, 2);
  assert.equal(Rekrutmen.filterPendaftarKepanitiaan(panitia, { kegiatan: "Bakti Sosial", divisi: "Logistik" }).length, 1);

  const grup = Rekrutmen.kelompokkanKepanitiaanPerKegiatan(panitia);
  assert.equal(grup.length, 2);
  assert.equal(grup[0].kegiatan, "Seminar Nasional");
  assert.equal(grup[0].total, 2);
  assert.equal(grup[0].menunggu, 1);
  assert.equal(grup[0].ditolak, 1);

  const ringkasan = Rekrutmen.hitungRingkasanPendaftaranGabungan({ anggota, oprec, kepanitiaan: panitia });
  assert.deepEqual(ringkasan, {
    totalAnggotaBaru: 2,
    totalOprec: 2,
    totalKepanitiaan: 3,
    menungguAnggotaBaru: 1,
    menungguOprec: 1,
    menungguKepanitiaan: 1,
    totalMenunggu: 3,
    totalDiterima: 3,
    totalDitolak: 1,
    totalKeseluruhan: 7,
  });
});

test("susunRiwayatStatus dan mapper ekspor per kategori mempertahankan kolom mandiri", () => {
  const r = Rekrutmen.susunRiwayatStatus([], {
    dari: "Menunggu",
    ke: "Lolos Administrasi",
    oleh: "admin@himpalubi.org",
    catatan: "CV lengkap",
    waktu: "2026-12-20T10:00:00.000Z",
  });
  assert.equal(r.length, 1);
  assert.equal(r[0].ke, "Lolos Administrasi");

  const exA = Rekrutmen.susunBarisEksporAnggota([{ id: "1", nama: "A", foto_path: "a.jpg", status: "Menunggu" }]);
  assert.equal(exA[0]["Pas Foto"], "Ada");
  assert.ok(!("Bidang Utama" in exA[0]));

  const exO = Rekrutmen.susunBarisEksporOprec([{ id: "2", nama: "O", bidang_utama: "PSDM", tahapan_seleksi: "Wawancara", nilai_seleksi: 88.5, jawaban_tambahan: { "Link CV": "https://example.com" } }]);
  assert.equal(exO[0]["Bidang Utama"], "PSDM");
  assert.equal(exO[0]["Nilai Seleksi"], "88.5");
  assert.equal(exO[0]["Link CV"], "https://example.com");
  assert.ok(!("Kegiatan" in exO[0]));

  const exK = Rekrutmen.susunBarisEksporKepanitiaan([{ id: "3", nama: "K", kegiatan: "Festival Biologi", divisi_utama: "Sie Acara", jawaban_tambahan: { Shift: "Pagi" } }]);
  assert.equal(exK[0]["Kegiatan"], "Festival Biologi");
  assert.equal(exK[0]["Sie Utama"], "Sie Acara");
  assert.equal(exK[0]["Shift"], "Pagi");
  assert.ok(!("Nilai Seleksi" in exK[0]));

  const colsK = Rekrutmen.ekstrakKolomDinamis([{ jawaban_tambahan: { Shift: "Pagi" } }], Rekrutmen.KOLOM_PANITIA_EKSPOR);
  assert.ok(colsK.includes("Sie Utama"));
  assert.ok(colsK.includes("Shift"));
});

test("migrasi SQL tahap 30 non-destruktif, menjaga RLS admin, audit log, dan bucket privat", () => {
  const sql = fs.readFileSync(path.join(ROOT, "sql/migrasi_tahap30_pemisahan_pendaftaran_admin.sql"), "utf8");
  assert.doesNotMatch(sql, /drop\s+table/i);
  assert.doesNotMatch(sql, /truncate\s+/i);
  assert.match(sql, /alter table public\.pendaftaran\s+add column if not exists periode/i);
  assert.match(sql, /alter table public\.oprec_pengurus\s+add column if not exists periode/i);
  assert.match(sql, /alter table public\.pendaftaran_kepanitiaan\s+add column if not exists periode/i);
  assert.match(sql, /create table if not exists public\.pendaftaran_audit_log/i);
  assert.match(sql, /using \(public\.is_admin\(\)\)/i);
  assert.match(sql, /'dokumen_rekrutmen'/);
  assert.match(sql, /public\s*=\s*false/i);
});

test("urutkanPendaftar, hitungStatSyncSheets, apakahStatusFinalPublik, dan kolom ekspor tahap 32 bekerja akurat", () => {
  const sample = [
    { id: "1", created_at: "2026-12-01T08:00:00Z", sheets_sync_status: "synced", status: "Diterima" },
    { id: "2", created_at: "2026-12-05T08:00:00Z", sheets_sync_status: "failed", status: "Cadangan" },
    { id: "3", created_at: "2026-12-03T08:00:00Z", sheets_sync_status: "pending", status: "Menunggu" },
  ];
  assert.deepEqual(Rekrutmen.urutkanPendaftar(sample, "terbaru").map((r) => r.id), ["2", "3", "1"]);
  assert.deepEqual(Rekrutmen.urutkanPendaftar(sample, "terlama").map((r) => r.id), ["1", "3", "2"]);
  assert.deepEqual(Rekrutmen.hitungStatSyncSheets(sample), { ok: 1, wait: 1, fail: 1, total: 3 });

  assert.equal(Rekrutmen.apakahStatusFinalPublik("Diterima"), true);
  assert.equal(Rekrutmen.apakahStatusFinalPublik("Cadangan"), true);
  assert.equal(Rekrutmen.apakahStatusFinalPublik("Tidak Diterima"), true);
  assert.equal(Rekrutmen.apakahStatusFinalPublik("Belum Diseleksi"), false);

  const exO = Rekrutmen.susunBarisEksporOprec([{
    id: "o1",
    bidang_utama: "IT",
    penempatan_akhir: "Public Relation",
    jabatan_penempatan: "Anggota",
    publikasi_status: "terbit",
    sheets_sync_status: "synced",
    alasan_memilih: "Minat komunikasi",
  }]);
  assert.equal(exO[0]["Penempatan Akhir"], "Public Relation");
  assert.equal(exO[0]["Status Publikasi"], "Terbit");
  assert.equal(exO[0]["Status Sync Sheets"], "synced");
  assert.equal(exO[0]["Alasan Memilih"], "Minat komunikasi");

  const exK = Rekrutmen.susunBarisEksporKepanitiaan([{
    id: "k1",
    divisi_utama: "Sie Acara",
    penempatan_akhir: "Sie Humas",
    publikasi_status: "draft",
    sheets_sync_status: "failed",
  }]);
  assert.equal(exK[0]["Penempatan Akhir (Sie)"], "Sie Humas");
  assert.equal(exK[0]["Status Publikasi"], "Draft");
  assert.equal(exK[0]["Status Sync Sheets"], "failed");
});

