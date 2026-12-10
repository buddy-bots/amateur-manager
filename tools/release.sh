#!/bin/bash
# Release: Version setzen, bauen, prüfen, committen, auf main (und umbau) pushen.
# bash tools/release.sh <version> "<beschreibung>"
set -e
cd "$(dirname "$0")/.."
[ -n "$1" ] && [ -n "$2" ] || { echo 'Aufruf: bash tools/release.sh <version> "<beschreibung>"'; exit 1; }
sed -i "s/\"engineVersion\": \"[0-9.]*\"/\"engineVersion\": \"$1\"/" package.json
node tools/build-engine.mjs >/dev/null; node tools/test-engine.mjs | tail -1; node tools/build-ui.mjs >/dev/null
bash tools/chk-ui.sh
node -e "const h=require('fs').readFileSync('index.html','utf8');let ok=1;[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(x=>{try{new Function(x[1])}catch(e){ok=0;console.log(e.message)}});if(h.slice(h.lastIndexOf('</html>')+7).trim())ok=0;console.log(ok?'Seite OK':'FEHLER');if(!ok)process.exit(1)"
node -e "const h=require('fs').readFileSync('admin.html','utf8');let ok=1;[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(x=>{try{new Function(x[1])}catch(e){ok=0;console.log('admin: '+e.message)}});console.log(ok?'Admin OK':'ADMIN FEHLER');if(!ok)process.exit(1)"
BASE=$(git rev-parse HEAD)
git add -A ':!Bildvorgaben_Karten.txt'
git commit -qm "$1: $2

Co-Authored-By: Claude <noreply@anthropic.com>"
git push -q origin HEAD:main && git push -q origin HEAD:umbau || true
if [ -n "$GITHUB_ACTIONS" ]; then
  # Pushes mit dem Actions-Token starten keine anderen Workflows → Deploy und Pages selbst anstoßen
  if git diff --name-only "$BASE" HEAD | grep -qE '^(supabase/functions/|src/engine/|tools/build-engine.mjs|package.json)'; then gh workflow run deploy-functions.yml --ref main || true; fi
  gh api -X POST "repos/$GITHUB_REPOSITORY/pages/builds" >/dev/null 2>&1 || true
fi
echo "Version $1 veröffentlicht"
