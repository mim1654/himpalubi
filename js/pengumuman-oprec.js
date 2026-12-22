// =========================================================
// HIMPALUBI: Modul Pengumuman Hasil Seleksi OPREC (Publik Aman)
// Hanya memanggil fungsi RPC aman `info_publikasi_oprec` dan
// `cari_hasil_oprec` di Supabase tanpa membaca tabel pendaftar langsung.
// =========================================================

(function (global) {
  "use strict";

  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ambilSupabaseClient() {
    if (typeof supabaseClient !== "undefined" && supabaseClient) return supabaseClient;
    if (typeof window !== "undefined" && window.supabaseClient) return window.supabaseClient;
    return null;
  }

  // Pastikan hanya kolom non-PII yang pernah diproses/ditampilkan
  function normalisasiBarisPengumuman(raw, tampilKode = true) {
    const r = raw && typeof raw === "object" ? raw : {};
    const statusRaw = String(r.status_hasil || r.status || "").trim();
    const low = statusRaw.toLowerCase();
    let statusHasil = "Tidak Diterima";
    if (low === "diterima") statusHasil = "Diterima";
    else if (low === "cadangan") statusHasil = "Cadangan";
    else if (low === "tidak diterima" || low === "ditolak") statusHasil = "Tidak Diterima";
    else return null;

    const diterima = statusHasil === "Diterima";
    return {
      kode_referensi: tampilKode ? (String(r.kode_referensi || "").trim() || null) : null,
      nama: String(r.nama || "").trim(),
      kegiatan: String(r.kegiatan || "").trim() || null,
      periode: String(r.periode || "").trim() || null,
      status_hasil: statusHasil,
      penempatan_akhir: diterima ? (String(r.penempatan_akhir || "").trim() || null) : null,
      jabatan_penempatan: diterima ? (String(r.jabatan_penempatan || "").trim() || null) : null,
    };
  }

  function filterLokalHasilPengumuman(rows, { kata = "", status = "semua", kegiatan = "semua" } = {}) {
    const q = String(kata || "").trim().toLowerCase();
    const st = String(status || "semua").trim().toLowerCase();
    const kg = String(kegiatan || "semua").trim().toLowerCase();
    return (Array.isArray(rows) ? rows : []).filter((r) => {
      if (!r) return false;
      if (st && st !== "semua" && r.status_hasil.toLowerCase() !== st) return false;
      if (kg && kg !== "semua" && String(r.kegiatan || "").toLowerCase() !== kg) return false;
      if (q) {
        const namaOk = r.nama.toLowerCase().includes(q);
        const kodeOk = Boolean(r.kode_referensi) && r.kode_referensi.toLowerCase().includes(q);
        if (!namaOk && !kodeOk) return false;
      }
      return true;
    });
  }

  function badgeStatusHasil(status) {
    const low = String(status || "").toLowerCase();
    if (low === "diterima") {
      return `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">Diterima</span>`;
    }
    if (low === "cadangan") {
      return `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">Cadangan</span>`;
    }
    return `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-surface-container text-secondary">Tidak Diterima</span>`;
  }

  const pureApi = {
    normalisasiBarisPengumuman,
    filterLokalHasilPengumuman,
    badgeStatusHasil,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = pureApi;
  }
  global.HimpalubiPengumumanOprec = { ...pureApi };

  if (typeof document === "undefined" || typeof window === "undefined") return;

  const state = {
    jenis: "oprec",
    info: null,
    rows: [],
  };

  function setStatusPanel(ikon, badge, judul, pesan) {
    const statusEl = document.getElementById("pengumuman-status-panel");
    const kontenEl = document.getElementById("pengumuman-konten-panel");
    if (kontenEl) kontenEl.hidden = true;
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.innerHTML = `
      <article class="rekrutmen-closed-card" role="status">
        <div class="rekrutmen-closed-card__icon" aria-hidden="true">
          <span class="material-symbols-outlined">${esc(ikon)}</span>
        </div>
        <span class="rekrutmen-status-pill">${esc(badge)}</span>
        <h2>${esc(judul)}</h2>
        <p>${esc(pesan)}</p>
        <div class="rekrutmen-closed-card__actions">
          <a href="${state.jenis === "kepanitiaan" ? "pendaftaran-kepanitiaan.html" : "oprec-pengurus.html"}" class="rekrutmen-btn-outline">Lihat Halaman Pendaftaran</a>
          <a href="index.html" class="rekrutmen-btn-outline">Kembali ke Beranda</a>
        </div>
      </article>`;
  }

  function renderTabelHasil() {
    const wrap = document.getElementById("daftar-hasil-oprec");
    if (!wrap) return;
    const kata = document.getElementById("cari_hasil_kata")?.value || "";
    const status = document.getElementById("filter_hasil_status")?.value || "semua";
    const kegiatan = document.getElementById("filter_hasil_kegiatan")?.value || "semua";
    const isPanitia = state.jenis === "kepanitiaan";
    const tampilKode = state.info?.tampil_kode !== false;

    const filtered = filterLokalHasilPengumuman(state.rows, { kata, status, kegiatan });

    const jmlDiterima = filtered.filter((r) => r.status_hasil === "Diterima").length;
    const jmlCadangan = filtered.filter((r) => r.status_hasil === "Cadangan").length;
    const jmlTidak = filtered.filter((r) => r.status_hasil === "Tidak Diterima").length;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt("stat-hasil-diterima", `${jmlDiterima} Diterima`);
    setTxt("stat-hasil-cadangan", `${jmlCadangan} Cadangan`);
    setTxt("stat-hasil-tidak", `${jmlTidak} Tidak Diterima`);

    if (!filtered.length) {
      wrap.innerHTML = `<div class="rekrutmen-empty-state" style="border:0;border-radius:0;"><strong>Tidak ada hasil yang cocok.</strong>${state.rows.length ? "Ubah kata kunci pencarian atau filter status." : "Belum ada hasil seleksi yang diterbitkan pada kategori ini."}</div>`;
      return;
    }

    const labelPenempatan = isPanitia ? "Penempatan Sie" : "Penempatan Bidang";
    wrap.innerHTML = `
      <div class="overflow-x-auto" tabindex="0" role="region" aria-label="Tabel pengumuman hasil seleksi">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-semibold text-secondary uppercase tracking-wider">
              <th scope="col" class="py-3.5 px-4">No</th>
              <th scope="col" class="py-3.5 px-4">Nama Peserta</th>
              ${tampilKode ? `<th scope="col" class="py-3.5 px-4">Kode Pendaftaran</th>` : ""}
              ${isPanitia ? `<th scope="col" class="py-3.5 px-4">Kegiatan</th>` : ""}
              <th scope="col" class="py-3.5 px-4">Status</th>
              <th scope="col" class="py-3.5 px-4">${esc(labelPenempatan)}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-surface-container">
            ${filtered.map((r, i) => `
              <tr class="hover:bg-surface-container-low/60 transition-colors">
                <td class="py-3.5 px-4 text-xs text-secondary">${i + 1}</td>
                <td class="py-3.5 px-4 font-semibold text-on-surface">${esc(r.nama)}</td>
                ${tampilKode ? `<td class="py-3.5 px-4 text-xs font-mono text-secondary">${esc(r.kode_referensi || "-")}</td>` : ""}
                ${isPanitia ? `<td class="py-3.5 px-4 text-xs text-on-surface">${esc(r.kegiatan || "-")}</td>` : ""}
                <td class="py-3.5 px-4">${badgeStatusHasil(r.status_hasil)}</td>
                <td class="py-3.5 px-4 text-xs text-on-surface">
                  ${r.status_hasil === "Diterima"
                    ? `<strong>${esc(r.penempatan_akhir || "-")}</strong>${r.jabatan_penempatan ? `<span class="block text-secondary">${esc(r.jabatan_penempatan)}</span>` : ""}`
                    : `<span class="text-secondary">-</span>`}
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }

  async function muatPengumuman(jenis) {
    state.jenis = jenis === "kepanitiaan" ? "kepanitiaan" : "oprec";
    const tabOprec = document.getElementById("tab-hasil-oprec");
    const tabPanitia = document.getElementById("tab-hasil-panitia");
    if (tabOprec) {
      tabOprec.classList.toggle("is-active", state.jenis === "oprec");
      tabOprec.setAttribute("aria-selected", String(state.jenis === "oprec"));
    }
    if (tabPanitia) {
      tabPanitia.classList.toggle("is-active", state.jenis === "kepanitiaan");
      tabPanitia.setAttribute("aria-selected", String(state.jenis === "kepanitiaan"));
    }

    const wrapKeg = document.getElementById("wrap-filter-kegiatan-hasil");
    const wrapBtn = document.getElementById("wrap-btn-cari-hasil");
    if (wrapKeg) wrapKeg.hidden = state.jenis !== "kepanitiaan";
    if (wrapBtn) wrapBtn.hidden = state.jenis === "kepanitiaan";

    const sb = ambilSupabaseClient();
    if (!sb) {
      setStatusPanel("cloud_off", "Layanan Belum Terhubung", "Pengumuman Belum Dapat Dimuat", "Silakan coba beberapa saat lagi atau periksa koneksi internet Anda.");
      return;
    }

    try {
      const infoRes = await sb.rpc("info_publikasi_oprec", { p_jenis: state.jenis });
      if (infoRes.error) {
        setStatusPanel(
          "schedule",
          "Belum Tersedia",
          "Pengumuman Hasil Belum Dipublikasikan",
          "Admin belum mengaktifkan publikasi hasil seleksi untuk jalur ini."
        );
        return;
      }
      const info = Array.isArray(infoRes.data) ? infoRes.data[0] : infoRes.data;
      state.info = info || null;

      if (!info || info.terbit !== true) {
        const tglRaw = info?.tanggal_pengumuman;
        let pesanJadwal = info?.pesan || "Hasil seleksi masih dalam tahap peninjauan oleh admin dan belum dipublikasikan kepada umum.";
        if (tglRaw && Date.parse(tglRaw) > Date.now()) {
          const tglLabel = new Date(tglRaw).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
          pesanJadwal = `Hasil seleksi dijadwalkan diumumkan pada ${tglLabel}.`;
        }
        setStatusPanel(
          "schedule",
          "Menunggu Publikasi",
          info?.judul || (state.jenis === "kepanitiaan" ? "Pengumuman Hasil Kepanitiaan" : "Pengumuman Hasil OPREC Pengurus"),
          pesanJadwal
        );
        return;
      }

      const hasilRes = await sb.rpc("cari_hasil_oprec", {
        p_jenis: state.jenis,
        p_kata: "",
        p_status: "semua",
        p_kegiatan: "semua",
      });

      if (hasilRes.error) {
        setStatusPanel("error_outline", "Gagal Memuat", "Daftar Hasil Tidak Dapat Dimuat", "Terjadi kendala saat mengambil pengumuman dari server.");
        return;
      }

      const tampilKode = info.tampil_kode !== false;
      state.rows = (Array.isArray(hasilRes.data) ? hasilRes.data : [])
        .map((r) => normalisasiBarisPengumuman(r, tampilKode))
        .filter(Boolean);

      document.getElementById("pengumuman-status-panel").hidden = true;
      document.getElementById("pengumuman-konten-panel").hidden = false;
      document.getElementById("judul-cek-hasil").textContent = info.judul || "Daftar Hasil Seleksi";
      const metaParts = [];
      if (info.periode) metaParts.push(`Periode ${info.periode}`);
      if (info.tanggal_pengumuman) {
        metaParts.push(`Diterbitkan ${new Date(info.tanggal_pengumuman).toLocaleDateString("id-ID", { dateStyle: "long" })}`);
      }
      if (info.pesan) metaParts.push(info.pesan);
      document.getElementById("pengumuman-meta-teks").textContent = metaParts.join(" • ");

      if (state.jenis === "kepanitiaan") {
        const kegSet = Array.from(new Set(state.rows.map((r) => r.kegiatan).filter(Boolean))).sort((a, b) => a.localeCompare(b, "id"));
        const selKeg = document.getElementById("filter_hasil_kegiatan");
        if (selKeg) {
          selKeg.innerHTML = `<option value="semua">Semua Kegiatan</option>` + kegSet.map((k) => `<option value="${esc(k)}">${esc(k)}</option>`).join("");
        }
      }

      renderTabelHasil();
    } catch (_) {
      setStatusPanel("error_outline", "Gagal Memuat", "Pengumuman Belum Dapat Dimuat", "Silakan coba kembali beberapa saat lagi.");
    }
  }

  function inisialisasi() {
    const params = new URLSearchParams(window.location.search);
    const awal = params.get("jenis") === "kepanitiaan" ? "kepanitiaan" : "oprec";

    document.getElementById("tab-hasil-oprec")?.addEventListener("click", () => muatPengumuman("oprec"));
    document.getElementById("tab-hasil-panitia")?.addEventListener("click", () => muatPengumuman("kepanitiaan"));
    document.getElementById("form-cari-hasil")?.addEventListener("submit", (e) => {
      e.preventDefault();
      renderTabelHasil();
    });
    document.getElementById("cari_hasil_kata")?.addEventListener("input", renderTabelHasil);
    document.getElementById("filter_hasil_status")?.addEventListener("change", renderTabelHasil);
    document.getElementById("filter_hasil_kegiatan")?.addEventListener("change", renderTabelHasil);

    void muatPengumuman(awal);
  }

  global.HimpalubiPengumumanOprec = { ...pureApi, inisialisasi, muatPengumuman };
})(typeof globalThis !== "undefined" ? globalThis : this);
