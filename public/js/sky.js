// Himmel, Tageszeit, Licht und Regen.
import * as THREE from '../vendor/three.module.min.js';
import { env } from './textures.js';
import { clamp, lerp } from './network.js';

// Stunde, Zenit, Horizont, Sonnenfarbe, Sonnenstärke, Umgebungslicht, Nacht
const KEYS = [
  [0, '#060a1c', '#1a2342', '#8fa8e0', .5, .95, 1], [4.6, '#0b1230', '#2c3354', '#8fa8e0', .5, .95, 1], [5.8, '#2f4a80', '#f0a77a', '#ffb27a', .9, .95, .55], [7.2, '#4f8ed0', '#f7d9b4', '#ffd9a8', 2.1, 1.5, .05], [10, '#3f8bdc', '#c4e0f2', '#fff1dc', 2.9, 1.85, 0],
  [15.5, '#4089d8', '#cfe2ec', '#ffeccf', 2.8, 1.8, 0], [18, '#4a78b8', '#fbc88e', '#ffc080', 2.1, 1.4, .08], [19.6, '#3b4478', '#ee8462', '#ff8c5a', 1.0, .95, .55], [20.8, '#141b3e', '#5b4668', '#9aa8e0', .5, .95, .95], [22, '#070b1e', '#1c2444', '#8fa8e0', .5, .95, 1], [24, '#060a1c', '#1a2342', '#8fa8e0', .5, .95, 1]];
