/* FRONT ZÉRO — map-pieces.js : pièces de décor réutilisables par toutes les cartes du Kit (maps.js et maps-*.js). [notes-1203]
   Pur : ni three ni DOM (testable sous Node). Une pièce n'écrit que dans le Kit qu'on lui donne : k.ops (rendu), k.col (collision), k.crate,
   k.rises (marches), k.cargo (intérieurs de conteneurs, lus par map-furnish-plan et engine-props). Aucun tirage dans k.r : remplacer un ancien
   appel par une pièce d'ici ne déplace ni les arbres, ni les gravats, ni le contour de la carte.
   Rendu : opérations 'g' (géométrie déjà en coordonnées monde) dans des matériaux existants (cont0..3, steel, pal à couleurs par sommet,
   ou le matériau demandé) : un lot par matériau pour toute la carte, aucune texture ni lumière nouvelle.

   openContainer(k, x, z, rot, y, c, o) : conteneur de 20 pieds qu'on visite (même emprise et mêmes paramètres que Kit.container).
   openStairs(k, x, z, w, dir, y0, y1, m, o) : escalier sur limons et poteaux, marches ajourées (même emprise et mêmes paramètres que Kit.stairs).
   detailedVehicle(k, type, x, z, rot, o) : camion, blindé, voiture ou tracteur détaillé (modèle de vehicle-models.js dessiné par map-vehicles.js).
   clothesLine(k, ax, az, bx, bz, y, o) : câble tendu entre deux murs, avec ou sans linge étendu.
   propKit(k) : petit mobilier (palettes, caisses, charges filmées, fûts, balles de foin, tas de bois, étal, appentis, chariot élévateur). */

const WHITE = [1, 1, 1], UNIT = [[[0, 0], [0, 1], [1, 1], [1, 0]], [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [1, 0], [1, 1], [0, 1]]];       /* uvs < 0 : texture entière sur chaque face (caisses) */
/* couleurs de sommets en linéaire, comme THREE.Color(hex) de la palette de maps.js (sinon tout sort délavé) */
const lin = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4), hex = h => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const A = (a, n) => ({ array: a, count: a.length / n, itemSize: n, getX(i) { return a[i * n] }, getY(i) { return a[i * n + 1] }, getZ(i) { return a[i * n + 2] } });

/* Petit maillage : faces planes, ordre des sommets corrigé d'après la normale voulue (N), UV et couleurs facultatives. */
class Mesh {
  constructor(vc) { this.p = []; this.n = []; this.u = []; this.c = vc ? [] : null; this.i = []; }
  face(P, N, uv, col) {
    const a = P[0], b = P[1], c = P[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l; const fl = !!N && nx * N[0] + ny * N[1] + nz * N[2] < 0; if (fl) { nx = -nx; ny = -ny; nz = -nz; }
    const b0 = this.p.length / 3, m = P.length;
    for (let k = 0; k < m; k++) { const q = P[k]; this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); if (uv) this.u.push(uv[k][0], uv[k][1]); else this.u.push(0, 0); if (this.c) { const cc = col ? (Array.isArray(col[0]) ? col[k] : col) : WHITE; this.c.push(cc[0], cc[1], cc[2]); } }
    for (let k = 1; k < m - 1; k++) fl ? this.i.push(b0, b0 + k + 1, b0 + k) : this.i.push(b0, b0 + k, b0 + k + 1);
  }
  /* face à normales par sommet (cylindres lisses) ; l'ordre des sommets suit la normale moyenne */
  faceS(P, NS, col) {
    const a = P[0], b = P[1], c = P[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; let sx = 0, sy = 0, sz = 0; for (const n of NS) { sx += n[0]; sy += n[1]; sz += n[2]; }
    const fl = nx * sx + ny * sy + nz * sz < 0, b0 = this.p.length / 3, m = P.length;
    for (let k = 0; k < m; k++) { const q = P[k], n = NS[k]; this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.u.push(0, 0); if (this.c) { const cc = col ? (Array.isArray(col[0]) ? col[k] : col) : WHITE; this.c.push(cc[0], cc[1], cc[2]); } }
    for (let k = 1; k < m - 1; k++) fl ? this.i.push(b0, b0 + k + 1, b0 + k) : this.i.push(b0, b0 + k, b0 + k + 1);
  }
  /* boîte : T (facultatif) place un point local, D une direction ; skip : faces omises (1 -x, 2 +x, 4 -y, 8 +y, 16 -z, 32 +z) */
  box(x0, x1, y0, y1, z0, z1, col, skip = 0, T = null, D = null, uvs = 0) {
    const t = T || (p => p), d = D || (v => v), F = [[0, -1, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]], [0, 1, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]],
      [1, -1, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]], [1, 1, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
      [2, -1, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]], [2, 1, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]]];
    F.forEach(([ax, s, P], f) => { if (skip & (1 << f)) return; const N = [0, 0, 0]; N[ax] = s; const uv = uvs > 0 ? P.map(q => ax === 0 ? [q[2] / uvs, q[1] / uvs] : ax === 1 ? [q[0] / uvs, q[2] / uvs] : [q[0] / uvs, q[1] / uvs]) : uvs < 0 ? UNIT[ax] : null; this.face(P.map(t), d(N), uv, col); });
  }
  /* opération 'g' en coordonnées monde : X, Z + rotation (cs, sn) ; local x -> monde x*cs + z*sn, local z -> -x*sn + z*cs */
  op(m, X, Z, cs = 1, sn = 0) {
    const nV = this.p.length / 3; if (!nV) return null;
    const P = new Float32Array(nV * 3), N = new Float32Array(nV * 3), U = Float32Array.from(this.u), C = this.c ? Float32Array.from(this.c) : null, I = Uint32Array.from(this.i);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < nV; i++) { const lx = this.p[i * 3], ly = this.p[i * 3 + 1], lz = this.p[i * 3 + 2], wx = X + lx * cs + lz * sn, wz = Z - lx * sn + lz * cs; P[i * 3] = wx; P[i * 3 + 1] = ly; P[i * 3 + 2] = wz;
      const nx = this.n[i * 3], nz = this.n[i * 3 + 2]; N[i * 3] = nx * cs + nz * sn; N[i * 3 + 1] = this.n[i * 3 + 1]; N[i * 3 + 2] = -nx * sn + nz * cs;
      if (wx < x0) x0 = wx; if (wx > x1) x1 = wx; if (ly < y0) y0 = ly; if (ly > y1) y1 = ly; if (wz < z0) z0 = wz; if (wz > z1) z1 = wz; }
    const at = { position: A(P, 3), normal: A(N, 3), uv: A(U, 2) }; if (C) at.color = A(C, 3);
    return { t: 'g', m, g: { attributes: at, index: { count: I.length, getX(i) { return I[i] } } }, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: Math.max(.05, (y1 - y0) / 2), fine: 0 };
  }
}
/* panneau ondulé vertical : ax = axe de la normale (0 = x, 2 = z), pl = plan des crêtes, sg = sens de la normale, u0..u1 le long de l'autre axe,
   y0..y1, D = profondeur des creux (vers -sg), pas ~ P ; uvf(u, y) -> [U, V] ; colf(u, y) -> couleur */
function corr(M, ax, pl, sg, u0, u1, y0, y1, D, P, uvf, colf) {
  const nn = Math.max(1, Math.round((u1 - u0) / P)), st = (u1 - u0) / nn, seq = [];
  for (let i = 0; i <= nn; i++) { const u = u0 + i * st; seq.push([u, 0]); if (i < nn) seq.push([u + st * .18, 0], [u + st * .3, D], [u + st * .7, D], [u + st * .82, 0]); }
  const pt = (u, d, y) => ax === 0 ? [pl - sg * d, y, u] : [u, y, pl - sg * d], N = ax === 0 ? [sg, 0, 0] : [0, 0, sg];
  for (let i = 0; i + 1 < seq.length; i++) { const [ua, da] = seq[i], [ub, db] = seq[i + 1];
    M.face([pt(ua, da, y0), pt(ub, db, y0), pt(ub, db, y1), pt(ua, da, y1)], N, uvf ? [uvf(ua, y0), uvf(ub, y0), uvf(ub, y1), uvf(ua, y1)] : null, colf ? [colf(ua, y0), colf(ub, y0), colf(ub, y1), colf(ua, y1)] : null); }
}
/* repère d'une pièce posée en quart de tour : axe local a (x local) vers 'x+', 'x-', 'z+' ou 'z-' ; b = z local */
const FRAME = { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, -1], 'z-': [0, 1] };
const toWorld = (X, Z, cs, sn) => (a, b) => [X + a * cs + b * sn, Z - a * sn + b * cs];
const wbox = (X, Z, cs, sn, a0, a1, b0, b1) => { const w = toWorld(X, Z, cs, sn), p = w(a0, b0), q = w(a1, b1); return [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])]; };

