// ================= UTIL BERSAMA =================
function setAdminLoadingState(el, markup, label = "Sedang memuat data") {
  if (!el) return;
  el.dataset.feedbackState = "loading"; el.setAttribute("aria-busy", "true"); el.setAttribute("aria-label", label); el.innerHTML = markup;
  if (!document.body.dataset.adminFeedbackObserver) {
    document.body.dataset.adminFeedbackObserver = "aktif";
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
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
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
function idJsAman(val) {
  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.idAtributAman === "function") {
    return HimpalubiHelpers.idAtributAman(val);
  }
  const s = String(val === null || val === undefined ? "" : val).trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(s) ? s : "";
}

// Editor format tebal visual untuk formulir Berita dan Kegiatan.
const TAG_BLOK_EDITOR_TEBAL = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "BLOCKQUOTE", "SECTION", "ARTICLE"]);
const TAG_ABAI_EDITOR_TEBAL = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "IFRAME", "OBJECT", "EMBED"]);

function formatTeksTebalDocx(teks) {
  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.formatTeksDenganTebalHtml === "function") {
    return HimpalubiHelpers.formatTeksDenganTebalHtml(teks, escapeHtml, "");
  }
  return escapeHtml(teks || "").replace(/\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g, (penuh, isi) => (isi && isi.trim() ? `<strong>${isi}</strong>` : penuh));
}

function _susunBarisTebalFallback(tokens) {
  const gabung = [];
  for (const item of tokens || []) {
    const teks = String(item?.text ?? "").replace(/\u200B/g, "").replace(/\u00A0/g, " ");
    if (!teks) continue;
    const bold = Boolean(item?.bold);
    const akhir = gabung[gabung.length - 1];
    if (akhir && akhir.bold === bold) akhir.text += teks;
    else gabung.push({ text: teks, bold });
  }
  return gabung.map(({ text, bold }) => {
    if (!bold) return text;
    const m = /^([ \t]*)([\s\S]*?)([ \t]*)$/.exec(text);
    let isi = m ? m[2] : text;
    while (isi.length > 4 && isi.startsWith("**") && isi.endsWith("**") && !isi.slice(2, -2).includes("**")) {
      isi = isi.slice(2, -2);
    }
    isi = isi.trim();
    return m && isi ? `${m[1]}**${isi}**${m[3]}` : text;
  }).join("");
}

function _teksKeHtmlEditor(teks) {
  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.teksKeHtmlEditorTebal === "function") {
    return HimpalubiHelpers.teksKeHtmlEditorTebal(teks, escapeHtml);
  }
  const bersih = String(teks || "").replace(/\r\n?/g, "\n");
  if (!bersih.trim()) return "";
  return bersih.split(/\n+/).filter((p) => p.trim() !== "")
    .map((p) => `<p>${formatTeksTebalDocx(p)}</p>`)
    .join("");
}

function _serializeNodeEditorTebal(root) {
  if (!root) return "";
  const susun = (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.susunBarisTebalDariToken === "function")
    ? HimpalubiHelpers.susunBarisTebalDariToken
    : _susunBarisTebalFallback;
  const barisList = [];
  let barisAktif = [];

  const tutupBaris = () => {
    barisList.push(susun(barisAktif));
    barisAktif = [];
  };

  const telusuri = (node, dalamBold) => {
    if (!node) return;
    if (node.nodeType === 3) {
      barisAktif.push({ text: node.nodeValue || "", bold: dalamBold });
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toUpperCase();
    if (TAG_ABAI_EDITOR_TEBAL.has(tag)) return;
    if (tag === "BR") {
      tutupBaris();
      return;
    }

    const fw = (node.style && node.style.fontWeight ? String(node.style.fontWeight) : "").trim().toLowerCase();
    const fwNum = parseInt(fw, 10);
    let boldBerikut = dalamBold;
    if (tag === "STRONG" || tag === "B" || fw === "bold" || fw === "bolder" || (!isNaN(fwNum) && fwNum >= 600)) {
      boldBerikut = true;
    } else if (fw === "normal" || (!isNaN(fwNum) && fwNum > 0 && fwNum < 600)) {
      boldBerikut = false;
    }

    if (TAG_BLOK_EDITOR_TEBAL.has(tag)) {
      if (barisAktif.length > 0) tutupBaris();
      const anak = Array.from(node.childNodes);
      if (anak.length === 1 && anak[0].nodeName === "BR") return;
      anak.forEach((child, idx) => {
        // Abaikan <br> penutup otomatis browser di akhir blok teks.
        if (idx === anak.length - 1 && child.nodeName === "BR" && barisAktif.length > 0) return;
        telusuri(child, boldBerikut);
      });
      if (barisAktif.length > 0) tutupBaris();
      return;
    }

    Array.from(node.childNodes).forEach((child) => telusuri(child, boldBerikut));
  };

  Array.from(root.childNodes).forEach((child) => telusuri(child, false));
  if (barisAktif.length > 0) tutupBaris();

  const gabung = barisList
    .map((b) => b.replace(/[ \t]+$/g, ""))
    .filter((b) => b.trim() !== "")
    .join("\n\n");

  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.normalisasiPenandaTebal === "function") {
    return HimpalubiHelpers.normalisasiPenandaTebal(gabung);
  }
  return gabung;
}

function _nodeDiDalamTebal(node, batas) {
  let cur = node && node.nodeType === 3 ? node.parentElement : node;
  while (cur && cur !== batas) {
    const tag = (cur.tagName || "").toUpperCase();
    const fw = (cur.style && cur.style.fontWeight ? String(cur.style.fontWeight) : "").trim().toLowerCase();
    const fwNum = parseInt(fw, 10);
    if (tag === "STRONG" || tag === "B" || fw === "bold" || fw === "bolder" || (!isNaN(fwNum) && fwNum >= 600)) return true;
    if (fw === "normal" || (!isNaN(fwNum) && fwNum > 0 && fwNum < 600)) return false;
    cur = cur.parentElement;
  }
  return false;
}

function sinkronkanEditorDariTextarea(textarea) {
  if (textarea && typeof textarea._sinkronDariNilai === "function") {
    textarea._sinkronDariNilai();
  }
}

function sinkronkanTextareaDariEditor(textarea) {
  if (textarea && typeof textarea._sinkronKeNilai === "function") {
    textarea._sinkronKeNilai();
  }
}

function fokuskanEditorTebal(textarea) {
  if (!textarea) return;
  if (textarea._editorTebal) textarea._editorTebal.focus();
  else textarea.focus();
}

function _bungkusSeleksiRangeFallback(editor) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  if (range.collapsed || !editor.contains(range.commonAncestorContainer)) return;
  const frag = range.extractContents();
  const strong = document.createElement("strong");
  strong.appendChild(frag);
  range.insertNode(strong);
  const baru = document.createRange();
  baru.selectNodeContents(strong);
  sel.removeAllRanges();
  sel.addRange(baru);
}

function _bersihkanZwspNode(editor, pertahankanNodeAktif = null) {
  if (!editor) return;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  const daftar = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue && node.nodeValue.includes("\u200B")) daftar.push(node);
  }
  const sel = window.getSelection();
  daftar.forEach((n) => {
    const val = n.nodeValue || "";
    if (n === pertahankanNodeAktif && val === "\u200B") return;
    const caretDiSini = sel && sel.rangeCount > 0 && sel.isCollapsed && sel.anchorNode === n;
    const offsetLama = caretDiSini ? sel.anchorOffset : 0;
    const sebelumCaret = caretDiSini ? val.slice(0, offsetLama).replace(/\u200B/g, "").length : 0;
    const bersih = val.replace(/\u200B/g, "");
    if (!bersih) {
      n.parentNode?.removeChild(n);
      return;
    }
    n.nodeValue = bersih;
    if (caretDiSini) {
      const r = document.createRange();
      r.setStart(n, Math.min(sebelumCaret, bersih.length));
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  });
}

function _konversiTandaTebalDiNodeTeks(textNode, batas, sisipkanPenandaAkhir = true) {
  if (!textNode || textNode.nodeType !== 3 || !textNode.parentNode) return null;
  const teks = textNode.nodeValue || "";
  if (!teks.includes("**")) return null;
  const regex = /\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g;
  const cocok = regex.exec(teks);
  if (!cocok || !cocok[1] || !cocok[1].trim()) return null;

  const sudahTebal = _nodeDiDalamTebal(textNode, batas);
  const sebelum = teks.slice(0, cocok.index);
  const isi = cocok[1];
  const sesudah = teks.slice(cocok.index + cocok[0].length);
  const induk = textNode.parentNode;
  const frag = document.createDocumentFragment();

  const nodeSebelum = sebelum ? document.createTextNode(sebelum) : null;
  if (nodeSebelum) frag.appendChild(nodeSebelum);

  let nodeHasil;
  if (sudahTebal) {
    nodeHasil = document.createTextNode(isi);
    frag.appendChild(nodeHasil);
  } else {
    const strong = document.createElement("strong");
    strong.textContent = isi;
    frag.appendChild(strong);
    nodeHasil = strong;
  }

  let nodeSesudah = null;
  if (sesudah) {
    nodeSesudah = document.createTextNode(sesudah);
    frag.appendChild(nodeSesudah);
  } else if (!sudahTebal && sisipkanPenandaAkhir) {
    // Penanda nol-lebar menjaga kursor tetap di luar <strong> saat pengguna lanjut mengetik.
    nodeSesudah = document.createTextNode("\u200B");
    frag.appendChild(nodeSesudah);
  }

  induk.replaceChild(frag, textNode);
  return {
    nodeSebelum,
    nodeHasil,
    nodeSesudah,
    isiPanjang: isi.length,
    indeksAwal: cocok.index,
    indeksAkhir: cocok.index + cocok[0].length,
  };
}

function _konversiSemuaPenandaTebal(editor, jagaKursor = false, sisipkanPenandaAkhir = true) {
  if (!editor) return [];
  const sel = jagaKursor ? window.getSelection() : null;
  const caretAktif = sel && sel.rangeCount > 0 && sel.isCollapsed ? { node: sel.anchorNode, offset: sel.anchorOffset } : null;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  const daftar = [];
  let n;
  while ((n = walker.nextNode())) {
    if (n.nodeValue && n.nodeValue.includes("**")) daftar.push(n);
  }
  const hasil = [];
  daftar.forEach((awal) => {
    let target = awal;
    let guard = 0;
    while (target && target.parentNode && guard < 50) {
      guard += 1;
      const offsetSekarang = caretAktif && caretAktif.node === target ? caretAktif.offset : null;
      const res = _konversiTandaTebalDiNodeTeks(target, editor, sisipkanPenandaAkhir);
      if (!res) break;
      hasil.push(res);
      if (offsetSekarang !== null && caretAktif) {
        if (offsetSekarang < res.indeksAwal && res.nodeSebelum) {
          caretAktif.node = res.nodeSebelum;
          caretAktif.offset = offsetSekarang;
        } else if (offsetSekarang >= res.indeksAkhir && res.nodeSesudah) {
          caretAktif.node = res.nodeSesudah;
          caretAktif.offset = res.nodeSesudah.nodeValue === "\u200B" ? 1 : offsetSekarang - res.indeksAkhir;
        } else {
          const teksDalam = res.nodeHasil.nodeType === 3 ? res.nodeHasil : res.nodeHasil.firstChild;
          if (teksDalam && teksDalam.nodeType === 3) {
            caretAktif.node = teksDalam;
            caretAktif.offset = Math.max(0, Math.min(res.isiPanjang, offsetSekarang - res.indeksAwal - 2));
          }
        }
      }
      target = res.nodeSesudah && res.nodeSesudah.nodeValue !== "\u200B" ? res.nodeSesudah : null;
    }
  });
  if (hasil.length > 0 && caretAktif && sel && caretAktif.node && editor.contains(caretAktif.node)) {
    const r = document.createRange();
    const maks = caretAktif.node.nodeType === 3 ? caretAktif.node.nodeValue.length : caretAktif.node.childNodes.length;
    r.setStart(caretAktif.node, Math.max(0, Math.min(caretAktif.offset, maks)));
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  return hasil;
}

function pasangToolbarTebalSemua() {
  document.querySelectorAll("textarea[data-format-tebal]").forEach((textarea) => {
    if (textarea.dataset.toolbarTebalTerpasang === "1") return;
    textarea.dataset.toolbarTebalTerpasang = "1";

    const wajibAsli = textarea.hasAttribute("required");
    if (wajibAsli) textarea.dataset.wajibIsi = "1";

    const wrap = document.createElement("div");
    wrap.className = "editor-tebal-wrap";

    const bar = document.createElement("div");
    bar.className = "editor-tebal-toolbar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Pemformatan teks");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "editor-tebal-btn";
    btn.title = "Tebalkan teks pilihan (Ctrl+B)";
    btn.setAttribute("aria-label", "Tebal");
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML = `<span class="material-symbols-outlined" aria-hidden="true">format_bold</span><span>Tebal</span>`;

    const hint = document.createElement("span");
    hint.className = "editor-tebal-hint";
    hint.innerHTML = `Blok teks lalu klik <strong>Tebal</strong> (Ctrl+B)`;

    bar.append(btn, hint);

    const editor = document.createElement("div");
    editor.className = "editor-tebal-area";
    editor.contentEditable = "true";
    editor.spellcheck = true;
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-multiline", "true");
    if (wajibAsli) editor.setAttribute("aria-required", "true");
    if (textarea.id) editor.id = `editor-${textarea.id}`;
    editor.dataset.placeholder = textarea.getAttribute("placeholder") || "Tuliskan isi konten...";

    if (textarea.id) {
      const label = document.querySelector(`label[for="${textarea.id}"]`);
      if (label) {
        if (!label.id) label.id = `label-${textarea.id}`;
        editor.setAttribute("aria-labelledby", label.id);
        label.addEventListener("click", (e) => {
          e.preventDefault();
          editor.focus();
        });
      }
    }

    wrap.append(bar, editor);
    textarea.parentNode?.insertBefore(wrap, textarea);

    textarea.hidden = true;
    textarea.classList.add("hidden");
    textarea.tabIndex = -1;
    textarea.removeAttribute("required");
    textarea.setAttribute("aria-hidden", "true");
    textarea._editorTebal = editor;

    let savedRange = null;
    let rangeSaatTekan = null;

    const perbaruiPlaceholder = () => {
      editor.classList.toggle("kosong", _serializeNodeEditorTebal(editor).trim() === "");
    };

    const simpanSeleksi = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) {
        savedRange = range.cloneRange();
      }
    };

    const perbaruiStatusTombol = () => {
      const sel = window.getSelection();
      const diDalam = document.activeElement === editor || (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer));
      if (!diDalam) {
        btn.setAttribute("aria-pressed", "false");
        btn.classList.remove("aktif");
        return;
      }
      let aktif = false;
      try {
        aktif = document.queryCommandState("bold");
      } catch (_) {
        if (sel && sel.rangeCount > 0) aktif = _nodeDiDalamTebal(sel.anchorNode, editor);
      }
      btn.setAttribute("aria-pressed", aktif ? "true" : "false");
      btn.classList.toggle("aktif", aktif);
    };

    const sinkronKeTextarea = (picuEvent = false) => {
      const nilaiBaru = _serializeNodeEditorTebal(editor);
      if (textarea.value !== nilaiBaru) {
        textarea.value = nilaiBaru;
        if (picuEvent) textarea.dispatchEvent(new Event("input", { bubbles: true }));
      }
      perbaruiPlaceholder();
    };

    const sinkronDariTextarea = () => {
      editor.innerHTML = _teksKeHtmlEditor(textarea.value);
      savedRange = null;
      rangeSaatTekan = null;
      perbaruiPlaceholder();
      perbaruiStatusTombol();
    };

    textarea._sinkronKeNilai = () => sinkronKeTextarea(false);
    textarea._sinkronDariNilai = sinkronDariTextarea;

    const tempatkanKursorAkhir = () => {
      const sel = window.getSelection();
      if (!sel) return;
      if (editor.childNodes.length === 0) {
        editor.innerHTML = "<p><br></p>";
      }
      const range = document.createRange();
      const target = editor.lastElementChild || editor;
      if (target.childNodes.length === 1 && target.firstChild.nodeName === "BR") {
        range.setStart(target, 0);
      } else {
        range.selectNodeContents(target);
        range.collapse(false);
      }
      sel.removeAllRanges();
      sel.addRange(range);
      savedRange = range.cloneRange();
    };

    const pulihkanSeleksi = (kandidat) => {
      const sel = window.getSelection();
      if (!sel) return;
      const pakai = kandidat && editor.contains(kandidat.commonAncestorContainer) ? kandidat : savedRange;
      if (pakai && editor.contains(pakai.commonAncestorContainer)) {
        try {
          sel.removeAllRanges();
          sel.addRange(pakai);
          return;
        } catch (_) {}
      }
      if (sel.rangeCount === 0 || !editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        tempatkanKursorAkhir();
      }
    };

    const toggleTebal = (kandidatRange = null) => {
      if (textarea.disabled) return;
      editor.focus();
      try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (_) {}
      const sel = window.getSelection();
      const sedangDiDalam = sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer);
      const punyaSeleksiAktif = sedangDiDalam && !sel.getRangeAt(0).collapsed;
      if (!punyaSeleksiAktif) {
        if (kandidatRange || (savedRange && !savedRange.collapsed)) {
          pulihkanSeleksi(kandidatRange);
        } else if (!sedangDiDalam) {
          pulihkanSeleksi(null);
        } else if (editor.childNodes.length === 0) {
          tempatkanKursorAkhir();
        }
      }

      const teksTerpilih = sel && sel.rangeCount > 0 ? sel.toString() : "";
      if (teksTerpilih.includes("**")) {
        const diubah = _konversiSemuaPenandaTebal(editor, false, true);
        if (diubah.length > 0 && sel) {
          const terakhir = diubah[diubah.length - 1];
          const r = document.createRange();
          r.selectNodeContents(terakhir.nodeHasil);
          sel.removeAllRanges();
          sel.addRange(r);
          simpanSeleksi();
          sinkronKeTextarea(true);
          perbaruiStatusTombol();
          return;
        }
      }

      let berhasil = false;
      try {
        berhasil = document.execCommand("bold", false, null);
      } catch (_) {}
      if (!berhasil) {
        _bungkusSeleksiRangeFallback(editor);
      }

      simpanSeleksi();
      sinkronKeTextarea(true);
      perbaruiStatusTombol();
    };

    const ambilSeleksiUntukTombol = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        return sel.getRangeAt(0).cloneRange();
      }
      return savedRange ? savedRange.cloneRange() : null;
    };

    // Simpan seleksi sebelum fokus berpindah saat tombol ditekan (desktop dan ponsel).
    btn.addEventListener("pointerdown", () => {
      rangeSaatTekan = ambilSeleksiUntukTombol();
    });
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      rangeSaatTekan = ambilSeleksiUntukTombol();
    });
    btn.addEventListener("click", () => {
      const kandidat = rangeSaatTekan;
      rangeSaatTekan = null;
      toggleTebal(kandidat);
    });

    editor.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || "").toLowerCase() === "b") {
        e.preventDefault();
        toggleTebal(null);
        return;
      }
      if (e.key === "Backspace") {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.isCollapsed && sel.anchorNode && sel.anchorNode.nodeType === 3) {
          const n = sel.anchorNode;
          if (n.nodeValue === "\u200B" && sel.anchorOffset === 1 && n.previousSibling) {
            const prev = n.previousSibling;
            n.parentNode?.removeChild(n);
            const r = document.createRange();
            if (prev.nodeType === 3) {
              r.setStart(prev, prev.nodeValue.length);
            } else {
              r.selectNodeContents(prev);
              r.collapse(false);
            }
            sel.removeAllRanges();
            sel.addRange(r);
          }
        }
      }
    });

    const prosesInputEditor = (sedangKomposisi = false) => {
      if (!sedangKomposisi) {
        _konversiSemuaPenandaTebal(editor, true, true);
        const sel = window.getSelection();
        const aktif = sel && sel.rangeCount > 0 && sel.isCollapsed ? sel.anchorNode : null;
        _bersihkanZwspNode(editor, aktif);
      }
      simpanSeleksi();
      sinkronKeTextarea(true);
      perbaruiStatusTombol();
    };

    editor.addEventListener("input", (e) => {
      prosesInputEditor(Boolean(e && e.isComposing));
    });
    editor.addEventListener("compositionend", () => {
      prosesInputEditor(false);
    });

    editor.addEventListener("paste", (e) => {
      e.preventDefault();
      const dt = e.clipboardData || window.clipboardData;
      const htmlPaste = dt ? dt.getData("text/html") : "";
      const textPaste = dt ? dt.getData("text/plain") : "";
      let sumber = "";
      if (htmlPaste) {
        try {
          const doc = new DOMParser().parseFromString(htmlPaste, "text/html");
          sumber = _serializeNodeEditorTebal(doc.body);
        } catch (_) {}
      }
      if (!sumber && textPaste) {
        sumber = textPaste.replace(/\r\n?/g, "\n");
      }
      const baris = sumber.split(/\n+/).map((b) => b.replace(/[ \t]+$/g, "")).filter((b) => b.trim() !== "");
      if (baris.length === 0) return;
      const htmlAman = baris.map((b) => formatTeksTebalDocx(b)).join("<br><br>");
      let tersisip = false;
      try {
        tersisip = document.execCommand("insertHTML", false, htmlAman);
      } catch (_) {}
      if (!tersisip) {
        try { document.execCommand("insertText", false, baris.join("\n\n")); } catch (_) {}
      }
      _konversiSemuaPenandaTebal(editor, true, true);
      simpanSeleksi();
      sinkronKeTextarea(true);
      perbaruiStatusTombol();
    });

    ["keyup", "mouseup", "touchend", "focus"].forEach((ev) => {
      editor.addEventListener(ev, () => {
        simpanSeleksi();
        perbaruiStatusTombol();
      });
    });

    editor.addEventListener("blur", () => {
      _konversiSemuaPenandaTebal(editor, false, false);
      _bersihkanZwspNode(editor, null);
      sinkronKeTextarea(false);
    });

    document.addEventListener("selectionchange", () => {
      simpanSeleksi();
      perbaruiStatusTombol();
    });

    if (textarea.form) {
      textarea.form.addEventListener("submit", () => sinkronKeTextarea(false), true);
      textarea.form.addEventListener("reset", () => setTimeout(sinkronDariTextarea, 0));
    }

    sinkronDariTextarea();
  });
}

// ================= TOAST NOTIFIKASI POPUP (FLOATING TOAST) =================
function tampilkanToast(pesan, jenis = "sukses") {
  let wrap = document.getElementById("admin-toast-container");
  if (!wrap) { wrap = document.createElement("div"); wrap.id = "admin-toast-container"; wrap.className = "fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"; wrap.setAttribute("aria-label", "Notifikasi admin"); document.body.appendChild(wrap); }
  const kode = String(jenis || "sukses").toLowerCase(); const isGagal = ["gagal", "error"].includes(kode); const isInfo = ["info", "informasi"].includes(kode);
  const status = isGagal ? "error" : isInfo ? "info" : "success"; const iconName = isGagal ? "error" : isInfo ? "info" : "check_circle";
  const iconColor = isGagal ? "text-error bg-error-container" : isInfo ? "text-blue-700 bg-blue-100" : "text-emerald-700 bg-emerald-100"; const borderColor = isGagal ? "border-error/20" : isInfo ? "border-blue-500/20" : "border-emerald-500/20";
  const toast = document.createElement("div"); toast.className = `pointer-events-auto flex items-start gap-3 p-3.5 bg-surface-container-lowest text-on-surface rounded-2xl shadow-xl border ${borderColor} transition-all duration-300 transform translate-y-[-10px] opacity-0 select-none`;
  toast.dataset.feedbackState = status; toast.setAttribute("role", isGagal ? "alert" : "status"); toast.setAttribute("aria-live", isGagal ? "assertive" : "polite");
  toast.innerHTML = `
    <div class="w-8 h-8 rounded-xl ${iconColor} flex items-center justify-center flex-shrink-0 mt-0.5"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">${iconName}</span></div>
    <div class="min-w-0 flex-1 py-0.5"><p class="text-xs sm:text-sm font-semibold text-on-surface leading-tight">${isGagal ? "Perhatian" : isInfo ? "Informasi" : "Berhasil"}</p><p class="text-xs text-secondary mt-0.5 leading-snug">${escapeHtml(pesan)}</p></div>
    <button type="button" class="w-6 h-6 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-low flex items-center justify-center cursor-pointer transition-colors" aria-label="Tutup notifikasi"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">close</span></button>`;
  const tutup = () => { toast.classList.add("opacity-0", "translate-x-4"); setTimeout(() => toast.remove(), 250); };
  toast.querySelector("button")?.addEventListener("click", tutup); wrap.appendChild(toast);
  requestAnimationFrame(() => toast.classList.remove("translate-y-[-10px]", "opacity-0")); setTimeout(tutup, 3800);
}

// ================= UTIL: TOMBOL TOGGLE SANDI =================
function pasangTogglePassword(inputId, tombolId) {
  const input = document.getElementById(inputId);
  const tombol = document.getElementById(tombolId);
  if (!input || !tombol) return;
  tombol.addEventListener("click", () => {
    const kini = input.type === "password";
    input.type = kini ? "text" : "password";
    tombol.textContent = kini ? "Sembunyikan" : "Lihat";
  });
}

// ================= LOGIN =================
function pasangFormLogin(formId) {
  const form = document.getElementById(formId);
  if (!form) return;

  if (new URLSearchParams(window.location.search).get("akses") === "ditolak") {
    const pesanAwal = document.getElementById("pesan-login");
    if (pesanAwal) {
      pesanAwal.className = "form-message error";
      pesanAwal.textContent = "Akun ini tidak memiliki akses admin. Hubungi Admin Utama untuk mendapat undangan.";
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesanEl = document.getElementById("pesan-login");
    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true;
    tombol.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[18px]">progress_activity</span>
      <span>Memproses Masuk...</span>
    `;

    const { error } = await supabaseClient.auth.signInWithPassword({
      email: form.email.value.trim(),
      password: form.password.value,
    });

    tombol.disabled = false;
    tombol.innerHTML = `
      <span>Masuk ke Dashboard</span>
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
    `;

    if (error) {
      if (error.message && error.message.toLowerCase().includes("email not confirmed")) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Email belum dikonfirmasi. Cek kotak masuk atau spam untuk tautan konfirmasi Supabase.";
      } else {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Email atau kata sandi yang Anda masukkan salah.";
      }
      return;
    }
    window.location.href = "dashboard.html";
  });
}

function terjemahkanErrorOauthGoogle(pesan) {
  const s = String(pesan || "").toLowerCase();
  if (!s) return "Gagal masuk menggunakan Google. Silakan coba lagi.";
  if (s.includes("access_denied")) return "Proses masuk dengan Google dibatalkan.";
  if (s.includes("provider is not enabled") || s.includes("unsupported provider")) {
    return "Login Google belum diaktifkan di pengaturan Supabase (Authentication > Providers > Google).";
  }
  if (s.includes("redirect") && s.includes("not allowed")) {
    return "Alamat callback halaman ini belum didaftarkan di Redirect URLs Supabase.";
  }
  if (s.includes("code verifier") || s.includes("invalid_grant")) {
    return "Sesi autentikasi Google kedaluwarsa. Silakan klik tombol Masuk dengan Google sekali lagi.";
  }
  return "Gagal masuk menggunakan Google. Pastikan akun terdaftar sebagai admin lalu coba lagi.";
}

async function selesaikanSesiDariCallbackOauth(searchStr, hashStr) {
  const Helpers = window.HimpalubiHelpers;
  const payload = Helpers?.ekstrakPayloadCallbackOauth
    ? Helpers.ekstrakPayloadCallbackOauth(searchStr, hashStr)
    : { code: "", accessToken: "", refreshToken: "", error: "", errorDescription: "" };

  if (payload.error) {
    return { ok: false, session: null, pesan: terjemahkanErrorOauthGoogle(payload.errorDescription || payload.error) };
  }

  const { data: sesiAwal } = await supabaseClient.auth.getSession();
  if (sesiAwal?.session) {
    return { ok: true, session: sesiAwal.session, pesan: "" };
  }

  if (payload.code) {
    const { data, error } = await supabaseClient.auth.exchangeCodeForSession(payload.code);
    if (error || !data?.session) {
      return { ok: false, session: null, pesan: terjemahkanErrorOauthGoogle(error?.message) };
    }
    return { ok: true, session: data.session, pesan: "" };
  }

  if (payload.accessToken && payload.refreshToken) {
    const { data, error } = await supabaseClient.auth.setSession({
      access_token: payload.accessToken,
      refresh_token: payload.refreshToken,
    });
    if (error || !data?.session) {
      return { ok: false, session: null, pesan: terjemahkanErrorOauthGoogle(error?.message) };
    }
    return { ok: true, session: data.session, pesan: "" };
  }

  return { ok: false, session: null, pesan: "Respon autentikasi Google tidak lengkap. Silakan coba lagi." };
}

async function verifikasiAksesAdminDanMasuk(pesanEl) {
  const { data: sesiData } = await supabaseClient.auth.getSession();
  const user = sesiData?.session?.user;
  if (!user) {
    if (pesanEl) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Sesi Google tidak ditemukan. Silakan coba lagi.";
    }
    return false;
  }

  const { data: baris, error } = await supabaseClient
    .from("admin_users")
    .select("id")
    .eq("id", user.id)
    .limit(1);

  if (error) {
    if (pesanEl) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Tidak dapat memverifikasi hak akses admin ke server. Periksa koneksi lalu coba lagi.";
    }
    return false;
  }

  if (!baris || baris.length === 0) {
    await supabaseClient.auth.signOut();
    if (pesanEl) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Akun Google Anda belum terdaftar sebagai admin. Jika Anda sudah menerima undangan dari Admin Utama, aktifkan akun terlebih dahulu melalui halaman Daftar Admin.";
    }
    return false;
  }

  window.location.href = "dashboard.html";
  return true;
}

function mulaiOauthGoogle({ tombol, labelAsli, pesanEl, target = "login.html", onSessionSiap }) {
  const Helpers = window.HimpalubiHelpers;
  const redirectTo = Helpers?.buatUrlCallbackOauth
    ? Helpers.buatUrlCallbackOauth(window.location.href)
    : new URL("auth-callback.html", window.location.href).href;
  const dalamIframe = Helpers?.apakahDiDalamIframe ? Helpers.apakahDiDalamIframe(window) : (window.self !== window.top);

  const setTombolLoading = (aktif) => {
    if (!tombol) return;
    tombol.disabled = aktif;
    if (aktif) {
      tombol.innerHTML = `
        <span class="inline-block animate-spin material-symbols-outlined text-[18px]" aria-hidden="true">progress_activity</span>
        <span>Menghubungkan Google...</span>
      `;
    } else if (labelAsli) {
      tombol.innerHTML = labelAsli;
    }
  };

  const tampilPesanError = (teks) => {
    if (!pesanEl) return;
    pesanEl.className = "form-message error";
    pesanEl.textContent = teks;
  };

  try {
    sessionStorage.setItem("himpalubi_oauth_target", target === "daftar.html" ? "daftar.html" : "login.html");
  } catch (_) {}

  if (pesanEl) {
    pesanEl.className = "";
    pesanEl.textContent = "";
  }

  const lebar = 500;
  const tinggi = 640;
  const kiri = Math.max(0, Math.round((window.screen.width - lebar) / 2));
  const atas = Math.max(0, Math.round((window.screen.height - tinggi) / 2));
  const popup = window.open(
    "about:blank",
    "himpalubi_google_oauth",
    `width=${lebar},height=${tinggi},left=${kiri},top=${atas},resizable=yes,scrollbars=yes`
  );

  if (!popup || popup.closed) {
    if (dalamIframe) {
      tampilPesanError("Jendela masuk Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu klik tombol Google kembali.");
      return;
    }
    setTombolLoading(true);
    supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: { prompt: "select_account" },
      },
    }).then(({ error }) => {
      if (error) {
        setTombolLoading(false);
        tampilPesanError(terjemahkanErrorOauthGoogle(error.message));
      }
    });
    return;
  }

  try {
    popup.document.title = "Masuk dengan Google | HIMPALUBI";
    popup.document.body.innerHTML = '<div style="font-family:Inter,system-ui,sans-serif;min-height:90vh;display:flex;align-items:center;justify-content:center;color:#121C28;background:#F8F9FF;margin:0;padding:24px;text-align:center;"><div><p style="font-weight:700;margin:0 0 6px;">Menghubungkan ke Google</p><p style="font-size:13px;color:#5C5E66;margin:0;">Mohon tunggu sebentar...</p></div></div>';
  } catch (_) {}

  setTombolLoading(true);
  let selesai = false;
  let timerTutup = null;
  let timerBatas = null;
  let graceTutup = null;

  const bersihkan = () => {
    window.removeEventListener("message", onMessage);
    if (timerTutup) clearInterval(timerTutup);
    if (timerBatas) clearTimeout(timerBatas);
    if (graceTutup) clearTimeout(graceTutup);
  };

  const onMessage = async (event) => {
    if (event.origin !== window.location.origin) return;
    if (popup && event.source && event.source !== popup) return;
    if (!event.data || event.data.type !== "himpalubi_oauth_callback") return;
    if (selesai) return;
    selesai = true;
    bersihkan();
    try { popup.close(); } catch (_) {}

    const hasil = await selesaikanSesiDariCallbackOauth(event.data.search || "", event.data.hash || "");
    if (!hasil.ok) {
      setTombolLoading(false);
      tampilPesanError(hasil.pesan);
      return;
    }

    try {
      await onSessionSiap(hasil.session);
    } finally {
      setTombolLoading(false);
    }
  };

  window.addEventListener("message", onMessage);

  timerTutup = setInterval(() => {
    if (selesai) return;
    if (popup.closed && !graceTutup) {
      graceTutup = setTimeout(() => {
        if (selesai) return;
        selesai = true;
        bersihkan();
        setTombolLoading(false);
        tampilPesanError("Jendela masuk Google ditutup sebelum proses selesai.");
      }, 900);
    }
  }, 450);

  timerBatas = setTimeout(() => {
    if (selesai) return;
    selesai = true;
    bersihkan();
    try { popup.close(); } catch (_) {}
    setTombolLoading(false);
    tampilPesanError("Waktu masuk dengan Google habis. Silakan coba lagi.");
  }, 5 * 60 * 1000);

  supabaseClient.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  }).then(({ data, error }) => {
    if (selesai) return;
    if (error || !data?.url) {
      selesai = true;
      bersihkan();
      try { popup.close(); } catch (_) {}
      setTombolLoading(false);
      tampilPesanError(terjemahkanErrorOauthGoogle(error?.message));
      return;
    }
    const urlOauth = (typeof Helpers !== "undefined" && Helpers && typeof Helpers.urlOauthSupabaseAman === "function")
      ? Helpers.urlOauthSupabaseAman(data.url, SUPABASE_URL)
      : (() => { try { const u = new URL(data.url); return u.protocol === "https:" && !u.username && !u.password && u.origin === new URL(SUPABASE_URL).origin ? u.href : ""; } catch (_) { return ""; } })();
    if (!urlOauth) {
      selesai = true;
      bersihkan();
      try { popup.close(); } catch (_) {}
      setTombolLoading(false);
      tampilPesanError("Alamat autentikasi Google tidak valid.");
      return;
    }
    try {
      popup.location.href = urlOauth;
    } catch (_) {
      selesai = true;
      bersihkan();
      setTombolLoading(false);
      tampilPesanError("Tidak dapat mengarahkan jendela pop-up ke Google.");
    }
  });
}

async function tanganiCallbackGoogleDiHalaman(pesanEl, onSessionSiap) {
  const search = window.location.search || "";
  const hash = window.location.hash || "";
  const adaParamOauth = /[?&](code|error)=/.test(search) || /#(access_token|error)=/.test(hash);
  if (!adaParamOauth) return;

  if (pesanEl) {
    pesanEl.className = "form-message info";
    pesanEl.textContent = "Memverifikasi akun Google Anda...";
  }
  const hasil = await selesaikanSesiDariCallbackOauth(search, hash);
  try {
    window.history.replaceState({}, document.title, window.location.pathname);
  } catch (_) {}

  if (!hasil.ok) {
    if (pesanEl) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = hasil.pesan;
    }
    return;
  }
  await onSessionSiap(hasil.session);
}

function pasangLoginGoogle(tombolId, pesanElId) {
  const tombol = document.getElementById(tombolId || "btn-login-google");
  const pesanEl = document.getElementById(pesanElId || "pesan-login");
  tanganiCallbackGoogleDiHalaman(pesanEl, () => verifikasiAksesAdminDanMasuk(pesanEl));
  if (!tombol) return;
  const labelAsli = tombol.innerHTML;
  tombol.addEventListener("click", () => {
    mulaiOauthGoogle({
      tombol,
      labelAsli,
      pesanEl,
      target: "login.html",
      onSessionSiap: () => verifikasiAksesAdminDanMasuk(pesanEl),
    });
  });
}

function pasangDaftarGoogle(tombolId, formId, pesanElId) {
  const tombol = document.getElementById(tombolId || "btn-daftar-google");
  const form = document.getElementById(formId || "form-daftar-admin");
  const pesanEl = document.getElementById(pesanElId || "pesan-daftar");

  const prosesAktivasi = async (kode) => {
    const { data, error } = await supabaseClient.rpc("aktivasi_admin_google", { p_kode: kode });
    if (error || !data?.sukses) {
      await supabaseClient.auth.signOut();
      if (pesanEl) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = data?.pesan || terjemahkanErrorOauthGoogle(error?.message);
      }
      return;
    }
    try { sessionStorage.removeItem("himpalubi_kode_undangan_oauth"); } catch (_) {}
    window.location.href = "dashboard.html";
  };

  tanganiCallbackGoogleDiHalaman(pesanEl, async () => {
    let kode = form?.kode_undangan?.value?.trim() || "";
    try {
      if (!kode) kode = sessionStorage.getItem("himpalubi_kode_undangan_oauth") || "";
      sessionStorage.removeItem("himpalubi_kode_undangan_oauth");
    } catch (_) {}
    if (!kode) {
      await supabaseClient.auth.signOut();
      if (pesanEl) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Masukkan kode undangan dari Admin Utama terlebih dahulu sebelum mengaktifkan dengan Google.";
      }
      return;
    }
    await prosesAktivasi(kode);
  });

  if (!tombol || !form) return;
  const labelAsli = tombol.innerHTML;
  tombol.addEventListener("click", () => {
    const kode = form.kode_undangan ? form.kode_undangan.value.trim() : "";
    if (!kode) {
      if (pesanEl) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Masukkan kode undangan dari Admin Utama terlebih dahulu sebelum mengaktifkan dengan Google.";
      }
      form.kode_undangan?.focus();
      return;
    }
    try { sessionStorage.setItem("himpalubi_kode_undangan_oauth", kode); } catch (_) {}
    mulaiOauthGoogle({
      tombol,
      labelAsli,
      pesanEl,
      target: "daftar.html",
      onSessionSiap: () => prosesAktivasi(kode),
    });
  });
}

// Mengembalikan true jika pengguna adalah admin. Bila bukan admin: logout lalu arahkan ke login.
// Jika pengecekan gagal karena jaringan/server, pengguna TIDAK dikeluarkan, tetapi dasbor tidak ditampilkan
// (muncul layar "tidak bisa memverifikasi" dengan tombol coba lagi). RLS tetap melindungi data.
async function wajibLogin() {
  const { data } = await supabaseClient.auth.getSession();
  if (!data.session) {
    window.location.href = "login.html";
    return false;
  }
  const { data: baris, error } = await supabaseClient
    .from("admin_users")
    .select("id")
    .eq("id", data.session.user.id)
    .limit(1);
  if (error) {
    console.warn("Gagal memverifikasi peran admin:", error.message);
    tampilkanLayarGagalVerifikasi();
    return false;
  }
  if (!baris || baris.length === 0) {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html?akses=ditolak";
    return false;
  }
  return true;
}

// Modal admin: Tab berputar di dalam modal dan fokus kembali ke tombol pemicu saat modal ditutup (cara apa pun).
function pasangFokusModalAdmin(overlay) {
  const pemicu = document.activeElement;
  const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  overlay.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = Array.from(overlay.querySelectorAll(sel)).filter(x => x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  const obs = new MutationObserver(() => {
    if (!document.contains(overlay)) {
      obs.disconnect();
      if (pemicu && typeof pemicu.focus === "function" && document.contains(pemicu)) pemicu.focus();
    }
  });
  obs.observe(document.body, { childList: true });
  if (!overlay.contains(document.activeElement)) {
    const f = overlay.querySelector(sel);
    if (f) f.focus();
  }
}

function tampilkanLayarGagalVerifikasi() {
  if (document.getElementById("layar-gagal-verifikasi")) return;
  const d = document.createElement("div");
  d.id = "layar-gagal-verifikasi";
  d.setAttribute("role", "alert");
  d.className = "fixed inset-0 z-[100] bg-surface flex items-center justify-center p-6";
  d.innerHTML = `
    <div class="max-w-md text-center bg-surface-container-lowest border border-surface-container rounded-2xl p-8 shadow-sm">
      <h1 class="text-xl font-bold text-on-surface mb-2">Akses belum bisa diverifikasi</h1>
      <p class="text-sm text-secondary mb-5">Koneksi ke server bermasalah, jadi kami belum bisa memastikan akun Anda adalah admin. Periksa internet Anda lalu coba lagi.</p>
      <button type="button" onclick="location.reload()" class="inline-flex items-center justify-center min-h-[44px] px-6 rounded-full bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold">Coba lagi</button>
    </div>`;
  document.body.appendChild(d);
}

// ================= MODAL KONFIRMASI UNIVERSAL (POPUP) =================
function tampilkanModalKonfirmasi({
  judul = "Konfirmasi Tindakan",
  pesan = "",
  teksKonfirmasi = "Ya",
  teksBatal = "Tidak",
  tipe = "danger",
  ikon = "warning",
  onKonfirmasi = () => {},
  onBatal = () => {}
}) {
  const modalLama = document.getElementById("modal-konfirmasi-aksi");
  if (modalLama) modalLama.remove();

  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs transition-opacity duration-200 animate-fadeIn";
  overlay.id = "modal-konfirmasi-aksi";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");

  const isDanger = tipe === "danger";
  const iconBg = isDanger ? "bg-error-container text-error" : "bg-primary-fixed text-primary";
  const btnConfirmClass = isDanger 
    ? "bg-error hover:bg-error/90 text-on-error shadow-sm hover:shadow-md" 
    : "bg-primary hover:bg-primary-container text-on-primary shadow-sm hover:shadow-md";

  const pesanHtml = pesan ? `<p class="text-xs sm:text-sm text-secondary mt-1.5 leading-relaxed">${escapeHtml(pesan)}</p>` : "";

  overlay.innerHTML = `
    <div class="w-full max-w-sm bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-2xl border border-surface-container relative animate-fadeIn" onclick="event.stopPropagation()">
      <div class="flex items-center gap-3.5 mb-4">
        <div class="w-11 h-11 rounded-xl ${iconBg} flex items-center justify-center flex-shrink-0">
          <span class="material-symbols-outlined text-[24px]">${escapeHtml(ikon)}</span>
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="text-base sm:text-lg font-bold text-on-surface leading-snug">${escapeHtml(judul)}</h3>
          ${pesanHtml}
        </div>
      </div>

      <div class="flex items-center justify-end gap-2.5 pt-3.5 mt-2 border-t border-surface-container">
        <button type="button" id="btn-batal-konfirmasi" class="px-5 py-2 rounded-full border border-surface-container hover:bg-surface-container text-xs font-semibold text-secondary hover:text-on-surface transition-colors cursor-pointer min-h-[44px]">
          ${escapeHtml(teksBatal)}
        </button>
        <button type="button" id="btn-setuju-konfirmasi" class="px-6 py-2 rounded-full ${btnConfirmClass} text-xs font-semibold tracking-wide transition-all active:scale-[0.98] cursor-pointer min-h-[44px] flex items-center gap-1.5">
          <span>${escapeHtml(teksKonfirmasi)}</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  pasangFokusModalAdmin(overlay);

  let sudahSelesai = false;
  const tutup = (dikonfirmasi = false) => {
    overlay.remove();
    document.removeEventListener("keydown", esc);
    if (!dikonfirmasi && !sudahSelesai) {
      sudahSelesai = true;
      onBatal();
    }
  };
  const esc = (e) => {
    if (e.key === "Escape") tutup(false);
  };
  document.addEventListener("keydown", esc);

  overlay.querySelector("#btn-batal-konfirmasi")?.addEventListener("click", () => tutup(false));
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) tutup(false);
  });

  const btnSetuju = overlay.querySelector("#btn-setuju-konfirmasi");
  btnSetuju?.addEventListener("click", async () => {
    sudahSelesai = true;
    btnSetuju.disabled = true;
    btnSetuju.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Memproses...</span>
    `;
    try {
      await onKonfirmasi();
    } finally {
      tutup(true);
    }
  });
}

// ================= MODAL KONFIRMASI LOGOUT (POPUP) =================
function bukaModalKonfirmasiLogout() {
  tampilkanModalKonfirmasi({
    judul: "Apakah anda ingin keluar?",
    pesan: "",
    teksKonfirmasi: "Ya",
    teksBatal: "Tidak",
    ikon: "logout",
    tipe: "danger",
    onKonfirmasi: async () => {
      await supabaseClient.auth.signOut();
      window.location.href = "login.html";
    }
  });
}

function pasangTombolLogout(elId) {
  const handler = (e) => {
    e.preventDefault();
    bukaModalKonfirmasiLogout();
  };
  const el = document.getElementById(elId || "tombol-logout");
  if (el) el.addEventListener("click", handler);
  const navEl = document.getElementById("tombol-navbar-logout");
  if (navEl) navEl.addEventListener("click", handler);
}

async function tampilkanProfilAdmin() {
  const { data } = await supabaseClient.auth.getSession();
  const email = data?.session?.user?.email || "Admin";
  setTeks("admin-email", email);
  setTeks("admin-navbar-email", email);
  setTeks("admin-dropdown-email", email);
  const initial = email.charAt(0).toUpperCase();
  const av = document.getElementById("admin-avatar");
  if (av) av.textContent = initial;
  const navAv = document.getElementById("admin-navbar-avatar");
  if (navAv) navAv.textContent = initial;
  return email;
}

// ================= DAFTAR ADMIN BARU (admin/daftar.html) =================
function pasangFormDaftarAdmin(formId) {
  const form = document.getElementById(formId);
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesanEl = document.getElementById("pesan-daftar");
    if (form.kode_undangan && form.kode_undangan.value.trim() === "") {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Kode undangan wajib diisi. Minta kode kepada Admin Utama.";
      form.kode_undangan.focus();
      return;
    }
    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true;
    tombol.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[18px]">progress_activity</span>
      <span>Mendaftarkan...</span>
    `;

    const { error } = await supabaseClient.auth.signUp({
      email: form.email.value.trim(),
      password: form.password.value,
      options: { data: { kode_undangan: (form.kode_undangan ? form.kode_undangan.value.trim() : "") } },
    });

    tombol.disabled = false;
    tombol.innerHTML = `
      <span>Daftar Akun Admin</span>
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>
    `;

    if (error) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Pendaftaran gagal: " + error.message;
      return;
    }

    pesanEl.className = "form-message success";
    pesanEl.textContent = "Akun berhasil dibuat. Jika email dan kode undangan Anda benar, Anda dapat langsung masuk melalui halaman login.";
    form.reset();
  });
}

