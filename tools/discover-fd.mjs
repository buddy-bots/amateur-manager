// Mandanten-Suche bei fussball.de: ergänzt data/mandanten.json um „nord“ (Nord-Verbände) und „ueber“ (Staffeln der überregionalen Mandanten)
import { readFileSync, writeFileSync } from 'node:fs';
const UA = 'Mozilla/5.0 (compatible; AmateurManagerDataBot/1.0; +https://amateur-manager.de)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'de-DE' } }); await sleep(150); if (!r.ok) return { status: r.status }; const t = await r.text(); try { return JSON.parse(t); } catch (_) { return { text: t.slice(0, 200) }; } } catch (e) { return { err: e.message }; } };
const out = JSON.parse(readFileSync('data/mandanten.json', 'utf8'));
out.nord = {};
const ms = []; for (let m = 1; m <= 130; m++) if (!(out[m] && out[m].herren)) ms.push(m);
for (const m of ms) for (const s of ['2627', '2526']) for (const t of [1, 2]) {
  const k = await get(`https://www.fussball.de/wam_kinds_${m}_${s}_${t}.json`);
  const arten = k && k.Mannschaftsart ? Object.values(k.Mannschaftsart) : null;
  if (arten && arten.length) { const h = Object.entries(k.Mannschaftsart).find(([, v]) => /Herren/.test(v)); const id = h ? h[0].replace(/^_/, '') : null; out.nord[m + '_' + s + '_' + t] = { arten, herren: id, klassen: id ? k.Spielklasse?.[id] : null, gebiete: id ? Object.values(k.Gebiet?.[id] || {}).map((g) => Object.values(g)).flat().slice(0, 40) : null }; }
}
// Überregionale Mandanten: alle Staffeln je Spielklasse und Gebiet
out.ueber = {};
for (const m of [29, 49, 69, 89]) { const k = await get(`https://www.fussball.de/wam_kinds_${m}_2627_1.json`); const H = '1', sks = k?.Spielklasse?.[H] || {}, geb = k?.Gebiet?.[H] || {};
  for (const sk0 of Object.keys(sks)) { const sk = sk0.replace(/^_/, ''); for (const g0 of Object.keys(geb[sk] || geb[sk0] || {})) { const g = g0.replace(/^_/, ''); const c = await get(`https://www.fussball.de/wam_competitions_${m}_2627_1_${H}_${sk}_${g}.json`); out.ueber[m + '_' + sk + '_' + g] = { klasse: sks[sk0], staffeln: c?.[sk]?.[g] || c }; } } }
writeFileSync('data/mandanten.json', JSON.stringify(out, null, 1));
console.log('nord', Object.keys(out.nord).join(','), 'ueber', Object.keys(out.ueber).length);