/* ===================================================================================================================================
   CONTENEUR QU'ON VISITE
   openContainer(k, x, z, rot, y = 0, c = 0, o = {})
     x, z, rot, y, c : comme Kit.container (centre, rot = axe long selon z, hauteur de pose, couleur 0..3 = cont0..cont3).
     o.door  : +1 (défaut) portes au bout + de l'axe long, -1 au bout -.
     o.hinge : +1 / -1 côté du battant grand ouvert (défaut : choisi pour que la grille de navigation passe la porte).
     o.ajar  : angle (degrés) du battant entrouvert (défaut : 16 à 46°, le plus petit qui laisse passer les bots).
     o.cargo : false = vide ; défaut quelques caisses au fond.
   Emprise, hauteur et plancher de collision au sol identiques à l'ancien bloc (le sol de la caisse reprend la boîte d'origine) ; murs de 10 cm
   (balles arrêtées comme avant : penR = 0), plancher à 15 cm, porte 2,18 × 2,23 m, un battant à 90° le long du flanc, l'autre entrouvert.
   Rend { x0, x1, z0, z1, dx, dz } (dx, dz : devant la porte) ; l'intérieur est noté dans k.cargo.
   =================================================================================================================================== */
const CL = 6.1, CW = 2.44, CH = 2.6, POST = .13, FLOOR = .15, WALL = .1, ROOF = .1, HEAD = .2, SILL = .12, LT = .045, PIV = CW / 2 - POST + LT;
const CCOL = [0x4f5b3a, 0x74402a, 0x37505e, 0x85703f].map(hex), WOOD = hex(0x6d5b39), STEEL = 'steel';
const navOff = k => k && typeof k.size === 'number' ? ((((-(k.size + 1) + .25) % .5) + .5) % .5) : .25;
/* battant fermé (repère canonique, pivot côté +b) : a dans [L/2-LT, L/2], b dans [.006, CW/2-POST], tourné de th vers l'extérieur autour de (L/2, PIV) */
const leafT = (th, sb) => { const c = Math.cos(th), s = Math.sin(th);
  return { T: p => { const ra = p[0] - CL / 2, rb = p[2] - PIV; return [CL / 2 + ra * c - rb * s, p[1], sb * (PIV + ra * s + rb * c)] },
    D: v => [v[0] * c - v[2] * s, v[1], sb * (v[0] * s + v[2] * c)] } };
