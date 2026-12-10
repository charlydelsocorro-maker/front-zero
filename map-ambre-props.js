/* FRONT ZÉRO : végétation et objets d'Ambre (pur : ni three ni DOM). Carte originale.
   Palmiers dattiers, acacias en parasol, touffes d'épineux, grès en bancs ; étals du souk (épices, cuivres, poteries, tapis), auvents de toile lestés,
   pergola de palmes ; camp militaire (tentes, sacs de sable, fûts, mât radio haubané, filets de camouflage, groupe électrogène) ; mobilier des pièces
   (lits de camp, table des cartes sans écriture, radios, coussins, coffres, jarres). Tout ce qui arrête un joueur a sa boîte de collision. */
import { MB, COL, RS, vn, TAU } from './map-ambre-mud.js?v=rc10.21';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- palmier dattier : stipe écailleux un peu penché, couronne de palmes arquées (deux faces, pli en V), jupe de palmes sèches, régimes ---------- */
export function palm(ctx, x, z, y, H, o = {}) {
  const { k, bake } = ctx, R = RS('palm:' + x.toFixed(1) + ':' + z.toFixed(1)), mb = new MB(), lean = o.lean ?? (.04 + .08 * R()), la = o.leanA ?? (R() * TAU), lx = Math.cos(la) * lean, lz = Math.sin(la) * lean;
  const P = t => [x + lx * H * t * t, y + H * t, z + lz * H * t * t], nS = 12, nR = 10;
  /* [ambre r2] stipe d'un seul tenant : anneaux à repère fixe, coordonnée v continue (plus de raccords clairs entre tronçons), pied évasé, sommet fermé */
  { const rows = []; let vAcc = 0, pPrev = P(0); for (let i = 0; i <= nS; i++) { const t = i / nS, p = P(t), r = .235 - .075 * t + .07 * Math.max(0, 1 - t * 7) + .006 * Math.sin(t * 23); if (i) vAcc += Math.hypot(p[0] - pPrev[0], p[1] - pPrev[1], p[2] - pPrev[2]) / .9; pPrev = p; const row = []; mb.tint(.82 + .06 * Math.sin(i * 1.7), .74, .62);
      for (let q = 0; q <= nR; q++) { const a = q / nR * TAU, ca = Math.cos(a), sa = Math.sin(a); row.push(mb.v(p[0] + ca * r, p[1], p[2] + sa * r, ca, 0, sa, q / nR * 1.6, vAcc)); } rows.push(row); }
    for (let i = 0; i < nS; i++) for (let q = 0; q < nR; q++) { const a = (q + .5) / nR * TAU; mb.quad(rows[i][q], rows[i][q + 1], rows[i + 1][q + 1], rows[i + 1][q], Math.cos(a), 0, Math.sin(a)); }
    const tp = P(1), c0 = mb.v(tp[0], tp[1] + .06, tp[2], 0, 1, 0, .5, vAcc); for (let q = 0; q < nR; q++) mb.tri3(c0, rows[nS][q], rows[nS][q + 1], 0, 1, 0); }
  mb.flush(k, 'ar_ampalm', bake);
  const top = P(1), nF = o.fronds ?? (14 + Math.floor(R() * 5)), sway = k.amSway || (k.amSway = []);
  /* palmes vertes */
  for (let f = 0; f < nF; f++) { const az = f / nF * TAU + R() * .3, up = (f % 3 === 0 ? .55 : f % 3 === 1 ? .2 : -.15) + (R() - .5) * .2, L = 3.2 + 1.3 * R(), W = .75 + .2 * R(); frond(mb, top, az, up, L, W, R, [.82 + .2 * R(), .9 + .15 * R(), .72]); }
  /* jupe de palmes sèches pendantes */
  for (let f = 0; f < 4; f++) { const az = f / 4 * TAU + R(), L = 2 + .7 * R(); frond(mb, [top[0], top[1] - .35, top[2]], az, -1.05 - .25 * R(), L, .55, R, [1.25, .95, .62]); }
  mb.flush(k, 'ar_amfrond', bake);
  sway.push([top[0], top[1], top[2], 4.6]);
  /* régimes de dattes */
  /* [ambre r2] régimes : hampe jaune qui sort de la couronne sous les palmes, grappe de dattes brun-rouge pendue au bout (rien ne flotte) */
  if (o.dates !== false) { for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + R(), ca = Math.cos(a), sa = Math.sin(a), s0 = [top[0] + ca * .08, top[1] - .28, top[2] + sa * .08], s1 = [top[0] + ca * .42, top[1] - .5, top[2] + sa * .42], s2 = [top[0] + ca * .5, top[1] - .72, top[2] + sa * .5];
      mb.tint(.95, .72, .3); mb.tube(s0, s1, .035, .03, 5, .5, false); mb.tube(s1, s2, .03, .028, 5, .5, false); mb.tint(.5, .27, .12); mb.tube([s2[0], s2[1] + .08, s2[2]], [s2[0] + ca * .04, s2[1] - .5, s2[2] + sa * .04], .15, .05, 7, .4, true); mb.tint(.62, .34, .14); mb.tube([s2[0], s2[1] + .02, s2[2]], [s2[0], s2[1] - .2, s2[2]], .16, .15, 7, .4, false); }
    mb.flush(k, 'ar_plant', bake, { fine: true }); }
  const c = COL(k, x - .2, x + .2, y - .2, y + H * .96, z - .2, z + .2, 'wood', 0); if (c) c.amTrunk = 1;
  return top;
}
/* une palme : rachis arqué (monte puis retombe), section en V, largeur max au premier tiers, pointe fine ; deux faces */
function frond(mb, base, az, up, L, W, R, tone) {
  const ca = Math.cos(az), sa = Math.sin(az), n = 6, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, h = L * t, el = up - 1.35 * t * t; pts.push([base[0] + ca * h * Math.cos(up * .6) * (1 - .15 * t), base[1] + Math.sin(up) * h * (1 - t * .5) - .9 * L * t * t * (up < -.5 ? .2 : .45) + (el < -1 ? 0 : 0), base[2] + sa * h * Math.cos(up * .6) * (1 - .15 * t)]); }
  const side = [-sa, 0, ca], twist = (R() - .5) * .3;
  for (const sd of [1, -1]) { mb.tint(tone[0] * (sd > 0 ? 1 : .84), tone[1] * (sd > 0 ? 1 : .84), tone[2] * (sd > 0 ? 1 : .84)); const rows = [];
    for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.sin(Math.PI * Math.pow(t, .62)) * (1 - .2 * t) + .02, p = pts[i], fold = .32 * w + .02, tw = twist * t;
      const lx = side[0] * Math.cos(tw), lz = side[2] * Math.cos(tw), ly = Math.sin(tw);
      rows.push([mb.v(p[0] - lx * w, p[1] + fold - ly * w, p[2] - lz * w, 0, sd, 0, 0, t), mb.v(p[0], p[1], p[2], 0, sd, 0, .5, t), mb.v(p[0] + lx * w, p[1] + fold + ly * w, p[2] + lz * w, 0, sd, 0, 1, t)]); }
    for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) { const A = rows[i][q], B = rows[i][q + 1], C = rows[i + 1][q + 1], D = rows[i + 1][q]; if (sd > 0) mb.quad(A, B, C, D, 0, 1, 0); else mb.quad(A, B, C, D, 0, -1, 0); } }
}

/* ---------- acacia en parasol : tronc fourchu, branches qui s'ouvrent, couronne plate en plaques de feuillage ---------- */
export function acacia(ctx, x, z, y, s = 1) {
  const { k, bake } = ctx, R = RS('acacia:' + x.toFixed(1) + ':' + z.toFixed(1)), mb = new MB(), H0 = 1.6 * s, tops = [];
  mb.tint(.42, .34, .27); const fork = [x + (R() - .5) * .2, y + H0, z + (R() - .5) * .2]; mb.tube([x, y - .1, z], fork, .2 * s, .15 * s, 8, 1, false);
  const nb = 3 + Math.floor(R() * 2); for (let b = 0; b < nb; b++) { const a = b / nb * TAU + R() * .6, L = (2.2 + R()) * s, end = [fork[0] + Math.cos(a) * L * .75, fork[1] + L * .85, fork[2] + Math.sin(a) * L * .75]; mb.tube(fork, end, .12 * s, .06 * s, 6, 1, true);
    for (let q = 0; q < 3; q++) { const a2 = a + (q - 1) * .7, e2 = [end[0] + Math.cos(a2) * 1.1 * s, end[1] + .35 * s, end[2] + Math.sin(a2) * 1.1 * s]; mb.tube(end, e2, .05 * s, .025 * s, 5, 1, true); tops.push(e2); } }
  mb.flush(k, 'ar_amwood', bake);
  /* couronne : plaques horizontales doubles faces, bord retombant */
  mb.tint(.72, .78, .5); const cy = Math.max(...tops.map(p => p[1])) + .1;
  for (const p of tops) { const r = (.9 + .5 * R()) * s, yy = cy - .15 * R(); for (const sd of [1, -1]) { const c0 = mb.v(p[0], yy + .12, p[2], 0, sd, 0, .5, .5), ring = []; for (let q = 0; q < 8; q++) { const a = q / 8 * TAU + R() * .2, rr = r * (.8 + .3 * R()); ring.push(mb.v(p[0] + Math.cos(a) * rr, yy - .1 - .1 * R(), p[2] + Math.sin(a) * rr, Math.cos(a) * .3, sd, Math.sin(a) * .3, .5 + Math.cos(a) * .48, .5 + Math.sin(a) * .48)); } for (let q = 0; q < 8; q++) mb.tri3(c0, ring[q], ring[(q + 1) % 8], 0, sd, 0); } }
  mb.flush(k, 'ar_leaf', bake);
  COL(k, x - .2, x + .2, y - .2, y + H0 + .4, z - .2, z + .2, 'wood', 0);
  return cy;
}
/* ---------- touffe d'épineux (camel thorn) : brindilles et petites plaques de feuilles grises, sans collision ---------- */
export function scrub(ctx, x, z, y, s = 1, o = {}) {
  const { k, bake } = ctx, R = RS('scrub:' + x.toFixed(2) + ':' + z.toFixed(2)), mb = new MB(); mb.tint(.42, .36, .28);
  const n = 6 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const a = R() * TAU, l = (.35 + .4 * R()) * s; mb.tube([x, y - .04, z], [x + Math.cos(a) * l * .7, y + l * (.4 + .5 * R()), z + Math.sin(a) * l * .7], .016 * s, .006, 3, .5, false); }
  mb.flush(k, 'ar_amwood', bake, { fine: true });
  mb.tint(...(o.tone || [.62, .66, .46])); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI + R() * .4, r = (.3 + .25 * R()) * s, h = (.28 + .3 * R()) * s, cx = x + (R() - .5) * .15, cz = z + (R() - .5) * .15;
    for (const sd of [1, -1]) { const ex = Math.cos(a) * r, ez = Math.sin(a) * r, A = mb.v(cx - ex, y - .02, cz - ez, 0, 1, 0, 0, 0), B = mb.v(cx + ex, y - .02, cz + ez, 0, 1, 0, 1, 0), C = mb.v(cx + ex * .8, y + h, cz + ez * .8, 0, 1, 0, 1, 1), D = mb.v(cx - ex * .8, y + h, cz - ez * .8, 0, 1, 0, 0, 1); sd > 0 ? mb.quad(A, B, C, D, -ez, 0, ex) : mb.quad(A, B, C, D, ez, 0, -ex); } }
  mb.flush(k, 'ar_leaf', bake);
}

