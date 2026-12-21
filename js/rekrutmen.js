// =========================================================
// HIMPALUBI: Modul OPREC Pengurus & Pendaftaran Kepanitiaan
// Terpisah dari formulir Pendaftaran Anggota Baru (pendaftaran.html).
// =========================================================

(function (global) {
  "use strict";

  const REGEX_NIM = /^[A-Za-z0-9]{6,20}$/;
  const REGEX_WA = /^(\+62|62|0)8[0-9]{8,12}$/;
  const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const STORAGE_KEY_OPREC = "himpalubi_draf_oprec_pengurus_v1";
  const STORAGE_KEY_PANITIA = "himpalubi_draf_kepanitiaan_v1";
  const STORAGE_KEY_KONFIG_OPREC = "himpalubi_ketentuan_oprec_draf_v1";
  const STORAGE_KEY_KONFIG_PANITIA = "himpalubi_ketentuan_kepanitiaan_draf_v1";

  const BIDANG_OPREC = [
    {
      id: "bph",
      kelompok: "BPH",
      nama: "Badan Pengurus Harian (BPH)",
      ikon: "account_balance",
      peran: "Ketum & Wakil Ketum, Sekretaris, Bendahara",
      deskripsi: "Memimpin arah gerak organisasi, menjaga koordinasi seluruh bidang, mengelola administrasi surat-menyurat, arsip, serta transparansi keuangan HIMPALUBI.",
      tugas: [
        "Menentukan kebijakan umum, jadwal besar, dan evaluasi kinerja seluruh bidang kepengurusan.",
        "Mengelola proposal, LPJ, surat resmi, notulensi rapat, dan pengarsipan dokumen organisasi.",
        "Mengatur pencatatan kas masuk/keluar, RAB kegiatan, dan laporan keuangan yang transparan.",
      ],
      kualifikasi: [
        "Memiliki komitmen tinggi, kepemimpinan kolaboratif, dan integritas organisasi.",
        "Teliti dalam administrasi dokumen, surat resmi, atau pengelolaan keuangan.",
        "Komunikatif dan mampu menjaga koordinasi lintas bidang tepat waktu.",
      ],
    },
    {
      id: "it",
      kelompok: "IT",
      nama: "Informasi Teknologi (IT)",
      ikon: "computer",
      peran: "Website, Sistem & Media Digital",
      deskripsi: "Mengelola website resmi, sistem pendataan digital, desain visual, serta mendukung kebutuhan teknis dan teknologi yang ramah aksesibilitas.",
      tugas: [
        "Mengelola pembaruan informasi website resmi, formulir daring, dan arsip digital organisasi.",
        "Merancang desain grafis, infografis, video publikasi, serta dokumentasi digital kegiatan.",
        "Mendukung penerapan prinsip aksesibilitas digital seperti alt text dan kontras terbaca.",
      ],
      kualifikasi: [
        "Tertarik pada website, desain grafis, dokumentasi digital, atau pengelolaan sistem.",
        "Teliti terhadap kerapian tampilan, keterbacaan konten, dan konsistensi jadwal publikasi.",
        "Terbuka mempelajari teknologi pendukung pendidikan inklusif.",
      ],
    },
    {
      id: "litbang",
      kelompok: "LITBANG",
      nama: "LITBANG",
      ikon: "science",
      peran: "Penelitian & Pengembangan",
      deskripsi: "Melaksanakan kajian keilmuan, riset kebutuhan mahasiswa, evaluasi program kerja, serta pengembangan inovasi di bidang Pendidikan Luar Biasa.",
      tugas: [
        "Menyusun kajian, survei evaluasi kegiatan, dan pemetaan kebutuhan akademik mahasiswa PLB.",
        "Mengembangkan gagasan inovasi program kerja berbasis data dan isu pendidikan khusus.",
        "Memfasilitasi diskusi ilmiah, literasi, serta persiapan kompetisi karya tulis atau inovasi.",
      ],
      kualifikasi: [
        "Memiliki rasa ingin tahu tinggi, kritis, dan terbiasa menyusun rangkuman berbasis data.",
        "Mampu bekerja sistematis dalam riset sederhana maupun penyusunan laporan evaluasi.",
        "Terbuka mendengarkan berbagai sudut pandang secara objektif.",
      ],
    },
    {
      id: "pm",
      kelompok: "PM",
      nama: "Pengabdian Masyarakat (PM)",
      ikon: "volunteer_activism",
      peran: "Aksi Sosial & Kemitraan SLB",
      deskripsi: "Merancang dan menjalankan kegiatan pengabdian kepada masyarakat, kolaborasi bersama SLB dan komunitas disabilitas, serta kampanye kepedulian sosial.",
      tugas: [
        "Menginisiasi bakti sosial, kunjungan edukatif, dan pendampingan bersama mitra SLB atau komunitas.",
        "Mengoordinasikan relawan mahasiswa dalam program kemanusiaan dan edukasi inklusi.",
        "Menyusun laporan dampak kegiatan pengabdian masyarakat secara rapi dan terukur.",
      ],
      kualifikasi: [
        "Memiliki empati, kepedulian sosial tinggi, dan menghargai keberagaman kondisi disabilitas.",
        "Siap terjun langsung ke lapangan dan beradaptasi dengan kebutuhan mitra.",
        "Mampu bekerja kompak dalam tim lintas angkatan.",
      ],
    },
    {
      id: "psda",
      kelompok: "PSDA",
      nama: "Pengembangan Sumber Daya Anggota (PSDA)",
      ikon: "diversity_3",
      peran: "Kaderisasi & Penguatan Anggota",
      deskripsi: "Mengelola alur pembinaan anggota baru, penguatan solidaritas internal, pelatihan kepemimpinan, serta pemetaan dan pengembangan potensi anggota.",
      tugas: [
        "Menyiapkan penerimaan, orientasi, dan pendampingan anggota baru Pendidikan Luar Biasa.",
        "Menyelenggarakan upgrading pengurus, forum refleksi, dan kegiatan penguatan kapasitas.",
        "Memantau keaktifan serta menjaga iklim organisasi yang aman, suportif, dan inklusif.",
      ],
      kualifikasi: [
        "Ramah, inklusif, dan senang mendampingi proses tumbuh kembang rekan sebaya.",
        "Mampu memfasilitasi diskusi kelompok dan kegiatan kebersamaan secara tertib.",
        "Siap menjadi jembatan aspirasi dan solidaritas antarangkatan.",
      ],
    },
    {
      id: "public-relation",
      kelompok: "Public Relation",
      nama: "Public Relation",
      ikon: "handshake",
      peran: "Humas, Komunikasi & Relasi Eksternal",
      deskripsi: "Membangun komunikasi resmi dan hubungan baik antara HIMPALUBI dengan mahasiswa, program studi, alumni, HMPS/UKM, dan mitra eksternal.",
      tugas: [
        "Mengelola komunikasi undangan, kerja sama, surat keluar, dan kunjungan kelembagaan.",
        "Menjadi narahubung resmi bagi peserta kegiatan, tamu, narasumber, dan mitra luar.",
        "Menjaga citra positif, keterbukaan informasi, dan responsivitas layanan pesan himpunan.",
      ],
      kualifikasi: [
        "Sopan, komunikatif, dan percaya diri menyampaikan pesan secara lisan maupun tertulis.",
        "Responsif dalam menindaklanjuti koordinasi internal dan eksternal.",
        "Mampu merepresentasikan nilai inklusif HIMPALUBI dengan profesional.",
      ],
    },
    {
      id: "sarpras",
      kelompok: "Sarana dan Prasarana",
      nama: "Sarana dan Prasarana",
      ikon: "inventory_2",
      peran: "Logistik, Inventaris & Perlengkapan",
      deskripsi: "Mengelola pendataan inventaris sekretariat, kesiapan ruang dan perlengkapan kegiatan, serta dukungan sarana yang aman dan aksesibel.",
      tugas: [
        "Mendata, merawat, dan mencatat peminjaman seluruh inventaris organisasi secara tertib.",
        "Menyiapkan kebutuhan perlengkapan, tata ruang, dan perangkat teknis pada tiap agenda.",
        "Memastikan jalur gerak dan fasilitas kegiatan mudah diakses oleh seluruh peserta.",
      ],
      kualifikasi: [
        "Sigap, bertanggung jawab, dan teliti dalam pencatatan maupun perawatan barang.",
        "Kooperatif saat persiapan lapangan maupun penataan kembali seusai kegiatan.",
        "Memahami dasar kebutuhan ruang kegiatan yang rapi, aman, dan ramah aksesibilitas.",
      ],
    },
  ];

  const KEGIATAN_PANITIA = [
    {
      id: "seminar-inklusi",
      status: "dibuka",
      statusLabel: "Pendaftaran Dibuka",
      kategori: "Akademik & Advokasi",
      nama: "Seminar & Workshop Pendidikan Inklusif",
      jadwal: "Menyesuaikan kalender akademik periode berjalan",
      lokasi: "Aula Kampus / Luring & Daring",
      ringkasan: "Forum edukasi, diskusi praktik baik pembelajaran ramah disabilitas, serta pelatihan dasar aksesibilitas bagi mahasiswa dan pendidik.",
      estimasiDivisi: "Acara, Humas & LO, PDD, Perlengkapan, Pendamping Inklusi",
    },
    {
      id: "pengabdian-slb",
      status: "dibuka",
      statusLabel: "Pendaftaran Dibuka",
      kategori: "Pengabdian Masyarakat",
      nama: "Aksi Sosial & Kunjungan Mitra SLB",
      jadwal: "Agenda semester berjalan (jadwal pasti diumumkan via grup)",
      lokasi: "Sekolah Luar Biasa / Komunitas Mitra Jember",
      ringkasan: "Kegiatan pendampingan belajar kreatif, permainan edukatif inklusif, dan berbagi praktik baik bersama peserta didik serta guru di mitra SLB.",
      estimasiDivisi: "Acara, Konsumsi, Logistik, Dokumentasi, Pendamping Inklusi",
    },
    {
      id: "penerimaan-maba",
      status: "akan-datang",
      statusLabel: "Akan Datang",
      kategori: "Kaderisasi",
      nama: "Orientasi & Penyambutan Mahasiswa Baru PLB",
      jadwal: "Menjelang tahun akademik baru",
      lokasi: "Lingkungan Kampus UNIPAR Jember",
      ringkasan: "Rangkaian pengenalan prodi Pendidikan Luar Biasa, nilai kebersamaan HIMPALUBI, dan pendampingan adaptasi kampus untuk mahasiswa baru.",
      estimasiDivisi: "Acara, Sekretaris, Bendahara, Humas & LO, PDD, Konsumsi",
    },
    {
      id: "peringatan-hdi",
      status: "akan-datang",
      statusLabel: "Akan Datang",
      kategori: "Kampanye Publik",
      nama: "Peringatan Hari Disabilitas Internasional (HDI)",
      jadwal: "Desember (menyesuaikan rangkaian kegiatan tahunan)",
      lokasi: "Kampus & Ruang Publik Jember",
      ringkasan: "Panggung ekspresi inklusif, pameran karya mahasiswa, edukasi bahasa isyarat dasar, dan kampanye kesetaraan aksesibilitas.",
      estimasiDivisi: "Acara, Humas, PDD, Perlengkapan & Teknis, Pendamping Inklusi",
    },
  ];

  const DIVISI_PANITIA = [
    {
      id: "acara",
      nama: "Acara & Konsep",
      ikon: "event_note",
      deskripsi: "Menyusun konsep, alur rundown, tema, serta mengoordinasikan kelancaran acara dari pembukaan hingga penutupan.",
      tugas: [
        "Menyiapkan rundown, skenario MC, serta pembagian peran hari pelaksanaan.",
        "Berkoordinasi dengan narasumber, moderator, dan seluruh sie.",
      ],
    },
    {
      id: "sekretaris",
      nama: "Sekretaris & Administrasi",
      ikon: "description",
      deskripsi: "Mengelola surat menyurat, daftar hadir, proposal, pengarsipan dokumen, dan sertifikat kegiatan.",
      tugas: [
        "Membuat undangan, daftar presensi peserta, serta notula rapat panitia.",
        "Membantu penyusunan laporan pertanggungjawaban kegiatan.",
      ],
    },
    {
      id: "bendahara",
      nama: "Bendahara & Keuangan",
      ikon: "payments",
      deskripsi: "Mencatat pemasukan, pengeluaran, bukti transaksi, serta menyusun rekap keuangan panitia secara terbuka.",
      tugas: [
        "Menyusun rencana anggaran biaya (RAB) bersama ketua pelaksana.",
        "Mengarsipkan seluruh nota dan laporan penggunaan dana.",
      ],
    },
    {
      id: "humas",
      nama: "Humas, Registrasi & LO",
      ikon: "support_agent",
      deskripsi: "Mengelola publikasi eksternal, registrasi peserta, informasi acara, serta pendampingan tamu dan narasumber.",
      tugas: [
        "Menjawab pertanyaan peserta dan menyampaikan pengumuman jadwal.",
        "Menyambut serta mendampingi narasumber atau tamu undangan.",
      ],
    },
    {
      id: "pdd",
      nama: "Publikasi, Desain & Dokumentasi",
      ikon: "photo_camera",
      deskripsi: "Membuat media visual promosi, kebutuhan panggung/layar, serta mendokumentasikan jalannya kegiatan.",
      tugas: [
        "Merancang poster, spanduk, sertifikat, dan konten publikasi yang mudah dibaca.",
        "Mengambil foto/video dokumentasi serta menyusun arsip kegiatan.",
      ],
    },
    {
      id: "perlengkapan",
      nama: "Perlengkapan & Teknis",
      ikon: "handyman",
      deskripsi: "Menyiapkan tata ruang, perangkat audio visual, jaringan pendukung, dan peralatan operasional di lokasi.",
      tugas: [
        "Mendata kebutuhan alat, memesan ruang, dan melakukan uji suara/proyektor.",
        "Memastikan jalur gerak lokasi tetap rapi dan aman diakses.",
      ],
    },
    {
      id: "konsumsi",
      nama: "Konsumsi & Logistik",
      ikon: "restaurant",
      deskripsi: "Mengatur pemesanan, pembagian, dan kerapian konsumsi bagi peserta, panitia, serta tamu kegiatan.",
      tugas: [
        "Menyesuaikan jumlah porsi dan mencatat kebutuhan khusus bila ada.",
        "Mengatur distribusi tepat waktu sesuai jadwal istirahat.",
      ],
    },
    {
      id: "inklusi",
      nama: "Pendamping Inklusi & Aksesibilitas",
      ikon: "sign_language",
      deskripsi: "Mendukung kenyamanan peserta disabilitas melalui pendampingan ramah, teks/subtitle, atau koordinasi juru bahasa isyarat.",
      tugas: [
        "Menyiapkan panduan aksesibilitas lokasi dan informasi tanpa hambatan.",
        "Berkoordinasi dengan panitia acara terkait kebutuhan khusus peserta.",
      ],
    },
  ];

  const KONFIG_OPREC_BAWAAN = {
    judul: "Membangun Kepengurusan yang Kolaboratif dan Inklusif",
    periode: "Periode 2026/2027",
    deskripsi: "Open Recruitment (OPREC) Pengurus adalah jalur seleksi khusus bagi mahasiswa yang ingin mengambil peran lebih aktif sebagai fungsionaris HIMPALUBI UNIPAR Jember selama satu periode kepengurusan. Halaman ini terpisah dari pendaftaran anggota baru dan ditujukan untuk calon pengurus yang siap mengelola program kerja, advokasi, serta layanan kemahasiswaan.",
    jadwalRingkas: "Pendaftaran dibuka sesuai pengumuman resmi pengurus periode berjalan.",
    persyaratan: [
      "Mahasiswa aktif Program Studi Pendidikan Luar Biasa UNIPAR Jember.",
      "Memiliki minat untuk belajar, bekerja dalam tim, dan menjaga etika organisasi.",
      "Bersedia berkomitmen aktif selama satu periode kepengurusan.",
      "Tidak sedang melanggar tata tertib akademik maupun kode etik kemahasiswaan.",
      "Bersedia mengikuti seluruh rangkaian seleksi administrasi dan wawancara.",
      "Menyiapkan ide kontribusi sederhana untuk bidang yang dipilih.",
    ],
    ketentuanDokumen: "Siapkan tautan portofolio/CV (opsional) dan rencana kontribusi singkat untuk bidang pilihan Anda.",
    infoPengumuman: "Seluruh hasil seleksi administrasi maupun kelulusan akhir disampaikan melalui papan pengumuman resmi website HIMPALUBI (halaman Berita), akun Instagram resmi, dan nomor WhatsApp panitia. Pastikan nomor WhatsApp dan email yang Anda isi aktif.",
    tahapan: [
      { judul: "Pendaftaran Online", sub: "Tahap 1 · Periode dibuka sesuai pengumuman", isi: "Calon pengurus mengisi formulir OPREC khusus, memilih maksimal dua bidang, dan menuliskan rencana kontribusi singkat." },
      { judul: "Seleksi Administrasi", sub: "Tahap 2 · Verifikasi berkas oleh panitia", isi: "Tim seleksi memeriksa kesesuaian data mahasiswa, kelengkapan formulir, dan kecocokan awal dengan pilihan bidang." },
      { judul: "Wawancara & Uji Komitmen", sub: "Tahap 3 · Luring atau daring sesuai kesepakatan", isi: "Sesi diskusi santai seputar motivasi, pengalaman, kesiapan waktu, serta pemecahan masalah sederhana dalam tim." },
      { judul: "Pengumuman & Pelantikan", sub: "Tahap 4 · Kanal resmi & WhatsApp pendaftar", isi: "Hasil seleksi diumumkan melalui halaman Berita/Pengumuman dan pesan langsung kepada peserta sebelum sesi pelantikan pengurus." },
    ],
    daftarBidang: BIDANG_OPREC.map((b) => ({
      ...b,
      tugas: [...b.tugas],
      kualifikasi: [...b.kualifikasi],
    })),
  };

  const KONFIG_PANITIA_BAWAAN = {
    judul: "Kegiatan yang Membuka Pendaftaran Panitia",
    periode: "Periode Berjalan 2026",
    deskripsi: "Halaman ini dirancang untuk berbagai kegiatan HIMPALUBI pada periode saat ini maupun mendatang. Pilih kegiatan yang Anda minati agar langsung terpilih pada formulir pendaftaran.",
    persyaratan: [
      "Mahasiswa aktif UNIPAR Jember (prioritas Program Studi Pendidikan Luar Biasa).",
      "Berkomitmen menghadiri rapat koordinasi dan pelaksanaan kegiatan.",
      "Bertanggung jawab atas tugas divisi dan terbuka bekerja sama.",
      "Menjaga sikap ramah, inklusif, dan saling menghormati di lingkungan kegiatan.",
      "Bersedia menyampaikan catatan kebutuhan aksesibilitas agar panitia dapat mendukung kenyamanan bersama.",
    ],
    infoPengumuman: "Panitia terpilih menerima pengumuman pembagian sie dan tautan grup koordinasi melalui nomor WhatsApp aktif yang didaftarkan.",
    mekanisme: [
      { judul: "Pilih Kegiatan & Isi Formulir", isi: "Tentukan kegiatan serta pilihan divisi utama dan cadangan sebelum batas waktu pendaftaran yang diumumkan panitia inti." },
      { judul: "Kurasi & Konfirmasi Singkat", isi: "Koordinator kegiatan meninjau ketersediaan waktu, minat divisi, serta kebutuhan kapasitas tiap sie." },
      { judul: "Pengumuman Pembagian Sie & Rapat Perdana", isi: "Panitia terpilih menerima tautan grup koordinasi melalui WhatsApp untuk mengikuti rapat perdana dan pembagian tugas teknis." },
    ],
    kegiatanText: KEGIATAN_PANITIA.map((k) => `${k.nama} | ${k.status} | ${k.kategori} | ${k.jadwal} | ${k.lokasi} | ${k.estimasiDivisi}`).join("\n"),
    divisiText: DIVISI_PANITIA.map((d) => `${d.nama} | ${d.deskripsi}`).join("\n"),
  };

  function pecahBarisBersih(raw) {
    return String(raw || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function parseDaftarKegiatanPanitiaText(raw) {
    const lines = pecahBarisBersih(raw);
    if (!lines.length) return KEGIATAN_PANITIA.slice();
    return lines.map((ln, idx) => {
      const p = ln.split("|").map((x) => x.trim());
      const statusRaw = (p[1] || "dibuka").toLowerCase();
      const status = statusRaw.includes("datang") ? "akan-datang" : "dibuka";
      return {
        id: `keg-custom-${idx + 1}`,
        nama: p[0] || `Kegiatan ${idx + 1}`,
        status,
        statusLabel: status === "akan-datang" ? "Akan Datang" : "Pendaftaran Dibuka",
        kategori: p[2] || "Agenda HIMPALUBI",
        jadwal: p[3] || "Menyesuaikan pengumuman resmi",
        lokasi: p[4] || "Kampus UNIPAR Jember",
        estimasiDivisi: p[5] || "Acara, Humas, PDD, Perlengkapan",
        ringkasan: p[6] || "Kegiatan HIMPALUBI terbuka bagi mahasiswa yang ingin berkontribusi langsung dalam kepanitiaan.",
      };
    });
  }

  function parseDaftarDivisiPanitiaText(raw) {
    const lines = pecahBarisBersih(raw);
    if (!lines.length) return DIVISI_PANITIA.slice();
    return lines.map((ln, idx) => {
      const p = ln.split("|").map((x) => x.trim());
      const nama = p[0] || `Divisi ${idx + 1}`;
      const matchLama = DIVISI_PANITIA.find((d) => d.nama.toLowerCase() === nama.toLowerCase());
      return {
        id: matchLama ? matchLama.id : `div-custom-${idx + 1}`,
        nama,
        ikon: matchLama ? matchLama.ikon : "groups",
        deskripsi: p[1] || (matchLama ? matchLama.deskripsi : "Bertanggung jawab mendukung kelancaran teknis dan koordinasi kegiatan."),
        tugas: matchLama ? matchLama.tugas : ["Berkoordinasi dengan koordinator sie dan ketua pelaksana."],
      };
    });
  }

  function bacaKonfigDraf(key, bawaan) {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
      if (!raw) return JSON.parse(JSON.stringify(bawaan));
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return JSON.parse(JSON.stringify(bawaan));
      return { ...JSON.parse(JSON.stringify(bawaan)), ...parsed };
    } catch {
      return JSON.parse(JSON.stringify(bawaan));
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
    const cfg = bacaKonfigDraf(STORAGE_KEY_KONFIG_OPREC, KONFIG_OPREC_BAWAAN);
    if (!Array.isArray(cfg.daftarBidang) || !cfg.daftarBidang.length) {
      cfg.daftarBidang = JSON.parse(JSON.stringify(BIDANG_OPREC));
    }
    if (!Array.isArray(cfg.persyaratan) || !cfg.persyaratan.length) {
      cfg.persyaratan = KONFIG_OPREC_BAWAAN.persyaratan.slice();
    }
    if (!Array.isArray(cfg.tahapan) || !cfg.tahapan.length) {
      cfg.tahapan = JSON.parse(JSON.stringify(KONFIG_OPREC_BAWAAN.tahapan));
    }
    return cfg;
  }

  function bacaKonfigPanitiaAktif() {
    const cfg = bacaKonfigDraf(STORAGE_KEY_KONFIG_PANITIA, KONFIG_PANITIA_BAWAAN);
    if (!Array.isArray(cfg.persyaratan) || !cfg.persyaratan.length) {
      cfg.persyaratan = KONFIG_PANITIA_BAWAAN.persyaratan.slice();
    }
    if (!Array.isArray(cfg.mekanisme) || !cfg.mekanisme.length) {
      cfg.mekanisme = JSON.parse(JSON.stringify(KONFIG_PANITIA_BAWAAN.mekanisme));
    }
    return cfg;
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

  function filterBidangOprec(kelompok, sumberDaftar) {
    const sumber = Array.isArray(sumberDaftar) ? sumberDaftar : BIDANG_OPREC;
    const k = String(kelompok || "semua").trim().toLowerCase();
    if (!k || k === "semua") return sumber.slice();
    return sumber.filter((b) => String(b.kelompok || "").toLowerCase() === k);
  }

  function filterKegiatanPanitia(status, sumberDaftar) {
    const sumber = Array.isArray(sumberDaftar) ? sumberDaftar : KEGIATAN_PANITIA;
    const s = String(status || "semua").trim().toLowerCase();
    if (!s || s === "semua") return sumber.slice();
    return sumber.filter((k) => k.status === s);
  }

  function validasiFormOprec(data) {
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
    if (kontribusi.length < 15 || kontribusi.length > 2000) {
      return { valid: false, pesan: "Tuliskan ide atau rencana kontribusi minimal 15 karakter." };
    }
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
        tautan_portofolio: portofolio ? urlAman(portofolio) : null,
        rencana_kontribusi: kontribusi,
      },
    };
  }

  function validasiFormKepanitiaan(data) {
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
    const divisi1 = String(d.divisi_utama || "").trim();
    const divisi2 = String(d.divisi_cadangan || "").trim();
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
    if (!divisi1) {
      return { valid: false, pesan: "Pilih divisi kepanitiaan utama terlebih dahulu." };
    }
    if (divisi2 && divisi2 === divisi1) {
      return { valid: false, pesan: "Pilihan divisi cadangan harus berbeda dari divisi utama." };
    }
    if (motivasi.length < 15 || motivasi.length > 2000) {
      return { valid: false, pesan: "Tuliskan motivasi bergabung sebagai panitia minimal 15 karakter." };
    }
    if (d.setuju !== true) {
      return { valid: false, pesan: "Centang persetujuan komitmen rapat dan kebijakan privasi terlebih dahulu." };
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
        divisi_utama: divisi1,
        divisi_cadangan: divisi2 || null,
        pengalaman: String(d.pengalaman || "").trim().slice(0, 1500) || null,
        ketersediaan: String(d.ketersediaan || "").trim().slice(0, 160) || "Fleksibel menyesuaikan jadwal rapat",
        catatan_aksesibilitas: String(d.catatan_aksesibilitas || "").trim().slice(0, 500) || null,
        motivasi,
      },
    };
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
    if (typeof window === "undefined" || !window.supabaseClient) {
      return { tersimpanServer: false };
    }
    try {
      const res = await window.supabaseClient.from(namaTabel).insert(payload);
      if (!res.error) return { tersimpanServer: true };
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

  function renderKartuBidangOprec(containerId, filterKelompok = "semua", daftarSumber = BIDANG_OPREC) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const daftar = filterBidangOprec(filterKelompok, daftarSumber);
    el.innerHTML = daftar.map((b) => `
      <article class="rekrutmen-card">
        <div class="rekrutmen-card__top">
          <div class="rekrutmen-card__icon" aria-hidden="true">
            <span class="material-symbols-outlined">${escapeHtml(b.ikon || "groups")}</span>
          </div>
          <span class="rekrutmen-badge">${escapeHtml(b.kelompok || b.nama)}</span>
        </div>
        <h3 class="rekrutmen-card__title">${escapeHtml(b.nama)}</h3>
        <p class="rekrutmen-card__subtitle">${escapeHtml(b.peran || "")}</p>
        <p class="rekrutmen-card__desc">${escapeHtml(b.deskripsi || "")}</p>
        <div class="rekrutmen-card__detail">
          <p class="rekrutmen-card__label">Tugas Utama</p>
          <ul class="rekrutmen-list">
            ${(Array.isArray(b.tugas) ? b.tugas : []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
          </ul>
          <p class="rekrutmen-card__label">Kualifikasi</p>
          <ul class="rekrutmen-list rekrutmen-list--soft">
            ${(Array.isArray(b.kualifikasi) ? b.kualifikasi : []).map((q) => `<li>${escapeHtml(q)}</li>`).join("")}
          </ul>
        </div>
        <div class="rekrutmen-card__foot">
          <button type="button" class="rekrutmen-btn-card" data-pilih-bidang="${escapeHtml(b.nama)}">
            <span>Pilih Bidang Ini</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
          </button>
        </div>
      </article>
    `).join("");

    el.querySelectorAll("[data-pilih-bidang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nama = btn.getAttribute("data-pilih-bidang") || "";
        const select = document.getElementById("oprec_bidang_utama");
        if (select) {
          select.value = nama;
          select.dispatchEvent(new Event("change"));
        }
        const formWrap = document.getElementById("bagian-form-oprec");
        if (formWrap) formWrap.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => {
          document.getElementById("oprec_nama")?.focus({ preventScroll: true });
        }, 350);
      });
    });
  }

  function terapkanKonfigOprecKeDom(cfg) {
    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el && v) el.textContent = v;
    };
    setText("judul-tentang-oprec", cfg.judul);
    setText("oprec-deskripsi-teks", cfg.deskripsi);
    setText("oprec-jadwal-ringkas", cfg.jadwalRingkas);
    setText("oprec-ketentuan-dokumen-teks", cfg.ketentuanDokumen);
    setText("oprec-info-pengumuman-teks", cfg.infoPengumuman);

    const syaratEl = document.getElementById("oprec-persyaratan-list");
    if (syaratEl && Array.isArray(cfg.persyaratan) && cfg.persyaratan.length) {
      syaratEl.innerHTML = cfg.persyaratan.map((s) => `<li>${escapeHtml(s)}</li>`).join("");
    }

    const tahapEl = document.getElementById("oprec-tahapan-grid");
    if (tahapEl && Array.isArray(cfg.tahapan) && cfg.tahapan.length) {
      tahapEl.innerHTML = cfg.tahapan.map((t, idx) => `
        <article class="rekrutmen-step">
          <span class="rekrutmen-step__num">${String(idx + 1).padStart(2, "0")}</span>
          <h3>${escapeHtml(t.judul || `Tahap ${idx + 1}`)}</h3>
          <p class="rekrutmen-step__date">${escapeHtml(t.sub || `Tahap ${idx + 1}`)}</p>
          <p>${escapeHtml(t.isi || "")}</p>
        </article>
      `).join("");
    }
  }

  function inisialisasiHalamanOprec() {
    const grid = document.getElementById("oprec-divisi-grid");
    if (!grid) return;

    const cfg = bacaKonfigOprecAktif();
    const daftarBidang = cfg.daftarBidang || BIDANG_OPREC;
    terapkanKonfigOprecKeDom(cfg);

    // Susun ulang chip filter agar selalu sinkron dengan daftar bidang aktif (7 bidang resmi)
    const chipBar = document.getElementById("oprec-divisi-filter");
    if (chipBar) {
      const chipHtml = [
        `<button type="button" class="rekrutmen-chip is-active" role="tab" aria-selected="true" data-filter-bidang="semua">Semua Bidang</button>`,
        ...daftarBidang.map((b) => `<button type="button" class="rekrutmen-chip" role="tab" aria-selected="false" data-filter-bidang="${escapeHtml(b.kelompok)}">${escapeHtml(b.kelompok)}</button>`),
      ].join("");
      chipBar.innerHTML = chipHtml;
      chipBar.querySelectorAll("[data-filter-bidang]").forEach((chip) => {
        chip.addEventListener("click", () => {
          chipBar.querySelectorAll("[data-filter-bidang]").forEach((c) => {
            c.classList.remove("is-active");
            c.setAttribute("aria-selected", "false");
          });
          chip.classList.add("is-active");
          chip.setAttribute("aria-selected", "true");
          renderKartuBidangOprec("oprec-divisi-grid", chip.getAttribute("data-filter-bidang"), daftarBidang);
        });
      });
    }

    renderKartuBidangOprec("oprec-divisi-grid", "semua", daftarBidang);

    const selectUtama = document.getElementById("oprec_bidang_utama");
    const selectCadangan = document.getElementById("oprec_bidang_cadangan");
    const opsiHtml = daftarBidang.map((b) => `<option value="${escapeHtml(b.nama)}">${escapeHtml(b.nama)}</option>`).join("");
    if (selectUtama) {
      selectUtama.innerHTML = `<option value="">Pilih bidang utama...</option>${opsiHtml}`;
    }
    if (selectCadangan) {
      selectCadangan.innerHTML = `<option value="">Opsional (pilih bidang lain)...</option>${opsiHtml}`;
    }

    const form = document.getElementById("form-oprec-pengurus");
    const pesanEl = document.getElementById("pesan-oprec");
    const btnSubmit = document.getElementById("btn-kirim-oprec");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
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
        pengalaman: form.oprec_pengalaman?.value,
        tautan_portofolio: form.oprec_portofolio?.value,
        rencana_kontribusi: form.oprec_kontribusi?.value,
        setuju: Boolean(form.oprec_setuju?.checked),
      });

      if (!hasil.valid) {
        tampilkanPesanStatus(pesanEl, "error", "Periksa kembali formulir", hasil.pesan, "");
        return;
      }

      if (btnSubmit) btnSubmit.disabled = true;
      const kode = buatKodeReferensi("OPREC");
      const payload = {
        kode_referensi: kode,
        ...hasil.bersih,
        status: "Menunggu",
      };

      const resServer = await kirimKeSupabaseJikaSiap("oprec_pengurus", payload);
      const ringkasan = [
        `PENDAFTARAN OPREC PENGURUS HIMPALUBI`,
        `Kode Referensi: ${kode}`,
        `Nama: ${hasil.bersih.nama}`,
        `NIM: ${hasil.bersih.nim}`,
        `Prodi / Angkatan: ${hasil.bersih.program_studi} (${hasil.bersih.angkatan})`,
        `WhatsApp: ${hasil.bersih.no_wa}`,
        `Email: ${hasil.bersih.email}`,
        `Pilihan Bidang 1: ${hasil.bersih.bidang_utama}`,
        hasil.bersih.bidang_cadangan ? `Pilihan Bidang 2: ${hasil.bersih.bidang_cadangan}` : "",
        `Ide Kontribusi: ${hasil.bersih.rencana_kontribusi}`,
      ].filter(Boolean).join("\n");

      if (resServer.tersimpanServer) {
        tampilkanPesanStatus(
          pesanEl,
          "success",
          `Pendaftaran OPREC berhasil dikirim (${kode})`,
          "Data calon pengurus Anda sudah diterima. Pantau informasi seleksi administrasi dan jadwal wawancara melalui kanal resmi HIMPALUBI atau WhatsApp yang Anda daftarkan.",
          ringkasan
        );
      } else {
        simpanDrafLokal(STORAGE_KEY_OPREC, { ...payload, waktu: new Date().toISOString() });
        tampilkanPesanStatus(
          pesanEl,
          "info",
          `Data tervalidasi dan tersimpan sebagai draf lokal (${kode})`,
          "Tabel penerima OPREC di server belum diaktifkan oleh admin. Formulir Anda sudah tersimpan aman di perangkat ini; silakan salin ringkasan di bawah untuk konfirmasi ke panitia OPREC melalui halaman Kontak atau WhatsApp resmi.",
          ringkasan
        );
      }

      form.reset();
      if (btnSubmit) btnSubmit.disabled = false;
    });
  }

  function renderKegiatanPanitia(containerId, filterStatus = "semua", daftarSumber = KEGIATAN_PANITIA) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const daftar = filterKegiatanPanitia(filterStatus, daftarSumber);
    el.innerHTML = daftar.map((k) => `
      <article class="rekrutmen-card">
        <div class="rekrutmen-card__top">
          <span class="rekrutmen-badge${k.status === "akan-datang" ? " rekrutmen-badge--muted" : ""}">${escapeHtml(k.statusLabel)}</span>
          <span class="rekrutmen-meta-tag">${escapeHtml(k.kategori)}</span>
        </div>
        <h3 class="rekrutmen-card__title">${escapeHtml(k.nama)}</h3>
        <p class="rekrutmen-card__desc">${escapeHtml(k.ringkasan)}</p>
        <div class="rekrutmen-event-meta">
          <p><span class="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_today</span><span>${escapeHtml(k.jadwal)}</span></p>
          <p><span class="material-symbols-outlined text-[16px]" aria-hidden="true">location_on</span><span>${escapeHtml(k.lokasi)}</span></p>
          <p><span class="material-symbols-outlined text-[16px]" aria-hidden="true">groups</span><span>Divisi dibutuhkan: ${escapeHtml(k.estimasiDivisi)}</span></p>
        </div>
        <div class="rekrutmen-card__foot">
          <button type="button" class="rekrutmen-btn-card" data-pilih-kegiatan="${escapeHtml(k.nama)}">
            <span>Daftar Jadi Panitia</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
          </button>
        </div>
      </article>
    `).join("");

    el.querySelectorAll("[data-pilih-kegiatan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nama = btn.getAttribute("data-pilih-kegiatan") || "";
        const select = document.getElementById("panitia_kegiatan");
        if (select) {
          select.value = nama;
          select.dispatchEvent(new Event("change"));
        }
        const formWrap = document.getElementById("bagian-form-kepanitiaan");
        if (formWrap) formWrap.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => {
          document.getElementById("panitia_nama")?.focus({ preventScroll: true });
        }, 350);
      });
    });
  }

  function renderDivisiPanitia(containerId, daftarSumber = DIVISI_PANITIA) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = daftarSumber.map((d) => `
      <article class="rekrutmen-card rekrutmen-card--compact">
        <div class="rekrutmen-card__top">
          <div class="rekrutmen-card__icon" aria-hidden="true">
            <span class="material-symbols-outlined">${escapeHtml(d.ikon || "groups")}</span>
          </div>
        </div>
        <h3 class="rekrutmen-card__title">${escapeHtml(d.nama)}</h3>
        <p class="rekrutmen-card__desc">${escapeHtml(d.deskripsi)}</p>
        <ul class="rekrutmen-list rekrutmen-list--soft">
          ${(Array.isArray(d.tugas) ? d.tugas : []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
        </ul>
        <div class="rekrutmen-card__foot">
          <button type="button" class="rekrutmen-btn-card" data-pilih-divisi-panitia="${escapeHtml(d.nama)}">
            <span>Pilih Divisi Ini</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
          </button>
        </div>
      </article>
    `).join("");

    el.querySelectorAll("[data-pilih-divisi-panitia]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nama = btn.getAttribute("data-pilih-divisi-panitia") || "";
        const select = document.getElementById("panitia_divisi_utama");
        if (select) {
          select.value = nama;
          select.dispatchEvent(new Event("change"));
        }
        const formWrap = document.getElementById("bagian-form-kepanitiaan");
        if (formWrap) formWrap.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => {
          document.getElementById("panitia_nama")?.focus({ preventScroll: true });
        }, 350);
      });
    });
  }

  function terapkanKonfigPanitiaKeDom(cfg) {
    const judulEl = document.getElementById("judul-kegiatan-panitia");
    if (judulEl && cfg.judul) judulEl.textContent = cfg.judul;
    const deskEl = document.getElementById("panitia-deskripsi-teks");
    if (deskEl && cfg.deskripsi) deskEl.textContent = cfg.deskripsi;
    const syaratEl = document.getElementById("panitia-persyaratan-list");
    if (syaratEl && Array.isArray(cfg.persyaratan) && cfg.persyaratan.length) {
      syaratEl.innerHTML = cfg.persyaratan.map((s) => `<li>${escapeHtml(s)}</li>`).join("");
    }
    const mekEl = document.getElementById("panitia-mekanisme-stack");
    if (mekEl && Array.isArray(cfg.mekanisme) && cfg.mekanisme.length) {
      mekEl.innerHTML = cfg.mekanisme.map((m, idx) => `
        <div class="rekrutmen-step-row">
          <span class="rekrutmen-step__num">${String(idx + 1).padStart(2, "0")}</span>
          <div>
            <h3>${escapeHtml(m.judul || `Tahap ${idx + 1}`)}</h3>
            <p>${escapeHtml(m.isi || "")}</p>
          </div>
        </div>
      `).join("");
    }
  }

  function inisialisasiHalamanKepanitiaan() {
    const gridKegiatan = document.getElementById("panitia-kegiatan-grid");
    if (!gridKegiatan) return;

    const cfg = bacaKonfigPanitiaAktif();
    const daftarKegiatan = parseDaftarKegiatanPanitiaText(cfg.kegiatanText);
    const daftarDivisi = parseDaftarDivisiPanitiaText(cfg.divisiText);
    terapkanKonfigPanitiaKeDom(cfg);

    renderKegiatanPanitia("panitia-kegiatan-grid", "semua", daftarKegiatan);
    renderDivisiPanitia("panitia-divisi-grid", daftarDivisi);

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
          renderKegiatanPanitia("panitia-kegiatan-grid", chip.getAttribute("data-filter-kegiatan"), daftarKegiatan);
        });
      });
    }

    const selectKegiatan = document.getElementById("panitia_kegiatan");
    if (selectKegiatan) {
      const opsiKegiatan = daftarKegiatan.map((k) => (
        `<option value="${escapeHtml(k.nama)}">${escapeHtml(k.nama)} (${escapeHtml(k.statusLabel)})</option>`
      )).join("");
      selectKegiatan.innerHTML = `<option value="">Pilih kegiatan kepanitiaan...</option>${opsiKegiatan}<option value="Kegiatan HIMPALUBI Periode Mendatang">Kegiatan HIMPALUBI Periode Mendatang (Daftar Tunggu)</option>`;
    }

    const selectDiv1 = document.getElementById("panitia_divisi_utama");
    const selectDiv2 = document.getElementById("panitia_divisi_cadangan");
    const opsiDivisi = daftarDivisi.map((d) => `<option value="${escapeHtml(d.nama)}">${escapeHtml(d.nama)}</option>`).join("");
    if (selectDiv1) selectDiv1.innerHTML = `<option value="">Pilih divisi utama...</option>${opsiDivisi}`;
    if (selectDiv2) selectDiv2.innerHTML = `<option value="">Opsional (pilih divisi lain)...</option>${opsiDivisi}`;

    const form = document.getElementById("form-kepanitiaan");
    const pesanEl = document.getElementById("pesan-kepanitiaan");
    const btnSubmit = document.getElementById("btn-kirim-kepanitiaan");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const hasil = validasiFormKepanitiaan({
        honeypot: form.hp_panitia_situs?.value,
        kegiatan: form.panitia_kegiatan?.value,
        nama: form.panitia_nama?.value,
        nim: form.panitia_nim?.value,
        program_studi: form.panitia_prodi?.value,
        angkatan: form.panitia_angkatan?.value,
        no_wa: form.panitia_wa?.value,
        email: form.panitia_email?.value,
        divisi_utama: form.panitia_divisi_utama?.value,
        divisi_cadangan: form.panitia_divisi_cadangan?.value,
        pengalaman: form.panitia_pengalaman?.value,
        ketersediaan: form.panitia_ketersediaan?.value,
        catatan_aksesibilitas: form.panitia_aksesibilitas?.value,
        motivasi: form.panitia_motivasi?.value,
        setuju: Boolean(form.panitia_setuju?.checked),
      });

      if (!hasil.valid) {
        tampilkanPesanStatus(pesanEl, "error", "Periksa kembali formulir", hasil.pesan, "");
        return;
      }

      if (btnSubmit) btnSubmit.disabled = true;
      const kode = buatKodeReferensi("PAN");
      const payload = {
        kode_referensi: kode,
        ...hasil.bersih,
        status: "Menunggu",
      };

      const resServer = await kirimKeSupabaseJikaSiap("pendaftaran_kepanitiaan", payload);
      const ringkasan = [
        `PENDAFTARAN KEPANITIAAN HIMPALUBI`,
        `Kode Referensi: ${kode}`,
        `Kegiatan: ${hasil.bersih.kegiatan}`,
        `Nama: ${hasil.bersih.nama}`,
        `NIM: ${hasil.bersih.nim}`,
        `Prodi / Angkatan: ${hasil.bersih.program_studi} (${hasil.bersih.angkatan})`,
        `WhatsApp: ${hasil.bersih.no_wa}`,
        `Email: ${hasil.bersih.email}`,
        `Divisi Utama: ${hasil.bersih.divisi_utama}`,
        hasil.bersih.divisi_cadangan ? `Divisi Cadangan: ${hasil.bersih.divisi_cadangan}` : "",
        `Ketersediaan: ${hasil.bersih.ketersediaan}`,
        `Motivasi: ${hasil.bersih.motivasi}`,
      ].filter(Boolean).join("\n");

      if (resServer.tersimpanServer) {
        tampilkanPesanStatus(
          pesanEl,
          "success",
          `Pendaftaran kepanitiaan berhasil dikirim (${kode})`,
          "Terima kasih sudah bersedia berkontribusi dalam kepanitiaan kegiatan HIMPALUBI. Panitia pelaksana akan menghubungi Anda melalui WhatsApp atau email terdaftar.",
          ringkasan
        );
      } else {
        simpanDrafLokal(STORAGE_KEY_PANITIA, { ...payload, waktu: new Date().toISOString() });
        tampilkanPesanStatus(
          pesanEl,
          "info",
          `Data tervalidasi dan tersimpan sebagai draf lokal (${kode})`,
          "Tabel penerima kepanitiaan di server belum diaktifkan oleh admin. Formulir Anda sudah tersimpan aman di perangkat ini; silakan salin ringkasan di bawah untuk konfirmasi ke koordinator kegiatan melalui halaman Kontak atau WhatsApp resmi.",
          ringkasan
        );
      }

      form.reset();
      if (btnSubmit) btnSubmit.disabled = false;
    });
  }

  const API = {
    BIDANG_OPREC,
    KEGIATAN_PANITIA,
    DIVISI_PANITIA,
    KONFIG_OPREC_BAWAAN,
    KONFIG_PANITIA_BAWAAN,
    STORAGE_KEY_KONFIG_OPREC,
    STORAGE_KEY_KONFIG_PANITIA,
    pecahBarisBersih,
    parseDaftarKegiatanPanitiaText,
    parseDaftarDivisiPanitiaText,
    bacaKonfigOprecAktif,
    bacaKonfigPanitiaAktif,
    simpanKonfigDraf,
    hapusKonfigDraf,
    escapeHtml,
    urlAman,
    buatKodeReferensi,
    filterBidangOprec,
    filterKegiatanPanitia,
    validasiFormOprec,
    validasiFormKepanitiaan,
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
