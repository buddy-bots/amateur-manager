-- Zugangsschlüssel der Server-Anbieter für den Admin (Nutzung abrufen). Nur die Server-Funktion (service_role) liest/schreibt sie,
-- der Browser bekommt sie nie zu sehen: RLS an, keine Policies, keine Rechte für anon/authenticated.
create table if not exists public.server_keys (
  provider text primary key check (provider in ('supabase', 'github', 'railway', 'resend', 'google')),
  key text not null check (char_length(key) between 8 and 500),
  updated_at timestamptz not null default now()
);
alter table public.server_keys enable row level security;
revoke all on public.server_keys from anon, authenticated;
