/* FRONT ZÉRO : architecture de terre crue d'Ambre (pur : ni three ni DOM, testable sous Node). Carte originale.
   - MB : petit maillage (normales, UV, couleurs données) ; flush() pousse une opération 'g' dans le Kit avec la lumière cuite.
   - shell() : maison, tour carrée ou enceinte à coins arrondis ; fruit (les murs penchent vers l'intérieur), enduit lissé à la main (bosses douces),
     baies (portes, fenêtres, fentes, boutiques ; arcs brisés ou en plein cintre) avec tableaux et linteaux de bois, acrotère à chaperon arrondi.
     Autour des baies l'enduit est plan sur 50 cm : les sommets partagés tombent sur des droites (aucune fente, aucun jour sur le ciel).
   - wallStrip() : mur droit (cour, refend, arcade) ; roundTower() : tour ronde (bastion plein ou salle) ; merlons(), facade(), slab(), mudStair(),
     lowWall(), rampWall(), doorLeaves(), fakeDoor(), windowFill().
   - Tout ce qui se voit a sa collision (boîtes), sauf le petit décor de façade collé au mur (saillie de moins de 25 cm). */

export const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const hash = (i, j) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const fbm = (x, y) => .55 * vn(x, y) + .3 * vn(x * 2.03 + 17.1, y * 2.03 - 9.7) + .15 * vn(x * 4.1 - 3.3, y * 4.1 + 5.2);
/* suite aléatoire propre à une pièce (FNV-1a + mulberry32) : changer une pièce ne déplace rien ailleurs */
export const RS = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } let t = h >>> 0; return () => { t = t + 0x6D2B79F5 | 0; let q = Math.imul(t ^ t >>> 15, 1 | t); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };

class FA { constructor(a, n) { this.a = a; this.n = n; this.count = a.length / n; this.itemSize = n; } getX(i) { return this.a[i * this.n]; } getY(i) { return this.a[i * this.n + 1]; } getZ(i) { return this.a[i * this.n + 2]; } }
class IA { constructor(a) { this.a = a; this.count = a.length; } getX(i) { return this.a[i]; } }

/** Maillage libre : normales et UV données, couleur = teinte × lumière cuite au flush. */
export class MB {
  constructor() { this.reset(); }
  reset() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.t = [1, 1, 1]; }
  get size() { return this.p.length / 3; }
  tint(r, g = r, b = r) { this.t = [r, g, b]; return this; }
  v(x, y, z, nx, ny, nz, u, w) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.u.push(u, w); this.c.push(this.t[0], this.t[1], this.t[2]); return this.p.length / 3 - 1; }
  /* quadrilatère a,b,c,d (dans l'ordre du tour) tourné vers (nx,ny,nz) */
  quad(a, b, c, d, nx, ny, nz) { const P = this.p, ux = P[c * 3] - P[a * 3], uy = P[c * 3 + 1] - P[a * 3 + 1], uz = P[c * 3 + 2] - P[a * 3 + 2], vx = P[d * 3] - P[b * 3], vy = P[d * 3 + 1] - P[b * 3 + 1], vz = P[d * 3 + 2] - P[b * 3 + 2];
    if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) this.i.push(a, b, c, a, c, d); else this.i.push(a, c, b, a, d, c); return this; }
  tri3(a, b, c, nx, ny, nz) { const P = this.p, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) this.i.push(a, b, c); else this.i.push(a, c, b); return this; }
  /* face plane avec UV en projection monde selon l'axe dominant (k m par répétition) */
  face(A, B, C, D, k = 2, nrm = null) { const ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nrm && nx * nrm[0] + ny * nrm[1] + nz * nrm[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), uv = q => (ax >= ay && ax >= az ? [q[2] / k, q[1] / k] : ay >= az ? [q[0] / k, q[2] / k] : [q[0] / k, q[1] / k]);
    const a = this.v(...A, nx, ny, nz, ...uv(A)), b = this.v(...B, nx, ny, nz, ...uv(B)), c = this.v(...C, nx, ny, nz, ...uv(C)), d = this.v(...D, nx, ny, nz, ...uv(D)); return this.quad(a, b, c, d, nx, ny, nz); }
  /* boîte (faces omises : lettres de 'xXyYzZ') */
  box(x0, x1, y0, y1, z0, z1, k = 2, skip = '') { const F = (s, A, B, C, D, n) => { if (!skip.includes(s)) this.face(A, B, C, D, k, n); };
    F('X', [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]); F('x', [x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0]);
    F('Y', [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); F('y', [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [0, -1, 0]);
    F('Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); F('z', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]); return this; }
  /* tronc, poteau, rondin : de a vers b, rayons ra -> rb, n pans, UV déroulées (k m), bouts fermés si caps */
  tube(a, b, ra, rb, n = 8, k = 1.2, caps = true) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, tx = dx / L, ty = dy / L, tz = dz / L;
    let ex = Math.abs(ty) > .9 ? 1 : 0, ey = Math.abs(ty) > .9 ? 0 : 1, ez = 0; let fx = ty * ez - tz * ey, fy = tz * ex - tx * ez, fz = tx * ey - ty * ex; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl; ex = ty * fz - tz * fy; ey = tz * fx - tx * fz; ez = tx * fy - ty * fx;
    const b0 = this.size; for (let q = 0; q <= n; q++) { const an = q / n * TAU, ca = Math.cos(an), sa = Math.sin(an), nx = fx * ca + ex * sa, ny = fy * ca + ey * sa, nz = fz * ca + ez * sa; this.v(a[0] + nx * ra, a[1] + ny * ra, a[2] + nz * ra, nx, ny, nz, q / n * TAU * ra / k, 0); this.v(b[0] + nx * rb, b[1] + ny * rb, b[2] + nz * rb, nx, ny, nz, q / n * TAU * ra / k, L / k); }
    for (let q = 0; q < n; q++) { const i = b0 + q * 2, mx = (this.n[i * 3] + this.n[(i + 2) * 3]), my = (this.n[i * 3 + 1] + this.n[(i + 2) * 3 + 1]), mz = (this.n[i * 3 + 2] + this.n[(i + 2) * 3 + 2]); this.quad(i, i + 2, i + 3, i + 1, mx, my, mz); }
    if (caps) for (const [c, r, sg, e] of [[a, ra, -1, 'a'], [b, rb, 1, 'b']]) { if (r < .004 || (caps !== true && caps !== e)) continue; const m = this.v(c[0], c[1], c[2], tx * sg, ty * sg, tz * sg, .5, .5), r0 = this.size; for (let q = 0; q < n; q++) { const an = q / n * TAU, ca = Math.cos(an), sa = Math.sin(an); this.v(c[0] + (fx * ca + ex * sa) * r, c[1] + (fy * ca + ey * sa) * r, c[2] + (fz * ca + ez * sa) * r, tx * sg, ty * sg, tz * sg, .5 + ca * .4, .5 + sa * .4); } for (let q = 0; q < n; q++) this.tri3(m, r0 + q, r0 + (q + 1) % n, tx * sg, ty * sg, tz * sg); }
    return this; }
  /* prisme : polygone (u,y) extrudé de w0 à w1 ; ax = axe de u ('x' : u = x, w = z) */
  ext(ax, poly, w0, w1, k = 2) { const P3 = (u, y, w) => (ax === 'x' ? [u, y, w] : [w, y, u]); let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; } const sg = area > 0 ? 1 : -1, n = poly.length;
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], du = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(du, dy) || 1, nu = dy / l * sg, nyy = -du / l * sg, N3 = ax === 'x' ? [nu, nyy, 0] : [0, nyy, nu]; this.face(P3(a[0], a[1], w0), P3(b[0], b[1], w0), P3(b[0], b[1], w1), P3(a[0], a[1], w1), k, N3); }
    for (const [w, s] of [[w0, -1], [w1, 1]]) { const N3 = ax === 'x' ? [0, 0, s] : [s, 0, 0], ids = poly.map(q => this.v(...P3(q[0], q[1], w), ...N3, q[0] / k, q[1] / k)); for (let i = 1; i < n - 1; i++) this.tri3(ids[0], ids[i], ids[i + 1], ...N3); }
    return this; }
  /* prisme vertical : polygone (x,z) de y0 à y1 */
  prism(poly, y0, y1, k = 2, caps = 'both') { const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const sg = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; this.face([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], k, [dz / l * sg, 0, -dx / l * sg]); }
    for (const [y, s] of [[y1, 1], [y0, -1]]) { if (caps !== 'both' && !(caps === 'top' && s > 0)) continue; const ids = poly.map(q => this.v(q[0], y, q[1], 0, s, 0, q[0] / k, q[1] / k)); for (let i = 1; i < n - 1; i++) this.tri3(ids[0], ids[i], ids[i + 1], 0, s, 0); }
    return this; }
  /** Pousse l'opération dans le Kit (lumière cuite par sommet). o.fine : petit détail ; o.under(x,z,top) ; o.ns : hors du cadrage de l'ombre */
  flush(k, m, bake, o = {}) { const n = this.size; if (!n || !this.i.length) { this.reset(); return null; } const col = new Float32Array(n * 3), out = [1, 1, 1]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const P = this.p;
    for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      if (bake && !o.nobake) { bake(x, y, z, this.n[i * 3 + 1], out, this.n[i * 3], this.n[i * 3 + 2]); col[i * 3] = this.c[i * 3] * out[0]; col[i * 3 + 1] = this.c[i * 3 + 1] * out[1]; col[i * 3 + 2] = this.c[i * 3 + 2] * out[2]; } else { col[i * 3] = this.c[i * 3]; col[i * 3 + 1] = this.c[i * 3 + 1]; col[i * 3 + 2] = this.c[i * 3 + 2]; } }
    const uf = o.under || k.amUnder, un = uf ? (uf((x0 + x1) / 2, (z0 + z1) / 2, y1) ? 1 : 0) : 0;
    const g = { attributes: { position: new FA(new Float32Array(P), 3), normal: new FA(new Float32Array(this.n), 3), uv: new FA(new Float32Array(this.u), 2), color: new FA(col, 3) }, index: new IA(n > 65000 ? new Uint32Array(this.i) : new Uint16Array(this.i)) };
    const op = { t: 'g', m, g, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: Math.max(.1, (y1 - y0) / 2), fine: o.fine ? 1 : 0, under: un, am: 1 };
    if (o.ns) op.ns = 1; if (o.tag) op.amTag = o.tag;
    k.ops.push(op); k.amTris = (k.amTris || 0) + this.i.length / 3; k.amPieces = (k.amPieces || 0) + 1; this.reset(); return op; }
}
/* boîte de collision (coins dans n'importe quel ordre) ; mm : trait sur la carte (1 oui, 0 non) */
export const COL = (k, x0, x1, y0, y1, z0, z1, s = 'concrete', mm) => { if (Math.abs(x1 - x0) < .01 || Math.abs(z1 - z0) < .01 || y1 - y0 < .01) return null; const q = k.col(Math.min(x0, x1), Math.max(x0, x1), y0, y1, Math.min(z0, z1), Math.max(z0, z1), s); if (mm !== undefined) q.mm = mm; return q; };

/* collisions d'un mur percé : colonnes entre toutes les arêtes de baies ; dans chaque colonne, le plein moins les baies qui la couvrent
   (baies superposées comprises : porte sous fenêtre, arcade du bas sous celle de l'étage) ; colonnes voisines identiques fusionnées */
