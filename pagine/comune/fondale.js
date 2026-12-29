// Lo sfondo del gioco: cinque corsie, una per traccia, con le onde che scorrono piano una di qua e
// una di là, come le strisce che cambiano schermata. Si muovono da sole con i CSS, che anche su una
// TV lenta non costano niente; chi vuole può farle saltare a tempo con forza().

import { crea } from './comune.js';

const BARRE = 48;
export const COLORI = ['#ff6f3d', '#ffc440', '#ff9fbc', '#8fcbfa', '#fff8e8'];

// Un'onda che si ripete senza giuntura. Ogni corsia ha la sua, sempre la stessa.
function onda(i, colore) {
  const giro = (Math.PI * 2) / BARRE;
  let d = '';
  for (let k = 0; k < BARRE; k++) {
    const frase = 0.62 + 0.38 * Math.sin(giro * (2 + (i % 3)) * k + i * 1.9);
    const passo = 0.5 + 0.5 * Math.sin(giro * (9 + i * 2) * k + i * 0.7) * Math.cos(giro * (5 + i) * k + 2.1 * i);
    const h = 8 + 88 * frase * (0.25 + 0.75 * passo);
    d += `M${k * 16 + 3} ${(50 - h / 2).toFixed(1)}h10v${h.toFixed(1)}h-10z`;
  }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${BARRE * 16}" height="100" viewBox="0 0 ${BARRE * 16} 100" preserveAspectRatio="none"><path fill="${colore}" d="${d}"/></svg>`)}")`;
}

export function nastro(i, colore = COLORI[i]) {
  return crea('i', { classe: 'nastro', stile: { 'background-image': onda(i, colore), '--secondi': 64 + ((i * 17) % 29) } });
}

// Riempie un contenitore con le cinque corsie. tinte: possono anche riempirsi di colore, e allora
// l'onda diventa scura.
export function fondale(dove, { tinte = false } = {}) {
  const corsie = COLORI.map((tinta, i) => {
    const molla = crea('div', { classe: 'molla' }, nastro(i), tinte && nastro(i, '#07261f'));
    const nodo = crea('div', { classe: 'corsia', stile: { '--i': i, '--c': tinta } }, tinte && crea('div', { classe: 'tinta' }), molla);
    if (tinte) molla.lastChild.classList.add('scuro');
    dove.append(nodo);
    return { nodo, molla };
  });
  dove.classList.add('fondale');
  dove.setAttribute('aria-hidden', 'true');
  return {
    // Accende le prime n corsie: le altre restano appena visibili.
    accendi: (n) => corsie.forEach(({ nodo }, i) => nodo.classList.toggle('accesa', i < n)),
    forza: (i, x) => (corsie[i].molla.style.transform = `scaleY(${x.toFixed(3)})`),
    // Tutte piene di colore. Le prime n lo sono già, le altre si riempiono una dopo l'altra.
    tingi(si, n = 0) {
      corsie.forEach(({ nodo }, i) => {
        nodo.classList.toggle('pronta', si && i < n);
        nodo.style.setProperty('--dopo', Math.max(0, i - n));
      });
      dove.classList.toggle('piena', si);
    },
    // Un lampo di colore, quando una corsia si accende.
    guizza(i) {
      const { nodo } = corsie[i];
      nodo.classList.remove('guizza');
      nodo.getBoundingClientRect(); // se no il browser non si accorge che riparte
      nodo.classList.add('guizza');
    },
    // Una copia ferma, identica a quello che si vede in questo istante.
    copia() {
      const ferma = dove.cloneNode(true);
      ferma.removeAttribute('id');
      const veri = dove.querySelectorAll('.nastro');
      ferma.querySelectorAll('.nastro').forEach((x, i) => {
        x.style.transform = getComputedStyle(veri[i]).transform;
        x.style.animation = 'none';
      });
      return ferma;
    },
  };
}

// Lo schermo diventa di colpo cinque strisce di colore, che scivolano via una di qua e una di là e
// scoprono quello che c'è di nuovo.
export function scoperchia(dove = document.body) {
  dove.querySelector('.coperchio')?.remove();
  const strisce = COLORI.map((c, i) => crea('i', { stile: { '--i': i, '--c': c } }));
  const coperchio = crea('div', { classe: 'coperchio', 'aria-hidden': 'true' }, strisce);
  strisce[4].addEventListener('animationend', () => coperchio.remove());
  dove.append(coperchio);
}
