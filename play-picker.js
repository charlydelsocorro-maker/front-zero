// FRONT ZÉRO — [play-picker] Partie rapide in two clear steps (player, 5/12: « un menu où on sélectionne son mode et ensuite sa carte »).
//  - On the home, the Partie rapide card shows the current choice (mode, its format and length, the map or maps) with « Changer »; JOUER MAINTENANT
//    still plays in one click with the last choice. The mode chips stay in the page, hidden (their data-fid hub:mode:<id> keep working for tests).
//  - Step 1 (flow 'pick'): one card per online mode: a picture seen from the sky with a briefing drawn over it, the name, the format, one line of
//    rules, the length, the players, and how many people play it right now in the public matches (only when the server list says so).
//  - Step 2 (flow 'pickmap'): « Toutes les cartes » (the default and the fastest) or one or several maps, with their real pictures; kept per mode.
//  - JOUER (both steps) starts the quick play of menu-flow.js; online-ui.js reads the chosen maps through kit.quickMaps (sent as mp: room-list.js).
// Loaded by menu-flow.js (guarded: without this file the home keeps its mode chips). Static pictures and CSS only: no loop, no canvas; the public
// list is read every 20 s while step 1 is on screen, never during a match.
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {       // fr, en, es, de, pt, it
  modeT: ['Choisis ton mode', 'Choose your mode', 'Elige tu modo', 'Wähle deinen Modus', 'Escolhe o teu modo', 'Scegli la modalità'],
  modeSub: ['Chaque mode a ses règles et sa durée. Clique sur un mode, puis choisis ta carte.', 'Each mode has its own rules and length. Click a mode, then choose your map.', 'Cada modo tiene sus reglas y su duración. Haz clic en un modo y luego elige tu mapa.', 'Jeder Modus hat eigene Regeln und eine eigene Dauer. Klicke auf einen Modus und wähle dann deine Karte.', 'Cada modo tem as suas regras e a sua duração. Clica num modo e depois escolhe o teu mapa.', 'Ogni modalità ha regole e durata proprie. Clicca su una modalità, poi scegli la mappa.'],
  mapT: ['Choisis ta carte', 'Choose your map', 'Elige tu mapa', 'Wähle deine Karte', 'Escolhe o teu mapa', 'Scegli la mappa'],
  mapSub: ['Une carte ou plusieurs. « Toutes les cartes » trouve une partie le plus vite.', 'One map or several. “All maps” finds a match the fastest.', 'Uno o varios mapas. «Todos los mapas» encuentra partida más rápido.', 'Eine oder mehrere Karten. „Alle Karten“ findet am schnellsten ein Match.', 'Um mapa ou vários. «Todos os mapas» encontra partida mais depressa.', 'Una mappa o più. «Tutte le mappe» trova una partita più in fretta.'],
  step1: ['Mode', 'Mode', 'Modo', 'Modus', 'Modo', 'Modalità'],
  step2: ['Carte', 'Map', 'Mapa', 'Karte', 'Mapa', 'Mappa'],
  stepsLabel: ['Étapes', 'Steps', 'Pasos', 'Schritte', 'Passos', 'Passaggi'],
  anyT: ['Toutes les cartes', 'All maps', 'Todos los mapas', 'Alle Karten', 'Todos os mapas', 'Tutte le mappe'],
  anyD: ['Le plus rapide pour trouver des joueurs', 'The fastest way to find players', 'Lo más rápido para encontrar jugadores', 'Am schnellsten Mitspieler finden', 'O mais rápido para encontrar jogadores', 'Il modo più rapido per trovare giocatori'],
  anyTag: ['Recommandé', 'Recommended', 'Recomendado', 'Empfohlen', 'Recomendado', 'Consigliato'],
  nMaps: ['{n} cartes', '{n} maps', '{n} mapas', '{n} Karten', '{n} mapas', '{n} mappe'],
  play: ['Jouer', 'Play', 'Jugar', 'Spielen', 'Jogar', 'Gioca'],
  change: ['Changer', 'Change', 'Cambiar', 'Ändern', 'Mudar', 'Cambia'],
  changeAria: ['Changer de mode ou de carte : {v}', 'Change mode or map: {v}', 'Cambiar de modo o de mapa: {v}', 'Modus oder Karte ändern: {v}', 'Mudar de modo ou de mapa: {v}', 'Cambia modalità o mappa: {v}'],
  next: ['Choisir la carte', 'Choose the map', 'Elegir el mapa', 'Karte wählen', 'Escolher o mapa', 'Scegli la mappa'],
  yourGame: ['Ta partie', 'Your match', 'Tu partida', 'Dein Match', 'A tua partida', 'La tua partita'],
  mapK: ['Carte', 'Map', 'Mapa', 'Karte', 'Mapa', 'Mappa'],
  mapsK: ['Cartes', 'Maps', 'Mapas', 'Karten', 'Mapas', 'Mappe'],
  playing: ['{n} en jeu', '{n} playing', '{n} jugando', '{n} im Spiel', '{n} a jogar', '{n} in gioco'],
  playingT: ['Joueurs dans les parties publiques de ce mode, en ce moment', 'Players in this mode’s public matches right now', 'Jugadores en las partidas públicas de este modo ahora mismo', 'Spieler gerade in öffentlichen Matches dieses Modus', 'Jogadores nas partidas públicas deste modo neste momento', 'Giocatori nelle partite pubbliche di questa modalità in questo momento'],
  isNew: ['Nouveau', 'New', 'Nuevo', 'Neu', 'Novo', 'Nuovo'],
  chosen: ['Ton mode', 'Your mode', 'Tu modo', 'Dein Modus', 'O teu modo', 'La tua modalità'],
  durT: ['Durée', 'Length', 'Duración', 'Dauer', 'Duração', 'Durata'],
  plT: ['Joueurs', 'Players', 'Jugadores', 'Spieler', 'Jogadores', 'Giocatori'],
  sizeT: ['Taille', 'Size', 'Tamaño', 'Größe', 'Tamanho', 'Dimensione'],
  sizeS: ['Petite', 'Small', 'Pequeño', 'Klein', 'Pequeno', 'Piccola'],
  sizeM: ['Moyenne', 'Medium', 'Mediano', 'Mittel', 'Médio', 'Media'],
  sizeL: ['Grande', 'Large', 'Grande', 'Groß', 'Grande', 'Grande'],
  sizeXL: ['Très grande', 'Very large', 'Muy grande', 'Sehr groß', 'Muito grande', 'Molto grande'],
  // the format: who plays against whom
  whoFfa: ['Chacun pour soi', 'Every soldier for themselves', 'Todos contra todos', 'Jeder gegen jeden', 'Cada um por si', 'Tutti contro tutti'],
  whoTeam: ['Équipe contre équipe', 'Team against team', 'Equipo contra equipo', 'Team gegen Team', 'Equipa contra equipa', 'Squadra contro squadra'],
  whoAtk: ['Attaque contre défense', 'Attack against defence', 'Ataque contra defensa', 'Angriff gegen Verteidigung', 'Ataque contra defesa', 'Attacco contro difesa'],
  whoSab: ['Saboteurs contre Garde', 'Saboteurs against the Guard', 'Saboteadores contra la Guardia', 'Saboteure gegen die Wache', 'Sabotadores contra a Guarda', 'Sabotatori contro la Guardia'],
  whoCoop: ['Tous ensemble', 'All together', 'Todos juntos', 'Alle zusammen', 'Todos juntos', 'Tutti insieme'],
  whoSquad: ['Équipes de {n}', 'Squads of {n}', 'Equipos de {n}', 'Teams zu {n}', 'Equipas de {n}', 'Squadre da {n}'],
  // how many
  capPlayers: ['Jusqu’à {n} joueurs', 'Up to {n} players', 'Hasta {n} jugadores', 'Bis zu {n} Spieler', 'Até {n} jogadores', 'Fino a {n} giocatori'],
  capVs: ['Jusqu’à {n} contre {n}', 'Up to {n} vs {n}', 'Hasta {n} contra {n}', 'Bis zu {n} gegen {n}', 'Até {n} contra {n}', 'Fino a {n} contro {n}'],
  capFixed: ['{n} contre {n}', '{n} vs {n}', '{n} contra {n}', '{n} gegen {n}', '{n} contra {n}', '{n} contro {n}'],
  capSoldiers: ['{n} soldats', '{n} soldiers', '{n} soldados', '{n} Soldaten', '{n} soldados', '{n} soldati'],
  // how long
  timeUpTo: ['Jusqu’à {n} min', 'Up to {n} min', 'Hasta {n} min', 'Bis zu {n} Min.', 'Até {n} min', 'Fino a {n} min'],
  timeRange: ['{a} à {b} min', '{a} to {b} min', '{a} a {b} min', '{a} bis {b} Min.', '{a} a {b} min', 'Da {a} a {b} min'],
  waves: ['{n} vagues', '{n} waves', '{n} oleadas', '{n} Wellen', '{n} vagas', '{n} ondate'],
  // one line of rules
  ruleFfa: ['Tout le monde contre tout le monde : 60 éliminations pour gagner.', 'Everyone against everyone: 60 eliminations to win.', 'Todos contra todos: 60 eliminaciones para ganar.', 'Alle gegen alle: 60 Eliminierungen zum Sieg.', 'Todos contra todos: 60 eliminações para vencer.', 'Tutti contro tutti: 60 eliminazioni per vincere.'],
  ruleTdm: ['Deux équipes : la première à 150 éliminations gagne.', 'Two teams: the first to 150 eliminations wins.', 'Dos equipos: gana el primero en llegar a 150 eliminaciones.', 'Zwei Teams: Wer zuerst 150 Eliminierungen hat, gewinnt.', 'Duas equipas: vence a primeira a chegar às 150 eliminações.', 'Due squadre: vince la prima che arriva a 150 eliminazioni.'],
  ruleDom: ['Prends et tiens trois zones : 400 points pour gagner.', 'Take and hold three zones: 400 points to win.', 'Toma y mantén tres zonas: 400 puntos para ganar.', 'Erobere und halte drei Zonen: 400 Punkte zum Sieg.', 'Toma e mantém três zonas: 400 pontos para vencer.', 'Prendi e tieni tre zone: 400 punti per vincere.'],
  ruleBomb: ['Achète tes armes avec ta solde, porte la bombe et pose-la, ou désamorce-la. 9 manches pour gagner.', 'Buy your weapons with your pay, carry the bomb and plant it, or defuse it. 9 rounds to win.', 'Compra tus armas con tu paga, lleva la bomba y colócala, o desactívala. 9 rondas para ganar.', 'Kauf deine Waffen mit deinem Sold, trag die Bombe und leg sie, oder entschärfe sie. 9 Runden zum Sieg.', 'Compra as tuas armas com o teu soldo, leva a bomba e planta-a, ou desarma-a. 9 rondas para vencer.', 'Compra le armi con la tua paga, porta la bomba e piazzala, o disinnescala. 9 round per vincere.'],       // [bombe-eco] the solde and the carried bomb
  ruleSab: ['Pose la charge ou protège les sites. Une solde pour acheter tes armes, 7 manches pour gagner.', 'Plant the charge or guard the sites. Pay to buy your weapons, 7 rounds to win.', 'Coloca la carga o protege los sitios. Una paga para comprar tus armas, 7 rondas para ganar.', 'Lege die Ladung oder schütze die Ziele. Sold für deine Waffen, 7 Runden zum Sieg.', 'Coloca a carga ou protege os locais. Um soldo para comprar as tuas armas, 7 rondas para vencer.', 'Piazza la carica o proteggi i siti. Una paga per comprare le armi, 7 round per vincere.'],
  ruleZombie: ['Ensemble face à 10 vagues de plus en plus dures. Relevez-vous entre vous.', 'Together against 10 ever tougher waves. Revive each other.', 'Juntos contra 10 oleadas cada vez más duras. Levantaos entre vosotros.', 'Gemeinsam gegen 10 immer härtere Wellen. Helft euch gegenseitig auf.', 'Juntos contra 10 vagas cada vez mais duras. Levantem-se uns aos outros.', 'Insieme contro 10 ondate sempre più dure. Rialzatevi a vicenda.'],
  ruleZone: ['Une arme de poing, des caisses à fouiller, une zone qui se referme. Le dernier debout gagne.', 'One sidearm, crates to search, a closing zone. The last one standing wins.', 'Una pistola, cajas que registrar, una zona que se cierra. Gana el último en pie.', 'Eine Pistole, Kisten zum Durchsuchen, eine schrumpfende Zone. Der Letzte gewinnt.', 'Uma pistola, caixas para revistar, uma zona a fechar. Vence o último de pé.', 'Una pistola, casse da frugare, una zona che si chiude. Vince l’ultimo in piedi.'],
  ruleSquad: ['La Zone par équipes de {n} : à terre, un coéquipier peut te relever. La dernière équipe debout gagne.', 'The Zone in squads of {n}: when you are down, a squadmate can revive you. The last squad standing wins.', 'La Zona en equipos de {n}: derribado, un compañero puede levantarte. Gana el último equipo en pie.', 'Die Zone in Teams zu {n}: Am Boden kann dich ein Kamerad aufheben. Das letzte Team gewinnt.', 'A Zona em equipas de {n}: caído, um colega pode levantar-te. Vence a última equipa de pé.', 'La Zona in squadre da {n}: a terra, un compagno può rialzarti. Vince l’ultima squadra in piedi.'],
  // one short line per map
  'm.depot': ['Base du désert, longues lignes de tir', 'Desert base, long sight lines', 'Base en el desierto, largas líneas de tiro', 'Wüstenbasis, lange Schussbahnen', 'Base no deserto, longas linhas de tiro', 'Base nel deserto, lunghe linee di tiro'],
  'm.vieille-ville': ['Ruelles, arcades et passages sur les toits', 'Alleys, arcades and rooftop walkways', 'Callejones, soportales y pasarelas en los tejados', 'Gassen, Arkaden und Stege über die Dächer', 'Becos, arcadas e passagens nos telhados', 'Vicoli, portici e passerelle sui tetti'],
  'm.port': ['Docks au crépuscule, labyrinthe de conteneurs', 'Docks at dusk, a maze of containers', 'Muelles al atardecer, laberinto de contenedores', 'Docks in der Dämmerung, ein Containerlabyrinth', 'Docas ao anoitecer, labirinto de contentores', 'Moli al tramonto, labirinto di container'],
  'm.bunker': ['Couloirs souterrains, combats rapprochés', 'Underground corridors, close-quarters fights', 'Pasillos subterráneos, combate cercano', 'Unterirdische Gänge, Nahkämpfe', 'Corredores subterrâneos, combate próximo', 'Corridoi sotterranei, scontri ravvicinati'],
  'm.col-blanc': ['Col enneigé, ravin, pont et chalets', 'Snowy pass, ravine, bridge and chalets', 'Paso nevado, barranco, puente y cabañas', 'Verschneiter Pass, Schlucht, Brücke und Hütten', 'Passo nevado, ravina, ponte e chalés', 'Passo innevato, burrone, ponte e baite'],
  'm.sept-vents': ['Base aérienne, piste géante et hangars', 'Airbase, huge runway and hangars', 'Base aérea, pista enorme y hangares', 'Luftwaffenbasis, riesige Piste und Hangars', 'Base aérea, pista enorme e hangares', 'Base aerea, pista enorme e hangar'],
  'm.noirval': ['Raffinerie, cuves et passerelles à étages', 'Refinery, tanks and walkways on several levels', 'Refinería, tanques y pasarelas en varios niveles', 'Raffinerie, Tanks und Stege auf mehreren Ebenen', 'Refinaria, tanques e passadiços em vários níveis', 'Raffineria, serbatoi e passerelle su più livelli'],
  'm.val-cendre': ['Village de montagne en automne', 'Mountain village in autumn', 'Pueblo de montaña en otoño', 'Bergdorf im Herbst', 'Aldeia de montanha no outono', 'Borgo di montagna in autunno'],
  'm.barrage': ['Barrage dans une gorge, galeries et usine', 'Dam in a gorge, galleries and power plant', 'Presa en un desfiladero, galerías y central', 'Staudamm in einer Schlucht, Stollen und Kraftwerk', 'Barragem num desfiladeiro, galerias e central', 'Diga in una gola, gallerie e centrale'],
  'm.cite': ['Quartier d’affaires en ruines, tours de verre', 'Ruined business district, glass towers', 'Distrito financiero en ruinas, torres de cristal', 'Zerstörtes Geschäftsviertel, Glastürme', 'Bairro de negócios em ruínas, torres de vidro', 'Quartiere d’affari in rovina, torri di vetro'],
  'm.marais': ['Delta brumeux, village sur pilotis', 'Misty delta, village on stilts', 'Delta brumoso, pueblo sobre pilotes', 'Nebliges Delta, Pfahldorf', 'Delta enevoado, aldeia sobre estacas', 'Delta nebbioso, villaggio su palafitte'],
  'm.valferrade': ['Bourg minier, chevalement et galeries', 'Mining town, headframe and tunnels', 'Pueblo minero, castillete y galerías', 'Bergbaustädtchen, Förderturm und Stollen', 'Vila mineira, castelete e galerias', 'Borgo minerario, castelletto e gallerie'],
  'm.pierrevive': ['Abbaye fortifiée au-dessus d’une gorge', 'Fortified abbey above a gorge', 'Abadía fortificada sobre un desfiladero', 'Befestigte Abtei über einer Schlucht', 'Abadia fortificada sobre um desfiladeiro', 'Abbazia fortificata sopra una gola'],
  'm.ambre': ['Oasis de terre crue au bord des dunes', 'Mud-brick oasis at the edge of the dunes', 'Oasis de adobe al borde de las dunas', 'Lehmziegel-Oase am Rand der Dünen', 'Oásis de adobe à beira das dunas', 'Oasi di mattoni crudi ai margini delle dune'], /* [ambre] */
};

