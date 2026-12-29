// Apre le reti neurali della cartella "modello" con ONNX Runtime, nel browser.

import * as ort from 'onnxruntime-web/wasm';

// La rete più grande è divisa in parti, perché GitHub non accetta file sopra i 25 MB.
const PARTI = {
  htdemucs_6s: ['htdemucs_6s.onnx.0', 'htdemucs_6s.onnx.1', 'htdemucs_6s.onnx.2'],
  note: ['note.onnx'],
  orecchio: ['orecchio.onnx'],
};
// Il motore sta in una cartella con il numero della sua versione: vedi costruisci.mjs.
const MOTORE = `/ort/${VERSIONE_ORT}/`;
const aperte = new Map();
let motore = null;

export function prepara({ fili }) {
  ort.env.wasm.wasmPaths = MOTORE;
  ort.env.wasm.numThreads = fili;
  ort.env.logLevel = 'error';
}

export function rete(nome) {
  if (!aperte.has(nome)) aperte.set(nome, apri(nome));
  return aperte.get(nome);
}

async function apri(nome) {
  try {
    // Il motore se lo prende da solo, ma senza riprovare: così lo trova già nella memoria del browser.
    motore ??= Promise.all(['mjs', 'wasm'].map((f) => scarica(`${MOTORE}ort-wasm-simd-threaded.${f}`)));
    await motore;
    const pezzi = await Promise.all(PARTI[nome].map((f) => scarica(`/modello/${f}`)));
    const pesi = new Uint8Array(pezzi.reduce((t, p) => t + p.length, 0));
    let da = 0;
    for (const p of pezzi) {
      pesi.set(p, da);
      da += p.length;
    }
    const sessione = await ort.InferenceSession.create(pesi, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      enableMemPattern: false, // stessa velocità, ma un terzo di memoria in meno
      logSeverityLevel: 3,
    });
    return { ort, sessione };
  } catch (e) {
    aperte.delete(nome);
    motore = null;
    throw e;
  }
}

async function scarica(dove) {
  for (let prova = 1; ; prova++) {
    try {
      const r = await fetch(dove);
      if (!r.ok) throw new Error(`${dove}: ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    } catch (e) {
      if (prova === 4) throw Object.assign(new Error('internet si è interrotto'), { passa: true, causa: e });
      await new Promise((r) => setTimeout(r, 1500 * prova));
    }
  }
}
