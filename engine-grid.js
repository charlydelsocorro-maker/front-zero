// FRONT ZÉRO — engine helper: uniform spatial grid over the world solids (AABB {x0,x1,y0,y1,z0,z1,surface})
// plus the character mover (step-up, ground snap, sub-stepping). No allocation in any query.
const EPS = 1e-3;
export const STEP_H = 0.32;
/* [objc] Natural slopes: a solid the map flags `slope` (grass, earth, scree cells of a relief grid; never cliffs, walls, roofs or stairs)
   is climbed up to STEP_T per step (0,5 m on the 0,5 m cells: 45°); everything else keeps STEP_H. A solid flagged `cliff` (with cnx, cnz:
   the way back to the play area) is never stepped on, and a body that lands on it slides back off (move()). */
export const STEP_T = 0.5;
/* [toits] Roofs: a solid flagged `roof` (layers of a pitched roof, a flat roof no stair leads to) is never stepped on. A body resting on
   roofs only is not grounded (no jump, no sprint from a roof) and slides off at ROOF_SLIP m per move: down the slope (`pa`: axis of the
   slope), else toward the nearest edge of the top; where that way is walled, along the roof. Walled in on every side, or still on a roof
   after ROOF_T moves, it is grounded as usual (never a trap). A solid flagged `mvo` (e.g. the invisible fill of a parapeted roof) exists
   for the mover and the nav only: rays (bullets, sight, grenades), floorAt and gather go through it. */
export const ROOF_SLIP = 0.12, ROOF_T = 150;

