// FRONT ZÉRO — Éclats payment, client side. The server (pay-server.js) decides everything: who may pay, the price, how many Éclats; this module only
// asks for a Stripe Checkout page, sends the player there, and on the way back asks the server to confirm. No payment SDK, no card field in the game:
// the card, Apple Pay or Google Pay is typed on Stripe's own page (checkout.stripe.com).
// install({ acc, profile, i18n }) is called by account-status.js for a signed-in player. eclats-ui.js reads payInfo() and calls startCheckout().
// Return: the page comes back with ?pay=ok&sid=cs_… (or ?pay=cancel). The query is removed at once, the server confirms, and the Éclats are added to
// this device's balance (profile.data.ec) ONCE per session id (localStorage 'frontzero.pay'). The server keeps its own wallet in the account record;
// the device balance is still the one spent in the shop until the wallet is fully server side.
import { tx as ecTx, fmtNum } from './eclats.js?v=rc9.7';
import * as O from './eclats-offers.js?v=rc9.7';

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
};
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
  if (!signedIn()) return { open: false, mode: 'off' };
  if (info && !force && Date.now() - infoAt < 60e3) return info;
  const s = await syncReady(8000); if (!s) return { open: false, mode: 'off' };
  const r = await s.call('GET', '/api/pay/wallet');
  info = r.status === 200 && isObj(r.j) ? { mode: r.j.mode, open: !!r.j.open, first: !!r.j.first, ec: r.j.ec | 0 } : { open: false, mode: 'off', status: r.status };
  infoAt = Date.now(); return info;
}

/** Asks the server for a Stripe page for this pack and goes there. -> { ok } or { err } (the page stays). */
export async function startCheckout(packId) {
  const s = await syncReady(5000); if (!s) return { err: 'auth' };
  const u = new URL(location.href); u.hash = ''; u.searchParams.delete('pay'); u.searchParams.delete('sid');
  const r = await s.call('POST', '/api/pay/checkout', { pack: packId, back: u.href });
  const url = r.status === 200 && r.j && typeof r.j.url === 'string' ? r.j.url : '';
  if (/^https:\/\/checkout\.stripe\.com\//.test(url)) { location.assign(url); return { ok: true }; }
  info = null;
  return { err: (r.j && r.j.err) || 'network', status: r.status };
}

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
  const sid = u.searchParams.get('sid') || '';
  u.searchParams.delete('pay'); u.searchParams.delete('sid');
  try { history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch { /* old browser: the query stays, harmless */ }
  if (pay === 'cancel') { toast(payText('cancel'), 'info'); return; }
  if (pay !== 'ok' || !SID_RE.test(sid)) return;
  toast(payText('checking'), 'wait');
  const s = await syncReady(20000); if (!s) { toast(payText('errAuth'), 'err'); return; }
  let r = null;
  for (let i = 0; i < 5; i++) {
    r = await s.call('POST', '/api/pay/confirm', { sid });
    if ((r.status === 409 && r.j && r.j.err === 'unpaid') || r.status === 0 || r.status === 502) { await sleep(2500); continue; }
    break;
  }
  if (!r || r.status !== 200 || !isObj(r.j)) { toast(r && r.status === 401 ? payText('errAuth') : payText('err'), 'err'); return; }
  creditLocal(r.j.sid, r.j.pack, r.j.ec | 0);
  info = null;
  toast(payText('ok', null, { n: fmtNum(r.j.ec | 0, lang()) }) + (r.j.test ? payText('okTest') : ''), 'ok');
}

/** Called by account-status.js for a signed-in player. */
export function install(deps = {}) {
  acc = deps.acc || acc; profile = deps.profile || profile; i18n = deps.i18n || i18n;
  injectCss();
  handleReturn().catch(e => console.warn('[pay] return', e));
  return { payInfo, startCheckout };
}
export { ecTx as _ecTx };
