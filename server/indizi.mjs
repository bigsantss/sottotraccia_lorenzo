// Quattro indizi per canzone, ognuno di una parola sola, dal meno al più intuitivo: il primo compare
// con la seconda traccia. Parlano sempre della canzone: che cosa racconta, il video, chi la canta, il
// titolo. Il numero davanti è quello della canzone nell'elenco; accanto al titolo c'è il perché degli
// indizi meno ovvi. Chi non ne ha si gioca senza.

export const INDIZI = {
  1: ['Sorriso', 'Cilindro', 'Pistole', 'Bambina'], // Sweet Child o' Mine: il sorriso di lei, il cilindro di Slash, «Guns»
  2: ['Fratelli', 'Manchester', 'Gallagher', 'Muro'], // Wonderwall: i due fratelli degli Oasis, «wall»
  3: ['Sfida', 'Guantoni', 'Rocky', 'Tigre'], // Eye of the Tiger: è la canzone di Rocky III
  4: ['Mamma', 'Opera', 'Mercury', 'Galileo'], // Bohemian Rhapsody: si confessa alla mamma, poi c'è la parte lirica
  5: ['Cimitero', 'Licantropo', 'Halloween', 'Brividi'], // Thriller: tutto dal video, «thrill» è il brivido
  6: ['Cheerleader', 'Grunge', 'Kurt', 'Odore'], // Smells Like Teen Spirit: le cheerleader del video, «smells»
  7: ['Amante', 'Paternità', 'Guanto', 'Moonwalk'], // Billie Jean: lei dice che il figlio è suo; qui fece il primo moonwalk
  8: ['Utopia', 'Occhialini', 'Sognatore', 'Pace'], // Imagine: gli occhialini di Lennon
  9: ['Conforto', 'Liverpool', 'McCartney', 'Nanana'], // Hey Jude: scritta per consolare un bambino, e il coro finale
  10: ['Deserto', 'Palme', 'Aquile', 'Albergo'], // Hotel California: la strada nel deserto, le palme in copertina, «Eagles»
  11: ['Oro', 'Dirigibile', 'Paradiso', 'Scala'], // Stairway to Heaven: lei crede che tutto ciò che luccica sia oro; «Zeppelin»
  12: ['Insonnia', 'Vegas', 'Weekend', 'Abbaglianti'], // Blinding Lights: non riesce a dormire, il video è a Las Vegas
  13: ['Bar', 'Calamita', 'Corpo', 'Forma'], // Shape of You: si conoscono al bar e si attirano come calamite
  14: ['Cicatrici', 'Fuoco', 'Adele', 'Profondo'], // Rolling in the Deep: il fuoco nel cuore e le cicatrici dell'amore
  15: ['Vendetta', 'Eccentrica', 'Germanotta', 'Romanticismo'], // Bad Romance: vuole amore e vendetta; è il cognome di Lady Gaga
  16: ['Addio', 'Costner', 'Bodyguard', 'Sempre'], // I Will Always Love You: è un addio, dal film con Kevin Costner
  17: ['Motocicletta', 'Principe', 'Pioggia', 'Viola'], // Purple Rain: Prince in moto sulla copertina
  18: ['Ombra', 'Nostalgia', 'Scarafaggi', 'Passato'], // Yesterday: un'ombra sopra di lui; il soprannome dei Beatles
  19: ['Pubblicità', 'Linguaccia', 'Jagger', 'Insoddisfatto'], // Satisfaction: ce l'ha con la pubblicità; la lingua è il simbolo degli Stones
  20: ['Venezia', 'Sposa', 'Ciccone', 'Vergine'], // Like a Virgin: il video a Venezia vestita da sposa; il cognome di Madonna
  21: ['Occasione', 'Detroit', 'Rapper', 'Perdersi'], // Lose Yourself: un'occasione sola da non sprecare
  22: ['Limousine', 'Quartiere', 'Marte', 'Bruno'], // Uptown Funk: «uptown» sono i quartieri alti, «Mars» è Marte
  23: ['Tormentone', 'Portorico', 'Reggaeton', 'Lentamente'], // Despacito
  24: ['Matrimonio', 'Rimpianto', 'Ex', 'Qualcuno'], // Someone Like You: scopre che lui si è sposato
  25: ['Stalker', 'Polizia', 'Sting', 'Respiro'], // Every Breath You Take: ti guarda sempre; «Police»
  26: ['Specchio', 'Tredici', 'Stevie', 'Scaramanzia'], // Superstition: lo specchio rotto e il numero tredici
  27: ['Speciale', 'Inadeguato', 'Radio', 'Strambo'], // Creep: lei è speciale, lui si sente fuori posto; «Radiohead»
  28: ['Strisce', 'Mondiali', 'Popopo', 'Esercito'], // Seven Nation Army: «White Stripes», il coro dei Mondiali 2006
  29: ['Tacchi', 'Marito', 'Follia', 'Innamorata'], // Crazy in Love: i tacchi del video; Jay-Z poi l'ha sposata
  30: ['Dipendenza', 'Hostess', 'Britney', 'Veleno'], // Toxic: la hostess del video
  31: ['Solitudine', 'Trecce', 'Scolaretta', 'Ancora'], // ...Baby One More Time: trecce e divisa del video
  32: ['Riparo', 'Rihanna', 'Pioggia', 'Ella'], // Umbrella: «ella ella ella»
  33: ['Fango', 'Stadio', 'Piedi', 'Battimani'], // We Will Rock You: il fango in faccia; piedi, piedi, mani
  34: ['Mezzanotte', 'Treno', 'Viaggio', 'Crederci'], // Don't Stop Believin': il treno di mezzanotte; «Journey» è viaggio
  35: ['Sciopero', 'Gina', 'Tommy', 'Preghiera'], // Livin' on a Prayer: Tommy è in sciopero, Gina lavora per due
  36: ['Lutto', 'Corrente', 'Ritorno', 'Nero'], // Back in Black: in ricordo del loro cantante; AC/DC è la corrente elettrica
  37: ['Acuto', 'Norvegia', 'Matita', 'Fumetto'], // Take On Me: l'acuto del ritornello, il video disegnato a matita
  38: ['Genitori', 'Cyndi', 'Ragazze', 'Divertimento'], // Girls Just Want to Have Fun: i genitori la sgridano
  39: ['Tamburi', 'Pioggia', 'Kilimangiaro', 'Continente'], // Africa: i tamburi nella notte e la pioggia benedetta
  40: ['Tempo', 'Inutile', 'Chester', 'Fine'], // In the End: alla fine non è servito a niente
  41: ['Lacrime', 'Luci', 'Martin', 'Aggiustare'], // Fix You: le luci che riportano a casa; Chris Martin
  42: ['Gerusalemme', 'Campane', 'Trono', 'Evviva'], // Viva la Vida: un re caduto sente le campane di Gerusalemme
  43: ['Oscar', 'Duetto', 'Stella', 'Superficiale'], // Shallow: Oscar per la canzone, dal film «A Star Is Born»
  44: ['Sussurri', 'Duh', 'Eilish', 'Cattivo'], // Bad Guy: la canta sussurrando, e dice «duh»
  45: ['Critiche', 'Ballerine', 'Taylor', 'Scuotere'], // Shake It Off: se ne infischia delle critiche
  46: ['Castello', 'Lista', 'Penna', 'Vuoto'], // Blank Space: la lista degli ex e il clic della penna
  47: ['Luna', 'Galassia', 'Dua', 'Fluttuare'], // Levitating
  48: ['Divorzio', 'Indipendenza', 'Miley', 'Fioraio'], // Flowers: dopo il divorzio i fiori se li compra da sola
  49: ['Accordo', 'Davide', 'Shrek', 'Messa'], // Hallelujah: l'accordo segreto di re Davide; si sente in Shrek
  50: ['Giamaica', 'Rasta', 'Pianto', 'Donna'], // No Woman, No Cry
  51: ['Oceano', 'Céline', 'Titanic', 'Cuore'], // My Heart Will Go On
  52: ['Calore', 'Pista', 'Whitney', 'Ballare'], // I Wanna Dance with Somebody: vuole sentire il calore di qualcuno, in pista
  53: ['Venerdì', 'Diciassette', 'Svezia', 'Regina'], // Dancing Queen: venerdì sera, e lei ha diciassette anni
  54: ['Falsetto', 'Febbre', 'Travolta', 'Vivo'], // Stayin' Alive: è nella Febbre del sabato sera
  55: ['Festeggiare', 'Francesi', 'Caschi', 'Bis'], // One More Time: ancora una volta, a festeggiare
  56: ['Coltelli', 'Gang', 'Jackson', 'Sparisci'], // Beat It: la rissa tra bande del video
  57: ['Perdenti', 'Freddie', 'Coppa', 'Vittoria'], // We Are the Champions: non c'è tempo per i perdenti
  58: ['Proiettili', 'Queen', 'Morso', 'Polvere'], // Another One Bites the Dust: gli spari del testo
  59: ['Porta', 'Sitar', 'Pietre', 'Vernice'], // Paint It, Black: vede una porta rossa e la vuole nera; «Stones»
  60: ['Saggezza', 'Baronetti', 'Maria', 'Lascia'], // Let It Be: le parole sagge di Maria
  61: ['Amico', 'Mancanza', 'Cartolina', 'Qui'], // Wish You Were Here: per l'amico Syd; è la frase da cartolina
  62: ['Puntura', 'Dottore', 'Mattoni', 'Anestesia'], // Comfortably Numb: la visita del dottore; «The Wall»
  63: ['Jeans', 'Vietnam', 'Boss', 'America'], // Born in the U.S.A.: i jeans in copertina, un reduce del Vietnam
  64: ['Tormento', 'Irlanda', 'Bono', 'Senza'], // With or Without You
  65: ['Angolo', 'Mandolino', 'Confessione', 'Fede'], // Losing My Religion: lui è quello nell'angolo
  66: ['Bombe', 'Irlanda', 'Dolores', 'Cervelli'], // Zombie: contro le bombe del conflitto in Irlanda del Nord
  67: ['Soldi', 'Marciapiede', 'Orchestra', 'Agrodolce'], // Bittersweet Symphony: schiavi dei soldi; la camminata del video
  68: ['Tradimento', 'Gelosia', 'Assassini', 'Signore'], // Mr. Brightside: «Killers», «Mr.»
  69: ['Celebrità', 'Videogioco', 'Peperoncini', 'Hollywood'], // Californication: il video è un videogioco
  70: ['Fiducia', 'Lontananza', 'Metallo', 'Niente'], // Nothing Else Matters: vicini anche se lontani; «Metallica»
  71: ['Venticinque', 'Urlo', 'Bionde', 'WhatsApp'], // What's Up?: ha venticinque anni e urla; WhatsApp è un gioco di parole su «what's up»
  72: ['Abbandono', 'Serratura', 'Gloria', 'Sopravvivere'], // I Will Survive: doveva cambiare la serratura
  73: ['Colpa', 'Wham', 'Sassofono', 'Sussurro'], // Careless Whisper: chi ha la coscienza sporca non balla più
  74: ['Marilyn', 'Ciccone', 'Soldi', 'Materialista'], // Material Girl: nel video fa Marilyn Monroe; il cognome di Madonna
  75: ['Amiche', 'Cinque', 'Spezie', 'Zigazig'], // Wannabe: prima vengono le amiche; «Spice»
  76: ['Strada', 'Rap', 'Malavita', 'Paradiso'], // Gangsta's Paradise
  77: ['Sogni', 'Alicia', 'Mela', 'Grattacielo'], // Empire State of Mind: New York, la Grande Mela dove nascono i sogni
  78: ['Champagne', 'Centesimi', 'Compleanno', 'Discoteca'], // In Da Club: «50 Cent»
  79: ['Azzardo', 'Gaga', 'Carte', 'Bluff'], // Poker Face
  80: ['Muri', 'Beyoncé', 'Santi', 'Aureola'], // Halo: i muri che aveva alzato e che crollano
  81: ['Cielo', 'Barbados', 'Brillare', 'Carati'], // Diamonds: diamanti nel cielo; Rihanna viene da lì
  82: ['Coraggio', 'Giungla', 'Katy', 'Ruggito'], // Roar: il video è nella giungla
  83: ['Cappello', 'Applausi', 'Minion', 'Felicità'], // Happy: il cappellone di Pharrell; è in Cattivissimo me 2
  84: ['Fenice', 'Notte', 'Robot', 'Fortuna'], // Get Lucky: comincia con la fenice, svegli tutta la notte
  85: ['Gravità', 'Cambiamento', 'Harry', 'Prima'], // As It Was: niente è più com'era prima
  86: ['Finestra', 'Gangster', 'Annie', 'Criminale'], // Smooth Criminal: entra dalla finestra; Annie, stai bene?
  87: ['Euforia', 'Razzo', 'Freddie', 'Inarrestabile'], // Don't Stop Me Now: è un razzo diretto su Marte
  88: ['Arcobaleno', 'Alberi', 'Tromba', 'Mondo'], // What a Wonderful World: quello che vede; la tromba di Armstrong
  89: ['Soul', 'James', 'Urlo', 'Bene'], // I Got You (I Feel Good): l'urlo con cui comincia
  90: ['Notte', 'Morrison', 'Porte', 'Accendino'], // Light My Fire: incendiare la notte; «Doors»
  91: ['Nemico', 'Memoria', 'Cobain', 'Vieni'], // Come As You Are: da amico o da nemico; canta proprio «memoria»
  92: ['Australia', 'Scolaretto', 'Fulmine', 'Tuono'], // Thunderstruck: Angus suona vestito da scolaretto
  93: ['Autostrada', 'Sinatra', 'Jovi', 'Vita'], // It's My Life: il cuore è un'autostrada, e cita Sinatra
  94: ['Pelle', 'Spiaggia', 'Stelle', 'Limone'], // Yellow: guarda le stelle; il video è sulla spiaggia
  95: ['Maree', 'Martin', 'Ticchettio', 'Lancette'], // Clocks: nuota contro la marea; Chris Martin
  96: ['Aspettative', 'Pressione', 'Chester', 'Insensibile'], // Numb: stufo di essere come lo vogliono gli altri
  97: ['Solitudine', 'Città', 'Peperoncini', 'Ponte'], // Under the Bridge: la sua unica amica è la città
  98: ['Fratellanza', 'Dublino', 'Bono', 'Unico'], // One: sorelle e fratelli, una vita sola
  99: ['Protezione', 'Robbie', 'Ali', 'Custode'], // Angels
  100: ['Papà', 'Amy', 'Nonono', 'Clinica'], // Rehab: anche il papà dice che sta bene
  101: ['Ricordi', 'Fatine', 'Spezie', 'Eternità'], // Viva Forever: le fatine del video; «Spice»
  102: ['Controllo', 'Mente', 'Psichiatra', 'Manicomio'], // Crazy: ha perso la testa, ma credi davvero di avere tu il controllo?
  103: ['Coppia', 'Ghiaccio', 'Polaroid', 'Ehi'], // Hey Ya!: una coppia in crisi; freddo come il ghiaccio
  104: ['Fragole', 'Estate', 'Harry', 'Anguria'], // Watermelon Sugar: sa di fragole in una sera d'estate
};
