// Baustellen: gesperrte Straße mit Umleitung und eine Engstelle mit Leitkegeln auf der Strecke.
import * as THREE from '../vendor/three.module.min.js';
import { edges, lanes, nodes, buildPath, clamp, TRIM, HW, kerb } from './network.js';
import { T } from './textures.js';
import { Geo, mat4 } from './builder.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), pick = a => a[Math.random() * a.length | 0];
const OFF = 3.72; // Abstand der Leitkegel von der Straßenmitte in der Engstelle
export function resetRoads() { for (const e of edges) e.closed = false; for (const l of lanes) l.narrow = null; }
// Sucht eine Sperrung, für die es einen brauchbaren Umweg gibt, und eine gerade Stelle für die Engstelle
export function planWorks(stops) {
  resetRoads(); const a = buildPath(stops[0].lane, stops), own = new Set(stops.map(s => s.e)), opt = []; if (!a) return null;
  for (const e of new Set(a.lanes.map(l => l.e))) { if (own.has(e) || nodes[e.a].arms.length < 3 || nodes[e.b].arms.length < 3) continue; e.closed = true; const b = buildPath(stops[0].lane, stops); e.closed = false; if (b && b.len - a.len < 850) opt.push(e); }
  const edge = opt.length ? pick(opt) : null; if (edge) edge.closed = true; const path = buildPath(stops[0].lane, stops), at = edge ? a.lanes.findIndex(l => l.e === edge) : -1;
  const ok = path.lanes.filter((l, i) => i && !stops.some(s => s.lane === l) && l.e.kind !== 'l' && l.len > 92 && !l.e.bays.some(s => s.dir === l.dir)); let narrow = null; if (ok.length) { const l = pick(ok), L = Math.min(44, l.e.len - 2 * TRIM - 52), s = TRIM + 26 + Math.random() * Math.max(0, l.e.len - 2 * TRIM - 52 - L); narrow = l.narrow = { a: s, b: s + L, lane: l }; }
  return edge || narrow ? { edge, lane: at < 0 ? null : a.lanes[at], split: at < 0 ? null : a.lanes[at].from, old: a.lanes, path, narrow } : null;
}
// Ein beliebiges Straßenstück für die freie Fahrt sperren
export function planFree(keep) { resetRoads(); const o = edges.filter(e => e.kind !== 'l' && nodes[e.a].arms.length > 2 && nodes[e.b].arms.length > 2 && !e.bays.length && !keep.includes(e)); const e = pick(o); if (!e) return null; e.closed = true; return { edge: e, lane: e.lanes[0], split: e.lanes[0].from, old: [], path: null, narrow: null }; }