/* ---------- grès en bancs : dalles empilées irrégulières, bords ébréchés ; collision par banc ---------- */
export function outcrop(ctx, x, z, y, w, d, h, o = {}) {
  /* grès en strates érodées : bancs d'épaisseur inégale, lits tendres en retrait (encoche d'ombre), flancs en fruit, contour à lobes,
     le tout se resserre vers le haut ; chaque couche descend jusque sous le sable (pas de surplomb qui flotte) ; dernier dessus bombé.
     Collision : bandes le long de x qui suivent le contour du haut de chaque couche (le plus étroit : pas de mur invisible). */
  const { k, bake } = ctx, R = RS('rock:' + x.toFixed(1) + ':' + z.toFixed(1)), mb = new MB(), nL = Math.max(1, Math.round(h / (o.layer || .55))), rot0 = o.rot ?? R() * TAU, n = 22, K = 3.4;
  const ph = [R() * TAU, R() * TAU, R() * TAU, R() * TAU], amp = [.12 + .09 * R(), .07 + .05 * R(), .045, .08 + .07 * R()];
  const wt = []; for (let l = 0; l < nL; l++) wt.push(.65 + .7 * R()); const ws = wt.reduce((a, b) => a + b, 0);
  let cx = x, cz = z, prevTop = null, yAcc = y;
  for (let l = 0; l < nL; l++) {
    const top = l === nL - 1, lh = h * wt[l] / ws, soft = !top && l > 0 && R() < .38, u = nL > 1 ? l / (nL - 1) : 0;
    const sh = (1 - .4 * Math.pow(u, 1.2) - .07 * R()) * (soft ? .87 : 1), lean = soft ? .97 : .89 + .05 * R(), rot = rot0 + (R() - .5) * .24, cr = Math.cos(rot), sr = Math.sin(rot);
    cx += (R() - .5) * w * .08; cz += (R() - .5) * d * .08;
    const y0 = (prevTop ?? y) - (l ? .04 : 0), yB = y - .3, y1 = yAcc + lh, bev = Math.min(.14, lh * .28), ins = Math.min(.16, Math.min(w, d) * .05); yAcc = y1;
    const pts = []; for (let q = 0; q < n; q++) { const a = q / n * TAU, f = 1 + amp[0] * Math.sin(a * 2 + ph[0] + l * .4) + amp[1] * Math.sin(a * 3 + ph[1]) + amp[2] * Math.sin(a * 5 + ph[2] + l) + amp[3] * Math.sin(a + ph[3]) + .06 * (R() - .5), px = Math.cos(a) * w / 2 * sh * f, pz = Math.sin(a) * d / 2 * sh * f; pts.push([cx + px * cr - pz * sr, cz + px * sr + pz * cr]); }
    const U = pts.map(([px, pz]) => [cx + (px - cx) * lean, cz + (pz - cz) * lean]);
    const yT = pts.map(() => y1 - (top ? lh * .18 * R() : lh * .06 * R())), inP = U.map(([px, pz]) => [px + (cx - px) * ins / Math.max(.3, Math.hypot(cx - px, cz - pz)), pz + (cz - pz) * ins / Math.max(.3, Math.hypot(cx - px, cz - pz))]);
    const t = (.84 + .2 * R() + (l % 2 ? .05 : -.03)) * (soft ? .9 : 1); mb.tint(t * 1.03, t * .95, t * .86);
    /* [ambre r2] flancs lissés : sommets partagés, normales radiales moyennées (plus de facettes plates), u le long du contour */
    { const per = [0]; for (let q = 0; q < n; q++) per.push(per[q] + Math.hypot(pts[(q + 1) % n][0] - pts[q][0], pts[(q + 1) % n][1] - pts[q][1])); const yl = l ? y0 : yB;
      const NR = (px, pz, up) => { const dx = px - cx, dz = pz - cz, L = Math.hypot(dx, dz) || 1; return [dx / L, up, dz / L]; };
      const ring = (P2, ys, up, vOff) => { const out = []; for (let q = 0; q <= n; q++) { const p = P2[q % n], yy = typeof ys === 'number' ? ys : ys[q % n], nn = NR(p[0], p[1], up); out.push(mb.v(p[0], yy, p[1], nn[0], nn[1], nn[2], per[q] / K, (yy + vOff) / K)); } return out; };
      const band = (r0, r1) => { for (let q = 0; q < n; q++) { const a = (q + .5) / n; void a; const p = pts[q], nn = NR(p[0], p[1], 0); mb.quad(r0[q], r0[q + 1], r1[q + 1], r1[q], nn[0], 0, nn[2]); } };
      if (l) band(ring(pts, yB, 0, 0), ring(pts, y0, 0, 0));
      const rA = ring(pts, yl, .08, 0), rB = ring(U, yT.map(v => v - bev), .3, 0), rC = ring(inP, yT, .9, 0); band(rA, rB); band(rB, rC); }
    mb.tint(t * 1.08, t * 1.0, t * .9); const ti = inP.map((p, q) => mb.v(p[0], yT[q], p[1], 0, 1, 0, p[0] / K, p[1] / K));
    if (top) { /* dessus bombé : anneau intermédiaire et centre relevés */ const yA = yT.reduce((a, b) => a + b, 0) / n, mid = inP.map(([px, pz], q) => mb.v(px + (cx - px) * .5, yT[q] + lh * .1, pz + (cz - pz) * .5, 0, 1, 0, (px + (cx - px) * .5) / K, (pz + (cz - pz) * .5) / K)), c1 = mb.v(cx, yA + lh * .16, cz, 0, 1, 0, cx / K, cz / K);
      for (let q = 0; q < n; q++) { const q2 = (q + 1) % n; mb.tri3(ti[q], ti[q2], mid[q2], 0, 1, 0); mb.tri3(ti[q], mid[q2], mid[q], 0, 1, 0); mb.tri3(c1, mid[q], mid[q2], 0, 1, 0); } }
    else { const c1 = mb.v(cx, y1 - lh * .03, cz, 0, 1, 0, cx / K, cz / K); for (let q = 0; q < n; q++) mb.tri3(c1, ti[q], ti[(q + 1) % n], 0, 1, 0); }
    prevTop = Math.min(...yT);
    /* collision : bandes le long de x qui suivent le contour du haut de la couche à 3 cm près (étendue commune aux deux bords de chaque bande) */
    if (o.col !== false) { let x0 = 1e9, x1 = -1e9; for (const p of U) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
      const ext = xc => { let lo = 1e9, hi = -1e9; for (let q = 0; q < n; q++) { const A = U[q], B = U[(q + 1) % n]; if ((A[0] - xc) * (B[0] - xc) > 0 || A[0] === B[0]) continue; const zz = A[1] + (B[1] - A[1]) * (xc - A[0]) / (B[0] - A[0]); lo = Math.min(lo, zz); hi = Math.max(hi, zz); } return [lo, hi]; };
      const xa0 = x0 + .06, xb0 = x1 - .06, nS = Math.max(2, Math.round((xb0 - xa0) / .7));
      for (let s = 0; s < nS; s++) { const xa = xa0 + (xb0 - xa0) * s / nS, xb = xa0 + (xb0 - xa0) * (s + 1) / nS, ea = ext(xa), eb = ext(xb), za = Math.max(ea[0], eb[0]) + .03, zb = Math.min(ea[1], eb[1]) - .03;
        if (zb - za > .08) COL(k, xa - (s ? .01 : 0), xb + (s < nS - 1 ? .01 : 0), yB, prevTop, za, zb, 'concrete', 0); } } }
  mb.flush(k, 'ar_amrock', bake);
}

