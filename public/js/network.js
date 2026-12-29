// Straßennetz: Geometrie, Fahrspuren, Abbiegekurven, Ampeln, Haltebuchten und Routen.
import { NODES, EDGES, STOPS } from './data.js';

export const HW = 4.4, LANE = 2.2, WALK = 3.6, BAY = 3.0, TRIM = 18;
const STEP = 2;
export const nodes = {}, edges = [], stops = {}, connectors = [];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Gleichmäßig abgetasteter Linienzug
export class Poly {
  constructor(pts, step = STEP) {
    let L = 0; const c = [0];
    for (let i = 1; i < pts.length; i++) c.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const n = Math.max(1, Math.round(L / step)); this.len = L; this.n = n; this.ds = L / n;
    this.x = new Float32Array(n + 1); this.z = new Float32Array(n + 1);
    let j = 0;
    for (let i = 0; i <= n; i++) {
      const s = L * i / n; while (j < pts.length - 2 && c[j + 1] < s) j++;
      const t = clamp((s - c[j]) / Math.max(1e-6, c[j + 1] - c[j]), 0, 1);
      this.x[i] = lerp(pts[j][0], pts[j + 1][0], t); this.z[i] = lerp(pts[j][1], pts[j + 1][1], t);
    }
  }
  at(s, o = {}) {
    const f = clamp(s / this.ds, 0, this.n - 1e-4), i = f | 0, t = f - i;
    o.x = lerp(this.x[i], this.x[i + 1], t); o.z = lerp(this.z[i], this.z[i + 1], t);
    // Richtung weich zwischen den Stützstellen
    const a = Math.max(0, i - 1), b = Math.min(this.n, i + 2);
    let tx = lerp(this.x[i + 1] - this.x[a], this.x[b] - this.x[i], t), tz = lerp(this.z[i + 1] - this.z[a], this.z[b] - this.z[i], t);
    const l = Math.hypot(tx, tz) || 1; o.tx = tx / l; o.tz = tz / l; return o;
  }
}
function catmull(p, per = 24) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || [2 * p[i][0] - p[i + 1][0], 2 * p[i][1] - p[i + 1][1]], b = p[i], c = p[i + 1], d = p[i + 2] || [2 * c[0] - b[0], 2 * c[1] - b[1]];
    for (let k = 0; k < per; k++) {
      const t = k / per, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]); return out;
}

