// Il disco del gioco: cinque solchi colorati, uno per traccia, fatti di trattini lunghi e corti come
// una musica, così girando si vedono. È un disegno solo che il browser fa ruotare: costa poco anche
// alle TV.

import { crea } from './comune.js';
import { COLORI } from './fondale.js';

// etichetta: quanto è grande il cerchio al centro, da 0 a 1. Lì si può mettere una faccia o un pulsante.
export function disco({ lato = 900, etichetta = 0.37, colore = '#fff8e8', foro = true } = {}) {
  const tela = crea('canvas', { classe: 'solchi', width: lato, height: lato, 'aria-hidden': 'true' });
  const c = tela.getContext('2d');
  const m = lato / 2;
  const cerchio = (r, tinta) => {
    c.fillStyle = tinta;
    c.beginPath();
    c.arc(m, m, r * m, 0, 7);
    c.fill();
  };
  let seme = 11;
  const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  cerchio(0.998, '#07261f');
  const passo = (0.965 - etichetta) / COLORI.length;
  c.lineWidth = passo * 0.68 * m;
  COLORI.forEach((tinta, i) => {
    const r = 0.965 - passo * (i + 0.5);
    c.strokeStyle = tinta;
    for (let da = caso(), fine = da + Math.PI * 2; da < fine - 0.05; ) {
      const lungo = Math.min(fine - da, (0.08 + caso() * 0.5) / r);
      c.beginPath();
      c.arc(m, m, r * m, da, da + lungo);
      c.stroke();
      da += lungo + (0.02 + caso() * 0.05) / r;
    }
  });
  cerchio(etichetta, colore);
  if (foro) cerchio(0.05, '#0c3b34');
  return tela;
}