/* ---------- auvent de toile tendu depuis un mur, bord libre lesté (barre et pierres pendues) ; ondule au vent (k.amCloth) ----------
   ax : sens du mur ; w : plan du mur ; s : côté de la rue ; ua..ub : étendue ; y : accroche ; dp : profondeur ; drop : chute au bord */
export function awning(ctx, ax, w, s, ua, ub, y, dp, drop, o = {}) {
  const { k, bake } = ctx, mb = new MB(), R = RS('awn:' + ua.toFixed(1) + ':' + w.toFixed(1)), n = Math.max(2, Math.round((ub - ua) / .5)), m = 4, P = (u, d, hh) => (ax === 'x' ? [u, hh, w + s * d] : [w + s * d, hh, u]), col = o.col || [1, 1, 1];
  const hAt = (u, t) => y - drop * t - .12 * Math.sin(Math.PI * t) * (1 - .4 * Math.cos((u - ua) / (ub - ua) * TAU * 2)) - .06 * t * Math.sin((u - ua) * 2.1 + R() * 6);
  for (const sd of [1, -1]) { mb.tint(col[0] * (sd > 0 ? 1 : .8), col[1] * (sd > 0 ? 1 : .8), col[2] * (sd > 0 ? 1 : .8)); const G = [];
    for (let i = 0; i <= n; i++) { const u = ua + (ub - ua) * i / n, row = []; for (let j = 0; j <= m; j++) { const t = j / m; row.push(mb.v(...P(u, dp * t, hAt(u, t) + (sd < 0 ? -.006 : 0)), 0, sd, 0, (u - ua) / 1.6, t * dp / 1.6)); } G.push(row); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) mb.quad(G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], 0, sd, 0); }
  mb.flush(k, o.m || 'ar_amstripe', bake);
  (k.amCloth || (k.amCloth = [])).push({ ax, w, s, ua, ub, y, dp, kind: 'awning' });
  /* barre de lest et pierres sur cordelettes */
  mb.tint(.5, .4, .3); mb.tube(P(ua - .05, dp, hAt(ua, 1) - .03), P(ub + .05, dp, hAt(ub, 1) - .03), .025, .025, 6, .6, true); mb.flush(k, 'ar_amwood', bake, { fine: true });
  /* [ambre r2] lest : galets ronds noués (plus de cubes pendus), un tous les 1,8 m */
  mb.tint(.62, .58, .52); for (let u = ua + .5; u < ub - .3; u += 1.8) { const p = P(u, dp, hAt(u, 1) - .05); mb.tube(p, [p[0], p[1] - .22, p[2]], .006, .006, 3, .2, false); pot(mb, p[0], p[1] - .36, p[2], .075, .15, [[.3, 0], [.85, .18], [1, .5], [.85, .82], [.3, 1]]); } mb.flush(k, 'ar_amrock', bake, { fine: true });
  /* perches de bois et tasseau au mur */
  if (o.poles) { mb.tint(.5, .4, .3); for (const u of [ua + .08, ub - .08]) { const p = P(u, dp - .05, 0); mb.tube([p[0], o.floor, p[2]], [p[0], hAt(u, 1) + .02, p[2]], .035, .03, 6, 1, true); COL(k, p[0] - .05, p[0] + .05, o.floor, hAt(u, 1), p[2] - .05, p[2] + .05, 'wood', 0); } mb.flush(k, 'ar_amwood', bake); }
  mb.tint(.46, .36, .27); { const a = P(ua - .1, -.07, y + .02), b = P(ub + .1, .1, y + .12); mb.box(Math.min(a[0], b[0]), Math.max(a[0], b[0]), y - .04, y + .08, Math.min(a[2], b[2]), Math.max(a[2], b[2]), 1.3); } mb.flush(k, 'ar_amwood', bake);
}

/* ---------- pergola de palmes : poutres de rive, solives de palmier, nattes de palmes posées dessus (laisse passer des rais de lumière) ---------- */
export function pergola(ctx, x0, x1, z0, z1, y, ax, o = {}) {
  const { k, bake } = ctx, mb = new MB(), R = RS('perg:' + x0.toFixed(1));
  mb.tint(.55, .44, .33); if (ax === 'x') { for (let z = z0 + .25; z < z1; z += .7) mb.tube([x0 - .1, y, z], [x1 + .1, y + (R() - .5) * .05, z], .07, .065, 6, 1.2, true); } else for (let x = x0 + .25; x < x1; x += .7) mb.tube([x, y, z0 - .1], [x + (R() - .5) * .05, y, z1 + .1], .07, .065, 6, 1.2, true);
  mb.flush(k, 'ar_ampalm', bake);
  mb.tint(1.05, .9, .62); const L = ax === 'x' ? z1 - z0 : x1 - x0, nn = Math.floor((ax === 'x' ? x1 - x0 : z1 - z0) / .55);
  for (let i = 0; i < nn; i++) { if (R() < .2) continue; const u = (ax === 'x' ? x0 : z0) + (i + .5) * .55 + (R() - .5) * .1, az = ax === 'x' ? Math.PI / 2 : 0, base = ax === 'x' ? [u, y + .08, z0 - .2] : [x0 - .2, y + .08, u]; frondFlat(mb, base, az, L + .4, .5, R); }
  mb.flush(k, 'ar_amthatch', bake);
  (k.amShade || (k.amShade = [])).push([x0, x1, z0, z1, y]);
}
function frondFlat(mb, base, az, L, W, R) { const ca = Math.cos(az), sa = Math.sin(az), n = 6; for (const sd of [1, -1]) { const rows = []; for (let i = 0; i <= n; i++) { const t = i / n, h = L * t, w = W * (1 - .3 * t), p = [base[0] + ca * h, base[1] + .04 * Math.sin(t * 9 + R()), base[2] + sa * h]; rows.push([mb.v(p[0] + sa * w, p[1] + .03, p[2] - ca * w, 0, sd, 0, 0, t), mb.v(p[0], p[1], p[2], 0, sd, 0, .5, t), mb.v(p[0] - sa * w, p[1] + .03, p[2] + ca * w, 0, sd, 0, 1, t)]); }
  for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) mb.quad(rows[i][q], rows[i][q + 1], rows[i + 1][q + 1], rows[i + 1][q], 0, sd, 0); } }

