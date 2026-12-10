-- Claude-Fenster im Admin: Notizen, Mails an den Inhaber, Aufträge an Claude (GitHub-Lauf) mit Antwort. Zugriff nur über die Server-Funktion (service role).
create table if not exists public.claude_items (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('draft','mail','claude')),
  text text not null default '',
  mode text check (mode in ('direct','clarify')),
  status text not null default 'new' check (status in ('new','queued','running','done','error')),
  stage text,
  reply text,
  read boolean not null default false,
  tok_hash text,
  run_secs int,
  tokens int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists claude_items_user_idx on public.claude_items(user_id, created_at desc);
alter table public.claude_items enable row level security;
revoke all on public.claude_items from anon, authenticated;