// ================= KELOLA ADMIN (Khusus Admin Utama) =================
async function renderKelolaAdminJikaUtama() {
  const { data: sesi } = await supabaseClient.auth.getSession();
  const uid = sesi?.session?.user?.id;
  if (!uid) return false;

  const { data: profilSaya } = await supabaseClient
    .from("admin_users")
    .select("peran")
    .eq("id", uid)
    .maybeSingle();

  if (!profilSaya || profilSaya.peran !== "utama") return false;

  const navSlot = document.getElementById("grup-admin-slot");
  if (navSlot) {
    navSlot.innerHTML = `
      <a href="#kelola-admin" data-section="kelola-admin" class="admin-nav-link admin-nav-link--sub">
        <span class="material-symbols-outlined nav-icon" aria-hidden="true">admin_panel_settings</span>
        <span>Hak Akses Admin</span>
      </a>
    `;
  }

  const sectionSlot = document.getElementById("kelola-admin-slot");
  if (sectionSlot) {
    sectionSlot.innerHTML = `
      <section id="kelola-admin" class="admin-section">
        
        <div class="mb-6">
          <div class="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider mb-1">
            <span class="material-symbols-outlined text-[16px]">admin_panel_settings</span>
            <span>Hak Istimewa</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">Kelola Hak Akses Admin</h1>
          <p class="text-sm text-secondary mt-1">Khusus Admin Utama: undang administrator baru, pantau akun aktif, dan atur kata sandi.</p>
        </div>

        <div class="bg-surface-container-lowest rounded-2xl p-6 border border-surface-container shadow-sm mb-6">
          <h2 class="text-lg font-bold text-on-surface tracking-tight mb-4">Undang Admin Baru</h2>
          <form id="form-undang-admin" class="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div class="md:col-span-2">
              <label for="email-undangan" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Email Calon Admin</label>
              <input type="email" id="email-undangan" name="email" required placeholder="nama@email.com" class="w-full px-4 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
              <p class="text-[11px] text-secondary mt-1.5">Setelah diundang, berikan <strong>kode undangan</strong> yang muncul kepada yang bersangkutan, lalu minta membuka <strong>admin/daftar.html</strong> dengan email yang sama.</p>
            </div>
            <div>
              <label for="peran-undangan" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Peran Admin</label>
              <select id="peran-undangan" name="peran" class="w-full px-4 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
                <option value="admin" selected>Admin Biasa</option>
                <option value="utama">Admin Utama (kelola penuh)</option>
              </select>
              <p class="text-[11px] text-secondary mt-1.5">Admin Utama dapat mengundang dan mengelola hak akses admin lain.</p>
            </div>
            <div class="flex items-end">
              <button type="submit" class="w-full py-2.5 px-6 rounded-full bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold tracking-wide shadow-sm hover:shadow-md transition-all active:scale-[0.98] min-h-[44px] cursor-pointer">
                Kirim Undangan
              </button>
            </div>
          </form>
        </div>

        <div class="grid grid-cols-1 gap-6 mb-6">
          <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
            <div class="p-4 bg-surface-container-low border-b border-surface-container">
              <h3 class="text-sm font-bold text-on-surface">Undangan Menunggu Klaim</h3>
            </div>
            <div class="overflow-x-auto" tabindex="0" role="region" aria-label="Tabel undangan menunggu klaim">
              <table class="w-full text-left border-collapse text-sm">
                <thead>
                  <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-semibold text-secondary uppercase tracking-wider">
                    <th scope="col" class="py-3 px-4">Email</th>
                    <th scope="col" class="py-3 px-4">Tanggal Diundang</th>
                    <th scope="col" class="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody id="tabel-undangan-admin" class="divide-y divide-surface-container text-on-surface" aria-live="polite">
                  <tr><td colspan="3" class="py-4 px-4 text-center text-secondary text-xs">Memuat data...</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
            <div class="p-4 bg-surface-container-low border-b border-surface-container">
              <h3 class="text-sm font-bold text-on-surface">Daftar Admin Aktif</h3>
            </div>
            <div class="overflow-x-auto" tabindex="0" role="region" aria-label="Tabel admin aktif">
              <table class="w-full text-left border-collapse text-sm">
                <thead>
                  <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-semibold text-secondary uppercase tracking-wider">
                    <th scope="col" class="py-3 px-4">Email</th>
                    <th scope="col" class="py-3 px-4">Peran</th>
                    <th scope="col" class="py-3 px-4">Terdaftar</th>
                    <th scope="col" class="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody id="tabel-admin-aktif" class="divide-y divide-surface-container text-on-surface" aria-live="polite">
                  <tr><td colspan="4" class="py-4 px-4 text-center text-secondary text-xs">Memuat data...</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
          <div class="p-4 bg-surface-container-low border-b border-surface-container">
            <h3 class="text-sm font-bold text-on-surface">Riwayat Aktivitas Reset Sandi</h3>
          </div>
          <div class="overflow-x-auto" tabindex="0" role="region" aria-label="Tabel riwayat reset sandi">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  <th scope="col" class="py-3 px-4">Dilakukan Oleh</th>
                  <th scope="col" class="py-3 px-4">Aktivitas</th>
                  <th scope="col" class="py-3 px-4 text-right">Waktu</th>
                </tr>
              </thead>
              <tbody id="tabel-riwayat-reset" class="divide-y divide-surface-container text-on-surface" aria-live="polite">
                <tr><td colspan="3" class="py-4 px-4 text-center text-secondary text-xs">Memuat riwayat...</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;

    pasangFormUndangAdmin("form-undang-admin");
    muatUndanganAdmin();
    muatDaftarAdminAktifUtama();
    muatRiwayatResetSandi();

    // Pasang ulang handler navigasi agar mencakup menu dinamis admin utama
    pasangNavigasiTab();
  }

  return true;
}

// ================= SISTEM PAGINASI UNIVERSAL (MAKS 15 BARIS) =================
const BATAS_PER_HALAMAN = 15;
const _statusHalamanTabel = {};

function aturHalamanTabel(tabelId, nomorHalaman) {
  _statusHalamanTabel[tabelId] = nomorHalaman;
}

function ambilHalamanTabel(tabelId) {
  return _statusHalamanTabel[tabelId] || 1;
}

function renderBarisPaginasi(tabelId, totalData, halamanSaatIni, onGantiHalaman) {
  const tabelEl = document.getElementById(tabelId);
  if (!tabelEl) return;
  
  const cardContainer = tabelEl.closest(".bg-surface-container-lowest") || tabelEl.parentElement;
  let paginasiEl = document.getElementById(`paginasi-${tabelId}`);
  if (!paginasiEl) {
    paginasiEl = document.createElement("div");
    paginasiEl.id = `paginasi-${tabelId}`;
    paginasiEl.className = "px-4 py-3 bg-surface-container-low/60 border-t border-surface-container flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs";
    cardContainer.appendChild(paginasiEl);
  }

  if (totalData <= 0) {
    paginasiEl.innerHTML = "";
    paginasiEl.classList.add("hidden");
    return;
  }
  paginasiEl.classList.remove("hidden");

  const totalHalaman = Math.ceil(totalData / BATAS_PER_HALAMAN) || 1;
  const page = Math.min(Math.max(1, halamanSaatIni), totalHalaman);
  const awal = (page - 1) * BATAS_PER_HALAMAN + 1;
  const akhir = Math.min(page * BATAS_PER_HALAMAN, totalData);

  let tombolHalamanHtml = "";
  if (totalHalaman > 1) {
    for (let i = 1; i <= totalHalaman; i++) {
      if (i === 1 || i === totalHalaman || (i >= page - 1 && i <= page + 1)) {
        const aktif = i === page;
        tombolHalamanHtml += `
          <button type="button" data-page="${i}" class="min-w-[32px] h-8 px-2 rounded-lg flex items-center justify-center text-xs font-semibold transition-all cursor-pointer ${
            aktif 
              ? "bg-primary text-on-primary shadow-xs font-bold" 
              : "bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-container"
          }">
            ${i}
          </button>
        `;
      } else if (i === page - 2 || i === page + 2) {
        tombolHalamanHtml += `<span class="w-5 text-center text-secondary font-bold select-none">&hellip;</span>`;
      }
    }
  }

  paginasiEl.innerHTML = `
    <div class="text-secondary font-medium flex items-center gap-1.5">
      <span>Menampilkan</span>
      <span class="font-bold text-on-surface">${awal}&ndash;${akhir}</span>
      <span>dari</span>
      <span class="font-bold text-on-surface">${totalData}</span>
      <span>data</span>
    </div>

    ${totalHalaman > 1 ? `
      <div class="flex items-center gap-1.5 self-end sm:self-auto">
        <button type="button" id="btn-prev-${tabelId}" class="px-2.5 h-8 rounded-lg flex items-center gap-1 text-xs font-semibold bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer" ${page <= 1 ? "disabled" : ""}>
          <span class="material-symbols-outlined text-[16px]">chevron_left</span>
          <span class="hidden sm:inline">Sebelumnya</span>
        </button>

        <div class="flex items-center gap-1">
          ${tombolHalamanHtml}
        </div>

        <button type="button" id="btn-next-${tabelId}" class="px-2.5 h-8 rounded-lg flex items-center gap-1 text-xs font-semibold bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer" ${page >= totalHalaman ? "disabled" : ""}>
          <span class="hidden sm:inline">Selanjutnya</span>
          <span class="material-symbols-outlined text-[16px]">chevron_right</span>
        </button>
      </div>
    ` : ""}
  `;

  paginasiEl.querySelectorAll("button[data-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetPage = parseInt(btn.dataset.page, 10);
      if (targetPage !== page) {
        aturHalamanTabel(tabelId, targetPage);
        onGantiHalaman(targetPage);
      }
    });
  });

  paginasiEl.querySelector(`#btn-prev-${tabelId}`)?.addEventListener("click", () => {
    if (page > 1) {
      aturHalamanTabel(tabelId, page - 1);
      onGantiHalaman(page - 1);
    }
  });

  paginasiEl.querySelector(`#btn-next-${tabelId}`)?.addEventListener("click", () => {
    if (page < totalHalaman) {
      aturHalamanTabel(tabelId, page + 1);
      onGantiHalaman(page + 1);
    }
  });
}

async function muatUndanganAdmin(page) {
  const el = document.getElementById("tabel-undangan-admin");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-undangan-admin");
  aturHalamanTabel("tabel-undangan-admin", page);

  setAdminLoadingState(el, skeletonBarisTabel(3, 2), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("admin_undangan").select("*").order("dibuat_pada", { ascending: false });
  if (error) { el.innerHTML = `<tr><td colspan="3" class="py-4 px-4 text-center text-error text-xs" role="alert" aria-live="assertive" data-feedback-state="error">Gagal memuat data.</td></tr>`; return; }

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="3">${emptyState("Tidak ada undangan", "Undangan yang belum diklaim akan muncul di sini.", { icon: "mail" })}</td></tr>`;
    renderBarisPaginasi("tabel-undangan-admin", 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(u => {
    const isUtama = u.peran === "utama";
    const badgePeran = isUtama
      ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-fixed text-on-primary-fixed border border-primary/20">Utama</span>'
      : '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container-high text-secondary">Admin</span>';
    return `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">
        <div class="flex flex-wrap items-center gap-2">
          <span>${escapeHtml(u.email)}</span>
          ${badgePeran}
        </div>
        ${u.kode ? `<div class="mt-0.5 text-[11px] font-normal text-secondary">Kode undangan: <span class="font-mono font-semibold text-on-surface select-all">${escapeHtml(u.kode)}</span></div>` : ""}
      </td>
      <td class="py-3.5 px-4 text-secondary text-xs">${formatTanggal(u.dibuat_pada)}</td>
      <td class="py-3.5 px-4 text-right">
        <button type="button" data-aksi-undang="batalkan" data-email="${escapeHtml(u.email)}" title="Batalkan Undangan" aria-label="Batalkan Undangan" class="w-11 h-11 rounded-lg inline-flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
          <span class="material-symbols-outlined text-[18px]">cancel</span>
        </button>
      </td>
    </tr>`;
  }).join("");

  renderBarisPaginasi("tabel-undangan-admin", total, page, (hal) => muatUndanganAdmin(hal));
}

function pasangFormUndangAdmin(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    const peran = form.peran?.value === "utama" ? "utama" : "admin";
    const { data: sesiUndang } = await supabaseClient.auth.getSession();
    const emailAdminSaatIni = sesiUndang?.session?.user?.email || null;

    let res = await supabaseClient.from("admin_undangan").insert({
      email,
      diundang_oleh: emailAdminSaatIni,
      peran,
    }).select().single();

    let jatuhCadanganPeran = false;
    if (res.error && (res.error.code === "PGRST204" || res.error.code === "42703" || /peran/i.test(res.error.message || ""))) {
      res = await supabaseClient.from("admin_undangan").insert({
        email,
        diundang_oleh: emailAdminSaatIni,
      }).select().single();
      jatuhCadanganPeran = !res.error && peran === "utama";
    }

    if (res.error) {
      tampilkanToast(res.error.code === "23505" ? "Email tersebut sudah diundang sebelumnya." : "Gagal mengirimkan undangan.", "gagal");
      console.error(res.error);
      return;
    }

    const undanganBaru = res.data;
    const kodeBaru = undanganBaru && undanganBaru.kode;
    if (jatuhCadanganPeran) {
      tampilkanToast(
        kodeBaru
          ? `Undangan dibuat (kode: ${kodeBaru}). Untuk otomatis menjadi Admin Utama saat mendaftar, jalankan SQL tahap 24, atau ubah perannya di Daftar Admin Aktif setelah akun terdaftar.`
          : "Undangan terkirim. Ubah perannya menjadi Admin Utama di Daftar Admin Aktif setelah akun terdaftar (atau jalankan SQL tahap 24).",
        "sukses"
      );
    } else {
      const labelPeran = peran === "utama" ? "Admin Utama" : "Admin";
      tampilkanToast(kodeBaru ? `Undangan ${labelPeran} dibuat untuk ${email}. Berikan kode ini: ${kodeBaru}` : `Undangan ${labelPeran} berhasil terkirim untuk ${email}.`, "sukses");
    }
    form.reset();
    muatUndanganAdmin();
  });
}

function batalkanUndangan(email) {
  tampilkanModalKonfirmasi({
    judul: "Batalkan Undangan Admin?",
    pesan: `Apakah Anda yakin ingin membatalkan undangan registrasi admin untuk ${email}?`,
    teksKonfirmasi: "Ya, Batalkan",
    teksBatal: "Kembali",
    ikon: "cancel",
    tipe: "danger",
    onKonfirmasi: async () => {
      const { error: errHapus } = await supabaseClient.from("admin_undangan").delete().eq("email", email);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      muatUndanganAdmin();
      tampilkanToast(`Undangan untuk ${email} berhasil dibatalkan.`, "sukses");
    }
  });
}

let _cacheAdminAktif = [];
let _uidAdminSaatIni = null;

async function muatDaftarAdminAktifUtama(page) {
  const el = document.getElementById("tabel-admin-aktif");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-admin-aktif");
  aturHalamanTabel("tabel-admin-aktif", page);

  setAdminLoadingState(el, skeletonBarisTabel(4, 2), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("admin_users").select("*").order("dibuat_pada");
  if (error) { el.innerHTML = `<tr><td colspan="4" class="py-4 px-4 text-center text-error text-xs">Gagal memuat data.</td></tr>`; return; }

  _cacheAdminAktif = data || [];
  const total = _cacheAdminAktif.length;
  if (!total) {
    el.innerHTML = `<tr><td colspan="4">${emptyState("Belum ada admin", "Undang admin pertama melalui formulir di atas.", { icon: "group_off" })}</td></tr>`;
    renderBarisPaginasi("tabel-admin-aktif", 0, 1, () => {});
    return;
  }

  const { data: sesi } = await supabaseClient.auth.getSession();
  const emailSaatIni = sesi?.session?.user?.email;
  const uidSaatIni = sesi?.session?.user?.id || null;
  _uidAdminSaatIni = uidSaatIni;

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = _cacheAdminAktif.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(a => {
    const adalahDiriSendiri = (uidSaatIni && a.id === uidSaatIni) || (!uidSaatIni && a.email === emailSaatIni);
    const peranBaru = a.peran === "utama" ? "admin" : "utama";
    const cekUbah = typeof HimpalubiHelpers !== "undefined"
      ? HimpalubiHelpers.validasiAksiPeranAdmin({ semuaAdmin: _cacheAdminAktif, callerId: uidSaatIni, targetId: a.id, aksi: "ubah_peran", peranBaru })
      : { diizinkan: !adalahDiriSendiri };
    const cekCabut = typeof HimpalubiHelpers !== "undefined"
      ? HimpalubiHelpers.validasiAksiPeranAdmin({ semuaAdmin: _cacheAdminAktif, callerId: uidSaatIni, targetId: a.id, aksi: "cabut" })
      : { diizinkan: !adalahDiriSendiri };

    const tombolPeran = cekUbah.diizinkan ? `
      <button type="button" data-aksi-admin="ubah-peran" data-id="${escapeHtml(a.id)}" data-email="${escapeHtml(a.email)}" data-peran-baru="${peranBaru}" title="${peranBaru === "utama" ? "Jadikan Admin Utama" : "Turunkan ke Admin Biasa"}" aria-label="${peranBaru === "utama" ? "Jadikan Admin Utama" : "Turunkan ke Admin Biasa"} untuk ${escapeHtml(a.email)}" class="px-3 h-11 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${peranBaru === "utama" ? "bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed-dim" : "bg-surface-container-low text-on-surface hover:bg-surface-container"} transition-all active:scale-95 cursor-pointer">
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">${peranBaru === "utama" ? "admin_panel_settings" : "person"}</span>
        <span>${peranBaru === "utama" ? "Jadikan Utama" : "Jadikan Biasa"}</span>
      </button>
    ` : "";

    const tombolCabut = cekCabut.diizinkan ? `
      <button type="button" data-aksi-admin="cabut" data-id="${escapeHtml(a.id)}" data-email="${escapeHtml(a.email)}" title="Cabut Akses Admin" aria-label="Cabut Akses Admin ${escapeHtml(a.email)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
        <span class="material-symbols-outlined text-[18px]">person_remove</span>
      </button>
    ` : "";

    return `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">
        ${escapeHtml(a.email)}${adalahDiriSendiri ? ' <span class="text-xs text-primary font-bold">(Anda)</span>' : ""}
      </td>
      <td class="py-3.5 px-4">
        ${a.peran === "utama" 
          ? '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-fixed text-on-primary-fixed border border-primary/20"><span class="material-symbols-outlined text-[14px]">shield_person</span>Utama</span>' 
          : '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container-high text-secondary border border-surface-container"><span class="material-symbols-outlined text-[14px]">person</span>Admin</span>'}
      </td>
      <td class="py-3.5 px-4 text-secondary text-xs">${formatTanggal(a.dibuat_pada)}</td>
      <td class="py-3.5 px-4 text-right">
        ${adalahDiriSendiri ? '<span class="text-xs text-secondary">-</span>' : `
          <div class="inline-flex items-center gap-1.5 justify-end whitespace-nowrap">
            ${tombolPeran}
            <button type="button" data-aksi-admin="reset" data-id="${escapeHtml(a.id)}" data-email="${escapeHtml(a.email)}" title="Reset Kata Sandi" aria-label="Reset Kata Sandi ${escapeHtml(a.email)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-amber-700 bg-amber-50 hover:bg-amber-100 transition-all active:scale-95 focus:ring-2 focus:ring-amber-500/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">lock_reset</span>
            </button>
            ${tombolCabut}
          </div>
        `}
      </td>
    </tr>`;
  }).join("");

  renderBarisPaginasi("tabel-admin-aktif", total, page, (hal) => muatDaftarAdminAktifUtama(hal));
}

function ubahPeranAdmin(id, email, peranBaru) {
  if (typeof HimpalubiHelpers !== "undefined") {
    const cek = HimpalubiHelpers.validasiAksiPeranAdmin({
      semuaAdmin: _cacheAdminAktif,
      callerId: _uidAdminSaatIni,
      targetId: id,
      aksi: "ubah_peran",
      peranBaru,
    });
    if (!cek.diizinkan) {
      tampilkanToast(cek.alasan, "gagal");
      return;
    }
  }
  const keUtama = peranBaru === "utama";
  tampilkanModalKonfirmasi({
    judul: keUtama ? "Jadikan Admin Utama?" : "Turunkan ke Admin Biasa?",
    pesan: keUtama
      ? `Berikan hak pengelolaan penuh (Admin Utama) kepada ${email}? Admin ini nantinya juga dapat mengundang admin baru, mengatur peran, dan mereset kata sandi.`
      : `Ubah peran ${email} menjadi Admin Biasa? Hak pengelolaan admin lain akan dicabut dari akun ini.`,
    teksKonfirmasi: keUtama ? "Ya, Jadikan Utama" : "Ya, Jadikan Biasa",
    teksBatal: "Batal",
    ikon: keUtama ? "admin_panel_settings" : "person",
    tipe: "info",
    onKonfirmasi: async () => {
      const { error } = await supabaseClient.from("admin_users").update({ peran: peranBaru }).eq("id", id);
      if (error) { tampilkanToast("Gagal mengubah peran admin: " + error.message, "gagal"); console.error(error); return; }
      tampilkanToast(`Peran ${email} diubah menjadi ${keUtama ? "Admin Utama" : "Admin Biasa"}.`, "sukses");
      muatDaftarAdminAktifUtama();
    }
  });
}

function cabutAksesAdmin(id, email) {
  if (typeof HimpalubiHelpers !== "undefined") {
    const cek = HimpalubiHelpers.validasiAksiPeranAdmin({
      semuaAdmin: _cacheAdminAktif,
      callerId: _uidAdminSaatIni,
      targetId: id,
      aksi: "cabut",
    });
    if (!cek.diizinkan) {
      tampilkanToast(cek.alasan, "gagal");
      return;
    }
  }
  tampilkanModalKonfirmasi({
    judul: "Cabut Akses Admin?",
    pesan: `Cabut hak akses admin untuk ${email}? Akun login tidak dihapus, hanya akses ke dashboard admin yang dinonaktifkan.`,
    teksKonfirmasi: "Ya, Cabut Akses",
    teksBatal: "Batal",
    ikon: "person_remove",
    tipe: "danger",
    onKonfirmasi: async () => {
      const { error: errHapus } = await supabaseClient.from("admin_users").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      tampilkanToast(`Akses admin untuk ${email} telah dicabut.`, "sukses");
      muatDaftarAdminAktifUtama();
    }
  });
}

// ---------- Modal Reset Sandi ----------
let _escapeHandlerResetSandi = null;

function bukaModalResetSandi(userId, email) {
  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
  overlay.id = "modal-reset-sandi";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `
    <div class="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container">
      <div class="flex items-center gap-3 mb-4">
        <div class="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center flex-shrink-0">
          <span class="material-symbols-outlined text-[22px]">lock_reset</span>
        </div>
        <div class="min-w-0">
          <h3 class="text-lg font-bold text-on-surface">Reset Sandi Akun</h3>
          <p class="text-xs text-secondary truncate">${escapeHtml(email)}</p>
        </div>
      </div>
      <div class="mb-5">
        <label for="input-sandi-baru" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Kata Sandi Baru</label>
        <div class="relative">
          <input type="password" id="input-sandi-baru" minlength="8" maxlength="128" placeholder="Minimal 8 karakter" autocomplete="new-password" name="sandi-baru-${idJsAman(userId)}" class="w-full pl-3.5 pr-20 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
          <button type="button" id="tombol-lihat-sandi" class="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 text-xs font-semibold text-secondary hover:text-primary rounded-lg transition-colors min-h-[44px] min-w-[44px] cursor-pointer">Lihat</button>
        </div>
      </div>
      <div class="flex items-center justify-end gap-3 pt-2">
        <button type="button" id="tombol-batal-reset" class="px-5 py-2.5 rounded-full border border-surface-container hover:bg-surface-container text-xs font-semibold text-secondary hover:text-on-surface transition-colors min-h-[44px]">Batal</button>
        <button type="button" id="tombol-konfirmasi-reset" class="px-6 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold tracking-wide shadow-sm transition-all active:scale-[0.98] min-h-[44px]">Reset Sandi</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  pasangFokusModalAdmin(overlay);

  const input = document.getElementById("input-sandi-baru");
  if (input) input.focus();

  function tutupPakaiEscape(e) {
    if (e.key === "Escape") tutupModalResetSandi();
  }
  _escapeHandlerResetSandi = tutupPakaiEscape;
  document.addEventListener("keydown", tutupPakaiEscape);

  document.getElementById("tombol-lihat-sandi")?.addEventListener("click", () => {
    const tombol = document.getElementById("tombol-lihat-sandi");
    const kini = input.type === "password";
    input.type = kini ? "text" : "password";
    tombol.textContent = kini ? "Sembunyikan" : "Lihat";
  });

  document.getElementById("tombol-batal-reset")?.addEventListener("click", tutupModalResetSandi);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) tutupModalResetSandi(); });
  document.getElementById("tombol-konfirmasi-reset")?.addEventListener("click", () => konfirmasiResetSandi(userId, email));
}

function tutupModalResetSandi() {
  const overlay = document.getElementById("modal-reset-sandi");
  if (overlay) overlay.remove();
  if (_escapeHandlerResetSandi) {
    document.removeEventListener("keydown", _escapeHandlerResetSandi);
    _escapeHandlerResetSandi = null;
  }
}

async function konfirmasiResetSandi(userId, email) {
  const input = document.getElementById("input-sandi-baru");
  const sandiBaru = input?.value;

  if (!sandiBaru || sandiBaru.length < 8) {
    tampilkanToast("Kata sandi baru minimal 8 karakter.", "gagal");
    return;
  }

  const tombol = document.getElementById("tombol-konfirmasi-reset");
  tombol.disabled = true;
  tombol.textContent = "Memproses...";

  const { data: sesi } = await supabaseClient.auth.getSession();
  const token = sesi?.session?.access_token;
  if (!token) { tampilkanToast("Sesi tidak valid, silakan login ulang.", "gagal"); return; }

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/reset-password-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ target_user_id: userId, password_baru: sandiBaru }),
    });
    const hasil = await res.json();

    if (!res.ok) {
      tampilkanToast(hasil.error || "Gagal mereset kata sandi.", "gagal");
      tombol.disabled = false;
      tombol.textContent = "Reset Sandi";
      return;
    }

    tampilkanToast(`Kata sandi akun ${email} berhasil direset.`, "sukses");
    tutupModalResetSandi();
    muatDaftarAdminAktifUtama();
    muatRiwayatResetSandi();
  } catch (e) {
    tampilkanToast("Gagal menghubungi server fungsi reset sandi.", "gagal");
    console.error(e);
    tombol.disabled = false;
    tombol.textContent = "Reset Sandi";
  }
}

