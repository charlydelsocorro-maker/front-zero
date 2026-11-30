// FRONT ZÉRO — « Obtenir des Éclats »: the packs screen. Opened by the « + » next to the Éclats balance (menu top bar, shop, season pass) and by every
// « pas assez d'Éclats » message. Loaded on demand (eclats.js openPacks), nothing here runs in a match.
// STEP 1: REAL PAYMENT IS NOT CONNECTED. The four packs are shown with their price in euros (TTC), the buy button is DISABLED and reads « Bientôt disponible ».
// No payment code, no SDK, no external request, no link, nothing is bought and no balance changes from this screen.
import { PACKS, tx, fmtNum, fmtEuro, iconEl, amountEl, balanceOf } from './eclats.js';

const CSS = `
.fz-ecs{--bg:#0c0e0a;--pan:#151812;--pan2:#1c2018;--line:rgba(201,185,143,.17);--line2:rgba(201,185,143,.36);--sand:#d8c9a3;--dim:#a29e88;--white:#f4ecd8;--amber:#f0ae2e;
position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;min-width:0;overflow-y:auto;background:radial-gradient(110% 80% at 50% 0,#272112 0,#14150e 46%,var(--bg) 100%);color:var(--sand);font:16px/1.3 'Barlow Condensed','Arial Narrow',Arial,sans-serif;-webkit-font-smoothing:antialiased}
.fz-ecs *{box-sizing:border-box}.fz-ecs button{font:inherit;color:inherit}.fz-ecs :focus-visible{outline:2px solid var(--amber);outline-offset:2px}
.fz-ecs-top{flex:none;display:flex;align-items:center;gap:14px 20px;padding:12px 22px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.fz-ecs-back{min-height:44px;padding:0 18px;background:var(--pan2);border:1px solid var(--line2);font-weight:700;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}.fz-ecs-back:hover{background:#2a2f24}
.fz-ecs-top h2{margin:0;font-size:29px;line-height:1;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--white)}
.fz-ecs-bal{display:flex;flex-direction:column;align-items:flex-end;margin-left:auto;line-height:1.05}.fz-ecs-bal small{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}.fz-ecs-bal b{display:flex;align-items:center;gap:6px;font-size:25px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums}
.fz-ecs-main{flex:1;width:min(1080px,100%);margin:0 auto;padding:22px 22px 30px}
.fz-ecs-lead{margin:0 0 18px;max-width:62ch;font-size:18px;line-height:1.35;color:var(--sand)}
.fz-ecs-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:stretch}
.fz-ecs-pack{position:relative;display:flex;flex-direction:column;min-width:0;padding:0 0 14px;background:linear-gradient(180deg,#1b1d14,#12140e);border:1px solid var(--line);border-top:3px solid rgba(240,174,46,.4)}
.fz-ecs-pack.is-hot{border-color:rgba(240,174,46,.7);border-top-color:var(--amber);box-shadow:0 0 0 1px rgba(240,174,46,.25),0 10px 30px rgba(240,174,46,.08)}
.fz-ecs-flag{position:absolute;left:-1px;top:-3px;z-index:2;padding:3px 10px;background:var(--amber);color:#17140a;font-size:12.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.fz-ecs-art{position:relative;height:120px;overflow:hidden;background:radial-gradient(70% 90% at 50% 95%,rgba(240,174,46,.24),transparent 70%)}
.fz-ecs-art .fz-ec{position:absolute;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}
.fz-ecs-info{display:flex;flex-direction:column;gap:2px;padding:6px 14px 0}
.fz-ecs-amt{display:flex;align-items:baseline;gap:7px;font-size:34px;font-weight:800;line-height:1.05;color:var(--white);font-variant-numeric:tabular-nums}.fz-ecs-amt .fz-ec{font-size:.7em;align-self:center}
.fz-ecs-bonus{align-self:flex-start;min-height:22px;margin-top:2px;padding:0 8px;font-size:15px;font-weight:800;line-height:22px;letter-spacing:.04em;color:#17140a;background:#9fd26a}.fz-ecs-bonus.is-none{visibility:hidden}
.fz-ecs-price{margin:8px 0 0;font-size:26px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums}.fz-ecs-price small{margin-left:6px;font-size:13px;font-weight:600;letter-spacing:.06em;color:var(--dim)}
.fz-ecs-buy{margin:10px 14px 0;min-height:46px;padding:0 12px;background:rgba(255,255,255,.04);border:1px dashed var(--line2);font-size:16px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--dim);cursor:not-allowed}
.fz-ecs-note{margin:18px 0 0;padding:12px 16px;border-left:3px solid var(--amber);background:rgba(240,174,46,.08);font-size:17px;font-weight:600;color:var(--white)}
.fz-ecs-vat{margin:8px 2px 0;font-size:14px;color:var(--dim)}
@media (max-width:980px){.fz-ecs-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:560px){.fz-ecs-top{padding:8px 14px;gap:6px 10px}.fz-ecs-top h2{font-size:22px;letter-spacing:.06em}.fz-ecs-bal b{font-size:21px}.fz-ecs-main{padding:14px 14px 24px}.fz-ecs-lead{font-size:16px;margin-bottom:12px}
 .fz-ecs-grid{grid-template-columns:minmax(0,1fr);gap:9px}
 .fz-ecs-pack{display:grid;grid-template-columns:104px minmax(0,1fr);grid-template-rows:auto auto;padding:0 0 12px}.fz-ecs-art{grid-row:1/3;height:auto;min-height:120px}.fz-ecs-info{padding:8px 12px 0 4px}.fz-ecs-amt{font-size:28px}.fz-ecs-price{margin-top:4px;font-size:23px}.fz-ecs-buy{grid-column:2;margin:8px 12px 0 4px;min-height:44px;font-size:15px}
 .fz-ecs-flag{font-size:11.5px;padding:2px 8px}}
@media (prefers-reduced-motion:no-preference){.fz-ecs{animation:fz-ecs-in .18s ease-out}@keyframes fz-ecs-in{from{opacity:0}to{opacity:1}}}
`;
let cssDone = false;
const injectCss = () => { if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.id = 'fz-ecs-css'; s.textContent = CSS; document.head.append(s); };
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  if (props) for (const k of Object.keys(props)) { const v = props[k]; if (v === null || v === undefined || v === false) continue; if (k === 'text') n.textContent = v; else if (k === 'style') n.style.cssText = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
// where the shards sit in the picture of each pack: [left %, top %, size px, rotation deg]; more Éclats, more shards
const ART = [
  [[38, 18, 62, -8]],
  [[18, 30, 48, -14], [44, 8, 66, 6], [66, 38, 40, 18]],
  [[8, 38, 44, -18], [28, 12, 62, -6], [50, 4, 70, 8], [70, 34, 50, 20], [44, 52, 40, -2]],
  [[4, 44, 40, -20], [18, 14, 58, -10], [36, 2, 72, 4], [58, 8, 66, 14], [76, 38, 46, 24], [30, 56, 44, -4], [56, 54, 40, 10]],
];
let live = null;
/** deps: { profile, i18n, engine?, sfx?, onClose? }. One screen at a time. */
export async function openPacks(deps) {
  if (live) return live;
  injectCss();
  const { profile, i18n, onClose } = deps, sfx = deps.sfx || (() => {}), lang = () => (i18n && i18n.lang) || 'fr';
  let closed = false;
  const root = el('div', { class: 'fz-ecs', role: 'dialog', 'aria-modal': 'true', 'aria-label': tx('title', lang()), 'data-fid': 'eclats:screen' });
  const balEl = el('div', { class: 'fz-ecs-bal', 'data-fid': 'eclats:balance' });
  const drawBal = () => balEl.replaceChildren(el('small', { text: tx('balance', lang()) }), el('b', null, amountEl('eclats', balanceOf(profile), lang())));
  function pack(p, k) {
    const label = tx('packLabel', lang(), { n: fmtNum(p.eclats, lang()), price: fmtEuro(p.cents, lang()) });
    const art = el('span', { class: 'fz-ecs-art', 'aria-hidden': 'true' }, ART[k].map(([x, y, s, r]) => { const i = iconEl(s); i.style.cssText = `left:${x}%;top:${y}%;width:${s}px;height:${s}px;transform:rotate(${r}deg)`; return i; }));
    return el('article', { class: `fz-ecs-pack${p.tag ? ' is-hot' : ''}`, 'data-fid': `eclats:pack:${p.id}`, 'aria-label': label },
      p.tag ? el('span', { class: 'fz-ecs-flag', text: tx(p.tag, lang()) }) : null, art,
      el('div', { class: 'fz-ecs-info' },
        el('div', { class: 'fz-ecs-amt' }, fmtNum(p.eclats, lang()), iconEl()),
        el('span', { class: `fz-ecs-bonus${p.bonus ? '' : ' is-none'}`, text: p.bonus ? tx('bonus', lang(), { n: p.bonus }) : ' ' }),
        el('div', { class: 'fz-ecs-price', 'data-fid': `eclats:price:${p.id}` }, fmtEuro(p.cents, lang()))),
      // DISABLED on purpose: no payment is connected in this step. Nothing is bound to it.
      el('button', { type: 'button', class: 'fz-ecs-buy', disabled: true, 'aria-disabled': 'true', 'data-fid': `eclats:buy:${p.id}`, text: tx('soon', lang()) }));
  }
  const close = () => {
    if (closed) return; closed = true; live = null; document.removeEventListener('keydown', onKey, true); if (off) off(); root.remove();
    if (opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch { /* optional */ } }
    if (onClose) { try { onClose(); } catch (e) { console.warn('[eclats] close', e); } }
  };
  const onKey = e => { if (e.key !== 'Escape') return; e.stopPropagation(); e.preventDefault(); close(); };
  const opener = document.activeElement;
  document.addEventListener('keydown', onKey, true);
  const off = profile && profile.on ? profile.on(() => { if (!closed) drawBal(); }) : null;
  root.append(
    el('div', { class: 'fz-ecs-top' }, el('button', { type: 'button', class: 'fz-ecs-back', 'data-fid': 'eclats:close', onclick: () => { sfx('ui'); close(); } }, tx('back', lang())), el('h2', { text: tx('title', lang()) }), balEl),
    el('div', { class: 'fz-ecs-main' },
      el('p', { class: 'fz-ecs-lead', text: tx('lead', lang()) }),
      el('div', { class: 'fz-ecs-grid', role: 'list' }, PACKS.map((p, k) => { const a = pack(p, k); a.setAttribute('role', 'listitem'); return a; })),
      el('p', { class: 'fz-ecs-note', 'data-fid': 'eclats:note', text: tx('note', lang()) }),
      el('p', { class: 'fz-ecs-vat', text: tx('vat', lang()) })));
  drawBal(); document.body.append(root);
  root.querySelector('[data-fid="eclats:close"]')?.focus({ preventScroll: true });
  live = { close, root, get open() { return !closed; } };
  return live;
}
