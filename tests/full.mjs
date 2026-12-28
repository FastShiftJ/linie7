// Kompletter Ablauf mit frischem Spielstand: Menü, Linie 1, echte Tasten- oder Zeiger-Ereignisse, Bewertung, Speichern.
// node tests/full.mjs pc|touch BREITE HÖHE NAME
import fs from 'node:fs'; import { open } from './lib.mjs'; const [,, kind='pc', w='1280', h='720', name='full'] = process.argv, touch = kind === 'touch';
const { br, p, errs, shot } = await open({ gfx:'mid', w:+w, h:+h, touch }); const hit = async t => { const b = p.locator('#menu button').filter({ hasText: t }).first(); await (touch ? b.tap() : b.click()); await p.waitForTimeout(150); };
await p.evaluate(()=>{linie7.manual=true}); await hit('Linie'); await hit('Fahrt beginnen'); await p.addScriptTag({ content: fs.readFileSync(new URL('./bot.js', import.meta.url), 'utf8') });
if (await p.locator('#rotx').isVisible().catch(()=>false)) await p.locator('#rotx').tap();
const R = await p.evaluate(async touch => {
  window.__night=()=>false; const g=linie7, $=i=>document.getElementById(i), log=[]; g.manual=true; const T=g.ui.toast.bind(g.ui); g.ui.toast=(t,k)=>{log.push(t);T(t,k)};
  const kd={}, ke=(c,d)=>{ if(!!kd[c]===d) return; kd[c]=d; window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,bubbles:true})); };
  const pe=(e,t,x,y,id)=>e.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true}));
  const bid={KeyT:'t-door',KeyQ:'t-left',KeyE:'t-right',Space:'t-hand',KeyL:'t-light',KeyV:'t-wipe'};
  const G=Object.create(g); G.key=(c,d)=>{ if(touch){ const e=$(bid[c]), r=e.getBoundingClientRect(); if(!r.width) log.push('KNOPF FEHLT '+c); pe(e,d?'pointerdown':'pointerup',r.x+9,r.y+9,31);} else { kd[c]=!d; ke(c,d);} };
  const bot=makeBot(G); const dn={}; let acc=0; const ped=(id,v,n)=>{ const e=$(id), r=e.getBoundingClientRect(), y=r.bottom+6-v*r.height*.86; if(v>.13){ pe(e,dn[id]?'pointermove':'pointerdown',r.x+20,y,n); dn[id]=1;} else if(dn[id]){ pe(e,'pointerup',r.x+20,y,n); dn[id]=0; } };
  let wd=0; const wheel=st=>{ const e=$('twheel'), r=e.getBoundingClientRect(), a=st*2.6/(g.data.set.wheel||1), x=r.x+r.width/2+Math.cos(a)*50, y=r.y+r.height/2+Math.sin(a)*50; if(!wd){ if(Math.abs(st)<.01) return; wd=1; pe(e,'pointerdown',r.x+r.width/2+50,r.y+r.height/2,41);} pe(e,'pointermove',x,y,41); };
  const ride=g.ride; let i=0, maxB=0, snaps=0; while(g.state==='drive' && ride.time<900){ for(let k=0;k<400&&g.state==='drive';k++,i++){ const o=bot(), b=g.bus;
      if(touch){ ped('p-gas',o.brk?0:o.thr,11); ped('p-brk',o.brk,12); wheel(o.steer); }
      else { const t=o.steer*b.d.steer, d=t-b.steer; ke('KeyD',d>.012); ke('KeyA',d<-.012); acc=Math.min(1.5,acc+o.thr); const W=o.thr>0&&acc>=1; if(W) acc-=1; ke('KeyW',W); ke('KeyS',o.brk>.04&&(g.input.kb<=o.brk||o.brk>.6)); }
      g.step(1/60); if(i%2) g.crowd(1/30); if(i%30===0) g.sky.update(g.sky2,g.weather,g.camPos,g.bus,.5); } g.ui.update(.1); g.render(.05,g.now+=.05); await new Promise(r=>setTimeout(r)); }
  g.manual=false; return { state:g.state, zeit:ride.time|0, res:g.res&&{...g.res[0],line:undefined}, log, geld:g.data.money };
}, touch);
await p.waitForTimeout(1200); await shot(name); console.log(kind, w+'x'+h, JSON.stringify(R));
console.log('Knöpfe:', await p.evaluate(()=>[...document.querySelectorAll('#menu button')].map(b=>{const r=b.getBoundingClientRect();return b.textContent.trim()+(r.bottom>innerHeight?' (scrollen)':'')}).join(' | ')));
await p.reload(); await p.waitForFunction(()=>window.linie7?.ready); console.log('Gespeichert:', await p.evaluate(()=>JSON.stringify([linie7.data.money, linie7.data.stars, linie7.data.rides])));
console.log(errs.slice(0,5).join('\n')); await br.close();
