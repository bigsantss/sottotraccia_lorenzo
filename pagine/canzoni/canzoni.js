// Carica le canzoni dell'elenco: basta trascinare qui tutti i file insieme. La pagina riconosce ogni
// file dal nome, e questo computer prepara le canzoni una alla volta: i 30 secondi, le cinque
// tracce, la copertina. Al gioco arrivano già pronte.

import { coriandoli } from '../comune/coriandoli.js';
import { disco } from '../comune/disco.js';
import { fondale, scoperchia } from '../comune/fondale.js';
import { suonino } from '../comune/suonini.js';
import { $, chiedi, collega, crea, elencoNomi, file as fileDelGioco, icona, logoVivo, minuti, riduciImmagine, ricordi } from '../comune/comune.js';
import { leggiEtichette } from './etichette.mjs';
import { adatto, leggiAudio, licenzia, prepara } from './laboratorio.js';
import { riconosci } from './riconosci.mjs';

const colore = (i) => `var(--t${i + 1})`;
const nomeTraccia = (t) => t.nome + (t.dettaglio ? ` (${t.dettaglio})` : '');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const quante = (n, una, tante) => (n === 1 ? una : tante.replace('#', n));
let canzoni = [];

for (const dove of ['#fondale', '#onde']) {
  fondale($(dove)).accendi(5);
  $(dove).classList.add('respira');
}
$('#marchio').append(logoVivo());
$('.nome-gioco').append(logoVivo());
$('#disco-porta').append(disco({ lato: 420, etichetta: 0.44, foro: false }), icona('lucchetto'));
$('#lavoro .vinile').append(disco({ lato: 260 }));
$('#zona').append(crea('span', { classe: 'vinile', 'aria-hidden': 'true' }, disco({ lato: 340, etichetta: 0.46, foro: false })),
  crea('b', {}, 'Trascina qui la cartella con le canzoni'), crea('span', {}, 'oppure ', crea('u', {}, 'scegli i file'), ', anche tutti insieme (mp3, m4a, wav, flac, ogg)'));

// --- Entrare -------------------------------------------------------------------------------

const nuovaVisita = () => Math.random().toString(36).slice(2);
let chiave = ricordi.leggi('chiave-capodanno'); // dopo una ricarica serve a riprendersi il posto
let visita = nuovaVisita();
let dentro = false;
let entrando = false;
let ceduto = false; // un'altra pagina ha preso il posto di questa
let porta = null;

let spento;
const filo = collega('canzoni', {
  chi: () => ({ chiave, visita }),
  calma: () => (document.hidden ? 12_000 : 0),
  aperto() {
    clearTimeout(spento);
    $('#spento').hidden = true;
  },
  chiuso() {
    clearTimeout(spento);
    spento = setTimeout(() => ($('#spento').hidden = false), 1500);
  },
  messaggio(m) {
    if (m.tipo === 'dentro') entrato(m.chiave);
    if (m.tipo === 'porta') {
      porta = m;
      if (!entrando) allaPorta(m);
    }
    if (m.tipo === 'ribussa') filo.manda('bussa');
    if (m.tipo === 'errore') avvisa(m.testo);
    if (m.tipo === 'elenco') {
      canzoni = m.canzoni;
      for (const [id, l] of lavori) if (l.fatta && l.fatta === di(id).versione) lavori.delete(id);
      disegna();
    }
  },
});

function entra(qui = false) {
  entrando = true;
  filo.manda('entra', { qui });
  filo.fatto().then(() => {
    entrando = false;
    if (!dentro && porta) allaPorta(porta);
  });
}

function vista(nome) {
  const prima = document.body.dataset.vista;
  document.body.dataset.vista = nome;
  if (prima !== nome && prima !== 'attesa') scoperchia();
}

function entrato(nuova) {
  if (nuova !== chiave) {
    // Gli indirizzi delle copertine contengono la chiave: le righe vanno rifatte.
    chiave = nuova;
    ricordi.scrivi('chiave-capodanno', chiave);
    righe.clear();
    $('#elenco ul').replaceChildren();
    filo.parti(); // la domanda in sospeso era ancora quella di chi sta fuori
  }
  dentro = true;
  ceduto = false;
  vista('dentro');
  lavora(); // se era rimasto qualcosa a metà
}

function allaPorta({ libera, inPartita }) {
  const ero = dentro;
  dentro = false;
  if (!libera && ero) ceduto = true;
  // Se il posto è libero si entra e basta. Anche dopo un'interruzione, con il lavoro a metà.
  if (libera && !inPartita && !ceduto && (!document.hidden || ero || occupato())) return void entra();
  ferma();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  const [titolo, testo] =
    inPartita && !occupato() ? ['C\'è una partita in corso', 'Qui si vedono i titoli delle canzoni, quindi si entra solo quando il gioco è in lobby. La pagina si aggiorna da sola.']
    : ceduto ? ['Hai continuato da un\'altra pagina', 'Qui il lavoro è fermo. Puoi chiudere questa pagina, oppure riprendere da qui.']
    : ['Questa pagina è già aperta', 'È rimasta aperta in un\'altra scheda, o su un altro computer. Se continui da qui, di là si ferma.'];
  $('#cartello h1').textContent = titolo;
  $('#cartello p').textContent = testo;
  $('#entra').hidden = !!inPartita;
  $('#cartello').classList.add('chiuso');
  vista('porta');
}
$('#entra').addEventListener('click', () => {
  ceduto = false;
  entra(true);
});

