// Gli mp3 del gioco: le tracce a 128 kbit al secondo, la canzone intera a 112. Il numero di byte al
// secondo serve al gioco per sapere a che punto del file sta ogni momento della canzone.
export const KBIT_TRACCE = 128;
export const KBIT_INTERA = 112;
export const BYTE_AL_SECONDO = (KBIT_INTERA * 1000) / 8;
