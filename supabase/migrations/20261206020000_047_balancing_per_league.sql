-- Balancing: Spiele/Siege je Liga aus state.mcl (Zähler je Liga)
create or replace function private.balancing_compute() returns jsonb language sql security definer set search_path = '' as $$
  with s as (
    select
      (st->>'lvl')::int as lvl,
      coalesce((st->'mcnt'->>'game')::numeric, 0) as g,
      coalesce((st->'mcnt'->>'win')::numeric, 0) as w,
      coalesce((st->'mcnt'->>'draw')::numeric, 0) as d,
      coalesce((st->'mcnt'->>'goal')::numeric, 0) as gf,
      coalesce((st->'mcnt'->>'ga')::numeric, 0) as ga,
      coalesce((st->'mcnt'->>'inst')::numeric, 0) as inst,
      coalesce((st->'mcnt'->>'live')::numeric, 0) as live,
      coalesce((st->'mcnt'->>'event')::numeric, 0) as ev,
      coalesce((st->'mcnt'->>'social')::numeric, 0) + coalesce((st->'mcnt'->>'post')::numeric, 0) as soc,
      coalesce((st->>'cash')::numeric, 0) as cash,
      coalesce((st->>'follow')::numeric, 0) as fol,
      coalesce((st->>'xpGame')::numeric, 0) as xp,
      coalesce((st->>'fans')::numeric, 0) as fans,
      greatest(1, (to_date(st->>'date', 'YYYY-MM-DD') - to_date(st->>'start', 'YYYY-MM-DD'))) as days,
      (select avg((x->>'str')::numeric) from jsonb_array_elements(coalesce(st->'players', '[]'::jsonb)) x) as sq,
      (select avg((x->>'tal')::numeric) from jsonb_array_elements(coalesce(st->'players', '[]'::jsonb)) x) as tal,
      (select count(*) from jsonb_array_elements(coalesce(st->'players', '[]'::jsonb)) x where (x->>'tal')::numeric >= 5) as tal5,
      updated_at
    from (select state as st, updated_at from public.saves where state ? 'mcnt') q
  ), act as (select * from s where updated_at > now() - interval '30 days'), ml as (
    select (e.key)::int as lvl, coalesce((e.value->>'game')::numeric, 0) as g, coalesce((e.value->>'win')::numeric, 0) as w
    from public.saves q, jsonb_each(case when q.state ? 'mcl' then q.state->'mcl' else jsonb_build_object(q.state->>'lvl', q.state->'mcnt') end) e
    where q.state ? 'mcnt' and q.updated_at > now() - interval '30 days'
  ), mlg as (select lvl, sum(g) as g, sum(w) as w from ml group by lvl)
  select jsonb_build_object(
    'at', now(),
    'saves', (select count(*) from act),
    'users', (select count(*) from public.profiles),
    'games', (select coalesce(sum(g), 0) from act),
    'win', (select round(100 * sum(w) / nullif(sum(g), 0), 1) from act),
    'draw', (select round(100 * sum(d) / nullif(sum(g), 0), 1) from act),
    'loss', (select round(100 * (sum(g) - sum(w) - sum(d)) / nullif(sum(g), 0), 1) from act),
    'goalsPerGame', (select round(sum(gf) / nullif(sum(g), 0), 2) from act),
    'againstPerGame', (select round(sum(ga) / nullif(sum(g), 0), 2) from act),
    'instShare', (select round(100 * sum(inst) / nullif(sum(inst) + sum(live), 0), 1) from act),
    'eventEveryDays', (select round(sum(days) / nullif(sum(ev), 0), 1) from act where days >= 30),
    'byLvl', (select coalesce(jsonb_agg(x order by x->>'lvl'), '[]'::jsonb) from (
      select jsonb_build_object('lvl', coalesce(a.lvl, m.lvl), 'n', coalesce(a.n, 0), 'games', coalesce(m.g, 0), 'win', round(100 * m.w / nullif(m.g, 0), 1),
        'cash', a.cash, 'fol', a.fol, 'sq', a.sq, 'tal', a.tal, 'tal5', a.tal5, 'fans', a.fans,
        'xp100', a.xp100, 'fol100', a.fol100, 'soc100', a.soc100) x
      from (select lvl, count(*) n, round(avg(cash)) cash, round(avg(fol)) fol, round(avg(sq), 1) sq, round(avg(tal), 2) tal, round(avg(tal5), 1) tal5, round(avg(fans)) fans,
              round(avg(xp / days * 100) filter (where days >= 30)) xp100, round(avg(fol / days * 100) filter (where days >= 30)) fol100, round(avg(soc / days * 100) filter (where days >= 30)) soc100
            from act group by lvl) a full join mlg m on m.lvl = a.lvl) t),
    'saveList', (select coalesce(jsonb_agg(jsonb_build_object('lvl', lvl, 'g', g, 'win', round(100 * w / nullif(g, 0)), 'cash', round(cash), 'fol', round(fol), 'days', days)), '[]'::jsonb) from act)
  );
$$;
