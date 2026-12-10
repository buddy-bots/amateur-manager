-- Namen der gerade online befindlichen Spieler für die Aktivität-Box im Admin-Dashboard
create or replace function public.admin_overview()
 returns json language plpgsql stable security definer set search_path to '' as $function$
declare r json;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select json_build_object(
    'users_total', (select count(*) from public.profiles),
    'online_now', (select count(*) from public.profiles where last_seen_at > now() - interval '5 minutes'),
    'online_names', (select coalesce(json_agg(n), '[]'::json) from (select display_name n from public.profiles where last_seen_at > now() - interval '5 minutes' order by last_seen_at desc limit 30) t),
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
