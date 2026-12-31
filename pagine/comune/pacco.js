// I suoni viaggiano a pacchi: ogni file .bin contiene una descrizione (4 byte dicono quanto è lunga)
// e poi gli mp3 in fila.

// Il browser li tiene per sempre: chi cambia un pacco gli cambia anche il numero.
const VERSIONE = { effetti: 2 };

const arrivi = new Map();
export function scarica(nome) {
  if (!arrivi.has(nome)) {
    const arrivo = fetch(`/suoni/${nome}.bin?${VERSIONE[nome] ?? 1}`).then((r) => {
      if (!r.ok) throw new Error(`${nome}: ${r.status}`);
      return r.arrayBuffer();
    });
    arrivo.catch(() => arrivi.delete(nome));
    arrivi.set(nome, arrivo);
  }
  return arrivi.get(nome);
}

export async function apriPacco(nome) {
  const tutto = await scarica(nome);
  const lungo = new DataView(tutto).getUint32(0, true);
  const dati = JSON.parse(new TextDecoder().decode(new Uint8Array(tutto, 4, lungo)));
  let da = 4 + lungo;
  return { ...dati, pezzi: dati.pesi.map((n) => tutto.slice(da, (da += n))) };
}
