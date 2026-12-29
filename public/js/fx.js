// Kleine Effekte: Gischt und Schneestaub hinter den Rädern, Möwen und Kraniche am Himmel.
import * as THREE from '../vendor/three.module.min.js';
import { env } from './textures.js';
import { clamp } from './network.js';

const N = 150, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), HID = new THREE.Matrix4().makeScale(0, 0, 0);
export class Fx {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(N * 3); this.a = new Float32Array(N * 2); this.v = new Float32Array(N * 3); this.t = new Float32Array(N).fill(9); this.i = 0; this.acc = 0;
    this.pa = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage); this.aa = new THREE.BufferAttribute(this.a, 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pa); g.setAttribute('aA', this.aa);
    this.u = { uSky: env.uSky, uSnow: env.uSnow, uPx: { value: 700 } };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec2 aA; uniform float uPx; varying float vA; void main(){ vA=aA.x; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=vA<.01?0.:clamp(uPx*aA.y/max(.6,-p.z),1.,90.); }', fragmentShader: 'varying float vA; uniform vec3 uSky; uniform float uSnow; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vA*(1.-d)*(1.-d*.4); if(a<.01) discard; gl_FragColor=vec4(mix(uSky,vec3(1.),.25+.35*uSnow),a);\n#include <colorspace_fragment>\n}' })); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    // Vögel: zwei Flügel, die im Shader schlagen
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -.09, 0, -.1, .09, 0, -.1, 0, 0, -.75, -.07, 0, .2, -.07, 0, -.22, -.7, 0, -.05, -1.25, 0, -.3, .07, 0, .2, .07, 0, -.22, .7, 0, -.05, 1.25, 0, -.3], 3)); b.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6, 8, 10, 9, 9, 10, 11]);
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: env.uTime, uSky: env.uSky, uN: env.uNight }, vertexShader: 'uniform float uT; varying float vW; void main(){ vec3 p=position; float ph=float(gl_InstanceID)*1.7; float glide=smoothstep(-.2,.5,sin(uT*.45+ph)); float f=sin(uT*7.5+ph)*glide; float w=abs(p.x); p.y+=w*f*.55+max(0.,w-.7)*-.25*f; vW=w; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }', fragmentShader: 'varying float vW; uniform vec3 uSky; uniform float uN; void main(){ gl_FragColor=vec4(mix(mix(vec3(.86,.87,.88),vec3(.12,.13,.15),smoothstep(.95,1.15,vW))*(1.-.8*uN),uSky,.18),1.);\n#include <colorspace_fragment>\n}' });
    this.birds = new THREE.InstancedMesh(b, mat, 22); this.birds.frustumCulled = false; scene.add(this.birds); this.home = [0, 0];
  }
  clear() { this.t.fill(9); this.a.fill(0); this.aa.needsUpdate = true; }
  update(dt, bus, rain, px, focus, wild) {
    const snow = env.uSnow.value, wet = env.uWet.value, v = bus ? Math.abs(bus.v) : 0, amt = Math.max(wet > .5 ? wet : 0, snow * .8) * clamp((v - 3) / 9, 0, 1); this.u.uPx.value = px;
    if (bus && amt > .02 && dt > 0) { this.acc += dt * amt * 95; while (this.acc > 1) { this.acc--; const i = this.i = (this.i + 1) % N, b = bus.boxes[bus.boxes.length - 1], s = Math.random() < .5 ? -1 : 1, x = s * (b.hw - .2 + Math.random() * .25), z = Math.random() < .5 ? -b.hd * .55 : -b.hd, sp = v * .35; this.p.set([b.x + x * b.c + z * b.s, .15 + Math.random() * .2, b.z - x * b.s + z * b.c], i * 3); const o = s * (.4 + Math.random() * .8); this.v.set([b.s * sp + b.c * o, .7 + Math.random() * (snow > .5 ? 1.1 : 1.5), b.c * sp - b.s * o], i * 3); this.t[i] = 0; } }
    const life = snow > .5 ? 1.25 : .8, gr = snow > .5 ? 1.6 : 4.2; let any = false; for (let i = 0; i < N; i++) { if (this.t[i] > life) { this.a[i * 2] = 0; continue; } any = true; this.t[i] += dt; const k = this.t[i] / life, j = i * 3; this.v[j + 1] -= gr * dt; for (let q = 0; q < 3; q++) this.p[j + q] += this.v[j + q] * dt; if (this.p[j + 1] < .06) this.p[j + 1] = .06; this.a[i * 2] = Math.max(0, Math.min(1, k * 8) * (1 - k)) * .34; this.a[i * 2 + 1] = .35 + k * 1.1; }
    this.pts.visible = any; if (any) this.pa.needsUpdate = this.aa.needsUpdate = true;
    // Vögel kreisen in zwei Schwärmen langsam mit; bei Nacht, Regen und Nebel bleiben sie weg
    const show = env.uNight.value < .5 && rain < .35 && wild; this.birds.visible = show; if (!show) return; const t = env.uTime.value, h = this.home; if (Math.hypot(h[0] - focus.x, h[1] - focus.z) > 260) { h[0] = focus.x; h[1] = focus.z; } h[0] += (focus.x - h[0]) * dt * .05; h[1] += (focus.z - h[1]) * dt * .05;
    for (let i = 0; i < 22; i++) { const f = i < 9 ? 0 : 1, a = f ? t * .075 + i * .9 : t * .11 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .055, r = f ? 45 + (i * 37 % 50) : 110 - Math.ceil(i / 2) * 1.2, y = f ? 17 + (i * 13 % 15) + Math.sin(t * .4 + i) * 2.5 : 44; P.set(h[0] + Math.cos(a) * r, y, h[1] + Math.sin(a) * r); E.set(0, -a, f ? .32 : .15); Q.setFromEuler(E); S.setScalar(f ? 1 : 1.9); this.birds.setMatrixAt(i, M.compose(P, Q, S)); } this.birds.instanceMatrix.needsUpdate = true;
  }
}
