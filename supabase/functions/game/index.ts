// Amateur Manager – Spiel-Server
// Der Browser schickt nur Aktionen; Spielstand und Regeln liegen ausschließlich hier.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { ENGINE_VERSION, MGR, MGR_DATA } from '../_shared/engine.js';

const X = MGR_DATA;
const D = MGR.normalize({
  regeln: X.REGELN, ligen: X.LIGEN, ausbau: X.AUSBAU, camps: X.CAMPS, events: X.EVENTS,
  konfig: X.KONFIG, mails: X.MAILS, vornamen: X.VORNAMEN, nachnamen: X.NACHNAMEN,
});

const ORIGINS = ['https://amateur-manager.de', 'https://www.amateur-manager.de', 'https://buddy-bots.github.io'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const QUERY_FNS = new Set(['leagueView', 'teamSquad', 'oppInfo', 'tableBefore']);
const MAX_SAVES = 3;

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Vorgaben aus der Admin-Seite (game_config) – jede Minute neu geladen und in die Spielregeln übernommen
let cfgAt = 0;
// Zugang: Admin immer; sonst eingelöster Code, solange sein Ablaufdatum nicht überschritten ist
function hasAccess(p: any): boolean { if (!p) return false; if (p.is_admin) return true; if (!p.access_at) return false; return !p.access_until || String(p.access_until) >= new Date().toISOString().slice(0, 10); }
async function refreshCfg(force = false) {
  if (!force && Date.now() - cfgAt < 60_000) return;
  cfgAt = Date.now();
  const { data } = await admin.from('game_config').select('key, value').limit(200);
  MGR.applyCfg(D, data || []);
  // Events aus dem Admin (echte Kalenderdaten)
  const { data: ev } = await admin.from('game_events').select('id, title, body, task, target, tiers, show_from, starts_at, ends_at').eq('active', true).lte('show_from', new Date().toISOString()).gte('ends_at', new Date(Date.now() - 3 * 864e5).toISOString()).limit(50);
  (D as any).gev = (ev || []).map((e: any) => ({ ...e, starts_at: new Date(e.starts_at).toISOString(), ends_at: new Date(e.ends_at).toISOString() }));
}
// Bilder aus der Admin-Seite (z. B. Partnerbilder) – alle 10 Minuten neu geladen
let mediaAt = 0;
async function refreshMedia() {
  if (Date.now() - mediaAt < 600_000) return;
  mediaAt = Date.now();
  const { data } = await admin.from('media').select('key, path').order('key').limit(3000);
  const base = Deno.env.get('SUPABASE_URL') + '/storage/v1/object/public/media/';
  (D as any).relImgs = (data || []).filter((m: any) => m.key.startsWith('rel.')).map((m: any) => base + m.path.split('/').map(encodeURIComponent).join('/'));
}

// Echte Ligen eines Verbands (für die Vereinswahl beim Spielstart) – 10 Minuten zwischengespeichert
const ligCache: Record<string, { at: number; st: any[] }> = {};
async function verbandStaffeln(verband: string) {
  const c = ligCache[verband];
  if (c && Date.now() - c.at < 600_000) return c.st;
  const vbs = verband === 'Rheinland' || verband === 'Südwest' ? [verband, 'RV Südwest', 'DFB'] : ['Baden', 'Südbaden', 'Württemberg'].includes(verband) ? [verband, 'Oberliga BW', 'RV Südwest', 'DFB'] : verband === 'Bayern' ? [verband, 'DFB'] : verband === 'Hessen' ? [verband, 'RV Südwest', 'DFB'] : ['Thüringen', 'Berlin', 'Brandenburg', 'Mecklenburg-Vorpommern', 'Sachsen', 'Sachsen-Anhalt'].includes(verband) ? [verband, 'RV Nordost', 'DFB'] : verband === 'Saarland' ? [verband, 'RV Südwest', 'DFB'] : ['Niedersachsen', 'Bremen', 'Hamburg', 'Schleswig-Holstein'].includes(verband) ? [verband, 'RV Nord', 'DFB'] : [verband, 'RV West', 'DFB'];
  const st: any[] = []; let error: any = null;
  for (let o = 0; o < 20000; o += 1000) { const r = await admin.from('ligen_staffeln').select('id, ebene, klasse, name, gebiet').in('verband', vbs).eq('aktiv', true).order('id').range(o, o + 999); if (r.error) { error = r.error; break; } st.push(...(r.data || [])); if ((r.data || []).length < 1000) break; }
  if (error || !st.length) throw new HttpError(500, 'Ligadaten nicht verfügbar.');
  const ids = st.map((x: any) => x.id), teams: any[] = [];
  for (let i = 0; i < ids.length; i += 40) {
    const { data, error: e2 } = await admin.from('ligen_teams').select('id, staffel_id, verein_id, name, zone, aktiv').in('staffel_id', ids.slice(i, i + 40)).limit(1000);
    if (e2) throw new HttpError(500, 'Ligadaten nicht verfügbar.');
    teams.push(...(data || []));
  }
  const by: Record<string, any[]> = {};
  teams.forEach((t) => { (by[t.staffel_id] = by[t.staffel_id] || []).push(t); });
  st.forEach((x: any) => { x.teams = by[x.id] || []; });
  ligCache[verband] = { at: Date.now(), st };
  return st;
}
async function regFor(teamId: string) {
  if (!/^[0-9A-Z]{10,40}$/.test(teamId)) throw new HttpError(400, 'Ungültige Mannschaft.');
  const { data: t } = await admin.from('ligen_teams').select('id, aktiv, verein_id, kreis, ligen_staffeln(verband)').eq('id', teamId).maybeSingle();
  if (!t || !(t as any).ligen_staffeln) throw new HttpError(400, 'Mannschaft nicht gefunden.');
  if (!(t as any).aktiv) throw new HttpError(400, 'Diese Mannschaft ist nicht spielbar.');
  let verband = (t as any).ligen_staffeln.verband;
  if (['DFB', 'RV West', 'RV Südwest', 'Oberliga BW', 'RV Nordost', 'RV Nord'].includes(verband)) {
    // Überregionale Liga: Verband über die eigenen Zweitmannschaften, sonst über den Fußballkreis des Ortes
    let vb = '';
    if ((t as any).verein_id) { const { data: o } = await admin.from('ligen_teams').select('ligen_staffeln!inner(verband)').eq('verein_id', (t as any).verein_id).not('ligen_staffeln.verband', 'in', '("DFB","RV West","RV Südwest","Oberliga BW","RV Nordost","RV Nord")').limit(1); vb = (o?.[0] as any)?.ligen_staffeln?.verband || ''; }
    if (!vb && (t as any).kreis) { const { data: ks } = await admin.from('ligen_staffeln').select('verband').eq('gebiet', 'Kreis ' + (t as any).kreis).limit(1); vb = (ks?.[0] as any)?.verband || ''; }
    if (!vb && verband === 'RV Südwest') vb = 'Südwest';
    if (!vb) throw new HttpError(400, 'Dieser Verein liegt (noch) nicht in einem spielbaren Bundesland.');
    verband = vb;
  }
  const st = JSON.parse(JSON.stringify(await verbandStaffeln(verband)));
  return MGR.buildReg(verband, st, teamId);
}

// Ligendaten aus dem öffentlichen Repo (data/nrw-*.json) in die Datenbank übernehmen.
// Braucht keinen Schlüssel: Quelle ist nur das eigene Repo, höchstens alle 3 Minuten. Von Hand geänderte Namen bleiben.
const LIG_RAW = 'https://raw.githubusercontent.com/buddy-bots/amateur-manager/';
const ligDec = (s: string) => String(s).replace(/&#8203;|​/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
// Mannschaftsnummer immer römisch: „SV Musterdorf 2“ → „SV Musterdorf II“
const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const ligTeam = (s: string) => ligDec(s).replace(/\s+1\.\s*(Hr|Herren)\.?$/i, '').replace(/\s+([2-9])\.\s*(Hr|Herren)\.?$/i, (_m, d) => ' ' + ROM[+d]) /* Hamburg: „Verein 1.Hr.“ */.replace(/\s+(I|1)\.?$/, '').replace(/\s+([2-9])\.?$/, (_m, d) => ' ' + ROM[+d]).replace(/\s+([2-9])\.?\s*(Mannschaft|Mannsch\.)$/i, (_m, d) => ' ' + ROM[+d]);
function ligStaffel(n: string, gn: string, vb: string) {
  let s = ligDec(n).replace(/^\d{2,4}\s+/, '').replace(/^BZL\b/, 'Bezirksliga').replace(/^KL\b/, 'Kreisliga').replace(/^KK\b/, 'Kreisklasse').replace(/^LL\b/, 'Landesliga').replace(/\bHerren\b/gi, '').replace(/\b20\d\d\/20\d\d\b/g, '').replace(/\b\d\d\/\d\d\b/g, '').replace(/^IGA 20\d\d\s+/i, '').replace(/\s+-\s+/g, ' – ').replace(/\s{2,}/g, ' ').replace(/[\s,–-]+$/, '').trim();
  const kreis = /^Kreis /.test(gn || '') ? gn.replace(/^Kreis /, '') : '';
  if (kreis && s.toLowerCase().indexOf(kreis.toLowerCase().slice(0, 6)) < 0) {
    const m = s.match(/^(Kreisliga [A-D])(.*)$/);
    let rest = m ? m[2].replace(/^[\s,–-]+/, '').trim() : '';
    if (/^\d+$/.test(rest)) rest = 'Staffel ' + rest;
    s = m ? m[1] + ' ' + kreis + (rest ? ', ' + rest : '') : s + ' (' + kreis + ')';
  }
  const m2 = !kreis && vb && s.indexOf(vb) < 0 && s.match(/^(Landesliga|Bezirksliga|Westfalenliga)[\s,]*(.*)$/);
  if (m2 && m2[1] !== 'Westfalenliga') s = m2[1] + ' ' + vb + (m2[2] ? ', ' + m2[2].replace(/ 0(\d)$/, ' $1') : '');
  else if (m2) s = 'Westfalenliga' + (m2[2] ? ', ' + m2[2] : '');
  return s.replace(/\s+,/g, ',').trim();
}
// Aktuelle Commits von umbau und main (Git-Endpunkt ohne API-Limit)
async function repoHeads(): Promise<string[]> {
  const r = await fetch('https://github.com/buddy-bots/amateur-manager.git/info/refs?service=git-upload-pack');
  if (!r.ok) throw new HttpError(502, 'GitHub nicht erreichbar (' + r.status + ').');
  return [...(await r.text()).matchAll(/([0-9a-f]{40}) refs\/heads\/(?:umbau|main)(?=[\n\0])/g)].map((m) => m[1]);
}
async function ligenImport(ref: string) {
  const { data: last } = await admin.from('ligen_teams').select('updated_at').order('updated_at', { ascending: false }).limit(1);
  if (last?.[0] && Date.now() - new Date(last[0].updated_at).getTime() < 180_000) return { status: 'recent', at: last[0].updated_at };
  const r = /^[0-9a-f]{40}$/.test(ref) ? ref : 'umbau';
  let res = await fetch(LIG_RAW + r + '/data/ligen-2627.json');
  if (res.status === 404) res = await fetch(LIG_RAW + r + '/data/nrw-2627.json');
  if (!res.ok) throw new HttpError(502, 'Ligendatei nicht erreichbar (' + res.status + ').');
  const d = await res.json();
  // Ortskoordinaten für den Kartenmarker (Ort aus dem Vereinsnamen, sonst Kreisstadt)
  let orte: Record<string, any[]> = {};
  try { const ro = await fetch(LIG_RAW + r + '/data/orte-de.json'); if (ro.ok) orte = await ro.json(); } catch (_) { /* ohne Marker */ }
  const part = MGR.geoIndex(orte);
  const now = new Date().toISOString(), S: any[] = [], T: any[] = [], seen: Record<string, 1> = {}, drop: string[] = [];
  // Fest eingetragene Überregionale zuerst; doppelte Staffel-IDs (gleiche Liga in zwei Verbänden) nur einmal
  const seenS: Record<string, 1> = {};
  const VV = (d.verbaende || []).slice().sort((a: any, b: any) => (b.name === 'RV Südwest' ? 1 : 0) - (a.name === 'RV Südwest' ? 1 : 0));
  for (const v of VV) {
    const order: string[] = [];
    for (const s of v.staffeln) if (!order.includes(s.skn)) order.push(s.skn);
    for (const s of v.staffeln) {
      if (seenS[s.id]) continue; seenS[s.id] = 1;
      s.gn = MGR.gebietNorm(v.name, s.gn);
      // Eine Mannschaft steht manchmal in zwei Runden (Findungs-/Meisterrunde): nur die erste zählt, leere Staffeln entfallen
      // Ohne Team-ID (z. B. Bayern) eine feste ID aus Staffel und Name bilden; zurückgezogene Mannschaften (zg.) entfallen
      const hid = (x: string) => { let h1 = 5381, h2 = 52711; for (let i = 0; i < x.length; i++) { const c = x.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 31) ^ c; } return 'N' + ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).toUpperCase(); };
      for (const t of s.teams) if (!t.id) t.id = hid(s.id + '|' + t.n);
      const own = s.teams.filter((t: any) => { if (seen[t.id] || /\bzg\.?\s*$/i.test(String(t.n).trim())) return false; seen[t.id] = 1; return true; });
      const eb = s.ebene || (v.start || 5) + order.indexOf(s.skn);
      if (own.length < 4 || eb > 11 || /\b(7er|9er|Kleinfeld|Freizeit)/i.test(String(s.n))) { drop.push(s.id); continue; } // Kleinfeld- und Freizeitligen gehören nicht in die Ligenpyramide
      S.push({ id: s.id, saison: d.season, verband: v.name, ebene: s.ebene || (v.start || 5) + order.indexOf(s.skn), klasse: s.skn, name: MGR.ligaName(ligStaffel(s.n, s.gn, v.name)), name_fd: s.n, gebiet: s.gn, updated_at: now });
      for (const t of own) { const g = MGR.geoFind(orte, part, ligTeam(t.n), v.name, s.gn); T.push({ id: t.id, staffel_id: s.id, verein_id: t.club, name: ligTeam(t.n), name_fd: t.n, rang: t.r | 0, zone: t.z || '', lat: g ? g[0] : null, lon: g ? g[1] : null, updated_at: now }); }
    }
  }
  if (S.length < 50) throw new HttpError(422, 'Ligendatei unvollständig.');
  // Profiligen (1.–3. Liga, Regionalliga West) aus der Spielwelt, damit auch diese Vereine wählbar sind
  const slug = (n: string) => n.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  for (const [l, vb, id] of [[1, 'DFB', 'AMLIGA1'], [2, 'DFB', 'AMLIGA2'], [3, 'DFB', 'AMLIGA3'], [4, 'RV West', 'AMLIGA4W']] as [number, string, string][]) {
    const nm = String((D.lv[l] || {}).name || ''); if (!nm || !(D.teams[l] || []).length) continue;
    S.push({ id, saison: d.season, verband: vb, ebene: l, klasse: nm, name: nm, name_fd: nm, gebiet: '', updated_at: now });
    for (const t of D.teams[l]) { const tid = ('AM' + l + slug(t.n) + 'XXXXXXXX').slice(0, 40); if (seen[tid]) continue; seen[tid] = 1; const g = MGR.geoFind(orte, part, t.n, vb, ''); T.push({ id: tid, staffel_id: id, verein_id: null, name: t.n, name_fd: t.n, rang: 0, zone: '', lat: g ? g[0] : null, lon: g ? g[1] : null, updated_at: now }); }
  }
  // Fußballkreis je Mannschaft: Kreis der eigenen Kreisliga-Teams des Vereins, sonst der nächstgelegene Kreis (für die Kartenauswahl)
  const stG: Record<string, string> = {}, stV: Record<string, string> = {}; S.forEach((x) => { stG[x.id] = x.gebiet || ''; stV[x.id] = x.verband; });
  const clubK: Record<string, string> = {}, cen: Record<string, [number, number, number, string]> = {};
  T.forEach((t) => { const g = stG[t.staffel_id]; if (!/^Kreis /.test(g)) return; const k = g.replace(/^Kreis\s+/, ''); if (t.verein_id && !clubK[t.verein_id]) clubK[t.verein_id] = k; if (t.lat) { const c = (cen[k] = cen[k] || [0, 0, 0, stV[t.staffel_id]]); c[0] += t.lat; c[1] += t.lon; c[2]++; } });
  const overall = (vb: string) => vb === 'RV Südwest' || vb === 'RV West' || vb === 'DFB' || vb === 'Oberliga BW' || vb === 'RV Nordost' || vb === 'RV Nord';
  const kLand: Record<string, string> = {}; Object.keys(cen).forEach((k) => { kLand[k] = (MGR.VB_LAND[cen[k][3]] || [])[0] || ''; });
  const near = (lat: number, lon: number, vb: string, land?: string) => { let b = '', bd = 1e9; for (const k of Object.keys(cen)) { const c = cen[k]; if (land ? kLand[k] !== land : (!overall(vb) && c[3] !== vb)) continue; const d = (c[0] / c[2] - lat) ** 2 + (c[1] / c[2] - lon) ** 2; if (d < bd) { bd = d; b = k; } } return b && (!overall(vb) || bd < 0.12) ? b : null; };
  T.forEach((t) => { const vb = stV[t.staffel_id]; const po = MGR.PRO_ORT[t.name]; t.kreis = (t.verein_id && clubK[t.verein_id]) || (t.lat ? near(t.lat, t.lon, vb, po ? po[1] : vb === 'Oberliga BW' ? 'Baden-Württemberg' : undefined) : null); t.land = overall(vb) ? (po ? po[1] : (t.kreis ? kLand[t.kreis] || null : null)) : ((MGR.VB_LAND[vb] || [])[0] || null); });
  const fixS: Record<string, string> = {}, fixT: Record<string, string> = {};
  for (const [tb, fx] of [['ligen_staffeln', fixS], ['ligen_teams', fixT]] as const) {
    const { data } = await admin.from(tb).select('id, name').eq('name_fix', true).limit(5000);
    (data || []).forEach((x: any) => { (fx as any)[x.id] = x.name; });
  }
  S.forEach((x) => { x.name_fix = !!fixS[x.id]; if (x.name_fix) x.name = fixS[x.id]; });
  T.forEach((x) => { x.name_fix = !!fixT[x.id]; if (x.name_fix) x.name = fixT[x.id]; });
  for (let i = 0; i < S.length; i += 300) { const { error } = await admin.from('ligen_staffeln').upsert(S.slice(i, i + 300), { onConflict: 'id' }); if (error) throw new HttpError(500, error.message); }
  for (let i = 0; i < T.length; i += 800) { const { error } = await admin.from('ligen_teams').upsert(T.slice(i, i + 800), { onConflict: 'id' }); if (error) throw new HttpError(500, error.message); }
  await admin.from('ligen_teams').delete().like('name', '% zg.');
  for (let i = 0; i < drop.length; i += 100) await admin.from('ligen_staffeln').delete().in('id', drop.slice(i, i + 100));
  Object.keys(ligCache).forEach((k) => delete ligCache[k]);
  return { status: 'ok', staffeln: S.length, teams: T.length, ref: r };
}