export function holeCols(put, a, c, ya, yc, holes) {
  /* sous un arc, le haut de la colonne suit l'intrados (par pas de l'arc) : on voit et on tire par le même vide */
  const xs = [...new Set([a, c, ...holes.flatMap(h => [h.a, h.b, ...(h.arch ? Array.from({ length: AN - 1 }, (_, q) => h.a + h.w * (q + 1) / AN) : [])]).filter(u => u > a + 1e-4 && u < c - 1e-4)])].sort((p, q) => p - q);
  const topOf = (h, ua, ub) => { const t = h.arch ? Math.min(archY(h, ua), archY(h, ub)) : h.sp; return t < yc - .01 ? t : yc; };
  let ua0 = a, ub0 = c;
  const segsAt = um => { const iv = holes.filter(h => um > h.a && um < h.b).map(h => [h.y0 > ya + .05 ? h.y0 : ya, topOf(h, Math.max(h.a, ua0), Math.min(h.b, ub0))]).sort((p, q) => p[0] - q[0]); const out = []; let y = ya; for (const [p, q] of iv) { if (p > y + .005) out.push([y, p]); y = Math.max(y, q); } if (y < yc - .005) out.push([y, yc]); return out; };
  let pk = null, p0 = a, pS = null; const flush = u1 => { if (pS && u1 - p0 > .005) for (const [p, q] of pS) put(p0, u1, p, q); };
  for (let i = 0; i < xs.length - 1; i++) { ua0 = xs[i]; ub0 = xs[i + 1]; const s = segsAt((xs[i] + xs[i + 1]) / 2), key = JSON.stringify(s); if (key !== pk) { flush(xs[i]); p0 = xs[i]; pS = s; pk = key; } }
  flush(c);
}
/* intervalles [a,b] privés des intervalles de la liste */
export const minus = (a, b, cut) => { let segs = [[a, b]]; for (const [c, d] of cut) { const nx = []; for (const [u, v] of segs) { if (d <= u || c >= v) { nx.push([u, v]); continue; } if (c > u) nx.push([u, c]); if (d < v) nx.push([d, v]); } segs = nx; } return segs.filter(s => s[1] - s[0] > .01); };
/* abscisses le long d'un mur : pas régulier, sauf trop près d'une valeur obligatoire */
const grid1 = (a, b, step, must) => { const out = new Set([a, b, ...must.filter(v => v > a - 1e-6 && v < b + 1e-6)]); for (let v = Math.ceil(a / step) * step; v < b; v += step) if (must.every(m => Math.abs(m - v) > step * .3) && v - a > step * .3 && b - v > step * .3) out.add(+v.toFixed(5)); return [...out].sort((p, q) => p - q); };
/* hauteur de l'intrados d'un arc (plein cintre ou brisé) */
const archY = (h, u) => { const hw = h.w / 2, d = Math.abs(u - h.u); if (d >= hw) return h.sp; if (h.arch === 'pointed') { const R2 = (hw * hw + h.rise * h.rise) / (2 * hw), dx = hw - d; return h.sp + Math.sqrt(Math.max(0, R2 * R2 - (R2 - dx) * (R2 - dx))); } return h.sp + h.rise * Math.sqrt(Math.max(0, 1 - (d / hw) * (d / hw))); };
const AN = 10;   /* sous-colonnes d'un arc (les mêmes partout : parement, intrados, nu intérieur) */
const prepHoles = (holes) => holes.map(h0 => { const h = { ...h0 }; h.w = h.w ?? (h.b - h.a); h.u = h.u ?? (h.a + h.b) / 2; h.a = h.u - h.w / 2; h.b = h.u + h.w / 2; if (h.arch && !h.rise) h.rise = h.arch === 'pointed' ? Math.min(h.w * .62, (h.y1 - h.y0) * .45) : h.w / 2; h.sp = h.arch ? h.y1 - h.rise : h.y1; h.top = h.arch ? h.y1 + .06 : h.y1; h.gap = h.kind === 'door' || h.kind === 'shop' || h.kind === 'pass'; return h; });
export const SIDES = { n: { ax: 'x', o: [0, -1] }, s: { ax: 'x', o: [0, 1] }, e: { ax: 'z', o: [1, 0] }, w: { ax: 'z', o: [-1, 0] } };

/* ============================================================================================================================
   COQUE : { id, x0,x1,z0,z1 (nus extérieurs au pied), yb (pied, sous le sable), y0 (sol du rez), lv [hauteurs d'étage], t (épaisseur),
            r (rayon des coins), bt (fruit), par (acrotère au-dessus du toit), tp (épaisseur de l'acrotère), tone, m, cuts [[cx,cz,R]] (pas
            d'acrotère dans ces cercles : tours), holes [{ side, u, w, y0, y1, arch, rise, kind }] }
   ============================================================================================================================ */
