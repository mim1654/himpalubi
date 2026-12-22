// Supabase Edge Function: Sinkronisasi Aman Google Sheets (OPREC Pengurus & Kepanitiaan)
// Seluruh kredensial Google Service Account & ID Spreadsheet dibaca dari Supabase Secrets (Deno.env).
// Tidak ada rahasia di JavaScript frontend / GitHub Pages.
//
// Secrets yang diperlukan (atur via `supabase secrets set ...`):
//   GOOGLE_SERVICE_ACCOUNT_EMAIL
//   GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
//   GOOGLE_SHEET_ID_OPREC
//   GOOGLE_SHEET_ID_PANITIA
//   GOOGLE_SHEET_TAB_OPREC      (opsional, default: "OPREC Pengurus")
//   GOOGLE_SHEET_TAB_PANITIA    (opsional, default: "OPREC Panitia")
//   SYNC_WEBHOOK_SECRET         (opsional, untuk trigger otomatis server/cron)
//   ALLOWED_ORIGIN              (opsional, default: "https://himpalubi-org.github.io")

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.117.3";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "https://himpalubi-org.github.io";

const SA_EMAIL = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_EMAIL") ?? "";
const SA_PRIVATE_KEY = (Deno.env.get("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY") ?? "").replace(/\\n/g, "\n");
const SHEET_ID_OPREC = Deno.env.get("GOOGLE_SHEET_ID_OPREC") ?? "";
const SHEET_ID_PANITIA = Deno.env.get("GOOGLE_SHEET_ID_PANITIA") ?? "";
const TAB_OPREC = Deno.env.get("GOOGLE_SHEET_TAB_OPREC") ?? "OPREC Pengurus";
const TAB_PANITIA = Deno.env.get("GOOGLE_SHEET_TAB_PANITIA") ?? "OPREC Panitia";
const SYNC_WEBHOOK_SECRET = Deno.env.get("SYNC_WEBHOOK_SECRET") ?? "";

const HEADER_OPREC = [
  "Kode Referensi",
  "Waktu Daftar",
  "Nama Lengkap",
  "NIM",
  "Program Studi",
  "Angkatan",
  "Periode",
  "No. WhatsApp",
  "Email",
  "Pilihan Bidang 1",
  "Pilihan Bidang 2",
  "Alasan Memilih",
  "Motivasi",
  "Kompetensi",
  "Pengalaman",
  "Rencana Kontribusi",
  "Jawaban Tambahan",
  "Status Seleksi",
  "Penempatan Akhir",
  "Jabatan Penempatan",
  "Status Publikasi",
  "Waktu Pembaruan",
];

const HEADER_PANITIA = [
  "Kode Referensi",
  "Waktu Daftar",
  "Kegiatan",
  "Periode",
  "Nama Lengkap",
  "NIM",
  "Program Studi",
  "Angkatan",
  "No. WhatsApp",
  "Email",
  "Pilihan Sie Utama",
  "Pilihan Sie Cadangan",
  "Alasan Memilih",
  "Pengalaman",
  "Motivasi",
  "Ketersediaan",
  "Jawaban Tambahan",
  "Status Seleksi",
  "Penempatan Akhir",
  "Jabatan Penempatan",
  "Status Publikasi",
  "Waktu Pembaruan",
];

