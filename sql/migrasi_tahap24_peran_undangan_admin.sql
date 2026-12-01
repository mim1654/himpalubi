-- =========================================================
-- MIGRASI TAHAP 24 — Peran Undangan Admin Utama
-- Aman dijalankan berulang kali di database yang sudah berjalan.
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

alter table public.admin_undangan
  add column if not exists peran text not null default 'admin';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'admin_undangan_peran_check'
      and conrelid = 'public.admin_undangan'::regclass
  ) then
    alter table public.admin_undangan
      add constraint admin_undangan_peran_check check (peran in ('admin', 'utama'));
  end if;
end $$;

create or replace function public.cek_undangan_admin() returns trigger
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_kode text;
  v_peran text;
begin
  select kode, coalesce(peran, 'admin') into v_kode, v_peran
  from admin_undangan
  where lower(email) = lower(new.email);

  if v_kode is not null
     and lower(v_kode) = lower(btrim(coalesce(new.raw_user_meta_data ->> 'kode_undangan', ''))) then

    if v_peran not in ('admin', 'utama') then
      v_peran := 'admin';
    end if;

    insert into admin_users (id, email, peran) values (new.id, new.email, v_peran)
    on conflict (id) do nothing;

    delete from admin_undangan where lower(email) = lower(new.email);

    -- Email dianggap terkonfirmasi HANYA untuk pendaftar dengan kode yang benar.
    update auth.users set email_confirmed_at = now()
    where id = new.id and email_confirmed_at is null;
  end if;

  return new;
end;
$$;