const A = new THREE.Color(), B = new THREE.Color();
export class Sky {
  constructor(scene, q) {
    this.scene = scene; this.q = q; this.rain = 0; this.wet = 0; this.cold = 0; this.mist = 0; this.fogK = 0; this.horizon = new THREE.Color(); this.zenith = new THREE.Color();
    this.hemi = new THREE.HemisphereLight('#fff', '#8a8272', 1); this.sun = new THREE.DirectionalLight('#fff', 2); scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = new THREE.Fog('#fff', 60, 700);
    const u = this.u = { uZ: { value: this.zenith }, uH: { value: this.horizon }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSC: { value: new THREE.Color() }, uN: env.uNight, uT: env.uTime, uR: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD; uniform vec3 uZ,uH,uSun,uSC; uniform float uN,uT,uR;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*8.7)*.08;}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uH,uZ,1.-pow(1.-y,2.6));
        float sd=max(0.,dot(d,uSun)); c+=uSC*(pow(sd,900.)*3.*(1.-uN*.6)+pow(sd,14.)*.16*(1.-uR))*(1.-uR*.9);
        if(y>.015){ vec2 p=d.xz/(d.y+.12); float q=fb(p*1.3+uT*.006); float cl=smoothstep(mix(.52,.2,uR),mix(.78,.62,uR),q)*smoothstep(.015,.2,y); vec3 cc=mix(mix(uH,vec3(1.),.45),uH*.62,uR*.7)*(1.-.75*uN); c=mix(c,cc,cl*mix(.72,.92,uR));
          vec2 st=floor(d.xz/(d.y+.35)*150.); float r=h(st); c+=step(.9965,r)*uN*(1.-cl)*(1.-uR)*y*(.6+.4*sin(uT*2.+r*900.)); }
        float az=atan(d.x,-d.z); float hill=.028+.022*sin(az*5.+1.)+.014*sin(az*11.)+.007*sin(az*27.); float sea=smoothstep(.12,.45,d.z); hill*=1.-sea; float m=smoothstep(hill+.002,hill-.002,d.y)*(1.-sea); c=mix(c,mix(uH,vec3(.16,.24,.22)*(1.-.85*uN),.34),m*.8);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    // Regen: Linien in einem Kasten um die Kamera, komplett im Shader bewegt
    const n = q.rain, p = new Float32Array(n * 6), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); s[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(s, 1));
    this.ru = { uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color('#cfe0ee') }, uB: { value: new THREE.Vector4(0, 0, 0, 0) }, uB2: { value: new THREE.Vector4(0, 0, 0, 0) }, uTop: { value: 3 } };
    this.rainMesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.ru, vertexShader: `attribute float aE; uniform vec3 uCam,uVel; uniform float uT,uTop; uniform vec4 uB,uB2; varying float vA;
      bool hit(vec3 w,vec4 b){ vec2 d=w.xz-b.xy; float c=cos(b.z),s=sin(b.z); vec2 l=vec2(d.x*c-d.y*s,d.x*s+d.y*c); return abs(l.x)<1.32&&abs(l.y)<b.w&&w.y<uTop; }
      void main(){ vec3 box=vec3(34.,16.,34.); vec3 q=position*box; q.y-=uT*13.; vec3 w=mod(q-uCam+box*.5,box)-box*.5+uCam; vec3 v=vec3(.8,-13.,.3)-uVel*.5; vec3 b=w; w+=v*aE*.045; vA=hit(b,uB)||hit(b,uB2)?0.:(1.-aE*.7)*smoothstep(17.,6.,length(b-uCam)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'varying float vA; uniform float uA; uniform vec3 uC; void main(){ if(vA<.01) discard; gl_FragColor=vec4(uC,vA*uA*.5);\n#include <colorspace_fragment>\n}' })); this.rainMesh.frustumCulled = false; this.rainMesh.renderOrder = 6; scene.add(this.rainMesh);
    // Schneeflocken: gleiches Prinzip, aber als weiche Punkte, die langsam schaukeln
    const m = Math.round(n * .8), sp = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) sp[i] = Math.random(); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); this.ru.uPx = { value: 700 };
    this.snowMesh = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.ru, vertexShader: `uniform vec3 uCam,uVel; uniform float uT,uTop,uPx,uA; uniform vec4 uB,uB2; varying float vA;
      bool hit(vec3 w,vec4 b){ vec2 d=w.xz-b.xy; float c=cos(b.z),s=sin(b.z); vec2 l=vec2(d.x*c-d.y*s,d.x*s+d.y*c); return abs(l.x)<1.32&&abs(l.y)<b.w&&w.y<uTop; }
      void main(){ vec3 box=vec3(30.,14.,30.); vec3 q=position*box; float ph=position.x*40.+position.z*23.; q.y-=uT*(1.5+position.x*.9); q.x+=sin(uT*.9+ph)*.5+uT*.5; q.z+=cos(uT*.7+ph)*.5; vec3 w=mod(q-uCam+box*.5,box)-box*.5+uCam; float L=length(w-uCam);
        vA=hit(w,uB)||hit(w,uB2)?0.:smoothstep(15.,9.,L)*smoothstep(.5,1.4,L)*step(position.y,.25+uA); vec4 p=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*p; gl_PointSize=vA<.01?0.:clamp(uPx*(.03+.03*fract(ph))/max(.4,-p.z),1.5,16.); }`, fragmentShader: 'varying float vA; uniform vec3 uC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vA*smoothstep(1.,.35,d); if(a<.02) discard; gl_FragColor=vec4(mix(uC,vec3(1.),.35),a*.9);\n#include <colorspace_fragment>\n}' })); this.snowMesh.frustumCulled = false; this.snowMesh.renderOrder = 6; this.snowMesh.visible = false; scene.add(this.snowMesh);
    this.setShadow(q);
  }
  setShadow(q) { const s = this.sun; s.castShadow = q.shadow > 0; if (!q.shadow) return; s.shadow.mapSize.set(q.shadow, q.shadow); const r = this.sr = q.shadowR; Object.assign(s.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 330 }); s.shadow.bias = -.0006; s.shadow.normalBias = .05; s.shadow.camera.updateProjectionMatrix(); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
  update(h, rain, cam, focus, dt, vel) {
    h = ((h % 24) + 24) % 24; let i = 0; while (KEYS[i + 1][0] < h) i++; const a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), mix = (o, k) => o.copy(A.set(a[k])).lerp(B.set(b[k]), t), num = k => lerp(a[k], b[k], t);
    this.rain += (rain - this.rain) * Math.min(1, dt * .25); const R = dt > 5 ? this.rain = rain : this.rain, cold = this.cold, W = cold ? .12 : R > .08 ? 1 : 0, sn = env.uSnow; this.wet += (W - this.wet) * (dt > 5 ? 1 : Math.min(1, dt * .07)); sn.value += (cold - sn.value) * (dt > 5 ? 1 : Math.min(1, dt * .25)); this.fogK += (this.mist - this.fogK) * (dt > 5 ? 1 : Math.min(1, dt * .3));
    mix(this.zenith, 1); mix(this.horizon, 2); const n = num(6), night = env.uNight.value = Math.min(1, n + R * (cold ? .1 : .22));
    const grey = A.set('#8d99a3').multiplyScalar(1 - .86 * n); this.zenith.lerp(grey, R * .8); this.horizon.lerp(A.set('#a7b1b8').multiplyScalar(1 - .82 * n), R * .72);
    if (this.fogK > .01) { const c = A.set('#a9b6c4').multiplyScalar(1 - .8 * n); this.horizon.lerp(c, this.fogK * .8); this.zenith.lerp(c, this.fogK * .75); }
    mix(this.u.uSC.value, 3); this.sun.color.copy(this.u.uSC.value); this.sun.intensity = num(4) * (1 - .72 * R); this.hemi.intensity = num(5) * (1 - .18 * R) * 1.25; this.hemi.color.copy(this.zenith).lerp(B.set('#ffffff'), n > .6 ? .42 : .55); this.hemi.groundColor.copy(this.horizon).lerp(B.set('#8a7a62'), .5).multiplyScalar(n > .6 ? .8 : .75); if (sn.value > .01) this.hemi.groundColor.lerp(B.set('#dfe8f2').multiplyScalar(1 - .75 * n), .45 * sn.value);
    const day = h > 5.4 && h < 20.2, f = day ? (h - 5.4) / 14.8 : ((h < 12 ? h + 24 : h) - 20.2) / 9.2, an = f * Math.PI, el = Math.max(.16, Math.sin(an) * .95), dir = this.u.uSun.value.set(Math.cos(an) * .9, el, .42).normalize();
    this.u.uR.value = R; env.uWet.value = this.wet; env.uSky.value.copy(this.horizon).lerp(this.zenith, .35); env.uLit.value = h > 23 || h < 5 ? .28 : .55;
    const fog = this.scene.fog; fog.color.copy(this.horizon); fog.near = lerp(this.q.far * .32, 25, R * .7); fog.far = lerp(this.q.far * 1.02, Math.min(this.q.far, cold ? 330 : 430), R); if (this.fogK > .01) { const k = this.fogK; fog.near = lerp(fog.near, 4, Math.sqrt(k)); fog.far = 1 / lerp(1 / fog.far, 1 / 95, k); }
    // Schatten folgen dem Bus in festen Rasterschritten, damit nichts flimmert
    const step = this.sr ? this.sr * 2 / this.q.shadow * 8 : 1, x = Math.round(focus.x / step) * step, z = Math.round(focus.z / step) * step; this.sun.target.position.set(x, 0, z); this.sun.position.set(x + dir.x * 170, dir.y * 170, z + dir.z * 170); this.sun.target.updateMatrixWorld();
    this.dome.position.copy(cam); this.ru.uCam.value.copy(cam); if (vel) this.ru.uVel.value.copy(vel); this.ru.uT.value = env.uTime.value % 1000; this.ru.uA.value = R; this.ru.uC.value.copy(this.horizon).lerp(B.set('#ffffff'), .5); this.rainMesh.visible = R > .03 && !cold; this.snowMesh.visible = R > .03 && !!cold;
  }
}
