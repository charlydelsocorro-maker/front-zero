/* FRONT ZÉRO : remplissage d'Ambre [ambre r2] (module à part, branché par maps-ambre.js sous garde : un échec n'arrête pas la carte).
   Le propriétaire (10/12) : « toute la carte est en général trop vide », toit-couloir et toits du caravansérail vides.
   Objets de vie d'une oasis tenue par l'armée, tous originaux : charrette à bras, briques crues qui sèchent et piles de briques, enclos de
   palmes, troncs de palmier empilés, gravats de terre, roue cassée, nattes de dattes qui sèchent, ombrière de palmes sur poteaux, banquette de
   terre à natte et coussins, tapis roulés, plateau à thé de cuivre, petite antenne haubanée ; plus les objets du kit d'Ambre (caisses, fûts,
   jarres, sacs de sable, lit de camp, coffre).
   Chaque pose est vérifiée : sol porteur sous l'objet (toits), rien de solide dans son volume, loin des apparitions, des portes, des escaliers,
   des objectifs et des points de passage des bots ; sinon on essaie à côté, puis on renonce (compté dans k.amFill).
   Pur : ni three ni DOM. Mêmes matériaux que la carte (aucun lot de plus, sauf ce que les lots par cellule ajoutent déjà). */
import { MB, COL, RS, TAU, lowWall } from './map-ambre-mud.js?v=rc10.23';
import { crate, drum, jar, sandbags, rug, cushion, cot, chest, pot, pergola } from './map-ambre-props.js?v=rc10.23';