export class Works {
  constructor(scene, world) {
    this.scene = scene; this.w = world; this.g = null; this.cones = []; this.men = [];
    const c = new Geo(); c.box(0, 0, 0, .42, .05, .42, 0, '#e2541c'); for (const [y, r0, r1, h, col] of [[.05, .15, .115, .2, '#f0601f'], [.25, .115, .085, .16, '#ffffff'], [.41, .085, .06, .14, '#f0601f'], [.55, .06, .035, .12, '#ffffff']]) c.add(new THREE.CylinderGeometry(r1, r0, h, 9), mat4(0, y + h / 2, 0), col);
    this.cm = new THREE.InstancedMesh(c.build(), world.mat, 40); this.cm.frustumCulled = false; this.cm.castShadow = true; this.cm.visible = false; scene.add(this.cm);
    this.lm = new THREE.MeshBasicMaterial({ color: '#ffb000', toneMapped: false }); this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 8, 6), this.lm, 40); this.lamps.frustumCulled = false; this.lamps.visible = false; scene.add(this.lamps);
  }
  clear() { resetRoads(); if (this.g) { this.scene.remove(this.g); this.g.traverse(o => o.geometry?.dispose()); this.g = null; this.w.dropTemp(); } this.cones = []; this.men = []; this.cm.visible = this.lamps.visible = false; this.plan = null; this.arm = null; }
  solid(x, z, w, d, r) { this.w.addBox(x, z, w, d, r).tmp = 1; }
  build(p) { // p aus planWorks; Straßen sind dort schon gesperrt
    this.plan = p; const W = this.w, g = this.g = new THREE.Group(), G = new Geo(), lamps = []; this.scene.add(g);
    const post = (l, u, cell, w, h, y = 2.4) => { const s = W.onLane(l, u, W.curb(l, u) + .85); G.box(s.x - Math.sin(s.r) * .05, 0, s.z - Math.cos(s.r) * .05, .07, y + h / 2, .07, s.r, '#8b9194'); W.sign(cell, s.x, y, s.z, w, h, s.r); };
    if (p.edge) {
      for (const l of p.edge.lanes) { // Absperrung an beiden Enden
        const u = TRIM + 8.6, c = W.onLane(l, u, 0), F = (a, b) => { const q = W.onLane(l, u + b, a); return [q.x, q.z]; }; for (const a of [-3, 0, 3]) { for (const y of [.42, .86]) for (let k = 0; k < 6; k++) { const q = F(a - 1.17 + k * .467, 0); G.box(q[0], y, q[1], .468, .24, .06, c.r, (k + (y > .5)) % 2 ? '#f6f6f2' : '#d3202c', { bottom: true }); } for (const s of [-1.15, 1.15]) { const q = F(a + s, 0); G.box(q[0], 0, q[1], .07, 1.15, .07, c.r, '#6d7679'); G.box(q[0], 0, q[1], .12, .08, .8, c.r, '#3a4044'); lamps.push([q[0], 1.26, q[1]]); } }
        const q = F(0, -.12); G.box(F(0, 0)[0], 1.1, F(0, 0)[1], .07, 1.2, .07, c.r, '#6d7679'); W.sign('sperr', q[0], 2, q[1], 1, 1, c.r); this.solid(c.x, c.z, 9.4, .5, c.r);
      }
      const l = p.lane, at = (u, o) => W.onLane(l, u, o), U = TRIM + 17, c = at(U + 8, 0), r = c.h; // Baugrube hinter der Absperrung
      { const a = at(U + 13, 1.9), hw = 2, hd = 5; const cs = Math.cos(r), sn = Math.sin(r), K = (x, z) => [a.x + x * cs + z * sn, .02, a.z - x * sn + z * cs]; G.quad(K(-hw, hd), K(hw, hd), K(hw, -hd), K(-hw, -hd), T.CROP, '#5a4634', [0, 0, 1, 0, 1, 2, 0, 2]); this.solid(a.x, a.z, 4.4, 10.4, r); }
      const pile = (u, o, s, col) => { const q = at(u, o); G.add(new THREE.ConeGeometry(1.7 * s, 1.25 * s, 9), mat4(q.x, .6 * s, q.z, u), col, T.CROP); G.add(new THREE.ConeGeometry(1.1 * s, .8 * s, 8), mat4(q.x + 1.2 * s, .38 * s, q.z + .6 * s, u), col, T.CROP); }; pile(U + 22, 2, 1.2, '#d9b87a'); pile(U + 27, -1.8, 1, '#8f8f8a'); pile(U + 3, 3, .8, '#7a5a3e');
      { const q = at(U + 1.5, HW + 2.4); G.box(q.x, .14, q.z, 1.1, 2.2, 1.1, r, '#2f7fc1'); G.box(q.x, 2.34, q.z, 1.2, .16, 1.2, r, '#f4f4f0'); this.solid(q.x, q.z, 1.1, 1.1, r); const k = at(U + 13, HW + 2.2); G.box(k.x, .14, k.z, 2.1, 2.3, 5.4, r, '#f07a2a', { lay: T.CONT, nd: .5 }); this.solid(k.x, k.z, 2.1, 5.4, r); }
      { // Bagger: Fahrwerk fest, Oberwagen dreht sich, Ausleger gräbt
        const q = at(U + 8, -2); for (const s of [-1, 1]) { const o = [q.x + Math.cos(r) * s * .95, q.z - Math.sin(r) * s * .95]; G.box(o[0], .02, o[1], .5, .75, 3.1, r, '#2b2f31'); G.box(o[0], .2, o[1], .52, .38, 2.5, r, '#50575a'); } this.solid(q.x, q.z, 2.6, 3.6, r);
        const B = new Geo(), Y = '#ffb81c'; B.box(0, .75, 0, 2.3, .25, 2.6, 0, '#3a4044'); B.box(0, 1, -.55, 2.3, 1.05, 1.6, 0, Y); B.box(-.62, 1, .72, 1, 1.75, 1.35, 0, '#33444c', { top: 0 }); B.box(-.62, 2.75, .72, 1.1, .12, 1.45, 0, Y); B.box(0, 2.05, -.9, .5, .5, .3, 0, '#50575a');
        const A = new Geo(); A.box(0, -.16, 1.4, .34, .42, 3, 0, Y, { bottom: true }); const S = new Geo(); S.box(0, -2.1, 0, .28, 2.2, .34, 0, Y, { bottom: true }); S.box(0, -2.7, .1, .95, .65, .75, 0, '#50575a', { bottom: true });
        const me = q => { const m = new THREE.Mesh(q.build(), W.mat); m.castShadow = true; m.receiveShadow = true; return m; }, body = me(B), arm = me(A), stick = me(S); body.position.set(q.x, 0, q.z); arm.position.set(.45, 1.55, .55); stick.position.set(0, .05, 2.85); arm.add(stick); body.add(arm); g.add(body); this.arm = { body, arm, stick, r };
      }
      const man = (u, o, face, job) => { const q = at(u, o); this.men.push({ x: q.x, z: q.z, y: Math.abs(o) > HW ? .14 : .02, ry: r + face, job, l: this.look() }); }; man(U + 6.6, 2.6, 0, 'dig'); man(U + 7.4, .9, -.7, 'look'); man(U + 5.8, .6, .3, 'look'); man(TRIM + 11.5, -1.2, Math.PI, 'wave');
      // Umleitungsschilder auf der Ausweichstrecke
      if (p.path) { const Ls = p.path.lanes, old = new Set(p.old); for (let i = 0; i < Ls.length - 1; i++) { if (old.has(Ls[i]) && old.has(Ls[i + 1])) continue; const c = p.path.signals[i].c; post(Ls[i], Ls[i].e.len - TRIM - 17, 'uml' + c.turn, 2.5, .78, 2.5); }
        const pre = Ls[Ls.findIndex((l, i) => l.to === p.split && !old.has(Ls[i + 1]))]; if (pre && pre.e.len > 100) post(pre, pre.e.len - TRIM - 40, 'bau', 1, 1); }
    }
    if (p.narrow) {
      const { lane: l, a, b } = p.narrow; post(l, a - 30 > TRIM + 3 ? a - 30 : TRIM + 3, 'bau', 1, 1); post(l, a - 13, 'v30', .85, .85);
      const add = (u, o) => { const q = W.onLane(l, u, o); this.cones.push({ x: q.x, y: 0, z: q.z, ry: 0, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0, hit: false }); }; for (let u = a; u <= b + .1; u += 4) add(u, clamp(HW - .15 - (u - a) * .09, OFF, HW)); for (const k of [3, 6]) add(b + k, OFF + k * .09);
      const q = W.onLane(l, a + 12, 7.1), r = q.h; G.box(q.x, .14, q.z, 2, 1.1, 2.6, r, '#ffb81c'); G.box(q.x, 1.24, q.z, 1.4, .5, 1.6, r, '#50575a'); this.solid(q.x, q.z, 2, 2.6, r); for (const [u, o] of [[a, HW + .55], [b, HW + .55]]) { const s = W.onLane(l, u, o); G.box(s.x, .14, s.z, .06, 1, .06, r, '#6d7679'); lamps.push([s.x, 1.25, s.z]); G.box(s.x, .5, s.z, .3, .55, .05, r, '#d3202c'); }
      const h = W.onLane(l, a + 20, 7); G.add(new THREE.ConeGeometry(1.2, .9, 9), mat4(h.x, .55, h.z), '#d9b87a', T.CROP); for (const [u, o, f, j] of [[a + 16, 6.2, 1.2, 'dig'], [a + 24, 6.4, -1.5, 'look']]) { const s = W.onLane(l, u, o); this.men.push({ x: s.x, z: s.z, y: .14, ry: r + f, job: j, l: this.look() }); }
    }
    const m = new THREE.Mesh(G.build(), W.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m, W.signMesh()); lamps.forEach((q, i) => i < 40 && this.lamps.setMatrixAt(i, M.makeTranslation(...q))); this.lamps.count = Math.min(40, lamps.length); this.lamps.instanceMatrix.needsUpdate = true; this.lamps.visible = lamps.length > 0; this.cm.count = Math.min(40, this.cones.length); this.cm.visible = this.cones.length > 0; this.drawCones();
  }
  look() { const c = h => { const k = new THREE.Color(h); return [k.r, k.g, k.b]; }; return { sh: c('#ff7a1a'), pa: c('#2f3f55'), sk: c(pick(['#f2c9a5', '#b87a4e', '#8a5636'])), ha: c('#ffd21f'), h: 1.02, w: 1.1, ph: Math.random() * 6 }; }
  drawCones() { this.cones.forEach((c, i) => i < 40 && this.cm.setMatrixAt(i, M.compose(P.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.rx, c.ry, c.rz)), ONE))); this.cm.instanceMatrix.needsUpdate = true; }
  // liefert die Zahl der in diesem Schritt umgeworfenen Leitkegel
  step(dt, bus) {
    if (!this.cones.length) return 0; let n = 0, mv = false; const v = Math.abs(bus.v);
    for (const c of this.cones) {
      if (!c.hit && v > .3 && bus.hitPoint(c.x, c.z, .1)) { const h = bus.hitPoint(c.x, c.z, .1), s = Math.sign(bus.v); c.hit = true; n++; c.vx = bus.fx * v * .7 * s + h.x * (1 + Math.random() * 1.5); c.vz = bus.fz * v * .7 * s + h.z * (1 + Math.random() * 1.5); c.vy = 1.4 + v * .14; c.sp = 5 + Math.random() * 5; }
      if (c.hit && !c.rest) { mv = true; c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.sp * dt * .8; c.ry += c.sp * dt * .5; if (c.y < .1 && c.vy < 0) { c.y = .1; c.vy *= -.35; c.vx *= .55; c.vz *= .55; c.sp *= .5; if (Math.abs(c.vy) < .4) { c.rest = true; c.y = .16; c.rx = Math.PI / 2; } } }
    }
    if (mv) this.drawCones(); return n;
  }
  update(t, people) { // Animationen, einmal pro Bild
    if (!this.g) return; this.lm.color.set(t * 1.3 % 1 < .5 ? '#ffb000' : '#3a2600'); if (this.arm) { const { body, arm, stick, r } = this.arm, k = t * .42 % 1, s = (a, b) => { const q = clamp((k - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, turn = s(.3, .5) - s(.75, .95), dig = s(.02, .28) - s(.55, .7); body.rotation.y = r + Math.PI * -.32 + turn * -1.5; arm.rotation.x = -.42 + (s(.0, .14) - s(.2, .34)) * .55; stick.rotation.x = -.2 + dig * .75; }
    for (const m of this.men) { const w = m.job === 'dig' ? .28 + .22 * Math.sin(t * 3.2) : m.job === 'wave' ? .75 + .25 * Math.sin(t * 5) : 0; people.draw(m.l, m.x, m.y, m.z, m.ry + (m.job === 'look' ? Math.sin(t * .5 + m.x) * .5 : 0), 0, 0, w, null, 0, m.job === 'dig' ? .22 + .12 * Math.sin(t * 3.2) : 0); }
  }
}
