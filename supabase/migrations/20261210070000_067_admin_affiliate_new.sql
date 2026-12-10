-- Neue Spieler, die über einen Sales-Team-Affiliate gültig (bestätigt) eingeladen wurden
create or replace function public.admin_affiliate_new(ids uuid[])
 returns table(uid uuid, name text, inviter uuid, inviter_name text, created_at timestamptz)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return query select i.invitee, p.display_name, i.inviter, q.display_name, i.created_at
    from public.invites i
    left join public.profiles p on p.id = i.invitee
    left join public.profiles q on q.id = i.inviter
    where i.confirmed and i.inviter = any(ids)
    order by i.created_at desc limit 30;
end $function$;
revoke all on function public.admin_affiliate_new(uuid[]) from public, anon;
grant execute on function public.admin_affiliate_new(uuid[]) to authenticated;