/* ---------- charrette à bras : plateau à ridelles, deux roues à rayons, brancards posés au sol, sacs dedans ---------- */
function cart(ctx, x, z, y, a) {
  const { k, bake } = ctx, mb = new MB(), R = RS('cart:' + x.toFixed(1)), ca = Math.cos(a), sa = Math.sin(a), P = (u, h, v) => [x + u * ca - v * sa, y + h, z + u * sa + v * ca];
  const BXL = (u0, u1, h0, h1, v0, v1) => { const c = [P(u0, h0, v0), P(u1, h0, v0), P(u1, h0, v1), P(u0, h0, v1), P(u0, h1, v0), P(u1, h1, v0), P(u1, h1, v1), P(u0, h1, v1)], F = (A, B, C, D, n) => mb.face(A, B, C, D, 1.3, n);
    F(c[4], c[5], c[6], c[7], [0, 1, 0]); F(c[0], c[1], c[5], c[4], [sa, 0, -ca]); F(c[3], c[2], c[6], c[7], [-sa, 0, ca]); F(c[0], c[3], c[7], c[4], [-ca, 0, -sa]); F(c[1], c[2], c[6], c[5], [ca, 0, sa]); F(c[0], c[1], c[2], c[3], [0, -1, 0]); };
  const L = 1.7, W = 1.05, hb = .62, wr = .46;
  mb.tint(.6, .47, .34); BXL(-L / 2, L / 2, hb, hb + .07, -W / 2, W / 2);
  mb.tint(.55, .43, .31); for (const v of [-W / 2, W / 2 - .05]) BXL(-L / 2, L / 2, hb + .07, hb + .34, v, v + .05); BXL(L / 2 - .05, L / 2, hb + .07, hb + .3, -W / 2, W / 2);
  for (const v of [-W / 2 + .1, W / 2 - .1]) { const s0 = P(-L / 2, hb + .02, v), s1 = P(-L / 2 - 1.45, .05, v * .7); mb.tube(s0, s1, .035, .03, 5, .6, true); }
  mb.tint(.5, .39, .28); for (const sd of [-1, 1]) { const c = P(0, wr, sd * (W / 2 + .1)); for (let q = 0; q < 12; q++) { const a0 = q / 12 * TAU, a1 = (q + 1) / 12 * TAU, A = [c[0] + Math.cos(a0) * wr * ca, c[1] + Math.sin(a0) * wr, c[2] + Math.cos(a0) * wr * sa], B = [c[0] + Math.cos(a1) * wr * ca, c[1] + Math.sin(a1) * wr, c[2] + Math.cos(a1) * wr * sa]; mb.tube(A, B, .035, .035, 5, .4, false); }
    for (let q = 0; q < 6; q++) { const a0 = q / 6 * TAU + .3; mb.tube(c, [c[0] + Math.cos(a0) * wr * ca, c[1] + Math.sin(a0) * wr, c[2] + Math.cos(a0) * wr * sa], .018, .018, 4, .3, false); } mb.tube([c[0] - .07 * sa, c[1], c[2] + .07 * ca], [c[0] + .07 * sa, c[1], c[2] - .07 * ca], .07, .07, 8, .3, true); }
  { const c0 = P(0, wr, -W / 2 - .12), c1 = P(0, wr, W / 2 + .12); mb.tube(c0, c1, .03, .03, 5, .4, true); }
  mb.flush(k, 'ar_amwood', bake);
  mb.tint(.84, .76, .58); for (const [u, v, r] of [[-.35, -.2, .26], [.25, -.18, .24], [-.05, .22, .25]]) { const p = P(u, hb + .07, v); pot(mb, p[0], p[1], p[2], r, .42, [[.8, 0], [1, .25], [.98, .7], [.75, .95], [.35, 1]]); } mb.flush(k, 'ar_amcloth', bake);
  const cs = [P(-L / 2, 0, -W / 2 - .2), P(L / 2, 0, -W / 2 - .2), P(L / 2, 0, W / 2 + .2), P(-L / 2, 0, W / 2 + .2)]; COL(k, Math.min(...cs.map(p => p[0])), Math.max(...cs.map(p => p[0])), y, y + hb + .45, Math.min(...cs.map(p => p[2])), Math.max(...cs.map(p => p[2])), 'wood', 0);
  void R;
}
/* ---------- briques crues qui sèchent en rangs, moule de bois ; pile de briques montée en quinconce ---------- */
function brickField(ctx, x0, x1, z0, z1, y) {
  const { k, bake } = ctx, mb = new MB(), R = RS('bf:' + x0.toFixed(1));
  for (let z = z0 + .1; z < z1 - .15; z += .24) for (let x = x0 + .1; x < x1 - .3; x += .38) { if (R() < .08) continue; const v = .9 + .2 * R(); mb.tint(.86 * v, .68 * v, .5 * v); mb.box(x, x + .3, y - .02, y + .07, z, z + .15, .6, 'y'); }
  mb.flush(k, 'ar_amplaster', bake);
  mb.tint(.5, .4, .3); { const x = x1 + .15, z = z0 + .1; for (const [a, b, c, d] of [[x, x + .36, z, z + .03], [x, x + .36, z + .2, z + .23], [x, x + .03, z, z + .23], [x + .33, x + .36, z, z + .23]]) mb.box(a, b, y, y + .09, c, d, .5); mb.tube([x + .36, y + .06, z + .115], [x + .62, y + .1, z + .115], .02, .02, 4, .3, true); } mb.flush(k, 'ar_amwood', bake);
}
function brickStack(ctx, x, z, y, nL = 5) {
  const { k, bake } = ctx, mb = new MB(), R = RS('bs:' + x.toFixed(1) + z.toFixed(1));
  for (let l = 0; l < nL; l++) { const h0 = y + l * .1, alongX = l % 2 === 0; for (let q = 0; q < 3; q++) for (let p = 0; p < 2; p++) { const v = .88 + .2 * R(); mb.tint(.86 * v, .67 * v, .49 * v); if (alongX) mb.box(x - .32 + p * .33, x - .32 + p * .33 + .31, h0, h0 + .09, z - .25 + q * .17, z - .25 + q * .17 + .15, .6, 'y'); else mb.box(x - .25 + q * .17, x - .25 + q * .17 + .15, h0, h0 + .09, z - .32 + p * .33, z - .32 + p * .33 + .31, .6, 'y'); } }
  mb.flush(k, 'ar_amplaster', bake); COL(k, x - .33, x + .33, y, y + nL * .1, z - .33, z + .33, 'concrete', 0);
}
/* ---------- enclos de palmes (barasti) : panneaux de nervures sur poteaux, deux lisses ---------- */
function palmFence(ctx, pts, yAt, h = 1.05) {
  const { k, bake } = ctx, mb = new MB(), mp = new MB();
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.2)), nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let q = 0; q < n; q++) { const t0 = q / n, t1 = (q + 1) / n, xa = ax + (bx - ax) * t0, za = az + (bz - az) * t0, xb = ax + (bx - ax) * t1, zb = az + (bz - az) * t1, ya = yAt(xa, za), yb = yAt(xb, zb);
      for (const sd of [1, -1]) { mp.tint(1.05 * (sd > 0 ? 1 : .85), .88 * (sd > 0 ? 1 : .85), .6 * (sd > 0 ? 1 : .85)); const o = sd * .012; mp.face([xa + nx * o, ya - .05, za + nz * o], [xb + nx * o, yb - .05, zb + nz * o], [xb + nx * o, yb + h, zb + nz * o], [xa + nx * o, ya + h, za + nz * o], 1.1, [nx * sd, 0, nz * sd]); }
      mb.tint(.5, .4, .3); mb.tube([xa, ya - .1, za], [xa, ya + h + .08, za], .04, .035, 6, .6, true); for (const hh of [.3, h - .15]) mb.tube([xa + nx * .03, ya + hh, za + nz * .03], [xb + nx * .03, yb + hh, zb + nz * .03], .022, .022, 4, .4, false);
      const c = COL(k, Math.min(xa, xb) - .04, Math.max(xa, xb) + .04, Math.min(ya, yb) - .05, Math.max(ya, yb) + h, Math.min(za, zb) - .04, Math.max(za, zb) + .04, 'wood', 0); void c; }
    if (i === pts.length - 2) { const ya = yAt(bx, bz); mb.tube([bx, ya - .1, bz], [bx, ya + h + .08, bz], .04, .035, 6, .6, true); } }
  mp.flush(k, 'ar_amthatch', bake); mb.flush(k, 'ar_amwood', bake);
}
/* ---------- troncs de palmier empilés, bout scié clair ---------- */
function logPile(ctx, x, z, y, a = 0) {
  const { k, bake } = ctx, mb = new MB(), R = RS('logs:' + x.toFixed(1)), ca = Math.cos(a), sa = Math.sin(a), L = 2.2;
  const rows = [[-.3, 0], [0, 0], [.3, 0], [-.15, .25], [.15, .25], [0, .5]];
  for (const [v, h] of rows) { const r = .13 + .03 * R(), l = L * (.85 + .25 * R()), du = (R() - .5) * .3, c = [x - v * sa + du * ca, y + r + h * .98, z + v * ca + du * sa]; mb.tint(.78 + .1 * R(), .7, .58); mb.tube([c[0] - ca * l / 2, c[1], c[2] - sa * l / 2], [c[0] + ca * l / 2, c[1], c[2] + sa * l / 2], r, r * .95, 10, .9, false);
    mb.tint(1.15, .95, .7); for (const sd of [-1, 1]) { const e = [c[0] + sd * ca * l / 2, c[1], c[2] + sd * sa * l / 2], m = mb.v(e[0], e[1], e[2], sd * ca, 0, sd * sa, .5, .5), ring = []; for (let q = 0; q < 10; q++) { const an = q / 10 * TAU; ring.push(mb.v(e[0] - Math.cos(an) * r * sa, e[1] + Math.sin(an) * r, e[2] + Math.cos(an) * r * ca, sd * ca, 0, sd * sa, .5 + .4 * Math.cos(an), .5 + .4 * Math.sin(an))); } for (let q = 0; q < 10; q++) mb.tri3(m, ring[q], ring[(q + 1) % 10], sd * ca, 0, sd * sa); } }
  mb.flush(k, 'ar_ampalm', bake);
  const hx = Math.abs(ca) * L / 2 + Math.abs(sa) * .45, hz = Math.abs(sa) * L / 2 + Math.abs(ca) * .45; COL(k, x - hx, x + hx, y, y + .62, z - hz, z + hz, 'wood', 0);
}
/* ---------- gravats de terre : tas bombé et briques cassées ---------- */
function rubble(ctx, x, z, y, r = .8) {
  const { k, bake } = ctx, mb = new MB(), R = RS('rub:' + x.toFixed(1) + z.toFixed(1));
  mb.tint(1.02, .88, .72); pot(mb, x, y - .05, z, r, .44 * r + .14, [[1, 0], [.88, .3], [.62, .7], [.3, .95], [0, 1.02]]);   /* [ambre r2] tas plus haut et plus clair (il se lisait comme une tache plate) */
  for (let q = 0; q < 14; q++) { const an = R() * TAU, d = r * (.35 + .7 * R()), bx = x + Math.cos(an) * d, bz = z + Math.sin(an) * d, w = .12 + .14 * R(), dd = .08 + .08 * R(), v = .85 + .2 * R(); mb.tint(1.0 * v, .8 * v, .62 * v); const fr = d / r, hb = fr < 1 ? (.44 * r + .14) * (1 - fr * fr) * .85 - .07 : 0; mb.box(bx - w, bx + w, y - .02 + Math.max(0, hb), y + .07 + .07 * R() + Math.max(0, hb), bz - dd, bz + dd, .6, 'y'); }
  mb.flush(k, 'ar_amplaster', bake); COL(k, x - r * .6, x + r * .6, y - .1, y + .2 * r, z - r * .6, z + r * .6, 'concrete', 0);
}
/* ---------- roue de charrette cassée, couchée ---------- */
function wheel(ctx, x, z, y) {
  const { k, bake } = ctx, mb = new MB(), wr = .5, yy = y + .05; mb.tint(.5, .4, .29);
  for (let q = 0; q < 12; q++) { if (q === 4) continue; const a0 = q / 12 * TAU, a1 = (q + 1) / 12 * TAU; mb.tube([x + Math.cos(a0) * wr, yy, z + Math.sin(a0) * wr], [x + Math.cos(a1) * wr, yy, z + Math.sin(a1) * wr], .04, .04, 5, .4, true); }
  for (let q = 0; q < 6; q++) { if (q === 2) continue; const a = q / 6 * TAU + .3; mb.tube([x, yy, z], [x + Math.cos(a) * wr, yy, z + Math.sin(a) * wr], .02, .02, 4, .3, false); } mb.tube([x, y, z], [x, y + .12, z], .08, .07, 8, .3, true);
  mb.flush(k, 'ar_amwood', bake);
}
/* ---------- natte de dattes qui sèchent au soleil ---------- */
function dateMat(ctx, x0, x1, z0, z1, y) {
  const { k, bake } = ctx, mb = new MB(), R = RS('dm:' + x0.toFixed(1) + z0.toFixed(1)); mb.tint(1.02, .84, .58); mb.box(x0, x1, y, y + .025, z0, z1, 1, 'y'); mb.flush(k, 'ar_ammat', bake);
  /* [ambre r2] dattes qui sèchent : petits tas bruns faits de dattes une à une (bipyramides de 4 cm), plus quelques dattes éparses ; pas de disques */
  const date = (cx, cy, cz, a, t) => { const L = .036 + .01 * R(), W = .019 + .004 * R(), Hd = .016 + .004 * R(), ux = Math.cos(a), uz = Math.sin(a), tl = (R() - .5) * .5;
    mb.tint(.37 * t, .25 * t, .14 * t); const c = [cx, cy + Hd / 2, cz], P = [[ux * L / 2, tl * L / 2, uz * L / 2], [-ux * L / 2, -tl * L / 2, -uz * L / 2], [-uz * W / 2, 0, ux * W / 2], [0, Hd / 2, 0], [uz * W / 2, 0, -ux * W / 2], [0, -Hd / 2, 0]];
    const id = P.map(d => mb.v(c[0] + d[0], c[1] + d[1], c[2] + d[2], d[0], d[1] + .002, d[2], 0, 0));
    for (let q = 0; q < 4; q++) { const r0 = id[2 + q], r1 = id[2 + (q + 1) % 4], m0 = P[2 + q], m1 = P[2 + (q + 1) % 4]; for (const tp of [0, 1]) { const o = P[tp]; mb.tri3(id[tp], r0, r1, o[0] + m0[0] + m1[0], o[1] + m0[1] + m1[1], o[2] + m0[2] + m1[2]); } } };
  const nP = (x1 - x0) * (z1 - z0) > 1.4 ? 2 : 1;
  for (let p = 0; p < nP; p++) { const rr = .19 + .07 * R(), px = nP === 1 ? (x0 + x1) / 2 + (R() - .5) * .2 : x0 + (x1 - x0) * (p ? .7 : .3) + (R() - .5) * .1, pz = (z0 + z1) / 2 + (R() - .5) * ((z1 - z0) - 2 * rr - .2);
    mb.tint(.26, .18, .11); pot(mb, px, y + .022, pz, rr, .022, [[1, 0], [.8, .6], [0, 1]]);
    for (let q = 0; q < 55; q++) { const d = Math.sqrt(R()) * rr * .95, a = R() * TAU, h = .03 * (1 - (d / rr) ** 2); date(px + Math.cos(a) * d, y + .024 + h * R(), pz + Math.sin(a) * d, R() * TAU, .75 + .4 * R()); } }
  for (let q = 0; q < 36; q++) date(x0 + .1 + (x1 - x0 - .2) * R(), y + .025, z0 + .1 + (z1 - z0 - .2) * R(), R() * TAU, .8 + .3 * R());
  mb.flush(k, 'ar_amclay', bake, { fine: true });
}
/* ---------- ombrière : quatre poteaux de stipe, pergola de palmes posée dessus ---------- */
function shade(ctx, x0, x1, z0, z1, y, h) {
  const { k, bake } = ctx, mb = new MB(); mb.tint(.8, .72, .6);
  for (const [px, pz] of [[x0 + .12, z0 + .12], [x1 - .12, z0 + .12], [x0 + .12, z1 - .12], [x1 - .12, z1 - .12]]) { mb.tube([px, y - .02, pz], [px, y + h + .05, pz], .09, .08, 8, .9, true); COL(k, px - .09, px + .09, y, y + h, pz - .09, pz + .09, 'wood', 0); }
  for (const px of [x0 + .12, x1 - .12]) mb.tube([px, y + h - .03, z0 + .02], [px, y + h - .03, z1 - .02], .075, .07, 6, 1, true);   /* sablières sur les poteaux : les traverses y reposent */
  mb.flush(k, 'ar_ampalm', bake); pergola(ctx, x0, x1, z0, z1, y + h + .02, 'x');
}
/* ---------- plateau à thé de cuivre : théière, verres, sur un petit support ---------- */
function teaSet(ctx, x, z, y) {
  const { k, bake } = ctx, mb = new MB(); mb.tint(.5, .38, .27); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU; mb.tube([x + Math.cos(a) * .2, y, z + Math.sin(a) * .2], [x + Math.cos(a) * .12, y + .3, z + Math.sin(a) * .12], .015, .015, 4, .3, true); } mb.flush(k, 'ar_amwood', bake);
  mb.tint(1.15, .84, .42); mb.tube([x, y + .3, z], [x, y + .325, z], .27, .29, 14, .4, true); pot(mb, x - .06, y + .325, z, .075, .15, [[.6, 0], [1, .35], [.85, .7], [.4, .85], [.35, 1]]); mb.tube([x - .0, y + .39, z], [x + .07, y + .46, z], .012, .008, 4, .2, false); mb.tube([x - .06, y + .475, z], [x - .06, y + .5, z], .02, .005, 6, .2, true);
  mb.flush(k, 'ar_iron', bake, { fine: true });
  mb.tint(.9, .7, .45); for (const [dx, dz] of [[.12, .1], [.15, -.06], [.03, -.17], [-.13, .14]]) mb.tube([x + dx, y + .325, z + dz], [x + dx, y + .4, z + dz], .022, .028, 6, .2, false); mb.flush(k, 'ar_amclay', bake, { fine: true });
  COL(k, x - .29, x + .29, y, y + .33, z - .29, z + .29, 'wood', 0);
}
/* ---------- banquette de terre (mastaba) : natte et coussins ---------- */
function bench(ctx, x0, x1, z0, z1, y, q = 0) {
  const { k, bake } = ctx; lowWall(ctx, x0, x1, z0, z1, y, y + .42, { tone: [1, .93, .84], mm: 0 }); rug(ctx, x0 + .04, x1 - .04, z0 + .04, z1 - .04, y + .45, q);
  const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.floor(L / .9)); void k; void bake;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, cx = along ? x0 + L * t : (x0 + x1) / 2, cz = along ? (z0 + z1) / 2 : z0 + L * t; cushion(ctx, cx, cz, y + .46, .6, .42, .14, along ? 0 : Math.PI / 2, [[.7, .25, .2], [.25, .35, .55], [.85, .65, .3]][i % 3]); }
}
/* ---------- tapis roulés, couchés le long d'un mur ---------- */
function rolledRugs(ctx, x, z, y, ax, n = 2) {
  const { k, bake } = ctx, mb = new MB(), R = RS('rr:' + x.toFixed(1)); for (let q = 0; q < n; q++) { const r = .11 + .03 * R(), L = 1.5 + .4 * R(), o = q * (r * 2 + .02), c = ax === 'x' ? [x, y + r, z + o] : [x + o, y + r, z], a = ax === 'x' ? [c[0] - L / 2, c[1], c[2]] : [c[0], c[1], c[2] - L / 2], b = ax === 'x' ? [c[0] + L / 2, c[1], c[2]] : [c[0], c[1], c[2] + L / 2];
    mb.tint(...[[.95, .55, .45], [.6, .7, .95], [1, .85, .6]][q % 3]); mb.tube(a, b, r, r, 10, .5, true); }
  mb.flush(k, 'ar_amrug', bake);
}
/* ---------- petite antenne radio haubanée sur trépied, poste et câble ---------- */
function antenna(ctx, x, z, y) {
  const { k, bake } = ctx, mb = new MB(); mb.tint(.42, .44, .4);
  for (let q = 0; q < 3; q++) { const a = q / 3 * TAU; mb.tube([x + Math.cos(a) * .45, y, z + Math.sin(a) * .45], [x, y + .7, z], .02, .018, 4, .3, true); }
  mb.tube([x, y + .6, z], [x, y + 4.2, z], .03, .012, 5, .4, true); for (const h of [2.2, 3.4]) mb.tube([x - .35, y + h, z], [x + .35, y + h, z], .01, .01, 3, .2, false);
  mb.tint(.25, .25, .25); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + .5; mb.tube([x, y + 3, z], [x + Math.cos(a) * 1.6, y + .02, z + Math.sin(a) * 1.6], .005, .005, 3, .2, false); }
  mb.tint(.32, .36, .26); mb.box(x + .5, x + .95, y, y + .32, z - .2, z + .2, .6); mb.tint(.1, .1, .1); mb.tube([x + .5, y + .2, z], [x + .05, y + .65, z], .008, .008, 3, .2, false);
  mb.flush(k, 'ar_iron', bake); COL(k, x - .08, x + .08, y, y + 4.2, z - .08, z + .08, 'metal', 0); COL(k, x + .5, x + .95, y, y + .32, z - .2, z + .2, 'metal', 0);
}