// --- Aufbau ---
for (const id in NODES) { const [x, z, sig] = NODES[id]; nodes[id] = { id, x, z, signal: !!sig, arms: [], conns: [] }; }
EDGES.forEach(([a, b, limit, kind, via], i) => {
  const A = nodes[a], B = nodes[b];
  const poly = new Poly(catmull([[A.x, A.z], ...(via || []), [B.x, B.z]]));
  const e = { i, a, b, limit, kind, poly, len: poly.len, bays: [], lanes: [] };
  edges.push(e);
  const s = poly.at(TRIM), t = poly.at(poly.len - TRIM);
  A.arms.push({ e, end: 0, x: s.x - A.x, z: s.z - A.z, tx: s.tx, tz: s.tz });
  B.arms.push({ e, end: 1, x: t.x - B.x, z: t.z - B.z, tx: -t.tx, tz: -t.tz });
});
for (const id in nodes) {
  const n = nodes[id]; n.arms.forEach(a => a.ang = Math.atan2(a.z, a.x)); n.arms.sort((p, q) => p.ang - q.ang);
  // Ampelgruppen: gegenüberliegende Arme gehören zusammen
  let best = [0, 0], bd = 2;
  for (let i = 0; i < n.arms.length; i++) for (let j = i + 1; j < n.arms.length; j++) { const d = Math.cos(n.arms[i].ang - n.arms[j].ang); if (d < bd) { bd = d; best = [i, j]; } }
  n.arms.forEach((a, i) => { a.group = best.includes(i) ? 0 : 1; a.i = i; a.node = n; });
  n.offset = (Math.abs(n.x * 7 + n.z * 3) | 0) % 40;
}
// Fahrspuren: dir 0 = a→b, dir 1 = b→a, Rechtsverkehr
export const lanes = [];
for (const e of edges) for (const dir of [0, 1]) {
  const pts = [], n = Math.max(2, Math.round((e.len - 2 * TRIM) / 2));
  for (let k = 0; k <= n; k++) {
    const u = TRIM + (e.len - 2 * TRIM) * k / n, p = e.poly.at(dir ? e.len - u : u), sg = dir ? -1 : 1;
    pts.push([p.x - p.tz * LANE * sg, p.z + p.tx * LANE * sg]);
  }
  const l = { id: lanes.length, e, dir, poly: new Poly(pts), from: nodes[dir ? e.b : e.a], to: nodes[dir ? e.a : e.b], next: [], limit: e.limit, cars: [] };
  l.len = l.poly.len; lanes.push(l); e.lanes[dir] = l;
}
export const laneOf = (a, b) => lanes.find(l => l.from.id === a && l.to.id === b);
export const armOf = (node, e) => node.arms.find(a => a.e === e);
// Abbiegekurven
for (const id in nodes) {
  const n = nodes[id];
  const ins = lanes.filter(l => l.to === n), outs = lanes.filter(l => l.from === n);
  for (const a of ins) for (const b of outs) {
    if (a.e === b.e) continue;
    const p = a.poly.at(a.len), q = b.poly.at(0), d = Math.hypot(q.x - p.x, q.z - p.z);
    const phi = Math.atan2(p.tx * q.tz - p.tz * q.tx, p.tx * q.tx + p.tz * q.tz); // > 0 = rechts
    const ap = Math.abs(phi), h = ap < .05 ? d / 3 : 4 / 3 * Math.tan(ap / 4) * d / (2 * Math.sin(ap / 2)), pts = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t;
      pts.push([c0 * p.x + c1 * (p.x + p.tx * h) + c2 * (q.x - q.tx * h) + c3 * q.x, c0 * p.z + c1 * (p.z + p.tz * h) + c2 * (q.z - q.tz * h) + c3 * q.z]);
    }
    const c = { id: connectors.length, node: n, from: a, to: b, phi, poly: new Poly(pts, 1.5), occ: 0, conf: [], cars: [], turn: phi > .55 ? 'r' : phi < -.55 ? 'l' : 's' };
    c.len = c.poly.len; c.limit = c.turn === 's' ? Math.min(a.limit, b.limit) : 24;
    connectors.push(c); a.next.push(c); n.conns.push(c);
  }
  for (const c of n.conns) for (const d of n.conns) {
    if (c === d || c.from === d.from) continue;
    let hit = c.to === d.to;
    for (let i = 0; i <= c.poly.n && !hit; i++) for (let j = 0; j <= d.poly.n; j++) if (Math.hypot(c.poly.x[i] - d.poly.x[j], c.poly.z[i] - d.poly.z[j]) < 2.5) { hit = true; break; }
    if (hit) c.conf.push(d);
  }
}
// Haltestellen mit Haltebucht. front = Position der Bus-Vorderkante in Fahrtrichtung
for (const id in STOPS) {
  const [name, a, b, f] = STOPS[id], l = laneOf(a, b); if (!l) throw new Error('Haltestelle ohne Straße: ' + id);
  const front = l.e.len * f + 8;
  const st = { id, name, lane: l, e: l.e, dir: l.dir, front };
  l.e.bays.push(st); stops[id] = st;
  const es = l.dir ? l.e.len - front : front, p = l.e.poly.at(es), sg = l.dir ? -1 : 1;
  Object.assign(st, { es, tx: p.tx * sg, tz: p.tz * sg, cx: p.x, cz: p.z }); st.rx = -st.tz; st.rz = st.tx;
}
// Glatteis: feste Stellen, die nur im Winter gefährlich sind. a, b = Weg auf der Straße in Fahrtrichtung
{ const R = rng(41); for (const l of lanes) { if (l.len < 110 || R() < .4) continue; for (let k = 0; k < 6; k++) { const a = TRIM + 34 + R() * (l.e.len - 2 * TRIM - 90), b = a + 11 + R() * 7; if (l.e.bays.some(s => s.dir === l.dir && b > s.front - 80 && a < s.front + 30)) continue; l.ice = { a, b }; break; } } }
const bayShape = (u, front) => smooth(front - 42, front - 25, u) * (1 - smooth(front + 4, front + 25, u));
export const bayAt = (e, s, dir) => { let v = 0; for (const b of e.bays) if (b.dir === dir) v = Math.max(v, bayShape(dir ? e.len - s : s, b.front)); return v; };
export const kerb = (e, s, dir) => HW + BAY * bayAt(e, s, dir);

// --- Ampeln ---
// Zustand: 0 rot, 1 rot-gelb, 2 grün, 3 gelb
const CYC = 38;
export function signal(node, group, t) {
  if (!node.signal) return 2;
  let c = (t + node.offset) % CYC; if (group) c = (c + CYC / 2) % CYC;
  return c < 1 ? 1 : c < 14 ? 2 : c < 17 ? 3 : 0;
}
export const greenLeft = (node, group, t) => { let c = (t + node.offset) % CYC; if (group) c = (c + CYC / 2) % CYC; return c < 1 ? 1 : c < 14 ? 14 - c : 0; };

