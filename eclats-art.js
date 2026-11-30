// FRONT ZÉRO — artwork of the « Obtenir des Éclats » screen: five original inline SVG scenes (no file, no download, no external request).
// A shared sprite (gradients + the shard symbol) is added once to the screen; each scene is a layered, lit picture drawn here, ids all start with « fza- ».
// The chests are ARTWORK ONLY: every pack gives a fixed, stated amount, there is no random draw. Motion is plain CSS (classes fza-*), see eclats-ui.js (it stops for reduced motion).
//   scene 0 pack 500    : a small pile of amber shards, soft glow
//   scene 1 pack 1 100  : an ammo-crate style box, lid slightly ajar, shards spilling out
//   scene 2 pack 2 800  : a half-open military chest, golden rays, floating shards
//   scene 3 pack 6 000  : a large open chest overflowing, strong god-rays, sparkles, radial burst
//   scene 4 FRONT+      : the subscription emblem (shield, chevrons, shard, orbiting shards)

const fx = n => Math.round(n * 10) / 10;
/** Shared definitions: gradients, the shard symbol, soft filters. Zero-size so it takes no room (display:none would break gradients in some browsers). */
export const SPRITE = `<svg class="fza-sprite" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
<symbol id="fza-shard" viewBox="0 0 24 24"><path d="M13.2 1.2 20.4 9.6 16.6 22.8 8.1 19.2 3.6 10.2z" fill="#f0ae2e"/><path d="M13.2 1.2 11 12.4 3.6 10.2z" fill="#ffe09a"/><path d="M13.2 1.2 20.4 9.6 11 12.4z" fill="#ffc04a"/><path d="M11 12.4 16.6 22.8 8.1 19.2z" fill="#b8730e"/><path d="M11 12.4 20.4 9.6 16.6 22.8z" fill="#d68c17"/><path d="M13.2 1.2 8.4 8.6 6.2 9.4z" fill="#fff" opacity=".6"/><path d="M13.2 1.2 20.4 9.6" stroke="#fff3c9" stroke-width=".7" fill="none" opacity=".8"/></symbol>
<linearGradient id="fza-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".45" stop-color="#f0ae2e"/><stop offset="1" stop-color="#8a5408"/></linearGradient>
<linearGradient id="fza-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f4f6"/><stop offset=".5" stop-color="#aab2ba"/><stop offset="1" stop-color="#5d646b"/></linearGradient>
<linearGradient id="fza-bronze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c08a"/><stop offset=".5" stop-color="#b8743a"/><stop offset="1" stop-color="#5e3412"/></linearGradient>
<linearGradient id="fza-olive" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d8a52"/><stop offset=".55" stop-color="#55612f"/><stop offset="1" stop-color="#2f3719"/></linearGradient>
<linearGradient id="fza-oliveL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f4a26"/><stop offset="1" stop-color="#1d2211"/></linearGradient>
<linearGradient id="fza-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b7260"/><stop offset=".5" stop-color="#3c4234"/><stop offset="1" stop-color="#1b1e16"/></linearGradient>
<linearGradient id="fza-steelD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#32372a"/><stop offset="1" stop-color="#12140e"/></linearGradient>
<linearGradient id="fza-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".5" stop-color="#ffc54f"/><stop offset="1" stop-color="#e58c14"/></linearGradient>
<linearGradient id="fza-ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff0b8" stop-opacity=".95"/><stop offset=".45" stop-color="#ffc54f" stop-opacity=".42"/><stop offset="1" stop-color="#ffb52e" stop-opacity="0"/></linearGradient>
<radialGradient id="fza-halo0"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".75"/><stop offset=".5" stop-color="#d98a3e" stop-opacity=".3"/><stop offset="1" stop-color="#b8743a" stop-opacity="0"/></radialGradient>
<radialGradient id="fza-halo1"><stop offset="0" stop-color="#fff2cf" stop-opacity=".8"/><stop offset=".5" stop-color="#e9b45a" stop-opacity=".3"/><stop offset="1" stop-color="#c8a060" stop-opacity="0"/></radialGradient>
<radialGradient id="fza-halo2"><stop offset="0" stop-color="#fff0b8" stop-opacity=".9"/><stop offset=".45" stop-color="#ffb52e" stop-opacity=".4"/><stop offset="1" stop-color="#f0ae2e" stop-opacity="0"/></radialGradient>
<radialGradient id="fza-halo3"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".25" stop-color="#ffd36a" stop-opacity=".7"/><stop offset=".6" stop-color="#ff9a1f" stop-opacity=".32"/><stop offset="1" stop-color="#ff7a10" stop-opacity="0"/></radialGradient>
<radialGradient id="fza-gnd"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="fza-b2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="fza-b5" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
</defs></svg>`;

