-- Rollback Tahap 26: Menghapus kolom pengaturan pendaftaran dari tabel `pengaturan`.

ALTER TABLE public.pengaturan
  DROP COLUMN IF EXISTS pendaftaran_dibuka,
  DROP COLUMN IF EXISTS pendaftaran_judul,
  DROP COLUMN IF EXISTS pendaftaran_deskripsi,
  DROP COLUMN IF EXISTS pendaftaran_info,
  DROP COLUMN IF EXISTS pendaftaran_pesan_tutup,
  DROP COLUMN IF EXISTS pendaftaran_catatan,
  DROP COLUMN IF EXISTS pendaftaran_tombol,
  DROP COLUMN IF EXISTS pendaftaran_pesan_sukses;
