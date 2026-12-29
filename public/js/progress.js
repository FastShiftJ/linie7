// Tägliche Aufgabe und Erfolge. Alles liegt im normalen Spielstand; fehlende Felder alter Spielstände gelten als 0.
import { LINES, BUSES, LIVERIES, SPECIALS } from './data.js';
import { rng } from './network.js';

const rated = R => !R.free && !R.tut;
export const dayKey = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const yesterday = k => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
const stars = v => String(v).replace('.', ',') + ' Sternen';
// n = Zielwerte, aus denen der Tag einen auswählt. add = Fortschritt durch eine Fahrt, one = einmal schaffen reicht
const TASKS = [
  { id: 'pax', n: [20, 25, 30], text: n => `Bring heute ${n} Fahrgäste ans Ziel.`, add: R => R.carried },
  { id: 'genau', n: [3, 4, 5], text: n => `Halte heute ${n}-mal perfekt an der gelben Linie.`, add: R => R.perfect },
  { id: 'tickets', n: [5, 6, 8], text: n => `Verkaufe heute ${n} Tickets.`, add: R => R.sold },
  { id: 'km', n: [3, 4, 5], text: n => `Fahr heute ${n} Kilometer.`, add: R => R.km },
  { id: 'sterne', n: [3.5, 4, 4.5], one: 1, text: n => `Schaffe eine Fahrt mit mindestens ${stars(n)}.`, add: (R, n) => rated(R) && R.stars >= n },
  { id: 'schnee', n: [2.5, 3, 3.5], one: 1, text: n => `Fahr eine Linie bei Schnee mit mindestens ${stars(n)}.`, add: (R, n) => rated(R) && R.cold && R.stars >= n, opt: { rain: 'schnee' } },
  { id: 'bau', n: [2.5, 3, 3.5], one: 1, text: n => `Fahr eine Linie mit Baustelle und mindestens ${stars(n)}.`, add: (R, n) => rated(R) && R.works && R.stars >= n, opt: { works: 'an' } },
  { id: 'sanft', n: [80, 85, 90], one: 1, text: n => `Fahr eine Linie so sanft, dass du bei „Sanftes Fahren“ ${n} Punkte bekommst.`, add: (R, n) => rated(R) && R.smooth >= n },
  { id: 'regeln', n: [90, 95, 100], one: 1, text: n => `Fahr eine Linie mit ${n} Punkten bei den Verkehrsregeln.`, add: (R, n) => rated(R) && R.rules >= n },
];
// Aufgabe des Tages: für alle am selben Datum gleich, nie zweimal hintereinander dieselbe
const seedOf = k => +k.replaceAll('-', '');
function choose(k) { const s = Math.floor(Date.UTC(...k.split('-').map((v, i) => i === 1 ? v - 1 : +v)) / 864e5), i = (s * 4) % TASKS.length, r = rng(seedOf(k))(); return [TASKS[(i + (s / TASKS.length | 0) * 2) % TASKS.length], r * 3 | 0]; }
export function daily(d, key = dayKey()) {
  if (!d.day || d.day.key !== key) d.day = { key, got: 0, done: false, streak: d.day?.streak || 0, last: d.day?.last || '' };
  const [t, lv] = choose(key), n = t.n[lv], need = t.one ? 1 : n, on = d.day.done ? d.day.last === key : d.day.last === yesterday(key), run = on ? d.day.streak : 0;
  return { id: t.id, text: t.text(n), n, need, got: Math.min(need, d.day.got), done: d.day.done, streak: run, reward: 120 + lv * 40 + Math.min(5, d.day.done ? run - 1 : run) * 20, opt: t.opt, t };
}
// Erfolge: v = aktueller Stand, n = Ziel
const S = (d, k) => d.stat?.[k] || 0, line = (d, id) => d.stars[id] || 0, sp = (d, id) => d.sp?.[id] || 0;
export const AWARDS = [
  { id: 'start', name: 'Erste Runde', text: 'Beende deine erste Fahrt.', n: 1, v: d => d.rides, eur: 50 },
  { id: 'stamm', name: 'Stammfahrer', text: 'Beende 25 Fahrten.', n: 25, v: d => d.rides, eur: 300 },
  { id: 'pax100', name: 'Volle Hütte', text: 'Befördere 100 Fahrgäste.', n: 100, v: d => d.pax, eur: 150 },
  { id: 'pax500', name: 'Halbe Stadt', text: 'Befördere 500 Fahrgäste.', n: 500, v: d => d.pax, eur: 500 },
  { id: 'km42', name: 'Marathon', text: 'Fahr insgesamt 42 Kilometer.', n: 42, v: d => d.km, eur: 250 },
  { id: 'cm', name: 'Zentimeterarbeit', text: 'Halte 10-mal perfekt.', n: 10, v: d => S(d, 'perfect'), eur: 150 },
  { id: 'cm50', name: 'Lineal verschluckt', text: 'Halte 50-mal perfekt.', n: 50, v: d => S(d, 'perfect'), eur: 400 },
  { id: 'butter', name: 'Butterweich', text: 'Fahr eine Linie mit 100 Punkten bei „Sanftes Fahren“.', n: 1, v: d => S(d, 'butter'), eur: 200 },
  { id: 'fuenf', name: 'Traumfahrt', text: 'Schaffe 5 Sterne auf einer Linie.', n: 5, v: d => Math.max(0, ...Object.values(d.stars)), eur: 200 },
  { id: 'legende', name: 'Legende von Kranichhafen', text: 'Schaffe auf allen 5 Linien mindestens 4,5 Sterne.', n: 5, v: d => LINES.filter(l => line(d, l.id) >= 4.5).length, eur: 1000 },
  { id: 'eis', name: 'Eisprofi', text: 'Beende 3 Winterfahrten mit mindestens 3 Sternen.', n: 3, v: d => S(d, 'snow'), eur: 300 },
  { id: 'slalom', name: 'Ohne Hütchen', text: 'Fahr durch 3 Engstellen, ohne einen Leitkegel zu berühren.', n: 3, v: d => S(d, 'clean'), eur: 250 },
  { id: 'kegel', name: 'Alle Neune', text: 'Wirf insgesamt 9 Leitkegel um. Aus Versehen natürlich.', n: 9, v: d => S(d, 'cones'), eur: 9 },
  { id: 'klasse', name: 'Klassenbester', text: 'Schaffe im Schulbus mindestens 4 Sterne.', n: 4, v: d => sp(d, 'schule'), eur: 250 },
  { id: 'derby', name: 'Zwölfter Mann', text: 'Schaffe im Fanbus mindestens 4 Sterne.', n: 4, v: d => sp(d, 'arena'), eur: 300 },
  { id: 'eule', name: 'Nachteule', text: 'Schaffe im Nachtbus mindestens 4 Sterne.', n: 4, v: d => sp(d, 'nacht'), eur: 350 },
  { id: 'flotte', name: 'Eigener Fuhrpark', text: 'Besitze alle 4 Busse.', n: Object.keys(BUSES).length, v: d => d.buses.length, eur: 400 },
  { id: 'lack', name: 'Farbkasten', text: 'Besitze alle Lackierungen.', n: Object.keys(LIVERIES).length, v: d => d.liv.length, eur: 300 },
  { id: 'tag3', name: 'Drei Tage am Stück', text: 'Löse an 3 Tagen hintereinander die Tagesaufgabe.', n: 3, v: d => S(d, 'streak'), eur: 300 },
];
export function award(d) { // vergibt neu erreichte Erfolge und liefert sie zurück
  d.ach ||= {}; const out = []; for (const a of AWARDS) if (!d.ach[a.id] && a.v(d) >= a.n - 1e-6) { d.ach[a.id] = dayKey(); d.money += a.eur; out.push(a); } return out;
}
export function record(d, R) { // Fahrt auswerten: Zähler, Tagesaufgabe, Erfolge
  const s = d.stat ||= {}, add = (k, n) => { s[k] = (s[k] || 0) + n; }; add('perfect', R.perfect); add('cones', R.cones);
  if (rated(R)) { if (R.smooth >= 100) add('butter', 1); if (R.cold && R.stars >= 3) add('snow', 1); if (R.narrow && !R.cones) add('clean', 1); if (R.special) { d.sp ||= {}; d.sp[R.special] = Math.max(d.sp[R.special] || 0, R.stars); } }
  const q = daily(d), day = d.day; let task = null; if (!day.done) { day.got += Number(q.t.add(R, q.n)) || 0; if (day.got >= q.need - 1e-6) { day.done = true; day.streak = q.streak + 1; day.last = day.key; s.streak = Math.max(s.streak || 0, day.streak); d.money += q.reward; task = q; } }
  return { task, awards: award(d) };
}
export const SPECIAL_IDS = SPECIALS.map(s => s.id);