function leafBoxes(th, sb) {
  const { T } = leafT(th, sb), out = [], n = Math.abs(Math.sin(2 * th)) < 1e-3 ? 1 : 3, b0 = .006, b1 = CW / 2 - POST;
  for (let i = 0; i < n; i++) { const u0 = b0 + (b1 - b0) * i / n, u1 = b0 + (b1 - b0) * (i + 1) / n; let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9;
    for (const ra of [CL / 2 - LT, CL / 2 + .065]) for (const rb of [u0, u1]) { const q = T([ra, 0, rb]); a0 = Math.min(a0, q[0]); a1 = Math.max(a1, q[0]); c0 = Math.min(c0, q[2]); c1 = Math.max(c1, q[2]); }
    out.push([a0, a1, c0, c1]); }
  return out;
}
export function openContainer(k, x, z, rot, y = 0, c = 0, o = {}) {
  const dr = (o.door || 1) < 0 ? -1 : 1, cs = rot ? 0 : dr, sn = rot ? -dr : 0, ci = ((c % 4) + 4) % 4, m = 'cont' + ci, base = CCOL[ci], hL = CL / 2, hW = CW / 2;
  const WB = (a0, a1, b0, b1) => wbox(x, z, cs, sn, a0, a1, b0, b1);
  const col = (a0, a1, y0, y1, b0, b1) => { const q = WB(a0, a1, b0, b1), s = k.col(q[0], q[1], y0, y1, q[2], q[3], 'metal'); s.penR = 0; return s; };
  /* --- battants : côté grand ouvert (90°) et angle du second, pour qu'une case de navigation (0,5 m, marge 0,4) passe entre eux --- */
  let sA = o.hinge ? (o.hinge < 0 ? -1 : 1) : 0, th = o.ajar !== undefined ? o.ajar * Math.PI / 180 : -1;
  if (th < 0) {
    const off = navOff(k), sb = rot ? sn : cs, Wc = rot ? x : z, CLR = .415, sides = sA ? [sA] : [1, -1];
    const fits = (lo, hi) => { if (hi < lo) return false; const w0 = Math.min(Wc + sb * lo, Wc + sb * hi), w1 = Math.max(Wc + sb * lo, Wc + sb * hi), q = Math.ceil((w0 - off) / .5 - 1e-9); return off + q * .5 <= w1 + 1e-9; };
    search: for (let d = 16; d <= 46; d++) for (const s of sides) { const t = d * Math.PI / 180; let bB = -1e9; for (const q of leafBoxes(t, -1)) bB = Math.max(bB, q[3]);
      const lo = bB + CLR, hi = hW - POST - CLR; if (s > 0 ? fits(lo, hi) : fits(-hi, -lo)) { sA = s; th = t; break search; } }
    if (th < 0) { th = 30 * Math.PI / 180; if (!sA) sA = 1; }
  }
  if (!sA) sA = 1;
  const angA = Math.PI / 2, angB = th;
  /* --- collisions : d'abord le plancher sur toute l'emprise (gravats de Kit.scatter et k.free inchangés), puis la coque --- */
  col(-hL, hL, y, y + FLOOR, -hW, hW);
  for (const s of [-1, 1]) col(-hL, hL, y + FLOOR, y + CH, s > 0 ? hW - WALL : -hW, s > 0 ? hW : -hW + WALL);
  col(-hL, -hL + WALL, y + FLOOR, y + CH, -hW + WALL, hW - WALL);
  col(-hL, hL, y + CH - ROOF, y + CH, -hW, hW);
  for (const s of [-1, 1]) col(hL - POST, hL, y + FLOOR, y + CH, s > 0 ? hW - POST : -hW, s > 0 ? hW : -hW + POST);
  col(hL - POST, hL, y + CH - HEAD, y + CH, -hW + POST, hW - POST);
  for (const [s, t] of [[sA, angA], [-sA, angB]]) for (const q of leafBoxes(t, s)) col(q[0], q[1], y + SILL + .01, y + CH - HEAD - .01, q[2], q[3]);
  /* --- rendu --- */
  const SK = new Mesh(false), ST = new Mesh(false), IN = new Mesh(true), y0 = y + SILL, y1 = y + CH - .1;
  /* flancs extérieurs : même UV que la boîte d'origine (marquage une fois par flanc, lisible) */
  for (const s of [-1, 1]) corr(SK, 2, s * hW, s, -hL + POST, hL - POST, y0, y1, .028, .3, (u, v) => [s > 0 ? (u + hL) / CL : (hL - u) / CL, (v - y) / CH], null);
  corr(SK, 0, -hL, -1, -hW + POST, hW - POST, y0, y1, .028, .3, (u, v) => [.58 + .4 * (u + hW) / CW, (v - y) / CH], null);
  SK.face([[-hL, y + CH, -hW], [hL, y + CH, -hW], [hL, y + CH, hW], [-hL, y + CH, hW]], [0, 1, 0], [[0, 0], [1, 0], [1, .7], [0, .7]]);
  if (y > .01) SK.face([[-hL, y, -hW], [hL, y, -hW], [hL, y, hW], [-hL, y, hW]], [0, -1, 0], [[0, 0], [1, 0], [1, .7], [0, .7]]);
  /* ossature : montants d'angle, longerons haut et bas, traverses des bouts, pièces de coin */
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const a0 = sa > 0 ? hL - POST : -hL - .012, a1 = sa > 0 ? hL + .012 : -hL + POST, b0 = sb > 0 ? hW - POST : -hW - .012, b1 = sb > 0 ? hW + .012 : -hW + POST;
    ST.box(a0, a1, y, y + CH, b0, b1, null, y < .01 ? 4 : 0);
    for (const[c0, c1] of [[y, y + .12], [y + CH - .12, y + CH + .02]]) ST.box(sa > 0 ? hL - .17 : -hL - .016, sa > 0 ? hL + .016 : -hL + .17, c0, c1, sb > 0 ? hW - .17 : -hW - .016, sb > 0 ? hW + .016 : -hW + .17, null, c0 < .01 ? 4 : 0);
  }
  for (const s of [-1, 1]) { ST.box(-hL + POST, hL - POST, y, y + SILL, s > 0 ? hW - .08 : -hW - .01, s > 0 ? hW + .01 : -hW + .08, null, y < .01 ? 4 : 0); ST.box(-hL + POST, hL - POST, y + CH - .1, y + CH + .02, s > 0 ? hW - .1 : -hW - .01, s > 0 ? hW + .01 : -hW + .1); }
  ST.box(-hL - .01, -hL + .08, y, y + SILL, -hW + POST, hW - POST, null, y < .01 ? 4 : 0); ST.box(-hL - .01, -hL + .1, y + CH - .1, y + CH + .02, -hW + POST, hW - POST);
  ST.box(hL - POST, hL + .01, y, y + SILL, -hW + POST, hW - POST, null, y < .01 ? 4 : 0); ST.box(hL - POST, hL + .01, y + CH - HEAD, y + CH + .02, -hW + POST, hW - POST);
  /* battants : tôle ondulée dehors, face lisse dedans, deux barres de fermeture à poignée, quatre charnières */
  const ly0 = y + SILL + .01, ly1 = y + CH - HEAD - .01, lb0 = .006, lb1 = hW - POST;
  for (const [s, t] of [[sA, angA], [-sA, angB]]) {
    const { T, D } = leafT(t, s), uvE = (u, v) => [.58 + .4 * (hW - s * u) / CW, (v - y) / CH], P = (a, yy, b) => T([a, yy, b]);
    const L0 = new Mesh(false); corr(L0, 0, hL, 1, lb0, lb1, ly0, ly1, .022, .27, uvE, null);
    for (let i = 0; i < L0.p.length; i += 3) { const q = T([L0.p[i], L0.p[i + 1], L0.p[i + 2]]); L0.p[i] = q[0]; L0.p[i + 2] = q[2]; }
    for (let f = 0; f < L0.i.length; f += 6) { const b = L0.i[f], pts = [0, 1, 2, 3].map(j => [L0.p[(b + j) * 3], L0.p[(b + j) * 3 + 1], L0.p[(b + j) * 3 + 2]]), n0 = [L0.n[b * 3], 0, L0.n[b * 3 + 2]];
      SK.face(pts, D(n0), [0, 1, 2, 3].map(j => [L0.u[(b + j) * 2], L0.u[(b + j) * 2 + 1]])); }
    SK.face([P(hL - LT, ly0, lb0), P(hL - LT, ly0, lb1), P(hL - LT, ly1, lb1), P(hL - LT, ly1, lb0)], D([-1, 0, 0]), [[.6, 0], [.95, 0], [.95, .62], [.6, .62]].map(q => [q[0], q[1]]));
    ST.box(hL - LT, hL, ly0, ly1, lb0, lb0 + .02, null, 0, T, D); ST.box(hL - LT, hL, ly0, ly1, lb1 - .02, lb1, null, 0, T, D);
    ST.box(hL - LT, hL, ly0, ly0 + .02, lb0, lb1, null, 0, T, D); ST.box(hL - LT, hL, ly1 - .02, ly1, lb0, lb1, null, 0, T, D);
    for (const u of [.27, .74]) { const bc = lb0 + (lb1 - lb0) * u; ST.box(hL + .028, hL + .062, ly0 + .03, ly1 + .06, bc - .017, bc + .017, null, 0, T, D);
      for (const yy of [ly0 + .25, (ly0 + ly1) / 2, ly1 - .25]) ST.box(hL, hL + .066, yy - .03, yy + .03, bc - .04, bc + .04, null, 0, T, D);
      const he = bc + (u < .5 ? .26 : -.26); ST.box(hL + .03, hL + .07, y + 1.02, y + 1.06, Math.min(bc, he), Math.max(bc, he), null, 0, T, D); }
    for (const yy of [ly0 + .2, ly0 + .85, ly1 - .85, ly1 - .2]) ST.box(hL - .01, hL + .05, yy - .06, yy + .06, lb1 - .02, lb1 + .05, null, 0, T, D);
  }
  /* intérieur : tôle peinte assombrie vers le fond, plafond, plancher en planches */
  const ib = hW - WALL, ia0 = -hL + WALL, ia1 = hL - POST, fy = y + FLOOR, cy = y + CH - ROOF;
  const dim = (a, yy, k0, k1) => { const t = Math.max(0, Math.min(1, (a + hL) / CL)), v = Math.max(0, Math.min(1, (yy - y) / CH)); return mul(base, (k0 + k1 * t) * (.7 + .3 * v)); };
  for (const s of [-1, 1]) corr(IN, 2, s * ib, -s, ia0, ia1, fy, cy, .028, .42, null, (u, v) => dim(u, v, .34, .38));
  corr(IN, 0, ia0, 1, -ib, ib, fy, cy, .028, .42, null, (u, v) => dim(ia0, v, .3, 0));
  IN.face([[ia0, cy, -ib], [ia1, cy, -ib], [ia1, cy, ib], [ia0, cy, ib]], [0, -1, 0], null, [dim(ia0, cy, .28, .3), dim(ia1, cy, .28, .3), dim(ia1, cy, .28, .3), dim(ia0, cy, .28, .3)]);
  const NP = 8, pw = 2 * ib / NP, h0 = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  for (let i = 0; i < NP; i++) { const b0 = -ib + i * pw, b1 = b0 + pw - .008, vk = .86 + .26 * ((h0 * 7.3 + i * .618) % 1), cA = mul(WOOD, vk * .5), cB = mul(WOOD, vk * .9);
    IN.face([[ia0, fy, b0], [hL, fy, b0], [hL, fy, b1], [ia0, fy, b1]], [0, 1, 0], null, [cA, cB, cB, cA]);
    IN.face([[ia0, fy, b1], [hL, fy, b1], [hL, fy, b1 + .008], [ia0, fy, b1 + .008]], [0, 1, 0], null, mul(WOOD, .25)); }
  IN.face([[hL, y + SILL, -ib], [hL, fy, -ib], [hL, fy, ib], [hL, y + SILL, ib]], [1, 0, 0], null, mul(WOOD, .5));
  for (const [M, mat] of [[SK, m], [ST, STEEL], [IN, 'pal']]) { const op = M.op(mat, x, z, cs, sn); if (op) { op.pc = 'container'; k.ops.push(op); } }
  /* chargement : caisses au fond, jamais dans l'axe de la porte (choix tiré de la position, pas du hasard de la carte) ; texture des caisses,
     un seul lot pour tous les conteneurs de la carte (des Kit.crate ajoutaient un lot adouci par quartier : 15 appels de dessin sur le Port) */
  if (o.cargo !== false) {
    const v = Math.floor(h0 * 3), side = -sA, CR = new Mesh(false), crate = (a, b, s, h, yb) => { CR.box(a - s / 2, a + s / 2, yb, yb + h, b - s / 2, b + s / 2, null, 4, null, null, -1); const q = col(a - s / 2, a + s / 2, yb, yb + h, b - s / 2, b + s / 2); q.surface = 'wood'; delete q.penR; };
    const h1 = v === 2 ? 1.25 : 1.1; crate(ia0 + .58, side * (ib - .58), 1.1, h1, fy);
    if (v !== 1) crate(ia0 + .45, -side * (ib - .45), .86, .8, fy);
    if (v !== 0) crate(ia0 + .58, side * (ib - .58), .8, .62, fy + h1);
    if (v === 0) crate(ia0 + 1.62, side * (ib - .45), .86, .86, fy);
    const op = CR.op('crate', x, z, cs, sn); if (op) { op.pc = 'container'; k.ops.push(op); }
  }
  const fp = WB(-hL, hL, -hW, hW), dp = toWorld(x, z, cs, sn)(hL + 1.4, 0), out = { x0: fp[0], x1: fp[1], z0: fp[2], z1: fp[3], y0: y, y1: y + CH, dx: dp[0], dz: dp[1] };
  (k.cargo || (k.cargo = [])).push(out);
  return out;
}

/* ===================================================================================================================================
   ESCALIER SUR STRUCTURE
   openStairs(k, x, z, w, dir, y0, y1, m = 'plate', o = {}) : mêmes x, z, w, dir, y0, y1, m que Kit.stairs (même nombre de marches, même emprise,
   même pente) ; rend la longueur de la volée.
     o.dep   : giron (défaut .42, comme Kit.stairs).
     o.frame : matériau des limons, poteaux et rampes (défaut 'steel' ; 'woodD' pour un escalier de bois).
     o.rails : côtés qui reçoivent une rampe, en coordonnées monde : 'x-', 'x+', 'z-', 'z+' (chaîne ou tableau) ; défaut aucune.
               Ne jamais mettre de rampe du côté où l'on sort de l'escalier en haut (palier latéral).
     o.posts : false = aucun poteau (la volée s'appuie déjà sur une structure existante).
   Collision : chaque marche est une dalle de 10 cm (la première est pleine jusqu'au sol) ; on passe dessous là où la hauteur le permet.
   Poteaux posés seulement là où rien n'occupe déjà le sol.
   =================================================================================================================================== */
