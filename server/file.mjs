// Pezzi di file da mandare alle pagine. Vercel accetta risposte fino a 4,5 MB: di un audio lungo
// si manda al massimo una parte alla volta, e il browser chiede da solo quella dopo.

import { BYTE_AL_SECONDO } from '../pagine/canzoni/laboratorio/misure.mjs';
import { leggi } from './deposito.mjs';

const MASSIMO = 3_500_000;

export const manca = (testo = 'Non disponibile.') => Response.json({ errore: testo }, { status: 404, headers: { 'Cache-Control': 'no-store' } });

// Un file lungo può stare in più parti, una dopo l'altra: [[dove, byte], …].
async function leggiDa(dove, { da, a }) {
  if (!Array.isArray(dove)) return leggi(dove, { da, a });
  const pezzi = [];
  let prima = 0;
  for (const [parte, byte] of dove) {
    const primo = Math.max(da - prima, 0);
    const ultimo = Math.min(a - prima, byte - 1);
    if (primo <= ultimo) pezzi.push(leggi(parte, { da: primo, a: ultimo }));
    prima += byte;
  }
  const letti = await Promise.all(pezzi);
  return letti.every(Boolean) ? { byte: Buffer.concat(letti.map((x) => x.byte)), totale: prima } : null;
}

// da, lungo: se il file ne contiene più d'uno, dove comincia questo e quanto è lungo.
export async function manda(request, dove, tipo, { da = 0, lungo = null, cache = 'private, max-age=86400' } = {}) {
  const chiesto = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (Array.isArray(dove)) lungo = dove.reduce((t, [, byte]) => t + byte, 0);
  let inizio = chiesto?.[1] ? Number(chiesto[1]) : 0;
  if (chiesto && !chiesto[1] && chiesto[2]) {
    // Gli ultimi byte del file.
    lungo ??= (await leggi(dove, { da: 0, a: 0 }))?.totale ?? 0;
    inizio = Math.max(0, lungo - Number(chiesto[2]));
  }
  let fine = Math.min(inizio + MASSIMO - 1, chiesto?.[1] && chiesto[2] ? Number(chiesto[2]) : Infinity);
  if (lungo != null) fine = Math.min(fine, lungo - 1);
  if (lungo != null && inizio >= lungo) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${lungo}` } });
  const r = await leggiDa(dove, { da: da + inizio, a: da + fine });
  if (!r?.byte.length) return manca();
  const totale = lungo ?? r.totale;
  const intestazioni = { 'Content-Type': tipo, 'Content-Length': String(r.byte.length), 'Accept-Ranges': 'bytes', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' };
  if (!chiesto && r.byte.length === totale) return new Response(r.byte, { headers: intestazioni });
  return new Response(r.byte, { status: 206, headers: { ...intestazioni, 'Content-Range': `bytes ${inizio}-${inizio + r.byte.length - 1}/${totale}` } });
}

// Un mp3 è una fila di blocchi che durano tutti uguale: da quale si parte si calcola. Il primo è
// un'etichetta, non suona.
const BLOCCO = 1152 / 44_100; // secondi
const BYTE_BLOCCO = BLOCCO * BYTE_AL_SECONDO;
// Ogni blocco si appoggia a quelli subito prima: qualcuno in più davanti e dietro, e due tratti
// vicini si possono attaccare senza che si senta dove.
const DAVANTI = 6;
const DIETRO = 4;

// Un tratto di canzone pronto da suonare. Dice anche a che secondo comincia davvero, quanto dura, e
// quanto dura la canzone tutta intera.
export async function tratto(dove, da, secondi) {
  const primo = Math.max(1, Math.round(da / BLOCCO) - DAVANTI);
  const ultimo = Math.round((da + secondi) / BLOCCO) + DIETRO;
  const inizio = Math.floor(primo * BYTE_BLOCCO) - 8;
  const r = await leggiDa(dove, { da: inizio, a: Math.ceil((ultimo + 2) * BYTE_BLOCCO) });
  if (!r) return null;
  const { byte, totale } = r;
  let i = 0;
  while (i < byte.length && !(lungoBlocco(byte, i) && lungoBlocco(byte, i + lungoBlocco(byte, i)))) i++;
  const n = Math.round((inizio + i) / BYTE_BLOCCO);
  let fine = i;
  let quanti = 0;
  while (n + quanti < ultimo) {
    const lungo = lungoBlocco(byte, fine);
    if (!lungo || fine + lungo > byte.length) break;
    fine += lungo;
    quanti++;
  }
  if (!quanti) return null;
  return { byte: byte.subarray(i, fine), da: n * BLOCCO, secondi: quanti * BLOCCO, durata: Math.floor(totale / BYTE_BLOCCO) * BLOCCO };
}
const BITRATE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const FREQUENZE = [44100, 48000, 32000, 0];
function lungoBlocco(b, i) {
  if (b[i] !== 0xff || (b[i + 1] & 0xfe) !== 0xfa) return 0;
  const kbit = BITRATE[b[i + 2] >> 4];
  const hz = FREQUENZE[(b[i + 2] >> 2) & 3];
  return kbit && hz ? Math.floor((144_000 * kbit) / hz) + ((b[i + 2] >> 1) & 1) : 0;
}