// ---------------------------------------------------------------- Einladungen & Konto-Missionen
const REF_XP = 50; // XP für den Einladenden, sobald sich eine echte Person (bestätigte E-Mail) anmeldet
const REF_MIS: [string, string, number, { j?: number; h?: number }][] = [
  ['s1', '1 eingeladene Person spielt eine Saison', 1, { j: 1 }],
  ['s3', '3 eingeladene Personen spielen eine Saison', 3, { j: 1, h: 2 }],
  ['s10', '10 eingeladene Personen spielen eine Saison', 10, { j: 3, h: 4 }],
];
function refCode(name: string) { const b = String(name || 'AM').normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 5) || 'AM'; const r = Array.from(crypto.getRandomValues(new Uint8Array(4))).map((x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join(''); return b + '-' + r; }
async function seasonsOf(ids: string[]) {
  const out: Record<string, number> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin.from('saves').select('user_id, season, start:state->>start').in('user_id', ids.slice(i, i + 200));
    (data || []).forEach((r: any) => { const y0 = parseInt(String(r.start || '').slice(0, 4)) || r.season; const n = Math.max(0, (Number(r.season) || 0) - y0); out[r.user_id] = Math.max(out[r.user_id] || 0, n); });
  }
  return out;
}
async function refInfo(userId: string, profile: any) {
  let { data: c } = await admin.from('invite_codes').select('code').eq('user_id', userId).eq('seller', false).maybeSingle();
  if (!c) { for (let t = 0; t < 4 && !c; t++) { const code = refCode(profile.display_name); const { error } = await admin.from('invite_codes').insert({ code, user_id: userId }); if (!error) c = { code }; } }
  const { data: inv } = await admin.from('invites').select('invitee, confirmed, seasons').eq('inviter', userId);
  const list = inv || [], ss = await seasonsOf(list.map((x: any) => x.invitee));
  for (const x of list) { const n = ss[x.invitee] || 0; if (n !== x.seasons) { x.seasons = n; await admin.from('invites').update({ seasons: n }).eq('invitee', x.invitee); } }
  const played = list.filter((x: any) => x.seasons >= 1).length, b = profile.bonus || {}, done = b.m || {};
  return { code: c?.code, invited: list.length, confirmed: list.filter((x: any) => x.confirmed).length, played, xpEach: REF_XP, credit: b.cr || { j: 0, h: 0 },
    missions: REF_MIS.map(([k, t, n, rw]) => ({ k, t, n, rw, have: played, st: done[k] ? 'claimed' : played >= n ? 'done' : 'open' })) };
}
async function refClaim(userId: string, profile: any, code: string) {
  code = code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  if (!code) return { ok: false };
  const { data: had } = await admin.from('invites').select('invitee').eq('invitee', userId).maybeSingle();
  if (had) return { ok: false, why: 'schon zugeordnet' };
  if (Date.now() - new Date(profile.created_at).getTime() > 14 * 864e5) return { ok: false, why: 'Konto zu alt' };
  const { data: c } = await admin.from('invite_codes').select('code, user_id').eq('code', code).maybeSingle();
  if (!c || c.user_id === userId) return { ok: false, why: 'ungültiger Code' };
  const { data: au } = await admin.auth.admin.getUserById(userId);
  const confirmed = !!(au?.user?.email_confirmed_at || au?.user?.confirmed_at);
  const { error } = await admin.from('invites').insert({ invitee: userId, code: c.code, inviter: c.user_id, confirmed });
  if (error) return { ok: false };
  if (confirmed && c.user_id) { const { data: ip } = await admin.from('profiles').select('id, xp').eq('id', c.user_id).maybeSingle(); if (ip) await addXp(c.user_id, ip, REF_XP); }
  return { ok: true };
}
async function refMission(userId: string, profile: any, k: string) {
  const info = await refInfo(userId, profile), m = info.missions.find((x) => x.k === k);
  if (!m || m.st !== 'done') throw new HttpError(422, 'Diese Mission ist noch nicht geschafft.');
  const b = { ...(profile.bonus || {}) }; b.m = { ...(b.m || {}), [k]: 1 }; const cr = b.cr || { j: 0, h: 0 }; b.cr = { j: (cr.j | 0) + (m.rw.j || 0), h: (cr.h | 0) + (m.rw.h || 0) };
  await admin.from('profiles').update({ bonus: b }).eq('id', userId); profile.bonus = b;
  return await refInfo(userId, profile);
}
async function refAdmin(add: string, label: string, me = '') {
  if (add) { const code = add.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24); if (code.length < 4) throw new HttpError(400, 'Code zu kurz.'); const { error } = await admin.from('invite_codes').insert({ code, label: label.slice(0, 60) || null, seller: true }); if (error) throw new HttpError(400, 'Code existiert schon.'); }
  const { data: codes } = await admin.from('invite_codes').select('code, user_id, label, seller, partner, created_at').limit(5000);
  const { data: inv } = await admin.from('invites').select('invitee, inviter, code, confirmed, seasons, created_at').limit(20000);
  const ss = await seasonsOf((inv || []).map((x: any) => x.invitee));
  const owners = [...new Set((codes || []).map((c: any) => c.user_id).filter(Boolean))];
  const names: Record<string, string> = {};
  for (let i = 0; i < owners.length; i += 200) { const { data } = await admin.from('profiles').select('id, display_name').in('id', owners.slice(i, i + 200)); (data || []).forEach((p: any) => { names[p.id] = p.display_name; }); }
  const by: Record<string, any> = {}, now = Date.now();
  (inv || []).forEach((x: any) => { const n = ss[x.invitee] || 0; const o = (by[x.code] = by[x.code] || { reg: 0, conf: 0, s1: 0, d30: 0 }); o.reg++; if (x.confirmed) o.conf++; if (n >= 1) o.s1++; if (now - new Date(x.created_at).getTime() < 30 * 864e5) o.d30++; });
  const rows = (codes || []).map((c: any) => ({ code: c.code, seller: c.seller, partner: !!c.partner, label: c.label || '', owner: c.user_id ? names[c.user_id] || '' : '', created_at: c.created_at, ...(by[c.code] || { reg: 0, conf: 0, s1: 0, d30: 0 }) }))
    .filter((r: any) => r.seller || r.partner || r.reg > 0).sort((a: any, b: any) => (b.seller - a.seller) || (b.reg - a.reg));
  // Entwickler-Box: wen ich eingeladen habe und wie viele die wiederum eingeladen haben
  const mine = (inv || []).filter((x: any) => x.inviter === me);
  const { data: inv2 } = await admin.from('invites').select('invitee, inviter').limit(20000);
  const sub: Record<string, number> = {}; (inv2 || []).forEach((x: any) => { if (x.inviter) sub[x.inviter] = (sub[x.inviter] || 0) + 1; });
  const ids = mine.map((x: any) => x.invitee); const nm: Record<string, string> = {};
  const tf: Record<string, any> = {}; { const { data: tfl } = await admin.from('team_flags').select('user_id, dev, seller, tester, devmode').limit(5000); (tfl || []).forEach((t: any) => { tf[t.user_id] = { dev: t.dev, seller: t.seller, tester: t.tester, devmode: t.devmode }; }); }
  for (let i = 0; i < ids.length; i += 200) { const { data } = await admin.from('profiles').select('id, display_name, access_at').in('id', ids.slice(i, i + 200)); (data || []).forEach((p: any) => { nm[p.id] = p.display_name + (p.access_at ? '' : ' (ohne Code)'); }); }
  const dev = { n: mine.length, sub: mine.reduce((a: number, x: any) => a + (sub[x.invitee] || 0), 0), list: mine.map((x: any) => ({ id: x.invitee, name: nm[x.invitee] || '?', at: x.created_at, s: ss[x.invitee] || 0, sub: sub[x.invitee] || 0, f: tf[x.invitee] || {} })) };
  return { rows, dev };
}

