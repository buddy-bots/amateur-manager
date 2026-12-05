-- Admin-interne Daten (Projekt, Sicherheitsprüfung) nicht in der öffentlich lesbaren game_config
create table if not exists public.admin_store (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.admin_store enable row level security;
drop policy if exists admin_store_admin on public.admin_store;
create policy admin_store_admin on public.admin_store for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
revoke all on public.admin_store from anon;
insert into public.admin_store(key, value, updated_at)
  select key, value, now() from public.game_config where key = 'project'
  on conflict (key) do update set value = excluded.value, updated_at = now();
delete from public.game_config where key = 'project';
