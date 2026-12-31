// Dalla parte della pagina: legge il file, lo dà da lavorare all'operaio (vedi laboratorio/) e
// racconta a che punto è.

const FREQUENZA = 44_100;
const MINIMA = 15; // secondi
const MASSIMA = 15 * 60;
const TURNO = 8; // dopo tante canzoni l'operaio si cambia: così la memoria del computer si libera
const SILENZIO = 5 * 60; // secondi: se tace così a lungo si è piantato

// Un po' di processore resta libero, se no il computer si ferma del tutto.
let fili = Math.max(1, Math.min(8, Math.round((navigator.hardwareConcurrency || 4) * 0.6)));

export const adatto = () => window.crossOriginIsolated && !!window.OfflineAudioContext && (matchMedia('(any-pointer: fine)').matches || !matchMedia('(pointer: coarse)').matches);

export async function leggiAudio(byte) {
  let b;
  try {
    b = await new OfflineAudioContext(2, 1, FREQUENZA).decodeAudioData(byte);
  } catch {
    throw new Error('questo file non si riesce a leggere: forse è rovinato, protetto o in un formato strano. Prova con un mp3');
  }
  if (b.duration < MINIMA) throw new Error(`dura solo ${Math.round(b.duration)} secondi, ne servono almeno ${MINIMA}`);
  if (b.duration > MASSIMA) throw new Error('dura più di 15 minuti: ci vuole una canzone sola');
  const canale = (i) => b.getChannelData(Math.min(i, b.numberOfChannels - 1)).slice();
  const canali = [canale(0), canale(1)];
  // Audio da cinema: nella terza cassa c'è la voce.
  if (b.numberOfChannels > 4) {
    const centro = b.getChannelData(2);
    for (const c of canali) for (let i = 0; i < c.length; i++) c[i] = (c[i] + 0.707 * centro[i]) / 1.4;
  }
  if (!canali[0].some((x) => Math.abs(x) > 0.003) && !canali[1].some((x) => Math.abs(x) > 0.003)) throw new Error('il file è muto');
  return canali;
}

let operaio = null;
let vivo = false; // ha già detto qualcosa
let fatte = 0;
const attrezzi = new Map(); // quelli già scaricati: l'operaio che viene dopo li trova pronti

export function licenzia() {
  operaio?.terminate();
  operaio = null;
  vivo = false;
  fatte = 0;
}

// come: { inizio, conIntera }, vedi laboratorio/prepara.mjs. avanza({ fase, quota, giro, guaio }): a che punto è.
export function prepara(canali, come, avanza) {
  if (fatte >= TURNO) licenzia();
  operaio ??= new Worker('/laboratorio.js', { type: 'module' });
  return new Promise((si, no) => {
    // Il silenzio si conta solo mentre il computer è sveglio.
    let muto = 0;
    let prima = Date.now();
    const guardia = setInterval(() => {
      const adesso = Date.now();
      muto += Math.min(65, (adesso - prima) / 1000);
      prima = adesso;
      if (muto > SILENZIO) guasto(new Error('il computer si è bloccato mentre la preparava'), true);
    }, 5000);
    // conUno: la prossima volta si lavora con un filo solo, più piano ma senza altri intoppi.
    const guasto = (errore, conUno = false) => {
      clearInterval(guardia);
      licenzia();
      if (conUno && fili > 1) {
        fili = 1;
        errore.passa = true;
      }
      no(errore);
    };
    operaio.onmessage = ({ data }) => {
      vivo = true;
      muto = 0;
      if (data.attrezzo) return void attrezzi.set(...data.attrezzo);
      if (data.errore) {
        console.error(data.errore, data.tecnico);
        return guasto(Object.assign(new Error(data.errore), { passa: data.passa, manca: data.manca }), data.motore);
      }
      if (!data.esito) return avanza(data);
      clearInterval(guardia);
      fatte++;
      si(data.esito);
    };
    operaio.onerror = (e) => {
      e.preventDefault?.();
      console.error(e.message);
      // Muto dall'inizio: il suo programma non è nemmeno arrivato.
      guasto(vivo ? new Error('il computer non ce l\'ha fatta: chiudi gli altri programmi e riprova') : Object.assign(new Error('internet si è interrotto'), { passa: true }));
    };
    operaio.postMessage({ canali, ...come, fili, attrezzi }, canali.map((c) => c.buffer));
  });
}
