-- Herkunft neuer Spieler (Instagram, YouTube, WhatsApp …) für Admin › Marketing
alter table public.profiles add column if not exists signup_src text;
create or replace function public.admin_src_stats()
 returns json language plpgsql stable security definer set search_path to '' as $function$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(json_object_agg(src, n), '{}'::json) from (select signup_src src, count(*) n from public.profiles where signup_src is not null group by signup_src) x);
end $function$;
revoke all on function public.admin_src_stats() from public, anon;
grant execute on function public.admin_src_stats() to authenticated;
