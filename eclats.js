// FRONT ZÉRO — Éclats: the premium currency. Constants, the packs, the icon, the texts (6 languages) and small helpers. Pure data plus two DOM helpers; no payment code.
// STEP 1 (this file): the currency exists inside the game and can be spent. REAL PAYMENT IS NOT CONNECTED: the packs are shown, the buy button is disabled
// ("Bientôt disponible"), there is no payment SDK, no external call, no checkout. The balance is a LOCAL number (profile.data.ec) kept next to the credits,
// NOT part of the account sync (account-sync.js pick() ignores it) and NOT to be trusted: the real wallet will be server-authoritative (see the ECLATS notes).
// [paiement-reel] Since then: real payment (eclats-pay.js, pay-server.js) and, for a signed-in account, a SERVER wallet (wallet-server.js): profile.data.ec
// is then only a mirror of the server's balance (eclats-wallet.js), every Éclats purchase and reward goes through the server. Guests keep the local number.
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
  Object.freeze({ id: 'p6000', eclats: 6000, cents: 4999, bonus: 20, tag: null }),       // « Meilleure offre » is computed (eclats-offers.js bestId), not typed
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
  // [boutique-raison] the real reason on a closed buy button
  soonGuest: ['Connecte-toi pour acheter', 'Sign in to buy', 'Inicia sesión para comprar', 'Melde dich an, um zu kaufen', 'Entra para comprar', 'Accedi per acquistare'],
  soonAuth: ['Reconnecte-toi pour acheter', 'Sign in again to buy', 'Vuelve a iniciar sesión para comprar', 'Melde dich erneut an, um zu kaufen', 'Entra de novo para comprar', 'Accedi di nuovo per acquistare'],
  soonWait: ['Vérification…', 'Checking…', 'Comprobando…', 'Wird geprüft…', 'A verificar…', 'Verifica in corso…'],
  soonNet: ['Serveur injoignable, réessaie', 'Server unreachable, try again', 'Servidor inaccesible, reinténtalo', 'Server nicht erreichbar, versuch es erneut', 'Servidor inacessível, tenta de novo', 'Server non raggiungibile, riprova'],
  note: ['Paiement sécurisé par Stripe. Les Éclats sont liés à ton compte.', 'Secure payment by Stripe. Éclats are tied to your account.', 'Pago seguro con Stripe. Los Éclats están vinculados a tu cuenta.', 'Sichere Zahlung über Stripe. Éclats sind an Dein Konto gebunden.', 'Pagamento seguro com Stripe. Os Éclats ficam ligados à tua conta.', 'Pagamento sicuro con Stripe. Gli Éclats sono legati al tuo account.'],   // [paiement-ouvert] payments are live since 3/12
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
  /* ---- offers: eclats-offers.js computes every number, these are only the words ---- */
  ribbon: ['+{n} % offerts', '+{n} % free', '+{n} % gratis', '+{n} % geschenkt', '+{n} % grátis', '+{n} % in regalo'],
  split: ['{base} achetés + {gift} offerts', '{base} bought + {gift} free', '{base} comprados + {gift} gratis', '{base} gekauft + {gift} geschenkt', '{base} comprados + {gift} grátis', '{base} acquistati + {gift} in regalo'],
  splitNone: ['{base} achetés, sans bonus', '{base} bought, no bonus', '{base} comprados, sin bonus', '{base} gekauft, ohne Bonus', '{base} comprados, sem bónus', '{base} acquistati, nessun bonus'],
  was: ['au lieu de {n}', 'instead of {n}', 'en vez de {n}', 'statt {n}', 'em vez de {n}', 'invece di {n}'],
  perEuro: ['{n} É par €', '{n} É per €', '{n} É por €', '{n} É pro €', '{n} É por €', '{n} É per €'],
  rate: ['Base : 100 É par euro. Le reste est offert.', 'Base: 100 É per euro. The rest is free.', 'Base: 100 É por euro. El resto es gratis.', 'Basis: 100 É pro Euro. Der Rest ist geschenkt.', 'Base: 100 É por euro. O resto é grátis.', 'Base: 100 É per euro. Il resto è in regalo.'],
  firstTitle: ['Première recharge : Éclats offerts doublés', 'First top-up: free Éclats doubled', 'Primera recarga: Éclats gratis duplicados', 'Erste Aufladung: Geschenk-Éclats verdoppelt', 'Primeiro carregamento: Éclats grátis a dobrar', 'Prima ricarica: Éclats in regalo raddoppiati'],
  firstSub: ['Sur ton premier achat, la part offerte compte double. Une seule fois.', 'On your first purchase, the free part counts double. Once only.', 'En tu primera compra, la parte gratis cuenta doble. Solo una vez.', 'Beim ersten Kauf zählt der Geschenkanteil doppelt. Nur einmal.', 'Na tua primeira compra, a parte grátis conta a dobrar. Só uma vez.', 'Al primo acquisto la parte in regalo vale doppio. Una volta sola.'],
  firstTag: ['Offerts ×2', 'Free ×2', 'Gratis ×2', 'Geschenk ×2', 'Grátis ×2', 'Regalo ×2'],
  wkTitle: ['Bonus du week-end', 'Weekend bonus', 'Bonus de fin de semana', 'Wochenend-Bonus', 'Bónus de fim de semana', 'Bonus del weekend'],
  wkOn: ['+{n} points offerts sur chaque pack', '+{n} free points on every pack', '+{n} puntos gratis en cada pack', '+{n} Bonuspunkte auf jedes Paket', '+{n} pontos grátis em cada pack', '+{n} punti in regalo su ogni pack'],
  wkEnds: ['Fin dans {t}', 'Ends in {t}', 'Termina en {t}', 'Endet in {t}', 'Termina em {t}', 'Finisce tra {t}'],
  wkRule: ['Du vendredi 18 h au dimanche 23 h 59, heure locale.', 'Friday 6 pm to Sunday 11:59 pm, local time.', 'Del viernes 18 h al domingo 23:59, hora local.', 'Freitag 18 Uhr bis Sonntag 23:59 Uhr, Ortszeit.', 'De sexta 18 h a domingo 23:59, hora local.', 'Da venerdì alle 18 a domenica alle 23:59, ora locale.'],
  wkNext: ['Prochain bonus : vendredi 18 h', 'Next bonus: Friday 6 pm', 'Próximo bonus: viernes 18 h', 'Nächster Bonus: Freitag 18 Uhr', 'Próximo bónus: sexta-feira 18 h', 'Prossimo bonus: venerdì ore 18'],
  wkIn: ['dans {t}', 'in {t}', 'en {t}', 'in {t}', 'em {t}', 'tra {t}'],
  wkTag: ['Week-end +{n}', 'Weekend +{n}', 'Finde +{n}', 'Wochenende +{n}', 'Fim de semana +{n}', 'Weekend +{n}'],
  dayU: ['j', 'd', 'd', 'T', 'd', 'g'],
  plusKind: ['Abonnement mensuel', 'Monthly subscription', 'Suscripción mensual', 'Monatsabo', 'Subscrição mensal', 'Abbonamento mensile'],
  plusNow: ['{n} Éclats d’un coup', '{n} Éclats at once', '{n} Éclats de golpe', '{n} Éclats sofort', '{n} Éclats de uma vez', '{n} Éclats subito'],
  plusDaily: ['+{n} Éclats à récupérer chaque jour de connexion, pendant {d} jours (jusqu’à {max})', '+{n} Éclats to claim every day you log in, for {d} days (up to {max})', '+{n} Éclats por cada día que te conectes, durante {d} días (hasta {max})', '+{n} Éclats für jeden Login-Tag, {d} Tage lang (bis zu {max})', '+{n} Éclats por cada dia em que entras, durante {d} dias (até {max})', '+{n} Éclats per ogni giorno di accesso, per {d} giorni (fino a {max})'],
  plusTotal: ['Total jusqu’à {n} Éclats par mois', 'Total up to {n} Éclats per month', 'Total hasta {n} Éclats al mes', 'Insgesamt bis zu {n} Éclats pro Monat', 'Total até {n} Éclats por mês', 'Totale fino a {n} Éclats al mese'],
  plusPrice: ['{price} / mois', '{price} / month', '{price} / mes', '{price} / Monat', '{price} / mês', '{price} / mese'],
  plusRenew: ['Renouvellement mensuel, résiliable à tout moment', 'Renews monthly, cancel any time', 'Renovación mensual, cancelable en cualquier momento', 'Monatliche Verlängerung, jederzeit kündbar', 'Renovação mensal, cancelável a qualquer momento', 'Rinnovo mensile, disdicibile in qualsiasi momento'],
  plusVs: ['{n}× plus d’Éclats que le pack à {price}', '{n}× more Éclats than the {price} pack', '{n}× más Éclats que el pack de {price}', '{n}× mehr Éclats als das Paket für {price}', '{n}× mais Éclats do que o pack de {price}', '{n}× più Éclats del pack da {price}'],
  plusOn: ['FRONT+ actif', 'FRONT+ active', 'FRONT+ activo', 'FRONT+ aktiv', 'FRONT+ ativo', 'FRONT+ attivo'],
  plusDay: ['Jour {d} sur {n} · {got} Éclats reçus', 'Day {d} of {n} · {got} Éclats received', 'Día {d} de {n} · {got} Éclats recibidos', 'Tag {d} von {n} · {got} Éclats erhalten', 'Dia {d} de {n} · {got} Éclats recebidos', 'Giorno {d} di {n} · {got} Éclats ricevuti'],
  plusClaim: ['Récupérer +{n} Éclats', 'Claim +{n} Éclats', 'Recoger +{n} Éclats', '+{n} Éclats abholen', 'Receber +{n} Éclats', 'Ritira +{n} Éclats'],
  plusClaimed: ['Récupéré aujourd’hui. Reviens demain.', 'Claimed today. Come back tomorrow.', 'Recogido hoy. Vuelve mañana.', 'Heute abgeholt. Komm morgen wieder.', 'Recebido hoje. Volta amanhã.', 'Ritirato oggi. Torna domani.'],
  plusEnded: ['Mois terminé : les {n} jours sont écoulés.', 'Month over: all {n} days are used.', 'Mes terminado: los {n} días han pasado.', 'Monat vorbei: alle {n} Tage sind um.', 'Mês terminado: os {n} dias passaram.', 'Mese finito: i {n} giorni sono passati.'],
  plusGot: ['+{n} Éclats FRONT+', '+{n} Éclats FRONT+', '+{n} Éclats FRONT+', '+{n} Éclats FRONT+', '+{n} Éclats FRONT+', '+{n} Éclats FRONT+'],
  plusDaily1: ['FRONT+ : +{n} Éclats du jour', 'FRONT+: today’s +{n} Éclats', 'FRONT+: +{n} Éclats de hoy', 'FRONT+: heute +{n} Éclats', 'FRONT+: +{n} Éclats de hoje', 'FRONT+: +{n} Éclats di oggi'],
  fixed: ['Montants fixes et garantis, aucun tirage au sort.', 'Fixed, guaranteed amounts. No random draw.', 'Cantidades fijas y garantizadas, sin sorteos.', 'Feste, garantierte Mengen. Keine Zufallsziehung.', 'Quantidades fixas e garantidas, sem sorteios.', 'Quantità fisse e garantite, nessuna estrazione a sorte.'],
  devNote: ['Solde de test (?dev=1)', 'Test balance (?dev=1)', 'Saldo de prueba (?dev=1)', 'Testguthaben (?dev=1)', 'Saldo de teste (?dev=1)', 'Saldo di prova (?dev=1)'],
  /* [paiement-reel] the server wallet (eclats-wallet.js): what a purchase or a reward says when the server could not do it */
  offline: ['Serveur injoignable : rien n’a été débité. Vérifie ta connexion et réessaie.', 'Server unreachable: nothing was charged. Check your connection and try again.', 'Servidor inaccesible: no se ha cobrado nada. Revisa tu conexión y vuelve a intentarlo.', 'Server nicht erreichbar: Es wurde nichts abgebucht. Prüfe deine Verbindung und versuch es erneut.', 'Servidor inacessível: nada foi cobrado. Verifica a tua ligação e tenta outra vez.', 'Server non raggiungibile: nessun addebito. Controlla la connessione e riprova.'],
  priceChanged: ['Le prix a changé ({n} É) : rien n’a été débité. Vérifie et réessaie.', 'The price changed ({n} É): nothing was charged. Check and try again.', 'El precio ha cambiado ({n} É): no se ha cobrado nada. Revísalo y vuelve a intentarlo.', 'Der Preis hat sich geändert ({n} É): Es wurde nichts abgebucht. Prüfe und versuch es erneut.', 'O preço mudou ({n} É): nada foi cobrado. Verifica e tenta outra vez.', 'Il prezzo è cambiato ({n} É): nessun addebito. Controlla e riprova.'],
  srvErr: ['Achat refusé par le serveur : rien n’a été débité.', 'Purchase refused by the server: nothing was charged.', 'Compra rechazada por el servidor: no se ha cobrado nada.', 'Kauf vom Server abgelehnt: Es wurde nichts abgebucht.', 'Compra recusada pelo servidor: nada foi cobrado.', 'Acquisto rifiutato dal server: nessun addebito.'],
  cgvShop: ['Achat en Éclats : voir les conditions générales de vente', 'Purchase with Éclats: see the Terms of Sale', 'Compra con Éclats: consulta las condiciones generales de venta', 'Kauf mit Éclats: siehe die Allgemeinen Geschäftsbedingungen', 'Compra com Éclats: consulta as condições gerais de venda', 'Acquisto in Éclats: vedi le condizioni generali di vendita'],
  rewardOffline: ['Serveur injoignable : la récompense reste à récupérer.', 'Server unreachable: the reward stays ready to claim.', 'Servidor inaccesible: la recompensa sigue disponible.', 'Server nicht erreichbar: Die Belohnung bleibt abholbereit.', 'Servidor inacessível: a recompensa continua por receber.', 'Server non raggiungibile: la ricompensa resta da ritirare.'],
};
const fill = (s, p) => (p ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : String(s));
/** Text of a key in a language, {n}-style parameters filled. */
export const tx = (key, lang, p) => fill((TX[key] || [key])[ix(lang)] ?? (TX[key] || [key])[0], p);
/** [paiement-reel] The CGV page in the player's language (French, else its English section). */
export const cgvHref = lang => 'cgv.html' + (lang === 'fr' ? '' : '#en');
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
  try { const m = await import('./eclats-ui.js?v=rc10.15'); return await m.openPacks(deps); } catch (e) { console.warn('[eclats] packs screen', e); return null; }
}
