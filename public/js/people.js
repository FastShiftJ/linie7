// Menschen: eine einzige instanzierte Figur, Gehen und Sitzen laufen im Vertex-Shader.
import * as THREE from '../vendor/three.module.min.js';
import { nodes, edges, kerb, cornerCurve, signal, greenLeft, clamp, TRIM, HW } from './network.js';
import { Geo } from './builder.js';

const SHIRT = ['#d7443e', '#2f6fb0', '#e9b43a', '#3d8f6a', '#f0ede4', '#7d4f8f', '#e07b39', '#35424c', '#c98aa6', '#6fa8b8', '#f2d5b0'], PANTS = ['#2d3a4f', '#4a4a4c', '#6b5a48', '#23303a', '#8a8f94', '#40566b'], SKIN = ['#f2c9a5', '#e0a878', '#b87a4e', '#8a5636', '#5e3a26', '#f6d6bb'], HAIR = ['#2b1d16', '#5a3a22', '#a8743c', '#d9b56a', '#8f8f90', '#e8e6e0', '#7a2f1c'];
const HATS = ['#d7443e', '#2f6fb0', '#e9b43a', '#f0ede4', '#3d8f6a', '#8a4fb0'];
export const tint = h => { C.set(h); return [C.r, C.g, C.b]; };
const MAX = 300, M = new THREE.Matrix4(), C = new THREE.Color();

function figure() { // Teile: 0 Rumpf, 1/2 Oberschenkel, 3/4 Unterschenkel, 5/6 Arme; Farbe: 0 Haut, 1 Oberteil, 2 Hose, 3 Haar, 4 Schuhe
  const g = new Geo(), part = [], slot = [], put = (p, c, f) => { const a = g.p.length / 3; f(); for (let i = a; i < g.p.length / 3; i++) { part.push(p); slot.push(c); } };
  const cap = (x, y, z, w, h, d, tw = .8) => { const q = new THREE.CylinderGeometry(w * tw / 2, w / 2, h, 8); q.scale(1, 1, d / w); q.translate(x, y + h / 2, z); g.add(q); };
  put(0, 1, () => { cap(0, .84, 0, .36, .56, .24, 1.12); const s = new THREE.SphereGeometry(.2, 8, 5, 0, 6.3, 0, 1.57); s.scale(1, .35, .66); s.translate(0, 1.4, 0); g.add(s); }); put(0, 2, () => cap(0, .76, 0, .34, .14, .24, 1.02));
  put(0, 0, () => { cap(0, 1.42, 0, .11, .12, .11, 1); const s = new THREE.SphereGeometry(.125, 10, 8); s.scale(.92, 1.12, 1); s.translate(0, 1.63, .01); g.add(s); });
  put(0, 3, () => { const s = new THREE.SphereGeometry(.142, 10, 6, 0, 6.3, 0, 1.75); s.scale(.95, 1.1, 1.02); s.rotateX(-.38); s.translate(0, 1.655, -.012); g.add(s); });
  for (const k of [0, 1]) { const x = k ? .095 : -.095; put(1 + k, 2, () => cap(x, .42, 0, .165, .42, .18, 1.05)); put(3 + k, 2, () => cap(x, .08, 0, .13, .36, .14, 1.2)); put(3 + k, 4, () => g.box(x, 0, .04, .11, .09, .26)); const ax = k ? .235 : -.235; put(5 + k, 1, () => cap(ax, 1.02, 0, .1, .4, .11, 1.1)); put(5 + k, 0, () => cap(ax, .8, .01, .075, .23, .08, 1)); }
  const b = g.build(); b.deleteAttribute('aUv'); b.deleteAttribute('aCol'); b.deleteAttribute('aLay'); const d = new Float32Array(part.length * 2); part.forEach((p, i) => { d[i * 2] = p; d[i * 2 + 1] = slot[i]; }); b.setAttribute('aP', new THREE.BufferAttribute(d, 2)); return b;
}
const VERT = `attribute vec2 aP; attribute vec4 iAnim; `;
const POSE = `{ float ph=iAnim.x,am=iAnim.y,si=iAnim.z; float p=aP.x; float sd=mod(p,2.)<.5?-1.:1.; float a=0.;
  if(p>.5&&p<4.5){ if(p>2.5){ float kn=mix(max(0.,-sin(ph*1.+ (sd>0.?0.:3.1416)-.9))*am*1.1, 1.5, si); float y=transformed.y-.44,z=transformed.z; transformed.y=.44+y*cos(kn)-z*sin(kn); transformed.z=z*cos(kn)-y*sin(kn)*-1.; }
    a=mix(sin(ph)*sd*am*.62,1.5,si); float y=transformed.y-.84,z=transformed.z; transformed.y=.84+y*cos(a)+z*sin(a)*1.; transformed.z=z*cos(a)-y*sin(a); }
  else if(p>4.5){ a=mix(-sin(ph)*sd*am*.55*-1.,.75,si)+iAnim.w*(sd>0.?2.6:0.); float y=transformed.y-1.38,z=transformed.z; transformed.y=1.38+y*cos(a)+z*sin(a); transformed.z=z*cos(a)-y*sin(a); }
  transformed.y+=abs(cos(ph))*am*.035; }`;
