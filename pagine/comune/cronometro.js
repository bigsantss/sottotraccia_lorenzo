// Il tempo per indovinare, quando l'host lo mette: il conto dei secondi, la miccia che brucia e la
// sveglia. Uguali su TV e telefoni.

import { crea } from './comune.js';
import './cronometro.css';

const calmo = matchMedia('(prefers-reduced-motion: reduce)');

// Il gioco dice a che ora scade la traccia (fine), oppure quanto le resta se il tempo è fermo (resta):
// da lì in poi ogni pagina conta da sola.
export class Cronometro {
  // ora(): che ore sono per il gioco. batti(n): mancano n secondi, e zero vuol dire scaduto.
  constructor({ ora, batti, miccia }) {
    Object.assign(this, { ora, batti, miccia });
  }

  // Da chiamare a ogni novità. t: il turno. secondi: quanti ce ne sono per traccia, o null.
  segui(t, secondi) {
    clearTimeout(this.sveglia);
    if (this.fine) this.restano = this.#mancano();
    const chiave = secondi ? `${t.chiave ?? t.numero}/${t.traccia}` : null;
    if (chiave !== this.chiave) this.n = this.restano = undefined; // una traccia nuova
    this.chiave = chiave;
    this.fine = secondi && !t.cambio ? t.fine : null;
    if (!secondi) return;
    this.totale = secondi * 1000;
    // Si sta per passare oltre. Se hanno risposto tutti prima del tempo, resta fermo dov'è.
    if (t.cambio) {
      this.#ferma(t.scaduto ? 0 : this.restano);
      return this.#segna(Math.ceil(this.restano / 1000));
    }
    this.restano = this.fine ? this.#mancano() : t.resta;
    if (this.fine && !calmo.matches) brucia(this.miccia, this.restano / this.totale, this.restano);
    else this.#ferma(this.restano);
    this.#conta();
  }

  smetti() {
    this.segui({}, null);
  }

  #mancano() {
    return Math.max(0, Math.min(this.totale, this.fine - this.ora()));
  }

  #ferma(restano = this.totale) {
    this.restano = restano;
    brucia(this.miccia, restano / this.totale);
  }

  #conta() {
    if (this.fine) this.restano = this.#mancano();
    const n = Math.ceil(this.restano / 1000);
    this.#segna(n);
    if (this.fine && n) this.sveglia = setTimeout(() => this.#conta(), this.restano - (n - 1) * 1000 + 1);
  }

  #segna(n) {
    if (n === this.n) return;
    this.n = n;
    if (calmo.matches && this.fine) brucia(this.miccia, this.restano / this.totale);
    this.batti(n);
  }
}

// La miccia brucia dai due capi verso il centro, dove c'è l'orologio.
export const creaMiccia = () => crea('div', { id: 'miccia', 'aria-hidden': 'true' }, crea('i'), crea('b', {}, crea('i')), crea('b', {}, crea('i')));

// quota: quanta ne resta, da 0 a 1. ms: in quanto tempo si consuma; senza, resta ferma lì. Se la
// sbriga il browser, senza un calcolo a ogni fotogramma: così scorre liscia anche su una TV lenta.
function brucia(miccia, quota, ms = 0) {
  const [filo, sinistra, destra] = miccia.children;
  miccia.classList.toggle('accesa', ms > 0);
  const metti = (q, passo) => {
    for (const x of [filo, sinistra, destra]) x.style.transition = passo;
    filo.style.transform = `scaleX(${q})`;
    sinistra.style.transform = `translateX(${(1 - q) * 50}%)`;
    destra.style.transform = `translateX(${(q - 1) * 50}%)`;
  };
  metti(quota, ms ? 'none' : 'transform 0.3s ease-out');
  if (!ms) return;
  filo.getBoundingClientRect(); // se no il browser vede solo l'arrivo
  metti(0, `transform ${Math.round(ms)}ms linear`);
}

// La sveglia. Nel quadrante c'è quello che le si dà, oppure le lancette ferme sull'ora.
export function sveglia(...quadrante) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 200 212');
  s.innerHTML = `<g stroke="#07261f" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
    <path d="M52 178l-17 26M148 178l17 26" stroke-width="17"/>
    <g class="martello"><path d="M100 42V20" stroke-width="10"/><path d="M80 5h40v17H80z" fill="#8fcbfa"/></g>
    <path class="campane" d="M24 78A41 41 0 0 1 82 24zM176 78A41 41 0 0 0 118 24z" fill="#ff6f3d"/>
    <circle class="cassa" cx="100" cy="120" r="80" fill="#ffc440"/><circle cx="100" cy="120" r="59" fill="#fff8e8"/>
    ${quadrante.length ? '' : '<path d="M100 120V79M100 120V94" fill="none" stroke-width="12"/><circle cx="100" cy="120" r="5" fill="#07261f"/>'}</g>`;
  return crea('div', { classe: 'sveglia', 'aria-hidden': 'true' }, s, quadrante.length > 0 && crea('div', { classe: 'quadrante' }, quadrante));
}
