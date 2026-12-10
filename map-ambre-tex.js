/* FRONT ZÉRO : matériaux propres à Ambre (oasis fortifiée de terre crue). Carte originale.
   Clés « ar_am… » : la fabrique les peint ici, toutes les autres clés « ar_ » vont au kit (archMaterial) sans changement.
   Mêmes programmes que les matériaux du kit (aucun shader de plus) :
     - couleur + normales + couleurs de sommets (sable, enduit, brique crue, bois, palmier, roche, sol, pavés, natte, toile) ;
     - couleur + test alpha + couleurs de sommets, sans normales (palmes, filet de camouflage) : même programme que ar_leaf.
   Taille selon la qualité : 1024 / 512 en q0-q1, moitié en q2-q3, quart en q4 (et moitié sur une machine à 4 Go ou moins) ; normales à mi-taille.
   Chaque texture est peinte en une tâche différée (phase « tex » du chargement), pixel par pixel sur des bruits périodiques : raccord exact. */
import * as THREE from 'three';
import { archMaterial } from './map-arch.js?v=rc10.19';

const AM_Q = (() => { let q = 0; try { q = parseInt(localStorage.getItem('frontzero.q')) || 0; } catch { /* stockage fermé */ }
  let m = 1; try { if (typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 4) m = 2; } catch { /* inconnu */ }
  return { q, div: Math.max(m, q >= 4 ? 4 : q >= 2 ? 2 : 1) }; })();
const amSize = big => Math.max(128, (big ? 1024 : 512) / AM_Q.div);
const HAS_IMG = typeof ImageData !== 'undefined';      // sous Node (outils d'audit) : pas de peinture, juste les objets

/* suite aléatoire par nom (FNV-1a + mulberry32) */
const RS = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } let t = h >>> 0; return () => { t = t + 0x6D2B79F5 | 0; let q = Math.imul(t ^ t >>> 15, 1 | t); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };
const sm = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/* bruit de valeur périodique (période P sur [0,1)) */
function pn(P, r) { const g = new Float32Array(P * P); for (let i = 0; i < P * P; i++) g[i] = r();
  return (u, v) => { const X = (u - Math.floor(u)) * P, Y = (v - Math.floor(v)) * P, a = Math.floor(X), b = Math.floor(Y), f = X - a, h = Y - b, p = f * f * (3 - 2 * f), q = h * h * (3 - 2 * h), i0 = a % P, j0 = b % P, i1 = (i0 + 1) % P, j1 = (j0 + 1) % P;
    return (g[j0 * P + i0] * (1 - p) + g[j0 * P + i1] * p) * (1 - q) + (g[j1 * P + i0] * (1 - p) + g[j1 * P + i1] * p) * q; }; }
/* cellules de Voronoï périodiques : distance au bord (craquelures) */
function vor(P, r) { const pts = []; for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) pts.push([(i + .15 + .7 * r()) / P, (j + .15 + .7 * r()) / P, r()]);
  return (u, v) => { const ci = Math.floor(u * P), cj = Math.floor(v * P); let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = ((ci + a) % P + P) % P, jj = ((cj + b) % P + P) % P, p = pts[jj * P + ii], px = p[0] + Math.floor((ci + a) / P) - (ci + a < 0 ? 0 : 0), dx0 = u - (p[0] + (ci + a - ii) / P), dy0 = v - (p[1] + (cj + b - jj) / P), d = dx0 * dx0 + dy0 * dy0; void px; if (d < d1) { d2 = d1; d1 = d; id = p[2]; } else if (d < d2) d2 = d; }
    return [Math.sqrt(d2) - Math.sqrt(d1), id]; }; }

