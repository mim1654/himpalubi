// =========================================================
// HIMPALUBI: Modul Terpisah Manajemen Pendaftaran Admin
// 1. Manajemen Anggota Baru (`pendaftaran`)
// 2. Manajemen OPREC Pengurus (`oprec_pengurus`)
// 3. Manajemen Pendaftaran Kepanitiaan (`pendaftaran_kepanitiaan`)
//
// Setiap jenis memiliki tabel, filter, detail, riwayat status,
// audit log, dan ekspor mandiri (Excel, CSV, PDF, Dokumen ZIP).
// =========================================================

(function (global) {
  "use strict";

  const KOLOM_ANGGOTA_EKSPOR = [
    "No", "ID Pendaftar", "Nama", "NIM", "Program Studi", "Angkatan", "Periode",
    "No. WhatsApp", "Email", "Tempat Lahir", "Tanggal Lahir", "Alasan Bergabung",
    "Status", "Verifikasi Admin", "Catatan Admin", "Pas Foto", "Waktu Daftar (WIB)",
  ];

  const KOLOM_OPREC_EKSPOR = [
    "No", "Kode Referensi", "Nama", "NIM", "Program Studi", "Angkatan", "Periode",
    "No. WhatsApp", "Email", "Bidang Utama", "Bidang Cadangan", "Alasan Memilih",
    "Motivasi", "Kompetensi", "Pengalaman", "Rencana Kontribusi", "Portofolio",
    "Tahapan Seleksi", "Status Administrasi", "Status Wawancara", "Nilai Seleksi",
    "Status Seleksi", "Penempatan Akhir", "Jabatan Penempatan", "Status Publikasi",
    "Catatan Tim Seleksi", "Catatan Internal", "Status Sync Sheets",
    "Waktu Daftar (WIB)", "Waktu Pembaruan (WIB)",
  ];

  const KOLOM_PANITIA_EKSPOR = [
    "No", "Kode Referensi", "Kegiatan", "Periode", "Nama", "NIM", "Program Studi",
    "Angkatan", "No. WhatsApp", "Email", "Sie Utama", "Sie Cadangan", "Alasan Memilih",
    "Pengalaman", "Ketersediaan", "Catatan Aksesibilitas", "Motivasi",
    "Status Penerimaan", "Penempatan Akhir (Sie)", "Jabatan Penempatan", "Status Publikasi",
    "Catatan Koordinator", "Catatan Internal", "Status Sync Sheets",
    "Waktu Daftar (WIB)", "Waktu Pembaruan (WIB)",
  ];

  const STATUS_OPREC_LIST = [
    "Belum Diseleksi",
    "Menunggu",
    "Lolos Administrasi",
    "Wawancara",
    "Diterima",
    "Cadangan",
    "Tidak Diterima",
    "Ditolak",
  ];

  const STATUS_VERIFIKASI_ANGGOTA = [
    "Belum Diverifikasi",
    "Lengkap",
    "Perlu Perbaikan",
    "Tidak Memenuhi Syarat",
  ];

  const STATUS_PANITIA_LIST = [
    "Belum Diseleksi",
    "Menunggu",
    "Dipertimbangkan",
    "Diterima",
    "Cadangan",
    "Tidak Diterima",
    "Ditolak",
  ];

  const TAHAPAN_OPREC_LIST = [
    "Administrasi",
    "Wawancara",
    "Penilaian Akhir",
    "Selesai",
  ];

  const STATUS_WAWANCARA_LIST = [
    "Belum Dijadwalkan",
    "Terjadwal",
    "Selesai Hadir",
    "Tidak Hadir",
  ];

  // ================= FUNGSI MURNI (DAPAT DIUJI DI NODE) =================

  function teksKecil(v) {
    return String(v === null || v === undefined ? "" : v).trim().toLowerCase();
  }

  function periodeBaris(row) {
    const p = String(row?.periode || "").trim();
    if (p) return p;
    const ang = String(row?.angkatan || "").trim();
    if (ang) return ang;
    const tgl = String(row?.created_at || "").slice(0, 4);
    return tgl || "Tanpa Periode";
  }

  function cocokKata(row, kata, fields) {
    const q = teksKecil(kata);
    if (!q) return true;
    return fields.some((f) => teksKecil(row?.[f]).includes(q));
  }

  function ekstrakNilaiUnik(rows, getter) {
    const set = new Set();
    for (const r of rows || []) {
      const val = String(getter(r) || "").trim();
      if (val) set.add(val);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  }

  function filterPendaftarAnggota(rows, { status = "semua", verifikasi = "semua", angkatan = "semua", kata = "" } = {}) {
    const st = teksKecil(status);
    const vf = teksKecil(verifikasi);
    const ang = String(angkatan || "").trim().replace(/^angkatan\s+/i, "").trim();
    const semuaAng = !ang || /^semua(?:\s+angkatan)?$/i.test(ang);

    return (Array.isArray(rows) ? rows : []).filter((r) => {
      if (st && st !== "semua" && teksKecil(r?.status || "Menunggu") !== st) return false;
      if (vf && vf !== "semua" && teksKecil(r?.verifikasi_admin || "Belum Diverifikasi") !== vf) return false;
      if (!semuaAng) {
        const nilaiAng = String(r?.angkatan || "").trim() || "Tanpa angkatan";
        if (teksKecil(nilaiAng) !== teksKecil(ang) && teksKecil(periodeBaris(r)) !== teksKecil(ang)) return false;
      }
      return cocokKata(r, kata, ["nama", "nim", "program_studi", "email", "no_wa", "angkatan", "periode", "status"]);
    });
  }

  function filterPendaftarOprec(rows, { bidang = "semua", periode = "semua", status = "semua", kata = "" } = {}) {
    const bd = teksKecil(bidang);
    const pr = teksKecil(periode);
    const st = teksKecil(status);

    return (Array.isArray(rows) ? rows : []).filter((r) => {
      if (bd && bd !== "semua") {
        const utama = teksKecil(r?.bidang_utama);
        const cad = teksKecil(r?.bidang_cadangan);
        if (utama !== bd && cad !== bd) return false;
      }
      if (pr && pr !== "semua" && teksKecil(periodeBaris(r)) !== pr) return false;
      if (st && st !== "semua" && teksKecil(r?.status || "Menunggu") !== st) return false;
      return cocokKata(r, kata, ["kode_referensi", "nama", "nim", "program_studi", "bidang_utama", "bidang_cadangan", "email", "no_wa", "status"]);
    });
  }

  function filterPendaftarKepanitiaan(rows, { kegiatan = "semua", divisi = "semua", periode = "semua", status = "semua", kata = "" } = {}) {
    const kg = teksKecil(kegiatan);
    const dv = teksKecil(divisi);
    const pr = teksKecil(periode);
    const st = teksKecil(status);

    return (Array.isArray(rows) ? rows : []).filter((r) => {
      if (kg && kg !== "semua" && teksKecil(r?.kegiatan) !== kg) return false;
      if (dv && dv !== "semua") {
        const utama = teksKecil(r?.divisi_utama);
        const cad = teksKecil(r?.divisi_cadangan);
        if (utama !== dv && cad !== dv) return false;
      }
      if (pr && pr !== "semua" && teksKecil(periodeBaris(r)) !== pr) return false;
      if (st && st !== "semua" && teksKecil(r?.status || "Menunggu") !== st) return false;
      return cocokKata(r, kata, ["kode_referensi", "kegiatan", "nama", "nim", "program_studi", "divisi_utama", "divisi_cadangan", "email", "no_wa", "status"]);
    });
  }

  function urutkanPendaftar(rows, mode = "terbaru") {
    const arr = Array.isArray(rows) ? rows.slice() : [];
    const asc = teksKecil(mode) === "terlama";
    return arr.sort((a, b) => {
      const ta = Date.parse(a?.created_at || "") || 0;
      const tb = Date.parse(b?.created_at || "") || 0;
      return asc ? ta - tb : tb - ta;
    });
  }

  function hitungStatSyncSheets(rows) {
    let ok = 0;
    let wait = 0;
    let fail = 0;
    for (const r of Array.isArray(rows) ? rows : []) {
      const st = teksKecil(r?.sheets_sync_status);
      if (st === "synced" || st === "tersinkron" || st === "ok") ok += 1;
      else if (st === "failed" || st === "gagal" || st === "error") fail += 1;
      else wait += 1;
    }
    return { ok, wait, fail, total: ok + wait + fail };
  }

  function apakahStatusFinalPublik(status) {
    const st = teksKecil(status);
    return ["diterima", "cadangan", "tidak diterima", "ditolak"].includes(st);
  }

  function kelompokkanKepanitiaanPerKegiatan(rows) {
    const peta = new Map();
    for (const r of Array.isArray(rows) ? rows : []) {
      const nama = String(r?.kegiatan || "Tanpa Kegiatan").trim() || "Tanpa Kegiatan";
      if (!peta.has(nama)) {
        peta.set(nama, { kegiatan: nama, total: 0, menunggu: 0, diterima: 0, ditolak: 0, items: [] });
      }
      const g = peta.get(nama);
      g.total += 1;
      const st = teksKecil(r?.status);
      if (st === "diterima") g.diterima += 1;
      else if (st === "ditolak" || st === "tidak diterima") g.ditolak += 1;
      else g.menunggu += 1;
      g.items.push(r);
    }
    return Array.from(peta.values()).sort((a, b) => b.total - a.total || a.kegiatan.localeCompare(b.kegiatan, "id"));
  }

  function susunRiwayatStatus(riwayatLama, { dari, ke, oleh, catatan, waktu }) {
    const arr = Array.isArray(riwayatLama) ? [...riwayatLama] : [];
    arr.push({
      dari: String(dari || "-"),
      ke: String(ke || "-"),
      oleh: String(oleh || "Administrator"),
      catatan: String(catatan || "").trim(),
      waktu: waktu || new Date().toISOString(),
    });
    return arr;
  }

  function hitungRingkasanPendaftaranGabungan({ anggota = [], oprec = [], kepanitiaan = [] } = {}) {
    const hitungStatus = (list) => {
      let menunggu = 0;
      let diterima = 0;
      let ditolak = 0;
      for (const r of Array.isArray(list) ? list : []) {
        const s = teksKecil(r?.status);
        if (s === "diterima") diterima += 1;
        else if (s === "ditolak") ditolak += 1;
        else menunggu += 1;
      }
      return { total: Array.isArray(list) ? list.length : 0, menunggu, diterima, ditolak };
    };
    const a = hitungStatus(anggota);
    const o = hitungStatus(oprec);
    const k = hitungStatus(kepanitiaan);
    return {
      totalAnggotaBaru: a.total,
      totalOprec: o.total,
      totalKepanitiaan: k.total,
      menungguAnggotaBaru: a.menunggu,
      menungguOprec: o.menunggu,
      menungguKepanitiaan: k.menunggu,
      totalMenunggu: a.menunggu + o.menunggu + k.menunggu,
      totalDiterima: a.diterima + o.diterima + k.diterima,
      totalDitolak: a.ditolak + o.ditolak + k.ditolak,
      totalKeseluruhan: a.total + o.total + k.total,
    };
  }

  function formatWaktuWibSafe(iso) {
    if (!iso) return "";
    if (typeof tanggalWib === "function") return tanggalWib(iso);
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toISOString().slice(0, 16).replace("T", " ");
  }

  function susunBarisEksporAnggota(rows) {
    return (Array.isArray(rows) ? rows : []).map((p, idx) => ({
      No: idx + 1,
      "ID Pendaftar": p.id || "",
      Nama: p.nama || "",
      NIM: p.nim || "",
      "Program Studi": p.program_studi || "",
      Angkatan: String(p.angkatan || "").trim(),
      Periode: periodeBaris(p),
      "No. WhatsApp": p.no_wa || "",
      Email: p.email || "",
      "Tempat Lahir": p.tempat_lahir || "",
      "Tanggal Lahir": p.tanggal_lahir || "",
      "Alasan Bergabung": p.alasan || "",
      Status: p.status || "Menunggu",
      "Verifikasi Admin": p.verifikasi_admin || "Belum Diverifikasi",
      "Catatan Admin": p.catatan_admin || "",
      "Pas Foto": p.foto_path ? "Ada" : "Tidak Ada",
      "Waktu Daftar (WIB)": formatWaktuWibSafe(p.created_at),
    }));
  }

  function ekstrakKolomDinamis(rows, baseKolom) {
    const tambahan = [];
    const ada = new Set(baseKolom);
    for (const p of Array.isArray(rows) ? rows : []) {
      const jt = p && p.jawaban_tambahan && typeof p.jawaban_tambahan === "object" ? p.jawaban_tambahan : null;
      if (!jt) continue;
      for (const k of Object.keys(jt)) {
        const key = String(k || "").trim();
        if (key && !ada.has(key)) {
          ada.add(key);
          tambahan.push(key);
        }
      }
    }
    return baseKolom.concat(tambahan);
  }

  function susunBarisEksporOprec(rows) {
    return (Array.isArray(rows) ? rows : []).map((p, idx) => {
      const obj = {
        No: idx + 1,
        "Kode Referensi": p.kode_referensi || p.id || "",
        Nama: p.nama || "",
        NIM: p.nim || "",
        "Program Studi": p.program_studi || "",
        Angkatan: String(p.angkatan || "").trim(),
        Periode: periodeBaris(p),
        "No. WhatsApp": p.no_wa || "",
        Email: p.email || "",
        "Bidang Utama": p.bidang_utama || "",
        "Bidang Cadangan": p.bidang_cadangan || "",
        "Alasan Memilih": p.alasan_memilih || "",
        Motivasi: p.motivasi || "",
        Kompetensi: p.kompetensi || "",
        Pengalaman: p.pengalaman || "",
        "Rencana Kontribusi": p.rencana_kontribusi || "",
        Portofolio: p.tautan_portofolio || "",
        "Tahapan Seleksi": p.tahapan_seleksi || "Administrasi",
        "Status Administrasi": p.status_administrasi || "Menunggu",
        "Status Wawancara": p.status_wawancara || "Belum Dijadwalkan",
        "Nilai Seleksi": p.nilai_seleksi !== null && p.nilai_seleksi !== undefined ? String(p.nilai_seleksi) : "",
        "Status Seleksi": p.status || "Menunggu",
        "Penempatan Akhir": p.penempatan_akhir || "",
        "Jabatan Penempatan": p.jabatan_penempatan || "",
        "Status Publikasi": teksKecil(p.publikasi_status) === "terbit" ? "Terbit" : "Draft",
        "Catatan Tim Seleksi": p.catatan_admin || "",
        "Catatan Internal": p.catatan_internal || "",
        "Status Sync Sheets": p.sheets_sync_status || "pending",
        "Waktu Daftar (WIB)": formatWaktuWibSafe(p.created_at),
        "Waktu Pembaruan (WIB)": formatWaktuWibSafe(p.updated_at || p.created_at),
      };
      const jt = p && p.jawaban_tambahan && typeof p.jawaban_tambahan === "object" ? p.jawaban_tambahan : null;
      if (jt) {
        Object.keys(jt).forEach((k) => {
          if (!(k in obj)) obj[k] = String(jt[k] ?? "");
        });
      }
      return obj;
    });
  }

  function susunBarisEksporKepanitiaan(rows) {
    return (Array.isArray(rows) ? rows : []).map((p, idx) => {
      const obj = {
        No: idx + 1,
        "Kode Referensi": p.kode_referensi || p.id || "",
        Kegiatan: p.kegiatan || "",
        Periode: periodeBaris(p),
        Nama: p.nama || "",
        NIM: p.nim || "",
        "Program Studi": p.program_studi || "",
        Angkatan: String(p.angkatan || "").trim(),
        "No. WhatsApp": p.no_wa || "",
        Email: p.email || "",
        "Sie Utama": p.divisi_utama || "",
        "Sie Cadangan": p.divisi_cadangan || "",
        "Alasan Memilih": p.alasan_memilih || "",
        Pengalaman: p.pengalaman || "",
        Ketersediaan: p.ketersediaan || "",
        "Catatan Aksesibilitas": p.catatan_aksesibilitas || "",
        Motivasi: p.motivasi || "",
        "Status Penerimaan": p.status || "Menunggu",
        "Penempatan Akhir (Sie)": p.penempatan_akhir || "",
        "Jabatan Penempatan": p.jabatan_penempatan || "",
        "Status Publikasi": teksKecil(p.publikasi_status) === "terbit" ? "Terbit" : "Draft",
        "Catatan Koordinator": p.catatan_admin || "",
        "Catatan Internal": p.catatan_internal || "",
        "Status Sync Sheets": p.sheets_sync_status || "pending",
        "Waktu Daftar (WIB)": formatWaktuWibSafe(p.created_at),
        "Waktu Pembaruan (WIB)": formatWaktuWibSafe(p.updated_at || p.created_at),
      };
      const jt = p && p.jawaban_tambahan && typeof p.jawaban_tambahan === "object" ? p.jawaban_tambahan : null;
      if (jt) {
        Object.keys(jt).forEach((k) => {
          if (!(k in obj)) obj[k] = String(jt[k] ?? "");
        });
      }
      return obj;
    });
  }

  const pureApi = {
    KOLOM_ANGGOTA_EKSPOR,
    KOLOM_OPREC_EKSPOR,
    KOLOM_PANITIA_EKSPOR,
    STATUS_OPREC_LIST,
    STATUS_VERIFIKASI_ANGGOTA,
    STATUS_PANITIA_LIST,
    TAHAPAN_OPREC_LIST,
    STATUS_WAWANCARA_LIST,
    periodeBaris,
    ekstrakNilaiUnik,
    filterPendaftarAnggota,
    filterPendaftarOprec,
    filterPendaftarKepanitiaan,
    urutkanPendaftar,
    hitungStatSyncSheets,
    apakahStatusFinalPublik,
    kelompokkanKepanitiaanPerKegiatan,
    susunRiwayatStatus,
    hitungRingkasanPendaftaranGabungan,
    ekstrakKolomDinamis,
    susunBarisEksporAnggota,
    susunBarisEksporOprec,
    susunBarisEksporKepanitiaan,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = pureApi;
  }
  global.HimpalubiRekrutmenAdmin = pureApi;

  // Hentikan bagian DOM bila dijalankan di lingkungan pengujian Node
  if (typeof document === "undefined" || typeof window === "undefined") return;

  // ================= STATE & UTILITAS BROWSER =================

  const state = {
    anggota: [],
    oprec: [],
    kepanitiaan: [],
    konfigOprec: null,
    konfigKepanitiaan: null,
    oprecTersedia: true,
    kepanitiaanTersedia: true,
    halamanAnggota: 1,
    halamanOprec: 1,
    halamanKepanitiaan: 1,
    filterAnggota: { status: "semua", verifikasi: "semua", angkatan: "semua", kata: "" },
    filterOprec: { bidang: "semua", periode: "semua", status: "semua", urut: "terbaru", kata: "" },
    filterKepanitiaan: { kegiatan: "semua", divisi: "semua", periode: "semua", status: "semua", urut: "terbaru", kata: "" },
    perHalaman: 10,
  };

  function esc(v) {
    if (typeof escapeHtml === "function") return escapeHtml(v);
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function toast(msg, tipe) {
    if (typeof tampilkanToast === "function") tampilkanToast(msg, tipe || "info");
  }

  function fmtTgl(iso) {
    if (typeof formatTanggal === "function") return formatTanggal(iso);
    return iso ? String(iso).slice(0, 10) : "-";
  }

  function urlAmanHttp(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    try {
      const u = new URL(s);
      if (u.protocol !== "https:" && u.protocol !== "http:") return "";
      if (u.username || u.password) return "";
      return u.href;
    } catch (_) {
      return "";
    }
  }

  function isoKeInputLokal(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function inputLokalKeIso(val) {
    const s = String(val || "").trim();
    if (!s) return "";
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString();
  }

  function badgeStatusRekrutmen(status) {
    const s = String(status || "Menunggu").trim();
    const sl = s.toLowerCase();
    let cls = "bg-amber-50 text-amber-800 border-amber-200";
    let ikon = "schedule";
    if (sl === "diterima") {
      cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
      ikon = "check_circle";
    } else if (sl === "ditolak" || sl === "tidak diterima") {
      cls = "bg-rose-50 text-rose-700 border-rose-200";
      ikon = "cancel";
    } else if (sl === "cadangan") {
      cls = "bg-amber-50 text-amber-800 border-amber-200";
      ikon = "bookmark";
    } else if (sl === "lolos administrasi" || sl === "lengkap") {
      cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
      ikon = "verified";
    } else if (sl === "wawancara" || sl === "dipertimbangkan") {
      cls = "bg-surface-container text-primary border-surface-container-high";
      ikon = "record_voice_over";
    }
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls}"><span class="material-symbols-outlined text-[13px]" aria-hidden="true">${ikon}</span>${esc(s)}</span>`;
  }

  function badgePublikasi(status) {
    const terbit = teksKecil(status) === "terbit";
    return terbit
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-primary border border-rose-200 whitespace-nowrap">Terbit</span>`
      : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-secondary whitespace-nowrap">Draft</span>`;
  }

  function badgeSyncSheets(status, errMsg) {
    const st = teksKecil(status);
    if (st === "synced" || st === "tersinkron" || st === "ok") {
      return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"><span class="material-symbols-outlined text-[13px]" aria-hidden="true">cloud_done</span>Tersinkron</span>`;
    }
    if (st === "failed" || st === "gagal" || st === "error") {
      const tip = errMsg ? ` title="${esc(errMsg)}"` : "";
      return `<span${tip} class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap"><span class="material-symbols-outlined text-[13px]" aria-hidden="true">sync_problem</span>Gagal</span>`;
    }
    if (st === "disabled" || st === "nonaktif") {
      return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface-container text-secondary whitespace-nowrap">Nonaktif</span>`;
    }
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface-container-low text-secondary border border-surface-container whitespace-nowrap"><span class="material-symbols-outlined text-[13px]" aria-hidden="true">schedule</span>Menunggu</span>`;
  }

  function renderStatSyncSheets(jenis, rows, lastIso) {
    const prefix = jenis === "oprec" ? "sheets-oprec" : "sheets-panitia";
    const stat = hitungStatSyncSheets(rows);
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    set(`${prefix}-ok`, stat.ok);
    set(`${prefix}-wait`, stat.wait);
    set(`${prefix}-fail`, stat.fail);
    const lastEl = document.getElementById(`${prefix}-last`);
    if (lastEl) {
      lastEl.textContent = lastIso ? `Sinkron terakhir: ${formatWaktuWibSafe(lastIso)} WIB` : "Belum ada sinkronisasi.";
    }
  }

  async function panggilSyncSheets(jenis, mode, recordId = null) {
    const target = jenis === "oprec" ? "oprec_pengurus" : "pendaftaran_kepanitiaan";
    const btnIds = jenis === "oprec"
      ? ["btn-sheets-oprec-retry", "btn-sheets-oprec-full"]
      : ["btn-sheets-panitia-retry", "btn-sheets-panitia-full"];
    btnIds.forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.disabled = true;
    });
    try {
      const { data, error } = await supabaseClient.functions.invoke("sync-google-sheets", {
        body: { jenis, table: target, mode, id: recordId },
      });
      if (error) {
        toast(`Sinkronisasi Google Sheets belum tersedia: ${error.message || "Pastikan Edge Function sync-google-sheets sudah di-deploy."}`, "info");
        return { ok: false, error };
      }
      const berhasil = Number(data?.synced ?? data?.berhasil ?? 0);
      const gagal = Number(data?.failed ?? data?.gagal ?? 0);
      toast(
        gagal > 0
          ? `Sinkronisasi selesai: ${berhasil} berhasil, ${gagal} gagal.`
          : `Sinkronisasi Google Sheets selesai (${berhasil} baris diperbarui).`,
        gagal > 0 ? "info" : "sukses"
      );
      if (jenis === "oprec") await muatTabelOprec();
      else await muatTabelKepanitiaan();
      return { ok: true, data };
    } catch (err) {
      toast(`Gagal menghubungi fungsi sinkronisasi Google Sheets: ${err?.message || "Periksa koneksi."}`, "info");
      return { ok: false, error: err };
    } finally {
      btnIds.forEach((id) => {
        const b = document.getElementById(id);
        if (b) b.disabled = false;
      });
    }
  }

  function bukaModalPratinjauPublikasi(jenis, rows, info) {
    const isOprec = jenis === "oprec";
    const siapTerbit = (Array.isArray(rows) ? rows : []).filter((r) => apakahStatusFinalPublik(r.status) && teksKecil(r.publikasi_status) === "terbit");
    const tampilKode = info?.pengumumanTampilKode !== false;
    const overlay = document.createElement("div");
    overlay.id = `modal-pratinjau-pub-${jenis}`;
    overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = `
      <div class="admin-modal-card w-full max-w-2xl bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container space-y-4">
        <div class="flex items-start justify-between gap-3 pb-3 border-b border-surface-container">
          <div>
            <p class="text-[11px] font-bold text-primary uppercase tracking-wider">Pratinjau Publik Aman (${isOprec ? "OPREC Pengurus" : "Kepanitiaan"})</p>
            <h3 class="text-lg font-bold text-on-surface mt-0.5">${esc(info?.pengumumanJudul || (isOprec ? "Pengumuman Hasil OPREC Pengurus" : "Pengumuman Hasil Kepanitiaan"))}</h3>
            <p class="text-xs text-secondary mt-1">Hanya menampilkan kolom non-pribadi yang akan dilihat pengunjung website. NIM, kontak, jawaban, dan catatan internal tidak disertakan.</p>
          </div>
          <button type="button" data-close-modal class="w-11 h-11 rounded-xl hover:bg-surface-container-low text-secondary flex items-center justify-center cursor-pointer" aria-label="Tutup"><span class="material-symbols-outlined">close</span></button>
        </div>
        ${info?.pengumumanPesan ? `<div class="p-3.5 rounded-xl bg-surface border border-surface-container text-xs text-on-surface whitespace-pre-line">${esc(info.pengumumanPesan)}</div>` : ""}
        ${siapTerbit.length ? `
          <div class="overflow-x-auto border border-surface-container rounded-xl">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="bg-surface-container-low border-b border-surface-container text-[11px] text-secondary uppercase">
                  ${tampilKode ? `<th class="py-2.5 px-3">Kode</th>` : ""}
                  <th class="py-2.5 px-3">Nama</th>
                  ${!isOprec ? `<th class="py-2.5 px-3">Kegiatan</th>` : ""}
                  <th class="py-2.5 px-3">Status</th>
                  <th class="py-2.5 px-3">Penempatan Akhir</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">
                ${siapTerbit.map((r) => {
                  const statusTampil = teksKecil(r.status) === "ditolak" ? "Tidak Diterima" : r.status;
                  const diterima = teksKecil(statusTampil) === "diterima";
                  const penempatan = diterima ? [r.penempatan_akhir, r.jabatan_penempatan].filter(Boolean).join(" • ") : "-";
                  return `<tr>
                    ${tampilKode ? `<td class="py-2.5 px-3 text-secondary">${esc(r.kode_referensi || "-")}</td>` : ""}
                    <td class="py-2.5 px-3 font-semibold text-on-surface">${esc(r.nama || "-")}</td>
                    ${!isOprec ? `<td class="py-2.5 px-3 text-secondary">${esc(r.kegiatan || "-")}</td>` : ""}
                    <td class="py-2.5 px-3">${badgeStatusRekrutmen(statusTampil)}</td>
                    <td class="py-2.5 px-3 text-on-surface">${esc(penempatan || "-")}</td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
          <p class="text-[11px] text-secondary">${siapTerbit.length} peserta berstatus final &amp; Terbit.</p>
        ` : `<p class="text-xs text-secondary italic p-4 rounded-xl bg-surface border border-surface-container">Belum ada pendaftar dengan keputusan final (Diterima, Cadangan, Tidak Diterima) yang disetel ke status publikasi Terbit.</p>`}
        <div class="flex justify-end pt-2 border-t border-surface-container">
          <button type="button" data-close-modal class="px-5 py-2.5 rounded-full bg-surface-container text-xs font-semibold text-on-surface cursor-pointer min-h-[44px]">Tutup Pratinjau</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const close = pasangModalTutup(overlay);
    overlay.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", close));
  }

  function terbitkanSemuaFinal(jenis) {
    const isOprec = jenis === "oprec";
    const rows = isOprec ? state.oprec : state.kepanitiaan;
    const targetRows = rows.filter((r) => apakahStatusFinalPublik(r.status) && teksKecil(r.publikasi_status) !== "terbit");
    if (!targetRows.length) {
      toast("Tidak ada keputusan final berstatus Draft yang perlu diterbitkan.", "info");
      return;
    }
    const lakukan = async () => {
      const table = isOprec ? "oprec_pengurus" : "pendaftaran_kepanitiaan";
      const ids = targetRows.map((r) => r.id);
      const { error } = await supabaseClient.from(table).update({ publikasi_status: "terbit" }).in("id", ids);
      if (error) {
        toast(apakahKolomBelumAda(error) ? "Jalankan migrasi tahap 32 terlebih dahulu untuk memakai fitur publikasi." : "Gagal menerbitkan keputusan secara massal.", "gagal");
        return;
      }
      await catatLogPendaftaran({
        jenis: isOprec ? "oprec_pengurus" : "kepanitiaan",
        aksi: "terbitkan_massal",
        ringkasan: `Menerbitkan ${ids.length} keputusan final`,
      });
      toast(`${ids.length} keputusan final diubah ke Terbit.`, "sukses");
      if (isOprec) await muatTabelOprec();
      else await muatTabelKepanitiaan();
    };
    if (typeof tampilkanModalKonfirmasi === "function") {
      tampilkanModalKonfirmasi({
        judul: `Terbitkan ${targetRows.length} Keputusan Final?`,
        pesan: `Seluruh pendaftar ${isOprec ? "OPREC Pengurus" : "Kepanitiaan"} yang sudah berstatus Diterima, Cadangan, atau Tidak Diterima akan diubah menjadi Terbit. Pastikan penempatan akhir sudah benar sebelum mengaktifkan publikasi ke website.`,
        teksKonfirmasi: "Ya, Ubah ke Terbit",
        teksBatal: "Batal",
        tipe: "primary",
        ikon: "done_all",
        onKonfirmasi: lakukan,
      });
    } else {
      lakukan();
    }
  }

  async function ambilEmailAdminSaatIni() {
    try {
      const { data } = await supabaseClient.auth.getSession();
      return {
        id: data?.session?.user?.id || null,
        email: data?.session?.user?.email || "Administrator",
      };
    } catch (_) {
      return { id: null, email: "Administrator" };
    }
  }

  async function catatLogPendaftaran({ jenis, pendaftarId = null, namaPendaftar = "", aksi, ringkasan }) {
    try {
      const admin = await ambilEmailAdminSaatIni();
      const { error } = await supabaseClient.from("pendaftaran_audit_log").insert([{
        jenis_pendaftaran: jenis,
        pendaftar_id: pendaftarId ? String(pendaftarId) : null,
        nama_pendaftar: String(namaPendaftar || "").slice(0, 120),
        aksi: String(aksi || "aktivitas").slice(0, 80),
        ringkasan: String(ringkasan || "").slice(0, 500),
        admin_id: admin.id,
        admin_email: admin.email,
      }]);
      if (error && !/does not exist|schema cache|42P01/i.test(error.message || "")) {
        console.warn("Audit log pendaftaran:", error.message);
      }
    } catch (_) {}
  }

  async function muatAuditLogUntukPendaftar(jenis, pendaftarId) {
    try {
      const { data, error } = await supabaseClient
        .from("pendaftaran_audit_log")
        .select("*")
        .eq("jenis_pendaftaran", jenis)
        .eq("pendaftar_id", String(pendaftarId))
        .order("waktu", { ascending: false })
        .limit(10);
      if (error) return [];
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  function ekstensiDariPath(pathStr, fallback = "bin") {
    const clean = String(pathStr || "").split("?")[0];
    const dot = clean.lastIndexOf(".");
    if (dot < 0 || dot === clean.length - 1) return fallback;
    const ext = clean.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
    return ext || fallback;
  }

  async function downloadBlobDariStorage(bucket, pathFile) {
    if (!bucket || !pathFile) return null;
    try {
      const { data, error } = await supabaseClient.storage.from(bucket).download(pathFile);
      if (error || !data) return null;
      return data;
    } catch (_) {
      return null;
    }
  }

  async function unduhDokumenTunggal(bucket, pathFile, namaLabel, jenisLog, pendaftarId, namaPendaftar) {
    if (!pathFile) { toast("Tidak ada berkas dokumen untuk diunduh.", "gagal"); return; }
    const blob = await downloadBlobDariStorage(bucket, pathFile);
    if (!blob) { toast("Gagal mengambil berkas asli dari penyimpanan privat.", "gagal"); return; }
    const ext = ekstensiDariPath(pathFile, "jpg");
    const safeName = `${HimpalubiExport.sanitasiNamaFile(namaLabel, "dokumen")}.${ext}`;
    HimpalubiExport.unduhBlob(blob, safeName, blob.type || "application/octet-stream");
    await catatLogPendaftaran({
      jenis: jenisLog,
      pendaftarId,
      namaPendaftar,
      aksi: "unduh_dokumen",
      ringkasan: `Mengunduh berkas ${safeName}`,
    });
    toast(`Berkas ${safeName} diunduh.`, "sukses");
  }

  function apakahTabelBelumAda(error) {
    if (!error) return false;
    const msg = `${error.code || ""} ${error.message || ""}`;
    return /42P01|PGRST205|does not exist|schema cache|Could not find the table/i.test(msg);
  }

  function apakahKolomBelumAda(error) {
    if (!error) return false;
    const msg = `${error.code || ""} ${error.message || ""}`;
    return /42703|PGRST204|column .* does not exist|Could not find the '.*' column/i.test(msg);
  }

  function isiSelectOpsi(selectEl, opsi, labelSemua, nilaiAktif) {
    if (!selectEl) return;
    const prev = nilaiAktif !== undefined ? nilaiAktif : selectEl.value;
    selectEl.replaceChildren();
    const optSemua = document.createElement("option");
    optSemua.value = "semua";
    optSemua.textContent = labelSemua;
    selectEl.appendChild(optSemua);
    opsi.forEach((val) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = val;
      selectEl.appendChild(o);
    });
    selectEl.value = opsi.includes(prev) ? prev : "semua";
  }

  function renderKontrolPaginasi(containerId, total, halamanAktif, onGanti) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const totalHal = Math.max(1, Math.ceil(total / state.perHalaman));
    if (total === 0) { el.innerHTML = ""; return; }
    const mulai = (halamanAktif - 1) * state.perHalaman + 1;
    const akhir = Math.min(total, halamanAktif * state.perHalaman);
    el.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-surface-container bg-surface-container-low/50 text-xs text-secondary">
        <span>Menampilkan <strong class="text-on-surface">${mulai}&ndash;${akhir}</strong> dari <strong class="text-on-surface">${total}</strong> data</span>
        <div class="inline-flex items-center gap-1.5">
          <button type="button" data-page-nav="prev" ${halamanAktif <= 1 ? "disabled" : ""} class="min-h-[44px] px-3 rounded-xl border border-surface-container bg-surface-container-lowest text-on-surface font-semibold disabled:opacity-40 hover:border-primary cursor-pointer disabled:cursor-not-allowed">Sebelumnya</button>
          <span class="px-2 font-semibold text-on-surface">${halamanAktif} / ${totalHal}</span>
          <button type="button" data-page-nav="next" ${halamanAktif >= totalHal ? "disabled" : ""} class="min-h-[44px] px-3 rounded-xl border border-surface-container bg-surface-container-lowest text-on-surface font-semibold disabled:opacity-40 hover:border-primary cursor-pointer disabled:cursor-not-allowed">Berikutnya</button>
        </div>
      </div>`;
    el.querySelector('[data-page-nav="prev"]')?.addEventListener("click", () => {
      if (halamanAktif > 1) onGanti(halamanAktif - 1);
    });
    el.querySelector('[data-page-nav="next"]')?.addEventListener("click", () => {
      if (halamanAktif < totalHal) onGanti(halamanAktif + 1);
    });
  }

  function renderRiwayatHtml(riwayat, auditLogs) {
    const items = [];
    (Array.isArray(riwayat) ? riwayat : []).forEach((r) => {
      items.push({
        judul: `${r.dari || "-"} → ${r.ke || "-"}`,
        sub: `${r.oleh || "Admin"}${r.catatan ? " • " + r.catatan : ""}`,
        waktu: r.waktu || "",
      });
    });
    (Array.isArray(auditLogs) ? auditLogs : []).forEach((a) => {
      items.push({
        judul: a.aksi || "Aktivitas",
        sub: `${a.admin_email || "Admin"} • ${a.ringkasan || ""}`,
        waktu: a.waktu || "",
      });
    });
    items.sort((a, b) => new Date(b.waktu || 0) - new Date(a.waktu || 0));

    if (!items.length) {
      return `<p class="text-xs text-secondary italic">Belum ada riwayat perubahan status atau aktivitas.</p>`;
    }
    return `<ul class="space-y-2 max-h-44 overflow-y-auto pr-1">
      ${items.map((it) => `
        <li class="p-2.5 rounded-xl bg-surface border border-surface-container text-xs">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-on-surface">${esc(it.judul)}</strong>
            <span class="text-[11px] text-secondary whitespace-nowrap">${esc(formatWaktuWibSafe(it.waktu))}</span>
          </div>
          <p class="text-secondary mt-0.5 leading-relaxed">${esc(it.sub)}</p>
        </li>`).join("")}
    </ul>`;
  }

  function tanggalStamp() {
    if (typeof tanggalHariIni === "function") return tanggalHariIni();
    return new Date().toISOString().slice(0, 10);
  }

  function eksporKeExcel(namaFile, namaSheet, kolom, baris) {
    if (typeof XLSX === "undefined") { toast("Pustaka Excel belum termuat.", "gagal"); return false; }
    const wb = XLSX.utils.book_new();
    const safeRows = baris.map((r) => {
      const obj = {};
      kolom.forEach((k) => { obj[k] = HimpalubiExport.netralisasiFormula(r[k] ?? ""); });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(safeRows, { header: kolom });
    const safeSheet = HimpalubiExport.sanitasiNamaFile(namaSheet, "Data").slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, safeSheet);
    XLSX.writeFile(wb, namaFile);
    return true;
  }

  function pasangModalTutup(overlay, onClose) {
    const close = () => {
      overlay.remove();
      document.removeEventListener("keydown", escHandler);
      if (onClose) onClose();
    };
    const escHandler = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", escHandler);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    return close;
  }

  // ================= RINGKASAN GABUNGAN & BADGE SIDEBAR =================

  function perbaruiBadgeDanRingkasan() {
    const r = hitungRingkasanPendaftaranGabungan({
      anggota: state.anggota,
      oprec: state.oprec,
      kepanitiaan: state.kepanitiaan,
    });

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    // Ringkasan gabungan (monitoring saja di dashboard utama)
    setText("ringkasan-total-anggota-baru", r.totalAnggotaBaru);
    setText("ringkasan-total-oprec", state.oprecTersedia ? r.totalOprec : "-");
    setText("ringkasan-total-kepanitiaan", state.kepanitiaanTersedia ? r.totalKepanitiaan : "-");
    setText("ringkasan-gabungan-menunggu", r.totalMenunggu);
    setText("ringkasan-gabungan-diterima", r.totalDiterima);
    setText("ringkasan-gabungan-ditolak", r.totalDitolak);

    // Badge sidebar per menu terpisah
    const setBadge = (id, jml) => {
      const el = document.getElementById(id);
      if (!el) return;
      const n = Number(jml) || 0;
      el.textContent = n > 99 ? "99+" : String(n);
      el.hidden = n <= 0;
    };
    setBadge("badge-pendaftar", r.menungguAnggotaBaru);
    setBadge("badge-oprec", state.oprecTersedia ? r.menungguOprec : 0);
    setBadge("badge-kepanitiaan", state.kepanitiaanTersedia ? r.menungguKepanitiaan : 0);

    const aspirasiText = document.getElementById("badge-aspirasi")?.textContent || "0";
    const aspirasiN = Number(aspirasiText.replace(/[^\d]/g, "")) || 0;
    const badgeAspHidden = document.getElementById("badge-aspirasi")?.hidden;
    const totalGrup = r.totalMenunggu + (badgeAspHidden ? 0 : aspirasiN);
    setBadge("badge-grup-pendaftaran", totalGrup);
  }

  async function muatRingkasanPendaftaranGabungan() {
    const [resA, resO, resK] = await Promise.all([
      supabaseClient.from("pendaftaran").select("*").order("created_at", { ascending: false }),
      supabaseClient.from("oprec_pengurus").select("*").order("created_at", { ascending: false }),
      supabaseClient.from("pendaftaran_kepanitiaan").select("*").order("created_at", { ascending: false }),
    ]);

    if (!resA.error) state.anggota = resA.data || [];
    if (resO.error && apakahTabelBelumAda(resO.error)) {
      state.oprecTersedia = false;
      state.oprec = [];
    } else if (!resO.error) {
      state.oprecTersedia = true;
      state.oprec = resO.data || [];
    }
    if (resK.error && apakahTabelBelumAda(resK.error)) {
      state.kepanitiaanTersedia = false;
      state.kepanitiaan = [];
    } else if (!resK.error) {
      state.kepanitiaanTersedia = true;
      state.kepanitiaan = resK.data || [];
    }

    perbaruiBadgeDanRingkasan();
  }

  // ================= 1. PENINGKATAN MANAJEMEN ANGGOTA BARU =================

  function ambilDataAnggotaTersaring() {
    const rows = filterPendaftarAnggota(state.anggota, state.filterAnggota);
    return rows.sort((a, b) => {
      const aM = a.status === "Menunggu" ? 0 : 1;
      const bM = b.status === "Menunggu" ? 0 : 1;
      if (aM !== bM) return aM - bM;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  }

  async function muatDataAnggotaLengkap() {
    const { data, error } = await supabaseClient.from("pendaftaran").select("*").order("created_at", { ascending: false });
    if (!error) {
      state.anggota = data || [];
      if (typeof _cachePendaftar !== "undefined") {
        state.anggota.forEach((r) => { _cachePendaftar[r.id] = r; });
      }
      perbaruiBadgeDanRingkasan();
    }
    return state.anggota;
  }

  async function unduhAnggotaCsv() {
    await muatDataAnggotaLengkap();
    const filtered = ambilDataAnggotaTersaring();
    if (!filtered.length) { toast("Tidak ada data anggota baru sesuai filter.", "gagal"); return; }
    const rows = susunBarisEksporAnggota(filtered);
    const csv = HimpalubiExport.buatCsvString(KOLOM_ANGGOTA_EKSPOR, rows);
    const nama = `pendaftaran-anggota-baru-${tanggalStamp()}.csv`;
    HimpalubiExport.unduhBlob(csv, nama, "text/csv;charset=utf-8");
    await catatLogPendaftaran({
      jenis: "anggota_baru",
      aksi: "ekspor_csv",
      ringkasan: `Mengunduh ${rows.length} data pendaftar anggota baru (CSV)`,
    });
    toast(`${rows.length} data anggota baru diunduh (CSV).`, "sukses");
  }

  async function unduhAnggotaPdf() {
    await muatDataAnggotaLengkap();
    const filtered = ambilDataAnggotaTersaring();
    if (!filtered.length) { toast("Tidak ada data anggota baru sesuai filter.", "gagal"); return; }
    const rows = susunBarisEksporAnggota(filtered);
    const kolomPdf = ["No", "Nama", "NIM", "Program Studi", "Angkatan", "No. WhatsApp", "Status", "Verifikasi Admin", "Waktu Daftar (WIB)"];
    const pdfBytes = HimpalubiExport.buatPdfBytes({
      judul: "Laporan Pendaftaran Anggota Baru",
      subjudul: "HIMPALUBI UNIPAR - Arsip Khusus Administrator",
      meta: [
        `Total: ${rows.length} pendaftar`,
        `Status: ${state.filterAnggota.status}`,
        `Angkatan: ${state.filterAnggota.angkatan}`,
        `Dicetak: ${tanggalStamp()}`,
      ],
      kolom: kolomPdf,
      baris: rows,
    });
    const nama = `laporan-pendaftaran-anggota-baru-${tanggalStamp()}.pdf`;
    HimpalubiExport.unduhBlob(pdfBytes, nama, "application/pdf");
    await catatLogPendaftaran({
      jenis: "anggota_baru",
      aksi: "ekspor_pdf",
      ringkasan: `Mengunduh ${rows.length} data pendaftar anggota baru (PDF)`,
    });
    toast(`${rows.length} data anggota baru diunduh (PDF).`, "sukses");
  }

  async function unduhDokumenAnggotaZip() {
    const tombol = document.getElementById("tombol-unduh-dokumen-pendaftar");
    if (tombol) tombol.disabled = true;
    try {
      await muatDataAnggotaLengkap();
      const filtered = ambilDataAnggotaTersaring().filter((p) => p.foto_path);
      if (!filtered.length) {
        toast("Tidak ada pas foto/dokumen terlampir pada data yang dipilih.", "gagal");
        return;
      }
      const entries = [];
      const manifest = ["ARSIP DOKUMEN PENDAFTARAN ANGGOTA BARU HIMPALUBI", `Tanggal Unduh: ${tanggalStamp()}`, ""];
      let berhasil = 0;

      for (const p of filtered) {
        const blob = await downloadBlobDariStorage("foto_pendaftar", p.foto_path);
        if (blob) {
          const buf = new Uint8Array(await blob.arrayBuffer());
          const ext = ekstensiDariPath(p.foto_path, "jpg");
          const folder = `anggota-baru/${HimpalubiExport.sanitasiNamaFile(p.angkatan || "tanpa-angkatan")}`;
          const fileName = `${HimpalubiExport.sanitasiNamaFile(p.nama)}-${HimpalubiExport.sanitasiNamaFile(p.nim || p.id)}.${ext}`;
          entries.push({ name: `${folder}/${fileName}`, data: buf });
          manifest.push(`[OK] ${p.nama} (${p.nim || "-"}) -> ${folder}/${fileName}`);
          berhasil += 1;
        } else {
          manifest.push(`[GAGAL] ${p.nama} (${p.nim || "-"}) -> ${p.foto_path}`);
        }
      }

      if (!berhasil) {
        toast("Gagal mengambil berkas asli dari Storage privat.", "gagal");
        return;
      }
      entries.push({ name: "anggota-baru/RINGKASAN_BERKAS.txt", data: manifest.join("\r\n") });
      const zipBytes = HimpalubiExport.buatZipBytes(entries);
      HimpalubiExport.unduhBlob(zipBytes, `dokumen-anggota-baru-${tanggalStamp()}.zip`, "application/zip");
      await catatLogPendaftaran({
        jenis: "anggota_baru",
        aksi: "unduh_dokumen_zip",
        ringkasan: `Mengunduh arsip ZIP berisi ${berhasil} berkas pas foto anggota baru`,
      });
      toast(`${berhasil} dokumen asli anggota baru berhasil diunduh (.zip).`, "sukses");
    } finally {
      if (tombol) tombol.disabled = false;
    }
  }

  async function renderDetailAnggotaTambahan(id) {
    // Disematkan ke dalam modal detail anggota baru agar catatan admin, verifikasi,
    // unduh foto asli, dan riwayat status tersedia tanpa merusak alur lama.
    const modal = document.getElementById("modal-detail-pendaftar");
    if (!modal) return;
    const panel = modal.querySelector(".overflow-y-auto");
    if (!panel || panel.querySelector("#panel-verifikasi-anggota-baru")) return;

    const p = state.anggota.find((r) => String(r.id) === String(id)) || (typeof _cachePendaftar !== "undefined" ? _cachePendaftar[id] : null);
    if (!p) return;

    const logs = await muatAuditLogUntukPendaftar("anggota_baru", id);
    if (!document.body.contains(modal)) return;

    const box = document.createElement("div");
    box.id = "panel-verifikasi-anggota-baru";
    box.className = "mt-5 pt-5 border-t border-surface-container space-y-4";
    box.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h4 class="text-xs font-bold text-on-surface uppercase tracking-wider">Verifikasi Administrasi &amp; Catatan</h4>
        ${p.foto_path ? `<button type="button" id="btn-unduh-foto-asli-anggota" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-low hover:bg-primary-fixed text-xs font-semibold text-primary border border-surface-container cursor-pointer min-h-[44px]"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span><span>Unduh Berkas Asli</span></button>` : ""}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label for="anggota_verifikasi_admin" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Verifikasi Administrasi</label>
          <select id="anggota_verifikasi_admin" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            ${STATUS_VERIFIKASI_ANGGOTA.map((v) => `<option value="${esc(v)}" ${(p.verifikasi_admin || "Belum Diverifikasi") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label for="anggota_status_cepat" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Pendaftaran</label>
          <select id="anggota_status_cepat" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            ${["Menunggu", "Diterima", "Ditolak"].map((v) => `<option value="${esc(v)}" ${(p.status || "Menunggu") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
          </select>
        </div>
      </div>
      <div>
        <label for="anggota_catatan_admin" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Catatan Administrator</label>
        <textarea id="anggota_catatan_admin" rows="2" maxlength="1000" placeholder="Catat hasil pengecekan berkas atau alasan keputusan..." class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(p.catatan_admin || "")}</textarea>
      </div>
      <div class="flex items-center justify-end gap-2">
        <button type="button" id="btn-simpan-verifikasi-anggota" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold cursor-pointer min-h-[44px]">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">save</span>
          <span>Simpan Verifikasi</span>
        </button>
      </div>
      <div>
        <p class="text-[11px] font-bold text-secondary uppercase tracking-wider mb-2">Riwayat Status &amp; Aktivitas</p>
        ${renderRiwayatHtml(p.riwayat_status, logs)}
      </div>`;

    const footer = panel.querySelector(".mt-6.pt-4.border-t");
    if (footer) panel.insertBefore(box, footer);
    else panel.appendChild(box);

    box.querySelector("#btn-unduh-foto-asli-anggota")?.addEventListener("click", () => {
      unduhDokumenTunggal("foto_pendaftar", p.foto_path, `pasfoto-${p.nama}-${p.nim || p.id}`, "anggota_baru", p.id, p.nama);
    });

    box.querySelector("#btn-simpan-verifikasi-anggota")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const verifikasiBaru = box.querySelector("#anggota_verifikasi_admin").value;
      const statusBaru = box.querySelector("#anggota_status_cepat").value;
      const catatanBaru = box.querySelector("#anggota_catatan_admin").value.trim();
      const admin = await ambilEmailAdminSaatIni();
      const riwayatBaru = susunRiwayatStatus(p.riwayat_status, {
        dari: `${p.status || "Menunggu"} (${p.verifikasi_admin || "Belum Diverifikasi"})`,
        ke: `${statusBaru} (${verifikasiBaru})`,
        oleh: admin.email,
        catatan: catatanBaru,
      });

      btn.disabled = true;
      let { error } = await supabaseClient.from("pendaftaran").update({
        status: statusBaru,
        verifikasi_admin: verifikasiBaru,
        catatan_admin: catatanBaru,
        riwayat_status: riwayatBaru,
      }).eq("id", p.id);

      if (error && apakahKolomBelumAda(error)) {
        const resFallback = await supabaseClient.from("pendaftaran").update({ status: statusBaru }).eq("id", p.id);
        error = resFallback.error;
        if (!error) {
          toast("Status utama tersimpan. Jalankan migrasi tahap 30 untuk menyimpan kolom verifikasi & catatan.", "info");
        }
      }

      btn.disabled = false;
      if (error) { toast("Gagal menyimpan verifikasi anggota baru.", "gagal"); return; }

      await catatLogPendaftaran({
        jenis: "anggota_baru",
        pendaftarId: p.id,
        namaPendaftar: p.nama,
        aksi: "ubah_status",
        ringkasan: `Status: ${statusBaru}, Verifikasi: ${verifikasiBaru}`,
      });
      toast("Verifikasi dan catatan anggota baru disimpan.", "sukses");
      await muatDataAnggotaLengkap();
      renderFilterClientTabelAnggota();
      if (typeof muatRingkasan === "function") muatRingkasan();
      modal.remove();
    });
  }

  function pasangEnhancementAnggotaBaru() {
    document.getElementById("tombol-unduh-csv-pendaftar")?.addEventListener("click", unduhAnggotaCsv);
    document.getElementById("tombol-unduh-pdf-pendaftar")?.addEventListener("click", unduhAnggotaPdf);
    document.getElementById("tombol-unduh-dokumen-pendaftar")?.addEventListener("click", unduhDokumenAnggotaZip);

    // Filter reaktif pada tabel Anggota Baru
    const syncAnggota = () => {
      state.filterAnggota.status = document.getElementById("pilih-status-unduh-pendaftar")?.value || "semua";
      state.filterAnggota.verifikasi = document.getElementById("pilih-verifikasi-pendaftar")?.value || "semua";
      state.filterAnggota.angkatan = document.getElementById("pilih-angkatan-unduh-pendaftar")?.value || "semua";
      state.filterAnggota.kata = document.querySelector('input[data-cari-tabel="tabel-pendaftaran"]')?.value || "";
    };
    ["pilih-status-unduh-pendaftar", "pilih-verifikasi-pendaftar", "pilih-angkatan-unduh-pendaftar"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => {
        syncAnggota();
        state.halamanAnggota = 1;
        renderFilterClientTabelAnggota();
      });
      document.getElementById(id)?.addEventListener("input", () => {
        syncAnggota();
        state.halamanAnggota = 1;
        renderFilterClientTabelAnggota();
      });
    });

    const inputCariAnggota = document.querySelector('input[data-cari-tabel="tabel-pendaftaran"]');
    if (inputCariAnggota && !inputCariAnggota._rekrutmenBound) {
      inputCariAnggota._rekrutmenBound = true;
      inputCariAnggota.addEventListener("input", () => {
        syncAnggota();
        state.halamanAnggota = 1;
        renderFilterClientTabelAnggota();
      });
    }

    // Bungkus bukaModalDetailPendaftar asli agar panel verifikasi otomatis muncul
    if (typeof window.bukaModalDetailPendaftar === "function" && !window._detailAnggotaWrapped) {
      window._detailAnggotaWrapped = true;
      const asli = window.bukaModalDetailPendaftar;
      window.bukaModalDetailPendaftar = async function (id) {
        await asli(id);
        await muatDataAnggotaLengkap();
        await renderDetailAnggotaTambahan(id);
      };
    }
  }

  function renderFilterClientTabelAnggota() {
    const tbody = document.getElementById("tabel-pendaftaran");
    if (!tbody) return;
    document.getElementById("paginasi-tabel-pendaftaran")?.remove();
    if (!state.anggota.length) return;
    const filtered = ambilDataAnggotaTersaring();
    const total = filtered.length;
    const hal = Math.min(Math.max(1, state.halamanAnggota), Math.max(1, Math.ceil(total / state.perHalaman)));
    state.halamanAnggota = hal;

    if (!total) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-8 px-4 text-center text-secondary text-xs">Tidak ada pendaftar anggota baru yang sesuai dengan filter.</td></tr>`;
      renderKontrolPaginasi("paginasi-anggota-baru", 0, 1, () => {});
      return;
    }

    const slice = filtered.slice((hal - 1) * state.perHalaman, hal * state.perHalaman);
    tbody.innerHTML = slice.map((p) => {
      const idAman = typeof idJsAman === "function" ? idJsAman(p.id) : esc(p.id);
      const isMenunggu = p.status === "Menunggu";
      return `
        <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
          <td class="py-3.5 px-4 font-semibold text-on-surface" data-label="Nama">
            <div>${esc(p.nama)}</div>
            <div class="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] font-medium text-secondary">
              ${p.angkatan ? `<span>Angkatan ${esc(p.angkatan)}</span>` : ""}
              ${p.angkatan && p.foto_path ? `<span aria-hidden="true">&bull;</span>` : ""}
              ${p.foto_path ? `<span class="inline-flex items-center gap-0.5 text-primary"><span class="material-symbols-outlined text-[13px] leading-none" aria-hidden="true">photo_camera</span><span>Foto</span></span>` : ""}
            </div>
          </td>
          <td class="py-3.5 px-4 text-secondary text-xs" data-label="NIM">${esc(p.nim || "-")}</td>
          <td class="py-3.5 px-4 text-secondary text-xs" data-label="WhatsApp">${esc(p.no_wa || "-")}</td>
          <td class="py-3.5 px-4 text-secondary text-xs whitespace-nowrap" data-label="Tanggal">${fmtTgl(p.created_at)}</td>
          <td class="py-3.5 px-4" data-label="Status">
            <div class="flex flex-col gap-1 items-start">
              ${badgeStatusRekrutmen(p.status || "Menunggu")}
              ${p.verifikasi_admin ? `<span class="text-[11px] text-secondary">${esc(p.verifikasi_admin)}</span>` : ""}
            </div>
          </td>
          <td class="py-3.5 px-4 text-right" data-label="Aksi">
            <div class="inline-flex items-center gap-1 justify-end">
              <button type="button" onclick="bukaModalDetailPendaftar('${idAman}')" title="Lihat Detail & Verifikasi" aria-label="Detail ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary cursor-pointer"><span class="material-symbols-outlined text-[18px]">visibility</span></button>
              <button type="button" onclick="bukaModalEditPendaftar('${idAman}')" title="Ubah Data" aria-label="Ubah ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary cursor-pointer"><span class="material-symbols-outlined text-[18px]">edit</span></button>
              ${isMenunggu ? `
                <button type="button" onclick="konfirmasiStatusPendaftaran('${idAman}','Diterima')" title="Terima" aria-label="Terima ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-emerald-700 bg-emerald-50 hover:bg-emerald-100 cursor-pointer"><span class="material-symbols-outlined text-[18px]">check</span></button>
                <button type="button" onclick="konfirmasiStatusPendaftaran('${idAman}','Ditolak')" title="Tolak" aria-label="Tolak ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"><span class="material-symbols-outlined text-[18px]">close</span></button>
              ` : ""}
              <button type="button" onclick="hapusPendaftar('${idAman}')" title="Hapus Data" aria-label="Hapus ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 cursor-pointer"><span class="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          </td>
        </tr>`;
    }).join("");

    renderKontrolPaginasi("paginasi-anggota-baru", total, hal, (nextHal) => {
      state.halamanAnggota = nextHal;
      renderFilterClientTabelAnggota();
    });
  }

  // ================= 2. MANAJEMEN OPREC PENGURUS =================

  async function muatTabelOprec(page) {
    const tbody = document.getElementById("tabel-oprec-pengurus");
    if (!tbody) return;
    if (page) state.halamanOprec = page;

    const infoSql = document.getElementById("oprec-tabel-info-sql");
    tbody.innerHTML = `<tr><td colspan="6" class="py-6 px-4 text-center text-secondary text-xs">Memuat data pendaftar OPREC Pengurus...</td></tr>`;

    const { data, error } = await supabaseClient
      .from("oprec_pengurus")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      if (apakahTabelBelumAda(error)) {
        state.oprecTersedia = false;
        state.oprec = [];
        infoSql?.classList.remove("hidden");
        tbody.innerHTML = `<tr><td colspan="6" class="py-8 px-4 text-center text-secondary text-xs">Tabel <code>oprec_pengurus</code> belum aktif di Supabase. Jalankan berkas <code>sql/migrasi_tahap30_pemisahan_pendaftaran_admin.sql</code> di SQL Editor Supabase untuk mulai menerima &amp; mengelola data calon pengurus.</td></tr>`;
        renderKontrolPaginasi("paginasi-oprec", 0, 1, () => {});
        perbaruiBadgeDanRingkasan();
        return;
      }
      tbody.innerHTML = `<tr><td colspan="6" class="py-6 px-4 text-center text-error text-xs">Gagal memuat data OPREC Pengurus.</td></tr>`;
      return;
    }

    state.oprecTersedia = true;
    infoSql?.classList.add("hidden");
    state.oprec = data || [];

    isiSelectOpsi(document.getElementById("filter-oprec-bidang"), ekstrakNilaiUnik(state.oprec, (r) => r.bidang_utama), "Semua bidang", state.filterOprec.bidang);
    isiSelectOpsi(document.getElementById("filter-oprec-periode"), ekstrakNilaiUnik(state.oprec, (r) => periodeBaris(r)), "Semua periode", state.filterOprec.periode);

    renderBarisOprec();
    renderStatSyncSheets("oprec", state.oprec, state.konfigOprec?.sheetsTerakhirSinkron);
    perbaruiBadgeDanRingkasan();
  }

  function renderBarisOprec() {
    const tbody = document.getElementById("tabel-oprec-pengurus");
    if (!tbody) return;
    const filtered = urutkanPendaftar(filterPendaftarOprec(state.oprec, state.filterOprec), state.filterOprec.urut);
    const total = filtered.length;
    const statEl = document.getElementById("stat-oprec-ringkas");
    if (statEl) {
      const m = filtered.filter((x) => !apakahStatusFinalPublik(x.status || "Menunggu")).length;
      const d = filtered.filter((x) => teksKecil(x.status) === "diterima").length;
      statEl.textContent = `${total} pendaftar ditampilkan (${m} diproses, ${d} diterima)`;
    }

    if (!total) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-8 px-4 text-center text-secondary text-xs">${state.oprec.length ? "Tidak ada pendaftar OPREC yang cocok dengan filter." : "Belum ada pendaftar OPREC Pengurus yang masuk."}</td></tr>`;
      renderKontrolPaginasi("paginasi-oprec", 0, 1, () => {});
      return;
    }

    const totalHal = Math.max(1, Math.ceil(total / state.perHalaman));
    const hal = Math.min(Math.max(1, state.halamanOprec), totalHal);
    state.halamanOprec = hal;
    const slice = filtered.slice((hal - 1) * state.perHalaman, hal * state.perHalaman);

    tbody.innerHTML = slice.map((p) => {
      const idEsc = esc(p.id);
      const pindah = Boolean(p.penempatan_akhir && teksKecil(p.penempatan_akhir) !== teksKecil(p.bidang_utama));
      return `
        <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
          <td class="py-3.5 px-4 font-semibold text-on-surface" data-label="Nama & Kode">
            <div>${esc(p.nama)}</div>
            <div class="text-[11px] font-normal text-secondary">${esc(p.kode_referensi || "")}${p.nim ? " • " + esc(p.nim) : ""}</div>
            <div class="text-[11px] font-normal text-secondary">${fmtTgl(p.created_at)}</div>
          </td>
          <td class="py-3.5 px-4 text-xs text-on-surface" data-label="Pilihan Awal">
            <div class="font-semibold">${esc(p.bidang_utama || "-")}</div>
            ${p.bidang_cadangan ? `<div class="text-[11px] text-secondary">Cad: ${esc(p.bidang_cadangan)}</div>` : ""}
          </td>
          <td class="py-3.5 px-4 text-xs text-on-surface" data-label="Penempatan Akhir">
            ${p.penempatan_akhir
              ? `<div class="font-semibold text-on-surface">${esc(p.penempatan_akhir)}</div>
                 ${p.jabatan_penempatan ? `<div class="text-[11px] text-secondary">${esc(p.jabatan_penempatan)}</div>` : ""}
                 ${pindah ? `<span class="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-primary border border-rose-200">Dipindahkan</span>` : ""}`
              : `<span class="text-secondary italic">Belum ditentukan</span>`}
          </td>
          <td class="py-3.5 px-4" data-label="Status & Publikasi">
            <div class="flex flex-col items-start gap-1">
              ${badgeStatusRekrutmen(p.status || "Menunggu")}
              ${badgePublikasi(p.publikasi_status)}
            </div>
          </td>
          <td class="py-3.5 px-4" data-label="Sync Sheets">${badgeSyncSheets(p.sheets_sync_status, p.sheets_sync_error)}</td>
          <td class="py-3.5 px-4 text-right" data-label="Aksi">
            <div class="inline-flex items-center gap-1 justify-end">
              <button type="button" data-oprec-detail="${idEsc}" title="Detail, Seleksi & Penempatan" aria-label="Detail ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary cursor-pointer"><span class="material-symbols-outlined text-[18px]">visibility</span></button>
              <button type="button" data-oprec-hapus="${idEsc}" title="Hapus Data" aria-label="Hapus ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 cursor-pointer"><span class="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          </td>
        </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-oprec-detail]").forEach((btn) => {
      btn.addEventListener("click", () => bukaModalDetailOprec(btn.getAttribute("data-oprec-detail")));
    });
    tbody.querySelectorAll("[data-oprec-hapus]").forEach((btn) => {
      btn.addEventListener("click", () => hapusOprec(btn.getAttribute("data-oprec-hapus")));
    });

    renderKontrolPaginasi("paginasi-oprec", total, hal, (nextHal) => {
      state.halamanOprec = nextHal;
      renderBarisOprec();
    });
  }

  async function bukaModalDetailOprec(id) {
    const p = state.oprec.find((r) => String(r.id) === String(id));
    if (!p) { toast("Data pendaftar OPREC tidak ditemukan.", "gagal"); return; }
    const logs = await muatAuditLogUntukPendaftar("oprec_pengurus", p.id);
    const portofolioAman = urlAmanHttp(p.tautan_portofolio);
    const opsiBidang = Array.from(new Set([
      ...(state.konfigOprec?.daftarBidang || []).map((b) => String(b?.nama || b?.kelompok || "").trim()).filter(Boolean),
      p.bidang_utama,
      p.bidang_cadangan,
    ].filter(Boolean)));

    const overlay = document.createElement("div");
    overlay.id = "modal-detail-oprec";
    overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = `
      <div class="admin-modal-card w-full max-w-2xl bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container">
        <div class="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-surface-container">
          <div>
            <p class="text-[11px] font-bold text-primary uppercase tracking-wider">OPREC Pengurus &bull; ${esc(p.kode_referensi || p.id)}</p>
            <h3 class="text-xl font-bold text-on-surface mt-0.5">${esc(p.nama)}</h3>
            <p class="text-xs text-secondary mt-0.5">${esc(p.program_studi || "-")} &bull; Angkatan ${esc(p.angkatan || "-")} &bull; Daftar ${fmtTgl(p.created_at)}</p>
          </div>
          <button type="button" data-close-modal class="w-11 h-11 rounded-xl hover:bg-surface-container-low text-secondary flex items-center justify-center cursor-pointer" aria-label="Tutup"><span class="material-symbols-outlined">close</span></button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-4">
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">NIM</span><strong class="text-on-surface">${esc(p.nim || "-")}</strong></div>
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">Kontak</span><strong class="text-on-surface">${esc(p.no_wa || "-")} &bull; ${esc(p.email || "-")}</strong></div>
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">Pilihan Awal (Utama)</span><strong class="text-on-surface">${esc(p.bidang_utama || "-")}</strong></div>
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">Pilihan Awal (Cadangan)</span><strong class="text-on-surface">${esc(p.bidang_cadangan || "-")}</strong></div>
        </div>

        <div class="space-y-3 mb-5 text-xs">
          ${p.alasan_memilih ? `<div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container"><p class="font-bold text-secondary uppercase tracking-wider mb-1">Alasan Memilih Bidang / Divisi</p><p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.alasan_memilih)}</p></div>` : ""}
          ${p.motivasi ? `<div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container"><p class="font-bold text-secondary uppercase tracking-wider mb-1">Motivasi Bergabung</p><p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.motivasi)}</p></div>` : ""}
          ${p.kompetensi ? `<div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container"><p class="font-bold text-secondary uppercase tracking-wider mb-1">Kompetensi / Kemampuan</p><p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.kompetensi)}</p></div>` : ""}
          <div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <p class="font-bold text-secondary uppercase tracking-wider mb-1">Pengalaman Organisasi / Kepanitiaan</p>
            <p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.pengalaman || "-")}</p>
          </div>
          <div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <p class="font-bold text-secondary uppercase tracking-wider mb-1">Rencana Kontribusi</p>
            <p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.rencana_kontribusi || "-")}</p>
          </div>
          <div class="p-3.5 rounded-xl bg-surface border border-surface-container flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="font-bold text-secondary uppercase tracking-wider">Dokumen &amp; Portofolio</p>
              <p class="text-secondary mt-0.5">${p.dokumen_path ? "Berkas persyaratan privat tersedia." : (portofolioAman ? "Tautan portofolio terlampir." : "Tidak ada berkas atau tautan.")}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              ${p.dokumen_path ? `<button type="button" id="btn-unduh-dok-oprec" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold cursor-pointer min-h-[44px]"><span class="material-symbols-outlined text-[16px]">download</span>Unduh Berkas</button>` : ""}
              ${portofolioAman ? `<a href="${esc(portofolioAman)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-low border border-surface-container text-xs font-semibold text-on-surface min-h-[44px]"><span class="material-symbols-outlined text-[16px] text-primary">open_in_new</span>Buka Portofolio</a>` : ""}
            </div>
          </div>
          ${renderJawabanTambahanHtml(p.jawaban_tambahan)}
          <div class="p-3.5 rounded-xl bg-surface border border-surface-container flex flex-wrap items-center justify-between gap-2">
            <div class="space-y-1">
              <p class="font-bold text-secondary uppercase tracking-wider">Status Google Sheets</p>
              <div>${badgeSyncSheets(p.sheets_sync_status, p.sheets_sync_error)}</div>
              ${p.sheets_sync_error ? `<p class="text-[11px] text-error">${esc(p.sheets_sync_error)}</p>` : ""}
            </div>
            <button type="button" id="btn-sync-satu-oprec" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container border border-surface-container text-xs font-semibold text-on-surface cursor-pointer min-h-[44px]">
              <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">sync</span>
              <span>Sinkronkan ke Sheets</span>
            </button>
          </div>
        </div>

        <form id="form-seleksi-oprec" class="space-y-4 pt-4 border-t border-surface-container">
          <h4 class="text-xs font-bold text-on-surface uppercase tracking-wider">Keputusan Seleksi &amp; Penempatan Akhir</h4>
          <p class="text-[11px] text-secondary">Pilihan awal pendaftar bersifat preferensi. Admin dapat menetapkan penempatan akhir yang sama maupun berbeda sesuai hasil seleksi.</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label for="oprec_sel_status" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Hasil / Status Seleksi</label>
              <select id="oprec_sel_status" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                ${STATUS_OPREC_LIST.map((v) => `<option value="${esc(v)}" ${(p.status || "Menunggu") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="oprec_sel_penempatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Penempatan Akhir</label>
              <input type="text" id="oprec_sel_penempatan" list="dl-penempatan-oprec" maxlength="120" value="${esc(p.penempatan_akhir || "")}" placeholder="Bidang / Divisi final" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
              <datalist id="dl-penempatan-oprec">${opsiBidang.map((b) => `<option value="${esc(b)}"></option>`).join("")}</datalist>
            </div>
            <div>
              <label for="oprec_sel_jabatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Jabatan / Posisi (Opsional)</label>
              <input type="text" id="oprec_sel_jabatan" maxlength="120" value="${esc(p.jabatan_penempatan || "")}" placeholder="Mis. Anggota / Sekretaris" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
            <div>
              <label for="oprec_sel_publikasi" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Publikasi</label>
              <select id="oprec_sel_publikasi" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                <option value="draft" ${teksKecil(p.publikasi_status) !== "terbit" ? "selected" : ""}>Draft (Privat Admin)</option>
                <option value="terbit" ${teksKecil(p.publikasi_status) === "terbit" ? "selected" : ""}>Terbit (Siap Diumumkan)</option>
              </select>
            </div>
            <div>
              <label for="oprec_sel_admin" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Administrasi</label>
              <select id="oprec_sel_admin" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                ${["Menunggu", "Lengkap", "Perlu Perbaikan", "Tidak Lolos"].map((v) => `<option value="${esc(v)}" ${(p.status_administrasi || "Menunggu") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="oprec_sel_wawancara" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Wawancara</label>
              <select id="oprec_sel_wawancara" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                ${STATUS_WAWANCARA_LIST.map((v) => `<option value="${esc(v)}" ${(p.status_wawancara || "Belum Dijadwalkan") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="oprec_sel_tahapan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Tahapan Aktif</label>
              <select id="oprec_sel_tahapan" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                ${TAHAPAN_OPREC_LIST.map((v) => `<option value="${esc(v)}" ${(p.tahapan_seleksi || "Administrasi") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="oprec_sel_nilai" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Nilai Seleksi (0-100)</label>
              <input type="number" id="oprec_sel_nilai" min="0" max="100" step="0.5" value="${p.nilai_seleksi !== null && p.nilai_seleksi !== undefined ? esc(p.nilai_seleksi) : ""}" placeholder="Mis. 85" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
            <div>
              <label for="oprec_sel_periode" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Periode</label>
              <input type="text" id="oprec_sel_periode" maxlength="40" value="${esc(p.periode || "")}" placeholder="Mis. 2026/2027" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="oprec_sel_catatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Catatan &amp; Evaluasi Tim Seleksi</label>
              <textarea id="oprec_sel_catatan" rows="2" maxlength="1000" placeholder="Catatan wawancara atau pertimbangan bidang..." class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(p.catatan_admin || "")}</textarea>
            </div>
            <div>
              <label for="oprec_sel_catatan_internal" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Catatan Internal (Tidak Dipublikasikan)</label>
              <textarea id="oprec_sel_catatan_internal" rows="2" maxlength="1000" placeholder="Catatan rahasia panitia seleksi..." class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(p.catatan_internal || "")}</textarea>
            </div>
          </div>

          <details class="rounded-xl border border-surface-container bg-surface/60 overflow-hidden">
            <summary class="px-4 py-3 text-xs font-semibold text-on-surface cursor-pointer min-h-[44px] flex items-center gap-2">
              <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">edit</span>
              <span>Ubah Identitas Pendaftar</span>
            </summary>
            <div class="p-4 pt-3 border-t border-surface-container grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface-container-lowest">
              <div><label for="oprec_edit_nama" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Nama Lengkap</label><input type="text" id="oprec_edit_nama" value="${esc(p.nama || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="oprec_edit_nim" class="block text-[11px] font-semibold text-secondary uppercase mb-1">NIM</label><input type="text" id="oprec_edit_nim" value="${esc(p.nim || "")}" maxlength="32" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="oprec_edit_prodi" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Program Studi</label><input type="text" id="oprec_edit_prodi" value="${esc(p.program_studi || "")}" maxlength="100" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="oprec_edit_angkatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Angkatan</label><input type="text" id="oprec_edit_angkatan" value="${esc(p.angkatan || "")}" maxlength="16" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="oprec_edit_wa" class="block text-[11px] font-semibold text-secondary uppercase mb-1">No. WhatsApp</label><input type="text" id="oprec_edit_wa" value="${esc(p.no_wa || "")}" maxlength="24" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="oprec_edit_email" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Email</label><input type="email" id="oprec_edit_email" value="${esc(p.email || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
            </div>
          </details>

          <div class="pt-2">
            <p class="text-[11px] font-bold text-secondary uppercase tracking-wider mb-2">Riwayat Perubahan Status &amp; Audit</p>
            ${renderRiwayatHtml(p.riwayat_status, logs)}
          </div>
          <div class="flex items-center justify-end gap-2 pt-4 border-t border-surface-container">
            <button type="button" data-close-modal class="px-5 py-2.5 rounded-full bg-surface-container text-xs font-semibold text-on-surface cursor-pointer min-h-[44px]">Tutup</button>
            <button type="submit" class="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold cursor-pointer min-h-[44px]">Simpan Hasil Seleksi</button>
          </div>
        </form>
      </div>`;

    document.body.appendChild(overlay);
    const close = pasangModalTutup(overlay);
    overlay.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", close));
    overlay.querySelector("#btn-unduh-dok-oprec")?.addEventListener("click", () => {
      unduhDokumenTunggal("dokumen_rekrutmen", p.dokumen_path, `oprec-${p.bidang_utama}-${p.nama}-${p.nim || p.kode_referensi}`, "oprec_pengurus", p.id, p.nama);
    });
    overlay.querySelector("#btn-sync-satu-oprec")?.addEventListener("click", () => {
      panggilSyncSheets("oprec", "single", p.id);
    });

    overlay.querySelector("#form-seleksi-oprec")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusBaru = overlay.querySelector("#oprec_sel_status").value;
      const penempatanAkhir = overlay.querySelector("#oprec_sel_penempatan").value.trim() || null;
      const jabatanPenempatan = overlay.querySelector("#oprec_sel_jabatan").value.trim() || null;
      const publikasiStatus = overlay.querySelector("#oprec_sel_publikasi").value === "terbit" ? "terbit" : "draft";
      const adminSt = overlay.querySelector("#oprec_sel_admin").value;
      const wawanSt = overlay.querySelector("#oprec_sel_wawancara").value;
      const tahapan = overlay.querySelector("#oprec_sel_tahapan").value;
      const nilaiRaw = overlay.querySelector("#oprec_sel_nilai").value;
      const nilai = nilaiRaw === "" ? null : Math.max(0, Math.min(100, Number(nilaiRaw)));
      const periode = overlay.querySelector("#oprec_sel_periode").value.trim() || null;
      const catatan = overlay.querySelector("#oprec_sel_catatan").value.trim();
      const catatanInternal = overlay.querySelector("#oprec_sel_catatan_internal").value.trim() || null;

      const namaBaru = overlay.querySelector("#oprec_edit_nama").value.trim() || p.nama;
      const nimBaru = overlay.querySelector("#oprec_edit_nim").value.trim() || p.nim;
      const prodiBaru = overlay.querySelector("#oprec_edit_prodi").value.trim() || p.program_studi;
      const angkatanBaru = overlay.querySelector("#oprec_edit_angkatan").value.trim() || p.angkatan;
      const waBaru = overlay.querySelector("#oprec_edit_wa").value.trim() || p.no_wa;
      const emailBaru = overlay.querySelector("#oprec_edit_email").value.trim() || p.email;

      const admin = await ambilEmailAdminSaatIni();
      const infoPenempatan = penempatanAkhir && teksKecil(penempatanAkhir) !== teksKecil(p.bidang_utama)
        ? `Pilihan awal: ${p.bidang_utama || "-"} → Penempatan akhir: ${penempatanAkhir}`
        : (penempatanAkhir ? `Penempatan akhir: ${penempatanAkhir}` : `Tahap: ${tahapan}`);
      const riwayatBaru = susunRiwayatStatus(p.riwayat_status, {
        dari: p.status || "Menunggu",
        ke: statusBaru,
        oleh: admin.email,
        catatan: [infoPenempatan, catatan].filter(Boolean).join(" • "),
      });

      const payloadDasar = {
        nama: namaBaru,
        nim: nimBaru,
        program_studi: prodiBaru,
        angkatan: angkatanBaru,
        no_wa: waBaru,
        email: emailBaru,
        status: statusBaru,
        status_administrasi: adminSt,
        status_wawancara: wawanSt,
        tahapan_seleksi: tahapan,
        nilai_seleksi: nilai,
        periode,
        catatan_admin: catatan,
        riwayat_status: riwayatBaru,
      };
      let { error } = await supabaseClient.from("oprec_pengurus").update({
        ...payloadDasar,
        penempatan_akhir: penempatanAkhir,
        jabatan_penempatan: jabatanPenempatan,
        catatan_internal: catatanInternal,
        publikasi_status: publikasiStatus,
        updated_at: new Date().toISOString(),
        updated_by: admin.id,
      }).eq("id", p.id);

      if (error && apakahKolomBelumAda(error)) {
        const res30 = await supabaseClient.from("oprec_pengurus").update(payloadDasar).eq("id", p.id);
        error = res30.error;
        if (!error) {
          toast("Seleksi dasar tersimpan. Jalankan migrasi tahap 32 untuk menyimpan penempatan akhir & publikasi.", "info");
        } else if (apakahKolomBelumAda(error)) {
          const resFallback = await supabaseClient.from("oprec_pengurus").update({ status: statusBaru }).eq("id", p.id);
          error = resFallback.error;
          if (!error) toast("Status utama tersimpan. Jalankan migrasi tahap 30 & 32 untuk fitur lengkap.", "info");
        }
      }

      if (error) { toast("Gagal menyimpan seleksi OPREC.", "gagal"); return; }
      await catatLogPendaftaran({
        jenis: "oprec_pengurus",
        pendaftarId: p.id,
        namaPendaftar: namaBaru,
        aksi: "ubah_seleksi",
        ringkasan: `Status: ${statusBaru} (${publikasiStatus}) • ${infoPenempatan}${nilai !== null ? " • Nilai: " + nilai : ""}`,
      });
      toast(`Seleksi & penempatan OPREC ${namaBaru} diperbarui.`, "sukses");
      close();
      await muatTabelOprec();
    });
  }

  function hapusOprec(id) {
    const p = state.oprec.find((r) => String(r.id) === String(id));
    if (!p) return;
    const lakukanHapus = async () => {
      const { error } = await supabaseClient.from("oprec_pengurus").delete().eq("id", p.id);
      if (error) { toast("Gagal menghapus data pendaftar OPREC.", "gagal"); return; }
      if (p.dokumen_path) {
        try { await supabaseClient.storage.from("dokumen_rekrutmen").remove([p.dokumen_path]); } catch (_) {}
      }
      await catatLogPendaftaran({
        jenis: "oprec_pengurus",
        pendaftarId: p.id,
        namaPendaftar: p.nama,
        aksi: "hapus_pendaftar",
        ringkasan: `Menghapus data OPREC ${p.nama} (${p.kode_referensi || p.nim || ""})`,
      });
      toast(`Data OPREC ${p.nama} dihapus.`, "sukses");
      await muatTabelOprec();
    };
    if (typeof tampilkanModalKonfirmasi === "function") {
      tampilkanModalKonfirmasi({
        judul: "Hapus Pendaftar OPREC?",
        pesan: `Data calon pengurus "${p.nama}" (${p.bidang_utama || "-"}) akan dihapus permanen. Pastikan Anda sudah mengekspor arsip bila diperlukan.`,
        teksKonfirmasi: "Ya, Hapus Permanen",
        teksBatal: "Batal",
        tipe: "danger",
        ikon: "delete_forever",
        onKonfirmasi: lakukanHapus,
      });
    } else {
      lakukanHapus();
    }
  }

  async function eksporOprec(format) {
    const filtered = filterPendaftarOprec(state.oprec, state.filterOprec);
    if (!filtered.length) { toast("Tidak ada data OPREC untuk diunduh sesuai filter.", "gagal"); return; }
    const rows = susunBarisEksporOprec(filtered);
    const suffix = [
      state.filterOprec.bidang !== "semua" ? HimpalubiExport.sanitasiNamaFile(state.filterOprec.bidang) : null,
      state.filterOprec.periode !== "semua" ? HimpalubiExport.sanitasiNamaFile(state.filterOprec.periode) : null,
      state.filterOprec.status !== "semua" ? HimpalubiExport.sanitasiNamaFile(state.filterOprec.status) : null,
    ].filter(Boolean).join("-");
    const baseName = `oprec-pengurus${suffix ? "-" + suffix : ""}-${tanggalStamp()}`;

    const kolomEksporOprec = ekstrakKolomDinamis(filtered, KOLOM_OPREC_EKSPOR);
    if (format === "xlsx") {
      eksporKeExcel(`${baseName}.xlsx`, "OPREC Pengurus", kolomEksporOprec, rows);
    } else if (format === "csv") {
      HimpalubiExport.unduhBlob(HimpalubiExport.buatCsvString(kolomEksporOprec, rows), `${baseName}.csv`, "text/csv;charset=utf-8");
    } else if (format === "pdf") {
      const kolomPdf = ["No", "Kode Referensi", "Nama", "NIM", "Bidang Utama", "Periode", "Tahapan Seleksi", "Nilai Seleksi", "Status Seleksi"];
      const pdf = HimpalubiExport.buatPdfBytes({
        judul: "Laporan Open Recruitment (OPREC) Pengurus",
        subjudul: "HIMPALUBI UNIPAR - Seleksi Calon Pengurus",
        meta: [
          `Total: ${rows.length} pendaftar`,
          `Bidang: ${state.filterOprec.bidang}`,
          `Periode: ${state.filterOprec.periode}`,
          `Status: ${state.filterOprec.status}`,
        ],
        kolom: kolomPdf,
        baris: rows,
      });
      HimpalubiExport.unduhBlob(pdf, `${baseName}.pdf`, "application/pdf");
    } else if (format === "zip") {
      const entries = [];
      const manifest = ["ARSIP DOKUMEN OPREC PENGURUS HIMPALUBI", `Tanggal: ${tanggalStamp()}`, ""];
      let jmlFile = 0;
      for (const p of filtered) {
        const folder = `oprec-pengurus/${HimpalubiExport.sanitasiNamaFile(p.bidang_utama || "umum")}/${HimpalubiExport.sanitasiNamaFile(p.nama)}-${HimpalubiExport.sanitasiNamaFile(p.nim || p.kode_referensi || p.id)}`;
        if (p.dokumen_path) {
          const blob = await downloadBlobDariStorage("dokumen_rekrutmen", p.dokumen_path);
          if (blob) {
            const buf = new Uint8Array(await blob.arrayBuffer());
            const ext = ekstensiDariPath(p.dokumen_path, "pdf");
            entries.push({ name: `${folder}/berkas-persyaratan.${ext}`, data: buf });
            manifest.push(`[BERKAS] ${p.nama} (${p.bidang_utama}) -> ${folder}/berkas-persyaratan.${ext}`);
            jmlFile += 1;
          }
        } else {
          manifest.push(`[INFO] ${p.nama} (${p.bidang_utama}) - Belum ada file unggahan${p.tautan_portofolio ? " | Portofolio: " + p.tautan_portofolio : ""}`);
        }
      }
      if (!jmlFile) {
        toast("Belum ada file dokumen fisik terunggah pada pendaftar OPREC yang dipilih.", "info");
        return;
      }
      entries.push({ name: "oprec-pengurus/RINGKASAN_BERKAS.txt", data: manifest.join("\r\n") });
      HimpalubiExport.unduhBlob(HimpalubiExport.buatZipBytes(entries), `dokumen-${baseName}.zip`, "application/zip");
    }

    await catatLogPendaftaran({
      jenis: "oprec_pengurus",
      aksi: `ekspor_${format}`,
      ringkasan: `Mengunduh ${rows.length} data OPREC (${format.toUpperCase()})`,
    });
    toast(`${rows.length} data OPREC diunduh (${format.toUpperCase()}).`, "sukses");
  }

  function pasangEventOprec() {
    const bind = (id, key) => {
      document.getElementById(id)?.addEventListener("change", (e) => {
        state.filterOprec[key] = e.target.value;
        state.halamanOprec = 1;
        renderBarisOprec();
      });
    };
    bind("filter-oprec-bidang", "bidang");
    bind("filter-oprec-periode", "periode");
    bind("filter-oprec-status", "status");
    bind("urut-oprec", "urut");
    document.getElementById("cari-oprec")?.addEventListener("input", (e) => {
      state.filterOprec.kata = e.target.value;
      state.halamanOprec = 1;
      renderBarisOprec();
    });
    document.getElementById("btn-oprec-xlsx")?.addEventListener("click", () => eksporOprec("xlsx"));
    document.getElementById("btn-oprec-csv")?.addEventListener("click", () => eksporOprec("csv"));
    document.getElementById("btn-oprec-pdf")?.addEventListener("click", () => eksporOprec("pdf"));
    document.getElementById("btn-oprec-zip")?.addEventListener("click", () => eksporOprec("zip"));
  }

  // ================= 3. MANAJEMEN PENDAFTARAN KEPANITIAAN =================

  async function muatTabelKepanitiaan(page) {
    const tbody = document.getElementById("tabel-kepanitiaan");
    if (!tbody) return;
    if (page) state.halamanKepanitiaan = page;

    const infoSql = document.getElementById("kepanitiaan-tabel-info-sql");
    tbody.innerHTML = `<tr><td colspan="6" class="py-6 px-4 text-center text-secondary text-xs">Memuat data pendaftaran kepanitiaan...</td></tr>`;

    const { data, error } = await supabaseClient
      .from("pendaftaran_kepanitiaan")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      if (apakahTabelBelumAda(error)) {
        state.kepanitiaanTersedia = false;
        state.kepanitiaan = [];
        infoSql?.classList.remove("hidden");
        renderGrupKegiatanKepanitiaan();
        tbody.innerHTML = `<tr><td colspan="6" class="py-8 px-4 text-center text-secondary text-xs">Tabel <code>pendaftaran_kepanitiaan</code> belum aktif di Supabase. Jalankan berkas <code>sql/migrasi_tahap30_pemisahan_pendaftaran_admin.sql</code> di SQL Editor Supabase untuk mengelola pendaftar panitia per kegiatan.</td></tr>`;
        renderKontrolPaginasi("paginasi-kepanitiaan", 0, 1, () => {});
        perbaruiBadgeDanRingkasan();
        return;
      }
      tbody.innerHTML = `<tr><td colspan="6" class="py-6 px-4 text-center text-error text-xs">Gagal memuat data kepanitiaan.</td></tr>`;
      return;
    }

    state.kepanitiaanTersedia = true;
    infoSql?.classList.add("hidden");
    state.kepanitiaan = data || [];

    isiSelectOpsi(document.getElementById("filter-panitia-kegiatan"), ekstrakNilaiUnik(state.kepanitiaan, (r) => r.kegiatan), "Semua kegiatan", state.filterKepanitiaan.kegiatan);
    isiSelectOpsi(document.getElementById("filter-panitia-divisi"), ekstrakNilaiUnik(state.kepanitiaan, (r) => r.divisi_utama), "Semua sie", state.filterKepanitiaan.divisi);
    isiSelectOpsi(document.getElementById("filter-panitia-periode"), ekstrakNilaiUnik(state.kepanitiaan, (r) => periodeBaris(r)), "Semua periode", state.filterKepanitiaan.periode);

    renderGrupKegiatanKepanitiaan();
    renderBarisKepanitiaan();
    renderStatSyncSheets("kepanitiaan", state.kepanitiaan, state.konfigKepanitiaan?.sheetsTerakhirSinkron);
    perbaruiBadgeDanRingkasan();
  }

  function renderGrupKegiatanKepanitiaan() {
    const box = document.getElementById("grup-kegiatan-kepanitiaan");
    if (!box) return;
    const groups = kelompokkanKepanitiaanPerKegiatan(state.kepanitiaan);
    if (!groups.length) {
      box.innerHTML = `<p class="text-xs text-secondary">Pengelompokan otomatis akan muncul setelah ada pendaftar kepanitiaan pada tiap kegiatan.</p>`;
      return;
    }

    const aktif = teksKecil(state.filterKepanitiaan.kegiatan);
    box.innerHTML = `
      <button type="button" data-pilih-grup-kegiatan="semua" class="admin-event-chip ${aktif === "semua" ? "is-active" : ""}">
        <span>Semua Kegiatan</span>
        <strong>${state.kepanitiaan.length}</strong>
      </button>
      ${groups.map((g) => `
        <button type="button" data-pilih-grup-kegiatan="${esc(g.kegiatan)}" class="admin-event-chip ${aktif === teksKecil(g.kegiatan) ? "is-active" : ""}">
          <span class="truncate max-w-[14rem]">${esc(g.kegiatan)}</span>
          <strong>${g.total}</strong>
        </button>`).join("")}`;

    box.querySelectorAll("[data-pilih-grup-kegiatan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-pilih-grup-kegiatan") || "semua";
        state.filterKepanitiaan.kegiatan = val;
        const sel = document.getElementById("filter-panitia-kegiatan");
        if (sel) sel.value = val;
        state.halamanKepanitiaan = 1;
        renderGrupKegiatanKepanitiaan();
        renderBarisKepanitiaan();
      });
    });
  }

  function renderBarisKepanitiaan() {
    const tbody = document.getElementById("tabel-kepanitiaan");
    if (!tbody) return;
    const filtered = urutkanPendaftar(filterPendaftarKepanitiaan(state.kepanitiaan, state.filterKepanitiaan), state.filterKepanitiaan.urut);
    const total = filtered.length;
    const statEl = document.getElementById("stat-kepanitiaan-ringkas");
    if (statEl) {
      const m = filtered.filter((x) => !apakahStatusFinalPublik(x.status || "Menunggu")).length;
      const d = filtered.filter((x) => teksKecil(x.status) === "diterima").length;
      statEl.textContent = `${total} pendaftar ditampilkan (${m} menunggu/proses, ${d} diterima)`;
    }

    if (!total) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-8 px-4 text-center text-secondary text-xs">${state.kepanitiaan.length ? "Tidak ada pendaftar kepanitiaan sesuai filter." : "Belum ada pendaftar kepanitiaan yang masuk."}</td></tr>`;
      renderKontrolPaginasi("paginasi-kepanitiaan", 0, 1, () => {});
      return;
    }

    const totalHal = Math.max(1, Math.ceil(total / state.perHalaman));
    const hal = Math.min(Math.max(1, state.halamanKepanitiaan), totalHal);
    state.halamanKepanitiaan = hal;
    const slice = filtered.slice((hal - 1) * state.perHalaman, hal * state.perHalaman);

    tbody.innerHTML = slice.map((p) => {
      const idEsc = esc(p.id);
      const pindah = Boolean(p.penempatan_akhir && teksKecil(p.penempatan_akhir) !== teksKecil(p.divisi_utama));
      return `
        <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
          <td class="py-3.5 px-4 font-semibold text-on-surface" data-label="Nama & Kode">
            <div>${esc(p.nama)}</div>
            <div class="text-[11px] font-normal text-secondary">${esc(p.kode_referensi || "")}${p.nim ? " • " + esc(p.nim) : ""}</div>
            <div class="text-[11px] font-normal text-secondary">${fmtTgl(p.created_at)}</div>
          </td>
          <td class="py-3.5 px-4 text-xs text-on-surface" data-label="Kegiatan & Pilihan Awal">
            <div class="font-semibold">${esc(p.kegiatan || "-")}</div>
            <div class="text-[11px] text-secondary">${esc(p.divisi_utama || "-")}${p.divisi_cadangan ? " / Cad: " + esc(p.divisi_cadangan) : ""}</div>
          </td>
          <td class="py-3.5 px-4 text-xs text-on-surface" data-label="Penempatan Akhir (Sie)">
            ${p.penempatan_akhir
              ? `<div class="font-semibold text-on-surface">${esc(p.penempatan_akhir)}</div>
                 ${p.jabatan_penempatan ? `<div class="text-[11px] text-secondary">${esc(p.jabatan_penempatan)}</div>` : ""}
                 ${pindah ? `<span class="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-primary border border-rose-200">Dipindahkan</span>` : ""}`
              : `<span class="text-secondary italic">Belum ditentukan</span>`}
          </td>
          <td class="py-3.5 px-4" data-label="Status & Publikasi">
            <div class="flex flex-col items-start gap-1">
              ${badgeStatusRekrutmen(p.status || "Menunggu")}
              ${badgePublikasi(p.publikasi_status)}
            </div>
          </td>
          <td class="py-3.5 px-4" data-label="Sync Sheets">${badgeSyncSheets(p.sheets_sync_status, p.sheets_sync_error)}</td>
          <td class="py-3.5 px-4 text-right" data-label="Aksi">
            <div class="inline-flex items-center gap-1 justify-end">
              <button type="button" data-panitia-detail="${idEsc}" title="Detail, Penerimaan & Penempatan Sie" aria-label="Detail ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary cursor-pointer"><span class="material-symbols-outlined text-[18px]">visibility</span></button>
              <button type="button" data-panitia-hapus="${idEsc}" title="Hapus Data" aria-label="Hapus ${esc(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 cursor-pointer"><span class="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          </td>
        </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-panitia-detail]").forEach((btn) => {
      btn.addEventListener("click", () => bukaModalDetailKepanitiaan(btn.getAttribute("data-panitia-detail")));
    });
    tbody.querySelectorAll("[data-panitia-hapus]").forEach((btn) => {
      btn.addEventListener("click", () => hapusKepanitiaan(btn.getAttribute("data-panitia-hapus")));
    });

    renderKontrolPaginasi("paginasi-kepanitiaan", total, hal, (nextHal) => {
      state.halamanKepanitiaan = nextHal;
      renderBarisKepanitiaan();
    });
  }

  async function bukaModalDetailKepanitiaan(id) {
    const p = state.kepanitiaan.find((r) => String(r.id) === String(id));
    if (!p) { toast("Data pendaftar kepanitiaan tidak ditemukan.", "gagal"); return; }
    const logs = await muatAuditLogUntukPendaftar("kepanitiaan", p.id);
    const sieSaran = Array.from(new Set([
      ...(typeof HimpalubiRekrutmen !== "undefined" && state.konfigKepanitiaan
        ? HimpalubiRekrutmen.ambilSieUntukKegiatan(state.konfigKepanitiaan, p.kegiatan)
        : []),
      p.divisi_utama,
      p.divisi_cadangan,
    ].filter(Boolean)));

    const overlay = document.createElement("div");
    overlay.id = "modal-detail-kepanitiaan";
    overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = `
      <div class="admin-modal-card w-full max-w-2xl bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container">
        <div class="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-surface-container">
          <div>
            <p class="text-[11px] font-bold text-primary uppercase tracking-wider">Kepanitiaan &bull; ${esc(p.kode_referensi || p.id)}</p>
            <h3 class="text-xl font-bold text-on-surface mt-0.5">${esc(p.nama)}</h3>
            <p class="text-xs text-secondary mt-0.5">${esc(p.kegiatan || "-")} &bull; Daftar ${fmtTgl(p.created_at)}</p>
          </div>
          <button type="button" data-close-modal class="w-11 h-11 rounded-xl hover:bg-surface-container-low text-secondary flex items-center justify-center cursor-pointer" aria-label="Tutup"><span class="material-symbols-outlined">close</span></button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-4">
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">NIM / Prodi</span><strong class="text-on-surface">${esc(p.nim || "-")} &bull; ${esc(p.program_studi || "-")} (${esc(p.angkatan || "-")})</strong></div>
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">Kontak</span><strong class="text-on-surface">${esc(p.no_wa || "-")} &bull; ${esc(p.email || "-")}</strong></div>
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">Pilihan Awal (Sie Utama)</span><strong class="text-on-surface">${esc(p.divisi_utama || "-")}</strong></div>
          <div class="p-3 rounded-xl bg-surface border border-surface-container"><span class="text-secondary block">Pilihan Awal (Sie Cadangan)</span><strong class="text-on-surface">${esc(p.divisi_cadangan || "-")}</strong></div>
        </div>

        <div class="space-y-3 mb-5 text-xs">
          ${p.alasan_memilih ? `<div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container"><p class="font-bold text-secondary uppercase tracking-wider mb-1">Alasan Memilih Sie</p><p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.alasan_memilih)}</p></div>` : ""}
          <div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <p class="font-bold text-secondary uppercase tracking-wider mb-1">Motivasi &amp; Kontribusi</p>
            <p class="text-on-surface whitespace-pre-line leading-relaxed">${esc(p.motivasi || "-")}</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-3.5 rounded-xl bg-surface border border-surface-container">
              <p class="font-bold text-secondary uppercase tracking-wider mb-1">Pengalaman</p>
              <p class="text-on-surface whitespace-pre-line">${esc(p.pengalaman || "-")}</p>
            </div>
            <div class="p-3.5 rounded-xl bg-surface border border-surface-container">
              <p class="font-bold text-secondary uppercase tracking-wider mb-1">Ketersediaan &amp; Aksesibilitas</p>
              <p class="text-on-surface">${esc(p.ketersediaan || "-")}</p>
              ${p.catatan_aksesibilitas ? `<p class="text-secondary mt-1">Catatan: ${esc(p.catatan_aksesibilitas)}</p>` : ""}
            </div>
          </div>
          ${renderJawabanTambahanHtml(p.jawaban_tambahan)}
          ${p.dokumen_path ? `
            <div class="p-3.5 rounded-xl bg-surface border border-surface-container flex items-center justify-between gap-2 flex-wrap">
              <div><p class="font-bold text-secondary uppercase tracking-wider">Dokumen Persyaratan</p><p class="text-secondary">Berkas privat tersedia untuk diunduh.</p></div>
              <button type="button" id="btn-unduh-dok-panitia" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold cursor-pointer min-h-[44px]"><span class="material-symbols-outlined text-[16px]">download</span>Unduh Berkas</button>
            </div>` : ""}
          <div class="p-3.5 rounded-xl bg-surface border border-surface-container flex flex-wrap items-center justify-between gap-2">
            <div class="space-y-1">
              <p class="font-bold text-secondary uppercase tracking-wider">Status Google Sheets</p>
              <div>${badgeSyncSheets(p.sheets_sync_status, p.sheets_sync_error)}</div>
              ${p.sheets_sync_error ? `<p class="text-[11px] text-error">${esc(p.sheets_sync_error)}</p>` : ""}
            </div>
            <button type="button" id="btn-sync-satu-panitia" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container border border-surface-container text-xs font-semibold text-on-surface cursor-pointer min-h-[44px]">
              <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">sync</span>
              <span>Sinkronkan ke Sheets</span>
            </button>
          </div>
        </div>

        <form id="form-status-panitia" class="space-y-4 pt-4 border-t border-surface-container">
          <h4 class="text-xs font-bold text-on-surface uppercase tracking-wider">Keputusan Penerimaan &amp; Penempatan Sie Akhir</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label for="panitia_sel_status" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Penerimaan</label>
              <select id="panitia_sel_status" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                ${STATUS_PANITIA_LIST.map((v) => `<option value="${esc(v)}" ${(p.status || "Menunggu") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="panitia_sel_penempatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Penempatan Akhir (Sie)</label>
              <input type="text" id="panitia_sel_penempatan" list="dl-penempatan-panitia" maxlength="120" value="${esc(p.penempatan_akhir || "")}" placeholder="Sie final" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
              <datalist id="dl-penempatan-panitia">${sieSaran.map((s) => `<option value="${esc(s)}"></option>`).join("")}</datalist>
            </div>
            <div>
              <label for="panitia_sel_jabatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Peran / Posisi (Opsional)</label>
              <input type="text" id="panitia_sel_jabatan" maxlength="120" value="${esc(p.jabatan_penempatan || "")}" placeholder="Mis. Koordinator / Anggota" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
            <div>
              <label for="panitia_sel_publikasi" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Publikasi</label>
              <select id="panitia_sel_publikasi" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                <option value="draft" ${teksKecil(p.publikasi_status) !== "terbit" ? "selected" : ""}>Draft (Privat Admin)</option>
                <option value="terbit" ${teksKecil(p.publikasi_status) === "terbit" ? "selected" : ""}>Terbit (Siap Diumumkan)</option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label for="panitia_sel_periode" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Periode</label>
              <input type="text" id="panitia_sel_periode" maxlength="40" value="${esc(p.periode || "")}" placeholder="Mis. 2026/2027" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="panitia_sel_catatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Catatan Koordinator Kegiatan</label>
              <textarea id="panitia_sel_catatan" rows="2" maxlength="1000" placeholder="Catatan penempatan sie atau arahan rapat perdana..." class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(p.catatan_admin || "")}</textarea>
            </div>
            <div>
              <label for="panitia_sel_catatan_internal" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Catatan Internal (Tidak Dipublikasikan)</label>
              <textarea id="panitia_sel_catatan_internal" rows="2" maxlength="1000" placeholder="Catatan rahasia panitia..." class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(p.catatan_internal || "")}</textarea>
            </div>
          </div>

          <details class="rounded-xl border border-surface-container bg-surface/60 overflow-hidden">
            <summary class="px-4 py-3 text-xs font-semibold text-on-surface cursor-pointer min-h-[44px] flex items-center gap-2">
              <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">edit</span>
              <span>Ubah Identitas Pendaftar</span>
            </summary>
            <div class="p-4 pt-3 border-t border-surface-container grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface-container-lowest">
              <div><label for="panitia_edit_nama" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Nama Lengkap</label><input type="text" id="panitia_edit_nama" value="${esc(p.nama || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="panitia_edit_nim" class="block text-[11px] font-semibold text-secondary uppercase mb-1">NIM</label><input type="text" id="panitia_edit_nim" value="${esc(p.nim || "")}" maxlength="32" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="panitia_edit_prodi" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Program Studi</label><input type="text" id="panitia_edit_prodi" value="${esc(p.program_studi || "")}" maxlength="100" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="panitia_edit_angkatan" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Angkatan</label><input type="text" id="panitia_edit_angkatan" value="${esc(p.angkatan || "")}" maxlength="16" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="panitia_edit_wa" class="block text-[11px] font-semibold text-secondary uppercase mb-1">No. WhatsApp</label><input type="text" id="panitia_edit_wa" value="${esc(p.no_wa || "")}" maxlength="24" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
              <div><label for="panitia_edit_email" class="block text-[11px] font-semibold text-secondary uppercase mb-1">Email</label><input type="email" id="panitia_edit_email" value="${esc(p.email || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]"></div>
            </div>
          </details>

          <div>
            <p class="text-[11px] font-bold text-secondary uppercase tracking-wider mb-2">Riwayat Status &amp; Audit</p>
            ${renderRiwayatHtml(p.riwayat_status, logs)}
          </div>
          <div class="flex items-center justify-end gap-2 pt-4 border-t border-surface-container">
            <button type="button" data-close-modal class="px-5 py-2.5 rounded-full bg-surface-container text-xs font-semibold text-on-surface cursor-pointer min-h-[44px]">Tutup</button>
            <button type="submit" class="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold cursor-pointer min-h-[44px]">Simpan Status Panitia</button>
          </div>
        </form>
      </div>`;

    document.body.appendChild(overlay);
    const close = pasangModalTutup(overlay);
    overlay.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", close));
    overlay.querySelector("#btn-unduh-dok-panitia")?.addEventListener("click", () => {
      unduhDokumenTunggal("dokumen_rekrutmen", p.dokumen_path, `panitia-${p.kegiatan}-${p.nama}-${p.nim || p.kode_referensi}`, "kepanitiaan", p.id, p.nama);
    });
    overlay.querySelector("#btn-sync-satu-panitia")?.addEventListener("click", () => {
      panggilSyncSheets("kepanitiaan", "single", p.id);
    });

    overlay.querySelector("#form-status-panitia")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusBaru = overlay.querySelector("#panitia_sel_status").value;
      const penempatanAkhir = overlay.querySelector("#panitia_sel_penempatan").value.trim() || null;
      const jabatanPenempatan = overlay.querySelector("#panitia_sel_jabatan").value.trim() || null;
      const publikasiStatus = overlay.querySelector("#panitia_sel_publikasi").value === "terbit" ? "terbit" : "draft";
      const periode = overlay.querySelector("#panitia_sel_periode").value.trim() || null;
      const catatan = overlay.querySelector("#panitia_sel_catatan").value.trim();
      const catatanInternal = overlay.querySelector("#panitia_sel_catatan_internal").value.trim() || null;

      const namaBaru = overlay.querySelector("#panitia_edit_nama").value.trim() || p.nama;
      const nimBaru = overlay.querySelector("#panitia_edit_nim").value.trim() || p.nim;
      const prodiBaru = overlay.querySelector("#panitia_edit_prodi").value.trim() || p.program_studi;
      const angkatanBaru = overlay.querySelector("#panitia_edit_angkatan").value.trim() || p.angkatan;
      const waBaru = overlay.querySelector("#panitia_edit_wa").value.trim() || p.no_wa;
      const emailBaru = overlay.querySelector("#panitia_edit_email").value.trim() || p.email;

      const admin = await ambilEmailAdminSaatIni();
      const infoPenempatan = penempatanAkhir && teksKecil(penempatanAkhir) !== teksKecil(p.divisi_utama)
        ? `Pilihan awal: ${p.divisi_utama || "-"} → Penempatan akhir: ${penempatanAkhir}`
        : (penempatanAkhir ? `Penempatan akhir: ${penempatanAkhir}` : "");
      const riwayatBaru = susunRiwayatStatus(p.riwayat_status, {
        dari: p.status || "Menunggu",
        ke: statusBaru,
        oleh: admin.email,
        catatan: [infoPenempatan, catatan].filter(Boolean).join(" • "),
      });

      const payloadDasar = {
        nama: namaBaru,
        nim: nimBaru,
        program_studi: prodiBaru,
        angkatan: angkatanBaru,
        no_wa: waBaru,
        email: emailBaru,
        status: statusBaru,
        periode,
        catatan_admin: catatan,
        riwayat_status: riwayatBaru,
      };
      let { error } = await supabaseClient.from("pendaftaran_kepanitiaan").update({
        ...payloadDasar,
        penempatan_akhir: penempatanAkhir,
        jabatan_penempatan: jabatanPenempatan,
        catatan_internal: catatanInternal,
        publikasi_status: publikasiStatus,
        updated_at: new Date().toISOString(),
        updated_by: admin.id,
      }).eq("id", p.id);

      if (error && apakahKolomBelumAda(error)) {
        const res30 = await supabaseClient.from("pendaftaran_kepanitiaan").update(payloadDasar).eq("id", p.id);
        error = res30.error;
        if (!error) {
          toast("Status dasar tersimpan. Jalankan migrasi tahap 32 untuk menyimpan penempatan akhir & publikasi.", "info");
        } else if (apakahKolomBelumAda(error)) {
          const resFallback = await supabaseClient.from("pendaftaran_kepanitiaan").update({ status: statusBaru }).eq("id", p.id);
          error = resFallback.error;
          if (!error) toast("Status utama tersimpan. Jalankan migrasi tahap 30 & 32 untuk fitur lengkap.", "info");
        }
      }

      if (error) { toast("Gagal menyimpan status kepanitiaan.", "gagal"); return; }
      await catatLogPendaftaran({
        jenis: "kepanitiaan",
        pendaftarId: p.id,
        namaPendaftar: namaBaru,
        aksi: "ubah_status",
        ringkasan: `${p.kegiatan}: ${statusBaru} (${publikasiStatus})${infoPenempatan ? " • " + infoPenempatan : ""}`,
      });
      toast(`Status & penempatan kepanitiaan ${namaBaru} diperbarui.`, "sukses");
      close();
      await muatTabelKepanitiaan();
    });
  }

  function hapusKepanitiaan(id) {
    const p = state.kepanitiaan.find((r) => String(r.id) === String(id));
    if (!p) return;
    const lakukanHapus = async () => {
      const { error } = await supabaseClient.from("pendaftaran_kepanitiaan").delete().eq("id", p.id);
      if (error) { toast("Gagal menghapus data pendaftar kepanitiaan.", "gagal"); return; }
      if (p.dokumen_path) {
        try { await supabaseClient.storage.from("dokumen_rekrutmen").remove([p.dokumen_path]); } catch (_) {}
      }
      await catatLogPendaftaran({
        jenis: "kepanitiaan",
        pendaftarId: p.id,
        namaPendaftar: p.nama,
        aksi: "hapus_pendaftar",
        ringkasan: `Menghapus pendaftar panitia ${p.nama} (${p.kegiatan})`,
      });
      toast(`Data kepanitiaan ${p.nama} dihapus.`, "sukses");
      await muatTabelKepanitiaan();
    };
    if (typeof tampilkanModalKonfirmasi === "function") {
      tampilkanModalKonfirmasi({
        judul: "Hapus Pendaftar Kepanitiaan?",
        pesan: `Data "${p.nama}" pada kegiatan "${p.kegiatan || "-"}" akan dihapus permanen. Pastikan arsip sudah diunduh bila diperlukan.`,
        teksKonfirmasi: "Ya, Hapus Permanen",
        teksBatal: "Batal",
        tipe: "danger",
        ikon: "delete_forever",
        onKonfirmasi: lakukanHapus,
      });
    } else {
      lakukanHapus();
    }
  }

  async function eksporKepanitiaan(format) {
    const filtered = filterPendaftarKepanitiaan(state.kepanitiaan, state.filterKepanitiaan);
    if (!filtered.length) { toast("Tidak ada data kepanitiaan untuk diunduh sesuai filter.", "gagal"); return; }
    const rows = susunBarisEksporKepanitiaan(filtered);
    const suffix = [
      state.filterKepanitiaan.kegiatan !== "semua" ? HimpalubiExport.sanitasiNamaFile(state.filterKepanitiaan.kegiatan).slice(0, 32) : null,
      state.filterKepanitiaan.divisi !== "semua" ? HimpalubiExport.sanitasiNamaFile(state.filterKepanitiaan.divisi) : null,
      state.filterKepanitiaan.status !== "semua" ? HimpalubiExport.sanitasiNamaFile(state.filterKepanitiaan.status) : null,
    ].filter(Boolean).join("-");
    const baseName = `pendaftaran-kepanitiaan${suffix ? "-" + suffix : ""}-${tanggalStamp()}`;

    const kolomEksporPanitia = ekstrakKolomDinamis(filtered, KOLOM_PANITIA_EKSPOR);
    if (format === "xlsx") {
      eksporKeExcel(`${baseName}.xlsx`, "Kepanitiaan", kolomEksporPanitia, rows);
    } else if (format === "csv") {
      HimpalubiExport.unduhBlob(HimpalubiExport.buatCsvString(kolomEksporPanitia, rows), `${baseName}.csv`, "text/csv;charset=utf-8");
    } else if (format === "pdf") {
      const kolomPdf = ["No", "Kode Referensi", "Kegiatan", "Nama", "NIM", "Sie Utama", "Status Penerimaan", "Waktu Daftar (WIB)"];
      const pdf = HimpalubiExport.buatPdfBytes({
        judul: "Laporan Pendaftaran Kepanitiaan",
        subjudul: "HIMPALUBI UNIPAR - Rekap Per Kegiatan & Sie",
        meta: [
          `Total: ${rows.length} pendaftar`,
          `Kegiatan: ${state.filterKepanitiaan.kegiatan}`,
          `Sie: ${state.filterKepanitiaan.divisi}`,
          `Status: ${state.filterKepanitiaan.status}`,
        ],
        kolom: kolomPdf,
        baris: rows,
      });
      HimpalubiExport.unduhBlob(pdf, `${baseName}.pdf`, "application/pdf");
    } else if (format === "zip") {
      const entries = [];
      const manifest = ["ARSIP DOKUMEN PENDAFTARAN KEPANITIAAN HIMPALUBI", `Tanggal: ${tanggalStamp()}`, ""];
      let jmlFile = 0;
      for (const p of filtered) {
        if (!p.dokumen_path) continue;
        const blob = await downloadBlobDariStorage("dokumen_rekrutmen", p.dokumen_path);
        if (blob) {
          const buf = new Uint8Array(await blob.arrayBuffer());
          const ext = ekstensiDariPath(p.dokumen_path, "pdf");
          const folder = `kepanitiaan/${HimpalubiExport.sanitasiNamaFile(p.kegiatan || "umum")}/${HimpalubiExport.sanitasiNamaFile(p.divisi_utama || "umum")}/${HimpalubiExport.sanitasiNamaFile(p.nama)}-${HimpalubiExport.sanitasiNamaFile(p.nim || p.kode_referensi || p.id)}`;
          entries.push({ name: `${folder}/berkas-persyaratan.${ext}`, data: buf });
          manifest.push(`[OK] ${p.kegiatan} | ${p.nama} -> ${folder}/berkas-persyaratan.${ext}`);
          jmlFile += 1;
        }
      }
      if (!jmlFile) {
        toast("Belum ada berkas dokumen fisik yang diunggah pada data kepanitiaan terpilih.", "info");
        return;
      }
      entries.push({ name: "kepanitiaan/RINGKASAN_BERKAS.txt", data: manifest.join("\r\n") });
      HimpalubiExport.unduhBlob(HimpalubiExport.buatZipBytes(entries), `dokumen-${baseName}.zip`, "application/zip");
    }

    await catatLogPendaftaran({
      jenis: "kepanitiaan",
      aksi: `ekspor_${format}`,
      ringkasan: `Mengunduh ${rows.length} data kepanitiaan (${format.toUpperCase()})`,
    });
    toast(`${rows.length} data kepanitiaan diunduh (${format.toUpperCase()}).`, "sukses");
  }

  function pasangEventKepanitiaan() {
    const bind = (id, key) => {
      document.getElementById(id)?.addEventListener("change", (e) => {
        state.filterKepanitiaan[key] = e.target.value;
        state.halamanKepanitiaan = 1;
        if (key === "kegiatan") renderGrupKegiatanKepanitiaan();
        renderBarisKepanitiaan();
      });
    };
    bind("filter-panitia-kegiatan", "kegiatan");
    bind("filter-panitia-divisi", "divisi");
    bind("filter-panitia-periode", "periode");
    bind("filter-panitia-status", "status");
    bind("urut-kepanitiaan", "urut");
    document.getElementById("cari-kepanitiaan")?.addEventListener("input", (e) => {
      state.filterKepanitiaan.kata = e.target.value;
      state.halamanKepanitiaan = 1;
      renderBarisKepanitiaan();
    });
    document.getElementById("btn-panitia-xlsx")?.addEventListener("click", () => eksporKepanitiaan("xlsx"));
    document.getElementById("btn-panitia-csv")?.addEventListener("click", () => eksporKepanitiaan("csv"));
    document.getElementById("btn-panitia-pdf")?.addEventListener("click", () => eksporKepanitiaan("pdf"));
    document.getElementById("btn-panitia-zip")?.addEventListener("click", () => eksporKepanitiaan("zip"));
  }

  // ================= 4. EDITOR DINAMIS & FORM BUILDER OPREC & KEPANITIAAN =================

  function renderJawabanTambahanHtml(jawabanObj) {
    if (!jawabanObj || typeof jawabanObj !== "object") return "";
    const entries = Object.entries(jawabanObj).filter(([k, v]) => k && v !== null && v !== undefined && String(v).trim() !== "");
    if (!entries.length) return "";
    return `
      <div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container space-y-2">
        <p class="font-bold text-secondary uppercase tracking-wider">Jawaban Pertanyaan Tambahan</p>
        <dl class="space-y-1.5">
          ${entries.map(([k, v]) => `
            <div class="p-2.5 rounded-lg bg-surface-container-lowest border border-surface-container/80">
              <dt class="text-[11px] font-semibold text-secondary">${esc(k)}</dt>
              <dd class="text-xs text-on-surface whitespace-pre-line mt-0.5">${esc(v)}</dd>
            </div>`).join("")}
        </dl>
      </div>`;
  }

  function tombolAksiRepeater(jenis, idx, total) {
    return `
      <div class="inline-flex items-center gap-1 shrink-0">
        <button type="button" data-act="up" data-kind="${esc(jenis)}" data-idx="${idx}" ${idx === 0 ? "disabled" : ""} aria-label="Pindah ke atas" class="w-9 h-9 rounded-lg border border-surface-container bg-surface-container-lowest hover:bg-surface-container-low disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"><span class="material-symbols-outlined text-[16px]">arrow_upward</span></button>
        <button type="button" data-act="down" data-kind="${esc(jenis)}" data-idx="${idx}" ${idx >= total - 1 ? "disabled" : ""} aria-label="Pindah ke bawah" class="w-9 h-9 rounded-lg border border-surface-container bg-surface-container-lowest hover:bg-surface-container-low disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"><span class="material-symbols-outlined text-[16px]">arrow_downward</span></button>
        <button type="button" data-act="del" data-kind="${esc(jenis)}" data-idx="${idx}" aria-label="Hapus item" class="w-9 h-9 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-error flex items-center justify-center cursor-pointer"><span class="material-symbols-outlined text-[16px]">delete</span></button>
      </div>`;
  }

  function ikatAksiRepeater(container, list, onChange) {
    if (!container) return;
    container.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const act = btn.getAttribute("data-act");
        const idx = Number(btn.getAttribute("data-idx"));
        if (Number.isNaN(idx) || idx < 0 || idx >= list.length) return;
        if (act === "del") {
          list.splice(idx, 1);
        } else if (act === "up" && idx > 0) {
          const tmp = list[idx - 1];
          list[idx - 1] = list[idx];
          list[idx] = tmp;
        } else if (act === "down" && idx < list.length - 1) {
          const tmp = list[idx + 1];
          list[idx + 1] = list[idx];
          list[idx] = tmp;
        }
        onChange();
      });
    });
  }

  function renderFormBuilderList(containerId, list, kindPrefix, onChange) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs text-secondary italic p-3 rounded-xl border border-dashed border-surface-container bg-surface/50">Belum ada pertanyaan tambahan. Klik "Tambah Pertanyaan" untuk menambahkan kolom formulir kustom.</p>`;
      return;
    }

    const tipeOpsi = HimpalubiRekrutmen.TIPE_FIELD_FORM || [];
    wrap.innerHTML = list.map((f, idx) => {
      const butuhOpsi = ["select", "radio", "checkbox"].includes(f.tipe);
      return `
        <div class="rounded-xl border border-surface-container bg-surface/70 p-4 space-y-3" data-fb-idx="${idx}">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold">${idx + 1}</span>
              <span class="text-xs font-bold text-on-surface">${esc(f.label || "Pertanyaan Baru")}</span>
              <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-container text-secondary">${f.wajib ? "Wajib" : "Opsional"}</span>
            </div>
            ${tombolAksiRepeater(kindPrefix, idx, list.length)}
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div class="md:col-span-2">
              <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Pertanyaan / Nama Kolom</label>
              <input type="text" data-fb="label" value="${esc(f.label || "")}" maxlength="140" placeholder="Mis. Tautan Portofolio Desain" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Tipe Input</label>
              <select data-fb="tipe" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
                ${tipeOpsi.map((t) => `<option value="${esc(t.value)}" ${f.tipe === t.value ? "selected" : ""}>${esc(t.label)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Placeholder (Opsional)</label>
              <input type="text" data-fb="placeholder" value="${esc(f.placeholder || "")}" maxlength="160" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Ketentuan / Petunjuk Singkat</label>
              <input type="text" data-fb="keterangan" value="${esc(f.keterangan || "")}" maxlength="300" placeholder="Mis. Pastikan tautan dapat diakses publik" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>
            <div class="flex items-end">
              <label class="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-surface-container bg-surface-container-lowest text-xs font-semibold text-on-surface cursor-pointer w-full">
                <input type="checkbox" data-fb="wajib" ${f.wajib ? "checked" : ""} class="w-4 h-4 accent-primary">
                <span>Wajib Diisi</span>
              </label>
            </div>
            <div class="md:col-span-3" data-fb-opsi-wrap ${butuhOpsi ? "" : "hidden"}>
              <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Daftar Opsi Pilihan (1 baris per opsi)</label>
              <textarea rows="3" data-fb="opsi" placeholder="Opsi 1&#10;Opsi 2" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface">${esc((Array.isArray(f.opsi) ? f.opsi : []).join("\n"))}</textarea>
            </div>
          </div>
        </div>`;
    }).join("");

    wrap.querySelectorAll("[data-fb-idx]").forEach((row) => {
      const idx = Number(row.getAttribute("data-fb-idx"));
      const item = list[idx];
      row.querySelector('[data-fb="label"]')?.addEventListener("input", (e) => { item.label = e.target.value; });
      row.querySelector('[data-fb="placeholder"]')?.addEventListener("input", (e) => { item.placeholder = e.target.value; });
      row.querySelector('[data-fb="keterangan"]')?.addEventListener("input", (e) => { item.keterangan = e.target.value; });
      row.querySelector('[data-fb="wajib"]')?.addEventListener("change", (e) => { item.wajib = Boolean(e.target.checked); onChange(); });
      row.querySelector('[data-fb="opsi"]')?.addEventListener("input", (e) => {
        item.opsi = HimpalubiRekrutmen.pecahBarisBersih(e.target.value);
      });
      row.querySelector('[data-fb="tipe"]')?.addEventListener("change", (e) => {
        item.tipe = e.target.value;
        onChange();
      });
    });

    ikatAksiRepeater(wrap, list, onChange);
  }

  function renderSimplePairsList(containerId, list, kindPrefix, config, onChange) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs text-secondary italic p-3 rounded-xl border border-dashed border-surface-container bg-surface/50">${esc(config.emptyText)}</p>`;
      return;
    }

    wrap.innerHTML = list.map((item, idx) => `
      <div class="rounded-xl border border-surface-container bg-surface/70 p-3.5 space-y-2.5" data-pair-idx="${idx}">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-on-surface">${esc(config.label)} ${idx + 1}</span>
          ${tombolAksiRepeater(kindPrefix, idx, list.length)}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">${esc(config.titleLabel)}</label>
            <input type="text" data-pair="judul" value="${esc(item.judul || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          ${config.subLabel ? `
            <div>
              <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">${esc(config.subLabel)}</label>
              <input type="text" data-pair="sub" value="${esc(item.sub || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
            </div>` : ""}
          <div class="${config.subLabel ? "md:col-span-2" : ""}">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">${esc(config.bodyLabel)}</label>
            <textarea rows="2" data-pair="isi" maxlength="500" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface">${esc(item.isi || "")}</textarea>
          </div>
        </div>
      </div>`).join("");

    wrap.querySelectorAll("[data-pair-idx]").forEach((row) => {
      const idx = Number(row.getAttribute("data-pair-idx"));
      const item = list[idx];
      row.querySelector('[data-pair="judul"]')?.addEventListener("input", (e) => { item.judul = e.target.value; });
      row.querySelector('[data-pair="sub"]')?.addEventListener("input", (e) => { item.sub = e.target.value; });
      row.querySelector('[data-pair="isi"]')?.addEventListener("input", (e) => { item.isi = e.target.value; });
    });

    ikatAksiRepeater(wrap, list, onChange);
  }

  function renderEditorBidangOprec(list, onChange) {
    const wrap = document.getElementById("editor-bidang-oprec-list");
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs text-secondary italic p-3 rounded-xl border border-dashed border-surface-container bg-surface/50">Belum ada bidang. Klik "Tambah Bidang".</p>`;
      return;
    }
    wrap.innerHTML = list.map((b, idx) => `
      <details class="rounded-xl border border-surface-container bg-surface/70 overflow-hidden" ${idx === 0 ? "open" : ""} data-bidang-idx="${idx}">
        <summary class="px-4 py-3 flex items-center justify-between gap-2 cursor-pointer text-sm font-semibold text-on-surface hover:bg-surface-container-low/70 min-h-[44px]">
          <span class="flex items-center gap-2 min-w-0">
            <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">${idx + 1}</span>
            <span class="truncate">${esc(b.nama || b.kelompok || "Bidang Baru")}</span>
          </span>
          ${tombolAksiRepeater("bidang-oprec", idx, list.length)}
        </summary>
        <div class="p-4 pt-3 border-t border-surface-container grid grid-cols-1 md:grid-cols-2 gap-3 bg-surface-container-lowest">
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Label Singkat (Filter)</label>
            <input type="text" data-bf="kelompok" value="${esc(b.kelompok || "")}" maxlength="40" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Nama Lengkap Bidang</label>
            <input type="text" data-bf="nama" value="${esc(b.nama || "")}" maxlength="90" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div class="md:col-span-2">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Subjudul / Cakupan Peran (Opsional)</label>
            <input type="text" data-bf="peran" value="${esc(b.peran || "")}" maxlength="120" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div class="md:col-span-2">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Deskripsi Bidang</label>
            <textarea rows="2" data-bf="deskripsi" maxlength="800" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(b.deskripsi || "")}</textarea>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Tugas Utama (1 baris per poin)</label>
            <textarea rows="3" data-bf="tugas" maxlength="1200" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc((Array.isArray(b.tugas) ? b.tugas : []).join("\n"))}</textarea>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Kualifikasi (1 baris per poin)</label>
            <textarea rows="3" data-bf="kualifikasi" maxlength="1200" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc((Array.isArray(b.kualifikasi) ? b.kualifikasi : []).join("\n"))}</textarea>
          </div>
        </div>
      </details>`).join("");

    wrap.querySelectorAll("details[data-bidang-idx]").forEach((det) => {
      const idx = Number(det.getAttribute("data-bidang-idx"));
      const item = list[idx];
      det.querySelector('[data-bf="kelompok"]')?.addEventListener("input", (e) => { item.kelompok = e.target.value; });
      det.querySelector('[data-bf="nama"]')?.addEventListener("input", (e) => { item.nama = e.target.value; });
      det.querySelector('[data-bf="peran"]')?.addEventListener("input", (e) => { item.peran = e.target.value; });
      det.querySelector('[data-bf="deskripsi"]')?.addEventListener("input", (e) => { item.deskripsi = e.target.value; });
      det.querySelector('[data-bf="tugas"]')?.addEventListener("input", (e) => { item.tugas = HimpalubiRekrutmen.pecahBarisBersih(e.target.value); });
      det.querySelector('[data-bf="kualifikasi"]')?.addEventListener("input", (e) => { item.kualifikasi = HimpalubiRekrutmen.pecahBarisBersih(e.target.value); });
    });

    ikatAksiRepeater(wrap, list, onChange);
  }

  function renderEditorKegiatanPanitia(list, onChange) {
    const wrap = document.getElementById("editor-kegiatan-panitia-list");
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs text-secondary italic p-3 rounded-xl border border-dashed border-surface-container bg-surface/50">Belum ada kegiatan yang dibuka. Klik "Tambah Kegiatan" untuk menentukan kegiatan kepanitiaan beserta daftar sie-nya.</p>`;
      return;
    }

    wrap.innerHTML = list.map((k, idx) => `
      <details class="rounded-xl border border-surface-container bg-surface/70 overflow-hidden" open data-keg-idx="${idx}">
        <summary class="px-4 py-3 flex items-center justify-between gap-2 cursor-pointer text-sm font-semibold text-on-surface hover:bg-surface-container-low/70 min-h-[44px]">
          <span class="flex items-center gap-2 min-w-0">
            <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">${idx + 1}</span>
            <span class="truncate">${esc(k.nama || "Kegiatan Baru")}</span>
            <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-container text-secondary shrink-0">${esc(HimpalubiRekrutmen.labelStatusKegiatan(k.status))}</span>
          </span>
          ${tombolAksiRepeater("kegiatan-panitia", idx, list.length)}
        </summary>
        <div class="p-4 pt-3 border-t border-surface-container grid grid-cols-1 md:grid-cols-2 gap-3 bg-surface-container-lowest">
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Nama Kegiatan</label>
            <input type="text" data-kf="nama" value="${esc(k.nama || "")}" maxlength="140" placeholder="Mis. Dies Natalis PLB" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Status Pendaftaran Kegiatan</label>
            <select data-kf="status" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
              <option value="dibuka" ${k.status === "dibuka" ? "selected" : ""}>Pendaftaran Dibuka</option>
              <option value="akan-datang" ${k.status === "akan-datang" ? "selected" : ""}>Akan Datang</option>
              <option value="ditutup" ${k.status === "ditutup" ? "selected" : ""}>Ditutup</option>
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Kategori (Opsional)</label>
            <input type="text" data-kf="kategori" value="${esc(k.kategori || "")}" maxlength="80" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Jadwal Pelaksanaan (Opsional)</label>
            <input type="text" data-kf="jadwal" value="${esc(k.jadwal || "")}" maxlength="160" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div class="md:col-span-2">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Lokasi (Opsional)</label>
            <input type="text" data-kf="lokasi" value="${esc(k.lokasi || "")}" maxlength="160" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div class="md:col-span-2">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Deskripsi Kegiatan</label>
            <textarea rows="2" data-kf="ringkasan" maxlength="800" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc(k.ringkasan || "")}</textarea>
          </div>
          <div class="md:col-span-2">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Daftar Sie Khusus Kegiatan Ini (pisahkan dengan koma atau baris baru)</label>
            <textarea rows="2" data-kf="sieList" placeholder="Sie Acara, Sie Humas, Sie PDD, Sie Perlengkapan" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface">${esc((Array.isArray(k.sieList) ? k.sieList : []).join(", "))}</textarea>
            <p class="text-[11px] text-secondary mt-1">Saat pendaftar memilih kegiatan ini di formulir publik, pilihan Sie Utama &amp; Sie Cadangan otomatis mengikuti daftar di atas.</p>
          </div>
        </div>
      </details>`).join("");

    wrap.querySelectorAll("details[data-keg-idx]").forEach((det) => {
      const idx = Number(det.getAttribute("data-keg-idx"));
      const item = list[idx];
      det.querySelector('[data-kf="nama"]')?.addEventListener("input", (e) => { item.nama = e.target.value; });
      det.querySelector('[data-kf="status"]')?.addEventListener("change", (e) => { item.status = e.target.value; onChange(); });
      det.querySelector('[data-kf="kategori"]')?.addEventListener("input", (e) => { item.kategori = e.target.value; });
      det.querySelector('[data-kf="jadwal"]')?.addEventListener("input", (e) => { item.jadwal = e.target.value; });
      det.querySelector('[data-kf="lokasi"]')?.addEventListener("input", (e) => { item.lokasi = e.target.value; });
      det.querySelector('[data-kf="ringkasan"]')?.addEventListener("input", (e) => { item.ringkasan = e.target.value; });
      det.querySelector('[data-kf="sieList"]')?.addEventListener("input", (e) => {
        item.sieList = HimpalubiRekrutmen.pecahKomaAtauBaris(e.target.value);
      });
    });

    ikatAksiRepeater(wrap, list, onChange);
  }

  function renderEditorSiePanitia(list, onChange) {
    const wrap = document.getElementById("editor-sie-panitia-list");
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs text-secondary italic p-3 rounded-xl border border-dashed border-surface-container bg-surface/50">Belum ada rincian sie. Opsional, klik "Tambah Sie" bila ingin menampilkan penjelasan tugas tiap sie di halaman publik.</p>`;
      return;
    }

    wrap.innerHTML = list.map((s, idx) => `
      <div class="rounded-xl border border-surface-container bg-surface/70 p-4 space-y-3" data-sie-idx="${idx}">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-on-surface">${esc(s.nama || `Sie ${idx + 1}`)}</span>
          ${tombolAksiRepeater("sie-panitia", idx, list.length)}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Nama Sie</label>
            <input type="text" data-sf="nama" value="${esc(s.nama || "")}" maxlength="90" placeholder="Mis. Sie Acara" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Deskripsi Singkat</label>
            <input type="text" data-sf="deskripsi" value="${esc(s.deskripsi || "")}" maxlength="600" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
          </div>
          <div class="md:col-span-2">
            <label class="block text-[11px] font-semibold text-secondary uppercase mb-1">Rincian Tugas (1 baris per poin)</label>
            <textarea rows="2" data-sf="tugas" maxlength="1000" class="w-full px-3 py-2 bg-surface-container-lowest rounded-xl border border-surface-container text-xs text-on-surface">${esc((Array.isArray(s.tugas) ? s.tugas : []).join("\n"))}</textarea>
          </div>
        </div>
      </div>`).join("");

    wrap.querySelectorAll("[data-sie-idx]").forEach((row) => {
      const idx = Number(row.getAttribute("data-sie-idx"));
      const item = list[idx];
      row.querySelector('[data-sf="nama"]')?.addEventListener("input", (e) => { item.nama = e.target.value; });
      row.querySelector('[data-sf="deskripsi"]')?.addEventListener("input", (e) => { item.deskripsi = e.target.value; });
      row.querySelector('[data-sf="tugas"]')?.addEventListener("input", (e) => { item.tugas = HimpalubiRekrutmen.pecahBarisBersih(e.target.value); });
    });

    ikatAksiRepeater(wrap, list, onChange);
  }

  function perbaruiBadgeStatusPanel(badgeId, aktif) {
    const el = document.getElementById(badgeId);
    if (!el) return;
    el.textContent = aktif ? "Aktif" : "Nonaktif";
    el.className = aktif
      ? "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary text-on-primary"
      : "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-secondary";
  }

  async function inisialisasiFormKetentuanOprec() {
    const form = document.getElementById("form-ketentuan-oprec");
    if (!form || typeof HimpalubiRekrutmen === "undefined") return;

    const draft = { manfaat: [], tahapan: [], daftarBidang: [], formFields: [] };

    const renderAllLists = () => {
      renderSimplePairsList("editor-manfaat-oprec-list", draft.manfaat, "manfaat-oprec", {
        label: "Manfaat",
        titleLabel: "Judul Manfaat / Tujuan",
        bodyLabel: "Keterangan Singkat",
        emptyText: "Belum ada tujuan atau manfaat yang ditambahkan.",
      }, renderAllLists);
      renderSimplePairsList("editor-tahapan-oprec-list", draft.tahapan, "tahapan-oprec", {
        label: "Tahap",
        titleLabel: "Judul Tahapan",
        subLabel: "Jadwal / Keterangan Waktu",
        bodyLabel: "Penjelasan Tahapan",
        emptyText: "Belum ada tahapan seleksi yang ditambahkan.",
      }, renderAllLists);
      renderEditorBidangOprec(draft.daftarBidang, renderAllLists);
      renderFormBuilderList("editor-form-oprec-list", draft.formFields, "fb-oprec", renderAllLists);
    };

    const perbaruiBadgePublikasi = (badgeId, terbit) => {
      const el = document.getElementById(badgeId);
      if (!el) return;
      el.textContent = terbit ? "Dipublikasikan" : "Draft";
      el.className = terbit
        ? "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
        : "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-secondary";
    };

    const bacaPayloadOprec = () => {
      const aktif = document.getElementById("ket_oprec_aktif")?.value === "true";
      return {
        aktif,
        pesanTutup: document.getElementById("ket_oprec_pesan_tutup")?.value.trim() || "",
        tanggalBuka: inputLokalKeIso(document.getElementById("ket_oprec_buka")?.value || ""),
        tanggalTutup: inputLokalKeIso(document.getElementById("ket_oprec_tutup")?.value || ""),
        cegahDuplikat: document.getElementById("ket_oprec_cegah_duplikat")?.checked !== false,
        izinkanUploadDokumen: document.getElementById("ket_oprec_upload_dok")?.checked === true,
        heroJudul: document.getElementById("ket_oprec_hero_judul")?.value.trim() || "",
        heroLead: document.getElementById("ket_oprec_hero_lead")?.value.trim() || "",
        periode: document.getElementById("ket_oprec_periode")?.value.trim() || "",
        judulTentang: document.getElementById("ket_oprec_judul")?.value.trim() || "",
        deskripsi: document.getElementById("ket_oprec_deskripsi")?.value.trim() || "",
        jadwalRingkas: document.getElementById("ket_oprec_jadwal")?.value.trim() || "",
        ketentuanDokumen: document.getElementById("ket_oprec_dokumen")?.value.trim() || "",
        persyaratan: HimpalubiRekrutmen.pecahBarisBersih(document.getElementById("ket_oprec_persyaratan")?.value || ""),
        infoPengumuman: document.getElementById("ket_oprec_pengumuman")?.value.trim() || "",
        pengumumanTerbit: document.getElementById("pub_oprec_terbit")?.value === "true",
        pengumumanTanggal: inputLokalKeIso(document.getElementById("pub_oprec_tanggal")?.value || ""),
        pengumumanJudul: document.getElementById("pub_oprec_judul")?.value.trim() || "",
        pengumumanPesan: document.getElementById("pub_oprec_pesan")?.value.trim() || "",
        pengumumanTampilKode: document.getElementById("pub_oprec_tampil_kode")?.checked !== false,
        sheetsSinkronAktif: document.getElementById("sheets_oprec_aktif")?.checked === true,
        manfaat: draft.manfaat,
        tahapan: draft.tahapan,
        daftarBidang: draft.daftarBidang,
        formFields: draft.formFields,
      };
    };

    const isiForm = (cfg, sumber) => {
      state.konfigOprec = cfg;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
      setVal("ket_oprec_aktif", cfg.aktif ? "true" : "false");
      setVal("ket_oprec_pesan_tutup", cfg.pesanTutup || "");
      setVal("ket_oprec_buka", isoKeInputLokal(cfg.tanggalBuka));
      setVal("ket_oprec_tutup", isoKeInputLokal(cfg.tanggalTutup));
      setChk("ket_oprec_cegah_duplikat", cfg.cegahDuplikat !== false);
      setChk("ket_oprec_upload_dok", cfg.izinkanUploadDokumen === true);
      setVal("ket_oprec_hero_judul", cfg.heroJudul || "");
      setVal("ket_oprec_hero_lead", cfg.heroLead || "");
      setVal("ket_oprec_periode", cfg.periode || "");
      setVal("ket_oprec_judul", cfg.judulTentang || "");
      setVal("ket_oprec_deskripsi", cfg.deskripsi || "");
      setVal("ket_oprec_jadwal", cfg.jadwalRingkas || "");
      setVal("ket_oprec_dokumen", cfg.ketentuanDokumen || "");
      setVal("ket_oprec_persyaratan", (cfg.persyaratan || []).join("\n"));
      setVal("ket_oprec_pengumuman", cfg.infoPengumuman || "");
      setVal("pub_oprec_terbit", cfg.pengumumanTerbit ? "true" : "false");
      setVal("pub_oprec_tanggal", isoKeInputLokal(cfg.pengumumanTanggal));
      setVal("pub_oprec_judul", cfg.pengumumanJudul || "");
      setVal("pub_oprec_pesan", cfg.pengumumanPesan || "");
      setChk("pub_oprec_tampil_kode", cfg.pengumumanTampilKode !== false);
      setChk("sheets_oprec_aktif", cfg.sheetsSinkronAktif === true);

      draft.manfaat = JSON.parse(JSON.stringify(cfg.manfaat || []));
      draft.tahapan = JSON.parse(JSON.stringify(cfg.tahapan || []));
      draft.daftarBidang = JSON.parse(JSON.stringify(cfg.daftarBidang || HimpalubiRekrutmen.BIDANG_OPREC_KERANGKA));
      draft.formFields = JSON.parse(JSON.stringify(cfg.formFields || []));
      renderAllLists();

      perbaruiBadgeStatusPanel("badge-status-oprec", cfg.aktif);
      perbaruiBadgePublikasi("badge-pub-oprec", cfg.pengumumanTerbit === true);
      renderStatSyncSheets("oprec", state.oprec, cfg.sheetsTerakhirSinkron);
      const badgeDraf = document.getElementById("badge-draf-ketentuan-oprec");
      if (badgeDraf) {
        badgeDraf.textContent = sumber === "supabase" ? "Tersimpan di Server" : (cfg.diperbaruiPada ? "Tersimpan Lokal" : "Kerangka Kosong");
      }
      document.getElementById("oprec-dinamis-info-sql")?.classList.toggle("hidden", sumber === "supabase");
    };

    const simpanOprecConfig = async (pesanSukses) => {
      const payload = bacaPayloadOprec();
      const res = await HimpalubiRekrutmen.simpanKonfigRekrutmen("oprec", payload);
      const selLama = document.getElementById("oprec_aktif");
      if (selLama) selLama.value = payload.aktif ? "true" : "false";
      if (typeof supabaseClient !== "undefined") {
        try { await supabaseClient.from("pengaturan").update({ oprec_aktif: payload.aktif }).eq("id", 1); } catch (_) {}
      }
      isiForm(res.cfg, res.tersimpanServer ? "supabase" : "lokal");
      toast(
        res.tersimpanServer
          ? (res.tanpaKolomTahap32
            ? "Pengaturan dasar tersimpan. Jalankan migrasi tahap 32 untuk kolom jadwal/publikasi/Sheets."
            : pesanSukses)
          : "Pengaturan OPREC Pengurus disimpan lokal (jalankan migrasi tahap 31 & 32 untuk sinkron server).",
        res.tersimpanServer && !res.tanpaKolomTahap32 ? "sukses" : "info"
      );
    };

    const awal = await HimpalubiRekrutmen.muatKonfigRekrutmen("oprec");
    isiForm(awal.cfg, awal.sumber);

    document.getElementById("btn-tambah-manfaat-oprec")?.addEventListener("click", () => {
      draft.manfaat.push({ ikon: "star", judul: "", isi: "" });
      renderAllLists();
    });
    document.getElementById("btn-tambah-tahapan-oprec")?.addEventListener("click", () => {
      draft.tahapan.push({ judul: "", sub: "", isi: "" });
      renderAllLists();
    });
    document.getElementById("btn-tambah-bidang-oprec")?.addEventListener("click", () => {
      draft.daftarBidang.push({ id: `bidang-${Date.now()}`, ikon: "groups", kelompok: "", nama: "", peran: "", deskripsi: "", tugas: [], kualifikasi: [] });
      renderAllLists();
    });
    document.getElementById("btn-tambah-field-oprec")?.addEventListener("click", () => {
      draft.formFields.push({ id: `q-${Date.now()}`, label: "", tipe: "text", wajib: false, placeholder: "", keterangan: "", opsi: [] });
      renderAllLists();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("btn-simpan-ketentuan-oprec");
      if (btn) btn.disabled = true;
      await simpanOprecConfig("Pengaturan OPREC Pengurus disimpan ke server Supabase.");
      if (btn) btn.disabled = false;
    });

    document.getElementById("btn-simpan-pub-oprec")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      await simpanOprecConfig("Pengaturan publikasi hasil OPREC Pengurus diperbarui.");
      btn.disabled = false;
    });
    document.getElementById("btn-pratinjau-pub-oprec")?.addEventListener("click", () => {
      bukaModalPratinjauPublikasi("oprec", state.oprec, bacaPayloadOprec());
    });
    document.getElementById("btn-terbitkan-semua-oprec")?.addEventListener("click", () => terbitkanSemuaFinal("oprec"));
    document.getElementById("sheets_oprec_aktif")?.addEventListener("change", () => {
      void simpanOprecConfig("Status sinkronisasi Google Sheets OPREC Pengurus diperbarui.");
    });
    document.getElementById("btn-sheets-oprec-retry")?.addEventListener("click", () => panggilSyncSheets("oprec", "retry_failed"));
    document.getElementById("btn-sheets-oprec-full")?.addEventListener("click", () => panggilSyncSheets("oprec", "full_sync"));

    document.getElementById("btn-reset-ketentuan-oprec")?.addEventListener("click", () => {
      HimpalubiRekrutmen.hapusKonfigDraf(HimpalubiRekrutmen.STORAGE_KEY_KONFIG_OPREC);
      isiForm(HimpalubiRekrutmen.normalisasiKonfigOprec({}), "lokal");
      toast("Formulir OPREC dikosongkan ke kerangka 7 bidang resmi.", "info");
    });
  }

  async function inisialisasiFormKetentuanKepanitiaan() {
    const form = document.getElementById("form-ketentuan-kepanitiaan");
    if (!form || typeof HimpalubiRekrutmen === "undefined") return;

    const draft = { kegiatan: [], daftarSie: [], mekanisme: [], formFields: [] };

    const renderAllLists = () => {
      renderEditorKegiatanPanitia(draft.kegiatan, renderAllLists);
      renderEditorSiePanitia(draft.daftarSie, renderAllLists);
      renderSimplePairsList("editor-mekanisme-panitia-list", draft.mekanisme, "mek-panitia", {
        label: "Langkah",
        titleLabel: "Judul Langkah",
        bodyLabel: "Penjelasan",
        emptyText: "Belum ada langkah mekanisme penerimaan yang ditambahkan.",
      }, renderAllLists);
      renderFormBuilderList("editor-form-panitia-list", draft.formFields, "fb-panitia", renderAllLists);
    };

    const perbaruiBadgePublikasi = (badgeId, terbit) => {
      const el = document.getElementById(badgeId);
      if (!el) return;
      el.textContent = terbit ? "Dipublikasikan" : "Draft";
      el.className = terbit
        ? "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
        : "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-secondary";
    };

    const bacaPayloadPanitia = () => {
      const aktif = document.getElementById("ket_panitia_aktif")?.value === "true";
      return {
        aktif,
        pesanTutup: document.getElementById("ket_panitia_pesan_tutup")?.value.trim() || "",
        tanggalBuka: inputLokalKeIso(document.getElementById("ket_panitia_buka")?.value || ""),
        tanggalTutup: inputLokalKeIso(document.getElementById("ket_panitia_tutup")?.value || ""),
        cegahDuplikat: document.getElementById("ket_panitia_cegah_duplikat")?.checked !== false,
        izinkanUploadDokumen: document.getElementById("ket_panitia_upload_dok")?.checked === true,
        heroJudul: document.getElementById("ket_panitia_hero_judul")?.value.trim() || "",
        heroLead: document.getElementById("ket_panitia_hero_lead")?.value.trim() || "",
        periode: document.getElementById("ket_panitia_periode")?.value.trim() || "",
        judulKegiatan: document.getElementById("ket_panitia_judul")?.value.trim() || "",
        deskripsi: document.getElementById("ket_panitia_deskripsi")?.value.trim() || "",
        persyaratan: HimpalubiRekrutmen.pecahBarisBersih(document.getElementById("ket_panitia_persyaratan")?.value || ""),
        infoPengumuman: document.getElementById("ket_panitia_pengumuman")?.value.trim() || "",
        pengumumanTerbit: document.getElementById("pub_panitia_terbit")?.value === "true",
        pengumumanTanggal: inputLokalKeIso(document.getElementById("pub_panitia_tanggal")?.value || ""),
        pengumumanJudul: document.getElementById("pub_panitia_judul")?.value.trim() || "",
        pengumumanPesan: document.getElementById("pub_panitia_pesan")?.value.trim() || "",
        pengumumanTampilKode: document.getElementById("pub_panitia_tampil_kode")?.checked !== false,
        sheetsSinkronAktif: document.getElementById("sheets_panitia_aktif")?.checked === true,
        kegiatan: draft.kegiatan,
        daftarSie: draft.daftarSie,
        mekanisme: draft.mekanisme,
        formFields: draft.formFields,
      };
    };

    const isiForm = (cfg, sumber) => {
      state.konfigKepanitiaan = cfg;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
      setVal("ket_panitia_aktif", cfg.aktif ? "true" : "false");
      setVal("ket_panitia_pesan_tutup", cfg.pesanTutup || "");
      setVal("ket_panitia_buka", isoKeInputLokal(cfg.tanggalBuka));
      setVal("ket_panitia_tutup", isoKeInputLokal(cfg.tanggalTutup));
      setChk("ket_panitia_cegah_duplikat", cfg.cegahDuplikat !== false);
      setChk("ket_panitia_upload_dok", cfg.izinkanUploadDokumen === true);
      setVal("ket_panitia_hero_judul", cfg.heroJudul || "");
      setVal("ket_panitia_hero_lead", cfg.heroLead || "");
      setVal("ket_panitia_periode", cfg.periode || "");
      setVal("ket_panitia_judul", cfg.judulKegiatan || "");
      setVal("ket_panitia_deskripsi", cfg.deskripsi || "");
      setVal("ket_panitia_persyaratan", (cfg.persyaratan || []).join("\n"));
      setVal("ket_panitia_pengumuman", cfg.infoPengumuman || "");
      setVal("pub_panitia_terbit", cfg.pengumumanTerbit ? "true" : "false");
      setVal("pub_panitia_tanggal", isoKeInputLokal(cfg.pengumumanTanggal));
      setVal("pub_panitia_judul", cfg.pengumumanJudul || "");
      setVal("pub_panitia_pesan", cfg.pengumumanPesan || "");
      setChk("pub_panitia_tampil_kode", cfg.pengumumanTampilKode !== false);
      setChk("sheets_panitia_aktif", cfg.sheetsSinkronAktif === true);

      draft.kegiatan = JSON.parse(JSON.stringify(cfg.kegiatan || []));
      draft.daftarSie = JSON.parse(JSON.stringify(cfg.daftarSie || []));
      draft.mekanisme = JSON.parse(JSON.stringify(cfg.mekanisme || []));
      draft.formFields = JSON.parse(JSON.stringify(cfg.formFields || []));
      renderAllLists();

      perbaruiBadgeStatusPanel("badge-status-kepanitiaan", cfg.aktif);
      perbaruiBadgePublikasi("badge-pub-panitia", cfg.pengumumanTerbit === true);
      renderStatSyncSheets("kepanitiaan", state.kepanitiaan, cfg.sheetsTerakhirSinkron);
      const badgeDraf = document.getElementById("badge-draf-ketentuan-panitia");
      if (badgeDraf) {
        badgeDraf.textContent = sumber === "supabase" ? "Tersimpan di Server" : (cfg.diperbaruiPada ? "Tersimpan Lokal" : "Kosong");
      }
      document.getElementById("panitia-dinamis-info-sql")?.classList.toggle("hidden", sumber === "supabase");
    };

    const simpanPanitiaConfig = async (pesanSukses) => {
      const payload = bacaPayloadPanitia();
      const res = await HimpalubiRekrutmen.simpanKonfigRekrutmen("kepanitiaan", payload);
      isiForm(res.cfg, res.tersimpanServer ? "supabase" : "lokal");
      toast(
        res.tersimpanServer
          ? (res.tanpaKolomTahap32
            ? "Pengaturan dasar tersimpan. Jalankan migrasi tahap 32 untuk kolom jadwal/publikasi/Sheets."
            : pesanSukses)
          : "Pengaturan kepanitiaan disimpan lokal (jalankan migrasi tahap 31 & 32 untuk sinkron server).",
        res.tersimpanServer && !res.tanpaKolomTahap32 ? "sukses" : "info"
      );
    };

    const awal = await HimpalubiRekrutmen.muatKonfigRekrutmen("kepanitiaan");
    isiForm(awal.cfg, awal.sumber);

    document.getElementById("btn-tambah-kegiatan-panitia")?.addEventListener("click", () => {
      draft.kegiatan.push({ id: `keg-${Date.now()}`, nama: "", status: "dibuka", kategori: "", jadwal: "", lokasi: "", ringkasan: "", sieList: [] });
      renderAllLists();
    });
    document.getElementById("btn-tambah-sie-panitia")?.addEventListener("click", () => {
      draft.daftarSie.push({ id: `sie-${Date.now()}`, nama: "", ikon: "groups", deskripsi: "", tugas: [] });
      renderAllLists();
    });
    document.getElementById("btn-tambah-mekanisme-panitia")?.addEventListener("click", () => {
      draft.mekanisme.push({ judul: "", isi: "" });
      renderAllLists();
    });
    document.getElementById("btn-tambah-field-panitia")?.addEventListener("click", () => {
      draft.formFields.push({ id: `qp-${Date.now()}`, label: "", tipe: "text", wajib: false, placeholder: "", keterangan: "", opsi: [] });
      renderAllLists();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("btn-simpan-ketentuan-panitia");
      if (btn) btn.disabled = true;
      await simpanPanitiaConfig("Pengaturan kepanitiaan disimpan ke server Supabase.");
      if (btn) btn.disabled = false;
    });

    document.getElementById("btn-simpan-pub-panitia")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      await simpanPanitiaConfig("Pengaturan publikasi hasil kepanitiaan diperbarui.");
      btn.disabled = false;
    });
    document.getElementById("btn-pratinjau-pub-panitia")?.addEventListener("click", () => {
      bukaModalPratinjauPublikasi("kepanitiaan", state.kepanitiaan, bacaPayloadPanitia());
    });
    document.getElementById("btn-terbitkan-semua-panitia")?.addEventListener("click", () => terbitkanSemuaFinal("kepanitiaan"));
    document.getElementById("sheets_panitia_aktif")?.addEventListener("change", () => {
      void simpanPanitiaConfig("Status sinkronisasi Google Sheets kepanitiaan diperbarui.");
    });
    document.getElementById("btn-sheets-panitia-retry")?.addEventListener("click", () => panggilSyncSheets("kepanitiaan", "retry_failed"));
    document.getElementById("btn-sheets-panitia-full")?.addEventListener("click", () => panggilSyncSheets("kepanitiaan", "full_sync"));

    document.getElementById("btn-reset-ketentuan-panitia")?.addEventListener("click", () => {
      HimpalubiRekrutmen.hapusKonfigDraf(HimpalubiRekrutmen.STORAGE_KEY_KONFIG_PANITIA);
      isiForm(HimpalubiRekrutmen.normalisasiKonfigKepanitiaan({}), "lokal");
      toast("Pengaturan kepanitiaan dikosongkan.", "info");
    });
  }

  function inisialisasiManajemenPendaftaranTerpisah() {
    pasangEnhancementAnggotaBaru();
    pasangEventOprec();
    pasangEventKepanitiaan();
    inisialisasiFormKetentuanOprec();
    inisialisasiFormKetentuanKepanitiaan();
    void muatDataAnggotaLengkap().then(() => renderFilterClientTabelAnggota());
    void muatTabelOprec(1);
    void muatTabelKepanitiaan(1);
    void muatRingkasanPendaftaranGabungan();
  }

  global.inisialisasiManajemenPendaftaranTerpisah = inisialisasiManajemenPendaftaranTerpisah;
  global.muatTabelOprec = muatTabelOprec;
  global.muatTabelKepanitiaan = muatTabelKepanitiaan;
  global.muatRingkasanPendaftaranGabungan = muatRingkasanPendaftaranGabungan;
})(typeof globalThis !== "undefined" ? globalThis : window);