/* ---------- small builders ---------- */
const shard = (x, y, s, rot = 0, extra = '') => `<use href="#fza-shard" x="${x}" y="${y}" width="${s}" height="${s}" transform="rotate(${rot} ${fx(x + s / 2)} ${fx(y + s / 2)})"${extra}/>`;
/** A shard that rises and fades (CSS fza-p), d = delay in seconds. */
const mote = (x, y, s, rot, d, t = 5) => `<g class="fza-p" style="--d:${d}s;--t:${t}s">${shard(x, y, s, rot)}</g>`;
const dot = (x, y, r, d, t = 4.5) => `<circle class="fza-p" style="--d:${d}s;--t:${t}s" cx="${x}" cy="${y}" r="${r}" fill="#ffe7a0"/>`;
const star = (x, y, k, d) => `<g transform="translate(${x} ${y})"><g class="fza-tw" style="--d:${d}s"><path d="M0-${6 * k} 1.5-1.5 ${6 * k} 0 1.5 1.5 0 ${6 * k} -1.5 1.5 -${6 * k} 0 -1.5-1.5z" fill="#fffbe6"/></g></g>`;
const rays = (cx, cy, angles, len, w) => angles.map(a => `<polygon points="${cx},${cy} ${cx - w},${cy - len} ${cx + w},${cy - len}" transform="rotate(${a} ${cx} ${cy})" fill="url(#fza-ray)"/>`).join('');
const spread = (n, from, to) => Array.from({ length: n }, (_, i) => fx(from + (to - from) * (n === 1 ? .5 : i / (n - 1))));
const ground = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#fza-gnd)"/>`;
const rivet = (x, y, r = 1.7, f = '#c9d0c0') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" opacity=".85"/><circle cx="${x - .4}" cy="${y - .5}" r="${r * .45}" fill="#fff" opacity=".6"/>`;
const chev = (x, y, w, f = '#f0ae2e') => `<path d="M${x} ${y}l${w / 2} ${w * .55} ${w / 2} -${w * .55} 0 ${w * .38} -${w / 2} ${w * .55} -${w / 2} -${w * .55}z" fill="${f}"/>`;

/* ---------- scene 0: a small pile of shards (bronze) ---------- */
const s0 = () => `<g transform="translate(-42 -48) scale(1.35)">
<ellipse class="fza-breathe" cx="120" cy="112" rx="78" ry="46" fill="url(#fza-halo0)"/>
${ground(120, 140, 64, 8)}
<g class="fza-sway" style="--o:120px 120px">${rays(120, 120, spread(5, -26, 26), 78, 7)}</g>
${shard(54, 112, 22, -38)}${shard(166, 112, 22, 34)}
${shard(70, 96, 36, -24)}${shard(136, 90, 40, 22)}
${shard(98, 70, 50, 4)}
${shard(78, 112, 28, -10)}${shard(118, 106, 30, 12)}${shard(100, 118, 22, -4)}${shard(144, 118, 22, 28)}
${mote(104, 78, 9, 10, 0.2, 5)}${mote(134, 82, 7, -20, 2.1, 5.5)}${dot(92, 84, 1.6, 1.2)}${dot(150, 92, 1.4, 3)}
${star(86, 66, 1.1, 0.4)}${star(156, 80, .8, 1.7)}</g>`;

