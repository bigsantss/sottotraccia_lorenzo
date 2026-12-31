// La TV: mostra lo stato che arriva dal gioco e fa suonare la musica.

import { conLeFrecce, TV } from './tv.js';
import { $, chiedi, collega, corona, crea, disegnaQr, elencoNomi, file, icona, logo, logoVivo, migliaia, minuti, qui, ricordi, ritratto, volto } from '../comune/comune.js';
import { quandoCompare, quandoVince, RULLO } from '../comune/attesa.js';
import { coriandoli as lancia } from '../comune/coriandoli.js';
import { disco } from '../comune/disco.js';
import { COLORI, fondale, nastro } from '../comune/fondale.js';
import qrcode from '../comune/qrcode.js';
import { Canzone, Lettore, picchi } from './lettore.js';
import { scaricaInAnticipo, Suoni } from './suoni.js';
import { orologio } from './tempo.js';

const TRACCE = 5;
const COLONNE = 240;
const colore = (i) => `var(--t${i + 1})`;

const palco = $('#palco');
let stato = null;
let lettore = null; // nasce al primo clic: prima il browser non permette di suonare
let suoni = null; // la musica d'attesa e gli effetti
let vista = { chiave: null, traccia: -1, picchi: [] };
let spostando = null; // da 0 a 1 mentre si trascina

$('#vecchio').remove();
// Lo schermo non scorre mai: nemmeno se il browser vuole inseguire un pulsante, o qualcosa che esce
// dai bordi.
document.addEventListener('scroll', ({ target }) => {
  const x = target === document ? document.scrollingElement : target;
  if (x && (x.scrollTop || x.scrollLeft)) x.scrollTop = x.scrollLeft = 0;
}, true);
if (TV) document.documentElement.classList.add('tv');

// --- Entrare -------------------------------------------------------------------------------

// Lo schermo si riconosce da un gettone, che riceve la prima volta: così ritrova la sua partita.
const finestra = Math.random().toString(36).slice(2, 10);
let gettone = ricordi.leggi('schermo');
let pass = null;
let apertura = 0;
let sito = location.origin; // l'indirizzo da mettere nei codici

async function apri() {
  const mia = ++apertura;
  for (let guasti = 0; mia === apertura; ) {
    let r;
    try {
      r = await chiedi({ f: 'apri', gettone }, { pazienza: 20_000 });
      if (r.errore) throw Object.assign(new Error(r.errore), { suo: true });
    } catch (errore) {
      if (++guasti > 1) mostraAvviso(errore.suo ? errore.message : 'Internet non risponde: riparto da solo appena torna.');
      await new Promise((x) => setTimeout(x, Math.min(6000, 700 * 2 ** guasti)));
      continue;
    }
    if (mia !== apertura) return;
    const [m] = r.m ?? [];
    nascondiAvviso();
    if (m?.casa) sito = m.casa;
    if (m?.tipo === 'manca') return mostraMancanze(m.cose);
    if (m?.tipo !== 'aperto') return mostraAvviso(m?.testo ?? 'Il gioco non si apre.', 'Riprova', apri);
    ({ gettone, pass } = m);
    qui.stanza = m.stanza;
    ricordi.scrivi('schermo', gettone);
    $('#accendi').title = m.fase === 'lobby' ? 'Apri la lobby' : 'Riprendi la partita';
    $('#accendi').setAttribute('aria-label', $('#accendi').title);
    $('#accendi').hidden = false;
    if (TV && !lettore) $('#accendi').focus(); // dal telecomando basta premere OK
    scaricaInAnticipo();
    if (lettore) entra();
    return;
  }
}

function mostraMancanze(cose) {
  $('#sipario').classList.add('ferma');
  $('.avvio').hidden = true;
  $('#mancanze').hidden = false;
  componiInsegna();
  $('#mancanze ul').replaceChildren(...cose.map((c) => crea('li', {}, c)));
}

let interrotta = false; // la rete è caduta mentre la musica suonava
const gioco = collega('schermo', {
  chi: () => ({ gettone, pass, stanza: qui.stanza, finestra }),
  calma,
  messaggio(m) {
    if (m.tipo === 'stato') applica(m.stato);
    if (m.tipo === 'errore') mostraAvviso(m.testo, 'Ho capito', nascondiAvviso);
    if (m.tipo === 'chiusa') {
      // La stanza è scaduta: se ne apre una nuova.
      gioco.ferma();
      gioco.dimentica();
      apri();
    }
    if (m.tipo === 'altrove') {
      tutorial.spegni();
      lettore?.zitto();
      suoni?.silenzio();
      tempo.via();
      vista = { chiave: null, traccia: -1, picchi: [] };
      mostraAvviso('Il gioco è aperto in un\'altra finestra.', 'Usa questa', () => gioco.manda('suona'));
    }
  },
  aperto() {
    clearTimeout(gioco.spento);
    nascondiAvviso();
    if (interrotta) lettore.suona(); // da dov'era
    interrotta = false;
  },
  chiuso() {
    clearTimeout(gioco.spento);
    gioco.spento = setTimeout(() => {
      interrotta = !!lettore?.inCorso;
      lettore?.ferma();
      mostraAvviso('Internet non risponde: riparto da solo appena torna.');
    }, 2500);
  },
});
// Prima si dice che adesso suona questa finestra, e solo dopo ci si mette in ascolto: se no per un
// attimo arriverebbe la notizia, già vecchia, che il gioco è aperto in un'altra.
function entra() {
  gioco.manda('suona');
  gioco.fatto().then(() => gioco.parti());
}

// Chi chiude la pagina lo dice, così nessun telefono finisce in una lobby che non si vede più.
addEventListener('pagehide', () => lettore && gioco.saluta('lascia'));

// Una lobby vuota dimenticata accesa consuma per niente: dopo un po' si controlla più di rado, e
// dopo due ore si torna alla schermata iniziale.
let ultimaNovita = Date.now();
function calma() {
  if (stato?.fase !== 'lobby' || stato.giocatori.length) return 0;
  const ferma = Date.now() - ultimaNovita;
  if (ferma > 2 * 3600_000) location.reload();
  if (ferma < 20 * 60_000) return 0;
  suoni?.silenzio();
  return 5000;
}

// --- Stato ---------------------------------------------------------------------------------

function applica(nuovo) {
  stato = nuovo;
  ultimaNovita = Date.now();
  nascondiAvviso();
  if (!lettore) return;

  const faseDiPrima = palco.dataset.fase;
  if (nuovo.fase !== faseDiPrima) {
    const daTutorial = tutorial.spegni();
    if (!trionfo.via()) congeda(daTutorial ? 'tutorial' : faseDiPrima);
    cambiaScena(faseDiPrima, nuovo.fase);
  }
  palco.dataset.fase = nuovo.fase;
  tutorial.inLobby(nuovo.fase === 'lobby');
  if (nuovo.turno) $('#numero').textContent = `Canzone ${nuovo.turno.numero} di ${nuovo.turno.totale}`;
  $('#regola').hidden = nuovo.conIndizi;
  suoni.aggiungi('tempo');
  if (nuovo.fase === 'gioco') tempo.segui(nuovo.turno, nuovo.tempo);
  else if (nuovo.fase !== 'lobby') tempo.via();

  if (nuovo.fase === 'gioco') {
    seguiTurno(nuovo.turno);
    disegnaSala();
  } else if (nuovo.fase === 'rivelazione') {
    if (faseDiPrima !== 'rivelazione') svela();
  } else {
    lettore.zitto();
    cresce();
    $('#fasce').classList.remove('annuncia', 'scopre');
    vista = { chiave: null, traccia: -1, picchi: [] };
    pacchi.clear();
    if (nuovo.fase === 'lobby') disegnaLobby();
    // Le righe aspettano che la canzone svelata sia uscita di scena.
    if (nuovo.fase === 'classifica' && faseDiPrima !== 'classifica') disegnaClassifica();
  }
  const b = $('#prosegui');
  b.textContent = nuovo.fase === 'gioco' ? 'Salta la traccia' : nuovo.svelata?.ultima ? 'Vai alla classifica' : 'Prossima canzone';
  b.disabled = nuovo.fase === 'gioco' && !!nuovo.turno.cambio;
  eseguiComandi(nuovo.musica);
}

// I comandi che l'host dà alla musica dal telefono arrivano numerati: si fanno solo quelli nuovi.
let ultimoComando = null;
function eseguiComandi(comandi) {
  const ultimo = comandi.length ? comandi[comandi.length - 1].n : 0;
  if (ultimoComando != null) for (const c of comandi) if (c.n > ultimoComando) comando(c.azione);
  ultimoComando = ultimo;
}

// --- Lo sfondo -----------------------------------------------------------------------------

const sfondo = fondale($('#fondale'), { tinte: true });
const sfondoSipario = fondale($('#sfondo-sipario'));
$('#sfondo-sipario').classList.add('respira');
sfondoSipario.accendi(5);

function cambiaScena(prima, dopo) {
  suoni.annulla();
  ballerini = [];
  if (dopo !== 'lobby' && dopo !== 'classifica') suoni.silenzio();
  if (prima === 'lobby') delete $('#lobby').dataset.aperta;
  if (prima === 'spento') tuffo(dopo);
  else if (dopo !== 'rivelazione') suoni.suona('via', { forza: 0.8 });
  // Fuori dalla lobby le corsie sono tutte accese: in lobby se ne accende una per giocatore.
  if (dopo !== 'lobby') sfondo.accendi(5);
  // Quando la canzone si svela le corsie prendono il posto delle fasce, con lo stesso colore.
  sfondo.tingi(dopo === 'rivelazione', prima === 'gioco' ? vista.traccia + 1 : 0);
  if (dopo === 'classifica') setTimeout(() => stato.fase === 'classifica' && suoni.attesa(5, 0.55), attesaClassifica() * 1000);
}

