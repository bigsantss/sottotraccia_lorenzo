// Tutte le richieste del gioco: TV, telefoni e pagina che carica le canzoni. Il lavoro pesante,
// scegliere i 30 secondi e separare gli strumenti, lo fa il computer di chi le carica.

import { createHash } from 'node:crypto';
import * as canzoni from '../server/catalogo.mjs';
import { casa, firma, mancanze, uguali } from '../server/config.mjs';
import { cercaCopertina } from '../server/copertine.mjs';
import { leggi, metti, togli } from '../server/deposito.mjs';
import { manca, manda, tratto } from '../server/file.mjs';
import { chiaveCasuale, ErroreDiGioco, SCHERMO } from '../server/partita.mjs';
import { ArchivioMuto, comando } from '../server/redis.mjs';
import { doveSiEntra, giocanoAltrove, posto, stanzaDi, StanzaChiusa } from '../server/stanze.mjs';

const ATTESA = 20_000; // quanto resta in sospeso una richiesta se non cambia niente
const VITA_FOTO = 12 * 3600;
const MASSIMO_BYTE = 4_400_000; // Vercel ne accetta 4,5 MB per volta: i file più grandi arrivano in parti
const SVELATA = 120; // secondi: quanta canzone svelata si può chiedere in una volta

export default {
  async fetch(request) {
    try {
      return await gestisci(request);
    } catch (errore) {
      if (errore instanceof StanzaChiusa) return rispondi({ m: [{ tipo: 'chiusa' }] });
      if (errore instanceof ErroreDiGioco) return rispondi({ m: [{ tipo: 'errore', testo: errore.message }] });
      if (errore instanceof canzoni.ErroreCatalogo) return rispondi({ errore: errore.message, fuori: errore.fuori }, 400);
      console.error(errore);
      return rispondi({ errore: errore instanceof ArchivioMuto ? 'L\'archivio della partita non risponde. Se non torna da solo, controlla su Vercel, in Storage, che Upstash sia collegato e attivo.' : 'Qualcosa non ha funzionato su Vercel: ci riprovo da solo.' }, 500);
    }
  },
};

const rispondi = (dati, status = 200) => Response.json(dati, { status, headers: { 'Cache-Control': 'no-store' } });
const impronta = (dati) => createHash('sha1').update(typeof dati === 'string' ? dati : JSON.stringify(dati)).digest('base64url').slice(0, 12);

async function gestisci(request) {
  const url = new URL(request.url);
  const q = url.searchParams;
  const manchi = mancanze();
  if (request.method === 'GET') {
    if (manchi.length) return manca();
    return daScaricare(request, q);
  }
  if (request.method !== 'POST') return rispondi({ errore: 'Richiesta non ammessa.' }, 405);
  // Un sito aperto in un'altra scheda non deve poter comandare il gioco.
  const origine = request.headers.get('origin');
  if (origine && new URL(origine).host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))) return rispondi({ errore: 'Richiesta non ammessa.' }, 403);
  if (manchi.length) return rispondi({ m: [{ tipo: 'manca', cose: manchi }] });
  if (q.has('metti')) return riceviFile(request, q);

  let d;
  try {
    d = JSON.parse(await request.text());
  } catch {
    return rispondi({ errore: 'Richiesta non valida.' }, 400);
  }
  const f = { apri, schermo, telefono, canzoni: piattaforma }[d.f];
  return f ? f(d) : rispondi({ errore: 'Richiesta non valida.' }, 400);
}

// Le macchine sono più d'una e ognuna rilegge l'archivio per conto suo. Se la pagina ha già visto
// qualcosa di più recente questa macchina sta zitta e rilegge: se no due macchine si
// contraddirebbero a vicenda, e la pagina rimbalzerebbe dall'una all'altra.
// v: la versione della partita. q: quando sono state lette tutte le altre cose.
const indietro = ({ stato, letta }, { v = 0, q = 0 }) => (stato?.v ?? 0) < v || ((stato?.v ?? 0) === v && letta <= q);

