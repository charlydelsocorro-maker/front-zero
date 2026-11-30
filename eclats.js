// FRONT ZÉRO — Éclats: the premium currency. Constants, the packs, the icon, the texts (6 languages) and small helpers. Pure data plus two DOM helpers; no payment code.
// STEP 1 (this file): the currency exists inside the game and can be spent. REAL PAYMENT IS NOT CONNECTED: the packs are shown, the buy button is disabled
// ("Bientôt disponible"), there is no payment SDK, no external call, no checkout. The balance is a LOCAL number (profile.data.ec) kept next to the credits,
// NOT part of the account sync (account-sync.js pick() ignores it) and NOT to be trusted: the real wallet will be server-authoritative (see the ECLATS notes).
// Rules agreed with the owner: Éclats buy cosmetics only (epic and legendary finishes, outfits, sets, the season pass commission); weapons, attachments and
// combat gear stay earnable with credits; no random boxes, direct purchase only, prices always shown. Name, icon and prices are original to FRONT ZÉRO.

export const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const ix = lang => { const i = LANGS.indexOf(lang); return i < 0 ? 1 : i; };       // unknown language: English (like the rest of the game)
export const AMBER = '#f0ae2e';

/** Packs shown on the « Obtenir des Éclats » screen. cents = price in euro cents, TTC (tax included). bonus = % more than the base rate (100 É per euro). */
export const PACKS = Object.freeze([
  Object.freeze({ id: 'p500', eclats: 500, cents: 499, bonus: 0, tag: null }),
  Object.freeze({ id: 'p1100', eclats: 1100, cents: 999, bonus: 10, tag: null }),
  Object.freeze({ id: 'p2800', eclats: 2800, cents: 2499, bonus: 12, tag: 'popular' }),
  Object.freeze({ id: 'p6000', eclats: 6000, cents: 4999, bonus: 20, tag: 'best' }),
]);
/** Éclats given by the game itself, at low amounts (the rest of the pass rewards is in pass-season.js). */
export const GIFT = Object.freeze({ STREAK_DAY7: 50 });

/* ---------- texts ---------- */
const TX = {
  name: ['Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats'],
  get: ['Obtenir des Éclats', 'Get Éclats', 'Conseguir Éclats', 'Éclats erhalten', 'Obter Éclats', 'Ottieni Éclats'],
  title: ['Obtenir des Éclats', 'Get Éclats', 'Conseguir Éclats', 'Éclats erhalten', 'Obter Éclats', 'Ottieni Éclats'],
  lead: ['Les Éclats débloquent les tenues et finitions épiques et légendaires. Pas de boîte au hasard : tu vois le prix, tu achètes.', 'Éclats unlock epic and legendary outfits and finishes. No random boxes: you see the price, you buy.', 'Los Éclats desbloquean tenidas y acabados épicos y legendarios. Sin cajas al azar: ves el precio y compras.', 'Mit Éclats schaltest Du epische und legendäre Outfits und Oberflächen frei. Keine Zufallskisten: Du siehst den Preis und kaufst.', 'Os Éclats desbloqueiam fatos e acabamentos épicos e lendários. Sem caixas ao acaso: vês o preço e compras.', 'Gli Éclats sbloccano tenute e finiture epiche e leggendarie. Niente scatole a sorte: vedi il prezzo e acquisti.'],
  balance: ['Ton solde', 'Your balance', 'Tu saldo', 'Dein Guthaben', 'O teu saldo', 'Il tuo saldo'],
  back: ['Retour', 'Back', 'Volver', 'Zurück', 'Voltar', 'Indietro'],
  soon: ['Bientôt disponible', 'Coming soon', 'Próximamente', 'Bald verfügbar', 'Brevemente', 'Presto disponibile'],
  note: ['Paiement sécurisé bientôt disponible. Les Éclats sont liés à ton compte.', 'Secure payment coming soon. Éclats are tied to your account.', 'Pago seguro próximamente. Los Éclats están vinculados a tu cuenta.', 'Sichere Zahlung bald verfügbar. Éclats sind an Dein Konto gebunden.', 'Pagamento seguro brevemente. Os Éclats ficam ligados à tua conta.', 'Pagamento sicuro presto disponibile. Gli Éclats sono legati al tuo account.'],
  vat: ['Prix TTC', 'Prices include tax', 'Precios con impuestos', 'Preise inkl. MwSt.', 'Preços com impostos', 'Prezzi IVA inclusa'],
  popular: ['Le plus populaire', 'Most popular', 'El más popular', 'Am beliebtesten', 'O mais popular', 'Il più popolare'],
  best: ['Meilleure offre', 'Best value', 'Mejor oferta', 'Bestes Angebot', 'Melhor oferta', 'Offerta migliore'],
  bonus: ['+{n} %', '+{n} %', '+{n} %', '+{n} %', '+{n} %', '+{n} %'],
  packLabel: ['{n} Éclats pour {price}', '{n} Éclats for {price}', '{n} Éclats por {price}', '{n} Éclats für {price}', '{n} Éclats por {price}', '{n} Éclats per {price}'],
  missing: ['Pas assez d’Éclats : il en manque {n}.', 'Not enough Éclats: you need {n} more.', 'No tienes suficientes Éclats: faltan {n}.', 'Nicht genug Éclats: Dir fehlen {n}.', 'Éclats insuficientes: faltam {n}.', 'Éclats insufficienti: ne mancano {n}.'],
  missingShort: ['Il manque {n} É', '{n} É short', 'Faltan {n} É', 'Es fehlen {n} É', 'Faltam {n} É', 'Mancano {n} É'],
  plusAria: ['Obtenir des Éclats (solde : {n})', 'Get Éclats (balance: {n})', 'Conseguir Éclats (saldo: {n})', 'Éclats erhalten (Guthaben: {n})', 'Obter Éclats (saldo: {n})', 'Ottieni Éclats (saldo: {n})'],
  balAria: ['Éclats : {n}', 'Éclats: {n}', 'Éclats: {n}', 'Éclats: {n}', 'Éclats: {n}', 'Éclats: {n}'],
  limited: ['Part dans {d} j', 'Leaves in {d} d', 'Sale en {d} d', 'Weg in {d} T', 'Sai em {d} d', 'Va via tra {d} g'],
  limitedH: ['Part dans {h} h', 'Leaves in {h} h', 'Sale en {h} h', 'Weg in {h} Std.', 'Sai em {h} h', 'Va via tra {h} h'],
  streak7: ['Le jour 7 offre aussi {n} Éclats.', 'Day 7 also gives {n} Éclats.', 'El día 7 también da {n} Éclats.', 'Tag 7 gibt zusätzlich {n} Éclats.', 'O dia 7 também dá {n} Éclats.', 'Il giorno 7 regala anche {n} Éclats.'],
  included: ['Inclus', 'Included', 'Incluido', 'Inklusive', 'Incluído', 'Incluso'],
  premium: ['Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats'],
  gift: ['+{n} Éclats', '+{n} Éclats', '+{n} Éclats', '+{n} Éclats', '+{n} Éclats', '+{n} Éclats'],
  devNote: ['Solde de test (?dev=1)', 'Test balance (?dev=1)', 'Saldo de prueba (?dev=1)', 'Testguthaben (?dev=1)', 'Saldo de teste (?dev=1)', 'Saldo di prova (?dev=1)'],
};
const fill = (s, p) => (p ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : String(s));
/** Text of a key in a language, {n}-style parameters filled. */
export const tx = (key, lang, p) => fill((TX[key] || [key])[ix(lang)] ?? (TX[key] || [key])[0], p);
/** 1 100 (a plain space, whatever the language: the nbsp of toLocaleString never breaks a layout). */
export const fmtNum = (n, lang) => { try { return Number(n).toLocaleString(lang || 'fr').replace(/[  ]/g, ' '); } catch { return String(n); } };
/** 4,99 € / €4.99: always euros, TTC. */
export function fmtEuro(cents, lang) {
  try { return new Intl.NumberFormat(lang || 'fr', { style: 'currency', currency: 'EUR' }).format(cents / 100).replace(/[  ]/g, ' '); } catch { return (cents / 100).toFixed(2).replace('.', ',') + ' €'; }
}

