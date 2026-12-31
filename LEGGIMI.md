# Sottotraccia di Capodanno

È il gioco di sempre, con le 104 canzoni già decise. In lobby ci sono solo il codice e i giocatori: chi lo porta alla festa accende la TV e gioca, senza inserire niente.

I file delle canzoni li carichi tu, una volta sola, dal computer.

## Pubblicarlo

**1. GitHub.** Crea un repository nuovo e **privato**, per esempio `sottotraccia-capodanno`. Premi *uploading an existing file* e trascina tutto il **contenuto** di questa cartella (non la cartella intera). Aspetta che i file finiscano di caricarsi, poi conferma.

**2. Vercel.** *Add New*, *Project*, scegli il repository nuovo e *Import*. Non cambiare le impostazioni e premi *Deploy*.

**3. I due archivi.** Nel progetto nuovo apri *Storage* e collega gli archivi che usi già per l'altro gioco: il **Blob** e **Upstash for Redis**. I due giochi non si mescolano: questo tiene tutto in una cartella sua, `capodanno`, e le partite restano separate.

Se invece li vuoi nuovi: **Blob** con accesso **Private** e **Upstash for Redis** con piano **Free**, tutti e due nella regione Frankfurt.

**4. Ripubblica.** *Deployments*, tre puntini sull'ultimo, *Redeploy*. Serve perché il sito si accorga degli archivi.

L'indirizzo del gioco è quello sotto *Domains*, del tipo `nome-progetto.vercel.app`. Se manca qualcosa, la pagina scrive che cosa.

## Caricare le canzoni

1. Metti tutti i file audio in una cartella del computer. Nel nome ci deve essere il titolo, meglio se con l'artista: `Queen - Bohemian Rhapsody.mp3`. Vanno bene mp3, m4a, wav, flac e ogg.
2. Con **Chrome**, dal computer, apri l'indirizzo del gioco con `/canzoni` in fondo.
3. Trascina la cartella nella pagina.

Al resto pensa la pagina: riconosce ogni canzone, sceglie i 30 secondi, separa le cinque tracce, cerca la copertina dell'album. Se di un file non capisce la canzone, te lo chiede.

Gli strumenti li separa il tuo computer, una canzone alla volta. Finita la prima, la pagina scrive quanto manca. Lasciala aperta e in primo piano, con il computer attaccato alla corrente. Se si interrompe, riaprila e trascina di nuovo la stessa cartella: quelle già fatte le salta.

Con *Controlla* si ascoltano le tracce, si sposta il pezzo di 30 secondi, si cambia il file o la copertina. Si può giocare anche se manca qualche canzone: ne bastano 3.

**Non caricare mai le canzoni su GitHub.** Stanno nel Blob, che è privato.

## Alla festa

1. Sulla TV si apre il browser e si scrive l'indirizzo del gioco.
2. Si preme play.
3. Ognuno inquadra il codice con il telefono. Il primo che entra è l'host: sceglie quante canzoni giocare e avvia la partita dal suo telefono.

L'host può togliere gli indizi e può mettere il tempo: da 15 a 60 secondi per ogni traccia. Chi non risponde in tempo ha sbagliato, e si passa alla traccia dopo. Ogni partita riparte con gli indizi e senza tempo.

Se la TV ha un browser troppo vecchio (prima del 2019 circa) serve un computer o una chiavetta collegati alla TV.

Non c'è password, e la pagina `/canzoni` non è collegata da nessuna parte: chi la conosce può cambiare le canzoni, quindi tienila per te. Durante una partita resta chiusa, perché lì ci sono i titoli.

## Gli indizi

Stanno in `server/indizi.mjs`: il numero è quello della canzone in `server/elenco.mjs`. Una canzone senza indizi si gioca lo stesso.

## Quanto ci sta nel piano gratuito

Le 104 canzoni occupano circa 650 MB. Il piano gratuito ne dà 1000 in tutto, contando anche quelle dell'altro gioco: oltre, Vercel blocca l'archivio per 30 giorni. Quanto è pieno si vede in *Storage*, aprendo il Blob. Passata la festa, per liberare spazio si può cancellare lì la cartella `capodanno`.

## Se qualcosa non va

- **La pagina dice che manca qualcosa**: rifai i punti 3 e 4.
- **«Serve un computer»**: la pagina delle canzoni è aperta da un telefono o da un browser vecchio. Aprila da un computer con Chrome aggiornato.
- **Gli errori**: su Vercel, nel progetto, *Logs*.

## Com'è fatto

- `api/`: le funzioni. `gioco` risponde alle pagine, `cura` fa le pulizie una volta al giorno.
- `server/`: le regole della partita, le stanze, l'elenco delle canzoni con gli indizi, le copertine.
- `pagine/`: TV, telefoni e canzoni. In `pagine/canzoni/laboratorio/` c'è il lavoro sull'audio, che gira nel browser. `costruisci.mjs` mette tutto in `public/`.
- `modello/`: le reti che separano e riconoscono gli strumenti.
