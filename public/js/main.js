// Linie 7: Start, Spielzustand, Kameras und Hauptschleife.
import * as THREE from '../vendor/three.module.min.js';
import { LINES, SPECIALS, BUSES, LIVERIES, UPGRADES } from './data.js';
import { stops, nodes, laneOf, nearest, clamp, lerp, TRIM, LANE } from './network.js';
import { env } from './textures.js';
import { World } from './world.js';
import { Sky } from './sky.js';
import { People, Pedestrians } from './people.js';
import { Traffic } from './traffic.js';
import { Bus } from './bus.js';
import { Ride } from './ride.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { load, store, reset, totalStars } from './save.js';
import { Works, planWorks, planFree, resetRoads } from './works.js';
import { Fx } from './fx.js';
import { record, award } from './progress.js';

const Q = {
  low: { pr: 1, tex: 256, aniso: 2, shadow: 0, shadowR: 45, far: 340, small: 140, trees: .45, rain: 900, cars: 14, peds: 18, mir: 4, mq: .7 },
  mid: { pr: 1.5, tex: 512, aniso: 4, shadow: 1024, shadowR: 48, far: 520, small: 220, trees: .75, rain: 1800, cars: 22, peds: 34, mir: 2, mq: 1 },
  high: { pr: 2, tex: 512, aniso: 8, shadow: 2048, shadowR: 75, far: 820, small: 340, trees: 1, rain: 3200, cars: 32, peds: 50, mir: 1, mq: 1.5 },
};
const coarse = matchMedia('(pointer:coarse)').matches, $ = id => document.getElementById(id), V = new THREE.Vector3(), V2 = new THREE.Vector3(), QT = new THREE.Quaternion(), QB = new THREE.Quaternion(), EU = new THREE.Euler(), STEP = 1 / 60;

