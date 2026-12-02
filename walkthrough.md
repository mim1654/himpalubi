# Security Summary

Audit keamanan menyeluruh telah dilakukan pada kode frontend (`js/`, `admin/`, `*.html`), skrip build & deploy (`scripts/`, `.github/workflows/`), server statis (`server.js`), Edge Functions (`supabase/functions/`), serta skema dan kebijakan database (`sql/`).

## Temuan dan Status Kunci

- **Tidak ada kebocoran kredensial rahasia di repositori**: Kunci yang tertanam di `js/supabaseClient.js` hanyalah *publishable anon key* resmi Supabase (`sb_publishable_...`), yang memang dirancang untuk browser dan dikawal oleh Row Level Security (RLS). `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server pada Edge Functions (`Deno.env.get`), dan token GitHub untuk rebuild disimpan di Supabase Vault (`picu_terbit_situs`).
- **Celah pembacaan `anggota.nim` via akun non-admin `authenticated` (Diperbaiki)**: Sebelumnya, kolom `nim` pada tabel `anggota` hanya ditutup untuk peran `anon`, sementara kebijakan baca `"Publik bisa lihat anggota"` mengizinkan `USING (true)` dan peran `authenticated` memegang hak baca penuh. Begitu login Google diaktifkan, akun Google biasa yang belum menjadi admin berpotensi membaca `nim` via API Supabase. Migrasi `sql/migrasi_tahap25_keamanan_google_dan_rls.sql` memperketat kebijakan tersebut menjadi `(auth.role() = 'anon' OR public.is_admin())` dan memangkas hak akses tabel/fungsi ke hak minimum (*least-privilege ACL*).
- **Pencegahan eskalasi hak admin melalui Google OAuth (Diperbaiki)**: Login dengan Google hanya mengizinkan akun yang sudah ada di tabel `admin_users`. Akun Google non-admin langsung di-`signOut()` di client dan ditolak seluruh kebijakan RLS di database. Untuk admin yang sudah diundang di `admin_undangan`, disediakan RPC `aktivasi_admin_google(p_kode)` yang memverifikasi email Google terkonfirmasi serta kecocokan kode undangan 12 karakter sebelum memasukkan akun ke `admin_users`.
- **Pemblokiran berkas internal di server HTTP dan hasil build (Diperbaiki)**: `server.js` dan `scripts/bangun-halaman.mjs` diperketat agar folder/berkas internal (`tests/`, `anti-slop/`, `workspace/`, `public/`, `sql/`, `scripts/`, `supabase/`, `templates/`, `*.md`, `*.patch`, `*.lock`, `package.json`, `metadata.json`, `server.js`, `tailwind.config.js`, `LANGKAH-PASANG*.txt`, dan dotfiles) tidak dapat diunduh lewat HTTP (`404`) maupun ikut disalin ke `_site/`.
- **Pengerasan sanitasi URL dan atribut gambar di frontend (Diperbaiki)**: `urlGambarAman` di `js/public.js` dan `js/admin.js` kini menolak `data:image/svg+xml`; `urlTautanAman` di `js/admin.js` disamakan dengan parser `URL` ketat yang menolak kredensial tertanam (`user:pass@`) dan skema non-HTTP(S); tabel mitra memakai `urlTautanAman`; fallback gambar anggota tidak lagi menyusun HTML di dalam atribut `onerror`.
- **Pengerasan Edge Function `reset-password-admin` (Diperbaiki)**: Menambahkan validasi `Origin` yang ketat (menolak origin asing di luar `ALLOWED_ORIGIN`) dan pemeriksaan format UUID pada `target_user_id`.

---

## PoC Verification

Seluruh poin perbaikan di atas telah diuji ulang pada server lokal yang berjalan (`http://localhost:3000`), unit test Node, serta audit dependensi:

1. **Dependensi (`bun audit`)**: Terverifikasi `No vulnerabilities found (checked 65 packages)`.
2. **Unit Test (`node --test tests/himpalubi.test.mjs`)**: `11/11` pengujian lulus, mencakup validasi fungsi pemblokir jalur server (`apakahJalurServerDiblokir` pada rute akar maupun prefiks `/himpalubi/...`) dan ekstraksi payload callback Google OAuth PKCE/implicit.
3. **Verifikasi HTTP Server Lokal (`http://localhost:3000`)**:
   - `GET /tests/himpalubi.test.mjs`, `/AUDIT-HIMPALUBI.md`, `/package.json`, `/sql/schema_lengkap.sql`, `/_referensi-perubahan.patch`, `/anti-slop/audit-001-2026-11-30.md`, `/LANGKAH-PASANG.txt`, `/.env.example`, `/himpalubi/package.json` -> seluruhnya mengembalikan `404`.
   - `GET /robots.txt`, `/admin/login.html`, `/admin/daftar.html`, `/admin/auth-callback.html` -> mengembalikan `200`.
4. **Verifikasi Browser (Headless Chromium)**:
   - `admin/login.html` pada viewport desktop (`1440x900`) dan mobile (`390x844`): tombol **"Masuk dengan Google"** (`47px` tinggi area sentuh) berhasil memicu pop-up Supabase PKCE Google OAuth menuju `https://jqdobmeghtqhljfeorfm.supabase.co/auth/v1/authorize?provider=google&redirect_to=...admin%2Fauth-callback.html&code_challenge_method=s256`, tanpa galat konsol (`0 errors`) dan tanpa horizontal overflow.
   - `admin/daftar.html`: mengklik **"Aktivasi Undangan via Google"** tanpa kode undangan memicu pesan validasi dan mencegah permintaan OAuth tanpa kode.
