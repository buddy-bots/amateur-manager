/* Amateur Manager – Admin-Seite: Übersicht, Feedback, Bilder */
var BG = [['titel', 'Titelbild Startseite (ganze Breite)'], ['publisher', 'Publisher-Logo oben rechts'], ['entwickler', 'Profilbild „Entwickler“ im Chat'],
  ['saisonziel', 'Popup Saisonziel'], ['hauptsponsor', 'Popup Hauptsponsor'], ['ausstatter', 'Popup Ausstatter'], ['budget', 'Popup Saisonbudget'], ['presse', 'Popup Pressekonferenz'], ['vorbereitung', 'Popup Saisonvorbereitung'], ['vorbereitung_winter', 'Titelbild Wintervorbereitung'],
  ['aufstieg', 'Saisonabschluss Aufstieg'], ['klassenerhalt', 'Saisonabschluss Klassenerhalt'], ['abstieg', 'Saisonabschluss Abstieg'], ['wahl', 'Saisonende: Wahl & Auszählung'], ['ligen', 'Saisonende: Ligenübersicht'], ['bestenliste', 'Saisonende: Bestenlisten'], ['vorstand', 'Saisonende: Vorstandsbewertung'], ['neue_saison', 'Saisonstart: Ladebildschirm'], ['entlassung', 'Entlassung'], ['talent', 'Popup Neues Talent / Sterne'],
  ['transfer_kauf', 'Ersatzbild Spielerkauf'], ['transfer_verkauf', 'Ersatzbild Spielerverkauf'], ['vertrag_verl', 'Ersatzbild Vertragsverlängerung'], ['rote_karte', 'Titelbild Rote Karte (Live-Spiel)'], ['verein_kauf', 'Titelbild Vereinskauf (Glückwunsch)'], ['verein_anteil', 'Titelbild Anteile aufgestockt (Verein schon im Besitz)'], ['spielstart', 'Hintergrund Ladebildschirm (Spiel startet)'], ['einweihung', 'Titelbild Einweihung (Gebäude eröffnet)'],
  ['krypto_gewinn', 'Fazit Krypto mit Gewinn'], ['krypto_verlust', 'Fazit Krypto mit Verlust'], ['aktie_gewinn', 'Fazit Aktie mit Gewinn'], ['aktie_verlust', 'Fazit Aktie mit Verlust'],
  ['karte_academy', 'Hintergrund Karte Academy-Campus'], ['karte_verein', 'Hintergrund Karte Vereinsgelände'], ['karte_med', 'Hintergrund Karte Med-Abteilung']];
var SCOUT = [['region', 'Regionales Scout-Netzwerk'], ['video', 'Video-Analyse-Software'], ['daten', 'Talent-Datenbank'], ['sichtung', 'Leistungsdiagnostik & Sichtungstage'], ['tw', 'Torwart-Spezialscout'], ['abwehr', 'Abwehr-Scout'], ['sturm', 'Offensiv-Scout'], ['intl', 'Internationales Scouting']];
var MASC = [['adler', 'Adler'], ['baer', 'Bär'], ['fuchs', 'Fuchs'], ['eule', 'Eule'], ['pferd', 'Pferd'], ['panther', 'Panther'], ['katze', 'Katze'], ['krake', 'Krake'], ['gorilla', 'Gorilla'], ['schildkroete', 'Schildkröte'], ['nashorn', 'Nashorn'], ['elefant', 'Elefant'], ['stier', 'Stier'], ['wolf', 'Wolf'], ['dachs', 'Dachs'], ['gepard', 'Gepard'], ['loewe', 'Löwe'], ['hai', 'Hai'], ['falke', 'Falke'], ['tiger', 'Tiger']];
var FANS = [['autogramm', 'Autogrammstunde'], ['training', 'Öffentliches Training'], ['umfrage', 'Fan-Umfrage'], ['fanclub', 'Fanclub-Besuch'], ['stammtisch', 'Fan-Stammtisch'], ['social', 'Social-Media-Gewinnspiel'], ['freibier', 'Freibier-Runde'], ['bus', 'Fanbus Auswärtsspiel'], ['schal', 'Schal-Aktion'], ['camp', 'Kinder-Fußballcamp']];
var LISTS = [['hintergrund', 'Hintergrundbilder (Auswahl in den Einstellungen)'], ['kauf', 'Spielerkauf (zufällig)'], ['verkauf', 'Spielerverkauf (zufällig)'], ['verl', 'Vertragsverlängerung (zufällig)'], ['gif', 'Clips im Livestream (GIF)'], ['rel', 'Partnerbilder (Privatleben)']];
var D0 = null, MAP = {}, SECTION = 'over';

function $(s) { return document.querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function toast(t, err) { var el = document.createElement('div'); el.className = 'toast' + (err ? ' err' : ''); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 3500); }
function dt(s) { return s ? new Date(s).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–'; }
function eur(c) { return ((c || 0) / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }

// Fehler sichtbar machen statt endlos zu laden
window.addEventListener('error', function (e) { var m = document.getElementById('main'); if (m && m.querySelector('.spin')) m.innerHTML = '<div class="card err">Fehler: ' + esc((e && e.message) || 'unbekannt') + '</div>'; });
window.addEventListener('unhandledrejection', function (e) { var m = document.getElementById('main'); if (m && m.querySelector('.spin')) m.innerHTML = '<div class="card err">Fehler: ' + esc((e && e.reason && e.reason.message) || 'unbekannt') + '</div>'; });
function start() {
  sessLoad(); authFromUrl();
  if (!SESSION) return loginGate();
  // nach Google-Login fehlt das Nutzer-Objekt noch → erst laden (sonst hängt die Seite im Ladekreis)
  (SESSION.user && SESSION.user.id ? Promise.resolve() : ensureFresh().then(loadUser)).then(myProfile).then(function (p) {
    if (!p || !p.is_admin) return gate('Kein Zugriff. Diese Seite ist nur für den Entwickler.');
    var X = MGR_DATA; D0 = MGR.normalize({ regeln: X.REGELN, ligen: X.LIGEN, ausbau: X.AUSBAU, camps: X.CAMPS, events: X.EVENTS, konfig: X.KONFIG, mails: X.MAILS, vornamen: X.VORNAMEN, nachnamen: X.NACHNAMEN });
    $('#who').textContent = p.display_name; nav('over');
    setTimeout(pwaEnsure, 1500);
  }).catch(function (e) { if (e && (e.status === 401 || e.status === 403)) { authSignOut(); return loginGate('Sitzung abgelaufen – bitte neu anmelden.'); } gate('Fehler: ' + ((e && e.message) || e)); });
}
function loginGate(err) {
  $('#main').innerHTML = '<div class="card" style="max-width:380px;margin:40px auto"><h2>Admin-Login</h2>' + (err ? '<p class="err">' + esc(err) + '</p>' : '') + '<input id="lgm" type="email" placeholder="E-Mail" autocomplete="username" style="width:100%;margin:6px 0"><input id="lgp" type="password" placeholder="Passwort" autocomplete="current-password" style="width:100%;margin:6px 0" onkeydown="if(event.key===\'Enter\')admLogin()"><button class="btn" style="width:100%;margin-top:8px" onclick="admLogin()">Anmelden</button><button class="btn" style="width:100%;margin-top:8px;background:#fff;color:#222" onclick="authGoogle()">Mit Google anmelden</button><p class="small" style="opacity:.7;margin-top:12px">Gleiches Konto wie im Spiel. Nur Konten mit Admin-Rechten kommen hinein.</p></div>';
}
function admLogin() { var m = ($('#lgm').value || '').trim(), pw = $('#lgp').value || ''; if (!m || !pw) return toast('E-Mail und Passwort eingeben.', true); authSignIn(m, pw).then(function () { start(); }).catch(function (e) { loginGate(e.message || 'Anmeldung fehlgeschlagen.'); }); }
function admLogout() { authSignOut(); loginGate(); }
function gate(msg) { $('#main').innerHTML = '<div class="card"><h2>Admin</h2><p>' + esc(msg) + '</p><a class="btn" href="./">Zum Spiel</a> <button class="btn" onclick="admLogout()">Anderes Konto</button></div>'; }
function nav(k) { SECTION = k; document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.k === k); }); ({ map: showMap, over: showOver, fb: showFb, img: showImg, lig: showLig, inv: showInv, key: showKeys, cfg: showCfg, bal: showBal, ev: showEv, fl: showFl, inj: showInj, platz: showPlatz, rew: showRew })[k](); }

