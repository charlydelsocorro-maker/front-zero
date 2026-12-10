// FRONT ZÉRO — FRONT+ on the page [front-plus]. The subscription itself lives on the server (plus-server.js: Stripe, the paid months, the daily
// Éclats, the camo of each month); this module only shows it and asks the server. Loaded by main.js for everyone, a few seconds after start
// (guarded: without it, FRONT+ shows nothing more and nothing else changes).
//   - registers the monthly camos (plus-camo.js) as finishes (cosmetics.js registerFinishes), for everyone: the page draws them on an owner's
//     weapons and on the others'. Owning one is the SERVER wallet's (eclats-wallet.js mirrors it into the save, TEST_UNLOCK_ALL true or false).
//   - the « FRONT+ » badge after a subscriber's name: lobby, end-of-match scoreboard, « Mon compte » (like front-titles.js: oneself from the
//     wallet, the others from GET /api/pay/plus/who?p=… , public, cached 5 minutes, 24 names per request; nothing runs during a match).
//   - the daily claim on the home hub (a chip next to the login streak) while today's +20 Éclats are waiting.
//   - globalThis.FZPlus: status() (the server's view, or null), claim(), cancel(), resume(), xpBonus(xp) (game.js: +10 % of a match's XP while
//     active), on(fn). accountSection(sec, deps) is the « FRONT+ » part of « Mon compte » (account-panel.js): state, « Résilier FRONT+ » (two steps)
//     or « Réactiver », the months paid.
import './plus-camo.js?v=rc10.21';
import { registerFinishes } from './cosmetics.js?v=rc10.21';

