// Pagina dei giocatori: entra, risponde, vede i propri punti. L'host ha qualche comando in più.

import { quandoCompare, quandoVince } from '../comune/attesa.js';
import { $, chiedi, collega, corona, crea, file, icona, logoVivo, migliaia, qui, riduciImmagine, ricordi, ritratto, tieniAcceso } from '../comune/comune.js';
import { coriandoli } from '../comune/coriandoli.js';
import { creaMiccia, Cronometro, sveglia } from '../comune/cronometro.js';
import { disco } from '../comune/disco.js';
import { fondale, nastro, scoperchia } from '../comune/fondale.js';
import { aggiungiSuonini, cambiaSuonini, conSuonini, suonino } from '../comune/suonini.js';

const colore = (i) => `var(--t${i + 1})`;
let stato = null;
let foto = ricordi.leggi('foto');
let momento = ''; // canzone e traccia che si stanno mostrando
let gettone = ricordi.leggi('gettone'); // dice al gioco chi siamo, quando si rientra

// La stanza sta nel codice inquadrato. Chi ha scritto l'indirizzo a mano scrive anche quella.
const inquadrata = () => new URLSearchParams(location.search).get('s')?.toUpperCase().replace(/[^A-Z0-9]/g, '');
qui.stanza = inquadrata() ?? ricordi.leggi('stanza') ?? '';
if (qui.stanza !== ricordi.leggi('stanza')) gettone = null; // era di un'altra serata

$('.nome-gioco').append(logoVivo());
$('#pannello-capo .a-strisce').append(logoVivo('Sei l\'host'));
$('#pannello-ospite .a-strisce').append(logoVivo('Sei dentro!'));
const sfondo = fondale($('#fondale'), { tinte: true });
$('#fondale').classList.add('respira');
// Un disco con la faccia di qualcuno al centro.
const giradischi = (nodo, faccia, ...altro) => nodo.replaceChildren(disco({ lato: 560, etichetta: 0.52, foro: false }), faccia, ...altro);
$('#disco').append(disco({ lato: 520 }));
$('#nome').value = ricordi.leggi('nome') ?? '';
mostraFoto();

const gioco = collega('telefono', {
  chi: () => ({ stanza: qui.stanza, gettone }),
  // In secondo piano ci si fa vivi ogni tanto: basta per non risultare scollegati.
  calma: () => (document.hidden ? 12_000 : 0),
  aperto() {
    clearTimeout(gioco.spento);
    $('#scollegato').hidden = true;
  },
  chiuso() {
    clearTimeout(gioco.spento);
    gioco.spento = setTimeout(() => ($('#scollegato').hidden = false), 1200);
  },
  messaggio(m) {
    if (m.tipo === 'entrato') {
      suonino('dentro');
      ricordi.scrivi('gettone', (gettone = m.gettone));
      // Può non essere quella del codice, se era di un'altra sera: conta quella che si vede sulla TV.
      qui.stanza = m.stanza ?? qui.stanza;
      ricordi.scrivi('stanza', qui.stanza);
      if (inquadrata() !== qui.stanza) history.replaceState(null, '', `?s=${qui.stanza}`);
      $('#campo-stanza').hidden = true;
      $('#errore').hidden = true;
      $('#entra .bottone[type=submit]').disabled = false;
      gioco.dimentica();
      gioco.parti();
    }
    if (m.tipo === 'stato') applica(m.stato);
    if (m.tipo === 'chiusa') {
      // Era dentro e la stanza è scaduta: basta rientrare, la TV accesa la trova il gioco.
      if (gettone) return applica({ fase: 'fuori' });
      gioco.ferma();
      chiediStanza($('#campo-stanza').hidden ? 'Scrivi il codice che vedi sulla TV.' : 'Questo codice non vale: guarda quello sulla TV.');
    }
    if (m.tipo === 'errore') errore(m.testo);
  },
});
if (qui.stanza && gettone) gioco.parti();
else if (qui.stanza) vista('ingresso');
else chiediStanza('');

