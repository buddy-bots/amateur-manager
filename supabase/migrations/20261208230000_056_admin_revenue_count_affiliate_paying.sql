-- Einnahmen je Quelle mit Anzahl Verkäufe; Affiliates mit Käufen (für die Sales-Provision)
create or replace function public.admin_overview()
 returns json language plpgsql stable security definer set search_path to '' as $function$
declare r json;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select json_build_object(
    'users_total', (select count(*) from public.profiles),
    'online_now', (select count(*) from public.profiles where last_seen_at > now() - interval '5 minutes'),
    'peak_online', (select value from public.stats where key = 'peak_online'),
    'saves_total', (select count(*) from public.saves),
    'saves_active', (select count(*) from public.saves where updated_at > now() - interval '30 days'),
    'tickets_open', (select count(*) from public.feedback_tickets where answer is null),
    'revenue_cents', (select json_object_agg(mode, total) from (select mode, sum(amount_cents) total from public.purchases where status='paid' group by mode) t),
    'revenue_count', (select json_object_agg(mode, n) from (select mode, count(*) n from public.purchases where status='paid' group by mode) t),
    'revenue_by_month', (select json_object_agg(ym, total) from (select to_char(created_at, 'YYYY-MM') ym, sum(amount_cents) total from public.purchases where status='paid' group by 1) t),
    'revenue_month_cents', (select coalesce(sum(amount_cents),0) from public.purchases where status='paid' and created_at >= date_trunc('month', now())),
    'logins_14d', (select json_agg(json_build_object('day', d::date, 'n', (select count(*) from public.daily_logins l where l.day = d::date)) order by d) from generate_series(current_date - 13, current_date, interval '1 day') d),
    'feedback_recent', (select json_agg(x) from (select ticket_no, left(message, 80) as message, created_at, answer is not null as answered from public.feedback_tickets order by created_at desc limit 3) x)
  ) into r;
  return r;
end $function$;

drop function if exists public.admin_affiliate_stats(uuid[]);
create function public.admin_affiliate_stats(ids uuid[])
 returns table(uid uuid, name text, invited integer, valid integer, paying integer, rev_month_cents bigint, rev_total_cents bigint)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return query select x.id, p.display_name,
    (select count(*)::int from public.invites i where i.inviter = x.id),
    (select count(*)::int from public.invites i where i.inviter = x.id and i.confirmed),
    (select count(distinct i.invitee)::int from public.invites i join public.purchases pu on pu.user_id = i.invitee and pu.status = 'paid' where i.inviter = x.id and i.confirmed),
    (select coalesce(sum(pu.amount_cents), 0)::bigint from public.purchases pu join public.invites i on i.invitee = pu.user_id where i.inviter = x.id and i.confirmed and pu.status = 'paid' and pu.created_at >= date_trunc('month', now())),
    (select coalesce(sum(pu.amount_cents), 0)::bigint from public.purchases pu join public.invites i on i.invitee = pu.user_id where i.inviter = x.id and i.confirmed and pu.status = 'paid')
  from unnest(ids) as x(id) left join public.profiles p on p.id = x.id;
end $function$;
revoke all on function public.admin_affiliate_stats(uuid[]) from public, anon;
grant execute on function public.admin_affiliate_stats(uuid[]) to authenticated;

-- Alle Vereine im Spiel (eine Zeile je Verein, ohne 2./3. Mannschaft) für die Vereins-Lizenzen
create or replace function public.admin_vereine()
 returns json language plpgsql stable security definer set search_path to '' as $function$
declare r json;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select json_agg(json_build_array(v.verein_id, v.name, v.land, v.kreis) order by v.land, v.kreis, v.name) into r from (
    select verein_id,
      (array_agg(regexp_replace(name, '\s+(II|III|IV|V|2|3|4|5)$', '') order by length(name)))[1] as name,
      (array_agg(land) filter (where land is not null))[1] as land,
      (array_agg(kreis) filter (where kreis is not null and kreis <> ''))[1] as kreis
    from public.ligen_teams where aktiv and verein_id is not null group by verein_id) v;
  return coalesce(r, '[]'::json);
end $function$;
revoke all on function public.admin_vereine() from public, anon;
grant execute on function public.admin_vereine() to authenticated;
