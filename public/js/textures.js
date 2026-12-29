// Alle Oberflächen werden beim Start gezeichnet und in einer Array-Textur gestapelt.
// Dadurch braucht die ganze Stadt nur ein Material und sehr wenige Zeichenaufrufe.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './network.js';

export const T = { PLAIN: 0, ROAD: 1, ASPH: 2, COBROAD: 3, COB: 4, LAND: 5, WALK: 6, PAVE: 7, GRASS: 8, CROP: 9, ALT: 10, FACH: 11, GLASS: 12, OFFICE: 13, HOME: 14, HALL: 15, BRICK: 16, SHOP: 17, TILES: 18, FLAT: 19, CONT: 20, BLOCK: 21, GLOW: 22, PLASTER: 23 };
const N = 24;

function speckle(g, S, r, n, a, lo = 0, hi = 255, sz = 2) { for (let i = 0; i < n; i++) { const v = lo + (hi - lo) * r() | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; const q = sz * (.5 + r()); g.fillRect(r() * S, r() * S, q, q); } }
function cobble(g, S, r, base) {
  g.fillStyle = '#6d6962'; g.fillRect(0, 0, S, S); const n = 16, c = S / n;
  for (let y = 0; y < n; y++) for (let x = -1; x <= n; x++) { const v = base + r() * 46 - 23; g.fillStyle = `rgb(${v + 6},${v},${v - 8})`; g.beginPath(); g.roundRect((x + (y % 2) * .5) * c + 1.5, y * c + 1.5, c - 3, c - 3, c * .28); g.fill(); }
}
// g zeichnet Farbe, m die Maske (weiß = Fensterglas, das nachts leuchtet und tagsüber spiegelt)
const draw = {
  [T.PLAIN](g, m, S, r) { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); },
  [T.ROAD](g, m, S, r) {
    g.fillStyle = '#5c5e62'; g.fillRect(0, 0, S, S); speckle(g, S, r, 5000, .16);
    g.fillStyle = 'rgba(30,30,32,.06)'; for (const x of [.13, .33, .67, .87]) g.fillRect(S * (x - .045), 0, S * .09, S);
    g.fillStyle = '#ecece6'; g.fillRect(S * .4925, 0, S * .015, S * .5);
    g.fillStyle = 'rgba(230,230,225,.55)'; g.fillRect(S * .012, 0, S * .01, S); g.fillRect(S * .978, 0, S * .01, S);
  },
  [T.ASPH](g, m, S, r) { g.fillStyle = '#5a5c60'; g.fillRect(0, 0, S, S); speckle(g, S, r, 5000, .16); g.strokeStyle = 'rgba(25,25,28,.35)'; g.lineWidth = 1.6; for (let i = 0; i < 3; i++) { g.beginPath(); let x = r() * S, y = r() * S; g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x += (r() - .5) * 60, y += r() * 40); g.stroke(); } },
  [T.COBROAD](g, m, S, r) { cobble(g, S, r, 128); g.fillStyle = 'rgba(200,196,186,.5)'; g.fillRect(0, 0, S * .035, S); g.fillRect(S * .965, 0, S * .035, S); },
  [T.COB](g, m, S, r) { cobble(g, S, r, 128); },
  [T.LAND](g, m, S, r) { g.fillStyle = '#626366'; g.fillRect(0, 0, S, S); speckle(g, S, r, 5000, .16); g.fillStyle = '#f0f0ea'; g.fillRect(S * .493, 0, S * .014, S * .4); g.fillRect(S * .03, 0, S * .016, S); g.fillRect(S * .954, 0, S * .016, S); },
  [T.WALK](g, m, S, r) { g.fillStyle = '#9a968e'; g.fillRect(0, 0, S, S); const n = 6, c = S / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 178 + r() * 20; g.fillStyle = `rgb(${v + 4},${v},${v - 8})`; g.fillRect(x * c + 1.5, y * c + 1.5, c - 3, c - 3); } speckle(g, S, r, 1500, .08); },
  [T.PAVE](g, m, S, r) { g.fillStyle = '#b3aea4'; g.fillRect(0, 0, S, S); speckle(g, S, r, 4000, .1); g.strokeStyle = 'rgba(80,76,70,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(0, i * S / 4, S, S / 4); g.strokeRect(i * S / 4, 0, S / 4, S); } },
  [T.GRASS](g, m, S, r) { g.fillStyle = '#b9c79a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 7000; i++) { const v = r(); g.fillStyle = `rgba(${120 + v * 100},${150 + v * 90},${80 + v * 80},.35)`; g.fillRect(r() * S, r() * S, 1.5, 3 + r() * 5); } },
  [T.CROP](g, m, S, r) { g.fillStyle = '#c9b98a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(90,75,40,.4)'; g.fillRect(i * S / 16, 0, S / 44, S); } speckle(g, S, r, 5000, .13); },
  [T.ALT](g, m, S, r) {
    g.fillStyle = '#efeae0'; g.fillRect(0, 0, S, S); speckle(g, S, r, 2500, .05); const c = S / 4;
    g.fillStyle = 'rgba(255,255,255,.7)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * c, S, c * .05);
    win(g, m, S, r, 4, 4, .28, .2, .44, .6, '#fff', c => { }, true);
  },
  [T.FACH](g, m, S, r) {
    g.fillStyle = '#f2ead8'; g.fillRect(0, 0, S, S); speckle(g, S, r, 1500, .05); const c = S / 4; g.fillStyle = g.strokeStyle = '#5b3b28'; g.lineWidth = c * .09;
    for (let y = 0; y < 4; y++) { g.fillRect(0, y * c, S, c * .1); g.fillRect(0, y * c + c * .82, S, c * .07); for (let x = 0; x < 4; x++) { g.fillRect(x * c, y * c, c * .09, c); g.beginPath(); if ((x + y) % 2) { g.moveTo(x * c + c * .06, y * c + c * .1); g.lineTo(x * c + c * .28, y * c + c * .85); } else { g.moveTo(x * c + c, y * c + c * .1); g.lineTo(x * c + c * .78, y * c + c * .85); } g.stroke(); } }
    win(g, m, S, r, 4, 4, .33, .24, .38, .5, '#fbf7ec');
  },
  [T.GLASS](g, m, S, r) {
    const c = S / 4; g.fillStyle = '#8fa6b4'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = r() * 30; g.fillStyle = `rgb(${70 + v},${104 + v},${128 + v})`; g.fillRect(x * c + c * .04, y * c + c * .04, c * .92, c * .74); m.fillRect(x * c + c * .04, y * c + c * .04, c * .92, c * .74); }
    g.fillStyle = '#cfd8dc'; for (let x = 0; x < 4; x++) g.fillRect(x * c - c * .02, 0, c * .04, S);
  },
  [T.OFFICE](g, m, S, r) { g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, S, S); speckle(g, S, r, 2500, .06); const c = S / 4; g.fillStyle = 'rgba(60,60,64,.25)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * c + c * .8, S, c * .05); win(g, m, S, r, 4, 4, .09, .18, .82, .56, '#4a4d52'); },
  [T.HOME](g, m, S, r) { g.fillStyle = '#f1ece2'; g.fillRect(0, 0, S, S); speckle(g, S, r, 2500, .05); win(g, m, S, r, 4, 4, .24, .22, .52, .48, '#ffffff'); },
  [T.HALL](g, m, S, r) { for (let x = 0; x < 32; x++) { const v = 205 + (x % 2) * 34; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * S / 32, 0, S / 32 + 1, S); } speckle(g, S, r, 900, .08); const c = S / 4; for (let x = 0; x < 4; x++) { g.fillStyle = '#7d93a0'; g.fillRect(x * c + c * .12, c * .14, c * .76, c * .3); m.fillRect(x * c + c * .12, c * .14, c * .76, c * .3); } },
  [T.BRICK](g, m, S, r) {
    g.fillStyle = '#cfc4b8'; g.fillRect(0, 0, S, S); const h = S / 48, w = S / 20; for (let y = 0; y < 48; y++) for (let x = -1; x < 20; x++) { const v = 205 + r() * 46; g.fillStyle = `rgb(${v},${v * .93},${v * .9})`; g.fillRect((x + (y % 2) * .5) * w + 1, y * h + 1, w - 2, h - 2); }
    const c = S / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = '#f4efe6'; g.beginPath(); g.roundRect(x * c + c * .24, y * c + c * .16, c * .52, c * .66, [c * .26, c * .26, 0, 0]); g.fill(); g.fillStyle = '#44525c'; for (const q of [g, m]) { q.beginPath(); q.roundRect(x * c + c * .29, y * c + c * .21, c * .42, c * .57, [c * .21, c * .21, 0, 0]); q.fill(); } g.fillStyle = '#f4efe6'; g.fillRect(x * c + c * .485, y * c + c * .2, c * .03, c * .58); g.fillRect(x * c + c * .28, y * c + c * .48, c * .44, c * .03); }
  },
  [T.SHOP](g, m, S, r) {
    g.fillStyle = '#6b6259'; g.fillRect(0, 0, S, S); const c = S / 4, col = ['#c8463c', '#2f7f79', '#e0a030', '#3b5f9a'];
    for (let x = 0; x < 4; x++) {
      const w = x * c; g.fillStyle = '#26343c'; g.fillRect(w + c * .06, S * .3, c * .88, S * .6); m.fillRect(w + c * .06, S * .3, c * .88, S * .6);
      for (let k = 0; k < 7; k++) { g.fillStyle = `hsl(${r() * 360},45%,${45 + r() * 25}%)`; g.fillRect(w + c * (.1 + r() * .7), S * (.62 + r() * .16), c * .12, S * .12); }
      g.fillStyle = col[x]; g.fillRect(w + c * .02, S * .06, c * .96, S * .14); g.fillStyle = '#fff'; g.font = `700 ${S * .085}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['BÄCKER', 'APOTHEKE', 'KIOSK', 'BÜCHER'][x], w + c * .5, S * .135, c * .8);
      for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f6f1e6' : col[x]; g.beginPath(); g.moveTo(w + c * (.02 + k * .12), S * .2); g.lineTo(w + c * (.14 + k * .12), S * .2); g.lineTo(w + c * (.14 + k * .12), S * .33); g.arc(w + c * (.08 + k * .12), S * .33, c * .06, 0, Math.PI); g.fill(); m.clearRect(w + c * (.02 + k * .12), S * .2, c * .12, S * .16); }
    }
  },
  [T.TILES](g, m, S, r) { g.fillStyle = '#a49c96'; g.fillRect(0, 0, S, S); const n = 16, c = S / n; for (let y = 0; y < n; y++) for (let x = -1; x <= n; x++) { const v = 212 + r() * 40; g.fillStyle = `rgb(${v},${v * .96},${v * .93})`; g.beginPath(); g.roundRect((x + (y % 2) * .5) * c + 1, y * c, c - 2, c * .95, [0, 0, c * .4, c * .4]); g.fill(); } },
  [T.FLAT](g, m, S, r) { g.fillStyle = '#8f9092'; g.fillRect(0, 0, S, S); speckle(g, S, r, 6000, .15); },
  [T.CONT](g, m, S, r) { for (let x = 0; x < 24; x++) { const v = 200 + (x % 2) * 50; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * S / 24, 0, S / 24 + 1, S); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, S, S * .04); g.fillRect(0, S * .96, S, S * .04); g.fillRect(0, 0, S * .015, S); g.fillRect(S * .985, 0, S * .015, S); },
  [T.BLOCK](g, m, S, r) { // Plattenbau mit Balkonen
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, S, S); speckle(g, S, r, 2000, .05); const c = S / 4; g.strokeStyle = 'rgba(90,90,90,.4)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(i * c, -2, c, S + 4); g.strokeRect(-2, i * c, S + 4, c); }
    win(g, m, S, r, 4, 4, .16, .18, .68, .5, '#fff'); for (let y = 0; y < 4; y++) for (const x of [1, 3]) { g.fillStyle = '#ffffff'; g.fillRect(x * c + c * .06, y * c + c * .52, c * .88, c * .34); g.fillStyle = 'rgba(60,60,60,.28)'; g.fillRect(x * c + c * .06, y * c + c * .86, c * .88, c * .06); m.clearRect(x * c, y * c + c * .52, c, c * .5); }
  },
  [T.GLOW](g, m, S) { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); },
  [T.PLASTER](g, m, S, r) { g.fillStyle = '#efebe3'; g.fillRect(0, 0, S, S); speckle(g, S, r, 5000, .06); },
};
function win(g, m, S, r, nx, ny, x0, y0, w, h, frame, _, shutters) {
  const cx = S / nx, cy = S / ny;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const X = x * cx + cx * x0, Y = y * cy + cy * y0, W = cx * w, H = cy * h, f = cx * .045;
    if (shutters) { g.fillStyle = '#5f7f74'; g.fillRect(X - cx * .17, Y, cx * .14, H); g.fillRect(X + W + cx * .03, Y, cx * .14, H); }
    g.fillStyle = frame; g.fillRect(X - f, Y - f, W + 2 * f, H + 2 * f);
    const v = r() * 24; g.fillStyle = `rgb(${58 + v},${76 + v},${90 + v})`; g.fillRect(X, Y, W, H); m.fillRect(X, Y, W, H);
    g.fillStyle = 'rgba(235,225,205,.5)'; if (r() < .5) g.fillRect(X, Y, W * .22, H);
    g.fillStyle = frame; g.fillRect(X + W / 2 - f / 3, Y, f / 1.5, H); g.fillRect(X, Y + H * .4, W, f / 1.5);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(X - f, Y + H + f, W + 2 * f, f);
  }
}
export function makeTextureArray(size, aniso) {
  const S = 512, c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = c.height = k.width = k.height = S;
  const g = c.getContext('2d', { willReadFrequently: true }), m = k.getContext('2d', { willReadFrequently: true });
  const o = document.createElement('canvas'); o.width = o.height = size; const og = o.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(size * size * 4 * N);
  for (let i = 0; i < N; i++) {
    g.clearRect(0, 0, S, S); m.clearRect(0, 0, S, S); m.fillStyle = '#fff'; draw[i](g, m, S, rng(i * 977 + 5));
    og.clearRect(0, 0, size, size); og.drawImage(c, 0, 0, size, size); const a = og.getImageData(0, 0, size, size).data;
    og.clearRect(0, 0, size, size); og.drawImage(k, 0, 0, size, size); const b = og.getImageData(0, 0, size, size).data;
    const off = i * size * size * 4; for (let p = 0; p < a.length; p += 4) { data[off + p] = a[p]; data[off + p + 1] = a[p + 1]; data[off + p + 2] = a[p + 2]; data[off + p + 3] = b[p + 3]; }
  }
  const t = new THREE.DataArrayTexture(data, size, size, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
// Gemeinsame Uniforms für Tageszeit und Nässe
export const env = { uNight: { value: 0 }, uWet: { value: 0 }, uSky: { value: new THREE.Color('#9cc4e4') }, uTime: { value: 0 }, uLit: { value: .5 }, uSnow: { value: 0 } };
export function worldMaterial(tex, opts = {}) {
  const mat = new THREE.MeshLambertMaterial(opts);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, env, { uTex: { value: tex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aUv; attribute vec4 aCol; attribute vec2 aLay; varying vec2 vT; varying vec3 vTint; flat varying vec2 vLay; varying vec3 vNw; varying vec3 vPw;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vT=aUv; vTint=pow(aCol.rgb,vec3(2.2)); vLay=aLay; vNw=normal; vPw=(modelMatrix*vec4(position,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uNight,uWet,uLit,uSnow; uniform vec3 uSky; varying vec3 vNw; varying vec3 vPw; varying vec2 vT; varying vec3 vTint; flat varying vec2 vLay;
      float hsh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
      float vns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+vec2(1.,1.)),f.x),f.y);}
      float gGlass=0.,gWet=0.,gPud=0.;`)
      .replace('#include <map_fragment>', `vec4 tx=texture(uTex,vec3(vT,vLay.x));
      if(vLay.x>21.5&&vLay.x<22.5){ diffuseColor.rgb=vTint; totalEmissiveRadiance+=vTint*(.12+uNight*1.6); }
      else { gGlass=tx.a; diffuseColor.rgb=tx.rgb*mix(vTint,vec3(1.),gGlass);
        if(gGlass>.02&&uNight>.01){ vec2 cl=floor(vT*4.); float r=hsh(cl+vLay.y*17.3); float on=step(r,uLit); float r2=hsh(cl.yx+vLay.y*5.1);
          vec3 lc=mix(vec3(1.,.66,.3),vec3(1.,.86,.62),r2); if(r2>.93) lc=vec3(.45,.7,1.); vec2 fw=fract(vT*4.); float sh=.35+.65*smoothstep(1.,.1,abs(fw.x-.3-.4*r2)*1.6)*smoothstep(-.1,.7,fw.y); totalEmissiveRadiance+=lc*on*gGlass*uNight*(.22+.6*r2)*sh+tx.rgb*lc*on*gGlass*uNight*1.6; }
        if(vLay.x>.5&&vLay.x<7.5){ gWet=uWet; diffuseColor.rgb*=1.-.42*uWet; if(uWet>.05&&vNw.y>.5){ gPud=smoothstep(.56,.7,vns(vPw.xz*.21)*.75+vns(vPw.xz*.9)*.25)*uWet; diffuseColor.rgb*=1.-.25*gPud; } }
        // Schnee liegt auf allem, was nach oben zeigt; auf Straßen bleiben Fahrspuren frei
        float up=smoothstep(.35,.75,vNw.y); if(uSnow>.01&&up>0.){ float n=vns(vPw.xz*.33)*.6+vns(vPw.xz*1.6)*.4, k=.93;
          if(vLay.x>.5&&vLay.x<5.5){ k=.1+.5*smoothstep(.42,.72,n); if(vLay.x<1.5||(vLay.x>2.5&&vLay.x<3.5)||vLay.x>4.5){ float q=abs(abs(vT.x-.5)-.25), tr=smoothstep(.055,.02,abs(q-.105)); k=mix(.34+.6*smoothstep(.3,.6,n),.06+.12*n,tr); } }
          else if(vLay.x>5.5&&vLay.x<6.5) k=.3+.65*smoothstep(.28,.6,n); else if(vLay.x<.5&&vPw.y<.06&&vPw.y>-.03) k=.1;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92),k*up*uSnow); gGlass*=1.-up*uSnow; } }`)
      .replace('#include <opaque_fragment>', `float fr=1.-abs(dot(normalize(vViewPosition),normal)); float f3=fr*fr*fr;
      outgoingLight=mix(outgoingLight,uSky,gGlass*(.1+.6*f3)*(1.-.55*uNight)); outgoingLight=mix(outgoingLight,uSky*.85,gWet*f3*fr*.62); outgoingLight=mix(outgoingLight,uSky,gPud*(.1+.62*f3));
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'welt'; return mat;
}