// Tutto salta a tempo: in lobby con la musica d'attesa, una traccia ciascuna, e quando la canzone è
// svelata con lei, dai bassi agli acuti. Le corsie, il nome del gioco, le barre ai lati del
// manifesto, e la riga di ogni giocatore con la traccia che ha portato.
const VERSO = [-1, 1, -0.8, 1, -0.9];
const barre = COLORI.map((c, i) => crea('i', { stile: { '--i': i, '--c': c } }));
$('.manifesto .fianchi').append(...barre);
const suaTraccia = (i) => (i + 1) % TRACCE; // la batteria c'è già: il primo che entra porta la seconda
let ballerini = []; // le righe che ballano: { traccia, onda, faccia }
const colpi = [0, 0, 0, 0, 0]; // una spinta in più quando entra qualcuno
let ultimoSalto = 0;
function anima(adesso) {
  if (calmo.matches || adesso - ultimoSalto < (fatica > 40 ? 80 : 30)) return;
  ultimoSalto = adesso;
  const forze = stato.fase === 'rivelazione' ? lettore.bande() : suoni.livelli();
  for (let i = 0; i < TRACCE; i++) {
    const respiro = 0.3 + 0.09 * Math.sin(adesso / 900 + i * 1.7);
    sfondo.forza(i, Math.max(respiro, 0.24 + 0.76 * forze[i]));
    if (stato.fase === 'lobby') {
      colpi[i] *= 0.86;
      barre[i].style.transform = `scaleX(${(1.05 + 0.12 * respiro + 0.62 * Math.max(forze[i], colpi[i])).toFixed(3)})`;
    }
    const fette = stato.fase === 'lobby' ? nomeGioco : stato.fase === 'classifica' ? nomeClassifica : null;
    if (fette) fette[i].style.transform = `translateX(${(forze[i] * VERSO[i] * 0.15).toFixed(3)}em)`;
  }
  if (palco.classList.contains('leggera')) return;
  for (const { traccia, onda, faccia } of ballerini) {
    const f = forze[traccia];
    if (onda) onda.style.transform = `scaleY(${(0.35 + 0.65 * f).toFixed(3)})`;
    if (faccia) faccia.style.transform = `scale(${(1 + 0.13 * f).toFixed(3)}) rotate(${(f * VERSO[traccia] * 7).toFixed(1)}deg)`;
  }
}
const ondaScura = (i) => crea('div', { classe: 'molla', 'aria-hidden': 'true' }, nastro(i, '#07261f'));
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
function coriandoli({ quanti, ...come }) {
  if (palco.classList.contains('leggera')) quanti = Math.ceil(quanti / 3);
  lancia({ dove: palco, fitto: 0.5, lato: 1.5 * u(), quanti, ...come });
}

// La schermata vecchia resta un attimo in scena, tagliata in cinque strisce che scivolano via.
const PIANI = { lobby: '#lobby', tutorial: '#cinema', rivelazione: '#svelata', classifica: '#classifica' };
function congeda(fase) {
  $('#strisce')?.remove();
  if (!PIANI[fase]) return;
  const strisce = crea('div', { id: 'strisce', 'aria-hidden': 'true' },
    COLORI.map((c, i) => crea('div', { stile: { '--i': i, '--c': c } }, crea('div', { classe: 'ritaglio' }, crea('div', { classe: 'foto' }, sfondo.copia(), fotografa($(PIANI[fase])))))));
  // Dopo le schermate vere, che così restano le prime a rispondere ai loro nomi, e sotto le fasce.
  $('#fasce').before(strisce);
  strisce.lastChild.addEventListener('animationend', () => strisce.remove());
}

// Una copia pronta all'istante: le immagini clonate comparirebbero un attimo dopo, i disegni no.
function fotografa(piano) {
  const copia = piano.cloneNode(true);
  const vere = piano.querySelectorAll('img, canvas');
  copia.querySelectorAll('img, canvas').forEach((x, i) => {
    const vera = vere[i];
    const tela = crea('canvas', { classe: x.className, width: vera.naturalWidth || vera.width, height: vera.naturalHeight || vera.height });
    try {
      tela.getContext('2d').drawImage(vera, 0, 0, tela.width, tela.height);
      x.replaceWith(tela);
    } catch {
      // immagine non ancora arrivata: resta il clone
    }
  });
  // Quello che girava o scorreva resta dov'era.
  const mosse = piano.querySelectorAll('.solchi, .nastro');
  copia.querySelectorAll('.solchi, .nastro').forEach((x, i) => (x.style.transform = getComputedStyle(mosse[i]).transform));
  return copia;
}

// --- Avvio ---------------------------------------------------------------------------------

$('#nome-gioco').append(logo());
$('#classifica h2').append(logo('Classifica'));
const nomeGioco = document.querySelectorAll('#nome-gioco .logo > span');
const nomeClassifica = document.querySelectorAll('#classifica h2 .logo > span');
const insegna = [logoVivo('Sotto'), logoVivo('traccia')];
$('#insegna').append(...insegna);
$('#disco').append(disco({ lato: 760 }));
const piatto = disco({ lato: 1000, foro: false });
$('#piatto').append(piatto);
$('#liberi').append(...COLORI.map((_, i) => crea('div', {}, nastro(i, '#0c3b34'))));
$('#accendi').append(icona('suona'));
$('#intero').append(icona('intero'));
$('#volume').prepend(icona('volume'));
for (const b of document.querySelectorAll('#trasporto button')) {
  b.append(icona(b.dataset.azione));
  b.addEventListener('click', () => comando(b.dataset.azione));
}

$('#accendi').addEventListener('click', async () => {
  if (lettore) return;
  lettore = new Lettore();
  lettore.siFerma = segnalaPausa;
  lettore.volume(volume.valueAsNumber);
  suoni = new Suoni(lettore);
  suoni.accendi(conSuoni);
  suoni.suonaAppenaPuoi('apri');
  allinea();
  if (TV && !aTutto()) schermoIntero();
  entra();
  tieniAcceso();
  await lettore.ctx.resume();
  requestAnimationFrame(fotogramma);
});

// Le strisce del nome ondeggiano: da dove si trovano in questo istante vanno ad allinearsi.
function allinea() {
  const strisce = [...document.querySelectorAll('#insegna .logo > span')];
  for (const x of strisce) x.style.transform = getComputedStyle(x).transform;
  for (const x of insegna) x.classList.remove('arriva');
  $('#insegna').getBoundingClientRect();
  for (const x of strisce) x.style.transform = 'none';
  $('#sipario').classList.add('acceso');
  // Il disco prende velocità, da dov'è.
  if (!calmo.matches && piatto.animate) {
    const da = getComputedStyle(piatto).transform;
    piatto.style.animation = 'none';
    piatto.animate([{ transform: `${da} rotate(0deg)` }, { transform: `${da} rotate(360deg)` }], { duration: 1500, iterations: Infinity });
  }
}

// Si entra nel disco: la sua etichetta riempie lo schermo di color panna, che poi si stringe e
// diventa il manifesto con il codice.
function tuffo(dopo) {
  suoni.suona('tuffo', { forza: 0.9 });
  const velo = $('#velo');
  setTimeout(() => {
    $('#sfondo-sipario').remove(); // fuori scena consumerebbero per niente
    piatto.remove();
    if (calmo.matches || !velo.animate) return;
    velo.style.visibility = 'visible';
    const svanisci = (ms) => (velo.animate([{ opacity: 1 }, { opacity: 0 }], ms).onfinish = () => velo.remove());
    if (dopo !== 'lobby') return void svanisci(420); // si riprende una partita lasciata a metà
    const { left, top, width, height } = $('.istruzioni').getBoundingClientRect();
    const stringe = velo.animate(
      [{ transform: 'none' }, { transform: `translate(${left}px, ${top}px) scale(${width / innerWidth}, ${height / innerHeight})` }],
      { duration: 620, easing: 'cubic-bezier(0.6, 0, 0.15, 1)', fill: 'forwards' });
    stringe.onfinish = () => {
      for (let i = 0; i < TRACCE; i++) colpi[i] = 1;
      svanisci(260);
    };
  }, 780);
}

// Musica d'attesa ed effetti si possono spegnere. Le canzoni da indovinare si sentono sempre.
let conSuoni = ricordi.leggi('suoni') !== 'no';
function mostraSuoni() {
  const b = $('#suoni');
  b.replaceChildren(icona(conSuoni ? 'volume' : 'muto'));
  b.title = conSuoni ? 'Spegni la musica d\'attesa e gli effetti' : 'Accendi la musica d\'attesa e gli effetti';
  b.setAttribute('aria-label', b.title);
}
mostraSuoni();
$('#suoni').addEventListener('click', () => {
  conSuoni = !conSuoni;
  ricordi.scrivi('suoni', conSuoni ? null : 'no');
  suoni?.accendi(conSuoni);
  mostraSuoni();
});

const volume = $('#volume input');
volume.value = ricordi.leggi('volume') ?? 0.85;
volume.addEventListener('input', () => {
  lettore?.volume(volume.valueAsNumber);
  ricordi.scrivi('volume', volume.value);
});

// Il computer non deve andare a dormire nel mezzo della serata.
async function tieniAcceso() {
  try {
    await navigator.wakeLock?.request('screen');
  } catch {
    // Non è permesso: pazienza.
  }
}
document.addEventListener('visibilitychange', () => !document.hidden && lettore && tieniAcceso());

