// La musica d'attesa e gli effetti. Le canzoncine sono fatte come una canzone del gioco: cinque
// tracce, che si accendono una alla volta man mano che entrano i giocatori.

import { apriPacco, scarica } from '../comune/pacco.js';

const BRANI = 3;
const GIRI = 4; // quante volte si ripete un brano prima di passare a un altro
const QUOTA_MUSICA = 0.62;
const PENTATONICA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

// Appena si apre la pagina, così dopo il clic su play si sente subito.
let quale = Math.floor(Math.random() * BRANI);
export const scaricaInAnticipo = () => scarica('effetti').then(() => scarica(`attesa-${quale + 1}`)).catch(() => {});

export class Suoni {
  constructor(lettore) {
    this.lettore = lettore;
    this.ctx = lettore.ctx;
    this.uscita = this.ctx.createGain();
    this.uscita.connect(lettore.limitatore);
    this.voce = this.ctx.createGain(); // la musica d'attesa
    this.voce.gain.value = QUOTA_MUSICA;
    this.voce.connect(this.uscita);
    this.effetti = new Map();
    this.programmati = new Set(); // gli effetti in programma tra poco
    this.strati = 0;
    this.valori = [0, 0, 0, 0, 0];
    this.pacchi = new Set();
    this.aggiungi('effetti');
  }

  // Un pacco di effetti: quelli che non servono sempre si aggiungono al momento.
  async aggiungi(pacco) {
    if (this.pacchi.has(pacco)) return;
    this.pacchi.add(pacco);
    try {
      const { nomi, pezzi } = await apriPacco(pacco);
      for (let i = 0; i < nomi.length; i++) {
        const buffer = await this.lettore.decodifica(pezzi[i]);
        this.effetti.set(nomi[i], buffer);
        if (this.atteso === nomi[i]) this.suona(nomi[i]);
      }
    } catch (errore) {
      console.warn('Effetti non caricati', errore); // si gioca lo stesso
      this.pacchi.delete(pacco);
    }
  }

  accendi(si) {
    this.uscita.gain.setTargetAtTime(si ? 1 : 0, this.ctx.currentTime, 0.05);
  }

  // altezza: di quanti semitoni alzarlo. fra: tra quanti secondi. dura: se serve solo la fine.
  suona(nome, { forza = 1, altezza = 0, fra = 0, dura = 0 } = {}) {
    const buffer = this.effetti.get(nome);
    if (!buffer) return null;
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = buffer;
    s.playbackRate.value = 2 ** (altezza / 12);
    g.gain.value = forza;
    s.connect(g);
    g.connect(this.uscita);
    const parte = this.ctx.currentTime + fra;
    s.start(parte, dura ? Math.max(0, buffer.duration - dura) : 0);
    if (fra) {
      const attesa = { s, parte };
      this.programmati.add(attesa);
      s.onended = () => this.programmati.delete(attesa);
    }
    return {
      sfuma: (secondi) => {
        const ora = this.ctx.currentTime;
        g.gain.setTargetAtTime(0, ora, secondi / 4);
        s.stop(ora + secondi * 1.5);
      },
    };
  }
  // Cambia la schermata: gli effetti che dovevano ancora cominciare non servono più.
  annulla() {
    for (const { s, parte } of this.programmati) if (parte > this.ctx.currentTime) s.stop();
  }
  // Il primo suono parte con il clic su play, quando il file magari non è ancora arrivato.
  suonaAppenaPuoi(nome) {
    if (this.effetti.has(nome)) this.suona(nome);
    else {
      this.atteso = nome;
      setTimeout(() => (this.atteso = null), 500);
    }
  }

  // --- La musica d'attesa ----------------------------------------------------------------

  // La nota per chi entra per n-esimo: intonata con il brano che sta suonando.
  nota(n) {
    return ((this.brano?.tono ?? 0) + PENTATONICA[n % PENTATONICA.length] + 24) % 24;
  }

  // Di quanti semitoni spostare un suono scritto in do, perché vada d'accordo con il brano.
  tono() {
    return ((this.brano?.tono ?? 0) + 6) % 12 - 6;
  }

  // Suonano le prime n tracce. quota: quanto forte, da 0 a 1.
  attesa(n, quota = 1) {
    const prima = this.strati;
    this.strati = n;
    this.voce.gain.setTargetAtTime(QUOTA_MUSICA * quota, this.ctx.currentTime, 0.3);
    if (!this.voluta) {
      this.voluta = {};
      this.#avanti(this.voluta);
    } else if (prima !== n) this.#regola();
  }

