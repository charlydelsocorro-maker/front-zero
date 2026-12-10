/* FRONT ZÉRO : Ambre, oasis fortifiée de terre crue dans un désert d'Arabie, tenue par l'armée comme poste avancé. Carte originale.
   Fin d'après-midi : soleil bas et doré à l'ouest-sud-ouest (11°), ombres longues et dures, ciel chaud, brume sur les dunes lointaines.
   Niveaux : oued (0,2-0,6) et camp (0,1-1), qanat et citerne (0,5), palmeraie (2,5), ville (4-4,6), étages (7,5-11), chemin de ronde (9,1),
   tours (9,35) et guette (12,3). Nord = -z. Vent du nord-ouest : congères contre les murs exposés, rides perpendiculaires au vent.
   Sol : une fonction lisse (relief de 0,3 à 1,5 m sur quelques mètres, dunes au bord), dessinée en mailles de 50 cm, collisions en cellules
   de 50 cm qui la suivent (pente naturelle, engine-grid STEP_T) ; au-delà de la limite, dunes de plus en plus hautes puis l'horizon.
   Chaque pièce tire son mobilier dans sa propre suite aléatoire (RS('nom')). Aucun édifice religieux, aucune écriture. */
import { Arch } from './map-arch.js?v=rc10.21';
import { detailedVehicle } from './map-pieces.js?v=rc10.21';
import { MB, COL, RS, vn, fbm, TAU, SIDES, minus, shell, merlons, innerWalls, wallStrip, roundTower, slab, mudStair, lowWall, rampWall, doorLeaves, windowFill, facade } from './map-ambre-mud.js?v=rc10.21';
import { palm, acacia, scrub, outcrop, awning, pergola, stall, jar, rug, cushion, crate, drum, sandbags, tent, canopy, mast, camoNet, vehNet, bowser, generator, cot, table, radio, chest, trough, pot } from './map-ambre-props.js?v=rc10.21';
import { amMats, AM_TEX } from './map-ambre-tex.js?v=rc10.21';
import { fillAmbre } from './map-ambre-clutter.js?v=rc10.21';   /* [ambre r2] remplissage */

const S = 44, G = .5, N = 176;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), lerp = (a, b, t) => a + (b - a) * t;
const UG = .5, UGC = 2.9, CISC = 3.5;                       // sol du souterrain, plafond des galeries, plafond de la citerne
const FY = 4.5, FW = FY + 4.6, CY = 4.3, T0 = 4.0, GV = 2.5;  // fort (sol, chemin de ronde), caravansérail, ville, palmeraie
const SUN = (() => { const v = [-72, 15.5, 28], l = Math.hypot(...v); return v.map(q => q / l); })();
let lastLayout = null;

/* ---------- oued : axe, demi-largeur du lit, lit ---------- */
const zcW = x => 22.4 + 1.6 * Math.sin(x * .075 + .4) + .6 * Math.sin(x * .21 + 1.1);
const hwW = x => 3.4 + .6 * Math.sin(x * .13 + 2.2);
const bedH = (x, z) => .32 + .12 * vn(x * .25, z * .4) - .1 * Math.exp(-(((z - zcW(x) - 1.2 * Math.sin(x * .3)) / .8) ** 2));
/* largeur de la berge nord (pente franchissable partout, plus douce dans les deux ravines, x 15 et 28,5) */
const bankW = x => (x < -8 ? 7 : 6.2) + 5 * Math.exp(-(((x - 15) / 2.6) ** 2)) + 6 * Math.exp(-(((x - 28.5) / 2.8) ** 2));

/* ---------- emprises ---------- */
const FORT = { x0: 8, x1: 30, z0: -38, z1: -18 }, CARA = { x0: -40, x1: -21, z0: -23, z1: -5 }, COURT = { x0: 12.6, x1: 25.4, z0: -33.4, z1: -22.6 }, CCOURT = { x0: -35, x1: -26, z0: -18, z1: -10.6 };
const HOUSES = [
  /* souk, rang nord (boutiques sur la ruelle, côté s) */ { id: 'n1', x0: -21, x1: -13, z0: -21, z1: -14, lv: [3.4, 3.1], shop: 's', back: 'n', stair: 'e' },
  { id: 'n2', x0: -13, x1: -7, z0: -21, z1: -14, lv: [3.4, 3.1], shop: 's', back: 'n', stair: 'e' },
  { id: 'n3', x0: -5, x1: 3, z0: -21, z1: -14, lv: [3.4, 3.1], shop: 's', back: 'n', stair: 'w' },
  /* souk, rang sud (boutiques côté n) */ { id: 's1', x0: -21, x1: -14, z0: -10, z1: -3, lv: [3.4, 3.1], shop: 'n', back: 's', stair: 'w' },
  { id: 's2', x0: -14, x1: -8.5, z0: -10, z1: -3, lv: [3.4], shop: 'n', back: 's', stair: 'e' },
  { id: 's3', x0: -8.5, x1: -4.5, z0: -10, z1: -3, lv: [3.2], shop: 'n', back: null, stair: null, low: 1 },
  { id: 's4', x0: -.5, x1: 3, z0: -10, z1: -3, lv: [3.3, 3.0], door: [['e', -6.5]], stair: 'w' },
  /* quartier est : maisons-tours */ { id: 'e1', x0: 14, x1: 21, z0: -6, z1: 1, lv: [3.3, 3.1, 3.0], door: [['w', -2.5], ['s', 18]], stair: 'n', tall: 1 },
  { id: 'e2', x0: 24, x1: 31, z0: -7, z1: 0, lv: [3.3, 3.1, 3.0], door: [['w', -3.5], ['s', 27]], stair: 'n', tall: 1 },
  { id: 'e3', x0: 15, x1: 22, z0: 5, z1: 12, lv: [3.3, 3.1], door: [['n', 18.5], ['e', 8.5]], stair: 's' },
  { id: 'e4', x0: 26, x1: 33, z0: 4, z1: 11, lv: [3.3, 3.1], door: [['n', 29.5], ['w', 7.5]], stair: 's' },
  /* palmeraie : station de pompage */ { id: 'pump', x0: -21, x1: -16.5, z0: 11.5, z1: 15.5, lv: [3.0], door: [['n', -18.7]], stair: null, low: 1, grove: 1 },
];
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };

export const ambreLayout = () => lastLayout;
export function buildAmbre(Kit) { if (lastLayout) return lastLayout; const g = ambreSteps(Kit); let r; while (!(r = g.next()).done); return r.value; }

