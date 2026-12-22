-- =========================================================
-- MIGRASI TAHAP 32: Sistem OPREC Terintegrasi
-- (Seleksi, Penempatan Akhir, Publikasi Hasil Aman, Jadwal,
--  Cegah Duplikat, Upload Dokumen Opsional, & Pelacakan Sync Google Sheets)
--
--   1. NON-DESTRUKTIF: seluruh tabel dan data lama (`pendaftaran`,
--      `oprec_pengurus`, `pendaftaran_kepanitiaan`,
--      `pengaturan_rekrutmen_dinamis`) tetap utuh.
--   2. Tabel `public.pendaftaran` (Anggota Baru) TIDAK disentuh.
--   3. TIDAK menyimpan kredensial Google / service account di database publik.
--      Rahasia Google Sheets disimpan khusus di Supabase Edge Function Secrets.
--   4. Publik hanya dapat melihat hasil yang telah dipublikasikan admin
--      melalui fungsi aman `public.cari_hasil_oprec()` tanpa data pribadi (PII).
--
-- Prasyarat: Tahap 28, 29, 30, dan 31 sudah dijalankan (`public.is_admin()`).
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

-- 1. Tambahan kolom jadwal, dokumen, duplikat, publikasi hasil, & status sync Sheets
--    pada tabel konfigurasi `public.pengaturan_rekrutmen_dinamis`
alter table public.pengaturan_rekrutmen_dinamis
  add column if not exists tanggal_buka timestamptz,
  add column if not exists tanggal_tutup timestamptz,
  add column if not exists cegah_duplikat boolean not null default true,
  add column if not exists izinkan_upload_dokumen boolean not null default false,
  add column if not exists pengumuman_terbit boolean not null default false,
  add column if not exists pengumuman_tanggal timestamptz,
  add column if not exists pengumuman_judul text,
  add column if not exists pengumuman_pesan text,
  add column if not exists pengumuman_tampil_kode boolean not null default true,
  add column if not exists sheets_sinkron_aktif boolean not null default false,
  add column if not exists sheets_terakhir_sinkron timestamptz;

-- 2. Tambahan kolom seleksi, penempatan akhir, catatan internal, publikasi,
--    dan pelacakan sinkronisasi Google Sheets pada `public.oprec_pengurus`
alter table public.oprec_pengurus
  add column if not exists alasan_memilih text,
  add column if not exists motivasi text,
  add column if not exists kompetensi text,
  add column if not exists penempatan_akhir text,
  add column if not exists jabatan_penempatan text,
  add column if not exists catatan_internal text,
  add column if not exists publikasi_status text not null default 'draft',
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid,
  add column if not exists sheets_sync_status text not null default 'menunggu',
  add column if not exists sheets_row_number integer,
  add column if not exists sheets_synced_at timestamptz,
  add column if not exists sheets_sync_error text,
  add column if not exists sheets_retry_count integer not null default 0;

-- 3. Tambahan kolom serupa pada `public.pendaftaran_kepanitiaan`
alter table public.pendaftaran_kepanitiaan
  add column if not exists alasan_memilih text,
  add column if not exists penempatan_akhir text,
  add column if not exists jabatan_penempatan text,
  add column if not exists catatan_internal text,
  add column if not exists publikasi_status text not null default 'draft',
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid,
  add column if not exists sheets_sync_status text not null default 'menunggu',
  add column if not exists sheets_row_number integer,
  add column if not exists sheets_synced_at timestamptz,
  add column if not exists sheets_sync_error text,
  add column if not exists sheets_retry_count integer not null default 0;

