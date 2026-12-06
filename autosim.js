// AUTOMATISCH ERZEUGT – Balancing-Simulation (Admin)
// Balancing-Simulation: ein automatischer Manager spielt das echte Spiel N Saisons in einer Liga.
// Läuft im Web Worker (siehe admin.js › balSim). Kennzahlen je Saison werden am Saisonende gemessen.
function autoSim(MGR, D0, rows, lvl, seasons, prog, opt) {
  opt = opt || {};
  try { MGR.applyCfg(D0, rows || []); } catch (e) { }
  var D = Object.assign({}, D0, { startLvl: lvl }), S = MGR.newGame(D, { mgr: 'Sim', full: 'Sim', xp: 0, mlvl: 1, self: null });
  S.simMode = true;
  // Start „Liga-Durchschnitt“: Kader so skalieren, dass die besten 11 genau der Durchschnittsstärke der Liga entsprechen
  // Follower beim Eintritt in die Liga: so viele, wie man nach 2 Saisons in der Liga darunter hat (vom Admin übergeben)
  if (opt.fol0 > 0) { S.follow = Math.round(opt.fol0); S.follow0 = S.follow; }
  if (opt.start === 'avg') { var T0 = (S.world.lv[lvl] || []).filter(function (t) { return !t.svw; }), la = T0.reduce(function (a, t) { return a + t.s; }, 0) / (T0.length || 1), xi = S.players.map(function (q) { return q.str; }).sort(function (a, b) { return b - a; }).slice(0, 11), xa = xi.reduce(function (a, b) { return a + b; }, 0) / (xi.length || 1), fct = xa ? la / xa : 1;
    S.players.forEach(function (q) { ['str', 'str0', 's0', 'pot'].forEach(function (k) { if (typeof q[k] === 'number') q[k] = Math.max(1, q[k] * fct); }); }); var me = (S.world.lv[lvl] || []).filter(function (t) { return t.svw; })[0]; if (me) me.s = la; }
  // Manager-Level wie bei einem aktiven Spieler: Start Level 5 (Transfermarkt frei), +2 je Saison
  var setLv = function (l) { l = Math.min(l, MGR.XPLV.length); if ((S.mlvl || 1) < l) { S.xp = Math.max(S.xp || 0, MGR.XPLV[l - 1]); S.mlvl = l; } }; setLv(5);
  var A = function (a, p) { try { MGR.act(S, D, a, p || {}); return true; } catch (e) { return false; } };
  var best = function (L, f) { var b = 0; (L || []).forEach(function (x, i) { if (!x.gone && f(x) > f(L[b])) b = i; }); return b; };
  var trk = Object.keys((MGR.cfgInfo && MGR.cfgInfo(D).train) || {})[0] || 'abwehr';
  function resolve() { var did = false;
    (S.pending || []).slice().forEach(function (it) { var o = it.opts || [], pick = o.filter(function (x) { return /Vorschlag/.test(x.label || ''); })[0] || o[0]; did = A('decide', { id: it.id, choice: pick ? (pick.k != null ? pick.k : 0) : 0 }) || did; if (S.pending.indexOf(it) >= 0) S.pending.splice(S.pending.indexOf(it), 1); });
    if (S.twin) { A('twinDecide', { take: false }); did = true; }
    if (S.seasonRep && !S.seasonRep.ack) { A('ackSeason'); did = true; }
    if (S.needAlloc) { A('alloc', { cash: 70, tb: 25, sav: 5 }) || (S.needAlloc = false); did = true; }
    if (S.live && !S.live.done) { A('instantMatch'); did = true; } if (S.live && S.live.done) { A('liveClose') || (S.live = null); did = true; }
    if (S.mq && S.mq.length && !S.live) { A('instantMatch'); A('liveClose'); did = true; }
    if (S.trainDay) { A('trainDay', { t: trk, f: '', diff: 'mid' }) || A('trainDay', { skip: true }) || (S.trainDay = null); did = true; }
    if (S.prep && S.prep.need) { A('prepPlan', { skip: true }) || (S.prep.need = false); did = true; }
    if (S.pressPending) { A('press', { a: [] }) || (S.pressPending = false); did = true; }
    if (S.spNeed) { A('spAccept', { i: best(S.spOffers, function (x) { return x.amt; }), yrs: 1 }) || (S.spNeed = false); did = true; }
    if (S.kitNeed) { A('kitAccept', { kind: 'kit', i: best(S.kitOffers, function (x) { return x.amt; }), yrs: 1 }) || (S.kitNeed = false); did = true; }
    if (S.twPop) { A('twAck') || (S.twPop = null); did = true; } if (S.posPop) { S.posPop = null; did = true; } if (S.giftPop) { A('giftPick', { i: 0 }) || (S.giftPop = null); did = true; }
    (S.mails || []).forEach(function (m) { if (!m.answered && !m.info) { A('reply', { id: m.id, idx: 0 }) || (m.answered = { idx: 0, res: [] }); did = true; } });
    return did; }
  // Verträge: Stammkräfte (bis 32 J.) ein paar Wochen vor Saisonende um 2 Jahre verlängern
  var extW = -1; function contracts() { var wk = Math.floor(Date.parse(S.date) / 6048e5); if (wk === extW) return; extW = wk; var m = +String(S.date).slice(5, 7); if (m < 3 || m > 5) return;
    var P = (S.players || []).filter(function (q) { return !q.self && !(q.loan && q.loan.from); }), med = P.map(function (q) { return q.str; }).sort(function (a, b) { return a - b; })[Math.floor(P.length / 2)] || 0;
    P.forEach(function (q) { if (q.ce > S.season + 1 || q.age > 32 || q.str < med - 6 || q.block) return; for (var f = 1.1; f <= 2.01; f += 0.3) if (A('extend', { pid: q.id, until: q.ce + 2, sal: Math.round((q.sal || 100) * f) })) break; }); }
  // Kader auffüllen: vereinslose Spieler holen, sonst Jugend hochziehen (wie ein vorsichtiger Manager)
  var mkW = -1; function squad() { var wk = Math.floor(Date.parse(S.date) / 6048e5); if (wk === mkW) return; mkW = wk; var P = S.players || [], n = P.length + (S.nego || []).length; if (n >= 22) return;
    var med = P.map(function (q) { return q.str; }).sort(function (a, b) { return a - b; })[Math.floor(P.length / 2)] || 0;
    var F = ((S.market && S.market.list) || []).filter(function (x) { return x.free && x.str >= med - 4 && x.age <= 31; }).sort(function (a, b) { return b.str - a.str; });
    for (var i = 0; i < F.length && n < 22; i++) if (A('buy', { mid: F[i].mid, sal: Math.round((F[i].dem || 50) * 1.15), until: S.season + 2 })) n++;
    if (n < 18) (S.youth || []).slice().sort(function (a, b) { return b.str - a.str; }).slice(0, 18 - n).forEach(function (y) { A('promote', { yid: y.id }); }); }
  // Sommer wie ein durchschnittlich aktiver Manager: Academy schrittweise ausbauen, Talente hochziehen, Transferbudget (70 %) nutzen, Ältere verkaufen
  var ACAD = ['jzentrum', 'aplatz', 'agym', 'sprachschule', 'astadion'];
  var sumS = -1; function summer() { var m = +String(S.date).slice(5, 7); if (m !== 7 || sumS === S.season) return; sumS = S.season; var P = S.players || [];
    var med = P.map(function (q) { return q.str; }).sort(function (a, b) { return a - b; })[Math.floor(P.length / 2)] || 0;
    for (var a = 0; a < ACAD.length; a++) { var it = D.items[ACAD[a]]; if (!it || S.built[it.id] || (S.building || []).some(function (b) { return b.id === it.id; })) continue; if (it.cost <= Math.max(0, S.cash || 0) * 0.3) A('build', { id: it.id }); break; }
    (S.youth || []).filter(function (y) { return y.age >= 17 && y.str >= med - 8; }).sort(function (a2, b2) { return b2.str - a2.str; }).slice(0, 2).forEach(function (y) { A('promote', { yid: y.id }); });
    var old = P.filter(function (q) { return !q.self && q.age >= 30 && q.str < med - 2; }).sort(function (a2, b2) { return a2.str - b2.str; }).slice(0, 3); old.forEach(function (q) { A('sellnow', { pid: q.id }); });
    var budget = (Math.max(0, S.tb || 0) + Math.max(0, S.cash || 0) * 0.3) * 0.7;
    var M = ((S.market && S.market.list) || []).filter(function (x) { return !x.free && x.str > med && x.age <= 29; }).sort(function (a2, b2) { return b2.str - a2.str; }), got = 0;
    for (var i = 0; i < M.length && got < 4; i++) { var x = M[i], fee = +x.fee || 0; if (fee > budget) continue; budget -= fee; if (S.tb >= fee) S.tb -= fee; else S.cash -= fee; var q = JSON.parse(JSON.stringify(x)); delete q.mid; delete q.club; delete q.clubLvl; delete q.fee; delete q.free; q.id = S.nextPid++; q.sal = Math.max(+q.dem || 0, 1); q.ce = S.season + 2; q.isNew = true; S.players.push(q); S.market.list.splice(S.market.list.indexOf(x), 1); got++; }
    var rest = S.players.filter(function (q) { return !q.self && q.age >= 31 && q.str < med; }).sort(function (a2, b2) { return a2.str - b2.str; }); while (S.players.length > 25 && rest.length) A('release', { pid: rest.shift().id }); }
  var start = S.season, out = [], snap = function () { var P = S.players || [], M = S.mcnt || {}; return { season: S.season, lvl: S.lvl, cash: Math.round(S.cash || 0), fol: Math.round(S.follow || 0), sq: P.length ? P.reduce(function (a, q) { return a + q.str; }, 0) / P.length : 0, tal: P.length ? P.reduce(function (a, q) { return a + (q.tal || 0); }, 0) / P.length : 0, tal5: P.filter(function (q) { return q.tal >= 5; }).length, n: P.length, g: M.game || 0, w: M.win || 0, gf: M.goal || 0, ga: M.ga || 0, inj: P.filter(function (q) { return q.inj > 0; }).length, mwAvg: P.length && MGR._int.mw ? P.reduce(function (a, q) { return a + MGR._int.mw(q); }, 0) / P.length : 0 }; };
  var last = snap(), guard = 0;
  var fired = [];
  while (S.season < start + seasons && guard++ < 6000) {
    contracts(); squad(); summer();
    if (!A('sim', { mode: 'week', auto: true })) { if (!resolve()) { A('sim', { mode: 'day', auto: true }) || resolve() || (guard += 50); } }
    if (S.season !== last.season) { var c = snap(); out.push({ season: last.season, lvl: last.lvl, games: c.g - last.g, wins: c.w - last.w, gf: c.gf - last.gf, ga: c.ga - last.ga, cash: c.cash, fol: c.fol, sq: c.sq, tal: c.tal, tal5: c.tal5, n: c.n, ml: S.mlvl, mw: c.mwAvg, inj: c.inj }); last = c; setLv(5 + 2 * out.length); if (prog) prog(out.length / seasons); }
  }
  return { lvl: lvl, start: opt.start || 'game', seasons: out, fired: S.simFired || [], steps: guard };
}
if (typeof module !== 'undefined') module.exports = autoSim;
