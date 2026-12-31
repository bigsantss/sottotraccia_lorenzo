// Quali canzoni dell'elenco hanno già il loro file, e com'è fatto.
//
// Titoli, artisti e indizi stanno nel codice (elenco.mjs, indizi.mjs). Qui c'è il resto: la copia di
// lavoro è in Redis, insieme alla partita. Ogni pacchetto di tracce nell'archivio Blob comincia però
// con la sua scheda: se Redis si svuota, tutto si ricostruisce da lì.

import { brano, ELENCO } from './elenco.mjs';
import { elenca, leggi, togli } from './deposito.mjs';
import { INDIZI } from './indizi.mjs';
import { comando, insieme, pausa } from './redis.mjs';

const CESTINO = 6 * 3600_000; // i file sostituiti servono ancora alle partite in corso
export const TESTA = 60_000; // byte: la scheda in cima al pacchetto ci sta di sicuro

export class ErroreCatalogo extends Error {}

// I file di una canzone: 1a2b.bin la scheda e le cinque tracce, 1a2b-1.mp3 la canzone intera (se è
// lunga continua in 1a2b-2.mp3), 1a2b.jpg la copertina.
export const cartella = (id) => `${id}/`;
export const nomeGiusto = (id, nome) => !!brano(id) && /^[a-z0-9]{6,12}(\.bin|\.jpg|-[1-9]\.mp3)$/.test(nome);

// --- Leggere e cambiare ---------------------------------------------------------------------

let cassetto = null; // l'ultimo elenco letto, con la sua versione

// versione: quella che c'è adesso in Redis, se la si conosce già.
export async function catalogo(versione) {
  if (versione != null && cassetto && String(cassetto.v) === String(versione)) return cassetto;
  const testo = await comando('GET', 'cp:canzoni');
  if (testo == null) return ricostruisci();
  const letto = JSON.parse(testo);
  if (!cassetto || letto.v >= cassetto.v || versione != null) cassetto = letto;
  return letto;
}

const SCRIVI = `
if (redis.call('GET', KEYS[2]) or '0') ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SET', KEYS[2], ARGV[3])
return 1`;

// cosa(elenco) lo cambia sul posto. Se intanto qualcun altro l'ha cambiato, si rifà da capo.
async function cambia(cosa) {
  for (let giro = 0; giro < 12; giro++) {
    const prima = await catalogo();
    const c = structuredClone(prima);
    const esito = await cosa(c);
    c.v = prima.v + 1;
    if (await comando('EVAL', SCRIVI, 2, 'cp:canzoni', 'cp:canzoni:v', prima.v, JSON.stringify(c), c.v)) {
      cassetto = c;
      return esito;
    }
    await pausa(20 + Math.random() * 60 * (giro + 1));
  }
  throw new Error('L\'elenco delle canzoni è occupato');
}

async function ricostruisci() {
  if ((await comando('SET', 'cp:ricostruisco', 1, 'NX', 'EX', 60)) !== 'OK') {
    for (let i = 0; i < 100; i++) {
      await pausa(300);
      const testo = await comando('GET', 'cp:canzoni');
      if (testo != null) return (cassetto = JSON.parse(testo));
    }
    throw new Error('L\'elenco delle canzoni non si riesce a ricostruire');
  }
  try {
    // Una versione mai usata prima: chi ricorda ancora il vecchio elenco se ne accorge.
    const c = { v: Date.now(), canzoni: [] };
    const ultimi = new Map(); // di ogni canzone, l'ultimo pacchetto e l'ultima copertina
    for (const dove of (await elenca('')).sort()) {
      const [id, nome] = dove.split('/');
      if (!nomeGiusto(id, nome ?? '')) continue;
      const suoi = ultimi.get(id) ?? {};
      if (nome.endsWith('.bin')) suoi.pacco = nome;
      if (nome.endsWith('.jpg')) suoi.copertina = nome;
      ultimi.set(id, suoi);
    }
    const daLeggere = [...ultimi].filter(([, x]) => x.pacco);
    for (let i = 0; i < daLeggere.length; i += 8) {
      c.canzoni.push(...(await Promise.all(daLeggere.slice(i, i + 8).map(async ([id, { pacco, copertina = null }]) => {
        const { scheda } = (await leggiTesta(id, pacco.slice(0, -4))) ?? {};
        return scheda && { ...scheda, copertina };
      }))).filter(Boolean));
    }
    await insieme([['SET', 'cp:canzoni', JSON.stringify(c)], ['SET', 'cp:canzoni:v', c.v]]);
    return (cassetto = c);
  } finally {
    await comando('DEL', 'cp:ricostruisco');
  }
}

// --- Per il gioco --------------------------------------------------------------------------

export const pronte = (c) =>
  c.canzoni.flatMap((s) => {
    const b = brano(s.id);
    if (!b) return [];
    const { id, versione, tracce, livelli, livelloIntera, lunghezza, inizio, copertina, pesi, testa, parti } = s;
    return [{ id, versione, titolo: b.titolo, artista: suoArtista(b, s), anche: b.anche, indizi: suoiIndizi(b), tracce, livelli, livelloIntera, lunghezza, inizio, copertina, pesi, testa, parti }];
  });