// Una pagina o aspetta novità (senza tipo) o manda un comando (con tipo). In tutti e due i casi
// riceve quello che deve mostrare adesso, se è diverso da quello che ha già.
async function ascolta(p, d, vista) {
  const guarda = (foto) => {
    if (!foto.stato) throw new StanzaChiusa();
    if (indietro(foto, d)) return null;
    const m = vista(foto);
    const h = impronta(m);
    return h === d.h ? null : { v: foto.stato.v, q: foto.letta, h, m };
  };
  const r = d.tipo || d.subito ? guarda(await p.recente(300)) : await p.aspetta(guarda, ATTESA);
  // ora: che ore sono qui. Gli orologi di TV e telefoni possono andare avanti o indietro, e il conto
  // alla rovescia dev'essere uguale per tutti.
  return { ...(r ?? { uguale: true }), ora: Date.now() };
}

// --- La TV ---------------------------------------------------------------------------------

// Lo schermo si riconosce dal gettone che ha ricevuto la prima volta: così ritrova la sua stanza.
const gettoneDi = (id) => `${id}.${firma('schermo', id)}`;
function schermoDi(gettone) {
  const [id, segno] = String(gettone ?? '').split('.');
  return id && segno && uguali(segno, firma('schermo', id)) ? id : null;
}
const passDi = (id, stanza) => firma('stanza', `${id}|${stanza}`).slice(0, 12);

async function apri(d) {
  await controllaDeposito();
  const id = schermoDi(d.gettone) ?? chiaveCasuale(9);
  const stanza = await stanzaDi(id);
  const { fase } = (await posto(stanza).leggi()).stato ?? {};
  return rispondi({ m: [{ tipo: 'aperto', casa: casa(), fase, gettone: gettoneDi(id), stanza, pass: passDi(id, stanza) }] });
}

// La prima volta si prova a scrivere un file: se l'archivio è quello sbagliato lo si dice subito.
async function controllaDeposito() {
  if (await comando('GET', 'cp:deposito')) return;
  try {
    await metti('prova.txt', 'Sottotraccia', 'text/plain');
    if ((await leggi('prova.txt', { fresco: true }))?.byte.toString() !== 'Sottotraccia') throw new Error('Il file di prova non si rilegge');
    await togli(['prova.txt']);
    await comando('SET', 'cp:deposito', 'provato');
  } catch (errore) {
    console.error(errore);
    throw new ErroreDiGioco(`L'archivio delle canzoni non accetta file. Su Vercel, in Storage, il Blob collegato dev'essere di tipo Private. (${errore.message})`);
  }
}

async function schermo(d) {
  const id = schermoDi(d.gettone);
  if (!id || !uguali(d.pass ?? '', passDi(id, d.stanza))) return rispondi({ m: [{ tipo: 'chiusa' }] });
  const p = posto(d.stanza);
  if (d.tipo === 'lascia') {
    // La pagina si sta chiudendo. Se quella che suona è un'altra finestra, la TV è ancora accesa.
    if ((await p.recente()).stato?.schermo === d.finestra) await p.chiusa('schermo');
    return rispondi({});
  }
  await p.presente('schermo', d.tipo === 'suona');
  const comandi = {
    // Appena aperta, o ripresa a mano, suona questa finestra. Le altre restano in attesa.
    suona: () => p.cambia((x) => x.suonaDa(d.finestra), d.nonce),
    salta: () => p.cambia((x) => x.saltaTraccia(SCHERMO), d.nonce),
    prossima: () => p.cambia((x) => x.prossima(SCHERMO), d.nonce),
    lobby: () => p.cambia((x) => x.tornaInLobby(SCHERMO), d.nonce),
    riproduzione: () => p.cambia((x) => x.pausa(!!d.inPausa, d.chiave, d.traccia), d.nonce),
  };
  if (d.tipo) await comandi[d.tipo]?.();
  return rispondi(await ascolta(p, d, (foto) => {
    if (foto.stato.schermo !== d.finestra) return [{ tipo: 'altrove' }];
    return [{ tipo: 'stato', stato: p.partita(foto).perSchermo() }];
  }));
}

// --- I telefoni ----------------------------------------------------------------------------

const RIPRESO = 60_000; // un telefono zitto da più di così era in tasca, o la pagina era chiusa
const fuori = () => rispondi({ m: [{ tipo: 'stato', stato: { fase: 'fuori' } }] });