async function muatRiwayatResetSandi(page) {
  const el = document.getElementById("tabel-riwayat-reset");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-riwayat-reset");
  aturHalamanTabel("tabel-riwayat-reset", page);

  setAdminLoadingState(el, skeletonBarisTabel(3, 2), "Sedang memuat data");
  const { data, error } = await supabaseClient
    .from("admin_activity_log")
    .select("*")
    .order("waktu", { ascending: false });

  if (error) { el.innerHTML = `<tr><td colspan="3" class="py-4 px-4 text-center text-error text-xs">Gagal memuat riwayat.</td></tr>`; return; }

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="3">${emptyState("Belum ada riwayat", "Aktivitas reset sandi akan tercatat di sini.", { icon: "history" })}</td></tr>`;
    renderBarisPaginasi("tabel-riwayat-reset", 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(l => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(l.dilakukan_oleh_email || "-")}</td>
      <td class="py-3.5 px-4 text-secondary text-xs">Reset sandi untuk ${escapeHtml(l.target_email || "-")}</td>
      <td class="py-3.5 px-4 text-right text-secondary text-xs">${formatTanggal(l.waktu)}</td>
    </tr>
  `).join("");

  renderBarisPaginasi("tabel-riwayat-reset", total, page, (hal) => muatRiwayatResetSandi(hal));
}

// ================= UPLOAD FOTO (Supabase Storage) =================
function kompresGambar(file, maxDimensi = 1200, kualitas = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => { img.src = e.target.result; };
    reader.onerror = reject;
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDimensi || height > maxDimensi) {
        if (width > height) { height = Math.round(height * (maxDimensi / width)); width = maxDimensi; }
        else { width = Math.round(width * (maxDimensi / height)); height = maxDimensi; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF"; // logo PNG transparan tidak menjadi hitam setelah diubah ke JPEG
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", kualitas);
    };
    img.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const MAKS_UKURAN_FILE = 5 * 1024 * 1024; // 5 MB
const MIME_FOTO_DIIZINKAN = /^image\/(jpeg|png|webp|gif|avif)$/i;

function apakahFileFotoAman(file) {
  if (!file) return false;
  if (file.type) return MIME_FOTO_DIIZINKAN.test(file.type);
  return /\.(jpe?g|png|webp|gif|avif)$/i.test(file.name || "");
}

function lepasBlobPratinjau(preview) {
  if (preview && preview.dataset && preview.dataset.blobUrl) {
    try { URL.revokeObjectURL(preview.dataset.blobUrl); } catch (_) {}
    delete preview.dataset.blobUrl;
  }
}

async function unggahFotoJikaAda(inputFileId, urlLama, maxDimensi = 1200) {
  const input = document.getElementById(inputFileId);
  if (!input || !input.files || !input.files[0]) return urlLama || null;

  const fileAsli = input.files[0];
  if (!apakahFileFotoAman(fileAsli)) {
    throw new Error("Format foto harus berupa JPG, PNG, WebP, GIF, atau AVIF.");
  }
  if (fileAsli.size > MAKS_UKURAN_FILE) {
    throw new Error(`Ukuran file "${fileAsli.name}" (${(fileAsli.size / (1024 * 1024)).toFixed(2)} MB) melebihi batas maksimal 5 MB.`);
  }

  const blobKecil = await kompresGambar(fileAsli, maxDimensi);
  const namaFile = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

  const { error } = await supabaseClient.storage.from("foto").upload(namaFile, blobKecil, {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (error) {
    throw new Error("Gagal mengunggah foto: " + error.message);
  }
  const { data } = supabaseClient.storage.from("foto").getPublicUrl(namaFile);
  return data.publicUrl;
}

async function hapusFotoDariStorage(url) {
  if (!url || !url.includes("/storage/v1/object/public/foto/")) return;
  try {
    const namaFile = url.split("/storage/v1/object/public/foto/")[1];
    if (namaFile) await supabaseClient.storage.from("foto").remove([namaFile]);
  } catch (e) {
    console.error("Gagal menghapus foto lama:", e);
  }
}

function pasangPratinjauFoto(inputFileId, previewElId) {
  const input = document.getElementById(inputFileId);
  const preview = document.getElementById(previewElId);
  if (!input || !preview) return;
  input.addEventListener("change", () => {
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (!apakahFileFotoAman(file)) {
        tampilkanToast("Format foto harus berupa JPG, PNG, WebP, GIF, atau AVIF (bukan SVG).", "gagal");
        input.value = "";
        lepasBlobPratinjau(preview);
        preview.innerHTML = "";
        return;
      }
      if (file.size > MAKS_UKURAN_FILE) {
        tampilkanToast(`Ukuran file terlalu besar (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maksimal upload adalah 5 MB.`, "gagal");
        input.value = "";
        lepasBlobPratinjau(preview);
        preview.innerHTML = "";
        return;
      }
      lepasBlobPratinjau(preview);
      const url = URL.createObjectURL(file);
      preview.dataset.blobUrl = url;
      preview.innerHTML = `
        <div class="inline-flex items-center gap-2 p-1.5 bg-surface-container-low rounded-xl border border-surface-container">
          <img alt="Pratinjau Foto" class="w-16 h-16 object-cover rounded-lg shadow-xs">
          <div class="flex flex-col text-xs pr-2">
            <span class="font-semibold text-on-surface">Foto baru dipilih</span>
            <span class="text-secondary">${(file.size / (1024 * 1024)).toFixed(2)} MB</span>
          </div>
        </div>
      `;
      const imgEl = preview.querySelector("img");
      if (imgEl) imgEl.src = url;
    }
  });
}

function tampilkanFotoLama(previewElId, url) {
  const preview = document.getElementById(previewElId);
  if (!preview) return;
  lepasBlobPratinjau(preview);
  const aman = urlGambarAman(url);
  preview.innerHTML = aman ? `
    <div class="inline-flex items-center gap-2 p-1.5 bg-surface-container-low rounded-xl border border-surface-container">
      <img src="${aman}" alt="Foto Saat Ini" class="w-16 h-16 object-cover rounded-lg shadow-xs">
      <span class="text-xs text-secondary pr-2">Foto saat ini</span>
    </div>
  ` : "";
}

// ---------- Bantuan Excel (dipakai impor/unduh anggota dan unduh pendaftar) ----------
function tanggalWib(iso) {
  if (!iso) return "";
  try { return new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 16); } catch (e) { return ""; }
}

function namaSheetAman(nama, dipakai) {
  const dasar = String(nama).replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Sheet";
  let hasil = dasar, i = 2;
  while (dipakai.has(hasil.toLowerCase())) {
    const akhiran = ` (${i++})`;
    hasil = dasar.slice(0, 31 - akhiran.length) + akhiran;
  }
  dipakai.add(hasil.toLowerCase());
  return hasil;
}

function tambahSheetExcel(wb, nama, kolom, baris, dipakai, bernomor) {
  const isi = bernomor ? baris.map((r, i) => ({ No: i + 1, ...r })) : baris;
  const judul = bernomor ? ["No", ...kolom] : kolom;
  const ws = XLSX.utils.json_to_sheet(amankanBarisExcel(isi), { header: judul });
  ws["!cols"] = judul.map(k => ({ wch: Math.min(50, Math.max(String(k).length, ...isi.map(r => String(r[k] ?? "").length)) + 2) }));
  if (isi.length) ws["!autofilter"] = { ref: ws["!ref"] };
  XLSX.utils.book_append_sheet(wb, ws, namaSheetAman(nama, dipakai));
}

// Kelompok per angkatan: angkatan terbaru dulu, "Tanpa angkatan" paling akhir.
function kelompokkanPerAngkatan(baris) {
  const peta = new Map();
  baris.forEach(r => {
    const k = String(r.Angkatan || "").trim() || "Tanpa angkatan";
    if (!peta.has(k)) peta.set(k, []);
    peta.get(k).push(r);
  });
  return [...peta.entries()].sort((a, b) => ((a[0] === "Tanpa angkatan") - (b[0] === "Tanpa angkatan")) || b[0].localeCompare(a[0]));
}

function urutkanNamaId(a, b) { return String(a).localeCompare(String(b), "id"); }

function tanggalHariIni() { return new Date().toISOString().slice(0, 10); }

// ---------- Impor: pembacaan berkas ----------
function kunciKolom(k) {
  return String(k || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[*\s_]/g, "");
}

// Hasil: { baris: [...siap simpan], masalah: ["Baris 5: ...", ...] }. Nomor baris = nomor baris di Excel.
function bacaBerkasAnggota(wb) {
  const ws = wb.Sheets["Data"] || wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false, blankrows: true });
  if (!aoa.length) return { baris: [], masalah: [], kosong: true };
  const peta = {};
  aoa[0].forEach((h, i) => { const k = kunciKolom(h); if (k && !(k in peta)) peta[k] = i; });
  if (!("nama" in peta)) return { baris: [], masalah: ["Kolom \"Nama\" tidak ditemukan di baris 1. Gunakan template terbaru dan jangan ubah judul kolom."] };
  const ambil = (r, k) => (k in peta ? String(r[peta[k]] ?? "").trim().replace(/\s+/g, " ") : "");
  const baris = [], masalah = [];
  const nimDi = new Map();
  for (let i = 1; i < aoa.length; i++) {
    const r = aoa[i];
    if (!r.some(s => String(s ?? "").trim() !== "")) continue;
    const no = i + 1;
    const nama = ambil(r, "nama"), nim = ambil(r, "nim"), angkatan = ambil(r, "angkatan");
    const jabatan = ambil(r, "jabatan"), statusMentah = ambil(r, "status");
    const salah = [];
    if (nama.length < 2) salah.push("Nama kosong atau terlalu pendek");
    if (!/^\d{4}$/.test(angkatan) || +angkatan < 2000 || +angkatan > 2100) salah.push(angkatan ? `Angkatan \"${angkatan}\" tidak valid (tulis 4 angka, misalnya 2023)` : "Angkatan wajib diisi");
    let status = "Aktif";
    if (statusMentah) {
      const s = statusMentah.toLowerCase();
      if (s === "aktif") status = "Aktif"; else if (s === "nonaktif") status = "Nonaktif";
      else salah.push(`Status \"${statusMentah}\" tidak valid (pilih Aktif atau Nonaktif)`);
    }
    if (nim) {
      if (nimDi.has(nim)) salah.push(`NIM ${nim} sudah dipakai di baris ${nimDi.get(nim)}`);
      else nimDi.set(nim, no);
    }
    if (salah.length) { masalah.push(`Baris ${no}: ${salah.join("; ")}`); continue; }
    baris.push({ nama, nim: nim || null, jabatan: jabatan || null, angkatan, status, kategori: "Anggota" });
  }
  return { baris, masalah };
}

// ---------- Unduh data anggota (lengkap, per angkatan) ----------
const KOLOM_ANGGOTA_EXCEL = (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.KOLOM_ANGGOTA_EXCEL) || [
  "Nama", "NIM", "Angkatan", "Status", "Kepengurusan Saat Ini", "Riwayat Pengurus", "Jabatan / Keterangan",
  "Program Studi", "No. WhatsApp", "Email", "Tempat Lahir", "Tanggal Lahir", "Alasan Bergabung",
  "Tanggal Mendaftar (WIB)", "Status Pendaftaran", "Dicatat di Data (WIB)",
];

// Data kontak ada di tabel pendaftaran (hanya admin yang bisa membaca). Dicocokkan lewat NIM, atau nama bila salah satu NIM kosong.
function cariPendaftarUntukAnggota(daftar, a) {
  if (!daftar) return null;
  const nim = String(a.nim || "").trim(), kunci = rapikanNama(a.nama);
  const cocok = daftar.filter(p => {
    const pn = String(p.nim || "").trim();
    if (nim && pn) return nim === pn;
    return rapikanNama(p.nama) === kunci;
  });
  cocok.sort((x, y) => ((y.status === "Diterima") - (x.status === "Diterima")) || String(y.created_at).localeCompare(String(x.created_at)));
  return cocok[0] || null;
}

async function ambilDataAnggotaLengkap() {
  const [ang, kep, daf] = await Promise.all([
    supabaseClient.from("anggota").select("*").eq("kategori", "Anggota"),
    supabaseClient.from("kepengurusan").select("anggota_id, periode, jabatan, divisi, aktif"),
    supabaseClient.from("pendaftaran").select("*"),
  ]);
  if (ang.error) throw ang.error;
  const peta = new Map();
  (kep.error ? [] : (kep.data || [])).forEach(k => { if (!peta.has(k.anggota_id)) peta.set(k.anggota_id, []); peta.get(k.anggota_id).push(k); });
  const pendaftar = daf.error ? null : (daf.data || []);
  const fmt = k => `${k.jabatan} \u00b7 ${k.divisi} (${k.periode})`;
  const baris = (ang.data || []).map(a => {
    const keps = peta.get(a.id) || [];
    const p = cariPendaftarUntukAnggota(pendaftar, a);
    return {
      Nama: a.nama, NIM: a.nim || "", Angkatan: String(a.angkatan || "").trim(), Status: a.status,
      "Kepengurusan Saat Ini": keps.filter(k => k.aktif).sort((x, y) => String(y.periode).localeCompare(String(x.periode))).map(fmt).join("; "),
      "Riwayat Pengurus": keps.filter(k => !k.aktif).sort((x, y) => String(y.periode).localeCompare(String(x.periode))).map(fmt).join("; "),
      "Jabatan / Keterangan": a.jabatan || "",
      "Program Studi": p?.program_studi || "", "No. WhatsApp": p?.no_wa || "", Email: p?.email || "",
      "Tempat Lahir": p?.tempat_lahir || "", "Tanggal Lahir": p?.tanggal_lahir || "",
      "Alasan Bergabung": p?.alasan || "",
      "Tanggal Mendaftar (WIB)": tanggalWib(p?.created_at), "Status Pendaftaran": p?.status || "",
      "Dicatat di Data (WIB)": tanggalWib(a.created_at),
      _pengurusAktif: keps.some(k => k.aktif),
    };
  });
  baris.sort((x, y) => (String(y.Angkatan).localeCompare(String(x.Angkatan))) || urutkanNamaId(x.Nama, y.Nama));
  return { baris, kepGagal: !!kep.error, dafGagal: daf.error };
}

async function isiPilihanAngkatanUnduh() {
  const sel = document.getElementById("pilih-angkatan-unduh");
  if (!sel) return;
  const { data } = await supabaseClient.from("anggota").select("angkatan").eq("kategori", "Anggota");
  const daftar = [...new Set((data || []).map(r => String(r.angkatan || "").trim() || "Tanpa angkatan"))]
    .sort((a, b) => ((a === "Tanpa angkatan") - (b === "Tanpa angkatan")) || b.localeCompare(a));
  const lama = sel.value;
  sel.innerHTML = `<option value="semua">Semua angkatan (data lengkap + rincian)</option>` +
    daftar.map(a => `<option value="${escapeHtml(a)}">${a === "Tanpa angkatan" ? "Tanpa angkatan" : "Angkatan " + escapeHtml(a)}</option>`).join("");
  sel.value = daftar.includes(lama) ? lama : "semua";
}

async function unduhDataAnggotaExcel() {
  const tombol = document.getElementById("tombol-unduh-excel-anggota");
  const pilih = document.getElementById("pilih-angkatan-unduh")?.value || "semua";
  if (typeof XLSX === "undefined") { tampilkanToast("Pustaka Excel belum termuat. Muat ulang halaman.", "gagal"); return; }
  const teksAsal = tombol ? tombol.innerHTML : "";
  if (tombol) { tombol.disabled = true; tombol.querySelector("span:last-child").textContent = "Menyiapkan..."; }
  try {
    const d = await ambilDataAnggotaLengkap();
    let baris = d.baris;
    if (pilih !== "semua") baris = baris.filter(r => (r.Angkatan || "Tanpa angkatan") === pilih);
    if (!baris.length) { tampilkanToast("Tidak ada anggota untuk diunduh.", "gagal"); return; }
    const wb = XLSX.utils.book_new(), dipakai = new Set();
    const sheets = (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.siapkanSheetAnggota)
      ? HimpalubiHelpers.siapkanSheetAnggota(baris, pilih)
      : [{ nama: pilih === "semua" ? "Semua Angkatan" : pilih, kolom: KOLOM_ANGGOTA_EXCEL, baris: baris.map(({ _pengurusAktif, ...s }) => s), bernomor: true }];
    sheets.forEach(s => tambahSheetExcel(wb, s.nama, s.kolom, s.baris, dipakai, s.bernomor));
    const berkas = pilih === "semua"
      ? `data-anggota-himpalubi-semua-angkatan-${tanggalHariIni()}.xlsx`
      : `data-anggota-himpalubi-angkatan-${pilih.replace(/[^\w-]+/g, "-")}-${tanggalHariIni()}.xlsx`;
    XLSX.writeFile(wb, berkas);
    tampilkanToast(
      d.dafGagal ? "Data diunduh, tetapi kontak (WhatsApp, email) tidak ikut karena data pendaftaran gagal dibaca."
        : d.kepGagal ? "Data diunduh, tetapi riwayat pengurus tidak ikut karena gagal dibaca."
          : `${baris.length} data lengkap anggota diunduh.`,
      d.dafGagal || d.kepGagal ? "gagal" : "sukses");
  } catch (err) {
    console.error(err);
    tampilkanToast("Gagal mengambil data anggota.", "gagal");
  } finally {
    if (tombol) { tombol.disabled = false; tombol.innerHTML = teksAsal; }
  }
}

// ---------- Unduh data pendaftar (salinan cadangan, semua isian formulir) ----------
const KOLOM_PENDAFTAR_EXCEL = (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.KOLOM_PENDAFTAR_EXCEL) || [
  "Nama", "NIM", "Program Studi", "Angkatan", "No. WhatsApp", "Email",
  "Tempat Lahir", "Tanggal Lahir", "Alasan Bergabung", "Status", "Waktu Daftar (WIB)", "Persetujuan Data (WIB)", "ID Pendaftar",
];

async function unduhPendaftarExcel() {
  const tombol = document.getElementById("tombol-unduh-excel-pendaftar");
  const status = document.getElementById("pilih-status-unduh-pendaftar")?.value || "semua";
  const verifikasi = document.getElementById("pilih-verifikasi-pendaftar")?.value || "semua";
  const kataCari = document.querySelector('input[data-cari-tabel="tabel-pendaftaran"]')?.value.trim().toLowerCase() || "";
  const inputAngkatan = document.getElementById("pilih-angkatan-unduh-pendaftar")?.value.trim() || "";
  const angkatanKetik = inputAngkatan.replace(/^angkatan\s+/i, "").trim();
  const angkatanPilih = !angkatanKetik || /^semua(?:\s+angkatan)?$/i.test(angkatanKetik) ? "semua" : angkatanKetik;
  if (typeof XLSX === "undefined") { tampilkanToast("Pustaka Excel belum termuat. Muat ulang halaman.", "gagal"); return; }
  const amanFormula = (v) => (typeof HimpalubiExport !== "undefined" && HimpalubiExport.netralisasiFormula) ? HimpalubiExport.netralisasiFormula(v) : v;
  const teksAsal = tombol ? tombol.innerHTML : "";
  if (tombol) { tombol.disabled = true; tombol.querySelector("span:last-child").textContent = "Menyiapkan..."; }
  try {
    const { data, error } = await supabaseClient.from("pendaftaran").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    const semua = data || [];
    let baris = semua.map(p => ({
      Nama: amanFormula(p.nama), NIM: amanFormula(p.nim || ""), "Program Studi": amanFormula(p.program_studi || ""),
      Angkatan: amanFormula(String(p.angkatan || "").trim()),
      Periode: amanFormula(p.periode || p.angkatan || ""),
      "No. WhatsApp": amanFormula(p.no_wa || ""), Email: amanFormula(p.email || ""),
      "Tempat Lahir": amanFormula(p.tempat_lahir || ""), "Tanggal Lahir": amanFormula(p.tanggal_lahir || ""),
      "Alasan Bergabung": amanFormula(p.alasan || ""),
      Status: p.status || "Menunggu",
      "Verifikasi Admin": p.verifikasi_admin || "Belum Diverifikasi",
      "Catatan Admin": amanFormula(p.catatan_admin || ""),
      "Waktu Daftar (WIB)": tanggalWib(p.created_at),
      "Persetujuan Data (WIB)": tanggalWib(p.setuju_pada), "ID Pendaftar": p.id,
      _cariRaw: [p.nama, p.nim, p.program_studi, p.email, p.no_wa, p.angkatan, p.periode, p.status].join(" ").toLowerCase(),
    }));
    if (status !== "semua") baris = baris.filter(r => r.Status === status);
    if (verifikasi !== "semua") baris = baris.filter(r => r["Verifikasi Admin"] === verifikasi);
    if (angkatanPilih !== "semua") baris = baris.filter(r => (String(r.Angkatan || "").replace(/^'/, "") || "Tanpa angkatan") === angkatanPilih);
    if (kataCari) baris = baris.filter(r => r._cariRaw.includes(kataCari));
    baris = baris.map(({ _cariRaw, ...rest }) => rest);
    if (!baris.length) { tampilkanToast("Tidak ada data pendaftar untuk diunduh.", "gagal"); return; }
    const wb = XLSX.utils.book_new(), dipakai = new Set();
    const kolomEkspor = [...KOLOM_PENDAFTAR_EXCEL, "Periode", "Verifikasi Admin", "Catatan Admin"]
      .filter((k, idx, arr) => arr.indexOf(k) === idx);
    const sheets = (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.siapkanSheetPendaftar)
      ? HimpalubiHelpers.siapkanSheetPendaftar(baris, angkatanPilih).map(s => ({
        ...s,
        kolom: [...s.kolom, "Periode", "Verifikasi Admin", "Catatan Admin"].filter((k, idx, arr) => arr.indexOf(k) === idx),
      }))
      : [{ nama: angkatanPilih === "semua" ? "Semua Pendaftar" : angkatanPilih, kolom: kolomEkspor, baris, bernomor: true }];
    sheets.forEach(s => tambahSheetExcel(wb, s.nama, s.kolom, s.baris, dipakai, s.bernomor));
    const bagian = [status !== "semua" ? status.toLowerCase() : null, angkatanPilih !== "semua" ? "angkatan-" + angkatanPilih.replace(/[^\w-]+/g, "-") : null].filter(Boolean).join("-");
    XLSX.writeFile(wb, `data-pendaftar-himpalubi${bagian ? "-" + bagian : ""}-${tanggalHariIni()}.xlsx`);
    tampilkanToast(`${baris.length} data lengkap pendaftar diunduh.`, "sukses");
  } catch (err) {
    console.error(err);
    tampilkanToast("Gagal mengambil data pendaftar.", "gagal");
  } finally {
    if (tombol) { tombol.disabled = false; tombol.innerHTML = teksAsal; }
  }
}

async function muatOpsiAngkatanPendaftar() {
  const daftar = document.getElementById("opsi-angkatan-unduh-pendaftar");
  if (!daftar) return;
  const { data, error } = await supabaseClient.from("pendaftaran").select("angkatan");
  if (error) {
    console.warn("Gagal memuat saran angkatan pendaftar:", error);
    return;
  }
  const angkatan = [...new Set((data || []).map(p => String(p.angkatan || "").trim() || "Tanpa angkatan"))]
    .sort((a, b) => ((a === "Tanpa angkatan") - (b === "Tanpa angkatan")) || b.localeCompare(a, "id", { numeric: true }));
  daftar.replaceChildren();
  const semua = document.createElement("option");
  semua.value = "Semua angkatan";
  daftar.appendChild(semua);
  angkatan.forEach(a => {
    const opsi = document.createElement("option");
    opsi.value = a;
    opsi.label = a === "Tanpa angkatan" ? a : "Angkatan " + a;
    daftar.appendChild(opsi);
  });
}

function pasangUnduhPendaftar() {
  document.getElementById("tombol-unduh-excel-pendaftar")?.addEventListener("click", unduhPendaftarExcel);
  void muatOpsiAngkatanPendaftar();
}

function pasangImportExportAnggota() {
  const tombolTemplate = document.getElementById("tombol-unduh-template-anggota");
  const inputImport = document.getElementById("input-import-anggota");
  const tombolExport = document.getElementById("tombol-unduh-excel-anggota");
  const pesanEl = document.getElementById("pesan-import-anggota");

  isiPilihanAngkatanUnduh();

  if (tombolTemplate) {
    // Template tersedia sebagai berkas siap pakai (ada kolom wajib, pilihan Status, dan sheet Panduan).
    tombolTemplate.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = "../unduhan/template-import-anggota-himpalubi.xlsx";
      a.download = "template-import-anggota-himpalubi.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
  }

  if (inputImport) {
    inputImport.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!/\.(xlsx|xls|csv)$/i.test(file.name || "")) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Format berkas tidak didukung. Pilih berkas Excel (.xlsx, .xls) atau .csv.";
        inputImport.value = "";
        return;
      }
      if (file.size > MAKS_UKURAN_FILE) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = `Ukuran berkas terlalu besar (${(file.size / (1024 * 1024)).toFixed(2)} MB). Batas maksimal adalah 5 MB.`;
        inputImport.value = "";
        return;
      }
      pesanEl.className = "form-message info";
      pesanEl.textContent = "Membaca berkas data...";

      try {
        const data = await file.arrayBuffer();
        const wb = XLSX.read(data, { cellFormula: false, cellHTML: false, sheetStubs: false });
        const hasil = bacaBerkasAnggota(wb);

        if (hasil.kosong || (!hasil.baris.length && !hasil.masalah.length)) {
          pesanEl.className = "form-message error";
          pesanEl.textContent = "Berkas kosong. Isi data pada sheet \"Data\" mulai baris 2.";
          return;
        }
        if (hasil.masalah.length) {
          const tampil = hasil.masalah.slice(0, 8).join(" \u2022 ");
          const sisa = hasil.masalah.length > 8 ? ` \u2022 dan ${hasil.masalah.length - 8} masalah lain.` : "";
          pesanEl.className = "form-message error";
          pesanEl.textContent = `Impor dibatalkan, belum ada data yang disimpan. ${hasil.masalah.length} masalah ditemukan: ${tampil}${sisa}`;
          inputImport.value = "";
          return;
        }
        const payload = hasil.baris;
        if (payload.length > 500) {
          pesanEl.className = "form-message error";
          pesanEl.textContent = `Terlalu banyak baris (${payload.length}). Impor maksimal 500 baris per berkas.`;
          return;
        }

        const daftar = await ambilIdentitasAnggota();
        const baru = [];
        const dilengkapi = [];
        let dilewati = 0;
        payload.forEach((x) => {
          const sama = cocokkanAnggota(daftar, x);
          if (!sama) { baru.push(x); return; }
          const patch = lengkapiDataAnggota(sama.baris, x);
          if (Object.keys(patch).length) dilengkapi.push({ id: sama.baris.id, patch });
          else dilewati++;
        });

        if (baru.length) {
          const { error } = await supabaseClient.from("anggota").insert(baru);
          if (error) {
            pesanEl.className = "form-message error";
            pesanEl.textContent = "Gagal mengimpor: " + error.message;
            console.error(error);
            return;
          }
        }
        const hasilLengkapi = await Promise.all(dilengkapi.map(d => supabaseClient.from("anggota").update(d.patch).eq("id", d.id)));
        const gagalLengkapi = hasilLengkapi.filter(h => h.error).length;

        pesanEl.className = "form-message success";
        pesanEl.textContent = `${baru.length} anggota baru ditambahkan, ${dilengkapi.length - gagalLengkapi} data lama dilengkapi (NIM/angkatan), ${dilewati} dilewati karena sudah ada.` +
          (gagalLengkapi ? ` ${gagalLengkapi} gagal dilengkapi.` : "");
        tampilkanToast(`${baru.length} anggota baru, ${dilengkapi.length - gagalLengkapi} dilengkapi, ${dilewati} dilewati.`, "sukses");
        inputImport.value = "";
        muatTabelOrang("Anggota", "tabel-anggota");
        muatRingkasan();
        isiPilihanAngkatanUnduh();
      } catch (err) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Gagal membaca berkas. Pastikan format file .xlsx, .xls, atau .csv.";
        console.error(err);
      }
    });
  }

  if (tombolExport) tombolExport.addEventListener("click", unduhDataAnggotaExcel);
}

// ================= TAB DALAM 1 SECTION (Kelola Konten) =================
function pasangSubTab(containerSelector) {
  if (window._subTabTerpasang) return;
  window._subTabTerpasang = true;

  document.addEventListener("click", (e) => {
    const tabBtn = e.target.closest(".tab-btn[data-tab-target]");
    if (!tabBtn) return;
    e.preventDefault();

    const targetId = tabBtn.dataset.tabTarget;
    const parentContainer = tabBtn.closest(".admin-section") || tabBtn.closest("main") || document;
    const tabSwitch = tabBtn.closest(".tab-switch") || parentContainer;

    tabSwitch.querySelectorAll(".tab-btn").forEach(btn => {
      const isAktif = btn === tabBtn;
      btn.classList.toggle("aktif", isAktif);
      btn.setAttribute("aria-selected", isAktif ? "true" : "false");
    });

    parentContainer.querySelectorAll(".tab-panel").forEach(panel => {
      const isTarget = panel.id === targetId;
      panel.hidden = !isTarget;
      panel.classList.toggle("aktif", isTarget);
    });
  });
}

