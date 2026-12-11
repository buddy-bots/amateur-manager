-- Feedback-Tickets: Kategorie (vom Spieler gewählt, im Admin änderbar) und „zur Kenntnis genommen“ (ack_at → Archiv ohne Antwort)
alter table public.feedback_tickets add column if not exists category text not null default 'Allgemein'
  check (category in ('Allgemein','Senioren','Academy','Kalender','Liga','Pokal','Events','Finanzen','Verein','Manager','Sonstiges'));
alter table public.feedback_tickets add column if not exists ack_at timestamptz;

drop function if exists public.admin_tickets();
create function public.admin_tickets()
returns table (id bigint, ticket_no int, user_name text, message text, answer text, answered_at timestamptz, answer_read_at timestamptz, created_at timestamptz, category text, ack_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return query select t.id, t.ticket_no, p.display_name, t.message, t.answer, t.answered_at, t.answer_read_at, t.created_at, t.category, t.ack_at
    from public.feedback_tickets t left join public.profiles p on p.id = t.user_id
    order by (t.answer is null and t.ack_at is null) desc, t.created_at desc limit 300;
end $$;
revoke execute on function public.admin_tickets() from public, anon;
grant execute on function public.admin_tickets() to authenticated;

-- Übersicht: „offen“ = weder beantwortet noch zur Kenntnis genommen
do $$ declare d text; begin
  select pg_get_functiondef('public.admin_overview()'::regprocedure) into d;
  if position('where answer is null)' in d) > 0 then execute replace(d, 'where answer is null)', 'where answer is null and ack_at is null)'); end if;
end $$;