export function shell(ctx, b) {
  const { k, bake } = ctx, mb = new MB(), t = b.t ?? .5, bt = b.bt ?? .008, yb = b.yb, y0 = b.y0, RY = b.ry ?? .7, UK = 2.6, M = b.m || 'ar_amplaster';
  const r = Math.min(b.r ?? .55, (b.x1 - b.x0) / 2 - .05, (b.z1 - b.z0) / 2 - .05), lv = b.lv || [3.2], floors = [y0]; for (const h of lv) floors.push(floors[floors.length - 1] + h);
  const roof = floors[floors.length - 1], par = b.par ?? 1.05, top = roof + par, tp = Math.min(t, b.tp ?? .32), tone = b.tone || [1, 1, 1], cuts = b.cuts || [];
  const holes = prepHoles(b.holes || []), inCut = (x, z) => cuts.some(c => (x - c[0]) ** 2 + (z - c[1]) ** 2 < c[2] * c[2]);
  const bump = (s, y) => .012 * (vn(s * 1.3 + b.x0 * 3.1, y * 1.1) - .5) + .007 * (vn(s * 3.7, y * 3.1 + b.z0 * 2.3) - .5);
  const ins = y => Math.max(0, bt * (y - y0));
  const segs = [], side = (nm, p0, p1) => segs.push({ side: nm, p0, p1, len: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) }), arc = (cx, cz, a0, a1) => segs.push({ arc: 1, cx, cz, a0, a1, len: Math.abs(a1 - a0) * r });
  side('n', [b.x0 + r, b.z0], [b.x1 - r, b.z0]); arc(b.x1 - r, b.z0 + r, -Math.PI / 2, 0); side('e', [b.x1, b.z0 + r], [b.x1, b.z1 - r]); arc(b.x1 - r, b.z1 - r, 0, Math.PI / 2);
  side('s', [b.x1 - r, b.z1], [b.x0 + r, b.z1]); arc(b.x0 + r, b.z1 - r, Math.PI / 2, Math.PI); side('w', [b.x0, b.z1 - r], [b.x0, b.z0 + r]); arc(b.x0 + r, b.z0 + r, Math.PI, Math.PI * 1.5);
  let acc = 0; for (const s of segs) { s.s0 = acc; acc += s.len; }
  const segOf = nm => segs.find(s => s.side === nm), uOf = (sg, f) => (SIDES[sg.side].ax === 'x' ? sg.p0[0] + (sg.p1[0] - sg.p0[0]) * f : sg.p0[1] + (sg.p1[1] - sg.p0[1]) * f);
  const fOf = (sg, u) => { const a = SIDES[sg.side].ax === 'x' ? sg.p0[0] : sg.p0[1], c = SIDES[sg.side].ax === 'x' ? sg.p1[0] : sg.p1[1]; return (u - a) / (c - a); };
  for (const h of holes) { const sg = segOf(h.side), lo = Math.min(uOf(sg, 0), uOf(sg, 1)), hi = Math.max(uOf(sg, 0), uOf(sg, 1)); if (h.a < lo + .3 || h.b > hi - .3) { const d = h.a < lo + .3 ? lo + .3 - h.a : hi - .3 - h.b; h.u += d; h.a += d; h.b += d; } }
  /* poids de l'enduit bosselé : nul à 12 cm d'une baie, plein à 60 cm */
  const bw = (nm, u, y) => { let w = 1; for (const h of holes) { if (h.side !== nm) continue; const du = Math.max(0, h.a - .12 - u, u - h.b - .12), dy = Math.max(0, h.y0 - .12 - y, y - h.top - .12); w = Math.min(w, sm(Math.hypot(du, dy) / .5)); } return w; };
  const at = (sg, f, y, extra = 0) => { const s = sg.s0 + f * sg.len; let x, z, nx, nz, w = 1;
    if (sg.arc) { const a = sg.a0 + (sg.a1 - sg.a0) * f; nx = Math.cos(a); nz = Math.sin(a); x = sg.cx + nx * r; z = sg.cz + nz * r; }
    else { x = sg.p0[0] + (sg.p1[0] - sg.p0[0]) * f; z = sg.p0[1] + (sg.p1[1] - sg.p0[1]) * f; const o = SIDES[sg.side].o; nx = o[0]; nz = o[1]; w = bw(sg.side, SIDES[sg.side].ax === 'x' ? x : z, y); }
    const d = ins(y) - bump(s, y) * w + extra; return [x - nx * d, y, z - nz * d, nx, nz, s]; };
  /* rangées communes à tout le pourtour (les coins arrondis ont les mêmes : pas de sommet en T) */
  const mustY = [yb, roof, top]; for (const h of holes) { mustY.push(h.y0, h.sp); if (h.arch) mustY.push(h.top); } const ROWS = grid1(yb, top, RY, mustY);
  const cols = new Map(); for (const sg of segs) { if (sg.arc) { const n = Math.max(3, Math.round(sg.len / .16)); cols.set(sg, Array.from({ length: n + 1 }, (_, i) => i / n)); continue; }
    const must = []; for (const h of holes) { if (h.side !== sg.side) continue; must.push(fOf(sg, h.a), fOf(sg, h.b)); if (h.arch) for (let q = 1; q < AN; q++) must.push(fOf(sg, h.a + h.w * q / AN)); } cols.set(sg, grid1(0, 1, RY / sg.len, must)); }
  mb.tint(...tone);
  const V = new Map(), vid = (si, f, y) => { const sg = segs[si], key = si + ':' + f.toFixed(6) + ':' + y.toFixed(4); let q = V.get(key); if (q !== undefined) return q; const p = at(sg, f, y); q = mb.v(p[0], y, p[2], p[3], bt * .9, p[4], p[5] / UK, y / UK); V.set(key, q); return q; };
  const vtx = (si, f, y) => { if (!segs[si].arc && f <= 1e-7) return vid((si + 7) % 8, 1, y); if (!segs[si].arc && f >= 1 - 1e-7) return vid((si + 1) % 8, 0, y); return vid(si, f, y); };
  for (let si = 0; si < 8; si++) { const sg = segs[si], F = cols.get(sg), hs = sg.arc ? [] : holes.filter(h => h.side === sg.side);
    for (let a = 0; a < F.length - 1; a++) { const f0 = F[a], f1 = F[a + 1], um = sg.arc ? 0 : uOf(sg, (f0 + f1) / 2);
      for (let j = 0; j < ROWS.length - 1; j++) { const ya = ROWS[j], yc = ROWS[j + 1], ym = (ya + yc) / 2; if (hs.some(h => um > h.a && um < h.b && ym > h.y0 && ym < h.top)) continue;
        const p = at(sg, (f0 + f1) / 2, ym); if (ym > roof && cuts.length && inCut(p[0], p[2])) continue;
        mb.quad(vtx(si, f0, ya), vtx(si, f1, ya), vtx(si, f1, yc), vtx(si, f0, yc), p[3], 0, p[4]); } }
    for (const h of hs) { if (!h.arch) continue; for (let q = 0; q < AN; q++) { const ua = h.a + h.w * q / AN, ub = h.a + h.w * (q + 1) / AN, fa = fOf(sg, ua), fb = fOf(sg, ub), ya = archY(h, ua), yb2 = archY(h, ub), pa = at(sg, fa, ya), pb = at(sg, fb, yb2);
      const A = mb.v(pa[0], ya, pa[2], pa[3], 0, pa[4], pa[5] / UK, ya / UK), B = mb.v(pb[0], yb2, pb[2], pb[3], 0, pb[4], pb[5] / UK, yb2 / UK); mb.quad(A, B, vtx(si, fb, h.top), vtx(si, fa, h.top), pa[3], 0, pa[4]); } } }
  mb.flush(k, M, bake);
  /* chaperon arrondi : du nu extérieur au nu intérieur de l'acrotère */
  { mb.tint(...tone.map(v => v * 1.04)); const prof = [[0, 0], [.18, .045], [.5, .07], [.82, .045], [1, 0]];
    for (let si = 0; si < 8; si++) { const sg = segs[si], F = cols.get(sg); let prev = null;
      for (let a = 0; a < F.length; a++) { const f = F[a], p0 = at(sg, f, top); if (cuts.length && inCut(p0[0], p0[2])) { prev = null; continue; } const row = prof.map(([w, h]) => { const p = at(sg, f, top, tp * w); return mb.v(p[0], top + h, p[2], p[3] * (1 - 2 * w) * .6, .8, p[4] * (1 - 2 * w) * .6, p[5] / UK, w * tp / UK); });
        if (prev) for (let q = 0; q < prof.length - 1; q++) mb.quad(prev[q], row[q], row[q + 1], prev[q + 1], 0, 1, 0); prev = row; } }
    mb.flush(k, M, bake); }
  /* nu intérieur de l'acrotère, du toit au chaperon */
  if (par > .05) { mb.tint(...tone.map(v => v * .95)); const yA = roof - .03;
    for (let si = 0; si < 8; si++) { const sg = segs[si], F = cols.get(sg); let prev = null;
      for (let a = 0; a < F.length; a++) { const f = F[a], pa = at(sg, f, yA, tp), pb = at(sg, f, top, tp); if (cuts.length && inCut(pb[0], pb[2])) { prev = null; continue; } const cur = [mb.v(pa[0], yA, pa[2], -pa[3], 0, -pa[4], pa[5] / UK, yA / UK), mb.v(pb[0], top, pb[2], -pb[3], 0, -pb[4], pb[5] / UK, top / UK)];
        if (prev) mb.quad(prev[0], cur[0], cur[1], prev[1], -pa[3], 0, -pa[4]); prev = cur; } }
    mb.flush(k, M, bake); }
  /* tableaux des baies : jambages, appuis, têtes (linteau de bois ou intrados), jusqu'au nu intérieur (plan vertical) */
  const innerW = nm => (nm === 'n' ? b.z0 + t : nm === 's' ? b.z1 - t : nm === 'e' ? b.x1 - t : b.x0 + t);
  for (const h of holes) { const sg = segOf(h.side), S2 = SIDES[h.side], wi = innerW(h.side), O = (u, y) => { const p = at(sg, fOf(sg, u), y); return [p[0], y, p[2]]; }, I = (u, y) => (S2.ax === 'x' ? [u, y, wi] : [wi, y, u]);
    const nIn = [-S2.o[0], 0, -S2.o[1]], ud = S2.ax === 'x' ? [1, 0, 0] : [0, 0, 1], tq = (A, B, C, D, n) => { mb.face(A, B, C, D, UK, n); };
    mb.tint(...tone.map(v => v * .93));
    const yJ = ROWS.filter(y => y > h.y0 + 1e-4 && y < h.sp - 1e-4), ys = [h.y0, ...yJ, h.sp];
    for (let j = 0; j < ys.length - 1; j++) { tq(O(h.a, ys[j]), I(h.a, ys[j]), I(h.a, ys[j + 1]), O(h.a, ys[j + 1]), ud); tq(O(h.b, ys[j]), I(h.b, ys[j]), I(h.b, ys[j + 1]), O(h.b, ys[j + 1]), ud.map(v => -v)); }
    if (!h.gap || h.y0 > y0 + .02) tq(O(h.a, h.y0), O(h.b, h.y0), I(h.b, h.y0), I(h.a, h.y0), [0, 1, 0]);
    else { /* [ambre r2] seuil de pierre au ras du sol de la pièce : ferme l'épaisseur du mur (on voyait le vide sous le sol), descend sous le sable devant */
      const wo = S2.ax === 'x' ? (S2.o[1] < 0 ? b.z0 : b.z1) : (S2.o[0] < 0 ? b.x0 : b.x1), sgo = S2.ax === 'x' ? S2.o[1] : S2.o[0], wA = wo + sgo * .05, wB = wi - sgo * .02, ty = h.y0 + .012, by = h.y0 - .3, ms = new MB();
      ms.tint(.86, .78, .66); const A3 = (u, y, w) => (S2.ax === 'x' ? [u, y, w] : [w, y, u]), ua = h.a - .02, ub = h.b + .02;
      ms.face(A3(ua, ty, wA), A3(ub, ty, wA), A3(ub, ty, wB), A3(ua, ty, wB), 1.2, [0, 1, 0]); ms.tint(.74, .66, .55); ms.face(A3(ua, by, wA), A3(ub, by, wA), A3(ub, ty, wA), A3(ua, ty, wA), 1.2, [S2.o[0], 0, S2.o[1]]);
      for (const [u, sd] of [[ua, -1], [ub, 1]]) ms.face(A3(u, by, wA), A3(u, by, wB), A3(u, ty, wB), A3(u, ty, wA), 1.2, S2.ax === 'x' ? [sd, 0, 0] : [0, 0, sd]);
      ms.flush(k, 'ar_ashlar', bake); }
    if (h.arch) for (let q = 0; q < AN; q++) { const ua = h.a + h.w * q / AN, ub = h.a + h.w * (q + 1) / AN, ya = archY(h, ua), yb2 = archY(h, ub), mu = ((ua + ub) / 2 - h.u) / (h.w / 2); tq(O(ua, ya), O(ub, yb2), I(ub, yb2), I(ua, ya), [ud[0] * -mu * .8, -1, ud[2] * -mu * .8]); }
    else if (h.lintel === false) tq(O(h.a, h.sp), O(h.b, h.sp), I(h.b, h.sp), I(h.a, h.sp), [0, -1, 0]);
    mb.flush(k, M, bake);
    if (!h.arch && h.lintel !== false) { mb.tint(.5, .4, .3); const o = S2.o, oa = O(h.a - .16, h.sp), ia = I(h.b + .16, h.sp), xA = oa[0] + o[0] * .03, xB = ia[0] - o[0] * .015, zA = oa[2] + o[1] * .03, zB = ia[2] - o[1] * .015;
      mb.box(Math.min(xA, xB), Math.max(xA, xB), h.sp, h.sp + .15, Math.min(zA, zB), Math.max(zA, zB), 1.3); mb.flush(k, 'ar_amwood', bake); }
    h.O = O; h.I = I; h.nIn = nIn; h.ud = ud; h.wi = wi; h.depth = t; }
  /* collisions : trumeaux pleins, allèges et linteaux au droit des baies (on tire par les fenêtres) ; acrotère mince au-dessus du toit */
  const colTop = top + .04, mmF = b.mm ?? 1;
  for (const nm of ['n', 's', 'e', 'w']) { const S2 = SIDES[nm], ax = S2.ax, a = ax === 'x' ? b.x0 + r : b.z0 + r, c = ax === 'x' ? b.x1 - r : b.z1 - r, wo = ax === 'x' ? (S2.o[1] < 0 ? b.z0 : b.z1) : (S2.o[0] < 0 ? b.x0 : b.x1), sgn = ax === 'x' ? S2.o[1] : S2.o[0], wi = wo - sgn * t, wp = wo - sgn * tp;
    const put = (u0, u1, ya, yc, w1 = wi) => (ax === 'x' ? COL(k, u0, u1, ya, yc, wo, w1, 'concrete', mmF) : COL(k, wo, w1, ya, yc, u0, u1, 'concrete', mmF));
    holeCols(put, a, c, yb, roof, holes.filter(q => q.side === nm));
    const cutI = []; for (const q of cuts) { const cw = ax === 'x' ? q[1] : q[0], dw = Math.min(Math.abs(cw - wo), Math.abs(cw - wp)); if (dw < q[2]) { const hw = Math.sqrt(q[2] * q[2] - dw * dw), cu = ax === 'x' ? q[0] : q[1]; cutI.push([cu - hw, cu + hw]); } }
    if (par > .05) for (const [u0, u1] of minus(a, c, cutI)) put(u0, u1, roof, colTop, wp); }
  for (const [cx, cz, sx, sz] of [[b.x0 + r, b.z0 + r, -1, -1], [b.x1 - r, b.z0 + r, 1, -1], [b.x1 - r, b.z1 - r, 1, 1], [b.x0 + r, b.z1 - r, -1, 1]]) {
    const cut = inCut(cx + sx * r * .7, cz + sz * r * .7), yTop = cut || par <= .05 ? roof : colTop;
    for (const [p, q] of [[.95, .31], [.81, .59], [.59, .81], [.31, .95]]) COL(k, cx - sx * .01, cx + sx * r * p, yb, yTop, cz - sz * .01, cz + sz * r * q, 'concrete', mmF);
    if (r < t) { COL(k, cx, cx - sx * (t - r), yb, roof, cz, cz + sz * r, 'concrete', mmF); COL(k, cx, cx + sx * r, yb, roof, cz, cz - sz * (t - r), 'concrete', mmF); } }
  return { segs, at, segOf, fOf, uOf, holes, floors, roof, top, tp, t, r, UK, innerW, b };
}