export class People {
  constructor(scene, q) {
    const g = figure(), n = MAX; this.a = {}; for (const [k, s] of [['iAnim', 4], ['iSh', 3], ['iPa', 3], ['iSk', 3], ['iHa', 3]]) { const at = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.a[k] = at; }
    const mat = new THREE.MeshLambertMaterial(); const inj = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT + 'attribute vec3 iSh,iPa,iSk,iHa; varying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + POSE + ' vQ=aP.y<.5?iSk:aP.y<1.5?iSh:aP.y<2.5?iPa:aP.y<3.5?iHa:vec3(.03,.03,.035);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <color_fragment>', 'diffuseColor.rgb=vQ;'); }; mat.onBeforeCompile = inj;
    const dm = new THREE.MeshDepthMaterial(); dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + POSE); };
    this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.customDepthMaterial = dm; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.mesh); this.n = 0; this.id = 0;
  }
  look(r = Math.random) { const c = (a) => { C.set(a[r() * a.length | 0]); return [C.r, C.g, C.b]; }, kid = r() < .1, q = c(HAIR), hat = this.winter && r() < .65; return { sh: c(SHIRT), pa: c(PANTS), sk: c(SKIN), ha: hat ? c(HATS) : q, h: kid ? .68 + r() * .1 : .92 + r() * .16, w: .92 + r() * .2, kid, ph: r() * 6 }; }
  begin() { this.n = 0; }
  // m = Zusatzmatrix (z. B. Bus), sonst Weltkoordinaten
  // lx, lz = Neigung (Fliehkraft, Bremsen) in Koordinaten des Elternteils
  draw(l, x, y, z, ry, walk = 0, sit = 0, wave = 0, parent = null, lx = 0, lz = 0) {
    if (this.n >= MAX) return; const i = this.n++, c = Math.cos(ry), s = Math.sin(ry), h = l.h, w = l.h * l.w; M.set(c * w, lx * h, s * w, x, 0, h, 0, y - sit * .42 * h, -s * w, lz * h, c * w, z, 0, 0, 0, 1); if (parent) M.premultiply(parent); M.toArray(this.mesh.instanceMatrix.array, i * 16);
    const A = this.a; A.iAnim.setXYZW(i, l.ph, walk, sit, wave); A.iSh.setXYZ(i, ...l.sh); A.iPa.setXYZ(i, ...l.pa); A.iSk.setXYZ(i, ...l.sk); A.iHa.setXYZ(i, ...l.ha);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; for (const k in this.a) this.a[k].needsUpdate = true; }
}