/* ---------- scene 1: an ammo crate, lid ajar, shards spilling (silver trim) ---------- */
const s1 = () => `
<ellipse class="fza-breathe" cx="120" cy="92" rx="84" ry="52" fill="url(#fza-halo1)"/>
${ground(120, 150, 84, 9)}
<g class="fza-sway" style="--o:120px 90px">${rays(120, 90, spread(7, -34, 34), 84, 7.5)}</g>
<polygon points="70,90 170,90 163,56 77,56" fill="url(#fza-oliveL)" stroke="#12150b" stroke-width="1.4" stroke-linejoin="round"/>
<polygon points="77,56 163,56 161,61 79,61" fill="#9aa66a" opacity=".85"/>
<path d="M88 66h64M86 76h68" stroke="#0f1209" stroke-width="1.2" opacity=".5"/>
${rivet(82, 66)}${rivet(158, 66)}
<polygon points="66,92 174,92 181,108 59,108" fill="url(#fza-in)" stroke="#2a2f19" stroke-width="1.6" stroke-linejoin="round"/>
<polygon points="66,92 174,92 170,98 70,98" fill="#fff8d8" opacity=".9"/>
<line x1="66" y1="92" x2="174" y2="92" stroke="#fff" stroke-width="2.2" opacity=".85" filter="url(#fza-b2)"/>
${shard(78, 62, 34, -16)}${shard(104, 52, 44, 5)}${shard(138, 62, 34, 18)}${shard(122, 74, 26, -6)}
<polygon points="59,108 181,108 178,150 62,150" fill="url(#fza-olive)" stroke="#161a0d" stroke-width="1.4" stroke-linejoin="round"/>
<polygon points="59,108 181,108 180,113 60,113" fill="#a2af70"/>
<rect x="62" y="113" width="8" height="37" fill="#1d2311" opacity=".55"/><rect x="170" y="113" width="8" height="37" fill="#1d2311" opacity=".55"/>
<path d="M63 128h114M63 142h114" stroke="#1b2010" stroke-width="1.5" opacity=".55"/>
<rect x="105" y="116" width="30" height="20" rx="3" fill="url(#fza-silver)" stroke="#2b2f34" stroke-width="1.2"/>
<rect x="111" y="122" width="18" height="8" rx="1.5" fill="#1d2025"/><rect x="113" y="124" width="14" height="4" rx="1" fill="#f0ae2e"/>
${chev(74, 119, 14)}${chev(74, 129, 14)}
<g fill="#d7dcc7" opacity=".85"><rect x="146" y="120" width="22" height="3"/><rect x="146" y="126" width="16" height="3"/><rect x="146" y="132" width="20" height="3"/></g>
${rivet(68, 118)}${rivet(172, 118)}${rivet(68, 144)}${rivet(172, 144)}
${shard(148, 112, 28, 26)}${shard(172, 130, 24, 44)}${shard(46, 134, 22, -32)}${shard(60, 140, 16, 12)}${shard(150, 138, 20, -8)}
${mote(98, 56, 8, 16, 0.3, 5)}${mote(142, 50, 9, -14, 2.4, 5.4)}${dot(120, 50, 1.6, 1.4)}${dot(84, 60, 1.4, 3.2)}${star(166, 62, 1, 0.8)}${star(76, 50, .8, 2.2)}`;