/* merlons sur le chaperon d'un côté droit : 'step' (gradins), 'tri' (triangle émoussé), 'round' (bombé) ; aux coupes (tours), aucun */
export function merlons(ctx, S, nm, o = {}) {
  const { k, bake } = ctx, mb = new MB(), sg = S.segOf(nm); if (!sg) return; const kind = o.kind || 'step', pitch = o.pitch || 1.05, mw = o.w || .56, mh = o.h || .6, tone = o.tone || [1, 1, 1], tp = S.tp, cuts = S.b.cuts || [];
  const ax = SIDES[nm].ax, L = sg.len, n = Math.max(1, Math.floor((L - .4) / pitch)), off = (L - n * pitch) / 2 + pitch / 2; mb.tint(...tone.map(v => v * 1.02));
  for (let i = 0; i < n; i++) { const f = (off + i * pitch) / L, p = S.at(sg, f, S.top, .015), q = S.at(sg, f, S.top, tp - .015); if (cuts.some(c => Math.hypot(p[0] - c[0], p[2] - c[1]) < c[2] + .5)) continue; if (o.skip && o.skip(p[0], p[2])) continue;
    const uc = ax === 'x' ? p[0] : p[2], wa = ax === 'x' ? p[2] : p[0], wb = ax === 'x' ? q[2] : q[0], w0 = Math.min(wa, wb), w1 = Math.max(wa, wb), yb2 = S.top + .02, hw = mw / 2;
    let poly; if (kind === 'tri') poly = [[uc - hw, yb2], [uc + hw, yb2], [uc + .06, yb2 + mh - .03], [uc, yb2 + mh], [uc - .06, yb2 + mh - .03]];
    else if (kind === 'round') { poly = [[uc - hw, yb2], [uc + hw, yb2]]; for (let q2 = 0; q2 <= 6; q2++) { const a = q2 / 6 * Math.PI; poly.push([uc + Math.cos(a) * hw, yb2 + mh - hw + Math.sin(a) * hw]); } }
    else { const h3 = mh / 3, s1 = hw, s2 = hw * .68, s3 = hw * .36; poly = [[uc - s1, yb2], [uc + s1, yb2], [uc + s1, yb2 + h3], [uc + s2, yb2 + h3], [uc + s2, yb2 + 2 * h3], [uc + s3, yb2 + 2 * h3], [uc + s3 - .04, yb2 + mh], [uc - s3 + .04, yb2 + mh], [uc - s3, yb2 + 2 * h3], [uc - s2, yb2 + 2 * h3], [uc - s2, yb2 + h3], [uc - s1, yb2 + h3]]; }
    pillow(mb, ax, poly, w0, w1, .02);
    if (o.col !== false) (ax === 'x' ? COL(k, uc - hw, uc + hw, S.top, yb2 + mh, w0, w1, 'concrete', 1) : COL(k, w0, w1, S.top, yb2 + mh, uc - hw, uc + hw, 'concrete', 1)); }
  mb.flush(k, o.m || 'ar_amplaster', bake);
}
/* prisme à arêtes adoucies : polygone (u,y) extrudé de w0 à w1, faces avant et arrière en retrait de bev, reliées par une bande oblique */
export function pillow(mb, ax, poly, w0, w1, bev = .02, k = 2.6) {
  const P3 = (u, y, w) => (ax === 'x' ? [u, y, w] : [w, y, u]); let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; } const sgn = area > 0 ? 1 : -1, n = poly.length;
  const nrm = i => { const a = poly[(i + n - 1) % n], b = poly[i], c = poly[(i + 1) % n], d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1, n1 = [d1[1] / l1 * sgn, -d1[0] / l1 * sgn], n2 = [d2[1] / l2 * sgn, -d2[0] / l2 * sgn], m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(...m) || 1; return [m[0] / ml, m[1] / ml]; };
  const NN = poly.map((_, i) => nrm(i)), inner = poly.map((p, i) => [p[0] - NN[i][0] * bev, p[1] - NN[i][1] * bev]), wm0 = w0 + bev, wm1 = w1 - bev, F0 = ax === 'x' ? [0, 0, -1] : [-1, 0, 0], F1 = ax === 'x' ? [0, 0, 1] : [1, 0, 0], ids = [];
  for (let i = 0; i < n; i++) { const [nu, ny] = NN[i], q = poly[i], qi = inner[i], N3 = ax === 'x' ? [nu, ny, 0] : [0, ny, nu];
    ids.push([mb.v(...P3(qi[0], qi[1], w0), ...F0, qi[0] / k, qi[1] / k), mb.v(...P3(q[0], q[1], wm0), N3[0] + F0[0] * .7, N3[1], N3[2] + F0[2] * .7, q[0] / k, q[1] / k), mb.v(...P3(q[0], q[1], wm1), N3[0] + F1[0] * .7, N3[1], N3[2] + F1[2] * .7, q[0] / k, q[1] / k), mb.v(...P3(qi[0], qi[1], w1), ...F1, qi[0] / k, qi[1] / k), mb.v(...P3(q[0], q[1], wm0), ...N3, q[0] / k, wm0 / k), mb.v(...P3(q[0], q[1], wm1), ...N3, q[0] / k, wm1 / k)]); }
  for (let i = 0; i < n; i++) { const A = ids[i], B = ids[(i + 1) % n], nu = (NN[i][0] + NN[(i + 1) % n][0]) / 2, ny = (NN[i][1] + NN[(i + 1) % n][1]) / 2, N3 = ax === 'x' ? [nu, ny, 0] : [0, ny, nu];
    mb.quad(A[4], B[4], B[5], A[5], ...N3); mb.quad(A[0], B[0], B[1], A[1], N3[0] + F0[0], N3[1], N3[2] + F0[2]); mb.quad(A[2], B[2], B[3], A[3], N3[0] + F1[0], N3[1], N3[2] + F1[2]); }
  for (const [c, F] of [[0, F0], [3, F1]]) for (let i = 1; i < n - 1; i++) mb.tri3(ids[0][c], ids[i][c], ids[i + 1][c], ...F);
}

/* ---------- nus intérieurs d'un étage (plans verticaux, coins vifs), percés aux baies de la coque ---------- */
export function innerWalls(ctx, S, ya, yc, o = {}) {
  const { k, bake } = ctx, mb = new MB(), b = S.b, t = S.t, UK = 2.6; mb.tint(...(o.tone || [1.05, 1.02, .97]));
  const xi0 = b.x0 + t, xi1 = b.x1 - t, zi0 = b.z0 + t, zi1 = b.z1 - t;
  for (const [nm, ax, w, s, u0, u1] of [['n', 'x', zi0, 1, xi0, xi1], ['s', 'x', zi1, -1, xi0, xi1], ['e', 'z', xi1, -1, zi0, zi1], ['w', 'z', xi0, 1, zi0, zi1]]) {
    if (o.skip && o.skip.includes(nm)) continue; const hs = S.holes.filter(h => h.side === nm && h.top > ya && h.y0 < yc), mu = [], my = [];
    for (const h of hs) { mu.push(clamp(h.a, u0, u1), clamp(h.b, u0, u1)); if (h.arch) for (let q = 1; q < AN; q++) mu.push(h.a + h.w * q / AN); if (h.y0 > ya && h.y0 < yc) my.push(h.y0); if (h.sp > ya && h.sp < yc) my.push(h.sp); if (h.top > ya && h.top < yc) my.push(h.top); }
    const U = grid1(u0, u1, 1, mu), Y = grid1(ya, yc, 1, my), P3 = (u, y) => (ax === 'x' ? [u, y, w] : [w, y, u]), N3 = ax === 'x' ? [0, 0, s] : [s, 0, 0], VM = new Map(), vv = (u, y) => { const key = u.toFixed(4) + ':' + y.toFixed(4); let q = VM.get(key); if (q === undefined) { q = mb.v(...P3(u, y), ...N3, u / UK, y / UK); VM.set(key, q); } return q; };
    for (let a = 0; a < U.length - 1; a++) for (let j = 0; j < Y.length - 1; j++) { const um = (U[a] + U[a + 1]) / 2, ym = (Y[j] + Y[j + 1]) / 2; if (hs.some(h => um > h.a && um < h.b && ym > h.y0 && ym < h.top)) continue; mb.quad(vv(U[a], Y[j]), vv(U[a + 1], Y[j]), vv(U[a + 1], Y[j + 1]), vv(U[a], Y[j + 1]), ...N3); }
    for (const h of hs) { if (!h.arch || h.top > yc + 1e-4 || h.sp < ya - 1e-4) continue; for (let q = 0; q < AN; q++) { const ua = h.a + h.w * q / AN, ub = h.a + h.w * (q + 1) / AN, y1 = archY(h, ua), y2 = archY(h, ub); mb.quad(mb.v(...P3(ua, y1), ...N3, ua / UK, y1 / UK), mb.v(...P3(ub, y2), ...N3, ub / UK, y2 / UK), vv(ub, h.top), vv(ua, h.top), ...N3); } } }
  mb.flush(k, o.m || 'ar_amplaster', bake);
}

/* ---------- mur droit (cour, refend, arcade) : deux parements, baies, dessus, bouts ----------
   ax : sens du mur ('x' : le long de x, épaisseur en z de w0 à w1) ; holes [{u, w, y0, y1, arch, kind}] ; o.top 'round' | 'flat' | null ; o.ends [bool,bool] */
export function wallStrip(ctx, ax, u0, u1, w0, w1, y0, y1, holes = [], o = {}) {
  const { k, bake } = ctx, mb = new MB(), UK = 2.6, hs = prepHoles(holes), M = o.m || 'ar_amplaster', t = w1 - w0;
  const P3 = (u, y, w) => (ax === 'x' ? [u, y, w] : [w, y, u]), mu = [], my = [y0, y1]; for (const h of hs) { mu.push(h.a, h.b); if (h.arch) for (let q = 1; q < AN; q++) mu.push(h.a + h.w * q / AN); my.push(h.y0, h.sp); if (h.arch) my.push(h.top); }
  const U = grid1(u0, u1, o.step || .8, mu), Y = grid1(y0, y1, o.step || .8, my);
  mb.tint(...(o.tone || [1, 1, 1]));
  for (const [w, s] of [[w0, -1], [w1, 1]]) { if (o.faces && !o.faces.includes(s)) continue; const N3 = ax === 'x' ? [0, 0, s] : [s, 0, 0], VM = new Map(), vv = (u, y) => { const key = u.toFixed(4) + ':' + y.toFixed(4); let q = VM.get(key); if (q === undefined) { q = mb.v(...P3(u, y, w), ...N3, u / UK, y / UK); VM.set(key, q); } return q; };
    for (let a = 0; a < U.length - 1; a++) for (let j = 0; j < Y.length - 1; j++) { const um = (U[a] + U[a + 1]) / 2, ym = (Y[j] + Y[j + 1]) / 2; if (hs.some(h => um > h.a && um < h.b && ym > h.y0 && ym < h.top)) continue; mb.quad(vv(U[a], Y[j]), vv(U[a + 1], Y[j]), vv(U[a + 1], Y[j + 1]), vv(U[a], Y[j + 1]), ...N3); }
    for (const h of hs) { if (!h.arch) continue; for (let q = 0; q < AN; q++) { const ua = h.a + h.w * q / AN, ub = h.a + h.w * (q + 1) / AN, y1a = archY(h, ua), y2a = archY(h, ub); mb.quad(mb.v(...P3(ua, y1a, w), ...N3, ua / UK, y1a / UK), mb.v(...P3(ub, y2a, w), ...N3, ub / UK, y2a / UK), vv(ub, h.top), vv(ua, h.top), ...N3); } } }
  mb.tint(...(o.tone || [1, 1, 1]).map(v => v * .94)); const ud = ax === 'x' ? [1, 0, 0] : [0, 0, 1];
  for (const h of hs) { const ys = [h.y0, ...Y.filter(y => y > h.y0 + 1e-4 && y < h.sp - 1e-4), h.sp];
    for (let j = 0; j < ys.length - 1; j++) { mb.face(P3(h.a, ys[j], w0), P3(h.a, ys[j], w1), P3(h.a, ys[j + 1], w1), P3(h.a, ys[j + 1], w0), UK, ud); mb.face(P3(h.b, ys[j], w0), P3(h.b, ys[j], w1), P3(h.b, ys[j + 1], w1), P3(h.b, ys[j + 1], w0), UK, ud.map(v => -v)); }
    if (h.y0 > y0 + .02) mb.face(P3(h.a, h.y0, w0), P3(h.b, h.y0, w0), P3(h.b, h.y0, w1), P3(h.a, h.y0, w1), UK, [0, 1, 0]);
    if (h.arch) for (let q = 0; q < AN; q++) { const ua = h.a + h.w * q / AN, ub = h.a + h.w * (q + 1) / AN, ya = archY(h, ua), yb2 = archY(h, ub), m2 = ((ua + ub) / 2 - h.u) / (h.w / 2); mb.face(P3(ua, ya, w0), P3(ub, yb2, w0), P3(ub, yb2, w1), P3(ua, ya, w1), UK, [ud[0] * -m2 * .8, -1, ud[2] * -m2 * .8]); }
    else if (h.sp < y1 - .01 && h.lintel === false) mb.face(P3(h.a, h.sp, w0), P3(h.b, h.sp, w0), P3(h.b, h.sp, w1), P3(h.a, h.sp, w1), UK, [0, -1, 0]); }
  if (o.top === 'round') { const prof = [[0, 0], [.2, .04], [.5, .06], [.8, .04], [1, 0]], VX = grid1(u0, u1, .8, []); let prev = null; for (const u of VX) { const row = prof.map(([f, hh]) => mb.v(...P3(u, y1 + hh, w0 + t * f), ...(ax === 'x' ? [0, .8, (f - .5) * 1.2] : [(f - .5) * 1.2, .8, 0]), u / UK, f * t / UK)); if (prev) for (let q = 0; q < 4; q++) mb.quad(prev[q], row[q], row[q + 1], prev[q + 1], 0, 1, 0); prev = row; } }
  else if (o.top === 'flat') mb.face(P3(u0, y1, w0), P3(u1, y1, w0), P3(u1, y1, w1), P3(u0, y1, w1), UK, [0, 1, 0]);
  const ends = o.ends || [true, true]; for (const [u, s, e] of [[u0, -1, ends[0]], [u1, 1, ends[1]]]) if (e) mb.face(P3(u, y0, w0), P3(u, y0, w1), P3(u, y1, w1), P3(u, y1, w0), UK, ax === 'x' ? [s, 0, 0] : [0, 0, s]);
  mb.flush(k, M, bake);
  for (const h of hs) if (!h.arch && h.lintel !== false && h.sp < y1 - .2) { mb.tint(.5, .4, .3); const A = P3(h.a - .16, 0, w0 - .025), B = P3(h.b + .16, 0, w1 + .025); mb.box(Math.min(A[0], B[0]), Math.max(A[0], B[0]), h.sp, h.sp + .15, Math.min(A[2], B[2]), Math.max(A[2], B[2]), 1.3); mb.flush(k, 'ar_amwood', bake); }
  for (const h of hs) { h.O = (u, y) => P3(u, y, w0); h.I = (u, y) => P3(u, y, w1); h.ud = ud; h.wi = w1; h.nIn = ax === 'x' ? [0, 0, 1] : [1, 0, 0]; }
  if (o.col === false) return hs;
  const capY = y1 + (o.top === 'round' ? .06 : 0), put = (a, b2, ya, yc) => (ax === 'x' ? COL(k, a, b2, ya, yc, w0, w1, 'concrete', o.mm ?? 1) : COL(k, w0, w1, ya, yc, a, b2, 'concrete', o.mm ?? 1));
  holeCols(put, u0, u1, y0, capY, hs);
  return hs;
}