/* What each mode is (numbers from server/server.js MODE_RULES, BOMB, ZOMBIE; sabotage-rules.js; net-bots.js SIZE; Zone lengths measured on 16 test matches, 3 to 8 min).
   air: the map seen from the sky under its card; plan: the briefing drawn over it; tint: a light colour of the mode. */
const MODE_INFO = {
  ffa: { air: 'depot', who: ['whoFfa'], cap: ['capPlayers', 12], time: ['timeUpTo', 16], rule: ['ruleFfa'], tint: 'rgba(224,73,47,.2)' },
  tdm: { air: 'vieille-ville', who: ['whoTeam'], cap: ['capVs', 6], time: ['timeUpTo', 20], rule: ['ruleTdm'], tint: 'rgba(70,194,176,.16)' },
  dom: { air: 'sept-vents', who: ['whoTeam'], cap: ['capVs', 6], time: ['timeUpTo', 20], rule: ['ruleDom'], tint: 'rgba(240,174,46,.15)' },
  bomb: { air: 'port', who: ['whoAtk'], cap: ['capVs', 6], time: ['timeRange', 15, 25], rule: ['ruleBomb'], tint: 'rgba(236,122,60,.17)' },
  sabotage: { air: 'barrage', who: ['whoSab'], cap: ['capFixed', 5], time: ['timeRange', 10, 20], rule: ['ruleSab'], tint: 'rgba(240,174,46,.18)', isNew: Date.UTC(2027, 0, 6) },
  zombie: { air: 'marais', who: ['whoCoop'], cap: ['capPlayers', 12], time: ['waves', 10], rule: ['ruleZombie'], tint: 'rgba(143,191,74,.2)' },
  zone: { air: 'valferrade', who: ['whoFfa'], cap: ['capSoldiers'], time: ['timeRange', 3, 8], rule: ['ruleZone'], tint: 'rgba(127,169,214,.18)' },
  zone2: { air: 'val-cendre', who: ['whoSquad', 2], cap: ['capSoldiers'], time: ['timeRange', 3, 8], rule: ['ruleSquad', 2], tint: 'rgba(127,169,214,.18)' },
  zone3: { air: 'col-blanc', who: ['whoSquad', 3], cap: ['capSoldiers'], time: ['timeRange', 3, 8], rule: ['ruleSquad', 3], tint: 'rgba(127,169,214,.18)' },
  zone4: { air: 'noirval', who: ['whoSquad', 4], cap: ['capSoldiers'], time: ['timeRange', 3, 8], rule: ['ruleSquad', 4], tint: 'rgba(127,169,214,.18)' },
};
/* Half-width of each map in metres (new Kit(env, size) in maps.js and maps-*.js): its size class. */
const MAP_SIZE = { bunker: 40, 'vieille-ville': 46, depot: 52, 'col-blanc': 54, port: 56, pierrevive: 56, ambre: 44 /* [ambre] */, cite: 64, marais: 64, valferrade: 64, barrage: 72, 'sept-vents': 88, noirval: 88, 'val-cendre': 88 };
const sizeClass = s => (!s ? 0 : s <= 46 ? 1 : s <= 56 ? 2 : s <= 72 ? 3 : 4);
/* Maps a mode does not play on: none today (room-vote.js EXCLUDED is empty for every mode: every map has bomb sites, zones and a Zone plan). */
const EXCLUDED = {};
const MOSAIC = ['port', 'col-blanc', 'depot', 'marais', 'pierrevive', 'cite'];       // « Toutes les cartes »: four pictures that read apart
const PREF_KEY = 'frontzero.quickmaps';