const WINTER = [11, 0, 1].includes(new Date().getMonth()); // im echten Winter schneit es auch auf der Startseite
class Game {
  constructor() { this.data = load(); this.snd = new Sound(this.data.set); this.state = 'load'; this.cam = 0; this.sigT = 0; this.sky2 = 10; this.rainT = 0; this.scale = 1; this.ft = 16; this.fc = 0; this.frame = 0; this.mi = 0; this.camPos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.autoLow = 0; }
  quality() { const s = this.data.set.gfx; this.level = s === 'auto' ? (coarse || Math.min(screen.width, screen.height) < 700 ? 'mid' : 'high') : s; const q = { ...Q[this.level] }; if (s === 'auto' && this.autoLow) { q.shadow = 0; q.far = Math.min(q.far, 380); q.small = 150; q.mir = 4; q.cars = Math.min(q.cars, 16); q.peds = Math.min(q.peds, 22); q.pr = Math.min(q.pr, 1.25); } return q; }
  async boot() {
    const prog = (p, t) => { $('loadbar').style.width = p * 100 + '%'; $('loadtxt').textContent = t; }; prog(.03, 'Der Bus wird aufgeschlossen');
    try { this.r = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('loadtxt').textContent = 'Dieses Gerät oder dieser Browser unterstützt kein WebGL 2. Bitte einen aktuellen Browser verwenden.'; return; }
    await Promise.race([Promise.all(['800', '600', '500'].map(w => document.fonts.load(w + ' 30px "Barlow Condensed"'))), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
    const q = this.q = this.quality(), r = this.r; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 1, .3, 2600); this.camera.rotation.order = 'YXZ'; this.sky = new Sky(this.scene, q); this.world = await new World(this.scene, q).build(prog); prog(.9, 'Die Stadt wacht auf'); await new Promise(r => setTimeout(r));
    this.people = new People(this.scene, q); this.peds = new Pedestrians(this.people, q.peds); this.traffic = new Traffic(this.scene, q.cars * this.data.set.traffic); this.fx = new Fx(this.scene); this.works = new Works(this.scene, this.world); this.arrows(); this.ui = new UI(this); this.input = new Input(this); this.touch = false; addEventListener('resize', () => this.size()); addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !this.seenTouch) { this.seenTouch = true; this.setTouch(); } }, true); this.setTouch(); this.size(); this.home(); for (let i = 0; i < 40; i++) this.traffic.spawn(this.camPos, true); try { await r.compileAsync(this.scene, this.camera); } catch { } this.last = performance.now(); this.r.setAnimationLoop(t => this.loop(t)); $('load').remove(); this.ready = true;
    $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); this.pause(true); });
  }
  setTouch() { const s = this.data.set.touch; this.touch = s === 'on' || (s === 'auto' && (coarse || !!this.seenTouch)); $('touch').hidden = !this.touch; $('hud').classList.toggle('touch', this.touch); }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, this.q.pr) * this.scale); this.r.setSize(w, h, false); this.px = this.r.domElement.height; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  setting(k, v) { const d = this.data; if (k === '_bus') { d.bus = v; store(d); return; } d.set[k] = v; if (k !== 'gfx' && typeof v === 'string' && !isNaN(+v)) d.set[k] = +v; store(d); if (k === 'sound') { this.snd.start(); this.snd.vol(); } if (k === 'touch') this.setTouch(); if (k === 'gfx') { this.autoLow = 0; this.applyQ(); } if (k === 'traffic') this.traffic.count = Math.round(this.q.cars * d.set.traffic * (this.line ? this.line.traffic : 1)); if (k === 'auto' && this.ride) this.ride.auto = d.set.auto; }
  applyQ() { const o = this.q, q = this.quality(); this.q = this.world.q = this.sky.q = { ...q, tex: o.tex, trees: o.trees, rain: o.rain }; this.sky.setShadow(this.q); this.peds.count = q.peds; this.traffic.count = Math.round(q.cars * this.data.set.traffic); this.scale = 1; this.size(); }
  // --- Pfeile auf der Straße und Haltepunkt ---
  arrows() { const s = new THREE.Shape(); s.moveTo(-1.1, -.55); s.lineTo(0, .45); s.lineTo(1.1, -.55); s.lineTo(1.1, .1); s.lineTo(0, 1.1); s.lineTo(-1.1, .1); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); this.arM = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); this.ar = new THREE.InstancedMesh(g, this.arM, 14); this.ar.frustumCulled = false; this.ar.renderOrder = 2; this.ar.visible = false; this.scene.add(this.ar);
    const p = this.pin = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false }), c = new THREE.Mesh(new THREE.ConeGeometry(.55, .9, 4), m); c.rotation.x = Math.PI; p.add(c); p.visible = false; this.scene.add(p); }
  drawArrows(t) { const r = this.ride, on = r && !r.over && this.data.set.arrows && this.state === 'drive'; this.ar.visible = on; this.pin.visible = !!(on && r.next && !r.at); if (!on) return; const P = r.path.poly, M = new THREE.Matrix4(), o = {}, base = Math.ceil((r.s + 5) / 7) * 7, m = r.mark(), end = m ?? P.len; let n = 0; for (let i = 0; i < 14; i++) { const s = base + i * 7 + (t * 2.2 % 1) * 0; if (s > end - 1 || s > P.len) break; P.at(s, o); const k = .8 + .22 * Math.max(0, Math.sin(t * 5 - i * .7)); M.makeRotationY(Math.atan2(o.tx, o.tz)).scale(V.set(k, 1, k * 2.1)).setPosition(o.x, .05, o.z); this.ar.setMatrixAt(n++, M); } this.ar.count = n; this.ar.instanceMatrix.needsUpdate = true; if (this.pin.visible) { const a = r.next.at(r.next.front - .1, 8.1); this.pin.position.set(a.x, 4.6 + Math.sin(t * 3) * .18, a.z); this.pin.rotation.y = t * 1.4; } }
  // --- Zustände ---
  dropBus() { this.works.clear(); this.fx.clear(); if (this.bus) { this.bus.dispose(); this.bus = null; } this.ride = null; }
  home() { this.state = 'home'; this.dropBus(); this.ui.hud(false); this.ui.tutorial(0, null); this.snd.hush(); this.climate(WINTER ? .5 : 0, WINTER, 0); this.sky2 = 17.6; this.sky.update(17.6, this.weather, this.camPos, { x: 0, z: 0 }, 99);
    const a = award(this.data); if (a.length) { store(this.data); this.shopNote(`${a.length > 1 ? a.length + ' Erfolge' : 'Erfolg: ' + a[0].name} freigeschaltet: +${a.reduce((s, x) => s + x.eur, 0).toLocaleString('de-DE')} €`, 5000, true); } this.homeT ??= Math.random() * 50; this.line = null; this.traffic.count = Math.round(this.q.cars * this.data.set.traffic); this.ui.screen('home'); }
  climate(rain, cold = false, mist = 0) { this.weather = rain; this.sky.cold = cold ? 1 : 0; this.sky.mist = mist; this.snd.cold = this.people.winter = !!cold; }
  mkBus(id, liv) { this.scene.userData.bus = 1; const b = new Bus(this.scene, id, liv, this.data.upg, this.q.mq); return b; }
  depot() { const d = this.data, id = d.view || d.bus; this.state = 'depot'; this.dropBus(); this.ui.hud(false); this.snd.hush(); this.bus = this.mkBus(id, d.paint[id] || 'linie'); const l = laneOf('H2', 'H3'), p = l.poly.at(l.len * .62); this.bus.place(p.x, p.z, Math.atan2(p.tx, p.tz)); this.bus.setDest('7  Kranichhafen'); this.bus.light = true; this.bus.setView(0); this.depotT = 0; this.climate(0); this.sky2 = 15; this.sky.update(15, 0, this.camPos, this.bus, 99); this.traffic.clear(); this.ui.screen('depot'); }
  buy(k, v) {
    const d = this.data, id = d.view || d.bus, pay = p => { if (d.money < p) { this.snd.deny(); this.shopNote(`Es fehlen noch ${Math.ceil(p - d.money).toLocaleString('de-DE')} €.`); return false; } d.money -= p; this.snd.cash(); return true; };
    if (k === 'bus') { if (d.buses.includes(v)) { d.bus = v; d.view = v; } else if (id === v) { if (pay(BUSES[v].price)) { d.buses.push(v); d.bus = v; this.shopNote(`${BUSES[v].name} gehört jetzt dir.`); } } else d.view = v; } else if (k === 'liv') { if (d.liv.includes(v) || pay(LIVERIES[v].price)) { if (!d.liv.includes(v)) d.liv.push(v); d.paint[id] = v; } } else { const n = d.upg[v] || 0; if (n < 3 && pay(UPGRADES[v].prices[n])) d.upg[v] = n + 1; }
    for (const a of award(d)) { this.shopNote(`Erfolg: ${a.name} (+${a.eur} €)`); this.snd.award(); }
    store({ ...d, view: undefined }); if (this.bus.type !== (d.view || d.bus)) { const T = this.depotT; this.depot(); this.depotT = T; } else { this.bus.paint(d.paint[id] || 'linie'); this.ui.depot(); }
  }
  shopNote(t, ms = 1900, low = false) { const e = document.createElement('div'); e.className = 'toast warn' + (low ? ' shop' : ''); e.textContent = t; Object.assign(e.style, { position: 'fixed', left: '50%', top: '40%', transform: 'translateX(-50%)', zIndex: 50 }); document.body.append(e); setTimeout(() => e.remove(), ms); }
  resetSave() { reset(this.data); }
  start(mode, id, opt) {
    this.last_ = [mode, id, opt]; const d = this.data; delete d.view; this.snd.start(); this.dropBus(); const L = this.line = [...LINES, ...SPECIALS].find(l => l.id === id), type = mode === 'tut' ? 'stadt' : d.bus; this.mode = mode; this.bus = this.mkBus(type, d.paint[type] || 'linie');
    if (L.sp) opt = { ...opt, time: 'plan', rain: opt.rain === 'schnee' ? 'schnee' : 'plan' }; const lucky = mode === 'free' && opt.rain === 'zufall' ? Math.random() : 1, cold = mode !== 'tut' && (opt.rain === 'schnee' || lucky < .25); const hour = mode === 'tut' ? 10.5 : opt.time !== 'plan' ? +opt.time : mode === 'free' ? 8 + Math.random() * 9 : L.hour, rain = mode === 'tut' || opt.rain === 'klar' ? 0 : cold ? .75 : opt.rain === 'regen' ? .9 : opt.rain === 'zufall' ? (lucky > .7 ? .7 : 0) : L.rain; this.climate(rain, cold, mode === 'line' && L.mist || 0);
    // Baustellen: ab der zweiten Fahrt auf einer Linie zufällig, sonst nach Wunsch
    const known = L.sp ? d.sp[L.id] : d.best[L.id], want = opt.works || 'plan', plan = mode === 'line' && (want === 'an' || (want === 'plan' && known && Math.random() < .5)) ? planWorks(L.stops.map(k => stops[k])) : mode === 'free' && Math.random() < .5 ? planFree([]) : (resetRoads(), null); if (plan) this.works.build(plan); this.sky2 = this.h0 = hour; this.wetT = 60 + Math.random() * 60;
    this.peds.list.length = 0; this.ride = new Ride({ mode, line: L, hour, bus: this.bus, people: this.people, peds: this.peds, ui: this.ui, snd: this.snd, upg: d.upg, auto: d.set.auto, cold, works: plan ? this.works : null }); this.traffic.clear(); this.traffic.count = mode === 'tut' ? 4 : Math.round(this.q.cars * L.traffic * d.set.traffic); for (let i = 0; i < this.traffic.count * 1.5; i++) if (this.traffic.cars.length < this.traffic.count) this.traffic.spawn(this.bus, true);
    for (let i = 0; i < this.peds.count; i++) { const p = this.peds.spawn(this.bus.x, this.bus.z, true); if (p) this.peds.list.push(p); } this.bus.light = false; this.bus.engine = true; this.input.clear(); this.cam = 0; this.setCam(0); this.ui.screen(null); this.ui.hud(true); this.state = 'drive'; this.acc = 0; this.ui.nextStop(); const c = L.color; this.boltT = 25; $('lno').textContent = mode === 'line' ? L.no : mode === 'tut' ? 'F' : '∞'; $('lno').style.background = mode === 'line' ? c : 'var(--r)'; this.sky.update(hour, rain, this.camPos, this.bus, 99); this.tut = mode === 'tut' ? { i: -1, t: 0 } : null; this.ui.tutorial(0, null); if (this.tut) this.tutNext(); this.endT = 0; if (mode === 'line') { this.ui.toast(L.sp ? L.name : `Linie ${L.no}: ${L.name}`, ''); const n = L.tip || (cold ? 'Es ist glatt: doppelten Abstand zum Bremsen einplanen.' : plan ? 'Heute gibt es eine Baustelle auf der Strecke.' : ''); if (n) setTimeout(() => this.state === 'drive' && this.ui.toast(n, 'info long'), 1500); } this.snd.announce(mode === 'tut' ? 'Willkommen in der Fahrschule.' : L.sp && mode === 'line' ? `${L.name}. Willkommen an Bord.` : `Linie ${mode === 'free' ? 'Sonderfahrt' : L.no}. Willkommen an Bord.`);
  }
  restart() { this.start(...this.last_); }
  quit() { this.home(); }
  pause(p) { if (p && this.state === 'drive') { this.state = 'pause'; this.ui.screen('pause'); this.snd.hush(); this.input.clear(); } else if (!p && this.state === 'pause') { this.state = 'drive'; this.ui.screen(null); this.snd.start(); } }
  unstick() { const b = this.bus, c = this.ride.lane(); if (!c) return; const l = c.l, s = clamp(c.u - TRIM - b.d.fo - b.d.wb, 14, l.len - 16), p = l.poly.at(s); b.place(p.x, p.z, Math.atan2(p.tx, p.tz)); b.doorT = 0; b.hand = true; b.rev = false; this.ride.reroute(true); for (const k of [...this.traffic.cars]) if (Math.hypot(k.x - b.cx, k.z - b.cz) < 18) { this.traffic.drop(k); this.traffic.cars.splice(this.traffic.cars.indexOf(k), 1); } }
  finished(R) {
    const d = this.data, un = [], before = totalStars(d); d.money += R.money; d.rides++; d.pax += R.carried; d.km += this.bus.dist / 1000; if (R.tut) d.tut = true; if (!R.free && !R.tut && !R.special) { d.stars[R.line.id] = Math.max(d.stars[R.line.id] || 0, R.stars); d.best[R.line.id] = Math.max(d.best[R.line.id] || 0, Math.round(Math.max(0, R.total))); const now = totalStars(d); for (const l of LINES) if (l.unlock > before && l.unlock <= now) un.push(`Neue Linie frei: ${l.no}, ${l.name}`); for (const l of SPECIALS) if (l.unlock > before && l.unlock <= now) un.push(`Neue Sonderfahrt frei: ${l.name}`); }
    const P = record(d, R); if (P.task) un.unshift(`Tagesaufgabe geschafft! +${P.task.reward} €`); for (const a of P.awards) un.push(`Erfolg: ${a.name} (+${a.eur} €)`); this.cheer = un.length > 0;
    for (const [k, b] of Object.entries(BUSES)) if (!d.buses.includes(k) && d.money >= b.price && d.money - R.money < b.price) un.push(`Genug Geld für den ${b.kind} ${b.name}`); store(d); this.res = [R, un]; this.endT = 2.4; this.ui.tutorial(0, null); this.ui.toast(R.tut ? 'Geschafft!' : R.free ? 'Fahrt beendet' : 'Endstation erreicht', 'good');
  }
  showResult() { this.state = 'result'; this.ui.hud(false); this.ui.screen(null); this.ui.menu.hidden = false; this.ui.result(...this.res); this.snd.hush(); const n = Math.floor(this.res[0].stars); for (let i = 0; i < n; i++) setTimeout(() => this.snd.star(i), 250 + i * 190); setTimeout(() => this.snd.cash(), 400 + n * 190); if (this.cheer) setTimeout(() => this.snd.award(), 900 + n * 190); }
  // --- Fahrschule ---
  tutSteps() {
    const T = this.touch, K = k => `<kbd>${k}</kbd>`, b = () => this.bus, r = () => this.ride; return [
      ['Türen öffnen', T ? 'Tippe rechts auf „Türen“. Vorne steigen die Fahrgäste ein.' : `Drücke ${K('T')}. Vorne steigen die Fahrgäste ein.`, () => b().doorT > 0],
      ['Ticket verkaufen', 'Hör zu, was der Fahrgast möchte. Wähle das Ticket und danach das richtige Wechselgeld.', () => r().sold > 0],
      ['Türen schließen', `Warte, bis alle sitzen oder einen Platz haben. Dann ${T ? 'noch einmal „Türen“' : K('T')}.`, () => r().idx > 0],
      ['Links blinken', `Zeig, dass du losfährst: ${T ? 'linker Pfeil über dem Lenkrad' : K('Q')}.`, () => b().bl < 0],
      ['Bremse lösen und Gas geben', T ? 'Tippe auf das (P), dann halte das Gaspedal. Weiter oben heißt mehr Gas.' : `${K('Leer')} löst die Haltebremse. Dann halte ${K('W')}.`, () => Math.abs(b().v) > 2.5],
      ['Lenken', T ? 'Drehe das Lenkrad. Der Bus ist lang und schwenkt hinten aus. Folge den gelben Pfeilen.' : `Lenke mit ${K('A')} und ${K('D')}. Der Bus ist lang und schwenkt hinten aus. Folge den gelben Pfeilen.`, t => t > 9 && b().dist > 45],
      ['Umschauen', T ? 'Die Kamerataste wechselt zwischen Fahrersitz, außen und Fahrgastraum. Wische, um dich umzusehen.' : `${K('C')} wechselt zwischen Fahrersitz, außen und Fahrgastraum. Mit der Maus ziehst du den Blick.`, t => this.camCh || t > 14],
      ['Sanft bremsen', `Vor der Kurve langsamer werden. ${T ? 'Die Bremse nur bis zum grünen Bereich drücken.' : `${K('S')} kurz antippen statt festhalten.`} Im gelben und roten Bereich schimpfen die Fahrgäste.`, () => r().s > r().path.turns[0]?.end || !r().path.turns.length],
      ['Haltestelle anfahren', `Blinke rechts${T ? '' : ' mit ' + K('E')}, fahre in die Bucht und halte mit der Vorderkante an der gelben Linie.`, () => r().at && r().at.i === 1],
      ['Endstation', 'Alle steigen aus. Danach siehst du deine Bewertung.', () => false]];
  }
  tutNext() { this.tut.i++; this.tut.t = 0; this.camCh = false; const s = this.tutSteps(); this.tut.s = s; const x = s[this.tut.i]; if (x) { this.ui.tutorial(this.tut.i, x); this.snd.beep(); } }
  // --- Eingaben ---
  key(c, down) {
    if (c === 'KeyH') { if (this.state === 'drive') { this.snd.horn(down); if (down && !this.ride.over) this.ride.horn(); } return; } if (!down) return; this.snd.start(); if (c === 'Escape' || c === 'KeyP') { if (this.state === 'drive') this.pause(true); else if (this.state === 'pause') { if (this.ui.cur === 'pause') this.pause(false); else this.ui.screen('pause'); } return; } if (this.state !== 'drive' || !this.ride || this.ride.over) return; const b = this.bus;
    if (/^(Digit|Numpad)[1-4]$/.test(c) && this.ride.sale) { document.querySelectorAll('#sale button')[+c.slice(-1) - 1]?.click(); return; }
    switch (c) {
      case 'KeyT': this.ride.doors(); break; case 'Space': if (Math.abs(b.v) > 3 && !b.hand) { this.ui.toast('Haltebremse nur im Stand.', 'warn'); this.snd.deny(); break; } b.hand = !b.hand; this.snd.click(); break;
      case 'KeyQ': b.bl = b.bl === -1 ? 0 : -1; this.snd.click(); break; case 'KeyE': b.bl = b.bl === 1 ? 0 : 1; this.snd.click(); break; case 'KeyL': b.light = !b.light; this.snd.click(); break; case 'KeyV': b.wiper = !b.wiper; this.snd.click(); break;
      case 'KeyC': this.setCam((this.cam + 1) % 3); this.camCh = true; this.snd.click(); break; case 'KeyR': if (Math.abs(b.v) < .2) { b.rev = !b.rev; this.snd.click(); } else this.ui.toast('Gang nur im Stand wechseln.', 'warn'); break;
      case 'KeyW': case 'ArrowUp': this.gasHint(); break;
    }
  }
  gasHint() { const b = this.bus; if (this.state !== 'drive' || !b || Math.abs(b.v) > .2) return; if (b.doorT > 0) this.ui.hint('open'); else if (b.hand) this.ui.hint('hand'); }
  setCam(i) { this.cam = i; $('hud').classList.toggle('cock', i === 0); this.bus.setView([1, 0, 2][i]); this.input.look.x = this.input.look.y = 0; this.snapCam = true; }
  // --- Simulation in festen Schritten ---
  step(dt, inp) {
    this.sigT += dt; env.uTime.value += dt; const b = this.bus, r = this.ride; if (this.state === 'drive') {
      if (!inp) inp = this.input.read(dt); if (r.over) inp = { thr: 0, brk: .6, steer: 0 }; const tyre = 1 - .13 * (this.data.upg.reifen || 0), loss = Math.max(.22 * env.uWet.value, (r.icy ? .64 : .38) * env.uSnow.value * tyre); const ev = b.step(dt, inp, loss, this.world); r.rainOn = this.sky.rain; r.step(dt, ev, this.sigT); this.half = !this.half;
      if (this.half) { const tn = r.path.turns.find(q => q.end + 14 > r.s); b.into = tn && tn.s - r.s < 60 ? tn.opp : null; const d2 = dt * 2, st = r.next, yb = b.bl === -1 && b.doorT === 0 && Math.abs(b.v) < 6 && r.left && r.cur ? { lane: r.cur.l, s: Math.max(0, r.cur.u - TRIM - b.d.L) } : null, h = this.traffic.update(d2, this.sigT, b, b, this.peds.crossing, yb); if (h) r.carHit(h); this.pq = d2; }
      this.sky2 += dt * (this.mode === 'free' ? 1 / 45 : 8 / 3600); if (this.mode === 'free') { this.wetT -= dt; if (this.wetT < 0) { this.wetT = 70 + Math.random() * 90; this.weather = this.weather > .1 ? 0 : Math.random() < .5 ? .4 + Math.random() * .6 : 0; } }
      if (this.sky.rain > .75 && !this.sky.cold && (this.boltT -= dt) < 0) { this.boltT = 22 + Math.random() * 35; this.bolt = .5; setTimeout(() => this.state === 'drive' && this.snd.thunder(), 900 + Math.random() * 1200); } else if (this.line.id === 4 && this.mode === 'line' && this.weather === LINES[2].rain && this.wetT > 0) this.wetT -= dt;
      if (this.tut && this.tut.s && !r.over) { this.tut.t += dt; const s = this.tut.s[this.tut.i]; if (s && this.tut.t > .8 && s[2](this.tut.t)) this.tutNext(); } if (this.endT > 0 && (this.endT -= dt) <= 0) this.showResult();
    } else if (this.state === 'home') { this.half = !this.half; if (this.half) this.traffic.update(dt * 2, this.sigT, this.camPos, NOBUS, this.peds.crossing, null); }
  }
  crowd(dt) { // Personen zeichnen (einmal pro Bild)
    const P = this.people; P.begin(); if (this.state === 'depot') { P.end(); return; } const b = this.bus || NOBUS, f = this.ride ? this.bus : this.camPos; const hit = this.peds.update(dt, this.sigT, f, b, this.traffic, this.sky.rain); if (hit && this.ride) this.ride.pedHit(hit); if (this.ride) this.ride.draw(); this.works.update(this.now || 0, P); P.end();
  }
  // --- Kameras ---
  camera_(dt, t) {
    const c = this.camera, L = this.input.look, b = this.bus, as = c.aspect; let fov = 58, near = .3; L.t += dt; const moving = b && Math.abs(b.v) > 1.5; if (!this.input.held() && L.t > (this.cam === 1 ? 4 : 2.2) && moving && this.state === 'drive') { L.x *= Math.exp(-dt * 2.5); L.y *= Math.exp(-dt * 2.5); }
    if (this.state === 'home') { this.homeT += dt; const T = this.homeT, a = T * .018 + 2.2; c.position.set(-25 + Math.cos(a) * 200, 52 + Math.sin(T * .05) * 14, 95 + Math.sin(a) * 190); V.set(0, 14, 40); c.up.set(0, 1, 0); c.lookAt(V); fov = as < 1 ? 74 : 52; }
    else if (this.state === 'depot') { this.depotT += dt; const W = innerWidth, H = innerHeight, tall = W <= 820 && H > 480, a = b.h + (tall ? .3 + Math.sin(this.depotT * .16) * .16 : .75 + Math.sin(this.depotT * .16) * .75) - L.x, fw = tall ? W : W - (H <= 480 ? Math.max(300, W * .46) : Math.max(320, Math.min(440, W * .34))), fh = tall ? H * .4 : H, pl = tall ? 100 : H <= 480 ? 80 : 190, fit = (tall ? .81 : .445) * Math.min(fw / H, (fh - pl) / H * 2.6), d = (b.len * (.30 + .24 * Math.abs(Math.sin(a - b.h))) + 1) / fit + b.len * .28, m = b.len * .5 - (b.d.wb + b.d.fo); V.set(b.x - b.fx * m, 1.5, b.z - b.fz * m); c.position.set(V.x + Math.sin(a) * d, 2.6 + L.y * 4 + b.d.H * .35, V.z + Math.cos(a) * d); c.position.y = Math.max(.6, c.position.y); c.lookAt(V); fov = tall ? 78 : 48; c.setViewOffset(W, H, (W - fw) / 2, (H - (fh - pl) - 50) / 2, W, H); }
    else if (b) {
      const B = b.sec[0].body; if (this.cam === 0 || this.cam === 2) { // im Bus
        near = .08; const D = b.d; let S = B, p; if (this.cam === 0) p = V.copy(b.eye); else if (D.decks === 2) p = V.set(.28, 2.3 + 1.32, D.wb + D.fo - 1.75); else p = V.set(.03, D.floor + 1.52, -D.ro + 1.75); p.applyMatrix4(B.matrixWorld); B.getWorldQuaternion(QB); const st = this.cam === 0 ? -clamp(b.steer * .55, -.32, .32) * Math.min(1, Math.abs(b.v) / 3 + .3) : 0; this.lk = lerp(this.lk || 0, st, Math.min(1, dt * 3)); EU.set((this.cam === 0 ? (this.touch ? -.13 : -.185) : -.06) - L.y, Math.PI + this.lk + L.x, 0, 'YXZ'); QT.setFromEuler(EU); c.position.copy(p); c.quaternion.copy(QB).multiply(QT); fov = as < 1 ? clamp(2 * Math.atan(Math.tan(.56) / as) * 57.3, 62, 92) : as > 1.9 ? 62 : 67;
      } else { const mid = b.d.trailer ? 1 : 0, d = (b.len * .62 + 7.5) * (as < 1 ? 1.25 : 1) * (1 + L.d * .5), ha = b.d.trailer ? b.h + Math.atan2(Math.sin(b.h2 - b.h), Math.cos(b.h2 - b.h)) * .35 : b.h; if (this.snapCam) { this.ca = ha; this.snapCam = false; } let w = ha - this.ca; this.ca += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 2.6); const a = this.ca + Math.PI - L.x * 1.1, el = clamp(.33 + L.y * .9, .05, 1.35); V.set(lerp(b.cx, b.x, .4), 1.9 + b.d.H * .2, lerp(b.cz, b.z, .4)); V2.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)); let q = d; for (let s = 5; s < d; s += 1) { const x = V.x + V2.x * s, z = V.z + V2.z * s, N = this.world.near(x, z); if (N && N.some(o => { if (o.hw < 2.2 || o.low) return false; const dx = x - o.x, dz = z - o.z; return Math.abs(dx * o.c - dz * o.s) < o.hw + .8 && Math.abs(dx * o.s + dz * o.c) < o.hd + .8; })) { q = Math.max(5, s - 1); break; } } this.cd = this.cd ? lerp(this.cd, q, q < this.cd ? .35 : Math.min(1, dt * 1.6)) : q; const lift = (d - this.cd) * .35; c.position.copy(V).addScaledVector(V2, this.cd); c.position.y = Math.max(.7, c.position.y + lift); c.lookAt(V); c.rotateX(-.07); fov = as < 1 ? 66 : 55; }
    }
    if (this.state !== 'depot' && c.view?.enabled) c.clearViewOffset();
    if (c.fov !== fov || c.near !== near) { c.fov = fov; c.near = near; c.far = this.q.far * 1.1 + 900; c.updateProjectionMatrix(); } if (b && this.cam === 0 && this.state !== 'depot') b.layoutMirrors(c, this.touch); this.vel.copy(c.position).sub(this.camPos).divideScalar(Math.max(.004, dt)); if (this.vel.length() > 60) this.vel.set(0, 0, 0); this.camPos.copy(c.position);
  }
  render(dt, t) {
    const b = this.bus, r = this.r, foc = b && this.state !== 'home' ? V2.set(b.cx, 0, b.cz) : V2.set(this.camPos.x * .4, 0, this.camPos.z * .4 + 20), drv = this.state !== 'home' && this.state !== 'depot'; if (b) b.animate(this.state === 'pause' ? 0 : dt, t); this.camera_(this.state === 'pause' ? 0 : dt, t); this.sky.update(this.sky2, this.weather || 0, this.camPos, foc, dt, this.vel); if (this.bolt > 0) { this.bolt -= dt; const f = Math.max(0, Math.sin(this.bolt * 26)) * this.bolt * 3; this.sky.hemi.intensity += f; } this.sky.ru.uPx.value = this.px * .9; this.fx.update(this.state === 'pause' ? 0 : dt, b && drvState(this.state) ? b : null, this.sky.rain, this.px * .9, b && this.state !== 'home' ? b : this.camPos, this.state !== 'depot');
    const R = this.sky.ru; if (b) { const q = b.boxes; R.uB.value.set(q[0].x, q[0].z, b.h, q[0].hd); if (q[1]) R.uB2.value.set(q[1].x, q[1].z, b.h2, q[1].hd); else R.uB2.value.set(0, 0, 0, -1); R.uTop.value = b.d.H; b.dropU.uR.value = this.sky.rain; b.lampL.intensity = b.light ? 105 * (.12 + env.uNight.value) : 0; } else { R.uB.value.w = R.uB2.value.w = -1; }
    this.world.update(this.camPos, this.sigT, dt, this.sky.rain); this.traffic.draw({ sh: b ? b.boxes.map(q => ({ x: q.x, z: q.z, c: q.c, s: q.s, w: q.hw * 2.5, l: q.hd * 2.12 })) : [] }); this.drawArrows(t); r.info.reset(); r.shadowMap.needsUpdate = this.q.shadow > 0;
    if (b && drv && this.cam === 0) { this.mi++; if (this.mi % this.q.mir === 0) { const m = b.mir[(this.mi / this.q.mir) & 1], a = this.ar.visible, p = this.pin.visible; for (const x of b.mir) x.grp.visible = false; b.drops.visible = false; this.ar.visible = this.pin.visible = false; const nr = this.sky.rainMesh.visible, ns = this.sky.snowMesh.visible; this.sky.rainMesh.visible = this.sky.snowMesh.visible = false; r.setRenderTarget(m.rt); r.render(this.scene, m.cam); r.setRenderTarget(null); for (const x of b.mir) x.grp.visible = true; b.drops.visible = true; this.ar.visible = a; this.pin.visible = p; this.sky.rainMesh.visible = nr; this.sky.snowMesh.visible = ns; r.shadowMap.needsUpdate = false; } }
    r.render(this.scene, this.camera);
  }
  loop(now) {
    const raw = now - this.last; this.last = now; const dt = Math.min(.1, Math.max(.001, raw / 1000)); this.now = (this.now || 0) + dt; if (this.manual) return; if (this.state === 'pause' && this.fPause) { return; } this.fPause = this.state === 'pause';
    if (this.state !== 'pause') { this.acc = Math.min(.1, (this.acc || 0) + dt); let n = 0; while (this.acc >= STEP && n++ < 6) { this.step(STEP); this.acc -= STEP; } }
    if (this.state !== 'result' && this.state !== 'pause') { this.crowd(dt); } this.render(dt, this.now); if (this.state === 'drive') { this.ui.update(dt); const c = this.ride.cur; this.snd.update(this.bus, this.sky.rain, this.cam !== 1, c && c.l.e.kind !== 'l' ? 1 : .2, dt); this.snd.ambient(dt, env.uNight.value, this.sky.rain, this.sky.cold, this.bus.z, this.cam !== 1); }
    this.perf(raw);
  }
  perf(ms) { // hält die Bildrate durch angepasste Auflösung
    if (ms > 250) return; this.ft += (ms - this.ft) * .06; if (++this.fc < 75) return; this.fc = 0; const s = this.scale; if (this.ft > 21) { if (s > .6) this.scale = Math.max(.6, s - .12); else if (this.data.set.gfx === 'auto' && !this.autoLow && this.ft > 25) { this.autoLow = 1; this.applyQ(); this.scale = .7; } } else if (this.ft < 17.4 && s < 1 && (this.upT = (this.upT || 0) + 1) > 6) { this.upT = 0; this.scale = Math.min(1, s + .08); } if (s !== this.scale) this.size();
  }
}
const drvState = s => s === 'drive' || s === 'pause';
const NOBUS = { x: 9999, z: 9999, cx: 9999, cz: 9999, v: 0, fx: 0, fz: 1, len: 10, idle: 99, steer: 0, boxes: [], hitPoint: () => null, willHit: () => false };
const game = window.linie7 = new Game(); game.boot().catch(e => { console.error(e); const t = $('loadtxt'); if (t) t.textContent = 'Beim Laden ist etwas schiefgegangen: ' + e.message; });