/* ---------- tour ronde : fût à fruit, plein jusqu'à yS, plate-forme à acrotère, merlons à gradins ----------
   o : { cx, cz, R, yb, y0 (pied), yS (sol de la plate-forme), yTop (dessus de l'acrotère), tp, holes [{a0,a1 (angles), y0, y1}] } */
export function roundTower(ctx, o) {
  const { k, bake } = ctx, mb = new MB(), { cx, cz, R, yb, yS } = o, bt = o.bt ?? .012, UK = 2.6, y0 = o.y0 ?? yb, top = o.yTop, n = Math.max(24, Math.round(TAU * R / .4)), M = o.m || 'ar_amplaster', tone = o.tone || [1, 1, 1], tp = o.tp ?? .42;
  const Rr = y => R - Math.max(0, bt * (y - y0)), holes = o.holes || [], norm = a => ((a % TAU) + TAU) % TAU, inH = (a, y) => holes.some(h => norm(a - h.a0) < norm(h.a1 - h.a0) && y > h.y0 && y < h.y1);
  const hw = a => { let w = 1; for (const h of holes) { const da = Math.min(Math.abs(norm(a - h.a0 + Math.PI) - Math.PI), Math.abs(norm(a - h.a1 + Math.PI) - Math.PI)) * R; w = Math.min(w, sm(da / .5)); } return w; };
  const bump = (a, y) => .014 * (vn(a * R * 1.3 + cx, y * 1.1) - .5) * hw(a);
  const ROWS = grid1(yb, top, .6, [yb, yS, top, ...holes.flatMap(h => [h.y0, h.y1])]), angs = [...new Set([...Array.from({ length: n + 1 }, (_, i) => +(i / n * TAU).toFixed(6)), ...holes.flatMap(h => [norm(h.a0), norm(h.a1)].map(a => +a.toFixed(6)))])].sort((p, q) => p - q);
  mb.tint(...tone); const VM = new Map(), vv = (a, y) => { const key = a.toFixed(5) + ':' + y.toFixed(4); let q = VM.get(key); if (q === undefined) { const rr = Rr(y) + bump(a, y), c = Math.cos(a), s = Math.sin(a); q = mb.v(cx + c * rr, y, cz + s * rr, c, bt, s, a * R / UK, y / UK); VM.set(key, q); } return q; };
  for (let i = 0; i < angs.length - 1; i++) { const a0 = angs[i], a1 = angs[i + 1], am = (a0 + a1) / 2; if (a1 - a0 < 1e-5) continue; for (let j = 0; j < ROWS.length - 1; j++) { const ym = (ROWS[j] + ROWS[j + 1]) / 2; if (inH(am, ym)) continue; mb.quad(vv(a0, ROWS[j]), vv(a1, ROWS[j]), vv(a1, ROWS[j + 1]), vv(a0, ROWS[j + 1]), Math.cos(am), 0, Math.sin(am)); } }
  mb.flush(k, M, bake);
  const Rin = y => Rr(y) - tp; mb.tint(...tone.map(v => v * .95));
  const ys = ROWS.filter(y => y >= yS - .03 - 1e-4); if (ys[0] > yS - .03) ys.unshift(yS - .03);
  for (let i = 0; i < angs.length - 1; i++) { const a0 = angs[i], a1 = angs[i + 1], am = (a0 + a1) / 2; if (a1 - a0 < 1e-5) continue; for (let j = 0; j < ys.length - 1; j++) { const ym = (ys[j] + ys[j + 1]) / 2; if (inH(am, ym)) continue; const P = (a, y) => mb.v(cx + Math.cos(a) * Rin(y), y, cz + Math.sin(a) * Rin(y), -Math.cos(a), 0, -Math.sin(a), a * R / UK, y / UK); mb.quad(P(a0, ys[j]), P(a1, ys[j]), P(a1, ys[j + 1]), P(a0, ys[j + 1]), -Math.cos(am), 0, -Math.sin(am)); } }
  /* baies : jambages (coupés au chaperon si la baie monte jusqu'en haut : brèche d'accès), linteau sous la baie fermée, appui ; au ras de la plate-forme, seuil
     du nu intérieur (+4 cm, là où s'arrête le sol) au nu extérieur */
  for (const h of holes) { const yT = Math.min(h.y1, top); for (const [a, s] of [[h.a0, 1], [h.a1, -1]]) { const c = Math.cos(a), sn = Math.sin(a); mb.face([cx + c * Rr(h.y0), h.y0, cz + sn * Rr(h.y0)], [cx + c * Rin(h.y0), h.y0, cz + sn * Rin(h.y0)], [cx + c * Rin(yT), yT, cz + sn * Rin(yT)], [cx + c * Rr(yT), yT, cz + sn * Rr(yT)], UK, [-sn * s, 0, c * s]); }
    const na = Math.max(2, Math.ceil(norm(h.a1 - h.a0) * R / .3)); for (let q = 0; q < na; q++) { const a = h.a0 + norm(h.a1 - h.a0) * q / na, b2 = h.a0 + norm(h.a1 - h.a0) * (q + 1) / na; for (const [y, ny] of [...(h.y1 < top - .01 ? [[h.y1, -1]] : []), ...(h.y0 > yS - .02 ? [[h.y0, 1]] : [])]) { const ri = y <= yS + .02 ? Rin(y) + .04 : Rin(y); mb.face([cx + Math.cos(a) * Rr(y), y, cz + Math.sin(a) * Rr(y)], [cx + Math.cos(b2) * Rr(y), y, cz + Math.sin(b2) * Rr(y)], [cx + Math.cos(b2) * ri, y, cz + Math.sin(b2) * ri], [cx + Math.cos(a) * ri, y, cz + Math.sin(a) * ri], UK, [0, ny, 0]); } } }
  mb.flush(k, M, bake);
  { mb.tint(...tone.map(v => v * 1.04)); const prof = [[0, 0], [.2, .045], [.5, .07], [.8, .045], [1, 0]], open = a => holes.some(h => h.y1 >= top - .01 && norm(a - h.a0) < norm(h.a1 - h.a0) - 1e-4); let prev = null;
    /* chaperon : pas au-dessus d'une brèche ouverte jusqu'en haut ; il s'arrête net sur les jambages */
    const capA = [...new Set([...Array.from({ length: n + 1 }, (_, i) => i / n * TAU), ...holes.filter(h => h.y1 >= top - .01).flatMap(h => [norm(h.a0), norm(h.a1)])])].sort((p, q) => p - q);
    for (let i = 0; i < capA.length; i++) { const a = capA[i]; if (i && open((capA[i - 1] + a) / 2)) { prev = null; } const c = Math.cos(a), s = Math.sin(a), row = prof.map(([f, hh]) => { const rr = Rr(top) - tp * f + (f === 0 ? bump(a, top) : 0); return mb.v(cx + c * rr, top + hh, cz + s * rr, c * (.5 - f), .8, s * (.5 - f), a * R / UK, f); }); if (prev) for (let q = 0; q < 4; q++) mb.quad(prev[q], row[q], row[q + 1], prev[q + 1], 0, 1, 0); prev = row; }
    /* bouts du chaperon au droit d'une brèche : profil fermé jusqu'au dessus du jambage */
    for (const h of holes) if (h.y1 >= top - .01) for (const [a, sg] of [[h.a0, -1], [h.a1, 1]]) { const c = Math.cos(a), s = Math.sin(a), tn = [-s * sg, 0, c * sg], pts = prof.map(([f, hh]) => { const rr = Rr(top) - tp * f + (f === 0 ? bump(a, top) : 0); return mb.v(cx + c * rr, top + hh, cz + s * rr, ...tn, f, hh); }); for (let q = 1; q < pts.length - 1; q++) mb.tri3(pts[0], pts[q], pts[q + 1], ...tn); }
    mb.flush(k, M, bake); }
  if (o.floor !== false) { mb.tint(...(o.ftone || [1.03, 1, .95])); const rr = Rin(yS) + .04, ids = [mb.v(cx, yS, cz, 0, 1, 0, cx / 2.6, cz / 2.6)]; for (let i = 0; i <= n; i++) { const a = i / n * TAU; ids.push(mb.v(cx + Math.cos(a) * rr, yS, cz + Math.sin(a) * rr, 0, 1, 0, (cx + Math.cos(a) * rr) / 2.6, (cz + Math.sin(a) * rr) / 2.6)); } for (let i = 1; i <= n; i++) mb.tri3(ids[0], ids[i], ids[i + 1], 0, 1, 0); mb.flush(k, o.fm || 'ar_amplaster', bake); }
  if (o.cren !== false) { const nm2 = Math.max(6, Math.floor(TAU * (Rr(top) - tp / 2) / (o.pitch || 1.05))); mb.tint(...tone.map(v => v * 1.02));
    for (let i = 0; i < nm2; i++) { const a = (i + .5) / nm2 * TAU; if (o.skipA && o.skipA(a)) continue; const c = Math.cos(a), s = Math.sin(a), ro = Rr(top) - .015, ri = Rr(top) - tp + .015, hwM = (o.mw || .54) / 2, mh = o.mh || .6, y2 = top + .02;
      const P = (u, y, rr) => [cx + c * rr - s * u, y, cz + s * rr + c * u], h3 = mh / 3, pts = [[-hwM, 0], [hwM, 0], [hwM, h3], [hwM * .68, h3], [hwM * .68, 2 * h3], [hwM * .36, 2 * h3], [hwM * .3, mh], [-hwM * .3, mh], [-hwM * .36, 2 * h3], [-hwM * .68, 2 * h3], [-hwM * .68, h3], [-hwM, h3]];
      const fo = pts.map(([u, y]) => mb.v(...P(u, y2 + y, ro), c, 0, s, u / UK, (y2 + y) / UK)), fi = pts.map(([u, y]) => mb.v(...P(u, y2 + y, ri), -c, 0, -s, u / UK, (y2 + y) / UK));
      for (let q = 1; q < pts.length - 1; q++) { mb.tri3(fo[0], fo[q], fo[q + 1], c, 0, s); mb.tri3(fi[0], fi[q], fi[q + 1], -c, 0, -s); }
      for (let q = 0; q < pts.length; q++) { const q2 = (q + 1) % pts.length, du = pts[q2][0] - pts[q][0], dy = pts[q2][1] - pts[q][1], l = Math.hypot(du, dy) || 1, nu = dy / l, ny = -du / l; if (q === 0) continue; mb.quad(mb.v(...P(pts[q][0], y2 + pts[q][1], ro), -s * nu, ny, c * nu, 0, 0), mb.v(...P(pts[q2][0], y2 + pts[q2][1], ro), -s * nu, ny, c * nu, 1, 0), mb.v(...P(pts[q2][0], y2 + pts[q2][1], ri), -s * nu, ny, c * nu, 1, .2), mb.v(...P(pts[q][0], y2 + pts[q][1], ri), -s * nu, ny, c * nu, 0, .2), -s * nu, ny, c * nu); }
      const cs = [P(-hwM, 0, ro), P(hwM, 0, ri), P(hwM, 0, ro), P(-hwM, 0, ri)]; { const cm = COL(k, Math.min(...cs.map(p => p[0])), Math.max(...cs.map(p => p[0])), top, y2 + mh, Math.min(...cs.map(p => p[2])), Math.max(...cs.map(p => p[2]))); if (cm) cm.amTw = 1; } }
    mb.flush(k, M, bake); }
  { const sC = k.solids.length; k.disc(cx, cz, R, yb, yS, 'concrete'); for (let i = sC; i < k.solids.length; i++) k.solids[i].mm = 1; }
  const NB = 36; for (let i = 0; i < NB; i++) { const a0 = i / NB * TAU, a1 = (i + 1) / NB * TAU, am = (a0 + a1) / 2, ro = Rr(yS) - .02, ri = ro - tp + .04, xs = [Math.cos(a0) * ro, Math.cos(a1) * ro, Math.cos(a0) * ri, Math.cos(a1) * ri], zs = [Math.sin(a0) * ro, Math.sin(a1) * ro, Math.sin(a0) * ri, Math.sin(a1) * ri];
    let segsY = [[yS, top + .04]]; for (const h of holes) if (inH(am, (h.y0 + h.y1) / 2)) segsY = minus(0, 1, []).length ? segsY.flatMap(([p, q]) => (h.y1 <= p || h.y0 >= q ? [[p, q]] : [...(h.y0 > p ? [[p, h.y0]] : []), ...(h.y1 < q ? [[h.y1, q]] : [])])) : segsY;
    for (const [p, q] of segsY) { const cp = COL(k, cx + Math.min(...xs), cx + Math.max(...xs), p, q, cz + Math.min(...zs), cz + Math.max(...zs), 'concrete', 1); if (cp) cp.amTw = 1; }
    /* acrotère de tour : on ne s'y perche pas ; petits volumes de mouvement sur l'axe du mur (ils ne débordent ni sur la plate-forme ni dans la brèche) */
    if (segsY.length && segsY[segsY.length - 1][1] >= top) { const rm = (ro + ri) / 2; for (let j = 0; j < 3; j++) { const a = a0 + (a1 - a0) * (j + .5) / 3, x = cx + Math.cos(a) * rm, z = cz + Math.sin(a) * rm, s = k.col(x - .15, x + .15, top - .03, top + 2.2, z - .15, z + .15); s.mm = 0; s.mvo = 1; s.amTw = 1; } } }
  return { Rr, Rin, n, top };
}