/* ---------- peintres : remplissent C (couleur sRGB 0..255, RGBA) et Hh (relief 0..1) sur une toile s×s ---------- */
const PAINT = {
  /* sable : rides de vent nettes et asymétriques (dos doux, front raide), rides qui bifurquent, grains lourds sombres dans les creux,
     grains clairs (paillettes) rares, crêtes plus claires, creux plus chauds */
  *sand(s, C, Hh, r) {
    const w1 = pn(3, r), w2 = pn(7, r), w3 = pn(4, r), am = pn(5, r), g1 = pn(64, r), K = 34;
    const prof = t => (t < .7 ? sm(t / .7) : 1 - sm((t - .7) / .3));
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s; for (let i = 0; i < s; i++) { const u = i / s, a = w1(u, v), b = w2(u, v);
      const ph1 = K * v + 2.4 * (a - .5) + .9 * (b - .5) + .35 * Math.sin(6.2832 * (2 * u + a)), ph2 = (K + 3) * v + 2 * u + 2.1 * (b - .5);
      const m = sm((w3(u, v) - .42) / .16), h1 = prof(ph1 - Math.floor(ph1)), h2 = prof(ph2 - Math.floor(ph2)), A = .55 + .45 * am(u, v), h = (h1 * (1 - m) + h2 * m) * A;
      const n = r(), gr = g1(u, v), o = (j * s + i) * 4; Hh[j * s + i] = h + .06 * (n - .5) + .05 * gr;
      let R = 207 + 22 * (h - .5) + 14 * (gr - .5), G = 152 + 19 * (h - .5) + 11 * (gr - .5), B = 95 + 14 * (h - .5) + 8 * (gr - .5);
      const dark = (1 - h) * (1 - h) * .16; if (n < dark) { R -= 50; G -= 46; B -= 38; } else if (n > .996) { R += 46; G += 44; B += 40; } else { const q = (r() - .5) * 14; R += q; G += q * .9; B += q * .8; }
      C[o] = R; C[o + 1] = G; C[o + 2] = B; C[o + 3] = 255; } } },
  /* enduit de terre lissé à la main : marbrures, coups de taloche en arcs, brins de paille, petits trous, fines fissures, coulures sous les gargouilles */
  *plaster(s, C, Hh, r) {
    const m1 = pn(3, r), m2 = pn(9, r), m3 = pn(23, r), m4 = pn(60, r);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s; for (let i = 0; i < s; i++) { const u = i / s, a = m1(u, v), b = m2(u, v), c = m3(u, v), d = m4(u, v), o = (j * s + i) * 4, n = r();
      const h = .5 * a + .3 * b + .14 * c + .06 * d; Hh[j * s + i] = .55 * b + .3 * c + .15 * d + .04 * n;
      const t = (h - .5) * 2, q = (n - .5) * 7; C[o] = 186 + 20 * t + q; C[o + 1] = 141 + 17 * t + q * .92; C[o + 2] = 95 + 13 * t + q * .8; C[o + 3] = 255; } }
    /* coups de taloche : arcs plus clairs et plus sombres, lissés à la main */
    for (let k = 0; k < 120; k++) { if (!(k & 15)) yield; const cx = r() * s, cy = r() * s, R0 = (.06 + .14 * r()) * s, a0 = r() * 6.28, da = .6 + 1.2 * r(), w = (.01 + .02 * r()) * s, sg = r() < .5 ? 1 : -1;
      for (let st = 0; st < 60; st++) { const an = a0 + da * st / 60, px = cx + Math.cos(an) * R0, py = cy + Math.sin(an) * R0;
        for (let d = -w; d <= w; d += 1) { const x = Math.round(px + Math.cos(an) * d), y = Math.round(py + Math.sin(an) * d), ii = ((x % s) + s) % s, jj = ((y % s) + s) % s, p = jj * s + ii, f = (1 - Math.abs(d) / w) * .5;
          C[p * 4] += sg * 3 * f; C[p * 4 + 1] += sg * 2.6 * f; C[p * 4 + 2] += sg * 2 * f; Hh[p] += sg * .012 * f; } } }
    /* paille */
    for (let k = 0, n = s * s * .0024; k < n; k++) { const cx = r() * s, cy = r() * s, L = (2 + 7 * r()) * s / 512, an = r() * 3.1416, gold = r() < .7; for (let t = 0; t <= L; t += .5) { const x = Math.round(cx + Math.cos(an) * t), y = Math.round(cy + Math.sin(an) * t), p = (((y % s) + s) % s) * s + (((x % s) + s) % s);
      if (gold) { C[p * 4] = C[p * 4] * .45 + 222 * .55; C[p * 4 + 1] = C[p * 4 + 1] * .45 + 184 * .55; C[p * 4 + 2] = C[p * 4 + 2] * .45 + 112 * .55; Hh[p] += .03; } else { C[p * 4] *= .72; C[p * 4 + 1] *= .7; C[p * 4 + 2] *= .66; Hh[p] -= .02; } } }
    /* petits trous */
    for (let k = 0, n = s * s * .0012; k < n; k++) { const p = Math.floor(r() * s * s), x = p % s, y = (p - x) / s; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = ((y + b) % s) * s + (x + a) % s; C[q * 4] *= .7; C[q * 4 + 1] *= .68; C[q * 4 + 2] *= .66; Hh[q] -= .06; } }
    /* fissures fines */
    for (let k = 0; k < 16; k++) { let x = r() * s, y = r() * s, an = r() * 6.28; for (let st = 0; st < 140 * s / 1024; st++) { an += (r() - .5) * .7; x += Math.cos(an) * 1.6; y += Math.sin(an) * 1.6; const p = (((Math.round(y) % s) + s) % s) * s + (((Math.round(x) % s) + s) % s); C[p * 4] *= .74; C[p * 4 + 1] *= .72; C[p * 4 + 2] *= .7; Hh[p] -= .05; } } },
  /* brique crue : assises de 10 cm, joints de terre épais en creux, arêtes usées, paille */
  *brick(s, C, Hh, r) {
    const rows = 16, bh = s / rows, m1 = pn(5, r), m2 = pn(40, r);
    const off = []; for (let j = 0; j < rows; j++) off.push((j & 1 ? .5 : 0) + (r() - .5) * .12);
    const tone = []; for (let j = 0; j < rows * 4; j++) tone.push((r() - .5) * 26);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const row = Math.floor(j / bh), fy = (j - row * bh) / bh; for (let i = 0; i < s; i++) { const u = i / s, cu = (u * 4 + off[row]) % 4, col = Math.floor((cu + 4) % 4), fx = cu - Math.floor(cu), o = (j * s + i) * 4, n = r();
      const ex = Math.min(fx, 1 - fx) * 4 * (bh * 4 / s), ey = Math.min(fy, 1 - fy); const e = Math.min(ex * 3.2, ey) * 2 + .25 * (m2(u, j / s) - .5);
      const brick = sm((e - .16) / .12), t = tone[(row * 4 + col) % tone.length] + 14 * (m1(u, j / s) - .5) + (n - .5) * 10;
      Hh[j * s + i] = brick * (.8 + .2 * sm(e * 2)) + .04 * n;
      const R = brick ? 160 + t : 0, Rm = 171 + (n - .5) * 8; C[o] = R * brick + Rm * (1 - brick); C[o + 1] = (114 + t * .9) * brick + 133 * (1 - brick); C[o + 2] = (76 + t * .8) * brick + 96 * (1 - brick); C[o + 3] = 255; } }
    for (let k = 0, n = s * s * .002; k < n; k++) { const cx = r() * s, cy = r() * s, L = (2 + 5 * r()) * s / 512, an = r() * 3.14; for (let t = 0; t <= L; t += .5) { const p = ((Math.round(cy + Math.sin(an) * t) % s + s) % s) * s + ((Math.round(cx + Math.cos(an) * t) % s + s) % s); C[p * 4] = C[p * 4] * .5 + 210 * .5; C[p * 4 + 1] = C[p * 4 + 1] * .5 + 172 * .5; C[p * 4 + 2] = C[p * 4 + 2] * .5 + 104 * .5; } } },
  /* bois usé : planches verticales grisées, veines, nœuds, fentes, clous */
  *wood(s, C, Hh, r) {
    const nP = 4, w = s / nP, m1 = pn(4, r), tone = []; for (let k = 0; k < nP; k++) tone.push([(r() - .5) * 30, r() * 6.28, .6 + r() * .8]);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s; for (let i = 0; i < s; i++) { const pk = Math.floor(i / w), fx = (i - pk * w) / w, T = tone[pk], o = (j * s + i) * 4, n = r();
      const grain = Math.sin((fx * 9 + 1.6 * Math.sin(v * 6.2832 * 2 + T[1]) + .4 * Math.sin(v * 6.2832 * 7 + fx * 3)) * T[2] * 6.2832) * .5 + .5, gap = sm(Math.min(fx, 1 - fx) * w / 2.2);
      const t = T[0] + 22 * (grain - .5) + 16 * (m1(i / s, v) - .5) + (n - .5) * 9; Hh[j * s + i] = gap * (.7 + .2 * grain) + .03 * n;
      C[o] = (126 + t) * (.35 + .65 * gap); C[o + 1] = (102 + t * .92) * (.35 + .65 * gap); C[o + 2] = (80 + t * .8) * (.35 + .65 * gap); C[o + 3] = 255; } }
    for (let k = 0; k < 12; k++) { const cx = r() * s, cy = r() * s, R = (5 + 8 * r()) * s / 512; for (let y = -R * 2; y <= R * 2; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x / R, y / (R * 2)); if (d > 1) continue; const p = (((Math.round(cy + y)) % s + s) % s) * s + (((Math.round(cx + x)) % s + s) % s), f = 1 - d; C[p * 4] -= 40 * f; C[p * 4 + 1] -= 34 * f; C[p * 4 + 2] -= 28 * f; Hh[p] -= .1 * f; } }
    for (let k = 0; k < 26; k++) { const cx = Math.floor(r() * s), y0 = Math.floor(r() * s), L = Math.floor((20 + 90 * r()) * s / 512); for (let t = 0; t < L; t++) { const p = ((y0 + t) % s) * s + cx; C[p * 4] *= .55; C[p * 4 + 1] *= .55; C[p * 4 + 2] *= .55; Hh[p] -= .2; } } },
  /* tronc de palmier : écailles des anciennes palmes en losanges, fibres */
  *palm(s, C, Hh, r) {
    const rows = 8, cols = 4, m1 = pn(6, r);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s; for (let i = 0; i < s; i++) { const u = i / s, o = (j * s + i) * 4, n = r();
      const a = u * cols + v * rows * .5, b = -u * cols + v * rows * .5, fa = a - Math.floor(a), fb = b - Math.floor(b), e = Math.min(fa, 1 - fa, fb, 1 - fb);
      const scale = sm(e * 6), fib = .5 + .5 * Math.sin((u * 90 + 3 * Math.sin(v * 40)) * 6.2832 / 3);
      Hh[j * s + i] = scale * (.5 + .5 * sm(Math.min(fa, fb) * 3)) + .1 * fib + .04 * n;
      const t = 18 * (m1(u, v) - .5) + (n - .5) * 12 + 10 * (fib - .5); C[o] = (96 + t) * (.55 + .45 * scale) + 14 * Math.min(fa, fb); C[o + 1] = (80 + t) * (.55 + .45 * scale) + 10 * Math.min(fa, fb); C[o + 2] = (62 + t * .8) * (.55 + .45 * scale); C[o + 3] = 255; } } },
  /* palme (alpha) : rachis au milieu, folioles fines en V vers la pointe (v croissant), bouts jaunis */
  *frond(s, C, Hh, r) {
    for (let p = 0; p < s * s; p++) { C[p * 4 + 3] = 0; C[p * 4] = 96; C[p * 4 + 1] = 108; C[p * 4 + 2] = 66; Hh[p] = 0; }
    const n = 24, put = (x, y, R, G, B) => { const i = Math.round(x), j = Math.round(y); if (i < 0 || i >= s) return; const jj = ((j % s) + s) % s, p = jj * s + i; C[p * 4] = R; C[p * 4 + 1] = G; C[p * 4 + 2] = B; C[p * 4 + 3] = 255; Hh[p] = 1; };
    for (const sd of [-1, 1]) for (let k = 0; k < n; k++) { const y0 = (k + .3 * r()) / n * s, L = (.42 + .06 * r()) * s, an = .62 + .12 * r(), wv = (2.2 + 1.4 * r()) * s / 256, v = (r() - .5) * 26, yel = r() < .22;
      for (let t = 0; t < L; t += .6) { const f = t / L, hw = wv * (1 - f * .85) * (f < .08 ? f / .08 : 1), x = s / 2 + sd * (3 * s / 256 + Math.sin(an) * t), y = y0 + Math.cos(an) * t; const tip = sm((f - .7) / .3);
        const R = 92 + v + (yel ? 60 : 30) * tip, G = 108 + v + (yel ? 30 : 12) * tip, B = 62 + v * .6 - 6 * tip; for (let d = -hw; d <= hw; d += .7) put(x + Math.cos(an) * d * sd * -1, y + Math.sin(an) * d, R * (.86 + .14 * (d / (hw + .01) + 1) / 2), G * (.86 + .14 * (d / (hw + .01) + 1) / 2), B); } }
    for (let j = 0; j < s; j++) for (let d = -3 * s / 256; d <= 3 * s / 256; d++) { const p = j * s + Math.round(s / 2 + d); C[p * 4] = 128; C[p * 4 + 1] = 118; C[p * 4 + 2] = 76; C[p * 4 + 3] = 255; Hh[p] = 1; } },
  /* toile tissée claire (teintée par sommet), armure fine, usure */
  *cloth(s, C, Hh, r) {
    const m1 = pn(4, r), m2 = pn(13, r), pitch = Math.max(2, s / 170);
    for (let j = 0; j < s; j++) { if (!(j & 63)) yield; for (let i = 0; i < s; i++) { const o = (j * s + i) * 4, n = r(), wx = Math.sin(i / pitch * 3.1416), wy = Math.sin(j / pitch * 3.1416), wv = ((Math.floor(i / pitch) + Math.floor(j / pitch)) & 1) ? wx * wx : wy * wy;
      const t = 14 * (m1(i / s, j / s) - .5) + 8 * (m2(i / s, j / s) - .5) + 10 * (wv - .5) + (n - .5) * 6; Hh[j * s + i] = .5 + .5 * wv; C[o] = 206 + t; C[o + 1] = 192 + t; C[o + 2] = 166 + t * .9; C[o + 3] = 255; } } },
  /* toile rayée (auvents du souk) : crème, rouille, indigo, sable */
  *stripe(s, C, Hh, r) {
    yield* PAINT.cloth(s, C, Hh, r); const band = [[1, 1, 1], [.78, .42, .3], [1, .96, .88], [.36, .42, .62], [1, .96, .86], [.85, .66, .36]], nb = 12;
    for (let i = 0; i < s; i++) { const b = band[Math.floor(i / s * nb) % band.length]; for (let j = 0; j < s; j++) { const o = (j * s + i) * 4; C[o] *= b[0]; C[o + 1] *= b[1]; C[o + 2] *= b[2]; } } },
  /* tapis (atlas 2×2) : bordures à motifs géométriques, médaillons en losange, champ uni ; aucun texte */
  *rug(s, C, Hh, r) {
    const PAL = [[[124, 30, 28], [26, 34, 70], [196, 150, 70], [228, 214, 186], [70, 22, 22]], [[30, 44, 86], [150, 40, 34], [214, 176, 96], [232, 222, 196], [18, 24, 48]], [[150, 82, 34], [62, 30, 26], [218, 190, 120], [236, 226, 200], [96, 46, 22]], [[86, 30, 46], [32, 64, 60], [208, 168, 90], [230, 218, 190], [50, 18, 30]]];
    const h = s / 2;
    for (let q = 0; q < 4; q++) { const P = PAL[q], ox = (q & 1) * h, oy = (q >> 1) * h;
      for (let j = 0; j < h; j++) { if (!(j & 63)) yield; for (let i = 0; i < h; i++) { const u = i / h, v = j / h, o = ((oy + j) * s + ox + i) * 4, n = r(), du = Math.min(u, 1 - u), dv = Math.min(v, 1 - v), d = Math.min(du, dv);
        let c = P[0];
        if (d < .02) c = P[4]; else if (d < .1) { const t = (du < dv ? v : u) * 22, zz = Math.abs((t % 2) - 1), e = (d - .02) / .08; c = Math.abs(e - .5) < zz * .42 ? P[2] : P[1]; if (d > .088 || d < .03) c = P[3]; }
        else if (d < .12) c = P[3];
        else { const cu = Math.abs(u - .5), cv = Math.abs(v - .5), dm = cu * 1.3 + cv; if (dm < .22) c = dm < .1 ? P[2] : dm < .14 ? P[3] : P[1]; else if (dm < .24) c = P[3]; else { const gx = (u * 8) % 1, gy = (v * 8) % 1; if (Math.abs(gx - .5) + Math.abs(gy - .5) < .14) c = P[4]; } }
        const t = (n - .5) * 16; C[o] = c[0] + t; C[o + 1] = c[1] + t; C[o + 2] = c[2] + t; C[o + 3] = 255; Hh[(oy + j) * s + ox + i] = .5 + .2 * ((i + j) & 1) + .1 * n; } } } },
  /* grès rouge-or : lits de couleurs différentes, litage oblique fin, alvéoles d'érosion, vernis du désert en coulures, fissures */
  *rock(s, C, Hh, r) {
    const m1 = pn(3, r), m2 = pn(8, r), m3 = pn(28, r), m4 = pn(90, r), nb = 5, bands = []; for (let k = 0; k < nb; k++) bands.push([(r() - .5) * 34, (r() - .5) * 20, r()]);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s; for (let i = 0; i < s; i++) { const u = i / s, o = (j * s + i) * 4, n = r(), bv = v * nb + 1.5 * (m1(u, v) - .5) + .5 * (m2(u, v) - .5), bi = ((Math.floor(bv) % nb) + nb) % nb, fb = bv - Math.floor(bv), B = bands[bi];
      const xb = m3(u + fb * .04 * (B[2] < .5 ? 1 : -1), v * 2), ed = sm(Math.min(fb, 1 - fb) * 5), a = m2(u, v), c = m3(u, v), d = m4(u, v);
      const h = .45 * ed + .2 * a + .15 * c + .08 * d + .05 * xb * ed; Hh[j * s + i] = h + .03 * n;
      const t = B[0] + 18 * (a - .5) + 10 * (c - .5) + 4 * (xb - .5) + (n - .5) * 10 - 9 * (1 - ed);
      C[o] = 186 + t; C[o + 1] = 128 + t * .8 + B[1] * .4; C[o + 2] = 84 + t * .6 + B[1] * .5; C[o + 3] = 255; } }
    for (let k = 0; k < 18; k++) { const cx = r() * s, cy = r() * s, R = (5 + 14 * r()) * s / 1024, ry = R * (.5 + .4 * r()); for (let y = -ry; y <= ry; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x / R, y / ry); if (d > 1) continue; const p = (((Math.round(cy + y)) % s + s) % s) * s + (((Math.round(cx + x)) % s + s) % s), f = 1 - d; C[p * 4] -= 26 * f; C[p * 4 + 1] -= 22 * f; C[p * 4 + 2] -= 16 * f; Hh[p] -= .3 * f; } }
    for (let k = 0; k < 50; k++) { const cx = Math.floor(r() * s), y0 = Math.floor(r() * s), L = Math.floor((.1 + .3 * r()) * s), w = Math.floor((2 + 6 * r()) * s / 1024), a = .1 + .2 * r(); for (let t = 0; t < L; t++) for (let x = 0; x < w; x++) { const p = ((y0 + t) % s) * s + (cx + x) % s, f = a * (1 - t / L); C[p * 4] *= 1 - f; C[p * 4 + 1] *= 1 - f * 1.05; C[p * 4 + 2] *= 1 - f * 1.1; } } },
  /* [ambre r2] sol : boue séchée (ne se lit plus comme un dallage) : grands polygones irréguliers (domaine déformé), fentes fines et inégales,
     réseau secondaire par endroits, plaques à peine relevées, voiles de sable clair qui comblent et effacent les fentes, cailloux épars */
  *soil(s, C, Hh, r) {
    const V = vor(10, r), V2 = vor(23, r), m1 = pn(5, r), m2 = pn(30, r), m3 = pn(3, r), wa = pn(7, r), wb = pn(7, r);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s; for (let i = 0; i < s; i++) { const u = i / s, o = (j * s + i) * 4, n = r(), du = .045 * (wa(u, v) - .5), dv = .045 * (wb(u, v) - .5);
      const [e, id] = V(u + du, v + dv), [e2] = V2(u + du * .6 + .01 * (wb(u * 3, v * 3) - .5), v + dv * .6), a1 = m1(u, v), a2 = m2(u, v), a3 = m3(u, v);
      const cw = (1.1 + 2.6 * a2 * a2) / s, crack = 1 - sm(e / cw), sec = sm((a1 - .42) / .12), crack2 = (1 - sm(e2 / (1.1 / s))) * sec, sandy = sm((m1(u * 1.3 + .4, v * 1.3 + .2) - .42) / .22) * .9;
      const brk = sm((m2(u * 1.7 + .5, v * 1.7) - .3) / .25), kk = Math.max(crack * (.25 + .75 * brk), crack2 * .5 * brk) * (1 - .8 * sandy), t = 16 * (a1 - .5) + 9 * (a2 - .5) + 10 * (a3 - .5) + (id - .5) * 13 + (n - .5) * 7, lip = (1 - sm(e / (cw * 3.5))) * (1 - kk) * (1 - sandy);
      Hh[j * s + i] = .5 - .3 * kk + .07 * lip + .1 * sandy * a2 + .03 * n;   /* [ambre r2] fentes moins creusées, bords de plaques un peu relevés (boue séchée, pas des dalles) */
      const R0 = 150 + t + 9 * lip, G0 = 118 + t * .9 + 7 * lip, B0 = 86 + t * .75; C[o] = (R0 * (1 - .5 * kk)) * (1 - sandy * .55) + 196 * sandy * .55; C[o + 1] = (G0 * (1 - .55 * kk)) * (1 - sandy * .55) + 150 * sandy * .55; C[o + 2] = (B0 * (1 - .6 * kk)) * (1 - sandy * .55) + 104 * sandy * .55; C[o + 3] = 255; } }
    for (let k = 0, n = s * s / 5000; k < n; k++) { const cx = r() * s, cy = r() * s, R = (1.2 + 2.4 * r()) * s / 512, tn = r() < .7 ? [176, 150, 118] : [132, 110, 86]; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y) / R; if (d > 1) continue; const p = (((Math.round(cy + y)) % s + s) % s) * s + (((Math.round(cx + x)) % s + s) % s), l = 1 - .3 * (x + y) / R; C[p * 4] = tn[0] * l; C[p * 4 + 1] = tn[1] * l; C[p * 4 + 2] = tn[2] * l; Hh[p] = 1 - d * d * .4; } } },
  /* pavés de brique cuite à joints de sable, usure au centre */
  *pave(s, C, Hh, r) {
    const rows = 8, m1 = pn(4, r); const tone = []; for (let k = 0; k < 64; k++) tone.push((r() - .5) * 30);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const row = Math.floor(j / s * rows), fy = j / s * rows - row; for (let i = 0; i < s; i++) { const cu = i / s * 4 + (row & 1) * .5, col = Math.floor(cu), fx = cu - col, o = (j * s + i) * 4, n = r();
      const e = Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy)), b = sm((e - .05) / .05), t = tone[(row * 8 + (col & 7)) & 63] + 14 * (m1(i / s, j / s) - .5) + (n - .5) * 12;
      Hh[j * s + i] = b * (.75 + .25 * sm(e * 4)) + .03 * n; C[o] = (168 + t) * b + 196 * (1 - b); C[o + 1] = (112 + t * .8) * b + 160 * (1 - b); C[o + 2] = (82 + t * .7) * b + 112 * (1 - b); C[o + 3] = 255; } } },
  /* natte de palmes (plafonds entre les solives, bancs, nattes au sol) : tressage en sergé */
  *mat(s, C, Hh, r) {
    const p = Math.max(4, s / 32), m1 = pn(4, r);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = Math.floor((i + j) / p), b = Math.floor((i - j + s) / p), over = ((a + (b >> 1)) & 1), fa = ((i + j) / p) % 1, fb = ((i - j + s) / p) % 1, f = over ? fa : fb, e = Math.sin(f * 3.1416);
      const o = (j * s + i) * 4, n = r(), t = 18 * (m1(i / s, j / s) - .5) + (n - .5) * 10 + (over ? 8 : -8); Hh[j * s + i] = e; C[o] = (196 + t) * (.6 + .4 * e); C[o + 1] = (170 + t) * (.6 + .4 * e); C[o + 2] = (118 + t * .8) * (.6 + .4 * e); C[o + 3] = 255; } },
  /* [ambre r2] terre cuite tournée (jarres, pots) : pâte lisse marbrée, fines stries de tour horizontales, grains de chamotte clairs, nuages de cuisson */
  *clay(s, C, Hh, r) {
    const m1 = pn(3, r), m2 = pn(11, r), m3 = pn(40, r), fq = 34 + Math.floor(r() * 10);
    for (let j = 0; j < s; j++) { if (!(j & 47)) yield; const v = j / s, ring = Math.sin(v * fq * 6.283 + 1.7 * Math.sin(v * 9)) * .5 + .5; for (let i = 0; i < s; i++) { const u = i / s, a = m1(u, v), b = m2(u, v), c = m3(u, v), o = (j * s + i) * 4, n = r();
      const t = 22 * (a - .5) + 9 * (b - .5) + 4 * (c - .5) - 7 * ring + (n - .5) * 5, fire = Math.max(0, m1(u * 1.7 + .3, v * .8) - .62) * 70; Hh[j * s + i] = .5 + .07 * ring + .05 * c + .02 * n;
      C[o] = 186 + t - fire * .7; C[o + 1] = 112 + t * .8 - fire * .8; C[o + 2] = 74 + t * .6 - fire * .7; C[o + 3] = 255; } }
    for (let k = 0, n = s * s * .003; k < n; k++) { const p = Math.floor(r() * s * s), w = r() < .7; C[p * 4] = w ? 214 : 120; C[p * 4 + 1] = w ? 170 : 70; C[p * 4 + 2] = w ? 128 : 46; Hh[p] += w ? .06 : -.04; } },
  /* filet de camouflage (alpha) : feuilles découpées sable, ocre et olive sur maille, trous */
  *net(s, C, Hh, r) {
    for (let p = 0; p < s * s; p++) { C[p * 4 + 3] = 0; C[p * 4] = 120; C[p * 4 + 1] = 104; C[p * 4 + 2] = 76; Hh[p] = 0; }
    const pitch = Math.max(3, s / 40); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = ((i + j) % pitch), b = ((i - j + s * 4) % pitch); if (a < 1.1 || b < 1.1) { const p = j * s + i; C[p * 4] = 60; C[p * 4 + 1] = 56; C[p * 4 + 2] = 44; C[p * 4 + 3] = 255; Hh[p] = .4; } }
    const cols = [[176, 146, 98], [146, 116, 74], [104, 98, 66], [188, 164, 116], [128, 104, 70]];
    for (let k = 0; k < 260; k++) { const cx = r() * s, cy = r() * s, R = (7 + 12 * r()) * s / 512, c = cols[Math.floor(r() * cols.length)], an = r() * 6.28;
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const xr = x * Math.cos(an) + y * Math.sin(an), yr = -x * Math.sin(an) + y * Math.cos(an), d = Math.abs(xr) / R + Math.abs(yr) / (R * .55); if (d > 1) continue; const p = (((Math.round(cy + y)) % s + s) % s) * s + (((Math.round(cx + x)) % s + s) % s), t = (r() - .5) * 12; C[p * 4] = c[0] + t; C[p * 4 + 1] = c[1] + t; C[p * 4 + 2] = c[2] + t; C[p * 4 + 3] = 255; Hh[p] = 1 - d * .5; } } },
};