function corsHeaders(origin: string | null) {
  return {
    ...(origin === ALLOWED_ORIGIN ? { "Access-Control-Allow-Origin": ALLOWED_ORIGIN } : {}),
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-sync-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}

function jsonResponse(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function netralisasiSel(val: unknown): string {
  const s = String(val === null || val === undefined ? "" : val).trim();
  if (/^[\s]*[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s.slice(0, 4000);
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const clean = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function ambilGoogleAccessToken(): Promise<string> {
  if (!SA_EMAIL || !SA_PRIVATE_KEY) {
    throw new Error("Kredensial Google Service Account belum diatur di Supabase Secrets.");
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: SA_EMAIL,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(SA_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(signingInput),
  );
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Gagal memperoleh token Google OAuth (${tokenRes.status}).`);
  }
  const tokenJson = await tokenRes.json() as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error("Respons token Google OAuth tidak berisi access_token.");
  }
  return tokenJson.access_token;
}

function ringkasJawaban(jt: unknown): string {
  if (!jt || typeof jt !== "object") return "";
  return Object.entries(jt as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v ?? "")}`)
    .join(" | ");
}

function petakanBarisOprec(r: Record<string, unknown>): string[] {
  return [
    r.kode_referensi ?? r.id,
    r.created_at ?? "",
    r.nama ?? "",
    r.nim ?? "",
    r.program_studi ?? "",
    r.angkatan ?? "",
    r.periode ?? "",
    r.no_wa ?? "",
    r.email ?? "",
    r.bidang_utama ?? "",
    r.bidang_cadangan ?? "",
    r.alasan_memilih ?? "",
    r.motivasi ?? "",
    r.kompetensi ?? "",
    r.pengalaman ?? "",
    r.rencana_kontribusi ?? "",
    ringkasJawaban(r.jawaban_tambahan),
    r.status ?? "Belum Diseleksi",
    r.penempatan_akhir ?? "",
    r.jabatan_penempatan ?? "",
    r.publikasi_status ?? "draft",
    r.updated_at ?? r.created_at ?? "",
  ].map(netralisasiSel);
}

function petakanBarisPanitia(r: Record<string, unknown>): string[] {
  return [
    r.kode_referensi ?? r.id,
    r.created_at ?? "",
    r.kegiatan ?? "",
    r.periode ?? "",
    r.nama ?? "",
    r.nim ?? "",
    r.program_studi ?? "",
    r.angkatan ?? "",
    r.no_wa ?? "",
    r.email ?? "",
    r.divisi_utama ?? "",
    r.divisi_cadangan ?? "",
    r.alasan_memilih ?? "",
    r.pengalaman ?? "",
    r.motivasi ?? "",
    r.ketersediaan ?? "",
    ringkasJawaban(r.jawaban_tambahan),
    r.status ?? "Belum Diseleksi",
    r.penempatan_akhir ?? "",
    r.jabatan_penempatan ?? "",
    r.publikasi_status ?? "draft",
    r.updated_at ?? r.created_at ?? "",
  ].map(netralisasiSel);
}

function rangeEsc(tab: string, range: string): string {
  return encodeURIComponent(`'${tab.replace(/'/g, "''")}'!${range}`);
}

async function pastikanHeaderSheet(sheetId: string, tab: string, headers: string[], token: string) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${rangeEsc(tab, "A1:V1")}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    throw new Error(`Tidak dapat membaca tab "${tab}" di Google Sheets (${res.status}). Pastikan spreadsheet sudah dibagikan ke service account.`);
  }
  const data = await res.json() as { values?: string[][] };
  if (!data.values || !data.values.length || !data.values[0]?.length) {
    const putRes = await fetch(`${url}?valueInputOption=RAW`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ values: [headers] }),
    });
    if (!putRes.ok) {
      throw new Error(`Gagal menulis baris header pada tab "${tab}" (${putRes.status}).`);
    }
  }
}

async function bacaIndeksKode(sheetId: string, tab: string, token: string): Promise<Map<string, number>> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${rangeEsc(tab, "A2:A")}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const map = new Map<string, number>();
  if (!res.ok) return map;
  const data = await res.json() as { values?: string[][] };
  (data.values ?? []).forEach((row, idx) => {
    const kode = String(row?.[0] ?? "").trim().replace(/^'/, "");
    if (kode) map.set(kode, idx + 2);
  });
  return map;
}

