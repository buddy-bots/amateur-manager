-- Admin › Spieler: Spielerentwicklung (30 Tage / 12 Monate), Fortschritt (Spiele, Saisons) und Rollen mit gespielten Spielen
create or replace function public.admin_players_stats()
 returns json language plpgsql stable security definer set search_path to '' as $function$
declare r json;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  with p as (select id, (created_at at time zone 'Europe/Berlin') t from public.profiles),
  g as (select user_id, sum(coalesce((summary->>'games')::int, 0)) games, sum(jsonb_array_length(coalesce(state->'hist', '[]'::jsonb))) seasons from public.saves group by user_id),
  d as (select x::date d from generate_series((now() at time zone 'Europe/Berlin')::date - 29, (now() at time zone 'Europe/Berlin')::date, interval '1 day') x),
  m as (select x::date m from generate_series(date_trunc('month', now() at time zone 'Europe/Berlin') - interval '11 months', date_trunc('month', now() at time zone 'Europe/Berlin'), interval '1 month') x)
  select json_build_object(
    'total', (select count(*) from p),
    'd30', (select json_agg(json_build_array(d.d, (select count(*) from p where p.t::date = d.d), (select count(*) from p where p.t::date <= d.d)) order by d.d) from d),
    'm12', (select json_agg(json_build_array(m.m, (select count(*) from p where date_trunc('month', p.t)::date = m.m), (select count(*) from p where p.t < m.m + interval '1 month')) order by m.m) from m),
    'games', (select coalesce(sum(games), 0) from g),
    'seasons', (select coalesce(sum(seasons), 0) from g),
    'roles', (select coalesce(json_agg(json_build_object('id', f.user_id, 'name', pr.display_name, 'devmode', f.devmode, 'tester', f.tester, 'games', coalesce(g.games, 0)) order by pr.display_name), '[]'::json)
      from public.team_flags f join public.profiles pr on pr.id = f.user_id left join g on g.user_id = f.user_id where f.devmode or f.tester)
  ) into r;
  return r;
end $function$;
revoke all on function public.admin_players_stats() from public, anon;
grant execute on function public.admin_players_stats() to authenticated;
