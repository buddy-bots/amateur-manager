// SQL auf der Live-Datenbank ausführen (Supabase Management API, braucht SUPABASE_ACCESS_TOKEN).
// node tools/sql.mjs supabase/migrations/<datei>.sql   oder   node tools/sql.mjs -e "select 1"
import fs from 'node:fs';
const [a, b] = process.argv.slice(2);
const query = a === '-e' ? b : fs.readFileSync(a, 'utf8');
const r = await fetch('https://api.supabase.com/v1/projects/' + (process.env.PROJECT_REF || 'wnzrakcsfwxsckrucfan') + '/database/query', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.SUPABASE_ACCESS_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
const t = await r.text(); console.log(t.slice(0, 4000)); if (!r.ok) process.exit(1);