function dimenticami() {
  if (gettone) ricordi.scrivi('gettone', (gettone = null));
}
function chiediStanza(perche) {
  stato = null;
  $('#cima').hidden = true;
  mostraTelecomando(false);
  $('#campo-stanza').hidden = false;
  $('#stanza').value = '';
  $('#entra .bottone[type=submit]').disabled = false;
  if (perche) errore(perche);
  vista('ingresso');
}
$('#stanza').addEventListener('input', (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (e.target.value.length === 4) $('#nome').focus();
});

// Chi chiude la pagina risulta subito scollegato, senza aspettare che il silenzio lo dica.
addEventListener('pagehide', () => gettone && stato && stato.fase !== 'fuori' && gioco.saluta('lascia'));

function vista(nome) {
  const prima = document.body.dataset.vista;
  if (nome === prima) return;
  document.body.dataset.vista = nome;
  if (prima !== 'attesa') scoperchia();
  sfondo.tingi(nome === 'svelata', 5);
  if (nome !== 'gioco') sfondo.accendi(5);
  requestAnimationFrame(sistemaCorsie);
}

function applica(nuovo) {
  stato = nuovo;
  const presa = nuovo.fase === 'gioco' && nuovo.turno.stato === 'indovinata';
  if (presa && document.body.dataset.vista === 'gioco' && !document.body.classList.contains('presa')) scoperchia();
  document.body.classList.toggle('presa', presa);
  $('#cima').hidden = nuovo.fase === 'fuori';
  mostraTelecomando(nuovo.io?.capo && ['gioco', 'rivelazione'].includes(nuovo.fase));
  if (nuovo.fase === 'fuori') {
    gioco.ferma();
    dimenticami();
    momento = '';
    return vista('ingresso');
  }
  const io = $('#io');
  const chiave = `${nuovo.io.nome}|${nuovo.io.foto}`;
  if (io.dataset.chiave !== chiave) {
    io.dataset.chiave = chiave;
    io.replaceChildren(ritratto(nuovo.io), crea('span', {}, nuovo.io.nome));
  }
  $('#punti').textContent = nuovo.fase === 'lobby' ? '' : `${migliaia(nuovo.io.punti)} punti`;

  if (nuovo.tempo) aggiungiSuonini('tempo');
  if (nuovo.fase !== 'gioco') cronometro.smetti();
  ({ lobby, gioco: inGioco, rivelazione: svelata, classifica: finale })[nuovo.fase]();
  if (nuovo.turno) telecomando();
  requestAnimationFrame(sistemaCorsie);
}

// Fuori dalle canzoni le corsie si prendono lo spazio rimasto libero sotto le scritte, mai dietro.
function sistemaCorsie() {
  const f = $('#fondale');
  const nome = document.body.dataset.vista;
  const sopra = { ingresso: '#entra', lobby: '#lobby > div:not([hidden])', finale: '#bilancio' }[nome];
  f.style.cssText = '';
  f.hidden = false;
  if (!sopra) return;
  const cima = Math.round($(sopra).getBoundingClientRect().bottom + scrollY + 24);
  const fondo = nome === 'lobby' ? $('#esci').getBoundingClientRect().top + scrollY - 6 : document.scrollingElement.scrollHeight;
  f.hidden = fondo - cima < 60;
  Object.assign(f.style, { position: 'absolute', top: `${cima}px`, bottom: 'auto', height: `${Math.min(fondo - cima, 280)}px` });
}
// Anche quando arrivano i caratteri, o una scritta va a capo.
if (window.ResizeObserver) new ResizeObserver(sistemaCorsie).observe($('main'));
addEventListener('resize', sistemaCorsie);

// --- Ingresso ------------------------------------------------------------------------------

