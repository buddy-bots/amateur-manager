
/* ===================================================================== Interaktive Karten (v26.48): Academy Campus, Vereinsgelände, Med. Abteilung
   Isometrisch, feste Layouts je Karte, Gebäude je eigener Form, Baustellen/Fundamente, Licht nach echter Uhrzeit, Mini-Events */
function imSh(h, f) { var n = parseInt(h.slice(1), 16), c = function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); }; return '#' + ((1 << 24) + (c(n >> 16) << 16) + (c((n >> 8) & 255) << 8) + c(n & 255)).toString(16).slice(1); }
// Dunkelheit 0 (Tag) … 1 (Nacht) nach echter Uhrzeit; Sonnenzeiten für Deutschland (51° N, 10° O) je Jahreszeit
function imDark(now) {
  now = now || new Date(); if (ST.imNight != null) return ST.imNight; // Testschalter
  var y0 = new Date(now.getFullYear(), 0, 1), N = Math.floor((now - y0) / 864e5) + 1, dec = 23.44 * Math.sin(2 * Math.PI * (284 + N) / 365) * Math.PI / 180, lat = 51 * Math.PI / 180;
  var H = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(dec)))) * 180 / Math.PI / 15, utcNoon = 12 - 10 / 15; // Sonnenmittag in UTC
  var t = now.getUTCHours() + now.getUTCMinutes() / 60, rise = utcNoon - H, set = utcNoon + H, TW = 0.75; // 45 Min. Dämmerung
  if (t >= rise + TW && t <= set - TW) return 0;
  if (t > set + TW || t < rise - TW) return 1;
  return t > utcNoon ? (t - (set - TW)) / (2 * TW) : 1 - (t - (rise - TW)) / (2 * TW);
}
function imKit(S, X0, Y0, seed) {
  var K = { G: [], O: [], L: [], LI: [], S: S }, sd = seed || 7;
  K.r = function () { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
  K.P = function (x, y, z) { return [X0 + (x - y) * 0.866 * S, Y0 + (x + y) * 0.5 * S - (z || 0) * S]; };
  K.pts = function (l) { return l.map(function (p) { var q = K.P(p[0], p[1], p[2]); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '); };
  K.poly = function (l, fill, ex) { return '<polygon points="' + K.pts(l) + '" fill="' + fill + '"' + (ex ? ' ' + ex : '') + '/>'; };
  K.rect = function (x, y, w, d, fill, ex, z) { z = z || 0; return K.poly([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], fill, ex); };
  K.line = function (a, b, col, wd, ex) { var p = K.P(a[0], a[1], a[2]), q = K.P(b[0], b[1], b[2]); return '<line x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" stroke="' + col + '" stroke-width="' + (wd || 1) + '"' + (ex ? ' ' + ex : '') + '/>'; };
  K.ell = function (cx, cy, rx, ry, z, n) { var o = []; n = n || 36; for (var i = 0; i < n; i++) { var t = i * 2 * Math.PI / n; o.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t), z || 0]); } return o; };
  K.hull = function (P0) { P0 = P0.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [], i;
    for (i = 0; i < P0.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], P0[i]) <= 0) lo.pop(); lo.push(P0[i]); }
    for (i = P0.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], P0[i]) <= 0) up.pop(); up.push(P0[i]); }
    return lo.slice(0, -1).concat(up.slice(0, -1)); };
  K.shadow = function (x, y, w, d, h) { var dx = h * 0.55, dy = -h * 0.12, c = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]; return K.poly(K.hull(c.concat(c.map(function (p) { return [p[0] + dx, p[1] + dy]; }))), '#1f2a14', 'opacity=".28" filter="url(#imblur)"'); };
  // Quader: sichtbar sind Dach, Front links (y+d) und Front rechts (x+w)
  K.box = function (x, y, w, d, h, col, o) { o = o || {}; var z0 = o.z || 0, s = o.sh !== false && !z0 ? K.shadow(x, y, w, d, h) : '';
    s += K.poly([[x, y + d, z0], [x + w, y + d, z0], [x + w, y + d, z0 + h], [x, y + d, z0 + h]], imSh(col, 0.92)) + K.poly([[x + w, y, z0], [x + w, y + d, z0], [x + w, y + d, z0 + h], [x + w, y, z0 + h]], imSh(col, 0.72)) + K.poly([[x, y, z0 + h], [x + w, y, z0 + h], [x + w, y + d, z0 + h], [x, y + d, z0 + h]], o.top || imSh(col, 1.07));
    return s; };
  // Fensterreihen auf beiden sichtbaren Seiten; leuchten nachts zum Teil
  K.win = function (x, y, w, d, h, z0, col, cy, cx, rows, lit, ww, wh) { var s = '', r, c, pp; ww = ww || 0.55; wh = wh || 0.55;
    for (r = 0; r < rows; r++) { var z = z0 + (r + 0.5) * h / rows - wh / 2;
      for (c = 0; c < cy; c++) { var u = x + (c + 0.5) * w / cy - ww / 2; pp = [[u, y + d, z], [u + ww, y + d, z], [u + ww, y + d, z + wh], [u, y + d, z + wh]]; s += K.poly(pp, col); if (lit && K.r() < 0.62) K.LI.push(K.poly(pp, '#ffd98a', 'filter="url(#imgl)"')); }
      for (c = 0; c < cx; c++) { var v = y + (c + 0.5) * d / cx - ww / 2; pp = [[x + w, v, z], [x + w, v + ww, z], [x + w, v + ww, z + wh], [x + w, v, z + wh]]; s += K.poly(pp, col); if (lit && K.r() < 0.5) K.LI.push(K.poly(pp, '#f3c66c', 'filter="url(#imgl)"')); } }
    return s; };
  // Satteldach, First entlang x
  K.gable = function (x, y, w, d, h, rh, wall, roof) { var s = K.shadow(x, y, w, d, h + rh * 0.6) + K.box(x, y, w, d, h, wall, { sh: false });
    s += K.poly([[x - 0.2, y - 0.2, h], [x + w + 0.2, y - 0.2, h], [x + w + 0.2, y + d / 2, h + rh], [x - 0.2, y + d / 2, h + rh]], imSh(roof, 1.12));
    s += K.poly([[x + w, y, h], [x + w, y + d, h], [x + w, y + d / 2, h + rh]], imSh(wall, 0.72));
    s += K.poly([[x - 0.2, y + d + 0.2, h], [x + w + 0.2, y + d + 0.2, h], [x + w + 0.2, y + d / 2, h + rh], [x - 0.2, y + d / 2, h + rh]], imSh(roof, 0.95));
    for (var i = 1; i < 9; i++) s += K.line([x - 0.2 + i * (w + 0.4) / 9, y + d + 0.2, h], [x - 0.2 + i * (w + 0.4) / 9, y + d / 2, h + rh], imSh(roof, 0.8), 0.7);
    return s; };
  K.tree = function (x, y, r, kind) { var g = [['#4f6b36', '#5f7d40', '#6e8c4a'], ['#3f5e34', '#4d6e3c', '#5a7c45'], ['#5c7a3a', '#6c8a44', '#7c9a50']][kind % 3], t = K.P(x, y, 0), h = r * 1.2 * S;
    K.G.push(K.poly(K.ell(x + r * 0.7, y - 0.1, r * 0.9, r * 0.6), '#1f2a14', 'opacity=".25" filter="url(#imblur)"'));
    K.O.push([x + y, '<g class="imtree"><rect x="' + (t[0] - 1.5).toFixed(1) + '" y="' + (t[1] - h * 0.55).toFixed(1) + '" width="3" height="' + (h * 0.55).toFixed(1) + '" fill="#5a4630"/><ellipse cx="' + t[0].toFixed(1) + '" cy="' + (t[1] - h * 0.75).toFixed(1) + '" rx="' + (r * S * 0.62).toFixed(1) + '" ry="' + (r * S * 0.58).toFixed(1) + '" fill="' + g[0] + '"/><ellipse cx="' + (t[0] - r * S * 0.12).toFixed(1) + '" cy="' + (t[1] - h * 0.88).toFixed(1) + '" rx="' + (r * S * 0.45).toFixed(1) + '" ry="' + (r * S * 0.42).toFixed(1) + '" fill="' + g[1] + '"/><ellipse cx="' + (t[0] - r * S * 0.2).toFixed(1) + '" cy="' + (t[1] - h).toFixed(1) + '" rx="' + (r * S * 0.22).toFixed(1) + '" ry="' + (r * S * 0.2).toFixed(1) + '" fill="' + g[2] + '"/></g>']); };
  K.car = function (x, y, col, rot) { var w = rot ? 0.8 : 1.6, d = rot ? 1.6 : 0.8; return K.box(x, y, w, d, 0.45, col, { sh: false }) + K.box(x + (rot ? 0.08 : 0.35), y + (rot ? 0.35 : 0.08), rot ? 0.64 : 0.8, rot ? 0.8 : 0.64, 0.33, '#2b3540', { z: 0.45, sh: false }); };
  K.lamp = function (x, y, off) { var a = K.P(x, y, 0), b = K.P(x, y, 2.2); K.O.push([x + y, '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '" stroke="#3a4146" stroke-width="1.4"/><circle cx="' + b[0].toFixed(1) + '" cy="' + b[1].toFixed(1) + '" r="2.2" fill="' + (off ? '#6d6a60' : '#f4e7b0') + '"/>']);
    if (!off) K.LI.push('<circle cx="' + b[0].toFixed(1) + '" cy="' + (b[1] + 14).toFixed(1) + '" r="34" fill="url(#imlamp)"/><circle cx="' + b[0].toFixed(1) + '" cy="' + b[1].toFixed(1) + '" r="3" fill="#fff6d0"/>'); };
  K.road = function (x, y, w, d, hz) { var s = K.rect(x - 0.3, y - 0.3, w + 0.6, d + 0.6, '#b9b4a6') + K.rect(x, y, w, d, '#5b5e5f'), i;
    if (hz) for (i = Math.ceil(x) + 1; i < x + w - 1; i += 2) s += K.line([i, y + d / 2], [i + 1, y + d / 2], '#e8e3cf', 1.4);
    else for (i = Math.ceil(y) + 1; i < y + d - 1; i += 2) s += K.line([x + w / 2, i], [x + w / 2, i + 1], '#e8e3cf', 1.4);
    K.G.push(s); };
  K.band = function (cl, wd) { var l = [], r = []; cl.forEach(function (p, i) { var c = cl[Math.min(i + 1, cl.length - 1)], q = cl[Math.max(i - 1, 0)], dx = c[0] - q[0], dy = c[1] - q[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n; l.push([p[0] + nx * wd, p[1] + ny * wd]); r.push([p[0] - nx * wd, p[1] - ny * wd]); }); return l.concat(r.reverse()); };
  K.spline = function (p, n) { var o = [], i, k, j; n = n || 8; for (i = 0; i < p.length - 1; i++) { var p0 = p[Math.max(i - 1, 0)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(i + 2, p.length - 1)]; for (k = 0; k < n; k++) { var t = k / n, t2 = t * t, t3 = t2 * t, q = []; for (j = 0; j < 2; j++) q.push(0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)); o.push(q); } } o.push(p[p.length - 1]); return o; };
  K.path = function (l, wd, col) { K.G.push(K.poly(K.band(K.spline(l, 6), wd || 0.35), col || '#cdbf99')); };
  K.pitch = function (x, y, w, d, o) { o = o || {}; var s = K.rect(x - 0.5, y - 0.5, w + 1, d + 1, '#b9b29b') + K.rect(x, y, w, d, o.col || '#5f8f42'), i, L = '#eef3e6';
    for (i = 0; i < w; i += 2) s += K.rect(x + i, y, Math.min(1, w - i), d, '#669848');
    s += K.poly([[x + 0.4, y + 0.4], [x + w - 0.4, y + 0.4], [x + w - 0.4, y + d - 0.4], [x + 0.4, y + d - 0.4]], 'none', 'stroke="' + L + '" stroke-width="1.3"') + K.line([x + w / 2, y + 0.4], [x + w / 2, y + d - 0.4], L, 1.3) + K.poly(K.ell(x + w / 2, y + d / 2, d * 0.17, d * 0.17), 'none', 'stroke="' + L + '" stroke-width="1.3"');
    [x + 0.4, x + w - 0.4].forEach(function (xx, k) { var e = k ? -w * 0.14 : w * 0.14; s += K.poly([[xx, y + d * 0.28], [xx + e, y + d * 0.28], [xx + e, y + d * 0.72], [xx, y + d * 0.72]], 'none', 'stroke="' + L + '" stroke-width="1.3"'); });
    return s; };
  K.goals = function (x, y, w, d) { return [x + 0.25, x + w - 0.25].map(function (xx) { return '<polyline points="' + K.pts([[xx, y + d / 2 - 0.9, 0], [xx, y + d / 2 - 0.9, 0.8], [xx, y + d / 2 + 0.9, 0.8], [xx, y + d / 2 + 0.9, 0]]) + '" fill="none" stroke="#fff" stroke-width="2"/>'; }).join(''); };
  K.fence = function (x, y, w, d, h, col, sides) { var s = '', i; col = col || '#3b4248'; h = h || 0.9; sides = sides || 'SE';
    if (sides.indexOf('S') >= 0) { for (i = 0; i <= w; i++) s += K.line([x + i, y + d, 0], [x + i, y + d, h], col, 1); s += K.line([x, y + d, h], [x + w, y + d, h], col, 1); }
    if (sides.indexOf('E') >= 0) { for (i = 0; i <= d; i++) s += K.line([x + w, y + i, 0], [x + w, y + i, h], col, 1); s += K.line([x + w, y, h], [x + w, y + d, h], col, 1); }
    return s; };
  K.flood = function (fx, fy, tx, ty, on) { var m = K.line([fx, fy, 0], [fx, fy, 7], '#6d7175', 2) + K.poly([[fx - 0.6, fy, 6.8], [fx + 0.6, fy, 6.8], [fx + 0.6, fy, 7.6], [fx - 0.6, fy, 7.6]], on ? '#fffbe8' : '#e9edf0', 'stroke="#6d7175" stroke-width=".8"');
    if (on) { var h = K.P(fx, fy, 7.2), c = K.P(tx, ty, 0); K.LI.push('<polygon points="' + h[0].toFixed(1) + ',' + h[1].toFixed(1) + ' ' + (c[0] - 120).toFixed(1) + ',' + c[1].toFixed(1) + ' ' + (c[0] + 120).toFixed(1) + ',' + c[1].toFixed(1) + '" fill="#fff4c8" opacity=".1"/><circle cx="' + h[0].toFixed(1) + '" cy="' + h[1].toFixed(1) + '" r="16" fill="url(#imlamp)"/>'); }
    K.O.push([fx + fy + 0.1, m]); };
  return K;
}
/* ---------- Gebäude je Art (x, y, w, d = Grundfläche in Karteneinheiten) */
var IMB = {
  pitch: function (K, b) { var s = K.pitch(b.x, b.y, b.w, b.d) + K.goals(b.x, b.y, b.w, b.d) + K.fence(b.x - 0.5, b.y - 0.5, b.w + 1, b.d + 1); return { g: '', o: s }; },
  center: function (K, b, lit) { var h = 2.6, s = K.box(b.x, b.y, b.w, b.d, h, '#d8d0c0', { top: '#bdb6a8' }) + K.win(b.x, b.y, b.w, b.d, h, 0, '#3e4c57', Math.round(b.w), Math.round(b.d), 2, lit, 0.75, 0.6);
    for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) s += K.poly([[b.x + 1 + i * 2, b.y + 1 + j * 1.8, h + 0.05], [b.x + 2.6 + i * 2, b.y + 1 + j * 1.8, h + 0.05], [b.x + 2.6 + i * 2, b.y + 2.2 + j * 1.8, h + 0.5], [b.x + 1 + i * 2, b.y + 2.2 + j * 1.8, h + 0.5]], '#2f3f5c', 'stroke="#5d6f8f" stroke-width=".6"');
    return { o: s + K.box(b.x + 3, b.y + b.d, 1.8, 0.8, 0.12, '#8a8f93', { z: 1.5, sh: false }) }; },
  glass: function (K, b, lit) { var h = 3.2, s = K.box(b.x, b.y, b.w, b.d, h, '#7f9fb0', { top: '#c9cfd1' }), i;
    for (i = 1; i < 8; i++) s += K.line([b.x + i * b.w / 8, b.y + b.d, 0], [b.x + i * b.w / 8, b.y + b.d, h], '#e8eef0', 1.2, 'stroke-opacity=".7"');
    for (i = 1; i < 10; i++) s += K.line([b.x + b.w, b.y + i * b.d / 10, 0], [b.x + b.w, b.y + i * b.d / 10, h], '#d6dfe3', 1.2, 'stroke-opacity=".6"');
    s += K.box(b.x + 1, b.y + 1.2, b.w - 2, 1.2, 0.35, '#a9b7bd', { z: h, sh: false }) + K.box(b.x + 1, b.y + 3.6, b.w - 2, 1.2, 0.35, '#a9b7bd', { z: h, sh: false });
    if (lit) K.LI.push(K.poly([[b.x, b.y + b.d, 0.2], [b.x + b.w, b.y + b.d, 0.2], [b.x + b.w, b.y + b.d, h - 0.3], [b.x, b.y + b.d, h - 0.3]], '#ffe2a0', 'opacity=".55" filter="url(#imgl)"'));
    return { o: s }; },
  brick: function (K, b, lit) { var h = 4.4; return { o: K.gable(b.x, b.y, b.w, b.d, h, 1.8, '#a65a45', '#4b4f55') + K.win(b.x, b.y, b.w, b.d, h, 0, '#2e3a44', Math.round(b.w * 0.9), Math.round(b.d * 0.7), 4, lit, 0.5, 0.6) }; },
  lang: function (K, b, lit) { var h = 2.4; return { o: K.gable(b.x, b.y, b.w, b.d, h, 1.8, '#e3d8c2', '#8a4b3a') + K.win(b.x, b.y, b.w, b.d, h, 0, '#3d4a52', Math.round(b.w), Math.round(b.d), 2, lit, 0.6, 0.6) }; },
  bus: function (K, b) { var s = K.box(b.x, b.y, b.w, b.d, 1.1, '#9fb0b8', { top: '#5e676d' }) + K.poly([[b.x, b.y + b.d, 0.1], [b.x + b.w, b.y + b.d, 0.1], [b.x + b.w, b.y + b.d, 1.05], [b.x, b.y + b.d, 1.05]], '#cfe0e8', 'fill-opacity=".35"'); var p = K.P(b.x + b.w + 0.5, b.y + b.d, 2.2), q = K.P(b.x + b.w + 0.5, b.y + b.d, 0);
    return { o: s + '<line x1="' + q[0] + '" y1="' + q[1] + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="#3a4146" stroke-width="1.6"/><circle cx="' + p[0] + '" cy="' + (p[1] - 5) + '" r="7" fill="#f0c24b" stroke="#2d6b3a" stroke-width="1.6"/><text x="' + p[0] + '" y="' + (p[1] - 1.5) + '" text-anchor="middle" font-size="9" font-weight="900" fill="#2d6b3a">H</text>' }; },
  ubahn: function (K, b, lit) { var s = K.box(b.x, b.y, b.w, b.d, 1.6, '#6b7378', { top: '#4b5257' }) + K.poly([[b.x + 0.6, b.y + b.d, 0], [b.x + b.w - 1, b.y + b.d, 0], [b.x + b.w - 1, b.y + b.d, 1.2], [b.x + 0.6, b.y + b.d, 1.2]], '#1c2226') + K.win(b.x, b.y, b.w, b.d, 1.6, 0, '#a9c1cc', 0, 2, 1, lit, 0.7, 0.7);
    var p = K.P(b.x + b.w + 0.8, b.y + b.d + 0.4, 0), q = K.P(b.x + b.w + 0.8, b.y + b.d + 0.4, 2.6);
    return { o: s + '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" stroke="#3a4146" stroke-width="2"/><rect x="' + (q[0] - 8) + '" y="' + (q[1] - 16) + '" width="16" height="16" rx="2" fill="#2457a8"/><text x="' + q[0] + '" y="' + (q[1] - 3.5) + '" font-size="12" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial">U</text>' }; },
  arena: function (K, b, lit) { var x = b.x + 2, y = b.y + 2, w = b.w - 4, d = b.d - 4, g = K.rect(b.x, b.y, b.w, b.d, '#a9a493') + K.pitch(x, y, w, d, { col: '#5c8c40' }), k;
    var st = K.box(x - 1.8, y - 1.8, w + 3.6, 1.6, 2.2, '#8f9295');
    for (k = 0; k < 4; k++) st += K.poly([[x - 1.6, y - 0.2 - k * 0.38, 0.5 + k * 0.45], [x + w + 1.6, y - 0.2 - k * 0.38, 0.5 + k * 0.45], [x + w + 1.6, y - 0.2 - k * 0.38, 0.75 + k * 0.45], [x - 1.6, y - 0.2 - k * 0.38, 0.75 + k * 0.45]], k % 2 ? '#8a3a3f' : '#7b3035');
    st += K.poly([[x - 2, y - 2.1, 3.3], [x + w + 2, y - 2.1, 3.3], [x + w + 2, y + 0.4, 2.9], [x - 2, y + 0.4, 2.9]], '#d3d6d8');
    var ws = K.box(x - 1.8, y, 1.4, d, 1.4, '#8f9295');
    for (k = 0; k < 3; k++) ws += K.poly([[x - 0.45 - k * 0.4, y + 0.2, 0.35 + k * 0.4], [x - 0.45 - k * 0.4, y + d - 0.2, 0.35 + k * 0.4], [x - 0.45 - k * 0.4, y + d - 0.2, 0.55 + k * 0.4], [x - 0.45 - k * 0.4, y + 0.2, 0.55 + k * 0.4]], '#7b3035');
    var o = ws + st + K.box(x, y + d + 0.4, w, 0.9, 0.45, '#9a9c9e') + K.box(x + w + 0.4, y, 0.9, d, 0.45, '#9a9c9e');
    [[x - 1.9, y - 1.9], [x + w + 1.6, y - 1.9], [x - 1.9, y + d + 1.4], [x + w + 1.6, y + d + 1.4]].forEach(function (f) { K.flood(f[0], f[1], x + w / 2, y + d / 2, lit); });
    if (lit) K.LI.unshift(K.poly([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], '#f6f1d0', 'opacity=".33" filter="url(#imblur)"'));
    return { g: g, o: o }; },
  clubhouse: function (K, b, lit) { var h = 2.2, s = K.gable(b.x, b.y, b.w, b.d, h, 1.5, '#efe6d2', '#5e6b45') + K.win(b.x, b.y, b.w, b.d, h, 0, '#36424b', Math.round(b.w * 0.8), Math.round(b.d * 0.7), 1, lit, 0.7, 0.8);
    s += K.box(b.x + 0.5, b.y + b.d + 0.2, b.w - 1, 1.6, 0.15, '#9a7b55', { sh: false }); for (var i = 0; i < 3; i++) s += K.box(b.x + 1 + i * 1.6, b.y + b.d + 0.6, 0.7, 0.7, 0.5, '#e8e2d2', { z: 0.15, sh: false });
    return { o: s }; },
  lowblock: function (K, b, lit) { var h = 1.6; return { o: K.box(b.x, b.y, b.w, b.d, h, '#c9c4b8', { top: '#8f8b82' }) + K.win(b.x, b.y, b.w, b.d, h, 0, '#34404a', Math.round(b.w * 0.9), Math.round(b.d), 1, lit, 0.5, 0.35) + K.poly([[b.x, b.y + b.d, 1.2], [b.x + b.w, b.y + b.d, 1.2], [b.x + b.w, b.y + b.d, 1.45], [b.x, b.y + b.d, 1.45]], '#2d6b3a') }; },
  hall: function (K, b, lit) { var h = 2.4, s = K.shadow(b.x, b.y, b.w, b.d, h + 1.6) + K.box(b.x, b.y, b.w, b.d, h, '#cfd5da', { sh: false }), N = 10, i, arc = [], arc2 = [];
    for (i = 0; i <= N; i++) { var t = Math.PI * i / N; arc.push([b.x + b.w, b.y + b.d / 2 - Math.cos(t) * b.d / 2, h + Math.sin(t) * 1.8]); arc2.push([b.x, b.y + b.d / 2 - Math.cos(t) * b.d / 2, h + Math.sin(t) * 1.8]); }
    s += K.poly(arc.slice(0, N / 2 + 1).concat(arc2.slice(0, N / 2 + 1).reverse()), '#b8c0c8') + K.poly(arc.slice(N / 2).concat(arc2.slice(N / 2).reverse()), '#a3acb6') + K.poly(arc.concat([[b.x + b.w, b.y + b.d, h], [b.x + b.w, b.y, h]]), '#9aa3ad');
    for (i = 1; i < N; i++) s += K.line(arc[i], arc2[i], '#c7ced5', 0.6);
    return { o: s + K.win(b.x, b.y, b.w, b.d, h, 0, '#5d7f93', Math.round(b.w * 0.7), Math.round(b.d * 0.5), 1, lit, 0.9, 0.9) }; },
  parking: function (K, b) { var g = K.rect(b.x, b.y, b.w, b.d, '#62666a'), n = Math.floor(b.w / 1.05), i, o = '';
    for (i = 0; i <= n; i++) g += K.line([b.x + 0.2 + i * 1.05, b.y], [b.x + 0.2 + i * 1.05, b.y + b.d * 0.45], '#dcd8cb', 1) + K.line([b.x + 0.2 + i * 1.05, b.y + b.d * 0.55], [b.x + 0.2 + i * 1.05, b.y + b.d], '#dcd8cb', 1);
    ['#8c2f2f', '#2f4a6b', '#4a4d50', '#2f5a46', '#c9c0a8', '#6b6f73', '#d8d6d0'].forEach(function (c, k) { if ((k * 7) % 3 === 1) return; o += K.car(b.x + 0.3 + k * 1.05 * 1.3, b.y + 0.15, c, 1); if (k % 2) o += K.car(b.x + 0.3 + k * 1.05 * 1.1, b.y + b.d - 1.75, c === '#4a4d50' ? '#7a2f2f' : '#cfcac0', 1); });
    return { g: g, o: o }; },
  teambus: function (K, b) { var o = K.box(b.x, b.y, b.w, b.d, 1.9, '#9aa0a6', { top: '#6e757c' }), x = b.x + 0.4, y = b.y + b.d + 0.3;
    o += K.box(x, y, 4.6, 1.3, 1.4, '#1b1f24', { top: '#2b3138' }) + K.win(x, y, 4.6, 1.3, 0.6, 0.65, '#9fc7e0', 6, 0, 1, false, 0.55, 0.45) + K.poly([[x, y + 1.3, 0.2], [x + 4.6, y + 1.3, 0.2], [x + 4.6, y + 1.3, 0.42], [x, y + 1.3, 0.42]], '#8fc852');
    return { o: o }; },
  office: function (K, b, lit) { var h = 4.2; return { o: K.box(b.x, b.y, b.w, b.d, h, '#eef0f2', { top: '#9aa3ad' }) + K.win(b.x, b.y, b.w, b.d, h, 0, '#2a3440', Math.round(b.w * 1.2), Math.round(b.d * 1.2), 3, lit, 0.55, 0.75) + K.box(b.x + 0.6, b.y + 0.6, 1.2, 1, 0.5, '#cfd6de', { z: h, sh: false }) }; },
  depot: function (K, b, lit) { var g = K.rect(b.x - 0.3, b.y - 0.3, b.w + 0.6, b.d + 0.6, '#b8a682'), o = K.gable(b.x, b.y, b.w * 0.55, b.d * 0.8, 1.8, 1.1, '#e3dccb', '#8a6a3a') + K.poly([[b.x + 0.6, b.y + b.d * 0.8, 0], [b.x + 2.2, b.y + b.d * 0.8, 0], [b.x + 2.2, b.y + b.d * 0.8, 1.5], [b.x + 0.6, b.y + b.d * 0.8, 1.5]], '#5b6470');
    var gx = b.x + b.w * 0.72, gy = b.y + b.d * 0.35; g += K.poly(K.ell(gx, gy, 1.2, 0.9), '#9b8f78'); o += K.poly(K.hull(K.ell(gx, gy, 1.1, 0.8, 0, 12).map(function (p) { return [p[0], p[1]]; })).map(function (p) { return [p[0], p[1], 0]; }), '#a89c84');
    var pk = K.P(gx, gy, 0); o += '<path d="M' + (pk[0] - 22) + ' ' + pk[1] + ' Q' + pk[0] + ' ' + (pk[1] - 26) + ' ' + (pk[0] + 22) + ' ' + pk[1] + 'Z" fill="#a39479"/>';
    var ex = b.x + b.w * 0.62, ey = b.y + b.d * 0.82; o += K.box(ex, ey, 1.6, 1, 0.8, '#e6b84a', { top: '#d9a530' }) + K.box(ex + 0.2, ey + 0.1, 0.8, 0.8, 0.6, '#2b3540', { z: 0.8, sh: false }) + K.line([ex + 1.4, ey + 0.5, 1.2], [ex + 3, ey + 0.2, 2.3], '#d9a530', 3) + K.line([ex + 3, ey + 0.2, 2.3], [ex + 3.4, ey + 0.2, 0.6], '#d9a530', 2.5);
    if (lit) K.lamp(b.x + b.w - 0.3, b.y + b.d - 0.3);
    return { g: g, o: o }; },
  // Med. Abteilung
  physio: function (K, b, lit) { var h = 1.8; return { o: K.box(b.x, b.y, b.w, b.d, h, '#e9ecef', { top: '#7c9b5a' }) + K.win(b.x, b.y, b.w, b.d, h, 0, '#5d8aa3', Math.round(b.w * 0.8), Math.round(b.d * 0.8), 1, lit, 0.8, 1.1) }; },
  practice: function (K, b, lit) { var h = 2.2; return { o: K.gable(b.x, b.y, b.w, b.d, h, 1.4, '#f3efe6', '#59606b') + K.win(b.x, b.y, b.w, b.d, h, 0, '#3a4650', Math.round(b.w), Math.round(b.d), 2, lit, 0.55, 0.6) + imCross(K, b.x + b.w * 0.5, b.y + b.d, 1.6) }; },
  reha: function (K, b, lit) { var h = 2.2, s = K.box(b.x, b.y, b.w * 0.5, b.d, h, '#eef1f3', { top: '#a3adb7' }) + K.win(b.x, b.y, b.w * 0.5, b.d, h, 0, '#34404a', 3, 0, 2, lit) + K.box(b.x + b.w * 0.5, b.y, b.w * 0.5, b.d, 1.7, '#8fb3c3', { top: '#d6e6ec' });
    for (var i = 1; i < 6; i++) s += K.line([b.x + b.w * 0.5 + i * b.w * 0.5 / 6, b.y + b.d, 0], [b.x + b.w * 0.5 + i * b.w * 0.5 / 6, b.y + b.d, 1.7], '#eef6f8', 1);
    if (lit) K.LI.push(K.poly([[b.x + b.w * 0.5, b.y + b.d, 0.1], [b.x + b.w, b.y + b.d, 0.1], [b.x + b.w, b.y + b.d, 1.5], [b.x + b.w * 0.5, b.y + b.d, 1.5]], '#bfe8ff', 'opacity=".5" filter="url(#imgl)"'));
    return { o: s }; },
  lab: function (K, b, lit) { var h = 2.8, s = K.box(b.x, b.y, b.w, b.d, h, '#3d4651', { top: '#59626d' }) + K.win(b.x, b.y, b.w, b.d, h, 0, '#9ec8dd', Math.round(b.w * 1.2), Math.round(b.d * 1.2), 2, lit, 0.7, 0.5) + K.box(b.x + 0.8, b.y + 0.8, 1.6, 1.2, 0.6, '#c9d0d6', { z: h, sh: false });
    return { o: s + K.line([b.x + b.w - 1, b.y + 1, h], [b.x + b.w - 1, b.y + 1, h + 2.2], '#9aa1a8', 1.4) }; },
  cafe: function (K, b, lit) { var h = 1.8, s = K.box(b.x, b.y, b.w * 0.6, b.d, h, '#f4e8d3', { top: '#8e6a4a' }) + K.win(b.x, b.y, b.w * 0.6, b.d, h, 0, '#53636d', 3, 2, 1, lit, 0.7, 0.9) + K.poly([[b.x, b.y + b.d, 1.5], [b.x + b.w * 0.6, b.y + b.d, 1.5], [b.x + b.w * 0.6, b.y + b.d + 0.8, 1.1], [b.x, b.y + b.d + 0.8, 1.1]], '#c0504d');
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) { var tx = b.x + b.w * 0.66 + i * 0.9, ty = b.y + 0.6 + j * 1.6; s += K.box(tx, ty, 0.5, 0.5, 0.45, '#e8e2d2', { sh: false }); var p = K.P(tx + 0.25, ty + 0.25, 0.45), q = K.P(tx + 0.25, ty + 0.25, 1.6); s += '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" stroke="#555" stroke-width="1"/><ellipse cx="' + q[0] + '" cy="' + q[1] + '" rx="9" ry="4" fill="' + (j ? '#4f7a4a' : '#c0504d') + '"/>'; }
    return { g: K.rect(b.x + b.w * 0.6, b.y, b.w * 0.4, b.d, '#c9bd98'), o: s }; },
  mrt: function (K, b, lit) { var h = 2.2, s = K.box(b.x, b.y, b.w - 1.2, b.d, h, '#f5f6f7', { top: '#c3cbd3' }) + K.win(b.x, b.y, b.w - 1.2, b.d, h, 0, '#3c4954', 4, 0, 2, lit), n = 10, cx = b.x + b.w - 1.2, cy = b.y + b.d / 2, r = b.d / 2, side = [], top = [], i;
    for (i = 0; i <= n; i++) { var t = -Math.PI / 2 + Math.PI * i / n; side.push([cx + Math.cos(t) * 1.2, cy + Math.sin(t) * r]); }
    for (i = 0; i < n; i++) s += K.poly([[side[i][0], side[i][1], 0], [side[i + 1][0], side[i + 1][1], 0], [side[i + 1][0], side[i + 1][1], h], [side[i][0], side[i][1], h]], imSh('#f5f6f7', 0.7 + 0.25 * (i / n)));
    s += K.poly(side.map(function (p) { return [p[0], p[1], h]; }).concat([[cx, cy + r, h], [cx, cy - r, h]]), '#c3cbd3');
    return { o: s + K.box(b.x + 0.4, b.y + 0.4, 1.4, 0.9, 0.35, '#9aa3ad', { z: h, sh: false }) }; },
  pool: function (K, b) { var g = K.rect(b.x, b.y, b.w, b.d, '#d8d4c8') + K.rect(b.x + 0.6, b.y + 0.6, b.w - 1.2, b.d - 2.2, '#5fa3c4') + K.rect(b.x + 0.6, b.y + 0.6, b.w - 1.2, 0.3, '#8cc5dd'), i, o = '';
    for (i = 1; i < 4; i++) g += K.line([b.x + 0.6, b.y + 0.6 + i * (b.d - 2.2) / 4], [b.x + b.w - 0.6, b.y + 0.6 + i * (b.d - 2.2) / 4], '#ffffff', 1, 'opacity=".6"');
    for (i = 0; i < 4; i++) o += K.box(b.x + 0.8 + i * 1.6, b.y + b.d - 1.3, 1.1, 0.5, 0.25, '#f2efe8', { sh: false });
    return { g: g, o: o + K.fence(b.x, b.y, b.w, b.d, 0.8, '#7d858c') }; },
  villa: function (K, b, lit) { var h = 2.4, g = K.rect(b.x - 0.6, b.y - 0.6, b.w + 1.2, b.d + 1.2, '#6f9150'), s = K.gable(b.x, b.y, b.w, b.d * 0.8, h, 1.6, '#e9dcc4', '#6b3e33') + K.win(b.x, b.y, b.w, b.d * 0.8, h, 0, '#3c4a52', Math.round(b.w * 0.8), Math.round(b.d * 0.6), 2, lit, 0.55, 0.6);
    for (var i = 0; i < 5; i++) s += K.box(b.x - 0.5 + i * 1.3, b.y + b.d + 0.3, 1, 0.35, 0.45, '#4d6e3c', { sh: false });
    return { g: g, o: s }; },
  lclinic: function (K, b, lit) { var h = 3.4, w1 = b.w, d1 = b.d * 0.45, s = K.box(b.x, b.y, b.w * 0.45, b.d, h, '#f2f4f6', { top: '#aeb7c0' }) + K.win(b.x, b.y, b.w * 0.45, b.d, h, 0, '#34404a', 3, 5, 3, lit) + K.box(b.x + b.w * 0.45, b.y, w1 * 0.55, d1, h, '#f2f4f6', { top: '#aeb7c0' }) + K.win(b.x + b.w * 0.45, b.y, w1 * 0.55, d1, h, 0, '#34404a', 4, 2, 3, lit);
    return { o: s + imCross(K, b.x + b.w * 0.22, b.y + b.d, 2.6) }; },
  tower: function (K, b, lit) { var h = 4.8, cx = b.x + b.w / 2, cy = b.y + b.d / 2, r = Math.min(b.w, b.d) / 2, n = 18, s = K.poly(K.ell(cx + h * 0.4, cy - h * 0.08, r * 1.1, r * 0.9), '#1f2a14', 'opacity=".28" filter="url(#imblur)"'), i;
    for (i = 0; i < n; i++) { var a0 = i * 2 * Math.PI / n, a1 = (i + 1) * 2 * Math.PI / n, mid = (a0 + a1) / 2, vis = Math.cos(mid - Math.PI / 4); if (vis < -0.1) continue; var p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
      s += K.poly([[p0[0], p0[1], 0], [p1[0], p1[1], 0], [p1[0], p1[1], h], [p0[0], p0[1], h]], imSh('#86a8bb', 0.75 + 0.3 * Math.max(0, Math.cos(mid - Math.PI * 0.6))));
      for (var f = 1; f < 5; f++) s += K.line([p0[0], p0[1], f * h / 5], [p1[0], p1[1], f * h / 5], '#d8e6ee', 0.8, 'opacity=".7"');
      if (lit && i % 2 && K.r() < 0.6) K.LI.push(K.poly([[p0[0], p0[1], 1.2], [p1[0], p1[1], 1.2], [p1[0], p1[1], 3.4], [p0[0], p0[1], 3.4]], '#ffd98a', 'opacity=".55" filter="url(#imgl)"')); }
    return { o: s + K.poly(K.ell(cx, cy, r, r, h, n), '#c9d6de') + K.poly(K.ell(cx, cy, r * 0.5, r * 0.5, h + 0.05, n), '#9fb0bb') }; },
  dental: function (K, b, lit) { var h = 2.6; return { o: K.box(b.x, b.y, b.w, b.d, h, '#dfe9ec', { top: '#93a1ab' }) + K.win(b.x, b.y, b.w, b.d, h, 0, '#2e6f8e', Math.round(b.w), Math.round(b.d), 2, lit, 0.7, 0.6) + K.box(b.x + b.w * 0.3, b.y + b.d, b.w * 0.4, 0.6, 0.12, '#2e6f8e', { z: 1.5, sh: false }) }; },
  heli: function (K, b, lit) { var cx = b.x + b.w / 2, cy = b.y + b.d / 2, g = K.rect(b.x, b.y, b.w, b.d, '#4d545e') + K.rect(b.x + 0.5, b.y + 0.5, b.w - 1, b.d - 1, '#5e6670') + K.poly(K.ell(cx, cy, b.w * 0.32, b.d * 0.32), 'none', 'stroke="#f0c24b" stroke-width="2.2"');
    g += K.poly([[cx - 1, cy - 1.2], [cx - 0.6, cy - 1.2], [cx - 0.6, cy - 0.2], [cx + 0.6, cy - 0.2], [cx + 0.6, cy - 1.2], [cx + 1, cy - 1.2], [cx + 1, cy + 1.2], [cx + 0.6, cy + 1.2], [cx + 0.6, cy + 0.2], [cx - 0.6, cy + 0.2], [cx - 0.6, cy + 1.2], [cx - 1, cy + 1.2]], '#fff');
    var w = K.P(b.x + b.w - 0.3, b.y + 0.3, 0), wt = K.P(b.x + b.w - 0.3, b.y + 0.3, 2.4), o = '<line x1="' + w[0] + '" y1="' + w[1] + '" x2="' + wt[0] + '" y2="' + wt[1] + '" stroke="#9aa1ac" stroke-width="1.6"/><path d="M' + wt[0] + ' ' + wt[1] + ' l12 3 l-1 5 l-11 -3 z" fill="#f07a2a"/>';
    if (lit) [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.d], [b.x + b.w, b.y + b.d]].forEach(function (c) { var p = K.P(c[0], c[1], 0); K.LI.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#7fd3ff"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12" fill="url(#imlamp)"/>'); });
    return { g: g, o: o }; }
};
// Brücke, wo eine Straße den Fluss kreuzt: Geländer auf beiden Seiten + Schatten am Wasser
function imBridge(K, cl, r) { var hz = r[4], a0 = hz ? r[1] : r[0], a1 = a0 + (hz ? r[3] : r[2]), lo = 1e9, hi = -1e9;
  cl.forEach(function (c) { var t = hz ? c[1] : c[0], u = hz ? c[0] : c[1], u0 = hz ? r[0] : r[1], u1 = u0 + (hz ? r[2] : r[3]); if (t > a0 - 2 && t < a1 + 2 && u > u0 && u < u1) { lo = Math.min(lo, u); hi = Math.max(hi, u); } });
  if (lo > hi) return; lo -= 2.8; hi += 2.8; var L = hi - lo;
  [[a0 - 0.35, 0], [a1 + 0.05, 1]].forEach(function (e) { var bx = hz ? lo : e[0], by = hz ? e[0] : lo, bw = hz ? L : 0.3, bd = hz ? 0.3 : L; K.O.push([bx + by + (hz ? L : 0.3) + (hz ? 0.3 : L), K.box(bx, by, bw, bd, 0.65, '#cfc8b8', { top: '#e6e0d2', sh: false })]); });
  K.G.push(hz ? K.rect(lo, a1, L, 0.7, '#2f4f5e') : K.rect(a1, lo, 0.7, L, '#2f4f5e')); }
function imCross(K, x, y, z) { var p = K.P(x, y, z); return '<g transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')"><rect x="-7" y="-2.4" width="14" height="4.8" fill="#d94848"/><rect x="-2.4" y="-7" width="4.8" height="14" fill="#d94848"/></g>'; }
// Noch nicht gebaut: Fundament mit Bauzaun (kaufbar) bzw. abgesteckte Fläche (gesperrt); im Bau: Rohbau mit Kran
function imPlot(K, b, st) { var g = K.rect(b.x - 0.4, b.y - 0.4, b.w + 0.8, b.d + 0.8, st === 'lk' ? '#7f9461' : '#a48b67'), o = '';
  if (st === 'lk') { [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]].forEach(function (c) { o += K.line([c[0], c[1], 0], [c[0], c[1], 0.7], '#e8e2d2', 1.6); }); o += '<polyline points="' + K.pts([[b.x, b.y + b.d, 0.5], [b.x + b.w, b.y + b.d, 0.5], [b.x + b.w, b.y, 0.5]]) + '" fill="none" stroke="#d94848" stroke-width="1.2" stroke-dasharray="4 3"/>'; return { g: g, o: o }; }
  o += K.box(b.x + 0.3, b.y + 0.3, b.w - 0.6, b.d - 0.6, 0.3, '#a6a39c') + imFence(K, b, 0.4);
  return { g: g, o: o }; }
function imFence(K, b, m) { var o = K.poly([[b.x - m, b.y + b.d + m, 0.1], [b.x + b.w + m, b.y + b.d + m, 0.1], [b.x + b.w + m, b.y + b.d + m, 0.9], [b.x - m, b.y + b.d + m, 0.9]], '#d9d4c4', 'fill-opacity=".35" stroke="#c9c9c4" stroke-width=".8"') + K.poly([[b.x + b.w + m, b.y - m, 0.1], [b.x + b.w + m, b.y + b.d + m, 0.1], [b.x + b.w + m, b.y + b.d + m, 0.9], [b.x + b.w + m, b.y - m, 0.9]], '#d9d4c4', 'fill-opacity=".35" stroke="#c9c9c4" stroke-width=".8"');
  for (var i = 0; i <= b.w + 2 * m; i += 1) o += K.line([b.x - m + i, b.y + b.d + m, 0], [b.x - m + i, b.y + b.d + m, 0.9], '#c9c9c4', 1);
  return o; }
function imSite(K, b, lit) { var g = K.rect(b.x - 0.8, b.y - 0.8, b.w + 1.6, b.d + 1.6, '#a48b67'), o = K.box(b.x, b.y, b.w, b.d, 0.35, '#a6a39c'), i, j, H = 2.4;
  for (i = 0; i < 4; i++) for (j = 0; j < 3; j++) { var cx = b.x + 0.3 + i * (b.w - 0.6) / 3, cy = b.y + 0.3 + j * (b.d - 0.6) / 2; o += K.line([cx, cy, 0.35], [cx, cy, H], '#8d8a83', 3); }
  o += K.poly([[b.x, b.y, H], [b.x + b.w, b.y, H], [b.x + b.w, b.y + b.d * 0.55, H], [b.x, b.y + b.d * 0.55, H]], '#b3b0a8', 'opacity=".95"');
  var kx = b.x - 0.2, ky = b.y + b.d * 0.75, cr = '';
  [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]].forEach(function (p) { cr += K.line([kx + p[0], ky + p[1], 0], [kx + p[0], ky + p[1], 8], '#d9a530', 1.6); });
  for (i = 0; i < 8; i++) cr += K.line([kx, ky + 0.5, i], [kx + 0.5, ky + 0.5, i + 1], '#d9a530', 1);
  cr += K.poly([[kx - 2.2, ky + 0.2, 8], [kx + 7, ky + 0.2, 8], [kx + 7, ky + 0.35, 8.4], [kx - 2.2, ky + 0.35, 8.4]], '#d9a530') + K.box(kx - 2.3, ky - 0.2, 1.3, 1, 0.7, '#8a8a85', { z: 7.7, sh: false }) + '<g class="imhook">' + K.line([kx + 5, ky + 0.3, 8], [kx + 5, ky + 0.3, 3.8], '#333', 0.8) + K.box(kx + 4.6, ky, 0.8, 0.6, 0.5, '#6e7479', { z: 3.4, sh: false }) + '</g>';
  if (lit) { var t = K.P(kx + 0.25, ky + 0.25, 8.6); K.LI.push('<circle cx="' + t[0] + '" cy="' + t[1] + '" r="2.6" fill="#ff5a4a"/><circle cx="' + t[0] + '" cy="' + t[1] + '" r="9" fill="url(#imlamp)"/>'); }
  return { g: g, o: o + imFence(K, b, 1), crane: cr }; }