// I browser vecchi hanno gli stessi comandi con un altro nome.
const aTutto = () => document.fullscreenElement ?? document.webkitFullscreenElement;
function schermoIntero() {
  const [chi, come] = aTutto() ? [document, ['exitFullscreen', 'webkitExitFullscreen']] : [document.documentElement, ['requestFullscreen', 'webkitRequestFullscreen']];
  try {
    chi[come.find((x) => chi[x])]?.()?.catch?.(() => {});
  } catch {
    // Non è permesso: pazienza.
  }
}
$('#intero').addEventListener('click', schermoIntero);

$('#prosegui').addEventListener('click', () => gioco.manda(stato.fase === 'gioco' ? 'salta' : 'prossima'));
$('#termina').addEventListener('click', () =>
  mostraAvviso('Terminare la partita? I punti si azzerano e si torna tutti in lobby.', 'Termina la partita', () => {
    nascondiAvviso();
    gioco.manda('lobby');
  }, 'Continua a giocare'),
);

function mostraAvviso(testo, bottone, azione, annulla) {
  const a = $('#avviso');
  a.replaceChildren(crea('p', {}, testo));
  if (bottone) a.append(crea('button', { type: 'button', onclick: azione }, bottone));
  if (annulla) a.append(crea('button', { type: 'button', onclick: nascondiAvviso, classe: 'secondario' }, annulla));
  a.hidden = false;
  a.querySelector('button')?.focus();
}
function nascondiAvviso() {
  $('#avviso').hidden = true;
}

// --- Musica --------------------------------------------------------------------------------

function comando(azione) {
  if (!lettore || !['gioco', 'rivelazione'].includes(stato?.fase)) return;
  if (azione === 'dacapo') lettore.vai(0);
  if (azione === 'indietro') lettore.vai(lettore.tempo - 5);
  if (azione === 'avanti') lettore.vai(lettore.tempo + 5);
  if (azione === 'suona') lettore.inCorso ? lettore.ferma() : lettore.suona();
  else suoni.suona(azione === 'avanti' ? 'avanza' : 'riavvolgi', { forza: 0.8 });
  segnalaPausa();
}

let inPausa = null;
let contata = null; // la traccia di cui il gioco sa già che sta suonando: serve solo a tempo
function segnalaPausa() {
  const ora = !lettore.inCorso;
  const { chiave, traccia } = vista;
  const questa = stato.tempo ? `${chiave}/${traccia}` : null;
  if (ora === inPausa && questa === contata) return;
  gioco.manda('riproduzione', { inPausa: ora, chiave, traccia });
  contata = questa;
  if (ora !== inPausa) {
    inPausa = ora;
    palco.classList.toggle('in-pausa', ora);
    const b = $('#trasporto [data-azione="suona"]');
    b.replaceChildren(icona(ora ? 'suona' : 'ferma'));
    b.title = `${ora ? 'Suona' : 'Pausa'} (barra spaziatrice)`;
    b.setAttribute('aria-label', ora ? 'Suona' : 'Pausa');
  }
}

// A tempo, i secondi cominciano a scorrere quando il gioco sa che la musica è partita. Se la notizia
// si perde per strada la si ripete.
setInterval(() => {
  const t = stato?.fase === 'gioco' && stato.turno;
  if (!t || !t.resta || t.cambio || !vista.pronta || vista.traccia !== t.traccia || !lettore.inCorso) return;
  contata = null;
  segnalaPausa();
}, 3000);

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (tutorial.aperto && tutorial.tasto(e)) return e.preventDefault();
  // Il volume si regola con destra e sinistra, il resto delle frecce porta altrove.
  const nelVolume = e.target === volume && /Left|Right/.test(e.key);
  if (TV && !nelVolume && conLeFrecce(e.key)) {
    suoni?.suona('tic');
    return e.preventDefault();
  }
  if (e.target.matches('input')) return;
  const azione = { ' ': 'suona', ArrowLeft: 'indietro', ArrowRight: 'avanti', Home: 'dacapo' }[e.key];
  if (azione && !e.target.matches('button, a')) {
    e.preventDefault();
    comando(azione);
  }
  if (e.key === 'f' || e.key === 'F') schermoIntero();
});