/* ---------- plancher / toit : dalle de terre sur solives de palmier et natte ; trou (trémie) facultatif ----------
   top : dessus ; o.th épaisseur ; o.joists 'x'|'z' ; o.hole [x0,x1,z0,z1] ; o.floor 'plaster'|'mat'|'pave'|'sand' ; o.ur [x0,x1,z0,z1] : dessous (sinon = dessus) */
export function slab(ctx, x0, x1, z0, z1, top, o = {}) {
  const { k, bake } = ctx, th = o.th ?? .32, hole = o.hole || null, mb = new MB(), fm = o.floor === 'pave' ? 'ar_ampave' : o.floor === 'mat' ? 'ar_ammat' : o.floor === 'sand' ? 'ar_amsand' : 'ar_amplaster', ft = o.ftone || [1.04, 1.01, .95];
  const cut = (a, b2, c, d) => (hole ? [[a, hole[0], c, d], [hole[1], b2, c, d], [Math.max(a, hole[0]), Math.min(b2, hole[1]), c, hole[2]], [Math.max(a, hole[0]), Math.min(b2, hole[1]), hole[3], d]] : [[a, b2, c, d]]).filter(q => q[1] - q[0] > .01 && q[3] - q[2] > .01);
  const rects = cut(x0, x1, z0, z1); mb.tint(...ft);
  for (const [a, b2, c, d] of rects) { const nx = Math.max(1, Math.round((b2 - a) / 1.5)), nz = Math.max(1, Math.round((d - c) / 1.5)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const xa = a + (b2 - a) * i / nx, xb = a + (b2 - a) * (i + 1) / nx, za = c + (d - c) * j / nz, zb = c + (d - c) * (j + 1) / nz; mb.face([xa, top, za], [xb, top, za], [xb, top, zb], [xa, top, zb], fm === 'ar_ammat' ? 1 : 2.6, [0, 1, 0]); } }
  mb.flush(k, fm, bake);
  if (o.col !== false) for (const [a, b2, c, d] of rects) { const s = COL(k, a, b2, top - th, top, c, d, 'concrete', 0); if (s && o.roof) s.amRoof = 1; }
  if (o.under === false) return;
  const [ux0, ux1, uz0, uz1] = o.ur || [x0, x1, z0, z1], urs = cut(ux0, ux1, uz0, uz1), ja = o.joists || (ux1 - ux0 < uz1 - uz0 ? 'x' : 'z'), yj = top - th, rj = .085, step = .48;
  mb.tint(.86, .8, .7); for (const [a, b2, c, d] of urs) mb.face([a, yj + rj * 1.6, d], [b2, yj + rj * 1.6, d], [b2, yj + rj * 1.6, c], [a, yj + rj * 1.6, c], 1, [0, -1, 0]); mb.flush(k, 'ar_ammat', bake);
  mb.tint(.62, .5, .38);
  const run = (fixed, lo, hi, along) => { const cutL = hole ? (along === 'x' ? (fixed > hole[2] - .1 && fixed < hole[3] + .1 ? [[hole[0], hole[1]]] : []) : (fixed > hole[0] - .1 && fixed < hole[1] + .1 ? [[hole[2], hole[3]]] : [])) : []; for (const [s0, s1] of minus(lo, hi, cutL)) { const r1 = rj * (.9 + .2 * vn(fixed * 3, s0)); mb.tube(along === 'x' ? [s0 + .01, yj + rj, fixed] : [fixed, yj + rj, s0 + .01], along === 'x' ? [s1 - .01, yj + rj, fixed] : [fixed, yj + rj, s1 - .01], r1, r1 * .9, 5, 1.2, false); } };
  if (ja === 'x') for (let z = uz0 + step / 2; z < uz1 - .05; z += step) run(z, ux0, ux1, 'x'); else for (let x = ux0 + step / 2; x < ux1 - .05; x += step) run(x, uz0, uz1, 'z');
  mb.flush(k, 'ar_ampalm', bake);
  if (hole) { mb.tint(1, .97, .92); const [a, b2, c, d] = hole; mb.face([a, yj, c], [b2, yj, c], [b2, top, c], [a, top, c], 2.6, [0, 0, 1]); mb.face([a, yj, d], [b2, yj, d], [b2, top, d], [a, top, d], 2.6, [0, 0, -1]); mb.face([a, yj, c], [a, yj, d], [a, top, d], [a, top, c], 2.6, [1, 0, 0]); mb.face([b2, yj, c], [b2, yj, d], [b2, top, d], [b2, top, c], 2.6, [-1, 0, 0]); mb.flush(k, 'ar_amplaster', bake); }
}

/* ---------- escalier de terre plein (marches enduites, nez de bois) ; collision par marche, du pied (base) au dessus ----------
   x,z : milieu du bord avant de la première marche ; dir 'x+','x-','z+','z-' ; w largeur. Renvoie { run, n, r } */
