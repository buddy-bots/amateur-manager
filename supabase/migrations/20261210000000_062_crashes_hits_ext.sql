-- Spielabstürze (Fehler im Spiel), Klicks auf Plattform-Links, Tages-Stände für „+ in 7 Tagen“ und Liga-Auswertungen für Admin › Spieler
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(),
  msg text not null check (length(msg) <= 300),
  src text check (length(src) <= 200),
  ver text check (length(ver) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists client_errors_at on public.client_errors(created_at);
alter table public.client_errors enable row level security;
create policy client_errors_ins on public.client_errors for insert to anon, authenticated with check (user_id is null or user_id = (select auth.uid()));
grant insert on public.client_errors to anon, authenticated;

create table if not exists public.src_hits (
  id bigint generated always as identity primary key,
  src text not null check (src in ('instagram', 'youtube', 'whatsapp', 'tiktok', 'facebook', 'discord')),
  created_at timestamptz not null default now()
);
create index if not exists src_hits_src on public.src_hits(src);
alter table public.src_hits enable row level security;
create policy src_hits_ins on public.src_hits for insert to anon, authenticated with check (true);
grant insert on public.src_hits to anon, authenticated;

create table if not exists public.stats_daily (day date primary key, games int not null default 0, seasons int not null default 0);
alter table public.stats_daily enable row level security;

create or replace function public.admin_src_stats()
 returns json language plpgsql security definer set search_path to '' as $function$
declare r jsonb; h jsonb;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select coalesce(jsonb_object_agg(src, n), '{}'::jsonb) into r from (select signup_src src, count(*) n from public.profiles where signup_src is not null and signup_src <> 'whatsapp' group by signup_src) x;
  select coalesce(jsonb_object_agg(src, n), '{}'::jsonb) into h from (select src, count(*) n from public.src_hits group by src) y;
  return (r || jsonb_build_object('whatsapp', (select count(*) from public.invites), 'hits', h))::json;
end $function$;

create or replace function public.admin_players_ext(p_days int default 7)
 returns json language plpgsql security definer set search_path to '' as $function$
declare g int; s int; r json; d int := greatest(1, least(coalesce(p_days, 7), 400));
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select coalesce(sum(games), 0), coalesce(sum(seasons), 0) into g, s from public.save_progress;
  insert into public.stats_daily(day, games, seasons) values ((now() at time zone 'Europe/Berlin')::date, g, s) on conflict (day) do update set games = excluded.games, seasons = excluded.seasons;
  with b as (select * from public.stats_daily where day <= (now() at time zone 'Europe/Berlin')::date - 7 order by day desc limit 1),
  b0 as (select * from public.stats_daily order by day asc limit 1),
  sv as (select (s.state->>'lvl')::int lvl,
      coalesce((s.state->>'wins')::numeric, 0) w, coalesce((s.state->>'wins')::numeric, 0) + coalesce((s.state->>'draws')::numeric, 0) + coalesce((s.state->>'losses')::numeric, 0) n,
      coalesce((s.state->>'cash')::numeric, 0) cash, coalesce((s.state->'priv'->>'cash')::numeric, 0) priv, coalesce((s.state->>'follow')::numeric, 0) fol, coalesce((s.state->>'days')::numeric, 0) days,
      (select min(i) from jsonb_array_elements(coalesce(s.state->'hist', '[]'::jsonb)) with ordinality e(h, i) where coalesce((h->>'cash')::numeric, 0) >= 1000000) cm,
      (select min(i) from jsonb_array_elements(coalesce(s.state->'hist', '[]'::jsonb)) with ordinality e(h, i) where coalesce((h->>'fol')::numeric, 0) >= 10000) fm
    from public.saves s where s.state ? 'lvl'),
  mo as (select lvl, w, n, cash, priv, fol,
      case when cm is not null then cm * 12 when cash >= 1000000 then days / 30.4 end m_cash,
      case when priv >= 1000000 then days / 30.4 end m_priv,
      case when fm is not null then fm * 12 when fol >= 10000 then days / 30.4 end m_fol from sv)
  select json_build_object(
    'games', g, 'seasons', s,
    'games7', g - coalesce((select games from b), (select games from b0), g), 'seasons7', s - coalesce((select seasons from b), (select seasons from b0), s),
    'since', coalesce((select day from b), (select day from b0)),
    'crashes', (select json_agg(json_build_array(x::date, (select count(*) from public.client_errors c where (c.created_at at time zone 'Europe/Berlin')::date = x::date)) order by x) from generate_series((now() at time zone 'Europe/Berlin')::date - (d - 1), (now() at time zone 'Europe/Berlin')::date, interval '1 day') x),
    'crash_top', (select coalesce(json_agg(t), '[]'::json) from (select msg, count(*) n from public.client_errors where created_at > now() - make_interval(days => d) group by msg order by n desc limit 5) t),
    'win', (select round(sum(w) / nullif(sum(n), 0) * 100, 1) from mo),
    'm_cash', (select round(avg(m_cash), 1) from mo), 'm_priv', (select round(avg(m_priv), 1) from mo), 'm_fol', (select round(avg(m_fol), 1) from mo),
    'fol', (select round(avg(fol)) from mo), 'cash', (select round(avg(cash)) from mo), 'priv', (select round(avg(priv)) from mo),
    'lv', (select coalesce(json_object_agg(lvl, json_build_object('n', cnt, 'win', win, 'cash', cash, 'priv', priv, 'fol', fol)), '{}'::json) from (select lvl, count(*) cnt, round(sum(w) / nullif(sum(n), 0) * 100, 1) win, round(avg(cash)) cash, round(avg(priv)) priv, round(avg(fol)) fol from mo where lvl is not null group by lvl) q)
  ) into r;
  return r;
end $function$;
revoke all on function public.admin_players_ext(int) from public, anon;
grant execute on function public.admin_players_ext(int) to authenticated;
