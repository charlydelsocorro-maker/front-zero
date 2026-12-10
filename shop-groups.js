// FRONT ZÉRO — models of the shop and the wardrobe: one entry per outfit model or finish model, its colourways behind it. Pure data: no DOM, no three.js.
// Group key (read from the catalogues, never a hard-coded list, so a new outfit or finish joins its model by itself):
//   outfits  : the set id of outfits.js (o.setId: ÉCLIPSE, BLIZZARD, the map outfits, the season-pass colourways registered on their set...); the six
//              camouflages of data.js (no set) form one model, 'base'.
//   finishes : the family when it names a series (f.family: 'eclipse' for ÉCLIPSE, 'map' for the map finishes, 'front' for the Front rewards), else the
//              pattern its generator draws (f.pattern: 'digital' = the Pixel camos, 'woodland', 'carbon'...). The season-pass finishes join their pattern.
//   melee    : [no-p2w] slot for the melee COSMETICS to come (knives, axes with the base knife's stats): m.model || m.family || m.id. Nothing uses it yet;
//              the shop shows a « Mêlée » tab once shop-ui.js gets a catalogue for it (ctx.melee() in shop-groups-ui.js, see the no-p2w notes).
// Used by shop-groups-ui.js (the shop) and wardrobe-ui.js (TENUES).
import { rarityOf, pickLang, LANG_ORDER } from './cosmetics.js?v=rc10.20';

/* strings of the models (fr, en, es, de, pt, it), kept here like wardrobe-ui.js keeps its own */
export const TX = {
  baseModel: ['Camouflages de base', 'Base camouflages', 'Camuflajes básicos', 'Basis-Tarnmuster', 'Camuflagens base', 'Mimetiche di base'],
  variants: ['{n} variantes', '{n} variants', '{n} variantes', '{n} Varianten', '{n} variantes', '{n} varianti'],
  variants1: ['1 variante', '1 variant', '1 variante', '1 Variante', '1 variante', '1 variante'],
  owned: ['{x}/{n} possédées', '{x}/{n} owned', '{x}/{n} en propiedad', '{x}/{n} im Besitz', '{x}/{n} possuídas', '{x}/{n} possedute'],
  ownedShort: ['{x}/{n}', '{x}/{n}', '{x}/{n}', '{x}/{n}', '{x}/{n}', '{x}/{n}'],
  allOwned: ['Toutes à toi', 'All yours', 'Todas tuyas', 'Alle deine', 'Todas tuas', 'Tutte tue'],
  from: ['dès {p}', 'from {p}', 'desde {p}', 'ab {p}', 'desde {p}', 'da {p}'],
  isNew: ['Nouveau', 'New', 'Nuevo', 'Neu', 'Novo', 'Nuovo'],
  inWeek: ['En vitrine', 'Featured', 'Destacado', 'Im Schaufenster', 'Em destaque', 'In vetrina'],
  models: ['{n} modèles', '{n} models', '{n} modelos', '{n} Modelle', '{n} modelos', '{n} modelli'],
  models1: ['1 modèle', '1 model', '1 modelo', '1 Modell', '1 modelo', '1 modello'],
  sortLabel: ['Trier', 'Sort', 'Ordenar', 'Sortieren', 'Ordenar', 'Ordina'],
  sortRarity: ['Rareté', 'Rarity', 'Rareza', 'Seltenheit', 'Raridade', 'Rarità'],
  sortPrice: ['Prix', 'Price', 'Precio', 'Preis', 'Preço', 'Prezzo'],
  sortName: ['Nom', 'Name', 'Nombre', 'Name', 'Nome', 'Nome'],
  sortNew: ['Nouveautés', 'Newest', 'Novedades', 'Neuheiten', 'Novidades', 'Novità'],
  search: ['Rechercher un modèle ou un coloris', 'Search a model or a colourway', 'Buscar un modelo o un color', 'Modell oder Farbe suchen', 'Procurar um modelo ou uma cor', 'Cerca un modello o un colore'],
  searchShort: ['Rechercher', 'Search', 'Buscar', 'Suchen', 'Procurar', 'Cerca'],
  clear: ['Effacer', 'Clear', 'Borrar', 'Löschen', 'Limpar', 'Cancella'],
  noMatch: ['Aucun modèle ne correspond à « {q} ».', 'No model matches “{q}”.', 'Ningún modelo coincide con «{q}».', 'Kein Modell passt zu „{q}“.', 'Nenhum modelo corresponde a «{q}».', 'Nessun modello corrisponde a «{q}».'],
  clearSearch: ['Effacer la recherche', 'Clear the search', 'Borrar la búsqueda', 'Suche löschen', 'Limpar a pesquisa', 'Cancella la ricerca'],
  back: ['Retour', 'Back', 'Volver', 'Zurück', 'Voltar', 'Indietro'],
  backAria: ['Retour aux modèles', 'Back to the models', 'Volver a los modelos', 'Zurück zu den Modellen', 'Voltar aos modelos', 'Torna ai modelli'],
  open: ['Voir les {n} variantes', 'See the {n} variants', 'Ver las {n} variantes', 'Die {n} Varianten ansehen', 'Ver as {n} variantes', 'Vedi le {n} varianti'],
  variantsHead: ['Variantes', 'Variants', 'Variantes', 'Varianten', 'Variantes', 'Varianti'],
  setsHead: ['Dans un ensemble', 'In a set', 'En un conjunto', 'In einem Set', 'Num conjunto', 'In un set'],
  seeSet: ['Voir l’ensemble', 'See the set', 'Ver el conjunto', 'Set ansehen', 'Ver o conjunto', 'Vedi il set'],
  onWeapon: ['Voir sur l’arme', 'See on the weapon', 'Ver en el arma', 'Auf der Waffe ansehen', 'Ver na arma', 'Vedi sull’arma'],
  wardrobe: ['Voir dans la garde-robe', 'See in the wardrobe', 'Ver en el vestuario', 'In der Garderobe ansehen', 'Ver no guarda-roupa', 'Vedi nel guardaroba'],
  passIn: ['dont {n} du passe', '{n} from the pass', '{n} del pase', 'davon {n} aus dem Pass', '{n} do passe', 'di cui {n} dal pass'],
  kindOutfit: ['Tenue', 'Outfit', 'Uniforme', 'Outfit', 'Uniforme', 'Divisa'],
  kindFinish: ['Revêtement', 'Finish', 'Acabado', 'Lackierung', 'Acabamento', 'Finitura'],
  mapOf: ['Carte : {m}', 'Map: {m}', 'Mapa: {m}', 'Karte: {m}', 'Mapa: {m}', 'Mappa: {m}'],
  fColl: ['Collections', 'Collections', 'Colecciones', 'Kollektionen', 'Coleções', 'Collezioni'],
  upTo: ['jusqu’à {r}', 'up to {r}', 'hasta {r}', 'bis {r}', 'até {r}', 'fino a {r}'],
};
const li = lang => Math.max(0, LANG_ORDER.indexOf(lang));
/** A string of TX in a language, {x} filled from p. */
export function tx(k, lang, p) { let s = (TX[k] && (TX[k][li(lang)] || TX[k][0])) || k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; }

