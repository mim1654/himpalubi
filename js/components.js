// =========================================================
// HIMPALUBI: Komponen Header & Footer Bersama
// Memuat partials/header.html dan partials/footer.html ke slot
// serta menangani interaktivitas navbar, dropdown, dan aksesibilitas.
// =========================================================

// Halaman 404 bisa dibuka dari alamat bertingkat (mis. /himpalubi/a/b), jadi jalur relatif
// harus diawali alamat dasar situs (atribut data-base pada <body>).
function perbaikiJalurRelatif(root) {
  const base = document.body.dataset.base;
  if (!base || !root) return;
  root.querySelectorAll("[href],[src],[srcset]").forEach((el) => {
    ["href", "src", "srcset"].forEach((attr) => {
      const v = el.getAttribute(attr);
      if (v && !/^(https?:|mailto:|tel:|data:|#|\/)/i.test(v)) el.setAttribute(attr, base + v);
    });
  });
}

async function muatKomponen() {
  const BASE = document.body.dataset.base || "";
  const headerSlot = document.getElementById("site-header-slot");
  const footerSlot = document.getElementById("site-footer-slot");

  if (headerSlot) {
    try {
      const res = await fetch(BASE + "partials/header.html?v=6.5");
      if (res.ok) {
        headerSlot.innerHTML = await res.text();
        perbaikiJalurRelatif(headerSlot);
        tandaiMenuAktif();
        pasangHamburger();
        pasangDropdown();
        pasangTickerKontrol();
        pasangScrollHeader();
        if (typeof pasangPencarian === "function") pasangPencarian("tombol-search");
        if (typeof muatTickerBerjalan === "function") muatTickerBerjalan();
        if (typeof sinkronTautanOprec === "function") sinkronTautanOprec();
        if (typeof sinkronMenuPendaftaran === "function") sinkronMenuPendaftaran();
      }
    } catch (e) {
      console.error("Gagal memuat header", e);
    }
  }

  if (footerSlot) {
    try {
      const res = await fetch(BASE + "partials/footer.html?v=6.3");
      if (res.ok) {
        footerSlot.innerHTML = await res.text();
        perbaikiJalurRelatif(footerSlot);
        const elTahun = document.getElementById("tahun");
        if (elTahun) elTahun.textContent = new Date().getFullYear();
        if (typeof muatPengaturanFooter === "function") muatPengaturanFooter();
        if (typeof muatJaringanKampus === "function") muatJaringanKampus();
      }
    } catch (e) {
      console.error("Gagal memuat footer", e);
    }
  }
}

function tandaiMenuAktif() {
  const halaman = document.body.dataset.page;
  if (!halaman) return;

  // 1. Desktop Nav Items (gaya pill untuk Navbar Kapsul Mengambang)
  const linkDesktop = document.querySelector(`.main-nav-container > a[data-page="${halaman}"]`);
  if (linkDesktop) {
    linkDesktop.setAttribute("aria-current", "page");
    linkDesktop.classList.add("is-active");
  }

  // Tandai tautan aktif di dalam dropdown
  const linkSub = document.querySelector(`.nav-capsule__dropdown a[data-page="${halaman}"]`);
  if (linkSub) {
    linkSub.setAttribute("aria-current", "page");
    linkSub.classList.add("is-active");
  }

  // Tandai kelompok navigasi yang menaungi halaman saat ini.
  if (["tentang", "struktur", "program-kerja", "kampus", "hmps"].includes(halaman)) {
    const btnTentang = document.getElementById("btn-dropdown-tentang");
    if (btnTentang) {
      btnTentang.classList.add("is-active");
    }
  }
  if (["kegiatan", "lomba", "galeri"].includes(halaman)) {
    const btnKegiatan = document.getElementById("btn-dropdown-kegiatan");
    if (btnKegiatan) {
      btnKegiatan.classList.add("is-active");
    }
  }
  if (["pendaftaran", "oprec-pengurus", "pendaftaran-kepanitiaan"].includes(halaman)) {
    const btnDaftar = document.getElementById("btn-dropdown-pendaftaran");
    if (btnDaftar) {
      btnDaftar.classList.add("is-active");
    }
    const linkDaftarLangsung = document.getElementById("nav-link-pendaftaran-langsung");
    if (linkDaftarLangsung) {
      linkDaftarLangsung.classList.add("is-active");
      if (halaman === "pendaftaran") linkDaftarLangsung.setAttribute("aria-current", "page");
    }
  }

  // 2. Mobile Drawer Nav Items
  const linkMobile = document.querySelector(`#mobile-nav-panel a[data-page="${halaman}"]`);
  if (linkMobile) {
    linkMobile.setAttribute("aria-current", "page");
    linkMobile.classList.add("is-active");
    const parentGroup = linkMobile.closest(".nav-capsule__mobile-group");
    if (parentGroup) {
      parentGroup.querySelector(".nav-capsule__mobile-trigger")?.classList.add("is-active");
    }
  }

  // 3. Mobile Bottom Nav Items
  const linkBottom = document.querySelector(`.bottom-nav-item[data-page="${halaman}"]`);
  if (linkBottom) {
    linkBottom.setAttribute("aria-current", "page");
    linkBottom.classList.remove("text-secondary");
    linkBottom.classList.add("text-primary-container", "font-semibold");
    const icon = linkBottom.querySelector(".material-symbols-outlined");
    if (icon) icon.classList.add("icon-fill");
  }
}

function pasangHamburger() {
  const tombol = document.getElementById("tombol-menu");
  const panel = document.getElementById("mobile-nav-panel");
  const icon = document.getElementById("mobile-menu-icon");
  if (!tombol || !panel) return;

  const akordionTriggers = [...panel.querySelectorAll("[data-mobile-accordion]")];

  function tutupSemuaAkordion(kecualiId = "") {
    akordionTriggers.forEach((btn) => {
      const targetId = btn.getAttribute("data-mobile-accordion") || "";
      if (targetId === kecualiId) return;
      btn.setAttribute("aria-expanded", "false");
      const sub = document.getElementById(targetId);
      if (sub) sub.hidden = true;
      btn.closest(".nav-capsule__mobile-group")?.classList.remove("is-open");
    });
  }

  akordionTriggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-mobile-accordion") || "";
      const sub = document.getElementById(targetId);
      if (!sub) return;
      const akanBuka = btn.getAttribute("aria-expanded") !== "true";
      tutupSemuaAkordion(akanBuka ? targetId : "");
      btn.setAttribute("aria-expanded", String(akanBuka));
      sub.hidden = !akanBuka;
      btn.closest(".nav-capsule__mobile-group")?.classList.toggle("is-open", akanBuka);
    });
  });

  // Saat menu terbuka: halaman di belakangnya tidak ikut ter-scroll, fokus pindah ke menu.
  function kunciScroll(aktif) {
    document.body.style.overflow = aktif ? "hidden" : "";
  }

  function toggle() {
    const isHidden = panel.classList.toggle("hidden");
    tombol.setAttribute("aria-expanded", !isHidden);
    if (icon) icon.textContent = isHidden ? "menu" : "close";
    kunciScroll(!isHidden);
    if (isHidden) {
      tutupSemuaAkordion();
    } else {
      const pertama = panel.querySelector("a, button");
      if (pertama) pertama.focus({ preventScroll: true });
    }
  }

  function tutup() {
    panel.classList.add("hidden");
    tombol.setAttribute("aria-expanded", "false");
    if (icon) icon.textContent = "menu";
    kunciScroll(false);
    tutupSemuaAkordion();
  }

  // Layar melebar ke mode desktop: tutup menu mobile agar scroll tidak terkunci.
  window.addEventListener("resize", () => {
    if (window.matchMedia("(min-width: 1280px)").matches && !panel.classList.contains("hidden")) tutup();
  });

  tombol.addEventListener("click", (e) => {
    e.stopPropagation();
    toggle();
  });

  // Pilih tautan lalu tutup panel agar halaman tujuan tidak tertutup menu.
  panel.querySelectorAll("a[href]").forEach(link => link.addEventListener("click", tutup));

  // Klik di luar menutup panel mobile
  document.addEventListener("click", (e) => {
    if (!panel.contains(e.target) && !tombol.contains(e.target)) {
      tutup();
    }
  });

  // Tombol Escape menutup panel
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.classList.contains("hidden")) {
      tutup();
      tombol.focus();
    }
  });
}

