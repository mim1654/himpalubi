-- =========================================================
-- MIGRASI TAHAP 27: Penegakan Status Pendaftaran di Server (RLS)
--
--   Menutup celah pengiriman langsung ke API `pendaftaran` saat
--   `pengaturan.pendaftaran_dibuka` bernilai false. Sebelumnya,
--   penutupan pendaftaran hanya disembunyikan di halaman web.
--
-- Prasyarat: sql/migrasi_tahap26_pengaturan_pendaftaran.sql sudah dijalankan.
-- Aman dijalankan berulang kali. Pembatalan: sql/rollback_tahap27.sql
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

drop policy if exists "Publik bisa mengirim pendaftaran" on public.pendaftaran;

create policy "Publik bisa mengirim pendaftaran" on public.pendaftaran
  for insert
  with check (
    exists (
      select 1
      from public.pengaturan
      where id = 1
        and coalesce(pendaftaran_dibuka, false) = true
    )
    and status = 'Menunggu'::text
    and char_length(btrim(nama)) >= 1
    and char_length(btrim(nama)) <= 100
    and nim ~ '^[A-Za-z0-9]{6,20}$'::text
    and char_length(coalesce(program_studi, ''::text)) <= 100
    and char_length(coalesce(angkatan, ''::text)) <= 10
    and char_length(coalesce(tempat_lahir, ''::text)) <= 100
    and (
      tanggal_lahir is null
      or (tanggal_lahir >= '1940-01-01'::date and tanggal_lahir <= current_date)
    )
    and no_wa ~ '^(\+62|62|0)8[0-9]{8,12}$'::text
    and email ~~ '%_@_%._%'::text
    and char_length(email) <= 254
    and char_length(coalesce(alasan, ''::text)) <= 2000
    and created_at >= (now() - '00:10:00'::interval)
    and created_at <= (now() + '00:01:00'::interval)
  );

commit;