/* names of the finish models whose variants do not share a first word (fr, en, es, de, pt, it); a model of one variant is named after it */
const FIN_MODELS = {
  eclipse: ['Éclipse', 'Eclipse', 'Eclipse', 'Eclipse', 'Eclipse', 'Eclipse'],
  map: ['Camos de carte', 'Map camos', 'Camuflajes de mapa', 'Karten-Tarnmuster', 'Camuflagens de mapa', 'Mimetiche delle mappe'],
  front: ['Front vivant', 'Living front', 'Frente vivo', 'Lebende Front', 'Frente viva', 'Fronte vivo'],
  digital: ['Pixel', 'Pixel', 'Píxel', 'Pixel', 'Pixel', 'Pixel'],
  woodland: ['Forestier', 'Woodland', 'Boscoso', 'Waldtarn', 'Florestal', 'Boschivo'],
  tiger: ['Tigré', 'Tiger stripe', 'Atigrado', 'Tigerstreifen', 'Tigrado', 'Tigrato'],
  splinter: ['Fragments', 'Splinter', 'Fragmentos', 'Splitter', 'Fragmentos', 'Frammenti'],
  carbon: ['Carbone', 'Carbon', 'Carbono', 'Karbon', 'Carbono', 'Carbonio'],
  brushed: ['Métal brossé', 'Brushed metal', 'Metal cepillado', 'Gebürstetes Metall', 'Metal escovado', 'Metallo spazzolato'],
  veined: ['Veiné', 'Veined', 'Veteado', 'Geädert', 'Raiado', 'Venato'],
  heat: ['Métal recuit', 'Heat-tinted metal', 'Metal templado', 'Angelassenes Metall', 'Metal temperado', 'Metallo rinvenuto'],
  gilded: ['Dorure', 'Gilded', 'Dorado', 'Vergoldet', 'Dourado', 'Doratura'],
};

