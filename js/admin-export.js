// =========================================================
// HIMPALUBI: Utilitas Ekspor Aman (CSV, PDF 1.4, ZIP STORE)
// Tanpa dependensi eksternal / CDN agar aman CSP & offline.
// Mendukung browser (window.HimpalubiExport) dan Node (test).
// =========================================================

(function (global) {
  "use strict";

  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(String(str));
    }
    const s = unescape(encodeURIComponent(String(str)));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function sanitasiNamaFile(nilai, fallback = "berkas") {
    const bersih = String(nilai === null || nilai === undefined ? "" : nilai)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-")
      .replace(/\.\.+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[-.]+|[-.]+$/g, "")
      .slice(0, 80);
    return bersih || fallback;
  }

  function sanitasiPathZip(pathStr) {
    return String(pathStr || "")
      .split("/")
      .map((seg) => seg.trim())
      .filter((seg) => seg && seg !== "." && seg !== "..")
      .map((seg) => {
        const dot = seg.lastIndexOf(".");
        if (dot > 0 && dot < seg.length - 1) {
          const base = sanitasiNamaFile(seg.slice(0, dot), "file");
          const ext = seg.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
          return ext ? `${base}.${ext}` : base;
        }
        return sanitasiNamaFile(seg, "folder");
      })
      .join("/");
  }

  function netralisasiFormula(nilai) {
    const teks = String(nilai === null || nilai === undefined ? "" : nilai);
    if (!teks) return "";
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(teks)) {
      return "'" + teks;
    }
    return teks;
  }

  function escapeCsvCell(nilai) {
    const aman = netralisasiFormula(nilai).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (/[",\n;]/.test(aman)) {
      return `"${aman.replace(/"/g, '""')}"`;
    }
    return aman;
  }

  function buatCsvString(kolom, baris) {
    const header = kolom.map((k) => escapeCsvCell(k)).join(",");
    const lines = (baris || []).map((row) =>
      kolom.map((k) => escapeCsvCell(row && row[k] !== undefined ? row[k] : "")).join(",")
    );
    return "\uFEFF" + [header, ...lines].join("\r\n");
  }

  function normalisasiTeksPdf(nilai) {
    return String(nilai === null || nilai === undefined ? "" : nilai)
      .replace(/[\r\n\t]+/g, " ")
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2022/g, "*")
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function escapePdfString(str) {
    return normalisasiTeksPdf(str)
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function bungkusTeksPdf(teks, maxKarakter) {
    const bersih = normalisasiTeksPdf(teks);
    if (!bersih) return ["-"];
    const limit = Math.max(6, maxKarakter);
    if (bersih.length <= limit) return [bersih];
    const kata = bersih.split(" ");
    const hasil = [];
    let baris = "";
    for (const k of kata) {
      if (!baris) {
        if (k.length > limit) {
          let sisa = k;
          while (sisa.length > limit) {
            hasil.push(sisa.slice(0, limit));
            sisa = sisa.slice(limit);
          }
          baris = sisa;
        } else {
          baris = k;
        }
      } else if ((baris + " " + k).length <= limit) {
        baris += " " + k;
      } else {
        hasil.push(baris);
        if (k.length > limit) {
          let sisa = k;
          while (sisa.length > limit) {
            hasil.push(sisa.slice(0, limit));
            sisa = sisa.slice(limit);
          }
          baris = sisa;
        } else {
          baris = k;
        }
      }
    }
    if (baris) hasil.push(baris);
    return hasil.slice(0, 4);
  }

  function buatPdfBytes({ judul = "Laporan Pendaftaran", subjudul = "", meta = [], kolom = [], baris = [] }) {
    // A4 Landscape: 842 x 595 pt
    const pageW = 842;
    const pageH = 595;
    const marginX = 32;
    const tableW = pageW - marginX * 2;
    const topContentY = pageH - 102;
    const bottomLimitY = 44;

    const jumlahKolom = Math.max(1, kolom.length);
    const bobot = kolom.map((k) => {
      const label = String(k || "").toLowerCase();
      if (label === "no") return 0.45;
      if (label.includes("nama")) return 1.5;
      if (label.includes("email") || label.includes("kegiatan")) return 1.45;
      if (label.includes("bidang") || label.includes("divisi") || label.includes("program studi")) return 1.25;
      if (label.includes("alasan") || label.includes("motivasi") || label.includes("rencana") || label.includes("catatan")) return 1.85;
      if (label.includes("status") || label.includes("angkatan") || label.includes("periode")) return 0.85;
      return 1.0;
    });
    const totalBobot = bobot.reduce((a, b) => a + b, 0) || jumlahKolom;
    const colWidths = bobot.map((b) => (b / totalBobot) * tableW);
    const colXs = [];
    let accX = marginX;
    for (const w of colWidths) {
      colXs.push(accX);
      accX += w;
    }

    const fontHeader = 7.2;
    const fontCell = 6.8;
    const lineH = 9.2;
    const cellPadX = 4;
    const cellPadY = 4.5;
    const avgCharW = 3.55;

    const headerHeight = 22;
    const pages = [];
    let cmds = [];
    let y = topContentY;

    const gambarHeaderHalaman = (halamanKe) => {
      const c = [];
      // Pita merah resmi DESIGN.MD (#9E001F = 0.62 0 0.12)
      c.push("0.620 0.000 0.122 rg");
      c.push(`0 ${pageH - 64} ${pageW} 64 re f`);
      c.push("1 1 1 rg");
      c.push("BT /F2 15 Tf");
      c.push(`${marginX} ${pageH - 31} Td (${escapePdfString(judul)}) Tj ET`);
      if (subjudul) {
        c.push("0.99 0.90 0.90 rg");
        c.push("BT /F1 8.5 Tf");
        c.push(`${marginX} ${pageH - 47} Td (${escapePdfString(subjudul)}) Tj ET`);
      }
      if (halamanKe === 1 && meta.length) {
        c.push("0.071 0.110 0.157 rg");
        c.push("BT /F1 7.6 Tf");
        c.push(`${marginX} ${pageH - 80} Td (${escapePdfString(meta.join("   |   "))}) Tj ET`);
      } else {
        c.push("0.361 0.369 0.400 rg");
        c.push("BT /F1 7.4 Tf");
        c.push(`${marginX} ${pageH - 80} Td (Lanjutan daftar pendaftar - HIMPALUBI UNIPAR) Tj ET`);
      }

      // Header tabel
      const hy = topContentY;
      c.push("0.933 0.957 1.000 rg");
      c.push(`${marginX} ${hy - headerHeight} ${tableW} ${headerHeight} re f`);
      c.push("0.784 0.824 0.910 RG 0.5 w");
      c.push(`${marginX} ${hy - headerHeight} ${tableW} ${headerHeight} re S`);
      c.push("0.071 0.110 0.157 rg");
      kolom.forEach((k, idx) => {
        const maxCh = Math.max(4, Math.floor((colWidths[idx] - cellPadX * 2) / 3.7));
        const teksH = bungkusTeksPdf(k, maxCh)[0] || "";
        c.push(`BT /F2 ${fontHeader} Tf ${colXs[idx] + cellPadX} ${hy - 13.8} Td (${escapePdfString(teksH)}) Tj ET`);
      });
      return c;
    };

    const mulaiHalamanBaru = () => {
      const noHal = pages.length + 1;
      cmds = gambarHeaderHalaman(noHal);
      y = topContentY - headerHeight;
      pages.push(cmds);
    };

    mulaiHalamanBaru();

    const rows = Array.isArray(baris) ? baris : [];
    if (rows.length === 0) {
      cmds.push("0.361 0.369 0.400 rg");
      cmds.push(`BT /F1 9 Tf ${marginX + 8} ${y - 22} Td (Tidak ada data pendaftar yang sesuai dengan filter.) Tj ET`);
    } else {
      rows.forEach((row, rIdx) => {
        const wrappedCells = kolom.map((k, cIdx) => {
          const maxCh = Math.max(5, Math.floor((colWidths[cIdx] - cellPadX * 2) / avgCharW));
          return bungkusTeksPdf(row && row[k] !== undefined ? row[k] : "", maxCh);
        });
        const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
        const rowH = Math.max(18, maxLines * lineH + cellPadY * 2);

        if (y - rowH < bottomLimitY) {
          mulaiHalamanBaru();
        }

        if (rIdx % 2 === 1) {
          cmds.push("0.973 0.976 1.000 rg");
          cmds.push(`${marginX} ${y - rowH} ${tableW} ${rowH} re f`);
        }

        cmds.push("0.875 0.914 0.980 RG 0.4 w");
        cmds.push(`${marginX} ${y - rowH} m ${marginX + tableW} ${y - rowH} l S`);
        cmds.push("0.071 0.110 0.157 rg");

        wrappedCells.forEach((lines, cIdx) => {
          lines.forEach((ln, lIdx) => {
            const textY = y - cellPadY - 6.8 - lIdx * lineH;
            cmds.push(`BT /F1 ${fontCell} Tf ${colXs[cIdx] + cellPadX} ${textY.toFixed(2)} Td (${escapePdfString(ln)}) Tj ET`);
          });
        });

        y -= rowH;
      });
    }

    // Tambahkan footer nomor halaman di setiap halaman
    const totalHal = pages.length;
    pages.forEach((pCmds, idx) => {
      pCmds.push("0.875 0.914 0.980 RG 0.5 w");
      pCmds.push(`${marginX} 32 m ${marginX + tableW} 32 l S`);
      pCmds.push("0.361 0.369 0.400 rg");
      pCmds.push(`BT /F1 7.2 Tf ${marginX} 20 Td (Dokumen Arsip Administrasi HIMPALUBI UNIPAR - Khusus Administrator) Tj ET`);
      const labelHal = `Halaman ${idx + 1} dari ${totalHal}`;
      pCmds.push(`BT /F1 7.2 Tf ${pageW - marginX - 78} 20 Td (${escapePdfString(labelHal)}) Tj ET`);
    });

    // Rakit objek PDF 1.4
    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj(""); // placeholder 1
    const pagesId = addObj("");   // placeholder 2
    const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

    const pageObjIds = [];
    for (const pCmds of pages) {
      const streamData = pCmds.join("\n");
      const contentId = addObj(`<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageObjIds.push(pageId);
    }

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>`;

    const chunks = [];
    const offsets = [0];
    let pos = 0;
    const pushStr = (s) => {
      const b = encodeUtf8(s);
      chunks.push(b);
      pos += b.length;
    };

    pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    objects.forEach((body, idx) => {
      offsets.push(pos);
      pushStr(`${idx + 1} 0 obj\n${body}\nendobj\n`);
    });

    const xrefPos = pos;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr("0000000000 65535 f \n");
    for (let i = 1; i <= objects.length; i++) {
      pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    }
    pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    const out = new Uint8Array(pos);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  }

  function buatZipBytes(entries) {
    // ZIP STORE (method 0) dengan CRC-32 standar, mendukung nama UTF-8
    const locals = [];
    const centrals = [];
    let offset = 0;

    const u16 = (v) => [v & 0xff, (v >>> 8) & 0xff];
    const u32 = (v) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];

    const usedNames = new Set();

    for (const entry of entries || []) {
      if (!entry || !entry.name) continue;
      let cleanPath = sanitasiPathZip(entry.name);
      if (!cleanPath) continue;
      if (usedNames.has(cleanPath)) {
        const dot = cleanPath.lastIndexOf(".");
        let n = 2;
        while (usedNames.has(dot > 0 ? `${cleanPath.slice(0, dot)}-${n}${cleanPath.slice(dot)}` : `${cleanPath}-${n}`)) n++;
        cleanPath = dot > 0 ? `${cleanPath.slice(0, dot)}-${n}${cleanPath.slice(dot)}` : `${cleanPath}-${n}`;
      }
      usedNames.add(cleanPath);

      const nameBytes = encodeUtf8(cleanPath);
      const dataBytes = entry.data instanceof Uint8Array
        ? entry.data
        : typeof entry.data === "string"
          ? encodeUtf8(entry.data)
          : new Uint8Array(entry.data || 0);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const localHeader = new Uint8Array([
        0x50, 0x4b, 0x03, 0x04, // signature
        20, 0,                  // version needed
        0, 0x08,                // UTF-8 flag (bit 11)
        0, 0,                   // method STORE
        0, 0, 0, 0,             // mod time/date
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        0, 0,                   // extra len
      ]);
      locals.push(localHeader, nameBytes, dataBytes);

      // Central directory header (46 bytes + name)
      const centralHeader = new Uint8Array([
        0x50, 0x4b, 0x01, 0x02, // signature
        20, 0,                  // version made by
        20, 0,                  // version needed
        0, 0x08,                // UTF-8 flag
        0, 0,                   // method STORE
        0, 0, 0, 0,             // mod time/date
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        0, 0,                   // extra len
        0, 0,                   // comment len
        0, 0,                   // disk number
        0, 0,                   // internal attr
        0, 0, 0, 0,             // external attr
        ...u32(offset),
      ]);
      centrals.push(centralHeader, nameBytes);

      offset += localHeader.length + nameBytes.length + dataBytes.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const c of centrals) centralSize += c.length;

    const totalCount = usedNames.size;
    const eocd = new Uint8Array([
      0x50, 0x4b, 0x05, 0x06,
      0, 0, 0, 0,
      ...u16(totalCount),
      ...u16(totalCount),
      ...u32(centralSize),
      ...u32(centralOffset),
      0, 0,
    ]);

    const totalBytes = centralOffset + centralSize + eocd.length;
    const out = new Uint8Array(totalBytes);
    let pos = 0;
    for (const arr of [...locals, ...centrals, eocd]) {
      out.set(arr, pos);
      pos += arr.length;
    }
    return out;
  }

  function unduhBlob(data, namaFile, mimeType) {
    if (typeof document === "undefined" || typeof Blob === "undefined") return false;
    const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = sanitasiNamaFile(namaFile, "unduhan");
    // Pertahankan ekstensi asli jika namaFile mengandung titik
    const raw = String(namaFile || "");
    const dot = raw.lastIndexOf(".");
    if (dot > 0 && dot < raw.length - 1) {
      const ext = raw.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
      const base = sanitasiNamaFile(raw.slice(0, dot), "unduhan");
      a.download = ext ? `${base}.${ext}` : base;
    }
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
    return true;
  }

  const api = {
    crc32,
    sanitasiNamaFile,
    sanitasiPathZip,
    netralisasiFormula,
    escapeCsvCell,
    buatCsvString,
    buatPdfBytes,
    buatZipBytes,
    unduhBlob,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.HimpalubiExport = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
