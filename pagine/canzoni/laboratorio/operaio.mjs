// Lavora su un filo tutto suo, così la pagina resta sveglia. Riceve una canzone alla volta.

import { prepara } from './prepara.mjs';
import { prepara as preparaReti } from './reti.mjs';

const avanza = (fase, quota = 0, giro = 0, guaio = '') => postMessage({ fase, quota, giro, guaio });
let pronto = false;

onmessage = async ({ data: { canali, inizio, conIntera, fili, attrezzi } }) => {
  try {
    if (!pronto) preparaReti({ fili, pronti: attrezzi, avanza, arrivato: (nome, blob) => postMessage({ attrezzo: [nome, blob] }) });
    pronto = true;
    const esito = await prepara({ canali, inizio, conIntera }, avanza);
    postMessage({ esito }, [...esito.tracce, esito.intera].filter(Boolean).map((x) => x.buffer));
  } catch (errore) {
    // passa: è colpa della rete, vale la pena riprovare. motore: non si accende. manca: non c'è nel sito.
    const { passa, motore, manca, causa } = errore ?? {};
    postMessage({ errore: String(errore?.message ?? errore), passa: !!passa, motore: !!motore, manca: !!manca, tecnico: String(causa ?? errore?.stack ?? '') });
  }
};