// ================= UNDUH WORD (html-docx-js) =================
function buatDocxDanUnduh(html, namaFile) {
  const htmlLengkap = `<html><head><meta charset="utf-8"></head><body style="font-family: Calibri, Arial, sans-serif;">${html}</body></html>`;
  const blob = htmlDocx.asBlob(htmlLengkap);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function namaFileAman(teks) {
  return teks.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
}

async function unduhSatuKonten(id, kategori) {
  const { data, error } = await supabaseClient.from("berita").select("*").eq("id", id).single();
  if (error || !data) { tampilkanToast("Gagal mengambil data.", "gagal"); return; }
  const isiHtml = `
    <h1>${escapeHtml(data.judul)}</h1>
    <p><em>${formatTanggal(data.tanggal)}${data.penulis ? " &middot; " + escapeHtml(data.penulis) : ""}</em></p>
    ${(data.isi || "").split(/\n+/).filter(Boolean).map(p => `<p>${formatTeksTebalDocx(p)}</p>`).join("")}
  `;
  buatDocxDanUnduh(isiHtml, `${namaFileAman(data.judul)}.docx`);
}

async function unduhSatuProgram(id) {
  const { data, error } = await supabaseClient.from("program_kerja").select("*").eq("id", id).single();
  if (error || !data) { tampilkanToast("Gagal mengambil data program.", "gagal"); return; }
  const isiHtml = `
    <h1>${escapeHtml(data.nama_program)}</h1>
    <p><em>Divisi: ${escapeHtml(data.divisi)} &middot; Status: ${escapeHtml(data.status)}</em></p>
    ${data.deskripsi ? `<p>${escapeHtml(data.deskripsi)}</p>` : ""}
  `;
  buatDocxDanUnduh(isiHtml, `${namaFileAman(data.nama_program)}.docx`);
}

async function unduhSemuaKonten(kategori, namaTombolId) {
  const tombol = document.getElementById(namaTombolId);
  const labelAsli = tombol ? tombol.innerHTML : "";
  if (tombol) {
    tombol.disabled = true;
    tombol.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Menyiapkan file...</span>
    `;
  }

  const { data, error } = await supabaseClient.from("berita").select("*").eq("kategori", kategori).order("tanggal", { ascending: false });

  if (tombol) {
    tombol.disabled = false;
    tombol.innerHTML = labelAsli;
  }

  if (error || !data || !data.length) { tampilkanToast(`Tidak ada ${kategori.toLowerCase()} untuk diunduh.`, "gagal"); return; }

  const isiHtml = data.map(b => `
    <h1>${escapeHtml(b.judul)}</h1>
    <p><em>${formatTanggal(b.tanggal)}${b.penulis ? " &middot; " + escapeHtml(b.penulis) : ""}</em></p>
    ${(b.isi || "").split(/\n+/).filter(Boolean).map(p => `<p>${formatTeksTebalDocx(p)}</p>`).join("")}
    <hr>
  `).join("");

  buatDocxDanUnduh(
    `<h1 style="text-align:center;">Kumpulan ${escapeHtml(kategori)} HIMPALUBI</h1><hr>${isiHtml}`,
    `kumpulan-${kategori.toLowerCase()}-himpalubi-${new Date().toISOString().slice(0, 10)}.docx`
  );
}

async function unduhSemuaProgram() {
  const tombol = document.getElementById("tombol-unduh-word-program");
  const labelAsli = tombol ? tombol.innerHTML : "";
  if (tombol) {
    tombol.disabled = true;
    tombol.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Menyiapkan file...</span>
    `;
  }

  const { data, error } = await supabaseClient.from("program_kerja").select("*").order("divisi");

  if (tombol) {
    tombol.disabled = false;
    tombol.innerHTML = labelAsli;
  }

  if (error || !data || !data.length) { tampilkanToast("Tidak ada data program kerja untuk diunduh.", "gagal"); return; }

  const isiHtml = data.map(p => `
    <h1>${escapeHtml(p.nama_program)}</h1>
    <p><em>Divisi: ${escapeHtml(p.divisi)} &middot; Status: ${escapeHtml(p.status)}</em></p>
    ${p.deskripsi ? `<p>${escapeHtml(p.deskripsi)}</p>` : ""}
    <hr>
  `).join("");

  buatDocxDanUnduh(
    `<h1 style="text-align:center;">Kumpulan Program Kerja HIMPALUBI</h1><hr>${isiHtml}`,
    `kumpulan-program-kerja-himpalubi-${new Date().toISOString().slice(0, 10)}.docx`
  );
}

// ================= TEMPLATE MODULAR ADMIN (Fallback Bersih) =================
const adminSidebarTemplate = `
<aside
  id="admin-sidebar"
  class="admin-sidebar"
  aria-label="Navigasi samping admin">

  <div class="admin-sidebar__header">
    <a href="#ringkasan" data-section="ringkasan" class="admin-sidebar__brand">
      <picture>
        <source srcset="../img/logo.webp" type="image/webp">
        <img src="../img/logo.png" alt="Logo HIMPALUBI" width="40" height="40" class="admin-sidebar__logo">
      </picture>
      <div class="flex flex-col min-w-0">
        <span class="text-base font-extrabold text-on-surface tracking-tight leading-none">HIMPALUBI</span>
        <span class="text-[11px] text-primary font-semibold tracking-wide uppercase mt-1">Panel Admin</span>
      </div>
    </a>

    <button
      type="button"
      id="tombol-tutup-sidebar"
      class="admin-sidebar__close"
      aria-label="Sembunyikan menu samping"
      title="Sembunyikan menu samping">
      <span class="material-symbols-outlined text-[20px] admin-sidebar__close-desktop" aria-hidden="true">chevron_left</span>
      <span class="material-symbols-outlined text-[20px] admin-sidebar__close-mobile" aria-hidden="true">close</span>
    </button>
  </div>

  <nav aria-label="Navigasi admin" class="admin-sidebar__nav custom-scrollbar">
    <div class="admin-nav-primary">
      <a href="#ringkasan" data-section="ringkasan" class="admin-nav-link" aria-current="page">
        <span class="material-symbols-outlined nav-icon" aria-hidden="true">dashboard</span>
        <span>Dashboard</span>
      </a>
    </div>

    <div class="admin-nav-accordion" data-nav-group="organisasi">
      <button type="button" class="admin-nav-accordion__trigger" aria-expanded="false" aria-controls="nav-sub-organisasi" data-nav-toggle="organisasi">
        <span class="admin-nav-accordion__title">
          <span class="material-symbols-outlined nav-group-icon" aria-hidden="true">corporate_fare</span>
          <span>Organisasi</span>
        </span>
        <span class="material-symbols-outlined admin-nav-accordion__caret" aria-hidden="true">expand_more</span>
      </button>
      <ul id="nav-sub-organisasi" class="admin-nav-accordion__list" hidden>
        <li>
          <a href="#kelola-anggota" data-section="kelola-anggota" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">groups</span>
            <span>Data Anggota</span>
          </a>
        </li>
        <li>
          <a href="#kelola-struktur" data-section="kelola-struktur" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">account_tree</span>
            <span>Struktur Pengurus</span>
          </a>
        </li>
        <li>
          <a href="#kelola-mitra" data-section="kelola-mitra" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">hub</span>
            <span>Direktori &amp; Lokasi</span>
          </a>
        </li>
      </ul>
    </div>

    <div class="admin-nav-accordion" data-nav-group="pendaftaran">
      <button type="button" class="admin-nav-accordion__trigger" aria-expanded="false" aria-controls="nav-sub-pendaftaran" data-nav-toggle="pendaftaran">
        <span class="admin-nav-accordion__title">
          <span class="material-symbols-outlined nav-group-icon" aria-hidden="true">how_to_reg</span>
          <span>Pendaftaran &amp; Rekrutmen</span>
        </span>
        <span class="admin-nav-accordion__meta">
          <span id="badge-grup-pendaftaran" hidden class="admin-nav-badge" aria-label="tindak lanjut"></span>
          <span class="material-symbols-outlined admin-nav-accordion__caret" aria-hidden="true">expand_more</span>
        </span>
      </button>
      <ul id="nav-sub-pendaftaran" class="admin-nav-accordion__list" hidden>
        <li>
          <a href="#kelola-pendaftaran" data-section="kelola-pendaftaran" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">group_add</span>
            <span class="flex-1">Manajemen Anggota Baru</span>
            <span id="badge-pendaftar" hidden class="admin-nav-badge" aria-label="pendaftar anggota baru menunggu"></span>
          </a>
        </li>
        <li>
          <a href="#kelola-oprec" data-section="kelola-oprec" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">badge</span>
            <span class="flex-1">Manajemen OPREC Pengurus</span>
            <span id="badge-oprec" hidden class="admin-nav-badge" aria-label="pendaftar oprec menunggu"></span>
          </a>
        </li>
        <li>
          <a href="#kelola-kepanitiaan" data-section="kelola-kepanitiaan" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">event_available</span>
            <span class="flex-1">Manajemen Kepanitiaan</span>
            <span id="badge-kepanitiaan" hidden class="admin-nav-badge" aria-label="pendaftar kepanitiaan menunggu"></span>
          </a>
        </li>
        <li>
          <a href="#kelola-aspirasi" data-section="kelola-aspirasi" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">forum</span>
            <span class="flex-1">Aspirasi Masuk</span>
            <span id="badge-aspirasi" hidden class="admin-nav-badge" aria-label="pesan belum dibaca"></span>
          </a>
        </li>
      </ul>
    </div>

    <div class="admin-nav-accordion" data-nav-group="konten">
      <button type="button" class="admin-nav-accordion__trigger" aria-expanded="false" aria-controls="nav-sub-konten" data-nav-toggle="konten">
        <span class="admin-nav-accordion__title">
          <span class="material-symbols-outlined nav-group-icon" aria-hidden="true">article</span>
          <span>Konten Website</span>
        </span>
        <span class="material-symbols-outlined admin-nav-accordion__caret" aria-hidden="true">expand_more</span>
      </button>
      <ul id="nav-sub-konten" class="admin-nav-accordion__list" hidden>
        <li>
          <a href="#kelola-konten" data-section="kelola-konten" data-open-tab="tab-berita" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">newspaper</span>
            <span>Berita &amp; Artikel</span>
          </a>
        </li>
        <li>
          <a href="#kelola-konten" data-section="kelola-konten" data-open-tab="tab-kegiatan" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">event</span>
            <span>Kegiatan</span>
          </a>
        </li>
        <li>
          <a href="#kelola-konten" data-section="kelola-konten" data-open-tab="tab-program" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">checklist</span>
            <span>Program Kerja</span>
          </a>
        </li>
        <li>
          <a href="#kelola-galeri" data-section="kelola-galeri" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">photo_library</span>
            <span>Galeri Dokumentasi</span>
          </a>
        </li>
        <li>
          <a href="#kelola-lomba" data-section="kelola-lomba" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">emoji_events</span>
            <span>Info Lomba</span>
          </a>
        </li>
        <li>
          <a href="#kelola-faq" data-section="kelola-faq" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">quiz</span>
            <span>Tanya Jawab (FAQ)</span>
          </a>
        </li>
        <li>
          <a href="#kelola-testimoni" data-section="kelola-testimoni" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">format_quote</span>
            <span>Testimoni</span>
          </a>
        </li>
      </ul>
    </div>

    <div class="admin-nav-accordion" data-nav-group="sistem">
      <button type="button" class="admin-nav-accordion__trigger" aria-expanded="false" aria-controls="nav-sub-sistem" data-nav-toggle="sistem">
        <span class="admin-nav-accordion__title">
          <span class="material-symbols-outlined nav-group-icon" aria-hidden="true">settings</span>
          <span>Sistem &amp; Pengaturan</span>
        </span>
        <span class="material-symbols-outlined admin-nav-accordion__caret" aria-hidden="true">expand_more</span>
      </button>
      <ul id="nav-sub-sistem" class="admin-nav-accordion__list" hidden>
        <li>
          <a href="#kelola-pengaturan" data-section="kelola-pengaturan" class="admin-nav-link admin-nav-link--sub">
            <span class="material-symbols-outlined nav-icon" aria-hidden="true">tune</span>
            <span>Pengaturan Website</span>
          </a>
        </li>
        <li id="grup-admin-slot" class="contents"></li>
      </ul>
    </div>
  </nav>

  <div class="admin-sidebar__footer">
    <a href="../index.html" target="_blank" rel="noopener noreferrer" class="admin-sidebar__web-link">
      <span class="flex items-center gap-2">
        <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">public</span>
        <span>Lihat Website</span>
      </span>
      <span class="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
    </a>
  </div>

</aside>
`;

const adminNavbarTemplate = `
<header id="admin-top-navbar" class="admin-top-navbar">
  <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
    <button
      type="button"
      id="tombol-buka-sidebar"
      class="admin-sidebar-toggle-btn focus:outline-none focus:ring-2 focus:ring-primary/25"
      aria-controls="admin-sidebar"
      aria-expanded="true"
      aria-label="Sembunyikan menu samping"
      title="Sembunyikan / tampilkan menu samping">
      <span id="ikon-toggle-sidebar" class="material-symbols-outlined text-[22px]" aria-hidden="true">menu_open</span>
    </button>

    <a href="#ringkasan" data-section="ringkasan" class="admin-navbar-brand-mini">
      <picture>
        <source srcset="../img/logo.webp" type="image/webp">
        <img src="../img/logo.png" alt="Logo HIMPALUBI" width="30" height="30">
      </picture>
      <span class="hidden sm:inline text-sm font-extrabold text-on-surface tracking-tight">HIMPALUBI</span>
    </a>

    <span class="admin-navbar-divider" aria-hidden="true"></span>

    <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
      <div class="hidden md:flex items-center gap-1.5 text-xs font-semibold text-secondary">
        <a href="#ringkasan" data-section="ringkasan" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">admin_panel_settings</span>
          <span>Admin</span>
        </a>
        <span class="material-symbols-outlined text-[14px]" aria-hidden="true">chevron_right</span>
      </div>
      <span id="admin-navbar-title" class="text-sm sm:text-base font-bold text-on-surface tracking-tight truncate">
        Dashboard Ringkasan
      </span>
    </div>
  </div>

  <div class="flex items-center gap-2 flex-shrink-0">
    <div class="relative" id="container-profil-navbar">
      <button
        type="button"
        id="btn-profil-navbar"
        class="flex items-center gap-2 p-1 sm:pr-3 sm:pl-1.5 rounded-full bg-surface-container-low/70 hover:bg-surface-container-low border border-surface-container transition-all focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer min-h-[44px]"
        aria-expanded="false"
        aria-haspopup="true"
        aria-label="Menu profil administrator">
        <span id="admin-navbar-avatar" class="w-9 h-9 rounded-full bg-primary text-on-primary font-bold flex items-center justify-center text-xs flex-shrink-0 shadow-xs">
          A
        </span>
        <span class="hidden lg:flex flex-col text-left">
          <span id="admin-navbar-email" class="text-xs font-semibold text-on-surface max-w-[140px] truncate leading-tight">Admin</span>
          <span class="text-[10px] text-secondary leading-tight">Administrator</span>
        </span>
        <span class="material-symbols-outlined text-[18px] text-secondary transition-transform duration-200 hidden sm:inline" id="profil-navbar-caret" aria-hidden="true">expand_more</span>
      </button>

      <div
        id="menu-profil-navbar"
        class="hidden absolute right-0 top-full mt-2 w-60 bg-surface-container-lowest rounded-2xl shadow-xl border border-surface-container p-1.5 z-50 transition-all"
        role="menu">
        <div class="px-3 py-2 border-b border-surface-container mb-1">
          <span class="text-[10px] font-medium text-secondary block uppercase tracking-wider">Masuk sebagai</span>
          <span id="admin-dropdown-email" class="text-xs font-bold text-on-surface block truncate">Memuat...</span>
        </div>
        <button
          type="button"
          id="btn-buka-modal-profil-navbar"
          data-action="buka-modal-profil"
          class="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-on-surface hover:bg-surface-container-low hover:text-primary transition-colors text-left cursor-pointer min-h-[44px]"
          role="menuitem">
          <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">key</span>
          <span>Edit Profil &amp; Ganti Sandi</span>
        </button>
        <a
          href="../index.html"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-secondary hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer min-h-[44px]"
          role="menuitem">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
          <span>Lihat Website</span>
        </a>
        <div class="my-1 border-t border-surface-container"></div>
        <button
          type="button"
          id="tombol-navbar-logout"
          class="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-error hover:bg-error/10 transition-colors text-left cursor-pointer min-h-[44px]"
          role="menuitem">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
          <span>Keluar dari Akun</span>
        </button>
      </div>
    </div>
  </div>
</header>
`;

// ================= MODAL EDIT PROFIL & GANTI KATA SANDI =================
async function bukaModalEditProfil() {
  let modalContainer = document.getElementById("modal-edit-profil-container");
  if (!modalContainer) {
    modalContainer = document.createElement("div");
    modalContainer.id = "modal-edit-profil-container";
    document.body.appendChild(modalContainer);
  }

  let emailAdmin = "Admin";
  try {
    const { data: sesiData } = await supabaseClient.auth.getSession();
    emailAdmin = sesiData?.session?.user?.email || "Admin";
  } catch (e) {
    console.warn("Ambil sesi admin untuk modal:", e);
  }
  const initial = emailAdmin.charAt(0).toUpperCase();

  modalContainer.innerHTML = `
    <div 
      id="backdrop-modal-profil" 
      class="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity duration-200"
      role="dialog" 
      aria-modal="true" 
      aria-labelledby="judul-modal-profil">
      
      <div 
        class="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-2xl w-full max-w-md p-6 relative overflow-hidden transition-all transform animate-fadeIn"
        onclick="event.stopPropagation()">
        
        <!-- Header Modal -->
        <div class="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-surface-container">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center flex-shrink-0">
              <span class="material-symbols-outlined text-[22px]">manage_accounts</span>
            </div>
            <div>
              <h2 id="judul-modal-profil" class="text-base sm:text-lg font-bold text-on-surface tracking-tight leading-tight">
                Edit Profil &amp; Ganti Sandi
              </h2>
              <p class="text-xs text-secondary mt-0.5">Kelola akun dan perbarui kata sandi login admin.</p>
            </div>
          </div>
          
          <button 
            type="button" 
            id="btn-tutup-modal-profil" 
            class="w-11 h-11 rounded-lg flex items-center justify-center text-secondary hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer" 
            aria-label="Tutup modal profil">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <!-- Info Akun Saat Ini -->
        <div class="bg-surface-container-low/70 rounded-xl p-3.5 border border-surface-container mb-5 flex items-center gap-3">
          <div class="w-11 h-11 rounded-full bg-primary text-on-primary font-bold flex items-center justify-center text-sm flex-shrink-0 shadow-xs ring-2 ring-primary/20">
            ${initial}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 mb-0.5">
              <span class="text-xs font-bold text-on-surface truncate">${escapeHtml(emailAdmin)}</span>
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-fixed text-on-primary-fixed-variant">Admin</span>
            </div>
            <p class="text-[11px] text-secondary">Akun aktif terotentikasi di HIMPALUBI</p>
          </div>
        </div>

        <!-- Feedback Message Area -->
        <div id="pesan-modal-profil" class="hidden form-message" role="alert"></div>

        <!-- Form Ganti Sandi -->
        <form id="form-edit-profil-sandi" class="space-y-4">
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="input-sandi-baru" class="block text-xs font-semibold text-on-surface uppercase tracking-wider">
                Kata Sandi Baru
              </label>
              <button type="button" id="btn-toggle-sandi-baru" class="text-[11px] font-medium text-primary hover:underline cursor-pointer focus:outline-none">
                Lihat
              </button>
            </div>
            <div class="relative">
              <input 
                type="password" 
                id="input-sandi-baru" 
                name="sandi_baru" 
                required 
                minlength="6" 
                placeholder="Minimal 6 karakter..." 
                class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all">
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="input-konfirmasi-sandi" class="block text-xs font-semibold text-on-surface uppercase tracking-wider">
                Konfirmasi Kata Sandi Baru
              </label>
              <button type="button" id="btn-toggle-konfirmasi-sandi" class="text-[11px] font-medium text-primary hover:underline cursor-pointer focus:outline-none">
                Lihat
              </button>
            </div>
            <div class="relative">
              <input 
                type="password" 
                id="input-konfirmasi-sandi" 
                name="konfirmasi_sandi" 
                required 
                minlength="6" 
                placeholder="Ulangi kata sandi baru..." 
                class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all">
            </div>
          </div>

          <!-- Tombol Aksi -->
          <div class="pt-2 flex items-center justify-end gap-2.5 border-t border-surface-container">
            <button 
              type="button" 
              id="btn-batal-modal-profil" 
              class="px-4 py-2 rounded-full border border-surface-container text-xs font-semibold text-secondary hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer min-h-[44px]">
              Batal
            </button>
            <button 
              type="submit" 
              id="btn-simpan-modal-profil" 
              class="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold tracking-wide shadow-sm hover:shadow-md transition-all active:scale-[0.98] cursor-pointer min-h-[44px]">
              <span class="material-symbols-outlined text-[16px]">save</span>
              <span>Simpan Kata Sandi</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  `;

  // Attach toggle visibility
  pasangTogglePassword("input-sandi-baru", "btn-toggle-sandi-baru");
  pasangTogglePassword("input-konfirmasi-sandi", "btn-toggle-konfirmasi-sandi");

  // Close handlers
  const tutupModal = () => {
    modalContainer.innerHTML = "";
  };

  document.getElementById("btn-tutup-modal-profil")?.addEventListener("click", tutupModal);
  document.getElementById("btn-batal-modal-profil")?.addEventListener("click", tutupModal);
  document.getElementById("backdrop-modal-profil")?.addEventListener("click", (e) => {
    if (e.target.id === "backdrop-modal-profil") tutupModal();
  });

  // Handle Form Submit
  const form = document.getElementById("form-edit-profil-sandi");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pesanEl = document.getElementById("pesan-modal-profil");
      const btnSimpan = document.getElementById("btn-simpan-modal-profil");
      const sandiBaru = form.sandi_baru.value;
      const konfirmasi = form.konfirmasi_sandi.value;

      pesanEl.classList.add("hidden");
      pesanEl.textContent = "";

      if (sandiBaru.length < 6) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Kata sandi baru minimal harus 6 karakter.";
        pesanEl.classList.remove("hidden");
        return;
      }

      if (sandiBaru !== konfirmasi) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Konfirmasi kata sandi tidak cocok dengan kata sandi baru.";
        pesanEl.classList.remove("hidden");
        return;
      }

      btnSimpan.disabled = true;
      btnSimpan.innerHTML = `
        <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
        <span>Memperbarui...</span>
      `;

      try {
        const { error } = await supabaseClient.auth.updateUser({
          password: sandiBaru,
        });

        btnSimpan.disabled = false;
        btnSimpan.innerHTML = `
          <span class="material-symbols-outlined text-[16px]">save</span>
          <span>Simpan Kata Sandi</span>
        `;

        if (error) {
          pesanEl.className = "form-message error";
          pesanEl.textContent = "Gagal memperbarui kata sandi: " + (error.message || "Terjadi kesalahan.");
          pesanEl.classList.remove("hidden");
          return;
        }

        pesanEl.className = "form-message success";
        pesanEl.textContent = "Kata sandi berhasil diperbarui! Silakan gunakan kata sandi baru untuk login berikutnya.";
        pesanEl.classList.remove("hidden");
        tampilkanToast("Kata sandi berhasil diperbarui.", "sukses");
        form.reset();

        setTimeout(() => {
          tutupModal();
        }, 1800);
      } catch (err) {
        btnSimpan.disabled = false;
        btnSimpan.innerHTML = `
          <span class="material-symbols-outlined text-[16px]">save</span>
          <span>Simpan Kata Sandi</span>
        `;
        pesanEl.className = "form-message error";
        pesanEl.textContent = "Terjadi galat tak terduga: " + (err.message || err);
        pesanEl.classList.remove("hidden");
      }
    });
  }
}

// ================= DROPDOWN PROFIL (Navbar & Sidebar) =================
function pasangDropdownProfil() {
  if (window._dropdownProfilTerpasang) return;
  window._dropdownProfilTerpasang = true;

  function tutupSemuaDropdownProfil() {
    const menuNav = document.getElementById("menu-profil-navbar");
    const caretNav = document.getElementById("profil-navbar-caret");
    const btnNav = document.getElementById("btn-profil-navbar");
    if (menuNav) menuNav.classList.add("hidden");
    if (caretNav) caretNav.classList.remove("rotate-180");
    if (btnNav) btnNav.setAttribute("aria-expanded", "false");

    const menuSide = document.getElementById("menu-profil-sidebar");
    const caretSide = document.getElementById("profil-sidebar-caret");
    const btnSide = document.getElementById("btn-profil-sidebar");
    if (menuSide) menuSide.classList.add("hidden");
    if (caretSide) caretSide.classList.remove("rotate-180");
    if (btnSide) btnSide.setAttribute("aria-expanded", "false");
  }

  document.addEventListener("click", (e) => {
    // 1. Trigger Modal Edit Profil & Ganti Sandi
    const btnBukaModal = e.target.closest("[data-action='buka-modal-profil']");
    if (btnBukaModal) {
      e.preventDefault();
      tutupSemuaDropdownProfil();
      bukaModalEditProfil();
      return;
    }

    // 2. Trigger Dropdown Navbar
    const btnNav = e.target.closest("#btn-profil-navbar");
    if (btnNav) {
      e.preventDefault();
      e.stopPropagation();
      const menuNav = document.getElementById("menu-profil-navbar");
      const caretNav = document.getElementById("profil-navbar-caret");
      if (menuNav) {
        const isHidden = menuNav.classList.toggle("hidden");
        btnNav.setAttribute("aria-expanded", !isHidden);
        if (caretNav) caretNav.classList.toggle("rotate-180", !isHidden);
      }
      return;
    }

    // 3. Trigger Dropdown Sidebar
    const btnSide = e.target.closest("#btn-profil-sidebar");
    if (btnSide) {
      e.preventDefault();
      e.stopPropagation();
      const menuSide = document.getElementById("menu-profil-sidebar");
      const caretSide = document.getElementById("profil-sidebar-caret");
      if (menuSide) {
        const isHidden = menuSide.classList.toggle("hidden");
        btnSide.setAttribute("aria-expanded", !isHidden);
        if (caretSide) caretSide.classList.toggle("rotate-180", !isHidden);
      }
      return;
    }

    // 4. Tombol logout -> buka modal konfirmasi
    const tombolLogout = e.target.closest("#tombol-logout, #tombol-navbar-logout");
    if (tombolLogout) {
      e.preventDefault();
      tutupSemuaDropdownProfil();
      bukaModalKonfirmasiLogout();
      return;
    }

    // 5. Klik di luar atau klik item menu menutup dropdown
    if (!e.target.closest("#container-profil-navbar, #container-profil-sidebar")) {
      tutupSemuaDropdownProfil();
    } else if (e.target.closest("a[role='menuitem'], button[role='menuitem']")) {
      tutupSemuaDropdownProfil();
    }
  });

  // Tombol Escape menutup semua dropdown & modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      tutupSemuaDropdownProfil();
      const modalBackdrop = document.getElementById("backdrop-modal-profil");
      if (modalBackdrop) {
        const modalContainer = document.getElementById("modal-edit-profil-container");
        if (modalContainer) modalContainer.innerHTML = "";
      }
    }
  });
}

// ================= MEMUAT PARTIAL NAVBAR & SIDEBAR =================
async function muatKomponenAdmin() {
  const sidebarSlot = document.getElementById("admin-sidebar-slot");
  const navbarSlot = document.getElementById("admin-navbar-slot");

  if (sidebarSlot && !sidebarSlot.hasChildNodes()) {
    try {
      const res = await fetch("partials/sidebar.html?v=9.0");
      if (res.ok) {
        sidebarSlot.innerHTML = await res.text();
      } else {
        sidebarSlot.innerHTML = adminSidebarTemplate;
      }
    } catch (e) {
      sidebarSlot.innerHTML = adminSidebarTemplate;
    }
  }

  if (navbarSlot && !navbarSlot.hasChildNodes()) {
    try {
      const res = await fetch("partials/navbar.html?v=8.0");
      if (res.ok) {
        navbarSlot.innerHTML = await res.text();
      } else {
        navbarSlot.innerHTML = adminNavbarTemplate;
      }
    } catch (e) {
      navbarSlot.innerHTML = adminNavbarTemplate;
    }
  }

  const tanggalEl = document.getElementById("admin-tanggal-hari-ini");
  if (tanggalEl) {
    try {
      tanggalEl.textContent = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date());
    } catch (_) {}
  }

  pasangNavigasiTab();
  pasangAkordionSidebar();
  pasangPencarianTabelAdmin();
  pasangDrawerMobile();
  pasangSubTab();
  pasangDropdownProfil();
  tampilkanProfilAdmin();
}

// ================= SIDEBAR NAVIGASI SECTION =================
const judulSeksiAdmin = {
  "ringkasan": "Dashboard Ringkasan",
  "kelola-konten": "Kelola Konten & Publikasi",
  "kelola-galeri": "Galeri Dokumentasi",
  "kelola-anggota": "Manajemen Data Anggota",
  "kelola-struktur": "Struktur Pengurus Organisasi",
  "kelola-pendaftaran": "Manajemen Anggota Baru",
  "kelola-oprec": "Manajemen OPREC Pengurus",
  "kelola-kepanitiaan": "Manajemen Kepanitiaan",
  "kelola-aspirasi": "Aspirasi & Pesan Masuk",
  "kelola-faq": "Tanya Jawab (FAQ)",
  "kelola-testimoni": "Testimoni Sivitas",
  "kelola-mitra": "Direktori & Lokasi",
  "kelola-lomba": "Info Lomba",
  "kelola-pengaturan": "Pengaturan Umum Website",
  "kelola-admin": "Kelola Hak Akses Admin"
};

function aktifkanSubTabDalamSeksi(sectionEl, tabTargetId) {
  if (!sectionEl || !tabTargetId) return;
  const tabBtn = sectionEl.querySelector(`.tab-btn[data-tab-target="${tabTargetId}"]`);
  if (!tabBtn) return;
  const tabSwitch = tabBtn.closest(".tab-switch") || sectionEl;
  tabSwitch.querySelectorAll(".tab-btn").forEach(btn => {
    const isAktif = btn === tabBtn;
    btn.classList.toggle("aktif", isAktif);
    btn.setAttribute("aria-selected", isAktif ? "true" : "false");
  });
  sectionEl.querySelectorAll(".tab-panel").forEach(panel => {
    const isTarget = panel.id === tabTargetId;
    panel.hidden = !isTarget;
    panel.classList.toggle("aktif", isTarget);
  });
}

function cariGrupSidebarUntukBagian(idBagian) {
  if (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.grupSidebarUntukBagian) {
    return HimpalubiHelpers.grupSidebarUntukBagian(idBagian);
  }
  const peta = {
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
  return peta[idBagian] || null;
}

function aturGrupSidebarTerbuka(namaGrup, terbuka) {
  const grup = document.querySelector(`.admin-nav-accordion[data-nav-group="${namaGrup}"]`);
  if (!grup) return;
  const trigger = grup.querySelector(".admin-nav-accordion__trigger");
  const list = grup.querySelector(".admin-nav-accordion__list");
  if (trigger) trigger.setAttribute("aria-expanded", terbuka ? "true" : "false");
  if (list) list.hidden = !terbuka;
}

function sinkronkanAkordionSidebar(idBagian, tabTargetId) {
  const grupAktif = cariGrupSidebarUntukBagian(idBagian);
  document.querySelectorAll(".admin-nav-accordion").forEach(grup => {
    const nama = grup.dataset.navGroup;
    const aktif = nama === grupAktif;
    grup.classList.toggle("has-active", aktif);
    if (aktif) aturGrupSidebarTerbuka(nama, true);
  });

  if (tabTargetId) {
    document.querySelectorAll(".admin-sidebar a[data-section]").forEach(l => {
      if (l.dataset.section === idBagian) {
        if (l.dataset.openTab) {
          if (l.dataset.openTab === tabTargetId) l.setAttribute("aria-current", "page");
          else l.removeAttribute("aria-current");
        }
      }
    });
  }
}

function pasangAkordionSidebar() {
  if (window._akordionSidebarTerpasang) return;
  window._akordionSidebarTerpasang = true;

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".admin-nav-accordion__trigger[data-nav-toggle]");
    if (!btn) return;
    e.preventDefault();
    const nama = btn.dataset.navToggle;
    const sedangTerbuka = btn.getAttribute("aria-expanded") === "true";
    aturGrupSidebarTerbuka(nama, !sedangTerbuka);
  });
}

function pasangPencarianTabelAdmin() {
  if (window._pencarianTabelTerpasang) return;
  window._pencarianTabelTerpasang = true;

  document.addEventListener("input", (e) => {
    const input = e.target.closest("input[data-cari-tabel]");
    if (!input) return;
    const tbody = document.getElementById(input.dataset.cariTabel);
    if (!tbody) return;
    const kata = input.value.trim().toLowerCase();
    const baris = Array.from(tbody.querySelectorAll("tr"));
    let tampil = 0;

    baris.forEach(tr => {
      if (tr.classList.contains("baris-kosong-cari")) return;
      const cocok = !kata || tr.textContent.toLowerCase().includes(kata);
      tr.hidden = !cocok;
      if (cocok) tampil += 1;
    });

    let infoKosong = tbody.querySelector("tr.baris-kosong-cari");
    if (kata && tampil === 0) {
      if (!infoKosong) {
        const jmlKolom = tbody.closest("table")?.querySelectorAll("thead th").length || 4;
        infoKosong = document.createElement("tr");
        infoKosong.className = "baris-kosong-cari";
        const td = document.createElement("td");
        td.colSpan = jmlKolom;
        td.className = "py-6 px-4 text-center text-xs text-secondary";
        td.textContent = "Tidak ada data yang cocok pada halaman ini.";
        infoKosong.appendChild(td);
        tbody.appendChild(infoKosong);
      }
      infoKosong.hidden = false;
    } else if (infoKosong) {
      infoKosong.remove();
    }
  });
}

function tampilkanBagianAdmin(idBagian, tabTargetId) {
  if (!idBagian) return;
  const targetSection = document.getElementById(idBagian);
  if (!targetSection) return;

  const sections = document.querySelectorAll(".admin-section");
  sections.forEach(s => s.classList.toggle("aktif", s.id === idBagian));

  let tabAktif = tabTargetId || "";
  if (!tabAktif) {
    const btnAktif = targetSection.querySelector(".tab-btn.aktif[data-tab-target]");
    if (btnAktif) tabAktif = btnAktif.dataset.tabTarget;
  } else {
    aktifkanSubTabDalamSeksi(targetSection, tabAktif);
  }

  const allNavLinks = document.querySelectorAll("a[data-section]");
  allNavLinks.forEach(l => {
    const cocokBagian = l.dataset.section === idBagian;
    const cocokTab = !l.dataset.openTab || !tabAktif || l.dataset.openTab === tabAktif;
    if (cocokBagian && cocokTab) {
      l.setAttribute("aria-current", "page");
    } else {
      l.removeAttribute("aria-current");
    }
  });

  sinkronkanAkordionSidebar(idBagian, tabAktif);

  const titleEl = document.getElementById("admin-navbar-title");
  if (titleEl && judulSeksiAdmin[idBagian]) {
    titleEl.textContent = judulSeksiAdmin[idBagian];
  }

  window.scrollTo({ top: 0, behavior: "instant" });
  if (window.location.hash !== `#${idBagian}`) {
    history.replaceState(null, "", `#${idBagian}`);
  }
  if (idBagian === "kelola-oprec" && typeof window.muatTabelOprec === "function") {
    void window.muatTabelOprec();
  } else if (idBagian === "kelola-kepanitiaan" && typeof window.muatTabelKepanitiaan === "function") {
    void window.muatTabelKepanitiaan();
  } else if (idBagian === "ringkasan" && typeof window.muatRingkasanPendaftaranGabungan === "function") {
    void window.muatRingkasanPendaftaranGabungan();
  }
  tutupDrawerMobile();
}

function pasangNavigasiTab() {
  if (window._navigasiTabTerpasang) {
    const awal = window.location.hash.replace("#", "");
    const bagianAwal = (awal && document.getElementById(awal)) ? awal : "ringkasan";
    tampilkanBagianAdmin(bagianAwal);
    return;
  }
  window._navigasiTabTerpasang = true;

  // 1. Event delegation untuk semua tautan menu sidebar dan tombol data-section
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[data-section]");
    if (link && link.dataset.section) {
      e.preventDefault();
      tampilkanBagianAdmin(link.dataset.section, link.dataset.openTab || "");
    }
  });

  // 2. Hashchange listener untuk bookmark / back-forward browser
  window.addEventListener("hashchange", () => {
    const hash = window.location.hash.replace("#", "");
    if (hash && document.getElementById(hash)) {
      tampilkanBagianAdmin(hash);
    }
  });

  // 3. Muat tampilan awal
  const awal = window.location.hash.replace("#", "");
  const bagianAwal = (awal && document.getElementById(awal)) ? awal : "ringkasan";
  tampilkanBagianAdmin(bagianAwal);
}

// ================= SIDEBAR ADMIN (DESKTOP COLLAPSE & MOBILE DRAWER) =================
const KUNCI_SIDEBAR_DESKTOP = "himpalubi_admin_sidebar_tersembunyi";

function ambilPreferensiSidebarDesktop() {
  try {
    return localStorage.getItem(KUNCI_SIDEBAR_DESKTOP) === "1";
  } catch (_) {
    return false;
  }
}

function simpanPreferensiSidebarDesktop(tersembunyi) {
  try {
    localStorage.setItem(KUNCI_SIDEBAR_DESKTOP, tersembunyi ? "1" : "0");
  } catch (_) {}
}

function sinkronkanTampilanSidebarAdmin() {
  const sidebar = document.getElementById("admin-sidebar");
  const backdrop = document.getElementById("admin-drawer-backdrop");
  const tombolToggle = document.getElementById("tombol-buka-sidebar");
  const ikonToggle = document.getElementById("ikon-toggle-sidebar");
  const lebar = typeof window !== "undefined" ? window.innerWidth : 1280;
  const desktopTersembunyi = ambilPreferensiSidebarDesktop();
  const mobileTerbuka = Boolean(sidebar && sidebar.classList.contains("terbuka"));

  const status = (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.hitungStatusSidebarAdmin)
    ? HimpalubiHelpers.hitungStatusSidebarAdmin({ lebarLayar: lebar, desktopTersembunyi, mobileTerbuka })
    : {
        mode: lebar >= 1024 ? "desktop" : "mobile",
        terlihat: lebar >= 1024 ? !desktopTersembunyi : mobileTerbuka,
        desktopTersembunyi: lebar >= 1024 && desktopTersembunyi,
        mobileTerbuka: lebar < 1024 && mobileTerbuka,
        labelTombol: (lebar >= 1024 ? !desktopTersembunyi : mobileTerbuka)
          ? "Sembunyikan menu samping"
          : "Tampilkan menu samping",
      };

  document.body.classList.toggle("sidebar-tersembunyi", status.desktopTersembunyi);

  if (sidebar && status.mode === "desktop") {
    sidebar.classList.remove("terbuka");
    if (backdrop) {
      backdrop.classList.remove("terbuka");
      backdrop.classList.add("hidden");
    }
  }

  if (tombolToggle) {
    tombolToggle.setAttribute("aria-expanded", String(status.terlihat));
    tombolToggle.setAttribute("aria-label", status.labelTombol);
    tombolToggle.setAttribute("title", status.labelTombol);
  }
  if (ikonToggle) {
    ikonToggle.textContent = status.mode === "desktop" && status.terlihat ? "menu_open" : "menu";
  }
}

function toggleSidebarAdmin() {
  const lebar = typeof window !== "undefined" ? window.innerWidth : 1280;
  if (lebar >= 1024) {
    const sembunyiBaru = !ambilPreferensiSidebarDesktop();
    simpanPreferensiSidebarDesktop(sembunyiBaru);
    sinkronkanTampilanSidebarAdmin();
    return;
  }
  const sidebar = document.getElementById("admin-sidebar");
  if (sidebar && sidebar.classList.contains("terbuka")) {
    tutupDrawerMobile();
  } else {
    bukaDrawerMobile();
  }
}

function pasangDrawerMobile() {
  sinkronkanTampilanSidebarAdmin();
  if (window._drawerMobileTerpasang) return;
  window._drawerMobileTerpasang = true;

  document.addEventListener("click", (e) => {
    const tombolBuka = e.target.closest("#tombol-buka-sidebar");
    if (tombolBuka) {
      e.preventDefault();
      toggleSidebarAdmin();
      return;
    }

    const tombolTutup = e.target.closest("#tombol-tutup-sidebar");
    if (tombolTutup) {
      e.preventDefault();
      if ((typeof window !== "undefined" ? window.innerWidth : 1280) >= 1024) {
        simpanPreferensiSidebarDesktop(true);
        sinkronkanTampilanSidebarAdmin();
      } else {
        tutupDrawerMobile();
      }
      return;
    }

    const backdrop = e.target.closest("#admin-drawer-backdrop");
    if (backdrop) {
      e.preventDefault();
      tutupDrawerMobile();
    }
  });

  window.addEventListener("resize", () => {
    sinkronkanTampilanSidebarAdmin();
  }, { passive: true });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") tutupDrawerMobile();
  });
}

function bukaDrawerMobile() {
  const sidebar = document.getElementById("admin-sidebar");
  const backdrop = document.getElementById("admin-drawer-backdrop");
  if (sidebar) sidebar.classList.add("terbuka");
  if (backdrop) {
    backdrop.classList.remove("hidden");
    requestAnimationFrame(() => {
      backdrop.classList.add("terbuka");
    });
  }
  sinkronkanTampilanSidebarAdmin();
}

function tutupDrawerMobile() {
  const sidebar = document.getElementById("admin-sidebar");
  const backdrop = document.getElementById("admin-drawer-backdrop");
  if (sidebar) sidebar.classList.remove("terbuka");
  if (backdrop) {
    backdrop.classList.remove("terbuka");
    setTimeout(() => {
      if (!backdrop.classList.contains("terbuka")) {
        backdrop.classList.add("hidden");
      }
    }, 200);
  }
  sinkronkanTampilanSidebarAdmin();
}

// Auto-inisialisasi komponen admin saat dokumen siap
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      muatKomponenAdmin();
    });
  } else {
    muatKomponenAdmin();
  }
}

// ================= DASHBOARD: RINGKASAN =================
function perbaruiBadgeSidebarPendaftaran(pendaftarMenunggu, aspirasiBaru) {
  const badgeP = document.getElementById("badge-pendaftar");
  if (badgeP) {
    const n = Number(pendaftarMenunggu) || 0;
    badgeP.textContent = n > 99 ? "99+" : String(n);
    badgeP.hidden = n <= 0;
  }
  const badgeGrup = document.getElementById("badge-grup-pendaftaran");
  if (badgeGrup) {
    const total = (Number(pendaftarMenunggu) || 0) + (Number(aspirasiBaru) || 0);
    badgeGrup.textContent = total > 99 ? "99+" : String(total);
    badgeGrup.hidden = total <= 0;
  }
}

