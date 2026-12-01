// FRONT ZÉRO — reticles of the high-zoom optics (x3 prism, x6 long scope) on the existing scope overlay (#hud [data-h="scope"], next.html).
// The overlay keeps its classic thin cross for the x4 and the built-in sniper scopes; a mounted x3 or x6 sets data-k on it and gets its own
// aperture and reticle. Pure CSS with inline SVG, injected once: no canvas, no image request, no cost per frame.
const C = '#ff4026';       // illuminated parts
const svg = body => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${body}</svg>`)}")`;
/* x3 prism: an illuminated chevron whose tip is the aim point, three drop marks under it, heavy black posts at the sides and below */
const X3 = svg(`<g fill="none" stroke-linecap="round">
<path d="M90.5 110.5L100 100L109.5 110.5" stroke="${C}" stroke-width="2.2"/>
<path d="M94 119H106M95.5 129H104.5M97 138H103" stroke="${C}" stroke-width="1.6"/>
<path d="M0 100H70M130 100H200M100 150V200" stroke="#0b0b0b" stroke-width="4.5"/>
<path d="M70 100H80M120 100H130" stroke="#0b0b0b" stroke-width="1.2"/>
</g>`);
/* x6 long scope: fine cross with ranging dots, thick posts toward the edge, a small lit centre dot */
const X6 = svg(`<g stroke="#070707" fill="none">
<path d="M42 100H158M100 42V158" stroke-width=".55"/>
<path d="M0 100H42M158 100H200M100 0V42M100 158V200" stroke-width="3.6"/>
</g><g fill="#070707">${[-48, -36, -24, -12, 12, 24, 36, 48].map(d => `<circle cx="${100 + d * .9}" cy="100" r="1.05"/><circle cx="100" cy="${100 + d * .9}" r="1.05"/>`).join('')}</g>
<circle cx="100" cy="100" r=".95" fill="${C}"/>`);
const CSS = `
#hud [data-h="scope"][data-k="x3"]{background:radial-gradient(circle at center,transparent 0 30vh,rgba(0,0,0,.42) 36.6vh,#000 37vh)}
#hud [data-h="scope"][data-k="x3"]:after{background:${X3} center/74vh 74vh no-repeat}
#hud [data-h="scope"][data-k="x6"]{background:radial-gradient(circle at center,rgba(70,104,120,.07) 0 28vh,rgba(0,0,0,.62) 33vh,#000 33.4vh)}
#hud [data-h="scope"][data-k="x6"]:after{background:${X6} center/67vh 67vh no-repeat}
`;
export const RETICLE_KINDS = ['x3', 'x6'];
let done = false;
export function ensureScopeCss() {
  if (done || typeof document === 'undefined') return; done = true;
  const s = document.createElement('style'); s.id = 'fz-att-scope'; s.textContent = CSS; document.head.append(s);
}
/** The overlay kind for a carried weapon definition: 'x3' | 'x6', or '' (classic cross). */
export const scopeKind = def => (def && RETICLE_KINDS.includes(def.scope) ? def.scope : '');
/** Puts the right reticle on the overlay element while it shows. A failure leaves the classic cross. */
export function scopeReticle(el, kind) {
  try {
    if (!el) return; const k = RETICLE_KINDS.includes(kind) ? kind : '';
    if ((el.dataset.k || '') === k) return;
    if (k) { ensureScopeCss(); el.dataset.k = k; } else delete el.dataset.k;
  } catch { /* the classic cross stays */ }
}
