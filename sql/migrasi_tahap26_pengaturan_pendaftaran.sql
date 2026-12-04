-- Tahap 26: Pengaturan halaman pendaftaran anggota baru di tabel `pengaturan`.
-- Jalankan di Supabase Dashboard > SQL Editor.
-- Untuk membatalkan, jalankan sql/rollback_tahap26.sql.

ALTER TABLE public.pengaturan
  ADD COLUMN IF NOT EXISTS pendaftaran_dibuka boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS pendaftaran_judul text,
  ADD COLUMN IF NOT EXISTS pendaftaran_deskripsi text,
  ADD COLUMN IF NOT EXISTS pendaftaran_info text,
  ADD COLUMN IF NOT EXISTS pendaftaran_pesan_tutup text,
  ADD COLUMN IF NOT EXISTS pendaftaran_catatan text,
  ADD COLUMN IF NOT EXISTS pendaftaran_tombol text,
  ADD COLUMN IF NOT EXISTS pendaftaran_pesan_sukses text;