async function muatRingkasan() {
  ["jumlah-anggota", "jumlah-pengurus", "jumlah-berita", "jumlah-kegiatan", "jumlah-pendaftar", "jumlah-aspirasi-baru", "jumlah-proker", "jumlah-galeri"].forEach(id => {
    const el = document.getElementById(id);
    if (el) setAdminLoadingState(el, `<span class="skeleton skeleton-text" style="width:2em; height:1.25rem; display:inline-block;"></span>`, "Sedang memuat data");
  });
  const elTerbaruAwal = document.getElementById("pendaftar-terbaru");
  if (elTerbaruAwal) setAdminLoadingState(elTerbaruAwal, skeletonBarisTabel(3, 3), "Sedang memuat data");

  const [anggota, pengurus, berita, kegiatan, pendaftar, aspirasi, proker, galeri, pengaturanRes] = await Promise.all([
    supabaseClient.from("anggota").select("id", { count: "exact", head: true }).eq("kategori", "Anggota").eq("status", "Aktif"),
    supabaseClient.from("kepengurusan").select("anggota_id").eq("aktif", true),
    supabaseClient.from("berita").select("id", { count: "exact", head: true }).eq("kategori", "Berita"),
    supabaseClient.from("berita").select("id", { count: "exact", head: true }).eq("kategori", "Kegiatan"),
    supabaseClient.from("pendaftaran").select("id", { count: "exact", head: true }).eq("status", "Menunggu"),
    supabaseClient.from("aspirasi").select("id", { count: "exact", head: true }).eq("dibaca", false),
    supabaseClient.from("program_kerja").select("id", { count: "exact", head: true }),
    supabaseClient.from("galeri").select("id", { count: "exact", head: true }),
    supabaseClient.from("pengaturan").select("*").eq("id", 1).maybeSingle(),
  ]);

  const jmlPendaftarMenunggu = pendaftar.count ?? 0;
  const jmlAspirasiBaru = aspirasi.error ? 0 : (aspirasi.count ?? 0);

  setTeks("jumlah-anggota", anggota.count ?? 0);
  setTeks("jumlah-pengurus", new Set((pengurus.data || []).map(k => k.anggota_id)).size);
  setTeks("jumlah-berita", berita.count ?? 0);
  setTeks("jumlah-kegiatan", kegiatan.count ?? 0);
  setTeks("jumlah-pendaftar", jmlPendaftarMenunggu);
  setTeks("jumlah-aspirasi-baru", aspirasi.error ? "-" : jmlAspirasiBaru);
  setTeks("jumlah-proker", proker.error ? "-" : (proker.count ?? 0));
  setTeks("jumlah-galeri", galeri.error ? "-" : (galeri.count ?? 0));

  perbaruiBadgeSidebarPendaftaran(jmlPendaftarMenunggu, jmlAspirasiBaru);

  // Perbarui strip status layanan (Pendaftaran Anggota & OPREC Pengurus)
  const cfg = _normalisasiPengaturanPendaftaran(pengaturanRes?.data || {});
  const elLabelDaftar = document.getElementById("ringkasan-label-pendaftaran");
  const elChipDaftar = document.getElementById("ringkasan-status-pendaftaran");
  if (elLabelDaftar && elChipDaftar) {
    elLabelDaftar.textContent = cfg.dibuka ? "Formulir Aktif" : "Sedang Ditutup";
    elChipDaftar.textContent = cfg.dibuka ? "Dibuka" : "Ditutup";
    elChipDaftar.className = cfg.dibuka ? "admin-status-chip admin-status-chip--aktif" : "admin-status-chip admin-status-chip--tutup";
  }

  const elLabelOprec = document.getElementById("ringkasan-label-oprec");
  const elChipOprec = document.getElementById("ringkasan-status-oprec");
  if (elLabelOprec && elChipOprec) {
    elLabelOprec.textContent = cfg.oprecAktif ? "Ditampilkan" : "Disembunyikan";
    elChipOprec.textContent = cfg.oprecAktif ? "Aktif" : "Nonaktif";
    elChipOprec.className = cfg.oprecAktif ? "admin-status-chip admin-status-chip--aktif" : "admin-status-chip";
  }

  const [{ data: terbaru }, { data: publikasi }] = await Promise.all([
    supabaseClient.from("pendaftaran").select("*").order("created_at", { ascending: false }),
    supabaseClient.from("berita").select("id,judul,kategori,tanggal,penulis").order("tanggal", { ascending: false }).limit(4),
  ]);

  // Distribusi status pendaftaran
  const dist = (typeof HimpalubiHelpers !== "undefined" && HimpalubiHelpers.hitungDistribusiStatusPendaftaran)
    ? HimpalubiHelpers.hitungDistribusiStatusPendaftaran(terbaru || [])
    : {
        menunggu: (terbaru || []).filter(p => !p.status || p.status === "Menunggu").length,
        diterima: (terbaru || []).filter(p => p.status === "Diterima").length,
        ditolak: (terbaru || []).filter(p => p.status === "Ditolak").length,
        persenMenunggu: 0,
        persenDiterima: 0,
        persenDitolak: 0,
      };
  const setBar = (id, pct) => {
    const seg = document.getElementById(id);
    if (seg) seg.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  };
  setBar("dist-bar-diterima", dist.persenDiterima);
  setBar("dist-bar-menunggu", dist.persenMenunggu);
  setBar("dist-bar-ditolak", dist.persenDitolak);
  setTeks("dist-jml-diterima", dist.diterima);
  setTeks("dist-jml-menunggu", dist.menunggu);
  setTeks("dist-jml-ditolak", dist.ditolak);

  const el = document.getElementById("pendaftar-terbaru");
  if (el && terbaru) {
    const listTerbaru = [...terbaru].sort((a, b) => {
      const aMenunggu = a.status === "Menunggu" ? 0 : 1;
      const bMenunggu = b.status === "Menunggu" ? 0 : 1;
      if (aMenunggu !== bMenunggu) return aMenunggu - bMenunggu;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    }).slice(0, 5);

    el.innerHTML = listTerbaru.length
      ? listTerbaru.map(p => `
          <tr class="hover:bg-surface-container-low transition-colors">
            <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(p.nama)}</td>
            <td class="py-3.5 px-4 text-secondary text-xs">${formatTanggal(p.created_at)}</td>
            <td class="py-3.5 px-4">${badgeStatus(p.status)}</td>
          </tr>`).join("")
      : `<tr><td colspan="3">${emptyState("Belum ada pendaftar", "Data pendaftar baru akan muncul di sini.", { icon: "person_search" })}</td></tr>`;
  }

  const elPub = document.getElementById("publikasi-terbaru");
  if (elPub) {
    const rows = Array.isArray(publikasi) ? publikasi : [];
    elPub.innerHTML = rows.length
      ? rows.map(b => `
          <li class="admin-recent-item">
            <div class="min-w-0">
              <p class="admin-recent-item__title">${escapeHtml(b.judul || "Tanpa judul")}</p>
              <p class="admin-recent-item__meta">${formatTanggal(b.tanggal)}${b.penulis ? " &bull; " + escapeHtml(b.penulis) : ""}</p>
            </div>
            <span class="admin-recent-item__tag">${escapeHtml(b.kategori || "Berita")}</span>
          </li>`).join("")
      : `<li class="admin-recent-item"><p class="admin-recent-item__meta m-0">Belum ada berita atau kegiatan terbit.</p></li>`;
  }
}

// ================= BERITA & KEGIATAN =================
const KONTEN_CONFIG = {
  Berita: { formId: "form-berita", judulFormId: "judul-form-berita", tabelElId: "tabel-berita", labelTambah: "Tambah Berita Baru", labelEdit: "Edit Berita", fotoInputId: "foto_url", fotoPreviewId: "preview-foto_url" },
  Kegiatan: { formId: "form-kegiatan", judulFormId: "judul-form-kegiatan", tabelElId: "tabel-kegiatan", labelTambah: "Tambah Kegiatan Baru", labelEdit: "Edit Kegiatan", fotoInputId: "foto_url-kegiatan", fotoPreviewId: "preview-foto_url-kegiatan" },
};

async function muatTabelKonten(kategori, tabelElId, page) {
  const el = document.getElementById(tabelElId);
  if (!el) return;
  if (!page) page = ambilHalamanTabel(tabelElId);
  aturHalamanTabel(tabelElId, page);

  setAdminLoadingState(el, skeletonBarisTabel(4, 3), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("berita").select("*").eq("kategori", kategori).order("tanggal", { ascending: false });
  if (error) { el.innerHTML = `<tr><td colspan="4" class="py-4 px-4 text-center text-error text-xs">Gagal memuat data.</td></tr>`; return; }

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="4">${emptyState(`Belum ada ${kategori.toLowerCase()}`, "Tambahkan publikasi baru melalui formulir di atas.", { icon: "post_add" })}</td></tr>`;
    renderBarisPaginasi(tabelElId, 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(b => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">
        <div class="line-clamp-2 max-w-md">${escapeHtml(b.judul)}</div>
      </td>
      <td class="py-3.5 px-4 text-secondary text-xs whitespace-nowrap">${formatTanggal(b.tanggal)}</td>
      <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(b.penulis || "-")}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="editKonten('${idJsAman(b.id)}','${idJsAman(kategori)}')" title="Edit ${kategori}" aria-label="Edit ${kategori}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">edit</span>
          </button>
          <button type="button" onclick="unduhSatuKonten('${idJsAman(b.id)}','${idJsAman(kategori)}')" title="Unduh Dokumen Word" aria-label="Unduh Dokumen Word" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">download</span>
          </button>
          <button type="button" onclick="hapusKonten('${idJsAman(b.id)}','${idJsAman(kategori)}')" title="Hapus ${kategori}" aria-label="Hapus ${kategori}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">delete</span>
          </button>
        </div>
      </td>
    </tr>
  `).join("");

  renderBarisPaginasi(tabelElId, total, page, (hal) => muatTabelKonten(kategori, tabelElId, hal));
}

function resetFormKonten(kategori) {
  const cfg = KONTEN_CONFIG[kategori];
  const form = document.getElementById(cfg.formId);
  if (!form) return;
  form.reset();
  if (form.isi) {
    form.isi.value = "";
    sinkronkanEditorDariTextarea(form.isi);
  }
  if (form.tanggal) form.tanggal.valueAsDate = new Date();
  delete form.dataset.editId;
  delete form.dataset.fotoLama;
  delete form.dataset.jenisLama;
  const preview = document.getElementById(cfg.fotoPreviewId);
  if (preview) preview.innerHTML = "";
  const judul = document.getElementById(cfg.judulFormId);
  if (judul) judul.textContent = cfg.labelTambah;
  const tombolSimpan = form.querySelector("button[type=submit]");
  if (tombolSimpan) {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan " + kategori;
  }
  document.getElementById(`batal-${kategori.toLowerCase()}`)?.classList.add("hidden");
}

function pasangFormKonten(formId, kategori) {
  const form = document.getElementById(formId);
  if (!form) return;
  const cfg = KONTEN_CONFIG[kategori];
  pasangPratinjauFoto(cfg.fotoInputId, cfg.fotoPreviewId);
  document.getElementById(`batal-${kategori.toLowerCase()}`)?.addEventListener("click", () => {
    resetFormKonten(kategori);
    tampilkanToast(`Pengubahan ${kategori.toLowerCase()} dibatalkan.`, "sukses");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    sinkronkanTextareaDariEditor(form.isi);
    if (!form.isi.value.trim()) {
      tampilkanToast(`Isi ${kategori.toLowerCase()} wajib diisi.`, "gagal");
      fokuskanEditorTebal(form.isi);
      return;
    }
    const id = form.dataset.editId;
    const tombolSimpan = form.querySelector("button[type=submit]");
    tombolSimpan.disabled = true;
    tombolSimpan.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Menyimpan...</span>
    `;

    let fotoUrl;
    try {
      fotoUrl = await unggahFotoJikaAda(cfg.fotoInputId, form.dataset.fotoLama || null);
    } catch (err) {
      tampilkanToast(err.message, "gagal");
      tombolSimpan.disabled = false;
      tombolSimpan.textContent = "Simpan " + kategori;
      return;
    }

    const payload = {
      judul: form.judul.value.trim(),
      isi: form.isi.value.trim(),
      tanggal: form.tanggal.value,
      penulis: form.penulis.value.trim(),
      foto_url: fotoUrl,
      kategori,
    };
    // Kategori kegiatan: hanya dikirim bila dipilih (atau dikosongkan saat mengedit data yang sudah punya kategori),
    // supaya penyimpanan tetap berjalan walau SQL tahap 15 belum dijalankan.
    if (form.jenis_kegiatan) {
      if (form.jenis_kegiatan.value) payload.jenis_kegiatan = form.jenis_kegiatan.value;
      else if (id && form.dataset.jenisLama) payload.jenis_kegiatan = null;
    }
    const query = id
      ? supabaseClient.from("berita").update(payload).eq("id", id)
      : supabaseClient.from("berita").insert(payload);

    const { error } = await query;
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan " + kategori;
    if (error) {
      const kolomBelumAda = /jenis_kegiatan/.test(error.message || "");
      tampilkanToast(kolomBelumAda ? "Kolom kategori kegiatan belum ada di database. Jalankan SQL tahap 15 di Supabase, atau simpan tanpa kategori." : "Gagal menyimpan data.", "gagal");
      console.error(error);
      return;
    }

    const fotoLama = form.dataset.fotoLama;
    if (fotoLama && fotoLama !== fotoUrl) hapusFotoDariStorage(fotoLama);

    tampilkanToast(id ? "Perubahan berhasil disimpan." : "Data baru berhasil ditambahkan.", "sukses");
    resetFormKonten(kategori);
    muatTabelKonten(kategori, cfg.tabelElId);
    muatRingkasan();
  });
}

async function editKonten(id, kategori) {
  const cfg = KONTEN_CONFIG[kategori];
  const { data } = await supabaseClient.from("berita").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById(cfg.formId);
  form.judul.value = data.judul;
  form.isi.value = data.isi || "";
  sinkronkanEditorDariTextarea(form.isi);
  form.tanggal.value = data.tanggal;
  form.penulis.value = data.penulis || "";
  if (form.jenis_kegiatan) {
    form.jenis_kegiatan.value = data.jenis_kegiatan || "";
    form.dataset.jenisLama = data.jenis_kegiatan || "";
  }
  const fileInput = document.getElementById(cfg.fotoInputId);
  if (fileInput) fileInput.value = "";
  form.dataset.fotoLama = data.foto_url || "";
  tampilkanFotoLama(cfg.fotoPreviewId, data.foto_url);
  form.dataset.editId = id;
  document.getElementById(cfg.judulFormId).textContent = cfg.labelEdit;
  document.getElementById(`batal-${kategori.toLowerCase()}`)?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusKonten(id, kategori) {
  tampilkanModalKonfirmasi({
    judul: `Hapus Data ${kategori}?`,
    pesan: `Apakah Anda yakin ingin menghapus data ${kategori.toLowerCase()} ini? Data dan berkas foto terkait akan dihapus secara permanen.`,
    teksKonfirmasi: "Ya, Hapus",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { data } = await supabaseClient.from("berita").select("foto_url").eq("id", id).single();
      const { error: errHapus } = await supabaseClient.from("berita").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      if (data?.foto_url) hapusFotoDariStorage(data.foto_url);
      const cfg = KONTEN_CONFIG[kategori];
      muatTabelKonten(kategori, cfg.tabelElId);
      muatRingkasan();
      tampilkanToast(`Data ${kategori.toLowerCase()} berhasil dihapus.`, "sukses");
    }
  });
}

// ================= ANGGOTA & STRUKTUR PENGURUS =================
const ORANG_CONFIG = {
  Anggota: { formId: "form-anggota", judulFormId: "judul-form-anggota", tabelElId: "tabel-anggota", labelTambah: "Tambah Anggota Baru", labelEdit: "Edit Data Anggota", fotoInputId: "foto_url_anggota", fotoPreviewId: "preview-foto_url_anggota" },
};

// ================= KESAMAAN DATA ANGGOTA =================
// Mencegah satu orang tercatat dua kali (mis. pengurus lama tanpa NIM lalu mendaftar sebagai anggota).
function rapikanNama(nama) {
  return String(nama || "").trim().replace(/\s+/g, " ").toLowerCase();
}

async function ambilIdentitasAnggota() {
  const { data, error } = await supabaseClient
    .from("anggota").select("id, nama, nim, angkatan, jabatan, foto_url").eq("kategori", "Anggota");
  if (error) throw error;
  return data || [];
}

// cara "nim": NIM sama. cara "nama": nama sama dan salah satu NIM-nya kosong. Dua NIM berbeda dianggap dua orang.
function cocokkanAnggota(daftar, { nim, nama }, kecualiId) {
  const nimBaru = String(nim || "").trim();
  const kandidat = daftar.filter(a => a.id !== kecualiId);
  if (nimBaru) {
    const samaNim = kandidat.find(a => String(a.nim || "").trim() === nimBaru);
    if (samaNim) return { cara: "nim", baris: samaNim };
  }
  const kunci = rapikanNama(nama);
  const samaNama = kandidat.find(a => rapikanNama(a.nama) === kunci && (!nimBaru || !String(a.nim || "").trim()));
  return samaNama ? { cara: "nama", baris: samaNama } : null;
}

// Isian yang masih kosong pada baris lama dilengkapi dari data baru; isian yang sudah ada tidak ditimpa.
function lengkapiDataAnggota(lama, baru) {
  const patch = {};
  if (!String(lama.nim || "").trim() && String(baru.nim || "").trim()) patch.nim = String(baru.nim).trim();
  if (!String(lama.angkatan || "").trim() && String(baru.angkatan || "").trim()) patch.angkatan = String(baru.angkatan).trim();
  return patch;
}

function tanyaGabungAnggota(baris) {
  return new Promise((selesai) => {
    tampilkanModalKonfirmasi({
      judul: "Anggota ini sudah tercatat",
      pesan: `Sudah ada "${baris.nama}"${baris.nim ? ` (NIM ${baris.nim})` : " tanpa NIM"} di daftar anggota, mungkin dari data pengurus. Lengkapi data itu dengan isian ini agar tidak ada dua data?`,
      teksKonfirmasi: "Ya, lengkapi",
      teksBatal: "Batal",
      tipe: "info",
      ikon: "merge",
      onKonfirmasi: () => selesai(true),
      onBatal: () => selesai(false),
    });
  });
}

// Ringkasan kepengurusan per anggota untuk kolom dan penyaring di tabel Anggota.
async function ambilPetaKepengurusan() {
  const peta = {};
  const { data, error } = await supabaseClient.from("kepengurusan").select("anggota_id, periode, jabatan, divisi, aktif");
  if (error || !data) return peta;
  data.forEach(k => {
    const r = peta[k.anggota_id] = peta[k.anggota_id] || { aktif: [], mantan: [] };
    if (k.aktif) r.aktif.push(k);
    else r.mantan.push(k.periode);
  });
  return peta;
}

function selKepengurusan(kep) {
  if (kep && kep.aktif.length) {
    const baris = kep.aktif.map(k => `${escapeHtml(k.jabatan)} &middot; ${escapeHtml(k.divisi)}`).join("<br>");
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-fixed text-on-primary-fixed-variant"><span class="material-symbols-outlined text-[14px]">badge</span>Pengurus aktif</span><div class="text-xs text-secondary mt-1">${baris}</div>`;
  }
  if (kep && kep.mantan.length) {
    const terbaru = [...kep.mantan].sort().pop();
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container-high text-secondary border border-surface-container">Mantan pengurus ${escapeHtml(terbaru)}</span>`;
  }
  return `<span class="text-xs text-secondary">Bukan pengurus</span>`;
}

async function muatTabelOrang(kategori, tabelElId, page) {
  const el = document.getElementById(tabelElId);
  if (!el) return;
  if (!page) page = ambilHalamanTabel(tabelElId);
  aturHalamanTabel(tabelElId, page);

  setAdminLoadingState(el, skeletonBarisTabel(6, 3), "Sedang memuat data");
  const [hasil, peta] = await Promise.all([
    supabaseClient.from("anggota").select("*").eq("kategori", kategori).order("nama"),
    ambilPetaKepengurusan(),
  ]);
  const { data: semua, error } = hasil;
  if (error) { el.innerHTML = `<tr><td colspan="6" class="py-4 px-4 text-center text-error text-xs">Gagal memuat data.</td></tr>`; return; }

  const filter = document.getElementById("filter-kepengurusan")?.value || "semua";
  const cocok = (a) => {
    const kep = peta[a.id];
    if (filter === "aktif") return !!(kep && kep.aktif.length);
    if (filter === "mantan") return !!(kep && !kep.aktif.length && kep.mantan.length);
    if (filter === "bukan") return !kep;
    return true;
  };
  const data = (semua || []).filter(cocok);

  const total = data.length;
  if (!total) {
    const judul = (semua || []).length ? "Tidak ada anggota yang cocok" : `Belum ada ${kategori.toLowerCase()}`;
    const isi = (semua || []).length ? "Ubah pilihan penyaring Kepengurusan untuk melihat anggota lain." : "Tambahkan data melalui formulir di atas.";
    el.innerHTML = `<tr><td colspan="6">${emptyState(judul, isi, { icon: "person_add" })}</td></tr>`;
    renderBarisPaginasi(tabelElId, 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(a => `
      <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
        <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(a.nama)}</td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(a.nim || "-")}</td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(a.angkatan || "-")}</td>
        <td class="py-3.5 px-4">${selKepengurusan(peta[a.id])}</td>
        <td class="py-3.5 px-4">${badgeStatusAnggota(a.status)}</td>
        <td class="py-3.5 px-4 text-right">
          <div class="inline-flex items-center gap-1.5 justify-end">
            <button type="button" onclick="editOrang('${idJsAman(a.id)}','Anggota')" title="Edit Anggota" aria-label="Edit ${escapeHtml(a.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">edit</span>
            </button>
            <button type="button" onclick="hapusOrang('${idJsAman(a.id)}','Anggota')" title="Hapus Anggota" aria-label="Hapus ${escapeHtml(a.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        </td>
      </tr>`).join("");

  renderBarisPaginasi(tabelElId, total, page, (hal) => muatTabelOrang(kategori, tabelElId, hal));
}

function pasangFilterKepengurusan() {
  document.getElementById("filter-kepengurusan")?.addEventListener("change", () => muatTabelOrang("Anggota", "tabel-anggota", 1));
}

function resetFormOrang(kategori) {
  const cfg = ORANG_CONFIG[kategori];
  const form = document.getElementById(cfg.formId);
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  delete form.dataset.fotoLama;
  const preview = document.getElementById(cfg.fotoPreviewId);
  if (preview) preview.innerHTML = "";
  const judul = document.getElementById(cfg.judulFormId);
  if (judul) judul.textContent = cfg.labelTambah;
  const tombolSimpan = form.querySelector("button[type=submit]");
  if (tombolSimpan) {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan " + kategori;
  }
  document.getElementById("batal-anggota")?.classList.add("hidden");
}

function pasangFormOrang(formId, kategori) {
  const form = document.getElementById(formId);
  if (!form) return;
  const cfg = ORANG_CONFIG[kategori];
  pasangPratinjauFoto(cfg.fotoInputId, cfg.fotoPreviewId);
  document.getElementById("batal-anggota")?.addEventListener("click", () => {
    resetFormOrang(kategori);
    tampilkanToast("Pengubahan anggota dibatalkan.", "sukses");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let id = form.dataset.editId;

    try {
      const sama = cocokkanAnggota(await ambilIdentitasAnggota(), { nim: form.nim.value, nama: form.nama.value }, id);
      if (sama && sama.cara === "nim") {
        tampilkanToast(`NIM ${sama.baris.nim} sudah dipakai oleh ${sama.baris.nama}.`, "gagal");
        return;
      }
      if (sama && !id) {
        // Admin yang memutuskan: bila "Ya", baris lama diperbarui, bukan membuat baris kedua.
        if (!(await tanyaGabungAnggota(sama.baris))) return;
        id = sama.baris.id;
        form.dataset.fotoLama = sama.baris.foto_url || "";
      }
    } catch (err) {
      tampilkanToast("Gagal memeriksa data anggota.", "gagal");
      console.error(err);
      return;
    }

    const tombolSimpan = form.querySelector("button[type=submit]");
    tombolSimpan.disabled = true;
    tombolSimpan.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Menyimpan...</span>
    `;

    let fotoUrl;
    try {
      fotoUrl = await unggahFotoJikaAda(cfg.fotoInputId, form.dataset.fotoLama || null, 500);
    } catch (err) {
      tampilkanToast(err.message, "gagal");
      tombolSimpan.disabled = false;
      tombolSimpan.textContent = "Simpan " + kategori;
      return;
    }

    const payload = {
      nama: form.nama.value.trim(),
      jabatan: form.jabatan.value.trim(),
      foto_url: fotoUrl,
      status: form.status.value,
      kategori,
    };
    payload.angkatan = form.angkatan.value.trim();
    payload.nim = form.nim.value.trim() || null;

    const query = id
      ? supabaseClient.from("anggota").update(payload).eq("id", id)
      : supabaseClient.from("anggota").insert(payload);

    const { error } = await query;
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan " + kategori;
    if (error) { tampilkanToast("Gagal menyimpan data.", "gagal"); console.error(error); return; }

    const fotoLama = form.dataset.fotoLama;
    if (fotoLama && fotoLama !== fotoUrl) hapusFotoDariStorage(fotoLama);

    tampilkanToast(id ? "Perubahan disimpan." : "Data berhasil ditambahkan.", "sukses");
    resetFormOrang(kategori);
    muatTabelOrang(kategori, cfg.tabelElId);
    muatPilihanAnggota();
    muatRingkasan();
  });
}

async function editOrang(id, kategori) {
  const cfg = ORANG_CONFIG[kategori];
  const { data } = await supabaseClient.from("anggota").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById(cfg.formId);
  form.nama.value = data.nama;
  form.jabatan.value = data.jabatan || "";
  const fileInput = document.getElementById(cfg.fotoInputId);
  if (fileInput) fileInput.value = "";
  form.dataset.fotoLama = data.foto_url || "";
  tampilkanFotoLama(cfg.fotoPreviewId, data.foto_url);
  form.status.value = data.status;
  form.angkatan.value = data.angkatan || "";
  form.nim.value = data.nim || "";
  form.dataset.editId = id;
  document.getElementById(cfg.judulFormId).textContent = cfg.labelEdit;
  document.getElementById("batal-anggota")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusOrang(id, kategori) {
  tampilkanModalKonfirmasi({
    judul: `Hapus Data ${kategori}?`,
    pesan: `Apakah Anda yakin ingin menghapus data ${kategori.toLowerCase()} ini dari database. Riwayat kepengurusannya juga ikut terhapus. Data yang dihapus tidak dapat dipulihkan.`,
    teksKonfirmasi: "Ya, Hapus",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { data } = await supabaseClient.from("anggota").select("foto_url").eq("id", id).single();
      const { error: errHapus } = await supabaseClient.from("anggota").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      if (data?.foto_url) hapusFotoDariStorage(data.foto_url);
      const cfg = ORANG_CONFIG[kategori];
      muatTabelOrang(kategori, cfg.tabelElId);
      muatTabelKepengurusan();
      muatPilihanAnggota();
      muatRingkasan();
      tampilkanToast(`Data ${kategori.toLowerCase()} berhasil dihapus.`, "sukses");
    }
  });
}

// ================= KEPENGURUSAN (STRUKTUR PER PERIODE) =================
let daftarAnggotaPilihan = [];
let periodeBawaan = "";
let modeAnggotaBaruStruktur = false;

async function muatPilihanAnggota() {
  const { data, error } = await supabaseClient
    .from("anggota").select("id, nama, nim, angkatan, jabatan, foto_url, status").eq("kategori", "Anggota").order("nama");
  if (error) { console.error(error); return; }
  daftarAnggotaPilihan = data || [];
  isiPilihanAnggota(document.getElementById("cari-anggota-struktur")?.value || "");
}

function perbaruiInfoTerpilihStruktur() {
  const infoEl = document.getElementById("info-sinkron-struktur");
  const select = document.getElementById("anggota-struktur");
  if (!infoEl || !select) return;
  if (modeAnggotaBaruStruktur || !select.value) {
    infoEl.classList.add("hidden");
    infoEl.textContent = "";
    return;
  }
  const a = daftarAnggotaPilihan.find(x => x.id === select.value);
  if (!a) {
    infoEl.classList.add("hidden");
    infoEl.textContent = "";
    return;
  }
  const detail = [
    a.nim ? `NIM/NIP: ${a.nim}` : "Belum ada NIM/NIP",
    a.angkatan ? `Angkatan/Ket: ${a.angkatan}` : "Belum ada angkatan",
    `Status: ${a.status || "Aktif"}`,
  ].join(" \u00b7 ");
  infoEl.textContent = `Tersinkron dengan data anggota: ${a.nama} (${detail}).`;
  infoEl.classList.remove("hidden");
}

function perbaruiInfoSinkronInlineStruktur() {
  const infoEl = document.getElementById("info-sinkron-inline");
  if (!infoEl) return;
  if (!modeAnggotaBaruStruktur) {
    infoEl.classList.add("hidden");
    infoEl.textContent = "";
    return;
  }
  const nama = document.getElementById("nama-baru-struktur")?.value.trim() || "";
  const nim = document.getElementById("nim-baru-struktur")?.value.trim() || "";
  if (!nama && !nim) {
    infoEl.classList.add("hidden");
    infoEl.textContent = "";
    return;
  }
  const cocok = typeof HimpalubiHelpers !== "undefined"
    ? HimpalubiHelpers.cocokkanAnggota(daftarAnggotaPilihan, { nim, nama })
    : cocokkanAnggota(daftarAnggotaPilihan, { nim, nama });
  if (cocok) {
    const b = cocok.baris;
    infoEl.textContent = `Sinkronisasi otomatis: sudah ditemukan "${b.nama}"${b.nim ? ` (NIM ${b.nim})` : ""} di daftar anggota. Saat disimpan, jabatan ini langsung dihubungkan tanpa membuat data ganda.`;
    infoEl.classList.remove("hidden");
  } else {
    infoEl.classList.add("hidden");
    infoEl.textContent = "";
  }
}

function aturModeAnggotaBaruStruktur(aktif, kataAwal) {
  modeAnggotaBaruStruktur = !!aktif;
  const panel = document.getElementById("panel-anggota-baru-struktur");
  const select = document.getElementById("anggota-struktur");
  const namaInput = document.getElementById("nama-baru-struktur");
  const nimInput = document.getElementById("nim-baru-struktur");
  const tombolToggle = document.getElementById("tombol-toggle-anggota-baru");

  if (panel) panel.hidden = !modeAnggotaBaruStruktur;
  if (select) {
    select.required = !modeAnggotaBaruStruktur;
    select.disabled = modeAnggotaBaruStruktur;
  }
  if (namaInput) namaInput.required = modeAnggotaBaruStruktur;

  if (tombolToggle) {
    const spanTeks = tombolToggle.querySelector("span:last-child");
    if (spanTeks) spanTeks.textContent = modeAnggotaBaruStruktur ? "Tutup isian orang baru" : "Tambah orang baru langsung";
  }

  if (modeAnggotaBaruStruktur && kataAwal) {
    const bersih = kataAwal.trim();
    if (/^\d[\dA-Za-z-]*$/.test(bersih) && nimInput && !nimInput.value.trim()) {
      nimInput.value = bersih;
    } else if (namaInput && !namaInput.value.trim()) {
      namaInput.value = bersih;
    }
  }
  perbaruiInfoTerpilihStruktur();
  perbaruiInfoSinkronInlineStruktur();
}

function isiPilihanAnggota(kata, terpilih, otomatisBukaBaru) {
  const select = document.getElementById("anggota-struktur");
  const statusEl = document.getElementById("status-cari-struktur");
  if (!select) return;
  const nilai = terpilih ?? select.value;
  const kunci = String(kata || "").trim();
  const cocok = typeof HimpalubiHelpers !== "undefined"
    ? HimpalubiHelpers.cariKandidatAnggota(daftarAnggotaPilihan, kunci, nilai)
    : daftarAnggotaPilihan.filter(a => !kunci || a.nama.toLowerCase().includes(kunci.toLowerCase()) || a.id === nilai);

  select.innerHTML = `<option value="">Pilih anggota...</option>` + cocok.map(a =>
    `<option value="${a.id}"${a.id === nilai ? " selected" : ""}>${escapeHtml(a.nama)}${a.nim ? ` - ${escapeHtml(a.nim)}` : ""}${a.angkatan ? ` (${escapeHtml(a.angkatan)})` : ""}${a.status === "Nonaktif" ? " - nonaktif" : ""}</option>`
  ).join("");

  if (statusEl) {
    if (!kunci) statusEl.textContent = `${daftarAnggotaPilihan.length} anggota tersedia.`;
    else if (cocok.length) statusEl.textContent = `Ditemukan ${cocok.length} anggota yang cocok.`;
    else statusEl.textContent = "Tidak ditemukan di daftar anggota. Silakan isi data orang baru di bawah.";
  }

  if (otomatisBukaBaru && kunci.length >= 2 && cocok.length === 0 && !document.getElementById("form-struktur")?.dataset.editId) {
    aturModeAnggotaBaruStruktur(true, kunci);
  }
  perbaruiInfoTerpilihStruktur();
}

async function isiPeriodeBawaan() {
  const { data } = await supabaseClient.from("pengaturan").select("periode_kepengurusan").eq("id", 1).maybeSingle();
  const nilai = data?.periode_kepengurusan;
  periodeBawaan = /^\d{4}\/\d{4}$/.test(nilai || "") ? nilai : "";
  const input = document.getElementById("periode-struktur");
  if (input && !input.value) input.value = periodeBawaan;
}

function badgeMenjabat(aktif) {
  if (aktif) {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="material-symbols-outlined text-[14px]">check</span>Menjabat</span>`;
  }
  return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container-high text-secondary border border-surface-container"><span class="material-symbols-outlined text-[14px]">history</span>Selesai</span>`;
}

let periodeFilterStruktur = "semua";

async function muatTabelKepengurusan(page) {
  const el = document.getElementById("tabel-struktur");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-struktur");
  aturHalamanTabel("tabel-struktur", page);

  setAdminLoadingState(el, skeletonBarisTabel(7, 3), "Sedang memuat data");
  const { data, error } = await supabaseClient
    .from("kepengurusan")
    .select("id, periode, jabatan, divisi, urutan, aktif, anggota(id, nama)")
    .order("periode", { ascending: false })
    .order("urutan", { ascending: true, nullsFirst: false });
  if (error) {
    console.error(error);
    el.innerHTML = `<tr><td colspan="7" class="py-4 px-4 text-center text-error text-xs">Gagal memuat data. Pastikan SQL tahap 22 sudah dijalankan di Supabase.</td></tr>`;
    return;
  }

  const saran = document.getElementById("saran-divisi");
  if (saran) {
    const standar = typeof HimpalubiHelpers !== "undefined" ? HimpalubiHelpers.DIVISI_STANDAR : ["Pelindung & Penanggung Jawab", "Pembina Dosen", "Dewan Pertimbangan Organisasi (DPO)", "BPH"];
    const unik = [...new Set([...standar, ...(data || []).map(k => k.divisi)])];
    saran.innerHTML = unik.map(d => `<option value="${escapeHtml(d)}"></option>`).join("");
  }

  const daftarPeriode = [...new Set((data || []).map(k => k.periode).filter(Boolean))].sort().reverse();
  if (periodeFilterStruktur !== "semua" && !daftarPeriode.includes(periodeFilterStruktur)) {
    periodeFilterStruktur = "semua";
  }

  const filterEl = document.getElementById("filter-periode-struktur");
  if (filterEl) {
    if (daftarPeriode.length > 0) {
      const opsi = [{ nilai: "semua", label: `Semua (${(data || []).length})` }]
        .concat(daftarPeriode.map(p => ({
          nilai: p,
          label: `Periode ${p} (${(data || []).filter(k => k.periode === p).length})`,
        })));
      filterEl.innerHTML = opsi.map(o => {
        const aktif = periodeFilterStruktur === o.nilai;
        return `<button type="button" role="tab" aria-selected="${aktif ? "true" : "false"}" data-filter-periode="${escapeHtml(o.nilai)}" class="min-h-[44px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${aktif ? "bg-primary text-on-primary border-primary" : "bg-surface-container-lowest text-on-surface border-surface-container hover:border-primary/40"}">${escapeHtml(o.label)}</button>`;
      }).join("");
      filterEl.querySelectorAll("[data-filter-periode]").forEach(btn => {
        btn.addEventListener("click", () => {
          periodeFilterStruktur = btn.dataset.filterPeriode || "semua";
          muatTabelKepengurusan(1);
        });
      });
    } else {
      filterEl.innerHTML = "";
    }
  }

  const baris = periodeFilterStruktur === "semua"
    ? (data || [])
    : (data || []).filter(k => k.periode === periodeFilterStruktur);

  const total = baris.length;
  if (!total) {
    el.innerHTML = `<tr><td colspan="7">${emptyState("Belum ada pengurus", "Pilih anggota pada formulir di atas, lalu isi jabatan, divisi, dan periodenya.", { icon: "badge" })}</td></tr>`;
    renderBarisPaginasi("tabel-struktur", 0, 1, () => {});
    return;
  }

  const totalHal = Math.max(1, Math.ceil(total / BATAS_PER_HALAMAN));
  if (page > totalHal) {
    page = totalHal;
    aturHalamanTabel("tabel-struktur", page);
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  el.innerHTML = baris.slice(offset, offset + BATAS_PER_HALAMAN).map(k => {
    const nama = k.anggota ? k.anggota.nama : "(anggota dihapus)";
    return `
      <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
        <td class="py-3.5 px-4 font-bold text-secondary text-xs">${k.urutan ?? "-"}</td>
        <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(nama)}</td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(k.jabatan)}</td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(k.divisi)}</td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(k.periode)}</td>
        <td class="py-3.5 px-4">${badgeMenjabat(k.aktif)}</td>
        <td class="py-3.5 px-4 text-right">
          <div class="inline-flex items-center gap-1.5 justify-end">
            <button type="button" onclick="editKepengurusan('${idJsAman(k.id)}')" title="Edit Pengurus" aria-label="Edit jabatan ${escapeHtml(nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">edit</span>
            </button>
            <button type="button" onclick="hapusKepengurusan('${idJsAman(k.id)}')" title="Hapus Jabatan" aria-label="Hapus jabatan ${escapeHtml(nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        </td>
      </tr>`;
  }).join("");

  renderBarisPaginasi("tabel-struktur", total, page, (hal) => muatTabelKepengurusan(hal));
}

function setelSimpanKepengurusan(form) {
  form.reset();
  delete form.dataset.editId;
  aturModeAnggotaBaruStruktur(false);
  ["nama-baru-struktur", "nim-baru-struktur", "angkatan-baru-struktur", "foto-baru-struktur", "cari-anggota-struktur"].forEach(idEl => {
    const el = document.getElementById(idEl);
    if (el) el.value = "";
  });
  const pv = document.getElementById("preview-foto-baru-struktur");
  if (pv) pv.innerHTML = "";
  document.getElementById("judul-form-struktur").textContent = "Tambah Pengurus Baru";
  document.getElementById("batal-struktur")?.classList.add("hidden");
  document.getElementById("periode-struktur").value = periodeBawaan;
  const tombolSimpan = form.querySelector("button[type=submit]");
  if (tombolSimpan) {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan Pengurus";
  }
  isiPilihanAnggota("", "");
}

function pasangFormKepengurusan() {
  const form = document.getElementById("form-struktur");
  if (!form) return;

  pasangPratinjauFoto("foto-baru-struktur", "preview-foto-baru-struktur");
  document.getElementById("cari-anggota-struktur")?.addEventListener("input", (e) => isiPilihanAnggota(e.target.value, undefined, true));
  document.getElementById("anggota-struktur")?.addEventListener("change", perbaruiInfoTerpilihStruktur);
  document.getElementById("tombol-toggle-anggota-baru")?.addEventListener("click", () => {
    const cari = document.getElementById("cari-anggota-struktur")?.value || "";
    aturModeAnggotaBaruStruktur(!modeAnggotaBaruStruktur, cari);
  });
  document.getElementById("tombol-batal-anggota-baru")?.addEventListener("click", () => aturModeAnggotaBaruStruktur(false));
  document.getElementById("nama-baru-struktur")?.addEventListener("input", perbaruiInfoSinkronInlineStruktur);
  document.getElementById("nim-baru-struktur")?.addEventListener("input", perbaruiInfoSinkronInlineStruktur);
  document.getElementById("batal-struktur")?.addEventListener("click", () => {
    setelSimpanKepengurusan(form);
    tampilkanToast("Pengubahan pengurus dibatalkan.", "sukses");
  });
  form.querySelectorAll("[data-divisi-cepat]").forEach(btn => {
    btn.addEventListener("click", () => {
      const divInput = document.getElementById("divisi-struktur");
      if (divInput) divInput.value = btn.dataset.divisiCepat || "";
      const jabInput = document.getElementById("jabatan-struktur");
      if (jabInput && !jabInput.value.trim()) jabInput.focus();
    });
  });

  muatPilihanAnggota();
  isiPeriodeBawaan();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = form.dataset.editId;
    const periode = form.periode.value.trim().replace(/\s*[-\u2013\u2014]\s*/, "/");
    const cocokPeriode = periode.match(/^(\d{4})\/(\d{4})$/);
    if (!cocokPeriode || Number(cocokPeriode[2]) !== Number(cocokPeriode[1]) + 1) {
      tampilkanToast("Periode adalah satu tahun, contoh: 2026/2027 atau 2026-2027.", "gagal");
      return;
    }

    const jabatanBersih = form.jabatan.value.trim();
    const namaBaru = document.getElementById("nama-baru-struktur")?.value.trim() || "";
    const nimBaru = document.getElementById("nim-baru-struktur")?.value.trim() || "";
    const angkatanBaru = document.getElementById("angkatan-baru-struktur")?.value.trim() || "";

    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true;
    tombol.textContent = "Menyimpan...";

    let fotoBaruUrl = null;
    if (modeAnggotaBaruStruktur) {
      try {
        fotoBaruUrl = await unggahFotoJikaAda("foto-baru-struktur", null, 500);
      } catch (err) {
        tampilkanToast(err.message, "gagal");
        tombol.disabled = false;
        tombol.textContent = "Simpan Pengurus";
        return;
      }
    }

    const rencana = typeof HimpalubiHelpers !== "undefined"
      ? HimpalubiHelpers.rencanaSimpanStruktur(daftarAnggotaPilihan, {
          mode: modeAnggotaBaruStruktur ? "baru" : "pilih",
          selectedId: form.anggota_id.value,
          nama: namaBaru,
          nim: nimBaru,
          angkatan: angkatanBaru,
          foto_url: fotoBaruUrl,
        })
      : {
          valid: !!form.anggota_id.value,
          aksi: "pakai_ada",
          anggotaId: form.anggota_id.value,
          alasan: "Pilih anggota terlebih dahulu.",
        };

    if (!rencana.valid) {
      tombol.disabled = false;
      tombol.textContent = "Simpan Pengurus";
      tampilkanToast(rencana.alasan, "gagal");
      return;
    }

    let anggotaId = rencana.anggotaId;
    let catatanSinkron = "";

    if (rencana.aksi === "buat_baru") {
      const { data: baru, error: errAnggota } = await supabaseClient
        .from("anggota")
        .insert({
          ...rencana.dataBaru,
          jabatan: jabatanBersih || null,
          status: "Aktif",
          kategori: "Anggota",
        })
        .select()
        .single();
      if (errAnggota || !baru) {
        tombol.disabled = false;
        tombol.textContent = "Simpan Pengurus";
        tampilkanToast("Gagal menambahkan anggota baru: " + (errAnggota?.message || "kesalahan tidak diketahui"), "gagal");
        console.error(errAnggota);
        return;
      }
      anggotaId = baru.id;
      catatanSinkron = " dan ditambahkan ke daftar anggota";
    } else if (rencana.aksi === "sinkron_ada") {
      if (rencana.patch && Object.keys(rencana.patch).length) {
        const { error: errPatch } = await supabaseClient
          .from("anggota")
          .update(rencana.patch)
          .eq("id", anggotaId);
        if (errPatch) console.warn("Gagal melengkapi data anggota saat sinkron:", errPatch);
      }
      catatanSinkron = ` dan disinkronkan dengan data "${rencana.barisCocok.nama}"`;
    }

    const payload = {
      anggota_id: anggotaId,
      periode,
      jabatan: jabatanBersih,
      divisi: form.divisi.value.trim(),
      urutan: form.urutan.value ? parseInt(form.urutan.value, 10) : null,
      aktif: form.aktif.value === "true",
    };
    const query = id
      ? supabaseClient.from("kepengurusan").update(payload).eq("id", id)
      : supabaseClient.from("kepengurusan").insert(payload);
    const { error } = await query;
    tombol.disabled = false;
    tombol.textContent = "Simpan Pengurus";
    if (error) {
      const duplikat = error.code === "23505";
      tampilkanToast(duplikat ? "Jabatan yang sama untuk anggota dan periode ini sudah ada." : "Gagal menyimpan data.", "gagal");
      console.error(error);
      return;
    }

    tampilkanToast(id ? "Perubahan disimpan." : `Pengurus berhasil disimpan${catatanSinkron}.`, "sukses");
    setelSimpanKepengurusan(form);
    await muatPilihanAnggota();
    muatTabelKepengurusan();
    muatTabelOrang("Anggota", "tabel-anggota");
    muatRingkasan();
  });
}

async function editKepengurusan(id) {
  const { data } = await supabaseClient.from("kepengurusan").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById("form-struktur");
  aturModeAnggotaBaruStruktur(false);
  document.getElementById("cari-anggota-struktur").value = "";
  isiPilihanAnggota("", data.anggota_id);
  form.periode.value = data.periode;
  form.jabatan.value = data.jabatan;
  form.divisi.value = data.divisi;
  form.urutan.value = data.urutan ?? "";
  form.aktif.value = data.aktif ? "true" : "false";
  form.dataset.editId = id;
  document.getElementById("judul-form-struktur").textContent = "Edit Data Pengurus";
  document.getElementById("batal-struktur")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusKepengurusan(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus Jabatan Ini?",
    pesan: "Jabatan ini dihapus dari struktur dan riwayat periode. Data anggotanya tidak ikut terhapus. Untuk menandai masa jabatan yang sudah selesai, cukup ubah statusnya menjadi Selesai.",
    teksKonfirmasi: "Ya, Hapus",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { error } = await supabaseClient.from("kepengurusan").delete().eq("id", id);
      if (error) { tampilkanToast("Gagal menghapus jabatan: " + error.message, "gagal"); console.error(error); return; }
      muatTabelKepengurusan();
      muatTabelOrang("Anggota", "tabel-anggota");
      muatRingkasan();
      tampilkanToast("Jabatan berhasil dihapus.", "sukses");
    }
  });
}

// ================= PENDAFTARAN: KELOLA =================
let _cachePendaftar = {};

function apakahPathFotoPendaftarValid(fotoPath) {
  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.apakahPathFotoPendaftarAman === "function") {
    return HimpalubiHelpers.apakahPathFotoPendaftarAman(fotoPath);
  }
  return typeof fotoPath === "string" && fotoPath.length <= 160 && /^pendaftar\/[0-9]{10,16}-[a-z0-9]{6,16}\.jpg$/.test(fotoPath);
}