  #regola() {
    if (!this.brano) return;
    const ora = this.ctx.currentTime;
    // Una traccia nuova entra sul battito, non a metà.
    const battito = 60 / this.brano.bpm;
    const quando = Math.max(ora, this.brano.parte + Math.ceil((ora - this.brano.parte) / battito) * battito);
    this.brano.voci.forEach(({ guadagno }, i) => {
      const accesa = i < this.strati;
      guadagno.gain.cancelScheduledValues(ora);
      guadagno.gain.setTargetAtTime(accesa ? 1 : 0, accesa ? quando : ora, accesa ? 0.012 : 0.25);
    });
  }

  // Carica un brano e lo attacca alla fine di quello che sta suonando, senza buchi.
  async #avanti(voluta) {
    const numero = quale;
    let dati;
    const buffer = [];
    try {
      dati = await apriPacco(`attesa-${numero + 1}`);
      for (const p of dati.pezzi) buffer.push(await this.lettore.decodifica(p));
    } catch (errore) {
      console.warn('Musica d\'attesa non caricata', errore);
      this.poi = setTimeout(() => this.voluta === voluta && this.#avanti(voluta), 15_000);
      return;
    }
    if (this.voluta !== voluta) return;
    quale = (numero + 1) % BRANI;
    const vecchio = this.brano;
    const ora = this.ctx.currentTime;
    let parte = ora + 0.12;
    if (vecchio) {
      const giri = Math.ceil((ora + 0.3 - vecchio.parte) / vecchio.durata);
      parte = vecchio.parte + giri * vecchio.durata;
      this.#spegni(vecchio, parte);
    }
    const voci = buffer.map((b, i) => {
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.loopStart = dati.prima;
      s.loopEnd = dati.prima + dati.durata;
      const guadagno = this.ctx.createGain();
      guadagno.gain.value = i < this.strati ? 1 : 0;
      const misura = this.ctx.createAnalyser();
      misura.fftSize = 512;
      s.connect(guadagno);
      guadagno.connect(misura);
      misura.connect(this.voce);
      s.start(parte, dati.prima);
      return { s, guadagno, misura };
    });
    this.brano = { voci, parte, durata: dati.durata, bpm: dati.bpm, tono: dati.tono };
    this.poi = setTimeout(() => this.voluta === voluta && this.#avanti(voluta), Math.max(1000, (parte - ora + dati.durata * GIRI - 8) * 1000));
  }

  #spegni({ voci }, quando) {
    for (const { s } of voci) s.stop(quando);
    // Finito di suonare si lascia andare tutto: decodificato, un brano occupa trenta megabyte.
    voci[0].s.onended = () => voci.forEach(({ s, guadagno, misura }) => [s, guadagno, misura].forEach((x) => x.disconnect()));
  }

  // Si ferma come un nastro a cui hanno staccato la corrente.
  silenzio(subito = false) {
    clearTimeout(this.poi);
    this.voluta = null;
    this.strati = 0;
    const { brano } = this;
    this.brano = null;
    if (!brano) return;
    const ora = this.ctx.currentTime;
    const lungo = subito ? 0.08 : 0.85;
    for (const { s, guadagno } of brano.voci) {
      if (!subito) {
        s.playbackRate.setValueAtTime(1, ora);
        s.playbackRate.linearRampToValueAtTime(0.3, ora + lungo);
      }
      guadagno.gain.cancelScheduledValues(ora);
      guadagno.gain.setTargetAtTime(0, ora + lungo * 0.45, lungo * 0.18);
    }
    this.#spegni(brano, ora + lungo + 0.1);
  }

  // Quanto suona forte adesso ognuna delle cinque tracce, da 0 a 1.
  livelli() {
    for (let i = 0; i < 5; i++) {
      const v = this.brano?.voci[i];
      let ora = 0;
      if (v && i < this.strati) {
        v.dati = v.dati ?? new Uint8Array(512);
        v.misura.getByteTimeDomainData(v.dati);
        let cima = 0;
        for (const x of v.dati) cima = Math.max(cima, Math.abs(x - 128));
        v.massimo = Math.max(cima, (v.massimo ?? 8) * 0.997, 4);
        ora = cima / v.massimo;
      }
      this.valori[i] = Math.max(ora, this.valori[i] * 0.8);
    }
    return this.valori;
  }
}
