// Scrive gli mp3 con LAME, nel browser.
//
// Il gioco conta sul primo blocco del file, l'etichetta "Info": dice quanti campioni di troppo ci
// sono davanti e dietro, così ogni browser li toglie e le tracce cominciano insieme al millesimo.
// LAME qui non la scrive, quindi la si mette a mano.

import { createMp3Encoder } from 'wasm-media-encoders';
import { FREQUENZA } from './separazione.mjs';

const PASSO = 1 << 16; // campioni dati a LAME per volta
const BLOCCO = 1152; // campioni in ogni blocco di mp3
const DAVANTI = 576; // campioni che LAME aggiunge in testa
const KBIT = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

let lame;

export async function inMp3([sinistra, destra], kbit) {
  lame ??= await createMp3Encoder();
  lame.configure({ sampleRate: FREQUENZA, channels: 2, bitrate: kbit });
  const pezzi = [];
  for (let i = 0; i < sinistra.length; i += PASSO) {
    pezzi.push(lame.encode([sinistra.subarray(i, i + PASSO), destra.subarray(i, i + PASSO)]).slice());
  }
  pezzi.push(lame.finalize().slice());
  const suono = unisci(pezzi);
  return unisci([etichetta(suono, sinistra.length, kbit), suono]);
}

export function unisci(pezzi) {
  const tutto = new Uint8Array(pezzi.reduce((t, p) => t + p.length, 0));
  let da = 0;
  for (const p of pezzi) {
    tutto.set(p, da);
    da += p.length;
  }
  return tutto;
}

function etichetta(suono, campioni, kbit) {
  const base = Math.floor((144_000 * kbit) / FREQUENZA);
  const inizi = []; // a che byte comincia ogni blocco
  for (let i = 0; i < suono.length; i += base + ((suono[i + 2] >> 1) & 1)) {
    if (suono[i] !== 0xff || suono[i + 2] >> 4 !== KBIT.indexOf(kbit)) throw new Error('la conversione in mp3 non è riuscita');
    inizi.push(i);
  }
  const b = new Uint8Array(base);
  const v = new DataView(b.buffer);
  const totale = base + suono.length;
  b.set([0xff, 0xfb, KBIT.indexOf(kbit) << 4, 0]);
  scrivi(b, 36, 'Info');
  v.setUint32(40, 15); // ci sono: quanti blocchi, quanti byte, l'indice e la qualità
  v.setUint32(44, inizi.length);
  v.setUint32(48, totale);
  for (let i = 0; i < 100; i++) b[52 + i] = Math.min(255, Math.floor((256 * (base + inizi[Math.floor((i * inizi.length) / 100)])) / totale));
  b[52] = 0;
  scrivi(b, 156, 'LAME3.100');
  b[165] = 1; // bitrate costante
  b[176] = kbit;
  const dietro = Math.max(0, inizi.length * BLOCCO - DAVANTI - campioni);
  b.set([DAVANTI >> 4, ((DAVANTI & 15) << 4) | (dietro >> 8), dietro & 255], 177);
  v.setUint32(184, totale);
  v.setUint16(188, crc(suono));
  v.setUint16(190, crc(b.subarray(0, 190)));
  return b;
}

const scrivi = (b, da, testo) => b.set(Array.from(testo, (c) => c.charCodeAt(0)), da);

function crc(byte) {
  let c = 0;
  for (const x of byte) {
    c ^= x;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >> 1) ^ 0xa001 : c >> 1;
  }
  return c;
}
