// I tempi della classifica, in secondi. Li usano la TV, che scopre le righe una alla volta, e i
// telefoni, che dicono a ognuno il suo posto nello stesso momento e non prima.
//
// Le righe si scoprono dall'ultima in su; poi un rullo di tamburi, e chi ha vinto si prende tutto
// lo schermo. n: quanti sono. primi: quanti hanno vinto (di più a pari punti, nessuno se sono tutti
// a zero).

export const RULLO = 1.7;
const passo = (quanti) => Math.min(0.6, 5 / Math.max(1, quanti));

export const quandoVince = (n, primi) => 0.9 + (n - primi) * passo(n - primi) + RULLO;

// i: 0 è il primo della classifica.
export const quandoCompare = (i, n, primi) => (i < primi ? quandoVince(n, primi) + 1 : 0.9 + (n - 1 - i) * passo(n - primi));
