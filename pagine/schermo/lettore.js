// Fa suonare le tracce insieme e sincronizzate, e la canzone originale quando viene svelata.
// Tutto passa per la stessa strada, audio già decodificato in memoria: sulle TV i lettori di
// musica dei browser fanno ognuno a modo suo.

const DISSOLVENZA = 0.3;
const PAUSA_TRA_I_GIRI = 900;
// La canzone svelata arriva a pezzi: vedi Canzone. Questi secondi fanno un numero intero di blocchi
// di mp3 e di campioni, sia a 44,1 sia a 48 kHz: così le giunture combaciano sempre.
const PEZZO = 20.48;
const GIUNTURA = 0.03; // secondi in cui un pezzo lascia il posto a quello dopo

export class Lettore {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    this.volumeFinale = this.ctx.createGain();
    // Tiene a bada i picchi quando le tracce si sommano.
    this.limitatore = this.ctx.createDynamicsCompressor();
    for (const [k, v] of Object.entries({ threshold: -2.5, knee: 2, ratio: 20, attack: 0.002, release: 0.12 })) this.limitatore[k].value = v;
    this.insieme = this.ctx.createGain();
    this.insieme.connect(this.limitatore);
    this.limitatore.connect(this.volumeFinale);
    this.volumeFinale.connect(this.ctx.destination);
    this.voci = [];
    this.da = 0;
    this.suonando = false;
    this.arriva = false; // la canzone deve partire, ma il pezzo che serve non c'è ancora
    this.giro = 0;
    this.durata = 30;
    this.livello = 1;
  }

  get acceso() {
    return this.ctx.state === 'running';
  }

  volume(v) {
    this.volumeFinale.gain.setTargetAtTime(v * v, this.ctx.currentTime, 0.02);
  }

  decodifica(byte) {
    return new Promise((si, no) => {
      const p = this.ctx.decodeAudioData(byte, si, (e) => no(e || new Error('Audio non leggibile')));
      p?.catch?.(() => {});
    });
  }

  // Prepara le cinque tracce da suonare insieme, ancora mute.
  carica(buffer) {
    this.#preparaVoci(buffer);
    this.durata = Math.min(...buffer.map((b) => b.duration));
  }

  // Oppure la canzone originale, che ha una voce sola.
  caricaCanzone(canzone) {
    this.#preparaVoci([null]);
    this.canzone = canzone;
    this.durata = canzone.durata;
  }

  #preparaVoci(buffer) {
    this.zitto();
    this.voci = buffer.map((b) => {
      const guadagno = this.ctx.createGain();
      guadagno.gain.value = 0;
      const misura = this.ctx.createAnalyser();
      misura.fftSize = 1024;
      misura.dati = new Float32Array(1024);
      guadagno.connect(misura);
      misura.connect(this.insieme);
      return { buffer: b, guadagno, misura };
    });
    this.da = 0;
  }

  // Accende le prime n voci. livello: quanto alzare tutto a questo punto della canzone.
  accendi(n, livello, dissolvenza = DISSOLVENZA) {
    const ora = this.ctx.currentTime;
    this.voci.forEach((t, i) => {
      t.guadagno.gain.cancelScheduledValues(ora);
      t.guadagno.gain.setTargetAtTime(i < n ? 1 : 0, ora, dissolvenza / 3);
    });
    this.livello = livello;
    this.insieme.gain.cancelScheduledValues(ora);
    this.insieme.gain.setTargetAtTime(livello, ora, dissolvenza / 3);
  }

  // Abbassa la musica nel passaggio tra una traccia e l'altra.
  sussurra(si) {
    this.insieme.gain.setTargetAtTime(si ? this.livello * 0.25 : this.livello, this.ctx.currentTime, 0.18);
  }

  get tempo() {
    if (!this.suonando) return this.da;
    return Math.max(0, Math.min(this.durata, this.da + this.ctx.currentTime - this.partenza));
  }

  get inCorso() {
    return this.suonando || this.arriva || !!this.inAttesa;
  }

  suona(da = this.tempo) {
    this.#stacca();
    if (!this.voci.length) return;
    this.da = da >= this.durata - 0.05 ? 0 : Math.max(0, da);
    if (this.canzone) return void this.#suonaCanzone();
    this.partenza = this.ctx.currentTime + 0.04;
    this.suonando = true;
    const giro = ++this.giro;
    this.sorgenti = this.voci.map((t) => {
      const s = this.ctx.createBufferSource();
      s.buffer = t.buffer;
      s.connect(t.guadagno);
      s.start(this.partenza, this.da);
      return s;
    });
    // Finito il pezzo si ricomincia, finché tutti non hanno risposto.
    this.sorgenti[0].onended = () => giro === this.giro && this.#daCapo();
  }

  #daCapo() {
    this.suonando = false;
    this.da = 0;
    this.inAttesa = setTimeout(() => {
      this.inAttesa = null;
      this.suona(0);
    }, PAUSA_TRA_I_GIRI);
  }

  // Un pezzo attaccato all'altro. Appena uno comincia si prepara già quello dopo; se la rete è lenta
  // e non fa in tempo, la musica aspetta e riprende da dov'era.
  async #suonaCanzone() {
    const { canzone, giro } = this;
    const { tagli } = canzone;
    const primo = canzone.quale(this.da);
    const ultimo = tagli.length - 2;
    this.suonando = false;
    this.arriva = true;
    let prima = null;
    for (let n = primo; n <= ultimo; n++) {
      let pezzo;
      try {
        // Se si parte quasi alla fine di un pezzo, serve subito anche il prossimo.
        const anche = n === primo && n < ultimo && tagli[n + 1] - this.da < 3 ? canzone.pezzo(n + 1) : null;
        pezzo = await canzone.pezzo(n);
        await anche;
      } catch (errore) {
        await prima?.finita; // intanto si ascolta quello che c'è
        if (giro !== this.giro) return;
        console.error(errore);
        this.arriva = false;
        return this.siFerma?.();
      }
      if (giro !== this.giro) return;
      if (this.arriva) {
        this.arriva = false;
        this.suonando = true;
        this.partenza = this.ctx.currentTime + 0.04;
        prima = null;
      }
      const questa = this.#attacca(pezzo, prima ? tagli[n] : this.da, prima);
      questa.sorgente.onended = () => {
        questa.guadagno.disconnect();
        if (giro === this.giro && n < ultimo && this.sorgenti[this.sorgenti.length - 1] === questa.sorgente) {
          this.da = pezzo.zero + pezzo.buffer.duration;
          this.suonando = false;
          this.arriva = true;
        }
        questa.finisce();
      };
      canzone.tieni(n);
      await prima?.finita;
      if (giro !== this.giro) return;
      prima = questa;
    }
    await prima.finita;
    if (giro === this.giro) this.#daCapo();
  }

  // da: il secondo della canzone in cui questo pezzo entra, sfumando in quello di prima.
  #attacca({ buffer, zero }, da, prima) {
    const { ctx } = this;
    const sorgente = ctx.createBufferSource();
    const guadagno = ctx.createGain();
    sorgente.buffer = buffer;
    sorgente.connect(guadagno);
    guadagno.connect(this.voci[0].guadagno);
    // Tutto su campioni interi: a metà tra due il browser ne inventa uno, e gli acuti si spengono.
    const esatto = (t) => Math.round(t * ctx.sampleRate) / ctx.sampleRate;
    const quando = this.partenza + da - this.da;
    const ora = esatto(Math.max(quando, ctx.currentTime + 0.01));
    guadagno.gain.value = 0; // da subito: il suono può partire un campione prima dell'ora esatta
    guadagno.gain.setValueAtTime(0, ora);
    guadagno.gain.linearRampToValueAtTime(1, ora + GIUNTURA);
    sorgente.start(ora, esatto(Math.max(0, da + ora - quando - zero)));
    if (prima) {
      prima.guadagno.gain.setValueAtTime(1, ora);
      prima.guadagno.gain.linearRampToValueAtTime(0, ora + GIUNTURA);
      prima.sorgente.stop(ora + GIUNTURA);
    }
    this.sorgenti = [...this.sorgenti.slice(-1), sorgente];
    const questa = { sorgente, guadagno };
    questa.finita = new Promise((si) => (questa.finisce = si));
    return questa;
  }

  #stacca() {
    clearTimeout(this.inAttesa);
    this.inAttesa = null;
    this.arriva = false;
    this.giro++;
    for (const s of this.sorgenti ?? []) {
      try {
        s.stop();
      } catch {
        // già finita
      }
      s.disconnect();
    }
    this.sorgenti = [];
  }

  ferma() {
    const t = this.tempo;
    this.#stacca();
    this.da = t;
    this.suonando = false;
  }

  vai(t) {
    t = Math.max(0, Math.min(t, this.durata));
    if (this.inCorso) this.suona(t);
    else this.da = t;
  }

  // Libera anche la memoria: cinque tracce aperte occupano una sessantina di megabyte.
  zitto() {
    this.ferma();
    for (const t of this.voci) {
      t.guadagno.disconnect();
      t.misura.disconnect();
    }
    this.voci = [];
    this.canzone = null;
    this.da = 0;
  }

  // La canzone originale divisa in cinque bande, dai bassi agli acuti, da 0 a 1.
  bande() {
    const a = this.voci[0]?.misura;
    if (!a || !this.suonando) return [0, 0, 0, 0, 0];
    a.righe = a.righe ?? new Uint8Array(a.frequencyBinCount);
    a.cime = a.cime ?? [60, 60, 60, 60, 60];
    a.forze = a.forze ?? [0, 0, 0, 0, 0];
    a.getByteFrequencyData(a.righe);
    const passo = this.ctx.sampleRate / a.fftSize;
    let da = 1;
    return BANDE.map((hz, i) => {
      const fino = Math.max(da + 1, Math.round(hz / passo));
      let somma = 0;
      for (let k = da; k < fino; k++) somma += a.righe[k];
      const media = somma / (fino - da);
      da = fino;
      a.cime[i] = Math.max(media, a.cime[i] * 0.997, 24);
      // Si guarda la parte alta: è lì che una banda va su e giù con la musica.
      const ora = Math.max(0, (media / a.cime[i] - 0.55) / 0.45);
      return (a.forze[i] = Math.max(ora, a.forze[i] * 0.82));
    });
  }

  // Quanto suona forte adesso una traccia, da 0 a 1.
  misura(i) {
    const a = this.voci[i]?.misura;
    if (!a) return 0;
    a.getFloatTimeDomainData(a.dati);
    let e = 0;
    for (const x of a.dati) e += x * x;
    const forte = Math.sqrt(e / a.dati.length);
    // Ogni traccia si misura rispetto al proprio massimo recente.
    a.massimo = Math.max(forte, (a.massimo ?? 0.02) * 0.9985, 0.004);
    const db = 20 * Math.log10(forte / a.massimo + 1e-6);
    const ora = Math.max(0, Math.min(1, 1 + db / 26));
    a.valore = Math.max(ora, (a.valore ?? 0) * 0.86);
    return a.valore;
  }
}

