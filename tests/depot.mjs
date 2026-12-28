// Alle Busse im Betriebshof: node tests/depot.mjs B H [touch]
import { open } from './lib.mjs'; const [,, w='1280', h='720', touch=''] = process.argv;
const { br, p, errs, shot } = await open({ gfx:'mid', w:+w, h:+h, touch:!!touch, save:{ money:20000, stars:{1:5}, buses:['klein'], bus:'klein', tut:true } });
await p.evaluate(()=>linie7.depot()); const L={klein:'blumen',stadt:'regenbogen',gelenk:'retro',doppel:'nacht'};
console.log(await p.evaluate(()=>[...document.querySelectorAll('[data-a=liv]')].map(b=>b.dataset.v)+''));
for (const [i,k] of ['klein','stadt','gelenk','doppel'].entries()) { for (let n=0;n<2;n++) await p.click(`[data-a=bus][data-v=${k}]`); await p.locator('[data-a=liv]').nth(2+i).click(); await p.evaluate(i=>{linie7.depotT=[3,0,8,14][i]},i); await p.waitForTimeout(700); await shot(`d${w}_${k}`); }
await p.click('[data-a=upg][data-v]'); console.log(await p.evaluate(()=>{const d=JSON.parse(localStorage['linie7-v1']);return JSON.stringify({m:d.money,b:d.buses,p:d.paint,l:d.liv,u:d.upg,bus:d.bus})}));
await p.reload(); await p.waitForFunction(()=>window.linie7?.ready); console.log('nach Neuladen', await p.evaluate(()=>JSON.stringify([linie7.data.money,linie7.data.bus,linie7.data.buses.length])));
console.log(errs.slice(0,5).join('\n')); await br.close();