function mostraFoto() {
  giradischi($('#anteprima'), ritratto({ immagine: foto }));
  $('#scegli').textContent = foto ? 'Cambia foto' : 'Scegli una foto';
  $('#togli').hidden = !foto;
  $('#facoltativa').hidden = !!foto;
}
$('#foto').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    foto = await riduciImmagine(file, 320, true);
    ricordi.scrivi('foto', foto);
    mostraFoto();
  } catch (x) {
    errore(x.message);
  }
});
$('#togli').addEventListener('click', () => {
  foto = null;
  ricordi.scrivi('foto', null);
  mostraFoto();
});
$('#entra').addEventListener('submit', (e) => {
  e.preventDefault();
  const nome = $('#nome').value.trim();
  let come = inquadrata() === qui.stanza ? 'inquadrato' : null;
  if (!$('#campo-stanza').hidden) {
    const codice = $('#stanza').value.trim();
    if (codice.length < 4) {
      errore('Scrivi il codice di quattro lettere che vedi sulla TV.');
      return $('#stanza').focus();
    }
    qui.stanza = codice;
    come = 'scritto';
  }
  if (!nome) return errore('Scrivi il tuo nome per entrare.');
  ricordi.scrivi('nome', nome);
  tieniAcceso();
  const b = $('#entra .bottone[type=submit]');
  b.disabled = true; // un tocco solo: la risposta può metterci un secondo
  setTimeout(() => (b.disabled = false), 4000);
  gioco.manda('entra', { nome, immagine: foto, come });
  $('#nome').blur();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && stato && stato.fase !== 'fuori') document.addEventListener('click', tieniAcceso, { once: true });
});

// --- Lobby ---------------------------------------------------------------------------------

function lobby() {
  const s = stato;
  vista('lobby');
  momento = '';
  $('#pannello-capo').hidden = !s.io.capo;
  $('#pannello-ospite').hidden = s.io.capo;
  document.body.classList.toggle('ospite', !s.io.capo);
  sfondo.accendi(Math.min(5, s.giocatori + 1)); // come sulla TV: una corsia per ogni giocatore che entra
  if (!s.io.capo) {
    const mio = $('#mio-disco');
    if (mio.dataset.chi !== `${s.io.id}${s.io.foto}`) {
      mio.dataset.chi = `${s.io.id}${s.io.foto}`;
      giradischi(mio, ritratto(s.io));
    }
    $('#attesa-capo').textContent = `${s.capo} avvia la partita dal suo telefono. Tieni d'occhio la TV.`;
    $('#avviso-tempo').hidden = !s.tempo;
    $('#avviso-tempo b').textContent = `${s.tempo} secondi`;
    return;
  }
  $('#quanti-siamo').textContent = s.giocatori === 1 ? 'Per ora ci sei solo tu: aspetta gli altri o gioca in solitaria.' : `Siete in ${s.giocatori}. Quando ci siete tutti, si parte.`;
  $('#quante').textContent = s.quante;
  $('#meno').disabled = $('#al-minimo').disabled = s.quante <= s.minimo;
  $('#piu').disabled = $('#al-massimo').disabled = s.quante >= s.disponibili;
  $('#massimo').textContent = s.disponibili < s.minimo ? '' : s.disponibili === s.minimo ? `Ce ne sono ${s.minimo} in tutto` : `Da ${s.minimo} a ${s.disponibili}`;
  mostraIndizi(s.conIndizi);
  mostraTempo(!!s.tempo);
  $('#impedimento').textContent = s.impedimento ?? '';
  $('#impedimento').hidden = !s.impedimento;
  $('#avvia').disabled = !!s.impedimento;
}
const imposta = (cosa) => {
  suonino('tocco');
  gioco.manda('imposta', cosa);
};
$('#meno').addEventListener('click', () => imposta({ quante: stato.quante - 1 }));
$('#piu').addEventListener('click', () => imposta({ quante: stato.quante + 1 }));
$('#al-minimo').addEventListener('click', () => imposta({ quante: stato.minimo }));
$('#al-massimo').addEventListener('click', () => imposta({ quante: stato.disponibili }));
// Quello che si è scelto è scritto per esteso: un interruttore da solo si può leggere al contrario.
function mostraIndizi(si) {
  $('#con-indizi').checked = si;
  $('#con-indizi').previousElementSibling.replaceChildren(crea('b', {}, si ? 'Con indizi' : 'Senza indizi'), crea('small', {}, !si ? 'Più difficile: non compaiono mai.'
    : stato.hannoIndizi ? 'Dalla seconda traccia in poi, nelle canzoni che li hanno.'
    : 'Ma queste canzoni non ne hanno.'));
}
$('#con-indizi').addEventListener('change', (e) => {
  mostraIndizi(e.target.checked);
  imposta({ conIndizi: e.target.checked });
});