async function telefono(d) {
  let codice = String(d.stanza ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (d.tipo === 'entra') codice = await doveSiEntra(codice, d.come);
  if (!codice) throw new StanzaChiusa();
  const p = posto(codice);
  const m = [];
  let foto = await p.recente();
  if (!foto.stato) foto = await p.leggi();
  if (!foto.stato) throw new StanzaChiusa();
  let g = p.partita(foto).conGettone(d.gettone);
  if (!g && d.gettone) g = p.partita(await p.leggi()).conGettone(d.gettone); // appena entrato, e questa macchina non lo sa ancora
  // È ancora la lobby che si vede sulla TV?
  const arriva = !d.v || !(Date.now() - foto.visti[g?.id]?.quando < RIPRESO);
  if (g && !d.tipo && (await giocanoAltrove(p, arriva))) return fuori();
  if (d.tipo === 'entra' && g) {
    m.push({ tipo: 'entrato', gettone: g.gettone, stanza: codice }); // ha toccato «Entra» due volte
  } else if (d.tipo === 'entra') {
    const immagine = jpeg(d.immagine);
    g = await p.cambia((x) => structuredClone(x.entra({ nome: d.nome, foto: !!immagine, nonce: d.nonce })));
    if (immagine) await comando('SET', `cp:foto:${p.codice}:${g.id}:${g.foto}`, immagine, 'EX', VITA_FOTO);
    m.push({ tipo: 'entrato', gettone: g.gettone, stanza: codice });
  } else if (g && d.tipo === 'lascia') {
    await p.chiusa(g.id);
    return rispondi({});
  } else if (g && d.tipo === 'scrive') {
    await p.scrive(g.id, !!d.si);
    return rispondi({});
  } else if (g && d.tipo) {
    const { id } = g;
    const cosa = {
      esce: (x) => x.esce(id),
      imposta: (x) => x.imposta(id, d),
      avvia: (x) => x.avvia(id),
      risponde: (x) => x.risponde(id, d.testo, d.traccia),
      passa: (x) => x.passa(id, d.traccia),
      salta: (x) => x.saltaTraccia(id),
      prossima: (x) => x.prossima(id),
      lobby: (x) => x.tornaInLobby(id),
      musica: (x) => ['dacapo', 'indietro', 'avanti', 'suona'].includes(d.azione) && x.comandaMusica(id, d.azione),
    }[d.tipo];
    if (cosa) await p.cambia(cosa, d.nonce);
    if (d.tipo === 'esce') return fuori();
  }
  if (!g) return fuori();
  await p.presente(g.id);
  const r = await ascolta(p, d, (f) => [{ tipo: 'stato', stato: p.partita(f).perTelefono(g.id) }]);
  return rispondi(m.length ? { ...r, m: [...m, ...(r.m ?? [])] } : r);
}

const jpeg = (dati) => (typeof dati === 'string' && dati.length < 400_000 && dati.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)?.[1]) || null;

// --- La pagina che carica le canzoni -------------------------------------------------------

