/* FRONT ZÉRO : Pierrevive, abbaye fortifiée sur un éperon au-dessus d'une gorge, occupée par l'armée comme poste avancé. Carte originale.
   Fin d'après-midi d'un début d'été : soleil bas et chaud à l'ouest, ombres longues, brume dans la gorge (à l'est, hors d'atteinte).
   Niveaux : route du ravin (y = 0, ouest), souterrains (2,4 : crypte, citerne, cellier, galerie de la poterne), terrasse basse et corniche (4,6),
   lavandes (5,8), basse-cour et vignes (7), plateau de l'abbaye (8,4), chœur (9,2), oliveraie nord (9,8), chemin de ronde (11,4),
   étages, galeries hautes et tribune (12,6), chambre des cloches (15,6).
   Même méthode que Cité Verrière : masse peinte sur une grille de 50 cm (H = dessus, un vide souterrain par case), d'où découlent collisions,
   parements, sols et lumière cuite ; les bâtiments sont des murs épais percés (pas de boîte retournée), voûtes, arcades et toits du kit.
   Chaque pièce tire son mobilier dans sa propre suite aléatoire (RS('nom')) : changer une pièce ne déplace rien ailleurs. */
import * as THREE from 'three';
import { Arch, noise2, TAU, archMaterial } from './map-arch.js?v=rc10.19';
import { openContainer, detailedVehicle, clothesLine, propKit } from './map-pieces.js?v=rc10.19';

const S = 56, G = .5, N = 224;
const UG = 2.4, WF = 2.12, WAT = 2.2, P = 8.4, CHO = 9.2, UP = 12.6, RW = 11.4, BL = 7, T1 = 7, T2 = 5.8, T3 = 4.6, NH = 9.8, RK = 12.6, BELL = 15.6;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/* suite aléatoire propre à une pièce (FNV-1a + mulberry32) */
const RS = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } let t = h >>> 0; return () => { t = t + 0x6D2B79F5 | 0; let q = Math.imul(t ^ t >>> 15, 1 | t); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };
/* matériaux de sol (case) */
const M_GRASS = 0, M_FLAG = 1, M_GRAV = 2, M_ROCK = 3, M_SOIL = 4, M_ROAD = 5, M_TERRA = 6, M_UGF = 7, M_WATER = 8, M_COB = 9;
/* parement (case) : 0 pierre de taille, 1 pierre sèche, 2 roche, 3 moellons */
const W_ASH = 0, W_DRY = 1, W_ROCK = 2, W_RUB = 3;
/* drapeaux */
const F_VOID = 1, F_RAMP = 2, F_NOFL = 4;
/* masses bâties (occultation du ciel) : x0, x1, z0, z1, sommet */
const BLD = [
  [-12, 24, -38, -24, 19.9], [-6.4, 15.4, -42, -38, 12.6], [-12, -4, -24, -16.8, 26.6], [-12, -4, -16.8, 10, 19.4], [-4, 18, -24, -20, 17.2], [-4, 18, -6, -2, 17.2], [-4, 0, -20, -6, 17.2], [14, 18, -20, -6, 17.2],
  [18, 30, -24, 10, 19.6], [-4, 18, -2, 10, 18.4], [-47, -39, -13, -1, 15.6], [45, 48.5, -52, 18, 12.6], [40, 48.5, -52, -44, 17.4], [42, 48.5, -12, -5, 16.4], [40, 48.5, 10, 18, 16.4],
  [-45, -43.8, -1, 10.8, 10.2], [-45, -12, 10.8, 12, 10.2]];
/* volumes intérieurs : x0, x1, y0, y1, z0, z1, ambiance */
const INT = [
  [2.95, 13.55, UG - .1, P - .05, -26.55, -24.95, .3], [.45, 2.05, UG - .1, P - .17, -19.05, -8.45, .3], [18.95, 27.05, UG - .1, P - .05, 7.45, 9.05, .3], [-12.05, -8.45, BL - .1, P, -12.55, -9.45, .34],
  [-11, 23, P - .1, 15.6, -37, -25, .42], [-5.8, -1.2, P - .1, 11.97, -41.4, -37.95, .4], [2.2, 6.8, P - .1, 11.97, -41.4, -37.95, .4], [10.2, 14.8, P - .1, 11.97, -41.4, -37.95, .4], [-11.2, -4.8, P - .1, 22.1, -23.2, -17.6, .36],
  [-4, 18, P - .1, 12.3, -24, -20, .62], [-4, 18, P - .1, 12.3, -6, -2, .62], [-4, 0, P - .1, 12.3, -20, -6, .62], [14, 18, P - .1, 12.3, -20, -6, .62],
  [-4, 18, UP - .1, 15.5, -24, -20, .7], [-4, 18, UP - .1, 15.5, -6, -2, .7], [-4, 0, UP - .1, 15.5, -20, -6, .7], [14, 18, UP - .1, 15.5, -20, -6, .7],
  [-11.2, -4.8, P - .1, 16.6, -16, 9.2, .4], [18.8, 29.2, P - .1, 16.4, -23.2, 9.2, .4], [-4, 18, P - .1, 15.2, -1.2, 9.2, .44],
  [-46, -40, BL - .1, 13.3, -12, -2, .36], [40.8, 47.7, RW - .1, 15.1, -51.2, -44.8, .38], [42.8, 47.7, RW - .1, 14.7, -11.2, -5.8, .38], [40.8, 47.7, RW - .1, 15.1, 10.8, 17.2, .38]];
/* lampes cuites : x, y, z, force (souterrain : lanternes sur potence à 1,9 m du sol) */
/* lanternes murales du souterrain (dessinées avec wallLamp) : axe du mur, plan du mur, sens vers la salle, position le long du mur, hauteur, force */
const UGL = [['z', 15.5, 1, -33.5, 4.3, 1], ['z', 22.5, -1, -33.5, 4.3, 1], ['z', 15.5, 1, -28.5, 4.3, 1], ['z', 22.5, -1, -28.5, 4.3, 1],
  ['x', -27.5, 1, 14.5, 4.3, .9], ['z', 15.5, -1, -22.25, 4.3, .9], ['x', -21, 1, 12.25, 4.2, .8],
  ['z', 2.5, 1, -18.6, 4.2, .9], ['z', 2.5, 1, -9.4, 4.2, .9], ['z', 13.5, -1, -18.6, 4.2, .9], ['z', 13.5, -1, -7.4, 4.2, .9],
  ['z', 5, 1, -3.5, 4.2, .9], ['z', -1, 1, 1.6, 4.2, .9], ['z', -1, 1, 6.4, 4.2, .9], ['z', 17, -1, 5, 4.2, .9], ['x', -.5, 1, 2, 4.2, .8], ['x', -.5, 1, 14, 4.2, .8], ['x', 3.75, -1, 7, 4.2, .8], ['x', 4.25, 1, 11, 4.2, .8],
  ['x', 9, -1, 17.5, 4.2, .9], ['x', 3, -1, 22, 4.2, .9], ['x', 3, -1, 28, 4.2, .9], ['x', 3, -1, 34, 4.2, .9], ['x', 3, -1, 40, 4.2, .9], ['x', 3, -1, 45.5, 5.4, .9]];
/* lampes cuites du souterrain : x, y, z, force (lanternes murales + lanternes de la crypte sur potence de colonne + lanterne pendue sous la voûte de la citerne) */
const LAMPS = UGL.map(l => (l[0] === 'x' ? [l[3], l[4], l[1] + l[2] * .34, l[5]] : [l[1] + l[2] * .34, l[4], l[3], l[5]])).concat([[19.62, 4.3, -33.2, .6], [18.38, 4.3, -28.8, .6], [7, 4.6, -13, .8]]);
/* lampes des intérieurs du rez et des étages (lanternes, lampes de campagne) */
const LAMPI = [[-1.2, 11.9, -31.25, .6], [7.2, 11.9, -31.25, .6], [17.4, 11.9, -31.25, .6], [18.6, 11.1, -34.2, .4], [18.6, 11.1, -28, .4], [-8.6, 11.4, -31.6, .5],
  [8.2, 7.42, -25.4, .8], [12.8, 4.78, -25.4, .8], [.84, 6.9, -13, .7], [.84, 5, -9.5, .7], [21, 6.0, 8.66, .7], [25, 9.1, 8.86, .7], [-10.6, 9.37, -9.74, .6],
  [-8, 10.3, -12.26, .6], [-8.4, 10.4, -14, .6], [-10.3, 10.5, 8.86, .6], [-8.4, 10.4, 3, .5], [-10.86, 12.5, -5.2, .6], [-8, 15, -13.3, .6], [-8, 15, 3.8, .6], [-7, 15, -5.7, .5],
  [-3.6, 10.6, 8.86, .6], [17.4, 10.6, 8.86, .6], [1.15, 12.2, 3.6, .6], [6.65, 12.2, 3.6, .6], [12.15, 12.2, 3.6, .6], [12.15, 11.4, 5.2, .6],
  [24, 14.2, -18.2, .6], [24, 14.4, -14, .6], [19.14, 14.5, -13.2, .5], [19.14, 10.5, -15.6, .5], [24, 11, -9.2, .6], [23.6, 11.1, .4, .7], [20.5, 11.2, -3.6, .6], [28.6, 9.6, 1, .7],
  [25.2, 14.6, -9, .45], [25.2, 14.6, -1, .45], [25.2, 14.6, 6, .45], [20.46, 14.5, -7.6, .5], [20.46, 14.5, 3.2, .5],
  [-42, 9.05, -8.26, .6], [-41.9, 9.05, -5.74, .6], [-42.8, 9.2, -10.5, .6], [-42.8, 9.2, -3.5, .6],
  [-10.86, 12.92, -22.65, .6], [-10.65, 14.8, -17.94, .5], [-7.5, 10.5, -17.94, .6], [-5.14, 10.5, -22.65, .6], [-8, 16.5, -17.94, .5], [-8.4, 17.6, -20.4, .5],
  [44.3, 13.8, -48, .6], [45.3, 13.6, -8.5, .6], [44.3, 13.8, 14, .6]];

let lastLayout = null;
export function buildPierrevive(Kit) { if (lastLayout) return lastLayout; const g = pierreviveSteps(Kit); let r; while (!(r = g.next()).done); return r.value; }

export function* pierreviveSteps(Kit) {
  const k = new Kit('pierrevive', S, 5311); k.chunk = 56; k.limit('concrete');   /* cellules de 56 m : 25 appels de dessin de moins par vue, même coût GPU */
  for (const [a, b, c, d] of [[-S - 1.2, S + 1.2, -S - 1.2, -S], [-S - 1.2, S + 1.2, S, S + 1.2], [-S - 1.2, -S, -S, S], [S, S + 1.2, -S, S]]) { const q = k.col(a, b, 17.9, 64, c, d); q.mm = 0; }
  const H = new Float32Array(N * N), A0 = new Float32Array(N * N), A1 = new Float32Array(N * N), MAT = new Uint8Array(N * N), WM = new Uint8Array(N * N), FL = new Uint8Array(N * N);
  const X = i => -S + (i + .5) * G, Ic = v => clamp(Math.floor((v + S) / G), 0, N - 1), cAt = (x, z) => Ic(z) * N + Ic(x);
  const fill = (x0, x1, z0, z1, f) => { const a = Math.round((x0 + S) / G), b = Math.round((x1 + S) / G), c = Math.round((z0 + S) / G), d = Math.round((z1 + S) / G); for (let j = Math.max(0, c); j < Math.min(N, d); j++) for (let i = Math.max(0, a); i < Math.min(N, b); i++) f(j * N + i, i, j); };
  const zone = (x0, x1, z0, z1, h, m, w) => fill(x0, x1, z0, z1, c => { H[c] = h; MAT[c] = m; WM[c] = w; FL[c] = 0; A0[c] = A1[c] = 0; });
  const cave = (x0, x1, z0, z1, y0, y1) => fill(x0, x1, z0, z1, c => { A0[c] = y0; A1[c] = y1; });

  /* ---------- 1. relief ---------- */
  zone(-S, S, -S, S, RK, M_ROCK, W_ROCK);                                  // colline rocheuse tout autour (bords hors d'atteinte)
  zone(-47, -12, -52, 12, BL, M_GRAV, W_DRY);                             // basse-cour
  zone(-12, 40, -54, -44, NH, M_GRASS, W_DRY);                            // oliveraie nord
  zone(-12, 48.5, -44, 12, P, M_FLAG, W_ASH);                             // plateau de l'abbaye
  zone(40, 48.5, -52, -44, P, M_FLAG, W_ASH);                             // pied de la tour nord
  zone(30, 45, -44, 10, P, M_GRASS, W_ASH);                             // jardin est, cimetière
  zone(-12, 30, -44, -38, P, M_GRAV, W_ASH);                              // allée au nord de l'église
  zone(-46.5, 48.5, 12, 24, T1, M_SOIL, W_DRY);                             // vignes
  zone(-46.5, 48.5, 24, 36, T2, M_SOIL, W_DRY);                             // lavandes
  zone(-36, 52, 36, 55, T3, M_GRASS, W_DRY);                          // verger, terrasse basse
  zone(48.5, 52, -4, 36, T3, M_ROCK, W_ROCK);                           // corniche sous la courtine
  zone(-55, -51, -20, S, 0, M_ROAD, W_ROCK);                              // route du ravin
  zone(-55, -36, 36, S, 0, M_ROAD, W_ROCK);                               // carrefour du poste de contrôle
  zone(-51, -45, -13, 0, BL, M_GRAV, W_ROCK);                             // palier devant la porte
  zone(-46.5, -45, 0, 12, BL, M_GRAV, W_DRY);                               // berme au pied du mur de la basse-cour
  zone(-51, -47, -52, -13, 10.2, M_ROCK, W_ROCK);                         // éperon rocheux au nord du palier
  fill(-51, -46.5, 0, 36, (c, i, j) => { const z = X(j), h = BL * clamp((36 - z) / 36, 0, 1); H[c] = h; MAT[c] = M_ROAD; WM[c] = W_ROCK; FL[c] = F_RAMP; });   // rampe
  fill(-36, 52, 55, S, c => { H[c] = 6.6; MAT[c] = M_GRASS; WM[c] = W_DRY; FL[c] = 0; });                                  // talus du bord sud
  fill(-51, -36, 52, S, c => { H[c] = 6; MAT[c] = M_ROCK; WM[c] = W_ROCK; FL[c] = 0; });                                   // talus rocheux du carrefour
  /* courtine et tours sur la gorge : plateformes au niveau du chemin de ronde */
  for (const r of [[45, 48.5, -44, 10], [40, 48.5, -52, -44], [42, 48.5, -12, -5], [40, 48.5, 10, 18]]) zone(...r, RW, M_FLAG, W_ASH);
  /* vide : la gorge (est) ; bord découpé par le bruit sous la courtine (talus hors d'atteinte) */
  fill(48.6, S, -S, S, (c, i, j) => { const x = X(i), z = X(j), led = z >= -4 && z < S ? 51.8 : 48.6, bump = 1.6 * noise2(z * .21, 3.7) + .9 * noise2(z * .63, 8.1); if (x < led) return; if (x < led + bump) { H[c] = (led > 50 ? T3 : P) - .5 - (x - led) * 1.4; MAT[c] = M_ROCK; WM[c] = W_ROCK; FL[c] = 0; return; } FL[c] = F_VOID; H[c] = 0; });
  /* parterre du cloître (préau) un peu plus bas que les galeries, sentiers, terre des terrasses */
  zone(.5, 13.5, -19.5, -6.5, P - .12, M_GRASS, W_ASH);
  fill(6, 8, -19.5, -6.5, c => { MAT[c] = M_GRAV; H[c] = P - .1; }); fill(.5, 13.5, -14, -12, c => { MAT[c] = M_GRAV; H[c] = P - .1; });
  for (const [z0, z1] of [[17.5, 19], [29.5, 31], [44, 45.5]]) fill(-40, 46, z0, z1, c => { if (MAT[c] === M_SOIL || MAT[c] === M_GRASS) MAT[c] = M_GRAV; });
  /* sols intérieurs : tomettes */
  for (const r of [[-11.5, -4.5, -16, 9.5], [18.5, 29.5, -23.5, 9.5], [-4, 18, -1.5, 9.5], [-11.5, -4.5, -23.5, -17.5]]) fill(...r, c => { MAT[c] = M_TERRA; });
  fill(-11, 23, -37, -25, c => { MAT[c] = M_FLAG; });
  fill(-4, 18, -24, -2, c => { if (MAT[c] === M_FLAG) MAT[c] = M_COB; });
  fill(-6, 15, -41.4, -37, c => { MAT[c] = M_FLAG; });
  fill(-47, -39, -13, -1, c => { H[c] = BL; MAT[c] = M_COB; WM[c] = W_ASH; });                 // passage de la porte
  for (const r of [[-46, -40, -12, -9], [-46, -40, -5, -2]]) fill(...r, c => { MAT[c] = M_TERRA; });  // corps de garde
  fill(-12, -8.5, -12.5, -9.5, c => { H[c] = BL; MAT[c] = M_COB; WM[c] = W_ASH; });             // passage voûté de l'aile ouest (6 marches)
  /* chœur surélevé */
  fill(15.5, 23, -37, -25, c => { H[c] = CHO; });
  yield;

  /* ---------- 2. dessous : crypte, citerne, cellier, galerie de la poterne, trémies ---------- */
  cave(15.5, 22.5, -36.5, -25.5, UG, 6.7);                     // crypte (sous le chœur)
  cave(13.5, 15.5, -27.5, -25, UG, 5);                         // pied de l'escalier de la crypte
  cave(13.5, 15.5, -25, -19.5, UG, 5);                         // couloir crypte → nord
  cave(11, 13.5, -21, -19.5, UG, 4.6);                           // couloir → citerne
  cave(2.5, 13.5, -19.5, -6.5, UG, 6.95);                      // citerne
  cave(2, 2.5, -8.5, -6.5, UG, 4.6);                           // arcade entre le pied de l'escalier et la citerne
  fill(3.5, 12, -18, -8, (c, i) => { const x = X(i); if (x > 6 && x < 8) return; A0[c] = WF; });
  cave(5, 7, -6.5, -.5, UG, 4.6);                                // couloir citerne → cellier
  cave(-1, 17, -.5, 8.5, UG, 6.05);                            // cellier
  cave(17, 19, 7, 9, UG, 4.6);                                 // pied de l'escalier de la cuisine
  cave(17, 43, 1, 3, UG, 4.6);                                   // galerie de la poterne
  cave(43, 48.5, 1, 3, UG, 7.2);                               // montée vers la poterne
  cave(48, 48.5, 1, 3, T3, 7.2);                               // seuil de la poterne
  /* trémies à ciel ouvert (le sol descend au niveau du souterrain ; l'escalier les remplit d'un bord à l'autre, sans fente) */
  const pit = (x0, x1, z0, z1) => fill(x0, x1, z0, z1, c => { H[c] = UG; A0[c] = A1[c] = 0; MAT[c] = M_UGF; WM[c] = W_ASH; FL[c] |= F_NOFL; });
  pit(3, 13.5, -26.5, -25);                                    // escalier de la crypte (bas-côté sud)
  pit(.5, 2, -19, -8.5);                                       // escalier de la citerne (préau)
  pit(19, 27, 7.5, 9);                                         // escalier du cellier (cuisine)
  cave(.5, 2, -8.5, -6.5, UG, 6.95);
  /* dessus du souterrain (+ 35 cm, dilaté) : ce qui est dessous ne se dessine que sous terre ou près d'une trémie */
  const UGT = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, v = A1[c] > A0[c] ? A1[c] : 0; if (v > 0) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = clamp(j + b, 0, N - 1) * N + clamp(i + a, 0, N - 1); if (UGT[q] < v + .35) UGT[q] = v + .35; } }
  const spans = (c, out) => { out.length = 0; if (FL[c] & F_VOID) return out; const h = H[c]; if (A1[c] > A0[c]) { if (A0[c] > .001) out.push(0, A0[c]); if (h > A1[c] + 1e-4) out.push(A1[c], h); } else if (h > 1e-4) out.push(0, h); return out; };
  yield;

  /* ---------- 3. lumière cuite ---------- */
  const TOP = new Float32Array(N * N); for (let c = 0; c < N * N; c++) TOP[c] = FL[c] & F_VOID ? 0 : H[c];
  for (const b of BLD) fill(b[0], b[1], b[2], b[3], c => { if (TOP[c] < b[4]) TOP[c] = b[4]; });
  const SN = 56, SKY = new Float32Array(SN * SN), DIR = []; for (let a = 0; a < 8; a++) DIR.push([Math.cos(a / 8 * TAU), Math.sin(a / 8 * TAU)]);
  for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const cx = -S + (i + .5) * 2, cz = -S + (j + .5) * 2; let lo = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = cAt(cx + a * .7, cz + b * .7); if (TOP[q] < lo) lo = TOP[q]; } let occ = 0; for (const [dx, dz] of DIR) { let m = 0; for (const r of [1.6, 3, 5, 8, 12, 18]) { const q = cAt(cx + dx * r, cz + dz * r), e = (TOP[q] - lo - 1.2) / r; if (e > m) m = e; } occ += Math.min(1, Math.atan(m) / 1.2); } SKY[j * SN + i] = 1 - occ / 8; }
  const bake = (x, y, z, ny, o) => {
    const c = cAt(x, z);
    if (y < UGT[c] && (H[c] >= y + .4 || (A1[c] > A0[c] && y < A1[c] + .05))) { let r = .15, g = .15, b = .16;
      for (let i = 0; i < LAMPS.length; i++) { const l = LAMPS[i], dx = x - l[0]; if (dx > 11 || dx < -11) continue; const dz = z - l[2]; if (dz > 11 || dz < -11) continue; const dy = y - l[1], q = dx * dx + dz * dz + dy * dy * 1.3; if (q > 121) continue; const f = l[3] * 3.2 / (1 + q * .19) * (1 - q / 121); r += f * 1.04; g += f * .9; b += f * .7; }
      const m = ny < -.5 ? .88 : ny > .5 ? 1.05 : 1; o[0] = Math.min(1.45, r * m); o[1] = Math.min(1.35, g * m); o[2] = Math.min(1.2, b * m); return; }
    for (let q = 0; q < INT.length; q++) { const t = INT[q]; if (x > t[0] - .05 && x < t[1] + .05 && z > t[4] - .05 && z < t[5] + .05 && y > t[2] && y < t[3]) { const d = Math.max(0, Math.min(x - t[0], t[1] - x, z - t[4], t[5] - z)); let v = t[6] + .5 * Math.exp(-d / 2.8), wr = 0;
      for (let i = 0; i < LAMPI.length; i++) { const l = LAMPI[i], dx = x - l[0], dz = z - l[2], dy = y - l[1], qq = dx * dx + dz * dz + dy * dy; if (qq < 64) wr += l[3] * 1.6 / (1 + qq * .25) * (1 - qq / 64); }
      if (ny < -.5) v *= .8; o[0] = v * 1.01 + wr * 1.05; o[1] = v + wr * .9; o[2] = v * .96 + wr * .68; return; } }
    const si = clamp(Math.floor((x + S) / 2), 0, SN - 1), sj = clamp(Math.floor((z + S) / 2), 0, SN - 1), sk = SKY[sj * SN + si], fl = FL[c] & F_VOID ? 0 : H[c], up = clamp((y - fl) / 4.2, 0, 1); let v = (.58 + .48 * sk) + (1 - sk) * .3 * up; if (y - fl < .5 && y >= fl - .02) v *= .82 + .18 * clamp((y - fl) / .5, 0, 1); if (ny < -.5) v *= .7;
    o[0] = v * 1.02; o[1] = v * .985; o[2] = v * .93;
  };
  const PV_LOW = PV_Q.q >= 3;   /* qualités 3 et 4 : moins de facettes sur les pièces de décor qui restent affichées (lavande, roche, buissons du dehors) */
  const A = new Arch(k, bake); A.merge = new Set(['ar_dark', 'ar_cloth', 'lampA', 'lampW', 'ar_leaf']); A.under = (x, z, top) => { const c = cAt(x, z); return top <= UGT[c] && H[c] >= top + .5; };
  /* calcaire chaud du pays : enduit et pierre réchauffés */
  A.recolor = (m) => (m === 'ar_plaster' ? [1.04, .98, .88] : m === 'ar_ashlar' ? [1.06, .99, .86] : m === 'ar_rubble' ? [1.05, .97, .84] : m === 'ar_stonewall' ? [1.04, .97, .86] : m === 'ar_rock' ? [1.02, .94, .82] : null);
  /* [pierrevive] rochers des pentes : le bloc du kit (dôme à normales sphériques, teinte claire) se lisait d'en haut comme une boule blanche.
     Même appel (même tirage aléatoire), même emprise, mêmes collisions ; puis sommets cassés par un hachage de leur position (les arêtes partagées restent jointes),
     haut écrasé, facettes à normales plates, teinte plus sombre et tachée : un bloc de calcaire anguleux posé dans la pente */
  { const bo = A.boulder.bind(A), hb = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
    A.boulder = (x, z, s, o = {}) => { const n0 = k.ops.length, y = o.y || 0; bo(x, z, s, o);
      for (let i = n0; i < k.ops.length; i++) { const op = k.ops[i], g = op.g; if (op.t !== 'g' || !g || !g.index) continue; const p = g.attributes.position.a, nn = g.attributes.normal.a, cc = g.attributes.color.a, ix = g.index.a;
        for (let v = 0; v < p.length; v += 3) { const qx = Math.round(p[v] * 40), qy = Math.round(p[v + 1] * 40), qz = Math.round(p[v + 2] * 40), dy = p[v + 1] - y, t = (.56 + .16 * hb(qx + 3, qz, 1)) * (dy > s * .45 ? .72 : 1);
          if (dy > .02) { const f = .78 + .34 * hb(qx, qy, qz); p[v] = x + (p[v] - x) * f; p[v + 2] = z + (p[v + 2] - z) * f; let ny = dy * (.82 + .3 * hb(qz, qx, qy + 7)); if (ny > s * .6) ny = s * .6 + (ny - s * .6) * .3; p[v + 1] = y + ny; }
          cc[v] *= t; cc[v + 1] *= t * (dy > s * .45 ? 1.04 : .99); cc[v + 2] *= t * (dy > s * .45 ? .82 : .95); }
        nn.fill(0); for (let q = 0; q < ix.length; q += 3) { const a = ix[q] * 3, b = ix[q + 1] * 3, c = ix[q + 2] * 3, e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], fx = e1[1] * e2[2] - e1[2] * e2[1], fy = e1[2] * e2[0] - e1[0] * e2[2], fz = e1[0] * e2[1] - e1[1] * e2[0];
          for (const w of [a, b, c]) { nn[w] += fx; nn[w + 1] += fy; nn[w + 2] += fz; } }
        for (let v = 0; v < nn.length; v += 3) { const l = Math.hypot(nn[v], nn[v + 1], nn[v + 2]) || 1; nn[v] /= l; nn[v + 1] /= l; nn[v + 2] /= l; } } }; }
  /* une pièce = une suite aléatoire */
  const room = (name, f) => { const r0 = A.r; A.r = RS('pierrevive:' + name); try { f(A.r); } finally { A.r = r0; } };

  yield;
  /* ---------- 4. collisions du terrain ---------- */
  { const done = new Uint8Array(N * N), sp = [], key = c => (FL[c] & F_VOID ? 'v' : H[c] + '|' + A0[c] + '|' + A1[c]);
    for (let j = 0; j < N; j++) { if (!(j & 31)) yield; for (let i = 0; i < N; i++) { const c = j * N + i; if (done[c]) continue; const kc = key(c), same = (a, b) => a < N && b < N && !done[b * N + a] && key(b * N + a) === kc; let w = 1; while (same(i + w, j)) w++; let d = 1; g2: while (j + d < N) { for (let q = 0; q < w; q++) if (!same(i + q, j + d)) break g2; d++; } for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) done[(j + b) * N + i + a] = 1;
      spans(c, sp); for (let q = 0; q < sp.length; q += 2) { const s = k.col(-S + i * G, -S + (i + w) * G, sp[q], sp[q + 1], -S + j * G, -S + (j + d) * G, MAT[c] === M_GRASS || MAT[c] === M_SOIL ? 'dirt' : 'concrete'); s.mm = 0; s.occ = 1; } } } }
  const sol = (x0, x1, y0, y1, z0, z1, surf = 'concrete') => { const s = k.col(Math.min(x0, x1), Math.max(x0, x1), y0, y1, Math.min(z0, z1), Math.max(z0, z1), surf); s.mm = 1; return s; };

  yield;
  /* ---------- 5. parements du terrain : soutènements, falaises, parois du souterrain ---------- */
  const WSH = [['ar_ashlar', { rough: .008, du: 1.2, dy: .5, tone: .96, rgb: [1.03, .99, .9] }], ['ar_stonewall', { rough: .05, du: .8, dy: .45, tone: .98, rgb: [1.02, .97, .88] }], ['ar_rock', { rough: .12, du: .8, dy: .3, tone: .9, rgb: [1.0, .92, .8], strata: .32 }], ['ar_rubble', { rough: .03, du: .9, dy: .5, tone: .9, rgb: [1, .96, .88] }]];
  const ROCKF = [];   /* parois de roche du dehors : dessinées plus loin en bancs (voir « roche litée ») */
  { const sa = [], sb = [], sub = (a, b, out) => { out.length = 0; for (let p = 0; p < a.length; p += 2) { let segs = [[a[p], a[p + 1]]]; for (let q = 0; q < b.length; q += 2) { const nx = []; for (const [u, v] of segs) { if (b[q + 1] <= u || b[q] >= v) { nx.push([u, v]); continue; } if (b[q] > u) nx.push([u, b[q]]); if (b[q + 1] < v) nx.push([b[q + 1], v]); } segs = nx; } for (const [u, v] of segs) if (v - u > .02) out.push(u, v); } return out; };
    const expo = (c, n, out) => { spans(c, sa); if (n < 0) return (out.length = 0, out); spans(n, sb); return sub(sa, sb, out); };
    const e1 = [], e2 = [], wk = c => WM[c] + '|' + (A1[c] > A0[c] ? 1 : 0), caps = [];
    for (const ax of ['x', 'z']) for (const s of [-1, 1]) for (let l = 0; l < N; l++) { if (!(l & 15)) yield; let m = 0;
      const cc = u => (ax === 'x' ? l * N + u : u * N + l), nb = u => { const q = l + s; if (q < 0 || q >= N) return -1; return ax === 'x' ? q * N + u : u * N + q; };
      while (m < N) { const n0 = nb(m); if (n0 < 0) { m++; continue; } expo(cc(m), n0, e1); if (!e1.length || (FL[cc(m)] & F_RAMP)) { m++; continue; } let t = m + 1; while (t < N) { const n2 = nb(t); if (n2 < 0 || (FL[cc(t)] & F_RAMP) || wk(cc(t)) !== wk(cc(m))) break; expo(cc(t), n2, e2); if (e2.length !== e1.length || e2.some((v, q) => Math.abs(v - e1[q]) > 1e-4)) break; t++; }
        const u0 = -S + m * G, u1 = -S + t * G, w = -S + (l + (s > 0 ? 1 : 0)) * G, c = cc(m), ugw = A1[c] > A0[c] || A1[nb(m)] > A0[nb(m)], sh = WSH[ugw && WM[c] === W_ASH ? 0 : WM[c]];
        const rmp = (FL[nb(m)] & F_RAMP) ? .3 : 0; for (let q = 0; q < e1.length; q += 2) { const lo = e1[q] - rmp, hi = e1[q + 1]; if (hi - lo < .015) continue; if (sh[0] === 'ar_rock' && !ugw) ROCKF.push([ax, w, s, u0, u1, lo, hi, FL[nb(m)] & (F_VOID | F_RAMP | F_NOFL) ? 0 : 1]); else A.sheet(sh[0], ax, w, s, u0, u1, lo, hi, ugw ? { ...sh[1], tone: sh[1].tone * .92 } : sh[1]);
          if (!ugw && !rmp && q === e1.length - 2 && sh[1].rough <= .1 && Math.abs(hi - H[c]) < .01 && !(FL[c] & (F_NOFL | F_RAMP)) && hi - lo > .1) caps.push([ax, s, u0, u1, w, hi, sh[1].rough + .014]); }
        m = t; } }
    /* pierre de chaperon au sommet des soutènements : le parement rugueux (±rough) laissait une fente entre le bord du sol et le haut du mur */
    A.begin('ar_ashlar'); for (const [ax, s, u0, u1, w, y, wd] of caps) { const wa = Math.min(w - s * .01, w + s * wd), wb = Math.max(w - s * .01, w + s * wd), t = .84 + .12 * noise2(u0 * .7, w * .7); A.tint(t, t * .97, t * .91);
      if (ax === 'x') A.box(u0, u1, y - .045, y + .004, wa, wb); else A.box(wa, wb, y - .045, y + .004, u0, u1); } A.end(); }
  /* rampe : flancs taillés en pente (le dessus suit la rampe) */
  { const rampH = z => BL * clamp((36 - z) / 36, 0, 1);
    A.sheet('ar_stonewall', 'z', -51, -1, 0, 36, 0, BL, { ...WSH[1][1], top: rampH }); }

  yield;
  /* ---------- 6. sols et plafonds du terrain ---------- */
  { const T = 8, bins = new Map(), bin = (key, m, h, i, j, ex) => { let b = bins.get(key); if (!b) bins.set(key, b = { m, h, cells: [], ...ex }); b.cells.push(i, j); };
    const MN = ['ar_pvgrass', 'ar_ashlar', 'ar_pvgravel', 'ar_rock', 'ar_pvsoil', 'ar_pvgravel', 'ar_ashlar', 'ar_ashlar', 'ar_pvwater', 'ar_cobble'], GRV = new Set(['ar_pvgrass', 'ar_pvgravel', 'ar_pvsoil']);   /* sols peints par la carte (herbe sèche, terre des terrasses, gravier) ; l'eau de la citerne a son matériau */
    const TN = [[.8, .76, .52], [1.02, .97, .86], [1.3, 1.2, 1.02], [.92, .84, .72], [.86, .66, .5], [.8, .74, .64], [1.06, .6, .44], [.84, .8, .74], [1.3, 1.62, 1.5], [.96, .9, .8]];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, ti = Math.floor(i * G / T), tj = Math.floor(j * G / T); if (FL[c] & (F_VOID | F_RAMP)) continue;
      const top = H[c]; if (!(FL[c] & F_NOFL) || top > UG + .01) { const mt = MAT[c]; bin(mt + '|' + top + '|' + ti + '|' + tj, MN[mt], top > .01 ? top : .014, i, j, { mt }); }
      if (A1[c] > A0[c]) { const wt = Math.abs(A0[c] - WF) < .001;   /* A0 est en Float32 : 2,12 n'y vaut pas exactement WF (l'eau de la citerne était dessinée en dallage) */ bin((wt ? 'w|' : 'u|') + A0[c] + '|' + ti + '|' + tj, wt ? 'ar_pvwater' : 'ar_ashlar', wt ? WAT : A0[c], i, j, { mt: wt ? M_WATER : M_UGF, ug: 1 }); bin('c|' + A1[c] + '|' + ti + '|' + tj, 'ar_ashlar', A1[c], i, j, { ceil: 1 }); } }
    let nB = 0; for (const b of bins.values()) { if (!(++nB & 7)) yield; A.begin(b.m); const y = b.h, gr = GRV.has(b.m) && !b.ceil, W = (x, z) => { if (!gr) return y; const vi = Math.round((x + S) / G), vj = Math.round((z + S) / G); /* relief du gravier nul au bord d'une autre case : pas de fente au-dessus des murs de terrasse */ for (let b2 = vj - 1; b2 <= vj; b2++) for (let a2 = vi - 1; a2 <= vi; a2++) { if (a2 < 0 || b2 < 0 || a2 >= N || b2 >= N) return y; const c2 = b2 * N + a2; if ((FL[c2] & (F_VOID | F_RAMP)) || Math.abs(H[c2] - y) > .02 || !GRV.has(MN[MAT[c2]])) return y; } return y + .05 * noise2(x * .35, z * .35); }, seen = new Set(); for (let q = 0; q < b.cells.length; q += 2) seen.add(b.cells[q + 1] * N + b.cells[q]);
      for (let q = 0; q < b.cells.length; q += 2) { const ci = b.cells[q], cj = b.cells[q + 1], id = cj * N + ci; if (!seen.has(id)) continue; let sz = 1; if (b.mt !== M_WATER) for (const m of [8, 4, 2]) { if (ci % m || cj % m) continue; let all = true; for (let b2 = 0; b2 < m && all; b2++) for (let a2 = 0; a2 < m; a2++) if (!seen.has(id + b2 * N + a2)) { all = false; break; } if (all) { sz = m; break; } } for (let b2 = 0; b2 < sz; b2++) for (let a2 = 0; a2 < sz; a2++) seen.delete(id + b2 * N + a2);
        const x0 = -S + ci * G, z0 = -S + cj * G, x1 = x0 + sz * G, z1 = z0 + sz * G, nz = noise2(x0 * .23, z0 * .23), tn = b.ceil ? [.66, .64, .6] : TN[b.mt], t = b.ceil ? 1 : b.mt === M_TERRA ? ((Math.floor(x0 / .5) + Math.floor(z0 / .5)) & 1 ? .9 : 1.02) * (.92 + .1 * nz) : .86 + .2 * nz;
        let gc = tn; if (b.mt === M_GRASS) { const d = noise2(x0 * .11 + 4, z0 * .11); gc = [tn[0] * (.9 + .25 * d), tn[1] * (.95 + .12 * d), tn[2] * (.8 + .3 * d)]; } A.tint(t * gc[0], t * gc[1], t * gc[2]);
        if (b.ceil) A.quad(x0, W(x0, z0), z0, x1, W(x1, z0), z0, x1, W(x1, z1), z1, x0, W(x0, z1), z1); else A.quad(x0, W(x0, z1), z1, x1, W(x1, z1), z1, x1, W(x1, z0), z0, x0, W(x0, z0), z0); } A.end(); } }
  /* rampe : surface lisse, ornières, bordures */
  { A.begin('ar_pvgravel'); const rampH = z => BL * clamp((36 - z) / 36, 0, 1); for (let z = 0; z < 36; z += 1) for (let x = -51; x < -46.55; x += .5) { const t = .82 + .14 * noise2(x * .5, z * .3), rut = Math.abs(x + .25 + 49.7) < .3 || Math.abs(x + .25 + 47.8) < .3 ? .8 : 1; A.tint(t * rut * 1.22, t * rut * 1.13, t * rut * .97); A.quad(x, rampH(z + 1) + .012, z + 1, x + .5, rampH(z + 1) + .012, z + 1, x + .5, rampH(z) + .012, z, x, rampH(z) + .012, z); } A.end(); }
  yield;

  /* ---------- 7. outils de construction ---------- */
  const QO = (a, b, c, d, nx, ny, nz) => { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0) A.quad(...a, ...d, ...c, ...b); else A.quad(...a, ...b, ...c, ...d); };
  const P3 = (ax, u, y, w) => (ax === 'x' ? [u, y, w] : [w, y, u]);
  const NU = (ax, s) => (ax === 'x' ? [s, 0, 0] : [0, 0, s]), NW = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  const STONE = [1.03, .97, .86];
  const colW = (ax, u0, u1, y0, y1, w0, w1) => { if (y0 < 17.8 && y1 > 17.95) { colW(ax, u0, u1, y0, 17.85, w0, w1); colW(ax, u0, u1, 17.85, y1, w0, w1); return; } ax === 'x' ? sol(u0, u1, y0, y1, w0, w1) : sol(w0, w1, y0, y1, u0, u1); };
  const shO = (m, o) => m === 'ar_plaster' ? { rough: .006, du: 2.2, dy: 1.6, tone: o.pt ?? .97, rgb: [1.03, .99, .92] } : m === 'ar_ashlar' ? { rough: .01, du: 1, dy: .5, tone: o.tone ?? 1, rgb: STONE } : { rough: .03, du: .8, dy: .5, tone: o.tone ?? .97, rgb: STONE };
  /* parement percé, découpé en bandes horizontales aux appuis et aux linteaux des baies : A.sheet taille des rangs entiers, une baie dont l'appui
     ou le linteau tombe au milieu d'un rang laissait une fente entre le parement et le tableau. Chaque bande déborde de 1,8 cm sous la suivante
     (même position, même teinte : pas de jour entre deux bandes). */
  /* arc d'une baie : 13 points (12 cordes) ; l'écoinçon du parement, l'intrados et le relief partagent exactement ces sommets */
  const archPts = h => { const mid = (h.a + h.b) / 2, hw = (h.b - h.a) / 2, rs = h.y1 - h.spring, R = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI; R.push([mid - Math.cos(t) * hw, h.spring + Math.sin(t) * rs]); } return R; };
  /* relief du parement, même calcul que A.sheet (même bruit, même rampe de 35 cm aux bouts du mur) */
  const reliefW = (c, s, rough, u0, u1) => (u, y) => { const n = noise2(u * 1.7 + c * .7, y * 1.9 + c * .3) - .5, q = noise2(u * 5.3 - c, y * 5.9 + c) - .5, f = clamp(Math.min(u - u0, u1 - u) / .35, 0, 1); let d = n * rough * 1.4 + q * rough * .6; d = d * f + Math.max(d, .006) * (1 - f); return c + s * d; };
  /* baie cintrée : A.sheet la découpait par bandes de 6 cm (bord en escalier, dents de 3 cm visibles à hauteur d'yeux) ; le parement est
     maintenant percé d'un rectangle et les deux écoinçons sont dessinés ici, bord exactement sur les cordes de l'intrados, débord de 1,8 cm
     sous le parement voisin (comme les bandes de A.sheet entre elles), même relief, même teinte par sommet */
  const sheetH = (m, ax, c, s, u0, u1, y0, y1, o) => { const hs = o.holes || [], hr = hs.map(h => h.spring === undefined ? h : { a: h.a, b: h.b, y0: h.y0, y1: h.y1 }), cut = [y0];
    for (const h of hs) { if (h.y0 > y0 + .02 && h.y0 < y1 - .02) cut.push(h.y0); if (h.y1 > y0 + .02 && h.y1 < y1 - .02) cut.push(h.y1); }
    cut.sort((p, q) => p - q); const ys = []; for (const v of cut) if (!ys.length || v - ys[ys.length - 1] > .02) ys.push(v); if (y1 - ys[ys.length - 1] > .02) ys.push(y1); else ys[ys.length - 1] = y1;
    for (let i = 0; i < ys.length - 1; i++) { const e0 = ys[i], e1 = ys[i + 1]; A.sheet(m, ax, c, s, u0, u1, e0, i < ys.length - 2 ? e1 + .018 : e1, { ...o, holes: hr.filter(h => h.y1 > e0 && h.y0 < e1) }); }
    const W = reliefW(c, s, o.rough ?? .03, u0, u1), base = o.tone ?? 1, rgb = o.rgb || [1.01, 1, .985], e = .018, nn = NW(ax, s);
    const quad = p => { let cu = 0, cy = 0; for (const [u, y] of p) { cu += u / 4; cy += y / 4; } const tn = base * (.93 + .14 * noise2(cu * .6 + c, cy * .8)); A.tint(tn * rgb[0], tn * rgb[1], tn * rgb[2]); QO(...p.map(([u, y]) => P3(ax, u, y, W(u, y))), ...nn); };
    for (const h of hs) { if (h.spring === undefined) continue; const C = archPts(h); A.begin(m);
      for (let i = 0; i < 12; i++) { const [ua, ya] = C[i], [ub, yb] = C[i + 1];
        if (i < 3) quad([[ua, ya], [ub, yb], [h.a - e, yb], [h.a - e, ya]]); else if (i >= 9) quad([[ua, ya], [ub, yb], [h.b + e, yb], [h.b + e, ya]]); else quad([[ua, ya], [ub, yb], [ub, h.y1 + e], [ua, h.y1 + e]]); }
      quad([C[3], [h.a - e, C[3][1]], [h.a - e, h.y1 + e], [C[3][0], h.y1 + e]]); quad([C[9], [C[9][0], h.y1 + e], [h.b + e, h.y1 + e], [h.b + e, C[9][1]]]); A.end(); } };
  /* mur ruiné (A.parapet cassé) : la collision suit le dessus dessiné marche par marche, jamais au-dessus de la pierre (pas de mur invisible dans une brèche) */
  /* dessous du chaperon bombé : le kit laisse ouvert le débord de 3,5 cm ; vu d'en bas on voyait l'intérieur du bombé */
  const capU = (ax, c, u0, u1, t, top, m = 'ar_ashlar') => { const e = t / 2 + .035, n = Math.max(1, Math.round((u1 - u0) / .95)); A.begin(m); A.tint(.6, .58, .54);
    for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, ya = top(a) - .002, yb = top(b) - .002;
      for (const [w0, w1] of [[c - e, c - t / 2 + .004], [c + t / 2 - .004, c + e]]) { let v = [P3(ax, a, ya, w0), P3(ax, b, yb, w0), P3(ax, b, yb, w1), P3(ax, a, ya, w1)]; if (ax === 'z') v = v.reverse(); A.quad(...v.flat()); } } A.end(); };
  /* merlons taillés d'équerre : fût de moellons, couvertine de pierre de taille débordante à larmier, dessus en bâtière basse (le kit les arrondit en miche de pain) */
  const par = (ax, c, u0, u1, y, h, t, o = {}) => { const merl = o.merlon || 0; A.parapet(ax, c, u0, u1, y, h, t, merl ? { ...o, merlon: 0 } : o); capU(ax, c, u0, u1, t, () => y + h, o.cap || 'ar_ashlar');
    if (!merl) return; const gapW = o.gap ?? merl * .62, mH = o.merlonH ?? .72, wa = c - t / 2 + .02, wb = c + t / 2 - .02, y0 = y + h, yc = y0 + mH - .17, us = []; for (let u = u0 + gapW / 2; u + merl <= u1; u += merl + gapW) us.push(u);
    const B = (a, b, ya, yb, w0, w1) => (ax === 'x' ? A.box(a, b, ya, yb, w0, w1) : A.box(w0, w1, ya, yb, a, b)), V = (u, yy, w) => P3(ax, u, yy, w);
    A.begin(o.m || 'ar_rubble'); for (const u of us) { A.stoneTint(.84, 1.0); B(u, u + merl, y0, yc, wa, wb); } A.end();
    A.begin(o.cap || 'ar_ashlar'); for (const u of us) { A.stoneTint(.9, 1.06); const a = u - .045, b = u + merl + .045, w0 = wa - .055, w1 = wb + .055, y1 = yc + .1, yt = y0 + mH, wm = (w0 + w1) / 2; B(a, b, yc, y1, w0, w1);
      const p = [V(a, y1, w0), V(b, y1, w0), V(b, yt, wm), V(a, yt, wm)], q = [V(b, y1, w1), V(a, y1, w1), V(a, yt, wm), V(b, yt, wm)]; for (const Q of [p, q]) { const e1 = [Q[1][0] - Q[0][0], Q[1][1] - Q[0][1], Q[1][2] - Q[0][2]], e2 = [Q[3][0] - Q[0][0], Q[3][1] - Q[0][1], Q[3][2] - Q[0][2]], ny = e1[2] * e2[0] - e1[0] * e2[2]; A.quad(...(ny >= 0 ? Q : [...Q].reverse()).flat()); }
      for (const [uu, sg] of [[a, -1], [b, 1]]) { const T = [V(uu, y1, w0), V(uu, y1, w1), V(uu, yt, wm)], e1 = [T[1][0] - T[0][0], T[1][1] - T[0][1], T[1][2] - T[0][2]], e2 = [T[2][0] - T[0][0], T[2][1] - T[0][1], T[2][2] - T[0][2]], n = [e1[1] * e2[2] - e1[2] * e2[1], 0, e1[0] * e2[1] - e1[1] * e2[0]], d = (ax === 'x' ? n[0] : n[2]) * sg; d >= 0 ? A.tri(...T[0], ...T[1], ...T[2]) : A.tri(...T[0], ...T[2], ...T[1]); } }
    A.end(); if (o.col !== false) for (const u of us) A.wcol(ax, u, u + merl, y0, y0 + mH, c - t / 2, c + t / 2, o.surface || 'concrete'); };
  const ruinPar = (ax, c, u0, u1, y, h, t, o = {}) => { A.parapet(ax, c, u0, u1, y, h, t, { ...o, col: false });
    /* bouts du chaperon bombé fermés (le kit les laisse ouverts : on voyait l'intérieur du bombé depuis la brèche) */
    { const e = t / 2 + .035, hh = .075, P3e = (u, w, yy) => (ax === 'x' ? [u, yy, w] : [w, yy, u]), sd0 = c * 1.3 + u0, tp = (u) => y + h - (noise2(u * .55 + sd0, 3.1) ** 2) * h * .9 - noise2(u * 2.6, sd0) * .12; A.begin(o.cap || 'ar_ashlar'); A.tint(.9);
      for (const [u, dir] of [[u0, -1], [u1, 1]]) { const ty = tp(u), cpt = P3e(u, c, ty); for (let q = 0; q < 6; q++) { const f0 = Math.PI * q / 6, f1 = Math.PI * (q + 1) / 6, p = P3e(u, c + Math.cos(f0) * e, ty + Math.sin(f0) * hh), r2 = P3e(u, c + Math.cos(f1) * e, ty + Math.sin(f1) * hh), e1 = [p[0] - cpt[0], p[1] - cpt[1], p[2] - cpt[2]], e2 = [r2[0] - cpt[0], r2[1] - cpt[1], r2[2] - cpt[2]], nu = ax === 'x' ? e1[1] * e2[2] - e1[2] * e2[1] : e1[0] * e2[1] - e1[1] * e2[0]; if (nu * dir * (ax === 'x' ? 1 : -1) >= 0) A.tri(...cpt, ...p, ...r2); else A.tri(...cpt, ...r2, ...p); } }
      A.end(); capU(ax, c, u0, u1, t, tp, o.cap || 'ar_ashlar'); }
    const n = Math.max(1, Math.round((u1 - u0) / .95)), seed = c * 1.3 + u0, top = (u) => y + h - (noise2(u * .55 + seed, 3.1) ** 2) * h * .9 - noise2(u * 2.6, seed) * .12;
    let run = null; const clip = () => { if (run) { if (run[0] <= u0 + 1e-6) run[0] -= .06; if (run[1] >= u1 - 1e-6) run[1] += .06; /* aux angles, les gênes se recouvrent : pas de joint */ const s = ax === 'x' ? k.col(run[0], run[1], y + 1.05, run[2] + 5, c - t / 2, c + t / 2) : k.col(c - t / 2, c + t / 2, y + 1.05, run[2] + 5, run[0], run[1]); s.mm = 0; s.mvo = 1; run = null; } };
    for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, ta = top(a), tb = top(b), m = Math.max(1, Math.round((b - a) / .3));
      for (let j = 0; j < m; j++) { const q = Math.min(ta + (tb - ta) * j / m, ta + (tb - ta) * (j + 1) / m), v0 = a + (b - a) * j / m, v1 = a + (b - a) * (j + 1) / m; if (q - y > .05) colW(ax, v0, v1, y, q, c - t / 2, c + t / 2);
        /* ruine haute : pas de perchoir sur la tête du mur ; une seule gêne de mouvement seul par tronçon (pas de joint entre gênes) */
        if (q - y > 1.05) { if (run) { run[1] = v1; run[2] = Math.max(run[2], q); } else run = [v0, v1, q]; } else clip(); } } clip(); };
  /* mur épais percé, toujours fermé : deux parements (ax 'x' : plans z = c0 et z = c1), tableaux des baies, dessus et bouts ; collisions découpées
     autour des baies (aucune boîte retournée : une baie est rognée à la hauteur du mur). holes : [{a, b, y0, y1, sp, g, leaf}] (sp = naissance d'arc). */
  const wall = (ax, c0, c1, a, b, y0, y1, holes = [], o = {}) => {
    const hs = []; for (const h of holes) { const ha = Math.max(a + .04, h.a), hb = Math.min(b - .04, h.b), hy0 = Math.max(y0, h.y0), hy1 = Math.min(y1 - .06, h.y1); if (hb - ha < .1 || hy1 - hy0 < .1) continue; hs.push({ a: ha, b: hb, y0: hy0, y1: hy1, spring: h.sp !== undefined ? clamp(h.sp, hy0, hy1 - .05) : undefined, g: h.g, leaf: h.leaf, lw: h.lw }); }
    const m0 = o.m0 || o.m || 'ar_rubble', m1 = o.m1 || o.m || 'ar_rubble';
    for (const s of (o.faces || [-1, 1])) { const m = s < 0 ? m0 : m1; sheetH(m, ax, s < 0 ? c0 : c1, s, a, b, o.fy0 ?? y0, y1, { ...shO(m, o), holes: hs }); }
    /* intrados : les 12 cordes de l'écoinçon (sheetH), bords posés sur le relief de chaque parement : arête fermée, sans dent ni pointillé */
    const fW = [-1, 1].map(s => (o.faces || [-1, 1]).includes(s) ? reliefW(s < 0 ? c0 : c1, s, shO(s < 0 ? m0 : m1, o).rough, a, b) : () => (s < 0 ? c0 : c1));
    A.begin('ar_ashlar'); A.tint(.9, .86, .79);
    for (const h of hs) { const top = h.spring !== undefined ? h.spring : h.y1;
      for (const [u, sg] of [[h.a, 1], [h.b, -1]]) { let lo = h.y0, hi = top; for (const h2 of hs) if (h2 !== h && Math.abs((sg > 0 ? h2.b : h2.a) - u) < .002) { if (h2.y0 > h.y0) hi = Math.min(hi, h2.y0); else hi = lo; } if (hi - lo > .005) QO(P3(ax, u, lo, c0), P3(ax, u, lo, c1), P3(ax, u, hi, c1), P3(ax, u, hi, c0), ...NU(ax, sg)); }
      if (h.y0 > y0 + .02) QO(P3(ax, h.a, h.y0, c0), P3(ax, h.b, h.y0, c0), P3(ax, h.b, h.y0, c1), P3(ax, h.a, h.y0, c1), 0, 1, 0);
      if (h.spring === undefined) QO(P3(ax, h.a, h.y1, c0), P3(ax, h.b, h.y1, c0), P3(ax, h.b, h.y1, c1), P3(ax, h.a, h.y1, c1), 0, -1, 0);
      else { const C = archPts(h), [W0, W1] = fW; for (let i = 0; i < 12; i++) { const [u0, v0] = C[i], [u1, v1] = C[i + 1], tm = (i + .5) / 12 * Math.PI; QO(P3(ax, u0, v0, W0(u0, v0)), P3(ax, u1, v1, W0(u1, v1)), P3(ax, u1, v1, W1(u1, v1)), P3(ax, u0, v0, W1(u0, v0)), ...(ax === 'x' ? [Math.cos(tm), -Math.sin(tm), 0] : [0, -Math.sin(tm), Math.cos(tm)])); } } }
    if (o.cap !== false) QO(P3(ax, a, y1, c0), P3(ax, b, y1, c0), P3(ax, b, y1, c1), P3(ax, a, y1, c1), 0, 1, 0);
    if (o.endA) QO(P3(ax, a, y0, c0), P3(ax, a, y0, c1), P3(ax, a, y1, c1), P3(ax, a, y1, c0), ...NU(ax, -1));
    if (o.endB) QO(P3(ax, b, y0, c0), P3(ax, b, y0, c1), P3(ax, b, y1, c1), P3(ax, b, y1, c0), ...NU(ax, 1));
    A.end();
    for (const h of hs) { if (h.g) pane(ax, (c0 + c1) / 2, h, h.g); if (h.leaf) for (const s of (h.leaf === 2 ? [-1, 1] : [h.leaf])) leaves(ax, s < 0 ? c0 : c1, s, h, a, b); }
    if (o.col !== false) { const cuts = [a, b], cb = []; for (const h of hs) cuts.push(h.a, h.b); cuts.sort((p, q) => p - q);
      for (let i = 0; i < cuts.length - 1; i++) { const u0 = cuts[i], u1 = cuts[i + 1]; if (u1 - u0 < .01) continue; const um = (u0 + u1) / 2; let segs = [[y0, y1]];
        for (const h of hs) { if (um <= h.a || um >= h.b) continue; const ht = h.g ? h.y1 : h.spring !== undefined ? h.spring + .62 * (h.y1 - h.spring) : h.y1, nx = []; for (const [p, q] of segs) { if (ht <= p || h.y0 >= q) { nx.push([p, q]); continue; } if (h.y0 > p) nx.push([p, h.y0]); if (ht < q) nx.push([ht, q]); } segs = nx; }
        for (const [p, q] of segs) if (q - p > .02) cb.push([u0, u1, p, q]); }
      /* boîtes voisines de même hauteur fusionnées : pas de joint inutile dans la tête d'une arcade ou sous un bahut */
      const mg = []; for (const bx of cb) { const l = mg.find(e => Math.abs(e[1] - bx[0]) < 1e-6 && Math.abs(e[2] - bx[2]) < 1e-6 && Math.abs(e[3] - bx[3]) < 1e-6); if (l) l[1] = bx[1]; else mg.push(bx.slice()); }
      for (const [u0, u1, p, q] of mg) colW(ax, u0, u1, p, q, c0, c1);
      /* baie vitrée : la vitre arrête le joueur (la vue et les balles passent, comme le verre dessiné) ; on ne monte plus dans l'embrasure */
      const wa = Math.min(c0, c1), wb = Math.max(c0, c1); const LV = [UG, P, CHO, UP, RW, BL, T2, T3, NH, BELL], win = h => !h.leaf && h.b - h.a > .4 && h.y0 - y0 >= .9 && LV.every(l => Math.abs(h.y0 - l) > .05) && (h.b - h.a <= 1.3 || h.y0 >= BELL + 1);   /* fenêtre ouverte (pas une porte d'étage ni une arcade) */
      for (const h of hs) if ((h.g || win(h)) && h.b - h.a > .4 && h.y1 - h.y0 > .4) { const e = .16, s = ax === 'x' ? k.col(h.a + e, h.b - e, h.y0 + e, h.y1 - e, wa, wb) : k.col(wa, wb, h.y0 + e, h.y1 - e, h.a + e, h.b - e); s.mm = 0; s.mvo = 1; } }   /* 16 cm des bords : pas de joint avec le mur ; le joueur (76 cm) ne passe pas */
  };
  /* vitrail (couleurs franches, plombs) ou vitre claire, au milieu de l'épaisseur du mur, deux faces ; la lumière cuite l'ignore */
  const GLASS = [[2.4, 5, 15], [15, 2.6, 2.2], [16, 10.5, 2.6], [3.2, 11, 5], [9.5, 3.4, 13], [13, 12.5, 9.5], [2.4, 5, 15], [16, 6.5, 2.4], [11, 13, 6]];
  const pane = (ax, cm, h, kind) => { const bk = A.bake; A.bake = null; const r = A.r, top = h.spring !== undefined ? h.spring : h.y1, mid = (h.a + h.b) / 2, hw = (h.b - h.a) / 2, rs = h.y1 - (h.spring ?? h.y1), nu = Math.max(2, Math.round((h.b - h.a) / .3)), cols = [];
    const rows = []; { const nv = Math.max(1, Math.round((top - h.y0) / .34)); for (let j = 0; j < nv; j++) rows.push([h.y0 + (top - h.y0) * j / nv, h.y0 + (top - h.y0) * (j + 1) / nv, hw, hw]); if (rs > .05) { const na = 4; for (let j = 0; j < na; j++) { const v0 = j / na, v1 = (j + 1) / na; rows.push([h.spring + rs * v0, h.spring + rs * v1, hw * Math.sqrt(1 - v0 * v0), hw * Math.sqrt(Math.max(0, 1 - v1 * v1))]); } } }
    A.begin('ar_dark'); for (const [v0, v1, k0, k1] of rows) for (let i = 0; i < nu; i++) { const f0 = -1 + 2 * i / nu, f1 = -1 + 2 * (i + 1) / nu; let c = kind === 'stain' ? GLASS[Math.floor(r() * GLASS.length)] : [9 + r() * 1.5, 9.6 + r() * 1.5, 10.5 + r()]; if (kind === 'stain' && (i === 0 || i === nu - 1)) c = GLASS[0]; A.tint(c[0], c[1], c[2]);
      for (const sg of [-1, 1]) { const w = cm + sg * .006; QO(P3(ax, mid + f0 * k0, v0, w), P3(ax, mid + f1 * k0, v0, w), P3(ax, mid + f1 * k1, v1, w), P3(ax, mid + f0 * k1, v1, w), ...NW(ax, sg)); } } A.end(); A.bake = bk;
    A.begin('ar_iron'); A.tint(.2, .2, .21); for (const [v0, , k0] of rows) { if (v0 <= h.y0 + .01) continue; const [x0, , z0] = P3(ax, mid - k0, 0, cm), [x1, , z1] = P3(ax, mid + k0, 0, cm); A.rod(x0, v0, z0, x1, v0, z1, .012, 4); } { const [x0, , z0] = P3(ax, mid, 0, cm); A.rod(x0, h.y0, z0, x0, h.y1 - .02, z0, .016, 4); } A.end(true);
  };
  /* vantaux ouverts rabattus contre le mur (jamais dans le passage) */
  const leaves = (ax, c, s, h, a, b) => { const w = (h.b - h.a) / 2, top = h.spring ?? h.y1; if (h.a - w > a + .05) A.doorLeaf(ax, c + s * .15, s, h.a - w, h.a - .03, h.y0 + .02, top - .02, { col: [.5, .36, .24] }); if (h.b + w < b - .05) A.doorLeaf(ax, c + s * .15, s, h.b + .03, h.b + w, h.y0 + .02, top - .02, { col: [.5, .36, .24] }); };
  /* plancher d'étage : dessus (tomettes ou planches), dessous en planches sur solives, chants voulus */
  const slab = (x0, x1, z0, z1, y, o = {}) => { const th = o.th ?? .45, bt = y - th, along = o.beams || (x1 - x0 < z1 - z0 ? 'x' : 'z');
    if (o.col !== false) sol(x0, x1, bt, y, z0, z1, o.wood ? 'wood' : 'concrete');
    if (o.wood) { A.begin('ar_plank'); const n = Math.max(1, Math.round((along === 'x' ? z1 - z0 : x1 - x0) / .24)); for (let i = 0; i < n; i++) { const v = .82 + .2 * A.r(); A.tint(.72 * v, .58 * v, .44 * v); if (along === 'x') { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n; A.quad(x0, y, b, x1, y, b, x1, y, a, x0, y, a); } else { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; A.quad(a, y, z1, b, y, z1, b, y, z0, a, y, z0); } } A.end(); }
    else if (o.top !== false) { A.begin('ar_ashlar'); const nx = Math.max(1, Math.round((x1 - x0) / .5)), nz = Math.max(1, Math.round((z1 - z0) / .5)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const v = ((i + j) & 1 ? .9 : 1.02) * (.9 + .12 * A.r()), a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, c = z0 + (z1 - z0) * j / nz, d = z0 + (z1 - z0) * (j + 1) / nz; A.tint(1.06 * v, .6 * v, .44 * v); A.quad(a, y, d, b, y, d, b, y, c, a, y, c); } A.end(); }
    if (o.under !== false) { A.begin('ar_plank'); A.tint(.6, .48, .36); A.quad(x0, bt, z0, x1, bt, z0, x1, bt, z1, x0, bt, z1); A.end(); A.begin('ar_wood'); A.tint(.46, .36, .26);
      if (along === 'x') for (let z = z0 + .4; z < z1 - .2; z += .8) A.box(x0, x1, bt - .18, bt, z - .08, z + .08, 0, 'Yxx'.slice(0, 1)); else for (let x = x0 + .4; x < x1 - .2; x += .8) A.box(x - .08, x + .08, bt - .18, bt, z0, z1, 0, 'Y'); A.end(); }
    if (o.edges) { A.begin('ar_ashlar'); A.tint(.84, .8, .74); for (const e of o.edges) { if (e === 'x') QO([x0, bt, z0], [x0, bt, z1], [x0, y, z1], [x0, y, z0], -1, 0, 0); if (e === 'X') QO([x1, bt, z0], [x1, bt, z1], [x1, y, z1], [x1, y, z0], 1, 0, 0); if (e === 'z') QO([x0, bt, z0], [x1, bt, z0], [x1, y, z0], [x0, y, z0], 0, 0, -1); if (e === 'Z') QO([x0, bt, z1], [x1, bt, z1], [x1, y, z1], [x0, y, z1], 0, 0, 1); } A.end(); }
  };
  /* garde-corps : potelets à chaque bout (jamais dans un mur), lisse et sous-lisse, collision mince */
  const rail = (ax, c, u0, u1, y, o = {}) => { if (u1 - u0 < .1) return; const h = o.h ?? 1.0, n = Math.max(1, Math.ceil((u1 - u0) / 1.15)), wood = !!o.wood; A.begin(wood ? 'ar_wood' : 'ar_iron'); if (wood) A.tint(.52, .41, .3); else A.tint(.3, .29, .28);
    for (let i = 0; i <= n; i++) { const u = u0 + .04 + (u1 - u0 - .08) * i / n, [x, , z] = P3(ax, u, 0, c); if (wood) A.box(x - .05, x + .05, y, y + h + .02, z - .05, z + .05); else { A.rod(x, y, z, x, y + h, z, .021, 5); A.box(x - .05, x + .05, y, y + .012, z - .05, z + .05); } }
    for (const f of [1, .52]) { if (wood) { if (ax === 'x') A.box(u0 + .04, u1 - .04, y + h * f - .07, y + h * f, c - .035, c + .035); else A.box(c - .035, c + .035, y + h * f - .07, y + h * f, u0 + .04, u1 - .04); } else { const [xa, , za] = P3(ax, u0 + .04, 0, c), [xb, , zb] = P3(ax, u1 - .04, 0, c); A.rod(xa, y + h * f, za, xb, y + h * f, zb, f === 1 ? .027 : .015, 5); } }
    A.end(); if (ax === 'x') k.col(u0, u1, y, y + h + .04, c - .045, c + .045, 'metal'); else k.col(c - .045, c + .045, y, y + h + .04, u0, u1, 'metal'); };
  /* lanterne murale sur potence (ancrée au mur) ; y = hauteur de la lanterne.
     [notes-1205] potence en lot plein (en lot fin, la qualité basse la cachait : « toutes les lumières flottent ») et lisible de loin : platine,
     bras carré qui dépasse l'axe de la lanterne, console, volute, crochet ; la lanterne reste à 34 cm du mur (même lumière cuite) */
  const wallLamp = (ax, c, s, u, y) => { const [x, , z] = P3(ax, u, 0, c + s * .34), W3 = (du, dw, yy) => P3(ax, u + du, yy, c + s * dw);
    const BW = (u0, u1, y0, y1, w0, w1) => { const [a0, , b0] = P3(ax, u + u0, 0, c + s * w0), [a1, , b1] = P3(ax, u + u1, 0, c + s * w1); A.box(Math.min(a0, a1), Math.max(a0, a1), y0, y1, Math.min(b0, b1), Math.max(b0, b1)); };
    A.begin('ar_iron'); A.tint(.2, .19, .18); BW(-.07, .07, y - .16, y + .46, 0, .028); BW(-.02, .02, y + .3, y + .345, .02, .42);
    { const p = W3(0, .026, y - .1), q = W3(0, .26, y + .305); A.rod(p[0], p[1], p[2], q[0], q[1], q[2], .014, 4); } { const p = W3(0, .41, y + .335), q = W3(0, .44, y + .42); A.rod(p[0], p[1], p[2], q[0], q[1], q[2], .013, 4); }
    A.tint(.26, .24, .22); for (const yy of [y - .1, y + .4]) BW(-.018, .018, yy - .018, yy + .018, .026, .042); A.end(); A.lantern(x, y, z); };
  /* [notes-1205] chaîne à maillons (lot plein) entre y0 (haut) et y1 (bas), maillons alternés d'un quart de tour */
  const chainLinks = (x, z, y0, y1) => { const n = Math.max(1, Math.round((y0 - y1) / .065)), st = (y0 - y1) / n; for (let i = 0; i < n; i++) { const yy = y0 - (i + 1) * st; if (i & 1) A.box(x - .006, x + .006, yy - .008, yy + st + .008, z - .02, z + .02); else A.box(x - .02, x + .02, yy - .008, yy + st + .008, z - .006, z + .006); } };
  /* lanterne pendue à une solive : patte en croix plantée dans le bois, chaîne jusqu'à l'anneau de la lanterne. [notes-1205] lot plein (avant : tige
     de 1 cm en lot fin, cachée en qualité basse : la lanterne flottait sous le plafond) */
  const hang = (x, z, yTop, yL) => { A.begin('ar_iron'); A.tint(.25, .24, .22); A.box(x - .05, x + .05, yTop - .17, yTop, z - .012, z + .012); A.box(x - .012, x + .012, yTop - .17, yTop, z - .05, z + .05); chainLinks(x, z, yTop - .15, yL + .29); A.end(); A.lantern(x, yL, z); };
  /* appentis (toit à un pan) : tuiles dessus, planches dessous, chevrons ; ax = axe du faîtage, w de l'égout (wLo) au mur (wHi) */
  const leanTo = (ax, u0, u1, wLo, wHi, yLo, yHi, o = {}) => { const th = .16, Pq = (u, w, y) => (ax === 'x' ? [u, y, w] : [w, y, u]), sg = Math.sign(wHi - wLo), out = ax === 'x' ? [0, 0, -sg] : [-sg, 0, 0];
    A.begin('ar_tile'); A.tint(...(o.tone || [1.02, .9, .8])); const nu = Math.max(1, Math.round((u1 - u0) / 1.6)); for (let i = 0; i < nu; i++) { const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu; QO(Pq(a, wLo, yLo), Pq(b, wLo, yLo), Pq(b, wHi, yHi), Pq(a, wHi, yHi), 0, 1, 0); }
    A.tint(.86, .72, .62); QO(Pq(u0, wLo, yLo - th), Pq(u1, wLo, yLo - th), Pq(u1, wLo, yLo), Pq(u0, wLo, yLo), ...out); A.end();
    A.begin('ar_plank'); A.tint(.58, .46, .34); QO(Pq(u0, wLo, yLo - th), Pq(u1, wLo, yLo - th), Pq(u1, wHi, yHi - th), Pq(u0, wHi, yHi - th), 0, -1, 0); A.end();
    A.begin('ar_wood'); A.tint(.44, .34, .25); for (let u = u0 + .45; u < u1 - .2; u += .95) { const a = Pq(u, wLo + sg * .05, yLo - th - .06), b = Pq(u, wHi - sg * .05, yHi - th - .06); A.rod(a[0], a[1], a[2], b[0], b[1], b[2], .055, 4); } A.end(true); };
  /* toit à deux pans : A.roof sans ses rives (le flanc de la rive était dans le plan de la tranche des tuiles : scintillement aux quatre coins) ;
     pignons, cordons, planches d'égout et pannes refaits à l'identique, rives posées 1,2 cm hors de la tranche et en bout de toit */
  const roofG = (x0, x1, z0, z1, y, ridge, o = {}) => { A.roof(x0, x1, z0, z1, y, ridge, { ...o, gable: false });
    const over = o.over ?? .34, pitch = o.pitch ?? .42, along = ridge === 'x', a0 = (along ? x0 : z0) - .02, a1 = (along ? x1 : z1) + .02, c0 = along ? z0 : x0, c1 = along ? z1 : x1, cm = (c0 + c1) / 2, hw = (c1 - c0) / 2, half = hw + over, rH = hw * pitch, top = y + rH, th = .14, og = over * .6, U0 = a0 - og, U1 = a1 + og, axC = along ? 'z' : 'x', gm = o.gm || 'ar_plaster', gt = o.gt ?? .95;
    const Y = (c) => y + rH * (1 - Math.abs(c - cm) / hw), BU = (u0, u1, h0, h1, w0, w1) => { const wa = Math.min(w0, w1), wb = Math.max(w0, w1); if (along) A.box(u0, u1, h0, h1, wa, wb); else A.box(wa, wb, h0, h1, u0, u1); };
    A.begin(gm); A.tint(gt); for (const e of [a0 + .02, a1 - .02]) A.ext(axC, [[c0, y - th], [c1, y - th], [cm, top - th * .45]], e - .04, e + .04);
    A.tint(gt * .86); for (const e of [a0 + .02, a1 - .02]) BU(e - .07, e + .07, y - th - .13, y - th + .03, c0 - .03, c1 + .03);
    A.tint(gt * .9); for (const sd of [-1, 1]) { const we = cm + sd * half, ye = Y(we); BU(U0 - .04, U1 + .04, ye - th - .12, ye + .035, we - sd * .035, we + sd * .012); }
    for (const [ua, ub] of [[U0 - .045, U0], [U1, U1 + .045]]) for (const sd of [-1, 1]) { const we = cm + sd * (half + .012); A.ext(axC, [[cm, top + .04], [we, Y(we) + .04], [we, Y(we) - th - .1], [cm, top - th - .1]], ua, ub); }
    A.end();
    if (og > .12) { A.begin('ar_wood'); A.tint(.52, .4, .3); for (const [ua, ub] of [[U0 + .01, a0 - .02], [a1 + .02, U1 - .01]]) for (const c of [cm, cm - hw * .55, cm + hw * .55]) { const yt = Y(c) - th; BU(ua, ub, yt - .13, yt + .05, c - .055, c + .055); } A.end(true); } };
  /* toit en pavillon (tour) : quatre pans de tuiles, plafond de planches dessous, épi */
  const pyramid = (x0, x1, z0, z1, y, h, o = {}) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ov = .45, X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov, T = [cx, y + h, cz], yE = y - .1;
    A.begin('ar_tile'); A.tint(...(o.tone || [1.02, .88, .76])); for (const [p, q] of [[[X0, yE, Z0], [X1, yE, Z0]], [[X1, yE, Z0], [X1, yE, Z1]], [[X1, yE, Z1], [X0, yE, Z1]], [[X0, yE, Z1], [X0, yE, Z0]]]) { const n = 4; for (let i = 0; i < n; i++) { const a = [p[0] + (q[0] - p[0]) * i / n, yE, p[2] + (q[2] - p[2]) * i / n], b = [p[0] + (q[0] - p[0]) * (i + 1) / n, yE, p[2] + (q[2] - p[2]) * (i + 1) / n]; A.tri(...a, ...T, ...b); } }
    A.tint(.8, .66, .56); for (const [p, q, nx, nz] of [[[X0, 0, Z0], [X1, 0, Z0], 0, -1], [[X1, 0, Z0], [X1, 0, Z1], 1, 0], [[X1, 0, Z1], [X0, 0, Z1], 0, 1], [[X0, 0, Z1], [X0, 0, Z0], -1, 0]]) QO([p[0], yE - .14, p[2]], [q[0], yE - .14, q[2]], [q[0], yE, q[2]], [p[0], yE, p[2]], nx, 0, nz);
    A.end();
    /* dessous : plafond de planches et solives (vu de l'intérieur d'une tour, on ne voit plus le dos des tuiles) */
    A.begin('ar_plank'); A.tint(.52, .42, .32); QO([X0, yE - .14, Z0], [X1, yE - .14, Z0], [X1, yE - .14, Z1], [X0, yE - .14, Z1], 0, -1, 0); A.end();
    if (o.beams !== false) { const it = o.t ?? .8, ix0 = x0 + it, ix1 = x1 - it, iz0 = z0 + it, iz1 = z1 - it, alongX = ix1 - ix0 <= iz1 - iz0, a0 = alongX ? iz0 : ix0, a1 = alongX ? iz1 : ix1, n = Math.max(2, Math.round((a1 - a0) / 1.45)), yb = yE - .14;
      A.begin('ar_wood'); A.tint(.36, .27, .19); for (let i = 1; i <= n; i++) { let c = a0 + (a1 - a0) * i / (n + 1); for (const v of (o.avoid || [])) if (Math.abs(c - v) < .35) c = v + (c < v ? -.4 : .4);
        if (alongX) A.box(ix0, ix1, yb - .2, yb, c - .08, c + .08, 0, 'xXY'); else A.box(c - .08, c + .08, yb - .2, yb, iz0, iz1, 0, 'zZY'); } A.end(); }
    A.begin('ar_iron'); A.tint(.3, .28, .26); A.rod(cx, y + h - .2, cz, cx, y + h + .9, cz, .03, 5); A.rod(cx - .3, y + h + .55, cz, cx + .3, y + h + .55, cz, .02, 4); A.end(true); };
  /* lit de camp, banc, table, rayonnage, caisse, tonneau couché */
  /* [notes-1205] lit : l'ancien lit de camp (cadre en lot fin, sans tête ni sens) se lisait en qualité basse comme une dalle gris-bleu posée en l'air,
     tous dans le même sens. Lit de fer peint : quatre pieds, tête à barreaux (côté hd le long de ax, contre le mur), pied plus bas, longerons, matelas,
     oreiller, couverture qui retombe sur les côtés et le pied, drap retourné ; certains défaits (couverture pliée au pied). Cadre, literie : lots pleins ;
     barreaux seuls en lot fin. Un seul tirage dans la suite de la pièce (comme avant) ; couleur et état tirés dans la suite propre au lit. */
  const BLANK = [[.36, .38, .26], [.42, .42, .3], [.52, .2, .16], [.3, .33, .44], [.56, .54, .48], [.46, .33, .22], [.27, .3, .21], [.62, .58, .42]];
  const cot = (x, z, y, ax, r, hd = -1, o = {}) => { const L = 1.95, W = .84, hl = L / 2, hw = W / 2, a = ax === 'x', v = .8 + .2 * r(), q = RS('lit:' + x.toFixed(2) + ':' + z.toFixed(2) + ':' + y), D = (u, w) => (a ? [x + hd * u, z + w] : [x + w, z + hd * u]);
    const B = (u0, u1, y0, y1, w0, w1, sk = '') => { const p = D(u0, w0), s = D(u1, w1); A.box(Math.min(p[0], s[0]), Math.max(p[0], s[0]), y + y0, y + y1, Math.min(p[1], s[1]), Math.max(p[1], s[1]), 0, sk); };
    const fr = o.white ? [.78, .8, .76] : q() < .5 ? [.25, .3, .23] : [.3, .3, .31], bl = o.blanket || BLANK[(q() * BLANK.length) | 0], unmade = o.made ? false : q() < .22;
    A.begin('ar_iron'); A.tint(...fr);
    for (const sw of [-1, 1]) { B(hl - .045, hl, 0, .98, sw * (hw - .02) - .022, sw * (hw - .02) + .022); B(-hl, -hl + .045, 0, .66, sw * (hw - .02) - .022, sw * (hw - .02) + .022); B(-hl + .04, hl - .04, .37, .42, sw * (hw - .02) - .016, sw * (hw - .02) + .016); }
    B(hl - .04, hl - .008, .42, .47, -hw + .01, hw - .01); B(hl - .042, hl - .006, .9, .95, -hw + .01, hw - .01); B(-hl + .008, -hl + .04, .42, .47, -hw + .01, hw - .01); B(-hl + .006, -hl + .042, .59, .64, -hw + .01, hw - .01);
    A.tint(fr[0] * .8, fr[1] * .8, fr[2] * .8); B(-hl + .05, hl - .05, .405, .43, -hw + .04, hw - .04, 'Y'); A.end();
    A.begin('ar_iron'); A.tint(...fr); for (const w of [-.26, -.09, .09, .26]) B(hl - .032, hl - .016, .47, .9, w - .008, w + .008); for (const w of [-.18, 0, .18]) B(-hl + .016, -hl + .032, .47, .59, w - .008, w + .008); A.end(true);
    A.begin('ar_cloth'); A.tint(.76 * v, .74 * v, .64 * v); B(-hl + .05, hl - .05, .43, .57, -hw + .04, hw - .04, 'y');
    A.tint(.9, .89, .84); B(hl - .44, hl - .08, .57, .67, -hw + .12, hw - .12, 'y'); B(hl - .4, hl - .12, .67, .7, -hw + .16, hw - .16, 'y');
    if (!unmade) { /* [notes-1205] couverture bordée au pied, à l'intérieur du pied de lit (le pan tombant dehors était collé à la barre : scintillement) */ A.tint(...bl); B(-hl + .05, hl - .5, .57, .61, -hw - .012, hw + .012, 'y'); A.tint(bl[0] * .85, bl[1] * .85, bl[2] * .85); for (const sw of [-1, 1]) B(-hl + .05, hl - .5, .3, .57, sw > 0 ? hw - .005 : -hw - .012, sw > 0 ? hw + .012 : -hw + .005, 'yY');
      A.tint(.92, .91, .86); B(hl - .56, hl - .48, .575, .62, -hw - .008, hw + .008, 'y'); }
    else { A.tint(.88, .87, .82); B(-hl + .05, hl - .45, .57, .585, -hw + .05, hw - .05, 'y'); A.tint(...bl); B(-hl + .06, -hl + .52, .585, .7, -hw + .08, hw - .08, 'y'); }
    A.end(); { const p = D(-hl, -hw), s = D(hl, hw); k.col(Math.min(p[0], s[0]), Math.max(p[0], s[0]), y, y + .62, Math.min(p[1], s[1]), Math.max(p[1], s[1]), 'wood'); } };
  /* banc ; back : dossier côté +w (true ou 1) ou côté -w (-1) [notes-1205] */
  const bench = (x, z, y, ax, L, r, back) => { const a = ax === 'x', hl = L / 2, hd = .2, bs = back === -1 ? -1 : 1, b0 = bs > 0 ? hd - .04 : -hd, b1 = bs > 0 ? hd : -hd + .04; A.begin('ar_wood'); const v = .85 + .2 * r(); A.tint(.54 * v, .4 * v, .28 * v); if (a) { A.box(x - hl, x + hl, y + .42, y + .47, z - hd, z + hd); for (const e of [-hl + .12, hl - .12]) A.box(x + e - .04, x + e + .04, y, y + .42, z - hd + .03, z + hd - .03); if (back) { A.box(x - hl, x + hl, y + .5, y + .95, z + b0, z + b1); for (const e of [-hl + .12, hl - .12]) A.box(x + e - .04, x + e + .04, y + .42, y + .5, z + b0, z + b1); } }
    else { A.box(x - hd, x + hd, y + .42, y + .47, z - hl, z + hl); for (const e of [-hl + .12, hl - .12]) A.box(x - hd + .03, x + hd - .03, y, y + .42, z + e - .04, z + e + .04); if (back) { A.box(x + b0, x + b1, y + .5, y + .95, z - hl, z + hl); for (const e of [-hl + .12, hl - .12]) A.box(x + b0, x + b1, y + .42, y + .5, z + e - .04, z + e + .04); } }
    A.end(); k.col(a ? x - hl : x - hd, a ? x + hl : x + hd, y, y + (back ? .95 : .47), a ? z - hd : z - hl, a ? z + hd : z + hl, 'wood'); };
  const table = (x, z, y, w, d, r, h = .78) => { A.begin('ar_wood'); const v = .85 + .18 * r(); A.tint(.56 * v, .42 * v, .3 * v); A.box(x - w / 2, x + w / 2, y + h - .06, y + h, z - d / 2, z + d / 2); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.box(x + sx * (w / 2 - .1) - .045, x + sx * (w / 2 - .1) + .045, y, y + h - .06, z + sz * (d / 2 - .1) - .045, z + sz * (d / 2 - .1) + .045); for (const sx of [-1, 1]) A.box(x + sx * (w / 2 - .1) - .02, x + sx * (w / 2 - .1) + .02, y + .16, y + .22, z - d / 2 + .1, z + d / 2 - .1); A.box(x - w / 2 + .12, x + w / 2 - .12, y + .16, y + .22, z - .02, z + .02); A.end(); k.col(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, 'wood'); };
  const shelf = (ax, x, z, y, L, h, r, d = .42) => { const a = ax === 'x', hl = L / 2, hd = d / 2, x0 = a ? x - hl : x - hd, x1 = a ? x + hl : x + hd, z0 = a ? z - hd : z - hl, z1 = a ? z + hd : z + hl; A.begin('ar_wood'); A.tint(.42, .31, .22); for (const e of [-hl, hl - .05]) a ? A.box(x + e, x + e + .05, y, y + h, z0, z1) : A.box(x0, x1, y, y + h, z + e, z + e + .05); const nS = Math.max(3, Math.round(h / .42)); for (let i = 0; i <= nS; i++) { const yy = y + .06 + (h - .12) * i / nS; A.box(x0 + (a ? .05 : 0), x1 - (a ? .05 : 0), yy, yy + .03, z0 + (a ? 0 : .05), z1 - (a ? 0 : .05)); } a ? A.box(x0, x1, y, y + h, z0, z0 + .02) : A.box(x0, x0 + .02, y, y + h, z0, z1); A.end();
    A.begin('ar_plank'); for (let i = 0; i < nS; i++) { const yy = y + .09 + (h - .12) * i / nS, row = []; let u = -hl + .07; while (u < hl - .1) { const bw = .04 + .05 * r(), bh = .22 + .14 * r(), tone = [[.5, .16, .12], [.24, .3, .18], [.56, .44, .26], [.2, .22, .32], [.46, .36, .22]][Math.floor(r() * 5)]; if (r() < .08) { row.push(null); u += .12; continue; } const ub = Math.min(hl - .07, u + bw); row.push([u, ub, bh, tone]); u = ub + .004; }
      for (let q = 0; q < row.length; q++) { const b = row[q]; if (!b) continue; const [ua, ub, bh, tone] = b, lo = q === 0 || !row[q - 1] || row[q - 1][2] < bh, hi = q === row.length - 1 || !row[q + 1] || row[q + 1][2] < bh; A.tint(tone[0] * 1.6, tone[1] * 1.6, tone[2] * 1.6); a ? A.box(x + ua, x + ub, yy, yy + bh, z0 + .04, z1 - .03, 0, 'yz' + (lo ? '' : 'x') + (hi ? '' : 'X')) : A.box(x0 + .04, x1 - .03, yy, yy + bh, z + ua, z + ub, 0, 'yx' + (lo ? '' : 'z') + (hi ? '' : 'Z')); } } A.end(true);
    k.col(x0, x1, y, y + h, z0, z1, 'wood'); };
  const crates = (x, z, y, r, n = 2, s = .9) => { A.begin('ar_plank'); let yy = y; for (let i = 0; i < n; i++) { const w = s * (.85 + .2 * r()), d = s * (.8 + .2 * r()), o = (r() - .5) * .12; A.tint(.62, .55, .4); A.box(x - w / 2 + o, x + w / 2 + o, yy, yy + s * .78, z - d / 2, z + d / 2); A.tint(.5, .44, .32); A.box(x - w / 2 + o - .012, x + w / 2 + o + .012, yy + s * .34, yy + s * .42, z - d / 2 - .012, z + d / 2 + .012); k.col(x - w / 2 + o, x + w / 2 + o, yy, yy + s * .78, z - d / 2, z + d / 2, 'wood'); yy += s * .78; s *= .86; } A.end(); };
  const medCrate = (x, z, y, ax, r) => { const a = ax === 'x', L = .9, W = .55, H = .48; A.begin('ar_plank'); A.tint(.86, .86, .8); a ? A.box(x - L / 2, x + L / 2, y, y + H, z - W / 2, z + W / 2) : A.box(x - W / 2, x + W / 2, y, y + H, z - L / 2, z + L / 2); A.tint(.3, .42, .3); a ? A.box(x - .12, x + .12, y + .1, y + .38, z - W / 2 - .006, z + W / 2 + .006) : A.box(x - W / 2 - .006, x + W / 2 + .006, y + .1, y + .38, z - .12, z + .12); A.end();   /* [notes-1205] lot plein : en lot fin la caisse disparaissait en qualité basse et sa collision restait */ a ? k.col(x - L / 2, x + L / 2, y, y + H, z - W / 2, z + W / 2, 'wood') : k.col(x - W / 2, x + W / 2, y, y + H, z - L / 2, z + L / 2, 'wood'); };
  /* disque plein (éventail) dans le plan normal à ax ('x' ou 'z'), tourné vers dir ; fonds de barrique */
  const fanDisc = (ax, cx, cy, cz, dir, R, n = 10) => { const pt = (t) => (ax === 'z' ? [cx + Math.cos(t) * R, cy + Math.sin(t) * R, cz] : [cx, cy + Math.sin(t) * R, cz + Math.cos(t) * R]);
    for (let i = 0; i < n; i++) { const p = pt(i / n * TAU), q = pt((i + 1) / n * TAU), c = [cx, cy, cz], e1 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], e2 = [q[0] - c[0], q[1] - c[1], q[2] - c[2]], nn = ax === 'z' ? e1[0] * e2[1] - e1[1] * e2[0] : e1[1] * e2[2] - e1[2] * e2[1]; if (nn * dir >= 0) A.tri(...c, ...p, ...q); else A.tri(...c, ...q, ...p); } };
  const barrelLying = (x, z, y, ax, r) => { const L = .9, R = .34, a = ax === 'x', [px, pz] = a ? [x - L / 2, z] : [x, z - L / 2], [qx, qz] = a ? [x + L / 2, z] : [x, z + L / 2]; A.begin('ar_wood'); const v = .8 + .2 * r(); A.tint(.5 * v, .34 * v, .22 * v); A.rod(px, y + R, pz, qx, y + R, qz, R, 12); A.tint(.42 * v, .29 * v, .19 * v); if (a) { fanDisc('x', px + .015, y + R, z, -1, R - .006); fanDisc('x', qx - .015, y + R, z, 1, R - .006); } else { fanDisc('z', x, y + R, pz + .015, -1, R - .006); fanDisc('z', x, y + R, qz - .015, 1, R - .006); } A.end(); A.begin('ar_iron'); A.tint(.28, .26, .24); for (const f of [.12, .88]) { const cx = px + (qx - px) * f, cz = pz + (qz - pz) * f, dx = (qx - px) * .02, dz = (qz - pz) * .02; A.rod(cx - dx, y + R, cz - dz, cx + dx, y + R, cz + dz, R + .012, 12); } A.end(true); };
  /* cloche de bronze (profil tourné) suspendue à un joug */
  const bell = (x, z, yTop, R) => { const prof = [[.38, 0], [.5, -.12], [.55, -.42], [.62, -.72], [.82, -.9], [1, -1], [.96, -1.04]], seg = 18; A.begin('ar_iron'); A.tint(.62, .46, .24);
    for (let i = 0; i < prof.length - 1; i++) for (let q = 0; q < seg; q++) { const a0 = q / seg * TAU, a1 = (q + 1) / seg * TAU, r0 = prof[i][0] * R, r1 = prof[i + 1][0] * R, y0 = yTop + prof[i][1] * R * 1.15, y1 = yTop + prof[i + 1][1] * R * 1.15; const P0 = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], P1 = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0], P2 = [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1], P3b = [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], am = (a0 + a1) / 2; QO(P0, P1, P2, P3b, Math.cos(am), .3, Math.sin(am)); QO(P0, P1, P2, P3b, -Math.cos(am), -.2, -Math.sin(am)); }
    for (let q = 0; q < seg; q++) { const a0 = q / seg * TAU, a1 = (q + 1) / seg * TAU, r0 = prof[0][0] * R; A.tri(x, yTop + .02, z, x + Math.cos(a1) * r0, yTop, z + Math.sin(a1) * r0, x + Math.cos(a0) * r0, yTop, z + Math.sin(a0) * r0); }
    A.rod(x, yTop, z, x, yTop - R * .95, z, .035, 5); A.box(x - .05, x + .05, yTop - R * 1.05, yTop - R * .95, z - .05, z + .05); A.end(); };
  /* sacs de sable en quinconce le long d'un segment (leur propre lot : sans begin, les sacs partaient dans un tampon déjà fermé et ne se dessinaient pas, seule leur collision restait) */
  const sandbags = (ax0, az0, ax1, az1, y, rows, r) => { const L = Math.hypot(ax1 - ax0, az1 - az0), n = Math.max(1, Math.round(L / .62)), yaw = Math.atan2(az1 - az0, ax1 - ax0); A.begin('ar_cloth'); for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j & 1); i++) { const t = (i + .5 + (j & 1) * .5) / n, x = ax0 + (ax1 - ax0) * t, z = az0 + (az1 - az0) * t; A.sack(x + (r() - .5) * .04, y + j * .2, z + (r() - .5) * .04, .64, .36, .21, yaw + (r() - .5) * .12); } A.end(); const dx = (az1 - az0) / L * .22, dz = -(ax1 - ax0) / L * .22, xs = [ax0 + dx, ax0 - dx, ax1 + dx, ax1 - dx], zs = [az0 + dz, az0 - dz, az1 + dz, az1 - dz]; if (Math.abs(ax1 - ax0) < .01 || Math.abs(az1 - az0) < .01) k.col(Math.min(...xs), Math.max(...xs), y, y + rows * .2 + .02, Math.min(...zs), Math.max(...zs), 'dirt'); else { const m = Math.max(2, Math.round(L / .6)); for (let i = 0; i < m; i++) { const t0 = i / m, t1 = (i + 1) / m, xa = ax0 + (ax1 - ax0) * t0, xb = ax0 + (ax1 - ax0) * t1, za = az0 + (az1 - az0) * t0, zb = az0 + (az1 - az0) * t1; k.col(Math.min(xa, xb) - .22, Math.max(xa, xb) + .22, y, y + rows * .2 + .02, Math.min(za, zb) - .22, Math.max(za, zb) + .22, 'dirt'); } } };
  /* colonnette : base moulurée, fût, chapiteau évasé, tailloir ; 12 pans à normales lissées (une colonne de rang en plus de chaque côté du joint) */
  const colonnette = (x, z, y0, y1, r) => { const H = y1 - y0, prof = [[1.42, 0], [1.42, .07], [1.06, .15], [.97, .24], [.9, H - .24], [1.08, H - .15], [1.42, H - .08], [1.42, H]], seg = 12, rows = prof.map(([f, h]) => { const row = []; for (let j = -1; j <= seg + 1; j++) { const a = j / seg * TAU, v = .9 + .06 * Math.cos(a * 2 + x); row.push([x + Math.cos(a) * r * f, y0 + h, z + Math.sin(a) * r * f, v * 1.04, v, v * .9]); } return row; });
    A.surface('ar_ashlar', rows, (px, py, pz) => [px - x, 0, pz - z], { keep: (i, j) => j >= 1 && j <= seg }); A.begin('ar_ashlar'); A.tint(.9, .87, .8); const q = []; for (let j = 0; j < seg; j++) { const a = j / seg * TAU; q.push([x + Math.cos(a) * r * 1.42, z + Math.sin(a) * r * 1.42]); } for (let j = 1; j < seg - 1; j++) A.tri(q[0][0], y1, q[0][1], q[j + 1][0], y1, q[j + 1][1], q[j][0], y1, q[j][1]); A.end(); k.col(x - r, x + r, y0, y1, z - r, z + r); };
  /* cyprès : tronc sur le sol, fuseau de feuillage serré, collision du tronc */
  const cypress = (x, z, y, s = 1) => { A.begin('ar_wood'); A.tint(.36, .28, .2); A.rod(x, y - .05, z, x, y + 1.3 * s, z, .1 * s, 6); A.end();   /* [notes-1205] tronc en lot plein (collision visible en qualité basse) */ A.begin('ar_leaf'); A.tint(.4, .5, .3); for (let i = 0; i < 9; i++) { const f = i / 8, rr = s * (.56 - .4 * f * f + .06 * Math.sin(f * 3)); A.blob(x + (A.r() - .5) * .06 * s, y + (.95 + 5.2 * f) * s, z + (A.r() - .5) * .06 * s, Math.max(.14 * s, rr), .95 * s); } A.end(true); k.disc(x, z, .14 * s, y, y + 1.3 * s, 'wood'); };
  yield;

  /* ---------- 8. église abbatiale ---------- */
  const COLS = [-5.4, -1.2, 3, 7.2, 11.4, 17.4], ARZ = [-33.6, -28.9];
  room('eglise', r => {
    const E = 16.4;
    wall('z', -12, -11, -38, -24, P, E, [{ a: -32.2, b: -29.8, y0: P, y1: 12.0, sp: 10.8, leaf: 1 }, { a: -34.5, b: -33.3, y0: 13.2, y1: 15.6, sp: 15, g: 'stain' }, { a: -27.7, b: -26.5, y0: 13.2, y1: 15.6, sp: 15, g: 'stain' }], { m0: 'ar_ashlar', m1: 'ar_plaster', endA: 1, endB: 1 });
    wall('z', 23, 24, -38, -24, P, E, [{ a: -32.1, b: -30.9, y0: 10.8, y1: 15.4, sp: 14.8, g: 'stain' }, { a: -34.9, b: -33.9, y0: 11.4, y1: 14.8, sp: 14.3, g: 'stain' }, { a: -28.1, b: -27.1, y0: 11.4, y1: 14.8, sp: 14.3, g: 'stain' }], { m0: 'ar_plaster', m1: 'ar_ashlar', endA: 1, endB: 1 });
    const nh = [{ a: 18, b: 19.6, y0: CHO, y1: 12.0, sp: 11.4, leaf: 1 }]; for (const [a, b] of [[-6.4, -.6], [1.6, 7.4], [9.6, 15.4]]) nh.push({ a: a + .7, b: b - .7, y0: P, y1: 11.8, sp: 9.6 }); for (const u of [-8.4, -3.5, 4.5, 12.5, 21]) nh.push({ a: u - .55, b: u + .55, y0: 13.2, y1: 15.7, sp: 15.15, g: 'stain' });
    wall('x', -38, -37, -11, 23, P, E, nh, { m0: 'ar_ashlar', m1: 'ar_plaster' }); A.stairs(18.8, -39.68, 1.6, 'z+', P, CHO, { rise: .2, wallH: .9 });
    wall('x', -25, -24, -11, 23, P, E, [{ a: .4, b: 2, y0: P, y1: 11, sp: 10.2, leaf: 1 }, { a: -3.6, b: -2.4, y0: UP, y1: 14.8, sp: 14.2 }], { m0: 'ar_plaster', m1: 'ar_ashlar' });
    /* arcades de la nef : colonnes, arcs, mur haut jusqu'au plafond */
    for (const z of ARZ) { const hs = [], sup = COLS.concat([23]); for (let i = 0; i < sup.length - 1; i++) { const a = sup[i] + .45, b = i === sup.length - 2 ? 22.96 : sup[i + 1] - .45; hs.push({ a, b, y0: i === 4 ? P : i === 5 ? CHO : P, y1: 11.6 + (b - a) / 2, sp: 11.6 }); }
      wall('x', z - .3, z + .3, -5.4, 23, P, 15.6, hs, { m: 'ar_plaster', cap: false, pt: .95, endA: 1 });
      for (const x of COLS) A.column(x, z, x > 15 ? CHO : P, 11.6, .38, { seg: 18 }); }
    /* plafond de bois à caissons */
    A.begin('ar_plank'); A.tint(.56, .42, .3); A.quad(-11, 15.6, -37, 23, 15.6, -37, 23, 15.6, -25, -11, 15.6, -25); A.end();
    A.begin('ar_wood'); A.tint(.42, .3, .2); for (let x = -9.9; x < 22.5; x += 2.1) A.box(x - .14, x + .14, 15.3, 15.6, -37, -25, 0, 'Y'); for (const z of [-34.6, -31.25, -27.4]) A.box(-11, 23, 15.42, 15.6, z - .09, z + .09, 0, 'Y'); A.end();
    /* chœur : marches, autel, stalles, chandeliers */
    A.stairs(13.82, -31, 11.96, 'x+', P, CHO, { walls: false, rise: .2, tread: .42, wear: .012 });
    A.rbox('ar_ashlar', 19.6, 21.2, CHO, CHO + 1.02, -32.2, -30.3, { solid: true, b: .05 }); A.begin('ar_cloth'); A.tint(.92, .9, .84); A.box(19.55, 21.25, CHO + 1.02, CHO + 1.04, -32.25, -30.25); A.tint(.6, .14, .12); A.box(19.54, 19.6, CHO + .62, CHO + 1.04, -32.25, -30.25); A.end(true);
    for (const z of [-36.3, -25.7]) { const nr = z < -30; for (let x = 16.2; x < 22.4; x += 1.4) { if (nr && Math.abs(x - 18.7) < 1.3) continue; bench(x, z + (nr ? .25 : -.25), CHO, 'x', 1.15, r, !nr); } }
    /* [notes-1205] chandeliers posés SUR l'autel (ils étaient 30 cm au-delà de ses bouts, en l'air) avec pied et cierge ; grands chandeliers du chœur :
       pied, fût, bobèche, cierge et flamme ; tout en lots pleins (en lot fin, la flamme restait seule en l'air en qualité basse, la collision sans rien) */
    A.begin('ar_iron'); A.tint(.62, .5, .28); for (const z of [-31.95, -30.55]) { A.box(20.33, 20.47, CHO + 1.04, CHO + 1.07, z - .07, z + .07); A.rod(20.4, CHO + 1.07, z, 20.4, CHO + 1.42, z, .02, 5); A.box(20.35, 20.45, CHO + 1.42, CHO + 1.45, z - .05, z + .05); } for (const z of [-34.2, -28]) { A.rod(18.6, CHO, z, 18.6, CHO + 1.6, z, .035, 6); A.box(18.45, 18.75, CHO, CHO + .05, z - .15, z + .15); A.box(18.52, 18.68, CHO + 1.58, CHO + 1.61, z - .08, z + .08); } A.end(); for (const z of [-34.2, -28]) k.disc(18.6, z, .16, CHO, CHO + 1.6, 'metal');
    A.begin('ar_plaster'); A.tint(1.12, 1.06, .96); for (const z of [-34.2, -28]) A.rod(18.6, CHO + 1.61, z, 18.6, CHO + 1.84, z, .028, 6); for (const z of [-31.95, -30.55]) A.rod(20.4, CHO + 1.45, z, 20.4, CHO + 1.62, z, .016, 5); A.end(); A.begin('lampA'); for (const z of [-34.2, -28]) A.box(18.58, 18.62, CHO + 1.85, CHO + 1.93, z - .02, z + .02); for (const z of [-31.95, -30.55]) A.box(20.39, 20.41, CHO + 1.625, CHO + 1.68, z - .01, z + .01); A.end();
    /* bancs de la nef (quelques-uns renversés), pupitre */
    for (let x = -3.2; x < 10.8; x += 1.05) { if (x > 1.4 && x < 2.6) continue; const t = r(); if (t < .16) { A.begin('ar_wood'); A.tint(.5, .37, .26); const z0 = -32.8, z1 = -29.7, xx = x + (r() - .5) * .3; A.box(xx - .02, xx + .45, P, P + .06, z0, z1); A.box(xx + .38, xx + .45, P, P + .5, z0, z1); A.box(xx - .05, xx + .05, P, P + .42, z0 + .1, z0 + .2); A.end(); k.col(xx - .05, xx + .45, P, P + .5, z0, z1, 'wood'); } else bench(x, -31.25 + (t > .85 ? (r() - .5) * .5 : 0), P, 'z', 3.1, r, true); }
    /* tribune (étage de l'ouest) : poutre, poteaux, balustrade ; galerie sud vers la porte du cloître */
    slab(-11, -6, -33.6, -25, UP, { th: .4, wood: true, beams: 'x', edges: 'X' }); slab(-7.6, -6, -37, -33.6, UP, { th: .4, wood: true, beams: 'x', edges: 'X' }); slab(-6, -2.2, -26.4, -25, UP, { th: .4, wood: true, edges: 'Xz' });
    A.begin('ar_wood'); A.tint(.44, .33, .23); A.box(-6.4, -5.95, 11.86, 12.2, -37, -25); A.box(-6, -2.2, 11.86, 12.2, -26.7, -26.4); A.end();
    for (const z of [-32.9, -29.6]) A.column(-6.15, z, P, 11.86, .26, { seg: 16 });
    hang(-8.6, -31.6, 12.1, 11.4);   /* [notes-1205] patte et chaîne en lot plein, sous la solive de la tribune */
    rail('z', -6.08, -37, -26.4, UP, { wood: true }); rail('x', -26.34, -6, -2.2, UP, { wood: true }); rail('z', -2.28, -26.4, -25, UP, { wood: true });
    /* cage de l'escalier à vis de la tribune */
    wall('z', -7.85, -7.6, -37, -33.6, P, 15.6, [{ a: -35.9, b: -34.7, y0: UP, y1: 14.8 }], { m: 'ar_plaster', endA: 0, endB: 1 }); wall('x', -33.85, -33.6, -11, -7.85, P, 15.6, [{ a: -10.5, b: -9.35, y0: P, y1: 10.6 }], { m: 'ar_plaster' });
    A.spiral(-9.3, -35.3, 1.42, .2, P, UP, { a0: 3 * Math.PI / 4, perTurn: 16, rise: .16, foot: true });
    A.begin('ar_plank'); A.tint(.55, .43, .32); A.quad(-11, 15.55, -37, -7.85, 15.55, -37, -7.85, 15.55, -33.85, -11, 15.55, -33.85); A.end();
    /* trémie de l'escalier de la crypte : balustrade de pierre */
    A.stairs(13.5, -25.75, 1.48, 'x-', UG, P, { walls: false });
    par('x', -26.62, 3, 13.5, P, .95, .22, { m: 'ar_ashlar', cap: 'ar_ashlar' }); par('z', 13.61, -26.73, -25, P, .95, .22, { m: 'ar_ashlar', cap: 'ar_ashlar' });
    wallLamp('x', -25, -1, 8.2, 7.42); wallLamp('x', -25, -1, 12.8, 4.78);
    /* nid de mitrailleuse au portail ouest, caisses dans le bas-côté nord */
    sandbags(-6.75, -32.9, -6.75, -29.6, UP, 3, r); crates(-6.6, -36.5, P, r, 3); crates(8.5, -36.5, P, r, 2); crates(.4, -36.5, P, r, 1, .8);
    /* lampes de la nef (suspendues aux solives par une chaîne) */
    /* [notes-1205] patte sous la poutre, chaîne à maillons, palonnier à crochets ; lots pleins (la qualité basse cachait chaîne et palonnier) */
    for (const [x, z] of [[-1.2, -31.25], [7.2, -31.25], [17.4, -31.25]]) { A.begin('ar_iron'); A.tint(.25, .24, .22); A.box(x - .06, x + .06, 15.3, 15.45, z - .015, z + .015); A.box(x - .015, x + .015, 15.3, 15.45, z - .06, z + .06); chainLinks(x, z, 15.32, 12.22); A.box(x - .4, x + .4, 12.18, 12.225, z - .018, z + .018); A.box(x - .03, x + .03, 12.16, 12.27, z - .03, z + .03); for (const s of [-1, 1]) A.box(x + s * .35 - .022, x + s * .35 + .022, 12.12, 12.2, z - .01, z + .01); A.end(); A.lantern(x - .35, 11.9, z); A.lantern(x + .35, 11.9, z); }
    /* toit */
    roofG(-12.3, 24.3, -38.3, -23.7, E, 'x', { pitch: .5, over: .35, gm: 'ar_rubble', gt: .92 });
    A.cornice('x', -38, -1, -12, 24, E - .3); A.cornice('x', -24, 1, -12, 24, E - .3);
  });
  /* chapelles du nord */
  room('chapelles', r => {
    for (const [a, b, kind] of [[-6.4, -.6, 0], [1.6, 7.4, 1], [9.6, 15.4, 2]]) {
      /* toit relevé de 20 cm (murs de même) : son égout entrait dans l'arc de la nef (bande de pierre sous la clé) et touchait la clé de la voûte */
      wall('z', a, a + .6, -42, -38, P, 12.2, [], { m0: 'ar_ashlar', m1: 'ar_plaster', endA: 1 }); wall('z', b - .6, b, -42, -38, P, 12.2, [], { m0: 'ar_plaster', m1: 'ar_ashlar', endA: 1 });
      wall('x', -42, -41.4, a + .6, b - .6, P, 12.2, [{ a: (a + b) / 2 - .4, b: (a + b) / 2 + .4, y0: 9.6, y1: 11.4, sp: 11, g: 'stain' }], { m0: 'ar_ashlar', m1: 'ar_plaster' });
      A.vault('z', -41.4, -38, a + .6, b - .6, 10.4, 11.9, { m: 'ar_plaster', rib: 0, tone: .96, ends: 'u0' });
      roofG(a - .2, b + .2, -42.3, -37.9, 12.2, 'x', { pitch: .32, over: .25, gm: 'ar_rubble' });
      const cx = (a + b) / 2;
      if (kind === 0) { A.rbox('ar_ashlar', cx - .8, cx + .8, P, P + .95, -41.3, -40.5, { solid: true }); A.begin('ar_iron'); A.tint(.6, .5, .3); A.rod(cx, P + .95, -40.9, cx, P + 1.35, -40.9, .02, 5); A.end(true); bench(cx, -39.7, P, 'x', 3, r, true); }
      else if (kind === 1) { crates(a + 1.2, -40.6, P, r, 3); crates(a + 2.3, -40.7, P, r, 2); crates(b - 1.2, -40.6, P, r, 2, .8); }
      else { cot(a + 1.2, -40, P, 'z', r); cot(b - 1.2, -40, P, 'z', r); crates(cx, -41, P, r, 1, .7); }
    }
  });
  yield;

  /* ---------- 9. clocher : trois volées de bois le long des murs nord, ouest et sud (le mur est garde sa porte), chambre des cloches à 15,6 m ---------- */
  room('clocher', r => {
    const x0 = -12, x1 = -4, z0 = -24, z1 = -16.8, t = .8, TOPW = 22.4, CEIL = 22.1, ix0 = x0 + t, ix1 = x1 - t, iz0 = z0 + t, iz1 = z1 - t, fw = 1.1;
    const AY0 = BELL + 1.4, ASP = BELL + 2.75, AY1 = BELL + 3.9, arch = (u) => ({ a: u - 1.15, b: u + 1.15, y0: AY0, y1: AY1, sp: ASP }), archH = { a: -9.15, b: -6.85, y0: AY0, y1: AY1, spring: ASP };
    wall('z', x0, ix0, z0, z1, P, TOPW, [{ a: -20.56, b: -20.24, y0: 13.2, y1: 14.3 }, arch(-20.4)], { m0: 'ar_ashlar', m1: 'ar_plaster', endA: 1, endB: 1 });
    wall('z', ix1, x1, z0, z1, P, TOPW, [{ a: -21.3, b: -20.1, y0: P, y1: 10.8, sp: 10.2, leaf: 1 }, { a: -19.2, b: -18.88, y0: 13.2, y1: 14.3 }, arch(-20.4)], { m0: 'ar_plaster', m1: 'ar_ashlar', endA: 1, endB: 1 });
    wall('x', z0, iz0, ix0, ix1, P, TOPW, [arch(-8)], { m0: 'ar_ashlar', m1: 'ar_plaster', faces: [1] }); sheetH('ar_ashlar', 'x', z0, -1, ix0, ix1, 16.2, TOPW, { ...shO('ar_ashlar', {}), holes: [archH] });
    wall('x', iz1, z1, ix0, ix1, P, TOPW, [], { m0: 'ar_plaster', m1: 'ar_ashlar', faces: [-1] }); A.sheet('ar_ashlar', 'x', z1, 1, ix0, ix1, 16.6, TOPW, { ...shO('ar_ashlar', {}) });
    A.cornice('x', z0, -1, x0, x1, TOPW - .25); A.cornice('x', z1, 1, x0, x1, TOPW - .25); A.cornice('z', x0, -1, z0, z1, TOPW - .25); A.cornice('z', x1, 1, z0, z1, TOPW - .25);
    /* abat-sons (lames de bois jusqu'aux tableaux et à l'arc) sur les baies nord et ouest : la chambre ne voit que l'est, au-dessus du cloître */
    const louvre = (ax, c0, c1, u) => { A.begin('ar_wood'); A.tint(.42, .32, .22); for (let y = AY0 + .1; y < AY1 - .1; y += .26) { const yt = y + .05, hw = yt <= ASP ? 1.15 : 1.15 * Math.sqrt(Math.max(0, 1 - ((yt - ASP) / (AY1 - ASP)) ** 2)); if (hw < .2) continue; ax === 'x' ? A.box(u - hw, u + hw, y, yt, c0, c1) : A.box(c0, c1, y, yt, u - hw, u + hw); } A.end(); ax === 'x' ? sol(u - 1.15, u + 1.15, AY0, AY1, c0, c1, 'wood') : sol(c0, c1, AY0, AY1, u - 1.15, u + 1.15, 'wood'); };
    louvre('x', z0 + .25, z0 + .55, -8); louvre('z', x0 + .25, x0 + .55, -20.4);
    /* volées : giron posé sur deux limons (jamais collés au mur), contremarches pleines ; les deux premières volées et leurs paliers sont fermés dessous (placard) */
    const rr = (BELL - P) / 28;
    const flight = (ax, sg, at, n, tr, w0, w1, y0, closed, hiIn = true) => { const y1 = y0 + n * rr, en = at + sg * n * tr;
      A.begin('ar_wood'); for (let i = 0; i < n; i++) { const p0 = at + sg * i * tr, p1 = p0 + sg * (tr + .03), top = y0 + rr * (i + 1), lo = Math.min(p0, p1), hi = Math.max(p0, p1), v = .9 + .15 * r(); A.tint(.52 * v, .4 * v, .28 * v);
        ax === 'z' ? A.box(w0 + .1, w1 - .1, top - .05, top, lo, hi) : A.box(lo, hi, top - .05, top, w0 + .1, w1 - .1);
        A.tint(.4 * v, .3 * v, .2 * v); const rq = sg > 0 ? lo + .05 : hi - .05, ra = Math.min(rq, rq + sg * .025), rb = Math.max(rq, rq + sg * .025); ax === 'z' ? A.box(w0 + .1, w1 - .1, top - rr, top - .05, ra, rb) : A.box(ra, rb, top - rr, top - .05, w0 + .1, w1 - .1);
        const cb = closed ? P : top - .3; ax === 'z' ? k.col(w0, w1, cb, top, lo, hi, 'wood') : k.col(lo, hi, cb, top, w0, w1, 'wood'); }
      A.tint(.4, .3, .2); for (const [a, b] of [[w0 + .012, w0 + .1], [w1 - .1, w1 - .012]]) A.ext(ax, [[at, y0 - .32], [en, y1 - .32], [en, y1 + .02], [at, y0 + .02]], a, b);
      if (closed) { const wi = hiIn ? w1 - .07 : w0 + .07, lo0 = Math.max(P, y0 - .32), poly = lo0 > P + .01 ? [[at, P], [en, P], [en, y1 - .32], [at, lo0]] : [[at, P], [en, P], [en, y1 - .32]]; A.tint(.46, .35, .25); A.ext(ax, poly, wi - .025, wi + .025); }
      A.end(); k.rises.push(rr); A.handrail(ax, at, sg, n * tr, hiIn ? w1 - .06 : w0 + .06, y0, y1, .95, { step: { n, r: rr, tread: tr } }); return y1; };
    const yNW = flight('x', -1, ix1 - fw, 10, .42, iz0, iz0 + fw, P, true);          // nord, du pied (angle nord-est, près de la porte) vers l'ouest
    const ySW = flight('z', 1, iz0 + fw, 8, .425, ix0, ix0 + fw, yNW, true);          // ouest, vers le sud
    flight('x', 1, ix0 + fw, 10, .42, iz1 - fw, iz1, ySW, false, false);                    // sud, vers l'est, jusqu'au plancher des cloches
    /* paliers d'angle (dessous fermé), poteau d'angle, panneau sous le palier sud-ouest */
    slab(ix0, ix0 + fw, iz0, iz0 + fw, yNW, { th: .3, wood: true, under: false }); k.col(ix0, ix0 + fw, P, yNW - .3, iz0, iz0 + fw, 'wood');
    slab(ix0, ix0 + fw, iz1 - fw, iz1, ySW, { th: .3, wood: true, under: false, edges: 'X' }); k.col(ix0, ix0 + fw, P, ySW - .3, iz1 - fw, iz1, 'wood');
    A.begin('ar_wood'); A.tint(.46, .35, .25); A.box(ix0 + fw - .095, ix0 + fw - .045, P, ySW - .3, iz1 - fw, iz1); A.tint(.4, .3, .2); A.box(ix0 + fw - .14, ix0 + fw, P + .08, yNW - .3, iz0 + fw - .14, iz0 + fw); A.end();
    A.begin('ar_ashlar'); A.tint(.86); A.box(ix0 + fw - .19, ix0 + fw + .05, P, P + .08, iz0 + fw - .19, iz0 + fw + .05); A.end();
    /* chambre des cloches : plancher autour de la trémie (garde-corps), plafond de planches, beffroi, deux cloches, corde lovée au sol */
    slab(ix0, ix1, iz0, iz1 - fw, BELL, { th: .35, wood: true, beams: 'z', edges: 'Z' }); slab(ix0, ix0 + fw, iz1 - fw, iz1, BELL, { th: .35, wood: true, edges: 'X' }); slab(ix1 - fw, ix1, iz1 - fw, iz1, BELL, { th: .35, wood: true, edges: 'x' });
    rail('x', iz1 - fw - .06, ix0 + fw, ix1 - fw, BELL, { wood: true }); rail('z', ix0 + fw - .06, iz1 - fw, iz1, BELL, { wood: true });
    A.begin('ar_plank'); A.tint(.5, .4, .3); A.quad(ix0, CEIL, iz0, ix1, CEIL, iz0, ix1, CEIL, iz1, ix0, CEIL, iz1); A.end();
    A.begin('ar_wood'); A.tint(.38, .28, .19); for (const z of [-22.4, -20.4, -18.4]) A.box(ix0, ix1, CEIL - .28, CEIL, z - .12, z + .12, 0, 'Y'); A.end();
    const yS = BELL + 3.8;   /* dessus des sommiers : les cloches pendent dans le haut des baies */
    A.begin('ar_wood'); A.tint(.38, .28, .19); for (const x of [-9.7, -6.3]) for (const z of [-21.4, -19.4]) A.box(x - .12, x + .12, BELL, yS - .28, z - .12, z + .12); for (const z of [-21.4, -19.4]) A.box(-9.95, -6.05, yS - .28, yS, z - .14, z + .14);
    A.tint(.34, .25, .17); A.box(-8.75, -8.45, yS, yS + .24, -21.6, -19.2); A.box(-7.05, -6.75, yS, yS + .2, -21.6, -19.2); A.end();
    for (const x of [-9.7, -6.3]) for (const z of [-21.4, -19.4]) sol(x - .12, x + .12, BELL, yS, z - .12, z + .12, 'wood');
    A.begin('ar_iron'); A.tint(.22, .21, .2); for (const x of [-8.6, -6.9]) for (const s of [-1, 1]) A.box(x - .04, x + .04, yS - .1, yS + .02, -20.4 + s * .18 - .02, -20.4 + s * .18 + .02); A.end();   /* [notes-1205] étriers des cloches en lot plein (la cloche flottait sous le joug en qualité basse) */
    bell(-8.6, -20.4, yS - .1, .62); bell(-6.9, -20.4, yS - .1, .42); k.disc(-8.6, -20.4, .66, yS - .86, yS - .05, 'metal'); k.disc(-6.9, -20.4, .46, yS - .62, yS - .05, 'metal');
    A.begin('ar_wood'); A.tint(.36, .26, .18); A.box(-8.64, -8.56, yS + .02, yS + .1, -21.9, -21.6); A.end(true);
    A.begin('ar_cloth'); A.tint(.74, .64, .48); A.rod(-8.6, yS + .04, -21.86, -8.6, BELL + .04, -21.86, .016, 5); A.tint(.62, .18, .14); A.rod(-8.6, BELL + 1.25, -21.86, -8.6, BELL + 1.6, -21.86, .045, 8);
    A.tint(.7, .6, .45); for (let q = 0; q < 3; q++) { const rq = .16 + q * .04, cx = -8.84, cz = -22.12, hy = BELL + .02 + q * .03; for (let i = 0; i < 10; i++) { const a0 = i / 10 * TAU, a1 = (i + 1) / 10 * TAU; A.rod(cx + Math.cos(a0) * rq, hy, cz + Math.sin(a0) * rq, cx + Math.cos(a1) * rq, hy, cz + Math.sin(a1) * rq, .016, 4); } } A.rod(-8.6, BELL + .04, -21.86, -8.66, BELL + .05, -21.92, .016, 4); A.end(true);
    /* lampes : une par palier, à 1,9 m environ au-dessus du plancher ; une au pied ; une au rez */
    wallLamp('z', ix0, 1, -22.65, yNW + 1.95); wallLamp('x', iz1, -1, -10.65, ySW + 1.77); wallLamp('z', ix1, -1, -22.65, P + 2.1); wallLamp('x', iz1, -1, -7.5, P + 2.1); wallLamp('x', iz1, -1, -8, BELL + .9);
    crates(-7.6, -18.05, P, r, 2, .8);
    pyramid(x0, x1, z0, z1, TOPW, 4.2, { beams: false });
  });
  yield;

  /* ---------- 10. cloître : arcades sur deux niveaux, galeries voûtées, préau, puits ---------- */
  room('cloitre', r => {
    /* bahut de 0,7 m ; baie ouverte au milieu des côtés nord, sud et est, et au nord-ouest devant l'escalier de la citerne (le côté ouest longe la trémie : fermé) */
    const sides = [['x', -20.3, -19.7, .3, 13.7, [0, 3]], ['x', -6.3, -5.7, .3, 13.7, [3]], ['z', -.3, .3, -20.3, -5.7, []], ['z', 13.7, 14.3, -20.3, -5.7, [3]]];
    for (const [ax, c0, c1, u0, u1, open] of sides) { const corner = ax === 'z', a0 = corner ? u0 + 1.05 : u0 + .2, a1 = corner ? u1 - 1.05 : u1 - .2, bw = (a1 - a0) / 7, edges = []; for (let i = 0; i <= 7; i++) edges.push(a0 + bw * i);
      const hsG = [], hsU = []; for (let i = 0; i < 7; i++) { hsG.push({ a: edges[i], b: edges[i + 1], y0: open.includes(i) ? P : 9.1, y1: 10.5 + bw / 2, sp: 10.5 }); hsU.push({ a: edges[i], b: edges[i + 1], y0: 13.55, y1: 14.6 + bw / 2, sp: 14.6 }); }
      const ends = corner ? { endA: 1, endB: 1 } : {};
      wall(ax, c0, c1, u0, u1, P, UP, hsG, { m: 'ar_ashlar', tone: 1.02, cap: false, ...ends }); wall(ax, c0, c1, u0, u1, UP, 15.6, hsU, { m: 'ar_ashlar', tone: 1.02, ...ends });
      for (let i = 1; i < 7; i++) { const u = edges[i], [x, , z] = P3(ax, u, 0, (c0 + c1) / 2); colonnette(x, z, open.includes(i - 1) || open.includes(i) ? P : 9.1, 10.5, .17); colonnette(x, z, 13.55, 14.6, .15); } }
    /* galeries basses voûtées (arcs-doubleaux), angles à plafond de pierre ; tympans aux bouts */
    A.vault('x', -.3, 14.3, -24, -20.3, 11.5, 12.1, { m: 'ar_plaster', rib: 3.3, ends: true, tone: .98 }); A.vault('x', -.3, 14.3, -5.7, -2, 11.5, 12.1, { m: 'ar_plaster', rib: 3.3, ends: true, tone: .98 });
    A.vault('z', -20.3, -5.7, -4, -.3, 11.5, 12.1, { m: 'ar_plaster', rib: 3.3, ends: true, tone: .98 }); A.vault('z', -20.3, -5.7, 14.3, 18, 11.5, 12.1, { m: 'ar_plaster', rib: 3.3, ends: true, tone: .98 });
    A.begin('ar_ashlar'); A.tint(.86, .82, .76); for (const [x0, x1, z0, z1] of [[-4, -.3, -24, -20.3], [14.3, 18, -24, -20.3], [-4, -.3, -5.7, -2], [14.3, 18, -5.7, -2]]) A.quad(x0, 12.12, z0, x1, 12.12, z0, x1, 12.12, z1, x0, 12.12, z1); A.end();
    /* planchers des galeries hautes (sur les voûtes), appentis */
    slab(-4, 18, -24, -20.3, UP, { th: .45, under: false }); slab(-4, 18, -5.7, -2, UP, { th: .45, under: false }); slab(-4, -.3, -20.3, -5.7, UP, { th: .45, under: false }); slab(14.3, 18, -20.3, -5.7, UP, { th: .45, under: false });
    leanTo('x', -4.2, 18.2, -19.4, -24, 15.6, 16.25); leanTo('x', -4.2, 18.2, -6.6, -2, 15.6, 16.25); leanTo('z', -24, -2, .6, -4, 15.6, 16.25); leanTo('z', -24, -2, 13.4, 18, 15.6, 16.25);
    /* préau : puits (margelle, potence, poulie, corde jusqu'au seau ; l'autre brin amarré au poteau), buis en carrés, deux cyprès */
    const wx = 4.5, wz = -13; A.wellCurb(wx, wz, P - .12, .62, .82, .3, 0, true);
    A.begin('ar_iron'); A.tint(.28, .26, .25); for (const s of [-1, 1]) { A.rod(wx + s * .78, P + .7, wz, wx + s * .78, P + 2.55, wz, .035, 6); A.rod(wx + s * .78, P + 2.55, wz, wx + s * .2, P + 2.95, wz, .03, 5); } A.rod(wx - .2, P + 2.95, wz, wx + .2, P + 2.95, wz, .03, 5); A.rod(wx, P + 2.95, wz - .06, wx, P + 2.95, wz + .06, .12, 12); A.box(wx - .82, wx - .74, P + 1.3, P + 1.4, wz - .05, wz + .05); A.end();
    A.begin('ar_cloth'); A.tint(.66, .56, .42); A.rod(wx + .12, P + 2.95, wz, wx + .12, P + 1.32, wz, .012, 4); A.rod(wx - .12, P + 2.95, wz, wx - .74, P + 1.36, wz, .012, 4); A.end(true);
    A.begin('ar_wood'); A.tint(.46, .35, .24); A.rod(wx + .12, P + .95, wz, wx + .12, P + 1.22, wz, .15, 10); A.end(); A.begin('ar_iron'); A.tint(.3, .28, .26); A.rod(wx - .02, P + 1.32, wz, wx + .26, P + 1.32, wz, .008, 3); for (const s of [-1, 1]) A.rod(wx + .12 + s * .14, P + 1.32, wz, wx + .12 + s * .152, P + 1.18, wz, .008, 3); for (const f of [.97, 1.2]) A.rod(wx + .12, P + f, wz, wx + .12, P + f + .015, wz, .155, 10); A.end();   /* [notes-1205] anse jusqu'au seau (le seau pendait 10 cm sous sa poignée), lots pleins */
    A.begin('ar_dark'); A.tint(.3); A.quad(wx - .55, P + .3, wz + .55, wx + .55, P + .3, wz + .55, wx + .55, P + .3, wz - .55, wx - .55, P + .3, wz - .55); A.quad(wx - .55, P + .3, wz - .55, wx + .55, P + .3, wz - .55, wx + .55, P + .3, wz + .55, wx - .55, P + .3, wz + .55); A.end();
    for (const [x0, x1, z0, z1] of [[3, 5.4, -18.8, -14.8], [8.6, 11.8, -18.8, -14.8], [3, 5.4, -11.2, -7.2], [8.6, 11.8, -11.2, -7.2]]) { A.begin('ar_leaf'); A.tint(.62, .7, .44); for (let x = x0; x < x1; x += .55) for (const z of [z0, z1]) A.blob(x + .25, P + .25, z, .32, .28); for (let z = z0 + .55; z < z1 - .3; z += .55) for (const x of [x0, x1]) A.blob(x, P + .25, z + .25, .32, .28); A.end(true); }
    for (const [x, z] of [[12.9, -18.6], [12.9, -7.4]]) cypress(x, z, P - .12, .8);
    /* trémie de la citerne : l'escalier remplit la trémie d'un bout à l'autre ; garde-corps sur le grand côté et au bas ; on sort par la baie nord */
    A.stairs(1.25, -8.5, 1.54, 'z-', UG, P - .12, { walls: false }); rail('z', 2.18, -19, -8.5, P - .12); rail('x', -8.44, .5, 2, P - .12);
    /* vie : brancards, caisses, bancs dans les galeries (contre les murs, jamais devant une porte) */
    /* [notes-1205] note 14 : la caisse seule de la galerie est (17,4 ; -12,2) est retirée ; notes 12-13 : les deux lits de camp couchés dans la galerie sud
       sont retirés ; notes 11 et 15 : les bancs sont adossés aux murs (galerie sud contre le mur du réfectoire, galerie nord contre l'église, hors de l'angle) ;
       note 10 : la table qui coupait la galerie ouest est poussée contre le mur (2,75 m de passage). Tirages : mêmes appels qu'avant (deux r() des lits en moins
       compensés par deux tirages perdus), la suite du cloître ne bouge pas. */
    for (const [x, z] of [[-3.4, -14.6], [-3.4, -16.2]]) crates(x, z, P, r, 1, .7); r(); r(); r();   /* tirages de la caisse retirée */
    r(); r();   /* tirages des deux lits retirés */
    bench(11, -23.77, P, 'x', 1.8, r, -1); bench(2, -2.23, P, 'x', 1.8, r, true); table(-3.5, -8.2, P, .9, 1.6, r);
    wallLamp('x', -24, 1, 8.5, P + 2.1); wallLamp('x', -2, -1, 9, P + 2.1); wallLamp('z', -4, 1, -13.6, P + 2.1); wallLamp('z', 18, -1, -13, P + 2.1);
  });
  yield;

  /* ---------- 11. petit mobilier propre aux bâtiments conventuels et au poste ---------- */
  /* râtelier de fusils contre un mur (ax : direction du mur), poêle à bois et son tuyau jusqu'au plafond, carte punaisée */
  const rack = (ax, x, z, y, L, r) => { const a = ax === 'x', hl = L / 2; A.begin('ar_wood'); A.tint(.46, .34, .24); for (const e of [-hl, hl - .06]) a ? A.box(x + e, x + e + .06, y, y + 1.3, z - .12, z + .12) : A.box(x - .12, x + .12, y, y + 1.3, z + e, z + e + .06); a ? (A.box(x - hl, x + hl, y + .08, y + .16, z - .16, z + .16), A.box(x - hl, x + hl, y + 1.08, y + 1.16, z - .06, z + .06)) : (A.box(x - .16, x + .16, y + .08, y + .16, z - hl, z + hl), A.box(x - .06, x + .06, y + 1.08, y + 1.16, z - hl, z + hl)); A.end();
    A.begin('ar_iron'); A.tint(.2, .2, .19); for (let u = -hl + .2; u < hl - .12; u += .2) { if (r() < .2) continue; const [px, pz] = a ? [x + u, z] : [x, z + u]; A.rod(px, y + .16, pz, px + (a ? 0 : .03), y + 1.25, pz + (a ? .03 : 0), .018, 4); } A.end();   /* [notes-1205] fusils en lot plein */ a ? k.col(x - hl, x + hl, y, y + 1.3, z - .16, z + .16, 'wood') : k.col(x - .16, x + .16, y, y + 1.3, z - hl, z + hl, 'wood'); };
  const stove = (x, z, y, yC) => { A.begin('ar_iron'); A.tint(.2, .19, .18); A.box(x - .3, x + .3, y + .12, y + .78, z - .25, z + .25); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.box(x + sx * .26 - .03, x + sx * .26 + .03, y, y + .12, z + sz * .21 - .03, z + sz * .21 + .03); A.rod(x, y + .78, z, x, yC, z, .065, 8); A.box(x - .1, x + .1, yC - .03, yC, z - .1, z + .1); A.end(); k.col(x - .3, x + .3, y, y + .78, z - .25, z + .25, 'metal'); };
  const board = (ax, c, s, u, y, w, h, tone = [.86, .82, .7]) => { const [x0, , z0] = P3(ax, u - w / 2, 0, c), [x1, , z1] = P3(ax, u + w / 2, 0, c + s * .03); A.begin('ar_wood'); A.tint(.4, .3, .22); A.box(Math.min(x0, x1), Math.max(x0, x1), y, y + h, Math.min(z0, z1), Math.max(z0, z1)); A.end(); const [a0, , b0] = P3(ax, u - w / 2 + .05, 0, c + s * .03), [a1, , b1] = P3(ax, u + w / 2 - .05, 0, c + s * .042); A.begin('ar_cloth'); A.tint(...tone); A.box(Math.min(a0, a1), Math.max(a0, a1), y + .05, y + h - .05, Math.min(b0, b1), Math.max(b0, b1)); A.end(true); };
  /* pupitre de copiste (plateau incliné), lit de cellule, coffre, tabouret */
  const desk = (x, z, y, r) => { A.begin('ar_wood'); const v = .85 + .2 * r(); A.tint(.5 * v, .37 * v, .26 * v); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.box(x + sx * .45 - .03, x + sx * .45 + .03, y, y + .74, z + sz * .28 - .03, z + sz * .28 + .03); A.ext('z', [[z - .32, y + .74], [z + .32, y + .74], [z + .32, y + .98], [z - .32, y + .8]], x - .5, x + .5); A.end(); k.col(x - .5, x + .5, y, y + .95, z - .32, z + .32, 'wood'); };
  const chest = (x, z, y, ax, r) => { const a = ax === 'x', hx = a ? .45 : .25, hz = a ? .25 : .45; A.begin('ar_wood'); const v = .8 + .25 * r(); A.tint(.46 * v, .32 * v, .2 * v); A.box(x - hx, x + hx, y, y + .45, z - hz, z + hz); A.tint(.3, .22, .15); A.box(x - hx - .01, x + hx + .01, y + .42, y + .5, z - hz - .01, z + hz + .01); A.end(); k.col(x - hx, x + hx, y, y + .5, z - hz, z + hz, 'wood'); };
  const stool = (x, z, y, r, down) => { A.begin('ar_wood'); A.tint(.5, .38, .27); if (down) { A.box(x - .2, x + .2, y, y + .04, z - .2, z + .2); A.rod(x - .15, y + .1, z - .15, x - .15, y + .1, z + .3, .02, 4); A.rod(x + .15, y + .1, z - .15, x + .15, y + .1, z + .3, .02, 4); A.box(x - .2, x + .2, y, y + .2, z + .3, z + .34); } else { A.box(x - .2, x + .2, y + .42, y + .46, z - .2, z + .2); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.box(x + sx * .15 - .02, x + sx * .15 + .02, y, y + .42, z + sz * .15 - .02, z + sz * .15 + .02); } A.end(); };   /* [notes-1205] lot plein : visible en qualité basse */
  /* paravent d'hôpital : cadre de tubes, toile à deux faces qui pend en léger ventre, ourlet lesté en bas */
  const screen = (ax, x, z, y, L) => { const a = ax === 'x', hl = L / 2, H = 1.75, P2 = (u, w) => (a ? [x + u, z + w] : [x + w, z + u]); A.begin('ar_iron'); A.tint(.62, .64, .62); for (const e of [-hl, hl]) { const [px, pz] = P2(e, 0); A.rod(px, y, pz, px, y + H, pz, .016, 5); for (const f of [-1, 1]) { const [fx, fz] = P2(e, f * .22); A.rod(px, y + .02, pz, fx, y + .02, fz, .014, 4); } } { const [ax0, az0] = P2(-hl, 0), [ax1, az1] = P2(hl, 0); A.rod(ax0, y + H, az0, ax1, y + H, az1, .014, 5); A.rod(ax0, y + .32, az0, ax1, y + .32, az1, .01, 4); } A.end();   /* [notes-1205] cadre en lot plein (la toile flottait en qualité basse) */
    A.begin('ar_cloth'); A.tint(.9, .9, .86); const nu = 6, nv = 4; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = -hl + .03 + (L - .06) * i / nu, u1 = -hl + .03 + (L - .06) * (i + 1) / nu, v0 = y + .38 + (H - .44) * j / nv, v1 = y + .38 + (H - .44) * (j + 1) / nv, bw = (u, v) => .035 * Math.sin(Math.PI * (u + hl) / L) * Math.sin(Math.PI * (v - y - .38) / (H - .44)) + .012 * Math.sin(u * 9);
      for (const sg of [-1, 1]) { const p = (u, v) => { const [qx, qz] = P2(u, sg * .004 + bw(u, v)); return [qx, v, qz]; }; QO(p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1), ...(a ? [0, 0, sg] : [sg, 0, 0])); } }
    A.tint(.74, .74, .7); { const [h0x, h0z] = P2(-hl + .03, 0), [h1x, h1z] = P2(hl - .03, 0); A.rod(h0x, y + .4, h0z, h1x, y + .4, h1z, .016, 5); } A.end(true);
    const [c0x, c0z] = P2(-hl, -.05), [c1x, c1z] = P2(hl, .05); k.col(Math.min(c0x, c1x), Math.max(c0x, c1x), y, y + H, Math.min(c0z, c1z), Math.max(c0z, c1z), 'wood'); };
  const drip = (x, z, y) => { A.begin('ar_iron'); A.tint(.6, .62, .62); A.rod(x, y, z, x, y + 1.85, z, .014, 5); A.rod(x, y + 1.85, z, x + .22, y + 1.85, z, .01, 4); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU; A.rod(x, y + .02, z, x + Math.cos(a) * .25, y + .02, z + Math.sin(a) * .25, .012, 4); } A.rod(x + .22, y + 1.85, z, x + .22, y + 1.82, z, .008, 3); A.end();   /* [notes-1205] pied en lot plein (la poche flottait), crochet de la poche */ A.begin('ar_dark'); A.tint(4.5, 5.2, 5.4); A.box(x + .17, x + .27, y + 1.55, y + 1.82, z - .05, z + .05); A.end(); };
  /* (lanterne pendue à une solive : hang(), définie plus haut avec wallLamp) [notes-1205] */
  /* cyprès (fût étroit de feuillage sombre) planté sur sa motte */
  /* triangle tourné vers o (le sens des sommets fait la normale) */
  const triO = (a, b, c, o) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; ((uy * wz - uz * wy) * o[0] + (uz * wx - ux * wz) * o[1] + (ux * wy - uy * wx) * o[2] >= 0) ? A.tri(...a, ...b, ...c) : A.tri(...a, ...c, ...b); };
  /* maillage lisse posé directement (normales et coordonnées de texture choisies ici, lumière cuite comme les pièces du kit) */
  class PF { constructor(a, n) { this.a = a; this.n = n; this.count = a.length / n; this.itemSize = n; } getX(i) { return this.a[i * this.n]; } getY(i) { return this.a[i * this.n + 1]; } getZ(i) { return this.a[i * this.n + 2]; } }
  class PI { constructor(a) { this.a = a; this.count = a.length; } getX(i) { return this.a[i]; } }
  const pvEmit = (m, M, fine) => { const { p: Pp, n: Nn, c: Cc, u: Uu, i: Ii } = M; if (!Pp.length) return; const n = Pp.length / 3, B = A.bake, o = [1, 1, 1], col = new Float32Array(n * 3); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { const x = Pp[i * 3], y = Pp[i * 3 + 1], z = Pp[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; if (B) B(x, y, z, Nn[i * 3 + 1], o); for (let q = 0; q < 3; q++) col[i * 3 + q] = Cc[i * 3 + q] * (B ? o[q] : 1); }
    const un = A.under && A.under((x0 + x1) / 2, (z0 + z1) / 2, y1) ? 1 : 0;
    k.ops.push({ t: 'g', m, g: { attributes: { position: new PF(new Float32Array(Pp), 3), normal: new PF(new Float32Array(Nn), 3), uv: new PF(new Float32Array(Uu), 2), color: new PF(col, 3) }, index: new PI(n > 65000 ? new Uint32Array(Ii) : new Uint16Array(Ii)) },
      x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: Math.max(.1, (y1 - y0) / 2), fine: fine ? 1 : 0, under: un }); A.tris += Ii.length / 3; A.pieces++; };
  const mesh = () => ({ p: [], n: [], c: [], u: [], i: [] }), mv = (M, x, y, z, nx, ny, nz, c, u, v) => { M.p.push(x, y, z); M.n.push(nx, ny, nz); M.c.push(c[0], c[1], c[2]); M.u.push(u, v); return M.p.length / 3 - 1; };
  /* feuille de vigne à cinq pointes, à plat sur la haie, tournée vers n (éventail de 4 triangles, légèrement creusée) */
  const vineLeaf = (c, n, s) => { const l = Math.hypot(n[0], n[1], n[2]) || 1, nx = n[0] / l, ny = n[1] / l, nz = n[2] / l; let ux = -nx * ny, uy = 1 - ny * ny, uz = -nz * ny; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const rx = uy * nz - uz * ny, ry = uz * nx - ux * nz, rz = ux * ny - uy * nx, Q3 = (a, b, d) => [c[0] + rx * a * s + ux * b * s - nx * d * s, c[1] + ry * a * s + uy * b * s - ny * d * s, c[2] + rz * a * s + uz * b * s - nz * d * s];
    const B = Q3(0, -.5, 0), L1 = Q3(-.5, -.08, .1), L2 = Q3(-.36, .36, .08), T = Q3(.04, .56, .1), R2 = Q3(.38, .34, .08), R1 = Q3(.5, -.1, .1);
    for (const [p, q] of [[L1, L2], [L2, T], [T, R2], [R2, R1]]) triO(B, p, q, [nx, ny, nz]); };
  /* vigne en rangs (taille en cordon) : piquets de bois brut, trois fils, ceps tordus et leurs bras le long du fil bas, haie de feuillage continue
     (profil bosselé, texture de feuilles serrées), feuilles à cinq pointes posées dessus, grappes pendues sous la haie ; suite aléatoire propre au rang */
  const vineRow = (x0, x1, z, y, r) => { const keep = A.r, rr = RS('vin' + z + x0), R = (a, b) => a + rr() * (b - a); A.r = rr; void r;
    A.begin('ar_wood'); const nP = Math.max(1, Math.round((x1 - x0) / 2.4)); for (let i = 0; i <= nP; i++) { const x = x0 + (x1 - x0) * i / nP, e = i === 0 || i === nP, v = .85 + .25 * rr(); A.tint(.44 * v, .35 * v, .25 * v); A.log(x, y - .05, z, x + R(-.03, .03), y + 1.42, z + R(-.02, .02), e ? .055 : .04, { n: 1, seg: 5, taper: .12, wob: 0 }); } A.end();
    A.begin('ar_iron'); A.tint(.46, .45, .42); for (const h of [.6, .95, 1.3]) A.rod(x0, y + h, z, x1, y + h, z, .005, 3); A.end(true);
    A.begin('ar_wood'); for (let x = x0 + .55; x < x1 - .3; x += 1.15) { const xx = x + R(-.1, .1), zz = z + R(-.03, .03), hT = .56 + R(-.03, .03), v = .8 + .3 * rr(); A.tint(.3 * v, .23 * v, .17 * v);
      A.log(xx, y - .03, zz, xx + R(-.07, .07), y + hT, zz + R(-.04, .04), .052, { n: 2, seg: 5, taper: .35, wob: .04 });
      for (const sd of [-1, 1]) A.log(xx, y + hT - .02, zz, xx + sd * R(.42, .56), y + .6 + R(-.02, .02), z, .026, { n: 2, seg: 3, taper: .4, wob: .025, caps: false }); } A.end(true);
    /* haie : profil ovale ouvert en bas (fermé par une bande), bosses de bruit, plus sombre vers le pied */
    const F0 = -2.15, F1 = 2.15, yc = y + 1.03, ry = .44, rz = .23, ph = rr() * 50;
    const kk = (x, f) => { const e = Math.min(1, Math.max(0, Math.min(x - x0, x1 - x)) / .35), cf = Math.cos(f); return (.78 + .22 * e) * (1 + .42 * (noise2(x * 2.3 + ph, f * 1.4 + z) - .5) + .24 * (noise2(x * 5.1 - ph, f * 3.1) - .5)) * (cf > .6 ? 1 + .45 * (noise2(x * 1.9 + ph, 7.3) - .4) : cf < -.3 ? 1 + .3 * (noise2(x * 2.7 - ph, 3.1) - .5) : 1); };
    const surf = (x, f) => { const k3 = kk(x, f), cf = Math.cos(f), sf = Math.sin(f), nl = Math.hypot(cf / ry, sf / rz); return [yc + cf * ry * k3, z + sf * rz * k3, cf / ry / nl, sf / rz / nl]; };
    { const M = mesh(), NA = 8, st = .3, nS = Math.max(2, Math.round((x1 - x0 - .2) / st)), row = NA + 1;
      for (let s = 0; s <= nS; s++) { const x = x0 + .1 + (x1 - x0 - .2) * s / nS, g = .82 + .36 * noise2(x * .7 + ph, z), yel = clamp((noise2(x * .45 + ph, z * 3) - .62) * 4, 0, 1);
        for (let a = 0; a <= NA; a++) { const f = F0 + (F1 - F0) * a / NA, cf = Math.cos(f), sf = Math.sin(f), k2 = kk(x, f);
          const py = yc + cf * ry * k2, pz = z + sf * rz * k2, nl = Math.hypot(cf / ry, sf / rz), sh = .62 + .38 * clamp((cf + .6) / 1.3, 0, 1);
          mv(M, x, py, pz, 0, cf / ry / nl, sf / rz / nl, [(.5 + .2 * yel) * g * sh, .62 * g * sh, (.34 - .12 * yel) * g * sh], x / 1.05, (f - F0) * .3); } }
      for (let s = 0; s < nS; s++) for (let a = 0; a < NA; a++) { const i0 = s * row + a, i1 = i0 + 1, j0 = i0 + row, j1 = j0 + 1; M.i.push(i0, j1, j0, i0, i1, j1); }
      for (let s = 0; s < nS; s++) { const a0 = s * row, b0 = a0 + NA, a1 = a0 + row, b1 = b0 + row; M.i.push(a0, b1, b0, a0, a1, b1); }
      for (const [s, sg] of [[0, -1], [nS, 1]]) { const c0 = s * row, cx = M.p[c0 * 3], ci = mv(M, cx + sg * .06, yc, z, sg, 0, 0, [.3, .38, .2], z * 1.4, yc * 1.4), b0 = M.p.length / 3; for (let a = 0; a <= NA; a++) { const q = (c0 + a) * 3; mv(M, M.p[q], M.p[q + 1], M.p[q + 2], sg * .5, M.n[q + 1], M.n[q + 2], [M.c[q] * .8, M.c[q + 1] * .8, M.c[q + 2] * .8], M.p[q + 2] * 1.4, M.p[q + 1] * 1.4); }
        for (let a = 0; a < NA; a++) sg > 0 ? M.i.push(ci, b0 + a, b0 + a + 1) : M.i.push(ci, b0 + a + 1, b0 + a); }
      pvEmit('ar_pvvine', M, false); }
    A.begin('ar_plant'); for (let x = x0 + .2; x < x1 - .15; x += .26) for (const sd of [-1, 1]) { if (rr() < .3) continue; const xx = x + R(-.06, .06), [py, pz, ny, nz] = surf(xx, sd * R(.45, 1.9)), g = .8 + .35 * rr(), yel = rr() < .12; A.tint((yel ? .42 : .2) * g, (yel ? .38 : .3) * g, .1 * g);
      vineLeaf([xx, py + ny * .012, pz + nz * .012], [R(-.35, .35), ny + R(-.1, .3), nz], R(.11, .15)); } A.end(true);
    A.begin('ar_pvgrape'); for (let x = x0 + .45; x < x1 - .3; x += R(.55, .95)) { const sd = rr() < .5 ? -1 : 1, [py, pz] = surf(x, sd * R(1.95, 2.1)), v = .7 + .2 * rr(); A.tint(v, v, v); A.blob(x, py - .05, z + (pz - z) * .8, .06, .1); } A.end(true);
    A.r = keep; k.col(x0, x1, y, y + 1.3, z - .2, z + .2, 'wood'); };
  /* lavande : touffe faite de petits lobes soudés (contour cassé, normales brouillées) ; dessus gris-violet (c'est lui qui colore le rang de loin et vu
     d'avion), flancs et pied gris-vert ; de près, épis courts et serrés groupés sur le dessus (retirés au loin et en q≥3) ; sans collision : on la traverse */
  const lavRow = (x0, x1, z, y, r) => { const keep = A.r, rr = RS('lav' + z + x0), L = []; A.r = rr; void r;
    for (let x = x0 + .4; x < x1 - .3; x += .74 + .1 * rr()) { const g = .74 + .5 * rr(), ph = rr() * 9, nL = PV_LOW ? 2 : 3, cx = x + (rr() - .5) * .08, cz = z + (rr() - .5) * .1, lobes = [];
      for (let l = 0; l < nL; l++) { const a = ph + l * TAU / nL + (rr() - .5) * .9, d = (l ? .2 : .06) * g; lobes.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d * .8, (.29 + .1 * rr()) * g, (.22 + .11 * rr()) * g, rr() * 9]); }
      L.push(lobes); }
    const M = mesh(), NA = PV_LOW ? 5 : 6, TH = [0, .8, 1.5], VC = [[1.32, .86, 1.95], [.94, .98, .98], [.62, .72, .5]];
    for (const lobes of L) for (const [lx, lz, R0, Ry, ph] of lobes) { const b = M.p.length / 3, v = .9 + .18 * rr(), cy = y - .03;
      for (let t = 0; t < 3; t++) { const th = TH[t], na = t ? NA : 1; for (let a = 0; a < na; a++) { const an = a / NA * TAU + (t & 1) * .5 + ph, j = t ? 1 + .5 * (noise2(an * 1.9 + ph, th * 2.3) - .5) : 1, sx = Math.sin(th) * R0 * j, py = cy + Math.cos(th) * Ry * (t ? .85 + .3 * noise2(an * 2.3 + ph, 5) : 1) + (t ? 0 : .03), px = lx + Math.cos(an) * sx, pz = lz + Math.sin(an) * sx;
          const fz = t ? .6 : .25, nx = Math.sin(th) * Math.cos(an) / R0 + fz * (noise2(an * 3.1 + ph, t * 1.9) - .5) / R0, ny = Math.cos(th) / Ry, nz = Math.sin(th) * Math.sin(an) / R0 + fz * (noise2(an * 2.7 + ph, t * 2.6 + 4) - .5) / R0, nl = Math.hypot(nx, ny, nz), vc = VC[t];
          mv(M, px, py, pz, nx / nl, ny / nl, nz / nl, [vc[0] * v, vc[1] * v, vc[2] * v], (px - pz) * .71, py + (px + pz) * .35); } }
      for (let a = 0; a < NA; a++) M.i.push(b, b + 1 + (a + 1) % NA, b + 1 + a);
      for (let a = 0; a < NA; a++) { const i0 = b + 1 + a, i1 = b + 1 + (a + 1) % NA, j0 = i0 + NA, j1 = i1 + NA; M.i.push(i0, i1, j1, i0, j1, j0); } }
    pvEmit('ar_pvlav', M, false);
    /* épis : fuseaux violets passés (trois pans), courts, serrés sur le haut des lobes, un peu penchés vers le dehors : 18 par touffe */
    A.begin('ar_plant'); for (const lobes of L) for (let q = 0; q < 18; q++) { const [lx, lz, R0, Ry] = lobes[q % lobes.length], an = rr() * TAU, d = Math.sqrt(rr()) * .68 * R0, bx = lx + Math.cos(an) * d, bz = lz + Math.sin(an) * d, by = y - .02 + Ry * .85 * Math.sqrt(Math.max(0, 1 - (d / R0) * (d / R0))), h = .11 + .08 * rr(), lean = .5 * d / R0 * h, tx = bx + Math.cos(an) * lean, tz = bz + Math.sin(an) * lean, ty = by + h, a0 = rr() * TAU, ew = .014 + .006 * rr();
      const e = .62 + .3 * rr(), mix = rr(); A.tint((.44 * mix + .33 * (1 - mix)) * e, (.34 * mix + .26 * (1 - mix)) * e, (.68 * mix + .54 * (1 - mix)) * e); const E = [0, 1, 2].map(i => [bx + Math.cos(a0 + i * TAU / 3) * ew, by, bz + Math.sin(a0 + i * TAU / 3) * ew]), ET = [tx, ty, tz];
      for (let i = 0; i < 3; i++) { const p = E[i], qq = E[(i + 1) % 3]; triO(p, qq, ET, [(p[0] + qq[0]) / 2 - bx, 0, (p[2] + qq[2]) / 2 - bz]); } }
    A.end(true); A.r = keep; };
  /* tente de toile : deux pans en pente (deux faces, trame fine), ourlet lesté au bas, mâts, faîtière, haubans sur piquets */
  const tent = (x, z, ax, y, L = 4.6, W = 3.4, col = [.4, .44, .3]) => { { const cx = ax === 'x' ? L / 2 : W / 2, cz = ax === 'x' ? W / 2 : L / 2, q = k.col(x - cx, x + cx, y + 1.2, y + 7, z - cz, z + cz); q.mm = 0; q.mvo = 1; }   /* on ne monte pas sur une tente */
    const a = ax === 'x', hl = L / 2, hw = W / 2, Hr = 2.35, He = .75, P2 = (u, w) => (a ? [x + u, z + w] : [x + w, z + u]), sag = (u, w) => -.13 * Math.sin(Math.PI * (u + hl) / L) * Math.sin(Math.PI * Math.abs(w) / hw);
    A.begin('ar_cloth'); A.tint(...col); const nu = 8, nw = 4;
    for (const sd of [-1, 1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const u0 = -hl + L * i / nu, u1 = -hl + L * (i + 1) / nu, w0 = sd * (hw * j / nw), w1 = sd * (hw * (j + 1) / nw), Y = w => y + Hr - (Hr - He) * Math.abs(w) / hw;
      const p = (u, w, off) => { const [qx, qz] = P2(u, w), yy = Y(w) + sag(u, w) + off; return [qx, yy, qz]; }, nO = a ? [0, 1, sd * .6] : [sd * .6, 1, 0];
      QO(p(u0, w0, 0), p(u1, w0, 0), p(u1, w1, 0), p(u0, w1, 0), ...nO); QO(p(u0, w0, -.012), p(u1, w0, -.012), p(u1, w1, -.012), p(u0, w1, -.012), -nO[0], -nO[1], -nO[2]); }
    /* pignons (deux faces), rabat de porte relevé */
    for (const se of [-1, 1]) { const u = se * hl; for (const off of [0, -se * .012]) { const [ax0, az0] = P2(u + off, -hw), [ax1, az1] = P2(u + off, hw), [tx, tz] = P2(u + off, 0); const n = a ? [se * (off ? -1 : 1), 0, 0] : [0, 0, se * (off ? -1 : 1)]; const Pa = [ax0, y + He, az0], Pb = [ax1, y + He, az1], Pt = [tx, y + Hr, tz], Pa0 = [ax0, y, az0], Pb0 = [ax1, y, az1];
        if (se > 0) { QO(Pa0, Pb0, Pb, Pa, ...n); const e1 = [Pb[0] - Pa[0], Pb[1] - Pa[1], Pb[2] - Pa[2]], e2 = [Pt[0] - Pa[0], Pt[1] - Pa[1], Pt[2] - Pa[2]], nx = e1[1] * e2[2] - e1[2] * e2[1], nz = e1[0] * e2[1] - e1[1] * e2[0]; (nx * n[0] + nz * n[2] >= 0) ? A.tri(...Pa, ...Pb, ...Pt) : A.tri(...Pa, ...Pt, ...Pb); }
        else { const [d0x, d0z] = P2(u + off, -hw), [d1x, d1z] = P2(u + off, -.45); QO(Pa0, [d1x, y, d1z], [d1x, y + He, d1z], Pa, ...n); const [e0x, e0z] = P2(u + off, .45); QO([e0x, y, e0z], Pb0, Pb, [e0x, y + He, e0z], ...n); const [s0x, s0z] = P2(u + off, -.45), [s1x, s1z] = P2(u + off, .45); QO([s0x, y + He + (Hr - He) * .45 / hw * 0 + 1.25, s0z], [s1x, y + He + 1.25, s1z], Pt, Pt, ...n); QO(Pa, [d1x, y + He, d1z], [s0x, y + He + 1.25, s0z], Pt, ...n); QO([e0x, y + He, e0z], Pb, Pt, [s1x, y + He + 1.25, s1z], ...n); void d0x; void d0z; } } }
    /* murs droits bas (deux faces) */
    for (const sd of [-1, 1]) for (const off of [0, -sd * .012]) { const [ax0, az0] = P2(-hl, sd * hw + off), [ax1, az1] = P2(hl, sd * hw + off); QO([ax0, y, az0], [ax1, y, az1], [ax1, y + He, az1], [ax0, y + He, az0], ...(a ? [0, 0, sd * (off ? -1 : 1)] : [sd * (off ? -1 : 1), 0, 0])); }
    A.tint(col[0] * .7, col[1] * .7, col[2] * .7); for (const sd of [-1, 1]) { const [h0x, h0z] = P2(-hl, sd * (hw + .01)), [h1x, h1z] = P2(hl, sd * (hw + .01)); A.box(Math.min(h0x, h1x) - .01, Math.max(h0x, h1x) + .01, y, y + .06, Math.min(h0z, h1z) - .01, Math.max(h0z, h1z) + .01); } A.end(true);
    A.begin('ar_wood'); A.tint(.46, .38, .28); for (const se of [-1, 1]) { const [px, pz] = P2(se * (hl - .05), 0); A.rod(px, y, pz, px, y + Hr + .12, pz, .04, 6); } { const [r0x, r0z] = P2(-hl, 0), [r1x, r1z] = P2(hl, 0); A.rod(r0x, y + Hr + .01, r0z, r1x, y + Hr + .01, r1z, .03, 5); } A.end();
    A.begin('ar_cloth'); A.tint(.62, .56, .44); for (const se of [-1, 1]) { const [px, pz] = P2(se * (hl - .05), 0), [gx, gz] = P2(se * (hl + 1.3), 0); A.rod(px, y + Hr + .08, pz, gx, y + .05, gz, .014, 4); } for (const sd of [-1, 1]) for (const u of [-hl * .6, 0, hl * .6]) { const [ex, ez] = P2(u, sd * hw), [gx, gz] = P2(u, sd * (hw + .7)); A.rod(ex, y + He, ez, gx, y + .05, gz, .012, 4); }
      /* rabat de porte roulé au-dessus de l'entrée et ses deux liens, coin de toile relevé, cordelette de faîtière qui pend */
      { A.tint(col[0] * .82, col[1] * .82, col[2] * .82); const [r0x, r0z] = P2(-hl - .07, -.55), [r1x, r1z] = P2(-hl - .07, .55); A.rod(r0x, y + He + 1.17, r0z, r1x, y + He + 1.17, r1z, .085, 8); A.tint(.6, .54, .42); for (const w of [-.32, .32]) { const [tx, tz] = P2(-hl - .07, w); A.rod(tx, y + He + 1.3, tz, tx, y + He + 1.04, tz, .095, 6); } const [cx0, cz0] = P2(-hl - .02, .45), [cx1, cz1] = P2(-hl - .32, .62); A.tint(col[0] * .9, col[1] * .9, col[2] * .9); QO([cx0, y, cz0], [cx1, y + .02, cz1], [cx1, y + .5, cz1], [cx0, y + .62, cz0], ...(a ? [-.5, 0, .85] : [.85, 0, -.5])); QO([cx0, y + .62, cz0], [cx1, y + .5, cz1], [cx1, y + .02, cz1], [cx0, y, cz0], ...(a ? [.5, 0, -.85] : [-.85, 0, .5])); }
      A.end(true);
    A.begin('ar_iron'); A.tint(.3, .3, .28); for (const se of [-1, 1]) { const [gx, gz] = P2(se * (hl + 1.3), 0); A.box(gx - .03, gx + .03, y, y + .12, gz - .03, gz + .03); } for (const sd of [-1, 1]) for (const u of [-hl * .6, 0, hl * .6]) { const [gx, gz] = P2(u, sd * (hw + .7)); A.box(gx - .025, gx + .025, y, y + .1, gz - .025, gz + .025); } A.end(true);
    const [c0x, c0z] = P2(-hl, -hw), [c1x, c1z] = P2(hl, hw); k.col(Math.min(c0x, c1x), Math.max(c0x, c1x), y, y + He + .5, Math.min(c0z, c1z), Math.max(c0z, c1z), 'wood'); const [d0x, d0z] = P2(-hl, -hw * .5), [d1x, d1z] = P2(hl, hw * .5); k.col(Math.min(d0x, d1x), Math.max(d0x, d1x), y + He + .5, y + Hr, Math.min(d0z, d1z), Math.max(d0z, d1z), 'wood'); };
  /* bloc de béton antichar (jersey) */
  const jersey = (x, z, y, ax) => { const a = ax === 'x', hl = 1, P2 = (u, w) => (a ? [u, w] : [w, u]); A.begin('ar_ashlar'); A.tint(.72, .72, .7); A.ext(a ? 'z' : 'x',   /* [notes-1205] axe du profil corrigé : le bloc se dessinait x et z permutés (au-dessus de la gorge, et sa collision restait invisible) */ [[(a ? z : x) - .32, y], [(a ? z : x) + .32, y], [(a ? z : x) + .3, y + .22], [(a ? z : x) + .1, y + .4], [(a ? z : x) + .1, y + .82], [(a ? z : x) - .1, y + .82], [(a ? z : x) - .1, y + .4], [(a ? z : x) - .3, y + .22]].map(([w, h]) => [w, h]), a ? x - hl : z - hl, a ? x + hl : z + hl); A.end(); void P2; a ? k.col(x - hl, x + hl, y, y + .82, z - .32, z + .32) : k.col(x - .32, x + .32, y, y + .82, z - hl, z + hl); };
  yield;

  /* ---------- 12. aile ouest : passage voûté depuis la basse-cour, corps de garde, salle d'état-major, chambrée à l'étage ---------- */
  room('aile-ouest', r => {
    const E = 16.8, W0 = -12, W1 = -11.2, E0 = -4.8, E1 = -4;
    wall('z', W0, W1, -16.8, -12.6, P, E, [{ a: -14.95, b: -14.05, y0: 9.5, y1: 10.9, sp: 10.45 }, { a: -15.1, b: -13.9, y0: 13.6, y1: 15.4, sp: 14.8, g: 'clear' }], { m0: 'ar_ashlar', m1: 'ar_plaster' });
    wall('z', W0, W1, -12.6, -9.4, BL, E, [{ a: -11.8, b: -10.2, y0: BL, y1: 9.9, sp: 9.1 }, { a: -11.6, b: -10.4, y0: 13.6, y1: 15.4, sp: 14.8, g: 'clear' }], { m0: 'ar_ashlar', m1: 'ar_plaster' });
    wall('z', W0, W1, -9.4, 10, P, E, [{ a: 4, b: 5.6, y0: P, y1: 10.8, sp: 10, leaf: 1 }, { a: .6, b: 1.6, y0: 9.7, y1: 11.3, sp: 10.8, g: 'clear' }, { a: 7, b: 8, y0: 9.7, y1: 11.3, sp: 10.8, g: 'clear' }, ...[-6, 0, 6.6].map(u => ({ a: u - .55, b: u + .55, y0: 13.6, y1: 15.4, sp: 14.85, g: 'clear' }))], { m0: 'ar_ashlar', m1: 'ar_plaster', endB: 1 });
    wall('z', E0, E1, -16.8, -2, P, E, [{ a: -11.8, b: -10.2, y0: P, y1: 10.8, sp: 10 }, { a: -15.2, b: -14.2, y0: 9.6, y1: 10.9, sp: 10.5 }, { a: -11.8, b: -10.2, y0: UP, y1: 14.9, sp: 14.4 }], { m0: 'ar_plaster', m1: 'ar_ashlar' });
    wall('z', E0, E1, -2, 10, P, E, [{ a: 2.6, b: 4.2, y0: P, y1: 10.8, sp: 10 }], { m: 'ar_plaster', endB: 1 });
    wall('x', -16.8, -16, W1, E0, P, E, [], { m: 'ar_plaster', faces: [1] });
    wall('x', 9.2, 10, W1, E0, P, E, [{ a: -9, b: -7.8, y0: 9.7, y1: 11.3, sp: 10.8, g: 'clear' }, { a: -8.6, b: -7.4, y0: 13.6, y1: 15.4, sp: 14.85, g: 'clear' }], { m0: 'ar_plaster', m1: 'ar_ashlar' });
    wall('x', -13, -12.6, W1, E0, P, UP - .45, [{ a: -7.4, b: -6.2, y0: P, y1: 10.6, sp: 10.05 }], { m: 'ar_plaster', cap: false });
    wall('x', -9.4, -9, W1, E0, P, UP - .45, [{ a: -7.4, b: -6.2, y0: P, y1: 10.6, sp: 10.05 }], { m: 'ar_plaster', cap: false });
    /* le passage descend à la basse-cour : six marches entre les deux cloisons */
    A.stairs(-11.02, -11, 2.96, 'x+', BL, P, { walls: false });
    /* étage : planchers de tomettes sur solives, trémie de l'escalier gardée */
    slab(W1, E0, -16, -9, UP); slab(-9.6, E0, -9, -1.44, UP, { edges: 'x' }); slab(W1, E0, -1.44, 9.2, UP, { edges: 'z' });
    A.stairs(-10.4, -1.44, 1.6, 'z-', P, UP, { walls: false, rail: 1 });
    rail('z', -9.55, -9, -1.44, UP); rail('x', -1.39, W1, -9.6, UP);
    A.begin('ar_plank'); A.tint(.56, .44, .32); A.quad(W1, 16.6, -16, E0, 16.6, -16, E0, 16.6, 9.2, W1, 16.6, 9.2); A.end();
    A.begin('ar_wood'); A.tint(.42, .31, .21); for (let z = -15.2; z < 9; z += 1.9) A.box(W1, E0, 16.38, 16.6, z - .1, z + .1, 0, 'Y'); A.end();
    /* corps de garde */
    cot(-9.9, -15.4, P, 'x', r); cot(-5.9, -15.4, P, 'x', r, 1);   /* [notes-1205] tête contre le mur est */ table(-9.6, -13.8, P, .8, .8, r); stool(-9.6, -14.5, P, r); rack('x', -5.5, -13.25, P, 1.2, r); stove(-10.8, -13.6, P, UP - .45);
    /* passage : tableau de service, lanterne */
    board('x', -12.6, 1, -5.4, P + 1.3, 1.1, .8); wallLamp('x', -12.6, 1, -8.0, P + 1.9); wallLamp('x', -9.4, -1, -10.6, BL + 2.4);
    /* salle d'état-major : table des cartes, poste radio, caisses, bancs */
    table(-7.8, 7.4, P, 2.4, 1.4, r); A.begin('ar_cloth'); A.tint(.82, .78, .62); A.box(-8.9, -6.7, P + .78, P + .785, 6.8, 8); A.end(true); bench(-7.8, 6.35, P, 'x', 2, r, false);
    table(-5.4, 6.8, P, .9, 1.8, r); A.begin('ar_iron'); A.tint(.3, .34, .28); A.box(-5.75, -5.1, P + .78, P + 1.12, 6.2, 6.8); A.box(-5.7, -5.15, P + .78, P + 1.02, 7, 7.5); A.rod(-5.3, P + 1.12, 6.4, -5.3, P + 2.1, 6.4, .006, 3); A.end(true);
    crates(-10.6, 8.4, P, r, 3); crates(-10.6, 7.3, P, r, 2, .8); rack('z', -10.95, 2, P, 1.8, r); board('x', 9.2, -1, -6.5, P + 1.1, 1.6, 1.1, [.8, .78, .66]);
    wallLamp('z', W1, 1, -5.2, 12.5); wallLamp('x', 9.2, -1, -10.3, P + 2.1);
    /* chambrée de l'étage : lits le long du mur ouest, cantines, table */
    for (const z of [-15, -13.6, -12.2, 1.2, 2.6, 4, 5.4]) { cot(-10.0, z, UP, 'x', r); if (r() < .7) chest(-8.6, z, UP, 'z', r); }
    table(-6.2, -3, UP, 1.2, 2, r); stool(-7, -3.4, UP, r); stool(-5.4, -2.2, UP, r, true); crates(-5.4, 8.4, UP, r, 2, .8);
    hang(-8, -13.3, 16.45, 15); hang(-8, 3.8, 16.45, 15); hang(-7, -5.7, 16.45, 15);
    roofG(W0, E1, -16.8, 10, E, 'z', { pitch: .5, over: .35, gm: 'ar_rubble' }); A.cornice('z', W0, -1, -16.8, 10, E - .3); A.cornice('x', 10, 1, W0, E1, E - .3);
  });
  yield;

  /* ---------- 13. aile est : bibliothèque à mezzanine, scriptorium, cuisine à grand âtre, dortoir de cellules à l'étage ---------- */
  room('aile-est', r => {
    const E = 16.8, X0 = 18, X1 = 18.8, X2 = 29.2, X3 = 30, Z0 = -24, Z2 = 9.2, Z3 = 10, cellZ = i => -12 + 2.65 * i;
    wall('z', X0, X1, Z0, -2, P, E, [{ a: -18.4, b: -16.8, y0: P, y1: 10.8, sp: 10, leaf: 1 }, { a: -10, b: -8.4, y0: P, y1: 10.8, sp: 10 }, { a: -5.4, b: -3.8, y0: P, y1: 10.8, sp: 10 }, { a: -17.8, b: -16.6, y0: UP, y1: 14.9, sp: 14.4 }, { a: -10, b: -8.8, y0: UP, y1: 14.9, sp: 14.4 }], { m0: 'ar_ashlar', m1: 'ar_plaster' });
    wall('z', X0, X1, -2, Z3, P, E, [{ a: 3, b: 4.6, y0: P, y1: 10.8, sp: 10 }], { m: 'ar_plaster', endB: 1 });
    const eh = [{ a: -18, b: -16.4, y0: P, y1: 10.8, sp: 10, leaf: -1 }, { a: -4, b: -2.4, y0: P, y1: 10.8, sp: 10 }, { a: -22.2, b: -21, y0: 9.4, y1: 11.6, sp: 11.1, g: 'clear' }, { a: -14.9, b: -13.9, y0: 9.4, y1: 11.6, sp: 11.1, g: 'clear' }, { a: -22.2, b: -21, y0: 13, y1: 15.6, sp: 15.1, g: 'clear' }, { a: -15.4, b: -14.2, y0: 13, y1: 15.6, sp: 15.1, g: 'clear' }, { a: -9.8, b: -8.8, y0: 9.7, y1: 11.4, sp: 10.9, g: 'clear' }, { a: 5.2, b: 6.2, y0: 9.8, y1: 11.3, sp: 10.8, g: 'clear' }];
    for (let i = 0; i < 8; i++) { const zc = cellZ(i) + 1.7; eh.push({ a: zc - .32, b: zc + .32, y0: 13.7, y1: 14.9, sp: 14.6, g: 'clear' }); }
    wall('z', X2, X3, Z0, Z3, P, E, eh, { m0: 'ar_plaster', m1: 'ar_ashlar', endA: 1, endB: 1 });
    wall('x', Z0, -23.2, X1, X2, P, E, [{ a: 26, b: 27.2, y0: 13, y1: 15.6, sp: 15.1, g: 'clear' }], { m0: 'ar_ashlar', m1: 'ar_plaster' });
    wall('x', Z2, Z3, X1, X2, P, E, [{ a: 23, b: 24.2, y0: 9.9, y1: 11.4, sp: 10.9, g: 'clear' }, { a: 25.6, b: 26.4, y0: 13.7, y1: 14.9, sp: 14.55, g: 'clear' }], { m0: 'ar_plaster', m1: 'ar_ashlar' });
    wall('x', -12.4, -12, X1, X2, P, 16.4, [{ a: 19, b: 20.2, y0: UP, y1: 14.8, sp: 14.3 }], { m: 'ar_plaster', cap: false });
    wall('x', -6.4, -6, X1, X2, P, UP - .35, [{ a: 22, b: 23.2, y0: P, y1: 10.6, sp: 10.1 }], { m: 'ar_plaster', cap: false });
    /* dortoir : couloir, cloisons des cellules, portes */
    const dh = []; for (let i = 0; i < 8; i++) dh.push({ a: cellZ(i) + .35, b: cellZ(i) + 1.25, y0: UP, y1: 14.7, sp: 14.25 });
    wall('z', 20.8, 21.2, -12, Z2, UP, 16.4, dh, { m: 'ar_plaster', cap: false });
    for (let i = 1; i < 8; i++) wall('x', cellZ(i) - .08, cellZ(i) + .08, 21.2, X2, UP, 16.4, [], { m: 'ar_plaster', cap: false });
    slab(X1, X2, -12, Z2, UP, { th: .35, wood: true, beams: 'x' });
    /* plafonds de planches sous le comble */
    A.begin('ar_plank'); A.tint(.54, .42, .3); A.quad(X1, 16.4, Z0 + .8, X2, 16.4, Z0 + .8, X2, 16.4, Z2, X1, 16.4, Z2); A.end();
    A.begin('ar_wood'); A.tint(.4, .3, .2); for (let z = -22.4; z < 9; z += 2.1) A.box(X1, X2, 16.16, 16.4, z - .11, z + .11, 0, 'Y'); A.end();
    /* bibliothèque : galeries sur poteaux, escalier de pierre le long de la cloison sud, garde-corps de bois */
    slab(X1, 20.4, -23.2, -12.4, UP, { th: .35, wood: true, edges: 'X' }); slab(20.4, 27.6, -23.2, -21.6, UP, { th: .35, wood: true, edges: 'Z' }); slab(27.6, X2, -23.2, -12.4, UP, { th: .35, wood: true, edges: 'x' });
    A.begin('ar_wood'); A.tint(.42, .31, .21); for (const [x, z] of [[20.32, -21.68], [20.32, -20], [20.32, -14.3], [27.68, -21.68], [27.68, -20.2], [27.68, -14.3]]) { A.box(x - .1, x + .1, P, UP - .35, z - .1, z + .1); A.box(x - .3, x + .3, UP - .5, UP - .35, z - .09, z + .09); } A.end(); for (const [x, z] of [[20.32, -21.68], [20.32, -20], [20.32, -14.3], [27.68, -21.68], [27.68, -20.2], [27.68, -14.3]]) sol(x - .1, x + .1, P, UP - .35, z - .1, z + .1, 'wood');
    A.stairs(27.96, -13.15, 1.5, 'x-', P, UP, { walls: false, rail: -1 });
    rail('z', 20.35, -21.6, -13.95, UP, { wood: true }); rail('x', -21.55, 20.4, 27.6, UP, { wood: true }); rail('z', 27.65, -21.6, -12.4, UP, { wood: true });
    shelf('x', 24, -22.95, P, 9.6, 3, r); shelf('x', 22.6, -20.4, P, 3.2, 3.2, r); shelf('x', 26.05, -20.4, P, 2.9, 3.2, r); shelf('x', 22.4, -14.6, P, 2.8, 3.2, r); shelf('x', 25.6, -14.6, P, 3, 3.2, r);
    shelf('x', 22.2, -22.95, UP, 6, 2.4, r); shelf('z', 18.96, -20.4, UP, 3.6, 2.4, r, .3); shelf('z', 29.04, -18.6, UP, 4, 2.4, r, .3);
    table(22.3, -19.5, P, 2.2, .9, r); table(26.1, -19.5, P, 2.2, .9, r); bench(22.3, -18.75, P, 'x', 1.8, r, false); A.begin('ar_iron'); A.tint(.2, .2, .22); A.box(21.6, 22.1, P + .78, P + .92, -19.8, -19.4); A.end(true);
    A.begin('ar_plank'); for (const [x, z] of [[21.9, -19.6], [22.8, -19.3], [25.6, -19.6], [26.6, -19.4]]) { A.tint(.5 + .2 * r(), .4, .3); A.box(x - .16, x + .16, P + .78, P + .84, z - .12, z + .12); } A.end(true);
    /* globe terrestre : sphère lisse (8 × 12 facettes, mers et terres peintes), axe incliné de 23°, demi-méridien de laiton tenu par deux tourillons et une console sur le pied (l'ancien blob de 20 faces se lisait comme un caillou pâle sur un bâton) */
    { const gx = 28.6, gz = -18.3, cy = P + 1.18, R = .28, tl = 23 / 180 * Math.PI, ax = [Math.sin(tl), Math.cos(tl)], ex = [Math.cos(tl), -Math.sin(tl)];
      A.begin('ar_wood'); A.tint(.4, .3, .2); A.rod(gx, P, gz, gx, P + 1.0, gz, .04, 6); A.box(gx - .16, gx + .16, P, P + .04, gz - .16, gz + .16); A.end();   /* [notes-1205] pied du globe en lot plein, embase */
      const rows = []; for (let i = 0; i <= 8; i++) { const la = (i / 8 - .5) * Math.PI, row = []; for (let j = -1; j <= 13; j++) { const lo = j / 12 * TAU, lx = Math.cos(la) * Math.cos(lo), ly = Math.sin(la), lz = Math.cos(la) * Math.sin(lo), wx = lx * ax[1] + ly * ax[0], wy = -lx * ax[0] + ly * ax[1], land = noise2(lo * 1.3 + 2, la * 2.1) > .55;
        row.push([gx + wx * R, cy + wy * R, gz + lz * R, ...(land ? [.74, .62, .4] : [.32, .44, .52])]); } rows.push(row); }
      A.surface('ar_plant', rows, (px, py, pz) => [px - gx, py - cy, pz - gz], { keep: (i, j) => j >= 1 && j <= 12 }); A.end(true);
      const M = f => [gx + (ex[0] * Math.cos(f) + ax[0] * Math.sin(f)) * .315, cy + (ex[1] * Math.cos(f) + ax[1] * Math.sin(f)) * .315];
      A.begin('ar_iron'); A.tint(.95, .78, .42); for (let i = 0; i < 10; i++) { const [x0, y0] = M((i / 10 - .5) * Math.PI), [x1, y1] = M(((i + 1) / 10 - .5) * Math.PI); A.rod(x0, y0, gz, x1, y1, gz, .011, 4); }
      for (const sg of [1, -1]) A.rod(gx + ax[0] * .25 * sg, cy + ax[1] * .25 * sg, gz, gx + ax[0] * .33 * sg, cy + ax[1] * .33 * sg, gz, .008, 4);
      { const [bx, by] = M(-Math.PI / 2); A.rod(gx, P + .97, gz, bx, by, gz, .012, 4); } A.end(true);
      k.disc(gx, gz, .34, P, P + 1.5, 'wood'); }
    crates(28.5, -22.2, UP, r, 2, .7); hang(24, -18.2, 16.25, 14.2); hang(24, -14, 16.25, 14.4); wallLamp('z', X1, 1, -13.2, UP + 1.9); wallLamp('z', X1, 1, -15.6, P + 2.1);
    /* scriptorium : pupitres sous les fenêtres, poste radio de l'armée, lutrin */
    for (const z of [-11.1, -9.3, -7.5]) { desk(27.9, z, P, r); stool(27.2, z, P, r, r() < .2); } desk(25.6, -11.1, P, r); stool(24.9, -11.1, P, r);
    table(23.4, -11.5, P, 2.2, .8, r); A.begin('ar_iron'); A.tint(.3, .34, .28); A.box(22.6, 23.2, P + .78, P + 1.14, -11.8, -11.3); A.box(23.4, 24.1, P + .78, P + 1.02, -11.8, -11.35); A.rod(22.75, P + 1.14, -11.6, 22.75, P + 2.3, -11.6, .006, 3); A.end(true); stool(23.2, -10.7, P, r);
    A.begin('ar_wood'); A.tint(.45, .33, .23); A.rod(21, P, -7, 21, P + 1.1, -7, .05, 6); A.box(20.7, 21.3, P + 1.05, P + 1.12, -7.25, -6.75); A.end(); k.disc(21, -7, .2, P, P + 1.15, 'wood');
    hang(24, -9.2, 12.12, 11);
    /* cuisine : âtre et hotte, crémaillère et chaudron, batterie de cuivres, grande table, évier de pierre, étagères à pots */
    A.rbox('ar_ashlar', 27.7, X2, P, P + 1.7, -1.4, -.9, { solid: true }); A.rbox('ar_ashlar', 27.7, X2, P, P + 1.7, 2.9, 3.4, { solid: true });
    A.begin('ar_ashlar'); A.tint(.86, .8, .72); A.box(27.5, X2, P + 1.7, P + 2, -1.5, 3.5, 0, 'z'); A.end(); sol(27.5, X2, P + 1.7, P + 2, -1.5, 3.5);
    { const yb = P + 2, yt = UP - .35; A.begin('ar_plaster'); A.tint(.9, .84, .74); QO([27.5, yb, -1.5], [27.5, yb, 3.5], [28.3, yt, 2.6], [28.3, yt, -.6], -1, .5, 0); QO([27.5, yb, -1.5], [28.3, yt, -.6], [X2, yt, -.6], [X2, yb, -1.5], 0, .4, -1); QO([27.5, yb, 3.5], [X2, yb, 3.5], [X2, yt, 2.6], [28.3, yt, 2.6], 0, .4, 1); A.end(); sol(27.7, X2, yb, yt, -1.2, 3.2); }
    A.begin('ar_dark'); A.tint(.5); A.quad(27.75, P + .012, 2.85, X2, P + .012, 2.85, X2, P + .012, -.85, 27.75, P + .012, -.85); A.end();
    A.begin('ar_wood'); A.tint(.3, .22, .15); for (const [a, b] of [[-.5, 2.4], [-.3, 2.2], [0, 2.5]]) A.rod(28.6, P + .08, a, 28.4, P + .12, b, .07, 6); A.end();   /* [notes-1205] bûches en lot plein (les braises restaient seules) */ A.begin('lampA'); for (const z of [.3, 1, 1.7]) A.box(28.5, 28.62, P + .02, P + .08, z, z + .1); A.end();
    A.begin('ar_iron'); A.tint(.2, .19, .18); A.rod(29.05, P, -.6, 29.05, P + 1.7, -.6, .03, 5); for (const yy of [P + .45, P + 1.35]) A.box(29.05, X2, yy - .025, yy + .025, -.63, -.57); A.rod(29.05, P + 1.5, -.6, 28.5, P + 1.5, .9, .025, 4); A.rod(28.5, P + 1.5, .9, 28.5, P + .9, .9, .01, 3); A.rod(28.5, P + .62, .9, 28.5, P + .88, .9, .24, 12); A.end(true);
    A.begin('ar_iron'); A.tint(.24, .22, .2); A.rod(27.38, P + 1.95, -1.3, 27.38, P + 1.95, 3.3, .016, 5); for (const z of [-1.3, 3.3]) A.rod(27.38, P + 1.95, z, 27.5, P + 1.95, z, .014, 4); A.end(true);
    A.begin('ar_iron'); for (let z = -1.05; z < 3.1; z += .48) { const R = .1 + .07 * r(), h = .14 + .12 * r(); A.tint(.82, .44, .24); A.rod(27.38, P + 1.95 - .03, z, 27.38, P + 1.95 - .2, z, .006, 3); A.rod(27.38, P + 1.95 - .2 - h, z, 27.38, P + 1.95 - .2, z, R, 10); } A.end(true);
    table(23.6, .4, P, 3.6, 1.2, r); bench(23.6, -.6, P, 'x', 3, r, false); bench(23.6, 1.4, P, 'x', 3, r, false);
    A.begin('ar_iron'); for (const [x, z, R] of [[22.4, .3, .16], [24.6, .5, .12], [23.8, .2, .1]]) { A.tint(.8, .44, .25); A.rod(x, P + .78, z, x, P + .78 + R * 1.2, z, R, 10); } A.end(true);
    A.rbox('ar_ashlar', X1, 19.6, P, P + .86, -1.6, .6, { solid: true }); A.begin('ar_dark'); A.tint(.55); A.quad(18.95, P + .78, .45, 19.45, P + .78, .45, 19.45, P + .78, -1.45, 18.95, P + .78, -1.45); A.end();
    shelf('x', 26, -5.8, P, 3.8, 2.2, r, .36); A.begin('ar_plaster'); for (let i = 0; i < 9; i++) { A.tint(.7 + .2 * r(), .5 + .2 * r(), .36); A.rod(24.4 + i * .42, P + .44, -5.78, 24.4 + i * .42, P + .44 + .22 + .1 * r(), -5.78, .09, 8); } A.end(true);
    crates(19.6, 6.75, P, r, 2, .8); A.begin('ar_cloth'); for (const [x, z] of [[21.3, 6.3], [22.1, 6.4], [21.7, 5.75]]) { A.tint(.62, .54, .38); A.sack(x, P, z, .7, .45, .32, r() * TAU); } A.end(true);
    A.stairs(19, 8.25, 1.54, 'x+', UG, P, { walls: false, tread: .32 }); rail('x', 7.44, X1, 27, P); wallLamp('x', 9.0, -1, 21, 6.0); wallLamp('x', Z2, -1, 25, 9.1);
    hang(23.6, .4, 12.12, 11.1); hang(20.5, -3.6, 12.12, 11.2);
    /* cellules : lit, coffre, tabouret, crucifix ; certaines fouillées */
    for (let i = 0; i < 8; i++) { const z0 = cellZ(i) + .08, z1 = cellZ(i + 1) - .08, rr = RS('pierrevive:cellule' + i); const nearFlue = i === 4 || i === 5; cot(28.15, i === 4 ? z0 + .55 : z1 - .55, UP, 'x', rr, 1);   /* [notes-1205] tête contre le mur est de la cellule */ if (rr() < .8 && !nearFlue) chest(28.6, z0 + .45, UP, 'x', rr); stool(23.6, z0 + .5 + rr() * (z1 - z0 - 1.2), UP, rr, rr() < .3);
      A.begin('ar_wood'); A.tint(.3, .22, .16); A.box(21.2, 21.24, 14.3, 15.1, (z0 + z1) / 2 + .3 - .03, (z0 + z1) / 2 + .3 + .03); A.box(21.2, 21.24, 14.75, 14.81, (z0 + z1) / 2 + .3 - .2, (z0 + z1) / 2 + .3 + .2); A.end(true);
      if (rr() < .4) { A.begin('ar_cloth'); A.tint(.42, .44, .3); A.sack(25.4, UP, (z0 + z1) / 2, .7, .4, .3, rr() * TAU); A.end(true); } hang(25.2, [-9.8, -7.7, -5.6, -3.5, .7, 2.8, 4.9, 7][i], 16.25, 14.6); }
    A.begin('ar_plaster'); A.tint(.86, .8, .72); A.box(28.2, X2, UP, 16.4, .85, 1.65, 0, 'yY'); A.end(); sol(28.2, X2, UP, 16.4, .85, 1.65); A.chimney(28.7, 1.25, 16.4, 19.2, .8);
    wallLamp('z', 20.8, -1, -7.6, UP + 1.9); wallLamp('z', 20.8, -1, 3.2, UP + 1.9);
    roofG(X0, X3, Z0, Z3, E, 'z', { pitch: .5, over: .35, gm: 'ar_rubble' }); A.cornice('z', X3, 1, Z0, Z3, E - .3); A.cornice('x', Z3, 1, X0, X3, E - .3);
  });
  yield;

  /* ---------- 14. réfectoire devenu hôpital de campagne ---------- */
  room('refectoire', r => {
    const E = 16.8;
    wall('x', -2, -1.2, -4, 18, P, E, [{ a: 6.2, b: 7.8, y0: P, y1: 11.2, sp: 10.4, leaf: 1 }, { a: -2.6, b: -1.4, y0: P, y1: 10.8, sp: 10.2 }], { m0: 'ar_ashlar', m1: 'ar_plaster' });
    const sh = [{ a: 6.2, b: 7.8, y0: P, y1: 11.2, sp: 10.4, leaf: -1 }]; for (const u of [-1.6, 2.6, 11.4, 15.6]) sh.push({ a: u - .6, b: u + .6, y0: P + 2.2, y1: 14.4, sp: 13.8, g: 'clear' });
    wall('x', 9.2, 10, -4, 18, P, E, sh, { m0: 'ar_plaster', m1: 'ar_ashlar' });
    A.begin('ar_plank'); A.tint(.55, .43, .31); A.quad(-4, 15.2, -1.2, 18, 15.2, -1.2, 18, 15.2, 9.2, -4, 15.2, 9.2); A.end();
    A.begin('ar_wood'); A.tint(.4, .3, .2); for (let x = -1.6; x < 17.5; x += 2.75) { A.box(x - .14, x + .14, 14.7, 15.2, -1.2, 9.2, 0, 'Y'); for (const zz of [-1.2, 9.2]) { const s = zz < 0 ? 1 : -1; A.rod(x, 13.6, zz + s * .02, x, 14.75, zz + s * .9, .07, 5); } } A.end();
    /* [notes-1205] note 17 : lits, perfusions, paravents, tables, caisses et tabouret sont refaits dans la salle des malades (22 ter, « salle-des-malades ») ;
       restent ici la lanterne de la table, le poêle et les lanternes de l'allée (lumière cuite inchangée) */
    hang(12.15, 5.2, 14.8, 11.4); stove(17.3, 6.4, P, 15.2);
    for (const x of [1.15, 6.65, 12.15]) hang(x, 3.6, 14.8, 12.2);
    wallLamp('x', 9.2, -1, -3.6, P + 2.2); wallLamp('x', 9.2, -1, 17.4, P + 2.2);
    roofG(-4, 18, -2, 10, E, 'x', { pitch: .5, over: .35, gm: 'ar_rubble' }); A.cornice('x', 10, 1, -4, 18, E - .3);
  });
  yield;

  /* ---------- 15. porterie : porte charretière voûtée, herse relevée, corps de garde ---------- */
  room('porterie', r => {
    const T = 13.4;
    wall('z', -47, -46, -13, -1, BL, T, [{ a: -8.4, b: -5.6, y0: BL, y1: 10.4, sp: 9 }, { a: -10.7, b: -10.3, y0: 8.2, y1: 9.6 }, { a: -3.7, b: -3.3, y0: 8.2, y1: 9.6 }], { m0: 'ar_ashlar', m1: 'ar_plaster', endA: 1, endB: 1 });
    wall('z', -40, -39, -13, -1, BL, T, [{ a: -8.4, b: -5.6, y0: BL, y1: 10.4, sp: 9 }, { a: -10.9, b: -10.1, y0: 8.3, y1: 9.7, sp: 9.4 }, { a: -3.9, b: -3.1, y0: 8.3, y1: 9.7, sp: 9.4 }], { m0: 'ar_plaster', m1: 'ar_ashlar', endA: 1, endB: 1 });
    wall('x', -13, -12, -46, -40, BL, T, [], { m0: 'ar_ashlar', m1: 'ar_plaster' });
    wall('x', -2, -1, -46, -40, BL, T, [], { m0: 'ar_plaster', m1: 'ar_ashlar' });
    wall('x', -9, -8.6, -46, -40, BL, 10.6, [{ a: -43.8, b: -42.6, y0: BL, y1: 9.3, sp: 8.8 }], { m: 'ar_plaster' });
    wall('x', -5.4, -5, -46, -40, BL, 10.6, [{ a: -43.8, b: -42.6, y0: BL, y1: 9.3, sp: 8.8 }], { m: 'ar_plaster' });
    A.vault('x', -46, -40, -8.6, -5.4, 9.4, 10.4, { m: 'ar_rubble', rib: 2, ends: true, tone: .9 });
    for (const [z0, z1] of [[-12, -9], [-5, -2]]) { A.begin('ar_plank'); A.tint(.5, .4, .3); A.quad(-46, 10, z0, -40, 10, z0, -40, 10, z1, -46, 10, z1); A.end(); A.begin('ar_wood'); A.tint(.38, .28, .19); for (let x = -45.2; x < -40.3; x += 1.2) A.box(x - .09, x + .09, 9.8, 10, z0, z1, 0, 'Y'); A.end(); }
    A.begin('ar_ashlar'); A.tint(.8, .76, .7); A.quad(-46, T, -2, -40, T, -2, -40, T, -12, -46, T, -12); A.tint(.6, .56, .5); A.quad(-46, T - .02, -12, -40, T - .02, -12, -40, T - .02, -2, -46, T - .02, -2); A.end();
    for (const [ax, c, u0, u1] of [['z', -46.62, -13, -1], ['z', -39.38, -13, -1], ['x', -12.62, -46.27, -39.73], ['x', -1.38, -46.27, -39.73]]) par(ax, c, u0, u1, T, .45, .74, { merlon: .85, m: 'ar_ashlar', cap: 'ar_ashlar' });
    /* herse relevée dans sa rainure : seules les pointes dépassent sous l'arc */
    A.begin('ar_iron'); A.tint(.22, .21, .2); for (let z = -8.25; z <= -5.7; z += .255) { A.box(-46.53, -46.47, 9.78, 12.9, z - .03, z + .03); A.box(-46.52, -46.48, 9.62, 9.78, z - .014, z + .014); } for (let y = 10.05; y < 12.9; y += .32) A.box(-46.535, -46.465, y, y + .05, -8.36, -5.64); A.end();
    A.begin('ar_dark'); A.tint(.5); for (const z of [-8.4, -5.6]) { const s = z < -7 ? 1 : -1; A.box(-46.55, -46.45, BL, 9, Math.min(z, z + s * .006), Math.max(z, z + s * .006)); } A.end();
    /* vantaux ouverts contre les murs du passage */
    A.doorLeaf('x', -8.42, 1, -45.92, -44.5, BL + .02, 9.8, { col: [.42, .3, .2] }); A.doorLeaf('x', -5.58, -1, -45.92, -44.5, BL + .02, 9.8, { col: [.42, .3, .2] }); k.col(-45.92, -44.5, BL, 9.8, -8.56, -8.46, 'wood'); k.col(-45.92, -44.5, BL, 9.8, -5.54, -5.44, 'wood');
    wallLamp('x', -8.6, 1, -42, BL + 2.05); wallLamp('x', -5.4, -1, -41.9, BL + 2.05);
    /* corps de garde nord et sud */
    cot(-45, -11.2, BL, 'x', r); table(-41.6, -11.2, BL, 1, .8, r); stool(-42.4, -11.2, BL, r); rack('z', -40.25, -10.4, BL, 1.4, r); stove(-45.6, -9.6, BL, 10); hang(-42.8, -10.5, 9.9, 9.2);
    cot(-45, -2.8, BL, 'x', r); crates(-41, -2.8, BL, r, 3); crates(-41, -4, BL, r, 1, .8); A.begin('ar_cloth'); A.tint(.42, .44, .3); A.sack(-44.4, BL, -4.3, .7, .45, .3, .4); A.end(true); hang(-42.8, -3.5, 9.9, 9.2);
  });
  /* ---------- 16. enceinte de la basse-cour : courtine ouest, mur sud percé d'une porte et d'une brèche ---------- */
  room('enceinte', r => {
    wall('z', -45, -43.8, -1, 10.8, BL, 10.2, [], { m: 'ar_rubble', tone: .95 });
    par('z', -44.4, -1, 10.8, 10.2, .2, 1.2, { merlon: .8, m: 'ar_rubble', cap: 'ar_ashlar' });
    wall('x', 10.8, 12, -45, -23, BL, 10.2, [{ a: -31, b: -28, y0: BL, y1: 9.8, sp: 8.3 }], { m: 'ar_rubble', tone: .95, endA: 1 });
    wall('x', 10.8, 12, -23, -21, BL, 9.1, [], { m: 'ar_rubble', tone: .95, endB: 1 });
    wall('x', 10.8, 12, -17.5, -12, BL, 10.2, [], { m: 'ar_rubble', tone: .95, endA: 1, endB: 1 });
    par('x', 11.4, -45, -23, 10.2, .2, 1.2, { merlon: .8, m: 'ar_rubble', cap: 'ar_ashlar' }); par('x', 11.4, -17.5, -12, 10.2, .2, 1.2, { merlon: .8, m: 'ar_rubble', cap: 'ar_ashlar' });
    ruinPar('x', 11.4, -23, -21, 9.1, .5, 1.2, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' }); ruinPar('x', 11.4, -17.5, -16.6, 10.2, .7, 1.2, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' });
    /* brèche : souches de mur, éboulis et pierres de taille tombées des deux côtés (un obus a fait tomber le mur) */
    ruinPar('x', 11.4, -21, -20.3, BL, .9, 1.2, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' }); ruinPar('x', 11.4, -18.2, -17.5, BL, 1, 1.2, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' });
    for (const [x, z, s] of [[-21.6, 9.9, .55], [-20.8, 9.6, .4], [-17, 9.8, .5], [-16.3, 9.5, .35], [-21.4, 13, .5], [-17.2, 13.1, .45], [-23, 12.7, .32]]) A.boulder(x, z, s, { y: BL, m: 'ar_rubble', sx: 1.4 });
    A.begin('ar_ashlar'); for (const [x, z, a] of [[-21.3, 8.8, .3], [-17.4, 14.2, 1.1], [-22.8, 13.9, .7]]) { A.tint(.84); const c = Math.cos(a) * .3, s = Math.sin(a) * .3; A.prism([[x - c + s * .6, z - s - c * .6], [x + c + s * .6, z + s - c * .6], [x + c - s * .6, z + s + c * .6], [x - c - s * .6, z - s + c * .6]], BL, BL + .34); k.col(x - .4, x + .4, BL, BL + .34, z - .4, z + .4); } A.end();
    /* parapet du bout de la terrasse sud (entre l'aile ouest et le mur de la basse-cour) */
    par('z', -11.82, 10, 10.8, P, .95, .36, { m: 'ar_stonewall', cap: 'ar_ashlar' });
    /* tête des murs de la basse-cour : pas de chemin de ronde ici (les gravats de la brèche ne doivent pas y mener) ; gêne de mouvement seul */
    for (const [x0, x1, y0] of [[-45, -22.9, 10.15], [-23, -21, 9.05], [-17.5, -12, 10.15]]) { const q = k.col(x0, x1, y0, 16, 10.8, 12); q.mm = 0; q.mvo = 1; }
    { const q = k.col(-45, -43.8, 10.15, 16, -1, 10.9); q.mm = 0; q.mvo = 1; }
    { const q = k.col(-46.5, -44.9, BL + .95, 16, .6, 10.8); q.mm = 0; q.mvo = 1; }   /* parapet de la rampe le long de la courtine : on ne marche pas dessus */
  });
  yield;

  /* ---------- 17. courtine sur la gorge : chemin de ronde, parapet crénelé, trois tours, escaliers depuis le jardin ---------- */
  room('remparts', r => {
    for (const [z0, z1] of [[-44, -12], [-5, 10]]) par('z', 48.15, z0, z1, RW, 1, .7, { merlon: .95, m: 'ar_ashlar', cap: 'ar_ashlar' });
    for (const [z0, z1] of [[-44, -26], [-24.46, -12], [-5, 7.46]]) par('z', 45.175, z0, z1, RW, .85, .35, { m: 'ar_ashlar', cap: 'ar_ashlar' });
    A.stairs(44.25, -19, 1.5, 'z-', P, RW, { walls: false, rail: -1 }); A.landing(43.5, 45, -26, -24.46, RW, { y0: P }); rail('z', 43.56, -26, -24.46, RW); rail('x', -25.94, 43.5, 45, RW);
    A.stairs(44.25, 2, 1.5, 'z+', P, RW, { walls: false, rail: -1 }); A.landing(43.5, 45, 7.46, 10, RW, { y0: P }); rail('z', 43.56, 7.46, 10, RW);
    const tw = (x0, x1, z0, z1, top, H) => { const t = .8;
      wall('z', x0, x0 + t, z0, z1, RW, top, H.W || [], { m0: 'ar_ashlar', m1: 'ar_plaster', endA: 1, endB: 1 }); wall('z', x1 - t, x1, z0, z1, RW, top, H.E || [], { m0: 'ar_plaster', m1: 'ar_ashlar', endA: 1, endB: 1 });
      wall('x', z0, z0 + t, x0 + t, x1 - t, RW, top, H.N || [], { m0: 'ar_ashlar', m1: 'ar_plaster' }); wall('x', z1 - t, z1, x0 + t, x1 - t, RW, top, H.S || [], { m0: 'ar_plaster', m1: 'ar_ashlar' });
      A.cornice('z', x0, -1, z0, z1, top - .25); A.cornice('z', x1, 1, z0, z1, top - .25); A.cornice('x', z0, -1, x0, x1, top - .25); A.cornice('x', z1, 1, x0, x1, top - .25); pyramid(x0, x1, z0, z1, top, (x1 - x0) * .42, { avoid: [44.3, 45.3, -48, -8.5, 14] }); };
    const door = (a, b) => ({ a, b, y0: RW, y1: 13.7, sp: 13.1 }), loop = (a, b) => ({ a, b, y0: 12.25, y1: 13.6 }), win = (a, b) => ({ a, b, y0: 12.3, y1: 14, sp: 13.5 });
    tw(40, 48.5, -52, -44, 15.4, { W: [door(-48.7, -47.3)], E: [loop(-48.4, -47.6)], S: [door(46, 47.4)] });
    tw(42, 48.5, -12, -5, 15, { W: [win(-9.1, -7.9)], E: [loop(-8.9, -8.1)], N: [door(46, 47.4)], S: [door(46, 47.4)] });
    tw(40, 48.5, 10, 18, 15.4, { W: [win(13.4, 14.6)], E: [loop(13.6, 14.4)], N: [door(46, 47.4)], S: [win(43.6, 44.8)] });
    A.stairs(37.06, -48, 1.4, 'x+', NH, RW, { wallH: .9 });
    /* intérieur des tours : sacs de sable aux meurtrières, mitrailleuse sur trépied, caisses, téléphone de campagne */
    sandbags(47.4, -49.6, 47.4, -46.4, RW, 3, r); crates(41.6, -50.4, RW, r, 2, .8); crates(41.5, -45.8, RW, r, 1, .7); stool(44, -46, RW, r);
    { const x = 46.9, z = -48, y = RW + .62; A.begin('ar_iron'); A.tint(.2, .2, .2); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + .5; A.rod(x, y, z, x - .35 + Math.cos(a) * .3, RW, z + Math.sin(a) * .35, .016, 4); } A.rod(x - .3, y + .06, z, x + .55, y + .06, z, .035, 6); A.box(x - .35, x - .05, y, y + .16, z - .07, z + .07); A.end(); }   /* [notes-1205] pieds du trépied jusqu'au sol (ils s'arrêtaient à 60 cm), lot plein */
    table(43.3, -8.2, RW, .9, 1.6, r); A.begin('ar_iron'); A.tint(.3, .34, .28); A.box(43, 43.6, RW + .78, RW + 1.1, -8.8, -8.3); A.end(true); crates(43.4, -6.4, RW, r, 2, .7); stool(44.1, -8.6, RW, r);
    sandbags(46.2, 16.9, 44.2, 16.9, RW, 3, r); sandbags(47.4, 15.9, 47.4, 13, RW, 3, r); crates(41.5, 16.4, RW, r, 2, .8); crates(42.55, 16.55, RW, r, 1, .7);   /* [notes-1205] caisse poussée au sud (le lit du guetteur longe le mur nord) */
    for (const [x, z, yt, yl] of [[44.3, -48, 15.16, 13.8], [45.3, -8.5, 14.76, 13.6], [44.3, 14, 15.16, 13.8]]) hang(x, z, yt, yl);
  });
  /* ---------- 18. chapelle en ruine de l'oliveraie : murs cassés, gravats, poutres calcinées, figuier dans la nef ---------- */
  room('chapelle-ruine', r => {
    const y = NH;
    /* chevet adossé au rocher du bord : aucun couloir derrière la chapelle */
    ruinPar('x', -53.66, 18, 28, y, 3.4, .7, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' });
    ruinPar('z', 18.35, -53.31, -47.05, y, 3, .7, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' }); ruinPar('z', 27.65, -53.31, -47.05, y, 2.4, .7, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' });
    ruinPar('x', -46.7, 18, 21.9, y, 2.2, .7, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' }); ruinPar('x', -46.7, 24.1, 28, y, 1.8, .7, { broken: true, m: 'ar_rubble', cap: 'ar_rubble' });
    for (const [x, z, s] of [[20, -50.9, .5], [26.2, -50.9, .5], [25.9, -48.2, .4], [17, -49.6, .5], [29, -50.2, .5], [20.2, -45.6, .4]]) A.boulder(x, z, s, { y, m: 'ar_rubble', sx: 1.5 });
    A.begin('ar_ashlar'); for (const [x, z, a] of [[21.3, -48, .4], [24.9, -51.4, 2.2], [29.2, -47.4, .2]]) { A.tint(.82); const c = Math.cos(a) * .32, s = Math.sin(a) * .32; A.prism([[x - c + s * .55, z - s - c * .55], [x + c + s * .55, z + s - c * .55], [x + c - s * .55, z + s + c * .55], [x - c - s * .55, z - s + c * .55]], y, y + .36); k.col(x - .45, x + .45, y, y + .36, z - .45, z + .45); } A.end();
    A.begin('ar_wood'); A.tint(.2, .17, .14); A.log(19.3, y + .13, -48.2, 22.2, y + .13, -50.6, .13); A.log(24.4, y + .12, -48.7, 26.2, y + .61, -50.9, .12); A.end(true);
    A.rbox('ar_ashlar', 22.3, 23.7, y, y + .9, -51.95, -51.15, { solid: true }); A.tree(23.4, -49.6, y, .8);
  });
  yield;
  /* ---------- 19. escaliers du dehors et murets des terrasses (pierre sèche, chaperon de pierre de taille) ---------- */
  room('terrasses', r => {
    const pw = (ax, c, u0, u1, y, h = .9, t = .4) => { if (u1 - u0 > .05) par(ax, c, u0, u1, y, h, t, { m: 'ar_stonewall', cap: 'ar_ashlar', tone: .96 }); };
    /* muret coupé aux escaliers : la coupure s'arrête dans l'axe des murs d'échiffre (aucune encoche à l'angle) */
    const pwG = (ax, c, u0, u1, y, gaps) => { let u = u0; for (const [g, w] of gaps) { pw(ax, c, u, g - w / 2 - .1, y); u = g + w / 2 + .1; } pw(ax, c, u, u1, y); };
    /* basse-cour → plateau : porche de l'église, allée nord, porte de l'aile ouest */
    A.stairs(-14.52, -31, 2.8, 'x+', BL, P); A.stairs(-14.52, -41, 2.4, 'x+', BL, P); A.stairs(-14.52, 4.8, 1.6, 'x+', BL, P);
    pwG('z', -11.8, -44, -38, P, [[-41, 2.4]]);
    /* allée → oliveraie (l'oliveraie domine l'allée de 1,4 m) */
    for (const x of [-9, 23]) A.stairs(x, -41.48, 2.2, 'z-', P, NH);
    pwG('x', -44.2, -12, 40, NH, [[-9, 2.2], [23, 2.2]]); pw('z', -11.8, -52, -44.4, NH);
    /* plateau → vignes → lavandes → verger → carrefour */
    const S1 = [[-8, 2], [7, 2.4], [36, 2]];
    for (const [x, w] of S1) A.stairs(x, 14.52, w, 'z-', T1, P);
    pwG('x', 11.8, -12, 40, P, S1);
    for (const x of [-30, 4, 30]) A.stairs(x, 26.1, 2, 'z-', T2, T1);
    for (const x of [-22, 12, 40]) A.stairs(x, 38.1, 2, 'z-', T3, T2);
    A.stairs(-44.4, 51.1, 1.8, 'x+', 0, T3, { sides: [-1] });          /* le talus du carrefour sert de mur au sud */
    pwG('z', -35.8, 36, 52, T3, [[51.1, 1.8]]);
    /* bords au-dessus de la rampe, du carrefour et de la gorge */
    pw('z', -46.3, .6, 24, BL); pw('z', -46.3, 24, 35.6, T2); pw('x', 35.8, -46.5, -36, T2);
    pw('z', 48.3, 18, 24, T1); pw('z', 48.3, 24, 36, T2);
    pw('x', -3.8, 48.5, 51.4, T3); pw('z', 51.6, -4, 55, T3);
    pw('z', -50.8, -13, 0, BL);
    /* muret rampant du bord ouest de la rampe (suit la pente ; posé en retrait de 2 cm du parement du flanc) */
    { const rh = z => BL * clamp((36 - z) / 36, 0, 1); A.begin('ar_stonewall'); A.tint(.95);
      for (let z = 0; z < 36; z += 1.5) A.ext('z', [[z, rh(z) - .02], [z + 1.5, rh(z + 1.5) - .02], [z + 1.5, rh(z + 1.5) + .9], [z, rh(z) + .9]], -50.98, -50.58); A.end();
      A.begin('ar_ashlar'); for (let z = 0; z < 36; z += 1.5) { A.stoneTint(.86, 1.02); A.ext('z', [[z, rh(z) + .9], [z + 1.5, rh(z + 1.5) + .9], [z + 1.5, rh(z + 1.5) + .98], [z, rh(z) + .98]], -51.01, -50.55); } A.end();
      for (let z = 0; z < 36; z += 1) k.col(-50.98, -50.58, 0, rh(z) + .98, z, z + 1, 'concrete'); }
  });
  yield;

  /* ---------- 20. bord du monde : collines sèches, gorge et rivière hors d'atteinte, murs invisibles ---------- */
  const RIM = 12.55, sst = (e0, e1, v) => { const t = clamp((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const gShift = z => 2.4 * noise2(z * .021, 1.3) + .9 * noise2(z * .07, 4.1);
  const gorgeH = (x, z) => { const xs = x - gShift(z), n = .12 * noise2(x * .3, z * .3);
    if (xs < 50) return 1.2 + n; if (xs < 58) return 1.2 - .5 * (xs - 50) / 8 + n; if (xs < 60) return .7 - .4 * (xs - 58) / 2 + n * .5; if (xs < 68) return .2 + n * .3;
    if (xs < 74) return .3 + 1.1 * (xs - 68) / 6 + n;
    /* falaise d'en face : bancs calcaires en gradins (corniches presque plates de 2 m, ressauts raides), qui suivent le méandre de la gorge */
    /* bancs irréguliers : hauteur de banc variable le long de la gorge, ressauts décalés, ravines (la falaise ne se lit plus comme une toile rayée) */
    const ph = .45 * noise2(z * .11, 2.2) + .25 * noise2(z * .37, xs * .05), terr = b => { const Pd = 6.5 + 4 * noise2(z * .05, 9.3), t = Math.max(0, b) / Pd + ph, f = t - Math.floor(t); return Pd * (Math.floor(t) + f * f * f - ph); };
    const gul = 6 * Math.max(0, noise2(z * .085, 5.5) - .62) * Math.sin(Math.PI * clamp((xs - 74) / 26, 0, 1));
    if (xs < 100) return 1.4 + terr(38.6 * (xs - 74) / 26 + 2.4 * noise2(z * .09, xs * .2) * Math.sin(Math.PI * (xs - 74) / 26)) - gul;
    return 1.4 + terr(38.6) + (xs - 100) * .1 + 2.2 * noise2(x * .04, z * .04) * sst(100, 108, xs); };
  const sBase = x => (x < -55 ? RIM : x < -36 ? 5.95 : 6.55);
  const hillH = (x, z) => { const dx = Math.max(0, Math.abs(x) - 55.5), dz = Math.max(0, Math.abs(z) - 55.5), d = Math.hypot(dx, dz), b0 = z > 0 && dz >= dx ? sBase(x) : RIM, base = b0 + (9.6 - b0) * (1 - Math.exp(-d / 7));
    let y = base + 7 * (1 - Math.exp(-d / 10)) + .2 * d + (2.4 * noise2(x * .04 + 3, z * .04) + .7 * noise2(x * .14, z * .14 + 7)) * Math.min(1, d / 7);
    if (z >= 55.5) { const oz = z - 55.5, e = Math.abs(x + 53 - .004 * oz * oz), rw = 2 + .03 * oz; y = Math.min(y, -.03 - .04 * oz + Math.max(0, e - rw) * 40 / (1 + .6 * oz)); }
    return y; };
  const gW = (x, z) => Math.max(sst(44, 50, x), (1 - sst(55.5, 60, Math.abs(z))) * sst(46, 48, x));
  const Hout = (x, z) => { const w = gW(x, z); if (w <= 0) return hillH(x, z); if (w >= 1) return gorgeH(x, z); return hillH(x, z) * (1 - w) + gorgeH(x, z) * w; };
  const onRoad = (x, z) => z > 55.5 && Math.abs(x + 53 - .004 * (z - 55.5) ** 2) < 2 + .03 * (z - 55.5);
  /* murs invisibles (mouvement seul : les balles, la vue et les grenades passent) */
  const iw = (x0, x1, z0, z1, y0 = -2, y1 = 64) => { const s = k.col(x0, x1, y0, y1, z0, z1); s.mm = 0; s.mvo = 1; return s; };
  for (const [a, b, c, d] of [[-S - 1.2, S + 1.2, -S - 1.2, -S], [-S - 1.2, S + 1.2, S, S + 1.2], [-S - 1.2, -S, -S, S], [S, S + 1.2, -S, S]]) iw(a, b, c, d, -2, 17.9);
  iw(51.8, 52.4, -4.6, S); iw(48.7, 49.3, -S, -4); iw(48.7, 52.4, -4.6, -4);
  iw(-4.75, -3.95, -21.6, -19.2, BELL + 1.35, BELL + 3.95);           /* baie est du clocher : on vise par-dessus l'appui, on n'en sort pas */
  /* chapeaux des crêtes de roche et des talus du bord (rien à escalader au-delà) */
  { const isCap = c => !(FL[c] & F_VOID) && ((MAT[c] === M_ROCK && H[c] >= 10) || (X(Math.floor(c / N)) >= 52 && H[c] >= 5.9 && X(c % N) < 48.6)), done = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) { if (!(j & 63)) yield; for (let i = 0; i < N; i++) { const c = j * N + i; if (done[c] || !isCap(c)) continue; const h = H[c], same = (a, b) => a < N && b < N && !done[b * N + a] && isCap(b * N + a) && H[b * N + a] === h; let w = 1; while (same(i + w, j)) w++; let d = 1; g3: while (j + d < N) { for (let q = 0; q < w; q++) if (!same(i + q, j + d)) break g3; d++; }
      for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) done[(j + b) * N + i + a] = 1; iw(-S + i * G, -S + (i + w) * G, -S + j * G, -S + (j + d) * G, h, 64); } } }
  /* jupes au bord de la grille : du dessus du terrain jusque sous le terrain du dehors (aucune fente entre la carte et les collines) */
  { const side = (ax, w, s, cellAt) => { let m = 0; while (m < N) { const c = cellAt(m); if (FL[c] & F_VOID) { m++; continue; } let t = m + 1; while (t < N) { const q = cellAt(t); if ((FL[q] & F_VOID) || H[q] !== H[c] || WM[q] !== WM[c]) break; t++; }
        const u0 = -S + m * G, u1 = -S + t * G; let lo = 1e9; for (let u = u0; u <= u1 + 1e-6; u += .25) lo = Math.min(lo, ax === 'x' ? Hout(u, w) : Hout(w, u)); lo -= 1.5;
        if (H[c] - lo > .05 && H[c] > .05) { const sh = WSH[WM[c]]; A.sheet(sh[0], ax, w, s, u0, u1, lo, H[c], { ...sh[1], rough: 0, strata: 0, du: 4, dy: 2.5 }); } m = t; } };
    side('x', -S, -1, m => m); side('x', S, 1, m => (N - 1) * N + m); side('z', -S, -1, m => m * N); side('z', S, 1, m => m * N + N - 1); }
  yield;
  /* collines, talus de la route, gorge : un seul relief Hout, en tuiles de 40 m sur un treillis commun (pas de couture entre tuiles) */
  { const lat = (segs, extra) => { const out = new Set(extra); for (const [a, b, s] of segs) for (let v = a; v < b - 1e-6; v += s) out.add(+v.toFixed(3)); out.add(segs[segs.length - 1][1]); return [...out].sort((p, q) => p - q); };
    const XL = lat([[-140, -64, 4], [-64, -36, 1], [-36, 44, 4], [44, 58, 2], [58, 104, 1], [104, 140, 4]], [-55.5, 55.5]), ZL = lat([[-140, -64, 4], [-64, -52, 1], [-52, 52, 4], [52, 72, 1], [72, 140, 4]], [-55.5, 55.5]);
    const TB = [[-140, -55.5, -140, 140], [-55.5, 48, -140, -55.5], [-55.5, 48, 55.5, 140], [48, 140, -140, 140]], up = () => [0, 1, 0];   /* quatre pièces : peu d'appels de dessin */
    /* voile de distance (perspective aérienne) : le relief du dehors pâlit et rosit en s'éloignant, la gorge prend de la profondeur */
    const tone = (x, y, z) => { const c = tone0(x, y, z), dd = Math.max(0, Math.abs(x) - 54, Math.abs(z) - 55), hf = .5 * (1 - Math.exp(-dd / 60)), H2 = [.9, .88, .96]; return [c[0] * (1 - hf) + H2[0] * hf, c[1] * (1 - hf) + H2[1] * hf, c[2] * (1 - hf) + H2[2] * hf]; };
    const tone0 = (x, y, z) => { const sx = (Hout(x + 1, z) - Hout(x - 1, z)) / 2, sz = (Hout(x, z + 1) - Hout(x, z - 1)) / 2, sl = clamp(Math.hypot(sx, sz) - .55, 0, 1), n = .9 + .16 * noise2(x * .09 + 11, z * .09), d = noise2(x * .05, z * .05 + 3);
      if (onRoad(x, z)) return [.64 * n, .58 * n, .48 * n];
      if (y < .7 && x > 50) return [.8 * n, .76 * n, .68 * n];
      const g = [(.72 + .08 * d) * n, (.66 + .04 * d) * n, (.44 + .02 * d) * n], rk = [.9 * n, .82 * n, .7 * n]; return [g[0] + (rk[0] - g[0]) * sl, g[1] + (rk[1] - g[1]) * sl, g[2] + (rk[2] - g[2]) * sl]; };
    for (const [bx0, bx1, bz0, bz1] of TB) {
      const xs = XL.filter(v => v >= bx0 && v <= bx1), zs = ZL.filter(v => v >= bz0 && v <= bz1), rows = zs.map(z => xs.map(x => { const y = Hout(x, z), c = tone(x, y, z); return [x, y, z, c[0], c[1], c[2]]; }));
      const keepQ = (i, j) => { const xc = (xs[j] + xs[j + 1]) / 2, zc = (zs[i] + zs[i + 1]) / 2; if (!(Math.abs(xc) < 55.5 && Math.abs(zc) < 55.5)) return true; return xc > (zc > -4 ? 51.5 : 48.25); };
      const steep = (i, j) => { const y = [rows[i][j][1], rows[i + 1][j][1], rows[i + 1][j + 1][1], rows[i][j + 1][1]], dmin = Math.min(xs[j + 1] - xs[j], zs[i + 1] - zs[i]); return (Math.max(...y) - Math.min(...y)) / dmin > 1.15; };
      let nk = 0; for (let i = 0; i < zs.length - 1 && !nk; i++) for (let j = 0; j < xs.length - 1; j++) if (keepQ(i, j)) { nk = 1; break; } if (!nk) continue;
      A.surface('ar_rock', rows, up, { keep: (i, j) => keepQ(i, j) && steep(i, j) }); A.surface('ar_pvgrass', rows, up, { keep: (i, j) => keepQ(i, j) && !steep(i, j) }); yield; }
    /* la rivière au fond de la gorge (eau du dehors : elle reflète le ciel) */
    const wr = []; for (let z = -140; z <= 140; z += 4) { const sh = gShift(z); wr.push([60.5, 64, 67.5].map(x => [x + sh, .45, z, .9, .98, .96])); } A.surface('ar_water', wr, up);
  }
  /* oliviers et cyprès sur les collines (hors d'atteinte), rochers dans les pentes */
  room('collines', r => {
    for (const [x, z, s] of [[-62, -30, 1], [-63, 14, 1.1], [-61, 44, 1], [-30, 64, 1], [0, 63, 1.1], [28, 64, .9], [-40, -63, 1], [6, -62, 1]]) A.tree(x, z, Hout(x, z) - .05, s);
    for (const [x, z, s] of [[-60.5, -2, 1.1], [-24, 61, 1.1], [10, 60.5, 1.2], [-12, -61, 1.1]]) cypress(x, z, Hout(x, z) - .05, s);
    for (const [x, z, s] of [[-58.5, 22, .7], [-59, -40, .8], [36, 58.5, .6], [-48, 66, .7], [53.5, 70, .9], [55, -66, .8], [40, -60, .7]]) A.boulder(x, z, s, { y: Hout(x, z) - .25, m: 'ar_rock', sx: 1.3, tone: .86 });
  });
  /* bords : éboulis au pied des parois (posés au sol, avec collisions), buissons au pied et sur les crêtes, affleurements et buissons sur les pentes
     du dehors, rive d'en face boisée, rochers dans la rivière. Buissons = instances du moteur (un seul appel de dessin pour tous). */
  room('bords', r => {
    const R = (a, b) => a + r() * (b - a), lvl = (x, z) => { const c = cAt(x, z); return FL[c] & F_VOID ? -9 : H[c]; };
    const busy = (x, z, y, rad) => Math.abs(lvl(x, z) - y) > .02 || Math.abs(lvl(x + rad, z) - y) > .02 || Math.abs(lvl(x - rad, z) - y) > .02 || Math.abs(lvl(x, z + rad) - y) > .02 || Math.abs(lvl(x, z - rad) - y) > .02 || (FL[cAt(x, z)] & F_RAMP)
      || k.solids.some(q => !q.occ && q.y1 > y + .05 && q.y0 < y + 2.2 && x + rad + .35 > q.x0 && x - rad - .35 < q.x1 && z + rad + .35 > q.z0 && z - rad - .35 < q.z1) || k.spawns.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.4);
    const SHR = [], shrub = (x, y, z, s) => SHR.push([x, y, z, s, r()]);   /* buissons : touffes de feuillage (les instances du moteur restaient claires comme des cailloux au soleil couchant) */
    /* parois du bord : axe le long de la paroi, plan, sens vers le jeu, début, fin, sol, haut de la paroi, gros blocs permis */
    for (const [ax, c, sg, u0, u1, y, top, big] of [['x', -54, 1, -11.5, 39.5, NH, RK, 1], ['x', -52, 1, -46.5, -12.5, BL, RK, 1], ['z', -47, 1, -51.5, -13.8, BL, 10.2, 1], ['z', -55, 1, -19.5, 50, 0, RK, 0], ['x', 55, -1, -35.5, 51.5, T3, 6.6, 1], ['x', 52, -1, -50.5, -36.8, 0, 6, 1]]) {
      const P2 = (u, w) => (ax === 'x' ? [u, w] : [w, u]);
      for (let u = u0 + R(.5, 2.5); u < u1; u += R(3.2, 6.5)) { const s = big ? R(.24, .55) : R(.2, .34), w = c + sg * (s * .9 + R(.08, .3)), [x, z] = P2(u, w); if (busy(x, z, y, s * 1.4)) continue; A.boulder(x, z, s, { y: y - .04, m: 'ar_rock', sx: R(1.1, 1.5), tone: R(.8, .95) });
        if (r() < .7) { const [x2, z2] = P2(u + R(-1.6, 1.6), c + sg * R(.25, .55)); if (!busy(x2, z2, y, .2)) shrub(x2, y - .04, z2, R(.05, .09)); } }
      for (let u = u0 + R(0, 2); u < u1; u += R(1.4, 3.6)) { const [x, z] = P2(u, c - sg * R(.5, 1.6)); if (Math.abs(lvl(x, z) - top) < .05) shrub(x, top - .05, z, R(.07, .14), 1); } }
    /* pentes du dehors : buissons et affleurements (hors d'atteinte, sans ombre cadrée) */
    for (let i = 0; i < 420; i++) { const side = (r() * 4) | 0, t = R(-62, 62), d = R(1.5, 34), x = side === 0 ? -56 - d : side === 1 ? 56 + d : t, z = side === 2 ? -56 - d : side === 3 ? 56 + d : t;
      if (onRoad(x, z) || (x > 46 && gW(x, z) > .3)) continue; shrub(x, Hout(x, z) - .08, z, R(.05, .16), 1); }
    for (let i = 0; i < 26; i++) { const side = (r() * 4) | 0, t = R(-60, 60), d = R(2, 22), x = side === 0 ? -56 - d : side === 1 ? 56 + d : t, z = side === 2 ? -56 - d : side === 3 ? 56 + d : t, s = R(.9, 2.2);
      if (onRoad(x, z) || (x > 46 && gW(x, z) > .3)) continue; A.boulder(x, z, s, { y: Hout(x, z) - s * .4, m: 'ar_rock', sx: R(1.1, 1.8), tone: R(.78, .92) }); }
    /* rive d'en face : chênes verts et cyprès sur les replats, buissons dans les bancs, rochers dans la rivière */
    let nt = 0; for (let z = -60 + R(0, 4); z < 64 && nt < (PV_LOW ? 18 : 32); z += R(3.5, 7)) { for (let tr = 0; tr < 4; tr++) { const x = R(80, 99) + gShift(z), y = Hout(x, z); if (Math.abs(Hout(x + 1.2, z) - Hout(x - 1.2, z)) > 1.4 || Math.abs(Hout(x, z + 1.2) - Hout(x, z - 1.2)) > 1.4) continue; (r() < .3 ? cypress : (a, b, c, d) => A.tree(a, b, c, d))(x, z, y - .05, R(.8, 1.1)); nt++; break; } }
    for (let i = 0, nS = PV_LOW ? 110 : 230; i < nS; i++) { const z = R(-70, 70), x = R(74, 104) + gShift(z), y = Hout(x, z); if (Math.abs(Hout(x + .8, z) - Hout(x - .8, z)) > 2.2) continue; shrub(x, y - .1, z, R(.16, .42), 1); }
    for (let i = 0; i < 14; i++) { const z = R(-60, 60), x = R(60.5, 67.5) + gShift(z), s = R(.4, 1); A.boulder(x, z, s, { y: .1, m: 'ar_rock', sx: R(1.2, 1.7), tone: R(.7, .85) }); }
    { const G2 = new Map(); for (const b of SHR) { const kk = Math.floor(b[0] / 24) * 100 + Math.floor(b[2] / 24); let l = G2.get(kk); if (!l) G2.set(kk, l = []); l.push(b); }
      for (const l of G2.values()) { A.begin('ar_leaf'); for (const [x, y, z, s, q] of l) { const g = .7 + .4 * q; A.tint(.5 * g, .6 * g, .34 * g); A.blob(x, y + s * .5, z, s * 3.4, s * 2.3); } A.end(); } }
  });
  yield;
  /* ---------- 21. souterrain : crypte, citerne, cellier, galerie de la poterne ---------- */
  for (const l of UGL) wallLamp(l[0], l[1], l[2], l[3], l[4]);
  /* crypte : deux nefs voûtées sur une file de colonnes et une architrave (la jonction des deux voûtes est couverte par l'architrave) */
  room('crypte', r => {
    A.vault('z', -36.5, -25.5, 15.5, 19, 5, 6.6, { m: 'ar_rubble', rib: 2.75, tone: .9 }); A.vault('z', -36.5, -25.5, 19, 22.5, 5, 6.6, { m: 'ar_rubble', rib: 2.75, tone: .9 });
    for (const z of [-33.2, -28.8]) { A.column(19, z, UG, 4.7, .3); k.col(18.7, 19.3, UG, 4.7, z - .3, z + .3); }
    A.rbox('ar_ashlar', 18.72, 19.28, 4.7, 5.08, -36.5, -25.5, { b: .04 });
    /* [notes-1205] potence de colonne en lot plein : collier, bras carré, console */
    for (const [x, z, dx] of [[19.62, -33.2, 1], [18.38, -28.8, -1]]) { A.begin('ar_iron'); A.tint(.2, .19, .18); A.box(Math.min(19 + dx * .25, x + dx * .07), Math.max(19 + dx * .25, x + dx * .07), 4.6, 4.645, z - .02, z + .02); A.box(Math.min(19 + dx * .28, 19 + dx * .32), Math.max(19 + dx * .28, 19 + dx * .32), 4.1, 4.7, z - .07, z + .07); A.rod(19 + dx * .31, 4.18, z, 19 + dx * .5, 4.6, z, .014, 4); A.end(); A.lantern(x, 4.3, z); }
    /* tombeaux de pierre (couvercles débordants), un couvercle glissé ; caisses de munitions de l'armée au fond */
    for (const [x0, z0, open] of [[16.1, -35.7, 0], [16.1, -31.6, 1], [20.9, -35.7, 0], [20.9, -31.6, 0]]) { A.rbox('ar_ashlar', x0, x0 + 1, UG, UG + .78, z0, z0 + 2.1, { solid: true, b: .05 }); const sh = open ? .35 : 0; A.rbox('ar_ashlar', x0 - .06, x0 + 1.06, UG + .78, UG + .92, z0 - .06 + sh, z0 + 2.16 + sh, { b: .04 }); A.begin('ar_ashlar'); A.tint(.82); A.box(x0 + .38, x0 + .62, UG + .92, UG + .94, z0 + .3 + sh, z0 + 1.8 + sh); A.end(); }
    crates(21.6, -26.4, UG, r, 3, .8); crates(20.6, -26.3, UG, r, 2, .75); medCrate(17.8, -36.1, UG, 'x', r);
    A.begin('ar_iron'); A.tint(.36, .4, .3); for (const [x, z] of [[22.1, -28.2], [22.1, -27.75]]) A.box(x - .17, x + .17, UG, UG + .46, z - .1, z + .1); A.end(true);
  });
  /* citerne : trois travées voûtées, arcades sur piles dans l'eau noire, chaussée centrale tenue par des garde-corps, bouche du puits du préau */
  room('citerne', r => {
    for (const [a, b] of [[-19.5, -15.42], [-14.92, -11.08], [-10.58, -6.5]]) A.vault('x', 2.5, 13.5, a, b, 4.6, 6.65, { m: 'ar_rubble', rib: 3.67, tone: .86 });
    const ah = [{ a: 2.75, b: 4.15, y0: WF, y1: 4.45, sp: 3.75 }, { a: 4.55, b: 5.65, y0: WF, y1: 4.2, sp: 3.65 }, { a: 6, b: 8, y0: WF, y1: 4.45, sp: 3.45 }, { a: 8.4, b: 11.1, y0: WF, y1: 4.4, sp: 3.05 }, { a: 11.5, b: 13.2, y0: WF, y1: 4.45, sp: 3.6 }];   /* ouvertures jusqu'au pied du mur : pas d'appui à fleur du sol */
    for (const zc of [-15.17, -10.83]) wall('x', zc - .25, zc + .25, 2.5, 13.5, WF, 6.68, ah, { m: 'ar_ashlar', cap: false, tone: .9 });
    for (const x of [6.06, 7.94]) for (const [z0, z1] of [[-18, -15.42], [-14.92, -11.08], [-10.58, -8]]) rail('z', x, z0, z1, UG);
    A.begin('ar_ashlar'); A.tint(.78); A.rod(4.5, 6.42, -13, 4.5, 6.95, -13, .64, 16); A.end(); A.begin('ar_dark'); A.tint(.22); for (const s of [1, -1]) { const q = []; for (let i = 0; i < 16; i++) { const a = s * i / 16 * TAU; q.push([4.5 + Math.cos(a) * .62, -13 + Math.sin(a) * .62]); } for (let i = 1; i < 15; i++) A.tri(q[0][0], 6.46, q[0][1], q[i + 1][0], 6.46, q[i + 1][1], q[i][0], 6.46, q[i][1]); } A.end();
    hang(7, -13, 6.66, 4.6);
    crates(12.9, -7.1, UG, r, 2, .7); A.begin('ar_wood'); A.tint(.42, .32, .22); A.box(2.6, 3.6, UG, UG + .06, -19.4, -18.2); A.end(true);
  });
  /* cellier : deux travées voûtées séparées par une arcade, barriques couchées sur chantiers, casiers à bouteilles, stock de l'armée */
  room('cellier', r => {
    A.vault('x', -1, 17, -.5, 3.75, 4.6, 6, { m: 'ar_rubble', rib: 3, tone: .9 }); A.vault('x', -1, 17, 4.25, 8.5, 4.6, 6, { m: 'ar_rubble', rib: 3, tone: .9 });
    wall('x', 3.75, 4.25, -1, 17, UG, 6, [[-.5, 2.5], [3.5, 6.5], [7.5, 10.5], [11.5, 14.5]].map(([a, b]) => ({ a, b, y0: UG, y1: 4.4, sp: 2.95 })), { m: 'ar_ashlar', cap: false, tone: .92 });
    const rack = (x0, x1, zw, s) => { const zc = zw + s * .58, ns = Math.max(1, Math.round((x1 - x0) / 1.6)), sl = (x1 - x0) / ns; A.begin('ar_wood'); A.tint(.4, .3, .21);
      for (const dz of [-.36, .36]) { for (const yb of [UG, UG + .74]) A.box(x0, x1, yb, yb + .12, zc + dz - .06, zc + dz + .06); for (let q = 0; q <= ns; q++) A.box(x0 + q * sl - .05, x0 + q * sl + .05, UG, UG + .86, zc + dz - .05, zc + dz + .05); } A.end();   /* [notes-1205] chantiers en lot plein (les barriques flottaient en qualité basse) */
      for (let q = 0; q < ns; q++) { const nb = Math.max(1, Math.floor((sl - .1) / .72)); for (let b = 0; b < nb; b++) { const x = x0 + q * sl + .05 + (sl - .1) * (b + .5) / nb; for (const yb of [UG + .12, UG + .86]) if (r() > .08) barrelLying(x, zc, yb - .02, 'z', r); } }
      k.col(x0, x1, UG, UG + 1.56, zc - .5, zc + .5, 'wood'); { const q = k.col(x0, x1, UG + 1.56, UG + 3.6, zc - .5, zc + .5); q.mm = 0; q.mvo = 1; } };
    rack(-.9, 4.4, -.5, 1); rack(7.6, 16.4, -.5, 1); rack(-.9, 6.4, 8.5, -1); rack(7.6, 15.6, 8.5, -1);
    /* casiers à bouteilles contre le mur ouest (sous les lanternes), bouteilles couchées */
    shelf('z', -.8, 2, UG, 2.2, 1.5, r, .36); shelf('z', -.8, 6.05, UG, 2, 1.5, r, .36);
    A.begin('ar_dark'); A.tint(.18, .24, .16); for (const [z0, z1] of [[.95, 3.05], [5.1, 7]]) for (let z = z0; z < z1; z += .11) for (const y of [UG + .3, UG + .72, UG + 1.14]) if (r() > .25) A.rod(-.75, y + .05, z, -.45, y + .05, z, .035, 5); A.end(true);
    /* poste de l'armée au fond de la première travée (devant les piles, jamais devant une arcade) */
    crates(.5, 1.45, UG, r, 3, .8); table(2.4, 1.5, UG, 1.1, .7, r); A.begin('ar_iron'); A.tint(.3, .34, .28); A.box(2.1, 2.55, UG + .78, UG + 1.04, 1.3, 1.65); A.tint(.36, .4, .3); for (const [x, z] of [[3.75, 1.05], [3.75, 1.45], [3.75, 1.85]]) A.box(x - .17, x + .17, UG, UG + .46, z - .1, z + .1); A.end(true);
    for (const [x, z] of [[.3, 6.4], [1.2, 6.6], [.75, 5.75]]) A.cask(x, z, UG, .4, .95);
  });
  /* galerie de la poterne : conduites sur consoles, chemin de câbles, vannes descendues au sol, grilles d'égout, arcs de décharge */
  room('galerie', r => {
    A.begin('ar_iron'); A.tint(.32, .3, .28);
    for (const [zc, yc, rr] of [[1.16, 4.42, .055], [1.34, 4.46, .045]]) A.rod(17.05, yc, zc, 42.95, yc, zc, rr, 8);
    for (let x = 18; x < 43; x += 2) { A.box(x - .03, x + .03, 4.32, 4.36, 1.0, 1.44); A.box(x - .03, x + .03, 4.18, 4.22, 1.0, 1.32); A.box(x - .03, x + .03, 4.18, 4.6, 1.0, 1.04); }
    A.tint(.4, .4, .38); for (let x = 17.4; x < 42.8; x += 6) { const xe = Math.min(42.9, x + 5.6); A.box(x, xe, 4.22, 4.24, 1.04, 1.3); A.box(x, xe, 4.24, 4.28, 1.28, 1.3); }
    A.tint(.3, .26, .22); for (let x = 17.6; x < 42.6; x += .9) { if (Math.abs(x + .43 - 23.2) < .5 || Math.abs(x + .43 - 35.2) < .5) continue; A.rod(x, 4.245, 1.1, x + .86, 4.245, 1.12, .012, 4); }
    for (const x of [23.2, 35.2]) { A.tint(.32, .3, .28); A.rod(x, 4.42, 1.16, x, UG - .02, 1.16, .045, 8); A.box(x - .07, x + .07, UG, UG + .04, 1.07, 1.25); A.tint(.6, .16, .12); for (let i = 0; i < 10; i++) { const a0 = i / 10 * TAU, a1 = (i + 1) / 10 * TAU; A.rod(x + Math.cos(a0) * .16, 3.3 + Math.sin(a0) * .16, 1.34, x + Math.cos(a1) * .16, 3.3 + Math.sin(a1) * .16, 1.34, .014, 4); } A.rod(x - .16, 3.3, 1.34, x + .16, 3.3, 1.34, .012, 4); A.rod(x, 3.3, 1.18, x, 3.3, 1.34, .02, 4); }
    A.tint(.22, .22, .21); for (let x = 20; x < 43; x += 6) A.box(x - .3, x + .3, UG + .004, UG + .016, 1.7, 2.3); A.end(true);
    /* arcs de décharge : bandeau sous le plafond, pilastre côté lanternes, corbeau côté conduites */
    A.begin('ar_ashlar'); for (let x = 19.5; x < 43; x += 6) { A.stoneTint(.8, .95); A.box(x - .2, x + .2, 4.52, 4.6, 1, 3, 0, 'Y'); A.box(x - .2, x + .2, UG, 4.52, 2.9, 3, 0, 'y'); A.box(x - .2, x + .2, 4.3, 4.52, 1, 1.1); } A.end();
    A.stairs(43.8, 2, 1.96, 'x+', UG, T3, { walls: false });
    /* poterne : encadrement de pierre de taille sur la corniche, vantail entrouvert vers le dehors */
    A.rbox('ar_ashlar', 48.5, 48.78, T3, 7.2, .82, 1.1, { b: .04, solid: true }); A.rbox('ar_ashlar', 48.5, 48.78, T3, 7.2, 2.9, 3.18, { b: .04, solid: true }); A.rbox('ar_ashlar', 48.5, 48.82, 7.2, 7.62, .72, 3.28, { b: .05 });
    { const hx = 48.8, hz = 1.14, a = Math.PI / 6, L = 1.72, ux = Math.sin(a), uz = Math.cos(a), nx = Math.cos(a), nz = -Math.sin(a), Q4 = (t0, t1, e = 0) => [[hx - e * ux + t0 * nx, hz - e * uz + t0 * nz], [hx + (L + e) * ux + t0 * nx, hz + (L + e) * uz + t0 * nz], [hx + (L + e) * ux + t1 * nx, hz + (L + e) * uz + t1 * nz], [hx - e * ux + t1 * nx, hz - e * uz + t1 * nz]];
      A.begin('ar_wood'); A.tint(.4, .29, .2); A.prism(Q4(0, .07), T3 + .02, 7.1); A.end();
      A.begin('ar_iron'); A.tint(.22, .21, .2); for (const y of [T3 + .5, 6.5]) A.prism(Q4(-.012, .082, -.02), y, y + .08); A.rod(hx - .03, T3 + .1, hz - .03, hx - .03, 7.0, hz - .03, .03, 6); A.end(true);
      for (let i = 0; i < 3; i++) { const f0 = i / 3, f1 = (i + 1) / 3, x0 = hx + L * ux * f0, x1 = hx + L * ux * f1, z0 = hz + L * uz * f0, z1 = hz + L * uz * f1; k.col(Math.min(x0, x1) - .02, Math.max(x0, x1) + .08, T3, 7.1, Math.min(z0, z1) - .04, Math.max(z0, z1), 'wood'); } }
  });
  yield;
  /* ---------- 22. le dehors habité : poste de l'armée, carrefour, jardin et cimetière, terrasses, oliveraie ---------- */
  const PK = propKit(k);
  /* basse-cour : tentes, popote, mât radio haubané, sacs de sable face à la porte et à la brèche, dépôt de caisses, abreuvoir, linge */
  room('basse-cour', r => {
    tent(-40, -32, 'z', BL); tent(-40, -24, 'z', BL, 4.6, 3.4, [.44, .46, .32]); tent(-24, -28, 'x', BL, 6, 4, [.5, .5, .38]);
    table(-24, -28, BL, 2.2, .9, r); bench(-24, -28.85, BL, 'x', 2, r, false); bench(-24, -27.15, BL, 'x', 2, r, false);
    { const mx = -30, mz = -36, top = BL + 9; A.begin('ar_iron'); A.tint(.36, .38, .34); A.rod(mx, BL - .05, mz, mx, top, mz, .055, 8); A.rod(mx, top, mz, mx, top + 1.6, mz, .015, 4); for (const h of [3, 6]) A.rod(mx - .4, BL + h, mz, mx + .4, BL + h, mz, .02, 4); A.box(mx - .22, mx + .22, BL, BL + .08, mz - .22, mz + .22); A.end(); k.disc(mx, mz, .12, BL, top);   /* [notes-1205] mât et socle en lots pleins (en qualité basse, seul le fil restait : le « bâton » de la note 04) */
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * TAU / 3, gx = mx + Math.cos(a) * 5, gz = mz + Math.sin(a) * 5; A.cable(mx, BL + 8.6, mz, gx, BL + .12, gz, .06); A.begin('ar_iron'); A.tint(.3); A.box(gx - .06, gx + .06, BL, BL + .16, gz - .06, gz + .06); A.end(true); }
      /* [notes-1205] les deux blocs nus au pied du mât sont remplacés par un vrai poste radio (pièce « vie-1205 », plus bas) */
      /* [notes-1205] note 04 : le fil couché entre le poste et le mât (un « bâton » au sol en qualité basse) est retiré */ }
    sandbags(-34.5, -11.6, -34.5, -9, BL, 3, r); sandbags(-34.5, -5, -34.5, -2.4, BL, 3, r); sandbags(-23.8, 7.2, -21.2, 7.2, BL, 3, r);
    crates(-37.4, -14.2, BL, r, 2, .9); crates(-36.3, -14.4, BL, r, 1, .8); PK.pallet(-35, -14.1, BL, 'x+', 2); PK.wrapped(-35, -12.9, BL, 'x+');
    A.rbox('ar_ashlar', -27.2, -24.8, BL, BL + .2, -10.4, -9.6, { b: .04 }); for (const [a, b, c, d] of [[-27.2, -24.8, -10.4, -10.28], [-27.2, -24.8, -9.72, -9.6], [-27.2, -27.08, -10.28, -9.72], [-24.92, -24.8, -10.28, -9.72]]) A.rbox('ar_ashlar', a, b, BL + .2, BL + .62, c, d, { b: .03 }); k.col(-27.2, -24.8, BL, BL + .62, -10.4, -9.6);
    A.begin('ar_water_cave'); A.tint(.6, .66, .64); A.quad(-27.08, BL + .5, -9.72, -24.92, BL + .5, -9.72, -24.92, BL + .5, -10.28, -27.08, BL + .5, -10.28); A.end();
    PK.woodpile(-12.75, -20.4, BL, 'z+', 3, 1.1, .9);
    /* [notes-1205] note 22 : l'étendoir (poteaux et fil à linge contre la courtine) est retiré : en qualité basse les poteaux disparaissaient et le linge flottait */
    A.tree(-43.5, -38, BL, .95); A.tree(-15.5, -48, BL, 1); A.tree(-44, -48.5, BL, .85);
    /* milieu de la cour : conteneur ouvert (on y entre), fûts contre sa paroi, piles de caisses autour du point A */
    openContainer(k, -29, -2, false, BL, 0, { door: 1 }); PK.barrel(-30.75, -3.62, BL); PK.barrel(-30.1, -3.62, BL); PK.barrel(-27.6, -3.62, BL, 0x6b5d3a);
    crates(-32.6, -16.4, BL, r, 2, .9); crates(-32.7, -18.2, BL, r, 1, .8); crates(-23.4, -19.6, BL, r, 2, .85); PK.barrel(-22.3, -19.4, BL);
  });
  /* palier devant la porte et carrefour du poste de contrôle (camion, blindé, épave, barrière levée, guérite, chicane) */
  room('carrefour', r => {
    sandbags(-50.1, -4.4, -50.1, -1.8, BL, 2, r); crates(-50, -12, BL, r, 2, .8); jersey(-48.2, -12.3, BL, 'x');
    detailedVehicle(k, 'truck', -42, 40.2, true); detailedVehicle(k, 'apc', -52.9, 45, false); detailedVehicle(k, 'car', -53.4, 53.4, false, { burnt: true });
    jersey(-51.7, 51.2, 0, 'z'); jersey(-51.7, 53.3, 0, 'z');
    PK.barrel(-37.4, 38.9, 0); PK.barrel(-37.4, 39.7, 0); PK.barrel(-38.2, 39.3, 0); PK.wrapped(-39.6, 46.4, 0, 'z+'); PK.pallet(-39.6, 48.2, 0, 'z+', 3);
    /* barrière : poteau au pied de la rampe, flèche relevée rayée, contrepoids */
    { const px = -46.8, pz = 35.2; A.begin('ar_iron'); A.tint(.34, .34, .32); A.rod(px, -.02, pz, px, 1.15, pz, .07, 8); A.box(px - .2, px + .2, 0, .05, pz - .2, pz + .2); A.end(true); k.disc(px, pz, .1, 0, 1.15);
      const a = 1.3, ex = -Math.cos(a), ey = Math.sin(a); A.begin('ar_plank'); for (let i = 0; i < 8; i++) { const t0 = i * .48, t1 = t0 + .46; A.tint(...(i & 1 ? [.8, .18, .14] : [.92, .9, .86])); A.rod(px + ex * t0, 1.1 + ey * t0, pz, px + ex * t1, 1.1 + ey * t1, pz, .045, 6); } A.end(true);
      A.begin('ar_iron'); A.tint(.3); A.box(px - .12 - ex * .5, px + .12 - ex * .5, 1.1 - ey * .5 - .2, 1.1 - ey * .5 + .12, pz - .1, pz + .1); A.rod(px, 1.1, pz, px - ex * .5, 1.1 - ey * .5, pz, .035, 5); A.end(true); }
    /* [notes-1205] note 01 : la guérite est retirée (en qualité basse ses planches, en lot fin, disparaissaient : son toit flottait contre le rocher) ;
       les sacs de sable restent */
    sandbags(-52.4, 36.9, -52.4, 40.3, 0, 3, r);
    /* route du ravin : ligne téléphonique de campagne sur poteaux le long du rocher, éboulis tombés de la paroi */
    { const PZ = [-12, 0, 12, 24], px = -54.45; A.begin('ar_wood'); A.tint(.34, .27, .2); for (const z of PZ) { A.rod(px, -.05, z, px, 5.2, z, .09, 6); A.box(px + .08, px + .2, 4.82, 4.9, z - .03, z + .03); } A.end();   /* [notes-1205] poteaux en lot plein (collision invisible en qualité basse) */ for (const z of PZ) k.disc(px, z, .1, 0, 5.2, 'wood');
      for (let i = 0; i < PZ.length - 1; i++) A.cable(px + .17, 4.95, PZ[i], px + .17, 4.95, PZ[i + 1], .3); }
    for (const [x, z, s] of [[-54.5, 5.6, .42], [-54.55, 29.2, .36], [-54.5, -7.4, .4]]) A.boulder(x, z, s, { y: 0, m: 'ar_rock', sx: 1.3, tone: .86 });
  });
  /* jardin de l'est : cimetière des moines, cyprès, conteneur de l'armée entrouvert, sacs de sable au point B */
  room('jardin', r => {
    A.begin('ar_ashlar'); for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) { const x = 31.6 + i * 1.6 + (r() - .5) * .2, z = -39 + row * 2.5 + (r() - .5) * .2, lean = (r() - .5) * .06; A.stoneTint(.8, .98);
      if ((i + row) % 3 === 0) { A.box(x - .04, x + .04, P - .05, P + .95, z - .04, z + .04); A.box(x - .25, x + .25, P + .62, P + .7, z - .035, z + .035); k.col(x - .05, x + .05, P, P + .95, z - .05, z + .05); }
      else { A.prism([[x - .26, z - .07 + lean], [x + .26, z - .07 - lean], [x + .26, z + .07 - lean], [x - .26, z + .07 + lean]], P - .05, P + .62); A.box(x - .3, x + .3, P - .05, P + .06, z - .2, z + .2); k.col(x - .27, x + .27, P, P + .62, z - .08, z + .08); } } A.end();
    for (const [x, z, s] of [[31.2, -42.6, 1], [40.6, -42.4, .9], [31.2, -28.2, .9], [40.4, -28.4, 1], [30.9, 8.4, .8]]) cypress(x, z, P, s);
    openContainer(k, 37.5, -8, true, P, 1, { door: 1 });
    sandbags(33.2, 6.6, 35.8, 6.6, P, 3, r); sandbags(38.6, 1.2, 38.6, 3.6, P, 2, r); crates(32.2, 1.6, P, r, 2, .85);
    A.tree(33.4, -1.6, P, .9);
  });
  /* terrasses : rangs de vigne (couvert à hauteur de poitrine, percés tous les 9 m et aux escaliers), lavandes, ruches, verger d'oliviers */
  room('vignes', r => {
    const segs = (x0, x1, gaps) => { const g = gaps.map(([c, w]) => [c - w / 2, c + w / 2]).sort((a, b) => a[0] - b[0]), out = []; let u = x0; for (const [a, b] of g) { if (b <= u) continue; if (a > u) out.push([u, Math.min(a, x1)]); u = Math.max(u, b); } if (u < x1) out.push([u, x1]);
      const fin = []; for (const [a, b] of out) { const n = Math.ceil((b - a + 2.4) / 11.4); const L = (b - a - (n - 1) * 2.4) / n; if (L < 1.2) continue; for (let i = 0; i < n; i++) fin.push([a + i * (L + 2.4), a + i * (L + 2.4) + L]); } return fin; };
    const G1 = [[-29.5, 3.8], [-19.25, 4.4], [-8, 3.4], [7, 3.8], [36, 3.4], [-30, 3.4], [4, 3.4], [30, 3.4]];
    for (const z of [13.7, 15.9, 20.4, 22.6]) for (const [a, b] of segs(-45.6, z < 18 ? 39.4 : 47.7, G1)) vineRow(a, b, z, T1, r);
    const G2 = [[-30, 3], [4, 3], [30, 3], [-22, 3], [12, 3], [40, 3]];
    for (const z of [27.3, 28.5, 32.4, 33.6, 34.8]) for (const [a, b] of segs(-45.6, 47.7, G2)) lavRow(a, b, z, T2, r);
    A.begin('ar_plank'); for (const x of [-44.6, -43.4, -42.2]) { A.tint(.9, .88, .8); A.box(x - .25, x + .25, T2 + .25, T2 + .75, 31.15, 31.6); A.tint(.5, .42, .32); A.box(x - .3, x + .3, T2 + .75, T2 + .8, 31.1, 31.65); A.box(x - .2, x + .2, T2, T2 + .25, 31.2, 31.55); k.col(x - .3, x + .3, T2, T2 + .8, 31.1, 31.65, 'wood'); } A.end();
  });
  room('verger', r => {
    for (const [x, z, s] of [[-30, 41.3, .95], [-16, 41.3, 1], [-5, 41.6, .9], [6, 41.3, 1.05], [19, 41.5, .95], [30, 41.3, 1], [46, 41.4, .9], [-32, 52.6, .9], [-24, 53, 1], [-12, 53.1, .95], [0, 53, 1], [14, 53.1, .9], [27, 53, 1.05], [37, 53, .95], [45.5, 52.8, .9]]) A.tree(x, z, T3, s);
    PK.hay(-33, 46.6, T3, 'x'); PK.hay(-31.2, 47.4, T3, 'z');
    for (const [x, z] of [[49.4, 27.5], [49.3, 9.5]]) A.boulder(x, z, .42, { y: T3, m: 'ar_rock', sx: 1.25, tone: .86 });
  });
  /* oliveraie au nord : vieux oliviers en rangs (couvert du couloir nord) */
  room('oliveraie', r => {
    for (const [x, z, s] of [[-6, -48.5, 1], [0, -51.5, 1.05], [5, -47.8, .95], [11, -51.2, 1], [14.5, -47.5, .9], [31.5, -51.5, 1], [34, -47.2, .95]]) A.tree(x, z, NH, s);
    crates(27.4, -39.2, P, r, 2, .85);
  });
  PK.done();
  /* ---------- 22 a. [notes-1205] mobilier de campagne (notes du 5/12 : « c'est trop vide ») : pièces posées par leur pied sur le sol, en lots pleins
     (visibles aux qualités 3-4, où les lots fins sont cachés), collision à leur taille. Repère d'une pièce : posée en (x, z), tournée vers d ('x+', 'x-',
     'z+', 'z-') ; a vers l'avant, b sur le côté. Toute collision posée ici qui en coupe une autre est notée dans k.pv1205 (l'outil de contrôle attend une
     liste vide) ; k.pv1205b garde les emprises (distance aux apparitions et aux objectifs vérifiée par l'outil). ---------- */
  const DV = { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] };
  const FW = (x, z, d, a, b) => { const [fx, fz] = DV[d]; return [x + fx * a - fz * b, z + fz * a + fx * b]; };
  const FB = (x, z, d, a0, a1, y0, y1, b0, b1, sk = '') => { const p = FW(x, z, d, a0, b0), q = FW(x, z, d, a1, b1); A.box(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[1], q[1]), Math.max(p[1], q[1]), 0, sk); };
  const FR = (x, z, d, a0, y0, b0, a1, y1, b1, rad, seg = 4) => { const p = FW(x, z, d, a0, b0), q = FW(x, z, d, a1, b1); A.rod(p[0], y0, p[1], q[0], y1, q[1], rad, seg); };
  const pv1205 = k.pv1205 = [], pv1205b = k.pv1205b = [];
  const chk = (name, X0, X1, y0, y1, Z0, Z1) => { pv1205b.push([name, X0, X1, y0, y1, Z0, Z1]);
    for (const o of k.solids) if (!o.occ && !o.mvo && o.y1 > y0 + .06 && o.y0 < y1 - .02 && o.x0 < X1 - .02 && o.x1 > X0 + .02 && o.z0 < Z1 - .02 && o.z1 > Z0 + .02) { pv1205.push(name + ' @' + [X0, X1, y0, y1, Z0, Z1].map(v => +v.toFixed(2)).join(',') + ' / ' + [o.x0, o.x1, o.y0, o.y1, o.z0, o.z1].map(v => +v.toFixed(2)).join(',')); return false; }
    return true; };
  const FC = (x, z, d, a0, a1, y0, y1, b0, b1, s = 'wood', name = 'objet') => { const p = FW(x, z, d, a0, b0), q = FW(x, z, d, a1, b1), X0 = Math.min(p[0], q[0]), X1 = Math.max(p[0], q[0]), Z0 = Math.min(p[1], q[1]), Z1 = Math.max(p[1], q[1]); chk(name, X0, X1, y0, y1, Z0, Z1); return k.col(X0, X1, y0, y1, Z0, Z1, s); };
  /* objet tourné : profil [[rayon, hauteur], ...] de bas en haut ; un rayon nul ferme le fond ou le dessus */
  const lathe = (x, z, y, prof, seg = 8) => { for (let i = 0; i < prof.length - 1; i++) { const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], nr = Math.abs(h1 - h0) < 1e-4 ? 0 : h1 - h0, ny = r0 - r1;
      for (let q = 0; q < seg; q++) { const a0 = q / seg * TAU, a1 = (q + 1) / seg * TAU, am = (a0 + a1) / 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), n = [Math.cos(am) * nr, ny, Math.sin(am) * nr];
        if (r0 < 1e-4) triO([x, y + h0, z], [x + c1 * r1, y + h1, z + s1 * r1], [x + c0 * r1, y + h1, z + s0 * r1], n);
        else if (r1 < 1e-4) triO([x + c0 * r0, y + h0, z + s0 * r0], [x + c1 * r0, y + h0, z + s1 * r0], [x, y + h1, z], n);
        else QO([x + c0 * r0, y + h0, z + s0 * r0], [x + c1 * r0, y + h0, z + s1 * r0], [x + c1 * r1, y + h1, z + s1 * r1], [x + c0 * r1, y + h1, z + s0 * r1], ...n); } } };
  const OLV = [.3, .33, .23], CAPO = [[.36, .38, .26], [.3, .27, .2], [.46, .42, .32], [.24, .27, .2]];
  const hs1205 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  /* caisse à munitions de tôle (couvercle, loquet, pochoir) ; n caisses empilées */
  const ammo = (x, z, y, d, n = 1) => { A.begin('ar_iron'); for (let i = 0; i < n; i++) { const yy = y + i * .2, v = .88 + .16 * hs1205(x + i, z); A.tint(OLV[0] * v, OLV[1] * v, OLV[2] * v); FB(x, z, d, -.14, .14, yy, yy + .165, -.27, .27);
      A.tint(.2, .22, .16); FB(x, z, d, -.15, .15, yy + .165, yy + .2, -.28, .28); FB(x, z, d, .14, .158, yy + .06, yy + .12, -.05, .05); A.tint(.78, .72, .46); FB(x, z, d, .14, .144, yy + .03, yy + .055, -.17, .17); } A.end(); FC(x, z, d, -.15, .15, y, y + n * .2, -.28, .28, 'metal', 'munitions'); };
  /* jerricane : corps, ceinture, poignée à trois branches, bec */
  const jerry = (x, z, y, d, c = OLV) => { A.begin('ar_iron'); A.tint(...c); FB(x, z, d, -.085, .085, y, y + .44, -.175, .175); A.tint(c[0] * .82, c[1] * .82, c[2] * .82); FB(x, z, d, -.09, .09, y + .2, y + .24, -.18, .18);
    for (const b of [-.1, 0, .1]) FB(x, z, d, -.016, .016, y + .44, y + .49, b - .016, b + .016); FB(x, z, d, -.016, .016, y + .49, y + .515, -.116, .116); FB(x, z, d, -.035, .035, y + .44, y + .48, .12, .165); A.end(); FC(x, z, d, -.09, .09, y, y + .5, -.18, .18, 'metal', 'jerricane'); };
  /* chaise de bois paillée : d = où regarde l'assis */
  const chair = (x, z, y, d, t = 1) => { A.begin('ar_wood'); A.tint(.5 * t, .37 * t, .25 * t); FB(x, z, d, -.2, .21, y + .43, y + .47, -.21, .21);
    for (const a of [-.17, .17]) for (const b of [-.17, .17]) FB(x, z, d, a - .02, a + .02, y, a < 0 ? y + .96 : y + .43, b - .02, b + .02);
    A.tint(.44 * t, .32 * t, .21 * t); for (const yy of [.62, .82]) FB(x, z, d, -.185, -.165, y + yy, y + yy + .09, -.15, .15); for (const b of [-.17, .17]) FB(x, z, d, -.15, .15, y + .15, y + .18, b - .012, b + .012); A.end(); FC(x, z, d, -.2, .21, y, y + .47, -.21, .21, 'wood', 'chaise'); };
  /* bureau : plateau, caisson de trois tiroirs (poignées de laiton) à droite de l'assis, pieds à gauche ; d = côté de l'assis */
  const bureau = (x, z, y, d, w = 1.2, dp = .66) => { const hw = w / 2, hd = dp / 2; A.begin('ar_wood'); A.tint(.42, .3, .2); FB(x, z, d, -hd, hd, y + .72, y + .76, -hw, hw);
    FB(x, z, d, -hd + .03, hd - .03, y, y + .72, hw - .44, hw - .03); for (const a of [-hd + .05, hd - .05]) FB(x, z, d, a - .025, a + .025, y, y + .72, -hw + .03, -hw + .08); FB(x, z, d, -hd + .03, -hd + .06, y + .3, y + .7, -hw + .08, hw - .44);
    A.tint(.35, .25, .16); for (let i = 0; i < 3; i++) FB(x, z, d, hd - .03, hd - .012, y + .05 + i * .22, y + .25 + i * .22, hw - .41, hw - .06); A.end();
    A.begin('ar_iron'); A.tint(.62, .52, .3); for (let i = 0; i < 3; i++) FB(x, z, d, hd - .012, hd - .002, y + .14 + i * .22, y + .17 + i * .22, hw - .27, hw - .2); A.end(); FC(x, z, d, -hd, hd, y, y + .76, -hw, hw, 'wood', 'bureau'); };
  /* papiers : feuilles éparses (légèrement décalées) et liasse */
  const papers = (x, y, z, n = 3, seed = 1) => { A.begin('ar_cloth'); for (let i = 0; i < n; i++) { const ox = (hs1205(seed, i) - .5) * .2, oz = (hs1205(i, seed) - .5) * .16, v = .9 + .06 * hs1205(seed + i, 3); A.tint(.93 * v, .91 * v, .85 * v); const w = i ? .21 : .3, dp = i ? .29 : .22; A.box(x + ox - w / 2, x + ox + w / 2, y + i * .002, y + i * .002 + .003, z + oz - dp / 2, z + oz + dp / 2, 0, 'y'); } A.end(); };
  const cup = (x, y, z, c = [.86, .86, .82]) => { A.begin('ar_plaster'); A.tint(...c); lathe(x, z, y, [[.034, 0], [.04, .09], [0, .09]], 6); A.end(); };
  const bottle = (x, y, z, c = [.36, .22, .1], h = .24) => { A.begin('ar_plaster'); A.tint(...c); lathe(x, z, y, [[.034, 0], [.036, h * .68], [.013, h * .9], [0, h]], 6); A.end(); };
  /* machine à écrire, téléphone de campagne (combiné sur sa fourche, manivelle), poste radio (cadrans, boutons, antenne fouet en lot fin) */
  const typewriter = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.12, .12, .12); FB(x, z, d, -.15, .13, y, y + .07, -.17, .17); FB(x, z, d, -.15, -.02, y + .07, y + .15, -.16, .16); A.tint(.16, .16, .15); FR(x, z, d, -.085, y + .185, -.2, -.085, y + .185, .2, .03, 6); A.tint(.82, .8, .72); FB(x, z, d, .01, .12, y + .07, y + .085, -.15, .15); A.end();
    A.begin('ar_cloth'); A.tint(.94, .93, .88); FB(x, z, d, -.11, -.1, y + .2, y + .38, -.1, .1); A.end(); };
  const phone = (x, z, y, d) => { A.begin('ar_wood'); A.tint(.36, .3, .2); FB(x, z, d, -.09, .09, y, y + .2, -.13, .13); A.end(); A.begin('ar_iron'); A.tint(.1, .1, .1); FR(x, z, d, 0, y + .23, -.11, 0, y + .23, .11, .022, 5); FB(x, z, d, -.02, .02, y + .2, y + .21, -.1, -.06); FB(x, z, d, -.02, .02, y + .2, y + .21, .06, .1);
    A.tint(.3, .28, .25); FR(x, z, d, 0, y + .1, .13, 0, y + .1, .17, .01, 4); FB(x, z, d, -.012, .012, y + .03, y + .1, .165, .18); A.end(); };
  const radio = (x, z, y, d, ant = true) => { A.begin('ar_iron'); A.tint(.28, .31, .24); FB(x, z, d, -.15, .15, y, y + .3, -.24, .24); A.tint(.12, .13, .12); FB(x, z, d, .15, .153, y + .05, y + .26, -.21, .21); A.tint(.75, .72, .6); for (const b of [-.13, -.02, .09]) FB(x, z, d, .153, .175, y + .16, y + .2, b - .02, b + .02);
    A.tint(.82, .78, .58); FB(x, z, d, .153, .16, y + .07, y + .12, -.17, -.05); A.tint(.2, .2, .2); FB(x, z, d, -.06, .06, y + .3, y + .33, -.2, -.12); A.end();
    if (ant) { const p = FW(x, z, d, -.08, .18); A.begin('ar_iron'); A.tint(.2); A.rod(p[0], y + .3, p[1], p[0], y + 1.25, p[1], .005, 3); A.end(true); } };
  /* casque posé sur son bord */
  const helmet = (x, y, z, c = [.3, .33, .24]) => { A.begin('ar_iron'); A.tint(...c); lathe(x, z, y, [[.19, 0], [.165, .012], [.16, .05], [.14, .1], [.09, .135], [0, .15]], 9); A.end(); };
  /* musette ou sac de toile (sac du kit), couverture roulée sanglée */
  const kitbag = (x, y, z, yaw, c = [.42, .4, .3], L = .5) => { A.begin('ar_cloth'); A.sack(x, y, z, L, .32, .26, yaw, c); A.end(); };
  const bedroll = (x, y, z, ax, c = [.36, .36, .28]) => { const a = ax === 'x', P2 = (u) => (a ? [x + u, z] : [x, z + u]); A.begin('ar_cloth'); A.tint(...c); { const p = P2(-.36), q = P2(.36); A.rod(p[0], y + .1, p[1], q[0], y + .1, q[1], .1, 8); fanDisc(ax, p[0], y + .1, p[1], -1, .1 / Math.cos(Math.PI / 8), 8); fanDisc(ax, q[0], y + .1, q[1], 1, .1 / Math.cos(Math.PI / 8), 8); }
    A.tint(.3, .24, .16); for (const u of [-.2, .2]) { const p = P2(u - .02), q = P2(u + .02); A.rod(p[0], y + .1, p[1], q[0], y + .1, q[1], .104, 8); } A.end(); };
  /* cantine (coffre du soldat) au pied du lit : couvercle débordant, poignées, moraillons */
  const cantine = (x, z, y, ax, c = [.32, .34, .24]) => { const a = ax === 'x', hx = a ? .36 : .2, hz = a ? .2 : .36; A.begin('ar_wood'); A.tint(...c); A.box(x - hx, x + hx, y, y + .3, z - hz, z + hz); A.tint(c[0] * .75, c[1] * .75, c[2] * .75); A.box(x - hx - .008, x + hx + .008, y + .3, y + .37, z - hz - .008, z + hz + .008); A.end();
    A.begin('ar_iron'); A.tint(.24, .23, .21); if (a) { A.box(x - hx - .022, x - hx, y + .2, y + .24, z - .07, z + .07); A.box(x + hx, x + hx + .022, y + .2, y + .24, z - .07, z + .07); for (const s of [-1, 1]) A.box(x - .04, x + .04, y + .22, y + .31, s < 0 ? z - hz - .012 : z + hz, s < 0 ? z - hz : z + hz + .012); }
    else { A.box(x - .07, x + .07, y + .2, y + .24, z - hz - .022, z - hz); A.box(x - .07, x + .07, y + .2, y + .24, z + hz, z + hz + .022); for (const s of [-1, 1]) A.box(s < 0 ? x - hx - .012 : x + hx, s < 0 ? x - hx : x + hx + .012, y + .22, y + .31, z - .04, z + .04); } A.end(); FC(x, z, 'x+', -hx, hx, y, y + .37, -hz, hz, 'wood', 'cantine'); };
  /* planchette à deux patères (lot plein) : capote, musette ou rien ; u = milieu le long du mur */
  const coats = (ax, c, s, u, y, q) => { const Bw = (u0, u1, y0, y1, w0, w1) => { const p = P3(ax, u0, 0, c + s * w0), t = P3(ax, u1, 0, c + s * w1); A.box(Math.min(p[0], t[0]), Math.max(p[0], t[0]), y0, y1, Math.min(p[2], t[2]), Math.max(p[2], t[2])); };
    A.begin('ar_wood'); A.tint(.4, .29, .19); Bw(u - .3, u + .3, y - .05, y + .05, 0, .025); for (const du of [-.15, .15]) { const p = P3(ax, u + du, 0, c + s * .025), t = P3(ax, u + du, 0, c + s * .12); A.rod(p[0], y, p[2], t[0], y + .035, t[2], .014, 4); } A.end();
    A.begin('ar_cloth'); for (const du of [-.15, .15]) { const v = q(), uu = u + du; if (v < .2) continue; if (v < .68) { const cl = CAPO[(q() * CAPO.length) | 0], L = .78 + .2 * q(), w0 = Math.min(c + s * .03, c + s * .12), w1 = Math.max(c + s * .03, c + s * .12); A.tint(...cl); A.ext(ax, [[uu - .21, y - L], [uu + .21, y - L], [uu + .15, y - .15], [uu - .15, y - .15]], w0, w1);
        A.tint(cl[0] * .84, cl[1] * .84, cl[2] * .84); Bw(uu - .205, uu - .15, y - .64, y - .17, .036, .126); Bw(uu + .15, uu + .205, y - .64, y - .17, .036, .126); Bw(uu - .17, uu + .17, y - .5, y - .45, .026, .124); A.tint(cl[0] * .92, cl[1] * .92, cl[2] * .92); Bw(uu - .1, uu + .1, y - .16, y + .02, .045, .13); }
      else { A.tint(.42, .4, .3); Bw(uu - .12, uu + .12, y - .42, y - .16, .03, .11); A.tint(.36, .34, .25); Bw(uu - .125, uu + .125, y - .22, y - .15, .028, .115); Bw(uu - .015, uu + .015, y - .16, y + .01, .05, .08); } } A.end(); };
  /* étagère de fournitures (dos au mur côté -a) : piles de linge, boîtes, flacons, bandes roulées */
  const stores = (x, z, y, d, L, H, q) => { const hl = L / 2, nS = 4; A.begin('ar_wood'); A.tint(.46, .35, .24); for (const b of [-hl, hl - .04]) FB(x, z, d, -.2, .2, y, y + H, b, b + .04);
    for (let i = 0; i < nS; i++) { const yy = y + .08 + (H - .16) * i / (nS - 1); FB(x, z, d, -.19, .2, yy, yy + .025, -hl + .04, hl - .04); } FB(x, z, d, -.2, -.188, y, y + H, -hl + .04, hl - .04); A.end();
    for (let i = 0; i < nS - 1; i++) { const yy = y + .105 + (H - .16) * i / (nS - 1); let b = -hl + .08; while (b < hl - .14) { const v = q(), w = v < .35 ? .3 : v < .65 ? .22 : .14;
        if (b + w > hl - .06) break;
        if (v < .35) { A.begin('ar_cloth'); for (let j = 0; j < 4; j++) { const t = .92 - .05 * (j & 1); A.tint(t, t * .99, t * .94); FB(x, z, d, -.15, .15, yy + j * .045, yy + j * .045 + .042, b + .005 * (j & 1), b + w - .005 * (j & 1)); } A.end(); }
        else if (v < .65) { A.begin('ar_plank'); A.tint(...(q() < .5 ? [.74, .68, .52] : [.84, .84, .8])); FB(x, z, d, -.16, .14, yy, yy + .16 + .1 * q(), b, b + w); A.end(); }
        else { const n = 2 + ((q() * 2) | 0); for (let j = 0; j < n; j++) { const p = FW(x, z, d, -.05 + .1 * (j & 1), b + .035 + j * .035); if (q() < .5) bottle(p[0], yy, p[1], [[.36, .22, .1], [.2, .3, .2], [.8, .82, .8]][(q() * 3) | 0], .18 + .08 * q()); else { A.begin('ar_cloth'); A.tint(.94, .93, .9); A.rod(p[0], yy, p[1], p[0], yy + .09, p[1], .035, 7); A.end(); } } }
        b += w + .03; } }
    FC(x, z, d, -.2, .2, y, y + H, -hl, hl, 'wood', 'etagere'); };
  /* armoire métallique (porte, persiennes, poignée) et classeur à quatre tiroirs ; d = face */
  const steelLocker = (x, z, y, d, c = [.36, .4, .32]) => { A.begin('ar_iron'); A.tint(...c); FB(x, z, d, -.25, .25, y, y + 1.82, -.3, .3); A.tint(c[0] * .7, c[1] * .7, c[2] * .7); FB(x, z, d, .25, .254, y + .08, y + 1.76, -.004, .004); for (let i = 0; i < 4; i++) FB(x, z, d, .25, .256, y + 1.5 + i * .05, y + 1.52 + i * .05, -.24, -.06);
    A.tint(.2, .2, .19); FB(x, z, d, .25, .27, y + .9, y + 1.06, .03, .05); A.end(); FC(x, z, d, -.25, .25, y, y + 1.82, -.3, .3, 'metal', 'armoire'); };
  const filing = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.42, .44, .4); FB(x, z, d, -.3, .3, y, y + 1.32, -.23, .23); A.tint(.36, .38, .34); for (let i = 0; i < 4; i++) FB(x, z, d, .3, .312, y + .04 + i * .32, y + .33 + i * .32, -.21, .21);
    A.tint(.68, .62, .4); for (let i = 0; i < 4; i++) { FB(x, z, d, .312, .33, y + .26 + i * .32, y + .285 + i * .32, -.07, .07); FB(x, z, d, .312, .316, y + .2 + i * .32, y + .24 + i * .32, -.05, .05); } A.end(); FC(x, z, d, -.3, .3, y, y + 1.32, -.23, .23, 'metal', 'classeur'); };
  /* bâche tendue sur perches (côté haut w0, côté bas w1) : toile en léger ventre, deux faces, ourlet lesté tout autour, cordes et piquets aux angles bas */
  const tarp = (ax, u0, u1, w0, w1, y, hHi, hLo, col = [.34, .35, .24]) => { const W3 = (u, w, yy) => (ax === 'x' ? [u, yy, w] : [w, yy, u]), ov = .18, sw = Math.sign(w1 - w0), nu = Math.max(2, Math.round((u1 - u0) / .7)), nv = 3;
    const U0 = u0 - ov, U1 = u1 + ov, Wa = w0 - sw * ov * .5, Wb = w1 + sw * ov, Hy = (u, w) => { const s = (u - U0) / (U1 - U0), t = (w - Wa) / (Wb - Wa); return y + hHi + (hLo - hHi) * t - .1 * Math.sin(Math.PI * s) * Math.sin(Math.PI * Math.min(1, t * 1.15)) - .02 * Math.sin(s * 9.4) * t; };
    const np = u1 - u0 > 4.2 ? 3 : 2, poles = []; for (let i = 0; i < np; i++) { const u = u0 + (u1 - u0) * i / (np - 1); poles.push([u, w0], [u, w1]); }
    A.begin('ar_wood'); A.tint(.44, .34, .24); for (const [u, w] of poles) { const p = W3(u, w, 0); A.rod(p[0], y - .05, p[2], p[0], Hy(u, w) + .03, p[2], .035, 6); } A.end(); for (const [u, w] of poles) { const p = W3(u, w, 0); chk('perche', p[0] - .05, p[0] + .05, y, Hy(u, w), p[2] - .05, p[2] + .05); k.disc(p[0], p[2], .05, y, Hy(u, w), 'wood'); }
    A.begin('ar_cloth'); A.tint(...col); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const ua = U0 + (U1 - U0) * i / nu, ub = U0 + (U1 - U0) * (i + 1) / nu, wa = Wa + (Wb - Wa) * j / nv, wb = Wa + (Wb - Wa) * (j + 1) / nv;
      for (const sg of [1, -1]) { const o = sg > 0 ? 0 : -.008, p = (u, w) => W3(u, w, Hy(u, w) + o); QO(p(ua, wa), p(ub, wa), p(ub, wb), p(ua, wb), 0, sg, 0); } }
    A.tint(col[0] * .78, col[1] * .78, col[2] * .78); const C3 = (u, w) => W3(u, w, Hy(u, w) - .012), hem = (p, q) => A.rod(p[0], p[1], p[2], q[0], q[1], q[2], .018, 4);
    for (let i = 0; i < nu; i++) { const ua = U0 + (U1 - U0) * i / nu, ub = U0 + (U1 - U0) * (i + 1) / nu; hem(C3(ua, Wa), C3(ub, Wa)); hem(C3(ua, Wb), C3(ub, Wb)); }
    for (let j = 0; j < nv; j++) { const wa = Wa + (Wb - Wa) * j / nv, wb = Wa + (Wb - Wa) * (j + 1) / nv; hem(C3(U0, wa), C3(U0, wb)); hem(C3(U1, wa), C3(U1, wb)); } A.end();
    for (const u of [U0 + .05, U1 - .05]) { const p = C3(u, Wb), g = W3(u + (u < (U0 + U1) / 2 ? -.45 : .45), Wb + sw * 1.0, y); A.cable(p[0], p[1], p[2], g[0], y + .1, g[2], .04); A.begin('ar_wood'); A.tint(.4, .32, .22); A.box(g[0] - .025, g[0] + .025, y - .02, y + .12, g[2] - .025, g[2] + .025); A.end(true); } };
  /* cuisinière de campagne : caisson de tôle sur pieds, porte du foyer (côté +a), deux marmites couvertes, tuyau et chapeau */
  const fieldStove = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.2, .21, .19); FB(x, z, d, -.35, .35, y + .12, y + .78, -.55, .55); for (const a of [-.3, .3]) for (const b of [-.5, .5]) FB(x, z, d, a - .03, a + .03, y, y + .12, b - .03, b + .03);
    A.tint(.1, .1, .09); FB(x, z, d, .35, .37, y + .22, y + .48, -.2, .2); A.tint(.3, .3, .28); FB(x, z, d, -.37, .37, y + .78, y + .81, -.57, .57); A.tint(.5, .48, .44); FB(x, z, d, .37, .39, y + .32, y + .36, -.06, .06);
    for (const b of [-.24, .24]) { const p = FW(x, z, d, .02, b); A.tint(.38, .39, .37); lathe(p[0], p[1], y + .81, [[.18, 0], [.2, .02], [.2, .34], [.18, .36], [0, .37]], 10); }
    const c = FW(x, z, d, -.27, .5); A.tint(.16, .16, .15); A.rod(c[0], y + .81, c[1], c[0], y + 2.3, c[1], .055, 7); A.box(c[0] - .1, c[0] + .1, y + 2.3, y + 2.34, c[1] - .1, c[1] + .1); A.end(); FC(x, z, d, -.37, .39, y, y + .81, -.57, .57, 'metal', 'cuisiniere'); };
  /* roue à rayons (ax : axe de l'essieu) */
  const wheelR = (cx, cy, cz, ax, R, th, nS) => { const W = (u, v) => (ax === 'z' ? [cx + u, cy + v, cz] : [cx, cy + v, cz + u]), n = 14;
    for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; A.rod(...W(Math.cos(a0) * R, Math.sin(a0) * R), ...W(Math.cos(a1) * R, Math.sin(a1) * R), th, 4); }
    for (let i = 0; i < nS; i++) { const a = i / nS * TAU + .3; A.rod(...W(0, 0), ...W(Math.cos(a) * R * .96, Math.sin(a) * R * .96), th * .55, 4); } const [hx, hy, hz] = W(0, 0); if (ax === 'z') A.rod(hx, hy, hz - .07, hx, hy, hz + .07, th * 1.8, 6); else A.rod(hx - .07, hy, hz, hx + .07, hy, hz, th * 1.8, 6); };
  /* charrette à bras : plateau de planches, ridelles, deux roues, brancards posés sur leurs béquilles ; chargement de sacs, de caisses ou de cagettes */
  const handcart = (x, z, y, d, load = 'sacs') => { const R = .42, yb = y + .54; A.begin('ar_wood'); for (let i = 0; i < 5; i++) { const v = .86 + .2 * hs1205(x + i, z); A.tint(.52 * v, .4 * v, .28 * v); FB(x, z, d, -.7, .7, yb, yb + .04, -.5 + i * .2 + .005, -.5 + (i + 1) * .2 - .005); }
    A.tint(.42, .32, .22); for (const s of [-1, 1]) { FB(x, z, d, -.72, .72, yb + .04, yb + .3, s * .5 - .025, s * .5 + .025); FB(x, z, d, -.78, 1.85, yb - .07, yb, s * .3 - .035, s * .3 + .035); FB(x, z, d, 1.55, 1.6, y, yb - .07, s * .3 - .02, s * .3 + .02); }
    FB(x, z, d, -.72, -.68, yb + .04, yb + .27, -.475, .475); FB(x, z, d, .68, .72, yb + .04, yb + .27, -.475, .475); FB(x, z, d, 1.6, 1.66, yb - .06, yb - .01, -.33, .33);
    A.tint(.36, .28, .2); for (const s of [-1, 1]) { const c = FW(x, z, d, -.05, s * .62); wheelR(c[0], y + R, c[1], DV[d][0] ? 'z' : 'x', R, .035, 8); } FR(x, z, d, -.05, y + R, -.69, -.05, y + R, .69, .03, 6); A.end();
    if (load === 'sacs') { A.begin('ar_cloth'); const p = FW(x, z, d, -.3, -.2), t = FW(x, z, d, .25, .15), u = FW(x, z, d, -.05, 0); A.sack(p[0], yb + .04, p[1], .7, .4, .28, DV[d][0] ? Math.PI / 2 : 0); A.sack(t[0], yb + .04, t[1], .7, .4, .28, DV[d][0] ? Math.PI / 2 + .2 : .2, [.5, .44, .3]); A.sack(u[0], yb + .28, u[1], .68, .38, .26, DV[d][0] ? 0 : Math.PI / 2); A.end(); }
    else if (load === 'cagettes') { for (const [a, b] of [[-.35, -.24], [-.35, .24], [.3, -.24], [.3, .24]]) { const p = FW(x, z, d, a, b); cagette(p[0], p[1], yb + .04, DV[d][0] ? 'x' : 'z', 1 + ((a > 0 && b > 0) ? 1 : 0), false); } }
    else { A.begin('ar_plank'); A.tint(.66, .58, .42); FB(x, z, d, -.62, -.02, yb + .04, yb + .44, -.42, .42); A.tint(.6, .54, .4); FB(x, z, d, .04, .6, yb + .04, yb + .36, -.4, .4); A.end(); }
    FC(x, z, d, -.78, .74, y, yb + .32, -.67, .67, 'wood', 'charrette'); };
  /* cagette d'olives à claire-voie ; olives en tas dessus (lot plein) */
  const cagette = (x, z, y, ax, n = 1, col = true) => { const a = ax === 'x', hx = a ? .3 : .22, hz = a ? .22 : .3; let yy = y; A.begin('ar_plank'); for (let i = 0; i < n; i++) { const v = .85 + .2 * hs1205(x + i, z); A.tint(.66 * v, .58 * v, .42 * v); A.box(x - hx, x + hx, yy, yy + .03, z - hz, z + hz);
      for (const [a0, a1, b0, b1] of [[x - hx, x + hx, z - hz, z - hz + .025], [x - hx, x + hx, z + hz - .025, z + hz], [x - hx, x - hx + .025, z - hz + .025, z + hz - .025], [x + hx - .025, x + hx, z - hz + .025, z + hz - .025]]) { A.box(a0, a1, yy + .03, yy + .1, b0, b1); A.box(a0, a1, yy + .14, yy + .24, b0, b1); } yy += .25; } A.end();
    A.begin('ar_plant'); A.tint(.13, .09, .12); A.box(x - hx + .026, x + hx - .026, yy - .14, yy - .06, z - hz + .026, z + hz - .026); for (let q = 0; q < 7; q++) { const px = x + (hs1205(q, x) - .5) * (hx * 1.5), pz = z + (hs1205(z, q) - .5) * (hz * 1.5); A.tint(q & 1 ? .3 : .14, q & 1 ? .34 : .1, .12); A.box(px - .022, px + .022, yy - .07, yy - .035, pz - .022, pz + .022); } A.end();
    if (col) { chk('cagette', x - hx, x + hx, y, yy, z - hz, z + hz); k.col(x - hx, x + hx, y, yy, z - hz, z + hz, 'wood'); } };
  /* échelle de cueillette appuyée (pied b, tête t) */
  const ladderL = (bx, bz, y, tx, ty, tz, w = .46) => { const dx = tx - bx, dz = tz - bz, L = Math.hypot(dx, dz) || 1, ox = -dz / L * w / 2, oz = dx / L * w / 2, n = Math.floor(Math.hypot(dx, ty - y, dz) / .3); A.begin('ar_wood'); A.tint(.5, .4, .28);
    for (const s of [-1, 1]) A.rod(bx + s * ox, y - .02, bz + s * oz, tx + s * ox * .7, ty, tz + s * oz * .7, .028, 5); for (let i = 1; i < n; i++) { const t = i / n, w2 = 1 - .3 * t; A.rod(bx + dx * t - ox * w2, y + (ty - y) * t, bz + dz * t - oz * w2, bx + dx * t + ox * w2, y + (ty - y) * t, bz + dz * t + oz * w2, .016, 4); } A.end(); };
  /* billons de terre labourée (le long de ax) et légumes : choux, salades, poireaux */
  const vegRows = (ax, u0, u1, ws, y, kinds) => { A.begin('ar_pvsoil'); A.tint(.68, .52, .4); for (const w of ws) A.ext(ax === 'x' ? 'z' : 'x', [[w - .24, y - .03], [w + .24, y - .03], [w + .13, y + .11], [w - .13, y + .11]], u0, u1); A.end();
    A.begin('ar_plant'); ws.forEach((w, i) => { const kd = kinds[i % kinds.length], step = kd === 'poireau' ? .22 : kd === 'chou' ? .42 : .32; for (let u = u0 + .25; u < u1 - .15; u += step) { const j = hs1205(u, w), [px, , pz] = P3(ax, u + (j - .5) * .06, 0, w + (hs1205(w, u) - .5) * .06);
      if (kd === 'chou') { A.tint(.3 + .08 * j, .46 + .1 * j, .3); A.blob(px, y + .19, pz, .15, .1); A.tint(.42, .56, .36); A.blob(px, y + .24, pz, .085, .07); }
      else if (kd === 'salade') { A.tint(.42 + .1 * j, .62, .24); A.blob(px, y + .16, pz, .11, .06); }
      else { A.tint(.34, .5, .3); for (const s of [-1, 1]) { A.tri(px - .012, y + .1, pz, px + .012, y + .1, pz, px + s * .06, y + .42 + .08 * j, pz + s * .02); A.tri(px + .012, y + .1, pz, px - .012, y + .1, pz, px + s * .06, y + .42 + .08 * j, pz + s * .02); } } } }); A.end(); };
  /* arrosoir de tôle galvanisée */
  const wcan = (x, z, y, d = 'x+') => { A.begin('ar_iron'); A.tint(.62, .64, .62); lathe(x, z, y, [[.13, 0], [.13, .26], [.1, .29], [0, .29]], 10); const s = FW(x, z, d, .1, 0), t = FW(x, z, d, .42, 0), h0 = FW(x, z, d, -.12, 0), h1 = FW(x, z, d, .06, 0);
    A.rod(s[0], y + .06, s[1], t[0], y + .34, t[1], .016, 5); A.rod(h0[0], y + .27, h0[1], h0[0], y + .4, h0[1], .012, 4); A.rod(h0[0], y + .4, h0[1], h1[0], y + .4, h1[1], .012, 4); A.rod(h1[0], y + .4, h1[1], h1[0], y + .28, h1[1], .012, 4); A.tint(.5, .52, .5); A.rod(t[0], y + .34, t[1], t[0] + (t[0] - s[0]) * .08, y + .36, t[1] + (t[1] - s[1]) * .08, .035, 6); A.end(); chk('arrosoir', x - .14, x + .14, y, y + .3, z - .14, z + .14); };
  /* outil appuyé au mur : manche et fer (bêche, râteau, fourche) ; wax = axe du mur (le fer s'étale le long du mur) */
  const tool = (bx, bz, y, tx, ty, tz, kind, wax) => { A.begin('ar_wood'); A.tint(.56, .44, .3); A.rod(bx, y + .02, bz, tx, ty, tz, .018, 5); A.end(); A.begin('ar_iron'); A.tint(.34, .33, .31); const E = (f) => (wax === 'x' ? [bx + f, bz] : [bx, bz + f]);
    if (kind === 'beche') { const p = E(-.1), q = E(.1); A.box(Math.min(p[0], q[0]) - (wax === 'x' ? 0 : .012), Math.max(p[0], q[0]) + (wax === 'x' ? 0 : .012), y, y + .28, Math.min(p[1], q[1]) - (wax === 'x' ? .012 : 0), Math.max(p[1], q[1]) + (wax === 'x' ? .012 : 0)); }
    else if (kind === 'rateau') { const p = E(-.2), q = E(.2); A.rod(p[0], y + .06, p[1], q[0], y + .06, q[1], .012, 4); for (let i = 0; i < 8; i++) { const t = E(-.18 + i * .0514); A.rod(t[0], y + .06, t[1], t[0], y, t[1], .006, 3); } }
    else { const p = E(-.1), q = E(.1); A.rod(p[0], y + .22, p[1], q[0], y + .22, q[1], .012, 4); for (const f of [-.09, -.03, .03, .09]) { const t = E(f), u = E(f * 1.1); A.rod(t[0], y + .22, t[1], u[0], y, u[1], .008, 3); } } A.end(); };
  /* brouette de bois, roue à l'avant, chargée */
  const barrow = (x, z, y, d, load = 'terre') => { A.begin('ar_wood'); A.tint(.48, .37, .26); FB(x, z, d, -.38, .38, y + .34, y + .37, -.26, .26); for (const s of [-1, 1]) FB(x, z, d, -.42, .42, y + .37, y + .58, s * .27 - .015, s * .27 + .015); FB(x, z, d, -.42, -.39, y + .37, y + .58, -.255, .255); FB(x, z, d, .39, .42, y + .37, y + .56, -.255, .255);
    for (const s of [-1, 1]) { FR(x, z, d, .5, y + .2, s * .18, -1.05, y + .55, s * .24, .022, 5); FR(x, z, d, -.3, y + .36, s * .2, -.32, y, s * .22, .02, 4); } A.tint(.36, .28, .2); { const c = FW(x, z, d, .56, 0); wheelR(c[0], y + .19, c[1], DV[d][0] ? 'z' : 'x', .19, .03, 6); } A.end();
    if (load === 'terre') { A.begin('ar_pvsoil'); A.tint(.95, .9, .85); const c = FW(x, z, d, 0, 0); A.blob(c[0], y + .52, c[1], .3, .1); A.end(); } else { A.begin('ar_wood'); A.tint(.46, .34, .22); for (let i = 0; i < 6; i++) FR(x, z, d, -.3, y + .44 + (i % 3) * .07, -.18 + (i >> 1) * .07 + (i & 1) * .03, .34, y + .44 + (i % 3) * .07, -.18 + (i >> 1) * .07 + (i & 1) * .03, .032, 6); A.end(); }
    FC(x, z, d, -.45, .78, y, y + .6, -.32, .32, 'wood', 'brouette'); };
  /* cadran solaire sur colonnette octogonale, gnomon de bronze */
  const sundial = (x, z, y) => { const oct = (R) => { const p = []; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; p.push([x + Math.cos(a) * R, z + Math.sin(a) * R]); } return p; }; A.begin('ar_ashlar'); A.tint(.88, .84, .76); A.prism(oct(.3), y - .03, y + .12); A.tint(.84, .8, .72); A.prism(oct(.15), y + .12, y + .84); A.tint(.88, .84, .76); A.prism(oct(.26), y + .84, y + .92); A.end();
    A.begin('ar_iron'); A.tint(.52, .42, .24); A.box(x - .2, x + .2, y + .92, y + .935, z - .2, z + .2); A.ext('z', [[z - .15, y + .935], [z + .14, y + .935], [z - .15, y + 1.1]], x - .006, x + .006); A.end(); chk('cadran', x - .3, x + .3, y, y + .92, z - .3, z + .3); k.col(x - .3, x + .3, y, y + .92, z - .3, z + .3, 'concrete'); };
  /* mortier sur sa plaque, bipied ; d = vers où il tire */
  const mortar = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.24, .26, .2); FB(x, z, d, -.25, .25, y, y + .05, -.25, .25); const p = FW(x, z, d, -.05, 0), q = FW(x, z, d, .45, 0); A.rod(p[0], y + .05, p[1], q[0], y + 1.05, q[1], .045, 8); A.tint(.18, .19, .16); A.rod(q[0], y + 1.0, q[1], q[0] + (q[0] - p[0]) * .06, y + 1.12, q[1] + (q[1] - p[1]) * .06, .052, 8);
    const m = FW(x, z, d, .3, 0); for (const s of [-1, 1]) { const f = FW(x, z, d, .55, s * .32); A.rod(m[0], y + .75, m[1], f[0], y, f[1], .014, 4); } const c1 = FW(x, z, d, .46, -.26), c2 = FW(x, z, d, .46, .26); A.rod(c1[0], y + .24, c1[1], c2[0], y + .24, c2[1], .01, 4); A.end(); FC(x, z, d, -.25, .25, y, y + .5, -.25, .25, 'metal', 'mortier'); };
  /* mitrailleuse sur bipied (posée sur des sacs : y = dessus des sacs) */
  const mgun = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.14, .14, .13); FB(x, z, d, -.32, .12, y + .07, y + .2, -.045, .045); FR(x, z, d, .12, y + .14, 0, .8, y + .14, 0, .02, 6); A.tint(.2, .2, .18); FR(x, z, d, .16, y + .14, 0, .6, y + .14, 0, .042, 7); for (const s of [-1, 1]) FR(x, z, d, .58, y + .13, 0, .66, y, s * .2, .012, 4);
    A.tint(.36, .27, .18); FB(x, z, d, -.7, -.32, y + .06, y + .16, -.03, .03); FB(x, z, d, -.76, -.62, y + .01, y + .17, -.035, .035); A.tint(.28, .3, .22); FB(x, z, d, -.14, .04, y + .02, y + .08, .045, .2); A.tint(.62, .5, .26); for (let i = 0; i < 6; i++) FB(x, z, d, -.1 + i * .03, -.09 + i * .03, y + .1, y + .16, .045, .1); A.end(); };
  /* statue de saint sur son socle (robe, manteau, mains jointes, tête) */
  const statue = (x, z, y) => { A.begin('ar_ashlar'); A.tint(.84, .8, .72); A.box(x - .26, x + .26, y, y + .12, z - .26, z + .26); A.tint(.8, .76, .68); A.box(x - .2, x + .2, y + .12, y + .78, z - .2, z + .2); A.tint(.86, .82, .74); A.box(x - .25, x + .25, y + .78, y + .86, z - .25, z + .25); A.end();
    A.begin('ar_plaster'); A.tint(.42, .5, .66); lathe(x, z, y + .86, [[.18, 0], [.17, .42], [.15, .62]], 10); A.tint(.88, .84, .74); lathe(x, z, y + .86, [[.15, .62], [.13, .8], [.09, .92], [.05, .95], [0, .955]], 10); A.tint(.86, .74, .62); lathe(x, z, y + 1.8, [[0, 0], [.07, .04], [.085, .12], [.07, .2], [0, .23]], 8); A.tint(.84, .72, .6); A.box(x - .045, x + .045, y + 1.44, y + 1.56, z + .12, z + .19); A.end();
    chk('statue', x - .26, x + .26, y, y + 2.05, z - .26, z + .26); k.col(x - .26, x + .26, y, y + 2.05, z - .26, z + .26, 'concrete'); };
  /* séchoir à linge pliant (deux pieds en A, trois barreaux) : torchons, chemises, chaussettes */
  const airer = (x, z, y, d, L = 1.6) => { A.begin('ar_wood'); A.tint(.62, .52, .38); for (const b of [-L / 2, L / 2]) { FR(x, z, d, -.3, y, b, -.015, y + 1.32, b, .018, 4); FR(x, z, d, .3, y, b, .015, y + 1.32, b, .018, 4); } for (const [a, h] of [[0, 1.3], [-.16, .7], [.16, .7]]) FR(x, z, d, a, y + h, -L / 2, a, y + h, L / 2, .013, 4); A.end();
    A.begin('ar_cloth'); const LIN = [[.9, .9, .86], [.62, .66, .74], [.4, .42, .3], [.86, .82, .7], [.72, .3, .24]]; let i = 0; for (const [a, h] of [[0, 1.3], [-.16, .7], [.16, .7]]) { let b = -L / 2 + .08; while (b < L / 2 - .2) { const w = .22 + .16 * hs1205(b, h), c = LIN[(i++ * 3 + (h > 1 ? 1 : 0)) % LIN.length], dr = h > 1 ? .42 : .3; if (b + w > L / 2 - .06) break; A.tint(...c);
        FB(x, z, d, a - .022, a - .016, y + h - dr, y + h + .012, b, b + w); FB(x, z, d, a + .016, a + .022, y + h - dr * .8, y + h + .012, b, b + w); FB(x, z, d, a - .022, a + .022, y + h + .012, y + h + .018, b, b + w); b += w + .05; } } A.end(); FC(x, z, d, -.32, .32, y, y + 1.34, -L / 2 - .03, L / 2 + .03, 'wood', 'sechoir'); };
  /* paillasse posée au sol (toile rayée bourrée), couverture, capote roulée en oreiller */
  const paillasse = (x, z, y, ax, bl = [.4, .42, .32]) => { const a = ax === 'x', hx = a ? .95 : .4, hz = a ? .4 : .95; A.begin('ar_cloth'); A.tint(.72, .68, .56); A.box(x - hx, x + hx, y, y + .13, z - hz, z + hz, 0, 'y'); A.tint(...bl); const f = .62; a ? A.box(x - hx + .02, x + hx * f, y + .13, y + .16, z - hz - .01, z + hz + .01, 0, 'y') : A.box(x - hx - .01, x + hx + .01, y + .13, y + .16, z - hz + .02, z + hz * f, 0, 'y');
    A.tint(bl[0] * .85, bl[1] * .85, bl[2] * .85); a ? (A.box(x - hx + .02, x + hx * f, y + .02, y + .13, z - hz - .012, z - hz - .002), A.box(x - hx + .02, x + hx * f, y + .02, y + .13, z + hz + .002, z + hz + .012)) : (A.box(x - hx - .012, x - hx - .002, y + .02, y + .13, z - hz + .02, z + hz * f), A.box(x + hx + .002, x + hx + .012, y + .02, y + .13, z - hz + .02, z + hz * f)); A.end();
    const pz = a ? [x + hx - .2, z] : [x, z + hz - .2]; bedroll(pz[0], y + .1, pz[1], a ? 'z' : 'x', [.36, .38, .26]); chk('paillasse', x - hx, x + hx, y, y + .16, z - hz, z + hz); k.col(x - hx, x + hx, y, y + .16, z - hz, z + hz, 'wood'); };
  /* buffet d'orgue positif (dos au mur côté -a) : soubassement, clavier, buffet à tuyaux d'étain (plus hauts au milieu), corniche, banc */
  const organ = (x, z, y, d, L = 2.6) => { const hl = L / 2; A.begin('ar_wood'); A.tint(.38, .26, .16); FB(x, z, d, -.45, .35, y, y + .92, -hl, hl); A.tint(.3, .2, .13); FB(x, z, d, .35, .365, y + .1, y + .62, -hl + .08, -.03); FB(x, z, d, .35, .365, y + .1, y + .62, .03, hl - .08);
    A.tint(.36, .25, .16); FB(x, z, d, .35, .58, y + .68, y + .74, -.62, .62); FB(x, z, d, -.45, -.1, y + .92, y + 2.62, -hl, -hl + .1); FB(x, z, d, -.45, -.1, y + .92, y + 2.62, hl - .1, hl); FB(x, z, d, -.45, -.12, y + .92, y + 2.62, -hl + .1, hl - .1);
    A.tint(.42, .3, .19); FB(x, z, d, -.48, -.06, y + 2.62, y + 2.78, -hl - .03, hl + .03); FB(x, z, d, -.44, -.1, y + 2.78, y + 2.86, -hl + .05, hl - .05); FB(x, z, d, -.47, 0, y + .92, y + .97, -hl - .02, hl + .02);
    A.tint(.3, .21, .14); FB(x, z, d, .05, .09, y + .92, y + 1.3, -.42, .42); FB(x, z, d, .09, .13, y + .92, y + .96, -.42, .42); A.end();
    A.begin('ar_plaster'); A.tint(.9, .88, .8); FB(x, z, d, .37, .55, y + .74, y + .765, -.58, .58); A.tint(.08, .07, .07); for (let i = 0; i < 16; i++) { if ([2, 6, 9, 13].includes(i)) continue; const b = -.56 + i * .072; FB(x, z, d, .45, .55, y + .765, y + .785, b, b + .03); } A.tint(.92, .9, .84); FB(x, z, d, .09, .093, y + 1.0, y + 1.24, -.18, .18); A.end();
    A.begin('ar_iron'); const nP = 17; for (let i = 0; i < nP; i++) { const t = (i + .5) / nP, b = -hl + .14 + (L - .28) * t, ex = Math.abs(t - .5) * 2, h = .6 + .9 * (1 - ex) * (1 - ex) + (i % 2 ? 0 : .06), rr = .028 + .022 * (1 - ex), p = FW(x, z, d, -.06, b); A.tint(.74, .74, .7); A.rod(p[0], y + 1.03, p[1], p[0], y + .97 + h, p[1], rr, 8); A.rod(p[0], y + .97, p[1], p[0], y + 1.03, p[1], rr * .45, 6); A.tint(.12, .12, .12); { const m = FW(x, z, d, -.06 + rr * .9, b); A.box(m[0] - .012, m[0] + .012, y + 1.1, y + 1.14, m[1] - .012, m[1] + .012); } } A.end();
    A.begin('ar_wood'); A.tint(.4, .29, .19); FB(x, z, d, .86, 1.16, y + .44, y + .49, -.55, .55); for (const b of [-.48, .48]) FB(x, z, d, .88, 1.14, y, y + .44, b - .03, b + .03); A.end();
    FC(x, z, d, -.48, .58, y, y + 2.86, -hl - .03, hl + .03, 'wood', 'orgue'); FC(x, z, d, .86, 1.16, y, y + .49, -.55, .55, 'wood', 'banc-orgue'); };
  /* lutrin de chœur (pied tourné, pupitre incliné vers le lecteur, antiphonaire ouvert) ; d = côté du lecteur */
  const lectern = (x, z, y, d) => { const ax = DV[d][0] ? 'x' : 'z', s = DV[d][0] || DV[d][1], c = ax === 'x' ? x : z, cw = ax === 'x' ? z : x, top = t => y + 1.3 - .23 * (t + .28) / .58;
    A.begin('ar_wood'); A.tint(.36, .25, .16); A.box(x - .26, x + .26, y, y + .08, z - .26, z + .26); lathe(x, z, y + .08, [[.06, 0], [.05, .9], [.08, .98], [0, 1.0]], 8);
    A.ext(ax, [[c - .28 * s, top(-.28)], [c + .3 * s, top(.3)], [c + .3 * s, top(.3) - .05], [c - .28 * s, top(-.28) - .05]], cw - .3, cw + .3); FB(x, z, d, .28, .31, top(.3) - .04, top(.3) + .04, -.3, .3); A.end();
    A.begin('ar_cloth'); A.tint(.88, .84, .7); for (const [w0, w1] of [[cw - .26, cw - .004], [cw + .004, cw + .26]]) A.ext(ax, [[c - .24 * s, top(-.24) + .001], [c + .26 * s, top(.26) + .001], [c + .26 * s, top(.26) + .022], [c - .24 * s, top(-.24) + .03]], w0, w1); A.end();
    chk('lutrin', x - .3, x + .3, y, y + 1.3, z - .3, z + .3); k.col(x - .26, x + .26, y, y + 1.2, z - .26, z + .26, 'wood'); };
  /* brancard (deux hampes, toile, quatre pieds) */
  const stretcher = (x, z, y, ax) => { const a = ax === 'x', P2 = (u, w) => (a ? [x + u, z + w] : [x + w, z + u]); A.begin('ar_wood'); A.tint(.52, .41, .28); for (const s of [-1, 1]) { const p = P2(-1.1, s * .27), q = P2(1.1, s * .27); A.rod(p[0], y + .13, p[1], q[0], y + .13, q[1], .022, 5); for (const u of [-.8, .8]) { const f = P2(u, s * .27); A.box(f[0] - .02, f[0] + .02, y, y + .11, f[1] - .02, f[1] + .02); } } A.end();
    A.begin('ar_cloth'); A.tint(.44, .44, .34); { const p = P2(-.9, -.26), q = P2(.9, .26); A.box(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y + .125, y + .14, Math.min(p[1], q[1]), Math.max(p[1], q[1])); } A.end(); const p = P2(-1.12, -.3), q = P2(1.12, .3); chk('brancard', Math.min(p[0], q[0]), Math.max(p[0], q[0]), y, y + .155, Math.min(p[1], q[1]), Math.max(p[1], q[1])); k.col(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y, y + .155, Math.min(p[1], q[1]), Math.max(p[1], q[1]), 'wood'); };
  /* chariot de soins à deux plateaux, roulettes ; cuvette, flacons, boîte à instruments */
  const trolley = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.8, .8, .76); for (const a of [-.26, .26]) for (const b of [-.4, .4]) FB(x, z, d, a - .015, a + .015, y + .06, y + .86, b - .015, b + .015); for (const yy of [.26, .82]) FB(x, z, d, -.28, .28, y + yy, y + yy + .025, -.42, .42); A.tint(.2, .2, .2); for (const a of [-.26, .26]) for (const b of [-.4, .4]) FB(x, z, d, a - .02, a + .02, y, y + .06, b - .025, b + .025); A.end();
    { const p = FW(x, z, d, .02, -.2); A.begin('ar_plaster'); A.tint(.9, .9, .88); lathe(p[0], p[1], y + .845, [[.08, 0], [.15, .06], [.16, .07], [0, .07]], 10); A.end(); } { const p = FW(x, z, d, -.08, .2); bottle(p[0], y + .845, p[1], [.36, .22, .1], .22); } { const p = FW(x, z, d, .1, .27); bottle(p[0], y + .845, p[1], [.8, .82, .8], .18); }
    A.begin('ar_iron'); A.tint(.72, .72, .7); FB(x, z, d, -.18, .1, y + .285, y + .34, -.3, .1); A.end(); FC(x, z, d, -.29, .29, y, y + .86, -.43, .43, 'metal', 'chariot'); };
  /* armoire à pharmacie (dos au mur côté -a) : caisson blanc, deux portes vitrées sur rayons garnis, tiroir */
  const pharmacy = (x, z, y, d, w = 1.0) => { const hw = w / 2; A.begin('ar_wood'); A.tint(.86, .85, .8); FB(x, z, d, -.21, .21, y, y + .08, -hw + .03, hw - .03); FB(x, z, d, -.21, .19, y + .08, y + 1.9, -hw, -hw + .03); FB(x, z, d, -.21, .19, y + .08, y + 1.9, hw - .03, hw); FB(x, z, d, -.21, -.19, y + .08, y + 1.9, -hw + .03, hw - .03); FB(x, z, d, -.21, .2, y + 1.9, y + 1.96, -hw - .01, hw + .01); FB(x, z, d, -.19, .19, y + .08, y + .12, -hw + .03, hw - .03);
    for (const yy of [.62, 1.0, 1.4]) FB(x, z, d, -.19, .17, y + yy, y + yy + .02, -hw + .03, hw - .03); FB(x, z, d, .16, .19, y + .12, y + .5, -hw + .03, hw - .03); A.end();
    for (const yy of [.64, 1.02, 1.42]) for (let b = -hw + .1; b < hw - .1; b += .12) { const p = FW(x, z, d, -.04 + .06 * hs1205(b, yy), b); bottle(p[0], y + yy, p[1], [[.36, .22, .1], [.2, .3, .44], [.84, .84, .82], [.24, .34, .2]][(hs1205(yy, b) * 4) | 0], .14 + .1 * hs1205(b + 1, yy)); }
    A.begin('ar_wood'); A.tint(.82, .81, .76); for (const s of [-1, 1]) { const b0 = s < 0 ? -hw + .03 : .004, b1 = s < 0 ? -.004 : hw - .03; FB(x, z, d, .17, .2, y + .5, y + .55, b0, b1); FB(x, z, d, .17, .2, y + 1.84, y + 1.9, b0, b1); FB(x, z, d, .17, .2, y + .55, y + 1.84, b0, b0 + .05); FB(x, z, d, .17, .2, y + .55, y + 1.84, b1 - .05, b1); } A.end();
    A.begin('ar_iron'); A.tint(.3, .28, .25); FB(x, z, d, .2, .215, y + 1.1, y + 1.22, -.035, -.01); FB(x, z, d, .19, .205, y + .3, y + .33, -.08, .08); A.end(); FC(x, z, d, -.21, .2, y, y + 1.96, -hw - .01, hw + .01, 'wood', 'pharmacie'); };
  /* standard téléphonique de campagne (dos côté -a) : caisson, tableau de jacks, fiches et cordons, combiné */
  const switchboard = (x, z, y, d) => { A.begin('ar_wood'); A.tint(.34, .27, .18); FB(x, z, d, -.22, .22, y, y + .72, -.36, .36); FB(x, z, d, -.22, .02, y + .72, y + 1.28, -.36, .36); A.end(); A.begin('ar_iron'); A.tint(.14, .14, .13); FB(x, z, d, .02, .03, y + .78, y + 1.22, -.32, .32);
    A.tint(.62, .56, .36); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) FB(x, z, d, .03, .038, y + .84 + i * .1, y + .86 + i * .1, -.26 + j * .1, -.24 + j * .1); A.tint(.12, .12, .12); for (let j = 0; j < 5; j++) FR(x, z, d, .16, y + .73, -.24 + j * .12, .03, y + .9 + (j % 3) * .1, -.25 + j * .11, .008, 3); A.end(); phone(...FW(x, z, d, .12, -.22), y + .72, d); FC(x, z, d, -.22, .22, y, y + 1.28, -.36, .36, 'wood', 'standard'); };
  /* étau d'établi et outils posés */
  const vise = (x, z, y, d) => { A.begin('ar_iron'); A.tint(.3, .34, .4); FB(x, z, d, -.06, .06, y, y + .06, -.08, .08); FB(x, z, d, .06, .1, y, y + .14, -.08, .08); FB(x, z, d, .12, .16, y + .02, y + .14, -.08, .08); A.tint(.5, .5, .48); FR(x, z, d, .06, y + .08, 0, .26, y + .08, 0, .012, 4); FR(x, z, d, .26, y + .08, -.1, .26, y + .08, .1, .008, 4); A.end(); };
  /* bicyclette appuyée au mur (roues dans le plan parallèle au mur ; ax = axe du mur, c = plan du mur, s = côté pièce) */
  const bicycle = (ax, c, s, u, y) => { const w = c + s * .26, W = (uu, yy) => P3(ax, uu, yy, w), R = .34, wa = ax === 'x' ? 'z' : 'x', rd = (a, b, r = .016) => A.rod(a[0], a[1], a[2], b[0], b[1], b[2], r, 5);
    A.begin('ar_iron'); A.tint(.1, .1, .1); for (const uu of [u - .52, u + .52]) { const p = W(uu, y + R); wheelR(p[0], p[1], p[2], wa, R, .018, 12); }
    A.tint(.2, .28, .22); const hubB = W(u - .52, y + R), hubF = W(u + .52, y + R), crank = W(u - .08, y + .3), seat = W(u - .2, y + .86), head = W(u + .36, y + .9), headLo = W(u + .42, y + .7);
    rd(hubB, crank); rd(crank, seat); rd(seat, head); rd(crank, headLo); rd(hubB, seat, .012); rd(headLo, hubF, .014); rd(head, headLo, .02); A.tint(.12, .12, .12); rd(seat, W(u - .23, y + .97), .012); rd(head, W(u + .34, y + 1.02), .014);
    { const a = P3(ax, u + .34, y + 1.02, w - s * .23), b = P3(ax, u + .34, y + 1.02, w + s * .23); rd(a, b, .013); } { const p = W(u - .24, y + .98); A.box(p[0] - (ax === 'x' ? .12 : .05), p[0] + (ax === 'x' ? .12 : .05), y + .97, y + 1.02, p[2] - (ax === 'x' ? .05 : .12), p[2] + (ax === 'x' ? .05 : .12)); }
    { const p = W(u - .08, y + .3); fanDisc(wa, p[0], p[1], p[2], s, .09, 8); } A.end();
    const a = P3(ax, u - .9, 0, c + s * .14), b = P3(ax, u + .9, 0, c + s * .38); chk('bicyclette', Math.min(a[0], b[0]), Math.max(a[0], b[0]), y, y + 1.0, Math.min(a[2], b[2]), Math.max(a[2], b[2])); k.col(Math.min(a[0], b[0]), Math.max(a[0], b[0]), y, y + 1.0, Math.min(a[2], b[2]), Math.max(a[2], b[2]), 'metal'); };
  /* fusil appuyé (crosse au sol en b, canon en t) */
  const rifle = (bx, bz, y, tx, ty, tz) => { const f = .45, mx = bx + (tx - bx) * f, my = y + (ty - y) * f, mz = bz + (tz - bz) * f; A.begin('ar_wood'); A.tint(.4, .28, .18); A.rod(bx, y + .01, bz, mx, my, mz, .03, 5); A.end(); A.begin('ar_iron'); A.tint(.14, .14, .13); A.rod(mx, my, mz, tx, ty, tz, .011, 4); A.end(); };
  /* tas de sacs (farine, pommes de terre) */
  const sackPile = (x, z, y, ax, n = 3, c = [.6, .55, .4]) => { A.begin('ar_cloth'); const a = ax === 'x', yaw = a ? 0 : Math.PI / 2; for (let i = 0; i < Math.min(n, 3); i++) { const o = (i - (Math.min(n, 3) - 1) / 2) * .44; A.sack(x + (a ? 0 : o), y, z + (a ? o : 0), .72, .42, .28, yaw + (hs1205(i, x) - .5) * .2, c); }
    if (n > 3) { for (let i = 0; i < n - 3; i++) { const o = (i - (n - 4) / 2) * .44; A.sack(x + (a ? 0 : o), y + .24, z + (a ? o : 0), .7, .4, .26, yaw + (hs1205(x, i) - .5) * .3, [c[0] * .95, c[1] * .95, c[2] * .95]); } } A.end();
    const L = Math.min(n, 3) * .44 + .04; chk('sacs', a ? x - .38 : x - L / 2, a ? x + .38 : x + L / 2, y, y + .5, a ? z - L / 2 : z - .38, a ? z + L / 2 : z + .38); k.col(a ? x - .36 : x - L / 2, a ? x + .36 : x + L / 2, y, y + (n > 3 ? .48 : .26), a ? z - L / 2 : z - .36, a ? z + L / 2 : z + .36, 'wood'); };
  /* [notes-1205] le dehors habité, posé avant le sol vivant (les touffes d'herbe évitent ces pièces) : chaque groupe hors des apparitions (2,4 m),
     des fins de zone, des escaliers et des passages */
  room('vie-1205', r => { const PK2 = propKit(k);
    /* note 05 — basse-cour : cuisine de campagne sous bâche entre la tente ouest et le mât (cuisinière dehors, côté ouvert, son tuyau loin de la toile),
       table de cuisine, sacs de pommes de terre, caisses de conserves, tonneau d'eau, bois de chauffe ; dépôt de vivres et d'essence à l'est du mât ;
       point de munitions derrière les apparitions nord */
    { const y = BL;
      tarp('x', -38.2, -34.6, -35.8, -38.6, y, 2.5, 2.05, [.34, .35, .24]);
      chk('table-cuisine', -37.5, -35.5, y, y + .8, -37.94, -37.16); table(-36.5, -37.55, y, 2.0, .78, r, .8);
      { const t = y + .8; A.begin('ar_iron'); A.tint(.3, .3, .29); lathe(-37.1, -37.6, t, [[.16, 0], [.18, .03], [.18, .2], [.16, .22], [0, .23]], 10); A.tint(.62, .6, .56); lathe(-36.45, -37.5, t, [[.12, 0], [.22, .07], [.23, .08], [0, .08]], 10); A.tint(.24, .24, .23); A.box(-35.95, -35.65, t, t + .03, -37.8, -37.4); A.rod(-35.8, t + .015, -37.6, -35.4, t + .015, -37.6, .012, 4); A.end();
        A.begin('ar_plaster'); A.tint(.72, .52, .3); for (const [x, z] of [[-35.9, -37.3], [-36.05, -37.85]]) lathe(x, z, t, [[.06, 0], [.08, .03], [.075, .07], [0, .085]], 8); A.end(); }
      fieldStove(-35.4, -35.25, y, 'z-');
      sackPile(-38.0, -37.2, y, 'x', 4, [.58, .5, .34]); crates(-35.05, -38.1, y, r, 2, .6); A.cask(-34.95, -36.65, y, .3, .8);
      chk('bois', -40.1, -38.7, y, y + .8, -38.1, -36.3); PK2.woodpile(-39.4, -37.2, y, 'z+', 1.6, .8, .55);
      /* dépôt à l'est du mât : palettes de caisses, palette filmée, jerricanes, fûts */
      chk('palette-1', -28.1, -26.9, y, y + 1.1, -35.7, -34.7); { const t = PK2.pallet(-27.5, -35.2, y, 'x+', 1); PK2.crate(-27.75, -35.2, t, .6, .45, .7, 'x+'); PK2.crate(-27.18, -35.2, t, .5, .38, .6, 'x+'); }
      chk('palette-2', -26.4, -25.2, y, y + 1.3, -35.7, -34.7); PK2.wrapped(-25.8, -35.2, y, 'x+', 1.1);
      for (let i = 0; i < 4; i++) jerry(-27.8 + i * .38, -36.25, y, 'z-', i === 2 ? [.46, .42, .3] : OLV);
      for (const [x, z] of [[-25.95, -36.45], [-25.32, -36.45]]) { chk('fut', x - .3, x + .3, y, y + .9, z - .3, z + .3); PK2.barrel(x, z, y); }
      /* point de munitions derrière les apparitions : table, caisses ouvertes et fermées, grenades en caisse de bois, jerricane d'eau */
      chk('table-munitions', -33, -31.4, y, y + .78, -50.35, -49.65); table(-32.2, -50.0, y, 1.6, .7, r);
      ammo(-32.6, -50.05, y + .78, 'z+', 2); ammo(-33.6, -50.1, y, 'x+', 3); ammo(-34.22, -50.1, y, 'x+', 2); jerry(-30.95, -50.2, y, 'z+');
      { A.begin('ar_plank'); A.tint(.6, .5, .34); A.box(-32.2, -31.7, y + .78, y + .92, -50.25, -49.85); A.tint(.2, .22, .16); for (let i = 0; i < 6; i++) { const gx = -32.1 + (i % 3) * .15, gz = -50.15 + (i < 3 ? 0 : .2); A.box(gx - .03, gx + .03, y + .92, y + .96, gz - .04, gz + .04); } A.end(); }
      helmet(-34.22, y + .4, -50.1); }
    /* note 04 (vue de la note) : poste radio au pied du mât, à la place de deux blocs nus : caisse servant de table et poste ; caisses de piles et
       jerricane de l'autre côté du mât */
    { const y = BL; crates(-30.9, -36.05, y, r, 1, .8); radio(-30.9, -36.1, y + .8 * .78, 'x-');
      ammo(-29.2, -36.05, y, 'z+', 2); jerry(-28.82, -36.1, y, 'x+'); }

    /* note 06 — oliveraie nord : récolte en cours sous l'olivier (toile étendue, cagettes, échelle), charrette à bras chargée, pièce de mortier dans son
       fer à cheval de sacs, dépôt bâché contre le rocher ; apparitions, fins de zone et escaliers dégagés */
    { const y = NH;
      { /* [notes-1205] toile au-dessus du relief de l'herbe (jusqu'à +5 cm) : elle n'est plus mangée par le sol */ const cx = 0, cz = -51.2, n = 16, sy = (a, rd) => y + .066 + .012 * Math.sin(a * 5 + rd * 3) * (rd / 2); A.begin('ar_cloth'); A.tint(.52, .47, .34); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, r0 = .4 + j * .55, r1 = r0 + .55, p = (a, rd) => [cx + Math.cos(a) * rd, sy(a, rd), cz + Math.sin(a) * rd]; QO(p(a0, r0), p(a1, r0), p(a1, r1), p(a0, r1), 0, 1, 0); } A.end();
        A.begin('ar_plant'); for (let q = 0; q < 24; q++) { const a = hs1205(q, 1) * TAU, d = .5 + 1.5 * hs1205(2, q), ox = cx + Math.cos(a) * d, oz = cz + Math.sin(a) * d, oy = sy(a, d) - .004; A.tint(q & 1 ? .13 : .3, q & 1 ? .09 : .34, .12); A.box(ox - .014, ox + .014, oy, oy + .025, oz - .014, oz + .014, 0, 'y'); } A.end(); }
      cagette(2.25, -49.6, y, 'x', 2); cagette(2.95, -50.15, y, 'z', 1); cagette(-1.6, -49.2, y, 'x', 1);
      ladderL(1.05, -50.35, y, .35, y + 2.75, -51.15);
      handcart(13.4, -52.7, y, 'x-', 'cagettes');
      sandbags(4.35, -53.65, 6.85, -53.65, y, 2, r); sandbags(4.35, -53.2, 4.35, -51.9, y, 2, r); sandbags(6.85, -53.2, 6.85, -51.9, y, 2, r);
      mortar(5.6, -52.55, y, 'z+'); crates(7.75, -53.25, y, r, 2, .6); ammo(5.0, -51.25, y, 'x+', 1);
      { const x = -8.3, z = -52.9; crates(x - .5, z, y, r, 2, .8); crates(x + .5, z, y, r, 1, .8); A.begin('ar_cloth'); A.tint(.38, .4, .3); A.box(x + .2, x + .8, y + .624, y + .7, z - .3, z + .26); A.tint(.3, .32, .24); A.box(x + .19, x + .81, y + .655, y + .675, z - .31, z + .27); A.end(); sackPile(x + 1.5, z + .05, y, 'z', 2, [.58, .52, .38]); } }

    /* note 09 — préau du cloître : dans les carrés de buis seulement (la croisée des allées, centre de la zone, reste libre) : potager, simples autour
       d'un cadran solaire, dépôt de munitions, mortier dans un fer à cheval de sacs ; jarres au pied de l'arcade est */
    { const y = P - .12;
      vegRows('z', -18.25, -15.35, [3.65, 4.2, 4.78], y, ['chou', 'salade', 'poireau']); wcan(2.5, -16.5, y, 'z+');
      sundial(10.2, -16.8, y); A.begin('ar_plant'); for (const [x, z, lav] of [[9.4, -17.8, 1], [11.0, -17.8, 0], [9.4, -15.8, 0], [11.0, -15.8, 1]]) { A.tint(...(lav ? [.36, .44, .34] : [.42, .5, .36])); A.blob(x, y + .16, z, .3, .17); A.tint(...(lav ? [.4, .48, .36] : [.48, .56, .4])); A.blob(x + .12, y + .24, z - .06, .17, .11); if (lav) { A.tint(.46, .36, .6); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = .16 + .08 * (i & 1); A.box(x + Math.cos(a) * d - .025, x + Math.cos(a) * d + .025, y + .3, y + .36, z + Math.sin(a) * d - .025, z + Math.sin(a) * d + .025); } } } A.end();
      ammo(3.8, -10.3, y, 'x+', 3); ammo(3.8, -9.7, y, 'x+', 3); ammo(4.45, -10.3, y, 'x+', 2); ammo(4.45, -9.7, y, 'x+', 1); for (const z of [-8.55, -8.15]) jerry(3.75, z, y, 'x+'); jerry(4.2, -8.35, y, 'x+', [.46, .42, .3]);
      sandbags(9.25, -7.95, 11.15, -7.95, y, 2, r); sandbags(9.25, -10.0, 9.25, -8.45, y, 2, r); sandbags(11.15, -10.0, 11.15, -8.45, y, 2, r); mortar(10.2, -9.3, y, 'z-'); crates(10.62, -8.72, y, r, 1, .45);
      for (const [x, z, s] of [[13.05, -15.4, .8], [13.05, -10.6, .9], [13.1, -9.85, .65]]) { chk('jarre', x - .26 * s, x + .26 * s, y, y + .72 * s, z - .26 * s, z + .26 * s); A.jar(x, z, y, s); } }

    /* note 19 — jardin de l'est : potager (billons, choux, salades, poireaux, rames de haricots), tonneau de pluie et arrosoir, outils contre le mur
       de l'aile est, brouette ; dépôt de munitions sur palettes contre le conteneur ; charrette à bras ; fûts près du point B. Apparition (36 ; -2,6),
       point B, zone C et pied de l'escalier du rempart dégagés */
    { const y = P;
      vegRows('z', -4.2, .2, [39.75, 40.45, 41.15, 41.85, 42.55], y, ['chou', 'poireau', 'salade', 'chou', 'salade']);
      { A.begin('ar_wood'); A.tint(.5, .42, .3); for (const [cx, cz] of [[41.5, -4.55], [42.6, -4.55]]) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; A.rod(cx + Math.cos(a) * .3, y - .05, cz + Math.sin(a) * .3, cx, y + 1.7, cz, .014, 4); } A.end();
        A.begin('ar_plant'); for (const [cx, cz] of [[41.5, -4.55], [42.6, -4.55]]) for (let q = 0; q < 9; q++) { const t = .15 + q / 9 * .75, a = q * 2.3; A.tint(.3, .46, .22); A.blob(cx + Math.cos(a) * .3 * (1 - t), y + .1 + 1.6 * t, cz + Math.sin(a) * .3 * (1 - t), .11, .1); } A.end(); chk('rames', 41.1, 43, y, y + 1.7, -4.95, -4.15); }
      chk('tonneau', 38.86, 39.54, y, y + .9, .41, 1.09); A.cask(39.2, .75, y, .34, .9); wcan(39.95, .85, y, 'x+');
      for (const [z, kd] of [[2.55, 'beche'], [2.95, 'rateau'], [3.35, 'fourche'], [3.75, 'beche']]) tool(30.42, z, y, 30.035, y + 1.45, z + .04, kd, 'z');
      barrow(31.2, 4.6, y, 'z-'); sackPile(30.48, 5.6, y, 'z', 2, [.6, .55, .4]);
      chk('palette-m1', 34.8, 35.6, y, y + .8, -10.2, -9.0); PK2.pallet(35.2, -9.6, y, 'z+', 1); ammo(35.2, -9.92, y + .144, 'x+', 3); ammo(35.2, -9.3, y + .144, 'x+', 2);
      chk('palette-m2', 34.8, 35.6, y, y + .8, -8.2, -7.0); PK2.pallet(35.2, -7.6, y, 'z+', 1); ammo(35.2, -7.92, y + .144, 'x+', 2); ammo(35.2, -7.3, y + .144, 'x+', 3);
      for (let i = 0; i < 4; i++) jerry(34.5 + (i & 1) * .4, -6.3 - (i >> 1) * .42, y, 'x-', i === 3 ? [.46, .42, .3] : OLV);
      handcart(41.0, 6.2, y, 'x-', 'caisses');
      for (const [x, z] of [[33.25, 5.88], [32.62, 5.85]]) { chk('fut', x - .3, x + .3, y, y + .9, z - .3, z + .3); PK2.barrel(x, z, y, 0x6b5d3a); } }
    PK2.done();
  });
  yield;
  /* ---------- 22 bis. le verger habité et le sol vivant : puits, charrette, brouette, ruches, cabanon et ses outils, murets de pierre sèche,
     cagettes d'olives, filet de récolte ; touffes d'herbe sèche, fleurs, cailloux, olives tombées, herbe haute au pied des murs.
     Les petits détails du sol vont par cases de 8 m en lots fins (retirés au loin et aux qualités basses). ---------- */
  room('verger-vie', r => {
    const R = (a, b) => a + r() * (b - a), lvl = (x, z) => { const c = cAt(x, z); return FL[c] & F_VOID ? -9 : H[c]; };
    const SPW = [[-20, 48], [-14, 50], [-8, 48], [-2, 50], [4, 48], [10, 50], [16, 48], [22, 50], [-45, 44], [50, 20], [-20, 18.2], [25, 18.2], [-10, 30.2], [30, 30.2]];
    /* index des volumes pleins par cases de 4 m (le sol en cases n'y entre pas) */
    const SH = new Map(), shk = (i, j) => i * 1000 + j; for (const q of k.solids) { if (q.occ || q.mvo) continue; for (let i = Math.floor(q.x0 / 4); i <= Math.floor(q.x1 / 4); i++) for (let j = Math.floor(q.z0 / 4); j <= Math.floor(q.z1 / 4); j++) { const kk = shk(i, j); let l = SH.get(kk); if (!l) SH.set(kk, l = []); l.push(q); } }
    const hit = (x0, x1, y0, y1, z0, z1) => { for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) { const l = SH.get(shk(i, j)); if (l) for (const q of l) if (q.y1 > y0 && q.y0 < y1 && q.x0 < x1 && q.x1 > x0 && q.z0 < z1 && q.z1 > z0) return true; } return false; };
    const free = (x0, x1, z0, z1, y, sp = 2.2) => { for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) if (Math.abs(lvl(x, z) - y) > .03 || (FL[cAt(x, z)] & F_RAMP)) return false;
      return !hit(x0, x1, y + .05, y + 2.4, z0, z1) && !SPW.some(p => p[0] > x0 - sp && p[0] < x1 + sp && p[1] > z0 - sp && p[1] < z1 + sp); };
    const skipped = k.pvSkip = [], put = (name, b, f) => { if (!free(...b)) { skipped.push(name); return; } f(); };
    const wheel = (cx, cy, cz, ax, rad, th, nS) => { const W = (u, v) => (ax === 'z' ? [cx + u, cy + v, cz] : [cx, cy + v, cz + u]), n = 14;
      for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; A.log(...W(Math.cos(a0) * rad, Math.sin(a0) * rad), ...W(Math.cos(a1) * rad, Math.sin(a1) * rad), th, { n: 1, seg: 4, taper: 0, wob: 0, caps: false }); }
      for (let i = 0; i < nS; i++) { const a = i / nS * TAU + .2; A.rod(...W(0, 0), ...W(Math.cos(a) * rad * .96, Math.sin(a) * rad * .96), th * .5, 4); }
      const [hx, hy, hz] = W(0, 0); if (ax === 'z') A.log(hx, hy, hz - .09, hx, hy, hz + .09, th * 1.9, { n: 1, seg: 7, taper: 0, wob: 0 }); else A.log(hx - .09, hy, hz, hx + .09, hy, hz, th * 1.9, { n: 1, seg: 7, taper: 0, wob: 0 }); };
    /* caillou ou olive : pyramide basse à quatre pans */
    const nub = (x, y, z, s, h) => { const a0 = r() * TAU, B = [0, 1, 2, 3].map(i => { const a = a0 + i * TAU / 4 + R(-.3, .3), d = s * R(.75, 1.2); return [x + Math.cos(a) * d, y - .012, z + Math.sin(a) * d]; }), T = [x + R(-.3, .3) * s, y + h, z + R(-.3, .3) * s];
      for (let i = 0; i < 4; i++) { const p = B[i], q = B[(i + 1) % 4]; triO(p, q, T, [(p[0] + q[0]) / 2 - x, .5 * s, (p[2] + q[2]) / 2 - z]); } };

    /* puits du verger : margelle, eau, potence de bois, treuil et manivelle, corde et seau cerclé */
    put('puits', [-27.5, -25.5, 46.2, 48.2, T3], () => { const cx = -26.5, cz = 47.2, y = T3;
      A.wellCurb(cx, cz, y, .62, .78, .3, 0, true);
      A.begin('ar_pvwater'); A.tint(.75, .85, .85); for (let i = 0; i < 12; i++) { const a0 = i / 12 * TAU, a1 = (i + 1) / 12 * TAU; triO([cx, y + .3, cz], [cx + Math.cos(a0) * .64, y + .3, cz + Math.sin(a0) * .64], [cx + Math.cos(a1) * .64, y + .3, cz + Math.sin(a1) * .64], [0, 1, 0]); } A.end();
      A.begin('ar_wood'); A.tint(.42, .32, .22); for (const s of [-1, 1]) A.box(cx + s * .77 - .055, cx + s * .77 + .055, y + .78, y + 2.1, cz - .055, cz + .055);
      A.box(cx - .9, cx + .9, y + 2.06, y + 2.16, cz - .07, cz + .07); A.log(cx - .71, y + 1.62, cz, cx + .71, y + 1.62, cz, .07, { n: 1, seg: 8, taper: 0, wob: 0 });
      A.tint(.44, .33, .22); A.log(cx + .12, y + .8, cz - .06, cx + .12, y + 1.02, cz - .06, .12, { n: 1, seg: 8, taper: -.2, wob: 0 }); A.end();
      A.begin('ar_iron'); A.tint(.3, .29, .27); A.rod(cx + .83, y + 1.62, cz, cx + 1.02, y + 1.62, cz, .016, 4); A.rod(cx + 1.02, y + 1.62, cz, cx + 1.02, y + 1.44, cz, .016, 4);
      for (const h of [.84, .98]) A.log(cx + .12, y + h, cz - .06, cx + .12, y + h + .016, cz - .06, .13, { n: 1, seg: 8, taper: 0, wob: 0, caps: false }); A.end(true);
      A.begin('ar_cloth'); A.tint(.62, .54, .4); A.rod(cx + .12, y + 1.6, cz - .06, cx + .12, y + 1.02, cz - .06, .012, 4); A.end(true);
      for (const s of [-1, 1]) k.col(cx + s * .77 - .055, cx + s * .77 + .055, y + .78, y + 2.1, cz - .055, cz + .055, 'wood'); });
    /* charrette de ferme : plateau de planches, ridelles et ranchers, brancards posés au sol, roues à rayons ; sacs dessus */
    put('charrette', [-31.3, -27.6, 50.7, 52.5, T3], () => { const cx = -29.5, cz = 51.6, y = T3, wr = .5, ax0 = cx + .15;
      A.begin('ar_wood'); for (let i = 0; i < 6; i++) { const v = .88 + .2 * r(); A.tint(.52 * v, .4 * v, .28 * v); A.box(cx - 1.15, cx + 1.15, y + .66, y + .71, cz - .6 + i * .2 + .006, cz - .6 + (i + 1) * .2 - .006); }
      A.tint(.4, .3, .21); for (const s of [-1, 1]) { A.box(cx - 1.2, cx + 1.2, y + .57, y + .66, cz + s * .55 - .05, cz + s * .55 + .05); A.box(cx - 1.15, cx + 1.15, y + .71, y + .98, s < 0 ? cz - .64 : cz + .6, s < 0 ? cz - .6 : cz + .64);
        for (const u of [-1.08, -.36, .36, 1.08]) A.box(cx + u - .03, cx + u + .03, y + .6, y + 1.04, s < 0 ? cz - .68 : cz + .64, s < 0 ? cz - .64 : cz + .68); }
      A.box(cx + 1.11, cx + 1.15, y + .71, y + .94, cz - .6, cz + .6);
      for (const s of [-1, 1]) A.log(cx - 1.1, y + .6, cz + s * .42, cx - 2.85, y + .07, cz + s * .34, .04, { n: 1, seg: 5, taper: .15, wob: 0 });
      A.log(cx - 2.85, y + .07, cz - .34, cx - 2.85, y + .07, cz + .34, .03, { n: 1, seg: 5, taper: 0, wob: 0 }); A.rod(ax0, y + wr, cz - .8, ax0, y + wr, cz + .8, .04, 6);
      A.tint(.38, .29, .2); for (const s of [-1, 1]) wheel(ax0, y + wr, cz + s * .76, 'z', wr, .045, 10); A.end();
      A.begin('ar_cloth'); A.sack(cx + .55, y + .71, cz - .2, .75, .42, .3, .2); A.sack(cx + .45, y + .71, cz + .26, .7, .4, .28, -.15); A.sack(cx - .4, y + .71, cz, .72, .42, .28, 1.45, [.5, .44, .3]); A.end();
      k.col(cx - 1.2, cx + 1.2, y, y + 1.0, cz - .84, cz + .84, 'wood'); });
    /* brouette de bois chargée de terre, près du puits */
    put('brouette', [-25.2, -23.6, 45.55, 46.25, T3, 1.6], () => { const x = -24.5, z = 45.9, y = T3;
      A.begin('ar_wood'); A.tint(.48, .37, .26); A.box(x - .38, x + .38, y + .34, y + .37, z - .26, z + .26);
      A.box(x - .42, x + .42, y + .37, y + .58, z - .3, z - .27); A.box(x - .42, x + .42, y + .37, y + .58, z + .27, z + .3); A.box(x - .42, x - .39, y + .37, y + .58, z - .27, z + .27); A.box(x + .39, x + .42, y + .37, y + .56, z - .27, z + .27);
      for (const s of [-1, 1]) { A.log(x + .5, y + .2, z + s * .18, x - 1.05, y + .55, z + s * .24, .022, { n: 1, seg: 5, taper: 0, wob: 0 }); A.log(x - .3, y + .36, z + s * .2, x - .32, y, z + s * .22, .02, { n: 1, seg: 4, taper: 0, wob: 0 }); }
      A.tint(.36, .28, .2); wheel(x + .56, y + .19, z, 'z', .19, .03, 6); A.end();
      A.begin('ar_pvsoil'); A.tint(.95, .9, .85); A.blob(x, y + .52, z, .34, .1); A.end();
      k.col(x - .45, x + .78, y, y + .6, z - .32, z + .32, 'wood'); });
    /* ruches peintes sur leurs socles de pierre (corps, hausses, toit plat débordant, planche d'envol, trou de vol) */
    const hive = (x, z, y, col) => { A.begin('ar_ashlar'); A.tint(.8, .78, .72); A.box(x - .22, x - .1, y, y + .18, z - .24, z + .24); A.box(x + .1, x + .22, y, y + .18, z - .24, z + .24); A.end();
      A.begin('ar_plank'); A.tint(...col); A.box(x - .25, x + .25, y + .18, y + .5, z - .25, z + .25); A.tint(col[0] * .95, col[1] * .95, col[2] * .95); A.box(x - .25, x + .25, y + .51, y + .7, z - .25, z + .25); A.box(x - .25, x + .25, y + .71, y + .88, z - .25, z + .25);
      A.tint(.62, .56, .46); A.box(x - .25, x + .25, y + .17, y + .2, z + .25, z + .37); A.tint(.52, .5, .46); A.box(x - .31, x + .31, y + .88, y + .95, z - .31, z + .31); A.end();
      A.begin('ar_dark'); A.tint(.2); A.box(x - .15, x + .15, y + .2, y + .23, z + .249, z + .253); A.end(true); k.col(x - .31, x + .31, y, y + .95, z - .31, z + .37, 'wood'); };
    put('ruches', [33.1, 38.1, 47.1, 47.9, T3], () => { for (const [x, col] of [[33.6, [.86, .84, .76]], [34.95, [.56, .66, .74]], [36.3, [.84, .74, .42]], [37.65, [.8, .8, .74]]]) hive(x, 47.5, T3, col); });
    /* cabanon de pierre sèche, porte de planches fermée, toit de tuiles ; râteau et fourche contre le mur, cagettes d'olives */
    put('cabanon', [48.05, 51.28, 45.95, 49.25, T3, 1.5], () => { const x0 = 48.1, x1 = 51.25, z0 = 46, z1 = 49.2, y = T3, h = 2.25, t = .4;
      A.begin('ar_stonewall'); A.tint(.95, .9, .82); A.box(x0, x1, y, y + h, z0, z0 + t); A.box(x0, x1, y, y + h, z1 - t, z1); A.box(x1 - t, x1, y, y + h, z0 + t, z1 - t);
      A.box(x0, x0 + t, y, y + h, z0 + t, 47.1); A.box(x0, x0 + t, y, y + h, 48.1, z1 - t); A.box(x0, x0 + t, y + 1.98, y + h, 47.1, 48.1); A.end();
      A.begin('ar_wood'); A.tint(.4, .3, .2); A.box(x0 - .02, x0 + t + .02, y + 1.86, y + 1.98, 46.95, 48.25);
      for (let i = 0; i < 5; i++) { const v = .85 + .25 * r(); A.tint(.5 * v, .38 * v, .26 * v); A.box(x0 + .12, x0 + .17, y, y + 1.86, 47.1 + i * .2 + .004, 47.1 + (i + 1) * .2 - .004); }
      A.tint(.36, .27, .19); for (const hh of [.3, 1.45]) A.box(x0 + .08, x0 + .12, y + hh, y + hh + .1, 47.12, 48.08); A.end();
      roofG(x0 - .02, x1 + .02, z0 - .02, z1 + .02, y + h, 'z', { over: .22, pitch: .45 });
      A.begin('ar_wood'); A.tint(.5, .4, .28); A.log(49, y + .02, z1 + .42, 49.15, y + 1.62, z1 + .04, .016, { n: 1, seg: 4, taper: 0, wob: 0 }); A.log(50.2, y + .5, z1 + .3, 50.1, y + 1.58, z1 + .04, .016, { n: 1, seg: 4, taper: 0, wob: 0 }); A.end();
      A.begin('ar_iron'); A.tint(.3, .3, .29); A.box(48.9, 49.4, y + 1.6, y + 1.64, z1 + .02, z1 + .06); for (let i = 0; i < 6; i++) A.rod(48.92 + i * .095, y + 1.6, z1 + .045, 48.92 + i * .095, y + 1.5, z1 + .07, .006, 3);
      for (const dz of [-.06, 0, .06]) A.rod(50.2 + dz, y + .5, z1 + .3, 50.21 + dz, y + .02, z1 + .42, .007, 3); A.end(true);
      k.col(x0, x1, y, y + h + .8, z0, z1, 'concrete'); });
    /* cagette d'olives (lattes ajourées, olives noires et vertes dessus) */
    const oliveCrate = (x, z, y, ax, n) => { const a = ax === 'x', hx = a ? .3 : .22, hz = a ? .22 : .3; let yy = y; A.begin('ar_plank'); for (let i = 0; i < n; i++) { const v = .85 + .2 * r(); A.tint(.66 * v, .58 * v, .42 * v); A.box(x - hx, x + hx, yy, yy + .03, z - hz, z + hz);
        for (const [a0, a1, b0, b1] of [[x - hx, x + hx, z - hz, z - hz + .025], [x - hx, x + hx, z + hz - .025, z + hz], [x - hx, x - hx + .025, z - hz + .025, z + hz - .025], [x + hx - .025, x + hx, z - hz + .025, z + hz - .025]]) { A.box(a0, a1, yy + .03, yy + .1, b0, b1); A.box(a0, a1, yy + .14, yy + .24, b0, b1); }
        yy += .25; } A.end(); A.begin('ar_plant'); A.tint(.08, .06, .07); A.box(x - hx + .03, x + hx - .03, yy - .13, yy - .09, z - hz + .03, z + hz - .03);
      for (let q = 0; q < 22; q++) { const dk = r() < .7; A.tint(dk ? .13 : .32, dk ? .09 : .36, dk ? .12 : .12); nub(x + R(-hx + .05, hx - .05), yy - .09, z + R(-hz + .05, hz - .05), .014, .02); } A.end(true); k.col(x - hx, x + hx, y, yy, z - hz, z + hz, 'wood'); };
    put('cagettes', [46.9, 47.85, 49.45, 51.1, T3, 1.5], () => { oliveCrate(47.4, 49.8, T3, 'x', 2); oliveCrate(47.35, 50.6, T3, 'z', 1); });
    put('cagettes2', [-32.2, -31.2, 49.5, 50.3, T3, 1.5], () => { oliveCrate(-31.7, 49.9, T3, 'x', 1); });
    /* murets de pierre sèche (corps et couvertine de pierres posées de chant) */
    const dryWall = (x0, x1, z0, z1, y, h) => { A.begin('ar_stonewall'); A.tint(.9, .86, .78); A.box(x0, x1, y, y + h - .08, z0, z1); const ax = x1 - x0 > z1 - z0, L = ax ? x1 - x0 : z1 - z0;
      for (let u = 0; u < L - .05;) { const w = Math.min(L - u, R(.28, .5)), v = .85 + .25 * r(), e = R(-.03, .03), yt = y + h + R(-.02, .04); A.tint(.95 * v, .9 * v, .82 * v); if (ax) A.box(x0 + u + .01, x0 + u + w - .01, y + h - .1, yt, z0 - .03 + e, z1 + .03 + e); else A.box(x0 - .03 + e, x1 + .03 + e, y + h - .1, yt, z0 + u + .01, z0 + u + w - .01); u += w; }
      A.end(); k.col(x0, x1, y, y + h, z0, z1, 'concrete'); };
    put('muret-est', [25.6, 31.2, 46.45, 47.05, T3], () => dryWall(25.6, 31.2, 46.5, 47, T3, .78));
    put('muret-ouest', [-27.1, -26.5, 49.4, 53.2, T3, 1.5], () => dryWall(-27.05, -26.55, 49.4, 53.2, T3, .72));
    put('muret-bas', [7.6, 11.4, 45.75, 46.35, T3], () => { dryWall(7.6, 10.4, 45.8, 46.3, T3, .5); A.boulder(10.9, 46.1, .24, { y: T3 - .04, m: 'ar_stonewall', sx: 1.3, tone: .9 }); A.boulder(11.2, 45.85, .16, { y: T3 - .04, m: 'ar_stonewall', sx: 1.2, tone: .85 }); });
    /* filet de récolte étendu sous un olivier (plis légers) */
    { const cx = 19, cz = 41.5, y = T3, n = 16; A.begin('ar_cloth'); A.tint(.3, .42, .26); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, r0 = .45 + j * .62, r1 = r0 + .62, p = (a, rd) => [cx + Math.cos(a) * rd, y + .03 + .02 * Math.sin(a * 5 + rd * 3) * (rd / 2.3), cz + Math.sin(a) * rd]; QO(p(a0, r0), p(a1, r0), p(a1, r1), p(a0, r1), 0, 1, 0); } A.end(); }

    /* sol vivant : touffes (plus hautes et plus sèches au pied des murs), fleurs des champs, cailloux, olives sous les arbres */
    const inInt = (x, y, z) => INT.some(t => x > t[0] - .3 && x < t[1] + .3 && z > t[4] - .3 && z < t[5] + .3 && y > t[2] - .6 && y < t[3]);
    const tuft = (x, y, z, tall, dry) => { const nb = 4 + ((r() * 2) | 0); for (let i = 0; i < nb; i++) { const a = r() * TAU, bx = x + R(-.05, .05), bz = z + R(-.05, .05), h = tall ? R(.26, .5) : R(.13, .3), l = R(.15, .55) * h, w = R(.014, .024), px = -Math.sin(a) * w, pz = Math.cos(a) * w, t = [bx + Math.cos(a) * l, y + h, bz + Math.sin(a) * l];
        if (dry || r() < .3) A.tint(R(.36, .46), R(.32, .4), R(.16, .22)); else A.tint(R(.18, .26), R(.25, .32), R(.08, .12)); const b0 = [bx - px, y - .01, bz - pz], b1 = [bx + px, y - .01, bz + pz]; A.tri(...b0, ...b1, ...t); A.tri(...b1, ...b0, ...t); } };
    const flower = (x, y, z) => { const c = [[.82, .16, .1], [.92, .9, .84], [.92, .78, .22], [.62, .46, .78]][(r() * 4) | 0], h = R(.16, .34), s = R(.025, .04), tx = x + R(-.03, .03), tz = z + R(-.03, .03); A.tint(.34, .42, .2); A.tri(x - .006, y, z, x + .006, y, z, tx, y + h, tz); A.tri(x + .006, y, z, x - .006, y, z, tx, y + h, tz);
      A.tint(...c); const a0 = r() * TAU; for (let i = 0; i < 2; i++) { const a = a0 + i * Math.PI / 3; triO([tx + Math.cos(a) * s, y + h, tz + Math.sin(a) * s], [tx + Math.cos(a + 2.09) * s, y + h + .004, tz + Math.sin(a + 2.09) * s], [tx + Math.cos(a + 4.19) * s, y + h, tz + Math.sin(a + 4.19) * s], [0, 1, 0]); } };
    const TREES = [[-30, 41.3], [-16, 41.3], [-5, 41.6], [6, 41.3], [19, 41.5], [30, 41.3], [46, 41.4], [-32, 52.6], [-24, 53], [-12, 53.1], [0, 53], [14, 53.1], [27, 53], [37, 53], [45.5, 52.8], [-6, -48.5], [0, -51.5], [5, -47.8], [11, -51.2], [14.5, -47.5], [31.5, -51.5], [34, -47.2]];
    const CELL = 8, NC = Math.ceil(2 * S / CELL); let nT = 0, nF = 0, nS = 0, nO = 0;
    for (let ci = 0; ci < NC; ci++) for (let cj = 0; cj < NC; cj++) { const X0 = -S + ci * CELL, Z0 = -S + cj * CELL, pl = [], st = [];
      for (let x = X0 + .5; x < X0 + CELL; x += 1) for (let z = Z0 + .5; z < Z0 + CELL; z += 1) { const px = x + R(-.45, .45), pz = z + R(-.45, .45); if (Math.abs(px) > S - .3 || Math.abs(pz) > S - .3) continue; const c = cAt(px, pz); if (FL[c] & (F_VOID | F_RAMP | F_NOFL)) continue; const y = H[c], m = MAT[c]; if ([[.2, 0], [-.2, 0], [0, .2], [0, -.2]].some(([a, b]) => { const c2 = cAt(px + a, pz + b); return Math.abs(lvl(px + a, pz + b) - y) > .02 || (FL[c2] & F_NOFL); })) continue;
        if (m === M_WATER || m === M_UGF || m === M_FLAG || m === M_TERRA) continue; if (inInt(px, y, pz) || hit(px - .15, px + .15, y + .02, y + .6, pz - .15, pz + .15)) continue;
        let foot = false; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (lvl(px + dx * .7, pz + dz * .7) > y + .6 || hit(px + dx * .5 - .05, px + dx * .5 + .05, y + .1, y + .8, pz + dz * .5 - .05, pz + dz * .5 + .05)) foot = true;
        const pT = m === M_GRASS ? (foot ? .7 : .34) : m === M_SOIL ? (foot ? .6 : .1) : (m === M_GRAV || m === M_ROAD) ? (foot ? .45 : .03) : m === M_ROCK ? (foot ? .3 : .06) : m === M_COB ? .03 : 0;
        const pS = m === M_COB ? .03 : foot ? .5 : m === M_GRASS ? .16 : .3, pF = m === M_GRASS ? (foot ? .05 : .12) : 0;
        if (r() < pT) { pl.push(['t', px, y, pz, foot, foot || m !== M_GRASS]); nT++; } if (r() < pF) { pl.push(['f', px + R(-.3, .3), y, pz + R(-.3, .3)]); nF++; }
        if (r() < pS) { const sx = px + R(-.3, .3), sz = pz + R(-.3, .3), ss = foot ? R(.05, .15) : R(.03, .09); if ([[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [0, 0]].every(([a, b]) => { const c2 = cAt(sx + a * ss, sz + b * ss); return Math.abs(lvl(sx + a * ss, sz + b * ss) - y) < .02 && !(FL[c2] & (F_NOFL | F_RAMP)); }) && !hit(sx - ss, sx + ss, y - .05, y + .3, sz - ss, sz + ss)) { st.push([sx, y, sz, ss]); nS++; } } }
      for (const [tx, tz] of TREES) { if (tx < X0 || tx >= X0 + CELL || tz < Z0 || tz >= Z0 + CELL) continue; const ty = lvl(tx, tz); for (let q = 0; q < 16; q++) { const a = r() * TAU, d = R(.6, 2.5), ox = tx + Math.cos(a) * d, oz = tz + Math.sin(a) * d; if (Math.abs(lvl(ox, oz) - ty) > .02) continue; pl.push(['o', ox, ty, oz]); nO++; } }
      if (pl.length) { A.begin('ar_plant'); for (const p of pl) { if (p[0] === 't') tuft(p[1], p[2], p[3], p[4], p[5]); else if (p[0] === 'f') flower(p[1], p[2], p[3]); else { const dk = r() < .65; A.tint(dk ? .13 : .3, dk ? .09 : .34, dk ? .12 : .12); nub(p[1], p[2], p[3], .012, .016); } } A.end(true); }
      if (st.length) { A.begin('ar_pvrock'); for (const [x, y, z, s] of st) { const v = R(.85, 1.15); A.tint(1.04 * v, v, .93 * v); nub(x, y, z, s, s * R(.4, .7)); } A.end(true); } }
    k.pvGround = { tufts: nT, flowers: nF, stones: nS, olives: nO };
  });
  yield;
  /* ---------- 22 ter. pièces habillées : lambris, niches, étagères garnies, crucifix, patères et capotes, tapis, armoire, table de toilette (chambrée de l'aile ouest) ;
     cellules des moines (lambris, prie-Dieu, étagère, habit pendu, descente de lit) ; vaisselier et suspente de la cuisine ; nid du tireur dans la chambre des cloches.
     Une graine par pièce : changer une pièce ne bouge rien ailleurs. ---------- */
  {
    const Bx = (ax, u0, u1, y0, y1, w0, w1) => { const a = Math.min(w0, w1), b = Math.max(w0, w1); if (ax === 'x') A.box(u0, u1, y0, y1, a, b); else A.box(a, b, y0, y1, u0, u1); };
    const Cx = (ax, u0, u1, y0, y1, w0, w1, s = 'wood') => { const a = Math.min(w0, w1), b = Math.max(w0, w1); if (ax === 'x') k.col(u0, u1, y0, y1, a, b, s); else k.col(a, b, y0, y1, u0, u1, s); };
    const Pt = (ax, u, y, w) => (ax === 'x' ? [u, y, w] : [w, y, u]);
    /* lambris d'appui : panneaux, plinthe, traverse, montants tous les 0,9 m, cimaise ; interrompu aux portes */
    const wains = (ax, c, s, u0, u1, y, rr, holes = [], h = 1.05) => { const segs = []; let a = u0; for (const [h0, h1] of [...holes].sort((p, q) => p[0] - q[0])) { if (h0 > a + .1) segs.push([a, h0]); a = Math.max(a, h1); } if (u1 > a + .1) segs.push([a, u1]);
      A.begin('ar_wood'); for (const [p, q] of segs) { const v = .9 + .14 * rr(); A.tint(.5 * v, .36 * v, .24 * v); Bx(ax, p, q, y, y + h - .06, c, c + s * .022);
        A.tint(.4 * v, .28 * v, .19 * v); Bx(ax, p - .004, q + .004, y, y + .13, c, c + s * .045); Bx(ax, p - .01, q + .01, y + h - .07, y + h, c, c + s * .062); Bx(ax, p - .002, q + .002, y + .5, y + .55, c, c + s * .036);
        const n = Math.max(1, Math.round((q - p) / .9)); A.tint(.44 * v, .31 * v, .21 * v); for (let i = 0; i <= n; i++) { const uu = p + (q - p) * i / n; Bx(ax, Math.max(p + .003, uu - .035), Math.min(q - .003, uu + .035), y + .131, y + h - .071, c, c + s * .04); } } A.end(); };
    /* niche bâtie : piédroits et linteau de pierre en saillie de 20 cm, tablette moulurée, fond ombré ; statuette ou cierges */
    const niche = (ax, c, s, u, y, kind) => { const w = .46, h = .72, d = .2, j = .11, o = c + s * .1, [sx, , sz] = Pt(ax, u, 0, o);
      A.begin('ar_ashlar'); A.tint(.92, .88, .8); Bx(ax, u - w / 2 - j, u - w / 2, y, y + h, c, c + s * d); Bx(ax, u + w / 2, u + w / 2 + j, y, y + h, c, c + s * d);
      Bx(ax, u - w / 2 - j - .03, u + w / 2 + j + .03, y + h, y + h + .16, c, c + s * (d + .03)); Bx(ax, u - w / 2 - j - .05, u + w / 2 + j + .05, y - .08, y, c, c + s * (d + .06)); A.end();
      A.begin('ar_plaster'); A.tint(.5, .45, .38); Bx(ax, u - w / 2, u + w / 2, y, y + h, c, c + s * .006); A.end(); Cx(ax, u - w / 2 - j - .05, u + w / 2 + j + .05, y - .08, y + h + .16, c, c + s * (d + .06), 'concrete');
      if (kind === 0) { A.begin('ar_plaster'); A.tint(.86, .82, .74); A.rod(sx, y, sz, sx, y + .05, sz, .085, 8); A.rod(sx, y + .05, sz, sx, y + .34, sz, .052, 8); A.rod(sx, y + .34, sz, sx, y + .43, sz, .036, 7); A.tint(.5, .58, .72); A.rod(sx, y + .1, sz, sx, y + .3, sz, .056, 8); A.end(true); }
      else { A.begin('ar_plaster'); A.tint(.94, .92, .84); for (const [du, hh] of [[-.09, .2], [.02, .26], [.12, .15]]) { const [px, , pz] = Pt(ax, u + du, 0, o); A.rod(px, y, pz, px, y + hh, pz, .022, 6); } A.tint(.62, .5, .3); A.rod(sx - .2 * (ax === 'x' ? 1 : 0), y, sz - .2 * (ax === 'z' ? 1 : 0), sx - .2 * (ax === 'x' ? 1 : 0), y + .015, sz - .2 * (ax === 'z' ? 1 : 0), .05, 8); A.end();   /* [notes-1205] cierges en lot plein (les flammes flottaient) */
        A.begin('lampA'); for (const [du, hh] of [[-.09, .2], [.02, .26], [.12, .15]]) { const [px, , pz] = Pt(ax, u + du, 0, o); A.box(px - .008, px + .008, y + hh, y + hh + .035, pz - .008, pz + .008); } A.end(); } };
    /* étagère murale sur deux consoles : pots, bocaux, livres */
    const wshelf = (ax, c, s, u0, u1, y, rr) => { A.begin('ar_wood'); A.tint(.44, .32, .21); Bx(ax, u0, u1, y - .035, y, c, c + s * .24); for (const uu of [u0 + .12, u1 - .12]) { Bx(ax, uu - .02, uu + .02, y - .26, y - .035, c, c + s * .05); Bx(ax, uu - .02, uu + .02, y - .075, y - .035, c, c + s * .2); } A.end(true);
      const JAR = [[.62, .36, .22], [.38, .44, .32], [.8, .76, .66], [.32, .38, .42], [.56, .46, .3]], BK = [[.42, .14, .1], [.3, .22, .14], [.2, .28, .18], [.22, .24, .34], [.5, .4, .24]];
      A.begin('ar_plaster'); let uu = u0 + .08; while (uu < u1 - .14) { if (rr() < .5) { const R = .035 + .03 * rr(), H = .1 + .12 * rr(), [px, , pz] = Pt(ax, uu + R, 0, c + s * .12); A.tint(...JAR[(rr() * JAR.length) | 0]); A.rod(px, y, pz, px, y + H, pz, R, 7); uu += R * 2 + .05; }
        else { const nb = 2 + ((rr() * 4) | 0); for (let i = 0; i < nb && uu < u1 - .12; i++) { const bw = .03 + .025 * rr(), bh = .15 + .08 * rr(); A.tint(...BK[(rr() * BK.length) | 0]); Bx(ax, uu, uu + bw, y, y + bh, c + s * .03, c + s * .2); uu += bw + .004; } uu += .06; } } A.end(true); };
    /* crucifix de bois et christ d'ivoire */
    const cross = (ax, c, s, u, y) => { A.begin('ar_wood'); A.tint(.3, .21, .14); Bx(ax, u - .022, u + .022, y, y + .52, c, c + s * .03); Bx(ax, u - .16, u + .16, y + .33, y + .375, c, c + s * .03); A.end(true);
      A.begin('ar_plaster'); A.tint(.88, .82, .68); Bx(ax, u - .013, u + .013, y + .14, y + .36, c + s * .03, c + s * .052); Bx(ax, u - .12, u + .12, y + .335, y + .358, c + s * .03, c + s * .046); A.end(true); };
    /* planche à patères ; capotes, musettes, habits pendus */
    const pegs = (ax, c, s, u0, u1, y, rr, cols) => { const n = Math.max(2, Math.round((u1 - u0) / .38)); A.begin('ar_wood'); A.tint(.4, .29, .19); Bx(ax, u0, u1, y - .05, y + .05, c, c + s * .025);
      for (let i = 0; i < n; i++) { const uu = u0 + (u1 - u0) * (i + .5) / n, [a, , b] = Pt(ax, uu, 0, c + s * .025), [a2, , b2] = Pt(ax, uu, 0, c + s * .13); A.rod(a, y, b, a2, y + .04, b2, .014, 5); } A.end();   /* [notes-1205] planche en lot plein (les capotes pendaient seules en qualité basse) */
      A.begin('ar_cloth'); for (let i = 0; i < n; i++) { if (rr() < .3) continue; const uu = u0 + (u1 - u0) * (i + .5) / n, cl = cols[(rr() * cols.length) | 0], L = .72 + .3 * rr(); A.tint(...cl); Bx(ax, uu - .19, uu + .19, y - L, y - .16, c + s * .03, c + s * .13); A.tint(cl[0] * .9, cl[1] * .9, cl[2] * .9); Bx(ax, uu - .12, uu + .12, y - .17, y + .02, c + s * .05, c + s * .14); } A.end(true); };
    const rug = (x0, x1, z0, z1, y, col) => { A.begin('ar_cloth'); A.tint(col[0] * .55, col[1] * .55, col[2] * .55); A.box(x0, x1, y, y + .008, z0, z1); A.tint(...col); A.box(x0 + .08, x1 - .08, y + .008, y + .013, z0 + .08, z1 - .08); A.tint(col[0] * .7, col[1] * .7, col[2] * .7); A.box(x0 + .24, x1 - .24, y + .013, y + .016, z0 + .24, z1 - .24); A.end(true); };
    const armoire = (ax, c, s, u, y) => { const w = 1.2, d = .55, h = 2.05; A.begin('ar_wood'); A.tint(.4, .29, .19); Bx(ax, u - w / 2, u + w / 2, y + .08, y + h - .1, c, c + s * d); A.tint(.33, .23, .15); Bx(ax, u - w / 2 - .04, u + w / 2 + .04, y + h - .1, y + h, c, c + s * (d + .04));
      for (const f of [-1, 1]) Bx(ax, u + f * (w / 2 - .07) - .045, u + f * (w / 2 - .07) + .045, y, y + .08, c + s * .05, c + s * (d - .05));
      A.tint(.47, .35, .24); for (const f of [-1, 1]) { const a = f < 0 ? u - w / 2 + .06 : u + .015, b = f < 0 ? u - .015 : u + w / 2 - .06; Bx(ax, a, b, y + .16, y + 1.02, c + s * d, c + s * (d + .018)); Bx(ax, a, b, y + 1.1, y + h - .2, c + s * d, c + s * (d + .018)); } A.end();
      A.begin('ar_iron'); A.tint(.22, .19, .16); for (const f of [-1, 1]) Bx(ax, u + f * .05 - .01, u + f * .05 + .01, y + 1.0, y + 1.16, c + s * (d + .018), c + s * (d + .04)); A.end(true); Cx(ax, u - w / 2 - .04, u + w / 2 + .04, y, y + h, c, c + s * (d + .04)); };
    const wash = (x, z, y, rr) => { table(x, z, y, .56, .46, rr, .8); A.begin('ar_plaster'); A.tint(.92, .9, .84); A.rod(x, y + .8, z, x, y + .89, z, .17, 12); A.tint(.84, .82, .76); A.rod(x + .18, y + .8, z + .13, x + .18, y + 1.03, z + .13, .055, 8); A.tint(.8, .82, .78); A.box(x - .25, x - .05, y + .62, y + .74, z - .23, z - .2); A.end(true); };
    const prieDieu = (x, z, y) => { A.begin('ar_wood'); A.tint(.38, .27, .18); A.box(x, x + .05, y, y + .86, z - .24, z + .24); A.box(x - .02, x + .3, y + .8, y + .86, z - .26, z + .26); A.box(x + .38, x + .66, y, y + .13, z - .24, z + .24); A.box(x + .05, x + .4, y + .04, y + .08, z - .2, z - .16); A.box(x + .05, x + .4, y + .04, y + .08, z + .16, z + .2); A.end(); k.col(x - .02, x + .3, y, y + .86, z - .26, z + .26, 'wood'); };
    const KHAKI = [[.36, .38, .26], [.3, .27, .2], [.46, .42, .32], [.24, .27, .2]];

    /* chambrée de l'étage, aile ouest (plancher 12,6 ; murs x -11,2 / -4,8 ; z -16 / 9,2) */
    room('etage-ouest', r => { const y = UP;
      wains('z', -4.8, -1, -16, 9.2, y, r, [[-11.85, -10.15]]); wains('z', -11.2, 1, -16, -9.25, y, r); wains('z', -11.2, 1, -1.3, 9.2, y, r); wains('x', -16, 1, -11.2, -4.8, y, r); wains('x', 9.2, -1, -11.2, -4.8, y, r);
      niche('z', -4.8, -1, -7.2, y + 1.3, 0); niche('z', -4.8, -1, 3.6, y + 1.3, 1); cross('x', -16, 1, -8, y + 2.05);
      wshelf('z', -4.8, -1, -4.1, -1.9, y + 1.62, r); pegs('z', -4.8, -1, 4.6, 7.4, y + 1.78, r, KHAKI); armoire('z', -4.8, -1, -14.4, y); wash(-5.3, -8.05, y, r);
      rug(-7.5, -4.95, -4.5, -1.5, y, [.52, .2, .15]); rug(-9.3, -8.2, -15.6, -14.4, y, [.42, .36, .24]); });

    /* cellules des moines, aile est (plancher 12,6 ; x 21,2 / 29,2 ; cloisons à -12 + 2,65 i) */
    for (let i = 0; i < 8; i++) room('cellule-vie' + i, rr => { const y = UP, cz = -12 + 2.65 * i, z0 = i ? cz + .08 : -12, z1 = i < 7 ? cz + 2.65 - .08 : 9.2, mid = (z0 + z1) / 2, flue = i === 4 || i === 5, bedZ = i === 4 ? z0 + .55 : z1 - .55;
      wains('x', z0, 1, 21.2, i === 5 ? 28.2 : 29.2, y, rr); wains('x', z1, -1, 21.2, i === 4 ? 28.2 : 29.2, y, rr);
      prieDieu(21.22, mid + .3, y);
      if (i !== 5) wshelf('z', 29.2, -1, cz + .25, cz + 1.05, y + 1.55, rr);
      if (rr() < .8) pegs('x', z0, 1, 23.9, 25.0, y + 1.72, rr, [[.3, .24, .18], [.22, .2, .18], [.42, .4, .36]]);
      rug(26.15, 27.05, bedZ - .42, bedZ + .42, y, rr() < .5 ? [.48, .36, .22] : [.34, .3, .36]); void flue; });

    /* cuisine : vaisselier contre le mur est (assiettes debout, cruches), suspente d'aulx et de jambons sous les solives */
    room('cuisine-vie', r => { const y = P, x1 = 29.2, za = 3.72, zb = 5.0; A.begin('ar_wood'); A.tint(.42, .3, .2); A.box(28.66, x1, y, y + .86, za, zb); A.tint(.5, .37, .25); A.box(28.6, x1, y + .86, y + .92, za - .03, zb + .03);
      A.tint(.38, .27, .18); A.box(x1 - .04, x1, y + .92, y + 2.2, za, zb); for (const z of [za, zb - .03]) A.box(28.86, x1, y + .92, y + 2.2, z, z + .03); for (const yy of [y + 1.34, y + 1.76, y + 2.17]) A.box(28.86, x1, yy, yy + .03, za, zb);
      A.tint(.46, .34, .23); for (const [a, b] of [[za + .04, (za + zb) / 2 - .01], [(za + zb) / 2 + .01, zb - .04]]) A.box(28.64, 28.66, y + .1, y + .8, a, b); A.end(); k.col(28.6, x1, y, y + 2.2, za - .03, zb + .03, 'wood');
      A.begin('ar_plaster'); for (const yy of [y + .92, y + 1.37, y + 1.79]) for (let z = za + .16; z < zb - .1; z += .24) { const v = r(); A.tint(...(v < .5 ? [.88, .86, .8] : v < .8 ? [.4, .5, .62] : [.7, .46, .3])); const R = .09 + .02 * r(); A.rod(x1 - .1, yy + R, z, x1 - .12, yy + R, z, R, 10); }
      for (const z of [za + .25, za + .7, zb - .28]) { A.tint(.62, .4, .26); A.rod(28.8, y + .92, z, 28.8, y + 1.12, z, .07, 8); } A.end(true);
      A.begin('ar_wood'); A.tint(.36, .26, .18); A.box(24.6, 27.6, 11.5, 11.56, 5.35, 5.45); for (const x of [24.7, 27.5]) A.rod(x, 11.56, 5.4, x, UP - .35, 5.4, .012, 4); A.end(true);
      A.begin('ar_plaster'); for (let x = 24.8; x < 27.5; x += .22 + .1 * r()) { const v = r(); if (v < .45) { A.tint(.86, .82, .72); for (let q = 0; q < 5; q++) A.rod(x, 11.42 - q * .09, 5.4, x, 11.5 - q * .09, 5.4, .035 + .01 * r(), 6); } else if (v < .75) { A.tint(.5, .28, .18); A.rod(x, 11.5, 5.4, x, 11.08, 5.4, .07, 7); } else { A.tint(.42, .5, .26); A.rod(x, 11.5, 5.4, x + .03, 11.2, 5.42, .05, 5); } } A.end(true); });

    /* nid du tireur : la baie est de la chambre des cloches (BELL 15,6), sacs de sable contre le mur au nord de la baie, sac d'appui sur la tablette,
       paillasse et couverture, caisses de munitions, téléphone de campagne et son fil, douilles ; la baie reste dégagée au milieu */
    room('nid-du-tireur', r => { const y = BELL, ay = BELL + 1.4;
      sandbags(-5.08, -23.05, -5.08, -21.8, y, 3, r);
      A.begin('ar_cloth'); A.sack(-4.38, ay, -21.3, .5, .32, .16, Math.PI / 2, [.42, .36, .24]); A.end(true);
      A.begin('ar_cloth'); A.tint(.34, .36, .24); A.box(-11.08, -10.3, y, y + .09, -23.08, -21.2); A.tint(.42, .3, .22); A.box(-11.06, -10.32, y + .09, y + .12, -22.1, -21.22); A.tint(.3, .32, .22); A.rod(-11.06, y + .2, -22.9, -10.32, y + .2, -22.9, .11, 8); A.end(true);
      A.begin('ar_iron'); A.tint(.3, .34, .24); A.box(-6.2, -5.55, y, y + .3, -23.12, -22.82); A.box(-6.15, -5.6, y + .3, y + .58, -23.1, -22.84); A.tint(.22, .24, .18); A.box(-6.22, -5.53, y + .26, y + .3, -23.14, -22.8); A.box(-6.17, -5.58, y + .54, y + .58, -23.12, -22.82);
      A.tint(.18, .2, .16); A.box(-6.05, -5.75, y + .58, y + .72, -23.08, -22.88); A.tint(.12, .12, .12); A.rod(-5.9, y + .74, -22.98, -5.78, y + .74, -22.98, .02, 5); A.end(); k.col(-6.22, -5.53, y, y + .72, -23.14, -22.8, 'metal');   /* [notes-1205] lot plein */
      A.begin('ar_dark'); A.tint(.3); { let px = -5.9, pz = -22.84; for (const [qx, qz] of [[-5.9, -22.4], [-7.2, -22.2], [-9.2, -19.3], [-9.9, -18.75]]) { A.rod(px, y + .012, pz, qx, y + .012, qz, .006, 3); px = qx; pz = qz; } } A.end(true);
      A.begin('ar_iron'); A.tint(.86, .64, .3); for (let q = 0; q < 16; q++) { const x = -5.9 + r() * .9, z = -21.5 + r() * 2.1, a = r() * TAU; A.rod(x, y + .008, z, x + Math.cos(a) * .055, y + .008, z + Math.sin(a) * .055, .007, 4); } A.end(true);
      crates(-7.3, -22.8, y, r, 1, .55); });

    /* [notes-1205] note 17 — salle des malades (réfectoire ; plancher 8,4 ; murs z -1,2 et 9,2, x -4 et 18) : « les lits sont tous du même sens ... c'est trop vide ».
       Deux rangées de lits de fer, la tête au mur (rangée sud tête au sud, rangée nord tête au nord : les malades se font face de part et d'autre de l'allée),
       couvertures de plusieurs couleurs, quelques lits défaits ; table de chevet entre deux lits, cantine au pied, feuille de soins pendue au pied, patères
       (capote, musette) au-dessus des têtes ; au milieu : table de soins, bureau de l'infirmière, table sous la lanterne, chariot ; armoire à pharmacie au mur
       ouest, étagère de fournitures et caisses sanitaires au mur est, brancards rangés, bouilloire et seau à charbon au poêle, paravents autour d'un lit,
       perfusions. Allées libres : est-ouest z 2,5 à 4,8 (portes ouest et est), nord-sud x 6,2 à 7,8 (portes nord et sud), devant la porte sud-ouest. */
    room('salle-des-malades', r => { const y = P, q = RS('pierrevive:salle-des-malades:det');
      const SB = [-.35, 1.1, 2.55, 4.0, 5.45, 8.55, 10.0, 11.45, 12.9, 14.35, 15.8], NB = [-3.3, -1.85, -.4, 1.05, 2.5, 3.95, 5.4, 8.6, 10.05, 11.5, 12.95, 14.4, 15.85];
      const WIN = [[-2.3, -.9], [1.9, 3.3], [10.7, 12.1], [14.9, 16.3], [-3.9, -3.3], [17.1, 17.7]];   /* fenêtres hautes et lanternes du mur nord : pas de patères devant */
      const chart = (x, zf, s) => { const Z = (a, b) => [Math.min(zf + s * a, zf + s * b), Math.max(zf + s * a, zf + s * b)];
        A.begin('ar_wood'); A.tint(.42, .32, .22); A.box(x - .11, x + .11, y + .36, y + .62, ...Z(.003, .011)); A.end();
        A.begin('ar_cloth'); A.tint(.92, .9, .84); A.box(x - .095, x + .095, y + .37, y + .58, ...Z(.011, .014)); A.end();
        A.begin('ar_iron'); A.tint(.3, .3, .3); A.box(x - .04, x + .04, y + .58, y + .655, ...Z(-.012, .016)); A.end(); };
      const LOCK = [[.32, .34, .24], [.3, .3, .26], [.36, .3, .22]];
      const onTop = (x, yy, z) => { const v = q(); if (v < .22) helmet(x + (q() - .5) * .3, yy, z); else if (v < .42) kitbag(x, yy, z, (q() - .5) * .4, [.42, .4, .3], .46); else if (v < .62) { A.begin('ar_cloth'); A.tint(...BLANK[(q() * BLANK.length) | 0]); A.box(x - .26, x + .26, yy, yy + .08, z - .15, z + .15); A.end(); } };
      for (const x of SB) { chk('lit', x - .42, x + .42, y, y + .62, -1.175, .775); cot(x, -.2, y, 'z', r, -1); chart(x, .775, 1); cantine(x, 1.03, y, 'x', LOCK[(q() * 3) | 0]); onTop(x, y + .37, 1.03); coats('x', -1.2, 1, x, y + 2.15, q); }
      for (const x of NB) { chk('lit', x - .42, x + .42, y, y + .62, 7.225, 9.175); cot(x, 8.2, y, 'z', r, 1); chart(x, 7.225, -1); cantine(x, 6.97, y, 'x', LOCK[(q() * 3) | 0]); onTop(x, y + .37, 6.97); if (!WIN.some(([a, b]) => x + .32 > a && x - .32 < b)) coats('x', 9.2, -1, x, y + 2.15, q); }
      /* tables de chevet (entre deux lits, contre le mur) : quart émaillé, flacon, livre ou bougeoir */
      const chev = (x, z, fz) => { A.begin('ar_wood'); A.tint(.8, .79, .74); A.box(x - .19, x + .19, y + .07, y + .68, z - .17, z + .17); A.tint(.7, .69, .64); A.box(x - .205, x + .205, y + .68, y + .71, z - .185, z + .185); A.tint(.62, .6, .55); for (const sx of [-1, 1]) for (const sz of [-1, 1]) A.box(x + sx * .16 - .02, x + sx * .16 + .02, y, y + .07, z + sz * .13 - .02, z + sz * .13 + .02);
        const f0 = fz > 0 ? z + .17 : z - .182, f1 = fz > 0 ? z + .182 : z - .17; A.tint(.74, .73, .68); A.box(x - .16, x + .16, y + .5, y + .64, f0, f1); A.box(x - .16, x + .16, y + .1, y + .46, f0, f1); A.end();
        A.begin('ar_iron'); A.tint(.3, .28, .25); A.box(x - .04, x + .04, y + .56, y + .58, fz > 0 ? z + .182 : z - .194, fz > 0 ? z + .194 : z - .182); A.box(x + .1, x + .12, y + .24, y + .32, fz > 0 ? z + .182 : z - .194, fz > 0 ? z + .194 : z - .182); A.end();
        chk('chevet', x - .205, x + .205, y, y + .71, z - .185, z + .185); k.col(x - .205, x + .205, y, y + .71, z - .185, z + .185, 'wood');
        const t = y + .71, v = q(); cup(x - .08, t, z + fz * .03, q() < .5 ? [.86, .86, .82] : [.4, .5, .62]);
        if (v < .45) bottle(x + .08, t, z - fz * .05, [.36, .22, .1], .18); else if (v < .75) { A.begin('ar_plank'); A.tint(...[[.42, .14, .1], [.22, .24, .34], [.3, .22, .14]][(q() * 3) | 0]); A.box(x, x + .15, t, t + .035, z - .1, z + .1); A.end(); }
        else { A.begin('ar_plaster'); A.tint(.9, .88, .8); lathe(x + .08, z, t, [[.035, 0], [.035, .006], [.012, .006], [.012, .12], [0, .12]], 6); A.end(); } };
      for (let i = 0; i + 1 < SB.length; i++) { const m = (SB[i] + SB[i + 1]) / 2; if (SB[i + 1] - SB[i] < 1.5 && Math.abs(m - 12.175) > .01 && Math.abs(m - 13.625) > .01) chev(m, -1.0, 1); }
      for (let i = 0; i + 1 < NB.length; i++) { const m = (NB[i] + NB[i + 1]) / 2; if (NB[i + 1] - NB[i] < 1.5) chev(m, 9.0, -1); }
      /* lit isolé (paravents) et perfusions */
      screen('z', 12.175, -.27, y, 1.9); screen('z', 13.625, -.27, y, 1.9);   /* [notes-1205] bout du paravent pris dans le mur (plus de fente) */ drip(1.825, .1, y); drip(15.075, .1, y); drip(9.325, 7.9, y);
      /* table de soins : nappe blanche retombant côté allée, cuvette et broc émaillés, flacons, bandes roulées, haricot, serviette */
      chk('table-soins', 1.2, 3.6, y, y + .82, 5.175, 6.025); table(2.4, 5.6, y, 2.4, .85, r, .82);
      { const t = y + .82, rc = .035 / Math.cos(Math.PI / 8); A.begin('ar_cloth'); A.tint(.92, .91, .87); A.box(1.18, 3.62, t, t + .006, 5.155, 6.045); A.box(1.18, 3.62, t - .26, t + .006, 5.149, 5.155); A.end();
        A.begin('ar_plaster'); A.tint(.9, .9, .88); lathe(1.6, 5.65, t + .006, [[.1, 0], [.18, .07], [.19, .08], [0, .08]], 12); A.tint(.88, .88, .86); lathe(2.0, 5.82, t + .006, [[.07, 0], [.08, .14], [.06, .2], [.07, .24], [0, .24]], 10); A.tint(.86, .86, .84); A.box(2.95, 3.25, t + .006, t + .04, 5.33, 5.48); A.end();
        for (const [bx, c, h] of [[2.35, [.36, .22, .1], .22], [2.48, [.2, .3, .2], .18], [2.6, [.84, .84, .82], .2], [2.72, [.36, .22, .1], .16]]) bottle(bx, t + .006, 5.85, c, h);
        A.begin('ar_cloth'); A.tint(.95, .94, .9); for (const bx of [3.0, 3.12, 3.24]) { A.rod(bx, t + .041, 5.75, bx, t + .041, 5.87, .035, 8); fanDisc('z', bx, t + .041, 5.75, -1, rc, 8); fanDisc('z', bx, t + .041, 5.87, 1, rc, 8); } A.tint(.8, .82, .86); A.box(3.32, 3.56, t + .006, t + .04, 5.6, 5.95); A.end(); }
      stool(.72, 5.6, y, r); stool(4.08, 5.6, y, r);
      /* bureau de l'infirmière : registre ouvert, papiers, encrier, quart, téléphone ; armoire à pharmacie derrière, au mur ouest */
      bureau(-2.3, 5.75, y, 'z-', 1.2, .66); chair(-2.3, 5.12, y, 'z+');
      { const t = y + .76; A.begin('ar_plank'); A.tint(.3, .2, .14); A.box(-2.72, -2.3, t, t + .03, 5.55, 5.85); A.end(); A.begin('ar_cloth'); A.tint(.92, .9, .84); A.box(-2.7, -2.51, t + .03, t + .036, 5.57, 5.83); A.box(-2.49, -2.32, t + .03, t + .036, 5.57, 5.83); A.end();
        papers(-2.0, t, 5.82, 3, 7); cup(-1.84, t, 5.58); A.begin('ar_plaster'); A.tint(.15, .15, .2); lathe(-2.05, 5.55, t, [[.03, 0], [.03, .04], [0, .04]], 6); A.end(); phone(-2.75, 5.95, t, 'z-'); }
      pharmacy(-3.77, 5.15, y, 'x+', 1.0);
      wash(-3.5, 1.4, y, r); A.begin('ar_iron'); A.tint(.56, .58, .58); lathe(-3.55, 2.02, y, [[.1, 0], [.13, .26], [.115, .26], [.105, .19], [0, .19]], 10); A.rod(-3.68, y + .26, 2.02, -3.55, y + .36, 2.02, .006, 3); A.rod(-3.55, y + .36, 2.02, -3.42, y + .26, 2.02, .006, 3); A.end(); chk('seau', -3.68, -3.42, y, y + .26, 1.89, 2.15);
      /* étagère de fournitures et caisses sanitaires (mur est), brancards rangés, poêle : bouilloire, seau à charbon, chaise */
      stores(17.78, .3, y, 'x-', 2.4, 1.8, q);
      for (const [z, yy] of [[-.55, 0], [-.55, .48], [.5, 0]]) { chk('caisse-sanitaire', 16.67, 17.23, y + yy, y + yy + .48, z - .45, z + .45); medCrate(16.95, z, y + yy, 'z', r); }
      stretcher(17.25, 8.05, y, 'z'); stretcher(17.25, 8.05, y + .152, 'z');
      { A.begin('ar_iron'); A.tint(.2, .2, .19); lathe(17.12, 6.45, y + .78, [[.075, 0], [.09, .06], [.08, .12], [.03, .15], [0, .16]], 9); A.rod(17.05, y + .86, 6.45, 16.96, y + .95, 6.45, .012, 4); A.rod(17.12, y + .94, 6.38, 17.12, y + .98, 6.45, .006, 3); A.rod(17.12, y + .98, 6.45, 17.12, y + .94, 6.52, .006, 3);
        A.tint(.16, .16, .15); lathe(16.6, 6.1, y, [[.12, 0], [.15, .26], [.13, .26], [.12, .2], [0, .2]], 9); A.tint(.08, .08, .08); for (let i = 0; i < 6; i++) A.box(16.53 + (i % 3) * .05, 16.57 + (i % 3) * .05, y + .2, y + .23, 6.04 + (i >> 1 & 1) * .07, 6.08 + (i >> 1 & 1) * .07); A.end(); chk('seau-charbon', 16.45, 16.75, y, y + .26, 5.95, 6.25); }
      chair(16.42, 5.35, y, 'x+');
      /* table sous la lanterne : nappe, papiers, broc, flacons, lampe tempête éteinte ; chariot de soins */
      chk('table-lanterne', 11, 13, y, y + .82, 5.15, 6.05); table(12, 5.6, y, 2.0, .9, r, .82);
      { const t = y + .82; A.begin('ar_cloth'); A.tint(.9, .89, .85); A.box(11.15, 12.85, t, t + .005, 5.25, 5.95); A.end(); papers(11.55, t + .005, 5.6, 4, 21); A.begin('ar_plaster'); A.tint(.86, .86, .84); lathe(12.35, 5.75, t + .005, [[.07, 0], [.08, .14], [.06, .2], [.07, .24], [0, .24]], 10); A.end();
        bottle(12.6, t + .005, 5.5, [.36, .22, .1], .2); bottle(12.7, t + .005, 5.62, [.2, .3, .44], .16);
        A.begin('ar_iron'); A.tint(.3, .3, .28); lathe(12.1, 5.45, t + .005, [[.06, 0], [.07, .05], [.05, .07], [.065, .2], [.03, .24], [0, .25]], 8); A.rod(12.04, t + .25, 5.45, 12.16, t + .25, 5.45, .005, 3); A.end(); }
      stool(10.62, 5.6, y, r); stool(13.38, 5.6, y, r); trolley(9.4, 1.85, y, 'x+');
    });

    /* [notes-1205] note 07 — tribune de l'église (plancher 12,6) : orgue positif contre le mur ouest (entre les deux verrières), banc d'organiste ;
       poste de mitrailleuse derrière les sacs de la balustrade (trépied au sol, munitions, téléphone) ; banc de chantres, lutrin et antiphonaire,
       coffre et caisses contre le mur sud ; coin du guetteur (couverture roulée, musette, casque). Passage de l'escalier à la galerie sud dégagé. */
    room('tribune-1205', r => { const y = UP;
      organ(-10.53, -31, y, 'x+', 2.6);
      { const x = -7.35, z = -31.25, h = .72; A.begin('ar_iron'); A.tint(.2, .2, .2); for (const [a, b] of [[.32, -.32], [.32, .32], [-.5, 0]]) FR(x, z, 'x+', 0, y + h, 0, a, y, b, .016, 4); A.box(x - .05, x + .05, y + h - .05, y + h, z - .05, z + .05); A.end(); mgun(x, z, y + h - .07, 'x+'); chk('trepied', x - .5, x + .32, y, y + h, z - .32, z + .32); }
      ammo(-6.55, -28.95, y, 'x+', 2); phone(-6.55, -28.95, y + .4, 'x-'); helmet(-7.3, y, -29.4);
      bench(-9.6, -27.3, y, 'z', 2.6, r, -1); lectern(-8.75, -27.3, y, 'x-');
      chk('coffre', -9.45, -8.55, y, y + .5, -25.61, -25.11); chest(-9.0, -25.36, y, 'x', r); crates(-10.45, -25.5, y, r, 2, .7);
      bedroll(-10.3, y, -33.2, 'x'); kitbag(-9.6, y, -33.25, 0); helmet(-9.05, y, -33.2);
    });

    /* [notes-1205] note 08 — galeries hautes du cloître (plancher 12,6) : contre les murs pleins seulement (80 cm au plus), portes et angles dégagés.
       Nord (mur de l'église) : statue de saint sur son socle, banc, sacs de farine, caisses, tonneaux ; ouest (mur de l'aile ouest) : deux paillasses du
       poste, râtelier et munitions, coin de repos (table, chaises, cartes, quarts) ; est (mur de l'aile est) : munitions et jerricanes, établi d'armurier
       (étau, outils), râtelier, armoires métalliques ; sud (mur du réfectoire) : séchoir à linge, baquet sur banc et seau, paillasses empilées, tonneaux, capotes. */
    room('galeries-hautes-1205', r => { const y = UP, q = RS('pierrevive:galeries-hautes-1205:det');
      statue(1.5, -23.55, y); bench(4.7, -23.76, y, 'x', 2.2, r, -1); sackPile(7.9, -23.58, y, 'z', 5, [.82, .78, .66]); crates(9.55, -23.55, y, r, 2, .8);
      chk('tonneaux', 11.66, 13.29, y, y + .9, -23.89, -23.21); A.cask(12.0, -23.55, y, .34, .9); A.cask(12.95, -23.55, y, .34, .9);
      paillasse(-3.52, -18.9, y, 'z', [.36, .38, .26]); paillasse(-3.52, -16.75, y, 'z', [.52, .2, .16]); kitbag(-3.55, y, -15.4, Math.PI / 2); helmet(-3.2, y, -14.95);
      rack('z', -3.85, -13.9, y, 1.4, r); ammo(-3.72, -12.85, y, 'x+', 2);
      chk('table-repos', -3.9, -3.0, y, y + .78, -7.95, -6.45); table(-3.45, -7.2, y, .9, 1.5, r); chair(-2.72, -7.6, y, 'x-'); chair(-2.72, -6.8, y, 'x-'); chair(-3.45, -8.3, y, 'z+');
      { const t = y + .78; cup(-3.62, t, -7.6, [.4, .5, .62]); cup(-3.3, t, -6.72); A.begin('ar_cloth'); for (let i = 0; i < 6; i++) { A.tint(.94, .93, .9); const cx = -3.5 + (i - 2.5) * .08, cz = -7.12 + (i & 1) * .06; A.box(cx - .03, cx + .03, t, t + .003 + i * .0005, cz - .045, cz + .045); } A.tint(.7, .16, .12); A.box(-3.33, -3.27, t, t + .0035, -7.4, -7.31); A.end(); }
      ammo(17.62, -19.55, y, 'x-', 3); ammo(17.62, -18.95, y, 'x-', 2); jerry(16.95, -19.75, y, 'x-'); jerry(16.95, -19.35, y, 'x-', [.46, .42, .3]);
      chk('etabli', 17.36, 17.98, y, y + .85, -15.8, -13.4); table(17.67, -14.6, y, .62, 2.4, r, .85); vise(17.67, -15.35, y + .85, 'x-');
      { const t = y + .85; A.begin('ar_iron'); A.tint(.3, .3, .29); A.rod(17.6, t + .012, -14.6, 17.75, t + .012, -14.2, .012, 4); A.box(17.45, 17.6, t, t + .03, -14.0, -13.8); A.tint(.16, .16, .15); A.rod(17.55, t + .02, -15.0, 17.55, t + .02, -14.75, .02, 6); A.end(); A.begin('ar_wood'); A.tint(.4, .28, .18); A.box(17.4, 17.9, t, t + .05, -13.75, -13.55); A.end(); }
      rack('z', 17.82, -12.0, y, 1.2, r); steelLocker(17.76, -7.3, y, 'x-'); steelLocker(17.76, -6.65, y, 'x-', [.34, .36, .38]);
      airer(-2.6, -2.45, y, 'z-', 1.6);
      bench(1.6, -2.3, y, 'x', 1.4, r, false); { A.begin('ar_wood'); A.tint(.5, .38, .26); lathe(1.25, -2.3, y + .47, [[.17, 0], [.2, .24], [.18, .24], [.17, .19], [0, .19]], 12); A.end(); A.begin('ar_cloth'); A.tint(.9, .9, .86); A.blob(1.25, y + .66, -2.3, .14, .04); A.end();
        A.begin('ar_iron'); A.tint(.56, .58, .58); lathe(2.62, -2.4, y, [[.1, 0], [.13, .26], [.115, .26], [.105, .19], [0, .19]], 10); A.end(); chk('seau', 2.49, 2.75, y, y + .26, -2.53, -2.27); }
      { const x = 5.8, z = -2.45; A.begin('ar_cloth'); for (let i = 0; i < 3; i++) { const o = (i - 1) * .03; A.tint(.72 - i * .03, .68 - i * .02, .56); A.box(x - .95 + o, x + .95 + o, y + i * .13, y + i * .13 + .13, z - .4 - o, z + .4 - o, 0, i ? 'y' : ''); } A.tint(.36, .38, .26); A.box(x - .5, x + .1, y + .39, y + .47, z - .28, z + .26); A.tint(.52, .2, .16); A.box(x + .2, x + .7, y + .39, y + .45, z - .25, z + .25); A.end(); chk('paillasses', x - .98, x + .98, y, y + .47, z - .43, z + .43); k.col(x - .98, x + .98, y, y + .39, z - .43, z + .43, 'wood'); }
      chk('tonneaux', 10.26, 11.74, y, y + .9, -2.79, -2.11); A.cask(10.6, -2.45, y, .34, .9); A.cask(11.4, -2.45, y, .34, .9);
      for (const x of [14.0, 14.7, 15.4]) coats('x', -2, -1, x, y + 1.8, q);
      bicycle('x', -2, -1, 8.3, y); chk('tonneau', -3.94, -3.26, y, y + .9, -9.54, -8.86); A.cask(-3.6, -9.2, y, .34, .9);
      rifle(-.62, -16.9, y, -.31, y + .92, -16.8); helmet(-.72, y, -16.42); ammo(-.6, -11.0, y, 'x-', 1); ammo(14.6, -12.0, y, 'x+', 2);
      crates(15.6, -23.55, y, r, 2, .7); jerry(16.6, -23.75, y, 'z+'); jerry(17.0, -23.75, y, 'z+', [.46, .42, .3]);
    });

    /* [notes-1205] note 16 — salle d'état-major (aile ouest, plancher 8,4) : bureaux contre le mur est (machine à écrire, téléphone, papiers), classeur,
       standard téléphonique, carte d'état-major au mur ; table de planification (carte, épingles, règle, quart) et quatre chaises ; tableau des ordres
       sur la cloison nord ; capotes à la cloison ; tapis ; munitions et jerricane près du râtelier. Pied de l'escalier, portes nord, est et ouest dégagés. */
    room('etat-major-1205', r => { const y = P, q = RS('pierrevive:etat-major-1205:det');
      bureau(-5.15, -8.1, y, 'x-', 1.3, .66); chair(-5.95, -8.1, y, 'x+'); bureau(-5.15, -6.3, y, 'x-', 1.3, .66); chair(-5.95, -6.3, y, 'x+');
      { const t = y + .76; typewriter(-5.2, -8.25, t, 'x-'); papers(-5.05, t, -7.7, 3, 3); cup(-5.4, t, -7.62); phone(-5.0, -6.65, t, 'x-'); papers(-5.25, t, -6.15, 4, 5); A.begin('ar_plank'); A.tint(.3, .22, .16); A.box(-5.4, -4.98, t, t + .04, -5.95, -5.72); A.end(); }
      filing(-5.12, -4.85, y, 'x-'); switchboard(-5.04, -3.55, y, 'x-'); chair(-5.85, -3.55, y, 'x+');
      board('z', -4.8, -1, -7.2, y + 1.25, 2.2, 1.1, [.8, .76, .6]); board('x', -9, 1, -8.5, y + 1.2, 1.2, .9); coats('x', -9, 1, -5.6, y + 1.85, q);
      { const X0 = -4.848, X1 = -4.842, Y0 = y + 1.3, Z0 = -8.25; A.begin('ar_cloth'); A.tint(.42, .56, .3); for (const [a, b, c, d] of [[.2, .55, .1, .45], [1.2, 1.6, .5, .85], [.7, .95, .7, .95], [1.7, 2.0, .15, .4]]) A.box(X0 + .002, X1, Y0 + c, Y0 + d, Z0 + a, Z0 + b);
        A.tint(.36, .5, .66); for (let i = 0; i < 6; i++) { const a = .05 + i * .33, c = .3 + .18 * Math.sin(i * 1.3); A.box(X0 + .001, X1, Y0 + c, Y0 + c + .025, Z0 + a, Z0 + a + .34); } A.tint(.7, .66, .56); A.box(X0 + .001, X1, Y0 + .62, Y0 + .64, Z0 + .05, Z0 + 2.05);
        A.tint(.7, .14, .1); for (const [a, c] of [[.9, .5], [1.1, .58], [1.3, .46]]) A.box(X0, X1, Y0 + c, Y0 + c + .05, Z0 + a, Z0 + a + .08); A.tint(.16, .24, .5); for (const [a, c] of [[.5, .2], [.75, .25], [1.55, .8]]) A.box(X0, X1, Y0 + c, Y0 + c + .05, Z0 + a, Z0 + a + .08);
        A.tint(.93, .91, .85); for (const [x0, y0] of [[-9.0, .1], [-8.7, .12], [-8.4, .08], [-8.85, .5], [-8.5, .46]]) A.box(x0, x0 + .21, y + 1.2 + y0 + .05, y + 1.2 + y0 + .33, -8.958, -8.954); A.end(true); }
      chk('table-cartes', -8.6, -6.6, y, y + .8, .4, 1.6); table(-7.6, 1.0, y, 2.0, 1.2, r, .8);
      { const t = y + .8; A.begin('ar_cloth'); A.tint(.84, .8, .64); A.box(-8.45, -6.75, t, t + .004, .5, 1.5); A.tint(.5, .62, .7); A.box(-8.2, -7.6, t + .004, t + .005, .7, 1.1); A.tint(.42, .56, .3); A.box(-7.4, -6.95, t + .004, t + .005, .9, 1.35); A.end();
        A.begin('ar_iron'); for (let i = 0; i < 7; i++) { A.tint(...(i & 1 ? [.7, .14, .1] : [.16, .24, .5])); const px = -8.2 + hs1205(i, 3) * 1.2, pz = .65 + hs1205(5, i) * .75; A.box(px - .012, px + .012, t + .005, t + .03, pz - .012, pz + .012); } A.end();
        A.begin('ar_wood'); A.tint(.7, .6, .4); A.box(-7.3, -6.9, t + .004, t + .012, .52, .56); A.end(); papers(-6.95, t + .005, 1.38, 2, 9); cup(-8.35, t, 1.45); }
      chair(-8.2, 1.95, y, 'z-'); chair(-7.0, 1.95, y, 'z-'); chair(-8.2, .05, y, 'z+'); chair(-7.0, .05, y, 'z+');
      rug(-9.0, -6.2, -.45, 2.45, y, [.5, .2, .15]);
      ammo(-10.8, 3.32, y, 'x+', 2); jerry(-10.35, 3.35, y, 'x+');
    });

    /* [notes-1205] notes 18, 20, 21 — salles des trois tours du rempart (plancher 11,4) : lit du guetteur le long d'un mur, cantine, capote, poste radio
       ou téléphone sur table, munitions et jerricanes, râtelier ; portes, meurtrières et passage de la tour du milieu (x 46 à 47,4) dégagés */
    room('tours-1205', r => { const y = RW, q = RS('pierrevive:tours-1205:det');
      chk('lit', 42.62, 44.58, y, y + .62, -51.18, -50.34); cot(43.6, -50.76, y, 'x', r, -1); cantine(45.0, -50.76, y, 'z'); coats('x', -51.2, 1, 43.6, y + 1.85, q); kitbag(45.0, y + .37, -50.76, Math.PI / 2);
      chk('table-radio', 42.8, 44.0, y, y + .78, -45.6, -44.9); table(43.4, -45.25, y, 1.2, .7, r); radio(43.15, -45.3, y + .78, 'z-'); papers(43.72, y + .78, -45.25, 2, 11); cup(43.88, y + .78, -45.45);
      ammo(46.95, -50.8, y, 'z+', 3); ammo(46.95, -50.2, y, 'z+', 2); jerry(46.2, -50.95, y, 'z+'); jerry(45.8, -50.95, y, 'z+', [.46, .42, .3]); rack('x', 41.7, -45.0, y, 1.2, r);
      chk('lit', 42.82, 44.78, y, y + .62, -11.18, -10.34); cot(43.8, -10.76, y, 'x', r, -1); cantine(45.2, -10.76, y, 'z'); coats('x', -11.2, 1, 43.8, y + 1.85, q); helmet(45.2, y + .37, -10.76);
      ammo(44.4, -6.15, y, 'z-', 2); jerry(45.05, -6.12, y, 'z-'); phone(43.3, -7.75, y + .78, 'x+'); papers(43.45, y + .78, -8.05, 2, 13); board('z', 42.8, 1, -6.8, y + 1.25, .9, .7, [.82, .78, .62]);
      /* croquis du secteur épinglé sur le tableau (lot fin, comme la toile du tableau) : routes, bois, deux feuilles et leurs punaises */
      { const X0 = 42.842; A.begin('ar_cloth'); A.tint(.42, .3, .2); A.box(X0, X0 + .004, y + 1.52, y + 1.535, -7.15, -6.6); A.box(X0, X0 + .0035, y + 1.32, y + 1.88, -6.92, -6.905);
        A.tint(.5, .58, .42); A.box(X0, X0 + .0025, y + 1.6, y + 1.8, -7.12, -6.97); A.box(X0, X0 + .0025, y + 1.34, y + 1.47, -7.1, -7.0);
        A.tint(.92, .9, .84); A.box(X0, X0 + .006, y + 1.36, y + 1.56, -6.62, -6.47); A.box(X0, X0 + .006, y + 1.62, y + 1.84, -6.6, -6.44);
        A.tint(.7, .14, .1); for (const [yy, zz] of [[1.545, -6.545], [1.825, -6.52], [1.7, -7.05]]) A.box(X0 + .006, X0 + .016, y + yy - .006, y + yy + .006, zz - .006, zz + .006); A.end(true); }
      chk('lit', 40.82, 42.78, y, y + .62, 10.82, 11.66); cot(41.8, 11.24, y, 'x', r, -1); cantine(43.2, 11.24, y, 'z'); coats('x', 10.8, 1, 41.8, y + 1.85, q); bedroll(43.2, y + .37, 11.24, 'z');
      chk('table-radio', 44.0, 45.2, y, y + .78, 10.9, 11.6); table(44.6, 11.25, y, 1.2, .7, r); chair(44.6, 12.0, y, 'z-'); radio(44.85, 11.2, y + .78, 'z+'); papers(44.3, y + .78, 11.25, 3, 17); cup(44.15, y + .78, 11.45, [.4, .5, .62]);
      rack('z', 40.97, 15.4, y, 1.1, r); ammo(46.95, 16.65, y, 'z-', 3);
    });
  }
  yield;
  /* ---------- 22 quater. roche litée des bords : bancs de calcaire de 0,34 à 0,96 m (les mêmes lits d'une paroi à l'autre), chacun en saillie propre
     (corniche dessus, surplomb, pied de banc creusé et sombre), joints verticaux tous les 1,6 à 3,6 m, teinte par banc, coulures ; jamais en retrait
     du plan du terrain (pas de fente), bouts et dessus refermés ; touffes dans les corniches, racines qui pendent du haut, blocs éboulés au pied ;
     soutènement de pierre sèche au pied de certaines longues parois. Le chemin creux de la rampe : gravier plus clair, herbe entre les ornières, cailloux. ---------- */
  room('roche-litee', r => { const hs1 = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const LY = []; { let y = -12, q = 0; while (y < 40) { const t = .42 + .8 * hs1(q, 2.3); LY.push([y, y + t, q]); y += t; q++; } }
    const LC = q => { const v = .84 + .26 * hs1(q, 5.1); return hs1(q, 9.2) < .3 ? [1.08 * v, 1.07 * v, 1.03 * v] : [1.2 * v, 1.12 * v, .98 * v]; };
    const base = (q, u, c) => { const J = 1.6 + 2 * hs1(q, 7.7), ph = hs1(q, 3.1) * J, x = (u + ph) / J, bi = Math.floor(x), fr = (x - bi) * J; return [clamp(.04 + .11 * hs1(q, 1.3) + .1 * (hs1(q * 31 + bi, 5.5) - .5) + .07 * (noise2(u * .7 + q, c * .07 + q * .3) - .5), .015, .2), Math.min(fr, J - fr)]; };
    const leaf = [], roots = [], boul = [], walls = [];
    for (const [ax, c, s, u0, u1, y0r, y1, gnd] of ROCKF) {
      const P3r = (u, y, d) => (ax === 'x' ? [u, y, c + s * d] : [c + s * d, y, u]), hint = ax === 'x' ? [0, 0, s] : [s, 0, 0], len = u1 - u0, nu = Math.max(1, Math.ceil(len / (PV_LOW ? 1.25 : .84))), us = []; for (let i = 0; i <= nu; i++) us.push(u0 + len * i / nu);
      const rr = RS('roche:' + ax + c.toFixed(2) + ':' + u0.toFixed(2)), retain = gnd && len >= 4 && y1 - y0r > 2.4 && hs1(Math.round(u0 * 3), c) < .3, y0 = retain ? y0r + 1.1 : y0r; if (retain) walls.push([ax, c, s, u0, u1, y0r, y0]);
      /* devant une bande étroite (moins d'un mètre de sol libre au pied), la paroi reste presque plane : on ne se cogne pas les yeux dans la roche */
      let mx = .2; for (let i = 0; i <= 4 && mx > .06; i++) { const [x, , z] = P3r(u0 + len * (i + .5) / 5.5, y0r, .8), c2 = cAt(x, z); if (Math.abs(x) >= S || Math.abs(z) >= S || (FL[c2] & F_VOID) || H[c2] > y0r + .5) mx = .05; }
      const M = mesh(), K = 2.4, Q = (p, cl, h) => { const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-7) return; n = n.map(v => v / l); let ord = [0, 1, 2, 3]; if (n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0) { ord = [0, 3, 2, 1]; n = n.map(v => -v); }
        const b = M.p.length / 3, flat = Math.abs(n[1]) > .7; for (const o of ord) { const q = p[o], uu = ax === 'x' ? q[0] : q[2], ww = ax === 'x' ? q[2] : q[0]; mv(M, q[0], q[1], q[2], n[0], n[1], n[2], cl[o], uu / K, (flat ? ww : q[1]) / K); } M.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
      let prev = null;
      /* chaque banc : pied en retrait par endroits seulement (corniche cassée, plus sombre dessous), ventre qui avance ou recule le long du banc,
         haut éclairé (mousse par places) ; fissures verticales aux joints de blocs, lichen au pied (de près seulement) */
      for (const [la, lb, q] of LY) { const ya = Math.max(la, y0), yb = Math.min(lb, y1); if (yb - ya < .03) continue; const t = yb - ya, ys = [ya, ya + t * .24, ya + t * .58, yb], lc = LC(q), D = [], CL = [], Y = [];
        for (let r2 = 0; r2 < 4; r2++) { D.push([]); CL.push([]); Y.push([]); for (const u of us) { const [b, jd] = base(q, u, c), nz = noise2(u * .8 + q * 2.1, q * .9), uc = nz > .55 ? .015 + .08 * (nz - .55) : 0, bul = .13 * (noise2(u * .5 + q * 4.1, q * .37) - .42), moss = r2 === 3 && noise2(u * 1.7 + q * 3.3, c * .2) > .66;
            const dd = r2 === 0 ? b + bul * .8 - 1.3 * uc : r2 === 1 ? b + bul * .8 : r2 === 2 ? b + bul : b + bul * .6 - .012, sh = r2 === 0 ? .93 - 1.2 * uc : r2 === 1 ? .95 : r2 === 2 ? 1.02 + .06 * (bul > .02) : 1.05, f = (.82 + .2 * noise2(u * 2.1 + c * .13, 4.4)) * (jd < .16 ? .6 + 2.5 * jd : 1) * sh;
            D[r2].push(clamp(dd + .01 * (noise2(u * 2.3 + q, ys[r2] * 3) - .5), .005, gnd && ys[r2] < y0r + 1.9 ? Math.min(mx, .07) : mx)); Y[r2].push(r2 === 2 ? ys[2] + .16 * t * (noise2(u * .6 + q, q * 1.3) - .5) : ys[r2]);
            CL[r2].push(moss ? [lc[0] * f * .8, lc[1] * f * .9, lc[2] * f * .62] : [lc[0] * f, lc[1] * f, lc[2] * f]); } }
        for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < nu; i++) Q([P3r(us[i], Y[r2][i], D[r2][i]), P3r(us[i + 1], Y[r2][i + 1], D[r2][i + 1]), P3r(us[i + 1], Y[r2 + 1][i + 1], D[r2 + 1][i + 1]), P3r(us[i], Y[r2 + 1][i], D[r2 + 1][i])], [CL[r2][i], CL[r2][i + 1], CL[r2 + 1][i + 1], CL[r2 + 1][i]], hint);
        if (prev && Math.abs(prev.y - ya) < .001) for (let i = 0; i < nu; i++) { const a0 = prev.d[i], a1 = prev.d[i + 1], b0 = D[0][i], b1 = D[0][i + 1], up = a0 + a1 > b0 + b1, k2 = up ? 1.04 : .8 + .1 * noise2(i * .7 + q, 2.2), cl = (up ? prev.c : CL[0]).map(v => [v[0] * k2, v[1] * k2, v[2] * k2]); if (Math.abs(a0 - b0) + Math.abs(a1 - b1) < .0005) continue;
          if ((a0 - b0) * (a1 - b1) < 0) { const t2 = (a0 - b0) / ((a0 - b0) - (a1 - b1)), ut = us[i] + (us[i + 1] - us[i]) * t2, dt = a0 + (a1 - a0) * t2, pt = P3r(ut, ya, dt); Q([P3r(us[i], ya, a0), pt, P3r(us[i], ya, b0), P3r(us[i], ya, b0)], [cl[i], cl[i], cl[i], cl[i]], [0, a0 > b0 ? 1 : -1, 0]); Q([pt, P3r(us[i + 1], ya, a1), P3r(us[i + 1], ya, b1), P3r(us[i + 1], ya, b1)], [cl[i + 1], cl[i + 1], cl[i + 1], cl[i + 1]], [0, a1 > b1 ? 1 : -1, 0]); }
          else Q([P3r(us[i], ya, a0), P3r(us[i + 1], ya, a1), P3r(us[i + 1], ya, b1), P3r(us[i], ya, b0)], [cl[i], cl[i + 1], cl[i + 1], cl[i]], [0, up ? 1 : -1, 0]); if (!PV_LOW && up && a0 - b0 > .08 && rr() < .06) leaf.push([...P3r(us[i] + .2, ya, (a0 + b0) / 2 + .04), .14 + .18 * rr()]); }
        for (const [ue, sg, i] of [[u0, -1, 0], [u1, 1, nu]]) { const h2 = ax === 'x' ? [sg, 0, 0] : [0, 0, sg]; for (let r2 = 0; r2 < 3; r2++) Q([P3r(ue, Y[r2][i], -.03), P3r(ue, Y[r2][i], D[r2][i]), P3r(ue, Y[r2 + 1][i], D[r2 + 1][i]), P3r(ue, Y[r2 + 1][i], -.03)], [CL[r2][i], CL[r2][i], CL[r2 + 1][i], CL[r2 + 1][i]], h2); }
        if (!PV_LOW && t > .25) { const J = 1.6 + 2 * hs1(q, 7.7), ph = hs1(q, 3.1) * J; for (let n = Math.ceil((u0 + ph + .15) / J); n * J - ph < u1 - .15; n++) { const uj = n * J - ph; if (hs1(q * 13 + n, 2.2) > .7) continue;
            const w = .01 + .012 * hs1(n, q), pt = r2 => { const uc = clamp(uj + .04 * (hs1(q + n * 3, r2) - .5), u0 + .02, u1 - .02); let i = 0; while (i < nu - 1 && us[i + 1] < uc) i++; const f = (uc - us[i]) / (us[i + 1] - us[i]); return [uc, Y[r2][i] + (Y[r2][i + 1] - Y[r2][i]) * f, D[r2][i] + (D[r2][i + 1] - D[r2][i]) * f + .012]; };
            const PT = [0, 1, 2, 3].map(pt), ck = [hs1(n, q * 7) < .5 ? [.26, .32, .2] : [.3, .29, .26], [.27, .26, .23], [.29, .28, .25], [.33, .32, .28]];
            for (let r2 = 0; r2 < 3; r2++) { const [ua, ya2, da] = PT[r2], [ub, yb2, db] = PT[r2 + 1], wa = r2 === 0 ? w * .6 : w, wb = r2 === 2 ? w * .5 : w; Q([P3r(ua - wa, ya2 + .01, da), P3r(ua + wa, ya2 + .01, da), P3r(ub + wb, yb2 - .01, db), P3r(ub - wb, yb2 - .01, db)], [ck[r2], ck[r2], ck[r2 + 1], ck[r2 + 1]], hint); } } }
        prev = { y: yb, d: D[3], c: CL[3] }; }
      if (prev && Math.abs(prev.y - y1) < .001) for (let i = 0; i < nu; i++) Q([P3r(us[i], y1, 0), P3r(us[i + 1], y1, 0), P3r(us[i + 1], y1, prev.d[i + 1]), P3r(us[i], y1, prev.d[i])], [prev.c[i], prev.c[i + 1], prev.c[i + 1], prev.c[i]], [0, 1, 0]);
      pvEmit('ar_pvrock', M, false);
      if (y1 - y0 > 2.2) for (let u = u0 + 1 + 5 * rr(); u < u1 - 1; u += 5 + 6 * rr()) roots.push([ax, c, s, u, y1, .6 + 1.2 * rr(), rr]);
      if (gnd) for (let u = u0 + .4; u < u1 - .4; u += 1.6 + 2.6 * rr()) { if (rr() > .5) continue; const rad = .14 + .16 * rr(), [x, , z] = P3r(u, y0r, .12 + rad * .6), cc = cAt(x, z); if (Math.abs(H[cc] - y0r) > .06 || (FL[cc] & (F_VOID | F_RAMP | F_NOFL)) || MAT[cc] === M_WATER) continue; boul.push([x, y0r, z, rad]); } }
    for (const [ax, c, s, u0, u1, ya, yb] of walls) { A.sheet('ar_stonewall', ax, c, s, u0, u1, ya, yb, WSH[1][1]); A.begin('ar_ashlar'); A.stoneTint(.84, .98); const w0 = c - s * .02, w1 = c + s * .2; if (ax === 'x') A.box(u0, u1, yb - .08, yb + .03, Math.min(w0, w1), Math.max(w0, w1)); else A.box(Math.min(w0, w1), Math.max(w0, w1), yb - .08, yb + .03, u0, u1); A.end(); }
    { const G2 = new Map(); for (const b of leaf) { const kk = Math.floor(b[0] / 24) * 100 + Math.floor(b[2] / 24); let l = G2.get(kk); if (!l) G2.set(kk, l = []); l.push(b); }
      for (const l of G2.values()) { A.begin('ar_leaf'); for (const [x, y, z, sz] of l) { const g = .85 + .4 * r(); A.tint(.5 * g, .58 * g, .32 * g); for (let q = 0; q < 2; q++) A.blob(x + (r() - .5) * sz * 1.4, y + sz * (.3 + .3 * r()), z + (r() - .5) * sz * 1.6, sz * (.7 + .4 * r()), sz * .6); } A.end(); } }
    A.begin('ar_wood'); for (const [ax, c, s, u, y1, L, rr] of roots) { A.tint(.3, .22, .15); for (let q = 0; q < 2 + (rr() * 2 | 0); q++) { let uu = u + (rr() - .5) * .5, yy = y1 + .04, d = .02; const n = 4, dl = L * (.6 + .5 * rr()) / n; for (let i = 0; i < n; i++) { const u2 = uu + (rr() - .5) * .22, y2 = yy - dl, d2 = .03 + .05 * rr(), a = ax === 'x' ? [uu, yy, c + s * d] : [c + s * d, yy, uu], b = ax === 'x' ? [u2, y2, c + s * d2] : [c + s * d2, y2, u2]; A.rod(...a, ...b, .028 * (1 - i / n) + .008, 4); uu = u2; yy = y2; d = d2; } } } A.end(true);
    A.begin('ar_pvrock'); for (const [x, y, z, rad] of boul) { const v = .86 + .22 * r(); A.tint(1.12 * v, 1.06 * v, .94 * v); A.blob(x, y + rad * .18, z, rad, rad * .62); } A.end(true);
    /* chemin creux de la rampe (x -51 à -46,55 ; monte de 0 à 7 m quand z descend de 36 à 0) : herbe sèche sur la bosse entre les ornières et au pied des flancs, cailloux */
    { const rampH = z => BL * clamp((36 - z) / 36, 0, 1), TF = []; for (let z = .6; z < 35.6; z += .35 + .5 * r()) { for (const [xc, wd, p] of [[-49, .28, .7], [-50.78, .14, .55], [-46.78, .14, .55]]) if (r() < p) TF.push([xc + (r() - .5) * 2 * wd, z + (r() - .5) * .3]); }
      A.begin('ar_plant'); for (const [x, z] of TF) { const y = rampH(z) + .012, n = 3 + (r() * 3 | 0), dry = r() < .7; for (let i = 0; i < n; i++) { const a = r() * TAU, l = .1 + .14 * r(), h = .12 + .2 * r(), v = .85 + .3 * r(); A.tint(...(dry ? [.42 * v, .37 * v, .2 * v] : [.3 * v, .36 * v, .16 * v])); const tx = x + Math.cos(a) * l * .5, tz = z + Math.sin(a) * l * .5, ox = Math.sin(a) * .018, oz = -Math.cos(a) * .018; A.tri(x - ox, y, z - oz, x + ox, y, z + oz, tx, y + h, tz); A.tri(x + ox, y, z + oz, x - ox, y, z - oz, tx, y + h, tz); } } A.end(true);
      A.begin('ar_pvrock'); for (let i = 0; i < 70; i++) { const z = .5 + 35 * r(), x = -50.85 + 4.2 * r(), y = rampH(z) + .01, s2 = .035 + .07 * r(), v = .8 + .3 * r(); A.tint(1.1 * v, 1.04 * v, .92 * v); A.blob(x, y, z, s2, s2 * .55); } A.end(true); }
    k.pvRock = { faces: ROCKF.length, leaf: leaf.length, roots: roots.length, boulders: boul.length, walls: walls.length };
  });
  yield;
  /* ---------- 23. apparitions, objectifs, volumes couverts, visibilité, itinéraires ---------- */
  for (const p of [[-38, -46], [-34, -47], [-30, -46], [-26, -47], [-22, -46], [-36, -42], [-28, -42], [-24, -41.5]]) k.spawns.push([p[0], p[1], BL]);   /* défenseurs : nord de la basse-cour */
  for (const p of [[-20, 48], [-14, 50], [-8, 48], [-2, 50], [4, 48], [10, 50], [16, 48], [22, 50]]) k.spawns.push([p[0], p[1], T3]);              /* assaillants : verger */
  for (const p of [[-44, -28, BL], [-18, -6, BL], [-48.5, -8, BL], [-2.5, -46.2, NH], [9, -49.5, NH], [7, -13, P - .12], [8, -35.3, P], [37, -25, P], [36, -2.6, P], [-20, 18.2, T1], [25, 18.2, T1], [-10, 30.2, T2], [30, 30.2, T2], [-45, 44, 0], [50, 20, T3], [47, -30, RW], [9, 6.2, UG], [30, 2, UG]]) k.spawns.push(p);
  k.levelAt = (x, z) => { if (Math.abs(x) >= S || Math.abs(z) >= S) return 0; const c = cAt(x, z); return FL[c] & F_VOID ? 0 : H[c]; };
  /* fin de partie du mode zone : centres du dernier cercle, en surface, à ciel ouvert, atteignables des deux camps */
  k.objectives = { zones: [[-28, -18, BL], [7, -13, P - .12], [37, -18, P]], sites: [[19, -31, CHO], [36, 4, P]],
    zoneEnds: [[-30, -20], [-25, -4], [7, -13], [37, -18], [36, -30], [37, 2], [5, -43], [-4, -50], [9, -49.5], [-20, 18.2], [20, 18.2], [-10, 30.2], [25, 30.2], [0, 44.7], [-20, 44.7], [30, 44.7], [-45, 44], [-48.5, -7]] };
  { const CAV = [[15.5, 22.5, -36.5, -25.5, 6.7], [13.5, 15.5, -27.5, -19.5, 5], [11, 13.5, -21, -19.5, 4.6], [2.5, 13.5, -19.5, -6.5, 6.95], [.5, 2.5, -8.5, -6.5, 6.95], [5, 7, -6.5, -.5, 4.6], [-1, 17, -.5, 8.5, 6.05], [17, 19, 7, 9, 4.6], [17, 43, 1, 3, 4.6], [43, 48.5, 1, 3, 7.2]];
    k.covered = INT.filter(t => t[0] !== .45).map(t => ({ x0: t[0], x1: t[1], y0: t[2], y1: t[3], z0: t[4], z1: t[5] })).concat(CAV.map(c => ({ x0: c[0], x1: c[1], y0: WF - .1, y1: c[4], z0: c[2], z1: c[3] }))); }
  /* pas de perchoir où les bots ne vont jamais : au-dessus des troncs, poteaux, croix et planches minces hautes (barrière, palissade, vantaux)
     qui ne portent rien, une gêne de mouvement seul (balles et vue passent) */
  { const add = []; for (const q of k.solids) { if (q.mvo) continue; const w = q.x1 - q.x0, d = q.z1 - q.z0, h = q.y1 - q.y0; if (!((w <= .75 && d <= .75 && h >= 1.6) || (Math.min(w, d) <= .14 && h >= 1.5 && Math.max(w, d) <= 3.5))) continue;
      if (k.solids.some(o => o.mvo && o.y0 < q.y1 + .3 && o.y1 > q.y1 + .3 && o.x0 < q.x1 && o.x1 > q.x0 && o.z0 < q.z1 && o.z1 > q.z0)) continue;   /* déjà sous une gêne (tête de ruine) */
      let top = q.y1 + 6; for (const o of k.solids) if (o !== q && !o.mvo && o.y0 > q.y1 - .1 && o.y0 < top && o.x0 < q.x1 + .3 && o.x1 > q.x0 - .3 && o.z0 < q.z1 + .3 && o.z1 > q.z0 - .3) top = o.y0;
      if (top - q.y1 >= 1.8) add.push([q.x0, q.x1, q.y1 + .2, top, q.z0, q.z1]); }   /* jusqu'au plafond au-dessus, sinon 6 m : le dessus de la gêne reste hors d'atteinte */
    for (const c of add) { const s = k.col(...c); s.mm = 0; s.mvo = 1; } k.clipN = add.length; }
  /* bord sud : on ne marche ni sur le parapet de la gorge ni sur le talus contre le mur de bord */
  for (const c of [[51.35, 51.85, T3 + .9, 24, -4.05, 55.05], [-56, 56, 6.55, 30, 55, 56]]) { const s = k.col(...c); s.mm = 0; s.mvo = 1; }
  /* roche du pays : calcaire clair en bancs (une teinte par lit, à la hauteur du monde : le même lit court d'une paroi à l'autre), coulures verticales ;
     sous terre, seulement les bancs (la lumière y reste celle des lanternes). Couleurs seules : aucun triangle de plus. */
  { const hs = b => { let t = Math.imul(b ^ 0x2c9277b5, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
    for (const o of k.ops) { if (o.t !== 'g' || o.m !== 'ar_rock' || o.vh || !o.g || !o.g.attributes.color || Math.max(o.w, o.d, o.h * 2) < 1.2) continue; const p = o.g.attributes.position.a, c = o.g.attributes.color.a, B = o.under ? [1, 1, 1] : [1.3, 1.36, 1.5];
      for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], yy = y + 1.3 * noise2(x * .035 + 2, z * .035) + .3 * noise2(x * .21, z * .21 + 5), b = Math.floor(yy / 1.15), h = hs(b), h2 = hs(b + 977), f = (.84 + .3 * h) * (.9 + .16 * noise2((x + z) * .45, y * .06));
        const u = h2 < .3 ? [1.06, .97, .84] : h2 < .55 ? [.95, .97, 1] : [1, 1, 1]; c[i] *= B[0] * f * u[0]; c[i + 1] *= B[1] * f * u[1]; c[i + 2] *= B[2] * f * u[2]; } } }
  /* citerne : pierre mouillée au ras de l'eau noire (teinte assombrie sous 2,4 m, fondue vers le haut) : l'eau se lit comme de l'eau, pas comme un trou */
  for (const o of k.ops) { if (o.t !== 'g' || (o.m !== 'ar_ashlar' && o.m !== 'ar_rubble') || !o.g || !o.g.attributes.color) continue; const p = o.g.attributes.position.a, c = o.g.attributes.color.a;
    for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (y > 2.39 || x < 3.4 || x > 12.1 || z < -18.1 || z > -7.9) continue; const f = .42 + .58 * clamp((y - 2.1) / .4, 0, 1); c[i] *= f; c[i + 1] *= f * 1.02; c[i + 2] *= f * 1.04; } }
  /* feuillage des oliviers : gris-vert argenté (au soleil couchant les plaques claires viraient au jaune d'automne) */
  for (const o of k.ops) { if (o.t !== 'g' || o.m !== 'ar_leaf' || o.under || !o.g || !o.g.attributes.color) continue; const c = o.g.attributes.color.a; for (let i = 0; i < c.length; i += 3) { const l = (c[i] + c[i + 1] + c[i + 2]) / 3, d = l > .5 ? .74 : 1; c[i] = (c[i] * .55 + l * .45) * .86 * d; c[i + 1] = (c[i + 1] * .7 + l * .3) * .94 * d; c[i + 2] = (c[i + 2] * .6 + l * .4) * 1.02 * d; } }
  /* matériaux peints par la carte (textures nettes de près) : pierre de taille, moellons, pierre sèche, roche, pavés partout ; enduit, bois et tuile
     hors pièces fines (celles-ci gardent la distance d'affichage du kit) ; les véhicules gardent les leurs */
  { const RM = { ar_ashlar: 'ar_pvashlar', ar_rubble: 'ar_pvrubble', ar_stonewall: 'ar_pvstonewall', ar_rock: 'ar_pvrock', ar_cobble: 'ar_pvcobble', ar_gravel: 'ar_pvgravel' }, RF = { ar_plaster: 'ar_pvplaster', ar_wood: 'ar_pvwood', ar_plank: 'ar_pvwood', ar_tile: 'ar_pvtile' };
    for (const o of k.ops) { if (!o.m || o.vh) continue; const n = RM[o.m] || (!o.fine && RF[o.m]); if (n) o.m = n; } }
  /* bois debout (vantaux, poteaux équarris) : le fil de la texture suit la hauteur ; les rondins gardent le leur (le long de l'axe) */
  for (const o of k.ops) { if (o.t !== 'g' || o.m !== 'ar_pvwood' || !o.g || o.h * 2 < 1.4 * Math.max(o.w, o.d)) continue; const nn = o.g.attributes.normal.a, uv = o.g.attributes.uv.a; let na = 0; for (let i = 0; i < nn.length; i += 3) if (Math.max(Math.abs(nn[i]), Math.abs(nn[i + 1]), Math.abs(nn[i + 2])) > .98) na++; if (na < nn.length / 3 * .9) continue;
    for (let i = 0, j = 0; i < nn.length; i += 3, j += 2) if (Math.abs(nn[i + 1]) < .5) { const t = uv[j]; uv[j] = uv[j + 1]; uv[j + 1] = t; } }
  /* roche des pentes du dehors : une seule projection par pièce, tournée vers le jeu (u le long du bord, v en montant vers le dehors) ; la projection
     du kit (axe dominant de chaque sommet) changeait d'un sommet à l'autre dans un même triangle et étirait la texture en bandes */
  for (const o of k.ops) { if (o.t !== 'g' || o.m !== 'ar_pvrock' || o.fine || !o.g || !o.g.attributes.uv || (Math.abs(o.x) < S + 1 && Math.abs(o.z) < S + 1)) continue;
    const p = o.g.attributes.position.a, uv = o.g.attributes.uv.a, K = 3.2, side = Math.abs(o.x) > Math.abs(o.z) ? (o.x > 0 ? 0 : 1) : (o.z > 0 ? 2 : 3);
    for (let i = 0, j = 0; i < p.length; i += 3, j += 2) { const x = p[i], y = p[i + 1], z = p[i + 2]; uv[j] = (side === 0 ? z : side === 1 ? -z : side === 2 ? -x : x) / K; uv[j + 1] = (y + (side === 0 ? x : side === 1 ? -x : side === 2 ? z : -z)) / K; } }
  k.shadowProxy = true; for (const q of k.solids) { const mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2; if (Math.abs(mx) < S && Math.abs(mz) < S && A.under(mx, mz, q.y1)) { q.ug = 1; q.mm = 0; } }
  /* trémies et poterne : là, dessus et dessous se voient ensemble */
  const OPENINGS = [[8.25, -25.75, 6.5], [1.25, -13.75, 6.5], [23, 8.25, 6.5], [48.3, 2, 5]];
  k.openings = OPENINGS.map(o => [o[0], o[1], o[2] + 2]);
  k.visAt = (x, y, z) => { for (let i = 0; i < OPENINGS.length; i++) { const o = OPENINGS[i], dx = x - o[0], dz = z - o[1]; if (dx * dx + dz * dz < o[2] * o[2]) return 3; } if (Math.abs(x) >= S || Math.abs(z) >= S) return 2; const c = cAt(x, z); if (A1[c] > A0[c] && y < A1[c] + .2 && H[c] > y + 1) return 1; return 2; };
  /* trois couloirs (ouest : rampe et porte ; centre : terrasses, brèche, préau ; est : corniche, poterne, galerie) et leurs flancs */
  k.lanes = [[-45, 44, 0, 2], [-48.75, 18, 3.5, 1.5], [-48, -6, BL, 1.5], [-30, -8, BL, 2], [0, 30.2, T2, 2], [7, 18.2, T1, 2], [7, -13, P - .12, 1.5], [8, -35.3, P, 1.5], [8, -43, P, 1], [50, 20, T3, 1.5], [30, 2, UG, 1.5], [9, 6, UG, 1], [19, -31, UG, 1], [47, -30, RW, 1], [9, -49.5, NH, 1.5]]; k.lanes.chance = .72;
  k.stats = { tris: A.tris, pieces: A.pieces };
  lastLayout = Object.assign(Object.create(Object.getPrototypeOf(k)), k, { ops: [] });
  return k;
}

/* ---------- matériaux propres à Pierrevive : textures nettes de près (pierre, roche, sols, enduit, bois, tuile, eau de la citerne) ----------
   Clés « ar_pv… » : la fabrique les peint ici, toutes les autres clés « ar_ » vont au kit (archMaterial) sans changement, donc les autres cartes
   gardent leurs matériaux. Même programme que les matériaux du kit (couleur + normales + couleurs de sommets + lumière cuite) : aucun shader de plus.
   Taille selon la qualité : 1024 en q0-q1, 512 en q2-q3, 256 en q4 (et 512 sur une machine à 4 Go ou moins) ; cartes de normales à la moitié.
   Les textures sont partagées : moellons et pierre sèche, gravier des chemins et de la route. */
const PV_Q = (() => { let q = 0; try { q = parseInt(localStorage.getItem('frontzero.q')) || 0; } catch { /* stockage fermé : qualité 0 */ }
  let m = 1; try { if (navigator.deviceMemory && navigator.deviceMemory <= 4) m = 2; } catch { /* inconnu */ } return { q, div: Math.max(m, q >= 4 ? 4 : q >= 2 ? 2 : 1) }; })();
const pvSize = big => Math.max(128, (big ? 1024 : 512) / PV_Q.div);
/* outils de peinture (u : 1 pour une toile de 1024) */
function pvPaint(x, s, r) {
  const u = s / 1024, R = (a, b) => a + r() * (b - a), C = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const off = (cx, cy, rad) => { const o = []; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) if (cx + ox + rad >= 0 && cx + ox - rad <= s && cy + oy + rad >= 0 && cy + oy - rad <= s) o.push([ox, oy]); return o; };
  const speck = (n, cols, a0, a1, z0, z1) => { for (let i = 0; i < n; i++) { const c = cols[(r() * cols.length) | 0], z = R(z0, z1) * u; x.fillStyle = C(c, R(a0, a1)); x.fillRect(R(0, s), R(0, s), z, z); } };
  const blot = (n, c, a0, a1, r0, r1) => { for (let i = 0; i < n; i++) { const cx = R(0, s), cy = R(0, s), rr = R(r0, r1) * u, a = R(a0, a1); for (const [ox, oy] of off(cx, cy, rr)) { const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rr); g.addColorStop(0, C(c, a)); g.addColorStop(1, C(c, 0)); x.fillStyle = g; x.fillRect(cx + ox - rr, cy + oy - rr, rr * 2, rr * 2); } } };
  const walk = (x0, y0, n, step, a0, da, c, a, w, light) => { let px = x0, py = y0, t = a0; const P = [[px, py]]; for (let k = 0; k < n; k++) { t += R(-da, da); px += Math.cos(t) * step * u; py += Math.sin(t) * step * u; P.push([px, py]); }
    for (const [ox, oy] of [[0, 0], [-s, 0], [s, 0], [0, -s], [0, s]]) { if (light) { x.strokeStyle = C(light, a * .6); x.lineWidth = w * u; x.beginPath(); P.forEach(([qx, qy], i) => (i ? x.lineTo(qx + ox + u, qy + oy + u) : x.moveTo(qx + ox + u, qy + oy + u))); x.stroke(); }
      x.strokeStyle = C(c, a); x.lineWidth = w * u; x.beginPath(); P.forEach(([qx, qy], i) => (i ? x.lineTo(qx + ox, qy + oy) : x.moveTo(qx + ox, qy + oy))); x.stroke(); } };
  return { u, R, C, off, speck, blot, walk };
}
/* pierre de taille : assises réglées, blocs taillés (grain, layures, trous, arêtes, épaufrures), joints de mortier en creux */
function pvAshlar(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#857660'; x.fillRect(0, 0, s, s); T.speck(s * s * .02, [[60, 52, 42], [170, 158, 136]], .1, .3, 1, 2.5);
  const rows = 6, H = []; let tot = 0; for (let i = 0; i < rows; i++) { const v = R(.82, 1.22); H.push(v); tot += v; }
  let y = 0; for (let i = 0; i < rows; i++) { const h = H[i] / tot * s, j = 3.2 * u; let cx = R(0, s * .3); const end = cx + s;
    while (cx < end - 2) { let w = R(.16, .34) * s; if (end - cx < w * 1.4) w = end - cx;
      const bx = cx + j / 2, by = y + j / 2, bw = w - j, bh = h - j, fam = r(), v = R(-14, 14), base = [201 + v + (fam < .3 ? 8 : fam < .5 ? -8 : 0), 182 + v, 144 + v + (fam < .3 ? -8 : fam < .5 ? 6 : 0)];
      for (const ox of [0, -s]) { if (bx + ox > s || bx + bw + ox < 0) continue; x.save(); x.beginPath(); x.rect(bx + ox, by, bw, bh); x.clip();
        const g = x.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, C([base[0] + 9, base[1] + 9, base[2] + 8], 1)); g.addColorStop(.5, C(base, 1)); g.addColorStop(1, C([base[0] - 12, base[1] - 12, base[2] - 11], 1)); x.fillStyle = g; x.fillRect(bx + ox, by, bw, bh);
        for (let q = 0; q < 4; q++) { const px = bx + ox + R(0, bw), py = by + R(0, bh), rr = R(.2, .6) * Math.min(bw, bh), gg = x.createRadialGradient(px, py, 0, px, py, rr), d = r() < .5 ? [235, 222, 190] : [120, 104, 80]; gg.addColorStop(0, C(d, R(.06, .14))); gg.addColorStop(1, C(d, 0)); x.fillStyle = gg; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
        for (let q = 0, n = bw * bh / (34 * u * u); q < n; q++) { const z = R(.8, 2.2) * u; x.fillStyle = r() < .55 ? C([92, 80, 62], R(.12, .32)) : C([240, 230, 205], R(.1, .3)); x.fillRect(bx + ox + R(0, bw), by + R(0, bh), z, z); }
        x.strokeStyle = C([96, 84, 64], .07); x.lineWidth = 1.2 * u; const ang = R(-.5, .5) + (r() < .5 ? .8 : -.8); for (let t = -bh; t < bw + bh; t += R(5, 9) * u) { x.beginPath(); x.moveTo(bx + ox + t, by); x.lineTo(bx + ox + t + Math.tan(ang) * bh, by + bh); x.stroke(); }
        for (let q = 0, n = R(4, 14); q < n; q++) { const px = bx + ox + R(4, bw - 4), py = by + R(4, bh - 4), rr = R(1, 3.4) * u; x.fillStyle = C([78, 66, 50], .55); x.beginPath(); x.ellipse(px, py, rr, rr * R(.6, 1), 0, 0, 6.3); x.fill(); x.fillStyle = C([236, 226, 200], .35); x.fillRect(px - rr, py + rr * .8, rr * 2, u); }
        if (r() < .22) { const cx2 = r() < .5 ? bx + ox : bx + ox + bw, cy2 = r() < .5 ? by : by + bh, e = R(8, 22) * u; x.fillStyle = C([112, 98, 76], .9); x.beginPath(); x.moveTo(cx2, cy2); x.lineTo(cx2 + (cx2 > bx + ox + 1 ? -e : e), cy2); x.lineTo(cx2, cy2 + (cy2 > by + 1 ? -e : e) * R(.5, 1)); x.fill(); }
        if (r() < .18) { let px = bx + ox + R(.2, .8) * bw, py = by; x.strokeStyle = C([70, 58, 44], .5); x.lineWidth = u; x.beginPath(); x.moveTo(px, py); while (py < by + bh) { px += R(-4, 4) * u; py += R(4, 9) * u; x.lineTo(px, py); } x.stroke(); }
        x.fillStyle = C([244, 234, 210], .32); x.fillRect(bx + ox, by, bw, 2 * u); x.fillStyle = C([244, 234, 210], .16); x.fillRect(bx + ox, by, 2 * u, bh);
        x.fillStyle = C([70, 58, 44], .34); x.fillRect(bx + ox, by + bh - 2 * u, bw, 2 * u); x.fillStyle = C([70, 58, 44], .2); x.fillRect(bx + ox + bw - 2 * u, by, 2 * u, bh); x.restore(); }
      cx += w; }
    y += h; }
  T.blot(26, [70, 60, 46], .05, .12, 30, 110); T.blot(14, [238, 228, 204], .04, .1, 40, 120);
  for (let i = 0; i < 70; i++) { const cx = R(0, s), cy = R(0, s); for (let q = 0; q < 6; q++) { x.fillStyle = r() < .6 ? C([128, 130, 104], R(.18, .34)) : C([196, 168, 96], R(.16, .3)); x.beginPath(); x.arc(cx + R(-10, 10) * u, cy + R(-10, 10) * u, R(1.4, 4) * u, 0, 6.3); x.fill(); } }
  for (let i = 0; i < 40; i++) { const px = R(0, s), l = R(.08, .35) * s, g = x.createLinearGradient(0, 0, 0, l), py = R(0, s); g.addColorStop(0, C([60, 50, 38], R(.05, .1))); g.addColorStop(1, C([60, 50, 38], 0)); x.fillStyle = g; x.save(); x.translate(0, py); x.fillRect(px, 0, R(2, 7) * u, l); x.restore(); } }
/* moellons et pierre sèche : pierres plates irrégulières, ombre des joints, arêtes éclairées */
function pvRubble(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#4c4236'; x.fillRect(0, 0, s, s); T.speck(s * s * .03, [[30, 26, 20], [120, 108, 90]], .2, .5, 1, 3);
  let y = 0; while (y < s - 4) { let h = R(.07, .13) * s; if (s - y < h * 1.5) h = s - y; let cx = R(0, s * .2); const end = cx + s;
    while (cx < end - 4) { let w = R(.09, .24) * s; if (end - cx < w * 1.4) w = end - cx; const g = R(2, 5) * u, x0 = cx + g, x1 = cx + w - g, y0 = y + g, y1 = y + h - g, W = x1 - x0, Hh = y1 - y0, c = () => R(.08, .3) * Math.min(W, Hh);
      const pts = [[x0 + c(), y0], [x0 + W * R(.4, .6), y0 + R(-.04, .08) * Hh], [x1 - c(), y0 + R(0, .06) * Hh], [x1, y0 + c()], [x1 - R(0, .06) * W, y0 + Hh * R(.4, .6)], [x1, y1 - c()], [x1 - c(), y1], [x0 + W * R(.4, .6), y1 - R(-.04, .08) * Hh], [x0 + c(), y1], [x0, y1 - c()], [x0 + R(0, .06) * W, y0 + Hh * R(.4, .6)], [x0, y0 + c()]];
      const fam = r(), v = R(-20, 18), b = [150 + v + (fam < .3 ? 12 : 0), 138 + v, 116 + v + (fam < .3 ? -10 : fam < .5 ? 8 : 0)];
      for (const ox of [0, -s]) { if (x0 + ox > s || x1 + ox < 0) continue; x.save(); x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px + ox, py) : x.moveTo(px + ox, py))); x.closePath();
        const gr = x.createLinearGradient(x0 + ox, y0, x1 + ox, y1); gr.addColorStop(0, C([b[0] + 22, b[1] + 22, b[2] + 20], 1)); gr.addColorStop(.45, C(b, 1)); gr.addColorStop(1, C([b[0] - 30, b[1] - 30, b[2] - 28], 1)); x.fillStyle = gr; x.fill(); x.clip();
        for (let q = 0, n = W * Hh / (26 * u * u); q < n; q++) { const z = R(.8, 2.4) * u; x.fillStyle = r() < .5 ? C([70, 60, 48], R(.15, .35)) : C([226, 216, 196], R(.12, .3)); x.fillRect(x0 + ox + R(0, W), y0 + R(0, Hh), z, z); }
        if (r() < .5) { x.strokeStyle = C([90, 80, 64], .25); x.lineWidth = 1.4 * u; for (let q = 0; q < 3; q++) { const yy = y0 + Hh * R(.2, .8); x.beginPath(); x.moveTo(x0 + ox, yy); x.bezierCurveTo(x0 + ox + W * .3, yy + R(-4, 4) * u, x0 + ox + W * .6, yy + R(-4, 4) * u, x1 + ox, yy + R(-3, 3) * u); x.stroke(); } }
        x.restore(); x.strokeStyle = C([28, 24, 18], .55); x.lineWidth = 1.6 * u; x.stroke(); }
      cx += w; }
    y += h; }
  T.blot(18, [40, 34, 26], .06, .14, 30, 100); for (let i = 0; i < 60; i++) { const cx = R(0, s), cy = R(0, s); for (let q = 0; q < 5; q++) { x.fillStyle = r() < .5 ? C([140, 142, 116], R(.2, .4)) : C([206, 178, 104], R(.15, .3)); x.beginPath(); x.arc(cx + R(-8, 8) * u, cy + R(-8, 8) * u, R(1.4, 3.6) * u, 0, 6.3); x.fill(); } } }
/* roche calcaire : plaques fracturées anguleuses (face claire en haut, arête sombre, éclat clair au-dessus), joints de lit discrets, diaclases, coulures, lichens */
function pvRock(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#8e877a'; x.fillRect(0, 0, s, s); T.blot(50, [170, 162, 146], .1, .25, 60, 220); T.blot(40, [92, 86, 76], .1, .22, 50, 200);
  for (let i = 0; i < 52; i++) { const cx = R(0, s), cy = R(0, s), rad = R(70, 170) * u, m = 6 + ((r() * 4) | 0), ang = R(-.3, .3), sq = R(.28, .55), v = R(-18, 14), b = [150 + v, 143 + v, 128 + v], pts = [];
    for (let q = 0; q < m; q++) { const a = ang + q / m * 6.283 + R(-.25, .25), rr = rad * R(.65, 1.05); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * sq]); }
    const path = () => { x.beginPath(); pts.forEach(([px, py], q) => (q ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); }, nG = (rad * rad) / (46 * u * u), fl = r() < .7 ? [R(-rad, 0), R(-rad * sq, rad * sq), R(0, rad), R(-rad * sq, rad * sq)] : null;
    for (const [ox, oy] of T.off(cx, cy, rad)) { x.save(); x.translate(cx + ox, cy + oy); path(); const g = x.createLinearGradient(0, -rad * sq, 0, rad * sq); g.addColorStop(0, C([b[0] + 22, b[1] + 22, b[2] + 20], 1)); g.addColorStop(.55, C(b, 1)); g.addColorStop(1, C([b[0] - 30, b[1] - 30, b[2] - 28], 1)); x.fillStyle = g; x.fill();
      x.save(); x.clip(); for (let q = 0; q < nG; q++) { x.fillStyle = r() < .5 ? C([80, 74, 64], R(.1, .3)) : C([214, 206, 190], R(.1, .3)); const z = R(.8, 2.4) * u; x.fillRect(R(-rad, rad), R(-rad, rad), z, z); }
        if (fl) { x.strokeStyle = C([60, 54, 46], .35); x.lineWidth = 1.4 * u; x.beginPath(); x.moveTo(fl[0], fl[1]); x.lineTo(fl[2], fl[3]); x.stroke(); } x.restore();
      x.strokeStyle = C([40, 36, 30], .42); x.lineWidth = R(1.4, 2.4) * u; path(); x.stroke(); x.translate(0, -1.8 * u); x.strokeStyle = C([226, 218, 200], .3); x.lineWidth = 1.2 * u; path(); x.stroke(); x.restore(); } }
  for (let i = 0; i < 4; i++) { const y0 = R(0, s), wa = R(3, 9) * u, ph = R(0, 6.3); x.strokeStyle = C([44, 40, 34], .3); x.lineWidth = R(2, 3.5) * u; x.beginPath(); for (let px = 0; px <= s; px += 6 * u) { const py = y0 + Math.sin(px / s * 6.283 * 2 + ph) * wa; if (px) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); }
  for (let i = 0; i < 16; i++) T.walk(R(0, s), R(0, s), (R(6, 18)) | 0, R(6, 12), Math.PI / 2 + R(-.3, .3), .4, [40, 34, 28], R(.4, .7), R(1.2, 2.4), [212, 204, 188]);
  for (let i = 0; i < 30; i++) { const px = R(0, s), py = R(0, s), l = R(.1, .4) * s, w = R(6, 20) * u, g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, C([60, 54, 46], R(.08, .18))); g.addColorStop(1, C([60, 54, 46], 0)); x.fillStyle = g; x.fillRect(px, py, w, l); if (py + l > s) { const g2 = x.createLinearGradient(0, py - s, 0, py - s + l); g2.addColorStop(0, C([60, 54, 46], .12)); g2.addColorStop(1, C([60, 54, 46], 0)); x.fillStyle = g2; x.fillRect(px, py - s, w, l); } }
  for (let i = 0; i < 70; i++) { const cx = R(0, s), cy = R(0, s), col = r() < .5 ? [156, 158, 128] : r() < .5 ? [214, 168, 80] : [226, 224, 212]; for (let q = 0; q < 7; q++) { x.fillStyle = C(col, R(.25, .5)); x.beginPath(); x.arc(cx + R(-12, 12) * u, cy + R(-9, 9) * u, R(1.6, 4.5) * u, 0, 6.3); x.fill(); } }
  T.speck(s * s * .04, [[70, 64, 56], [200, 192, 176]], .12, .35, .8, 2.2); }
/* herbe sèche : terre, touffes de brins (verts, jaunes, paille), petites fleurs, cailloux */
function pvGrass(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#a89878'; x.fillRect(0, 0, s, s); T.blot(30, [140, 124, 94], .2, .4, 40, 140); T.blot(30, [196, 184, 146], .15, .3, 30, 120); T.speck(s * s * .03, [[110, 96, 72], [206, 194, 164]], .2, .5, 1, 3);
  const PAL = [[150, 164, 96], [168, 176, 104], [188, 186, 118], [206, 192, 140], [220, 206, 162], [130, 148, 84]];
  for (let i = 0, nC = 900 * u * u * 1.6; i < nC; i++) { const cx = R(0, s), cy = R(0, s), n = (R(14, 34)) | 0, dry = r() < .35;
    for (let q = 0; q < n; q++) { const px = cx + R(-7, 7) * u, py = cy + R(-5, 5) * u, L = R(10, 30) * u, a = -Math.PI / 2 + R(-.9, .9), ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L * .55, c = PAL[dry ? 3 + ((r() * 3) | 0) : (r() * 4) | 0], v = R(-14, 14);
      for (const [ox, oy] of T.off(px, py, L)) { x.strokeStyle = C([c[0] + v, c[1] + v, c[2] + v * .6], R(.75, 1)); x.lineWidth = R(1, 2.2) * u; x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + (ex - px) * .3 + R(-3, 3) * u, py + oy + (ey - py) * .7, ex + ox, ey + oy); x.stroke(); } } }
  for (let i = 0; i < 900 * u * u * 4; i++) { const px = R(0, s), py = R(0, s), c = r() < .5 ? [230, 220, 120] : r() < .5 ? [240, 238, 226] : [186, 150, 210]; x.fillStyle = C(c, R(.6, .9)); x.beginPath(); x.arc(px, py, R(1.2, 2.4) * u, 0, 6.3); x.fill(); }
  for (let i = 0; i < 160; i++) { const px = R(0, s), py = R(0, s), rr = R(2, 6) * u, v = R(-20, 20); x.fillStyle = C([40, 34, 26], .4); x.beginPath(); x.ellipse(px + u, py + u * 1.5, rr, rr * .7, 0, 0, 6.3); x.fill(); x.fillStyle = C([204 + v, 196 + v, 180 + v], 1); x.beginPath(); x.ellipse(px, py, rr, rr * .7, R(0, 3), 0, 6.3); x.fill(); } }
/* terre travaillée des terrasses : mottes, cailloux, fentes de sécheresse, brins de paille */
function pvSoil(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#bba68c'; x.fillRect(0, 0, s, s); T.blot(40, [150, 128, 104], .2, .4, 30, 120); T.blot(30, [214, 196, 168], .15, .3, 30, 110); T.speck(s * s * .05, [[120, 100, 80], [222, 206, 180]], .2, .5, 1, 3);
  for (let i = 0; i < 9 * u * u * 900; i++) { const px = R(0, s), py = R(0, s), rr = R(3, 11) * u, v = R(-18, 14); x.fillStyle = C([60, 44, 30], .35); x.beginPath(); x.ellipse(px + rr * .3, py + rr * .4, rr, rr * .75, 0, 0, 6.3); x.fill(); x.fillStyle = C([196 + v, 174 + v, 146 + v], 1); x.beginPath(); x.ellipse(px, py, rr, rr * .72, R(0, 3), 0, 6.3); x.fill(); x.fillStyle = C([232, 216, 190], .35); x.beginPath(); x.ellipse(px - rr * .25, py - rr * .25, rr * .45, rr * .3, 0, 0, 6.3); x.fill(); }
  for (let i = 0; i < 700 * u * u; i++) { const px = R(0, s), py = R(0, s), rr = R(2, 7) * u, v = R(-24, 20); x.fillStyle = C([50, 40, 30], .45); x.beginPath(); x.ellipse(px + u, py + 1.5 * u, rr, rr * .7, 0, 0, 6.3); x.fill(); x.fillStyle = C([214 + v, 208 + v, 194 + v], 1); x.beginPath(); x.ellipse(px, py, rr, rr * .7, R(0, 3), 0, 6.3); x.fill(); x.fillStyle = C([246, 242, 232], .4); x.fillRect(px - rr * .4, py - rr * .5, rr * .6, u); }
  for (let i = 0; i < 26; i++) T.walk(R(0, s), R(0, s), (R(5, 14)) | 0, R(5, 10), R(0, 6.3), .9, [62, 46, 32], R(.4, .6), R(1, 1.8), null);
  for (let i = 0; i < 260 * u * u; i++) { const px = R(0, s), py = R(0, s), a = R(0, 3.14), L = R(6, 16) * u; x.strokeStyle = C([214, 196, 140], R(.5, .8)); x.lineWidth = R(.8, 1.4) * u; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); } }
/* gravier des allées et de la route : petits cailloux serrés, ombre entre eux */
function pvGravel(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#a89a84'; x.fillRect(0, 0, s, s); T.speck(s * s * .04, [[96, 86, 72], [176, 164, 144]], .3, .6, 1, 3);
  for (let i = 0; i < 7000 * u * u; i++) { const px = R(0, s), py = R(0, s), rr = R(2.4, 7) * u, v = R(-26, 26), f = r(), c = f < .4 ? [222 + v, 214 + v, 196 + v] : f < .7 ? [200 + v, 186 + v, 160 + v] : [178 + v, 174 + v, 166 + v];
    x.fillStyle = C([40, 34, 26], .4); x.beginPath(); x.ellipse(px + u, py + 1.4 * u, rr, rr * .75, 0, 0, 6.3); x.fill(); x.fillStyle = C(c, 1); x.beginPath(); x.ellipse(px, py, rr, rr * R(.55, .9), R(0, 3), 0, 6.3); x.fill(); x.fillStyle = C([248, 244, 232], .35); x.beginPath(); x.ellipse(px - rr * .3, py - rr * .3, rr * .4, rr * .25, 0, 0, 6.3); x.fill(); }
  T.blot(20, [60, 50, 38], .08, .18, 40, 140); }
/* enduit à la chaux : taloché, taches d'eau, fissures fines ramifiées, éclats où la pierre paraît, salissures du haut */
function pvPlaster(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#e2d3b4'; x.fillRect(0, 0, s, s); T.blot(46, [246, 238, 218], .1, .22, 60, 220); T.blot(40, [196, 180, 148], .08, .18, 50, 200);
  for (let i = 0; i < 160; i++) { const cx = R(0, s), cy = R(0, s), rr = R(40, 140) * u, a0 = R(0, 6.3); x.strokeStyle = C(r() < .5 ? [250, 244, 228] : [190, 174, 142], R(.05, .1)); x.lineWidth = R(6, 16) * u; x.beginPath(); x.arc(cx, cy, rr, a0, a0 + R(.6, 1.6)); x.stroke(); }
  T.speck(s * s * .06, [[160, 146, 118], [250, 244, 230], [186, 170, 140]], .15, .4, .8, 2.2);
  for (let i = 0; i < 6; i++) { const cx = R(0, s), cy = R(0, s), rr = R(40, 110) * u; for (const [ox, oy] of T.off(cx, cy, rr)) { const g = x.createRadialGradient(cx + ox, cy + oy, rr * .2, cx + ox, cy + oy, rr); g.addColorStop(0, C([200, 176, 120], .07)); g.addColorStop(.85, C([170, 140, 90], .08)); g.addColorStop(1, C([170, 140, 90], 0)); x.fillStyle = g; x.beginPath(); x.ellipse(cx + ox, cy + oy, rr, rr * R(.6, 1.2), 0, 0, 6.3); x.fill(); } }
  for (let i = 0; i < 8; i++) { const x0 = R(0, s), y0 = R(0, s); T.walk(x0, y0, (R(10, 26)) | 0, R(5, 11), R(0, 6.3), .7, [92, 78, 58], R(.45, .7), R(.9, 1.5), [252, 246, 232]); if (r() < .7) T.walk(x0 + R(-20, 20) * u, y0 + R(-20, 20) * u, (R(4, 10)) | 0, R(4, 8), R(0, 6.3), .9, [92, 78, 58], .45, .9, null); }
  for (let i = 0; i < 4; i++) { const cx = R(0, s), cy = R(0, s), rx = R(26, 60) * u, ry = R(18, 40) * u; for (const [ox, oy] of T.off(cx, cy, rx)) { x.save(); x.beginPath(); for (let q = 0; q < 10; q++) { const a = q / 10 * 6.283, k = R(.7, 1.15); (q ? x.lineTo : x.moveTo).call(x, cx + ox + Math.cos(a) * rx * k, cy + oy + Math.sin(a) * ry * k); } x.closePath(); x.fillStyle = C([150, 132, 104], 1); x.fill(); x.clip();
      for (let q = 0; q < 14; q++) { const px = cx + ox + R(-rx, rx), py = cy + oy + R(-ry, ry), v = R(-20, 20); x.fillStyle = C([168 + v, 152 + v, 122 + v], 1); x.beginPath(); x.ellipse(px, py, R(6, 16) * u, R(4, 9) * u, 0, 0, 6.3); x.fill(); } x.restore(); x.strokeStyle = C([110, 94, 70], .6); x.lineWidth = 2 * u; x.stroke(); } }
  for (let i = 0; i < 46; i++) { const px = R(0, s), l = R(.1, .45) * s, py = R(0, s), g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, C([120, 104, 78], R(.05, .12))); g.addColorStop(1, C([120, 104, 78], 0)); x.fillStyle = g; x.fillRect(px, py, R(2, 9) * u, l); } }
/* bois : planches et poutres, fil ondulé, nœuds, fentes, joints sombres entre planches */
function pvWood(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  let y = 0; while (y < s - 2) { let h = R(.1, .17) * s; if (s - y < h * 1.4) h = s - y; const v = R(-18, 14), b = [139 + v, 106 + v * .9, 72 + v * .7];
    x.fillStyle = C(b, 1); x.fillRect(0, y, s, h); const ph = R(0, 6.3), fr = R(1, 3);
    for (let q = 0; q < h / (3 * u); q++) { const yy = y + R(0, h), a = R(2, 6) * u, tone = r() < .5 ? [b[0] - 34, b[1] - 30, b[2] - 24] : [b[0] + 18, b[1] + 14, b[2] + 10]; x.strokeStyle = C(tone, R(.12, .34)); x.lineWidth = R(.8, 2) * u; x.beginPath(); for (let px = 0; px <= s; px += 10 * u) { const py = yy + Math.sin(px / s * 6.283 * fr + ph + yy * .02) * a + Math.sin(px / s * 6.283 * 7 + q) * a * .2; px ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    for (let k = 0, nk = (R(0, 2.6)) | 0; k < nk; k++) { const kx = R(0, s), ky = y + R(.25, .75) * h, kr = R(4, 11) * u; for (let q = 5; q >= 0; q--) { x.strokeStyle = C([b[0] - 50, b[1] - 44, b[2] - 34], .25 + q * .06); x.lineWidth = 1.2 * u; x.beginPath(); x.ellipse(kx, ky, kr * (1 + q * .8) * 1.8, kr * (1 + q * .5) * .55, 0, 0, 6.3); x.stroke(); } x.fillStyle = C([b[0] - 62, b[1] - 54, b[2] - 40], .9); x.beginPath(); x.ellipse(kx, ky, kr, kr * .6, 0, 0, 6.3); x.fill(); }
    if (r() < .5) { const cx = R(0, s), cy = y + R(.2, .8) * h; x.strokeStyle = C([40, 28, 18], .7); x.lineWidth = 1.4 * u; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + R(40, 160) * u, cy + R(-3, 3) * u); x.stroke(); }
    for (const ex of [R(0, s * .05), R(s * .5, s * .55)]) for (const ny of [.3, .7]) { x.fillStyle = C([36, 30, 26], .8); x.beginPath(); x.arc(ex + 14 * u, y + h * ny, 2.4 * u, 0, 6.3); x.fill(); }
    x.fillStyle = C([30, 22, 14], .75); x.fillRect(0, y, s, 2.2 * u); x.fillStyle = C([200, 170, 130], .22); x.fillRect(0, y + 2.2 * u, s, 1.4 * u); y += h; }
  T.blot(24, [60, 44, 30], .08, .16, 30, 120); T.blot(18, [190, 160, 120], .05, .12, 30, 120); T.speck(s * s * .02, [[60, 44, 30], [190, 160, 120]], .1, .3, .8, 2); }
/* tuile de terre cuite : marbrures, suie, lichens jaunes et gris, fines fêlures */
function pvTile(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#b4613d'; x.fillRect(0, 0, s, s); T.blot(70, [200, 120, 76], .15, .35, 20, 90); T.blot(60, [140, 70, 44], .15, .35, 20, 80); T.blot(30, [90, 62, 48], .08, .2, 30, 100);
  T.speck(s * s * .05, [[120, 60, 36], [216, 146, 104], [90, 50, 34]], .2, .5, .8, 2.4);
  for (let i = 0; i < 120; i++) { const cx = R(0, s), cy = R(0, s), col = r() < .5 ? [206, 190, 110] : r() < .6 ? [190, 188, 172] : [70, 66, 58]; for (let q = 0; q < 7; q++) { x.fillStyle = C(col, R(.3, .6)); x.beginPath(); x.arc(cx + R(-10, 10) * u, cy + R(-8, 8) * u, R(1.6, 4.4) * u, 0, 6.3); x.fill(); } }
  for (let i = 0; i < 18; i++) T.walk(R(0, s), R(0, s), (R(4, 10)) | 0, R(4, 9), R(0, 6.3), .8, [80, 40, 26], .5, 1, null); }
/* pavés de rivière : galets bombés, joints de terre, brins d'herbe dans les joints */
function pvCobble(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#958670'; x.fillRect(0, 0, s, s); T.speck(s * s * .06, [[96, 86, 70], [176, 164, 140]], .3, .6, 1, 3);
  const n = 11; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const cx = (i + .5 + (j & 1) * .5 + R(-.1, .1)) / n * s, cy = (j + .5 + R(-.08, .08)) / n * s, rx = R(.5, .57) * s / n, ry = R(.46, .53) * s / n, v = R(-24, 18), f = r(), b = [150 + v + (f < .3 ? 10 : 0), 140 + v, 122 + v + (f < .3 ? -8 : f < .5 ? 6 : 0)], ph = R(0, 6.3), pts = [];
    for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283 + ph, k = R(.82, 1.06); pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]); }
    const path = () => { x.beginPath(); pts.forEach(([px, py], q) => (q ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); };
    for (const [ox, oy] of T.off(cx, cy, rx * 1.1)) { x.save(); x.translate(cx + ox + 1.5 * u, cy + oy + 2 * u); path(); x.fillStyle = C([70, 60, 46], .35); x.fill(); x.restore();
      x.save(); x.translate(cx + ox, cy + oy); path(); const g = x.createRadialGradient(-rx * .3, -ry * .35, rx * .1, 0, 0, rx * 1.05); g.addColorStop(0, C([b[0] + 16, b[1] + 16, b[2] + 14], 1)); g.addColorStop(.7, C(b, 1)); g.addColorStop(1, C([b[0] - 22, b[1] - 22, b[2] - 20], 1)); x.fillStyle = g; x.fill();
      x.clip(); for (let q = 0; q < 40; q++) { x.fillStyle = r() < .5 ? C([90, 80, 66], R(.15, .35)) : C([214, 204, 184], R(.12, .3)); const z = R(.8, 2.2) * u; x.fillRect(R(-rx, rx), R(-ry, ry), z, z); } x.restore(); } }
  T.speck(s * s * .015, [[60, 50, 40], [200, 190, 170]], .15, .35, .8, 2);
  for (let i = 0; i < 400 * u * u; i++) { const px = R(0, s), py = R(0, s), L = R(5, 12) * u, a = -1.57 + R(-.8, .8); x.strokeStyle = C([96, 112, 56], R(.5, .9)); x.lineWidth = R(.8, 1.6) * u; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L * .6); x.stroke(); } }
/* eau de la citerne : vert-bleu sombre, rides concentriques et ondes croisées (lues par la carte de normales) */
function pvWater(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#1c3a3c'; x.fillRect(0, 0, s, s); T.blot(30, [36, 74, 72], .2, .4, 60, 200); T.blot(20, [12, 28, 30], .2, .4, 60, 200);
  for (let i = 0; i < 900; i++) { const px = R(0, s), py = R(0, s), L = R(30, 120) * u, a = R(-.2, .2); x.strokeStyle = C(r() < .5 ? [70, 120, 116] : [10, 24, 26], R(.15, .35)); x.lineWidth = R(1.5, 4) * u; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + L * .5, py + R(-6, 6) * u, px + L * Math.cos(a), py + L * Math.sin(a)); x.stroke(); }
  for (let i = 0; i < 9; i++) { const cx = R(0, s), cy = R(0, s); for (let q = 1; q < 7; q++) for (const [ox, oy] of T.off(cx, cy, q * 22 * u)) { x.strokeStyle = C([90, 140, 134], .22 - q * .025); x.lineWidth = 2.4 * u; x.beginPath(); x.ellipse(cx + ox, cy + oy, q * 22 * u, q * 18 * u, 0, 0, 6.3); x.stroke(); } } }
/* lavande : feuillage gris-vert (sauge) en tiges serrées, quelques épis lilas passés (le gros du violet vient des épis en relief et de la teinte du dessus) ; carreau de 67 cm */
function pvLav(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T, k2 = u * u * 4;
  x.fillStyle = '#80857a'; x.fillRect(0, 0, s, s); T.speck(s * s * .05, [[104, 112, 94], [156, 160, 146], [70, 76, 64]], .3, .6, 1, 3);
  T.speck(s * s * .03, [[44, 50, 38], [58, 64, 50]], .45, .8, 2, 6);
  for (let i = 0; i < 3000 * k2; i++) { const px = R(0, s), py = R(0, s), L = R(30, 80) * u; x.strokeStyle = C(r() < .5 ? [170, 178, 152] : [92, 102, 82], R(.5, .85)); x.lineWidth = R(1.2, 2.6) * u; x.beginPath(); x.moveTo(px, py); x.lineTo(px + R(-5, 5) * u, py - L); x.stroke(); }
  const PAL = [[142, 124, 195], [122, 106, 168], [158, 142, 202], [132, 118, 176]];
  for (let i = 0, n = 520 * k2; i < n; i++) { const px = R(0, s), py = R(0, s), c = PAL[(r() * PAL.length) | 0], w = R(3, 5) * u, m = 4 + ((r() * 3) | 0);
    for (let q = 0; q < m; q++) { const fy = py - q * w * 1.3, v = R(-14, 14); for (const [ox, oy] of T.off(px, fy, w * 2)) { x.fillStyle = C([c[0] * .55, c[1] * .55, c[2] * .6], .7); x.beginPath(); x.ellipse(px + ox + .7 * u, fy + oy + 1 * u, w, w * .7, 0, 0, 6.3); x.fill();
      x.fillStyle = C([c[0] + v, c[1] + v, c[2] + v], 1); x.beginPath(); x.ellipse(px + ox, fy + oy, w * .85, w * .6, 0, 0, 6.3); x.fill(); } } } }
/* roche : par-dessus les plaques, fissures presque verticales qui recoupent les bancs, lichens gris-vert, ocres et blanchâtres */
function pvRock2(x, s, r) { pvRock(x, s, r); const T = pvPaint(x, s, r), { u, R, C } = T;
  for (let i = 0; i < 22; i++) { let px = R(0, s), py = R(0, s); const L = R(80, 240) * u, n = 7; x.strokeStyle = C([46, 42, 36], R(.25, .45)); x.lineWidth = R(1.2, 2.4) * u; x.beginPath(); x.moveTo(px, py); for (let q = 0; q < n; q++) { px += R(-9, 9) * u; py += L / n; x.lineTo(px, py); } x.stroke(); }
  for (let i = 0; i < 90; i++) { const cx = R(0, s), cy = R(0, s), c = r() < .65 ? [120, 132, 98] : [164, 146, 96]; for (let q = 0; q < 9; q++) { const px = cx + R(-14, 14) * u, py = cy + R(-9, 9) * u, rad = R(1.5, 4.5) * u; for (const [ox, oy] of T.off(px, py, rad)) { x.fillStyle = C(c, R(.3, .55)); x.beginPath(); x.ellipse(px + ox, py + oy, rad, rad * R(.6, 1), R(0, 3), 0, 6.3); x.fill(); } } } }
/* raisin noir : grains serrés en quinconce, pruine claire, reflet ; carreau de 40 cm */
function pvGrape(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T;
  x.fillStyle = '#1e1226'; x.fillRect(0, 0, s, s); const d = 36 * u, nx = Math.max(2, Math.round(s / d)), ny = Math.max(2, 2 * Math.round(s / (d * .87) / 2));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const cx = (i + .5 + (j & 1) * .5) * s / nx + R(-3, 3) * u, cy = (j + .5) * s / ny + R(-3, 3) * u, rr = R(16, 20) * u, v = R(-14, 14), b = [74 + v, 42 + v * .6, 100 + v];
    for (const [ox, oy] of T.off(cx, cy, rr)) { const g = x.createRadialGradient(cx + ox - rr * .35, cy + oy - rr * .4, rr * .1, cx + ox, cy + oy, rr); g.addColorStop(0, C([b[0] + 64, b[1] + 56, b[2] + 66], 1)); g.addColorStop(.5, C(b, 1)); g.addColorStop(1, C([b[0] * .4, b[1] * .4, b[2] * .45], 1));
      x.fillStyle = g; x.beginPath(); x.arc(cx + ox, cy + oy, rr, 0, 6.3); x.fill(); x.fillStyle = C([206, 196, 226], .32); x.beginPath(); x.arc(cx + ox - rr * .3, cy + oy - rr * .35, rr * .24, 0, 6.3); x.fill(); } } }
/* feuillage de vigne : feuilles à cinq lobes qui se chevauchent (verts variés, nervures claires, ombre portée entre elles) ; carreau de 70 cm */
function pvVine(x, s, r) { const T = pvPaint(x, s, r), { u, R, C } = T, k2 = u * u * 4;
  x.fillStyle = '#1c2614'; x.fillRect(0, 0, s, s); T.speck(s * s * .03, [[40, 54, 26], [16, 22, 10]], .4, .7, 1, 3);
  const PAL = [[86, 116, 46], [104, 134, 54], [72, 100, 40], [120, 146, 62], [94, 120, 44], [132, 140, 60], [110, 128, 50]];
  for (let i = 0, n = 520 * k2; i < n; i++) { const cx = R(0, s), cy = R(0, s), rr = R(22, 40) * u, a = R(0, 6.28), c = PAL[(r() * PAL.length) | 0], v = R(-12, 12);
    const leaf = () => { x.beginPath(); for (let q = 0; q <= 40; q++) { const t = q / 40 * 6.283, rad = rr * (1 + .28 * Math.cos(t * 5)) * (t > 2.75 && t < 3.55 ? .55 : 1), px = Math.sin(t) * rad, py = -Math.cos(t) * rad; if (q) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); };
    for (const [ox, oy] of T.off(cx, cy, rr * 1.3)) { x.save(); x.translate(cx + ox + 2 * u, cy + oy + 3 * u); x.rotate(a); leaf(); x.fillStyle = C([6, 10, 4], .55); x.fill(); x.restore();
      x.save(); x.translate(cx + ox, cy + oy); x.rotate(a); leaf(); const g = x.createLinearGradient(-rr, -rr, rr, rr); g.addColorStop(0, C([c[0] + 28 + v, c[1] + 28 + v, c[2] + 14], 1)); g.addColorStop(1, C([c[0] - 22 + v, c[1] - 22 + v, c[2] - 12], 1)); x.fillStyle = g; x.fill();
      x.strokeStyle = C([c[0] + 54, c[1] + 54, c[2] + 30], .45); x.lineWidth = 1.3 * u; for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; x.beginPath(); x.moveTo(0, rr * .3); x.lineTo(Math.sin(t) * rr * .85, -Math.cos(t) * rr * .85); x.stroke(); } x.restore(); } } }
const PVT = {
  ar_pvashlar: { p: pvAshlar, big: 1, base: '#c9b48e', rough: .9, nrm: 2.4, z: -1, seed: 'ashlar' },
  ar_pvrubble: { p: pvRubble, big: 0, base: '#7b6f5c', rough: .97, nrm: 2.6, z: -.5, seed: 'rubble' },
  ar_pvstonewall: { tex: 'ar_pvrubble', rough: .97 },
  ar_pvrock: { p: pvRock2, big: 1, base: '#77726a', rough: .96, nrm: 3, z: 0, seed: 'rock' },
  ar_pvgrass: { p: pvGrass, big: 1, base: '#7d6c50', rough: 1, nrm: 1.8, z: 0, seed: 'grass' },
  ar_pvsoil: { p: pvSoil, big: 1, base: '#9a7a5a', rough: 1, nrm: 2.4, z: 0, seed: 'soil' },
  ar_pvgravel: { p: pvGravel, big: 0, base: '#a89a84', rough: 1, nrm: 2.8, z: 0, seed: 'gravel' },
  ar_pvplaster: { p: pvPlaster, big: 1, base: '#e2d3b4', rough: .94, nrm: 1.2, z: 0, seed: 'plaster' },
  ar_pvwood: { p: pvWood, big: 1, base: '#8b6b48', rough: .84, nrm: 1.4, z: -.75, seed: 'wood' },
  ar_pvtile: { p: pvTile, big: 0, base: '#b4613d', rough: .82, nrm: 1.4, z: -.5, seed: 'tile' },
  ar_pvcobble: { p: pvCobble, big: 0, base: '#958670', rough: .95, nrm: 1.1, z: -.5, seed: 'cobble' },
  ar_pvlav: { p: pvLav, big: 0, base: '#80857a', rough: .95, nrm: 3.4, z: 0, seed: 'lav', rep: 3 },
  ar_pvgrape: { p: pvGrape, big: 0, base: '#3a2448', rough: .45, nrm: 2.4, z: 0, seed: 'grape', rep: 5 },
  ar_pvvine: { p: pvVine, big: 0, base: '#4a5e2c', rough: .8, nrm: 2.6, z: 0, seed: 'vine', rep: 1.4 },
  ar_pvwater: { p: pvWater, big: 0, base: '#1c3a3c', rough: .3, nrm: 1.6, z: 0, seed: 'water', envI: .2 },
};
/* mémoire des textures ajoutées (octets, mipmaps compris) : lue par les relevés */
export const PV_TEX = { bytes: 0, n: 0, div: PV_Q.div };
const PVTX = new Map();
function pvTex(k, H) { let T = PVTX.get(k); if (T) return T; const d = PVT[k], s = pvSize(d.big), ns = Math.max(64, s / 2), nc = document.createElement('canvas'); nc.width = nc.height = ns;
  const nt = new THREE.CanvasTexture(nc); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.anisotropy = 4;
  const map = H.tex(d.base, (x, sz) => { const r = RS('pvtex:' + d.seed); d.p(x, sz, r);
    /* normales à demi-résolution tirées de la luminance (joints sombres = creux) */
    const y = nc.getContext('2d', { willReadFrequently: true }); y.imageSmoothingEnabled = true; y.drawImage(x.canvas, 0, 0, ns, ns); const src = y.getImageData(0, 0, ns, ns).data, im = y.createImageData(ns, ns), D = im.data, q = d.nrm / 255 * (ns / 512), L = i => src[i * 4] * .4 + src[i * 4 + 1] * .45 + src[i * 4 + 2] * .15;
    for (let j = 0; j < ns; j++) { const r0 = j * ns, ru = ((j + 1) % ns) * ns, rd = ((j + ns - 1) % ns) * ns; for (let i = 0; i < ns; i++) { const dx = (L(r0 + (i + 1) % ns) - L(r0 + (i + ns - 1) % ns)) * q, dy = (L(ru + i) - L(rd + i)) * q, l = Math.sqrt(dx * dx + dy * dy + 1), o = (r0 + i) * 4; D[o] = (-dx / l + 1) * 127.5; D[o + 1] = (dy / l + 1) * 127.5; D[o + 2] = (1 / l + 1) * 127.5; D[o + 3] = 255; } }
    y.putImageData(im, 0, 0); nt.needsUpdate = true; }, s);
  if (d.rep) { map.repeat.set(d.rep, d.rep); nt.repeat.set(d.rep, d.rep); }
  T = { map, nrm: nt }; PVTX.set(k, T); PV_TEX.bytes += Math.round((s * s + ns * ns) * 4 * 4 / 3); PV_TEX.n += 2; return T; }
export function pvMats(k, H) {
  const d = k.startsWith('ar_pv') ? PVT[k] : null; if (!d) return archMaterial(k, H);
  const T = pvTex(d.tex || k, H), src = PVT[d.tex || k], m = new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.nrm, roughness: d.rough, metalness: 0, vertexColors: true });
  const z = d.z ?? src.z; if (z) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = z; }
  H.hook(m); m.userData.envI = d.envI ?? src.envI ?? 1; m.name = k; return m;
}

/* coucher de soleil de début d'été : soleil bas et orangé à l'ouest-sud-ouest juste au-dessus des collines, ombres longues, ciel bleu profond en haut
   qui vire à l'orange au ras de l'horizon, brume légère rosée (moins de voile beige), ombres un peu bleutées (ciel), lumière chaude dans l'axe du soleil */
export const PIERREVIVE_ENV = {
  pierrevive: { as: 'valley', gt: 'desert', sky: [[0, '#1f3e70'], [.18, '#34598e'], [.3, '#5f81ad'], [.4, '#a2b2c6'], [.445, '#dcb28e'], [.472, '#ef9a58'], [.495, '#f7ae62'], [.51, '#d98a52'], [.53, '#8a6450'], [.6, '#5a4638'], [1, '#3a3028']], halo: '255,168,92', clouds: 110, cloudDark: '112,90,112', cloudLight: '255,190,140', sun: [-68, 14.5, 26], sunCol: 0xffa75e, sunI: 3.2, hemi: [0x93a6c8, 0x6e4e38, .74], fog: [0xb09a98, .0023], exp: .7, envI: .5, ground: '#86725a', gsurf: 'dirt', part: { n: 110, col: 0xffc890, size: .03, op: .38, mode: 'dust' } },
};

/** Horizon : collines sèches en gradins, crêtes calcaires, hameaux et pins épars ; ajouté sous le nom de l'ambiance sans écraser un thème existant. */
export const PIERREVIVE_HORIZON = { seed: 97, roll: 2.2, mid: '#8c7d5a', far: '#a8987a', rock: '#8e785a', haze: 1400, ridges: [{ at: 150, w: 70, h: 13, f: .012 }, { at: 420, w: 130, h: 36, f: .0066 }, { at: 880, w: 230, h: 70, f: .0034, ridge: 1 }], built: { style: 'pine', n: 110, from: 40, to: 300, h: [5, 10], houses: 10 }, dress: { scrub: 70, rock: 30, wall: 14, pole: 6 } };

/** Branche la carte sur maps.js (import dynamique depuis main.js : un échec ne touche pas les autres cartes). list=false : tests sans entrée de menu. */
export function install(M, list = true) {
  import('./map-horizon.js?v=rc10.19').then(h => { if (h.HORIZON_THEMES && !h.HORIZON_THEMES.pierrevive) h.HORIZON_THEMES.pierrevive = PIERREVIVE_HORIZON; }).catch(() => { });
  const REG = { id: 'pierrevive', build: () => buildPierrevive(M.Kit), steps: () => { M.registerMap(REG); return pierreviveSteps(M.Kit); }, env: PIERREVIVE_ENV, mats: pvMats, meta: list ? { id: 'pierrevive', name: 'Pierrevive', desc: 'Abbaye fortifiée sur un éperon au-dessus d’une gorge, tenue par l’armée : porte et basse-cour, cloître, église et clocher, réfectoire-hôpital, crypte, citerne, cellier et galerie de la poterne, terrasses de vigne et de lavande.', env: 'pierrevive' } : null };
  /* fabrique de matériaux : les clés ar_pv… sont peintes ici, toutes les autres vont au kit ; réenregistrée au chargement de la carte (une carte installée après celle-ci ne la remplace pas pendant que Pierrevive se construit) */
  M.registerMap(REG);
}