const SW = .07, TH = .1;
const sideSign = (dir, side) => { const [cs, sn] = FRAME[dir], ax = side[0], sg = side[1] === '+' ? 1 : -1; /* monde = (a cs + b sn, -a sn + b cs) : composante b */ const bx = sn, bz = cs; return ax === 'x' ? (bx ? Math.sign(bx) * sg : 0) : (bz ? Math.sign(bz) * sg : 0); };
export function openStairs(k, x, z, w, dir, y0, y1, m = 'plate', o = {}) {
  const n = Math.ceil((y1 - y0) / .27 - 1e-6), r = (y1 - y0) / n, dep = o.dep || .42, run = n * dep, [cs, sn] = FRAME[dir], fm = o.frame || STEEL, hw = w / 2, ns0 = k.solids.length;
  k.rises.push(r);
  const WB = (a0, a1, b0, b1) => wbox(x, z, cs, sn, a0, a1, b0, b1);
  const col = (a0, a1, yy0, yy1, b0, b1, surf) => { const q = WB(a0, a1, b0, b1); return k.col(q[0], q[1], yy0, yy1, q[2], q[3], surf); };
  const surf = /wood/.test(m) ? 'wood' : /plate|steel|corr|rust|frame/.test(m) ? 'metal' : 'concrete', fsurf = /wood/.test(fm) ? 'wood' : 'metal';
  /* marches : dalle de 10 cm (collision), plateau dessiné entre les limons, cornière de nez et raidisseur arrière */
  const FR = new Mesh(false), wood = /wood/.test(fm), uvs = wood ? 1.6 : 0;
  for (let i = 0; i < n; i++) { const p = i * dep, q = p + dep, top = y0 + r * (i + 1);
    const st = col(p, q, i ? top - TH : y0, top, -hw, hw, surf); if (y0 === 0) st.scat = 1;       /* Kit.scatter : même liste qu'avec les anciennes marches pleines */
    const t = WB(p, q, -hw + SW, hw - SW); k.vis(t[0], t[1], top - .05, top, t[2], t[3], m);
    FR.box(p, p + .05, top - TH, top - .05, -hw + SW, hw - SW, null, 0, null, null, uvs); FR.box(q - .05, q, top - TH + .02, top - .05, -hw + SW, hw - SW, null, 0, null, null, uvs); }
  /* limons : bande inclinée de 28 cm sous la ligne des nez, coupée d'aplomb en bas et à l'horizontale au palier */
  const slope = r / dep, ft = p => Math.min(y0 + r + .05 + slope * p, y1 + .05), DS = .3, fb = p => Math.max(y0, ft(p) - DS);
  const pc = (y1 - y0 - r) / slope, pb = Math.max(0, (DS - r - .05) / slope), prof = [[0, y0], [0, ft(0)], [pc, y1 + .05], [run, y1 + .05], [run, y1 + .05 - DS], [pc, y1 + .05 - DS], [pb, y0]];
  for (const s of [-1, 1]) { const b0 = s > 0 ? hw - SW : -hw, b1 = s > 0 ? hw : -hw + SW, P0 = prof.map(([p, yy]) => [p, yy, b0]), P1 = prof.map(([p, yy]) => [p, yy, b1]), uvf = q => uvs ? [q[0] / uvs, q[1] / uvs] : [0, 0];
    /* deux morceaux convexes : la partie en pente, puis le bout horizontal au palier */
    for (const ids of [[0, 1, 2, 5, 6], [5, 2, 3, 4]]) { const Q0 = ids.map(i => P0[i]), Q1 = ids.map(i => P1[i]); FR.face(Q0, [0, 0, -1], Q0.map(uvf)); FR.face(Q1, [0, 0, 1], Q1.map(uvf)); }
    /* chants : le profil tourne dans le sens horaire (p, y), normale sortante (-ey, ex) */
  for (let i = 0; i < prof.length; i++) { const j = (i + 1) % prof.length, ex = prof[j][0] - prof[i][0], ey = prof[j][1] - prof[i][1]; FR.face([P0[i], P0[j], P1[j], P1[i]], [-ey, ex, 0], [[0, 0], [Math.hypot(ex, ey) / (uvs || 1), 0], [Math.hypot(ex, ey) / (uvs || 1), .07], [0, .07]]); } }
  /* poteaux sous la volée (haut, puis tous les 3 m tant qu'ils dépassent 80 cm), traverses, platines ; jamais sur un solide existant */
  if (o.posts !== false) {
    const at = [run - .12]; for (let p = run - 3.1; p > 1; p -= 3) if (fb(p) - y0 > .8) at.push(p);
    for (const p of at) { const hgt = fb(p); if (hgt - y0 < .5) continue; const put = [];
      for (const s of [-1, 1]) { const b = s * (hw - SW / 2), q = WB(p - .05, p + .05, b - .05, b + .05); if (k.solids.some((S, j) => j < ns0 && q[0] < S.x1 + .3 && q[1] > S.x0 - .3 && q[2] < S.z1 + .3 && q[3] > S.z0 - .3 && S.y0 < y0 + 1 && S.y1 > y0 + .05)) continue; put.push(b); }
      for (const b of put) { col(p - .05, p + .05, y0, hgt, b - .05, b + .05, fsurf); FR.box(p - .05, p + .05, y0, hgt, b - .05, b + .05, null, y0 < .01 ? 4 : 0, null, null, uvs); FR.box(p - .11, p + .11, y0, y0 + .02, b - .11, b + .11, null, 4); }
      if (put.length === 2) { FR.box(p - .05, p + .05, hgt - .14, hgt, -hw + SW, hw - SW, null, 0, null, null, uvs);
        /* collision de la traverse basse ; collée à la marche du dessus si elles sont à moins de 8 cm (pas de fente de quelques cm) */
        if (hgt - .14 < y0 + 2.05) { const sb = i => i <= 0 ? y0 : y0 + r * (i + 1) - TH, gb = Math.min(sb(Math.min(n - 1, Math.floor((p - .05) / dep))), sb(Math.min(n - 1, Math.floor((p + .05) / dep)))); col(p - .05, p + .05, hgt - .14, gb > hgt && gb - hgt < .08 ? gb : hgt, -hw + SW, hw - SW, fsurf); } }
    }
  }
  /* rampes : main courante à 95 cm au-dessus de la ligne des nez, lisse à mi-hauteur, montants tous les 1,1 m ; collision marche par marche */
  const rails = o.rails ? (Array.isArray(o.rails) ? o.rails : [o.rails]) : [];
  for (const sd of rails) { const s = sideSign(dir, sd); if (!s) continue; const b = s * (hw - SW / 2), rp0 = dep, rp1 = run - .05;
    for (let i = 1; i < n; i++) { const p = i * dep, top = y0 + r * (i + 1); col(p, p + dep, top, top + 1.0, s > 0 ? hw - SW : -hw, s > 0 ? hw : -hw + SW, fsurf); }
    const nb = Math.max(2, Math.round((rp1 - rp0) / 1.1)); for (let i = 0; i <= nb; i++) { const p = rp0 + (rp1 - rp0) * i / nb, yb = ft(p); FR.box(p - .025, p + .025, yb - .02, yb + .95, b - .025, b + .025, null, 0, null, null, uvs); }
    for (const [dy, hh] of [[.95, .05], [.48, .035]]) { const seg = [[rp0, ft(rp0) + dy], [Math.min(pc, rp1), ft(Math.min(pc, rp1)) + dy], [rp1, ft(rp1) + dy]];
      for (let i = 0; i + 1 < seg.length; i++) { const [pa, ya] = seg[i], [pq, yq] = seg[i + 1]; if (pq - pa < .01) continue; const Q = (p, yy, bb) => [p, yy, bb];
        const c = [[pa, ya - hh / 2], [pq, yq - hh / 2], [pq, yq + hh / 2], [pa, ya + hh / 2]], bl = b - hh / 2, br = b + hh / 2;
        FR.face(c.map(([p, yy]) => Q(p, yy, bl)), [0, 0, -1]); FR.face(c.map(([p, yy]) => Q(p, yy, br)), [0, 0, 1]);
        FR.face([Q(pa, ya + hh / 2, bl), Q(pq, yq + hh / 2, bl), Q(pq, yq + hh / 2, br), Q(pa, ya + hh / 2, br)], [0, 1, 0]); FR.face([Q(pa, ya - hh / 2, bl), Q(pq, yq - hh / 2, bl), Q(pq, yq - hh / 2, br), Q(pa, ya - hh / 2, br)], [0, -1, 0]); } } }
  const op = FR.op(fm, x, z, cs, sn); if (op) { op.pc = 'stairs'; k.ops.push(op); }
  return run;
}

