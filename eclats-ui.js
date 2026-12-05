// FRONT ZÉRO — « Obtenir des Éclats »: the packs screen. Opened by the « + » next to the Éclats balance (menu top bar, shop, season pass) and by every
// « pas assez d'Éclats » message. Loaded on demand (eclats.js openPacks), nothing here runs in a match.
// PAYMENT (eclats-pay.js + pay-server.js): a pack's buy button is live only when the server says this account may pay (GET /api/pay/wallet open:true:
// a Stripe key is set, and in test mode only for admin accounts). It then opens Stripe's own checkout page; otherwise it stays DISABLED (« Bientôt disponible »).
// Every number comes from eclats-offers.js (computed); the pictures from eclats-art.js.
// [front-plus] FRONT+ (4,99 € a month, plus-server.js): live when the server says so (GET /api/pay/wallet plus.available, and the account may pay):
// its own unticked consent box (subscription wording: monthly renewal, cancel from the game, the month started not refunded, withdrawal waived),
// then « S’abonner » opens Stripe (eclats-pay.js startPlus). Subscribed: « Actif jusqu’au … » (or « Résilié, actif jusqu’au … »), the 30-day strip
// and the daily +20 Éclats claim (server). Guests: « Connecte-toi pour t’abonner ». Otherwise « Bientôt disponible ». Cancelling: « Mon compte ».
// [paiement-reel] Before Stripe: an unticked, required box « J’accepte les CGV et je demande l’accès immédiat aux Éclats ; je renonce ainsi à mon droit
// de rétractation » (link to cgv.html); a Pay button pressed without it shows why and focuses the box; the server refuses checkout without it too.
// The CGV link also sits next to « Prix TTC ». Signed in, the balance shown is the server wallet's (eclats-wallet.js mirrors it into the save).
import { PACKS, tx, fmtNum, fmtEuro, iconEl, amountEl, balanceOf } from './eclats.js?v=rc10.10';
import { SPRITE, art } from './eclats-art.js?v=rc10.10';
import * as O from './eclats-offers.js?v=rc10.10';
import { payInfo, startCheckout, payText, cgvHref, startPlus, isSignedIn } from './eclats-pay.js?v=rc10.10';