export function* ambreSteps(Kit) {
  const k = new Kit('ambre', S, 7717); k.chunk = 44; k.limit('sand');
  for (const [a, b, c, d] of [[-S - 1.2, S + 1.2, -S - 1.2, -S], [-S - 1.2, S + 1.2, S, S + 1.2], [-S - 1.2, -S, -S, S], [S, S + 1.2, -S, S]]) { const q = k.col(a, b, 17.9, 64, c, d); q.mm = 0; }
  const ctx = { k, bake: null };

  /* ====================================================== 1. relief ====================================================== */
  const HS = HOUSES.map(h => ({ ...h }));
  /* zones aplanies : [x0,x1,z0,z1, y, amp (ondulation gardée), bord (m)] ; les dernières l'emportent */
  const PADS = [[COURT.x0, COURT.x1, COURT.z0, COURT.z1, FY - .02, .05, .8], [CCOURT.x0, CCOURT.x1, CCOURT.z0, CCOURT.z1, CY - .02, .05, .8], [-21, 4, -14, -10, 4.2, .06, 1.6], [8, 32, -17, -9, 4.35, .14, 3], [-6, 12, 0, 12, 4.05, .2, 2.5],
    /* camp : terrain damé mais pas plat */ [-15, 33, 31, 38.2, .78, .16, 3]];
  /* [ambre r2] camp remis en place (plus rien ne se chevauche) ; 4x4 de l'armée et sa remorque-citerne à la place du tracteur */
  const VEH = [[-2.2, 35.4, 'truck', true], [7.6, 36.6, 'truck', true, 'net'], [28, 36.6, 'apc', true], [-25.3, 23.15, 'utility', true], [-20.6, 23.15, 'bowser', true], [16.8, 32.6, 'car', true]];
  for (const v of VEH) PADS.push([v[0] - (v[3] ? 3.8 : 2), v[0] + (v[3] ? 3.8 : 2), v[1] - (v[3] ? 1.8 : 3.4), v[1] + (v[3] ? 1.8 : 3.4), .11, .015, 2.2]);
  const NABKHA = []; { const R = RS('nabkha'); for (let i = 0; i < 26; i++) { const x = -40 + 80 * R(), z = -40 + 76 * R(); NABKHA.push([x, z, .5 + .6 * R()]); } }
  const edgeD = (x, z) => Math.min(S - Math.abs(x), (z > 0 ? S - 1.2 : S) - Math.abs(z));
  const edgeMax = (x, z) => 4.7 + 1.7 * fbm(x * .05 + 7, z * .05 - 2) + (z < 0 && x < 0 ? .6 : 0);   /* dunes du bord : 4,7 à 7 m, pente moins raide (plus de mur de sable) */
  const EW = (x, z) => (z > 30 ? 5.2 : 7.2);
  /* relief naturel (sans bâtiments) */
  const natural = (x, z) => {
    let h = T0; const gx = sm((-x - 5.5) / 4.5), gz = sm(z / 3.2); h = lerp(h, GV, gx * gz);
    let amp = .42 * (1 - .45 * gx * gz);
    const zc = zcW(x), hw = hwW(x), bed = bedH(x, z);
    if (z > zc + hw) { const cl = .78 + .28 * (fbm(x * .09 + 1, z * .09 + 4) - .5) * 2; const t = sm((z - zc - hw) / 7.5); h = lerp(bed, cl, t); amp = lerp(.12, .38, t); }
    else if (z > zc - hw) { h = bed; amp = .1; }
    else { const bw = bankW(x), d = zc - hw - z, t = sm(d / bw); h = lerp(bed, h, t); amp = lerp(.1, amp, t); }
    /* champ de dunes du nord-ouest et de l'est : dos doux au vent, front raide sous le vent (vent NO -> SE) */
    const mNW = sm((-z - 23) / 6) * sm((-x - 2) / 6), mE = sm((x - 33) / 4) * sm((z - 8) / 5);
    if (mNW + mE > 0) { const w = (x + z) * .7071, ph = 3 * fbm((x - z) * .03, 4.1), lam = 13, t = ((w + ph * lam) / lam) % 1, tt = t < 0 ? t + 1 : t, pr = tt < .74 ? sm(tt / .74) : 1 - sm((tt - .74) / .26), A = 1.9 + .7 * fbm(x * .04, z * .04); h += (mNW + mE * .8) * A * pr; }
    h += amp * ((fbm(x * .11 + 3, z * .11 - 2) - .5) * 1.7 + (vn(x * .37 + 9, z * .37) - .5) * .45);
    /* buttes de sable au pied des touffes (nebkhas) */
    for (const [nx, nz, a] of NABKHA) { const d2 = (x - nx) ** 2 + (z - nz) ** 2; if (d2 < 9) h += a * .55 * Math.exp(-d2 / 1.4); }
    /* dunes du bord */
    const dE = edgeD(x, z), ew = EW(x, z); if (dE < ew) h += edgeMax(x, z) * Math.pow(sm((ew - dE) / ew), 1.35);
    return h;
  };
  /* niveaux des bâtiments : seuil de la porte principale, au sol naturel + 6 cm */
  const doorPt = (h, side, u, off = 1.2) => (SIDES[side].ax === 'x' ? [u, side === 'n' ? h.z0 - off : h.z1 + off] : [side === 'w' ? h.x0 - off : h.x1 + off, u]);
  for (const h of HS) {
    h.doors = h.shop ? [[h.shop, (h.x0 + h.x1) / 2], ...(h.back ? [[h.back, SIDES[h.back].ax === 'x' ? (h.x0 + h.x1) / 2 + .8 : (h.z0 + h.z1) / 2]] : [])] : h.door;
    h.doors = h.doors.map(([sd, u]) => [sd, Math.round((u - .25) / .5) * .5 + .25]);   /* axe de porte sur l'axe d'une case de navigation (0,25 + 0,5 k) : les bots passent */
    const [sd, u] = h.doors[0], p = doorPt(h, sd, u); let y = natural(p[0], p[1]); if (h.shop) y = 4.2; h.y0 = Math.round((y + .06) / .05) * .05;
    h.yb = Math.min(h.y0 - .6, ...[[h.x0, h.z0], [h.x1, h.z0], [h.x0, h.z1], [h.x1, h.z1], [(h.x0 + h.x1) / 2, h.z0], [(h.x0 + h.x1) / 2, h.z1], [h.x0, (h.z0 + h.z1) / 2], [h.x1, (h.z0 + h.z1) / 2]].map(q => natural(q[0], q[1]) - .5)); h.yb = Math.max(h.yb, h.grove ? .2 : 3.1); }   /* station de pompage : le pied descend sous le sable côté sud (plus bas que le seuil) */
  /* emprises (pied, intérieur masqué) et tabliers de porte */
  const FOOT = [{ ...FORT, y0: FY, id: 'fort', hole: COURT }, { ...CARA, y0: CY, id: 'cara', hole: CCOURT }];
  for (const h of HS) FOOT.push({ x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, y0: h.y0, id: h.id });
  const TOWERS = [[FORT.x0, FORT.z0, 3], [FORT.x1, FORT.z0, 3], [FORT.x1, FORT.z1, 3], [FORT.x0, FORT.z1, 3]];
  /* tabliers : [x, z, côté, largeur, niveau] */
  const APRON = [[19, FORT.z1 + .2, 's', 3.4, FY], [FORT.x0 - .2, -28.5, 'w', 1.8, FY], [FORT.x1 + .2, -31.2, 'e', 1.6, FY], [CARA.x1 + .2, -12.2, 'e', 3, CY], [3.5, 4.75, 'e', 1.5, 4.15], [-2.5, 18.5, 's', 2, UG + .04]];
  for (const h of HS) for (const [sd, u] of h.doors) { const p = doorPt(h, sd, u, 0); APRON.push([p[0], p[1], sd, h.shop && sd === h.shop ? 2.6 : 1.3, h.y0]); }
  /* portail de la qanat dans la berge, pont, radier */
  const PORTAL = { x0: -4, x1: -1, z0: 16, z1: 18.5, top: 3.3 };
  /* [ambre r2] remblai du portail : la berge couvre la galerie jusqu'au mur de tête (nu nord en zW, 50 cm d'épaisseur) ; flancs en pente douce */
  const QB = { x0: -5.2, x1: .2, zW: 18, top: 3.45, fall: 3.2 }; QB.wx0 = QB.x0 - QB.fall - .3; QB.wx1 = QB.x1 + QB.fall + .3;
  const BR = { x0: 4.5, x1: 7.5, zN: 13.5, zA: 17.5, zB: 29, zS: 33, deck: 3.0 };
  const CAUSE = { x: 28.5, top: 1.5 };
  const final = (x, z) => {
    let h = natural(x, z);
    for (const [x0, x1, z0, z1, y, amp, e] of PADS) { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1), d = Math.hypot(dx, dz); if (d >= e) continue; const w = 1 - sm(d / e); const n = amp * ((fbm(x * .2 + 5, z * .2) - .5) * 2); h = lerp(h, y + n, w); }
    for (const [ax, az, sd, w, y] of APRON) { const alongX = SIDES[sd].ax === 'x', d = alongX ? Math.hypot(Math.max(Math.abs(x - ax) - w / 2, 0), z - az) : Math.hypot(x - ax, Math.max(Math.abs(z - az) - w / 2, 0)); if (d < 2.4) h = lerp(h, y - .05, 1 - sm(d / 2.4)); }
    /* radier (chaussée du camp vers le quartier est, au-dessus du lit) */
    { const dx = Math.abs(x - CAUSE.x); if (dx < 4.2) { const zc = zcW(CAUSE.x), hw = hwW(CAUSE.x); if (z > zc - hw - 8 && z < zc + hw + 6 && h < CAUSE.top) h = lerp(h, CAUSE.top + .05 * (vn(x * .8, z * .8) - .5), 1 - sm((dx - 2) / 2.2)); } }
    /* congères au vent (murs nord et ouest), jamais devant une porte */
    for (const f of FOOT) { if (x < f.x0 - 3 || x > f.x1 + 3 || z < f.z0 - 3 || z > f.z1 + 3) continue; if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) continue;
      let dr = 0; if (z < f.z0 && x > f.x0 - .5 && x < f.x1 + .5) dr = Math.max(dr, .62 * Math.exp(-(f.z0 - z) / 1.25) * sm((Math.min(x - f.x0, f.x1 - x) + .5) / 1.6)); if (x < f.x0 && z > f.z0 - .5 && z < f.z1 + .5) dr = Math.max(dr, .5 * Math.exp(-(f.x0 - x) / 1.2) * sm((Math.min(z - f.z0, f.z1 - z) + .5) / 1.6));
      if (dr > 0) { for (const [ax, az, , w] of APRON) { const d = Math.hypot(x - ax, z - az) - w / 2; if (d < 2.6) dr *= sm(d / 2.6); } h += dr * (.75 + .5 * vn(x * .7, z * .7)); } }
    for (const [cx, cz, R] of TOWERS) { const d = Math.hypot(x - cx, z - cz) - R; if (d > 0 && d < 3 && cz < -30) h += .45 * Math.exp(-d / 1.1) * (cx < 20 ? 1 : .6); }
    /* [ambre r2] remblai au-dessus de la galerie (s'arrête au mur de tête : le rang de cellules du mur est caché) */
    if (z <= QB.zW + 1e-4 && z > 9) { const dx = Math.max(QB.x0 - x, 0, x - QB.x1); if (dx < QB.fall) { const w = 1 - sm(dx / QB.fall), T = QB.top + .08 * (vn(x * .9 + 3, z * .9) - .5); h = Math.max(h, lerp(h, T, w)); } }
    /* emprises : sous le plancher */
    for (const f of FOOT) { if (x > f.x0 + .25 && x < f.x1 - .25 && z > f.z0 + .25 && z < f.z1 - .25) { if (f.hole && x > f.hole.x0 - .6 && x < f.hole.x1 + .6 && z > f.hole.z0 - .6 && z < f.hole.z1 + .6) continue; h = Math.min(h, f.y0 - .3); } }
    for (const [cx, cz, R] of TOWERS) if (Math.hypot(x - cx, z - cz) < R - .25) h = Math.min(h, FY + .2);
    return h;
  };

  /* grille : sommets (rendu) et cellules (collision) */
  const VN = N + 1, VH = new Float32Array(VN * VN), H = new Float32Array(N * N), A0 = new Float32Array(N * N), A1 = new Float32Array(N * N), FL = new Uint8Array(N * N), MAT = new Uint8Array(N * N);
  const F_CLIFF = 1, F_HIDE = 2, F_PIT = 4, F_PORT = 16;
  const Xc = i => -S + (i + .5) * G;
  for (let j = 0; j < VN; j++) { if (!(j & 7)) yield; for (let i = 0; i < VN; i++) VH[j * VN + i] = final(-S + i * G, -S + j * G); }
  /* hauteur du sol dessiné (bilinéaire sur les sommets) : objets, lumière, ombres des dunes */
  const vAt = (i, j) => VH[clamp(j, 0, N) * VN + clamp(i, 0, N)];
  const gh = (x, z) => { if (x < -S || x > S || z < -S || z > S) return outerH(x, z); const fx = (x + S) / G, fz = (z + S) / G, i = Math.min(N - 1, Math.floor(fx)), j = Math.min(N - 1, Math.floor(fz)), u = fx - i, v = fz - j; return (vAt(i, j) * (1 - u) + vAt(i + 1, j) * u) * (1 - v) + (vAt(i, j + 1) * (1 - u) + vAt(i + 1, j + 1) * u) * v; };
  /* pose d'un objet : le plus bas du sol sous son emprise (il s'enfonce un peu côté amont, ne flotte jamais) */
  const gy = (x, z, r = .3) => Math.min(gh(x, z), gh(x - r, z - r), gh(x + r, z - r), gh(x - r, z + r), gh(x + r, z + r));
  function outerH(x, z) { const ax = Math.abs(x), az = Math.abs(z), bx = clamp(x, -S, S), bz = clamp(z, -S, S), base = gh(bx, bz), out = Math.max(ax - S, az - S, 0), A = 3.5 + 3 * fbm(x * .03 + 2, z * .03 + 5), w = (x + z) * .7071, ph = 4 * fbm((x - z) * .02, 1.3), t = (((w + ph * 18) / 18) % 1 + 1) % 1, pr = t < .7 ? sm(t / .7) : 1 - sm((t - .7) / .3);
    return base + sm(out / 8) * (A * pr + 1.5 * fbm(x * .05, z * .05)) - sm((out - 22) / 14) * (base * .5 + 2); }
  for (let j = 0; j < N; j++) { if (!(j & 15)) yield; for (let i = 0; i < N; i++) { const c = j * N + i, x = Xc(i), z = Xc(j); H[c] = Math.round(final(x, z) / .02) * .02; if (edgeD(x, z) < 3.2) FL[c] |= F_CLIFF; } }
  const fillC = (x0, x1, z0, z1, f) => { const a = Math.round((x0 + S) / G), b = Math.round((x1 + S) / G), c = Math.round((z0 + S) / G), d = Math.round((z1 + S) / G); for (let j = Math.max(0, c); j < Math.min(N, d); j++) for (let i = Math.max(0, a); i < Math.min(N, b); i++) f(j * N + i, i, j); };
  for (const f of FOOT) fillC(f.x0 + .5, f.x1 - .5, f.z0 + .5, f.z1 - .5, (c, i, j) => { const x = Xc(i), z = Xc(j); if (f.hole && x > f.hole.x0 - .5 && x < f.hole.x1 + .5 && z > f.hole.z0 - .5 && z < f.hole.z1 + .5) return; FL[c] |= F_HIDE; });
  for (const [cx, cz, R] of TOWERS) fillC(cx - R, cx + R, cz - R, cz + R, (c, i, j) => { if (Math.hypot(Xc(i) - cx, Xc(j) - cz) < R - .5) FL[c] |= F_HIDE; });
  /* matériaux du sol : 0 sable, 1 terre (lit de l'oued), 2 roche (pentes raides) */
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, x = Xc(i), z = Xc(j), zc = zcW(x), hw = hwW(x); if (Math.abs(z - zc) < hw - .6 + .9 * (vn(x * .4, z * .4) - .5)) MAT[c] = 1; }
  yield;

  /* ====================================================== 2. souterrain : qanat, citerne, trémies ====================================================== */
  /* rectangles alignés sur la maille de 50 cm : sol, plafond ; pit = trémie à ciel ouvert (escalier) ; rz1 : bout dessiné (la sortie est dans le portail) */
  const UGR = [
    { id: 'cis', x0: -35, x1: -27, z0: -17.5, z1: -10.5, y0: UG, y1: CISC },
    { id: 't1', x0: -27, x1: -3.5, z0: -13, z1: -11, y0: UG, y1: UGC },
    { id: 't2', x0: -3.5, x1: -1.5, z0: -13, z1: 18.5, rz1: 18, y0: UG, y1: UGC, open: 's' },
    { id: 'pitc', x0: -31.5, x1: -30, z0: -16.9, z1: -11.4, y0: UG, y1: CISC, pit: 1, top: CY },
    { id: 'pits', x0: -1.5, x1: 3.5, z0: 4, z1: 5.5, y0: UG, y1: UGC, pit: 1, top: 4.1 },
  ];
  const inR = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
  for (const r of UGR) fillC(r.x0, r.x1, r.z0, r.z1, c => { if (r.pit) { FL[c] |= F_PIT; H[c] = UG; A0[c] = A1[c] = 0; } else if (!(FL[c] & F_PIT)) { A0[c] = r.y0; A1[c] = Math.max(A1[c], r.y1); } });
  /* portail : la galerie sort dans la berge ; son toit plat affleure le haut de la pente */
  PORTAL.top = Math.max(...[-4, -3, -2, -1].map(x => final(x, PORTAL.z0))) + .06;
  fillC(QB.wx0, QB.wx1, QB.zW, QB.zW + .5, c => { FL[c] |= F_PORT; });   /* [ambre r2] rang du mur de tête : pas de sable dessiné (le mur le couvre) */
  for (let c = 0; c < N * N; c++) if (A1[c] > A0[c] && H[c] < A1[c] + .35) H[c] = A1[c] + .35;
  /* puits de la citerne (rond dans un carré d'une cellule de plafond) et soupirail à grille de la galerie du souk */
  const WELL = [-33.5, -14.5, .5], SHAFT = [-13.5, -12.5, .5];
  for (const [sx, sz, sr] of [WELL, SHAFT]) fillC(sx - sr, sx + sr, sz - sr, sz + sr, c => { FL[c] |= F_HIDE; });
  yield;

  /* ====================================================== 3. lumière cuite ====================================================== */
  const TN = 88, TOP = new Float32Array(TN * TN), tAt = (x, z) => clamp(Math.floor(z + S), 0, TN - 1) * TN + clamp(Math.floor(x + S), 0, TN - 1);
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) TOP[j * TN + i] = gh(-S + i + .5, -S + j + .5);
  const BTOP = [[FORT.x0, FORT.x1, FORT.z0, FORT.z1, FW + 1.2, COURT], [CARA.x0, CARA.x1, CARA.z0, CARA.z1, CY + 6.9 + 1.1, CCOURT]]; for (const h of HS) BTOP.push([h.x0, h.x1, h.z0, h.z1, h.y0 + h.lv.reduce((a, b) => a + b, 0) + 1.05]);
  for (const [x0, x1, z0, z1, y, hole] of BTOP) for (let z = Math.ceil(z0 + S) - S + .5; z < z1; z += 1) for (let x = Math.ceil(x0 + S) - S + .5; x < x1; x += 1) { if (hole && x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1) continue; const q = tAt(x, z); if (TOP[q] < y) TOP[q] = y; }
  for (const [cx, cz, R] of TOWERS) for (let z = cz - R; z < cz + R; z++) for (let x = cx - R; x < cx + R; x++) if (Math.hypot(x - cx, z - cz) < R) { const q = tAt(x, z); TOP[q] = Math.max(TOP[q], cx === FORT.x0 && cz === FORT.z1 ? 14.4 : FW + 1.4); }
  const SN = 44, SKY = new Float32Array(SN * SN), DIR = []; for (let a = 0; a < 8; a++) DIR.push([Math.cos(a / 8 * TAU), Math.sin(a / 8 * TAU)]);
  for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const cx = -S + (i + .5) * 2, cz = -S + (j + .5) * 2; let lo = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) lo = Math.min(lo, TOP[tAt(cx + a * .7, cz + b * .7)]); let occ = 0; for (const [dx, dz] of DIR) { let m = 0; for (const r of [1.5, 3, 5, 8, 12]) { const e = (TOP[tAt(cx + dx * r, cz + dz * r)] - lo - 1) / r; if (e > m) m = e; } occ += Math.min(1, Math.atan(m) / 1.25); } SKY[j * SN + i] = 1 - occ / 8; }
  const skyAt = (x, z) => { const fx = clamp((x + S) / 2 - .5, 0, SN - 1.001), fz = clamp((z + S) / 2 - .5, 0, SN - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = SKY[j * SN + i], b = SKY[j * SN + i + 1], c = SKY[(j + 1) * SN + i], d = SKY[(j + 1) * SN + i + 1]; return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; };
  const INT = [], LAMPS = [], LAMPI = [];   /* INT : [x0,x1,y0,y1,z0,z1, ambiance] ; lampes : [x,y,z,force] */
  const ugAt = (x, y, z) => { for (const r of UGR) if (!r.pit && inR(r, x, z, .05) && y < r.y1 + .04) return r; return null; };
  const pitAt = (x, z) => { for (const r of UGR) if (r.pit && inR(r, x, z, .05)) return r; return null; };
  const bake = (x, y, z, ny, o) => {
    const ug = ugAt(x, y, z), pit = !ug && pitAt(x, z);
    if (ug || (pit && y < pit.top - .05)) { let r = .13, g = .125, b = .13;
      for (let i = 0; i < LAMPS.length; i++) { const l = LAMPS[i], dx = x - l[0], dz = z - l[2]; if (dx > 10 || dx < -10 || dz > 10 || dz < -10) continue; const dy = y - l[1], q = dx * dx + dz * dz + dy * dy * 1.3; if (q > 100) continue; const f = l[3] * 2.6 / (1 + q * .22) * (1 - q / 100); r += f * 1.06; g += f * .86; b += f * .58; }
      for (const s of [WELL, SHAFT]) { const d = Math.hypot(x - s[0], z - s[1]); if (d < 4) { const f = .5 * Math.exp(-d * d / 2.2); r += f * 1.05; g += f * .95; b += f * .8; } }
      if (pit) { const f = clamp((y - pit.y0) / (pit.top - pit.y0), 0, 1) ** 1.3 * .8; r += f; g += f * .94; b += f * .86; }
      if (z > 14) { const f = .9 * sm((z - 14) / 4); r += f; g += f * .92; b += f * .8; }
      const m = ny < -.5 ? .85 : 1; o[0] = Math.min(1.45, r * m); o[1] = Math.min(1.35, g * m); o[2] = Math.min(1.2, b * m); return; }
    for (let q = 0; q < INT.length; q++) { const t = INT[q]; if (x > t[0] - .06 && x < t[1] + .06 && z > t[4] - .06 && z < t[5] + .06 && y > t[2] - .02 && y < t[3] + .02) { const d = Math.max(0, Math.min(x - t[0], t[1] - x, z - t[4], t[5] - z)); let v = t[6] + .38 * Math.exp(-d / 2.4), wr = 0;
      for (let i = 0; i < LAMPI.length; i++) { const l = LAMPI[i], dx = x - l[0], dz = z - l[2], dy = y - l[1], qq = dx * dx + dz * dz + dy * dy; if (qq < 49) wr += l[3] * 1.5 / (1 + qq * .3) * (1 - qq / 49); }
      if (ny < -.5) v *= .82; o[0] = v * 1.04 + wr * 1.05; o[1] = v * .99 + wr * .86; o[2] = v * .9 + wr * .6; return; } }
    const sk = skyAt(x, z), gr = gh(x, z), up = clamp((y - gr) / 4, 0, 1); let v = (.6 + .46 * sk) + (1 - sk) * .25 * up; if (y - gr < .55 && y > gr - .3) v *= .8 + .2 * clamp((y - gr) / .55, 0, 1); if (ny < -.5) v *= .74;
    /* lumière renvoyée par le sable : dessous et bas des murs plus chauds */
    const warm = ny < .3 ? .06 * (1 - up) : 0; o[0] = v * (1.03 + warm); o[1] = v * (.99 + warm * .4); o[2] = v * (.92 - warm * .4);
  };
  ctx.bake = bake; const A = new Arch(k, bake); A.merge = new Set(['ar_dark', 'lampA', 'ar_leaf']);
  k.amUnder = (x, z, top) => { for (const r of UGR) if (!r.pit && inR(r, x, z, .2) && top <= r.y1 + .4) return true; return false; }; A.under = k.amUnder;
  yield;

  /* ====================================================== 4. collisions du sol ====================================================== */
  const STR = []; /* emprises des escaliers : pas de pente douce autour */
  { const done = new Uint8Array(N * N), key = c => H[c] + '|' + A0[c] + '|' + A1[c] + '|' + (FL[c] & (F_CLIFF | F_PIT));
    for (let j = 0; j < N; j++) { if (!(j & 31)) yield; for (let i = 0; i < N; i++) { const c = j * N + i; if (done[c]) continue; const kc = key(c), same = (a, b) => a < N && b < N && !done[b * N + a] && key(b * N + a) === kc; let w = 1; while (same(i + w, j)) w++; let d = 1; g2: while (j + d < N) { for (let q = 0; q < w; q++) if (!same(i + q, j + d)) break g2; d++; } for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) done[(j + b) * N + i + a] = 1;
      const x0 = -S + i * G, x1 = -S + (i + w) * G, z0 = -S + j * G, z1 = -S + (j + d) * G, spans = A1[c] > A0[c] ? [[0, A0[c]], [A1[c], H[c]]] : [[0, H[c]]];
      for (const [y0, y1] of spans) { if (y1 - y0 < .01) continue; const s = k.col(x0, x1, y0, y1, z0, z1, MAT[c] === 2 ? 'concrete' : 'sand'); s.mm = 0; s.terrain = 1; s.ug = 1; s.occ = 1; if (!(FL[c] & F_PIT)) s.slope = 1;
        if (FL[c] & F_CLIFF) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; s.cliff = 1; s.slope = 0; if (Math.abs(cx) > Math.abs(cz)) { s.cnx = -Math.sign(cx); s.cnz = 0; } else { s.cnx = 0; s.cnz = -Math.sign(cz); } } } } } }
  yield;

  /* ====================================================== 5. sol dessiné ====================================================== */
  /* ombre portée des dunes sur le sable (le relief ne projette pas d'ombre en temps réel) */
  const duneShadow = (x, y, z) => { const hl = Math.hypot(SUN[0], SUN[2]), ux = SUN[0] / hl, uz = SUN[2] / hl, tn = SUN[1] / hl; let sh = 0; for (const r of [.7, 1.5, 2.5, 4, 6, 8.5, 11.5, 15]) { const px = x + ux * r, pz = z + uz * r; if (Math.abs(px) > S + 30 || Math.abs(pz) > S + 30) break; const e = gh(px, pz) - (y + r * tn) - .04; if (e > 0) sh = Math.max(sh, Math.min(1, e / .35) * (1 - r / 22)); } return sh; };
  const nAt = (x, z) => { const e = .5, gx = (gh(x + e, z) - gh(x - e, z)) / (2 * e), gz = (gh(x, z + e) - gh(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l, gx, gz]; };
  /* UV du sable : rides perpendiculaires au vent, direction qui tourne lentement, déformée (la répétition ne se voit pas) */
  const sandUV = (x, z, y) => { const th = .78 + .35 * (fbm(x * .02 + 3, z * .02) - .5) + .12 * Math.sin(x * .05 + z * .03), c = Math.cos(th), s = Math.sin(th), wx = x + 1.4 * Math.sin(z * .11) + .8 * fbm(x * .08, z * .08), wz = z + 1.4 * Math.sin(x * .09 + 1.3); return [(wx * c + wz * s) / 3.1 + .15 * y, (-wx * s + wz * c) / 3.1 + .35 * y]; };
  const tracks = []; /* traces de pneus et sentiers (teinte) : polylignes [pts, largeur, force] */
  tracks.push([[[-12, 44], [-6, 39.6], [-2.2, 35.4], [3, 33.2], [12, 33.6], [16.8, 32.6], [24, 34], [29, 30], [28.6, 26], [28.5, 17], [27, 10]], 2.2, .14], [[[7.6, 37.4], [7.8, 33.5]], 1.8, .1], [[[-20, 23.15], [-25.3, 23.15], [-30, 22], [-38, 21.5]], 2, .1]);
  tracks.push([[[19, -16], [19, -10], [5, -9], [5, 0], [5, 12]], 1.6, .08], [[[-21, -12], [-30, -12]], 1.4, .06], [[[-30, 2], [-27, 9], [-25, 16], [-24, 20]], 1.2, .07]);
  const trackAt = (x, z) => { let v = 0; for (const [pts, w, f] of tracks) for (let q = 0; q < pts.length - 1; q++) { const [ax, az] = pts[q], [bx, bz] = pts[q + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < w) { const rut = w > 1.7 ? Math.max(0, 1 - Math.abs(d - .78) / .28) : 1 - d / w; v = Math.max(v, f * rut); } } return v; };
  const sandTint = (x, z, y, n, cur) => { const big = fbm(x * .028 + 11, z * .028 - 4), red = fbm(x * .06 - 2, z * .06 + 9); let r = 1.02 + .06 * (big - .5) + .07 * (red - .5), g = .97 + .04 * (big - .5) - .02 * (red - .5), b = .9 + .05 * (big - .5) - .08 * (red - .5);
    /* crêtes plus claires, creux plus chauds et plus sombres ; versant au vent clair, sous le vent plus chaud */
    const crest = clamp(cur * 2.2, -1, 1), wind = (-n[3] - n[4]) * .7071; r *= 1 + .05 * crest + .03 * wind; g *= 1 + .05 * crest + .02 * wind; b *= 1 + .07 * crest + .01 * wind; if (crest < 0) { r *= 1 - .02 * crest; b *= 1 + .05 * crest; }
    const tr = trackAt(x, z); r *= 1 - tr * .9; g *= 1 - tr; b *= 1 - tr * 1.05; return [r, g, b]; };
  const curvAt = (x, z) => { const h0 = gh(x, z); let s = 0; for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1.1, 1.1], [-1.1, 1.1], [1.1, -1.1], [-1.1, -1.1]]) s += gh(x + a, z + b); return h0 - s / 8; };
  { const TILE = 16, nT = N / TILE;
    for (let tj = 0; tj < nT; tj++) for (let ti = 0; ti < nT; ti++) { yield; const mbs = [new MB(), new MB(), new MB()], VM = [new Map(), new Map(), new Map()];
      const vertX = (m, x, y, z, key) => { let q = VM[m].get(key); if (q !== undefined) return q; const mb = mbs[m], n = nAt(x, z);
        let uv; if (m === 2) { const ax = Math.abs(n[0]) > Math.abs(n[2]); uv = ax ? [z / 5.6, y / 4.6 + .3 * fbm(z * .05, 3)] : [x / 5.6, y / 4.6 + .3 * fbm(x * .05, 7)]; } else if (m === 1) uv = [x / 4.2 + .3 * fbm(z * .05, 11), z / 4.2 + .3 * fbm(x * .05, 13)];   /* [ambre r2] fentes plus grandes, sans répétition visible */ else uv = sandUV(x, z, y);
        const cur = curvAt(x, z), sh = duneShadow(x, y, z), t = m === 0 ? sandTint(x, z, y, n, cur) : m === 1 ? [1.04 + .1 * (vn(x * .3, z * .3) - .5), .93, .8] : [1.02, .95, .86];
        const sk = skyAt(x, z); let v = .78 + .3 * sk; v *= 1 - .42 * sh; mb.tint(t[0] * v * (1 + .02 * sh), t[1] * v, t[2] * v * (1 + .1 * sh)); q = mb.v(x, y, z, n[0], n[1], n[2], uv[0], uv[1]); VM[m].set(key, q); return q; };
      const vert = (m, i, j) => vertX(m, -S + i * G, vAt(i, j), -S + j * G, i * 1000 + j);
      /* [ambre r2] bord de la boue de l'oued : courbe lisse (triangles coupés le long du contour) au lieu de marches de 50 cm */
      const cut = (P, F) => { const side = F.map(f => f > 0 ? 1 : 0), lone = side[0] === side[1] ? 2 : side[0] === side[2] ? 1 : 0, A = P[lone], B = P[(lone + 1) % 3], C = P[(lone + 2) % 3], fA = F[lone], fB = F[(lone + 1) % 3], fC = F[(lone + 2) % 3], mA = side[lone], mO = 1 - mA;
        const X = (p, q, fp, fq, m) => { const t = fp / (fp - fq), ka = p[0] * 1000 + p[1], kb = q[0] * 1000 + q[1]; return vertX(m, -S + (p[0] + t * (q[0] - p[0])) * G, vAt(p[0], p[1]) + t * (vAt(q[0], q[1]) - vAt(p[0], p[1])), -S + (p[1] + t * (q[1] - p[1])) * G, 'e' + Math.min(ka, kb) + '_' + Math.max(ka, kb)); };
        mbs[mA].tri3(vert(mA, A[0], A[1]), X(A, B, fA, fB, mA), X(A, C, fA, fC, mA), 0, 1, 0);
        const pb = X(A, B, fA, fB, mO), pc = X(A, C, fA, fC, mO), vb = vert(mO, B[0], B[1]), vc = vert(mO, C[0], C[1]); mbs[mO].tri3(pb, vb, vc, 0, 1, 0); mbs[mO].tri3(pb, vc, pc, 0, 1, 0); };
      const soilF = (i, j) => { const x = -S + i * G, z = -S + j * G; return hwW(x) - .6 + .9 * (vn(x * .4, z * .4) - .5) - Math.abs(z - zcW(x)); };
      for (let j = tj * TILE; j < (tj + 1) * TILE; j++) for (let i = ti * TILE; i < (ti + 1) * TILE; i++) { const c = j * N + i; if (FL[c] & (F_HIDE | F_PIT | F_PORT)) continue;
        const h00 = vAt(i, j), h10 = vAt(i + 1, j), h01 = vAt(i, j + 1), h11 = vAt(i + 1, j + 1), slope = Math.max(Math.abs(h10 - h00), Math.abs(h11 - h01), Math.abs(h01 - h00), Math.abs(h11 - h10)) / G;
        const cxx = Xc(i), czz = Xc(j), eD = edgeD(cxx, czz);   /* roche : la crête des dunes du bord (bande au contour doux) et les pentes vraiment raides ; pas de taches isolées sur une dune */
        let m = MAT[c]; if ((eD < 2.2 + 1.8 * fbm(cxx * .07 + 5, czz * .07 - 3) && slope > .55) || slope > 1.4) m = 2; else if (m === 1 && slope > .5) m = 0;
        if (m !== 2 && slope <= .5 && Math.abs(Xc(j) - zcW(Xc(i))) < hwW(Xc(i)) + 1.5) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], F = P.map(p => soilF(p[0], p[1])), pos = F.filter(f => f > 0).length;
          if (pos === 0 || pos === 4) m = pos ? 1 : 0; else { for (const t of (Math.abs(h00 - h11) < Math.abs(h10 - h01) ? [[0, 1, 2], [0, 2, 3]] : [[1, 2, 3], [1, 3, 0]])) { const fs = t.map(q => F[q]); if (fs.every(f => f > 0) || fs.every(f => f <= 0)) { const mm = fs[0] > 0 ? 1 : 0; mbs[mm].tri3(...t.map(q => vert(mm, P[q][0], P[q][1])), 0, 1, 0); } else cut(t.map(q => P[q]), fs); } continue; } }
        const a = vert(m, i, j), b = vert(m, i + 1, j), cc = vert(m, i + 1, j + 1), d = vert(m, i, j + 1); if (Math.abs(h00 - h11) < Math.abs(h10 - h01)) mbs[m].quad(a, b, cc, d, 0, 1, 0); else mbs[m].quad(b, cc, d, a, 0, 1, 0); }
      for (const m of [0, 1, 2]) mbs[m].flush(k, m === 0 ? 'ar_amsand' : m === 1 ? 'ar_amsoil' : 'ar_amrock', null, { tag: 'ground' }); } }
  /* dunes au-delà de la limite : bande de raccord (sommets de 50 cm côté jeu, 2 m dehors), puis maille de 2 m jusqu'à 36 m */
  { const R2 = 36, step = 2, mb = new MB(), VM2 = new Map(), ov = (x, z, inner) => { const key = x.toFixed(2) + ':' + z.toFixed(2) + (inner ? 'i' : ''); let q = VM2.get(key); if (q !== undefined) return q; const y = inner ? gh(x, z) : outerH(x, z), n = nAt(x, z), uv = sandUV(x, z, y), sh = duneShadow(x, y, z), cur = curvAt(x, z), t = sandTint(x, z, y, n, cur), v = 1.02 * (1 - .42 * sh); mb.tint(t[0] * v, t[1] * v, t[2] * v * (1 + .1 * sh)); q = mb.v(x, y, z, n[0], n[1], n[2], uv[0], uv[1]); VM2.set(key, q); return q; };
    const E = S + R2, nO = (2 * E) / step;
    for (let j = 0; j < nO; j++) { if (!(j & 15)) yield; for (let i = 0; i < nO; i++) { const x0 = -E + i * step, z0 = -E + j * step, x1 = x0 + step, z1 = z0 + step; if (x1 > -S - 1.99 && x0 < S + 1.99 && z1 > -S - 1.99 && z0 < S + 1.99) continue; mb.quad(ov(x0, z0), ov(x1, z0), ov(x1, z1), ov(x0, z1), 0, 1, 0); } }
    /* bande de raccord : fermeture éclair entre le bord intérieur (0,5 m) et l'extérieur (2 m) */
    const zip = (inner, outer) => { let a = 0, b = 0; const ia = inner.map(p => ov(p[0], p[1], true)), ob = outer.map(p => ov(p[0], p[1], false)); while (a < ia.length - 1 || b < ob.length - 1) { const ta = (a + 1) / (ia.length - 1), tb = (b + 1) / (ob.length - 1); if (b >= ob.length - 1 || (a < ia.length - 1 && ta <= tb)) { mb.tri3(ia[a], ia[a + 1], ob[b], 0, 1, 0); a++; } else { mb.tri3(ia[a], ob[b + 1], ob[b], 0, 1, 0); b++; } } };
    const line = (x0, z0, x1, z1, st) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / st), out = []; for (let q = 0; q <= n; q++) out.push([x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n]); return out; };
    const Q = S + 2; zip(line(-S, -S, S, -S, G), line(-Q, -Q, Q, -Q, step)); zip(line(S, -S, S, S, G), line(Q, -Q, Q, Q, step)); zip(line(S, S, -S, S, G), line(Q, Q, -Q, Q, step)); zip(line(-S, S, -S, -S, G), line(-Q, Q, -Q, -Q, step));
    mb.flush(k, 'ar_amsand', null, { ns: 1 }); }
  yield;

  /* ====================================================== 6. outils de construction ====================================================== */
  const covered = [];
  const addInt = (x0, x1, y0, y1, z0, z1, amb) => { INT.push([x0, x1, y0, y1, z0, z1, amb]); covered.push({ x0, x1, y0, y1, z0, z1 }); };
  const rail = (x0, x1, z0, z1, y, h = 1.0) => { const mb = new MB(); mb.tint(.5, .4, .3); const lx = x1 - x0 >= z1 - z0, L = lx ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.1)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (lx) { mb.tube([x0, y + h - .03, cz], [x1, y + h - .03, cz], .035, .035, 6, 1, true); mb.tube([x0, y + h * .5, cz], [x1, y + h * .5, cz], .025, .025, 5, 1, true); for (let q = 0; q <= n; q++) { const x = x0 + .04 + (L - .08) * q / n; mb.tube([x, y, cz], [x, y + h - .06, cz], .04, .04, 5, 1, false); } }
    else { mb.tube([cx, y + h - .03, z0], [cx, y + h - .03, z1], .035, .035, 6, 1, true); mb.tube([cx, y + h * .5, z0], [cx, y + h * .5, z1], .025, .025, 5, 1, true); for (let q = 0; q <= n; q++) { const z = z0 + .04 + (L - .08) * q / n; mb.tube([cx, y, z], [cx, y + h - .06, z], .04, .04, 5, 1, false); } }
    mb.flush(k, 'ar_ampalm', bake); COL(k, x0, x1, y, y + h + .02, z0, z1, 'wood', 0); };
  /* lanterne : accrochée au plafond (tige jusqu'à mount.ceil) ou à un mur (potence jusqu'au point mount.wall) ; jamais en l'air */
  const lantern = (x, y, z, f = .8, ug = false, mount = null) => { A.lantern(x, y, z); (ug ? LAMPS : LAMPI).push([x, y, z, f]);
    /* [ambre r2] lanterne de cuivre : chapeau conique à bulbe, anneau, culot ; la boîte de verre du kit au milieu (plus un simple cube) */
    { const mb = new MB(); mb.tint(1.05, .78, .4); mb.tube([x, y + .095, z], [x, y + .2, z], .115, .025, 8, .3, true); mb.tube([x, y + .2, z], [x, y + .25, z], .035, .01, 6, .3, true); mb.tube([x, y + .27, z - .025], [x, y + .27, z + .025], .03, .03, 8, .3, false);
      mb.tube([x, y - .115, z], [x, y - .19, z], .1, .025, 8, .3, true); mb.tint(.85, .62, .3); mb.tube([x, y + .08, z], [x, y + .1, z], .1, .1, 8, .3, true); mb.tube([x, y - .125, z], [x, y - .105, z], .095, .095, 8, .3, true); mb.flush(k, 'ar_iron', bake, { fine: true }); }
    if (mount) { A.begin('ar_iron'); A.tint(.24, .24, .25); if (mount.ceil !== undefined) A.rod(x, y + .29, z, x, mount.ceil + .03, z, .008, 3); else { const [wx, wz] = mount.wall; A.rod(x, y + .29, z, wx, y + .29, wz, .012, 3); A.rod(wx, y + .05, wz, wx, y + .42, wz, .016, 4); A.rod(x + (wx - x) * .55, y + .29, z + (wz - z) * .55, wx, y + .08, wz, .009, 3); } A.end(true); } };
  /* volée le long d'un mur intérieur ; trémie au-dessus de la fin de la volée (2,05 m d'échappée), au ras de la dernière marche */
  /* pied et arrivée dégagés (0,86 m : on passe sans tourner), giron réduit si la pièce est courte (jamais sous 0,235) */
  const flight = (side, xi0, xi1, zi0, zi1, y0, y1, w = 1.05, rev = false, tr0 = .26) => {
    const RZ = .215, n = Math.ceil((y1 - y0) / RZ - 1e-6), len = side === 'n' || side === 's' ? xi1 - xi0 : zi1 - zi0, tread = Math.min(tr0, Math.max(.235, (len - 1.74) / n)), run = n * tread, FOOT = Math.max(.15, Math.min(.9, (len - run) / 2)), r = (y1 - y0) / n, sb = y1 - .32;
    /* trémie : 2,1 m d'échappée sur les marches couvertes, et le corps (1,75 m, rayon 0,38) passe sous le bord quand il monte */
    let iS = 0; while (iS < n && y0 + r * (iS + 1) + 2.1 <= sb) iS++; let iB = 0; while (iB < n && y0 + r * (iB + 1) + 1.82 <= sb) iB++; const h0 = Math.max(0, Math.min(iS * tread, iB * tread - .8));
    let hole, fp; if (side === 'n' || side === 's') { const cz = side === 'n' ? zi0 + w / 2 : zi1 - w / 2, sx = rev ? xi1 - FOOT : xi0 + FOOT; mudStair(ctx, sx, cz, w, rev ? 'x-' : 'x+', y0, y1, { tread, rise: RZ, open: side === 'n' ? 1 : -1, wallSide: side === 'n' ? -1 : 1 }); fp = rev ? [sx - run, sx, cz - w / 2, cz + w / 2] : [sx, sx + run, cz - w / 2, cz + w / 2]; hole = rev ? [sx - run, sx - h0, fp[2], fp[3]] : [sx + h0, sx + run, fp[2], fp[3]]; }
    else { const cx = side === 'w' ? xi0 + w / 2 : xi1 - w / 2, sz = rev ? zi1 - FOOT : zi0 + FOOT; mudStair(ctx, cx, sz, w, rev ? 'z-' : 'z+', y0, y1, { tread, rise: RZ, open: side === 'w' ? 1 : -1, wallSide: side === 'w' ? -1 : 1 }); fp = rev ? [cx - w / 2, cx + w / 2, sz - run, sz] : [cx - w / 2, cx + w / 2, sz, sz + run]; hole = rev ? [fp[0], fp[1], sz - run, sz - h0] : [fp[0], fp[1], sz + h0, sz + run]; }
    /* trémie élargie de 45 cm côté pièce : la tête passe à côté du bord (et la navigation des bots voit les marches) */
    const gap = (side === 'w' || side === 'e' ? xi1 - xi0 : zi1 - zi0) - 2 * w - .07; let wid = Math.max(0, Math.min(.45, gap)); if (gap - wid < .2) wid = Math.max(0, gap);   /* garde-corps (7 cm) collé à la volée d'en face s'il en resterait moins de 20 cm */
    if (side === 'w') hole[1] += wid; else if (side === 'e') hole[0] -= wid; else if (side === 'n') hole[3] += wid; else hole[2] -= wid;
    STR.push(fp); return { hole, run, n, side, rev, w, fp };
  };
  /* garde-corps autour d'une trémie : côté pièce et bout bas ; l'arrivée reste libre */
  /* garde-corps de trémie : côté pièce (arrêté à 55 cm de l'arrivée, pour sortir en tournant) et au bout bas */
  const holeRails = (f, y) => { const [a, b, c, d] = f.hole, t = .07, e = .55;
    if (f.side === 'n' || f.side === 's') { const a2 = f.rev ? a + e : a, b2 = f.rev ? b : b - e; if (f.side === 'n') rail(a2, b2, d, d + t, y); else rail(a2, b2, c - t, c, y); if (f.rev) rail(b, b + t, c, d, y); else rail(a - t, a, c, d, y); }
    else { const c2 = f.rev ? c + e : c, d2 = f.rev ? d : d - e; if (f.side === 'w') rail(b, b + t, c2, d2, y); else rail(a - t, a, c2, d2, y); if (f.rev) rail(a, b, d, d + t, y); else rail(a, b, c - t, c, y); } };
  const roofIn = (tp, bt, h) => tp + bt * h - .03;   /* bord du toit sous l'acrotère (fruit compris) : pas de fente le long du mur */

  /* ====================================================== 7. maisons ====================================================== */
  /* murs mitoyens (maisons accolées, maisons contre le caravansérail) : ni fenêtre, ni solive, ni gargouille, ni merlon de ce côté ;
     le fruit des deux murs et la gorge de leurs coins arrondis sont bouchés plus bas (joints) */
  const PB = HS.map(h => ({ id: h.id, x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1 })).concat([{ id: 'cara', ...CARA }]), PARTY = [], SH = {};
  for (const P of PB) for (const Q of PB) { if (P === Q) continue;
    if (Math.abs(P.x1 - Q.x0) < .02) { const u0 = Math.max(P.z0, Q.z0), u1 = Math.min(P.z1, Q.z1); if (u1 - u0 > .5) PARTY.push({ ax: 'z', p: P.x1, u0, u1, A: P.id, B: Q.id }); }
    if (Math.abs(P.z1 - Q.z0) < .02) { const u0 = Math.max(P.x0, Q.x0), u1 = Math.min(P.x1, Q.x1); if (u1 - u0 > .5) PARTY.push({ ax: 'x', p: P.z1, u0, u1, A: P.id, B: Q.id }); } }
  const partyOn = (id, sd, u = null, m = 1) => PARTY.some(q => ((q.A === id && sd === (q.ax === 'z' ? 'e' : 's')) || (q.B === id && sd === (q.ax === 'z' ? 'w' : 'n'))) && (u === null || (u > q.u0 - m && u < q.u1 + m)));
  const nearParty = (x, z, m = .7) => PARTY.some(q => (q.ax === 'z' ? Math.abs(x - q.p) < m && z > q.u0 - m && z < q.u1 + m : Math.abs(z - q.p) < m && x > q.u0 - m && x < q.u1 + m));
  k.amParty = PARTY;
  const ROOMS = [], ROOFS = [];
  for (const h of HS) { yield; const R = RS('house:' + h.id), t = .5, lvN = h.lv.length, holes = [];
    const fl = [h.y0]; for (const v of h.lv) fl.push(fl[fl.length - 1] + v);
    const roofAccess = !h.low && !!h.stair, fSide = l => (l % 2 === 0 ? h.stair : OPP[h.stair]), hasF = l => !!h.stair && (l + 1 < lvN || roofAccess);
    const tone = h.grove ? [1.02, .96, .88] : [1 + .05 * (R() - .5), .99 + .04 * (R() - .5), .96 + .06 * (R() - .5)];
    const doorClear = h.doors.map(([sd, u]) => (SIDES[sd].ax === 'x' ? [u - 1.45, u + 1.45, sd === 'n' ? h.z0 : h.z1 - 2.2, sd === 'n' ? h.z0 + 2.2 : h.z1] : [sd === 'w' ? h.x0 : h.x1 - 2.2, sd === 'w' ? h.x0 + 2.2 : h.x1, u - 1.45, u + 1.45]));   /* le vantail ouvert à 126° va jusqu'à 1,3 m de l'axe */
    for (const [sd, u] of h.doors) { const shop = h.shop === sd; holes.push(shop ? { side: sd, u, w: 2.4, y0: h.y0, y1: h.y0 + 2.45, kind: 'shop', lintel: true } : { side: sd, u, w: 1.25, y0: h.y0, y1: h.y0 + (R() < .5 ? 2.5 : 2.35), arch: R() < .5 ? 'round' : null, kind: 'door', leaf: R() < .5 ? 'open' : 'ajar', col: [[.56, .4, .28], [.36, .44, .5], [.5, .34, .26]][Math.floor(R() * 3)] }); }
    /* fenêtres : par étage, jamais derrière une volée ; moucharabieh en haut, volets en bas, fentes au rez */
    for (let l = 0; l < lvN; l++) { const y = fl[l]; for (const sd of ['n', 's', 'e', 'w']) { if (hasF(l) && sd === fSide(l)) continue; const S2 = SIDES[sd], a = S2.ax === 'x' ? h.x0 : h.z0, b = S2.ax === 'x' ? h.x1 : h.z1, L = b - a, nW = Math.max(1, Math.floor((L - 1.5) / 2.6));
      for (let q = 0; q < nW; q++) { const u = a + (q + 1) * L / (nW + 1); if (partyOn(h.id, sd, u)) continue; if (holes.some(o => o.side === sd && Math.abs(o.u - u) < (o.w || 1) / 2 + .9 && o.y0 < y + 3)) continue; if (l === 0 && R() < .45) holes.push({ side: sd, u, w: .24, y0: y + 1.5, y1: y + 2.4, kind: 'slit', lintel: false }); else holes.push({ side: sd, u, w: l ? .8 : .7, y0: y + (l ? .95 : 1.25), y1: y + (l ? 2.25 : 2.3), kind: 'win', arch: R() < .3 ? 'round' : null, screen: l && R() < .6 ? 'lattice' : R() < .4 ? 'bars' : 'shutter' }); } } }
    const sh = shell(ctx, { id: h.id, x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, yb: h.yb, y0: h.y0, lv: h.lv, t, par: h.low && !h.grove ? 1.0 : 1.05, tone, holes, r: .55 });
    const xi0 = h.x0 + t, xi1 = h.x1 - t, zi0 = h.z0 + t, zi1 = h.z1 - t, front = h.shop || h.doors[0][0];
    /* merlons : à gradins sur la façade principale, triangles ou bombés ailleurs */
    for (const sd of ['n', 's', 'e', 'w']) if ((!h.low || sd === h.shop) && !partyOn(h.id, sd)) merlons(ctx, sh, sd, { kind: sd === front ? 'step' : h.tall ? 'tri' : R() < .5 ? 'tri' : 'round', tone });
    /* bouts de solives : pas sur la façade de boutique sous l'auvent et la pergola */
    const shopW = h.shop ? (h.shop === 's' ? h.z1 : h.z0) : null;
    facade(ctx, sh, { vents: !h.low, skip: (x, z, y) => nearParty(x, z) || (h.shop ? y < h.y0 + 3.7 && Math.abs(z - shopW) < .6 : false) });
    SH[h.id] = sh;
    const narrowH = Math.min(h.x1 - h.x0, h.z1 - h.z0) - 2 * t < 3.2;   /* maison étroite : pas de vantail (il barrerait le passage entre la volée et le mur) */
    for (const ho of sh.holes) if (ho.kind === 'win') windowFill(ctx, ho, { at: .55 });
    const str0 = STR.length;
    /* étages : sol, murs intérieurs, volée, plancher ou toit percé de la trémie, garde-corps */
    const rI = roofIn(sh.tp, .008, fl[lvN] - h.y0); let prevHole = null;
    for (let l = 0; l < lvN; l++) { const y = fl[l], top = l + 1 === lvN, room = { h: h.id, l, x0: xi0, x1: xi1, z0: zi0, z1: zi1, y, clear: [], kind: l ? 'up' : h.shop ? 'shop' : h.grove ? 'pump' : 'ground', lamp: fl[l + 1] - .2 };
      if (l === 0) { slab(ctx, xi0, xi1, zi0, zi1, y, { floor: h.shop ? 'pave' : 'plaster', under: false, th: Math.max(.7, y - h.yb + .05) }); room.clear.push(...doorClear); }   /* jusqu'au pied des murs : pas de vide sous le sol */
      if (prevHole) room.clear.push(prevHole);
      innerWalls(ctx, sh, y, fl[l + 1]); addInt(xi0, xi1, y, fl[l + 1], zi0, zi1, l === 0 ? .4 : .5);
      const narrow = ((h.stair === 'w' || h.stair === 'e') ? xi1 - xi0 : zi1 - zi0) < 2 * 1.05 + 1.4;   /* pièce trop étroite pour un couloir entre deux volées : la seconde repart en sens inverse */
      const f = hasF(l) ? flight(fSide(l), xi0, xi1, zi0, zi1, y, fl[l + 1], 1.05, narrow && l % 2 === 1) : null;
      if (f) room.clear.push([f.fp[0] - .9, f.fp[1] + .9, f.fp[2] - .9, f.fp[3] + .9]);
      if (top) slab(ctx, h.x0 + rI, h.x1 - rI, h.z0 + rI, h.z1 - rI, fl[l + 1], { hole: f ? f.hole : null, ur: [xi0, xi1, zi0, zi1], roof: 1, floor: 'plaster', ftone: [1.03, 1, .94] });
      else slab(ctx, xi0, xi1, zi0, zi1, fl[l + 1], { hole: f ? f.hole : null, floor: R() < .5 ? 'mat' : 'plaster' });
      if (f) holeRails(f, fl[l + 1]);
      prevHole = f && !top ? [f.hole[0] - .9, f.hole[1] + .9, f.hole[2] - .9, f.hole[3] + .9] : null; ROOMS.push(room); }
    /* [ambre r2] vantaux posés après les volées : rabattus contre le mur, du côté libre (jamais devant une volée) */
    { const fps = STR.slice(str0), avoid = (x0, x1, z0, z1) => fps.some(f => x1 > f[0] - .5 && x0 < f[1] + .5 && z1 > f[2] - .5 && z0 < f[3] + .5) || x0 < h.x0 + .45 || x1 > h.x1 - .45 || z0 < h.z0 + .45 || z1 > h.z1 - .45;
      for (const ho of sh.holes) if (ho.kind === 'door' && !narrowH) doorLeaves(ctx, ho, { avoid }); }
    if (roofAccess) ROOFS.push({ h, y: fl[lvN], x0: h.x0 + rI + .3, x1: h.x1 - rI - .3, z0: h.z0 + rI + .3, z1: h.z1 - rI - .3, hole: STR[STR.length - 1] });
    else { const f = COL(k, h.x0 + .3, h.x1 - .3, fl[lvN], fl[lvN] + 1.1, h.z0 + .3, h.z1 - .3, 'concrete', 0); if (f) { f.roof = 1; f.mvo = 1; } }
    h.sh = sh; h.fl = fl;
  }

  /* ====================================================== 8. fort (qasr) ====================================================== */
  yield;
  { const t = .9, tI = .6, tone = [1.03, .98, .9];
    const cuts = TOWERS.map(([x, z, r]) => [x, z, r - .25]);
    const holes = [{ side: 's', u: 19, w: 3, y0: FY, y1: FY + 3.9, arch: 'pointed', kind: 'door' }, { side: 'w', u: -28.5, w: 1.4, y0: FY, y1: FY + 2.6, arch: 'round', kind: 'door', leaf: 'open' }, { side: 'e', u: -31.2, w: 1.2, y0: FY, y1: FY + 2.4, arch: 'round', kind: 'door', leaf: 'ajar' }];
    const slit = (side, u) => holes.push({ side, u, w: .22, y0: FY + 1.6, y1: FY + 3, kind: 'slit', lintel: false });
    for (const u of [12.5, 16.5, 22, 26]) slit('n', u); for (const u of [12, 15, 23, 26.5]) slit('s', u); for (const u of [-33, -21.3]) slit('e', u); for (const u of [-33, -24]) slit('w', u);
    const sh = shell(ctx, { id: 'fort', ...FORT, yb: 3, y0: FY, lv: [4.6], t, par: 1.15, tp: .38, tone, holes, cuts, r: .6, bt: .01 });
    for (const sd of ['n', 's', 'e', 'w']) merlons(ctx, sh, sd, { kind: 'step', tone, pitch: 1.1, h: .66, w: .6 });
    facade(ctx, sh, { vents: true, ventY: FY + 3.9, beams: false });
    for (const ho of sh.holes) if (ho.kind === 'door') doorLeaves(ctx, { ...ho, leaf: ho.leaf || 'open', col: [.46, .33, .23] });
    innerWalls(ctx, sh, FY, FW, { tone: [1.04, 1, .94] }); yield;
    /* tours d'angle : bastions pleins à plate-forme, brèche vers le chemin de ronde ; la tour sud-ouest est la guette (escalier, fentes de tir) */
    const LOOK = { yS: FW + 3.2 }, LS = { x0: FORT.x0 + .43, x1: FORT.x0 + 1.69, z1: -20.46 };
    for (const [cx, cz, Rr] of TOWERS) { const look = cx === FORT.x0 && cz === FORT.z1;
      if (look) { const la = Math.atan2(LS.z1 - .25 - cz, (LS.x0 + LS.x1) / 2 - cx), gw = 1.75 / Rr,   /* baie de la guette plus large que la volée (1,26 m) : les bords ne mordent pas sur les marches */ emb = [{ a0: la - gw / 2, a1: la + gw / 2, y0: LOOK.yS, y1: LOOK.yS + 2.3 }];
        for (let q = 0; q < 6; q++) { const a = la + Math.PI / 3 + q * (Math.PI * 1.25 / 5); emb.push({ a0: a - .07, a1: a + .07, y0: LOOK.yS + 1.22, y1: LOOK.yS + 1.74 }); }
        roundTower(ctx, { cx, cz, R: Rr, yb: 3, y0: FY, yS: LOOK.yS, yTop: LOOK.yS + 2.02, tp: .42, holes: emb, tone, mh: .5, skipA: a => Math.abs(((a - la + Math.PI) % TAU + TAU) % TAU - Math.PI) < gw / 2 + .14 }); }
      else { const ga = Math.atan2((FORT.z0 + FORT.z1) / 2 - cz, (FORT.x0 + FORT.x1) / 2 - cx), gw = 2.1 / Rr;   /* brèche assez large pour le corps malgré les boîtes en gradins de l'acrotère */
        roundTower(ctx, { cx, cz, R: Rr, yb: 3, y0: FY, yS: FW + .25, yTop: FW + 1.4, tp: .42, tone, holes: [{ a0: ga - gw / 2, a1: ga + gw / 2, y0: FW + .25, y1: FW + 1.7 }], skipA: a => Math.abs(((a - ga + Math.PI) % TAU + TAU) % TAU - Math.PI) < gw / 2 + .14 }); } }
    yield; /* murs de cour : nord et sud sur toute la largeur, ouest (arcade) et est (chambrée) entre eux */
    const yT = FW;
    const nH = [{ u: 11.3, w: 1.3, y0: FY, y1: FY + 2.45, arch: 'round', kind: 'door', leaf: 'open' }, { u: 22.4, w: 1.3, y0: FY, y1: FY + 2.5, kind: 'door', leaf: 'ajar' }, { u: 27.25, w: 1.2, y0: FY, y1: FY + 2.4, arch: 'round', kind: 'door' }, { u: 24.9, w: .8, y0: FY + 1.2, y1: FY + 2.4, kind: 'win', screen: 'lattice' }];
    const sH = [{ u: 10.75, w: 1.2, y0: FY, y1: FY + 2.4, arch: 'round', kind: 'door' }, { u: 19, w: 3, y0: FY, y1: FY + 3.7, arch: 'pointed', kind: 'pass' }, { u: 27.25, w: 1.2, y0: FY, y1: FY + 2.4, arch: 'round', kind: 'door' }, { u: 14.5, w: .8, y0: FY + 1.2, y1: FY + 2.4, kind: 'win', screen: 'bars' }, { u: 23.5, w: .8, y0: FY + 1.2, y1: FY + 2.4, kind: 'win', screen: 'bars' }];
    const wH = []; for (const u of [-31.6, -28.6, -25.6]) wH.push({ u, w: 2.2, y0: FY, y1: FY + 3.4, arch: 'round', kind: 'pass' });
    const eH = [{ u: -28, w: 1.3, y0: FY, y1: FY + 2.5, arch: 'round', kind: 'door', leaf: 'open' }, { u: -31.4, w: .8, y0: FY + 1.2, y1: FY + 2.4, kind: 'win', screen: 'lattice' }, { u: -24.4, w: .8, y0: FY + 1.2, y1: FY + 2.4, kind: 'win', screen: 'lattice' }];
    const xi0 = FORT.x0 + t, xi1 = FORT.x1 - t, zi0 = FORT.z0 + t, zi1 = FORT.z1 - t;
    const hN = wallStrip(ctx, 'x', xi0, xi1, COURT.z0 - tI, COURT.z0, FY - .8, yT, nH, { tone, ends: [false, false] }), hS = wallStrip(ctx, 'x', xi0, xi1, COURT.z1, COURT.z1 + tI, FY - .8, yT, sH, { tone, ends: [false, false] });
    wallStrip(ctx, 'z', COURT.z0, COURT.z1, COURT.x0 - tI, COURT.x0, FY - .8, yT, wH, { tone, ends: [false, false] }); const hE = wallStrip(ctx, 'z', COURT.z0, COURT.z1, COURT.x1, COURT.x1 + tI, FY - .8, yT, eH, { tone, ends: [false, false] });
    for (const ho of [...hN, ...hS, ...hE]) { if (ho.kind === 'door' && ho.leaf) doorLeaves(ctx, ho); else if (ho.kind === 'win') windowFill(ctx, ho); }
    /* passage de la porte (murs latéraux avec portes des corps de garde) ; refend entre poste de commandement et salle radio */
    for (const [a, b] of [[16.9, 17.5], [20.5, 21.1]]) wallStrip(ctx, 'z', COURT.z1 + tI, zi1, a, b, FY - .8, yT - .32, [{ u: -20.4, w: 1.1, y0: FY, y1: FY + 2.3, arch: 'round', kind: 'door' }], { tone, ends: [false, false] });
    wallStrip(ctx, 'z', zi0, COURT.z0 - tI, 18.7, 19.3, FY - .8, yT - .32, [{ u: -35.6, w: 1.1, y0: FY, y1: FY + 2.3, kind: 'door' }], { tone, ends: [false, false] });
    yield; /* sols et toits (chemin de ronde) */
    const rN = [xi0, xi1, zi0, COURT.z0 - tI], rS = [xi0, xi1, COURT.z1 + tI, zi1], rW = [xi0, COURT.x0 - tI, COURT.z0, COURT.z1], rE = [COURT.x1 + tI, xi1, COURT.z0, COURT.z1];
    for (const r of [rN, rS, rW, rE]) slab(ctx, r[0], r[1], r[2], r[3], FY, { floor: 'pave', under: false, th: .7 });
    const fE = flight('e', rE[0], rE[1], rE[2], rE[3], FY, FW, 1.1, true);
    const rin = roofIn(.38, .01, 4.6), rf = [1.02, .99, .93];
    slab(ctx, FORT.x0 + rin, FORT.x1 - rin, FORT.z0 + rin, COURT.z0, FW, { ur: rN, roof: 1, ftone: rf });
    slab(ctx, FORT.x0 + rin, FORT.x1 - rin, COURT.z1, FORT.z1 - rin, FW, { ur: rS, roof: 1, ftone: rf });
    slab(ctx, FORT.x0 + rin, COURT.x0, COURT.z0, COURT.z1, FW, { ur: rW, roof: 1, ftone: rf });
    slab(ctx, COURT.x1, FORT.x1 - rin, COURT.z0, COURT.z1, FW, { ur: rE, roof: 1, hole: fE.hole, ftone: rf });
    holeRails(fE, FW);
    for (const [a, b, c, d, amb] of [[...rN, .36], [...rS, .34], [...rW, .5], [...rE, .4]]) addInt(a, b, FY, FW - .32, c, d, amb);
    /* garde-corps du chemin de ronde côté cour (brèche à l'arrivée de l'escalier de la cour) */
    const pY = FW + .95, pT = .3;
    for (const [u0, u1] of minus(COURT.x0 - .3, COURT.x1 + .3, [[19.35, 20.65]])) lowWall(ctx, u0, u1, COURT.z0 - pT, COURT.z0, FW, pY, { tone });
    lowWall(ctx, COURT.x0 - .3, COURT.x1 + .3, COURT.z1, COURT.z1 + pT, FW, pY, { tone });
    lowWall(ctx, COURT.x0 - pT, COURT.x0, COURT.z0, COURT.z1, FW, pY, { tone }); lowWall(ctx, COURT.x1, COURT.x1 + pT, COURT.z0, COURT.z1, FW, pY, { tone });
    /* escalier de la cour : volée pleine le long du mur nord, palier, muret rampant */
    { const xs0 = 13.6, st = mudStair(ctx, xs0, COURT.z0 + .62, 1.24, 'x+', FY, FW, { base: FY - .2 }), x1 = xs0 + st.run; STR.push([xs0 - .8, 20.65, COURT.z0, COURT.z0 + 1.24]);
      const mb = new MB(); mb.tint(1.02, .98, .92); mb.box(x1, 20.65, FY - .2, FW, COURT.z0, COURT.z0 + 1.24, 2.6, 'y'); mb.flush(k, 'ar_amplaster', bake); COL(k, x1, 20.65, FY - .2, FW, COURT.z0, COURT.z0 + 1.24, 'concrete', 0);
      rampWall(ctx, 'x', xs0, x1, COURT.z0 + 1.24, COURT.z0 + 1.54, FY - .2, FY + .95, FW + .95, { tone }); lowWall(ctx, x1, 20.95, COURT.z0 + 1.24, COURT.z0 + 1.54, FW, pY, { tone }); lowWall(ctx, 20.65, 20.95, COURT.z0, COURT.z0 + 1.24, FW, pY, { tone }); }
    /* escalier de la guette : sur le chemin de ronde ouest, contre l'acrotère ; la dernière marche glisse 12 mm sous le seuil de la tour */
    { const n = Math.ceil((LOOK.yS - FW) / .21 - 1e-6), run = n * .28, z0 = LS.z1 - run;
      mudStair(ctx, (LS.x0 + LS.x1) / 2, z0, LS.x1 - LS.x0, 'z+', FW, LOOK.yS - .012, { base: FW - .02 }); STR.push([LS.x0, LS.x1, z0, LS.z1 + .5]);
      rampWall(ctx, 'z', z0, LS.z1 + .3, LS.x1, LS.x1 + .28, FW, FW + .95, LOOK.yS + .95, { tone });
      /* plinthe entre l'acrotère et l'escalier (pas de fente) */
      { const mb = new MB(); mb.tint(...tone); mb.box(FORT.x0 + .36, LS.x0, FW - .02, FW + 1.19, z0, LS.z1, 2.6, 'y'); mb.flush(k, 'ar_amplaster', bake); COL(k, FORT.x0 + .36, LS.x0, FW - .02, FW + 1.19, z0, LS.z1, 'concrete', 0); } }
    yield; /* poste de commandement (nord-ouest) : table des cartes, radios ; salle radio (nord-est) ; chambrée (est) ; corps de garde (sud) */
    const cz = (rN[2] + rN[3]) / 2, ceil = FW - .2;
    table(ctx, 15.4, cz, FY, 2.4, 1.2, { map: true }); table(ctx, 17.6, rN[2] + .45, FY, 1.6, .7); radio(ctx, 17.1, rN[2] + .45, FY + .78); radio(ctx, 18, rN[2] + .45, FY + .78, 1);
    crate(ctx, 12.3, rN[2] + .45, FY, .9, .55, .6, { ammo: true }); crate(ctx, 13.3, rN[2] + .45, FY, .9, .55, .6, { ammo: true }); chest(ctx, 12.7, rN[3] - .5, FY, 1.1, .6, .55);
    table(ctx, 23.6, rN[2] + .45, FY, 3, .75); for (const x of [22.4, 23.2, 24, 24.8]) radio(ctx, x, rN[2] + .42, FY + .78, Math.round(x * 5) & 1); crate(ctx, 27.4, rN[3] - .45, FY, .8, .5, .6, { ammo: true }); drum(ctx, 28.3, rN[2] + .6, FY, [.32, .38, .26]);
    for (const [x, z] of [[12.4, cz], [16.6, cz], [21.8, cz], [26.4, cz], [26.5, -26.4], [12.6, -20.4], [19, -20.4], [25.6, -20.4], [10.4, -27.5]]) lantern(x, FY + 3.1, z, .8, false, { ceil });
    cot(ctx, 26.55, -32.3, FY, 'z'); cot(ctx, 26.55, -30.35, FY, 'z'); crate(ctx, 27.45, -32.95, FY, .8, .5, .6, { ammo: true });   /* chambrée : lits au sud, passage de 2 m libre jusqu'au pied de la volée */
    table(ctx, 13.6, -20.3, FY, 1.5, .8); crate(ctx, 15.9, -21.4, FY, .7, .5, .5); cot(ctx, 26.5, -20.4, FY, 'x');
    for (const z of [-32.6, -24.4, -23.4]) jar(ctx, 9.55, z, FY, 1.05);
    /* cour : abreuvoir, caisses ; dehors, sacs de sable de part et d'autre de la porte */
    trough(ctx, 23.4, 25.2, -26.6, -25.9, FY - .02, true); crate(ctx, 15.2, -24, FY - .02, 1, .7, .8, { ammo: true }); crate(ctx, 15.4, -24.1, FY + .68, .7, .5, .6);
    sandbags(ctx, [[17.4, -17.1], [16, -15.6]], gy(16.7, -16.3, .8), 1.0, { yAt: gh }); sandbags(ctx, [[20.6, -17.1], [22, -15.6]], gy(21.3, -16.3, .8), 1.0, { yAt: gh });
  }

  /* ====================================================== 9. caravansérail ====================================================== */
  yield;
  { const t = .8, tI = .6, tone = [1.04, .99, .92], L1 = CY + 3.5, RF = CY + 6.9, C = CCOURT;
    const holes = [{ side: 'e', u: -12.2, w: 2.6, y0: CY, y1: CY + 3.3, arch: 'pointed', kind: 'door' }];
    for (const u of [-38, -32, -27]) holes.push({ side: 'n', u, w: .24, y0: CY + 1.6, y1: CY + 2.6, kind: 'slit', lintel: false }, { side: 'n', u: u + 1.5, w: .7, y0: L1 + 1, y1: L1 + 2.1, kind: 'win', screen: 'lattice' });
    for (const u of [-38, -32, -26]) holes.push({ side: 's', u, w: .24, y0: CY + 1.6, y1: CY + 2.6, kind: 'slit', lintel: false }); for (const u of [-36.4, -30.4]) holes.push({ side: 's', u, w: .7, y0: L1 + 1, y1: L1 + 2.1, kind: 'win', screen: 'lattice' });
    for (const u of [-20, -9]) holes.push({ side: 'w', u, w: .8, y0: L1 + 1, y1: L1 + 2.2, kind: 'win', arch: 'round', screen: 'shutter' });
    const sh = shell(ctx, { id: 'cara', ...CARA, yb: 3.3, y0: CY, lv: [3.5, 3.4], t, par: 1.1, tp: .36, tone, holes, r: .6 });
    for (const sd of ['n', 's', 'e', 'w']) merlons(ctx, sh, sd, { kind: sd === 'e' ? 'step' : 'tri', tone, pitch: 1.15 });
    facade(ctx, sh, { vents: true, ventY: RF - .6, skip: (x, z) => nearParty(x, z) }); SH.cara = sh;
    /* joints mitoyens : lame dans le fruit des deux murs, et bourrage en retrait dans la gorge des coins arrondis (rendu et collision) */
    { const mb = new MB(); mb.tint(...tone.map(v => v * .97));
      for (const q of PARTY) { const A = SH[q.A], B = SH[q.B]; if (!A || !B) continue;
        const yb = Math.max(A.b.yb, B.b.yb), top = Math.min(A.top, B.top) + .02, yR = Math.min(A.b.y0, B.b.y0), X = q.p, K = 2.6;
        const P = (w, u, y) => (q.ax === 'z' ? [X + w, y, u] : [u, y, X + w]), N = (w, u) => (q.ax === 'z' ? [w, 0, u] : [u, 0, w]);
        const bx = (w0, w1, ua, ub, fr) => {   /* fr : bout qui suit le fruit (-1 : côté ua, 1 : côté ub, 0 : droit) */
          const uA = y => ua + (fr < 0 ? .008 * (y - yR) : 0), uB = y => ub - (fr > 0 ? .008 * (y - yR) : 0), c = (w, u, y) => P(w, u, y);
          const a0 = c(w0, uA(yb), yb), a1 = c(w1, uA(yb), yb), a2 = c(w1, uA(top), top), a3 = c(w0, uA(top), top), b0 = c(w0, uB(yb), yb), b1 = c(w1, uB(yb), yb), b2 = c(w1, uB(top), top), b3 = c(w0, uB(top), top);
          mb.face(a0, a1, a2, a3, K, N(0, -1)); mb.face(b1, b0, b3, b2, K, N(0, 1)); mb.face(a3, a2, b2, b3, K, [0, 1, 0]); mb.face(a0, b0, b3, a3, K, N(-1, 0)); mb.face(a1, a2, b2, b1, K, N(1, 0));
          const u0c = Math.min(uA(yb), uA(top)), u1c = Math.max(uB(yb), uB(top)), [x0, , z0] = P(w0, u0c, 0), [x1, , z1] = P(w1, u1c, 0); COL(k, Math.min(x0, x1), Math.max(x0, x1), yb, top, Math.min(z0, z1), Math.max(z0, z1), 'concrete', 1); };
        bx(-.1, .1, q.u0 + .45, q.u1 - .45, 0);
        const cA = u => Math.abs((q.ax === 'z' ? A.b.z0 : A.b.x0) - u) < .02 || Math.abs((q.ax === 'z' ? A.b.z1 : A.b.x1) - u) < .02, cB = u => Math.abs((q.ax === 'z' ? B.b.z0 : B.b.x0) - u) < .02 || Math.abs((q.ax === 'z' ? B.b.z1 : B.b.x1) - u) < .02;
        for (const [u, s] of [[q.u0, 1], [q.u1, -1]]) { if (!cA(u) && !cB(u)) continue; const wa = cA(u) ? -.38 : -.1, wb = cB(u) ? .38 : .1;
          if (s > 0) bx(wa, wb, u + .07, u + .47, -1); else bx(wa, wb, u - .47, u - .07, 1); } }
      mb.flush(k, 'ar_amplaster', bake); }
    for (const ho of sh.holes) { if (ho.kind === 'door') doorLeaves(ctx, { ...ho, leaf: 'open', col: [.42, .3, .22] }); else if (ho.kind === 'win') windowFill(ctx, ho); }
    innerWalls(ctx, sh, CY, L1); innerWalls(ctx, sh, L1, RF); yield;
    const xi0 = CARA.x0 + t, xi1 = CARA.x1 - t, zi0 = CARA.z0 + t, zi1 = CARA.z1 - t;
    /* galeries nord et sud sur deux niveaux (arcades ; en haut, allège à 95 cm), écuries à l'ouest, hall d'entrée à l'est */
    const arc = (y0, y1, a, b, n, w, sill = 0) => { const out = [], L = b - a; for (let q = 0; q < n; q++) out.push({ u: a + L * (q + .5) / n, w, y0: y0 + sill, y1, arch: 'round', kind: sill ? 'win' : 'pass' }); return out; };
    const gal = () => [...arc(CY, CY + 2.9, C.x0, C.x1, 3, 2.3), ...arc(L1, L1 + 2.75, C.x0, C.x1, 3, 2.3, .95), { u: -37.4, w: 1.1, y0: CY, y1: CY + 2.3, kind: 'door' }, { u: -23.5, w: 1.1, y0: CY, y1: CY + 2.3, kind: 'door' }, { u: -37.4, w: 1.1, y0: L1, y1: L1 + 2.3, kind: 'door' }, { u: -23.5, w: 1.1, y0: L1, y1: L1 + 2.3, kind: 'door' }];
    const wH = [...arc(CY, CY + 2.7, C.z0, C.z1, 3, 1.9), { u: -14.3, w: .8, y0: L1 + 1, y1: L1 + 2.2, kind: 'win', screen: 'lattice' }];
    const eH = [{ u: -12.2, w: 2.6, y0: CY, y1: CY + 3.3, arch: 'pointed', kind: 'pass' }, { u: -16.4, w: .8, y0: L1 + 1, y1: L1 + 2.2, kind: 'win', screen: 'shutter' }, { u: -12.2, w: .8, y0: L1 + 1, y1: L1 + 2.2, kind: 'win', screen: 'shutter' }];
    const hN = wallStrip(ctx, 'x', xi0, xi1, C.z0 - tI, C.z0, CY - .4, RF, gal(), { tone, ends: [false, false] }), hS = wallStrip(ctx, 'x', xi0, xi1, C.z1, C.z1 + tI, CY - .4, RF, gal().filter(h => !(h.kind === 'pass' && h.y0 < CY + .05 && Math.abs(h.u + 30.75) < 1.2)), { tone, ends: [false, false] });
    const hW = wallStrip(ctx, 'z', C.z0, C.z1, C.x0 - tI, C.x0, CY - .4, RF, wH, { tone, ends: [false, false] }), hE = wallStrip(ctx, 'z', C.z0, C.z1, C.x1, C.x1 + tI, CY - .4, RF, eH, { tone, ends: [false, false] });
    for (const ho of [...hN, ...hS, ...hW, ...hE]) if (ho.kind === 'win' && ho.w < 1) windowFill(ctx, ho);
    yield; const rN = [xi0, xi1, zi0, C.z0 - tI], rS = [xi0, xi1, C.z1 + tI, zi1], rW = [xi0, C.x0 - tI, C.z0, C.z1], rE = [C.x1 + tI, xi1, C.z0, C.z1];
    for (const r of [rN, rS, rW, rE]) slab(ctx, r[0], r[1], r[2], r[3], CY, { floor: r === rW ? 'sand' : 'pave', under: false, th: .7 });
    /* escaliers : rez -> étage dans la galerie nord (ouest), étage -> toit dans la galerie sud (est) */
    const f1 = flight('n', rN[0], rN[1], rN[2], rN[3], CY, L1, 1.05, false), f2 = flight('s', rS[0], rS[1], rS[2], rS[3], L1, RF, 1.05, true);
    for (const r of [rN, rS, rW, rE]) slab(ctx, r[0], r[1], r[2], r[3], L1, { hole: r === rN ? f1.hole : null, floor: r === rW || r === rE ? 'mat' : 'plaster' });
    holeRails(f1, L1);
    const rin = roofIn(.36, .008, 6.9); slab(ctx, CARA.x0 + rin, CARA.x1 - rin, CARA.z0 + rin, C.z0, RF, { ur: rN, roof: 1 }); slab(ctx, CARA.x0 + rin, CARA.x1 - rin, C.z1, CARA.z1 - rin, RF, { ur: rS, roof: 1, hole: f2.hole }); slab(ctx, CARA.x0 + rin, C.x0, C.z0, C.z1, RF, { ur: rW, roof: 1 }); slab(ctx, C.x1, CARA.x1 - rin, C.z0, C.z1, RF, { ur: rE, roof: 1 });
    holeRails(f2, RF);
    for (const r of [rN, rS, rW, rE]) { addInt(r[0], r[1], CY, L1, r[2], r[3], r === rW ? .36 : .48); addInt(r[0], r[1], L1, RF, r[2], r[3], .52); }
    for (const [a, b, c, d] of [[C.x0 - .3, C.x1 + .3, C.z0 - .3, C.z0], [C.x0 - .3, C.x1 + .3, C.z1, C.z1 + .3], [C.x0 - .3, C.x0, C.z0, C.z1], [C.x1, C.x1 + .3, C.z0, C.z1]]) lowWall(ctx, a, b, c, d, RF, RF + .95, { tone });
    yield; /* écuries : mangeoires, foin ; galeries : jarres, coffres ; étage : tapis, coussins */
    for (let q = 0; q < 3; q++) { const z = C.z0 + .9 + q * 2.3; trough(ctx, xi0 + .1, xi0 + .75, z, z + 1.6, CY, false); }
    for (const [x, z] of [[-37.2, -15.2], [-37.6, -12.6]]) { const mb = new MB(); mb.tint(1.1, .95, .6); mb.box(x - .5, x + .5, CY, CY + .5, z - .45, z + .45, 1); mb.flush(k, 'ar_ammat', bake); COL(k, x - .5, x + .5, CY, CY + .5, z - .45, z + .45, 'wood', 0); }
    for (const x of [-33, -31.2, -25, -24]) jar(ctx, x, zi0 + .5, CY, 1.15);
    for (let q = 0; q < 3; q++) jar(ctx, -36 + q * 3.2, zi1 - .5, CY, 1.05);
    crate(ctx, -24, -7.4, CY, .9, .6, .7); crate(ctx, -23.9, -7.4, CY + .6, .6, .45, .5); chest(ctx, -24.3, -21, CY, 1.2, .6, .55);
    for (const [x, z] of [[-30.5, -20.4], [-30.5, -7.9], [-37.6, -14.3], [-23.6, -15.6]]) lantern(x, CY + 2.6, z, .7, false, { ceil: L1 - .2 });
    for (const [x, z] of [[-31, -20.4], [-31, -7.9]]) lantern(x, L1 + 2.5, z, .6, false, { ceil: RF - .2 });
    rug(ctx, -24.9, -22.3, -21, -19.2, L1 + .012, 1); rug(ctx, -38.8, -36.2, -20.6, -19.1, L1 + .012, 2); cushion(ctx, -24.2, -20.1, L1, 1, .5, .18, 0, [.7, .22, .18]); cushion(ctx, -37.6, -19.8, L1, 1, .5, .18, 0, [.24, .3, .55]);
    /* cour : puits à poulie (corde jusqu'au seau dans la citerne), trémie de l'escalier */
    { const [wx, wz, wr] = WELL, mb = new MB(); mb.tint(1, .96, .88); for (let q = 0; q < 16; q++) { const a0 = q / 16 * TAU, a1 = (q + 1) / 16 * TAU, ri = wr, ro = wr + .32; mb.prism([[wx + Math.cos(a0) * ri, wz + Math.sin(a0) * ri], [wx + Math.cos(a0) * ro, wz + Math.sin(a0) * ro], [wx + Math.cos(a1) * ro, wz + Math.sin(a1) * ro], [wx + Math.cos(a1) * ri, wz + Math.sin(a1) * ri]], CY - .3, CY + .8, 2.6, 'top'); } mb.flush(k, 'ar_amplaster', bake);
      k.disc(wx, wz, wr + .32, CY - .3, CY + .8, 'concrete');
      mb.tint(.95, .92, .86); for (let q = 0; q < 16; q++) { const a0 = q / 16 * TAU, a1 = (q + 1) / 16 * TAU; mb.face([wx + Math.cos(a0) * wr, CISC, wz + Math.sin(a0) * wr], [wx + Math.cos(a1) * wr, CISC, wz + Math.sin(a1) * wr], [wx + Math.cos(a1) * wr, CY - .3, wz + Math.sin(a1) * wr], [wx + Math.cos(a0) * wr, CY - .3, wz + Math.sin(a0) * wr], 2.6, [-Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)]); }
      /* sous la citerne : la couronne entre le carré du plafond et le fût rond (vue d'en bas, pas de jour) */
      for (let q = 0; q < 16; q++) { const a0 = q / 16 * TAU, a1 = (q + 1) / 16 * TAU, sq = a => wr / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); mb.face([wx + Math.cos(a0) * wr, CISC, wz + Math.sin(a0) * wr], [wx + Math.cos(a0) * sq(a0), CISC, wz + Math.sin(a0) * sq(a0)], [wx + Math.cos(a1) * sq(a1), CISC, wz + Math.sin(a1) * sq(a1)], [wx + Math.cos(a1) * wr, CISC, wz + Math.sin(a1) * wr], 2.6, [0, -1, 0]); }
      mb.flush(k, 'ar_ambrick', bake);
      mb.tint(.5, .4, .3); for (const s of [-1, 1]) { mb.tube([wx + s * (wr + .16), CY + .8, wz], [wx + s * .25, CY + 2.5, wz], .07, .06, 6, 1, true); COL(k, wx + s * .45 - .1, wx + s * .45 + .1, CY + .8, CY + 2.5, wz - .1, wz + .1, 'wood', 0); } mb.tube([wx - .4, CY + 2.4, wz], [wx + .4, CY + 2.4, wz], .05, .05, 6, 1, true); mb.flush(k, 'ar_amwood', bake);
      /* [ambre r2] poulie de bois : jante à gorge, quatre rayons, moyeu et axe de fer (plus le gros disque noir) */
      { const yP = CY + 2.4, R0 = .15; mb.tint(.55, .43, .31); for (let q = 0; q < 14; q++) { const a0 = q / 14 * TAU, a1 = (q + 1) / 14 * TAU; for (const dx of [-.045, .045]) mb.tube([wx + dx, yP + Math.sin(a0) * R0, wz + Math.cos(a0) * R0], [wx + dx, yP + Math.sin(a1) * R0, wz + Math.cos(a1) * R0], .022, .022, 5, .3, false); }
        for (let q = 0; q < 4; q++) { const a = q / 4 * TAU + .4; mb.tube([wx, yP, wz], [wx, yP + Math.sin(a) * R0, wz + Math.cos(a) * R0], .016, .016, 4, .3, false); } mb.tube([wx - .05, yP, wz], [wx + .05, yP, wz], .045, .045, 8, .3, true); mb.flush(k, 'ar_amwood', bake, { fine: true });
        mb.tint(.3, .29, .27); for (const s of [-1, 1]) mb.box(wx + s * .07 - .012, wx + s * .07 + .012, yP - .03, yP + .1, wz - .03, wz + .03, .3); mb.flush(k, 'ar_iron', bake); }
      mb.tint(.75, .66, .5); mb.tube([wx, CY + 2.4, wz + .155], [wx, .8, wz + .155], .012, .012, 4, .3, false); mb.tube([wx, CY + 2.4, wz - .16], [wx - .3, CY + .85, wz - .3], .012, .012, 4, .3, false); mb.flush(k, 'ar_amcloth', bake);
      mb.tint(.45, .36, .26); mb.tube([wx, .62, wz + .15], [wx, .8, wz + .15], .13, .15, 10, .5, true); mb.flush(k, 'ar_amwood', bake);
      mb.tint(.3, .29, .27); for (let q = -2; q <= 2; q++) mb.tube([wx + q * .2, CY + .78, wz - wr - .05], [wx + q * .2, CY + .78, wz + wr + .05], .018, .018, 4, .3, true); mb.flush(k, 'ar_iron', bake); }
    { const p = UGR.find(r => r.id === 'pitc'); for (const [a, b, c, d] of [[p.x0 - .3, p.x0, p.z0, CCOURT.z1 + .05], [p.x1, p.x1 + .3, p.z0, CCOURT.z1 + .05], [p.x0, p.x1, p.z1, CCOURT.z1 + .05]]) lowWall(ctx, a, b, c, d, CY - .3, CY + .9, { tone }); }
    for (const [x, z] of [[-34.4, -17.3], [-34.4, -11.3]]) jar(ctx, x, z, CY - .02, 1.1);
  }

  /* ====================================================== 10. souk : boutiques, auvents, étals, pergola, porte voûtée ====================================================== */
  yield;
  { const R = RS('souk'), LN = [-14, -10], yL = 4.2, KINDS = ['spice', 'brass', 'pots', 'cloth'];
    for (const h of HS.filter(q => q.shop)) { const sd = h.shop, wz = sd === 's' ? h.z1 : h.z0, s = sd === 's' ? 1 : -1, u = (h.x0 + h.x1) / 2, col = [[1, 1, 1], [.95, .9, 1.05], [1.05, .98, .9]][Math.floor(R() * 3)];
      /* volet de bois relevé au-dessus de la boutique, tenu par deux bâtons */
      { const mb = new MB(), y = h.y0 + 2.62, a = u - 1.5, b = u + 1.5, d = .95; mb.tint(.5, .38, .27); mb.face([a, y, wz + s * .04], [b, y, wz + s * .04], [b, y - .35, wz + s * d], [a, y - .35, wz + s * d], 1.3, [0, 1, 0]); mb.face([a, y - .04, wz + s * .04], [b, y - .04, wz + s * .04], [b, y - .39, wz + s * d], [a, y - .39, wz + s * d], 1.3, [0, -1, 0]); mb.face([a, y - .04, wz + s * d], [b, y - .04, wz + s * d], [b, y - .39, wz + s * d], [a, y - .39, wz + s * d], 1.3, [0, 0, s]);
        /* [ambre r2] bâtons calés dans le mur, hors de la baie (2,4 m), chacun sur un taquet ; deux barres sous le volet */
        for (const x of [u - 1.38, u + 1.38]) { mb.tube([x, h.y0 + 1.55, wz + s * .02], [x, y - .38, wz + s * (d - .08)], .025, .022, 5, .5, true); mb.box(x - .06, x + .06, h.y0 + 1.48, h.y0 + 1.58, Math.min(wz, wz + s * .06), Math.max(wz, wz + s * .06), .5); }
        for (const f of [.35, .8]) mb.box(a + .05, b - .05, y - .35 * f - .07, y - .35 * f - .04, Math.min(wz + s * (d * f - .04), wz + s * (d * f + .04)), Math.max(wz + s * (d * f - .04), wz + s * (d * f + .04)), .6); mb.flush(k, 'ar_amwood', bake); }
      awning(ctx, 'x', wz, s, h.x0 + .5, h.x1 - .5, h.y0 + 2.95, 1.55, .5, { col });
      /* étal contre le mur, à côté de la baie (la ruelle garde 2,7 m) */
      const segL = (u - 1.2) - (h.x0 + .7), segR = (h.x1 - .7) - (u + 1.2), seg = Math.max(segL, segR);
      if (seg >= 1.2) { const L = Math.min(1.8, seg - .15), uc = segL >= segR ? h.x0 + .7 + segL / 2 : u + 1.2 + segR / 2; stall(ctx, 'x', uc, wz + s * .42, gy(uc, wz + s * .42, .8), { kind: KINDS[Math.floor(R() * 4)], L, D: .66, sacks: false }); } }
    /* pergola de palmes en travers de la ruelle : poutres scellées dans les deux façades */
    pergola(ctx, -12.4, -7.6, LN[0] - .1, LN[1] + .1, yL + 3.45, 'z');
    /* porte voûtée au bout est de la ruelle, adossée aux façades de n3 et s4 */
    wallStrip(ctx, 'z', -15.2, -8.8, 3, 3.9, yL - .5, yL + 5.1, [{ u: -12, w: 3.3, y0: yL, y1: yL + 3.7, arch: 'pointed', kind: 'pass' }], { top: 'round', tone: [1.04, .99, .92] });
    for (const [x, z] of [[-13.6, -10.45], [-7.5, -13.55]]) jar(ctx, x, z, gy(x, z), 1);
  }

  /* ====================================================== 11. place, grand-rue, place d'armes ====================================================== */
  yield;
  { /* trémie de la place (escalier de la qanat) : murets sur trois côtés, ombrière ; l'arrivée est à l'est */
    const p = UGR.find(r => r.id === 'pits'); lowWall(ctx, p.x0 - .3, p.x1, p.z0 - .3, p.z0, 4.1 - .3, 4.1 + .9); lowWall(ctx, p.x0 - .3, p.x1, p.z1, p.z1 + .3, 4.1 - .3, 4.1 + .9); lowWall(ctx, p.x0 - .3, p.x0, p.z0, p.z1, 4.1 - .3, 4.1 + .9);
    canopy(ctx, p.x0 + .6, p.x1 - .2, p.z0 - .75, p.z1 + .75, 4.1, 2.4);
    acacia(ctx, 1.5, 9.8, gy(1.5, 9.8), 1.1); trough(ctx, 9.2, 11.2, 2.2, 2.9, gy(10.2, 2.55, .9) - .03, true);
    stall(ctx, 'x', -3.2, 1.4, gy(-3.2, 1.4, .9), { kind: 'pots', sacks: false }); stall(ctx, 'z', 6.5, 10.8, gy(10.8, 6.5, .9), { kind: 'cloth', sacks: false });
    /* poste de contrôle entre la grand-rue et le quartier est */
    sandbags(ctx, [[8.6, -4.8], [10.6, -6.2], [12.4, -6]], gy(10.5, -5.6, 1), 1.05, { yAt: gh }); drum(ctx, 9.2, -2.8, gy(9.2, -2.8), [.32, .4, .28]); drum(ctx, 9.9, -2.4, gy(9.9, -2.4), [.5, .32, .2]);
    /* place d'armes : caisses, fûts, sacs */
    { const y = gy(13, -12.6, .6); crate(ctx, 13, -12.6, y, 1.1, .8, .9, { ammo: true }); crate(ctx, 13.1, -12.6, y + .8, .8, .55, .7, { ammo: true }); } crate(ctx, 30, -15.4, gy(30, -15.4, .5), 1, .7, .8);
    for (const [x, z] of [[24.6, -10.4], [25.3, -10.2]]) drum(ctx, x, z, gy(x, z), [.34, .4, .28]);
    sandbags(ctx, [[31, -11.5], [31.6, -13.6], [31, -15.6]], gy(31.3, -13.5, 1), 1.1, { yAt: gh });
  }

  /* ====================================================== 12. souterrain : citerne, galeries, escaliers, portail ====================================================== */
  yield;
  { const mbW = new MB(), mbF = new MB(), mbC = new MB(), UK = 2.4;
    const inside = (o, r) => o.x0 >= r.x0 - .01 && o.x1 <= r.x1 + .01 && o.z0 >= r.z0 - .01 && o.z1 <= r.z1 + .01;
    const touch = (r, sd) => { const out = []; for (const o of UGR) { if (o === r || inside(o, r) || inside(r, o)) continue;
        if ((sd === 'n' && Math.abs(o.z1 - r.z0) < .01) || (sd === 's' && Math.abs(o.z0 - r.z1) < .01)) { const a = Math.max(r.x0, o.x0), b = Math.min(r.x1, o.x1); if (b > a) out.push([a, b, o]); }
        if ((sd === 'w' && Math.abs(o.x1 - r.x0) < .01) || (sd === 'e' && Math.abs(o.x0 - r.x1) < .01)) { const a = Math.max(r.z0, o.z0), b = Math.min(r.z1, o.z1); if (b > a) out.push([a, b, o]); } } return out; };
    /* [ambre r2] parois de la galerie : enduit de terre irrégulier (bosses vers l'intérieur jusqu'à 7 cm, bords nets aux angles, au sol et au plafond), pied plus sombre et taché d'humidité */
    const wallQ = (sd, r, a, b, y0, y1) => { if (y1 - y0 < .01 || b - a < .01) return; const S2 = SIDES[sd], n = [-S2.o[0], 0, -S2.o[1]], w = sd === 'n' ? r.z0 : sd === 's' ? (r.rz1 ?? r.z1) : sd === 'w' ? r.x0 : r.x1, P = (u, y, d) => (S2.ax === 'x' ? [u, y, w + n[2] * d] : [w + n[0] * d, y, u]);
      const nu = Math.max(1, Math.round((b - a) / .4)), ny = Math.max(1, Math.round((y1 - y0) / .4)), D = (u, y) => { const eg = Math.min(u - a, b - u, y - y0, y1 - y) / .35; return eg <= 0 ? 0 : Math.min(1, eg) * (.035 + .035 * (fbm(u * .8 + w * 1.7, y * .9 + w) - .5) * 2.2 + .012 * Math.sin(u * 5.3 + y * 3.1)); };
      const G2 = []; for (let i = 0; i <= nu; i++) { const u = a + (b - a) * i / nu, row = []; for (let j = 0; j <= ny; j++) { const y = y0 + (y1 - y0) * j / ny, d = D(u, y), du = (D(u + .05, y) - D(u - .05, y)) / .1, dy = (D(u, y + .05) - D(u, y - .05)) / .1, damp = Math.max(0, 1 - (y - y0) / .9), t = (.9 + .14 * (vn(u * 1.3 + w, y * 1.1) - .5)) * (1 - .16 * damp);
          mbW.tint(.93 * t, .86 * t, .77 * t * (1 - .04 * damp)); const nn = S2.ax === 'x' ? [-du, -dy, n[2]] : [n[0], -dy, -du], p3 = P(u, y, d); row.push(mbW.v(p3[0], p3[1], p3[2], nn[0], nn[1], nn[2], u / UK, y / UK)); } G2.push(row); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < ny; j++) mbW.quad(G2[i][j], G2[i + 1][j], G2[i + 1][j + 1], G2[i][j + 1], n[0], 0, n[2]); };
    for (const r of UGR) { if (r.id === 'pitc') continue; const top = r.pit ? r.top - .3 : r.y1;
      for (const sd of ['n', 's', 'e', 'w']) { if (r.open && r.open.includes(sd)) continue; const ax = SIDES[sd].ax, a0 = ax === 'x' ? r.x0 : r.z0, a1 = ax === 'x' ? r.x1 : (r.rz1 ?? r.z1), T = touch(r, sd); mbW.tint(.9, .84, .76);
        for (const [u0, u1] of minus(a0, a1, T.map(q => [q[0], q[1]]))) wallQ(sd, r, u0, u1, r.y0, top);
        for (const [u0, u1, o] of T) { if (o.pit) continue; if (top > o.y1 + .01) wallQ(sd, r, u0, u1, o.y1, top); } } }
    /* puits de la trémie de la cour à travers la voûte de la citerne (côtés et bout bas) */
    { const p = UGR.find(q => q.id === 'pitc'); mbW.tint(.92, .86, .78); wallQ('w', p, p.z0, p.z1, CISC, CY - .3); wallQ('e', p, p.z0, p.z1, CISC, CY - .3); wallQ('s', p, p.x0, p.x1, CISC, CY - .3); }
    mbW.flush(k, 'ar_amplaster', bake);   /* [ambre r2] enduit, plus de briques régulières */
    /* sols et plafonds : rectangles privés des trémies, du puits et du soupirail */
    const rectMinus = (R0, hs) => { let out = [R0]; for (const h of hs) { const nx = []; for (const q of out) { if (h[1] <= q[0] || h[0] >= q[1] || h[3] <= q[2] || h[2] >= q[3]) { nx.push(q); continue; } if (h[0] > q[0]) nx.push([q[0], h[0], q[2], q[3]]); if (h[1] < q[1]) nx.push([h[1], q[1], q[2], q[3]]); const a = Math.max(q[0], h[0]), b = Math.min(q[1], h[1]); if (h[2] > q[2]) nx.push([a, b, q[2], h[2]]); if (h[3] < q[3]) nx.push([a, b, h[3], q[3]]); } out = nx; } return out.filter(q => q[1] - q[0] > .01 && q[3] - q[2] > .01); };
    const tiles = (mb, rects, y, nY) => { for (const [a, b, c, d] of rects) { const nx = Math.max(1, Math.ceil((b - a) / 1.2)), nz = Math.max(1, Math.ceil((d - c) / 1.2)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const xa = a + (b - a) * i / nx, xb = a + (b - a) * (i + 1) / nx, za = c + (d - c) * j / nz, zb = c + (d - c) * (j + 1) / nz; mb.face([xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb], 2.6, [0, nY, 0]); } } };
    for (const r of UGR) { if (r.pit) continue; const z1 = r.rz1 ?? r.z1; mbF.tint(.92, .88, .8); tiles(mbF, [[r.x0, r.x1, r.z0, z1]], r.y0, 1);
      const hs = UGR.filter(o => o !== r && o.pit && inside(o, r)).map(o => [o.x0, o.x1, o.z0, o.z1]); for (const [sx, sz, sr] of [WELL, SHAFT]) if (inR(r, sx, sz)) hs.push([sx - sr, sx + sr, sz - sr, sz + sr]);
      mbC.tint(.78, .72, .64); tiles(mbC, rectMinus([r.x0, r.x1, r.z0, z1], hs), r.y1, -1); }
    mbF.flush(k, 'ar_amsoil', bake); mbC.flush(k, 'ar_amrock', bake);
    /* poutres de palmier sous le plafond de la citerne, piliers */
    { const mb = new MB(), c = UGR[0], pt = UGR.find(q => q.id === 'pitc'); mb.tint(.55, .45, .34);
      for (let z = c.z0 + .6; z < c.z1; z += 1.4) { if (z > WELL[1] - .7 && z < WELL[1] + .7) continue; const y = CISC - .12;
        if (z > pt.z0 - .15 && z < pt.z1 + .15) { mb.tube([c.x0 + .02, y, z], [pt.x0 - .02, y, z], .11, .1, 7, 1.2, true); mb.tube([pt.x1 + .02, y, z], [c.x1 - .02, y, z], .11, .1, 7, 1.2, true); }   /* coupée au droit de la trémie de l'escalier */
        else mb.tube([c.x0 + .02, y, z], [c.x1 - .02, y, z], .11, .1, 7, 1.2, true); }
      for (const x of [pt.x0 - .13, pt.x1 + .13]) mb.tube([x, CISC - .13, pt.z0 - .25], [x, CISC - .13, pt.z1 + .25], .1, .1, 7, 1.2, true);   /* chevêtres le long de la trémie */
      mb.flush(k, 'ar_ampalm', bake);
      for (const [px, pz] of [[-28.6, -15.6], [-33.4, -11.4]]) { mb.tint(.92, .86, .78); mb.box(px - .32, px + .32, UG, CISC - .2, pz - .32, pz + .32, 2.4, 'yY'); mb.flush(k, 'ar_ambrick', bake); COL(k, px - .32, px + .32, UG, CISC, pz - .32, pz + .32, 'concrete', 0); } }
    /* bassin de la citerne : margelle basse, eau sombre (ne reflète pas le ciel) */
    { const [a, b, c, d] = [-34.7, -32.1, -16.7, -12.3], mb = new MB(), rim = [[a, b, c, c + .2], [a, b, d - .2, d], [a, a + .2, c + .2, d - .2], [b - .2, b, c + .2, d - .2]]; mb.tint(.95, .9, .8); for (const [x0, x1, z0, z1] of rim) { mb.box(x0, x1, UG, UG + .16, z0, z1, 2.4, 'y'); COL(k, x0, x1, UG, UG + .16, z0, z1, 'concrete', 0); } mb.flush(k, 'ar_amplaster', bake);
      mb.tint(1, 1, 1); mb.face([a + .2, UG + .1, c + .2], [b - .2, UG + .1, c + .2], [b - .2, UG + .1, d - .2], [a + .2, UG + .1, d - .2], 2, [0, 1, 0]); mb.flush(k, 'ar_water_cave', bake); COL(k, a + .2, b - .2, UG, UG + .1, c + .2, d - .2, 'concrete', 0); }
    /* escaliers pleins : citerne -> cour (arrivée au nord de la trémie), galerie -> place (arrivée à l'est) */
    { const p = UGR.find(q => q.id === 'pitc'), n = Math.ceil((CY - UG) / .21 - 1e-6); mudStair(ctx, (p.x0 + p.x1) / 2, p.z1, p.x1 - p.x0, 'z-', UG, CY, { base: UG, tread: (p.z1 - p.z0) / n }); STR.push([p.x0, p.x1, p.z0 - .6, p.z1]);
      /* seuil de pierre en haut de la volée : ferme la bande entre la dernière marche et le sol de la cour */
      { const mb = new MB(); mb.tint(.96, .9, .8); mb.box(p.x0 - .3, p.x1 + .3, CY - .55, CY - .006, p.z0 - .14, p.z0 + .02, 2, 'y'); mb.flush(k, 'ar_ashlar', null); COL(k, p.x0 - .3, p.x1 + .3, CY - .55, CY - .006, p.z0 - .14, p.z0 + .02, 'concrete', 0); } }
    { const p = UGR.find(q => q.id === 'pits'), n = Math.ceil((p.top - UG) / .21 - 1e-6); mudStair(ctx, p.x0, (p.z0 + p.z1) / 2, p.z1 - p.z0, 'x+', UG, p.top, { base: UG, tread: (p.x1 - p.x0) / n }); STR.push([p.x0, p.x1 + .6, p.z0, p.z1]); }
    /* soupirail à grille dans la ruelle du souk : puits de lumière dans la galerie */
    { const [sx, sz, sr] = SHAFT, mb = new MB(), yS = gh(sx, sz); mb.tint(.9, .84, .76); for (const [a, b, c, d, n] of [[sx - sr, sx + sr, sz - sr, sz - sr, [0, 0, 1]], [sx - sr, sx + sr, sz + sr, sz + sr, [0, 0, -1]], [sx - sr, sx - sr, sz - sr, sz + sr, [1, 0, 0]], [sx + sr, sx + sr, sz - sr, sz + sr, [-1, 0, 0]]]) mb.face([a, UGC, c], [b, UGC, d], [b, yS - .02, d], [a, yS - .02, c], 2.4, n); mb.flush(k, 'ar_ambrick', bake);
      mb.tint(.42, .38, .32); for (const [x0, x1, z0, z1] of [[sx - sr - .12, sx + sr + .12, sz - sr - .12, sz - sr], [sx - sr - .12, sx + sr + .12, sz + sr, sz + sr + .12], [sx - sr - .12, sx - sr, sz - sr, sz + sr], [sx + sr, sx + sr + .12, sz - sr, sz + sr]]) mb.box(x0, x1, yS - .25, yS + .03, z0, z1, 1.3, 'y'); mb.flush(k, 'ar_ashlar', bake);
      mb.tint(.3, .29, .27); for (let q = -2; q <= 2; q++) { mb.tube([sx + q * .2, yS - .02, sz - sr - .05], [sx + q * .2, yS - .02, sz + sr + .05], .02, .02, 4, .3, true); mb.tube([sx - sr - .05, yS - .05, sz + q * .2], [sx + sr + .05, yS - .05, sz + q * .2], .02, .02, 4, .3, true); } mb.flush(k, 'ar_iron', bake); COL(k, sx - sr - .12, sx + sr + .12, yS - .25, yS + .03, sz - sr - .12, sz + sr + .12, 'metal', 0); }
    /* [ambre r2] portail de la qanat : mur de tête enduit dans la berge, arc surbaissé à claveaux de pierre alternés, seuil de pierre ;
       ailes en gradins qui suivent le remblai ; le sable couvre la galerie derrière (plus de coffre de briques posé sur la pente) */
    { const zA = QB.zW, zB = QB.zW + .5, tone = [1.03, .96, .87], OP = { u: -2.5, w: 2, y0: UG, y1: 2.86, arch: 'round', rise: .58, kind: 'pass' };
      const gMin = (a, b) => { let m = 1e9; for (let x = a; x <= b + 1e-6; x += .25) m = Math.min(m, gh(x, zB + .02), gh(x, zB + .4)); return m; };
      const gMax = (a, b) => { let m = -1e9; for (let x = a; x <= b + 1e-6; x += .25) m = Math.max(m, gh(x, zA - .02), gh(x, zA - .4)); return m; };
      const segs = [[-4.9, -.1, QB.top + .32, [OP]]]; for (const [a, b] of [[QB.wx0, -4.9], [-.1, QB.wx1]]) for (let q = 0; q < 4; q++) { const u0 = a + (b - a) * q / 4, u1 = a + (b - a) * (q + 1) / 4; segs.push([u0, u1, gMax(u0, u1) + .22, []]); }
      for (const [u0, u1, top, holes] of segs) { const bot = Math.min(gMin(u0, u1), UG) - .35; wallStrip(ctx, 'x', u0, u1, zA, zB, bot, Math.max(top, bot + .75), holes, { top: 'round', tone, step: .6 }); }
      /* claveaux et piédroits de pierre, un peu en saillie ; clé plus haute */
      const mb = new MB(), hw = OP.w / 2, sp = OP.y1 - OP.rise, zf = zB + .03, NV = 11, ring = .24;
      const E = (t, d) => [OP.u + (hw + d) * Math.cos(t), sp + (OP.rise + d) * Math.sin(t)];
      for (let q = 0; q < NV; q++) { const t0 = Math.PI * q / NV, t1 = Math.PI * (q + 1) / NV, key = q === (NV - 1) / 2, d = ring + (key ? .07 : 0), a0 = E(t0, 0), a1 = E(t1, 0), b0 = E(t0, d), b1 = E(t1, d), lt = q % 2 ? [1.04, .97, .86] : [.86, .7, .52];
        mb.tint(...lt); mb.face([b0[0], b0[1], zf], [b1[0], b1[1], zf], [a1[0], a1[1], zf], [a0[0], a0[1], zf], 1.2, [0, 0, 1]);
        mb.tint(...lt.map(v => v * .86)); mb.face([b1[0], b1[1], zB - .01], [b0[0], b0[1], zB - .01], [b0[0], b0[1], zf], [b1[0], b1[1], zf], 1.2, [Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2), 0]); }
      for (const s of [-1, 1]) { const xi = OP.u + s * hw, xo = xi + s * ring; let y = OP.y0 + .02; for (let q = 0; q < 4; q++) { const y2 = q === 3 ? sp : y + (sp - OP.y0) / 4, wo = q % 2 ? .06 : 0, lt = q % 2 ? [.86, .7, .52] : [1.04, .97, .86];
        mb.tint(...lt); const a = Math.min(xi, xo + s * wo), b = Math.max(xi, xo + s * wo); mb.face([a, y, zf], [b, y, zf], [b, y2, zf], [a, y2, zf], 1.2, [0, 0, 1]); mb.tint(...lt.map(v => v * .86)); const xe = s < 0 ? a : b; mb.face([xe, y, zB - .01], [xe, y, zf], [xe, y2, zf], [xe, y2, zB - .01], 1.2, [s, 0, 0]); y = y2; } }
      /* seuil de pierre en saillie et dalle d'écoulement */
      mb.tint(.9, .84, .74); mb.box(OP.u - hw - .12, OP.u + hw + .12, UG - .25, UG + .03, zA - .02, zB + .38, 1.2, 'y'); mb.flush(k, 'ar_ashlar', bake);
      COL(k, OP.u - hw - .12, OP.u + hw + .12, UG - .25, UG + .03, zB, zB + .38, 'concrete', 0);
      /* petites niches de boulin sombres et deux gargouilles de bois en haut du mur */
      mb.tint(.36, .3, .24); for (const x of [-4.4, -3.7, -1.3, -.6]) for (const y of [1.2, 2.25]) mb.face([x - .06, y - .06, zB + .004], [x + .06, y - .06, zB + .004], [x + .06, y + .06, zB + .004], [x - .06, y + .06, zB + .004], 1, [0, 0, 1]); mb.flush(k, 'ar_amwood', bake, { fine: true });
      mb.tint(.52, .41, .3); for (const x of [-4.2, -.8]) mb.tube([x, QB.top + .1, zA + .1], [x, QB.top + .02, zB + .45], .06, .055, 6, .6, true); mb.flush(k, 'ar_amwood', bake);
      STR.push([OP.u - hw - .3, OP.u + hw + .3, zA - .5, zB + 1.2]); }
    /* lanternes du souterrain, chacune sur sa potence */
    for (const [x, z, wx, wz] of [[-3.25, -6, -3.5, -6], [-3.25, 8.5, -3.5, 8.5], [-1.75, -12, -1.5, -12], [-1.75, -2.5, -1.5, -2.5], [-1.75, 7, -1.5, 7], [-1.75, 14.5, -1.5, 14.5], [-23.5, -12.75, -23.5, -13], [-16, -11.25, -16, -11], [-8.5, -12.75, -8.5, -13], [-34.75, -13.4, -35, -13.4], [-27.25, -16.6, -27, -16.6]]) lantern(x, x < -27 ? 2.75 : 2.15, z, .9, true, { wall: [wx, wz] });
  }

  /* ====================================================== 13. oued : pont, radier, roches ; palmeraie ; camp ====================================================== */
  yield;
  { /* pont de pierre : rampes, tablier, trois arches (on passe dessous), parapets */
    /* [ambre r2] pont chaud et détaillé : tablier pavé de briques cuites, flancs d'enduit de terre, intrados de briques, claveaux alternés clairs et ocre,
       bandeau de pierre sous les garde-corps, avant-becs de pierre aux piles (côté amont et aval) ; garde-corps enduits à chaperon arrondi */
    const B = BR, mbD = new MB(), mb = new MB(), mbI = new MB(), mbV = new MB(), yN = gh(6, B.zN), yS = gh(6, B.zS); const deckY = z => z < B.zA ? lerp(yN, B.deck, (z - B.zN) / (B.zA - B.zN)) : z > B.zB ? lerp(B.deck, yS, (z - B.zB) / (B.zS - B.zB)) : B.deck;
    const arches = [[19.6, 22.2], [22.9, 25.5], [26.2, 28.6]], springY = 1.5, crown = B.deck - .4, inArch = zm => arches.find(a => zm > a[0] && zm < a[1]), archY = (ar, u) => { const hw = (ar[1] - ar[0]) / 2, c = (ar[0] + ar[1]) / 2; return springY + (crown - springY) * Math.sqrt(Math.max(0, 1 - ((u - c) / hw) ** 2)); };
    const nZ = Math.round((B.zS - B.zN) / .5); for (let q = 0; q < nZ; q++) { const z0 = B.zN + q * .5, z1 = z0 + .5, y0 = deckY(z0), y1 = deckY(z1), ym = Math.max(y0, y1); mbD.tint(.98 + .08 * vn(q, 1), .9, .8); mbD.face([B.x0, y0, z0], [B.x1, y0, z0], [B.x1, y1, z1], [B.x0, y1, z1], 2, [0, 1, 0]); const c = COL(k, B.x0, B.x1, inArch((z0 + z1) / 2) ? B.deck - .4 : 0, ym, z0, z1, 'concrete', 0); if (c) c.amBridge = 1; }
    STR.push([B.x0, B.x1, B.zN - .5, B.zS + .5]); mbD.flush(k, 'ar_ampave', bake);
    /* flancs : du tablier au sol (ou à l'intrados des arches) */
    for (const x of [B.x0, B.x1]) { const s = x === B.x0 ? -1 : 1; for (let q = 0; q < nZ; q++) { const z0 = B.zN + q * .5, z1 = z0 + .5, zm = (z0 + z1) / 2, yT0 = deckY(z0), yT1 = deckY(z1), ar = inArch(zm), f = .95 + .08 * vn(q * .7, x); mb.tint(1.02 * f, .93 * f, .8 * f);
      if (ar) { const n = 4; for (let i = 0; i < n; i++) { const za = z0 + .5 * i / n, zb = z0 + .5 * (i + 1) / n; mb.face([x, archY(ar, za), za], [x, archY(ar, zb), zb], [x, deckY(zb), zb], [x, deckY(za), za], 2.6, [s, 0, 0]); } continue; }
      const yb0 = Math.min(gh(x, z0), gh(x, z1)) - .4; mb.face([x, yb0, z0], [x, yb0, z1], [x, yT1, z1], [x, yT0, z0], 2.6, [s, 0, 0]); } }
    for (const ar of arches) { const [a, b] = ar; for (let q = 0; q < 12; q++) { const z0 = a + (b - a) * q / 12, z1 = a + (b - a) * (q + 1) / 12; mbI.tint(.86, .74, .62); mbI.face([B.x0, archY(ar, z0), z0], [B.x1, archY(ar, z0), z0], [B.x1, archY(ar, z1), z1], [B.x0, archY(ar, z1), z1], 1.6, [0, -1, 0]); }
      for (const [z, s] of [[a, 1], [b, -1]]) { mb.tint(.92, .84, .72); mb.face([B.x0, 0, z], [B.x1, 0, z], [B.x1, springY, z], [B.x0, springY, z], 2.6, [0, 0, s]); }
      for (let q = 0; q < 8; q++) { const z0 = a + (b - a) * q / 8, z1 = a + (b - a) * (q + 1) / 8, y = Math.min(archY(ar, z0), archY(ar, z1)); COL(k, B.x0, B.x1, y, B.deck - .4, z0, z1, 'concrete', 0); }
      /* claveaux en saillie sur les deux faces, clé plus haute */
      const hw = (b - a) / 2, c = (a + b) / 2, rise = crown - springY, NV = 13, E = (t, d) => [c + (hw + d) * Math.cos(t), springY + (rise + d) * Math.sin(t)];
      for (const x of [B.x0, B.x1]) { const s = x === B.x0 ? -1 : 1, xf = x + s * .03; for (let q = 0; q < NV; q++) { const t0 = Math.PI * q / NV, t1 = Math.PI * (q + 1) / NV, key = q === (NV - 1) / 2, d = .26 + (key ? .08 : 0), a0 = E(t0, 0), a1 = E(t1, 0), b0 = E(t0, d), b1 = E(t1, d), lt = q % 2 ? [1.04, .96, .84] : [.88, .7, .5];
        mbV.tint(...lt); mbV.face([xf, b0[1], b0[0]], [xf, b1[1], b1[0]], [xf, a1[1], a1[0]], [xf, a0[1], a0[0]], 1.2, [s, 0, 0]); mbV.tint(...lt.map(v => v * .85)); mbV.face([x, b1[1], b1[0]], [x, b0[1], b0[0]], [xf, b0[1], b0[0]], [xf, b1[1], b1[0]], 1.2, [0, Math.sin((t0 + t1) / 2), Math.cos((t0 + t1) / 2)]); } } }
    /* bandeau sous les garde-corps (partie droite) et avant-becs aux deux piles */
    for (const x of [B.x0, B.x1]) { const s = x === B.x0 ? -1 : 1; mbV.tint(.95, .86, .72); const xa = x, xb = x + s * .38; mbV.box(Math.min(xa, xb), Math.max(xa, xb), B.deck - .44, B.deck - .3, B.zA, B.zB, 1.2, 'y');
      for (const [p0, p1] of [[22.2, 22.9], [25.5, 26.2]]) { const zm = (p0 + p1) / 2, ap = x + s * .75, yb = Math.min(gh(x, zm), gh(ap, zm)) - .3, yt = springY + .25, cap = springY + .62; mbV.tint(.92, .82, .66);
        for (const zE of [p0 - .06, p1 + .06]) { const sz = zE < zm ? -1 : 1; mbV.face([x, yb, zE], [ap, yb, zm], [ap, yt, zm], [x, yt, zE], 1.2, [s, 0, sz]); mbV.tint(.98, .88, .72); mbV.tri3(mbV.v(x, yt, zE, s, .8, sz, zE / 1.2, yt / 1.2), mbV.v(ap, yt, zm, s, .8, sz, zm / 1.2, yt / 1.2), mbV.v(x, cap, zm, s, .8, sz, zm / 1.2, cap / 1.2), s, .8, sz); mbV.tint(.92, .82, .66); }
        COL(k, Math.min(x, x + s * .5), Math.max(x, x + s * .5), yb, yt, p0, p1, 'concrete', 0); } }
    mb.flush(k, 'ar_amplaster', bake); mbI.flush(k, 'ar_ambrick', bake); mbV.flush(k, 'ar_ashlar', bake);
    /* garde-corps : rampants sur les rampes, droits sur le tablier */
    for (const [w0, w1] of [[B.x0 - .32, B.x0], [B.x1, B.x1 + .32]]) { const pm = { m: 'ar_amplaster', tone: [1.02, .94, .82] }; rampWall(ctx, 'z', B.zN, B.zA, w0, w1, Math.min(yN, B.deck) - .5, yN + .62, B.deck + .62, pm); lowWall(ctx, w0, w1, B.zA, B.zB, B.deck - .3, B.deck + .62, pm); rampWall(ctx, 'z', B.zB, B.zS, w0, w1, Math.min(yS, B.deck) - .5, B.deck + .62, yS + .62, pm); }
    /* radier : deux buses de béton sous la chaussée, leurs têtes sortent des talus */
    { const mb2 = new MB(), zc = zcW(CAUSE.x), x0 = CAUSE.x; for (const zz of [zc - .8, zc + .8]) for (const s of [-1, 1]) { mb2.tint(.66, .65, .62); mb2.tube([x0 + s * 2.3, .62, zz], [x0 + s * 4.5, .62, zz], .45, .45, 14, 1, false); mb2.tube([x0 + s * 4.5, .62, zz], [x0 + s * 2.3, .62, zz], .37, .37, 14, 1, false); mb2.tint(.6, .59, .56); for (let q = 0; q < 14; q++) { const a0 = q / 14 * TAU, a1 = (q + 1) / 14 * TAU; mb2.face([x0 + s * 4.5, .62 + Math.sin(a0) * .37, zz + Math.cos(a0) * .37], [x0 + s * 4.5, .62 + Math.sin(a0) * .45, zz + Math.cos(a0) * .45], [x0 + s * 4.5, .62 + Math.sin(a1) * .45, zz + Math.cos(a1) * .45], [x0 + s * 4.5, .62 + Math.sin(a1) * .37, zz + Math.cos(a1) * .37], 1, [s, 0, 0]); }
        mb2.tint(.05, .05, .05); for (let q = 0; q < 14; q++) { const a0 = q / 14 * TAU, a1 = (q + 1) / 14 * TAU; mb2.tri3(mb2.v(x0 + s * 3.4, .62, zz, s, 0, 0, 0, 0), mb2.v(x0 + s * 3.4, .62 + Math.sin(a0) * .37, zz + Math.cos(a0) * .37, s, 0, 0, 0, 0), mb2.v(x0 + s * 3.4, .62 + Math.sin(a1) * .37, zz + Math.cos(a1) * .37, s, 0, 0, 0, 0), s, 0, 0); }
        COL(k, Math.min(x0 + s * 2.3, x0 + s * 4.5), Math.max(x0 + s * 2.3, x0 + s * 4.5), 0, 1.07, zz - .45, zz + .45, 'concrete', 0); }
      mb2.flush(k, 'ar_ashlar', bake); }
    /* grès de la berge nord et blocs dans le lit, épineux */
    const R = RS('wadi'); for (const [x, w] of [[-9, 4], [12, 4.5], [21, 4.5], [37, 4]]) { const zc = zcW(x), hw = hwW(x), z = zc - hw - 2.2; outcrop(ctx, x, z, gh(x, z) - 1.4, w, 2.6, 2.6 + R(), { rot: .05 * (R() - .5) }); }
    for (let q = 0; q < 14; q++) { const x = -38 + 76 * R(), zc = zcW(x), z = zc + (R() - .5) * 2 * hwW(x); if (Math.abs(x - 6) < 3 || Math.abs(x - CAUSE.x) < 5 || Math.abs(x + 2.5) < 3 || VEH.some(v => Math.hypot(v[0] - x, v[1] - z) < 4.5)) continue; outcrop(ctx, x, z, gy(x, z, .4) - .15, .6 + .8 * R(), .5 + .6 * R(), .35 + .4 * R(), { layer: .25 }); }
    for (let q = 0; q < 10; q++) { const x = -40 + 80 * R(), zc = zcW(x), z = zc + (R() - .5) * 2.2 * hwW(x); if (Math.abs(x - 6) < 3 || Math.abs(x - CAUSE.x) < 3) continue; scrub(ctx, x, z, gh(x, z), .8 + .5 * R(), { tone: [.55, .62, .42] }); }
  }
  yield;
  { /* palmeraie : parcelles bordées de murets (passages au milieu des côtés), falaj (eau sombre), palmiers en rangs */
    const R = RS('grove'), plots = [[-40, -31, 4, 10], [-29.5, -22, 4, 10], [-40, -31, 11.5, 16.5], [-14.5, -9.5, 5, 11]];
    for (const [x0, x1, z0, z1] of plots) { for (const [a, b, c, d] of [[x0, x1, z0, z0 + .3], [x0, x1, z1 - .3, z1], [x0, x0 + .3, z0 + .3, z1 - .3], [x1 - .3, x1, z0 + .3, z1 - .3]]) { const lx = b - a > d - c, mid = lx ? (a + b) / 2 : (c + d) / 2; for (const [u0, u1] of minus(lx ? a : c, lx ? b : d, [[mid - .75, mid + .75]])) { const xa = lx ? u0 : a, xb = lx ? u1 : b, za = lx ? c : u0, zb = lx ? d : u1, y = Math.min(gh(xa, za), gh(xb, zb), gh((xa + xb) / 2, (za + zb) / 2)) - .25; lowWall(ctx, xa, xb, za, zb, y, Math.max(gh(xa, za), gh(xb, zb)) + .62, { tone: [.95, .88, .78], mm: 0 }); } }
      for (let x = x0 + 2; x < x1 - 1; x += 4.2) for (let z = z0 + 2; z < z1 - 1; z += 4.4) { const px = x + (R() - .5) * 1.2, pz = z + (R() - .5) * 1.2; palm(ctx, px, pz, gy(px, pz, .2), 6.5 + 3.2 * R()); } }
    /* falaj : rigole de terre enduite (28 cm, on l'enjambe), eau sombre entre ses bords, depuis un petit bassin de tête */
    { const mb = new MB(), mw = new MB(); for (let x = -37; x < -10.4; x += 1) { const x1 = x + 1, y = Math.min(gh(x, 3), gh(x1, 3), gh(x + .5, 3)) - .04, top = y + .28; mb.tint(.98, .92, .82); mb.box(x, x1, y - .25, top - .12, 2.7, 3.3, 2.6, 'y'); for (const [z0, z1] of [[2.7, 2.83], [3.17, 3.3]]) mb.box(x, x1, top - .12, top, z0, z1, 2.6, 'y'); COL(k, x, x1, y - .25, top, 2.7, 3.3, 'concrete', 0); mw.tint(1, 1, 1); mw.face([x, top - .05, 2.83], [x1, top - .05, 2.83], [x1, top - .05, 3.17], [x, top - .05, 3.17], 2, [0, 1, 0]); }
      { const y = gh(-37.8, 3); mb.tint(.96, .9, .8); mb.box(-38.6, -37, y - .3, y + .55, 2.2, 3.8, 2.6, 'y'); COL(k, -38.6, -37, y - .3, y + .55, 2.2, 3.8, 'concrete', 0); mw.face([-38.45, y + .45, 2.35], [-37.15, y + .45, 2.35], [-37.15, y + .45, 3.65], [-38.45, y + .45, 3.65], 2, [0, 1, 0]); }
      mb.flush(k, 'ar_amplaster', bake); mw.flush(k, 'ar_water_cave', bake); }
    /* station de pompage : moteur, tuyau vers un bassin */
    { const h = HS.find(q => q.id === 'pump'); generator(ctx, -19.5, 14, h.y0, 1); drum(ctx, -20.3, 12.4, h.y0, [.5, .32, .2]); const mb = new MB(), yB = gy(-13.2, 14.5, 1.4); mb.tint(.42, .42, .42); mb.tube([-16.6, h.y0 + .5, 14.6], [-14.2, h.y0 + .5, 14.6], .08, .08, 8, 1, true); mb.tube([-14.2, h.y0 + .58, 14.6], [-14.2, yB + .4, 14.6], .08, .08, 8, 1, true); mb.flush(k, 'ar_iron', bake); trough(ctx, -14.6, -11.8, 13.4, 15.6, yB - .15, true); }
    for (let q = 0; q < 9; q++) { const x = -42 + 32 * R(), z = 1.5 + 15 * R(); if (plots.some(p => x > p[0] - .8 && x < p[1] + .8 && z > p[2] - .8 && z < p[3] + .8) || Math.abs(z - 3) < 1.2 || (x > -22 && x < -10 && z > 10.5) || edgeD(x, z) < 6) continue; palm(ctx, x, z, gy(x, z, .2), 7 + 3 * R(), { lean: .1 + .08 * R() }); }
    for (let q = 0; q < 14; q++) { const x = -42 + 34 * R(), z = 1 + 16 * R(); if (Math.abs(z - 3) < .9 || edgeD(x, z) < 3) continue; scrub(ctx, x, z, gh(x, z), .7 + .5 * R()); }
  }
  yield;
  { /* camp militaire au bord des dunes (sud) */
    for (const [x, z, t, rot, net] of VEH) {
      if (t === 'utility') { /* 4x4 léger (modèle du moteur, peinture sable) : nez vers -x ; collisions tirées de ses volumes */
        (k.vehicles || (k.vehicles = [])).push({ type: 'utility', x, z, ry: 0, wreck: false, L: 4.9, W: 9, H: 0, o: {} }); k.vzOn = 1;
        for (const [a0, a1, b, yt] of [[1.22, 2.43, 1.01, 2.14], [0, 1.22, .99, 2.3], [-1.21, 0, 1.04, 2.14], [-2.43, -1.21, .99, 1.36]]) k.col(x + a0, x + a1, 0, yt, z - b, z + b, 'metal'); continue; }
      if (t === 'bowser') { bowser(ctx, x - 2.22, z, gy(x, z, 1.2)); continue; }
      const n0 = k.solids.length; detailedVehicle(k, t, x, z, rot, {});
      if (net) { const bx = k.solids.slice(n0), top = Math.max(...bx.map(s => s.y1)), cx = (Math.min(...bx.map(s => s.x0)) + Math.max(...bx.map(s => s.x1))) / 2; vehNet(ctx, bx, gh(x, z), { bumps: [[cx + .6, z, top + .45], [cx + 2.3, z, top + .35]], gy: gh }); } }
    tent(ctx, -10.8, 36.4, gy(-10.8, 36.4, 2.5), 6, 4.2, { ax: 'x', pipe: 1 }); tent(ctx, 16, 36.9, gy(16, 36.9, 2.4), 5.2, 3.8, { ax: 'x', tone: [.62, .5, .3] });   /* camion et tente à 3,6 m au moins du pied de la dune du bord : pas de saut qui y retombe */ tent(ctx, 35, 32.6, gy(35, 32.6, 2.5), 6, 4.2, { ax: 'z', tone: [.66, .54, .33] });
    { const y = gy(21.6, 38.8, 2.2); canopy(ctx, 19.6, 23.6, 37.4, 40.2, y, 2.25); table(ctx, 21.6, 38.8, y, 2, 1, { map: true }); radio(ctx, 20.9, 38.5, y + .78); radio(ctx, 22.3, 39, y + .78, 1); crate(ctx, 23, 39.7, y, .8, .5, .6, { ammo: true }); lantern(21.6, y + 2.3, 38.9, .5, false, { ceil: y + 2.66 }); }
    { const mx = 24, mz = 32.6, my = gy(mx, mz, .4), st = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6].map(a => [mx + Math.cos(a) * 3.2, mz + Math.sin(a) * 3.2]); mast(ctx, mx, mz, my, 11.5, Object.assign(st, { y: my })); }
    generator(ctx, -5.4, 38.7, gy(-5.4, 38.7, .8));
    for (const [x, z] of [[32.2, 38.5], [32.85, 38.5], [32.5, 39.1], [33.15, 39.15]]) drum(ctx, x, z, gy(x, z), [.32, .38, .26]); drum(ctx, 31.2, 39.5, gy(31.2, 39.5, .5), [.5, .3, .18], { lying: 'x' });
    for (const [x, z] of [[20.2, 35.4], [21.1, 35.4], [20.65, 36.1]]) crate(ctx, x, z, gy(x, z, .45), .9, .5, .6, { ammo: true });
    sandbags(ctx, [[-14.5, 31.2], [-12, 29.6], [-9, 29.2]], gy(-12, 30, 1.5), 1.1, { yAt: gh }); sandbags(ctx, [[12, 30.6], [14.8, 30], [17.4, 30.6]], gy(14.8, 30.2, 1.5), 1.1, { yAt: gh }); sandbags(ctx, [[33, 27.8], [35.6, 28.4], [37.6, 30]], gy(35.6, 28.6, 1.5), 1.1, { yAt: gh });
    const R = RS('camp'); for (let q = 0; q < 10; q++) { const x = -14 + 52 * R(), z = 29 + 10 * R(); if (VEH.some(v => Math.hypot(v[0] - x, v[1] - z) < 4.5) || (Math.abs(x + 10.8) < 4.8 && z > 32.8) || (Math.abs(x - 16) < 4.2 && z > 33.6) || (Math.abs(x - 21.6) < 4 && z > 34.8) || Math.abs(x - 35) < 4 || (Math.abs(x - 7.6) < 6.4 && z > 33.2) || Math.hypot(x - 24, z - 32.6) < 4 || (Math.abs(x + 5.4) < 1.6 && z > 37.6) || (x > 30.4 && x < 34.4 && z > 37.6)) continue; scrub(ctx, x, z, gh(x, z), .7 + .6 * R()); }
  }
  yield;
  { /* sable du nord-ouest : grès, maison ruinée, épineux, palmiers isolés, acacias */
    const R = RS('nw');
    for (const [x, z, w, d, h] of [[-30, -33, 4.5, 3, 2.2], [-15.5, -41, 5, 3.4, 3.2], [-40, -25, 3.5, 3, 2.6], [36, -40, 6, 3.6, 3.8], [40, -30, 3.6, 5, 3.4], [-41, 35, 4, 5, 3], [40, 22, 3.2, 4, 2.4], [-6, -29, 2.8, 2, 1.4]]) outcrop(ctx, x, z, gy(x, z, Math.min(w, d) * .4) - .6, w, d, h);
    /* maison ruinée (murs écrêtés à demi ensablés) entre le caravansérail et le fort */
    { const tone = [1, .95, .86], wall = (ax, u0, u1, w0, w1, hh, holes) => { const pts = []; for (let q = 0; q <= 6; q++) { const u = u0 + (u1 - u0) * q / 6, w = (w0 + w1) / 2; pts.push(ax === 'x' ? gh(u, w) : gh(w, u)); } const base = Math.min(...pts) - .35, top = Math.max(...pts) + hh; wallStrip(ctx, ax, u0, u1, w0, w1, base, top, holes(base, top), { top: 'round', tone }); };
      wall('x', -11.5, -5, -32.5, -32, 2.4, (b, t) => [{ u: -7.2, w: .8, y0: t - 1.5, y1: t - .6, kind: 'win', lintel: false }]); wall('z', -32, -27.5, -11.5, -11, 1.9, () => []); wall('x', -11.5, -8.2, -27.5, -27, 1.2, () => []);
      outcrop(ctx, -7.6, -29.6, gy(-7.6, -29.6, .6) - .2, 1.6, 1.2, .6, { layer: .3 }); }
    for (let q = 0; q < 26; q++) { const x = -42 + 84 * R(), z = -42 + 84 * R(); if (FOOT.some(f => x > f.x0 - 2 && x < f.x1 + 2 && z > f.z0 - 2 && z < f.z1 + 2) || edgeD(x, z) < 4 || (x > -10 && x < 34 && z > -18 && z < 14) || (z > 17 && z < 30) || (x < -10 && z > 0 && z < 18)) continue; scrub(ctx, x, z, gh(x, z), .7 + .6 * R()); }
    for (const [x, z, n] of NABKHA) if (!FOOT.some(f => x > f.x0 - 1 && x < f.x1 + 1 && z > f.z0 - 1 && z < f.z1 + 1) && edgeD(x, z) > 3 && !(x < -10 && z > 1 && z < 18) && !(z > 28 && z < 40 && x > -16 && x < 38)) scrub(ctx, x, z, gh(x, z) - .05, .9 + n * .5);
    for (const [x, z, s] of [[-38, -36, 8], [-24, -27.6, 9], [-1.5, -24.6, 8.5], [34.5, -21, 9], [36, 2, 8], [11.5, 3.2, 7.6], [-22.6, -1.6, 7.4], [-5.5, 14, 8.2]]) palm(ctx, x, z, gy(x, z, .2), s, { lean: .12 });
    acacia(ctx, 37.6, 17.8, gy(37.6, 17.8, .3), 1);   /* hors du champ de l'apparition (36, 12) */ acacia(ctx, -35, -39.6, gy(-35, -39.6, .3), .9); acacia(ctx, 23.5, -14.4, gy(23.5, -14.4, .3), .85);
  }

  /* ====================================================== 14. mobilier des pièces ====================================================== */
  yield;
  for (const r of ROOMS) { const R = RS('room:' + r.h + ':' + r.l), ok = (x0, x1, z0, z1) => x0 > r.x0 + .02 && x1 < r.x1 - .02 && z0 > r.z0 + .02 && z1 < r.z1 - .02 && !r.clear.some(c => x1 > c[0] && x0 < c[1] && z1 > c[2] && z0 < c[3]);
    const W = r.x1 - r.x0, D = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    if (ok(cx - 1.2, cx + 1.2, cz - .8, cz + .8)) rug(ctx, cx - 1.2, cx + 1.2, cz - .8, cz + .8, r.y + .012, Math.floor(R() * 4));
    const spots = [[r.x0 + .45, r.z0 + .45], [r.x1 - .45, r.z0 + .45], [r.x0 + .45, r.z1 - .45], [r.x1 - .45, r.z1 - .45], [cx, r.z0 + .45], [cx, r.z1 - .45], [r.x0 + .45, cz], [r.x1 - .45, cz]];
    let n = 0; for (const [x, z] of spots) { if (n > (r.kind === 'shop' ? 5 : 3)) break; if (!ok(x - .5, x + .5, z - .5, z + .5)) continue; const p = R(); n++; const side = x === r.x0 + .45 || x === r.x1 - .45;
      if (r.kind === 'shop') { if (p < .4) jar(ctx, x, z, r.y, .9 + .3 * R()); else if (p < .7) crate(ctx, x, z, r.y, .8, .6, .6); else { const mb = new MB(); mb.tint(.85, .76, .56); for (let q = 0; q < 3; q++) { const o = (q - 1) * .26; mb.tube(side ? [x, r.y, z + o] : [x + o, r.y, z], side ? [x, r.y + .55, z + o] : [x + o, r.y + .55, z], .13, .11, 8, .8, true); } mb.flush(k, 'ar_amcloth', bake); side ? COL(k, x - .2, x + .2, r.y, r.y + .55, z - .4, z + .4, 'wood', 0) : COL(k, x - .4, x + .4, r.y, r.y + .55, z - .2, z + .2, 'wood', 0); } }
      else if (r.kind === 'pump') { if (p < .5) drum(ctx, x, z, r.y, [.5, .32, .2]); else crate(ctx, x, z, r.y, .7, .5, .5); }
      else if (p < .3) jar(ctx, x, z, r.y, 1); else if (p < .55) chest(ctx, x, z, r.y, .9, .55, .5, side ? 1 : 0); else if (p < .8) cushion(ctx, x, z, r.y, .9, .55, .2, side ? Math.PI / 2 : 0, [[.7, .22, .18], [.24, .3, .55], [.82, .66, .3]][Math.floor(R() * 3)]); else { const mb = new MB(); mb.tint(.86, .72, .6); pot(mb, x, r.y, z, .14, .3); mb.flush(k, 'ar_amclay', bake, { fine: true }); } }
    if (r.kind !== 'shop' && R() < .7) { const lx = cx + (R() - .5) * W * .4, lz = cz + (R() - .5) * D * .4; if (!r.clear.some(c => lx > c[0] + .5 && lx < c[1] - .5 && lz > c[2] + .5 && lz < c[3] - .5)) lantern(lx, r.y + 2.45, lz, .5, false, { ceil: r.lamp }); } }
  for (const rf of ROOFS) { const R = RS('roof:' + rf.h.id), free = (x0, x1, z0, z1) => !rf.hole || x1 < rf.hole[0] - .8 || x0 > rf.hole[1] + .8 || z1 < rf.hole[2] - .8 || z0 > rf.hole[3] + .8;
    if (R() < .5 && free(rf.x0 + .5, rf.x0 + 1.1, rf.z1 - 1.1, rf.z1 - .5)) jar(ctx, rf.x0 + .8, rf.z1 - .8, rf.y, 1); if (R() < .6 && free(rf.x1 - 1.3, rf.x1 - .5, rf.z0 + .5, rf.z0 + 1.3)) crate(ctx, rf.x1 - .9, rf.z0 + .9, rf.y, .8, .55, .6);
    if (R() < .4 && free(rf.x0 + .5, rf.x0 + 1.4, rf.z0 + .5, rf.z0 + 1.9)) { const mb = new MB(); mb.tint(.62, .52, .34); mb.box(rf.x0 + .5, rf.x0 + 1.4, rf.y, rf.y + .05, rf.z0 + .5, rf.z0 + 1.9, 1, 'y'); mb.flush(k, 'ar_ammat', bake); } }

  /* ====================================================== 15. apparitions, objectifs, couvert, perchoirs, visibilité, itinéraires ====================================================== */
  yield;
  for (const [x, z] of [[-36, -37], [-30, -40], [-24, -36], [-20, -35.5], [-12, -36], [-4, -37], [2, -33], [-26, -30]]) k.spawns.push([x, z, gh(x, z)]);   /* nord : sable du nord-ouest */
  for (const [x, z] of [[-11, 32.6], [-4, 32], [2, 32.4], [9.5, 32.8], [13.6, 33.2], [20.2, 31.4], [30, 31.5], [34.5, 38.6]]) k.spawns.push([x, z, gh(x, z)]);   /* [ambre r2] suivent le camp */         /* sud : camp */
  for (const [x, z, y] of [[16, -29, FY], [22, -28, FY], [-28, -17.2, CY], [-23.5, -12.2, CY], [-16, -12, null], [-6, -12, null], [5, -5, null], [3, 8, null], [-2, 11, null], [-26, 7.5, null], [-19, 8, null], [23, 2.5, null], [18.5, -11, null], [27, -13, null], [-15, -1.6, null], [10.5, 14, null], [-2.5, 0, UG], [-12, -12, UG], [-33.5, 1.2, null], [36, 12, null]]) k.spawns.push([x, z, y ?? gh(x, z)]);
  k.levelAt = (x, z) => (Math.abs(x) >= S || Math.abs(z) >= S ? 0 : gh(x, z));
  k.objectives = { zones: [[-29.5, -13.8, CY], [3.5, 7.8, gh(3.5, 7.8)], [23, 2.5, gh(23, 2.5)]], sites: [[18.5, -27.5, FY], [-27.8, -14.6, CY]],
    zoneEnds: [[-26, -32], [-12, -36], [4, -26], [19, -13], [27, -13], [5, -4], [3, 7.5], [-6, 11], [-30, 7.5], [-17, 4], [23, 2.5], [33, 14], [-12, 33], [4, 31], [20, 33], [34, 24], [-30, 22], [12, 22]] };
  k.covered = covered.concat(UGR.filter(r => !r.pit).map(r => ({ x0: r.x0, x1: r.x1, y0: r.y0 - .1, y1: r.y1, z0: r.z0, z1: r.z1 }))).concat((k.amShade || []).map(([x0, x1, z0, z1, y]) => ({ x0, x1, y0: y - 4, y1: y + .5, z0, z1 })));
  /* [ambre r2] remplissage (« toute la carte est trop vide ») : module à part sous garde ; chaque pose vérifiée (apparitions, portes, escaliers, objectifs, passages) */
  try {
    const L1 = CY + 3.5, RF = CY + 6.9, items = [
      /* sable du nord (note 17) : vieux poste, charrette, briques qui sèchent, enclos, bois */
      ['cart', .8, -29.8, 'g', { a: .4, alt: [[4.6, -31.6]] }], ['drums', 3.6, -28.9, 'g'], ['bricks', .2, -25.4, 'g', { w: 3, d: 1.5 }], ['stack', 2.3, -25.8, 'g'], ['stack', 2.4, -24.8, 'g', { n: 3 }],
      ['fence', 0, 0, 'g', { pts: [[3.6, -23.8], [6.2, -23.8], [6.2, -22.2]] }], ['logs', 5.6, -34.2, 'g', { a: .15 }], ['rubble', -1.4, -34.4, 'g', { r: .9 }], ['rubble', 5, -26.8, 'g', { r: .6 }],
      ['bags', 0, 0, 'g', { pts: [[-2.7, -27.9], [-1.5, -27.1], [-.3, -27.3]], h: .85 }], ['wheel', .3, -32.9, 'g'], ['crates', 6.4, -30.2, 'g', { ammo: 1 }],
      /* toit du caravansérail (notes 19, 20) : nid de sacs, dattes, ombrière et thé, antenne, bois, lits de camp ; le bord sud reste libre pour sauter */
      ['bags', 0, 0, RF, { pts: [[-38.9, -8.4], [-38.9, -6.6], [-37.2, -6.6]], h: .75 }], ['dates', -33.4, -8.4, RF], ['dates', -30.9, -8.4, RF, { w: 1.6 }], ['shade', -26, -8.3, RF, { w: 2.8, d: 2.5, q: 2 }], ['jars', -22.6, -8.6, RF],
      ['bags', 0, 0, RF, { pts: [[-22.3, -20.6], [-22.3, -22.2], [-24, -22.2]], h: .75 }], ['crates', -29.6, -21.6, RF, { ammo: 1 }], ['antenna', -33.4, -21.4, RF],
      ['logs', -37.6, -14.2, RF, { a: Math.PI / 2 }], ['dates', -37.4, -11.4, RF, { w: 1.5, d: 1.7 }], ['cot', -22.9, -14.8, RF, { ax: 'z' }], ['chest', -22.8, -12.4, RF], ['rugs', -36.6, -19.3, RF, { ax: 'x' }],
      /* galerie haute sud du caravansérail (note 18) : banquette, tapis roulés, thé, lit de camp et coffre, caisses, jarres */
      ['bench', -31.8, -9.722, L1, { w: 3.6, q: 1, snug: 1 }], ['rugs', -34.4, -6.25, L1, { ax: 'x', n: 3 }], ['tea', -31.8, -8.5, L1], ['cot', -36.4, -6.5, L1], ['chest', -38.4, -7.6, L1, { rot: 1 }], ['crates', -22.9, -9.3, L1, { ammo: 1, flat: 1 }], ['jars', -38.3, -9.35, L1],
      /* galerie haute nord : banquette et coussins */ ['bench', -34.6, -18.878, L1, { w: 3.2, q: 3, snug: 1, alt: [[-27.6, -18.878]] }], ['rugs', -25.2, -19.05, L1, { ax: 'x' }],
      /* remparts et cour du fort */ ['crates', 14.2, -36.4, FW, { ammo: 1 }], ['jars', 21.6, -36.5, FW], ['bags', 0, 0, FW, { pts: [[23, -36.9], [24.4, -36.9]], h: .7 }], ['drums', 24.2, -32.2, FY, { tone: [.5, .3, .18] }], ['stack', 23.6, -24, FY],
      /* place et grand-rue */ ['cart', .4, 12.8, 'g', { a: 1.1, wide: 1, alt: [[8.6, 13.4], [6, 4]] }], ['crates', 8.8, 3.2, 'g'], ['stack', -4.4, 3.2, 'g'], ['jars', 9.4, 11.6, 'g'], ['logs', 10.8, -2.2, 'g', { a: 1.4 }],
      /* palmeraie */ ['logs', -15.8, 6.6, 'g', { a: .3, alt: [[-12.6, 8.2]] }], ['cart', -26.6, 15.4, 'g', { a: -.6, wide: 1, alt: [[-31, 11.4], [-20, 15.6]] }], ['wheel', -33.4, 6.2, 'g'], ['dates', -15.6, 4.6, 'g', { w: 1.8, d: 1.4 }],
      /* quartier est */ ['drums', 31.6, 2.4, 'g', { tone: [.5, .3, .18] }], ['cart', 26.4, -1.4, 'g', { a: .2, alt: [[29.8, -10.2], [36.4, 1.2], [14.6, 10.8]] }], ['rubble', 33.6, 9.4, 'g'], ['crates', 21.2, 5.6, 'g', { alt: [[17.4, -1.2], [18.6, 9.8], [31.4, -4.6]] }], ['stack', 28.8, -7.4, 'g'], ['bricks', 35.4, -2.6, 'g', { w: 2.4, d: 1.3 }], ['fence', 0, 0, 'g', { pts: [[35, 5.2], [38, 5.2], [38, 8]] }],
      /* oued et berges */ ['wheel', -13.8, 24.2, 'g'], ['rubble', 12.4, 21.8, 'g', { r: .7 }], ['drums', 16.4, 26.4, 'g'], ['logs', -8.6, 26.8, 'g', { a: .2, alt: [[-12.8, 19.4]] }],
      /* sable de l'est, derrière le fort */ ['crates', 33.6, -24, 'g'], ['rubble', 35.4, -31.6, 'g'], ['drums', 34.6, -19.4, 'g', { alt: [[36.2, -27.4]] }]];
    const lanes = [[-30, 21.5, gh(-30, 21.5), 2], [-30, 7.5, gh(-30, 7.5), 2], [-24, -1, gh(-24, -1), 1.5], [-17, -12, 4.2, 1.5], [6, 23.5, BR.deck, 1.2], [3, 7.8, gh(3, 7.8), 2], [5, -5, gh(5, -5), 1.5], [-6, -12, 4.2, 1.5], [28.5, 22.5, CAUSE.top, 1.5], [23, 2.5, gh(23, 2.5), 1.5], [19, -13, gh(19, -13), 2], [19, -16.5, gh(19, -16.5), 1], [27, -35.5, FW, 1], [-30.5, -20.4, CY + 3.5, 1], [-12, -30, gh(-12, -30), 2]];
    fillAmbre(ctx, { gh, gy, levels: {}, apron: APRON, str: STR, lanes, objectives: k.objectives, items });
  } catch (e) { if (typeof console !== 'undefined') console.warn('[ambre] remplissage', e); }
  /* index spatial (cases de 2 m) : les passes ci-dessous ne comparent que des voisins (sinon une tâche de 0,5 s au chargement) */
  const SH2 = arr => { const m = new Map(), C = 2; for (const s of arr) for (let a = Math.floor(s.x0 / C); a <= Math.floor(s.x1 / C); a++) for (let b = Math.floor(s.z0 / C); b <= Math.floor(s.z1 / C); b++) { const kk = a * 4096 + b; let l = m.get(kk); if (!l) m.set(kk, l = []); l.push(s); }
    return (x0, x1, z0, z1) => { const out = new Set(); for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++) { const l = m.get(a * 4096 + b); if (l) for (const s of l) out.add(s); } return [...out]; }; };
  /* pas de perchoir sur ce qui ne porte rien (troncs, poteaux, perches, planches minces hautes) */
  { const add = [], BS = k.solids.filter(o => !o.mvo && !o.terrain), NB = SH2(BS); for (const q of BS) { const w = q.x1 - q.x0, d = q.z1 - q.z0, h = q.y1 - q.y0; if (!((w <= .75 && d <= .75 && h >= 1.6) || (Math.min(w, d) <= .14 && h >= 1.5 && Math.max(w, d) <= 3.5))) continue;
      const nb = NB(q.x0 - .3, q.x1 + .3, q.z0 - .3, q.z1 + .3); if (nb.some(o => o !== q && o.y1 > q.y1 - .3 && o.y0 < q.y1 && o.x0 < q.x1 + .08 && o.x1 > q.x0 - .08 && o.z0 < q.z1 + .08 && o.z1 > q.z0 - .08)) continue;   /* morceau de mur (voisin collé), pas un poteau */
      let top = Math.max(q.y1 + 6, 17); for (const o of nb) if (o !== q && o.y0 > q.y1 - .1 && o.y0 < top && o.x0 < q.x1 + .3 && o.x1 > q.x0 - .3 && o.z0 < q.z1 + .3 && o.z1 > q.z0 - .3) top = o.y0;
      if (top - q.y1 >= 1.8) add.push([q.x0, q.x1, q.y1 + .2, top, q.z0, q.z1]); }
    for (const c of add) { const s = k.col(...c); s.mm = 0; s.mvo = 1; } k.clipN = add.length; }
  yield;
  /* [ambre r2] on saute des toits et des remparts : plus de volume au-dessus des acrotères ni sur l'axe des tours, sauf au bord de la carte
     (on y retomberait sur la pente du bord, hors du jeu) ; la bande du bord plus bas reste */
  const nearEdge = s => { const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2; return cx < -37.4 || cx > 37.4 || cz < -36.2 || cz > 37.4; };
  { let w = 0; for (const s of k.solids) if (!(s.mvo && s.amTw && !nearEdge(s))) k.solids[w++] = s; k.solids.length = w; }
  /* acrotères minces du bord seulement : on ne s'y perche pas (gêne de mouvement au-dessus ; balles et vue passent) */
  { const add = [], WIDE = k.solids.filter(o => !o.mvo && !o.terrain && !o.amTw && Math.min(o.x1 - o.x0, o.z1 - o.z0) > .45), NW = SH2(WIDE), NA = SH2(k.solids.filter(o => !o.mvo && !o.terrain));
    for (const q of k.solids) { if (q.mvo || q.terrain || q.amTw || q.mm !== 1) continue; const w = q.x1 - q.x0, d = q.z1 - q.z0; if (Math.min(w, d) > .45 || q.y1 < 6 || !nearEdge(q)) continue;   /* tours rondes : leurs propres volumes, posés par roundTower */
      if (NW(q.x0 - .1, q.x1 + .1, q.z0 - .1, q.z1 + .1).some(o => o.y1 > q.y1 - .4 && o.y1 < q.y1 + .05 && o.x0 < q.x1 + .1 && o.x1 > q.x0 - .1 && o.z0 < q.z1 + .1 && o.z1 > q.z0 - .1)) continue;   /* au ras d'un toit voisin (linteau de meurtrière) : pas un acrotère */
      if (NA(q.x0, q.x1, q.z0, q.z1).some(o => o !== q && !o.mvo && o.y0 > q.y1 - .05 && o.y0 < q.y1 + 2.4 && o.x0 < q.x1 - .02 && o.x1 > q.x0 + .02 && o.z0 < q.z1 - .02 && o.z1 > q.z0 + .02)) continue;   /* appui de fenêtre (linteau ou arc au-dessus) */
      add.push([q.x0, q.x1, q.y1 - .03, q.y1 + 2.2, q.z0, q.z1]); }
    for (const c of add) { const s = k.col(...c); s.mm = 0; s.mvo = 1; } }
  yield;
  /* bord : volume de mouvement sur la pente raide des dunes du bord (invisible ; balles et vue passent) : aucun saut ne sort de la carte */
  for (const c of [[-S, -41.5, 0, 30, -S, S], [41.5, S, 0, 30, -S, S], [-41.5, 41.5, 0, 30, -S, -41.5], [-41.5, 41.5, 0, 30, 40.3, S],
    /* pente de dune entre les deux tours nord, derrière le fort : fermée (on y tombait sans pouvoir en ressortir) */ [FORT.x0, FORT.x1, 0, 30, -41.6, FORT.z0 - .3]]) { const s = k.col(...c); s.mm = 0; s.mvo = 1; s.amEdge = 1; }
  /* volume de mouvement collé à un plein qui monte à côté (merlon, mur voisin) : reculé de 17 cm (pas de fente entre un vide et un plein) */
  { const MV = k.solids.filter(s => s.mvo && !s.amEdge && !s.amTw), NS = k.solids.filter(s => !s.mvo && !s.terrain), NN = SH2(NS);
    for (const A2 of MV) for (const B2 of NN(A2.x0 - .2, A2.x1 + .2, A2.z0 - .2, A2.z1 + .2)) { if (B2.y1 < A2.y0 + .3 || B2.y0 > A2.y1) continue; const oz = Math.min(A2.z1, B2.z1) - Math.max(A2.z0, B2.z0), ox = Math.min(A2.x1, B2.x1) - Math.max(A2.x0, B2.x0);
      if (oz > .04) { let g = B2.x0 - A2.x1; if (g > -.004 && g < .16) A2.x1 = Math.max(A2.x0 + .05, B2.x0 - .17); g = A2.x0 - B2.x1; if (g > -.004 && g < .16) A2.x0 = Math.min(A2.x1 - .05, B2.x1 + .17); }
      if (ox > .04) { let g = B2.z0 - A2.z1; if (g > -.004 && g < .16) A2.z1 = Math.max(A2.z0 + .05, B2.z0 - .17); g = A2.z0 - B2.z1; if (g > -.004 && g < .16) A2.z0 = Math.min(A2.z1 - .05, B2.z1 + .17); } } }
  /* volumes de mouvement voisins soudés (pas de fente de moins de 16 cm entre deux d'entre eux) */
  { const MV = k.solids.filter(s => s.mvo && !s.amEdge && !s.amTw), NM = SH2(MV); for (let it = 0; it < 3; it++) for (const A2 of MV) for (const B2 of NM(A2.x0 - .6, A2.x1 + .6, A2.z0 - .6, A2.z1 + .6)) { if (A2 === B2) continue; const ox = Math.min(A2.x1, B2.x1) - Math.max(A2.x0, B2.x0), oy = Math.min(A2.y1, B2.y1) - Math.max(A2.y0, B2.y0), oz = Math.min(A2.z1, B2.z1) - Math.max(A2.z0, B2.z0);
      let g = B2.x0 - A2.x1; if (g > -.004 && g < .3 && oy > .04 && oz > .04) A2.x1 = B2.x0 + .03;
      g = B2.z0 - A2.z1; if (g > -.004 && g < .3 && oy > .04 && ox > .04) A2.z1 = B2.z0 + .03;
      g = B2.y0 - A2.y1; if (g > -.004 && g < .3 && ox > .04 && oz > .04) A2.y1 = B2.y0 + .03; } }
  yield;
  for (const s of k.solids) if (s.slope && !s.amStair && STR.some(r => s.x1 > r[0] - .75 && s.x0 < r[1] + .75 && s.z1 > r[2] - .75 && s.z0 < r[3] + .75)) s.slope = 0;
  k.shadowProxy = true; for (const q of k.solids) { if (q.terrain) continue; const mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2; if (k.amUnder(mx, mz, q.y1)) { q.ug = 1; q.mm = 0; } }
  const OPEN = [[-30.75, -13.75, 6.5], [1, 4.75, 6.5], [-2.5, 19, 7], [WELL[0], WELL[1], 3.2], [SHAFT[0], SHAFT[1], 3]];
  k.openings = OPEN.map(o => [o[0], o[1], o[2] + 2]);
  k.visAt = (x, y, z) => { for (let i = 0; i < OPEN.length; i++) { const o = OPEN[i], dx = x - o[0], dz = z - o[1]; if (dx * dx + dz * dz < o[2] * o[2]) return 3; } for (const r of UGR) if (!r.pit && inR(r, x, z) && y < r.y1 + .2) return 1; return 2; };
  /* trois couloirs (ouest : palmeraie et caravansérail ; centre : pont, place, souk, grand-rue ; est : radier, quartier est, place d'armes), qanat, hauteurs */
  k.lanes = [[-30, 21.5, gh(-30, 21.5), 2], [-30, 7.5, gh(-30, 7.5), 2], [-24, -1, gh(-24, -1), 1.5], [-17, -12, 4.2, 1.5], [6, 23.5, BR.deck, 1.2], [3, 7.8, gh(3, 7.8), 2], [5, -5, gh(5, -5), 1.5], [-6, -12, 4.2, 1.5], [28.5, 22.5, CAUSE.top, 1.5], [23, 2.5, gh(23, 2.5), 1.5], [19, -13, gh(19, -13), 2], [19, -16.5, gh(19, -16.5), 1], [-12, -12, UG, 1], [-2.5, 6, UG, 1], [27, -35.5, FW, 1], [-30.5, -20.4, CY + 3.5, 1], [-12, -30, gh(-12, -30), 2]]; k.lanes.chance = .72;
  k.stats = { tris: k.amTris || 0, pieces: k.amPieces || 0, archTris: A.tris };
  k.amSun = SUN; k.amWells = [WELL, SHAFT]; k.amGround = gh;
  /* volumes de poussière en suspension dans les rais de lumière (map-ambre-air.js) : [x0,x1,y0,y1,z0,z1, densité] */
  k.amMotes = [[17.6, 20.4, FY + .3, FY + 3.4, -21.9, -18.1, 1], [-12.4, -7.6, 4.4, 7.4, -13.8, -10.2, 1], [SHAFT[0] - .7, SHAFT[0] + .7, .8, 4.3, SHAFT[1] - .5, SHAFT[1] + .5, .8], [WELL[0] - .6, WELL[0] + .6, .7, 3.6, WELL[1] - .6, WELL[1] + .6, .8], [-1.4, 3.4, .8, 4.6, 4.05, 5.45, .9], [-25.3, -21.9, CY + .2, CY + 3.3, -13.5, -10.9, .8], [9, 11.9, FY + .2, FY + 3, -29.6, -27.4, .7]];
  k.amRoofAt = (x, z) => { for (const [x0, x1, z0, z1, y, hole] of BTOP) if (x > x0 && x < x1 && z > z0 && z < z1 && !(hole && x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1)) return y; for (const s of k.amShade || []) if (x > s[0] && x < s[1] && z > s[2] && z < s[3]) return s[4]; return -1; };
  /* lots (appels de dessin) : petits matériaux en un seul lot pour toute la carte ; les autres en cellules de 44 m, sans cellules « fines » de 22 m */
  { const ONE = new Set(['ar_amrug', 'ar_water_cave', 'ar_amnet', 'ar_amthatch', 'ar_ammat', 'ar_ampave', 'ar_amclay', 'ar_dark', 'ar_amstripe', 'ar_ashlar', 'ar_plant', 'ar_amsoil', 'ar_ambrick', 'ar_leaf', 'lampA', 'ar_amcloth', 'ar_amfrond', 'ar_amrock', 'ar_iron']);
    for (const o of k.ops) { if (o.t !== 'g' || !o.m || o.vh) continue; if (ONE.has(o.m) && !o.bq) o.bq = o.under ? 'z|u' : 'z'; o.fine = 0; } }
  lastLayout = Object.assign(Object.create(Object.getPrototypeOf(k)), k, { ops: [] });
  return k;
}

