// FRONT ZÉRO — SABOTAGE, the screens: the field armoury (buy screen), the solde chip above the vitals, the end-of-round line. [sabotage]
// Built with the DOM once per match (sabotage-mode.js mounts and removes it). Nothing here runs per frame: the open screen refreshes on the
// server's answers and on a 4 Hz countdown that only exists while it is open.
import './sabotage-rules.js?v=rc10.14';

const R = globalThis.FZSabotage;
const CSS = `
.sab-buy{position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;padding:clamp(8px,2.2vh,28px) clamp(8px,2vw,32px);
 background:radial-gradient(ellipse at 50% 40%,rgba(10,12,9,.52),rgba(5,6,4,.8));font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;color:#f4f0e6;
 -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.sab-buy[hidden]{display:none}
.sab-p{--cut:14px;--hair:rgba(236,226,198,.2);position:relative;display:flex;flex-direction:column;width:min(1240px,100%);max-height:100%;min-height:0;
 border:1px solid var(--hair);
 background:linear-gradient(#f0ae2e,#f0ae2e) 0 0/30px 2px no-repeat border-box,
  linear-gradient(to top left,transparent calc(50% - .75px),rgba(236,226,198,.4) calc(50% - .75px) calc(50% + .75px),transparent calc(50% + .75px)) 100% 100%/var(--cut) var(--cut) no-repeat border-box,
  linear-gradient(180deg,rgba(28,32,26,.95),rgba(12,14,11,.94));
 clip-path:polygon(0 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.sab-h{display:flex;align-items:center;gap:clamp(10px,1.6vw,22px);padding:clamp(10px,1.6vh,16px) clamp(12px,1.6vw,22px) clamp(8px,1.2vh,12px);border-bottom:1px solid rgba(236,226,198,.12)}
.sab-t{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.sab-t small{font-size:13px;font-weight:700;letter-spacing:.2em;color:#c4bca5;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sab-t small i{font-style:normal;color:#f0ae2e}
.sab-t b{font-size:clamp(22px,3.2vh,32px);font-weight:800;letter-spacing:.06em;line-height:1;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sab-cash{flex:none;display:flex;flex-direction:column;align-items:flex-end;padding:2px 14px 3px;border-right:3px solid #f0ae2e;background:linear-gradient(270deg,rgba(240,174,46,.16),rgba(240,174,46,0))}
.sab-cash small{font-size:12px;font-weight:700;letter-spacing:.22em;color:#c4bca5;text-transform:uppercase}
.sab-cash b{font-size:clamp(26px,3.8vh,38px);font-weight:800;line-height:1;color:#ffd58a;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.sab-left{flex:none;min-width:8.5em;text-align:center;font-size:15px;font-weight:700;letter-spacing:.08em;color:#e8dfc6;text-transform:uppercase;font-variant-numeric:tabular-nums}
.sab-left.is-low{color:#ff8a5c}
.sab-x{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:6px 14px;border:1px solid rgba(236,226,198,.3);background:rgba(8,10,9,.55);color:#f4f0e6;
 font:700 16px/1 'Barlow Condensed','Arial Narrow',Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}
.sab-x:hover,.sab-x:focus-visible{border-color:#f0ae2e;outline:none;background:rgba(240,174,46,.12)}
.sab-buy kbd{display:inline-flex;align-items:center;justify-content:center;min-width:1.45em;height:1.45em;padding:0 .3em;border:1px solid rgba(236,226,198,.35);border-bottom-width:2px;
 font:700 .78em/1 'Barlow Condensed','Arial Narrow',Arial,sans-serif;color:#e8dfc6;background:rgba(0,0,0,.25)}
.sab-c{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:clamp(6px,.7vw,10px);padding:clamp(10px,1.4vh,14px) clamp(10px,1.2vw,16px);
 scrollbar-width:thin;scrollbar-color:rgba(236,226,198,.3) transparent}
.sab-col{min-width:0;display:flex;flex-direction:column;gap:5px;padding:0 0 6px;border-top:2px solid rgba(236,226,198,.14)}
.sab-col.is-sel{border-top-color:#f0ae2e}
.sab-col h3{margin:0;display:flex;align-items:center;gap:7px;padding:7px 2px 5px;font-size:15px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#c4bca5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sab-col.is-sel h3{color:#ffd58a}
.sab-col.is-sel h3 kbd{border-color:#f0ae2e;color:#ffd58a}
.sab-it{position:relative;display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:8px;row-gap:1px;align-items:center;min-height:52px;padding:6px 9px 6px 8px;
 border:1px solid rgba(236,226,198,.13);border-left:3px solid rgba(236,226,198,.22);background:linear-gradient(180deg,rgba(40,45,36,.62),rgba(20,23,18,.62));color:#f4f0e6;
 font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;text-align:left;cursor:pointer;transition:border-color .12s,background .12s}
.sab-it kbd{grid-row:1/3;opacity:.45;position:relative;z-index:1}
.sab-it .pic{position:absolute;right:3px;top:50%;width:auto;height:clamp(26px,4.6vh,36px);max-width:44%;object-fit:contain;transform:translateY(-50%);opacity:.95;pointer-events:none;filter:brightness(2.1) contrast(1.08) drop-shadow(0 2px 3px rgba(0,0,0,.7))}
.sab-it.is-no .pic{opacity:.4;filter:grayscale(1) brightness(1.5)}
.sab-it .n,.sab-it .p{position:relative;z-index:1;text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.8)}
.sab-col.is-sel .sab-it kbd{opacity:1}
.sab-it .n{min-width:0;font-size:17px;font-weight:700;line-height:1.05;letter-spacing:.02em;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}
.sab-it .p{display:flex;justify-content:flex-start;gap:8px;min-width:0;font-size:15px;font-weight:600;line-height:1.1;color:#ffd58a;font-variant-numeric:tabular-nums;white-space:nowrap}
.sab-it .p em{font-style:normal;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#c4bca5;overflow:hidden;text-overflow:ellipsis}
.sab-it:hover,.sab-it:focus-visible{outline:none;border-color:rgba(240,174,46,.7);border-left-color:#f0ae2e;background:linear-gradient(180deg,rgba(66,60,38,.72),rgba(30,28,18,.72))}
.sab-it.is-own{border-left-color:#7fc77a;background:linear-gradient(180deg,rgba(38,54,36,.66),rgba(18,26,17,.66))}
.sab-it.is-own .p em{color:#a6dca0}
.sab-it.is-no{cursor:default;border-left-color:rgba(236,226,198,.12);background:rgba(16,18,14,.5)}
.sab-it.is-no .n{color:rgba(244,240,230,.42)}
.sab-it.is-no .p{color:rgba(255,138,92,.62)}
.sab-it.is-no:hover{border-color:rgba(236,226,198,.13);border-left-color:rgba(236,226,198,.12);background:rgba(16,18,14,.5)}
.sab-it.is-flash{animation:sab-ok .5s ease-out}
@keyframes sab-ok{0%{box-shadow:inset 0 0 0 2px #f0ae2e,0 0 18px rgba(240,174,46,.55)}100%{box-shadow:inset 0 0 0 2px transparent,0 0 0 transparent}}
.sab-f{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:8px clamp(12px,1.6vw,22px) 11px;border-top:1px solid rgba(236,226,198,.12);font-size:15px;color:#c4bca5}
.sab-kit{flex:1 1 auto;min-width:0;display:flex;flex-wrap:wrap;gap:6px 14px;font-weight:600;letter-spacing:.03em}
.sab-kit span b{color:#f4f0e6;font-weight:700}
.sab-hint{flex:none;letter-spacing:.04em}
.sab-say{min-height:1.2em;flex-basis:100%;font-weight:700;letter-spacing:.05em}
.sab-say.is-ok{color:#a6dca0}.sab-say.is-bad{color:#ff8a5c}
@media (min-width:1181px){.sab-it .pic{top:auto;bottom:4px;transform:none;height:clamp(18px,3.1vh,24px);max-width:48%}}       /* [sabotage] 5/12 review: in 7 columns the picture sat on the names; it now sits beside the price */
@media (max-width:1180px){.sab-c{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (max-width:760px){.sab-c{grid-template-columns:repeat(2,minmax(0,1fr))}.sab-left{min-width:0}.sab-hint{display:none}}
@media (max-width:520px){.sab-buy{padding:0;align-items:stretch}.sab-p{--cut:0px;width:100%;height:100%;max-height:none;clip-path:none;border:0}
 .sab-h{flex-wrap:wrap;row-gap:6px;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 8px}.sab-t b{font-size:21px;white-space:normal;line-height:1.05}.sab-t{flex-basis:calc(100% - 120px)}.sab-cash{order:2}.sab-left{order:3;flex:1 1 auto;text-align:left}.sab-x{order:4}
 .sab-c{grid-template-columns:minmax(0,1fr);gap:4px}.sab-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.sab-col h3{grid-column:1/-1}
 .sab-it{min-height:54px}.sab-it kbd{display:none}.sab-it{grid-template-columns:1fr}.sab-it .pic{height:30px;max-width:44%}.sab-f{padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}}
@media (max-height:560px) and (min-width:521px){.sab-it{min-height:42px;padding-top:3px;padding-bottom:3px}.sab-it .n{font-size:15px}.sab-it .p{font-size:13px}.sab-col h3{padding:4px 2px 3px;font-size:13px}.sab-f{padding-top:5px;padding-bottom:7px}}
html.fzt-rm .sab-it.is-flash{animation:none}
/* [bombe-eco] the objective prompt on a site (plant, defuse, who carries it): bigger than a pickup line, gold edge, a bigger key cap */
html.fz2 #hud [data-h="prompt"].sab-act,#hud [data-h="prompt"].sab-act{font-size:clamp(16px,2.5vh,21px)!important;padding:7px 20px 7px 8px!important;box-shadow:inset 0 -3px 0 #f0ae2e,0 0 0 1px rgba(240,174,46,.5),0 4px 18px rgba(0,0,0,.45)!important;letter-spacing:.03em}
#hud [data-h="prompt"].sab-act kbd{min-width:1.8em!important;height:1.8em!important;font-size:.95em!important;color:#121410!important;background:linear-gradient(180deg,#ffe3a0,#f0ae2e)!important}
/* a phone held sideways (under 480 px of height the solde row, 144 px above the bottom, would cover it): the prompt goes just above the sight */
@media (max-height:480px){html.fz2 #hud [data-h="prompt"].sab-act,html body #hud [data-h="prompt"].sab-act{font-size:16px!important;padding:4px 14px 4px 5px!important;top:auto!important;bottom:calc(50% + 18px)!important}}
.sab-chip{position:absolute;left:0;top:0;display:flex;align-items:stretch;gap:0;pointer-events:none;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;white-space:nowrap}
.sab-chip .sab-ct{display:flex;flex-direction:column;justify-content:center;padding:3px 11px 4px 10px;background:linear-gradient(90deg,rgba(8,10,9,.72),rgba(8,10,9,.42));border-left:3px solid #f0ae2e}
.sab-chip .sab-ct small{font-size:11px;font-weight:700;letter-spacing:.2em;color:#c4bca5;text-transform:uppercase;line-height:1.1}
.sab-chip .sab-ct b{font-size:22px;font-weight:800;line-height:1;color:#ffd58a;font-variant-numeric:tabular-nums}
.sab-chip button{pointer-events:auto;display:inline-flex;align-items:center;gap:6px;margin-left:5px;padding:3px 10px;border:1px solid rgba(240,174,46,.55);background:rgba(8,10,9,.62);color:#ffd58a;
 font:800 15px/1 'Barlow Condensed','Arial Narrow',Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.sab-chip button[hidden]{display:none}
.sab-carry{display:flex;align-items:center;gap:7px;margin-left:5px;padding:2px 11px 2px 7px;background:linear-gradient(90deg,rgba(74,34,6,.86),rgba(8,10,9,.5));border-left:3px solid #ff7a2a;color:#ffd58a;font:800 16px/1 'Barlow Condensed','Arial Narrow',Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;animation:sabCarry .5s ease-out 2}
.sab-carry[hidden]{display:none}
.sab-carry svg{width:24px;height:24px;flex:none}
@keyframes sabCarry{0%{transform:scale(1.12);filter:brightness(1.6)}100%{transform:none;filter:none}}
.sab-chip button kbd{display:inline-flex;align-items:center;justify-content:center;min-width:1.4em;height:1.4em;border:1px solid rgba(240,174,46,.6);font:800 12px/1 'Barlow Condensed','Arial Narrow',Arial,sans-serif}
html.fzin-touch .sab-chip button kbd{display:none}
.sab-earn{position:fixed;left:50%;top:clamp(118px,19vh,170px);z-index:8;transform:translateX(-50%);max-width:min(92vw,760px);display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:4px 12px;
 padding:7px 18px 8px;background:linear-gradient(90deg,rgba(8,10,9,0),rgba(8,10,9,.74) 12%,rgba(8,10,9,.74) 88%,rgba(8,10,9,0));pointer-events:none;
 font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;color:#f4f0e6;font-size:clamp(16px,2.1vh,20px);font-weight:600;letter-spacing:.03em;text-align:center;opacity:0;transition:opacity .35s}
.sab-earn.is-on{opacity:1}
.sab-earn b{color:#ffd58a;font-weight:800;font-variant-numeric:tabular-nums}
.sab-earn .tot{padding-left:12px;border-left:2px solid #f0ae2e;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.sab-earn .cap{color:#ff8a5c}
@media (max-width:520px){.sab-earn{top:auto;bottom:calc(38vh);font-size:15px}}
`;

