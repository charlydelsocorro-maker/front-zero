// FRONT ZÉRO — melee cosmetics: knives, axes and blades that only change the LOOK of the base knife (Lame K-1).
// Pure data, no three.js, no DOM. Damage, speed, reach and hit timing stay the base knife's, on the client (the weapon is still 'knife')
// and on the server (it only ever sees 'knife'). Owner, 1/12/2026: « on fait payer aussi les couteaux, aussi tu peux en faire d'autres :
// hache, couteaux stylés etc. ». Every model and name is an original design (no game, brand or real knife name).
// Ownership: the ids ride in the save's cos.fin (synced to the account like the finishes), the worn one in cos.w.mel (shop-ledger.js).
import { MELEE_PRICE, MELEE_ID, rarityOf, cleanPrice } from './cosmetics.js?v=rc10.13';

export const MELEE_BASE = 'knife';
/** The models (the shop groups their variants under one card). n: fr en es de pt it. tag: what it is. */
export const MELEE_MODELS = [
  { id: 'vigie', n: ['Vigie', 'Vigie', 'Vigie', 'Vigie', 'Vigie', 'Vigie'], tag: ['Dague à garde', 'Guarded dagger', 'Daga con guarda', 'Parierdolch', 'Adaga com guarda', 'Pugnale con guardia'] },
  { id: 'croc', n: ['Croc', 'Croc', 'Croc', 'Croc', 'Croc', 'Croc'], tag: ['Lame courbe lestée', 'Weighted curved blade', 'Hoja curva lastrada', 'Kopflastige Krummklinge', 'Lâmina curva pesada', 'Lama curva zavorrata'] },
  { id: 'taillis', n: ['Taillis', 'Taillis', 'Taillis', 'Taillis', 'Taillis', 'Taillis'], tag: ['Hachette', 'Hatchet', 'Hachuela', 'Beil', 'Machadinha', 'Accetta'] },
  { id: 'corbeau', n: ['Corbeau', 'Corbeau', 'Corbeau', 'Corbeau', 'Corbeau', 'Corbeau'], tag: ['Hache de lancer', 'Throwing axe', 'Hacha arrojadiza', 'Wurfaxt', 'Machado de arremesso', 'Ascia da lancio'] },
  { id: 'liane', n: ['Liane', 'Liane', 'Liane', 'Liane', 'Liane', 'Liane'], tag: ['Machette', 'Machete', 'Machete', 'Machete', 'Facão', 'Machete'] },
  { id: 'billot', n: ['Billot', 'Billot', 'Billot', 'Billot', 'Billot', 'Billot'], tag: ['Couperet', 'Cleaver', 'Cuchilla', 'Hackbeil', 'Cutelo', 'Mannaia'] },
  { id: 'aurore', n: ['Aurore', 'Aurore', 'Aurore', 'Aurore', 'Aurore', 'Aurore'], tag: ['Lame d’apparat', 'Showpiece blade', 'Hoja de gala', 'Prunkklinge', 'Lâmina de gala', 'Lama da parata'] },
];
/* Colourways. pal: blade, edge (the honed bevel), handle, guard (fittings), accent; pat: a pattern on the blade ('damas' folded steel,
   'carbone' weave, 'rouille' patina) or null; glow: the Prestige channel's colour (a slow pulse in first person). */
