import { open } from './lib.mjs';
const { br, p, errs, shot } = await open({ gfx: process.argv[2] || 'high' });
await p.waitForTimeout(3000); await shot('home');
console.log(await p.evaluate(() => { const g = linie7; const r = g.r.info.render; return JSON.stringify({ st: g.state, calls: r.calls, tris: r.triangles, chunks: g.world.big.length, cars: g.traffic.cars.length, ft: g.ft }); }));
console.log(errs.slice(0, 6).join('\n')); await br.close();