/* ---------- icon: a small amber faceted shard, drawn from five flat facets (original shape, no gradient, no id) ---------- */
export const ICON_SVG = `<svg class="fz-ec" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><path d="M13.2 1.2 20.4 9.6 16.6 22.8 8.1 19.2 3.6 10.2z" fill="${AMBER}"/><path d="M13.2 1.2 11 12.4 3.6 10.2z" fill="#ffd77f"/><path d="M13.2 1.2 20.4 9.6 11 12.4z" fill="#ffc04a"/><path d="M11 12.4 16.6 22.8 8.1 19.2z" fill="#b8730e"/><path d="M11 12.4 20.4 9.6 16.6 22.8z" fill="#d68c17"/></svg>`;
const CSS = '.fz-ec{display:inline-block;width:1em;height:1em;vertical-align:-.16em;flex:none}.fz-ecp{display:inline-flex;align-items:center;gap:.28em;white-space:nowrap}.fz-ecp .fz-ec{font-size:.95em}';
let cssDone = false;
function injectCss() { if (cssDone || typeof document === 'undefined') return; cssDone = true; const s = document.createElement('style'); s.id = 'fz-ec-css'; s.textContent = CSS; document.head.append(s); }
/** A DOM node: the shard icon alone. */
export function iconEl(size) {
  injectCss(); const t = document.createElement('template'); t.innerHTML = ICON_SVG; const n = t.content.firstElementChild; if (size) { n.setAttribute('width', size); n.setAttribute('height', size); } return n;
}
/** An amount with its currency: « 1 200 » + shard for Éclats, « 12 000 ₡ » for credits. Returns a span (the number is its text, the icon is hidden from screen readers). */
export function amountEl(cur, n, lang) {
  injectCss(); const s = document.createElement('span');
  if (cur === 'eclats') { s.className = 'fz-ecp'; s.dataset.cur = 'eclats'; s.append(document.createTextNode(fmtNum(n, lang)), iconEl()); s.setAttribute('aria-label', `${fmtNum(n, lang)} Éclats`); }
  else { s.dataset.cur = 'credits'; s.textContent = `${fmtNum(n, lang)} ₡`; }
  return s;
}
/** Plain text of an amount (aria labels, toasts): « 1 200 É », « 12 000 ₡ ». */
export const amountText = (cur, n, lang) => `${fmtNum(n, lang)} ${cur === 'eclats' ? 'É' : '₡'}`;

/* ---------- balance (local, see the header) ---------- */
export const balanceOf = profile => Math.max(0, Math.floor(+(profile && profile.data && profile.data.ec) || 0));
/** Opens the « Obtenir des Éclats » screen (eclats-ui.js, loaded on demand). deps: { profile, i18n, engine?, sfx?, onClose? }. Resolves the screen or null. */
export async function openPacks(deps) {
  try { const m = await import('./eclats-ui.js'); return await m.openPacks(deps); } catch (e) { console.warn('[eclats] packs screen', e); return null; }
}
