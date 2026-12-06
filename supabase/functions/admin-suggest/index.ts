// Admin: schlägt 10 echte Firmen oder Instagram-Profile für Partner & Koop vor (Claude mit Websuche).
// Nur für Admins: die Prüfung läuft über admin_kreise() mit dem Login des Aufrufers.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGINS = ['https://amateur-manager.de', 'https://www.amateur-manager.de'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
function cors(origin: string | null) {
  const ok = origin && (ORIGINS.includes(origin) || LOCAL.test(origin));
  return { 'Access-Control-Allow-Origin': ok ? origin! : ORIGINS[0], 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
}
const KINDS: Record<string, string> = { sponsor: 'Hauptsponsoren (zahlen Geld, Logo im Spiel)', kit: 'Ausstatter (Sportartikel, Trikots, Bälle)', insta: 'Instagram-Partner', other: 'sonstige Kooperationen im Spiel' };

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get('Origin')), 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: h });
  try {
    const auth = req.headers.get('Authorization') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const chk = await sb.rpc('admin_kreise');
    if (chk.error) return out({ error: 'Nur für Admins.' }, 403);
    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return out({ error: 'Noch kein API-Schlüssel hinterlegt (Supabase → Edge Functions → Secrets → ANTHROPIC_API_KEY).' }, 400);
    const b = await req.json().catch(() => ({}));
    const scope = String(b.scope || 'de').slice(0, 120), kind = KINDS[b.kind] ? b.kind : 'sponsor';
    const skip = (Array.isArray(b.skip) ? b.skip : []).map((x: unknown) => String(x).slice(0, 80)).slice(0, 60);
    const where = scope === 'de' ? 'deutschlandweit: sehr große Unternehmen und bekannte Online-Firmen' : scope.startsWith('land:') ? 'im Bundesland ' + scope.slice(5) + ': größere Unternehmen mit Sitz dort' : 'im Kreis ' + scope.split('|')[1] + ' (' + scope.slice(6).split('|')[0] + '): echte lokale Firmen mit Sitz im Kreis';
    const what = kind === 'insta' ? 'Instagram-Profile (Accounts mit Reichweite, z. B. lokale Fußball-, Sport- oder Stadt-Accounts) ' + where.replace(/Unternehmen|Firmen/g, 'Accounts') : KINDS[kind] + ' ' + where;
    const prompt = `Du hilfst dem Browser-Fußballmanager „Amateur Manager“ (Amateurfußball) Partner zu finden. Suche im Web 10 passende ${what}. ` +
      (skip.length ? `Nicht vorschlagen: ${skip.join(', ')}. ` : '') +
      'Nur echte, existierende Firmen/Profile, die du gefunden hast. Keine Privatpersonen. Antworte NUR mit einem JSON-Array aus 10 Objekten: ' +
      '[{"firm":"Name bzw. @profil","plz":"","ort":"","mail":"öffentliche Kontakt-Mail oder leer","tel":"öffentliche Telefonnummer oder leer","web":"Website/Profil-URL","why":"warum passend, 1 kurzer Satz"}]';
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 3000, tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6 }], messages: [{ role: 'user', content: prompt }] }),
    });
    const j = await r.json();
    if (!r.ok) return out({ error: 'Claude: ' + (j?.error?.message || r.status) }, 502);
    const txt = (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n');
    const m = txt.match(/\[[\s\S]*\]/);
    let list: any[] = [];
    try { list = m ? JSON.parse(m[0]) : []; } catch { list = []; }
    list = list.filter((x) => x && x.firm).slice(0, 10).map((x) => ({ firm: String(x.firm).slice(0, 80), plz: String(x.plz || '').slice(0, 10), ort: String(x.ort || '').slice(0, 60), mail: String(x.mail || '').slice(0, 120), tel: String(x.tel || '').slice(0, 40), web: String(x.web || '').slice(0, 200), why: String(x.why || '').slice(0, 200) }));
    return out({ list });
  } catch (e) {
    return out({ error: String((e as Error).message || e) }, 500);
  }
});
