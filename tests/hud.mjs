// Touch-Ansicht: Losfahren, Ticketfenster, Hinweis, Pause, Ergebnis. node tests/hud.mjs B H
import fs from 'node:fs'; import { open } from './lib.mjs'; const [,, w='390', h='844', touch='1', gfx='low'] = process.argv;
const { br, p, errs, shot } = await open({ gfx, w:+w, h:+h, touch:touch==='1', save:{ money:20, stars:{}, buses:['klein'], bus:'klein', tut:false } });
await p.addScriptTag({ content: fs.readFileSync(new URL('./bot.js', import.meta.url), 'utf8') });
await p.evaluate(()=>{ const g=linie7; g.manual=true; g.start('tut',1,{time:'plan',rain:'klar'}); window.__night=()=>false; window.draw=()=>{g.bus.door=g.bus.doorT;for(let k=0;k<12;k++){g.crowd(1/60);g.render(1/20,g.now+=.05);g.ui.update(1/20);}}; draw(); });
await shot(`h${w}_tut`);
await p.evaluate(()=>{ const g=linie7; g.start('line',1,{time:'plan',rain:'plan'}); g.manual=true; window.bot=makeBot(g); let n=0; while(document.getElementById('sale').hidden&&n++<6000){ if(n%900===0){g.start('line',1,{time:'plan',rain:'plan'});g.manual=true;n=901-900;} g.step(1/60, {thr:0,brk:0,steer:0,analog:true}); if(n%900===30) g.key('KeyT',true); if(n%2) g.crowd(1/30);} window.n=n; draw(); });
console.log('Ticketfenster nach', await p.evaluate(()=>n/60)); await shot(`h${w}_sale`);
await p.evaluate(()=>{ const s=linie7.ride.sale||linie7.ride.at?.sale; document.querySelector('#sale .opts button')?.click(); draw(); }); await shot(`h${w}_sale2`);
await p.evaluate(()=>{ linie7.start('line',1,{time:'plan',rain:'plan'}); linie7.manual=true; const b=makeBot(linie7); let n=0; while(document.getElementById('assist').hidden&&n++<9000){ linie7.step(1/60,b()); if(n%2) linie7.crowd(1/30); if(n%6===0) linie7.ui.update(1/10);} linie7.ride.say('brake'); draw(); }); await shot(`h${w}_assist`);
await p.evaluate(()=>{linie7.pause(true);draw()}); await p.waitForTimeout(300); await shot(`h${w}_pause`);
console.log(errs.slice(0,5).join('\n')); await br.close();
