// FRONT ZÉRO — Éclats payment, client side. The server (pay-server.js) decides everything: who may pay, the price, how many Éclats; this module only
// asks for a Stripe Checkout page, sends the player there, and on the way back asks the server to confirm. No payment SDK, no card field in the game:
// the card, Apple Pay or Google Pay is typed on Stripe's own page (checkout.stripe.com).
// install({ acc, profile, i18n }) is called by account-status.js for a signed-in player. eclats-ui.js reads payInfo() and calls startCheckout().
// Return: the page comes back with ?pay=ok&sid=cs_… (or ?pay=cancel). The query is removed at once, the server confirms, and the page shows the
// server wallet's new balance ([paiement-reel] eclats-wallet.js: the server is the only authority; with an older server without that wallet, the
// Éclats are added to this device's balance once per session id, localStorage 'frontzero.pay', as before).
// [paiement-reel] Checkout needs the buyer's consent (the CGV box of eclats-ui.js): startCheckout(pack, true) sends consent and the CGV version.
// [passe-799] The same path sells the season pass officer's commission in euros: startCheckout('pass', true) from pass-ui.js (its own consent box,
// text consentPass); payInfo().pass says whether this server sells it ({ item, cents, live, owned } or null). On the way back the server wallet owns
// 'pass:<season>': the page refreshes it (the officer track unlocks through eclats-wallet.js mirrorPass) and says so.
// [front-plus] FRONT+ (the 4,99 € monthly subscription, plus-server.js): startPlus(true) asks POST /api/pay/plus/checkout (its own consent box in
// eclats-ui.js, text consentPlus: subscription wording) and goes to Stripe; the way back (?pay=ok&pk=plus&sid=…) asks POST /api/pay/plus/confirm,
// then refreshes the server wallet (Éclats, the month's camo, FRONT+ state). payInfo().plus: the server's FRONT+ view (or null).
import { tx as ecTx, fmtNum } from './eclats.js?v=rc10.15';
import * as O from './eclats-offers.js?v=rc10.15';
import * as WALLET from './eclats-wallet.js?v=rc10.15';       // [paiement-reel] the server wallet: balance and premium items mirrored from the server