/* ---------- Layouts: Gebäude-ID → Grundfläche + Art */
var IMLAY = {
  campus: { W: 44, D: 34, seed: 7, feat: 'river',
    b: { aplatz: [2, 1.2, 12, 8, 'pitch'], agym: [17, 2.2, 5, 6.2, 'glass'], jzentrum: [23.4, -7.2, 6.4, 4.8, 'center'], internat: [34, 1.4, 7, 6.4, 'brick'], bushalt: [18.4, 11.4, 2.4, 0.8, 'bus'], astadion: [-0.5, 18, 15, 14, 'arena'], ubahn: [-8.2, 19.4, 3.4, 2.2, 'ubahn'], sprachschule: [32, 17.2, 6.4, 4.4, 'lang'] },
    roads: [[-3, 13, 50, 2.2, 1], [30.6, -3, 2, 16, 0], [15.4, 15.2, 2, 22, 0]], lots: [[21, 9.4, 8.6, 3]], park: [21, 17, 9, 10],
    lamps: [[0, 12.6], [5, 12.6], [12, 12.6], [18, 12.6], [24, 12.6], [30, 12.6], [36, 12.6], [42, 12.6], [17.8, 20], [17.8, 26], [33, 6], [33, 10]],
    links: [[-4.5, 9.4, 'Vereinsgelände', 'verein', 1], [54, 21.6, 'Med. Abteilung', 'med', 0]] },
  verein: { W: 44, D: 34, seed: 11, feat: 'highway',
    b: { parkplatz: [1.5, 1.5, 10, 6.5, 'parking'], bus: [2, 9, 6, 2.2, 'teambus'], geschaeftsstelle: [16, 2, 4.5, 4.5, 'office'], fitnessraum: [23, 2, 5, 4.4, 'glass'], indoor: [31, 1, 10, 7, 'hall'], vereinsheim2: [17, 17, 6, 4.5, 'clubhouse'], kabinen2: [17, 24.5, 6.5, 2.6, 'lowblock'], tplatz2: [29.5, 16.6, 12, 7, 'pitch'], bauhof: [33, 26.4, 8, 3.4, 'depot'] },
    deco: { sportpark: [1.5, 17, 12.5, 9] },
    roads: [[-3, 13, 50, 2.2, 1], [13.6, -3, 2, 16, 0], [26.8, 15.2, 2, 16.4, 0]], park: null,
    lamps: [[0, 12.6], [6, 12.6], [12, 12.6], [18, 12.6], [24, 12.6], [30, 12.6], [36, 12.6], [42, 12.6], [15.1, 4], [15.1, 9], [26.4, 20], [26.4, 26]],
    links: [[-1, 12.2, 'Academy Campus', 'jugend', 1], [41, 15.9, 'Med. Abteilung', 'med', 0]] },
  med: { W: 44, D: 34, seed: 19, feat: 'pond',
    b: { heli: [1.5, 1.5, 7, 7, 'heli'], mrt: [11, 2, 6.4, 4.4, 'mrt'], lab: [19.5, 2, 5.6, 4.6, 'lab'], ortho: [27.5, 1.2, 8, 7, 'lclinic'], auge: [37.4, 2.4, 5, 5, 'tower'], physio: [1.5, 17.6, 8, 4.6, 'physio'], reha: [1.5, 25, 8, 5, 'reha'], pool: [12, 18.2, 8, 7, 'pool'], arzt: [22.5, 17.6, 5, 3.8, 'practice'], zahn: [22.5, 24.6, 5, 3.8, 'dental'], therapeut: [30, 18.4, 5.6, 4.6, 'villa'], ernaehrung: [37, 18.2, 6, 3.8, 'cafe'] },
    roads: [[-3, 12.4, 50, 2.2, 1], [10, 14.6, 1.8, 18, 0], [20.6, 14.6, 1.8, 18, 0]], lots: [[12.2, 9, 7.6, 2.6]], park: [29, 25.5, 14, 7],
    lamps: [[0, 12], [6, 12], [12, 12], [18, 12], [24, 12], [30, 12], [36, 12], [42, 12], [11.2, 20], [11.2, 27], [21.9, 20], [21.9, 27]],
    links: [[-1, 11.6, 'Vereinsgelände', 'verein', 1], [41, 15.3, 'Academy Campus', 'jugend', 0]] }
};
function imScene(cfg) {
  var Ly = IMLAY[cfg.map], S = 21, W0 = Ly.W, D0 = Ly.D, X0 = D0 * 0.866 * S + 70, Y0 = 92, K = imKit(S, X0, Y0, Ly.seed), dk = imDark(), lit = dk > 0.05, occ = [], built = 0, n = 0;
  var Wpx = Math.round((W0 + D0) * 0.866 * S + 140), Hpx = Math.round((W0 + D0) * 0.5 * S + 150);
  // Gelände, Straßen, Fluss und Bäume laufen bis zum Rand der Box weiter (nicht nur die Raute)
  var E = 45; K.G.push(K.rect(-E, -E, W0 + 2 * E, D0 + 2 * E, '#6f8a4f')); for (var i = -E; i < W0 + E; i += 2) K.G.push(K.rect(i, -E, 1, D0 + 2 * E, '#738e53'));
  // Gelände-Besonderheiten
  var cl = null;
  if (Ly.feat === 'river') { cl = K.spline([[80, 3], [48, 18], [42, 21], [38.5, 26], [34, 28.5], [30, 33], [27, 38], [18, 80]], 20); K.G.push(K.poly(K.band(cl, 2.2), '#a99a72') + K.poly(K.band(cl, 1.6), '#557f95') + K.poly(K.band(cl, 1.0), '#5f8ba2')); }
  if (Ly.feat === 'highway') { K.G.push(K.rect(-E, 31, W0 + 2 * E, 3.6, '#4f5254') + K.rect(-E, 30.6, W0 + 2 * E, 0.4, '#b9b4a6') + K.rect(-E, 34.6, W0 + 2 * E, 0.4, '#b9b4a6')); for (i = -E; i < W0 + E; i += 2) K.G.push(K.line([i, 32.8], [i + 1, 32.8], '#e8e3cf', 1.4));
    for (var wx = -E; wx < W0 + E; wx += 3) K.O.push([wx + 3 + 30.45, K.box(wx, 30.2, 3, 0.25, 1.0, '#7f8a76', { sh: false })]); // Lärmschutzwand in Stücken, damit die Tiefe stimmt var sg = K.P(30, 30.3, 1.0), sg2 = K.P(30, 30.3, 3.2); K.O.push([61, '<line x1="' + sg[0] + '" y1="' + sg[1] + '" x2="' + sg2[0] + '" y2="' + sg2[1] + '" stroke="#5b6470" stroke-width="2"/><rect x="' + (sg2[0] - 24) + '" y="' + (sg2[1] - 18) + '" width="48" height="17" rx="3" fill="#1f5fb0" stroke="#fff" stroke-width="1.2"/><text x="' + sg2[0] + '" y="' + (sg2[1] - 5.5) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff" font-family="Arial">A 565</text>']);
    ['#8c2f2f', '#d8d6d0', '#2f4a6b', '#4a4d50', '#c9c0a8', '#6b2b2b'].forEach(function (c, k) { var cx = -14 + k * 11, cy = k % 2 ? 31.4 : 33; K.O.push([cx + cy + 2.4, K.car(cx, cy, c)]); }); occ.push([-E, 29.8, W0 + E, 35.5]); }
  (Ly.roads || []).forEach(function (r) { r = r.slice(); if (r[4]) { if (r[0] <= 0) { r[2] += r[0] + E; r[0] = -E; } if (r[0] + r[2] >= W0 - 3) r[2] = W0 + E - r[0]; } else { if (r[1] <= 0) { r[3] += r[1] + E; r[1] = -E; } if (r[1] + r[3] >= D0 - 3) r[3] = (Ly.feat === 'highway' ? 30.2 : D0 + E) - r[1]; } K.road(r[0], r[1], r[2], r[3], r[4]); if (cl) imBridge(K, cl, r); occ.push([r[0] - 0.6, r[1] - 0.6, r[0] + r[2] + 0.6, r[1] + r[3] + 0.6]); });
  (Ly.lots || []).forEach(function (r) { var g = K.rect(r[0], r[1], r[2], r[3], '#62666a'); for (var k = 0; k * 1.05 < r[2]; k++) g += K.line([r[0] + k * 1.05 + 0.2, r[1]], [r[0] + k * 1.05 + 0.2, r[1] + r[3] * 0.5], '#dcd8cb', 1); K.G.push(g); ['#8c2f2f', '#2f4a6b', '#4a4d50', '#2f5a46'].forEach(function (c, k) { K.O.push([r[0] + r[1] + 3, K.car(r[0] + 0.3 + k * 2.1, r[1] + 0.15, c, 1)]); }); occ.push([r[0] - 0.5, r[1] - 0.5, r[0] + r[2] + 0.5, r[1] + r[3] + 0.5]); });
  if (Ly.park) { var pk = Ly.park; K.G.push(K.rect(pk[0], pk[1], pk[2], pk[3], '#64844a')); K.path([[pk[0], pk[1] + pk[3] * 0.3], [pk[0] + pk[2] * 0.35, pk[1] + pk[3] * 0.35], [pk[0] + pk[2] * 0.55, pk[1] + pk[3] * 0.6], [pk[0] + pk[2], pk[1] + pk[3] * 0.75]]);
    if (cfg.map === 'campus') { K.path([[pk[0] + 4.5, pk[1]], [pk[0] + 4.8, pk[1] + 3], [pk[0] + 5, pk[1] + 6], [pk[0] + 5.6, pk[1] + pk[3]]]); K.G.push(K.poly(K.ell(pk[0] + 6.6, pk[1] + 3.2, 2, 1.4), '#a99a72') + K.poly(K.ell(pk[0] + 6.6, pk[1] + 3.2, 1.7, 1.15), '#5f8ba2')); }
    [[0.25, 0.26], [0.8, 0.64]].forEach(function (q) { var bx = pk[0] + pk[2] * q[0], by = pk[1] + pk[3] * q[1]; K.O.push([bx + by, K.box(bx, by, 1, 0.35, 0.35, '#7a5b3c', { sh: false })]); });
    [[0.1, 0.1], [0.28, 0.6], [0.13, 0.85], [0.9, 0.15], [0.93, 0.9], [0.45, 0.9], [0.33, 0.1]].forEach(function (q, k) { K.tree(pk[0] + pk[2] * q[0], pk[1] + pk[3] * q[1], 1.05, 1 + k % 2); });
    occ.push([pk[0], pk[1], pk[0] + pk[2], pk[1] + pk[3]]); }
  if (Ly.feat === 'pond') { K.G.push(K.poly(K.ell(36, 29, 3.4, 2.2), '#a99a72') + K.poly(K.ell(36, 29, 3, 1.8), '#5f8ba2')); occ.push([32, 26, 40, 32]); }
  // Deko: Sportpark (Hauptplatz) auf dem Vereinsgelände – Klick führt zum Stadion
  if (Ly.deco && Ly.deco.sportpark) { var sp = Ly.deco.sportpark, x = sp[0], y = sp[1], w = sp[2], d = sp[3];
    K.G.push('<g class="imdeco" onclick="ST.vCat=\'Stadion\';renderTab()" style="cursor:pointer"><title>Zum Stadion</title>' + K.rect(x - 0.8, y - 0.8, w + 1.6, d + 1.6, '#a9a493') + K.pitch(x, y, w, d, { col: '#5c8c40' }) + '</g>');
    K.O.push([x + y, '<g class="imdeco" onclick="ST.vCat=\'Stadion\';renderTab()" style="cursor:pointer">' + K.box(x - 1.8, y, 1.4, d, 1.6, '#8f9295') + K.poly([[x - 2, y - 0.2, 2.4], [x - 2, y + d + 0.2, 2.4], [x - 0.2, y + d + 0.2, 2.1], [x - 0.2, y - 0.2, 2.1]], '#2d6b3a') + '</g>']); K.O.push([x + y + w, K.goals(x, y, w, d)]);
    [[x - 1, y - 1], [x + w + 0.6, y - 1], [x - 1, y + d + 0.6], [x + w + 0.6, y + d + 0.6]].forEach(function (f) { K.flood(f[0], f[1], x + w / 2, y + d / 2, lit && dk > 0.4); });
    K.L.push(imLabel(K, x + w / 2, y + d + 1.1, 'Sportpark', 'on', 'Zum Stadion', 0, "ST.vCat='Stadion';renderTab()"));
    occ.push([x - 2.5, y - 1.5, x + w + 1.5, y + d + 1.5]); }
  // Gebäude
  var bvx = cfg.bv || function () { return null; };
  cfg.objs.forEach(function (q) { var L0 = Ly.b[q[0]]; if (!L0) return; n++; var b = { x: L0[0], y: L0[1], w: L0[2], d: L0[3] }, st = cfg.state(q[0]), bv = bvx(q[0]), r, hv = ' data-id="' + q[0] + '" onmouseenter="' + cfg.fn + '(\'' + q[0] + '\')" onclick="' + cfg.fn + '(\'' + q[0] + '\',1)"';
    if (st === 'on') built++;
    var pad = L0[4] === 'bus' ? 1.2 : 0.8; occ.push([b.x - pad, b.y - pad, b.x + b.w + pad + (L0[4] === 'arena' ? 0 : 0.6), b.y + b.d + pad + 0.6]);
    var isFlat = /^(pitch|parking|pool|heli)$/.test(L0[4]);
    if (st === 'on') r = IMB[L0[4]](K, b, lit); else if (st === 'bld' && !isFlat) r = imSite(K, b, lit); else r = imPlot(K, b, st === 'bld' ? 'off' : st);
    if (r.g) K.G.push('<g class="yo ' + st + '"' + hv + '>' + r.g + '</g>');
    K.O.push([b.x + b.w + b.y + b.d, '<g class="yo ' + st + '"' + hv + '>' + (r.o || '') + '</g>']);
    if (r.crane) K.O.push([b.x + b.y + b.d + 0.6, '<g class="yo ' + st + '"' + hv + '>' + r.crane + '</g>']);
    if (st === 'bld' && isFlat) { var ce = K.P(b.x + b.w / 2, b.y + b.d / 2, 0.6); K.O.push([b.x + b.w + b.y + b.d + 0.1, '<g class="yo bld"' + hv + '><text x="' + ce[0] + '" y="' + ce[1] + '" text-anchor="middle" font-size="20">🚧</text></g>']); }
    var top = cfg.map === 'campus' && /^(aplatz|agym|jzentrum|internat)$/.test(q[0]), lx = b.x + b.w / 2, ly = top ? b.y - 1.6 : b.y + b.d + (L0[4] === 'bus' ? 2.2 : 1.1); /* obere Reihe: Schild über dem Gebäude */
    K.L.push(imLabel(K, lx, ly, q[1], st, cfg.sub(q[0], st), bv && bv.lv ? bv.lv : 0, cfg.fn + "('" + q[0] + "',1)", cfg.fn + "('" + q[0] + "')", bv));
  });
  // Laternen + Bäume (Laternen können durch ein Event ausfallen)
  var EVX = imEvents(cfg.map), evOff = EVX.off; cfg.ev = EVX.ev.map(function (e) { e.art = imEvArt(K, e); return e; });
  (Ly.lamps || []).forEach(function (p, k) { K.lamp(p[0], p[1], !lit || evOff[k]); });
  var rr = K.r, free = function (x, y) { for (var k = 0; k < occ.length; k++) { var o = occ[k]; if (x > o[0] - 0.6 && x < o[2] + 0.6 && y > o[1] - 0.6 && y < o[3] + 0.6) return false; } if (cl) for (k = 0; k < cl.length; k++) if (Math.hypot(x - cl[k][0], y - cl[k][1]) < 3) return false; return true; };
  // Bäume über die ganze sichtbare Fläche verteilen (Zufall im Bildraum, zurückgerechnet aufs Gelände)
  var cnt = 0, tries = 0; while (cnt < 260 && tries++ < 9000) { var sx = -40 + rr() * (Wpx + 80), sy = -20 + rr() * (Hpx + 90), a0 = (sx - X0) / (0.866 * S), b0 = (sy - Y0) / (0.5 * S), tx = (a0 + b0) / 2, ty = (b0 - a0) / 2; if (free(tx, ty)) { K.tree(tx, ty, 0.7 + rr() * 0.6, Math.floor(rr() * 3)); occ.push([tx - 0.6, ty - 0.6, tx + 0.6, ty + 0.6]); cnt++; } }
  // Wegweiser zu den anderen Karten
  (Ly.links || []).forEach(function (Lk) { var p = K.P(Lk[0], Lk[1], 0), q = K.P(Lk[0], Lk[1], 1.8), w = Lk[2].length * 6.8 + 22, left = Lk[4];
    K.O.push([Lk[0] + Lk[1] + 5, '<g class="imlink" onclick="go(\'' + Lk[3] + '\')" style="cursor:pointer"><title>Zu: ' + esc(Lk[2]) + '</title><line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" stroke="#3a4146" stroke-width="2"/><g transform="translate(' + (left ? q[0] - w + 8 : q[0] - 8).toFixed(1) + ',' + (q[1] - 18).toFixed(1) + ')"><polygon points="' + (left ? '-8,9 0,0 ' + w + ',0 ' + w + ',18 0,18' : '0,0 ' + w + ',0 ' + (w + 8) + ',9 ' + w + ',18 0,18') + '" fill="#2d5a3a" stroke="#fff" stroke-opacity=".5"/><text x="9" y="13" font-size="11.5" font-weight="700" fill="#fff" font-family="Inter,Arial">' + (left ? '← ' : '') + esc(Lk[2]) + (left ? '' : ' →') + '</text></g></g>']); });
  // Mini-Events
  (cfg.ev || []).forEach(function (e) { var p = K.P(e.x, e.y, e.z || 0); if (e.art) K.O.push([e.x + e.y + 0.2, e.art]); K.L.push('<g class="imev" onclick="mevPop(\'' + e.id + '\')" style="cursor:pointer"><title>' + esc(e.t) + '</title><circle cx="' + p[0].toFixed(1) + '" cy="' + (p[1] - 30).toFixed(1) + '" r="16" fill="' + (e.urg ? '#e0533c' : '#f0b030') + '" stroke="#fff" stroke-width="2"/><text x="' + p[0].toFixed(1) + '" y="' + (p[1] - 25).toFixed(1) + '" text-anchor="middle" font-size="16">' + e.ic + '</text></g>'); });
  K.O.sort(function (a, b) { return a[0] - b[0]; });
  var defs = '<defs><filter id="imblur"><feGaussianBlur stdDeviation="2"/></filter><filter id="imgl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><radialGradient id="imlamp"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient><radialGradient id="imvig" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>';
  var night = dk > 0 ? '<rect width="100%" height="100%" fill="' + (dk < 1 ? '#3a2a40' : '#0a1430') + '" opacity="' + (0.66 * dk).toFixed(2) + '" pointer-events="none"/>' + (lit ? '<g pointer-events="none" opacity="' + Math.min(1, dk * 1.3).toFixed(2) + '">' + K.LI.join('') + '</g>' : '') : '';
  var hd = '<g transform="translate(18,16)" pointer-events="none"><rect width="' + Math.max(240, cfg.hub.length * 9 + 40) + '" height="48" rx="6" fill="#15191d" fill-opacity=".85"/><text x="14" y="21" font-size="14" font-weight="800" fill="#fff" font-family="Inter,Arial" letter-spacing=".5">' + esc(cfg.hub.toUpperCase()) + '</text><text x="14" y="38" font-size="11" fill="#c9c3b5" font-family="Inter,Arial">' + built + ' von ' + n + ' ' + esc(cfg.unit || 'Bereichen') + ' aktiv' + (dk > 0.5 ? ' · 🌙' : dk > 0 ? ' · 🌆' : '') + '</text></g>';
  return '<svg viewBox="0 0 ' + Wpx + ' ' + Hpx + '" class="ymap scene im" style="background:#5f7a44;display:block;width:100%;height:auto;border-radius:14px">' + defs + K.G.join('') + K.O.map(function (x) { return x[1]; }).join('') + '<rect width="100%" height="100%" fill="url(#imvig)" pointer-events="none"/>' + night + K.L.join('') + hd + '</svg>';
}
function imLabel(K, x, y, txt, st, sub, lv, click, hover, bv) { var p = K.P(x, y, 0), s0 = String(sub || ''), w = txt.length * 6.6 + 28 + (s0 ? s0.length * 5.4 + 8 : 0) + (lv ? 30 : 0), dot = { on: '#7fc45a', bld: '#f0a53a', off: '#5ab0ff', lk: '#9aa0a6' }[st] || '#9aa0a6';
  var o = '<g class="imlab"' + (click ? ' onclick="' + click + '"' : '') + (hover ? ' onmouseenter="' + hover + '"' : '') + ' style="cursor:pointer" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')"><title>' + esc(txt + (s0 ? ' – ' + s0 : '')) + '</title><rect x="' + (-w / 2).toFixed(1) + '" width="' + w.toFixed(1) + '" height="20" rx="4" fill="#15191d" fill-opacity=".84"/><circle cx="' + (-w / 2 + 10).toFixed(1) + '" cy="10" r="3.2" fill="' + dot + '"/><text x="' + (-w / 2 + 18).toFixed(1) + '" y="14" font-size="11.5" font-weight="600" fill="#f2f2ee" font-family="Inter,Arial">' + esc(txt) + (s0 ? '<tspan dx="6" font-size="10" font-weight="400" fill="#c9c3b5">' + esc(s0) + '</tspan>' : '') + '</text>';
  if (lv) o += '<rect x="' + (w / 2 - 28).toFixed(1) + '" y="3" width="24" height="14" rx="3" fill="#5fbf3a"/><text x="' + (w / 2 - 16).toFixed(1) + '" y="13.6" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff" font-family="Inter,Arial">Lv' + lv + '</text>';
  if (bv && bv.job) { var pr = bv.job.wait ? 100 : bv.job.pr || 0; o += '<rect x="' + (-w / 2).toFixed(1) + '" y="22" width="' + w.toFixed(1) + '" height="4" rx="2" fill="rgba(0,0,0,.5)"/><rect x="' + (-w / 2).toFixed(1) + '" y="22" width="' + (w * pr / 100).toFixed(1) + '" height="4" rx="2" fill="' + (bv.job.wait ? '#f0c24b' : '#8fc852') + '"/>'; if (bv.job.wait) o += '<circle cx="' + (w / 2 + 4).toFixed(1) + '" cy="2" r="8" fill="#f0c24b" stroke="#fff" stroke-width="1.5"/><text x="' + (w / 2 + 4).toFixed(1) + '" y="6" text-anchor="middle" font-size="11" font-weight="900" fill="#2a2105">!</text>'; }
  return o + '</g>'; }