/* ===================================================================================================================================
   VÉHICULE DÉTAILLÉ  [notes-1203]
   detailedVehicle(k, type, x, z, rot, o = {})
     type : 'truck' | 'apc' | 'car' | 'tractor' ; x, z : centre ; rot : axe long selon x (sinon selon z), comme Kit.truck et Kit.apc.
     o.burnt : épave ; o.flip : nez vers +axe pour la voiture et le tracteur (le camion garde sa cabine vers -axe et le blindé son canon vers +axe,
               comme dans le Kit) ; o.L : longueur (défaut camion 7,2, blindé 7, voiture 4,3, tracteur 4,6).
   Le modèle détaillé (vehicle-models.js) est dessiné par map-vehicles.js : instances, trois niveaux de détail, ombre simplifiée, aucune
   lumière. La pièce note le véhicule dans k.vehicles et active map-vehicles pour la carte (k.vzOn). Le repli en boîtes (celui du Kit pour le
   camion et le blindé) reste dessiné seulement si map-vehicles manque ou échoue. Collisions taillées sur le modèle ; pour le camion et le blindé
   elles remplacent celles du Kit au même endroit de la liste avec le même nombre de blocs au sol : Kit.scatter et Kit.free tirent les mêmes
   gravats et les mêmes arbres qu'avant. Rend { x, z, L, s } (centre du modèle, longueur, échelle du modèle).
   =================================================================================================================================== */
/* profils tirés des collisions des modèles (repère du modèle : nez vers -z, longueurs en m avant mise à l'échelle) : [z0, z1, demi-largeur, haut, bas] */
const VPROF = {
  truck: { sz: 8.35, cz: -.015, L: 7.2, box: [[-4.19, -3, 1.19, 1.83], [-3, -.62, 1.39, 3.05], [-.62, 4.16, 1.29, 3.26]] },
  apc: { sz: 8.52, cz: .07, L: 7, box: [[-4.19, 4.33, 1.42, 2.07], [-4.19, 1.87, 1.4, 2.62, 2.07], [-1.77, 1.87, 1, 3.06, 2.62]] },
  car: { sz: 4.41, cz: -.005, L: 4.3, box: [[-2.21, -1.11, .92, .94], [-1.11, 2.2, .94, 1.42]] },
  tractor: { sz: 4.78, cz: -.65, L: 4.6, box: [[-3.04, -1.85, .85, 1.54], [-1.85, 1.74, 1.1, 2.83]] },
};
function vehFallback(k, type, x, z, rot, ns, burnt) {
  /* a : le long du véhicule, + vers le nez ; b : en travers */
  const pt = (a, b) => rot ? [x + a * ns, z + b] : [x + b, z + a * ns], body = burnt ? 'burn' : type === 'tractor' ? 'pipeR' : 'paint';
  const B = (a, y, b, la, h, wb, m) => { const q = pt(a, b); k.dbox(q[0], y, q[1], rot ? la : wb, h, rot ? wb : la, m); };
  const Wh = (a, b, r, w) => { const q = pt(a, b); k.dcyl(q[0], r, q[1], r, w, 'rubber', 10, rot ? Math.PI / 2 : 0, rot ? 0 : Math.PI / 2); };
  if (type === 'car') { B(0, .35, 0, 4.2, .6, 1.75, body); B(-.3, .95, 0, 2.1, .48, 1.6, burnt ? 'burn' : 'glass'); B(-.3, 1.43, 0, 2.0, .05, 1.56, body); for (const a of [-1.35, 1.3]) for (const b of [-.8, .8]) Wh(a, b, .32, .22); }
  else { B(1.15, .55, 0, 1.6, .8, .8, body); B(-.55, .55, 0, 1.5, .7, 1.2, body); B(-.6, 1.25, 0, 1.3, 1.5, 1.2, burnt ? 'burn' : 'glass'); B(-.6, 2.72, 0, 1.4, .08, 1.3, body); for (const b of [-.85, .85]) Wh(-.7, b, .75, .42); for (const b of [-.72, .72]) Wh(1.45, b, .45, .26); }
}
export function detailedVehicle(k, type, x, z, rot, o = {}) {
  const P = VPROF[type]; if (!P) throw new Error('detailedVehicle : type inconnu ' + type);
  const burnt = !!(o.burnt || o.wreck), L = o.L || P.L, s = (L - .02) / P.sz, n0 = k.ops.length, ns0 = k.solids.length;
  let ns = type === 'apc' ? 1 : -1; if (o.flip && type !== 'truck' && type !== 'apc') ns = -ns;
  let cx = x, cz = z;
  if (type === 'truck') { k.truck(x, z, rot, burnt); if (rot) cx -= .11; else cz -= .11; }        /* modèle centré sur l'emprise du Kit (cabine à -3,2, arrière à +2,98) */
  else if (type === 'apc') k.apc(x, z, rot);
  else vehFallback(k, type, x, z, rot, ns, burnt);
  for (let i = n0; i < k.ops.length; i++) k.ops[i].vh = 1;
  const cols = P.box.map(([z0, z1, hw, yt, yb = 0]) => { const a0 = -(z1 - P.cz) * s * ns, a1 = -(z0 - P.cz) * s * ns, lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    return rot ? [cx + lo, cx + hi, yb * s, yt * s, cz - hw * s, cz + hw * s] : [cx - hw * s, cx + hw * s, yb * s, yt * s, cz + lo, cz + hi]; });
  const old = k.solids.slice(ns0);
  if (old.length === cols.length) old.forEach((q, i) => { [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1] = cols[i]; q.surface = 'metal'; });
  else { k.solids.length = ns0; for (const c of cols) k.col(c[0], c[1], c[2], c[3], c[4], c[5], 'metal'); }
  const ry = rot ? (ns < 0 ? 0 : -Math.PI) : (ns < 0 ? -Math.PI / 2 : Math.PI / 2);
  (k.vehicles || (k.vehicles = [])).push({ type, x: cx, z: cz, ry, wreck: burnt, L, W: 9, H: 0, o: { burnt: burnt ? 1 : 0 } });
  k.vzOn = 1;
  return { x: cx, z: cz, L, s };
}

/* ===================================================================================================================================
   CÂBLE TENDU, LINGE ÉTENDU  [notes-1203]
   clothesLine(k, ax, az, bx, bz, y, o = {}) : câble de a vers b (points au nu des murs), à la hauteur y (o.yb : hauteur au bout b).
     o.sag : flèche au milieu (défaut 3,5 % de la portée, 12 cm au moins) ; o.wash : false = câble seul ; o.seed : tirage du linge (entier) ;
     o.r : demi-épaisseur du câble (défaut 12 mm) ; o.ends : false = sans pattes de scellement.
   Décor sans collision, à poser au-dessus de 3,5 m. Une opération « pal » (couleurs de sommets) par câble ; le linge a deux faces.
   =================================================================================================================================== */
const WASH = [
  [[[.15, .24], [.36, .66], [.15, .24]], 3, 0], [[[.11, .16], [.4, .58], [.11, .16]], 3, 0], [[[.19, .92], [.07, .24], [.19, .92]], 2, 1],
  [[[.48, .74]], 2, 2], [[[1.25, 1.2]], 1, 3], [[[.09, .3], [.05, 0], [.09, .3]], 1, 0], [[[.58, .42]], 1, 2]];
const WCOL = [[0xe2ddd0, 0x6f86a0, 0x9b4134, 0xc59d4e, 0x6d7350, 0x44586f, 0xd4ccb8, 0x8a5c74], [0x44586f, 0x3b4a5e, 0x6d6a5c, 0x8c7a5a, 0x2f3338],
  [0xe4e0d4, 0xc9a46a, 0x6f9aa8, 0xb8574a, 0xd9c8a8], [0xebe8e0, 0xe0dbcd, 0xd6d0bf, 0xcad3d6]].map(l => l.map(hex));
