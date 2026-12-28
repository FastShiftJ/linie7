import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; const require = createRequire(import.meta.url), OUT = process.env.OUT || 'tests/out'; mkdirSync(OUT, { recursive: true }); const { chromium } = require('playwright');
export const URL_ = process.env.URL_ || 'http://localhost:8787/';
export async function open({ w = 1280, h = 720, touch = false, save = null, gfx = 'low', dpr = 1, args = [] } = {}) {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...args] });
  const cx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr, bypassCSP: !process.env.CSP }); const p = await cx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader|GL Driver/i.test(m.text()))) errs.push(m.type() + ': ' + m.text().slice(0, 900)); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').slice(0, 500)));
  await p.addInitScript(([s, g]) => { if (!localStorage.getItem('linie7-v1')) localStorage.setItem('linie7-v1', JSON.stringify({ ...(s || {}), set: { gfx: g, sound: .5, voice: false, ...(s?.set || {}) } })); }, [save, gfx]);
  await p.goto(URL_); const t0 = Date.now(); await p.waitForFunction(() => window.linie7?.ready || document.getElementById('loadtxt')?.textContent.includes('schief'), null, { timeout: 180000 }); console.log('Laden', Date.now() - t0, 'ms');
  return { br, p, errs, shot: (n) => p.screenshot({ path: `${OUT}/${n}.png` }) };
}
