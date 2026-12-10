# Amateur Manager – Regeln für Claude

Browser-Fußballmanager (amateur-manager.de). Betreiber: Dominic. Antworten an ihn immer auf **Deutsch**, kurz und handytauglich.

## Aufbau
- Spiel: `src/ui/p*.js` → gebaut mit `node tools/build-ui.mjs` zu `index.html`.
- Admin: `src/admin/admin.js` + `src/admin/admin.html` → gebaut zu `admin.html` (gleicher Build).
- Engine: `src/engine/` → `node tools/build-engine.mjs`, Test `node tools/test-engine.mjs`.
- Server: Supabase Edge Function `supabase/functions/game/index.ts` (Deploy über GitHub Action `deploy-functions.yml`).
- Datenbank: Migrationen in `supabase/migrations/`. Live anwenden mit `node tools/sql.mjs <datei.sql>`.
- Release: `bash tools/release.sh <version> "<beschreibung>"` (Patch-Version hochzählen, z. B. 27.3.0 → 27.3.1).

## Feste Regeln
- Vor jeder Änderung Backup: Branch `backup-<version>` (im Admin-Lauf erledigt der Workflow das, Spielstände sichert der Server).
- Niemals Schlüssel, Passwörter oder Tokens in Code, Commits oder Antworten schreiben.
- Keine privaten E-Mail-Adressen in Code oder Texte; öffentlicher Kontakt ist kontakt@amateur-manager.de.
- Keine echten Namen realer Personen (z. B. bekannte Trainer/Spieler) im Spiel verwenden.
- Nur Browser-Spiel, keine Apps. Keine bezahlte KI-API im Spiel – „KI“-Funktionen werden prozedural gebaut, das ehrlich sagen.
- Kein Daten löschen (Spielstände, Nutzer, Tabellen) ohne ausdrückliche Bestätigung in einem eigenen Auftrag.
- Admin-Stil: dunkles Glas-Design, graue Buttons (`btn`, `btn ghost sm`), Strich-Icons; Texte auf Deutsch.
- Kleinste vollständige Änderung; bestehende Helfer im Code wiederverwenden.
- Nach dem Build kurz prüfen, dass `tools/chk-ui.sh` keine Fehler meldet (macht release.sh automatisch).