// Nessuna schermata ci porta: l'indirizzo lo conosce chi prepara il gioco. Lavora una pagina alla
// volta, e a partita iniziata non si entra, perché lì dentro ci sono i titoli.
async function piattaforma(d) {
  const p = posto('');
  if (d.fai) return daDentro(p, d);

  if (d.tipo === 'uscita') await p.cambiaPorta((x) => x.chiude(d.chiave, d.visita));
  if (d.tipo === 'vista') await p.cambiaPorta((x) => x.valida(d.chiave, d.visita) && x.vista(!!d.nascosta));
  // qui: la stessa persona vuole continuare da questa pagina, e lasciare quella di prima.
  if (d.tipo === 'entra' && !(await p.leggi()).inPartita) d.chiave = (await p.cambiaPorta((x) => x.entra(d.visita, !!d.qui))) ?? d.chiave;
  let dentro = p.porta(await p.recente(400)).valida(d.chiave, d.visita);
  if (!dentro && d.chiave && ['bussa', undefined].includes(d.tipo)) dentro = await p.cambiaPorta((x) => x.riprende(d.chiave, d.visita));
  if (dentro) await sonoQui(p);

  // Ogni cosa ha la sua impronta: a ogni giro viaggia solo quella che è cambiata.
  const ha = d.h ?? {};
  const guarda = (foto) => {
    if (indietro(foto, { q: d.q })) return null;
    const x = p.porta(foto);
    const m = [];
    const h = {};
    const aggiungi = (nome, dati, messaggio) => {
      h[nome] = impronta(dati);
      if (h[nome] !== ha[nome]) m.push(messaggio);
    };
    if (x.valida(d.chiave, d.visita)) {
      aggiungi('porta', `dentro${d.chiave}`, { tipo: 'dentro', chiave: d.chiave });
      aggiungi('elenco', String(foto.canzoni.v), { tipo: 'elenco', canzoni: canzoni.elenco(foto.canzoni) });
    } else {
      // Ha appena ricaricato la pagina: il posto è ancora suo, basta che bussi di nuovo.
      if (d.chiave && x.chiave === d.chiave && x.chiusa && x.stato !== 'libero') return { h: {}, q: foto.letta, m: [{ tipo: 'ribussa' }] };
      const stato = { tipo: 'porta', libera: x.stato === 'libero', inPartita: foto.inPartita };
      aggiungi('porta', stato, stato);
    }
    return m.length ? { h, q: foto.letta, m } : null;
  };
  const r = d.tipo || d.subito ? guarda(await p.recente(300)) : await p.aspetta(guarda, ATTESA);
  return rispondi(r ?? { uguale: true });
}

let ultimaPresenza = 0;
async function sonoQui(p) {
  const ora = Date.now();
  if (p.foto) p.foto.vistoPorta = ora;
  if (ora - ultimaPresenza < 6000) return;
  ultimaPresenza = ora;
  await comando('SET', 'cp:qui:porta', ora, 'EX', 7200);
}

// Titoli e canzoni solo a chi è dentro in questo momento.
async function pretendiDentro(p, { chiave, visita }) {
  if (p.porta(await p.recente(400)).valida(chiave, visita) || p.porta(await p.leggi()).valida(chiave, visita)) return;
  throw Object.assign(new canzoni.ErroreCatalogo('Questa pagina non è più collegata.'), { fuori: true });
}

async function daDentro(p, d) {
  await pretendiDentro(p, d);
  await sonoQui(p);
  const id = String(d.id ?? '');
  const cose = {
    // I suoi file sono arrivati tutti: la canzone entra nel gioco.
    pronta: async () => (await canzoni.aggiungi(id, String(d.versione)), {}),
    copertina: async () => (await canzoni.cambiaCopertina(id, String(d.nome)), {}),
    cercaCopertina: async () => {
      const immagine = await cercaCopertina(id, (await canzoni.catalogo()).canzoni.find((x) => x.id === id)?.altra);
      if (!immagine) return { trovata: false, muto: immagine === undefined };
      const nome = `${Date.now().toString(36)}.jpg`;
      await canzoni.inArrivo(canzoni.cartella(id) + nome);
      await metti(canzoni.cartella(id) + nome, immagine, 'image/jpeg');
      await canzoni.cambiaCopertina(id, nome);
      return { trovata: true };
    },
    onda: async () => {
      const s = (await canzoni.catalogo()).canzoni.find((x) => x.id === id);
      return { onda: (s && (await canzoni.leggiTesta(id, s.versione))?.onda) ?? [] };
    },
  };
  if (!Object.hasOwn(cose, d.fai)) return rispondi({ errore: 'Richiesta non valida.' }, 400);
  return rispondi(await cose[d.fai]());
}

async function riceviFile(request, q) {
  await pretendiDentro(posto(''), { chiave: q.get('chiave'), visita: q.get('visita') });
  await sonoQui(posto(''));
  const [id, nome] = String(q.get('metti')).split('/');
  if (!canzoni.nomeGiusto(id, nome ?? '')) return rispondi({ errore: 'Richiesta non valida.' }, 400);
  const byte = Buffer.from(await request.arrayBuffer());
  if (!byte.length || byte.length > MASSIMO_BYTE || byte.length !== Number(q.get('byte'))) return rispondi({ errore: 'il file non è arrivato bene' }, 400);
  const dove = canzoni.cartella(id) + nome;
  await canzoni.inArrivo(dove);
  await metti(dove, byte, nome.endsWith('.jpg') ? 'image/jpeg' : nome.endsWith('.mp3') ? 'audio/mpeg' : 'application/octet-stream');
  return rispondi({});
}