/* ======================================================================================================================================
   POSE. env : { gh, gy, levels {name: y}, apron [[x,z,sd,w,y]], str [[x0,x1,z0,z1]], lanes [[x,z,y,r]], objectives {zones, sites} }
   ====================================================================================================================================== */
export function fillAmbre(ctx, env) {
  const { k } = ctx, { gh, gy } = env, st = { put: 0, moved: 0, skipped: [] };
  const lvl = v => (typeof v === 'number' ? v : env.levels[v]);
  /* vérification d'une emprise (x0..x1, z0..z1) posée à y, haute de h ; roof : il faut un plancher sous le centre */
  let flatT = false, looseT = false, wideT = false;
  const OFF = [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4], [.8, 0], [-.8, 0], [0, .8], [0, -.8]], OFFW = OFF.concat([1.4, 2.2, 3].flatMap(r => [0, 1, 2, 3, 4, 5, 6, 7].map(q => [+(r * Math.cos(q * Math.PI / 4)).toFixed(2), +(r * Math.sin(q * Math.PI / 4)).toFixed(2)])));   /* objet plat (natte, briques, tapis) : refusé sur une pente, il s'enterrerait d'un côté */
  const ok = (x0, x1, z0, z1, y, h, roof, mg = .05) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (!roof) { const hs = [gh(x0, z0), gh(x1, z0), gh(x0, z1), gh(x1, z1), gh(cx, cz)]; if (Math.max(...hs) - Math.min(...hs) > (flatT ? .1 : looseT ? .7 : .3)) return 'slope'; }
    if (roof) { let fl = false; for (const c of [[cx, cz], [x0 + .05, z0 + .05], [x1 - .05, z1 - .05], [x0 + .05, z1 - .05], [x1 - .05, z0 + .05]]) { fl = k.solids.some(s => !s.mvo && c[0] > s.x0 && c[0] < s.x1 && c[1] > s.z0 && c[1] < s.z1 && Math.abs(s.y1 - y) < .09); if (!fl) return 'floor'; } }
    for (const s of k.solids) { if (s.mvo || s.terrain) continue; if (s.x0 < x1 + mg && s.x1 > x0 - mg && s.z0 < z1 + mg && s.z1 > z0 - mg && s.y0 < y + h && s.y1 > y + .08) return 'solid ' + [s.x0, s.x1, s.y0, s.y1, s.z0, s.z1].map(v => v.toFixed(1)).join(','); }
    for (const p of k.spawns) if (Math.hypot(p[0] - cx, p[1] - cz) < 1.8 + Math.max(x1 - x0, z1 - z0) / 2 && Math.abs(p[2] - y) < 2.5) return 'spawn';
    for (const a of env.apron) { if (Math.abs(a[4] - y) > 1.6) continue; const d = Math.hypot(Math.max(x0 - a[0], 0, a[0] - x1), Math.max(z0 - a[1], 0, a[1] - z1)); if (d < Math.max(1.3, a[3] / 2 + .7)) return 'door'; }
    for (const r of env.str) if (x0 < r[1] + .5 && x1 > r[0] - .5 && z0 < r[3] + .5 && z1 > r[2] - .5) return 'stair';
    for (const l of env.lanes) { const d = Math.hypot(Math.max(x0 - l[0], 0, l[0] - x1), Math.max(z0 - l[1], 0, l[1] - z1)); if (d < l[3] + .4 && Math.abs(l[2] - y) < 2.5) return 'lane'; }
    for (const o of [...env.objectives.zones, ...env.objectives.sites]) if (Math.hypot(o[0] - cx, o[1] - cz) < 3.2 && Math.abs(o[2] - y) < 2.5) return 'objective';
    return ''; };
  /* une pose : fp(x, z) -> [x0, x1, z0, z1, h] ; build(x, z, y) ; essais : sur place puis à 0,4 et 0,8 m */
  const place = (name, x, z, level, fp, build) => {
    let why = ''; for (const d of (wideT ? OFFW : OFF)) { const px = x + d[0], pz = z + d[1], [a, b, c, e, h, mg] = fp(px, pz), roof = level !== 'g', y = roof ? lvl(level) : Math.min(gy(px, pz, .3), gh(a, c), gh(b, c), gh(a, e), gh(b, e));
      const r0 = ok(a, b, c, e, y, h, roof, mg); if (r0) { if (!why) why = r0; continue; } try { build(px, pz, y); st.put++; if (d[0] || d[1]) st.moved++; } catch (err) { st.skipped.push(name + ':err'); } return true; }
    st.skipped.push(name + ' (' + why + ')'); return false; };
  const sq = (w, d, h) => (x, z) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2, h];

  /* p.alt : autres emplacements essayés dans l'ordre si le premier est refusé */
  const place0 = place; let alts = null;
  const placeA = (name, x, z, level, fp, build) => { const nS = st.skipped.length; if (place0(name, x, z, level, fp, build)) return true; for (const [ax, az] of alts || []) { st.skipped.length = nS; if (place0(name + '>' + ax + ',' + az, ax, az, level, fp, build)) return true; } return false; };
  for (const it of env.items) { const [t, x0i, z0i, L, p = {}] = it, x = x0i, z = z0i, tag = t + '@' + (p.pts ? p.pts[0].join(',') : x + ',' + z); alts = p.alt || null; flatT = ['dates', 'bricks', 'rugs', 'tea', 'bench'].includes(t); looseT = ['rubble', 'bags', 'fence', 'logs'].includes(t); wideT = !!p.wide; const place = placeA;
    if (t === 'cart') { const a = p.a || 0, ca = Math.cos(a), sa = Math.sin(a), cu = -.72; place(tag, x, z, L, (px, pz) => { const hx = Math.abs(ca) * 1.6 + Math.abs(sa) * .78, hz = Math.abs(sa) * 1.6 + Math.abs(ca) * .78, cx = px + cu * ca, cz = pz + cu * sa; return [cx - hx, cx + hx, cz - hz, cz + hz, 1.1]; }, (px, pz, y) => cart(ctx, px, pz, y, a)); }
    else if (t === 'bricks') place(tag, x, z, L, sq(p.w || 2.6, p.d || 1.4, .2), (px, pz, y) => brickField(ctx, px - (p.w || 2.6) / 2, px + (p.w || 2.6) / 2 - .7, pz - (p.d || 1.4) / 2, pz + (p.d || 1.4) / 2, y));
    else if (t === 'stack') place(tag, x, z, L, sq(.8, .8, .6), (px, pz, y) => brickStack(ctx, px, pz, y, p.n || 5));
    else if (t === 'fence') { const pts = p.pts, xs = pts.map(q => q[0]), zs = pts.map(q => q[1]); place(tag, xs.reduce((u, v) => u + v) / xs.length, zs.reduce((u, v) => u + v) / zs.length, L, () => [Math.min(...xs) - .1, Math.max(...xs) + .1, Math.min(...zs) - .1, Math.max(...zs) + .1, 1.1], () => palmFence(ctx, pts, (a, b) => gh(a, b))); }
    else if (t === 'logs') place(tag, x, z, L, (px, pz) => { const ca = Math.abs(Math.cos(p.a || 0)), sa = Math.abs(Math.sin(p.a || 0)), hx = ca * 1.3 + sa * .5, hz = sa * 1.3 + ca * .5; return [px - hx, px + hx, pz - hz, pz + hz, .7]; }, (px, pz, y) => logPile(ctx, px, pz, y, p.a || 0));
    else if (t === 'rubble') place(tag, x, z, L, sq(2 * (p.r || .8), 2 * (p.r || .8), .4), (px, pz, y) => rubble(ctx, px, pz, y, p.r || .8));
    else if (t === 'wheel') place(tag, x, z, L, sq(1.1, 1.1, .2), (px, pz, y) => wheel(ctx, px, pz, y));
    else if (t === 'dates') place(tag, x, z, L, sq(p.w || 1.8, p.d || 1.6, .1), (px, pz, y) => dateMat(ctx, px - (p.w || 1.8) / 2, px + (p.w || 1.8) / 2, pz - (p.d || 1.6) / 2, pz + (p.d || 1.6) / 2, y));
    else if (t === 'shade') place(tag, x, z, L, sq(p.w || 2.8, p.d || 2.6, (p.h || 2.1) + .3), (px, pz, y) => { const w = p.w || 2.8, d = p.d || 2.6; shade(ctx, px - w / 2, px + w / 2, pz - d / 2, pz + d / 2, y, p.h || 2.1); rug(ctx, px - w / 2 + .35, px + w / 2 - .35, pz - d / 2 + .35, pz + d / 2 - .35, y + .004, p.q || 1); teaSet(ctx, px, pz, y); for (const [dx, dz, yaw] of [[-.75, 0, Math.PI / 2], [.75, 0, Math.PI / 2], [0, .7, 0]]) cushion(ctx, px + dx, pz + dz, y + .01, .62, .44, .16, yaw, [.75, .3, .22]); });
    else if (t === 'tea') place(tag, x, z, L, sq(.6, .6, .5), (px, pz, y) => teaSet(ctx, px, pz, y));
    else if (t === 'bench') place(tag, x, z, L, (bx, bz) => [...sq(p.w || 2.4, p.d || .55, .7)(bx, bz), p.snug ? .002 : .05], (px, pz, y) => bench(ctx, px - (p.w || 2.4) / 2, px + (p.w || 2.4) / 2, pz - (p.d || .55) / 2, pz + (p.d || .55) / 2, y, p.q || 0));
    else if (t === 'rugs') place(tag, x, z, L, p.ax === 'x' ? sq(2, .6, .4) : sq(.6, 2, .4), (px, pz, y) => rolledRugs(ctx, px, pz, y, p.ax || 'x', p.n || 2));
    else if (t === 'antenna') place(tag, x, z, L, sq(1.3, 1.3, 4.3), (px, pz, y) => antenna(ctx, px, pz, y));
    else if (t === 'crates') place(tag, x, z, L, sq(1.9, 1.1, 1.2), (px, pz, y) => { crate(ctx, px - .45, pz, y, .85, .55, .65, { ammo: !!p.ammo }); crate(ctx, px + .45, pz, y, .85, .55, .65, { ammo: !!p.ammo }); if (!p.flat) crate(ctx, px, pz, y + .55, .7, .45, .55, { ammo: !!p.ammo }); });
    else if (t === 'drums') place(tag, x, z, L, sq(1.5, 1.3, 1), (px, pz, y) => { const tn = p.tone || [.32, .38, .26]; for (const [dx, dz] of [[-.33, -.25], [.33, -.25], [0, .3]]) drum(ctx, px + dx, pz + dz, y, tn); });
    else if (t === 'jars') place(tag, x, z, L, sq(1.4, .8, .8), (px, pz, y) => { jar(ctx, px - .35, pz, y, 1); jar(ctx, px + .35, pz, y, .85); });
    else if (t === 'bags') { const pts = p.pts, xs = pts.map(q => q[0]), zs = pts.map(q => q[1]); place(tag, xs.reduce((u, v) => u + v) / xs.length, zs.reduce((u, v) => u + v) / zs.length, L, () => [Math.min(...xs) - .35, Math.max(...xs) + .35, Math.min(...zs) - .35, Math.max(...zs) + .35, p.h || .8], (px, pz, y) => sandbags(ctx, pts, y, p.h || .8, L === 'g' ? { yAt: gh } : {})); }
    else if (t === 'cot') place(tag, x, z, L, p.ax === 'z' ? sq(.8, 2, .6) : sq(2, .8, .6), (px, pz, y) => cot(ctx, px, pz, y, p.ax || 'x'));
    else if (t === 'chest') place(tag, x, z, L, sq(1.1, .7, .6), (px, pz, y) => chest(ctx, px, pz, y, 1, .55, .5, p.rot || 0));
    else st.skipped.push('unknown ' + t); }
  k.amFill = st;
  return st;
}
