
// ================= HELPER PELACAKAN KLIK / PEMBACA BERITA =================
function ambilJumlahKlikBerita(articleId, fallback = 0) {
  if (!articleId) return fallback;
  try {
    const key = `himpalubi_views_${articleId}`;
    const stored = parseInt(localStorage.getItem(key), 10);
    return isNaN(stored) ? fallback : stored;
  } catch (e) {
    return fallback;
  }
}

const _pembacaServer = {};

function tambahKlikBerita(articleId) {
  if (!articleId) return 0;
  try {
    // Pengaman sesi browser agar 1 kunjungan/klik hanya terhitung tepat 1 kali
    const sessionKey = `himpalubi_viewed_session_${articleId}`;
    if (sessionStorage.getItem(sessionKey)) {
      return ambilJumlahKlikBerita(articleId, 1);
    }
    sessionStorage.setItem(sessionKey, "1");

    const key = `himpalubi_views_${articleId}`;
    const current = ambilJumlahKlikBerita(articleId, 0);
    const updated = current + 1;
    localStorage.setItem(key, updated.toString());

    // Catat ke server lewat fungsi database (hanya menambah 1; pengunjung tidak bisa menulis angka sendiri).
    // Jika fungsi belum dipasang di Supabase, hitungan lokal di atas tetap dipakai.
    if (typeof supabaseClient !== "undefined") {
      Promise.resolve(supabaseClient.rpc("tambah_pembaca", { p_id: articleId }))
        .then(({ data, error }) => {
          if (error || typeof data !== "number") return;
          _pembacaServer[articleId] = data;
          try { localStorage.setItem(key, String(data)); } catch (e) {}
          const el = document.getElementById("jumlah-pembaca-detail");
          if (el) el.textContent = data.toLocaleString("id-ID");
        })
        .catch(() => {});
    }
    return updated;
  } catch (e) {
    return 1;
  }
}

// ================= FORMAT TEKS TEBAL AMAN (**kata**) =================
function formatTeksTebalHtml(teks, tagClass = "") {
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  if (Helpers && typeof Helpers.formatTeksDenganTebalHtml === "function") {
    return Helpers.formatTeksDenganTebalHtml(teks, escapeHtml, tagClass);
  }
  const aman = escapeHtml(teks || "");
  const kelasAttr = tagClass ? ` class="${escapeHtml(tagClass)}"` : "";
  return aman.replace(/\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g, (penuh, isi) => {
    if (!isi || !isi.trim()) return penuh;
    return `<strong${kelasAttr}>${isi}</strong>`;
  });
}

function bersihkanTebal(teks) {
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  if (Helpers && typeof Helpers.bersihkanPenandaTebal === "function") {
    return Helpers.bersihkanPenandaTebal(teks);
  }
  return String(teks || "").replace(/\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g, (penuh, isi) => (isi && isi.trim() ? isi : penuh));
}

function ringkasTebalHtml(teks, panjang = 200, tagClass = "font-bold text-on-surface") {
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  if (Helpers && typeof Helpers.ringkasTeksDenganTebalHtml === "function") {
    return Helpers.ringkasTeksDenganTebalHtml(teks, panjang, escapeHtml, tagClass);
  }
  const sumber = String(teks || "").replace(/\s+/g, " ").trim();
  const pola = /\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g;
  const polos = bersihkanTebal(sumber);
  if (polos.length <= panjang) return formatTeksTebalHtml(sumber, tagClass);
  const sub = polos.slice(0, Math.max(0, panjang));
  const spasi = sub.lastIndexOf(" ");
  let sisa = spasi > panjang * 0.6 ? spasi : sub.length;
  const kelas = tagClass ? ` class="${escapeHtml(tagClass)}"` : "";
  let idx = 0;
  let out = "";
  let m;
  const tambah = (bagian, bold) => {
    if (sisa <= 0 || !bagian) return;
    const potong = bagian.slice(0, sisa);
    sisa -= potong.length;
    out += bold ? `<strong${kelas}>${escapeHtml(potong)}</strong>` : escapeHtml(potong);
  };
  while ((m = pola.exec(sumber)) !== null && sisa > 0) {
    tambah(sumber.slice(idx, m.index), false);
    tambah(m[1] && m[1].trim() ? m[1] : m[0], Boolean(m[1] && m[1].trim()));
    idx = pola.lastIndex;
  }
  tambah(sumber.slice(idx), false);
  return out.replace(/[ \t]+$/g, "") + "...";
}

// ================= HALAMAN DETAIL: Berita/Kegiatan =================
async function muatDetailKonten(elId, backLinkId) {
  const el = document.getElementById(elId);
  if (!el) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const kategori = params.get("kategori") || "Berita";
  const isKegiatan = (kategori === "Kegiatan");

  // Perbarui elemen navigasi luar (kembali & breadcrumb)
  const backLink = document.getElementById(backLinkId);
  const labelKembali = document.getElementById("label-kembali");
  const breadcrumbParent = document.getElementById("breadcrumb-parent");
  const breadcrumbCurrent = document.getElementById("breadcrumb-current");
  const rekomendasiTitle = document.getElementById("rekomendasi-title");
  const rekomendasiAllBtn = document.getElementById("rekomendasi-all-btn");

  if (backLink) backLink.href = isKegiatan ? "kegiatan.html" : "berita.html";
  if (labelKembali) labelKembali.textContent = isKegiatan ? "Kembali ke Agenda Kegiatan" : "Kembali ke Warta & Berita";
  if (breadcrumbParent) {
    breadcrumbParent.textContent = isKegiatan ? "Agenda Kegiatan" : "Warta & Berita";
    breadcrumbParent.href = isKegiatan ? "kegiatan.html" : "berita.html";
  }
  if (rekomendasiTitle) rekomendasiTitle.textContent = isKegiatan ? "Agenda Kegiatan Terkait" : "Warta & Publikasi Terkait";
  if (rekomendasiAllBtn) rekomendasiAllBtn.href = isKegiatan ? "kegiatan.html" : "berita.html";

  document.body.dataset.page = isKegiatan ? "kegiatan" : "berita";

  if (!id) {
    el.innerHTML = `
      <div class="p-8 sm:p-12 text-center bg-surface-container-lowest rounded-3xl border border-surface-container">
        <div class="w-16 h-16 rounded-2xl bg-surface-container text-secondary mx-auto flex items-center justify-center mb-4">
          <span aria-hidden="true" class="material-symbols-outlined text-[32px]">article_off</span>
        </div>
        <h2 class="text-xl font-bold text-on-surface mb-2">Parameter Publikasi Tidak Ditemukan</h2>
        <p class="text-sm text-secondary mb-6 max-w-md mx-auto">Tautan yang Anda akses tidak memuat identitas publikasi yang valid. Silakan kembali ke katalog warta.</p>
        <a href="${isKegiatan ? 'kegiatan.html' : 'berita.html'}" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 transition-opacity">
          <span aria-hidden="true" class="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Kembali ke ${isKegiatan ? 'Kegiatan' : 'Berita'}</span>
        </a>
      </div>
    `;
    return;
  }

  // Rekam penambahan pembaca saat halaman detail diakses
  tambahKlikBerita(id);

  let data = null;
  try {
    const res = await supabaseClient.from("berita").select("*").eq("id", id).maybeSingle();
    data = res.data;
    if (res.error) { console.error(res.error); return tampilGagalMuat(el); }
  } catch (err) {
    console.warn("Info: Gagal mengambil data detail dari Supabase.", err);
  }

  if (!data) {
    el.innerHTML = `
      <div class="p-8 sm:p-12 text-center bg-surface-container-lowest rounded-3xl border border-surface-container">
        <div class="w-16 h-16 rounded-2xl bg-surface-container text-primary-container mx-auto flex items-center justify-center mb-4">
          <span aria-hidden="true" class="material-symbols-outlined text-[32px]">menu_book</span>
        </div>
        <h2 class="text-xl font-bold text-on-surface mb-2">Publikasi Tidak Ditemukan</h2>
        <p class="text-sm text-secondary mb-6 max-w-md mx-auto">Artikel atau dokumentasi kegiatan ini mungkin telah diarsipkan atau dipindahkan oleh pengurus redaksi.</p>
        <a href="${isKegiatan ? 'kegiatan.html' : 'berita.html'}" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 transition-opacity">
          <span aria-hidden="true" class="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Kembali ke ${isKegiatan ? 'Kegiatan' : 'Berita'}</span>
        </a>
      </div>
    `;
    return;
  }

  // Update Judul Halaman & Jejak Navigasi
  document.title = `${data.judul} | HIMPALUBI UNIPAR`;
  if (breadcrumbCurrent) breadcrumbCurrent.textContent = data.judul;
  perbaruiMetaDetail(data, kategori);

  // Estimasi Waktu Baca
  const kata = (data.isi || "").trim().split(/\s+/).filter(Boolean).length;
  const waktuBaca = Math.max(1, Math.ceil(kata / 180));
  const totalViews = _pembacaServer[id] ?? (data.views || ambilJumlahKlikBerita(id, 1));
  const currentUrl = window.location.href;
  const shareText = encodeURIComponent(`${data.judul} | Publikasi Resmi HIMPALUBI UNIPAR\n\n`);
  const shareUrl = encodeURIComponent(currentUrl);

  const shareLinks = (typeof window !== "undefined" && window.HimpalubiHelpers && typeof window.HimpalubiHelpers.susunTautanBagikanArtikel === "function")
    ? window.HimpalubiHelpers.susunTautanBagikanArtikel({ judul: data.judul, url: currentUrl })
    : {
        whatsapp: `https://api.whatsapp.com/send?text=${shareText}${shareUrl}`,
        facebook: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`,
        instagram: "https://www.instagram.com/",
        tiktok: "https://www.tiktok.com/",
        twitter: `https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrl}`,
        captionSalin: `${data.judul} | Publikasi Resmi HIMPALUBI UNIPAR\n${currentUrl}`,
      };

  // Format Paragraf Isi (seragam untuk semua paragraf; tebal hanya pada teks yang ditandai **...**)
  const rawParagraphs = (data.isi || "").split(/\n+/).filter(Boolean);
  let paragraphsHtml = "";
  if (rawParagraphs.length === 0) {
    paragraphsHtml = `<p class="text-secondary italic">Belum ada rincian isi teks untuk publikasi ini.</p>`;
  } else {
    paragraphsHtml = rawParagraphs.map((p) => {
      return `<p class="text-base sm:text-lg text-on-surface/85 leading-relaxed sm:leading-[1.9]">${formatTeksTebalHtml(p, "font-bold text-on-surface")}</p>`;
    }).join("");
  }

  el.innerHTML = `
    <article class="bg-surface-container-lowest rounded-3xl p-6 sm:p-10 lg:p-12 shadow-sm border border-surface-container flex flex-col">
      
      <!-- Article Header & Meta -->
      <header class="flex flex-col gap-4 border-b border-surface-container pb-6 sm:pb-8">
        <div class="flex flex-wrap items-center gap-2.5">
          <span class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-primary-fixed text-primary font-bold text-xs uppercase tracking-wider shadow-xs">
            <span aria-hidden="true" class="material-symbols-outlined text-[14px]">label</span>
            <span>${escapeHtml(kategori)}</span>
          </span>
          <span class="inline-flex items-center gap-1 text-xs font-semibold text-secondary">
            <span aria-hidden="true" class="material-symbols-outlined text-[15px] text-primary-container">schedule</span>
            <span>${waktuBaca} Menit Baca</span>
          </span>
          <span class="opacity-40 text-secondary" aria-hidden="true">•</span>
          <span class="inline-flex items-center gap-1 text-xs font-semibold text-secondary">
            <span aria-hidden="true" class="material-symbols-outlined text-[15px] text-primary-container">visibility</span>
            <span><span id="jumlah-pembaca-detail">${totalViews.toLocaleString("id-ID")}</span> Pembaca</span>
          </span>
        </div>

        <h1 class="text-2xl sm:text-3xl md:text-4xl lg:text-[38px] font-extrabold text-on-surface leading-tight sm:leading-tight tracking-tight">
          ${escapeHtml(data.judul)}
        </h1>

        <div class="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-sm shadow-xs shrink-0 overflow-hidden">
              <img src="img/logo.png" alt="HIMPALUBI" class="w-full h-full object-cover" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
              <span class="hidden">HL</span>
            </div>
            <div>
              <div class="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-on-surface">
                <span>${escapeHtml(data.penulis || "Redaksi HIMPALUBI")}</span>
              </div>
              <div class="flex items-center gap-2 text-xs text-secondary">
                <span>${formatTanggal(data.tanggal)}</span>
                <span class="opacity-40">•</span>
                <span>HIMPALUBI FKIP UNIPAR</span>
              </div>
            </div>
          </div>

          <!-- Quick Share Buttons -->
          <div class="share-quick" aria-label="Pintasan bagikan artikel">
            <a href="${escapeHtml(shareLinks.whatsapp)}" target="_blank" rel="noopener noreferrer" class="share-quick__btn" title="Bagikan ke WhatsApp" aria-label="Bagikan ke WhatsApp">
              <span aria-hidden="true" class="material-symbols-outlined text-[18px]">chat</span>
            </a>
            <a href="${escapeHtml(shareLinks.facebook)}" target="_blank" rel="noopener noreferrer" class="share-quick__btn" title="Bagikan ke Facebook" aria-label="Bagikan ke Facebook">
              <span aria-hidden="true" class="material-symbols-outlined text-[18px]">public</span>
            </a>
            <a href="${escapeHtml(shareLinks.instagram)}" target="_blank" rel="noopener noreferrer" class="share-quick__btn" title="Buka Instagram" aria-label="Buka Instagram">
              <span aria-hidden="true" class="material-symbols-outlined text-[18px]">photo_camera</span>
            </a>
            <a href="${escapeHtml(shareLinks.tiktok)}" target="_blank" rel="noopener noreferrer" class="share-quick__btn" title="Buka TikTok" aria-label="Buka TikTok">
              <span aria-hidden="true" class="material-symbols-outlined text-[18px]">music_note</span>
            </a>
            <button type="button" class="btn-copy-link share-quick__btn" title="Salin Tautan" aria-label="Salin Tautan">
              <span aria-hidden="true" class="material-symbols-outlined text-[18px]">link</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Featured Photo / Media Banner -->
      <div class="my-6 sm:my-8">
        ${data.foto_url ? `
          <div class="rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm border border-surface-container bg-surface-container">
            <img src="${urlGambarAman(data.foto_url)}" alt="Dokumentasi ${escapeHtml(data.judul)}" class="w-full h-auto max-h-[520px] object-cover" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
            <div class="hidden w-full h-64 flex flex-col items-center justify-center bg-gradient-to-br from-surface-container to-surface-container-high text-secondary p-6 text-center">
              <span aria-hidden="true" class="material-symbols-outlined text-[48px] text-primary-container mb-2">image</span>
              <p class="text-sm font-bold text-on-surface">Dokumentasi Arsip HIMPALUBI UNIPAR</p>
            </div>
            <div class="py-2.5 px-4 bg-surface-container-low text-xs text-secondary flex flex-wrap items-center justify-between gap-2 border-t border-surface-container">
              <span class="flex items-center gap-1.5 font-medium text-on-surface/80">
                <span class="material-symbols-outlined text-[15px] text-primary-container" aria-hidden="true">photo_camera</span>
                Dokumentasi
              </span>
              <span class="text-secondary">HIMPALUBI FKIP UNIPAR</span>
            </div>
          </div>
        ` : `
          <div class="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-surface-container to-surface-container-low border border-surface-container p-6 sm:p-8 flex items-center gap-4">
            <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
              <span aria-hidden="true" class="material-symbols-outlined text-[26px]">newspaper</span>
            </div>
            <div>
              <h2 class="text-sm font-bold text-on-surface">Warta Publikasi Inklusif</h2>
              <p class="text-xs text-secondary">Rilis resmi Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.</p>
            </div>
          </div>
        `}
      </div>

      <!-- Article Body -->
      <div class="detail-isi space-y-6 pt-2 pb-8 border-b border-surface-container">
        ${paragraphsHtml}
      </div>

      <!-- Social Share & Engagement Footer -->
      <div class="share-bar">
        <div class="share-bar__intro">
          <h2 class="share-bar__title">Bagikan Artikel</h2>
          <p class="share-bar__desc">Sebarluaskan warta dan narasi edukasi inklusif ini.</p>
        </div>

        <div class="share-bar__controls" role="group" aria-label="Pilihan bagikan artikel">
          <a href="${escapeHtml(shareLinks.whatsapp)}" target="_blank" rel="noopener noreferrer" class="share-btn" title="Bagikan ke WhatsApp">
            <span aria-hidden="true" class="material-symbols-outlined">chat</span>
            <span>WhatsApp</span>
          </a>
          <a href="${escapeHtml(shareLinks.facebook)}" target="_blank" rel="noopener noreferrer" class="share-btn" title="Bagikan ke Facebook">
            <span aria-hidden="true" class="material-symbols-outlined">public</span>
            <span>Facebook</span>
          </a>
          <a href="${escapeHtml(shareLinks.instagram)}" target="_blank" rel="noopener noreferrer" class="share-btn" title="Buka Instagram">
            <span aria-hidden="true" class="material-symbols-outlined">photo_camera</span>
            <span>Instagram</span>
          </a>
          <a href="${escapeHtml(shareLinks.tiktok)}" target="_blank" rel="noopener noreferrer" class="share-btn" title="Buka TikTok">
            <span aria-hidden="true" class="material-symbols-outlined">music_note</span>
            <span>TikTok</span>
          </a>
          <a href="${escapeHtml(shareLinks.twitter)}" target="_blank" rel="noopener noreferrer" class="share-btn" title="Bagikan ke X / Twitter">
            <span aria-hidden="true" class="material-symbols-outlined">send</span>
            <span>X / Twitter</span>
          </a>
          <button type="button" class="btn-copy-link share-btn" title="Salin Tautan Artikel">
            <span aria-hidden="true" class="material-symbols-outlined">link</span>
            <span>Salin Tautan</span>
          </button>
          <button type="button" id="btn-dengar" hidden aria-pressed="false" class="share-btn share-btn--util" title="Dengarkan Artikel" aria-label="Dengarkan artikel">
            <span aria-hidden="true" class="material-symbols-outlined">volume_up</span>
            <span>Dengarkan</span>
          </button>
          <button type="button" onclick="window.print()" class="share-btn share-btn--util" title="Cetak Artikel" aria-label="Cetak Artikel">
            <span aria-hidden="true" class="material-symbols-outlined">print</span>
            <span>Cetak</span>
          </button>
        </div>
      </div>

      <!-- Author Signature Box -->
      <footer class="pt-8 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 bg-surface-container-low/60 rounded-2xl p-5 sm:p-6 mt-8 border border-surface-container">
        <div class="w-14 h-14 rounded-full bg-surface-container-lowest p-2 border border-primary/20 shadow-xs shrink-0 flex items-center justify-center">
          <img src="img/logo.png" alt="Logo HIMPALUBI" class="w-full h-full object-contain">
        </div>
        <div class="flex-1 text-center sm:text-left">
          <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1.5">
            <h2 class="text-sm sm:text-base font-bold text-on-surface">Redaksi &amp; Media HIMPALUBI UNIPAR</h2>
            <span class="px-2.5 py-0.5 rounded-full bg-primary-fixed text-primary font-bold text-[10px] tracking-wide uppercase shadow-2xs">Organisasi Resmi</span>
          </div>
          <p class="text-xs text-secondary leading-relaxed mb-3">
            Himpunan Mahasiswa Pendidikan Luar Biasa (HIMPALUBI) FKIP Universitas PGRI Argopuro Jember. Wadah aspirasi mahasiswa, advokasi disabilitas, dan pengembangan keilmuan pendidikan khusus.
          </p>
          <div class="flex items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-primary">
            <a href="tentang.html" class="hover:underline inline-flex items-center gap-1 min-h-[44px] hover:text-primary-container transition-colors">
              <span>Profil Organisasi</span>
            </a>
            <span class="opacity-30 text-secondary" aria-hidden="true">•</span>
            <a href="kontak.html" class="hover:underline inline-flex items-center gap-1 min-h-[44px] hover:text-primary-container transition-colors">
              <span>Hubungi Redaksi</span>
            </a>
          </div>
        </div>
      </footer>

    </article>
  `;

  // Tombol "Dengarkan": membacakan judul dan isi artikel dengan suara bawaan perangkat (bahasa Indonesia).
  const btnDengar = el.querySelector("#btn-dengar");
  if (btnDengar && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
    btnDengar.hidden = false;
    const ikon = btnDengar.querySelector(".material-symbols-outlined");
    const labelEl = btnDengar.querySelector("span:last-child");
    const atur = (aktif) => {
      btnDengar.setAttribute("aria-pressed", aktif ? "true" : "false");
      btnDengar.setAttribute("aria-label", aktif ? "Hentikan pembacaan artikel" : "Dengarkan artikel");
      btnDengar.title = aktif ? "Hentikan Pembacaan" : "Dengarkan Artikel";
      if (ikon) ikon.textContent = aktif ? "stop_circle" : "volume_up";
      if (labelEl) labelEl.textContent = aktif ? "Hentikan" : "Dengarkan";
    };
    btnDengar.addEventListener("click", () => {
      if (window.speechSynthesis.speaking) { window.speechSynthesis.cancel(); atur(false); return; }
      const teks = bersihkanTebal([data.judul, data.isi].filter(Boolean).join(". "));
      const u = new SpeechSynthesisUtterance(teks);
      u.lang = "id-ID";
      u.onend = u.onerror = () => atur(false);
      window.speechSynthesis.speak(u);
      atur(true);
    });
    window.addEventListener("pagehide", () => window.speechSynthesis.cancel());
  }

  // Pasang event listener tombol salin tautan
  const copyButtons = el.querySelectorAll(".btn-copy-link");
  copyButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      salinTeksKeClipboard(window.location.href).then((berhasil) => {
        if (typeof tampilkanToast === "function") {
          tampilkanToast(
            berhasil ? "Tautan artikel berhasil disalin ke papan klip!" : "Gagal menyalin tautan.",
            berhasil ? "check_circle" : "error"
          );
        }
      });
    });
  });

  // Muat Rekomendasi Terkait Lainnya
  muatRekomendasiTerkait(id, kategori);
}

async function salinTeksKeClipboard(teks) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(teks);
      return true;
    } catch (_) {}
  }
  try {
    const area = document.createElement("textarea");
    area.value = teks;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

// ================= REKOMENDASI TERKAIT DI HALAMAN DETAIL =================
async function muatRekomendasiTerkait(currentId, kategori) {
  const section = document.getElementById("rekomendasi-section");
  const grid = document.getElementById("rekomendasi-grid");
  if (!section || !grid) return;

  try {
    let query = supabaseClient
      .from("berita")
      .select("*")
      .neq("id", currentId)
      .order("tanggal", { ascending: false })
      .limit(2);

    if (kategori) {
      query = query.eq("kategori", kategori);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      section.classList.add("hidden");
      return;
    }

    // Atur grid styling jika cuma 1 item vs 2 item
    if (data.length === 1) {
      grid.className = "grid grid-cols-1 max-w-xl gap-6";
    } else {
      grid.className = "grid grid-cols-1 md:grid-cols-2 gap-6";
    }

    grid.innerHTML = data.map(item => `
      <article class="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm hover:shadow-md border border-surface-container transition-all duration-300 flex flex-col sm:flex-row group">
        <div class="sm:w-36 sm:min-w-[144px] h-36 sm:h-auto bg-surface-container overflow-hidden relative shrink-0">
          ${item.foto_url ? `
            <img src="${urlGambarAman(item.foto_url)}" alt="${escapeHtml(item.judul)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${item.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-3 text-center">
            <div class="w-8 h-8 rounded-xl bg-primary-fixed text-primary flex items-center justify-center mb-1">
              <span aria-hidden="true" class="material-symbols-outlined text-[18px]">newspaper</span>
            </div>
            <span class="text-[10px] font-bold text-on-surface/70 uppercase tracking-wider">HIMPALUBI</span>
          </div>
        </div>
        <div class="p-4 flex flex-col justify-between flex-1">
          <div>
            <div class="flex items-center gap-2 text-[11px] font-semibold text-secondary mb-1.5">
              <span class="px-2 py-0.5 rounded-full bg-primary-fixed text-primary font-bold uppercase tracking-wider text-[10px]">${escapeHtml(item.kategori || 'Berita')}</span>
              <span class="opacity-40">•</span>
              <span>${formatTanggal(item.tanggal)}</span>
            </div>
            <h3 class="text-sm font-bold text-on-surface line-clamp-2 group-hover:text-primary-container transition-colors leading-snug">
              <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=${encodeURIComponent(item.kategori || 'Berita')}">
                ${escapeHtml(item.judul)}
              </a>
            </h3>
          </div>
          <div class="pt-3 mt-3 border-t border-surface-container flex items-center justify-between text-xs">
            <span class="flex items-center gap-1 text-secondary text-[11px]">
              <span aria-hidden="true" class="material-symbols-outlined text-[14px] text-primary-container">visibility</span>
              ${ambilJumlahKlikBerita(item.id, 1)} Pembaca
            </span>
            <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=${encodeURIComponent(item.kategori || 'Berita')}" class="px-3 py-1 rounded-full bg-surface-container text-on-surface hover:bg-primary-container hover:text-on-primary font-semibold text-xs transition-colors inline-flex items-center gap-1">
              <span>Baca</span>
              <span aria-hidden="true" class="material-symbols-outlined text-[13px]">arrow_forward</span>
            </a>
          </div>
        </div>
      </article>
    `).join("");

    section.classList.remove("hidden");
  } catch (e) {
    section.classList.add("hidden");
  }
}

