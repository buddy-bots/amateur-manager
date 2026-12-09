-- WhatsApp = alle über einen Affiliate-Link geworbenen Spieler (geteilt wird fast immer per WhatsApp)
create or replace function public.admin_src_stats()
 returns json language plpgsql stable security definer set search_path to '' as $function$
declare r jsonb;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select coalesce(jsonb_object_agg(src, n), '{}'::jsonb) into r from (select signup_src src, count(*) n from public.profiles where signup_src is not null and signup_src <> 'whatsapp' group by signup_src) x;
  return (r || jsonb_build_object('whatsapp', (select count(*) from public.invites)))::json;
end $function$;