/* ---------- Mini-Events: Position auf der Karte + kleine Zeichnung */
function imEvents(map) { var Ly = IMLAY[map], ev = (V.mev || []).filter(function (e) { return e.map === map; }), off = {}, out = [];
  ev.forEach(function (e) { var sp = String(e.sp), x = 10, y = 14, z = 0, m;
    if ((m = /^lamp:(\d+)/.exec(sp))) { var L = Ly.lamps[+m[1] % Ly.lamps.length]; off[+m[1] % Ly.lamps.length] = 1; x = L[0]; y = L[1]; z = 2.4; }
    else if ((m = /^b:(\w+)/.exec(sp)) && Ly.b[m[1]]) { var b = Ly.b[m[1]]; x = b[0] + b[2] / 2; y = b[1] + b[3] / 2; z = 2.6; }
    else if (sp === 'deco:sportpark' && Ly.deco) { var d = Ly.deco.sportpark; x = d[0] + d[2] / 2; y = d[1] + d[3] / 2; z = 1; }
    else if (sp === 'pond') { if (map === 'med') { x = 36; y = 29; } else { x = Ly.park[0] + 6.6; y = Ly.park[1] + 3.2; } }
    else if (sp === 'park' && Ly.park) { x = Ly.park[0] + Ly.park[2] * 0.4; y = Ly.park[1] + Ly.park[3] * 0.45; }
    else if ((m = /^road:(\d+)/.exec(sp))) { var r = Ly.roads[0]; x = r[0] + 6 + (+m[1]) * 7.5; y = r[1] - 1.2; }
    out.push({ id: e.id, x: x, y: y, z: z, ic: e.ic, t: e.n, urg: e.urg, k: e.k }); });
  return { ev: out, off: off }; }