export function mudStair(ctx, x, z, w, dir, y0, y1, o = {}) {
  const { k, bake } = ctx, mb = new MB(), n = Math.max(1, Math.ceil((y1 - y0) / (o.rise ?? .21) - 1e-6)), r = (y1 - y0) / n, tr = o.tread ?? .28, sg = dir[1] === '+' ? 1 : -1, ax = dir[0], hw = w / 2, base = o.base ?? y0, along = ax === 'x' ? z : x, tone = o.tone || [1.02, .98, .92];
  k.rises.push(r); if (globalThis.__fzFL) globalThis.__fzFL.push({ kind: 'arch', x, z, w, dir, y0, y1, tread: tr, rise: o.rise ?? .21, walls: true, rail: 0 }); const B3 = (a0, a1, ya, yc) => (ax === 'x' ? [a0, a1, ya, yc, along - hw, along + hw] : [along - hw, along + hw, ya, yc, a0, a1]);
  /* [ambre r2] marches lisibles : giron clair, contremarche plus sombre (ombre au pied), flancs avec soubassement ocre ; nez de bois au ras du giron (pas de latte qui dépasse) */
  const P3 = (a, y, c) => (ax === 'x' ? [a, y, c] : [c, y, a]), c0 = along - hw, c1 = along + hw, u0 = ax === 'x' ? x : z, NA = ax === 'x' ? [sg, 0, 0] : [0, 0, sg], NC = ax === 'x' ? [0, 0, 1] : [1, 0, 0];
  const quadT = (A, B, C, D, nrm, ts, kk = 2.6) => { const ids = [A, B, C, D].map((q, i) => { mb.tint(...ts[i]); const ax2 = Math.abs(nrm[0]), ay2 = Math.abs(nrm[1]), uv = ax2 >= ay2 && ax2 >= Math.abs(nrm[2]) ? [q[2] / kk, q[1] / kk] : ay2 >= Math.abs(nrm[2]) ? [q[0] / kk, q[2] / kk] : [q[0] / kk, q[1] / kk]; return mb.v(q[0], q[1], q[2], nrm[0], nrm[1], nrm[2], uv[0], uv[1]); }); mb.quad(ids[0], ids[1], ids[2], ids[3], nrm[0], nrm[1], nrm[2]); };
  const T = f => tone.map(v => v * f), dado = Math.min(.9, (y1 - base) * .35), wallS = o.wallSide || 0;
  for (let i = 0; i < n; i++) { const p0 = u0 + sg * i * tr, p1 = p0 + sg * tr, topY = y0 + r * (i + 1), prevY = i ? y0 + r * i : base, v = .96 + .07 * vn(i * 1.3, along);
    /* giron : bord avant plus clair, fond un peu ombré */
    quadT(P3(p0, topY, c0), P3(p0, topY, c1), P3(p1, topY, c1), P3(p1, topY, c0), [0, 1, 0], [T(1.08 * v), T(1.08 * v), T(.94 * v), T(.94 * v)]);
    /* contremarche */
    quadT(P3(p0, prevY, c0), P3(p0, prevY, c1), P3(p0, topY, c1), P3(p0, topY, c0), NA.map(q => -q), [T(.76 * v), T(.76 * v), T(.9 * v), T(.9 * v)]);
    if (i === n - 1) quadT(P3(p1, base, c0), P3(p1, base, c1), P3(p1, topY, c1), P3(p1, topY, c0), NA, [T(.8), T(.8), T(.9), T(.9)]);
    /* [ambre r2] arête de marche arrondie dans l'enduit, plus claire (usée), au ras du giron */
    mb.tint(...T(1.12 * v)); mb.tube(P3(p0 + sg * .018, topY - .018, c0 + .01), P3(p0 + sg * .018, topY - .018, c1 - .01), .02, .02, 5, 2.6, false);
    /* flancs : soubassement ocre sous dado, enduit au-dessus (le côté contre le mur n'est pas dessiné) */
    for (const [c, sd] of [[c0, -1], [c1, 1]]) { if (wallS === sd) continue; const nrm = NC.map(q => q * sd), yd = Math.min(topY, base + dado), ocre = [.82, .66, .5];
      quadT(P3(p0, base, c), P3(p1, base, c), P3(p1, yd, c), P3(p0, yd, c), nrm, [ocre.map(q => q * .78), ocre.map(q => q * .78), ocre, ocre].map(t => t.map((q, j) => q * tone[j])));
      if (topY > yd + .005) quadT(P3(p0, yd, c), P3(p1, yd, c), P3(p1, topY, c), P3(p0, topY, c), nrm, [T(.9), T(.9), T(.97), T(.97)]); }
    const [qx0, qx1, , , qz0, qz1] = B3(Math.min(p0, p1), Math.max(p0, p1), 0, 0); const c = COL(k, qx0, qx1, base, topY, qz0, qz1, 'concrete', 0); if (c) { c.amStair = 1; c.slope = 1; } }   /* slope : la navigation des bots relie les marches (girons courts) */
  mb.flush(k, o.m || 'ar_amplaster', bake);
  if (o.nose === true) { for (let i = 0; i < n; i++) {   /* [ambre r2] nez de bois seulement sur demande : de loin ils se lisaient encore comme des lattes */ const p0 = u0 + sg * i * tr, topY = y0 + r * (i + 1), e0 = p0 - sg * .008, e1 = p0 + sg * .075, [qx0, qx1, , , qz0, qz1] = B3(Math.min(e0, e1), Math.max(e0, e1), 0, 0), vv = .9 + .2 * vn(i * 2.1, along * 3);
      mb.tint(.66 * vv, .53 * vv, .4 * vv); mb.box(ax === 'x' ? qx0 : qx0 + .015, ax === 'x' ? qx1 : qx1 - .015, topY - .055, topY + .004, ax === 'x' ? qz0 + .015 : qz0, ax === 'x' ? qz1 - .015 : qz1, 1.3, 'y'); } mb.flush(k, 'ar_amwood', bake, { fine: true }); }
  /* limon du côté ouvert : bande d'enduit en pente qui suit les nez de marche (le flanc ne se lit plus comme un coin en dents de scie) */
  if (o.open) { const cE = o.open > 0 ? c1 : c0, wA = cE + o.open * .004, wB = cE + o.open * .085,   /* [ambre r2] hors de l'emmarchement : le pied ne le traverse pas */ uS = u0, uN = u0 + sg * (n - 1) * tr, uE = u0 + sg * n * tr, yl = u => y0 + r + r * (u - u0) * sg / tr;
    const uK = u0 + sg * tr * Math.max(0, (base + .34 - y0 - r) / r), poly = [[uS, base], [uS, y0 + r + .07], [uN, y1 + .07], [uE, y1 + .07], [uE, Math.max(base, y1 - .34)], [uK, base]].filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .005);
    mb.tint(...T(1.0)); mb.ext(ax, poly, Math.min(wA, wB), Math.max(wA, wB), 2.6); mb.flush(k, o.m || 'ar_amplaster', bake); void yl; }
  return { run: n * tr, n, r };
}

/* ---------- muret de terre à chaperon arrondi (garde-corps, enclos) ; collision incluse ---------- */
export function lowWall(ctx, x0, x1, z0, z1, y0, y1, o = {}) {
  const { k, bake } = ctx, mb = new MB(); mb.tint(...(o.tone || [1, .97, .92])); const lx = x1 - x0 >= z1 - z0, cr = Math.min(.06, (lx ? z1 - z0 : x1 - x0) / 3);
  mb.box(x0, x1, y0, y1 - cr, z0, z1, 2.6, 'yY' + (o.skip || '')); const w0 = lx ? z0 : x0, w1 = lx ? z1 : x1, poly = [[w0, y1 - cr], [w1, y1 - cr], [w1 - cr * .4, y1 - cr * .25], [(w0 + w1) / 2, y1], [w0 + cr * .4, y1 - cr * .25]];
  mb.ext(lx ? 'z' : 'x', poly, lx ? x0 : z0, lx ? x1 : z1, 2.6); mb.flush(k, o.m || 'ar_amplaster', bake);
  if (o.col !== false) COL(k, x0, x1, y0, y1 + .02, z0, z1, 'concrete', o.mm ?? 0);
}
/* ---------- muret rampant (garde-corps d'un escalier) : dessus en pente de (a, ya) à (b, yb) le long de ax ; collision en gradins ---------- */
export function rampWall(ctx, ax, a, b, w0, w1, base, ya, yb, o = {}) {
  const { k, bake } = ctx, mb = new MB(); mb.tint(...(o.tone || [1, .97, .92])); const lo = Math.min(a, b), hi = Math.max(a, b), hl = a < b ? ya : yb, hr = a < b ? yb : ya;
  mb.ext(ax, [[lo, base], [hi, base], [hi, hr], [lo, hl]], w0, w1, 2.6); mb.tint(...(o.tone || [1, .97, .92]).map(v => v * 1.04)); mb.ext(ax, [[lo, hl], [hi, hr], [hi, hr + .05], [lo, hl + .05]], w0 - .015, w1 + .015, 2.6); mb.flush(k, o.m || 'ar_amplaster', bake);
  const n = Math.max(1, Math.ceil((hi - lo) / .3)); for (let i = 0; i < n; i++) { const u0 = lo + (hi - lo) * i / n, u1 = lo + (hi - lo) * (i + 1) / n, yt = Math.max(hl + (hr - hl) * i / n, hl + (hr - hl) * (i + 1) / n) + .05; ax === 'x' ? COL(k, u0, u1, base, yt, w0, w1, 'concrete', 0) : COL(k, w0, w1, base, yt, u0, u1, 'concrete', 0); }
}

/* ---------- porte de bois sculptée et cloutée dans le tableau d'une baie (h, de shell ou wallStrip) ----------
   h.leaf : 'open' (rabattue contre le mur intérieur) | 'ajar' ; jamais fermée sur une baie (une porte fermée est un décor posé sur un mur plein) */
