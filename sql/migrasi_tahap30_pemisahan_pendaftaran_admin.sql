-- =========================================================
-- MIGRASI TAHAP 30: Pemisahan Manajemen Pendaftaran Admin
--
--   1. NON-DESTRUKTIF: seluruh tabel dan data lama (`pendaftaran`,
--      `oprec_pengurus`, `pendaftaran_kepanitiaan`) tetap utuh.
--   2. Menambahkan kolom pelacakan seleksi, catatan admin, periode,
--      riwayat perubahan status (JSONB), dan path dokumen privat.
--   3. Menambahkan tabel audit log khusus pendaftaran
--      (`public.pendaftaran_audit_log`) yang hanya bisa diakses admin.
--   4. Menyiapkan bucket privat `dokumen_rekrutmen` untuk berkas
--      persyaratan OPREC Pengurus & Kepanitiaan (khusus admin).
--
-- Prasyarat: Tahap 28 & Tahap 29 sudah dijalankan (`public.is_admin()`).
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

-- 1. Pastikan tabel oprec_pengurus dan pendaftaran_kepanitiaan tersedia
--    (tidak menimpa bila sudah dibuat pada tahap 29)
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

-- 2. Tambahan kolom pelacakan pada Pendaftaran Anggota Baru (`public.pendaftaran`)
alter table public.pendaftaran
  add column if not exists periode text,
  add column if not exists verifikasi_admin text not null default 'Belum Diverifikasi',
  add column if not exists catatan_admin text,
  add column if not exists riwayat_status jsonb not null default '[]'::jsonb;

-- 3. Tambahan kolom seleksi pada OPREC Pengurus (`public.oprec_pengurus`)
alter table public.oprec_pengurus
  add column if not exists periode text,
  add column if not exists tahapan_seleksi text not null default 'Administrasi',
  add column if not exists status_administrasi text not null default 'Menunggu',
  add column if not exists status_wawancara text not null default 'Belum Dijadwalkan',
  add column if not exists nilai_seleksi numeric(5,2),
  add column if not exists catatan_admin text,
  add column if not exists dokumen_path text,
  add column if not exists riwayat_status jsonb not null default '[]'::jsonb;

-- 4. Tambahan kolom pengelolaan pada Pendaftaran Kepanitiaan (`public.pendaftaran_kepanitiaan`)
alter table public.pendaftaran_kepanitiaan
  add column if not exists periode text,
  add column if not exists catatan_admin text,
  add column if not exists dokumen_path text,
  add column if not exists riwayat_status jsonb not null default '[]'::jsonb;

-- 5. Indeks untuk pencarian & filter cepat per jenis, kegiatan, periode, dan status
create index if not exists idx_pendaftaran_status_created on public.pendaftaran (status, created_at desc);
create index if not exists idx_oprec_status_bidang on public.oprec_pengurus (status, bidang_utama, created_at desc);
create index if not exists idx_panitia_kegiatan_divisi_status on public.pendaftaran_kepanitiaan (kegiatan, divisi_utama, status, created_at desc);

-- 6. Pastikan RLS tetap ketat pada OPREC & Kepanitiaan (hanya admin kelola)
alter table public.oprec_pengurus enable row level security;
drop policy if exists "Admin kelola OPREC pengurus" on public.oprec_pengurus;
create policy "Admin kelola OPREC pengurus" on public.oprec_pengurus
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.pendaftaran_kepanitiaan enable row level security;
drop policy if exists "Admin kelola pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan;
create policy "Admin kelola pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Tabel audit log aktivitas pendaftaran (khusus admin)
create table if not exists public.pendaftaran_audit_log (
  id uuid primary key default gen_random_uuid(),
  jenis_pendaftaran text not null check (jenis_pendaftaran in ('anggota_baru', 'oprec_pengurus', 'kepanitiaan')),
  pendaftar_id text,
  nama_pendaftar text,
  aksi text not null,
  ringkasan text not null,
  admin_id uuid,
  admin_email text,
  waktu timestamptz not null default now()
);

create index if not exists idx_pendaftaran_audit_jenis_waktu
  on public.pendaftaran_audit_log (jenis_pendaftaran, waktu desc);

alter table public.pendaftaran_audit_log enable row level security;

drop policy if exists "Admin baca audit log pendaftaran" on public.pendaftaran_audit_log;
create policy "Admin baca audit log pendaftaran" on public.pendaftaran_audit_log
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin catat audit log pendaftaran" on public.pendaftaran_audit_log;
create policy "Admin catat audit log pendaftaran" on public.pendaftaran_audit_log
  for insert
  to authenticated
  with check (public.is_admin());

-- 8. Bucket privat dokumen persyaratan rekrutmen (OPREC & Kepanitiaan)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dokumen_rekrutmen',
  'dokumen_rekrutmen',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Admin kelola dokumen rekrutmen" on storage.objects;
create policy "Admin kelola dokumen rekrutmen" on storage.objects
  for all
  to authenticated
  using (bucket_id = 'dokumen_rekrutmen' and public.is_admin())
  with check (bucket_id = 'dokumen_rekrutmen' and public.is_admin());

commit;