export function createGrid(cell = 4) {
  let S = [], inv = 1 / cell, gx0 = 0, gz0 = 0, nx = 1, nz = 1;
  let start = new Int32Array(2), items = new Int32Array(0), stamp = new Int32Array(0), sid = 0;
  const cx = v => { const i = Math.floor((v - gx0) * inv); return i < 0 ? 0 : i >= nx ? nx - 1 : i; };
  const cz = v => { const i = Math.floor((v - gz0) * inv); return i < 0 ? 0 : i >= nz ? nz - 1 : i; };

  function rayBox(ox, oy, oz, dx, dy, dz, b) {
    let t0 = 0, t1 = 1e9, u, v, w;
    if (dx > -1e-7 && dx < 1e-7) { if (ox < b.x0 || ox > b.x1) return Infinity; }
    else { u = (b.x0 - ox) / dx; v = (b.x1 - ox) / dx; if (u > v) { w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return Infinity; }
    if (dy > -1e-7 && dy < 1e-7) { if (oy < b.y0 || oy > b.y1) return Infinity; }
    else { u = (b.y0 - oy) / dy; v = (b.y1 - oy) / dy; if (u > v) { w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return Infinity; }
    if (dz > -1e-7 && dz < 1e-7) { if (oz < b.z0 || oz > b.z1) return Infinity; }
    else { u = (b.z0 - oz) / dz; v = (b.z1 - oz) / dz; if (u > v) { w = u; u = v; v = w; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return Infinity; }
    return t0;
  }

  const g = {
    hit: null, ground: false, rayBox, skipPane: false,       // skipPane: intact glass is transparent to this ray (sight lines, blast cover, mirrored projectiles)
    get cells() { return nx * nz; }, get size() { return S.length; },
    /** Rebuild over a solids array (kept by reference). Call on every map load. */
    build(solids) {
      S = solids || [];
      /* [vis] round walls: other tall solids that reach the drum's band from outside (a house corner, a room wall at a door) belong to
         the circle for a body inside it (see ringWall in createMover) */
      { const rings = new Map(); for (const s of S) if (s.ring) { const q = rings.get(s.ring); if (q) { if (s.y0 < q.y0) q.y0 = s.y0; if (s.y1 > q.y1) q.y1 = s.y1; } else rings.set(s.ring, { y0: s.y0, y1: s.y1 }); }
        if (rings.size) for (const s of S) { if (s.ring || s.prop || s.slope || s.cliff || s.furn || s.y1 - s.y0 < .5) continue; for (const [ring, q] of rings) { if (s.y1 <= q.y0 + .3 || s.y0 >= q.y1 - .3) continue; const d = Math.hypot(Math.max(s.x0 - ring.cx, 0, ring.cx - s.x1), Math.max(s.z0 - ring.cz, 0, ring.cz - s.z1)); if (d >= ring.R - .3 && d <= ring.R + .3) { s.ring = ring; break; } } } }
      let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
      for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.x0 < ax) ax = s.x0; if (s.x1 > bx) bx = s.x1; if (s.z0 < az) az = s.z0; if (s.z1 > bz) bz = s.z1; }
      if (!S.length) { ax = az = -50; bx = bz = 50; }
      ax = Math.max(ax, -500); az = Math.max(az, -500); bx = Math.min(bx, 500); bz = Math.min(bz, 500);
      gx0 = ax - 1; gz0 = az - 1; nx = Math.max(1, Math.ceil((bx - ax + 2) * inv)); nz = Math.max(1, Math.ceil((bz - az + 2) * inv));
      const cnt = new Int32Array(nx * nz + 1);
      for (let i = 0; i < S.length; i++) { const s = S[i], i0 = cx(s.x0), i1 = cx(s.x1), j0 = cz(s.z0), j1 = cz(s.z1); for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) cnt[j * nx + k + 1]++; }
      for (let c = 0; c < nx * nz; c++) cnt[c + 1] += cnt[c];
      start = cnt.slice(); items = new Int32Array(cnt[nx * nz]);
      const cur = cnt.slice();
      for (let i = 0; i < S.length; i++) { const s = S[i], i0 = cx(s.x0), i1 = cx(s.x1), j0 = cz(s.z0), j1 = cz(s.z1); for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) items[cur[j * nx + k]++] = i; }
      stamp = new Int32Array(S.length); sid = 0;
    },
    /** Unique solids whose cells touch the XZ rectangle; fills `out`, returns the count. */
    boxQuery(x0, x1, z0, z1, out) {
      const i0 = cx(x0), i1 = cx(x1), j0 = cz(z0), j1 = cz(z1); let n = 0;
      if (i0 === i1 && j0 === j1) { const c = j0 * nx + i0; for (let k = start[c], e = start[c + 1]; k < e; k++) out[n++] = S[items[k]]; return n; }
      const id = ++sid;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * nx + i; for (let k = start[c], e = start[c + 1]; k < e; k++) { const si = items[k]; if (stamp[si] !== id) { stamp[si] = id; out[n++] = S[si]; } } }
      return n;
    },
    /** Distance to the first solid (or the ground plane y=0) along a normalised ray; `max` when nothing is hit. Sets g.hit / g.ground. */
    ray(ox, oy, oz, dx, dy, dz, max) {
      let best = max; g.hit = null; g.ground = false;
      if (dy < 0) { const tg = -oy / dy; if (tg < best) { best = tg < 0 ? 0 : tg; g.ground = true; } }
      const lx = ox - gx0, lz = oz - gz0;
      if (lx < 0 || lz < 0 || lx >= nx * cell || lz >= nz * cell) {       // origin outside the grid: rare, brute force
        for (let i = 0; i < S.length; i++) { if ((g.skipPane && S[i].pane) || S[i].mvo) continue; const t = rayBox(ox, oy, oz, dx, dy, dz, S[i]); if (t < best) { best = t; g.hit = S[i]; g.ground = false; } }
        return best;
      }
      let ix = Math.floor(lx * inv), iz = Math.floor(lz * inv);
      const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
      const adx = dx < 0 ? -dx : dx, adz = dz < 0 ? -dz : dz;
      let tx = adx > 1e-9 ? ((ix + (dx > 0 ? 1 : 0)) * cell - lx) / dx : Infinity, tz = adz > 1e-9 ? ((iz + (dz > 0 ? 1 : 0)) * cell - lz) / dz : Infinity;
      const ddx = adx > 1e-9 ? cell / adx : Infinity, ddz = adz > 1e-9 ? cell / adz : Infinity;
      const id = ++sid;
      while (ix >= 0 && ix < nx && iz >= 0 && iz < nz) {
        const c = iz * nx + ix;
        for (let k = start[c], e = start[c + 1]; k < e; k++) {
          const si = items[k]; if (stamp[si] === id) continue; stamp[si] = id;
          if ((g.skipPane && S[si].pane) || S[si].mvo) continue;       // [toits] mvo: a volume for the mover only (bullets, sight, grenades go through)
          const t = rayBox(ox, oy, oz, dx, dy, dz, S[si]); if (t < best) { best = t; g.hit = S[si]; g.ground = false; }
        }
        const te = tx < tz ? tx : tz;
        if (best <= te || te > max) break;
        if (tx < tz) { ix += sx; tx += ddx; } else { iz += sz; tz += ddz; }
      }
      return best;
    },
    /** Line of sight between two points. */
    los(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1e-4) return true;
      const was = g.skipPane; g.skipPane = true; const r = g.ray(ax, ay, az, dx / d, dy / d, dz / d, d); g.skipPane = was;       // one can see through a window
      return r >= d - 0.02;
    },
    /** Any solid overlapping the box? Returns it, or null. */
    overlap(x0, x1, y0, y1, z0, z1, buf) {
      const n = g.boxQuery(x0, x1, z0, z1, buf);
      for (let i = 0; i < n; i++) { const c = buf[i]; if (x1 > c.x0 && x0 < c.x1 && z1 > c.z0 && z0 < c.z1 && y0 < c.y1 - EPS && y1 > c.y0 + EPS) return c; }
      return null;
    },
    /** Solids near a point, for ragdoll colliders. Fills and truncates `out`. */
    gather(x, y, z, r, out) {
      const n = g.boxQuery(x - r, x + r, z - r, z + r, gbuf); let m = 0;
      for (let i = 0; i < n && m < 60; i++) { const c = gbuf[i]; if (c.mvo || c.x1 < x - r || c.x0 > x + r || c.z1 < z - r || c.z0 > z + r || c.y1 < y - r - 1 || c.y0 > y + r) continue; out[m++] = c; }
      out.length = m; return out;
    },
    /** Highest solid top under the point at or below y+tol (the ground plane counts as 0). Sets g.hit. */
    floorAt(x, y, z, tol = 0.25) {
      const n = g.boxQuery(x, x, z, z, gbuf); let top = 0; g.hit = null;
      for (let i = 0; i < n; i++) { const c = gbuf[i]; if (!c.mvo && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && c.y1 <= y + tol && c.y1 > top) { top = c.y1; g.hit = c; } }
      return top;
    },
  };
  const gbuf = [];
  return g;
}

