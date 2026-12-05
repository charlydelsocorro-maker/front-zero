// FRONT ZÉRO — profile pictures (avatars): the list, shared by the browser and the server. No import/export on purpose (like gear-data.js):
// the server loads it with require() and refuses any avatar id that is not here (account-server.js SCHEMA); the browser does
// `import './avatar-data.js?v=rc10.11'` then reads globalThis.FZAvatarData. The pictures themselves are drawn by avatar-art.js (client only).
// A player can only pick from this list: never an upload, never an address. Every picture is original to FRONT ZÉRO.
// Lock rules (lock):
//   none            free for everyone
//   { lv: n }       free from player level n (level = floor(xp / 1000) + 1)
//   { pass, tier, prem? }  season pass `pass` (season id): reached tier `tier` (prem: on the officer's track). Once reached it is kept for good
//                   (added to the profile's avOwned, synced), even after the season.
//   { ec: n }       bought once for n Éclats (the device balance, like the shop), then kept (avOwned)
//   { excl: key }   exclusive reward: only given by the server (admin tools, season rewards), never sold
// NEVER remove an id from this list (a stored profile could hold it and the server would refuse it): hide it with `hidden: true` instead.
(function (root) {
  'use strict';
  const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
  const DEFAULT = 'casque';
  const CATS = [
    { id: 'casque', n: ['Casques et masques', 'Helmets and masks', 'Cascos y máscaras', 'Helme und Masken', 'Capacetes e máscaras', 'Elmetti e maschere'] },
    { id: 'faction', n: ['Front vivant', 'Living front', 'Frente vivo', 'Lebendige Front', 'Frente vivo', 'Fronte vivo'] },
    { id: 'insigne', n: ['Insignes', 'Insignia', 'Insignias', 'Abzeichen', 'Insígnias', 'Insegne'] },
    { id: 'animal', n: ['Animaux', 'Animals', 'Animales', 'Tiere', 'Animais', 'Animali'] },
    { id: 'paysage', n: ['Champs de bataille', 'Battlefields', 'Campos de batalla', 'Schlachtfelder', 'Campos de batalha', 'Campi di battaglia'] },
    { id: 'exclusif', n: ['Exclusifs', 'Exclusives', 'Exclusivos', 'Exklusiv', 'Exclusivos', 'Esclusivi'] },
  ];
  const A = (id, cat, n, lock) => Object.freeze({ id, cat, n: Object.freeze(n), lock: lock ? Object.freeze(lock) : null });
  const LIST = Object.freeze([
    // helmets and masks
    A('casque', 'casque', ['Casque de combat', 'Combat helmet', 'Casco de combate', 'Gefechtshelm', 'Capacete de combate', 'Elmetto da combattimento']),
    A('casque-nuit', 'casque', ['Vision nocturne', 'Night vision', 'Visión nocturna', 'Nachtsicht', 'Visão noturna', 'Visione notturna']),
    A('masque-gaz', 'casque', ['Masque à gaz', 'Gas mask', 'Máscara de gas', 'Gasmaske', 'Máscara de gás', 'Maschera antigas']),
    A('cagoule', 'casque', ['Cagoule', 'Balaclava', 'Pasamontañas', 'Sturmhaube', 'Balaclava', 'Passamontagna']),
    A('beret', 'casque', ['Béret', 'Beret', 'Boina', 'Barett', 'Boina', 'Basco'], { lv: 5 }),
    A('tankiste', 'casque', ['Tankiste', 'Tank crew', 'Tanquista', 'Panzerfahrer', 'Tanquista', 'Carrista'], { lv: 15 }),
    A('pilote', 'casque', ['Pilote', 'Pilot', 'Piloto', 'Pilot', 'Piloto', 'Pilota'], { pass: 's1', tier: 15 }),
    A('demineur', 'casque', ['Démineur', 'Bomb tech', 'Artificiero', 'Entschärfer', 'Sapador', 'Artificiere'], { lv: 30 }),
    // the two sides of the living front
    A('vigie', 'faction', ['VIGIE', 'VIGIE', 'VIGIE', 'VIGIE', 'VIGIE', 'VIGIE']),
    A('fournaise', 'faction', ['FOURNAISE', 'FOURNAISE', 'FOURNAISE', 'FOURNAISE', 'FOURNAISE', 'FOURNAISE']),
    // insignia
    A('chevrons', 'insigne', ['Chevrons', 'Chevrons', 'Galones', 'Winkel', 'Divisas', 'Gradi']),
    A('cible', 'insigne', ['Réticule', 'Reticle', 'Retícula', 'Fadenkreuz', 'Retícula', 'Reticolo']),
    A('couteaux', 'insigne', ['Lames croisées', 'Crossed blades', 'Hojas cruzadas', 'Gekreuzte Klingen', 'Lâminas cruzadas', 'Lame incrociate'], { lv: 10 }),
    A('etoile', 'insigne', ['Étoile d’officier', 'Officer’s star', 'Estrella de oficial', 'Offiziersstern', 'Estrela de oficial', 'Stella d’ufficiale'], { lv: 20 }),
    A('ailes', 'insigne', ['Ailes du saut', 'Jump wings', 'Alas de salto', 'Sprungschwingen', 'Asas de salto', 'Ali del lancio'], { lv: 40 }),
    A('crane', 'insigne', ['Crâne casqué', 'Helmeted skull', 'Calavera con casco', 'Behelmter Schädel', 'Caveira de capacete', 'Teschio con elmetto'], { ec: 500 }),
    // animals
    A('loup', 'animal', ['Loup', 'Wolf', 'Lobo', 'Wolf', 'Lobo', 'Lupo']),
    A('faucon', 'animal', ['Faucon', 'Falcon', 'Halcón', 'Falke', 'Falcão', 'Falco']),
    A('renard', 'animal', ['Renard', 'Fox', 'Zorro', 'Fuchs', 'Raposa', 'Volpe']),
    A('ours', 'animal', ['Ours', 'Bear', 'Oso', 'Bär', 'Urso', 'Orso']),
    A('sanglier', 'animal', ['Sanglier', 'Boar', 'Jabalí', 'Keiler', 'Javali', 'Cinghiale']),
    A('corbeau', 'animal', ['Corbeau', 'Raven', 'Cuervo', 'Rabe', 'Corvo', 'Corvo'], { pass: 's1', tier: 5 }),
    A('scorpion', 'animal', ['Scorpion', 'Scorpion', 'Escorpión', 'Skorpion', 'Escorpião', 'Scorpione'], { ec: 300 }),
    A('cobra', 'animal', ['Cobra', 'Cobra', 'Cobra', 'Kobra', 'Cobra', 'Cobra'], { pass: 's1', tier: 40, prem: true }),
    // battlefields (the game's own maps)
    A('port', 'paysage', ['Port du Couchant', 'Sunset Harbour', 'Puerto del Ocaso', 'Abendhafen', 'Porto do Poente', 'Porto del Tramonto']),
    A('col-blanc', 'paysage', ['Col Blanc', 'White Pass', 'Paso Blanco', 'Weißer Pass', 'Colo Branco', 'Colle Bianco']),
    A('depot', 'paysage', ['Dépôt 7', 'Depot 7', 'Depósito 7', 'Depot 7', 'Depósito 7', 'Deposito 7']),
    A('val-cendre', 'paysage', ['Val de Cendre', 'Ash Vale', 'Valle de Ceniza', 'Aschental', 'Vale de Cinza', 'Valle di Cenere']),
    A('noirval', 'paysage', ['Raffinerie Noirval', 'Noirval Refinery', 'Refinería Noirval', 'Raffinerie Noirval', 'Refinaria Noirval', 'Raffineria Noirval'], { pass: 's1', tier: 25 }),
    A('sept-vents', 'paysage', ['Piste Sept-Vents', 'Seven Winds Strip', 'Pista Siete Vientos', 'Piste Sieben Winde', 'Pista Sete Ventos', 'Pista Sette Venti'], { ec: 400 }),
    // exclusive rewards (never sold)
    A('laurier', 'exclusif', ['Laurier du front', 'Front laurel', 'Laurel del frente', 'Frontlorbeer', 'Louro da frente', 'Alloro del fronte'], { excl: 'front' }),
    A('pionnier', 'exclusif', ['Pionnier', 'Pioneer', 'Pionero', 'Pionier', 'Pioneiro', 'Pioniere'], { excl: 'pioneer' }),
  ]);
  const BY_ID = new Map(LIST.map(a => [a.id, a]));
  const IDS = Object.freeze(LIST.map(a => a.id));
  const isAvatar = id => typeof id === 'string' && BY_ID.has(id);
  const byId = id => BY_ID.get(id) || null;
  const nameOf = (id, lang) => { const a = BY_ID.get(id); if (!a) return String(id || ''); const i = LANGS.indexOf(lang); return a.n[i < 0 ? 1 : i] || a.n[0]; };
  const catName = (id, lang) => { const c = CATS.find(x => x.id === id); if (!c) return id; const i = LANGS.indexOf(lang); return c.n[i < 0 ? 1 : i] || c.n[0]; };
  /** Free for everyone (no lock), or free at a level the player has: needs no ownership entry. */
  const freeAt = (id, level) => { const a = BY_ID.get(id); return !!a && !a.hidden && (!a.lock || (Number.isInteger(a.lock.lv) && level >= a.lock.lv)); };
  /** Can this profile wear it? level: player level; owned: the profile's avOwned list. (Pass avatars are added to avOwned once reached.) */
  const usable = (id, level, owned) => freeAt(id, level) || (isAvatar(id) && Array.isArray(owned) && owned.includes(id));
  const levelOfXp = xp => Math.floor(Math.max(0, Number(xp) || 0) / 1000) + 1;

  const api = Object.freeze({ LANGS, DEFAULT, CATS, LIST, IDS, isAvatar, byId, nameOf, catName, freeAt, usable, levelOfXp });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZAvatarData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