/** Model key of an outfit (see the header). */
export const outfitKey = o => (!o ? 'base' : typeof o.setId === 'string' && o.setId ? o.setId : o.colorway ? 'set:' + String(o.name || o.id).toLowerCase() : 'base');
/** Model key of a finish (see the header). */
/** [no-p2w] Model key of a melee cosmetic (a skin of the base knife: same stats). */
export const meleeKey = m => (!m ? '?' : m.model || m.family || m.id);
export const finishKey = f => (!f ? '?' : f.family === 'eclipse' || f.family === 'map' || f.family === 'front' ? f.family : f.pattern || f.family || f.id);

/** Groups a catalogue: [{ kind, key, items }] in the order the keys first appear, the items in catalogue order. Every item is in exactly one group. */
export function groupBy(list, kind) {
  const keyOf = kind === 'finish' ? finishKey : kind === 'melee' ? meleeKey : outfitKey, map = new Map();
  for (const x of list || []) { if (!x || !x.id) continue; const k = keyOf(x); if (!map.has(k)) map.set(k, { kind, key: k, items: [] }); map.get(k).items.push(x); }
  let i = 0; for (const g of map.values()) g.order = i++;
  return [...map.values()];
}
export const groupOutfits = list => groupBy(list, 'outfit');
export const groupFinishes = list => groupBy(list, 'finish');
export const groupMelee = list => groupBy(list, 'melee');       // [no-p2w] the « Mêlée » cosmetics slot

/** The group holding an id, or null. */
export const groupOf = (groups, id) => groups.find(g => g.items.some(x => x.id === id)) || null;

const textOf = (v, lang) => (Array.isArray(v) ? pickLang(v, lang) : v === undefined || v === null ? '' : String(v));
const words = s => String(s || '').split(/\s+/).filter(Boolean);
/** The first words every name shares ('Pixel Sous-bois', 'Pixel Dune' -> 'Pixel'), or ''. */
function sharedHead(names) {
  if (names.length < 2) return '';
  const w0 = words(names[0]); let n = w0.length;
  for (const s of names.slice(1)) { const w = words(s); let k = 0; while (k < n && k < w.length - 1 && w[k].toLowerCase() === w0[k].toLowerCase()) k++; n = k; }
  return w0.slice(0, n).join(' ').replace(/[\s·:,–-]+$/, '');       // 'Phare de la Vigie · S1', '… · S2' -> 'Phare de la Vigie'
}

/** Rarity of a variant (id), through the caller's function (outfitRarity for outfits, f.rarity for finishes). */
const rarOf = (g, x, rarity) => (g.kind === 'finish' ? x.rarity : rarity ? rarity(x) : x.rarity) || 'common';
/** The highest rarity of a model (its id). */
export function topRarity(g, rarity) { let best = null; for (const x of g.items) { const r = rarityOf(rarOf(g, x, rarity)); if (!best || r.rank > best.rank) best = r; } return best ? best.id : 'common'; }

/** The model's name in a language. names: { outfit(o) -> the outfit's own name (data.js), finish(f) -> its name }. */
export function modelName(g, lang, names = {}) {
  const one = g.items.length === 1 ? g.items[0] : null;
  if (g.kind === 'melee') return one ? (names.melee ? names.melee(one) : textOf(one.name || one.n, lang)) : textOf(g.items[0].modelName || g.items[0].name || g.items[0].n, lang);
  if (g.kind === 'outfit') {
    if (g.key === 'base') return tx('baseModel', lang);
    const o = g.items[0]; return textOf(o.name, lang) || (names.outfit ? names.outfit(o) : o.id);
  }
  if (one) return names.finish ? names.finish(one) : pickLang(one.n, lang);
  if (FIN_MODELS[g.key]) return pickLang(FIN_MODELS[g.key], lang);
  const all = g.items.map(f => (names.finish ? names.finish(f) : pickLang(f.n, lang)));
  return sharedHead(all) || all[0];
}

