// FRONT ZÉRO — hover zoom (5/12, the player: « quand on passe la souris dessus, la carte s'agrandit un peu, pas trop, sobre ; sur tout le jeu »).
// One stylesheet, no script per frame: every card-like choice of the menus (modes, maps, classes, outfits, shop items, pass rewards, gear,
// the round's buy menu, the front's objectives and rewards) grows a little under the mouse or with the keyboard focus, with a short ease.
// Small cards grow 4.5 %, the large hub entries 1.8 %. Only with a real mouse (no sticky zoom after a tap on a phone); still under reduced motion.
// New cards opt in with the class `fz-hz` (or `fz-hz-big`). Loaded by main.js (guarded import): if it fails, nothing else changes.
const SMALL = ['.fz-hz', '.fzm-card', '.fzm-map', '.fzs-card', '.fzr-card', '.fzp-rw', '.gxm-it', '.sab-it:not(.is-no)', '.fzh-cls', '.fzw-obj', '.fzk-rc[data-act]', '.fzk-abox .gift[data-act]'];
const BIG = ['.fz-hz-big', '.fzh-card', '.fzh-week', '.fzw-band'];
const OFF = ':not([disabled]):not([aria-disabled="true"]):not(.is-off)';
const all = l => l.map(s => s + OFF).join(',');

export function install() {
  if (typeof document === 'undefined' || document.getElementById('fz-hz-style')) return;
  const css = `
html:not(.fz-nohz) :is(${all(SMALL)}),html:not(.fz-nohz) :is(${all(BIG)}){transition:transform .18s cubic-bezier(.2,.8,.25,1),filter .18s ease-out;backface-visibility:hidden}
@media (hover:hover) and (pointer:fine){
  html:not(.fz-nohz) :is(${all(SMALL)}):hover{transform:scale(1.045);z-index:3}
  html:not(.fz-nohz) :is(${all(BIG)}):hover{transform:scale(1.018);z-index:3}
}
html:not(.fz-nohz) :is(${all(SMALL)}):focus-visible{transform:scale(1.045);z-index:3}
html:not(.fz-nohz) :is(${all(BIG)}):focus-visible{transform:scale(1.018);z-index:3}
@media (prefers-reduced-motion:reduce){html:not(.fz-nohz) :is(${all(SMALL)}),html:not(.fz-nohz) :is(${all(BIG)}){transition:none}}
`;
  const st = document.createElement('style'); st.id = 'fz-hz-style'; st.textContent = css;
  document.head.append(st);       // after the menus' own sheets (they are injected at boot): the zoom wins over their small hover lifts
}
install();