// ================= BERANDA: Kegiatan Terbaru (3 kartu) =================
async function muatKegiatanTerbaru(elId) {
  const el = document.getElementById(elId);
  if (!el) return;

  let data = null;
  try {
    const res = await supabaseClient
      .from("berita")
      .select("*")
      .eq("kategori", "Kegiatan")
      .order("tanggal", { ascending: false })
      .limit(3);
    data = res.data;
    if (res.error) { console.error(res.error); return tampilGagalMuat(el); }
  } catch (e) {
    console.warn("Info: Menampilkan agenda kurasi HIMPALUBI", e);
  }

  // Jika admin telah mempublikasikan kegiatan dinamis di Supabase
  if (data && data.length > 0) {
    el.innerHTML = data.map(item => `
      <article class="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 flex flex-col border border-surface-container group">
        <div class="relative h-48 bg-surface-container overflow-hidden flex items-center justify-center">
          ${item.foto_url ? `
            <img src="${urlGambarAman(item.foto_url)}" alt="Foto ${escapeHtml(item.judul)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${item.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-4 text-center select-none">
            <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-2 shadow-xs">
              <span aria-hidden="true" class="material-symbols-outlined text-[24px]">event</span>
            </div>
            <span class="text-xs font-bold text-on-surface/70 tracking-wide uppercase">HIMPALUBI UNIPAR</span>
          </div>
          <span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-container-lowest text-primary-container text-xs font-bold shadow-sm border border-surface-container-high">
            Kegiatan
          </span>
        </div>
        <div class="p-5 flex flex-col flex-1">
          <div class="flex items-center gap-2 text-xs text-secondary mb-2">
            <span aria-hidden="true" class="material-symbols-outlined text-[14px]">calendar_today</span>
            <time datetime="${escapeHtml(item.tanggal || '')}">${formatTanggal(item.tanggal)}</time>
          </div>
          <h3 class="text-base font-bold text-on-surface mb-2 group-hover:text-primary-container transition-colors line-clamp-2">
            <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Kegiatan" class="hover:underline">${escapeHtml(item.judul)}</a>
          </h3>
          <p class="text-xs text-secondary mb-4 flex-1 line-clamp-3 leading-relaxed">
            ${ringkasTebalHtml(item.isi, 120)}
          </p>
          <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Kegiatan" class="text-xs text-primary font-bold inline-flex items-center min-h-[44px] mt-auto hover:underline">
            <span>Lihat Detail Kegiatan</span>
          </a>
        </div>
      </article>
    `).join("");
    return;
  }

  // Jika belum ada data kegiatan di database
  el.innerHTML = `<div class="col-span-full">${emptyState(
    "Belum ada agenda kegiatan baru yang dipublikasikan",
    "Agenda seminar, pelatihan BISINDO/Braille, dan pengabdian masyarakat akan tampil di sini begitu diperbarui pengurus.",
    { icon: "event_note" }
  )}</div>`;
}

// ================= HALAMAN KEGIATAN (kegiatan.html) =================
async function muatHalamanKegiatan(gridId = "daftar-kegiatan-grid", featuredSectionId = "featured-event-section", counterId = "eventCounterNotice") {
  const grid = document.getElementById(gridId);
  const featuredSec = document.getElementById(featuredSectionId);
  const counterNotice = document.getElementById(counterId);

  if (!grid) return;

  let data = null;
  try {
    const res = await supabaseClient
      .from("berita")
      .select("*")
      .eq("kategori", "Kegiatan")
      .order("tanggal", { ascending: false });
    data = res.data;
    if (res.error) { console.error(res.error); if (featuredSec) featuredSec.style.display = "none"; return tampilGagalMuat(grid); }
  } catch (err) {
    console.warn("Info: Tidak dapat memuat kegiatan dari Supabase.", err);
  }

  // Jika tidak ada data kegiatan di database
  if (!data || data.length === 0) {
    if (featuredSec) featuredSec.style.display = "none";
    if (counterNotice) {
      counterNotice.innerHTML = `Menampilkan: <strong class="text-on-surface">0 Program Terjadwal</strong>`;
    }
    grid.innerHTML = emptyState(
      "Belum ada kegiatan yang diunggah",
      "Saat ini belum ada publikasi agenda kegiatan atau program kerja di database. Pengurus akan segera memperbarui jadwal kegiatan mendatang.",
      {
        icon: "event_busy",
        btnText: "Hubungi Pengurus",
        btnHref: "kontak.html"
      }
    );
    return;
  }

  // Jika ada data kegiatan
  if (counterNotice) {
    counterNotice.innerHTML = `Menampilkan: <strong class="text-on-surface">${data.length} Program Terjadwal</strong>`;
  }

  // 1. Render Featured Section (Sorotan Utama) menggunakan kegiatan terbaru
  if (featuredSec) {
    featuredSec.style.display = "block";
    const fItem = data[0];
    featuredSec.innerHTML = `
      <div class="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-6 border-b border-surface-container-high">
        <h2 class="text-xl sm:text-2xl font-bold text-on-surface">Sorotan Utama Kegiatan Terdekat</h2>
        <span class="hidden sm:inline-flex items-center gap-1 text-xs text-primary-container font-semibold">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">verified</span>
          <span>Kegiatan Terbaru</span>
        </span>
      </div>

      <div class="bg-surface-container-lowest rounded-2xl shadow-xl border border-surface-container overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <!-- Media Column -->
        <div class="lg:col-span-5 relative min-h-[280px] sm:min-h-[340px] lg:min-h-full bg-surface-container flex items-center justify-center overflow-hidden">
          ${fItem.foto_url ? `
            <img class="w-full h-full object-cover" alt="${escapeHtml(fItem.judul)}" src="${urlGambarAman(fItem.foto_url)}" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${fItem.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-6 text-center select-none">
            <div class="w-14 h-14 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-3 shadow-sm">
              <span aria-hidden="true" class="material-symbols-outlined text-[28px]">event</span>
            </div>
            <span class="text-xs font-bold text-on-surface/80 tracking-wider uppercase">HIMPALUBI UNIPAR</span>
          </div>
          <div class="absolute inset-0 bg-gradient-to-t from-inverse-surface/80 via-transparent to-transparent lg:hidden" aria-hidden="true"></div>
          <div class="absolute top-4 left-4 inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary text-xs font-bold tracking-wide uppercase shadow-md">
            <span>Publikasi Resmi</span>
          </div>
        </div>

        <!-- Content Column -->
        <div class="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-3">
              <span class="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-xs font-bold">
                ${escapeHtml(labelJenisKegiatan(fItem.jenis_kegiatan, "Kegiatan Resmi Himpunan"))}
              </span>
              <span class="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold">
                ${formatTanggal(fItem.tanggal)}
              </span>
            </div>

            <h3 class="text-xl sm:text-2xl font-bold text-on-surface mb-4 leading-snug">
              <a href="detail.html?id=${encodeURIComponent(fItem.id)}&kategori=Kegiatan" class="hover:underline hover:text-primary-container transition-colors">${escapeHtml(fItem.judul)}</a>
            </h3>

            <p class="text-sm sm:text-base text-secondary mb-6 leading-relaxed">
              ${ringkasTebalHtml(fItem.isi, 240)}
            </p>

            <!-- Key Details Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 p-4 rounded-xl bg-surface-container-low">
              <div class="flex items-start gap-3">
                <div class="w-9 h-9 rounded-lg bg-primary-fixed flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-on-primary-fixed-variant text-[20px]" aria-hidden="true">calendar_today</span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs text-secondary font-medium">Hari &amp; Tanggal</div>
                  <div class="text-sm font-semibold text-on-surface truncate">${formatTanggal(fItem.tanggal)}</div>
                </div>
              </div>

              <div class="flex items-start gap-3">
                <div class="w-9 h-9 rounded-lg bg-primary-fixed flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-on-primary-fixed-variant text-[20px]" aria-hidden="true">verified</span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs text-secondary font-medium">Penyelenggara</div>
                  <div class="text-sm font-semibold text-on-surface truncate">HIMPALUBI UNIPAR</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Action Row -->
          <div class="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-t border-surface-container">
            <div class="text-xs text-secondary font-medium">
              Sivitas Akademika PLB UNIPAR Jember
            </div>

            <div class="flex items-center gap-3">
              <a class="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary-container hover:bg-primary text-on-primary text-xs font-semibold transition-colors shadow-md min-h-[44px]" href="detail.html?id=${encodeURIComponent(fItem.id)}&kategori=Kegiatan">
                <span>Lihat Detail Agenda</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // 2. Render Grid Kegiatan
  grid.innerHTML = data.map((item) => `
    <article class="event-card bg-surface-container-lowest rounded-2xl shadow-sm hover:shadow-md transition-shadow border border-surface-container overflow-hidden flex flex-col justify-between group" data-category="${escapeHtml(item.jenis_kegiatan || "umum")}" data-status="${statusKegiatan(item.tanggal)}" data-period="${periodeKegiatan(item.tanggal)}">
      <div>
        <div class="relative h-48 w-full overflow-hidden bg-surface-container flex items-center justify-center">
          ${item.foto_url ? `
            <img class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" alt="${escapeHtml(item.judul)}" src="${urlGambarAman(item.foto_url)}" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${item.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-4 text-center select-none">
            <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-2 shadow-xs">
              <span aria-hidden="true" class="material-symbols-outlined text-[24px]">event</span>
            </div>
            <span class="text-xs font-bold text-on-surface/70 tracking-wide uppercase">HIMPALUBI UNIPAR</span>
          </div>
          <div class="absolute top-3 left-3">
            <span class="px-2.5 py-1 rounded-full bg-primary-container text-on-primary text-xs font-semibold shadow-sm">
              ${escapeHtml(labelJenisKegiatan(item.jenis_kegiatan, "Kegiatan Resmi"))}
            </span>
          </div>
          <div class="absolute top-3 right-3 bg-surface-container-lowest px-3 py-1.5 rounded-xl shadow-sm border border-surface-container-high text-center">
            <div class="text-[10px] uppercase font-bold text-primary-container">AGENDA</div>
            <div class="text-xs font-extrabold text-on-surface leading-none">${formatTanggal(item.tanggal)}</div>
          </div>
        </div>

        <div class="p-5">
          <div class="flex items-center gap-2 mb-2">
            <span class="text-xs font-semibold text-primary-container">
              Publikasi Resmi
            </span>
            <span class="text-secondary">&bull;</span>
            <span class="text-xs text-secondary">HIMPALUBI</span>
          </div>

          <h3 class="text-base font-bold text-on-surface mb-2 line-clamp-2 group-hover:text-primary-container transition-colors">
            <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Kegiatan" class="hover:underline">${escapeHtml(item.judul)}</a>
          </h3>

          <p class="text-xs text-secondary line-clamp-2 mb-4 leading-relaxed">
            ${ringkasTebalHtml(item.isi, 120)}
          </p>

          <div class="flex flex-col gap-2 bg-surface-container-low p-3 rounded-xl text-xs text-secondary">
            <div class="flex items-center gap-2">
              <span aria-hidden="true" class="material-symbols-outlined text-[16px] text-primary-container shrink-0">event</span>
              <span class="truncate">${formatTanggal(item.tanggal)}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="p-5 pt-0">
        <a class="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-surface-container hover:bg-primary-container hover:text-on-primary text-on-surface text-xs font-semibold transition-all min-h-[44px]" href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Kegiatan">
          <span>Lihat Detail Kegiatan</span>
        </a>
      </div>
    </article>
  `).join("");

  // Inisialisasi filter setelah card dimasukkan ke DOM
  isiOpsiPeriodeKegiatan(data);
  siapkanPilKategoriKegiatan(data);
  inisialisasiFilterKegiatan();
}

// ================= HALAMAN BERITA (berita.html) =================
async function muatHalamanBerita(gridId = "news-grid-container", featuredId = "featured-news-section", searchInputId = "news-search-input", counterId = "news-counter-notice") {
  const grid = document.getElementById(gridId);
  const featuredSec = document.getElementById(featuredId);
  const counterNotice = document.getElementById(counterId);

  if (!grid) return;

  setPublicLoadingState(grid, skeletonListItems(4), "Sedang memuat konten");

  let supabaseData = null;
  try {
    const res = await supabaseClient
      .from("berita")
      .select("*")
      .eq("kategori", "Berita")
      .order("tanggal", { ascending: false });
    supabaseData = res.data;
    if (res.error) { console.error(res.error); if (featuredSec) featuredSec.classList.add("hidden"); return tampilGagalMuat(grid); }
  } catch (err) {
    console.warn("Info: Gagal memuat berita dari Supabase.", err);
  }

  // Jika database kosong atau belum ada berita
  if (!supabaseData || supabaseData.length === 0) {
    if (featuredSec) {
      featuredSec.classList.add("hidden");
    }
    grid.innerHTML = `
      <div class="col-span-full py-16 px-6 text-center bg-surface-container-lowest rounded-3xl border border-surface-container shadow-xs">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-surface-container flex items-center justify-center text-primary-container mb-4 shadow-xs">
          <span aria-hidden="true" class="material-symbols-outlined text-[32px]">newspaper</span>
        </div>
        <h3 class="text-lg font-bold text-on-surface mb-2">Belum Ada Warta Berita</h3>
        <p class="text-xs sm:text-sm text-secondary max-w-md mx-auto leading-relaxed">
          Saat ini belum ada publikasi berita yang diunggah di database. Pengurus redaksi HIMPALUBI akan segera memperbarui warta dan rilis informasi terkini.
        </p>
      </div>
    `;

    if (counterNotice) {
      counterNotice.textContent = "Belum Ada Warta Terdaftar";
    }

    const totalPubEl = document.getElementById("totalPubCount");
    if (totalPubEl) {
      totalPubEl.textContent = "0";
    }
    return;
  }

  // 1. Hubungkan berita terbaru dari Supabase ke Hero Sorotan Khusus secara dinamis
  const latestItem = supabaseData[0];
  const featuredContainer = document.getElementById("featured-news-container");
  
  if (featuredSec && featuredContainer) {
    // Tampilkan isi teks yang mengisi penuh ruang vertikal kartu Sorotan Khusus
    const fullText = (latestItem.isi || "").replace(/\s+/g, " ").trim();
    const summaryHtml = ringkasTebalHtml(fullText, 1500);

    const kata = fullText.split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.ceil(kata / 180));
    const totalHeroViews = latestItem.views || ambilJumlahKlikBerita(latestItem.id, 0);
    const detailUrl = `detail.html?id=${encodeURIComponent(latestItem.id)}&kategori=Berita`;

    featuredContainer.innerHTML = `
      <div class="rounded-3xl bg-surface-container-lowest shadow-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-0 border border-surface-container">
        
        <!-- Media Visual Block -->
        <div class="lg:col-span-6 relative min-h-[340px] sm:min-h-[400px] lg:min-h-[460px] flex flex-col justify-between p-6 sm:p-8 bg-surface-variant overflow-hidden">
          ${latestItem.foto_url ? `
            <img class="absolute inset-0 w-full h-full object-cover" src="${urlGambarAman(latestItem.foto_url)}" alt="${escapeHtml(latestItem.judul)}" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${latestItem.foto_url ? 'hidden ' : ''}absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container to-surface-container-high text-secondary p-8 text-center select-none">
            <div class="w-16 h-16 rounded-3xl bg-primary-fixed text-primary flex items-center justify-center mb-3 shadow-sm">
              <span aria-hidden="true" class="material-symbols-outlined text-[36px]">campaign</span>
            </div>
            <span class="text-xs font-bold text-on-surface/70 tracking-wider uppercase">Sorotan Warta HIMPALUBI</span>
          </div>
          
          <!-- Scrim gradient for contrast -->
          <div class="absolute inset-0 bg-gradient-to-t from-inverse-surface via-inverse-surface/30 to-transparent pointer-events-none"></div>
          
          <!-- Top Meta Badges -->
          <div class="relative z-10 flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-container text-on-primary text-xs uppercase tracking-wider font-bold shadow-sm">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">campaign</span>
              <span>Sorotan Khusus</span>
            </span>
            <span class="px-3 py-1.5 rounded-full bg-inverse-surface text-on-primary text-xs font-medium">
              ${formatTanggal(latestItem.tanggal)}
            </span>
            <span class="px-3 py-1.5 rounded-full bg-inverse-surface text-on-primary text-xs font-medium flex items-center gap-1">
              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
              <span>${readMin} Menit Baca</span>
            </span>
          </div>
        </div>

        <!-- Content Narrative Block -->
        <div class="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 bg-surface-container-lowest">
          <div class="flex flex-col flex-1 gap-3.5">
            <div class="flex items-center gap-3">
              <span class="px-3 py-1 rounded-full bg-primary-fixed text-primary text-xs uppercase font-bold tracking-wider">
                ${escapeHtml(latestItem.subkategori || "Warta Resmi")}
              </span>
              <span class="text-xs text-secondary flex items-center gap-1">
                <span class="material-symbols-outlined text-[16px] text-primary-container" aria-hidden="true">visibility</span>
                <span>${totalHeroViews.toLocaleString("id-ID")} Pembaca</span>
              </span>
            </div>
            <h2 class="text-xl sm:text-2xl lg:text-3xl font-extrabold text-on-surface leading-tight tracking-tight">
              <a href="${detailUrl}" class="hover:text-primary-container transition-colors">${escapeHtml(latestItem.judul)}</a>
            </h2>
            <p class="text-sm sm:text-base text-secondary leading-relaxed line-clamp-[8] sm:line-clamp-[9] lg:line-clamp-[10]">
              ${summaryHtml}
            </p>
          </div>

          <!-- Bottom Footer Details -->
          <div class="pt-6 mt-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-surface-container">
            <!-- Author Block -->
            <div class="flex items-center gap-3 shrink-0">
              <div class="w-10 h-10 rounded-full bg-primary-fixed text-primary flex items-center justify-center font-bold shrink-0 shadow-2xs">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">edit_note</span>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="text-sm font-bold text-on-surface truncate">${escapeHtml(latestItem.penulis || "Redaksi HIMPALUBI")}</span>
                <span class="text-xs text-secondary truncate">HIMPALUBI UNIPAR Jember</span>
              </div>
            </div>

            <!-- Action Cluster -->
            <div class="flex items-center gap-2.5">
              <a class="px-5 py-2.5 rounded-full bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary transition-all shadow-sm flex items-center gap-1.5 whitespace-nowrap min-h-[44px]" href="${detailUrl}">
                <span>Baca Liputan Lengkap</span>
              </a>
            </div>
          </div>
        </div>

      </div>
    `;
    featuredSec.classList.remove("hidden");
  }

  // 2. Format list artikel murni dari Supabase
  const displayList = supabaseData.map((item) => ({
    id: item.id,
    judul: item.judul,
    isi: item.isi,
    tanggal: item.tanggal,
    kategori: item.subkategori || "Warta Resmi",
    slug: (item.subkategori || "all").toLowerCase().replace(/[^a-z0-9]/g, ""),
    penulis: item.penulis || "Redaksi HIMPALUBI",
    readTime: Math.max(1, Math.ceil((item.isi || "").split(/\s+/).length / 180)).toString(),
    foto_url: item.foto_url,
    views: item.views || ambilJumlahKlikBerita(item.id, 0),
    icon: "feed"
  }));

  // Perbarui total publikasi terdata
  const totalPubEl = document.getElementById("totalPubCount");
  if (totalPubEl) {
    totalPubEl.textContent = `${displayList.length}+`;
  }

  // Render Grid Cards
  grid.innerHTML = displayList.map(item => `
    <article class="news-card group flex flex-col justify-between rounded-2xl bg-surface-container-lowest p-5 shadow-sm hover:shadow-md transition-all h-full border border-surface-container" data-category="${item.slug || 'all'}" data-title="${escapeHtml(item.judul)}">
      <div class="flex flex-col gap-3.5">
        <div class="relative w-full h-48 rounded-xl overflow-hidden bg-surface-container">
          ${item.foto_url ? `
            <img class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" alt="${escapeHtml(item.judul)}" src="${urlGambarAman(item.foto_url)}" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${item.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-4 text-center select-none">
            <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-2 shadow-xs">
              <span aria-hidden="true" class="material-symbols-outlined text-[24px]">${item.icon || 'article'}</span>
            </div>
            <span class="text-xs font-bold text-on-surface/70 tracking-wide uppercase">HIMPALUBI UNIPAR</span>
          </div>
          <span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-container-lowest text-primary-container text-xs font-bold shadow-sm border border-surface-container-high">
            ${escapeHtml(item.kategori || 'Warta')}
          </span>
        </div>
        <div class="flex items-center gap-2 text-xs text-secondary">
          <span aria-hidden="true" class="material-symbols-outlined text-[14px]">calendar_today</span>
          <span>${formatTanggal(item.tanggal)}</span>
          <span>&bull;</span>
          <span class="flex items-center gap-1"><span aria-hidden="true" class="material-symbols-outlined text-[14px] text-primary-container">visibility</span><span>${item.views.toLocaleString("id-ID")} Pembaca</span></span>
        </div>
        <h3 class="text-base font-bold text-on-surface group-hover:text-primary-container transition-colors leading-snug">
          <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Berita" class="hover:underline">${escapeHtml(item.judul)}</a>
        </h3>
        <p class="text-xs sm:text-sm text-secondary line-clamp-3 leading-relaxed">
          ${ringkasTebalHtml(item.isi, 150)}
        </p>
      </div>
      <div class="pt-4 mt-4 flex items-center justify-between text-secondary border-t border-surface-container">
        <span class="text-xs text-on-surface-variant font-medium">${escapeHtml(item.penulis || 'Redaksi')}</span>
        <a class="text-xs text-primary font-bold inline-flex items-center min-h-[44px] hover:underline" href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Berita">
          <span>Baca Selengkapnya</span>
        </a>
      </div>
    </article>
  `).join("");

  if (counterNotice) {
    counterNotice.textContent = `Menampilkan ${displayList.length} Warta Terbaru`;
  }

  // Inisialisasi Filter & Search
  inisialisasiFilterBerita();

  // Inisialisasi Fitur Narasi Audio (Web Speech API)
}

function inisialisasiFilterBerita() {
  const searchInput = document.getElementById("news-search-input");
  const searchBtn = document.getElementById("news-search-btn");
  const filterPills = document.querySelectorAll(".category-pill");
  const newsCards = document.querySelectorAll(".news-card");
  const counterNotice = document.getElementById("news-counter-notice");
  const tagBtns = document.querySelectorAll(".tag-btn");

  let currentCategory = "all";

  function filterNews() {
    const searchTerm = (searchInput?.value || "").toLowerCase().trim();
    let visibleCount = 0;

    newsCards.forEach((card) => {
      const cardCat = card.dataset.category || "all";
      const cardText = card.textContent.toLowerCase();

      const matchCategory = currentCategory === "all" || cardCat === currentCategory || cardText.includes(currentCategory);
      const matchSearch = !searchTerm || cardText.includes(searchTerm);

      if (matchCategory && matchSearch) {
        card.classList.remove("hidden");
        visibleCount++;
      } else {
        card.classList.add("hidden");
      }
    });

    if (counterNotice) {
      counterNotice.textContent = `Menampilkan ${visibleCount} Warta`;
    }
  }

  if (searchInput) searchInput.addEventListener("input", filterNews);
  if (searchBtn) searchBtn.addEventListener("click", filterNews);

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => {
        p.classList.remove("bg-primary-container", "text-on-primary", "font-bold");
        p.classList.add("bg-surface", "text-secondary", "font-semibold");
      });
      pill.classList.remove("bg-surface", "text-secondary", "font-semibold");
      pill.classList.add("bg-primary-container", "text-on-primary", "font-bold");
      currentCategory = pill.dataset.category || "all";
      filterNews();
    });
  });

  tagBtns.forEach((tagBtn) => {
    tagBtn.addEventListener("click", () => {
      const tagText = tagBtn.dataset.tag || tagBtn.textContent.replace("#", "").trim();
      if (searchInput) {
        searchInput.value = tagText;
        filterNews();
        searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });
}


// ---- Helper filter Kegiatan: status & periode diturunkan dari tanggal ----
function statusKegiatan(tgl) {
  const d = new Date(tgl);
  if (isNaN(d)) return "all";
  const hariIni = new Date(); hariIni.setHours(0, 0, 0, 0);
  return d >= hariIni ? "upcoming" : "completed";
}
function periodeKegiatan(tgl) {
  const d = new Date(tgl);
  return isNaN(d) ? "all" : String(d.getFullYear());
}
// ---- Kategori kegiatan (kolom berita.jenis_kegiatan, diisi dari dashboard) ----
const JENIS_KEGIATAN_LABEL = {
  inklusi: "Pendidikan Inklusif & PLB",
  seminar: "Seminar & Workshop",
  pengabdian: "Pengabdian Masyarakat",
  kaderisasi: "Kaderisasi & LKMM",
  kompetisi: "Kompetisi Mahasiswa",
};
function labelJenisKegiatan(jenis, cadangan) {
  return JENIS_KEGIATAN_LABEL[jenis] || cadangan;
}
// Tombol kategori yang belum punya kegiatan disembunyikan; jika tidak ada kegiatan berkategori sama sekali,
// seluruh baris tombol disembunyikan agar tidak ada tombol yang tidak berfungsi.
function siapkanPilKategoriKegiatan(data) {
  const wadah = document.getElementById("categoryPillContainer");
  if (!wadah) return;
  const dipakai = new Set((data || []).map((i) => i.jenis_kegiatan).filter(Boolean));
  wadah.querySelectorAll(".category-filter-btn").forEach((btn) => {
    const kat = btn.dataset.category;
    if (kat && kat !== "all") btn.classList.toggle("hidden", !dipakai.has(kat));
  });
  wadah.classList.toggle("hidden", dipakai.size === 0);
}

function isiOpsiPeriodeKegiatan(data) {
  const sel = document.getElementById("periodFilterSelect");
  if (!sel) return;
  const tahun = [...new Set((data || []).map((i) => periodeKegiatan(i.tanggal)).filter((t) => t !== "all"))].sort().reverse();
  sel.innerHTML = '<option value="all">Semua Periode</option>' + tahun.map((t) => `<option value="${t}">Tahun ${t}</option>`).join("");
}

function inisialisasiFilterKegiatan() {
  const searchInput = document.getElementById("eventSearchInput");
  const statusSelect = document.getElementById("statusFilterSelect");
  const periodSelect = document.getElementById("periodFilterSelect");
  const filterPills = document.querySelectorAll(".category-filter-btn");
  const eventCards = document.querySelectorAll(".event-card");
  const counterNotice = document.getElementById("eventCounterNotice");

  let currentCategory = "all";

  function filterEvents() {
    const searchTerm = (searchInput?.value || "").toLowerCase().trim();
    const currentStatus = statusSelect?.value || "all";
    const currentPeriod = periodSelect?.value || "all";

    let visibleCount = 0;

    eventCards.forEach((card) => {
      const cardCategory = card.dataset.category || "";
      const cardStatus = card.dataset.status || "";
      const cardPeriod = card.dataset.period || "";
      const cardText = card.textContent.toLowerCase();

      const matchCategory = currentCategory === "all" || cardCategory === currentCategory;
      const matchStatus = currentStatus === "all" || cardStatus === currentStatus;
      const matchPeriod = currentPeriod === "all" || cardPeriod === currentPeriod;
      const matchSearch = !searchTerm || cardText.includes(searchTerm);

      if (matchCategory && matchStatus && matchPeriod && matchSearch) {
        card.classList.remove("hidden");
        visibleCount++;
      } else {
        card.classList.add("hidden");
      }
    });

    if (counterNotice) {
      counterNotice.innerHTML = `Menampilkan: <strong class="text-on-surface">${visibleCount} Program</strong>`;
    }
  }

  if (searchInput) searchInput.addEventListener("input", filterEvents);
  if (statusSelect) statusSelect.addEventListener("change", filterEvents);
  if (periodSelect) periodSelect.addEventListener("change", filterEvents);

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => {
        p.classList.remove("bg-primary-container", "text-on-primary");
        p.classList.add("bg-surface-container-lowest", "text-secondary");
      });
      pill.classList.remove("bg-surface-container-lowest", "text-secondary");
      pill.classList.add("bg-primary-container", "text-on-primary");
      currentCategory = pill.dataset.category || "all";
      filterEvents();
    });
  });
}

