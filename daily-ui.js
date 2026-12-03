// [eco] FRONT ZÉRO — the 7-day login streak card of the home hub. A small closable card (never a blocking dialog: no backdrop, the menu
// stays usable behind it), opened by itself once a day, and a chip on the hub to open it again while today's reward is not taken.
// Logic and state: economy.js (profile.data.eco). Keyboard: the button is focused, Échap closes, Tab walks the two buttons. Touch: 44 px targets.
import { loginStatus, claimLogin, markShown, ECO } from './economy.js?v=rc10.5';
import * as EC from './eclats.js?v=rc10.5';       // [eclats] day 7 also gives Éclats
import { boostLeft, PAY } from './payout.js?v=rc10.5';       // [eco2] new-recruit boost
import * as OF from './eclats-offers.js?v=rc10.5';       // [eclats] FRONT+ daily claim, shown here too while it is waiting

const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {       // fr, en, es, de, pt, it
  title: ['Série de connexion', 'Login streak', 'Racha de conexión', 'Login-Serie', 'Sequência de ligação', 'Serie di accessi'],
  day: ['Jour {n}', 'Day {n}', 'Día {n}', 'Tag {n}', 'Dia {n}', 'Giorno {n}'],
  sub: ['Jour {n} sur 7 · reviens chaque jour, le jour 7 paie 480 ₡.', 'Day {n} of 7 · come back every day, day 7 pays 480 ₡.', 'Día {n} de 7 · vuelve cada día, el día 7 paga 480 ₡.', 'Tag {n} von 7 · komm jeden Tag, Tag 7 zahlt 480 ₡.', 'Dia {n} de 7 · volta todos os dias, o dia 7 paga 480 ₡.', 'Giorno {n} di 7 · torna ogni giorno, il giorno 7 paga 480 ₡.'],
  claim: ['Récupérer +{n} ₡', 'Claim +{n} ₡', 'Recoger +{n} ₡', '+{n} ₡ abholen', 'Receber +{n} ₡', 'Ritira +{n} ₡'],
  got: ['+{n} ₡ récupérés', '+{n} ₡ claimed', '+{n} ₡ recogidos', '+{n} ₡ abgeholt', '+{n} ₡ recebidos', '+{n} ₡ ritirati'],
  back: ['Reviens demain : +{n} ₡', 'Come back tomorrow: +{n} ₡', 'Vuelve mañana: +{n} ₡', 'Komm morgen wieder: +{n} ₡', 'Volta amanhã: +{n} ₡', 'Torna domani: +{n} ₡'],
  close: ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Fechar', 'Chiudi'],
  chip: ['Série {n}/7 · Récupérer', 'Streak {n}/7 · Claim', 'Racha {n}/7 · Recoger', 'Serie {n}/7 · Abholen', 'Sequência {n}/7 · Receber', 'Serie {n}/7 · Ritira'],
  taken: ['récupéré', 'claimed', 'recogido', 'abgeholt', 'recebido', 'ritirato'],
  boost: ['Nouvelle recrue : tes {n} prochaines parties paient ×2 (×1 hors ligne).', 'New recruit: your next {n} matches pay ×2 (×1 offline).', 'Recluta nueva: tus próximas {n} partidas pagan ×2 (×1 sin conexión).', 'Neuer Rekrut: deine nächsten {n} Matches zahlen ×2 (×1 offline).', 'Recruta novo: as tuas próximas {n} partidas pagam ×2 (×1 offline).', 'Nuova recluta: le prossime {n} partite pagano ×2 (×1 offline).'],
  today: ['aujourd’hui', 'today', 'hoy', 'heute', 'hoje', 'oggi'],
};
const CSS = `
.fzd-card{position:fixed;right:clamp(12px,2vw,28px);bottom:clamp(12px,2vw,28px);z-index:40;width:min(388px,calc(100vw - 24px));box-sizing:border-box;padding:14px 14px 12px;background:rgba(20,22,15,.96);border:1px solid var(--line-2,rgba(201,185,143,.38));border-top:3px solid var(--amber,#e8a628);color:var(--white,#f4ecd8);font-family:inherit;font-weight:600;font-size:15px;line-height:1.35;box-shadow:0 10px 36px rgba(0,0,0,.55);display:grid;gap:10px;max-height:calc(100vh - 24px);overflow:auto}
.fzd-card[hidden]{display:none}
.fzd-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.fzd-head b{display:block;font-size:17px;letter-spacing:.04em;text-transform:uppercase;color:var(--amber-2,#ffc041)}
.fzd-head small{display:block;margin-top:2px;font-size:13.5px;font-weight:500;color:var(--dim,#a5a18a)}
.fzd-x{flex:none;width:44px;height:44px;margin:-8px -8px 0 0;display:grid;place-items:center;background:none;border:0;color:var(--sand,#d8c9a3);font-size:22px;line-height:1;cursor:pointer}
.fzd-x:hover,.fzd-x:focus-visible{color:var(--white,#f4ecd8);outline:2px solid var(--amber,#e8a628);outline-offset:-4px}
.fzd-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin:0;padding:0;list-style:none}
.fzd-day{display:grid;gap:2px;justify-items:center;padding:7px 2px 6px;background:rgba(14,15,12,.75);border:1px solid var(--line,rgba(201,185,143,.18));text-align:center;font-variant-numeric:tabular-nums}
.fzd-day small{font-size:11.5px;font-weight:600;color:var(--dim,#a5a18a);text-transform:uppercase}
.fzd-day b{font-size:15px;color:var(--sand,#d8c9a3)}
.fzd-day em{display:inline-flex;align-items:center;gap:2px;font-style:normal;font-size:11.5px;font-weight:700;color:var(--amber,#f0ae2e)}
.fzd-day.is-done{border-color:rgba(156,194,100,.5)}.fzd-day.is-done b{color:var(--green,#9cc264)}
.fzd-day.is-done b::after{content:" ✓";font-size:11px}
.fzd-day.is-today{border-color:var(--amber,#e8a628);background:rgba(232,166,40,.16);box-shadow:inset 0 0 0 1px var(--amber,#e8a628)}.fzd-day.is-today b{color:var(--amber-2,#ffc041)}
.fzd-day:last-child b{font-size:16px}
.fzd-go{min-height:46px;padding:0 14px;background:var(--amber,#e8a628);border:0;color:var(--ink,#181407);font-family:inherit;font-weight:800;font-size:16px;line-height:1;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}
.fzd-go:hover{background:var(--amber-2,#ffc041)}.fzd-go:focus-visible{outline:2px solid var(--white,#f4ecd8);outline-offset:2px}
.fzd-go[disabled]{background:rgba(201,185,143,.18);color:var(--sand,#d8c9a3);cursor:default}
.fzd-note{margin:0;font-size:14px;font-weight:600;color:var(--green,#9cc264);text-align:center}
.fzd-chip{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;margin:0 0 0 12px;background:rgba(232,166,40,.14);border:1px solid var(--amber,#e8a628);color:var(--amber-2,#ffc041);font-family:inherit;font-weight:700;font-size:14px;line-height:1;letter-spacing:.04em;cursor:pointer}
.fzd-chip:hover,.fzd-chip:focus-visible{background:rgba(232,166,40,.28);outline:none;box-shadow:0 0 0 2px var(--white,#f4ecd8)}
@media (max-width:560px){.fzd-card{left:12px;right:12px;bottom:12px;width:auto;padding:12px 10px 10px}.fzd-days{gap:3px}.fzd-day b{font-size:13.5px}.fzd-day small{font-size:10.5px}}
@media (max-height:460px){.fzd-card{bottom:8px;gap:7px;padding:10px 12px}.fzd-head small{display:none}.fzd-go{min-height:44px}}
@media (prefers-reduced-motion:no-preference){.fzd-card.is-new{animation:fzd-in .28s ease-out}@keyframes fzd-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}}
`;

