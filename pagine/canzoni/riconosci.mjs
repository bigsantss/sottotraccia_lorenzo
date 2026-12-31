// Dal nome di un file, o da quello che c'è scritto dentro, capisce quale canzone dell'elenco è.
//
// "Queen - Bohemian Rhapsody (Official Video).mp3" è sicura: ci sono titolo e artista. Lo è anche
// "03 Numb.mp3", dove a parte il titolo non c'è altro. "Crazy - Aerosmith.mp3" no: il titolo è in
// elenco, ma l'artista è un altro. Quando non è sicuro lo si chiede a chi carica.

import { ELENCO } from '../../server/elenco.mjs';
import { compatta, parole, titoloBase } from '../../server/titoli.mjs';

const CONTORNO = new Set(('official officiale ufficiale video videoclip clip audio lyrics lyric testo testi hd hq uhd 4k 8k 1080p 720p 320 256 192 128 kbps kbit mp3 m4a '
  + 'remaster remastered remasterizzato digital version versione original originale album single singolo radio edit explicit clean soundtrack ost full song music musica '
  + 'live unplugged feat ft featuring con with the by di da and e copia copy traccia track cd disc vevo topic youtube').split(' '));
// Con queste parole nel nome quasi sicuramente non è la canzone originale.
const SOSPETTE = new Set('karaoke instrumental strumentale base cover tribute tributo 8d nightcore sped slowed reverb remix mashup acapella acappella cappella parody parodia reaction tutorial piano guitar chitarra pianoforte'.split(' '));

const senzaArticolo = (nome) => nome.replace(/^(the|i|gli|le)\s+/i, '');
const nomiDi = (artista) => [...new Set([artista, ...artista.split(/\s*(?:\bfeat\.|&|,)\s*/)].flatMap((x) => [compatta(x), compatta(senzaArticolo(x))]).filter((x) => x.length > 1))];

const SCHEDE = ELENCO.map((b) => ({
  id: b.id,
  titoli: [...new Set([b.titolo, titoloBase(b.titolo, b.artista), ...b.anche].map(compatta))],
  artisti: nomiDi(b.artista).concat(nomiDi(b.di), b.altra ? nomiDi(b.altra.artista) : []),
  altra: b.altra ? nomiDi(b.altra.artista) : null,
  album: compatta(titoloBase(b.album)),
}));

// Tutte le parole vicine, attaccate tra loro: "dont stop" vale "don't stop", "a c d c" vale "AC/DC".
function pezziDi(testo) {
  const p = parole(testo);
  const pezzi = new Map(); // testo attaccato: [prima parola, ultima]
  for (let i = 0; i < p.length; i++) {
    let x = '';
    for (let j = i; j < Math.min(p.length, i + 12); j++) {
      x += p[j];
      if (!pezzi.has(x)) pezzi.set(x, [i, j]);
    }
  }
  return { p, pezzi };
}

const cerca = (pezzi, nomi) => nomi.reduce((meglio, n) => (pezzi.has(n) && n.length > (meglio?.length ?? 0) ? n : meglio), null);

function guarda(testo) {
  const { p, pezzi } = pezziDi(testo);
  const trovate = [];
  for (const s of SCHEDE) {
    const titolo = cerca(pezzi, s.titoli);
    if (!titolo) continue;
    const artista = cerca(pezzi, s.artisti);
    const usate = new Set();
    for (const x of [titolo, artista]) if (x) for (let [i, j] = pezzi.get(x); i <= j; i++) usate.add(i);
    trovate.push({
      s, titolo, artista,
      dove: pezzi.get(titolo),
      resto: p.filter((x, i) => !usate.has(i) && !CONTORNO.has(x) && !/^\d+$/.test(x)),
      altra: !!s.altra && !!cerca(pezzi, s.altra),
    });
  }
  return { p, trovate };
}

// Restituisce { id, certa, altra }. id è null se non assomiglia a niente.
export function riconosci(nomeFile, scritto = {}) {
  // Quello che c'è scritto dentro il file, se c'è, è preciso: titolo e artista stanno separati.
  if (scritto.titolo && scritto.artista) {
    const titolo = compatta(titoloBase(scritto.titolo, scritto.artista));
    const { pezzi } = pezziDi(scritto.artista);
    const s = SCHEDE.find((x) => x.titoli.includes(titolo) && cerca(pezzi, x.artisti));
    if (s && !parole(`${scritto.titolo} ${nomeFile}`).some((x) => SOSPETTE.has(x))) return { id: s.id, certa: true, altra: !!s.altra && !!cerca(pezzi, s.altra) };
  }

  // Via l'estensione, e gli indirizzi dei siti che a volte restano nel nome.
  const { p, trovate } = guarda(nomeFile.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/(www\.)?[\w-]+\.(com|org|net|link|info)\b/gi, ' '));
  if (!trovate.length) return { id: null, certa: false, altra: false };
  const esito = (t, certa) => ({ id: t.s.id, certa: certa && !p.some((x) => SOSPETTE.has(x) && !t.titolo.includes(x)), altra: t.altra });
  // Il titolo di una può stare dentro a quello di un'altra: "One" in "One More Time".
  const dentro = (a, b) => a !== b && b.dove[0] <= a.dove[0] && a.dove[1] <= b.dove[1] && b.titolo.length > a.titolo.length;
  const conArtista = trovate.filter((t) => t.artista);
  let buone = conArtista.filter((t) => !conArtista.some((x) => dentro(t, x)));
  // "Michael Jackson - Thriller - Beat It": il primo è l'album.
  if (buone.length > 1) buone = buone.filter((t) => !buone.some((x) => x !== t && t.s.titoli.includes(x.s.album)));
  if (buone.length === 1) return esito(buone[0], true);
  if (buone.length > 1) return esito(buone[buone.length - 1], false);
  const sole = trovate.filter((t) => !trovate.some((x) => dentro(t, x)));
  const meglio = sole.toSorted((a, b) => a.resto.length - b.resto.length || b.titolo.length - a.titolo.length)[0];
  return esito(meglio, sole.length === 1 && !meglio.resto.length);
}