-- Constraint aman (hanya ditambahkan jika belum ada)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_oprec_publikasi_status') then
    alter table public.oprec_pengurus
      add constraint chk_oprec_publikasi_status check (publikasi_status in ('draft', 'terbit'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_oprec_sheets_sync_status') then
    alter table public.oprec_pengurus
      add constraint chk_oprec_sheets_sync_status check (sheets_sync_status in ('menunggu', 'tersinkron', 'gagal', 'nonaktif'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_panitia_publikasi_status') then
    alter table public.pendaftaran_kepanitiaan
      add constraint chk_panitia_publikasi_status check (publikasi_status in ('draft', 'terbit'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_panitia_sheets_sync_status') then
    alter table public.pendaftaran_kepanitiaan
      add constraint chk_panitia_sheets_sync_status check (sheets_sync_status in ('menunggu', 'tersinkron', 'gagal', 'nonaktif'));
  end if;
end $$;

-- Indeks untuk pencarian, pengurutan, publikasi hasil, dan antrean retry sync
create index if not exists idx_oprec_publikasi_status on public.oprec_pengurus (publikasi_status, status);
create index if not exists idx_oprec_sheets_sync on public.oprec_pengurus (sheets_sync_status, updated_at desc);
create index if not exists idx_oprec_nim_periode on public.oprec_pengurus (lower(nim), coalesce(periode, ''));

create index if not exists idx_panitia_publikasi_status on public.pendaftaran_kepanitiaan (publikasi_status, status);
create index if not exists idx_panitia_sheets_sync on public.pendaftaran_kepanitiaan (sheets_sync_status, updated_at desc);
create index if not exists idx_panitia_nim_kegiatan on public.pendaftaran_kepanitiaan (lower(nim), lower(kegiatan));

-- 4. Trigger otomatis pembaruan waktu `updated_at`
create or replace function public.set_updated_at_rekrutmen()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_oprec_updated_at on public.oprec_pengurus;
create trigger trg_oprec_updated_at
  before update on public.oprec_pengurus
  for each row execute function public.set_updated_at_rekrutmen();

drop trigger if exists trg_panitia_updated_at on public.pendaftaran_kepanitiaan;
create trigger trg_panitia_updated_at
  before update on public.pendaftaran_kepanitiaan
  for each row execute function public.set_updated_at_rekrutmen();

-- 5. Trigger pencegahan pendaftaran ganda (mengikuti pengaturan admin `cegah_duplikat`)
create or replace function public.cek_duplikat_oprec()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cegah boolean;
begin
  select coalesce(cegah_duplikat, true) into v_cegah
  from public.pengaturan_rekrutmen_dinamis
  where kunci = 'oprec';

  if coalesce(v_cegah, true) then
    if exists (
      select 1 from public.oprec_pengurus o
      where lower(btrim(o.nim)) = lower(btrim(new.nim))
        and coalesce(lower(btrim(o.periode)), '') = coalesce(lower(btrim(new.periode)), '')
    ) then
      raise exception 'NIM ini sudah terdaftar pada periode OPREC Pengurus yang sama.'
        using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_oprec_cek_duplikat on public.oprec_pengurus;
create trigger trg_oprec_cek_duplikat
  before insert on public.oprec_pengurus
  for each row execute function public.cek_duplikat_oprec();

create or replace function public.cek_duplikat_kepanitiaan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cegah boolean;
begin
  select coalesce(cegah_duplikat, true) into v_cegah
  from public.pengaturan_rekrutmen_dinamis
  where kunci = 'kepanitiaan';

  if coalesce(v_cegah, true) then
    if exists (
      select 1 from public.pendaftaran_kepanitiaan k
      where lower(btrim(k.nim)) = lower(btrim(new.nim))
        and lower(btrim(k.kegiatan)) = lower(btrim(new.kegiatan))
    ) then
      raise exception 'NIM ini sudah terdaftar pada kegiatan kepanitiaan yang sama.'
        using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_panitia_cek_duplikat on public.pendaftaran_kepanitiaan;
create trigger trg_panitia_cek_duplikat
  before insert on public.pendaftaran_kepanitiaan
  for each row execute function public.cek_duplikat_kepanitiaan();

-- 6. Perketat RLS INSERT publik: cek status aktif, rentang jadwal, format valid,
--    dan cegah pendaftar mengisi keputusan seleksi / penempatan / publikasi / catatan internal.
drop policy if exists "Publik bisa mengirim OPREC pengurus" on public.oprec_pengurus;
drop policy if exists "Publik kirim OPREC pengurus" on public.oprec_pengurus;
create policy "Publik kirim OPREC pengurus"
  on public.oprec_pengurus
  for insert
  to anon, authenticated
  with check (
    status in ('Belum Diseleksi', 'Menunggu')
    and publikasi_status = 'draft'
    and penempatan_akhir is null
    and jabatan_penempatan is null
    and catatan_admin is null
    and catatan_internal is null
    and char_length(btrim(nama)) between 2 and 100
    and nim ~ '^[A-Za-z0-9]{6,20}$'
    and no_wa ~ '^(\+62|62|0)8[0-9]{8,12}$'
    and email ~~ '%_@_%._%'
    and char_length(email) <= 254
    and char_length(btrim(bidang_utama)) between 2 and 120
    and char_length(btrim(rencana_kontribusi)) between 10 and 2000
    and (tautan_portofolio is null or tautan_portofolio ~ '^https?://')
    and jsonb_typeof(coalesce(jawaban_tambahan, '{}'::jsonb)) = 'object'
    and (dokumen_path is null or dokumen_path ~ '^oprec/[A-Za-z0-9._-]+$')
    and exists (
      select 1
      from public.pengaturan_rekrutmen_dinamis p
      where p.kunci = 'oprec'
        and p.aktif = true
        and (p.tanggal_buka is null or now() >= p.tanggal_buka)
        and (p.tanggal_tutup is null or now() <= p.tanggal_tutup)
    )
  );

drop policy if exists "Publik bisa mengirim pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan;
drop policy if exists "Publik kirim pendaftaran kepanitiaan" on public.pendaftaran_kepanitiaan;
create policy "Publik kirim pendaftaran kepanitiaan"
  on public.pendaftaran_kepanitiaan
  for insert
  to anon, authenticated
  with check (
    status in ('Belum Diseleksi', 'Menunggu')
    and publikasi_status = 'draft'
    and penempatan_akhir is null
    and jabatan_penempatan is null
    and catatan_admin is null
    and catatan_internal is null
    and char_length(btrim(kegiatan)) between 2 and 180
    and char_length(btrim(nama)) between 2 and 100
    and nim ~ '^[A-Za-z0-9]{6,20}$'
    and no_wa ~ '^(\+62|62|0)8[0-9]{8,12}$'
    and email ~~ '%_@_%._%'
    and char_length(email) <= 254
    and char_length(btrim(divisi_utama)) between 2 and 120
    and char_length(btrim(motivasi)) between 10 and 2000
    and jsonb_typeof(coalesce(jawaban_tambahan, '{}'::jsonb)) = 'object'
    and (dokumen_path is null or dokumen_path ~ '^panitia/[A-Za-z0-9._-]+$')
    and exists (
      select 1
      from public.pengaturan_rekrutmen_dinamis p
      where p.kunci = 'kepanitiaan'
        and p.aktif = true
        and (p.tanggal_buka is null or now() >= p.tanggal_buka)
        and (p.tanggal_tutup is null or now() <= p.tanggal_tutup)
    )
  );

-- 7. Izinkan publik mengunggah dokumen persyaratan HANYA bila diaktifkan admin
--    (tidak ada akses baca/ubah/hapus publik pada bucket privat `dokumen_rekrutmen`)
drop policy if exists "Publik unggah dokumen oprec saat diizinkan" on storage.objects;
create policy "Publik unggah dokumen oprec saat diizinkan"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'dokumen_rekrutmen'
    and (
      (
        name ~ '^oprec/[A-Za-z0-9._-]+$'
        and exists (
          select 1 from public.pengaturan_rekrutmen_dinamis p
          where p.kunci = 'oprec'
            and p.aktif = true
            and p.izinkan_upload_dokumen = true
            and (p.tanggal_buka is null or now() >= p.tanggal_buka)
            and (p.tanggal_tutup is null or now() <= p.tanggal_tutup)
        )
      )
      or (
        name ~ '^panitia/[A-Za-z0-9._-]+$'
        and exists (
          select 1 from public.pengaturan_rekrutmen_dinamis p
          where p.kunci = 'kepanitiaan'
            and p.aktif = true
            and p.izinkan_upload_dokumen = true
            and (p.tanggal_buka is null or now() >= p.tanggal_buka)
            and (p.tanggal_tutup is null or now() <= p.tanggal_tutup)
        )
      )
    )
  );

-- 8. Fungsi aman publik: metadata status publikasi pengumuman (tanpa data pendaftar)
create or replace function public.info_publikasi_oprec(p_jenis text)
returns table (
  jenis text,
  terbit boolean,
  judul text,
  pesan text,
  tanggal_pengumuman timestamptz,
  tampil_kode boolean,
  periode text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.kunci as jenis,
    (p.pengumuman_terbit = true and (p.pengumuman_tanggal is null or p.pengumuman_tanggal <= now())) as terbit,
    coalesce(nullif(btrim(p.pengumuman_judul), ''),
      case when p.kunci = 'oprec' then 'Pengumuman Hasil OPREC Pengurus HIMPALUBI'
           else 'Pengumuman Hasil Kepanitiaan HIMPALUBI' end) as judul,
    coalesce(p.pengumuman_pesan, '') as pesan,
    p.pengumuman_tanggal as tanggal_pengumuman,
    coalesce(p.pengumuman_tampil_kode, true) as tampil_kode,
    coalesce(p.konfigurasi->>'periode', '') as periode
  from public.pengaturan_rekrutmen_dinamis p
  where p.kunci = lower(btrim(coalesce(p_jenis, '')))
    and p.kunci in ('oprec', 'kepanitiaan');
$$;

grant execute on function public.info_publikasi_oprec(text) to anon, authenticated;

-- 9. Fungsi aman publik: pencarian hasil seleksi yang SUDAH DIPUBLIKASIKAN.
--    TIDAK PERNAH mengembalikan NIM, WA, email, jawaban formulir, dokumen,
--    catatan internal, nilai seleksi, ataupun pilihan awal pendaftar.
create or replace function public.cari_hasil_oprec(
  p_jenis text,
  p_kata text default '',
  p_status text default 'semua',
  p_kegiatan text default 'semua'
)
returns table (
  kode_referensi text,
  nama text,
  kegiatan text,
  periode text,
  status_hasil text,
  penempatan_akhir text,
  jabatan_penempatan text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_jenis text := lower(btrim(coalesce(p_jenis, '')));
  v_kata text := lower(btrim(coalesce(p_kata, '')));
  v_status text := lower(btrim(coalesce(p_status, 'semua')));
  v_kegiatan text := lower(btrim(coalesce(p_kegiatan, 'semua')));
  v_terbit boolean := false;
  v_tampil_kode boolean := true;
begin
  if v_jenis not in ('oprec', 'kepanitiaan') then
    return;
  end if;

  select
    (p.pengumuman_terbit = true and (p.pengumuman_tanggal is null or p.pengumuman_tanggal <= now())),
    coalesce(p.pengumuman_tampil_kode, true)
  into v_terbit, v_tampil_kode
  from public.pengaturan_rekrutmen_dinamis p
  where p.kunci = v_jenis;

  if not coalesce(v_terbit, false) then
    return;
  end if;

  if v_jenis = 'oprec' then
    return query
    select
      case when v_tampil_kode then o.kode_referensi else null::text end,
      o.nama,
      null::text as kegiatan,
      coalesce(o.periode, ''),
      case when lower(o.status) = 'ditolak' then 'Tidak Diterima' else o.status end as status_hasil,
      case when lower(o.status) = 'diterima' then coalesce(nullif(btrim(o.penempatan_akhir), ''), o.bidang_utama) else null::text end,
      case when lower(o.status) = 'diterima' then nullif(btrim(o.jabatan_penempatan), '') else null::text end
    from public.oprec_pengurus o
    where o.publikasi_status = 'terbit'
      and lower(o.status) in ('diterima', 'cadangan', 'tidak diterima', 'ditolak')
      and (
        v_kata = ''
        or lower(o.nama) like '%' || v_kata || '%'
        or (v_tampil_kode and lower(o.kode_referensi) like '%' || v_kata || '%')
      )
      and (
        v_status = 'semua' or v_status = ''
        or (case when lower(o.status) = 'ditolak' then 'tidak diterima' else lower(o.status) end) = v_status
      )
    order by
      case lower(o.status) when 'diterima' then 1 when 'cadangan' then 2 else 3 end,
      o.nama asc;
  else
    return query
    select
      case when v_tampil_kode then k.kode_referensi else null::text end,
      k.nama,
      k.kegiatan,
      coalesce(k.periode, ''),
      case when lower(k.status) = 'ditolak' then 'Tidak Diterima' else k.status end as status_hasil,
      case when lower(k.status) = 'diterima' then coalesce(nullif(btrim(k.penempatan_akhir), ''), k.divisi_utama) else null::text end,
      case when lower(k.status) = 'diterima' then nullif(btrim(k.jabatan_penempatan), '') else null::text end
    from public.pendaftaran_kepanitiaan k
    where k.publikasi_status = 'terbit'
      and lower(k.status) in ('diterima', 'cadangan', 'tidak diterima', 'ditolak')
      and (
        v_kata = ''
        or lower(k.nama) like '%' || v_kata || '%'
        or (v_tampil_kode and lower(k.kode_referensi) like '%' || v_kata || '%')
      )
      and (
        v_status = 'semua' or v_status = ''
        or (case when lower(k.status) = 'ditolak' then 'tidak diterima' else lower(k.status) end) = v_status
      )
      and (
        v_kegiatan = 'semua' or v_kegiatan = ''
        or lower(k.kegiatan) = v_kegiatan
      )
    order by
      k.kegiatan asc,
      case lower(k.status) when 'diterima' then 1 when 'cadangan' then 2 else 3 end,
      k.nama asc;
  end if;
end;
$$;

grant execute on function public.cari_hasil_oprec(text, text, text, text) to anon, authenticated;

commit;
