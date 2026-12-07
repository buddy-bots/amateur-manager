-- Feedback-Ticket: Spieler darf beim Anlegen nur Text und eigene ID setzen, keine vorausgefüllte Entwickler-Antwort
revoke insert on public.feedback_tickets from anon, authenticated;
grant insert (user_id, message) on public.feedback_tickets to authenticated;

-- Spieler suchen nur noch per Benutzername: die exakte E-Mail-Suche verriet, ob ein Konto existiert
create or replace function public.find_user(q text)
returns table (id uuid, display_name text, avatar_path text, club_name text, league_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.avatar_path, s.club_name, s.league_name
  from public.profiles p
  left join lateral (select x.club_name, x.league_name from public.saves x where x.user_id = p.id order by x.updated_at desc limit 1) s on true
  where (select auth.uid()) is not null and p.id <> (select auth.uid()) and p.terms_accepted_at is not null
    and char_length(trim(q)) >= 3
    and p.display_name ilike '%' || replace(replace(trim(q), '%', ''), '_', '') || '%'
  order by p.display_name
  limit 10;
$$;
revoke execute on function public.find_user(text) from public, anon;
grant execute on function public.find_user(text) to authenticated;
