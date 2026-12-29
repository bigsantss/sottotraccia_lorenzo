// Lavora su un filo tutto suo, così la pagina resta sveglia. Riceve una canzone alla volta.

import { prepara } from './prepara.mjs';
import { prepara as preparaReti } from './reti.mjs';

let pronto = false;

onmessage = async ({ data: { canali, inizio, conIntera, fili } }) => {
  try {
    if (!pronto) preparaReti({ fili });
    pronto = true;
    const esito = await prepara({ canali, inizio, conIntera }, (fase, quota = 0, giro = 0) => postMessage({ fase, quota, giro }));
    postMessage({ esito }, [...esito.tracce, esito.intera].filter(Boolean).map((x) => x.buffer));
  } catch (errore) {
    // passa: è colpa della rete, vale la pena riprovare.
    postMessage({ errore: String(errore?.message ?? errore), passa: !!errore?.passa, tecnico: String(errore?.causa ?? errore?.stack ?? '') });
  }
};
