// Mandanten-Suche bei fussball.de (Nord-Verbände): Mandanten 131–999 und Hinweise aus der Seite der Regionalliga Nord → data/mandanten.json „nord2“
import { readFileSync, writeFileSync } from 'node:fs';
const UA = 'Mozilla/5.0 (compatible; AmateurManagerDataBot/1.0; +https://amateur-manager.de)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u, txt) => { try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'de-DE' } }); await sleep(120); if (!r.ok) return null; const t = await r.text(); if (txt) return t; try { return JSON.parse(t); } catch (_) { return null; } } catch (e) { return null; } };
const out = JSON.parse(readFileSync('data/mandanten.json', 'utf8'));
out.nord2 = {};
for (let m = 131; m <= 999; m++) { const k = await get(`https://www.fussball.de/wam_kinds_${m}_2627_1.json`); const a = k && k.Mannschaftsart ? Object.values(k.Mannschaftsart) : []; if (!a.length) continue;
  const h = Object.entries(k.Mannschaftsart).find(([, v]) => v === 'Herren'); const id = h ? h[0].replace(/^_/, '') : null; out.nord2[m] = { arten: a, herren: id, klassen: id ? k.Spielklasse?.[id] : null, gebiete: id ? Object.values(k.Gebiet?.[id] || {}).map((g) => Object.values(g)).flat().slice(0, 40) : null }; }
// Seite der Regionalliga Nord: Verweise auf Mandanten / Verbände
const html = await get('https://www.fussball.de/spieltagsuebersicht/regionalliga-nord-deutschland-regionalliga-nord-herren-saison2627-deutschland/-/staffel/030RDEI0IO000009VS5489BUVSEBP30S-G', true) || '';
out.nord2.hints = [...new Set((html.match(/(mandant|wam_[a-z]+_\d+)[^"'<>\s]{0,60}/gi) || []))].slice(0, 60);
// Vereinsseite eines Nord-Vereins → zeigt deren Verband
const club = (html.match(/\/verein\/[^"']+/) || [])[0]; if (club) { const c = await get('https://www.fussball.de' + club, true) || ''; out.nord2.club = { url: club, hints: [...new Set((c.match(/(mandant|wam_[a-z]+_\d+|verband[^"'<>]{0,40})[^"'<>\s]{0,60}/gi) || []))].slice(0, 40) }; }
writeFileSync('data/mandanten.json', JSON.stringify(out, null, 1));
console.log('nord2', Object.keys(out.nord2).join(','));