/* ---------- scene 2: a half-open military chest, golden rays, floating shards (gold) ---------- */
const s2 = () => `
<ellipse class="fza-breathe" cx="120" cy="86" rx="100" ry="64" fill="url(#fza-halo2)"/>
${ground(120, 154, 92, 9)}
<g class="fza-sway" style="--o:120px 94px">${rays(120, 94, spread(9, -48, 48), 98, 9)}</g>
<g class="fza-sway2" style="--o:120px 94px" opacity=".7">${rays(120, 94, spread(6, -40, 40), 80, 5)}</g>
<path d="M56 94 64 46Q120 30 176 46L184 94Z" fill="url(#fza-steelD)" stroke="#0e100a" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M68 90 74 54Q120 42 166 54L172 90Z" fill="url(#fza-steel)" opacity=".9"/>
<path d="M64 46Q120 30 176 46" fill="none" stroke="url(#fza-gold)" stroke-width="3.2"/>
<path d="M92 44 88 90M148 44 152 90" stroke="url(#fza-gold)" stroke-width="3"/>
<path d="M120 40V90" stroke="#0e100a" stroke-width="1.2" opacity=".45"/>
${rivet(90, 56, 1.8, '#ffd77f')}${rivet(150, 56, 1.8, '#ffd77f')}${rivet(120, 52, 1.8, '#ffd77f')}
<polygon points="54,94 186,94 194,110 46,110" fill="url(#fza-in)" stroke="#1d200f" stroke-width="1.6" stroke-linejoin="round"/>
<ellipse cx="120" cy="96" rx="52" ry="7" fill="#fff" opacity=".85" filter="url(#fza-b2)"/>
${shard(70, 66, 30, -26)}${shard(88, 52, 38, -10)}${shard(112, 36, 52, 4)}${shard(144, 50, 40, 16)}${shard(160, 68, 28, 30)}${shard(122, 66, 34, -4)}${shard(98, 70, 30, -18)}
<polygon points="46,110 194,110 189,152 51,152" fill="url(#fza-steel)" stroke="#0c0e08" stroke-width="1.6" stroke-linejoin="round"/>
<polygon points="46,110 194,110 193,118 47,118" fill="url(#fza-gold)"/>
<rect x="48" y="140" width="144" height="12" fill="#12140e" opacity=".55"/>
<g fill="url(#fza-gold)" stroke="#5d3705" stroke-width=".8"><rect x="68" y="118" width="12" height="34"/><rect x="160" y="118" width="12" height="34"/></g>
<g fill="#0c0e08" opacity=".35"><rect x="82" y="118" width="3" height="34"/><rect x="155" y="118" width="3" height="34"/></g>
<rect x="104" y="120" width="32" height="26" rx="4" fill="url(#fza-gold)" stroke="#5d3705" stroke-width="1.2"/>
<circle cx="120" cy="131" r="4.2" fill="#2a1a04"/><path d="M118.4 133h3.2l1 6h-5.2z" fill="#2a1a04"/>
${rivet(74, 126, 1.7, '#ffe9a6')}${rivet(74, 144, 1.7, '#ffe9a6')}${rivet(166, 126, 1.7, '#ffe9a6')}${rivet(166, 144, 1.7, '#ffe9a6')}
<path d="M46 110 46 150M194 110 194 150" stroke="url(#fza-gold)" stroke-width="3"/>
${shard(168, 126, 28, 28)}${shard(30, 134, 24, -26)}${shard(46, 144, 18, 14)}${shard(196, 142, 20, 40)}
${mote(86, 50, 9, 8, 0.1, 5)}${mote(150, 40, 8, -16, 1.6, 5.6)}${mote(112, 28, 11, 12, 3.1, 6)}${mote(168, 56, 7, 24, 4, 5.2)}
${dot(70, 44, 1.6, .8)}${dot(176, 36, 1.8, 2.6)}${dot(130, 20, 1.5, 3.7)}${star(60, 60, 1.2, .3)}${star(182, 52, 1, 1.6)}${star(120, 24, 1.4, 2.4)}`;