/* ---------- drawings (static SVG strings, ours) ---------- */
const svg = (vb, body, cls) => `<svg viewBox="${vb}" class="${cls || ''}" aria-hidden="true" focusable="false">${body}</svg>`;
const ICON = {
  ffa: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/><circle cx="12" cy="12" r="1.3" class="f"/>',
  tdm: '<path d="M3.5 6.5l6 5.5-6 5.5M20.5 6.5l-6 5.5 6 5.5"/>',
  dom: '<path d="M6 21.5V3"/><path d="M6 4h11l-2.6 4 2.6 4H6" class="f"/>',
  bomb: '<circle cx="10" cy="14.5" r="6.5" class="f"/><path d="M14.6 9.9l2.4-2.4M19 3.5v2M21.5 6h-2M17.6 4.4l1.3 1.3"/>',
  sabotage: '<rect x="3.5" y="9" width="17" height="10.5" rx="1"/><circle cx="12" cy="14.25" r="2.6" class="f"/><path d="M7.5 9V5.5h4M16.5 9V6.5"/>',
  zombie: '<path d="M5.5 12.5a6.5 6.5 0 0 1 13 0V15h-2v3.5h-9V15h-2z" class="f"/><circle cx="9.5" cy="12" r="1.7" class="h"/><circle cx="14.5" cy="12" r="1.7" class="h"/>',
  zone: '<circle cx="12" cy="12" r="9.5" stroke-dasharray="2.4 2.2"/><circle cx="13" cy="11" r="4.2" class="f"/>',
};
const squadIcon = n => `<circle cx="12" cy="12" r="9.5" stroke-dasharray="2.4 2.2"/>${(n === 2 ? [[9, 12], [15, 12]] : n === 3 ? [[12, 8], [8.2, 14.5], [15.8, 14.5]] : [[8.6, 8.6], [15.4, 8.6], [8.6, 15.4], [15.4, 15.4]]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" class="f"/>`).join('')}`;
const iconOf = id => svg('0 0 24 24', ICON[id] || (/^zone[234]$/.test(id) ? squadIcon(+id.slice(4)) : ICON.ffa), 'fzpp-ico');
const CLOCK = svg('0 0 24 24', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.4 2.1"/>', 'fzpp-mi');
const PEOPLE = svg('0 0 24 24', '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 19.5c0-3.6 2.8-6.2 6.2-6.2s6.2 2.6 6.2 6.2"/><circle cx="16.6" cy="8.6" r="2.6"/><path d="M15.6 13.4c3.2-.2 5.6 2.2 5.6 5.6"/>', 'fzpp-mi');
const CHECK = svg('0 0 24 24', '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'fzpp-ck');
/* The briefing over each mode's sky view (viewBox 160 x 100, the lower half stays clear for the text). Team A teal, team B orange, objectives amber. */
const A_ = '#5fd0bd', B_ = '#f08a4b', O_ = '#f0ae2e', W_ = 'rgba(244,236,216,.7)';
const dia = (x, y, c, r = 3.2) => `<path d="M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z" fill="${c}" stroke="rgba(0,0,0,.55)" stroke-width=".6"/>`;
const dot = (x, y, c, r = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="rgba(0,0,0,.55)" stroke-width=".6"/>`;
const chev = (x, y, c, dir) => `<path d="M${x - 3 * dir} ${y - 4}l${5 * dir} 4 ${-5 * dir} 4" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const site = (x, y, l, shape) => `${shape === 'hex' ? `<path d="M${x - 8} ${y}l4-7h8l4 7-4 7h-8z"` : `<rect x="${x - 8}" y="${y - 8}" width="16" height="16"`} fill="rgba(240,174,46,.16)" stroke="${O_}" stroke-width="1.4"/><text x="${x}" y="${y + 3.4}" text-anchor="middle" fill="${O_}" font-size="10" font-weight="800">${l}</text>`;
const dash = (d, c, w = 1.3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="3 2.6" stroke-linecap="round"/>`;
const arrowIn = (x1, y1, x2, y2, c) => {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 4.2, p = k => `${(x2 - s * Math.cos(a + k)).toFixed(1)} ${(y2 - s * Math.sin(a + k)).toFixed(1)}`;
  return `<path d="M${x1} ${y1}L${x2} ${y2}M${p(-0.5)}L${x2} ${y2}L${p(0.5)}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
};
const cap = (x, y, l) => `<circle cx="${x}" cy="${y}" r="10" fill="rgba(240,174,46,.16)" stroke="${O_}" stroke-width="1.4" stroke-dasharray="3 2"/><text x="${x}" y="${y + 3.4}" text-anchor="middle" fill="${O_}" font-size="10" font-weight="800">${l}</text>`;
const zoneRings = `<circle cx="84" cy="32" r="30" fill="none" stroke="${W_}" stroke-width="1.3" stroke-dasharray="4 3"/><circle cx="94" cy="27" r="12" fill="rgba(127,169,214,.16)" stroke="#9cc3ea" stroke-width="1.6"/>`;
const groups = n => [[46, 22], [112, 44], [124, 14], [62, 46]].map(([x, y]) => (n === 2 ? [[0, 0], [5, 2]] : n === 3 ? [[0, 0], [5, 1], [2, 5]] : [[0, 0], [5, 0], [0, 5], [5, 5]]).map(([dx, dy]) => dot(x + dx, y + dy, A_, 2)).join('')).join('');
const PLAN = {
  ffa: [[24, 18], [52, 38], [80, 14], [108, 42], [136, 22], [38, 52], [122, 56], [92, 30]].map(([x, y]) => dia(x, y, '#ff6a4d')).join('') + `<circle cx="80" cy="14" r="7" fill="none" stroke="${W_}" stroke-width="1"/>`,
  tdm: `<path d="M80 4v60" stroke="${W_}" stroke-width="1" stroke-dasharray="2 3"/>` + [[24, 16], [20, 32], [24, 48]].map(([x, y]) => chev(x, y, A_, 1)).join('') + [[136, 16], [140, 32], [136, 48]].map(([x, y]) => chev(x, y, B_, -1)).join('') + dash('M32 32Q52 22 70 30', A_) + dash('M128 32Q108 42 90 34', B_),
  dom: cap(38, 22, 'A') + cap(80, 40, 'B') + cap(122, 22, 'C') + dot(30, 48, A_) + dot(36, 52, A_) + dot(124, 48, B_) + dot(130, 52, B_),
  bomb: site(40, 20, 'A') + site(120, 20, 'B') + dash('M80 62Q56 50 44 30', B_) + dash('M80 62Q104 50 116 30', B_) + dia(80, 62, B_, 4) + dot(48, 30, A_, 2.2) + dot(112, 30, A_, 2.2),
  sabotage: site(40, 20, 'A', 'hex') + site(120, 20, 'B', 'hex') + [0, 1, 2, 3, 4].map(i => dot(64 + i * 8, 10, A_, 2.2)).join('') + [0, 1, 2, 3, 4].map(i => dot(64 + i * 8, 60, B_, 2.2)).join('') + dash('M70 56Q52 46 46 30', B_) + dash('M90 56Q108 46 114 30', B_),
  zombie: `<circle cx="80" cy="32" r="11" fill="rgba(95,208,189,.12)" stroke="${A_}" stroke-width="1.3" stroke-dasharray="3 2"/>` + [[76, 29], [84, 29], [76, 35], [84, 35]].map(([x, y]) => dot(x, y, A_, 2)).join('') + [[10, 8, 62, 22], [150, 8, 98, 22], [6, 56, 62, 40], [154, 56, 98, 40], [80, 0, 80, 16]].map(([a, b, c, d]) => arrowIn(a, b, c, d, '#a6d35c')).join(''),
  zone: zoneRings + [[40, 20], [58, 46], [116, 52], [128, 16], [70, 12], [104, 36]].map(([x, y]) => dot(x, y, W_, 2)).join(''),
  zone2: zoneRings + groups(2), zone3: zoneRings + groups(3), zone4: zoneRings + groups(4),
};
const planOf = id => svg('0 0 160 100', `<g font-family="'Barlow Condensed',Arial,sans-serif">${PLAN[id] || ''}</g>`, 'fzpp-plan');

const CSS = `
/* ---------- the home: the current choice in the Partie rapide card ---------- */
.fzm .fzpp-hub{display:grid;width:min(100%,760px);margin:8px 0 2px}
.fzm .fzpp-sum{position:relative;display:grid;grid-template-columns:auto minmax(0,1.3fr) minmax(0,1fr) auto;align-items:center;gap:4px 16px;min-height:64px;padding:8px 14px 8px 10px;text-align:left;color:var(--white);background:linear-gradient(90deg,rgba(10,12,8,.9),rgba(10,12,8,.74));border:1px solid var(--hair2,var(--line-2));border-left:3px solid #f0ae2e;clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%);cursor:pointer;pointer-events:auto;transition:border-color .12s,background .12s}
.fzm .fzpp-sum:hover{border-color:#f0ae2e;background:linear-gradient(90deg,rgba(46,36,12,.92),rgba(18,16,9,.8))}
.fzm .fzpp-sum:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--white)}
.fzm .fzpp-sum-t,.fzm .fzpp-sum-map{display:grid;gap:2px;min-width:0}
.fzm .fzpp-sum-t b{overflow:hidden;font-size:clamp(22px,1.7vw,28px);font-weight:800;letter-spacing:.04em;line-height:1;text-overflow:ellipsis;white-space:nowrap;text-transform:uppercase}
.fzm .fzpp-sum small{overflow:hidden;font-size:15px;font-weight:600;line-height:1.15;text-overflow:ellipsis;white-space:nowrap;color:var(--sand)}
.fzm .fzpp-sum-map small{font-size:13px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#f0ae2e}
.fzm .fzpp-sum-map b{overflow:hidden;font-size:19px;font-weight:700;line-height:1.1;text-overflow:ellipsis;white-space:nowrap;color:var(--white)}
.fzm .fzpp-sum-go{display:inline-flex;align-items:center;gap:10px;align-self:stretch;padding-left:16px;font-size:15px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#f0ae2e;border-left:1px solid var(--hair,var(--line))}
.fzm .fzpp-sum:hover .fzpp-sum-go{color:#ffd27a}
.fzm .fzh-card--quick .fzh-d:empty{display:none}
/* the emblem of a mode: an amber tile with a cut corner */
.fzm .fzpp-emb{flex:none;display:grid;place-items:center;width:46px;height:46px;color:#17140a;background:linear-gradient(160deg,#ffd27a,#d98f1c);clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%);box-shadow:inset 0 -2px 0 rgba(0,0,0,.18)}
.fzm .fzpp-ico{width:27px;height:27px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fzm .fzpp-ico .f{fill:currentColor}
.fzm .fzpp-ico .h{fill:#e9b64a;stroke:none}
/* ---------- the two steps ---------- */
.fzm .fzpp{position:relative;display:flex;flex-direction:column}
.fzm .fzpp-head{position:relative;margin-bottom:clamp(12px,1.4vw,20px)}
.fzm .fzpp-steps{display:flex;align-items:center;gap:0;margin-left:auto;padding:0;list-style:none}
.fzm .fzpp-steps li{display:flex;align-items:center}
.fzm .fzpp-steps li+li::before{content:"";width:clamp(18px,2.4vw,40px);height:2px;margin:0 6px;background:var(--hair2,var(--line-2))}
.fzm .fzpp-steps li.is-done+li::before{background:#f0ae2e}
.fzm .fzpp-steps button{display:inline-flex;align-items:center;gap:9px;min-height:44px;padding:4px 10px 4px 4px;font-size:16px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--dim)}
.fzm .fzpp-steps button i{display:grid;place-items:center;width:30px;height:30px;font-size:17px;font-style:normal;color:var(--sand);border:2px solid var(--hair2,var(--line-2));clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%)}
.fzm .fzpp-steps button:hover{color:var(--white)}
.fzm .fzpp-steps .is-on button{color:var(--white)}
.fzm .fzpp-steps .is-on button i{color:#17140a;background:linear-gradient(180deg,#ffc650,#e5a024);border-color:#f0ae2e}
.fzm .fzpp-steps .is-done button i{color:#f0ae2e;border-color:#f0ae2e}
.fzm .fzpp-grid{display:grid;gap:clamp(10px,1vw,16px);min-height:0}
/* a card: picture, a dark fade from the bottom, the text on it; cut corner like the home cards */
.fzm .fzpp-card{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-start;min-width:0;min-height:0;overflow:hidden;padding:12px 14px 13px;text-align:left;color:var(--white);background:#10130e;border:1px solid var(--hair,var(--line));clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%);cursor:pointer;transition:border-color .12s,box-shadow .12s}
.fzm .fzpp-card::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,rgba(8,10,7,.16) 0%,rgba(8,10,7,.28) 34%,rgba(8,10,7,.86) 66%,rgba(8,10,7,.96) 100%)}
.fzm .fzpp-card::after{content:"";position:absolute;left:0;top:0;z-index:2;width:30px;height:3px;background:#f0ae2e;opacity:.85;pointer-events:none}
.fzm .fzpp-card:hover{border-color:var(--hair2,var(--line-2))}
.fzm .fzpp-card:hover .fzpp-pic img.is-on{filter:brightness(1.12) saturate(1.06)}
.fzm .fzpp-card:focus-visible{outline:none;box-shadow:inset 0 0 0 3px var(--white)}
.fzm .fzpp-pic{position:absolute;inset:0;z-index:-3;overflow:hidden;background:#1a1d16}
.fzm .fzpp-pic img{display:block;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .2s ease-out,filter .15s}
.fzm .fzpp-pic img.is-on{opacity:1}
.fzm .fzpp-tint{position:absolute;inset:0;z-index:-2;pointer-events:none;background:var(--tint,transparent)}
.fzm .fzpp-plan{position:absolute;left:0;top:0;z-index:-2;width:100%;height:78%;pointer-events:none;opacity:.92;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.7))}
.fzm .fzpp-top{position:relative;z-index:1;flex:none;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin:-1px -3px auto -2px;padding-bottom:8px;pointer-events:none}
.fzm .fzpp-tags{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px;min-width:0}
.fzm .fzpp-tag{display:inline-flex;align-items:center;gap:6px;min-height:24px;padding:1px 8px;font-size:13px;font-weight:800;letter-spacing:.12em;line-height:1;text-transform:uppercase;white-space:nowrap;color:var(--white);background:rgba(8,10,7,.82);border:1px solid var(--hair2,var(--line-2))}
.fzm .fzpp-tag--new{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
.fzm .fzpp-tag--live{color:#d9f0b8}
.fzm .fzpp-tag--live::before{content:"";width:7px;height:7px;border-radius:50%;background:#9cc264;box-shadow:0 0 6px #9cc264}
.fzm .fzpp-tag--on{color:#17140a;background:linear-gradient(180deg,#ffc650,#e5a024);border-color:#f0ae2e}
.fzm .fzpp-name{display:block;overflow:hidden;font-size:clamp(23px,1.75vw,34px);font-weight:800;letter-spacing:.03em;line-height:1;text-overflow:ellipsis;white-space:nowrap;text-transform:uppercase;text-shadow:0 2px 12px rgba(0,0,0,.7)}
.fzm .fzpp-who{display:block;margin-top:4px;overflow:hidden;font-size:14px;font-weight:800;letter-spacing:.14em;line-height:1.1;text-overflow:ellipsis;white-space:nowrap;text-transform:uppercase;color:#f0ae2e;text-shadow:0 1px 4px rgba(0,0,0,.8)}
.fzm .fzpp-rule{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;min-height:2.4em;margin-top:5px;font-size:15px;line-height:1.2;color:#ddd4ba;text-shadow:0 1px 5px rgba(0,0,0,.85)}
.fzm .fzpp-meta{display:grid;justify-items:start;gap:2px 14px;margin-top:8px;padding-top:7px;font-size:14px;font-weight:700;letter-spacing:.04em;color:var(--sand);border-top:1px solid rgba(236,226,198,.14)}
.fzm .fzpp-meta span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.fzm .fzpp-mi{width:16px;height:16px;flex:none;fill:none;stroke:#f0ae2e;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fzm .fzpp-mode[aria-current=true],.fzm .fzpp-map[aria-pressed=true]{border-color:#f0ae2e;box-shadow:inset 0 0 0 2px #f0ae2e}
.fzm .fzpp-mode[aria-current=true]::after,.fzm .fzpp-map[aria-pressed=true]::after{width:100%;height:4px;opacity:1}
.fzm .fzpp-mode[aria-current=true]:focus-visible,.fzm .fzpp-map[aria-pressed=true]:focus-visible{box-shadow:inset 0 0 0 2px #f0ae2e,inset 0 0 0 5px var(--white)}
/* a map: its real picture (eye level), the size and the check */
.fzm .fzpp-map{padding:10px 12px 11px}
.fzm .fzpp-map::before{background:linear-gradient(180deg,rgba(8,10,7,0) 30%,rgba(8,10,7,.55) 58%,rgba(8,10,7,.94) 100%)}
.fzm .fzpp-map .fzpp-name{font-size:clamp(19px,1.4vw,27px)}
.fzm .fzpp-line{display:block;overflow:hidden;margin-top:3px;font-size:14px;line-height:1.15;text-overflow:ellipsis;white-space:nowrap;color:#ddd4ba;text-shadow:0 1px 5px rgba(0,0,0,.9)}
.fzm .fzpp-ckbox{display:grid;place-items:center;width:30px;height:30px;color:transparent;background:rgba(8,10,7,.66);border:2px solid rgba(244,236,216,.55)}
.fzm .fzpp-ck{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.fzm .fzpp-map[aria-pressed=true] .fzpp-ckbox{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
.fzm .fzpp-map:hover .fzpp-ckbox{border-color:#f0ae2e}
.fzm .fzpp-size{display:inline-flex;align-items:center;gap:2px;min-height:24px;padding:1px 8px 1px 7px;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--white);background:rgba(8,10,7,.8);border:1px solid var(--hair2,var(--line-2))}
.fzm .fzpp-size i{width:4px;height:12px;background:rgba(244,236,216,.25)}
.fzm .fzpp-size i:nth-child(1){height:6px}.fzm .fzpp-size i:nth-child(2){height:8px}.fzm .fzpp-size i:nth-child(3){height:10px}
.fzm .fzpp-size i.on{background:#f0ae2e}
.fzm .fzpp-size b{margin-left:6px;font-weight:800}
/* « Toutes les cartes »: four pictures in slanted strips, the recommended default */
.fzm .fzpp-any{grid-column:span 2}
.fzm .fzpp-any .fzpp-pic img{position:absolute;inset:0}
.fzm .fzpp-any .fzpp-pic img:nth-child(1){clip-path:polygon(0 0,31% 0,21% 100%,0 100%)}
.fzm .fzpp-any .fzpp-pic img:nth-child(2){clip-path:polygon(31% 0,56% 0,46% 100%,21% 100%)}
.fzm .fzpp-any .fzpp-pic img:nth-child(3){clip-path:polygon(56% 0,81% 0,71% 100%,46% 100%)}
.fzm .fzpp-any .fzpp-pic img:nth-child(4){clip-path:polygon(81% 0,100% 0,100% 100%,71% 100%)}
.fzm .fzpp-seams{position:absolute;inset:0;z-index:-2;width:100%;height:100%;pointer-events:none}
.fzm .fzpp-any .fzpp-name{font-size:clamp(24px,2vw,38px)}
.fzm .fzpp-any .fzpp-line{white-space:normal}
/* the JOUER bar: the choice and the button, always in sight */
.fzm .fzpp-bar{position:sticky;bottom:0;z-index:5;display:flex;align-items:center;gap:12px 20px;margin-top:clamp(12px,1.3vw,20px);padding:10px 12px 10px 14px;background:linear-gradient(180deg,rgba(26,30,22,.97),rgba(12,14,10,.98));border:1px solid var(--hair2,var(--line-2));border-left:4px solid #f0ae2e;clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%);box-shadow:0 -14px 30px rgba(0,0,0,.5)}
.fzm .fzpp-bsum{display:flex;align-items:center;gap:14px;flex:1 1 auto;min-width:0}
.fzm .fzpp-bsum>span{display:grid;gap:1px;min-width:0}
.fzm .fzpp-bsum small{font-size:13px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#f0ae2e}
.fzm .fzpp-bsum b{overflow:hidden;font-size:clamp(19px,1.5vw,25px);font-weight:800;letter-spacing:.04em;line-height:1.1;text-overflow:ellipsis;white-space:nowrap;text-transform:uppercase;color:var(--white)}
.fzm .fzpp-bacts{display:flex;align-items:center;gap:12px;flex:none}
.fzm .fzpp-bacts .fzh-go{margin-top:0}
.fzm .fzpp-play{min-width:200px;justify-content:center}
.fzm .fzpp-play:disabled{opacity:.5;cursor:default}
.fzm .fzpp-next{min-height:48px;gap:10px}
/* the cards come in one after the other (full motion only) */
html.fzx-on .fzm .fzm-enter .fzpp-card{animation:fzppIn .28s cubic-bezier(.2,.75,.25,1) calc(var(--i,0) * 32ms) backwards}
@keyframes fzppIn{from{opacity:0;transform:translate3d(0,14px,0)}}
@media (prefers-reduced-motion:reduce){.fzm .fzpp-card{animation:none!important}}
/* desktop and landscape screens from 600 px high: a fixed page, the grid fills what the head and the bar leave */
@media (min-width:1181px) and (min-height:600px){
 .fzm .fzm-main:has(>.fzpp){overflow:hidden}
 .fzm .fzpp{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding-bottom:clamp(10px,1.6vh,22px)}
 .fzm .fzpp-bar{position:relative}
 .fzm .fzpp-modes{grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}
 .fzm .fzpp-maps{grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}
}
@media (min-width:1181px) and (min-height:600px) and (max-height:800px){
 .fzm .fzpp-rule{-webkit-line-clamp:2;font-size:14px}
 .fzm .fzpp-meta{margin-top:5px;padding-top:5px}
 .fzm .fzpp-card{padding:10px 12px 10px}
 .fzm .fzpp-emb{width:40px;height:40px}
 .fzm .fzpp-ico{width:24px;height:24px}
 .fzm .fzpp-bar{padding-top:7px;padding-bottom:7px}
 .fzm .fzpp-bar .fzh-go.is-primary{min-height:50px;font-size:20px}
 .fzm .fzpp-steps button{min-height:40px}
}
@media (min-width:1181px) and (min-height:600px) and (max-height:680px){.fzm .fzpp-mode .fzpp-rule{display:none}}
/* tablets and phones: the page scrolls, the bar stays at the bottom */
@media (max-width:1180px),(max-height:599px){
 .fzm .fzpp-modes{grid-template-columns:repeat(auto-fill,minmax(210px,1fr));grid-auto-rows:minmax(196px,auto)}
 .fzm .fzpp-maps{grid-template-columns:repeat(auto-fill,minmax(190px,1fr));grid-auto-rows:minmax(132px,auto)}
 .fzm .fzpp-map .fzpp-name{line-height:1.02;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
}
@media (max-height:599px) and (min-width:600px){
 .fzm .fzpp-modes{grid-template-columns:repeat(auto-fill,minmax(190px,1fr));grid-auto-rows:minmax(178px,auto)}
 .fzm .fzpp-head .fzh-sub{display:none}
 .fzm .fzpp-bar{padding-top:6px;padding-bottom:6px}
 .fzm .fzpp-bar .fzh-go.is-primary{min-height:48px;font-size:19px}
}
@media (max-width:760px){
 .fzm .fzpp-sum{grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"e t g" "e m g";row-gap:3px;padding:8px 10px}
 .fzm .fzpp-sum>.fzpp-emb{grid-area:e}
 .fzm .fzpp-sum-t{grid-area:t}
 .fzm .fzpp-sum-map{grid-area:m;display:flex;align-items:baseline;gap:8px}
 .fzm .fzpp-sum-map b{font-size:16px}
 .fzm .fzpp-sum-go{grid-area:g;padding-left:12px;font-size:0;gap:0}
 .fzm .fzpp-sum-go .fzh-chev{width:11px;height:11px}
 .fzm .fzpp-sum-t small{display:none}
 .fzm .fzpp-head .fzpp-steps{order:1;margin-left:auto}
 .fzm .fzpp-head .fzh-where{order:2;flex-basis:100%}
 .fzm .fzpp-bar{margin-left:calc(-1 * var(--pad));margin-right:calc(-1 * var(--pad));padding:8px var(--pad);clip-path:none;border-left:0;border-right:0;border-bottom:0}
 .fzm .fzpp-bacts{flex:none}
 .fzm .fzpp-bsum{gap:10px}
 .fzm .fzpp-bsum .fzpp-emb{width:40px;height:40px}
 .fzm .fzpp-bsum b{font-size:19px}
 .fzm .fzpp-bsel .fzpp-bx{display:none}
 .fzm .fzpp-bsel .fzpp-bmaps{display:block;overflow:hidden;font-size:16px;font-weight:700;letter-spacing:.02em;text-overflow:ellipsis;text-transform:none;color:var(--sand)}
 .fzm .fzpp-play{min-width:0;padding:0 20px 0 18px}
 .fzm .fzpp-next{display:none}
}
@media (max-width:599px){
 .fzm .fzpp-meta{display:flex;flex-wrap:wrap}
 .fzm .fzpp-mode .fzpp-rule{min-height:0}
 .fzm .fzpp-modes{grid-template-columns:minmax(0,1fr);grid-auto-rows:minmax(150px,auto)}
 .fzm .fzpp-maps{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(124px,auto)}
 .fzm .fzpp-mode .fzpp-name{font-size:27px}
 .fzm .fzpp-map .fzpp-name{font-size:19px;line-height:1.02;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
 .fzm .fzpp-map .fzpp-line{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
 .fzm .fzpp-mode .fzpp-emb{width:42px;height:42px}
 .fzm .fzpp-steps button{min-height:44px;padding-right:4px}
 .fzm .fzpp-steps li+li::before{width:14px;margin:0 4px}
 .fzm .fzpp-map .fzpp-size b{display:none}
 .fzm .fzpp-any{min-height:136px}
 .fzm .fzpp-steps button{font-size:15px}
}
`;

const httpBase = url => String(url || '').replace(/^ws(s?):/i, 'http$1:').replace(/\/ws\/?$/, '');

/** o: { K (menu kit), i18n, crumb, setFlow, back, startQuick, FL (menu-flow texts: quickT, back) } */
export function create(o) {
  const { K, i18n, crumb, setFlow } = o, h = K.h, st = K.st;
  if (!document.getElementById('fzpp-style')) { const s = document.createElement('style'); s.id = 'fzpp-style'; s.textContent = CSS; document.head.append(s); }
  const li = () => Math.max(0, LANGS.indexOf((i18n && i18n.lang) || 'fr'));
  const T = (k, p) => { let s = (TX[k] && (TX[k][li()] || TX[k][0])) || ''; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; };
  const FL = k => { try { return o.FL(k); } catch { return k; } };

  /* ---------- the choice: the mode (menu prefs, st.mode) and its maps (here, per mode) ---------- */
  let pref = {};
  try { const v = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) pref = v; } catch { pref = {}; }
  const save = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)); } catch { /* private mode: this session only */ } };
  const modes = () => { try { const l = K.modesFor ? K.modesFor(true) : K.MODES; return l && l.length ? l : K.MODES; } catch { return K.MODES; } };
  const cur = () => { const l = modes(); return l.find(m => m.id === st.mode) || l[0]; };
  const baseMode = id => (/^zone[234]$/.test(id) ? 'zone' : id);
  const mapsOf = mode => (K.MAPS || []).map(m => m && m.id).filter(id => id && !(EXCLUDED[baseMode(mode)] || []).includes(id));
  /** The maps chosen for a mode: [] = any map (also when every map is ticked). */
  function chosen(mode) {
    const all = mapsOf(mode), p = Array.isArray(pref[mode]) ? pref[mode].filter((id, i, a) => all.includes(id) && a.indexOf(id) === i) : [];
    return p.length >= all.length ? [] : p;
  }
  function setChosen(mode, ids) { if (ids.length) pref[mode] = ids.slice(); else delete pref[mode]; save(); }
  K.quickMaps = mode => chosen(mode || st.mode).slice();       // online-ui.js quick(): sent as mp (room-list.js)

  /* ---------- texts ---------- */
  const info = id => MODE_INFO[id] || { air: null, who: ['whoTeam'], cap: ['capPlayers', 12], time: null, rule: null, tint: '' };
  const zoneN = () => { const v = Number(st.zoneN); return Number.isInteger(v) && v >= 2 && v <= 50 ? v : 50; };
  const fmt = (spec, extra) => (spec ? T(spec[0], { n: spec[1] !== undefined ? spec[1] : extra, a: spec[1], b: spec[2] }) : '');
  const whoOf = id => fmt(info(id).who);
  const capOf = id => fmt(info(id).cap, zoneN());
  const timeOf = id => fmt(info(id).time);
  const ruleOf = id => { const r = info(id).rule; if (r) return fmt(r); const m = (K.MODES || []).find(x => x.id === id); return m ? K.modeDesc(m) : ''; };
  const modeName = m => (m ? K.modeName(m) || m.id : '');
  const mapLine = id => T('m.' + id) || String((K.mapDesc && K.mapDesc(id)) || '').split(/[:.]/)[0];
  function mapsText(mode) {
    const sel = chosen(mode);
    if (!sel.length) return T('anyT');
    return sel.length === 1 ? K.mapName(sel[0]) : `${K.mapName(sel[0])} +${sel.length - 1}`;
  }
  const isNew = id => { const t = info(id).isNew; return !!t && Date.now() < t; };

  /* ---------- pictures: lazy, faded in once loaded, never asked twice ---------- */
  const okPics = new Set(), badPics = new Set();
  const shotUrl = id => new URL('map-shots/' + encodeURIComponent(id) + '.webp', import.meta.url).href;
  const airUrl = id => new URL('map-shots/air-' + encodeURIComponent(id) + '.webp', import.meta.url).href;
  function img(src, w, hh) {
    if (badPics.has(src)) return null;
    const im = document.createElement('img'), known = okPics.has(src);
    im.alt = ''; im.width = w; im.height = hh; im.draggable = false; im.decoding = 'async'; im.loading = known ? 'eager' : 'lazy';
    if (known) im.className = 'is-on';
    im.addEventListener('load', () => { okPics.add(src); im.classList.add('is-on'); });
    im.addEventListener('error', () => { badPics.add(src); im.remove(); });
    im.src = src;
    return im;
  }
  const pic = (...imgs) => h('span', { class: 'fzpp-pic', 'aria-hidden': 'true' }, imgs.filter(Boolean));
  const raw = (cls, html) => { const s = h('span', { class: cls, 'aria-hidden': 'true' }); s.innerHTML = html; return s; };       // our own static drawings only
  const emblem = id => raw('fzpp-emb', iconOf(id));

  /* ---------- the home: the current choice, « Changer » ---------- */
  function hubPart(chips) {
    const m = cur(); if (!m) return null;
    const maps = mapsText(m.id), line = [whoOf(m.id), timeOf(m.id)].filter(Boolean).join(' · ');
    const sum = h('button', { type: 'button', class: 'fzpp-sum', 'data-fid': 'hub:pick', 'aria-label': T('changeAria', { v: `${modeName(m)}, ${maps}` }),
      onclick: e => { e.stopPropagation(); K.sfx('ui'); open(1); } },
    emblem(m.id),
    h('span', { class: 'fzpp-sum-t' }, h('b', { text: modeName(m) }), h('small', { text: line })),
    h('span', { class: 'fzpp-sum-map' }, h('small', { text: chosen(m.id).length > 1 ? T('mapsK') : T('mapK') }), h('b', { text: maps })),
    h('span', { class: 'fzpp-sum-go', 'aria-hidden': 'true' }, h('span', { text: T('change') }), h('i', { class: 'fzh-chev' })));
    if (chips) { chips.hidden = true; chips.classList.add('fzpp-compat'); }       // hub:mode:<id> stay (tests, older habits), out of sight
    return h('div', { class: 'fzpp-hub' }, sum, chips || null);
  }

  /* ---------- navigation ---------- */
  /** The chosen card takes the focus (keyboard, pad); the page only scrolls when that card is out of sight below the head. */
  function focusSoon(sel) {
    try {
      const el = K.main.querySelector(sel); if (!el) return;
      el.focus({ preventScroll: true });
      const r = el.getBoundingClientRect(), mr = K.main.getBoundingClientRect();
      if (r.top > mr.bottom - 110 || r.bottom < mr.top) el.scrollIntoView({ block: 'nearest' });
    } catch { /* gone */ }
  }
  function open(step) {
    setFlow(step === 2 ? 'pickmap' : 'pick', step === 2 ? 'fwd' : st.flow === 'pickmap' ? 'back' : 'fwd');
    if (step === 2) focusSoon('.fzpp-map[aria-pressed=true]'); else focusSoon('.fzpp-mode[aria-current=true]');
  }
  /** RETOUR / Échap: the map step goes back to the mode step (true); the mode step lets menu-flow go home (false). */
  function back() { if (st.flow === 'pickmap') { open(1); return true; } return false; }
  function pickMode(id) {
    if (!modes().some(m => m.id === id)) return;
    K.sfx('ui');
    if (st.mode !== id) { st.mode = id; K.savePrefs(); }
    open(2);
  }
  function toggleMap(id) {
    const m = cur(); if (!m) return;
    const all = mapsOf(m.id); let sel = chosen(m.id);
    if (id === 'any') sel = [];
    else { const i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id); if (sel.length >= all.length) sel = []; }
    K.sfx('ui'); setChosen(m.id, sel); paintMaps();
  }
  /** Map step: the ticks and the bar follow a click without a new render (no flicker, the focus stays). */
  function paintMaps() {
    const m = cur(), sel = m ? chosen(m.id) : [], v = K.main.querySelector('.fzpp--map'); if (!v || !m) return;
    for (const b of v.querySelectorAll('.fzpp-map')) { const id = b.getAttribute('data-map'), on = id === 'any' ? !sel.length : sel.includes(id); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    const s = v.querySelector('.fzpp-bmaps'); if (s) s.textContent = mapsText(m.id);
  }
  /** Arrow keys move between the cards of a grid (nearest card that way), Enter / Space choose. */
  function arrows(grid) {
    grid.addEventListener('keydown', e => {
      const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!d) return;
      const c = document.activeElement; if (!c || c.parentElement !== grid) return;
      const a = c.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      let best = null, bs = 1e9;
      for (const el of grid.children) {
        if (el === c || el.tagName !== 'BUTTON') continue;
        const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
        const along = d[0] ? dx * d[0] : dy * d[1]; if (along < 4) continue;
        const ov = d[0] ? Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) : Math.min(a.right, r.right) - Math.max(a.left, r.left);
        const s = along + (ov > 0 ? 0 : Math.abs(d[0] ? dy : dx) * 2.4); if (s < bs) { bs = s; best = el; }
      }
      if (best) { e.preventDefault(); best.focus({ preventScroll: true }); try { best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* old browser */ } }
    });
  }

  /* ---------- how many play each mode now (the public list of the server: GET /api/rooms, humans only; never a guess) ---------- */
  let counts = null, countsAt = 0, countsBusy = false, countsTimer = 0;
  async function loadCounts() {
    const net = K.net; if (countsBusy || !net || !net.url) return;
    let srv = null; try { srv = K.extPart('serverState'); } catch { srv = null; }
    if (!srv || srv.state !== 'ok' || srv.old) return;
    countsBusy = true;
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000);
    try {
      const r = await fetch(httpBase(net.url) + '/api/rooms?z=1', { cache: 'no-store', credentials: 'omit', signal: ctl.signal });
      if (r.ok) {
        const j = await r.json(), c = {};
        for (const x of (j && Array.isArray(j.rooms) ? j.rooms : [])) if (x && typeof x.m === 'string') c[x.m] = (c[x.m] || 0) + Math.max(0, Math.min(64, x.n | 0));
        counts = c; countsAt = Date.now(); paintCounts();
      }
    } catch { /* no list: no number */ } finally { clearTimeout(to); countsBusy = false; }
  }
  function paintCounts() {
    for (const el of K.main.querySelectorAll('.fzpp-tag--live[data-m]')) { const n = counts ? counts[el.getAttribute('data-m')] | 0 : 0; el.hidden = n < 1; el.textContent = n > 0 ? T('playing', { n }) : ''; }
  }
  function watchCounts(view) {
    clearTimeout(countsTimer);
    const tick = () => {
      countsTimer = 0;
      if (!view.isConnected || !view.getClientRects().length || document.hidden || (K.engine && (K.engine.running || K.engine.loading))) return;       // not on screen, or a match: nothing runs
      loadCounts(); countsTimer = setTimeout(tick, 20000);
    };
    countsTimer = setTimeout(tick, countsAt && Date.now() - countsAt < 10000 ? 10000 - (Date.now() - countsAt) : 60);
  }

  /* ---------- the two screens ---------- */
  function stepper(step) {
    const item = (n, label) => h('li', { class: n === step ? 'is-on' : n < step ? 'is-done' : null },
      h('button', { type: 'button', 'data-fid': 'pick:step:' + n, 'aria-current': n === step ? 'step' : null, onclick: () => { if (n !== step) { K.sfx('ui'); open(n); } } }, h('i', { text: n < step ? '✓' : String(n) }), h('span', { text: label })));
    return h('ol', { class: 'fzpp-steps', 'aria-label': T('stepsLabel') }, item(1, T('step1')), item(2, T('step2')));
  }
  function head(step, m) {
    const trail = [K.T('nav.play'), FL('quickT')]; if (step === 2) trail.push(modeName(m));
    const backB = K.button('fzm-btn--sm fzh-back', 'pick:back', [h('i', { class: 'fzh-chev fzh-chev--l', 'aria-hidden': 'true' }), h('span', { text: FL('back') })], () => { try { o.back(); } catch (e) { console.warn('[pick] back', e); } });
    return h('div', { class: 'fzh-head fzpp-head' }, backB,
      h('div', { class: 'fzh-where' }, crumb(trail), h('h2', { class: 'fzm-title', text: T(step === 2 ? 'mapT' : 'modeT') }), h('p', { class: 'fzh-sub', text: T(step === 2 ? 'mapSub' : 'modeSub') })),
      stepper(step));
  }
  function modeCard(m, i, on) {
    const id = m.id, I = info(id), n = counts ? counts[id] | 0 : 0;
    const live = h('span', { class: 'fzpp-tag fzpp-tag--live', 'data-m': id, title: T('playingT'), hidden: n < 1, text: n > 0 ? T('playing', { n }) : '' });
    return h('button', { type: 'button', class: 'fzpp-card fzpp-mode fz-hz', 'data-fid': 'pick:mode:' + id, 'aria-current': on ? 'true' : null, style: `--i:${i};--tint:${I.tint || 'transparent'}`, onclick: () => pickMode(id) },
      pic(I.air ? img(airUrl(I.air), 720, 450) : null), h('span', { class: 'fzpp-tint', 'aria-hidden': 'true' }), raw('fzpp-plan-w', planOf(id)).firstChild,
      h('span', { class: 'fzpp-top' }, emblem(id), h('span', { class: 'fzpp-tags' }, on ? h('span', { class: 'fzpp-tag fzpp-tag--on', text: T('chosen') }) : null, isNew(id) ? h('span', { class: 'fzpp-tag fzpp-tag--new', text: T('isNew') }) : null, live)),
      h('span', { class: 'fzpp-name', text: modeName(m) }),
      h('span', { class: 'fzpp-who', text: whoOf(id) }),
      h('span', { class: 'fzpp-rule', text: ruleOf(id) }),
      h('span', { class: 'fzpp-meta' },
        timeOf(id) ? h('span', { title: T('durT') }, raw('fzpp-mi-w', CLOCK).firstChild, h('span', { text: timeOf(id) })) : null,
        capOf(id) ? h('span', { title: T('plT') }, raw('fzpp-mi-w', PEOPLE).firstChild, h('span', { text: capOf(id) })) : null));
  }
  function mapCard(id, i, on) {
    const sc = sizeClass(MAP_SIZE[id]), sizeName = sc ? T(['', 'sizeS', 'sizeM', 'sizeL', 'sizeXL'][sc]) : '';
    return h('button', { type: 'button', class: 'fzpp-card fzpp-map fz-hz', 'data-fid': 'pick:map:' + id, 'data-map': id, 'aria-pressed': on ? 'true' : 'false', style: `--i:${i}`, onclick: () => toggleMap(id) },
      pic(img(shotUrl(id), 960, 540)),
      h('span', { class: 'fzpp-top' }, h('span', { class: 'fzpp-ckbox', 'aria-hidden': 'true' }, raw('x', CHECK).firstChild),
        sc ? h('span', { class: 'fzpp-size', title: `${T('sizeT')} : ${sizeName}` }, [1, 2, 3, 4].map(k => h('i', { class: k <= sc ? 'on' : null })), h('b', { text: sizeName })) : null),
      h('span', { class: 'fzpp-name', text: K.mapName(id) }),
      h('span', { class: 'fzpp-line', text: mapLine(id) }));
  }
  function anyCard(ids, on) {
    const four = MOSAIC.filter(id => ids.includes(id)).concat(ids).filter((id, k, a) => a.indexOf(id) === k).slice(0, 4);
    const seams = raw('fzpp-seams-w', svg('0 0 100 100', '<path d="M31 0L21 100M56 0L46 100M81 0L71 100" stroke="rgba(8,10,7,.9)" stroke-width="1.6" vector-effect="non-scaling-stroke" fill="none"/>', 'fzpp-seams')).firstChild;
    seams.setAttribute('preserveAspectRatio', 'none');
    return h('button', { type: 'button', class: 'fzpp-card fzpp-map fzpp-any fz-hz', 'data-fid': 'pick:map:any', 'data-map': 'any', 'aria-pressed': on ? 'true' : 'false', style: '--i:0', onclick: () => toggleMap('any') },
      pic(...four.map(id => img(shotUrl(id), 960, 540))), seams,
      h('span', { class: 'fzpp-top' }, h('span', { class: 'fzpp-ckbox', 'aria-hidden': 'true' }, raw('x', CHECK).firstChild),
        h('span', { class: 'fzpp-tags' }, h('span', { class: 'fzpp-tag fzpp-tag--new', text: T('anyTag') }), h('span', { class: 'fzpp-tag', text: T('nMaps', { n: ids.length }) }))),
      h('span', { class: 'fzpp-name', text: T('anyT') }),
      h('span', { class: 'fzpp-line', text: T('anyD') }));
  }
  function bar(step, m) {
    const play = h('button', { type: 'button', class: 'fzh-go is-primary fzpp-play', 'data-fid': 'pick:play', disabled: !K.net || !!st.pending, onclick: () => { try { o.startQuick(); } catch (e) { console.warn('[pick] play', e); } } }, h('span', { text: T('play') }));
    return h('div', { class: 'fzpp-bar' },
      h('div', { class: 'fzpp-bsum' }, emblem(m.id), h('span', null, h('small', { text: T('yourGame') }), h('b', { class: 'fzpp-bsel' }, h('span', { class: 'fzpp-bm', text: modeName(m) }), h('span', { class: 'fzpp-bx', text: ' · ' }), h('span', { class: 'fzpp-bmaps', text: mapsText(m.id) })))),
      h('div', { class: 'fzpp-bacts' },
        step === 1 ? K.button('fzm-btn--sm fzpp-next', 'pick:next', [h('span', { text: T('next') }), h('i', { class: 'fzh-chev', 'aria-hidden': 'true' })], () => { K.sfx('ui'); open(2); }) : null,
        play));
  }
  function screen(step) {
    const list = modes(); if (!list.length) return null;
    if (!list.some(m => m.id === st.mode)) st.mode = list[0].id;
    const m = cur(), view = h('div', { class: `fzm-wrap fzh-view fzpp fzpp--${step === 2 ? 'map' : 'mode'}`, 'data-fid': step === 2 ? 'pick:maps' : 'pick:modes' });
    view.append(head(step, m));
    if (step === 2) {
      const ids = mapsOf(m.id), sel = chosen(m.id);
      const grid = h('div', { class: 'fzpp-grid fzpp-maps', role: 'group', 'aria-label': `${T('mapT')} · ${modeName(m)}` }, anyCard(ids, !sel.length), ids.map((id, i) => mapCard(id, i + 1, sel.includes(id))));
      arrows(grid); view.append(grid);
    } else {
      const grid = h('div', { class: 'fzpp-grid fzpp-modes', role: 'group', 'aria-label': T('modeT') }, list.map((x, i) => modeCard(x, i, x.id === m.id)));
      arrows(grid); view.append(grid);
      watchCounts(view);
    }
    view.append(bar(step, m));
    return view;
  }

  return { hubPart, screen, back, open, quickMaps: K.quickMaps };
}