/* ---------- étal du souk : tréteaux, plateau, marchandises (sacs d'épices ouverts en cône, cuivres, poteries) ; collision du plateau ---------- */
export function stall(ctx, ax, u, w, y, o = {}) {
  const { k, bake } = ctx, R = RS('stall:' + u.toFixed(1) + ':' + w.toFixed(1)), mb = new MB(), L = o.L ?? 1.8, D = o.D ?? .8, Ht = .78, P = (a, b) => (ax === 'x' ? [u + a, w + b] : [w + b, u + a]);
  const BX = (a0, a1, y0, y1, b0, b1) => { const [x0, z0] = P(a0, b0), [x1, z1] = P(a1, b1); mb.box(Math.min(x0, x1), Math.max(x0, x1), y0, y1, Math.min(z0, z1), Math.max(z0, z1), 1.3); };
  mb.tint(.66, .5, .36); BX(-L / 2, L / 2, y + Ht - .05, y + Ht, -D / 2, D / 2); mb.tint(.5, .38, .28); for (const a of [-L / 2 + .08, L / 2 - .08]) for (const b of [-D / 2 + .07, D / 2 - .07]) BX(a - .035, a + .035, y, y + Ht - .05, b - .035, b + .035); BX(-L / 2 + .05, L / 2 - .05, y + .18, y + .22, -D / 2 + .05, D / 2 - .05); mb.flush(k, 'ar_amwood', bake);
  { const [x0, z0] = P(-L / 2, -D / 2), [x1, z1] = P(L / 2, D / 2); COL(k, x0, x1, y, y + Ht, z0, z1, 'wood', 0); }
  const kind = o.kind || 'spice', top = y + Ht;
  if (kind === 'spice') { const SP = [[.9, .55, .12], [.75, .2, .1], [.88, .78, .3], [.5, .36, .2], [.45, .5, .25], [.86, .4, .12]]; let i = 0; for (let a = -L / 2 + .25; a < L / 2 - .15; a += .36) for (const b of [-.18, .18]) { const c = SP[(i++ + Math.floor(R() * 3)) % SP.length], [px, pz] = P(a, b); mb.tint(.85, .76, .58); sackOpen(mb, px, top, pz, .15, .26); mb.flush(k, 'ar_amcloth', bake, { fine: true }); mb.tint(...c); cone(mb, px, top + .24, pz, .13, .1); mb.flush(k, 'ar_plant', bake, { fine: true }); } }
  else if (kind === 'brass') { mb.tint(1.15, .82, .38); for (let a = -L / 2 + .25; a < L / 2 - .1; a += .32) { const [px, pz] = P(a, (R() - .5) * .3), r = .1 + .06 * R(); pot(mb, px, top, pz, r, r * (1.2 + R())); } mb.flush(k, 'ar_iron', bake, { fine: true }); for (let q = 0; q < 2; q++) { const [px, pz] = P(-L / 4 + q * L / 2, .2); mb.tint(1.2, .86, .4); disc(mb, px, top + .01, pz, .24); } mb.flush(k, 'ar_iron', bake, { fine: true }); }
  else if (kind === 'pots') { for (let a = -L / 2 + .22; a < L / 2 - .1; a += .3) { const [px, pz] = P(a, (R() - .5) * .3), r = .09 + .07 * R(); mb.tint(.78 + .1 * R(), .5, .34); pot(mb, px, top, pz, r, r * (1.4 + R())); } mb.flush(k, 'ar_amclay', bake, { fine: true }); }
  else if (kind === 'cloth') { const CC = [[.7, .2, .18], [.22, .3, .55], [.86, .7, .3], [.3, .45, .3]]; for (let q = 0; q < 5; q++) { const c = CC[q % 4], a = -L / 2 + .2 + q * (L - .4) / 4; mb.tint(...c); BX(a - .16, a + .16, top, top + .05 + q % 2 * .05, -D / 2 + .1, D / 2 - .1); } mb.flush(k, 'ar_amcloth', bake, { fine: true }); }
  /* sacs au sol devant */
  if (o.sacks !== false) { for (let q = 0; q < 2; q++) { const [px, pz] = P(-L / 2 + .3 + q * .5, D / 2 + .3); mb.tint(.82, .74, .56); sackOpen(mb, px, y, pz, .2, .42); } mb.flush(k, 'ar_amcloth', bake); const [qa, qb] = P(-L / 2 + .1, D / 2 + .05), [qc, qd] = P(-L / 2 + 1, D / 2 + .55); COL(k, qa, qc, y, y + .45, qb, qd, 'wood', 0); }
}
function sackOpen(mb, x, y, z, r, h) { const n = 8, rows = [[r * .85, 0], [r, h * .3], [r * .95, h * .8], [r * .8, h], [r * .6, h * .92]]; for (let i = 0; i < rows.length - 1; i++) for (let q = 0; q < n; q++) { const a0 = q / n * TAU, a1 = (q + 1) / n * TAU, [r0, h0] = rows[i], [r1, h1] = rows[i + 1], w = 1 + .06 * Math.sin(q * 2.3); mb.face([x + Math.cos(a0) * r0 * w, y + h0, z + Math.sin(a0) * r0 * w], [x + Math.cos(a1) * r0 * w, y + h0, z + Math.sin(a1) * r0 * w], [x + Math.cos(a1) * r1 * w, y + h1, z + Math.sin(a1) * r1 * w], [x + Math.cos(a0) * r1 * w, y + h1, z + Math.sin(a0) * r1 * w], .8, [Math.cos((a0 + a1) / 2), i === 3 ? -1 : 0, Math.sin((a0 + a1) / 2)]); } }
function cone(mb, x, y, z, r, h) { const n = 10, c = mb.v(x, y + h, z, 0, 1, 0, .5, .5); const ring = []; for (let q = 0; q < n; q++) { const a = q / n * TAU; ring.push(mb.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * .6, .8, Math.sin(a) * .6, .5 + Math.cos(a) * .4, .5 + Math.sin(a) * .4)); } for (let q = 0; q < n; q++) mb.tri3(c, ring[q], ring[(q + 1) % n], 0, 1, 0); }
function disc(mb, x, y, z, r) { const n = 12, c = mb.v(x, y, z, 0, 1, 0, .5, .5), ring = []; for (let q = 0; q < n; q++) { const a = q / n * TAU; ring.push(mb.v(x + Math.cos(a) * r, y + .015, z + Math.sin(a) * r, 0, 1, 0, .5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5)); } for (let q = 0; q < n; q++) mb.tri3(c, ring[q], ring[(q + 1) % n], 0, 1, 0); }
/* poterie / cuivre tourné : profil de révolution */
export function pot(mb, x, y, z, r, h, prof) { const P0 = prof || [[.45, 0], [.85, .15], [1, .45], [.8, .75], [.42, .88], [.38, 1], [.5, 1.04]], n = 10; for (let i = 0; i < P0.length - 1; i++) for (let q = 0; q < n; q++) { const a0 = q / n * TAU, a1 = (q + 1) / n * TAU, [r0, h0] = P0[i], [r1, h1] = P0[i + 1]; mb.face([x + Math.cos(a0) * r0 * r, y + h0 * h, z + Math.sin(a0) * r0 * r], [x + Math.cos(a1) * r0 * r, y + h0 * h, z + Math.sin(a1) * r0 * r], [x + Math.cos(a1) * r1 * r, y + h1 * h, z + Math.sin(a1) * r1 * r], [x + Math.cos(a0) * r1 * r, y + h1 * h, z + Math.sin(a0) * r1 * r], .6, [Math.cos((a0 + a1) / 2), (r0 - r1) * 1.5, Math.sin((a0 + a1) / 2)]); } }
/* grande jarre au sol (collision) */
export function jar(ctx, x, z, y, s = 1, tone) { const { k, bake } = ctx, mb = new MB(), R = RS('jar:' + x.toFixed(2) + z.toFixed(2)); mb.tint(...(tone || [.8 + .1 * R(), .52 + .05 * R(), .36])); pot(mb, x, y, z, .3 * s, .78 * s, [[.35, 0], [.75, .1], [1, .4], [.9, .7], [.5, .88], [.42, .95], [.52, 1]]); mb.flush(k, 'ar_amclay', bake); COL(k, x - .26 * s, x + .26 * s, y, y + .72 * s, z - .26 * s, z + .26 * s, 'concrete', 0); }

/* ---------- tapis (atlas 2×2 : quart q), posé à plat ; coussins ---------- */
export function rug(ctx, x0, x1, z0, z1, y, q = 0) { const { k, bake } = ctx, mb = new MB(), u0 = (q & 1) * .5, v0 = (q >> 1) * .5, flip = x1 - x0 > z1 - z0; mb.tint(1, 1, 1);
  const A = mb.v(x0, y, z0, 0, 1, 0, u0 + .004, v0 + .004), B = mb.v(x1, y, z0, 0, 1, 0, flip ? u0 + .496 : u0 + .004, flip ? v0 + .004 : v0 + .496), C = mb.v(x1, y, z1, 0, 1, 0, u0 + .496, v0 + .496), D = mb.v(x0, y, z1, 0, 1, 0, flip ? u0 + .004 : u0 + .496, flip ? v0 + .496 : v0 + .004); mb.quad(A, B, C, D, 0, 1, 0); mb.flush(k, 'ar_amrug', bake); }
export function cushion(ctx, x, z, y, L, W, H, yaw, tone) { const { k, bake } = ctx, mb = new MB(), c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b, h) => [x + a * c - b * s, y + h, z + a * s + b * c]; mb.tint(...tone); const n = 6, rows = [];
  for (let j = 0; j <= 4; j++) { const v = j / 4, row = []; for (let i = 0; i <= n; i++) { const u = i / n, a = (u - .5) * L, b = (v - .5) * W, h = H * Math.pow(Math.sin(Math.PI * u) * Math.sin(Math.PI * v), .45); row.push(mb.v(...P(a, b, h + .005), (u - .5) * .6 * c - (v - .5) * .6 * s, 1, (u - .5) * .6 * s + (v - .5) * .6 * c, u * L / 1.2, v * W / 1.2)); } rows.push(row); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) mb.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i], 0, 1, 0); mb.flush(k, 'ar_amcloth', bake, { fine: true }); }

/* ---------- caisse de bois / coffre clouté (collision) ---------- */
export function crate(ctx, x, z, y, w, h, d, o = {}) { const { k, bake } = ctx, mb = new MB(), R = RS('crate:' + x.toFixed(2) + z.toFixed(2)), v = .85 + .2 * R(), c = o.tone || [.74 * v, .6 * v, .44 * v];
  mb.tint(...c); mb.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, 1.3, 'y'); mb.tint(c[0] * .7, c[1] * .7, c[2] * .7); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mb.box(x + a * (w / 2 - .03) - .035, x + a * (w / 2 - .03) + .035, y, y + h + .004, z + b * (d / 2 - .03) - .035, z + b * (d / 2 - .03) + .035, 1.3, 'y');
  if (o.ammo) { mb.tint(.36, .4, .26); mb.box(x - w / 2 - .005, x + w / 2 + .005, y + h * .4, y + h * .55, z - d / 2 - .005, z + d / 2 + .005, 1.3, 'yY'); } mb.flush(k, 'ar_amwood', bake); COL(k, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, 'wood', 0); }

/* ---------- fût métallique (collision) ---------- */
export function drum(ctx, x, z, y, tone, o = {}) { const { k, bake } = ctx, mb = new MB(); mb.tint(...tone); if (o.lying) { const ax = o.lying; mb.tube(ax === 'x' ? [x - .44, y + .3, z] : [x, y + .3, z - .44], ax === 'x' ? [x + .44, y + .3, z] : [x, y + .3, z + .44], .29, .29, 12, .9, true); mb.flush(k, 'ar_iron', bake); ax === 'x' ? COL(k, x - .44, x + .44, y, y + .58, z - .29, z + .29, 'metal', 0) : COL(k, x - .29, x + .29, y, y + .58, z - .44, z + .44, 'metal', 0); return; }
  mb.tube([x, y, z], [x, y + .88, z], .29, .29, 12, .9, true); mb.tint(tone[0] * .8, tone[1] * .8, tone[2] * .8); for (const h of [.29, .59]) mb.tube([x, y + h - .02, z], [x, y + h + .02, z], .3, .3, 12, .9, false); mb.flush(k, 'ar_iron', bake); COL(k, x - .29, x + .29, y, y + .88, z - .29, z + .29, 'metal', 0); }