// --- Audio e immagini ----------------------------------------------------------------------

async function daScaricare(request, q) {
  const cosa = q.get('q');
  if (cosa === 'canzone') return canzoneDaAscoltare(request, q);
  const stanza = q.get('s') ?? '';
  if (cosa === 'foto') {
    const dati = await comando('GET', `cp:foto:${stanza}:${q.get('g')}:${q.get('n')}`);
    if (!dati) return manca();
    return new Response(Buffer.from(dati, 'base64'), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=43200, immutable' } });
  }

  // L'indirizzo contiene una chiave casuale, mai il titolo. La copertina si può avere soltanto
  // dopo che la canzone è stata svelata.
  // Ogni macchina ricorda la partita per un paio di secondi: prima di dire di no si rilegge.
  const p = posto(stanza);
  const t = q.get('t');
  const cosaDare = (foto) => trovaAudio(foto, cosa, t);
  const r = cosaDare(await p.recente(2000)) ?? cosaDare(await p.leggi());
  if (!r) return manca();
  const { canzone } = r;
  if (cosa === 'tracce') {
    // Prima delle tracce, nel pacchetto, c'è la scheda della canzone: quella non esce di qui.
    const risposta = await manda(request, `${canzoni.cartella(canzone.id)}${canzone.versione}.bin`, 'application/octet-stream', { da: canzone.testa, lungo: canzone.pesi.reduce((a, b) => a + b) });
    risposta.headers.set('X-Pesi', canzone.pesi.join());
    return risposta;
  }
  if (cosa === 'copertina') return manda(request, canzoni.cartella(canzone.id) + canzone.copertina, 'image/jpeg');
  // La canzone svelata: la TV la chiede tutta, un tratto alla volta, cominciando da quello del gioco.
  const da = Number(q.get('da') ?? canzone.inizio);
  const per = Math.min(SVELATA, Number(q.get('per') ?? SVELATA));
  if (!(da >= 0 && per > 0)) return manca();
  const suono = await tratto(canzoni.partiDi(canzone), da, per);
  if (!suono) return manca();
  const { byte, ...dove } = suono;
  return new Response(byte, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=3600', 'X-Tratto': JSON.stringify({ ...dove, inizio: canzone.inizio }) } });
}

function trovaAudio({ stato, canzoni: elenco }, cosa, chiave) {
  const { turno, scaletta, fase } = stato ?? {};
  if (!turno || !chiave) return null;
  const inCorso = turno.chiave === chiave;
  const { canzone } = turno;
  if (cosa === 'tracce') {
    if (inCorso) return { canzone };
    const dopo = scaletta[turno.indice + 1];
    const c = dopo?.chiave === chiave && canzoni.pronte(elenco).find((x) => x.id === dopo.id);
    return c ? { canzone: c } : null;
  }
  if (!inCorso) return null;
  if (cosa === 'copertina') return fase === 'rivelazione' && canzone.copertina ? { canzone } : null;
  return cosa === 'svelata' && (fase === 'rivelazione' || turno.cambio === 'rivelazione') ? { canzone } : null;
}

async function canzoneDaAscoltare(request, q) {
  await pretendiDentro(posto(''), { chiave: q.get('chiave') });
  const id = q.get('id');
  const file = q.get('file') ?? '';
  const s = (await posto('').recente()).canzoni.canzoni.find((x) => x.id === id);
  if (!s) return manca();
  const breve = { cache: 'private, max-age=3600' };
  if (/^[1-5]$/.test(file)) {
    const n = Number(file) - 1;
    return manda(request, `${canzoni.cartella(id)}${s.versione}.bin`, 'audio/mpeg', { da: s.testa + s.pesi.slice(0, n).reduce((a, b) => a + b, 0), lungo: s.pesi[n], ...breve });
  }
  if (file === 'intera') return manda(request, canzoni.partiDi(s), 'audio/mpeg', breve);
  if (file === s.copertina) return manda(request, canzoni.cartella(id) + file, 'image/jpeg', breve);
  return manca();
}
