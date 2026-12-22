(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.HimpalubiHelpers = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DIVISI_STANDAR = [
    "Pelindung & Penanggung Jawab",
    "Pembina Dosen",
    "Dewan Pertimbangan Organisasi (DPO)",
    "BPH",
  ];

  const KOLOM_PENDAFTAR_EXCEL = [
    "Nama",
    "NIM",
    "Program Studi",
    "Angkatan",
    "No. WhatsApp",
    "Email",
    "Tempat Lahir",
    "Tanggal Lahir",
    "Alasan Bergabung",
    "Status",
    "Waktu Daftar (WIB)",
    "Persetujuan Data (WIB)",
    "ID Pendaftar",
  ];

  const KOLOM_ANGGOTA_EXCEL = [
    "Nama",
    "NIM",
    "Angkatan",
    "Status",
    "Kepengurusan Saat Ini",
    "Riwayat Pengurus",
    "Jabatan / Keterangan",
    "Program Studi",
    "No. WhatsApp",
    "Email",
    "Tempat Lahir",
    "Tanggal Lahir",
    "Alasan Bergabung",
    "Tanggal Mendaftar (WIB)",
    "Status Pendaftaran",
    "Dicatat di Data (WIB)",
  ];

  function rapikanNama(nama) {
    return String(nama || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function klasifikasiDivisiStruktur(divisi) {
    const raw = String(divisi || "").trim();
    const s = raw.toLowerCase();
    if (!s) return { tingkat: "divisi", prioritas: 50 };

    if (/pelindung|penanggung\s*jawab|dekan|kaprodi/.test(s)) {
      return { tingkat: "pelindung", prioritas: 10 };
    }
    if (/\bpembina\b/.test(s)) {
      return { tingkat: "pembina", prioritas: 20 };
    }
    if (/\bdpo\b|dewan\s*pertimbangan/.test(s)) {
      return { tingkat: "dpo", prioritas: 30 };
    }
    if (/^bph$|badan\s*pengurus\s*harian/.test(s)) {
      return { tingkat: "bph", prioritas: 40 };
    }
    return { tingkat: "divisi", prioritas: 50 };
  }

  function urutkanDivisiStruktur(daftar) {
    return [...(daftar || [])].sort((a, b) => {
      const ka = klasifikasiDivisiStruktur(a);
      const kb = klasifikasiDivisiStruktur(b);
      if (ka.prioritas !== kb.prioritas) return ka.prioritas - kb.prioritas;
      return String(a).localeCompare(String(b), "id");
    });
  }

  function apakahKaprodi(jabatan) {
    const s = String(jabatan || "").toLowerCase();
    return /kaprodi|ketua\s*prodi|koordinator\s*prodi|ketua\s*program\s*studi/.test(s);
  }

  function apakahDekan(jabatan) {
    const s = String(jabatan || "").toLowerCase();
    return /\bdekan\b|wakil\s*dekan/.test(s);
  }

  function apakahKetuaUmum(jabatan) {
    const s = String(jabatan || "").toLowerCase();
    return /\bketua\s*umum\b|\bketum\b/.test(s);
  }

  function susunBaganStruktur(kartu) {
    const pelindung = [];
    const pembina = [];
    const dpo = [];
    const bphSemua = [];
    const kelompokDivisi = new Map();

    (kartu || []).forEach((item) => {
      if (!item || !item.orang) return;
      const divisi = String(item.divisi || "Lainnya").trim() || "Lainnya";
      const { tingkat } = klasifikasiDivisiStruktur(divisi);
      if (tingkat === "pelindung") {
        pelindung.push({ ...item.orang, _divisiAsli: divisi });
      } else if (tingkat === "pembina") {
        pembina.push({ ...item.orang, _divisiAsli: divisi });
      } else if (tingkat === "dpo") {
        dpo.push({ ...item.orang, _divisiAsli: divisi });
      } else if (tingkat === "bph") {
        bphSemua.push({ ...item.orang, _divisiAsli: divisi });
      } else {
        if (!kelompokDivisi.has(divisi)) kelompokDivisi.set(divisi, []);
        kelompokDivisi.get(divisi).push(item.orang);
      }
    });

    // Pastikan di baris Pelindung & Penanggung Jawab, Dekan di sisi kiri dan Kaprodi di sisi kanan.
    pelindung.sort((a, b) => {
      const aScore = apakahDekan(a.jabatan) ? 0 : apakahKaprodi(a.jabatan) ? 2 : 1;
      const bScore = apakahDekan(b.jabatan) ? 0 : apakahKaprodi(b.jabatan) ? 2 : 1;
      return aScore - bScore;
    });

    let ketuaUmum = null;
    const bphLain = [];
    bphSemua.forEach((orang) => {
      if (!ketuaUmum && apakahKetuaUmum(orang.jabatan)) {
        ketuaUmum = orang;
      } else {
        bphLain.push(orang);
      }
    });

    const divisiLain = urutkanDivisiStruktur([...kelompokDivisi.keys()]).map((nama) => ({
      nama,
      anggota: kelompokDivisi.get(nama) || [],
    }));

    const punyaHierarkiAtas = pelindung.length > 0 || pembina.length > 0 || dpo.length > 0 || !!ketuaUmum;

    return {
      pelindung,
      pembina,
      dpo,
      ketuaUmum,
      bphLain,
      bphSemua,
      divisiLain,
      punyaHierarkiAtas,
    };
  }

  function apakahPimpinanNonMahasiswa(anggota, daftarKepengurusanAktif) {
    const angkatan = String(anggota?.angkatan || "").trim();
    const punyaTahunAngkatan = /^\d{4}$/.test(angkatan);
    if (punyaTahunAngkatan) return false;
    const aktif = daftarKepengurusanAktif || [];
    if (!aktif.length) {
      return /dosen|dekan|kaprodi|pembina/i.test(`${angkatan} ${anggota?.jabatan || ""}`);
    }
    return aktif.every((k) => {
      const { tingkat } = klasifikasiDivisiStruktur(k.divisi);
      return tingkat === "pelindung" || tingkat === "pembina";
    });
  }

  function kelompokkanPerAngkatan(baris) {
    const peta = new Map();
    (baris || []).forEach((r) => {
      const k = String(r.Angkatan || "").trim() || "Tanpa angkatan";
      if (!peta.has(k)) peta.set(k, []);
      peta.get(k).push(r);
    });
    return [...peta.entries()].sort(
      (a, b) => (a[0] === "Tanpa angkatan") - (b[0] === "Tanpa angkatan") || b[0].localeCompare(a[0], "id", { numeric: true })
    );
  }

  // Sheet detail data ditempatkan PERTAMA (bukan sheet Ringkasan), supaya saat file dibuka
  // langsung menampilkan data lengkap pendaftaran dari Nama sampai Alasan Bergabung.
  function siapkanSheetPendaftar(baris, angkatanPilih) {
    const pilihan = angkatanPilih || "semua";
    if (!Array.isArray(baris) || !baris.length) return [];

    const sheets = [];
    if (pilihan === "semua") {
      sheets.push({
        nama: "Semua Pendaftar",
        kolom: KOLOM_PENDAFTAR_EXCEL,
        baris,
        bernomor: true,
      });
      kelompokkanPerAngkatan(baris).forEach(([ang, isi]) => {
        sheets.push({
          nama: ang === "Tanpa angkatan" ? ang : `Angkatan ${ang}`,
          kolom: KOLOM_PENDAFTAR_EXCEL,
          baris: isi,
          bernomor: true,
        });
      });
      const ringkas = kelompokkanPerAngkatan(baris).map(([ang, isi]) => ({
        Angkatan: ang,
        Total: isi.length,
        Menunggu: isi.filter((r) => r.Status === "Menunggu").length,
        Diterima: isi.filter((r) => r.Status === "Diterima").length,
        Ditolak: isi.filter((r) => r.Status === "Ditolak").length,
      }));
      sheets.push({
        nama: "Ringkasan",
        kolom: ["Angkatan", "Total", "Menunggu", "Diterima", "Ditolak"],
        baris: ringkas,
        bernomor: false,
      });
    } else {
      sheets.push({
        nama: pilihan === "Tanpa angkatan" ? pilihan : `Angkatan ${pilihan}`,
        kolom: KOLOM_PENDAFTAR_EXCEL,
        baris,
        bernomor: true,
      });
    }
    return sheets;
  }

  // Sheet detail data anggota ditempatkan PERTAMA agar langsung terlihat informasi lengkap anggota.
  function siapkanSheetAnggota(baris, pilih) {
    const pilihan = pilih || "semua";
    if (!Array.isArray(baris) || !baris.length) return [];

    const bersih = (rows) => rows.map(({ _pengurusAktif, ...sisa }) => sisa);
    const sheets = [];
    if (pilihan === "semua") {
      sheets.push({
        nama: "Semua Angkatan",
        kolom: KOLOM_ANGGOTA_EXCEL,
        baris: bersih(baris),
        bernomor: true,
      });
      kelompokkanPerAngkatan(baris).forEach(([ang, isi]) => {
        sheets.push({
          nama: ang === "Tanpa angkatan" ? ang : `Angkatan ${ang}`,
          kolom: KOLOM_ANGGOTA_EXCEL,
          baris: bersih(isi),
          bernomor: true,
        });
      });
      const ringkas = kelompokkanPerAngkatan(baris).map(([ang, isi]) => ({
        Angkatan: ang,
        "Jumlah Anggota": isi.length,
        Aktif: isi.filter((r) => r.Status === "Aktif").length,
        Nonaktif: isi.filter((r) => r.Status !== "Aktif").length,
        "Pengurus Aktif": isi.filter((r) => r._pengurusAktif).length,
      }));
      ringkas.push({
        Angkatan: "TOTAL",
        "Jumlah Anggota": baris.length,
        Aktif: baris.filter((r) => r.Status === "Aktif").length,
        Nonaktif: baris.filter((r) => r.Status !== "Aktif").length,
        "Pengurus Aktif": baris.filter((r) => r._pengurusAktif).length,
      });
      sheets.push({
        nama: "Ringkasan",
        kolom: ["Angkatan", "Jumlah Anggota", "Aktif", "Nonaktif", "Pengurus Aktif"],
        baris: ringkas,
        bernomor: false,
      });
    } else {
      sheets.push({
        nama: pilihan === "Tanpa angkatan" ? pilihan : `Angkatan ${pilihan}`,
        kolom: KOLOM_ANGGOTA_EXCEL,
        baris: bersih(baris),
        bernomor: true,
      });
    }
    return sheets;
  }

  function cariKandidatAnggota(daftar, query, terpilihId) {
    const q = String(query || "").trim().toLowerCase();
    return (daftar || []).filter((a) => {
      if (!q) return true;
      if (terpilihId && a.id === terpilihId) return true;
      const namaCocok = String(a.nama || "").toLowerCase().includes(q);
      const nimCocok = String(a.nim || "").toLowerCase().includes(q);
      const angkatanCocok = String(a.angkatan || "").toLowerCase().includes(q);
      return namaCocok || nimCocok || angkatanCocok;
    });
  }

  function cocokkanAnggota(daftar, { nim, nama }, kecualiId) {
    const nimBaru = String(nim || "").trim();
    const kandidat = (daftar || []).filter((a) => a.id !== kecualiId);
    if (nimBaru) {
      const samaNim = kandidat.find((a) => String(a.nim || "").trim() === nimBaru);
      if (samaNim) return { cara: "nim", baris: samaNim };
    }
    const kunci = rapikanNama(nama);
    if (!kunci) return null;
    const samaNama = kandidat.find((a) => rapikanNama(a.nama) === kunci && (!nimBaru || !String(a.nim || "").trim()));
    return samaNama ? { cara: "nama", baris: samaNama } : null;
  }

  function lengkapiDataAnggota(lama, baru) {
    const patch = {};
    if (!String(lama?.nim || "").trim() && String(baru?.nim || "").trim()) {
      patch.nim = String(baru.nim).trim();
    }
    if (!String(lama?.angkatan || "").trim() && String(baru?.angkatan || "").trim()) {
      patch.angkatan = String(baru.angkatan).trim();
    }
    if (!String(lama?.foto_url || "").trim() && String(baru?.foto_url || "").trim()) {
      patch.foto_url = String(baru.foto_url).trim();
    }
    return patch;
  }

  function rencanaSimpanStruktur(daftar, { mode, selectedId, nama, nim, angkatan, foto_url }) {
    if (mode !== "baru") {
      if (!selectedId) {
        return { valid: false, alasan: "Pilih anggota atau isi data orang baru terlebih dahulu." };
      }
      return { valid: true, aksi: "pakai_ada", anggotaId: selectedId, patch: {} };
    }

    const namaBersih = String(nama || "").trim();
    if (namaBersih.length < 2) {
      return { valid: false, alasan: "Nama lengkap minimal 2 huruf." };
    }

    const sama = cocokkanAnggota(daftar, { nim, nama: namaBersih });
    if (sama) {
      const patch = lengkapiDataAnggota(sama.baris, { nim, angkatan, foto_url });
      return {
        valid: true,
        aksi: "sinkron_ada",
        caraCocok: sama.cara,
        barisCocok: sama.baris,
        anggotaId: sama.baris.id,
        patch,
      };
    }

    return {
      valid: true,
      aksi: "buat_baru",
      dataBaru: {
        nama: namaBersih,
        nim: String(nim || "").trim() || null,
        angkatan: String(angkatan || "").trim() || null,
        foto_url: foto_url || null,
      },
    };
  }

  function validasiAksiPeranAdmin({ semuaAdmin, callerId, targetId, aksi, peranBaru }) {
    const daftar = semuaAdmin || [];
    const target = daftar.find((a) => a.id === targetId);
    if (!target) {
      return { diizinkan: false, alasan: "Data admin tidak ditemukan." };
    }
    if (target.id === callerId) {
      return { diizinkan: false, alasan: "Tidak dapat mengubah peran atau mencabut akses akun Anda sendiri." };
    }
    const jumlahUtama = daftar.filter((a) => a.peran === "utama").length;
    if (aksi === "cabut" && target.peran === "utama" && jumlahUtama <= 1) {
      return { diizinkan: false, alasan: "Minimal harus ada satu Admin Utama aktif." };
    }
    if (aksi === "ubah_peran") {
      if (peranBaru !== "admin" && peranBaru !== "utama") {
        return { diizinkan: false, alasan: "Peran admin tidak valid." };
      }
      if (target.peran === "utama" && peranBaru === "admin" && jumlahUtama <= 1) {
        return { diizinkan: false, alasan: "Minimal harus ada satu Admin Utama aktif." };
      }
    }
    return { diizinkan: true, alasan: "" };
  }

  function formatSlugPeriode(periode) {
    return String(periode || "").trim().replace(/\//g, "-");
  }

  function cocokkanPeriodeDariParameter(daftarPeriode, param) {
    const daftar = Array.isArray(daftarPeriode) ? daftarPeriode.filter(Boolean) : [];
    const target = String(param || "").trim();
    if (!target || !daftar.length) return null;
    const norm = formatSlugPeriode(target).toLowerCase();
    return (
      daftar.find((p) => String(p).trim().toLowerCase() === target.toLowerCase()) ||
      daftar.find((p) => formatSlugPeriode(p).toLowerCase() === norm) ||
      null
    );
  }

  function navigasiPeriodeStruktur(daftarPeriode, terpilih) {
    const daftar = Array.isArray(daftarPeriode) ? daftarPeriode.filter(Boolean) : [];
    const total = daftar.length;
    if (!total) {
      return { index: -1, total: 0, halamanKe: 0, sebelumnya: null, berikutnya: null, aktif: null };
    }
    const idx = daftar.indexOf(terpilih);
    const index = idx >= 0 ? idx : 0;
    return {
      index,
      total,
      halamanKe: index + 1,
      aktif: daftar[index],
      sebelumnya: index > 0 ? daftar[index - 1] : null,
      berikutnya: index < total - 1 ? daftar[index + 1] : null,
    };
  }

  function susunTautanBagikanArtikel({ judul, url }) {
    const judulBersih = String(judul || "Publikasi HIMPALUBI UNIPAR").trim();
    const urlBersih = String(url || "").trim();
    const ringkas = `${judulBersih} | Publikasi Resmi HIMPALUBI UNIPAR`;
    const shareText = encodeURIComponent(`${ringkas}\n\n`);
    const shareUrl = encodeURIComponent(urlBersih);
    return {
      whatsapp: `https://api.whatsapp.com/send?text=${shareText}${shareUrl}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`,
      instagram: "https://www.instagram.com/",
      tiktok: "https://www.tiktok.com/",
      twitter: `https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrl}`,
      captionSalin: urlBersih ? `${ringkas}\n${urlBersih}` : ringkas,
    };
  }

  function buatUrlCallbackOauth(currentHref) {
    try {
      const u = new URL("auth-callback.html", String(currentHref || ""));
      u.search = "";
      u.hash = "";
      return u.href;
    } catch {
      return "auth-callback.html";
    }
  }

  function ekstrakPayloadCallbackOauth(searchStr, hashStr) {
    const q = new URLSearchParams(String(searchStr || "").replace(/^\?/, ""));
    const h = new URLSearchParams(String(hashStr || "").replace(/^#/, ""));
    return {
      code: (q.get("code") || "").trim(),
      accessToken: (h.get("access_token") || "").trim(),
      refreshToken: (h.get("refresh_token") || "").trim(),
      error: (q.get("error") || h.get("error") || "").trim(),
      errorDescription: (q.get("error_description") || h.get("error_description") || "").trim(),
      hash: String(hashStr || "").startsWith("#") ? String(hashStr || "") : (hashStr ? "#" + String(hashStr) : ""),
    };
  }

  function apakahDiDalamIframe(win) {
    if (!win) return false;
    try {
      return win.self !== win.top;
    } catch {
      return true;
    }
  }

  function apakahJalurServerDiblokir(rawPath) {
    const mentah = String(rawPath || "/");
    if (mentah.includes("\0") || /%00/i.test(mentah)) return true;
    // Tolak jalur traversal yang di-encode ganda sebelum didekode.
    if (/%252e|%252f|%255c/i.test(mentah)) return true;

    let decoded = mentah;
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (decoded.includes("\0")) return true;

    const clean = decoded.replace(/\\+/g, "/").replace(/\/+/g, "/").toLowerCase();
    const tanpaAkhir = clean.length > 1 ? clean.replace(/\/+$/, "") : clean;
    const rel = tanpaAkhir === "/himpalubi" ? "/" : tanpaAkhir.replace(/^\/himpalubi(?=\/)/, "");
    const segmen = rel.split("/").filter(Boolean);
    if (segmen.some((s) => s === ".." || s.startsWith("."))) return true;

    const dirDiblokir = new Set([
      "sql",
      "scripts",
      "supabase",
      "templates",
      "tests",
      "anti-slop",
      "workspace",
      "public",
      "node_modules",
      "build",
      "_site",
    ]);
    if (segmen.length > 0 && dirDiblokir.has(segmen[0])) return true;

    const berkasRootDiblokir = new Set([
      "/package.json",
      "/package-lock.json",
      "/metadata.json",
      "/server.js",
      "/tailwind.config.js",
      "/bun.lock",
      "/langakah-pasang.txt",
      "/langkah-pasang.txt",
      "/langkah-pasang-tailwind.txt",
    ]);
    if (berkasRootDiblokir.has(rel)) return true;

    if (/\.(md|patch|lock|sql|mjs|ts|yml|yaml|env|log|bak|sh)$/i.test(rel)) return true;
    return false;
  }

  // Netralisasi karakter pemicu rumus spreadsheet, termasuk yang diawali spasi atau tab.
  function amankanSelExcel(v) {
    if (typeof v !== "string") return v;
    if (/^[\t\r\n]/.test(v) || /^\s*[=+\-@|]/.test(v)) return "'" + v;
    return v;
  }

  // Hanya izinkan karakter aman untuk ID di dalam atribut HTML atau argumen string inline.
  function idAtributAman(val) {
    const s = String(val === null || val === undefined ? "" : val).trim();
    return /^[A-Za-z0-9_-]{1,128}$/.test(s) ? s : "";
  }

  function urlOauthSupabaseAman(rawUrl, supabaseUrl) {
    try {
      const target = new URL(String(rawUrl || "").trim());
      if (target.protocol !== "https:" || !target.hostname || target.username || target.password) return "";
      const diizinkan = new Set(["https://accounts.google.com"]);
      if (supabaseUrl) {
        const sb = new URL(String(supabaseUrl).trim());
        if (sb.protocol === "https:") diizinkan.add(sb.origin);
      }
      return diizinkan.has(target.origin) ? target.href : "";
    } catch {
      return "";
    }
  }

  function hrefInternalAtauHttpAman(rawUrl) {
    const s = String(rawUrl === null || rawUrl === undefined ? "" : rawUrl).trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        return u.hostname && !u.username && !u.password ? u.href : "";
      } catch {
        return "";
      }
    }
    const adaSkema = /^[a-z][a-z0-9+.-]*:/i.test(s);
    if (adaSkema || s.startsWith("//") || s.startsWith("\\")) return "";
    return s;
  }

  function ringkasDivisiBeranda(rows, batas = 4) {
    const daftar = Array.isArray(rows) ? rows.filter((r) => r && r.divisi) : [];
    if (!daftar.length) {
      return { periode: "", totalDivisi: 0, utama: [], sisaCount: 0 };
    }

    const aktifRows = daftar.filter((r) => r.aktif);
    const sumber = aktifRows.length ? aktifRows : daftar;
    const periodeList = [...new Set(sumber.map((r) => String(r.periode || "").trim()).filter(Boolean))].sort().reverse();
    const periode = periodeList[0] || "";
    const cocokPeriode = periode ? sumber.filter((r) => String(r.periode || "").trim() === periode) : sumber;

    const peta = new Map();
    cocokPeriode.forEach((r) => {
      const divisi = String(r.divisi || "").trim();
      if (!divisi) return;
      const { tingkat } = klasifikasiDivisiStruktur(divisi);
      if (tingkat === "pelindung" || tingkat === "pembina") return;
      if (!peta.has(divisi)) {
        peta.set(divisi, {
          nama: divisi,
          tingkat,
          jumlah: 0,
          pimpinan: "",
        });
      }
      const entri = peta.get(divisi);
      entri.jumlah += 1;
      const namaAnggota = String(r.anggota?.nama || r.nama || "").trim();
      const jabatan = String(r.jabatan || "").trim();
      if (!entri.pimpinan && namaAnggota) {
        entri.pimpinan = jabatan ? `${jabatan}: ${namaAnggota}` : namaAnggota;
      }
    });

    const terurut = urutkanDivisiStruktur([...peta.keys()]).map((nama) => peta.get(nama));
    const utama = terurut.slice(0, Math.max(1, batas));
    const sisaCount = Math.max(0, terurut.length - utama.length);
    return {
      periode,
      totalDivisi: terurut.length,
      utama,
      sisaCount,
    };
  }

  function susunBeritaEditorialBeranda(items, batas = 4) {
    const daftar = Array.isArray(items) ? items.filter(Boolean).slice(0, Math.max(1, batas)) : [];
    if (!daftar.length) {
      return { utama: null, samping: [] };
    }
    return {
      utama: daftar[0],
      samping: daftar.slice(1),
    };
  }

  function apakahViewportDesktopAdmin(lebarLayar) {
    return Number(lebarLayar || 0) >= 1024;
  }

  function hitungStatusSidebarAdmin({ lebarLayar, desktopTersembunyi, mobileTerbuka }) {
    const isDesktop = apakahViewportDesktopAdmin(lebarLayar);
    const tersembunyiDesktop = Boolean(desktopTersembunyi);
    const terbukaMobile = Boolean(mobileTerbuka);
    const terlihat = isDesktop ? !tersembunyiDesktop : terbukaMobile;
    return {
      mode: isDesktop ? "desktop" : "mobile",
      terlihat,
      desktopTersembunyi: isDesktop && tersembunyiDesktop,
      mobileTerbuka: !isDesktop && terbukaMobile,
      labelTombol: terlihat ? "Sembunyikan menu samping" : "Tampilkan menu samping",
    };
  }

  function escapeHtmlDasar(str) {
    if (!str) return "";
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  // Mencocokkan penanda **teks tebal** dalam satu baris agar sintaks tidak rusak lintas paragraf.
  const POLA_TEBAL = /\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g;

  function formatTeksDenganTebalHtml(teks, escapeFn, tagClass) {
    const aman = typeof escapeFn === "function" ? escapeFn(teks || "") : escapeHtmlDasar(teks || "");
    const kelasAttr = tagClass ? ` class="${escapeHtmlDasar(tagClass)}"` : "";
    return aman.replace(POLA_TEBAL, (penuh, isi) => {
      if (!isi || !isi.trim()) return penuh;
      return `<strong${kelasAttr}>${isi}</strong>`;
    });
  }

  function bersihkanPenandaTebal(teks) {
    return String(teks || "").replace(POLA_TEBAL, (penuh, isi) => (isi && isi.trim() ? isi : penuh));
  }

  function _lepasPembungkusTebal(teks) {
    let hasil = teks;
    while (hasil.length > 4 && hasil.startsWith("**") && hasil.endsWith("**") && !hasil.slice(2, -2).includes("**")) {
      hasil = hasil.slice(2, -2);
    }
    return hasil;
  }

  function susunBarisTebalDariToken(tokens) {
    if (!Array.isArray(tokens) || tokens.length === 0) return "";
    const gabung = [];
    for (const item of tokens) {
      const teks = String(item && item.text !== undefined ? item.text : "")
        .replace(/\u200B/g, "")
        .replace(/\u00A0/g, " ");
      if (!teks) continue;
      const bold = Boolean(item && item.bold);
      const terakhir = gabung[gabung.length - 1];
      if (terakhir && terakhir.bold === bold) {
        terakhir.text += teks;
      } else {
        gabung.push({ text: teks, bold });
      }
    }
    return gabung.map(({ text, bold }) => {
      if (!bold) return text;
      const cocok = /^([ \t]*)([\s\S]*?)([ \t]*)$/.exec(text);
      const kiri = cocok ? cocok[1] : "";
      const isi = _lepasPembungkusTebal(cocok ? cocok[2] : text).trim();
      const kanan = cocok ? cocok[3] : "";
      if (!isi) return text;
      return `${kiri}**${isi}**${kanan}`;
    }).join("");
  }

  function normalisasiPenandaTebal(teks) {
    const baris = String(teks || "")
      .replace(/\r\n?/g, "\n")
      .replace(/\u200B/g, "")
      .replace(/\u00A0/g, " ")
      .split("\n")
      .map((line) => {
        let hasil = line.replace(/[ \t]+$/g, "");
        // Ciutkan ****teks**** menjadi **teks** agar pembungkusan ganda tidak menghapus format tebal.
        hasil = hasil.replace(/\*{4,}((?:[^*\n]|\*(?!\*))+?)\*{4,}/g, (penuh, isi) => (isi && isi.trim() ? `**${isi}**` : ""));
        // Gabungkan dua segmen tebal yang menempel (**a****b** -> **ab**).
        hasil = hasil.replace(/([^\s*])\*{4}([^\s*])/g, "$1$2");
        hasil = hasil.replace(/\*{4,}/g, "");
        hasil = hasil.replace(POLA_TEBAL, (penuh, isi) => {
          if (!isi || !isi.trim()) return isi || "";
          const cocok = /^([ \t]*)([\s\S]*?)([ \t]*)$/.exec(isi);
          return `${cocok[1]}**${cocok[2]}**${cocok[3]}`;
        });
        return hasil.replace(/[ \t]+$/g, "");
      });
    return baris.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
  }

  function teksKeHtmlEditorTebal(teks, escapeFn) {
    const bersih = String(teks || "").replace(/\r\n?/g, "\n");
    if (!bersih.trim()) return "";
    const paragraf = bersih.split(/\n+/).filter((p) => p.trim() !== "");
    return paragraf
      .map((p) => `<p>${formatTeksDenganTebalHtml(p, escapeFn, "")}</p>`)
      .join("");
  }

  function ringkasTeksDenganTebalHtml(teks, panjang = 200, escapeFn = null, tagClass = "") {
    const esc = typeof escapeFn === "function" ? escapeFn : escapeHtmlDasar;
    const batas = Math.max(0, Number(panjang) || 0);
    const sumber = String(teks || "").replace(/\s+/g, " ").trim();
    if (!sumber) return "";

    const segmen = [];
    const regex = new RegExp(POLA_TEBAL.source, "g");
    let indeks = 0;
    let cocok;
    while ((cocok = regex.exec(sumber)) !== null) {
      if (cocok.index > indeks) {
        segmen.push({ text: sumber.slice(indeks, cocok.index), bold: false });
      }
      const isi = cocok[1];
      if (isi && isi.trim()) {
        segmen.push({ text: isi, bold: true });
      } else {
        segmen.push({ text: cocok[0], bold: false });
      }
      indeks = regex.lastIndex;
    }
    if (indeks < sumber.length) {
      segmen.push({ text: sumber.slice(indeks), bold: false });
    }

    const polos = segmen.map((s) => s.text).join("");
    let targetLen = polos.length;
    let terpotong = false;
    if (polos.length > batas) {
      terpotong = true;
      const sub = polos.slice(0, batas);
      const spasiTerakhir = sub.lastIndexOf(" ");
      targetLen = spasiTerakhir > batas * 0.6 ? spasiTerakhir : batas;
    }

    const kelasAttr = tagClass ? ` class="${escapeHtmlDasar(tagClass)}"` : "";
    let sisa = targetLen;
    let html = "";
    for (const s of segmen) {
      if (sisa <= 0) break;
      const potong = s.text.slice(0, sisa);
      sisa -= potong.length;
      if (!potong) continue;
      html += s.bold ? `<strong${kelasAttr}>${esc(potong)}</strong>` : esc(potong);
    }
    return terpotong ? html.replace(/[ \t]+$/g, "") + "..." : html;
  }

  function toggleTeksTebalTextarea(teks, start, end) {
    const nilai = String(teks || "");
    const awal = Math.max(0, Math.min(Number(start) || 0, nilai.length));
    const akhir = Math.max(awal, Math.min(Number(end) || awal, nilai.length));

    if (awal === akhir) {
      const placeholder = "teks tebal";
      const sisipan = `**${placeholder}**`;
      const hasil = nilai.slice(0, awal) + sisipan + nilai.slice(akhir);
      return {
        value: hasil,
        selectionStart: awal + 2,
        selectionEnd: awal + 2 + placeholder.length,
      };
    }

    const terpilih = nilai.slice(awal, akhir);
    // Jika teks yang dipilih sudah terbungkus **...**, lepaskan penanda tebalnya.
    if (terpilih.length > 4 && terpilih.startsWith("**") && terpilih.endsWith("**") && !terpilih.slice(2, -2).includes("**")) {
      const dalam = terpilih.slice(2, -2);
      return {
        value: nilai.slice(0, awal) + dalam + nilai.slice(akhir),
        selectionStart: awal,
        selectionEnd: awal + dalam.length,
      };
    }

    // Jika tanda ** berada tepat di luar area seleksi, lepaskan juga.
    if (awal >= 2 && nilai.slice(awal - 2, awal) === "**" && nilai.slice(akhir, akhir + 2) === "**") {
      return {
        value: nilai.slice(0, awal - 2) + terpilih + nilai.slice(akhir + 2),
        selectionStart: awal - 2,
        selectionEnd: akhir - 2,
      };
    }

    return {
      value: nilai.slice(0, awal) + `**${terpilih}**` + nilai.slice(akhir),
      selectionStart: awal + 2,
      selectionEnd: akhir + 2,
    };
  }

  const KETENTUAN_FOTO_DEFAULT = [
    "Pas foto terbaru dengan wajah terlihat jelas dan menghadap kamera.",
    "Berpakaian rapi, sopan, dan berlatar belakang polos sesuai arahan panitia.",
    "Gunakan file foto berformat JPG, PNG, atau WebP.",
  ];

  const PENGATURAN_PENDAFTARAN_DEFAULT = {
    dibuka: true,
    judul: "Pendaftaran Anggota Baru HIMPALUBI",
    deskripsi: "Isi formulir pendaftaran di bawah ini untuk bergabung menjadi anggota aktif Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.",
    info: "",
    pesanTutup: "Pendaftaran anggota baru periode ini sedang ditutup sementara. Pantau pengumuman pembukaan berikutnya melalui halaman Berita atau media sosial resmi HIMPALUBI.",
    catatan: "Pastikan seluruh data yang diisi telah sesuai dan dapat dihubungi melalui WhatsApp.",
    tombol: "Kirim Pendaftaran",
    pesanSukses: "Pendaftaran berhasil dikirim. Tim pengurus akan menghubungi kamu.",
    fotoWajib: true,
    fotoMaksMb: 2,
    fotoKetentuan: "",
    oprecAktif: false,
  };

  function normalisasiMaksMbFoto(nilai, defaultVal = 2) {
    const n = Number.parseInt(String(nilai === undefined || nilai === null ? "" : nilai), 10);
    if (!Number.isFinite(n)) return defaultVal;
    return Math.min(5, Math.max(1, n));
  }

  function validasiMetadataFotoPendaftar(file, maksMb = 2) {
    if (!file || typeof file !== "object") {
      return { valid: false, alasan: "Pilih file pas foto terlebih dahulu." };
    }
    const batasMb = normalisasiMaksMbFoto(maksMb, 2);
    const batasByte = batasMb * 1024 * 1024;
    const nama = String(file.name || "").trim();
    const tipe = String(file.type || "").trim().toLowerCase();
    const ukuran = Number(file.size);
    const mimeAman = /^image\/(jpeg|jpg|png|webp)$/;
    const ekstensiAman = /\.(jpe?g|png|webp)$/i;

    if (tipe) {
      if (!mimeAman.test(tipe)) {
        return { valid: false, alasan: "Format foto harus JPG, PNG, atau WebP." };
      }
      if (nama && /\.[a-z0-9]+$/i.test(nama) && !ekstensiAman.test(nama)) {
        return { valid: false, alasan: "Ekstensi file foto harus .jpg, .jpeg, .png, atau .webp." };
      }
    } else if (!ekstensiAman.test(nama)) {
      return { valid: false, alasan: "Format foto harus JPG, PNG, atau WebP." };
    }

    if (!Number.isFinite(ukuran) || ukuran <= 0) {
      return { valid: false, alasan: "File foto kosong atau tidak dapat dibaca." };
    }
    if (ukuran > batasByte) {
      return { valid: false, alasan: `Ukuran foto melebihi batas maksimal ${batasMb} MB.` };
    }
    return { valid: true, alasan: "" };
  }

  function apakahMagicBytesFotoValid(bytes) {
    if (!bytes || typeof bytes.length !== "number" || bytes.length < 3) return false;
    const b = bytes;
    // JPEG: FF D8 FF
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      b.length >= 8 &&
      b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
    ) {
      return true;
    }
    // WebP: RIFF....WEBP
    if (
      b.length >= 12 &&
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
    ) {
      return true;
    }
    return false;
  }

  function apakahPathFotoPendaftarAman(rawPath) {
    return (
      typeof rawPath === "string" &&
      rawPath.length <= 160 &&
      /^pendaftar\/[0-9]{10,16}-[a-z0-9]{6,16}\.jpg$/.test(rawPath)
    );
  }

  function buatNamaFileFotoPendaftar(nowMs, randToken) {
    const tsNum = Number.isFinite(Number(nowMs)) ? Math.floor(Number(nowMs)) : Date.now();
    const ts = String(tsNum >= 1000000000 ? tsNum : Date.now()).slice(0, 16);
    let token = String(randToken || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
    while (token.length < 10) {
      if (typeof globalThis !== "undefined" && globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
        const arr = new Uint8Array(8);
        globalThis.crypto.getRandomValues(arr);
        token += Array.from(arr, (n) => (n % 36).toString(36)).join("");
      } else {
        token += Math.random().toString(36).slice(2, 10);
      }
      token = token.slice(0, 12);
    }
    return `pendaftar/${ts}-${token}.jpg`;
  }

  function pecahDaftarKetentuanFoto(rawText) {
    const teks = typeof rawText === "string" ? rawText : "";
    const baris = teks
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/^[-*•·]+\s*/, "").trim())
      .filter(Boolean);
    return baris.length ? baris : [...KETENTUAN_FOTO_DEFAULT];
  }

  function tentukanJalurPendaftaran(oprecAktif, queryParam) {
    if (oprecAktif !== true) return "anggota";
    const q = String(queryParam || "").trim().toLowerCase();
    return q === "oprec" || q === "pengurus" ? "oprec" : "anggota";
  }

  function parseStatusDibuka(nilai, defaultVal = true) {
    if (nilai === undefined || nilai === null) return defaultVal;
    if (typeof nilai === "boolean") return nilai;
    if (typeof nilai === "number") return nilai !== 0;
    if (typeof nilai === "string") {
      const s = nilai.trim().toLowerCase();
      if (!s) return defaultVal;
      if (["false", "0", "tutup", "ditutup", "closed", "no", "tidak", "nonaktif", "off"].includes(s)) return false;
      if (["true", "1", "buka", "dibuka", "open", "yes", "ya", "aktif", "on"].includes(s)) return true;
    }
    return defaultVal;
  }

  function normalisasiPengaturanPendaftaran(data) {
    const d = data || {};
    const dibuka = parseStatusDibuka(d.pendaftaran_dibuka, PENGATURAN_PENDAFTARAN_DEFAULT.dibuka);
    const ambil = (kunci, cadangan) => {
      const val = typeof d[kunci] === "string" ? d[kunci].trim() : "";
      return val || cadangan;
    };
    return {
      dibuka,
      judul: ambil("pendaftaran_judul", PENGATURAN_PENDAFTARAN_DEFAULT.judul),
      deskripsi: ambil("pendaftaran_deskripsi", PENGATURAN_PENDAFTARAN_DEFAULT.deskripsi),
      info: typeof d.pendaftaran_info === "string" ? d.pendaftaran_info.trim() : "",
      pesanTutup: ambil("pendaftaran_pesan_tutup", PENGATURAN_PENDAFTARAN_DEFAULT.pesanTutup),
      catatan: ambil("pendaftaran_catatan", PENGATURAN_PENDAFTARAN_DEFAULT.catatan),
      tombol: ambil("pendaftaran_tombol", PENGATURAN_PENDAFTARAN_DEFAULT.tombol),
      pesanSukses: ambil("pendaftaran_pesan_sukses", PENGATURAN_PENDAFTARAN_DEFAULT.pesanSukses),
      fotoWajib: parseStatusDibuka(d.pendaftaran_foto_wajib, PENGATURAN_PENDAFTARAN_DEFAULT.fotoWajib),
      fotoMaksMb: normalisasiMaksMbFoto(d.pendaftaran_foto_maks_mb, PENGATURAN_PENDAFTARAN_DEFAULT.fotoMaksMb),
      fotoKetentuan: typeof d.pendaftaran_foto_ketentuan === "string" ? d.pendaftaran_foto_ketentuan.trim() : "",
      oprecAktif: parseStatusDibuka(d.oprec_aktif, false),
    };
  }

  function tentukanTampilanPendaftaran(data, fetchError = false) {
    const cfg = normalisasiPengaturanPendaftaran(fetchError ? {} : data);
    if (fetchError) {
      return {
        mode: "error",
        tampilForm: false,
        tampilTutup: false,
        tampilInfo: false,
        cfg,
      };
    }
    if (!cfg.dibuka) {
      return {
        mode: "tutup",
        tampilForm: false,
        tampilTutup: true,
        tampilInfo: false,
        cfg,
      };
    }
    return {
      mode: "buka",
      tampilForm: true,
      tampilTutup: false,
      tampilInfo: Boolean(cfg.info),
      cfg,
    };
  }

  const PETA_GRUP_SIDEBAR_ADMIN = {
    "ringkasan": null,
    "kelola-anggota": "organisasi",
    "kelola-struktur": "organisasi",
    "kelola-mitra": "organisasi",
    "kelola-pendaftaran": "pendaftaran",
    "kelola-oprec": "pendaftaran",
    "kelola-kepanitiaan": "pendaftaran",
    "kelola-aspirasi": "pendaftaran",
    "kelola-konten": "konten",
    "kelola-galeri": "konten",
    "kelola-lomba": "konten",
    "kelola-faq": "konten",
    "kelola-testimoni": "konten",
    "kelola-pengaturan": "sistem",
    "kelola-admin": "sistem",
  };

  function grupSidebarUntukBagian(idBagian) {
    const key = String(idBagian || "").trim();
    return Object.prototype.hasOwnProperty.call(PETA_GRUP_SIDEBAR_ADMIN, key)
      ? PETA_GRUP_SIDEBAR_ADMIN[key]
      : null;
  }

  function hitungDistribusiStatusPendaftaran(baris) {
    const list = Array.isArray(baris) ? baris : [];
    let menunggu = 0;
    let diterima = 0;
    let ditolak = 0;
    for (const item of list) {
      const s = String(item?.status || "").trim().toLowerCase();
      if (s === "diterima") diterima += 1;
      else if (s === "ditolak") ditolak += 1;
      else menunggu += 1;
    }
    const total = list.length;
    const persen = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return {
      total,
      menunggu,
      diterima,
      ditolak,
      persenMenunggu: persen(menunggu),
      persenDiterima: persen(diterima),
      persenDitolak: persen(ditolak),
    };
  }

  function hitungStatusRekrutmenDariBaris(rows) {
    const hasil = {
      oprecAktif: false,
      panitiaAktif: false,
      pengumumanOprecTerbit: false,
      pengumumanPanitiaTerbit: false,
    };
    if (!Array.isArray(rows)) return hasil;
    rows.forEach((row) => {
      if (!row || typeof row !== "object") return;
      const kunci = String(row.kunci || "").trim().toLowerCase();
      if (kunci === "oprec") {
        hasil.oprecAktif = row.aktif === true;
        hasil.pengumumanOprecTerbit = row.pengumuman_terbit === true;
      } else if (kunci === "kepanitiaan") {
        hasil.panitiaAktif = row.aktif === true;
        hasil.pengumumanPanitiaTerbit = row.pengumuman_terbit === true;
      }
    });
    return hasil;
  }

  function tentukanMenuPendaftaran(status) {
    const s = status && typeof status === "object" ? status : {};
    const oprecAktif = s.oprecAktif === true;
    const panitiaAktif = s.panitiaAktif === true;
    const pengumumanTerbit = s.pengumumanOprecTerbit === true || s.pengumumanPanitiaTerbit === true;
    const pakaiDropdown = oprecAktif || panitiaAktif;
    return {
      mode: pakaiDropdown ? "dropdown" : "langsung",
      pakaiDropdown,
      tampilOprec: oprecAktif,
      tampilPanitia: panitiaAktif,
      tampilPengumuman: pengumumanTerbit,
      jumlahPilihan: 1 + (oprecAktif ? 1 : 0) + (panitiaAktif ? 1 : 0),
    };
  }

  return {
    DIVISI_STANDAR,
    KOLOM_PENDAFTAR_EXCEL,
    KOLOM_ANGGOTA_EXCEL,
    KETENTUAN_FOTO_DEFAULT,
    PENGATURAN_PENDAFTARAN_DEFAULT,
    rapikanNama,
    klasifikasiDivisiStruktur,
    urutkanDivisiStruktur,
    apakahKaprodi,
    apakahDekan,
    apakahKetuaUmum,
    susunBaganStruktur,
    apakahPimpinanNonMahasiswa,
    kelompokkanPerAngkatan,
    siapkanSheetPendaftar,
    siapkanSheetAnggota,
    cariKandidatAnggota,
    cocokkanAnggota,
    lengkapiDataAnggota,
    rencanaSimpanStruktur,
    validasiAksiPeranAdmin,
    formatSlugPeriode,
    cocokkanPeriodeDariParameter,
    navigasiPeriodeStruktur,
    susunTautanBagikanArtikel,
    buatUrlCallbackOauth,
    ekstrakPayloadCallbackOauth,
    apakahDiDalamIframe,
    apakahJalurServerDiblokir,
    amankanSelExcel,
    idAtributAman,
    urlOauthSupabaseAman,
    hrefInternalAtauHttpAman,
    ringkasDivisiBeranda,
    susunBeritaEditorialBeranda,
    apakahViewportDesktopAdmin,
    hitungStatusSidebarAdmin,
    grupSidebarUntukBagian,
    hitungDistribusiStatusPendaftaran,
    formatTeksDenganTebalHtml,
    bersihkanPenandaTebal,
    susunBarisTebalDariToken,
    normalisasiPenandaTebal,
    teksKeHtmlEditorTebal,
    ringkasTeksDenganTebalHtml,
    toggleTeksTebalTextarea,
    normalisasiMaksMbFoto,
    validasiMetadataFotoPendaftar,
    apakahMagicBytesFotoValid,
    apakahPathFotoPendaftarAman,
    buatNamaFileFotoPendaftar,
    pecahDaftarKetentuanFoto,
    tentukanJalurPendaftaran,
    parseStatusDibuka,
    normalisasiPengaturanPendaftaran,
    tentukanTampilanPendaftaran,
    hitungStatusRekrutmenDariBaris,
    tentukanMenuPendaftaran,
  };
});