const CAMO = globalThis.FZPlusCamo || null;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'], LOCALES = ['fr-FR', 'en-GB', 'es-ES', 'de-DE', 'pt-PT', 'it-IT'];
const ACC_KEY = 'frontzero.account';
const PSEUDO = /^[A-Za-z0-9_-]{3,16}$/;
const TX = {       // fr, en, es, de, pt, it
  active: ['Actif jusqu’au {d}', 'Active until {d}', 'Activo hasta el {d}', 'Aktiv bis {d}', 'Ativo até {d}', 'Attivo fino al {d}'],
  cancelled: ['Résilié, actif jusqu’au {d}', 'Cancelled, active until {d}', 'Cancelado, activo hasta el {d}', 'Gekündigt, aktiv bis {d}', 'Cancelado, ativo até {d}', 'Disdetto, attivo fino al {d}'],
  renews: ['Renouvelé automatiquement le {d} ({price}), sauf résiliation.', 'Renews automatically on {d} ({price}) unless cancelled.', 'Se renueva automáticamente el {d} ({price}), salvo cancelación.', 'Verlängert sich automatisch am {d} ({price}), sofern nicht gekündigt.', 'Renova-se automaticamente a {d} ({price}), salvo cancelamento.', 'Si rinnova automaticamente il {d} ({price}), salvo disdetta.'],
  stops: ['Aucun nouveau paiement : FRONT+ s’arrête le {d}.', 'No further payment: FRONT+ stops on {d}.', 'Ningún pago más: FRONT+ se detiene el {d}.', 'Keine weitere Zahlung: FRONT+ endet am {d}.', 'Nenhum pagamento novo: o FRONT+ termina a {d}.', 'Nessun nuovo pagamento: FRONT+ si ferma il {d}.'],
  pastDue: ['Le paiement du nouveau mois n’est pas passé : Stripe réessaie dans les prochains jours. Vérifie ta carte (lien dans l’e-mail de Stripe).', 'The new month’s payment did not go through: Stripe retries in the coming days. Check your card (link in Stripe’s email).', 'El pago del nuevo mes no se ha realizado: Stripe lo reintentará en los próximos días. Revisa tu tarjeta (enlace en el correo de Stripe).', 'Die Zahlung für den neuen Monat ist fehlgeschlagen: Stripe versucht es in den nächsten Tagen erneut. Prüfe deine Karte (Link in der E-Mail von Stripe).', 'O pagamento do novo mês não passou: a Stripe volta a tentar nos próximos dias. Verifica o teu cartão (link no e-mail da Stripe).', 'Il pagamento del nuovo mese non è andato a buon fine: Stripe riproverà nei prossimi giorni. Controlla la carta (link nell’e-mail di Stripe).'],
  ended: ['FRONT+ terminé.', 'FRONT+ ended.', 'FRONT+ terminado.', 'FRONT+ beendet.', 'FRONT+ terminado.', 'FRONT+ terminato.'],
  perks: ['+{n} Éclats par jour de connexion · +{xp} % d’XP · camouflage du mois · badge FRONT+', '+{n} Éclats per login day · +{xp}% XP · camo of the month · FRONT+ badge', '+{n} Éclats por día de conexión · +{xp} % de XP · camuflaje del mes · insignia FRONT+', '+{n} Éclats pro Login-Tag · +{xp} % XP · Tarnung des Monats · FRONT+-Abzeichen', '+{n} Éclats por dia de ligação · +{xp} % de XP · camuflagem do mês · insígnia FRONT+', '+{n} Éclats per giorno di accesso · +{xp}% di XP · mimetica del mese · badge FRONT+'],
  cancel: ['Résilier FRONT+', 'Cancel FRONT+', 'Cancelar FRONT+', 'FRONT+ kündigen', 'Cancelar FRONT+', 'Disdici FRONT+'],
  cancelQ: ['Résilier FRONT+ ? Il reste actif jusqu’au {d}, puis s’arrête : plus aucun paiement. Le mois en cours n’est pas remboursé.', 'Cancel FRONT+? It stays active until {d}, then stops: no further payment. The current month is not refunded.', '¿Cancelar FRONT+? Sigue activo hasta el {d} y luego se detiene: ningún pago más. El mes en curso no se reembolsa.', 'FRONT+ kündigen? Es bleibt bis {d} aktiv und endet dann: keine weitere Zahlung. Der laufende Monat wird nicht erstattet.', 'Cancelar o FRONT+? Fica ativo até {d} e depois termina: nenhum pagamento novo. O mês em curso não é reembolsado.', 'Disdire FRONT+? Resta attivo fino al {d}, poi si ferma: nessun altro pagamento. Il mese in corso non è rimborsato.'],
  cancelYes: ['Oui, résilier', 'Yes, cancel', 'Sí, cancelar', 'Ja, kündigen', 'Sim, cancelar', 'Sì, disdici'],
  keep: ['Garder FRONT+', 'Keep FRONT+', 'Mantener FRONT+', 'FRONT+ behalten', 'Manter o FRONT+', 'Tieni FRONT+'],
  resume: ['Réactiver FRONT+', 'Reactivate FRONT+', 'Reactivar FRONT+', 'FRONT+ reaktivieren', 'Reativar o FRONT+', 'Riattiva FRONT+'],
  done: ['FRONT+ résilié : il reste actif jusqu’au {d}, sans nouveau paiement.', 'FRONT+ cancelled: it stays active until {d}, with no further payment.', 'FRONT+ cancelado: sigue activo hasta el {d}, sin ningún pago más.', 'FRONT+ gekündigt: bis {d} aktiv, ohne weitere Zahlung.', 'FRONT+ cancelado: fica ativo até {d}, sem pagamento novo.', 'FRONT+ disdetto: resta attivo fino al {d}, senza altri pagamenti.'],
  resumed: ['FRONT+ réactivé : renouvellement le {d}.', 'FRONT+ reactivated: renews on {d}.', 'FRONT+ reactivado: se renueva el {d}.', 'FRONT+ reaktiviert: Verlängerung am {d}.', 'FRONT+ reativado: renova-se a {d}.', 'FRONT+ riattivato: rinnovo il {d}.'],
  err: ['Impossible pour le moment. Réessaie dans un instant.', 'Not possible right now. Try again in a moment.', 'No es posible ahora. Inténtalo de nuevo en un momento.', 'Gerade nicht möglich. Versuch es gleich noch einmal.', 'Não é possível agora. Tenta daqui a pouco.', 'Non è possibile ora. Riprova tra poco.'],
  claim: ['Récupérer +{n} Éclats', 'Claim +{n} Éclats', 'Recoger +{n} Éclats', '+{n} Éclats abholen', 'Receber +{n} Éclats', 'Ritira +{n} Éclats'],
  chip: ['FRONT+ · Récupérer +{n} Éclats', 'FRONT+ · Claim +{n} Éclats', 'FRONT+ · Recoger +{n} Éclats', 'FRONT+ · +{n} Éclats abholen', 'FRONT+ · Receber +{n} Éclats', 'FRONT+ · Ritira +{n} Éclats'],
  got: ['+{n} Éclats FRONT+', '+{n} FRONT+ Éclats', '+{n} Éclats FRONT+', '+{n} FRONT+-Éclats', '+{n} Éclats FRONT+', '+{n} Éclats FRONT+'],
  claimed: ['Éclats du jour récupérés. Reviens demain.', 'Today’s Éclats claimed. Come back tomorrow.', 'Éclats de hoy recogidos. Vuelve mañana.', 'Heutige Éclats abgeholt. Komm morgen wieder.', 'Éclats de hoje recebidos. Volta amanhã.', 'Éclats di oggi ritirati. Torna domani.'],
  day: ['Jour {d} sur {n} · {got} Éclats reçus ce mois-ci', 'Day {d} of {n} · {got} Éclats received this month', 'Día {d} de {n} · {got} Éclats recibidos este mes', 'Tag {d} von {n} · {got} Éclats diesen Monat erhalten', 'Dia {d} de {n} · {got} Éclats recebidos este mês', 'Giorno {d} di {n} · {got} Éclats ricevuti questo mese'],
  months: ['Mois payés', 'Months paid', 'Meses pagados', 'Bezahlte Monate', 'Meses pagos', 'Mesi pagati'],
  month: ['{m} · {price} · +{n} Éclats', '{m} · {price} · +{n} Éclats', '{m} · {price} · +{n} Éclats', '{m} · {price} · +{n} Éclats', '{m} · {price} · +{n} Éclats', '{m} · {price} · +{n} Éclats'],
  refund: ['remboursé', 'refunded', 'reembolsado', 'erstattet', 'reembolsado', 'rimborsato'],
  dispute: ['contesté', 'disputed', 'disputado', 'angefochten', 'contestado', 'contestato'],
  test: ['test', 'test', 'prueba', 'Test', 'teste', 'test'],
  camo: ['Camouflage : {name}', 'Camo: {name}', 'Camuflaje: {name}', 'Tarnung: {name}', 'Camuflagem: {name}', 'Mimetica: {name}'],
};
const CSS = `
.fzp-badge{display:inline-flex;align-items:center;flex:none;margin-left:4px;padding:1px 7px 1px 6px;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:.08em;line-height:1.35;color:#17140a;background:linear-gradient(90deg,#fff0b8,#ffb52e);clip-path:polygon(4px 0,100% 0,calc(100% - 4px) 100%,0 100%);vertical-align:middle;white-space:nowrap;text-transform:uppercase}
.fzf-table .fzp-badge{margin-left:8px}
.fzacc-idt .fzp-badge{font-size:14px;padding:2px 9px 2px 8px}
.fzp-chip{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;margin:0 0 0 12px;background:linear-gradient(90deg,rgba(255,240,184,.18),rgba(255,181,46,.14));border:1px solid #ffb52e;color:#ffd27a;font-family:inherit;font-weight:800;font-size:14px;line-height:1;letter-spacing:.04em;cursor:pointer}
.fzp-chip:hover,.fzp-chip:focus-visible{background:rgba(255,181,46,.3);outline:none;box-shadow:0 0 0 2px #f4ecd8}
.fzp-chip[disabled]{opacity:.6;cursor:progress}
#fzp-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:61;max-width:min(560px,calc(100vw - 32px));padding:14px 20px;border:1px solid rgba(201,185,143,.3);border-left:4px solid #ffb52e;background:linear-gradient(180deg,#191c14,#12140e);color:#f4ecd8;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-size:20px;font-weight:700;letter-spacing:.03em;line-height:1.25;box-shadow:0 10px 30px rgba(0,0,0,.5)}
#fzp-toast.is-err{border-left-color:#e0492f}
.fzp-acc{display:grid;gap:9px;padding:12px 14px;border:1px solid rgba(255,181,46,.45);border-left:4px solid #ffb52e;background:linear-gradient(100deg,rgba(255,181,46,.1),rgba(255,181,46,.02) 70%),rgba(255,255,255,.02)}
.fzp-acc.is-off{border-color:rgba(201,185,143,.22);border-left-color:rgba(201,185,143,.45);background:rgba(255,255,255,.02)}
.fzp-acc h3{display:flex;align-items:center;gap:8px}
.fzp-state{margin:0;font-size:21px;font-weight:800;letter-spacing:.03em;color:#f4ecd8}
.fzp-state.is-cancel{color:#ffd27a}.fzp-state.is-bad{color:#ff8a72}
.fzp-sub{margin:0;font-size:16px;line-height:1.3;color:#a5a18a}
.fzp-perks{margin:0;font-size:16px;font-weight:600;line-height:1.3;color:#d8c9a3}
.fzp-row{display:flex;flex-wrap:wrap;gap:8px}
.fzp-btn{min-height:46px;padding:0 16px;font:inherit;font-size:17px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;border:1px solid rgba(201,185,143,.4);background:rgba(255,255,255,.04);color:#e6dcc0}
.fzp-btn:hover,.fzp-btn:focus-visible{border-color:#f0ae2e;color:#fff6e0;outline:2px solid #f0ae2e;outline-offset:2px}
.fzp-btn.is-go{background:#ffb52e;border-color:#ffb52e;color:#17140a}.fzp-btn.is-go:hover,.fzp-btn.is-go:focus-visible{background:#ffc94f}
.fzp-btn.is-danger{border-color:rgba(224,73,47,.7);color:#ffb3a3}.fzp-btn.is-danger:hover,.fzp-btn.is-danger:focus-visible{background:rgba(224,73,47,.16);outline-color:#e0492f}
.fzp-btn[disabled]{opacity:.55;cursor:progress}
.fzp-ask{display:grid;gap:8px;padding:10px 12px;border:1px solid rgba(224,73,47,.55);background:rgba(224,73,47,.08)}
.fzp-ask p{margin:0;font-size:17px;font-weight:600;line-height:1.3;color:#f4ecd8}
.fzp-msg{margin:0;font-size:16px;font-weight:700;color:#9fd26a}.fzp-msg.is-err{color:#ff8a72}
.fzp-months{display:grid;gap:4px;margin:0;padding:0;list-style:none}
.fzp-months li{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 10px;padding:6px 10px;font-size:16px;background:rgba(255,255,255,.03);border:1px solid rgba(201,185,143,.12);color:#d8c9a3}
.fzp-months li small{color:#a5a18a;font-size:14px}.fzp-months em{font-style:normal;color:#8fb8d8;margin-left:6px}.fzp-months .is-rev{color:#ff8a72}
@media (max-width:560px){.fzp-chip{margin:8px 0 0;font-size:13.5px}.fzp-state{font-size:19px}.fzp-btn{flex:1 1 100%}}
`;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const readAcc = () => { try { const o = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); return isObj(o) ? o : {}; } catch { return {}; } };
const signedIn = () => !!readAcc().tok;
let I18N = null, ACC = null, cssDone = false;
const lang = () => (I18N && I18N.lang) || (typeof document !== 'undefined' && document.documentElement.lang) || 'fr';
const li = lg => Math.max(0, LANGS.indexOf(lg || lang()));
/** Text of a key in a language, {x} parameters filled. */
export function T(k, p, lg) { let s = (TX[k] && (TX[k][li(lg)] ?? TX[k][0])) || k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; }
const fmtDate = (t, lg) => { try { return new Date(t).toLocaleDateString(LOCALES[li(lg)], { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return new Date(t).toISOString().slice(0, 10); } };
const fmtEuro = (c, lg) => { try { return new Intl.NumberFormat(LOCALES[li(lg)], { style: 'currency', currency: 'EUR' }).format(c / 100).replace(/[  ]/g, ' '); } catch { return (c / 100).toFixed(2) + ' €'; } };
const fmtNum = (n, lg) => { try { return Number(n).toLocaleString(LOCALES[li(lg)]).replace(/[  ]/g, ' '); } catch { return String(n); } };
function injectCss() { if (cssDone || typeof document === 'undefined') return; cssDone = true; const s = document.createElement('style'); s.id = 'fzp-css'; s.textContent = CSS; document.head.append(s); }
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  if (props) for (const k of Object.keys(props)) { const v = props[k]; if (v === null || v === undefined || v === false) continue; if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const badge = () => el('span', { class: 'fzp-badge', 'data-plus': '1', title: 'FRONT+' }, 'FRONT+');

/* ---------- the camos: registered for everyone, at once ---------- */
try { if (CAMO) registerFinishes(CAMO.defs(Date.now())); } catch (e) { console.warn('[plus] camos', e); }

/* ---------- the account's FRONT+ (the server wallet's view: eclats-wallet.js) ---------- */
const wallet = () => { const W = globalThis.FZWallet; return W && W.mode === 'server' && signedIn() ? W : null; };
/** The server's view ({ available, active, until, cancel, canClaim, … }) for the signed-in account, or null (guest, older server, not known yet). */
export function status() { const W = wallet(), p = W && W.plus; return isObj(p) ? p : null; }
const subs = new Set();
const emit = () => subs.forEach(f => { try { f(status()); } catch (e) { console.warn('[plus] listener', e); } });
let hooked = null;
function hookWallet() { const W = globalThis.FZWallet; if (!W || hooked === W || typeof W.on !== 'function') return; hooked = W; W.on(() => emit()); }
async function syncOf(ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = ACC && ACC.sync; if (s && typeof s.call === 'function') return s; await new Promise(r => setTimeout(r, 150)); } return null; }
/** Today's +20 Éclats (server: POST /api/pay/earn src plus). -> { ok, add } | { ok: false, reason } */
export async function claim() { const W = wallet(); if (!W) return { ok: false, reason: 'auth' }; const r = await W.earn('plus'); emit(); return r; }
/** « Résilier FRONT+ » (on) / « Réactiver » (off). -> { ok, plus } | { ok: false, reason } */
async function setCancel(on, sync) {
  const s = sync || await syncOf(); if (!s) return { ok: false, reason: 'offline' };
  const r = await s.call('POST', on ? '/api/pay/plus/cancel' : '/api/pay/plus/resume', {});
  if (r.status === 200 && r.j && r.j.ok) { const W = wallet(); if (W) { try { await W.refresh(); } catch { /* the next refresh */ } } emit(); return { ok: true, plus: r.j.plus || null }; }
  return { ok: false, reason: (r.j && r.j.err) || (r.status === 0 ? 'offline' : 'server') };
}
/** +10 % of a match's XP while FRONT+ is active (game.js). -> the bonus (0 when not active) */
export function xpBonus(xp) { const p = status(); const n = Math.max(0, Math.floor(+xp || 0)); return p && p.active ? Math.floor(n * (Number.isFinite(p.xp) ? p.xp : 10) / 100) : 0; }

let toastT = 0;
function toast(text, bad) {
  injectCss(); clearTimeout(toastT);
  let t = document.getElementById('fzp-toast');
  if (!t) { t = el('div', { id: 'fzp-toast', role: 'status', 'aria-live': 'polite', 'data-fid': 'plus:toast' }); document.body.append(t); }
  t.className = bad ? 'is-err' : ''; t.textContent = text;
  toastT = setTimeout(() => { try { t.remove(); } catch { /* gone */ } }, 6000);
}

/* ---------- « Mon compte » (account-panel.js): the FRONT+ section ---------- */
/** sec: an empty <section class="fzacc-sec">; deps: { sync, i18n }. Removed when the account never had FRONT+. */
export async function accountSection(sec, deps = {}) {
  injectCss(); if (deps.i18n) I18N = deps.i18n;
  const sync = deps.sync || (ACC && ACC.sync);
  sec.hidden = true;
  let p = null;
  try {
    const W = wallet();
    if (W) { await W.refresh(); p = W.plus; }
    else if (sync && typeof sync.call === 'function') { const r = await sync.call('GET', '/api/pay/wallet'); p = r.status === 200 && isObj(r.j) ? r.j.plus : null; }
  } catch { p = null; }
  if (!sec.isConnected) return;
  if (!isObj(p) || !p.sub) { sec.remove(); return; }
  let asking = false, msg = '', msgBad = false, busy = false;
  const draw = () => {
    const lg = lang(), d = fmtDate(p.until, lg), price = fmtEuro(p.cents || 499, lg), running = p.st !== 'canceled';
    sec.hidden = false; sec.className = 'fzacc-sec fzp-acc' + (p.active ? '' : ' is-off'); sec.setAttribute('data-fid', 'acct:plus');
    const kids = [el('h3', null, 'FRONT+', p.active ? badge() : null)];
    if (p.active) kids.push(el('p', { class: 'fzp-state' + (p.cancel ? ' is-cancel' : ''), 'data-fid': 'acct:plus-state', text: T(p.cancel ? 'cancelled' : 'active', { d }) }));
    else if (p.fail) kids.push(el('p', { class: 'fzp-state is-bad', 'data-fid': 'acct:plus-state', text: T('pastDue') }));
    else kids.push(el('p', { class: 'fzp-state', 'data-fid': 'acct:plus-state', text: T('ended') }));
    if (p.active && running) kids.push(el('p', { class: 'fzp-sub', 'data-fid': 'acct:plus-renew', text: p.cancel ? T('stops', { d }) : T('renews', { d, price }) }));
    if (p.active) kids.push(el('p', { class: 'fzp-perks', text: T('perks', { n: p.daily || 20, xp: p.xp || 10 }) }));
    if (p.active && p.inWin) kids.push(el('p', { class: 'fzp-sub', 'data-fid': 'acct:plus-day', text: T('day', { d: p.day, n: p.days || 30, got: fmtNum(p.got || 0, lg) }) }));
    const row = el('div', { class: 'fzp-row' });
    if (p.canClaim) row.append(el('button', { type: 'button', class: 'fzp-btn is-go', 'data-fid': 'acct:plus-claim', disabled: busy, text: T('claim', { n: p.daily || 20 }), onclick: async () => { busy = true; draw(); const r = await claim(); busy = false; if (r.ok) { p = status() || p; msg = T('got', { n: r.add || p.daily || 20 }); msgBad = false; } else { msg = T('err'); msgBad = true; } if (sec.isConnected) draw(); } }));
    if (p.active && running && !p.cancel && !asking) row.append(el('button', { type: 'button', class: 'fzp-btn', 'data-fid': 'acct:plus-cancel', text: T('cancel'), onclick: () => { asking = true; msg = ''; draw(); sec.querySelector('[data-fid="acct:plus-keep"]')?.focus(); } }));
    if (p.active && running && p.cancel) row.append(el('button', { type: 'button', class: 'fzp-btn is-go', 'data-fid': 'acct:plus-resume', disabled: busy, text: T('resume'), onclick: async () => { busy = true; draw(); const r = await setCancel(false, sync); busy = false; if (r.ok && r.plus) { p = r.plus; msg = T('resumed', { d: fmtDate(p.until, lang()) }); msgBad = false; } else { msg = T('err'); msgBad = true; } if (sec.isConnected) draw(); } }));
    if (row.childElementCount) kids.push(row);
    if (asking) kids.push(el('div', { class: 'fzp-ask', role: 'group', 'data-fid': 'acct:plus-ask' }, el('p', { text: T('cancelQ', { d }) }),
      el('div', { class: 'fzp-row' },
        el('button', { type: 'button', class: 'fzp-btn is-danger', 'data-fid': 'acct:plus-cancel-yes', disabled: busy, text: T('cancelYes'), onclick: async () => { busy = true; draw(); const r = await setCancel(true, sync); busy = false; asking = false; if (r.ok && r.plus) { p = r.plus; msg = T('done', { d: fmtDate(p.until, lang()) }); msgBad = false; } else { msg = T('err'); msgBad = true; } if (sec.isConnected) { draw(); sec.querySelector('[data-fid="acct:plus-resume"]')?.focus(); } } }),
        el('button', { type: 'button', class: 'fzp-btn', 'data-fid': 'acct:plus-keep', text: T('keep'), onclick: () => { asking = false; draw(); sec.querySelector('[data-fid="acct:plus-cancel"]')?.focus(); } }))));
    if (msg) kids.push(el('p', { class: 'fzp-msg' + (msgBad ? ' is-err' : ''), role: 'status', 'data-fid': 'acct:plus-msg', text: msg }));
    const hist = Array.isArray(p.hist) ? p.hist.filter(isObj) : [];
    if (hist.length) {
      const ul = el('ul', { class: 'fzp-months', 'aria-label': T('months'), 'data-fid': 'acct:plus-months' });
      for (const h of hist.slice().reverse()) {
        const m = CAMO && h.camo ? CAMO.monthName(h.camo, lg) : fmtDate(h.at, lg);
        ul.append(el('li', null, el('span', null, T('month', { m, price: fmtEuro(h.cents || 0, lg), n: fmtNum((h.ec | 0) + (h.d | 0), lg) }), h.test ? el('em', { text: T('test') }) : null, h.rev ? el('em', { class: 'is-rev', text: T(h.rev === 'refund' ? 'refund' : 'dispute') }) : null),
          h.camo && CAMO ? el('small', { text: T('camo', { name: CAMO.name(h.camo, lg) }) }) : null));
      }
      kids.push(el('h3', null, T('months')), ul);
    }
    sec.replaceChildren(...kids);
  };
  draw();
  const off = (() => { hookWallet(); const f = s => { if (!sec.isConnected) { subs.delete(f); return; } if (isObj(s) && s.sub && !busy) { p = s; draw(); } }; subs.add(f); return () => subs.delete(f); })();
  return { redraw: draw, off };
}

/* ---------- install: badge painter, home chip, FZPlus ---------- */
let inst = null;
/** deps: { acc (account-ui.js: base, sync), engine, i18n, menuRoot } */
export function install(deps = {}) {
  if (inst) return inst;
  ACC = deps.acc || null; I18N = deps.i18n || null;
  injectCss();
  const engine = deps.engine || null, menuRoot = deps.menuRoot || document.body;
  const base = () => (ACC && ACC.base) || '';
  const cache = new Map();       // lower-case pseudo -> { on: true | false | undefined (asked), at }
  let pend = new Set(), pendT = 0;
  function lookup() {
    pendT = 0; const names = [...pend].slice(0, 24); pend = new Set([...pend].slice(24)); if (!names.length || !base()) return;
    for (const n of names) cache.set(n.toLowerCase(), { on: undefined, at: Date.now() });
    fetch(base() + '/api/pay/plus/who?p=' + names.map(encodeURIComponent).join(','), { credentials: 'omit', cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => {
      const got = j && isObj(j.pl) ? j.pl : {}, low = new Set(Object.keys(got).map(k => k.toLowerCase()));
      for (const n of names) cache.set(n.toLowerCase(), { on: low.has(n.toLowerCase()), at: Date.now() });
      schedule();
    }).catch(() => { for (const n of names) cache.set(n.toLowerCase(), { on: false, at: Date.now() - 240e3 }); });
    if (pend.size) pendT = setTimeout(lookup, 400);
  }
  const want = name => {
    if (!PSEUDO.test(name)) return false;       // guests (« ~name »), bots
    const k = name.toLowerCase(), c = cache.get(k);
    if (c && (c.on !== undefined || Date.now() - c.at < 5000) && Date.now() - c.at < 300e3) return !!c.on;
    pend.add(name); if (!pendT) pendT = setTimeout(lookup, 350); return c ? !!c.on : false;
  };
  const mine = () => { const p = status(); return !!(p && p.active); };
  const myName = () => { const a = readAcc(); return a.tok && a.pseudo ? String(a.pseudo).toLowerCase() : ''; };
  /** The badge in `host` (its own child, never inside the name element: avatars.js and front-titles.js read the name's text). */
  function put(host, on, after) {
    if (!host) return;
    const cur = host.querySelector(':scope>.fzp-badge');
    if (!on) { if (cur) cur.remove(); return; }
    if (cur) return;
    if (after) { let a = after; while (a.nextElementSibling && a.nextElementSibling.classList.contains('fzt-tag')) a = a.nextElementSibling; a.after(badge()); } else host.append(badge());
  }
  function chip() {
    const hello = menuRoot.querySelector('.fzm-play-head .fzh-hello'), cur = document.querySelector('.fzp-chip');
    const p = status(), show = !!(hello && p && p.canClaim);
    if (!show) { if (cur) cur.remove(); return; }
    if (cur && cur.parentElement === hello) return;
    if (cur) cur.remove();
    const b = el('button', { type: 'button', class: 'fzp-chip', 'data-fid': 'plus:home-claim', text: T('chip', { n: p.daily || 20 }), onclick: async () => {
      b.disabled = true; const r = await claim();
      if (r.ok) toast(T('got', { n: r.add || p.daily || 20 })); else { b.disabled = false; toast(r.reason === 'claimed' ? T('claimed') : T('err'), r.reason !== 'claimed'); }
      schedule();
    } });
    hello.append(b);
  }
  function paint() {
    if (engine && engine.running) return;
    const me = myName();
    const root = menuRoot.querySelector('.fzm') || menuRoot;
    for (const n of root.querySelectorAll('.fzm-player:not(.is-bot) .fzm-player-name')) {       // lobby (menu.js)
      const row = n.closest('.fzm-player'), name = String(n.textContent || '').trim(), you = row.classList.contains('is-you') && !!me;
      put(n.parentElement, you ? mine() : want(name), n);
    }
    for (const td of document.querySelectorAll('#fz-flow .fzf-table tbody tr td:nth-child(2)')) {       // end-of-match scoreboard (match-flow.js)
      let name = ''; for (const c of td.childNodes) if (c.nodeType === 3) name += c.nodeValue; name = name.trim();
      const you = td.parentElement.classList.contains('is-me') && !!me;
      put(td, you ? mine() : name ? want(name) : false);
    }
    const acct = document.querySelector('[data-fid="acct:name"]');       // « Mon compte » (account-panel.js)
    if (acct) put(acct.parentElement, mine(), acct);
    try { chip(); } catch (e) { console.warn('[plus] chip', e); }
  }
  let queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch (e) { console.warn('[plus]', e); } }); }
  const mo = new MutationObserver(() => schedule());
  const on = () => { try { mo.observe(document.body, { childList: true, subtree: true }); } catch { /* no body yet */ } schedule(); };
  const off = () => mo.disconnect();
  on();
  if (engine && engine.on) { engine.on('matchStart', off); for (const ev of ['matchEnd', 'quit', 'fatal']) engine.on(ev, () => { on(); setTimeout(schedule, 300); }); }
  subs.add(() => schedule());
  const poll = setInterval(() => { hookWallet(); if (!document.hidden && !(engine && engine.running)) schedule(); }, 4000);
  hookWallet();
  try { if (I18N && I18N.on) I18N.on('change', () => { document.querySelector('.fzp-chip')?.remove(); schedule(); }); } catch { /* optional */ }
  inst = { status, claim, cancel: () => setCancel(true), resume: () => setCancel(false), xpBonus, on: fn => { subs.add(fn); return () => subs.delete(fn); }, paint: schedule, camoName: (id, lg) => (CAMO ? CAMO.name(id, lg || lang()) : id), stop: () => { clearInterval(poll); off(); } };
  try { globalThis.FZPlus = inst; } catch { /* the page still works without it */ }
  return inst;
}
