// FRONT ZÉRO — SABOTAGE: the rules, shared by the server (sabotage-referee.js) and the browser (sabotage-mode.js, sabotage-ui.js). [sabotage]
// [bombe-eco] Also Bombe's: the same solde, prices, list and kits, with Bombe's own numbers (MODES.bomb) and words (TEXT_BOMB).
// No import/export on purpose (like gear-data.js): the server loads it with require(), the browser with `import './sabotage-rules.js?v=rc10.14'` then reads
// globalThis.FZSabotage. Rounds built on Bombe: Saboteurs plant a charge on one of two sites, la Garde stops them or defuses it.
// The « solde » exists only inside a match: no link at all with credits, Éclats or real money.
(function (root) {
  'use strict';
  const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
  /** Times in ms. freeze = preparation and buying (players held in their spawn area); buyLive = buying still allowed in the spawn area after it. */
  const TIME = { freeze: 15000, round: 100000, fuse: 40000, plant: 3000, defuse: 5000, gap: 6000, buyLive: 20000 };
  /** First team to WIN rounds; sides swap after HALF rounds (13 rounds at most). */
  const WIN = 7, HALF = 6, TEAM = 5;
  /** [bombe-eco] The modes played with a solde. SABOTAGE: its numbers above. Bombe: its own (first to 9, swap after 8, 100 s rounds, 40 s fuse,
      5 s between rounds: server.js BOMB), only its freeze becomes SABOTAGE's 15 s so there is time to buy. Economy, prices, list and kits: shared. */
  const MODES = {
    sabotage: { TIME, WIN, HALF },
    bomb: { TIME: { freeze: 15000, round: 100000, fuse: 40000, plant: 3000, defuse: 5000, gap: 5000, buyLive: 20000 }, WIN: 9, HALF: 8 },
  };
  const of = mode => MODES[mode] || MODES.sabotage;
  /** [bombe-eco] Planting and defusing: the soldier must stand on the site's floor (or the bomb's), not on a floor above or below it.
      Height of the feet above or below that floor, in m (measured on every map's sites: .handoff/bombe-eco/t-sites.cjs). */
  const SITE_DY = 1.8;
  /** The spawn area for buying during combat: this far (m) from where the soldier started the round. */
  const BUY_R = 12;
  /** Economy of the solde. */
  const ECO = { start: 800, kill: 250, plant: 300, defuse: 300, win: 2500, loss: 1400, lossStep: 400, lossMax: 2600, max: 10000 };
  /** Armour: every life starts at the same base health (no class perk); armour comes only from buying. */
  const BASE_HP = 100, VEST = 50, HELMET_PRICE = 400;
  /** A helmet keeps this share of the headshot bonus (the multiplier above 1): 1.6 -> 1.3. */
  const HELMET_KEEP = 0.5;
  /** Weapons sold, with their price in solde. P9 is free: everyone starts with it, plus the Lame K-1 knife (never sold). */
  const WEAPON_PRICE = { p9: 0, mp: 700, hp: 600, rev: 800, pdw: 1100, sg: 1200, smg: 1250, dbs: 1300, hsmg: 1400, asg: 1400, xbow: 1700,
    brst: 2400, car: 2600, ar: 2800, bat: 2900, akr: 3000, dmr: 3600, sr: 4200, lmg: 4800, hsr: 5200 };
  /** Never sold in this mode (explicit). Every weapon missing from WEAPON_PRICE is not sold either. */
  const BANNED = ['rl', 'gl', 'mini'];
  const PISTOLS = ['p9', 'mp', 'hp', 'rev'];
  /** Gear: kind vest | helm | frag (the F-1 grenade, data.js path) | tac (a tactical item of gear-data.js: one type at a time). */
  const GEAR = {
    vest: { kind: 'vest', price: 600 },
    vesthelm: { kind: 'helm', price: 1000 },
    frag: { kind: 'frag', price: 300, max: 1 },
    flash: { kind: 'tac', price: 200, max: 2 },
    smoke: { kind: 'tac', price: 300, max: 1 },
    stun: { kind: 'tac', price: 250, max: 2 },
  };
  /** The buy screen, in this order: number key = column, then number key = row. wcat: i18n key of the heading (weaponCat.*), sab: own text. */
  const CATS = [
    { id: 'pistol', wcat: 'pistol', items: ['p9', 'hp', 'mp', 'rev'] },
    { id: 'smg', wcat: 'smg', items: ['pdw', 'smg', 'hsmg'] },
    { id: 'shotgun', wcat: 'shotgun', items: ['sg', 'dbs', 'asg'] },
    { id: 'rifle', wcat: 'assault', items: ['brst', 'car', 'ar', 'bat', 'akr'] },
    { id: 'marks', wcat: 'sniper', items: ['xbow', 'dmr', 'sr', 'hsr'] },
    { id: 'heavy', wcat: 'lmg', items: ['lmg'] },
    { id: 'gear', sab: 'catGear', items: ['vest', 'vesthelm', 'frag', 'flash', 'smoke', 'stun'] },
  ];
  /** Own texts of the mode, 6 languages [fr, en, es, de, pt, it]. */
  const TEXT = {
    mode: ['Sabotage', 'Sabotage', 'Sabotaje', 'Sabotage', 'Sabotagem', 'Sabotaggio'],
    att: ['Saboteurs', 'Saboteurs', 'Saboteadores', 'Saboteure', 'Sabotadores', 'Sabotatori'],
    def: ['La Garde', 'The Guard', 'La Guardia', 'Die Wache', 'A Guarda', 'La Guardia'],
    attShort: ['SABOTEURS', 'SABOTEURS', 'SABOTEADORES', 'SABOTEURE', 'SABOTADORES', 'SABOTATORI'],
    defShort: ['LA GARDE', 'THE GUARD', 'LA GUARDIA', 'DIE WACHE', 'A GUARDA', 'LA GUARDIA'],
    desc: ['Cinq contre cinq, en manches. Les Saboteurs posent une charge sur l’un des deux sites, la Garde les arrête ou la désamorce. Une vie par manche, une solde pour acheter tes armes. Les bonus de classe ne comptent pas : même santé pour tous, le blindage s’achète.',
      'Five against five, in rounds. The Saboteurs plant a charge on one of two sites, the Guard stops them or defuses it. One life per round, a pay to buy your weapons. Class perks do not apply: same health for all, armour is bought.',
      'Cinco contra cinco, por rondas. Los Saboteadores colocan una carga en una de las dos zonas, la Guardia los detiene o la desactiva. Una vida por ronda, una paga para comprar tus armas. Las ventajas de clase no cuentan: misma salud para todos, el blindaje se compra.',
      'Fünf gegen fünf, in Runden. Die Saboteure legen eine Ladung an einem der zwei Ziele, die Wache stoppt sie oder entschärft sie. Ein Leben pro Runde, ein Sold für deine Waffen. Klassenvorteile gelten nicht: gleiche Gesundheit für alle, Panzerung wird gekauft.',
      'Cinco contra cinco, por rondas. Os Sabotadores colocam uma carga num dos dois locais, a Guarda trava-os ou desarma-a. Uma vida por ronda, um soldo para comprar as tuas armas. As vantagens de classe não contam: mesma vida para todos, a blindagem compra-se.',
      'Cinque contro cinque, a round. I Sabotatori piazzano una carica su uno dei due siti, la Guardia li ferma o la disinnesca. Una vita per round, una paga per comprare le armi. I bonus di classe non valgono: stessa salute per tutti, la corazza si compra.'],
    solde: ['Solde', 'Pay', 'Paga', 'Sold', 'Soldo', 'Paga'],
    buy: ['ACHATS', 'BUY', 'COMPRAS', 'KAUF', 'COMPRAS', 'ACQUISTI'],
    buyTitle: ['Armurerie de campagne', 'Field armoury', 'Armería de campaña', 'Feldwaffenkammer', 'Armaria de campanha', 'Armeria da campo'],
    buyHint: ['Clic ou touches 1-7 puis 1-6 · {key} ou Échap pour fermer', 'Click, or keys 1-7 then 1-6 · {key} or Esc to close', 'Clic o teclas 1-7 y luego 1-6 · {key} o Esc para cerrar', 'Klick oder Tasten 1-7, dann 1-6 · {key} oder Esc zum Schließen', 'Clique ou teclas 1-7 e depois 1-6 · {key} ou Esc para fechar', 'Clic o tasti 1-7 poi 1-6 · {key} o Esc per chiudere'],
    buyTouch: ['Touche un article pour l’acheter', 'Tap an item to buy it', 'Toca un artículo para comprarlo', 'Tippe auf einen Artikel, um ihn zu kaufen', 'Toca num artigo para o comprar', 'Tocca un articolo per comprarlo'],
    buyLeft: ['Achats encore {s} s', 'Buying for {s} s', 'Compras {s} s más', 'Kaufen noch {s} s', 'Compras mais {s} s', 'Acquisti ancora {s} s'],
    buyClosed: ['Achats fermés', 'Buying closed', 'Compras cerradas', 'Kauf geschlossen', 'Compras fechadas', 'Acquisti chiusi'],
    buyOutside: ['Achats seulement dans ta zone de départ', 'Buying only in your starting area', 'Compras solo en tu zona de salida', 'Kaufen nur im Startbereich', 'Compras só na tua zona de partida', 'Acquisti solo nella zona di partenza'],
    close: ['FERMER', 'CLOSE', 'CERRAR', 'SCHLIESSEN', 'FECHAR', 'CHIUDI'],
    owned: ['Équipé', 'Equipped', 'Equipado', 'Ausgerüstet', 'Equipado', 'Equipaggiato'],
    free: ['Gratuit', 'Free', 'Gratis', 'Gratis', 'Grátis', 'Gratis'],
    full: ['Au maximum', 'Full', 'Al máximo', 'Voll', 'No máximo', 'Al massimo'],
    noCash: ['Solde insuffisante', 'Not enough pay', 'Paga insuficiente', 'Sold reicht nicht', 'Soldo insuficiente', 'Paga insufficiente'],
    slotTaken: ['Un seul équipement tactique à la fois', 'One tactical item type at a time', 'Un solo equipo táctico a la vez', 'Nur eine taktische Ausrüstung', 'Um só equipamento tático de cada vez', 'Un solo equipaggiamento tattico'],
    replaces: ['remplace {name}', 'replaces {name}', 'sustituye {name}', 'ersetzt {name}', 'substitui {name}', 'sostituisce {name}'],
    bought: ['Achat : {name}', 'Bought: {name}', 'Compra: {name}', 'Gekauft: {name}', 'Compra: {name}', 'Acquisto: {name}'],
    refused: ['Achat refusé', 'Purchase refused', 'Compra rechazada', 'Kauf abgelehnt', 'Compra recusada', 'Acquisto rifiutato'],
    catGear: ['Équipement', 'Equipment', 'Equipo', 'Ausrüstung', 'Equipamento', 'Equipaggiamento'],
    vest: ['Gilet', 'Vest', 'Chaleco', 'Weste', 'Colete', 'Giubbotto'],
    vesthelm: ['Gilet + casque', 'Vest + helmet', 'Chaleco + casco', 'Weste + Helm', 'Colete + capacete', 'Giubbotto + elmetto'],
    helmOnly: ['Casque seul', 'Helmet only', 'Solo casco', 'Nur Helm', 'Só capacete', 'Solo elmetto'],
    armorN: ['Blindage {n}', 'Armour {n}', 'Blindaje {n}', 'Panzerung {n}', 'Blindagem {n}', 'Corazza {n}'],
    main: ['Principale', 'Main', 'Principal', 'Primär', 'Principal', 'Primaria'],
    side: ['Poing', 'Sidearm', 'Pistola', 'Seitenwaffe', 'Pistola', 'Pistola'],
    armour: ['Blindage', 'Armour', 'Blindaje', 'Panzerung', 'Blindagem', 'Corazza'],
    helmet: ['casque', 'helmet', 'casco', 'Helm', 'capacete', 'elmetto'],
    helmNote: ['moins de dégâts à la tête', 'less head damage', 'menos daño en la cabeza', 'weniger Kopfschaden', 'menos dano na cabeça', 'meno danni alla testa'],
    // end-of-round line
    eKill: ['élimination', 'elimination', 'eliminación', 'Eliminierung', 'eliminação', 'eliminazione'],
    eKills: ['éliminations', 'eliminations', 'eliminaciones', 'Eliminierungen', 'eliminações', 'eliminazioni'],
    ePlant: ['charge posée', 'charge planted', 'carga colocada', 'Ladung gelegt', 'carga colocada', 'carica piazzata'],
    eDefuse: ['charge désamorcée', 'charge defused', 'carga desactivada', 'Ladung entschärft', 'carga desarmada', 'carica disinnescata'],
    eWin: ['manche gagnée', 'round won', 'ronda ganada', 'Runde gewonnen', 'ronda ganha', 'round vinto'],
    eLoss: ['manche perdue', 'round lost', 'ronda perdida', 'Runde verloren', 'ronda perdida', 'round perso'],
    eStreak: ['{n} de suite', '{n} in a row', '{n} seguidas', '{n} in Folge', '{n} seguidas', '{n} di fila'],
    eCap: ['plafond atteint', 'cap reached', 'tope alcanzado', 'Obergrenze erreicht', 'limite atingido', 'tetto raggiunto'],
    eTotal: ['Solde {n}', 'Pay {n}', 'Paga {n}', 'Sold {n}', 'Soldo {n}', 'Paga {n}'],
    eNothing: ['Rien gagné cette manche', 'Nothing earned this round', 'Nada ganado esta ronda', 'Diese Runde nichts verdient', 'Nada ganho nesta ronda', 'Niente guadagnato questo round'],
    reset: ['Changement de camp : solde remise à {n}, armes rendues', 'Sides swapped: pay back to {n}, weapons handed in', 'Cambio de bando: paga a {n}, armas devueltas', 'Seitenwechsel: Sold zurück auf {n}, Waffen abgegeben', 'Troca de lado: soldo a {n}, armas entregues', 'Cambio di campo: paga a {n}, armi riconsegnate'],
    // HUD and messages
    roundOf: ['Manche {n}/{max}', 'Round {n}/{max}', 'Ronda {n}/{max}', 'Runde {n}/{max}', 'Ronda {n}/{max}', 'Round {n}/{max}'],
    youAre: ['Tu es {side}', 'You are {side}', 'Eres {side}', 'Du bist {side}', 'És {side}', 'Sei {side}'],
    prep: ['Préparation : achète ton équipement', 'Preparation: buy your gear', 'Preparación: compra tu equipo', 'Vorbereitung: kauf deine Ausrüstung', 'Preparação: compra o teu equipamento', 'Preparazione: compra il tuo equipaggiamento'],
    plant: ['Pose la charge sur un site', 'Plant the charge on a site', 'Coloca la carga en una zona', 'Leg die Ladung an einem Ziel', 'Coloca a carga num local', 'Piazza la carica su un sito'],
    defend: ['Défends les sites A et B', 'Defend sites A and B', 'Defiende las zonas A y B', 'Verteidige die Ziele A und B', 'Defende os locais A e B', 'Difendi i siti A e B'],
    protect: ['Protège la charge', 'Protect the charge', 'Protege la carga', 'Beschütze die Ladung', 'Protege a carga', 'Proteggi la carica'],
    defuse: ['Désamorce la charge', 'Defuse the charge', 'Desactiva la carga', 'Entschärfe die Ladung', 'Desarma a carga', 'Disinnesca la carica'],
    holdPlant: ['Maintiens {key} pour poser la charge', 'Hold {key} to plant the charge', 'Mantén {key} para colocar la carga', 'Halte {key}, um die Ladung zu legen', 'Mantém {key} para colocar a carga', 'Tieni premuto {key} per piazzare la carica'],
    planting: ['Pose de la charge…', 'Planting the charge…', 'Colocando la carga…', 'Ladung wird gelegt…', 'A colocar a carga…', 'Piazzamento carica…'],
    planted: ['CHARGE POSÉE', 'CHARGE PLANTED', 'CARGA COLOCADA', 'LADUNG GELEGT', 'CARGA COLOCADA', 'CARICA PIAZZATA'],
    holdDefuse: ['Maintiens {key} pour désamorcer', 'Hold {key} to defuse', 'Mantén {key} para desactivar', 'Halte {key} zum Entschärfen', 'Mantém {key} para desarmar', 'Tieni premuto {key} per disinnescare'],
    defusing: ['Désamorçage…', 'Defusing…', 'Desactivando…', 'Wird entschärft…', 'A desarmar…', 'Disinnesco…'],
    defused: ['CHARGE DÉSAMORCÉE', 'CHARGE DEFUSED', 'CARGA DESACTIVADA', 'LADUNG ENTSCHÄRFT', 'CARGA DESARMADA', 'CARICA DISINNESCATA'],
    exploded: ['LA CHARGE A SAUTÉ', 'THE CHARGE WENT OFF', 'LA CARGA HA ESTALLADO', 'DIE LADUNG IST HOCHGEGANGEN', 'A CARGA REBENTOU', 'LA CARICA È SALTATA'],
    allyPlanting: ['{name} pose la charge', '{name} is planting the charge', '{name} está colocando la carga', '{name} legt die Ladung', '{name} está a colocar a carga', '{name} sta piazzando la carica'],
    statPlants: ['Charges posées', 'Charges planted', 'Cargas colocadas', 'Gelegte Ladungen', 'Cargas colocadas', 'Cariche piazzate'],
    statEarned: ['Solde gagnée', 'Pay earned', 'Paga ganada', 'Verdienter Sold', 'Soldo ganho', 'Paga guadagnata'],
    charge: ['Charge', 'Charge', 'Carga', 'Ladung', 'Carga', 'Carica'],
    // [sabotage] CORRECTIF 1: the two sites read as sites, the one charge of the round has a carrier
    site: ['SITE {s}', 'SITE {s}', 'ZONA {s}', 'ZIEL {s}', 'LOCAL {s}', 'SITO {s}'],
    tagCharge: ['CHARGE', 'CHARGE', 'CARGA', 'LADUNG', 'CARGA', 'CARICA'],
    chargeMk: ['CHARGE AU SOL', 'CHARGE ON THE GROUND', 'CARGA EN EL SUELO', 'LADUNG AM BODEN', 'CARGA NO CHÃO', 'CARICA A TERRA'],
    carryMe: ['Tu portes la charge : pose-la sur le site A ou B', 'You carry the charge: plant it on site A or B', 'Llevas la carga: colócala en la zona A o B', 'Du trägst die Ladung: leg sie an Ziel A oder B', 'Levas a carga: coloca-a no local A ou B', 'Porti la carica: piazzala sul sito A o B'],
    carryAlly: ['{name} porte la charge : escorte-le jusqu’à un site', '{name} carries the charge: escort them to a site', '{name} lleva la carga: escóltalo hasta una zona', '{name} trägt die Ladung: begleite ihn zu einem Ziel', '{name} leva a carga: escolta-o até um local', '{name} porta la carica: scortalo fino a un sito'],
    chargeDown: ['La charge est tombée : ramasse-la', 'The charge was dropped: pick it up', 'La carga ha caído: recógela', 'Die Ladung liegt am Boden: heb sie auf', 'A carga caiu: apanha-a', 'La carica è a terra: raccoglila'],
    noCharge: ['Seul le porteur de la charge peut la poser', 'Only the charge carrier can plant it', 'Solo quien lleva la carga puede colocarla', 'Nur der Träger der Ladung kann sie legen', 'Só quem leva a carga a pode colocar', 'Solo chi porta la carica può piazzarla'],
    gotMe: ['Tu as la charge', 'You have the charge', 'Tienes la carga', 'Du hast die Ladung', 'Tens a carga', 'Hai la carica'],
    gotAlly: ['{name} a la charge', '{name} has the charge', '{name} tiene la carga', '{name} hat die Ladung', '{name} tem a carga', '{name} ha la carica'],
    dropped: ['La charge est tombée', 'The charge was dropped', 'La carga ha caído', 'Die Ladung ist gefallen', 'A carga caiu', 'La carica è caduta'],
    // [sabotage] CORRECTIF 2: picked up from the ground (feed), and the badge of the one who carries it
    pickMe: ['Tu as ramassé la charge', 'You picked up the charge', 'Has recogido la carga', 'Du hast die Ladung aufgehoben', 'Apanhaste a carga', 'Hai raccolto la carica'],
    pickAlly: ['{name} a ramassé la charge', '{name} picked up the charge', '{name} ha recogido la carga', '{name} hat die Ladung aufgehoben', '{name} apanhou a carga', '{name} ha raccolto la carica'],
    carryBadge: ['TU PORTES LA CHARGE', 'YOU CARRY THE CHARGE', 'LLEVAS LA CARGA', 'DU TRÄGST DIE LADUNG', 'LEVAS A CARGA', 'PORTI LA CARICA'],
    swap: ['CHANGEMENT DE CAMP', 'SIDES SWAPPED', 'CAMBIO DE BANDO', 'SEITENWECHSEL', 'TROCA DE LADO', 'CAMBIO DI CAMPO'],
    lastRound: ['DERNIÈRE MANCHE AVANT LE CHANGEMENT DE CAMP', 'LAST ROUND BEFORE THE SWAP', 'ÚLTIMA RONDA ANTES DEL CAMBIO', 'LETZTE RUNDE VOR DEM SEITENWECHSEL', 'ÚLTIMA RONDA ANTES DA TROCA', 'ULTIMO ROUND PRIMA DEL CAMBIO'],
    // [bombe-eco] the carrier is told the key from the start; the others on a site are told who carries it
    carryKey: ['Tu portes la charge : sur le site A ou B, maintiens {key}', 'You carry the charge: on site A or B, hold {key}', 'Llevas la carga: en la zona A o B, mantén {key}', 'Du trägst die Ladung: an Ziel A oder B {key} halten', 'Levas a carga: no local A ou B, mantém {key}', 'Porti la carica: sul sito A o B, tieni premuto {key}'],
    noChargeBy: ['{name} porte la charge : lui seul peut la poser', '{name} carries the charge: only they can plant it', '{name} lleva la carga: solo él puede colocarla', '{name} trägt die Ladung: nur er kann sie legen', '{name} leva a carga: só ele a pode colocar', '{name} porta la carica: solo lui può piazzarla'],
    wrongFloor: ['Le site est à un autre étage', 'The site is on another floor', 'La zona está en otro piso', 'Das Ziel ist auf einer anderen Ebene', 'O local está noutro piso', 'Il sito è a un altro piano'],
  };
  /** [bombe-eco] Bombe's own words where SABOTAGE says « charge », « Saboteurs », « la Garde ». Same keys as TEXT; any key missing here is TEXT's. */
  const TEXT_BOMB = {
    mode: ['Bombe', 'Bomb', 'Bomba', 'Bombe', 'Bomba', 'Bomba'],
    att: ['Attaquants', 'Attackers', 'Atacantes', 'Angreifer', 'Atacantes', 'Attaccanti'],
    def: ['Défenseurs', 'Defenders', 'Defensores', 'Verteidiger', 'Defensores', 'Difensori'],
    attShort: ['ATTAQUANTS', 'ATTACKERS', 'ATACANTES', 'ANGREIFER', 'ATACANTES', 'ATTACCANTI'],
    defShort: ['DÉFENSEURS', 'DEFENDERS', 'DEFENSORES', 'VERTEIDIGER', 'DEFENSORES', 'DIFENSORI'],
    ePlant: ['bombe posée', 'bomb planted', 'bomba colocada', 'Bombe gelegt', 'bomba plantada', 'bomba piazzata'],
    eDefuse: ['bombe désamorcée', 'bomb defused', 'bomba desactivada', 'Bombe entschärft', 'bomba desarmada', 'bomba disinnescata'],
    charge: ['Bombe', 'Bomb', 'Bomba', 'Bombe', 'Bomba', 'Bomba'],
    tagCharge: ['BOMBE', 'BOMB', 'BOMBA', 'BOMBE', 'BOMBA', 'BOMBA'],
    chargeMk: ['BOMBE AU SOL', 'BOMB ON THE GROUND', 'BOMBA EN EL SUELO', 'BOMBE AM BODEN', 'BOMBA NO CHÃO', 'BOMBA A TERRA'],
    carryMe: ['Tu portes la bombe : pose-la sur le site A ou B', 'You carry the bomb: plant it on site A or B', 'Llevas la bomba: colócala en la zona A o B', 'Du trägst die Bombe: leg sie an Ziel A oder B', 'Levas a bomba: planta-a no local A ou B', 'Porti la bomba: piazzala sul sito A o B'],
    carryKey: ['Tu portes la bombe : sur le site A ou B, maintiens {key}', 'You carry the bomb: on site A or B, hold {key}', 'Llevas la bomba: en la zona A o B, mantén {key}', 'Du trägst die Bombe: an Ziel A oder B {key} halten', 'Levas a bomba: no local A ou B, mantém {key}', 'Porti la bomba: sul sito A o B, tieni premuto {key}'],
    carryAlly: ['{name} porte la bombe : escorte-le jusqu’à un site', '{name} carries the bomb: escort them to a site', '{name} lleva la bomba: escóltalo hasta una zona', '{name} trägt die Bombe: begleite ihn zu einem Ziel', '{name} leva a bomba: escolta-o até um local', '{name} porta la bomba: scortalo fino a un sito'],
    chargeDown: ['La bombe est tombée : ramasse-la', 'The bomb was dropped: pick it up', 'La bomba ha caído: recógela', 'Die Bombe liegt am Boden: heb sie auf', 'A bomba caiu: apanha-a', 'La bomba è a terra: raccoglila'],
    noCharge: ['Seul le porteur de la bombe peut la poser', 'Only the bomb carrier can plant it', 'Solo quien lleva la bomba puede colocarla', 'Nur der Träger der Bombe kann sie legen', 'Só quem leva a bomba a pode plantar', 'Solo chi porta la bomba può piazzarla'],
    noChargeBy: ['{name} porte la bombe : lui seul peut la poser', '{name} carries the bomb: only they can plant it', '{name} lleva la bomba: solo él puede colocarla', '{name} trägt die Bombe: nur er kann sie legen', '{name} leva a bomba: só ele a pode plantar', '{name} porta la bomba: solo lui può piazzarla'],
    gotMe: ['Tu as la bombe', 'You have the bomb', 'Tienes la bomba', 'Du hast die Bombe', 'Tens a bomba', 'Hai la bomba'],
    gotAlly: ['{name} a la bombe', '{name} has the bomb', '{name} tiene la bomba', '{name} hat die Bombe', '{name} tem a bomba', '{name} ha la bomba'],
    dropped: ['La bombe est tombée', 'The bomb was dropped', 'La bomba ha caído', 'Die Bombe ist gefallen', 'A bomba caiu', 'La bomba è caduta'],
    pickMe: ['Tu as ramassé la bombe', 'You picked up the bomb', 'Has recogido la bomba', 'Du hast die Bombe aufgehoben', 'Apanhaste a bomba', 'Hai raccolto la bomba'],
    pickAlly: ['{name} a ramassé la bombe', '{name} picked up the bomb', '{name} ha recogido la bomba', '{name} hat die Bombe aufgehoben', '{name} apanhou a bomba', '{name} ha raccolto la bomba'],
    carryBadge: ['TU PORTES LA BOMBE', 'YOU CARRY THE BOMB', 'LLEVAS LA BOMBA', 'DU TRÄGST DIE BOMBE', 'LEVAS A BOMBA', 'PORTI LA BOMBA'],
  };
  const MODE_TEXT = { bomb: TEXT_BOMB };
  const li = lang => { const i = LANGS.indexOf(lang); return i < 0 ? 0 : i; };
  const fmt = (s, p) => (p ? String(s).replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(p, k) ? String(p[k]) : m)) : String(s));
  /** mode [bombe-eco]: 'bomb' takes Bombe's words first (TEXT_BOMB); none or 'sabotage': SABOTAGE's. */
  const t = (key, lang, params, mode) => { const own = mode && MODE_TEXT[mode], a = (own && own[key]) || TEXT[key]; if (!a) return key; const s = a[li(lang)]; return fmt(s === undefined ? a[0] : s, params); };
  /** 12 345 with a no-break space, whatever the language (numbers read the same everywhere in the HUD; the narrow one has no glyph in the HUD font). */
  const money = n => String(Math.max(0, Math.round(n) | 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  /* ---------- economy ---------- */
  /** Pay for a lost round: 1 400, then +400 for each further loss in a row, up to 2 600. streak = losses in a row, this one included (>= 1). */
  function lossBonus(streak) { const n = Math.max(1, streak | 0); return Math.min(ECO.lossMax, ECO.loss + ECO.lossStep * (n - 1)); }
  /** Adds n to a solde, capped at ECO.max. Returns [new solde, what was really added]. */
  function credit(cash, n) { const next = Math.min(ECO.max, Math.max(0, cash) + Math.max(0, n)); return [next, next - Math.max(0, cash)]; }

  /* ---------- kits and purchases ---------- */
  /** What a soldier carries in this mode. p: main weapon (slot 0) or null, s: sidearm, a: armour points, h: helmet, g: F-1 grenades, T: tactical {id, n} or null. */
  const baseKit = () => ({ p: null, s: 'p9', a: 0, h: 0, g: 0, T: null });
  const cloneKit = k => ({ p: k.p || null, s: k.s || 'p9', a: k.a > 0 ? k.a : 0, h: k.h ? 1 : 0, g: k.g > 0 ? k.g | 0 : 0, T: k.T && k.T.n > 0 ? { id: k.T.id, n: k.T.n | 0 } : null });
  const isWeapon = id => Object.prototype.hasOwnProperty.call(WEAPON_PRICE, id);
  const isPistol = id => PISTOLS.indexOf(id) >= 0;
  const isGear = id => Object.prototype.hasOwnProperty.call(GEAR, id);
  const sold = id => typeof id === 'string' && (isWeapon(id) || isGear(id)) && BANNED.indexOf(id) < 0;
  /** Price of an item for this kit (the helmet alone costs 400 when the vest is full). null when not sold. */
  function price(id, kit) {
    if (!sold(id)) return null;
    if (isWeapon(id)) return WEAPON_PRICE[id];
    if (id === 'vesthelm') { const k = kit || baseKit(); return (k.a >= VEST ? 0 : GEAR.vest.price) + (k.h ? 0 : HELMET_PRICE); }
    return GEAR[id].price;
  }
  /** Why this purchase cannot be made (a code), or null when it can. Same function on the server (authority) and in the buy screen (grey-out). */
  function check(kit, cash, id) {
    if (!sold(id)) return 'banned';
    const k = kit || baseKit();
    if (isWeapon(id)) { if (isPistol(id) ? k.s === id : k.p === id) return 'owned'; }
    else {
      const g = GEAR[id];
      if (g.kind === 'vest' && k.a >= VEST) return 'owned';
      if (g.kind === 'helm' && k.a >= VEST && k.h) return 'owned';
      if (g.kind === 'frag' && k.g >= g.max) return 'full';
      if (g.kind === 'tac') { if (k.T && k.T.n > 0 && k.T.id !== id) return 'slot'; if (k.T && k.T.id === id && k.T.n >= g.max) return 'full'; }
    }
    if (price(id, k) > cash) return 'cash';
    return null;
  }
  /** Applies a purchase that check() allowed. Returns { cost, drop } (drop: the weapon it replaces, to leave on the ground, or null). */
  function apply(kit, id) {
    const cost = price(id, kit); let drop = null;
    if (isWeapon(id)) {
      if (isPistol(id)) { if (kit.s && kit.s !== 'p9') drop = kit.s; kit.s = id; }
      else { drop = kit.p || null; kit.p = id; }
    } else {
      const g = GEAR[id];
      if (g.kind === 'vest') kit.a = VEST;
      else if (g.kind === 'helm') { kit.a = VEST; kit.h = 1; }
      else if (g.kind === 'frag') kit.g = (kit.g | 0) + 1;
      else if (g.kind === 'tac') kit.T = kit.T && kit.T.id === id ? { id, n: kit.T.n + 1 } : { id, n: 1 };
    }
    return { cost, drop };
  }
  /** Weapons this kit may fire (the knife always). */
  function owns(kit, id) { return id === 'knife' || (!!kit && (kit.p === id || kit.s === id)); }
  /** Damage of a head hit on a soldier with a helmet: the bonus above the body damage is halved. */
  function helmet(amount, hs) { if (!(hs > 1)) return amount; return amount * (1 + (hs - 1) * HELMET_KEEP) / hs; }

  /* ---------- bots: simple buying rules ---------- */
  const RIFLES = ['ar', 'akr', 'car', 'bat', 'brst'];
  const SMGS = ['smg', 'pdw', 'hsmg', 'sg'];
  /** The purchases of one bot this round, cheapest decision first. o = { round, pistolRound, lastBeforeSwap, matchPoint, teamAvg, rnd() }. Returns item ids in order. */
  function botPlan(kit, cash, o) {
    const rnd = o.rnd || Math.random, out = [], k = cloneKit(kit); let c = cash;
    const buy = id => { if (check(k, c, id)) return false; const r = apply(k, id); c -= r.cost; out.push(id); return true; };
    const allIn = !!(o.lastBeforeSwap || o.matchPoint);
    if (o.pistolRound) {       // 800: armour or a better sidearm (bots throw only the F-1: they never buy tactical items)
      if (rnd() < 0.5) buy('vest'); else buy(rnd() < 0.5 ? 'hp' : 'rev');
      return out;
    }
    const hasMain = !!k.p;
    if (!hasMain) {
      const full = c >= 3900, save = !allIn && (c < 2000 || (c < 3900 && o.teamAvg < 3000));
      if (full) {       // rich: a rifle, sometimes a precision rifle, then armour
        const pick = c >= 6200 && rnd() < 0.18 ? 'sr' : c >= 5900 && rnd() < 0.08 ? 'lmg' : RIFLES[Math.floor(rnd() * RIFLES.length)];
        buy(pick); buy('vesthelm'); if (k.a < VEST) buy('vest');
      } else if (!save) {       // force or all-in: a cheap main weapon and armour if it is left
        const cheap = SMGS.filter(id => WEAPON_PRICE[id] <= c - (c >= 1900 ? 600 : 0));
        if (cheap.length) buy(cheap[Math.floor(rnd() * cheap.length)]);
        buy('vest');
      } else if (c >= 1400 && rnd() < 0.3) buy('vest');       // save round: at most a vest
    } else { buy('vesthelm'); if (k.a < VEST) buy('vest'); }       // kept its weapon: armour first
    if (c >= 2400 || (allIn && c >= 300)) buy('frag');
    return out;
  }

  const api = { LANGS, TIME, WIN, HALF, TEAM, BUY_R, ECO, BASE_HP, VEST, HELMET_PRICE, HELMET_KEEP, WEAPON_PRICE, BANNED, PISTOLS, GEAR, CATS, TEXT,
    t, money, lossBonus, credit, baseKit, cloneKit, isWeapon, isPistol, isGear, sold, price, check, apply, owns, helmet, botPlan,
    MODES, of, SITE_DY, TEXT_BOMB };       // [bombe-eco]
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZSabotage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
