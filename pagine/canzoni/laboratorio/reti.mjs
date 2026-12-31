// Scarica gli attrezzi, cioè il motore ONNX Runtime e le reti neurali della cartella "modello", e
// apre le reti nel browser.

import * as ort from 'onnxruntime-web/wasm';

// La rete più grande è divisa in parti, perché GitHub non accetta file sopra i 25 MB.
const PARTI = {
  htdemucs_6s: ['modello/htdemucs_6s.onnx.0', 'modello/htdemucs_6s.onnx.1', 'modello/htdemucs_6s.onnx.2'],
  note: ['modello/note.onnx'],
  orecchio: ['modello/orecchio.onnx'],
};
// Il motore sta in una cartella con il numero della sua versione: vedi costruisci.mjs.
const CASA = `ort/${VERSIONE_ORT}/`;
const AVVIO = `${CASA}ort-wasm-simd-threaded.mjs`;
const MOTORE = `${CASA}ort-wasm-simd-threaded.wasm`;
// Quanti byte è ogni file, per dire a che punto è lo scaricamento.
const BYTE = {
  [AVVIO]: 24_738,
  [MOTORE]: 14_848_852,
  'modello/htdemucs_6s.onnx.0': 20_000_000,
  'modello/htdemucs_6s.onnx.1': 20_000_000,
  'modello/htdemucs_6s.onnx.2': 15_845_005,
  'modello/orecchio.onnx': 3_958_115,
  'modello/note.onnx': 230_444,
};
// Il motore viaggia compresso: sulla barra conta per quello che pesa davvero.
const compresso = (nome) => nome.startsWith(CASA);
const peso = (nome) => BYTE[nome] * (compresso(nome) ? 0.27 : 1);
const TUTTO = Object.keys(BYTE).reduce((t, nome) => t + peso(nome), 0);

const attrezzi = new Map(); // nome: Blob
const aperte = new Map();
let avanzamento = () => {};
let consegna = () => {};
let scarico = null;
let acceso = false;

// pronti: quelli già scaricati prima. arrivato(nome, blob): uno in più, da tenere da parte.
export function prepara({ fili, pronti, avanza, arrivato }) {
  for (const [nome, blob] of pronti) attrezzi.set(nome, blob);
  avanzamento = avanza;
  consegna = arrivato;
  ort.env.wasm.wasmPaths = `/${CASA}`;
  ort.env.wasm.numThreads = fili;
  ort.env.wasm.initTimeout = 60_000; // se per allora il motore non è acceso, non si accenderà più
  ort.env.logLevel = 'error';
}

export function rete(nome) {
  if (!aperte.has(nome)) aperte.set(nome, apri(nome));
  return aperte.get(nome);
}

async function apri(nome) {
  try {
    await (scarico ??= scaricaTutto());
    if (!acceso) avanzamento('accendo');
    ort.env.wasm.wasmBinary ??= await attrezzi.get(MOTORE).arrayBuffer();
    const pesi = new Uint8Array(await new Blob(PARTI[nome].map((f) => attrezzi.get(f))).arrayBuffer());
    const sessione = await accendi(pesi);
    acceso = true;
    return { ort, sessione };
  } catch (e) {
    aperte.delete(nome);
    scarico = null;
    throw e;
  }
}

async function accendi(pesi) {
  try {
    return await ort.InferenceSession.create(pesi, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      enableMemPattern: false, // stessa velocità, ma un terzo di memoria in meno
      logSeverityLevel: 3,
    });
  } catch (causa) {
    // L'avvio del motore lo carica il browser per conto suo: di solito ce l'ha già, ma può non trovarlo.
    if (/import/i.test(String(causa))) throw Object.assign(new Error('internet si è interrotto'), { passa: true, causa });
    throw Object.assign(new Error('il programma che separa gli strumenti non parte. Chiudi gli altri programmi e riprova'), { motore: true, causa });
  }
}

// --- Scaricare -----------------------------------------------------------------------------

// Un file dopo l'altro: ci vuole lo stesso tempo, e se internet cade quelli finiti restano buoni.
async function scaricaTutto() {
  let fatti = 0;
  for (const nome of Object.keys(BYTE)) {
    if (!attrezzi.has(nome)) {
      const di = (byte, guaio) => avanzamento('attrezzi', (fatti + Math.min(1, byte / BYTE[nome]) * peso(nome)) / TUTTO, 0, guaio);
      di(0);
      const blob = await scarica(nome, di);
      attrezzi.set(nome, blob);
      consegna(nome, blob);
    }
    fatti += peso(nome);
  }
}

