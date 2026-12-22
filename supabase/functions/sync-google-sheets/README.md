# Panduan Aktivasi Sinkronisasi Google Sheets (Server-Side)

Seluruh kredensial Google Service Account dan ID Spreadsheet disimpan aman di **Supabase Edge Function Secrets**, bukan di file JavaScript frontend atau repository GitHub Pages.

## 1. Siapkan Spreadsheet & Service Account
1. Buat dua Google Spreadsheet terpisah:
   - Spreadsheet 1: rekap **OPREC Pengurus** (tab `OPREC Pengurus`).
   - Spreadsheet 2: rekap **OPREC Panitia** (tab `OPREC Panitia`).
2. Buat Service Account di Google Cloud Console, aktifkan **Google Sheets API**, lalu unduh JSON key-nya.
3. Bagikan (*Share* sebagai **Editor**) kedua spreadsheet ke email service account tersebut.

## 2. Simpan Rahasia di Supabase Secrets
```bash
supabase secrets set \
  ALLOWED_ORIGIN="https://himpalubi-org.github.io" \
  GOOGLE_SERVICE_ACCOUNT_EMAIL="nama-sa@project.iam.gserviceaccount.com" \
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n" \
  GOOGLE_SHEET_ID_OPREC="ID_SPREADSHEET_PENGURUS" \
  GOOGLE_SHEET_ID_PANITIA="ID_SPREADSHEET_PANITIA" \
  GOOGLE_SHEET_TAB_OPREC="OPREC Pengurus" \
  GOOGLE_SHEET_TAB_PANITIA="OPREC Panitia" \
  SYNC_WEBHOOK_SECRET="STRING_ACAK_PANJANG_MIN_32_KARAKTER"
```

## 3. Deploy Edge Function
```bash
supabase functions deploy sync-google-sheets
```

## 4. Aktifkan di Dashboard Admin & Webhook Otomatis (Opsional)
1. Jalankan `sql/migrasi_tahap32_oprec_terintegrasi.sql` di Supabase SQL Editor.
2. Pada Dashboard Admin, buka tab **Pengaturan** dan aktifkan opsi **Sinkronisasi Google Sheets**.
3. Untuk sinkronisasi otomatis saat ada pendaftar baru masuk, buat **Database Webhook** di Supabase Dashboard pada tabel `oprec_pengurus` dan `pendaftaran_kepanitiaan` (event `INSERT`/`UPDATE`) menuju URL fungsi `sync-google-sheets` dengan header `x-sync-secret`.
4. Admin juga dapat menekan **Sinkronkan Ulang yang Gagal** atau **Sinkronisasi Penuh** kapan saja dari dashboard. Baris dicocokkan berdasarkan **Kode Referensi** sehingga tidak menimbulkan duplikasi.