// ================= BERANDA: Berita Terbaru (Editorial / Kartu) =================
async function muatBeritaKartu(elId, batas) {
  const el = document.getElementById(elId);
  if (!el) return;

  let data = null;
  try {
    let query = supabaseClient
      .from("berita")
      .select("*")
      .eq("kategori", "Berita")
      .order("tanggal", { ascending: false });
    if (batas) query = query.limit(batas);
    const res = await query;
    data = res.data;
    if (res.error) { console.error(res.error); return tampilGagalMuat(el); }
  } catch (e) {
    console.warn("Info: Menampilkan warta kurasi HIMPALUBI", e);
  }

  if (data && data.length > 0) {
    if (el.dataset.layout === "editorial") {
      const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
      const susun = (Helpers && typeof Helpers.susunBeritaEditorialBeranda === "function")
        ? Helpers.susunBeritaEditorialBeranda(data, batas || 4)
        : { utama: data[0], samping: data.slice(1, batas || 4) };
      const utama = susun.utama;
      const samping = susun.samping || [];
      el.classList.toggle("news-editorial--split", samping.length > 0);

      const leadHtml = utama ? `
        <article class="news-editorial__lead">
          <a href="detail.html?id=${encodeURIComponent(utama.id)}&kategori=Berita" class="news-editorial__lead-media block" aria-label="Baca ${escapeHtml(utama.judul)}">
            ${utama.foto_url ? `
              <img src="${urlGambarAman(utama.foto_url)}" alt="Foto ${escapeHtml(utama.judul)}" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
            ` : ""}
            <div class="${utama.foto_url ? "hidden " : ""}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-6 text-center select-none">
              <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-2 shadow-xs">
                <span aria-hidden="true" class="material-symbols-outlined text-[24px]">newspaper</span>
              </div>
              <span class="text-xs font-bold text-on-surface/70 tracking-wide uppercase">HIMPALUBI UNIPAR</span>
            </div>
            <span class="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-primary-container text-on-primary text-xs font-bold shadow-sm">
              Sorotan Utama
            </span>
          </a>
          <div class="news-editorial__lead-body">
            <div class="flex items-center gap-2 text-xs text-secondary">
              <span aria-hidden="true" class="material-symbols-outlined text-[14px]">calendar_today</span>
              <time datetime="${escapeHtml(utama.tanggal || "")}">${formatTanggal(utama.tanggal)}</time>
            </div>
            <h3 class="news-editorial__lead-title">
              <a href="detail.html?id=${encodeURIComponent(utama.id)}&kategori=Berita">${escapeHtml(utama.judul)}</a>
            </h3>
            <p class="text-body-md text-secondary mb-4 flex-1 line-clamp-3 leading-relaxed">
              ${ringkasTebalHtml(utama.isi, 180)}
            </p>
            <a href="detail.html?id=${encodeURIComponent(utama.id)}&kategori=Berita" class="text-label-md text-primary font-bold inline-flex items-center gap-1 min-h-[44px] mt-auto hover:underline">
              <span>Baca Artikel Lengkap</span>
              <span aria-hidden="true" class="material-symbols-outlined text-[17px]">arrow_forward</span>
            </a>
          </div>
        </article>
      ` : "";

      const sideHtml = samping.length > 0 ? `
        <div class="news-editorial__side">
          ${samping.map(item => `
            <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Berita" class="news-editorial__item">
              <div class="news-editorial__thumb">
                ${item.foto_url ? `
                  <img src="${urlGambarAman(item.foto_url)}" alt="Foto ${escapeHtml(item.judul)}" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
                ` : ""}
                <div class="${item.foto_url ? "hidden " : ""}w-full h-full flex items-center justify-center bg-surface-container-low text-primary">
                  <span aria-hidden="true" class="material-symbols-outlined text-[24px]">newspaper</span>
                </div>
              </div>
              <div class="news-editorial__item-body">
                <div class="flex items-center gap-1.5 text-[11px] text-secondary font-medium">
                  <span aria-hidden="true" class="material-symbols-outlined text-[13px]">calendar_today</span>
                  <time datetime="${escapeHtml(item.tanggal || "")}">${formatTanggal(item.tanggal)}</time>
                </div>
                <h3 class="news-editorial__item-title">${escapeHtml(item.judul)}</h3>
                <p class="news-editorial__item-excerpt">${ringkasTebalHtml(item.isi, 95)}</p>
              </div>
            </a>
          `).join("")}
        </div>
      ` : "";

      el.innerHTML = leadHtml + sideHtml;
      return;
    }

    el.innerHTML = data.map(item => `
      <article class="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 flex flex-col border border-surface-container group">
        <div class="relative h-48 bg-surface-container overflow-hidden flex items-center justify-center">
          ${item.foto_url ? `
            <img src="${urlGambarAman(item.foto_url)}" alt="Foto ${escapeHtml(item.judul)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
          ` : ''}
          <div class="${item.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-4 text-center select-none">
            <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-2 shadow-xs">
              <span aria-hidden="true" class="material-symbols-outlined text-[24px]">newspaper</span>
            </div>
            <span class="text-xs font-bold text-on-surface/70 tracking-wide uppercase">HIMPALUBI UNIPAR</span>
          </div>
          <span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface-container-lowest text-primary-container text-xs font-bold shadow-sm border border-surface-container-high">
            Warta Berita
          </span>
        </div>
        <div class="p-5 flex flex-col flex-1">
          <div class="flex items-center gap-2 text-xs text-secondary mb-2">
            <span aria-hidden="true" class="material-symbols-outlined text-[14px]">calendar_today</span>
            <time datetime="${escapeHtml(item.tanggal || '')}">${formatTanggal(item.tanggal)}</time>
          </div>
          <h3 class="text-base font-bold text-on-surface mb-2 group-hover:text-primary-container transition-colors line-clamp-2">
            <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Berita" class="hover:underline">${escapeHtml(item.judul)}</a>
          </h3>
          <p class="text-xs text-secondary mb-4 flex-1 line-clamp-3 leading-relaxed">
            ${ringkasTebalHtml(item.isi, 120)}
          </p>
          <a href="detail.html?id=${encodeURIComponent(item.id)}&kategori=Berita" class="text-xs text-primary font-bold inline-flex items-center min-h-[44px] mt-auto hover:underline">
            <span>Baca Artikel</span>
          </a>
        </div>
      </article>
    `).join("");
    return;
  }

  // Database kosong: tampilkan empty state (bukan berita contoh palsu)
  el.classList.remove("news-editorial--split");
  el.innerHTML = `<div class="col-span-full">${emptyState("Belum ada berita yang diterbitkan", "Berita resmi HIMPALUBI akan tampil di sini setelah admin mempublikasikannya.", { icon: "newspaper" })}</div>`;
}

// ================= BERANDA: Pratinjau Kabinet & Divisi Aktif =================
async function muatDivisiBeranda(elId = "divisi-beranda-grid") {
  const el = document.getElementById(elId);
  if (!el) return;
  const section = el.closest("section");
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;

  try {
    const res = await supabaseClient
      .from("kepengurusan")
      .select("periode, jabatan, divisi, urutan, aktif, anggota(nama)")
      .order("urutan", { ascending: true, nullsFirst: false });
    if (res.error || !res.data || !res.data.length) {
      if (section) section.hidden = true;
      return;
    }

    const ringkasan = (Helpers && typeof Helpers.ringkasDivisiBeranda === "function")
      ? Helpers.ringkasDivisiBeranda(res.data, 4)
      : { periode: "", totalDivisi: 0, utama: [], sisaCount: 0 };

    if (!ringkasan.utama.length) {
      if (section) section.hidden = true;
      return;
    }

    const periodeEl = document.getElementById("divisi-beranda-periode");
    if (periodeEl) {
      periodeEl.textContent = ringkasan.periode ? `periode ${ringkasan.periode}` : "periode berjalan";
    }

    const formatSlug = (Helpers && typeof Helpers.formatSlugPeriode === "function")
      ? Helpers.formatSlugPeriode
      : (p) => String(p || "").trim().replace(/\//g, "-");
    const targetUrl = ringkasan.periode
      ? `struktur.html?periode=${encodeURIComponent(formatSlug(ringkasan.periode))}`
      : "struktur.html";

    const kartuUtamaHtml = ringkasan.utama.map((d, idx) => `
      <a href="${targetUrl}" class="division-preview-card">
        <div class="division-preview-card__index">
          <span>0${idx + 1}</span>
          <span class="division-preview-card__count">${d.jumlah} pengurus</span>
        </div>
        <div>
          <h3 class="division-preview-card__name">${escapeHtml(d.nama)}</h3>
          ${d.pimpinan ? `<p class="division-preview-card__lead">${escapeHtml(d.pimpinan)}</p>` : ""}
        </div>
      </a>
    `).join("");

    const judulEkspansi = ringkasan.sisaCount > 0 ? `+${ringkasan.sisaCount}` : "Semua";
    const labelEkspansi = ringkasan.sisaCount > 0 ? "Divisi Lainnya" : "Struktur Lengkap";
    const kartuLainnyaHtml = `
      <a href="struktur.html" class="division-preview-card division-preview-card--more">
        <div class="division-preview-card__big-plus">${escapeHtml(judulEkspansi)}</div>
        <div>
          <p class="division-preview-card__more-title">${labelEkspansi}</p>
          <p class="division-preview-card__more-sub">Jelajahi bagan dan riwayat kepengurusan per periode</p>
        </div>
      </a>
    `;

    el.innerHTML = kartuUtamaHtml + kartuLainnyaHtml;
    if (section) section.hidden = false;
  } catch (err) {
    console.warn("Gagal memuat pratinjau divisi beranda:", err);
    if (section) section.hidden = true;
  }
}

// ================= PENGURUS BERANDA (index.html) =================
async function muatPengurusBeranda(elId = "pengurus-beranda-grid", batas = 5) {
  const el = document.getElementById(elId);
  if (!el) return;

  el.innerHTML = Array(batas).fill(0).map(() => `
    <div class="bg-surface-container-lowest p-5 rounded-2xl shadow-sm border border-surface-container text-center flex flex-col items-center animate-pulse">
      <div class="w-24 h-24 rounded-full bg-surface-container mb-3 mt-1"></div>
      <div class="w-20 h-5 rounded-full bg-surface-container mb-2"></div>
      <div class="w-32 h-5 bg-surface-container rounded mb-1"></div>
      <div class="w-24 h-4 bg-surface-container rounded"></div>
    </div>
  `).join("");

  let data = null;
  try {
    const res = await supabaseClient
      .from("anggota")
      .select("id, nama, jabatan, angkatan, foto_url, status, kategori, divisi, urutan")
      .eq("kategori", "Pengurus")
      .eq("status", "Aktif")
      .order("urutan", { ascending: true, nullsFirst: false })
      .order("nama")
      .limit(batas);
    data = res.data;
    if (res.error) { console.error(res.error); return tampilGagalMuat(el); }
  } catch (err) {
    console.warn("Info: Tidak dapat memuat pengurus dari Supabase.", err);
  }

  if (data && data.length > 0) {
    el.className = "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5";
    el.innerHTML = data.map((p, idx) => {
      const isPucuk = idx === 0 || (p.jabatan && p.jabatan.toLowerCase().includes("ketua umum"));
      const initialName = initial(p.nama);
      const photoHtml = p.foto_url
        ? `<img src="${urlGambarAman(p.foto_url)}" alt="Foto ${escapeHtml(p.nama)}" class="w-full h-full object-cover rounded-full" loading="lazy" onerror="this.hidden=true; this.nextElementSibling.hidden=false;"><div hidden class="w-full h-full rounded-full ${isPucuk ? 'bg-primary-fixed text-primary-container' : 'bg-surface-container-high text-on-surface'} flex items-center justify-center font-bold text-lg sm:text-xl">${initialName}</div>`
        : `<div class="w-full h-full rounded-full ${isPucuk ? 'bg-primary-fixed text-primary-container' : 'bg-surface-container-high text-on-surface'} flex items-center justify-center font-bold text-lg sm:text-xl">${initialName}</div>`;

      return `
        <div class="bg-surface-container-lowest p-4 sm:p-5 rounded-2xl shadow-sm border border-surface-container text-center flex flex-col items-center relative overflow-hidden group hover:border-primary/20 hover:shadow-md transition-all">
          ${isPucuk ? '<div class="absolute top-0 left-0 right-0 h-1.5 bg-primary-container" aria-hidden="true"></div>' : ''}
          <div class="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden p-1 bg-surface-container shadow-sm mb-3 ${isPucuk ? 'mt-1' : ''}">
            ${photoHtml}
          </div>
          <span class="px-2.5 py-0.5 rounded-full ${isPucuk ? 'bg-primary-container text-on-primary font-semibold' : 'bg-surface-container text-secondary font-medium'} text-label-sm mb-1.5">
            ${escapeHtml(p.divisi || (isPucuk ? "Pucuk Pimpinan" : "BPH Inti"))}
          </span>
          <h3 class="text-title-md font-bold text-on-surface mb-0.5 line-clamp-1" title="${escapeHtml(p.nama)}">${escapeHtml(p.nama)}</h3>
          <p class="text-label-md ${isPucuk ? 'text-primary-container font-semibold' : 'text-secondary font-medium'} mb-1">${escapeHtml(p.jabatan || "Pengurus")}</p>
        </div>
      `;
    }).join("");
    return;
  }

  // Jika belum ada data pengurus di database
  el.className = "w-full col-span-full";
  el.innerHTML = emptyState(
    "Belum ada data pengurus yang diunggah",
    "Saat ini data susunan dewan pengurus HIMPALUBI belum diunggah ke database. Data pengurus akan tampil secara otomatis setelah diperbarui oleh administrator.",
    {
      icon: "badge",
      btnText: "Lihat Struktur Lengkap",
      btnHref: "struktur.html"
    }
  );
}

function kartuAnggota(a, unggulan, kep) {
  const initialName = initial(a.nama);
  const fallback = `<span aria-hidden="true">${initialName}</span>`;
  const photoHtml = a.foto_url
    ? `<img src="${urlGambarAman(a.foto_url)}" alt="Foto ${escapeHtml(a.nama)}" loading="lazy" onerror="this.hidden=true; this.nextElementSibling.hidden=false;"><span hidden aria-hidden="true">${initialName}</span>`
    : fallback;

  let peran = escapeHtml(a.jabatan || "Anggota");
  const lencana = [];
  if (kep && kep.aktif.length) {
    const aktif = [...kep.aktif].sort((x, y) => String(y.periode).localeCompare(String(x.periode)));
    const periodeAktif = [...new Set(aktif.map(k => k.periode))].sort((x, y) => String(y).localeCompare(String(x)));
    peran = aktif.map(k => `${escapeHtml(k.jabatan)} &middot; ${escapeHtml(k.divisi)} (${escapeHtml(k.periode)})`).join("<br>");
    lencana.push(`<span class="person__badge person__badge--periode">Pengurus aktif ${periodeAktif.map(escapeHtml).join(", ")}</span>`);
  }
  if (kep && kep.mantan.length) {
    const urut = [...kep.mantan].sort((x, y) => String(y.periode).localeCompare(String(x.periode)));
    const periodeMantan = [...new Set(urut.map(k => k.periode))];
    lencana.push(`<span class="person__badge person__badge--lalu">Mantan pengurus ${periodeMantan.map(escapeHtml).join(", ")}</span>`);
    lencana.push(`<p class="person__riwayat">${urut.map(k => `${escapeHtml(k.jabatan)} &middot; ${escapeHtml(k.divisi)} (${escapeHtml(k.periode)})`).join("<br>")}</p>`);
  }

  return `
    <article class="person${unggulan ? " person--lead" : ""}">
      <div class="person__photo">${photoHtml}</div>
      <div class="person__body">
        <h3 class="person__name">${escapeHtml(a.nama)}</h3>
        <p class="person__role">${peran}</p>
        ${lencana.join("<br>")}
      </div>
    </article>
  `;
}

// ================= HALAMAN STRUKTUR ORGANISASI: BPH + Divisi =================
async function muatStruktur(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  setPublicLoadingState(el, skeletonMemberGrid(4), "Sedang memuat konten");

  let rows = null;
  try {
    const res = await supabaseClient
      .from("kepengurusan")
      .select("id, periode, jabatan, divisi, urutan, aktif, anggota(id, nama, foto_url)")
      .order("urutan", { ascending: true, nullsFirst: false });
    if (res.error) {
      console.warn("Info: tabel kepengurusan belum tersedia, memakai data pengurus lama.", res.error);
      return muatStrukturLama(el);
    }
    rows = (res.data || []).filter(r => r.anggota);
  } catch (err) {
    console.warn("Info: Tidak dapat memuat struktur dari Supabase.", err);
    return tampilGagalMuat(el);
  }

  if (!rows.length) return tampilStrukturKosong(el);

  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  const formatSlug = (p) => (Helpers && typeof Helpers.formatSlugPeriode === "function")
    ? Helpers.formatSlugPeriode(p)
    : String(p || "").trim().replace(/\//g, "-");
  const cocokPeriode = (daftar, param) => (Helpers && typeof Helpers.cocokkanPeriodeDariParameter === "function")
    ? Helpers.cocokkanPeriodeDariParameter(daftar, param)
    : daftar.find(p => p === param || formatSlug(p) === param) || null;
  const infoNavPeriode = (daftar, terpilih) => (Helpers && typeof Helpers.navigasiPeriodeStruktur === "function")
    ? Helpers.navigasiPeriodeStruktur(daftar, terpilih)
    : {
        index: Math.max(0, daftar.indexOf(terpilih)),
        total: daftar.length,
        halamanKe: Math.max(1, daftar.indexOf(terpilih) + 1),
        aktif: terpilih,
        sebelumnya: daftar.indexOf(terpilih) > 0 ? daftar[daftar.indexOf(terpilih) - 1] : null,
        berikutnya: daftar.indexOf(terpilih) >= 0 && daftar.indexOf(terpilih) < daftar.length - 1 ? daftar[daftar.indexOf(terpilih) + 1] : null,
      };

  const daftarPeriode = [...new Set(rows.map(r => r.periode))].sort().reverse();
  const periodeBerjalan = rows.filter(r => r.aktif).map(r => r.periode).sort().pop() || daftarPeriode[0];

  const ambilPeriodeDariUrl = () => {
    const param = new URLSearchParams(window.location.search).get("periode");
    return cocokPeriode(daftarPeriode, param) || periodeBerjalan;
  };

  const perbaruiTajukPeriode = (periode) => {
    const adalahBerjalan = periode === periodeBerjalan;
    const judulEl = document.getElementById("struktur-hero-judul");
    const leadEl = document.getElementById("struktur-hero-lead");
    const crumbEl = document.getElementById("struktur-breadcrumb-periode");
    if (judulEl) judulEl.textContent = `Struktur Organisasi Periode ${periode}`;
    if (leadEl) {
      leadEl.textContent = adalahBerjalan
        ? `Susunan Badan Pengurus Harian (BPH) dan divisi fungsionaris aktif HIMPALUBI UNIPAR Jember periode ${periode}.`
        : `Arsip susunan Badan Pengurus Harian (BPH) dan divisi fungsionaris HIMPALUBI UNIPAR Jember periode ${periode}.`;
    }
    if (crumbEl) crumbEl.textContent = `Periode ${periode}`;
    document.title = `Struktur Pengurus Periode ${periode} | HIMPALUBI UNIPAR Jember`;
  };

  const gambar = (periode, perbaruiUrl = false, gulirKeAtas = false) => {
    if (perbaruiUrl) {
      const urlBaru = new URL(window.location.href);
      urlBaru.searchParams.set("periode", formatSlug(periode));
      window.history.pushState({ periode }, "", urlBaru.toString());
    }
    perbaruiTajukPeriode(periode);

    // Pada periode berjalan hanya yang masih menjabat; periode lama menampilkan semuanya.
    const terpilih = rows.filter(r => r.periode === periode && (periode !== periodeBerjalan || r.aktif));
    const kartu = terpilih.map(r => ({ divisi: r.divisi, orang: { nama: r.anggota.nama, foto_url: r.anggota.foto_url, jabatan: r.jabatan } }));
    const nav = infoNavPeriode(daftarPeriode, periode);

    el.innerHTML =
      navigasiHalamanPeriodeHtml(daftarPeriode, periode, periodeBerjalan, nav, formatSlug) +
      kelompokDivisiHtml(kartu) +
      pagerHalamanPeriodeHtml(nav, formatSlug);

    el.querySelectorAll("a[data-periode]").forEach(tautan => {
      tautan.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const target = tautan.dataset.periode;
        if (!target || target === periode) return;
        const dariPager = tautan.classList.contains("periode-pager__link");
        gambar(target, true, dariPager);
      });
    });

    if (gulirKeAtas) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  window.addEventListener("popstate", () => {
    gambar(ambilPeriodeDariUrl(), false, false);
  });

  gambar(ambilPeriodeDariUrl(), false, false);
}

function navigasiHalamanPeriodeHtml(daftar, terpilih, periodeBerjalan, nav, formatSlug) {
  const tombolHalaman = daftar.map(p => {
    const slug = encodeURIComponent(formatSlug(p));
    const aktif = p === terpilih;
    const tandaBerjalan = p === periodeBerjalan ? " (Berjalan)" : "";
    return `<a href="struktur.html?periode=${slug}" class="periode-tab" data-periode="${escapeHtml(p)}"${aktif ? ' aria-current="page"' : ""}>Periode ${escapeHtml(p)}${tandaBerjalan}</a>`;
  }).join("");

  return `
    <nav class="periode-nav" aria-label="Halaman periode kepengurusan">
      <div class="periode-nav__meta">
        <span>Halaman Periode ${escapeHtml(terpilih)}</span>
        <span class="periode-nav__halaman">Halaman ${nav.halamanKe} dari ${nav.total} periode</span>
      </div>
      <div class="periode-tabs">${tombolHalaman}</div>
    </nav>`;
}

function pagerHalamanPeriodeHtml(nav, formatSlug) {
  if (!nav || nav.total < 2) return "";
  const prevHtml = nav.sebelumnya
    ? `<a href="struktur.html?periode=${encodeURIComponent(formatSlug(nav.sebelumnya))}" class="periode-pager__link" data-periode="${escapeHtml(nav.sebelumnya)}"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span><span>Periode ${escapeHtml(nav.sebelumnya)}</span></a>`
    : "";
  const nextHtml = nav.berikutnya
    ? `<a href="struktur.html?periode=${encodeURIComponent(formatSlug(nav.berikutnya))}" class="periode-pager__link periode-pager__link--next" data-periode="${escapeHtml(nav.berikutnya)}"><span>Periode ${escapeHtml(nav.berikutnya)}</span><span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span></a>`
    : "";
  return `<nav class="periode-pager" aria-label="Navigasi antar periode kepengurusan">${prevHtml}${nextHtml}</nav>`;
}

function kelompokDivisiHtml(kartu) {
  const kelompok = {};
  kartu.forEach(k => {
    const nama = k.divisi || "Lainnya";
    (kelompok[nama] = kelompok[nama] || []).push(k.orang);
  });
  return urutkanDivisi(Object.keys(kelompok)).map(divisi => `
    <section class="group-block" aria-label="${escapeHtml(divisi)}">
      <div class="group-head">
        <h2>${escapeHtml(divisi)}</h2>
        <span class="group-head__meta">${kelompok[divisi].length} fungsionaris</span>
      </div>
      <div class="people-grid${divisi === "BPH" ? " people-grid--lead" : ""}">
        ${kelompok[divisi].map(o => kartuAnggota(o, divisi === "BPH")).join("")}
      </div>
    </section>
  `).join("");
}

function tampilStrukturKosong(el) {
  el.innerHTML = emptyState(
    "Belum ada data struktur pengurus",
    "Susunan Badan Pengurus Harian (BPH) dan divisi belum diunggah ke database. Pengurus akan segera memperbarui struktur kepengurusan.",
    {
      icon: "account_tree",
      btnText: "Kembali ke Beranda",
      btnHref: "index.html"
    }
  );
}

// Cadangan selama SQL tahap 22 belum dijalankan: membaca baris pengurus lama.
async function muatStrukturLama(el) {
  const res = await supabaseClient
    .from("anggota")
    .select("id, nama, jabatan, angkatan, foto_url, status, kategori, divisi, urutan")
    .eq("kategori", "Pengurus")
    .eq("status", "Aktif")
    .order("urutan", { ascending: true, nullsFirst: false })
    .order("nama");
  if (res.error) { console.error(res.error); return tampilGagalMuat(el); }
  if (!res.data || !res.data.length) return tampilStrukturKosong(el);
  el.innerHTML = kelompokDivisiHtml(res.data.map(a => ({ divisi: a.divisi, orang: a })));
}

// ================= HALAMAN PROGRAM KERJA: dikelompokkan per divisi =================
async function muatProgramKerja(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  setPublicLoadingState(el, Array(3).fill(0).map(skeletonProgramItem).join(""), "Sedang memuat konten");

  let data = null;
  try {
    const res = await supabaseClient
      .from("program_kerja")
      .select("*")
      .order("divisi");
    data = res.data;
    if (res.error) { console.error(res.error); return tampilGagalMuat(el); }
  } catch (err) {
    console.warn("Info: Tidak dapat memuat program kerja dari Supabase.", err);
  }

  if (!data || data.length === 0) {
    el.innerHTML = emptyState(
      "Belum ada program kerja yang diunggah",
      "Daftar program kerja per divisi untuk periode kepengurusan ini belum diunggah ke database.",
      {
        icon: "checklist",
        btnText: "Lihat Kegiatan Terjadwal",
        btnHref: "kegiatan.html"
      }
    );
    return;
  }

  const kelompok = {};
  data.forEach(p => {
    const div = p.divisi || "Umum";
    (kelompok[div] = kelompok[div] || []).push(p);
  });

  const selesai = (p) => ["selesai", "terlaksana"].includes(String(p.status || "").toLowerCase());
  el.innerHTML = urutkanDivisi(Object.keys(kelompok)).map(divisi => `
    <section class="group-block" aria-label="${escapeHtml(divisi)}">
      <div class="group-head">
        <h2>${escapeHtml(divisi)}</h2>
        <span class="group-head__meta">${kelompok[divisi].length} program &middot; ${kelompok[divisi].filter(selesai).length} selesai</span>
      </div>
      <ul class="program-list">
        ${kelompok[divisi].map(p => `
          <li class="program-row">
            <div>
              <h3>${escapeHtml(p.nama_program)}</h3>
              ${p.deskripsi ? `<p>${escapeHtml(p.deskripsi)}</p>` : ""}
            </div>
            <div class="program-row__status">${badgeStatusProgram(p.status)}</div>
          </li>
        `).join("")}
      </ul>
    </section>
  `).join("");
}

function urutkanDivisi(daftar) {
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  if (Helpers && typeof Helpers.urutkanDivisiStruktur === "function") {
    return Helpers.urutkanDivisiStruktur(daftar);
  }
  return daftar.sort((a, b) => {
    if (a === "BPH") return -1;
    if (b === "BPH") return 1;
    return a.localeCompare(b, "id");
  });
}

function badgeStatusProgram(status) {
  const s = String(status || "").toLowerCase();
  if (s === "selesai" || s === "terlaksana") {
    return `<span class="status-chip status-chip--selesai"><span aria-hidden="true" class="material-symbols-outlined">check_circle</span>Selesai</span>`;
  }
  if (s === "berjalan" || s === "proses" || s === "sedang berjalan") {
    return `<span class="status-chip status-chip--berjalan"><span aria-hidden="true" class="material-symbols-outlined">sync</span>Sedang berjalan</span>`;
  }
  return `<span class="status-chip status-chip--rencana"><span aria-hidden="true" class="material-symbols-outlined">schedule</span>${status ? "Direncanakan" : "Rencana"}</span>`;
}

// ================= TAUTAN SOSIAL (YouTube / Instagram / TikTok / lainnya) =================
// Mengenali platform dari alamat tautan. YouTube punya gambar sampul otomatis; platform lain memakai foto sampul unggahan pengurus.
function infoTautanSosial(url) {
  const s = String(url === null || url === undefined ? "" : url).trim();
  let u;
  try { u = new URL(s); } catch (e) { return null; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const h = u.hostname.replace(/^(www|m)\./i, "").toLowerCase();
  const adaDi = (d) => h === d || h.endsWith("." + d);
  if (h === "youtu.be" || adaDi("youtube.com")) {
    let id = null;
    if (h === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (u.pathname === "/watch") id = u.searchParams.get("v");
    else { const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?]+)/); if (m) id = m[2]; }
    const sah = id && /^[A-Za-z0-9_-]{11}$/.test(id);
    return { platform: "YouTube", ikon: "play_circle", thumb: sah ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null, url: s };
  }
  if (adaDi("instagram.com") || h === "instagr.am") return { platform: "Instagram", ikon: "photo_camera", thumb: null, url: s };
  if (adaDi("tiktok.com")) return { platform: "TikTok", ikon: "music_note", thumb: null, url: s };
  if (adaDi("facebook.com") || h === "fb.watch") return { platform: "Facebook", ikon: "thumb_up", thumb: null, url: s };
  if (h === "x.com" || adaDi("twitter.com")) return { platform: "X", ikon: "tag", thumb: null, url: s };
  return { platform: h, ikon: "link", thumb: null, url: s };
}