const V = (id, model, rarity, n, pal) => ({ id: 'mel_' + model + '_' + id, model, rarity, n, pal, price: cleanPrice(MELEE_PRICE[rarity] || MELEE_PRICE.common, 'melee') });
export const MELEE_SKINS = [
  V('acier', 'vigie', 'common', ['Acier', 'Steel', 'Acero', 'Stahl', 'Aço', 'Acciaio'], { blade: 0xbfc4c8, edge: 0xe8ecee, handle: 0x1e1f21, guard: 0x8c9196, accent: 0x5a5e62 }),
  V('brunie', 'vigie', 'epic', ['Brunie', 'Blued', 'Pavonada', 'Brüniert', 'Oxidada', 'Brunita'], { blade: 0x23293a, edge: 0xb8c4d8, handle: 0x15161a, guard: 0xa8773a, accent: 0xc9934a }),
  V('damas', 'vigie', 'legendary', ['Damas', 'Damask', 'Damasco', 'Damast', 'Damasco', 'Damasco'], { blade: 0x9ea4aa, edge: 0xf0f2f4, handle: 0x2a1a12, guard: 0xc8a050, accent: 0xe0b860, pat: 'damas' }),
  V('sable', 'croc', 'common', ['Sable', 'Sand', 'Arena', 'Sand', 'Areia', 'Sabbia'], { blade: 0xaeb3b6, edge: 0xe4e8ea, handle: 0x8a7a58, guard: 0x55595c, accent: 0x6b5c40 }),
  V('nuit', 'croc', 'epic', ['Nuit', 'Night', 'Noche', 'Nacht', 'Noite', 'Notte'], { blade: 0x1b1c1f, edge: 0xd6dade, handle: 0x101113, guard: 0x2c2e33, accent: 0x5c86c8 }),
  V('corail', 'croc', 'legendary', ['Corail', 'Coral', 'Coral', 'Koralle', 'Coral', 'Corallo'], { blade: 0x8f9499, edge: 0xf2f4f5, handle: 0xc0563e, guard: 0xd8d2c8, accent: 0xe07a5a, pat: 'damas' }),
  V('chantier', 'taillis', 'common', ['Chantier', 'Worksite', 'Obra', 'Baustelle', 'Obra', 'Cantiere'], { blade: 0x63686c, edge: 0xd8dcdf, handle: 0x9a6a3c, guard: 0x3a3d40, accent: 0xc99a3a }),
  V('braise', 'taillis', 'epic', ['Braise', 'Ember', 'Brasa', 'Glut', 'Brasa', 'Brace'], { blade: 0x1a1a1c, edge: 0xd8a070, handle: 0x5a1c14, guard: 0x26272a, accent: 0xd0502a }),
  V('givre', 'taillis', 'legendary', ['Givre', 'Frost', 'Escarcha', 'Raureif', 'Geada', 'Brina'], { blade: 0xc8d6e0, edge: 0xffffff, handle: 0x2e3e4c, guard: 0x9fb4c4, accent: 0x7fc8e8, pat: 'damas' }),
  V('fer', 'corbeau', 'common', ['Fer', 'Iron', 'Hierro', 'Eisen', 'Ferro', 'Ferro'], { blade: 0x4a4e52, edge: 0xc8ccd0, handle: 0x6e4a2c, guard: 0x2c2e30, accent: 0x3e5a3a }),
  V('cendre', 'corbeau', 'epic', ['Cendre', 'Ash', 'Ceniza', 'Asche', 'Cinza', 'Cenere'], { blade: 0x8a8e92, edge: 0xe6e9eb, handle: 0x2b2b2d, guard: 0x5e6266, accent: 0xb0b4b8, pat: 'carbone' }),
  V('aube', 'corbeau', 'legendary', ['Aube', 'Dawn', 'Alba', 'Morgen', 'Aurora', 'Alba'], { blade: 0x2a2d33, edge: 0xf0c890, handle: 0xd8c8a8, guard: 0xc8963c, accent: 0xe8b060 }),
  V('jungle', 'liane', 'common', ['Jungle', 'Jungle', 'Selva', 'Dschungel', 'Selva', 'Giungla'], { blade: 0x9ea2a4, edge: 0xdfe3e5, handle: 0x3e4a2c, guard: 0x2a2c2e, accent: 0x6e7a4a }),
  V('rouille', 'liane', 'epic', ['Rouille', 'Rust', 'Óxido', 'Rost', 'Ferrugem', 'Ruggine'], { blade: 0x7a4a2c, edge: 0xd4c8bc, handle: 0x2a2018, guard: 0x4a3426, accent: 0xa86438, pat: 'rouille' }),
  V('laque', 'liane', 'legendary', ['Laque', 'Lacquer', 'Laca', 'Lack', 'Laca', 'Lacca'], { blade: 0x141416, edge: 0xe8c068, handle: 0x9a1a1a, guard: 0xc8a04a, accent: 0xe8c068 }),
  V('acier', 'billot', 'common', ['Acier', 'Steel', 'Acero', 'Stahl', 'Aço', 'Acciaio'], { blade: 0xb4b8bc, edge: 0xe8ebed, handle: 0x232425, guard: 0x8a8e92, accent: 0xc0c4c8 }),
  V('carbone', 'billot', 'epic', ['Carbone', 'Carbon', 'Carbono', 'Karbon', 'Carbono', 'Carbonio'], { blade: 0x4a4e55, edge: 0xc8ccd0, handle: 0x111214, guard: 0x3a3d42, accent: 0x9aa0a8, pat: 'carbone' }),
  V('ornoir', 'billot', 'legendary', ['Or noir', 'Black Gold', 'Oro negro', 'Schwarzgold', 'Ouro negro', 'Oro nero'], { blade: 0x18181a, edge: 0xe0b450, handle: 0x7a5a22, guard: 0xd0a040, accent: 0xe0b450 }),
  V('aurore', 'aurore', 'prestige', ['Aurore', 'Aurora', 'Aurora', 'Polarlicht', 'Aurora', 'Aurora'], { blade: 0xd8dee4, edge: 0xffffff, handle: 0x1a1d24, guard: 0xb8c0c8, accent: 0x6ae8e0, glow: 0x3ff0e0 }),
  V('braise', 'aurore', 'prestige', ['Braise', 'Ember', 'Brasa', 'Glut', 'Brasa', 'Brace'], { blade: 0x2a2224, edge: 0xffd0a0, handle: 0x16100e, guard: 0xc89050, accent: 0xff7a30, glow: 0xff6a20 }),
  V('spectre', 'aurore', 'prestige', ['Spectre', 'Spectre', 'Espectro', 'Spektrum', 'Espectro', 'Spettro'], { blade: 0x2c2840, edge: 0xe8dcff, handle: 0x14121c, guard: 0x8a80b0, accent: 0xb48cff, glow: 0xa070ff }),
];
const MAP = new Map(MELEE_SKINS.map(s => [s.id, s]));
export const MELEE_IDS = Object.freeze(MELEE_SKINS.map(s => s.id));
export const meleeById = id => MAP.get(id) || null;
export const isMelee = id => typeof id === 'string' && MELEE_ID.test(id) && MAP.has(id);
export const meleeModel = id => MELEE_MODELS.find(m => m.id === id) || null;
/** The first-person / third-person builder id of a cosmetic (one per model; the colourway is a set of materials). */
export const meleeBuilder = id => { const s = meleeById(id); return s ? 'mel:' + s.model : null; };
export const meleeRarity = id => rarityOf((meleeById(id) || {}).rarity || 'common');
const L6 = ['fr', 'en', 'es', 'de', 'pt', 'it'], pick = (a, lang) => (Array.isArray(a) ? a[Math.max(0, L6.indexOf(lang))] || a[0] : String(a || ''));
/** « Croc · Nuit » */
export function meleeName(id, lang = 'fr') { const s = meleeById(id); if (!s) return ''; const m = meleeModel(s.model); return `${pick(m.n, lang)} · ${pick(s.n, lang)}`; }
/** The catalogue as the shop groups it (shop-groups.js meleeKey: model). */
export function meleeCatalogue(lang = 'fr') {
  return MELEE_SKINS.map(s => { const m = meleeModel(s.model); return { id: s.id, kind: 'melee', model: s.model, family: s.model, rarity: s.rarity, price: s.price, n: s.n, name: pick(s.n, lang), modelName: pick(m.n, lang), modelTag: pick(m.tag, lang), swatch: s.pal.accent, pal: s.pal, picture: true }; });
}
