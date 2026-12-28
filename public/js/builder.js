// Sammelt Flächen und baut daraus wenige große Netze (für wenige Zeichenaufrufe).
import * as THREE from '../vendor/three.module.min.js';
import { T } from './textures.js';

const hexCache = new Map();
export function rgb(c) { if (Array.isArray(c)) return c; let v = hexCache.get(c); if (!v) { const n = parseInt(c.slice(1), 16); hexCache.set(c, v = [n >> 16 & 255, n >> 8 & 255, n & 255]); } return v; }
export const shade = (c, f) => rgb(c).map(v => Math.max(0, Math.min(255, v * f)) | 0);
const W = [255, 255, 255];

export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.i = []; }
  get empty() { return !this.i.length; }
  v(x, y, z, nx, ny, nz, u, v, c, lay, seed) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2], 255); this.l.push(lay, seed); return this.p.length / 3 - 1; }
  // Viereck a-b-c-d gegen den Uhrzeigersinn von vorn
  quad(a, b, c, d, lay = 0, col = W, uv = [0, 0, 1, 0, 1, 1, 0, 1], seed = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; col = rgb(col);
    const i = this.v(...a, nx, ny, nz, uv[0], uv[1], col, lay, seed); this.v(...b, nx, ny, nz, uv[2], uv[3], col, lay, seed); this.v(...c, nx, ny, nz, uv[4], uv[5], col, lay, seed); this.v(...d, nx, ny, nz, uv[6], uv[7], col, lay, seed);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c, lay = 0, col = W, uv = [0, 0, 1, 0, .5, 1], seed = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; col = rgb(col);
    const i = this.v(...a, nx, ny, nz, uv[0], uv[1], col, lay, seed); this.v(...b, nx, ny, nz, uv[2], uv[3], col, lay, seed); this.v(...c, nx, ny, nz, uv[4], uv[5], col, lay, seed); this.i.push(i, i + 1, i + 2);
  }
  // Quader: Mitte (x,z), Unterkante y, Drehung r. o: {lay, top, nu, nv, tcol, bottom}
  box(x, y, z, w, h, d, r = 0, col = W, o = {}) {
    const c = Math.cos(r), s = Math.sin(r), P = (a, b, q) => [x + a * c + b * s, q, z - a * s + b * c], hw = w / 2, hd = d / 2, lay = o.lay || 0, sd = o.seed || 0;
    const nu = o.nu || 1, nv = o.nv || 1, nd = o.nd || Math.max(1, Math.round(nu * d / w * 4) / 4), A = P(-hw, hd, y), B = P(hw, hd, y), C = P(hw, -hd, y), D = P(-hw, -hd, y), t = y + h, up = q => [q[0], t, q[2]];
    const uv = n => [0, nv, n, nv, n, 0, 0, 0];
    this.quad(A, B, up(B), up(A), lay, col, uv(nu), sd); this.quad(B, C, up(C), up(B), lay, col, uv(nd), sd + .13); this.quad(C, D, up(D), up(C), lay, col, uv(nu), sd + .37); this.quad(D, A, up(A), up(D), lay, col, uv(nd), sd + .71);
    if (!o.noTop) this.quad(up(A), up(B), up(C), up(D), o.top ?? 0, o.tcol || col, [0, 0, w / 4, 0, w / 4, d / 4, 0, d / 4], sd);
    if (o.bottom) this.quad(D, C, B, A, 0, col);
  }
  // Satteldach (Giebel an den Schmalseiten entlang der Tiefe) mit Überstand
  gable(x, y, z, w, d, h, r, col, wall, o = {}) {
    const c = Math.cos(r), s = Math.sin(r), P = (a, b, q) => [x + a * c + b * s, q, z - a * s + b * c], e = .45, hw = w / 2, hd = d / 2, k = h / hw;
    const L = P(-hw - e, hd + e, y - e * k), R = P(hw + e, hd + e, y - e * k), T0 = P(0, hd + e, y + h), Lb = P(-hw - e, -hd - e, y - e * k), Rb = P(hw + e, -hd - e, y - e * k), Tb = P(0, -hd - e, y + h), sl = Math.hypot(hw, h) / 3.2, dl = d / 3.2;
    this.quad(R, Rb, Tb, T0, T.TILES, col, [0, sl, dl, sl, dl, 0, 0, 0]); this.quad(Lb, L, T0, Tb, T.TILES, col, [0, sl, dl, sl, dl, 0, 0, 0]);
    this.quad(L, Lb, Tb, T0, 0, shade(col, .5)); this.quad(Rb, R, T0, Tb, 0, shade(col, .5));
    this.tri(P(-hw, hd, y), P(hw, hd, y), P(0, hd, y + h), T.PLASTER, wall); this.tri(P(hw, -hd, y), P(-hw, -hd, y), P(0, -hd, y + h), T.PLASTER, wall);
  }
  hip(x, y, z, w, d, h, r, col, lay = T.TILES) {
    const c = Math.cos(r), s = Math.sin(r), P = (a, b, q) => [x + a * c + b * s, q, z - a * s + b * c], e = .5, hw = w / 2 + e, hd = d / 2 + e, m = Math.max(0, hd - hw), A = P(-hw, hd, y), B = P(hw, hd, y), C = P(hw, -hd, y), D = P(-hw, -hd, y), E1 = P(0, m, y + h), F = P(0, -m, y + h), q = w / 3.2, k = d / 3.2;
    this.tri(A, B, E1, lay, col, [0, q, q, q, q / 2, 0]); this.tri(C, D, F, lay, col, [0, q, q, q, q / 2, 0]); this.quad(B, C, F, E1, lay, col, [0, q, k, q, k, 0, 0, 0]); this.quad(D, A, E1, F, lay, col, [0, q, k, q, k, 0, 0, 0]);
  }
  // beliebige Three.js-Geometrie einfügen
  add(g, mtx, col = W, lay = 0) {
    const ps = g.attributes.position, ns = g.attributes.normal, us = g.attributes.uv, base = this.p.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3(); if (mtx) nm.getNormalMatrix(mtx); col = rgb(col);
    for (let i = 0; i < ps.count; i++) { v.fromBufferAttribute(ps, i); if (mtx) v.applyMatrix4(mtx); const x = v.x, y = v.y, z = v.z; v.fromBufferAttribute(ns, i); if (mtx) v.applyMatrix3(nm).normalize(); this.v(x, y, z, v.x, v.y, v.z, us ? us.getX(i) : 0, us ? us.getY(i) : 0, col, lay, 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i)); else for (let i = 0; i < ps.count; i++) this.i.push(base + i);
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nn[i * 4 + k] = this.n[i * 3 + k] * 127;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aLay', new THREE.BufferAttribute(new Float32Array(this.l), 2));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    this.p = this.n = this.u = this.c = this.l = this.i = []; return g;
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const mat4 = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