function htmlLencanaTautan(info) {
  return `<span class="galeri-tile__lencana"><span class="material-symbols-outlined" aria-hidden="true">${info.ikon}</span>${escapeHtml(info.platform)}</span>`;
}

// ================= HALAMAN GALERI =================
async function muatGaleriHalaman(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  setPublicLoadingState(el, skeletonGaleri(6), "Sedang memuat konten");

  const { data, error } = await supabaseClient
    .from("galeri")
    .select("*")
    .order("tanggal", { ascending: false });

  if (error) {
    el.innerHTML = `<p class="form-message error col-span-full">Galeri belum bisa dimuat. Silakan muat ulang halaman.</p>`;
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    el.innerHTML = emptyState(
      "Belum ada foto galeri yang diunggah",
      "Dokumentasi foto kegiatan HIMPALUBI akan segera diperbarui oleh tim pengurus.",
      {
        icon: "photo_library",
        btnText: "Kembali ke Beranda",
        btnHref: "index.html"
      }
    );
    return;
  }

  el.innerHTML = data.map((g, i) => {
    const wide = data.length >= 5 && i === 0 ? " galeri-tile--wide" : "";
    const judul = g.judul || "";
    const gambar = g.foto_url ? `<img src="${urlGambarAman(g.foto_url)}" alt="${escapeHtml(judul || "Foto galeri")}" loading="lazy" onerror="this.hidden=true; this.nextElementSibling.hidden=false;">` : "";
    const kosong = `<div class="galeri-tile__kosong"${g.foto_url ? " hidden" : ""}>
        <span aria-hidden="true" class="material-symbols-outlined">photo_camera</span>
        <span>Foto belum tersedia</span>
      </div>`;
    const caption = g.judul || g.keterangan ? `<div class="galeri-tile__caption">
        ${g.judul ? `<h3>${escapeHtml(g.judul)}</h3>` : ""}
        ${g.keterangan ? `<p>${escapeHtml(ringkas(g.keterangan, 80))}</p>` : ""}
      </div>` : "";
    const href = urlTautanAman(g.tautan_url);
    const info = href ? infoTautanSosial(href) : null;
    if (info) {
      return `
    <a class="galeri-tile galeri-tile--tautan${wide}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" aria-label="Buka di ${escapeHtml(info.platform)}: ${escapeHtml(judul || "tautan galeri")} (tab baru)">
      ${gambar}
      ${kosong}
      ${htmlLencanaTautan(info)}
      ${caption}
    </a>`;
    }
    return `
    <div class="galeri-tile${wide}" tabindex="${g.foto_url ? 0 : -1}"${g.foto_url ? ` role="button" aria-label="Perbesar foto: ${escapeHtml(judul || "Galeri")}"` : ""}>
      ${gambar}
      ${kosong}
      ${caption}
    </div>`;
  }).join("");
}

// ================= BERANDA: Galeri Momen Kegiatan (4 foto) =================
async function muatGaleriBeranda(elId = "galeri-beranda-grid", batas = 4) {
  const el = document.getElementById(elId);
  if (!el) return;

  let data = null;
  try {
    const res = await supabaseClient
      .from("galeri")
      .select("*")
      .order("tanggal", { ascending: false })
      .limit(batas);
    data = res.data;
    if (res.error) return tampilGagalMuat(el);
  } catch (err) {
    console.warn("Info: Tidak dapat memuat galeri dari Supabase.", err);
  }

  // Jika belum ada data galeri di database
  if (!data || data.length === 0) {
    el.innerHTML = emptyState(
      "Belum ada dokumentasi galeri yang diunggah",
      "Foto dokumentasi kegiatan dan program kerja akan tampil di sini begitu dipublikasikan oleh pengurus.",
      {
        icon: "photo_library",
        btnText: "Lihat Seluruh Kegiatan",
        btnHref: "kegiatan.html"
      }
    );
    return;
  }
  el.innerHTML = data.map((item) => {
    const hrefTautan = urlTautanAman(item.tautan_url);
    const infoTautan = hrefTautan ? infoTautanSosial(hrefTautan) : null;
    const buka = infoTautan
      ? `<a href="${escapeHtml(hrefTautan)}" target="_blank" rel="noopener noreferrer" aria-label="Buka di ${escapeHtml(infoTautan.platform)}: ${escapeHtml(item.judul || 'Dokumentasi Kegiatan')} (tab baru)" class="group relative rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 bg-surface-container h-64 border border-surface-container cursor-pointer flex items-center justify-center">`
      : `<div class="group relative rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 bg-surface-container h-64 border border-surface-container cursor-pointer flex items-center justify-center">`;
    return `
    ${buka}
    ${infoTautan ? htmlLencanaTautan(infoTautan) : ''}
      ${item.foto_url ? `
        <img src="${urlGambarAman(item.foto_url)}" alt="${escapeHtml(item.judul || 'Dokumentasi Kegiatan')}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');">
      ` : ''}
      <div class="${item.foto_url ? 'hidden ' : ''}w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-surface-container text-secondary p-4 text-center select-none">
        <div class="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-2 shadow-xs">
          <span aria-hidden="true" class="material-symbols-outlined text-[24px]">photo_camera</span>
        </div>
        <span class="text-xs font-bold text-on-surface/70 tracking-wide uppercase">Galeri HIMPALUBI</span>
      </div>
      <div class="absolute inset-0 bg-gradient-to-t from-inverse-surface/90 via-inverse-surface/30 to-transparent flex flex-col justify-end p-4 text-on-primary">
        <span class="text-[11px] uppercase tracking-wider font-bold text-primary-fixed mb-0.5 block">${item.tanggal ? formatTanggal(item.tanggal) : 'Dokumentasi'}</span>
        <h3 class="text-sm sm:text-base font-bold text-on-primary leading-snug line-clamp-2 group-hover:text-primary-fixed-dim transition-colors">${escapeHtml(item.judul || 'Dokumentasi Kegiatan')}</h3>
        ${item.keterangan ? `<p class="text-xs text-secondary-fixed-dim mt-0.5 line-clamp-1">${escapeHtml(item.keterangan)}</p>` : ''}
      </div>
    ${infoTautan ? '</a>' : '</div>'}
  `;
  }).join("");
}

// ================= HALAMAN TENTANG =================
async function muatTentangHalaman(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  setPublicLoadingState(el, skeletonParagraf(4), "Sedang memuat konten");

  const { data, error } = await ambilPengaturan();
  if (error || !data) {
    el.innerHTML = `<p>Informasi belum tersedia.</p>`;
    return;
  }
  const paragraf = (data.tentang || "").split(/\n+/).filter(Boolean);
  el.innerHTML = paragraf.map(p => `<p>${escapeHtml(p)}</p>`).join("") || `<p>Informasi belum tersedia.</p>`;
}

// ================= BERANDA: Tentang (ringkas) =================
async function muatTentangRingkas(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  setPublicLoadingState(el, skeletonParagraf(2), "Sedang memuat konten");
  const { data, error } = await ambilPengaturan();
  if (error || !data) return;
  el.textContent = ringkas(data.tentang || "", 260);
}

// ================= BERANDA: Ringkasan Kontak =================
// Alamat/email/telepon/jam layanan/media sosial: satu sumber, diubah dari Dashboard > Pengaturan.
// Jika sebuah nilai kosong atau kolomnya belum ada di database, teks bawaan di HTML tetap dipakai.
function hrefEmailAman(email) {
  const e = String(email || "").trim();
  return /^[^\s<>"'@]+@[^\s<>"'@]+$/.test(e) ? "mailto:" + e : "";
}
function hrefTelAman(tel) {
  const t = String(tel || "").replace(/[^\d+]/g, "");
  return t.length >= 6 ? "tel:" + t : "";
}
function pasangTautanSosial(id, url, sembunyikanJikaKosong) {
  const el = document.getElementById(id);
  if (!el) return;
  const aman = urlTautanAman(url);
  const li = el.closest(".sosial-list") && el.parentElement?.tagName === "LI" ? el.parentElement : null;
  if (aman) {
    el.href = aman;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    el.hidden = false;
    if (li) li.hidden = false;
  } else if (sembunyikanJikaKosong) {
    el.removeAttribute("href");
    el.hidden = true;
    if (li) li.hidden = true;
  }
}

async function muatKontakRingkasBeranda(elId) {
  const ringkas = document.getElementById(elId);
  if (ringkas) ringkas.innerHTML = "";
  if (!document.getElementById("beranda-alamat")) return;
  const { data, error } = await ambilPengaturan();
  if (error || !data) return;

  setTeksAman("beranda-alamat", data.alamat);

  const email = document.getElementById("beranda-email");
  if (email && data.email) {
    email.textContent = data.email;
    const href = hrefEmailAman(data.email);
    if (href) email.href = href;
  }

  if (typeof data.jam_layanan === "string") {
    const baris = document.getElementById("beranda-jam-baris");
    if (baris) baris.hidden = data.jam_layanan.trim() === "";
    setTeksAman("beranda-jam", data.jam_layanan.trim());
  }

  const barisTel = document.getElementById("beranda-telepon-baris");
  const tel = document.getElementById("beranda-telepon");
  if (barisTel && tel && data.telepon) {
    tel.textContent = data.telepon;
    const href = hrefTelAman(data.telepon);
    if (href) tel.href = href;
    barisTel.hidden = false;
  }

  pasangTautanSosial("beranda-instagram", data.instagram, true);
  pasangTautanSosial("beranda-youtube", data.youtube, true);
  pasangTautanSosial("beranda-tiktok", data.tiktok, true);
}

// ================= HALAMAN KONTAK =================
async function muatKontakHalaman() {
  const { data, error } = await ambilPengaturan();
  if (error || !data) {
    ["kontak-email", "kontak-telepon"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.removeAttribute("href"); el.textContent = "Belum tersedia"; }
    });
    pasangTautanSosial("kontak-instagram", "", true);
    pasangTautanSosial("kontak-youtube", "", true);
    pasangTautanSosial("kontak-tiktok", "", true);
    return;
  }

  setTeksAman("kontak-alamat", data.alamat);
  setTeksAman("kontak-email", data.email);
  setTeksAman("kontak-telepon", data.telepon);
  const aEmail = document.getElementById("kontak-email");
  if (aEmail && aEmail.tagName === "A") {
    const h = hrefEmailAman(data.email);
    if (h) aEmail.href = h; else { aEmail.removeAttribute("href"); if (!data.email) aEmail.textContent = "Belum tersedia"; }
  }
  const aTel = document.getElementById("kontak-telepon");
  if (aTel && aTel.tagName === "A") {
    const h = hrefTelAman(data.telepon);
    if (h) aTel.href = h; else { aTel.removeAttribute("href"); if (!data.telepon) aTel.textContent = "Belum tersedia"; }
  }

  pasangTautanSosial("kontak-instagram", data.instagram, true);
  pasangTautanSosial("kontak-youtube", data.youtube, true);
  pasangTautanSosial("kontak-tiktok", data.tiktok, true);
  const pemisah = document.getElementById("kontak-tiktok-pemisah");
  if (pemisah) pemisah.hidden = !urlTautanAman(data.tiktok);
}

// ================= FOOTER: isi otomatis dari Pengaturan =================
async function muatPengaturanFooter() {
  const { data, error } = await ambilPengaturan();
  if (error || !data) return;

  const d = document.getElementById("footer-deskripsi");
  if (d && data.tagline) d.textContent = data.tagline;

  setTeksAman("footer-alamat", data.alamat);
  setTeksAman("footer-email", data.email);
  const fe = document.getElementById("footer-email");
  if (fe && data.email && hrefEmailAman(data.email)) fe.href = hrefEmailAman(data.email);
  setTeksAman("footer-telepon", data.telepon);
  const barisTelFooter = document.getElementById("footer-telepon-baris");
  if (barisTelFooter && data.telepon) barisTelFooter.hidden = false;

  pasangTautanSosial("footer-instagram", data.instagram, true);
  pasangTautanSosial("footer-youtube", data.youtube, true);
  pasangTautanSosial("footer-tiktok", data.tiktok, true);

  const adaSosial = Boolean(urlTautanAman(data.instagram) || urlTautanAman(data.youtube) || urlTautanAman(data.tiktok));
  const sosialLabel = document.getElementById("footer-sosial-label");
  const sosialGrup = document.getElementById("footer-sosial-grup");
  if (sosialLabel) sosialLabel.hidden = !adaSosial;
  if (sosialGrup) sosialGrup.hidden = !adaSosial;
}

// ================= BERANDA: Tagline Hero (dinamis dari Pengaturan) =================
async function muatTaglineHero(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  const { data } = await ambilPengaturan();
  if (data?.tagline_hero) el.textContent = data.tagline_hero;
}

// ================= BERANDA: Statistik Pencapaian =================
async function muatStatistikBeranda(elId) {
  const el = document.getElementById(elId);
  if (!el) return;

  try {
    const [pengaturanRes, anggotaRes, programRes, pengurusRes] = await Promise.all([
      ambilPengaturan(),
      supabaseClient.from("anggota").select("id", { count: "exact", head: true }).eq("kategori", "Anggota").eq("status", "Aktif"),
      supabaseClient.from("program_kerja").select("id", { count: "exact", head: true }),
      supabaseClient.from("kepengurusan").select("divisi").eq("aktif", true),
    ]);

    const tahun = pengaturanRes.data?.tahun_berdiri;
    let labelTahun = "";
    if (tahun) {
      labelTahun = escapeHtml(String(tahun).replace(/^\s*sejak\s+/i, "").trim());
    }

    let jumlahDivisi = 0;
    if (pengurusRes.data && pengurusRes.data.length > 0) {
      const divisiUnik = new Set(pengurusRes.data.map(r => r.divisi).filter(Boolean));
      jumlahDivisi = divisiUnik.size;
    }
    if (jumlahDivisi === 0) {
      const { data: progDiv } = await supabaseClient.from("program_kerja").select("divisi");
      if (progDiv && progDiv.length > 0) {
        const setDiv = new Set(progDiv.map(p => p.divisi).filter(Boolean));
        jumlahDivisi = setDiv.size;
      }
    }

    const totalAnggota = anggotaRes.count !== null && anggotaRes.count !== undefined ? anggotaRes.count : 0;
    const totalProgram = programRes.count !== null && programRes.count !== undefined ? programRes.count : 0;

    const daftarStat = [];
    if (labelTahun) daftarStat.push({ nilai: labelTahun, label: "Berdiri", aksen: true });
    if (totalAnggota > 0) daftarStat.push({ nilai: String(totalAnggota), label: "Anggota Aktif", aksen: false });
    if (jumlahDivisi > 0) daftarStat.push({ nilai: String(jumlahDivisi), label: "Divisi Aktif", aksen: true });
    if (totalProgram > 0) daftarStat.push({ nilai: String(totalProgram), label: "Program Kerja", aksen: false });

    if (daftarStat.length === 0) {
      el.innerHTML = "";
      el.hidden = true;
      return;
    }

    el.innerHTML = daftarStat.map((s) => `
      <div class="home-stat-item">
        <span class="home-stat-item__val${s.aksen ? " home-stat-item__val--accent" : ""}">${s.nilai}</span>
        <span class="home-stat-item__lbl">${s.label}</span>
      </div>
    `).join("");
    el.hidden = false;
  } catch (err) {
    console.warn("Gagal memuat statistik beranda dari database:", err);
  }
}

