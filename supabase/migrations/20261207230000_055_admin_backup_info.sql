-- Admin Code-Seite: wann und unter welchem Namen zuletzt die Spielstände gesichert wurden (Tabelle saves_backup, nur Admins)
create or replace function public.admin_backup_info()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r jsonb;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select jsonb_build_object('at', max(taken_at), 'label', (array_agg(label order by taken_at desc))[1], 'sets', count(distinct label), 'rows', count(*))
    into r from public.saves_backup;
  return r;
end $$;
revoke all on function public.admin_backup_info() from public, anon;
grant execute on function public.admin_backup_info() to authenticated;
