// KI-Verkehr: Autos folgen Fahrspuren, halten Abstand, beachten Ampeln, Vorfahrt, Fußgänger und den Bus.
import * as THREE from '../vendor/three.module.min.js';
import { lanes, signal, clamp, TRIM } from './network.js';
import { Geo } from './builder.js';
import { env } from './textures.js';
import { glowMaterial, sat } from './world.js';

const COL = ['#c9302c', '#f2f2f0', '#2b2f36', '#2f6db3', '#8d979c', '#e8b02e', '#3a7d5c', '#d9d3c4', '#7b2d3b', '#4d5f73', '#e6702e'];
const TYPES = [{ L: 4.2, W: 1.8, H: 1.48, p: .34 }, { L: 4.75, W: 1.84, H: 1.45, p: .26, sedan: 1 }, { L: 4.6, W: 1.88, H: 1.72, p: .2, suv: 1 }, { L: 5.4, W: 2, H: 2.35, p: .14, van: 1 }, { L: 7.6, W: 2.3, H: 3.1, p: .06, truck: 1 }];
const MAXT = 40;

function carGeo(t) {
  const g = new Geo(), slot = [], put = (s, f) => { const a = g.p.length / 3; f(); for (let i = a; i < g.p.length / 3; i++) slot.push(s); }, { L, W, H } = t, hl = L / 2, hw = W / 2;
  const fr = (y0, y1, zb0, zb1, zt0, zt1, w0, w1, s, roof) => put(s, () => { // Pyramidenstumpf, z: hinten → vorn
    const a = [-w0, y0, zb1], b = [w0, y0, zb1], c = [w0, y0, zb0], d = [-w0, y0, zb0], A = [-w1, y1, zt1], B = [w1, y1, zt1], C = [w1, y1, zt0], D = [-w1, y1, zt0]; g.quad(a, b, B, A); g.quad(b, c, C, B); g.quad(c, d, D, C); g.quad(d, a, A, D); if (roof) g.quad(A, B, C, D);
  });
  if (t.truck) { fr(.45, 1.05, -hl, hl, -hl, hl, hw * .8, hw * .8, 2, 1); fr(.5, 1.5, hl - 1.9, hl, hl - 1.9, hl, hw, hw, 0, 1); fr(1.5, 2.3, hl - 1.9, hl, hl - 1.9, hl - .35, hw, hw * .94, 1, 0); fr(2.3, 2.42, hl - 1.9, hl - .35, hl - 1.9, hl - .5, hw * .94, hw * .9, 0, 1); fr(.95, H, -hl, hl - 2.1, -hl, hl - 2.1, hw, hw, 8, 1); }
  else {
    const by = t.van ? 1.2 : t.suv ? .98 : .86; fr(.3, .55, -hl + .06, hl - .06, -hl, hl, hw * .94, hw, 0, 0); fr(.55, by, -hl, hl, -hl + .06, hl - (t.van ? .12 : .16), hw, hw * .96, 0, 1);
    const c0 = t.van ? -hl + .1 : t.sedan ? -hl + .75 : -hl + .12, c1 = t.van ? hl - .55 : hl - 1.05, r0 = t.van ? -hl + .16 : t.sedan ? -hl + 1.5 : -hl + .55, r1 = t.van ? hl - 1.35 : hl - 1.95;
    if (t.van) { fr(by, H - .1, c0, r1 + .1, c0, r1 + .1, hw * .955, hw * .87, 0, 0); fr(by, H - .1, r1, c1, r1, r1 + .12, hw * .96, hw * .872, 1, 0); fr(H - .1, H, r0 - .06, r1 + .12, r0, r1, hw * .87, hw * .8, 0, 1); } else { fr(by, H - .07, c0, c1, r0, r1, hw * .95, hw * .78, 1, 0); fr(H - .07, H, r0, r1, r0 + .1, r1 - .1, hw * .785, hw * .7, 0, 1); const m = (r0 + r1) / 2; for (const s of [-1, 1]) put(0, () => g.quad([s * hw * .957, by, m - s * -.05], [s * hw * .957, by, m - s * .05], [s * hw * .787, H - .07, m - s * .05], [s * hw * .787, H - .07, m + s * .05])); }
  }
  const hy = t.truck ? .85 : .7, wr = t.truck ? .45 : .33; for (const s of [-1, 1]) {
    put(4, () => g.box(s * (hw - .27), hy - .08, hl - .03, .38, .16, .1)); put(5, () => g.box(s * (hw - .24), hy, -hl + .02, .36, .16, .08)); put(s > 0 ? 6 : 7, () => { g.box(s * (hw - .06), hy - .06, hl - .1, .1, .14, .16); g.box(s * (hw - .05), hy, -hl + .06, .1, .16, .12); });
    for (const z of [hl * .62, -hl * .6]) { const c = new THREE.CylinderGeometry(wr, wr, .22, 12); c.rotateZ(Math.PI / 2); c.translate(s * (hw - .1), wr, z); put(2, () => g.add(c)); const r = new THREE.CylinderGeometry(wr * .55, wr * .55, .24, 8); r.rotateZ(Math.PI / 2); r.translate(s * (hw - .1), wr, z); put(3, () => g.add(r)); }
  }
  put(2, () => { g.box(0, .28, hl - .02, W * .86, .16, .08); g.box(0, .28, -hl + .02, W * .86, .16, .08); }); put(3, () => { g.box(0, .48, hl + .01, .5, .11, .03); g.box(0, .5, -hl - .01, .5, .11, .03); });
  const b = g.build(); b.deleteAttribute('aUv'); b.deleteAttribute('aCol'); b.deleteAttribute('aLay'); b.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(slot), 1)); return b;
}
const M = new THREE.Matrix4(), O = {}, O2 = {};
export class Traffic {
  constructor(scene, count) {
    this.cars = []; this.count = count; this.t = 0;
    const mat = this.mat = new THREE.MeshLambertMaterial(); mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uNight: env.uNight, uSky: env.uSky, uTime: env.uTime, uSnow: env.uSnow }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; attribute vec3 iC; attribute vec3 iL; varying vec3 vK; varying vec3 vE; varying float vG; uniform float uNight,uTime,uSnow;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float bl=step(.5,fract(uTime*1.4)); vE=vec3(0.); vG=0.; vK=iC;
        if(aS>.5&&aS<1.5){vK=vec3(.03,.045,.06);vG=1.;} else if(aS>1.5&&aS<2.5) vK=vec3(.02); else if(aS>2.5&&aS<3.5) vK=vec3(.5); else if(aS>3.5&&aS<4.5){vK=vec3(.8);vE=vec3(1.,.93,.78)*(.15+uNight*2.2);} else if(aS>4.5&&aS<5.5){vK=vec3(.4,.02,.02);vE=vec3(1.,.04,.02)*(uNight*.5+iL.x*1.6);} else if(aS>5.5&&aS<6.5){vK=vec3(.7,.3,.03);vE=vec3(1.,.45,.02)*bl*iL.y*1.8;} else if(aS>6.5&&aS<7.5){vK=vec3(.7,.3,.03);vE=vec3(1.,.45,.02)*bl*iL.z*1.8;} else if(aS>7.5) vK=vec3(.82,.81,.77);
        if(aS<.5) vG=.25; if(normal.y>.6&&(aS<.5||aS>7.5)){ vK=mix(vK,vec3(.8,.85,.92),uSnow*.85); vG*=1.-uSnow; }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK,vE; varying float vG; uniform vec3 uSky;').replace('#include <color_fragment>', 'diffuseColor.rgb=vK; totalEmissiveRadiance+=vE;').replace('#include <opaque_fragment>', 'float fr=1.-abs(dot(normalize(vViewPosition),normal)); outgoingLight=mix(outgoingLight,uSky,vG*(.12+.75*fr*fr*fr));\n#include <opaque_fragment>');
    };
    this.mesh = TYPES.map(t => { const g = carGeo(t); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3)); g.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3)); const m = new THREE.InstancedMesh(g, mat, MAXT); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); return m; });
    const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2); this.glowMat = glowMaterial('#fff0cf'); this.glow = new THREE.InstancedMesh(q, this.glowMat, 128); this.glow.frustumCulled = false; this.glow.renderOrder = 3; scene.add(this.glow);
    this.shMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -5, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v; void main(){vec2 p=abs(v-.5)*2.;float a=smoothstep(1.,.55,p.x)*smoothstep(1.,.75,p.y);gl_FragColor=vec4(0.,0.,0.,a*.5);}' }); this.sh = new THREE.InstancedMesh(q.clone(), this.shMat, 128); this.sh.frustumCulled = false; this.sh.renderOrder = 1; scene.add(this.sh);
  }
  clear() { for (const c of this.cars) this.drop(c); this.cars.length = 0; for (const l of lanes) { l.cars.length = 0; for (const c of l.next) { c.occ = 0; c.cars.length = 0; } } }
  drop(c) { const a = c.seg.cars, i = a.indexOf(c); if (i >= 0) a.splice(i, 1); if (c.grant) { c.grant.occ--; c.grant = null; } }
  spawn(f, start) {
    for (let k = 0; k < 6; k++) {
      const l = lanes[Math.random() * lanes.length | 0]; if (l.e.closed) continue; const s = 8 + Math.random() * (l.len - 30); if (s < 5) continue; l.poly.at(s, O); const d = Math.hypot(O.x - f.x, O.z - f.z); if (d > 250 || d < (start ? 32 : 150)) continue; if (l.cars.some(c => Math.abs(c.s - s) < 13)) continue;
      let r = Math.random(), ty = 0; while (r > TYPES[ty].p) r -= TYPES[ty++].p; const t = TYPES[ty], c = { t, ty, col: new THREE.Color(COL[Math.random() * COL.length | 0]), seg: l, s, v: l.limit / 3.6 * .6, lane: l, nx: this.choose(l), grant: null, x: O.x, z: O.z, ry: Math.atan2(O.tx, O.tz), ox: 0, oz: 0, stun: 0, idle: 0, br: 0, f: .86 + Math.random() * .16, hl: t.L / 2 }; l.cars.push(c); l.cars.sort((a, b) => a.s - b.s); this.cars.push(c); return;
    }
  }
  // Nächste Abbiegung: gesperrte Straßen meiden, Landstraßen seltener nehmen
  choose(l) { let o = l.next.filter(x => !x.to.e.closed); if (!o.length) o = l.next; const m = o.filter(x => x.to.e.kind !== 'l' || Math.random() < .5); if (m.length) o = m; return o[Math.random() * o.length | 0]; }
  // Punkt auf dem Weg des Autos, d Meter voraus
  ahead(c, d, o) { let s = c.s + d, g = c.seg; if (s > g.len) { s -= g.len; g = c.seg === c.lane ? c.nx : c.seg.to; if (s > g.len && g.to && g.conf) { s -= g.len; g = g.to; } } return g.poly.at(s, o); }
  mayEnter(c, bus, t) {
    const n = c.nx.node, x = c.nx; if (n.signal) { const s = signal(n, n.arms.find(a => a.e === c.lane.e).group, t); if (s !== 2) return false; }
    for (const k of x.conf) if (k.occ > 0) return false; const last = x.to.cars[0]; if (last && last.s - last.hl < c.t.L + 3 && last.v < 3) return false; const same = x.cars[0]; if (same && same.s < 8) return false;
    // Linksabbieger und Kreuzungen ohne Ampel: entgegenkommende und querende Autos durchlassen
    if (x.turn === 'l' || !n.signal) for (const k of x.conf) { const w = k.from.cars[k.from.cars.length - 1]; if (w && w !== c && w.nx === k && w.v > 2 && k.from.len - w.s < 26 && (n.signal ? (signal(n, n.arms.find(a => a.e === k.from.e).group, t) === 2 && k.turn !== 'l') : (k.from.len - w.s < c.lane.len - c.s - 2))) return false; }
    const bd = Math.hypot(bus.cx - n.x, bus.cz - n.z), op = Math.cos(c.ry) * bus.fz + Math.sin(c.ry) * bus.fx;
    // Bus steht oder fährt noch in der Kreuzung: Querverkehr wartet, bis sie frei ist
    if (bus.idle < 4 && bus.boxes.some(b => Math.hypot(b.x - n.x, b.z - n.z) < 13 + b.hd) && !(op < -.8 && x.turn !== 'l' && Math.abs(bus.steer) < .12) && !(op > .8 && x.turn !== 'l')) return false;
    if (bd < 22 + bus.len / 2) { if (!n.signal && Math.abs(bus.v) > .8) return false; for (let i = 0; i <= x.poly.n; i++) if (bus.hitPoint(x.poly.x[i], x.poly.z[i], 1.6)) return false; } else if ((!n.signal || x.turn === 'l') && bd < 58 && bus.v > 1.5 && (n.x - bus.x) * bus.fx + (n.z - bus.z) * bus.fz > 0 && op < .7) return false;
    return true;
  }
  update(dt, t, focus, bus, peds, yieldTo) {
    const slow = 1 - .22 * env.uSnow.value, want = Math.min(this.count, 60), cars = this.cars; if (cars.length < want) this.spawn(focus, false); let hit = null;
    for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i], d = Math.hypot(c.x - focus.x, c.z - focus.z); if (d > 275 || (c.idle > 40 && d > 45) || (c.hit && c.idle > 5) || c.jam > 9) { this.drop(c); cars.splice(i, 1); } else c.d = d; }
    for (const c of cars) {
      const onLane = c.seg === c.lane; let lim = Math.min(c.lane.limit, onLane ? 999 : c.seg.limit) / 3.6 * c.f * slow, gap = 90, lv = lim; const list = c.seg.cars, k = list.indexOf(c), ld = list[k + 1];
      if (ld) { gap = ld.s - ld.hl - c.s - c.hl; lv = ld.v; } else { const g2 = onLane ? c.nx : c.seg.to, l2 = g2.cars[0]; if (l2) { gap = c.seg.len - c.s + l2.s - l2.hl - c.hl; lv = l2.v; } else if (onLane) { const l3 = c.nx.to.cars[0]; if (l3) { gap = c.seg.len - c.s + c.nx.len + l3.s - l3.hl - c.hl; lv = l3.v; } } }
      if (onLane) {
        const wide = bus.into === c.lane, stop = c.lane.len - 6.4 - c.hl - c.s, rest = wide && stop > 5 + c.v * c.v / 5 ? stop - 5 : stop; // biegt der Bus hier ein, bleibt Platz zum Ausschwenken
        if (!c.grant && rest < 12 + c.v * 1.6 && this.mayEnter(c, bus, t)) { c.grant = c.nx; c.nx.occ++; }
        if (!c.grant && rest > -1.5) { if (rest < gap) { gap = Math.max(.1, rest + 1.6); lv = 0; } } else if (c.grant && c.grant.node.signal && rest > c.v * c.v / 6 + 2 && signal(c.grant.node, c.grant.node.arms.find(a => a.e === c.lane.e).group, t) !== 2) { c.grant.occ--; c.grant = null; }
        const N = c.lane.narrow; if (N && c.s + TRIM > N.a - 22 && c.s + TRIM < N.b + 4) lim = Math.min(lim, 7.6); const tl = c.lane.len - c.s; if (c.nx.turn !== 's' && tl < 32) lim = Math.min(lim, 6.2 + tl * .28);
        if (yieldTo && yieldTo.lane === c.lane && c.s < yieldTo.s - 5) { const g = yieldTo.s - c.s - c.hl; if (g < gap && g < 45 && g > c.v * c.v / 7) { gap = Math.max(.1, g); lv = 0; } }
      }
      if (c.d < 75) { const cross = Math.sin(c.ry) * bus.fx + Math.cos(c.ry) * bus.fz < .5, far = Math.min(34, 7 + c.v * c.v / 5 + c.v); for (let q = c.hl; q < far && q < gap + c.hl; q += 1.5) { this.ahead(c, q, O2); if (bus.hitPoint(O2.x, O2.z, c.idle > 3 && !onLane ? .5 : .95) || (cross && bus.willHit(O2.x, O2.z))) { gap = Math.min(gap, q - c.hl - .6); lv = Math.max(0, bus.v * (O2.tx * bus.fx + O2.tz * bus.fz)); break; } } }
      for (const p of peds) { if (Math.abs(p.x - c.x) > 26 || Math.abs(p.z - c.z) > 26) continue; for (let q = c.hl; q < 9 + c.v * 1.4 && q < gap + c.hl; q += 1.4) { this.ahead(c, q, O2); if (Math.hypot(O2.x - p.x, O2.z - p.z) < 2) { gap = Math.min(gap, q - c.hl - 1.5); lv = 0; break; } } }
      gap = Math.max(.05, gap); const ss = 1.9 + Math.max(0, c.v * 1.15 + c.v * (c.v - lv) / 4.6); let a = 2.1 * (1 - Math.pow(c.v / Math.max(.5, lim), 4) - (ss / gap) ** 2); a = clamp(a, -7.5, 2.1); if (c.stun > 0) { c.stun -= dt; a = -6; }
      c.br += ((a < -.7 || c.v < .3 ? 1 : 0) - c.br) * Math.min(1, dt * 10); c.v = Math.max(0, c.v + a * dt); if (gap < .4) c.v = Math.min(c.v, .1 * gap); c.s += c.v * dt; c.idle = c.v < .15 ? c.idle + dt : 0; c.jam = c.seg !== c.lane && c.v < .7 ? (c.jam || 0) + dt : 0;
      if (c.s > c.seg.len) {
        c.s -= c.seg.len; const from = c.seg; from.cars.splice(from.cars.indexOf(c), 1);
        if (onLane) { if (!c.grant) { c.grant = c.nx; c.nx.occ++; } c.seg = c.nx; } else { c.grant && c.grant.occ--; c.grant = null; c.lane = c.seg = from.to; c.nx = this.choose(c.lane); }
        c.seg.cars.push(c); c.seg.cars.sort((a, b) => a.s - b.s);
      }
      c.seg.poly.at(c.s, O); { const op = O.tx * bus.fx + O.tz * bus.fz, want = bus.into === c.lane && c.d < 60 ? .8 : c.d < 34 && op < -.6 ? .6 : 0; c.sh = (c.sh || 0) + (want - (c.sh || 0)) * Math.min(1, dt * 1.8); O.x -= O.tz * c.sh; O.z += O.tx * c.sh; } let w = Math.atan2(O.tx, O.tz) - c.ry; c.ry += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 12);
      if (c.d < 26) { const box = { x: O.x + c.ox, z: O.z + c.oz, hw: c.t.W / 2, hd: c.hl, c: Math.cos(c.ry), s: Math.sin(c.ry) }; for (const b of bus.boxes) if (sat(b, box)) { const dx = box.x - b.x, dz = box.z - b.z, side = dx * b.c - dz * b.s, fwd = dx * b.s + dz * b.c, nx = Math.abs(side) / b.hw > Math.abs(fwd) / b.hd ? [Math.sign(side) * b.c, -Math.sign(side) * b.s] : [Math.sign(fwd) * b.s, Math.sign(fwd) * b.c]; c.ox += nx[0] * dt * 5; c.oz += nx[1] * dt * 5; const rel = Math.abs(bus.v) + c.v * .5; if (c.stun <= 0 && rel > .5) hit = { c, rel, front: Math.abs(fwd) / b.hd > Math.abs(side) / b.hw && fwd * bus.v > 0 }; c.stun = 2.5; c.v = 0; c.hit = true; } }
      if (c.stun <= 0 && (c.ox || c.oz)) { const m = Math.min(1, dt * Math.min(1.5, c.v * .4)); c.ox -= c.ox * m; c.oz -= c.oz * m; }
      c.x = O.x + c.ox; c.z = O.z + c.oz;
    }
    return hit;
  }
  draw(busLights) {
    const n = TYPES.map(() => 0); let k = 0, g = 0; const night = env.uNight.value;
    for (const c of this.cars) { const m = this.mesh[c.ty], i = n[c.ty]++; if (i >= MAXT) continue; const co = Math.cos(c.ry), si = Math.sin(c.ry); M.makeRotationY(c.ry).setPosition(c.x, 0, c.z); m.setMatrixAt(i, M); m.geometry.attributes.iC.setXYZ(i, c.col.r, c.col.g, c.col.b); const hz = c.stun > 0, on = c.seg !== c.lane || c.lane.len - c.s < 40; m.geometry.attributes.iL.setXYZ(i, c.br, hz || (on && c.nx.turn === 'l') ? 1 : 0, hz || (on && c.nx.turn === 'r') ? 1 : 0);
      if (k < 127) { M.set(co * c.t.W * 1.3, 0, si * c.t.L * 1.15, c.x, 0, 1, 0, .03, -si * c.t.W * 1.3, 0, co * c.t.L * 1.15, c.z, 0, 0, 0, 1); this.sh.setMatrixAt(k++, M); } if (night > .3 && g < 120 && c.d < 160) { const q = c.hl + 5; M.set(co * 5, 0, si * 12, c.x + si * q, 0, 1, 0, .035, -si * 5, 0, co * 12, c.z + co * q, 0, 0, 0, 1); this.glow.setMatrixAt(g++, M); } }
    for (const b of busLights.sh) { M.set(b.c * b.w, 0, b.s * b.l, b.x, 0, 1, 0, .03, -b.s * b.w, 0, b.c * b.l, b.z, 0, 0, 0, 1); this.sh.setMatrixAt(k++, M); }
    this.mesh.forEach((m, i) => { m.count = Math.min(MAXT, n[i]); m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iC.needsUpdate = m.geometry.attributes.iL.needsUpdate = true; }); this.sh.count = k; this.sh.instanceMatrix.needsUpdate = true; this.glow.count = g; this.glow.instanceMatrix.needsUpdate = true; this.glowMat.uniforms.uI.value = night * .5;
  }
}
