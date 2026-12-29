// Baut die Stadt Kranichhafen: Straßen, Gebäude, Grün, Hafen, Ampeln und Schilder.
import * as THREE from '../vendor/three.module.min.js';
import { nodes, edges, lanes, stops, kerb, bayAt, nearest, cornerCurve, armPoint, signal, rng, clamp, smooth, districtAt, HW, BAY, WALK, TRIM, LANE } from './network.js';
import { T, worldMaterial, makeTextureArray, env } from './textures.js';
import { Geo, mat4, rgb, shade } from './builder.js';

const CH = 170, COAST = 398;
const ALT_COL = ['#f0d9a8', '#e8b48e', '#d98f7a', '#c9d6c0', '#a9c4cf', '#f3ead6', '#e6c7c0', '#d8b45f', '#b5c7a0'];
const ROOF = ['#b5502f', '#a3452c', '#c2603a', '#8f4230', '#7d4a3c'];
const CONT = ['#c8412f', '#2468a8', '#2f8a5b', '#e0a52c', '#d9d9d4', '#7a4a8c', '#d86f2a'];

export class World {
  constructor(scene, q) { this.scene = scene; this.q = q; this.group = new THREE.Group(); scene.add(this.group); this.chunks = new Map(); this.placed = []; this.pgrid = new Map(); this.cgrid = new Map(); this.bulbs = []; this.pools = []; this.R = rng(7); }
  chunk(x, z) { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = this.chunks.get(k); if (!c) this.chunks.set(k, c = { big: new Geo(), small: new Geo(), deco: new Geo(), x: (Math.floor(x / CH) + .5) * CH, z: (Math.floor(z / CH) + .5) * CH }); return c; }
  // --- Kollisionskörper ---
  addBox(x, z, w, d, r) { const o = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(r), s: Math.sin(r) }; const R = Math.hypot(w, d) / 2; for (let gx = Math.floor((x - R) / 20); gx <= Math.floor((x + R) / 20); gx++) for (let gz = Math.floor((z - R) / 20); gz <= Math.floor((z + R) / 20); gz++) { const k = gx * 10007 + gz; (this.cgrid.get(k) || this.cgrid.set(k, []).get(k)).push(o); } return o; }
  addPole(x, z, r = .15) { this.addBox(x, z, r * 2, r * 2, 0).pole = 1; }
  near(x, z) { return this.cgrid.get(Math.floor(x / 20) * 10007 + Math.floor(z / 20)); }
  free(x, z, w, d, r, gap, pad = .4) {
    const c = Math.cos(r), s = Math.sin(r), hw = w / 2, hd = d / 2;
    for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 0], [-.5, 1], [.5, 1]]) { const px = x + a * hw * c + b * hd * s, pz = z - a * hw * s + b * hd * c; if (pz > COAST - 2) return false; const n = nearest(px, pz); if (n && n.dist < gap) return false; }
    const me = { x, z, hw: hw + pad, hd: hd + pad, c, s }, R = Math.hypot(hw, hd);
    for (const o of this.placed) { if (Math.abs(o.x - x) > 60 || Math.abs(o.z - z) > 60) continue; if (Math.hypot(o.x - x, o.z - z) > R + Math.hypot(o.hw, o.hd) + 1) continue; if (sat(me, o)) return false; }
    return true;
  }
  reserve(x, z, w, d, r = 0, solid = true, low = false) { const o = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(r), s: Math.sin(r) }; this.placed.push(o); if (solid) this.addBox(x, z, w, d, r).low = low; return o; }

  async build(progress) {
    const tick = async (p, t) => { progress(p, t); await new Promise(r => setTimeout(r)); };
    await tick(.05, 'Farben werden gemischt'); this.tex = makeTextureArray(this.q.tex, this.q.aniso); this.mat = worldMaterial(this.tex);
    this.decoMat = worldMaterial(this.tex, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    await tick(.2, 'Straßen werden asphaltiert'); this.roads(); this.ground();
    await tick(.35, 'Haltestellen werden aufgestellt'); this.atlas(); this.landmarks(); this.stopsAndSigns();
    await tick(.5, 'Häuser werden gebaut'); this.buildings();
    await tick(.7, 'Bäume werden gepflanzt'); this.props(); this.signals();
    await tick(.85, 'Lichter gehen an'); this.finish(); this.water();
    return this;
  }
  roads() {
    for (const e of edges) {
      const d = districtAt(e.poly.at(e.len / 2).x, e.poly.at(e.len / 2).z); e.dist = d; e.wo = e.kind === 'l' ? 0 : d === 'Zentrum' || d === 'Altstadt' ? 11.4 : HW + WALK;
      const lay = e.kind === 'k' ? T.COBROAD : e.kind === 'l' ? T.LAND : T.ROAD, blay = e.kind === 'k' ? T.COB : T.ASPH, n = Math.ceil((e.len - 2 * TRIM) / 3);
      const pt = (p, off, y = 0) => [p.x - p.tz * off, y, p.z + p.tx * off]; let q = null;
      for (let i = 0; i <= n; i++) {
        const s = TRIM + (e.len - 2 * TRIM) * i / n, p = e.poly.at(s), c = { p, s, k: [kerb(e, s, 0), kerb(e, s, 1)] };
        c.o = [0, 1].map(k => e.kind === 'l' ? (c.k[k] > HW + .05 ? c.k[k] + 2.6 : 0) : Math.max(e.wo, c.k[k] + 2.8));
        if (q) {
          const G = this.chunk(p.x, p.z).big, a = q.p, b = p, v0 = q.s / 8, v1 = s / 8;
          G.quad(pt(a, -HW), pt(a, HW), pt(b, HW), pt(b, -HW), lay, '#ffffff', [0, v0, 1, v0, 1, v1, 0, v1]);
          for (const k of [0, 1]) {
            const sg = k ? -1 : 1, fw = (A, oa, B, ob, y, la, col, ys = y) => { // Streifen zwischen Abstand oa (innen) und ob (außen)
              const i0 = pt(a, sg * A, y), o0 = pt(a, sg * oa, ys), i1 = pt(b, sg * B, y), o1 = pt(b, sg * ob, ys), uv = (P) => [P[0] / 5, P[2] / 5];
              if (k) G.quad(o0, i0, i1, o1, la, col, [...uv(o0), ...uv(i0), ...uv(i1), ...uv(o1)]); else G.quad(i0, o0, o1, i1, la, col, [...uv(i0), ...uv(o0), ...uv(o1), ...uv(i1)]);
            };
            if (q.k[k] > HW + .02 || c.k[k] > HW + .02) fw(HW, q.k[k], HW, c.k[k], 0, blay, '#d8d6d2');
            if (q.o[k] || c.o[k]) {
              const oa = q.o[k] || q.k[k] + .3, ob = c.o[k] || c.k[k] + .3, i0 = pt(a, sg * q.k[k]), i1 = pt(b, sg * c.k[k]), t0 = pt(a, sg * q.k[k], .14), t1 = pt(b, sg * c.k[k], .14);
              if (k) G.quad(i0, i1, t1, t0, 0, '#c9c6bf'); else G.quad(i1, i0, t0, t1, 0, '#c9c6bf');
              fw(q.k[k], q.k[k] + .22, c.k[k], c.k[k] + .22, .14, 0, '#c4c1ba'); fw(q.k[k] + .22, oa, c.k[k] + .22, ob, .14, T.WALK, e.dist === 'Altstadt' ? '#f2e2cc' : '#f4f2ee');
              const e0 = pt(a, sg * oa, .14), e1 = pt(b, sg * ob, .14), g0 = pt(a, sg * oa, -.1), g1 = pt(b, sg * ob, -.1); if (k) G.quad(e0, e1, g1, g0, 0, '#a5a199'); else G.quad(e1, e0, g0, g1, 0, '#a5a199');
            } else fw(HW, HW + 1.4, HW, HW + 1.4, 0, T.GRASS, '#c9b88f', -.08);
          }
        }
        q = c;
      }
    }
    for (const id in nodes) {
      const n = nodes[id], C = this.chunk(n.x, n.z), G = C.big, kk = n.arms.filter(a => a.e.kind === 'k').length * 2 > n.arms.length, lay = kk ? T.COB : T.ASPH, o = n.outline;
      for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; G.tri([n.x, 0, n.z], [b[0], 0, b[1]], [a[0], 0, a[1]], lay, '#ffffff', [n.x / 6, n.z / 6, b[0] / 6, b[1] / 6, a[0] / 6, a[1] / 6]); }
      n.arms.forEach((a, i) => {
        const b = n.arms[(i + 1) % n.arms.length]; if (n.arms.length < 2) return;
        const la = a.e.kind === 'l', lb = b.e.kind === 'l', wa = la ? HW + 1.4 : a.e.wo, wb = lb ? HW + 1.4 : b.e.wo, inn = cornerCurve(n, i, HW), mid = cornerCurve(n, i, HW + .22), out = cornerCurve(n, i, wa, 7, wb);
        for (let k = 0; k < 7; k++) {
          const A = inn[k], B = inn[k + 1], U = out[k], V = out[k + 1], m0 = mid[k], m1 = mid[k + 1];
          if (la && lb) { G.quad([B[0], 0, B[1]], [V[0], -.08, V[1]], [U[0], -.08, U[1]], [A[0], 0, A[1]], T.GRASS, '#c9b88f', [0, 0, 1, 0, 1, 1, 0, 1]); continue; }
          G.quad([A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], .14, B[1]], [A[0], .14, A[1]], 0, '#c9c6bf'); G.quad([B[0], 0, B[1]], [A[0], 0, A[1]], [A[0], .14, A[1]], [B[0], .14, B[1]], 0, '#c9c6bf');
          G.quad([m1[0], .14, m1[1]], [m0[0], .14, m0[1]], [A[0], .14, A[1]], [B[0], .14, B[1]], 0, '#c4c1ba'); G.quad([B[0], .139, B[1]], [A[0], .139, A[1]], [m0[0], .139, m0[1]], [m1[0], .139, m1[1]], 0, '#c4c1ba');
          const uv = [V[0] / 5, V[1] / 5, U[0] / 5, U[1] / 5, m0[0] / 5, m0[1] / 5, m1[0] / 5, m1[1] / 5], col = a.e.dist === 'Altstadt' ? '#f2e2cc' : '#f4f2ee';
          this.up(G, [V, U, m0, m1], .14, T.WALK, col, uv);
        }
      });
      // Markierungen: Haltelinie und Überweg
      const D = C.deco; if (n.arms.length > 2) for (const a of n.arms) {
        if (a.e.kind === 'l') continue; const sg = a.end ? -1 : 1, at = (u, off) => { const s = a.end ? a.e.len - u : u, p = a.e.poly.at(s); return [p.x - p.tz * off * sg, p.z + p.tx * off * sg]; };
        const strip = (u0, u1, o0, o1, col) => this.up(D, [at(u0, o0), at(u0, o1), at(u1, o1), at(u1, o0)], .014, 0, col, [0, 0, 1, 0, 1, 1, 0, 1]);
        strip(TRIM + 5.2, TRIM + 5.7, -HW + .2, -.1, '#f2f2ee'); // Haltelinie auf der Zufahrt (von der Kreuzung aus links)
        a.cross = true;
        if (n.signal) for (const u of [TRIM + .9, TRIM + 3.9]) for (let o = -HW + .2; o < HW - .3; o += .95) strip(u, u + .14, o, o + .5, '#f2f2ee');
        else for (let o = -HW + .3; o < HW - .4; o += 1) strip(TRIM + 1, TRIM + 4, o, o + .5, '#f2f2ee');
      }
    }
  }
  // Waagerechte Fläche, unabhängig von der Punktreihenfolge nach oben gerichtet
  up(G, P, y, lay, col, uv) {
    const [a, b, c, d] = P, area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (area < 0) G.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], lay, col, uv);
    else G.quad([a[0], y, a[1]], [d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]], lay, col, [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]);
  }
  ground() {
    const S = 34, R = rng(3), field = new Map();
    for (let x = -850; x < 1300; x += S) for (let z = COAST - S; z > -900; z -= S) {
      const cx = x + S / 2, cz = z + S / 2, out = cx < -540 || cz < -590, d = districtAt(cx, cz), G = this.chunk(cx, cz).big, n = nearest(cx, cz);
      let lay = T.GRASS, col = '#8fae62', sc = 6;
      if (!out && (d === 'Zentrum' || d === 'Altstadt') && !(cx > -150 && cx < -10 && cz < -165)) { lay = T.PAVE; col = d === 'Altstadt' ? '#e9d8bd' : '#dcdcd8'; sc = 8; }
      else if (!out && d === 'Hafen') { lay = T.PAVE; col = '#c9c8c2'; sc = 10; }
      else if (d === 'Landstraße' || out) {
        const k = Math.floor(cx / 102) + ',' + Math.floor(cz / 102); let f = field.get(k); if (f === undefined) field.set(k, f = R()); const wood = woods(cx, cz);
        if (wood) col = '#5f8246'; else if (f < .3) { lay = T.CROP; col = '#e8c96a'; sc = 12; } else if (f < .5) { lay = T.CROP; col = '#9db85c'; sc = 12; } else if (f < .62) { lay = T.CROP; col = '#a07c56'; sc = 12; } else col = f < .8 ? '#94b465' : '#a4bd6e';
        if (n && n.dist < 34) { lay = T.GRASS; col = '#94b160'; sc = 6; }
      }
      G.quad([x, -.09, z + S], [x + S, -.09, z + S], [x + S, -.09, z], [x, -.09, z], lay, col, [x / sc, (z + S) / sc, (x + S) / sc, (z + S) / sc, (x + S) / sc, z / sc, x / sc, z / sc]);
      if (z + S >= COAST - 1) { G.quad([x, -4, COAST], [x + S, -4, COAST], [x + S, -.09, COAST], [x, -.09, COAST], T.PAVE, '#a09c94', [0, 0, 4, 0, 4, .6, 0, .6]); this.chunk(cx, cz).small.box(cx, -.09, COAST - .3, S, .35, .6, 0, '#d8d4ca'); }
    }
  }
  atlas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1152; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    this.cell = {}; Object.values(stops).forEach((s, i) => {
      const x = i % 4 * 256, y = (i / 4 | 0) * 64; g.fillStyle = '#0f3d3a'; g.fillRect(x, y, 256, 64); g.fillStyle = '#ffd23f'; g.fillRect(x, y + 56, 256, 8); g.fillStyle = '#fff'; let f = 40; do g.font = `600 ${f--}px "Barlow Condensed",sans-serif`; while (g.measureText(s.name).width > 236); g.fillText(s.name, x + 128, y + 30);
      this.cell[s.id] = [x / 1024, y / 1152, (x + 256) / 1024, (y + 64) / 1152];
    });
    const wide = (k, i, txt, bg) => { const x = i % 4 * 256, y = (i / 4 | 0) * 64; g.fillStyle = bg; g.fillRect(x, y, 256, 64); g.fillStyle = '#fff'; g.font = '800 40px "Barlow Condensed",sans-serif'; g.fillText(txt, x + 128, y + 34); this.cell[k] = [x / 1024, y / 1152, (x + 256) / 1024, (y + 64) / 1152]; }; wide('S_schule', 36, 'KRANICHSCHULE', '#1d3557'); wide('S_arena', 37, 'KRANICH-ARENA', '#b3242e');
    const icon = (k, i, w, fn) => { const x = i % 8 * 128, y = 640 + (i / 8 | 0) * 128; g.save(); g.translate(x, y); fn(); g.restore(); this.cell[k] = [x / 1024, y / 1152, (x + 128 * w) / 1024, (y + 128) / 1152]; };
    const circ = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); };
    [30, 50, 60, 80].forEach((v, i) => icon('v' + v, i, 1, () => { circ(62, '#d3202c'); circ(48, '#fff'); g.fillStyle = '#111'; g.font = '800 68px "Barlow Condensed",sans-serif'; g.fillText(v, 64, 68); }));
    icon('prio', 4, 1, () => { g.translate(64, 64); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-44, -44, 88, 88); g.fillStyle = '#ffc629'; g.fillRect(-32, -32, 64, 64); });
    icon('H', 5, 1, () => { circ(62, '#13733f'); circ(54, '#ffd23f'); g.lineWidth = 7; g.strokeStyle = '#13733f'; g.beginPath(); g.arc(64, 64, 44, 0, 7); g.stroke(); g.fillStyle = '#13733f'; g.font = '800 70px "Barlow Condensed",sans-serif'; g.fillText('H', 64, 68); });
    icon('zebra', 6, 1, () => { g.fillStyle = '#1557a5'; g.fillRect(4, 4, 120, 120); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.lineTo(116, 112); g.lineTo(12, 112); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(66, 42, 7, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(64, 50); g.lineTo(62, 74); g.lineTo(46, 100); g.moveTo(62, 74); g.lineTo(80, 100); g.moveTo(48, 66); g.lineTo(82, 64); g.stroke(); });
    icon('bus', 8, 3, () => { g.fillStyle = '#ffd23f'; g.font = '800 140px "Barlow Condensed",sans-serif'; g.fillText('B U S', 192, 72); });
    icon('zick', 11, 1, () => { g.strokeStyle = '#ffd23f'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 116); g.lineTo(64, 12); g.lineTo(128, 116); g.stroke(); });
    icon('uhr', 12, 1, () => { circ(62, '#333'); circ(56, '#fff'); g.lineWidth = 8; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 22); g.moveTo(64, 64); g.lineTo(92, 80); g.stroke(); for (let i = 0; i < 12; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 6); g.fillStyle = '#111'; g.fillRect(-2, -54, 4, 10); g.restore(); } });
    icon('name', 13, 3, () => { g.fillStyle = '#1d3557'; g.fillRect(0, 20, 384, 88); g.fillStyle = '#fff'; g.font = '800 74px "Barlow Condensed",sans-serif'; g.fillText('BAHNHOF', 192, 68); });
    // Baustelle, Umleitung und Glatteis
    const tri = f => { g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#d3202c'; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 18); g.lineTo(114, 108); g.lineTo(14, 108); g.closePath(); g.stroke(); g.fill(); g.fillStyle = g.strokeStyle = '#111'; f(); };
    ['l', 'r', 's'].forEach((d, i) => icon('uml' + d, [16, 19, 24][i], 3, () => { g.fillStyle = '#111'; g.fillRect(2, 14, 380, 100); g.fillStyle = '#ffc629'; g.fillRect(8, 20, 368, 88); g.fillStyle = '#111'; g.font = '800 62px "Barlow Condensed",sans-serif'; g.fillText('Umleitung', d === 'l' ? 236 : 146, 68); g.save(); g.translate(d === 'l' ? 54 : 330, 64); g.rotate(d === 'l' ? Math.PI : d === 's' ? -Math.PI / 2 : 0); g.beginPath(); g.moveTo(36, 0); g.lineTo(0, -32); g.lineTo(0, -12); g.lineTo(-36, -12); g.lineTo(-36, 12); g.lineTo(0, 12); g.lineTo(0, 32); g.fill(); g.restore(); }));
    icon('bau', 22, 1, () => tri(() => { g.beginPath(); g.arc(60, 48, 7, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(58, 58); g.lineTo(50, 78); g.lineTo(42, 100); g.moveTo(50, 78); g.lineTo(62, 100); g.moveTo(57, 62); g.lineTo(72, 78); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(48, 62); g.lineTo(84, 92); g.stroke(); g.beginPath(); g.moveTo(74, 102); g.lineTo(88, 84); g.lineTo(102, 102); g.fill(); }));
    icon('sperr', 23, 1, () => { circ(62, '#d3202c'); circ(46, '#fff'); });
    icon('eis', 27, 1, () => tri(() => { g.lineWidth = 6; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.save(); g.translate(64, 78); g.rotate(k * Math.PI / 3); g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 24); g.moveTo(-7, -20); g.lineTo(0, -13); g.lineTo(7, -20); g.moveTo(-7, 20); g.lineTo(0, 13); g.lineTo(7, 20); g.stroke(); g.restore(); } }));
    const t = this.atlasTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.q.aniso; this.sg = { p: [], n: [], u: [], i: [] };
  }
  sign(cell, x, y, z, w, h, r, flat) { // Schild; Vorderseite zeigt nach (sin r, cos r); flat = liegt auf der Straße
    const g = this.sg, [u0, v0, u1, v1] = this.cell[cell], b = g.p.length / 3, c = Math.cos(r), s = Math.sin(r);
    for (const [a, d, u, v] of [[-1, -1, u0, v1], [1, -1, u1, v1], [1, 1, u1, v0], [-1, 1, u0, v0]]) { const X = a * w / 2, D = d * h / 2; if (flat) { g.p.push(x + X * c - D * s, y, z - X * s - D * c); g.n.push(0, 1, 0); } else { g.p.push(x + X * c, y + D, z - X * s); g.n.push(s, 0, c); } g.u.push(u, 1 - v); }
    g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  stopsAndSigns() {
    for (const st of Object.values(stops)) {
      const at = (u, off) => { const s = st.dir ? st.e.len - u : u, p = st.e.poly.at(s), sg = st.dir ? -1 : 1; return { x: p.x - p.tz * off * sg, z: p.z + p.tx * off * sg, tx: p.tx * sg, tz: p.tz * sg }; };
      st.at = at; const f = st.front, K = HW + BAY, p = at(f - .1, K + .75), rot = Math.atan2(-p.tx, -p.tz), G = this.chunk(p.x, p.z).small, D = this.chunk(p.x, p.z).deco;
      G.box(p.x, .14, p.z, .09, 3.1, .09, 0, '#5a6266'); this.addPole(p.x, p.z, .08); this.sign('H', p.x + Math.sin(rot) * .06, 3.05, p.z + Math.cos(rot) * .06, .72, .72, rot); this.sign('H', p.x - Math.sin(rot) * .06, 3.05, p.z - Math.cos(rot) * .06, .72, .72, rot + Math.PI);
      this.sign(st.id, p.x + Math.sin(rot) * .06, 2.45, p.z + Math.cos(rot) * .06, 1.25, .32, rot);
      const h = at(f - 8.5, K + 2.15), ry = Math.atan2(-st.rx * 1, -st.rz * 1), r2 = Math.atan2(-(-h.tz), -(h.tx)); // Wartehaus blickt zur Straße
      const L = (a, b) => [h.x + a * Math.cos(r2) + b * Math.sin(r2), h.z - a * Math.sin(r2) + b * Math.cos(r2)];
      let q = L(0, -.62); G.box(q[0], .5, q[1], 5, 1.75, .05, r2, '#b9d6dc'); for (const a of [-2.45, 0, 2.45]) { q = L(a, -.62); G.box(q[0], .14, q[1], .09, 2.4, .09, r2, '#2f4a4c'); } for (const a of [-2.45, 2.45]) { q = L(a, .55); G.box(q[0], .14, q[1], .09, 2.4, .09, r2, '#2f4a4c'); }
      G.box(h.x, 2.52, h.z, 5.3, .13, 1.7, r2, '#13665f'); q = L(-.4, -.25); G.box(q[0], .52, q[1], 3, .09, .45, r2, '#b98a55'); G.box(q[0], .14, q[1], 2.4, .4, .1, r2, '#3a4648'); q = L(0, .78); G.box(q[0], 2.44, q[1], 4.6, .07, .06, r2, '#fff2d0', { lay: T.GLOW }); this.pools.push([h.x, h.z, 6, 1]);
      this.sign(st.id, L(0, .9)[0], 2.86, L(0, .9)[1], 2.4, .55, r2); G.box(L(0, .84)[0], 2.62, L(0, .84)[1], 2.5, .5, .06, r2, '#0f3d3a'); this.reserve(h.x, h.z, 5.4, 1.8, r2, true, true); q = L(3.2, -.3); G.box(q[0], .14, q[1], .45, .9, .45, r2, '#e07a2c');
      // Gelbe Haltemarkierung
      const a = at(f, HW + .25), b = at(f, K - .1), c = at(f - .28, K - .1), d = at(f - .28, HW + .25), yel = '#ffd23f', P = o => [o.x, o.z];
      this.up(D, [a, b, c, d].map(P), .016, 0, yel, [0, 0, 1, 0, 1, 1, 0, 1]); for (let u = f - 23; u < f - 1; u += 2.2) this.up(D, [at(u, HW + .1), at(u, HW + .28), at(u + 1.2, HW + .28), at(u + 1.2, HW + .1)].map(P), .016, 0, yel, [0, 0, 1, 0, 1, 1, 0, 1]);
      const w = at(f - 15, HW + BAY / 2); this.sign('bus', w.x, .02, w.z, 5.2, 1.9, Math.atan2(w.tx, w.tz) + Math.PI / 2, true);
    }
    for (const l of lanes) { // Tempolimit- und Vorfahrtsschilder
      const prev = l.from.arms.filter(a => a.e !== l.e).some(a => a.e.limit !== l.limit), at = u => { const s = l.dir ? l.e.len - u : u, p = l.e.poly.at(s), sg = l.dir ? -1 : 1, k = kerb(l.e, s, l.dir) + .7; return { x: p.x - p.tz * sg * k, z: p.z + p.tx * sg * k, r: Math.atan2(-p.tx * sg, -p.tz * sg) }; };
      const pole = (p, h) => { this.chunk(p.x, p.z).small.box(p.x - Math.sin(p.r) * .05, 0, p.z - Math.cos(p.r) * .05, .07, h, .07, p.r, '#8b9194'); this.addPole(p.x, p.z, .06); };
      if (prev) { const p = at(TRIM + 7); pole(p, 2.75); this.sign('v' + l.limit, p.x, 2.5, p.z, .75, .75, p.r); }
      if (!l.to.signal && l.to.arms.length > 2) { const p = at(l.e.len - TRIM - 8); pole(p, 2.75); this.sign(l.e.kind === 'l' ? 'prio' : 'zebra', p.x, 2.5, p.z, .75, .75, p.r); }
    }
  }
  building(x, z, w, d, h, r, o) { // o: lay, bay, fl, col, roof, shop, base
    const G = this.chunk(x, z).big, sh = o.shop ? 4 : 0, nu = Math.max(1, Math.round(w / o.bay)) / 4, nd = Math.max(1, Math.round(d / o.bay)) / 4, nf = Math.max(1, Math.round((h - sh) / o.fl)) / 4, seed = Math.floor(this.R() * 1e4) / 10;
    if (sh) G.box(x, -.1, z, w + .1, sh + .1, d + .1, r, o.shopCol || '#ffffff', { lay: T.SHOP, nu: Math.max(.5, Math.round(w / 6) / 4 * 1), nd: Math.max(.5, Math.round(d / 6) / 4), seed });
    G.box(x, sh - (sh ? 0 : .1), z, w, h - sh, d, r, o.col, { lay: o.lay, nu, nd, nv: nf, top: T.FLAT, tcol: '#e4e2dd', seed });
    if (o.roof === 'gable') G.gable(x, h, z, w, d, o.rh, r, o.rcol, o.col); else if (o.roof === 'hip') G.hip(x, h, z, w, d, o.rh, r, o.rcol);
    else if (o.roof === 'flat') { const c = Math.cos(r), s = Math.sin(r); for (const [a, b, ww, dd] of [[0, d / 2 - .15, w, .3], [0, -d / 2 + .15, w, .3], [w / 2 - .15, 0, .3, d], [-w / 2 + .15, 0, .3, d]]) G.box(x + a * c + b * s, h, z - a * s + b * c, ww, .7, dd, r, shade(o.col, .85)); if (h > 14) { G.box(x + w * .18 * c, h, z - w * .18 * s, w * .3, 2.4, d * .3, r, '#b9bcbe'); G.box(x - w * .2 * c, h, z + w * .2 * s, w * .16, 1.4, d * .2, r, '#8f9599'); } }
  }
  buildings() {
    const R = this.R, pick = a => a[R() * a.length | 0], rowMaker = { Altstadt: 1, Zentrum: 1, Wohngebiet: 1, Hafen: 1, 'Landstraße': 1 };
    const put = (x, z, r, dist, second) => {
      let w, d, gap;
      if (dist === 'Altstadt') {
        w = 8 + R() * 5; d = 10 + R() * 3; if (!this.free(x, z, w, d, r, 11.6, .05)) return 0; this.reserve(x, z, w, d, r);
        const f = R() < .35, h = 6.4 + (R() * 3 | 0) * 3.1; this.building(x, z, w, d, h + 3, r, { lay: f ? T.FACH : R() < .25 ? T.BRICK : T.ALT, bay: 2.6, fl: 3.1, col: f ? pick(['#ffffff', '#f7e6c0', '#e9d3b0']) : pick(ALT_COL), roof: 'gable', rh: 3.4 + R() * 2.4, rcol: pick(ROOF), shop: R() < .4 }); return w;
      }
      if (dist === 'Zentrum') {
        w = 17 + R() * 11; d = 15 + R() * 8; if (!this.free(x, z, w, d, r, 12, .6)) { w = 13; d = 12; if (!this.free(x, z, w, d, r, 11.6, .4)) return 0; } this.reserve(x, z, w, d, r);
        const cen = 1 - Math.min(1, Math.hypot(x - 20, z - 15) / 260), h = 16 + R() * 18 + cen * cen * (40 + R() * 55), g = R() < .3 + cen * .5;
        this.building(x, z, w, d, h, r, { lay: g ? T.GLASS : T.OFFICE, bay: g ? 3 : 3.6, fl: 3.5, col: g ? pick(['#dcebf2', '#c5dde0', '#e8e3d4', '#b9cbe0']) : pick(['#e9e4da', '#d8c5ae', '#c7cfd2', '#d9b9a4', '#f1efe9']), roof: 'flat', shop: !second });
        if (h > 62 && R() < .6) { const G = this.chunk(x, z).big; G.box(x, h, z, w * .6, 9, d * .6, r, '#cfdbe0', { lay: T.GLASS, nu: 1, nv: .75 }); G.box(x, h + 9, z, .5, 13, .5, 0, '#c9ced1'); G.box(x, h + 22, z, .8, .8, .8, 0, '#ff3b30', { lay: T.GLOW }); } return w;
      }
      if (dist === 'Wohngebiet') {
        const blk = second ? R() < .25 : R() < .1; w = blk ? 26 : 9 + R() * 3; d = blk ? 11 : 9 + R() * 2; if (!this.free(x, z, w, d, r, blk ? 15 : 14, 3)) return 0; this.reserve(x, z, w, d, r);
        if (blk) this.building(x, z, w, d, 15.5, r, { lay: T.BLOCK, bay: 3.3, fl: 3, col: pick(['#f7efe0', '#f3d9b8', '#cfe0dc']), roof: 'flat' });
        else {
          const rc = pick(['#9c4a35', '#5b5f66', '#7a4a3c', '#b0573a']); this.building(x, z, w, d, 5.8, r, { lay: R() < .3 ? T.BRICK : T.HOME, bay: 2.9, fl: 2.9, col: pick(['#ffffff', '#f6e7c8', '#dfe8e2', '#f1cdb6', '#e6d4c0', '#cddbe6']), roof: R() < .55 ? 'gable' : 'hip', rh: 3.2 + R(), rcol: rc });
          const c = Math.cos(r), s = Math.sin(r), G = this.chunk(x, z).small, F = (a, b) => [x + a * c + b * s, z - a * s + b * c]; let q = F(w * .3, d / 2 + .05); G.box(q[0], 0, q[1], 1, 2.1, .12, r, pick(['#8a3b2e', '#2f5d50', '#3b4a63'])); q = F(-w * .25, 0); G.box(q[0], 7, q[1], .7, 3.2, .7, r, '#9a5a48');
          for (const a of [-1, 1]) { q = F(a * (w / 2 + .2) * 1, d / 2 + 2.3); const L = w * .36; q = F(a * (w / 2 - L / 2 + .8), d / 2 + 2.6); const n = nearest(q[0], q[1]); if (n && n.dist > 9) G.box(q[0], -.1, q[1], L, 1.1, .7, r, '#5d8a45', { lay: T.GRASS }); }
        } return w + 7;
      }
      if (dist === 'Hafen') {
        w = 24 + R() * 14; d = 15 + R() * 6; if (!this.free(x, z, w, d, r, 13, 2)) { w = 13; d = 12; if (!this.free(x, z, w, d, r, 12, 1)) return 0; } this.reserve(x, z, w, d, r); const b = x < -60 || R() < .3;
        this.building(x, z, w, d, b ? 13.5 + (R() * 2 | 0) * 3.4 : 9, r, b ? { lay: T.BRICK, bay: 3, fl: 3.4, col: pick(['#b8553f', '#a84a3a', '#c4694a']), roof: 'gable', rh: 4.5, rcol: '#5a5f66' } : { lay: T.HALL, bay: 4, fl: 9, col: pick(['#8fb3c4', '#c9d0c8', '#d9a05b', '#7f9aa8']), roof: 'flat' }); return w + 3;
      }
      if (Math.hypot(x - 890, z - 20) > 170 && R() > .12) return 0; // Dorf Unterkranich, sonst einzelne Höfe
      w = 10 + R() * 3; d = 9 + R() * 3; if (!this.free(x, z, w, d, r, 14, 4)) return 0; this.reserve(x, z, w, d, r); this.building(x, z, w, d, 5.2, r, { lay: R() < .5 ? T.FACH : T.BRICK, bay: 2.8, fl: 2.6, col: pick(['#ffffff', '#e2b79a', '#f3e3c0']), roof: 'gable', rh: 4.6, rcol: pick(ROOF) }); return w + 9;
    };
    const back = { Altstadt: 11.7, Zentrum: 12.2, Wohngebiet: 14.5, Hafen: 13.2, 'Landstraße': 17 }, dep = { Altstadt: 12.5, Zentrum: 20, Wohngebiet: 10, Hafen: 18, 'Landstraße': 11 };
    for (const e of edges) for (const k of [0, 1]) {
      let u = 14; while (u < e.len - 12) {
        const p = e.poly.at(u), sg = k ? -1 : 1, rx = -p.tz * sg, rz = p.tx * sg, D = districtAt(p.x + rx * 25, p.z + rz * 25), off = back[D] + dep[D] / 2 + (D === 'Wohngebiet' ? R() * 3 : 0);
        const adv = put(p.x + rx * off, p.z + rz * off, Math.atan2(-rx, -rz), D, false); u += adv ? adv * (D === 'Altstadt' ? .53 : .56) + (D === 'Altstadt' ? 3.4 : 6) : 3;
      }
    }
    // zweite Reihe: Blockinnenbereiche füllen
    for (let i = 0; i < 1500; i++) { const x = -540 + R() * 810, z = -570 + R() * 950, n = nearest(x, z); if (n && (n.dist < 34)) continue; const D = districtAt(x, z); if (D === 'Landstraße' || (x > -150 && x < -10 && z < -165 && z > -310) || (!n && D !== 'Zentrum')) continue; put(x, z, Math.round(R() * 4) * Math.PI / 2 + .03, D, true); }
  }
  tree(x, z, k, s = 1) { // k: 0 Laub, 1 Nadel, 2 klein
    const G = this.chunk(x, z).small, R = this.R, r = R() * 6; if (!this.ico) this.ico = new THREE.IcosahedronGeometry(1, 1), this.ico = smoothGeo(this.ico);
    if (k === 1) { const g = shade('#3d6b3f', .8 + R() * .4), h = (6 + R() * 5) * s; G.box(x, -.1, z, .3, 1.4, .3, r, '#6b4c34'); this.cone(G, x, 1, z, h * .27, h * .5, g); this.cone(G, x, 1 + h * .28, z, h * .2, h * .42, g); this.cone(G, x, 1 + h * .55, z, h * .13, h * .35, shade('#4a7a48', 1)); return; }
    const cs = ['#6f9a45', '#5c8c40', '#86a94c', '#7fa63e'], c = shade(cs[R() * 4 | 0], .85 + R() * .3), h = (k === 2 ? 1.6 : 2.6 + R()) * s, b = (k === 2 ? 1.1 : 2 + R() * .7) * s;
    G.box(x, -.1, z, .28 * s, h + .4, .28 * s, r, '#75563d'); G.add(this.ico, mat4(x, h + b * .7, z, r, b, b * .92, b), c); if (k !== 2) { G.add(this.ico, mat4(x + Math.cos(r) * b * .6, h + b * .35, z + Math.sin(r) * b * .6, r, b * .68), shade(c, .9)); }
  }
  cone(G, x, y, z, r, h, col) { const n = 7, b = G.p.length / 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283; G.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * .85, .5, Math.sin(a) * .85, 0, 0, col, 0, 0); } G.v(x, y + h, z, 0, 1, 0, 0, 0, col, 0, 0); for (let i = 0; i < n; i++) G.i.push(b + (i + 1) % n, b + i, b + n); }
  props() {
    const R = this.R, clear = (x, z, g) => { const n = nearest(x, z); return (!n || n.dist > g) && !this.placed.some(o => Math.abs(o.x - x) < 25 + o.hw + o.hd && Math.abs(o.z - z) < 25 + o.hw + o.hd && sat({ x, z, hw: 1, hd: 1, c: 1, s: 0 }, o)); };
    for (const e of edges) {
      const land = e.kind === 'l'; for (let u = TRIM + 10, i = 0; u < e.len - TRIM - 9; u += land ? 25 : 27, i++) for (const k of [0, 1]) {
        const p = e.poly.at(u), sg = k ? -1 : 1, rx = -p.tz * sg, rz = p.tx * sg, bay = bayAt(e, u, k) > .01 || bayAt(e, u - 2, k) > .01 || bayAt(e, u + 2, k) > .01, G = this.chunk(p.x, p.z).small;
        if (land) { if (!bay) { const x = p.x + rx * (HW + .8), z = p.z + rz * (HW + .8); G.box(x, -.05, z, .12, 1, .12, Math.atan2(rx, rz), '#f3f3ee'); G.box(x, .68, z, .13, .18, .13, Math.atan2(rx, rz), '#222428'); G.box(x, .72, z, .14, .09, .05, Math.atan2(rx, rz), '#ff9a3c', { lay: T.GLOW }); } continue; }
        if (!bay && (i + k) % 2) { this.lamp(p.x + rx * (HW + .9), p.z + rz * (HW + .9), -rx, -rz, e.dist === 'Altstadt'); }
        else if (!bay && e.wo > 10 && R() < .8) { const x = p.x + rx * (HW + 2.2), z = p.z + rz * (HW + 2.2); this.up(G, [[x - .8, z - .8], [x + .8, z - .8], [x + .8, z + .8], [x - .8, z + .8]], .15, T.CROP, '#8a6a4a', [0, 0, .3, 0, .3, .3, 0, .3]); this.tree(x, z, 0, .72); this.addPole(x, z, .16); }
        const q = e.poly.at(clamp(u + 9, 0, e.len)), b2 = bayAt(e, u + 9, k) > 0; if (!b2 && e.wo > 0 && u + 9 < e.len - TRIM - 8) { const x = q.x - q.tz * sg * (HW + 1.1), z = q.z + q.tx * sg * (HW + 1.1), a = Math.atan2(rx, rz), t = R(); if (t < .16) { G.box(x, .14, z, .5, .95, .4, a, '#d96f26'); } else if (t < .28) { G.box(x, .14, z, .8, 1.35, .5, a, '#ffce2e'); } else if (t < .4) { G.box(x, .5, z, 1.7, .08, .5, a, '#a8763f'); G.box(x, .14, z, 1.3, .36, .1, a, '#444b4d'); } }
      }
    }
    const spray = (n, x0, x1, z0, z1, gap, kf, s = 1) => { for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (clear(x, z, gap)) { const k = kf(x, z); if (k < 0) continue; this.tree(x, z, k, s * (.85 + R() * .4)); this.addPole(x, z, .2); } } };
    const dens = this.q.trees; spray(520 * dens, -560, 270, -590, -240, 12, () => R() < .25 ? 1 : 0); spray(130 * dens, -145, -15, -310, -168, 12, () => 0, 1.15); spray(160 * dens, -530, 270, -240, 250, 30, () => 0);
    spray(1500 * dens, 290, 1080, -470, 370, 9.5, (x, z) => woods(x, z) ? (R() < .75 ? 1 : 0) : R() < .1 ? 0 : -1, 1.15); spray(350 * dens, -760, -540, -700, 380, 14, () => R() < .5 ? 1 : 0, 1.3); spray(260 * dens, -540, 700, -800, -590, 14, () => R() < .5 ? 1 : 0, 1.3);
    // Kühe, Heuballen
    for (let i = 0; i < 46; i++) { const x = 330 + R() * 480, z = -300 + R() * 520; if (!clear(x, z, 16) || woods(x, z)) continue; const G = this.chunk(x, z).small, r = R() * 6; if (i % 2) { const c = Math.cos(r), s = Math.sin(r), F = (a, b) => [x + a * c + b * s, z - a * s + b * c]; G.box(x, .75, z, .75, .8, 1.7, r, R() < .5 ? '#f3efe6' : '#7a4a30'); let q = F(0, 1.15); G.box(q[0], 1.15, q[1], .42, .45, .6, r, '#4a3228'); q = F(.02, -.2); G.box(q[0], .95, q[1], .78, .4, .7, r, '#2d2522'); for (const a of [-.28, .28]) for (const b of [-.6, .6]) { q = F(a, b); G.box(q[0], -.1, q[1], .14, .9, .14, r, '#5a463a'); } } else { G.box(x, -.1, z, 1.5, 1.4, 1.3, r, '#dcbb62', { lay: T.CROP }); } }
  }
  lamp(x, z, dx, dz, old) {
    const G = this.chunk(x, z).small, r = Math.atan2(dx, dz); this.addPole(x, z, .1);
    if (old) { G.box(x, .1, z, .16, 3.6, .16, 0, '#2c3a36'); G.box(x, 3.7, z, .42, .55, .42, 0, '#ffd699', { lay: T.GLOW }); G.hip(x, 4.25, z, .1, .1, .35, 0, '#2c3a36', 0); this.pools.push([x + dx * .8, z + dz * .8, 7, 1]); return; }
    G.box(x, .1, z, .15, 7, .15, r, '#7d8689'); G.box(x + dx * 1.1, 7, z + dz * 1.1, .12, .12, 2.4, r, '#7d8689'); G.box(x + dx * 2.1, 6.92, z + dz * 2.1, .34, .1, .8, r, '#ffe0ae', { lay: T.GLOW, bottom: true }); this.pools.push([x + dx * 2.2, z + dz * 2.2, 10, 1]);
  }
  // Baut aus den gesammelten Schildern ein Netz und beginnt eine neue Sammlung
  signMesh() { const g = this.sg, b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); b.setIndex(g.i); this.sg = { p: [], n: [], u: [], i: [] }; const m = new THREE.Mesh(b, this.signMat); m.frustumCulled = false; return m; }
  // Punkt auf einer Spur: u in Fahrtrichtung, off nach rechts von der Straßenmitte. r = Blickrichtung eines Schildes für den Fahrer
  onLane(l, u, off) { const s = l.dir ? l.e.len - u : u, p = l.e.poly.at(s), sg = l.dir ? -1 : 1; return { x: p.x - p.tz * sg * off, z: p.z + p.tx * sg * off, tx: p.tx * sg, tz: p.tz * sg, r: Math.atan2(-p.tx * sg, -p.tz * sg), h: Math.atan2(p.tx * sg, p.tz * sg) }; }
  curb(l, u) { return kerb(l.e, l.dir ? l.e.len - u : u, l.dir); }
  // Alles, was nur im Winter zu sehen ist: Glatteis, Warnschilder, Schneemänner, Lichterketten
  winter() {
    const W = this.winterG = new THREE.Group(), p = [], n = [], u = [], i = [], G = new Geo(), R = rng(77);
    for (const l of lanes) { if (!l.ice) continue; const { a, b } = l.ice, N = 7, k0 = p.length / 3; for (let k = 0; k <= N; k++) for (const o of [.35, 4]) { const q = this.onLane(l, a + (b - a) * k / N, o); p.push(q.x, .012, q.z); n.push(0, 1, 0); u.push(o < 1 ? 0 : 1, k / N); } for (let k = 0; k < N; k++) { const j = k0 + k * 2; i.push(j, j + 1, j + 3, j, j + 3, j + 2); }
      const s = this.onLane(l, a - 34, this.curb(l, a - 34) + .75); G.box(s.x - Math.sin(s.r) * .05, 0, s.z - Math.cos(s.r) * .05, .07, 2.8, .07, s.r, '#8b9194'); this.sign('eis', s.x, 2.45, s.z, .95, .95, s.r); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i);
    const im = new THREE.MeshLambertMaterial({ color: '#8fd0ee', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -5 }); im.onBeforeCompile = s => { s.uniforms.uSky = env.uSky; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vI; varying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=uv; vQ=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vI; varying vec3 vQ; uniform vec3 uSky;').replace('#include <opaque_fragment>', 'vec2 e=min(vI,1.-vI); float w=sin(vQ.x*2.1+sin(vQ.z*1.7)*1.3)*.5+.5; float cr=smoothstep(.97,1.,sin(vQ.x*5.+sin(vQ.z*3.)*2.)*sin(vQ.z*4.6+sin(vQ.x*2.3)*2.)); float fr=1.-abs(dot(normalize(vViewPosition),normal)); outgoingLight=mix(outgoingLight,uSky*1.15,.25+.6*fr*fr)+cr*.18; diffuseColor.a=smoothstep(0.,.14+.1*w,e.x)*smoothstep(0.,.1+.06*w,e.y)*(.62+.3*fr);\n#include <opaque_fragment>'); }; im.customProgramCacheKey = () => 'eis';
    const ice = new THREE.Mesh(g, im); ice.frustumCulled = false; ice.renderOrder = 1; W.add(ice, this.signMesh());
    // Schneemänner in den Vorgärten und auf Plätzen
    const ball = smoothGeo(new THREE.IcosahedronGeometry(1, 2)); let c = 0; for (const e of edges) { if (e.kind === 'l' || R() < .45 || c > 26) continue; const k = R() < .5 ? 0 : 1, s = TRIM + 14 + R() * (e.len - 2 * TRIM - 28), q = e.poly.at(s), sg = k ? -1 : 1, off = Math.max(e.wo, kerb(e, s, k) + 2.8) - .9; if (bayAt(e, s, k) > .02) continue; const x = q.x - q.tz * sg * off, z = q.z + q.tx * sg * off, h = Math.atan2(q.tz * sg, -q.tx * sg), w = '#f4f8fc', F = (a, b) => [x + a * Math.cos(h) + b * Math.sin(h), z - a * Math.sin(h) + b * Math.cos(h)]; c++;
      G.add(ball, mat4(x, .55, z, 0, .52), w); G.add(ball, mat4(x, 1.2, z, 0, .37), w); G.add(ball, mat4(x, 1.68, z, 0, .25), w); G.box(x, 1.86, z, .5, .05, .5, h, '#23282a'); G.box(x, 1.9, z, .32, .3, .32, h, '#23282a'); G.box(x, 1.42, z, .5, .1, .5, h, ['#d7443e', '#2f6fb0', '#e9b43a'][c % 3]); const t = F(0, .3); G.box(t[0], 1.64, t[1], .06, .06, .26, h, '#ff8a1c'); for (const a of [-.09, .09]) { const o = F(a, .22); G.box(o[0], 1.74, o[1], .05, .05, .05, h, '#1b1b1b'); } for (const y of [1.1, 1.25]) { const o = F(0, .36); G.box(o[0], y, o[1], .05, .05, .05, h, '#1b1b1b'); } }
    // Lichterketten über Altstadt- und Zentrumsstraßen
    const cols = ['#ffd27a', '#ff6b5a', '#7fe0a0', '#7ab8ff']; for (const e of edges) { if (e.kind === 'l' || (e.dist !== 'Altstadt' && e.dist !== 'Zentrum')) continue; for (let s = TRIM + 22; s < e.len - TRIM - 16; s += 38) { const q = e.poly.at(s), h = Math.atan2(q.tx, q.tz), n = 17; for (let k = 0; k <= n; k++) { const t = k / n * 2 - 1, o = t * 9.2, y = 9.4 + t * t * 1.3; G.box(q.x - q.tz * o, y, q.z + q.tx * o, .1, .15, .1, h, cols[k % 4], { lay: T.GLOW, bottom: true }); if (k < n) { const o2 = ((k + .5) / n * 2 - 1), y2 = 9.52 + o2 * o2 * 1.3; G.box(q.x - q.tz * o2 * 9.2, y2, q.z + q.tx * o2 * 9.2, 1.06, .03, .03, h, '#2a3a33'); } } } }
    const m = new THREE.Mesh(G.build(), this.mat); m.frustumCulled = false; m.castShadow = false; W.add(m); W.visible = false; this.group.add(W);
  }
  // Vorübergehende Hindernisse (Baustellen) wieder entfernen
  dropTemp() { for (const [k, a] of this.cgrid) if (a.some(o => o.tmp)) this.cgrid.set(k, a.filter(o => !o.tmp)); }
  signals() {
    for (const id in nodes) {
      const n = nodes[id]; if (!n.signal) continue;
      for (const a of n.arms) {
        const sg = a.end ? -1 : 1, P = (u, off) => { const s = a.end ? a.e.len - u : u, p = a.e.poly.at(s); return [p.x - p.tz * off * sg, p.z + p.tx * off * sg, Math.atan2(p.tx * sg, p.tz * sg)]; }; // Blickrichtung: von der Kreuzung weg
        const head = (x, y, z, r) => { const G = this.chunk(x, z).small; G.box(x, y - .55, z, .36, 1.1, .24, r, '#23282a'); G.box(x - Math.sin(r) * .14, y - .7, z - Math.cos(r) * .14, .62, 1.4, .04, r, '#15191a'); for (let k = 0; k < 3; k++) this.bulbs.push({ x: x + Math.sin(r) * .135, y: y + .34 - k * .34, z: z + Math.cos(r) * .135, r, k, n, g: a.group }); };
        const [x, z, r] = P(TRIM + 5.4, -(HW + .7)), G = this.chunk(x, z).small; G.box(x, .1, z, .14, 5.4, .14, r, '#6d7679'); this.addPole(x, z, .09); head(x, 2.9, z, r); // Mast rechts der Zufahrt
        const [mx, mz] = P(TRIM + 5.4, -LANE); G.box((x + mx) / 2, 5.4, (z + mz) / 2, HW + .7 - LANE + .3, .12, .12, r, '#6d7679'); head(mx, 5.1, mz, r);
      }
    }
  }
  landmarks() {
    const G = (x, z) => this.chunk(x, z).big, S = (x, z) => this.chunk(x, z).small;
    // Kirche und Marktplatz in der Altstadt
    { const x = -288, z = -112 + 60, g = G(x, z); this.reserve(-285, -52, 40, 20, 0); this.building(-280, -52, 28, 13, 12, Math.PI / 2 * 0, { lay: T.BRICK, bay: 4.4, fl: 6, col: '#c9785c', roof: 'none' }); g.gable(-280, 12, -52, 13, 28, 8, Math.PI / 2, '#4c7f72', '#c9785c'); g.box(-297, -.1, -52, 9, 30, 9, 0, '#c9785c', { lay: T.BRICK, nu: .5, nv: 1.5 }); g.hip(-297, 30, -52, 9, 9, 22, 0, '#4c9a86', 0); for (const r of [0, 1, 2, 3]) this.sign('uhr', -297 + Math.sin(r * Math.PI / 2) * 4.56, 25, -52 + Math.cos(r * Math.PI / 2) * 4.56, 4, 4, r * Math.PI / 2); }
    { const x = -283, z = -18, g = S(x, z); this.reserve(x, z, 30, 30, 0, false); this.addBox(x, z, 7, 7, 0); g.box(x, -.1, z, 7, .8, 7, .4, '#d8cdb8'); g.box(x, .6, z, 6.2, .12, 6.2, .4, '#7fb7cc'); g.box(x, .2, z, 1, 3, 1, 0, '#cfc2aa'); g.box(x, 3.2, z, 2.2, .3, 2.2, .3, '#cfc2aa'); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3, sx = x + Math.cos(a) * 11, sz = z + Math.sin(a) * 11, c = ['#d8433a', '#2f8a7a', '#e8b032'][i % 3]; g.box(sx, 0, sz, 3, 1, 1.6, -a, '#b98a55'); for (const q of [-1.3, 1.3]) g.box(sx + Math.cos(a) * 0 + Math.cos(-a) * q, 0, sz - Math.sin(-a) * q, .08, 2.3, .08, 0, '#8a6a48'); g.hip(sx, 2.2, sz, 3, 2.4, .8, -a, c, 0); this.addBox(sx, sz, 3, 2, -a); } }
    // Kranichturm (Fernsehturm)
    { const x = 42, z = -20, g = G(x, z), cy = (y, r0, r1, h, c, l = 0) => { const q = new THREE.CylinderGeometry(r1, r0, h, 18); g.add(q, mat4(x, y + h / 2, z), c, l); }; this.reserve(x, z, 20, 20, 0); this.building(x, z, 20, 20, 7, 0, { lay: T.GLASS, bay: 2.5, fl: 3.5, col: '#e8f0f2', roof: 'flat' }); cy(7, 4, 2.6, 82, '#e6e2da'); cy(86, 3, 10, 6, '#d5d9da'); cy(92, 10, 10, 1.6, '#ffcf7a', T.GLOW); cy(93.6, 10, 10, 3, '#c94438'); cy(96.6, 9, 4, 5, '#e9ecec'); cy(101, .9, .4, 34, '#e9ecec'); cy(134, .8, .8, 1.4, '#ff3b30', T.GLOW); }
    // Bahnhof
    { const x = -42, z = -100, g = G(x, z), r = Math.PI / 2; this.reserve(x, z, 26, 48, 0); this.building(x, z, 48, 20, 11, r, { lay: T.BRICK, bay: 4, fl: 5.5, col: '#e0b48c', roof: 'hip', rh: 6, rcol: '#4c7f72' }); g.box(x + 11, -.1, z, 12, 17, 5, r, '#ecd2b0', { lay: T.PLASTER }); g.hip(x + 11, 17, z, 12, 5, 4, r, '#4c7f72', 0); this.sign('uhr', x + 13.6, 13.5, z, 4, 4, r); this.sign('name', x + 13.6, 8, z, 9, 2.4, r); }
    // Leuchtturm auf der Mole
    { const x = -292, z = 452, g = G(x, z); for (let i = 0; i < 8; i++) this.chunk(x, 400).big.box(x, -4, 402 + i * 8, 9, 4.2, 8, 0, '#a8a39a', { top: T.PAVE, tcol: '#cfcac0' }); const q = (y, a, b, h, c, l = 0) => g.add(new THREE.CylinderGeometry(b, a, h, 14), mat4(x, y + h / 2, z), c, l); q(0, 3, 2.7, 5, '#f4f1ea'); q(5, 2.7, 2.4, 5, '#d23b34'); q(10, 2.4, 2.1, 5, '#f4f1ea'); q(15, 2.1, 1.9, 4, '#d23b34'); q(19, 2.6, 2.6, .4, '#333'); q(19.4, 1.5, 1.5, 2.4, '#ffe39a', T.GLOW); q(21.8, 2, .2, 1.6, '#d23b34'); }
    // Hafenkräne, Container, Schiffe
    for (const x of [92, 150, 205]) {
      const z = 384, g = G(x, z), c = '#e2542f', b = (a, y, d, w, h, l, col = c) => g.box(x + a, y, z + d, w, h, l, 0, col); for (const a of [-7, 7]) for (const d of [-7, 7]) { b(a, 0, d, 1.1, 24, 1.1); this.addBox(x + a, z + d, 1.4, 1.4, 0); } b(0, 23, -7, 15, 1.4, 1.2); b(0, 23, 7, 15, 1.4, 1.2); b(0, 11, -7, 14, .8, .8); b(-7, 23.5, 0, 1.2, 1.4, 15); b(7, 23.5, 0, 1.2, 1.4, 15); b(0, 24.8, 12, 3, 1.6, 62); b(0, 26, -6, 5, 4, 7, '#f0ece2'); b(0, 26, 4, .9, 14, .9); b(0, 21.5, 26, 3, 2.4, 3, '#33393c'); b(0, 16, 26, .15, 6, .15, '#33393c'); b(0, 13.4, 26, 6, 2.6, 2.4, CONT[(x / 7 | 0) % 7]);
    }
    const cont = (g, x, y, z, r) => g.box(x, y, z, 12, 2.6, 2.44, r, CONT[this.R() * 7 | 0], { lay: T.CONT, nd: .25 });
    for (let x = 70; x < 330; x += 13.4) for (const z of [367.5, 371]) { const p = nearest(x, z); if (p && p.dist < 14.5) continue; if ([92, 150, 205].some(k => Math.abs(k - x) < 9) && z > 372) continue; const n = this.R() * 4 | 0; for (let k = 0; k < n; k++) cont(G(x, z), x, -.09 + k * 2.62, z, 0); if (n) this.addBox(x, z, 12, 2.5, 0); }
    this.reserve(200, 372, 270, 14, 0, false);
    const hull = (x, z, L, W, H, r, col, dk) => { const s = new THREE.Shape(); s.moveTo(-L / 2, -W / 2); s.lineTo(L * .32, -W / 2); s.quadraticCurveTo(L * .45, -W * .4, L / 2, 0); s.quadraticCurveTo(L * .45, W * .4, L * .32, W / 2); s.lineTo(-L / 2, W / 2); s.closePath(); const q = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 5 }); q.rotateX(-Math.PI / 2); const g = G(x, z); g.add(q, mat4(x, -2.6, z, r), col); const t = new THREE.ShapeGeometry(s, 5); t.rotateX(-Math.PI / 2); g.add(t, mat4(x, H - 2.55, z, r), dk); return g; };
    { const g = hull(165, 418, 120, 20, 10, 0, '#25506e', '#8a5a44'); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 2 + (this.R() * 3 | 0); k++) cont(g, 128 + i * 12.6, 7.5 + k * 2.62, 411 + j * 2.7, 0); g.box(112, 7.4, 418, 10, 17, 16, 0, '#f2f0ea', { lay: T.BLOCK, nu: .5, nv: 1.25, nd: 1 }); g.box(110, 24, 418, 5, 5, 5, 0, '#d23b34'); }
    { const g = hull(-215, 415, 62, 15, 7, Math.PI, '#f4f4f0', '#c9b48a'); g.box(-212, 4.5, 415, 44, 4.5, 12, 0, '#ffffff', { lay: T.OFFICE, nu: 2.5, nv: .25, nd: .5 }); g.box(-210, 9, 415, 32, 3.4, 10, 0, '#ffffff', { lay: T.OFFICE, nu: 2, nv: .25, nd: .5 }); g.box(-200, 12.4, 415, 5, 5, 4, 0, '#d23b34'); g.box(-228, 12.4, 415, 7, 3, 8, 0, '#dfe8ea', { lay: T.GLASS, nu: .5, nv: .25, nd: .5 }); }
    for (const [x, z] of [[-60, 440], [-20, 470], [-110, 480], [30, 450], [-380, 440], [-420, 470]]) { const g = hull(x, z, 9, 3, 2, x, '#fbfaf5', '#b98a55'); g.box(x, -.5, z, .12, 11, .12, 0, '#eee'); g.tri([x, .6, z], [x + 3.6 * Math.cos(x), .6, z - 3.6 * Math.sin(x)], [x, 10, z], 0, '#ffffff'); g.tri([x + 3.6 * Math.cos(x), .6, z - 3.6 * Math.sin(x)], [x, .6, z], [x, 10, z], 0, '#f0ede4'); }
    // Riesenrad am Fischmarkt
    { const x = -40, z = 381; this.reserve(x, z, 38, 18, 0, false); this.addBox(x, z, 12, 9, 0); const g = G(x, z); for (const s of [-1, 1]) for (const a of [-1, 1]) g.add(new THREE.BoxGeometry(.6, 21, .6), mat4(x + a * 4.4, 9, z + s * 3, 0, 1, 1, 1, 0, a * .42), '#e9ecec'); g.box(x, -.1, z, 12, 1, 9, 0, '#c23b3b');
      const w = new Geo(); for (const s of [-1.3, 1.3]) { const t = new THREE.TorusGeometry(15, .22, 4, 40); w.add(t, mat4(0, 0, s), '#f4f1ea'); for (let i = 0; i < 12; i++) w.add(new THREE.BoxGeometry(.16, 30, .16), mat4(0, 0, s, 0, 1, 1, 1, 0, i * Math.PI / 12), '#d9dedf'); } for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; w.box(Math.cos(a) * 15, Math.sin(a) * 15 - .15, 1.6, .3, .3, .3, 0, ['#ff5a5a', '#ffd34d', '#5ad1ff'][i % 3], { lay: T.GLOW }); }
      this.wheel = new THREE.Mesh(w.build(), this.mat); this.wheel.position.set(x, 18.5, z); this.group.add(this.wheel); const c = new Geo(); c.box(0, -2, 0, 1.7, 1.8, 2, 0, '#ffffff', { bottom: true }); c.hip(0, -.2, 0, 1.4, 1.6, .7, 0, '#d8433a', 0); this.cabins = new THREE.InstancedMesh(c.build(), this.mat, 12); this.cabins.frustumCulled = false; for (let i = 0; i < 12; i++) this.cabins.setColorAt(i, new THREE.Color().setHSL(i / 12, .6, .6)); this.group.add(this.cabins); }
    // Kranichschule: Backsteinbau mit Uhr und einem Zaun aus riesigen Buntstiften
    { const st = stops.schule, F = (u, o) => { const q = this.onLane(st.lane, u, o); return [q.x, q.z, Math.atan2(q.tz, -q.tx)]; }, [x, z, r] = F(st.front - 9, 24.5), g = G(x, z); this.reserve(x, z, 36, 14, r); this.building(x, z, 36, 13, 10.5, r, { lay: T.BRICK, bay: 3, fl: 3.5, col: '#d98a5a', roof: 'hip', rh: 4, rcol: '#5b5f66' }); const c = Math.cos(r), s = Math.sin(r), P = (a, b) => [x + a * c + b * s, z - a * s + b * c]; let q = P(0, 5.6); g.box(q[0], -.1, q[1], 8, 14, 4, r, '#f0d9a8', { lay: T.PLASTER }); g.hip(q[0], 14, q[1], 8, 4, 3, r, '#c8463c', 0); q = P(0, 7.65); this.sign('uhr', q[0], 11.5, q[1], 2.8, 2.8, r); this.sign('S_schule', q[0], 7.6, q[1], 6.4, 1.6, r); g.box(q[0], .1, q[1], 2.6, 3, .1, r, '#2f6fb0');
      const co = ['#d7443e', '#f0b323', '#2f9e5b', '#2f6fb0', '#8a4fb0', '#f07a2a']; for (let i = 0; i < 13; i++) { const [px, pz] = F(st.front - 27 + i * 3, 14.2), k = co[i % 6]; if (Math.abs(i - 6) < 1) continue; g.add(new THREE.CylinderGeometry(.24, .24, 2.2, 6), mat4(px, 1.1, pz), k); g.add(new THREE.ConeGeometry(.24, .55, 6), mat4(px, 2.47, pz), '#f2d5a8'); g.add(new THREE.ConeGeometry(.09, .2, 6), mat4(px, 2.66, pz), k); this.addPole(px, pz, .2); } }
    // Kranich-Arena: Rasen, Ränge in Vereinsfarben, Dachring und Flutlicht
    { const x = 285, z = 125, g = G(x, z), N = 36, E = (a, r) => [x + Math.cos(a) * r * 1.12, z + Math.sin(a) * r * .9]; this.reserve(x, z, 92, 76, 0); this.reserve(352, 118, 50, 86, 0, false); g.box(x, -.1, z, 40, .16, 27, 0, '#5fae4a', { top: T.GRASS, tcol: '#6cc04f' }); for (const [a, b, w, d] of [[0, 0, .3, 25], [0, 12.5, 38, .3], [0, -12.5, 38, .3], [19, 0, .3, 25], [-19, 0, .3, 25]]) g.box(x + a, .07, z + b, w, .03, d, 0, '#ffffff');
      for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, A0 = E(a, 26), B0 = E(b, 26), A1 = E(a, 38), B1 = E(b, 38), c = i % 4 < 2 ? '#d7343f' : '#f4f1ea'; g.quad([A0[0], .6, A0[1]], [A1[0], 11, A1[1]], [B1[0], 11, B1[1]], [B0[0], .6, B0[1]], 0, c); g.quad([A0[0], .6, A0[1]], [B0[0], .6, B0[1]], [B1[0], 11, B1[1]], [A1[0], 11, A1[1]], 0, c); g.quad([B1[0], -.1, B1[1]], [A1[0], -.1, A1[1]], [A1[0], 14, A1[1]], [B1[0], 14, B1[1]], T.OFFICE, '#f0eee8', [0, 1, 1, 1, 1, 0, 0, 0]); g.quad([A1[0], 11, A1[1]], [B1[0], 11, B1[1]], [B1[0], 14, B1[1]], [A1[0], 14, A1[1]], 0, '#c9cdd0'); const A2 = E(a, 31), B2 = E(b, 31), A3 = E(a, 40.5), B3 = E(b, 40.5); g.quad([A2[0], 16.4, A2[1]], [A3[0], 14.6, A3[1]], [B3[0], 14.6, B3[1]], [B2[0], 16.4, B2[1]], 0, '#f7f8f8'); g.quad([A2[0], 16.3, A2[1]], [B2[0], 16.3, B2[1]], [B3[0], 14.5, B3[1]], [A3[0], 14.5, A3[1]], 0, '#b9c0c4'); if (i % 2) g.box(A1[0], 11, A1[1], .3, 4, .3, 0, '#c9cdd0'); }
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const mx = x + a * 38, mz = z + b * 31, r = Math.atan2(-a, -b); g.box(mx, -.1, mz, 1, 30, 1, r, '#aeb6ba'); g.box(mx, 29, mz, 7, 4, .5, r, '#6d7679'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.box(mx + Math.cos(r) * (i - 1.5) * 1.6 + Math.sin(r) * .35, 29.5 + j * 1.8, mz - Math.sin(r) * (i - 1.5) * 1.6 + Math.cos(r) * .35, 1.1, 1.1, .2, r, '#fff6dc', { lay: T.GLOW }); }
      for (const [r, a] of [[Math.PI / 2, 1], [-Math.PI / 2, -1]]) this.sign('S_arena', x + a * 43.2, 9.5, z, 16, 4, r); }
    // Windpark
    this.turb = []; for (const [x, z, h] of [[640, 170, 46], [720, 120, 52], [790, 60, 48], [660, 60, 50], [720, 340, 46], [620, 350, 50]]) { G(x, z).add(new THREE.CylinderGeometry(.9, 1.9, h, 12), mat4(x, h / 2, z), '#f1f3f2'); G(x, z).box(x, h, z, 2, 2.2, 5, .6, '#f1f3f2'); this.turb.push([x + Math.sin(.6) * 3, h + 1.1, z + Math.cos(.6) * 3]); this.addPole(x, z, 2); this.reserve(x, z, 5, 5, 0, false); }
    { const g = new Geo(); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.add(new THREE.BoxGeometry(1.3, 20, .3).translate(0, 10, 0), mat4(0, 0, 0, 0, 1, 1, 1, 0, a), '#f6f7f6'); } g.box(0, -.8, 0, 1.6, 1.6, 1.6, 0, '#f6f7f6'); this.rotors = new THREE.InstancedMesh(g.build(), this.mat, this.turb.length); this.rotors.frustumCulled = false; this.group.add(this.rotors); }
    // Dorfkirche und Mühle
    { const x = 925, z = -70; this.reserve(x, z, 12, 24, .1); const g = G(x, z); this.building(x, z, 9, 16, 7, .1, { lay: T.PLASTER, bay: 3, fl: 7, col: '#fbf8f0', roof: 'gable', rh: 5, rcol: '#a3452c' }); g.box(x + 1, 0, z + 10, 5, 15, 5, .1, '#fbf8f0', { lay: T.PLASTER }); g.hip(x + 1, 15, z + 10, 5, 5, 10, .1, '#5b5f66', 0); }
    { const x = 712, z = -372; this.reserve(x, z, 10, 10, 0); const g = G(x, z); g.add(new THREE.CylinderGeometry(3, 4.8, 13, 10), mat4(x, 6.5, z), '#f3e6cc'); g.add(new THREE.ConeGeometry(3.6, 4, 10), mat4(x, 15, z), '#7a4a3c'); for (let i = 0; i < 4; i++) g.add(new THREE.BoxGeometry(1.5, 9, .15).translate(0, 5, 0), mat4(x, 13, z + 4, 0, 1, 1, 1, 0, i * Math.PI / 2 + .4), '#e9ddc4'); }
    { const x = -80, z = -240, g = S(x, z); this.reserve(x, z, 46, 34, 0, false); const s = new THREE.CircleGeometry(15, 26); s.rotateX(-Math.PI / 2); g.add(s, mat4(x, -.05, z, 0, 1.35, 1, 1), '#d8ccae'); const p = new THREE.CircleGeometry(13, 26); p.rotateX(-Math.PI / 2); g.add(p, mat4(x, -.02, z, 0, 1.35, 1, 1), '#6fa9bd'); this.addBox(x, z, 32, 22, 0); }
  }
  finish() {
    this.big = []; this.small = [];
    for (const c of this.chunks.values()) {
      for (const [k, m] of [['big', this.mat], ['small', this.mat], ['deco', this.decoMat]]) { if (c[k].empty) continue; const me = new THREE.Mesh(c[k].build(), m); me.matrixAutoUpdate = false; me.receiveShadow = true; me.castShadow = k !== 'deco'; c[k] = me; this.group.add(me); me.userData.c = c; (k === 'big' ? this.big : this.small).push(me); }
    }
    this.signMat = new THREE.MeshLambertMaterial({ map: this.atlasTex, alphaTest: .4, emissive: '#ffffff', emissiveMap: this.atlasTex, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); this.group.add(this.signMesh()); this.winter();
    // Ampellichter
    const bm = this.bulbMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(.14, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), this.bulbs.length); this.bulbs.forEach((o, i) => { bm.setMatrixAt(i, mat4(o.x, o.y, o.z, o.r)); bm.setColorAt(i, new THREE.Color(0)); o.on = -1; }); bm.frustumCulled = false; this.group.add(bm);
    // Lichtkegel der Laternen auf dem Boden
    this.poolMat = glowMaterial('#ffb768'); this.group.add(this.poolMesh = poolMesh(this.pools, this.poolMat));
  }
  water() {
    const m = this.waterMat = new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color('#2f7f96') } }]), vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex>
      }`.replace('vW; #inc', 'vW;\n#inc').replace('; #include <fog_vertex>', ';\n#include <fog_vertex>\n'), fragmentShader: `uniform vec3 uC,uSky; uniform float uTime,uNight; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      void main(){ vec2 p=vW.xz; float a=sin(p.x*.21+uTime*.9+sin(p.y*.13+uTime*.5)*2.)+sin(p.y*.37-uTime*1.1+sin(p.x*.09)*3.); float b=sin(p.x*.9+p.y*.7+uTime*1.7)*sin(p.y*1.1-p.x*.5-uTime*1.3);
        vec3 n=normalize(vec3(a*.05+b*.05,1.,b*.06-a*.04)); vec3 v=normalize(cameraPosition-vW); float f=pow(1.-max(0.,dot(v,n)),3.);
        vec3 c=mix(uC*(1.-.85*uNight),uSky,.18+.7*f)+smoothstep(.55,1.,b*a*.5)*.18*(1.-.8*uNight); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` }); Object.assign(m.uniforms, { uSky: env.uSky, uTime: env.uTime, uNight: env.uNight });
    const g = new THREE.PlaneGeometry(4200, 1900); g.rotateX(-Math.PI / 2); const w = new THREE.Mesh(g, m); w.position.set(200, -1.7, COAST + 949); this.group.add(w);
  }
  update(cam, t, dt, rain) {
    const far = this.q.far, sm = this.q.small; for (const m of this.big) { const c = m.userData.c; m.visible = Math.hypot(c.x - cam.x, c.z - cam.z) < far + 130; } for (const m of this.small) { const c = m.userData.c; m.visible = Math.hypot(c.x - cam.x, c.z - cam.z) < sm + 110; }
    const B = this.bulbs; let ch = false; for (let i = 0; i < B.length; i += 3) { const s = signal(B[i].n, B[i].g, t); if (B[i].on === s) continue; B[i].on = s; ch = true; const f = [[1, 0, 0], [1, 1, 0], [0, 0, 1], [0, 1, 0]][s]; for (let k = 0; k < 3; k++) this.bulbMesh.setColorAt(i + k, C.set(['#ff2a1c', '#ffb000', '#1cff7a'][k]).multiplyScalar(f[k] ? 1 : .045)); } if (ch) this.bulbMesh.instanceColor.needsUpdate = true;
    this.winterG.visible = env.uSnow.value > .15; const n = env.uNight.value; this.poolMat.uniforms.uI.value = n * .55; this.poolMesh.visible = n > .02; this.signMat.emissiveIntensity = .4 * n;
    this.wheel.rotation.z = env.uTime.value * .05; for (let i = 0; i < 12; i++) { const a = env.uTime.value * .05 + i / 12 * 6.2832; this.cabins.setMatrixAt(i, M.makeTranslation(-40 + Math.cos(a) * 15, 18.5 + Math.sin(a) * 15, 381)); } this.cabins.instanceMatrix.needsUpdate = true;
    this.turb.forEach((p, i) => this.rotors.setMatrixAt(i, mat4(p[0], p[1], p[2], .6, 1, 1, 1, 0, env.uTime.value * (.8 + i * .07) + i))); this.rotors.instanceMatrix.needsUpdate = true;
  }
}
const C = new THREE.Color(), M = new THREE.Matrix4();
export const woods = (x, z) => x > 285 && (Math.sin(x * .011 + 1.3) + Math.sin(z * .017 + x * .006) > .75 || (x > 380 && x < 540 && z > -300 && z < -120));
export function sat(a, b) { // Überschneidung zweier gedrehter Rechtecke
  const dx = b.x - a.x, dz = b.z - a.z; for (const [o, p] of [[a, b], [b, a]]) for (const [ux, uz, h] of [[o.c, -o.s, o.hw], [o.s, o.c, o.hd]]) { const d = Math.abs(dx * ux + dz * uz), r = p.hw * Math.abs(p.c * ux - p.s * uz) + p.hd * Math.abs(p.s * ux + p.c * uz); if (d > h + r) return false; } return true;
}
function smoothGeo(g) { // doppelte Ecken zusammenlegen
  const p = g.attributes.position, m = new Map(), pos = [], idx = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!m.has(k)) { m.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(m.get(k)); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(pos.slice(), 3)); o.setIndex(idx); return o;
}
export function glowMaterial(col) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uI: { value: 0 }, uC: { value: new THREE.Color(col) } }, vertexShader: 'varying vec2 vU; void main(){vU=uv;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}', fragmentShader: 'varying vec2 vU; uniform float uI; uniform vec3 uC; void main(){float d=length(vU-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(uC*a*a*uI,1.);\n#include <colorspace_fragment>\n}' }); }
function poolMesh(list, mat) { const p = [], u = [], i = []; for (const [x, z, r] of list) { const b = p.length / 3; p.push(x - r, .17, z + r, x + r, .17, z + r, x + r, .17, z - r, x - r, .17, z - r); u.push(0, 0, 1, 0, 1, 1, 0, 1); i.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; return m; }
