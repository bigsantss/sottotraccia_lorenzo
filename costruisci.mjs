// Prepara le pagine: ognuna diventa un file solo, scritto in modo che lo capiscano anche i browser
// di qualche anno fa. Vercel lo esegue da solo a ogni pubblicazione.

import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const TELEFONI = ['es2020', 'chrome87', 'safari15', 'firefox90'];
const COMPUTER = ['chrome100', 'edge100', 'safari16.4', 'firefox114'];
const PAGINE = {
  schermo: { esce: 'index', per: 'chrome63' }, // le TV
  telefono: { esce: 'gioca', per: TELEFONI },
  canzoni: { esce: 'canzoni', per: COMPUTER },
};
const comune = { bundle: true, minify: true, legalComments: 'none', logLevel: 'warning' };

await rm('public', { recursive: true, force: true });
await mkdir('public');
for (const [nome, { esce, per }] of Object.entries(PAGINE)) {
  await build({
    ...comune,
    stdin: { contents: `import '../comune/base.css';\nimport './${nome}.css';\nimport './${nome}.js';`, resolveDir: `pagine/${nome}` },
    outfile: `public/${nome}.js`,
    format: 'iife',
    target: per,
    external: ['/caratteri/*'],
  });
  const html = await readFile(`pagine/${nome}/index.html`, 'utf8');
  await writeFile(`public/${esce}.html`, html);
}
for (const c of ['caratteri', 'suoni']) await cp(`pagine/comune/${c}`, `public/${c}`, { recursive: true });
for (const f of ['icona.svg', 'nosleep.min.js']) await cp(`pagine/comune/${f}`, `public/${f}`);
await cp('pagine/schermo/tutorial.mp4', 'public/tutorial.mp4');

// Il laboratorio, che separa gli strumenti nel computer di chi carica le canzoni: il programma, le
// reti neurali e il motore che le fa girare.
const { version } = JSON.parse(await readFile('node_modules/onnxruntime-web/package.json', 'utf8'));
await build({ ...comune, entryPoints: ['pagine/canzoni/laboratorio/operaio.mjs'], outfile: 'public/laboratorio.js', format: 'esm', target: COMPUTER, define: { VERSIONE_ORT: JSON.stringify(version) } });
await cp('modello', 'public/modello', { recursive: true });
for (const f of ['mjs', 'wasm']) await cp(`node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.${f}`, `public/ort/${version}/ort-wasm-simd-threaded.${f}`);

await writeFile('public/robots.txt', 'User-agent: *\nDisallow: /\n');