// Il tempo: prima si chiede se lo si vuole, e solo allora quanto.
$('#avviso-tempo').append(sveglia(), crea('p', {}, 'Si gioca a tempo: hai ', crea('b'), ' per ogni traccia.'));
function mostraTempo(si) {
  const { secondi, limiti } = stato;
  $('#a-tempo').checked = si;
  $('#tempo b').textContent = si ? 'Si gioca a tempo' : 'Vuoi mettere il tempo?';
  $('#tempo small').textContent = si ? 'Chi non fa in tempo ha sbagliato.' : 'Rende tutto più difficile.';
  $('.secondi').hidden = !si;
  $('#secondi').textContent = secondi;
  $('#limiti').textContent = `Da ${limiti.minimo} a ${limiti.massimo}`;
  $('#meno-secondi').disabled = secondi <= limiti.minimo;
  $('#piu-secondi').disabled = secondi >= limiti.massimo;
}
$('#a-tempo').addEventListener('change', (e) => {
  mostraTempo(e.target.checked);
  imposta({ aTempo: e.target.checked });
});
function cambiaSecondi(verso) {
  stato.secondi += verso * stato.limiti.passo; // subito, senza aspettare la risposta: si tocca più volte di fila
  mostraTempo(true);
  imposta({ secondi: stato.secondi });
}
$('#meno-secondi').addEventListener('click', () => cambiaSecondi(-1));
$('#piu-secondi').addEventListener('click', () => cambiaSecondi(1));
$('#avvia').addEventListener('click', () => {
  tieniAcceso();
  suonino('avvia');
  gioco.manda('avvia');
});
$('#esci').addEventListener('click', () => gioco.manda('esce'));

// --- Gioco ---------------------------------------------------------------------------------

function inGioco() {
  const { turno: t, io } = stato;
  vista('gioco');
  const nuovoMomento = `${t.numero}/${t.traccia}`;
  if (momento !== nuovoMomento) {
    const altraCanzone = momento.split('/')[0] !== String(t.numero);
    momento = nuovoMomento;
    mandata = daSola = '';
    if (altraCanzone) $('#titolo').value = '';
    $('#traccia').style.setProperty('--c', colore(t.traccia));
    [...$('#tacche').children].forEach((n, i) => n.classList.toggle('fatta', i <= t.traccia));
    $('#nome-traccia').textContent = t.nomeTraccia;
    suUnaRiga();
    $('#scia').replaceChildren(nastro(t.traccia, '#07261f'));
    sfondo.accendi(t.traccia + 1);
    if (t.stato === 'aperta') vibra(40);
  }
  $('#canzone').textContent = `Canzone ${t.numero} di ${t.totale}, traccia ${t.traccia + 1} di ${t.tracce}`;
  seguiTempo(t);
  $('#risposta').hidden = t.stato !== 'aperta' || !!t.cambio;
  disegnaEsito(t, io);

  $('#indizi').hidden = !t.indizi.length;
  $('#indizi ul').replaceChildren(...t.indizi.map((x) => crea('li', { stile: { '--c': colore(x.traccia) } }, x.testo)));
}

// Il nome dello strumento sta sempre su una riga sola: se non ci sta, si stringe un po' e poi si
// rimpicciolisce quanto serve.
function suUnaRiga() {
  const n = $('#nome-traccia');
  const spazio = n.clientWidth;
  if (!spazio) return;
  n.style.fontSize = '';
  for (const w of [120, 105, 90, 78]) {
    n.style.fontStretch = `${w}%`;
    if (n.scrollWidth <= spazio) return;
  }
  const corpo = parseFloat(getComputedStyle(n).fontSize);
  for (let c = Math.floor((corpo * spazio) / n.scrollWidth); c > 10; c--) {
    n.style.fontSize = `${c}px`;
    if (n.scrollWidth <= spazio) return;
  }
}
document.fonts.ready.then(suUnaRiga);
addEventListener('resize', suUnaRiga);

