import { open } from './lib.mjs'; import fs from 'node:fs';
const [,, line = '1', bus = 'stadt', secs = '40', gfx = 'high', w = '1280', h = '720', touch = ''] = process.argv;
const { br, p, errs, shot } = await open({ gfx, w: +w, h: +h, touch: !!touch, save: { money: 9999, stars: { 1: 5, 2: 5, 4: 5 }, buses: ['klein', 'stadt', 'gelenk', 'doppel'], bus, tut: true } });
await p.addScriptTag({ content: fs.readFileSync(new URL('./bot.js', import.meta.url), 'utf8') });
await p.evaluate(async ([l]) => { const m = await import('./js/textures.js'); window.__night = () => m.env.uNight.value > .4; const g = linie7; g.start('line', +l, { time: 'plan', rain: 'plan' }); g.manual = true; window.bot = makeBot(g); window.run = s => { for (let i = 0; i < s * 60; i++) { g.step(1 / 60, bot()); if (i % 2) g.crowd(1 / 30); } g.now += s; g.bus.door = g.bus.doorT; for (let k = 0; k < 14; k++) { g.crowd(1/60); g.render(1/20, g.now += .05); g.ui.update(1/20); } }; }, [line]);
for (const [i, s] of secs.split(',').entries()) for (const c of [0, 1, 2]) { await p.evaluate(([s, c]) => { linie7.setCam(c); run(c ? 0.02 : s); }, [+s, c]); await shot(`${process.env.PX || 's'}${i}c${c}`); }
console.log(await p.evaluate(() => { const g = linie7, r = g.ride, b = g.bus; const q = g.r.info.render; return JSON.stringify({ t: r.time, s: r.s, idx: r.idx, v: b.v, mood: r.mood, count: r.count, prec: r.prec, punct: r.punct, plan: r.plan, calls: q.calls, tris: q.triangles, pax: r.pax.length }); }));
console.log(errs.slice(0, 6).join('\n')); await br.close();