// ================= HALAMAN TENTANG: Sejarah & Tujuan =================
async function muatSejarahTujuan(sejarahElId, tujuanElId) {
  const elSejarah = document.getElementById(sejarahElId);
  const elTujuan = document.getElementById(tujuanElId);
  if (!elSejarah && !elTujuan) return;

  const { data, error } = await ambilPengaturan();
  if (error || !data) {
    [elSejarah, elTujuan].forEach(e => { const b = e && e.closest("section"); if (b) b.hidden = true; });
    return;
  }

  if (elSejarah) {
    if (data.sejarah) {
      const paragraf = data.sejarah.split(/\n+/).filter(Boolean).map(p => `<p>${escapeHtml(p)}</p>`).join("");
      elSejarah.innerHTML = paragraf;
    } else {
      elSejarah.innerHTML = "";
      const bagian = elSejarah.closest("section");
      if (bagian) bagian.hidden = true;
    }
  }

  if (elTujuan) {
    if (data.tujuan) {
      const poin = data.tujuan.split(/\n+/).filter(Boolean).map(t => `<li>${escapeHtml(t)}</li>`).join("");
      elTujuan.innerHTML = `<ul>${poin}</ul>`;
      const bagian = elTujuan.closest("section");
      if (bagian) bagian.hidden = false;
    } else {
      elTujuan.innerHTML = "";
    }
  }
}

// ================= HALAMAN TENTANG: Visi & Misi =================
async function muatVisiMisi(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  const bagian = el.closest("section");
  const { data, error } = await ambilPengaturan();
  if (error || !data || (!data.visi && !data.misi)) {
    el.innerHTML = "";
    if (bagian) bagian.hidden = true;
    return;
  }
  const butirMisi = String(data.misi || "").split(/\n+/).map(t => t.trim()).filter(Boolean);
  const misiHtml = butirMisi.length > 1
    ? `<ol class="misi-list">${butirMisi.map(t => `<li><span>${escapeHtml(t.replace(/^\s*(\d+[.)]|[-•*])\s*/, ""))}</span></li>`).join("")}</ol>`
    : `<p class="prose-himp" style="margin:0">${escapeHtml(butirMisi[0] || "Belum diisi.")}</p>`;
  el.innerHTML = `
    <div class="visimisi">
      <div>
        <h2>Visi</h2>
        <p class="visimisi__visi">${escapeHtml(data.visi || "Belum diisi.")}</p>
      </div>
      <div>
        <h2>Misi</h2>
        ${misiHtml}
      </div>
    </div>
  `;
  if (bagian) bagian.hidden = false;
}

// ================= HALAMAN TENTANG: FAQ =================
// Kolom faq.halaman ada setelah SQL tahap 18. Sebelum itu, semua FAQ dianggap milik halaman Tentang.
async function ambilFaqUntukHalaman(halaman) {
  const urut = (q) => q.order("urutan", { ascending: true, nullsFirst: false });
  const res = await urut(supabaseClient.from("faq").select("*").in("halaman", [halaman, "semua"]));
  if (res.error) {
    // Kolom belum ada: Tentang memakai semua FAQ, halaman lain tidak punya FAQ database.
    if (halaman !== "tentang") return { data: [], error: null };
    return await urut(supabaseClient.from("faq").select("*"));
  }
  return res;
}

async function muatFaqHalaman(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  const { data, error } = await ambilFaqUntukHalaman("tentang");
  const bagianFaq = el.closest("section");
  if (error || !data || data.length === 0) {
    el.innerHTML = "";
    if (bagianFaq) bagianFaq.hidden = true;
    return;
  }
  if (bagianFaq) bagianFaq.hidden = false;
  el.innerHTML = data.map((f, i) => `
    <details class="faq-item"${i === 0 ? " open" : ""}>
      <summary>${escapeHtml(f.pertanyaan)}</summary>
      <div class="faq-jawaban">${escapeHtml(f.jawaban).replace(/\n/g, "<br>")}</div>
    </details>
  `).join("");
}

// ================= HALAMAN KEGIATAN: FAQ + Layanan Inklusi =================
async function muatFaqKegiatan(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  let hasil;
  try { hasil = await ambilFaqUntukHalaman("kegiatan"); } catch (err) { return; }
  const { data, error } = hasil;
  if (error || !data || data.length === 0) return; // pertahankan isi bawaan di HTML
  el.innerHTML = data.map((f, i) => `
    <div class="bg-surface-container-lowest rounded-2xl shadow-sm border border-surface-container overflow-hidden">
      <button class="faq-btn w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-on-surface hover:text-primary-container transition-colors min-h-[48px]" type="button" aria-expanded="false" aria-controls="faq-kegiatan-${i}">
        <span>${escapeHtml(f.pertanyaan)}</span>
        <span class="material-symbols-outlined faq-icon transition-transform duration-200 text-secondary" aria-hidden="true">expand_more</span>
      </button>
      <div id="faq-kegiatan-${i}" class="faq-content hidden px-5 pb-5 text-xs sm:text-sm text-secondary leading-relaxed border-t border-surface-container pt-3">${escapeHtml(f.jawaban).replace(/\n/g, "<br>")}</div>
    </div>
  `).join("");
}

function nomorWaAman(nomor) {
  let d = String(nomor || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 9 && d.length <= 15 ? d : "";
}

async function muatLayananInklusi() {
  if (!document.getElementById("layanan-judul")) return;
  let data = null;
  try { ({ data } = await ambilPengaturan()); } catch (err) { return; }
  if (!data || !("layanan_judul" in data)) return; // SQL tahap 18 belum dijalankan: isi bawaan HTML dipakai

  if (data.layanan_judul) setTeksAman("layanan-judul", data.layanan_judul);
  if (data.layanan_deskripsi) {
    const descEl = document.getElementById("layanan-deskripsi");
    if (descEl) descEl.textContent = data.layanan_deskripsi;
  }
  if (data.layanan_kontak_label) setTeksAman("layanan-label", data.layanan_kontak_label.replace(/:?\s*$/, ":"));

  const daftar = String(data.layanan_fasilitas || "").split(/\n+/).map(t => t.trim()).filter(Boolean);
  const wadah = document.getElementById("layanan-fasilitas");
  if (wadah && daftar.length) {
    wadah.innerHTML = daftar.map(t => `
      <div class="flex items-center gap-3 text-secondary-fixed-dim text-xs sm:text-sm">
        <span class="material-symbols-outlined text-primary-fixed text-[20px] shrink-0" aria-hidden="true">check_circle</span>
        <span>${escapeHtml(t)}</span>
      </div>`).join("");
  }

  const wa = nomorWaAman(data.layanan_whatsapp);
  const aNomor = document.getElementById("layanan-nomor");
  const aWa = document.getElementById("layanan-wa");
  if (data.layanan_whatsapp !== null && data.layanan_whatsapp !== undefined) {
    if (!wa) {
      // Nomor dikosongkan di dashboard: sembunyikan narahubung dan tombol WhatsApp
      if (aNomor && aNomor.parentElement) aNomor.parentElement.hidden = true;
      if (aWa) aWa.style.display = "none";
    } else {
      if (aNomor) { aNomor.textContent = data.layanan_whatsapp.trim(); aNomor.href = "tel:+" + wa; }
      if (aWa) aWa.href = "https://wa.me/" + wa + "?text=" + encodeURIComponent("Halo HIMPALUBI, saya ingin menanyakan layanan akomodasi untuk kegiatan.");
    }
  }
}

// ================= BERANDA: Testimoni =================
// Label beranda yang bisa diubah dari Dashboard > Pengaturan (kolom baru dari SQL tahap 15).
// Jika kolomnya belum ada, teks bawaan di index.html dipakai apa adanya.
async function muatLabelBeranda() {
  const lencana = document.getElementById("akreditasi-badge");
  const lKep = document.getElementById("label-kepengurusan");
  if (!lencana && !lKep) return;
  const { data, error } = await ambilPengaturan();
  if (error || !data) return;
  if (lencana && typeof data.akreditasi_label === "string") {
    const label = data.akreditasi_label.trim();
    const periode = (data.akreditasi_periode || "").trim();
    lencana.hidden = label === "";
    const elLabel = document.getElementById("akreditasi-label");
    const elPeriode = document.getElementById("akreditasi-periode");
    if (elLabel) elLabel.textContent = label;
    if (elPeriode) { elPeriode.textContent = periode; elPeriode.hidden = periode === ""; }
  }
  if (lKep && typeof data.periode_kepengurusan === "string") {
    lKep.textContent = ("KEPENGURUSAN " + data.periode_kepengurusan.trim()).trim();
  }
}

async function muatTestimoniBeranda(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  const section = el.closest("section");
  const { data, error } = await supabaseClient.from("testimoni").select("*").order("urutan", { ascending: true, nullsFirst: false }).limit(6);
  if (error || !data || data.length === 0) {
    el.innerHTML = "";
    if (section) section.hidden = true;
    return;
  }
  el.innerHTML = data.map((t) => `
    <figure class="min-w-0 flex flex-col justify-between gap-5 p-6 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-xs">
      <blockquote class="text-body-md text-on-surface leading-relaxed">&ldquo;${escapeHtml(t.isi)}&rdquo;</blockquote>
      <figcaption class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-full overflow-hidden bg-primary-fixed text-on-primary-fixed flex items-center justify-center font-bold shrink-0">
          ${t.foto_url ? `<img src="${urlGambarAman(t.foto_url)}" alt="" class="w-full h-full object-cover" loading="lazy" onerror="this.remove()">` : escapeHtml(initial(t.nama))}
        </div>
        <div class="min-w-0">
          <div class="text-label-md font-semibold text-on-surface">${escapeHtml(t.nama)}</div>
          ${t.jabatan ? `<div class="text-label-sm text-secondary">${escapeHtml(t.jabatan)}</div>` : ""}
        </div>
      </figcaption>
    </figure>
  `).join("");
  if (section) section.hidden = false;
}

// ================= TICKER / WARTA: Pengumuman Berjalan =================
async function muatTickerBerjalan() {
  const bar = document.getElementById("ticker-bar");
  const track = document.getElementById("ticker-track");
  if (!bar || !track) return;

  let sudahDitutup = bar.dataset.dismissed === "1";
  try {
    if (sessionStorage.getItem("himpalubi_warta_ditutup") === "1") sudahDitutup = true;
  } catch (_) {}
  if (sudahDitutup) {
    bar.hidden = true;
    bar.dataset.dismissed = "1";
    document.body.classList.remove("has-warta");
    return;
  }

  const fallbackPotongan = [
    "Selamat datang di Portal Resmi HIMPALUBI UNIPAR Jember",
    "Informasi kegiatan dan pendaftaran anggota tersedia di website ini",
    "Mari wujudkan lingkungan kampus yang ramah, inklusif, dan berdaya bersama"
  ];

  const tampilkanJikaAktif = () => {
    if (bar.dataset.dismissed === "1") return;
    bar.hidden = false;
    document.body.classList.add("has-warta");
  };

  try {
    const [pengaturanRes, beritaRes, kegiatanRes] = await Promise.all([
      ambilPengaturan(),
      supabaseClient.from("berita").select("judul").eq("kategori", "Berita").order("tanggal", { ascending: false }).limit(3),
      supabaseClient.from("berita").select("judul").eq("kategori", "Kegiatan").order("tanggal", { ascending: false }).limit(3),
    ]);

    const potongan = [];
    if (pengaturanRes?.data?.teks_berjalan) potongan.push(pengaturanRes.data.teks_berjalan);
    (beritaRes?.data || []).forEach(b => potongan.push(`Berita: ${b.judul}`));
    (kegiatanRes?.data || []).forEach(k => potongan.push(`Kegiatan: ${k.judul}`));

    const listTeks = potongan.length ? potongan : fallbackPotongan;
    const blok = listTeks.map(t => `<span class="px-3">${escapeHtml(t)}</span>`).join('<span class="pemisah text-primary-container font-bold shrink-0">&bull;</span>');
    track.innerHTML = `${blok} <span class="pemisah text-primary-container font-bold shrink-0">&bull;</span> ${blok}`;
    tampilkanJikaAktif();
  } catch (e) {
    const blok = fallbackPotongan.map(t => `<span class="px-3">${escapeHtml(t)}</span>`).join('<span class="pemisah text-primary-container font-bold shrink-0">&bull;</span>');
    track.innerHTML = `${blok} <span class="pemisah text-primary-container font-bold shrink-0">&bull;</span> ${blok}`;
    tampilkanJikaAktif();
  }
}

// ================= FORM ASPIRASI (index.html): tersimpan ke tabel `aspirasi` =================
function pasangFormAspirasi(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  const pesanEl = document.getElementById("pesan-aspirasi");
  const tampil = (jenis, teks) => {
    if (!pesanEl) return;
    pesanEl.className = "form-message " + jenis;
    pesanEl.textContent = teks;
    pesanEl.setAttribute("role", jenis === "error" ? "alert" : "status");
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;

    // Honeypot anti-bot
    const hp = document.getElementById("aspirasi-situs");
    if (hp && hp.value.trim() !== "") { tampil("success", "Terima kasih! Pesan Anda sudah kami terima."); form.reset(); return; }

    const tombol = form.querySelector("button[type=submit]");
    const labelAsli = tombol.innerHTML;
    tombol.disabled = true;
    tombol.textContent = "Mengirim...";

    const { error } = await supabaseClient.from("aspirasi").insert({
      nama: document.getElementById("aspirasi-nama").value.trim(),
      email: document.getElementById("aspirasi-email").value.trim(),
      kategori: document.getElementById("aspirasi-kategori").value,
      pesan: document.getElementById("aspirasi-pesan").value.trim(),
    });

    tombol.disabled = false;
    tombol.innerHTML = labelAsli;

    if (error) {
      console.error(error);
      tampil("error", "Pesan belum terkirim. Coba lagi sebentar lagi, atau hubungi kami lewat surel di samping.");
      return;
    }
    tampil("success", "Terima kasih! Pesan aspirasi Anda sudah tersimpan dan akan ditindaklanjuti pengurus.");
    form.reset();
  });
}

// ================= FORM PENDAFTARAN (pendaftaran.html) =================
// Menampilkan pesan hasil formulir di layar (gulir + fokus + role yang tepat untuk pembaca layar).
function umumkanPesan(el) {
  if (!el) return;
  el.setAttribute("role", el.classList.contains("error") ? "alert" : "status");
  el.setAttribute("tabindex", "-1");
  const kurangiGerak = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: kurangiGerak ? "auto" : "smooth", block: "center" });
  el.focus({ preventScroll: true });
}

let _statusPendaftaranTerbuka = false;
let _cfgPendaftaranAktif = {
  fotoWajib: true,
  fotoMaksMb: 2,
  fotoKetentuan: "",
  oprecAktif: false,
};
let _blobUrlFotoPendaftar = "";

function aturStatusTautanOprec(aktif) {
  const tampil = aktif === true;
  if (typeof window !== "undefined") window._oprecPengurusAktif = tampil;
  ["nav-oprec-pengurus", "mobile-nav-oprec-pengurus"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = !tampil;
    el.classList.toggle("hidden", !tampil);
  });
}

async function sinkronTautanOprec() {
  if (typeof window !== "undefined" && typeof window._oprecPengurusAktif === "boolean") {
    aturStatusTautanOprec(window._oprecPengurusAktif);
    return;
  }
  aturStatusTautanOprec(false);
  try {
    const res = await ambilPengaturan(false);
    const data = res && !res.error ? res.data : null;
    const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
    const aktif = Helpers && typeof Helpers.parseStatusDibuka === "function"
      ? Helpers.parseStatusDibuka(data && data.oprec_aktif, false)
      : data?.oprec_aktif === true;
    aturStatusTautanOprec(aktif);
  } catch (_) {
    aturStatusTautanOprec(false);
  }
}

let _statusRekrutmenPromise = null;
function ambilStatusRekrutmen(paksaSegar = false) {
  if (paksaSegar || !_statusRekrutmenPromise) {
    if (typeof supabaseClient === "undefined" || !supabaseClient) {
      return Promise.resolve([]);
    }
    _statusRekrutmenPromise = (async () => {
      try {
        let res = await supabaseClient
          .from("pengaturan_rekrutmen_dinamis")
          .select("kunci, aktif, pengumuman_terbit");
        if (res && res.error && /PGRST204|42703|column/i.test(`${res.error.code || ""} ${res.error.message || ""}`)) {
          res = await supabaseClient
            .from("pengaturan_rekrutmen_dinamis")
            .select("kunci, aktif");
        }
        if (res && !res.error && Array.isArray(res.data)) {
          return res.data;
        }
        _statusRekrutmenPromise = null;
        return [];
      } catch (_) {
        _statusRekrutmenPromise = null;
        return [];
      }
    })();
  }
  return _statusRekrutmenPromise;
}

function setTampilMenu(el, tampil) {
  if (!el) return;
  el.hidden = !tampil;
  el.classList.toggle("hidden", !tampil);
}

function hitungMenuPendaftaranFallback(status) {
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

function aturMenuPendaftaran(status) {
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  const menu = Helpers && typeof Helpers.tentukanMenuPendaftaran === "function"
    ? Helpers.tentukanMenuPendaftaran(status)
    : hitungMenuPendaftaranFallback(status);

  if (typeof window !== "undefined") window._statusMenuPendaftaran = status;

  // Desktop navbar: tautan langsung vs dropdown dinamis
  setTampilMenu(document.getElementById("nav-link-pendaftaran-langsung"), !menu.pakaiDropdown);
  const dropdownEl = document.getElementById("nav-dropdown-pendaftaran");
  setTampilMenu(dropdownEl, menu.pakaiDropdown);
  setTampilMenu(document.getElementById("nav-daftar-item-oprec"), menu.tampilOprec);
  setTampilMenu(document.getElementById("nav-daftar-item-panitia"), menu.tampilPanitia);
  if (!menu.pakaiDropdown && dropdownEl) {
    dropdownEl.querySelector(".dropdown-menu-wrapper")?.classList.add("hidden");
    dropdownEl.querySelector(".dropdown-toggle")?.setAttribute("aria-expanded", "false");
  }

  // Mobile drawer: tautan langsung vs grup akordion dinamis
  setTampilMenu(document.getElementById("mobile-link-pendaftaran-langsung"), !menu.pakaiDropdown);
  const mobileGroup = document.getElementById("mobile-group-pendaftaran");
  setTampilMenu(mobileGroup, menu.pakaiDropdown);
  setTampilMenu(document.getElementById("mobile-daftar-item-oprec"), menu.tampilOprec);
  setTampilMenu(document.getElementById("mobile-daftar-item-panitia"), menu.tampilPanitia);
  if (!menu.pakaiDropdown && mobileGroup) {
    mobileGroup.classList.remove("is-open");
    mobileGroup.querySelector("[data-mobile-accordion]")?.setAttribute("aria-expanded", "false");
    const sub = document.getElementById("mobile-sub-pendaftaran");
    if (sub) sub.hidden = true;
  }

  // Sub-navigasi pada halaman OPREC / Kepanitiaan / Pengumuman (tidak menyentuh pendaftaran.html)
  document.querySelectorAll(".rekrutmen-switch").forEach((switchEl) => {
    let visibleCount = 0;
    switchEl.querySelectorAll("a.rekrutmen-switch__link").forEach((link) => {
      const href = String(link.getAttribute("href") || "");
      const isCurrent = link.getAttribute("aria-current") === "page" || link.classList.contains("is-active");
      let tampil = true;
      if (!isCurrent) {
        if (/oprec-pengurus\.html/i.test(href)) tampil = menu.tampilOprec;
        else if (/pendaftaran-kepanitiaan\.html/i.test(href)) tampil = menu.tampilPanitia;
        else if (/pengumuman-oprec\.html/i.test(href)) tampil = menu.tampilPengumuman;
      }
      setTampilMenu(link, tampil);
      if (tampil) visibleCount += 1;
    });
    if (visibleCount > 0) switchEl.setAttribute("data-visible-count", String(visibleCount));
  });

  // Catatan lintas halaman ke OPREC Pengurus pada halaman Kepanitiaan
  document.querySelectorAll(".rekrutmen-note").forEach((note) => {
    if (note.querySelector('a[href="oprec-pengurus.html"]')) {
      setTampilMenu(note, menu.tampilOprec);
    }
  });
}

async function sinkronMenuPendaftaran(paksaSegar = false) {
  const defaultStatus = {
    oprecAktif: false,
    panitiaAktif: false,
    pengumumanOprecTerbit: false,
    pengumumanPanitiaTerbit: false,
  };
  if (!paksaSegar && typeof window !== "undefined" && window._statusMenuPendaftaran) {
    aturMenuPendaftaran(window._statusMenuPendaftaran);
    return;
  }
  aturMenuPendaftaran(defaultStatus);
  try {
    const rows = await ambilStatusRekrutmen(paksaSegar);
    const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
    let status = defaultStatus;
    if (Helpers && typeof Helpers.hitungStatusRekrutmenDariBaris === "function") {
      status = Helpers.hitungStatusRekrutmenDariBaris(rows);
    } else if (Array.isArray(rows)) {
      status = { ...defaultStatus };
      rows.forEach((row) => {
        const kunci = String(row?.kunci || "").trim().toLowerCase();
        if (kunci === "oprec") {
          status.oprecAktif = row.aktif === true;
          status.pengumumanOprecTerbit = row.pengumuman_terbit === true;
        } else if (kunci === "kepanitiaan") {
          status.panitiaAktif = row.aktif === true;
          status.pengumumanPanitiaTerbit = row.pengumuman_terbit === true;
        }
      });
    }
    aturMenuPendaftaran(status);
  } catch (_) {
    aturMenuPendaftaran(defaultStatus);
  }
}


function terapkanVisibilitasPendaftaran(tampil, kelasTampil = "") {
  return (el) => {
    if (!el) return;
    el.hidden = !tampil;
    el.classList.toggle("hidden", !tampil);
    if (kelasTampil) el.classList.toggle(kelasTampil, tampil);
  };
}

function aktifkanTabJalurPendaftaran(jalur, oprecAktif) {
  const switchEl = document.getElementById("pendaftaran-jalur-switch");
  const panelAnggota = document.getElementById("panel-jalur-anggota");
  const panelOprec = document.getElementById("panel-jalur-oprec");
  const btnAnggota = document.getElementById("tab-btn-jalur-anggota");
  const btnOprec = document.getElementById("tab-btn-jalur-oprec");

  const aktifOprec = oprecAktif === true && jalur === "oprec";
  terapkanVisibilitasPendaftaran(oprecAktif === true)(switchEl);
  terapkanVisibilitasPendaftaran(!aktifOprec)(panelAnggota);
  terapkanVisibilitasPendaftaran(aktifOprec)(panelOprec);

  if (btnAnggota) {
    btnAnggota.classList.toggle("is-active", !aktifOprec);
    btnAnggota.setAttribute("aria-selected", !aktifOprec ? "true" : "false");
    btnAnggota.tabIndex = !aktifOprec ? 0 : -1;
  }
  if (btnOprec) {
    btnOprec.classList.toggle("is-active", aktifOprec);
    btnOprec.setAttribute("aria-selected", aktifOprec ? "true" : "false");
    btnOprec.tabIndex = aktifOprec ? 0 : -1;
  }
}

function pasangSwitcherJalurPendaftaran(oprecAktif) {
  const switchEl = document.getElementById("pendaftaran-jalur-switch");
  if (!switchEl) return;
  const tombol = Array.from(switchEl.querySelectorAll(".pendaftaran-jalur-btn[data-jalur]"));
  if (!switchEl.dataset.terpasang) {
    switchEl.dataset.terpasang = "1";
    tombol.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        aktifkanTabJalurPendaftaran(btn.dataset.jalur, _cfgPendaftaranAktif.oprecAktif);
      });
      btn.addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        let nextIdx = idx;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % tombol.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tombol.length) % tombol.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = tombol.length - 1;
        tombol[nextIdx].focus();
        aktifkanTabJalurPendaftaran(tombol[nextIdx].dataset.jalur, _cfgPendaftaranAktif.oprecAktif);
      });
    });
  }

  let queryJalur = "";
  try {
    const params = new URLSearchParams(window.location.search);
    queryJalur = params.get("jalur") || params.get("tab") || "";
  } catch (_) {}

  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  const jalurAwal = Helpers && typeof Helpers.tentukanJalurPendaftaran === "function"
    ? Helpers.tentukanJalurPendaftaran(oprecAktif === true, queryJalur)
    : "anggota";
  aktifkanTabJalurPendaftaran(jalurAwal, oprecAktif === true);
}

