-- Spieler wählt beim Ticket die Kategorie; ändern (Kategorie, „zur Kenntnis genommen“) darf nur der Admin
grant insert (category) on public.feedback_tickets to authenticated;
grant update (category, ack_at) on public.feedback_tickets to authenticated;
create or replace function private.fb_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() and (new.answer is distinct from old.answer or new.answered_at is distinct from old.answered_at
      or new.category is distinct from old.category or new.ack_at is distinct from old.ack_at) then
    raise exception 'Nur der Entwickler darf das ändern';
  end if;
  if private.is_admin() and new.answer is distinct from old.answer then new.answered_at := now(); end if;
  return new;
end $$;