/**
 * o = { lang(), keyLabel: 'B', touch(): bool, weaponName(id), gearName(id), onBuy(id), onClose(), onOpenAsk() }
 * The caller owns the state (solde, kit, side, window) and passes it to open() / refresh() / chip().
 */
export function createSabUI(o) {
  let root = null, style = null, chipEl = null, earnEl = null, earnT = 0, sel = -1, st = null, sayT = 0;
  const L = (k, p) => R.t(k, o.lang(), p, o.mode);       // [bombe-eco] o.mode 'bomb': Bombe's own words (title, sides, « bombe »)
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const money = n => R.money(n);
  const nameOf = id => (R.isWeapon(id) ? o.weaponName(id) : id === 'vest' || id === 'vesthelm' ? L(id) : o.gearName(id));
  const catName = c => (c.sab ? L(c.sab) : o.catName(c.wcat));
  /** The game's own pictures: weapon-shots/<id>.webp for weapons, map-shots/gear-<id>.webp for equipment (the plate for the armour). */
  const picOf = id => new URL(R.isWeapon(id) || id === 'frag' ? 'weapon-shots/' + id + '.webp' : 'map-shots/gear-' + (id === 'vest' || id === 'vesthelm' ? 'plate' : id) + '.webp', import.meta.url).href;

  function mount() {
    if (style) return;
    style = h('style'); style.id = 'sab-css'; style.textContent = CSS; document.head.appendChild(style);
    earnEl = h('div', 'sab-earn'); earnEl.setAttribute('role', 'status'); earnEl.setAttribute('aria-live', 'polite'); document.body.appendChild(earnEl);
  }
  function unmount() {
    close(true);
    for (const e of [root, earnEl, chipEl, style]) if (e && e.parentNode) e.parentNode.removeChild(e);
    root = earnEl = chipEl = style = null; chipK = null; carryText = ''; clearTimeout(earnT); clearTimeout(sayT); removeEventListener('resize', place);
  }

  /* ---------- the field armoury ---------- */
  let els = null;
  function build() {
    root = h('div', 'sab-buy'); root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    const p = h('div', 'sab-p'), head = h('div', 'sab-h'), title = h('div', 'sab-t'), sub = h('small'), big = h('b');
    title.append(sub, big);
    const cash = h('div', 'sab-cash'), cashL = h('small'), cashN = h('b'); cash.append(cashL, cashN);
    const left = h('div', 'sab-left'), x = h('button', 'sab-x'); x.type = 'button';
    x.addEventListener('click', () => o.onClose());
    head.append(title, cash, left, x);
    const cols = h('div', 'sab-c'), items = new Map(), colEls = [];
    R.CATS.forEach((c, ci) => {
      const col = h('section', 'sab-col'), hd = h('h3'), k = h('kbd', null, String(ci + 1)); hd.append(k, h('span', null, catName(c))); col.append(hd);
      c.items.forEach((id, ii) => {
        const b = h('button', 'sab-it'); b.type = 'button'; b.dataset.id = id;
        const n = h('span', 'n', nameOf(id)), pr = h('span', 'p'), pv = h('span'), tag = h('em'), pic = h('img', 'pic');
        pic.alt = ''; pic.loading = 'lazy'; pic.decoding = 'async'; pic.draggable = false; pic.addEventListener('error', () => pic.remove()); pic.src = picOf(id);
        pr.append(pv, tag); b.append(pic, h('kbd', null, String(ii + 1)), n, pr);
        b.addEventListener('click', e => { e.preventDefault(); o.onBuy(id); });
        col.append(b); items.set(id, { b, n, pv, tag });
      });
      cols.append(col); colEls.push(col);
    });
    const foot = h('div', 'sab-f'), kit = h('div', 'sab-kit'), hint = h('div', 'sab-hint'), say = h('div', 'sab-say');
    foot.append(kit, hint, say);
    p.append(head, cols, foot); root.append(p);
    root.addEventListener('contextmenu', e => e.preventDefault());
    document.body.appendChild(root);
    els = { sub, big, cashL, cashN, left, x, items, colEls, kit, hint, say };
  }
  function fill() {
    if (!root || !st) return;
    const k = st.kit, side = L(st.att ? 'attShort' : 'defShort');
    els.sub.innerHTML = ''; els.sub.append(document.createTextNode(L('mode').toUpperCase() + ' · '), h('i', null, side));
    els.big.textContent = L('buyTitle'); els.cashL.textContent = L('solde'); els.cashN.textContent = money(st.cash);
    els.x.textContent = ''; els.x.append(document.createTextNode(L('close') + ' '), h('kbd', null, o.keyLabel));
    for (const [id, it] of els.items) {
      const why = R.check(k, st.cash, id), price = R.price(id, k);
      let label = nameOf(id), tag = '';
      if (id === 'vesthelm' && k.a >= R.VEST && !k.h) label = L('helmOnly');
      if (why === 'owned') tag = L('owned');
      else if (why === 'full') tag = L('full');
      else if (id === 'frag' && k.g > 0) tag = '×' + k.g;
      else if (R.GEAR[id] && R.GEAR[id].kind === 'tac' && k.T && k.T.id === id) tag = '×' + k.T.n;
      else if (why === 'cash') tag = '';
      it.n.textContent = label;
      it.pv.textContent = price === 0 ? L('free') : money(price);
      it.tag.textContent = tag;
      const own = why === 'owned' || why === 'full', no = !!why && !own;
      it.b.classList.toggle('is-own', own); it.b.classList.toggle('is-no', no);
      it.b.setAttribute('aria-disabled', why ? 'true' : 'false');
      it.b.title = why === 'cash' ? L('noCash') : why === 'slot' ? L('slotTaken') : R.isWeapon(id) && !R.isPistol(id) && k.p && k.p !== id ? L('replaces', { name: nameOf(k.p) }) : id === 'vesthelm' ? L('helmNote') : '';
    }
    els.colEls.forEach((c, i) => c.classList.toggle('is-sel', i === sel));
    const parts = [[L('main'), k.p ? nameOf(k.p) : '—'], [L('side'), nameOf(k.s || 'p9')], [L('armour'), k.a > 0 ? k.a + (k.h ? ' + ' + L('helmet') : '') : '—']];
    const nades = []; if (k.g > 0) nades.push(nameOf('frag') + ' ×' + k.g); if (k.T) nades.push(nameOf(k.T.id) + ' ×' + k.T.n);
    if (nades.length) parts.push([L('catGear'), nades.join(', ')]);
    els.kit.textContent = '';
    for (const [a, b] of parts) { const s = h('span'); s.append(document.createTextNode(a + ' '), h('b', null, b)); els.kit.append(s); }
    els.hint.textContent = o.touch() ? L('buyTouch') : L('buyHint', { key: o.keyLabel });
    tick();
  }
  /** The countdown line: called by the mode's 4 Hz timer while the screen is open. */
  function tick() {
    if (!root || root.hidden || !st) return;
    const s = st.leftS(), why = st.why();
    els.left.textContent = why === 'outside' ? L('buyOutside') : why ? L('buyClosed') : L('buyLeft', { s });
    els.left.classList.toggle('is-low', !!why || s <= 5);
  }
  function open(state) {
    st = state; if (!root) build();
    sel = -1; fill(); root.hidden = false;
    try { root.querySelector('.sab-x').focus({ preventScroll: true }); } catch { /* optional */ }
  }
  function close(silent) { if (!root || root.hidden) return; root.hidden = true; sel = -1; if (!silent) say(''); }
  const isOpen = () => !!root && !root.hidden;
  function refresh(state) { if (state) st = state; if (isOpen()) fill(); }
  function flash(id) { const it = els && els.items.get(id); if (!it) return; it.b.classList.remove('is-flash'); void it.b.offsetWidth; it.b.classList.add('is-flash'); }
  function say(text, kind) {
    if (!els) return; els.say.textContent = text || ''; els.say.className = 'sab-say' + (kind ? ' is-' + kind : '');
    clearTimeout(sayT); if (text) sayT = setTimeout(() => { if (els) { els.say.textContent = ''; els.say.className = 'sab-say'; } }, 2600);
  }
  /** Keys while open: 1-7 picks a column, then 1-n buys its item n; Backspace goes back to the columns. Returns true when used. */
  function key(code) {
    const d = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (code === 'Backspace') { if (sel >= 0) { sel = -1; fill(); return true; } return false; }
    if (!d) return false;
    const n = Number(d[1]) - 1;
    if (sel < 0) { if (n < R.CATS.length) { sel = n; fill(); } return true; }
    const id = R.CATS[sel].items[n];
    if (id) o.onBuy(id);
    return true;
  }

  /* ---------- the solde chip, above the vitals ---------- */
  let chipN = null, chipS = null, chipB = null, chipK = null, carryText = '';       // [sabotage] chipK: « TU PORTES LA CHARGE » (CORRECTIF 2)
  const PACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5V4.2h6v2.3" fill="none" stroke="#f0ae2e" stroke-width="1.7"/><rect x="4" y="6.5" width="16" height="14.5" rx="2.4" fill="#2b2d27" stroke="#f0ae2e" stroke-width="1.7"/><rect x="4.9" y="10.2" width="14.2" height="2.5" fill="#e8901a"/><rect x="4.9" y="15.4" width="14.2" height="2.5" fill="#e8901a"/><circle cx="16.3" cy="8.5" r="1.8" fill="#ff3b26"/></svg>';
  function paintCarry() {
    if (!chipK) return;
    chipK.hidden = !carryText; if (!carryText) return;
    if (chipK.dataset.t !== carryText) { chipK.dataset.t = carryText; chipK.innerHTML = PACK_SVG; chipK.append(document.createTextNode(carryText)); }
  }
  /** The badge of the soldier who carries the charge (text), or none (null). */
  function carry(text) { text = text || ''; if (text === carryText) return; carryText = text; paintCarry(); if (chipEl) place(); }       // asked twice a second while a teammate carries it: nothing to do then
  /** Just above the vitals panel, measured from its box (on each update and on resize: never per frame). */
  function place() {
    const vit = document.querySelector('#hud [data-h="vit"]'), hud = document.getElementById('hud');
    if (!chipEl || !vit || !hud) return;
    const v = vit.getBoundingClientRect(), r = hud.getBoundingClientRect();
    if (!(v.width > 0)) return;
    chipEl.style.left = Math.round(v.left - r.left) + 'px'; chipEl.style.top = 'auto'; chipEl.style.bottom = Math.round(r.bottom - v.top + 7) + 'px';
  }
  function chip(state) {
    const host = document.getElementById('hud');
    if (!host) return;
    if (!chipEl || chipEl.parentNode !== host) {
      if (chipEl && chipEl.parentNode) chipEl.parentNode.removeChild(chipEl);
      chipEl = h('div', 'sab-chip'); const ct = h('div', 'sab-ct'); chipS = h('small'); chipN = h('b'); ct.append(chipS, chipN);
      chipB = h('button'); chipB.type = 'button'; chipB.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); o.onOpenAsk(); });
      chipK = h('div', 'sab-carry'); chipK.hidden = true; chipK.setAttribute('role', 'status');
      chipEl.append(ct, chipB, chipK); host.appendChild(chipEl);
      addEventListener('resize', place);
    }
    chipS.textContent = L('solde');       // the side is on the vitals panel itself
    chipN.textContent = money(state.cash);
    chipB.textContent = ''; chipB.append(h('kbd', null, o.keyLabel), document.createTextNode(L('buy')));
    chipB.hidden = !state.canAsk;
    paintCarry();
    place();
  }

  /* ---------- the end-of-round line ---------- */
  function earnLine(e, cash) {
    if (!earnEl) return;
    earnEl.textContent = '';
    const add = (n, text, cls) => { const s = h('span', cls); s.append(h('b', null, '+' + money(n)), document.createTextNode(' ' + text)); earnEl.append(s); };
    let any = false;
    if (e.win > 0) { add(e.win, L('eWin')); any = true; }
    if (e.loss > 0) { add(e.loss, L('eLoss') + (e.streak > 1 ? ' (' + L('eStreak', { n: e.streak }) + ')' : '')); any = true; }
    if (e.kill > 0) { add(e.kill, e.kills > 1 ? e.kills + ' ' + L('eKills') : L('eKill')); any = true; }
    if (e.plant > 0) { add(e.plant, L('ePlant')); any = true; }
    if (e.defuse > 0) { add(e.defuse, L('eDefuse')); any = true; }
    if (!any) earnEl.append(h('span', null, L('eNothing')));
    if (e.cap) earnEl.append(h('span', 'cap', L('eCap')));
    earnEl.append(h('span', 'tot', L('eTotal', { n: money(cash) })));
    earnEl.classList.add('is-on');
    clearTimeout(earnT); earnT = setTimeout(() => { if (earnEl) earnEl.classList.remove('is-on'); }, 5600);
  }
  function hideEarn() { clearTimeout(earnT); if (earnEl) earnEl.classList.remove('is-on'); }

  return { mount, unmount, open, close, isOpen, refresh, tick, key, flash, say, chip, carry, earnLine, hideEarn, get el() { return root; } };
}