function terapkanPengaturanFotoPendaftaran(cfg) {
  const fotoWajib = cfg.fotoWajib !== false;
  const fotoMaksMb = Number.isFinite(Number(cfg.fotoMaksMb)) ? Math.min(5, Math.max(1, Number(cfg.fotoMaksMb))) : 2;
  const inputFoto = document.getElementById("foto_pendaftar");
  const tandaWajib = document.getElementById("foto-wajib-tanda");
  const srWajib = document.getElementById("foto-wajib-sr");
  const badge = document.getElementById("foto-status-badge");
  const listEl = document.getElementById("pendaftaran-foto-ketentuan-list");
  const batasEl = document.getElementById("pendaftaran-foto-batas-info");

  if (inputFoto) inputFoto.required = fotoWajib;
  if (tandaWajib) tandaWajib.hidden = !fotoWajib;
  if (srWajib) srWajib.textContent = fotoWajib ? " (wajib diunggah)" : " (opsional)";
  if (badge) {
    badge.textContent = fotoWajib ? "Wajib" : "Opsional";
    badge.classList.toggle("pendaftaran-foto-badge--opsional", !fotoWajib);
  }
  if (batasEl) {
    batasEl.textContent = `Format JPG, PNG, atau WebP. Ukuran maksimal ${fotoMaksMb} MB.`;
  }
  if (listEl) {
    const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
    const baris = Helpers && typeof Helpers.pecahDaftarKetentuanFoto === "function"
      ? Helpers.pecahDaftarKetentuanFoto(cfg.fotoKetentuan)
      : [
          "Pas foto terbaru dengan wajah terlihat jelas dan menghadap kamera.",
          "Berpakaian rapi, sopan, dan berlatar belakang polos sesuai arahan panitia.",
          "Gunakan file foto berformat JPG, PNG, atau WebP.",
        ];
    listEl.textContent = "";
    baris.forEach((teks) => {
      const li = document.createElement("li");
      li.textContent = teks;
      listEl.appendChild(li);
    });
  }
}

async function bacaMagicBytesFile(file) {
  const slice = file.slice(0, 12);
  if (typeof slice.arrayBuffer === "function") {
    return new Uint8Array(await slice.arrayBuffer());
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca file foto."));
    reader.readAsArrayBuffer(slice);
  });
}

async function validasiFileFotoPendaftarPenuh(file, maksMb) {
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  if (Helpers && typeof Helpers.validasiMetadataFotoPendaftar === "function") {
    const res = Helpers.validasiMetadataFotoPendaftar(file, maksMb);
    if (!res.valid) return res;
  } else if (!file || file.size <= 0) {
    return { valid: false, alasan: "Pilih file pas foto terlebih dahulu." };
  }
  try {
    const bytes = await bacaMagicBytesFile(file);
    if (Helpers && typeof Helpers.apakahMagicBytesFotoValid === "function" && !Helpers.apakahMagicBytesFotoValid(bytes)) {
      return { valid: false, alasan: "Isi file tidak dikenali sebagai gambar JPG, PNG, atau WebP yang valid." };
    }
  } catch (_) {
    return { valid: false, alasan: "File foto tidak dapat dibaca. Coba pilih file lain." };
  }
  return { valid: true, alasan: "" };
}

function kompresFotoPendaftar(file, maxDimensi = 1200, kualitas = 0.85) {
  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (!width || !height) {
          URL.revokeObjectURL(objUrl);
          reject(new Error("Dimensi foto tidak valid."));
          return;
        }
        if (width > maxDimensi || height > maxDimensi) {
          if (width > height) {
            height = Math.max(1, Math.round(height * (maxDimensi / width)));
            width = maxDimensi;
          } else {
            width = Math.max(1, Math.round(width * (maxDimensi / height)));
            height = maxDimensi;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objUrl);
            if (!blob) {
              reject(new Error("Gagal memproses file foto."));
              return;
            }
            resolve(blob);
          },
          "image/jpeg",
          kualitas
        );
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error("File gambar rusak atau tidak dapat dibaca."));
    };
    img.src = objUrl;
  });
}

function formatUkuranFileFoto(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function tampilkanErrorFotoPendaftar(pesan) {
  const el = document.getElementById("pesan-foto-pendaftar");
  if (!el) return;
  if (pesan) {
    el.textContent = pesan;
    terapkanVisibilitasPendaftaran(true)(el);
  } else {
    el.textContent = "";
    terapkanVisibilitasPendaftaran(false)(el);
  }
}

function bersihkanPratinjauFotoPendaftar(hapusError = true) {
  const inputFoto = document.getElementById("foto_pendaftar");
  const imgPreview = document.getElementById("preview-foto-pendaftar");
  const placeholder = document.getElementById("placeholder-foto-pendaftar");
  const namaEl = document.getElementById("nama-foto-pendaftar");
  const btnHapus = document.getElementById("btn-hapus-foto-pendaftar");
  const labelPilih = document.getElementById("label-btn-pilih-foto");

  if (_blobUrlFotoPendaftar) {
    try { URL.revokeObjectURL(_blobUrlFotoPendaftar); } catch (_) {}
    _blobUrlFotoPendaftar = "";
  }
  if (inputFoto) {
    inputFoto.value = "";
    inputFoto.setCustomValidity("");
  }
  if (imgPreview) {
    imgPreview.removeAttribute("src");
    terapkanVisibilitasPendaftaran(false)(imgPreview);
  }
  terapkanVisibilitasPendaftaran(true)(placeholder);
  if (namaEl) namaEl.textContent = "Belum ada foto yang dipilih.";
  terapkanVisibilitasPendaftaran(false)(btnHapus);
  if (labelPilih) labelPilih.textContent = "Pilih Pas Foto";
  if (hapusError) tampilkanErrorFotoPendaftar("");
}

function terapkanTampilanPenutupanPendaftaran(form, cfg) {
  const tutupNotice = document.getElementById("pendaftaran-tutup-notice");
  const tutupIsi = document.getElementById("pendaftaran-tutup-isi");
  const infoBox = document.getElementById("pendaftaran-info-box");
  const infoIsi = document.getElementById("pendaftaran-info-isi");
  const pesanEl = document.getElementById("pesan-pendaftaran");
  const fieldset = document.getElementById("fieldset-pendaftaran");

  _statusPendaftaranTerbuka = false;
  if (tutupIsi) {
    const teksTutup = (cfg && cfg.pesanTutup) || "Pendaftaran anggota baru periode ini sedang ditutup sementara. Pantau pengumuman pembukaan berikutnya melalui halaman Berita atau media sosial resmi HIMPALUBI.";
    tutupIsi.innerHTML = teksTutup.split(/\n+/).filter(Boolean).map(p => `<p>${escapeHtml(p)}</p>`).join("");
  }
  terapkanVisibilitasPendaftaran(true)(tutupNotice);
  if (infoIsi) infoIsi.innerHTML = "";
  terapkanVisibilitasPendaftaran(false)(infoBox);
  if (fieldset) fieldset.disabled = true;
  if (form) {
    form.hidden = true;
    form.classList.add("hidden");
    form.classList.remove("flex");
  }
  if (pesanEl) {
    pesanEl.hidden = true;
    pesanEl.classList.add("hidden");
  }
}

async function muatPengaturanPendaftaran(paksaSegar = false) {
  const form = document.getElementById("form-pendaftaran");
  if (!form) return;

  const loadingEl = document.getElementById("pendaftaran-loading");
  const errorBox = document.getElementById("pendaftaran-error-box");
  const tutupNotice = document.getElementById("pendaftaran-tutup-notice");
  const infoBox = document.getElementById("pendaftaran-info-box");
  const infoIsi = document.getElementById("pendaftaran-info-isi");
  const fieldset = document.getElementById("fieldset-pendaftaran");
  const btnCobaLagi = document.getElementById("btn-coba-lagi-pendaftaran");

  if (btnCobaLagi && !btnCobaLagi.dataset.terpasang) {
    btnCobaLagi.dataset.terpasang = "1";
    btnCobaLagi.addEventListener("click", () => muatPengaturanPendaftaran(true));
  }

  _statusPendaftaranTerbuka = false;
  aktifkanTabJalurPendaftaran("anggota", false);
  if (fieldset) fieldset.disabled = true;
  form.hidden = true;
  form.classList.add("hidden");
  form.classList.remove("flex");
  terapkanVisibilitasPendaftaran(false)(tutupNotice);
  terapkanVisibilitasPendaftaran(false)(infoBox);
  terapkanVisibilitasPendaftaran(false)(errorBox);
  terapkanVisibilitasPendaftaran(true)(loadingEl);

  let data = null;
  let fetchError = false;
  try {
    const res = await ambilPengaturan(paksaSegar);
    data = res ? res.data : null;
    if (res && res.error) fetchError = true;
  } catch (_) {
    fetchError = true;
  }

  terapkanVisibilitasPendaftaran(false)(loadingEl);

  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  let state;
  if (Helpers && typeof Helpers.tentukanTampilanPendaftaran === "function") {
    state = Helpers.tentukanTampilanPendaftaran(data || {}, fetchError);
  } else {
    const raw = data && data.pendaftaran_dibuka;
    let dibuka = true;
    if (typeof raw === "boolean") dibuka = raw;
    else if (typeof raw === "number") dibuka = raw !== 0;
    else if (typeof raw === "string" && ["false", "0", "tutup", "ditutup", "closed", "no", "tidak"].includes(raw.trim().toLowerCase())) dibuka = false;
    const cfgFallback = {
      dibuka,
      judul: String(data?.pendaftaran_judul || "").trim() || "Pendaftaran Anggota Baru HIMPALUBI",
      deskripsi: String(data?.pendaftaran_deskripsi || "").trim() || "Isi formulir pendaftaran di bawah ini untuk bergabung menjadi anggota aktif Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.",
      info: String(data?.pendaftaran_info || "").trim(),
      pesanTutup: String(data?.pendaftaran_pesan_tutup || "").trim() || "Pendaftaran anggota baru periode ini sedang ditutup sementara. Pantau pengumuman pembukaan berikutnya melalui halaman Berita atau media sosial resmi HIMPALUBI.",
      catatan: String(data?.pendaftaran_catatan || "").trim() || "Pastikan seluruh data yang diisi telah sesuai dan dapat dihubungi melalui WhatsApp.",
      tombol: String(data?.pendaftaran_tombol || "").trim() || "Kirim Pendaftaran",
      pesanSukses: String(data?.pendaftaran_pesan_sukses || "").trim() || "Pendaftaran berhasil dikirim. Tim pengurus akan menghubungi kamu.",
      fotoWajib: data?.pendaftaran_foto_wajib !== false,
      fotoMaksMb: 2,
      fotoKetentuan: String(data?.pendaftaran_foto_ketentuan || "").trim(),
      oprecAktif: data?.oprec_aktif === true,
    };
    state = fetchError
      ? { mode: "error", tampilForm: false, tampilTutup: false, tampilInfo: false, cfg: cfgFallback }
      : (!cfgFallback.dibuka
          ? { mode: "tutup", tampilForm: false, tampilTutup: true, tampilInfo: false, cfg: cfgFallback }
          : { mode: "buka", tampilForm: true, tampilTutup: false, tampilInfo: Boolean(cfgFallback.info), cfg: cfgFallback });
  }

  if (state.mode === "error") {
    _statusPendaftaranTerbuka = false;
    _cfgPendaftaranAktif = { fotoWajib: true, fotoMaksMb: 2, fotoKetentuan: "", oprecAktif: false };
    aturStatusTautanOprec(false);
    aktifkanTabJalurPendaftaran("anggota", false);
    terapkanVisibilitasPendaftaran(true)(errorBox);
    return state;
  }

  const cfg = state.cfg;
  _cfgPendaftaranAktif = {
    fotoWajib: cfg.fotoWajib !== false,
    fotoMaksMb: cfg.fotoMaksMb || 2,
    fotoKetentuan: cfg.fotoKetentuan || "",
    oprecAktif: cfg.oprecAktif === true,
  };
  aturStatusTautanOprec(_cfgPendaftaranAktif.oprecAktif);
  pasangSwitcherJalurPendaftaran(_cfgPendaftaranAktif.oprecAktif);
  terapkanPengaturanFotoPendaftaran(_cfgPendaftaranAktif);

  const judulEl = document.getElementById("pendaftaran-hero-judul");
  if (judulEl && cfg.judul) judulEl.textContent = cfg.judul;

  const deskEl = document.getElementById("pendaftaran-hero-lead");
  if (deskEl) {
    if (!state.tampilForm && (!data?.pendaftaran_deskripsi || !String(data.pendaftaran_deskripsi).trim())) {
      deskEl.textContent = "Pendaftaran anggota baru Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember saat ini sedang ditutup.";
    } else if (cfg.deskripsi) {
      deskEl.textContent = cfg.deskripsi;
    }
  }

  const catatanEl = document.getElementById("pendaftaran-catatan-form");
  if (catatanEl && cfg.catatan) catatanEl.textContent = cfg.catatan;

  const labelBtnEl = document.getElementById("btn-submit-pendaftaran-label");
  if (labelBtnEl && cfg.tombol) labelBtnEl.textContent = cfg.tombol;

  window._pesanSuksesPendaftaran = cfg.pesanSukses;

  if (!state.tampilForm) {
    terapkanTampilanPenutupanPendaftaran(form, cfg);
    return state;
  }

  _statusPendaftaranTerbuka = true;
  terapkanVisibilitasPendaftaran(false)(tutupNotice);
  if (infoBox && infoIsi) {
    if (state.tampilInfo && cfg.info) {
      infoIsi.innerHTML = cfg.info.split(/\n+/).filter(Boolean).map(p => `<p>${escapeHtml(p)}</p>`).join("");
      terapkanVisibilitasPendaftaran(true)(infoBox);
    } else {
      infoIsi.innerHTML = "";
      terapkanVisibilitasPendaftaran(false)(infoBox);
    }
  }
  if (fieldset) fieldset.disabled = false;
  form.hidden = false;
  form.classList.remove("hidden");
  form.classList.add("flex");
  return state;
}

function pasangFormPendaftaran(formId) {
  const form = document.getElementById(formId);
  if (!form) return;

  // Pesan validasi Bahasa Indonesia untuk field NIM & No. WhatsApp
  const nimEl = form.querySelector("#nim");
  if (nimEl) {
    nimEl.addEventListener("input", () => nimEl.setCustomValidity(""));
    nimEl.addEventListener("invalid", () => {
      nimEl.setCustomValidity(
        nimEl.validity.patternMismatch || nimEl.validity.valueMissing
          ? "NIM boleh berisi huruf dan angka, 6-20 karakter."
          : ""
      );
    });
  }
  const waEl = form.querySelector("#no_wa");
  if (waEl) {
    waEl.addEventListener("input", () => waEl.setCustomValidity(""));
    waEl.addEventListener("invalid", () => {
      waEl.setCustomValidity(
        waEl.validity.patternMismatch || waEl.validity.valueMissing
          ? "Format nomor tidak valid. Contoh yang benar: 08123456789"
          : ""
      );
    });
  }

  const inputFoto = form.querySelector("#foto_pendaftar");
  const btnPilihFoto = document.getElementById("btn-pilih-foto-pendaftar");
  const btnHapusFoto = document.getElementById("btn-hapus-foto-pendaftar");
  const imgPreview = document.getElementById("preview-foto-pendaftar");
  const placeholderFoto = document.getElementById("placeholder-foto-pendaftar");
  const namaFotoEl = document.getElementById("nama-foto-pendaftar");
  const labelPilihFoto = document.getElementById("label-btn-pilih-foto");

  if (btnPilihFoto && inputFoto) {
    btnPilihFoto.addEventListener("click", () => {
      if (!inputFoto.disabled) inputFoto.click();
    });
  }
  if (btnHapusFoto) {
    btnHapusFoto.addEventListener("click", () => {
      bersihkanPratinjauFotoPendaftar(true);
      btnPilihFoto?.focus();
    });
  }
  if (inputFoto) {
    inputFoto.addEventListener("invalid", (ev) => {
      ev.preventDefault();
      tampilkanErrorFotoPendaftar("Unggah pas foto terlebih dahulu sesuai ketentuan panitia.");
      btnPilihFoto?.focus();
    });
    inputFoto.addEventListener("change", async () => {
      tampilkanErrorFotoPendaftar("");
      inputFoto.setCustomValidity("");
      const file = inputFoto.files && inputFoto.files[0];
      if (!file) {
        bersihkanPratinjauFotoPendaftar(true);
        return;
      }
      const cek = await validasiFileFotoPendaftarPenuh(file, _cfgPendaftaranAktif.fotoMaksMb);
      if (!cek.valid) {
        bersihkanPratinjauFotoPendaftar(false);
        tampilkanErrorFotoPendaftar(cek.alasan);
        return;
      }
      if (_blobUrlFotoPendaftar) {
        try { URL.revokeObjectURL(_blobUrlFotoPendaftar); } catch (_) {}
      }
      const objUrl = URL.createObjectURL(file);
      _blobUrlFotoPendaftar = objUrl;
      if (imgPreview) {
        imgPreview.onerror = () => {
          bersihkanPratinjauFotoPendaftar(false);
          tampilkanErrorFotoPendaftar("File gambar rusak atau tidak dapat dibaca. Pilih foto lain.");
        };
        imgPreview.onload = () => {
          terapkanVisibilitasPendaftaran(false)(placeholderFoto);
          terapkanVisibilitasPendaftaran(true)(imgPreview);
        };
        imgPreview.src = objUrl;
      }
      if (namaFotoEl) {
        const ukuran = formatUkuranFileFoto(file.size);
        namaFotoEl.textContent = ukuran ? `${file.name} (${ukuran})` : file.name;
      }
      terapkanVisibilitasPendaftaran(true)(btnHapusFoto);
      if (labelPilihFoto) labelPilihFoto.textContent = "Ganti Pas Foto";
    });
  }
  form.addEventListener("reset", () => {
    setTimeout(() => bersihkanPratinjauFotoPendaftar(true), 0);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesanEl = document.getElementById("pesan-pendaftaran");

    if (!_statusPendaftaranTerbuka) {
      terapkanTampilanPenutupanPendaftaran(form);
      return;
    }

    // Verifikasi ulang status terbaru sebelum mengirim data ke database (fail-closed saat gagal)
    let cfgTerbaru = _cfgPendaftaranAktif;
    try {
      const cek = await ambilPengaturan(true);
      const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
      if (!cek || cek.error || !cek.data) {
        if (pesanEl) {
          pesanEl.hidden = false;
          pesanEl.classList.remove("hidden");
          pesanEl.className = "form-message error";
          pesanEl.textContent = "Gagal memastikan status pendaftaran. Periksa koneksi Anda lalu coba lagi.";
          umumkanPesan(pesanEl);
        }
        return;
      }
      if (Helpers && typeof Helpers.tentukanTampilanPendaftaran === "function") {
        const stTerbaru = Helpers.tentukanTampilanPendaftaran(cek.data, false);
        cfgTerbaru = {
          fotoWajib: stTerbaru.cfg.fotoWajib !== false,
          fotoMaksMb: stTerbaru.cfg.fotoMaksMb || 2,
          fotoKetentuan: stTerbaru.cfg.fotoKetentuan || "",
          oprecAktif: stTerbaru.cfg.oprecAktif === true,
        };
        _cfgPendaftaranAktif = cfgTerbaru;
        terapkanPengaturanFotoPendaftaran(cfgTerbaru);
        if (!stTerbaru.tampilForm) {
          terapkanTampilanPenutupanPendaftaran(form, stTerbaru.cfg);
          return;
        }
      }
    } catch (_) {
      if (pesanEl) {
        pesanEl.hidden = false;
        pesanEl.classList.remove("hidden");
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Gagal memastikan status pendaftaran. Periksa koneksi Anda lalu coba lagi.";
        umumkanPesan(pesanEl);
      }
      return;
    }

    if (pesanEl) {
      pesanEl.hidden = false;
      pesanEl.classList.remove("hidden");
    }

    // Validasi tambahan sebelum kirim (selain validasi HTML5 bawaan browser)
    const nim = form.nim.value.trim();
    const noWa = form.no_wa.value.trim();

    if (!/^[A-Za-z0-9]{6,20}$/.test(nim)) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "NIM boleh berisi huruf dan angka, 6-20 karakter.";
      umumkanPesan(pesanEl);
      form.nim.focus();
      return;
    }
    if (!/^(\+62|62|0)8[0-9]{8,12}$/.test(noWa)) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Format Nomor WhatsApp tidak valid. Contoh: 08123456789.";
      umumkanPesan(pesanEl);
      form.no_wa.focus();
      return;
    }

    const fileFoto = inputFoto && inputFoto.files && inputFoto.files[0] ? inputFoto.files[0] : null;
    if (cfgTerbaru.fotoWajib && !fileFoto) {
      tampilkanErrorFotoPendaftar("Unggah pas foto terlebih dahulu sesuai ketentuan panitia.");
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Pas foto wajib diunggah sebelum mengirim pendaftaran.";
      umumkanPesan(pesanEl);
      btnPilihFoto?.focus();
      return;
    }
    if (fileFoto) {
      const cekFoto = await validasiFileFotoPendaftarPenuh(fileFoto, cfgTerbaru.fotoMaksMb);
      if (!cekFoto.valid) {
        bersihkanPratinjauFotoPendaftar(false);
        tampilkanErrorFotoPendaftar(cekFoto.alasan);
        pesanEl.className = "form-message error";
        pesanEl.textContent = cekFoto.alasan;
        umumkanPesan(pesanEl);
        btnPilihFoto?.focus();
        return;
      }
    }

    // Persetujuan pengolahan data pribadi (wajib)
    if (form.setuju && !form.setuju.checked) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Centang persetujuan pengolahan data pribadi terlebih dahulu.";
      umumkanPesan(pesanEl);
      form.setuju.focus();
      return;
    }

    // Honeypot anti-bot: kolom tersembunyi yang tidak pernah terisi oleh manusia.
    if (form.hp_konfirmasi_situs && form.hp_konfirmasi_situs.value.trim() !== "") {
      pesanEl.className = "form-message success";
      pesanEl.textContent = window._pesanSuksesPendaftaran || "Pendaftaran berhasil dikirim.";
      umumkanPesan(pesanEl);
      form.reset();
      return;
    }

    const tombol = form.querySelector("button[type=submit]");
    const labelBtn = document.getElementById("btn-submit-pendaftaran-label");
    const teksAsliTombol = labelBtn ? labelBtn.textContent : (tombol ? tombol.textContent : "Kirim Pendaftaran");
    const pulihkanTombol = () => {
      if (tombol) tombol.disabled = false;
      if (labelBtn) labelBtn.textContent = teksAsliTombol;
      else if (tombol) tombol.textContent = teksAsliTombol;
    };
    if (tombol) tombol.disabled = true;

    let fotoPath = null;
    if (fileFoto) {
      if (labelBtn) labelBtn.textContent = "Mengunggah foto...";
      else if (tombol) tombol.textContent = "Mengunggah foto...";
      try {
        let blobJpeg = await kompresFotoPendaftar(fileFoto, 1200, 0.85);
        if (blobJpeg.size > 5 * 1024 * 1024) {
          blobJpeg = await kompresFotoPendaftar(fileFoto, 1000, 0.7);
        }
        if (blobJpeg.size > 5 * 1024 * 1024) {
          throw new Error("Ukuran hasil kompresi foto masih melebihi 5 MB. Gunakan foto beresolusi lebih kecil.");
        }
        const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
        const namaPath = Helpers && typeof Helpers.buatNamaFileFotoPendaftar === "function"
          ? Helpers.buatNamaFileFotoPendaftar()
          : `pendaftar/${Date.now()}-${Math.random().toString(36).slice(2, 12)}.jpg`;
        const { error: errUpload } = await supabaseClient.storage
          .from("foto_pendaftar")
          .upload(namaPath, blobJpeg, { contentType: "image/jpeg", upsert: false });
        if (errUpload) {
          const msg = String(errUpload.message || "");
          const bucketBelumAda = errUpload.statusCode === 404 || errUpload.statusCode === "404" || /bucket not found/i.test(msg);
          throw new Error(
            bucketBelumAda
              ? "Fitur unggah pas foto belum aktif di server. Hubungi pengurus untuk menjalankan migrasi SQL tahap 28."
              : "Gagal mengunggah pas foto. Periksa koneksi atau coba pilih file foto lain."
          );
        }
        fotoPath = namaPath;
      } catch (errFoto) {
        pulihkanTombol();
        const teksErr = errFoto && errFoto.message ? errFoto.message : "Gagal memproses pas foto.";
        tampilkanErrorFotoPendaftar(teksErr);
        pesanEl.className = "form-message error";
        pesanEl.textContent = teksErr;
        umumkanPesan(pesanEl);
        return;
      }
    }

    if (labelBtn) labelBtn.textContent = "Mengirim...";
    else if (tombol) tombol.textContent = "Mengirim...";

    const payload = {
      nama: form.nama.value.trim(),
      nim: form.nim.value.trim(),
      program_studi: form.program_studi.value.trim(),
      angkatan: form.angkatan.value.trim(),
      tempat_lahir: form.tempat_lahir.value.trim(),
      tanggal_lahir: form.tanggal_lahir.value,
      no_wa: form.no_wa.value.trim(),
      email: form.email.value.trim(),
      alasan: form.alasan.value.trim(),
      foto_path: fotoPath,
    };
    if (form.setuju) payload.setuju_pada = new Date().toISOString();

    let { error } = await supabaseClient.from("pendaftaran").insert(payload);
    // Cadangan: jika kolom setuju_pada belum dibuat di database (SQL tahap 19 belum dijalankan), kirim tanpa kolom itu.
    if (error && payload.setuju_pada && (error.code === "PGRST204" || /setuju_pada/.test(error.message || "")) && !/foto_path/.test(error.message || "")) {
      delete payload.setuju_pada;
      ({ error } = await supabaseClient.from("pendaftaran").insert(payload));
    }
    // Jika foto tidak diunggah dan kolom foto_path belum ada (SQL tahap 28 belum dijalankan), kirim tanpa foto_path.
    if (error && payload.foto_path === null && (error.code === "PGRST204" || error.code === "42703" || /foto_path/.test(error.message || ""))) {
      delete payload.foto_path;
      ({ error } = await supabaseClient.from("pendaftaran").insert(payload));
    }

    pulihkanTombol();

    if (error) {
      // Catatan keamanan: pengguna anon sengaja tidak diberi izin DELETE pada bucket foto_pendaftar
      // agar tidak dapat menghapus foto milik pendaftar lain bila pengiriman baris gagal.
      const kolomFotoBelumAda = (error.code === "PGRST204" || error.code === "42703") && /foto_path/.test(error.message || "");
      pesanEl.className = "form-message error";
      if (kolomFotoBelumAda) {
        pesanEl.textContent = "Kolom pas foto pendaftaran belum aktif di database. Hubungi pengurus untuk menjalankan migrasi SQL tahap 28.";
      } else if (error.code === "23505") {
        pesanEl.textContent = "Pendaftaran tidak dapat diproses. Jika kamu merasa sudah mendaftar atau data ini keliru, hubungi pengurus.";
      } else {
        pesanEl.textContent = "Pendaftaran gagal terkirim. Coba lagi sebentar lagi.";
      }
      umumkanPesan(pesanEl);
      console.error(error);
      return;
    }

    pesanEl.className = "form-message success";
    pesanEl.textContent = window._pesanSuksesPendaftaran || "Pendaftaran berhasil dikirim. Tim pengurus akan menghubungi kamu.";
    umumkanPesan(pesanEl);
    form.reset();
  });
}