function pasangDropdown() {
  const semuaDropdown = [...document.querySelectorAll(".has-dropdown")];
  semuaDropdown.forEach(dropdown => {
    const tombol = dropdown.querySelector(".dropdown-toggle");
    const wrapper = dropdown.querySelector(".dropdown-menu-wrapper");
    if (!tombol || !wrapper) return;

    function buka() {
      semuaDropdown.forEach(lain => {
        if (lain !== dropdown) {
          lain.querySelector(".dropdown-menu-wrapper")?.classList.add("hidden");
          lain.querySelector(".dropdown-toggle")?.setAttribute("aria-expanded", "false");
        }
      });
      wrapper.classList.remove("hidden");
      tombol.setAttribute("aria-expanded", "true");
    }
    function tutup(kembalikanFokus) {
      wrapper.classList.add("hidden");
      tombol.setAttribute("aria-expanded", "false");
      if (kembalikanFokus) tombol.focus();
    }

    tombol.addEventListener("click", event => {
      event.stopPropagation();
      if (tombol.getAttribute("aria-expanded") === "true") tutup(false);
      else buka();
    });
    document.addEventListener("click", event => {
      if (!dropdown.contains(event.target)) tutup(false);
    });
    dropdown.addEventListener("keydown", event => {
      if (event.key === "Escape") tutup(true);
    });
    dropdown.addEventListener("focusout", event => {
      if (!dropdown.contains(event.relatedTarget)) tutup(false);
    });
  });
}

