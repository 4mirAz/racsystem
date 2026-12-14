-- Pembaikan PRD v2.20: rac_block_inactive_user dalam 20261214000100 merujuk new.user_id dan
-- new.requester_id dalam satu ungkapan. PL/pgSQL menyemak kedua-dua medan, jadi insert ke
-- reservations gagal (42703: record "new" has no field "user_id"). Baca medan melalui jsonb.
create or replace function public.rac_block_inactive_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_user_id uuid := coalesce(v_row ->> 'requester_id', v_row ->> 'user_id')::uuid;
begin
  if exists (select 1 from public.profiles where id = v_user_id and not is_active) then
    raise exception 'RAC_INACTIVE_USER';
  end if;
  return new;
end;
$$;

revoke execute on function public.rac_block_inactive_user() from public, anon, authenticated;