/* clés de matériaux : peintre, grande toile, mètres par répétition (pour mémoire : les UV sont posées par la carte), rugosité, force des normales, décalage de profondeur */
export const AMT = {
  ar_amsand: { p: 'sand', big: 1, rough: .97, nrm: 3.2, z: 0 },
  ar_amplaster: { p: 'plaster', big: 1, rough: .94, nrm: 1.6, z: 0 },
  ar_ambrick: { p: 'brick', big: 0, rough: .97, nrm: 2.6, z: 0 },
  ar_amwood: { p: 'wood', big: 0, rough: .86, nrm: 1.6, z: -.75 },
  ar_ampalm: { p: 'palm', big: 0, rough: .95, nrm: 2.6, z: 0 },
  ar_amfrond: { p: 'frond', big: 0, rough: .88, alpha: .4, z: 0, small: 1, sway: [0, .2] },
  ar_amthatch: { p: 'frond', tex: 'ar_amfrond', big: 0, rough: .9, alpha: .4, z: 0, small: 1 },
  ar_amcloth: { p: 'cloth', big: 0, rough: .96, nrm: .8, z: 0 },
  ar_amstripe: { p: 'stripe', big: 0, rough: .96, alpha: .5, z: 0, sway: [1, .07] },
  ar_amrug: { p: 'rug', big: 0, rough: .98, nrm: .7, z: -.5 },
  ar_amrock: { p: 'rock', big: 1, rough: .96, nrm: 3, z: 0 },
  ar_amsoil: { p: 'soil', big: 0, rough: 1, nrm: 1.5, z: 0 },
  ar_ampave: { p: 'pave', big: 0, rough: .92, nrm: 1.8, z: -.5 },
  ar_ammat: { p: 'mat', big: 0, rough: .95, nrm: 1.6, z: 0, small: 1 },
  ar_amnet: { p: 'net', big: 0, rough: .95, alpha: .45, z: 0 },
  ar_amclay: { p: 'clay', big: 0, rough: .82, nrm: 1.1, z: 0, small: 1 },   /* [ambre r2] poteries */
};
/* mémoire des textures ajoutées (octets, mipmaps compris) : lue par les relevés */
export const AM_TEX = { bytes: 0, n: 0, div: AM_Q.div, ms: 0 };
const AMTX = new Map();
function amTex(k0, H) {
  const k = AMT[k0].tex || k0; let T = AMTX.get(k); if (T) return T; const d = AMT[k], s = Math.max(128, amSize(d.big) / (d.small ? 2 : 1)), ns = Math.max(64, s / 2);
  const nc = HAS_IMG ? document.createElement('canvas') : null; if (nc) nc.width = nc.height = ns; const nt = d.alpha || !nc ? null : new THREE.CanvasTexture(nc); if (nt) { nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.anisotropy = 1; }
  /* la peinture est découpée en tranches (une tâche différée par tranche de 48 lignes) : aucune longue tâche au chargement */
  const st = { gen: null, F: null, Hh: null };
  const step = () => { if (!HAS_IMG || st.done) return; const t0 = performance.now(); if (!st.gen) { st.F = new Float32Array(s * s * 4); st.Hh = new Float32Array(s * s); st.gen = PAINT[d.p](s, st.F, st.Hh, RS('amtex:' + k)); } if (st.gen.next().done) st.done = true; AM_TEX.ms += performance.now() - t0; };
  if (HAS_IMG) for (let q = 0, nS = Math.ceil(s / 30) + 8; q < nS; q++) H.tex('#000', () => step(), 1);
  /* sortie en tranches aussi (conversion, normales, envoi) : pas de bruit de fond peint puis effacé, aucune tâche de plus de quelques ms */
  let map;
  if (!HAS_IMG) map = H.tex('#b08a5c', null, s);
  else {
    const mc = document.createElement('canvas'); mc.width = mc.height = s; map = new THREE.CanvasTexture(mc); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const o = { im: null, nim: null }, RB = Math.max(32, s / 8), NB = Math.max(32, ns / 4);
    for (let r0 = 0; r0 < s; r0 += RB) H.tex('#000', () => { const t0 = performance.now(); while (!st.done) step(); const F = st.F; if (!o.im) o.im = new ImageData(s, s); const D = o.im.data;
      for (let i = r0 * s * 4, e = Math.min(s, r0 + RB) * s * 4; i < e; i++) D[i] = F[i] < 0 ? 0 : F[i] > 255 ? 255 : F[i]; AM_TEX.ms += performance.now() - t0; }, 1);
    if (nt) for (let j0 = 0; j0 < ns; j0 += NB) H.tex('#000', () => { /* normales à demi-résolution tirées du relief peint (pas de la luminance) */
      const t0 = performance.now(), Hh = st.Hh, sz = s, sp = sz / ns, q = d.nrm * (ns / 256); if (!o.nim) o.nim = new ImageData(ns, ns); const N2 = o.nim.data;
      const Hs = (i, j) => Hh[(((j * sp) % sz + sz) % sz) * sz + (((i * sp) % sz + sz) % sz)];
      for (let j = j0, je = Math.min(ns, j0 + NB); j < je; j++) for (let i = 0; i < ns; i++) { const dx = (Hs(i + 1, j) - Hs(i - 1, j)) * q, dy = (Hs(i, j - 1) - Hs(i, j + 1)) * q, l = Math.sqrt(dx * dx + dy * dy + 1), oo = (j * ns + i) * 4;
        N2[oo] = (-dx / l + 1) * 127.5; N2[oo + 1] = (-dy / l + 1) * 127.5; N2[oo + 2] = (1 / l + 1) * 127.5; N2[oo + 3] = 255; }
      AM_TEX.ms += performance.now() - t0; }, 1);
    H.tex('#000', () => { const t0 = performance.now(); mc.getContext('2d').putImageData(o.im, 0, 0); map.needsUpdate = true; if (nt) { nc.getContext('2d').putImageData(o.nim, 0, 0); nt.needsUpdate = true; }
      st.F = st.Hh = st.gen = null; o.im = o.nim = null; AM_TEX.ms += performance.now() - t0; }, 1);
  }
  T = { map, nrm: nt }; AMTX.set(k, T); AM_TEX.bytes += Math.round((s * s + (nt ? ns * ns : 0)) * 4 * 4 / 3); AM_TEX.n += nt ? 2 : 1; return T;
}
/** Fabrique : clés ar_am… peintes ici, le reste au kit. */
export function amMats(k, H) {
  const d = k.startsWith('ar_am') ? AMT[k] : null; if (!d) return archMaterial(k, H);
  const T = amTex(k, H);
  const m = d.alpha ? new THREE.MeshStandardMaterial({ map: T.map, alphaTest: d.alpha, roughness: d.rough, metalness: 0, vertexColors: true })
    : new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.nrm, roughness: d.rough, metalness: 0, vertexColors: true });
  if (d.z) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = d.z; }
  H.hook(m); m.userData.envI = d.envI ?? 1; m.name = k;
  if (d.sway) swayHook(m, d.sway[0], d.sway[1]);
  return m;
}
/* palmes et auvents qui bougent au vent : un seul programme partagé (même code, mêmes réglages ; mode et amplitude en uniformes) ;
   temps et vent tenus par map-ambre-air.js (AM_SWAY), amplitude mise à 0 aux bas niveaux de qualité */
