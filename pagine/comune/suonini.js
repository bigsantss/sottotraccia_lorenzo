// Gli effetti dei telefoni: brevi, e si sentono solo dopo il primo tocco, come vogliono i browser.

import { apriPacco } from './pacco.js';
import { ricordi } from './comune.js';

let ctx = null;
let acceso = ricordi.leggi('suonini') !== 'no';
const pronti = new Map();
const pacchi = new Set(['telefono']);
const apri = (pacco) => apriPacco(pacco).then(({ nomi, pezzi }) => nomi.forEach((nome, i) => ctx.decodeAudioData(pezzi[i], (b) => pronti.set(nome, b), () => {}))).catch(() => {});

// Un altro pacco di suoni, che non serve sempre.
export function aggiungiSuonini(pacco) {
  if (pacchi.has(pacco)) return;
  pacchi.add(pacco);
  if (ctx) apri(pacco);
}

// I browser lo permettono solo dentro un tocco.
function sveglia() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      pacchi.forEach(apri);
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch {
    // Senza suoni si gioca lo stesso.
  }
}
document.addEventListener('click', sveglia, true);

export function suonino(nome, forza = 1) {
  const buffer = pronti.get(nome);
  if (!acceso || !buffer || ctx.state !== 'running' || document.hidden) return;
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  s.buffer = buffer;
  g.gain.value = forza;
  s.connect(g);
  g.connect(ctx.destination);
  s.start();
}

export const conSuonini = () => acceso;
export function cambiaSuonini() {
  acceso = !acceso;
  ricordi.scrivi('suonini', acceso ? null : 'no');
  return acceso;
}
