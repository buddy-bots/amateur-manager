// Brücke zwischen GitHub-Lauf und Claude-Fenster im Admin (Server-Funktion „game“, op cwJob).
// node tools/claude-job.mjs fetch | stage <name> | done <execution_file> <outcome>
import fs from 'node:fs';
const FN = 'https://wnzrakcsfwxsckrucfan.supabase.co/functions/v1/game';
const job = process.env.CW_JOB, tok = process.env.CW_TOK, t0 = +(process.env.CW_T0 || 0);
const call = async (action, extra = {}) => { const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'cwJob', job, tok, action, ...extra }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j; };
const [cmd, a1, a2] = process.argv.slice(2);
if (cmd === 'fetch') {
  const j = await call('fetch');
  const hist = (j.history || []).map((h) => '### Früherer Auftrag #' + h.id + ' (' + (h.mode === 'clarify' ? 'erst klären' : 'direkt umsetzen') + ', ' + h.created_at.slice(0, 16).replace('T', ' ') + ')\n' + h.text + '\n\n**Deine Antwort damals:**\n' + (h.reply || '(keine)')).join('\n\n');
  const direct = j.mode === 'direct';
  const md = `# Auftrag #${j.id} aus dem Claude-Fenster im Admin (Amateur Manager)

Du arbeitest im Repository von amateur-manager.de. Lies zuerst **CLAUDE.md** im Repository – dort stehen alle festen Regeln.

**Modus: ${direct ? 'DIREKT UMSETZEN' : 'ERST KLÄREN'}**

${direct ? `- Setze den Auftrag vollständig um (kleinste vollständige Änderung).
- Zwischenstände melden: \`node tools/claude-job.mjs stage testet\` vor dem Testen, \`node tools/claude-job.mjs stage veröffentlicht\` vor dem Release.
- Veröffentlichen mit \`bash tools/release.sh <nächste Patch-Version> "<kurze Beschreibung>"\` (aktuelle Version: package.json → engineVersion).
- Wenn der Auftrag unklar oder riskant ist (Daten löschen, Zugänge, große Umbauten): nichts ändern, stattdessen Rückfragen schreiben.` : `- **Ändere keinen Code, committe und veröffentliche nichts.**
- Lies den betroffenen Code und schreib einen kurzen Plan und deine Rückfragen.`}
- Schreib deine Antwort an Dominic auf **Deutsch** in die Datei **/tmp/antwort.md**: kurz, fürs Handy, ohne Fachchinesisch. ${direct ? 'Was ist jetzt anders, neue Versionsnummer, was du nicht prüfen konntest.' : 'Plan in 2–5 Punkten, dann nummerierte Fragen.'}
- Hänge eine Zeile an **docs/claude-log.md** an: \`- <Datum> #${j.id}: <ein Satz>\` (bei „erst klären“ nicht).

${hist ? '## Bisheriger Verlauf im Claude-Fenster\n\n' + hist + '\n\n' : ''}## Aktueller Auftrag von Dominic

${j.text}
`;
  fs.writeFileSync('/tmp/auftrag.md', md);
  fs.appendFileSync(process.env.GITHUB_ENV || '/dev/null', 'CW_T0=' + Date.now() + '\n');
  console.log('Auftrag #' + j.id + ' geladen (' + j.mode + ')');
} else if (cmd === 'stage') {
  await call('stage', { stage: a1 || 'arbeitet' }).catch((e) => console.log('stage:', e.message));
} else if (cmd === 'done') {
  let tokens = 0, secs = t0 ? (Date.now() - t0) / 1000 : 0;
  try { const ex = JSON.parse(fs.readFileSync(a1, 'utf8')); const res = [].concat(ex).reverse().find((m) => m && m.type === 'result'); const u = (res && res.usage) || {}; tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); if (res && res.duration_ms) secs = res.duration_ms / 1000; } catch { /* keine Auswertung */ }
  const ans = fs.existsSync('/tmp/antwort.md') ? fs.readFileSync('/tmp/antwort.md', 'utf8').trim() : '';
  if (a2 === 'success' && ans) await call('done', { reply: ans, secs, tokens });
  else await call('fail', { reply: (ans ? ans + '\n\n' : '') + '⚠️ Der Lauf ist nicht sauber durchgelaufen' + (a2 && a2 !== 'success' ? ' (' + a2 + ')' : '') + '. Details stehen bei GitHub unter Actions → „Claude Admin-Auftrag“.', secs, tokens });
  console.log('Antwort gesendet');
}