const suoArtista = (b, s) => (s?.altra && b.altra ? b.altra.artista : b.artista);
const suoiIndizi = (b) => Array.from({ length: 4 }, (_, i) => INDIZI[b.n]?.[i] ?? '');

// Tutte le canzoni dell'elenco, anche quelle che aspettano ancora il loro file.
export function elenco(c) {
  const ho = new Map(c.canzoni.map((s) => [s.id, s]));
  return ELENCO.map((b) => {
    const s = ho.get(b.id);
    return {
      n: b.n,
      id: b.id,
      titolo: b.titolo,
      artista: suoArtista(b, s),
      pronta: !!s,
      ...(s && { altra: !!s.altra, versione: s.versione, copertina: s.copertina, durata: s.durata, lunghezza: s.lunghezza, inizio: s.inizio, tracce: s.tracce, parti: s.parti, senzaVoce: s.voce === false }),
    };
  });
}

// --- Per chi carica i file ------------------------------------------------------------------

// In cima al pacchetto: quanto è lunga la descrizione (4 byte), poi la descrizione.
export async function leggiTesta(id, versione) {
  const r = await leggi(`${cartella(id)}${versione}.bin`, { da: 0, a: TESTA - 1, fresco: true });
  if (!r) return null;
  const lungo = r.byte.readUInt32LE(0);
  if (4 + lungo > r.byte.length) throw new ErroreCatalogo('il pacchetto della canzone è rovinato');
  const { scheda, onda } = JSON.parse(r.byte.subarray(4, 4 + lungo).toString('utf8'));
  return { scheda: { ...scheda, id, versione, testa: 4 + lungo }, onda };
}

// Prima si segnano, poi si mandano: se il caricamento si interrompe a metà finiscono nel cestino.
export const inArrivo = (dove) => comando('HSET', 'cp:cestino', dove, Date.now() + 24 * 3600_000);

// I file ci sono tutti: da adesso la canzone è nel gioco. Se c'era già, prende il posto di quella.
export async function aggiungi(id, versione) {
  if (!nomeGiusto(id, `${versione}.bin`)) throw new ErroreCatalogo('Richiesta non valida.');
  const letta = await leggiTesta(id, versione);
  if (!letta) throw new ErroreCatalogo('il file della canzone non è arrivato, riprova');
  const { scheda } = letta;
  if (scheda.pesi?.length !== 5 || scheda.tracce?.length !== 5 || !scheda.parti?.length) throw new ErroreCatalogo('il pacchetto della canzone è incompleto');
  const vecchi = await cambia((c) => {
    const i = c.canzoni.findIndex((s) => s.id === id);
    const prima = i < 0 ? null : c.canzoni[i];
    // Le tracce sono nuove, la copertina resta quella che aveva.
    const nuova = { ...scheda, copertina: prima?.copertina ?? null };
    if (prima) c.canzoni[i] = nuova;
    else c.canzoni.push(nuova);
    const servono = filesDi(nuova);
    return prima ? filesDi(prima).filter((f) => !servono.includes(f)) : [];
  });
  await insieme([['HDEL', 'cp:cestino', ...filesDi(scheda)], ...(vecchi.length ? [['HSET', 'cp:cestino', ...vecchi.flatMap((f) => [f, Date.now() + CESTINO])]] : [])]);
}

export async function cambiaCopertina(id, nome) {
  if (!nomeGiusto(id, nome)) throw new ErroreCatalogo('Richiesta non valida.');
  const vecchia = await cambia((c) => {
    const s = c.canzoni.find((x) => x.id === id);
    if (!s) throw new ErroreCatalogo('Questa canzone non è ancora nel gioco.');
    const prima = s.copertina;
    s.copertina = nome;
    return prima;
  });
  await comando('HDEL', 'cp:cestino', cartella(id) + nome);
  if (vecchia && vecchia !== nome) await comando('HSET', 'cp:cestino', cartella(id) + vecchia, Date.now() + CESTINO);
}

// La canzone intera: i suoi pezzi in fila, con quanti byte pesa ognuno.
export const partiDi = ({ id, parti }) => parti.map(([nome, byte]) => [cartella(id) + nome, byte]);

const filesDi = ({ id, versione, copertina, parti }) => [`${cartella(id)}${versione}.bin`, ...parti.map(([nome]) => cartella(id) + nome), ...(copertina ? [cartella(id) + copertina] : [])];

export async function svuotaCestino() {
  const v = (await comando('HGETALL', 'cp:cestino')) ?? [];
  const scaduti = [];
  for (let i = 0; i < v.length; i += 2) if (Number(v[i + 1]) < Date.now()) scaduti.push(v[i]);
  if (!scaduti.length) return 0;
  await togli(scaduti);
  await comando('HDEL', 'cp:cestino', ...scaduti);
  return scaduti.length;
}