/* ---------- mur de sacs de sable (assises décalées de sacs bombés) le long d'une polyligne ; collision par segment ---------- */
export function sandbags(ctx, pts, y, H = 1.05, o = {}) {
  const { k, bake } = ctx, mb = new MB(), R = RS('bags:' + pts[0].join(',')), bl = .58, bw = .36, bh = .17, nR = Math.round(H / bh), yAt = o.yAt || (() => y);
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nb = Math.max(1, Math.round(L / bl)), y0 = Math.min(yAt(ax, az), yAt(bx, bz)) - .05;
    for (let r = 0; r < nR; r++) for (let q = 0; q < nb + (r & 1 ? 0 : 0); q++) { const t = (q + (r & 1 ? .5 : 0)) / nb; if (t > 1 - .5 / nb + 1e-6 && r & 1) continue; const cx = ax + ux * L * (t + .5 / nb), cz = az + uz * L * (t + .5 / nb), v = .82 + .24 * R(), ol = R() < .35; mb.tint((ol ? .56 : .72) * v, (ol ? .44 : .55) * v, (ol ? .28 : .33) * v);   /* toile de jute brune ou kaki, jamais claire */ bag(mb, cx, y0 + r * bh * .96, cz, ux, uz, bl * .52, bw * .5, bh * .78); }
    const x0 = Math.min(ax, bx) - Math.abs(uz) * bw / 2 - Math.abs(ux) * .05, x1 = Math.max(ax, bx) + Math.abs(uz) * bw / 2 + Math.abs(ux) * .05, z0 = Math.min(az, bz) - Math.abs(ux) * bw / 2 - Math.abs(uz) * .05, z1 = Math.max(az, bz) + Math.abs(ux) * bw / 2 + Math.abs(uz) * .05;
    if (Math.abs(ux) > .2 && Math.abs(uz) > .2) { const ns = Math.ceil(L / .4); for (let q = 0; q < ns; q++) { const px = ax + (bx - ax) * (q + .5) / ns, pz = az + (bz - az) * (q + .5) / ns; COL(k, px - .24, px + .24, y0, y0 + nR * bh * .96 + .05, pz - .24, pz + .24, 'sand', 0); } }
    else COL(k, x0, x1, y0, y0 + nR * bh * .96 + .05, z0, z1, 'sand', 0); }
  mb.flush(k, 'ar_amcloth', bake);
}
function bag(mb, x, y, z, ux, uz, a, b, h) {
  /* sac bombé : dessus et dessous en coussin ; normales tirées de la pente réelle (le flanc du sac regarde de côté, pas vers le ciel) */
  const n = 6, m = 4, p = .55, rows = [], S = t => Math.cos(t * Math.PI) ** p, dS = t => { const c = Math.max(.06, Math.cos(t * Math.PI)); return -p * Math.PI * Math.sin(t * Math.PI) * c ** (p - 1); };
  for (let j = 0; j <= m; j++) { const v = j / m - .5, row = []; for (let i = 0; i <= n; i++) { const u = i / n - .5, s1 = S(u), s2 = S(v), hh = h * s1 * s2 * .9, px = x + ux * u * 2 * a - uz * v * 2 * b, pz = z + uz * u * 2 * a + ux * v * 2 * b;
      const gu = h * .9 * dS(u) * s2 / (2 * a), gv = h * .9 * s1 * dS(v) / (2 * b), nx = -(gu * ux - gv * uz), nz = -(gu * uz + gv * ux);
      row.push([mb.v(px, y + h + hh, pz, nx, 1, nz, u * 1.2, v), mb.v(px, y + h - hh, pz, nx, -1, nz, u * 1.2, v)]); } rows.push(row); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { mb.quad(rows[j][i][0], rows[j][i + 1][0], rows[j + 1][i + 1][0], rows[j + 1][i][0], 0, 1, 0); mb.quad(rows[j][i][1], rows[j][i + 1][1], rows[j + 1][i + 1][1], rows[j + 1][i][1], 0, -1, 0); } }

/* ---------- tente militaire à deux pans (murs droits, toit en bâtière, rabat ouvert) ; collision pleine, toit glissant ---------- */
export function tent(ctx, x, z, y, L, W, o = {}) {
  /* [ambre r2] tente plus riche : lés cousus, pans creusés, porte ouverte sur l'ombre (rabat roulé et embrasses), fenêtres d'aération à rabat,
     mâts de pignon à pommeau, cordes d'égout, haubans et piquets réguliers, tuyau de poêle à chapeau (o.pipe) */
  const { k, bake } = ctx, mb = new MB(), along = o.ax || 'x', wall = 1.15, ridge = o.ridge ?? 2.7, c = o.tone || [.56, .5, .32], P = (a, b, h) => (along === 'x' ? [x + a, y + h, z + b] : [x + b, y + h, z + a]), sag = (a) => -.04 * Math.sin(a * 2.1);
  const hl = L / 2, hw = W / 2, nA = Math.max(2, Math.round(L / .8)), Rt = RS('tent:' + x.toFixed(1) + ':' + z.toFixed(1)), tn = f => mb.tint(c[0] * f, c[1] * f, c[2] * f * .96);
  for (const sd of [-1, 1]) for (let i = 0; i < nA; i++) { const a0 = -hl + L * i / nA, a1 = -hl + L * (i + 1) / nA, am = (a0 + a1) / 2, f = .84 + .24 * Rt(); const N = along === 'x' ? [0, (hw) / ridge, sd] : [sd, (hw) / ridge, 0], NW = along === 'x' ? [0, 0, sd] : [sd, 0, 0];
    const hm = (wall + ridge) / 2, e0 = P(a0, sd * hw, wall + sag(a0)), e1 = P(a1, sd * hw, wall + sag(a1)), em = P(am, sd * hw, wall + sag(am) - .03), r0 = P(a0, 0, ridge), r1 = P(a1, 0, ridge), rm = P(am, 0, ridge - .02), m0 = P(a0, sd * hw / 2, hm), m1 = P(a1, sd * hw / 2, hm), mm = P(am, sd * hw / 2, hm - .09);
    tn(f); mb.face(e0, em, mm, m0, 1.6, N); mb.face(em, e1, m1, mm, 1.6, N); tn(f * 1.04); mb.face(m0, mm, rm, r0, 1.6, N); mb.face(mm, m1, r1, rm, 1.6, N);
    tn(f * .78); mb.face(P(a0, sd * hw, 0), P(a1, sd * hw, 0), P(a1, sd * hw, .3), P(a0, sd * hw, .3), 1.6, NW); tn(f * .95); mb.face(P(a0, sd * hw, .3), P(a1, sd * hw, .3), P(a1, sd * hw, wall + sag(a1)), P(a0, sd * hw, wall + sag(a0)), 1.6, NW);
    /* coutures : bande plus sombre à chaque lé */ tn(f * .7); mb.face(P(a0 - .015, sd * (hw + .004), .3), P(a0 + .015, sd * (hw + .004), .3), P(a0 + .015, sd * (hw + .004), wall + sag(a0)), P(a0 - .015, sd * (hw + .004), wall + sag(a0)), 1.6, NW); }
  for (const se of [-1, 1]) { const N = along === 'x' ? [se, 0, 0] : [0, 0, se], a = se * hl; tn(.78); mb.face(P(a, -hw, 0), P(a, hw, 0), P(a, hw, .3), P(a, -hw, .3), 1.6, N); tn(.93); mb.face(P(a, -hw, .3), P(a, hw, .3), P(a, hw, wall), P(a, -hw, wall), 1.6, N); const t0 = mb.v(...P(a, -hw, wall), ...N, 0, 0), t1 = mb.v(...P(a, hw, wall), ...N, 1, 0), t2 = mb.v(...P(a, 0, ridge), ...N, .5, 1); mb.tri3(t0, t1, t2, ...N); }
  /* porte ouverte sur le pignon +a : ombre de l'intérieur, rabat roulé au-dessus, deux pans relevés et noués */
  { const a = hl + .012, N = along === 'x' ? [1, 0, 0] : [0, 0, 1], dw = .55, dh = 1.85; mb.tint(.1, .085, .07); mb.face(P(a, -dw, 0), P(a, dw, 0), P(a, dw, dh), P(a, -dw, dh), 1.6, N);
    tn(.72); for (const s of [-1, 1]) { const t0 = mb.v(...P(a + .01, s * dw, .05), ...N, 0, 0), t1 = mb.v(...P(a + .05, s * (dw + .32), .5), ...N, 1, 0), t2 = mb.v(...P(a + .01, s * dw * .4, dh + .02), ...N, .5, 1); mb.tri3(t0, t1, t2, ...N); mb.tri3(t0, t2, t1, -N[0], 0, -N[2]); } }
  /* fenêtres d'aération : moustiquaire sombre, rabat roulé au-dessus */
  for (const sd of [-1, 1]) for (const a of [-hl * .45, hl * .45]) { const NW = along === 'x' ? [0, 0, sd] : [sd, 0, 0]; mb.tint(.16, .15, .12); mb.face(P(a - .3, sd * (hw + .006), .62), P(a + .3, sd * (hw + .006), .62), P(a + .3, sd * (hw + .006), .98), P(a - .3, sd * (hw + .006), .98), 1.6, NW); }
  mb.flush(k, 'ar_amcloth', bake);
  tn(.86); { const a = hl + .06; mb.tube(P(a, -.62, 1.93), P(a, .62, 1.93), .075, .075, 7, .5, true); } for (const sd of [-1, 1]) for (const a of [-hl * .45, hl * .45]) mb.tube(P(a - .34, sd * (hw + .05), 1.03), P(a + .34, sd * (hw + .05), 1.03), .045, .045, 6, .5, true); mb.flush(k, 'ar_amcloth', bake, { fine: true });
  /* mâts de pignon à pommeau, cordes d'égout, haubans et piquets */
  mb.tint(.42, .35, .26); for (const se of [-1, 1]) { const a = se * (hl + .03); mb.tube(P(a, 0, -.05), P(a, 0, ridge + .22), .035, .03, 6, .8, true); mb.tube(P(a, 0, ridge + .22), P(a, 0, ridge + .3), .05, .02, 6, .3, true); }
  mb.tint(.62, .56, .44); for (const sd of [-1, 1]) mb.tube(P(-hl, sd * (hw + .01), wall + .01), P(hl, sd * (hw + .01), wall + .01), .012, .012, 4, .3, false);
  const nG = Math.max(2, Math.round(L / 1.6)); mb.tint(.58, .52, .4); for (const sd of [-1, 1]) for (let i = 0; i <= nG; i++) { const a = -hl + .12 + (L - .24) * i / nG, top = P(a, sd * hw, wall + sag(a) - .03), st = P(a, sd * (hw + 1.05), .02); mb.tube(top, st, .008, .008, 3, .2, false); mb.box(st[0] - .025, st[0] + .025, st[1] - .05, st[1] + .1, st[2] - .025, st[2] + .025, .5); }
  for (const se of [-1, 1]) { const top = P(se * (hl + .03), 0, ridge + .2), st = P(se * (hl + 1.45), 0, .02); mb.tube(top, st, .009, .009, 3, .2, false); mb.box(st[0] - .03, st[0] + .03, st[1] - .05, st[1] + .12, st[2] - .03, st[2] + .03, .5); }
  mb.flush(k, 'ar_amwood', bake, { fine: true });
  if (o.pipe) { const p = P(-hl * .5, hw * .5, (wall + ridge) / 2 - .05); mb.tint(.34, .33, .31); mb.tube(p, [p[0], y + ridge + .75, p[2]], .06, .06, 8, .4, false); mb.tube([p[0], y + ridge + .75, p[2]], [p[0], y + ridge + .92, p[2]], .16, .02, 8, .3, true); mb.tube([p[0], y + ridge + .7, p[2]], [p[0], y + ridge + .75, p[2]], .02, .16, 8, .3, false); mb.flush(k, 'ar_iron', bake, { fine: true }); }
  const [x0, , z0] = P(-hl, -hw, 0), [x1, , z1] = P(hl, hw, 0); COL(k, x0, x1, y - .2, y + wall, z0, z1, 'wood', 1);
  for (let q = 0; q < 3; q++) { const f = 1 - (q + 1) / 3.2, s1 = COL(k, along === 'x' ? x0 : x - hw * f, along === 'x' ? x1 : x + hw * f, y + wall + (ridge - wall) * q / 3, y + wall + (ridge - wall) * (q + 1) / 3, along === 'x' ? z - hw * f : z0, along === 'x' ? z + hw * f : z1, 'wood', 0); if (s1) { s1.roof = 1; s1.pa = along === 'x' ? 'z' : 'x'; } }
}
/* [ambre r2] filet de camouflage jeté sur un véhicule (boîtes de collision du véhicule) : il épouse le dessus des caisses, bosses d'écarteurs cachés,
   retombe en jupe sur les flancs (normales tirées de la pente), haubans et piquets autour ; aucune collision (on passe la main à travers la jupe) */
export function vehNet(ctx, boxes, y, o = {}) {
  const { k, bake } = ctx, mb = new MB(), m = o.m ?? 1.1, st = .3, bumps = o.bumps || [];
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = 0; for (const b of boxes) { x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1); top = Math.max(top, b.y1); }
  const X0 = x0 - m, X1 = x1 + m, Z0 = z0 - m, Z1 = z1 + m, hem = y + .5;
  const sup = (x, z) => { let v = hem; for (const b of boxes) { const d = Math.hypot(Math.max(b.x0 - .05 - x, 0, x - b.x1 - .05), Math.max(b.z0 - .05 - z, 0, z - b.z1 - .05)); v = Math.max(v, b.y1 + .1 - d * 2.1); } for (const [bx, bz, bh] of bumps) v = Math.max(v, bh - Math.hypot(x - bx, z - bz) * .55); return v; };
  const hAt = (x, z) => { const e = Math.min(x - X0, X1 - x, z - Z0, Z1 - z); return Math.min(sup(x, z), hem + e * 2.35) + .05 * Math.sin(x * 3.1 + z * 2.3) + .03 * Math.sin(x * 7.3 - z * 5.1); };
  const nx = Math.max(3, Math.round((X1 - X0) / st)), nz = Math.max(3, Math.round((Z1 - Z0) / st)), R = RS('vnet:' + x0.toFixed(1));
  const J = []; for (let i = 0; i <= nx; i++) { const row = []; for (let j = 0; j <= nz; j++) row.push([(i > 0 && i < nx ? (R() - .5) * .08 : 0), (j > 0 && j < nz ? (R() - .5) * .08 : 0)]); J.push(row); }
  for (const sd of [1, -1]) { mb.tint(...(o.tone || [.9, .88, .78]).map(v => v * (sd > 0 ? 1 : .72))); const G = [];
    for (let i = 0; i <= nx; i++) { const row = []; for (let j = 0; j <= nz; j++) { const x = X0 + (X1 - X0) * i / nx + J[i][j][0], z = Z0 + (Z1 - Z0) * j / nz + J[i][j][1], h = hAt(x, z), gx = (hAt(x + .1, z) - hAt(x - .1, z)) / .2, gz = (hAt(x, z + .1) - hAt(x, z - .1)) / .2; row.push(mb.v(x, h - (sd < 0 ? .012 : 0), z, -gx * sd, sd, -gz * sd, x / 2.4, (z + h * .6) / 2.4)); } G.push(row); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) mb.quad(G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], 0, sd, 0); }
  mb.flush(k, 'ar_amnet', bake); (k.amShade || (k.amShade = [])).push([X0, X1, Z0, Z1, top]);
  /* haubans du bord de la jupe vers des piquets */
  mb.tint(.55, .5, .4); const per = 2 * (X1 - X0 + Z1 - Z0), nR = Math.max(6, Math.round(per / 1.7));
  for (let q = 0; q < nR; q++) { let t = (q + .5) / nR * per, ex, ez, ox = 0, oz = 0; const w = X1 - X0, d = Z1 - Z0; if (t < w) { ex = X0 + t; ez = Z0; oz = -1; } else if ((t -= w) < d) { ex = X1; ez = Z0 + t; ox = 1; } else if ((t -= d) < w) { ex = X1 - t; ez = Z1; oz = 1; } else { t -= w; ex = X0; ez = Z1 - t; ox = -1; }
    const gy0 = o.gy ? o.gy(ex + ox * .75, ez + oz * .75) : y, a = [ex, hAt(ex, ez) - .02, ez], b2 = [ex + ox * .75, gy0 + .02, ez + oz * .75]; mb.tube(a, b2, .007, .007, 3, .2, false); mb.box(b2[0] - .025, b2[0] + .025, b2[1] - .05, b2[1] + .1, b2[2] - .025, b2[2] + .025, .5); }
  mb.flush(k, 'ar_amwood', bake, { fine: true });
}
/* [ambre r2] remorque-citerne à eau de l'armée : timon vers -x (attelage en x), deux roues sous garde-boue, citerne cerclée à fonds bombés,
   trou d'homme et main courante, vanne et robinet à l'arrière, tuyau pendu, jerricans sur le timon, béquille à roulette ; flaque sous le robinet */