// --- Räumliche Suche ---
const CELL = 24, grid = new Map(), key = (x, z) => (Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500;
for (const e of edges) for (let i = 0; i <= e.poly.n; i++) { const k = key(e.poly.x[i], e.poly.z[i]); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(e.i, i); }
export function nearest(x, z, o = {}) {
  let bd = 1e9, be = -1, bi = 0;
  for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
    const c = grid.get(key(x + gx * CELL, z + gz * CELL)); if (!c) continue;
    for (let k = 0; k < c.length; k += 2) { const p = edges[c[k]].poly, dx = p.x[c[k + 1]] - x, dz = p.z[c[k + 1]] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; be = c[k]; bi = c[k + 1]; } }
  }
  if (be < 0) return null;
  const e = edges[be], q = e.poly.at(bi * e.poly.ds), along = (x - q.x) * q.tx + (z - q.z) * q.tz;
  o.e = e; o.s = clamp(bi * e.poly.ds + along, 0, e.len);
  const p = e.poly.at(o.s, o); o.lat = -(x - p.x) * p.tz + (z - p.z) * p.tx; // > 0: rechts der Mitte (Richtung a→b)
  o.dist = Math.abs(o.lat); o.node = o.s < TRIM ? nodes[e.a] : o.s > e.len - TRIM ? nodes[e.b] : null;
  return o;
}
// Umriss der Kreuzungsflächen (Fahrbahn), Winkel sortiert
export const armPoint = (n, a, off) => { const s = a.end ? a.e.len - TRIM : TRIM, p = a.e.poly.at(s), sg = a.end ? -1 : 1; return [p.x - p.tz * sg * off, p.z + p.tx * sg * off]; };
export function cornerCurve(n, i, off, seg = 7, offB = off) {
  // Bogen von Arm i (rechte Seite, von der Kreuzung aus gesehen) zu Arm i+1 (linke Seite)
  const a = n.arms[i], b = n.arms[(i + 1) % n.arms.length], p = armPoint(n, a, off), q = armPoint(n, b, -offB);
  const den = a.tx * b.tz - a.tz * b.tx; let c;
  if (Math.abs(den) < .25) c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  else { const t = ((q[0] - p[0]) * b.tz - (q[1] - p[1]) * b.tx) / den; c = [p[0] + a.tx * t, p[1] + a.tz * t]; }
  const out = [];
  for (let k = 0; k <= seg; k++) { const t = k / seg, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]); }
  return out;
}
for (const id in nodes) { const n = nodes[id]; n.outline = []; n.arms.forEach((_, i) => n.outline.push(...cornerCurve(n, i, HW))); }
const inside = (pg, x, z) => { let r = false; for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) if ((pg[i][1] > z) !== (pg[j][1] > z) && x < (pg[j][0] - pg[i][0]) * (z - pg[i][1]) / (pg[j][1] - pg[i][1]) + pg[i][0]) r = !r; return r; };
// Ist der Punkt auf der Fahrbahn? Gibt die Überschreitung in Metern zurück (0 = Fahrbahn)
const _n = {};
export function offRoad(x, z) {
  const r = nearest(x, z, _n); if (!r) return 99;
  if (r.node) { for (const a of r.node.arms) { /* Rand der Arme zählt mit */ } if (inside(r.node.outline, x, z)) return 0; }
  return Math.max(0, r.dist - kerb(r.e, r.s, r.lat > 0 ? 0 : 1));
}

