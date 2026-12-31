// Quattro indizi per canzone, ognuno di una parola o di un numero, dal meno al più intuitivo: il primo
// compare con la seconda traccia. Il numero davanti è quello della canzone nell'elenco. Chi non ne ha
// si gioca senza.

export const INDIZI = {
  1: ['Circo', 'Cilindro', 'Axl', 'Bambina'], // Sweet Child o' Mine
  2: ['1995', 'Manchester', 'Gallagher', 'Muro'], // Wonderwall
  3: ['1982', 'Guantoni', 'Rocky', 'Tigre'], // Eye of the Tiger
  4: ['1975', 'Opera', 'Malek', 'Galileo'], // Bohemian Rhapsody
  5: ['Landis', '1983', 'Licantropo', 'Halloween'], // Thriller
  6: ['1991', 'Deodorante', 'Kurt', 'Adolescenti'], // Smells Like Teen Spirit
  7: ['Paternità', 'Guanto', 'Tennis', 'Moonwalk'], // Billie Jean
  8: ['1971', 'Occhialini', 'Yoko', 'Pace'], // Imagine
  9: ['1968', 'Julian', 'Paul', 'Nanana'], // Hey Jude
  10: ['Palme', 'Deserto', 'Aquile', 'Albergo'], // Hotel California
  11: ['1971', 'Dirigibile', 'Paradiso', 'Scala'], // Stairway to Heaven
  12: ['2019', 'Toronto', 'Weekend', 'Abbaglianti'], // Blinding Lights
  13: ['2017', 'Sumo', 'Rosso', 'Forma'], // Shape of You
  14: ['2010', 'Tottenham', 'Bicchieri', 'Profondo'], // Rolling in the Deep
  15: ['2009', 'Germanotta', 'Mostro', 'Romanticismo'], // Bad Romance
  16: ['1992', 'Dolly', 'Costner', 'Sempre'], // I Will Always Love You
  17: ['1984', 'Minneapolis', 'Principe', 'Viola'], // Purple Rain
  18: ['1965', 'Uova', 'Quartetto', 'Passato'], // Yesterday
  19: ['Sonno', 'Linguaccia', 'Mick', 'Insoddisfatto'], // (I Can't Get No) Satisfaction
  20: ['1984', 'Venezia', 'Sposa', 'Vergine'], // Like a Virgin
  21: ['Oscar', 'Detroit', '8', 'Spaghetti'], // Lose Yourself
  22: ['2014', 'Bigodini', 'Marte', 'Bruno'], // Uptown Funk
  23: ['Bieber', 'Portorico', 'Reggaeton', 'Lentamente'], // Despacito
  24: ['21', 'Pianoforte', 'Ex', 'Qualcuno'], // Someone Like You
  25: ['1983', 'Stalker', 'Sting', 'Respiro'], // Every Breath You Take
  26: ['1972', 'Meraviglia', 'Gatto', 'Scaramanzia'], // Superstition
  27: ['1992', 'Oxford', 'Thom', 'Strambo'], // Creep
  28: ['Strisce', '2006', 'Popopo', 'Esercito'], // Seven Nation Army
  29: ['2003', 'Fiati', 'Marito', 'Innamorata'], // Crazy in Love
  30: ['2004', 'Violini', 'Hostess', 'Veleno'], // Toxic
  31: ['1998', 'Trecce', 'Liceo', 'Ancora'], // ...Baby One More Time
  32: ['2007', 'Barbados', 'Pioggia', 'Ella'], // Umbrella
  33: ['1977', 'Brian', 'Piedi', 'Battimani'], // We Will Rock You
  34: ['1981', 'Glee', 'Viaggio', 'Crederci'], // Don't Stop Believin'
  35: ['1986', 'Jersey', 'Tommy', 'Preghiera'], // Livin' on a Prayer
  36: ['1980', 'Lutto', 'Angus', 'Nero'], // Back in Black
  37: ['1985', 'Norvegia', 'Matita', 'Fumetto'], // Take On Me
  38: ['1983', 'Wrestling', 'Ragazze', 'Divertimento'], // Girls Just Want to Have Fun
  39: ['1982', 'Weezer', 'Kilimangiaro', 'Continente'], // Africa
  40: ['2001', 'Ibrido', 'Chester', 'Fine'], // In the End
  41: ['2005', 'Gwyneth', 'Organo', 'Aggiustare'], // Fix You
  42: ['2008', 'Frida', 'Trono', 'Evviva'], // Viva la Vida
  43: ['2018', 'Stella', 'Bradley', 'Superficiale'], // Shallow
  44: ['Finneas', 'Verde', 'Duh', 'Cattivo'], // Bad Guy
  45: ['1989', 'Ballerine', 'Haters', 'Scrollare'], // Shake It Off
  46: ['Castello', 'Penna', 'Starbucks', 'Vuoto'], // Blank Space
  47: ['2020', 'Ascensore', 'Galassia', 'Fluttuare'], // Levitating
  48: ['2023', 'Divorzio', 'Montana', 'Fioraio'], // Flowers
  49: ['1984', 'Davide', 'Shrek', 'Messa'], // Hallelujah
  50: ['1975', 'Kingston', 'Rasta', 'Donna'], // No Woman, No Cry
  51: ['1997', 'Flautino', 'Iceberg', 'Titanic'], // My Heart Will Go On
  52: ['1987', 'Newark', 'Ricci', 'Ballare'], // I Wanna Dance with Somebody (Who Loves Me)
  53: ['1976', '17', 'Svezia', 'Regina'], // Dancing Queen
  54: ['Rianimazione', 'Falsetto', 'Travolta', 'Vivo'], // Stayin' Alive
  55: ['2000', 'Harlock', 'Caschi', 'Bis'], // One More Time
  56: ['Eddie', 'Coltelli', 'Gang', 'Sparisci'], // Beat It
  57: ['1977', 'Freddie', 'Coppa', 'Campioni'], // We Are the Champions
  58: ['1980', 'Deacon', 'Morso', 'Polvere'], // Another One Bites the Dust
  59: ['1966', 'Sitar', 'Mercoledì', 'Vernice'], // Paint It, Black
  60: ['1970', 'Saggezza', 'Maria', 'Lascia'], // Let It Be
  61: ['Syd', 'Fiamme', 'Cartolina', 'Qui'], // Wish You Were Here
  62: ['1979', 'Dottore', 'Mattoni', 'Anestesia'], // Comfortably Numb
  63: ['Jeans', 'Veterano', 'Boss', 'America'], // Born in the U.S.A.
  64: ['1987', 'Albero', 'Bono', 'Senza'], // With or Without You
  65: ['1991', 'Stipe', 'Mandolino', 'Fede'], // Losing My Religion
  66: ['1994', 'Dolores', 'Mirtilli', 'Cervelli'], // Zombie
  67: ['Tribunale', 'Marciapiede', 'Archi', 'Agrodolce'], // Bittersweet Symphony
  68: ['Vegas', 'Gelosia', 'Assassini', 'Signore'], // Mr. Brightside
  69: ['1999', 'Videogioco', 'Peperoncini', 'Hollywood'], // Californication
  70: ['1992', 'Telefono', 'Metallo', 'Niente'], // Nothing Else Matters
  71: ['1993', '25', 'Bionde', 'WhatsApp'], // What's Up?
  72: ['1978', 'Gloria', 'Disco', 'Sopravvivere'], // I Will Survive
  73: ['Miami', 'Wham', 'Sax', 'Sussurro'], // Careless Whisper
  74: ['Rosa', 'Marilyn', 'Soldi', 'Materialista'], // Material Girl
  75: ['1996', '5', 'Spezie', 'Zigazig'], // Wannabe
  76: ['Stevie', 'Treccine', 'Pfeiffer', 'Malavita'], // Gangsta's Paradise
  77: ['2009', 'Alicia', 'Mela', 'Grattacielo'], // Empire State of Mind
  78: ['2003', 'Centesimi', 'Compleanno', 'Discoteca'], // In Da Club
  79: ['2008', 'Piscina', 'Carte', 'Bluff'], // Poker Face
  80: ['2009', 'Destino', 'Santi', 'Aureola'], // Halo
  81: ['2012', 'Sia', 'Cielo', 'Carati'], // Diamonds
  82: ['2013', 'Elefante', 'Giungla', 'Ruggito'], // Roar
  83: ['24', 'Cappello', 'Minion', 'Felicità'], // Happy
  84: ['Nile', 'Fenice', 'Robot', 'Fortuna'], // Get Lucky
  85: ['2022', 'Paillettes', 'Direzione', 'Cambiamento'], // As It Was
  86: ['1988', '45', 'Gangster', 'Annie'], // Smooth Criminal
  87: ['1979', 'Jazz', 'Razzo', 'Inarrestabile'], // Don't Stop Me Now
  88: ['1967', 'Satchmo', 'Tromba', 'Mondo'], // What a Wonderful World
  89: ['Mantello', 'Padrino', 'Urlo', 'Bene'], // I Got You (I Feel Good)
  90: ['Parigi', 'Jim', 'Porte', 'Accendino'], // Light My Fire
  91: ['Aberdeen', 'Neonato', 'Cobain', 'Vieni'], // Come As You Are
  92: ['1990', 'Australia', 'Scolaretto', 'Tuono'], // Thunderstruck
  93: ['2000', 'Tunnel', 'Sinatra', 'Vita'], // It's My Life
  94: ['Pagine', 'Spiaggia', 'Stelle', 'Limone'], // Yellow
  95: ['2002', 'Grammy', 'Ticchettio', 'Lancette'], // Clocks
  96: ['2003', 'Praga', 'Meteora', 'Insensibile'], // Numb
  97: ['Solitudine', 'Frusciante', 'Kiedis', 'Ponte'], // Under the Bridge
  98: ['Bufali', 'Berlino', 'Dublino', '1'], // One
  99: ['1997', 'Boyband', 'Ali', 'Custode'], // Angels
  100: ['2006', 'Eyeliner', 'Nonono', 'Clinica'], // Rehab
  101: ['1998', 'Geri', 'Fatine', 'Eternità'], // Viva Forever
  102: ['Download', 'Macchie', 'CeeLo', 'Manicomio'], // Crazy
  103: ['2003', 'Atlanta', '3000', 'Polaroid'], // Hey Ya!
  104: ['Malibu', 'Estate', 'Zucchero', 'Anguria'], // Watermelon Sugar
};
