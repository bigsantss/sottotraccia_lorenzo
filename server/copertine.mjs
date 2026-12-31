// La copertina dell'album. MusicBrainz, l'enciclopedia libera della musica, dice qual è il disco;
// Cover Art Archive, che le sta accanto, ne ha l'immagine.

import { casa } from './config.mjs';
import { brano } from './elenco.mjs';
import { pausa } from './redis.mjs';
import { compatta } from './titoli.mjs';

const TROPPO = 2_000_000; // byte
const TEMPO = 40_000; // Vercel dà un minuto in tutto

// altra: la canzone caricata è l'altra versione prevista nell'elenco. Restituisce null se non si
// trova, e undefined se i due siti non rispondono.
export async function cercaCopertina(id, altra = false) {
  const b = brano(id);
  if (!b) return null;
  const fine = Date.now() + TEMPO;
  const artista = altra ? b.altra.artista : b.di;
  const album = altra ? b.altra.album : b.album;
  const provati = new Set();
  const linea = { fine, risposte: 0 };
  // Se l'album non salta fuori va bene anche il singolo.
  for (const disco of [album, b.titolo]) {
    for (const mbid of await dischi(disco, artista, linea)) {
      if (provati.has(mbid) || Date.now() > fine) continue;
      provati.add(mbid);
      const immagine = await scarica(mbid, linea);
      if (immagine) return immagine;
    }
  }
  return linea.risposte ? null : undefined;
}

const tra = (testo) => `"${testo.replace(/["\\]/g, ' ').trim()}"`;

// I dischi di quell'artista con quel nome, prima quelli che gli somigliano di più.
async function dischi(nome, artista, linea) {
  const cerca = `(releasegroup:${tra(nome)} OR alias:${tra(nome)}) AND artist:${tra(artista)}`;
  const r = await chiedi(`https://musicbrainz.org/ws/2/release-group?${new URLSearchParams({ query: cerca, fmt: 'json', limit: '12' })}`, linea);
  if (!r) return [];
  const trovati = (await r.json().catch(() => null))?.['release-groups'] ?? [];
  const voto = (g) => {
    const altri = g['secondary-types'] ?? [];
    return (compatta(g.title ?? '') === compatta(nome) ? 4 : 0) + (g['primary-type'] === 'Album' ? 2 : 0) - (altri.some((x) => /live|remix|demo|interview|mixtape/i.test(x)) ? 1 : 0) + (g.score ?? 0) / 200;
  };
  return trovati.toSorted((a, b) => voto(b) - voto(a)).slice(0, 4).map((g) => g.id);
}

async function scarica(mbid, linea) {
  const r = await chiedi(`https://coverartarchive.org/release-group/${encodeURIComponent(mbid)}/front-500`, linea);
  if (!r || Number(r.headers.get('content-length') ?? 0) > TROPPO) return null;
  const byte = Buffer.from(await r.arrayBuffer());
  return byte[0] === 0xff && byte[1] === 0xd8 && byte.length <= TROPPO ? byte : null; // un jpeg
}

// MusicBrainz vuole sapere chi chiede, e al massimo una domanda al secondo: se dice di aspettare
// si aspetta.
async function chiedi(indirizzo, linea) {
  for (let prova = 1; prova <= 4 && Date.now() < linea.fine; prova++) {
    try {
      const r = await fetch(indirizzo, { headers: { 'User-Agent': `Sottotraccia/1.0 ( ${casa() ?? 'https://vercel.com'} )` }, signal: AbortSignal.timeout(12_000) });
      if (r.status < 500 && r.status !== 429) {
        linea.risposte++;
        return r.ok ? r : null;
      }
    } catch {
      // non risponde: si riprova
    }
    await pausa(1200 * prova);
  }
  return null;
}