export function createDaily({ profile, root, i18n, sfx, toast, visible, now = () => Date.now() }) {
  const lang = () => (i18n && i18n.lang) || 'fr', li = () => Math.max(0, LANGS.indexOf(lang()));
  const L = (k, p) => { let s = (TX[k] && (TX[k][li()] || TX[k][0])) || k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; };
  const nf = n => { try { return new Intl.NumberFormat(lang()).format(n); } catch { return String(n); } };
  if (!document.getElementById('fzd-style')) { const s = document.createElement('style'); s.id = 'fzd-style'; s.textContent = CSS; document.head.append(s); }
  const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); } for (const c of kids) if (c) e.append(c); return e; };
  const play = k => { try { sfx && sfx(k); } catch { /* optional */ } };
  let card = null, opener = null, gotNow = 0, gotEc = 0, watch = 0;

  function close(refocus, quiet) {
    if (!card) return; card.remove(); card = null; clearInterval(watch); if (!quiet) play('ui');
    document.dispatchEvent(new CustomEvent('fz-daily', { detail: 'closed' }));
    if (refocus && opener && opener.isConnected) { try { opener.focus(); } catch { /* gone */ } }
  }
  function draw() {
    if (!card) return;
    const s = loginStatus(profile, now()), shown = s.claimed ? s.day : s.day;
    card.textContent = '';
    const x = el('button', { type: 'button', class: 'fzd-x', 'data-fid': 'daily:close', 'aria-label': L('close'), title: L('close'), onclick: () => close(true), text: '×' });
    card.append(el('div', { class: 'fzd-head' }, el('div', null, el('b', { id: 'fzd-t', text: L('title') }), el('small', { text: `${L('sub', { n: shown })} ${EC.tx('streak7', lang(), { n: ECO.LOGIN_EC[6] })}` })), x));
    const days = el('ol', { class: 'fzd-days', 'aria-label': L('title') });
    ECO.LOGIN.forEach((cr, i) => {
      const n = i + 1, done = n <= s.done || (s.claimed && n <= s.day), today = !s.claimed && n === s.day;
      days.append(el('li', { class: `fzd-day${done ? ' is-done' : ''}${today ? ' is-today' : ''}`, 'aria-current': today ? 'date' : null, 'aria-label': `${L('day', { n })} : ${cr} ₡${done ? ' · ' + L('taken') : today ? ' · ' + L('today') : ''}` },
        el('small', { text: L('day', { n }) }), el('b', { text: nf(cr) }), ECO.LOGIN_EC[i] ? el('em', { 'aria-label': EC.amountText('eclats', ECO.LOGIN_EC[i], lang()) }, `+${ECO.LOGIN_EC[i]}`, EC.iconEl()) : null));
    });
    card.append(days);
    try { const bl = boostLeft(profile); if (bl > 0 && bl <= PAY.BOOST_N) card.append(el('p', { class: 'fzd-note', 'data-fid': 'daily:boost', text: L('boost', { n: bl }) })); } catch { /* optional */ }       // [eco2]
    // [eclats] FRONT+ (dev activation only while buying is disabled): the 40 Éclats of the day can be claimed from here too, once per calendar day
    try { const X = globalThis.FZPlus, sp = globalThis.FZWallet && globalThis.FZWallet.mode === 'server' && X ? X.status() : null; if (sp && sp.canClaim) card.append(el('button', { type: 'button', class: 'fzd-go fzd-plus', 'data-fid': 'daily:plus', text: EC.tx('plusDaily1', lang(), { n: sp.daily || OF.OFFERS.PLUS.daily }), onclick: e => { e.currentTarget.disabled = true; X.claim().then(r => { if (r.ok) { play('buy'); try { toast && toast(EC.tx('plusGot', lang(), { n: r.add })); } catch { /* optional */ } } draw(); }, () => draw()); } })); } catch { /* [front-plus] signed in: the SERVER's FRONT+ (plus-ui.js) */ }
    try { const pl = OF.plusStatus(profile, now()); if (pl.canClaim && !(globalThis.FZWallet && globalThis.FZWallet.mode === 'server')) card.append(el('button', { type: 'button', class: 'fzd-go fzd-plus', 'data-fid': 'daily:plus', text: EC.tx('plusDaily1', lang(), { n: OF.OFFERS.PLUS.daily }), onclick: () => { const r = OF.claimPlus(profile, now()); if (r.ok) { play('buy'); try { toast && toast(EC.tx('plusGot', lang(), { n: r.eclats })); } catch { /* optional */ } } draw(); } })); } catch { /* optional */ }
    if (s.claimed) {
      card.append(el('p', { class: 'fzd-note', role: 'status', text: gotNow ? `${L('got', { n: nf(gotNow) })}${gotEc ? ' · ' + EC.tx('gift', lang(), { n: nf(gotEc) }) : ''} · ${L('back', { n: nf(s.tomorrowReward) })}` : L('back', { n: nf(s.tomorrowReward) }) }));
    } else {
      const go = el('button', { type: 'button', class: 'fzd-go', 'data-fid': 'daily:claim', onclick: claim, text: L('claim', { n: nf(s.todayReward) }) + (ECO.LOGIN_EC[s.day - 1] ? ` · ${EC.amountText('eclats', ECO.LOGIN_EC[s.day - 1], lang())}` : '') });
      card.append(go);
    }
  }
  function claim() {
    const r = claimLogin(profile, now()); if (!r.ok) { draw(); return; }
    gotNow = r.credits; gotEc = r.eclats || 0; play('buy'); draw();
    try { toast && toast(L('got', { n: nf(r.credits) })); } catch { /* optional */ }
    const x = card && card.querySelector('[data-fid="daily:close"]'); if (x) x.focus();
    document.dispatchEvent(new CustomEvent('fz-daily', { detail: 'claimed' }));
  }
  function open(from, auto) {
    if (card) return card;
    opener = from || null; gotNow = 0; gotEc = 0;
    card = el('section', { class: 'fzd-card is-new', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'fzd-t', 'data-fid': 'daily:card',
      onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(true); } } });
    root.append(card); draw();
    clearInterval(watch); if (visible) watch = setInterval(() => { if (!visible()) close(false, true); }, 400);       // the card belongs to the hub: it goes when the player leaves it
    if (auto) markShown(profile, now());
    const go = card.querySelector('[data-fid="daily:claim"]'); if (go && !auto) go.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('fz-daily', { detail: 'open' }));
    return card;
  }
  return {
    /** Opens the card by itself, once per local day, while today's reward is not taken. Never steals the focus. */
    maybeShow() { try { const s = loginStatus(profile, now()); if (!s.claimed && !s.shownToday && !card) open(null, true); } catch (e) { console.warn('[daily]', e); } },
    open: from => open(from, false), close: () => close(false, true), get isOpen() { return !!card; },
    /** A chip for the hub: only while today's reward is not taken. */
    chip() {
      let s; try { s = loginStatus(profile, now()); } catch { return null; }
      if (s.claimed) return null;
      const b = el('button', { type: 'button', class: 'fzd-chip', 'data-fid': 'daily:chip', text: L('chip', { n: s.day }), onclick: () => { play('ui'); open(b, false); } });
      return b;
    },
    redraw: draw,
  };
}