/* ---------- scene 3: a large open chest overflowing, god-rays, burst (legendary amber) ---------- */
const s3 = () => `
<circle class="fza-breathe" cx="120" cy="82" r="112" fill="url(#fza-halo3)"/>
${ground(120, 156, 104, 9)}
<g class="fza-spin" style="--o:120px 82px" opacity=".9">${rays(120, 82, spread(16, 0, 337.5), 150, 8)}</g>
<g class="fza-spin fza-rev" style="--o:120px 82px" opacity=".55">${rays(120, 82, spread(12, 15, 345), 108, 5)}</g>
<circle class="fza-breathe" cx="120" cy="82" r="60" fill="none" stroke="#ffe7a0" stroke-width=".8" opacity=".35"/>
<path d="M44 104 52 36Q120 14 188 36L196 104Z" fill="url(#fza-steelD)" stroke="#0e100a" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M58 100 63 46Q120 28 177 46L182 100Z" fill="url(#fza-steel)" opacity=".92"/>
<path d="M50 38Q120 16 190 38" fill="none" stroke="url(#fza-gold)" stroke-width="4"/>
<path d="M84 34 80 100M156 34 160 100" stroke="url(#fza-gold)" stroke-width="3.4"/>
<circle cx="120" cy="64" r="15" fill="#1b1e16" stroke="url(#fza-gold)" stroke-width="2.4"/>
<path d="M120 53l3.2 7.4 8 .8-6 5.4 1.8 7.8-7-4.2-7 4.2 1.8-7.8-6-5.4 8-.8z" fill="url(#fza-gold)"/>
${rivet(70, 50, 2, '#ffe9a6')}${rivet(170, 50, 2, '#ffe9a6')}${rivet(96, 38, 1.8, '#ffe9a6')}${rivet(144, 38, 1.8, '#ffe9a6')}
<polygon points="40,106 200,106 210,124 30,124" fill="url(#fza-in)" stroke="#1d200f" stroke-width="1.6" stroke-linejoin="round"/>
<ellipse cx="120" cy="104" rx="66" ry="12" fill="#fff" opacity=".95" filter="url(#fza-b5)"/>
${shard(40, 78, 30, -34)}${shard(150, 70, 36, 30)}${shard(176, 80, 28, 42)}${shard(58, 66, 38, -20)}
${shard(84, 52, 50, -12)}${shard(146, 46, 46, 14)}${shard(106, 28, 66, 3)}${shard(70, 82, 38, -28)}${shard(134, 76, 40, 20)}${shard(100, 80, 44, -6)}${shard(160, 88, 30, 36)}
<polygon points="30,124 210,124 204,158 36,158" fill="url(#fza-steel)" stroke="#0c0e08" stroke-width="1.8" stroke-linejoin="round"/>
<polygon points="30,124 210,124 209,133 31,133" fill="url(#fza-gold)"/>
<rect x="34" y="146" width="172" height="12" fill="#12140e" opacity=".5"/>
<g fill="url(#fza-gold)" stroke="#5d3705" stroke-width=".8"><rect x="54" y="133" width="14" height="25"/><rect x="172" y="133" width="14" height="25"/><rect x="92" y="133" width="8" height="25"/><rect x="140" y="133" width="8" height="25"/></g>
<rect x="105" y="134" width="30" height="22" rx="4" fill="url(#fza-gold)" stroke="#5d3705" stroke-width="1.2"/>
<circle cx="120" cy="143" r="3.8" fill="#2a1a04"/><path d="M118.5 145h3l1 6h-5z" fill="#2a1a04"/>
<path d="M30 124 36 158M210 124 204 158" stroke="url(#fza-gold)" stroke-width="3.6"/>
${rivet(61, 140, 1.8, '#ffe9a6')}${rivet(61, 152, 1.8, '#ffe9a6')}${rivet(179, 140, 1.8, '#ffe9a6')}${rivet(179, 152, 1.8, '#ffe9a6')}
${shard(24, 112, 34, -30)}${shard(176, 104, 36, 30)}${shard(190, 130, 28, 48)}${shard(10, 136, 26, -42)}${shard(34, 140, 22, 10)}${shard(204, 146, 20, 24)}${shard(46, 126, 24, -12)}${shard(150, 126, 26, 12)}
${mote(78, 36, 10, 8, 0.1, 5)}${mote(160, 30, 9, -16, 1.3, 5.6)}${mote(120, 10, 12, 12, 2.8, 6.2)}${mote(52, 54, 8, -20, 3.6, 5.2)}${mote(188, 50, 8, 24, 4.4, 5.4)}${mote(100, 18, 7, 0, 5.2, 5)}
${dot(66, 28, 1.8, .6)}${dot(176, 20, 1.8, 2.2)}${dot(142, 12, 1.5, 3.4)}${dot(30, 70, 1.6, 4.1)}${dot(214, 66, 1.6, 1.1)}
${star(52, 40, 1.5, .2)}${star(190, 34, 1.3, 1)}${star(120, 8, 1.7, 1.8)}${star(210, 96, 1.1, 2.6)}${star(24, 92, 1.1, 3.2)}${star(150, 22, 1, 2)}`;