// --- Fußgänger auf den Gehwegen ---
const OFF = 1.9;
export class Pedestrians {
  constructor(people, count) { this.p = people; this.count = count; this.list = []; this.crossing = []; }
  spot(e, dir, s) { const p = e.poly.at(s), k = (kerb(e, s, dir) + OFF) * (dir ? -1 : 1); return { x: p.x - p.tz * k, z: p.z + p.tx * k }; }
  spawn(cx, cz, any) {
    for (let k = 0; k < 8; k++) { const e = edges[Math.random() * edges.length | 0]; if (e.kind === 'l') continue; const s = TRIM + 6 + Math.random() * (e.len - 2 * TRIM - 12), d = Math.random() < .5 ? 0 : 1, q = this.spot(e, d, s), r = Math.hypot(q.x - cx, q.z - cz); if (r > 170 || (!any && r < 70)) continue;
      return { l: this.p.look(), st: 'walk', e, side: d, s, dir: Math.random() < .5 ? 1 : -1, v: 1.1 + Math.random() * .5, x: q.x, z: q.z, ry: 0, wait: 0, jump: 0, lane: (Math.random() - .5) * 1.4 }; } return null;
  }
  update(dt, t, focus, bus, traffic, rain) {
    const want = Math.round(this.count * (1 - .35 * rain)); for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; if (Math.hypot(p.x - focus.x, p.z - focus.z) > 190) this.list.splice(i, 1); }
    if (this.list.length < want) { const p = this.spawn(focus.x, focus.z, this.list.length < want * .5); if (p) this.list.push(p); }
    this.crossing.length = 0; let hit = null;
    for (const p of this.list) {
      let tx, tz, mv = p.v;
      if (p.jump > 0) { p.jump -= dt; p.x += p.jx * dt * 3.2; p.z += p.jz * dt * 3.2; p.l.ph += dt * 14; this.p.draw(p.l, p.x, Math.sin(Math.max(0, p.jump) * 3.4) * .5 + .1, p.z, p.ry, 1, 0, 1); continue; }
      if (p.st === 'walk') {
        p.s += p.dir * p.v * dt; const end = p.dir > 0 ? p.e.len - TRIM - 2.4 : TRIM + 2.4; const q = this.spot(p.e, p.side, p.s), g = p.e.poly.at(p.s); tx = q.x + g.tx * 0 - g.tz * p.lane * (p.side ? -1 : 1) * .5; tz = q.z + g.tx * p.lane * (p.side ? -1 : 1) * .5;
        if ((end - p.s) * p.dir <= 0) { const n = nodes[p.dir > 0 ? p.e.b : p.e.a], a = n.arms.find(a => a.e === p.e); p.n = n; p.a = a; p.st = a.cross && Math.random() < .5 ? 'wait' : 'corner'; p.wait = 0; p.k = 0;
          // Seite aus Sicht der Kreuzung: rechts (+) oder links (−)
          p.right = (p.side === 0) !== (a.end === 1); if (p.st === 'corner') this.corner(p); }
      } else if (p.st === 'corner') {
        const c = p.path[p.k]; tx = c[0]; tz = c[1]; if (Math.hypot(tx - p.x, tz - p.z) < .5 && ++p.k >= p.path.length) { const a = p.next; p.e = a.e; p.side = (p.nr ? 0 : 1) ^ (a.end ? 1 : 0); p.dir = a.end ? -1 : 1; p.s = a.end ? a.e.len - TRIM - 2.4 : TRIM + 2.4; p.st = 'walk'; }
      } else if (p.st === 'wait') {
        mv = 0; p.wait += dt; const go = p.n.signal ? signal(p.n, p.a.group, t) === 0 && greenLeft(p.n, 1 - p.a.group, t) > 6 && !(Math.abs(bus.v) > .6 && Math.hypot(bus.x - p.x, bus.z - p.z) < 16) : this.gap(p, bus, traffic); tx = p.x; tz = p.z; const u = TRIM + 2.4, s = p.a.end ? p.e.len - u : u, o = this.spot(p.e, 1 - p.side, s); p.ry = Math.atan2(o.x - p.x, o.z - p.z); if (go) { p.st = 'cross'; p.ox = o.x; p.oz = o.z; }
      } else { tx = p.ox; tz = p.oz; mv = p.v * 1.25; this.crossing.push(p); { const d = Math.hypot(tx - p.x, tz - p.z) || 1; if (Math.abs(bus.v) > .6 && bus.hitPoint(p.x + (tx - p.x) / d * 1.5, p.z + (tz - p.z) / d * 1.5, .6)) mv = 0; } if (Math.hypot(tx - p.x, tz - p.z) < .4) { p.side = 1 - p.side; p.dir = -p.dir; p.dir = p.a.end ? -1 : 1; p.s = p.a.end ? p.e.len - TRIM - 2.4 : TRIM + 2.4; p.st = 'walk'; } }
      if (mv) { const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d > .01) { const m = Math.min(d, mv * dt * (p.st === 'walk' ? 1.6 : 1)); p.x += dx / d * m; p.z += dz / d * m; if (d > .02) { let w = Math.atan2(dx, dz) - p.ry; w = Math.atan2(Math.sin(w), Math.cos(w)); p.ry += w * Math.min(1, dt * 8); } } p.l.ph += dt * mv * 4.6; }
      // Ausweichsprung vor dem Bus
      const b = bus.hitPoint(p.x, p.z, .35); if (b && Math.abs(bus.v) > .6) { p.jump = .9; p.jx = b.x; p.jz = b.z; hit = p; }
      this.p.draw(p.l, p.x, p.st === 'cross' ? .02 : .14, p.z, p.ry, mv ? 1 : 0);
    }
    return hit;
  }
  corner(p) { const n = p.n, i = p.a.i, N = n.arms.length, j = p.right ? i : (i + N - 1) % N, c = cornerCurve(n, j, HW + OFF); p.path = p.right ? c : c.reverse(); p.next = n.arms[p.right ? (i + 1) % N : (i + N - 1) % N]; p.nr = !p.right; if (p.next.e.kind === 'l') { p.next = p.a; p.nr = p.right; p.path = [[p.x, p.z]]; } }
  gap(p, bus, traffic) { if (p.wait < .8) return false; const x = p.n.x + (p.x - p.n.x) * .8, z = p.n.z + (p.z - p.n.z) * .8; if (Math.hypot(bus.x - x, bus.z - z) < 14 + Math.abs(bus.v) * (this.p.winter ? 6 : 4.5)) return false; for (const c of traffic.cars) if (c.v > 2 && Math.hypot(c.x - x, c.z - z) < 8 + c.v * 2.2) return false; return true; }
}