export function doorLeaves(ctx, h, o = {}) {
  const { k, bake } = ctx, mb = new MB(), n2 = h.w > 1.6 ? 2 : 1, col = h.col || [.56, .4, .28], R = RS('door:' + h.u.toFixed(2) + ':' + h.y0.toFixed(2)), y0 = h.y0 + .015, y1 = h.sp - .012, th = .07;
  const wIn = h.wi, nIn = h.nIn, ud = h.ud, ax = ud[0] ? 'x' : 'z';
  /* [ambre r2] vantail rabattu vers le mur intérieur (150-170°) ; côté des gonds choisi hors des volées (o.avoid) ; aucun vantail si les deux côtés gênent */
  let hingeB = h.hinge === 'b'; if (o.avoid && n2 === 1) { const Lw0 = h.w - .03, foot = sd => { const u0 = sd ? h.b : h.a - Lw0, u1 = sd ? h.b + Lw0 : h.a, w0 = wIn, w1 = wIn + (nIn[0] + nIn[2]) * .75; return ax === 'x' ? [u0, u1, Math.min(w0, w1), Math.max(w0, w1)] : [Math.min(w0, w1), Math.max(w0, w1), u0, u1]; };
    const okA = !o.avoid(...foot(false)), okB = !o.avoid(...foot(true)); if (!okA && !okB) return; hingeB = okB && (!okA || hingeB); }
  /* chambranle de bois sur le nu intérieur (couvre le jour entre le vantail et le tableau) */
  { const cw = .09, pr = .03, ia = h.I ? null : null; void ia; mb.tint(col[0] * .82, col[1] * .8, col[2] * .78); const W0 = wIn, W1 = wIn + (nIn[0] + nIn[2]) * pr, B2 = (u0, u1, ya, yb2) => (ax === 'x' ? mb.box(u0, u1, ya, yb2, Math.min(W0, W1), Math.max(W0, W1), 1.3) : mb.box(Math.min(W0, W1), Math.max(W0, W1), ya, yb2, u0, u1, 1.3));
    B2(h.a - cw, h.a + .005, h.y0, h.sp + cw, ); B2(h.b - .005, h.b + cw, h.y0, h.sp + cw); B2(h.a - cw, h.b + cw, h.sp - .005, h.sp + cw); mb.flush(k, 'ar_amwood', bake, { fine: true }); }
  for (let l = 0; l < n2; l++) { const left = n2 === 2 ? l === 0 : !hingeB, hu = left ? h.a - .015 : h.b + .015, Lw = h.w / n2 - .03 + .015, open = Math.PI - (h.leaf === 'ajar' ? .38 + .14 * R() : .2 + .06 * R());
    const H0 = ax === 'x' ? [hu, 0, wIn + nIn[2] * .075] : [wIn + nIn[0] * .075, 0, hu], dU = left ? 1 : -1, ca = Math.cos(open), sa = Math.sin(open), dx = ud[0] * dU * ca + nIn[0] * sa, dz = ud[2] * dU * ca + nIn[2] * sa, px = -dz, pz = dx;
    const pt = (s, y, d) => [H0[0] + dx * s + px * d, y, H0[2] + dz * s + pz * d];
    const np = Math.max(3, Math.round(Lw / .17)); for (let q = 0; q < np; q++) { const s0 = Lw * q / np + .003, s1 = Lw * (q + 1) / np - .003, v = .86 + .22 * R(); mb.tint(col[0] * v, col[1] * v, col[2] * v); boxL(mb, pt, s0, s1, y0, y1, -th / 2, th / 2); }
    mb.tint(col[0] * .76, col[1] * .74, col[2] * .72); for (const [ya, yb2] of [[y0 + .12, y0 + .24], [y0 + (y1 - y0) * .48, y0 + (y1 - y0) * .48 + .1], [y1 - .24, y1 - .12]]) for (const sd of [1, -1]) boxL(mb, pt, .04, Lw - .04, ya, yb2, sd * th / 2, sd * (th / 2 + .022));
    for (const [ya, yb2] of [[y0 + .3, y0 + (y1 - y0) * .44], [y0 + (y1 - y0) * .56, y1 - .3]]) { mb.tint(col[0] * .92, col[1] * .9, col[2] * .86); for (const sd of [1, -1]) diamond(mb, pt, Lw / 2, (ya + yb2) / 2, Math.min(Lw * .3, (yb2 - ya) * .3), (yb2 - ya) * .36, sd * th / 2, sd * .028); }
    mb.flush(k, 'ar_amwood', bake);
    mb.tint(.3, .29, .27); for (const ya of [y0 + .18, y0 + (y1 - y0) * .48 + .05, y1 - .18]) for (let s = .1; s < Lw - .05; s += .2) for (const sd of [1, -1]) mb.tube(pt(s, ya, sd * (th / 2 + .02)), pt(s, ya, sd * (th / 2 + .042)), .017, .008, 4, .2, 'b');
    mb.flush(k, 'ar_iron', bake, { fine: true });
    /* collision en 4 tronçons le long du vantail (la boîte englobante d'un vantail en biais bouchait la porte) */
    for (let sgi = 0; sgi < 4; sgi++) { const s0 = Lw * sgi / 4, s1 = Lw * (sgi + 1) / 4, P4 = [pt(s0, y0, -th / 2), pt(s0, y0, th / 2), pt(s1, y0, -th / 2), pt(s1, y0, th / 2)];
      const q = COL(k, Math.min(...P4.map(p => p[0])) - .01, Math.max(...P4.map(p => p[0])) + .01, y0, y1, Math.min(...P4.map(p => p[2])) - .01, Math.max(...P4.map(p => p[2])) + .01, 'wood', 0); if (q) { q.amLeaf = 1; q.y0 -= .04; } } }
}
/* porte fermée (décor) posée contre un parement plein : cadre, planches, traverses, clous ; ax/w : plan du mur ; s : sens extérieur */
export function fakeDoor(ctx, ax, w, s, u, y0, wd, ht, o = {}) {
  const { k, bake } = ctx, mb = new MB(), col = o.col || [.5, .36, .25], R = RS('fdoor:' + u.toFixed(2)), P = (uu, y, d) => (ax === 'x' ? [uu, y, w + s * d] : [w + s * d, y, uu]);
  const B = (u0, u1, ya, yb2, d0, d1) => { const A = P(u0, ya, d0), C = P(u1, yb2, d1); mb.box(Math.min(A[0], C[0]), Math.max(A[0], C[0]), ya, yb2, Math.min(A[2], C[2]), Math.max(A[2], C[2]), 1.3); };
  mb.tint(.42, .32, .23); B(u - wd / 2 - .12, u - wd / 2, y0, y0 + ht + .12, 0, .08); B(u + wd / 2, u + wd / 2 + .12, y0, y0 + ht + .12, 0, .08); B(u - wd / 2 - .12, u + wd / 2 + .12, y0 + ht, y0 + ht + .14, 0, .08);
  const np = Math.max(4, Math.round(wd / .17)); for (let q = 0; q < np; q++) { const a = u - wd / 2 + wd * q / np + .003, b2 = u - wd / 2 + wd * (q + 1) / np - .003, v = .86 + .22 * R(); mb.tint(col[0] * v, col[1] * v, col[2] * v); B(a, b2, y0, y0 + ht, .005, .05); }
  mb.tint(col[0] * .76, col[1] * .74, col[2] * .72); for (const ya of [y0 + .15, y0 + ht * .5, y0 + ht - .25]) B(u - wd / 2 + .05, u + wd / 2 - .05, ya, ya + .1, .05, .075);
  mb.flush(k, 'ar_amwood', bake); mb.tint(.3, .29, .27); for (const ya of [y0 + .2, y0 + ht * .5 + .05, y0 + ht - .2]) for (let q = u - wd / 2 + .1; q < u + wd / 2 - .05; q += .2) mb.tube(P(q, ya, .075), P(q, ya, .1), .017, .008, 4, .2, 'b'); mb.flush(k, 'ar_iron', bake, { fine: true });
}
function boxL(mb, pt, s0, s1, ya, yb, d0, d1) { const A = pt(s0, ya, d0), B = pt(s1, ya, d0), C = pt(s1, ya, d1), Dd = pt(s0, ya, d1), E = pt(s0, yb, d0), F = pt(s1, yb, d0), G = pt(s1, yb, d1), Hh = pt(s0, yb, d1), cx = (A[0] + C[0]) / 2, cz = (A[2] + C[2]) / 2, cy = (ya + yb) / 2;
  const F4 = (p, q, r, s) => { mb.face(p, q, r, s, 1.3, [(p[0] + q[0] + r[0] + s[0]) / 4 - cx, (p[1] + q[1] + r[1] + s[1]) / 4 - cy, (p[2] + q[2] + r[2] + s[2]) / 4 - cz]); };
  F4(A, B, F, E); F4(Dd, C, G, Hh); F4(A, Dd, Hh, E); F4(B, C, G, F); F4(E, F, G, Hh); F4(A, B, C, Dd); }
function diamond(mb, pt, mu, mh, rw, rh, d0, dd) { const T = [[mu, mh + rh], [mu + rw, mh], [mu, mh - rh], [mu - rw, mh]], c = pt(mu, mh, d0 + dd), p0 = pt(mu, mh, d0); for (let i = 0; i < 4; i++) { const a = T[i], b = T[(i + 1) % 4], A = pt(a[0], a[1], d0), B = pt(b[0], b[1], d0), nx = (A[0] + B[0] + c[0]) / 3 - p0[0], ny = (A[1] + B[1] + c[1]) / 3 - p0[1], nz = (A[2] + B[2] + c[2]) / 3 - p0[2]; mb.tri3(mb.v(...A, nx, ny, nz, a[0], a[1]), mb.v(...B, nx, ny, nz, b[0], b[1]), mb.v(...c, nx, ny, nz, mu, mh), nx, ny, nz); } }

/* ---------- fenêtre : moucharabieh (grille de baguettes), barreaux ou volets à lames dans le tableau ---------- */
export function windowFill(ctx, h, o = {}) {
  const { k, bake } = ctx, mb = new MB(), f = o.at ?? .5, col = h.col || [.48, .36, .26], bar = .028, y0 = h.y0, y1 = h.sp, ax = h.ud[0] ? 'x' : 'z';
  const P = (u, y) => { const a = h.O(u, y), b = h.I(u, y); return [a[0] + (b[0] - a[0]) * f, y, a[2] + (b[2] - a[2]) * f]; }, bx = (u0, u1, ya, yb, d) => { const A = P(u0, ya), B = P(u1, yb); mb.box(Math.min(A[0], B[0]) - (ax === 'z' ? d : 0), Math.max(A[0], B[0]) + (ax === 'z' ? d : 0), ya, yb, Math.min(A[2], B[2]) - (ax === 'x' ? d : 0), Math.max(A[2], B[2]) + (ax === 'x' ? d : 0), 1.3); };
  mb.tint(...col);
  if (h.screen === 'lattice') { const nu = Math.max(3, Math.round(h.w / .1)), ny = Math.max(3, Math.round((y1 - y0) / .1)); for (let q = 1; q < nu; q++) { const u = h.a + h.w * q / nu; bx(u - bar / 2, u + bar / 2, y0, y1, .015); } for (let q = 1; q < ny; q++) { const y = y0 + (y1 - y0) * q / ny; bx(h.a, h.b, y - bar / 2, y + bar / 2, .012); } }
  else if (h.screen === 'bars') { const nu = Math.max(2, Math.round(h.w / .14)); mb.tint(.32, .3, .28); for (let q = 1; q < nu; q++) { const u = h.a + h.w * q / nu; mb.tube(P(u, y0), P(u, y1), .014, .014, 5, .2, false); } mb.flush(k, 'ar_iron', bake); return; }
  else { for (const [a, b2] of [[h.a + .01, h.u - .01], [h.u + .01, h.b - .01]]) { for (let y = y0 + .05; y < y1 - .06; y += .12) bx(a, b2, y, y + .08, .012); bx(a, a + .05, y0, y1, .02); bx(b2 - .05, b2, y0, y1, .02); } }
  bx(h.a, h.b, y0, y0 + .05, .03); bx(h.a, h.b, y1 - .05, y1, .03); bx(h.a, h.a + .05, y0, y1, .03); bx(h.b - .05, h.b, y0, y1, .03);
  mb.flush(k, 'ar_amwood', bake, { fine: !!o.fine });
}

/* ---------- façade : bouts de solives (rondins), gargouilles de palmier, évents triangulaires ---------- */
export function facade(ctx, S, o = {}) {
  const { k, bake } = ctx, mb = new MB(), b = S.b, R = RS('facade:' + b.id), cuts = b.cuts || [], streaks = k.amStreaks || (k.amStreaks = []);
  for (const nm of o.sides || ['n', 's', 'e', 'w']) { const sg = S.segOf(nm), L = sg.len, S2 = SIDES[nm], uAt = f => S.uOf(sg, f);
    if (o.beams !== false && L > 2.4) for (let fi = 1; fi < S.floors.length; fi++) { const y = S.floors[fi] - .2; if (y < b.y0 + 1.2) continue; for (let s = .5; s < L - .4; s += .8) { const f = s / L, u = uAt(f); if (S.holes.some(h => h.side === nm && u > h.a - .3 && u < h.b + .3 && y > h.y0 - .35 && y < h.top + .35)) continue; const p = S.at(sg, f, y, .06), len = .14 + .12 * R(), rr = .06 + .02 * R(); if (o.skip && o.skip(p[0], p[2], y)) continue; mb.tint(.48 + .1 * R(), .38, .29); mb.tube([p[0], y + (R() - .5) * .03, p[2]], [p[0] + p[3] * len, y + (R() - .5) * .03, p[2] + p[4] * len], rr, rr * .92, 6, 1.2, 'b'); } }
    if (o.spouts !== false && b.par > .3) { const nS = L > 6 ? 2 : 1; for (let q = 0; q < nS; q++) { const f = (q + 1) / (nS + 1) + (R() - .5) * .08, u = uAt(f); if (S.holes.some(h => h.side === nm && Math.abs(u - h.u) < h.w / 2 + .5)) continue; const y = S.roof + .12, p = S.at(sg, f, y, .1); if (cuts.some(c => Math.hypot(p[0] - c[0], p[2] - c[1]) < c[2] + .3)) continue; if (o.skip && o.skip(p[0], p[2], y)) continue; const len = .75 + .2 * R(); mb.tint(.5, .4, .31); mb.tube([p[0], y, p[2]], [p[0] + p[3] * len, y - .12, p[2] + p[4] * len], .1, .085, 8, 1.2, 'b'); streaks.push([p[0], p[2], p[3], p[4], y, b.y0]); } }
    mb.flush(k, 'ar_ampalm', bake);
    if (o.vents && L > 2.6) { const y = o.ventY ?? S.roof - .6, step = .44, n = Math.floor((L - 1.2) / step); mb.tint(.5, .45, .4); for (let q = 0; q < n; q++) { const s = .6 + q * step + (L - 1.2 - n * step) / 2, f = s / L, u = uAt(f); if (S.holes.some(h => h.side === nm && u > h.a - .4 && u < h.b + .4 && y > h.y0 - .5 && y < h.top + .5)) continue; const p = S.at(sg, f, y, -.006), ud = S2.ax === 'x' ? [1, 0] : [0, 1], hw = .09, hh = .17, nrm = [p[3], 0, p[4]];
      mb.tri3(mb.v(p[0] - ud[0] * hw, y, p[2] - ud[1] * hw, ...nrm, 0, 0), mb.v(p[0] + ud[0] * hw, y, p[2] + ud[1] * hw, ...nrm, 1, 0), mb.v(p[0], y + hh, p[2], ...nrm, .5, 1), ...nrm); } mb.flush(k, 'ar_dark', bake, { fine: true }); }
  }
  mb.flush(k, 'ar_ampalm', bake);
}
