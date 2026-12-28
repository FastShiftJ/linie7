// Legt Three.js und die Schriften lokal in public/ ab (nur nach einem Update von Three.js nötig).
import { build } from 'esbuild';
import { copyFileSync, writeFileSync, readFileSync } from 'node:fs';
await build({
  stdin: { contents: "export * from 'three';", resolveDir: process.cwd() },
  bundle: true, format: 'esm', minify: true, legalComments: 'inline', target: 'es2021',
  outfile: 'public/vendor/three.module.min.js',
});
copyFileSync('node_modules/three/LICENSE', 'public/vendor/three.LICENSE.txt');
copyFileSync('node_modules/@fontsource/barlow/LICENSE', 'public/fonts/OFL.txt');
for (const w of [500, 600, 800]) copyFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`, `public/fonts/barlow-condensed-${w}.woff2`);
for (const w of [400, 600]) copyFileSync(`node_modules/@fontsource/barlow/files/barlow-latin-${w}-normal.woff2`, `public/fonts/barlow-${w}.woff2`);
const v = JSON.parse(readFileSync('node_modules/three/package.json')).version;
writeFileSync('public/vendor/VERSION.txt', `three ${v}\n`);
console.log('three', v, 'lokal abgelegt');