async function scarica(nome, avanti) {
  const giusti = BYTE[nome];
  let pezzi = [];
  let byte = 0;
  const daCapo = () => {
    pezzi = [];
    byte = 0;
  };
  let guaio = ''; // che cosa non va, finché non ricomincia ad arrivare qualcosa
  let ultimo = Date.now(); // quando è arrivato l'ultimo pezzo
  let fresco = false; // vero: lo si vuole da Vercel, senza passare dalla memoria del browser
  let appesi = 0; // quante volte non è arrivato più niente
  // Anche se non arriva niente si dice di essere vivi, e che cosa si sta aspettando.
  const battito = setInterval(() => {
    if (!guaio && Date.now() - ultimo > 15_000) guaio = 'Da internet non arriva più niente: aspetto che riparta.';
    avanti(byte, guaio);
  }, 5000);
  // Il browser può ricordarsi com'era il sito quando il file mancava: prima di dirlo si richiede.
  const sbagliato = (cosa) => {
    if (fresco) throw manca(nome, cosa);
    fresco = true;
    daCapo();
    throw Object.assign(new Error(cosa), { subito: true });
  };
  try {
    for (let prova = 1; ; prova++) {
      const prima = byte;
      const stop = new AbortController();
      let conto;
      // Certi antivirus trattengono il file finché non l'hanno letto tutto: ci vuole pazienza.
      const respira = () => {
        clearTimeout(conto);
        conto = setTimeout(() => {
          appesi++;
          stop.abort();
        }, 90_000 * 2 ** Math.min(3, appesi));
      };
      try {
        respira();
        // Se una parte è già arrivata si chiede solo il resto.
        const r = await fetch(`/${nome}`, {
          cache: prova > 3 ? 'no-store' : fresco ? 'reload' : 'default',
          signal: stop.signal,
          headers: byte ? { Range: `bytes=${byte}-` } : {},
        });
        if (r.status === 404) sbagliato('nel gioco manca un file');
        if (!r.ok) throw Object.assign(new Error(`Vercel non dà i file del gioco (errore ${r.status})`), { vercel: true });
        if (r.status !== 206) daCapo();
        const lungo = r.headers.get('content-encoding') ? 0 : Number(r.headers.get('content-range')?.split('/')[1] ?? r.headers.get('content-length'));
        if (lungo && lungo !== giusti) sbagliato('nel gioco c\'è un file rovinato');
        let detto = 0;
        for (const lettore = r.body.getReader(); ; ) {
          const { done, value } = await lettore.read();
          if (done) break;
          respira();
          pezzi.push(value);
          byte += value.length;
          ultimo = Date.now();
          guaio = '';
          if (ultimo - detto > 200) {
            detto = ultimo;
            avanti(byte);
          }
        }
        if (byte > giusti) sbagliato('nel gioco c\'è un file rovinato');
        if (byte < giusti) throw new Error(`${nome}: ${byte} byte invece di ${giusti}`);
        return new Blob(pezzi);
      } catch (e) {
        stop.abort();
        if (e.manca) throw e;
        if (e.subito) continue;
        if (byte > prima && !compresso(nome)) prova = 1; // un po' alla volta arriva: si insiste
        if (prova === 12) throw Object.assign(new Error(e.vercel ? e.message : 'internet si interrompe mentre scarico il programma che separa gli strumenti. Prova con un altro collegamento, va bene anche l\'hotspot del telefono'), { passa: true, causa: e });
        if (compresso(nome)) daCapo(); // quello che viaggia compresso non si riprende a metà
        guaio = e.vercel ? `${e.message}. Ci riprovo da solo.` : 'Internet si è interrotto: ci riprovo da solo, ripartendo da qui.';
        avanti(byte, guaio);
        await new Promise((r) => setTimeout(r, Math.min(10_000, 1500 * prova)));
      } finally {
        clearTimeout(conto);
      }
    }
  } finally {
    clearInterval(battito);
  }
}

const manca = (nome, cosa) => Object.assign(new Error(`${cosa}, «${nome}». Caricalo di nuovo su GitHub, aspetta che Vercel ripubblichi e poi ricarica questa pagina`), { manca: true });