// Con la barra in fondo Vercel non manda le intestazioni che servono al laboratorio.
if (location.pathname.endsWith('/')) location.replace('/canzoni');
else if (adatto()) filo.parti();
else {
  $('#cartello h1').textContent = 'Serve un computer';
  $('#cartello p').textContent = 'Questa pagina separa gli strumenti con il processore del dispositivo, e un telefono non ce la fa. Aprila da un computer con Chrome aggiornato.';
  $('#cartello').classList.add('chiuso');
  vista('porta');
}

addEventListener('pagehide', () => dentro && filo.saluta('uscita'));
addEventListener('pageshow', (e) => {
  if (e.persisted) visita = nuovaVisita();
});
document.addEventListener('visibilitychange', () => {
  // Andando in secondo piano non c'è tempo di aspettare una risposta.
  if (dentro && document.hidden) filo.saluta('vista', { nascosta: true });
  else if (dentro) filo.manda('vista', { nascosta: false });
});
addEventListener('beforeunload', (e) => {
  if (occupato()) e.preventDefault();
});

// --- Richieste al gioco --------------------------------------------------------------------

const suo = (c, file) => fileDelGioco('canzone', { chiave, id: c.id, file, v: c.versione });

async function unaVolta(cosa, dati, pazienza) {
  let r;
  try {
    r = await chiedi({ f: 'canzoni', chiave, visita, ...dati, fai: cosa }, { pazienza });
  } catch (errore) {
    throw Object.assign(new Error(errore.suo ? errore.message : 'internet non risponde'), { passa: true });
  }
  if (r.errore) throw Object.assign(new Error(r.errore), { passa: r.fuori || !dentro });
  return r;
}
const fai = (cosa, dati = {}, pazienza = 30_000) => conCalma(() => unaVolta(cosa, dati, pazienza));

// Gli intoppi della rete passano: si riprova per qualche minuto prima di arrendersi. Se intanto la
// pagina si è scollegata si aspetta che rientri.
async function conCalma(azione) {
  for (let prova = 1; ; prova++) {
    for (let i = 0; i < 240 && !dentro && !ceduto; i++) await pausa(500);
    if (ceduto) throw new Error('hai continuato da un\'altra pagina');
    try {
      return await azione();
    } catch (errore) {
      if (!(errore.passa || !dentro) || prova === 8) throw errore;
      await pausa(Math.min(30_000, 800 * 2 ** prova));
    }
  }
}