function pasangTickerKontrol() {
  const bar = document.getElementById("ticker-bar");
  const tombolTutup = document.getElementById("tombol-tutup-warta");
  if (!bar) return;

  let sudahDitutup = false;
  try {
    sessionStorage.removeItem("himpalubi_warta_tutup");
    sudahDitutup = sessionStorage.getItem("himpalubi_warta_ditutup") === "1";
  } catch (_) {}

  if (sudahDitutup) {
    bar.hidden = true;
    bar.dataset.dismissed = "1";
    document.body.classList.remove("has-warta");
  } else {
    bar.hidden = false;
    delete bar.dataset.dismissed;
    document.body.classList.add("has-warta");
  }

  if (tombolTutup) {
    tombolTutup.addEventListener("click", () => {
      bar.hidden = true;
      bar.dataset.dismissed = "1";
      document.body.classList.remove("has-warta");
      try {
        sessionStorage.setItem("himpalubi_warta_ditutup", "1");
      } catch (_) {}
    });
  }
}

function pasangScrollHeader() {
  const header = document.querySelector(".site-header");
  if (!header || header.dataset.scrollTerpasang === "1") return;
  header.dataset.scrollTerpasang = "1";
  const perbarui = () => {
    header.classList.toggle("site-header--scrolled", window.scrollY > 24);
  };
  perbarui();
  window.addEventListener("scroll", perbarui, { passive: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", muatKomponen);
} else {
  muatKomponen();
}

// ================= Hero halaman: nama halaman dalam huruf Braille =================
// Dekorasi pelengkap: tanpa JS, hero tetap utuh. Titik dirender dari atribut data-braille.
(function pasangBrailleHero() {
  const POLA = {
    a: [1], b: [1, 2], c: [1, 4], d: [1, 4, 5], e: [1, 5], f: [1, 2, 4], g: [1, 2, 4, 5],
    h: [1, 2, 5], i: [2, 4], j: [2, 4, 5], k: [1, 3], l: [1, 2, 3], m: [1, 3, 4],
    n: [1, 3, 4, 5], o: [1, 3, 5], p: [1, 2, 3, 4], q: [1, 2, 3, 4, 5], r: [1, 2, 3, 5],
    s: [2, 3, 4], t: [2, 3, 4, 5], u: [1, 3, 6], v: [1, 2, 3, 6], w: [2, 4, 5, 6],
    x: [1, 3, 4, 6], y: [1, 3, 4, 5, 6], z: [1, 3, 5, 6]
  };
  function render() {
    document.querySelectorAll("[data-braille]").forEach((el) => {
      const kata = (el.getAttribute("data-braille") || "").toLowerCase().replace(/[^a-z]/g, "");
      if (!kata || el.querySelector(".braille__cells")) return;
      let urut = 0;
      const sel = kata.split("").map((huruf) => {
        const aktif = POLA[huruf] || [];
        let dots = "";
        // grid mengalir per kolom: titik 1,2,3 (kiri) lalu 4,5,6 (kanan)
        for (let d = 1; d <= 6; d++) {
          const on = aktif.indexOf(d) !== -1;
          dots += `<span class="braille__dot${on ? " is-on" : ""}"${on ? ` style="--i:${urut++}"` : ""}></span>`;
        }
        return `<span class="braille__cell">${dots}</span>`;
      }).join("");
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", `Kata "${kata}" dalam huruf Braille`);
      el.innerHTML = `<div class="braille__cells" aria-hidden="true">${sel}</div>` +
        `<figcaption class="braille__caption" aria-hidden="true">Ditulis dalam huruf Braille: <strong>${kata}</strong></figcaption>`;
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
