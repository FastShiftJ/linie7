// Testfahrer: bedient das Spiel über dieselben Eingaben wie ein Mensch. Wird nur von den Tests geladen.
window.makeBot = g => {
  let wait = 0; const N = { x: 0, z: 0 };
  const tap = c => { g.key(c, true); g.key(c, false); };
  return () => {
    const b = g.bus, r = g.ride, o = { thr: 0, brk: 0, steer: 0, analog: true }; if (!r || r.over) return o; wait -= 1 / 60; const v = b.v, P = r.path.poly;
    if (r.sale && wait < 0) { wait = .8; const s = r.sale; if (s.stage === 0) document.getElementById('tk-' + s.k.id).click(); else document.getElementById('ch-' + s.opts.indexOf(s.change)).click(); }
    if (r.rainOn > .3 && !b.wiper) tap('KeyV'); if (!b.light && g.constructor && window.__night()) tap('KeyL');
    if ((r.sleeper?.asleep && r.at && r.at.t > 5) || (r.sing > 0 && r.sing < 5 && !r.sung)) { g.key('KeyH', true); g.key('KeyH', false); }
    const m = r.mark(), rel = r.next ? r.rel(r.next) : null;
    if (r.first && b.doorT === 0) { if (wait < 0) { tap('KeyT'); wait = 1; } return o; }
    if (b.doorT > 0) { if (r.at && r.at.saidDone && wait < 0 && ![...r.pax, ...r.at.board].some(p => p.st === 'enter' || p.st === 'out' || p.st === 'go')) { tap('KeyT'); wait = 1.2; if (r.left) tap('KeyQ'); } else if (!r.at && b.door > .9) { tap('KeyT'); } return o; }
    if (b.door > .01) return o; const left = r.left; if (left && b.bl !== -1 && b.dist - left.d < 15) tap('KeyQ');
    if (b.hand) { if (r.plan && !r.tut && !r.free && r.time < r.plan[Math.max(0, r.idx - 1)] - 2 && r.idx > 0 && r.time < r.plan[r.idx - 1]) return o; tap('Space'); }
    // Lenken: Zielpunkt vor dem Bus
    const s = r.s - b.d.fo - b.d.wb, Ld = b.d.wb + 2.6 + v * .55, q = P.at(Math.max(0, s) + Ld, {}), dx = q.x - b.x, dz = q.z - b.z, L = Math.hypot(dx, dz), al = Math.atan2(dx, dz) - b.h, a = Math.atan2(Math.sin(al), Math.cos(al)); o.steer = Math.max(-1, Math.min(1, -Math.atan(2 * b.d.wb * Math.sin(a) / L) / b.d.steer));
    // Geschwindigkeit
    let rq = 0, vt = Math.min((r.limit || 50) / 3.6 * .97, b.d.vmax / 3.6); const need = (d, ve = 0, dec = 1.15) => { if (v > ve) rq = Math.max(rq, (v * v - ve * ve) / (2 * Math.max(.3, d))); vt = Math.min(vt, Math.sqrt(ve * ve + 2 * dec * Math.max(0, d))); };
    for (let d = 0; d < 70; d += 4) { const p = P.at(r.s + d - 4, {}), n = P.at(r.s + d + 6, {}); let w = Math.atan2(n.tx, n.tz) - Math.atan2(p.tx, p.tz); w = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) / 10; if (w > .004) need(Math.max(0, d - 6), Math.sqrt(1.75 / w) , 1.15); }
    if (m !== null) need(m - r.s - .12, 0, 1.0); const sg = r.sigAhead; if (sg && sg.s !== 2 && !(sg.s === 3 && v * v / (r.cold ? 3 : 4) > sg.d)) need(sg.d - (r.cold ? 2.5 : 1.2), 0, r.cold ? .8 : 1.3); for (const l of (r.path.lanes)) { for (const x of [l, ...l.next]) if (Math.hypot(l.poly.x[0] - b.x, l.poly.z[0] - b.z) < 260) need(1e9); }
    { const N = r.cur?.l.narrow; if (N && r.cur.u < N.a) need(N.a - 14 - r.cur.u, 7.6, 1.1); }
    { const lim = r.path.lanes[r.path.signals.findIndex(q => q.s > r.s && q.s - r.s < 90) + 1]; const st = r.path.signals.find(q => q.s > r.s && q.s - r.s < 90); if (st) { need(st.s + 14 - r.s, lim.limit / 3.6, 1.1); } }
    for (const c of g.traffic.cars) { if (Math.hypot(c.x - b.fxp, c.z - b.fzp) > (r.cold ? 80 : 45)) continue; for (let d = 1; d < (r.cold ? 75 : 40); d += 1.5) { P.at(r.s + d, N); if (Math.hypot(N.x - c.x, N.z - c.z) < 2.3) { need(d - c.hl - 3, c.v * .8, r.cold ? .8 : 1.6); break; } } }
    for (const p of g.peds.crossing) { for (let d = 0; d < (r.cold ? 45 : 22); d += 1.5) { P.at(r.s + d, N); const e = Math.hypot(p.ox - p.x, p.oz - p.z) || 1, w = Math.min(3.5, d / Math.max(2, v)) * p.v * 1.25; if (Math.min(Math.hypot(N.x - p.x, N.z - p.z), Math.hypot(N.x - p.x - (p.ox - p.x) / e * Math.min(e, w), N.z - p.z - (p.oz - p.z) / e * Math.min(e, w))) < 2.6) { need(d - 3, 0, r.cold ? 1 : 1.8); break; } } }
    // Blinken
    const T = r.path.turns.find(t => t.end > r.s); if (T && T.s - r.s < 32 && T.s - r.s > -4 && !(left && b.dist - left.d < 15)) { const w = T.dir === 'l' ? -1 : 1; if (b.bl !== w) tap(w < 0 ? 'KeyQ' : 'KeyE'); } else if (m !== null && m - r.s < 45 && m - r.s > 2 && b.bl !== 1 && !left) tap('KeyE');
    const e = vt - v; if (e > 0) o.thr = Math.min(.9, e * .55 + .08); else if (e < -.15) o.brk = Math.min(1, Math.max(-e * .12, Math.min(rq, 5) / b.brk * (r.cold ? 1.5 : 1.02))); if (m !== null && m - r.s < .5 && v < .8) { o.thr = 0; o.brk = .5; } if (vt < .05) { o.brk = Math.max(o.brk, .3); }
    if (m !== null && Math.abs(rel.ds) < 1.6 && Math.abs(v) < .05 && wait < 0 && rel.gap < 2.7 && rel.gap > -1.5 && m - r.s < 4) { tap('KeyT'); wait = 1; } else if (m !== null && v < .05 && rel.ds < -1.2 && rel.ds > -8 && vt < .6) { o.thr = .3; o.brk = 0; }
    return o;
  };
};