// --- Routen ---
// Kürzester Weg von Spur a zu Spur b ohne Wenden (Dijkstra über Spuren)
export function laneRoute(a, b) {
  if (a === b) return [a];
  const dist = new Map([[a, 0]]), prev = new Map(), open = new Set([a]);
  while (open.size) {
    let u, bd = 1e9; for (const l of open) if (dist.get(l) < bd) { bd = dist.get(l); u = l; }
    open.delete(u); if (u === b) break;
    for (const c of u.next) { if (c.to.e.closed) continue; const d = bd + c.len + c.to.len; if (d < (dist.get(c.to) ?? 1e9)) { dist.set(c.to, d); prev.set(c.to, u); open.add(c.to); } }
  }
  const out = [b]; let k = b; while (k !== a) { k = prev.get(k); if (!k) return null; out.unshift(k); } return out;
}
export const conn = (a, b) => a.next.find(c => c.to === b);
// Fahrweg als Linienzug: schwenkt an den eigenen Haltestellen in die Bucht.
// wide = so viele Meter holt ein langer Bus vor Rechtskurven aus, damit das Heck nicht über den Bordstein läuft
export function buildPath(startLane, stopList, wide = 0) {
  let ls = [startLane], cur = startLane;
  for (const s of stopList) { const r = laneRoute(cur, s.lane); if (!r) return null; ls.push(...r.slice(1)); cur = s.lane; }
  const pts = [], turns = [], marks = [], signals = []; let L = 0; const seen = new Set();
  const push = (x, z) => { if (pts.length) { const q = pts[pts.length - 1], d = Math.hypot(x - q[0], z - q[1]); if (d < .05) return; L += d; } pts.push([x, z]); };
  let si = 0;
  ls.forEach((l, k) => {
    const here = []; while (si < stopList.length && stopList[si].lane === l && !here.includes(stopList[si])) here.push(stopList[si++]);
    const n = Math.round(l.len / 2);
    for (let i = 0; i <= n; i++) {
      const u = TRIM + (l.e.len - 2 * TRIM) * i / n, p = l.e.poly.at(l.dir ? l.e.len - u : u), sg = l.dir ? -1 : 1;
      let off = LANE; for (const s of here) off = Math.max(off, LANE + (BAY + .6) * smooth(s.front - 40, s.front - 21, u) * (1 - smooth(s.front + 1, s.front + 19, u)));
      if (l.narrow) off -= .42 * smooth(l.narrow.a - 16, l.narrow.a, u) * (1 - smooth(l.narrow.b, l.narrow.b + 16, u));
      push(p.x - p.tz * off * sg, p.z + p.tx * off * sg);
      for (const s of here) if (!seen.has(s) && u >= s.front) { seen.add(s); marks.push({ stop: s, i: pts.length - 1, o: s.front - u }); }
    }
    if (k < ls.length - 1) {
      const c = conn(l, ls[k + 1]), i0 = pts.length - 1; signals.push({ i: i0, node: c.node, arm: armOf(c.node, l.e), c });
      for (let i = 0; i <= c.poly.n; i++) push(c.poly.x[i], c.poly.z[i]);
      if (c.turn !== 's') turns.push({ i: i0, j: pts.length - 1, dir: c.turn, opp: lanes.find(l => l.e === c.to.e && l !== c.to) });
    }
  });
  let cum = [0]; const measure = () => { for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }; measure();
  if (wide > 0) { const mv = new Float32Array(pts.length); for (const t of turns) if (t.dir === 'r') { const a = cum[t.i], b = cum[t.j], m = b - a; for (let i = 0; i < pts.length; i++) if (cum[i] > a - 15 && cum[i] < b + 13) mv[i] = Math.max(mv[i], wide * smooth(a - 15, a + m * .3, cum[i]) * (1 - smooth(a + m * .45, b + 3, cum[i]))); }
    const o = pts.map((p, i) => { if (!mv[i]) return p; const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], tx = r[0] - q[0], tz = r[1] - q[1], l = Math.hypot(tx, tz) || 1; return [p[0] + tz / l * mv[i], p[1] - tx / l * mv[i]]; }); o.forEach((p, i) => pts[i] = p); measure(); }
  for (const t of turns) { t.s = cum[t.i]; t.end = cum[t.j]; } for (const m of marks) m.s = cum[m.i] + m.o; for (const s of signals) s.s = cum[s.i];
  const poly = new Poly(pts, 1);
  return { lanes: ls, poly, len: poly.len, turns, marks, signals };
}
// Nächster Punkt auf dem Fahrweg, Suche in einem Fenster um die letzte Position
export function project(path, x, z, hint = -1, back = 40, ahead = 80) {
  const p = path.poly, a = hint < 0 ? 0 : Math.max(0, Math.floor((hint - back) / p.ds)), b = hint < 0 ? p.n : Math.min(p.n, Math.ceil((hint + ahead) / p.ds));
  let bd = 1e9, bi = a; for (let i = a; i <= b; i++) { const d = (p.x[i] - x) ** 2 + (p.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  const q = p.at(bi * p.ds); return { s: clamp(bi * p.ds + (x - q.x) * q.tx + (z - q.z) * q.tz, 0, p.len), d: Math.sqrt(bd) };
}
export const districtAt = (x, z) => x > 285 ? 'Landstraße' : z < -245 ? 'Wohngebiet' : z > 262 ? 'Hafen' : x < -235 ? 'Altstadt' : 'Zentrum';