export function bowser(ctx, x, z, y, o = {}) {
  const { k, bake } = ctx, mb = new MB(), c = o.tone || [.64, .58, .42], u0 = x + 1.15, u1 = x + 3.9, yc = y + 1.3, r = .62, ax = x + 2.75, wr = .42;
  mb.tint(...c); mb.tube([u0, yc, z], [u1, yc, z], r, r, 16, 1.4, false);
  for (const [a, b] of [[u0, u0 - .14], [u1, u1 + .14]]) mb.tube([a, yc, z], [b, yc, z], r, r * .55, 16, 1.4, true);
  mb.tint(...c.map(v => v * .8)); for (const u of [u0 + .35, (u0 + u1) / 2, u1 - .35]) mb.tube([u - .035, yc, z], [u + .035, yc, z], r + .015, r + .015, 16, 1, false);
  /* trou d'homme, couvercle, main courante */
  mb.tint(...c.map(v => v * .92)); const um = (u0 + u1) / 2 - .3; mb.tube([um, yc + r - .04, z], [um, yc + r + .1, z], .21, .21, 12, .6, false); mb.tube([um, yc + r + .1, z], [um, yc + r + .14, z], .24, .22, 12, .6, true);
  mb.tint(.4, .4, .38); for (const u of [u0 + .2, u1 - .2]) mb.tube([u, yc + r - .05, z + .32], [u, yc + r + .32, z + .32], .016, .016, 4, .3, true); mb.tube([u0 + .2, yc + r + .32, z + .32], [u1 - .2, yc + r + .32, z + .32], .016, .016, 4, .3, true);
  /* berceaux, longerons, traverses, essieu */
  mb.tint(...c.map(v => v * .7)); for (const u of [u0 + .5, u1 - .5]) mb.box(u - .07, u + .07, y + .62, yc - .42, z - .46, z + .46, 1);
  for (const s of [-1, 1]) mb.box(u0 - .12, u1 + .18, y + .5, y + .62, z + s * .5 - .05, z + s * .5 + .05, 1); for (const u of [u0, ax, u1]) mb.box(u - .04, u + .04, y + .5, y + .6, z - .5, z + .5, 1);
  mb.tint(.25, .25, .24); mb.tube([ax, y + wr, z - .9], [ax, y + wr, z + .9], .05, .05, 6, .5, true);
  /* timon en A, anneau d'attelage, béquille à roulette, coffre et jerricans */
  mb.tint(...c.map(v => v * .75)); for (const s of [-1, 1]) mb.tube([x + .08, y + .56, z], [u0 - .1, y + .56, z + s * .5], .045, .045, 6, .6, true); mb.tube([x - .05, y + .56, z], [x + .12, y + .56, z], .06, .06, 8, .3, true);
  mb.tint(.3, .3, .29); mb.tube([x + .55, y + .2, z + .1], [x + .55, y + .78, z + .1], .035, .035, 6, .4, true); mb.tube([x + .55, y + .11, z + .05], [x + .55, y + .11, z + .15], .1, .1, 8, .3, true);
  mb.tint(...c.map(v => v * .85)); mb.box(x + .62, x + 1.0, y + .62, y + .96, z - .38, z + .38, 1);
  mb.tint(.36, .4, .27); for (const s of [-1, 1]) { mb.box(x + .66, x + .86, y + .96, y + 1.42, z + s * .2 - .16, z + s * .2 + .16, .6); mb.tint(.3, .33, .22); mb.box(x + .7, x + .82, y + 1.42, y + 1.48, z + s * .2 - .04, z + s * .2 + .04, .3); mb.tint(.36, .4, .27); }
  /* roues et garde-boue */
  for (const s of [-1, 1]) { mb.tint(.13, .13, .13); mb.tube([ax, y + wr, z + s * .86], [ax, y + wr, z + s * 1.12], wr, wr, 16, .8, true); mb.tint(...c.map(v => v * .9)); mb.tube([ax, y + wr, z + s * 1.1], [ax, y + wr, z + s * 1.14], .22, .2, 10, .4, true);
    mb.tint(...c.map(v => v * .82)); const n = 7; for (let q = 0; q < n; q++) { const a0 = .18 + (Math.PI - .36) * q / n, a1 = .18 + (Math.PI - .36) * (q + 1) / n, R2 = wr + .1, p = a => [ax + Math.cos(a) * R2, y + wr + Math.sin(a) * R2]; const A = p(a0), B = p(a1); mb.face([A[0], A[1], z + s * .82], [B[0], B[1], z + s * .82], [B[0], B[1], z + s * 1.18], [A[0], A[1], z + s * 1.18], 1, [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0]); }
    mb.tint(.75, .16, .1); mb.box(u1 + .05, u1 + .12, y + .66, y + .74, z + s * .42 - .06, z + s * .42 + .06, .3); }
  /* vanne arrière (volant rouge), robinet, tuyau pendu en boucle */
  mb.tint(.3, .3, .29); mb.tube([u1 + .1, yc - .42, z - .2], [u1 + .45, yc - .42, z - .2], .05, .05, 8, .4, true); mb.tube([u1 + .42, yc - .42, z - .2], [u1 + .42, yc - .62, z - .2], .035, .03, 6, .3, true);
  mb.tube([u1 + .28, yc - .44, z - .2], [u1 + .28, yc - .28, z - .2], .018, .018, 5, .2, true);   /* [ambre r2] tige du volant (il flottait) */
  mb.tint(.72, .14, .1); mb.tube([u1 + .28, yc - .3, z - .2], [u1 + .28, yc - .27, z - .2], .1, .1, 10, .3, true);
  mb.tint(.1, .1, .1); { const pts = [[u1 + .2, yc - .1, z + .3], [u1 + .3, yc - .55, z + .38], [u1 + .28, yc - .95, z + .32], [u1 + .2, yc - .75, z + .2], [u1 + .18, yc - .25, z + .22]]; for (let q = 0; q < pts.length - 1; q++) mb.tube(pts[q], pts[q + 1], .03, .03, 5, .3, false); }
  mb.flush(k, 'ar_iron', bake);
  /* flaque d'eau dans le sable sous le robinet */
  mb.tint(.55, .5, .44); { const cx = u1 + .45, n = 9, Rr = RS('puddle:' + x.toFixed(1)), c0 = mb.v(cx, y + .015, z - .2, 0, 1, 0, cx / 2.6, z / 2.6), ring = []; for (let q = 0; q < n; q++) { const a = q / n * TAU, rr = .35 + .2 * Rr(); ring.push(mb.v(cx + Math.cos(a) * rr * 1.3, y + .015, z - .2 + Math.sin(a) * rr, 0, 1, 0, (cx + Math.cos(a) * rr) / 2.6, (z + Math.sin(a) * rr) / 2.6)); } for (let q = 0; q < n; q++) mb.tri3(c0, ring[q], ring[(q + 1) % n], 0, 1, 0); }
  mb.flush(k, 'ar_amsoil', bake, { fine: true });
  COL(k, u0 - .16, u1 + .2, y, yc + r, z - 1.14, z + 1.14, 'metal', 0); COL(k, x - .1, u0 - .16, y, y + 1.0, z - .5, z + .5, 'metal', 0);
}
/* ---------- abri ouvert (toile sur poteaux, pans relevés) : table, chaises ; collision des poteaux et de la table ---------- */
export function canopy(ctx, x0, x1, z0, z1, y, h, o = {}) {
  const { k, bake } = ctx, mb = new MB(), c = o.tone || [.62, .58, .42], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.max(2, Math.round((x1 - x0) / .7)), nz = Math.max(2, Math.round((z1 - z0) / .7));
  const hAt = (x, z) => y + h + .45 * (1 - Math.max(Math.abs(x - cx) / ((x1 - x0) / 2), Math.abs(z - cz) / ((z1 - z0) / 2))) - .05 * Math.sin(x * 2.3) * Math.sin(z * 1.7);
  for (const sd of [1, -1]) { mb.tint(...c.map(v => v * (sd > 0 ? 1 : .82))); const G = []; for (let i = 0; i <= nx; i++) { const row = []; for (let j = 0; j <= nz; j++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; row.push(mb.v(x, hAt(x, z) + (sd < 0 ? -.006 : 0), z, 0, sd, 0, x / 1.6, z / 1.6)); } G.push(row); } for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) mb.quad(G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], 0, sd, 0); }
  mb.flush(k, 'ar_amcloth', bake); (k.amShade || (k.amShade = [])).push([x0, x1, z0, z1, y + h]);
  mb.tint(.42, .4, .36); for (const [px, pz] of [[x0 + .05, z0 + .05], [x1 - .05, z0 + .05], [x0 + .05, z1 - .05], [x1 - .05, z1 - .05], [cx, z0 + .05], [cx, z1 - .05]]) { mb.tube([px, y - .05, pz], [px, hAt(px, pz), pz], .04, .04, 6, 1, true); COL(k, px - .05, px + .05, y, hAt(px, pz), pz - .05, pz + .05, 'metal', 0); } mb.flush(k, 'ar_iron', bake);
}