async function upsertBarisSheet(
  sheetId: string,
  tab: string,
  kode: string,
  values: string[],
  indeks: Map<string, number>,
  token: string,
): Promise<number> {
  const existingRow = indeks.get(kode);
  if (existingRow && existingRow >= 2) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${rangeEsc(tab, `A${existingRow}:V${existingRow}`)}?valueInputOption=RAW`;
    const res = await fetch(url, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ values: [values] }),
    });
    if (!res.ok) throw new Error(`Gagal memperbarui baris ${existingRow} (${res.status}).`);
    return existingRow;
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${rangeEsc(tab, "A:V")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ values: [values] }),
  });
  if (!res.ok) throw new Error(`Gagal menambahkan baris baru (${res.status}).`);
  const json = await res.json() as { updates?: { updatedRange?: string } };
  const match = String(json.updates?.updatedRange ?? "").match(/!A(\d+)/);
  const newRow = match ? Number(match[1]) : 0;
  if (newRow >= 2) indeks.set(kode, newRow);
  return newRow;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (origin && origin !== ALLOWED_ORIGIN) {
    return jsonResponse({ error: "Origin tidak diizinkan." }, 403, origin);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Metode tidak diizinkan." }, 405, origin);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return jsonResponse({ error: "Format JSON tidak valid." }, 400, origin);
  }

  const webhookTable = String(body.table ?? "").trim().toLowerCase();
  const webhookRecord = body.record && typeof body.record === "object"
    ? body.record as Record<string, unknown>
    : null;
  const jenisRaw = String(body.jenis ?? "").trim().toLowerCase();
  const jenis = jenisRaw || (
    webhookTable === "oprec_pengurus"
      ? "oprec"
      : webhookTable === "pendaftaran_kepanitiaan"
        ? "kepanitiaan"
        : ""
  );
  const mode = String(body.mode ?? "single").trim().toLowerCase();
  const targetId = String(body.id ?? webhookRecord?.id ?? "").trim();

  if (jenis !== "oprec" && jenis !== "kepanitiaan") {
    return jsonResponse({ error: "Jenis OPREC harus 'oprec' atau 'kepanitiaan'." }, 400, origin);
  }
  if (!["single", "retry_failed", "full_sync"].includes(mode)) {
    return jsonResponse({ error: "Mode sinkronisasi tidak dikenal." }, 400, origin);
  }

  const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Autentikasi: webhook secret internal ATAU JWT admin terverifikasi
  const webhookHeader = req.headers.get("x-sync-secret") ?? "";
  const isWebhook = Boolean(SYNC_WEBHOOK_SECRET) && timingSafeEqual(webhookHeader, SYNC_WEBHOOK_SECRET);
  let isAdmin = false;

  if (!isWebhook) {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Akses ditolak. Diperlukan sesi admin." }, 401, origin);
    }
    const supabaseCaller = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await supabaseCaller.auth.getUser();
    if (userError || !userData?.user) {
      return jsonResponse({ error: "Sesi tidak valid." }, 401, origin);
    }
    const { data: adminRow } = await supabaseAdmin
      .from("admin_users")
      .select("id")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (!adminRow) {
      return jsonResponse({ error: "Hanya admin berwenang yang dapat menjalankan sinkronisasi." }, 403, origin);
    }
    isAdmin = true;
  }

  if (mode === "full_sync" && !isAdmin) {
    return jsonResponse({ error: "Sinkronisasi penuh hanya dapat dipicu oleh admin." }, 403, origin);
  }

  const sheetId = jenis === "oprec" ? SHEET_ID_OPREC : SHEET_ID_PANITIA;
  const tabName = jenis === "oprec" ? TAB_OPREC : TAB_PANITIA;
  const tableName = jenis === "oprec" ? "oprec_pengurus" : "pendaftaran_kepanitiaan";
  const headerCols = jenis === "oprec" ? HEADER_OPREC : HEADER_PANITIA;
  const mapRow = jenis === "oprec" ? petakanBarisOprec : petakanBarisPanitia;

  if (!SA_EMAIL || !SA_PRIVATE_KEY || !sheetId) {
    return jsonResponse({
      error: `Integrasi Google Sheets untuk "${jenis}" belum dikonfigurasi pada Supabase Secrets.`,
      configured: false,
    }, 503, origin);
  }

  try {
    let query = supabaseAdmin.from(tableName).select("*").order("created_at", { ascending: true });
    if (mode === "single") {
      if (!/^[0-9a-f-]{36}$/i.test(targetId)) {
        return jsonResponse({ error: "ID pendaftar tidak valid." }, 400, origin);
      }
      query = query.eq("id", targetId);
    } else if (mode === "retry_failed") {
      query = query.in("sheets_sync_status", ["menunggu", "gagal"]).limit(100);
    }

    const { data: rows, error: dbError } = await query;
    if (dbError) {
      return jsonResponse({ error: "Gagal membaca data dari database." }, 500, origin);
    }
    const list = (rows ?? []) as Record<string, unknown>[];
    if (!list.length) {
      return jsonResponse({ ok: true, synced: 0, failed: 0, pesan: "Tidak ada baris yang perlu disinkronkan." }, 200, origin);
    }

    const token = await ambilGoogleAccessToken();
    await pastikanHeaderSheet(sheetId, tabName, headerCols, token);
    const indeks = await bacaIndeksKode(sheetId, tabName, token);

    let synced = 0;
    let failed = 0;
    const nowIso = new Date().toISOString();

    for (const row of list) {
      const id = String(row.id);
      const kode = String(row.kode_referensi ?? id).trim();
      try {
        const rowNum = await upsertBarisSheet(sheetId, tabName, kode, mapRow(row), indeks, token);
        await supabaseAdmin.from(tableName).update({
          sheets_sync_status: "tersinkron",
          sheets_row_number: rowNum >= 2 ? rowNum : row.sheets_row_number ?? null,
          sheets_synced_at: nowIso,
          sheets_sync_error: null,
        }).eq("id", id);
        synced += 1;
      } catch (err) {
        const errMsg = String((err as Error)?.message ?? "Kesalahan sinkronisasi.").slice(0, 300);
        await supabaseAdmin.from(tableName).update({
          sheets_sync_status: "gagal",
          sheets_sync_error: errMsg,
          sheets_retry_count: Number(row.sheets_retry_count ?? 0) + 1,
        }).eq("id", id);
        failed += 1;
      }
    }

    await supabaseAdmin.from("pengaturan_rekrutmen_dinamis")
      .update({ sheets_terakhir_sinkron: nowIso })
      .eq("kunci", jenis);

    return jsonResponse({ ok: failed === 0, synced, failed, total: list.length }, 200, origin);
  } catch (err) {
    return jsonResponse({ error: String((err as Error)?.message ?? "Gagal menyinkronkan Google Sheets.") }, 502, origin);
  }
});
