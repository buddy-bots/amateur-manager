-- Datenverkehr je Spieler und Monat (Aufrufe der Server-Funktion „game“ und gesendete Bytes), für Admin › Spieler
create table if not exists public.usage_user (user_id uuid not null, month text not null, calls bigint not null default 0, bytes bigint not null default 0, primary key (user_id, month));
alter table public.usage_user enable row level security;
revoke all on public.usage_user from anon, authenticated;

-- p: [{u: user_id, c: Aufrufe, b: Bytes}] – nur die Server-Funktion (service_role)
create or replace function public.usage_user_add(p jsonb) returns void language sql security definer set search_path = '' as $$
  insert into public.usage_user (user_id, month, calls, bytes)
  select (x->>'u')::uuid, to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM'), greatest((x->>'c')::bigint, 0), greatest((x->>'b')::bigint, 0)
  from jsonb_array_elements(p) x
  on conflict (user_id, month) do update set calls = public.usage_user.calls + excluded.calls, bytes = public.usage_user.bytes + excluded.bytes;
$$;
revoke all on function public.usage_user_add(jsonb) from public, anon, authenticated;
grant execute on function public.usage_user_add(jsonb) to service_role;

create or replace function public.admin_usage_user(p_month text default null) returns json language plpgsql stable security definer set search_path to '' as $$
declare m text := coalesce(p_month, to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM'));
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return (select json_build_object('month', m, 'users', count(*), 'calls', coalesce(sum(calls), 0), 'bytes', coalesce(sum(bytes), 0),
    'rows', coalesce(json_agg(json_build_object('id', user_id, 'calls', calls, 'bytes', bytes)), '[]'::json))
    from public.usage_user where month = m);
end $$;
revoke all on function public.admin_usage_user(text) from public, anon;
grant execute on function public.admin_usage_user(text) to authenticated;
