// Da una canzone intera a tutto quello che serve al gioco: i 30 secondi più importanti, le cinque
// tracce, la canzone da far sentire quando viene svelata.

import { picco, volume } from './livelli.mjs';
import { KBIT_INTERA, KBIT_TRACCE } from './misure.mjs';
import { inMp3 } from './mp3.mjs';
import { trovaPezzi } from './ritornello.mjs';
import { campioniDaSeparare, FREQUENZA, separa } from './separazione.mjs';
import { assaggia, scegliTracce } from './tracce.mjs';

const DURATA_PEZZO = 30;
const ASSAGGIO = 7.8; // secondi: un blocco solo della rete
const ABBASTANZA = 0.35; // per quanta parte del pezzo si deve cantare, o sentire la batteria

// conIntera: la canzone è nuova, e nel gioco va messa anche tutta intera.
// inizio: il punto scelto a mano. Se manca lo si cerca: il primo va bene se si canta e c'è la
// batteria. Altrimenti si dà un assaggio agli altri: può darsi che lì ci siano. Se non ci sono
// nemmeno lì, la canzone è fatta così e il primo punto va benissimo.
export async function prepara({ canali, inizio = null, conIntera = true }, avanzamento) {
  const [sinistra, destra] = canali;
  const durata = sinistra.length / FREQUENZA;
  const lunghezza = Math.min(DURATA_PEZZO, durata);
  if (inizio == null) avanzamento('ascolto', 0);
  const inizi = inizio == null ? trovaPezzi(sinistra, destra, FREQUENZA, lunghezza).map((p) => p.inizio) : [Math.max(0, Math.min(inizio, durata - lunghezza))];

  // Fuori dalla canzone c'è silenzio.
  const leggi = (da, quanti) => canali.map((c) => {
    const pezzo = new Float32Array(quanti);
    const primo = Math.max(0, da);
    pezzo.set(c.subarray(primo, Math.max(primo, Math.min(c.length, da + quanti))), primo - da);
    return pezzo;
  });
  // Le sei parti di un pezzo della canzone. La rete lavora a blocchi: quello che avanza si taglia.
  const separaPezzo = async (da, quanto, avanza) => {
    const n = Math.round(quanto * FREQUENZA);
    const totale = campioniDaSeparare(n);
    const margine = Math.floor((totale - n) / 2);
    const separate = await separa(...leggi(Math.round(da * FREQUENZA) - margine, totale), avanza);
    return Object.fromEntries(Object.entries(separate).map(([k, a]) => [k, a.map((c) => c.slice(margine, margine + n))]));
  };
  const prova = async (da, giro) => {
    const separate = await separaPezzo(da, lunghezza, (q) => avanzamento('separo', q, giro));
    avanzamento('scelgo', 0, giro);
    const scelta = await scegliTracce(separate, FREQUENZA);
    return { ...scelta, inizio: da, voto: Math.min(scelta.voceAttiva, 0.4) * 2 + Math.min(scelta.batteriaAttiva, 0.4) };
  };

  let migliore = await prova(inizi[0], 0);
  for (const [i, da] of inizi.slice(1).entries()) {
    const canta = migliore.voceAttiva >= ABBASTANZA;
    const batte = migliore.batteriaAttiva >= ABBASTANZA;
    if (canta && batte) break;
    avanzamento('assaggio', i / inizi.length);
    const corto = Math.min(ASSAGGIO, lunghezza);
    const li = await assaggia(await separaPezzo(da + (lunghezza - corto) / 2, corto), FREQUENZA);
    const vale = (li.voceAttiva >= ABBASTANZA && !canta) || (li.batteriaAttiva >= ABBASTANZA && !batte && (!canta || li.voceAttiva >= ABBASTANZA));
    if (!vale) continue;
    const altra = await prova(da, i + 1);
    if (altra.voto > migliore.voto + 0.05) migliore = altra;
  }

  // Un solo fattore per tutte le tracce, così nessuna satura e i rapporti non cambiano.
  avanzamento('salvo', 0);
  const cima = Math.max(...migliore.tracce.map((t) => picco(t.audio)));
  const riduci = cima > 0.98 ? 0.98 / cima : 1;
  const tracce = [];
  for (const [i, { audio }] of migliore.tracce.entries()) {
    ammorbidisci(audio, riduci);
    tracce.push(await inMp3(audio, KBIT_TRACCE));
    avanzamento('salvo', (i + 1) / 8);
  }
  const daQui = Math.round(migliore.inizio * FREQUENZA);
  const volumeCanzone = volume(leggi(daQui, Math.min(sinistra.length - daQui, 120 * FREQUENZA)), FREQUENZA);
  const intera = conIntera ? await inMp3(canali, KBIT_INTERA) : null;
  return {
    scheda: {
      durata: arrotonda(durata, 100),
      lunghezza: arrotonda(lunghezza, 100),
      inizio: migliore.inizio,
      tracce: migliore.tracce.map(({ tipo, nome, dettaglio }) => ({ tipo, nome, dettaglio })),
      livelli: migliore.livelli.map((x) => arrotonda(x / riduci, 1000)),
      livelloIntera: arrotonda(Math.min(4, 10 ** ((-15 - volumeCanzone) / 20)), 1000),
      voce: migliore.siCanta,
    },
    onda: disegnaOnda(sinistra, destra, 900),
    tracce,
    intera,
  };
}

const arrotonda = (x, quanto) => Math.round(x * quanto) / quanto;

function ammorbidisci(audio, fattore) {
  const entra = Math.round(0.01 * FREQUENZA);
  const esce = Math.round(0.35 * FREQUENZA);
  for (const c of audio) {
    const n = c.length;
    for (let i = 0; i < n; i++) c[i] *= fattore * Math.min(1, i / entra, (n - 1 - i) / esce);
  }
}

function disegnaOnda(s, d, punti) {
  const passo = s.length / punti;
  const v = new Float32Array(punti);
  for (let p = 0; p < punti; p++) {
    let e = 0;
    const da = Math.floor(p * passo);
    const a = Math.floor((p + 1) * passo);
    for (let i = da; i < a; i++) e += s[i] * s[i] + d[i] * d[i];
    v[p] = Math.sqrt(e / (2 * (a - da)));
  }
  const cima = Math.max(...v, 1e-6);
  return Array.from(v, (x) => Math.round((x / cima) * 100));
}
