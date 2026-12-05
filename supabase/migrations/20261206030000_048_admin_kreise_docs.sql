-- Admin: Kreise je Bundesland (für Partner & Koop) und privater Speicher für Belege
create or replace function public.admin_kreise()
 returns json language plpgsql stable security definer set search_path to '' as $f$
declare r json;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select json_object_agg(land, ks) into r from (
    select land, json_agg(kreis order by kreis) ks from (select distinct land, kreis from public.ligen_teams where aktiv and land is not null and kreis is not null and kreis <> '') d group by land) t;
  return coalesce(r, '{}'::json);
end $f$;
revoke all on function public.admin_kreise() from public, anon;
grant execute on function public.admin_kreise() to authenticated;

insert into storage.buckets (id, name, public) values ('admin-docs', 'admin-docs', false) on conflict (id) do update set public = false;
drop policy if exists admin_docs_all on storage.objects;
create policy admin_docs_all on storage.objects for all to authenticated
  using (bucket_id = 'admin-docs' and (select private.is_admin())) with check (bucket_id = 'admin-docs' and (select private.is_admin()));