/** Eases the visual step offset back to zero with a critically damped spring: position and speed stay continuous across stairs, at any frame rate. */
export function settleStep(b, dt, w = 17) {
  const x = b.stepOff, v = b.stepV || 0, e = Math.exp(-w * dt), j = (v + w * x) * dt;
  b.stepOff = (x + j) * e; b.stepV = (v - w * j) * e;
  if (Math.abs(b.stepOff) < 5e-4 && Math.abs(b.stepV) < 5e-3) { b.stepOff = 0; b.stepV = 0; }
}

/** Character mover on AABB solids. Body: {pos:{x,y,z}, r, h, vy, grounded, ground, stepOff, ceil}. */
export function createMover(g) {
  const A = [], B = [];
  /* [vis] Round walls (solids tagged ring = {cx, cz, R}: the drum of a spiral stair, R = its inner radius). For a body whose centre is inside
     the circle, the boxes that approximate the drum are replaced by the true circle: where the drum stands at the body's height (probed just
     behind the circle, at the body's bearing and at its two edges), the centre stays within R - r. Box corners no longer catch the body or
     refuse a step-up while it hugs the wall. A body outside the circle (door passage, outside the tower) meets the boxes as before. */
  const RP = [], RING_IN = 0.22;
  function ringWall(ring, x, y, z, r, h) {
    const t = Math.atan2(z - ring.cz, x - ring.cx), e = Math.asin(Math.min(1, r / ring.R)), q = ring.R + RING_IN;
    for (const a of [t, t - e, t + e]) {
      const px = ring.cx + Math.cos(a) * q, pz = ring.cz + Math.sin(a) * q, n = g.boxQuery(px, px, pz, pz, RP);
      for (let i = 0; i < n; i++) { const c = RP[i]; if (c.ring === ring && px >= c.x0 && px <= c.x1 && pz >= c.z0 && pz <= c.z1 && c.y1 > y + STEP_H + EPS && y + h > c.y0 + EPS) return true;   /* wall = rises above a step */ }
    }
    return false;
  }
  const inRing = (c, x, z) => Math.hypot(x - c.ring.cx, z - c.ring.cz) < c.ring.R;
  const ringHit = (c, x, y, z, r, h) => Math.hypot(x - c.ring.cx, z - c.ring.cz) > c.ring.R - r + EPS && ringWall(c.ring, x, y, z, r, h);
  /* a ring solid whose top is within a step of the feet and with no wall above it (a door sill, the top of the drum) is stepped on like any box */
  const ringStep = (x, y, z, r, h, c) => c.y1 - y <= STEP_H + EPS && Math.hypot(x - c.ring.cx, z - c.ring.cz) >= c.ring.R - r * .5 && !ringWall(c.ring, x, c.y1, z, r, h);   /* ... once half the body is over it: the box corners inside the circle carry no one */
  function ringPush(b, ring) { const p = b.pos, dx = p.x - ring.cx, dz = p.z - ring.cz, d = Math.hypot(dx, dz), m = ring.R - b.r - EPS; if (d > m && d > 1e-6) { p.x = ring.cx + dx / d * m; p.z = ring.cz + dz / d * m; } }
  function blocked(x, y, z, r, h) {
    const n = g.boxQuery(x - r, x + r, z - r, z + r, B);
    for (let i = 0; i < n; i++) { const c = B[i]; if (c.ring && inRing(c, x, z) && !ringStep(x, y, z, r, h, c)) { if (x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1 && ringHit(c, x, y, z, r, h)) return c; continue; } if (x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1 && y < c.y1 - EPS && y + h > c.y0 + EPS) return c; }
    return null;
  }
  const ov0 = (p, r, h, c) => p.x + r > c.x0 && p.x - r < c.x1 && p.z + r > c.z0 && p.z - r < c.z1 && p.y < c.y1 - EPS && p.y + h > c.y0 + EPS;
  const ov = (p, r, h, c) => ov0(p, r, h, c) && (!c.ring || !inRing(c, p.x, p.z) || ringStep(p.x, p.y, p.z, r, h, c) || ringHit(c, p.x, p.y, p.z, r, h));   // [vis] round walls: see ringWall
  const ringIn = (p, r, h, c) => c.ring && inRing(c, p.x, p.z) && !ringStep(p.x, p.y, p.z, r, h, c);
  function depen(b, c) {
    if (ringIn(b.pos, b.r, b.h, c)) { ringPush(b, c.ring); return; }       // [vis]
    const p = b.pos, r = b.r, up = c.y1 - p.y;
    const a0 = p.x + r - c.x0, a1 = c.x1 - (p.x - r), b0 = p.z + r - c.z0, b1 = c.z1 - (p.z - r);
    const m = Math.min(a0, a1, b0, b1);
    if (up <= m && up < 1 && !blocked(p.x, c.y1, p.z, r, b.h)) { if (up > 0) b.stepOff += up; p.y = c.y1; if (b.vy < 0) b.vy = 0; b.grounded = true; b.ground = c; return; }
    if (m === a0) p.x = c.x0 - r - EPS; else if (m === a1) p.x = c.x1 + r + EPS; else if (m === b0) p.z = c.z0 - r - EPS; else p.z = c.z1 + r + EPS;
  }
  /* Round walls built from boxes (solids flagged `slide`, e.g. the outer wall of a spiral stair): a body that only clips the corner of
     one box (by up to SLIDE on the other axis) steps around it instead of stopping, so pressing into the curved wall still moves along it.
     Opt-in per solid: every other wall keeps the plain behaviour. */
  const SLIDE = 0.3;
  function slideOut(b, ax, c) {
    const p = b.pos, r = b.r;
    if (ax === 0) { const lo = p.z + r - c.z0, hi = c.z1 - (p.z - r); if (Math.min(lo, hi) > SLIDE) return false; const nz = lo < hi ? c.z0 - r - EPS : c.z1 + r + EPS; if (blocked(p.x, p.y, nz, r, b.h)) return false; p.z = nz; return true; }
    const lo = p.x + r - c.x0, hi = c.x1 - (p.x - r); if (Math.min(lo, hi) > SLIDE) return false; const nx = lo < hi ? c.x0 - r - EPS : c.x1 + r + EPS; if (blocked(nx, p.y, p.z, r, b.h)) return false; p.x = nx; return true;
  }
  function axis(b, ax, d) {
    if (d === 0) return false;
    const p = b.pos, r = b.r, h = b.h, o = ax === 0 ? p.x : p.z; if (ax === 0) p.x += d; else p.z += d;   // o: pre-move coordinate, a push-out never goes past it
    const n = g.boxQuery(p.x - r, p.x + r, p.z - r, p.z + r, A); let stepTo = -1, bump = false;
    for (let i = 0; i < n; i++) {
      const c = A[i]; if (!ov(p, r, h, c)) continue;
      if (ringIn(p, r, h, c)) { ringPush(b, c.ring); bump = true; continue; }       // [vis] the true circle: the body slides along it
      const rise = c.y1 - p.y;
      if (rise > 0 && !c.cliff && (c.roof ? lift && rise <= ROOF_LIFT + EPS && sameRoof(c, lift) : rise <= (c.slope ? STEP_T : STEP_H) + EPS)) { if (c.y1 > stepTo) stepTo = c.y1; continue; }       // [objc] natural slopes: STEP_T; a cliff (and [toits] a roof) is never stepped on
      if (c.slide && slideOut(b, ax, c)) { bump = true; continue; }
      if (ax === 0) p.x = d > 0 ? Math.max(c.x0 - r - EPS, o) : Math.min(c.x1 + r + EPS, o); else p.z = d > 0 ? Math.max(c.z0 - r - EPS, o) : Math.min(c.z1 + r + EPS, o);
      bump = true;
    }
    if (stepTo >= 0) {
      let need = false;
      for (let i = 0; i < n; i++) if (ov(p, r, h, A[i])) { need = true; break; }
      if (need) {
        if (!blocked(p.x, stepTo, p.z, r, h)) { b.stepOff += stepTo - p.y; p.y = stepTo; if (b.vy < 0) b.vy = 0; b.grounded = true; }
        else for (let i = 0; i < n; i++) { const c = A[i]; if (!ov(p, r, h, c)) continue; if (ringIn(p, r, h, c)) { ringPush(b, c.ring); bump = true; continue; } if (ax === 0) p.x = d > 0 ? Math.max(c.x0 - r - EPS, o) : Math.min(c.x1 + r + EPS, o); else p.z = d > 0 ? Math.max(c.z0 - r - EPS, o) : Math.min(c.z1 + r + EPS, o); bump = true; }
      }
    }
    return bump;
  }
  function vert(b, dy) {
    const p = b.pos, r = b.r, h = b.h, prev = p.y; p.y += dy; b.grounded = false; b.ground = null;
    if (p.y <= 0) { p.y = 0; if (b.vy < 0) b.vy = 0; b.grounded = true; }
    const n = g.boxQuery(p.x - r, p.x + r, p.z - r, p.z + r, A);
    for (let i = 0; i < n; i++) {
      const c = A[i]; if (!ov(p, r, h, c)) continue;
      if (ringIn(p, r, h, c)) { ringPush(b, c.ring); continue; }       // [vis]
      if (dy <= 0 && prev >= c.y1 - STEP_H - EPS) { if (c.y1 > prev) b.stepOff += c.y1 - prev; p.y = c.y1; if (b.vy < 0) b.vy = 0; b.grounded = true; b.ground = c; }
      else if (dy > 0 && prev + h <= c.y0 + 0.06) { p.y = c.y0 - h - EPS; if (b.vy > 0) b.vy = 0; b.ceil = true; }
      else depen(b, c);
    }
  }
  function snap(b) {
    const p = b.pos, r = b.r; let top = p.y <= STEP_H + 0.05 ? 0 : -1, gs = null;
    const n = g.boxQuery(p.x - r, p.x + r, p.z - r, p.z + r, A);
    for (let i = 0; i < n; i++) { const c = A[i]; if (c.ring && Math.hypot(p.x - c.ring.cx, p.z - c.ring.cz) < c.ring.R - r * .5) continue; if (p.x + r > c.x0 && p.x - r < c.x1 && p.z + r > c.z0 && p.z - r < c.z1 && c.y1 <= p.y + EPS && c.y1 >= p.y - (c.slope ? STEP_T : STEP_H) - 0.05 && c.y1 > top) { top = c.y1; gs = c; } }       // [objc] stays on the ground down a natural slope
    if (top < 0) return false;
    b.stepOff -= p.y - top; p.y = top; b.vy = 0; b.grounded = true; b.ground = gs; return true;
  }
  /* [toits] roofs (see ROOF_SLIP). roofUnder: the widest roof under the feet when there is nothing but roofs there (a floor, terrace or ledge
     under part of the body grounds it as usual: null); the widest one gives one way off where two roofs meet (a parapet on a roof fill).
     roofWay: sets RW = the way off roof c: down the slope; else the way of the last move while free; else, on a pitched roof, up and over the
     ridge (RW.up: the mover then lifts the body onto the next layers, at most ROOF_LIFT, a gutter against a taller house is no trap); else along
     the roof toward the nearer end, then the far end, then up. False when walled in. */
  const RS = [], RW = { x: 0, z: 0, up: false }, ROOF_LIFT = 0.75; let lift = null;       // lift: the roof the body is carried over (its upper layers only)
  /* a higher layer of the same pitched roof: same slope axis, same extent along the ridge, nested across it */
  const sameRoof = (c, L) => c.pa === L.pa && (c.pa === 'z' ? Math.abs(c.x0 - L.x0) < 0.05 && Math.abs(c.x1 - L.x1) < 0.05 && c.z0 > L.z0 - 0.05 && c.z1 < L.z1 + 0.05 : Math.abs(c.z0 - L.z0) < 0.05 && Math.abs(c.z1 - L.z1) < 0.05 && c.x0 > L.x0 - 0.05 && c.x1 < L.x1 + 0.05);
  function roofUnder(b) {
    const p = b.pos, r = b.r, n = g.boxQuery(p.x - r, p.x + r, p.z - r, p.z + r, RS); let best = null, ba = -1;
    for (let i = 0; i < n; i++) { const c = RS[i]; if (!(p.x + r > c.x0 && p.x - r < c.x1 && p.z + r > c.z0 && p.z - r < c.z1 && c.y1 - p.y < 0.02 && c.y1 - p.y > -0.02)) continue; if (!c.roof) return null; const a = (c.x1 - c.x0) * (c.z1 - c.z0); if (a > ba) { ba = a; best = c; } }
    return best;
  }
  function roofWay(b, c) {
    const p = b.pos, mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2; let ax, s;
    if (c.pa === 'x' || c.pa === 'z') { ax = c.pa; s = (ax === 'x' ? p.x >= mx : p.z >= mz) ? 1 : -1; }
    else { const a = p.x - c.x0, e = c.x1 - p.x, d = p.z - c.z0, f = c.z1 - p.z, m = Math.min(a, e, d, f); ax = m === a || m === e ? 'x' : 'z'; s = m === a || m === d ? -1 : 1; }
    const oth = ax === 'x' ? 'z' : 'x', so = (oth === 'x' ? p.x >= mx : p.z >= mz) ? 1 : -1;
    const pa = c.pa === 'x' || c.pa === 'z';
    for (let q = 0; q < 6; q++) {       // k: 1 the way of the last move while free (no back and forth), 0 down, 2 over the ridge, 3 / 4 along, 5 up
      const k = q === 0 ? 1 : q === 1 ? 0 : q; let ex, ez, up;
      if (k === 1) { ex = b.rwx || 0; ez = b.rwz || 0; up = !!b.rwu; if (!ex && !ez) continue; }
      else { if (k === 2 && (!pa || (b.rwr && (b.rwr === c || sameRoof(c, b.rwr) || sameRoof(b.rwr, c))))) continue;       /* [crete] over the ridge once per roof (b.rwr: the roof crossed): in a pit between two taller houses both gutters are walled, the body went over and back for ever (then grounded after ROOF_T, and stayed): the second time it slides along the roof */ const a2 = k === 0 || k === 2 || k === 5 ? ax : oth, s2 = k === 0 ? s : k === 3 ? so : k === 4 ? -so : -s; ex = a2 === 'x' ? s2 : 0; ez = a2 === 'z' ? s2 : 0; up = k === 2; }
      if (!blocked(p.x + ex * 0.2, p.y + (up ? ROOF_LIFT : 0.02), p.z + ez * 0.2, b.r, b.h)) { RW.x = ex; RW.z = ez; RW.up = up; b.rwx = ex; b.rwz = ez; b.rwu = up; if (k === 2) b.rwr = c; return true; }
    }
    return false;
  }
  return {
    blocked,
    /** Moves the body by (dx,dy,dz), sub-stepped so nothing tunnels. Returns true when a wall was hit. */
    move(b, dx, dy, dz, noSnap) {
      /* [objc] safety net: the last point where the body was free; a body that ends a move inside a solid goes back there */
      if (!blocked(b.pos.x, b.pos.y, b.pos.z, b.r, b.h)) { b.fx = b.pos.x; b.fy = b.pos.y; b.fz = b.pos.z; b.fh = b.h; } else if (b.fx !== undefined && Math.abs(b.pos.x - b.fx) + Math.abs(b.pos.z - b.fz) + Math.abs(b.pos.y - b.fy) > 1.5) b.fx = undefined;       // a teleport (spawn, correction) is never undone
      /* [objc] a body standing on a cliff (solid flagged cliff, cnx/cnz = the way back to the play area) cannot go further out and slides back */
      const gc = b.grounded && b.ground; if (gc && gc.cliff) { const o = dx * gc.cnx + dz * gc.cnz; if (o < 0) { dx -= o * gc.cnx; dz -= o * gc.cnz; } dx += gc.cnx * 0.12; dz += gc.cnz * 0.12; }
      /* [toits] resting on a roof: no way up the slope, slide off */
      const rf = b.roofOn; if (rf) { if (roofWay(b, rf)) { const o = dx * RW.x + dz * RW.z; if (o < 0) { dx -= o * RW.x; dz -= o * RW.z; } dx += RW.x * ROOF_SLIP; dz += RW.z * ROOF_SLIP; lift = RW.up && rf.pa ? rf : null; } else b.roofT = ROOF_T; }
      const m = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)), n = m > 0.3 ? Math.min(16, Math.ceil(m / 0.3)) : 1, was = b.grounded;
      let bump = false; b.ceil = false;
      const ox = b.pos.x, oz = b.pos.z;
      for (let i = 0; i < n; i++) { if (axis(b, 0, dx / n)) bump = true; if (axis(b, 1, dz / n)) bump = true; vert(b, dy / n); }
      b.rsh = !!rf && (b.pos.x - ox) * RW.x + (b.pos.z - oz) * RW.z < 0.03; if (b.rsh) { b.rwx = b.rwz = 0; b.rwu = false; }       // [toits] that way is shut: choose again next move
      lift = null;
      if (was && !b.grounded && b.vy <= 0 && !noSnap) snap(b);
      for (let k = 0; k < 3; k++) { const c = blocked(b.pos.x, b.pos.y, b.pos.z, b.r, b.h); if (!c) break; depen(b, c); }
      if (b.fx !== undefined && b.fh === b.h && blocked(b.pos.x, b.pos.y, b.pos.z, b.r, b.h) && !blocked(b.fx, b.fy, b.fz, b.r, b.h)) { b.pos.x = b.fx; b.pos.y = b.fy; b.pos.z = b.fz; if (b.vy > 0) b.vy = 0; bump = true; }
      /* [toits] on roofs only: not grounded (until ROOF_T moves), slides next move */
      const ru = b.grounded && b.ground && b.ground.roof ? roofUnder(b) : null;
      if (ru) { const prv = b.roofOn; if (prv && prv !== ru && !sameRoof(ru, prv) && !sameRoof(prv, ru)) { b.rwx = b.rwz = 0; b.rwu = false; b.rwr = null; }       // another roof: its own way off
        b.roofOn = ru; b.roofT = (b.roofT || 0) + (b.rsh || !prv ? 1 : .25);       /* [crete] ROOF_T counts moves that make no way off (a quarter while it slides): a climber fighting the slide across two roofs stood up after 2,5 s and stayed */ if (b.roofT < ROOF_T) b.grounded = false; }
      else if (b.roofOn || b.roofT) { b.roofOn = null; if (b.grounded || b.vy > 0) { b.roofT = 0; b.rwx = b.rwz = 0; b.rwu = false; b.rwr = null; } }       // the count runs on while it drops from layer to layer; ground or a jump ends it
      if (b.stepOff > 0.7) b.stepOff = 0.7; else if (b.stepOff < -0.7) b.stepOff = -0.7;
      return bump;
    },
  };
}
