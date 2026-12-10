-- Heutige Spiele (Admin-Dashboard): Stand wird einmal pro Tag um 12 Uhr (Berlin) festgehalten.
-- Anzeige = Spiele seit dem vorherigen 12-Uhr-Stand. Der Stand wird beim ersten Aufruf nach 12 Uhr gespeichert.
create table if not exists public.games_noon (day date primary key, games int not null default 0, at timestamptz not null default now());
alter table public.games_noon enable row level security;

create or replace function public.admin_games_today()
 returns json language plpgsql security definer set search_path to '' as $function$
declare g int; d date := ((now() at time zone 'Europe/Berlin') - interval '12 hours')::date; cur int; prv int;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select coalesce(sum(games), 0) into g from public.save_progress;
  insert into public.games_noon(day, games) values (d, g) on conflict (day) do nothing;
  select games into cur from public.games_noon where day = d;
  select games into prv from public.games_noon where day < d order by day desc limit 1;
  if prv is null then select games into prv from public.stats_daily where day < d order by day desc limit 1; end if;
  return json_build_object('total', g, 'last24', case when prv is null then null else greatest(0, cur - prv) end, 'since', d);
end $function$;
