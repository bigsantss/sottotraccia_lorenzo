// Titolo, artista e copertina scritti dentro un file audio: mp3 (ID3v2), m4a e flac.
// Servono per riconoscere la canzone, e come riserva se la copertina non si trova online.

export function leggiEtichette(memoria) {
  try {
    const b = new Uint8Array(memoria);
    const inizio = testoDi(b, 0, 4);
    if (inizio.startsWith('ID3')) return daId3(b);
    if (inizio === 'fLaC') return daFlac(b);
    if (testoDi(b, 4, 4) === 'ftyp') return daMp4(b);
  } catch {
    // Etichette rovinate: la canzone si può usare lo stesso.
  }
  return {};
}

const testoDi = (b, da, quanti) => String.fromCharCode(...b.subarray(da, da + quanti));
const vista = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const utf8 = (b) => new TextDecoder().decode(b);

const CODIFICHE = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'];
function fine(b, da, doppia) {
  for (let i = da; i < b.length; i += doppia ? 2 : 1) if (!b[i] && (!doppia || !b[i + 1])) return i;
  return b.length;
}

function daId3(b) {
  const versione = b[3];
  const sette = (i) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3];
  const ultimo = Math.min(b.length, 10 + sette(6));
  let i = 10;
  if (b[5] & 0x40) i += versione === 4 ? sette(i) : vista(b).getUint32(i) + 4;
  const corta = versione === 2;
  const testa = corta ? 6 : 10;
  const esito = {};
  while (i + testa < ultimo && b[i]) {
    const nome = testoDi(b, i, corta ? 3 : 4);
    const lungo = corta ? (b[i + 3] << 16) | (b[i + 4] << 8) | b[i + 5] : versione === 4 ? sette(i + 4) : vista(b).getUint32(i + 4);
    const d = b.subarray(i + testa, i + testa + lungo);
    const scritto = () => new TextDecoder(CODIFICHE[d[0]] ?? 'utf-8').decode(d.subarray(1)).split('\0')[0].trim();
    if (nome === 'TIT2' || nome === 'TT2') esito.titolo = scritto();
    if (nome === 'TPE1' || nome === 'TP1') esito.artista = scritto();
    if ((nome === 'APIC' || nome === 'PIC') && !esito.immagine) {
      const doppia = d[0] === 1 || d[0] === 2;
      const dopoTipo = corta ? 4 : fine(d, 1, false) + 1;
      const dopoNota = fine(d, dopoTipo + 1, doppia) + (doppia ? 2 : 1);
      esito.immagine = d.slice(dopoNota);
    }
    i += testa + lungo;
  }
  return esito;
}

function daFlac(b) {
  const v = vista(b);
  const esito = {};
  for (let i = 4, ultimo = false; !ultimo && i + 4 < b.length; ) {
    ultimo = b[i] > 127;
    const tipo = b[i] & 127;
    const lungo = v.getUint32(i) & 0xffffff;
    const da = i + 4;
    if (tipo === 4) {
      let j = da + 4 + v.getUint32(da, true);
      for (let n = v.getUint32(j, true), k = 0; k < n; k++) {
        const quanto = v.getUint32((j += k ? 0 : 4), true);
        const [chiave, ...valore] = utf8(b.subarray(j + 4, j + 4 + quanto)).split('=');
        if (/^title$/i.test(chiave)) esito.titolo ??= valore.join('=').trim();
        if (/^artist$/i.test(chiave)) esito.artista ??= valore.join('=').trim();
        j += 4 + quanto;
      }
    }
    if (tipo === 6 && !esito.immagine) {
      let j = da + 4;
      j += 4 + v.getUint32(j);
      j += 4 + v.getUint32(j) + 16;
      esito.immagine = b.slice(j + 4, j + 4 + v.getUint32(j));
    }
    i = da + lungo;
  }
  return esito;
}

// Le scatole di un m4a: moov > udta > meta > ilst, e lì dentro una per ogni dato.
function daMp4(b) {
  const v = vista(b);
  const scatole = function* (da, a) {
    while (da + 8 <= a) {
      let lungo = v.getUint32(da);
      let testa = 8;
      if (lungo === 1) {
        lungo = Number(v.getBigUint64(da + 8));
        testa = 16;
      }
      if (!lungo) lungo = a - da;
      if (lungo < testa) return;
      yield { nome: testoDi(b, da + 4, 4), da: da + testa, a: Math.min(a, da + lungo) };
      da += lungo;
    }
  };
  const trova = (nome, da, a) => [...scatole(da, a)].find((x) => x.nome === nome);
  let dove = { da: 0, a: b.length };
  for (const nome of ['moov', 'udta', 'meta', 'ilst']) {
    dove = trova(nome, dove.da + (dove.nome === 'meta' ? 4 : 0), dove.a);
    if (!dove) return {};
  }
  const esito = {};
  for (const x of scatole(dove.da, dove.a)) {
    const dato = trova('data', x.da, x.a);
    if (!dato) continue;
    const contenuto = b.subarray(dato.da + 8, dato.a);
    if (x.nome === '\xa9nam') esito.titolo = utf8(contenuto).trim();
    if (x.nome === '\xa9ART') esito.artista = utf8(contenuto).trim();
    if (x.nome === 'covr') esito.immagine = contenuto.slice();
  }
  return esito;
}