// Ogni fascia è anche la barra di scorrimento: si clicca o si trascina dove si vuole.
function rendiScorribile(zona) {
  const quota = (e) => {
    const r = zona.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  zona.addEventListener('pointerdown', (e) => {
    if (!lettore?.voci.length || e.button) return;
    zona.setPointerCapture(e.pointerId);
    spostando = quota(e);
  });
  zona.addEventListener('pointermove', (e) => {
    if (spostando != null && zona.hasPointerCapture(e.pointerId)) spostando = quota(e);
  });
  const lascia = (e) => {
    if (spostando == null) return;
    if (e.type === 'pointerup') lettore.vai(spostando * lettore.durata);
    spostando = null;
  };
  zona.addEventListener('pointerup', lascia);
  zona.addEventListener('pointercancel', lascia);
}
rendiScorribile($('#fasce'));
rendiScorribile($('#linea'));

// --- Le fasce ------------------------------------------------------------------------------

const testina = $('#testina');
const fasce = Array.from({ length: TRACCE }, (_, i) => {
  const base = crea('canvas');
  const sopra = crea('canvas');
  const passata = crea('div', { classe: 'passata' }, sopra);
  const nome = crea('b');
  const dettaglio = crea('small');
  const indizio = crea('p', { classe: 'indizio' });
  const cartello = [crea('span'), crea('b'), crea('span')];
  const nodo = crea('div', { classe: 'fascia', stile: { '--i': i, '--c': colore(i) } },
    crea('div', { classe: 'riposo' }, nastro(i, '#0c3b34')), crea('div', { classe: 'colore' }), crea('div', { classe: 'onda' }, base), passata, crea('div', { classe: 'lucido' }),
    crea('p', { classe: 'attesa' }, `Traccia ${i + 1}`), crea('p', { classe: 'nome' }, nome, dettaglio), indizio,
    crea('div', { classe: 'cartello', 'aria-hidden': 'true' }, crea('div', { classe: 'scia' }, nastro(i, '#07261f')), crea('p', {}, cartello)));
  testina.before(nodo);
  return { nodo, base, sopra, passata, nome, dettaglio, indizio, cartello, stretta: 60, larga: 150 };
});

// Il cartello prima della canzone: "Canzone 2 di 5", con il numero alto quanto lo schermo. Resta lì
// finché la musica non è pronta.
function annuncia(t) {
  fasce.forEach(({ cartello: [prima, numero, dopo] }, i) => {
    // Le parole stanno tutte nella fascia di mezzo.
    prima.textContent = i === 2 ? 'Canzone' : '';
    numero.textContent = t.numero;
    dopo.textContent = i === 2 ? `di ${t.totale}` : '';
  });
  // Il numero può avere una cifra o due, e le parole si prendono quello che resta.
  const numero = allarga(fasce[2].cartello[1], 34 * u(), 50, 112);
  const resta = (innerWidth - fasce[2].cartello[1].offsetWidth) / 2 - 5.4 * u();
  const parole = Math.min(allarga(fasce[2].cartello[0], resta), allarga(fasce[2].cartello[2], resta), 118);
  for (const { cartello: [prima, cifre, dopo] } of fasce) {
    cifre.style.fontStretch = `${numero}%`;
    prima.style.fontStretch = dopo.style.fontStretch = `${parole}%`;
  }
  $('#fasce').classList.remove('scopre');
  $('#fasce').classList.add('annuncia');
  suoni.suona('cartello', { forza: 0.9, fra: 0.98 });
}
function scopri() {
  if (!$('#fasce').classList.contains('annuncia')) return;
  $('#fasce').classList.remove('annuncia');
  $('#fasce').classList.add('scopre');
  suoni.suona('scopre', { forza: 0.7 });
}

// Le cinque tracce arrivano in un file solo. Quelle della canzone dopo si scaricano già mentre si
// guarda quella appena svelata, così la musica parte subito.
const pacchi = new Map();
function pacco(chiave) {
  if (!pacchi.has(chiave)) {
    const arrivo = fetch(file('tracce', { s: qui.stanza, t: chiave })).then(async (r) => {
      if (!r.ok) throw new Error(`Audio non trovato (${r.status})`);
      const pesi = r.headers.get('X-Pesi').split(',').map(Number);
      const tutto = await r.arrayBuffer();
      let da = 0;
      return pesi.map((n) => tutto.slice(da, (da += n)));
    });
    arrivo.catch(() => pacchi.delete(chiave));
    pacchi.set(chiave, arrivo);
  }
  return pacchi.get(chiave);
}
const inFila = async (cose, fai) => {
  const fatte = [];
  for (const x of cose) fatte.push(await fai(x)); // una alla volta: su una TV la memoria è poca
  return fatte;
};

async function seguiTurno(t) {
  if (vista.chiave !== t.chiave) {
    vista = { chiave: t.chiave, traccia: -1, picchi: [] };
    const { chiave } = vista;
    for (const f of fasce) f.nodo.classList.remove('accesa', 'arriva');
    $('#fasce').classList.add('muta');
    lettore.zitto();
    originale = null;
    $('#tempo').textContent = ultimoTempo = ''; // era quello della canzone di prima
    annuncia(t);
    try {
      // La musica parte dopo il cartello.
      const [buffer] = await Promise.all([
        pacco(chiave).then((tracce) => inFila(tracce, (x) => lettore.decodifica(x))),
        new Promise((r) => setTimeout(r, calmo.matches ? 300 : 1850)),
      ]);
      pacchi.delete(chiave);
      if (vista.chiave !== chiave) return;
      lettore.carica(buffer);
      vista.picchi = buffer.map((b) => picchi(b, COLONNE));
      disegnaOnde();
      scopri();
      if (!calmo.matches) await new Promise((r) => setTimeout(r, 380));
      if (vista.chiave !== chiave) return;
      vista.pronta = true;
    } catch (errore) {
      console.error(errore);
      if (vista.chiave !== chiave) return;
      scopri();
      vista.chiave = null;
      return mostraAvviso('Non riesco a far partire questa canzone.', 'Riprova', () => applica(stato));
    }
    if (stato.fase !== 'gioco') return;
    t = stato.turno;
    if (!lettore.acceso) await lettore.ctx.resume();
  }
  if (!vista.pronta) return;

  if (vista.traccia !== t.traccia) {
    vista.traccia = t.traccia;
    t.tracce.forEach((traccia, i) => scrivi(fasce[i], traccia, t.indizi.find((x) => x.traccia === i)?.testo ?? ''));
    $('#fasce').classList.remove('muta');
    cresce();
    if (t.traccia) suoni.suona('traccia', { forza: 0.7 });
    // Si riascolta dall'inizio con lo strumento in più.
    lettore.accendi(t.traccia + 1, t.livelli[t.traccia]);
    lettore.suona(0);
    segnalaPausa();
  }
  fasce.forEach((f, i) => f.nodo.classList.toggle('arriva', t.cambio === 'traccia' && i === t.traccia + 1));
  lettore.sussurra(!!t.cambio);
  if (t.cambio && !(t.scaduto && t.cambio === 'traccia')) cresce(t.cambio);
  if (t.cambio === 'rivelazione') scaricaOriginale(t.chiave);
}

// Tra una traccia e l'altra un soffio che cresce, e si interrompe quando la nuova si accende. Prima
// della rivelazione, un rullo di tamburi.
let soffio = null;
function cresce(cambio = null) {
  if (cambio && !soffio) soffio = cambio === 'rivelazione' ? suoni.suona('rullo', { forza: 0.8 }) : suoni.suona('cresce', { forza: 0.55 });
  if (!cambio && soffio) {
    soffio.sfuma(0.12);
    soffio = null;
  }
}

// La canzone vera, tutta. Il pezzo che si è appena giocato si scarica appena si sa che sta per
// essere svelata, il resto man mano che serve.
let originale = null;
function scaricaOriginale(chiave) {
  if (originale?.chiave !== chiave) {
    const scarica = async (da, per) => {
      for (let volta = 0; ; volta++) {
        try {
          const r = await fetch(file('svelata', { s: qui.stanza, t: chiave, per: per.toFixed(3), ...(da != null && { da: da.toFixed(5) }) }));
          if (!r.ok) throw new Error(`Audio non trovato (${r.status})`);
          return { ...JSON.parse(r.headers.get('X-Tratto')), byte: await r.arrayBuffer() };
        } catch (errore) {
          if (volta > 3 || stato.turno?.chiave !== chiave) throw errore;
          await new Promise((r) => setTimeout(r, 400 * 2 ** volta));
        }
      }
    };
    const arrivo = new Canzone(scarica, (byte) => lettore.decodifica(byte)).apri();
    originale = { chiave, arrivo };
    arrivo.catch(() => originale?.chiave === chiave && (originale = null));
  }
  return originale.arrivo;
}

function scrivi(f, { nome, dettaglio }, indizio) {
  if (f.nodo.classList.contains('accesa') && f.nome.textContent === nome) return;
  f.nome.textContent = nome;
  f.dettaglio.textContent = dettaglio ?? '';
  f.indizio.replaceChildren(...(indizio ? [crea('span', {}, 'Indizio: '), indizio] : []));
  misuraNome(f);
  f.nodo.classList.remove('arriva');
  f.nodo.classList.add('accesa');
}

const u = () => Math.min(innerWidth / 100, innerHeight / 56.25);
const misuraSchermo = () => document.documentElement.style.setProperty('--u', `${u()}px`);
misuraSchermo();

// Quanto si può allargare il nome dello strumento senza finire addosso all'indizio.
function misuraNome(f) {
  const spazio = (f.indizio.textContent ? 44 : 62) * u();
  f.larga = allarga(f.nome, spazio);
  f.stretta = Math.max(50, f.larga * 0.55);
  let corpo = 2.1;
  const stringi = () => (f.indizio.style.fontSize = `calc(${corpo} * var(--u))`);
  stringi();
  while (corpo > 1.2 && f.indizio.scrollHeight > f.indizio.clientHeight + 1) {
    corpo -= 0.1;
    stringi();
  }
}

// Trova la larghezza del carattere (da 50 a 150) che fa stare il testo nello spazio dato.
function allarga(nodo, spazio, minima = 50, massima = 150) {
  // Le strisce del nome del gioco possono essere in giro per lo schermo: si misura quella nascosta.
  const misura = $('.misura', nodo);
  const prova = (w) => {
    nodo.style.fontStretch = `${w}%`;
    // scrollWidth: un nome già tagliato con i puntini occupa meno di quanto vorrebbe.
    return misura ? misura.offsetWidth : Math.max(nodo.getBoundingClientRect().width, nodo.scrollWidth);
  };
  if (prova(massima) <= spazio) return massima;
  let a = minima;
  let b = massima;
  while (b - a > 1) {
    const m = (a + b) / 2;
    if (prova(m) <= spazio) a = m;
    else b = m;
  }
  prova(a);
  return a;
}

// I secondi per indovinare, quando l'host li mette.
const tempo = orologio({ ora: () => gioco.ora(), suona: (...x) => suoni.suona(...x), allarga, u });

function disegnaOnde() {
  const { width, height } = $('#fasce .fascia').getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio);
  fasce.forEach((f, i) => {
    const v = vista.picchi[i];
    if (!v) return;
    for (const [tela, forza] of [[f.base, 0.17], [f.sopra, 0.42]]) {
      tela.width = Math.round(width * dpr);
      tela.height = Math.round(height * dpr);
      const c = tela.getContext('2d');
      c.fillStyle = `rgba(7, 38, 31, ${forza})`;
      const passo = tela.width / COLONNE;
      for (let k = 0; k < COLONNE; k++) {
        const h = Math.max(2 * dpr, v[k] * tela.height * 0.92);
        c.fillRect(k * passo + passo * 0.17, (tela.height - h) / 2, passo * 0.66, h);
      }
    }
  });
}

// I nomi degli strumenti si allargano con la musica: su una TV lenta si aggiornano meno spesso.
let ultimoFotogramma = 0;
let fatica = 16;
let affaticata = 0; // l'ultima volta che andava bene
let conta = 0;

let ultimoTempo = '';
function fotogramma(adesso) {
  requestAnimationFrame(fotogramma);
  if (!stato) return;
  if (tutorial.aperto) {
    ultimoFotogramma = 0; // c'è il video: sotto sta tutto fermo
    affaticata = adesso;
    return;
  }
  if (ultimoFotogramma && adesso - ultimoFotogramma < 500) fatica += (adesso - ultimoFotogramma - fatica) * 0.05;
  ultimoFotogramma = adesso;
  // Una TV che non ce la fa a muovere tutto tiene fermo lo sfondo. Non basta un inciampo mentre
  // carica qualcosa: deve far fatica per tre secondi di fila.
  if (fatica < 55) affaticata = adesso;
  else if (adesso - affaticata > 3000) palco.classList.add('leggera');
  if (stato.fase !== 'gioco') anima(adesso);
  if (!['gioco', 'rivelazione'].includes(stato.fase)) return;
  const allargali = ++conta % (fatica > 60 ? 6 : fatica > 30 ? 3 : 1) === 0;
  const lunga = lettore.durata || 1;
  const p = spostando ?? lettore.tempo / lunga;
  if (stato.fase === 'gioco') {
    if (!vista.pronta) return;
    testina.style.transform = `translateX(${p * innerWidth}px)`;
    for (let i = 0; i <= vista.traccia; i++) {
      const f = fasce[i];
      f.passata.style.transform = `translateX(${(p - 1) * 100}%)`;
      f.sopra.style.transform = `translateX(${(1 - p) * 100}%)`;
      if (allargali) f.nome.style.fontStretch = `${(f.stretta + (f.larga - f.stretta) * lettore.misura(i)).toFixed(1)}%`;
    }
  } else {
    $('#linea').style.setProperty('--p', p);
  }
  const testo = `${minuti(p * lunga)} / ${minuti(lunga)}`;
  if (testo !== ultimoTempo) {
    ultimoTempo = testo;
    $('#tempo').textContent = testo;
    for (const s of [testina, $('#linea')]) {
      s.setAttribute('aria-valuemax', Math.round(lunga));
      s.setAttribute('aria-valuenow', Math.round(p * lunga));
      s.setAttribute('aria-valuetext', testo);
    }
  }
}

addEventListener('resize', () => {
  misuraSchermo();
  componiInsegna();
  misuraSala();
  if (vista.pronta && stato.fase === 'gioco') {
    disegnaOnde();
    fasce.slice(0, vista.traccia + 1).forEach(misuraNome);
  }
  if (stato?.fase === 'rivelazione') adattaScheda();
  if (stato?.fase === 'lobby' && lettore) disegnaLobby();
});

// --- Chi ha risposto -----------------------------------------------------------------------

// Di più in fila non ci stanno: se siete in tanti il decimo posto conta quelli che restano.
const POSTI = 10;
const inSala = new Map();
const resto = crea('li', { classe: 'resto', hidden: true }, crea('div', { classe: 'tondo' }, crea('b')));
$('#sala ul').append(resto);

// Quanto spazio tocca a ognuno, e quanto grandi vengono il ritratto e il nome.
function misuraSala() {
  const lista = $('#sala ul');
  const n = Number(lista.style.getPropertyValue('--n')) || 1;
  const posto = Math.min($('#sala').clientWidth / n, 9 * u());
  const lato = Math.min(posto - 1.2 * u(), 4.4 * u());
  lista.style.setProperty('--posto', `${posto}px`);
  lista.style.setProperty('--lato', `${lato}px`);
  lista.style.setProperty('--nomino', `${Math.max(1.05 * u(), Math.min(lato * 0.34, 1.4 * u()))}px`);
}