function imEvArt(K, e) { var o = '', i, P = function (dx, dy) { return K.P(e.x + dx, e.y + dy, 0); };
  if (e.k === 'tree') { o += K.box(e.x - 1.6, e.y - 0.2, 3.2, 0.4, 0.4, '#6b4a2e', { sh: false }); for (i = 0; i < 4; i++) { var q = P(1.2 + i * 0.25, (i % 2 ? 0.4 : -0.3)); o += '<ellipse cx="' + q[0] + '" cy="' + (q[1] - 6) + '" rx="10" ry="7" fill="' + ['#4f6b36', '#5f7d40'][i % 2] + '"/>'; } }
  else if (e.k === 'litter' || e.k === 'leaves' || e.k === 'snow') { var cols = e.k === 'litter' ? ['#e8e2d2', '#c0504d', '#4f7be8', '#f0c24b'] : e.k === 'leaves' ? ['#c9782e', '#d9a530', '#a8532a'] : ['#ffffff', '#eef4f8']; for (i = 0; i < (e.k === 'snow' ? 26 : 18); i++) { var a = (i * 2.4) % 6.2, rr = 0.6 + (i * 0.37) % 3.4, q2 = P(Math.cos(a) * rr, Math.sin(a) * rr * 0.8); o += e.k === 'snow' ? '<ellipse cx="' + q2[0] + '" cy="' + q2[1] + '" rx="' + (9 + i % 4 * 3) + '" ry="' + (4 + i % 3) + '" fill="#fff" opacity=".8"/>' : '<rect x="' + (q2[0] - 2) + '" y="' + (q2[1] - 1.5) + '" width="' + (e.k === 'litter' ? 4 : 3) + '" height="3" rx="1" fill="' + cols[i % cols.length] + '" transform="rotate(' + (i * 37 % 90) + ' ' + q2[0] + ' ' + q2[1] + ')"/>'; } }
  else if (e.k === 'mole') { for (i = 0; i < 6; i++) { var q3 = P(-2 + (i * 1.3) % 4, -1.5 + (i * 0.9) % 3); o += '<ellipse cx="' + q3[0] + '" cy="' + q3[1] + '" rx="6" ry="3.5" fill="#6b4a2e"/><ellipse cx="' + q3[0] + '" cy="' + (q3[1] - 1.5) + '" rx="4" ry="2.2" fill="#80593a"/>'; } }
  else if (e.k === 'pipe') { o += K.poly(K.ell(e.x + 1, e.y + 2.6, 2.2, 1.2), '#5fa3c4', 'opacity=".75"'); }
  else if (e.k === 'fox') { var f = P(0.5, 0.5); o += '<g transform="translate(' + f[0] + ',' + f[1] + ')"><ellipse cx="0" cy="-4" rx="7" ry="4" fill="#d9772e"/><circle cx="7" cy="-7" r="3.4" fill="#d9772e"/><path d="M-7 -4 q-7 -2 -9 3 q5 0 9 -1z" fill="#d9772e"/><path d="M-15 -1 l-2 1 l3 0z" fill="#fff"/></g>'; }
  else if (e.k === 'ducks') { for (i = 0; i < 4; i++) { var dq = P(-1 + i * 0.6, (i % 2) * 0.5 - 0.3); o += '<ellipse cx="' + dq[0] + '" cy="' + dq[1] + '" rx="' + (i ? 3 : 4.5) + '" ry="' + (i ? 2 : 2.8) + '" fill="' + (i ? '#c9a96b' : '#7a5a3a') + '"/><circle cx="' + (dq[0] + (i ? 2.5 : 3.5)) + '" cy="' + (dq[1] - 2.5) + '" r="' + (i ? 1.4 : 2) + '" fill="' + (i ? '#c9a96b' : '#2d6b3a') + '"/>'; } }
  else if (e.k === 'graffiti') { var g = K.P(e.x, e.y + 1.9, 0.6); o += '<path d="M' + (g[0] - 14) + ' ' + g[1] + ' q6 -10 12 0 t12 0 q-4 -8 6 -6" fill="none" stroke="' + (V.mev.some(function (x) { return x.id === e.id && x.v === 'fan'; }) ? '#5fbf3a' : '#d94848') + '" stroke-width="2.4" stroke-linecap="round"/>'; }
  else if (e.k === 'ball') { var bq = P(1.5, -1.5); o += '<circle cx="' + bq[0] + '" cy="' + (bq[1] - 3) + '" r="3.5" fill="#fff" stroke="#333" stroke-width=".8"/>'; }
  return o; }
