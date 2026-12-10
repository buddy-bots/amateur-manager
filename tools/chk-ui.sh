#!/bin/bash
# Syntax-Prüfung der UI-Quellen und der gebauten Seite
cd "$(dirname "$0")/.."
for f in src/ui/p*.js src/admin/admin.js; do python3 -c "
s=open('$f').read();i=s.rfind('</script>');s=s[:i] if i>=0 else s;open('/tmp/_c.js','w').write(s)"; node --check /tmp/_c.js 2>&1 | head -4 | sed "s|^|$f: |"; done
python3 - <<'PY'
import re
s=open('index.html').read()
for i,x in enumerate(re.findall(r'<script>([\s\S]*?)</script>',s)): open('/tmp/_s%d.js'%i,'w').write(x)
PY
for f in /tmp/_s*.js; do node --check $f 2>&1 | head -3; done
echo checked