/* ---------- scene 4: FRONT+ emblem ---------- */
const s4 = () => `
<circle class="fza-breathe" cx="120" cy="84" r="100" fill="url(#fza-halo2)"/>
<g class="fza-spin" style="--o:120px 84px" opacity=".85">${rays(120, 84, spread(14, 0, 334), 130, 7)}</g>
<g class="fza-spin fza-rev" style="--o:120px 84px"><polygon points="120,20 175,52 175,116 120,148 65,116 65,52" fill="none" stroke="#f0ae2e" stroke-width="1.4" stroke-dasharray="3 7" opacity=".85"/></g>
<polygon points="120,10 184,47 184,121 120,158 56,121 56,47" fill="none" stroke="#ffd77f" stroke-width=".8" opacity=".4"/>
${ground(120, 160, 56, 6)}
<path d="M120 24 156 36V84Q156 116 120 138 84 116 84 84V36Z" fill="url(#fza-steel)" stroke="url(#fza-gold)" stroke-width="3.2" stroke-linejoin="round"/>
<path d="M120 33 148 43V84Q148 109 120 127 92 109 92 84V43Z" fill="url(#fza-steelD)" stroke="#0e100a" stroke-width="1.2"/>
${chev(104, 44, 32, '#d7dcc7')}${chev(104, 53, 32, '#f0ae2e')}
<g class="fza-bob">${shard(98, 66, 44, 8)}</g>
<g transform="translate(150 118)"><circle r="13" fill="url(#fza-gold)" stroke="#5d3705" stroke-width="1.4"/><path d="M-6 0h12M0-6v12" stroke="#2a1a04" stroke-width="3.4" stroke-linecap="round"/></g>
<g class="fza-spin" style="--o:120px 84px">${shard(114, 6, 14, 0)}${shard(194, 80, 12, 40)}${shard(40, 90, 12, -30)}</g>
<g class="fza-spin fza-rev" style="--o:120px 84px">${shard(114, 148, 10, 0)}${shard(44, 38, 10, -20)}</g>
${mote(70, 100, 8, -10, 0.4, 5.2)}${mote(176, 112, 8, 14, 2.4, 5.6)}${dot(60, 60, 1.6, 1)}${dot(184, 52, 1.6, 2.8)}${star(66, 46, 1.2, .4)}${star(182, 96, 1.2, 1.6)}`;

const SCENES = [s0, s1, s2, s3, s4];
/** The picture of a pack (0..3) or of FRONT+ (4): a ready <svg> string, decorative (aria-hidden). */
export const art = k => `<svg class="fza fza-s${k}" viewBox="0 0 240 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${SCENES[k]()}</svg>`;
export const ART_COUNT = SCENES.length;