const DONE_KEY = 'frontzero.pay';
const ACC_KEY = 'frontzero.account';
const SID_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {
  pay: ['Payer {price}', 'Pay {price}', 'Pagar {price}', '{price} bezahlen', 'Pagar {price}', 'Paga {price}'],
  opening: ['Ouverture du paiement…', 'Opening payment…', 'Abriendo el pago…', 'Zahlung wird geöffnet…', 'A abrir o pagamento…', 'Apertura del pagamento…'],
  test: ['MODE TEST : aucun argent réel. Carte de test 4242 4242 4242 4242, date future, n’importe quel code.', 'TEST MODE: no real money. Test card 4242 4242 4242 4242, any future date, any code.', 'MODO PRUEBA: sin dinero real. Tarjeta de prueba 4242 4242 4242 4242, fecha futura, cualquier código.', 'TESTMODUS: kein echtes Geld. Testkarte 4242 4242 4242 4242, beliebiges künftiges Datum, beliebiger Code.', 'MODO DE TESTE: sem dinheiro real. Cartão de teste 4242 4242 4242 4242, data futura, qualquer código.', 'MODALITÀ TEST: nessun denaro reale. Carta di prova 4242 4242 4242 4242, data futura, codice qualsiasi.'],
  secure: ['Paiement sécurisé par Stripe : carte, Apple Pay ou Google Pay.', 'Secure payment by Stripe: card, Apple Pay or Google Pay.', 'Pago seguro con Stripe: tarjeta, Apple Pay o Google Pay.', 'Sichere Zahlung über Stripe: Karte, Apple Pay oder Google Pay.', 'Pagamento seguro pela Stripe: cartão, Apple Pay ou Google Pay.', 'Pagamento sicuro con Stripe: carta, Apple Pay o Google Pay.'],
  checking: ['Vérification du paiement…', 'Checking the payment…', 'Comprobando el pago…', 'Zahlung wird geprüft…', 'A verificar o pagamento…', 'Verifica del pagamento…'],
  ok: ['Paiement reçu : +{n} Éclats', 'Payment received: +{n} Éclats', 'Pago recibido: +{n} Éclats', 'Zahlung erhalten: +{n} Éclats', 'Pagamento recebido: +{n} Éclats', 'Pagamento ricevuto: +{n} Éclats'],
  okTest: [' (test)', ' (test)', ' (prueba)', ' (Test)', ' (teste)', ' (test)'],
  cancel: ['Paiement annulé. Rien n’a été débité.', 'Payment cancelled. Nothing was charged.', 'Pago cancelado. No se ha cobrado nada.', 'Zahlung abgebrochen. Es wurde nichts abgebucht.', 'Pagamento cancelado. Nada foi cobrado.', 'Pagamento annullato. Nessun addebito.'],
  err: ['Le paiement n’a pas pu être vérifié. Si tu as été débité, les Éclats arriveront : contacte-nous.', 'The payment could not be checked. If you were charged, the Éclats will come: contact us.', 'No se pudo comprobar el pago. Si se te cobró, los Éclats llegarán: contáctanos.', 'Die Zahlung konnte nicht geprüft werden. Falls abgebucht wurde, kommen die Éclats: kontaktiere uns.', 'Não foi possível verificar o pagamento. Se foste cobrado, os Éclats vão chegar: contacta-nos.', 'Impossibile verificare il pagamento. Se ti è stato addebitato, gli Éclats arriveranno: contattaci.'],
  errAuth: ['Reconnecte-toi avec Google pour recevoir tes Éclats.', 'Sign in with Google again to receive your Éclats.', 'Vuelve a iniciar sesión con Google para recibir tus Éclats.', 'Melde dich erneut mit Google an, um deine Éclats zu erhalten.', 'Volta a entrar com a Google para receber os teus Éclats.', 'Accedi di nuovo con Google per ricevere i tuoi Éclats.'],
  payErr: ['Paiement indisponible pour le moment. Réessaie dans un instant.', 'Payment unavailable right now. Try again in a moment.', 'Pago no disponible ahora. Inténtalo de nuevo en un momento.', 'Zahlung gerade nicht verfügbar. Versuch es gleich noch einmal.', 'Pagamento indisponível agora. Tenta daqui a pouco.', 'Pagamento non disponibile ora. Riprova tra poco.'],
  /* [paiement-reel] the consent box before Stripe ({cgv}: the link to cgv.html) */
  consent: ['J’accepte les {cgv} et je demande l’accès immédiat aux Éclats ; je renonce ainsi à mon droit de rétractation', 'I accept the {cgv} and ask for immediate access to the Éclats; I thereby waive my right of withdrawal', 'Acepto las {cgv} y solicito el acceso inmediato a los Éclats; renuncio así a mi derecho de desistimiento', 'Ich akzeptiere die {cgv} und verlange den sofortigen Zugang zu den Éclats; damit verzichte ich auf mein Widerrufsrecht', 'Aceito as {cgv} e peço o acesso imediato aos Éclats; renuncio assim ao meu direito de livre resolução', 'Accetto le {cgv} e chiedo l’accesso immediato agli Éclats; rinuncio così al mio diritto di recesso'],
  cgv: ['CGV', 'Terms of Sale', 'Condiciones Generales de Venta', 'AGB', 'Condições Gerais de Venda', 'Condizioni Generali di Vendita'],
  cgvLong: ['Conditions générales de vente', 'Terms of Sale', 'Condiciones generales de venta', 'Allgemeine Geschäftsbedingungen', 'Condições gerais de venda', 'Condizioni generali di vendita'],
  consentNeed: ['Coche la case pour accepter les CGV avant de payer.', 'Tick the box to accept the Terms of Sale before paying.', 'Marca la casilla para aceptar las condiciones antes de pagar.', 'Setze das Häkchen, um die AGB vor dem Bezahlen zu akzeptieren.', 'Marca a caixa para aceitar as condições antes de pagar.', 'Spunta la casella per accettare le condizioni prima di pagare.'],
  cgvOld: ['Les CGV ont été mises à jour : relis-les, coche à nouveau la case et réessaie.', 'The Terms of Sale were updated: read them, tick the box again and retry.', 'Las condiciones se han actualizado: léelas, marca de nuevo la casilla y vuelve a intentarlo.', 'Die AGB wurden aktualisiert: Lies sie, setze das Häkchen erneut und versuch es noch einmal.', 'As condições foram atualizadas: lê-as, marca de novo a caixa e tenta outra vez.', 'Le condizioni sono state aggiornate: leggile, spunta di nuovo la casella e riprova.'],
  /* [passe-799] the officer's commission paid in euros (pass-ui.js): its consent box and the return */
  consentPass: ['J’accepte les {cgv} et je demande l’accès immédiat au brevet d’officier ; je renonce ainsi à mon droit de rétractation', 'I accept the {cgv} and ask for immediate access to the officer’s commission; I thereby waive my right of withdrawal', 'Acepto las {cgv} y solicito el acceso inmediato al despacho de oficial; renuncio así a mi derecho de desistimiento', 'Ich akzeptiere die {cgv} und verlange den sofortigen Zugang zum Offizierspatent; damit verzichte ich auf mein Widerrufsrecht', 'Aceito as {cgv} e peço o acesso imediato à patente de oficial; renuncio assim ao meu direito de livre resolução', 'Accetto le {cgv} e chiedo l’accesso immediato al brevetto da ufficiale; rinuncio così al mio diritto di recesso'],
  okPass: ['Paiement reçu : brevet d’officier obtenu, la piste Officier est ouverte', 'Payment received: officer’s commission obtained, the Officer track is open', 'Pago recibido: despacho de oficial obtenido, la pista Oficial está abierta', 'Zahlung erhalten: Offizierspatent erhalten, die Offiziersspur ist offen', 'Pagamento recebido: patente de oficial obtida, a pista Oficial está aberta', 'Pagamento ricevuto: brevetto da ufficiale ottenuto, la pista Ufficiale è aperta'],
  /* [front-plus] FRONT+: its consent box (subscription wording), the button, the return */
  consentPlus: ['J’accepte les {cgv} et l’abonnement FRONT+ à {price} par mois, renouvelé automatiquement chaque mois jusqu’à ce que je le résilie (à tout moment depuis le jeu ; le mois commencé n’est pas remboursé). Je demande l’accès immédiat au contenu de chaque mois et renonce ainsi à mon droit de rétractation', 'I accept the {cgv} and the FRONT+ subscription at {price} per month, renewed automatically every month until I cancel it (any time from the game; a month already started is not refunded). I ask for immediate access to each month’s content and thereby waive my right of withdrawal', 'Acepto las {cgv} y la suscripción FRONT+ a {price} al mes, renovada automáticamente cada mes hasta que la cancele (en cualquier momento desde el juego; el mes empezado no se reembolsa). Solicito el acceso inmediato al contenido de cada mes y renuncio así a mi derecho de desistimiento', 'Ich akzeptiere die {cgv} und das FRONT+-Abo für {price} pro Monat, das sich jeden Monat automatisch verlängert, bis ich es kündige (jederzeit im Spiel; ein begonnener Monat wird nicht erstattet). Ich verlange den sofortigen Zugang zum Inhalt jedes Monats und verzichte damit auf mein Widerrufsrecht', 'Aceito as {cgv} e a subscrição FRONT+ a {price} por mês, renovada automaticamente todos os meses até a cancelar (a qualquer momento no jogo; o mês começado não é reembolsado). Peço o acesso imediato ao conteúdo de cada mês e renuncio assim ao meu direito de livre resolução', 'Accetto le {cgv} e l’abbonamento FRONT+ a {price} al mese, rinnovato automaticamente ogni mese finché non lo disdico (in qualsiasi momento dal gioco; il mese iniziato non è rimborsato). Chiedo l’accesso immediato al contenuto di ogni mese e rinuncio così al mio diritto di recesso'],
  subscribe: ['S’abonner · {price}/mois', 'Subscribe · {price}/month', 'Suscribirse · {price}/mes', 'Abonnieren · {price}/Monat', 'Subscrever · {price}/mês', 'Abbonati · {price}/mese'],
  loginPlus: ['Connecte-toi pour t’abonner', 'Sign in to subscribe', 'Inicia sesión para suscribirte', 'Melde dich an, um zu abonnieren', 'Entra para subscrever', 'Accedi per abbonarti'],
  plusManage: ['Résilier ou réactiver : Mon compte › FRONT+', 'Cancel or reactivate: My account › FRONT+', 'Cancelar o reactivar: Mi cuenta › FRONT+', 'Kündigen oder reaktivieren: Mein Konto › FRONT+', 'Cancelar ou reativar: A minha conta › FRONT+', 'Disdici o riattiva: Il mio account › FRONT+'],
  plusPastDue: ['Le paiement du nouveau mois n’est pas passé : Stripe réessaie. Vérifie ta carte (lien dans l’e-mail de Stripe).', 'The new month’s payment did not go through: Stripe retries. Check your card (link in Stripe’s email).', 'El pago del nuevo mes no se ha realizado: Stripe lo reintenta. Revisa tu tarjeta (enlace en el correo de Stripe).', 'Die Zahlung für den neuen Monat ist fehlgeschlagen: Stripe versucht es erneut. Prüfe deine Karte (Link in der E-Mail von Stripe).', 'O pagamento do novo mês não passou: a Stripe volta a tentar. Verifica o teu cartão (link no e-mail da Stripe).', 'Il pagamento del nuovo mese non è andato a buon fine: Stripe riprova. Controlla la carta (link nell’e-mail di Stripe).'],
  plusUntil: ['Actif jusqu’au {d}', 'Active until {d}', 'Activo hasta el {d}', 'Aktiv bis {d}', 'Ativo até {d}', 'Attivo fino al {d}'],
  plusUntilC: ['Résilié, actif jusqu’au {d}', 'Cancelled, active until {d}', 'Cancelado, activo hasta el {d}', 'Gekündigt, aktiv bis {d}', 'Cancelado, ativo até {d}', 'Disdetto, attivo fino al {d}'],
  plusPerks: ['Le badge FRONT+, +{xp} % d’XP en partie et le camouflage du mois', 'The FRONT+ badge, +{xp}% match XP and the camo of the month', 'La insignia FRONT+, +{xp} % de XP en partida y el camuflaje del mes', 'Das FRONT+-Abzeichen, +{xp} % Match-XP und die Tarnung des Monats', 'A insígnia FRONT+, +{xp} % de XP em partida e a camuflagem do mês', 'Il badge FRONT+, +{xp}% di XP in partita e la mimetica del mese'],
  plusHave: ['Tu as déjà FRONT+ sur ce compte.', 'You already have FRONT+ on this account.', 'Ya tienes FRONT+ en esta cuenta.', 'Du hast FRONT+ bereits auf diesem Konto.', 'Já tens FRONT+ nesta conta.', 'Hai già FRONT+ su questo account.'],
  okPlus: ['FRONT+ activé : +{n} Éclats et le camouflage du mois. Merci !', 'FRONT+ activated: +{n} Éclats and the camo of the month. Thank you!', 'FRONT+ activado: +{n} Éclats y el camuflaje del mes. ¡Gracias!', 'FRONT+ aktiviert: +{n} Éclats und die Tarnung des Monats. Danke!', 'FRONT+ ativado: +{n} Éclats e a camuflagem do mês. Obrigado!', 'FRONT+ attivato: +{n} Éclats e la mimetica del mese. Grazie!'],
  errPlus: ['Le paiement n’a pas pu être vérifié. Si tu as été débité, FRONT+ arrivera : contacte-nous.', 'The payment could not be checked. If you were charged, FRONT+ will come: contact us.', 'No se pudo comprobar el pago. Si se te cobró, FRONT+ llegará: contáctanos.', 'Die Zahlung konnte nicht geprüft werden. Falls abgebucht wurde, kommt FRONT+: kontaktiere uns.', 'Não foi possível verificar o pagamento. Se foste cobrado, o FRONT+ vai chegar: contacta-nos.', 'Impossibile verificare il pagamento. Se ti è stato addebitato, FRONT+ arriverà: contattaci.'],
  errPass: ['Le paiement n’a pas pu être vérifié. Si tu as été débité, le brevet arrivera : contacte-nous.', 'The payment could not be checked. If you were charged, the commission will come: contact us.', 'No se pudo comprobar el pago. Si se te cobró, el despacho llegará: contáctanos.', 'Die Zahlung konnte nicht geprüft werden. Falls abgebucht wurde, kommt das Patent: kontaktiere uns.', 'Não foi possível verificar o pagamento. Se foste cobrado, a patente vai chegar: contacta-nos.', 'Impossibile verificare il pagamento. Se ti è stato addebitato, il brevetto arriverà: contattaci.'],
};
/** [paiement-reel] The CGV page, in the player's language (French, else the English section). */
export const cgvHref = lg => 'cgv.html' + ((lg || lang()) === 'fr' ? '' : '#en');
const CSS = `
#fzpay-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:60;max-width:min(560px,calc(100vw - 32px));padding:14px 20px;border:1px solid rgba(201,185,143,.3);border-left:4px solid #f0ae2e;background:linear-gradient(180deg,#191c14,#12140e);color:#f4ecd8;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-size:20px;font-weight:700;letter-spacing:.03em;line-height:1.25;box-shadow:0 10px 30px rgba(0,0,0,.5);clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%)}
#fzpay-toast.is-ok{border-left-color:#9fd26a}#fzpay-toast.is-err{border-left-color:#e0492f}#fzpay-toast.is-wait{border-left-color:#8fb8d8}
.fz-ecs-buy.is-live{cursor:pointer;color:#17140a;background:#f0ae2e;border:1px solid #f0ae2e}.fz-ecs-buy.is-live:hover,.fz-ecs-buy.is-live:focus-visible{background:#ffc24a}
.fz-ecs-buy.is-live[disabled]{cursor:progress;opacity:.75}
.fz-ecs-paynote{margin:0 0 14px;padding:10px 14px;border:1px dashed rgba(240,174,46,.55);background:rgba(240,174,46,.08);color:#f4ecd8;font-size:16px;line-height:1.3}
.fz-ecs-paynote.is-test{border-color:#8fb8d8;background:rgba(143,184,216,.1)}
@media (max-width:760px){#fzpay-toast{bottom:16px;font-size:18px;padding:12px 16px}}
`;

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let acc = null, profile = null, i18n = null, info = null, infoAt = 0, cssDone = false;

