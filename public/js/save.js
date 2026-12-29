// Spielstand: wird nach jeder Änderung automatisch im Browser gespeichert.
const KEY = 'linie7-v1';
const fresh = () => ({ money: 0, stars: {}, best: {}, buses: ['klein'], liv: ['linie'], bus: 'klein', paint: {}, upg: {}, sp: {}, ach: {}, stat: {}, day: null, tut: false, rides: 0, pax: 0, km: 0, set: { gfx: 'auto', sound: .7, voice: true, touch: 'auto', auto: false, arrows: true, wheel: 1, traffic: 1 } });
export function load() { let d = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { for (const k in s) if (s[k] == null) delete s[k]; d = { ...d, ...s, set: { ...d.set, ...s.set } }; } } catch { } return d; }
export function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
export const reset = d => { const s = d.set; for (const k in d) delete d[k]; Object.assign(d, fresh(), { set: s }); store(d); };
export const totalStars = d => Object.values(d.stars).reduce((a, b) => a + b, 0);