// Il conto alla rovescia: la miccia sotto alla traccia, e i secondi accanto alla domanda.
const miccia = creaMiccia();
$('#traccia').after(miccia);
$('#orologio').append(sveglia(), crea('b'));
const cronometro = new Cronometro({ ora: () => gioco.ora(), miccia, batti });
let mandata = ''; // il momento a cui si è già risposto, anche se il gioco non l'ha ancora detto
let daSola = ''; // e quello in cui la risposta è partita da sola
let allUltimo;

function seguiTempo(t) {
  miccia.hidden = $('#orologio').hidden = !stato.tempo;
  $('#orologio').classList.toggle('fermo', t.inPausa);
  cronometro.segui(t, stato.tempo);
  clearTimeout(allUltimo);
  if (cronometro.fine) allUltimo = setTimeout(mandaDaSola, cronometro.restano - 250);
}

function batti(n) {
  const o = $('#orologio');
  $('b', o).textContent = n;
  o.classList.toggle('stringe', n <= 10);
  if (!cronometro.fine || stato.turno.stato !== 'aperta') return;
  if (n && n <= 5) {
    vibra(35);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('b', o).animate?.([{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' });
  }
  if (n || mandata === momento) return;
  // Il gioco lo conferma tra un istante: intanto si dice.
  stato.turno.stato = 'scaduta';
  inGioco();
}

// Un nome lungo non va a capo a metà: si stringe finché ci sta.
function stringiNome(nome) {
  const spazio = nome.parentElement.clientWidth;
  for (const w of [90, 78, 66, 55]) {
    nome.style.fontStretch = `${w}%`;
    if (nome.offsetWidth <= spazio) return;
  }
  nome.style.fontSize = `${Math.floor((100 * spazio) / nome.offsetWidth)}%`;
}

// Chi stava ancora scrivendo: quello che c'è parte da solo.
function mandaDaSola() {
  const testo = $('#titolo').value.trim();
  if (!testo || $('#risposta').hidden || mandata === momento) return;
  daSola = momento;
  rispondi(testo);
}

function disegnaEsito(t) {
  const e = $('#esito');
  const ultima = t.traccia === t.tracce - 1;
  const poi = t.cambio === 'traccia' ? 'Arriva la prossima traccia.'
    : t.cambio ? 'Guarda la TV.'
    : ultima ? 'Era l\'ultima traccia: aspettiamo gli altri.'
    : 'Riprovi con la prossima traccia: aspettiamo gli altri.';
  const oltre = ultima ? 'Guarda la TV.' : 'Arriva la prossima traccia.';
  const scaduto = t.stato === 'scaduta' || (t.stato === 'sbagliata' && daSola === momento);
  const contenuto = scaduto ? () => [sveglia(), crea('h2', {}, 'Tempo scaduto, ', crea('span', {}, `${stato.io.nome}!`)), crea('p', {}, t.scritto
    ? `Ho mandato quello che avevi scritto, ma «${t.scritto}» non è il titolo giusto. ${oltre}`
    : `Il tempo a disposizione è finito: vale come risposta sbagliata. ${oltre}`)] : {
    aperta: null,
    sbagliata: () => [segno('sbagliato'), crea('h2', {}, `«${t.scritto}» non è il titolo giusto`), crea('p', {}, poi)],
    passata: () => [crea('h2', {}, 'Hai passato'), crea('p', {}, poi)],
    saltata: () => [crea('h2', {}, 'Traccia saltata'), crea('p', {}, 'L\'host passa alla prossima.')],
    aspetta: () => [crea('h2', {}, 'La partita è già cominciata'), crea('p', {}, 'Giochi dalla prossima canzone.')],
    indovinata: () => [segno('giusto'), crea('h2', {}, `+${migliaia(t.presa.punti)} punti`), crea('p', {}, comeMai(t.presa))],
  }[t.stato];
  const chiave = `${t.numero}/${t.traccia}/${t.stato}/${t.stato === 'indovinata' || scaduto ? '' : t.cambio}`;
  if (t.stato === 'indovinata' ? e.dataset.presa === String(t.numero) : e.dataset.chiave === chiave) return;
  const appena = e.dataset.chiave?.startsWith(`${t.numero}/${t.traccia}/aperta`);
  e.dataset.chiave = chiave;
  e.dataset.presa = t.stato === 'indovinata' ? t.numero : '';
  e.className = scaduto ? 'scaduta' : { sbagliata: 'sbagliata', indovinata: 'presa' }[t.stato] ?? 'neutra';
  e.replaceChildren(...(contenuto?.() ?? []));
  if (scaduto) stringiNome($('h2 span', e));
  if (appena && scaduto) {
    vibra([90, 50, 90, 50, 260]);
    suonino('tempo-scaduto');
  } else if (appena && t.stato === 'sbagliata') {
    vibra([60, 60, 60]);
    suonino('sbagliato');
  }
  if (appena && t.stato === 'indovinata') {
    vibra([60, 40, 200]);
    suonino('giusto');
    conta($('h2', e), t.presa.punti, 350, (x) => `+${migliaia(x)} punti`);
    setTimeout(() => coriandoli({ da: [innerWidth / 2, innerHeight * 0.4], quanti: 120, ventaglio: 260, spinta: innerHeight * 1.3, lato: 17 }), 250);
  }
}

// I punti salgono da zero, veloci e poi sempre più piano.
function conta(nodo, punti, dopo, come) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const parte = performance.now() + dopo;
  nodo.textContent = come(0);
  const giro = (ora) => {
    if (!nodo.isConnected) return;
    const x = Math.max(0, Math.min(1, (ora - parte) / 750));
    nodo.textContent = come(punti * (1 - (1 - x) ** 3));
    if (x < 1) requestAnimationFrame(giro);
  };
  requestAnimationFrame(giro);
}

const comeMai = ({ posizione, percento, base }) =>
  percento ? `È la ${posizione}ª risposta giusta: ${migliaia(base)} punti più il ${percento}%.` : 'Risposta giusta!';

function segno(nome) {
  const s = icona(nome);
  s.setAttribute('class', 'segno');
  return s;
}
function vibra(come) {
  try {
    if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(come);
  } catch {
    // pazienza
  }
}

// Mentre si scrive, sulla TV lampeggia il contorno di chi sta scrivendo. Si avvisa alla prima
// lettera e poi ogni tre secondi; dopo quattro senza toccare niente vuol dire che ha smesso.
// Va per conto suo: non deve far aspettare la risposta.
let avvisato = 0;
let smette;
function staScrivendo(si) {
  clearTimeout(smette);
  if (si) smette = setTimeout(() => staScrivendo(false), 4000);
  if (si ? Date.now() - avvisato < 3000 : !avvisato) return;
  avvisato = si ? Date.now() : 0;
  chiedi({ f: 'telefono', stanza: qui.stanza, gettone, tipo: 'scrive', si }).catch(() => {});
}
$('#titolo').addEventListener('input', (e) => staScrivendo(!!e.target.value.trim()));

$('#risposta').addEventListener('submit', (e) => {
  e.preventDefault();
  const testo = $('#titolo').value.trim();
  if (testo) {
    clearTimeout(smette);
    avvisato = 0; // la risposta basta a dire che ha finito
  }
  if (!testo) return $('#titolo').focus();
  suonino('mandata');
  rispondi(testo);
  $('#titolo').value = '';
  $('#titolo').blur();
});
function rispondi(testo) {
  mandata = momento;
  if (!gioco.manda('risponde', { testo, traccia: stato.turno.traccia })) errore('Collegamento perso: la mando appena torna.');
}
$('#passa').addEventListener('click', () => {
  mandata = momento;
  suonino('passo');
  gioco.manda('passa', { traccia: stato.turno.traccia });
  $('#titolo').value = '';
  clearTimeout(smette);
  avvisato = 0;
});

// --- Dopo la canzone -----------------------------------------------------------------------

function svelata() {
  const { svelata: s, turno: t, io } = stato;
  vista('svelata');
  const c = $('#copertina');
  c.hidden = !s.copertina;
  $('#custodia').classList.toggle('piena', !!s.copertina); // senza copertina resta il disco
  const sua = s.copertina && file('copertina', { s: qui.stanza, t: s.copertina });
  if (sua && c.getAttribute('src') !== sua) c.src = sua;
  $('#era').textContent = s.titolo;
  $('#artista').textContent = s.artista;
  requestAnimationFrame(titoloCheCiSta);
  const come = $('#com-e-andata');
  if (t.stato === 'aspetta') come.textContent = 'Dalla prossima canzone giochi anche tu.';
  else if (t.presa) come.replaceChildren(crea('b', {}, `+${migliaia(t.presa.punti)} punti`), `Ora ne hai ${migliaia(io.punti)}.`);
  else come.replaceChildren(crea('b', {}, 'Stavolta niente punti'), io.punti ? `Ne hai ${migliaia(io.punti)}.` : 'Ti rifai con la prossima.');
  const b = $('#prossima');
  b.hidden = !io.capo;
  b.textContent = s.ultima ? 'Vai alla classifica' : 'Prossima canzone';
  $('#poi').textContent = io.capo ? '' : s.ultima ? `Era l'ultima: ${stato.capo} sta per mostrare la classifica.` : `${stato.capo} fa partire la prossima canzone.`;
}
$('#prossima').addEventListener('click', () => gioco.manda('prossima'));

// La schermata sta tutta nel telefono: se serve si stringono il titolo e la copertina.
function titoloCheCiSta() {
  const era = $('#era');
  const pagina = document.scrollingElement;
  era.style.fontSize = '';
  const corpo = parseFloat(getComputedStyle(era).fontSize);
  for (const quota of [1, 0.86, 0.72, 0.58]) {
    $('#custodia').style.setProperty('--quota', quota);
    for (const x of [1, 0.86, 0.74]) {
      era.style.fontSize = `${corpo * x}px`;
      if (pagina.scrollHeight <= innerHeight + 1) return;
    }
  }
}
addEventListener('resize', () => document.body.dataset.vista === 'svelata' && titoloCheCiSta());

// Il posto si scopre insieme alla TV, non prima: fino ad allora il disco gira veloce.
let sorpresa;
function finale() {
  const { classifica: c, io, capo } = stato;
  const prima = document.body.dataset.vista;
  vista('finale');
  momento = '';
  const giocata = c.posto != null;
  const vinto = c.posto === 1 && c.punti > 0;
  if (prima !== 'finale') {
    clearTimeout(sorpresa);
    giradischi($('#disco-finale'), ritratto(io));
    $('#finale').className = '';
    if (giocata && prima !== 'attesa') {
      // Chi vince lo sa quando si accende il suo nome sulla TV, gli altri quando arriva la loro riga.
      const dopo = vinto ? quandoVince(c.quanti, 1) + 0.6 : quandoCompare(c.posto - 1, c.quanti, 1) + 0.35;
      $('#finale').classList.add('sospeso');
      $('#annuncio').textContent = 'Guarda la TV…';
      sorpresa = setTimeout(() => stato.fase === 'classifica' && scopriPosto(vinto), dopo * 1000);
    } else scopriPosto(vinto, false);
  }
  $('#posto').hidden = !giocata;
  $('#posto').textContent = `${c.posto}º`;
  $('#posto').style.setProperty('--c', c.posto <= 5 ? colore(c.posto - 1) : 'var(--panna)');
  $('#bilancio').textContent = giocata
    ? `${c.quanti > 1 ? `Su ${c.quanti}, con ` : 'Con '}${migliaia(c.punti)} punti e ${c.indovinate === 1 ? 'una canzone indovinata' : `${c.indovinate || 'nessuna'} ${c.indovinate ? 'canzoni indovinate' : 'canzone indovinata'}`}.`
    : 'Giochi dalla prossima.';
  $('#in-lobby').hidden = !io.capo;
  $('#aspetta-capo').hidden = io.capo;
  $('#aspetta-capo').textContent = io.capo ? '' : `${capo} riporta tutti in lobby per un'altra partita.`;
}
function scopriPosto(vinto, conFesta = true) {
  const { posto } = stato.classifica;
  $('#annuncio').textContent = vinto ? 'Hai vinto!' : posto == null ? 'La partita è finita' : 'La tua posizione';
  if (vinto) $('#disco-finale').append(corona());
  $('#finale').className = 'arrivato';
  if (!conFesta) return;
  suonino(vinto ? 'vinto' : 'piazzato');
  if (!vinto) return vibra(120);
  vibra([80, 80, 80, 80, 240]);
  coriandoli({ da: [innerWidth / 2, innerHeight * 0.35], quanti: 90, ventaglio: 300, spinta: innerHeight * 1.2, lato: 17 });
  coriandoli({ quanti: 150, pioggia: 3.2, lato: 16 });
}
$('#in-lobby').addEventListener('click', () => gioco.manda('lobby'));

// --- Comandi dell'host ---------------------------------------------------------------------

for (const b of document.querySelectorAll('#telecomando [data-azione]')) {
  b.append(icona(b.dataset.azione));
  b.addEventListener('click', () => {
    suonino('tocco');
    gioco.manda('musica', { azione: b.dataset.azione });
  });
}
function mostraTelecomando(si) {
  $('#telecomando').hidden = !si;
  if (!si) $('#davvero').close?.(); // la partita è finita, o l'host è un altro
}
let conferma;
function telecomando() {
  const { turno: t, fase } = stato;
  const b = $('#telecomando [data-azione="suona"]');
  const nome = t.inPausa ? 'suona' : 'ferma';
  if (b.dataset.icona !== nome) {
    b.dataset.icona = nome;
    b.replaceChildren(icona(nome));
  }
  $('#salta').hidden = fase !== 'gioco';
  $('#salta').disabled = !!t.cambio;
  if (t.cambio) annullaSalto();
}
function annullaSalto() {
  clearTimeout(conferma);
  conferma = null;
  $('#salta').textContent = 'Salta la traccia per tutti';
}
// Due tocchi, per non saltare una traccia per sbaglio.
$('#salta').addEventListener('click', () => {
  if (conferma) {
    annullaSalto();
    return gioco.manda('salta');
  }
  $('#salta').textContent = 'Tocca di nuovo per saltarla';
  conferma = setTimeout(annullaSalto, 3000);
});

// Azzera i punti a tutti: prima si chiede, e il tasto per ripensarci è quello sotto al dito.
$('#termina').addEventListener('click', () => {
  suonino('tocco');
  const d = $('#davvero');
  if (d.showModal) d.showModal();
  else if (confirm('Terminare la partita? I punti si azzerano e si torna tutti in lobby.')) gioco.manda('lobby'); // iPhone fermi al 2021
});
$('#termina-davvero').addEventListener('click', () => {
  $('#davvero').close();
  gioco.manda('lobby');
});
$('#continua').addEventListener('click', () => $('#davvero').close());

// Gli effetti del telefono si possono spegnere.
function mostraSuonini() {
  const b = $('#suonini');
  b.replaceChildren(icona(conSuonini() ? 'volume' : 'muto'));
  b.setAttribute('aria-label', conSuonini() ? 'Spegni i suoni del telefono' : 'Accendi i suoni del telefono');
}
mostraSuonini();
$('#suonini').addEventListener('click', () => {
  cambiaSuonini();
  mostraSuonini();
  suonino('tocco');
});

let spegni;
function errore(testo) {
  $('#entra .bottone[type=submit]').disabled = false;
  const e = $('#errore');
  e.textContent = testo;
  e.hidden = false;
  clearTimeout(spegni);
  spegni = setTimeout(() => (e.hidden = true), 5000);
}
