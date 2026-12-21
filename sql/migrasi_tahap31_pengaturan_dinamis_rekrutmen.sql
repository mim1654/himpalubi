-- =========================================================
-- MIGRASI TAHAP 31: Pengaturan Dinamis OPREC & Kepanitiaan
--
--   1. NON-DESTRUKTIF: seluruh tabel dan data lama (`pendaftaran`,
--      `oprec_pengurus`, `pendaftaran_kepanitiaan`) tetap utuh.
--   2. Menambahkan tabel `public.pengaturan_rekrutmen_dinamis`
--      untuk menyimpan status aktif/nonaktif, isi halaman publik,
--      daftar bidang (OPREC Pengurus), daftar kegiatan & sie
--      (Kepanitiaan), serta susunan kolom formulir dinamis.
--   3. Menambahkan kolom `jawaban_tambahan` (JSONB) pada tabel
--      `public.oprec_pengurus` dan `public.pendaftaran_kepanitiaan`
--      agar jawaban dari pertanyaan tambahan admin tersimpan rapi.
--
-- Prasyarat: Tahap 28, Tahap 29, dan Tahap 30 sudah dijalankan (`public.is_admin()`).
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

-- 1. Tabel konfigurasi dinamis OPREC Pengurus & Kepanitiaan
create table if not exists public.pengaturan_rekrutmen_dinamis (
  kunci text primary key check (kunci in ('oprec', 'kepanitiaan')),
  aktif boolean not null default false,
  konfigurasi jsonb not null default '{}'::jsonb
    check (jsonb_typeof(konfigurasi) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.pengaturan_rekrutmen_dinamis enable row level security;

drop policy if exists "Publik baca pengaturan rekrutmen dinamis" on public.pengaturan_rekrutmen_dinamis;
create policy "Publik baca pengaturan rekrutmen dinamis"
  on public.pengaturan_rekrutmen_dinamis
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin kelola pengaturan rekrutmen dinamis" on public.pengaturan_rekrutmen_dinamis;
create policy "Admin kelola pengaturan rekrutmen dinamis"
  on public.pengaturan_rekrutmen_dinamis
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Nilai awal kosong & nonaktif (tidak mengarang isi organisasi)
insert into public.pengaturan_rekrutmen_dinamis (kunci, aktif, konfigurasi)
values
  ('oprec', false, '{}'::jsonb),
  ('kepanitiaan', false, '{}'::jsonb)
on conflict (kunci) do nothing;

-- 2. Kolom jawaban formulir dinamis (JSONB) pada OPREC & Kepanitiaan
--    Tabel `public.pendaftaran` (Anggota Baru) TIDAK diubah.
alter table public.oprec_pengurus
  add column if not exists jawaban_tambahan jsonb not null default '{}'::jsonb;

alter table public.pendaftaran_kepanitiaan
  add column if not exists jawaban_tambahan jsonb not null default '{}'::jsonb;

-- 3. Pastikan publik dapat mengirim pendaftaran OPREC & Kepanitiaan
--    hanya ketika status pada pengaturan dinamis bernilai aktif
--    dan jawaban_tambahan berbentuk objek JSON yang valid.
drop policy if exists "Publik kirim OPREC pengurus" on public.oprec_pengurus;
create policy "Publik kirim OPREC pengurus"
  on public.oprec_pengurus
  for insert
  to anon, authenticated
  with check (
    jsonb_typeof(coalesce(jawaban_tambahan, '{}'::jsonb)) = 'object'
    and exists (
      select 1
      from public.pengaturan_rekrutmen_dinamis p
      where p.kunci = 'oprec' and p.aktif = true
    )
  );

drop policy if exists "Publik kirim pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan;
create policy "Publik kirim pendaftaran kepanitiaan"
  on public.pendaftaran_kepanitiaan
  for insert
  to anon, authenticated
  with check (
    jsonb_typeof(coalesce(jawaban_tambahan, '{}'::jsonb)) = 'object'
    and exists (
      select 1
      from public.pengaturan_rekrutmen_dinamis p
      where p.kunci = 'kepanitiaan' and p.aktif = true
    )
  );

commit;