// La canzone svelata si ascolta tutta, ma aperta in una volta sola occuperebbe un centinaio di
// megabyte: troppi per una TV. Si scarica e si apre un pezzo alla volta, e di aperti ce ne sono al
// massimo tre: quello che suona e i suoi vicini.
// scarica(da, per): i byte di un pezzo, a che secondo comincia davvero e quanto dura.
export class Canzone {
  constructor(scarica, decodifica) {
    Object.assign(this, { scarica, decodifica, pezzi: new Map() });
  }

  // Si comincia da quello usato nel gioco: dov'è lo dice chi lo manda.
  async apri() {
    const primo = await this.#prendi(null, PEZZO);
    const { inizio, durata } = primo;
    // Gli altri tagli si contano da lì, all'indietro e in avanti.
    const tagli = [];
    for (let t = inizio; t > 0.2; t -= PEZZO) tagli.unshift(t);
    tagli.unshift(0);
    for (let t = inizio + PEZZO; t < durata - 0.2; t += PEZZO) tagli.push(t);
    tagli.push(durata);
    Object.assign(this, { inizio, durata, tagli });
    this.pezzi.set(this.quale(inizio), Promise.resolve(primo));
    return this;
  }

  // In quale pezzo cade un secondo della canzone.
  quale(secondo) {
    let n = 0;
    while (n < this.tagli.length - 2 && this.tagli[n + 1] <= secondo) n++;
    return n;
  }

