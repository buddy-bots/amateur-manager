-- Umfragen im Entwickler-Chat (Call Up): Freitext- oder Bausteinfrage, Antworten je Spieler einmal
create table if not exists public.dev_polls (
  id bigint generated always as identity primary key,
  question text not null check (length(question) between 3 and 300),
  kind text not null default 'text' check (kind in ('text', 'choice')),
  options jsonb not null default '[]'::jsonb,
  target text not null default 'callup' check (target in ('callup', 'discord')),
  closed boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.dev_poll_answers (
  poll_id bigint not null references public.dev_polls(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  answer text not null check (length(answer) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);
create index if not exists dev_poll_answers_user on public.dev_poll_answers(user_id);
alter table public.dev_polls enable row level security;
alter table public.dev_poll_answers enable row level security;
-- Spieler sehen offene Call-Up-Umfragen, Admins alles
create policy dev_polls_read on public.dev_polls for select to authenticated using ((target = 'callup' and not closed) or (select private.is_admin()));
create policy dev_polls_admin on public.dev_polls for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
-- eigene Antwort einmal abgeben und lesen; Admins lesen alle
create policy dev_poll_answers_ins on public.dev_poll_answers for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.dev_polls p where p.id = poll_id and p.target = 'callup' and not p.closed));
create policy dev_poll_answers_read on public.dev_poll_answers for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
grant select, insert, update, delete on public.dev_polls to authenticated;
grant select, insert on public.dev_poll_answers to authenticated;
