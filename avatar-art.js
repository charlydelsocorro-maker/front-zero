// FRONT ZÉRO — the profile pictures, drawn here as small vector images (64 × 64 SVG, a few hundred bytes each, no image file, no font).
// Every picture is original to FRONT ZÉRO: our own helmets, masks, insignia, animals and the game's own battlefields; the two faction
// emblems are the ones of front-factions.js. No photo, no real person, no character or logo of another game.
// avatarSvg(id, size) -> an SVG string (decorative: aria-hidden). Gradient ids are unique per drawing, so the same picture can be shown many times.
// The list and the lock rules live in avatar-data.js (shared with the server).
import { CANDIDATES, emblem } from './front-factions.js?v=rc10.13';
import './avatar-data.js?v=rc10.13';

let SEQ = 0;
const f = n => +n.toFixed(2);
/* ---------- helpers ---------- */
const lin = (u, k, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `<linearGradient id="${u}${k}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const rad = (u, k, stops, cx = 0.5, cy = 0.4, r = 0.75) => `<radialGradient id="${u}${k}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
const url = (u, k) => `url(#${u}${k})`;
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const S = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra ? ' ' + extra : ''}/>`;
const poly = (pts, fill, extra = '') => `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const C = (cx, cy, r, fill, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const E = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const mx = p => [64 - p[0], p[1]];
/** Symmetric low-poly face: each facet [points of the left half, light colour, shadow colour for its mirror]. */
const facets = list => list.map(([pts, a, b]) => poly(pts, a) + poly(pts.map(mx), b === undefined ? a : b)).join('');
/** Background: a lit plate, a soft vignette, the rim. */
function plate(u, top, bottom, glow) {
  return { defs: rad(u, 'bg', [[0, top], [1, bottom]], 0.5, 0.32, 0.85) + rad(u, 'vg', [[0.62, '#000', 0], [1, '#000', 0.42]], 0.5, 0.5, 0.72) + (glow ? rad(u, 'gl', [[0, glow, 0.55], [1, glow, 0]], 0.5, 0.42, 0.5) : ''),
    under: `<rect width="64" height="64" rx="12" fill="${url(u, 'bg')}"/>` + (glow ? `<rect width="64" height="64" rx="12" fill="${url(u, 'gl')}"/>` : ''),
    over: `<rect width="64" height="64" rx="12" fill="${url(u, 'vg')}"/><rect x=".75" y=".75" width="62.5" height="62.5" rx="11.25" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"/>` };
}
/** A full picture: plate + body; the body may add gradients to defs. */
const pic = (u, bg, defs, body) => { const p = plate(u, ...bg); return `<defs>${p.defs}${defs}</defs><clipPath id="${u}cl"><rect width="64" height="64" rx="12"/></clipPath>${p.under}<g clip-path="url(#${u}cl)">${body}</g>${p.over}`; };
/** A landscape picture: the sky replaces the plate. */
const scene = (u, sky, defs, body) => `<defs>${lin(u, 'sk', sky)}${rad(u, 'vg', [[0.62, '#000', 0], [1, '#000', 0.4]], 0.5, 0.5, 0.72)}${defs}</defs><clipPath id="${u}cl"><rect width="64" height="64" rx="12"/></clipPath><g clip-path="url(#${u}cl)"><rect width="64" height="64" fill="${url(u, 'sk')}"/>${body}</g><rect width="64" height="64" rx="12" fill="${url(u, 'vg')}"/><rect x=".75" y=".75" width="62.5" height="62.5" rx="11.25" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"/>`;

/* ---------- helmets and masks ---------- */
function helmet(u, c1, c2, rim, band) {       // the combat helmet shell, lit from the top left
  return { defs: lin(u, 'hm', [[0, c1], [1, c2]], 0.2, 0, 0.8, 1),
    body: P('M11 37C11 21 20 11 32 11C44 11 53 21 53 37C53 39 51 40.5 49 40.5H15C13 40.5 11 39 11 37Z', url(u, 'hm'))
      + P('M12.4 28.6C19 26.6 45 26.6 51.6 28.6L52.2 32.4C45 30.4 19 30.4 11.8 32.4Z', band)
      + P('M9 37.6C9 36 10.3 35 12 35H52C53.7 35 55 36 55 37.6C55 40.2 53.2 41.8 50.4 41.8H13.6C10.8 41.8 9 40.2 9 37.6Z', rim)
      + P('M19.5 21C22.6 15.8 27.6 13.4 33 13.3C27.2 16.4 23.2 20.4 21.2 26.4Z', '#fff', 'opacity=".2"') };
}
const ART = {
  casque(u) {
    const h = helmet(u, '#86965f', '#3d4a2c', '#323c24', '#262e1b');
    return pic(u, ['#5a6a44', '#161c10'], h.defs,
      P('M8 64C10 53 19 48.5 32 48.5S54 53 56 64Z', '#20271a') + P('M21 37C21 46.5 26 53 32 53S43 46.5 43 37Z', '#14180f')
      + h.body + `<rect x="27.5" y="18.5" width="9" height="4.4" rx="1" fill="#d2bb72" opacity=".85"/>` + S('M15.4 41.6C17.4 49.4 23.4 54.4 32 55.2C40.6 54.4 46.6 49.4 48.6 41.6', '#232a19', 2));
  },
  'casque-nuit'(u) {
    const h = helmet(u, '#5b6878', '#262d37', '#1f252d', '#171b21');
    return pic(u, ['#23453c', '#060c0b'], h.defs + rad(u, 'lz', [[0, '#d6ffd9'], [0.35, '#6dff86'], [1, '#0f5a22']], 0.4, 0.35, 0.7),
      P('M8 64C10 53 19 48.5 32 48.5S54 53 56 64Z', '#161b17') + P('M21 37C21 46.5 26 53 32 53S43 46.5 43 37Z', '#0d100e') + h.body
      + `<rect x="27.6" y="21" width="8.8" height="7" rx="1.6" fill="#191d22"/><rect x="30" y="27.5" width="4" height="6" fill="#2a3038"/><rect x="20.5" y="32.6" width="23" height="9.6" rx="3.4" fill="#2b3139"/>`
      + C(26, 37.6, 5.4, '#121519') + C(38, 37.6, 5.4, '#121519') + C(26, 37.6, 3.6, url(u, 'lz')) + C(38, 37.6, 3.6, url(u, 'lz')) + C(24.9, 36.4, 1.1, '#fff', 'opacity=".85"') + C(36.9, 36.4, 1.1, '#fff', 'opacity=".85"'));
  },
  'masque-gaz'(u) {
    return pic(u, ['#4f5a57', '#111514'], lin(u, 'mk', [[0, '#6a6f5c'], [1, '#2c2f27']], 0.3, 0, 0.7, 1) + rad(u, 'ln', [[0, '#d9f3f1'], [0.5, '#6fa6a8'], [1, '#1f3d41']], 0.35, 0.3, 0.8),
      P('M13 64C11 40 15.5 13.5 32 11.5C48.5 13.5 53 40 51 64Z', '#232820') + S('M18.5 30.5L12.5 26.5M45.5 30.5L51.5 26.5', '#151812', 3.2)
      + P('M19 27C19 18.6 25 15 32 15S45 18.6 45 27L46 40C46 49 40 55 32 56C24 55 18 49 18 40Z', url(u, 'mk'))
      + E(25.4, 31, 6.4, 6.8, '#191b16') + E(38.6, 31, 6.4, 6.8, '#191b16') + E(25.4, 31, 4.6, 5, url(u, 'ln')) + E(38.6, 31, 4.6, 5, url(u, 'ln'))
      + P('M22.6 28.4C23.4 26.8 24.8 26.2 26.2 26.3C25 27.4 24.2 28.6 23.9 30.3Z', '#fff', 'opacity=".7"') + P('M35.8 28.4C36.6 26.8 38 26.2 39.4 26.3C38.2 27.4 37.4 28.6 37.1 30.3Z', '#fff', 'opacity=".7"')
      + C(32, 41, 3.2, '#2a2d25') + C(32, 41, 1.6, '#151712')
      + P('M25.6 45.2H38.4V54.4A3 3 0 0 1 35.4 57.4H28.6A3 3 0 0 1 25.6 54.4Z', '#41463a') + S('M26.6 48.4H37.4M26.6 51.4H37.4M26.6 54.2H37.4', '#22251e', 1.1)
      + P('M24 19.5C26.5 17.6 29.2 16.8 32 16.8C29 18.6 27 20.6 25.6 23.4Z', '#fff', 'opacity=".14"'));
  },
  cagoule(u) {
    return pic(u, ['#3d434c', '#0e1013'], lin(u, 'kn', [[0, '#2c3138'], [1, '#121418']], 0.3, 0, 0.7, 1),
      P('M5 64C7 55 13 51 22 49L42 49C51 51 57 55 59 64Z', '#262b22') + P('M14 64L22 49H26L20 64ZM50 64L42 49H38L44 64Z', '#1a1d17')
      + P('M16 52C14 42 15 28 20 19.5C23.6 13.2 27.6 10.6 32 10.6S40.4 13.2 44 19.5C49 28 50 42 48 52C43 55.5 38 57 32 57S21 55.5 16 52Z', url(u, 'kn'))
      + S('M22 15.5C21 26 21 42 22.5 54M27 12.2C26.5 26 26.5 42 27.2 56.2M32 11V57M37 12.2C37.5 26 37.5 42 36.8 56.2M42 15.5C43 26 43 42 41.5 54', '#3a4049', 0.7, 'opacity=".55"')
      + P('M19 30C24 26.8 40 26.8 45 30C44 35.4 40 37.4 32 37.4S20 35.4 19 30Z', '#7a5c47') + P('M19 30C24 26.8 40 26.8 45 30C40 29 24 29 19 30Z', '#3c2c22')
      + E(26, 32.2, 3.3, 2, '#efe8d6') + E(38, 32.2, 3.3, 2, '#efe8d6') + C(26.6, 32.2, 1.35, '#2a1f17') + C(38.6, 32.2, 1.35, '#2a1f17')
      + P('M24 14.6C26.6 12.6 29.4 11.8 32 11.8C29.4 13.6 27.6 15.8 26.6 18.8Z', '#fff', 'opacity=".12"'));
  },
  beret(u) {
    return pic(u, ['#6e2a33', '#1a090c'], lin(u, 'br', [[0, '#a63a48'], [1, '#4b1219']], 0.1, 0, 0.9, 1) + lin(u, 'bd', [[0, '#f6dc8a'], [1, '#b0832a']]),
      P('M14 64C14 53 21 46.5 32 46.5S50 53 50 64Z', '#1d1a16') + E(32, 39.5, 11.5, 12.5, '#17130f')
      + P('M12.5 30.4C12.2 22 21.6 15.6 34.2 15.4C46.6 15.2 54.6 20.8 54.2 27C53.9 31 50 33 44 33.2L20 34.2C15.8 34.3 12.6 33.2 12.5 30.4Z', url(u, 'br'))
      + P('M16.6 31.6C25 34 40 33.6 47.4 31.6L47.6 35C40 37.2 25 37.4 16.4 35.1Z', '#2a0b10')
      + P('M21 24.2L25.6 21.8L30.2 24.2V28.6C30.2 31.8 28 33.4 25.6 34.4C23.2 33.4 21 31.8 21 28.6Z', url(u, 'bd')) + poly([[25.6, 24], [26.4, 26.4], [28.8, 26.4], [26.9, 27.8], [27.6, 30.2], [25.6, 28.8], [23.6, 30.2], [24.3, 27.8], [22.4, 26.4], [24.8, 26.4]], '#6b1520')
      + P('M24 19.4C30 16.6 38 16.4 44 18.2C37 18 30 19 25.4 21.6Z', '#fff', 'opacity=".16"'));
  },
  tankiste(u) {
    return pic(u, ['#5d5236', '#17130b'], lin(u, 'lt', [[0, '#6b5238'], [1, '#2e2217']], 0.2, 0, 0.8, 1) + rad(u, 'gg', [[0, '#ffe39a'], [0.5, '#e0952a'], [1, '#6a3d08']], 0.35, 0.3, 0.8),
      P('M8 64C10 54 19 49.5 32 49.5S54 54 56 64Z', '#231d14') + P('M20 40C20 48 25 53.4 32 53.4S44 48 44 40Z', '#14110c')
      + P('M14 41C13 24 21 12.6 32 12.6S51 24 50 41Z', url(u, 'lt'))
      + S('M25.6 13.6C23.8 22 23.6 32 24.6 41M38.4 13.6C40.2 22 40.4 32 39.4 41M32 12.8V41M19 18C16.8 25 16.4 33 17 41M45 18C47.2 25 47.6 33 47 41', '#22190f', 1.6)
      + P('M13.2 33.6C10 40 11 48.4 16.2 50.6H19.4V36.2Z', '#33281b') + P('M50.8 33.6C54 40 53 48.4 47.8 50.6H44.6V36.2Z', '#2a2116')
      + P('M13.4 26.6C22 23.6 42 23.6 50.6 26.6V31.2C42 28.2 22 28.2 13.4 31.2Z', '#17130e')
      + C(25, 28.2, 6, '#262422') + C(39, 28.2, 6, '#262422') + C(25, 28.2, 4.3, url(u, 'gg')) + C(39, 28.2, 4.3, url(u, 'gg')) + C(23.6, 26.7, 1.2, '#fff', 'opacity=".8"') + C(37.6, 26.7, 1.2, '#fff', 'opacity=".8"')
      + P('M21.5 17C24 14.4 27.6 13.4 31 13.4C27.6 15.2 25.2 17.4 23.6 20.6Z', '#fff', 'opacity=".16"'));
  },
  pilote(u) {
    return pic(u, ['#3d6188', '#0b131d'], lin(u, 'ph', [[0, '#f4f6f8'], [1, '#8d97a1']], 0.2, 0, 0.8, 1) + lin(u, 'vs', [[0, '#ffe08e'], [0.45, '#e2682a'], [1, '#3d1530']], 0, 0, 0.3, 1),
      P('M8 64C10 54 19 50 32 50S54 54 56 64Z', '#2c3a2f') + S('M32 53C32 58 36.5 60.4 41 64', '#1d2328', 3.4)
      + P('M12 38C11 21 21 10 32 10S53 21 52 38C52 44 47 48 41 48H23C17 48 12 44 12 38Z', url(u, 'ph')) + `<rect x="30" y="10.4" width="4" height="9" fill="#c23a2c"/>`
      + P('M16 30C18 22.8 25 19.8 32 19.8S46 22.8 48 30C46 38 40 40.2 32 40.2S18 38 16 30Z', url(u, 'vs'))
      + P('M19.6 28.2C21.6 24.8 25.4 22.6 29.6 22.2C26.2 24.2 24 26.6 22.6 30.2Z', '#fff', 'opacity=".55"') + S('M17.4 33.6C22 37.6 42 37.6 46.6 33.6', '#fff', 0.8, 'opacity=".35"')
      + P('M25 41.4C25 38.2 28 37 32 37S39 38.2 39 41.4L38 49C37.4 52 35.4 53.4 32 53.4S26.6 52 26 49Z', '#3b4148') + C(32, 45.4, 2.2, '#22272c')
      + P('M20 18C23.4 13.4 28 11.6 33 11.6C28 14 24.6 16.8 22.4 21Z', '#fff', 'opacity=".5"'));
  },
  demineur(u) {
    const stripes = [0, 1, 2, 3, 4, 5, 6, 7].map(i => poly([[i * 9 - 6, 64], [i * 9 - 1, 56.5], [i * 9 + 3.5, 56.5], [i * 9 - 1.5, 64]], '#f0c22e')).join('');
    return pic(u, ['#5f521e', '#171305'], lin(u, 'dh', [[0, '#68744d'], [1, '#2a3020']], 0.2, 0, 0.8, 1) + lin(u, 'dv', [[0, '#b7dadb'], [0.55, '#4f7c84'], [1, '#1b3138']], 0, 0, 0.4, 1),
      P('M6 64C6 52 13.6 45.6 22 44H42C50.4 45.6 58 52 58 64Z', '#3d4632') + S('M14 52C22 48.6 42 48.6 50 52', '#2a3122', 1.2, 'stroke-dasharray="2 2"')
      + `<rect x="0" y="56.5" width="64" height="8" fill="#1d1b14"/>` + stripes
      + P('M12 44C10 24 19 9 32 9S54 24 52 44Z', url(u, 'dh'))
      + P('M17 24C17 21.2 19 20 22 20H42C45 20 47 21.2 47 24L46 37C46 40 44 41.2 41 41.2H23C20 41.2 18 40 18 37Z', '#1b2018')
      + P('M18.8 24.6C18.8 22.6 20.4 21.8 22.6 21.8H41.4C43.6 21.8 45.2 22.6 45.2 24.6L44.4 36.4C44.2 38.6 42.8 39.4 40.6 39.4H23.4C21.2 39.4 19.8 38.6 19.6 36.4Z', url(u, 'dv'))
      + poly([[24, 22], [30, 22], [22, 39], [20.4, 36]], '#fff', 'opacity=".22"') + poly([[33, 22], [36, 22], [28, 39], [25, 39]], '#fff', 'opacity=".12"')
      + P('M20 17C23 12.6 27.4 10.6 32 10.6C27.8 13 25 15.6 23.2 19.2Z', '#fff', 'opacity=".16"'));
  },
  /* ---------- the two sides of the living front (front-factions.js emblems) ---------- */
  vigie(u) { return factionPic(u, 'vigie'); },
  fournaise(u) { return factionPic(u, 'fournaise'); },
  /* ---------- insignia ---------- */
  chevrons(u) {
    const ch = y => P(`M13 ${y + 11}L32 ${y}L51 ${y + 11}V${y + 17.4}L32 ${y + 6.4}L13 ${y + 17.4}Z`, url(u, 'gd'), 'stroke="#5d4210" stroke-width=".8" stroke-linejoin="round"') + P(`M13 ${y + 11}L32 ${y}L32 ${y + 2.6}L14.6 ${y + 12.6}Z`, '#fff', 'opacity=".28"');
    return pic(u, ['#3a4a5e', '#0d1218'], lin(u, 'gd', [[0, '#fbe3a0'], [0.5, '#e0aa3c'], [1, '#93641a']], 0, 0, 0.3, 1),
      C(32, 32, 26, '#1b232d', 'stroke="#55667a" stroke-width="1.4"') + ch(12) + ch(21.5) + ch(31)
      + P('M15.6 46.4C21.6 52.6 42.4 52.6 48.4 46.4V51.6C42.4 57.8 21.6 57.8 15.6 51.6Z', url(u, 'gd'), 'stroke="#5d4210" stroke-width=".8"'));
  },
  cible(u) {
    const red = '#ff5b36';
    const dots = [12.5, 17, 47, 51.5].map(v => C(v, 32, 1.1, red) + C(32, v, 1.1, red)).join('');
    return pic(u, ['#2e5232', '#050a06'], rad(u, 'sc', [[0.7, '#000', 0], [0.86, '#000', 0.65], [1, '#000', 0.95]], 0.5, 0.5, 0.52),
      S('M6 40C14 36 22 38 30 36S48 30 58 33', '#3e6a3f', 6, 'opacity=".55"') + S('M4 52C16 47 30 50 42 46S56 44 62 45', '#24422a', 8, 'opacity=".7"')
      + `<rect width="64" height="64" fill="${url(u, 'sc')}"/>` + C(32, 32, 18.5, 'none', `stroke="${red}" stroke-width="1.8"`)
      + S('M5 32H22.5M41.5 32H59M32 5V22.5M32 41.5V59', red, 2) + S('M27 32H29.6M34.4 32H37M32 27V29.6M32 34.4V37', red, 1.2) + dots + C(32, 32, 1.8, red)
      + P('M14.6 20C18 14.4 24.4 10.8 31 10.4C25 12.8 20 16.2 17 21.6Z', '#fff', 'opacity=".16"'));
  },
  couteaux(u) {
    const knife = rot => `<g transform="rotate(${rot} 32 32)">${P('M32 6.6C35.4 11 36.6 17.6 36 30H28C27.6 19.6 28.6 12 32 6.6Z', url(u, 'bl'))}${S('M32 11V28', '#6f7881', 0.9)}${P('M32 6.6C35.4 11 36.6 17.6 36 30H32Z', '#000', 'opacity=".16"')}<rect x="24.4" y="30" width="15.2" height="3.4" rx="1.6" fill="#3d3427"/><rect x="28.4" y="33.4" width="7.2" height="15" rx="2.2" fill="#5b4630"/>${S('M28.8 37H35.2M28.8 40.4H35.2M28.8 43.8H35.2', '#2f241a', 1)}<rect x="27.6" y="48.2" width="8.8" height="3.4" rx="1.6" fill="#3d3427"/></g>`;
    return pic(u, ['#3a3328', '#0e0c08'], lin(u, 'bl', [[0, '#f3f5f6'], [1, '#86909a']], 0, 0, 1, 0.2),
      C(32, 32, 26, '#1f2219', 'stroke="#8d7a46" stroke-width="1.6"') + C(32, 32, 22.4, 'none', 'stroke="#8d7a46" stroke-opacity=".35" stroke-width=".8"') + knife(-38) + knife(38));
  },
  etoile(u) {
    const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7.2 : 17.5; pts.push([f(32 + Math.cos(a) * r), f(29 + Math.sin(a) * r)]); }
    let star = ''; for (let i = 0; i < 10; i += 2) { const T = pts[i], A = pts[(i + 9) % 10], B = pts[i + 1]; star += poly([[32, 29], A, T], '#ffe9a8') + poly([[32, 29], T, B], '#c58f26'); }
    const leaf = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="1.7" transform="rotate(${r} ${x} ${y})" fill="#8fae4c"/>`;
    let wreath = ''; for (let i = 0; i < 6; i++) { const a = Math.PI * (0.62 + i * 0.075), x = f(32 + Math.cos(a) * 22), y = f(31 + Math.sin(a) * 22); wreath += leaf(x, y, f(a * 180 / Math.PI + 70)) + leaf(f(64 - x), y, f(110 - a * 180 / Math.PI)); }
    return pic(u, ['#25365a', '#070b16'], '', wreath + S('M24 54C28 56 36 56 40 54', '#c58f26', 2) + star + C(32, 29, 2.2, '#fff4cf'));
  },
  ailes(u) {
    const wing = 'M26.5 38C20 36.4 12.6 33 6 25.6C9 33.6 13.4 37.8 17.6 40C13 40.4 9.4 39.6 5.6 37.6C9.6 42.6 14.8 44.6 20 44.4C16.2 45.6 12.4 45.8 8.8 45C13.8 48.8 20.4 48.8 26.5 45.4Z';
    return pic(u, ['#3c5874', '#0d1723'], lin(u, 'wg', [[0, '#f4f6f7'], [1, '#8b97a3']], 0, 0, 1, 1) + lin(u, 'cn', [[0, '#f2ecd8'], [1, '#b8ad8c']]),
      P(wing, url(u, 'wg')) + `<g transform="matrix(-1 0 0 1 64 0)">${P(wing, url(u, 'wg'))}</g>` + S('M10 30C14 34 18 36.6 24 38M8 39C12.4 41.4 18 42.4 24 42', '#5f6b77', 0.8, 'opacity=".6"')
      + P('M20 29A12 12 0 0 1 44 29Z', url(u, 'cn')) + S('M26 29A6 12 0 0 1 32 17M38 29A6 12 0 0 0 32 17M32 17V29', '#8a7f62', 0.8)
      + S('M20.6 29L32 45M26 29L32 45M38 29L32 45M43.4 29L32 45', '#d8d2c0', 0.7) + `<rect x="29.4" y="43.6" width="5.2" height="6.4" rx="1.4" fill="#3b4a2e"/>`);
  },
  crane(u) {
    return pic(u, ['#3c2349', '#0c0610'], lin(u, 'sk', [[0, '#f2ebd8'], [1, '#a3967a']], 0.2, 0, 0.8, 1) + lin(u, 'hm', [[0, '#67764d'], [1, '#2d3622']], 0.2, 0, 0.8, 1),
      C(32, 34, 24, '#f0ae2e', 'opacity=".08"')
      + P('M18 32C18 20 24 13.6 32 13.6S46 20 46 32C46 37 44 40 42 42V47C42 49 40.4 50.4 38.2 50.4H25.8C23.6 50.4 22 49 22 47V42C20 40 18 37 18 32Z', url(u, 'sk'))
      + P('M23 33.4C23 30.4 25 29.2 27.8 29.2C30.2 29.2 31.2 31.2 30.6 34.2C30 37 28 38.2 26 38.2S23 36.4 23 33.4Z', '#1d1016') + P('M41 33.4C41 30.4 39 29.2 36.2 29.2C33.8 29.2 32.8 31.2 33.4 34.2C34 37 36 38.2 38 38.2S41 36.4 41 33.4Z', '#1d1016')
      + C(27, 34, 1.4, '#f0ae2e') + C(37, 34, 1.4, '#f0ae2e') + poly([[32, 37.4], [29.8, 42], [34.2, 42]], '#2a1a20')
      + `<rect x="25.4" y="44" width="13.2" height="4.4" rx="1" fill="#e1d6b8"/>` + S('M28.6 44V48.4M31.8 44V48.4M35 44V48.4', '#5c4f3f', 0.9)
      + P('M14.6 27.4C14.6 17.4 22 10 32 10S49.4 17.4 49.4 27.4L50.6 29.8H13.4Z', url(u, 'hm')) + S('M38 13.4L36 18.4L39 21L37 25.6', '#1c2216', 1.1)
      + P('M19.6 19.4C22.4 14.6 26.8 12.2 32 11.8C27.4 14.4 24.4 17.4 22.4 22Z', '#fff', 'opacity=".18"'));
  },
  /* ---------- animals (low-poly faces, lit from the left) ---------- */
  loup(u) {
    return pic(u, ['#2c3d58', '#080d16'], '', C(49, 13, 6.5, '#e9ecdc', 'opacity=".85"') + facets([
      [[[17, 9], [12.6, 26], [25, 18.6]], '#6c7682', '#4f5862'], [[[18, 14], [16, 24], [23, 19]], '#3b3137'],
      [[[25, 18.6], [32, 15.6], [32, 30]], '#8d97a2', '#717b86'], [[[12.6, 26], [25, 18.6], [32, 30], [22, 33]], '#77818c', '#5d6670'],
      [[[12.6, 26], [22, 33], [11.6, 38.4]], '#5b636e', '#454c55'], [[[11.6, 38.4], [22, 33], [21, 47.4]], '#4e555f', '#3b4149'],
      [[[22, 33], [32, 30], [32, 46], [26, 44]], '#cdd0d5', '#a8acb3'], [[[21, 47.4], [26, 44], [32, 46], [32, 56]], '#8f969f', '#727982'],
      [[[23, 29.4], [28.4, 27.6], [27.2, 30.8]], '#f2b53c'],
    ]) + poly([[29, 44], [35, 44], [32, 47.6]], '#141619') + S('M32 47.6V51', '#2a2e33', 0.8));
  },
  faucon(u) {
    return pic(u, ['#8a5b34', '#1d120a'], '',
      poly([[14, 22], [28, 12], [30, 22]], '#4d3726') + poly([[28, 12], [40, 16], [30, 22]], '#5d4430') + poly([[14, 22], [30, 22], [26, 40], [11, 41]], '#6e5038')
      + poly([[30, 22], [40, 16], [46, 24], [36, 28]], '#ece0c2') + poly([[30, 22], [36, 28], [38, 42], [26, 40]], '#d8c59e') + poly([[36, 28], [42.4, 30], [38, 42]], '#2e2219')
      + poly([[11, 41], [26, 40], [18, 64], [6, 64]], '#5b412c') + poly([[26, 40], [38, 42], [40, 64], [18, 64]], '#d1bb8e')
      + [[24, 48], [30, 52], [27, 57], [33, 59], [35, 50]].map(([x, y]) => E(x, y, 1.6, 0.9, '#7a5a3d')).join('')
      + poly([[46, 24], [54.4, 32.4], [52, 37], [44, 34]], '#f1b33b') + poly([[52.2, 30.4], [55.4, 34.4], [51.2, 37.6]], '#2a2622') + C(40.2, 24.8, 2.6, '#f6c64b') + C(40.6, 24.8, 1.4, '#111'));
  },
  renard(u) {
    return pic(u, ['#3d4a2f', '#0e120a'], '', facets([
      [[[15, 7], [11.4, 28], [26, 19.6]], '#e47a2c', '#c4621f'], [[[15, 7], [13.6, 15], [19.4, 12.6]], '#22180f'], [[[17, 14.6], [15, 25], [23, 20]], '#f3e7d6', '#d9cbb7'],
      [[[26, 19.6], [32, 17], [32, 31]], '#ef8a37', '#d06f25'], [[[11.4, 28], [26, 19.6], [32, 31], [21, 32.6]], '#e17428', '#bd5c1c'],
      [[[11.4, 28], [21, 32.6], [10, 38]], '#f4ece0', '#dbd0c0'], [[[10, 38], [21, 32.6], [24, 44]], '#e9dfd0', '#cfc3b2'],
      [[[21, 32.6], [32, 31], [32, 47], [27, 45]], '#d96a22', '#b65818'], [[[24, 44], [27, 45], [32, 47], [32, 54]], '#f4ece0', '#d8ccbb'],
      [[[23.4, 28.6], [28.6, 27.6], [27.2, 30.4]], '#2a1c10'],
    ]) + poly([[29.4, 45.4], [34.6, 45.4], [32, 48.6]], '#18120c'));
  },
  ours(u) {
    return pic(u, ['#4a3d2c', '#110d08'], '', C(16.6, 17.4, 7.4, '#5c3d26') + C(47.4, 17.4, 7.4, '#4a311e') + C(16.6, 17.4, 3.6, '#3a2617') + C(47.4, 17.4, 3.6, '#2f1f12') + facets([
      [[[18, 20], [32, 15], [32, 29]], '#7a5234', '#654329'], [[[18, 20], [32, 29], [20, 33], [11.4, 29]], '#6b472d', '#573922'],
      [[[11.4, 29], [20, 33], [12, 42]], '#5a3b25', '#47301d'], [[[12, 42], [20, 33], [24, 47], [17, 50]], '#4f3420', '#3e2918'],
      [[[20, 33], [32, 29], [32, 41], [25, 39]], '#b8916a', '#9e7b57'], [[[25, 39], [32, 41], [32, 52], [24, 47]], '#a5805b', '#8c6b4b'],
      [[[17, 50], [24, 47], [32, 52], [32, 56]], '#5f4028', '#4b321f'], [[[22.6, 27.6], [27.4, 26.8], [26, 29.4]], '#120c08'],
    ]) + poly([[28.6, 38.4], [35.4, 38.4], [32, 42.4]], '#17110c') + S('M32 42.4V46.4M28.4 47.4C30 48.6 34 48.6 35.6 47.4', '#2b1f15', 0.9));
  },
  sanglier(u) {
    return pic(u, ['#40432c', '#0f100a'], '', facets([
      [[[14, 12], [13, 26], [24, 21]], '#4d3d31', '#3d3027'], [[[16, 15.6], [15, 23.6], [21.6, 21]], '#2b211c'],
      [[[24, 21], [32, 17], [32, 30]], '#5f4c3d', '#4c3c30'], [[[13, 26], [24, 21], [32, 30], [20, 34]], '#54433a', '#43352d'],
      [[[13, 26], [20, 34], [11, 40]], '#463830', '#372b25'], [[[11, 40], [20, 34], [22, 48], [15, 49]], '#3d3029', '#30251f'],
      [[[20, 34], [32, 30], [32, 41], [24, 40]], '#6a5547', '#56443a'], [[[22, 48], [24, 40], [32, 41], [32, 55]], '#58463b', '#46382f'],
      [[[23.2, 30.2], [27.4, 29], [26.4, 31.6]], '#d9a43a'],
    ]) + E(32, 46, 7.6, 5.6, '#a07e72') + E(32, 46, 7.6, 5.6, 'none', 'stroke="#6d5148" stroke-width="1"') + E(29.2, 46.4, 1.4, 1.9, '#3a2722') + E(34.8, 46.4, 1.4, 1.9, '#3a2722')
      + P('M24.6 49.6C21 49 18.6 46.4 18.4 42.4C20.6 45 22.8 46 25.8 46.2Z', '#f0ead8') + P('M39.4 49.6C43 49 45.4 46.4 45.6 42.4C43.4 45 41.2 46 38.2 46.2Z', '#ddd5c0')
      + S('M28 16.4L30 12.6M32 16L32 11.6M36 16.4L34 12.6', '#2b221c', 1.4));
  },
  corbeau(u) {
    return pic(u, ['#4a3d5e', '#0d0a14'], '',
      poly([[50, 22], [36, 12], [34, 22]], '#2c2a3a') + poly([[36, 12], [24, 15], [34, 22]], '#383650') + poly([[50, 22], [34, 22], [38, 40], [53, 41]], '#232230')
      + poly([[34, 22], [24, 15], [18, 24], [28, 28]], '#454463') + poly([[34, 22], [28, 28], [26, 42], [38, 40]], '#2f2e44') + poly([[28, 28], [22, 31], [26, 42]], '#1f1e2c')
      + poly([[53, 41], [38, 40], [46, 64], [58, 64]], '#1c1b27') + poly([[38, 40], [26, 42], [24, 64], [46, 64]], '#29283a') + poly([[30, 46], [36, 46], [33, 60]], '#5b4f8a', 'opacity=".45"')
      + poly([[18, 24], [6, 31], [17.4, 31.4], [22, 31]], '#6f727a') + poly([[6, 31], [17.4, 31.4], [22, 31], [21, 33.4]], '#3c3f45')
      + C(28.6, 21.6, 2.4, '#0b0a10') + C(28.1, 21, 0.9, '#e8eef8') + poly([[40, 14], [46, 18], [40, 18]], '#8b86c9', 'opacity=".35"'));
  },
  scorpion(u) {
    const leg = (x, y, dx, dy) => S(`M${x} ${y}L${x + dx} ${y + dy * 0.4}L${x + dx * 1.5} ${y + dy}`, '#3a240e', 1.6);
    return pic(u, ['#b3803d', '#2a1a08'], lin(u, 'sp', [[0, '#f3b44a'], [1, '#8a4f12']], 0, 0, 1, 1),
      [[-1, 0], [1, 0]].map(([s]) => [0, 1, 2, 3].map(i => leg(32 + s * 5, 36 + i * 3.4, s * 6, 3)).join('')).join('')
      + S('M24.6 31C19 29 15.4 24.4 15.6 18.6M39.4 31C45 29 48.6 24.4 48.4 18.6', '#7a4510', 3.2)
      + P('M10.4 17.4C11 12.8 15 10.4 18.6 11.8L15.8 16.6L20.8 15.2C21 19.6 16.4 22.4 12.6 21.4Z', url(u, 'sp')) + `<g transform="matrix(-1 0 0 1 64 0)">${P('M10.4 17.4C11 12.8 15 10.4 18.6 11.8L15.8 16.6L20.8 15.2C21 19.6 16.4 22.4 12.6 21.4Z', url(u, 'sp'))}</g>`
      + E(32, 34, 7.6, 6.6, url(u, 'sp')) + E(32, 44, 6.4, 6, url(u, 'sp')) + E(32, 52.4, 4.6, 4, url(u, 'sp')) + S('M26 39.2H38M26.6 48.6H37.4', '#6b3a0c', 1)
      + S('M32 56C32 61 38 63 42 58C46 53 44 45 40 41.4', '#a7631a', 4.2) + P('M39.8 41.6C38 39 38.6 35.8 41.4 34.6C41 37 41.8 38.8 43.4 39.6Z', '#2b1606')
      + C(29.6, 31.4, 1, '#1a0e04') + C(34.4, 31.4, 1, '#1a0e04') + E(29.4, 31.8, 3.4, 1.6, '#fff', 'opacity=".22"'));
  },
  cobra(u) {
    return pic(u, ['#2f4a2e', '#081008'], lin(u, 'hd', [[0, '#97b04a'], [1, '#3c531c']], 0, 0, 1, 1),
      P('M32 64C26 58 26 52 32 47C38 52 38 58 32 64Z', '#4b6526')
      + P('M32 12C40 12 46 17 49 26C52 35 50 44 44 50C40 53.6 36 54.6 32 54.6S24 53.6 20 50C14 44 12 35 15 26C18 17 24 12 32 12Z', url(u, 'hd'))
      + P('M32 18C37 18 41 22 42 28C43 35 39 42 32 46C25 42 21 35 22 28C23 22 27 18 32 18Z', '#e8d27a')
      + S('M24 38.6C27 39.8 37 39.8 40 38.6M25.4 42.4C28 43.4 36 43.4 38.6 42.4M27.4 46C29.4 46.8 34.6 46.8 36.6 46C35 44 29 44 27.4 46', '#b39a4a', 0.9)
      + S('M27.4 29.4C27.4 26.6 29.8 25.6 32 27.4C34.2 25.6 36.6 26.6 36.6 29.4C36.6 32.4 34 33.4 32 31.6C30 33.4 27.4 32.4 27.4 29.4Z', '#2b3a14', 1.7) + C(29.6, 29.4, 0.9, '#2b3a14') + C(34.4, 29.4, 0.9, '#2b3a14')
      + P('M32 4C36 4 39 7 39 11C39 15 36 18 32 18S25 15 25 11C25 7 28 4 32 4Z', '#6e8a30') + E(28.6, 10.2, 1.5, 1.1, '#f5d23c') + E(35.4, 10.2, 1.5, 1.1, '#f5d23c')
      + S('M32 18V21.4L30.2 23.6M32 21.4L33.8 23.6', '#c2321f', 0.9) + P('M24 14C26 8 30 6 33 6C29 8.6 27 11 26 16Z', '#fff', 'opacity=".15"'));
  },
  /* ---------- battlefields ---------- */
  port(u) {
    const box = (x, y, w, c) => `<rect x="${x}" y="${y}" width="${w}" height="5" fill="${c}"/>` + S(`M${x + 1.2} ${y + 1}V${y + 4}M${x + w - 1.2} ${y + 1}V${y + 4}`, '#000', 0.5, 'opacity=".3"');
    return scene(u, [[0, '#2d2a55'], [0.45, '#c8584a'], [0.7, '#f4a454'], [1, '#f6c27a']], lin(u, 'sea', [[0, '#3a4d6e'], [1, '#14203a']]),
      C(44, 33, 6.4, '#ffd98f', 'opacity=".9"') + `<rect y="38" width="64" height="26" fill="${url(u, 'sea')}"/>` + S('M36 41H52M39 44.4H49M41 47.6H47', '#ffc77e', 1, 'opacity=".55"')
      + S('M8 38V14M8 14H34M8 18H30M14 14L8 20M20 14V38M30 14L26 18', '#1b1a2c', 1.8) + `<rect x="18" y="22" width="5" height="4" fill="#1b1a2c"/>` + S('M26 18V27', '#1b1a2c', 0.7)
      + box(2, 33, 11, '#a2453a') + box(13, 33, 10, '#2e5e7a') + box(5, 28, 11, '#c78b2f') + box(24, 33, 9, '#556b3a') + box(52, 33, 12, '#7a3c58')
      + `<rect y="37.4" width="64" height="1.6" fill="#141322"/>`);
  },
  'col-blanc'(u) {
    const pine = (x, y, s) => poly([[x, y - 10 * s], [x - 4 * s, y - 3 * s], [x - 2 * s, y - 3 * s], [x - 5 * s, y + 2 * s], [x + 5 * s, y + 2 * s], [x + 2 * s, y - 3 * s], [x + 4 * s, y - 3 * s]], '#1f3b33') + `<rect x="${x - 0.8 * s}" y="${y + 2 * s}" width="${1.6 * s}" height="${2.4 * s}" fill="#3a2a1e"/>`;
    return scene(u, [[0, '#5a86b8'], [0.6, '#b9d2e6'], [1, '#e6eef4']], '',
      poly([[-4, 44], [16, 14], [30, 34], [40, 22], [68, 46]], '#6d7f94') + poly([[16, 14], [30, 34], [22, 30], [18, 34], [12, 26]], '#53637a') + poly([[16, 14], [12, 26], [9.6, 24.6]], '#8698ad')
      + poly([[16, 14], [21.4, 22], [18.2, 21], [16, 24], [13, 21.4], [11, 22.6]], '#f4f8fb') + poly([[40, 22], [46, 29], [43, 28.4], [40, 31], [37.4, 28], [35, 28.6]], '#f4f8fb')
      + P('M-2 46C10 40 22 42 32 44S54 40 66 43V64H-2Z', '#f2f6f9') + P('M-2 52C12 48 30 50 42 52S58 52 66 50V64H-2Z', '#d8e3ec')
      + pine(10, 46, 1.1) + pine(17, 49, 1.35) + pine(48, 47, 1.2) + pine(56, 50, 1.5) + S('M26 56C30 54 36 54 40 56', '#b7c8d6', 1.2));
  },
  depot(u) {
    return scene(u, [[0, '#e9a95a'], [0.55, '#f7d49a'], [1, '#f2e0b6']], '',
      C(46, 24, 7, '#fff1c9', 'opacity=".9"') + P('M-2 44C12 38 24 40 36 43S56 40 66 41V64H-2Z', '#d9a15e') + P('M-2 50C14 46 30 48 44 52S60 50 66 49V64H-2Z', '#c68848')
      + S('M14 46L17 22M26 46L23 22M14.6 40L25.4 40M15.4 33L24.6 33M14.6 40L24.6 33M25.4 40L15.4 33', '#3d2a1a', 1.4)
      + `<rect x="13.4" y="17" width="13.2" height="6" fill="#4a3322"/>` + poly([[12, 17.4], [20, 12.4], [28, 17.4]], '#2c1e13') + `<rect x="15" y="18.4" width="10" height="2.4" fill="#f7c977" opacity=".75"/>`
      + [0, 1, 2, 3, 4].map(i => E(36 + i * 4.6, 48.6, 2.6, 1.6, '#a98654', 'stroke="#7d5f37" stroke-width=".6"')).join('') + [0, 1, 2, 3].map(i => E(38.3 + i * 4.6, 46.2, 2.6, 1.6, '#b8955f', 'stroke="#7d5f37" stroke-width=".6"')).join('')
      + S('M2 56C8 54 12 55 18 54', '#a46f3a', 1, 'opacity=".6"'));
  },
  'val-cendre'(u) {
    const house = (x, y, w, h, roof, wall) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/>` + poly([[x - 1.2, y], [x + w / 2, y - h * 0.62], [x + w + 1.2, y]], roof) + `<rect x="${x + w * 0.3}" y="${y + h * 0.3}" width="${w * 0.22}" height="${h * 0.26}" fill="#f6c46a" opacity=".85"/>`;
    return scene(u, [[0, '#6a4f72'], [0.5, '#d9845a'], [1, '#f1b77a']], '',
      P('M-2 34C10 26 22 30 34 28S56 24 66 30V64H-2Z', '#8a4a2e') + P('M-2 40C12 36 24 38 36 36S54 34 66 38V64H-2Z', '#b45f2c')
      + house(8, 34, 9, 7, '#5a2a1c', '#d8c3a2') + house(20, 31, 8, 8, '#4a2316', '#e2cfb0') + `<rect x="34" y="20" width="5" height="16" fill="#cdb894"/>` + poly([[33, 20], [36.5, 13], [40, 20]], '#4a2316') + house(42, 33, 10, 7, '#5a2a1c', '#d8c3a2')
      + P('M-2 46C14 42 30 44 44 46S60 44 66 45V64H-2Z', '#7a3a1f') + P('M10 52C18 46 30 46 38 52', 'none', 'stroke="#d8c3a2" stroke-width="2.2"') + S('M14 52V56M34 52V56', '#d8c3a2', 1.6)
      + P('M-2 56C14 53 30 55 46 57S60 56 66 55V64H-2Z', '#4b2414') + [[12, 12], [26, 8], [50, 14], [56, 22], [6, 24], [44, 6]].map(([x, y]) => C(x, y, 0.7, '#e8e0d6', 'opacity=".7"')).join(''));
  },
  noirval(u) {
    const tank = (x, w, h, c, top) => `<rect x="${x}" y="${52 - h}" width="${w}" height="${h}" fill="${c}"/>` + E(x + w / 2, 52 - h, w / 2, w * 0.14, top) + S(`M${x} ${52 - h * 0.55}H${x + w}`, '#000', 0.6, 'opacity=".35"');
    return scene(u, [[0, '#1c1830'], [0.5, '#7b2f3a'], [0.85, '#e0703a'], [1, '#f0a050']], rad(u, 'fl', [[0, '#fff4c2'], [0.4, '#ffb238'], [1, '#ff5a1a', 0]], 0.5, 0.6, 0.6),
      P('M38 18C42 14 48 14 52 10C50 16 46 19 40 20Z', '#3a2a36', 'opacity=".7"') + S('M50 54V16M47 16H53', '#191420', 2) + E(50, 12, 4.6, 6.6, url(u, 'fl')) + P('M50 7.4C52 10 52 13 50 15C48 13 48 10 50 7.4Z', '#fff6d0')
      + tank(4, 14, 13, '#2a2533', '#3d3648') + tank(19, 11, 10, '#231f2c', '#363044') + tank(32, 13, 16, '#2c2736', '#423a4f')
      + S('M0 44H64M0 47H40', '#141018', 1.4) + S('M10 39V44M26 41V44M40 36V44', '#141018', 1.2) + `<rect y="52" width="64" height="12" fill="#120e16"/>` + S('M0 56H64', '#e0703a', 0.6, 'opacity=".35"'));
  },
  'sept-vents'(u) {
    return scene(u, [[0, '#4d7fb3'], [0.6, '#a7c6df'], [1, '#e4ebe8']], '',
      E(14, 16, 9, 2.6, '#fff', 'opacity=".75"') + E(22, 14, 6, 2.6, '#fff', 'opacity=".75"') + E(50, 22, 8, 2, '#fff', 'opacity=".6"')
      + P('M-2 38H66V64H-2Z', '#8e9a6a') + poly([[24, 38], [40, 38], [62, 64], [2, 64]], '#4a4e52') + poly([[31.4, 41], [32.6, 41], [33.2, 46], [30.8, 46]], '#f2f2ea') + poly([[30.4, 50], [33.6, 50], [34.6, 58], [29.4, 58]], '#f2f2ea')
      + S('M24 38L2 64M40 38L62 64', '#e9e6d6', 0.9) + `<rect x="47" y="24" width="4" height="14" fill="#c8c2b2"/>` + P('M44 18H54L53 24H45Z', '#2c3c4c') + `<rect x="44" y="17" width="10" height="1.4" fill="#9aa4ae"/>`
      + S('M12 38V22', '#4a4a4a', 1.1) + P('M12 22L24 23.6L23 26.6L12 26Z', '#ec6a2a') + S('M15.4 22.4V26.3M18.8 22.9V26.4', '#f4f0e6', 1.4));
  },
  /* ---------- exclusive rewards ---------- */
  laurier(u) {
    const leaf = (x, y, r, c) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2" transform="rotate(${r} ${x} ${y})" fill="${c}"/>`;
    let wr = ''; for (let i = 0; i < 8; i++) { const a = Math.PI * (0.58 + i * 0.1), x = f(32 + Math.cos(a) * 21), y = f(32 + Math.sin(a) * 21), r = f(a * 180 / Math.PI + 65); wr += leaf(x, y, r, i % 2 ? '#e6b54a' : '#ffd772') + leaf(f(64 - x), y, f(115 - a * 180 / Math.PI), i % 2 ? '#c7932c' : '#e6b54a'); }
    const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.6 : 10.6; pts.push([f(32 + Math.cos(a) * r), f(31 + Math.sin(a) * r)]); }
    return pic(u, ['#7a1f24', '#1c0607'], lin(u, 'gd', [[0, '#fff0b8'], [1, '#c48a22']], 0, 0, 0.6, 1), C(32, 32, 17, '#2a0b0d', 'stroke="#ffd772" stroke-width="1.6"') + wr
      + poly(pts, url(u, 'gd')) + P('M24 53L28 50L32 54L36 50L40 53L37 58L32 55L27 58Z', '#c42b2f') + S('M32 13V16', '#ffd772', 1.4));
  },
  pionnier(u) {
    const ray = (a, r, w, c) => { const x = f(32 + Math.cos(a) * r), y = f(32 + Math.sin(a) * r), lx = f(32 + Math.cos(a + Math.PI / 2) * w), ly = f(32 + Math.sin(a + Math.PI / 2) * w), rx = f(32 + Math.cos(a - Math.PI / 2) * w), ry = f(32 + Math.sin(a - Math.PI / 2) * w); return poly([[x, y], [lx, ly], [32, 32]], c[0]) + poly([[x, y], [32, 32], [rx, ry]], c[1]); };
    let rose = ''; for (let i = 0; i < 4; i++) rose += ray(Math.PI / 4 + i * Math.PI / 2, 14, 3, ['#a8774a', '#7a5232']);
    for (let i = 0; i < 4; i++) rose += ray(-Math.PI / 2 + i * Math.PI / 2, 22, 4.4, ['#f3d08a', '#c08a3e']);
    return pic(u, ['#2d4a4d', '#0a1213'], '', S('M0 16H64M0 32H64M0 48H64M16 0V64M32 0V64M48 0V64', '#6fb0a6', 0.5, 'opacity=".25"')
      + C(32, 32, 22, 'none', 'stroke="#c08a3e" stroke-width="1.2" stroke-opacity=".7"') + C(32, 32, 18.4, 'none', 'stroke="#c08a3e" stroke-width=".6" stroke-dasharray="1.5 2.2" stroke-opacity=".7"') + rose + C(32, 32, 2.6, '#2d4a4d', 'stroke="#f3d08a" stroke-width="1.2"')
      + P('M30 6.6L32 3L34 6.6Z', '#ff6a3a'));
  },
};
/** A faction emblem of front-factions.js on its own colours. */
function factionPic(u, side) {
  const pair = CANDIDATES.find(c => c.sides.some(s => s.id === side)), fac = pair && pair.sides.find(s => s.id === side);
  if (!fac) return pic(u, ['#333', '#111'], '', '');
  let inner = ''; try { const m = /^<svg[^>]*>([\s\S]*)<\/svg>$/.exec(emblem(fac, 64)); inner = m ? m[1] : ''; } catch { inner = ''; }
  return pic(u, [fac.main, fac.dark], '', `<rect width="64" height="64" fill="${fac.dark}" opacity=".55"/>` + C(32, 32, 30, fac.main, 'opacity=".16"') + `<svg x="5" y="5" width="54" height="54" viewBox="0 0 64 64">${inner}</svg>`);
}

/** The picture as an SVG string. size in px (the viewBox is 64). Unknown ids draw the default picture. */
export function avatarSvg(id, size = 64, label) {
  const A = globalThis.FZAvatarData, key = ART[id] ? id : (A ? A.DEFAULT : 'casque');
  const u = 'fzv' + (++SEQ).toString(36) + '_';
  const aria = label ? `role="img" aria-label="${String(label).replace(/[<>&"]/g, '')}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="fzav" viewBox="0 0 64 64" width="${size}" height="${size}" ${aria}>${ART[key](u)}</svg>`;
}
/** A DOM node of the picture. */
export function avatarEl(id, size, label) { const t = document.createElement('template'); t.innerHTML = avatarSvg(id, size, label); return t.content.firstElementChild; }
export const ART_IDS = Object.keys(ART);
