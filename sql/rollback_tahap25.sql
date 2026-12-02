-- =========================================================
-- ROLLBACK TAHAP 25 — Kembalikan kebijakan sebelum tahap 25
-- Jalankan hanya jika ingin membatalkan sql/migrasi_tahap25_keamanan_google_dan_rls.sql
-- =========================================================

begin;

drop function if exists public.aktivasi_admin_google(text);

drop policy if exists "Publik bisa lihat anggota" on public.anggota;
create policy "Publik bisa lihat anggota" on public.anggota
  for select using (true);

commit;