/* ---------- ambiance : fin d'après-midi dorée, soleil bas à l'ouest-sud-ouest, ombres longues, brume chaude ----------
   Préréglage « film » (vidéos) : map-ambre-air.js (plus de sable, de poussière dans les rais, de brume), par drapeau, jamais par défaut. */
export const AMBRE_ENV = {
  ambre: { as: 'desert', gt: 'desert', sky: [[0, '#3a5f8a'], [.16, '#5a7fa6'], [.3, '#8fa7bd'], [.41, '#cdbfa6'], [.455, '#e9bf86'], [.478, '#f4b36c'], [.497, '#f9c27c'], [.512, '#d99a60'], [.53, '#a67a56'], [.62, '#7c6048'], [1, '#4a3a2c']], halo: '255,196,120', clouds: 140, cloudDark: '150,120,110', cloudLight: '255,214,170', sun: [-72, 15.5, 28], sunCol: 0xffb56a, sunI: 3.5, hemi: [0x9fb4cc, 0x9a7650, .8], fog: [0xd9b88e, .0048], exp: .78, envI: .6, ground: '#b88d5c', gsurf: 'sand', part: { n: 120, col: 0xf0d2a0, size: .032, op: .36, mode: 'dust' } },
};

/** Horizon : dunes rouge-or en vagues, crêtes de grès lointaines, quelques villages de terre ; ajouté sans écraser un thème existant. */
export const AMBRE_HORIZON = { seed: 131, roll: 4.2, mid: '#b98d5e', far: '#c8a47c', rock: '#a6754e', haze: 1450, ridges: [{ at: 60, w: 34, h: 9, f: .02 }, { at: 160, w: 70, h: 16, f: .011 }, { at: 470, w: 140, h: 40, f: .006, mesa: 1 }, { at: 900, w: 230, h: 95, f: .0033, mesa: 1 }], built: { style: 'mud', n: 10, from: 120, to: 320, h: [2.6, 5] }, dress: { scrub: 70, rock: 26, wall: 6, pole: 4 } };