async function buatSignedUrlFotoPendaftar(fotoPath) {
  if (!apakahPathFotoPendaftarValid(fotoPath)) return "";
  try {
    const { data, error } = await supabaseClient.storage
      .from("foto_pendaftar")
      .createSignedUrl(fotoPath, 3600);
    if (error || !data || !data.signedUrl) return "";
    const parsed = new URL(data.signedUrl);
    const originSupabase = typeof SUPABASE_URL === "string" ? new URL(SUPABASE_URL).origin : "";
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return "";
    if (originSupabase && parsed.origin !== originSupabase) return "";
    return parsed.href;
  } catch (e) {
    console.error("Gagal membuat tautan sementara foto pendaftar:", e);
    return "";
  }
}

async function hapusFotoPendaftarDariStorage(fotoPath) {
  if (!apakahPathFotoPendaftarValid(fotoPath)) return;
  try {
    await supabaseClient.storage.from("foto_pendaftar").remove([fotoPath]);
  } catch (e) {
    console.error("Gagal menghapus pas foto pendaftar dari Storage:", e);
  }
}

async function muatTabelPendaftaran(page) {
  const el = document.getElementById("tabel-pendaftaran");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-pendaftaran");
  aturHalamanTabel("tabel-pendaftaran", page);

  setAdminLoadingState(el, skeletonBarisTabel(6, 3), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("pendaftaran").select("*").order("created_at", { ascending: false });
  if (error) { el.innerHTML = `<tr><td colspan="6" class="py-4 px-4 text-center text-error text-xs">Gagal memuat data pendaftaran.</td></tr>`; return; }

  _cachePendaftar = {};
  (data || []).forEach(r => { _cachePendaftar[r.id] = r; });

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="6">${emptyState("Belum ada pendaftaran", "Formulir pendaftaran yang masuk akan muncul di sini.", { icon: "assignment_ind" })}</td></tr>`;
    renderBarisPaginasi("tabel-pendaftaran", 0, 1, () => {});
    return;
  }

  // Prioritaskan status 'Menunggu' di urutan teratas, kemudian berdasarkan tanggal terbaru
  const dataTerurut = [...data].sort((a, b) => {
    const aMenunggu = a.status === "Menunggu" ? 0 : 1;
    const bMenunggu = b.status === "Menunggu" ? 0 : 1;
    if (aMenunggu !== bMenunggu) return aMenunggu - bMenunggu;
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = dataTerurut.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(p => {
    const isMenunggu = p.status === "Menunggu";
    const adaFoto = apakahPathFotoPendaftarValid(p.foto_path);
    const infoFoto = adaFoto
      ? `<span class="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-secondary"><span class="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">photo_camera</span><span>Pas foto terlampir</span></span>`
      : "";
    const tombolAksi = isMenunggu ? `
      <button type="button" onclick="konfirmasiStatusPendaftaran('${idJsAman(p.id)}','Diterima')" title="Terima Pendaftaran" aria-label="Terima Pendaftaran" class="w-11 h-11 rounded-lg flex items-center justify-center text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all active:scale-95 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer">
        <span class="material-symbols-outlined text-[18px]">check</span>
      </button>
      <button type="button" onclick="konfirmasiStatusPendaftaran('${idJsAman(p.id)}','Ditolak')" title="Tolak Pendaftaran" aria-label="Tolak Pendaftaran" class="w-11 h-11 rounded-lg flex items-center justify-center text-rose-700 bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-rose-500/20 cursor-pointer">
        <span class="material-symbols-outlined text-[18px]">close</span>
      </button>
    ` : "";

    return `
      <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
        <td class="py-3.5 px-4 font-semibold text-on-surface">
          <div>${escapeHtml(p.nama)}</div>
          ${infoFoto}
        </td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(p.nim || "-")}</td>
        <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(p.no_wa || "-")}</td>
        <td class="py-3.5 px-4 text-secondary text-xs whitespace-nowrap">${formatTanggal(p.created_at)}</td>
        <td class="py-3.5 px-4">${badgeStatus(p.status)}</td>
        <td class="py-3.5 px-4 text-right">
          <div class="inline-flex items-center gap-1.5 justify-end">
            <button type="button" onclick="bukaModalDetailPendaftar('${idJsAman(p.id)}')" title="Lihat Detail Pendaftar" aria-label="Lihat Detail Pendaftar ${escapeHtml(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">visibility</span>
            </button>
            <button type="button" onclick="bukaModalEditPendaftar('${idJsAman(p.id)}')" title="Ubah Data Pendaftar" aria-label="Ubah Data Pendaftar ${escapeHtml(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">edit</span>
            </button>
            ${tombolAksi}
            <button type="button" onclick="hapusPendaftar('${idJsAman(p.id)}')" title="Hapus Data Pendaftar" aria-label="Hapus Data Pendaftar ${escapeHtml(p.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  if (!document.getElementById("paginasi-anggota-baru")) {
    renderBarisPaginasi("tabel-pendaftaran", total, page, (hal) => muatTabelPendaftaran(hal));
  } else {
    document.getElementById("paginasi-tabel-pendaftaran")?.remove();
  }
}

// ---------- Modal Detail Pendaftar ----------
async function bukaModalDetailPendaftar(id) {
  const { data, error } = await supabaseClient.from("pendaftaran").select("*").eq("id", id).single();
  if (error || !data) { tampilkanToast("Gagal memuat detail pendaftar.", "gagal"); return; }

  const baris = (label, nilai) => `
    <div class="flex items-center justify-between gap-4 py-2 border-b border-surface-container text-xs sm:text-sm">
      <span class="text-secondary font-medium">${escapeHtml(label)}</span>
      <span class="font-semibold text-on-surface text-right">${nilai}</span>
    </div>`;

  const ttl = data.tempat_lahir || data.tanggal_lahir
    ? `${escapeHtml(data.tempat_lahir || "-")}, ${data.tanggal_lahir ? formatTanggal(data.tanggal_lahir) : "-"}`
    : "-";

  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
  overlay.id = "modal-detail-pendaftar";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `
    <div class="w-full max-w-lg bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-surface-container">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center flex-shrink-0">
            <span class="material-symbols-outlined text-[22px]">badge</span>
          </div>
          <div>
            <h3 class="text-lg font-bold text-on-surface">Detail Pendaftar</h3>
            <p class="text-xs text-secondary">Data lengkap calon anggota HIMPALUBI</p>
          </div>
        </div>
        <button type="button" id="tombol-tutup-detail-pendaftar" class="w-11 h-11 rounded-xl hover:bg-surface-container-low text-secondary hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer" aria-label="Tutup detail">
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>
      
      <div id="detail-pendaftar-foto-slot" class="admin-detail-foto-box mb-5">
        <div class="pendaftaran-foto-preview">
          <div class="pendaftaran-foto-preview__kosong" aria-hidden="true">
            <span class="material-symbols-outlined text-[24px]">portrait</span>
            <span>${apakahPathFotoPendaftarValid(data.foto_path) ? "Memuat" : "Kosong"}</span>
          </div>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-secondary uppercase tracking-wider">Pas Foto Pendaftar</p>
          <p class="text-xs text-on-surface mt-1">${apakahPathFotoPendaftarValid(data.foto_path) ? "Memuat tautan foto sementara..." : "Tidak ada pas foto yang dilampirkan."}</p>
        </div>
      </div>

      <div class="space-y-1">
        ${baris("Nama Lengkap", escapeHtml(data.nama))}
        ${baris("NIM", escapeHtml(data.nim || "-"))}
        ${baris("Program Studi", escapeHtml(data.program_studi || "-"))}
        ${baris("Angkatan", escapeHtml(data.angkatan || "-"))}
        ${baris("Tempat, Tanggal Lahir", ttl)}
        ${baris("No. WhatsApp", escapeHtml(data.no_wa || "-"))}
        ${baris("Alamat Email", escapeHtml(data.email || "-"))}
        ${baris("Status", badgeStatus(data.status))}
        ${baris("Tanggal Pendaftaran", formatTanggal(data.created_at))}
      </div>

      <div class="mt-5 p-4 rounded-xl bg-surface-container-low border border-surface-container">
        <span class="text-xs font-semibold text-secondary uppercase tracking-wider block mb-1.5">Alasan Bergabung</span>
        <p class="text-xs sm:text-sm text-on-surface leading-relaxed whitespace-pre-line">${escapeHtml(data.alasan || "-")}</p>
      </div>

      <div class="mt-6 pt-4 border-t border-surface-container flex items-center justify-end gap-2.5 flex-wrap">
        <button type="button" id="tombol-edit-dari-detail" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold transition-colors cursor-pointer min-h-[44px]">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
          <span>Ubah Data</span>
        </button>
        <button type="button" id="tombol-tutup-detail-bawah" class="px-5 py-2.5 rounded-full bg-surface-container hover:bg-surface-container-high text-xs font-semibold text-on-surface transition-colors cursor-pointer min-h-[44px]">
          Tutup
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  pasangFokusModalAdmin(overlay);

  if (apakahPathFotoPendaftarValid(data.foto_path)) {
    const slot = overlay.querySelector("#detail-pendaftar-foto-slot");
    buatSignedUrlFotoPendaftar(data.foto_path).then((signedUrl) => {
      if (!slot || !document.body.contains(overlay)) return;
      slot.textContent = "";
      const frame = document.createElement("div");
      frame.className = "pendaftaran-foto-preview";
      const info = document.createElement("div");
      info.className = "min-w-0 flex-1 space-y-2";
      const judul = document.createElement("p");
      judul.className = "text-xs font-semibold text-secondary uppercase tracking-wider";
      judul.textContent = "Pas Foto Pendaftar";
      info.appendChild(judul);

      if (!signedUrl) {
        const kosong = document.createElement("div");
        kosong.className = "pendaftaran-foto-preview__kosong";
        kosong.textContent = "Gagal";
        frame.appendChild(kosong);
        const ket = document.createElement("p");
        ket.className = "text-xs text-secondary";
        ket.textContent = "Pas foto belum dapat dimuat saat ini.";
        info.appendChild(ket);
      } else {
        const img = document.createElement("img");
        img.className = "pendaftaran-foto-preview__img";
        img.alt = `Pas foto ${data.nama || "pendaftar"}`;
        img.src = signedUrl;
        img.onerror = () => {
          frame.textContent = "";
          const kosong = document.createElement("div");
          kosong.className = "pendaftaran-foto-preview__kosong";
          kosong.textContent = "Gagal";
          frame.appendChild(kosong);
        };
        frame.appendChild(img);

        const tautan = document.createElement("a");
        tautan.href = signedUrl;
        tautan.target = "_blank";
        tautan.rel = "noopener noreferrer";
        tautan.className = "inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-lowest hover:bg-surface-container border border-surface-container text-xs font-semibold text-on-surface transition-colors min-h-[44px]";
        const ikon = document.createElement("span");
        ikon.className = "material-symbols-outlined text-[16px] text-primary";
        ikon.setAttribute("aria-hidden", "true");
        ikon.textContent = "open_in_new";
        const teks = document.createElement("span");
        teks.textContent = "Buka Foto Ukuran Penuh";
        tautan.append(ikon, teks);
        info.appendChild(tautan);

        const catatan = document.createElement("p");
        catatan.className = "text-[11px] text-secondary";
        catatan.textContent = "Tautan bersifat sementara (berlaku 1 jam) dan hanya dapat diakses admin.";
        info.appendChild(catatan);
      }
      slot.append(frame, info);
    });
  }

  const tombolTutup = document.getElementById("tombol-tutup-detail-pendaftar");
  const tombolTutupBawah = document.getElementById("tombol-tutup-detail-bawah");
  const tombolEdit = document.getElementById("tombol-edit-dari-detail");
  tombolTutup?.focus();

  function tutup() {
    overlay.remove();
    document.removeEventListener("keydown", escHandler);
  }
  function escHandler(e) {
    if (e.key === "Escape") tutup();
  }
  document.addEventListener("keydown", escHandler);

  tombolTutup?.addEventListener("click", tutup);
  tombolTutupBawah?.addEventListener("click", tutup);
  tombolEdit?.addEventListener("click", () => {
    tutup();
    bukaModalEditPendaftar(id);
  });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) tutup(); });
}

// ---------- Modal Edit Data & Status Pendaftar ----------
async function bukaModalEditPendaftar(id) {
  let data = _cachePendaftar[id] || null;
  if (!data) {
    const res = await supabaseClient.from("pendaftaran").select("*").eq("id", id).single();
    if (res.error || !res.data) { tampilkanToast("Gagal memuat data pendaftar.", "gagal"); return; }
    data = res.data;
  }

  document.getElementById("modal-edit-pendaftar")?.remove();
  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
  overlay.id = "modal-edit-pendaftar";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "judul-modal-edit-pendaftar");
  overlay.innerHTML = `
    <div class="w-full max-w-2xl bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-surface-container">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center flex-shrink-0">
            <span class="material-symbols-outlined text-[22px]">edit_note</span>
          </div>
          <div>
            <h3 id="judul-modal-edit-pendaftar" class="text-lg font-bold text-on-surface">Ubah Data Pendaftar</h3>
            <p class="text-xs text-secondary">Perbaiki kesalahan ketik atau ubah status pendaftaran calon anggota.</p>
          </div>
        </div>
        <button type="button" id="tombol-tutup-edit-pendaftar" class="w-11 h-11 rounded-xl hover:bg-surface-container-low text-secondary hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer" aria-label="Tutup modal edit">
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <div id="pesan-modal-edit-pendaftar" class="hidden form-message" role="alert"></div>

      <form id="form-edit-pendaftar" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="sm:col-span-2">
          <label for="edit-pendaftar-nama" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Nama Lengkap</label>
          <input type="text" id="edit-pendaftar-nama" name="nama" required maxlength="100" value="${escapeHtml(data.nama || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div>
          <label for="edit-pendaftar-nim" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">NIM</label>
          <input type="text" id="edit-pendaftar-nim" name="nim" required maxlength="20" value="${escapeHtml(data.nim || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div>
          <label for="edit-pendaftar-angkatan" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Angkatan</label>
          <input type="text" id="edit-pendaftar-angkatan" name="angkatan" required maxlength="10" value="${escapeHtml(data.angkatan || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div class="sm:col-span-2">
          <label for="edit-pendaftar-prodi" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Program Studi</label>
          <input type="text" id="edit-pendaftar-prodi" name="program_studi" required maxlength="100" value="${escapeHtml(data.program_studi || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div>
          <label for="edit-pendaftar-tempat" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Tempat Lahir</label>
          <input type="text" id="edit-pendaftar-tempat" name="tempat_lahir" required maxlength="100" value="${escapeHtml(data.tempat_lahir || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div>
          <label for="edit-pendaftar-tanggal" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Tanggal Lahir</label>
          <input type="date" id="edit-pendaftar-tanggal" name="tanggal_lahir" required value="${escapeHtml(data.tanggal_lahir || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div>
          <label for="edit-pendaftar-wa" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">No. WhatsApp</label>
          <input type="tel" id="edit-pendaftar-wa" name="no_wa" required maxlength="20" value="${escapeHtml(data.no_wa || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div>
          <label for="edit-pendaftar-email" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Email</label>
          <input type="email" id="edit-pendaftar-email" name="email" required maxlength="254" value="${escapeHtml(data.email || "")}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
        </div>
        <div class="sm:col-span-2">
          <label for="edit-pendaftar-status" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Status Pendaftaran</label>
          <select id="edit-pendaftar-status" name="status" class="w-full max-w-xs px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">
            <option value="Menunggu" ${data.status === "Menunggu" ? "selected" : ""}>Menunggu</option>
            <option value="Diterima" ${data.status === "Diterima" ? "selected" : ""}>Diterima</option>
            <option value="Ditolak" ${data.status === "Ditolak" ? "selected" : ""}>Ditolak</option>
          </select>
        </div>
        <div class="sm:col-span-2">
          <label for="edit-pendaftar-alasan" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Motivasi &amp; Alasan Bergabung</label>
          <textarea id="edit-pendaftar-alasan" name="alasan" rows="3" required maxlength="2000" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary">${escapeHtml(data.alasan || "")}</textarea>
        </div>
        <div class="sm:col-span-2 flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
          <button type="button" id="tombol-batal-edit-pendaftar" class="px-5 py-2.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface transition-colors cursor-pointer min-h-[44px]">
            Batal
          </button>
          <button type="submit" id="tombol-simpan-edit-pendaftar" class="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold tracking-wide shadow-sm hover:shadow-md transition-all cursor-pointer min-h-[44px]">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">save</span>
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(overlay);
  pasangFokusModalAdmin(overlay);

  const form = document.getElementById("form-edit-pendaftar");
  const pesanEl = document.getElementById("pesan-modal-edit-pendaftar");
  const inputNama = document.getElementById("edit-pendaftar-nama");
  inputNama?.focus();

  function tutup() {
    overlay.remove();
    document.removeEventListener("keydown", escHandler);
  }
  function escHandler(e) {
    if (e.key === "Escape") tutup();
  }
  document.addEventListener("keydown", escHandler);

  document.getElementById("tombol-tutup-edit-pendaftar")?.addEventListener("click", tutup);
  document.getElementById("tombol-batal-edit-pendaftar")?.addEventListener("click", tutup);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) tutup(); });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tampilError = (teks) => {
      if (!pesanEl) return;
      pesanEl.className = "form-message error";
      pesanEl.textContent = teks;
      pesanEl.classList.remove("hidden");
    };

    const nim = form.nim.value.trim();
    const noWa = form.no_wa.value.trim();
    if (!/^[A-Za-z0-9]{6,20}$/.test(nim)) {
      tampilError("NIM harus berisi huruf atau angka sebanyak 6-20 karakter.");
      form.nim.focus();
      return;
    }
    if (!/^(\+62|62|0)8[0-9]{8,12}$/.test(noWa)) {
      tampilError("Format Nomor WhatsApp tidak valid. Contoh: 08123456789.");
      form.no_wa.focus();
      return;
    }

    const payload = {
      nama: form.nama.value.trim(),
      nim,
      program_studi: form.program_studi.value.trim(),
      angkatan: form.angkatan.value.trim(),
      tempat_lahir: form.tempat_lahir.value.trim(),
      tanggal_lahir: form.tanggal_lahir.value,
      no_wa: noWa,
      email: form.email.value.trim(),
      status: form.status.value,
      alasan: form.alasan.value.trim(),
    };

    const tombol = document.getElementById("tombol-simpan-edit-pendaftar");
    if (tombol) { tombol.disabled = true; tombol.textContent = "Menyimpan..."; }

    if (payload.status === "Diterima") {
      try {
        const sama = cocokkanAnggota(await ambilIdentitasAnggota(), payload);
        if (sama) {
          const patch = lengkapiDataAnggota(sama.baris, payload);
          if (Object.keys(patch).length) {
            const { error: errLengkapi } = await supabaseClient.from("anggota").update(patch).eq("id", sama.baris.id);
            if (errLengkapi) throw errLengkapi;
          }
        } else {
          const { error: errTambah } = await supabaseClient.from("anggota").insert({
            nama: payload.nama,
            nim: payload.nim || null,
            jabatan: "Anggota",
            angkatan: payload.angkatan,
            status: "Aktif",
            kategori: "Anggota",
          });
          if (errTambah) throw errTambah;
        }
      } catch (errAnggota) {
        if (tombol) { tombol.disabled = false; tombol.textContent = "Simpan Perubahan"; }
        tampilError("Gagal menyinkronkan ke daftar anggota aktif.");
        console.error(errAnggota);
        return;
      }
    }

    const { error } = await supabaseClient.from("pendaftaran").update(payload).eq("id", id);
    if (tombol) { tombol.disabled = false; tombol.textContent = "Simpan Perubahan"; }
    if (error) {
      tampilError(error.code === "23505" ? "NIM tersebut sudah terdaftar pada data pendaftar lain." : "Gagal menyimpan perubahan data pendaftar.");
      console.error(error);
      return;
    }

    tutup();
    tampilkanToast("Data pendaftar berhasil diperbarui.", "sukses");
    muatTabelPendaftaran();
    muatTabelOrang("Anggota", "tabel-anggota");
    muatOpsiAngkatanPendaftar();
    muatRingkasan();
  });
}

function hapusPendaftar(id) {
  const data = _cachePendaftar[id];
  const namaTampil = data?.nama ? `"${data.nama}"` : "pendaftar ini";
  tampilkanModalKonfirmasi({
    judul: "Hapus Data Pendaftar?",
    pesan: `Apakah Anda yakin ingin menghapus data pendaftaran ${namaTampil}? Tindakan ini tidak dapat dibatalkan.`,
    teksKonfirmasi: "Ya, Hapus",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { error } = await supabaseClient.from("pendaftaran").delete().eq("id", id);
      if (error) { tampilkanToast("Gagal menghapus data pendaftar.", "gagal"); console.error(error); return; }
      if (apakahPathFotoPendaftarValid(data?.foto_path)) {
        await hapusFotoPendaftarDariStorage(data.foto_path);
      }
      tampilkanToast("Data pendaftar berhasil dihapus.", "sukses");
      muatTabelPendaftaran();
      muatOpsiAngkatanPendaftar();
      muatRingkasan();
    }
  });
}

// Konfirmasi dulu sebelum status pendaftar diubah (mencegah salah klik).
function konfirmasiStatusPendaftaran(id, status) {
  const terima = status === "Diterima";
  tampilkanModalKonfirmasi({
    judul: terima ? "Terima pendaftar ini?" : "Tolak pendaftar ini?",
    pesan: terima
      ? "Pendaftar akan ditandai Diterima dan otomatis ditambahkan ke daftar anggota beserta NIM-nya."
      : "Pendaftar akan ditandai Ditolak dan tidak ditambahkan ke daftar anggota.",
    teksKonfirmasi: terima ? "Ya, Terima" : "Ya, Tolak",
    teksBatal: "Batal",
    tipe: terima ? "info" : "danger",
    ikon: terima ? "how_to_reg" : "person_off",
    onKonfirmasi: () => ubahStatusPendaftaran(id, status),
  });
}

async function ubahStatusPendaftaran(id, status) {
  let sudahJadiAnggota = false;
  let dilengkapi = false;

  if (status === "Diterima") {
    // 1) Tambahkan ke anggota LEBIH DULU. Jika gagal, status pendaftar tidak diubah.
    const { data: pendaftar, error: errAmbil } = await supabaseClient.from("pendaftaran").select("*").eq("id", id).single();
    if (errAmbil || !pendaftar) { tampilkanToast("Gagal membaca data pendaftar.", "gagal"); console.error(errAmbil); return; }

    let sama;
    try {
      sama = cocokkanAnggota(await ambilIdentitasAnggota(), pendaftar);
    } catch (errCek) {
      tampilkanToast("Gagal memeriksa data anggota.", "gagal");
      console.error(errCek);
      return;
    }

    if (sama) {
      sudahJadiAnggota = true;
      const patch = lengkapiDataAnggota(sama.baris, pendaftar);
      if (Object.keys(patch).length) {
        const { error: errLengkapi } = await supabaseClient.from("anggota").update(patch).eq("id", sama.baris.id);
        if (errLengkapi) {
          tampilkanToast("Gagal melengkapi data anggota. Status pendaftar tidak diubah.", "gagal");
          console.error(errLengkapi);
          return;
        }
        dilengkapi = true;
      }
    } else {
      const { error: errTambah } = await supabaseClient.from("anggota").insert({
        nama: pendaftar.nama,
        nim: pendaftar.nim || null,
        jabatan: "Anggota",
        angkatan: pendaftar.angkatan,
        status: "Aktif",
        kategori: "Anggota",
      });
      if (errTambah) {
        tampilkanToast("Gagal menambahkan ke daftar anggota. Status pendaftar tidak diubah.", "gagal");
        console.error(errTambah);
        return;
      }
    }
  }

  // 2) Baru ubah status pendaftar.
  const { error } = await supabaseClient.from("pendaftaran").update({ status }).eq("id", id);
  if (error) { tampilkanToast("Gagal mengubah status pendaftar.", "gagal"); console.error(error); return; }

  tampilkanToast(
    sudahJadiAnggota
      ? (dilengkapi
        ? "Status diubah jadi Diterima. Pendaftar sudah tercatat (mis. sebagai pengurus), jadi datanya dilengkapi dengan NIM dan angkatan, bukan ditambah baru."
        : "Status diubah jadi Diterima. Pendaftar sudah ada di daftar anggota, jadi tidak ditambahkan lagi.")
      : `Status pendaftaran berhasil diubah jadi ${status}.`,
    "sukses"
  );
  muatTabelPendaftaran();
  muatTabelOrang("Anggota", "tabel-anggota");
  muatRingkasan();
}

// ================= ASPIRASI MASUK (formulir beranda -> tabel `aspirasi`) =================
const LABEL_KATEGORI_ASPIRASI = {
  advokasi: "Advokasi & Fasilitas",
  kegiatan: "Program Kerja",
  kolaborasi: "Kolaborasi",
  umum: "Saran Umum",
};
let _filterAspirasi = "semua";

function badgeAspirasi(dibaca) {
  return dibaca
    ? '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container text-secondary">Dibaca</span>'
    : '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-fixed text-on-primary-fixed-variant">Baru</span>';
}

async function perbaruiBadgeAspirasi() {
  const { count, error } = await supabaseClient
    .from("aspirasi").select("id", { count: "exact", head: true }).eq("dibaca", false);
  const el = document.getElementById("badge-aspirasi");
  if (!el || error) return;
  el.textContent = count > 99 ? "99+" : String(count || 0);
  el.hidden = !count;
}