// Il gioco manda i giocatori già in ordine: qui a ognuno si dice solo il suo posto, e ci scivola.
function disegnaSala() {
  const { giocatori, turno } = stato;
  const lista = $('#sala ul');
  const inVista = giocatori.length < POSTI ? giocatori.length : POSTI - 1;
  // A canzone nuova la fila ricompare già in ordine.
  const nuova = lista.dataset.turno !== turno.chiave;
  lista.dataset.turno = turno.chiave;
  lista.classList.toggle('subito', nuova);
  lista.style.setProperty('--n', Math.min(giocatori.length, POSTI));
  misuraSala();
  for (const [id, nodo] of inSala) {
    if (!giocatori.some((g) => g.id === id)) {
      nodo.remove();
      inSala.delete(id);
    }
  }
  const COSA = { indovinata: 'l\'ha indovinata', risposto: 'ha risposto', passato: 'ha passato', pensa: 'sta pensando', scaduto: 'non ha risposto in tempo', aspetta: 'gioca dalla prossima canzone' };
  giocatori.forEach((g, i) => {
    let nodo = inSala.get(g.id);
    if (!nodo) {
      nodo = crea('li', {}, crea('div', { classe: 'tondo' }, ritratto(g)), crea('span', {}, g.nome));
      inSala.set(g.id, nodo);
      resto.before(nodo);
    }
    const foto = volto(g);
    const img = $('.ritratto', nodo);
    if (img.getAttribute('src') !== foto) img.src = foto;
    nodo.style.setProperty('--i', Math.min(i, POSTI - 1));
    nodo.classList.toggle('dietro', i >= inVista);
    nodo.dataset.collegato = g.collegato;
    nodo.classList.toggle('scrive', !!g.scrive);
    nodo.title = `${g.nome} ${g.scrive ? 'sta scrivendo' : COSA[g.stato]}${g.collegato ? '' : ', ma il telefono è scollegato'}`;
    if (nodo.dataset.stato !== g.stato) {
      if (!nuova && nodo.dataset.stato === 'pensa') haRisposto(g.stato, i < inVista ? nodo : resto);
      nodo.dataset.stato = g.stato;
      $('.segno', nodo)?.remove();
      const quale = { indovinata: 'giusto', scaduto: 'orologio' }[g.stato];
      if (quale) {
        const segno = icona(quale);
        segno.setAttribute('class', `segno ${quale}`);
        $('.tondo', nodo).append(segno);
      }
    }
  });
  const dietro = giocatori.slice(inVista);
  resto.hidden = !dietro.length;
  resto.style.setProperty('--i', POSTI - 1);
  $('b', resto).textContent = `+${dietro.length}`;
  resto.title = dietro.map((g) => `${g.nome} ${COSA[g.stato]}`).join('\n');
  // Il contorno anche a lui, ma solo quando hanno risposto tutti quelli che conta.
  resto.dataset.stato = dietro.every((g) => ['indovinata', 'risposto', 'passato'].includes(g.stato)) ? 'risposto' : 'pensa';
  resto.classList.toggle('scrive', dietro.some((g) => g.scrive));
  if (nuova) {
    lista.getBoundingClientRect(); // il browser mette tutti a posto prima di riaccendere il movimento
    lista.classList.remove('subito');
  }
}

function haRisposto(come, nodo) {
  if (come === 'scaduto') return; // per lui suona la sveglia
  if (come !== 'indovinata') return void suoni.suona('risposta', { forza: 0.5, altezza: come === 'passato' ? -5 : 0 });
  suoni.suona('giusto', { forza: 0.8 });
  nodo.classList.add('esulta');
  setTimeout(() => nodo.classList.remove('esulta'), 1300);
  // Il pallino sta per scivolare in testa alla fila: i coriandoli partono da dove arriva.
  setTimeout(() => {
    const r = nodo.querySelector('.tondo').getBoundingClientRect();
    coriandoli({ da: [r.left + r.width / 2, r.top], quanti: 34, ventaglio: 110, spinta: 62 * u(), lato: 1.25 * u() });
  }, 420);
}

// --- Lobby ---------------------------------------------------------------------------------

const inLobby = new Map();

function disegnaLobby() {
  const { giocatori, massimo, impedimento, quante, conIndizi } = stato;

  const link = `${sito}/gioca?s=${qui.stanza}`;
  if ($('#qr').dataset.link !== link) {
    $('#qr').dataset.link = link;
    $('#qr').replaceChildren(disegnaQr(qrcode, link));
    const [dove, codice] = document.querySelectorAll('#a-mano strong');
    dove.textContent = `${sito.replace(/^https?:\/\//, '')}/gioca`;
    codice.textContent = qui.stanza;
  }

  const appenaAperta = $('#lobby').dataset.aperta !== 'si';
  $('#lobby').dataset.aperta = 'si';
  const n = giocatori.length;
  const [colonne, righe, corpo] = n <= 5 ? [1, 5, 3.6] : n <= 10 ? [2, 5, 2.35] : [2, 8, 2.1];
  const lista = $('#giocatori');
  lista.style.setProperty('--colonne', colonne);
  lista.style.setProperty('--righe', righe);
  lista.style.setProperty('--corpo', corpo);
  $('#liberi').hidden = colonne > 1;
  [...$('#liberi').children].forEach((x, i) => x.classList.toggle('preso', i < n && !!inLobby.get(giocatori[i].id)));
  // Il ritratto riempie la riga in altezza.
  const riga = (lista.clientHeight - (righe - 1) * 0.5 * u()) / righe;
  lista.style.setProperty('--tondo', `${Math.min(5.8 * u(), Math.min(riga, 9 * u()) - 1.3 * u())}px`);
  lista.classList.toggle('fitta', colonne > 1);
  lista.classList.toggle('bassa', righe > 5); // nella riga non c'è posto per due scritte, una sotto l'altra
  for (const [id, nodo] of inLobby) {
    if (!giocatori.some((g) => g.id === id)) {
      nodo.remove();
      inLobby.delete(id);
      if (!appenaAperta) suoni.suona('esce', { forza: 0.7 });
    }
  }
  // La musica d'attesa comincia con la batteria sola, e ogni giocatore che entra porta una traccia:
  // la sua riga ne ha il colore, e balla con lei.
  const strati = Math.min(TRACCE, giocatori.length + 1);
  if (!tutorial.aperto) suoni.attesa(strati);
  sfondo.accendi(strati);
  ballerini = [];
  giocatori.forEach((g, i) => {
    const traccia = suaTraccia(i);
    let nodo = inLobby.get(g.id);
    if (!nodo) {
      nodo = crea('li', {}, ondaScura(traccia), ritratto(g), crea('div', { classe: 'chi' }, crea('b', {}, g.nome)), crea('div', { classe: 'lucido' }));
      inLobby.set(g.id, nodo);
      if (!appenaAperta && !tutorial.aperto) festeggia(nodo, i);
    }
    if (lista.children[i] !== nodo) lista.insertBefore(nodo, lista.children[i] ?? null);
    const foto = volto(g);
    const img = $('.ritratto', nodo);
    if (img.getAttribute('src') !== foto) img.src = foto;
    nodo.style.setProperty('--c', colore(traccia));
    nodo.dataset.collegato = g.collegato;
    nodo.querySelector('span')?.remove();
    if (g.capo) $('.chi', nodo).append(crea('span', {}, 'Host'));
    const nome = nodo.querySelector('b');
    const spazio = nome.parentElement.clientWidth - 2 - (!g.capo ? 0 : colonne === 1 ? 6.4 * u() : righe > 5 ? 4.6 * u() : 0);
    // Prima si stringono le lettere, poi si rimpiccioliscono.
    for (let quanto = 1; quanto > 0.6; quanto -= 0.08) {
      nome.style.fontSize = quanto === 1 ? '' : `calc(${(corpo * quanto).toFixed(2)} * var(--u))`;
      if (allarga(nome, spazio, 55, 96) > 55 || nome.scrollWidth <= spazio) break;
    }
    ballerini.push({ traccia, onda: righe > 5 ? null : $('.molla', nodo), faccia: img });
  });
  $('#conta').textContent = n ? `In lobby: ${n} di ${massimo}` : 'In lobby';
  tempo.inLobby(stato.tempo, appenaAperta);
  $('#vuota').hidden = n > 0;

  const capo = giocatori.find((g) => g.capo);
  $('#fondo-lobby').classList.toggle('ferma', !!impedimento);
  $('#stato-lobby').replaceChildren(
    ...(impedimento ? [impedimento]
    : capo ? [crea('b', {}, `Si gioca con ${quante} canzoni${conIndizi ? '' : ', senza indizi'}`), `${capo.nome} avvia la partita dal suo telefono.`]
    : ['L\'host sceglierà quante canzoni giocare e avvierà la partita dal telefono.']));
}

// È entrato qualcuno: ognuno ha il suo suono, la sua corsia lampeggia e le barre schizzano fuori.
function festeggia(nodo, i) {
  const traccia = suaTraccia(i);
  suoni.suona(`firma-${(i % 8) + 1}`, { forza: 0.85, altezza: suoni.tono() }) ?? suoni.suona('entra', { forza: 0.8, altezza: suoni.nota(i) - 12 });
  sfondo.guizza(traccia);
  for (let k = 0; k < TRACCE; k++) colpi[k] = k === traccia ? 1.35 : 0.7;
  setTimeout(() => {
    if (stato.fase !== 'lobby' || !nodo.isConnected) return;
    const r = nodo.getBoundingClientRect();
    coriandoli({ da: [r.right, r.top + r.height / 2], quanti: 40, verso: 132, ventaglio: 84, spinta: 66 * u(), lato: 1.5 * u() }); // lontano dal codice
  }, 470);
}