const rng = seed => { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export function clothesLine(k, ax, az, bx, bz, y, o = {}) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (len < .6) return null;
  const ex = dx / len, ez = dz / len, sx = -ez, sz = ex, yb = o.yb ?? y, sag = o.sag ?? Math.max(.12, len * .035), r = o.r || .012, TH = .006;
  const cy = a => { const t = a / len; return y + (yb - y) * t - sag * 4 * t * (1 - t); };
  const T = p => [ax + p[0] * ex + p[2] * sx, p[1], az + p[0] * ez + p[2] * sz], D = n => [n[0] * ex + n[2] * sx, n[1], n[0] * ez + n[2] * sz];
  const M = new Mesh(true), CAB = hex(0x242527), IRON = hex(0x38342f), PEG = hex(0xa88d62), N = Math.max(6, Math.round(len / .9));
  for (let i = 0; i < N; i++) { const a0 = len * i / N, a1 = len * (i + 1) / N, y0 = cy(a0), y1 = cy(a1), sl = (y1 - y0) / (a1 - a0), ul = Math.hypot(sl, 1), uA = -sl / ul * r, uY = r / ul;
    const q = (a, yy, u, s) => T([a + uA * u, yy + uY * u, s * r]);
    M.face([q(a0, y0, 1, -1), q(a1, y1, 1, -1), q(a1, y1, 1, 1), q(a0, y0, 1, 1)], D([uA, uY, 0]), null, CAB);
    M.face([q(a0, y0, -1, -1), q(a1, y1, -1, -1), q(a1, y1, -1, 1), q(a0, y0, -1, 1)], D([-uA, -uY, 0]), null, CAB);
    M.face([q(a0, y0, -1, 1), q(a1, y1, -1, 1), q(a1, y1, 1, 1), q(a0, y0, 1, 1)], D([0, 0, 1]), null, CAB);
    M.face([q(a0, y0, -1, -1), q(a1, y1, -1, -1), q(a1, y1, 1, -1), q(a0, y0, 1, -1)], D([0, 0, -1]), null, CAB); }
  if (o.ends !== false) { M.box(-.06, .025, y - .05, y + .05, -.045, .045, IRON, 0, T, D); M.box(len - .025, len + .06, yb - .05, yb + .05, -.045, .045, IRON, 0, T, D); }
  if (o.wash !== false) {
    const rnd = rng((o.seed | 0) * 7919 + 101), wsum = WASH.reduce((s, w) => s + w[1], 0), pick = () => { let v = rnd() * wsum; for (const w of WASH) if ((v -= w[1]) < 0) return w; return WASH[0]; };
    const panel = (a0, a1, hh, c) => { const t0 = cy(a0) - r * .6, t1 = cy(a1) - r * .6, b0 = t0 - hh, b1 = t1 - hh, cb = mul(c, .8), V = (a, yy, s) => T([a, yy, s * TH]), cs = [cb, cb, c, c];
      M.face([V(a0, b0, 1), V(a1, b1, 1), V(a1, t1, 1), V(a0, t0, 1)], D([0, 0, 1]), null, cs); M.face([V(a0, b0, -1), V(a1, b1, -1), V(a1, t1, -1), V(a0, t0, -1)], D([0, 0, -1]), null, cs);
      M.face([V(a0, b0, -1), V(a1, b1, -1), V(a1, b1, 1), V(a0, b0, 1)], D([0, -1, 0]), null, cb);
      M.face([V(a0, b0, -1), V(a0, t0, -1), V(a0, t0, 1), V(a0, b0, 1)], D([-1, 0, 0]), null, c); M.face([V(a1, b1, -1), V(a1, t1, -1), V(a1, t1, 1), V(a1, b1, 1)], D([1, 0, 0]), null, c); };
    const peg = a => M.box(a - .012, a + .012, cy(a) - .05, cy(a) + .02, -.016, .016, PEG, 0, T, D);
    let a = .45 + rnd() * .3;
    for (;;) { if (rnd() < .16) a += .4 + rnd() * .6; const it = pick(), w = it[0].reduce((s, p) => s + p[0], 0); if (a + w > len - .45) break;
      const pal = WCOL[it[2]], c = mul(pal[Math.floor(rnd() * pal.length)], .86 + rnd() * .16), hk = .9 + rnd() * .14;
      let u = a; for (const [pw, ph] of it[0]) { if (ph > 0) panel(u, u + pw, ph * hk, c); u += pw; }
      peg(a + .03); peg(a + w - .03); a += w + .06 + rnd() * .2; }
  }
  const op = M.op('pal', 0, 0, 1, 0); if (op) { op.pc = 'line'; k.ops.push(op); }
  return { len, sag };
}

/* ===================================================================================================================================
   PETIT MOBILIER  [notes-1203]
   const P = propKit(k) ; P.pallet(...) ; P.crate(...) ; ... ; P.done()  — un propKit par îlot : done() pousse une opération par matériau
   (pal à couleurs de sommets, woodD, crate, tarp, corr), qui tombe dans le lot de son quartier sur les grandes cartes découpées.
   Coordonnées monde. dir = 'x+' | 'x-' | 'z+' | 'z-' : sens de l'axe local a (longueur) ; l'axe local b est à sa gauche vu d'en haut
   ('x+' : a vers +x, b vers +z ; 'x-' : a vers -x, b vers -z ; 'z+' : a vers +z, b vers -x ; 'z-' : a vers -z, b vers +x).
   Chaque méthode pose ses collisions (k.col, surfaces bois/métal) et rend la hauteur du dessus quand c'est utile. Aucun tirage dans k.r.
     pallet(x, z, y, dir, n)            pile de n palettes 1,2 × 0,8 (a = 1,2)
     crate(x, z, y, w, h, d, dir)       caisse (texture caisse entière sur chaque face)
     wrapped(x, z, y, dir, h)           charge filmée sur palette, deux feuillards
     barrel(x, z, y, color)             fût de 200 l
     hay(x, z, y, ax)                   balle ronde couchée le long de 'x' ou 'z', ou debout 'y'
     bales(x, z, y, dir, na, nb, ny)    bloc de petites balles carrées (na × nb × ny)
     woodpile(x, z, y, dir, w, h, d)    tas de bûches, bouts visibles du côté +b
     stall(x, z, y, dir, w)             étal de marché : comptoir côté +b, toile inclinée, marchandises
     shed(x, z, y, dir, w, d)           appentis ouvert côté +b, toit de tôle en pente, foin au fond
     forklift(x, z, y, dir, load)       chariot élévateur, fourches vers +a, charge facultative
   =================================================================================================================================== */
const FRm = (X, Z, dir = 'x+') => { const [cs, sn] = FRAME[dir], w = toWorld(X, Z, cs, sn);
  return { T: p => { const q = w(p[0], p[2]); return [q[0], p[1], q[1]]; }, D: n => [n[0] * cs + n[2] * sn, n[1], -n[0] * sn + n[2] * cs], wb: (a0, a1, b0, b1) => wbox(X, Z, cs, sn, a0, a1, b0, b1) }; };