export const AM_SWAY = { t: { value: 0 }, wind: { value: new THREE.Vector2(.7, .7) }, gain: { value: 1 } };
function swayHook(m, mode, amp) {
  const prev = m.onBeforeCompile, uMode = { value: mode }, uAmp = { value: amp };
  m.onBeforeCompile = function (s, r) { if (prev) prev.call(this, s, r); s.uniforms.amT = AM_SWAY.t; s.uniforms.amWind = AM_SWAY.wind; s.uniforms.amGain = AM_SWAY.gain; s.uniforms.amMode = uMode; s.uniforms.amAmp = uAmp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float amT, amGain, amMode, amAmp; uniform vec2 amWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 amw = modelMatrix * vec4(transformed, 1.0); float amv = clamp(uv.y, 0.0, 1.2); float amk = amMode < 0.5 ? amv * amv : sin(3.14159 * clamp(amv, 0.0, 1.0)) * 0.6;
        float amph = amw.x * 0.37 + amw.z * 0.29, amg = (0.6 + 0.4 * sin(amT * 0.7 + amph * 0.45)) * amAmp * amk * amGain;
        transformed.x += amWind.x * amg * (0.75 + 0.25 * sin(amT * 2.1 + amph)); transformed.z += amWind.y * amg * (0.75 + 0.25 * sin(amT * 1.8 + amph * 1.3)); transformed.y += amg * 0.4 * sin(amT * 2.6 + amph * 1.7); }`); };
  m.customProgramCacheKey = () => 'amSway|' + (prev ? prev.toString().length : 0);
}
export { PAINT as AM_PAINT, RS as AM_RS };