/** Branche la carte sur maps.js (import dynamique depuis main.js : un échec ne touche pas les autres cartes).
    ctx (facultatif) : { engine, settings } -> air vivant et variante film (map-ambre-air.js). list=false : tests sans entrée de menu. */
export function install(M, ctx = {}, list = true) {
  if (typeof ctx === 'boolean') { list = ctx; ctx = {}; }
  import('./map-horizon.js?v=rc10.21').then(h => { if (h.HORIZON_THEMES && !h.HORIZON_THEMES.ambre) h.HORIZON_THEMES.ambre = AMBRE_HORIZON; }).catch(() => { });
  const REG = { id: 'ambre', build: () => buildAmbre(M.Kit), steps: () => { M.registerMap(REG); return ambreSteps(M.Kit); }, env: AMBRE_ENV, mats: amMats, meta: list ? { id: 'ambre', name: 'Ambre', desc: 'Oasis fortifiée de terre crue au bord des dunes, tenue par l’armée : qasr et sa guette, souk couvert, caravansérail et sa citerne, qanat, palmeraie, oued et son pont, camp militaire.', env: 'ambre' } : null };
  M.registerMap(REG);
  if (ctx && ctx.engine) import('./map-ambre-air.js?v=rc10.21').then(a => a.install(ctx)).catch(e => console.warn('[ambre] air', e));
}
export { AM_TEX };