function mandaFile(dove, dati, avanti) {
  return new Promise((si, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/gioco?${new URLSearchParams({ metti: dove, byte: dati.size, chiave, visita })}`);
    x.timeout = 240_000;
    x.upload.onprogress = (e) => avanti(Math.min(dati.size, e.loaded));
    x.onload = () => {
      if (x.status === 200) return si();
      let errore;
      let fuori;
      try {
        ({ errore, fuori } = JSON.parse(x.responseText));
      } catch {
        // risposta di Vercel, non del gioco
      }
      no(Object.assign(new Error(errore ?? `Vercel non accetta il file (${x.status})`), { passa: x.status >= 500 || !errore || fuori || !dentro }));
    };
    x.onerror = x.ontimeout = () => no(Object.assign(new Error('internet si è interrotto'), { passa: true }));
    x.send(dati);
  });
}

// --- I file arrivano -----------------------------------------------------------------------

const AUDIO = /\.(mp3|m4a|m4b|mp4|aac|wav|flac|ogg|oga|opus|webm|wma|aif|aiff)$/i;

$('#file').addEventListener('change', (e) => {
  arrivano([...e.target.files]);
  e.target.value = '';
});
for (const evento of ['dragover', 'dragleave', 'drop']) {
  document.addEventListener(evento, (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    $('#zona').classList.toggle('sopra', evento === 'dragover');
    if (evento === 'drop' && dentro && !$('dialog[open]')) tuttiDentro(e.dataTransfer).then(arrivano);
  });
}

// Si può trascinare anche una cartella, con altre cartelle dentro.
async function tuttiDentro(trascinati) {
  const voci = [...trascinati.items].map((x) => x.webkitGetAsEntry?.()).filter(Boolean);
  if (!voci.length) return [...trascinati.files];
  const file = [];
  const apri = async (v) => {
    if (v.isFile) return void file.push(await new Promise((si, no) => v.file(si, no)));
    const lettore = v.createReader();
    // Ne dà al massimo cento per volta: si chiede finché non ce ne sono più.
    for (;;) {
      const altre = await new Promise((si, no) => lettore.readEntries(si, no));
      if (!altre.length) return;
      for (const a of altre) await apri(a);
    }
  };
  for (const v of voci) await apri(v).catch(() => {});
  return file;
}

// Quello che c'è scritto dentro sta all'inizio del file, tranne che negli m4a, dove può stare in fondo.
async function scrittoDentro(f) {
  try {
    const tutto = /\.(m4a|m4b|mp4)$/i.test(f.name) && f.size < 40e6;
    const { titolo, artista } = leggiEtichette(await (tutto ? f : f.slice(0, 400_000)).arrayBuffer());
    return { titolo, artista };
  } catch {
    return {};
  }
}

let dubbi = [];
async function arrivano(file) {
  const canzoniNuove = file.filter((f) => (AUDIO.test(f.name) || f.type.startsWith('audio/')) && !f.name.startsWith('.'));
  if (!canzoniNuove.length) return void avvisa(file.length ? 'Qui dentro non ci sono file audio.' : 'La cartella è vuota.');
  const conto = { nuove: 0, giaPronte: 0, doppie: [] };
  const doppio = (f) => dubbi.some((d) => d.file.name === f.name && d.file.size === f.size);
  for (const f of canzoniNuove) {
    const { id, certa, altra } = riconosci(f.name, await scrittoDentro(f));
    if (!certa) {
      if (!doppio(f)) dubbi.push({ file: f, id });
      continue;
    }
    const l = lavori.get(id);
    if (l && l.stato !== 'errore') conto.doppie.push(f.name);
    else if (di(id).pronta) conto.giaPronte++;
    else {
      mettiInFila(id, { file: f, altra });
      conto.nuove++;
    }
  }
  disegnaDubbi();
  disegna();
  const note = [
    conto.giaPronte ? quante(conto.giaPronte, 'Una c\'era già.', '# c\'erano già.') : '',
    conto.doppie.length ? `${quante(conto.doppie.length, 'Un file è un doppione e resta fuori', '# file sono doppioni e restano fuori')}: ${elencoNomi(conto.doppie.slice(0, 4))}${conto.doppie.length > 4 ? '…' : ''}` : '',
  ].filter(Boolean).join(' ');
  if (conto.nuove) mostraEsito(true, quante(conto.nuove, 'Una canzone riconosciuta: la preparo.', '# canzoni riconosciute: le preparo una alla volta.'), note);
  else if (note || !dubbi.length) mostraEsito(true, 'Nessuna canzone nuova.', note);
  lavora();
}

const di = (id) => canzoni.find((c) => c.id === id) ?? {};

function disegnaDubbi() {
  // Se le canzoni ci sono già tutte, dei file sconosciuti non importa più.
  const mancano = canzoni.filter((c) => !c.pronta && (lavori.get(c.id)?.stato ?? 'errore') === 'errore');
  if (!mancano.length) dubbi = [];
  $('#dubbi').hidden = !dubbi.length;
  $('#lascia-tutti').hidden = dubbi.length < 3;
  $('#dubbi ul').replaceChildren(...dubbi.map((d) => {
    const scelta = crea('select', { 'aria-label': `Che canzone è ${d.file.name}?`, onchange: () => (d.id = scelta.value) },
      crea('option', { value: '' }, 'Scegli…'),
      mancano.map((c) => crea('option', { value: c.id, selected: c.id === d.id }, `${c.titolo} - ${c.artista}`)));
    const togli = () => {
      dubbi = dubbi.filter((x) => x !== d);
      disegnaDubbi();
    };
    return crea('li', {}, crea('b', {}, d.file.name), scelta, crea('div', { classe: 'azioni' },
      crea('button', {
        type: 'button', classe: 'bottone piccolo',
        onclick: () => {
          if (!scelta.value) return scelta.focus();
          mettiInFila(scelta.value, { file: d.file, altra: riconosci(d.file.name).altra });
          togli();
          disegna();
          lavora();
        },
      }, 'È questa'),
      crea('button', { type: 'button', classe: 'bottone chiaro piccolo', onclick: togli }, 'Non usarla')));
  }));
}

$('#lascia-tutti').addEventListener('click', () => {
  dubbi = [];
  disegnaDubbi();
});

// --- Il lavoro, una canzone alla volta -----------------------------------------------------

const lavori = new Map(); // id: { stato: fila, prepara, manda o errore, file, inizio, altra, … }
const originali = new Map(); // i file scelti da quando la pagina è aperta: servono se si sposta il pezzo
const tempi = []; // quanto ci ha messo ognuna
let alLavoro = false;
let inConsegna = 0;
let consegne = Promise.resolve();
let inCopertina = 0;
let copertine = Promise.resolve();

const occupato = () => alLavoro || inConsegna > 0 || inCopertina > 0;

function mettiInFila(id, { file = originali.get(id), altra = !!di(id).altra, inizio = null, prima = false }) {
  if ((lavori.get(id)?.stato ?? 'errore') !== 'errore') return; // ci sta già lavorando
  if (file) originali.set(id, file);
  lavori.set(id, { stato: 'fila', file, altra, inizio, posto: (prima ? 0 : 1000) + (di(id).n ?? 0) });
}

async function lavora() {
  const inFila = () => [...lavori].filter(([, l]) => l.stato === 'fila').sort((a, b) => a[1].posto - b[1].posto);
  if (alLavoro || !inFila().length) return;
  alLavoro = true;
  resta();
  // Tra una notizia e l'altra la barra va avanti da sola.
  const lancetta = setInterval(() => {
    for (const [id, l] of lavori) if (l.stato === 'prepara') aggiornaRiga(id);
    disegnaLavoro();
  }, 1000);
  for (let prossima = inFila()[0]; prossima && !ceduto; prossima = inFila()[0]) {
    const [id, l] = prossima;
    l.stato = 'prepara';
    disegna();
    const partenza = Date.now();
    try {
      const [esito, immagine] = await preparaLa(id, l);
      tempi.push(Date.now() - partenza - (l.scarico ?? 0)); // gli attrezzi si scaricano una volta sola
      // Mentre questa viaggia si comincia la prossima, ma senza accumularne troppe in memoria.
      while (inConsegna > 1) await pausa(300);
      l.stato = 'manda';
      l.quota = 0;
      inConsegna++;
      consegne = consegne.then(() => consegna(id, l, esito, immagine)).catch((errore) => sbaglia(id, l, errore)).finally(() => {
        inConsegna--;
        disegna();
        if (!occupato()) finito();
      });
    } catch (errore) {
      sbaglia(id, l, errore);
      // Se manca un pezzo del gioco non riuscirebbe nessuna.
      if (errore.manca) for (const [, x] of inFila()) Object.assign(x, { stato: 'errore', errore: errore.message });
    }
    disegna();
  }
  clearInterval(lancetta);
  alLavoro = false;
  licenzia();
  disegna();
  if (!occupato()) finito();
}

function sbaglia(id, l, errore) {
  if (ceduto) return void lavori.delete(id);
  l.stato = 'errore';
  l.errore = errore.message;
  suonino('sbagliato');
}

async function preparaLa(id, l) {
  const nodo = (dati) => {
    const adesso = Date.now();
    if (l.fase === 'attrezzi') l.scarico = (l.scarico ?? 0) + adesso - l.da;
    if (dati.fase === 'separo' && l.fase === 'separo' && dati.quota > l.quota) ritmo.separo = (adesso - l.da) / (dati.quota - l.quota);
    // Da quando si conta la velocità di internet: le interruzioni non fanno testo.
    if (dati.fase !== 'attrezzi' || l.fase !== 'attrezzi' || dati.guaio || dati.quota < l.quota) l.daCapo = { quando: adesso, quota: dati.quota };
    Object.assign(l, dati, { da: adesso });
    aggiornaRiga(id);
    disegnaLavoro();
  };
  for (let prova = 1, daRifare = 1; ; prova++) {
    nodo({ fase: 'leggo', quota: 0, giro: 0, guaio: '' });
    const byte = await (l.file ? l.file.arrayBuffer().catch(() => {
      throw new Error('il file non c\'è più: è stato spostato o cancellato. Sceglilo di nuovo');
    }) : conCalma(() => scaricaIntera(di(id))));
    const { immagine } = leggiEtichette(byte);
    const canali = await leggiAudio(byte);
    try {
      return [await prepara(canali, { inizio: l.inizio, conIntera: !!l.file }, nodo), immagine];
    } catch (errore) {
      // La rete torna: si insiste per qualche minuto. Il resto si riprova una volta sola.
      if (ceduto || errore.manca || (errore.passa ? prova > 14 : !daRifare--)) throw errore;
      await pausa(errore.passa ? Math.min(15_000, 2000 * prova) : 1500);
    }
  }
}

// Una canzone già nel gioco di cui non si ha più il file.
async function scaricaIntera(c) {
  const pezzi = [];
  for (let da = 0, totale = 1; da < totale; ) {
    const r = await fetch(suo(c, 'intera'), { headers: { Range: `bytes=${da}-` } }).catch(() => null);
    if (!r?.ok) throw Object.assign(new Error('la canzone non si riesce a riprendere dal gioco'), { passa: true });
    const b = await r.arrayBuffer();
    totale = Number(/\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1] ?? b.byteLength);
    pezzi.push(b);
    da += b.byteLength;
  }
  return new Blob(pezzi).arrayBuffer();
}

const PARTE = 4_200_000; // byte: Vercel ne accetta 4,5 MB per volta

// Il pacchetto: quanto è lunga la descrizione (4 byte), la descrizione, le cinque tracce in fila. La
// canzone intera viaggia per conto suo, divisa in parti se è lunga; se nel gioco c'è già, resta quella.
async function consegna(id, l, { scheda, onda, tracce, intera }, immagine) {
  const prima = di(id);
  const versione = Date.now().toString(36);
  const parti = [];
  for (let da = 0; da < (intera?.length ?? 0); da += PARTE) parti.push([`${versione}-${parti.length + 1}.mp3`, new Blob([intera.subarray(da, da + PARTE)])]);
  const descrizione = new TextEncoder().encode(JSON.stringify({
    scheda: { ...scheda, altra: !!l.altra, pesi: tracce.map((t) => t.length), parti: intera ? parti.map(([nome, b]) => [nome, b.size]) : prima.parti },
    onda,
  }));
  const lungo = new DataView(new ArrayBuffer(4));
  lungo.setUint32(0, descrizione.length, true);
  const file = [...parti, [`${versione}.bin`, new Blob([lungo.buffer, descrizione, ...tracce])]];
  const totale = file.reduce((t, [, b]) => t + b.size, 0);
  let fatti = 0;
  for (const [nome, b] of file) {
    await conCalma(() => mandaFile(`${id}/${nome}`, b, (byte) => {
      l.quota = (fatti + byte) / totale;
      aggiornaRiga(id);
    }));
    fatti += b.size;
  }
  await fai('pronta', { id, versione });
  // Resta «in lavorazione» finché non arriva l'elenco aggiornato.
  Object.assign(l, { fatta: versione, quota: 1 });
  setTimeout(() => lavori.get(id) === l && lavori.delete(id) && disegna(), 6000);
  if (!prima.copertina || !!prima.altra !== !!l.altra) mettiCopertina(id, immagine);
}

// Le copertine si cercano una dopo l'altra, per conto loro.
function mettiCopertina(id, immagine) {
  inCopertina++;
  copertine = copertine.then(() => cercaCopertina(id, immagine)).catch((e) => console.error(e)).finally(() => {
    inCopertina--;
    disegna();
    if (!occupato()) finito();
  });
}

let aVuoto = 0; // quante volte di fila il sito delle copertine non ha risposto
async function cercaCopertina(id, immagine) {
  if (aVuoto < 3) {
    const r = await unaVolta('cercaCopertina', { id }, 58_000).catch(() => ({ muto: true }));
    aVuoto = r.muto ? aVuoto + 1 : 0;
    if (r.trovata) return;
  }
  if (!immagine?.length) return;
  // Non si trova online: vale quella che c'era nel file.
  const riserva = await riduciImmagine(new Blob([immagine]), 600, true).catch(() => null);
  if (riserva) await cambiaCopertina(id, riserva);
}

async function cambiaCopertina(id, dati) {
  const nome = `${Date.now().toString(36)}.jpg`;
  const b = await (await fetch(dati)).blob();
  await conCalma(() => mandaFile(`${id}/${nome}`, b, () => {}));
  await fai('copertina', { id, nome });
}

$('#stato-copertine button').addEventListener('click', () => {
  aVuoto = 0;
  for (const c of canzoni) if (c.pronta && !c.copertina) mettiCopertina(c.id);
  disegna();
});

function finito() {
  sveglio?.release?.().catch(() => {});
  sveglio = null;
  // L'elenco aggiornato arriva un attimo dopo.
  setTimeout(() => {
    if (occupato() || !dentro) return;
    const mancano = canzoni.filter((c) => !c.pronta).length;
    const guaste = [...lavori].filter(([, l]) => l.stato === 'errore').map(([id]) => di(id).titolo);
    if (!mancano) return mostraEsito(true, `Tutte e ${canzoni.length} le canzoni sono nel gioco!`, 'Puoi chiudere questa pagina.');
    if (guaste.length) return mostraEsito(false, `${quante(guaste.length, 'Una canzone non è riuscita', '# canzoni non sono riuscite')}: ${elencoNomi(guaste.slice(0, 5))}${guaste.length > 5 ? '…' : '.'}`, 'Nell\'elenco c\'è scritto perché.');
    mostraEsito(true, `Ho finito con questi file. ${quante(mancano, 'Ne manca ancora una.', 'Ne mancano ancora #.')}`, 'Tocca «Mancano», sopra l\'elenco, per vedere quali.');
  }, 1500);
}

// Finché lavora il computer non deve addormentarsi.
let sveglio = null;
async function resta() {
  if (sveglio || !navigator.wakeLock || document.hidden) return;
  try {
    sveglio = await navigator.wakeLock.request('screen');
    sveglio.addEventListener('release', () => (sveglio = null));
  } catch {
    // Con la batteria scarica il computer può dire di no: pazienza.
  }
}
document.addEventListener('visibilitychange', () => occupato() && resta());

// --- A che punto siamo ---------------------------------------------------------------------

// Che cosa scrivere, da dove a dove va la barra, quanti passi e quanti millisecondi dura di solito.
const FASI = {
  leggo: ['Leggo il file', 0, 0.02, 1, 2000],
  ascolto: ['Cerco i 30 secondi più importanti', 0.02, 0.05, 1, 3000],
  attrezzi: ['Scarico il programma che separa gli strumenti', 0, 1],
  accendo: ['Accendo il programma che separa gli strumenti', 0.05, 0.08, 1, 6000],
  separo: ['Separo gli strumenti', 0.08, 0.78, 5, 60_000],
  scelgo: ['Riconosco gli strumenti e scelgo le cinque tracce', 0.78, 0.92, 1, 10_000],
  assaggio: ['Controllo se in un altro punto si canta di più', 0.92, 0.94, 3, 45_000],
  salvo: ['Preparo i file', 0.94, 1, 8, 8000],
};
const ritmo = {}; // quanto durano davvero su questo computer

// Tra una notizia del laboratorio e l'altra può passare mezzo minuto. Intanto si va avanti a stima,
// senza mai arrivare al passo dopo.
function stima({ fase, quota = 0, da }) {
  const [, , , passi, dura] = FASI[fase];
  if (!passi || !da) return quota;
  const x = (Date.now() - da) / ((ritmo[fase] ?? dura) / passi);
  return Math.min(1, quota + (x < 1 ? 0.85 * x : 0.97 - 0.12 / x) / passi);
}

function cosaFa(l) {
  if (l.stato === 'fila') return ['In fila', 0];
  if (l.stato === 'manda') return [`La metto nel gioco (${Math.round((l.quota ?? 0) * 100)}%)`, l.quota ?? 0];
  const fase = FASI[l.fase] ? l.fase : 'leggo';
  const [testo, da, a] = FASI[fase];
  const quota = stima({ ...l, fase });
  const nome = fase === 'separo' && l.giro ? 'Ho trovato un punto migliore: separo gli strumenti lì' : testo;
  return [['separo', 'attrezzi'].includes(fase) ? `${nome} (${Math.floor(quota * 100)}%)` : nome, da + (a - da) * quota];
}

function quantoManca(ms) {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return quante(m, 'circa un minuto', 'circa # minuti');
  const cinque = Math.round((m % 60) / 5) * 5;
  const ore = Math.floor(m / 60) + (cinque === 60 ? 1 : 0);
  return `circa ${quante(ore, 'un\'ora', '# ore')}${cinque % 60 ? ` e ${cinque} minuti` : ''}`;
}

function disegnaLavoro() {
  const pronte = canzoni.filter((c) => c.pronta).length;
  const [id, l] = [...lavori].find(([, x]) => x.stato === 'prepara') ?? [...lavori].find(([, x]) => x.stato === 'manda') ?? [];
  $('#lavoro').hidden = !occupato();
  $('#come').hidden = occupato();
  if (!occupato()) return;
  const inFila = [...lavori.values()].filter((x) => x.stato === 'fila').length;
  $('#lavoro h2').textContent = l ? di(id).titolo : inCopertina ? 'Copertine' : 'Un attimo…';
  $('#adesso').textContent = l ? `${cosaFa(l)[0]}.` : inCopertina ? quante(inCopertina, 'Cerco l\'ultima.', 'Ne cerco ancora #.') : '';
  $('#lavoro progress').hidden = !l;
  if (l) $('#lavoro progress').value = cosaFa(l)[1];
  const media = tempi.length ? tempi.slice(-8).reduce((a, b) => a + b, 0) / Math.min(8, tempi.length) : 0;
  $('#manca').textContent = l?.fase === 'attrezzi' && l.stato === 'prepara' ? quantoScarico(l) : [
    `Pronte ${pronte} di ${canzoni.length}.`,
    inFila ? `${quante(inFila, 'In fila ce n\'è un\'altra', 'In fila ce ne sono altre #')}${media ? `: ho finito tra ${quantoManca(media * (inFila + 0.5))}` : ''}.` : '',
    inFila > 3 && !media ? 'Finita la prima ti dico quanto ci vuole.' : '',
  ].filter(Boolean).join(' ');
}

// Gli attrezzi, con internet lento, sono la parte più lunga della prima canzone.
function quantoScarico({ quota, daCapo, guaio }) {
  if (guaio) return guaio;
  const fatto = quota - daCapo.quota;
  const passati = Date.now() - daCapo.quando;
  const resta = fatto > 0.02 && passati > 4000 ? (passati / fatto) * (1 - quota) : 0;
  return `Sono circa 60 MB, solo la prima volta.${resta ? ` Con questo internet ${resta < 90_000 ? 'manca' : 'mancano'} ${quantoManca(resta)}.` : ''}`;
}

const FILTRI = [
  ['tutte', 'Tutte', () => true],
  ['mancano', 'Mancano', (c) => !c.pronta],
  ['pronte', 'Pronte', (c) => c.pronta],
];
let filtro = 'tutte';
$('#filtri').append(...FILTRI.map(([nome]) => crea('button', {
  type: 'button',
  onclick: () => {
    filtro = nome;
    disegna();
  },
})));

const righe = new Map();
function disegna() {
  disegnaLavoro();
  const pronte = canzoni.filter((c) => c.pronta).length;
  $('#titolo-elenco').textContent = pronte === canzoni.length ? `Tutte e ${pronte} le canzoni sono nel gioco` : `Nel gioco: ${pronte} di ${canzoni.length}`;
  FILTRI.forEach(([nome, scritta, quali], i) => {
    const b = $('#filtri').children[i];
    b.textContent = `${scritta} (${canzoni.filter(quali).length})`;
    b.setAttribute('aria-pressed', nome === filtro);
  });
  const senza = canzoni.filter((c) => c.pronta && !c.copertina).length;
  $('#stato-copertine').hidden = !senza || occupato();
  $('#stato-copertine span').textContent = quante(senza, 'Una canzone è senza copertina.', '# canzoni sono senza copertina.');
  const vedo = canzoni.filter(FILTRI.find(([nome]) => nome === filtro)[2]);
  $('#vuoto').hidden = !!vedo.length;
  $('#vuoto').textContent = filtro === 'mancano' ? 'Non manca niente.' : 'Ancora nessuna.';
  const lista = $('#elenco ul');
  const servono = new Set(vedo.map((c) => c.id));
  for (const [id, r] of righe) if (!servono.has(id)) r.nodo.remove();
  vedo.forEach((c, i) => {
    const l = lavori.get(c.id);
    const impronta = JSON.stringify([c, l?.stato, l?.errore]);
    let r = righe.get(c.id);
    if (r?.impronta !== impronta) {
      const nodo = riga(c, l);
      r?.nodo.replaceWith(nodo);
      r = { nodo, impronta };
      righe.set(c.id, r);
    }
    if (lista.children[i] !== r.nodo) lista.insertBefore(r.nodo, lista.children[i] ?? null);
    aggiornaRiga(c.id);
  });
}

function senzaCopertina() {
  return crea('span', { classe: 'senza-copertina', role: 'img', 'aria-label': 'Senza copertina' }, Array.from({ length: 5 }, () => crea('i')));
}

function riga(c, l) {
  const lavora = l && l.stato !== 'errore';
  const scegli = (testo, classe) => crea('label', { classe: `bottone ${classe} piccolo` }, testo, crea('input', {
    type: 'file', classe: 'invisibile', accept: 'audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.oga,.opus,.webm',
    onchange: (e) => {
      const [f] = e.target.files;
      if (f) usaFile(c.id, f);
    },
  }));
  return crea('li', { classe: c.pronta ? '' : 'manca' },
    c.copertina ? crea('img', { src: suo(c, c.copertina), alt: '', loading: 'lazy' }) : c.pronta ? senzaCopertina() : crea('span', { classe: 'numero', 'aria-hidden': 'true' }, String(c.n)),
    crea('div', {}, crea('h3', {}, c.titolo), crea('p', { classe: 'artista' }, c.artista),
      c.tracce ? crea('p', { classe: 'tracce' }, c.tracce.map((t, i) => crea('span', { stile: { '--c': colore(i) } }, nomeTraccia(t)))) : null,
      l?.stato === 'errore' ? crea('p', { classe: 'errore' }, `Non è riuscita: ${l.errore}.`) : null,
      c.senzaVoce ? crea('p', { classe: 'nota' }, 'In questo pezzo non si sente una voce: se vuoi, spostalo da «Controlla».') : null),
    lavora ? null : crea('div', { classe: 'azioni' },
      l?.file ? crea('button', { type: 'button', classe: 'bottone piccolo', onclick: () => usaFile(c.id, l.file, l.inizio) }, 'Riprova') : null,
      c.pronta ? crea('button', { type: 'button', classe: 'bottone chiaro piccolo', onclick: () => controlla(c.id), 'aria-label': `Controlla ${c.titolo}` }, 'Controlla') : scegli('Scegli il file', 'chiaro')),
    lavora ? crea('div', { classe: 'avanza' }, crea('p'), crea('progress', { max: 1 })) : null,
  );
}

function aggiornaRiga(id) {
  const nodo = righe.get(id)?.nodo.querySelector('.avanza');
  const l = lavori.get(id);
  if (!nodo || !l || l.stato === 'errore') return;
  const [testo, quota] = cosaFa(l);
  nodo.firstChild.textContent = `${testo}.`;
  nodo.lastChild.hidden = l.stato === 'fila';
  nodo.lastChild.value = quota;
}

function usaFile(id, file, inizio = null) {
  mettiInFila(id, { file, inizio, altra: riconosci(file.name).id === id ? riconosci(file.name).altra : undefined, prima: true });
  disegna();
  lavora();
}

// --- Conferme ed errori --------------------------------------------------------------------

const RESTA = 4500;
const avvisa = (testo) => mostraEsito(false, testo);

// Le conferme se ne vanno da sole. Gli errori restano finché non li si chiude: lì c'è da fare qualcosa.
function mostraEsito(bene, testo, nota) {
  const nodo = crea('div', { classe: `esito ${bene ? 'si' : 'no'}` }, icona(bene ? 'giusto' : 'sbagliato'),
    crea('p', {}, crea('b', {}, testo), nota ? crea('small', {}, nota) : null),
    crea('button', { type: 'button', onclick: () => congeda(nodo) }, 'Chiudi'));
  $('#esiti').prepend(nodo);
  misura(nodo);
  suonino(bene ? 'giusto' : 'sbagliato');
  if (bene) coriandoli({ da: [innerWidth / 2, 0], quanti: 90, verso: 270, ventaglio: 170, spinta: innerHeight * 0.9, lato: 15 });
  while ($('#esiti').children.length > 3) $('#esiti').lastChild.remove();
  if (bene) scade(nodo);
}
function scade(nodo) {
  let conto;
  const riparti = () => {
    clearTimeout(conto);
    if (!nodo.isConnected) return document.removeEventListener('visibilitychange', riparti);
    if (!document.hidden) conto = setTimeout(() => ($('dialog[open]') ? riparti() : congeda(nodo)), RESTA);
  };
  document.addEventListener('visibilitychange', riparti);
  riparti();
}
const misura = (nodo) => nodo.style.setProperty('--alto', `${nodo.offsetHeight}px`);
function congeda(nodo) {
  misura(nodo);
  nodo.classList.add('via');
  nodo.addEventListener('animationend', () => nodo.remove());
  setTimeout(() => nodo.remove(), 1000); // se la pagina è nascosta le animazioni non finiscono
}

// --- Ascoltare e spostare il pezzo di 30 secondi -------------------------------------------

const audio = new Audio();
let fineAscolto = null;
function ferma() {
  audio.pause();
  fineAscolto?.();
  fineAscolto = null;
}
audio.addEventListener('ended', ferma);
function ascolta(indirizzo, da, quandoFinisce) {
  ferma();
  audio.src = indirizzo;
  audio.currentTime = da;
  audio.play().catch(() => {});
  fineAscolto = quandoFinisce;
}

// quandoCambia(si): la finestra non è più dov'era all'inizio, o ci è tornata.
function sceltaPezzo({ audio: indirizzo, onda, durata, lunghezza, inizio }, quandoCambia) {
  const comera = inizio;
  const massimo = Math.max(0, durata - lunghezza);
  const tela = crea('canvas', { 'aria-hidden': 'true' });
  const finestra = crea('div', { classe: 'finestra', role: 'slider', tabindex: 0, 'aria-label': 'Inizio del pezzo', 'aria-valuemin': 0, 'aria-valuemax': Math.round(massimo) });
  const ago = crea('div', { classe: 'ago', hidden: true });
  const zona = crea('div', { classe: 'onda' }, tela, finestra, ago);
  const spiega = crea('p');
  const suona = crea('button', { type: 'button', classe: 'bottone chiaro piccolo' }, 'Ascolta il pezzo');
  const passo = (d) => crea('button', { type: 'button', classe: 'bottone chiaro piccolo passetto', onclick: () => sposta(inizio + d, true) }, `${d > 0 ? '+' : '−'}1 s`);

  function sposta(a, risuona = false) {
    inizio = Math.max(0, Math.min(massimo, a));
    finestra.style.left = `${(inizio / durata) * 100}%`;
    finestra.style.width = `${(lunghezza / durata) * 100}%`;
    finestra.setAttribute('aria-valuenow', Math.round(inizio));
    finestra.setAttribute('aria-valuetext', `da ${minuti(inizio)} a ${minuti(inizio + lunghezza)}`);
    spiega.replaceChildren('Si gioca con questi ', String(Math.round(lunghezza)), ' secondi, da ', crea('b', {}, minuti(inizio)), ' a ', crea('b', {}, minuti(inizio + lunghezza)), massimo ? '. Se non è il pezzo giusto, trascina la finestra.' : '.');
    if (risuona && inAscolto) audio.currentTime = inizio;
    quandoCambia(Math.abs(inizio - comera) > 0.05);
  }

  let inAscolto = false;
  function segui() {
    if (!inAscolto || !zona.isConnected) return;
    if (audio.currentTime >= inizio + lunghezza) return ferma();
    ago.style.left = `${(audio.currentTime / durata) * 100}%`;
    requestAnimationFrame(segui);
  }
  suona.addEventListener('click', () => {
    if (inAscolto) return ferma();
    ascolta(indirizzo, inizio, () => {
      inAscolto = false;
      ago.hidden = true;
      suona.textContent = 'Ascolta il pezzo';
    });
    inAscolto = true;
    ago.hidden = false;
    suona.textContent = 'Ferma';
    segui();
  });

  let presa = null;
  const secondi = (e) => {
    const r = zona.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * durata;
  };
  zona.addEventListener('pointerdown', (e) => {
    zona.setPointerCapture(e.pointerId);
    const s = secondi(e);
    // Fuori dalla finestra: la si porta dove si è cliccato.
    if (s < inizio || s > inizio + lunghezza) sposta(s - lunghezza / 2);
    presa = s - inizio;
  });
  zona.addEventListener('pointermove', (e) => presa != null && sposta(secondi(e) - presa));
  zona.addEventListener('pointerup', () => {
    if (presa != null) sposta(inizio, true);
    presa = null;
  });
  zona.addEventListener('pointercancel', () => (presa = null));
  finestra.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (!d) return;
    e.preventDefault();
    sposta(inizio + d, true);
  });

  const disegna = () => {
    const { width, height } = zona.getBoundingClientRect();
    if (!width) return;
    const dpr = devicePixelRatio;
    tela.width = width * dpr;
    tela.height = height * dpr;
    const c = tela.getContext('2d');
    c.fillStyle = '#fff8e8';
    const colonne = Math.floor(width / 4);
    for (let k = 0; k < colonne; k++) {
      const parte = onda.slice(Math.floor((k * onda.length) / colonne), Math.max(1, Math.ceil(((k + 1) * onda.length) / colonne)));
      const h = Math.max(1.5, (Math.max(...parte) / 100) * height * 0.94);
      c.fillRect(k * 4 * dpr, ((height - h) / 2) * dpr, 2.6 * dpr, h * dpr);
    }
  };
  new ResizeObserver(disegna).observe(zona);
  sposta(inizio);
  return {
    nodo: crea('div', { classe: 'pezzo' }, zona, spiega, crea('div', { classe: 'azioni' }, suona, massimo ? [passo(-1), passo(1)] : null)),
    inizio: () => Math.round(inizio * 1000) / 1000,
  };
}

async function controlla(id) {
  const c = di(id);
  const d = $('#controlla');
  const { onda } = await unaVolta('onda', { id }, 20_000).catch(() => ({ onda: [] }));
  const rifai = crea('button', { type: 'button', classe: 'bottone' }, 'Usa questo pezzo');
  const pezzo = sceltaPezzo({ audio: suo(c, 'intera'), onda: onda.length ? onda : [50], durata: c.durata, lunghezza: c.lunghezza, inizio: c.inizio }, (si) => (rifai.hidden = !si));
  rifai.addEventListener('click', () => {
    mettiInFila(id, { inizio: pezzo.inizio(), prima: true });
    d.close();
    disegna();
    lavora();
  });
  const errore = crea('p', { classe: 'errore', role: 'alert' });
  const anteprima = crea('div', {}, c.copertina ? crea('img', { src: suo(c, c.copertina), alt: 'Copertina' }) : senzaCopertina());
  const immagine = crea('input', {
    type: 'file', id: 'nuova-copertina', classe: 'invisibile', accept: 'image/*',
    onchange: async (e) => {
      const [scelta] = e.target.files;
      e.target.value = '';
      if (!scelta) return;
      try {
        errore.textContent = '';
        const dati = await riduciImmagine(scelta, 600, true);
        anteprima.replaceChildren(crea('img', { src: dati, alt: 'Copertina' }));
        await cambiaCopertina(id, dati);
      } catch (x) {
        errore.textContent = x.message;
      }
    },
  });
  const altroFile = crea('input', {
    type: 'file', id: 'altro-file', classe: 'invisibile', accept: 'audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.oga,.opus,.webm',
    onchange: (e) => {
      const [f] = e.target.files;
      if (!f) return;
      d.close();
      usaFile(id, f);
    },
  });
  d.replaceChildren(
    crea('h2', { id: 'titolo-controlla' }, c.titolo),
    crea('p', { classe: 'artista' }, c.artista),
    crea('div', { classe: 'cose' }, pezzo.nodo, rifai,
      crea('fieldset', {}, crea('legend', {}, 'Le cinque tracce'), crea('small', {}, 'Tocca una traccia per ascoltarla da sola.'),
        crea('div', { classe: 'tracce' }, c.tracce.map((t, i) => {
          const b = crea('button', { type: 'button', stile: { '--c': colore(i) } }, icona('suona'), nomeTraccia(t));
          b.addEventListener('click', () => {
            if (b.dataset.suona) return ferma();
            ascolta(suo(c, i + 1), 0, () => {
              delete b.dataset.suona;
              b.firstChild.replaceWith(icona('suona'));
            });
            b.dataset.suona = 1;
            b.firstChild.replaceWith(icona('ferma'));
          });
          return b;
        }))),
      crea('fieldset', {}, crea('legend', {}, 'Copertina'),
        crea('div', { classe: 'copertina' }, anteprima, immagine, crea('label', { for: 'nuova-copertina', classe: 'bottone chiaro piccolo' }, 'Scegli un\'altra immagine'))),
      errore,
      crea('div', { classe: 'azioni' }, crea('button', { type: 'button', classe: 'bottone', onclick: () => d.close() }, 'Chiudi'), altroFile,
        crea('label', { for: 'altro-file', classe: 'bottone chiaro' }, 'Cambia il file della canzone'))),
  );
  d.showModal();
}
$('#controlla').addEventListener('close', ferma);
