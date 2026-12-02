-- =========================================================
-- MIGRASI TAHAP 25 — Penguatan RLS, ACL, dan Aktivasi Google OAuth Admin
--
--   1. Tutup celah baca kolom `nim` di tabel `anggota` bagi akun
--      `authenticated` non-admin (mis. pengguna Google yang belum terdaftar
--      di `admin_users`). Anon tetap dibatasi hanya kolom publik (tanpa `nim`),
--      admin (`is_admin()`) tetap membaca seluruh kolom.
--   2. Terapkan prinsip hak minimum (least-privilege ACL) pada tabel & fungsi publik
--      agar `anon` dan `authenticated` tidak memegang TRUNCATE/TRIGGER/REFERENCES
--      atau hak tulis berlebih di luar RLS.
--   3. Tambah RPC `aktivasi_admin_google(p_kode text)` agar admin yang diundang
--      dan masuk memakai akun Google tetap wajib memasukkan kode undangan valid
--      yang cocok dengan email Google terverifikasi.
--
-- Aman dijalankan berulang kali. Pembatalan: sql/rollback_tahap25.sql
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

-- 1. Lindungi kolom sensitif `anggota.nim` dari user `authenticated` non-admin
drop policy if exists "Publik bisa lihat anggota" on public.anggota;
create policy "Publik bisa lihat anggota" on public.anggota
  for select using (auth.role() = 'anon' or public.is_admin());

-- 2. Terapkan hak minimum (least-privilege ACL) pada tabel lama
revoke all on table public.admin_activity_log from anon, authenticated;
grant select on table public.admin_activity_log to authenticated;

revoke all on table public.admin_undangan from anon, authenticated;
grant select, insert, update, delete on table public.admin_undangan to authenticated;

revoke all on table public.admin_users from anon, authenticated;
grant select, update, delete on table public.admin_users to authenticated;

revoke all on table public.anggota from anon, authenticated;
grant select (id, nama, jabatan, angkatan, foto_url, status, kategori, divisi, urutan)
  on table public.anggota to anon;
grant select, insert, update, delete on table public.anggota to authenticated;

revoke all on table public.aspirasi from anon, authenticated;
grant insert on table public.aspirasi to anon;
grant select, update, delete on table public.aspirasi to authenticated;

revoke all on table public.pendaftaran from anon, authenticated;
grant insert on table public.pendaftaran to anon;
grant select, update, delete on table public.pendaftaran to authenticated;

revoke all on table public.berita from anon, authenticated;
grant select on table public.berita to anon;
grant select, insert, update, delete on table public.berita to authenticated;

revoke all on table public.faq from anon, authenticated;
grant select on table public.faq to anon;
grant select, insert, update, delete on table public.faq to authenticated;

revoke all on table public.galeri from anon, authenticated;
grant select on table public.galeri to anon;
grant select, insert, update, delete on table public.galeri to authenticated;

revoke all on table public.program_kerja from anon, authenticated;
grant select on table public.program_kerja to anon;
grant select, insert, update, delete on table public.program_kerja to authenticated;

revoke all on table public.testimoni from anon, authenticated;
grant select on table public.testimoni to anon;
grant select, insert, update, delete on table public.testimoni to authenticated;

revoke all on table public.pengaturan from anon, authenticated;
grant select on table public.pengaturan to anon;
grant select, update on table public.pengaturan to authenticated;

-- Batasi eksekusi fungsi pemicu internal
revoke all on function public.cek_undangan_admin() from public, anon, authenticated;
revoke all on function public.batasi_kiriman_publik() from public, anon, authenticated;

-- 3. RPC aktivasi admin via akun Google terverifikasi + kode undangan
create or replace function public.aktivasi_admin_google(p_kode text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_kode text;
  v_peran text;
begin
  if v_uid is null then
    return jsonb_build_object('sukses', false, 'pesan', 'Sesi Google tidak ditemukan. Silakan ulangi proses masuk.');
  end if;

  select email, email_confirmed_at
    into v_email, v_confirmed
  from auth.users
  where id = v_uid;

  if v_email is null or v_confirmed is null then
    return jsonb_build_object('sukses', false, 'pesan', 'Email akun Google belum terverifikasi.');
  end if;

  if exists (select 1 from public.admin_users where id = v_uid) then
    return jsonb_build_object('sukses', true, 'sudah_aktif', true);
  end if;

  select kode, coalesce(peran, 'admin')
    into v_kode, v_peran
  from public.admin_undangan
  where lower(email) = lower(v_email);

  if v_kode is null or lower(v_kode) <> lower(btrim(coalesce(p_kode, ''))) then
    return jsonb_build_object('sukses', false, 'pesan', 'Email Google ini tidak memiliki undangan aktif atau kode undangan salah.');
  end if;

  if v_peran not in ('admin', 'utama') then
    v_peran := 'admin';
  end if;

  insert into public.admin_users (id, email, peran)
  values (v_uid, v_email, v_peran)
  on conflict (id) do nothing;

  delete from public.admin_undangan
  where lower(email) = lower(v_email);

  return jsonb_build_object('sukses', true, 'peran', v_peran);
end;
$$;

revoke all on function public.aktivasi_admin_google(text) from public, anon;
grant execute on function public.aktivasi_admin_google(text) to authenticated;

commit;