/* ---------- Übersicht */
function showOver() {
  $('#main').innerHTML = '<div class="spin"></div>';
  rpc('admin_overview').then(function (o) {
    var rev = o.revenue_cents || {}, tot = Object.keys(rev).reduce(function (a, k) { return a + rev[k]; }, 0);
    var tile = function (n, l) { return '<div class="tile"><b>' + n + '</b><span>' + l + '</span></div>'; };
    $('#main').innerHTML = '<div class="tiles">' + tile(o.users_total, 'Nutzer gesamt') + tile(o.online_now, 'Gerade online') + tile(o.peak_online, 'Höchststand gleichzeitig') + tile(o.saves_total, 'Spielstände') + tile(o.tickets_open, 'Offene Tickets') + '</div>' +
      '<div class="card"><h3>Umsatz</h3><table><tr><th>Modus</th><th class="r">Umsatz</th></tr>' + [['single', 'Single Mode'], ['club', 'Create a Club'], ['multi', 'Multiplayer']].map(function (m) { return '<tr><td>' + m[1] + '</td><td class="r">' + eur(rev[m[0]]) + '</td></tr>'; }).join('') + '<tr class="sum"><td>Gesamt</td><td class="r">' + eur(tot) + '</td></tr></table><p class="muted">In der Testphase ist alles kostenlos.</p></div>';
  }).catch(function (e) { $('#main').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}

/* ---------- Feedback */
function showFb() {
  $('#main').innerHTML = '<div class="spin"></div>';
  rpc('admin_tickets').then(function (rows) {
    if (!rows.length) { $('#main').innerHTML = '<div class="card"><p class="muted">Noch kein Feedback.</p></div>'; return; }
    $('#main').innerHTML = rows.map(function (t) {
      return '<div class="card tk' + (t.answer ? ' done' : '') + '"><div class="tkh"><b>T' + t.ticket_no + '</b> · ' + esc(t.user_name || '?') + ' <span class="muted">' + dt(t.created_at) + '</span>' + (t.answer ? '<span class="pill g">beantwortet' + (t.answer_read_at ? ' · gelesen' : '') + '</span>' : '<span class="pill y">offen</span>') + '</div>' +
        '<div class="msg">' + esc(t.message) + '</div><textarea id="a' + t.id + '" placeholder="Antwort – erscheint beim Spieler im Entwickler-Chat">' + esc(t.answer || '') + '</textarea><button class="btn" onclick="answer(' + t.id + ')">' + (t.answer ? 'Antwort ändern' : 'Antworten') + '</button></div>';
    }).join('');
  }).catch(function (e) { $('#main').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}
function answer(id) {
  var txt = $('#a' + id).value.trim(); if (!txt) return toast('Bitte eine Antwort eingeben.', true);
  rest('feedback_tickets?id=eq.' + id, { method: 'PATCH', body: { answer: txt } }).then(function () { toast('Antwort gesendet ✓'); showFb(); }).catch(function (e) { toast(e.message, true); });
}

/* ---------- Bilder */
function loadMap() { return fetch(SB.url + '/rest/v1/media?select=key,path,updated_at&order=key&limit=3000', { headers: sbHeaders() }).then(function (r) { return r.json(); }).then(function (rows) { MAP = {}; (rows || []).forEach(function (m) { MAP[m.key] = m; }); }); }
function showImg(keep) {
  var y = keep ? window.scrollY : 0;
  if (!keep) $('#main').innerHTML = '<div class="spin"></div>';
  Promise.all([loadMap(), loadSizes(), rest('game_config?select=value&key=eq.bgDefault').then(function (r) { BGDEF = r && r[0] ? r[0].value : ''; }).catch(function () {})]).then(function () {
    var ab = function (L) { return L.slice().sort(function (a, b) { return String(a[1] || a[0]).localeCompare(String(b[1] || b[0]), 'de', { sensitivity: 'base' }); }); };
    var grp = function (title, g, list, note) { list = ab(list); return fold(title, list.length, (note ? '<p class="muted">' + note + '</p>' : '') + '<div class="grid">' + list.map(function (x) { return slot(g + '.' + x[0], x[1]); }).join('') + '</div>'); };
    var items = (D0.itemList || []).map(function (it) { return [it.id, it.name + ' (' + it.cat + ')']; });
    var camps = (D0.camps || []).map(function (c) { return [c.id, c.name]; });
    var shop = (MGR.SHOP || []).map(function (s) { return [s[0], s[2] + ' (' + s[1] + ')']; });
    var stad = Object.keys(MAP).filter(function (k) { return k.indexOf('stad.') === 0; }).map(function (k) { return [k.slice(5), k.slice(5)]; });
    $('#main').innerHTML =
      '<div class="card"><p class="muted">Klick auf ein Feld oder zieh ein Bild aus deinem Ordner direkt darauf, um es hochzuladen oder zu ersetzen. Bilder werden automatisch verkleinert und als WebP gespeichert (Hintergründe max. 1920 px, kleine Bilder max. 900 px). Änderungen sind sofort im Spiel sichtbar (Seite neu laden).</p>' + (function () { var n = Object.keys(MAP).filter(optNeed).length; return n ? '<p><button class="btn" id="optb" onclick="optimizeAll()">⚡ ' + n + ' ältere Bilder optimieren (schnelleres Laden)</button></p>' : '<p class="muted">✓ Alle Bilder sind optimiert.</p>'; })() + '</div>' +
      grp('App', 'app', [['favicon', 'Favicon / App-Symbol']], 'Quadratisch, mind. 512 × 512 px (PNG). Erscheint im Browser-Tab und als Symbol auf dem Home-Bildschirm.') +
      grp('Titel- & Popup-Bilder', 'bg', BG) +
      grp('Maskottchen', 'masc', MASC, 'Quadratisch sieht am besten aus.') + grp('Scouting-Tools', 'scout', SCOUT) + grp('Fan-Aktionen', 'fans', FANS) +
      grp('Ausbau & Erweiterungen', 'ausbau', items) + grp('Trainingslager', 'camp', camps) + grp('Academy – Internationale Camps', 'ycamp', [['es', 'Spanien'], ['pt', 'Portugal'], ['nl', 'Niederlande'], ['fr', 'Frankreich'], ['br', 'Brasilien'], ['ar', 'Argentinien'], ['uy', 'Uruguay'], ['co', 'Kolumbien'], ['gh', 'Ghana'], ['sn', 'Senegal'], ['ng', 'Nigeria'], ['ci', 'Elfenbeinküste'], ['jp', 'Japan'], ['kr', 'Südkorea'], ['us', 'USA'], ['mx', 'Mexiko']], 'Titelbild im Camp-Fenster (Querformat).') + grp('Privat-Shop', 'priv', shop) +
      fold('Stadionbilder (Eintrittskarte)', stad.length, '<p class="muted">Vereinsname exakt wie im Spiel.</p><div class="row"><input id="stn" placeholder="Vereinsname, z. B. SV Wachtberg"><button class="btn" onclick="pickNamed()">Bild wählen</button></div><div class="grid">' + ab(stad).map(function (x) { return slot('stad.' + x[0], x[1]); }).join('') + '</div>') +
      LISTS.slice().sort(function (a, b) { return a[1].localeCompare(b[1], 'de'); }).map(function (l) { var ks = Object.keys(MAP).filter(function (k) { return k.indexOf(l[0] + '.') === 0; }); return fold(l[1], ks.length, '<div class="grid">' + ks.map(function (k) { return slot(k, ''); }).join('') + '<div class="slot add" data-list="' + l[0] + '" onclick="pickList(\'' + l[0] + '\')"><span>＋ Bilder hinzufügen<br><small>oder hierher ziehen</small></span></div></div>'); }).join('');
    if (keep) window.scrollTo(0, y);
  });
}
// Kategorie zum Auf- und Zuklappen (Zustand bleibt im Browser gespeichert)
function fold(title, n, body) { var k = 'amfold.' + title, open = false; try { open = localStorage.getItem(k) === '1'; } catch (e) {} return '<details class="card fold"' + (open ? ' open' : '') + ' ontoggle="try{localStorage.setItem(\'' + k.replace(/'/g, '') + '\', this.open ? \'1\' : \'0\')}catch(e){}"><summary><h3>' + title + ' <span class="pill">' + n + '</span></h3></summary>' + body + '</details>'; }
var BGDEF = '';
// Standard-Hintergrund für alle, die noch keinen eigenen gewählt haben
function bgDef(u) { var p = u ? rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'bgDefault', value: u, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } }) : rest('game_config?key=eq.bgDefault', { method: 'DELETE' }); p.then(function () { toast(u ? 'Standard-Hintergrund gesetzt ✓' : 'Kein Standard mehr'); showImg(true); }).catch(function (e) { toast(e.message, true); }); }
function slot(key, label) {
  var m = MAP[key], u = m ? mediaUrl(m.path) : '';
  return '<div class="slot' + (m ? ' has' : '') + '" title="' + esc(key) + '"><div class="th" data-key="' + esc(key) + '" onclick="pick(\'' + esc(key).replace(/'/g, '') + '\')" style="' + (u ? 'background-image:url(&quot;' + u + '&quot;)' : '') + '">' + (u ? '' : '<span>＋</span>') + '</div><div class="lb">' + esc(label || key.split('.').slice(1).join('.')) + '</div>' + (m ? '<button class="x" onclick="delImg(\'' + esc(key).replace(/'/g, '') + '\')" title="Entfernen">✕</button>' : '') + (m && key.indexOf('hintergrund.') === 0 ? '<button class="bgstar' + (BGDEF === u ? ' on' : '') + '" onclick="bgDef(' + (BGDEF === u ? '\'\'' : '\'' + u.replace(/'/g, '') + '\'') + ')" title="' + (BGDEF === u ? 'Standard (klicken zum Aufheben)' : 'Als Standard für neue Spieler') + '">' + (BGDEF === u ? '★ Standard' : '☆ Standard') + '</button>' : '') + '</div>';
}
// Das Datei-Feld muss im Dokument hängen – sonst verwirft Safari auf dem iPhone es manchmal, bevor ein Bild gewählt ist (es passiert dann einfach nichts)
function chooser(multi, cb) { var o = document.getElementById('amfile'); if (o) o.remove(); var i = document.createElement('input'); i.type = 'file'; i.id = 'amfile'; i.accept = 'image/*'; i.multiple = !!multi; i.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; document.body.appendChild(i); i.onchange = function () { var fs = Array.prototype.slice.call(i.files || []); setTimeout(function () { i.remove(); }, 1000); if (!fs.length) return; toast('Bild wird vorbereitet …'); try { cb(fs); } catch (e) { toast(e.message || String(e), true); } }; i.click(); }
function pick(key) { chooser(false, function (f) { if (f[0]) upload(key, f[0]).then(function () { showImg(true); }); }); }
function pickNamed() { var n = $('#stn').value.trim(); if (!n) return toast('Bitte Vereinsnamen eingeben.', true); pick('stad.' + n); }
function pickList(g) { chooser(true, function (fs) { uploadList(g, fs); }); }
function uploadList(g, fs) { var n = Date.now(), p = Promise.resolve(); fs.forEach(function (f, i) { p = p.then(function () { return upload(g + '.' + (n + i), f); }); }); return p.then(function () { showImg(true); }); }
// Bilder aus dem Explorer/Finder direkt auf ein Feld ziehen
function dropTarget(e) { var t = e.target.closest && e.target.closest('.th[data-key], .slot.add[data-list]'); return t; }
document.addEventListener('dragover', function (e) { var t = dropTarget(e); if (!t) return; e.preventDefault(); document.querySelectorAll('.drop').forEach(function (x) { if (x !== t) x.classList.remove('drop'); }); t.classList.add('drop'); });
document.addEventListener('dragleave', function (e) { var t = dropTarget(e); if (t && !t.contains(e.relatedTarget)) t.classList.remove('drop'); });
document.addEventListener('drop', function (e) {
  var t = dropTarget(e); if (!t) return; e.preventDefault(); t.classList.remove('drop');
  var fs = Array.prototype.slice.call(e.dataTransfer.files || []).filter(function (f) { return /^image\//.test(f.type); });
  if (!fs.length) return toast('Bitte eine Bilddatei hierher ziehen.', true);
  if (t.dataset.list) uploadList(t.dataset.list, fs); else upload(t.dataset.key, fs[0]).then(function () { showImg(true); });
});
window.addEventListener('dragover', function (e) { e.preventDefault(); }); window.addEventListener('drop', function (e) { e.preventDefault(); });
// Verkleinern (GIFs bleiben unverändert, damit die Animation erhalten bleibt)
function maxFor(key) { return /^(bg|hintergrund|kauf|verkauf|verl|rel|mapbg)\./.test(key) ? 1920 : key === 'app.favicon' ? 512 : 900; }
// Dateigrößen aus dem Speicher holen, damit nur Bilder optimiert werden, die es wirklich nötig haben
var SIZE = {};
function loadSizes() { return ensureFresh().then(function () { return fetch(SB.url + '/storage/v1/object/list/media', { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + SESSION.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 2000, offset: 0 }) }); }).then(function (r) { return r.ok ? r.json() : []; }).then(function (L) { SIZE = {}; (L || []).forEach(function (o) { if (o && o.name) SIZE[o.name] = (o.metadata && o.metadata.size) || 0; }); }).catch(function () { }); }
function optNeed(k) { var p = MAP[k] && MAP[k].path; if (!p || /\.gif$/i.test(p)) return false; var z = SIZE[p]; if (z == null) return !/\.(webp|jpe?g)$/i.test(p); return z > 350 * 1024 || /\.png$/i.test(p) && z > 150 * 1024; }
function optimizeAll() {
  // alle Bilder außer GIFs prüfen: neu speichern, wenn es kein WebP ist oder die Datei größer als 300 KB ist
  var ks = Object.keys(MAP).filter(optNeed), i = 0, done = 0, skip = 0, fail = 0, saved = 0, b = $('#optb');
  if (!ks.length) return toast('Keine Bilder zum Optimieren gefunden.');
  if (b) b.disabled = true;
  var next = function () {
    if (i >= ks.length) { if (b) { b.disabled = false; b.textContent = '🪄 Bilder optimieren'; } toast('Fertig: ' + done + ' optimiert' + (saved ? ' (−' + Math.round(saved / 1024) + ' KB)' : '') + ', ' + skip + ' waren schon klein' + (fail ? ', ' + fail + ' fehlgeschlagen' : '') + ' ✓', fail > 0 && !done); return showImg(true); }
    var k = ks[i++]; if (b) b.textContent = '⏳ Prüfe ' + i + ' / ' + ks.length + ' …';
    fetch(mediaUrl(MAP[k].path) + (mediaUrl(MAP[k].path).indexOf('?') < 0 ? '?' : '&') + 'o=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('Laden fehlgeschlagen'); return r.blob(); }).then(function (bl) {
      if (bl.size <= 350 * 1024 && !/\.png$/i.test(MAP[k].path)) { skip++; return; }
      var f = bl.type ? bl : new Blob([bl], { type: 'image/jpeg' }); return shrink(f, maxFor(k)).then(function (o) { if (o.blob.size >= bl.size * 0.95) { skip++; return; } saved += Math.max(0, bl.size - o.blob.size); done++; return upload(k, bl, true).then(function () { SIZE[MAP[k].path] = o.blob.size; }); });
    }).then(next, function (e) { fail++; console.warn('Optimieren', k, e); next(); });
  };
  next();
}
function shrink(file, max) {
  if (file.type === 'image/gif') { if (file.size > 4.8e6) return Promise.reject(new Error('GIF ist zu groß (max. 4,8 MB).')); return Promise.resolve({ blob: file, ext: 'gif', type: 'image/gif' }); }
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      // Größe und Qualität schrittweise senken, bis die Datei sicher unter dem Speicherlimit (5 MB) liegt; echten Dateityp übernehmen (manche Browser liefern statt WebP ein PNG/JPEG)
      var tries = [[max || 1920, 0.82], [max || 1920, 0.7], [1600, 0.7], [1280, 0.65], [1024, 0.6]], k = 0;
      var step = function () {
        var t = tries[k++]; if (!t) return rej(new Error('Bild ist zu groß – bitte ein kleineres Bild wählen.'));
        var s0 = Math.min(1, t[0] / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * s0)); c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * s0));
        try { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); } catch (e) { return rej(new Error('Bild konnte nicht verarbeitet werden.')); }
        c.toBlob(function (b) {
          if (!b) return rej(new Error('Bild konnte nicht gelesen werden.'));
          var ty = b.type || 'image/webp';
          // Safari/iPad kann kein WebP erzeugen und liefert dann ein großes PNG – ohne Transparenz nehmen wir stattdessen JPEG
          if (ty !== 'image/webp') { var alpha = false; try { var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (var q = 3; q < d.length; q += 16) if (d[q] < 250) { alpha = true; break; } } catch (e) { }
            if (!alpha || b.size > 2e6) return c.toBlob(function (j) { if (!j) return step(); if (j.size > 4.5e6 || (j.size > 450 * 1024 && k < tries.length)) return step(); res({ blob: j, ext: 'jpg', type: 'image/jpeg' }); }, 'image/jpeg', t[1]); }
          if (b.size > 4.5e6 || (b.size > 450 * 1024 && k < tries.length)) return step();
          res({ blob: b, ext: ty === 'image/png' ? 'png' : ty === 'image/jpeg' ? 'jpg' : 'webp', type: ty });
        }, 'image/webp', t[1]);
      };
      step();
    };
    img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Bild konnte nicht gelesen werden (Format nicht unterstützt?).')); };
    img.src = url;
  });
}
// App-Symbol für Android (Web-App-Manifest): feste Dateien pwa/icon-512.png + pwa/icon-192.png im Speicher, erzeugt aus dem Favicon im Admin
function pubUrl(path) { return SB.url + '/storage/v1/object/public/media/' + String(path).split('/').map(encodeURIComponent).join('/'); }
function pwaMake(path) { return new Promise(function (res, rej) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('Favicon konnte nicht geladen werden.')); }; im.src = pubUrl(path) + '?v=' + Date.now(); }).then(function (im) {
    return [512, 192].reduce(function (pr, n) { return pr.then(function () { var c = document.createElement('canvas'); c.width = c.height = n; var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); var sc = Math.max(n / im.naturalWidth, n / im.naturalHeight), w = im.naturalWidth * sc, h = im.naturalHeight * sc; g.drawImage(im, (n - w) / 2, (n - h) / 2, w, h);
      return new Promise(function (r2) { c.toBlob(r2, 'image/png'); }).then(function (b) { return ensureFresh().then(function () { return fetch(SB.url + '/storage/v1/object/media/pwa/icon-' + n + '.png', { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + SESSION.access_token, 'Content-Type': 'image/png', 'x-upsert': 'true', 'cache-control': 'max-age=300' }, body: b }); }).then(function (r) { if (!r.ok) throw new Error('App-Symbol: Upload fehlgeschlagen (' + r.status + ')'); }); }); }); }, Promise.resolve());
  }).then(function () { return rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'pwaIconSrc', value: path, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } }); }); }
function pwaEnsure() { var f = MAP['app.favicon']; (f ? Promise.resolve() : loadMap()).then(function () { f = MAP['app.favicon']; if (!f) return; return rest('game_config?select=value&key=eq.pwaIconSrc').then(function (r) { if (r && r[0] && r[0].value === f.path) return; return pwaMake(f.path).then(function () { toast('App-Symbol für Android aktualisiert ✓'); }); }); }).catch(function (e) { console.warn(e); }); }
function upload(key, file, quiet) {
  if (!quiet) toast('Lade hoch …');
  return shrink(file, maxFor(key)).then(function (o) {
    var path = key.replace(/[^\w.-]+/g, '_') + '-' + Date.now() + '.' + o.ext;
    return ensureFresh().then(function () {
      return fetch(SB.url + '/storage/v1/object/media/' + encodeURIComponent(path), { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + SESSION.access_token, 'Content-Type': o.type }, body: o.blob });
    }).then(function (r) { if (!r.ok) return r.text().then(function (t) { var m0 = t; try { m0 = JSON.parse(t).message || t; } catch (e) {} throw new Error('Upload fehlgeschlagen (' + r.status + '): ' + m0); }); }, function () { throw new Error('Upload abgebrochen – Verbindung unterbrochen. Bitte nochmal versuchen (' + Math.round(o.blob.size / 1024) + ' KB).'); })
      .then(function () { var old = MAP[key]; return rest('media', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: key, path: path, updated_at: new Date().toISOString() } }).then(function () { if (old) removeFile(old.path); }); })
      .then(function () { if (!quiet) toast('Gespeichert ✓'); MAP[key] = { key: key, path: path }; if (key === 'app.favicon') pwaMake(path).then(function () { toast('App-Symbol für Android aktualisiert ✓'); }, function (e) { toast(e.message, true); }); });
  }).catch(function (e) { toast(e.message, true); });
}
function removeFile(path) { return ensureFresh().then(function () { return fetch(SB.url + '/storage/v1/object/media', { method: 'DELETE', headers: { apikey: SB.key, Authorization: 'Bearer ' + SESSION.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [path] }) }); }).catch(function () { }); }
function delImg(key) {
  if (!confirm('Bild entfernen? Im Spiel erscheint dann wieder die Standardgrafik.')) return;
  var m = MAP[key]; rest('media?key=eq.' + encodeURIComponent(key), { method: 'DELETE' }).then(function () { if (m) removeFile(m.path); toast('Entfernt.'); showImg(true); }).catch(function (e) { toast(e.message, true); });
}
start();