/* ---------- mât radio en treillis haubané ---------- */
export function mast(ctx, x, z, y, H, stakes) {
  const { k, bake } = ctx, mb = new MB(), r = .22, n = Math.round(H / .9); mb.tint(.5, .52, .48);
  for (let q = 0; q < 3; q++) { const a = q / 3 * TAU; mb.tube([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a) * r * .7, y + H, z + Math.sin(a) * r * .7], .025, .02, 4, .3, true); }
  for (let i = 0; i < n; i++) { const y0 = y + H * i / n, y1 = y + H * (i + 1) / n, f0 = 1 - .3 * i / n, f1 = 1 - .3 * (i + 1) / n; for (let q = 0; q < 3; q++) { const a = q / 3 * TAU, b = (q + 1) / 3 * TAU; mb.tube([x + Math.cos(a) * r * f0, y0, z + Math.sin(a) * r * f0], [x + Math.cos(b) * r * f1, y1, z + Math.sin(b) * r * f1], .009, .009, 3, .2, false); } }
  mb.tube([x, y + H - .2, z], [x, y + H + 2.4, z], .02, .008, 4, .3, true); for (const h of [H - .5, H + .6]) { mb.tube([x - .7, y + h, z], [x + .7, y + h, z], .012, .012, 3, .2, false); }
  mb.flush(k, 'ar_iron', bake);
  mb.tint(.3, .3, .3); for (const [sx, sz] of stakes) for (const f of [.45, .85]) { mb.tube([x, y + H * f, z], [sx, stakes.y ?? y, sz], .006, .006, 3, .2, false); } mb.flush(k, 'ar_iron', bake, { fine: false });
  COL(k, x - .3, x + .3, y, y + H, z - .3, z + .3, 'metal', 0);
}
/* ---------- filet de camouflage drapé (deux faces, alpha) sur des perches ---------- */
export function camoNet(ctx, x0, x1, z0, z1, y, h, poles, o = {}) {
  const { k, bake } = ctx, mb = new MB(), nx = Math.max(3, Math.round((x1 - x0) / .8)), nz = Math.max(3, Math.round((z1 - z0) / .8)), R = RS('net:' + x0.toFixed(1));
  const hAt = (x, z) => { let v = y + .3; for (const [px, pz, ph] of poles) { const d = Math.hypot(x - px, z - pz); v = Math.max(v, y + ph - d * .55); } const e = Math.min(x - x0, x1 - x, z - z0, z1 - z); return Math.min(v, y + .25 + e * 1.4) + .06 * Math.sin(x * 3.1 + z * 2.3); };
  for (const sd of [1, -1]) { mb.tint(...(o.tone || [.9, .88, .78]).map(v => v * (sd > 0 ? 1 : .75))); const G = []; for (let i = 0; i <= nx; i++) { const row = []; for (let j = 0; j <= nz; j++) { const x = x0 + (x1 - x0) * i / nx + (R() - .5) * .1, z = z0 + (z1 - z0) * j / nz + (R() - .5) * .1; row.push(mb.v(x, hAt(x, z) - (sd < 0 ? .01 : 0), z, 0, sd, 0, x / 2.4, z / 2.4)); } G.push(row); } for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) mb.quad(G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], 0, sd, 0); }
  mb.flush(k, 'ar_amnet', bake); (k.amShade || (k.amShade = [])).push([x0, x1, z0, z1, y + h]);
  mb.tint(.45, .38, .3); for (const [px, pz, ph] of poles) { mb.tube([px, y - .1, pz], [px, y + ph, pz], .045, .04, 6, 1, true); COL(k, px - .06, px + .06, y, y + ph, pz - .06, pz + .06, 'wood', 0); } mb.flush(k, 'ar_amwood', bake);
}
/* ---------- groupe électrogène sur patins ---------- */
export function generator(ctx, x, z, y, rot = 0) { const { k, bake } = ctx, mb = new MB(), ax = rot ? 'z' : 'x', L = 1.6, W = .9, B = (a0, a1, h0, h1, b0, b1) => ax === 'x' ? mb.box(x + a0, x + a1, y + h0, y + h1, z + b0, z + b1, 1) : mb.box(x + b0, x + b1, y + h0, y + h1, z + a0, z + a1, 1);
  mb.tint(.4, .45, .32); B(-L / 2, L / 2, .12, 1.05, -W / 2, W / 2); mb.tint(.3, .3, .3); B(-L / 2 - .05, L / 2 + .05, 0, .12, -W / 2 + .05, -W / 2 + .2); B(-L / 2 - .05, L / 2 + .05, 0, .12, W / 2 - .2, W / 2 - .05); mb.tint(.22, .22, .22); B(L / 2 - .4, L / 2 - .1, 1.05, 1.35, -.1, .1); mb.tint(.55, .5, .2); B(-L / 2 + .1, -L / 2 + .5, .4, .8, W / 2, W / 2 + .02);
  mb.flush(k, 'ar_iron', bake); ax === 'x' ? COL(k, x - L / 2, x + L / 2, y, y + 1.05, z - W / 2, z + W / 2, 'metal', 0) : COL(k, x - W / 2, x + W / 2, y, y + 1.05, z - L / 2, z + L / 2, 'metal', 0); }