  pezzo(n) {
    if (!this.pezzi.has(n)) {
      const arrivo = this.#prendi(this.tagli[n], this.tagli[n + 1] - this.tagli[n]);
      arrivo.catch(() => this.pezzi.delete(n));
      this.pezzi.set(n, arrivo);
    }
    return this.pezzi.get(n);
  }

  async #prendi(da, per) {
    const { byte, ...tratto } = await this.scarica(da, per);
    const buffer = await this.decodifica(byte);
    // Qualche browser salta l'inizio, perché gli manca quello che c'era prima: allora si comincia dopo.
    const perso = tratto.secondi - buffer.duration;
    return { buffer, inizio: tratto.inizio, durata: tratto.durata, zero: tratto.da + (perso > 0.005 ? perso : 0) };
  }

  // Quelli lontani si buttano: se servono di nuovo si riscaricano.
  tieni(n) {
    for (const k of [...this.pezzi.keys()]) if (Math.abs(k - n) > 1) this.pezzi.delete(k);
  }
}

// Dove finisce ognuna delle cinque bande, in hertz: dai colpi di cassa ai piatti.
const BANDE = [130, 420, 1300, 4200, 12000];

// Il disegno dell'onda: il punto più alto in ogni colonnina.
export function picchi(buffer, colonne) {
  const canali = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const passo = buffer.length / colonne;
  const v = new Float32Array(colonne);
  let massimo = 1e-4;
  for (let k = 0; k < colonne; k++) {
    let p = 0;
    for (const c of canali) {
      for (let i = Math.floor(k * passo); i < (k + 1) * passo; i += 3) p = Math.max(p, Math.abs(c[i]));
    }
    v[k] = p;
    massimo = Math.max(massimo, p);
  }
  return v.map((x) => (x / massimo) ** 0.8);
}