function mevPop(id) { var e = (V.mev || []).filter(function (x) { return x.id === id; })[0]; if (!e) { toast('Schon erledigt.'); return; }
  var fx = function (o) { var t = []; if (o.cost) t.push('<b class="neg">−' + eur(o.cost) + '</b>'); if (o.fans) t.push((o.fans > 0 ? '🙂 Fans +' : '😕 Fans ') + o.fans); if (o.follow) t.push('📱 +' + o.follow + ' Follower'); if (o.moral) t.push('💪 Moral +' + o.moral); if (o.fit) t.push('🔋 Fitness ' + o.fit); if (o.talent) t.push('🌟 Chance auf ein Talent'); return t.join(' · ') || 'kostenlos'; };
  var pen = e.pen ? [e.pen.fans ? 'Fans ' + e.pen.fans : '', e.pen.moral ? 'Moral ' + e.pen.moral : '', e.pen.cost ? 'Folgeschaden ' + eur(e.pen.cost) : '', e.pen.tr ? 'Training ' + e.pen.tr + ' Tage schwächer' : ''].filter(Boolean).join(', ') : '';
  pop('<h2>' + e.ic + ' ' + esc(e.n) + '</h2><p class="small">' + esc(e.t) + '</p>' + (e.fun ? '' : '<div class="xs ' + (pen ? 'gelb' : 'muted') + '" style="margin:6px 0 10px">⏳ Bis ' + dFull(e.until) + (pen ? ' – danach: ' + esc(pen) : ' – danach erledigt es sich von selbst') + '</div>') +
    '<div class="vstack" style="gap:8px">' + e.opts.map(function (o, i) { return '<button class="' + (i ? '' : 'pri') + '" style="text-align:left;padding:10px 12px" ' + (o.cost && V.pots && V.pots.cash < o.cost ? 'disabled ' : '') + 'onclick="closePop();act(\'mev\',{id:\'' + id + '\',o:' + i + '})"><b>' + esc(o.l) + '</b><div class="xs" style="opacity:.85;margin-top:2px">' + fx(o) + '</div></button>'; }).join('') + '<button class="ghost" onclick="closePop()">Später</button></div>', { nofocus: true }); }