async function muatTabelAspirasi(page) {
  const el = document.getElementById("tabel-aspirasi");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-aspirasi");
  aturHalamanTabel("tabel-aspirasi", page);

  setAdminLoadingState(el, skeletonBarisTabel(5, 3), "Sedang memuat data");
  let q = supabaseClient.from("aspirasi").select("*").order("created_at", { ascending: false });
  if (_filterAspirasi === "baru") q = q.eq("dibaca", false);
  const { data, error } = await q;
  if (error) {
    el.innerHTML = `<tr><td colspan="6" class="py-4 px-4 text-center text-error text-xs">Gagal memuat aspirasi. Pastikan SQL tahap 17 sudah dijalankan.</td></tr>`;
    console.error(error);
    return;
  }

  const total = data ? data.length : 0;
  perbaruiBadgeAspirasi();
  if (!total) {
    el.innerHTML = `<tr><td colspan="6">${emptyState(_filterAspirasi === "baru" ? "Tidak ada pesan baru" : "Belum ada aspirasi", "Pesan dari formulir beranda akan muncul di sini.", { icon: "forum" })}</td></tr>`;
    renderBarisPaginasi("tabel-aspirasi", 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(a => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0 ${a.dibaca ? "" : "bg-primary-fixed/20"}">
      <td class="py-3.5 px-4">
        <div class="${a.dibaca ? "font-medium" : "font-bold"} text-on-surface">${escapeHtml(a.nama)}</div>
        <div class="text-[11px] text-secondary">${escapeHtml(a.email)}</div>
      </td>
      <td class="py-3.5 px-4 text-secondary text-xs whitespace-nowrap">${escapeHtml(LABEL_KATEGORI_ASPIRASI[a.kategori] || a.kategori)}</td>
      <td class="py-3.5 px-4 text-secondary text-xs"><div class="line-clamp-2 max-w-sm">${escapeHtml(a.pesan)}</div></td>
      <td class="py-3.5 px-4 text-secondary text-xs whitespace-nowrap">${formatTanggal(a.created_at)}</td>
      <td class="py-3.5 px-4">${badgeAspirasi(a.dibaca)}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="bukaModalAspirasi('${idJsAman(a.id)}')" title="Baca pesan" aria-label="Baca pesan" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
          </button>
          <button type="button" onclick="hapusAspirasi('${idJsAman(a.id)}')" title="Hapus pesan" aria-label="Hapus pesan" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
          </button>
        </div>
      </td>
    </tr>
  `).join("");

  renderBarisPaginasi("tabel-aspirasi", total, page, (hal) => muatTabelAspirasi(hal));
}

function pasangFilterAspirasi() {
  document.querySelectorAll("[data-filter-aspirasi]").forEach(btn => {
    btn.addEventListener("click", () => {
      _filterAspirasi = btn.dataset.filterAspirasi;
      document.querySelectorAll("[data-filter-aspirasi]").forEach(b => {
        const aktif = b === btn;
        b.setAttribute("aria-pressed", aktif ? "true" : "false");
        b.classList.toggle("bg-primary", aktif);
        b.classList.toggle("text-on-primary", aktif);
        b.classList.toggle("bg-surface-container-lowest", !aktif);
        b.classList.toggle("text-secondary", !aktif);
      });
      aturHalamanTabel("tabel-aspirasi", 1);
      muatTabelAspirasi(1);
    });
  });
  const unduh = document.getElementById("tombol-unduh-excel-aspirasi");
  if (unduh) unduh.addEventListener("click", unduhAspirasiExcel);
}

async function bukaModalAspirasi(id) {
  const { data, error } = await supabaseClient.from("aspirasi").select("*").eq("id", id).maybeSingle();
  if (error || !data) { tampilkanToast("Gagal memuat pesan.", "gagal"); return; }

  const href = (typeof hrefEmailAman === "function") ? hrefEmailAman(data.email) : "";
  const subjek = encodeURIComponent("Tanggapan aspirasi HIMPALUBI");

  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs";
  overlay.id = "modal-aspirasi";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "judul-modal-aspirasi");
  overlay.innerHTML = `
    <div class="w-full max-w-lg bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-2xl border border-surface-container max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-surface-container">
        <div class="min-w-0">
          <h3 id="judul-modal-aspirasi" class="text-lg font-bold text-on-surface truncate">${escapeHtml(data.nama)}</h3>
          <p class="text-xs text-secondary">${escapeHtml(LABEL_KATEGORI_ASPIRASI[data.kategori] || data.kategori)} &middot; ${formatTanggal(data.created_at)}</p>
        </div>
        <button type="button" id="tutup-modal-aspirasi" class="w-11 h-11 rounded-xl hover:bg-surface-container-low text-secondary hover:text-on-surface flex items-center justify-center cursor-pointer" aria-label="Tutup">
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>
      <p class="text-xs text-secondary mb-1">Email pengirim</p>
      <p class="text-sm font-semibold text-on-surface mb-4 break-all">${escapeHtml(data.email)}</p>
      <div class="p-4 rounded-xl bg-surface-container-low border border-surface-container">
        <p class="text-sm text-on-surface leading-relaxed whitespace-pre-line">${escapeHtml(data.pesan)}</p>
      </div>
      <div class="mt-6 pt-4 border-t border-surface-container flex flex-wrap items-center justify-end gap-2">
        ${href ? `<a href="${escapeHtml(href)}?subject=${subjek}" class="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold min-h-[44px] inline-flex items-center">Balas lewat email</a>` : ""}
        <button type="button" id="tutup-modal-aspirasi-bawah" class="px-5 py-2.5 rounded-full bg-surface-container hover:bg-surface-container-high text-xs font-semibold text-on-surface min-h-[44px] cursor-pointer">Tutup</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  pasangFokusModalAdmin(overlay);

  const tutup = () => { overlay.remove(); document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") tutup(); };
  document.addEventListener("keydown", esc);
  document.getElementById("tutup-modal-aspirasi")?.focus();
  document.getElementById("tutup-modal-aspirasi")?.addEventListener("click", tutup);
  document.getElementById("tutup-modal-aspirasi-bawah")?.addEventListener("click", tutup);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) tutup(); });

  // Membuka pesan = menandai sudah dibaca
  if (!data.dibaca) {
    const { error: errUbah } = await supabaseClient.from("aspirasi").update({ dibaca: true }).eq("id", id);
    if (!errUbah) muatTabelAspirasi();
  }
}

function hapusAspirasi(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus pesan aspirasi?",
    pesan: "Pesan ini akan dihapus permanen dan tidak bisa dipulihkan.",
    teksKonfirmasi: "Ya, Hapus",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { error } = await supabaseClient.from("aspirasi").delete().eq("id", id);
      if (error) { tampilkanToast("Gagal menghapus pesan: " + error.message, "gagal"); console.error(error); return; }
      tampilkanToast("Pesan aspirasi dihapus.", "sukses");
      muatTabelAspirasi();
    }
  });
}

// Sel Excel yang berawalan = + - @ (atau tab/CR) dibaca Excel sebagai rumus. Awali dengan tanda petik agar tampil sebagai teks.
function amankanSelExcel(v) {
  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.amankanSelExcel === "function") {
    return HimpalubiHelpers.amankanSelExcel(v);
  }
  if (typeof v !== "string") return v;
  return (/^[\t\r\n]/.test(v) || /^\s*[=+\-@|]/.test(v)) ? "'" + v : v;
}
function amankanBarisExcel(rows) {
  return rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, amankanSelExcel(v)])));
}

async function unduhAspirasiExcel() {
  const { data, error } = await supabaseClient.from("aspirasi").select("*").order("created_at", { ascending: false });
  if (error || !data || !data.length) { tampilkanToast("Tidak ada aspirasi untuk diunduh.", "gagal"); return; }
  if (typeof XLSX === "undefined") { tampilkanToast("Pustaka Excel belum termuat. Muat ulang halaman.", "gagal"); return; }
  const rows = data.map(a => ({
    Tanggal: new Date(a.created_at).toISOString().slice(0, 10),
    Nama: a.nama,
    Email: a.email,
    Kategori: LABEL_KATEGORI_ASPIRASI[a.kategori] || a.kategori,
    Pesan: a.pesan,
    Status: a.dibaca ? "Dibaca" : "Baru",
  }));
  const ws = XLSX.utils.json_to_sheet(amankanBarisExcel(rows));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Aspirasi");
  XLSX.writeFile(wb, `aspirasi-himpalubi-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ================= GALERI =================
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

async function muatTabelGaleri(page) {
  const el = document.getElementById("tabel-galeri");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-galeri");
  aturHalamanTabel("tabel-galeri", page);

  setAdminLoadingState(el, skeletonBarisTabel(4, 3), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("galeri").select("*").order("tanggal", { ascending: false });
  if (error) { el.innerHTML = `<tr><td colspan="4" class="py-4 px-4 text-center text-error text-xs">Gagal memuat foto galeri.</td></tr>`; return; }

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="4">${emptyState("Belum ada foto", "Tambahkan dokumentasi baru melalui formulir di atas.", { icon: "add_photo_alternate" })}</td></tr>`;
    renderBarisPaginasi("tabel-galeri", 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(g => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4">
        ${(() => { const aman = urlGambarAman(g.foto_url); return aman
          ? `<img src="${aman}" alt="Dokumentasi" loading="lazy" class="w-16 h-12 rounded-lg object-cover border border-surface-container shadow-xs">`
          : '<span class="text-xs text-secondary">-</span>'; })()}
      </td>
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(g.judul || "-")}${(() => { const t = g.tautan_url ? infoTautanSosial(g.tautan_url) : null; return t ? `<span class="flex items-center gap-1 text-[11px] font-medium text-secondary mt-0.5"><span class="material-symbols-outlined text-[14px]" aria-hidden="true">${escapeHtml(t.ikon)}</span>Tautan ${escapeHtml(t.platform)}</span>` : ""; })()}</td>
      <td class="py-3.5 px-4 text-secondary text-xs whitespace-nowrap">${formatTanggal(g.tanggal)}</td>
      <td class="py-3.5 px-4 text-right">
        <button type="button" onclick="hapusGaleri('${idJsAman(g.id)}')" title="Hapus Foto Galeri" aria-label="Hapus Foto Galeri" class="w-11 h-11 rounded-lg inline-flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
          <span class="material-symbols-outlined text-[18px]">delete</span>
        </button>
      </td>
    </tr>
  `).join("");

  renderBarisPaginasi("tabel-galeri", total, page, (hal) => muatTabelGaleri(hal));
}

function pasangFormGaleri(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  pasangPratinjauFoto("foto_url-galeri", "preview-foto_url-galeri");

  // Tautan YouTube: tampilkan gambar sampul otomatis sebagai pratinjau bila belum ada foto yang dipilih
  const inputTautan = document.getElementById("tautan-galeri");
  if (inputTautan) {
    inputTautan.addEventListener("input", () => {
      const prev = document.getElementById("preview-foto_url-galeri");
      const fileDipilih = document.getElementById("foto_url-galeri")?.files?.length;
      if (!prev || fileDipilih) return;
      const info = inputTautan.value.trim() ? infoTautanSosial(inputTautan.value) : null;
      prev.innerHTML = info && info.thumb
        ? `<img src="${escapeHtml(info.thumb)}" alt="Gambar sampul YouTube (otomatis)" class="w-40 h-24 object-cover rounded-lg border border-surface-container">`
        : "";
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tombolSimpan = form.querySelector("button[type=submit]");
    const pulihkanTombol = () => { tombolSimpan.disabled = false; tombolSimpan.textContent = "Tambah ke Galeri"; };

    // Periksa tautan dulu supaya tidak ada foto terunggah sia-sia
    const tautanMentah = (form.tautan_url?.value || "").trim();
    let infoTautan = null;
    if (tautanMentah) {
      infoTautan = infoTautanSosial(tautanMentah);
      if (!infoTautan) {
        tampilkanToast("Tautan tidak valid. Tempel alamat lengkap yang diawali https://", "gagal");
        form.tautan_url.focus();
        return;
      }
    }

    tombolSimpan.disabled = true;
    tombolSimpan.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Mengunggah...</span>
    `;

    let fotoUrl;
    let fotoBaruDiunggah = false;
    try {
      fotoUrl = await unggahFotoJikaAda("foto_url-galeri", null);
      fotoBaruDiunggah = !!fotoUrl;
    } catch (err) {
      tampilkanToast(err.message, "gagal");
      pulihkanTombol();
      return;
    }
    if (!fotoUrl && infoTautan && infoTautan.thumb) fotoUrl = infoTautan.thumb;
    if (!fotoUrl) {
      tampilkanToast(infoTautan
        ? `Tautan ${infoTautan.platform} tidak punya gambar otomatis. Silakan pilih foto sampul.`
        : "Silakan pilih berkas foto terlebih dahulu.", "gagal");
      pulihkanTombol();
      return;
    }

    const payload = {
      judul: form.judul.value.trim() || null,
      tanggal: form.tanggal.value,
      foto_url: fotoUrl,
    };
    if (infoTautan) payload.tautan_url = infoTautan.url;
    const { error } = await supabaseClient.from("galeri").insert(payload);
    pulihkanTombol();
    if (error) {
      if (fotoBaruDiunggah) hapusFotoDariStorage(fotoUrl);
      const kolomBelumAda = infoTautan && (error.code === "PGRST204" || error.code === "42703" || /tautan_url/i.test(error.message || ""));
      tampilkanToast(kolomBelumAda
        ? "Fitur tautan belum aktif. Jalankan SQL tahap 21 di Supabase dulu."
        : "Gagal menambahkan foto.", "gagal");
      console.error(error);
      return;
    }
    tampilkanToast("Foto berhasil ditambahkan ke galeri.", "sukses");
    form.reset();
    form.tanggal.valueAsDate = new Date();
    document.getElementById("preview-foto_url-galeri").innerHTML = "";
    muatTabelGaleri();
  });
}

function hapusGaleri(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus Foto Galeri?",
    pesan: "Apakah Anda yakin ingin menghapus foto dokumentasi ini dari galeri publik?",
    teksKonfirmasi: "Ya, Hapus Foto",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { data } = await supabaseClient.from("galeri").select("foto_url").eq("id", id).single();
      const { error: errHapus } = await supabaseClient.from("galeri").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      if (data?.foto_url) hapusFotoDariStorage(data.foto_url);
      muatTabelGaleri();
      tampilkanToast("Foto galeri berhasil dihapus.", "sukses");
    }
  });
}

// ================= PROGRAM KERJA =================
async function muatDaftarProgramAdmin(page) {
  const el = document.getElementById("daftar-program-admin");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("daftar-program-admin");
  aturHalamanTabel("daftar-program-admin", page);

  setAdminLoadingState(el, `<div class="overflow-x-auto" tabindex="0" role="region" aria-label="Tabel program kerja"><table class="w-full text-left text-sm"><tbody>${skeletonBarisTabel(4, 3)}</tbody></table></div>`, "Sedang memuat data");
  const { data, error } = await supabaseClient.from("program_kerja").select("*").order("divisi");
  if (error) { el.innerHTML = `<p class="py-4 text-center text-error text-xs">Gagal memuat data program kerja.</p>`; return; }

  const total = data ? data.length : 0;
  if (!total) { 
    el.innerHTML = emptyState("Belum ada program kerja", "Tambahkan program kerja baru melalui formulir di atas.", { icon: "assignment_turned_in" }); 
    renderBarisPaginasi("daftar-program-admin", 0, 1, () => {});
    return; 
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = `
    <div class="overflow-x-auto" tabindex="0" role="region" aria-label="Tabel program kerja">
      <table class="w-full text-left border-collapse text-sm">
        <thead>
          <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-bold text-secondary uppercase tracking-wider">
            <th scope="col" class="py-3 px-4">Nama Program</th>
            <th scope="col" class="py-3 px-4">Divisi</th>
            <th scope="col" class="py-3 px-4">Status</th>
            <th scope="col" class="py-3 px-4 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-surface-container text-on-surface">
          ${paged.map(p => `
            <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
              <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(p.nama_program)}</td>
              <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(p.divisi)}</td>
              <td class="py-3.5 px-4">${badgeStatusProgram(p.status)}</td>
              <td class="py-3.5 px-4 text-right">
                <div class="inline-flex items-center gap-1.5 justify-end">
                  <button type="button" onclick="editProgram('${idJsAman(p.id)}')" title="Edit Program Kerja" aria-label="Edit Program Kerja" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
                    <span class="material-symbols-outlined text-[18px]">edit</span>
                  </button>
                  <button type="button" onclick="unduhSatuProgram('${idJsAman(p.id)}')" title="Unduh Dokumen Word" aria-label="Unduh Dokumen Word" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
                    <span class="material-symbols-outlined text-[18px]">download</span>
                  </button>
                  <button type="button" onclick="hapusProgram('${idJsAman(p.id)}')" title="Hapus Program Kerja" aria-label="Hapus Program Kerja" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
                    <span class="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  renderBarisPaginasi("daftar-program-admin", total, page, (hal) => muatDaftarProgramAdmin(hal));
}

function resetFormProgram() {
  const form = document.getElementById("form-program");
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  document.getElementById("judul-form-program").textContent = "Tambah Program Kerja";
  document.getElementById("batal-program")?.classList.add("hidden");
}

function pasangFormProgram(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  document.getElementById("batal-program")?.addEventListener("click", () => {
    resetFormProgram();
    tampilkanToast("Pengubahan program kerja dibatalkan.", "sukses");
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = form.dataset.editId;
    const payload = {
      nama_program: form.nama_program.value.trim(),
      divisi: form.divisi.value.trim(),
      status: form.status.value,
      deskripsi: form.deskripsi.value.trim() || null,
    };
    const query = id
      ? supabaseClient.from("program_kerja").update(payload).eq("id", id)
      : supabaseClient.from("program_kerja").insert(payload);

    const { error } = await query;
    if (error) { tampilkanToast("Gagal menyimpan program kerja.", "gagal"); console.error(error); return; }

    tampilkanToast(id ? "Perubahan berhasil disimpan." : "Program kerja berhasil ditambahkan.", "sukses");
    resetFormProgram();
    muatDaftarProgramAdmin();
  });
}

async function editProgram(id) {
  const { data } = await supabaseClient.from("program_kerja").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById("form-program");
  form.nama_program.value = data.nama_program;
  form.divisi.value = data.divisi;
  form.status.value = data.status;
  form.deskripsi.value = data.deskripsi || "";
  form.dataset.editId = id;
  document.getElementById("judul-form-program").textContent = "Edit Program Kerja";
  document.getElementById("batal-program")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusProgram(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus Program Kerja?",
    pesan: "Apakah Anda yakin ingin menghapus data program kerja ini dari daftar organisasi?",
    teksKonfirmasi: "Ya, Hapus Program",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { error: errHapus } = await supabaseClient.from("program_kerja").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      muatDaftarProgramAdmin();
      tampilkanToast("Program kerja berhasil dihapus.", "sukses");
    }
  });
}

// ================= PENGATURAN WEBSITE =================
let _snapshotPengaturan = null;

function ambilSnapshotFormPengaturan(form) {
  const snap = {};
  if (!form) return snap;
  Array.from(form.elements).forEach(el => {
    if (el.name && !el.disabled) snap[el.name] = el.value;
  });
  return snap;
}

function perbaruiTombolBatalPengaturan() {
  const form = document.getElementById("form-pengaturan");
  const tombol = document.getElementById("batal-pengaturan");
  if (!form || !tombol || !_snapshotPengaturan) return;
  const berubah = Object.keys(_snapshotPengaturan).some(k => form[k] && form[k].value !== _snapshotPengaturan[k]);
  tombol.classList.toggle("hidden", !berubah);
}

async function muatFormPengaturan() {
  const form = document.getElementById("form-pengaturan");
  if (!form) return;
  const { data, error } = await supabaseClient.from("pengaturan").select("*").eq("id", 1).single();
  if (error || !data) return;
  form.nama_organisasi.value = data.nama_organisasi || "";
  form.tagline.value = data.tagline || "";
  form.tagline_hero.value = data.tagline_hero || "";
  form.tahun_berdiri.value = data.tahun_berdiri || "";
  form.tentang.value = data.tentang || "";
  form.sejarah.value = data.sejarah || "";
  form.tujuan.value = data.tujuan || "";
  form.teks_berjalan.value = data.teks_berjalan || "";
  form.visi.value = data.visi || "";
  form.misi.value = data.misi || "";
  form.alamat.value = data.alamat || "";
  form.email.value = data.email || "";
  form.telepon.value = data.telepon || "";
  form.instagram.value = data.instagram || "";
  form.youtube.value = data.youtube || "";

  // Kolom label beranda baru ada setelah SQL tahap 15; sebelum itu kolomnya dinonaktifkan.
  const kolomBaruAda = "akreditasi_label" in data;
  form.dataset.kolomBaru = kolomBaruAda ? "1" : "";
  ["akreditasi_label", "akreditasi_periode", "periode_kepengurusan"].forEach((nama) => {
    const input = form[nama];
    if (!input) return;
    input.value = data[nama] || "";
    input.disabled = !kolomBaruAda;
    if (!kolomBaruAda) input.placeholder = "Aktif setelah SQL tahap 15 dijalankan";
  });

  // Layanan Inklusi (halaman Kegiatan): kolom baru dari SQL tahap 18.
  const kolomLayananAda = "layanan_judul" in data;
  form.dataset.kolomLayanan = kolomLayananAda ? "1" : "";
  ["layanan_judul", "layanan_deskripsi", "layanan_fasilitas", "layanan_kontak_label", "layanan_whatsapp"].forEach((nama) => {
    const input = form[nama];
    if (!input) return;
    input.value = data[nama] || "";
    input.disabled = !kolomLayananAda;
    if (!kolomLayananAda) input.placeholder = "Aktif setelah SQL tahap 18 dijalankan";
  });

  // TikTok dan Jam Layanan Piket: kolom baru dari SQL tahap 16.
  const kolomKontakAda = "jam_layanan" in data;
  form.dataset.kolomKontak = kolomKontakAda ? "1" : "";
  ["tiktok", "jam_layanan"].forEach((nama) => {
    const input = form[nama];
    if (!input) return;
    input.value = data[nama] || "";
    input.disabled = !kolomKontakAda;
    if (!kolomKontakAda) input.placeholder = "Aktif setelah SQL tahap 16 dijalankan";
  });

  _snapshotPengaturan = ambilSnapshotFormPengaturan(form);
  perbaruiTombolBatalPengaturan();
}

function pasangFormPengaturan(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener("input", perbaruiTombolBatalPengaturan);
  form.addEventListener("change", perbaruiTombolBatalPengaturan);
  document.getElementById("batal-pengaturan")?.addEventListener("click", () => {
    if (!_snapshotPengaturan) return;
    Object.keys(_snapshotPengaturan).forEach(k => {
      if (form[k] && !form[k].disabled) form[k].value = _snapshotPengaturan[k];
    });
    const pesanEl = document.getElementById("pesan-pengaturan");
    if (pesanEl) { pesanEl.className = ""; pesanEl.textContent = ""; }
    perbaruiTombolBatalPengaturan();
    tampilkanToast("Perubahan pengaturan dibatalkan dan dikembalikan ke data tersimpan.", "sukses");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesanEl = document.getElementById("pesan-pengaturan");
    const payload = {
      nama_organisasi: form.nama_organisasi.value.trim(),
      tagline: form.tagline.value.trim(),
      tagline_hero: form.tagline_hero.value.trim(),
      tahun_berdiri: form.tahun_berdiri.value.trim(),
      tentang: form.tentang.value.trim(),
      sejarah: form.sejarah.value.trim(),
      tujuan: form.tujuan.value.trim(),
      teks_berjalan: form.teks_berjalan.value.trim(),
      visi: form.visi.value.trim(),
      misi: form.misi.value.trim(),
      alamat: form.alamat.value.trim(),
      email: form.email.value.trim(),
      telepon: form.telepon.value.trim(),
      instagram: form.instagram.value.trim(),
      youtube: form.youtube.value.trim(),
    };
    if (form.dataset.kolomBaru === "1") {
      payload.akreditasi_label = form.akreditasi_label.value.trim();
      payload.akreditasi_periode = form.akreditasi_periode.value.trim();
      payload.periode_kepengurusan = form.periode_kepengurusan.value.trim();
    }
    if (form.dataset.kolomKontak === "1") {
      payload.tiktok = form.tiktok.value.trim();
      payload.jam_layanan = form.jam_layanan.value.trim();
    }
    if (form.dataset.kolomLayanan === "1") {
      ["layanan_judul", "layanan_deskripsi", "layanan_fasilitas", "layanan_kontak_label", "layanan_whatsapp"].forEach((nama) => {
        payload[nama] = form[nama].value.trim();
      });
    }
    const { error } = await supabaseClient.from("pengaturan").update(payload).eq("id", 1);
    if (error) {
      pesanEl.className = "form-message error";
      pesanEl.textContent = "Gagal menyimpan perubahan pengaturan.";
      console.error(error);
      return;
    }
    _snapshotPengaturan = ambilSnapshotFormPengaturan(form);
    perbaruiTombolBatalPengaturan();
    pesanEl.className = "form-message success";
    pesanEl.textContent = "Pengaturan website berhasil diperbarui dan disinkronkan.";
    tampilkanToast("Pengaturan berhasil disimpan.", "sukses");
  });
}

// ================= PENGATURAN HALAMAN PENDAFTARAN ANGGOTA =================
let _snapshotPengaturanPendaftaran = null;

function _normalisasiPengaturanPendaftaran(data) {
  if (typeof HimpalubiHelpers !== "undefined" && typeof HimpalubiHelpers.normalisasiPengaturanPendaftaran === "function") {
    return HimpalubiHelpers.normalisasiPengaturanPendaftaran(data);
  }
  const d = data || {};
  const valRaw = d.pendaftaran_dibuka;
  let dibuka = true;
  if (typeof valRaw === "boolean") dibuka = valRaw;
  else if (typeof valRaw === "number") dibuka = valRaw !== 0;
  else if (typeof valRaw === "string" && ["false", "0", "tutup", "ditutup", "closed", "no", "tidak"].includes(valRaw.trim().toLowerCase())) dibuka = false;
  const maksRaw = Number.parseInt(String(d.pendaftaran_foto_maks_mb ?? "2"), 10);
  const fotoMaksMb = Number.isFinite(maksRaw) ? Math.min(5, Math.max(1, maksRaw)) : 2;
  return {
    dibuka,
    judul: String(d.pendaftaran_judul || "").trim() || "Pendaftaran Anggota Baru HIMPALUBI",
    deskripsi: String(d.pendaftaran_deskripsi || "").trim() || "Isi formulir pendaftaran di bawah ini untuk bergabung menjadi anggota aktif Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.",
    info: String(d.pendaftaran_info || "").trim(),
    pesanTutup: String(d.pendaftaran_pesan_tutup || "").trim() || "Pendaftaran anggota baru periode ini sedang ditutup sementara. Pantau pengumuman pembukaan berikutnya melalui halaman Berita atau media sosial resmi HIMPALUBI.",
    catatan: String(d.pendaftaran_catatan || "").trim() || "Pastikan seluruh data yang diisi telah sesuai dan dapat dihubungi melalui WhatsApp.",
    tombol: String(d.pendaftaran_tombol || "").trim() || "Kirim Pendaftaran",
    pesanSukses: String(d.pendaftaran_pesan_sukses || "").trim() || "Pendaftaran berhasil dikirim. Tim pengurus akan menghubungi kamu.",
    fotoWajib: d.pendaftaran_foto_wajib !== false,
    fotoMaksMb,
    fotoKetentuan: String(d.pendaftaran_foto_ketentuan || "").trim(),
    oprecAktif: d.oprec_aktif === true,
  };
}

function bukaPengaturanPendaftaran() {
  tampilkanBagianAdmin("kelola-pendaftaran");
  const seksi = document.getElementById("kelola-pendaftaran");
  const tabBtn = seksi?.querySelector('.tab-btn[data-tab-target="tab-pengaturan-pendaftaran"]');
  if (tabBtn) tabBtn.click();
}

function perbaruiTombolBatalPengaturanPendaftaran() {
  const form = document.getElementById("form-pengaturan-pendaftaran");
  const tombol = document.getElementById("batal-pengaturan-pendaftaran");
  if (!form || !tombol || !_snapshotPengaturanPendaftaran) return;
  const berubah = Object.keys(_snapshotPengaturanPendaftaran).some(k => form[k] && form[k].value !== _snapshotPengaturanPendaftaran[k]);
  tombol.classList.toggle("hidden", !berubah);
}

async function muatFormPengaturanPendaftaran() {
  const form = document.getElementById("form-pengaturan-pendaftaran");
  if (!form) return;
  const { data, error } = await supabaseClient.from("pengaturan").select("*").eq("id", 1).maybeSingle();
  const bannerSql = document.getElementById("pendaftaran-info-sql");
  const bannerSqlT28 = document.getElementById("pendaftaran-info-sql-t28");
  if (!error && data) {
    const kolomAda = "pendaftaran_dibuka" in data;
    const kolomT28Ada = "pendaftaran_foto_wajib" in data;
    if (bannerSql) bannerSql.classList.toggle("hidden", kolomAda);
    if (bannerSqlT28) bannerSqlT28.classList.toggle("hidden", kolomT28Ada);
  }
  const cfg = _normalisasiPengaturanPendaftaran(data || {});
  if (form.pendaftaran_dibuka) form.pendaftaran_dibuka.value = cfg.dibuka ? "true" : "false";
  if (form.pendaftaran_judul) form.pendaftaran_judul.value = cfg.judul;
  if (form.pendaftaran_deskripsi) form.pendaftaran_deskripsi.value = cfg.deskripsi;
  if (form.pendaftaran_info) form.pendaftaran_info.value = cfg.info;
  if (form.pendaftaran_pesan_tutup) form.pendaftaran_pesan_tutup.value = cfg.pesanTutup;
  if (form.pendaftaran_catatan) form.pendaftaran_catatan.value = cfg.catatan;
  if (form.pendaftaran_tombol) form.pendaftaran_tombol.value = cfg.tombol;
  if (form.pendaftaran_pesan_sukses) form.pendaftaran_pesan_sukses.value = cfg.pesanSukses;
  if (form.pendaftaran_foto_wajib) form.pendaftaran_foto_wajib.value = cfg.fotoWajib ? "true" : "false";
  if (form.pendaftaran_foto_maks_mb) {
    const opsi = ["1", "2", "3", "5"];
    const nilaiStr = String(cfg.fotoMaksMb || 2);
    form.pendaftaran_foto_maks_mb.value = opsi.includes(nilaiStr) ? nilaiStr : "2";
  }
  if (form.pendaftaran_foto_ketentuan) form.pendaftaran_foto_ketentuan.value = cfg.fotoKetentuan;

  _snapshotPengaturanPendaftaran = ambilSnapshotFormPengaturan(form);
  perbaruiTombolBatalPengaturanPendaftaran();
}

function pasangFormPengaturanPendaftaran(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener("input", perbaruiTombolBatalPengaturanPendaftaran);
  form.addEventListener("change", perbaruiTombolBatalPengaturanPendaftaran);
  document.getElementById("batal-pengaturan-pendaftaran")?.addEventListener("click", () => {
    if (!_snapshotPengaturanPendaftaran) return;
    Object.keys(_snapshotPengaturanPendaftaran).forEach(k => {
      if (form[k] && !form[k].disabled) form[k].value = _snapshotPengaturanPendaftaran[k];
    });
    const pesanEl = document.getElementById("pesan-pengaturan-pendaftaran");
    if (pesanEl) { pesanEl.className = ""; pesanEl.textContent = ""; }
    perbaruiTombolBatalPengaturanPendaftaran();
    tampilkanToast("Perubahan pengaturan pendaftaran dibatalkan.", "sukses");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesanEl = document.getElementById("pesan-pengaturan-pendaftaran");
    const tombol = form.querySelector("button[type=submit]");
    const labelAsli = tombol ? tombol.textContent : "Simpan Pengaturan Pendaftaran";
    if (tombol) { tombol.disabled = true; tombol.textContent = "Menyimpan..."; }

    const maksRaw = Number.parseInt(form.pendaftaran_foto_maks_mb ? form.pendaftaran_foto_maks_mb.value : "2", 10);
    const fotoMaksMb = Number.isFinite(maksRaw) ? Math.min(5, Math.max(1, maksRaw)) : 2;
    const payload = {
      pendaftaran_dibuka: form.pendaftaran_dibuka.value === "true",
      pendaftaran_judul: form.pendaftaran_judul.value.trim(),
      pendaftaran_deskripsi: form.pendaftaran_deskripsi.value.trim(),
      pendaftaran_info: form.pendaftaran_info.value.trim(),
      pendaftaran_pesan_tutup: form.pendaftaran_pesan_tutup.value.trim(),
      pendaftaran_catatan: form.pendaftaran_catatan.value.trim(),
      pendaftaran_tombol: form.pendaftaran_tombol.value.trim(),
      pendaftaran_pesan_sukses: form.pendaftaran_pesan_sukses.value.trim(),
      pendaftaran_foto_wajib: form.pendaftaran_foto_wajib ? form.pendaftaran_foto_wajib.value === "true" : true,
      pendaftaran_foto_maks_mb: fotoMaksMb,
      pendaftaran_foto_ketentuan: form.pendaftaran_foto_ketentuan ? form.pendaftaran_foto_ketentuan.value.trim() : "",
    };

    const { error } = await supabaseClient.from("pengaturan").update(payload).eq("id", 1);
    if (tombol) { tombol.disabled = false; tombol.textContent = labelAsli; }

    if (error) {
      const msg = error.message || "";
      const kolomT28BelumAda = (error.code === "PGRST204" || error.code === "42703") && /pendaftaran_foto_/.test(msg);
      const kolomBelumAda = error.code === "PGRST204" || error.code === "42703" || /pendaftaran_/.test(msg);
      const teksError = kolomT28BelumAda
        ? "Kolom ketentuan pas foto belum tersedia di database. Jalankan SQL tahap 28 di Supabase terlebih dahulu."
        : (kolomBelumAda
          ? "Kolom pengaturan pendaftaran belum tersedia di database. Jalankan SQL tahap 26 di Supabase terlebih dahulu."
          : "Gagal menyimpan pengaturan halaman pendaftaran.");
      if (pesanEl) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = teksError;
      }
      tampilkanToast(teksError, "gagal");
      console.error(error);
      return;
    }

    const bannerSql = document.getElementById("pendaftaran-info-sql");
    if (bannerSql) bannerSql.classList.add("hidden");
    const bannerSqlT28 = document.getElementById("pendaftaran-info-sql-t28");
    if (bannerSqlT28) bannerSqlT28.classList.add("hidden");
    _snapshotPengaturanPendaftaran = ambilSnapshotFormPengaturan(form);
    perbaruiTombolBatalPengaturanPendaftaran();
    if (pesanEl) {
      pesanEl.className = "form-message success";
      pesanEl.textContent = "Pengaturan halaman pendaftaran berhasil disimpan dan langsung aktif di website.";
    }
    tampilkanToast("Pengaturan halaman pendaftaran berhasil disimpan.", "sukses");
  });
}

// ================= OPREC PENGURUS (WADAH & SAKELAR AKTIVASI) =================
function perbaruiBadgeStatusOprec(aktif) {
  const badge = document.getElementById("badge-status-oprec");
  if (!badge) return;
  const on = aktif === true;
  badge.textContent = on ? "Aktif" : "Nonaktif";
  badge.className = on
    ? "inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700"
    : "inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-surface-container text-secondary";
}

async function muatFormPengaturanOprec() {
  const form = document.getElementById("form-pengaturan-oprec");
  if (!form) return;
  const { data, error } = await supabaseClient.from("pengaturan").select("*").eq("id", 1).maybeSingle();
  const bannerSql = document.getElementById("oprec-info-sql");
  if (!error && data && bannerSql) {
    bannerSql.classList.toggle("hidden", "oprec_aktif" in data);
  }
  const cfg = _normalisasiPengaturanPendaftaran(data || {});
  if (form.oprec_aktif) form.oprec_aktif.value = cfg.oprecAktif ? "true" : "false";
  perbaruiBadgeStatusOprec(cfg.oprecAktif);
}

function pasangFormPengaturanOprec(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesanEl = document.getElementById("pesan-oprec-pengurus");
    const tombol = form.querySelector("button[type=submit]");
    const labelAsli = tombol ? tombol.textContent : "Simpan Status Oprec";
    if (tombol) { tombol.disabled = true; tombol.textContent = "Menyimpan..."; }

    const aktif = form.oprec_aktif && form.oprec_aktif.value === "true";
    const { error } = await supabaseClient.from("pengaturan").update({ oprec_aktif: aktif }).eq("id", 1);
    if (tombol) { tombol.disabled = false; tombol.textContent = labelAsli; }

    if (error) {
      const kolomBelumAda = error.code === "PGRST204" || error.code === "42703" || /oprec_aktif/.test(error.message || "");
      const teksError = kolomBelumAda
        ? "Kolom oprec_aktif belum tersedia di database. Jalankan SQL tahap 28 di Supabase terlebih dahulu."
        : "Gagal menyimpan status Oprec Pengurus.";
      if (pesanEl) {
        pesanEl.className = "form-message error";
        pesanEl.textContent = teksError;
      }
      tampilkanToast(teksError, "gagal");
      console.error(error);
      return;
    }

    const bannerSql = document.getElementById("oprec-info-sql");
    if (bannerSql) bannerSql.classList.add("hidden");
    perbaruiBadgeStatusOprec(aktif);
    if (pesanEl) {
      pesanEl.className = "form-message success";
      pesanEl.textContent = aktif
        ? "Fitur Oprec Pengurus diaktifkan. Menu dan halaman wadah Oprec sekarang tampil di website."
        : "Fitur Oprec Pengurus dinonaktifkan dan disembunyikan dari website.";
    }
    tampilkanToast(aktif ? "Oprec Pengurus diaktifkan." : "Oprec Pengurus dinonaktifkan.", "sukses");
  });
}

// ================= FAQ =================
async function muatTabelFaq(page) {
  const el = document.getElementById("tabel-faq");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-faq");
  aturHalamanTabel("tabel-faq", page);

  setAdminLoadingState(el, skeletonBarisTabel(4, 2), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("faq").select("*").order("urutan", { ascending: true, nullsFirst: false });
  if (error) { el.innerHTML = `<tr><td colspan="4" class="py-4 px-4 text-center text-error text-xs">Gagal memuat FAQ.</td></tr>`; return; }

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="4">${emptyState("Belum ada FAQ", "Tambahkan pertanyaan baru melalui formulir di atas.", { icon: "contact_support" })}</td></tr>`;
    renderBarisPaginasi("tabel-faq", 0, 1, () => {});
    return;
  }

  // Kolom "halaman" baru ada setelah SQL tahap 18; sebelum itu pilihan halaman dinonaktifkan.
  aturPilihanHalamanFaq(data.length > 0 && "halaman" in data[0]);
  const labelHalaman = { tentang: "Tentang", kegiatan: "Kegiatan", semua: "Tentang + Kegiatan" };

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(f => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(f.pertanyaan)}</td>
      <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(labelHalaman[f.halaman] || "Tentang")}</td>
      <td class="py-3.5 px-4 text-secondary text-xs">${f.urutan ?? "-"}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="editFaq('${idJsAman(f.id)}')" title="Edit FAQ" aria-label="Edit FAQ" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">edit</span>
          </button>
          <button type="button" onclick="hapusFaq('${idJsAman(f.id)}')" title="Hapus FAQ" aria-label="Hapus FAQ" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">delete</span>
          </button>
        </div>
      </td>
    </tr>
  `).join("");

  renderBarisPaginasi("tabel-faq", total, page, (hal) => muatTabelFaq(hal));
}

// Pilihan halaman FAQ hanya aktif bila kolom faq.halaman sudah ada di database.
let _kolomHalamanFaqAda = null;
function aturPilihanHalamanFaq(ada) {
  _kolomHalamanFaqAda = ada;
  const sel = document.getElementById("halaman-faq");
  const catatan = document.getElementById("catatan-halaman-faq");
  if (!sel) return;
  sel.disabled = !ada;
  if (catatan) catatan.textContent = ada
    ? "Menentukan di halaman mana pertanyaan ini muncul."
    : "Aktif setelah SQL tahap 18 dijalankan. Sebelum itu semua FAQ tampil di halaman Tentang.";
}