const AX2 = [[1, 2], [2, 0], [0, 1]];
/* cylindre d'axe local ax (0 a, 1 y, 2 b), centre c, rayon r, longueur h ; colC : couleur des bouts (null = ouverts) */
function cylF(M, f, ax, c, r, h, seg, colS, colC, smooth = true) {
  const [o1, o2] = AX2[ax], R0 = [], R1 = [], NN = [];
  for (let i = 0; i < seg; i++) { const t = (i + .5) / seg * 2 * Math.PI, cc = Math.cos(t), ss = Math.sin(t), p = c.slice(), q = c.slice(), n = [0, 0, 0];
    p[ax] -= h / 2; q[ax] += h / 2; p[o1] += cc * r; q[o1] += cc * r; p[o2] += ss * r; q[o2] += ss * r; n[o1] = cc; n[o2] = ss; R0.push(f.T(p)); R1.push(f.T(q)); NN.push(f.D(n)); }
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; if (smooth) M.faceS([R0[i], R0[j], R1[j], R1[i]], [NN[i], NN[j], NN[j], NN[i]], colS); else M.face([R0[i], R0[j], R1[j], R1[i]], [NN[i][0] + NN[j][0], NN[i][1] + NN[j][1], NN[i][2] + NN[j][2]], null, colS); }
  if (colC) { const na = [0, 0, 0]; na[ax] = 1; M.face(R1.slice(), f.D(na), null, colC); na[ax] = -1; M.face(R0.slice(), f.D(na), null, colC); }
}
/* bout annelé (balle de foin, bûche) : disques concentriques dans le plan d'axe ax, au centre c, tourné vers sg */
function discF(M, f, ax, c, sg, radii, cols, seg) {
  const [o1, o2] = AX2[ax], N = [0, 0, 0]; N[ax] = sg; const n = f.D(N);
  const ring = r => { const out = []; for (let i = 0; i < seg; i++) { const t = (i + .5) / seg * 2 * Math.PI, p = c.slice(); p[o1] += Math.cos(t) * r; p[o2] += Math.sin(t) * r; out.push(f.T(p)); } return out; };
  let inner = ring(radii[0]); M.face(inner, n, null, cols[0]);
  for (let j = 1; j < radii.length; j++) { const outer = ring(radii[j]); for (let i = 0; i < seg; i++) { const i2 = (i + 1) % seg; M.face([inner[i], inner[i2], outer[i2], outer[i]], n, null, cols[j]); } inner = outer; }
}
/* plaque inclinée (toit) : de (bA, yA) à (bB, yB), a0..a1, épaisseur th ; uvs > 0 : texture répétée tous les uvs m */
function slantF(M, f, a0, a1, bA, yA, bB, yB, th, uvs = 0) {
  const p = (a, b, yy) => f.T([a, yy, b]), db = bB - bA, dy = yB - yA, sl = Math.hypot(db, dy), sb = Math.sign(db) || 1;
  const top = [p(a0, bA, yA), p(a1, bA, yA), p(a1, bB, yB), p(a0, bB, yB)], bot = [p(a0, bA, yA - th), p(a1, bA, yA - th), p(a1, bB, yB - th), p(a0, bB, yB - th)];
  const uv = uvs ? [[a0 / uvs, 0], [a1 / uvs, 0], [a1 / uvs, sl / uvs], [a0 / uvs, sl / uvs]] : null, nu = [0, Math.abs(db), -sb * dy];
  M.face(top, f.D(nu), uv); M.face(bot, f.D([0, -nu[1], -nu[2]]), uv);
  M.face([top[0], top[1], bot[1], bot[0]], f.D([0, 0, -sb])); M.face([top[3], top[2], bot[2], bot[3]], f.D([0, 0, sb]));
  M.face([top[0], top[3], bot[3], bot[0]], f.D([-1, 0, 0])); M.face([top[1], top[2], bot[2], bot[1]], f.D([1, 0, 0]));
}
/* panneau vertical dans le plan (b, y) à l'abscisse a, épaisseur th, dessus en pente de t0 (en b0) à t1 (en b1) */
function vpanelF(M, f, a, th, b0, b1, y0, t0, t1, uvs = 0) {
  const p = (aa, b, yy) => f.T([aa, yy, b]), A0 = a - th / 2, A1 = a + th / 2, U = (b, yy) => uvs ? [b / uvs, yy / uvs] : [0, 0];
  for (const [aa, s] of [[A0, -1], [A1, 1]]) M.face([p(aa, b0, y0), p(aa, b1, y0), p(aa, b1, t1), p(aa, b0, t0)], f.D([s, 0, 0]), [U(b0, y0), U(b1, y0), U(b1, t1), U(b0, t0)]);
  M.face([p(A0, b0, t0), p(A0, b1, t1), p(A1, b1, t1), p(A1, b0, t0)], f.D([0, 1, 0]));
  M.face([p(A0, b0, y0), p(A0, b0, t0), p(A1, b0, t0), p(A1, b0, y0)], f.D([0, 0, -1])); M.face([p(A0, b1, y0), p(A0, b1, t1), p(A1, b1, t1), p(A1, b1, y0)], f.D([0, 0, 1]));
}
const WOODC = hex(0xa48a60), STRAW = hex(0xa48d58), STRAWD = hex(0x7c6940), BARK = hex(0x4a3826), LOGE = hex(0xb08c60), YEL = hex(0xc99a24), DARKC = hex(0x2a2b2d), TYRE = hex(0x1b1b1c), RIM = hex(0x46474a), STEELC = hex(0x55595e), WRAPC = hex(0x8e9498), STRAPC = hex(0x34465f);
const TWINE = hex(0x3c3226);
const vary = (c, i) => mul(c, .88 + (((i * 7919) % 13 + 13) % 13) / 13 * .2);
export function propKit(k) {
  const P = new Mesh(true), W = new Mesh(false), C = new Mesh(false), T = new Mesh(false), R = new Mesh(false);
  const col = (b, y0, y1, s) => k.col(b[0], b[1], y0, y1, b[2], b[3], s);
  const api = {
    pallet(x, z, y = 0, dir = 'x+', n = 1, solid = true) {
      const f = FRm(x, z, dir), seed = Math.round(x * 3 + z * 5);
      for (let i = 0; i < n; i++) { const y0 = y + i * .144, c = vary(WOODC, seed + i);
        for (const b of [-.35, 0, .35]) P.box(-.6, .6, y0, y0 + .022, b - .05, b + .05, c, 0, f.T, f.D);
        for (const a of [-.55, 0, .55]) P.box(a - .05, a + .05, y0 + .022, y0 + .122, -.4, .4, mul(c, .82), 0, f.T, f.D);
        for (const b of [-.345, -.17, 0, .17, .345]) P.box(-.6, .6, y0 + .122, y0 + .144, b - .05, b + .05, c, 0, f.T, f.D); }
      if (solid) col(f.wb(-.6, .6, -.4, .4), y, y + n * .144, 'wood');
      return y + n * .144;
    },
    crate(x, z, y, w, h, d, dir = 'x+') { const f = FRm(x, z, dir); C.box(-w / 2, w / 2, y, y + h, -d / 2, d / 2, null, 0, f.T, f.D, -1); col(f.wb(-w / 2, w / 2, -d / 2, d / 2), y, y + h, 'wood'); return y + h; },
    wrapped(x, z, y = 0, dir = 'x+', h = 1.1, c = WRAPC) {
      const f = FRm(x, z, dir), top = api.pallet(x, z, y, dir, 1, false);
      P.box(-.58, .58, top, top + h, -.39, .39, c, 0, f.T, f.D);
      for (const a of [-.3, .3]) P.box(a - .02, a + .02, top - .004, top + h + .005, -.396, .396, STRAPC, 0, f.T, f.D);
      col(f.wb(-.6, .6, -.4, .4), y, top + h, 'wood'); return top + h;
    },
    barrel(x, z, y = 0, c = hex(0x4f5d40)) { if (typeof c === 'number') c = hex(c); const f = FRm(x, z);
      cylF(P, f, 1, [0, y + .45, 0], .29, .9, 12, c, mul(c, .75)); for (const yy of [.22, .68]) cylF(P, f, 1, [0, y + yy, 0], .302, .035, 12, mul(c, .7), null);
      col([x - .3, x + .3, z - .3, z + .3], y, y + .9, 'metal'); return y + .9; },
    hay(x, z, y = 0, ax = 'x', r = .7, L = 1.2) {
      const f = FRm(x, z), A = ax === 'x' ? 0 : ax === 'z' ? 2 : 1, c0 = A === 1 ? y + L / 2 : y + r * .975, sd = Math.round(x * 7 + z * 3);
      for (let i = 0; i < 3; i++) { const c = [0, c0, 0]; c[A] += (i - 1) * L / 3; cylF(P, f, A, c, r, L / 3, 14, vary(STRAW, sd + i), null); }
      for (const s of [-1, 1]) { const c = [0, c0, 0]; c[A] += s * L / 2; discF(P, f, A, c, s, [r * .28, r * .52, r * .76, r], [STRAWD, STRAW, mul(STRAWD, 1.08), vary(STRAW, sd + 5)], 14); }
      const e = A === 0 ? [L / 2, r] : A === 2 ? [r, L / 2] : [r, r]; col([x - e[0], x + e[0], z - e[1], z + e[1]], y, A === 1 ? y + L : y + 2 * r * .975, 'wood'); return A === 1 ? y + L : y + 2 * r;
    },
    bales(x, z, y, dir = 'x+', na = 3, nb = 2, ny = 2) {
      const f = FRm(x, z, dir), la = .9, lb = .46, h = .42, A = na * la, B = nb * lb;
      for (let j = 0; j < ny; j++) for (let ib = 0; ib < nb; ib++) for (let ia = 0; ia < na; ia++) { const a0 = -A / 2 + ia * la + ((j + ib) & 1 ? .05 : 0), b0 = -B / 2 + ib * lb, y0 = y + j * h, c = vary(STRAW, ia * 5 + ib * 3 + j * 11 + Math.round(x));
        P.box(a0, a0 + la - .02, y0, y0 + h - .01, b0, b0 + lb - .01, c, 0, f.T, f.D);
        for (const u of [.24, la - .26]) P.box(a0 + u - .012, a0 + u + .012, y0 - .004, y0 + h - .006, b0 - .004, b0 + lb - .006, TWINE, 0, f.T, f.D); }
      col(f.wb(-A / 2, A / 2 + .05, -B / 2, B / 2), y, y + ny * h, 'wood'); return y + ny * h;
    },
    woodpile(x, z, y, dir = 'x+', w = 4, h = 1.1, d = .9) {
      const f = FRm(x, z, dir), rr = .13; W.box(-w / 2, w / 2, y, y + h, -d / 2, d / 2 - .03, null, 0, f.T, f.D, 1.6);
      let row = 0; for (let yy = y + rr + .01; yy + rr <= y + h + .03; yy += rr * 1.72, row++) for (let a = -w / 2 + rr + (row & 1) * rr * .9; a + rr <= w / 2; a += rr * 2.06) {
        const q = .84 + ((Math.round(a * 31 + yy * 17) % 7 + 7) % 7) / 7 * .26, ri = rr * q;
        discF(P, f, 2, [a, yy, d / 2 - .03 + .012], 1, [ri * .76, ri], [LOGE, mul(BARK, 1.2)], 6); }       /* bouts de bûches à fleur du tas (16 triangles par bûche) */
      col(f.wb(-w / 2, w / 2, -d / 2, d / 2), y, y + h, 'wood'); return y + h;
    },
    stall(x, z, y, dir = 'x+', w = 5) {
      const f = FRm(x, z, dir), hw = w / 2, U = 1.6, wb = (a0, a1, y0, y1, b0, b1) => W.box(a0, a1, y + y0, y + y1, b0, b1, null, 0, f.T, f.D, U);
      for (const [a, b, hh] of [[-hw, 1.05, 2.42], [hw, 1.05, 2.42], [-hw, -1.05, 2.06], [hw, -1.05, 2.06]]) { wb(a - .05, a + .05, 0, hh, b - .05, b + .05); col(f.wb(a - .05, a + .05, b - .05, b + .05), y, y + hh, 'wood'); }
      wb(-hw - .05, hw + .05, 2.3, 2.42, .99, 1.11); wb(-hw - .05, hw + .05, 1.94, 2.06, -1.11, -.99);
      wb(-hw + .1, hw - .1, .88, .94, .4, 1.0); wb(-hw + .1, hw - .1, .1, .88, .95, 1.0); for (const a of [-hw + .15, hw - .15]) wb(a - .04, a + .04, 0, .88, .42, .5);
      col(f.wb(-hw + .1, hw - .1, .4, 1.0), y, y + .94, 'wood');
      wb(-hw + .2, hw - .2, .78, .83, -.98, -.45); for (const a of [-hw + .25, hw - .25]) wb(a - .04, a + .04, 0, .78, -.95, -.5); col(f.wb(-hw + .2, hw - .2, -.98, -.45), y, y + .83, 'wood');
      slantF(T, f, -hw - .2, hw + .2, 1.32, y + 2.46, -1.28, y + 2.1, .025, 1.5); T.box(-hw - .2, hw + .2, y + 2.2, y + 2.445, 1.305, 1.325, null, 0, f.T, f.D, 1.5);
      const PROD = [0x8e2a22, 0xc56a1e, 0x4f6a2a, 0x9a7a4a, 0xa8913c].map(hex);
      let i = 0; for (let a = -hw + .45; a < hw - .4; a += .62, i++) { C.box(a - .24, a + .24, y + .94, y + 1.2, .5, .86, null, 0, f.T, f.D, -1); P.box(a - .21, a + .21, y + 1.2, y + 1.24, .53, .83, PROD[i % PROD.length], 0, f.T, f.D); }
      for (let a = -hw + .5; a < hw - .4; a += .75, i++) P.box(a - .2, a + .2, y + .83, y + 1.38 - (i % 3) * .1, -.9, -.55, vary(hex(0xb3a07a), i), 0, f.T, f.D);
    },
    shed(x, z, y, dir = 'x+', w = 8, d = 6.4, hf = 3.25, hb = 2.65) {
      const f = FRm(x, z, dir), hw = w / 2, hd = d / 2, U = 1.6, yAt = b => y + hb + (hf - hb) * (b + hd) / d, wb = (a0, a1, y0, y1, b0, b1) => W.box(a0, a1, y0, y1, b0, b1, null, 0, f.T, f.D, U);
      /* pas d'ameublement d'intérieur sous l'appentis (map-furnish-plan y voyait une pièce : tapis et table dans le foin) */
      { const q = f.wb(-hw - .1, hw + .1, -hd - .1, hd + .1); (k.noFurnish || (k.noFurnish = [])).push({ x0: q[0], x1: q[1], z0: q[2], z1: q[3], y0: y, y1: y + hf }); }
      for (const a of [-hw, 0, hw]) for (const b of [-hd, hd]) { const top = yAt(b) - .02; wb(a - .08, a + .08, y, top, b - .08, b + .08); col(f.wb(a - .08, a + .08, b - .08, b + .08), y, top, 'wood'); }
      for (const b of [-hd, hd]) wb(-hw - .08, hw + .08, yAt(b) - .2, yAt(b) - .02, b - .09, b + .09);
      for (const a of [-hw, 0, hw]) slantF(W, f, a - .06, a + .06, -hd - .1, yAt(-hd - .1) - .02, hd + .1, yAt(hd + .1) - .02, .14, U);
      wb(-hw + .08, hw - .08, y, yAt(-hd) - .2, -hd - .04, -hd + .04); col(f.wb(-hw, hw, -hd - .04, -hd + .04), y, yAt(-hd) - .2, 'wood');
      for (const s of [-1, 1]) { vpanelF(W, f, s * hw, .06, -hd + .08, hd - .08, y, yAt(-hd + .08) - .2, yAt(hd - .08) - .2, U); col(f.wb(s * hw - .04, s * hw + .04, -hd, hd), y, yAt(-hd) - .2, 'wood'); }
      slantF(R, f, -hw - .35, hw + .35, -hd - .4, yAt(-hd - .4) + .04, hd + .45, yAt(hd + .45) + .04, .04, 2);
      for (let i = 0; i < 3; i++) { const b0 = -hd + i * d / 3, b1 = b0 + d / 3; col(f.wb(-hw - .3, hw + .3, b0, b1), yAt(b0), yAt(b1) + .06, 'metal'); }
      api.bales(f.T([-hw + 1.5, 0, -hd + .65])[0], f.T([-hw + 1.5, 0, -hd + .65])[2], y, dir, 3, 2, 3);
      { const q = f.T([-hw + .9, 0, -hd + 1.75]); api.bales(q[0], q[2], y, dir, 1, 1, 1); }
      { const q = f.T([hw - 1.6, 0, -hd + 1.25]); api.hay(q[0], q[2], y, dir[0] === 'x' ? 'x' : 'z'); }
    },
    forklift(x, z, y = 0, dir = 'x+', load = true) {
      const f = FRm(x, z, dir), B = (a0, a1, y0, y1, b0, b1, c) => P.box(a0, a1, y + y0, y + y1, b0, b1, c, 0, f.T, f.D);
      B(-1.2, .55, .3, 1.02, -.48, .48, YEL); B(-1.45, -1.2, .22, 1.1, -.5, .5, DARKC); B(-.8, -.02, 1.02, 1.08, -.4, .4, DARKC);
      for (const s of [-1, 1]) B(.05, .55, .62, .66, s * .48 - .14, s * .48 + .14, YEL);
      B(-.62, -.22, 1.08, 1.18, -.24, .24, DARKC); B(-.68, -.6, 1.18, 1.55, -.24, .24, DARKC); B(.02, .08, 1.08, 1.4, -.035, .035, DARKC); B(-.04, .14, 1.4, 1.43, -.16, .16, DARKC);
      for (const a of [-1.05, .38]) for (const s of [-1, 1]) B(a - .035, a + .035, 1.08, 2.15, s * .45 - .035, s * .45 + .035, DARKC);
      for (const s of [-1, 1]) B(-1.1, .42, 2.15, 2.2, s * .45 - .04, s * .45 + .04, DARKC); for (const a of [-.8, -.45, -.1, .25]) B(a - .03, a + .03, 2.15, 2.2, -.41, .41, DARKC);
      for (const s of [-1, 1]) B(.6, .7, .1, 2.35, s * .34 - .05, s * .34 + .05, STEELC); for (const yy of [.95, 2.26]) B(.6, .7, yy, yy + .07, -.29, .29, STEELC);
      B(.7, .76, .18, .82, -.46, .46, STEELC); for (const s of [-1, 1]) { B(.76, .82, .12, .7, s * .27 - .05, s * .27 + .05, DARKC); B(.82, 1.92, .12, .17, s * .27 - .06, s * .27 + .06, DARKC); }
      for (const s of [-1, 1]) { cylF(P, f, 2, [.25, y + .3, s * .58], .3, .2, 12, TYRE, RIM); cylF(P, f, 2, [-.95, y + .24, s * .55], .24, .18, 10, TYRE, RIM); }
      col(f.wb(-1.45, .76, -.68, .68), y, y + 2.2, 'metal'); col(f.wb(.82, 1.92, -.33, .33), y, y + .17, 'metal');
      if (load) { const q = f.T([1.36, 0, 0]), t = api.pallet(q[0], q[2], y + .17, dir, 1); api.crate(q[0], q[2], t, 1.0, .62, .74, dir); const q2 = f.T([1.2, 0, .02]); api.crate(q2[0], q2[2], t + .62, .7, .5, .6, dir); }
    },
    done() { for (const [M, m] of [[P, 'pal'], [W, 'woodD'], [C, 'crate'], [T, 'tarp'], [R, 'corr']]) { const op = M.op(m, 0, 0, 1, 0); if (op) { op.pc = 'props'; k.ops.push(op); } } },
  };
  return api;
}
