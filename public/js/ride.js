// Eine Fahrt: Fahrplan, Haltestellen, Fahrgäste, Tickets, Regeln und Bewertung.
import { stops, nodes, lanes, nearest, signal, buildPath, project, laneRoute, armOf, clamp, HW, BAY, TRIM } from './network.js';
import { TICKETS, NAMES, TALK, SPRICH } from './data.js';
import { tint } from './people.js';
import { env } from './textures.js';

// Aussehen der besonderen Fahrgäste
const LOOKS = {
  kids: l => { const k = .66 + Math.random() * .12; l.kid = true; l.h = k; l.w = 1.12; l.sh = tint(pick(['#ff5a4e', '#ffc72e', '#3aa7e0', '#4fc07a', '#b06be0', '#ff8ac0'])); },
  fans: l => { const a = Math.random() < .5; l.sh = tint(a ? '#d7242f' : '#f6f3ec'); l.pa = tint(a ? '#f0ede4' : '#22304a'); if (Math.random() < .6) l.ha = tint(a ? '#f6f3ec' : '#d7242f'); },
  night: l => { l.sh = tint(pick(['#ff3fa0', '#35e0d0', '#9a5cff', '#ffd23f', '#1c1c22', '#e8e8ee'])); l.pa = tint(pick(['#17171c', '#2b2140', '#40303a'])); if (Math.random() < .25) l.ha = tint(pick(['#ff5ad0', '#42e07a', '#5ab8ff'])); },
};
const pick = a => a[Math.random() * a.length | 0], N = {};
export const fmtTime = s => { s = ((s % 86400) + 86400) % 86400; return String(s / 3600 | 0).padStart(2, '0') + ':' + String(s / 60 % 60 | 0).padStart(2, '0'); };
export class Ride {
  constructor(o) { // o: mode, line, bus, people, peds, ui, snd, upg, auto (Tickets), wantBlink
    Object.assign(this, o); const L = this.line; this.free = this.mode === 'free'; this.tut = this.mode === 'tut'; this.sp = this.mode === 'line' ? L.sp : null; this.sing = 0; this.chants = this.woke = this.coned = 0; this.chantT = 16; this.wide = this.bus.d.wb < 5 ? .65 : this.bus.d.trailer ? 1.05 : .95;
    this.stops = (this.free ? this.freeStart() : this.tut ? ['birken', 'rosen'] : L.stops).map(k => typeof k === 'string' ? stops[k] : k); this.idx = 0; this.path = buildPath(this.stops[0].lane, this.stops, this.wide); this.hint = this.s = this.path.marks[0].s; this.off = 0;
    this.time = 0; this.t0 = Math.round((this.hour ?? L.hour) * 3600 / 60) * 60; this.pax = []; this.wait = new Map(); this.sale = null; this.at = null; this.mood = 88; this.over = false; this.done = false; this.cool = {}; this.log = []; this.fares = 0; this.sold = 0; this.carried = 0; this.tips = 0;
    this.pen = { smooth: 0, rules: 0 }; this.count = {}; this.punct = []; this.prec = []; this.spT = 0; this.wrong = 0; this.dark = 0; this.wet = 0; this.sig = { turn: null, ok: false }; this.seen = null; this.quiet = 0; this.steps = null; this.schedule();
    const st = this.stops[0], b = this.bus, off = HW + BAY - b.d.W / 2 - .35, p = st.at(st.front, off), fo = b.d.wb + b.d.fo, h = Math.atan2(p.tx, p.tz); b.place(p.x - p.tx * fo, p.z - p.tz * fo, h); b.hand = true; b.doorT = b.door = 0; b.setDest(this.free ? 'Sonderfahrt' : this.tut ? 'Fahrschule' : this.sp ? L.name : `${L.no}  ${this.stops[this.stops.length - 1].name}`);
    this.first = true; this.fill(0); this.fill(1);
  }
  schedule() { // Fahrplan aus Streckenlänge, Tempolimits und Ampeln
    const P = this.path, pace = this.line.pace * (this.cold ? .92 : 1), old = this.works?.plan?.old || [], more = this.works?.plan?.edge && old.length, t = [this.tut ? 60 : 45]; let prev = P.marks[0].s; const at = [];
    let L = 0; const seg = []; for (let i = 0; i < P.lanes.length; i++) { const l = P.lanes[i]; seg.push([L, L += l.len, Math.min(l.limit, this.bus.d.vmax) / 3.6 * (more && !old.includes(l) ? .78 : pace)]); if (P.signals[i]) seg.push([L, L += P.signals[i].c.len, 5.2]); }
    for (let k = 1; k < P.marks.length; k++) { const m = P.marks[k].s; let d = 0; for (const [a, b, v] of seg) { const o = Math.min(b, m) - Math.max(a, prev); if (o > 0) d += o / v; } d += P.signals.filter(s => s.s > prev && s.s < m && s.node.signal).length * 6 + 11; t.push(t[k - 1] + (k > 1 ? 26 : 0) + d); prev = m; }
    this.plan = t.map(v => Math.round(v / 5) * 5);
  }
  get clock() { return this.t0 + this.time; }
  get next() { return this.stops[this.idx]; }
  get delay() { return this.time - (this.plan[this.idx] ?? 0); }
  freeStart() { const all = Object.values(stops), a = pick(all.filter(s => s.e.kind !== 'l' && !s.e.closed)); return [a, this.far(a), null].filter(Boolean); }
  far(a) { const o = Object.values(stops).filter(s => { if (s === a || s.name === a.name || s.e.closed) return false; const r = laneRoute(a.lane, s.lane); if (!r) return false; const d = r.reduce((q, l) => q + l.len + 36, 0); return r.length > 1 && d < 1300; }); return pick(o.length ? o : Object.values(stops)); }
  // --- Wartende Fahrgäste ---
  fill(i) {
    const st = this.stops[i]; if (!st || this.wait.has(st) || (!this.free && i >= this.stops.length - 1)) return; const room = this.bus.d.cap - this.pax.length, n = this.tut ? 3 : Math.max(1, Math.min(Math.round((1.6 + Math.random() * 3.4 + this.line.diff * .3 + (this.sp === 'fans' ? 2 : 0)) * this.bus.d.crowd), 9, room)), a = [], names = this.sp ? this.line.names : NAMES;
    const pt = Math.max(.12, .42 - .1 * (this.upg.karte || 0)); for (let k = 0; k < n; k++) { const u = st.front - 2.2 - (k % 5) * 1.25 - Math.random() * .5, p = st.at(u, HW + BAY + 1 + (k / 5 | 0) * .9 + Math.random() * .5); const l = this.people.look(); if (this.sp) LOOKS[this.sp](l); a.push({ l, st: 'wait', fr: -1, x: p.x, y: .14, z: p.z, ry: Math.atan2(p.tz, -p.tx) + (Math.random() - .5) * 1.2, name: pick(names), path: [], ticket: this.sp !== 'kids' && (this.tut ? k === 0 : Math.random() < pt) ? pick(TICKETS) : null, mv: 0 }); }
    if (this.sp === 'kids') { const p = a[a.length - 1], q = st.at(st.front - 34 - Math.random() * 8, HW + BAY + 1.6); p.x = q.x; p.z = q.z; p.run = true; } // Nachzügler
    this.wait.set(st, a);
  }
  // --- Koordinaten: -1 Welt, 0 vorderer Teil, 1 Nachläufer ---
  toWorld(f, x, z) { const b = this.bus, h = f ? b.h2 : b.h, ox = f ? b.tx : b.x, oz = f ? b.tz : b.z, s = Math.sin(h), c = Math.cos(h); return [ox + x * c + z * s, oz - x * s + z * c]; }
  toLocal(f, x, z) { const b = this.bus, h = f ? b.h2 : b.h, dx = x - (f ? b.tx : b.x), dz = z - (f ? b.tz : b.z), s = Math.sin(h), c = Math.cos(h); return [dx * c - dz * s, dx * s + dz * c]; }
  frame(p, f) { if (p.fr === f) return; const h = q => q < 0 ? 0 : q ? this.bus.h2 : this.bus.h; let w = p.fr < 0 ? [p.x, p.z] : this.toWorld(p.fr, p.x, p.z); if (f >= 0) w = this.toLocal(f, w[0], w[1]); p.ry += h(p.fr) - h(f); p.x = w[0]; p.z = w[1]; p.fr = f; }
  walk(p, dt, sp = 1.35) {
    const q = p.path[0]; if (!q) { p.mv = 0; return true; } this.frame(p, q.f); const dx = q.x - p.x, dz = q.z - p.z, dy = q.y - p.y, d = Math.hypot(dx, dz), m = sp * dt * (q.sp || 1); if (q.in !== undefined) p.door = q.in;
    if (d <= m && Math.abs(dy) <= m * 2) { p.x = q.x; p.z = q.z; p.y = q.y; p.path.shift(); if (q.fn) q.fn(); if (!p.path.length) { p.mv = 0; return true; } return false; }
    if (d > 1e-4) { const k = Math.min(1, m / d); p.x += dx * k; p.z += dz * k; p.y += dy * Math.min(1, k * 1.4); let w = Math.atan2(dx, dz) - p.ry; p.ry += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 9); } else p.y += clamp(dy, -m, m); p.mv = 1; p.l.ph += dt * sp * 4.6; return false;
  }
  aisle(from, to) { // Weg im Bus zwischen zwei Plätzen {x,y,z,sec}
    const D = this.bus.d, r = [], add = (x, y, z, f) => r.push({ x, y, z, f }), fl = D.floor; let f = from.sec, y = from.y; add(0, y, from.z, f);
    if (y !== to.y) { const zs = D.wb / 2 - 1.7, up = to.y > y, a = [[0, fl, zs], [.85, fl, zs], [.85, 2.3, zs + 2.1], [0, 2.3, zs + 2.1]]; for (const q of up ? a : a.reverse()) add(...q, 0); }
    if (f !== to.sec) { add(0, fl, f ? D.trailer.axle - .7 : -D.ro + .3, f); add(0, fl, f ? -D.ro + .3 : D.trailer.axle - .7, to.sec); } add(0, to.y, to.z, to.sec); return r;
  }
  // --- Türtaste ---
  doors() {
    const b = this.bus; if (this.over) return; if (b.doorT > 0) { if (this.pax.concat(this.boarding()).some(p => p.door)) { this.ui.toast('Tür blockiert. Kurz warten.', 'warn'); this.snd.deny(); return; } b.doorT = 0; this.snd.door(false); this.closed(); return; }
    if (Math.abs(b.v) > .15) { this.ui.toast('Erst anhalten, dann Türen öffnen.', 'warn'); this.snd.deny(); return; } b.v = 0; b.doorT = 1; b.hand = true; this.snd.door(true); this.opened();
  }
  boarding() { return this.at ? this.at.board : []; }
  rel(st) { const b = this.bus, dx = b.fxp - st.cx, dz = b.fzp - st.cz, bx = b.x - st.cx, bz = b.z - st.cz; const latF = dx * st.rx + dz * st.rz, latR = bx * st.rx + bz * st.rz; return { ds: dx * st.tx + dz * st.tz, gap: HW + BAY - (latF + latR) / 2 - b.d.W / 2, ang: b.fx * st.tx + b.fz * st.tz }; }
  opened() {
    let st = this.next; const i = this.idx, r = st && this.rel(st); if (!st || Math.abs(r.ds) > 7 || r.gap > 2.7 || r.gap < -1.5 || r.ang < .85) { this.ui.toast(st && Math.abs(r.ds) < 40 ? (r.ds < 0 ? `Noch ${Math.max(1, Math.round(-r.ds))} m bis zur gelben Linie.` : `${Math.round(r.ds)} m zu weit gefahren.`) : 'Hier ist keine Haltestelle.', 'warn'); this.stray = true; return; }
    const lead = this.first; const board = this.wait.get(st) || []; this.at = { st, i, board, alight: [], t: 0, saidDone: false }; if (!lead) {
      const a = clamp(100 - Math.max(0, Math.abs(r.ds) - .5) * 20, 0, 100), g = clamp(100 - Math.max(0, Math.abs(r.gap - .35) - .35) * 62, 0, 100), sc = Math.round(a * .65 + g * .35); this.prec.push(sc);
      if (!this.free && !this.tut) { const late = this.time - this.plan[i]; this.punct.push(Math.round(clamp(100 - Math.max(0, late - 15) * 1.1 - Math.max(0, -late - 60) * .6, 0, 100))); if (late > 60) this.say('late', 1); }
      this.ui.stopScore(sc, r.ds, r.gap, this.free || this.tut ? null : this.time - this.plan[i]); if (sc > 90) { this.say('stopgood', .55); this.mood = Math.min(100, this.mood + 5); } else if (sc < 45) this.say('stopbad', .8);
    } this.first = false; const last = !this.free && i === this.stops.length - 1; let k = 0; const late = board.find(p => p.run); if (late) { this.say2(late, pick(this.line.late)); late.wave = 2; } for (const p of this.pax) if (last || p.dest === st || (this.free && Math.random() < .45)) { p.st = 'out0'; p.t = k++ * .75 + .9; this.at.alight.push(p); } const A = this.at.alight; if (this.sp === 'night' && !last && A.length && (i === 1 || Math.random() < .5)) { const p = this.sleeper = pick(A); p.asleep = true; this.say2(p, 'Zzz … zzz …'); this.snd.snore(); this.ui.hint('wake'); } if (this.arrived) this.arrived(i);
    board.forEach((p, q) => { p.st = 'queue'; p.q = q; }); this.snd.ding();
  }
  closed() {
    const A = this.at; this.at = null; if (!A) { this.stray = false; return; } for (const p of A.board) if (p.fr < 0) { p.st = 'wait'; p.path = []; p.mv = 0; } else if (p.st !== 'sit') { p.st = 'go'; }
    if (A.board.some(p => p.fr < 0)) { this.mood -= 6; this.count['Fahrgäste stehen gelassen'] = (this.count['Fahrgäste stehen gelassen'] || 0) + 1; this.pen.smooth += 4; this.ui.toast('Es standen noch Fahrgäste draußen.', 'warn'); } if (this.sale) { this.sale = null; this.ui.sale(null); } for (const p of A.alight) if (p.fr >= 0 && p.st === 'out0') { p.dest = this.stops[A.i + 1] || p.dest; p.st = 'sit'; p.asleep = false; this.say('missed', 1); }
    this.wait.delete(A.st); this.left = { st: A.st, t: 0, d: this.bus.dist, ok: false }; this.advance();
  }
  advance() {
    this.idx++; if (this.free) { this.stops.splice(0, this.idx); this.idx = 0; while (this.stops.length < 2) this.stops.push(this.far(this.stops[this.stops.length - 1] || stops.birken)); this.reroute(true); }
    if (this.idx >= this.stops.length) { this.finish(); return; } this.fill(this.idx); this.fill(this.idx + 1); this.sig.st = false; const n = this.next, last = this.idx === this.stops.length - 1 && !this.free; this.snd.announce(`Nächste Haltestelle: ${n.name}.` + (last ? ' Endstation. Bitte alle aussteigen.' : '')); this.ui.nextStop();
  }
  lane() { const b = this.bus, r = nearest(b.fxp, b.fzp, N); if (!r) return null; const d = r.tx * b.fx + r.tz * b.fz; return { l: r.e.lanes[d >= 0 ? 0 : 1], u: d >= 0 ? r.s : r.e.len - r.s, lat: d >= 0 ? r.lat : -r.lat, node: r.node, dot: Math.abs(d) }; }
  reroute(silent) { const c = this.lane(); if (!c) return; const rest = this.stops.slice(this.idx); if (!rest.length) return; let l = c.l; if (rest[0].lane === l && c.u > rest[0].front + 9) { const n = l.next[0]; l = n.to; } if (!laneRoute(l, rest[0].lane)) return; this.path = buildPath(l, rest, this.wide); const p = project(this.path, this.bus.fxp, this.bus.fzp, 0, 0, this.path.lanes[0].len + 40); this.s = this.hint = p.s; this.sig = { turn: null, ok: false }; if (!silent) this.ui.toast('Route neu berechnet.', 'info'); }
  mark() { const m = this.path.marks.find(m => m.stop === this.next); return m ? m.s : null; }
  // --- Kommentare und Strafen ---
  say(k, p = 1, who = null) { if (Math.random() > p || (this.cool.say || 0) > this.time) return; const r = this.pax.filter(q => q.fr >= 0); if (!r.length && k !== 'ped') return; const q = who || pick(r); if (!q) return; this.cool.say = this.time + 5; const list = this.lines(k); let t = pick(list); if (t === this.lastSay) t = list[(list.indexOf(t) + 1) % list.length]; this.lastSay = t; this.ui.say(k === 'ped' ? 'Fußgänger' : q.name, t, q.l); q.wave = 1.2; }
  // Sprüche: Sonderfahrten haben eigene, im Winter kommen Winterwitze dazu
  lines(k) { if (this.cold && k === 'good' && Math.random() < .45) return TALK.snow; return (this.sp && this.line.talk[k]) || TALK[k]; }
  // Hupe: weckt Schläfer, freut die Fans, stört die Nachteulen
  horn() {
    const p = this.sleeper; if (p && p.asleep && this.at) { p.asleep = false; p.t = .7; p.wave = 1.2; this.woke++; this.mood = Math.min(100, this.mood + 4); this.say2(p, pick(SPRICH.woke)); return; }
    if (this.sp === 'fans' && this.sing > 0) { if (!this.sung) { this.sung = true; this.chants++; this.mood = Math.min(100, this.mood + 9); this.ui.toast('Der Bus bebt! Beste Laune.', 'good'); this.snd.cheer(); for (const q of this.pax) q.wave = 1.5 + Math.random(); } return; }
    if (this.sp === 'night' && !this.at && this.pax.length && (this.cool.wake || 0) < this.time) { this.cool.wake = this.time + 4; this.mood = clamp(this.mood - 7, 0, 100); this.cool.say = 0; this.say('horn', 1); return; } this.say('horn', .3);
  }
  extras(dt, v) { // Besonderheiten der Sonderfahrten, Winter und Baustellen
    if (this.sp === 'fans') { if (this.sing > 0) { this.sing -= dt; this.bus.rollV += Math.sin(this.time * 11) * dt * .22; if (this.sing <= 0 && !this.sung) this.ui.toast('Schade, keiner hat gehupt.', 'warn'); } else if (v > 3 && this.pax.length > 1 && (this.chantT -= dt) < 0) { this.chantT = 24 + Math.random() * 12; this.sing = 7; this.sung = false; const p = pick(this.pax); this.ui.say('Fanblock', pick(this.line.chant), p.l); this.cool.say = this.time + 5; this.snd.chant(); this.ui.hint('horn'); for (const q of this.pax) q.wave = 2; } }
    const c = this.cur; this.icy = false; if (!c) return;
    if (this.cold) { const I = c.l.ice; if (I && c.dot > .8 && c.lat > 0) { this.icy = c.u > I.a && c.u - this.bus.len < I.b && !c.node; const d = I.a - c.u; if (d > 0 && d < 80 && v > 3 && this.iceL !== c.l) { this.iceL = c.l; this.ui.toast('Glatteis voraus. Jetzt nicht hart bremsen!', 'ice'); this.snd.beep(); } } }
    const W = this.works; if (!W) return; const n = W.step(dt, this.bus); if (n) { this.coned += n; this.snd.cone(); this.mood = clamp(this.mood - 2 * n, 0, 100); this.rule('cone', 3 + n * 2, n > 1 ? `${n} Leitkegel umgefahren` : 'Leitkegel umgefahren', 1.2); this.say('cone', .9); }
    const p = W.plan, N = c.l.narrow; if (N) { this.inWorks = c.u > N.a - 13 && c.u < N.b + 6; if (c.u > N.a - 62 && c.u < N.a && this.narrowL !== c.l && v > 1) { this.narrowL = c.l; this.ui.toast('Engstelle voraus. Links halten, Tempo 30.', 'warn'); this.say('narrow', .8); } if (c.u > N.a) this.narrowed = true; } else this.inWorks = false;
    if (p?.split && !this.toldW && Math.hypot(p.split.x - this.bus.x, p.split.z - this.bus.z) < 95 && v > 1 && !this.at) { this.toldW = true; this.ui.toast('Straße gesperrt. Folge der Umleitung.', 'warn'); if (this.next) this.snd.announce('Achtung, Baustelle. Wir fahren eine Umleitung.'); this.cool.say = 0; this.say('works', 1); }
  }
  smoothHit(k, n, label, cd = 2.2) { if ((this.cool[k] || 0) > this.time) return; this.cool[k] = this.time + cd; const f = 1 - .17 * (this.upg.feder || 0); this.pen.smooth += n * f * 5 / Math.max(4, this.stops.length); this.mood = clamp(this.mood - n * 1.7 * f, 0, 100); this.count[label] = (this.count[label] || 0) + 1; this.say(k, .9); }
  rule(k, n, label, cd = 3) { if ((this.cool['r' + k] || 0) > this.time) return; this.cool['r' + k] = this.time + cd; if (this.free) { this.count[label] = (this.count[label] || 0) + 1; if (k === 'crash' || k === 'car' || k === 'ped') this.ui.toast(label); return; } this.pen.rules += n; this.count[label] = (this.count[label] || 0) + 1; this.ui.toast(label, 'bad'); this.snd.deny(); }
  // --- Ticketverkauf ---
  sell(id) { const s = this.sale; if (!s || s.stage !== 0) return; if (id !== s.k.id) { this.say2(s.p, pick(TALK.ticketbad)); this.mood -= 4; s.bad = (s.bad || 0) + 1; this.snd.deny(); this.ui.sale(s, id); return; } this.snd.print(); const pay = [2, 5, 10, 20].filter(v => v >= s.k.price), paid = s.paid = pay[Math.random() < .7 ? 0 : Math.min(1, pay.length - 1)], ch = Math.round((paid - s.k.price) * 100) / 100, o = new Set([ch]); while (o.size < 3) { const v = Math.round((ch + pick([-1, -.5, .5, 1, 1.5, -.2, .2, 2])) * 100) / 100; if (v >= 0) o.add(v); } s.change = ch; s.opts = [...o].sort((a, b) => a - b); s.stage = 1; if (ch === 0) this.giveChange(0); else this.ui.sale(s); }
  giveChange(v) { const s = this.sale; if (!s || s.stage !== 1) return; if (v !== s.change) { this.say2(s.p, pick(TALK.changebad)); this.mood -= 4; this.snd.deny(); s.bad = (s.bad || 0) + 1; this.ui.sale(s, v); return; } this.fares += s.k.price; this.sold++; this.snd.coins(); if (!s.bad) this.mood = Math.min(100, this.mood + 2); const p = s.p; this.sale = null; this.ui.sale(null); this.seat(p); }
  say2(p, t) { this.ui.say(p.name, t, p.l); }
  seat(p) { const b = this.bus, fs = b.seats.filter(s => !s.who); let s = fs.length ? (b.d.decks ? pick(fs) : fs.sort((a, c) => Math.random() - .5)[0]) : b.stand.find(s => !s.who) || { x: 0, y: b.d.floor, z: 1, sec: 0 }; s.who = p; p.seat = s; p.st = 'go'; p.path = [...this.aisle({ y: b.d.floor, z: b.doors[0].z - .1, sec: 0 }, s), { x: s.x, y: s.y, z: s.z, f: s.sec }]; const rest = this.stops.slice((this.at?.i ?? this.idx) + 1); p.dest = rest.length ? pick(rest) : null; this.carried++; const i = this.pax.indexOf(p); if (i < 0) this.pax.push(p); if (this.at) this.at.board = this.at.board.filter(q => q !== p); }
  // --- Ablauf an der Haltestelle ---
  people_(dt) {
    const b = this.bus, D = b.d, A = this.at, open = b.door > .85, dz = b.doors[0].z, ws = D.W / 2, fl = D.floor;
    if (A) { A.t += dt;
      for (const p of A.alight) { if (p.st !== 'out0' || !open || p.asleep) continue; p.t -= dt; if (p.t > 0) continue; const ds = b.doors.length > 1 ? b.doors.slice(1) : b.doors, d = ds.find(q => q.sec === p.seat.sec) || ds[0]; p.st = 'out'; p.seat.who = null; const o = this.toWorld(d.sec, -ws - .8, d.z), n = nearest(o[0], o[1], N), e = n.e, side = A.st.dir, away = A.st.at(A.st.front - 14 - Math.random() * 10, HW + BAY + 1.9);
        p.path = [...this.aisle(p.seat, { y: fl, z: d.z, sec: d.sec }), { x: -ws + .45, y: fl, z: d.z, f: d.sec, in: true }, { x: -ws - .75, y: .14, z: d.z, f: d.sec, in: true }, { x: o[0], y: .14, z: o[1], f: -1, in: false, fn: () => { p.st = 'gone'; const s = nearest(p.x, p.z, N); this.peds.list.push({ l: p.l, st: 'walk', e: A.st.e, side, s: s.s, dir: Math.random() < .5 ? 1 : -1, v: 1.2 + Math.random() * .4, x: p.x, z: p.z, ry: p.ry, wait: 0, jump: 0, lane: 0 }); } }]; }
      this.pax = this.pax.filter(p => p.st !== 'gone'); const outN = A.alight.filter(p => p.st === 'out' || p.st === 'out0').length, one = b.doors.length === 1;
      let busy = A.board.some(p => p.st === 'enter' || p.st === 'pay'); A.board.forEach((p, i) => { if (p.st === 'queue') { const k = i - (busy ? 1 : 0), w = this.toWorld(0, -ws - .95, dz - .15 - Math.max(0, k) * .8); if (k <= 0 && !busy && open && !(one && outN) && Math.hypot(w[0] - p.x, w[1] - p.z) < .5) { busy = true; p.st = 'enter'; if (p.run) { p.run = false; this.mood = Math.min(100, this.mood + 3); this.say2(p, pick(SPRICH.thanks)); } p.path = [{ x: -ws - .55, y: .14, z: dz, f: 0, in: true }, { x: -ws + .5, y: fl, z: dz, f: 0, in: true }, { x: -.12, y: fl, z: dz - .05, f: 0, in: true, fn: () => { p.door = false; } }]; } else if (Math.hypot(w[0] - p.x, w[1] - p.z) > .15) { p.path = [{ x: w[0], y: .14, z: w[1], f: -1 }]; this.walk(p, dt, p.run ? 3.7 : 1.5); } else { p.mv = 0; p.ry = b.h - Math.PI / 2 + Math.PI; } }
        else if (p.st === 'enter') { if (this.walk(p, dt)) { p.st = 'pay'; p.t = .45; p.ry = 1.5; if (p.ticket) { this.sale = { p, k: p.ticket, ask: pick(p.ticket.asks), stage: 0, t: 0 }; if (!this.auto) { this.ui.sale(this.sale); this.snd.ding(); } } else this.snd.beep(); } }
        else if (p.st === 'pay') { p.ry += (1.45 - p.ry) * .1; if (p.ticket) { if (this.auto && this.sale) { this.sale.t += dt; if (this.sale.t > 1.4) { this.fares += p.ticket.price; this.sold++; this.snd.print(); this.sale = null; this.seat(p); } } } else if ((p.t -= dt) < 0) this.seat(p); } });
      A.left = outN + A.board.length; if (!A.left && A.t > 2 && !A.saidDone) { A.saidDone = true; if (!this.free && A.i === this.stops.length - 1) { this.finish(); return; } this.ui.hint('doors'); }
    }
    for (const p of this.pax) { if (p.st === 'go') { if (this.walk(p, dt, 1.25)) p.st = 'sit'; } else if (p.st === 'out') this.walk(p, dt, 1.25); else if (p.st === 'sit') { p.ry += (0 - p.ry) * Math.min(1, dt * 6); p.mv = 0; } if (p.wave > 0) p.wave -= dt; }
  }
  draw() {
    const P = this.people, b = this.bus; for (const a of this.wait.values()) for (const p of a) this.one(p); for (const p of this.pax) this.one(p);
    if (b.inside !== 1) { b.driver ||= { ...P.look(() => .35), sh: [.05, .16, .3], pa: [.03, .04, .07], ha: [.12, .07, .04], h: 1, w: 1, ph: 0 }; P.draw(b.driver, b.eye.x, b.d.floor + .1, b.eye.z - .12, 0, 0, 1, 0, b.sec[0].body.matrixWorld); }
  }
  one(p) {
    const s = p.st === 'sit' && p.seat && p.seat.dk !== undefined ? 1 : 0, b = this.bus, on = p.fr >= 0, k = on ? (s ? .022 : .045) : 0; let lx = clamp(-b.ay * k, -.2, .2), lz = clamp(-b.ax * k, -.2, .2), y = p.y, x = p.x; if (p.asleep) { lz += .3; lx += .08 * Math.sin(this.time * 1.5); }
    if (on && this.sing > 0) y += Math.abs(Math.sin(this.time * 5.5 + (p.l.ph % 1))) * (s ? .05 : .13); if (this.sp === 'night' && p.mv) { const w = Math.sin(this.time * 3.4 + p.x) * .09; lx += w; x += w * .6; }
    this.people.draw(p.l, x, y, p.z, p.ry, p.mv ? 1 : 0, s, p.wave > 0 ? Math.min(1, p.wave * 2) : 0, on ? b.sec[p.fr].body.matrixWorld : null, lx, lz);
  }
  // --- Regelwerk pro Schritt ---
  step(dt, ev, sigT) {
    if (this.over) return; this.time += dt; const b = this.bus, v = Math.abs(b.v), kmh = v * 3.6; this.people_(dt); if (this.over) return;
    const pr = project(this.path, b.fxp, b.fzp, this.hint, 30, 60); this.s = this.hint = pr.s; this.off = pr.d > 13 ? this.off + dt : 0; if (this.off > 1.8 && v > 1) { this.off = 0; this.reroute(); }
    const c = this.lane(); this.cur = c; this.extras(dt, v);
    for (const e of ev) { if (e.t === 'curb') this.smoothHit('curb', 5, 'Bordstein überfahren'); if (e.t === 'crash') { this.smoothHit('crash', 10, 'Zusammenstoß'); this.rule('crash', 14, 'Hindernis gerammt', 4); this.snd.crash(); } if (e.t === 'slip') { this.snd.skid(); this.say('ice', .9); } }
    const k = (1 + .1 * (this.upg.feder || 0)) * (this.sp === 'night' ? .9 : 1); if (v > .6) { if (b.ax < -2.75 * k) this.smoothHit('brake', clamp(4 + (-b.ax - 2.75) * 5, 4, 11), 'Harte Bremsung'); if (Math.abs(b.ay) > 2.7 * k && v > 3) this.smoothHit('curve', clamp(4 + (Math.abs(b.ay) - 2.7) * 4, 4, 9), 'Kurve zu schnell'); if (b.ax > 1.95 * k) this.smoothHit('accel', 3, 'Ruppig beschleunigt', 4); }
    if (c) {
      const lim = c.l.limit; this.limit = c.node && c.node.arms.length > 2 ? Math.max(lim, 30) : lim; if (this.inWorks) this.limit = Math.min(30, this.limit); if (kmh > this.limit + 6) { this.spT += dt * (1 + (kmh - this.limit) / 25); if (this.spT > 2.6) { this.rule('speed', clamp((kmh - this.limit) * .35, 3, 12), `Zu schnell: ${Math.round(kmh)} statt ${this.limit}`, 5); if (kmh > this.limit + 12) this.say('speed', .9); this.spT = 0; } } else this.spT = Math.max(0, this.spT - dt * 2);
      const rest = c.l.e.len - c.u, line = TRIM + 5.1; if (this.pl && this.pl.l === c.l && this.pl.rest > line && rest <= line && v > .5 && c.lat > -1 && c.l.to.signal) { const gr = armOf(c.l.to, c.l.e).group; if (signal(c.l.to, gr, sigT) < 2 && signal(c.l.to, gr, sigT - (this.cold ? 2.4 : 1)) < 2) { this.rule('red', 25, 'Rote Ampel überfahren', 5); this.say('red', 1); } } this.pl = { l: c.l, rest };
      if (!c.node && c.lat < -.4 && c.dot > .8 && v > 2) { this.wrong += dt; if (this.wrong > 3) { this.wrong = 0; this.rule('lane', 6, 'Auf der Gegenspur', 6); } } else this.wrong = 0;
      this.sigAhead = c.l.to.signal && rest < 130 && rest > line ? { s: signal(c.l.to, armOf(c.l.to, c.l.e).group, sigT), d: rest - line } : null;
    }
    // Blinken beim Abbiegen und an Haltestellen
    const T = this.path.turns.find(t => t.end + 4 > this.s); if (T && this.s > T.s - 55) { if (this.sig.turn !== T) this.sig = { ...this.sig, turn: T, ok: false }; const want = T.dir === 'l' ? -1 : 1; if (b.bl === want && this.s < T.s + 12) this.sig.ok = true; if (this.s > T.s + 12 && !this.sig.done && v > 1) { this.sig.done = true; if (!this.sig.ok) this.rule('blink', 4, 'Blinken vergessen', 3); } if (this.s > T.end - 1 && this.sig.ok && b.bl === want) b.bl = 0; } else this.sig.done = false;
    const m = this.mark(); if (m !== null && !this.at) { const d = m - this.s; if (d < 55 && d > -6 && b.bl === 1) this.sig.st = true; if (d < 1.2 && b.bl === 1 && v < 1) b.bl = 0; if (d < -20 || (d < -7 && this.rel(this.next).ds > 20)) this.miss(); }
    if (this.left) { const q = b.dist - this.left.d; if (b.bl === -1) this.left.ok = true; if (q > 24) { if (!this.left.ok) this.rule('blink', 3, 'Beim Abfahren links blinken', 3); if (b.bl === -1) b.bl = 0; this.left = null; } }
    if (env.uNight.value > .6 && !b.light && v > 3) { this.dark += dt; if (this.dark > 7) { this.dark = 0; this.rule('light', 5, 'Ohne Licht unterwegs', 12); this.say('dark', 1); this.ui.hint('light'); } } else this.dark = 0;
    if (this.rainOn > .4 && !b.wiper && v > 2) { this.wet += dt; if (this.wet > 6) { this.wet = -14; this.say('wiper', 1); this.ui.hint('wiper'); } }
    this.quiet = v > 3 ? this.quiet + dt : this.quiet; if (Object.values(this.cool).some(t => t > this.time - 1)) this.quiet = 0; if (this.quiet > 38) { this.quiet = 0; this.mood = Math.min(100, this.mood + 6); this.say(this.rainOn > .5 && !this.cold && Math.random() < .3 ? 'rain' : 'good', 1); } this.mood = clamp(this.mood + dt * .12, 0, 100);
  }
  miss() { const n = this.next.name; this.prec.push(0); if (!this.free && !this.tut) this.punct.push(0); this.ui.toast(`Haltestelle ${n} verpasst`, 'bad'); this.mood = clamp(this.mood - 14, 0, 100); this.say('missed', 1); this.count['Haltestelle verpasst'] = (this.count['Haltestelle verpasst'] || 0) + 1; const st = this.next; this.wait.delete(st); this.pax.forEach(p => { if (p.dest === st) p.dest = this.stops[this.idx + 1] || null; }); this.first = false; this.advance(); }
  carHit(h) { this.snd.crash(); if (h.front) { this.smoothHit('crash', 9, 'Zusammenstoß'); this.rule('car', 18, 'Auto gerammt', 6); } else { this.mood -= 3; this.say('crash', 1); } }
  pedHit(p) { this.rule('ped', 30, 'Fußgänger musste springen', 5); this.say('ped', 1, { l: p.l }); this.mood -= 10; }
  // --- Navigation ---
  nav() { const T = this.path.turns.find(t => t.end - 3 > this.s), m = this.mark(); return { turn: T ? { d: Math.max(0, T.s - this.s), dir: T.dir, now: this.s > T.s } : null, stop: m === null ? null : m - this.s }; }
  finish() {
    if (this.over) return; this.over = true; const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 100; const R = this.result = { mode: this.mode, line: this.line, free: this.free, tut: this.tut, punct: Math.round(avg(this.punct)), smooth: Math.round(clamp(100 - this.pen.smooth, 0, 100)), prec: Math.round(avg(this.prec)), rules: Math.round(clamp(100 - this.pen.rules, 0, 100)), count: this.count, fares: Math.round(this.fares * 100) / 100, sold: this.sold, carried: this.carried, mood: Math.round(this.mood), late: Math.round(this.delay), cold: !!this.cold, works: !!this.works?.plan?.edge || !!this.narrowed, narrow: !!this.narrowed, cones: this.coned, chants: this.chants, woke: this.woke, perfect: this.prec.filter(v => v > 90).length, km: Math.round(this.bus.dist) / 1000, special: this.sp ? this.line.id : null, bonus: [] };
    if (this.free || this.tut) { R.stars = 0; R.pay = this.tut ? 100 : 0; R.tips = 0; } else { /* Eine sehr schwache Note zieht die ganze Fahrt herunter */ R.total = R.punct * .3 + R.smooth * .25 + R.prec * .2 + R.rules * .25 - Math.max(0, 60 - Math.min(R.punct, R.smooth, R.prec, R.rules)) * .7; R.stars = clamp(Math.round((R.total - 37) / 12 * 2) / 2, 0, 5); R.pay = Math.round(this.line.base * (.3 + .7 * R.stars / 5)); R.tips = Math.round(this.carried * Math.max(0, this.mood - 45) / 55 * (.9 + .3 * (this.upg.sitz || 0))); } R.fares = Math.round(R.fares); if (!this.free && !this.tut) { if (R.cold) R.bonus.push(['Winterzuschlag', Math.round(R.pay * .25)]); if (R.works) R.bonus.push(['Baustellenzuschlag', Math.round(R.pay * .15)]); if (R.chants) R.bonus.push(['Applaus vom Fanblock', R.chants * 15]); if (R.woke) R.bonus.push(['Weckdienst', R.woke * 25]); } R.money = R.pay + R.tips + R.fares + R.bonus.reduce((a, b) => a + b[1], 0); this.ui.finished(R);
  }
}
