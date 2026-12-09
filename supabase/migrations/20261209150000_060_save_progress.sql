-- Gespielte Spiele/Saisons je Spielstand dauerhaft merken (auch wenn ein Spielstand durch ein neues Spiel ersetzt wird)
create table if not exists public.save_progress (
  gkey text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  games int not null default 0,
  seasons int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists save_progress_user on public.save_progress(user_id);
alter table public.save_progress enable row level security; -- nur über Admin-Funktionen lesbar
create or replace function private.save_progress_track() returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  insert into public.save_progress(gkey, user_id, games, seasons)
  values (new.user_id::text || ':' || coalesce(new.state->>'salt', new.id::text), new.user_id, coalesce((new.state->>'wins')::int, 0) + coalesce((new.state->>'draws')::int, 0) + coalesce((new.state->>'losses')::int, 0), jsonb_array_length(coalesce(new.state->'hist', '[]'::jsonb)))
  on conflict (gkey) do update set games = greatest(public.save_progress.games, excluded.games), seasons = greatest(public.save_progress.seasons, excluded.seasons), updated_at = now();
  return new;
exception when others then return new; -- Zählen darf das Speichern nie verhindern
end $f$;
drop trigger if exists save_progress_track on public.saves;
create trigger save_progress_track after insert or update of summary, state on public.saves for each row execute function private.save_progress_track();
-- Bestand: aktuelle Spielstände und alle Sicherungen
insert into public.save_progress(gkey, user_id, games, seasons)
select gkey, user_id, max(g), max(s) from (
  select user_id, user_id::text || ':' || coalesce(state->>'salt', id::text) gkey, coalesce((state->>'wins')::int, 0) + coalesce((state->>'draws')::int, 0) + coalesce((state->>'losses')::int, 0) g, jsonb_array_length(coalesce(state->'hist', '[]'::jsonb)) s from public.saves
  union all
  select b.user_id, b.user_id::text || ':' || coalesce(b.state->>'salt', 'b'), coalesce((b.state->>'wins')::int, 0) + coalesce((b.state->>'draws')::int, 0) + coalesce((b.state->>'losses')::int, 0), jsonb_array_length(coalesce(b.state->'hist', '[]'::jsonb)) from public.saves_backup b where b.state->>'salt' is not null
) x where exists (select 1 from auth.users u where u.id = x.user_id) group by gkey, user_id
on conflict (gkey) do update set games = greatest(public.save_progress.games, excluded.games), seasons = greatest(public.save_progress.seasons, excluded.seasons);
-- Admin › Spieler: Fortschritt und Spiele je Rolle aus dem dauerhaften Zähler
create or replace function public.admin_players_stats()
 returns json language plpgsql stable security definer set search_path to '' as $function$
declare r json;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  with p as (select id, (created_at at time zone 'Europe/Berlin') t from public.profiles),
  g as (select user_id, sum(games) games, sum(seasons) seasons from public.save_progress group by user_id),
  d as (select x::date d from generate_series((now() at time zone 'Europe/Berlin')::date - 29, (now() at time zone 'Europe/Berlin')::date, interval '1 day') x),
  m as (select x::date m from generate_series(date_trunc('month', now() at time zone 'Europe/Berlin') - interval '11 months', date_trunc('month', now() at time zone 'Europe/Berlin'), interval '1 month') x)
  select json_build_object(
    'total', (select count(*) from p),
    'd30', (select json_agg(json_build_array(d.d, (select count(*) from p where p.t::date = d.d), (select count(*) from p where p.t::date <= d.d)) order by d.d) from d),
    'm12', (select json_agg(json_build_array(m.m, (select count(*) from p where date_trunc('month', p.t)::date = m.m), (select count(*) from p where p.t < m.m + interval '1 month')) order by m.m) from m),
    'games', (select coalesce(sum(games), 0) from g),
    'seasons', (select coalesce(sum(seasons), 0) from g),
    'roles', (select coalesce(json_agg(json_build_object('id', pr.id, 'name', pr.display_name, 'devmode', coalesce(f.devmode, false), 'tester', coalesce(f.tester, false), 'admin', pr.is_admin, 'games', coalesce(g.games, 0)) order by coalesce(g.games, 0) desc, pr.display_name), '[]'::json)
      from public.profiles pr left join public.team_flags f on f.user_id = pr.id left join g on g.user_id = pr.id where f.devmode or f.tester or pr.is_admin)
  ) into r;
  return r;
end $function$;
-- Admin-Freischaltung durch Admins (Rollen auf der Seite Spieler)
create or replace function public.admin_set_admin(p_user uuid, p_on boolean)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  if p_user = auth.uid() and not p_on then raise exception 'Du kannst dir die Admin-Rechte nicht selbst entziehen.'; end if;
  update public.profiles set is_admin = p_on where id = p_user;
end $function$;
revoke all on function public.admin_set_admin(uuid, boolean) from public, anon;
grant execute on function public.admin_set_admin(uuid, boolean) to authenticated;
