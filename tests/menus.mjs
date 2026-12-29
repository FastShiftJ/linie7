// Bildschirmfotos aller Menüs: node tests/menus.mjs BREITE HÖHE [touch]
import { open } from './lib.mjs';
const [,, w='1280', h='720', touch=''] = process.argv, px=`m${w}_`;
const { br, p, errs, shot } = await open({ gfx:'mid', w:+w, h:+h, touch:!!touch, save:{ money:2400, stars:{1:5,2:4}, buses:['klein','stadt'], bus:'stadt', tut:true, rides:7, pax:64, km:9.4, best:{1:90} } });
const click = async t => { const b = p.locator('#menu button, #menu a').filter({ hasText: t }).first(); await b.click({ timeout: 5000 }); await p.waitForTimeout(500); };
console.log(await p.evaluate(()=>[...document.querySelectorAll('#menu button')].map(b=>b.textContent.trim()).join(' | ')));
await shot(px+'home');
for (const [t,n] of [['Linie','lines'],['Betriebshof','depot'],['Einstellungen','set'],['Erfolge','erfolge']]) { try { await click(t); await shot(px+n); console.log(n, await p.evaluate(()=>{const o=[...document.querySelectorAll('#menu *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)});return [...document.querySelectorAll('#menu button')].map(b=>b.textContent.trim().slice(0,30)).join(' | ')+' || Überstand: '+o.slice(0,4).map(e=>e.tagName+'.'+e.className)})); } catch(e){ console.log(n, e.message.slice(0,200)); } await p.evaluate(()=>linie7.ui.home()); await p.waitForTimeout(200); }
console.log(errs.slice(0,5).join('\n')); await br.close();