// ================= PENGATURAN: diambil sekali, dipakai ulang =================
let _pengaturanPromise = null;
function ambilPengaturan(paksaSegar = false) {
  if (paksaSegar || !_pengaturanPromise) {
    _pengaturanPromise = Promise.resolve(
      supabaseClient.from("pengaturan").select("*").eq("id", 1).maybeSingle()
    ).then(
      (res) => {
        if (res && res.error) _pengaturanPromise = null;
        return res;
      },
      (err) => {
        _pengaturanPromise = null;
        throw err;
      }
    );
  }
  return _pengaturanPromise;
}

// ================= UTIL =================
function setTeksAman(id, teks) {
  const el = document.getElementById(id);
  if (el && teks) el.textContent = teks;
}
function formatTanggal(tgl) {
  if (!tgl) return "";
  const d = new Date(tgl);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}
function ringkas(teks, panjang = 200) {
  if (!teks) return "";
  const clean = bersihkanTebal(teks).replace(/\s+/g, " ").trim();
  if (clean.length <= panjang) return clean;
  const sub = clean.slice(0, panjang);
  const lastSpace = sub.lastIndexOf(" ");
  if (lastSpace > panjang * 0.6) {
    return sub.slice(0, lastSpace) + "...";
  }
  return sub + "...";
}
function initial(nama) {
  const bersih = (t) => String(t).replace(/[^\p{L}\p{N}]/gu, "");
  if (!nama) return "?";
  const parts = nama.trim().split(/\s+/);
  if (parts.length >= 2) {
    return bersih(parts[0][0] + parts[1][0]).toUpperCase() || "?";
  }
  return bersih(nama.trim().slice(0, 2)).toUpperCase() || "?";
}
function setPublicLoadingState(el, markup, label = "Sedang memuat data") {
  if (!el) return;
  el.dataset.feedbackState = "loading"; el.setAttribute("aria-busy", "true"); el.setAttribute("aria-label", label); el.innerHTML = markup;
  if (!document.body.dataset.publicFeedbackObserver) {
    document.body.dataset.publicFeedbackObserver = "aktif";
    const observer = new MutationObserver(() => {
      document.querySelectorAll('[data-feedback-state="loading"][aria-busy="true"]').forEach(wadah => {
        if (wadah.querySelector(".skeleton")) return;
        const gagal = wadah.querySelector('[data-feedback-state="error"]'); const kosong = wadah.querySelector('[data-feedback-state="empty"]');
        wadah.dataset.feedbackState = gagal ? "error" : kosong ? "empty" : "ready"; wadah.removeAttribute("aria-busy"); wadah.removeAttribute("aria-label");
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

// ================= SKELETON LOADING: placeholder shimmer sebelum data siap =================
function skeletonListItem() {
  return `<li class="news-item">
    <span class="skeleton skeleton-text short" style="height:1.1em;"></span>
    <div>
      <span class="skeleton skeleton-title"></span>
      <span class="skeleton skeleton-text"></span>
    </div>
  </li>`;
}
function skeletonListItems(jumlah) {
  return Array(jumlah || 3).fill(0).map(skeletonListItem).join("");
}
function skeletonCards(jumlah, fn) {
  return Array(jumlah || 3).fill(0).map(fn).join("");
}
function skeletonMemberCard() {
  return `
    <div class="bg-surface-container-lowest p-5 rounded-2xl shadow-sm border border-surface-container text-center flex flex-col items-center animate-pulse">
      <div class="w-20 h-20 rounded-full bg-surface-container mb-3"></div>
      <div class="w-28 h-5 bg-surface-container rounded mb-1.5"></div>
      <div class="w-20 h-4 bg-surface-container rounded"></div>
    </div>
  `;
}
function skeletonMemberGrid(jumlah) {
  return `<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">${skeletonCards(jumlah || 4, skeletonMemberCard)}</div>`;
}
function skeletonParagraf(jumlah) {
  return Array(jumlah || 3).fill(0).map((_, i) => `<span class="skeleton skeleton-text${i === (jumlah || 3) - 1 ? " short" : ""}"></span>`).join("");
}
function skeletonProgramItem() {
  return `
    <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container animate-pulse flex items-center justify-between">
      <div class="w-1/2 h-5 bg-surface-container rounded"></div>
      <div class="w-20 h-6 bg-surface-container rounded-full"></div>
    </div>
  `;
}
function skeletonGaleri(jumlah) {
  return Array(jumlah || 6).fill('<span class="skeleton skeleton-image"></span>').join("");
}
function skeletonBarisTabel(kolom, jumlahBaris) {
  const baris = `<tr>${Array(kolom).fill('<td><span class="skeleton skeleton-text"></span></td>').join("")}</tr>`;
  return Array(jumlahBaris || 3).fill(baris).join("");
}

// ================= EMPTY STATE: tampilan "belum ada data" yang bersih & responsif =================
// Tampilan seragam saat data gagal dimuat (jaringan/Supabase bermasalah), supaya tidak disangka "data kosong".
function tampilGagalMuat(el, pesan) {
  if (!el) return;
  el.dataset.feedbackState = "error";
  el.removeAttribute("aria-busy");
  el.removeAttribute("aria-label");
  el.innerHTML = `
    <div class="empty-note feedback-state feedback-state--error" data-feedback-state="error" role="alert" aria-live="assertive">
      <div class="empty-note__icon"><span aria-hidden="true" class="material-symbols-outlined">error</span></div>
      <h4>Data belum bisa dimuat</h4>
      <p>${escapeHtml(pesan || "Periksa koneksi internet Anda, lalu coba lagi.")}</p>
      <button type="button" data-feedback-retry class="empty-note__aksi">Coba lagi</button>
    </div>`;
  el.querySelector("[data-feedback-retry]")?.addEventListener("click", () => location.reload());
}

// Kunci fokus di dalam dialog (Tab berputar di dalam), Esc menutup, fokus kembali ke pemicu.
function jebakFokusDialog(dialogEl, tutup) {
  const pemicu = document.activeElement;
  const sel = 'a[href],button:not([disabled]),input:not([disabled]):not([tabindex="-1"]),select,textarea,[tabindex]:not([tabindex="-1"])';
  const onKey = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); tutup(); return; }
    if (e.key !== "Tab") return;
    const f = Array.from(dialogEl.querySelectorAll(sel)).filter(x => x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  };
  dialogEl.addEventListener("keydown", onKey);
  return function lepas() {
    dialogEl.removeEventListener("keydown", onKey);
    if (pemicu && typeof pemicu.focus === "function" && document.contains(pemicu)) pemicu.focus();
  };
}

function emptyState(judul, deskripsi, options = {}) {
  const icon = (typeof options === "string" ? options : options.icon) || "event_busy";
  const btnText = typeof options === "object" ? options.btnText : "";
  const btnHrefMentah = typeof options === "object" ? options.btnHref : "";
  const Helpers = typeof window !== "undefined" ? window.HimpalubiHelpers : null;
  const btnHrefAman = btnHrefMentah
    ? (Helpers && typeof Helpers.hrefInternalAtauHttpAman === "function"
      ? Helpers.hrefInternalAtauHttpAman(btnHrefMentah)
      : (/^[a-z][a-z0-9+.-]*:/i.test(btnHrefMentah) && !/^https?:/i.test(btnHrefMentah) ? "" : btnHrefMentah))
    : "";

  return `
    <div class="empty-note feedback-state feedback-state--empty" data-feedback-state="empty" role="status" aria-live="polite">
      <div class="empty-note__icon"><span aria-hidden="true" class="material-symbols-outlined">${escapeHtml(icon)}</span></div>
      <h4>${escapeHtml(judul)}</h4>
      <p>${escapeHtml(deskripsi)}</p>
      ${btnText && btnHrefAman ? `<a href="${escapeHtml(btnHrefAman)}" class="empty-note__aksi"><span>${escapeHtml(btnText)}</span></a>` : ""}
    </div>
  `;
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

// Keamanan URL: hanya izinkan http(s), data:image, atau path relatif; semua karakter atribut di-escape.
function urlGambarAman(u) {
  const s = String(u === null || u === undefined ? "" : u).trim();
  if (!s) return "";
  if (/^data:image\/(png|jpe?g|gif|webp|avif)[;,]/i.test(s)) return escapeHtml(s);
  if (/^https?:\/\//i.test(s)) {
    try {
      const url = new URL(s);
      if (!url.hostname || url.username || url.password) return "";
      return escapeHtml(url.href);
    } catch (e) { return ""; }
  }
  const adaSkema = /^[a-z][a-z0-9+.-]*:/i.test(s);
  const aman = !adaSkema && !s.startsWith("//") && !s.startsWith("\\");
  return aman ? escapeHtml(s) : "";
}
function urlTautanAman(u) {
  const s = String(u === null || u === undefined ? "" : u).trim();
  if (!s) return "";
  try {
    const url = new URL(s);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return "";
    return url.href;
  } catch (e) { return ""; }
}

function urlProfilInstagramAman(nilai) {
  try {
    const url = new URL(String(nilai || "").trim());
    if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com"].includes(url.hostname.toLowerCase())) return "";
    const bagian = url.pathname.split("/").filter(Boolean);
    if (bagian.length !== 1 || !/^[A-Za-z0-9._]{1,30}$/.test(bagian[0])) return "";
    if (/^(p|reel|reels|stories|explore|accounts|direct)$/i.test(bagian[0])) return "";
    return `https://www.instagram.com/${bagian[0]}/`;
  } catch (e) { return ""; }
}

function pasangFallbackGambar() {
  const tampilkanFallback = (gambar) => {
    if (!(gambar instanceof HTMLImageElement) || gambar.dataset.fallbackApplied === "true") return;
    gambar.dataset.fallbackApplied = "true";
    const logoOrganisasi = gambar.closest(".ukm-logo");
    if (logoOrganisasi) { gambar.replaceWith(document.createTextNode(gambar.dataset.fallbackText || "?")); return; }
    const fallback = document.createElement("span");
    fallback.className = "image-fallback";
    const gaya = window.getComputedStyle(gambar);
    ["width", "height", "maxWidth", "maxHeight", "borderRadius", "flex"].forEach(properti => {
      const nilai = gaya[properti]; if (nilai && nilai !== "auto" && nilai !== "0px") fallback.style[properti] = nilai;
    });
    const alt = String(gambar.getAttribute("alt") || "").trim();
    if (alt) { fallback.setAttribute("role", "img"); fallback.setAttribute("aria-label", alt + ": gambar tidak dapat dimuat"); }
    else fallback.setAttribute("aria-hidden", "true");
    const ikon = document.createElement("span"); ikon.className = "material-symbols-outlined image-fallback__ikon"; ikon.setAttribute("aria-hidden", "true"); ikon.textContent = "image_not_supported";
    const pesan = document.createElement("span"); pesan.className = "image-fallback__teks"; pesan.textContent = "Gambar tidak tersedia";
    fallback.append(ikon, pesan); gambar.replaceWith(fallback);
  };
  document.addEventListener("error", event => { if (event.target instanceof HTMLImageElement) tampilkanFallback(event.target); }, true);
  document.querySelectorAll("img").forEach(gambar => { if (gambar.complete && gambar.naturalWidth === 0 && gambar.currentSrc) tampilkanFallback(gambar); });
}
pasangFallbackGambar();

// ================= SEO: update meta/OG tag dinamis di halaman detail =================
function perbaruiMetaDetail(data, kategori) {
  const BASE = "https://mim1654.github.io/himpalubi/";
  const judul = `${data.judul} | HIMPALUBI`;
  const isiPolos = (window.HimpalubiHelpers && typeof window.HimpalubiHelpers.bersihkanPenandaTebal === "function")
    ? window.HimpalubiHelpers.bersihkanPenandaTebal(data.isi || "")
    : (data.isi || "");
  const deskripsi = ringkas(isiPolos.replace(/\n+/g, " "), 160);
  const gambar = data.foto_url || `${BASE}img/og-default.png`;
  const url = `${BASE}detail.html?id=${encodeURIComponent(data.id)}&kategori=${encodeURIComponent(kategori)}`;

  aturMeta('meta[name="description"]', "content", deskripsi);
  aturMeta('link[rel="canonical"]', "href", url);
  aturMeta('meta[property="og:type"]', "content", "article");
  aturMeta('meta[property="og:title"]', "content", judul);
  aturMeta('meta[property="og:description"]', "content", deskripsi);
  aturMeta('meta[property="og:image"]', "content", gambar);
  aturMeta('meta[property="og:url"]', "content", url);
  aturMeta('meta[name="twitter:title"]', "content", judul);
  aturMeta('meta[name="twitter:description"]', "content", deskripsi);
  aturMeta('meta[name="twitter:image"]', "content", gambar);

  const ldEl = document.getElementById("ld-json-detail");
  if (ldEl) {
    const ld = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: data.judul,
      description: deskripsi,
      datePublished: data.tanggal,
      image: gambar,
      url: url,
      publisher: { "@type": "Organization", name: "HIMPALUBI", url: BASE, logo: `${BASE}img/logo.png` },
    };
    if (data.penulis) ld.author = { "@type": "Person", name: data.penulis };
    ldEl.textContent = JSON.stringify(ld);
  }
}

function aturMeta(selector, atribut, nilai) {
  const el = document.querySelector(selector);
  if (el) el.setAttribute(atribut, nilai);
}

// ================= PENCARIAN KESELURUHAN =================
function pasangPencarian(tombolId) {
  const tombol = document.getElementById(tombolId);
  if (!tombol) return;
  tombol.addEventListener("click", bukaPencarian);
}

let _timerPencarian = null;

function bukaPencarian() {
  if (document.getElementById("overlay-pencarian")) return;

  const overlay = document.createElement("div");
  overlay.className = "search-overlay";
  overlay.id = "overlay-pencarian";
  overlay.innerHTML = `
    <div class="search-box" role="dialog" aria-modal="true" aria-label="Pencarian situs">
      <div class="search-input-wrap">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="text" id="input-pencarian" placeholder="Cari berita, kegiatan, program kerja..." aria-label="Kata kunci pencarian">
        <button class="tutup-search" id="tombol-tutup-search" aria-label="Tutup pencarian">&times;</button>
      </div>
      <div class="search-results" id="hasil-pencarian" aria-live="polite">
        <p class="search-empty">Ketik kata kunci untuk mulai mencari.</p>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const input = document.getElementById("input-pencarian");
  const _pemicuPencarian = document.activeElement;
  input.focus();

  let lepasFokus = () => {};
  function tutup() {
    overlay.remove();
    lepasFokus();
  }
  lepasFokus = jebakFokusDialog(overlay, tutup);
  // jebakFokusDialog mencatat elemen aktif saat dipanggil (sudah input), jadi kembalikan ke pemicu asli
  const _lepasAsli = lepasFokus;
  lepasFokus = () => { _lepasAsli(); if (_pemicuPencarian && document.contains(_pemicuPencarian)) _pemicuPencarian.focus(); };
  document.getElementById("tombol-tutup-search").addEventListener("click", tutup);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) tutup(); });

  input.addEventListener("input", () => {
    clearTimeout(_timerPencarian);
    const kata = input.value.trim();
    if (kata.length < 2) {
      document.getElementById("hasil-pencarian").innerHTML = `<p class="search-empty">Ketik minimal 2 huruf.</p>`;
      return;
    }
    _timerPencarian = setTimeout(() => jalankanPencarian(kata), 350);
  });
}

async function jalankanPencarian(kata) {
  const hasilEl = document.getElementById("hasil-pencarian");
  if (!hasilEl) return;
  hasilEl.innerHTML = `<p class="search-empty">Mencari...</p>`;

  const kunci = `%${kata.replace(/[\\%_]/g, "\\$&")}%`;
  const [beritaRes, kegiatanRes, programRes] = await Promise.all([
    supabaseClient.from("berita").select("id, judul, tanggal").eq("kategori", "Berita").ilike("judul", kunci).limit(5),
    supabaseClient.from("berita").select("id, judul, tanggal").eq("kategori", "Kegiatan").ilike("judul", kunci).limit(5),
    supabaseClient.from("program_kerja").select("id, nama_program, divisi").ilike("nama_program", kunci).limit(5),
  ]);

  if (beritaRes.error || kegiatanRes.error || programRes.error) {
    hasilEl.innerHTML = `<p class="search-empty">Pencarian belum bisa dilakukan. Periksa koneksi, lalu coba lagi.</p>`;
    return;
  }

  const base = document.body.dataset.base || "";
  const grup = [];

  if (beritaRes.data?.length) {
    grup.push({
      judul: "Berita",
      items: beritaRes.data.map(b => `<a class="search-result-item" href="${base}detail.html?id=${encodeURIComponent(b.id)}&kategori=Berita"><div class="label">${escapeHtml(b.judul)}</div><div class="meta">${formatTanggal(b.tanggal)}</div></a>`),
    });
  }
  if (kegiatanRes.data?.length) {
    grup.push({
      judul: "Kegiatan",
      items: kegiatanRes.data.map(k => `<a class="search-result-item" href="${base}detail.html?id=${encodeURIComponent(k.id)}&kategori=Kegiatan"><div class="label">${escapeHtml(k.judul)}</div><div class="meta">${formatTanggal(k.tanggal)}</div></a>`),
    });
  }
  if (programRes.data?.length) {
    grup.push({
      judul: "Program Kerja",
      items: programRes.data.map(p => `<a class="search-result-item" href="${base}program-kerja.html"><div class="label">${escapeHtml(p.nama_program)}</div><div class="meta">${escapeHtml(p.divisi)}</div></a>`),
    });
  }

  if (!grup.length) {
    hasilEl.innerHTML = `<p class="search-empty">Tidak ada hasil untuk "${escapeHtml(kata)}".</p>`;
    return;
  }

  hasilEl.innerHTML = grup.map(g => `
    <div class="search-group">
      <h4>${g.judul}</h4>
      ${g.items.join("")}
    </div>
  `).join("");
}

// ================= TOAST: notifikasi halus (pengganti alert()) =================
function tampilkanToast(pesan, jenis) {
  let wrap = document.querySelector(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    wrap.setAttribute("aria-label", "Notifikasi");
    document.body.appendChild(wrap);
  }
  const kode = String(jenis || "").toLowerCase();
  const gagal = ["gagal", "error"].includes(kode);
  const informasi = ["info", "informasi"].includes(kode);
  const status = gagal ? "gagal" : informasi ? "info" : "sukses";
  const toast = document.createElement("div");
  toast.className = `toast ${status}`;
  toast.dataset.feedbackState = gagal ? "error" : informasi ? "info" : "success";
  toast.setAttribute("role", gagal ? "alert" : "status");
  toast.setAttribute("aria-live", gagal ? "assertive" : "polite");
  const ikon = document.createElement("span");
  ikon.className = "material-symbols-outlined toast__ikon";
  ikon.setAttribute("aria-hidden", "true");
  ikon.textContent = gagal ? "error" : informasi ? "info" : "check_circle";
  const salinan = document.createElement("span");
  salinan.className = "toast__salinan";
  const judul = document.createElement("strong");
  judul.textContent = gagal ? "Perhatian" : informasi ? "Informasi" : "Berhasil";
  const isi = document.createElement("span");
  isi.textContent = pesan;
  salinan.append(judul, isi);
  const tutup = document.createElement("button");
  tutup.type = "button";
  tutup.className = "toast__tutup";
  tutup.setAttribute("aria-label", "Tutup notifikasi");
  tutup.textContent = "×";
  let timer;
  const hapus = () => { clearTimeout(timer); toast.remove(); };
  tutup.addEventListener("click", hapus);
  toast.append(ikon, salinan, tutup);
  wrap.appendChild(toast);
  timer = setTimeout(hapus, 3800);
}

// ================= LIGHTBOX: klik foto galeri untuk perbesar =================
function pasangLightbox(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const gambar = Array.from(container.querySelectorAll("img")).filter(im => !im.closest("a[href]"));
  if (!gambar.length) return;

  let indeks = 0;
  let lepasFokusLightbox = () => {};

  function bukaLightbox(i) {
    indeks = i;
    const overlay = document.createElement("div");
    overlay.className = "lightbox-overlay";
    overlay.id = "lightbox-aktif";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Pratinjau foto");
    overlay.innerHTML = `
      <button class="lightbox-tutup" aria-label="Tutup">&times;</button>
      ${gambar.length > 1 ? `<button class="lightbox-prev" aria-label="Sebelumnya">&larr;</button>` : ""}
      <img alt="">
      ${gambar.length > 1 ? `<button class="lightbox-next" aria-label="Berikutnya">&rarr;</button>` : ""}
    `;
    const imgBesar = overlay.querySelector("img");
    imgBesar.src = gambar[indeks].src;
    imgBesar.alt = gambar[indeks].alt || "";
    document.body.appendChild(overlay);

    overlay.querySelector(".lightbox-tutup").addEventListener("click", tutupLightbox);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) tutupLightbox(); });
    const prev = overlay.querySelector(".lightbox-prev");
    const next = overlay.querySelector(".lightbox-next");
    if (prev) prev.addEventListener("click", () => geser(-1));
    if (next) next.addEventListener("click", () => geser(1));
    document.addEventListener("keydown", tombolKeyboard);
    lepasFokusLightbox = jebakFokusDialog(overlay, tutupLightbox);
    overlay.querySelector(".lightbox-tutup").focus();
  }

  function geser(arah) {
    indeks = (indeks + arah + gambar.length) % gambar.length;
    const overlay = document.getElementById("lightbox-aktif");
    if (overlay) {
      const besar = overlay.querySelector("img");
      besar.src = gambar[indeks].src;
      besar.alt = gambar[indeks].alt || "";
    }
  }

  function tombolKeyboard(e) {
    if (e.key === "ArrowLeft") geser(-1);
    if (e.key === "ArrowRight") geser(1);
  }

  function tutupLightbox() {
    const overlay = document.getElementById("lightbox-aktif");
    if (overlay) overlay.remove();
    document.removeEventListener("keydown", tombolKeyboard);
    lepasFokusLightbox();
    lepasFokusLightbox = () => {};
  }

  gambar.forEach((img, i) => {
    img.addEventListener("click", () => bukaLightbox(i));
    const tile = img.closest("[role='button']");
    if (tile) tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); bukaLightbox(i); }
    });
  });
}

// ================= MITRA & LOKASI (tahap 20) =================
// Data dari tabel mitra_tautan (diisi di Dashboard > Mitra & Lokasi). Jika tabel belum ada / kosong,
// bagian terkait tetap tersembunyi dan halaman berjalan normal.
async function ambilMitra(jenis) {
  try {
    const { data, error } = await supabaseClient.from("mitra_tautan").select("*")
      .eq("jenis", jenis).eq("aktif", true)
      .order("urutan", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
    return error || !data ? [] : data;
  } catch (e) { return []; }
}

function kueriPeta(l) {
  return (l.keterangan || "").trim() || (l.nama + " Universitas PGRI Argopuro Jember");
}

async function muatLokasiKampus() {
  const sec = document.getElementById("sec-lokasi");
  if (!sec) return;
  const daftar = await ambilMitra("lokasi");
  if (!daftar.length) return;

  const tabs = document.getElementById("lokasi-tabs");
  const iframe = document.getElementById("lokasi-peta");
  const pilih = (i) => {
    const l = daftar[i];
    tabs.querySelectorAll("[role=tab]").forEach((b, n) => {
      b.setAttribute("aria-selected", n === i ? "true" : "false");
      b.tabIndex = n === i ? 0 : -1;
    });
    const q = encodeURIComponent(kueriPeta(l));
    iframe.src = `https://www.google.com/maps?q=${q}&output=embed`;
    iframe.title = "Peta lokasi " + l.nama;
    document.getElementById("lokasi-nama").textContent = l.nama;
    document.getElementById("lokasi-alamat").textContent = l.keterangan || "";
    const rute = document.getElementById("lokasi-rute");
    rute.href = urlTautanAman(l.url) || `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  };
  tabs.innerHTML = daftar.map((l, i) =>
    `<button type="button" role="tab" class="lokasi__tab" id="lokasi-tab-${i}" aria-controls="lokasi-panel" aria-selected="false" tabindex="-1">${escapeHtml(l.nama)}</button>`
  ).join("");
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("[role=tab]");
    if (b) pilih([...tabs.children].indexOf(b));
  });
  tabs.addEventListener("keydown", (e) => {
    const n = daftar.length, cur = [...tabs.children].findIndex(b => b.getAttribute("aria-selected") === "true");
    let to = -1;
    if (e.key === "ArrowRight") to = (cur + 1) % n;
    else if (e.key === "ArrowLeft") to = (cur - 1 + n) % n;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = n - 1;
    if (to < 0) return;
    e.preventDefault(); pilih(to); tabs.children[to].focus();
  });
  if (daftar.length === 1) tabs.hidden = true;
  sec.hidden = false;
  pilih(0);
}

function inisialNama(nama) {
  const kata = String(nama || "").replace(/^ukm\s+/i, "").trim().split(/\s+/).filter(Boolean);
  return ((kata[0] || "?")[0] + (kata[1] ? kata[1][0] : "")).toUpperCase();
}

function htmlTautanKampus(daftar) {
  return daftar.map(t => `
      <li><a href="${escapeHtml(urlTautanAman(t.url))}" target="_blank" rel="noopener noreferrer">
        <span><strong>${escapeHtml(t.nama)}</strong>${t.keterangan ? `<small>${escapeHtml(t.keterangan)}</small>` : ""}</span>
        <span class="material-symbols-outlined" aria-hidden="true">arrow_outward</span>
        <span class="sr-only">(buka di tab baru)</span>
      </a></li>`).join("");
}

function cuplikanKeteranganUkm(teks) {
  const ringkas = String(teks || "").trim().replace(/\s+/g, " ");
  if (!ringkas) return "Buka Selengkapnya untuk melihat penjelasan dan profil Instagram UKM ini.";
  const kalimat = (ringkas.match(/^.*?[.!?](?=\s|$)/) || [ringkas])[0].trim();
  const batas = 150;
  return kalimat.length > batas
    ? kalimat.slice(0, batas - 1).trimEnd() + "…"
    : kalimat + (kalimat.length < ringkas.length ? "…" : "");
}

function htmlUkmKampus(daftar, expandable = false) {
  return daftar.map((u, index) => {
    const logo = urlGambarAman(u.logo_url);
    const href = urlTautanAman(u.url);
    const profilInstagram = urlProfilInstagramAman(u.url);
    const penjelasan = String(u.keterangan || "").trim();
    const idDetail = "ukm-detail-" + String(u.id || index).replace(/[^A-Za-z0-9_-]/g, "");
    const logoIsi = logo
      ? `<img src="${escapeHtml(logo)}" alt="" data-fallback-text="${escapeHtml(inisialNama(u.nama))}" class="ukm-logo__gambar" loading="lazy" width="64" height="64">`
      : escapeHtml(inisialNama(u.nama));
    const logoMarkup = expandable
      ? `<span class="ukm-logo" aria-hidden="true">${logoIsi}</span>`
      : href
        ? `<a class="ukm-logo-tautan" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><span class="ukm-logo">${logoIsi}</span></a>`
        : `<span class="ukm-logo" aria-hidden="true">${logoIsi}</span>`;

    return `
      <li class="ukm-kartu ${expandable ? "ukm-kartu--rincian" : ""}">
        ${logoMarkup}
        <div class="ukm-kartu__isi">
          ${expandable
            ? `<h3 class="ukm-nama"><button type="button" class="ukm-nama__tombol" data-ukm-toggle aria-expanded="false" aria-controls="${escapeHtml(idDetail)}">${escapeHtml(u.nama)}<span class="material-symbols-outlined" data-ukm-ikon aria-hidden="true">expand_more</span></button></h3>`
            : `<h3 class="ukm-nama">${escapeHtml(u.nama)}</h3>`}
          ${expandable
            ? `<div class="ukm-kartu__cuplikan">
                <p>${escapeHtml(cuplikanKeteranganUkm(penjelasan))}</p>
                <button type="button" class="ukm-kartu__selengkapnya" data-ukm-toggle aria-expanded="false" aria-controls="${escapeHtml(idDetail)}">Selengkapnya</button>
              </div>
              <div class="ukm-kartu__rincian" id="${escapeHtml(idDetail)}" data-ukm-detail hidden>
                <div class="ukm-kartu__deskripsi">
                  <h4>Tentang ${escapeHtml(u.nama)}</h4>
                  <p>${escapeHtml(penjelasan || "Penjelasan organisasi ini belum ditambahkan.")}</p>
                </div>
                ${profilInstagram
                  ? `<section class="ukm-instagram" aria-label="Pratinjau Instagram ${escapeHtml(u.nama)}">
                      <h4>Instagram</h4>
                      <div class="ukm-instagram__embed" data-ukm-instagram data-url="${escapeHtml(profilInstagram)}" data-embed-status="belum">
                        <p class="ukm-instagram__status" role="status" aria-live="polite">Pratinjau profil Instagram akan dimuat.</p>
                        <div class="ukm-instagram__widget"></div>
                        <a class="ukm-instagram__fallback" href="${escapeHtml(profilInstagram)}" target="_blank" rel="noopener noreferrer">Jika pratinjau tidak tampil, buka profil Instagram</a>
                      </div>
                    </section>`
                  : `<section class="ukm-instagram">
                      <h4>Instagram</h4>
                      <p class="ukm-instagram__status">${href ? "Tautan yang disimpan bukan tautan profil Instagram." : "Tautan profil Instagram belum ditambahkan."}</p>
                      ${href ? `<a class="ukm-instagram__fallback" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">Buka tautan</a>` : ""}
                    </section>`}
              </div>`
            : `${penjelasan ? `<p class="ukm-kartu__teks">${escapeHtml(penjelasan)}</p>` : ""}
              ${href ? `<a class="ukm-kartu__tautan" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"><span>Buka Instagram</span><span class="material-symbols-outlined" aria-hidden="true">arrow_outward</span><span class="sr-only">${escapeHtml(u.nama)} (tab baru)</span></a>` : ""}`}
        </div>
      </li>`;
  }).join("");
}

let janjiScriptInstagramEmbed = null;

function muatScriptInstagramEmbed() {
  if (window.instgrm?.Embeds?.process) return Promise.resolve(true);
  if (!janjiScriptInstagramEmbed) {
    janjiScriptInstagramEmbed = new Promise(resolve => {
      const script = document.createElement("script");
      script.src = "https://www.instagram.com/embed.js";
      script.async = true;
      script.onload = () => resolve(!!window.instgrm?.Embeds?.process);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }
  return janjiScriptInstagramEmbed;
}

async function muatPratinjauInstagram(wadah) {
  if (!wadah || wadah.dataset.embedStatus !== "belum") return;
  wadah.dataset.embedStatus = "memuat";

  const url = wadah.dataset.url || "";
  const status = wadah.querySelector(".ukm-instagram__status");
  const widget = wadah.querySelector(".ukm-instagram__widget");
  const fallback = wadah.querySelector(".ukm-instagram__fallback");
  if (!url || !status || !widget || !fallback) return;

  const kutipan = document.createElement("blockquote");
  kutipan.className = "instagram-media";
  kutipan.setAttribute("data-instgrm-permalink", url);
  kutipan.setAttribute("data-instgrm-version", "14");
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.target = "_blank";
  tautan.rel = "noopener noreferrer";
  tautan.textContent = "Lihat profil Instagram";
  kutipan.appendChild(tautan);
  widget.replaceChildren(kutipan);
  status.textContent = "Memuat pratinjau profil Instagram…";

  let observer;
  let timer;
  const tampilkanCadangan = () => {
    if (observer) observer.disconnect();
    status.textContent = "Pratinjau Instagram tidak dapat dimuat saat ini.";
    fallback.hidden = false;
  };
  const cekEmbedSiap = () => {
    if (!widget.querySelector("iframe")) return false;
    status.hidden = true;
    if (observer) observer.disconnect();
    if (timer) clearTimeout(timer);
    fallback.hidden = false;
    return true;
  };

  observer = new MutationObserver(cekEmbedSiap);
  observer.observe(widget, { childList: true, subtree: true });
  timer = setTimeout(() => { if (!cekEmbedSiap()) tampilkanCadangan(); }, 12000);

  if (!await muatScriptInstagramEmbed()) {
    tampilkanCadangan();
    return;
  }
  try {
    window.instgrm.Embeds.process();
  } catch (e) {
    tampilkanCadangan();
  }
}

function pasangInteraksiDetailUkm(daftarEl) {
  daftarEl.addEventListener("click", event => {
    const tombol = event.target.closest?.("[data-ukm-toggle]");
    if (!tombol || !daftarEl.contains(tombol)) return;
    const panel = document.getElementById(tombol.getAttribute("aria-controls"));
    if (!panel) return;
    const buka = panel.hidden;
    panel.hidden = !buka;
    const kartu = panel.closest(".ukm-kartu");
    const cuplikan = kartu?.querySelector(".ukm-kartu__cuplikan");
    if (cuplikan) cuplikan.hidden = buka;
    daftarEl.querySelectorAll(`[data-ukm-toggle][aria-controls="${CSS.escape(panel.id)}"]`).forEach(t => {
      t.setAttribute("aria-expanded", String(buka));
      const ikon = t.querySelector("[data-ukm-ikon]");
      if (ikon) ikon.textContent = buka ? "expand_less" : "expand_more";
    });
    if (buka) muatPratinjauInstagram(panel.querySelector("[data-ukm-instagram]"));
  });
}
// Tautan situs kampus tampil di footer, di kolom sendiri "Layanan Akademik" (diisi dari Dashboard > Mitra & Lokasi).
// Kolom tersembunyi selama belum ada tautan, sehingga footer tetap rapi.
async function muatJaringanKampus() {
  const kolom = document.getElementById("footer-layanan");
  const daftar = document.getElementById("footer-layanan-daftar");
  if (!kolom || !daftar) return;
  const tautan = (await ambilMitra("tautan")).filter(t => urlTautanAman(t.url));
  if (!tautan.length) return;
  daftar.innerHTML = tautan.map(t => `
          <li><a class="inline-flex items-center gap-1 hover:text-primary-fixed transition-colors" href="${escapeHtml(urlTautanAman(t.url))}" target="_blank" rel="noopener noreferrer"><span>${escapeHtml(t.nama)}</span><span class="material-symbols-outlined text-[14px]" aria-hidden="true">arrow_outward</span><span class="sr-only">(buka di tab baru)</span></a></li>`).join("");
  kolom.hidden = false;
}

// Direktori organisasi mahasiswa (kampus.html); HMPS tanpa data terverifikasi ditampilkan sebagai status kosong.
async function muatHalamanKampus() {
  const ukm = await ambilMitra("ukm");
  const secU = document.getElementById("direktori-ukm");
  if (ukm.length && secU) {
    const daftarEl = document.getElementById("kampus-ukm-daftar");
    daftarEl.innerHTML = htmlUkmKampus(ukm, true);
    pasangInteraksiDetailUkm(daftarEl);
    secU.hidden = false;
  }
  const kosong = document.getElementById("kampus-kosong");
  if (kosong) kosong.hidden = ukm.length > 0;
}

// Direktori HMPS dimuat dari tabel yang sama, tanpa mencampur data UKM.
async function muatHalamanHmps() {
  const hmps = await ambilMitra("hmps");
  const daftarEl = document.getElementById("hmps-daftar");
  const kosong = document.getElementById("hmps-kosong");
  if (hmps.length && daftarEl) {
    daftarEl.innerHTML = htmlUkmKampus(hmps, true);
    pasangInteraksiDetailUkm(daftarEl);
    if (kosong) kosong.hidden = true;
    return;
  }
  if (kosong) kosong.hidden = false;
}

// Beranda: ringkasan Jaringan Kampus. Bagian tetap tersembunyi sampai ada UKM aktif.
async function muatJaringanBeranda(elId = "jaringan-beranda-daftar", batas = 4) {
  const daftarEl = document.getElementById(elId);
  const bagian = document.getElementById("jaringan-kampus");
  if (!daftarEl || !bagian) return;
  const ukm = await ambilMitra("ukm");
  if (!ukm.length) return;
  daftarEl.innerHTML = htmlUkmKampus(ukm.slice(0, batas));
  const semua = document.getElementById("jaringan-beranda-semua");
  if (semua && ukm.length > batas) semua.textContent = `Lihat semua ${ukm.length} UKM`;
  bagian.hidden = false;
}


// ================= INFO LOMBA (lomba.html) =================
// Tautan hanya diterima dari Google Drive/Docs/Forms. Selain itu diabaikan.
function urlGoogleAman(u, jenis) {
  try {
    const url = new URL(String(u || "").trim());
    if (url.protocol !== "https:") return "";
    const h = url.hostname.toLowerCase();
    if (jenis === "form") {
      const ok = (h === "docs.google.com" && url.pathname.startsWith("/forms/")) || h === "forms.gle" || h === "forms.google.com";
      return ok ? url.href : "";
    }
    return (h === "drive.google.com" || h === "docs.google.com") ? url.href : "";
  } catch (e) { return ""; }
}

// Tautan Drive "…/file/d/ID/view" diubah jadi tautan unduh langsung. Selain itu dipakai apa adanya.
function tautanUnduhDrive(href) {
  const m = /^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/.exec(href);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : href;
}

function statusLomba(l) {
  const tgl = (s) => (s ? new Date(s + "T00:00:00") : null);
  const sekarang = new Date();
  const buka = tgl(l.tanggal_buka);
  const tutup = tgl(l.tanggal_tutup);
  if (tutup) tutup.setHours(23, 59, 59, 999);
  if (buka && sekarang < buka) return { teks: "Segera dibuka", kelas: "" };
  if (tutup && sekarang > tutup) return { teks: "Pendaftaran ditutup", kelas: "lomba-status--tutup" };
  return { teks: "Pendaftaran dibuka", kelas: "lomba-status--buka" };
}

function paragrafLomba(teks) {
  return String(teks || "").split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    .map(p => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");
}

function htmlMetaLomba(l) {
  const baris = [];
  if (l.tanggal_buka || l.tanggal_tutup) {
    baris.push(`<li><strong>Pendaftaran:</strong> ${escapeHtml(l.tanggal_buka ? formatTanggal(l.tanggal_buka) : "sekarang")} s.d. ${escapeHtml(l.tanggal_tutup ? formatTanggal(l.tanggal_tutup) : "belum ditentukan")}</li>`);
  }
  if (l.tanggal_acara) baris.push(`<li><strong>Pelaksanaan:</strong> ${escapeHtml(formatTanggal(l.tanggal_acara))}</li>`);
  if (l.lokasi) baris.push(`<li><strong>Lokasi:</strong> ${escapeHtml(l.lokasi)}</li>`);
  if (l.kontak) baris.push(`<li><strong>Kontak:</strong> ${escapeHtml(l.kontak)}</li>`);
  return baris.length ? `<ul class="lomba-meta">${baris.join("")}</ul>` : "";
}

function htmlKartuLomba(l) {
  const st = statusLomba(l);
  return `
    <li class="lomba-kartu">
      <span class="lomba-status ${st.kelas}">${escapeHtml(st.teks)}</span>
      <h3>${escapeHtml(l.judul)}</h3>
      ${l.ringkasan ? `<p>${escapeHtml(l.ringkasan)}</p>` : ""}
      ${htmlMetaLomba(l)}
      <div class="lomba-aksi"><a class="lomba-tombol lomba-tombol--utama" href="lomba.html?slug=${encodeURIComponent(l.slug)}">Lihat detail<span class="sr-only"> ${escapeHtml(l.judul)}</span></a></div>
    </li>`;
}

function htmlKategoriLomba(k, lombaDibuka) {
  const juknis = urlGoogleAman(k.juknis_url, "juknis");
  const form = urlGoogleAman(k.form_url, "form");
  const syarat = String(k.syarat || "").split("\n").map(s => s.trim()).filter(Boolean);
  const info = [];
  if (k.biaya) info.push(`<li><strong>Biaya:</strong> ${escapeHtml(k.biaya)}</li>`);
  if (k.kuota !== null && k.kuota !== undefined) info.push(`<li><strong>Kuota:</strong> ${escapeHtml(k.kuota)} peserta</li>`);
  return `
    <li class="lomba-kartu">
      <h3>${escapeHtml(k.nama)}</h3>
      ${k.deskripsi ? `<p>${escapeHtml(k.deskripsi)}</p>` : ""}
      ${info.length ? `<ul class="lomba-meta">${info.join("")}</ul>` : ""}
      ${syarat.length ? `<ul class="lomba-syarat">${syarat.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ul>` : ""}
      <div class="lomba-aksi">
        ${juknis ? `<a class="lomba-tombol" href="${escapeHtml(tautanUnduhDrive(juknis))}" target="_blank" rel="noopener noreferrer"><span class="material-symbols-outlined" aria-hidden="true">download</span><span>Unduh juknis</span><span class="sr-only"> ${escapeHtml(k.nama)} (buka di tab baru)</span></a>` : ""}
        ${form && lombaDibuka ? `<a class="lomba-tombol lomba-tombol--utama" href="${escapeHtml(form)}" target="_blank" rel="noopener noreferrer"><span>Daftar</span><span class="sr-only"> ${escapeHtml(k.nama)} (buka di tab baru)</span></a>` : ""}
      </div>
    </li>`;
}

async function muatHalamanLomba() {
  const daftarEl = document.getElementById("lomba-daftar");
  const detailEl = document.getElementById("lomba-detail");
  const kosongEl = document.getElementById("lomba-kosong");
  if (!daftarEl || !detailEl) return;
  const slug = new URLSearchParams(window.location.search).get("slug");
  try {
    if (!slug) {
      const { data, error } = await supabaseClient.from("lomba").select("*")
        .eq("aktif", true).order("tanggal_acara", { ascending: false, nullsFirst: false });
      if (error || !data || !data.length) { if (kosongEl) kosongEl.hidden = false; return; }
      daftarEl.innerHTML = data.map(htmlKartuLomba).join("");
      daftarEl.hidden = false;
      return;
    }
    const { data: l, error } = await supabaseClient.from("lomba").select("*").eq("slug", slug).eq("aktif", true).maybeSingle();
    if (error || !l) {
      detailEl.innerHTML = `<p class="empty-note">Lomba tidak ditemukan atau sudah tidak aktif.</p><p><a class="lomba-kembali" href="lomba.html">Kembali ke daftar lomba</a></p>`;
      detailEl.hidden = false;
      return;
    }
    const { data: kat } = await supabaseClient.from("lomba_kategori").select("*")
      .eq("lomba_id", l.id).eq("aktif", true).order("urutan", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
    const st = statusLomba(l);
    const dibuka = st.kelas === "lomba-status--buka";
    document.title = `${l.judul} | HIMPALUBI`;
    const desk = document.querySelector('meta[name="description"]');
    if (desk) desk.setAttribute("content", l.ringkasan || `Informasi lomba ${l.judul} dari HIMPALUBI.`);
    const h1 = document.querySelector(".page-hero__title");
    if (h1) h1.textContent = l.judul;
    const lead = document.querySelector(".page-hero__lead");
    if (lead) lead.textContent = l.ringkasan || "";
    const poster = urlGambarAman(l.poster_url);
    detailEl.innerHTML = `
      <a class="lomba-kembali" href="lomba.html">&larr; Semua lomba</a>
      <section>
        <span class="lomba-status ${st.kelas}">${escapeHtml(st.teks)}</span>
        ${poster ? `<img class="lomba-poster" src="${poster}" alt="Poster ${escapeHtml(l.judul)}" loading="lazy">` : ""}
        ${htmlMetaLomba(l)}
      </section>
      ${l.deskripsi ? `<section><h2>Tentang lomba</h2>${paragrafLomba(l.deskripsi)}</section>` : ""}
      <section>
        <h2>Kategori lomba</h2>
        ${kat && kat.length ? `<ul class="lomba-daftar">${kat.map(k => htmlKategoriLomba(k, dibuka)).join("")}</ul>` : `<p class="empty-note">Kategori akan segera diumumkan.</p>`}
        ${!dibuka ? `<p>Tombol Daftar hanya muncul saat pendaftaran dibuka.</p>` : ""}
      </section>`;
    detailEl.hidden = false;
  } catch (e) {
    if (kosongEl) kosongEl.hidden = false;
  }
}
