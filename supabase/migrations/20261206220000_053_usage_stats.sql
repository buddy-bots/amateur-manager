-- Eigene Nutzungszahlen für den Admin (Supabase gibt die Auslastung per Schlüssel nicht heraus).
-- Nur die Server-Funktion (service_role) darf sie abrufen bzw. Funktionsaufrufe zählen.
create table if not exists public.fn_calls (day date primary key, n bigint not null default 0);
alter table public.fn_calls enable row level security;
revoke all on public.fn_calls from anon, authenticated;

create or replace function public.fn_calls_add(p_n int) returns void language sql security definer set search_path = '' as $$
  insert into public.fn_calls (day, n) values ((now() at time zone 'Europe/Berlin')::date, greatest(p_n, 0))
  on conflict (day) do update set n = public.fn_calls.n + excluded.n;
$$;

create or replace function public.admin_usage_stats(p_since date) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'db_bytes', (select sum(pg_database_size(datname)) from pg_database),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'mau', (select count(distinct u) from (select id u from auth.users where last_sign_in_at >= p_since
             union select user_id from auth.sessions where coalesce(refreshed_at, updated_at) >= p_since) x),
    'fn_calls', (select coalesce(sum(n), 0) from public.fn_calls where day >= p_since),
    'fn_since', (select min(day) from public.fn_calls where day >= p_since)
  );
$$;
revoke all on function public.fn_calls_add(int) from public, anon, authenticated;
revoke all on function public.admin_usage_stats(date) from public, anon, authenticated;
grant execute on function public.fn_calls_add(int) to service_role;
grant execute on function public.admin_usage_stats(date) to service_role;