// ---------------------------------------------------------------- Admin: Server-Anbieter
// Schlüssel liegen nur in public.server_keys (kein Zugriff für Browser-Rollen); zurück gehen nur Hinweise (letzte 4 Zeichen) und abgerufene Zahlen.
const SV_PROV = ['supabase', 'railway', 'resend', 'github'];
const SV_ORG = 'prgsznhqzoacwnqctkoo', SV_REF = 'wnzrakcsfwxsckrucfan';
async function svFetch(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  const t = await r.text(); let j: any = null; try { j = JSON.parse(t); } catch (_e) { /* kein JSON */ }
  if (!r.ok) throw new Error((j && (j.message || j.error?.message || j.error || j.msg)) || 'HTTP ' + r.status);
  return { j, h: r.headers };
}
const GiB = 1024 ** 3;
const SB_NAMES: Record<string, string> = { EGRESS: 'Egress', CACHED_EGRESS: 'Cached Egress', LOG_INGESTION: 'Log Ingestion', LOG_QUERYING: 'Log Query', FUNCTION_INVOCATIONS: 'Edge-Function-Aufrufe', DATABASE_SIZE: 'Datenbank', STORAGE_SIZE: 'Speicher', MONTHLY_ACTIVE_USERS: 'Aktive Nutzer (MAU)', MONTHLY_ACTIVE_THIRD_PARTY_USERS: 'Aktive Nutzer (Drittanbieter)', REALTIME_MESSAGE_COUNT: 'Realtime-Nachrichten', REALTIME_PEAK_CONNECTIONS: 'Realtime-Verbindungen' };
async function svSupabase(key: string) {
  const H = { Authorization: 'Bearer ' + key };
  // Jeder Teil einzeln: fehlt eine Berechtigung, kommen die anderen trotzdem
  const [org, fns, use] = await Promise.allSettled([
    svFetch('https://api.supabase.com/v1/organizations/' + SV_ORG, { headers: H }),
    svFetch('https://api.supabase.com/v1/projects/' + SV_REF + '/functions', { headers: H }),
    svFetch('https://api.supabase.com/platform/organizations/' + SV_ORG + '/usage', { headers: H }),
  ]);
  const why = (r: PromiseSettledResult<any>) => r.status === 'rejected' ? String((r.reason as Error).message || r.reason) : '';
  if (org.status === 'rejected' && fns.status === 'rejected' && use.status === 'rejected') throw new Error(why(org) + ' – der Schlüssel hat keine Leserechte.');
  const out: any = { plan: '', runs: [], usage: [], warn: [] };
  if (org.status === 'fulfilled') out.plan = org.value.j?.plan ? String(org.value.j.plan).replace(/^./, (c: string) => c.toUpperCase()) : '';
  else out.warn.push('Plan: ' + why(org) + ' (Berechtigung „Organization: Read only“ fehlt)');
  const FN: Record<string, string> = { game: 'Spiel-Engine und Spielregeln (Server-Funktion „game“)', 'admin-suggest': 'Partner-Vorschläge im Admin (Server-Funktion „admin-suggest“)' };
  if (fns.status === 'fulfilled') out.runs = ['Datenbank: Spielstände, Profile, Ligen, Chat', 'Login (E-Mail und Google)', 'Bilder-Speicher'].concat((fns.value.j || []).map((f: any) => FN[f.slug] || 'Server-Funktion „' + f.slug + '“'));
  else out.warn.push('Dienste: ' + why(fns) + ' (Berechtigung „Edge Functions: Read only“ fehlt)');
  if (use.status === 'fulfilled') {
    const j = use.value.j;
    (j?.usages || []).forEach((x: any) => {
      if (x.available_in_plan === false || x.unlimited) return;
      const m = String(x.metric || ''), bytes = /EGRESS|SIZE|LOG/.test(m), used = Number(x.usage ?? x.usage_original) || 0, free = Number(x.pricing_free_units) || 0;
      if (!free && !used) return;
      out.usage.push([SB_NAMES[m] || m, bytes ? Math.round(used / GiB * 1000) / 1000 : used, free, bytes ? 'GB' : '']);
    });
    if (j?.billing_cycle_start || j?.cycle_start) out.cycle = j.billing_cycle_start || j.cycle_start;
  } else if (!/unsupported access token/i.test(why(use))) out.warn.push('Nutzung: ' + why(use) + ' – bitte von Hand eintragen.');
  // „Unsupported access token“: Supabase gibt die Auslastung mit diesem Schlüssel-Typ grundsätzlich nicht heraus → still die Werte von Hand zeigen
  return out;
}
async function svRailway(key: string) {
  const gql = async (query: string, variables: any = {}) => { const { j } = await svFetch('https://backboard.railway.com/graphql/v2', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) }); if (j?.errors?.length) throw new Error(j.errors[0].message); return j.data; };
  const me = await gql('query { me { workspaces { id name } } }');
  const ws = me?.me?.workspaces?.[0]; if (!ws) throw new Error('Kein Workspace gefunden.');
  const pr = await gql('query($w: String) { projects(workspaceId: $w) { edges { node { name services { edges { node { name } } } } } } }', { w: ws.id });
  const runs = (pr?.projects?.edges || []).map((e: any) => e.node.name + ((e.node.services?.edges || []).length ? ' (' + e.node.services.edges.map((x: any) => x.node.name).join(', ') + ')' : ''));
  const usage: any[] = [];
  try {
    const eu = await gql('query($w: String!) { estimatedUsage(workspaceId: $w, measurements: [CPU_USAGE, MEMORY_USAGE_GB, NETWORK_TX_GB, DISK_USAGE_GB]) { measurement estimatedValue } }', { w: ws.id });
    const sum: Record<string, number> = {}; (eu?.estimatedUsage || []).forEach((x: any) => { sum[x.measurement] = (sum[x.measurement] || 0) + (Number(x.estimatedValue) || 0); });
    const L: Record<string, [string, string]> = { CPU_USAGE: ['CPU (geschätzt, Monat)', 'vCPU-Min.'], MEMORY_USAGE_GB: ['Arbeitsspeicher (geschätzt, Monat)', 'GB-Min.'], NETWORK_TX_GB: ['Ausgehender Traffic (geschätzt)', 'GB'], DISK_USAGE_GB: ['Speicher (geschätzt)', 'GB-Min.'] };
    Object.keys(L).forEach((k) => { if (sum[k] != null) usage.push([L[k][0], Math.round(sum[k] * 100) / 100, 0, L[k][1]]); });
  } catch (_e) { /* Schätzung optional */ }
  return { plan: '', runs, usage, note: 'Workspace „' + ws.name + '“' };
}
async function svResend(key: string, plan: string) {
  const H = { Authorization: 'Bearer ' + key };
  const d = await svFetch('https://api.resend.com/domains', { headers: H });
  const runs = (d.j?.data || []).map((x: any) => 'Domain ' + x.name + ' (' + (x.status === 'verified' ? 'bestätigt' : x.status) + ')');
  const usage: any[] = [], hm = d.h.get('x-resend-monthly-quota'), hd = d.h.get('x-resend-daily-quota');
  const free = !plan || /free/i.test(plan);
  if (hm != null) usage.push(['E-Mails diesen Monat', Number(hm) || 0, free ? 3000 : 0, '']);
  if (hd != null) usage.push(['E-Mails heute', Number(hd) || 0, free ? 100 : 0, '']);
  if (!usage.length) {
    // Versandzahlen selbst zählen: Liste der gesendeten Mails (neueste zuerst) bis Monatsanfang durchblättern
    try {
      const now = new Date(), mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(), day = now.toISOString().slice(0, 10);
      let m = 0, t = 0, after = '', done = false;
      for (let i = 0; i < 30 && !done; i++) { // shortcut: max. 3.000 Mails je Abruf (= Free-Kontingent), bei mehr Versand Zähler in der DB führen
        const { j } = await svFetch('https://api.resend.com/emails?limit=100' + (after ? '&after=' + after : ''), { headers: H });
        const L = j?.data || [];
        for (const e of L) { const c = String(e.created_at || '').replace(' ', 'T'); if (c < mon) { done = true; break; } m++; if (c.slice(0, 10) === day) t++; }
        if (!j?.has_more || !L.length) break; after = L[L.length - 1].id;
      }
      usage.push(['E-Mails diesen Monat', m, free ? 3000 : 0, ''], ['E-Mails heute', t, free ? 100 : 0, '']);
    } catch (_e) { /* Liste nicht verfügbar → von Hand */ }
  }
  return { runs, usage, warn: usage.length ? [] : ['Resend liefert keine Versandzahlen – Nutzung bitte von Hand eintragen.'] };
}
// IONOS (ohne Schlüssel): Domain-Status bei DENIC (RDAP) und SSL-Zertifikat aus dem öffentlichen Zertifikats-Log (crt.sh)
async function svIonos() {
  const info: any[] = [], fmt = (d: string) => new Date(d).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
  const [rd, ct] = await Promise.allSettled([svFetch('https://rdap.denic.de/domain/amateur-manager.de'), svFetch('https://crt.sh/?q=amateur-manager.de&output=json&exclude=expired')]);
  if (rd.status === 'fulfilled') {
    const j = rd.value.j || {}, st = (j.status || []).join(', '), ch = (j.events || []).find((e: any) => /changed/i.test(e.eventAction || ''));
    info.push(['Domain amateur-manager.de', (st === 'active' ? 'aktiv' : st || 'unbekannt') + ' (DENIC)', st === 'active' ? '#8fc852' : '#f0c24b']);
    if (ch) info.push(['Domain zuletzt geändert', fmt(ch.eventDate)]);
    info.push(['Ablauf', '.de-Domains laufen nicht ab, solange der IONOS-Vertrag läuft']);
  } else info.push(['Domain', 'Abfrage bei DENIC fehlgeschlagen', '#f0c24b']);
  if (ct.status === 'fulfilled') {
    const L = (ct.value.j || []).filter((c: any) => String(c.name_value || '').split('\n').includes('amateur-manager.de'));
    const c = L.sort((a: any, b: any) => String(b.not_after).localeCompare(String(a.not_after)))[0];
    if (c) { const dl = Math.ceil((new Date(c.not_after + 'Z').getTime() - Date.now()) / 864e5), iss = (String(c.issuer_name).match(/O=([^,]+)/) || [])[1] || '';
      info.push(['SSL-Zertifikat (https)', 'gültig bis ' + fmt(c.not_after + 'Z') + ' · noch ' + dl + ' Tage', dl < 7 ? '#ff9d8f' : dl < 20 ? '#f0c24b' : '#8fc852']);
      info.push(['Zertifikat von', (iss || 'unbekannt') + ' – erneuert sich automatisch (GitHub Pages)']); }
  } else info.push(['SSL-Zertifikat', 'Abfrage fehlgeschlagen (crt.sh)', '#f0c24b']);
  return { ok: true, info };
}
// Eigene Zahlen aus der Datenbank (ohne Schlüssel): Datenbank- und Speichergröße, aktive Nutzer, gezählte Funktionsaufrufe
const SV_CYCLE_DAY = 16; // Abrechnungszeitraum der Organisation beginnt am 16. (Supabase → Usage)
function svCycleStart() { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' })); if (d.getDate() < SV_CYCLE_DAY) d.setMonth(d.getMonth() - 1); d.setDate(SV_CYCLE_DAY); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
async function svOwn(plan: string) {
  const since = svCycleStart(), pro = /pro|team/i.test(plan);
  const { data: o, error } = await admin.rpc('admin_usage_stats', { p_since: since });
  if (error || !o) throw new Error(error?.message || 'keine Daten');
  const fnNote = !o.fn_since ? 'gezählt seit heute' : o.fn_since > since ? 'gezählt seit ' + o.fn_since.slice(8, 10) + '.' + o.fn_since.slice(5, 7) + '.' : '';
  return { cycle: since, usage: [
    ['Datenbank', Math.round(Number(o.db_bytes) / 1e6) / 1000, pro ? 8 : 0.5, 'GB'],
    ['Speicher', Math.round(Number(o.storage_bytes) / 1e6) / 1000, pro ? 100 : 1, 'GB'],
    ['Aktive Nutzer (MAU)', Number(o.mau) || 0, pro ? 100000 : 50000, ''],
    ['Edge-Function-Aufrufe', Number(o.fn_calls) || 0, pro ? 2000000 : 500000, '', fnNote],
  ] };
}
// Admin › Mailings: E-Mails über Resend verschicken (Schlüssel aus server_keys).
// Mehrere Empfänger: BCC = je 50 Empfänger unsichtbar in einer Mail; ohne BCC sehen sich alle (max. 50). Gruppen gehen immer per BCC.
async function mailKey() {
  const { data: kr } = await admin.from('server_keys').select('key').eq('provider', 'resend').maybeSingle();
  if (!kr?.key) throw new HttpError(400, 'Kein Resend-Schlüssel hinterlegt (Admin › Server).');
  const H = { Authorization: 'Bearer ' + kr.key, 'Content-Type': 'application/json' };
  const dom = await fetch('https://api.resend.com/domains', { headers: H }).then((r) => r.json()).catch(() => ({}));
  const d = (dom.data || []).find((x: any) => x.status === 'verified');
  if (!d) throw new HttpError(400, 'Bei Resend ist keine bestätigte Domain eingerichtet.');
  return { key: kr.key, H, from: 'info@' + d.name };
}
async function mailInfo() { const k = await mailKey(); const u = await svResend(k.key, 'free').catch(() => ({ usage: [] })); return { ok: true, from: k.from, reply: 'kontakt@amateur-manager.de', usage: (u as any).usage || [] }; }
async function mailSend(userId: string, body: any) {
  const g = String(body.group || ''), sub = String(body.subject || '').trim().slice(0, 150), txt = String(body.text || '').trim().slice(0, 20000);
  const sig = String(body.sig || '').trim().slice(0, 1000), foot = String(body.foot ?? '').trim().slice(0, 1000), img = /^https:\/\/[^\s"<>]{5,400}$/.test(String(body.img || '')) ? String(body.img) : '';
  if (!['me', 'list', 'tester', 'dev', 'all'].includes(g) || !sub || !txt) throw new HttpError(400, 'Betreff, Text und Empfänger angeben.');
  if (g === 'all' && body.confirm !== true) throw new HttpError(400, 'Versand an alle bitte bestätigen.');
  const att = (Array.isArray(body.att) ? body.att : []).slice(0, 5).map((a: any) => ({ filename: String(a.filename || 'Anhang').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100), content: String(a.content || '') })).filter((a: any) => /^[A-Za-z0-9+/=]+$/.test(a.content));
  if (att.reduce((n: number, a: any) => n + a.content.length, 0) > 5.5e6) throw new HttpError(400, 'Anhänge zusammen höchstens ca. 4 MB.');
  const k = await mailKey();
  const mailOf = async (id: string) => (await admin.auth.admin.getUserById(id)).data?.user?.email || '';
  const ok = (m: string) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(m);
  let to: string[] = String(body.to || '').split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(ok).slice(0, 200);
  if (g === 'me') to.push(await mailOf(userId));
  else if (g === 'tester' || g === 'dev') { const { data } = await admin.from('team_flags').select('user_id').eq(g === 'dev' ? 'devmode' : 'tester', true); for (const r of data || []) to.push(await mailOf(r.user_id)); }
  else if (g === 'all') for (let p = 1; p <= 10; p++) { const { data } = await admin.auth.admin.listUsers({ page: p, perPage: 1000 }); const U = data?.users || []; U.forEach((u: any) => { if (u.email && u.email_confirmed_at) to.push(u.email); }); if (U.length < 1000) break; } // shortcut: max. 10.000 Empfänger, danach in Etappen
  to = [...new Set(to.filter(ok))];
  if (!to.length) throw new HttpError(400, 'Keine Empfänger gefunden.');
  const bcc = g === 'tester' || g === 'dev' || g === 'all' || body.bcc !== false;
  if (!bcc && to.length > 50) throw new HttpError(400, 'Ohne BCC höchstens 50 Empfänger.');
  const e = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
  const para = (t: string) => t.split(/\n{2,}/).map((p) => '<p>' + e(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>') + '</p>').join('');
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#1d2620;max-width:560px">' + para(txt) +
    (sig || img ? '<table cellpadding="0" cellspacing="0" style="margin-top:18px"><tr>' + (img ? '<td style="padding-right:12px;vertical-align:top"><img src="' + e(img) + '" width="44" height="44" alt="" style="border-radius:10px;display:block"></td>' : '') + '<td style="vertical-align:top;font-size:14px;color:#3a463e">' + e(sig).replace(/\n/g, '<br>') + '</td></tr></table>' : '') +
    (foot ? '<hr style="border:0;border-top:1px solid #dde3de;margin:24px 0 12px"><p style="font-size:12px;color:#7b867e">' + e(foot).replace(/\n/g, '<br>') + '</p>' : '') + '</div>';
  const plain = txt + (sig ? '\n\n' + sig : '') + (foot ? '\n\n—\n' + foot : '');
  const base = { from: 'Amateur Manager <' + k.from + '>', reply_to: 'kontakt@amateur-manager.de', subject: sub, html, text: plain, ...(att.length ? { attachments: att } : {}) };
  const groups: string[][] = []; for (let i = 0; i < to.length; i += 50) groups.push(to.slice(i, i + 50));
  let sent = 0, failed = 0, err = '';
  for (const grp of groups) {
    const msg = bcc ? (grp.length === 1 ? { ...base, to: grp } : { ...base, to: [k.from], bcc: grp }) : { ...base, to: grp };
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: k.H, body: JSON.stringify(msg) });
    if (r.ok) sent += grp.length; else { failed += grp.length; err = (await r.json().catch(() => ({}))).message || String(r.status); }
  }
  if (!sent) throw new HttpError(502, 'Resend: ' + err);
  return { ok: true, sent, failed, to: to.length <= 50 ? to : [], from: k.from };
}
// ---------- Admin › Claude-Fenster (nur der Inhaber): Entwurf, Mail an die eigene Login-Adresse, Auftrag an Claude über GitHub Actions
const CW_OWNER = '3609dcec-6835-4b7a-920a-ea30c61ac93c';
const CW_REPO = 'buddy-bots/amateur-manager';
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, '0')).join('');
async function cwList(uid: string) {
  const { data } = await admin.from('claude_items').select('id, kind, text, mode, status, stage, reply, read, run_secs, tokens, created_at, updated_at').eq('user_id', uid).order('created_at', { ascending: true }).limit(300);
  const wk = Date.now() - 7 * 864e5, W = (data || []).filter((x: any) => x.kind === 'claude' && new Date(x.created_at).getTime() > wk);
  return { ok: true, items: data || [], week: { runs: W.length, secs: W.reduce((n: number, x: any) => n + (x.run_secs || 0), 0), tokens: W.reduce((n: number, x: any) => n + (x.tokens || 0), 0) } };
}
async function cwOp(uid: string, op: string, body: any) {
  if (uid !== CW_OWNER) throw new HttpError(403, 'Diese Funktion ist nur für den Inhaber.');
  const txt = String(body.text ?? '').slice(0, 20000);
  if (op === 'cwList') return await cwList(uid);
  if (op === 'cwDraft') { // genau ein Entwurf pro Nutzer
    const { data: d } = await admin.from('claude_items').select('id').eq('user_id', uid).eq('kind', 'draft').maybeSingle();
    if (d) await admin.from('claude_items').update({ text: txt, updated_at: new Date().toISOString() }).eq('id', d.id); else await admin.from('claude_items').insert({ user_id: uid, kind: 'draft', text: txt });
    return { ok: true };
  }
  if (op === 'cwRead') { await admin.from('claude_items').update({ read: true }).eq('user_id', uid).eq('id', +body.id || 0); return { ok: true }; }
  if (!txt.trim()) throw new HttpError(400, 'Erst etwas schreiben.');
  const clearDraft = () => admin.from('claude_items').update({ text: '' }).eq('user_id', uid).eq('kind', 'draft');
  if (op === 'cwMail') {
    const k = await mailKey(); const e = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
    const to = (await admin.auth.admin.getUserById(uid)).data?.user?.email; if (!to) throw new HttpError(400, 'Keine Login-Adresse gefunden.');
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: k.H, body: JSON.stringify({ from: 'Amateur Manager <' + k.from + '>', to: [to], subject: 'Admin-Notiz: ' + txt.trim().split('\n')[0].slice(0, 60), text: txt, html: '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;white-space:pre-wrap">' + e(txt) + '</div>' }) });
    if (!r.ok) throw new HttpError(502, 'Resend: ' + ((await r.json().catch(() => ({}))).message || r.status));
    await admin.from('claude_items').insert({ user_id: uid, kind: 'mail', text: txt, status: 'done' }); await clearDraft();
    return { ok: true };
  }
  if (op === 'cwRun') {
    const mode = body.mode === 'direct' ? 'direct' : body.mode === 'clarify' ? 'clarify' : '';
    if (!mode) throw new HttpError(400, 'Bitte „Direkt umsetzen“ oder „Erst klären“ wählen.');
    const { data: gk } = await admin.from('server_keys').select('key').eq('provider', 'github').maybeSingle();
    if (!gk?.key) throw new HttpError(400, 'Kein GitHub-Schlüssel hinterlegt (Admin › Server › GitHub).');
    const { data: busy } = await admin.from('claude_items').select('id').eq('kind', 'claude').in('status', ['queued', 'running']).gt('created_at', new Date(Date.now() - 3600e3).toISOString()).limit(1);
    if (busy?.length) throw new HttpError(409, 'Ein Auftrag läuft gerade noch – bitte warten, bis er fertig ist.');
    const tok = crypto.randomUUID() + crypto.randomUUID();
    const { data: it, error } = await admin.from('claude_items').insert({ user_id: uid, kind: 'claude', text: txt, mode, status: 'queued', stage: 'gestartet', tok_hash: await sha(tok) }).select('id').single();
    if (error) throw new HttpError(500, error.message);
    if (mode === 'direct') { const { data: S } = await admin.from('saves').select('user_id, state'); if (S?.length) await admin.from('saves_backup').insert(S.map((x: any) => ({ label: 'vor Claude-Auftrag #' + it.id, user_id: x.user_id, state: x.state }))); } // Backup der Spielstände
    const r = await fetch('https://api.github.com/repos/' + CW_REPO + '/dispatches', { method: 'POST', headers: { Authorization: 'Bearer ' + gk.key, Accept: 'application/vnd.github+json', 'User-Agent': 'AmateurManagerAdmin', 'Content-Type': 'application/json' }, body: JSON.stringify({ event_type: 'claude-admin', client_payload: { job: it.id, tok } }) });
    if (!r.ok) { const m = (await r.json().catch(() => ({}))).message || r.status; await admin.from('claude_items').update({ status: 'error', stage: null, tok_hash: null, reply: 'GitHub hat den Start abgelehnt: ' + m }).eq('id', it.id); throw new HttpError(502, 'GitHub: ' + m); }
    await clearDraft();
    return { ok: true, id: it.id };
  }
  throw new HttpError(400, 'Unbekannte Aktion.');
}
// Vom GitHub-Lauf aufgerufen (ohne Login): Ausweis ist das einmalige Token des Auftrags
async function cwJob(body: any) {
  const id = +body.job || 0, tok = String(body.tok || '');
  const { data: it } = await admin.from('claude_items').select('*').eq('id', id).eq('kind', 'claude').maybeSingle();
  if (!it || !tok || !it.tok_hash || it.tok_hash !== await sha(tok) || it.status === 'done' || it.status === 'error') throw new HttpError(403, 'Auftrag unbekannt oder schon beendet.');
  const a = String(body.action || '');
  if (a === 'fetch') {
    await admin.from('claude_items').update({ status: 'running', stage: 'arbeitet', updated_at: new Date().toISOString() }).eq('id', id);
    const { data: H } = await admin.from('claude_items').select('id, text, mode, reply, created_at').eq('user_id', it.user_id).eq('kind', 'claude').lt('id', id).order('id', { ascending: false }).limit(12);
    return { ok: true, id, text: it.text, mode: it.mode, history: (H || []).reverse() };
  }
  if (a === 'stage') { await admin.from('claude_items').update({ stage: String(body.stage || '').slice(0, 40), updated_at: new Date().toISOString() }).eq('id', id); return { ok: true }; }
  if (a === 'done' || a === 'fail') {
    await admin.from('claude_items').update({ status: a === 'done' ? 'done' : 'error', stage: null, reply: String(body.reply || (a === 'fail' ? 'Der Lauf ist abgebrochen.' : '')).slice(0, 30000), run_secs: Math.max(0, Math.round(+body.secs || 0)) || null, tokens: Math.max(0, Math.round(+body.tokens || 0)) || null, tok_hash: null, updated_at: new Date().toISOString() }).eq('id', id);
    return { ok: true };
  }
  throw new HttpError(400, 'Unbekannte Aktion.');
}
async function svGithub(key: string) { const r = await fetch('https://api.github.com/repos/' + CW_REPO, { headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json', 'User-Agent': 'AmateurManagerAdmin' } }); if (!r.ok) throw new Error('GitHub-Schlüssel ungültig (' + r.status + ')'); return { usage: [] }; }
// Admin › Partner: Firmen-Vorschläge aus OpenStreetMap – Gebiet erst über Nominatim als Rechteck bestimmen (viel leichter als eine Gebietssuche), dann Overpass im Rechteck
async function osmSuche(name: string, land: boolean, sel: string) {
  if (!name || name.length > 80 || !sel || sel.length > 900 || !/^(nwr\[[^;]{1,160}\]\(area\.a\);)+$/.test(sel)) throw new HttpError(400, 'Ungültige Anfrage.');
  const UA = { 'User-Agent': 'AmateurManagerAdmin/1.0 (kontakt@amateur-manager.de)', 'Accept-Language': 'de' };
  const tf = async (u: string, init: RequestInit, ms: number) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { return await fetch(u, { ...init, signal: c.signal }); } finally { clearTimeout(t); } };
  // Gebiet direkt als OSM-Verwaltungsgrenze (Land = admin_level 4, Kreis = 6) – kein Nominatim mehr (blockt Server-Anfragen)
  const nm = name.replace(/["\\]/g, ''), rx = nm.replace(/[.*+?^${}()|[\]]/g, '\\$&');
  const area = land ? 'area["boundary"="administrative"]["admin_level"="4"]["name"="' + nm + '"]->.a;' : 'area["boundary"="administrative"]["admin_level"="6"]["name"~"^(Kreis |Landkreis |Rhein-Kreis |Städteregion |Region )?' + rx + '"]->.a;';
  const q = '[out:json][timeout:50];' + area + '(' + sel + ');out tags center 300;';
  const srv = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  let last = ''; const t0 = Date.now();
  for (const u of srv) { if (Date.now() - t0 > 80000) break; try { const r = await tf(u, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }, 55000); const t = await r.text(); if (!r.ok) { last = 'Fehler ' + r.status; continue; } const j = JSON.parse(t); if (j.remark && /error|timed out/i.test(j.remark) && !(j.elements || []).length) { last = 'Zeitüberschreitung'; continue; } return { ok: true, elements: j.elements || [] }; } catch (e) { last = String((e as Error).message || e).slice(0, 60); } }
  throw new HttpError(503, 'OpenStreetMap antwortet gerade nicht (' + last + ').');
}
// Admin › Marketing: öffentliche Kanaldaten (YouTube-Kanalseite, Instagram-Vorschau) für die Kanal-Analyse
async function kanalDaten(ch: string, name: string) {
  const h = name.replace(/^@/, '').replace(/^https?:\/\/[^/]+\//, '').replace(/[/?#].*$/, '').trim();
  if (!/^[A-Za-z0-9._-]{2,40}$/.test(h)) throw new HttpError(400, 'Kanalname fehlt.');
  const get = async (u: string, ua: string) => { try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 9000); const r = await fetch(u, { headers: { 'User-Agent': ua, 'Accept-Language': 'de-DE,de;q=0.9' }, signal: c.signal }); clearTimeout(t); return { s: r.status, t: r.ok ? await r.text() : '' }; } catch (_e) { return { s: 0, t: '' }; } };
  const num = (x: string) => { const m = String(x || '').replace(/ /g, ' ').match(/([\d.,]+)\s*(Mio|Tsd|K|M)?/i); if (!m) return null; let v = parseFloat(m[1].replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); const u = (m[2] || '').toLowerCase(); if (u === 'mio' || u === 'm') v *= 1e6; else if (u === 'tsd' || u === 'k') v *= 1e3; return Math.round(v); };
  const unq = (x: string) => { try { return JSON.parse('"' + x + '"'); } catch (_e) { return x; } };
  if (ch === 'yt') {
    const r = await get('https://www.youtube.com/@' + h + '/about', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36');
    if (!r.t) return { ok: true, exists: r.s === 404 ? false : null, status: r.s };
    const sub = r.t.match(/"subscriberCountText":\{"accessibility":\{"accessibilityData":\{"label":"([^"]+)"/) || r.t.match(/"subscriberCountText":"([^"]+)"/) || r.t.match(/([\d.,]+\s*(?:Mio\.?|Tsd\.?)?)\s*Abonnenten/);
    const vid = r.t.match(/"videoCountText":"([^"]+)"/) || r.t.match(/"videosCountText":\{"runs":\[\{"text":"([^"]+)"/) || r.t.match(/([\d.,]+)\s*Videos/);
    const desc = r.t.match(/"channelMetadataRenderer":\{"title":"[^"]*","description":"((?:[^"\\]|\\.)*)"/);
    const view = r.t.match(/"viewCountText":"([^"]+)"/);
    return { ok: true, exists: true, followers: sub ? num(sub[1]) : null, posts: vid ? num(vid[1]) : null, views: view ? num(view[1]) : null, bio: desc ? unq(desc[1]) : '', links: [...new Set((r.t.match(/https?:\\?\/\\?\/[^"\\ ]*amateur-manager\.de[^"\\ ]*/g) || []).map((x) => x.replace(/\\\//g, '/')))].slice(0, 5) };
  }
  const r = await get('https://www.instagram.com/' + h + '/', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)');
  if (!r.t) return { ok: true, exists: r.s === 404 ? false : null, status: r.s };
  const og = (r.t.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/) || r.t.match(/<meta[^>]+content="([^"]*)"[^>]+property="og:description"/) || [])[1] || '';
  const d = og.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&');
  const f = d.match(/([\d.,]+\s*(?:Mio\.?|Tsd\.?|[KM])?)\s*(?:Follower|Followers)/i), po = d.match(/([\d.,]+\s*(?:Tsd\.?|K)?)\s*(?:Beiträge|Posts)/i);
  const bio = (d.split(/ - |: „|: "/).slice(1).join(' - ') || '').replace(/["“”]$/, '');
  return { ok: true, exists: !!og || null, followers: f ? num(f[1]) : null, posts: po ? num(po[1]) : null, bio, links: [...new Set(r.t.match(/https?:\/\/[^"' <]*amateur-manager\.de[^"' <]*/g) || [])].slice(0, 5) };
}
// Admin › Lizenzen: Kontaktdaten eines Vereins von fussball.de (Adresse, Ansprechpartner, Website) und E-Mail von der Vereins-Website (Startseite / Impressum)
async function vereinKontakt(vid: string) {
  if (!/^[0-9A-Z]{20,40}$/.test(vid)) throw new HttpError(400, 'Vereins-ID fehlt.');
  const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; AmateurManagerAdmin/1.0; +https://amateur-manager.de)', 'Accept-Language': 'de-DE' };
  const get = async (u: string) => { try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 8000); const r = await fetch(u, { headers: UA, signal: c.signal, redirect: 'follow' }); clearTimeout(t); return r.ok ? await r.text() : ''; } catch (_e) { return ''; } };
  const txt = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const html = await get('https://www.fussball.de/verein/-/id/' + vid);
  const val = (label: string) => { const m = html.match(new RegExp('<div class="value">((?:(?!<div class="value">)[\\s\\S]){0,400}?)</div>\\s*<div class="label">' + label + '</div>')); return m ? txt(m[1]) : ''; };
  const out: Record<string, string> = { adresse: val('Adresse'), person: val('Ansprechpartner'), web: '', mail: '' };
  const wm = html.match(/<div class="value">\s*<a href="(https?:\/\/[^"]+)"[^>]*>[^<]*<\/a>\s*<\/div>\s*<div class="label">Website<\/div>/); if (wm) out.web = wm[1];
  if (out.web) { const bad = /(fussball\.de|example|sentry|wixpress|domain\.)/i; const find = (h: string) => { const ms = (h.replace(/&#64;|\[at\]|\(at\)/gi, '@').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).filter((x) => !bad.test(x) && !/\.(png|jpg|gif|webp|svg)$/i.test(x)); return ms[0] || ''; };
    const home = await get(out.web); out.mail = find(home);
    if (!out.mail) { const im = home.match(/href="([^"]*impressum[^"]*)"/i); if (im) { try { out.mail = find(await get(new URL(im[1], out.web).href)); } catch (_e) { /* ungültiger Link */ } } } }
  return { ok: true, ...out };
}
async function svAdmin(op: string, body: any) {
  if (op === 'srvKeySet') {
    const p = String(body.provider || ''); if (!SV_PROV.includes(p)) throw new HttpError(400, 'Unbekannter Anbieter.');
    const k = String(body.key || '').trim();
    if (!k) { await admin.from('server_keys').delete().eq('provider', p); return { ok: true }; }
    if (k.length < 8 || k.length > 500 || /\s/.test(k)) throw new HttpError(400, 'Der Schlüssel sieht ungültig aus.');
    const { error } = await admin.from('server_keys').upsert({ provider: p, key: k, updated_at: new Date().toISOString() }, { onConflict: 'provider' });
    if (error) throw new HttpError(500, 'Schlüssel konnte nicht gespeichert werden.');
    return { ok: true };
  }
  if (op === 'srvUsage') {
    const { data } = await admin.from('server_keys').select('provider, key, updated_at');
    const plans = (body.plans && typeof body.plans === 'object') ? body.plans : {};
    const res: Record<string, any> = {};
    await Promise.all((data || []).map(async (r: any) => {
      const base = { hint: '…' + String(r.key).slice(-4), keyAt: r.updated_at };
      try { res[r.provider] = { ...base, ok: true, ...(r.provider === 'supabase' ? await svSupabase(r.key) : r.provider === 'railway' ? await svRailway(r.key) : r.provider === 'github' ? await svGithub(r.key) : await svResend(r.key, String(plans.resend || ''))) }; }
      catch (e) { res[r.provider] = { ...base, ok: false, err: (e as Error).message }; }
    }));
    try { res.ionos = await svIonos(); } catch (_e) { /* optional */ }
    // Supabase: eigene Zahlen immer dazu (auch ohne Schlüssel); was Supabase selbst liefert, hat Vorrang
    try {
      const sb = res.supabase && res.supabase.ok ? res.supabase : (res.supabase = { hint: res.supabase?.hint, ok: true, own: true, runs: [], usage: [], warn: res.supabase ? ['Supabase-Abruf: ' + res.supabase.err] : [] });
      const own = await svOwn(String(sb.plan || plans.supabase || ''));
      const have = new Set((sb.usage || []).map((u: any) => u[0]));
      sb.usage = (sb.usage || []).concat(own.usage.filter((u: any) => !have.has(u[0])));
      sb.cycle = sb.cycle || own.cycle;
    } catch (_e) { /* eigene Zahlen optional */ }
    return { at: new Date().toISOString(), res };
  }
  throw new HttpError(400, 'Unbekannte Anfrage.');
}

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

function cors(origin: string | null) {
  const ok = origin && (ORIGINS.includes(origin) || LOCAL.test(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

async function reply(req: Request, body: unknown, status = 200) {
  const headers: Record<string, string> = { ...cors(req.headers.get('Origin')), 'Content-Type': 'application/json' };
  const json = JSON.stringify(body);
  if (json.length > 4096 && (req.headers.get('Accept-Encoding') || '').includes('gzip')) {
    const buf = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    headers['Content-Encoding'] = 'gzip';
    return Object.assign(new Response(buf, { status, headers }), { _n: buf.length }); // _n: gesendete Bytes für usage_user
  }
  return Object.assign(new Response(json, { status, headers }), { _n: json.length });
}

// Datum in deutscher Zeit (für tägliche Belohnung, nie die Uhr des Geräts)
function berlinDay() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
}

// Spielstand-Zwischenspeicher je Server-Instanz: Bei jedem Zug wird nur die Version geprüft statt der ganze Spielstand (~160 KB) neu geladen (spart Egress).
// Andere Geräte/Instanzen erhöhen die Version → Eintrag veraltet und wird neu geladen; persist() schützt zusätzlich über .eq('version').
const SAVE_CACHE = new Map<string, { uid: string; version: number; json: string; engine_version: string; joker_date: string | null }>();
function cachePut(saveId: string, uid: string, version: number, S: any, engine_version: string, joker_date: string | null) {
  SAVE_CACHE.delete(saveId);
  SAVE_CACHE.set(saveId, { uid, version, json: JSON.stringify(S), engine_version, joker_date });
  while (SAVE_CACHE.size > 30) SAVE_CACHE.delete(SAVE_CACHE.keys().next().value!);
}
async function loadSave(userId: string, saveId: string) {
  const c = SAVE_CACHE.get(saveId);
  if (c && c.uid === userId) {
    const { data: v } = await admin.from('saves').select('version').eq('id', saveId).eq('user_id', userId).maybeSingle();
    if (!v) { SAVE_CACHE.delete(saveId); throw new HttpError(404, 'Spielstand nicht gefunden.'); }
    // Kopie aus dem Text: Aktionen ändern den Spielstand direkt, der Zwischenspeicher bleibt so unberührt
    if (v.version === c.version) return { id: saveId, state: JSON.parse(c.json), version: c.version, engine_version: c.engine_version, joker_date: c.joker_date };
  }
  // joker_snap wird nur beim Einsetzen des Jokers gebraucht (eigene Abfrage); joker_date ist immer zusammen mit ihm gesetzt
  const { data, error } = await admin.from('saves').select('id, state, version, engine_version, joker_date').eq('id', saveId).eq('user_id', userId).single();
  if (error || !data) throw new HttpError(404, 'Spielstand nicht gefunden.');
  cachePut(saveId, userId, data.version, data.state, data.engine_version, data.joker_date);
  return data;
}

function prepare(S: any, profile: any) {
  S.xp = Number(profile.xp) || 0; S._now = new Date().toISOString();
  S._devOk = !!profile.devOk; S._dev = S._devOk && !!S.devOn; if (!S._devOk) S.devOn = false;
  const l = MGR.levelOf(S.xp).lvl;
  if (l > (S.mlvl || 1)) { S.skc = (S.skc || 0) + (l - (S.mlvl || 1)); (S.skcLog = S.skcLog || []).unshift([S.date, 'Manager-Level ' + l, l - (S.mlvl || 1)]); S.mlvl = l; }
  return S;
}

function meta(S: any) {
  const v = MGR.view(S, D);
  return { club: v.club || null, league: v.liga || null, season: S.season || null };
}

async function persist(userId: string, saveId: string, S: any, sv: any, extra: Record<string, unknown> = {}) {
  const version = sv.version;
  const m = meta(S);
  const { data, error } = await admin.from('saves')
    .update({ state: S, version: version + 1, summary: MGR.summary(S, D) || {}, club_name: m.club, league_name: m.league, season: m.season, updated_at: new Date().toISOString(), ...extra })
    .eq('id', saveId).eq('user_id', userId).eq('version', version).select('version').single();
  if (error || !data) { SAVE_CACHE.delete(saveId); throw new HttpError(409, 'Der Spielstand wurde inzwischen an anderer Stelle geändert. Bitte neu laden.'); }
  cachePut(saveId, userId, data.version, S, sv.engine_version, extra.joker_date !== undefined ? extra.joker_date as string | null : sv.joker_date);
  return { state: S, version: data.version };
}

// Sicherungspunkt alle 10 Minuten (nicht mitten im Live-Spiel); die letzten 3 je Spielstand bleiben
const SNAP_AT = new Map<string, number>();
async function autoSnap(userId: string, saveId: string, S: any) {
  if (S.live && !S.live.done) return;
  const lab = 'auto:' + saveId, now = Date.now();
  let last = SNAP_AT.get(saveId);
  if (last === undefined) {
    const { data } = await admin.from('saves_backup').select('taken_at').eq('label', lab).order('taken_at', { ascending: false }).limit(1).maybeSingle();
    last = data ? Date.parse(data.taken_at) : 0; SNAP_AT.set(saveId, last);
  }
  if (now - last < 10 * 60e3) return;
  SNAP_AT.set(saveId, now);
  await admin.from('saves_backup').insert({ label: lab, user_id: userId, state: S });
  const { data: old } = await admin.from('saves_backup').select('id').eq('label', lab).order('taken_at', { ascending: false }).range(3, 50);
  if (old && old.length) await admin.from('saves_backup').delete().in('id', old.map((r: any) => r.id));
}

// Joker verfügbar: Snapshot vom heutigen Spieltag, Spiel vorbei
function jokerOk(S: any, sv: any) {
  return !!(sv.joker_date && sv.joker_date === S.date && !S.live && (S.jokers || 0) > 0);
}

// "Weiter"-Lauf: simuliert Tag für Tag bis zum nächsten Halt (wie früher im Browser)
function runSim(S: any, mode: string) {
  const openMails = (V: any) => (V && V.mails ? V.mails.filter((m: any) => !m.answered).length : 0);
  let V = MGR.view(S, D);
  const mails0 = openMails(V), inbox0 = S.inbox && S.inbox.length ? S.inbox[0] : null;
  let steps = 0, levelUp: any = null, info = '';
  for (;;) {
    const r = MGR.act(S, D, 'sim', { mode: 'day', auto: mode === 'match' });
    steps++; if (r && r.levelUp && !levelUp) levelUp = r.levelUp; if (r && r.info) info = r.info;
    V = MGR.view(S, D);
    const stop = mode === 'day' || V.fired || V.twPop || V.cupPop || V.weekNeed || V.potsPop || V.unlockNote || V.posPop || V.trPop || V.kitNeed || V.trialRes || V.pressPending || V.spNeed || V.starPop || V.pending || V.blockMails || V.matchToday || V.seasonRep || V.needAlloc || levelUp || V.trainToday || (V.prep && (V.prep.need || V.prep.info)) || (V.priv && V.priv.fam && V.priv.fam.pend) || steps > 150 ||
      (mode === 'event' && (openMails(V) > mails0 || (S.inbox[0] !== inbox0 && /^(ereignis|transfer|verein|erfolg)$/.test(S.inbox[0].k))));
    if (stop) break;
  }
  return { steps, levelUp, info };
}

async function addXp(userId: string, profile: any, delta: number) {
  if (!(delta > 0)) return;
  await admin.from('profiles').update({ xp: (Number(profile.xp) || 0) + Math.round(delta) }).eq('id', userId);
  profile.xp = (Number(profile.xp) || 0) + Math.round(delta);
}

// ---------- Freundesliga: Wochenpunkte (Mo–So, deutsche Zeit) – Sieg 3, Unentschieden 1, Tagesmission 2, Karriere-Mission 5, +1 je 5 % mehr Follower
function flWeek(d = new Date()): string { const b = new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Berlin' })); const wd = (b.getDay() + 6) % 7; b.setDate(b.getDate() - wd); return b.getFullYear() + '-' + String(b.getMonth() + 1).padStart(2, '0') + '-' + String(b.getDate()).padStart(2, '0'); }
function flCnt(S: any) { const m = S.mcnt || {}; return { w: m.win || 0, d: m.draw || 0, dm: m.dmdone || 0, cm: S.cmi || 0, fol: Math.round(S.follow || 0) }; }
function flPts(b: any, c: any) { const g = (k: string) => Math.max(0, (c[k] || 0) - (b[k] || 0)); return g('w') * 3 + g('d') + g('dm') * 2 + g('cm') * 5 + Math.floor(Math.max(0, (c.fol || 0) - (b.fol || 0)) / Math.max(1, b.fol || 1) * 100 / 5); }
async function flUpdate(userId: string, saveId: string, S: any) {
  try {
    const week = flWeek(), c = flCnt(S);
    const { data: row } = await admin.from('fl_week').select('*').eq('user_id', userId).eq('week', week).maybeSingle();
    if (!row) { await admin.from('fl_week').insert({ user_id: userId, week, save_id: saveId, base: c, cur: c, acc: 0, pts: 0 }); return; }
    let base = row.base || {}, acc = row.acc || 0;
    if (row.save_id !== saveId) { acc += flPts(base, row.cur || {}); base = c; } // anderer Spielstand: bisherige Punkte bleiben, neu gezählt ab hier
    const pts = acc + flPts(base, c);
    await admin.from('fl_week').update({ save_id: saveId, base, cur: c, acc, pts, updated_at: new Date().toISOString() }).eq('user_id', userId).eq('week', week);
  } catch (_e) { /* Freundesliga ist optional */ }
}
// Wochensieger belohnen (beim ersten Start in der neuen Woche): Platz 1 = 100 XP, 2 = 60, 3 = 30
async function flReward(userId: string, profile: any) {
  try {
    const d = new Date(); d.setDate(d.getDate() - 7); const last = flWeek(d);
    const { data: mine } = await admin.from('fl_week').select('pts, rewarded').eq('user_id', userId).eq('week', last).maybeSingle();
    if (!mine || mine.rewarded) return null;
    const { data: frs } = await admin.from('friends').select('user_id, friend_id').eq('status', 'ok').or('user_id.eq.' + userId + ',friend_id.eq.' + userId).limit(300);
    const ids = (frs || []).map((f: any) => f.user_id === userId ? f.friend_id : f.user_id).filter((x: string) => x && x !== userId);
    let others: any[] = [];
    if (ids.length) { const { data: ws } = await admin.from('fl_week').select('user_id, pts').eq('week', last).in('user_id', ids); others = ws || []; }
    // Wertung nur, wenn mindestens 3 aktiv spielen (ich + 2 Freunde mit Punkten in der Woche); mehr Freunde sind kein Nachteil
    others = others.filter((o: any) => (o.pts || 0) > 0);
    if (others.length < 2 || !(mine.pts > 0)) { await admin.from('fl_week').update({ rewarded: true }).eq('user_id', userId).eq('week', last); return null; }
    const rank = 1 + others.filter((o: any) => o.pts > mine.pts).length, n = others.length + 1, xp = [0, 100, 60, 30][rank] || 0;
    await admin.from('fl_week').update({ rewarded: true, rank }).eq('user_id', userId).eq('week', last);
    if (xp) await addXp(userId, profile, xp);
    return { week: last, rank, n, xp, pts: mine.pts };
  } catch (_e) { return null; }
}

function sanitize(action: string, params: any) {
  const p = params && typeof params === 'object' ? { ...params } : {};
  delete p._srv; // nur der Server setzt Bonus-Belohnungen
  if (action === 'dailyCheck') p.today = berlinDay(); // Serverzeit statt Geräteuhr
  return p;
}

async function handle(req: Request, userId: string, body: any) {
  if (body && body.op === 'handoffState') {
    // wird vom PC alle paar Sekunden gefragt → als Erstes und ohne weitere Abfragen beantworten
    const { data: h } = await admin.from('handoffs').select('status, created_at').eq('code', String(body.code || '')).eq('user_id', userId).maybeSingle();
    if (!h || Date.now() - Date.parse(h.created_at) > 15 * 60000) return { status: 'expired' };
    return { status: h.status };
  }
  try { await refreshMedia(); } catch (_e) { /* Bilder sind optional */ }
  try { await refreshCfg(body && body.op === 'cfgReload'); } catch (_e) { /* Vorgaben sind optional */ }
  const { data: profile } = await admin.from('profiles').select('id, display_name, xp, terms_accepted_at, patch_note_accepted_at, is_admin, bonus, created_at, access_at, access_until, birth_year, signup_src').eq('id', userId).single();
  if (!profile) throw new HttpError(403, 'Profil fehlt.');
  // Entwicklermodus: nur Admin oder im Admin markierte Spieler (team_flags.devmode)
  { let dm = !!profile.is_admin; if (!dm) { const { data: tfx } = await admin.from('team_flags').select('devmode').eq('user_id', userId).maybeSingle(); dm = !!(tfx && tfx.devmode); } (profile as any).devOk = dm; }
  const ready = !!(profile.terms_accepted_at && profile.patch_note_accepted_at);
  const op = String(body.op || '');

  if (op === 'init') {
    const flr = await flReward(userId, profile);
    await admin.from('daily_logins').upsert({ user_id: userId, day: berlinDay() }, { onConflict: 'user_id,day', ignoreDuplicates: true });
    const { data: saves } = await admin.from('saves').select('id, mode, engine_version, club_name, league_name, season, updated_at').eq('user_id', userId).order('updated_at', { ascending: false });
    return { profile: { name: profile.display_name, xp: profile.xp, level: MGR.levelOf(Number(profile.xp) || 0), ready, admin: profile.is_admin, access: hasAccess(profile), accessExpired: !!(profile.access_at && !hasAccess(profile)), accessUntil: profile.access_until || null, flReward: flr }, saves: saves || [], engineVersion: ENGINE_VERSION, today: berlinDay() };
  }
  if (op === 'keyRedeem') {
    // Zugangscode einmalig einlösen
    if (hasAccess(profile)) return { ok: true, already: true };
    const code = String(body.code || '').replace(/\D/g, '');
    if (code.length !== 8) throw new HttpError(400, 'Der Zugangscode hat 8 Ziffern.');
    const { data: k } = await admin.from('access_keys').update({ used_by: userId, used_at: new Date().toISOString() }).eq('code', code).is('used_by', null).gte('valid_until', new Date().toISOString().slice(0, 10)).select('code, valid_until').maybeSingle();
    if (!k) throw new HttpError(400, 'Dieser Zugangscode ist ungültig, abgelaufen oder wurde schon benutzt.');
    await admin.from('profiles').update({ access_at: new Date().toISOString(), access_until: k.valid_until }).eq('id', userId);
    return { ok: true };
  }
  if ((op === 'new' || op === 'load' || op === 'act') && !hasAccess(profile)) throw new HttpError(403, profile.access_at ? 'Dein Testzugang ist abgelaufen. Für weiteres Spielen brauchst du einen neuen Zugangscode.' : 'Zum Spielen brauchst du einen Zugangscode.');
  if (op === 'export') {
    const [saves, tickets, msgs, purchases, favs, logins] = await Promise.all([
      admin.from('saves').select('id, mode, engine_version, club_name, league_name, season, created_at, updated_at, state').eq('user_id', userId),
      admin.from('feedback_tickets').select('ticket_no, message, answer, answered_at, created_at').eq('user_id', userId),
      admin.from('wa_messages').select('from_user, to_user, body, read_at, created_at').or('from_user.eq.' + userId + ',to_user.eq.' + userId),
      admin.from('purchases').select('product, mode, amount_cents, currency, status, created_at').eq('user_id', userId),
      admin.from('wa_favorites').select('contact, created_at').eq('user_id', userId),
      admin.from('daily_logins').select('day').eq('user_id', userId),
    ]);
    const { data: prof } = await admin.from('profiles').select('display_name, birth_year, lang, created_at, last_seen_at, xp, terms_accepted_at, patch_note_accepted_at').eq('id', userId).single();
    const { data: au } = await admin.auth.admin.getUserById(userId);
    return { exportedAt: new Date().toISOString(), account: { email: au?.user?.email, provider: au?.user?.app_metadata?.provider, created_at: au?.user?.created_at }, profile: prof, saves: saves.data, feedback: tickets.data, chat: msgs.data, purchases: purchases.data, favorites: favs.data, dailyLogins: logins.data };
  }
  if (op === 'deleteAccount') {
    if (body.confirm !== 'LÖSCHEN') throw new HttpError(400, 'Bitte zur Bestätigung LÖSCHEN eingeben.');
    const { data: files } = await admin.storage.from('avatars').list(userId);
    if (files && files.length) await admin.storage.from('avatars').remove(files.map((f: any) => userId + '/' + f.name));
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw new HttpError(500, 'Konto konnte nicht gelöscht werden.');
    return { ok: true };
  }
  if (!ready) throw new HttpError(403, 'Bitte zuerst das Profil vervollständigen.');

  if (op === 'handoff') {
    // PC zeigt einen QR-Code; das Handy meldet sich damit, der PC muss bestätigen
    await admin.from('handoffs').delete().eq('user_id', userId);
    const code = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
    const sid = body.saveId && /^[0-9a-f-]{36}$/.test(String(body.saveId)) ? String(body.saveId) : null;
    const { error } = await admin.from('handoffs').insert({ code, user_id: userId, save_id: sid });
    if (error) throw new HttpError(500, 'Code konnte nicht erstellt werden.');
    return { ok: true, code };
  }
  if (op === 'handoffApprove') {
    const { data: h } = await admin.from('handoffs').select('status, created_at').eq('code', String(body.code || '')).eq('user_id', userId).maybeSingle();
    if (!h || h.status !== 'scanned' || Date.now() - Date.parse(h.created_at) > 15 * 60000) throw new HttpError(400, 'Die Anfrage ist abgelaufen.');
    if (!body.ok) { await admin.from('handoffs').update({ status: 'denied' }).eq('code', String(body.code)); return { ok: true }; }
    const { data: u } = await admin.auth.admin.getUserById(userId);
    if (!u?.user?.email) throw new HttpError(400, 'Für dieses Konto ist kein Handy-Login möglich.');
    const { data: lk, error: le } = await admin.auth.admin.generateLink({ type: 'magiclink', email: u.user.email });
    if (le || !lk?.properties?.hashed_token) throw new HttpError(500, 'Freigabe fehlgeschlagen.');
    await admin.from('handoffs').update({ status: 'approved', hash: lk.properties.hashed_token }).eq('code', String(body.code));
    return { ok: true };
  }
  if (op === 'new') {
    const { count } = await admin.from('saves').select('id', { count: 'exact', head: true }).eq('user_id', userId);
    if ((count || 0) >= MAX_SAVES) throw new HttpError(400, 'Maximal ' + MAX_SAVES + ' Spielstände – bitte erst einen löschen.');
    const self = body.self && typeof body.self.pos === 'string' ? { pos: body.self.pos.slice(0, 3) } : null;
    const xp = Number(profile.xp) || 0;
    const reg = body.team ? await regFor(String(body.team)) : null;
    const needL = reg ? MGR.LIGA_LVL[reg.lvl] || 0 : 0;
    if (needL >= 999) throw new HttpError(403, 'Vereine ab der Regionalliga sind im Amateur Manager nicht wählbar.');
    if (needL && MGR.levelOf(xp).lvl < needL) throw new HttpError(403, 'Vereine aus der ' + ((reg as any).lv[reg.lvl] || {}).name + ' kannst du ab Manager-Level ' + needL + ' wählen.');
    let S: any;
    // Spielertrainer bekommt dein echtes Alter (Geburtsjahr aus dem Profil)
    if (self && profile.birth_year) (self as any).age = Math.max(16, Math.min(45, 2026 - Number(profile.birth_year)));
    try { S = MGR.newGame(D, { mgr: profile.display_name.split(' ')[0], full: profile.display_name, xp, mlvl: MGR.levelOf(xp).lvl, self, reg }); }
    catch (e) { throw new HttpError(400, (e as Error).message || String(e)); }
    const m = meta(S);
    const { data, error } = await admin.from('saves').insert({ user_id: userId, mode: 'single', engine_version: ENGINE_VERSION, state: S, summary: MGR.summary(S, D) || {}, club_name: m.club, league_name: m.league, season: m.season }).select('id, version').single();
    if (error) throw new HttpError(500, 'Spielstand konnte nicht angelegt werden.');
    return { saveId: data.id, version: data.version, state: S };
  }

  if (op === 'refInfo') return await refInfo(userId, profile);
  if (op === 'refClaim') return await refClaim(userId, profile, String(body.code || ''));
  if (op === 'srcSet') { // Herkunft eines neuen Spielers, nur einmal und nur in den ersten 14 Tagen
    const src = String(body.src || '').toLowerCase(); if (!['instagram', 'youtube', 'whatsapp', 'tiktok', 'facebook', 'discord'].includes(src) || profile.signup_src || Date.now() - new Date(profile.created_at).getTime() > 14 * 864e5) return { ok: false };
    await admin.from('profiles').update({ signup_src: src }).eq('id', userId).is('signup_src', null); return { ok: true }; }
  if (op === 'refMission') return await refMission(userId, profile, String(body.k || ''));
  if (op === 'srvKeySet' || op === 'srvUsage') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await svAdmin(op, body); }
  if (op.startsWith('cw')) return await cwOp(userId, op, body);
  if (op === 'mailInfo') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await mailInfo(); }
  if (op === 'mailSend') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await mailSend(userId, body); }
  if (op === 'osmSuche') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await osmSuche(String(body.name || ''), !!body.land, String(body.sel || '')); }
  if (op === 'kanalAnalyse') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await kanalDaten(String(body.ch || ''), String(body.name || '')); }
  if (op === 'vereinKontakt') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await vereinKontakt(String(body.vid || '')); }
  if (op === 'refAdmin') { if (!profile.is_admin) throw new HttpError(403, 'Nur für Admins.'); return await refAdmin(String(body.add || ''), String(body.label || ''), userId); }
  const saveId = String(body.saveId || '');
  if (!/^[0-9a-f-]{36}$/.test(saveId)) throw new HttpError(400, 'Spielstand fehlt.');

  if (op === 'load') {
    const sv = await loadSave(userId, saveId);
    // Laden zählt als Benutzung (Spielstände werden nach 3 Monaten ohne Nutzung gelöscht)
    await admin.from('saves').update({ updated_at: new Date().toISOString() }).eq('id', saveId).eq('user_id', userId);
    const S = prepare(sv.state, profile);
    return { saveId, version: sv.version, engineVersion: sv.engine_version, state: S, joker: jokerOk(S, sv) };
  }
  if (op === 'restore') {
    const sv = await loadSave(userId, saveId);
    const { data: bk } = await admin.from('saves_backup').select('state, taken_at').eq('label', 'auto:' + saveId).eq('user_id', userId).order('taken_at', { ascending: false }).limit(1).maybeSingle();
    if (!bk) throw new HttpError(404, 'Für diesen Spielstand gibt es noch keinen Sicherungspunkt.');
    // aktuellen Stand vorher aufheben, damit nichts verloren geht
    await admin.from('saves_backup').insert({ label: 'vor Wiederherstellung:' + saveId, user_id: userId, state: sv.state });
    const r = await persist(userId, saveId, bk.state, sv, { joker_snap: null, joker_date: null });
    return { saveId, version: r.version, engineVersion: sv.engine_version, state: prepare(r.state, profile), joker: false, at: bk.taken_at };
  }
  if (op === 'delete') {
    SAVE_CACHE.delete(saveId);
    const { error } = await admin.from('saves').delete().eq('id', saveId).eq('user_id', userId);
    if (error) throw new HttpError(500, 'Löschen fehlgeschlagen.');
    return { ok: true };
  }
  if (op === 'act') {
    const action = String(body.action || '');
    if (!/^[a-zA-Z0-9]{1,40}$/.test(action)) throw new HttpError(400, 'Ungültige Aktion.');
    const sv = await loadSave(userId, saveId);
    if (body.version != null && Number(body.version) !== sv.version) throw new HttpError(409, 'Der Spielstand wurde inzwischen an anderer Stelle geändert. Bitte neu laden.');
    const S = prepare(sv.state, profile);
    const xpBefore = S.xpGame || 0;
    const extra: Record<string, unknown> = {};
    if ((action === 'liveStart' || action === 'instantMatch') && (S.jokers || 0) > 0) { extra.joker_snap = JSON.parse(JSON.stringify(S)); extra.joker_date = S.date; }
    const params = sanitize(action, body.params);
    let credit: any = null;
    if (action === 'bonusRedeem') { credit = (profile.bonus || {}).cr || {}; if (!(credit.j > 0 || credit.h > 0)) throw new HttpError(422, 'Kein Bonus-Guthaben vorhanden.'); params._srv = { j: credit.j | 0, h: credit.h | 0 }; }
    let r: any;
    // Neuer Kalendertag, während das Spiel offen ist: Tagesmissionen (und Login-Bonus) auch ohne Neuladen erneuern
    if (action !== 'dailyCheck' && S.dm && S.dm.day && S.dm.day !== berlinDay()) { try { MGR.act(S, D, 'dailyCheck', { today: berlinDay() }); } catch (_e) { /* optional */ } }
    // Freundesliga-Platz 1–3 der Vorwoche: Manager Coins (einmal je Woche)
    if (action === 'dailyCheck') { try { const d7 = new Date(); d7.setDate(d7.getDate() - 7); const lw = flWeek(d7); if (S.flcw !== lw) { const { data: fr } = await admin.from('fl_week').select('rank, rewarded').eq('user_id', userId).eq('week', lw).maybeSingle(); if (fr && fr.rewarded) { S.flcw = lw; const cn = [0, 2, 1, 1][fr.rank || 0] || 0; if (cn) { S.skc = (S.skc || 0) + cn; (S.skcLog = S.skcLog || []).unshift([S.date, 'Freundesliga Platz ' + fr.rank, cn]); } } } } catch (_e) { /* optional */ } }
    if (/^dev[A-Z]/.test(action)) {
      // Entwicklermodus-Aktionen – serverseitig geprüft
      if (!profile.devOk) throw new HttpError(403, 'Der Entwicklermodus ist für dein Profil nicht freigeschaltet.');
      if (action === 'devToggle') { S.devOn = !S.devOn; S._dev = S.devOn; r = { info: S.devOn ? '🛠️ Entwicklermodus an – alle Bereiche sind freigeschaltet.' : 'Entwicklermodus aus.' }; }
      else if (action === 'devMoney') { S.cash = (S.cash || 0) + 10000000; S.priv = S.priv || { cash: 0, owned: {}, rent: null, log: [] }; S.priv.cash = (S.priv.cash || 0) + 10000000; r = { info: '💶 +10.000.000 € für den Verein und +10.000.000 € Privatvermögen.' }; }
      else if (action === 'devXpReset') {
        await admin.from('profiles').update({ xp: 0 }).eq('id', userId); profile.xp = 0;
        S.mlvl = 1; S.xp = 0; delete S.featSeen;
        const { data: others } = await admin.from('saves').select('id, state, version').eq('user_id', userId).neq('id', saveId).limit(50);
        for (const o of (others || [])) { const st = o.state || {}; st.mlvl = 1; delete st.featSeen; await admin.from('saves').update({ state: st, version: o.version + 1 }).eq('id', o.id).eq('version', o.version); }
        r = { info: '🔄 Manager-Level zurückgesetzt – du startest wieder bei Level 1 (0 XP).' };
      } else throw new HttpError(400, 'Unbekannte Entwickler-Aktion.');
    } else
    try { r = action === 'run' ? runSim(S, String((body.params || {}).mode || 'day'))    : MGR.act(S, D, action, params); }
    catch (e) { throw new HttpError(422, (e as Error).message || String(e)); }
    if (!extra.joker_snap && sv.joker_date && sv.joker_date !== S.date) { extra.joker_snap = null; extra.joker_date = null; }
    await addXp(userId, profile, (S.xpGame || 0) - xpBefore);
    S.xp = Number(profile.xp) || 0;
    const out = await persist(userId, saveId, S, sv, extra);
    try { await autoSnap(userId, saveId, out.state); } catch (_) { /* Sicherungspunkt ist optional */ }
    await flUpdate(userId, saveId, S);
    if (credit) { const b = { ...(profile.bonus || {}), cr: { j: 0, h: 0 } }; await admin.from('profiles').update({ bonus: b }).eq('id', userId); }
    const jk = extra.joker_snap === undefined && jokerOk(S, sv);
    return { r: r || {}, ...out, joker: jk };
  }
  if (op === 'joker') {
    const sv = await loadSave(userId, saveId);
    const S = prepare(sv.state, profile);
    if (!jokerOk(S, sv)) throw new HttpError(422, 'Den Joker kannst du direkt nach einem Spiel einsetzen – bevor du weiterspielst.');
    const { data: js } = await admin.from('saves').select('joker_snap').eq('id', saveId).eq('user_id', userId).single();
    if (!js?.joker_snap) throw new HttpError(422, 'Den Joker kannst du direkt nach einem Spiel einsetzen – bevor du weiterspielst.');
    const S2 = prepare(js.joker_snap, profile);
    S2.jokers = (S.jokers || 1) - 1; if (S.jok) S2.jok = S.jok;
    const out = await persist(userId, saveId, S2, sv, { joker_snap: null, joker_date: null });
    return { r: { info: '🃏 Joker eingesetzt – das Spiel kann neu beginnen!' }, ...out, joker: false };
  }
  if (op === 'q') {
    const fn = String(body.fn || '');
    if (!QUERY_FNS.has(fn)) throw new HttpError(400, 'Unbekannte Abfrage.');
    const sv = await loadSave(userId, saveId);
    const S = prepare(sv.state, profile);
    const args = Array.isArray(body.args) ? body.args.slice(0, 4) : [];
    return { result: (MGR as any)[fn](S, D, ...args) };
  }
  throw new HttpError(400, 'Unbekannte Anfrage.');
}

// Handy ohne Login: meldet den gescannten Code und holt nach der Bestätigung am PC den Einmal-Login ab
async function handoffClaim(code: string) {
  if (!/^[0-9a-f]{40}$/.test(code)) throw new HttpError(400, 'Ungültiger Code.');
  const { data: h } = await admin.from('handoffs').select('status, hash, save_id, created_at').eq('code', code).maybeSingle();
  if (!h || Date.now() - Date.parse(h.created_at) > 15 * 60000) return { status: 'expired' };
  if (h.status === 'open') { await admin.from('handoffs').update({ status: 'scanned' }).eq('code', code).eq('status', 'open'); return { status: 'waiting' }; }
  if (h.status === 'scanned') return { status: 'waiting' };
  if (h.status === 'denied') return { status: 'denied' };
  if (h.status === 'approved') { await admin.from('handoffs').update({ status: 'used', hash: null }).eq('code', code); return { status: 'ok', hash: h.hash, saveId: h.save_id }; }
  return { status: 'expired' };
}

let FN_N = 0, FN_AT = Date.now();
function fnCount() {
  FN_N++;
  if (Date.now() - FN_AT < 60_000) return;
  const n = FN_N; FN_N = 0; FN_AT = Date.now();
  const p = admin.rpc('fn_calls_add', { p_n: n }).then(({ error }) => { if (error) FN_N += n; }, () => { FN_N += n; });
  try { (globalThis as any).EdgeRuntime?.waitUntil(p); } catch (_e) { /* läuft auch ohne */ }
}
// Datenverkehr je Spieler sammeln und höchstens einmal pro Minute schreiben (wie fnCount)
const US = new Map<string, { c: number; b: number }>(); let US_AT = Date.now();
function usageAdd(uid: string, n: number) {
  const x = US.get(uid) || { c: 0, b: 0 }; x.c++; x.b += n; US.set(uid, x);
  if (Date.now() - US_AT >= 60_000) usFlush();
}
function usFlush() {
  if (!US.size) return;
  US_AT = Date.now(); const rows = [...US].map(([u, v]) => ({ u, c: v.c, b: v.b })); US.clear();
  const back = () => rows.forEach((r) => { const y = US.get(r.u) || { c: 0, b: 0 }; y.c += r.c; y.b += r.b; US.set(r.u, y); });
  const p = admin.rpc('usage_user_add', { p: rows }).then(({ error }) => { if (error) back(); }, back);
  try { (globalThis as any).EdgeRuntime?.waitUntil(p); } catch (_e) { /* läuft auch ohne */ }
}
addEventListener('beforeunload', usFlush); // Instanz wird beendet: Rest noch schreiben
Deno.serve(async (req) => {
  fnCount();
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req.headers.get('Origin')) });
  if (req.method !== 'POST') return reply(req, { error: 'Nur POST.' }, 405);
  try {
    const text = await req.text();
    if (text.length > (text.length < 6_000_000 && /"op":"mailSend"\}$/.test(text) ? 6_000_000 : 100_000)) throw new HttpError(413, 'Anfrage zu groß.'); // Mailings dürfen Anhänge mitschicken
    const body = JSON.parse(text || '{}');
    if (body.op === 'handoffClaim') return reply(req, await handoffClaim(String(body.code || '')));
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (body.op === 'ligenImport') {
      // Workflows (ohne Login) dürfen nur den aktuellen Stand von umbau/main importieren, sonst nur Admins
      const ref = String(body.ref || '');
      if (ref) { if (!(await repoHeads()).includes(ref)) throw new HttpError(403, 'Nur der aktuelle Stand von umbau oder main kann importiert werden.'); }
      else { const { data: au } = await admin.auth.getUser(token); const { data: pr } = au?.user ? await admin.from('profiles').select('is_admin').eq('id', au.user.id).maybeSingle() : { data: null }; if (!pr?.is_admin) throw new HttpError(403, 'Nur für Admins.'); }
      return reply(req, await ligenImport(ref));
    }
    if (body.op === 'cwJob') return reply(req, await cwJob(body));
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth?.user) throw new HttpError(401, 'Bitte neu einloggen.');
    const res = await reply(req, await handle(req, auth.user.id, body));
    usageAdd(auth.user.id, (res as any)._n || 0);
    return res;
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    return reply(req, { error: status === 500 ? 'Serverfehler – bitte später erneut versuchen.' : (e as Error).message }, status);
  }
});
