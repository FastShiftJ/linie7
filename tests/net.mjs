import * as N from '../public/js/network.js'; import {LINES} from '../public/js/data.js';
for (const l of LINES){const st=l.stops.map(s=>N.stops[s]);const p=N.buildPath(st[0].lane,st);console.log(l.no,l.name,Math.round(p.len),'m',p.lanes.map(x=>x.from.id+'>'+x.to.id).join(' '),p.marks.map(m=>Math.round(m.s)).join(','),'turns',p.turns.map(t=>t.dir).join(''));if(p.marks.length!==st.length)throw 'marks';}
let mn=1e9;for(const e of N.edges){mn=Math.min(mn,e.len);}console.log('min edge',mn,N.connectors.length);
for(const id in N.nodes){const n=N.nodes[id];for(let i=0;i<n.arms.length;i++){let d=(n.arms[(i+1)%n.arms.length].ang-n.arms[i].ang)*57.3;if(d<=0)d+=360;if(d<55)console.log('eng',id,d|0,n.arms[i].e.a+n.arms[i].e.b)}}
for(const s of Object.values(N.stops)){const b=s.front-42-N.TRIM,a=s.e.len-N.TRIM-s.front-25;if(b<0||a<4)console.log('Bucht knapp',s.name,b|0,a|0)}
