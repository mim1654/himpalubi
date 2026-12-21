-- =========================================================
-- MIGRASI TAHAP 28: Upload Pas Foto Pendaftar & Wadah Oprec Pengurus
--
--   1. Menambah kolom pengaturan foto pendaftaran dan sakelar aktif/nonaktif
--      fitur Oprec Pengurus (bawaan: nonaktif / false) pada `public.pengaturan`.
--   2. Menambah kolom `foto_path` pada `public.pendaftaran` untuk menyimpan
--      path objek di bucket privat (terpisah dari `anggota.foto_url`).
--   3. Membuat bucket Storage privat `foto_pendaftar` (public = false,
--      maks 5 MB, hanya image/jpeg hasil konversi ulang di browser) beserta
--      kebijakan RLS:
--        - Publik boleh mengunggah hanya saat `pendaftaran_dibuka = true`
--          dengan pola nama acak `pendaftar/<timestamp>-<token>.jpg`.
--        - Hanya admin (`public.is_admin()`) yang boleh melihat & menghapus.
--   4. Memperbarui kebijakan INSERT `public.pendaftaran` agar mempertahankan
--      seluruh pemeriksaan tahap 27 dan memvalidasi `foto_path`.
--
-- Prasyarat: tahap 11 (is_admin), tahap 26, dan tahap 27 sudah dijalankan.
-- Aman dijalankan berulang kali. Pembatalan: sql/rollback_tahap28.sql
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

-- 1. Kolom pengaturan foto pendaftaran & status fitur Oprec Pengurus
alter table public.pengaturan
  add column if not exists pendaftaran_foto_wajib boolean not null default true,
  add column if not exists pendaftaran_foto_ketentuan text,
  add column if not exists pendaftaran_foto_maks_mb integer not null default 2,
  add column if not exists oprec_aktif boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'pengaturan_pendaftaran_foto_maks_mb_check'
      and conrelid = 'public.pengaturan'::regclass
  ) then
    alter table public.pengaturan
      add constraint pengaturan_pendaftaran_foto_maks_mb_check
      check (pendaftaran_foto_maks_mb between 1 and 5);
  end if;
end $$;

-- 2. Kolom path pas foto privat pada tabel pendaftaran
alter table public.pendaftaran
  add column if not exists foto_path text;

-- 3. Bucket Storage privat khusus pas foto calon anggota
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto_pendaftar', 'foto_pendaftar', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg'];

drop policy if exists "Publik bisa unggah foto pendaftar" on storage.objects;
create policy "Publik bisa unggah foto pendaftar" on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'foto_pendaftar'
    and exists (
      select 1
      from public.pengaturan
      where id = 1
        and coalesce(pendaftaran_dibuka, false) = true
    )
    and char_length(name) <= 160
    and name ~ '^pendaftar/[0-9]{10,16}-[a-z0-9]{6,16}\.jpg$'
  );

drop policy if exists "Admin bisa lihat foto pendaftar" on storage.objects;
create policy "Admin bisa lihat foto pendaftar" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'foto_pendaftar'
    and public.is_admin()
  );

drop policy if exists "Admin bisa hapus foto pendaftar" on storage.objects;
create policy "Admin bisa hapus foto pendaftar" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'foto_pendaftar'
    and public.is_admin()
  );

-- 4. Pembaruan kebijakan INSERT pendaftaran (tahap 27 + validasi foto_path)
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
    and (
      (
        foto_path is null
        and exists (
          select 1
          from public.pengaturan
          where id = 1
            and coalesce(pendaftaran_foto_wajib, true) = false
        )
      )
      or (
        foto_path is not null
        and char_length(foto_path) <= 160
        and foto_path ~ '^pendaftar/[0-9]{10,16}-[a-z0-9]{6,16}\.jpg$'
      )
    )
    and created_at >= (now() - '00:10:00'::interval)
    and created_at <= (now() + '00:01:00'::interval)
  );

commit;
