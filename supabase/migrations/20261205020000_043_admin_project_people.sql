-- Admin-Projektseite: Personen mit Accounts verknüpfen (Suche) und Affiliate-Zahlen je Person
create or replace function public.admin_user_search(q text)
 returns table(id uuid, display_name text, email text, created_at timestamptz)
 language plpgsql stable security definer set search_path to ''
as $$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return query select p.id, p.display_name, u.email::text, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(q, '') = '' or p.display_name ilike '%' || q || '%' or u.email ilike '%' || q || '%'
    order by p.display_name limit 12;
end $$;

create or replace function public.admin_affiliate_stats(ids uuid[])
 returns table(uid uuid, name text, invited int, valid int, rev_month_cents bigint, rev_total_cents bigint)
 language plpgsql stable security definer set search_path to ''
as $$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return query select x.id, p.display_name,
    (select count(*)::int from public.invites i where i.inviter = x.id),
    (select count(*)::int from public.invites i where i.inviter = x.id and i.confirmed),
    (select coalesce(sum(pu.amount_cents), 0)::bigint from public.purchases pu join public.invites i on i.invitee = pu.user_id where i.inviter = x.id and i.confirmed and pu.status = 'paid' and pu.created_at >= date_trunc('month', now())),
    (select coalesce(sum(pu.amount_cents), 0)::bigint from public.purchases pu join public.invites i on i.invitee = pu.user_id where i.inviter = x.id and i.confirmed and pu.status = 'paid')
  from unnest(ids) as x(id) left join public.profiles p on p.id = x.id;
end $$;

revoke all on function public.admin_user_search(text) from public, anon;
revoke all on function public.admin_affiliate_stats(uuid[]) from public, anon;
grant execute on function public.admin_user_search(text) to authenticated;
grant execute on function public.admin_affiliate_stats(uuid[]) to authenticated;
