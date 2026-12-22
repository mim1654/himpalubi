// =========================================================
// HIMPALUBI: Modul Dinamis OPREC Pengurus & Pendaftaran Kepanitiaan
// Seluruh status aktif/nonaktif, teks informasi, daftar bidang (OPREC),
// daftar kegiatan & sie (Kepanitiaan), serta kolom formulir tambahan
// dikendalikan penuh oleh admin tanpa isi karangan bawaan.
// Terpisah dari formulir Pendaftaran Anggota Baru (pendaftaran.html).
// =========================================================

(function (global) {
  "use strict";

  const REGEX_NIM = /^[A-Za-z0-9]{6,20}$/;
  const REGEX_WA = /^(\+62|62|0)8[0-9]{8,12}$/;
  const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const STORAGE_KEY_OPREC = "himpalubi_draf_oprec_pengurus_v1";
  const STORAGE_KEY_PANITIA = "himpalubi_draf_kepanitiaan_v1";
  const STORAGE_KEY_KONFIG_OPREC = "himpalubi_ketentuan_oprec_draf_v2";
  const STORAGE_KEY_KONFIG_PANITIA = "himpalubi_ketentuan_kepanitiaan_draf_v2";

  const TIPE_FIELD_FORM = [
    { value: "text", label: "Teks Singkat" },
    { value: "textarea", label: "Paragraf / Jawaban Panjang" },
    { value: "select", label: "Pilihan Dropdown" },
    { value: "radio", label: "Pilihan Tunggal (Radio)" },
    { value: "checkbox", label: "Pilihan Ganda (Kotak Centang)" },
    { value: "url", label: "Tautan URL (https://)" },
    { value: "number", label: "Angka" },
    { value: "date", label: "Tanggal" },
  ];

  // Kerangka resmi 7 bidang kepengurusan HIMPALUBI (tanpa deskripsi/tugas karangan)
  const BIDANG_OPREC_KERANGKA = [
    {
      id: "bph",
      kelompok: "BPH",
      nama: "Badan Pengurus Harian (BPH)",
      ikon: "account_balance",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
    {
      id: "it",
      kelompok: "IT",
      nama: "Informasi Teknologi (IT)",
      ikon: "computer",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
    {
      id: "litbang",
      kelompok: "LITBANG",
      nama: "LITBANG",
      ikon: "science",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
    {
      id: "pm",
      kelompok: "PM",
      nama: "Pengabdian Masyarakat (PM)",
      ikon: "volunteer_activism",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
    {
      id: "psda",
      kelompok: "PSDA",
      nama: "Pengembangan Sumber Daya Anggota (PSDA)",
      ikon: "diversity_3",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
    {
      id: "public-relation",
      kelompok: "Public Relation",
      nama: "Public Relation",
      ikon: "handshake",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
    {
      id: "sarpras",
      kelompok: "Sarana dan Prasarana",
      nama: "Sarana dan Prasarana",
      ikon: "inventory_2",
      peran: "",
      deskripsi: "",
      tugas: [],
      kualifikasi: [],
    },
  ];

  const KONFIG_OPREC_KOSONG = {
    aktif: false,
    pesanTutup: "Pendaftaran OPREC Pengurus saat ini belum dibuka.",
    heroJudul: "Open Recruitment Pengurus HIMPALUBI",
    heroLead: "",
    periode: "",
    judulTentang: "",
    deskripsi: "",
    jadwalRingkas: "",
    ketentuanDokumen: "",
    infoPengumuman: "",
    manfaat: [],
    persyaratan: [],
    tahapan: [],
    daftarBidang: BIDANG_OPREC_KERANGKA.map((b) => ({ ...b, tugas: [], kualifikasi: [] })),
    formFields: [],
    tanggalBuka: "",
    tanggalTutup: "",
    cegahDuplikat: true,
    izinkanUploadDokumen: false,
    pengumumanTerbit: false,
    pengumumanTanggal: "",
    pengumumanJudul: "",
    pengumumanPesan: "",
    pengumumanTampilKode: true,
    sheetsSinkronAktif: false,
    sheetsTerakhirSinkron: "",
    diperbaruiPada: "",
  };

  const KONFIG_PANITIA_KOSONG = {
    aktif: false,
    pesanTutup: "Pendaftaran kepanitiaan saat ini belum dibuka.",
    heroJudul: "Pendaftaran Kepanitiaan HIMPALUBI",
    heroLead: "",
    periode: "",
    judulKegiatan: "Kegiatan yang Membuka Pendaftaran Panitia",
    deskripsi: "",
    infoPengumuman: "",
    persyaratan: [],
    mekanisme: [],
    kegiatan: [],
    daftarSie: [],
    formFields: [],
    tanggalBuka: "",
    tanggalTutup: "",
    cegahDuplikat: true,
    izinkanUploadDokumen: false,
    pengumumanTerbit: false,
    pengumumanTanggal: "",
    pengumumanJudul: "",
    pengumumanPesan: "",
    pengumumanTampilKode: true,
    sheetsSinkronAktif: false,
    sheetsTerakhirSinkron: "",
    diperbaruiPada: "",
  };

  function klon(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function pecahBarisBersih(raw) {
    if (Array.isArray(raw)) {
      return raw.map((s) => String(s || "").trim()).filter(Boolean);
    }
    return String(raw || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function pecahKomaAtauBaris(raw) {
    if (Array.isArray(raw)) {
      return raw.map((s) => String(s || "").trim()).filter(Boolean);
    }
    return String(raw || "")
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function slugAman(str, fallback = "item") {
    const s = String(str || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    return s || fallback;
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function urlAman(raw) {
    const teks = String(raw || "").trim();
    if (!teks) return "";
    try {
      const u = new URL(teks);
      if (u.protocol === "https:" || u.protocol === "http:") return u.href;
      return "";
    } catch {
      return "";
    }
  }

  function buatKodeReferensi(prefix, now = Date.now()) {
    const tgl = new Date(now);
    const thn = String(tgl.getFullYear()).slice(-2);
    const bln = String(tgl.getMonth() + 1).padStart(2, "0");
    const hr = String(tgl.getDate()).padStart(2, "0");
    const acak = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${prefix}-${thn}${bln}${hr}-${acak}`;
  }

  function labelStatusKegiatan(status) {
    if (status === "dibuka") return "Pendaftaran Dibuka";
    if (status === "ditutup") return "Ditutup";
    return "Akan Datang";
  }

  function normalisasiTipeField(tipe) {
    const t = String(tipe || "text").trim().toLowerCase();
    const valid = TIPE_FIELD_FORM.some((x) => x.value === t);
    return valid ? t : "text";
  }

  function normalisasiFieldForm(field, idx = 0) {
    const f = field && typeof field === "object" ? field : {};
    const label = String(f.label || "").trim().slice(0, 140);
    const tipe = normalisasiTipeField(f.tipe);
    const id = slugAman(f.id || label, `pertanyaan-${idx + 1}`);
    const opsiRaw = Array.isArray(f.opsi) ? f.opsi : pecahBarisBersih(f.opsi || "");
    const opsi = opsiRaw.map((o) => String(o || "").trim().slice(0, 120)).filter(Boolean);
    return {
      id,
      label: label || `Pertanyaan Tambahan ${idx + 1}`,
      tipe,
      wajib: f.wajib === true,
      placeholder: String(f.placeholder || "").trim().slice(0, 160),
      keterangan: String(f.keterangan || "").trim().slice(0, 300),
      opsi,
    };
  }

  function normalisasiBidangOprec(b, idx = 0) {
    const item = b && typeof b === "object" ? b : {};
    const nama = String(item.nama || item.kelompok || "").trim().slice(0, 90);
    const kelompok = String(item.kelompok || nama || `Bidang ${idx + 1}`).trim().slice(0, 40);
    const matchKerangka = BIDANG_OPREC_KERANGKA.find(
      (k) => k.id === item.id || k.kelompok.toLowerCase() === kelompok.toLowerCase()
    );
    return {
      id: slugAman(item.id || (matchKerangka ? matchKerangka.id : kelompok), `bidang-${idx + 1}`),
      ikon: String(item.ikon || (matchKerangka ? matchKerangka.ikon : "groups")).trim().replace(/[^a-z0-9_]/gi, "") || "groups",
      kelompok,
      nama: nama || kelompok,
      peran: String(item.peran || "").trim().slice(0, 120),
      deskripsi: String(item.deskripsi || "").trim().slice(0, 800),
      tugas: pecahBarisBersih(item.tugas),
      kualifikasi: pecahBarisBersih(item.kualifikasi),
    };
  }

  function normalisasiKegiatanPanitia(k, idx = 0) {
    const item = k && typeof k === "object" ? k : {};
    const statusRaw = String(item.status || "dibuka").trim().toLowerCase();
    const status = statusRaw === "ditutup"
      ? "ditutup"
      : statusRaw.includes("datang")
        ? "akan-datang"
        : "dibuka";
    const nama = String(item.nama || "").trim().slice(0, 140);
    const sieList = pecahKomaAtauBaris(item.sieList || item.sie || []);
    return {
      id: slugAman(item.id || nama, `kegiatan-${idx + 1}`),
      nama: nama || `Kegiatan ${idx + 1}`,
      status,
      statusLabel: labelStatusKegiatan(status),
      kategori: String(item.kategori || "").trim().slice(0, 80),
      jadwal: String(item.jadwal || "").trim().slice(0, 160),
      lokasi: String(item.lokasi || "").trim().slice(0, 160),
      ringkasan: String(item.ringkasan || "").trim().slice(0, 800),
      sieList,
    };
  }

  function normalisasiSiePanitia(s, idx = 0) {
    const item = s && typeof s === "object" ? s : {};
    const nama = String(item.nama || "").trim().slice(0, 90);
    return {
      id: slugAman(item.id || nama, `sie-${idx + 1}`),
      nama: nama || `Sie ${idx + 1}`,
      ikon: String(item.ikon || "groups").trim().replace(/[^a-z0-9_]/gi, "") || "groups",
      deskripsi: String(item.deskripsi || "").trim().slice(0, 600),
      tugas: pecahBarisBersih(item.tugas),
    };
  }

  function normalisasiKonfigOprec(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const dasar = klon(KONFIG_OPREC_KOSONG);
    const daftarBidang = Array.isArray(r.daftarBidang)
      ? r.daftarBidang.filter((x) => x && (x.nama || x.kelompok)).map(normalisasiBidangOprec)
      : dasar.daftarBidang;

    return {
      aktif: r.aktif === true,
      pesanTutup: String(r.pesanTutup || "").trim().slice(0, 500) || dasar.pesanTutup,
      heroJudul: String(r.heroJudul || "").trim().slice(0, 140) || dasar.heroJudul,
      heroLead: String(r.heroLead || "").trim().slice(0, 400),
      periode: String(r.periode || "").trim().slice(0, 80),
      judulTentang: String(r.judulTentang || r.judul || "").trim().slice(0, 160),
      deskripsi: String(r.deskripsi || "").trim().slice(0, 2000),
      jadwalRingkas: String(r.jadwalRingkas || "").trim().slice(0, 800),
      ketentuanDokumen: String(r.ketentuanDokumen || "").trim().slice(0, 800),
      infoPengumuman: String(r.infoPengumuman || "").trim().slice(0, 1200),
      manfaat: Array.isArray(r.manfaat)
        ? r.manfaat.filter((m) => m && (m.judul || m.isi)).map((m) => ({
            ikon: String(m.ikon || "star").trim().replace(/[^a-z0-9_]/gi, "") || "star",
            judul: String(m.judul || "").trim().slice(0, 120),
            isi: String(m.isi || "").trim().slice(0, 400),
          }))
        : [],
      persyaratan: pecahBarisBersih(r.persyaratan),
      tahapan: Array.isArray(r.tahapan)
        ? r.tahapan.filter((t) => t && (t.judul || t.isi)).map((t) => ({
            judul: String(t.judul || "").trim().slice(0, 120),
            sub: String(t.sub || "").trim().slice(0, 120),
            isi: String(t.isi || "").trim().slice(0, 500),
          }))
        : [],
      daftarBidang: daftarBidang.length ? daftarBidang : dasar.daftarBidang,
      formFields: Array.isArray(r.formFields)
        ? r.formFields.filter((f) => f && String(f.label || "").trim()).map(normalisasiFieldForm)
        : [],
      tanggalBuka: String(r.tanggalBuka || r.tanggal_buka || "").trim(),
      tanggalTutup: String(r.tanggalTutup || r.tanggal_tutup || "").trim(),
      cegahDuplikat: r.cegahDuplikat !== false && r.cegah_duplikat !== false,
      izinkanUploadDokumen: r.izinkanUploadDokumen === true || r.izinkan_upload_dokumen === true,
      pengumumanTerbit: r.pengumumanTerbit === true || r.pengumuman_terbit === true,
      pengumumanTanggal: String(r.pengumumanTanggal || r.pengumuman_tanggal || "").trim(),
      pengumumanJudul: String(r.pengumumanJudul || r.pengumuman_judul || "").trim().slice(0, 160),
      pengumumanPesan: String(r.pengumumanPesan || r.pengumuman_pesan || "").trim().slice(0, 1200),
      pengumumanTampilKode: r.pengumumanTampilKode !== false && r.pengumuman_tampil_kode !== false,
      sheetsSinkronAktif: r.sheetsSinkronAktif === true || r.sheets_sinkron_aktif === true,
      sheetsTerakhirSinkron: String(r.sheetsTerakhirSinkron || r.sheets_terakhir_sinkron || "").trim(),
      diperbaruiPada: String(r.diperbaruiPada || ""),
    };
  }

  function normalisasiKonfigKepanitiaan(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const dasar = klon(KONFIG_PANITIA_KOSONG);

    return {
      aktif: r.aktif === true,
      pesanTutup: String(r.pesanTutup || "").trim().slice(0, 500) || dasar.pesanTutup,
      heroJudul: String(r.heroJudul || "").trim().slice(0, 140) || dasar.heroJudul,
      heroLead: String(r.heroLead || "").trim().slice(0, 400),
      periode: String(r.periode || "").trim().slice(0, 80),
      judulKegiatan: String(r.judulKegiatan || r.judul || "").trim().slice(0, 160) || dasar.judulKegiatan,
      deskripsi: String(r.deskripsi || "").trim().slice(0, 2000),
      infoPengumuman: String(r.infoPengumuman || "").trim().slice(0, 1200),
      persyaratan: pecahBarisBersih(r.persyaratan),
      mekanisme: Array.isArray(r.mekanisme)
        ? r.mekanisme.filter((m) => m && (m.judul || m.isi)).map((m) => ({
            judul: String(m.judul || "").trim().slice(0, 120),
            isi: String(m.isi || "").trim().slice(0, 500),
          }))
        : [],
      kegiatan: Array.isArray(r.kegiatan)
        ? r.kegiatan.filter((k) => k && String(k.nama || "").trim()).map(normalisasiKegiatanPanitia)
        : [],
      daftarSie: Array.isArray(r.daftarSie)
        ? r.daftarSie.filter((s) => s && String(s.nama || "").trim()).map(normalisasiSiePanitia)
        : [],
      formFields: Array.isArray(r.formFields)
        ? r.formFields.filter((f) => f && String(f.label || "").trim()).map(normalisasiFieldForm)
        : [],
      tanggalBuka: String(r.tanggalBuka || r.tanggal_buka || "").trim(),
      tanggalTutup: String(r.tanggalTutup || r.tanggal_tutup || "").trim(),
      cegahDuplikat: r.cegahDuplikat !== false && r.cegah_duplikat !== false,
      izinkanUploadDokumen: r.izinkanUploadDokumen === true || r.izinkan_upload_dokumen === true,
      pengumumanTerbit: r.pengumumanTerbit === true || r.pengumuman_terbit === true,
      pengumumanTanggal: String(r.pengumumanTanggal || r.pengumuman_tanggal || "").trim(),
      pengumumanJudul: String(r.pengumumanJudul || r.pengumuman_judul || "").trim().slice(0, 160),
      pengumumanPesan: String(r.pengumumanPesan || r.pengumuman_pesan || "").trim().slice(0, 1200),
      pengumumanTampilKode: r.pengumumanTampilKode !== false && r.pengumuman_tampil_kode !== false,
      sheetsSinkronAktif: r.sheetsSinkronAktif === true || r.sheets_sinkron_aktif === true,
      sheetsTerakhirSinkron: String(r.sheetsTerakhirSinkron || r.sheets_terakhir_sinkron || "").trim(),
      diperbaruiPada: String(r.diperbaruiPada || ""),
    };
  }

  function cekStatusJadwalRekrutmen(cfg, nowMs = Date.now()) {
    if (!cfg || cfg.aktif !== true) {
      return {
        status: "nonaktif",
        bolehDaftar: false,
        pesan: cfg?.pesanTutup || "Pendaftaran saat ini belum dibuka.",
      };
    }
    const bukaMs = cfg.tanggalBuka ? Date.parse(cfg.tanggalBuka) : NaN;
    const tutupMs = cfg.tanggalTutup ? Date.parse(cfg.tanggalTutup) : NaN;
    if (!Number.isNaN(bukaMs) && nowMs < bukaMs) {
      const label = new Date(bukaMs).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
      return {
        status: "belum_dibuka",
        bolehDaftar: false,
        pesan: `Pendaftaran dijadwalkan dibuka pada ${label}.`,
      };
    }
    if (!Number.isNaN(tutupMs) && nowMs > tutupMs) {
      const label = new Date(tutupMs).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
      return {
        status: "ditutup",
        bolehDaftar: false,
        pesan: `Periode pendaftaran telah berakhir pada ${label}.`,
      };
    }
    return { status: "dibuka", bolehDaftar: true, pesan: "" };
  }

  const ALLOWED_DOK_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
  const MAX_DOK_BYTES = 5 * 1024 * 1024;

  function validasiMetadataDokumenRekrutmen(file) {
    if (!file) return { valid: true, kosong: true };
    const size = Number(file.size || 0);
    const type = String(file.type || "").toLowerCase();
    if (!ALLOWED_DOK_MIME.has(type)) {
      return { valid: false, pesan: "Format dokumen harus PDF, JPG, PNG, atau WebP." };
    }
    if (size <= 0 || size > MAX_DOK_BYTES) {
      return { valid: false, pesan: "Ukuran dokumen maksimal 5 MB." };
    }
    return { valid: true, kosong: false };
  }

  function ekstensiDariMime(mime) {
    if (mime === "application/pdf") return "pdf";
    if (mime === "image/png") return "png";
    if (mime === "image/webp") return "webp";
    return "jpg";
  }

  async function cekMagicBytesDokumen(file) {
    const buf = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const type = String(file.type || "").toLowerCase();
    if (type === "application/pdf") {
      return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
    }
    if (type === "image/jpeg") {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (type === "image/png") {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (type === "image/webp") {
      return buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46
        && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50;
    }
    return false;
  }

  async function unggahDokumenRekrutmen(folder, kode, file) {
    const sb = ambilSupabaseClient();
    if (!sb || !file) return { path: null };
    const meta = validasiMetadataDokumenRekrutmen(file);
    if (!meta.valid) return { error: meta.pesan };
    const okBytes = await cekMagicBytesDokumen(file);
    if (!okBytes) return { error: "Isi berkas tidak sesuai dengan format PDF/JPG/PNG/WebP." };
    const safeFolder = folder === "panitia" ? "panitia" : "oprec";
    const ext = ekstensiDariMime(String(file.type || "").toLowerCase());
    const namaFile = `${slugAman(kode, "berkas")}-${Date.now()}.${ext}`;
    const path = `${safeFolder}/${namaFile}`;
    const { error } = await sb.storage.from("dokumen_rekrutmen").upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      return { error: "Gagal mengunggah dokumen persyaratan. Coba ulangi atau pastikan ukuran berkas di bawah 5 MB." };
    }
    return { path };
  }

  function ambilSieUntukKegiatan(cfgPanitia, namaKegiatan) {
    const cfg = normalisasiKonfigKepanitiaan(cfgPanitia);
    const nama = String(namaKegiatan || "").trim().toLowerCase();
    if (nama) {
      const keg = cfg.kegiatan.find((k) => k.nama.toLowerCase() === nama);
      if (keg && Array.isArray(keg.sieList) && keg.sieList.length) {
        return keg.sieList.slice();
      }
    }
    if (Array.isArray(cfg.daftarSie) && cfg.daftarSie.length) {
      return cfg.daftarSie.map((s) => s.nama);
    }
    return [];
  }

  function bacaKonfigDraf(key, normalizer) {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
      if (!raw) return normalizer({});
      const parsed = JSON.parse(raw);
      return normalizer(parsed);
    } catch {
      return normalizer({});
    }
  }

  function simpanKonfigDraf(key, data) {
    try {
      if (typeof localStorage === "undefined") return false;
      localStorage.setItem(key, JSON.stringify({ ...data, diperbaruiPada: new Date().toISOString() }));
      return true;
    } catch {
      return false;
    }
  }

  function hapusKonfigDraf(key) {
    try {
      if (typeof localStorage === "undefined") return false;
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  function bacaKonfigOprecAktif() {
    return bacaKonfigDraf(STORAGE_KEY_KONFIG_OPREC, normalisasiKonfigOprec);
  }

  function bacaKonfigPanitiaAktif() {
    return bacaKonfigDraf(STORAGE_KEY_KONFIG_PANITIA, normalisasiKonfigKepanitiaan);
  }

  function ambilSupabaseClient() {
    if (typeof supabaseClient !== "undefined" && supabaseClient) return supabaseClient;
    if (typeof window !== "undefined" && window.supabaseClient) return window.supabaseClient;
    return null;
  }

  async function muatKonfigRekrutmen(kunci) {
    const isOprec = kunci === "oprec";
    const storageKey = isOprec ? STORAGE_KEY_KONFIG_OPREC : STORAGE_KEY_KONFIG_PANITIA;
    const norm = isOprec ? normalisasiKonfigOprec : normalisasiKonfigKepanitiaan;
    const sb = ambilSupabaseClient();

    if (sb) {
      try {
        let res = await sb
          .from("pengaturan_rekrutmen_dinamis")
          .select("aktif, konfigurasi, updated_at, tanggal_buka, tanggal_tutup, cegah_duplikat, izinkan_upload_dokumen, pengumuman_terbit, pengumuman_tanggal, pengumuman_judul, pengumuman_pesan, pengumuman_tampil_kode, sheets_sinkron_aktif, sheets_terakhir_sinkron")
          .eq("kunci", kunci)
          .maybeSingle();

        if (res.error && /PGRST204|42703|column/i.test(`${res.error.code || ""} ${res.error.message || ""}`)) {
          res = await sb
            .from("pengaturan_rekrutmen_dinamis")
            .select("aktif, konfigurasi, updated_at")
            .eq("kunci", kunci)
            .maybeSingle();
        }

        if (!res.error && res.data) {
          const k = res.data.konfigurasi && typeof res.data.konfigurasi === "object" ? res.data.konfigurasi : {};
          const konfigGabung = {
            ...k,
            aktif: res.data.aktif === true,
            tanggalBuka: res.data.tanggal_buka ?? k.tanggalBuka ?? "",
            tanggalTutup: res.data.tanggal_tutup ?? k.tanggalTutup ?? "",
            cegahDuplikat: res.data.cegah_duplikat ?? k.cegahDuplikat ?? true,
            izinkanUploadDokumen: res.data.izinkan_upload_dokumen ?? k.izinkanUploadDokumen ?? false,
            pengumumanTerbit: res.data.pengumuman_terbit ?? k.pengumumanTerbit ?? false,
            pengumumanTanggal: res.data.pengumuman_tanggal ?? k.pengumumanTanggal ?? "",
            pengumumanJudul: res.data.pengumuman_judul ?? k.pengumumanJudul ?? "",
            pengumumanPesan: res.data.pengumuman_pesan ?? k.pengumumanPesan ?? "",
            pengumumanTampilKode: res.data.pengumuman_tampil_kode ?? k.pengumumanTampilKode ?? true,
            sheetsSinkronAktif: res.data.sheets_sinkron_aktif ?? k.sheetsSinkronAktif ?? false,
            sheetsTerakhirSinkron: res.data.sheets_terakhir_sinkron ?? k.sheetsTerakhirSinkron ?? "",
            diperbaruiPada: res.data.updated_at || "",
          };
          const normalized = norm(konfigGabung);
          return { cfg: normalized, sumber: "supabase" };
        }
      } catch (_) {}
    }

    return { cfg: bacaKonfigDraf(storageKey, norm), sumber: "lokal" };
  }

  async function simpanKonfigRekrutmen(kunci, cfgRaw) {
    const isOprec = kunci === "oprec";
    const storageKey = isOprec ? STORAGE_KEY_KONFIG_OPREC : STORAGE_KEY_KONFIG_PANITIA;
    const norm = isOprec ? normalisasiKonfigOprec : normalisasiKonfigKepanitiaan;
    const cfg = norm(cfgRaw);
    const waktu = new Date().toISOString();
    cfg.diperbaruiPada = waktu;

    // Simpan cache lokal agar langsung terlihat saat pratinjau di perangkat sama
    simpanKonfigDraf(storageKey, cfg);

    const sb = ambilSupabaseClient();
    if (!sb) {
      return { tersimpanServer: false, alasan: "offline", cfg };
    }

    try {
      const sesi = await sb.auth.getSession();
      const userId = sesi?.data?.session?.user?.id || null;
      const { aktif, ...isiKonfig } = cfg;
      const payloadFull = {
        kunci,
        aktif: aktif === true,
        konfigurasi: isiKonfig,
        tanggal_buka: cfg.tanggalBuka ? new Date(cfg.tanggalBuka).toISOString() : null,
        tanggal_tutup: cfg.tanggalTutup ? new Date(cfg.tanggalTutup).toISOString() : null,
        cegah_duplikat: cfg.cegahDuplikat !== false,
        izinkan_upload_dokumen: cfg.izinkanUploadDokumen === true,
        pengumuman_terbit: cfg.pengumumanTerbit === true,
        pengumuman_tanggal: cfg.pengumumanTanggal ? new Date(cfg.pengumumanTanggal).toISOString() : null,
        pengumuman_judul: cfg.pengumumanJudul || null,
        pengumuman_pesan: cfg.pengumumanPesan || null,
        pengumuman_tampil_kode: cfg.pengumumanTampilKode !== false,
        sheets_sinkron_aktif: cfg.sheetsSinkronAktif === true,
        updated_at: waktu,
        updated_by: userId,
      };
      let res = await sb
        .from("pengaturan_rekrutmen_dinamis")
        .upsert(payloadFull, { onConflict: "kunci" });

      if (res.error && /PGRST204|42703|column/i.test(`${res.error.code || ""} ${res.error.message || ""}`)) {
        res = await sb
          .from("pengaturan_rekrutmen_dinamis")
          .upsert({
            kunci,
            aktif: aktif === true,
            konfigurasi: isiKonfig,
            updated_at: waktu,
            updated_by: userId,
          }, { onConflict: "kunci" });
        if (!res.error) return { tersimpanServer: true, tanpaKolomTahap32: true, cfg };
      }

      if (!res.error) {
        return { tersimpanServer: true, cfg };
      }
      return { tersimpanServer: false, alasan: res.error.message || "", cfg };
    } catch (err) {
      return { tersimpanServer: false, alasan: String(err?.message || err || ""), cfg };
    }
  }

  function filterBidangOprec(kelompok, sumberDaftar) {
    const sumber = Array.isArray(sumberDaftar) ? sumberDaftar : BIDANG_OPREC_KERANGKA;
    const k = String(kelompok || "semua").trim().toLowerCase();
    if (!k || k === "semua") return sumber.slice();
    return sumber.filter((b) => String(b.kelompok || "").toLowerCase() === k);
  }

  function filterKegiatanPanitia(status, sumberDaftar) {
    const sumber = Array.isArray(sumberDaftar) ? sumberDaftar : [];
    const s = String(status || "semua").trim().toLowerCase();
    if (!s || s === "semua") return sumber.slice();
    return sumber.filter((k) => k.status === s);
  }

  function validasiJawabanTambahan(fields, rawValues) {
    const daftar = Array.isArray(fields) ? fields : [];
    const sumber = rawValues && typeof rawValues === "object" ? rawValues : {};
    const bersih = {};

    for (let i = 0; i < daftar.length; i++) {
      const f = normalisasiFieldForm(daftar[i], i);
      const valRaw = sumber[f.id];

      if (f.tipe === "checkbox") {
        const arr = Array.isArray(valRaw)
          ? valRaw.map((x) => String(x || "").trim()).filter(Boolean)
          : (valRaw ? [String(valRaw).trim()].filter(Boolean) : []);
        const terfilter = f.opsi.length ? arr.filter((x) => f.opsi.includes(x)) : arr;
        if (f.wajib && terfilter.length === 0) {
          return { valid: false, pesan: `Pertanyaan "${f.label}" wajib dipilih minimal satu opsi.` };
        }
        if (terfilter.length > 0) bersih[f.label] = terfilter.join(", ");
        continue;
      }

      const teks = String(valRaw === null || valRaw === undefined ? "" : valRaw).trim().slice(0, 2000);
      if (f.wajib && !teks) {
        return { valid: false, pesan: `Kolom "${f.label}" wajib diisi.` };
      }
      if (!teks) continue;

      if (f.tipe === "url" && !urlAman(teks)) {
        return { valid: false, pesan: `Kolom "${f.label}" harus berupa tautan yang diawali https:// atau http://.` };
      }
      if (f.tipe === "number" && Number.isNaN(Number(teks))) {
        return { valid: false, pesan: `Kolom "${f.label}" harus berupa angka yang valid.` };
      }
      if ((f.tipe === "select" || f.tipe === "radio") && f.opsi.length && !f.opsi.includes(teks)) {
        return { valid: false, pesan: `Pilihan untuk "${f.label}" tidak sesuai daftar yang tersedia.` };
      }
      bersih[f.label] = teks;
    }

    return { valid: true, bersih };
  }

  function validasiFormOprec(data, formFields = []) {
    const d = data || {};
    if (String(d.honeypot || "").trim() !== "") {
      return { valid: false, pesan: "Permintaan tidak dapat diproses." };
    }
    const nama = String(d.nama || "").trim();
    const nim = String(d.nim || "").trim();
    const prodi = String(d.program_studi || "").trim();
    const angkatan = String(d.angkatan || "").trim();
    const noWa = String(d.no_wa || "").trim().replace(/[\s-]/g, "");
    const email = String(d.email || "").trim();
    const bidang1 = String(d.bidang_utama || "").trim();
    const bidang2 = String(d.bidang_cadangan || "").trim();
    const portofolio = String(d.tautan_portofolio || "").trim();
    const kontribusi = String(d.rencana_kontribusi || "").trim();

    if (nama.length < 2 || nama.length > 100) {
      return { valid: false, pesan: "Nama lengkap wajib diisi (2 sampai 100 karakter)." };
    }
    if (!REGEX_NIM.test(nim)) {
      return { valid: false, pesan: "NIM harus terdiri dari 6 sampai 20 huruf atau angka." };
    }
    if (!prodi || prodi.length > 100) {
      return { valid: false, pesan: "Program studi wajib diisi." };
    }
    if (!angkatan || angkatan.length > 20) {
      return { valid: false, pesan: "Angkatan / semester wajib diisi." };
    }
    if (!REGEX_WA.test(noWa)) {
      return { valid: false, pesan: "Format nomor WhatsApp tidak valid (contoh: 081234567890)." };
    }
    if (!REGEX_EMAIL.test(email) || email.length > 254) {
      return { valid: false, pesan: "Alamat email belum valid." };
    }
    if (!bidang1) {
      return { valid: false, pesan: "Pilih bidang kepengurusan utama terlebih dahulu." };
    }
    if (bidang2 && bidang2 === bidang1) {
      return { valid: false, pesan: "Pilihan bidang kedua harus berbeda dari pilihan utama." };
    }
    if (portofolio && !urlAman(portofolio)) {
      return { valid: false, pesan: "Tautan portofolio harus diawali https:// atau http://." };
    }
    if (kontribusi.length < 10 || kontribusi.length > 2000) {
      return { valid: false, pesan: "Tuliskan ide atau rencana kontribusi minimal 10 karakter." };
    }

    const extra = validasiJawabanTambahan(formFields, d.jawaban_tambahan_raw);
    if (!extra.valid) return extra;

    if (d.setuju !== true) {
      return { valid: false, pesan: "Centang persetujuan seleksi dan kebijakan privasi terlebih dahulu." };
    }

    return {
      valid: true,
      bersih: {
        nama,
        nim,
        program_studi: prodi,
        angkatan,
        no_wa: noWa,
        email,
        bidang_utama: bidang1,
        bidang_cadangan: bidang2 || null,
        pengalaman: String(d.pengalaman || "").trim().slice(0, 1500) || null,
        alasan_memilih: String(d.alasan_memilih || "").trim().slice(0, 1500) || null,
        motivasi: String(d.motivasi || "").trim().slice(0, 1500) || null,
        kompetensi: String(d.kompetensi || "").trim().slice(0, 1000) || null,
        tautan_portofolio: portofolio ? urlAman(portofolio) : null,
        rencana_kontribusi: kontribusi,
        jawaban_tambahan: extra.bersih,
      },
    };
  }

  function validasiFormKepanitiaan(data, formFields = []) {
    const d = data || {};
    if (String(d.honeypot || "").trim() !== "") {
      return { valid: false, pesan: "Permintaan tidak dapat diproses." };
    }
    const kegiatan = String(d.kegiatan || "").trim();
    const nama = String(d.nama || "").trim();
    const nim = String(d.nim || "").trim();
    const prodi = String(d.program_studi || "").trim();
    const angkatan = String(d.angkatan || "").trim();
    const noWa = String(d.no_wa || "").trim().replace(/[\s-]/g, "");
    const email = String(d.email || "").trim();
    const sie1 = String(d.sie_utama || d.divisi_utama || "").trim();
    const sie2 = String(d.sie_cadangan || d.divisi_cadangan || "").trim();
    const motivasi = String(d.motivasi || "").trim();

    if (!kegiatan) {
      return { valid: false, pesan: "Pilih kegiatan yang ingin didaftarkan terlebih dahulu." };
    }
    if (nama.length < 2 || nama.length > 100) {
      return { valid: false, pesan: "Nama lengkap wajib diisi (2 sampai 100 karakter)." };
    }
    if (!REGEX_NIM.test(nim)) {
      return { valid: false, pesan: "NIM harus terdiri dari 6 sampai 20 huruf atau angka." };
    }
    if (!prodi || prodi.length > 100) {
      return { valid: false, pesan: "Program studi wajib diisi." };
    }
    if (!angkatan || angkatan.length > 20) {
      return { valid: false, pesan: "Angkatan wajib diisi." };
    }
    if (!REGEX_WA.test(noWa)) {
      return { valid: false, pesan: "Format nomor WhatsApp tidak valid (contoh: 081234567890)." };
    }
    if (!REGEX_EMAIL.test(email) || email.length > 254) {
      return { valid: false, pesan: "Alamat email belum valid." };
    }
    if (!sie1) {
      return { valid: false, pesan: "Pilih sie kepanitiaan utama terlebih dahulu." };
    }
    if (sie2 && sie2 === sie1) {
      return { valid: false, pesan: "Pilihan sie cadangan harus berbeda dari sie utama." };
    }
    if (motivasi.length < 10 || motivasi.length > 2000) {
      return { valid: false, pesan: "Tuliskan motivasi bergabung sebagai panitia minimal 10 karakter." };
    }

    const extra = validasiJawabanTambahan(formFields, d.jawaban_tambahan_raw);
    if (!extra.valid) return extra;

    if (d.setuju !== true) {
      return { valid: false, pesan: "Centang persetujuan komitmen dan kebijakan privasi terlebih dahulu." };
    }

    return {
      valid: true,
      bersih: {
        kegiatan,
        nama,
        nim,
        program_studi: prodi,
        angkatan,
        no_wa: noWa,
        email,
        // Tetap memakai nama kolom DB yang sudah ada agar kompatibel dengan tabel lama
        divisi_utama: sie1,
        divisi_cadangan: sie2 || null,
        pengalaman: String(d.pengalaman || "").trim().slice(0, 1500) || null,
        alasan_memilih: String(d.alasan_memilih || "").trim().slice(0, 1500) || null,
        ketersediaan: String(d.ketersediaan || "").trim().slice(0, 160) || "Menyesuaikan jadwal rapat",
        catatan_aksesibilitas: String(d.catatan_aksesibilitas || "").trim().slice(0, 500) || null,
        motivasi,
        jawaban_tambahan: extra.bersih,
      },
    };
  }

  function renderFieldDinamisHtml(fields, prefix = "dyn") {
    const daftar = (Array.isArray(fields) ? fields : []).map(normalisasiFieldForm);
    if (!daftar.length) return "";

    const header = `
      <div class="rekrutmen-form-divider">
        <h3>Pertanyaan Tambahan</h3>
        <p>Lengkapi kolom tambahan sesuai ketentuan yang ditetapkan panitia.</p>
      </div>`;

    const body = daftar.map((f, idx) => {
      const domId = `${escapeHtml(prefix)}_${escapeHtml(f.id)}_${idx}`;
      const reqAttr = f.wajib ? " required" : "";
      const reqMark = f.wajib ? ` <span class="rekrutmen-req" aria-hidden="true">*</span><span class="sr-only"> (wajib diisi)</span>` : "";
      const hint = f.keterangan ? `<span class="rekrutmen-hint">${escapeHtml(f.keterangan)}</span>` : "";
      const ph = f.placeholder ? ` placeholder="${escapeHtml(f.placeholder)}"` : "";

      if (f.tipe === "textarea") {
        return `
          <div class="rekrutmen-field rekrutmen-field--full">
            <label for="${domId}">${escapeHtml(f.label)}${reqMark}</label>
            <textarea id="${domId}" name="dyn_${escapeHtml(f.id)}" data-dyn-id="${escapeHtml(f.id)}" rows="3" maxlength="2000"${ph}${reqAttr}></textarea>
            ${hint}
          </div>`;
      }
      if (f.tipe === "select") {
        return `
          <div class="rekrutmen-field rekrutmen-field--full">
            <label for="${domId}">${escapeHtml(f.label)}${reqMark}</label>
            <select id="${domId}" name="dyn_${escapeHtml(f.id)}" data-dyn-id="${escapeHtml(f.id)}"${reqAttr}>
              <option value="">Pilih jawaban...</option>
              ${f.opsi.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("")}
            </select>
            ${hint}
          </div>`;
      }
      if (f.tipe === "radio") {
        return `
          <fieldset class="rekrutmen-field rekrutmen-field--full rekrutmen-field-fieldset" data-dyn-group="${escapeHtml(f.id)}" data-dyn-type="radio">
            <legend>${escapeHtml(f.label)}${reqMark}</legend>
            <div class="rekrutmen-choice-group">
              ${f.opsi.map((o, oIdx) => `
                <label class="rekrutmen-choice-item" for="${domId}_${oIdx}">
                  <input type="radio" id="${domId}_${oIdx}" name="dyn_${escapeHtml(f.id)}" value="${escapeHtml(o)}"${oIdx === 0 && f.wajib ? " required" : ""}>
                  <span>${escapeHtml(o)}</span>
                </label>`).join("")}
            </div>
            ${hint}
          </fieldset>`;
      }
      if (f.tipe === "checkbox") {
        return `
          <fieldset class="rekrutmen-field rekrutmen-field--full rekrutmen-field-fieldset" data-dyn-group="${escapeHtml(f.id)}" data-dyn-type="checkbox">
            <legend>${escapeHtml(f.label)}${reqMark}</legend>
            <div class="rekrutmen-choice-group">
              ${f.opsi.map((o, oIdx) => `
                <label class="rekrutmen-choice-item" for="${domId}_${oIdx}">
                  <input type="checkbox" id="${domId}_${oIdx}" name="dyn_${escapeHtml(f.id)}" value="${escapeHtml(o)}">
                  <span>${escapeHtml(o)}</span>
                </label>`).join("")}
            </div>
            ${hint}
          </fieldset>`;
      }

      const inputType = f.tipe === "url" ? "url" : f.tipe === "number" ? "number" : f.tipe === "date" ? "date" : "text";
      return `
        <div class="rekrutmen-field rekrutmen-field--full">
          <label for="${domId}">${escapeHtml(f.label)}${reqMark}</label>
          <input type="${inputType}" id="${domId}" name="dyn_${escapeHtml(f.id)}" data-dyn-id="${escapeHtml(f.id)}" maxlength="500"${ph}${reqAttr}>
          ${hint}
        </div>`;
    }).join("");

    return header + body;
  }

  function kumpulkanJawabanDinamis(form, fields) {
    const out = {};
    if (!form || !Array.isArray(fields)) return out;
    for (let i = 0; i < fields.length; i++) {
      const f = normalisasiFieldForm(fields[i], i);
      if (f.tipe === "checkbox") {
        const checked = Array.from(form.querySelectorAll(`input[type="checkbox"][name="dyn_${CSS.escape(f.id)}"]:checked`)).map((el) => el.value);
        out[f.id] = checked;
      } else if (f.tipe === "radio") {
        const selected = form.querySelector(`input[type="radio"][name="dyn_${CSS.escape(f.id)}"]:checked`);
        out[f.id] = selected ? selected.value : "";
      } else {
        const el = form.querySelector(`[data-dyn-id="${CSS.escape(f.id)}"]`);
        out[f.id] = el ? el.value : "";
      }
    }
    return out;
  }

  function simpanDrafLokal(key, item) {
    try {
      const lama = JSON.parse(localStorage.getItem(key) || "[]");
      const list = Array.isArray(lama) ? lama : [];
      list.unshift(item);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 10)));
      return true;
    } catch {
      return false;
    }
  }

  async function kirimKeSupabaseJikaSiap(namaTabel, payload) {
    const sb = ambilSupabaseClient();
    if (!sb) {
      return { tersimpanServer: false };
    }
    try {
      let res = await sb.from(namaTabel).insert(payload);
      if (!res.error) return { tersimpanServer: true };

      const code = String(res.error.code || "");
      const msg = `${code} ${res.error.message || ""}`;
      if (code === "23505" || /sudah terdaftar|duplicate key/i.test(msg)) {
        return {
          tersimpanServer: false,
          duplikat: true,
          alasan: res.error.message || "NIM ini sudah terdaftar pada periode atau kegiatan yang sama.",
        };
      }

      // Bila kolom tambahan tahap 31/32 belum dimigrasi di DB lama, coba ulang dengan kolom dasar
      if (/PGRST204|42703|column/i.test(msg)) {
        const {
          jawaban_tambahan: _a,
          alasan_memilih: _b,
          motivasi: _c,
          kompetensi: _d,
          dokumen_path: _e,
          publikasi_status: _f,
          sheets_sync_status: _g,
          ...kolomDasar
        } = payload;
        if (namaTabel === "pendaftaran_kepanitiaan" && payload.motivasi) {
          kolomDasar.motivasi = payload.motivasi;
        }
        res = await sb.from(namaTabel).insert(kolomDasar);
        if (!res.error) return { tersimpanServer: true, tanpaKolomDinamis: true };
      }
      return { tersimpanServer: false, alasan: res.error.message || "" };
    } catch {
      return { tersimpanServer: false };
    }
  }

  function salinTeksKeClipboard(teks, btn) {
    const labelAwal = btn ? btn.textContent : "";
    const selesai = () => {
      if (!btn) return;
      btn.textContent = "Ringkasan Disalin";
      setTimeout(() => {
        btn.textContent = labelAwal || "Salin Ringkasan";
      }, 2200);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(teks).then(selesai).catch(() => {});
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = teks;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      selesai();
    } catch (_) {}
    document.body.removeChild(ta);
  }

  function tampilkanPesanStatus(el, tipe, judul, detail, ringkasanTeks) {
    if (!el) return;
    el.hidden = false;
    el.className = `rekrutmen-alert rekrutmen-alert--${tipe}`;
    const ikon = tipe === "success" ? "check_circle" : tipe === "info" ? "inventory" : "error";
    el.innerHTML = `
      <div class="rekrutmen-alert__head">
        <span class="material-symbols-outlined" aria-hidden="true">${ikon}</span>
        <strong>${escapeHtml(judul)}</strong>
      </div>
      <p class="rekrutmen-alert__text">${escapeHtml(detail)}</p>
      ${ringkasanTeks ? `
        <div class="rekrutmen-alert__actions">
          <button type="button" class="rekrutmen-btn-outline" data-salin-ringkasan="1">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span>
            <span>Salin Ringkasan Pendaftaran</span>
          </button>
        </div>
      ` : ""}
    `;
    const btnSalin = el.querySelector("[data-salin-ringkasan]");
    if (btnSalin && ringkasanTeks) {
      btnSalin.addEventListener("click", () => salinTeksKeClipboard(ringkasanTeks, btnSalin));
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function setTampilElemen(id, tampil) {
    const el = document.getElementById(id);
    if (el) el.hidden = !tampil;
  }

  function renderBannerStatusTutup(bannerId, aktif, judul, pesan) {
    const el = document.getElementById(bannerId);
    if (!el) return;
    if (aktif) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.innerHTML = `
      <div class="rekrutmen-container rekrutmen-container--narrow">
        <article class="rekrutmen-closed-card" role="status">
          <div class="rekrutmen-closed-card__icon" aria-hidden="true">
            <span class="material-symbols-outlined">event_busy</span>
          </div>
          <span class="rekrutmen-status-pill">Pendaftaran Belum Dibuka</span>
          <h2>${escapeHtml(judul)}</h2>
          <p>${escapeHtml(pesan)}</p>
          <div class="rekrutmen-closed-card__actions">
            <a href="pendaftaran.html" class="rekrutmen-btn-outline">Lihat Pendaftaran Anggota Baru</a>
            <a href="index.html" class="rekrutmen-btn-outline">Kembali ke Beranda</a>
          </div>
        </article>
      </div>`;
  }

  // ================= HALAMAN PUBLIK: OPREC PENGURUS =================

  function renderKartuBidangOprec(containerId, filterKelompok = "semua", daftarSumber = BIDANG_OPREC_KERANGKA, aktif = false) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const daftar = filterBidangOprec(filterKelompok, daftarSumber);
    if (!daftar.length) {
      el.innerHTML = `<div class="rekrutmen-empty-state"><strong>Belum ada bidang yang ditampilkan.</strong>Daftar bidang kepengurusan akan tampil setelah diatur oleh admin.</div>`;
      return;
    }
    el.innerHTML = daftar.map((b) => {
      const adaTugas = Array.isArray(b.tugas) && b.tugas.length > 0;
      const adaKualifikasi = Array.isArray(b.kualifikasi) && b.kualifikasi.length > 0;
      const adaIsi = Boolean(b.deskripsi || adaTugas || adaKualifikasi);
      return `
        <article class="rekrutmen-card">
          <div class="rekrutmen-card__top">
            <div class="rekrutmen-card__icon" aria-hidden="true">
              <span class="material-symbols-outlined">${escapeHtml(b.ikon || "groups")}</span>
            </div>
            <span class="rekrutmen-badge">${escapeHtml(b.kelompok || b.nama)}</span>
          </div>
          <h3 class="rekrutmen-card__title">${escapeHtml(b.nama)}</h3>
          ${b.peran ? `<p class="rekrutmen-card__subtitle">${escapeHtml(b.peran)}</p>` : ""}
          ${b.deskripsi ? `<p class="rekrutmen-card__desc">${escapeHtml(b.deskripsi)}</p>` : ""}
          ${(adaTugas || adaKualifikasi) ? `
            <div class="rekrutmen-card__detail">
              ${adaTugas ? `
                <p class="rekrutmen-card__label">Tugas Utama</p>
                <ul class="rekrutmen-list">${b.tugas.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>` : ""}
              ${adaKualifikasi ? `
                <p class="rekrutmen-card__label">Kualifikasi</p>
                <ul class="rekrutmen-list rekrutmen-list--soft">${b.kualifikasi.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ul>` : ""}
            </div>` : ""}
          ${!adaIsi ? `<p class="rekrutmen-card__empty-note">Rincian tugas dan kualifikasi belum diatur oleh admin.</p>` : ""}
          ${aktif ? `
            <div class="rekrutmen-card__foot">
              <button type="button" class="rekrutmen-btn-card" data-pilih-bidang="${escapeHtml(b.nama)}">
                <span>Pilih Bidang Ini</span>
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
              </button>
            </div>` : ""}
        </article>`;
    }).join("");

    el.querySelectorAll("[data-pilih-bidang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nama = btn.getAttribute("data-pilih-bidang") || "";
        const select = document.getElementById("oprec_bidang_utama");
        if (select) {
          select.value = nama;
          select.dispatchEvent(new Event("change"));
        }
        document.getElementById("bagian-form-oprec")?.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => document.getElementById("oprec_nama")?.focus({ preventScroll: true }), 350);
      });
    });
  }

  function terapkanKonfigOprecKeDom(cfg) {
    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v || "";
    };

    const jadwal = cekStatusJadwalRekrutmen(cfg);
    setText("oprec-hero-judul", cfg.heroJudul);
    setText("oprec-hero-lead", cfg.heroLead);
    setTampilElemen("oprec-hero-lead", Boolean(cfg.heroLead));
    setTampilElemen("oprec-hero-actions", jadwal.bolehDaftar);

    renderBannerStatusTutup(
      "oprec-closed-banner",
      jadwal.bolehDaftar,
      jadwal.status === "belum_dibuka"
        ? "OPREC Pengurus Belum Dibuka"
        : jadwal.status === "ditutup"
          ? "OPREC Pengurus Telah Ditutup"
          : "OPREC Pengurus Sedang Nonaktif",
      jadwal.pesan
    );

    const adaTentang = Boolean(cfg.judulTentang || cfg.deskripsi || cfg.manfaat.length || cfg.persyaratan.length);
    setTampilElemen("oprec-section-tentang", adaTentang);
    setText("judul-tentang-oprec", cfg.judulTentang || "Tentang Open Recruitment");
    setText("oprec-deskripsi-teks", cfg.deskripsi);
    setTampilElemen("oprec-deskripsi-teks", Boolean(cfg.deskripsi));

    const manfaatEl = document.getElementById("oprec-manfaat-grid");
    if (manfaatEl) {
      manfaatEl.hidden = cfg.manfaat.length === 0;
      manfaatEl.innerHTML = cfg.manfaat.map((m) => `
        <div class="rekrutmen-mini-card">
          <span class="material-symbols-outlined" aria-hidden="true">${escapeHtml(m.ikon || "star")}</span>
          <div>
            <h3>${escapeHtml(m.judul)}</h3>
            ${m.isi ? `<p>${escapeHtml(m.isi)}</p>` : ""}
          </div>
        </div>`).join("");
    }

    const syaratBox = document.getElementById("oprec-persyaratan-panel");
    const syaratEl = document.getElementById("oprec-persyaratan-list");
    if (syaratBox && syaratEl) {
      syaratBox.hidden = cfg.persyaratan.length === 0;
      syaratEl.innerHTML = cfg.persyaratan.map((s) => `<li>${escapeHtml(s)}</li>`).join("");
    }

    const adaSeleksi = Boolean(cfg.jadwalRingkas || cfg.tahapan.length || cfg.infoPengumuman);
    setTampilElemen("oprec-section-seleksi", adaSeleksi);
    setText("oprec-jadwal-ringkas", cfg.jadwalRingkas);
    setTampilElemen("oprec-jadwal-ringkas", Boolean(cfg.jadwalRingkas));

    const tahapEl = document.getElementById("oprec-tahapan-grid");
    if (tahapEl) {
      tahapEl.hidden = cfg.tahapan.length === 0;
      tahapEl.innerHTML = cfg.tahapan.map((t, idx) => `
        <article class="rekrutmen-step">
          <span class="rekrutmen-step__num">${String(idx + 1).padStart(2, "0")}</span>
          <h3>${escapeHtml(t.judul)}</h3>
          ${t.sub ? `<p class="rekrutmen-step__date">${escapeHtml(t.sub)}</p>` : ""}
          ${t.isi ? `<p>${escapeHtml(t.isi)}</p>` : ""}
        </article>`).join("");
    }

    const pengBox = document.getElementById("oprec-pengumuman-box");
    const pengTeks = document.getElementById("oprec-info-pengumuman-teks");
    if (pengBox && pengTeks) {
      pengBox.hidden = !cfg.infoPengumuman;
      pengTeks.textContent = cfg.infoPengumuman;
    }

    setText("oprec-ketentuan-dokumen-teks", cfg.ketentuanDokumen);
    setTampilElemen("oprec-ketentuan-dokumen-teks", Boolean(cfg.ketentuanDokumen));

    const chipBar = document.getElementById("oprec-divisi-filter");
    if (chipBar) {
      chipBar.innerHTML = [
        `<button type="button" class="rekrutmen-chip is-active" role="tab" aria-selected="true" data-filter-bidang="semua">Semua Bidang</button>`,
        ...cfg.daftarBidang.map((b) => `<button type="button" class="rekrutmen-chip" role="tab" aria-selected="false" data-filter-bidang="${escapeHtml(b.kelompok)}">${escapeHtml(b.kelompok)}</button>`),
      ].join("");
      chipBar.querySelectorAll("[data-filter-bidang]").forEach((chip) => {
        chip.addEventListener("click", () => {
          chipBar.querySelectorAll("[data-filter-bidang]").forEach((c) => {
            c.classList.remove("is-active");
            c.setAttribute("aria-selected", "false");
          });
          chip.classList.add("is-active");
          chip.setAttribute("aria-selected", "true");
          renderKartuBidangOprec("oprec-divisi-grid", chip.getAttribute("data-filter-bidang"), cfg.daftarBidang, cfg.aktif);
        });
      });
    }

    renderKartuBidangOprec("oprec-divisi-grid", "semua", cfg.daftarBidang, jadwal.bolehDaftar);

    // Formulir hanya tampil ketika OPREC aktif dan berada dalam jadwal buka/tutup
    setTampilElemen("bagian-form-oprec", jadwal.bolehDaftar);
    setTampilElemen("oprec-dokumen-wrap", cfg.izinkanUploadDokumen === true);

    const selectUtama = document.getElementById("oprec_bidang_utama");
    const selectCadangan = document.getElementById("oprec_bidang_cadangan");
    const opsiHtml = cfg.daftarBidang.map((b) => `<option value="${escapeHtml(b.nama)}">${escapeHtml(b.nama)}</option>`).join("");
    if (selectUtama) selectUtama.innerHTML = `<option value="">Pilih bidang utama...</option>${opsiHtml}`;
    if (selectCadangan) selectCadangan.innerHTML = `<option value="">Opsional (pilih bidang lain)...</option>${opsiHtml}`;

    const dinamisWrap = document.getElementById("oprec-fields-dinamis");
    if (dinamisWrap) {
      dinamisWrap.innerHTML = renderFieldDinamisHtml(cfg.formFields, "oprec");
    }
  }

  async function inisialisasiHalamanOprec() {
    const grid = document.getElementById("oprec-divisi-grid");
    if (!grid) return;

    let { cfg } = await muatKonfigRekrutmen("oprec");
    terapkanKonfigOprecKeDom(cfg);

    const form = document.getElementById("form-oprec-pengurus");
    const pesanEl = document.getElementById("pesan-oprec");
    const btnSubmit = document.getElementById("btn-kirim-oprec");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const jadwal = cekStatusJadwalRekrutmen(cfg);
      if (!jadwal.bolehDaftar) {
        tampilkanPesanStatus(pesanEl, "error", "OPREC sedang ditutup", jadwal.pesan, "");
        return;
      }

      const rawExtra = kumpulkanJawabanDinamis(form, cfg.formFields);
      const hasil = validasiFormOprec({
        honeypot: form.hp_oprec_situs?.value,
        nama: form.oprec_nama?.value,
        nim: form.oprec_nim?.value,
        program_studi: form.oprec_prodi?.value,
        angkatan: form.oprec_angkatan?.value,
        no_wa: form.oprec_wa?.value,
        email: form.oprec_email?.value,
        bidang_utama: form.oprec_bidang_utama?.value,
        bidang_cadangan: form.oprec_bidang_cadangan?.value,
        alasan_memilih: form.oprec_alasan_memilih?.value,
        motivasi: form.oprec_motivasi?.value,
        kompetensi: form.oprec_kompetensi?.value,
        pengalaman: form.oprec_pengalaman?.value,
        tautan_portofolio: form.oprec_portofolio?.value,
        rencana_kontribusi: form.oprec_kontribusi?.value,
        jawaban_tambahan_raw: rawExtra,
        setuju: Boolean(form.oprec_setuju?.checked),
      }, cfg.formFields);

      if (!hasil.valid) {
        tampilkanPesanStatus(pesanEl, "error", "Periksa kembali formulir", hasil.pesan, "");
        return;
      }

      const fileDok = cfg.izinkanUploadDokumen ? form.oprec_dokumen?.files?.[0] : null;
      if (fileDok) {
        const cekFile = validasiMetadataDokumenRekrutmen(fileDok);
        if (!cekFile.valid) {
          tampilkanPesanStatus(pesanEl, "error", "Dokumen belum valid", cekFile.pesan, "");
          return;
        }
      }

      if (btnSubmit) btnSubmit.disabled = true;
      const kode = buatKodeReferensi("OPREC");

      let dokumenPath = null;
      if (fileDok) {
        const up = await unggahDokumenRekrutmen("oprec", kode, fileDok);
        if (up.error) {
          tampilkanPesanStatus(pesanEl, "error", "Unggah dokumen gagal", up.error, "");
          if (btnSubmit) btnSubmit.disabled = false;
          return;
        }
        dokumenPath = up.path || null;
      }

      const payload = {
        kode_referensi: kode,
        periode: cfg.periode || null,
        ...hasil.bersih,
        dokumen_path: dokumenPath,
        status: "Menunggu",
        publikasi_status: "draft",
        sheets_sync_status: cfg.sheetsSinkronAktif ? "menunggu" : "nonaktif",
      };

      const resServer = await kirimKeSupabaseJikaSiap("oprec_pengurus", payload);
      if (resServer.duplikat) {
        tampilkanPesanStatus(
          pesanEl,
          "error",
          "Pendaftaran ganda terdeteksi",
          "NIM ini sudah terdaftar pada periode OPREC Pengurus yang sama. Hubungi pengurus bila perlu perbaikan data.",
          ""
        );
        if (btnSubmit) btnSubmit.disabled = false;
        return;
      }

      const extraLines = Object.entries(hasil.bersih.jawaban_tambahan || {}).map(([k, v]) => `${k}: ${v}`);
      const ringkasan = [
        "PENDAFTARAN OPREC PENGURUS HIMPALUBI",
        `Kode Referensi: ${kode}`,
        `Nama: ${hasil.bersih.nama}`,
        `NIM: ${hasil.bersih.nim}`,
        `Prodi / Angkatan: ${hasil.bersih.program_studi} (${hasil.bersih.angkatan})`,
        `WhatsApp: ${hasil.bersih.no_wa}`,
        `Email: ${hasil.bersih.email}`,
        `Pilihan Bidang 1: ${hasil.bersih.bidang_utama}`,
        hasil.bersih.bidang_cadangan ? `Pilihan Bidang 2: ${hasil.bersih.bidang_cadangan}` : "",
        hasil.bersih.alasan_memilih ? `Alasan Memilih: ${hasil.bersih.alasan_memilih}` : "",
        hasil.bersih.motivasi ? `Motivasi: ${hasil.bersih.motivasi}` : "",
        `Ide Kontribusi: ${hasil.bersih.rencana_kontribusi}`,
        ...extraLines,
      ].filter(Boolean).join("\n");

      if (resServer.tersimpanServer) {
        tampilkanPesanStatus(
          pesanEl,
          "success",
          `Pendaftaran OPREC berhasil dikirim (${kode})`,
          "Simpan kode referensi Anda untuk mengecek pengumuman hasil seleksi setelah dipublikasikan admin.",
          ringkasan
        );
      } else {
        simpanDrafLokal(STORAGE_KEY_OPREC, { ...payload, waktu: new Date().toISOString() });
        tampilkanPesanStatus(
          pesanEl,
          "info",
          `Data tervalidasi dan tersimpan sebagai draf lokal (${kode})`,
          "Penerimaan data di server belum tersedia saat ini. Salin ringkasan di bawah bila perlu menyampaikan konfirmasi ke pengurus.",
          ringkasan
        );
      }

      form.reset();
      if (btnSubmit) btnSubmit.disabled = false;
    });
  }

  // ================= HALAMAN PUBLIK: PENDAFTARAN KEPANITIAAN =================

  function renderKegiatanPanitia(containerId, filterStatus = "semua", daftarSumber = [], aktif = false) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const daftar = filterKegiatanPanitia(filterStatus, daftarSumber);
    if (!daftar.length) {
      el.innerHTML = `<div class="rekrutmen-empty-state"><strong>Belum ada kegiatan kepanitiaan yang tersedia.</strong>Daftar kegiatan dan sie akan ditampilkan di sini setelah diatur oleh admin.</div>`;
      return;
    }

    el.innerHTML = daftar.map((k) => {
      const sieLabel = Array.isArray(k.sieList) && k.sieList.length ? k.sieList.join(", ") : "";
      const bolehDaftar = aktif && k.status !== "ditutup";
      return `
        <article class="rekrutmen-card">
          <div class="rekrutmen-card__top">
            <span class="rekrutmen-badge${k.status !== "dibuka" ? " rekrutmen-badge--muted" : ""}">${escapeHtml(k.statusLabel)}</span>
            ${k.kategori ? `<span class="rekrutmen-meta-tag">${escapeHtml(k.kategori)}</span>` : ""}
          </div>
          <h3 class="rekrutmen-card__title">${escapeHtml(k.nama)}</h3>
          ${k.ringkasan ? `<p class="rekrutmen-card__desc">${escapeHtml(k.ringkasan)}</p>` : ""}
          ${(k.jadwal || k.lokasi || sieLabel) ? `
            <div class="rekrutmen-event-meta">
              ${k.jadwal ? `<p><span class="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_today</span><span>${escapeHtml(k.jadwal)}</span></p>` : ""}
              ${k.lokasi ? `<p><span class="material-symbols-outlined text-[16px]" aria-hidden="true">location_on</span><span>${escapeHtml(k.lokasi)}</span></p>` : ""}
              ${sieLabel ? `<p><span class="material-symbols-outlined text-[16px]" aria-hidden="true">groups</span><span>Sie tersedia: ${escapeHtml(sieLabel)}</span></p>` : ""}
            </div>` : ""}
          ${bolehDaftar ? `
            <div class="rekrutmen-card__foot">
              <button type="button" class="rekrutmen-btn-card" data-pilih-kegiatan="${escapeHtml(k.nama)}">
                <span>Daftar Jadi Panitia</span>
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
              </button>
            </div>` : ""}
        </article>`;
    }).join("");

    el.querySelectorAll("[data-pilih-kegiatan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nama = btn.getAttribute("data-pilih-kegiatan") || "";
        const select = document.getElementById("panitia_kegiatan");
        if (select) {
          select.value = nama;
          select.dispatchEvent(new Event("change"));
        }
        document.getElementById("bagian-form-kepanitiaan")?.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => document.getElementById("panitia_nama")?.focus({ preventScroll: true }), 350);
      });
    });
  }

  function renderSiePanitia(containerId, daftarSumber = [], aktif = false) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!Array.isArray(daftarSumber) || !daftarSumber.length) {
      el.innerHTML = `<div class="rekrutmen-empty-state"><strong>Belum ada daftar sie yang diatur.</strong>Sie kepanitiaan mengikuti kebutuhan masing-masing kegiatan yang dibuka oleh admin.</div>`;
      return;
    }

    el.innerHTML = daftarSumber.map((s) => `
      <article class="rekrutmen-card rekrutmen-card--compact">
        <div class="rekrutmen-card__top">
          <div class="rekrutmen-card__icon" aria-hidden="true">
            <span class="material-symbols-outlined">${escapeHtml(s.ikon || "groups")}</span>
          </div>
        </div>
        <h3 class="rekrutmen-card__title">${escapeHtml(s.nama)}</h3>
        ${s.deskripsi ? `<p class="rekrutmen-card__desc">${escapeHtml(s.deskripsi)}</p>` : ""}
        ${Array.isArray(s.tugas) && s.tugas.length ? `
          <ul class="rekrutmen-list rekrutmen-list--soft">
            ${s.tugas.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
          </ul>` : ""}
        ${aktif ? `
          <div class="rekrutmen-card__foot">
            <button type="button" class="rekrutmen-btn-card" data-pilih-sie-panitia="${escapeHtml(s.nama)}">
              <span>Pilih Sie Ini</span>
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
            </button>
          </div>` : ""}
      </article>`).join("");

    el.querySelectorAll("[data-pilih-sie-panitia]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nama = btn.getAttribute("data-pilih-sie-panitia") || "";
        const select = document.getElementById("panitia_sie_utama");
        if (select) {
          const exists = Array.from(select.options).some((o) => o.value === nama);
          if (!exists) {
            const opt = document.createElement("option");
            opt.value = nama;
            opt.textContent = nama;
            select.appendChild(opt);
          }
          select.value = nama;
          select.dispatchEvent(new Event("change"));
        }
        document.getElementById("bagian-form-kepanitiaan")?.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => document.getElementById("panitia_nama")?.focus({ preventScroll: true }), 350);
      });
    });
  }

  function perbaruiOpsiSieUntukKegiatan(cfg, namaKegiatan) {
    const selectSie1 = document.getElementById("panitia_sie_utama");
    const selectSie2 = document.getElementById("panitia_sie_cadangan");
    const hintEl = document.getElementById("panitia-sie-hint");
    const daftarSie = ambilSieUntukKegiatan(cfg, namaKegiatan);

    const opsi = daftarSie.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
    if (selectSie1) {
      selectSie1.innerHTML = daftarSie.length
        ? `<option value="">Pilih sie utama...</option>${opsi}`
        : `<option value="">Belum ada sie tersedia untuk kegiatan ini</option>`;
    }
    if (selectSie2) {
      selectSie2.innerHTML = daftarSie.length
        ? `<option value="">Opsional (pilih sie lain)...</option>${opsi}`
        : `<option value="">Opsional</option>`;
    }
    if (hintEl) {
      hintEl.textContent = daftarSie.length
        ? `Sie tersedia mengikuti kegiatan yang Anda pilih (${daftarSie.length} sie).`
        : "Admin belum menetapkan daftar sie untuk kegiatan ini.";
    }
  }

  function terapkanKonfigPanitiaKeDom(cfg) {
    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v || "";
    };

    const jadwal = cekStatusJadwalRekrutmen(cfg);
    setText("panitia-hero-judul", cfg.heroJudul);
    setText("panitia-hero-lead", cfg.heroLead);
    setTampilElemen("panitia-hero-lead", Boolean(cfg.heroLead));
    setTampilElemen("panitia-hero-actions", jadwal.bolehDaftar && cfg.kegiatan.some((k) => k.status !== "ditutup"));

    renderBannerStatusTutup(
      "panitia-closed-banner",
      jadwal.bolehDaftar,
      jadwal.status === "belum_dibuka"
        ? "Pendaftaran Kepanitiaan Belum Dibuka"
        : jadwal.status === "ditutup"
          ? "Pendaftaran Kepanitiaan Telah Ditutup"
          : "Pendaftaran Kepanitiaan Sedang Nonaktif",
      jadwal.pesan
    );

    setText("judul-kegiatan-panitia", cfg.judulKegiatan || "Kegiatan yang Membuka Pendaftaran Panitia");
    setText("panitia-deskripsi-teks", cfg.deskripsi);
    setTampilElemen("panitia-deskripsi-teks", Boolean(cfg.deskripsi));
    setTampilElemen("panitia-kegiatan-filter", cfg.kegiatan.length > 0);

    renderKegiatanPanitia("panitia-kegiatan-grid", "semua", cfg.kegiatan, cfg.aktif);

    setTampilElemen("panitia-section-sie", cfg.daftarSie.length > 0);
    renderSiePanitia("panitia-sie-grid", cfg.daftarSie, cfg.aktif);

    const adaMekanisme = Boolean(cfg.mekanisme.length || cfg.persyaratan.length || cfg.infoPengumuman);
    setTampilElemen("panitia-section-mekanisme", adaMekanisme);

    const mekPanel = document.getElementById("panitia-mekanisme-panel");
    const mekEl = document.getElementById("panitia-mekanisme-stack");
    if (mekPanel && mekEl) {
      mekPanel.hidden = cfg.mekanisme.length === 0;
      mekEl.innerHTML = cfg.mekanisme.map((m, idx) => `
        <div class="rekrutmen-step-row">
          <span class="rekrutmen-step__num">${String(idx + 1).padStart(2, "0")}</span>
          <div>
            <h3>${escapeHtml(m.judul)}</h3>
            ${m.isi ? `<p>${escapeHtml(m.isi)}</p>` : ""}
          </div>
        </div>`).join("");
    }

    const syaratPanel = document.getElementById("panitia-persyaratan-panel");
    const syaratEl = document.getElementById("panitia-persyaratan-list");
    if (syaratPanel && syaratEl) {
      syaratPanel.hidden = cfg.persyaratan.length === 0;
      syaratEl.innerHTML = cfg.persyaratan.map((s) => `<li>${escapeHtml(s)}</li>`).join("");
    }

    const pengBox = document.getElementById("panitia-pengumuman-box");
    const pengTeks = document.getElementById("panitia-info-pengumuman-teks");
    if (pengBox && pengTeks) {
      pengBox.hidden = !cfg.infoPengumuman;
      pengTeks.textContent = cfg.infoPengumuman;
    }

    const kegiatanBisaDaftar = cfg.kegiatan.filter((k) => k.status !== "ditutup");
    const tampilForm = jadwal.bolehDaftar && kegiatanBisaDaftar.length > 0;
    setTampilElemen("bagian-form-kepanitiaan", tampilForm);
    setTampilElemen("panitia-dokumen-wrap", cfg.izinkanUploadDokumen === true);

    const selectKegiatan = document.getElementById("panitia_kegiatan");
    if (selectKegiatan) {
      const opsiKegiatan = kegiatanBisaDaftar.map((k) => (
        `<option value="${escapeHtml(k.nama)}">${escapeHtml(k.nama)} (${escapeHtml(k.statusLabel)})</option>`
      )).join("");
      selectKegiatan.innerHTML = `<option value="">Pilih kegiatan kepanitiaan...</option>${opsiKegiatan}`;
      if (kegiatanBisaDaftar.length === 1) {
        selectKegiatan.value = kegiatanBisaDaftar[0].nama;
      }
      perbaruiOpsiSieUntukKegiatan(cfg, selectKegiatan.value);
    }

    const dinamisWrap = document.getElementById("panitia-fields-dinamis");
    if (dinamisWrap) {
      dinamisWrap.innerHTML = renderFieldDinamisHtml(cfg.formFields, "panitia");
    }
  }

  async function inisialisasiHalamanKepanitiaan() {
    const gridKegiatan = document.getElementById("panitia-kegiatan-grid");
    if (!gridKegiatan) return;

    let { cfg } = await muatKonfigRekrutmen("kepanitiaan");
    terapkanKonfigPanitiaKeDom(cfg);

    const chipBar = document.getElementById("panitia-kegiatan-filter");
    if (chipBar) {
      chipBar.querySelectorAll("[data-filter-kegiatan]").forEach((chip) => {
        chip.addEventListener("click", () => {
          chipBar.querySelectorAll("[data-filter-kegiatan]").forEach((c) => {
            c.classList.remove("is-active");
            c.setAttribute("aria-selected", "false");
          });
          chip.classList.add("is-active");
          chip.setAttribute("aria-selected", "true");
          renderKegiatanPanitia("panitia-kegiatan-grid", chip.getAttribute("data-filter-kegiatan"), cfg.kegiatan, cfg.aktif);
        });
      });
    }

    const selectKegiatan = document.getElementById("panitia_kegiatan");
    if (selectKegiatan) {
      selectKegiatan.addEventListener("change", () => {
        perbaruiOpsiSieUntukKegiatan(cfg, selectKegiatan.value);
      });
    }

    const form = document.getElementById("form-kepanitiaan");
    const pesanEl = document.getElementById("pesan-kepanitiaan");
    const btnSubmit = document.getElementById("btn-kirim-kepanitiaan");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const jadwal = cekStatusJadwalRekrutmen(cfg);
      if (!jadwal.bolehDaftar) {
        tampilkanPesanStatus(pesanEl, "error", "Pendaftaran sedang ditutup", jadwal.pesan, "");
        return;
      }

      const rawExtra = kumpulkanJawabanDinamis(form, cfg.formFields);
      const hasil = validasiFormKepanitiaan({
        honeypot: form.hp_panitia_situs?.value,
        kegiatan: form.panitia_kegiatan?.value,
        nama: form.panitia_nama?.value,
        nim: form.panitia_nim?.value,
        program_studi: form.panitia_prodi?.value,
        angkatan: form.panitia_angkatan?.value,
        no_wa: form.panitia_wa?.value,
        email: form.panitia_email?.value,
        sie_utama: form.panitia_sie_utama?.value,
        sie_cadangan: form.panitia_sie_cadangan?.value,
        alasan_memilih: form.panitia_alasan_memilih?.value,
        pengalaman: form.panitia_pengalaman?.value,
        ketersediaan: form.panitia_ketersediaan?.value,
        catatan_aksesibilitas: form.panitia_aksesibilitas?.value,
        motivasi: form.panitia_motivasi?.value,
        jawaban_tambahan_raw: rawExtra,
        setuju: Boolean(form.panitia_setuju?.checked),
      }, cfg.formFields);

      if (!hasil.valid) {
        tampilkanPesanStatus(pesanEl, "error", "Periksa kembali formulir", hasil.pesan, "");
        return;
      }

      const fileDok = cfg.izinkanUploadDokumen ? form.panitia_dokumen?.files?.[0] : null;
      if (fileDok) {
        const cekFile = validasiMetadataDokumenRekrutmen(fileDok);
        if (!cekFile.valid) {
          tampilkanPesanStatus(pesanEl, "error", "Dokumen belum valid", cekFile.pesan, "");
          return;
        }
      }

      if (btnSubmit) btnSubmit.disabled = true;
      const kode = buatKodeReferensi("PAN");

      let dokumenPath = null;
      if (fileDok) {
        const up = await unggahDokumenRekrutmen("panitia", kode, fileDok);
        if (up.error) {
          tampilkanPesanStatus(pesanEl, "error", "Unggah dokumen gagal", up.error, "");
          if (btnSubmit) btnSubmit.disabled = false;
          return;
        }
        dokumenPath = up.path || null;
      }

      const payload = {
        kode_referensi: kode,
        periode: cfg.periode || null,
        ...hasil.bersih,
        dokumen_path: dokumenPath,
        status: "Menunggu",
        publikasi_status: "draft",
        sheets_sync_status: cfg.sheetsSinkronAktif ? "menunggu" : "nonaktif",
      };

      const resServer = await kirimKeSupabaseJikaSiap("pendaftaran_kepanitiaan", payload);
      if (resServer.duplikat) {
        tampilkanPesanStatus(
          pesanEl,
          "error",
          "Pendaftaran ganda terdeteksi",
          "NIM ini sudah terdaftar pada kegiatan kepanitiaan yang sama. Hubungi koordinator kegiatan bila perlu perbaikan data.",
          ""
        );
        if (btnSubmit) btnSubmit.disabled = false;
        return;
      }

      const extraLines = Object.entries(hasil.bersih.jawaban_tambahan || {}).map(([k, v]) => `${k}: ${v}`);
      const ringkasan = [
        "PENDAFTARAN KEPANITIAAN HIMPALUBI",
        `Kode Referensi: ${kode}`,
        `Kegiatan: ${hasil.bersih.kegiatan}`,
        `Nama: ${hasil.bersih.nama}`,
        `NIM: ${hasil.bersih.nim}`,
        `Prodi / Angkatan: ${hasil.bersih.program_studi} (${hasil.bersih.angkatan})`,
        `WhatsApp: ${hasil.bersih.no_wa}`,
        `Email: ${hasil.bersih.email}`,
        `Sie Utama: ${hasil.bersih.divisi_utama}`,
        hasil.bersih.divisi_cadangan ? `Sie Cadangan: ${hasil.bersih.divisi_cadangan}` : "",
        hasil.bersih.alasan_memilih ? `Alasan Memilih Sie: ${hasil.bersih.alasan_memilih}` : "",
        `Ketersediaan: ${hasil.bersih.ketersediaan}`,
        `Motivasi: ${hasil.bersih.motivasi}`,
        ...extraLines,
      ].filter(Boolean).join("\n");

      if (resServer.tersimpanServer) {
        tampilkanPesanStatus(
          pesanEl,
          "success",
          `Pendaftaran kepanitiaan berhasil dikirim (${kode})`,
          "Simpan kode referensi Anda untuk mengecek pengumuman hasil kepanitiaan setelah dipublikasikan admin.",
          ringkasan
        );
      } else {
        simpanDrafLokal(STORAGE_KEY_PANITIA, { ...payload, waktu: new Date().toISOString() });
        tampilkanPesanStatus(
          pesanEl,
          "info",
          `Data tervalidasi dan tersimpan sebagai draf lokal (${kode})`,
          "Penerimaan data di server belum tersedia saat ini. Salin ringkasan di bawah bila perlu menyampaikan konfirmasi ke panitia kegiatan.",
          ringkasan
        );
      }

      form.reset();
      perbaruiOpsiSieUntukKegiatan(cfg, form.panitia_kegiatan?.value || "");
      if (btnSubmit) btnSubmit.disabled = false;
    });
  }

  const API = {
    TIPE_FIELD_FORM,
    BIDANG_OPREC_KERANGKA,
    BIDANG_OPREC: BIDANG_OPREC_KERANGKA,
    KEGIATAN_PANITIA: [],
    SIE_PANITIA: [],
    KONFIG_OPREC_KOSONG,
    KONFIG_PANITIA_KOSONG,
    STORAGE_KEY_KONFIG_OPREC,
    STORAGE_KEY_KONFIG_PANITIA,
    pecahBarisBersih,
    pecahKomaAtauBaris,
    slugAman,
    labelStatusKegiatan,
    normalisasiFieldForm,
    normalisasiBidangOprec,
    normalisasiKegiatanPanitia,
    normalisasiSiePanitia,
    normalisasiKonfigOprec,
    normalisasiKonfigKepanitiaan,
    ambilSieUntukKegiatan,
    bacaKonfigOprecAktif,
    bacaKonfigPanitiaAktif,
    simpanKonfigDraf,
    hapusKonfigDraf,
    muatKonfigRekrutmen,
    simpanKonfigRekrutmen,
    escapeHtml,
    urlAman,
    buatKodeReferensi,
    filterBidangOprec,
    filterKegiatanPanitia,
    validasiJawabanTambahan,
    validasiFormOprec,
    validasiFormKepanitiaan,
    cekStatusJadwalRekrutmen,
    validasiMetadataDokumenRekrutmen,
    renderFieldDinamisHtml,
    inisialisasiHalamanOprec,
    inisialisasiHalamanKepanitiaan,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = API;
  }
  if (global) {
    global.HimpalubiRekrutmen = API;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
