// Quando si gioca a tempo. In lobby c'è la sveglia con i secondi scelti; durante la canzone, sotto la
// testata, brucia una miccia. Negli ultimi dieci secondi si sentono le lancette, negli ultimi cinque
// i numeri si stampano grandi quanto lo schermo, tagliati come le fasce, e poi suona la sveglia.

import { $, crea } from '../comune/comune.js';
import { creaMiccia, Cronometro, sveglia } from '../comune/cronometro.js';
import { COLORI } from '../comune/fondale.js';
import './tempo.css';

const calmo = matchMedia('(prefers-reduced-motion: reduce)');

// ora(): che ore sono per il gioco. suona: un effetto. allarga e u: vedi schermo.js.
export function orologio({ ora, suona, allarga, u }) {
  // Cinque strisce, una sopra ogni fascia: ognuna porta una fetta della stessa scritta.
  const affettata = (classe, scritta) => COLORI.map((_, i) => crea('div', { classe: `striscia ${classe}`, stile: { '--i': i, '--c': `var(--t${i + 1})` } }, crea('div', { classe: 'scritta' }, scritta())));

  const scelti = crea('b');
  const bollo = crea('div', { id: 'a-tempo', hidden: true }, sveglia(scelti, crea('span', {}, 'secondi', crea('small', {}, 'a traccia'))));
  const numero = crea('b');
  const quadro = crea('div', { id: 'orologio', role: 'timer', hidden: true }, sveglia(), numero);
  const miccia = creaMiccia();
  miccia.hidden = true;
  const cifre = affettata('cifra', () => crea('b'));
  const righe = affettata('riga', () => [crea('p', {}, 'Temp'), crea('p', {}, 'scaduto!')]);
  const driin = sveglia();
  const conto = crea('div', { id: 'conto', 'aria-hidden': 'true' }, cifre, righe, driin);
  $('.manifesto').append(bollo);
  $('#testata').append(quadro, miccia);
  $('#fasce').after(conto);

  const salta = (nodo, quanto) => !calmo.matches && nodo.animate?.([{ transform: `scale(${quanto})` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });

  // Il numero arriva a fette dai due lati, si ferma un attimo e scappa dall'altra parte.
  function stampa(n) {
    for (const { firstChild: { firstChild: b } } of cifre) b.textContent = n;
    const largo = allarga(cifre[0].firstChild.firstChild, 32 * u(), 50, 112);
    cifre.forEach((striscia, i) => {
      striscia.firstChild.firstChild.style.fontStretch = `${largo}%`;
      const da = i % 2 ? 72 : -72;
      if (calmo.matches) return striscia.animate?.([{ transform: 'none' }, { transform: 'none' }], 620);
      striscia.animate?.([
        { transform: `translateX(${da}vw)`, easing: 'cubic-bezier(0.15, 0.85, 0.3, 1)' },
        { transform: 'none', offset: 0.26 },
        { transform: 'none', offset: 0.66, easing: 'cubic-bezier(0.7, 0, 0.9, 0.5)' },
        { transform: `translateX(${-da}vw)` },
      ], { duration: 860, delay: i * 18, fill: 'backwards' });
    });
  }

  // La prima riga finisce con la sveglia, che fa da O. Le due righe sono larghe uguali, come nel nome
  // del gioco, e alte quanto ci sta.
  function componi() {
    const mezza = conto.clientHeight / 2;
    const corpo = Math.min(1.24 * mezza, 29.5 * u());
    const lato = Math.min(0.94 * mezza, 20 * u());
    for (const { firstChild } of righe) for (const p of firstChild.children) p.style.fontSize = `${corpo}px`;
    const [prima, seconda] = righe[0].firstChild.children;
    const larghi = [allarga(prima, 66 * u()), allarga(seconda, 88 * u())];
    for (const { firstChild } of righe) larghi.forEach((x, i) => (firstChild.children[i].style.fontStretch = `${x}%`));
    driin.style.setProperty('--lato', `${lato}px`);
    driin.style.top = `${mezza * 0.52 - lato * 0.53}px`;
  }

  function scade() {
    componi();
    conto.className = 'scaduto';
    suona('sveglia', { forza: 0.9 });
  }
  function riparte() {
    if (conto.className !== 'scaduto') return;
    conto.className = 'via';
    clearTimeout(conto.pulisci);
    conto.pulisci = setTimeout(() => conto.className === 'via' && (conto.className = ''), 900);
  }

  const cronometro = new Cronometro({
    ora,
    miccia,
    batti(n) {
      const scorre = !!cronometro.fine;
      numero.textContent = n;
      quadro.classList.toggle('stringe', n <= 10);
      miccia.classList.toggle('stringe', n <= 10);
      if (!n) return scade();
      if (!scorre || n > 10) return;
      salta(quadro, n > 5 ? 1.16 : 1.32);
      if (n > 5) return void suona(`lancetta-${(n % 2) + 1}`, { forza: 0.55 + 0.09 * (10 - n) });
      stampa(n);
      suona('battito', { forza: 0.8 + 0.05 * (5 - n), altezza: 5 - n });
    },
  });

  return {
    // secondi: quanti per traccia, o null se si gioca senza tempo.
    inLobby(secondi, zitto) {
      this.via();
      const prima = bollo.hidden ? null : Number(scelti.textContent);
      bollo.hidden = !secondi;
      if (!secondi || secondi === prima) return;
      scelti.textContent = secondi;
      if (zitto) return;
      if (prima) salta(scelti, 1.5);
      suona(prima ? 'lancetta-1' : 'carica', { forza: 0.8 });
    },
    segui(turno, secondi) {
      quadro.hidden = miccia.hidden = !secondi;
      if (`${turno.chiave}/${turno.traccia}` !== this.quale) riparte();
      this.quale = `${turno.chiave}/${turno.traccia}`;
      quadro.classList.toggle('fermo', !!turno.cambio);
      cronometro.segui(turno, secondi);
    },
    via() {
      quadro.hidden = miccia.hidden = true;
      riparte();
      cronometro.smetti();
    },
  };
}
