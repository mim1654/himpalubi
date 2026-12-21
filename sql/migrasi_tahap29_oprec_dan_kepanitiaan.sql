-- =========================================================
-- MIGRASI TAHAP 29 (OPSIONAL): Tabel OPREC Pengurus & Pendaftaran Kepanitiaan
--
--   1. Terpisah sepenuhnya dari tabel `public.pendaftaran` (Pendaftaran Anggota Baru).
--   2. Aman dijalankan kapan saja saat pengurus siap menampung kiriman langsung ke Supabase.
--   3. RLS ketat: publik hanya boleh INSERT data valid; hanya admin (`public.is_admin()`)
--      yang boleh SELECT, UPDATE, atau DELETE data pendaftar.
--
-- Prasyarat: fungsi `public.is_admin()` sudah tersedia (tahap 11).
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

create table if not exists public.oprec_pengurus (
  id uuid primary key default gen_random_uuid(),
  kode_referensi text not null unique,
  nama text not null,
  nim text not null,
  program_studi text not null,
  angkatan text not null,
  no_wa text not null,
  email text not null,
  bidang_utama text not null,
  bidang_cadangan text,
  pengalaman text,
  tautan_portofolio text,
  rencana_kontribusi text not null,
  status text not null default 'Menunggu',
  created_at timestamptz not null default now()
);

alter table public.oprec_pengurus enable row level security;

drop policy if exists "Publik bisa mengirim OPREC pengurus" on public.oprec_pengurus;
create policy "Publik bisa mengirim OPREC pengurus" on public.oprec_pengurus
  for insert
  to anon, authenticated
  with check (
    status = 'Menunggu'
    and char_length(btrim(nama)) between 2 and 100
    and nim ~ '^[A-Za-z0-9]{6,20}$'
    and no_wa ~ '^(\+62|62|0)8[0-9]{8,12}$'
    and email ~~ '%_@_%._%'
    and char_length(email) <= 254
    and char_length(btrim(bidang_utama)) between 2 and 120
    and char_length(btrim(rencana_kontribusi)) between 15 and 2000
    and (tautan_portofolio is null or tautan_portofolio ~ '^https?://')
  );

drop policy if exists "Admin kelola OPREC pengurus" on public.oprec_pengurus;
create policy "Admin kelola OPREC pengurus" on public.oprec_pengurus
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.pendaftaran_kepanitiaan (
  id uuid primary key default gen_random_uuid(),
  kode_referensi text not null unique,
  kegiatan text not null,
  nama text not null,
  nim text not null,
  program_studi text not null,
  angkatan text not null,
  no_wa text not null,
  email text not null,
  divisi_utama text not null,
  divisi_cadangan text,
  pengalaman text,
  ketersediaan text,
  catatan_aksesibilitas text,
  motivasi text not null,
  status text not null default 'Menunggu',
  created_at timestamptz not null default now()
);

alter table public.pendaftaran_kepanitiaan enable row level security;

drop policy if exists "Publik bisa mengirim pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan;
create policy "Publik bisa mengirim pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan
  for insert
  to anon, authenticated
  with check (
    status = 'Menunggu'
    and char_length(btrim(kegiatan)) between 2 and 180
    and char_length(btrim(nama)) between 2 and 100
    and nim ~ '^[A-Za-z0-9]{6,20}$'
    and no_wa ~ '^(\+62|62|0)8[0-9]{8,12}$'
    and email ~~ '%_@_%._%'
    and char_length(email) <= 254
    and char_length(btrim(divisi_utama)) between 2 and 120
    and char_length(btrim(motivasi)) between 15 and 2000
  );

drop policy if exists "Admin kelola pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan;
create policy "Admin kelola pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

commit;