// --- Il tutorial ---------------------------------------------------------------------------

// Una schermata in più, che dalla lobby va e viene come le altre, tagliata in cinque strisce. Mentre
// c'è lei la lobby tace e sta ferma. Il video sta nel sito, in pagine/schermo/tutorial.mp4: per
// cambiarlo si mette un altro file con lo stesso nome. Si chiude con il suo pulsante, con Esc o con il
// tasto indietro del telecomando; da sola quando il video finisce o la partita comincia.
const TUTORIAL = '/tutorial.mp4';
const tutorial = {
  aperto: false,

  prepara() {
    this.bottone = crea('button', { type: 'button', id: 'tutorial', hidden: true, onclick: () => (this.aperto ? this.chiudi() : this.apri()) });
    this.riquadro = crea('div', { classe: 'video' });
    this.scrivi();
    document.head.append(crea('style', {}, STILE_TUTORIAL));
    $('#suoni').before(this.bottone);
    $('#fasce').before(crea('section', { id: 'cinema', classe: 'piano', 'aria-label': 'Tutorial' }, crea('h2', {}, logo('Tutorial')), this.riquadro));
    addEventListener('popstate', () => this.chiudi());
  },
  inLobby(si) {
    this.bottone.hidden = !si;
  },
  scrivi() {
    this.bottone.replaceChildren(icona(this.aperto ? 'sbagliato' : 'suona'), this.aperto ? 'Chiudi' : 'Tutorial');
    this.bottone.title = this.aperto ? 'Torna alla lobby' : 'Guarda come si gioca';
  },

  apri() {
    if (stato?.fase !== 'lobby') return;
    this.aperto = true;
    this.scrivi();
    if (!TV) this.bottone.blur(); // la barra spaziatrice deve fermare il video, non chiuderlo
    congeda('lobby');
    palco.classList.add('con-tutorial');
    suoni.suona('via', { forza: 0.8 });
    suoni.silenzio();
    this.zitti = setTimeout(() => suoni.accendi(false), 1200); // chi entra adesso non copre la voce del video
    history.pushState('tutorial', ''); // così il tasto indietro del telecomando torna qui, e non esce dal gioco

    this.film = crea('video', {
      src: TUTORIAL,
      playsinline: true,
      preload: 'auto',
      'aria-label': 'Come si gioca a Sottotraccia',
      onplaying: () => this.parte(),
      onwaiting: () => this.aspetta(),
      onplay: () => this.segna(),
      onpause: () => this.segna(),
      ontimeupdate: () => this.segna(),
      onended: () => this.chiudi(),
      onerror: () => this.nonParte(),
    });
    this.barra = crea('i');
    this.tocco = crea('button', { type: 'button', classe: 'tocco', title: 'Ferma o fa ripartire il video', 'aria-label': 'Ferma o fa ripartire il video', onclick: () => this.alterna() }, icona('suona'));
    this.riquadro.replaceChildren(this.film, this.tocco, crea('div', { classe: 'corsa', onclick: (e) => this.tocca(e) }, this.barra));
    this.aspetta();
    this.dubbio = setTimeout(() => this.nonParte(), 15_000);
    this.riparti();
  },

  // Toglie il video. Dice se c'era: allora la schermata che se ne va è la sua, e non la lobby.
  spegni() {
    if (!this.aperto) return false;
    this.aperto = false;
    clearTimeout(this.dubbio);
    clearTimeout(this.zitti);
    this.film.pause();
    this.film.removeAttribute('src'); // smette anche di scaricarlo
    this.film.load();
    this.riquadro.replaceChildren();
    this.riquadro.classList.remove('fermo');
    palco.classList.remove('con-tutorial');
    this.scrivi();
    suoni.accendi(conSuoni);
    if (history.state === 'tutorial') history.back();
    return true;
  },
  chiudi() {
    if (!this.spegni()) return;
    congeda('tutorial');
    suoni.suona('via', { forza: 0.8 });
    disegnaLobby(); // e riparte la musica
  },

  riparti() {
    // Se il browser non vuole farlo partire da solo resta il pulsante in mezzo.
    this.film.play()?.catch((e) => this.aperto && e.name === 'NotAllowedError' && this.togli('.attesa'));
  },
  alterna() {
    if (this.film.paused) this.riparti();
    else this.film.pause();
  },
  // Dove si può andare: se il video non si può scorrere resta dov'è.
  vai(quando) {
    const { seekable, duration } = this.film;
    if (seekable.length && seekable.end(0) > 1) this.film.currentTime = Math.max(0, Math.min(quando, duration - 0.5));
  },
  tocca(e) {
    const r = e.currentTarget.getBoundingClientRect();
    this.vai(((e.clientX - r.left) / r.width) * this.film.duration);
  },

  togli(che) {
    this.riquadro.querySelectorAll(che).forEach((x) => x.remove());
  },
  aspetta() {
    if (!$('.attesa', this.riquadro)) this.film.after(crea('div', { classe: 'attesa' }, disco({ lato: 360 })));
  },
  parte() {
    if (!this.aperto) return;
    clearTimeout(this.dubbio);
    this.togli('.attesa, .ripiego');
    this.segna();
  },
  segna() {
    if (!this.aperto) return;
    const { paused, currentTime, duration } = this.film;
    this.riquadro.classList.toggle('fermo', paused && !$('.attesa', this.riquadro));
    this.barra.style.transform = `scaleX(${duration ? currentTime / duration : 0})`;
  },
  // Se la TV non riesce ad aprirlo, il video si guarda dal telefono.
  nonParte() {
    if (!this.aperto || $('.ripiego', this.riquadro)) return;
    this.togli('.attesa');
    this.riquadro.append(crea('div', { classe: 'ripiego' },
      disegnaQr(qrcode, sito + TUTORIAL),
      crea('p', {}, 'Qui il video non parte: inquadra il codice e guardalo dal telefono.')));
  },
  // Dice se il tasto era per lui.
  tasto({ key, target }) {
    const sulVideo = !TV || target === this.tocco; // sulle TV le frecce servono anche a girare tra i pulsanti
    if (key === 'Escape') this.chiudi();
    else if (key === ' ' || key === 'MediaPlayPause') this.alterna();
    else if (key === 'MediaPlay') this.riparti();
    else if (key === 'MediaPause') this.film.pause();
    else if (key === 'MediaFastForward' || (key === 'ArrowRight' && sulVideo)) this.vai(this.film.currentTime + 10);
    else if (key === 'MediaRewind' || (key === 'ArrowLeft' && sulVideo)) this.vai(this.film.currentTime - 10);
    else return false;
    return true;
  },
};
// Lo stile sta qui, e non in schermo.css, così per il tutorial basta questo file. Come lì, solo cose
// che capisce già Chrome 63.
const STILE_TUTORIAL = `
#testata #tutorial {
  padding: 0.28em 0.85em 0.28em 0.7em;
  background: var(--panna);
  color: var(--fondo);
  font-weight: 700 !important;
  white-space: nowrap;
}
#testata #tutorial:hover {
  background: #fff;
  text-decoration: none;
}
#tutorial svg {
  display: inline-block;
  width: 1.1em;
  height: 1.1em;
  margin-right: 0.35em;
  vertical-align: -0.17em;
}
/* Quelle vere: le copie dentro alle strisce seguono la loro strada. */
#palco[data-fase].con-tutorial > #cinema {
  visibility: visible;
}
#palco[data-fase].con-tutorial > #lobby {
  visibility: hidden;
  opacity: 0;
}
#palco.con-tutorial #suoni {
  visibility: hidden;
}
#palco[data-fase].con-tutorial #lobby .nastro,
#palco[data-fase].con-tutorial #fondale .nastro {
  animation-play-state: paused;
}
#cinema {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(6.7 * var(--u)) 0 calc(2.1 * var(--u));
}
#cinema h2 {
  position: absolute;
  top: calc(1.25 * var(--u));
  left: calc(4 * var(--u));
  font-size: calc(5.6 * var(--u));
  line-height: 0;
}
#cinema h2 .logo {
  font-stretch: 140%;
}
#cinema .video {
  position: relative;
  flex: none;
  width: calc(84 * var(--u));
  height: calc(47.25 * var(--u));
  background: var(--fondo);
  box-shadow: 0 0 0 calc(0.45 * var(--u)) var(--fondo);
}
#cinema video,
#cinema .tocco,
#cinema .ripiego {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
#cinema video {
  background: var(--fondo);
}
/* Il video intero è un pulsante: un tocco lo ferma, un altro lo fa ripartire. */
#cinema .tocco {
  display: flex;
  align-items: center;
  justify-content: center;
}
#cinema .tocco svg {
  width: calc(12 * var(--u));
  height: calc(12 * var(--u));
  padding: calc(3 * var(--u));
  background: var(--panna);
  color: var(--fondo);
  border-radius: 50%;
  visibility: hidden;
}
#cinema .fermo .tocco svg {
  visibility: visible;
}
/* A che punto è: cinque strisce sotto al video. Si può toccare per andare avanti o indietro. */
#cinema .corsa {
  position: absolute;
  top: calc(100% + 0.45 * var(--u));
  left: 0;
  width: 100%;
  height: calc(1.5 * var(--u));
  overflow: hidden;
  cursor: pointer;
}
#cinema .corsa i {
  display: block;
  height: calc(0.6 * var(--u));
  background: linear-gradient(var(--t1) 20%, var(--t2) 20%, var(--t2) 40%, var(--t3) 40%, var(--t3) 60%, var(--t4) 60%, var(--t4) 80%, var(--panna) 80%);
  transform: scaleX(0);
  transform-origin: 0 0;
  transition: transform 0.3s linear;
}
#cinema .attesa {
  position: absolute;
  top: calc(50% - 6 * var(--u));
  left: calc(50% - 6 * var(--u));
  width: calc(12 * var(--u));
  height: calc(12 * var(--u));
}
#cinema .attesa .solchi {
  animation-duration: 2s;
}
#cinema .ripiego {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--fondo);
  text-align: center;
}
#cinema .ripiego svg {
  width: calc(24 * var(--u));
  height: calc(24 * var(--u));
  padding: calc(1.8 * var(--u));
  background: var(--panna);
  color: var(--fondo);
}
#cinema .ripiego p {
  max-width: calc(52 * var(--u));
  margin-top: calc(2.4 * var(--u));
  font-size: calc(2.8 * var(--u));
  font-weight: 700;
  line-height: 1.3;
}
`;
tutorial.prepara();