const CSS = `
.fz-ecs{--bg:#0c0e0a;--pan:#151812;--pan2:#1c2018;--line:rgba(201,185,143,.17);--line2:rgba(201,185,143,.36);--sand:#d8c9a3;--dim:#a8a48d;--white:#f4ecd8;--amber:#f0ae2e;--green:#9fd26a;
position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;min-width:0;overflow-x:hidden;overflow-y:auto;background:radial-gradient(110% 80% at 50% 0,#2a2312 0,#14150e 46%,var(--bg) 100%);color:var(--sand);font:16px/1.3 'Barlow Condensed','Arial Narrow',Arial,sans-serif;-webkit-font-smoothing:antialiased}
.fz-ecs *{box-sizing:border-box}.fz-ecs button{font:inherit;color:inherit}.fz-ecs :focus-visible{outline:2px solid var(--amber);outline-offset:2px}
.fz-ecs-top{flex:none;display:flex;align-items:center;gap:14px 20px;padding:12px 22px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.fz-ecs-back{min-height:44px;padding:0 18px;background:var(--pan2);border:1px solid var(--line2);font-weight:700;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}.fz-ecs-back:hover{background:#2a2f24}
.fz-ecs-top h2{margin:0;font-size:29px;line-height:1;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--white)}
.fz-ecs-bal{display:flex;flex-direction:column;align-items:flex-end;margin-left:auto;line-height:1.05}.fz-ecs-bal small{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}.fz-ecs-bal b{display:flex;align-items:center;gap:6px;font-size:25px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums}
html.fzm-bar .fz-ecs-top .fz-ecs-bal{display:none}
.fz-ecs-main{flex:1;width:min(1100px,100%);margin:0 auto;padding:18px 22px 34px;min-width:0}
.fz-ecs-lead{margin:0 0 12px;max-width:66ch;font-size:18px;line-height:1.3;color:var(--sand)}
/* offer banners */
.fz-ecs-offers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}.fz-ecs-offers>*:only-child{grid-column:1/-1}
.fz-ecs-ban{position:relative;display:grid;gap:2px;min-width:0;padding:10px 14px 10px 16px;background:linear-gradient(100deg,rgba(240,174,46,.16),rgba(240,174,46,.04) 70%),#14150e;border:1px solid rgba(240,174,46,.38);border-left:4px solid var(--amber)}
.fz-ecs-ban.is-first{background:linear-gradient(100deg,rgba(159,210,106,.17),rgba(159,210,106,.03) 70%),#14150e;border-color:rgba(159,210,106,.4);border-left-color:var(--green)}
.fz-ecs-ban.is-off{background:#14150e;border-color:var(--line);border-left-color:rgba(240,174,46,.5)}
.fz-ecs-ban b{font-size:19px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--white);line-height:1.1}
.fz-ecs-ban span{font-size:16px;color:var(--sand);line-height:1.25}.fz-ecs-ban small{font-size:14px;color:var(--dim)}
.fz-ecs-timer{font-variant-numeric:tabular-nums;font-weight:800;font-size:21px;color:var(--amber);letter-spacing:.04em}
.fz-ecs-rate{margin:0 0 12px;font-size:15px;color:var(--dim)}
/* pack cards */
.fz-ecs-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:stretch}
.fz-ecs-pack{--ta:#d49a62;--tb:#5e3412;--ga:rgba(212,154,98,.0);position:relative;display:flex;flex-direction:column;min-width:0;padding:0 0 14px;border:2px solid transparent;
 background:linear-gradient(180deg,#1d1f15,#10120c) padding-box,linear-gradient(155deg,var(--ta),var(--tb) 55%,var(--ta)) border-box;box-shadow:0 8px 22px rgba(0,0,0,.45),0 0 26px var(--ga);transition:transform .2s ease,box-shadow .2s ease}
.fz-ecs-pack.t1{--ta:#e6ebef;--tb:#69717a;--ga:rgba(220,230,240,.05)}
.fz-ecs-pack.t2{--ta:#ffd77f;--tb:#8a5408;--ga:rgba(240,174,46,.14)}
.fz-ecs-pack.t3{--ta:#fff0b8;--tb:#ff8a1a;--ga:rgba(255,160,40,.26)}
.fz-ecs-pack:hover,.fz-ecs-pack:focus-visible{transform:translateY(-3px);box-shadow:0 12px 28px rgba(0,0,0,.5),0 0 34px var(--ga)}
.fz-ecs-flag{position:absolute;left:-2px;top:-2px;z-index:3;padding:3px 11px 3px 10px;background:var(--amber);color:#17140a;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.45)}
.fz-ecs-flag.is-best{background:linear-gradient(90deg,#fff0b8,#ffb52e)}
.fz-ecs-art{position:relative;aspect-ratio:240/170;overflow:hidden;background:radial-gradient(80% 90% at 50% 80%,rgba(212,154,98,.34),transparent 72%),linear-gradient(180deg,#171a10,#0c0e08)}
.t1>.fz-ecs-art{background:radial-gradient(80% 90% at 50% 80%,rgba(200,215,230,.28),transparent 72%),linear-gradient(180deg,#171a10,#0c0e08)}
.t2>.fz-ecs-art{background:radial-gradient(80% 90% at 50% 80%,rgba(240,174,46,.36),transparent 72%),linear-gradient(180deg,#1a190e,#0c0e08)}
.t3>.fz-ecs-art,.fz-ecs-plus>.fz-ecs-art{background:radial-gradient(80% 90% at 50% 70%,rgba(255,150,30,.46),transparent 74%),linear-gradient(180deg,#201607,#0c0e08)}
.fz-ecs-art::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;box-shadow:inset 0 0 38px rgba(0,0,0,.65);background:repeating-linear-gradient(0deg,rgba(0,0,0,.07) 0 1px,transparent 1px 3px)}
.fz-ecs-art::after{content:"";position:absolute;top:-10%;bottom:-10%;left:-60%;width:46%;z-index:2;pointer-events:none;background:linear-gradient(105deg,transparent 0,rgba(255,244,200,.0) 18%,rgba(255,244,200,.3) 50%,rgba(255,244,200,.0) 82%,transparent 100%);transform:translateX(0) skewX(-14deg);opacity:0}
.fz-ecs-pack:hover .fz-ecs-art::after,.fz-ecs-pack:focus-visible .fz-ecs-art::after,.fz-ecs-plus:hover .fz-ecs-art::after,.fz-ecs-plus:focus-visible .fz-ecs-art::after{animation:fz-shim 1.1s ease-out 1}
.fza{position:absolute;left:0;top:0;display:block;width:100%;height:100%}
.fz-ecs-rib{position:absolute;top:10px;right:-1px;z-index:3;padding:4px 10px 4px 16px;background:linear-gradient(90deg,#8fcf55,#bfe985);color:#10190a;font-size:16px;font-weight:800;letter-spacing:.03em;line-height:1.1;white-space:nowrap;clip-path:polygon(9px 0,100% 0,100% 100%,9px 100%,0 50%);filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}
.fz-ecs-info{display:flex;flex-direction:column;gap:3px;padding:8px 14px 0;flex:1}
.fz-ecs-amt{display:flex;align-items:center;gap:7px;font-size:38px;font-weight:800;line-height:1;color:var(--white);font-variant-numeric:tabular-nums}.fz-ecs-amt .fz-ec{font-size:.68em}
.fz-ecs-was{font-size:14px;color:var(--dim);text-decoration:line-through;text-decoration-color:rgba(168,164,141,.7);font-variant-numeric:tabular-nums;min-height:16px}.fz-ecs-was.is-none{visibility:hidden}
.fz-ecs-split{font-size:17px;font-weight:700;color:var(--sand);line-height:1.15;font-variant-numeric:tabular-nums}.fz-ecs-split em{font-style:normal;color:var(--green)}
.fz-ecs-chips{display:flex;flex-wrap:wrap;gap:4px;min-height:22px}
.fz-ecs-chip{display:inline-flex;align-items:center;min-height:22px;padding:0 7px;font-size:13px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;line-height:1;white-space:nowrap;color:var(--amber);border:1px solid rgba(240,174,46,.7);background:rgba(240,174,46,.1)}
.fz-ecs-chip.is-first{color:var(--green);border-color:rgba(159,210,106,.7);background:rgba(159,210,106,.1)}
.fz-ecs-val{font-size:14.5px;color:var(--dim);font-variant-numeric:tabular-nums}
.fz-ecs-price{margin:6px 0 0;font-size:28px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums;line-height:1}
.fz-ecs-buy{margin:8px 14px 0;min-height:46px;padding:0 12px;background:rgba(255,255,255,.04);border:1px dashed var(--line2);font-size:16px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--dim);cursor:not-allowed}
/* FRONT+ */
.fz-ecs-plus{--ta:#fff0b8;--tb:#b8730e;position:relative;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);margin:16px 0 0;border:2px solid transparent;min-width:0;
 background:linear-gradient(180deg,#1d1f15,#10120c) padding-box,linear-gradient(155deg,var(--ta),var(--tb) 55%,var(--ta)) border-box;box-shadow:0 10px 26px rgba(0,0,0,.5),0 0 34px rgba(255,160,40,.16)}
.fz-ecs-plus>.fz-ecs-art{aspect-ratio:auto;min-height:250px}
.fz-ecs-badge{position:absolute;left:-2px;top:-2px;z-index:3;display:inline-flex;align-items:center;gap:6px;padding:4px 14px 4px 11px;background:linear-gradient(90deg,#fff0b8,#ffb52e);color:#17140a;font-size:16px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;box-shadow:0 2px 6px rgba(0,0,0,.5)}
.fz-ecs-pbody{display:flex;flex-direction:column;gap:7px;padding:18px 22px 18px;min-width:0}
.fz-ecs-pbody h3{margin:0;font-size:30px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;line-height:1;color:var(--white)}.fz-ecs-pbody h3 small{display:block;margin-top:4px;font-size:15px;letter-spacing:.1em;color:var(--dim);font-weight:700}
.fz-ecs-list{margin:2px 0 0;padding:0;list-style:none;display:grid;gap:5px}
.fz-ecs-list li{position:relative;padding-left:22px;font-size:18px;line-height:1.2;color:var(--sand);font-variant-numeric:tabular-nums}
.fz-ecs-list li::before{content:"";position:absolute;left:3px;top:.38em;width:8px;height:8px;background:var(--amber);transform:rotate(45deg)}
.fz-ecs-list b{color:var(--white)}
.fz-ecs-ptotal{display:inline-flex;align-self:flex-start;align-items:center;gap:7px;margin-top:2px;padding:5px 12px;font-size:21px;font-weight:800;letter-spacing:.03em;color:#17140a;background:linear-gradient(90deg,#fff0b8,#ffb52e);font-variant-numeric:tabular-nums}
.fz-ecs-pvs{font-size:17px;font-weight:700;color:var(--green)}
.fz-ecs-prow{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;margin-top:4px}
.fz-ecs-pprice{font-size:34px;font-weight:800;line-height:1;color:var(--amber);font-variant-numeric:tabular-nums}
.fz-ecs-plus .fz-ecs-buy{margin:0;flex:1 1 200px;max-width:320px}
.fz-ecs-renew{font-size:15px;color:var(--dim)}
.fz-ecs-live{display:grid;gap:7px;margin-top:4px;padding:10px 12px;background:rgba(240,174,46,.09);border:1px solid rgba(240,174,46,.45)}
.fz-ecs-live b{font-size:19px;letter-spacing:.05em;text-transform:uppercase;color:var(--amber)}
.fz-ecs-days{display:grid;grid-template-columns:repeat(30,minmax(0,1fr));gap:2px;margin:0;padding:0;list-style:none}
.fz-ecs-days li{height:8px;background:rgba(201,185,143,.2)}.fz-ecs-days li.is-on{background:var(--amber)}.fz-ecs-days li.is-today{box-shadow:0 0 0 1px var(--white)}
.fz-ecs-claim{min-height:46px;padding:0 16px;background:var(--amber);border:0;color:#17140a;font-size:17px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}.fz-ecs-claim:hover{background:#ffc041}.fz-ecs-claim[disabled]{background:rgba(201,185,143,.16);color:var(--sand);cursor:default}
.fz-ecs-manage{font-size:14.5px;color:var(--dim)}.fz-ecs-pconsent{margin:4px 0 0}.fz-ecs-pmsg{margin:0}       /* [front-plus] */
.fz-ecs-fixed{margin:16px 0 0;font-size:15.5px;font-weight:600;color:var(--sand)}
.fz-ecs-note{margin:10px 0 0;padding:12px 16px;border-left:3px solid var(--amber);background:rgba(240,174,46,.08);font-size:17px;font-weight:600;color:var(--white)}
.fz-ecs-vat{margin:8px 2px 0;font-size:14px;color:var(--dim)}
.fz-ecs-vat a{color:var(--sand);text-decoration:underline;text-underline-offset:2px}.fz-ecs-vat a:hover,.fz-ecs-vat a:focus-visible{color:var(--white)}
/* [paiement-reel] the consent box before Stripe */
.fz-ecs-consent{margin:0 0 14px;padding:12px 14px;border:1px solid rgba(240,174,46,.55);border-left:4px solid var(--amber);background:linear-gradient(100deg,rgba(240,174,46,.12),rgba(240,174,46,.03) 70%),#14150e}
.fz-ecs-consent label{display:flex;align-items:flex-start;gap:12px;cursor:pointer;font-size:17px;font-weight:600;line-height:1.3;color:var(--white)}
.fz-ecs-consent input{flex:none;appearance:none;-webkit-appearance:none;width:26px;height:26px;margin:0;border:2px solid var(--amber);background:#0c0e0a;cursor:pointer;display:grid;place-content:center}
.fz-ecs-consent input::before{content:"";width:13px;height:7px;border-left:3px solid #17140a;border-bottom:3px solid #17140a;transform:translateY(-2px) rotate(-45deg);opacity:0}
.fz-ecs-consent input:checked{background:var(--amber)}.fz-ecs-consent input:checked::before{opacity:1}
.fz-ecs-consent input:focus-visible{outline:2px solid var(--white);outline-offset:3px}
.fz-ecs-consent a{color:var(--amber);text-decoration:underline;text-underline-offset:2px}.fz-ecs-consent a:hover,.fz-ecs-consent a:focus-visible{color:#ffd27a}
.fz-ecs-consent.is-need{border-color:#e0492f;border-left-color:#e0492f;background:linear-gradient(100deg,rgba(224,73,47,.16),rgba(224,73,47,.03) 70%),#14150e}
.fz-ecs-consent-e{margin:8px 0 0 38px;font-size:16px;font-weight:700;color:#ff8a72}
@media (max-width:560px){.fz-ecs-consent{padding:10px 12px}.fz-ecs-consent label{font-size:15.5px;gap:10px}.fz-ecs-consent-e{margin-left:36px;font-size:15px}}
@media (max-width:980px){.fz-ecs-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.fz-ecs-plus{grid-template-columns:minmax(0,1fr)}.fz-ecs-plus>.fz-ecs-art{min-height:0;aspect-ratio:240/110}}
@media (max-width:760px){.fz-ecs-offers{grid-template-columns:minmax(0,1fr)}}
@media (max-width:560px){.fz-ecs-top{padding:8px 14px;gap:6px 10px}.fz-ecs-top h2{font-size:22px;letter-spacing:.06em}.fz-ecs-bal b{font-size:21px}.fz-ecs-main{padding:12px 14px 26px}.fz-ecs-lead{font-size:16px;margin-bottom:10px}
 .fz-ecs-grid{grid-template-columns:minmax(0,1fr);gap:10px}
 .fz-ecs-pack{display:grid;grid-template-columns:minmax(0,45fr) minmax(0,55fr);align-content:start;padding:0 0 12px}.fz-ecs-pack>.fz-ecs-flag{position:static;grid-column:1/-1;justify-self:start;margin:-2px 0 0 -2px;font-size:12px;padding:2px 9px}
 .fz-ecs-pack>.fz-ecs-art{grid-column:1;grid-row:1/3;aspect-ratio:auto;min-height:158px;align-self:stretch}.fz-ecs-pack>.fz-ecs-info{grid-row:1}.fz-ecs-pack>.fz-ecs-buy{grid-row:2}
 .fz-ecs-pack.has-flag>.fz-ecs-art{grid-row:2/4}.fz-ecs-pack.has-flag>.fz-ecs-info{grid-row:2}.fz-ecs-pack.has-flag>.fz-ecs-buy{grid-row:3}
 .fz-ecs-rib{top:6px;font-size:13.5px;padding:3px 8px 3px 13px}
 .fz-ecs-info{grid-column:2;padding:8px 12px 0 12px;gap:2px}.fz-ecs-amt{font-size:32px}.fz-ecs-split{font-size:15.5px}.fz-ecs-price{margin-top:4px;font-size:26px}
 .fz-ecs-buy{grid-column:2;margin:8px 12px 0 12px;min-height:44px;font-size:15px}
 .fz-ecs-pbody{padding:14px 14px 16px}.fz-ecs-pbody h3{font-size:26px}.fz-ecs-list li{font-size:17px}.fz-ecs-ptotal{font-size:19px}.fz-ecs-pprice{font-size:30px}.fz-ecs-plus .fz-ecs-buy{max-width:none}
 .fz-ecs-ban b{font-size:17px}.fz-ecs-timer{font-size:19px}}
@keyframes fz-shim{from{transform:translateX(0) skewX(-14deg);opacity:1}to{transform:translateX(560%) skewX(-14deg);opacity:1}}
/* artwork motion (plain CSS, switched off for reduced motion) */
.fza-spin{transform-origin:var(--o);animation:fza-spin 90s linear infinite}.fza-rev{animation-direction:reverse;animation-duration:60s}
.fza-sway{transform-origin:var(--o);animation:fza-sway 11s ease-in-out infinite alternate}.fza-sway2{transform-origin:var(--o);animation:fza-sway 14s ease-in-out infinite alternate-reverse}
.fza-breathe{animation:fza-br 5.5s ease-in-out infinite}
.fza-p{opacity:.9;animation:fza-rise var(--t,5s) ease-out var(--d,0s) infinite backwards}
.fza-tw{animation:fza-tw 3.4s ease-in-out var(--d,0s) infinite}
.fza-bob{animation:fza-bob 5s ease-in-out infinite}
@keyframes fza-spin{to{transform:rotate(360deg)}}@keyframes fza-sway{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}@keyframes fza-br{0%,100%{opacity:.6}50%{opacity:1}}
@keyframes fza-rise{0%{transform:translateY(8px);opacity:0}20%{opacity:.95}100%{transform:translateY(-30px);opacity:0}}@keyframes fza-tw{0%,100%{transform:scale(.15);opacity:0}50%{transform:scale(1);opacity:1}}@keyframes fza-bob{50%{transform:translateY(-4px)}}
@media (prefers-reduced-motion:no-preference){.fz-ecs{animation:fz-ecs-in .18s ease-out}@keyframes fz-ecs-in{from{opacity:0}to{opacity:1}}}
@media (prefers-reduced-motion:reduce){.fz-ecs *,.fz-ecs *::after{animation:none!important;transition:none!important}}
.fz-ecs.is-rm *,.fz-ecs.is-rm *::after{animation:none!important;transition:none!important}
`;
let cssDone = false;
const injectCss = () => { if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.id = 'fz-ecs-css'; s.textContent = CSS; document.head.append(s); };
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  if (props) for (const k of Object.keys(props)) { const v = props[k]; if (v === null || v === undefined || v === false) continue; if (k === 'text') n.textContent = v; else if (k === 'html') n.innerHTML = v; else if (k === 'style') n.style.cssText = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const pad = n => String(n).padStart(2, '0');
let live = null;
/** deps: { profile, i18n, engine?, settings?, sfx?, onClose? }. One screen at a time. */
export async function openPacks(deps) {
  if (live) return live;
  injectCss();
  const { profile, i18n, onClose, settings } = deps, sfx = deps.sfx || (() => {}), lang = () => (i18n && i18n.lang) || 'fr';
  const now = () => Date.now();
  let closed = false, timerEl = null, sig = '', tick = 0;
  let pay = { open: false }, payWhy = isSignedIn() ? '' : 'guest';       // [boutique-raison] payWhy: why the buttons are closed ('' = still asking)       // server answer (eclats-pay.js payInfo): may this account pay, test or live, first purchase
  let payMsg = '';
  let consented = false, needConsent = false;       // [paiement-reel] the CGV box: unticked each time the screen opens
  let plusOk = false, plusNeed = false, plusMsg = '';       // [front-plus] the FRONT+ box (subscription wording): unticked each time the screen opens
  const srvPlus = () => { const W = globalThis.FZWallet; return W && W.mode === 'server' && W.plus && typeof W.plus === 'object' ? W.plus : pay.plus && typeof pay.plus === 'object' ? pay.plus : null; };
  const LOC = ['fr-FR', 'en-GB', 'es-ES', 'de-DE', 'pt-PT', 'it-IT'], fmtDay = t => { try { return new Date(t).toLocaleDateString(LOC[Math.max(0, ['fr', 'en', 'es', 'de', 'pt', 'it'].indexOf(lang()))], { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return new Date(t).toISOString().slice(0, 10); } };
  const root = el('div', { class: 'fz-ecs', role: 'dialog', 'aria-modal': 'true', 'aria-label': tx('title', lang()), 'data-fid': 'eclats:screen' });
  const balEl = el('div', { class: 'fz-ecs-bal', 'data-fid': 'eclats:balance' });
  const drawBal = () => balEl.replaceChildren(el('small', { text: tx('balance', lang()) }), el('b', null, amountEl('eclats', balanceOf(profile), lang())));
  const reduced = () => { try { return !!(settings && settings.get && settings.get('gameplay.reducedMotion')); } catch { return false; } };
  const applyMotion = () => root.classList.toggle('is-rm', reduced());
  const fmtT = ms => { const p = O.parts(ms); return `${p.d > 0 ? `${p.d} ${tx('dayU', lang())} ` : ''}${pad(p.h)}:${pad(p.m)}:${pad(p.s)}`; };
  const ctx = () => { const w = O.weekend(now()); return { first: pay.open && typeof pay.first === 'boolean' ? pay.first : O.isFirst(profile), weekend: w.on, w }; };
  const signature = () => { const c = ctx(), pl = O.plusStatus(profile, now()), sp = srvPlus(); return [c.first, c.weekend, pl.active, pl.canClaim, pl.claims, pl.ended, sp ? [sp.available, sp.active, sp.canClaim, sp.cancel, sp.claims, sp.until, sp.fail].join(',') : '-'].join('|'); };       // [front-plus] + the server's FRONT+
  const best = O.bestId();

  function pack(p, k, c) {
    const q = O.quote(p, c), lg = lang(), flagKey = p.tag || (p.id === best ? 'best' : null);
    const label = tx('packLabel', lg, { n: fmtNum(q.total, lg), price: fmtEuro(p.cents, lg) });
    const split = el('div', { class: 'fz-ecs-split', 'data-fid': `eclats:split:${p.id}` });
    if (q.offered > 0) { const t = tx('split', lg, { base: fmtNum(q.base, lg), gift: '' }).split(''); split.append(document.createTextNode(t[0]), el('em', { text: fmtNum(q.offered, lg) }), document.createTextNode(t[1] || '')); }
    else split.textContent = tx('splitNone', lg, { base: fmtNum(q.base, lg) });
    return el('article', { class: `fz-ecs-pack t${k}${flagKey ? ' is-hot has-flag' : ''}`, tabindex: '0', 'data-fid': `eclats:pack:${p.id}`, 'aria-label': label },
      flagKey ? el('span', { class: `fz-ecs-flag${flagKey === 'best' ? ' is-best' : ''}`, 'data-fid': `eclats:flag:${p.id}`, text: tx(flagKey, lg) }) : null,
      el('div', { class: 'fz-ecs-art', 'aria-hidden': 'true', style: 'position:relative;overflow:hidden;contain:paint;max-height:380px', html: art(k) }, q.pct > 0 ? el('span', { class: 'fz-ecs-rib', 'data-fid': `eclats:ribbon:${p.id}`, text: tx('ribbon', lg, { n: q.pct }) }) : null),
      el('div', { class: 'fz-ecs-info' },
        el('div', { class: 'fz-ecs-amt', 'data-fid': `eclats:total:${p.id}` }, fmtNum(q.total, lg), iconEl()),
        el('div', { class: `fz-ecs-was${q.total !== q.std ? '' : ' is-none'}` }, q.total !== q.std ? tx('was', lg, { n: fmtNum(q.std, lg) }) : ' '),
        split,
        el('div', { class: 'fz-ecs-chips' }, c.weekend ? el('span', { class: 'fz-ecs-chip', text: tx('wkTag', lg, { n: O.OFFERS.WEEKEND_POINTS }) }) : null, q.doubled ? el('span', { class: 'fz-ecs-chip is-first', 'data-fid': `eclats:first:${p.id}`, text: tx('firstTag', lg) }) : null),
        el('div', { class: 'fz-ecs-val', 'data-fid': `eclats:value:${p.id}`, text: tx('perEuro', lg, { n: fmtNum(q.perEuro, lg) }) }),
        el('div', { class: 'fz-ecs-price', 'data-fid': `eclats:price:${p.id}` }, fmtEuro(p.cents, lg))),
      buyBtn(p, lg));
  }
  /** [boutique-raison] the text of a closed button: a guest, an expired session or no answer from the server say so; « Bientôt disponible » only when the server really closed payment. */
  const soonKey = () => ({ '': 'soonWait', guest: 'soonGuest', auth: 'soonAuth', net: 'soonNet' })[payWhy] || 'soon';
  /** Live only when the server opened payment for this account; otherwise disabled « Bientôt disponible ». */
  function buyBtn(p, lg) {
    if (!pay.open) return el('button', { type: 'button', class: 'fz-ecs-buy', disabled: true, 'aria-disabled': 'true', 'data-fid': `eclats:buy:${p.id}`, 'data-why': payWhy || 'wait', text: tx(soonKey(), lg) });
    const label = payText('pay', lg, { price: fmtEuro(p.cents, lg) });
    return el('button', { type: 'button', class: 'fz-ecs-buy is-live', 'data-fid': `eclats:buy:${p.id}`, 'aria-describedby': 'fz-ecs-consent-t', text: label, onclick: async e => {
      const b = e.currentTarget; if (b.disabled) return;
      if (!consented) { needConsent = true; render(); dyn.querySelector('[data-fid="eclats:consent-box"]')?.focus(); return; }       // [paiement-reel] the box first: never Stripe without it
      b.disabled = true; b.textContent = payText('opening', lg); sfx('ui');
      const r = await startCheckout(p.id, true);
      if (!r.ok && !closed) { b.disabled = false; b.textContent = label; if (r.err === 'cgv') { consented = false; payMsg = payText('cgvOld', lang()); } else payMsg = payText('payErr', lang()); render(); }
    } });
  }
  /** [paiement-reel] The consent box (unticked, required) above the packs: CGV accepted, immediate access asked, withdrawal right waived (art. L221-28 13°). */
  function consentBox() {
    const lg = lang(), parts = payText('consent', lg).split('{cgv}');
    const box = el('input', { type: 'checkbox', id: 'fz-ecs-consent-c', 'data-fid': 'eclats:consent-box', 'aria-describedby': needConsent ? 'fz-ecs-consent-e' : null, onchange: e => { consented = !!e.currentTarget.checked; if (consented) needConsent = false; const w = e.currentTarget.closest('.fz-ecs-consent'); if (w) { w.classList.toggle('is-need', needConsent); const er = w.querySelector('.fz-ecs-consent-e'); if (er && !needConsent) er.remove(); } } });
    box.checked = consented;
    const link = el('a', { href: cgvHref(lg), target: '_blank', rel: 'noopener', 'data-fid': 'eclats:cgv', text: payText('cgv', lg) });
    return el('div', { class: `fz-ecs-consent${needConsent ? ' is-need' : ''}`, 'data-fid': 'eclats:consent' },
      el('label', { for: 'fz-ecs-consent-c' }, box, el('span', { id: 'fz-ecs-consent-t' }, parts[0] || '', link, parts[1] || '')),
      needConsent ? el('p', { class: 'fz-ecs-consent-e', id: 'fz-ecs-consent-e', role: 'alert', 'data-fid': 'eclats:consent-need', text: payText('consentNeed', lg) }) : null);
  }

  function banners(c) {
    const lg = lang(), out = [];
    if (c.weekend) {
      timerEl = el('span', { class: 'fz-ecs-timer', 'data-fid': 'eclats:wk-timer', text: fmtT(c.w.ends - now()) });
      out.push(el('div', { class: 'fz-ecs-ban', 'data-fid': 'eclats:weekend', 'data-on': '1' }, el('b', { text: tx('wkTitle', lg) }), el('span', { text: tx('wkOn', lg, { n: O.OFFERS.WEEKEND_POINTS }) }), el('span', null, tx('wkEnds', lg, { t: '' }), timerEl), el('small', { text: tx('wkRule', lg) })));
    } else {
      timerEl = el('span', { class: 'fz-ecs-timer', 'data-fid': 'eclats:wk-timer', text: fmtT(c.w.next - now()) });
      out.push(el('div', { class: 'fz-ecs-ban is-off', 'data-fid': 'eclats:weekend', 'data-on': '0' }, el('b', { text: tx('wkTitle', lg) }), el('span', { text: tx('wkNext', lg) }), el('span', null, tx('wkIn', lg, { t: '' }), timerEl), el('small', { text: tx('wkRule', lg) })));
    }
    if (c.first) out.push(el('div', { class: 'fz-ecs-ban is-first', 'data-fid': 'eclats:firstbanner' }, el('b', { text: tx('firstTitle', lg) }), el('span', { text: tx('firstSub', lg) })));
    return el('div', { class: 'fz-ecs-offers' }, out);
  }

  function plus() {
    const lg = lang(), P = O.OFFERS.PLUS, same = O.samePricePack(), guest = !isSignedIn(), sp = guest ? null : srvPlus();       // [front-plus] the server's FRONT+ for an account
    const st = guest ? O.plusStatus(profile, now()) : { active: false };       // a guest: only the dev month of __fz.devFrontPlus (local), as before
    const price = fmtEuro(sp && sp.cents > 0 ? sp.cents : P.cents, lg);
    let liveBox = null;
    if (sp && (sp.active || sp.fail)) {
      const days = sp.days || P.days;
      liveBox = el('div', { class: 'fz-ecs-live', 'data-fid': 'eclats:plus-live' },
        el('b', { text: tx('plusOn', lg) }),
        el('span', { 'data-fid': 'eclats:plus-until', text: sp.active ? payText(sp.cancel ? 'plusUntilC' : 'plusUntil', lg, { d: fmtDay(sp.until) }) : payText('plusPastDue', lg) }),
        sp.inWin ? el('span', { 'data-fid': 'eclats:plus-day', text: tx('plusDay', lg, { d: sp.day, n: days, got: fmtNum(sp.got || 0, lg) }) }) : null,
        sp.inWin ? el('ol', { class: 'fz-ecs-days', 'aria-hidden': 'true' }, Array.from({ length: days }, (_, i) => el('li', { class: i < sp.claims ? 'is-on' : i === sp.day - 1 ? 'is-today' : '' }))) : null,
        sp.active && sp.inWin ? (sp.canClaim ? el('button', { type: 'button', class: 'fz-ecs-claim', 'data-fid': 'eclats:plus-claim', onclick: claimPlus, text: tx('plusClaim', lg, { n: sp.daily || P.daily }) })
          : el('button', { type: 'button', class: 'fz-ecs-claim', disabled: true, 'data-fid': 'eclats:plus-claim', text: tx('plusClaimed', lg) })) : null,
        el('small', { class: 'fz-ecs-manage', 'data-fid': 'eclats:plus-manage', text: payText('plusManage', lg) }));
    } else if (st.active) liveBox = el('div', { class: 'fz-ecs-live', 'data-fid': 'eclats:plus-live' },
      el('b', { text: tx('plusOn', lg) }), el('span', { 'data-fid': 'eclats:plus-day', text: tx('plusDay', lg, { d: st.day, n: P.days, got: fmtNum(st.got, lg) }) }),
      el('ol', { class: 'fz-ecs-days', 'aria-hidden': 'true' }, Array.from({ length: P.days }, (_, i) => el('li', { class: i < st.claims ? 'is-on' : i === st.day - 1 ? 'is-today' : '' }))),
      st.canClaim ? el('button', { type: 'button', class: 'fz-ecs-claim', 'data-fid': 'eclats:plus-claim', onclick: claimPlus, text: tx('plusClaim', lg, { n: P.daily }) })
        : el('button', { type: 'button', class: 'fz-ecs-claim', disabled: true, 'data-fid': 'eclats:plus-claim', text: tx('plusClaimed', lg) }));
    const subscribed = !!(sp && (sp.active || sp.fail)), live = !guest && !subscribed && pay.open && !!(sp && sp.available);
    let action = null;
    if (guest) action = el('button', { type: 'button', class: 'fz-ecs-buy', disabled: true, 'aria-disabled': 'true', 'data-fid': 'eclats:buy:plus', text: payText('loginPlus', lg) });
    else if (live) action = el('button', { type: 'button', class: 'fz-ecs-buy is-live', 'data-fid': 'eclats:buy:plus', 'aria-describedby': 'fz-ecs-pconsent-t', text: payText('subscribe', lg, { price }), onclick: async e => {
      const b = e.currentTarget; if (b.disabled) return;
      if (!plusOk) { plusNeed = true; plusMsg = ''; render(); dyn.querySelector('[data-fid="eclats:plus-consent-box"]')?.focus(); return; }       // the box first: never Stripe without it
      b.disabled = true; b.textContent = payText('opening', lg); sfx('ui');
      const r = await startPlus(true);
      if (!r.ok && !closed) {
        if (r.err === 'cgv') { plusOk = false; plusMsg = payText('cgvOld', lang()); }
        else if (r.err === 'plus_active') { plusMsg = payText('plusHave', lang()); const W = globalThis.FZWallet; if (W && W.refresh) W.refresh().then(() => { if (!closed) render(); }).catch(() => {}); }
        else plusMsg = payText('payErr', lang());
        render();
      }
    } });
    else if (!subscribed) action = el('button', { type: 'button', class: 'fz-ecs-buy', disabled: true, 'aria-disabled': 'true', 'data-fid': 'eclats:buy:plus', 'data-why': payWhy || 'wait', text: tx(pay.open ? 'soon' : soonKey(), lg) });       // [boutique-raison] open but FRONT+ not sold: « Bientôt disponible »
    return el('article', { class: 'fz-ecs-plus', tabindex: '0', 'data-fid': 'eclats:plus', 'data-state': guest ? 'guest' : subscribed ? (sp.active ? (sp.cancel ? 'cancelled' : 'active') : 'past_due') : live ? 'open' : 'soon', 'aria-label': `FRONT+ · ${tx('plusPrice', lg, { price })}` },
      el('span', { class: 'fz-ecs-badge', 'data-fid': 'eclats:plus-badge' }, 'FRONT+'),
      el('div', { class: 'fz-ecs-art', 'aria-hidden': 'true', style: 'position:relative;overflow:hidden;contain:paint;max-height:380px', html: art(4) }),
      el('div', { class: 'fz-ecs-pbody' },
        el('h3', null, 'FRONT+', el('small', { text: tx('plusKind', lg) })),
        el('ul', { class: 'fz-ecs-list' },
          el('li', { 'data-fid': 'eclats:plus-now', text: tx('plusNow', lg, { n: fmtNum(sp && sp.instant || P.instant, lg) }) }),
          el('li', { 'data-fid': 'eclats:plus-daily', text: tx('plusDaily', lg, { n: sp && sp.daily || P.daily, d: sp && sp.days || P.days, max: fmtNum((sp && sp.daily || P.daily) * (sp && sp.days || P.days), lg) }) }),
          el('li', { 'data-fid': 'eclats:plus-perks', text: payText('plusPerks', lg, { xp: sp && sp.xp || 10 }) })),
        el('div', { class: 'fz-ecs-ptotal', 'data-fid': 'eclats:plus-total' }, tx('plusTotal', lg, { n: fmtNum(O.plusMax(), lg) })),
        same ? el('div', { class: 'fz-ecs-pvs', 'data-fid': 'eclats:plus-vs', text: tx('plusVs', lg, { n: O.plusRatio(), price: fmtEuro(same.cents, lg) }) }) : null,
        liveBox,
        live ? plusConsent(price) : null,
        plusMsg ? el('p', { class: 'fz-ecs-consent-e fz-ecs-pmsg', role: 'alert', 'data-fid': 'eclats:plus-msg', text: plusMsg }) : null,
        el('div', { class: 'fz-ecs-prow' }, el('div', { class: 'fz-ecs-pprice', 'data-fid': 'eclats:plus-price', text: tx('plusPrice', lg, { price }) }), action),
        el('div', { class: 'fz-ecs-renew', 'data-fid': 'eclats:plus-renew', text: tx('plusRenew', lg) })));
  }
  /** [front-plus] FRONT+'s own consent box (unticked, required): CGV, the monthly renewal until cancelled, immediate access, withdrawal waived. */
  function plusConsent(price) {
    const lg = lang(), parts = payText('consentPlus', lg, { price }).split('{cgv}');
    const box = el('input', { type: 'checkbox', id: 'fz-ecs-pconsent-c', 'data-fid': 'eclats:plus-consent-box', 'aria-describedby': plusNeed ? 'fz-ecs-pconsent-e' : null, onchange: e => { plusOk = !!e.currentTarget.checked; if (plusOk) plusNeed = false; const w = e.currentTarget.closest('.fz-ecs-consent'); if (w) { w.classList.toggle('is-need', plusNeed); const er = w.querySelector('.fz-ecs-consent-e'); if (er && !plusNeed) er.remove(); } } });
    box.checked = plusOk;
    const link = el('a', { href: cgvHref(lg), target: '_blank', rel: 'noopener', 'data-fid': 'eclats:plus-cgv', text: payText('cgv', lg) });
    return el('div', { class: `fz-ecs-consent fz-ecs-pconsent${plusNeed ? ' is-need' : ''}`, 'data-fid': 'eclats:plus-consent' },
      el('label', { for: 'fz-ecs-pconsent-c' }, box, el('span', { id: 'fz-ecs-pconsent-t' }, parts[0] || '', link, parts[1] || '')),
      plusNeed ? el('p', { class: 'fz-ecs-consent-e', id: 'fz-ecs-pconsent-e', role: 'alert', 'data-fid': 'eclats:plus-consent-need', text: payText('consentNeed', lg) }) : null);
  }
  function claimPlus(e) {
    const W = globalThis.FZWallet, b = e && e.currentTarget;
    if (W && W.mode === 'server') { if (b) b.disabled = true; W.earn('plus').then(r => { if (r.ok) sfx('buy'); if (!closed) render(); }).catch(() => { if (b) b.disabled = false; }); return; }       // [paiement-reel] signed in: only a FRONT+ month the SERVER knows pays
    const r = O.claimPlus(profile, now()); if (r.ok) sfx('buy');
  }

  const dyn = el('div', { class: 'fz-ecs-dyn' });
  function render() {
    const c = ctx(); sig = signature();
    const note = pay.open ? el('p', { class: 'fz-ecs-paynote' + (pay.mode === 'test' ? ' is-test' : ''), 'data-fid': 'eclats:paynote', text: payMsg || payText(pay.mode === 'test' ? 'test' : 'secure', lang()) }) : null;
    dyn.replaceChildren(...(note ? [note] : []), banners(c), el('p', { class: 'fz-ecs-rate', 'data-fid': 'eclats:rate', text: tx('rate', lang()) }), ...(pay.open ? [consentBox()] : []),
      el('div', { class: 'fz-ecs-grid', role: 'list' }, PACKS.map((p, k) => { const a = pack(p, k, c); a.setAttribute('role', 'listitem'); return a; })), plus());
  }
  const close = () => {
    if (closed) return; closed = true; live = null; clearInterval(tick); document.removeEventListener('keydown', onKey, true); if (off) off(); if (offW) offW(); if (offSet) offSet(); root.remove();
    if (opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch { /* optional */ } }
    if (onClose) { try { onClose(); } catch (e) { console.warn('[eclats] close', e); } }
  };
  const onKey = e => { if (e.key !== 'Escape') return; e.stopPropagation(); e.preventDefault(); close(); };
  const opener = document.activeElement;
  document.addEventListener('keydown', onKey, true);
  const off = profile && profile.on ? profile.on(() => { if (!closed) { drawBal(); render(); } }) : null;
  const offW = globalThis.FZWallet && globalThis.FZWallet.on ? globalThis.FZWallet.on(() => { if (!closed && signature() !== sig) render(); }) : null;       // [front-plus] the server's FRONT+ changed (claim, cancel, a new month)
  const offSet = settings && settings.on ? (() => { const f = p => { if (p === 'gameplay.reducedMotion') applyMotion(); }; settings.on('change', f); return () => { try { settings.off && settings.off('change', f); } catch { /* optional */ } }; })() : null;
  root.append(SPRITE ? el('div', { html: SPRITE, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' }) : null,
    el('div', { class: 'fz-ecs-top' }, el('button', { type: 'button', class: 'fz-ecs-back', 'data-fid': 'eclats:close', onclick: () => { sfx('ui'); close(); } }, tx('back', lang())), el('h2', { text: tx('title', lang()) }), balEl),
    el('div', { class: 'fz-ecs-main' },
      el('p', { class: 'fz-ecs-lead', text: tx('lead', lang()) }),
      dyn,
      el('p', { class: 'fz-ecs-fixed', 'data-fid': 'eclats:fixed', text: tx('fixed', lang()) }),
      el('p', { class: 'fz-ecs-note', 'data-fid': 'eclats:note', text: tx('note', lang()) }),
      el('p', { class: 'fz-ecs-vat' }, tx('vat', lang()), ' · ', el('a', { href: cgvHref(lang()), target: '_blank', rel: 'noopener', 'data-fid': 'eclats:cgv-foot', text: payText('cgvLong', lang()) }))));       // [paiement-reel] the CGV, always reachable here
  applyMotion(); drawBal(); render(); document.body.append(root);
  payInfo().then(s => { if (closed || !s) return; const w = s.why || (s.open ? '' : 'off'), redraw = s.open || w !== payWhy; payWhy = w; if (s.open) pay = s; if (redraw) render(); }).catch(() => { if (!closed) { payWhy = 'net'; render(); } });       // [boutique-raison]
  // The countdown is read from the real clock every second (never a looping number); a change of state (window opens or closes, a new day for the claim) redraws the cards.
  tick = setInterval(() => {
    if (closed) return;
    if (signature() !== sig) { render(); return; }
    const c = ctx(); if (timerEl && timerEl.isConnected) timerEl.textContent = fmtT((c.weekend ? c.w.ends : c.w.next) - now());
  }, 1000);
  root.querySelector('[data-fid="eclats:close"]')?.focus({ preventScroll: true });
  live = { close, root, get open() { return !closed; } };
  return live;
}
