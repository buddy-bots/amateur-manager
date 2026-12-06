export const DB = { saves: [], profiles: [], team_flags: [], handoffs: [], game_config: [], game_events: [], media: [], fl_week: [], friends: [], daily_logins: [] };
export const LOG = [];
function q(table) {
  const st = { table, op: 'select', cols: '*', f: [], single: false, maybe: false, vals: null };
  const b = {
    select(c) { if (st.op === 'select') st.cols = c || '*'; else st.ret = c; return b; },
    update(v) { st.op = 'update'; st.vals = v; return b; }, insert(v) { st.op = 'insert'; st.vals = v; return b; },
    upsert(v) { st.op = 'insert'; st.vals = v; return b; }, delete() { st.op = 'delete'; return b; },
    eq(k, v) { st.f.push([k, v]); return b; },
    neq() { return b; }, lte() { return b; }, gte() { return b; }, in() { return b; }, or() { return b; }, order() { return b; }, limit() { return b; }, range() { return b; }, is() { return b; }, not() { return b; }, like() { return b; },
    single() { st.single = true; return b; }, maybeSingle() { st.maybe = true; return b; },
    then(res, rej) { try { res(run(st)); } catch (e) { rej(e); } },
  };
  return b;
}
function run(st) {
  LOG.push(st.table + ':' + st.op + ':' + (st.op === 'select' ? st.cols : ''));
  const T = DB[st.table] || (DB[st.table] = []);
  const match = (r) => st.f.every(([k, v]) => r[k] === v);
  const pick = (r) => { if (st.cols === '*' ) return JSON.parse(JSON.stringify(r)); const o = {}; st.cols.split(',').map((x) => x.trim()).forEach((c) => { const k = c.includes(':') ? c.split(':')[0] : c; o[k] = JSON.parse(JSON.stringify(r[k] === undefined ? null : r[k])); }); return o; };
  if (st.op === 'select') { const rows = T.filter(match).map(pick); if (st.single) return rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: 'none' } }; if (st.maybe) return { data: rows[0] || null, error: null }; return { data: rows, error: null }; }
  if (st.op === 'update') { const rows = T.filter(match); rows.forEach((r) => Object.assign(r, JSON.parse(JSON.stringify(st.vals)))); const d = rows.map((r) => ({ version: r.version })); return st.single ? (d[0] ? { data: d[0], error: null } : { data: null, error: { message: 'none' } }) : { data: d, error: null }; }
  if (st.op === 'insert') { [].concat(st.vals).forEach((v) => T.push(JSON.parse(JSON.stringify(v)))); return { data: null, error: null }; }
  if (st.op === 'delete') { DB[st.table] = T.filter((r) => !match(r)); return { data: null, error: null }; }
}
export const RPC = { admin_usage_stats: () => ({ db_bytes: 66600000, storage_bytes: 33000000, mau: 8, fn_calls: 1234, fn_since: '2026-12-06' }), fn_calls_add: () => null };
export function createClient() { return { from: q, rpc: async (n, a) => { LOG.push('rpc:' + n); return { data: RPC[n] ? RPC[n](a) : null, error: null }; }, auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }), admin: {} }, storage: {} }; }