function resetFormFaq() {
  const form = document.getElementById("form-faq");
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  document.getElementById("judul-form-faq").textContent = "Tambah Pertanyaan Baru";
  document.getElementById("batal-faq")?.classList.add("hidden");
}

function pasangFormFaq(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  document.getElementById("batal-faq")?.addEventListener("click", () => {
    resetFormFaq();
    tampilkanToast("Pengubahan FAQ dibatalkan.", "sukses");
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = form.dataset.editId;
    const payload = {
      pertanyaan: form.pertanyaan.value.trim(),
      jawaban: form.jawaban.value.trim(),
      urutan: form.urutan.value ? parseInt(form.urutan.value, 10) : null,
    };
    if (_kolomHalamanFaqAda && form.halaman) payload.halaman = form.halaman.value;
    const query = id
      ? supabaseClient.from("faq").update(payload).eq("id", id)
      : supabaseClient.from("faq").insert(payload);
    const { error } = await query;
    if (error) { tampilkanToast("Gagal menyimpan FAQ.", "gagal"); console.error(error); return; }
    tampilkanToast(id ? "Perubahan FAQ disimpan." : "FAQ baru berhasil ditambahkan.", "sukses");
    resetFormFaq();
    muatTabelFaq();
  });
}

async function editFaq(id) {
  const { data } = await supabaseClient.from("faq").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById("form-faq");
  form.pertanyaan.value = data.pertanyaan;
  form.jawaban.value = data.jawaban;
  form.urutan.value = data.urutan ?? "";
  if (form.halaman) form.halaman.value = data.halaman || "tentang";
  form.dataset.editId = id;
  document.getElementById("judul-form-faq").textContent = "Edit Pertanyaan FAQ";
  document.getElementById("batal-faq")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusFaq(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus Tanya Jawab (FAQ)?",
    pesan: "Apakah Anda yakin ingin menghapus butir pertanyaan FAQ ini?",
    teksKonfirmasi: "Ya, Hapus FAQ",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { error: errHapus } = await supabaseClient.from("faq").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      muatTabelFaq();
      tampilkanToast("FAQ berhasil dihapus.", "sukses");
    }
  });
}

// ================= TESTIMONI =================
async function muatTabelTestimoni(page) {
  const el = document.getElementById("tabel-testimoni");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-testimoni");
  aturHalamanTabel("tabel-testimoni", page);

  setAdminLoadingState(el, skeletonBarisTabel(4, 2), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("testimoni").select("*").order("urutan", { ascending: true, nullsFirst: false });
  if (error) { el.innerHTML = `<tr><td colspan="4" class="py-4 px-4 text-center text-error text-xs">Gagal memuat testimoni.</td></tr>`; return; }

  const total = data ? data.length : 0;
  if (!total) {
    el.innerHTML = `<tr><td colspan="4">${emptyState("Belum ada testimoni", "Tambahkan testimoni baru melalui formulir di atas.", { icon: "reviews" })}</td></tr>`;
    renderBarisPaginasi("tabel-testimoni", 0, 1, () => {});
    return;
  }

  const offset = (page - 1) * BATAS_PER_HALAMAN;
  const paged = data.slice(offset, offset + BATAS_PER_HALAMAN);

  el.innerHTML = paged.map(t => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(t.nama)}</td>
      <td class="py-3.5 px-4 text-secondary text-xs">${escapeHtml(t.jabatan || "-")}</td>
      <td class="py-3.5 px-4 text-secondary text-xs">${t.urutan ?? "-"}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="editTestimoni('${idJsAman(t.id)}')" title="Edit Testimoni" aria-label="Edit Testimoni" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 focus:ring-2 focus:ring-primary/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">edit</span>
          </button>
          <button type="button" onclick="hapusTestimoni('${idJsAman(t.id)}')" title="Hapus Testimoni" aria-label="Hapus Testimoni" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 focus:ring-2 focus:ring-error/20 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">delete</span>
          </button>
        </div>
      </td>
    </tr>
  `).join("");

  renderBarisPaginasi("tabel-testimoni", total, page, (hal) => muatTabelTestimoni(hal));
}

function resetFormTestimoni() {
  const form = document.getElementById("form-testimoni");
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  delete form.dataset.fotoLama;
  const pv = document.getElementById("preview-foto_url-testimoni");
  if (pv) pv.innerHTML = "";
  document.getElementById("judul-form-testimoni").textContent = "Tambah Testimoni Baru";
  const tombolSimpan = form.querySelector("button[type=submit]");
  if (tombolSimpan) {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan Testimoni";
  }
  document.getElementById("batal-testimoni")?.classList.add("hidden");
}

function pasangFormTestimoni(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  pasangPratinjauFoto("foto_url-testimoni", "preview-foto_url-testimoni");
  document.getElementById("batal-testimoni")?.addEventListener("click", () => {
    resetFormTestimoni();
    tampilkanToast("Pengubahan testimoni dibatalkan.", "sukses");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = form.dataset.editId;
    const tombolSimpan = form.querySelector("button[type=submit]");
    tombolSimpan.disabled = true;
    tombolSimpan.innerHTML = `
      <span class="inline-block animate-spin material-symbols-outlined text-[16px]">progress_activity</span>
      <span>Menyimpan...</span>
    `;

    let fotoUrl;
    try {
      fotoUrl = await unggahFotoJikaAda("foto_url-testimoni", form.dataset.fotoLama || null, 500);
    } catch (err) {
      tampilkanToast(err.message, "gagal");
      tombolSimpan.disabled = false;
      tombolSimpan.textContent = "Simpan Testimoni";
      return;
    }

    const payload = {
      nama: form.nama.value.trim(),
      jabatan: form.jabatan.value.trim(),
      isi: form.isi.value.trim(),
      foto_url: fotoUrl,
      urutan: form.urutan.value ? parseInt(form.urutan.value, 10) : null,
    };
    const query = id
      ? supabaseClient.from("testimoni").update(payload).eq("id", id)
      : supabaseClient.from("testimoni").insert(payload);
    const { error } = await query;
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan Testimoni";
    if (error) { tampilkanToast("Gagal menyimpan testimoni.", "gagal"); console.error(error); return; }
    const fotoLama = form.dataset.fotoLama;
    if (fotoLama && fotoLama !== fotoUrl) hapusFotoDariStorage(fotoLama);
    tampilkanToast(id ? "Perubahan disimpan." : "Testimoni baru berhasil ditambahkan.", "sukses");
    resetFormTestimoni();
    muatTabelTestimoni();
  });
}

async function editTestimoni(id) {
  const { data } = await supabaseClient.from("testimoni").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById("form-testimoni");
  form.nama.value = data.nama;
  form.jabatan.value = data.jabatan || "";
  form.isi.value = data.isi;
  const fileInput = document.getElementById("foto_url-testimoni");
  if (fileInput) fileInput.value = "";
  form.dataset.fotoLama = data.foto_url || "";
  tampilkanFotoLama("preview-foto_url-testimoni", data.foto_url);
  form.urutan.value = data.urutan ?? "";
  form.dataset.editId = id;
  document.getElementById("judul-form-testimoni").textContent = "Edit Testimoni";
  document.getElementById("batal-testimoni")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusTestimoni(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus Testimoni?",
    pesan: "Apakah Anda yakin ingin menghapus kutipan testimoni ini dari beranda website?",
    teksKonfirmasi: "Ya, Hapus Testimoni",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { data } = await supabaseClient.from("testimoni").select("foto_url").eq("id", id).single();
      const { error: errHapus } = await supabaseClient.from("testimoni").delete().eq("id", id);
      if (errHapus) { tampilkanToast("Gagal menghapus data: " + errHapus.message, "gagal"); console.error(errHapus); return; }
      if (data?.foto_url) hapusFotoDariStorage(data.foto_url);
      muatTabelTestimoni();
      tampilkanToast("Testimoni berhasil dihapus.", "sukses");
    }
  });
}

// ================= UTIL BERSAMA =================
function setTeks(id, teks) {
  const el = document.getElementById(id);
  if (el) el.textContent = teks;
}

function badgeStatus(status) {
  const s = (status || "").toLowerCase();
  if (s === "diterima") {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="material-symbols-outlined text-[14px]">check_circle</span>Diterima</span>`;
  }
  if (s === "ditolak") {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"><span class="material-symbols-outlined text-[14px]">cancel</span>Ditolak</span>`;
  }
  return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"><span class="material-symbols-outlined text-[14px]">schedule</span>Menunggu</span>`;
}

function badgeStatusAnggota(status) {
  const s = (status || "").toLowerCase();
  if (s === "aktif") {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="material-symbols-outlined text-[14px]">check</span>Aktif</span>`;
  }
  return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container-high text-secondary border border-surface-container"><span class="material-symbols-outlined text-[14px]">remove_circle_outline</span>Nonaktif</span>`;
}


// ================= TABEL RESPONSIF: beri data-label dari judul kolom ==========// Dipakai CSS di layar kecil agar tiap baris tampil sebagai kartu (Status dan Aksi tidak tersembunyi).
function labelTabelResponsif() {
  const main = document.querySelector("main");
  if (!main) return;
  const terapkan = () => {
    main.querySelectorAll("table").forEach((tabel) => {
      const judul = Array.from(tabel.querySelectorAll("thead th")).map((th) => th.textContent.trim());
      tabel.querySelectorAll("tbody tr").forEach((tr) => {
        Array.from(tr.children).forEach((td, i) => {
          if (td.colSpan > 1 || !judul[i]) return;
          if (td.getAttribute("data-label") !== judul[i]) td.setAttribute("data-label", judul[i]);
        });
      });
    });
  };
  let jadwal = 0;
  new MutationObserver(() => {
    cancelAnimationFrame(jadwal);
    jadwal = requestAnimationFrame(terapkan);
  }).observe(main, { childList: true, subtree: true });
  terapkan();
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", labelTabelResponsif);
  else labelTabelResponsif();
}
// Tombol aksi admin/undangan memakai atribut data-* (bukan onclick berisi email) agar aman dari karakter khusus.
document.addEventListener("click", (e) => {
  const tombol = e.target.closest("[data-aksi-undang],[data-aksi-admin]");
  if (!tombol) return;
  const email = tombol.dataset.email || "";
  if (tombol.dataset.aksiUndang === "batalkan") batalkanUndangan(email);
  else if (tombol.dataset.aksiAdmin === "reset") bukaModalResetSandi(tombol.dataset.id, email);
  else if (tombol.dataset.aksiAdmin === "cabut") cabutAksesAdmin(tombol.dataset.id, email);
  else if (tombol.dataset.aksiAdmin === "ubah-peran") ubahPeranAdmin(tombol.dataset.id, email, tombol.dataset.peranBaru);
});

// ================= MITRA & LOKASI (lokasi kampus, UKM, tautan situs kampus) =================
const JENIS_MITRA = {
  lokasi: {
    label: "Lokasi kampus",
    nama: "Contoh: Kampus 1 (Pusat)",
    keteranganLabel: "Alamat lengkap (dipakai untuk peta)",
    keteranganHint: "Tulis selengkap mungkin agar titik di peta tepat. Contoh: Jl. Jawa No. 10, Sumbersari, Jember.",
    urlLabel: "Tautan Google Maps (opsional)",
    urlPlaceholder: "https://maps.app.goo.gl/...",
    urlHint: "Boleh dikosongkan. Kalau diisi, tombol \"Buka rute\" memakai tautan ini (salin dari tombol Bagikan di Google Maps).",
    logo: false, keterangan: true,
  },
  ukm: {
    label: "UKM & UKK",
    nama: "Contoh: UKM Seni Tari atau UKK",
    urlLabel: "Instagram UKM/UKK",
    urlPlaceholder: "@namaakun",
    keteranganLabel: "Penjelasan singkat (tampil di samping logo)",
    keteranganHint: "Satu atau dua kalimat tentang UKM ini, maksimal 300 karakter. Contoh: Wadah mahasiswa untuk berlatih dan tampil dalam seni tari tradisional.",
    urlHint: "Tempel tautan profil Instagram publik atau tulis @namaakun. Profilnya akan tampil otomatis saat pengunjung membuka detail UKM.",
    logo: true, keterangan: true,
  },
  hmps: {
    label: "HMPS & HMP",
    nama: "Contoh: HMPS atau HMP Pendidikan Luar Biasa",
    urlLabel: "Instagram HMPS/HMP (opsional)",
    urlPlaceholder: "@namaakun",
    keteranganLabel: "Penjelasan singkat",
    keteranganHint: "Satu atau dua kalimat tentang HMPS ini, maksimal 300 karakter.",
    urlHint: "Tempel tautan profil Instagram atau tulis @namaakun.",
    logo: true, keterangan: true,
  },
  tautan: {
    label: "Tautan kampus",
    nama: "Contoh: SIAKAD UNIPAR",
    keteranganLabel: "Penjelasan singkat (opsional)",
    keteranganHint: "Catatan untuk pengurus saja. Footer menampilkan nama tautannya. Contoh: Sistem informasi akademik mahasiswa.",
    urlLabel: "Alamat situs",
    urlPlaceholder: "https://...",
    urlHint: "Tempel alamat lengkap situsnya.",
    logo: false, keterangan: true,
  },
};

function normalisasiUrlMitra(jenis, nilai) {
  let v = String(nilai || "").trim();
  if (!v) return null;
  if (["ukm", "hmps"].includes(jenis) && !/^https?:\/\//i.test(v)) {
    const akun = v.replace(/^@/, "").replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "");
    if (!/^[A-Za-z0-9._]{1,30}$/.test(akun)) return undefined;
    return `https://www.instagram.com/${akun}/`;
  }
  if (!/^https?:\/\//i.test(v)) v = "https://" + v;
  try { new URL(v); } catch { return undefined; }
  return v;
}

function aturBentukFormMitra() {
  const jenis = document.getElementById("jenis-mitra")?.value || "lokasi";
  const c = JENIS_MITRA[jenis];
  const set = (id, teks) => { const el = document.getElementById(id); if (el) el.textContent = teks || ""; };
  document.getElementById("nama-mitra").placeholder = c.nama;
  document.getElementById("baris-keterangan-mitra").hidden = !c.keterangan;
  document.getElementById("baris-logo-mitra").hidden = !c.logo;
  set("label-keterangan-mitra", c.keteranganLabel);
  set("hint-keterangan-mitra", c.keteranganHint);
  set("label-url-mitra", c.urlLabel);
  set("hint-url-mitra", c.urlHint);
  document.getElementById("url-mitra").placeholder = c.urlPlaceholder;
}

function resetFormMitra() {
  const form = document.getElementById("form-mitra");
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  delete form.dataset.logoLama;
  const pv = document.getElementById("preview-logo-mitra");
  if (pv) pv.innerHTML = "";
  document.getElementById("judul-form-mitra").textContent = "Tambah data baru";
  document.getElementById("batal-mitra")?.classList.add("hidden");
  aturBentukFormMitra();
}

async function muatTabelMitra(page) {
  const el = document.getElementById("tabel-mitra");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-mitra");
  aturHalamanTabel("tabel-mitra", page);

  setAdminLoadingState(el, skeletonBarisTabel(4, 6), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("mitra_tautan").select("*")
    .order("jenis", { ascending: true }).order("urutan", { ascending: true, nullsFirst: false });
  const infoSql = document.getElementById("mitra-info-sql");
  if (error) {
    const belumAda = error.code === "42P01" || /mitra_tautan/i.test(error.message || "");
    infoSql?.classList.toggle("hidden", !belumAda);
    document.querySelectorAll("#form-mitra input, #form-mitra select, #form-mitra button").forEach(x => { x.disabled = belumAda; });
    el.innerHTML = `<tr><td colspan="6" class="py-4 px-4 text-center text-secondary text-xs">${belumAda ? "Tabel belum tersedia. Hubungi pengelola teknis." : "Gagal memuat data."}</td></tr>`;
    return;
  }
  infoSql?.classList.add("hidden");

  const filter = document.getElementById("filter-jenis-mitra")?.value || "";
  const semua = (data || []).filter(r => !filter || r.jenis === filter);
  const total = semua.length;
  if (!total) {
    el.innerHTML = `<tr><td colspan="6">${emptyState("Belum ada data", "Tambahkan data HMPS, UKM, lokasi, atau tautan kampus lewat formulir di atas.", { icon: "handshake" })}</td></tr>`;
    renderBarisPaginasi("tabel-mitra", 0, 1, () => {});
    return;
  }
  const offset = (page - 1) * BATAS_PER_HALAMAN;
  el.innerHTML = semua.slice(offset, offset + BATAS_PER_HALAMAN).map(r => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 text-xs text-secondary">${escapeHtml(JENIS_MITRA[r.jenis]?.label || r.jenis)}</td>
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(r.nama)}</td>
      <td class="py-3.5 px-4 text-xs text-secondary max-w-[16rem] truncate">${(() => { const aman = urlTautanAman(r.url); return aman ? `<a class="underline" href="${escapeHtml(aman)}" target="_blank" rel="noopener noreferrer">${escapeHtml(aman.replace(/^https?:\/\/(www\.)?/, ""))}</a>` : "-"; })()}</td>
      <td class="py-3.5 px-4 text-xs text-secondary">${r.urutan ?? "-"}</td>
      <td class="py-3.5 px-4 text-xs">${r.aktif ? '<span class="px-2 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold">Tampil</span>' : '<span class="px-2 py-1 rounded-full bg-surface-container text-secondary font-semibold">Disembunyikan</span>'}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="editMitra('${idJsAman(r.id)}')" title="Ubah" aria-label="Ubah ${escapeHtml(r.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container hover:text-primary transition-all active:scale-95 cursor-pointer"><span class="material-symbols-outlined text-[18px]">edit</span></button>
          <button type="button" onclick="hapusMitra('${idJsAman(r.id)}')" title="Hapus" aria-label="Hapus ${escapeHtml(r.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-all active:scale-95 cursor-pointer"><span class="material-symbols-outlined text-[18px]">delete</span></button>
        </div>
      </td>
    </tr>`).join("");
  renderBarisPaginasi("tabel-mitra", total, page, (hal) => muatTabelMitra(hal));
}

function pasangFormMitra(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  pasangPratinjauFoto("logo-mitra", "preview-logo-mitra");
  aturBentukFormMitra();
  document.getElementById("jenis-mitra").addEventListener("change", aturBentukFormMitra);
  document.getElementById("filter-jenis-mitra")?.addEventListener("change", () => { aturHalamanTabel("tabel-mitra", 1); muatTabelMitra(1); });
  document.getElementById("batal-mitra")?.addEventListener("click", resetFormMitra);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = form.dataset.editId;
    const jenis = form.jenis.value;
    const c = JENIS_MITRA[jenis];
    const url = normalisasiUrlMitra(jenis, form.url.value);
    if (url === undefined) {
      tampilkanToast(["ukm", "hmps"].includes(jenis) ? "Nama akun Instagram tidak valid. Contoh: @hmpsplb" : "Alamat situs tidak valid. Contoh: https://unipar.ac.id", "gagal");
      return;
    }
    if ((jenis === "tautan") && !url) { tampilkanToast("Alamat situs wajib diisi.", "gagal"); return; }
    if (jenis === "lokasi" && !form.keterangan.value.trim() && !url) { tampilkanToast("Isi alamat lengkap atau tautan Google Maps.", "gagal"); return; }

    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true; tombol.textContent = "Menyimpan...";
    let logoUrl = form.dataset.logoLama || null;
    try {
      if (c.logo) logoUrl = await unggahFotoJikaAda("logo-mitra", form.dataset.logoLama || null, 400);
      else logoUrl = null;
    } catch (err) {
      tampilkanToast(err.message, "gagal");
      tombol.disabled = false; tombol.textContent = "Simpan";
      return;
    }
    const payload = {
      jenis,
      nama: form.nama.value.trim(),
      url,
      keterangan: c.keterangan ? (form.keterangan.value.trim() || null) : null,
      logo_url: logoUrl || null,
      urutan: form.urutan.value ? parseInt(form.urutan.value, 10) : null,
      aktif: form.aktif.checked,
    };
    const { error } = id
      ? await supabaseClient.from("mitra_tautan").update(payload).eq("id", id)
      : await supabaseClient.from("mitra_tautan").insert(payload);
    tombol.disabled = false; tombol.textContent = "Simpan";
    if (error) { tampilkanToast("Gagal menyimpan data.", "gagal"); console.error(error); return; }
    const lama = form.dataset.logoLama;
    if (lama && lama !== payload.logo_url) hapusFotoDariStorage(lama);
    tampilkanToast(id ? "Perubahan disimpan." : "Data baru berhasil ditambahkan.", "sukses");
    resetFormMitra();
    muatTabelMitra();
  });
}

async function editMitra(id) {
  const { data } = await supabaseClient.from("mitra_tautan").select("*").eq("id", id).single();
  if (!data) return;
  const form = document.getElementById("form-mitra");
  form.jenis.value = data.jenis;
  aturBentukFormMitra();
  form.nama.value = data.nama;
  form.keterangan.value = data.keterangan || "";
  form.url.value = data.url || "";
  form.urutan.value = data.urutan ?? "";
  form.aktif.checked = !!data.aktif;
  form.dataset.logoLama = data.logo_url || "";
  tampilkanFotoLama("preview-logo-mitra", data.logo_url);
  form.dataset.editId = id;
  document.getElementById("judul-form-mitra").textContent = "Ubah data";
  document.getElementById("batal-mitra")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusMitra(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus data ini?",
    pesan: "Data ini akan hilang dari website. Kalau hanya ingin menyembunyikan sementara, pilih Ubah lalu matikan \"Tampilkan di website\".",
    teksKonfirmasi: "Ya, Hapus",
    teksBatal: "Batal",
    tipe: "danger",
    ikon: "delete",
    onKonfirmasi: async () => {
      const { data } = await supabaseClient.from("mitra_tautan").select("logo_url").eq("id", id).single();
      const { error } = await supabaseClient.from("mitra_tautan").delete().eq("id", id);
      if (error) { tampilkanToast("Gagal menghapus data: " + error.message, "gagal"); console.error(error); return; }
      if (data?.logo_url) hapusFotoDariStorage(data.logo_url);
      muatTabelMitra();
      tampilkanToast("Data berhasil dihapus.", "sukses");
    },
  });
}


// ================= INFO LOMBA (lomba + kategori) =================
// Tautan hanya Google Drive/Docs (juknis) dan Google Forms (pendaftaran).
// Hasil: "" bila kosong, alamat bersih bila valid, undefined bila tidak valid.
function normalisasiUrlGoogle(jenis, nilai) {
  const s = String(nilai || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return undefined;
    const h = u.hostname.toLowerCase();
    if (jenis === "form") {
      return ((h === "docs.google.com" && u.pathname.startsWith("/forms/")) || h === "forms.gle" || h === "forms.google.com") ? u.href : undefined;
    }
    return (h === "drive.google.com" || h === "docs.google.com") ? u.href : undefined;
  } catch (e) { return undefined; }
}

function buatSlugLomba(teks) {
  return String(teks || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

let cacheLomba = {};
let lombaTerpilihId = null;

function resetFormLomba() {
  const form = document.getElementById("form-lomba");
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  delete form.dataset.posterLama;
  const pv = document.getElementById("preview-poster-lomba");
  if (pv) pv.innerHTML = "";
  document.getElementById("judul-form-lomba").textContent = "Tambah lomba baru";
  document.getElementById("batal-lomba")?.classList.add("hidden");
}

async function muatTabelLomba(page) {
  const el = document.getElementById("tabel-lomba");
  if (!el) return;
  if (!page) page = ambilHalamanTabel("tabel-lomba");
  aturHalamanTabel("tabel-lomba", page);
  setAdminLoadingState(el, skeletonBarisTabel(3, 4), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("lomba").select("*").order("created_at", { ascending: false });
  const infoSql = document.getElementById("lomba-info-sql");
  if (error) {
    const belumAda = error.code === "42P01" || /lomba/i.test(error.message || "");
    infoSql?.classList.toggle("hidden", !belumAda);
    document.querySelectorAll("#form-lomba input, #form-lomba textarea, #form-lomba button").forEach(x => { x.disabled = belumAda; });
    el.innerHTML = `<tr><td colspan="4" class="py-4 px-4 text-center text-secondary text-xs">${belumAda ? "Belum aktif. Jalankan SQL tahap 22 terlebih dahulu." : "Gagal memuat data."}</td></tr>`;
    return;
  }
  infoSql?.classList.add("hidden");
  cacheLomba = {};
  (data || []).forEach(r => { cacheLomba[r.id] = r; });
  const total = (data || []).length;
  if (!total) {
    el.innerHTML = `<tr><td colspan="4">${emptyState("Belum ada lomba", "Tambahkan lomba lewat formulir di atas.", { icon: "emoji_events" })}</td></tr>`;
    renderBarisPaginasi("tabel-lomba", 0, 1, () => {});
    return;
  }
  const tgl = (s) => (s ? new Date(s + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-");
  const offset = (page - 1) * BATAS_PER_HALAMAN;
  el.innerHTML = data.slice(offset, offset + BATAS_PER_HALAMAN).map(r => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(r.judul)}</td>
      <td class="py-3.5 px-4 text-xs text-secondary">${tgl(r.tanggal_buka)} s.d. ${tgl(r.tanggal_tutup)}</td>
      <td class="py-3.5 px-4 text-xs">${r.aktif ? '<span class="px-2 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold">Tampil</span>' : '<span class="px-2 py-1 rounded-full bg-surface-container text-secondary font-semibold">Disembunyikan</span>'}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="bukaKategoriLomba('${idJsAman(r.id)}')" class="px-3 h-11 rounded-lg flex items-center justify-center text-xs font-semibold text-primary bg-surface-container-low hover:bg-surface-container transition-colors" aria-label="Kelola kategori ${escapeHtml(r.judul)}">Kategori</button>
          <button type="button" onclick="editLomba('${idJsAman(r.id)}')" title="Ubah" aria-label="Ubah ${escapeHtml(r.judul)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container transition-colors"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">edit</span></button>
          <button type="button" onclick="hapusLomba('${idJsAman(r.id)}')" title="Hapus" aria-label="Hapus ${escapeHtml(r.judul)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-colors"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span></button>
        </div>
      </td>
    </tr>`).join("");
  renderBarisPaginasi("tabel-lomba", total, page, (hal) => muatTabelLomba(hal));
}

function pasangFormLomba(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  pasangPratinjauFoto("poster-lomba", "preview-poster-lomba");
  document.getElementById("batal-lomba")?.addEventListener("click", resetFormLomba);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = form.dataset.editId;
    const judul = form.elements["judul"].value.trim();
    const slug = (form.elements["slug"].value.trim() || buatSlugLomba(judul));
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) { tampilkanToast("Alamat halaman (slug) hanya boleh huruf kecil, angka, dan tanda strip.", "gagal"); return; }
    const buka = form.elements["tanggal_buka"].value, tutup = form.elements["tanggal_tutup"].value;
    if (buka && tutup && tutup < buka) { tampilkanToast("Tanggal tutup tidak boleh sebelum tanggal buka.", "gagal"); return; }
    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true; tombol.textContent = "Menyimpan...";
    let poster;
    try { poster = await unggahFotoJikaAda("poster-lomba", form.dataset.posterLama || null, 1200); }
    catch (err) { tampilkanToast(err.message, "gagal"); tombol.disabled = false; tombol.textContent = "Simpan"; return; }
    const isi = (n) => (form.elements[n].value.trim() || null);
    const payload = {
      slug, judul,
      ringkasan: isi("ringkasan"), deskripsi: isi("deskripsi"), poster_url: poster || null,
      tanggal_buka: buka || null, tanggal_tutup: tutup || null, tanggal_acara: form.elements["tanggal_acara"].value || null,
      lokasi: isi("lokasi"), kontak: isi("kontak"), aktif: form.elements["aktif"].checked,
    };
    const { error } = id
      ? await supabaseClient.from("lomba").update(payload).eq("id", id)
      : await supabaseClient.from("lomba").insert(payload);
    tombol.disabled = false; tombol.textContent = "Simpan";
    if (error) {
      tampilkanToast(error.code === "23505" ? "Alamat halaman (slug) sudah dipakai lomba lain. Ubah slug-nya." : "Gagal menyimpan lomba.", "gagal");
      console.error(error); return;
    }
    const lama = form.dataset.posterLama;
    if (lama && lama !== payload.poster_url) hapusFotoDariStorage(lama);
    tampilkanToast(id ? "Perubahan disimpan." : "Lomba berhasil ditambahkan. Klik Kategori untuk mengisi kategori dan juknis.", "sukses");
    resetFormLomba();
    muatTabelLomba();
  });
}

function editLomba(id) {
  const r = cacheLomba[id];
  if (!r) return;
  const form = document.getElementById("form-lomba");
  const set = (n, v) => { form.elements[n].value = v ?? ""; };
  set("judul", r.judul); set("slug", r.slug); set("ringkasan", r.ringkasan); set("deskripsi", r.deskripsi);
  set("tanggal_buka", r.tanggal_buka); set("tanggal_tutup", r.tanggal_tutup); set("tanggal_acara", r.tanggal_acara);
  set("lokasi", r.lokasi); set("kontak", r.kontak);
  form.elements["aktif"].checked = !!r.aktif;
  form.dataset.posterLama = r.poster_url || "";
  tampilkanFotoLama("preview-poster-lomba", r.poster_url);
  form.dataset.editId = id;
  document.getElementById("judul-form-lomba").textContent = "Ubah lomba";
  document.getElementById("batal-lomba")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusLomba(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus lomba ini?",
    pesan: "Lomba beserta semua kategorinya akan hilang dari website. Kalau hanya ingin menyembunyikan, pilih Ubah lalu matikan \"Tampilkan di website\".",
    teksKonfirmasi: "Ya, Hapus", teksBatal: "Batal", tipe: "danger", ikon: "delete",
    onKonfirmasi: async () => {
      const poster = cacheLomba[id]?.poster_url;
      const { error } = await supabaseClient.from("lomba").delete().eq("id", id);
      if (error) { tampilkanToast("Gagal menghapus lomba.", "gagal"); console.error(error); return; }
      if (poster) hapusFotoDariStorage(poster);
      if (lombaTerpilihId === id) { lombaTerpilihId = null; document.getElementById("panel-kategori-lomba").hidden = true; }
      muatTabelLomba();
      tampilkanToast("Lomba berhasil dihapus.", "sukses");
    },
  });
}

// ---- Kategori ----
let cacheKategoriLomba = {};

function resetFormKategoriLomba() {
  const form = document.getElementById("form-kategori-lomba");
  if (!form) return;
  form.reset();
  delete form.dataset.editId;
  document.getElementById("judul-form-kategori").textContent = "Tambah kategori";
  document.getElementById("batal-kat")?.classList.add("hidden");
}

function bukaKategoriLomba(id) {
  const r = cacheLomba[id];
  if (!r) return;
  lombaTerpilihId = id;
  resetFormKategoriLomba();
  document.getElementById("panel-kategori-lomba").hidden = false;
  document.getElementById("subjudul-kategori-lomba").textContent = "Untuk lomba: " + r.judul;
  document.getElementById("judul-tabel-kategori").textContent = "Kategori: " + r.judul;
  muatTabelKategoriLomba();
  document.getElementById("panel-kategori-lomba").scrollIntoView({ behavior: "smooth" });
}

async function muatTabelKategoriLomba() {
  const el = document.getElementById("tabel-kategori-lomba");
  if (!el || !lombaTerpilihId) return;
  setAdminLoadingState(el, skeletonBarisTabel(2, 5), "Sedang memuat data");
  const { data, error } = await supabaseClient.from("lomba_kategori").select("*").eq("lomba_id", lombaTerpilihId)
    .order("urutan", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
  if (error) { el.innerHTML = `<tr><td colspan="5" class="py-4 px-4 text-center text-secondary text-xs">Gagal memuat kategori.</td></tr>`; return; }
  cacheKategoriLomba = {};
  (data || []).forEach(r => { cacheKategoriLomba[r.id] = r; });
  if (!data || !data.length) {
    el.innerHTML = `<tr><td colspan="5">${emptyState("Belum ada kategori", "Tambahkan kategori lewat formulir di atas.", { icon: "category" })}</td></tr>`;
    return;
  }
  el.innerHTML = data.map(r => `
    <tr class="hover:bg-surface-container-low/70 transition-colors border-b border-surface-container/60 last:border-b-0">
      <td class="py-3.5 px-4 font-semibold text-on-surface">${escapeHtml(r.nama)}</td>
      <td class="py-3.5 px-4 text-xs text-secondary">${escapeHtml(r.biaya || "-")} / ${r.kuota ?? "-"}</td>
      <td class="py-3.5 px-4 text-xs text-secondary">${r.juknis_url ? "Juknis " : ""}${r.form_url ? "Form" : ""}${(!r.juknis_url && !r.form_url) ? "-" : ""}</td>
      <td class="py-3.5 px-4 text-xs">${r.aktif ? '<span class="px-2 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold">Tampil</span>' : '<span class="px-2 py-1 rounded-full bg-surface-container text-secondary font-semibold">Disembunyikan</span>'}</td>
      <td class="py-3.5 px-4 text-right">
        <div class="inline-flex items-center gap-1.5 justify-end">
          <button type="button" onclick="editKategoriLomba('${idJsAman(r.id)}')" title="Ubah" aria-label="Ubah ${escapeHtml(r.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface bg-surface-container-low hover:bg-surface-container transition-colors"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">edit</span></button>
          <button type="button" onclick="hapusKategoriLomba('${idJsAman(r.id)}')" title="Hapus" aria-label="Hapus ${escapeHtml(r.nama)}" class="w-11 h-11 rounded-lg flex items-center justify-center text-error bg-rose-50 hover:bg-rose-100 transition-colors"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span></button>
        </div>
      </td>
    </tr>`).join("");
}

function pasangFormKategoriLomba(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  document.getElementById("batal-kat")?.addEventListener("click", resetFormKategoriLomba);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!lombaTerpilihId) { tampilkanToast("Pilih lomba dulu lewat tombol Kategori.", "gagal"); return; }
    const id = form.dataset.editId;
    const juknis = normalisasiUrlGoogle("juknis", form.elements["juknis"].value);
    const formUrl = normalisasiUrlGoogle("form", form.elements["form"].value);
    if (juknis === undefined) { tampilkanToast("Tautan juknis harus dari Google Drive atau Google Docs (https).", "gagal"); return; }
    if (formUrl === undefined) { tampilkanToast("Tautan pendaftaran harus dari Google Form (https://forms.gle/... atau docs.google.com/forms/...).", "gagal"); return; }
    const isi = (n) => (form.elements[n].value.trim() || null);
    const payload = {
      lomba_id: lombaTerpilihId,
      nama: form.elements["nama"].value.trim(),
      deskripsi: isi("deskripsi"), syarat: isi("syarat"), biaya: isi("biaya"),
      kuota: form.elements["kuota"].value !== "" ? parseInt(form.elements["kuota"].value, 10) : null,
      juknis_url: juknis || null, form_url: formUrl || null,
      urutan: form.elements["urutan"].value ? parseInt(form.elements["urutan"].value, 10) : null,
      aktif: form.elements["aktif"].checked,
    };
    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true; tombol.textContent = "Menyimpan...";
    const { error } = id
      ? await supabaseClient.from("lomba_kategori").update(payload).eq("id", id)
      : await supabaseClient.from("lomba_kategori").insert(payload);
    tombol.disabled = false; tombol.textContent = "Simpan kategori";
    if (error) { tampilkanToast("Gagal menyimpan kategori.", "gagal"); console.error(error); return; }
    tampilkanToast(id ? "Perubahan disimpan." : "Kategori ditambahkan.", "sukses");
    resetFormKategoriLomba();
    muatTabelKategoriLomba();
  });
}

function editKategoriLomba(id) {
  const r = cacheKategoriLomba[id];
  if (!r) return;
  const form = document.getElementById("form-kategori-lomba");
  const set = (n, v) => { form.elements[n].value = v ?? ""; };
  set("nama", r.nama); set("deskripsi", r.deskripsi); set("syarat", r.syarat); set("biaya", r.biaya);
  set("kuota", r.kuota); set("juknis", r.juknis_url); set("form", r.form_url); set("urutan", r.urutan);
  form.elements["aktif"].checked = !!r.aktif;
  form.dataset.editId = id;
  document.getElementById("judul-form-kategori").textContent = "Ubah kategori";
  document.getElementById("batal-kat")?.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

function hapusKategoriLomba(id) {
  tampilkanModalKonfirmasi({
    judul: "Hapus kategori ini?",
    pesan: "Kategori akan hilang dari halaman lomba. Kalau hanya ingin menyembunyikan, pilih Ubah lalu matikan \"Tampilkan di website\".",
    teksKonfirmasi: "Ya, Hapus", teksBatal: "Batal", tipe: "danger", ikon: "delete",
    onKonfirmasi: async () => {
      const { error } = await supabaseClient.from("lomba_kategori").delete().eq("id", id);
      if (error) { tampilkanToast("Gagal menghapus kategori.", "gagal"); console.error(error); return; }
      muatTabelKategoriLomba();
      tampilkanToast("Kategori berhasil dihapus.", "sukses");
    },
  });
}