// --- La canzone svelata --------------------------------------------------------------------

function svela() {
  const { svelata, turno } = stato;
  $('#titolo').textContent = svelata.titolo;
  $('#artista').textContent = svelata.artista;
  const ripiego = () => $('#copertina').replaceChildren(copertinaDisegnata(svelata.titolo));
  if (svelata.copertina) {
    const img = crea('img', { src: file('copertina', { s: qui.stanza, t: turno.chiave }), alt: `Copertina di ${svelata.titolo}`, onerror: ripiego });
    $('#copertina').replaceChildren(img);
  } else ripiego();

  const chi = $('#chi');
  chi.replaceChildren();
  if (svelata.indovinata.length) {
    chi.append(
      crea('p', {}, 'Chi l\'ha indovinata:'),
      crea('ol', {}, svelata.indovinata.map((g, i) =>
        crea('li', { stile: { '--i': Math.min(i, 8) } }, crea('b', {}, `${i + 1})`), ritratto(g), crea('em', {}, g.nome), crea('span', { stile: { '--c': colore(g.traccia) } }, turno.tracce[g.traccia].nome)))),
    );
  }
  const mancata = svelata.mancata.map((g) => g.nome);
  if (!svelata.indovinata.length) chi.append(crea('p', {}, 'Nessuno l\'ha indovinata.'));
  else if (mancata.length) chi.append(crea('p', {}, `${mancata.length > 1 ? 'Non l\'hanno' : 'Non l\'ha'} indovinata: ${elencoNomi(mancata)}.`));

  adattaScheda();
  affetta($('#titolo'), 450);
  cresce();
  const presa = svelata.indovinata.length;
  palco.classList.toggle('graffio', !presa);
  suoni.suona('svela', { forza: 0.9 });
  if (presa) {
    // Spari dagli angoli in basso, tanto più pieni quanti più l'hanno indovinata.
    const quanti = Math.min(90, 45 + 10 * presa);
    suoni.suona('coriandoli', { forza: 0.8, fra: 0.35 });
    suoni.suona('applausi', { forza: Math.min(0.8, 0.45 + 0.08 * presa), fra: 0.25 });
    for (let i = 0; i < Math.min(9, presa); i++) suoni.suona('spunta', { forza: 0.8, altezza: i, fra: 1 + i * 0.16 });
    setTimeout(() => {
      coriandoli({ da: [0, innerHeight], quanti, verso: 58, ventaglio: 38, spinta: 135 * u(), lato: 1.9 * u() });
      coriandoli({ da: [innerWidth, innerHeight], quanti, verso: 122, ventaglio: 38, spinta: 135 * u(), lato: 1.9 * u() });
    }, 350);
  } else suoni.suona('graffio', { forza: 0.85, fra: 0.3 });
  spostando = null;
  // La traccia resta sotto finché l'originale non è pronta.
  scaricaOriginale(turno.chiave).then((canzone) => {
    if (stato.fase !== 'rivelazione' || stato.turno.chiave !== turno.chiave) return;
    originale = null;
    // Si parte dal pezzo del gioco, ma ci si può spostare in tutta la canzone.
    lettore.caricaCanzone(canzone);
    lettore.accendi(1, svelata.livello, 0.06);
    lettore.suona(canzone.inizio);
    segnalaPausa();
  }, (errore) => {
    console.error(errore);
    if (stato.fase === 'rivelazione') lettore.zitto();
  });
  if (turno.dopo) pacco(turno.dopo).catch(() => {});
}

// Con tanti giocatori o un titolo lungo si stringe quello che serve, finché ci sta tutto. Ogni passo:
// quanto può essere alto il titolo, e se l'elenco è largo (0), fitto (1), su due colonne (2), con
// anche l'artista più piccolo (3). Quando sono più di otto le colonne ci sono da subito.
const IN_RIGA = [[21, 0], [21, 1], [15, 1], [10, 1], [6, 1]];
const IN_COLONNA = [[21, 2], [15, 2], [12, 2], [10, 2], [6, 2], [6, 3], [4, 3], [3, 3]];
function adattaScheda() {
  const scheda = $('.scheda');
  const righe = [...document.querySelectorAll('#chi li')];
  for (const [altezza, modo] of righe.length > 8 ? IN_COLONNA : [...IN_RIGA, ...IN_COLONNA]) {
    $('#chi').classList.toggle('fitta', modo > 0);
    $('#chi').classList.toggle('colonne', modo > 1);
    scheda.classList.toggle('stretta', modo > 2);
    adattaTitolo(altezza);
    if (scheda.offsetHeight <= $('#svelata').clientHeight) break;
  }
  // Un nome lungo accanto a uno strumento lungo: si rimpicciolisce solo quella riga.
  for (const riga of righe) {
    const nome = $('em', riga);
    for (let quanto = 1; quanto > 0.7; quanto -= 0.05) {
      riga.style.fontSize = quanto === 1 ? '' : `${quanto.toFixed(2)}em`;
      if (nome.scrollWidth <= nome.clientWidth) break;
    }
  }
}

// Il titolo più grande che ci sta, allargando il carattere fino a riempire la riga.
function adattaTitolo(altezza) {
  const t = $('#titolo');
  const spazioV = altezza * u();
  const spazioO = t.parentElement.clientWidth;
  for (let corpo = 11; corpo >= 2; corpo -= 0.5) {
    t.style.fontSize = `calc(${corpo} * var(--u))`;
    for (const w of [150, 125, 100, 80, 65]) {
      t.style.fontStretch = `${w}%`;
      if (t.scrollWidth <= spazioO + 1 && t.offsetHeight <= spazioV && !parolaSpezzata(t, spazioO)) return;
    }
  }
}
function parolaSpezzata(t, spazio) {
  const prova = crea('span', { stile: { position: 'absolute', visibility: 'hidden', 'white-space': 'nowrap' } });
  t.append(prova);
  const troppo = t.firstChild.textContent.split(/\s+/).some((p) => {
    prova.textContent = p;
    return prova.offsetWidth > spazio;
  });
  prova.remove();
  return troppo;
}