const lang = () => (i18n && i18n.lang) || (typeof document !== 'undefined' && document.documentElement.lang) || 'fr';
/** Text of a key, {n}-style parameters filled. */
export function payText(key, lg, p) {
  const i = Math.max(0, LANGS.indexOf(lg || lang()));
  const s = (TX[key] || [key])[i] ?? (TX[key] || [key])[0];
  return p ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : String(s);
}
function injectCss() { if (cssDone || typeof document === 'undefined') return; cssDone = true; const s = document.createElement('style'); s.id = 'fzpay-css'; s.textContent = CSS; document.head.append(s); }
const signedIn = () => { try { const o = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); return !!(isObj(o) && o.tok); } catch { return false; } };
async function syncReady(ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = acc && acc.sync; if (s && typeof s.call === 'function') return s; await sleep(150); } return null; }

let toastTimer = 0;
function toast(text, kind) {
  if (typeof document === 'undefined') return;
  injectCss(); clearTimeout(toastTimer);
  let t = document.getElementById('fzpay-toast');
  if (!t) { t = document.createElement('div'); t.id = 'fzpay-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.append(t); }
  t.className = kind ? 'is-' + kind : ''; t.textContent = text;
  if (kind !== 'wait') toastTimer = setTimeout(() => { try { t.remove(); } catch { /* gone */ } }, kind === 'err' ? 12000 : 7000);
}

/** Server state for this account: { mode: 'off'|'test'|'live', open, first, ec }. A guest, or no answer: { open: false }. Cached one minute. */
export async function payInfo(force) {
  injectCss();
  if (!signedIn()) return { open: false, mode: 'off', why: 'guest' };       // [boutique-raison] why: guest | auth | net | off (eclats-ui.js says it on the button)
  if (info && !force && Date.now() - infoAt < 60e3) return info;
  const s = await syncReady(8000); if (!s) { info = null; return { open: false, mode: 'off', why: 'net' }; }
  const r = await s.call('GET', '/api/pay/wallet');
  if (r.status !== 200 || !isObj(r.j)) { info = null; return { open: false, mode: 'off', status: r.status, why: r.status === 401 ? 'auth' : 'net' }; }       // [boutique-raison] a failure is never cached: the next opening asks again
  const po = r.status === 200 && isObj(r.j) && isObj(r.j.pass) && typeof r.j.pass.item === 'string' && Number.isInteger(r.j.pass.cents) && r.j.pass.cents > 0 ? r.j.pass : null;       // [passe-799] the commission in euros (null: an older server, or not sold in euros)
  info = { mode: r.j.mode, open: !!r.j.open, first: !!r.j.first, ec: r.j.ec | 0, cgv: typeof r.j.cgv === 'string' ? r.j.cgv : null,
    pass: po ? { season: String(po.season || ''), item: po.item, cents: po.cents, ec: po.ec | 0, live: !!po.live, owned: !!po.owned } : null, plus: isObj(r.j.plus) ? r.j.plus : null /* [front-plus] */, why: r.j.open ? '' : 'off' /* [boutique-raison] */ };
  infoAt = Date.now(); return info;
}

/** Asks the server for a Stripe page for this pack and goes there. -> { ok } or { err } (the page stays).
    [paiement-reel] consent: the buyer ticked the CGV box (required: the server refuses without it) for the CGV version the server announced. */
export async function startCheckout(packId, consent) {
  const s = await syncReady(5000); if (!s) return { err: 'auth' };
  if (consent !== true) return { err: 'consent' };
  const cgv = info && info.cgv;
  const u = new URL(location.href); u.hash = ''; u.searchParams.delete('pay'); u.searchParams.delete('sid'); u.searchParams.delete('pk');
  const r = await s.call('POST', '/api/pay/checkout', { pack: packId, back: u.href, consent: true, ...(cgv ? { cgv } : null) });
  const url = r.status === 200 && r.j && typeof r.j.url === 'string' ? r.j.url : '';
  if (/^https:\/\/checkout\.stripe\.com\//.test(url)) { location.assign(url); return { ok: true }; }
  if (r.j && r.j.err === 'cgv' && info) info.cgv = typeof r.j.cgv === 'string' ? r.j.cgv : null;       // newer CGV: ticked again for those
  else info = null;
  return { err: (r.j && r.j.err) || 'network', status: r.status };
}

/** [front-plus] FRONT+: asks the server for a Stripe page in subscription mode and goes there. consent: the FRONT+ box was ticked. -> { ok } or { err } */
export async function startPlus(consent) {
  const s = await syncReady(5000); if (!s) return { err: 'auth' };
  if (consent !== true) return { err: 'consent' };
  const cgv = info && info.cgv;
  const u = new URL(location.href); u.hash = ''; u.searchParams.delete('pay'); u.searchParams.delete('sid'); u.searchParams.delete('pk');
  const r = await s.call('POST', '/api/pay/plus/checkout', { back: u.href, consent: true, ...(cgv ? { cgv } : null) });
  const url = r.status === 200 && r.j && typeof r.j.url === 'string' ? r.j.url : '';
  if (/^https:\/\/checkout\.stripe\.com\//.test(url)) { location.assign(url); return { ok: true }; }
  if (r.j && r.j.err === 'cgv' && info) info.cgv = typeof r.j.cgv === 'string' ? r.j.cgv : null;
  else info = null;
  return { err: (r.j && r.j.err) || 'network', status: r.status };
}
/** [front-plus] Signed in (an account session on this device). */
export const isSignedIn = () => signedIn();

/** Adds the Éclats of one confirmed session to this device, once. */
function creditLocal(sid, pack, ec) {
  let done = []; try { done = JSON.parse(localStorage.getItem(DONE_KEY) || '[]'); } catch { done = []; }
  if (!Array.isArray(done)) done = [];
  if (done.includes(sid) || !profile || !(ec > 0)) return false;
  const st = O.state(profile); st.bought.push({ id: String(pack || 'pack').slice(0, 12), t: Date.now(), total: ec }); st.bought = st.bought.slice(-40);
  profile.award(0, 0, ec);       // saves the profile (ecx included), like eclats-offers.js applyPurchase
  done.push(sid); try { localStorage.setItem(DONE_KEY, JSON.stringify(done.slice(-200))); } catch { /* private mode: this page only */ }
  return true;
}

async function handleReturn() {
  let u; try { u = new URL(location.href); } catch { return; }
  const pay = u.searchParams.get('pay'); if (!pay) return;
  const sid = u.searchParams.get('sid') || '', isPass = u.searchParams.get('pk') === 'pass';       // [passe-799] pk=pass: the commission's return
  const isPlus = u.searchParams.get('pk') === 'plus';       // [front-plus] pk=plus: FRONT+'s return
  u.searchParams.delete('pay'); u.searchParams.delete('sid'); u.searchParams.delete('pk');
  try { history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch { /* old browser: the query stays, harmless */ }
  if (pay === 'cancel') { toast(payText('cancel'), 'info'); return; }
  if (pay !== 'ok' || !SID_RE.test(sid)) return;
  toast(payText('checking'), 'wait');
  const s = await syncReady(20000); if (!s) { toast(payText('errAuth'), 'err'); return; }
  if (isPlus) return plusReturn(s, sid);       // [front-plus]
  let r = null;
  for (let i = 0; i < 5; i++) {
    r = await s.call('POST', '/api/pay/confirm', { sid });
    if ((r.status === 409 && r.j && r.j.err === 'unpaid') || r.status === 0 || r.status === 502 || r.status === 503) { await sleep(2500); continue; }       // [passe-799] 503: the server wallet is still loading its tables
    break;
  }
  if (!r || r.status !== 200 || !isObj(r.j)) { toast(r && r.status === 401 ? payText('errAuth') : payText(isPass ? 'errPass' : 'err'), 'err'); return; }
  const W = globalThis.FZWallet, mode = W && W.whenKnown ? await W.whenKnown(6000) : 'legacy';
  if (typeof r.j.item === 'string' && /^pass:/.test(r.j.item)) {       // [passe-799] the officer's commission: the server wallet owns it now; the pass save mirrors it (eclats-wallet.js)
    info = null;
    toast(payText('okPass') + (r.j.test ? payText('okTest') : ''), 'ok');       // the server confirmed it: granted there
    for (let i = 0; i < 4 && W && W.refresh; i++) { try { await W.refresh(); if (!W.owns || W.owns(r.j.item)) break; } catch { /* the next try */ } await sleep(900); }       // a refresh started before the confirmation may not have it yet
    return;
  }
  if (mode === 'server') { try { await W.refresh(); } catch { /* the next refresh */ } }       // [paiement-reel] the server wallet holds the Éclats: the page only shows its balance
  else creditLocal(r.j.sid, r.j.pack, r.j.ec | 0);       // an older server: this device's balance, as before
  info = null;
  toast(payText('ok', null, { n: fmtNum(r.j.ec | 0, lang()) }) + (r.j.test ? payText('okTest') : ''), 'ok');
}

/** [front-plus] FRONT+'s return from Stripe: the server confirms the session (and grants the first month if the webhook was not there yet). */
async function plusReturn(s, sid) {
  let r = null;
  for (let i = 0; i < 6; i++) {
    r = await s.call('POST', '/api/pay/plus/confirm', { sid });
    if ((r.status === 409 && r.j && r.j.err === 'unpaid') || r.status === 0 || r.status === 502 || r.status === 503) { await sleep(2500); continue; }
    break;
  }
  if (!r || r.status !== 200 || !isObj(r.j) || !isObj(r.j.plus)) { toast(r && r.status === 401 ? payText('errAuth') : payText('errPlus'), 'err'); return; }
  const W = globalThis.FZWallet;
  if (W && W.whenKnown) { try { await W.whenKnown(6000); await W.refresh(); } catch { /* the next refresh */ } }
  info = null;
  toast(payText('okPlus', null, { n: fmtNum(r.j.plus.instant || 400, lang()) }) + (r.j.plus.test || (r.j.sid || sid).startsWith('cs_test_') ? payText('okTest') : ''), 'ok');
  try { const X = globalThis.FZPlus; if (X && X.paint) X.paint(); } catch { /* the badge comes at the next paint */ }
}

/** Called by account-status.js for a signed-in player. */
export function install(deps = {}) {
  acc = deps.acc || acc; profile = deps.profile || profile; i18n = deps.i18n || i18n;
  injectCss();
  try { WALLET.install({ acc, profile }); } catch (e) { console.warn('[pay] wallet', e); }       // [paiement-reel] the server wallet mirror (eclats-wallet.js)
  handleReturn().catch(e => console.warn('[pay] return', e));
  return { payInfo, startCheckout, startPlus };
}
export { ecTx as _ecTx };