/** A variant's own name inside its model: the colourway of an outfit, a finish's name less the words the model's name already says. */
export function variantName(g, x, lang, names = {}) {
  if (g.kind === 'outfit') {
    if (g.key === 'base' || !x.colorway) return names.outfit ? names.outfit(x) : textOf(x.name, lang);
    return textOf(x.colorway, lang) || x.id;
  }
  const full = names.finish ? names.finish(x) : pickLang(x.n, lang);
  if (g.items.length < 2 || g.key === 'map') return full;
  const head = sharedHead(g.items.map(f => (names.finish ? names.finish(f) : pickLang(f.n, lang))));
  return head && full.length > head.length + 1 ? full.slice(head.length).replace(/^[\s·:,–-]+/, '').trim() || full : full;
}

/** Colours of a variant for its swatch dot, darkest first: [main, second, accent]. */
export function swatchOf(x) {
  if (Array.isArray(x.c) && x.c.length) { const c = x.c; return [c[1] ?? c[0], c[Math.min(2, c.length - 1)], x.accent ?? c[c.length - 1]]; }
  const p = x.palette || {}; return [p.cloth ?? 0x4c5238, p.plate ?? p.cloth2 ?? 0x2a2e22, p.accent ?? p.plate2 ?? p.plate ?? 0x7c7a5c];
}

/** Text a search looks into: the model's name, each variant's name and full label, its map. labels: (x) -> the variant's full label. */
export function searchText(g, lang, names = {}, label) {
  const parts = [modelName(g, lang, names)];
  for (const x of g.items) parts.push(variantName(g, x, lang, names), label ? label(x) : '', textOf(x.mapName, lang));
  return norm(parts.join(' | '));
}
/** Lower case, no accents, single spaces. */
export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
/** True when every word of the query is in the text (already normalised). */
export function matches(text, query) { const q = norm(query); if (!q) return true; return q.split(' ').every(w => text.includes(w)); }

/** Sort orders: 'rarity' (the default: this week's new or featured models first, then the highest rarity, then the name), 'price' (cheapest first,
    credits before Éclats, not sold last), 'name', 'new' (new this week, then in this week's selection, then the latest added to the catalogue).
    info(g) -> { name, rank, tag: 'featured' | 'new' | 'week' | null, price: { cur, amount } | null } */
export const SORTS = ['rarity', 'price', 'name', 'new'];
export function sortGroups(groups, mode, lang, info) {
  const I = new Map(groups.map(g => [g, info(g)])), coll = (() => { try { return new Intl.Collator(lang, { sensitivity: 'base', numeric: true }); } catch { return null; } })();
  const byName = (a, b) => (coll ? coll.compare(I.get(a).name, I.get(b).name) : I.get(a).name < I.get(b).name ? -1 : 1);
  const tagRank = g => ({ featured: 3, new: 2, week: 1 })[I.get(g).tag] || 0;
  const priceKey = g => { const p = I.get(g).price; return !p ? [2, 0] : [p.cur === 'eclats' ? 1 : 0, p.amount]; };
  const cmp = {
    rarity: (a, b) => tagRank(b) - tagRank(a) || I.get(b).rank - I.get(a).rank || byName(a, b),
    price: (a, b) => { const x = priceKey(a), y = priceKey(b); return x[0] - y[0] || x[1] - y[1] || byName(a, b); },
    name: byName,
    new: (a, b) => tagRank(b) - tagRank(a) || (b.order ?? 0) - (a.order ?? 0) || byName(a, b),
  }[SORTS.includes(mode) ? mode : 'rarity'];
  return groups.slice().sort(cmp);
}

/** The picture a model shows: the variant in this week's front slot, else one in this week's selection, else the highest rarity among those with a
    picture and on sale, in catalogue order. o: { featured: id | null, week: Set of ids, picture(x) -> bool, sold(x) -> bool, rarity(x) } */
export function coverOf(g, o = {}) {
  let best = null, bs = -1;
  for (const x of g.items) {
    const s = (o.featured === x.id ? 4000 : 0) + (o.week && o.week.has(x.id) ? 2000 : 0) + (o.picture && o.picture(x) ? 1000 : 0) + (o.sold && o.sold(x) ? 500 : 0) + rarityOf(rarOf(g, x, o.rarity)).rank * 10;
    if (s > bs) { bs = s; best = x; }
  }
  return best;
}