/* ---------- mobilier des pièces ---------- */
export function cot(ctx, x, z, y, ax = 'x') { const { k, bake } = ctx, mb = new MB(), L = 1.9, W = .7, B = (a0, a1, h0, h1, b0, b1) => ax === 'x' ? mb.box(x + a0, x + a1, y + h0, y + h1, z + b0, z + b1, 1) : mb.box(x + b0, x + b1, y + h0, y + h1, z + a0, z + a1, 1);
  mb.tint(.34, .34, .3); for (const a of [-L / 2 + .1, 0, L / 2 - .1]) { B(a - .02, a + .02, 0, .42, -W / 2, -W / 2 + .03); B(a - .02, a + .02, 0, .42, W / 2 - .03, W / 2); } B(-L / 2, L / 2, .38, .42, -W / 2, -W / 2 + .03); B(-L / 2, L / 2, .38, .42, W / 2 - .03, W / 2); mb.flush(k, 'ar_iron', bake, { fine: true });
  mb.tint(.42, .45, .3); B(-L / 2 + .03, L / 2 - .03, .4, .43, -W / 2 + .03, W / 2 - .03); mb.tint(.55, .5, .38); B(-L / 2 + .15, .3, .43, .5, -W / 2 + .05, W / 2 - .05); mb.tint(.9, .88, .8); B(L / 2 - .5, L / 2 - .1, .43, .54, -W / 2 + .1, W / 2 - .1); mb.flush(k, 'ar_amcloth', bake);
  ax === 'x' ? COL(k, x - L / 2, x + L / 2, y, y + .5, z - W / 2, z + W / 2, 'wood', 0) : COL(k, x - W / 2, x + W / 2, y, y + .5, z - L / 2, z + L / 2, 'wood', 0); }
export function table(ctx, x, z, y, L, W, o = {}) { const { k, bake } = ctx, mb = new MB(), H = o.h ?? .78; mb.tint(.6, .46, .33); mb.box(x - L / 2, x + L / 2, y + H - .05, y + H, z - W / 2, z + W / 2, 1.3); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mb.box(x + a * (L / 2 - .08) - .035, x + a * (L / 2 - .08) + .035, y, y + H - .05, z + b * (W / 2 - .08) - .035, z + b * (W / 2 - .08) + .035, 1.3, 'y'); mb.flush(k, 'ar_amwood', bake);
  if (o.map) { mb.tint(.92, .9, .8); mb.box(x - L / 2 + .1, x + L / 2 - .15, y + H, y + H + .006, z - W / 2 + .08, z + W / 2 - .1, 1, 'y'); mb.flush(k, 'ar_amcloth', bake); /* carte sans écriture : courbes de niveau, oued, routes, repères */ mb.tint(.55, .42, .3); for (let q = 0; q < 6; q++) { const r = .1 + q * .07; for (let a = 0; a < 12; a++) { const a0 = a / 12 * TAU, a1 = (a + 1) / 12 * TAU, cx = x - L * .15, cz = z; mb.box(Math.min(cx + Math.cos(a0) * r, cx + Math.cos(a1) * r) - .004, Math.max(cx + Math.cos(a0) * r, cx + Math.cos(a1) * r) + .004, y + H + .006, y + H + .008, Math.min(cz + Math.sin(a0) * r * .7, cz + Math.sin(a1) * r * .7) - .004, Math.max(cz + Math.sin(a0) * r * .7, cz + Math.sin(a1) * r * .7) + .004, 1, 'y'); } }
      mb.tint(.25, .35, .6); for (let q = 0; q < 8; q++) { const a = x - L / 2 + .15 + q * (L - .3) / 8; mb.box(a, a + (L - .3) / 8, y + H + .006, y + H + .009, z + .1 * Math.sin(q * .9) - .008, z + .1 * Math.sin(q * .9) + .008, 1, 'y'); } mb.tint(.7, .15, .1); for (let q = 0; q < 4; q++) { const a = x - L / 4 + q * .2, b = z - .15 + q * .08; mb.box(a - .02, a + .02, y + H + .006, y + H + .03, b - .02, b + .02, 1, 'y'); } mb.flush(k, 'ar_plant', bake, { fine: true }); }
  COL(k, x - L / 2, x + L / 2, y, y + H, z - W / 2, z + W / 2, 'wood', 0); }
export function radio(ctx, x, z, y, rot = 0) { const { k, bake } = ctx, mb = new MB(); mb.tint(.32, .36, .26); mb.box(x - .22, x + .22, y, y + .3, z - .15, z + .15, 1); mb.tint(.15, .15, .15); for (let q = 0; q < 4; q++) mb.tube(rot ? [x - .1 + q * .07, y + .2, z - .15] : [x - .15, y + .2, z - .1 + q * .07], rot ? [x - .1 + q * .07, y + .2, z - .18] : [x - .18, y + .2, z - .1 + q * .07], .015, .015, 5, .2, true); mb.tube([x + .15, y + .3, z + .1], [x + .17, y + 1.2, z + .1], .005, .003, 3, .2, false); mb.flush(k, 'ar_iron', bake, { fine: true }); }
export function chest(ctx, x, z, y, L, W, H, rot = 0) { const { k, bake } = ctx, mb = new MB(), hx = rot ? W / 2 : L / 2, hz = rot ? L / 2 : W / 2; mb.tint(.55, .38, .25); mb.box(x - hx, x + hx, y, y + H, z - hz, z + hz, 1.3, 'y'); mb.tint(.62, .44, .28); mb.box(x - hx - .015, x + hx + .015, y + H - .1, y + H + .02, z - hz - .015, z + hz + .015, 1.3, 'y'); mb.flush(k, 'ar_amwood', bake); mb.tint(.75, .6, .3); for (const f of [-.3, .3]) mb.box(rot ? x - hx - .02 : x + f * L - .03, rot ? x + hx + .02 : x + f * L + .03, y, y + H + .02, rot ? z + f * L - .03 : z - hz - .02, rot ? z + f * L + .03 : z + hz + .02, 1, 'y'); mb.flush(k, 'ar_iron', bake, { fine: true }); COL(k, x - hx, x + hx, y, y + H, z - hz, z + hz, 'wood', 0); }
export function lamp(ctx, A, x, y, z, hang = true) { const { k } = ctx; A.lantern(x, y, z); if (hang) { A.begin('ar_iron'); A.tint(.25, .25, .25); A.rod(x, y + .3, z, x, y + .55, z, .006, 3); A.end(true); } }
/* abreuvoir de terre (collision) */
export function trough(ctx, x0, x1, z0, z1, y, water) { const { k, bake } = ctx, mb = new MB(); mb.tint(.92, .86, .76); const t = .14; for (const [a, b, c, d] of [[x0, x1, z0, z0 + t], [x0, x1, z1 - t, z1], [x0, x0 + t, z0 + t, z1 - t], [x1 - t, x1, z0 + t, z1 - t]]) mb.box(a, b, y, y + .55, c, d, 2.6, 'y'); mb.box(x0 + t, x1 - t, y, y + .12, z0 + t, z1 - t, 2.6, 'y'); mb.flush(k, 'ar_amplaster', bake); if (water) { mb.tint(1, 1, 1); mb.face([x0 + t, y + .4, z0 + t], [x1 - t, y + .4, z0 + t], [x1 - t, y + .4, z1 - t], [x0 + t, y + .4, z1 - t], 2, [0, 1, 0]); mb.flush(k, 'ar_water_cave', bake); } COL(k, x0, x1, y - .06, y + .55, z0, z1, 'concrete', 0); }