/* ---------- Ligen (echte Staffeln aus fussball.de) */
var LG = { vb: 'Mittelrhein', eb: 0, st: null };
function ligDec(s) { return String(s).replace(/&#8203;|​/g, '').replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/\s+/g, ' ').trim(); }
function showLig() {
  $('#main').innerHTML = '<div class="card"><h3>Echte Ligen (NRW und Rheinland-Pfalz)</h3><p class="muted">Quelle: fussball.de, abgerufen per GitHub Actions („Ligadaten holen“). Nach jedem Abruf werden sie automatisch übernommen; der Knopf holt den aktuellen Stand von Hand. Von Hand geänderte Namen bleiben beim nächsten Import erhalten.</p>' +
    '<div class="row"><button class="btn" onclick="ligImport()">Ligendaten importieren</button><span class="muted" id="ligst"></span></div>' +
    '<div class="row"><select id="ligvb" onchange="LG.vb=this.value;LG.eb=0;LG.st=null;ligList()">' + ['Mittelrhein', 'Niederrhein', 'Westfalen', 'RV West', 'Rheinland', 'Südwest', 'RV Südwest', 'Baden', 'Südbaden', 'Württemberg', 'Oberliga BW', 'Bayern', 'DFB'].map(function (v) { return '<option' + (v === LG.vb ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' +
    '<input id="ligq" placeholder="Mannschaft suchen …" onkeydown="if(event.key===\'Enter\')ligSearch()"><button class="btn" onclick="ligSearch()">Suchen</button></div></div><div id="ligbox"><div class="spin"></div></div>';
  ligList();
}
function ligList() {
  rest('ligen_staffeln?select=id,ebene,klasse,name,name_fd,gebiet,aktiv,name_fix&verband=eq.' + encodeURIComponent(LG.vb) + '&order=ebene,name').then(function (rows) {
    if (!rows.length) { $('#ligbox').innerHTML = '<div class="card"><p class="muted">Noch keine Daten – bitte oben importieren.</p></div>'; return; }
    var by = {}; rows.forEach(function (r) { (by[r.ebene] = by[r.ebene] || []).push(r); });
    $('#ligbox').innerHTML = Object.keys(by).map(function (e) {
      return '<div class="card"><h3>Ebene ' + e + ' · ' + esc(by[e][0].klasse) + ' <span class="pill">' + by[e].length + ' Staffeln</span></h3><table>' + by[e].map(function (r) {
        return '<tr><td style="width:55%"><input value="' + esc(r.name) + '" id="sn_' + r.id + '"></td><td class="muted">' + esc(r.gebiet || '') + (r.name_fix ? ' <span class="pill y">angepasst</span>' : '') + '</td><td class="r"><button class="btn" onclick="ligSaveS(\'' + r.id + '\')">Speichern</button> <button class="btn" onclick="ligTeams(\'' + r.id + '\')">Teams</button></td></tr><tr><td colspan="3" id="tm_' + r.id + '"></td></tr>';
      }).join('') + '</table></div>';
    }).join('');
  }).catch(function (e) { $('#ligbox').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}
function ligSaveS(id) { var v = $('#sn_' + id).value.trim(); if (!v) return; rest('ligen_staffeln?id=eq.' + id, { method: 'PATCH', body: { name: v, name_fix: true } }).then(function () { toast('Gespeichert ✓'); }).catch(function (e) { toast(e.message, true); }); }
function ligTeamRows(rows) {
  return '<table>' + rows.map(function (t) {
    return '<tr><td style="width:55%"><input value="' + esc(t.name) + '" id="tn_' + t.id + '"></td><td class="muted">' + (t.name_fd && ligDec(t.name_fd) !== t.name ? 'fussball.de: ' + esc(ligDec(t.name_fd)) : '') + (t.staffel ? ' ' + esc(t.staffel) : '') + '</td><td><label class="muted"><input type="checkbox" style="width:auto" ' + (t.aktiv ? 'checked' : '') + ' onchange="ligAkt(\'' + t.id + '\',this.checked)"> spielbar</label></td><td class="r"><button class="btn" onclick="ligSaveT(\'' + t.id + '\')">Speichern</button></td></tr>';
  }).join('') + '</table>';
}
function ligTeams(id) {
  var box = $('#tm_' + id); if (box.innerHTML) { box.innerHTML = ''; return; }
  rest('ligen_teams?select=id,name,name_fd,aktiv&staffel_id=eq.' + id + '&order=name').then(function (rows) { box.innerHTML = ligTeamRows(rows); });
}
function ligSearch() {
  var q = $('#ligq').value.trim(); if (q.length < 2) return;
  rest('ligen_teams?select=id,name,name_fd,aktiv,ligen_staffeln(name,verband)&name=ilike.*' + encodeURIComponent(q) + '*&limit=50').then(function (rows) {
    rows.forEach(function (t) { t.staffel = t.ligen_staffeln ? t.ligen_staffeln.name + ' (' + t.ligen_staffeln.verband + ')' : ''; });
    $('#ligbox').innerHTML = '<div class="card"><h3>Suche: ' + esc(q) + '</h3>' + (rows.length ? ligTeamRows(rows) : '<p class="muted">Nichts gefunden.</p>') + '</div>';
  }).catch(function (e) { toast(e.message, true); });
}
function ligSaveT(id) { var v = $('#tn_' + id).value.trim(); if (!v) return; rest('ligen_teams?id=eq.' + id, { method: 'PATCH', body: { name: v, name_fix: true } }).then(function () { toast('Gespeichert ✓'); }).catch(function (e) { toast(e.message, true); }); }
function ligAkt(id, on) { rest('ligen_teams?id=eq.' + id, { method: 'PATCH', body: { aktiv: on } }).then(function () { toast(on ? 'Spielbar ✓' : 'Ausgeblendet ✓'); }).catch(function (e) { toast(e.message, true); }); }
function ligImport() {
  var st = $('#ligst'); st.textContent = 'Import läuft …';
  game('ligenImport', {}).then(function (r) {
    if (r.status === 'recent') { st.textContent = 'Wurde gerade erst importiert (' + dt(r.at) + ') – höchstens alle 3 Minuten.'; return; }
    st.textContent = 'Fertig: ' + r.staffeln + ' Staffeln, ' + r.teams + ' Mannschaften.'; toast('Import fertig ✓'); ligList();
  }).catch(function (e) { st.textContent = ''; toast(e.message, true); });
}

/* ---------- Zugangscodes (Testphase) */
function keyNew() {
  var a = new Uint32Array(1); crypto.getRandomValues(a); var code = String(10000000 + (a[0] % 90000000));
  rest('access_keys', { method: 'POST', body: { code: code, note: ($('#keyn').value || '').trim().slice(0, 80) || null, created_by: SESSION.user.id, valid_until: ($('#keyd') && $('#keyd').value) || '2999-12-31' } }).then(function () { toast('Key ' + code.slice(0, 4) + ' ' + code.slice(4) + ' erstellt ✓'); try { navigator.clipboard.writeText(code); } catch (e) {} showKeys(); }).catch(function (e) { toast(e.message, true); });
}
function keyUntil(c, v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return toast('Bitte ein gültiges Datum wählen.', true); rest('access_keys?code=eq.' + c, { method: 'PATCH', body: { valid_until: v } }).then(function () { toast('Gültig bis ' + new Date(v + 'T12:00:00').toLocaleDateString('de-DE') + ' ✓'); }).catch(function (e) { toast(e.message, true); }); }
function keyDel(c) { if (!confirm('Key ' + c + ' löschen?')) return; rest('access_keys?code=eq.' + c, { method: 'DELETE' }).then(showKeys); }
function showKeys() {
  $('#main').innerHTML = '<div class="spin"></div>';
  Promise.all([rpc('admin_keys', {}), game('refAdmin', {})]).then(function (a) {
    var K = a[0] || [], used = K.filter(function (k) { return k.used_at; }), dv = (a[1] || {}).dev || { n: 0 };
    var fmt = function (c) { return c.slice(0, 4) + ' ' + c.slice(4); };
    $('#main').innerHTML = '<div class="card"><h3>Zugangscodes <span class="pill">' + K.length + ' erstellt</span> <span class="pill y">' + used.length + ' eingelöst</span> <span class="pill">' + (K.length - used.length) + ' frei</span> <span class="pill">' + dv.n + ' über deinen Affiliate-Link</span></h3><p class="muted">Ohne Code kann niemand ein Spiel starten oder laden. Jeder Code gilt genau einmal und schaltet das Konto bis zum Datum „Gültig bis“ frei (Standard 31.12.2999). Das Datum kannst du jederzeit ändern – auch bei schon eingelösten Codes, dann endet bzw. verlängert sich der Zugang des Spielers sofort. Beim Erstellen wird der Code in die Zwischenablage kopiert.</p>' +
      '<div class="row"><input id="keyn" placeholder="Für wen? (Notiz, optional)" style="max-width:300px" onkeydown="if(event.key===\'Enter\')keyNew()"><label class="muted" style="display:flex;gap:6px;align-items:center;font-size:13px">gültig bis <input id="keyd" type="date" value="2999-12-31" style="width:auto"></label><button class="btn" onclick="keyNew()">🔑 Key generieren</button></div></div>' +
      '<div class="card"><table><tr><th>Key</th><th>Notiz</th><th>erstellt</th><th>Status</th><th>Gültig bis</th><th>verwendet von</th><th>eingeladen von</th><th></th></tr>' +
      (K.length ? K.map(function (k) { return '<tr' + (k.used_at ? ' class="used"' : '') + '><td class="keyc">' + fmt(k.code) + '</td><td>' + esc(k.note || '') + '</td><td>' + new Date(k.created_at).toLocaleDateString('de-DE') + '</td><td>' + (k.used_at ? '<span class="pill">benutzt ' + new Date(k.used_at).toLocaleDateString('de-DE') + '</span>' : '<span class="pill y">frei</span>') + '</td><td><input type="date" value="' + esc(k.valid_until || '2999-12-31') + '" style="width:auto;' + (k.valid_until && k.valid_until < new Date().toISOString().slice(0, 10) ? 'border-color:#e25c5c;color:#e25c5c' : '') + '" onchange="keyUntil(\'' + k.code + '\',this.value)"></td><td>' + (k.used_name ? esc(k.used_name) + '<div class="muted" style="font-size:11px">' + esc(k.used_email || '') + '</div>' : '–') + '</td><td>' + esc(k.invited_by || '–') + '</td><td class="r">' + (k.used_at ? '' : '<button class="btn" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + k.code + '\');toast(\'Kopiert\')">Kopieren</button> <button class="btn" onclick="keyDel(\'' + k.code + '\')">✕</button>') + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="muted">Noch keine Keys.</td></tr>') + '</table></div>';
  }).catch(function (e) { $('#main').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}
/* ---------- Affiliate: ich oben als Leiste, meine Eingeladenen aufklappbar mit Markierungen; darunter Entwicklerteam, Seller, Spieletester */
var AFFK = [['dev', '🛠️ Entwicklerteam'], ['seller', '🧑‍💼 Seller'], ['tester', '🎮 Spieletester'], ['devmode', '🧪 Entwicklermodus']];
function affFlag(id, k, v) { var row = (window.AFFL || []).filter(function (x) { return x.id === id; })[0]; var f = Object.assign({ dev: false, seller: false, tester: false, devmode: false }, row ? row.f : {}); f[k] = !!v; if (row) row.f = f;
  rest('team_flags', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: id, dev: f.dev, seller: f.seller, tester: f.tester, devmode: !!f.devmode, updated_at: new Date().toISOString() } }).then(function () { toast(AFFK.filter(function (x) { return x[0] === k; })[0][1] + (v ? ' gesetzt ✓' : ' entfernt')); affBoxes(); }).catch(function (e) { toast(e.message, true); }); }
function affBoxes() { var L = window.AFFL || [], el = $('#affboxes'); if (!el) return;
  el.innerHTML = AFFK.map(function (K) { var M = L.filter(function (x) { return x.f && x.f[K[0]]; }); return '<div class="card"><h3>' + K[1] + ' <span class="pill">' + M.length + '</span></h3>' + (M.length ? '<table><tr><th>Wer</th><th>seit</th><th class="r">Saisons</th><th class="r">eingeladen</th></tr>' + M.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td>' + new Date(x.at).toLocaleDateString('de-DE') + '</td><td class="r">' + x.s + '</td><td class="r">' + x.sub + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">Noch niemand markiert – Häkchen oben bei deinen Eingeladenen setzen.</p>') + '</div>'; }).join(''); }
function showInv() {
  $('#main').innerHTML = '<div class="spin"></div>';
  Promise.all([game('refAdmin', {}), rpc('admin_overview').catch(function () { return {}; })]).then(function (A) { var r = A[0], ov = A[1] || {};
    var dv = r.dev || { n: 0, sub: 0, list: [] }; window.AFFL = dv.list || [];
    $('#main').innerHTML = '<div class="afftop"><div class="affme"><div class="affbar"><span class="affic">👑</span><div><b>Ich · Entwickler</b><div class="muted" style="font-size:12px">Dein Affiliate-Link: amateur-manager.de/?ref=…</div></div><span class="pill">' + dv.n + ' eingeladen</span><span class="pill y">' + dv.sub + ' von ihnen eingeladen</span></div>' +
      '<details class="card affdet"><summary><b>Meine Eingeladenen</b> <span class="pill">' + dv.list.length + '</span></summary>' +
      (dv.list.length ? '<table><tr><th>Wer</th><th>seit</th><th class="r">Saisons</th><th class="r">eingeladen</th>' + AFFK.map(function (K) { return '<th class="c" title="' + K[1] + '">' + K[1].split(' ')[0] + '</th>'; }).join('') + '</tr>' + dv.list.map(function (x) { var f = x.f || {}; return '<tr><td>' + esc(x.name) + '</td><td>' + new Date(x.at).toLocaleDateString('de-DE') + '</td><td class="r">' + x.s + '</td><td class="r">' + x.sub + '</td>' + AFFK.map(function (K) { return '<td class="c"><input type="checkbox" title="' + K[1] + '"' + (f[K[0]] ? ' checked' : '') + ' onchange="affFlag(\'' + x.id + '\',\'' + K[0] + '\',this.checked)"></td>'; }).join('') + '</tr>'; }).join('') + '</table><p class="muted" style="font-size:12px;margin-top:8px">🛠️ Entwicklerteam · 🧑‍💼 Seller · 🎮 Spieletester</p>' : '<p class="muted">Über deinen Link hat sich noch niemand angemeldet.</p>') + '</details></div><div class="affbig"><b>' + (ov.users_total != null ? Number(ov.users_total).toLocaleString('de-DE') : '–') + '</b><span>Spieler spielen schon Amateur Manager</span></div></div>' +
      '<div class="affgrid" id="affboxes"></div>';
    affBoxes();
  }).catch(function (e) { $('#main').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}

/* ---------- Balancing: wöchentliche Auswertung aller Spielstände (Sonntag 20 Uhr) mit Empfehlungen */
var BAL_LOG = [['21.11.2026', 'Gegner +20 % Stärke · kein Pauschalvorteil mehr für den eigenen Verein · Heimvorteil kleiner · erste Saison nur noch +0,5 · Follower-Zuwachs −30 % · Zuschuss Gemeinde & Kreis (350–850 €/Monat) ab Landesliga abwärts · Gehälter ab Oberliga +10 %']];
var LVN = { 1: 'Bundesliga', 2: '2. Liga', 3: '3. Liga', 4: 'Regionalliga', 5: 'Oberliga', 6: 'Verbands-/Mittelrheinliga', 7: 'Landes-/Bezirksliga', 8: 'Bezirks-/Kreisoberliga', 9: 'Kreisliga A', 10: 'Kreisliga B', 11: 'Kreisliga C', 12: 'Kreisliga D' };
function balRecs(d) { var r = [], w = +d.win || 0;
  if (d.games < 40) r.push(['', 'Noch wenige Spiele (' + d.games + ') – Werte sind nur grob aussagekräftig.']);
  if (w > 68) r.push(['hi', 'Siegquote ' + w + ' % ist zu hoch (Ziel 50–60 %). Empfehlung: Gegnerstärke weiter erhöhen (z. B. +5 %) oder Trainingseffekte senken.']);
  else if (w < 45 && d.games >= 40) r.push(['hi', 'Siegquote ' + w + ' % ist zu niedrig. Empfehlung: Gegnerstärke etwas senken (−5 %).']);
  else if (d.games >= 40) r.push(['ok', 'Siegquote ' + w + ' % liegt im Zielbereich (50–60 %).']);
  if (+d.againstPerGame < 0.8 && d.games >= 20) r.push(['hi', 'Nur ' + d.againstPerGame + ' Gegentore pro Spiel – Gegner kommen kaum zu Chancen. Empfehlung: Gegner-Offensive stärken.']);
  if (+d.instShare > 60) r.push(['', d.instShare + ' % der Spiele laufen als Sofortergebnis – die Live-Simulation wird wenig genutzt. Power-System beobachten.']);
  if (+d.eventEveryDays && +d.eventEveryDays < 7) r.push(['hi', 'Ereignisse kommen alle ' + d.eventEveryDays + ' Tage – eher zu häufig (Ziel 8–12).']);
  (d.byLvl || []).forEach(function (L) { if (L.n && L.cash < 3000 && L.games > 10) r.push(['hi', LVN[L.lvl] + ': Ø nur ' + L.cash.toLocaleString('de-DE') + ' € Bargeld – Einnahmen leicht erhöhen.']); if (L.n && L.cash > 60000) r.push(['hi', LVN[L.lvl] + ': Ø ' + L.cash.toLocaleString('de-DE') + ' € Bargeld – zu viel Geld, Ausgaben/Preise anheben.']); });
  return r; }
// Balancing je Kategorie und Liga: Zielbereich (gelb, im Balken ziehbar) → game_config.balTarget, Stellschraube (Effekt im Spiel) → game_config.balLever
var BALT = {}, BALL = {}, BALD = {}, BALF = {};
var BALCAT = { win: ['🏆 Siegquote', 'Stärke im Spiel – plus = Siege leichter', [50, 60]], cash: ['💶 Ø Bargeld', 'alle Einnahmen der Liga (ohne Transfers)', null], fol: ['📣 Ø Follower', 'Zuwachs an Followern', null], sq: ['💪 Ø Kaderstärke', 'Trainingsfortschritt', null] };
function balBand(k, lv) { var t = BALT[k], d = BALD[k]; if (t && !Array.isArray(t) && t[lv]) return t[lv]; if (Array.isArray(t)) return t; return BALCAT[k][2] || [d.max * 0.4, d.max * 0.6]; }
function balStat(k) { var d = BALD[k], ok = 0, bad = 0, seg = ''; for (var lv = 12; lv >= 1; lv--) { var v = d.v[lv], b = balBand(k, lv), c = v == null ? 'rgba(255,255,255,.12)' : v >= b[0] && v <= b[1] ? '#8fc852' : '#ff8a7a'; if (v != null) { if (v >= b[0] && v <= b[1]) ok++; else bad++; } seg += '<i style="background:' + c + '" title="' + esc(LVN[lv]) + '"></i>'; }
  var all = ok + bad, col = !all ? '#9aa0a6' : bad === 0 ? '#8fc852' : ok >= bad ? '#f0c24b' : '#ff8a7a';
  return '<span class="bst"><span class="bseg">' + seg + '</span><b style="color:' + col + '">' + (all ? ok + '/' + all + ' im Ziel' : 'keine Daten') + '</b></span>'; }
function balCat(k) { var C = BALCAT[k], d = BALD[k], f = BALF[k], st = d.max / 200, rows = '';
  for (var lv = 12; lv >= 1; lv--) { var v = d.v[lv], b = balBand(k, lv), pc = v == null ? 0 : Math.max(0, Math.min(100, v / d.max * 100)), ld = +((BALL[k] || {})[lv] || 0), inb = v != null && v >= b[0] && v <= b[1];
    rows += '<div class="bar2"><span>' + esc(LVN[lv]) + '</span><div class="tr2"><span class="band" id="bd-' + k + '-' + lv + '" style="left:' + b[0] / d.max * 100 + '%;width:' + (b[1] - b[0]) / d.max * 100 + '%"></span>' + (v == null ? '' : '<i id="bv-' + k + '-' + lv + '" style="width:' + pc + '%;background:' + (inb ? '#8fc852' : '#ff8a7a') + '"></i>') +
      '<input type="range" min="0" max="' + d.max + '" step="' + st + '" value="' + b[0] + '" oninput="balT(\'' + k + '\',' + lv + ',0,+this.value)" title="Ziel von"><input type="range" min="0" max="' + d.max + '" step="' + st + '" value="' + b[1] + '" oninput="balT(\'' + k + '\',' + lv + ',1,+this.value)" title="Ziel bis"></div>' +
      '<b>' + (v == null ? '<span class="muted" style="font-weight:400">–</span>' : f(v)) + '</b><label class="lev" title="Stellschraube: ' + esc(C[1]) + '"><input type="range" min="-50" max="50" step="5" value="' + ld + '" oninput="balL(\'' + k + '\',' + lv + ',+this.value)"><output id="lv-' + k + '-' + lv + '" class="' + (ld > 0 ? 'pos' : ld < 0 ? 'neg' : '') + '">' + (ld > 0 ? '+' : '') + ld + ' %</output></label>' +
      '<small class="muted" id="bt-' + k + '-' + lv + '">Ziel ' + f(b[0]) + ' – ' + f(b[1]) + '</small></div>'; }
  return '<details class="card balc" id="bc-' + k + '"><summary><h3>' + C[0] + ' nach Liga</h3><span id="bs-' + k + '">' + balStat(k) + '</span></summary><p class="muted" style="font-size:12px;margin:6px 0 10px">Gelber Bereich = Ziel, an den Rändern im Balken ziehen. Rechts die Stellschraube: <b>' + esc(C[1]) + '</b> (−50 % … +50 %).</p><div class="bars">' + rows + '</div><div class="row" style="margin-top:10px;gap:8px"><button class="btn" onclick="balSave()">💾 Speichern</button><span class="muted" style="font-size:12px">Gilt ab sofort im Spiel.</span></div></details>'; }
function balT(k, lv, i, v) { var cur = balBand(k, lv).slice(); cur[i] = v; if (cur[0] > cur[1]) { if (i) cur[0] = v; else cur[1] = v; } if (!BALT[k] || Array.isArray(BALT[k])) { var old = BALT[k]; BALT[k] = {}; if (old) for (var l = 1; l <= 12; l++) BALT[k][l] = old.slice(); } BALT[k][lv] = cur;
  var d = BALD[k], el = $('#bd-' + k + '-' + lv); el.style.left = cur[0] / d.max * 100 + '%'; el.style.width = (cur[1] - cur[0]) / d.max * 100 + '%'; $('#bt-' + k + '-' + lv).textContent = 'Ziel ' + BALF[k](cur[0]) + ' – ' + BALF[k](cur[1]); var vv = d.v[lv], bi = $('#bv-' + k + '-' + lv); if (bi && vv != null) bi.style.background = vv >= cur[0] && vv <= cur[1] ? '#8fc852' : '#ff8a7a'; $('#bs-' + k).innerHTML = balStat(k); }
function balL(k, lv, v) { BALL[k] = BALL[k] || {}; if (v) BALL[k][lv] = v; else delete BALL[k][lv]; var o = $('#lv-' + k + '-' + lv); o.textContent = (v > 0 ? '+' : '') + v + ' %'; o.className = v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }
function balSave() { var open = [].slice.call(document.querySelectorAll('details.balc[open]')).map(function (x) { return x.id; }); cfgPut('balTarget', BALT).then(function () { return cfgPut('balLever', BALL); }).then(function () { setTimeout(function () { open.forEach(function (id) { var e = $('#' + id); if (e) e.open = true; }); }, 600); }); }
function balBars(t, rows, fmt, max, band) { return '<div class="card"><h3>' + t + '</h3><div class="bars">' + (rows.length ? rows.map(function (x) { var v = +x[1] || 0, pc = Math.max(0, Math.min(100, v / max * 100)); return '<div class="bar"><span>' + esc(x[0]) + '</span><div class="tr">' + (band ? '<span class="band" style="left:' + band[0] / max * 100 + '%;width:' + (band[1] - band[0]) / max * 100 + '%"></span>' : '') + '<i style="width:' + pc + '%"></i></div><b>' + fmt(v) + '</b></div>'; }).join('') : '<p class="muted">Noch keine Daten.</p>') + '</div></div>'; }
function showBal() {
  $('#main').innerHTML = '<div class="spin"></div>';
  cfgLoad().then(function () { BALT = JSON.parse(JSON.stringify(CF.balTarget || {})); BALL = JSON.parse(JSON.stringify(CF.balLever || {})); return rpc('admin_balancing'); }).then(function (L) { L = L || []; var cur = L[0] ? L[0].data : null;
    if (!cur) { $('#main').innerHTML = '<div class="card"><h3>Balancing</h3><p class="muted">Noch keine Auswertung.</p><button class="btn" onclick="balRefresh()">Jetzt auswerten</button></div>'; return; }
    var tile = function (v, l, sub) { return '<div class="tile"><b>' + v + '</b><span>' + l + '</span>' + (sub ? '<small class="muted" style="display:block;font-size:11px;margin-top:4px">' + sub + '</small>' : '') + '</div>'; };
    var BL = (cur.byLvl || []).filter(function (x) { return x.n; }), nm = function (x) { return LVN[x.lvl] || ('Ebene ' + x.lvl); }, eur = function (v) { return Math.round(v).toLocaleString('de-DE') + ' €'; }, pc = function (v) { return v + ' %'; }, n0 = function (v) { return Math.round(v).toLocaleString('de-DE'); };
    BALF = { win: pc, cash: eur, fol: n0, sq: function (v) { return Math.round(v); }, hist: pc };
    ['win', 'cash', 'fol', 'sq'].forEach(function (k) { var v = {}; BL.forEach(function (x) { if (x[k] != null) v[x.lvl] = x[k]; }); var mx = { win: 100, sq: 100, cash: Math.max.apply(null, BL.map(function (x) { return x.cash || 0; }).concat([10000])), fol: Math.max.apply(null, BL.map(function (x) { return x.fol || 0; }).concat([5000])) }[k]; BALD[k] = { v: v, max: Math.ceil(mx * (k === 'win' || k === 'sq' ? 1 : 1.15)) }; }); var hist = L.slice().reverse().map(function (x) { return [new Date(x.created_at).toLocaleDateString('de-DE'), x.data.win]; });
    $('#main').innerHTML = '<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">⚖️ Balancing · Stand ' + new Date(cur.at).toLocaleString('de-DE') + '</h3><button class="btn" onclick="balRefresh()">Jetzt neu auswerten</button></div><p class="muted">Wird jeden Sonntag um 20 Uhr automatisch aktualisiert. Gezählt werden Spielstände, die in den letzten 30 Tagen gespielt wurden.</p></div>' +
      '<div class="tiles">' + tile('<span style="color:' + (cur.win > 68 || cur.win < 45 ? '#ff8a7a' : '#8fc852') + '">' + (cur.win == null ? '–' : cur.win + ' %') + '</span>', 'aller Spiele gewonnen', 'Ziel: 50–60 % · U ' + (cur.draw || 0) + ' % · N ' + (cur.loss || 0) + ' %') + tile(cur.games, 'Spiele gesamt', cur.saves + ' aktive Spielstände') + tile((cur.goalsPerGame || 0) + ' : ' + (cur.againstPerGame || 0), 'Tore pro Spiel') + tile((cur.instShare == null ? '–' : cur.instShare + ' %'), 'Sofortergebnis-Anteil') + tile(cur.eventEveryDays ? 'alle ' + cur.eventEveryDays + ' T.' : '–', 'Ereignisse') + '</div>' +
      '<div class="card"><h3>💡 Empfehlungen</h3><ul class="recs">' + balRecs(cur).map(function (x) { return '<li class="' + x[0] + '">' + esc(x[1]) + '</li>'; }).join('') + '</ul></div>' +
      ['win', 'cash', 'fol', 'sq'].map(balCat).join('') + '<div class="grid2">' + balBars('📈 Siegquote im Verlauf', hist, pc, 100, [50, 60]) + '<div class="card"><h3>🛠️ Letzte Anpassungen</h3>' + BAL_LOG.map(function (x) { return '<p><b>' + x[0] + '</b><br><span class="muted">' + esc(x[1]) + '</span></p>'; }).join('') + '<p class="muted" style="font-size:12px">Die Auswertung oben enthält noch Spiele von vor der Anpassung – aussagekräftig ist erst die nächste Woche.</p></div></div>';
  }).catch(function (e) { $('#main').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}
function balRefresh() { rpc('admin_balancing_refresh').then(function () { toast('Neu ausgewertet ✓'); showBal(); }).catch(function (e) { toast(e.message, true); }); }

/* ---------- Events: anlegen, bearbeiten, Bild, Aufgabe, Preise in Stufen, Zeiten */
var EVT = [['win', 'Siege'], ['game', 'Pflichtspiele'], ['goal', 'Tore'], ['csheet', 'Zu-null-Spiele'], ['bigwin', 'Siege mit 3+ Toren Unterschied'], ['homewin', 'Heimsiege'], ['awaywin', 'Auswärtssiege'], ['scored3', 'Spiele mit 3+ eigenen Toren'], ['title', 'Meister werden'], ['post', 'Posts'], ['social', 'Fan-Posts liken/beantworten'], ['fan', 'Fan-Aktionen'], ['train', 'Trainings'], ['dmdone', 'Tagesmissionen'], ['test', 'Testspiele'], ['live', 'Spiele in der Live-Simulation'], ['follow', 'neue Follower']];
var EVL = [];
function dtl(iso) { if (!iso) return ''; var d = new Date(iso); d = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }
function showEv(editId) {
  $('#main').innerHTML = '<div class="spin"></div>';
  loadMap().catch(function () {}).then(function () { return rest('game_events?select=*&order=starts_at.desc&limit=100'); }).then(function (L) { EVL = L || []; var e = EVL.filter(function (x) { return x.id === editId; })[0] || null, T = e ? (e.tiers || []) : [], now = Date.now();
    var tr = function (i) { var t = T[i] || {}; return '<tr><td><input id="et_at' + i + '" type="number" min="0" value="' + (t.at || '') + '" style="width:70px"></td><td><input id="et_xp' + i + '" type="number" min="0" value="' + (t.xp || '') + '" style="width:80px"></td><td><input id="et_cash' + i + '" type="number" min="0" value="' + (t.cash || '') + '" style="width:90px"></td><td><input id="et_jk' + i + '" type="number" min="0" value="' + (t.jk || '') + '" style="width:60px"></td><td><input id="et_hs' + i + '" type="number" min="0" value="' + (t.hs || '') + '" style="width:60px"></td><td><input id="et_fol' + i + '" type="number" min="0" value="' + (t.fol || '') + '" style="width:90px"></td><td><input id="et_mc' + i + '" type="number" min="0" value="' + (t.mc || '') + '" style="width:70px"></td></tr>'; };
    var img = e && MAP['gev.' + e.id] ? mediaUrl(MAP['gev.' + e.id].path) : '';
    $('#main').innerHTML = '<div class="card"><h3>' + (e ? '✏️ Event bearbeiten' : '➕ Neues Event') + '</h3>' +
      '<div class="grid2"><div><label class="muted">Titel</label><input id="ev_t" value="' + esc(e ? e.title : '') + '" placeholder="z. B. Herbst-Offensive"><label class="muted">Beschreibung</label><textarea id="ev_b" rows="3" placeholder="Was ist das Event?">' + esc(e ? e.body || '' : '') + '</textarea>' +
      '<label class="muted">Aufgabe</label><select id="ev_k">' + EVT.map(function (k) { return '<option value="' + k[0] + '"' + (e && e.task === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select><label class="muted">Zielwert (z. B. 5 Siege; bei „Meister werden“ 1)</label><input id="ev_n" type="number" min="1" value="' + (e ? e.target : 5) + '"></div>' +
      '<div><label class="muted">Angekündigt ab (sichtbar, aber noch nicht aktiv)</label><input id="ev_s" type="datetime-local" value="' + dtl(e ? e.show_from : new Date().toISOString()) + '"><label class="muted">Start</label><input id="ev_a" type="datetime-local" value="' + dtl(e ? e.starts_at : '') + '"><label class="muted">Ende</label><input id="ev_e" type="datetime-local" value="' + dtl(e ? e.ends_at : '') + '"><label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input id="ev_on" type="checkbox" style="width:auto"' + (!e || e.active ? ' checked' : '') + '> aktiv</label>' +
      (e ? '<label class="muted" style="margin-top:10px;display:block">Bild</label>' + (img ? '<img src="' + img + '" style="max-width:220px;border-radius:10px;display:block;margin:4px 0">' : '') + '<input type="file" accept="image/*" onchange="if(this.files[0])upload(\'gev.' + e.id + '\',this.files[0]).then(function(){showEv(' + e.id + ')})">' : '<p class="muted" style="font-size:12px;margin-top:10px">Bild hochladen geht nach dem ersten Speichern.</p>') + '</div></div>' +
      '<h4 style="margin:14px 0 6px">Preise (Stufen – leer lassen, was nicht gebraucht wird)</h4><table><tr><th>ab Fortschritt</th><th>XP</th><th>Geld €</th><th>Joker</th><th>halbe Sterne</th><th>Follower</th><th>Manager Coins</th></tr>' + tr(0) + tr(1) + tr(2) + '</table>' +
      '<div class="row" style="margin-top:12px;gap:8px"><button class="btn" onclick="evSave(' + (e ? e.id : 'null') + ')">💾 Speichern</button>' + (e ? '<button class="btn" onclick="showEv()">Neues Event</button><button class="btn" onclick="evDel(' + e.id + ')">🗑️ Löschen</button>' : '') + '</div></div>' +
      '<div class="card"><h3>Alle Events <span class="pill">' + EVL.length + '</span></h3><table><tr><th>Titel</th><th>Aufgabe</th><th>Start</th><th>Ende</th><th>Status</th><th></th></tr>' + (EVL.length ? EVL.map(function (x) { var st = !x.active ? 'aus' : now < new Date(x.starts_at) ? (now < new Date(x.show_from) ? 'geplant' : 'angekündigt') : now < new Date(x.ends_at) ? 'läuft' : 'beendet'; return '<tr><td><b>' + esc(x.title) + '</b></td><td>' + esc((EVT.filter(function (k) { return k[0] === x.task; })[0] || [0, x.task])[1]) + ' · ' + x.target + '</td><td>' + new Date(x.starts_at).toLocaleString('de-DE') + '</td><td>' + new Date(x.ends_at).toLocaleString('de-DE') + '</td><td><span class="pill' + (st === 'läuft' ? ' y' : '') + '">' + st + '</span></td><td class="r"><button class="btn" onclick="showEv(' + x.id + ')">Bearbeiten</button></td></tr>'; }).join('') : '<tr><td colspan="6" class="muted">Noch keine Events.</td></tr>') + '</table><p class="muted" style="font-size:12px">Events erscheinen im Spiel ab Manager-Level 10 (Navigation „Events“ und Box auf der Übersicht). Gezählt wird ab dem Start; Preise holt man selbst ab (bis 3 Tage nach Ende).</p></div>';
  }).catch(function (er) { $('#main').innerHTML = '<div class="card err">' + esc(er.message) + '</div>'; });
}
function evSave(id) { var v = function (k) { return ($('#' + k) || {}).value; }, iso = function (k) { var x = v(k); return x ? new Date(x).toISOString() : null; };
  var tiers = [0, 1, 2].map(function (i) { var t = { at: +v('et_at' + i) || 0, xp: +v('et_xp' + i) || 0, cash: +v('et_cash' + i) || 0, jk: +v('et_jk' + i) || 0, hs: +v('et_hs' + i) || 0, fol: +v('et_fol' + i) || 0, mc: +v('et_mc' + i) || 0 }; return t.at ? t : null; }).filter(Boolean);
  var b = { title: (v('ev_t') || '').trim(), body: (v('ev_b') || '').trim() || null, task: v('ev_k'), target: Math.max(1, +v('ev_n') || 1), tiers: tiers, show_from: iso('ev_s') || new Date().toISOString(), starts_at: iso('ev_a'), ends_at: iso('ev_e'), active: $('#ev_on').checked };
  if (!b.title) return toast('Bitte einen Titel eingeben.', true); if (!b.starts_at || !b.ends_at) return toast('Bitte Start und Ende setzen.', true); if (b.ends_at <= b.starts_at) return toast('Das Ende muss nach dem Start liegen.', true); if (!tiers.length) b.tiers = [{ at: b.target, xp: 50 }];
  (id ? rest('game_events?id=eq.' + id, { method: 'PATCH', body: b }) : rest('game_events', { method: 'POST', headers: { Prefer: 'return=representation' }, body: b })).then(function (r) { toast('Gespeichert ✓ – im Spiel sichtbar innerhalb von 1 Minute'); showEv(id || (r && r[0] && r[0].id)); }).catch(function (e) { toast(e.message, true); }); }
function evDel(id) { if (!confirm('Event löschen?')) return; rest('game_events?id=eq.' + id, { method: 'DELETE' }).then(function () { toast('Gelöscht'); showEv(); }); }

/* ---------- Vorgaben: Spielwerte ohne Code ändern (Tabelle game_config, gilt sofort für Server und Spiel) */
var CF = {}, CFI = null;
function cfgLoad() { return Promise.all([rest('game_config?select=key,value'), loadMap()]).then(function (a) { var rows = a[0]; CF = {}; (rows || []).forEach(function (r) { CF[r.key] = r.value; }); MGR.applyCfg(D0, rows || []); CFI = MGR.cfgInfo(D0); }); }
function cfgPut(key, val) {
  var p = val == null ? rest('game_config?key=eq.' + encodeURIComponent(key), { method: 'DELETE' }) : rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: key, value: val, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } });
  return p.then(function () { return game('cfgReload', {}).catch(function () {}); }).then(function () { toast(val == null ? 'Standardwerte wiederhergestellt ✓' : 'Gespeichert – gilt ab sofort im Spiel ✓'); if (SECTION === 'inj') showInj(); else if (SECTION === 'map') showMap(); else if (SECTION === 'bal') toast('Ziel gespeichert ✓'); else showCfg(true); }).catch(function (e) { toast(e.message, true); });
}
function cfgNum(sel) { var o = {}; document.querySelectorAll(sel).forEach(function (i) { var v = i.value.trim(); if (v === '') return; var k = i.dataset.k, f = i.dataset.f; if (f) { o[k] = o[k] || {}; o[k][f] = i.type === 'number' ? +v : v; } else o[k] = i.type === 'number' ? +v : v; }); return o; }
function nIn(k, f, v, def, w) { var chg = def != null && v != null && v !== '' && +v !== +def; return '<input type="number" class="cfi' + (chg ? ' chg' : '') + '" data-k="' + k + '"' + (f != null ? ' data-f="' + f + '"' : '') + ' value="' + (v == null ? '' : v) + '" placeholder="' + (def == null ? '' : def) + '" style="width:' + (w || 90) + 'px"' + (chg ? ' title="Standard: ' + def + '"' : '') + '>'; }
function tIn(k, f, v, def, w) { var chg = v != null && v !== '' && v !== def; return '<input class="cfi' + (chg ? ' chg' : '') + '" data-k=""' + k + '"' + (f != null ? ' data-f="' + f + '"' : '') + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(def || '') + '" style="width:' + (w || 200) + 'px">'; }
function cfgBtns(key, saveJs) { return '<div class="row" style="margin-top:10px;gap:8px"><button class="btn" onclick="' + saveJs + '">Speichern</button>' + (CF[key] != null ? '<button class="btn ghost" onclick="if(confirm(\'Alle Änderungen in diesem Bereich zurücksetzen?\'))cfgPut(\'' + key + '\', null)">Auf Standard zurücksetzen</button><span class="pill y">geändert</span>' : '<span class="muted" style="font-size:12px">Standardwerte</span>') + '</div>'; }
function lvName(l) { var x = CFI.lv.filter(function (o) { return o.l === +l; })[0]; return x ? x.short : 'Liga ' + l; }
function lvRows() { return CFI.lv.filter(function (x) { return x.l <= 11; }).slice().sort(function (a, b) { return a.l - b.l; }); }
// Liga-Felder aus mehreren Bereichen in einem Schlüssel „liga“ zusammenführen
function cfgLiga(sel) { var cur = JSON.parse(JSON.stringify(CF.liga || {})), add = {}; document.querySelectorAll(sel).forEach(function (i) { var l = i.dataset.k, f = i.dataset.f; cur[l] = cur[l] || {}; if (i.value.trim() === '') delete cur[l][f]; else cur[l][f] = +i.value; if (!Object.keys(cur[l]).length) delete cur[l]; }); return Object.keys(cur).length ? cur : null; }
function showCfg(keep) {
  var y = keep ? window.scrollY : 0; if (!keep) $('#main').innerHTML = '<div class="spin"></div>';
  cfgLoad().then(function () {
    var I = CFI, L = lvRows(), eur = function (n) { return (+n || 0).toLocaleString('de-DE') + ' €'; };
    var h = '<div class="card"><h3>Vorgaben</h3><p class="muted">Hier stehen die wichtigsten Spielwerte. Änderungen gelten nach dem Speichern sofort im Spiel und auf dem Server – ohne Code. Leere Felder = Standardwert (grau als Platzhalter). Einmal gespeicherte Bereiche kannst du jederzeit auf Standard zurücksetzen.</p></div>';
    // Gehalt
    h += fold('💶 Gehaltsstruktur je Liga', L.length, '<p class="muted">Monatsgehalt eines Spielers: von einem schwachen (untere Stärke der Liga) bis zu einem starken Spieler (obere Stärke). Alle Gehälter der Liga werden auf deine Spanne umgerechnet.</p><table><tr><th>Ebene</th><th>Liga</th><th>Standard</th><th>von €</th><th>bis €</th></tr>' + L.map(function (x) { var s = (CF.sal || {})[x.l]; return '<tr><td>' + x.l + '</td><td>' + esc(x.short) + '</td><td class="muted">' + eur(x.salDef[0]) + ' – ' + eur(x.salDef[1]) + '</td><td>' + nIn(x.l, 0, s ? s[0] : '', x.salDef[0]) + '</td><td>' + nIn(x.l, 1, s ? s[1] : '', x.salDef[1]) + '</td></tr>'; }).join('').replace(/class="cfi/g, 'class="cfi csal') + '</table>' + cfgBtns('sal', 'cfgSal()'));
    // Level
    h += fold('⭐ Manager-Level (XP)', I.xp.length, '<table><tr><th>Level</th><th>ab XP</th><th>Standard</th></tr>' + I.xp.map(function (v, i) { return '<tr><td>' + (i + 1) + '</td><td>' + nIn(i, null, (CF.xp || [])[i] != null && CF.xp ? CF.xp[i] : '', I.def.xp[i], 110).replace('class=\"cfi', 'class=\"cfi cxp') + '</td><td class="muted">' + (I.def.xp[i] || 0).toLocaleString('de-DE') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('xp', 'cfgXp()'));
    h += fold('🔓 Freischaltungen (ab welchem Manager-Level)', I.feat.length, '<table><tr><th>Funktion</th><th>Beschreibung</th><th>Level</th></tr>' + I.feat.slice().sort(function (a, b) { return a.lvl - b.lvl; }).map(function (f) { var i0 = I.feat.indexOf(f); return '<tr><td><b>' + esc(f.n) + '</b></td><td class="muted" style="font-size:12px">' + esc(f.d) + '</td><td>' + nIn(f.k, null, (CF.feat || {})[f.k], I.def.feat[i0], 70).replace('class=\"cfi', 'class=\"cfi cfeat') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('feat', 'cfgPut(\'feat\', cfgObj(\'.cfeat\'))'));
    h += fold('🔒 Start-Sperren (Verein dieser Liga ab Manager-Level)', 4, '<p class="muted">Gilt nur für die Vereinswahl beim Spielstart – Aufstiege sind immer erlaubt.</p><table><tr><th>Liga</th><th>ab Level</th></tr>' + [1, 2, 3, 4].map(function (l) { return '<tr><td>' + esc(lvName(l)) + '</td><td>' + nIn(l, null, (CF.ligaLvl || {})[l], I.def.ligaLvl[l], 70).replace('class=\"cfi', 'class=\"cfi cll') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('ligaLvl', 'cfgPut(\'ligaLvl\', cfgObj(\'.cll\'))'));
    // Stärke + Zuschauer + Finanzen + Meister in „liga“
    var lrow = function (cols, cls) { return L.map(function (x) { var o = (CF.liga || {})[x.l] || {}, d = I.def.lv[x.l] || {}; return '<tr><td>' + x.l + '</td><td>' + esc(x.short) + '</td>' + cols.map(function (c) { return '<td>' + nIn(x.l, c, o[c], d[c], c === 'budget' || c === 'prize' ? 110 : 80).replace('class="cfi', 'class="cfi ' + (cls || 'cliga')) + '</td>'; }).join('') + '</tr>'; }).join(''); };
    h += fold('💪 Stärke-Bereiche je Liga', L.length, '<p class="muted">Teamstärke der Gegner in dieser Liga (von – bis).</p><table><tr><th>Ebene</th><th>Liga</th><th>von</th><th>bis</th></tr>' + lrow(['lo', 'hi']) + '</table>' + cfgBtns('liga', 'cfgPut(\'liga\', cfgLiga(\'.cliga\'))'));
    h += fold('👥 Zuschauer je Liga', L.length, '<p class="muted">Durchschnittliche Zuschauer, Ticketpreis und die zufälligen Startplätze des Stadions (von – bis) für neue Spielstände.</p><table><tr><th>Ebene</th><th>Liga</th><th>Ø Zuschauer</th><th>Ticket €</th><th>Plätze von</th><th>Plätze bis</th></tr>' + L.map(function (x) { var o = (CF.liga || {})[x.l] || {}, d = I.def.lv[x.l] || {}, c = (CF.capr || {})[x.l], cd = I.def.capr[x.l] || ['', '']; return '<tr><td>' + x.l + '</td><td>' + esc(x.short) + '</td><td>' + nIn(x.l, 'zus', o.zus, d.zus).replace('class=\"cfi', 'class=\"cfi cliga2') + '</td><td>' + nIn(x.l, 'ticket', o.ticket, d.ticket, 70).replace('class=\"cfi', 'class=\"cfi cliga2') + '</td><td>' + nIn(x.l, 0, c ? c[0] : '', cd[0]).replace('class=\"cfi', 'class=\"cfi ccap') + '</td><td>' + nIn(x.l, 1, c ? c[1] : '', cd[1]).replace('class=\"cfi', 'class=\"cfi ccap') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('capr', 'cfgZus()'));
    h += fold('🏆 Prämien: Meister je Liga & Saisonbudget', L.length, '<p class="muted">Meisterprämie wird am Saisonende ausgezahlt. Budget, Sponsoren- und TV-Geld sind die Grundwerte der Liga.</p><table><tr><th>Ebene</th><th>Liga</th><th>Meisterprämie €</th><th>Budget €</th><th>Sponsoren €</th><th>TV-Geld €</th></tr>' + lrow(['prize', 'budget', 'spons', 'tv'], 'cliga3') + '</table>' + cfgBtns('liga', 'cfgPut(\'liga\', cfgLiga(\'.cliga3\'))'));
    h += fold('🥇 Pokalprämien & Pokalnamen', I.cups.length, '<table><tr><th>Pokal</th>' + I.rounds.map(function (r) { return '<th>' + esc(r) + '</th>'; }).join('') + '</tr>' + I.cups.map(function (c) { var o = (CF.cups || {})[c.k] || []; return '<tr><td>' + tIn(c.k, null, (CF.cupn || {})[c.k], I.def.cupn[c.k], 150).replace('class=\"cfi', 'class=\"cfi ccupn') + '</td>' + c.prize.map(function (v, i) { return '<td>' + nIn(c.k, i, o[i], I.def.cups[c.k][i], 95).replace('class=\"cfi', 'class=\"cfi ccup') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table><p class="muted">Prämie fürs Erreichen der Runde; die letzte Spalte ist der Pokalsieg.</p>' + cfgBtns('cups', 'cfgCups()'));
    // Lizenzen je Liga: Erweiterungen zuordnen
    var used = {}; Object.keys(CF.licItems || {}).forEach(function (id) { used[id] = +CF.licItems[id]; });
    h += fold('📜 Lizenz-Erweiterungen je Liga', L.length, '<p class="muted">Welche Erweiterung braucht ein Verein spätestens für welche Liga? Jede Erweiterung kann nur einer Liga zugeordnet werden – sie gilt dann auch für alle Ligen darüber. Dazu kommen die festen Auflagen (Plätze, Flutlicht).</p>' +
      L.map(function (x) { var mine = I.items.filter(function (it) { return used[it.id] === x.l; }); return '<details class="fold sub"><summary><b>' + x.l + ' · ' + esc(x.short) + '</b> <span class="pill">' + mine.length + ' Erweiterungen</span>' + (x.licCap ? ' <span class="pill">' + x.licCap.toLocaleString('de-DE') + ' Plätze</span>' : '') + (x.licFlut ? ' <span class="pill">' + (x.licFlut >= 3 ? 'TV-Flutlicht' : 'Spielflutlicht') + '</span>' : '') + '</summary><div class="row" style="gap:12px;margin:6px 0">Mind. Plätze ' + nIn(x.l, 'licCap', ((CF.liga || {})[x.l] || {}).licCap, (I.def.lv[x.l] || {}).licCap).replace('class=\"cfi', 'class=\"cfi clic') + ' Flutlicht (0/2/3) ' + nIn(x.l, 'licFlut', ((CF.liga || {})[x.l] || {}).licFlut, (I.def.lv[x.l] || {}).licFlut, 60).replace('class=\"cfi', 'class=\"cfi clic') + '</div><div class="licg">' +
        I.items.slice().sort(function (a, b) { return a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name, 'de'); }).map(function (it) { var u = used[it.id], dis = u && u !== x.l; return '<label class="' + (dis ? 'dis' : '') + '" title="' + (dis ? 'schon bei ' + esc(lvName(u)) : esc(it.cat)) + '"><input type="checkbox" class="clici" data-id="' + it.id + '" data-l="' + x.l + '"' + (u === x.l ? ' checked' : '') + (dis ? ' disabled' : '') + ' onchange="licTog(this)"> ' + esc(it.name) + (dis ? ' <small>(' + esc(lvName(u)) + ')</small>' : '') + '</label>'; }).join('') + '</div></details>'; }).join('') +
      '<div class="row" style="margin-top:10px;gap:8px"><button class="btn" onclick="cfgLic()">Speichern</button>' + (CF.licItems ? '<button class="btn ghost" onclick="if(confirm(\'Zuordnung löschen?\'))cfgPut(\'licItems\', null)">Zuordnung löschen</button>' : '') + '</div>');
    // Lehrgänge
    h += fold('🎓 Manager-Lehrgänge (Lizenzen)', I.courses.length, '<table><tr><th>Name</th><th>Anbieter</th><th>Kosten</th><th>Dauer</th><th>Wirkung</th></tr>' + I.courses.map(function (c, i) { var o = (CF.courses || {})[c.id] || {}; return '<tr><td>' + tIn(c.id, 'name', o.name, I.def.courses[i][0], 260).replace('class=\"cfi', 'class=\"cfi ccrs') + '</td><td>' + tIn(c.id, 'by', o.by, I.def.courses[i][1], 140).replace('class=\"cfi', 'class=\"cfi ccrs') + '</td><td>' + eur(c.cost) + '</td><td>' + c.days + ' Tage</td><td class="muted" style="font-size:12px">' + esc(c.fx) + '</td></tr>'; }).join('') + '</table>' + cfgBtns('courses', 'cfgPut(\'courses\', cfgTxt(\'.ccrs\'))'));
    // Erweiterungen
    h += fold('🏗️ Alle Erweiterungen', I.items.length, '<table><tr><th>Bereich</th><th>Name</th><th>Beschreibung</th><th>Preis €</th><th>monatl. €</th><th>Bautage</th><th>ab Level</th><th>Voraussetzung</th></tr>' + I.items.slice().sort(function (a, b) { return a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name, 'de'); }).map(function (it) { var o = (CF.items || {})[it.id] || {}, d = I.def.items[it.id]; return '<tr><td class="muted">' + esc(it.cat) + '</td><td>' + tIn(it.id, 'name', o.name, d.name, 190).replace('class=\"cfi', 'class=\"cfi citm') + '</td><td>' + tIn(it.id, 'desc', o.desc, d.desc, 260).replace('class=\"cfi', 'class=\"cfi citm') + '</td><td>' + nIn(it.id, 'cost', o.cost, d.cost, 105).replace('class=\"cfi', 'class=\"cfi citm') + '</td><td>' + nIn(it.id, 'monthly', o.monthly, d.monthly, 80).replace('class=\"cfi', 'class=\"cfi citm') + '</td><td>' + nIn(it.id, 'days', o.days, d.days, 65).replace('class=\"cfi', 'class=\"cfi citm') + '</td><td>' + it.flvl + '</td><td class="muted" style="font-size:12px">' + esc(it.req ? (I.items.filter(function (q) { return q.id === it.req; })[0] || {}).name || it.req : '–') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('items', 'cfgPut(\'items\', cfgTxt(\'.citm\'))'));
    // Vereinsfeste
    h += fold('📅 Kalender-Termine (Feste, Treffen)', I.dayev.length, '<table><tr><th>Name</th><th>Beschreibung</th><th>Kosten €</th></tr>' + I.dayev.map(function (e) { var o = (CF.dayev || {})[e.k] || {}, d = I.def.dayev[e.k]; return '<tr><td>' + tIn(e.k, 'name', o.name, d[0], 220).replace('class=\"cfi', 'class=\"cfi cday') + '</td><td class="muted" style="font-size:12px">' + esc(e.d) + '</td><td>' + nIn(e.k, 'cost', o.cost, d[1], 90).replace('class=\"cfi', 'class=\"cfi cday') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('dayev', 'cfgPut(\'dayev\', cfgTxt(\'.cday\'))'));
    // Mini-Events auf den interaktiven Karten
    if (I.mev) { var MV = CF.mapev || {}, G0 = MV._ || {}, MN = { campus: 'Academy', verein: 'Verein', med: 'Med.' };
      h += fold('🗺️ Mini-Events auf den Karten', I.mev.length, '<div class="muted" style="font-size:12px;margin-bottom:8px">Kleine Ereignisse auf Academy Campus, Vereinsgelände und Med. Abteilung (z. B. Laterne kaputt). Kosten bleiben in jeder Liga gleich – in höheren Ligen passieren sie öfter. Leere Felder = Standardwert.</div>' +
        '<div class="row" style="gap:14px;flex-wrap:wrap;margin-bottom:10px"><label>Aktiv <select class="cfi cmevg" data-k="_" data-f="on"><option value="1"' + (G0.on === 0 ? '' : ' selected') + '>an</option><option value="0"' + (G0.on === 0 ? ' selected' : '') + '>aus</option></select></label><label>pro Woche (unterste Liga) ' + nIn('_', 'perWeek', G0.perWeek, I.mevG.perWeek, 80).replace('class="cfi', 'class="cfi cmevg') + '</label><label>+ je Liga höher (Anteil) ' + nIn('_', 'leagueF', G0.leagueF, I.mevG.leagueF, 80).replace('class="cfi', 'class="cfi cmevg') + '</label></div>' +
        '<table><tr><th></th><th>Ereignis</th><th>Karten</th><th>aktiv</th><th>Kosten €</th><th>Fans</th><th>Follower</th></tr>' + I.mev.map(function (e) { var o = MV[e.k] || {}; return '<tr><td>' + e.ic + '</td><td>' + esc(e.n) + (e.months ? ' <span class="pill">nur Monat ' + e.months.join('/') + '</span>' : '') + '</td><td class="muted" style="font-size:12px">' + e.maps.map(function (m) { return MN[m]; }).join(', ') + '</td><td><select class="cfi cmev" data-k="' + e.k + '" data-f="on"><option value="1"' + (o.on === 0 ? '' : ' selected') + '>an</option><option value="0"' + (o.on === 0 ? ' selected' : '') + '>aus</option></select></td><td>' + (e.fun ? '<span class="muted">–</span>' : nIn(e.k, 'cost', o.cost, e.cost, 90).replace('class="cfi', 'class="cfi cmev')) + '</td><td>' + nIn(e.k, 'fans', o.fans, e.fans, 70).replace('class="cfi', 'class="cfi cmev') + '</td><td>' + nIn(e.k, 'follow', o.follow, e.follow, 70).replace('class="cfi', 'class="cfi cmev') + '</td></tr>'; }).join('') + '</table>' + cfgBtns('mapev', 'cfgPut(\'mapev\', cfgMev())')); }
    // Instagram
    h += fold('📸 Instagram-Profile', (I.insta || []).length, instaHtml());
    $('#main').innerHTML = h; if (keep) window.scrollTo(0, y);
  }).catch(function (e) { $('#main').innerHTML = '<div class="card err">' + esc(e.message) + '</div>'; });
}
function cfgMev() { var o = {}; document.querySelectorAll('.cmev,.cmevg').forEach(function (i) { var v = i.value.trim(); if (v === '') return; if (i.tagName === 'SELECT' && v === '1') return; o[i.dataset.k] = o[i.dataset.k] || {}; o[i.dataset.k][i.dataset.f] = +v; }); return Object.keys(o).length ? o : null; }
function cfgObj(sel) { var o = {}; document.querySelectorAll(sel).forEach(function (i) { if (i.value.trim() !== '') o[i.dataset.k] = +i.value; }); return Object.keys(o).length ? o : null; }
function cfgTxt(sel) { var o = {}; document.querySelectorAll(sel).forEach(function (i) { var v = i.value.trim(); if (v === '') return; o[i.dataset.k] = o[i.dataset.k] || {}; o[i.dataset.k][i.dataset.f] = i.type === 'number' ? +v : v; }); return Object.keys(o).length ? o : null; }
function cfgSal() { var o = {}; document.querySelectorAll('.csal').forEach(function (i) { var l = i.dataset.k; o[l] = o[l] || ['', '']; o[l][+i.dataset.f] = i.value.trim(); }); Object.keys(o).forEach(function (l) { var d = CFI.lv.filter(function (x) { return x.l === +l; })[0].salDef; if (o[l][0] === '' && o[l][1] === '') delete o[l]; else o[l] = [o[l][0] === '' ? d[0] : +o[l][0], o[l][1] === '' ? d[1] : +o[l][1]]; }); cfgPut('sal', Object.keys(o).length ? o : null); }
function cfgXp() { var a = [], any = false; document.querySelectorAll('.cxp').forEach(function (i) { var v = i.value.trim(); if (v !== '') any = true; a[+i.dataset.k] = v === '' ? CFI.def.xp[+i.dataset.k] : +v; }); cfgPut('xp', any ? a : null); }
function cfgZus() { var lg = cfgLiga('.cliga2'), c = {}; document.querySelectorAll('.ccap').forEach(function (i) { var l = i.dataset.k; c[l] = c[l] || ['', '']; c[l][+i.dataset.f] = i.value.trim(); }); Object.keys(c).forEach(function (l) { var d = CFI.def.capr[l]; if (c[l][0] === '' && c[l][1] === '') delete c[l]; else c[l] = [c[l][0] === '' ? d[0] : +c[l][0], c[l][1] === '' ? d[1] : +c[l][1]]; });
  rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'liga', value: lg || {}, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } }).then(function () { cfgPut('capr', Object.keys(c).length ? c : null); }); }
function cfgCups() { var c = {}, n = {}; document.querySelectorAll('.ccup').forEach(function (i) { if (i.value.trim() === '') return; c[i.dataset.k] = c[i.dataset.k] || []; c[i.dataset.k][+i.dataset.f] = +i.value; }); Object.keys(c).forEach(function (k) { CFI.def.cups[k].forEach(function (v, i) { if (c[k][i] == null) c[k][i] = v; }); }); document.querySelectorAll('.ccupn').forEach(function (i) { if (i.value.trim()) n[i.dataset.k] = i.value.trim(); });
  rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'cupn', value: n, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } }).then(function () { cfgPut('cups', Object.keys(c).length ? c : null); }); }
function licTog(cb) { var id = cb.dataset.id; document.querySelectorAll('.clici[data-id="' + id + '"]').forEach(function (o) { if (o !== cb) { o.disabled = cb.checked; o.parentNode.classList.toggle('dis', cb.checked); } }); }
function cfgLic() { var o = {}; document.querySelectorAll('.clici:checked').forEach(function (i) { o[i.dataset.id] = +i.dataset.l; }); var lg = cfgLiga('.clic');
  rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'liga', value: lg || {}, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } }).then(function () { cfgPut('licItems', Object.keys(o).length ? o : null); }); }
// Instagram-Profile
function instaHtml() {
  var A = CFI.insta || [];
  return '<p class="muted">Eigene (erfundene) Profile, die im Spiel posten. Platzhalter in den Texten: {verein} {liga} {spieler} {spitze} {punkte} {platz} {trainer}. Ein Text pro Zeile – das Spiel wählt zufällig. „Pro Saison“ = wie viele Beiträge ungefähr kommen. Wirkung gilt bei jedem Beitrag.</p>' +
    A.map(function (a, i) { var u = MAP['insta.' + a.id] ? mediaUrl(MAP['insta.' + a.id].path) : ''; return '<div class="card" style="background:rgba(255,255,255,.04)"><div class="row" style="gap:12px;align-items:flex-start"><div style="text-align:center"><div onclick="instaPic(\'' + a.id + '\')" title="Profilbild hochladen" style="width:64px;height:64px;border-radius:50%;cursor:pointer;background:' + (u ? 'center/cover url(&quot;' + u + '&quot;)' : esc(a.col || '#555')) + ';display:grid;place-items:center;color:#fff;font-weight:900">' + (u ? '' : esc((a.name || '?').charAt(0).toUpperCase())) + '</div><small class="muted">Bild ändern</small></div><div style="flex:1;display:grid;gap:6px">' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><label>Name <input class="ins" data-i="' + i + '" data-f="name" value="' + esc(a.name || '') + '" style="width:180px"></label><label><input type="checkbox" class="ins" data-i="' + i + '" data-f="ver"' + (a.ver ? ' checked' : '') + '> blauer Haken</label><label>pro Saison <input type="number" class="ins" data-i="' + i + '" data-f="per" value="' + (a.per || 0) + '" style="width:70px"></label><label>Farbe <input type="color" class="ins" data-i="' + i + '" data-f="col" value="' + esc(a.col || '#555555') + '"></label><button class="btn ghost" onclick="instaDel(' + i + ')">Profil löschen</button></div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap">Wirkung je Beitrag: ' + [['follow', 'Follower'], ['fans', 'Fans'], ['spons', 'Sponsoren'], ['moral', 'Moral'], ['board', 'Vorstand']].map(function (f) { return '<label>' + f[1] + ' <input type="number" class="ins" data-i="' + i + '" data-f="fx.' + f[0] + '" value="' + (((a.fx || {})[f[0]]) || '') + '" placeholder="0" style="width:70px"></label>'; }).join('') + '</div>' +
      '<textarea class="ins" data-i="' + i + '" data-f="texts" rows="4" style="width:100%" placeholder="Ein Text pro Zeile">' + esc((a.texts || []).join('\n')) + '</textarea></div></div></div>'; }).join('') +
    '<div class="row" style="gap:8px"><button class="btn ghost" onclick="instaAdd()">＋ Profil hinzufügen</button><button class="btn" onclick="instaSave()">Speichern</button>' + (CF.insta ? '<button class="btn ghost" onclick="if(confirm(\'Profile auf Standard zurücksetzen?\'))cfgPut(\'insta\', null)">Auf Standard zurücksetzen</button>' : '') + '</div>';
}
function instaRead() { var A = JSON.parse(JSON.stringify(CFI.insta || [])); document.querySelectorAll('.ins').forEach(function (el) { var a = A[+el.dataset.i], f = el.dataset.f; if (!a) return; if (f === 'ver') a.ver = el.checked; else if (f === 'per') a.per = +el.value || 0; else if (f === 'texts') a.texts = el.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); else if (f.indexOf('fx.') === 0) { a.fx = a.fx || {}; var k = f.slice(3); if (el.value.trim() === '') delete a.fx[k]; else a.fx[k] = +el.value; } else a[f] = el.value; }); return A; }
function instaSave() { var A = instaRead(); A.forEach(function (a) { a.name = String(a.name || '').trim().slice(0, 40) || a.id; }); cfgPut('insta', A); }
function instaAdd() { var A = instaRead(); var id = 'p' + Date.now().toString(36); A.push({ id: id, name: 'neues.profil', ver: false, per: 4, col: '#555555', fx: {}, texts: ['Grüße an {verein} aus der {liga}! ⚽'] }); CFI.insta = A; var el = document.querySelectorAll('details.fold'); showCfgInsta(); }
function instaDel(i) { if (!confirm('Profil löschen?')) return; var A = instaRead(); A.splice(i, 1); CFI.insta = A; showCfgInsta(); }
function showCfgInsta() { var d = Array.prototype.slice.call(document.querySelectorAll('details.fold')).filter(function (x) { return x.querySelector('summary').textContent.indexOf('Instagram') >= 0; })[0]; if (!d) return; var s = d.querySelector('summary').outerHTML; d.innerHTML = s + instaHtml(); d.open = true; }

function instaPic(id) { chooser(false, function (f) { if (f[0]) upload('insta.' + id, f[0]).then(function () { return loadMap(); }).then(function () { showCfgInsta(); }); }); }

/* ---------- Freundesliga: Profilbild, Willkommensnachricht, aktuelle Woche */
var FL_DEF = '🏆 Willkommen in der Freundesliga! Jede Woche (Montag bis Sonntag) trittst du gegen deine Call-Up-Favoriten an. Punkte gibt es für Siege (3), Unentschieden (1), erledigte Tagesmissionen (2), Karriere-Missionen (5) und +1 je 5 % mehr Follower. Am Montag werden die Sieger gekürt: Platz 1 bekommt 100 XP, Platz 2 60 XP und Platz 3 30 XP – dazu gibt es jeweils ein Pokal-Abzeichen. Die aktuelle Tabelle siehst du immer oben in diesem Chat. Viel Erfolg!';
function showFl() {
  $('#main').innerHTML = '<div class="spin"></div>';
  Promise.all([loadMap().catch(function () {}), rest('game_config?select=value&key=eq.flWelcome').catch(function () { return []; }), rpc('fl_admin', {}).catch(function () { return []; })]).then(function (a) {
    var tx = a[1] && a[1][0] ? a[1][0].value : '', L = a[2] || [], img = MAP['bg.freundesliga'] ? mediaUrl(MAP['bg.freundesliga'].path) : '';
    $('#main').innerHTML = '<div class="grid2"><div class="card"><h3>🏆 Freundesliga – Profilbild</h3><p class="muted" style="font-size:12px">Erscheint als Bild des Kontakts „Freundesliga“ im Call Up (quadratisch, am besten 256×256).</p>' +
      (img ? '<img src="' + img + '" style="width:110px;height:110px;border-radius:50%;object-fit:cover;display:block;margin:6px 0">' : '<div style="width:110px;height:110px;border-radius:50%;background:linear-gradient(135deg,#f0c24b,#e8944f);display:grid;place-items:center;font-size:54px;margin:6px 0">🏆</div>') +
      '<input type="file" accept="image/*" onchange="if(this.files[0])upload(\'bg.freundesliga\',this.files[0]).then(function(){showFl()})"></div>' +
      '<div class="card"><h3>Willkommensnachricht</h3><p class="muted" style="font-size:12px">Bekommt jeder Spieler beim ersten Öffnen im Call Up. Leer = Standardtext.</p><textarea id="fl_tx" rows="7" style="width:100%">' + esc(tx || FL_DEF) + '</textarea><div class="row" style="gap:8px;margin-top:8px"><button class="btn" onclick="flSave()">💾 Speichern</button><button class="btn" onclick="$(\'#fl_tx\').value=FL_DEF">Standardtext</button></div></div></div>' +
      '<div class="card"><h3>Diese Woche <span class="pill">' + L.length + ' Manager</span></h3><p class="muted" style="font-size:12px">Punkte: Sieg 3 · Unentschieden 1 · Tagesmission 2 · Karriere-Mission 5 · +1 je 5 % Follower-Zuwachs. Jeder sieht nur sich und seine Favoriten.</p><table><tr><th>#</th><th>Manager</th><th>Punkte</th><th>S</th><th>U</th><th>TM</th><th>KM</th></tr>' +
      (L.length ? L.map(function (r, i) { var c = r.cur || {}, b = r.base || {}, d = function (k) { return Math.max(0, (c[k] || 0) - (b[k] || 0)); }; return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name || '?') + '</td><td><b>' + r.pts + '</b></td><td>' + d('w') + '</td><td>' + d('d') + '</td><td>' + d('dm') + '</td><td>' + d('cm') + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="muted">Noch keine Punkte in dieser Woche.</td></tr>') + '</table></div>';
  }).catch(function (er) { $('#main').innerHTML = '<div class="card err">' + esc(er.message) + '</div>'; });
}
function flSave() { var v = ($('#fl_tx').value || '').trim(); var p = !v || v === FL_DEF ? rest('game_config?key=eq.flWelcome', { method: 'DELETE' }) : rest('game_config', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'flWelcome', value: v, updated_at: new Date().toISOString(), updated_by: SESSION.user.id } }); p.then(function () { toast('Gespeichert ✓'); }).catch(function (e) { toast(e.message, true); }); }

/* ---------- Verletzungen: Katalog (Name, Häufigkeit, Ausfallspanne, Arzt) – Schlüssel „inj“ in game_config */
var INJA = null;
// Platzierungsprämien vom Verband: je Liga ein Betrag pro Tabellenplatz (Standard ab Regionalliga, darunter 0 €)
// Belohnungen: wann gibt es Joker, Sterne und Manager Coins – Anzahl änderbar, dazu regelmäßige Belohnungen
var RWED = null;
function showRew() {
  $('#main').innerHTML = '<div class="spin"></div>';
  cfgLoad().then(function () { var R0 = CFI.rewards || { def: {}, src: {}, reg: [] }; RWED = { src: JSON.parse(JSON.stringify(R0.src || {})), reg: JSON.parse(JSON.stringify(R0.reg || [])) }; rewDraw(R0.def || {}); })
    .catch(function (e) { $('#main').innerHTML = '<div class="card">Fehler: ' + esc(e.message) + '</div>'; });
}
function rewDraw(DEF) { DEF = DEF || (CFI.rewards || {}).def || {};
  var inp = function (k, f, d) { var v = (RWED.src[k] || {})[f]; return '<input type="number" step="' + (f === 'h' ? '0.5' : '1') + '" min="0" style="width:70px" placeholder="' + d + '" value="' + (v == null ? '' : v) + '" oninput="rewSet(\'' + k + '\',\'' + f + '\',this.value)">'; };
  var rows = Object.keys(DEF).map(function (k) { var d = DEF[k]; return '<tr><td>' + esc(d[0]) + '</td><td>' + inp(k, 'j', d[1]) + '</td><td>' + inp(k, 'h', d[2]) + '</td><td>' + inp(k, 'c', d[3]) + '</td></tr>'; }).join('');
  var W = [['woche', 'Jede Woche (montags)'], ['monat', 'Jeden Monat (am 1.)'], ['saison', 'Zum Saisonstart (1. Juli)'], ['datum', 'An einem Datum (Spieldatum)'], ['level', 'Beim Erreichen von Level']];
  var reg = RWED.reg.map(function (r, i) { return '<tr><td><input value="' + esc(r.n || '') + '" placeholder="Name, z. B. Wochenbonus" oninput="RWED.reg[' + i + '].n=this.value" style="width:160px"></td><td><select onchange="RWED.reg[' + i + '].when=this.value;rewDraw()">' + W.map(function (w) { return '<option value="' + w[0] + '"' + (r.when === w[0] ? ' selected' : '') + '>' + w[1] + '</option>'; }).join('') + '</select>' + (r.when === 'datum' ? ' <input type="date" value="' + esc(r.date || '') + '" oninput="RWED.reg[' + i + '].date=this.value">' : r.when === 'level' ? ' <input type="number" min="1" style="width:60px" value="' + (r.lvl || 1) + '" oninput="RWED.reg[' + i + '].lvl=+this.value">' : '') + '</td><td><input type="number" min="0" style="width:60px" value="' + (r.j || 0) + '" oninput="RWED.reg[' + i + '].j=+this.value"></td><td><input type="number" min="0" step="0.5" style="width:60px" value="' + (r.h || 0) + '" oninput="RWED.reg[' + i + '].h=+this.value"></td><td><input type="number" min="0" style="width:60px" value="' + (r.c || 0) + '" oninput="RWED.reg[' + i + '].c=+this.value"></td><td><label><input type="checkbox"' + (r.off ? '' : ' checked') + ' onchange="RWED.reg[' + i + '].off=!this.checked"> aktiv</label></td><td><button class="btn ghost" onclick="RWED.reg.splice(' + i + ',1);rewDraw()">✕</button></td></tr>'; }).join('');
  $('#main').innerHTML = '<div class="card"><h3>🎁 Belohnungen</h3><p class="muted" style="font-size:12px">Wann es Joker, Sterne (0,5 = halber Stern) und Manager Coins gibt. Leeres Feld = Standardwert (grau). Änderungen gelten ab sofort für alle Spielstände.</p><table class="tbl"><tr><th>Anlass</th><th>🃏 Joker</th><th>⭐ Sterne</th><th>🪙 Coins</th></tr>' + rows + '</table>' +
    '<p class="muted" style="font-size:11px;margin-top:8px">Außerdem: Belohnungen bei Events (im Reiter Events je Event einstellbar), Missionen, die Fähigkeit „Legende“ (1 Joker pro Monat) und das Stern-System der Saison (Ziele erreicht).</p></div>' +
    '<div class="card"><h3>🔁 Regelmäßige Belohnungen</h3><p class="muted" style="font-size:12px">Jeder Spielstand bekommt sie einmal pro Zeitraum, mit einer kurzen Mail.</p><table class="tbl"><tr><th>Name</th><th>Wann</th><th>🃏</th><th>⭐</th><th>🪙</th><th></th><th></th></tr>' + (reg || '<tr><td colspan="7" class="muted">Noch keine.</td></tr>') + '</table><div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost" onclick="RWED.reg.push({id:\'r\'+Date.now(),n:\'\',when:\'woche\',j:0,h:0,c:1});rewDraw()">＋ Regelmäßige Belohnung</button><button class="btn" onclick="cfgPut(\'rewards\',RWED)">Alles speichern</button></div></div>';
}
function rewSet(k, f, v) { RWED.src[k] = RWED.src[k] || {}; if (v === '' || isNaN(+v)) delete RWED.src[k][f]; else RWED.src[k][f] = Math.max(0, +v); }
function showPlatz() {
  $('#main').innerHTML = '<div class="spin"></div>';
  cfgLoad().then(function () { var P = CFI.platz || {}, lv = (CFI.lv || []).slice().sort(function (a, b) { return a.l - b.l; });
    $('#main').innerHTML = '<div class="card"><h3>🏅 Platzierungsprämien vom Verband</h3><p class="muted" style="font-size:12px">Am Saisonende zahlt der Verband je nach Tabellenplatz diese Prämie aus (zusätzlich zur Meisterprämie). Leer lassen = Standard. 0 € = keine Prämie.</p><div style="overflow:auto">' + lv.map(function (L) { var a = P[L.l] || []; return '<div style="margin:10px 0"><b>' + esc(L.name) + '</b> <span class="muted" style="font-size:11px">(' + a.length + ' Plätze)</span><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">' + a.map(function (v, i) { return '<label style="font-size:10px;display:flex;flex-direction:column;align-items:center">' + (i + 1) + '.<input type="number" min="0" step="1000" class="pz" data-l="' + L.l + '" data-i="' + i + '" value="' + v + '" style="width:92px"></label>'; }).join('') + '</div></div>'; }).join('') + '</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn" onclick="platzSave()">Speichern</button>' + (CF.platz ? '<button class="btn ghost" onclick="if(confirm(\'Auf Standard zurücksetzen?\'))cfgPut(\'platz\',null)">Standard wiederherstellen</button>' : '') + '</div></div>';
  }).catch(function (e) { $('#main').innerHTML = '<div class="card">Fehler: ' + esc(e.message) + '</div>'; });
}
function platzSave() { var o = {}; document.querySelectorAll('.pz').forEach(function (el) { var l = el.dataset.l; (o[l] = o[l] || [])[+el.dataset.i] = Math.max(0, Math.round(+el.value || 0)); }); cfgPut('platz', o); }
function showInj() {
  $('#main').innerHTML = '<div class="spin"></div>';
  cfgLoad().then(function () { INJA = JSON.parse(JSON.stringify(CFI.inj || [])); injDraw(); }).catch(function (e) { $('#main').innerHTML = '<div class="card">Fehler: ' + esc(e.message) + '</div>'; });
}
function injDraw() {
  var A = INJA, tot = A.reduce(function (a, x) { return a + Math.max(0, +x[1] || 0); }, 0) || 1;
  var row = function (x, i) { var pc = (Math.max(0, +x[1] || 0) / tot * 100); return '<tr><td>' + (i + 1) + '</td><td><input class="ij" data-i="' + i + '" data-f="0" value="' + esc(x[0]) + '" style="width:220px"></td><td><input type="number" step="0.1" min="0" class="ij" data-i="' + i + '" data-f="1" value="' + x[1] + '" style="width:70px"> <span class="muted" style="font-size:11px">' + pc.toFixed(1) + ' %</span></td><td><input type="number" min="1" class="ij" data-i="' + i + '" data-f="2" value="' + x[2] + '" style="width:64px"> – <input type="number" min="1" class="ij" data-i="' + i + '" data-f="3" value="' + x[3] + '" style="width:64px"> Tage</td><td><input type="number" step="0.1" min="0" class="ij" data-i="' + i + '" data-f="4" value="' + x[4] + '" style="width:64px" title="0 = kein Arzt möglich"></td><td><input type="number" min="0" max="80" class="ij" data-i="' + i + '" data-f="5" value="' + x[5] + '" style="width:64px"> %</td><td><button class="btn ghost" onclick="injDel(' + i + ')">✕</button></td></tr>'; };
  $('#main').innerHTML = '<div class="card"><h3>🩹 Verletzungen (' + A.length + ')</h3><p class="muted" style="font-size:12px">Häufigkeit = Gewicht (je höher, desto öfter; der Anteil steht daneben). Ausfall = Spanne in Tagen (das Medizin-Personal verkürzt sie zusätzlich). Arzt-Faktor = Kosten für den Spezialisten im Verhältnis zum Standardpreis, <b>0 = kein Arzt möglich</b>. Arzt-Minderung = höchstens so viel Prozent der Ausfallzeit spart ein Arztbesuch (alle 14 Tage einmal, ab 10 Tagen Ausfall).</p>' +
    '<div style="overflow:auto"><table class="t"><tr><th>#</th><th>Name</th><th>Häufigkeit</th><th>Ausfall</th><th>Arzt-Faktor</th><th>Arzt-Minderung</th><th></th></tr>' + A.map(row).join('') + '</table></div>' +
    '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn ghost" onclick="injAdd()">＋ Verletzung hinzufügen</button><button class="btn" onclick="injSave()">Speichern</button>' + (CF.inj ? '<button class="btn ghost" onclick="if(confirm(\'Alle Verletzungen auf Standard zurücksetzen?\'))cfgPut(\'inj\',null)">Standard wiederherstellen</button>' : '') + '</div></div>';
}
function injRead() { document.querySelectorAll('.ij').forEach(function (el) { var x = INJA[+el.dataset.i], f = +el.dataset.f; if (!x) return; x[f] = f === 0 ? String(el.value || '').trim().slice(0, 60) : Math.max(0, +el.value || 0); }); return INJA; }
function injAdd() { injRead(); INJA.push(['Neue Verletzung', 1, 5, 10, 1, 20]); injDraw(); }
function injDel(i) { if (!confirm('Verletzung löschen?')) return; injRead(); INJA.splice(i, 1); injDraw(); }
function injSave() { var A = injRead().filter(function (x) { return x[0]; }).map(function (x) { var a = +x[2] || 1, b = Math.max(a, +x[3] || a); return [x[0], +x[1] || 0, a, b, +x[4] || 0, Math.min(80, +x[5] || 0)]; }); if (A.length < 3) { toast('Mindestens 3 Verletzungen', true); return; } cfgPut('inj', A); }

/* ---------- Karten (gemalte Karten): Hintergrund + Gebäudebilder hochladen, Gebäude per Ziehen platzieren */
var MAPS = { campus: ['Academy Campus', [['aplatz', 'Trainingsplatz'], ['jzentrum', 'Jugendzentrum'], ['internat', 'Internat'], ['agym', 'Academy-Gym'], ['astadion', 'Academy-Stadion'], ['sprachschule', 'Sprachschule'], ['bushalt', 'Bushaltestelle'], ['ubahn', 'U-Bahn']]],
  verein: ['Vereinsgelände', [['vereinsheim2', 'Vereinsheim'], ['kabinen2', 'Kabinen'], ['fitnessraum', 'Fitnessraum'], ['indoor', 'Indoor-Halle'], ['tplatz2', '2. Trainingsplatz'], ['parkplatz', 'Parkplätze'], ['bus', 'Mannschaftsbus'], ['geschaeftsstelle', 'Geschäftsstelle'], ['bauhof', 'Bauhof']]],
  med: ['Med. Abteilung', [['physio', 'Physio'], ['arzt', 'Mannschaftsarzt'], ['reha', 'Reha-Raum'], ['lab', 'Leistungsdiagnostik'], ['ernaehrung', 'Ernährung'], ['mrt', 'MRT'], ['pool', 'Schwimmbad'], ['therapeut', 'Therapeut'], ['ortho', 'Orthopädie'], ['auge', 'Augenarzt'], ['zahn', 'Zahnarzt'], ['heli', 'Heli-Landeplatz']]] };
var MPOS = null, MCUR = 'campus';
function showMap() { $('#main').innerHTML = '<div class="spin"></div>';
  cfgLoad().then(function () { MPOS = JSON.parse(JSON.stringify(CF.mapPos || {})); mapDraw(); }); }
function mapDraw() { var M = MAPS[MCUR], P = MPOS[MCUR] = MPOS[MCUR] || {}, bgm = MAP['mapbg.' + MCUR], bgu = bgm ? mediaUrl(bgm.path) : '', n = M[1].length, cols = n <= 4 ? 2 : n <= 9 ? 3 : 4, rows = Math.ceil(n / cols);
  var defP = function (j) { var w = -Math.PI / 2 + j / n * Math.PI * 2 + 0.3; return [Math.round((50 + Math.cos(w) * 34) * 10) / 10, Math.round((52 + Math.sin(w) * 31) * 10) / 10]; }; // Standard: im Kreis um den Platz
  $('#main').innerHTML = '<div class="card"><div class="row">' + Object.keys(MAPS).map(function (k) { return '<button class="btn' + (k === MCUR ? '' : ' ghost') + '" onclick="MCUR=\'' + k + '\';mapDraw()">' + MAPS[k][0] + '</button>'; }).join('') + '</div><p class="muted">1) Hintergrund hochladen (Querformat, mind. 1920 px breit, ohne Gebäude). 2) Gebäudebilder hochladen (freigestellt als PNG, gleiche Perspektive). Optional je Ausbaustufe: Schlüssel mit _1, _2, _3 (z. B. mapb.internat_2) über „Bild wählen“ unten. 3) Gebäude auf dem Hintergrund an ihren Platz ziehen, Größe mit dem Regler – dann Speichern.</p>' +
    '<div class="grid">' + slot('mapbg.' + MCUR, 'Hintergrund ' + M[0]) + M[1].map(function (b) { return slot('mapb.' + b[0], b[1]); }).join('') + '</div>' +
    '<div class="row" style="margin-top:8px"><input id="mpk" placeholder="z. B. internat_2"><button class="btn" onclick="var k=$(\'#mpk\').value.trim();if(k)pick(\'mapb.\'+k)">Bild für Ausbaustufe wählen</button></div></div>' +
    '<div class="card"><h3>Positionen – ' + M[0] + '</h3>' + (bgu ? '<div id="mped" style="position:relative;user-select:none;touch-action:none"><img src="' + bgu + '" style="width:100%;display:block;border-radius:10px">' + M[1].map(function (b, j) { var ps = P[b[0]] || defP(j), bi = MAP['mapb.' + b[0]] ? mediaUrl(MAP['mapb.' + b[0]].path) : ''; return '<div class="mpd" data-b="' + b[0] + '" style="position:absolute;left:' + ps[0] + '%;top:' + ps[1] + '%;transform:translate(-50%,-62%) scale(' + (ps[2] || 1) + ');width:12%;cursor:grab;text-align:center">' + (bi ? '<img src="' + bi + '" style="width:100%;pointer-events:none">' : '<div style="width:60%;margin:auto;aspect-ratio:1;border-radius:20%;background:rgba(255,255,255,.6);border:2px solid #fff"></div>') + '<div style="font-size:11px;background:rgba(0,0,0,.7);color:#fff;border-radius:8px;padding:2px 6px;white-space:nowrap">' + b[1] + '</div></div>'; }).join('') + '</div>' +
      '<div class="grid" style="margin-top:10px">' + M[1].map(function (b, j) { var ps = P[b[0]] || defP(j); return '<label class="muted" style="font-size:12px">' + b[1] + ' Größe <input type="range" min="0.5" max="2" step="0.05" value="' + (ps[2] || 1) + '" oninput="mapScale(\'' + b[0] + '\',+this.value,' + j + ')"></label>'; }).join('') + '</div><div class="row" style="margin-top:10px"><button class="btn" onclick="cfgPut(\'mapPos\',MPOS)">💾 Positionen speichern</button><button class="btn ghost" onclick="delete MPOS[MCUR];mapDraw()">Zurücksetzen</button></div>' : '<p class="muted">Erst den Hintergrund hochladen.</p>') + '</div>';
  var ed = $('#mped'); if (!ed) return; var drag = null;
  ed.querySelectorAll('.mpd').forEach(function (el) { el.onpointerdown = function (e) { drag = el; el.setPointerCapture(e.pointerId); e.preventDefault(); }; });
  ed.onpointermove = function (e) { if (!drag) return; var r = ed.getBoundingClientRect(), x = Math.round(Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)) * 10) / 10, y = Math.round(Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)) * 10) / 10; drag.style.left = x + '%'; drag.style.top = y + '%'; var k = drag.dataset.b, o = P[k] || [x, y, 1]; P[k] = [x, y, o[2] || 1]; };
  ed.onpointerup = function () { drag = null; };
  window.mapScale = function (k, v, j) { var o = P[k] || defP(j); P[k] = [o[0], o[1], v]; var el = ed.querySelector('[data-b="' + k + '"]'); if (el) el.style.transform = 'translate(-50%,-62%) scale(' + v + ')'; };
}
