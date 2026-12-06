-- Zugangscodes: Ersteller (Account) mit ausgeben; bisherige Codes ohne Ersteller gehören dem bisherigen Admin
drop function if exists public.admin_keys();
create or replace function public.admin_keys()
 returns table(code text, note text, created_at timestamptz, used_at timestamptz, used_name text, used_email text, invited_by text, valid_until date, created_name text)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return query select k.code, k.note, k.created_at, k.used_at, p.display_name, u.email::text, ip.display_name, k.valid_until, cp.display_name
    from public.access_keys k
    left join public.profiles p on p.id = k.used_by
    left join auth.users u on u.id = k.used_by
    left join public.invites i on i.invitee = k.used_by
    left join public.profiles ip on ip.id = i.inviter
    left join public.profiles cp on cp.id = k.created_by
    order by (k.used_at is null) desc, k.created_at desc limit 1000;
end $function$;
revoke all on function public.admin_keys() from public, anon;
grant execute on function public.admin_keys() to authenticated;