// Una scritta arriva a fette: ognuna è il pezzo che sta sopra una corsia, e scivola al suo posto da
// destra o da sinistra. dove: l'elemento con le corsie dentro. dopo: tra quanti millisecondi.
function affetta(nodo, dopo, dove = $('#fondale')) {
  nodo.parentElement.querySelectorAll('.fetta').forEach((x) => x.remove());
  if (calmo.matches || !nodo.animate) return;
  const r = nodo.getBoundingClientRect();
  const casa = nodo.offsetParent.getBoundingClientRect();
  const zona = dove.getBoundingClientRect();
  nodo.classList.add('a-fette');
  const fette = COLORI.map((_, i) => {
    const da = i ? zona.top + (zona.height * i) / TRACCE - r.top : -r.height;
    const a = i < TRACCE - 1 ? zona.top + (zona.height * (i + 1)) / TRACCE - r.top : 2 * r.height;
    if (a <= 0 || da >= r.height) return null;
    const copia = nodo.cloneNode(true);
    copia.classList.add('fetta');
    copia.classList.remove('a-fette');
    copia.setAttribute('aria-hidden', 'true');
    Object.assign(copia.style, { left: `${r.left - casa.left}px`, top: `${r.top - casa.top}px`, width: `${r.width}px`, clipPath: `inset(${da}px -200vw ${r.height - a}px -200vw)` });
    nodo.parentElement.append(copia);
    copia.mossa = copia.animate([{ transform: `translateX(${i % 2 ? 110 : -110}vw)` }, { transform: 'none' }], { duration: 720, delay: dopo + i * 70, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)', fill: 'backwards' });
    return copia;
  }).filter(Boolean);
  fette[fette.length - 1].mossa.onfinish = () => {
    nodo.classList.remove('a-fette');
    fette.forEach((x) => x.remove());
  };
}

// Senza copertina si disegna quella delle sue cinque tracce.
function copertinaDisegnata(titolo) {
  const tela = crea('canvas', { width: 800, height: 800, 'aria-hidden': 'true' });
  const c = tela.getContext('2d');
  const stile = getComputedStyle(document.documentElement);
  let seme = [...titolo].reduce((a, x) => (a * 31 + x.codePointAt(0)) >>> 0, 7);
  for (let i = 0; i < TRACCE; i++) {
    c.fillStyle = i === 4 ? '#fff8e8' : stile.getPropertyValue(`--t${i + 1}`);
    c.fillRect(0, i * 160, 800, 160);
    c.fillStyle = '#07261f';
    const v = vista.picchi[i];
    for (let k = 0; k < 40; k++) {
      seme = (seme * 1103515245 + 12345) >>> 0;
      const forza = v ? v[Math.floor((k * COLONNE) / 40)] : 0.15 + 0.85 * ((seme >>> 16) / 65536);
      const h = Math.max(6, forza * 140);
      c.fillRect(k * 20 + 4, i * 160 + 80 - h / 2, 12, h);
    }
  }
  return tela;
}

// --- Classifica ----------------------------------------------------------------------------

// Quando chi ha vinto si fa da parte la classifica è completa. I tempi stanno in attesa.js.
const IN_SCENA = 5.6;
const vincitori = () => (stato.classifica[0]?.punti ? stato.classifica.filter((r) => r.posto === 1) : []);
function attesaClassifica() {
  const n = stato.classifica.length;
  const primi = vincitori().length;
  return primi ? quandoVince(n, primi) + 4.6 : quandoCompare(0, n, 0) + 1.5;
}

function disegnaClassifica() {
  const righe = stato.classifica;
  const n = righe.length;
  const primi = vincitori();
  const alta = Math.min(9.5, 40 / Math.max(1, n));
  const massimo = Math.max(1, ...righe.map((r) => r.punti));
  const lista = $('#classifica ol');
  lista.style.setProperty('--corpo', (alta * 0.52).toFixed(2));
  lista.style.setProperty('--tondo', `${(alta - 0.8) * 0.8 * u()}px`);
  const largo = (r) => ({ stile: { 'font-stretch': `${[150, 125, 110][r.posto - 1] ?? 90}%` } });
  ballerini = [];
  lista.replaceChildren(
    ...righe.map((r, i) => {
      const tra = r.posto <= TRACCE;
      const faccia = ritratto(r);
      const onda = tra && n <= 8 ? ondaScura(r.posto - 1) : null;
      ballerini.push({ traccia: (r.posto - 1) % TRACCE, onda, faccia });
      return crea('li', {
        classe: tra && r.punti > 0 ? 'colorata' : '',
        stile: { '--dopo': quandoCompare(i, n, primi.length), '--c': tra ? colore(r.posto - 1) : 'var(--panna-18)' },
      },
      onda,
      crea('b', { classe: 'posto', ...largo(r) }, `${r.posto}º`),
      crea('div', { classe: 'volto' }, faccia, primi.includes(r) && corona()),
      crea('b', { classe: 'chi', ...largo(r) }, r.nome),
      crea('span', { classe: 'punti' }, `${migliaia(r.punti)} punti`));
    }),
  );
  // La striscia parte sempre da dopo il nome, così si legge anche con pochi punti.
  righe.forEach((r, i) => {
    const nodo = lista.children[i];
    const nome = nodo.querySelector('.chi');
    const punti = nodo.querySelector('.punti');
    // I nomi lunghi non finiscono sotto i punti: prima si stringono, poi si rimpiccioliscono.
    const spazio = nodo.clientWidth - nome.offsetLeft - punti.offsetWidth - 6 * u();
    allarga(nome, spazio, 50, [150, 125, 110][r.posto - 1] ?? 90);
    if (nome.offsetWidth > spazio) nome.style.fontSize = `${(alta * 0.52 * u() * spazio) / nome.offsetWidth}px`;
    const fineNome = (nome.offsetLeft + nome.offsetWidth + 2 * u()) / nodo.offsetWidth;
    nodo.style.setProperty('--quota', r.punti ? fineNome + (1 - fineNome) * (r.punti / massimo) : 0);
    if (primi.includes(r)) return;
    const quando = quandoCompare(i, n, primi.length);
    suoni.suona('riga', { forza: 0.7, altezza: suoni.nota(n - 1 - i) - 12, fra: quando });
    suoni.suona('tonfo', { forza: 0.6, fra: quando + 0.05 });
    contaPunti(punti, r.punti, quando + 0.3);
  });
  if (primi.length) trionfo.prepara(primi, quandoVince(n, primi.length));
  $('#classifica .torna')?.remove();
  $('#classifica').append(crea('button', { type: 'button', classe: 'torna', onclick: () => gioco.manda('lobby') }, 'Torna alla lobby'));
}

// I punti salgono da zero, veloci e poi sempre più piano.
function contaPunti(nodo, punti, dopo, come = (x) => `${migliaia(x)} punti`) {
  if (calmo.matches || !punti) return;
  const parte = performance.now() + dopo * 1000;
  nodo.textContent = come(0);
  const giro = (ora) => {
    if (!nodo.isConnected) return;
    const x = Math.max(0, Math.min(1, (ora - parte) / 800));
    nodo.textContent = come(punti * (1 - (1 - x) ** 3));
    if (x < 1) requestAnimationFrame(giro);
  };
  requestAnimationFrame(giro);
}

// Il primo posto: le cinque strisce coprono lo schermo, e la faccia di chi ha vinto finisce al
// centro di un disco, con la corona. A pari punti sono in due, o in tre.
const trionfo = {
  sveglie: [],
  prepara(primi, quando) {
    suoni.suona('rullo', { forza: 0.8, fra: Math.max(0, quando - RULLO), dura: RULLO });
    this.sveglie = [
      setTimeout(() => this.entra(primi), quando * 1000),
      setTimeout(() => this.via(), (quando + IN_SCENA) * 1000),
    ];
  },
  entra(primi) {
    const zona = $('#trionfo');
    const faccie = primi.slice(0, 4);
    const strisce = COLORI.map((c, i) => crea('div', { classe: 'corsia', stile: { '--i': i, '--c': c } }, ondaScura(i)));
    zona.style.setProperty('--disco', `${[33, 30, 27, 21][faccie.length - 1] * u()}px`);
    const nomi = crea('span', {}, elencoNomi(primi.map((r) => r.nome)));
    const punti = primi[0].punti;
    const conto = crea('p', { classe: 'punti' }, `${primi.length > 1 ? 'vincono' : 'vince'} con ${migliaia(punti)} punti`);
    zona.replaceChildren(...strisce,
      crea('div', { classe: 'podio' }, faccie.map((r, k) => crea('div', { classe: 'piatto', stile: { '--k': k } }, disco({ lato: 640, etichetta: 0.52, foro: false }), ritratto(r), corona()))),
      crea('h2', {}, nomi), conto);
    zona.className = '';
    zona.hidden = false;
    this.acceso = true;
    // Il nome più grande che ci sta.
    for (let corpo = 13; corpo > 3; corpo -= 1) {
      nomi.parentElement.style.fontSize = `${corpo * u()}px`;
      allarga(nomi, 92 * u());
      if (nomi.scrollWidth <= 92 * u() + 1) break;
    }
    affetta(nomi.parentElement, 620, zona);
    contaPunti(conto, punti, 1.3, (x) => `${primi.length > 1 ? 'vincono' : 'vince'} con ${migliaia(x)} punti`);
    ballerini.push(...strisce.map((x, i) => ({ traccia: i, onda: x.firstChild })));
    suoni.suona('svela', { forza: 0.9 });
    // La fanfara ha una rincorsa: l'accordo cade insieme alla corona.
    suoni.suona('vittoria', { forza: 0.95, fra: 0.4 });
    suoni.suona('ovazione', { forza: 0.75, fra: 1.1 });
    const spara = (fra, cose) => this.sveglie.push(setTimeout(() => this.acceso && cose.forEach(coriandoli), fra));
    const lato = 2 * u();
    const angoli = (quanti) => [
      { da: [0, innerHeight], quanti, verso: 60, ventaglio: 40, spinta: 140 * u(), lato },
      { da: [innerWidth, innerHeight], quanti, verso: 120, ventaglio: 40, spinta: 140 * u(), lato },
    ];
    this.sveglie.push(setTimeout(() => this.acceso && palco.classList.add('coperto'), 1000));
    spara(500, angoli(60));
    spara(1650, [{ quanti: 170, pioggia: 3.4, lato }]);
    spara(2900, angoli(40));
    for (const fra of [0.5, 2.9]) suoni.suona('coriandoli', { forza: 0.8, fra });
  },
  // Dice se era in scena: allora la schermata dopo si scopre da qui, senza altri passaggi.
  via() {
    this.sveglie.forEach(clearTimeout);
    this.sveglie = [];
    if (!this.acceso) return false;
    this.acceso = false;
    palco.classList.remove('coperto');
    suoni.suona('scopre', { forza: 0.7 });
    const zona = $('#trionfo');
    zona.classList.add('via');
    setTimeout(() => {
      if (this.acceso) return;
      zona.hidden = true;
      zona.replaceChildren();
      ballerini = ballerini.filter((x) => x.faccia);
    }, 1150);
    return true;
  },
};

// --- Insegna -------------------------------------------------------------------------------

// Le due righe del nome sono larghe uguali, e il disco sta tutto nello spazio che resta sotto.
const ETICHETTA = 0.37; // la parte del disco color panna, quella di disco()
function componiInsegna() {
  const piena = (l) => {
    l.style.fontStretch = '150%';
    return $('.misura', l).offsetWidth;
  };
  const largo = Math.min(87 * u(), ...insegna.map(piena)); // ondeggiando non deve arrivare ai bordi
  for (const l of insegna) allarga(l, largo);
  const sotto = innerHeight - insegna[1].getBoundingClientRect().bottom - 3.6 * u();
  const lato = Math.max(12 * u(), Math.min(32 * u(), sotto));
  const centro = innerHeight - 2 * u() - lato / 2;
  $('#sipario').style.setProperty('--disco', `${lato}px`);
  $('#sipario').style.setProperty('--tuffo', ((1.08 * Math.hypot(innerWidth / 2, Math.max(centro, innerHeight - centro))) / ((ETICHETTA * lato) / 2)).toFixed(2));
}
document.fonts.load('900 100px Anybody').then(() => document.fonts.ready).then(componiInsegna);
apri();
