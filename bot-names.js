// FRONT ZÉRO — [en-ligne] names of the soldiers the game adds to a match (online bots of net-bots.js, Zone bots of zone-referee.js, the engine's
// own bots for the map inspector and the tests). They read like the pseudos real players pick (same format as an account pseudo,
// account-store.js PSEUDO_RE): first names with a number, xX…Xx, words, underscores, a few English ones. No real person, no streamer, no brand,
// no character from a film, a series or a game, nothing offensive, sexual, political or religious.
// No import/export on purpose (like zone-rules.js): the server loads it with require(), the browser with `import './bot-names.js?v=rc10.13'` (globalThis.FZBotNames).
(function (root) {
  'use strict';
  const RE = /^[A-Za-z0-9_-]{3,16}$/;
  const NAMES = Object.freeze([
    'Kevin_13', 'xNoctis', 'Mathou', 'Raptor06', 'LeSniperDu59', 'Nono44', 'Ptit_Lu', 'Shadow77', 'Yanis_fr', 'Dr4ko',
    'Lucas_31', 'Enzo2009', 'Thomas-67', 'Hugo_bzh', 'Maxou_01', 'Theo_92', 'Nathan_42', 'LeoDu13', 'Clem38', 'Jojo_75',
    'Romain_33', 'Bastien57', 'Quentin_r', 'Alex_fps', 'SamLeVrai', 'Benji_62', 'Damien80', 'Julien_86', 'Antoine22', 'Manon_06',
    'Lea-35', 'Chloe_vb', 'Camille44', 'Ines_59', 'Sarah_71', 'Emma-29', 'Lola93', 'Jade_74', 'ZoeCht', 'xX_Faucon_Xx',
    'xXLynxNoirXx', 'xKoyot', 'xRafale', 'Tramontane_66', 'iTzMalo', 'LoupGris_', 'CorbeauNoir', 'RenardFute', 'Hibou34', 'Furet47',
    'Sanglier62', 'Chamois_73', 'PtitLouis', 'Kiwi_du_77', 'Fifou_84', 'Loulou31', 'Nours56', 'Gribouille', 'Mistigri', 'Pikou',
    'Titou_56', 'Doudou_972', 'Malik_974', 'Ryan_93', 'Mehdi_13', 'Sofiane_95', 'Bilal-78', 'Yassine_31', 'Amine59', 'Nassim_06',
    'Ilyes_92', 'Moussa_93', 'Issa77', 'Noa_28', 'Timeo_33', 'Evan44', 'Lenny_29', 'Mael_56', 'Gabin_21', 'Arthur71',
    'Louis_37', 'Paul-63', 'Victor_45', 'Adam_83', 'Rayan13', 'Nolan_57', 'Tom_49', 'Axel68', 'Robin_05', 'Dylan_38',
    'Kenan_17', 'Jonas76', 'Florian_24', 'Loic_85', 'Cedric70', 'Fred_59', 'Seb_33', 'Greg81', 'Yann_29', 'Erwan_22',
    'Gwen56', 'Killian_35', 'Tristan_35', 'Corentin56', 'MinuitPile', 'SilentFox', 'SteelWolf77', 'ColdShot', 'LastHope_', 'NoScope_Tom',
    'HeadHunter59', 'FastAim77', 'BlueRaven', 'RedFalcon_', 'Brouillard', 'Tempete_31', 'Orage59', 'Givre_73', 'Eclair06', 'Silex_',
    'Granit29', 'Cobalt_42', 'Basalte', 'Quartz86', 'Ardoise49', 'Sirocco34', 'Kr4ken', 'V1per', 'Sn1per_Fr', 'B0ulette',
    'Fr4gman', 'R3flex', 'Ph4ntom', 'Z3phyr', 'Gl1tch', 'Sp4rk', 'Bl4ze', 'tibo_gaming', 'mattou', 'juju_91',
    'nico-du-64', 'vince78', 'pierrot_63', 'flo_34', 'steph_57', 'lulu_pvp', 'Bobby_92', 'Tonio_06', 'Momo_93', 'Djo_59',
    'Kader_42', 'Sacha_75', 'Ethan_44', 'Lilian_13', 'Marius_83', 'Hector_21', 'Basile_29', 'Ugo_74', 'Aymeric_17', 'Jeremy-62',
    'Orion_31', 'SombreLune', 'Kaiz3n', 'Nixo31', 'Rokko_06', 'Loupiot', 'Patate_31', 'Tartine_13', 'Crepe_bzh', 'Croissant77',
  ]);
  /** Profile pictures a bot may show in a lobby (avatar-data.js ids open to every player or early levels): stable per name. '' = no account (the guest helmet). */
  const LOOKS = ['casque-nuit', 'masque-gaz', 'cagoule', 'beret', 'tankiste', 'vigie', 'fournaise', 'chevrons', 'cible', 'couteaux', 'etoile', 'loup', 'faucon', 'renard', 'ours', 'sanglier', 'port', 'col-blanc', 'depot', 'val-cendre'];
  const low = s => String(s || '').toLowerCase();
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  /** taken: Set of lower-case names already used (humans and other bots of the room); avoid(name): true for a name that must not be used (an account pseudo).
      Starts at a random place of the list, so two rooms rarely show the same faces. */
  function pick(taken, avoid, rnd) {
    const r = typeof rnd === 'function' ? rnd : Math.random, n = NAMES.length, at = Math.floor(r() * n) % n;
    for (let k = 0; k < n; k++) {
      const s = NAMES[(at + k) % n];
      if (taken && taken.has(low(s))) continue;
      if (avoid) { let bad = false; try { bad = !!avoid(s); } catch { bad = false; } if (bad) continue; }
      return s;
    }
    for (let k = 2; k < 1000; k++) { const s = NAMES[(at + k) % n].slice(0, 13) + k; if (!(taken && taken.has(low(s)))) return s; }       // never reached with 50 soldiers at most
    return 'Soldat' + Math.floor(r() * 9000 + 1000);
  }
  /** n distinct names (none in taken, none refused by avoid); taken is filled with them. */
  function deal(n, taken, avoid, rnd) {
    const t = taken || new Set(), out = [];
    for (let i = 0; i < n; i++) { const s = pick(t, avoid, rnd); t.add(low(s)); out.push(s); }
    return out;
  }
  /** The picture a bot shows next to its name in a lobby: about a third show none (like a guest), the others one of LOOKS. Same name, same picture. */
  function lookOf(name) { const h = hash(low(name)); return h % 3 === 0 ? '' : LOOKS[(h >>> 3) % LOOKS.length]; }
  const isName = s => typeof s === 'string' && NAMES.some(x => low(x) === low(s));

  const api = Object.freeze({ NAMES, LOOKS, RE, pick, deal, lookOf, isName });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZBotNames = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
