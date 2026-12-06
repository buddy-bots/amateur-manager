// Baut die Spielseite: index.html (Oberfläche) und engine.js (Spielregeln zur Anzeige).
// Aufruf: node tools/build-ui.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname;
const r = (p) => readFileSync(root + p, 'utf8');
const pkg = JSON.parse(r('package.json'));
const ver = pkg.engineVersion;
const head = r('src/ui/head.html').replaceAll('__ENGINE_VERSION__', ver);
const parts = ['p0', 'pmap', 'p1', 'p2', 'p3', 'p5', 'p6', 'p4'].map((p) => r('src/ui/' + p + '.js'));
const html = head + '\n' + parts.join('\n');
if (html.includes('\x3c?')) throw new Error('Apps-Script-Platzhalter gefunden');
if (html.includes('google.script.run')) throw new Error('google.script.run gefunden');
writeFileSync(root + 'index.html', html);
writeFileSync(root + 'autosim.js', '// AUTOMATISCH ERZEUGT – Balancing-Simulation (Admin)\n' + r('src/admin/autosim.js'));
writeFileSync(root + 'engine.js', '// AUTOMATISCH ERZEUGT – Spielregeln zur Anzeige im Browser (verbindlich rechnet der Server)\n' + r('src/engine/daten.js') + '\n' + r('src/engine/engine.js'));
// Admin-Hub „Code“: Anzahl Releases + letzte Updates aus der Git-Historie
let gitInfo = { n: 0, log: [] };
try { const lg = execSync('git log --format=%s%x1f%cI', { cwd: root }).toString().trim().split('\n').map((l) => l.split('\x1f')).filter((x) => /^\d+\.\d+\.\d+:/.test(x[0])); gitInfo = { n: Number(execSync('git rev-list --count HEAD', { cwd: root }).toString().trim()) || lg.length, log: lg.map((x) => ({ v: x[0].split(':')[0], m: x[0].slice(x[0].indexOf(':') + 1).trim(), d: x[1] })) }; } catch (e) { }
writeFileSync(root + 'admin.html', r('src/admin/admin.html').replaceAll('__ENGINE_VERSION__', ver).replace('__GITINFO__', () => JSON.stringify(gitInfo)).replace('__P0__', () => r('src/ui/p0.js')).replace('__ADMIN__', () => r('src/admin/admin.js')).replace('__GITINFO__', () => JSON.stringify(gitInfo)).replace('__ADMVER__', ver));
const layout = r('src/legal/_layout.html');
for (const [k, t] of [['impressum', 'Impressum'], ['datenschutz', 'Datenschutz'], ['agb', 'AGB']]) writeFileSync(root + k + '.html', layout.replace('__TITLE__', t).replace('__BODY__', r('src/legal/' + k + '.body.html')));
console.log('index.html', (html.length / 1024).toFixed(0), 'KB · engine.js gebaut · Version', ver);
