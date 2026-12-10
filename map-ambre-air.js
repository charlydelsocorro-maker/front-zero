/* FRONT ZÉRO : air vivant d'Ambre (module à part, branché par maps-ambre.js quand le moteur est là ; un échec ne touche pas la partie).
   - sable qui court au ras du sol avec le vent : dehors seulement, jamais sous un toit, une ombrière ou dans une pièce, jamais à moins
     de 2,5 m de la caméra (rien devant l'arme), éteint quand la caméra est sous terre ;
   - poussière en suspension dans les rais de lumière (passage de la porte du fort, ruelle sous la pergola, soupirail, puits, trémie, hall) ;
   - deux tourbillons de poussière lointains, hors de la zone de jeu (on les voit des toits et des remparts) ;
   - palmes et auvents qui bougent : AM_SWAY (map-ambre-tex.js), temps et vent écrits ici.
   Les trois nuages de points reprennent le programme des particules d'ambiance du moteur (PointsMaterial avec une carte de point, mêmes
   réglages) : aucun nouveau programme ici ; positions écrites par le processeur dans des tableaux préalloués (aucune allocation par image).
   Qualité : tout à 40 % en bas/mobile ou qLevel >= 2 ; mouvement réduit : rien ne bouge, rien ne s'affiche.
   Préréglage FILM (vidéos seulement, jamais par défaut) : ?film=1 dans l'adresse, ou localStorage 'frontzero.ambreFilm' = '1' avant le
   chargement, ou en direct __fz.engine.ambreAir.film(true) (page ?dev=1, studio) : sable et poussière ×2 et plus visibles, tourbillons plus
   denses, brume ×1,35, particules d'ambiance du moteur plus visibles. film(false) rend tout. */
import * as THREE from 'three';
import { AM_SWAY } from './map-ambre-tex.js?v=rc10.20';
import { ambreLayout } from './maps-ambre.js?v=rc10.20';

const NS = 300, NM = 36, ND = 72;                 /* sable, poussière par volume, tourbillon (valeurs normales ; ×2 en film) */
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function install({ engine: E, settings }) {
  if (!E) return null; if (E.ambreAir) return E.ambreAir;
  const I = E.internals; if (!I || !I.scene || !E.world) return null;
  const scene = I.scene, group = new THREE.Group(); group.name = 'ambre-air'; group.visible = false; scene.add(group);
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  /* carte de point : même forme que celle du moteur (la texture ne change pas le programme) */
  const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const cloud = (n, col, size, op, add) => { const pos = new Float32Array(n * 3).fill(-1000), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setDrawRange(0, 0);
    const m = new THREE.PointsMaterial({ color: col, map: dotT, size, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; group.add(p); return { p, g, m, pos, n, op0: op }; };
  const SAND = cloud(NS * 2, 0xe9c690, .034, .5, false), MOTE = cloud(NM * 2 * 8, 0xffe0aa, .02, .55, true), DEV = cloud(ND * 2 * 2, 0xc59d6c, .42, .24, false);
  /* [ambre r2] voile de poussière du préréglage FILM : grosses bouffées douces portées par le vent, de 6 à 34 m (même programme que le sable) ; rien hors film */
  const NH = 300, HAZE = cloud(NH, 0xe4c08c, 3.4, .16, false), hv = new Float32Array(NH);
  let birdM = null;   /* [ambre r2] oiseaux du moteur (losanges noirs au loin) : masqués sur Ambre, rendus en partant */
  /* état des grains de sable : vitesse, saut, âge, durée */
  const sv = new Float32Array(NS * 2), sh = new Float32Array(NS * 2), sa = new Float32Array(NS * 2), sl = new Float32Array(NS * 2);
  /* poussière : phase propre ; tourbillons : angle, hauteur relative, rayon */
  const mp = new Float32Array(NM * 2 * 8 * 3), da = new Float32Array(ND * 2 * 2), dh = new Float32Array(ND * 2 * 2), dr = new Float32Array(ND * 2 * 2);
  let L = null, built = '', life = 1, film = false, filmWanted = false, clock = 0, rnd = rng(77), lastQ = -1, qT = 0, windSet = false, fog0 = null, envP = null;
  const wind = { x: .62, z: .5 };
  try { filmWanted = /[?&]film=1\b/.test(location.search) || localStorage.getItem('frontzero.ambreFilm') === '1'; } catch { /* sans stockage */ }

  const level = () => { let q = 0; try { q = E.perf.qLevel | 0; } catch { /* garde 0 */ } const pre = settings && settings.get ? settings.get('graphics.preset') : ''; if ((settings && settings.get && settings.get('gameplay.reducedMotion')) || mq.matches) return 0; return /^(bas|mobile)$/.test(pre) || q >= 2 ? .4 : 1; };
  const counts = () => { const f = film ? 2 : 1; return { s: Math.round(NS * life * f), m: Math.round(NM * life * f), d: Math.round(ND * Math.max(life, .5) * f), h: film ? Math.round(NH * Math.max(life, .5)) : 0 }; };
  let C = counts();
  const roofed = (x, z, y) => { const r = L.amRoofAt(x, z); return r > -1 && r > y - .2; };
  /* un grain naît sur un arc au vent de la caméra (18-24 m), ou n'importe où dans le disque au premier remplissage */
  const spawnSand = (i, cx, cz, fill) => { const o = i * 3; for (let t = 0; t < 6; t++) { let x, z; if (fill) { const a = rnd() * 6.283, r = 3 + 21 * Math.sqrt(rnd()); x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; } else { const wl = Math.hypot(wind.x, wind.z) || 1, a = Math.atan2(-wind.z / wl, -wind.x / wl) + (rnd() - .5) * 2.2, r = 18 + 6 * rnd(); x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; }
      if (Math.abs(x) > 43.5 || Math.abs(z) > 43.5) continue; const g = L.amGround(x, z); if (roofed(x, z, g)) continue; SAND.pos[o] = x; SAND.pos[o + 1] = g + .03; SAND.pos[o + 2] = z; sv[i] = 2.2 + 2.6 * rnd(); sh[i] = .04 + .38 * rnd() * rnd(); sa[i] = rnd() * 6; sl[i] = 2 + 4 * rnd(); return; }
    SAND.pos[o + 1] = -1000; sl[i] = .3; };
  const spawnHaze = (i, cx, cz, fill) => { const o = i * 3; for (let t = 0; t < 6; t++) { const wl = Math.hypot(wind.x, wind.z) || 1, a = fill ? rnd() * 6.283 : Math.atan2(-wind.z / wl, -wind.x / wl) + (rnd() - .5) * 2.4, r = fill ? 6 + 28 * Math.sqrt(rnd()) : 28 + 6 * rnd(), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (Math.abs(x) > 46 || Math.abs(z) > 46) continue; const g = L.amGround(x, z); if (roofed(x, z, g)) continue; HAZE.pos[o] = x; HAZE.pos[o + 1] = g + .2 + 2.8 * rnd() * rnd(); HAZE.pos[o + 2] = z; hv[i] = .55 + .8 * rnd(); return; }
    HAZE.pos[o + 1] = -1000; };
  /* poussière : volumes près de la caméra seulement */
  const VOL = [];
  const DEVILS = [{ cx: -78, cz: 24, r: 18, w: .021, ph: 0 }, { cx: 52, cz: -86, r: 22, w: -.017, ph: 2.1 }];

  function build() {
    L = ambreLayout(); if (!L || !L.amGround) { built = ''; group.visible = false; return; }
    rnd = rng(77); clock = 0; windSet = false; VOL.length = 0; for (const v of L.amMotes || []) VOL.push(v);
    fog0 = scene.fog && scene.fog.density !== undefined ? scene.fog.density : null; envP = null;
    scene.traverse(o => { if (!envP && o.isPoints && o.material && o.material.userData && o.material.userData.perMap) envP = { m: o.material, op: o.material.opacity, size: o.material.size }; });
    for (let i = 0; i < ND * 4; i++) { da[i] = rnd() * 6.283; dh[i] = rnd(); dr[i] = .6 + .8 * rnd(); }
    for (let i = 0; i < mp.length; i++) mp[i] = rnd();
    life = level(); film = false; built = 'ambre'; applyFilm(filmWanted); C = counts();
    const c = E.camera ? E.camera.position : { x: 0, z: 0 }; for (let i = 0; i < NS * 2; i++) spawnSand(i, c.x || 0, c.z || 0, true); for (let i = 0; i < NH; i++) spawnHaze(i, c.x || 0, c.z || 0, true);
    if (!birdM) scene.traverse(o => { if (!birdM && o.isInstancedMesh && o.geometry && o.geometry.attributes.aP && o.geometry.attributes.position && o.geometry.attributes.position.count === 6) birdM = o; });
    if (birdM) birdM.visible = false;
    group.visible = life > 0;
  }
  function applyFilm(on) {
    film = !!on; C = counts();
    SAND.m.opacity = SAND.op0 * (film ? 1.3 : 1); MOTE.m.opacity = MOTE.op0 * (film ? 1.5 : 1); DEV.m.opacity = DEV.op0 * (film ? 1.6 : 1); MOTE.m.size = film ? .026 : .02; SAND.m.size = film ? .046 : .034; DEV.m.size = film ? .62 : .42; HAZE.p.visible = film;
    if (fog0 !== null && scene.fog) scene.fog.density = fog0 * (film ? 1.35 : 1);
    if (envP) { envP.m.opacity = envP.op * (film ? 1.35 : 1); envP.m.size = envP.size * (film ? 1.2 : 1); }
  }
  function unbuild() { if (birdM) birdM.visible = true; if (built && fog0 !== null && scene.fog) scene.fog.density = fog0; if (envP) { envP.m.opacity = envP.op; envP.m.size = envP.size; } built = ''; group.visible = false; film = false; }

  function update(dt, c) {
    const cx = c.x, cy = c.y, cz = c.z; clock += dt;
    if (E.ambient && E.ambient.wind) { if (!windSet) { windSet = true; try { E.ambient.setWind(.62, .5); } catch { /* garde le vent */ } } wind.x = E.ambient.wind.x; wind.z = E.ambient.wind.z; }
    AM_SWAY.t.value = clock; AM_SWAY.wind.value.set(wind.x, wind.z); AM_SWAY.gain.value = life > 0 ? (life < 1 ? .5 : 1) : 0;
    const under = L.visAt ? L.visAt(cx, cy, cz) === 1 : false, gust = Math.hypot(wind.x, wind.z) / .8;
    /* sable */
    if (!under && C.s > 0) { const P = SAND.pos; for (let i = 0; i < C.s; i++) { const o = i * 3; sa[i] += dt; if (sa[i] > sl[i] || P[o + 1] < -100) { spawnSand(i, cx, cz, false); sa[i] = 0; continue; }
        const sp = sv[i] * gust * dt, x = P[o] + wind.x * sp, z = P[o + 2] + wind.z * sp, dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 > 26 * 26 || Math.abs(x) > 43.8 || Math.abs(z) > 43.8) { spawnSand(i, cx, cz, false); sa[i] = 0; continue; }
        const g = L.amGround(x, z); if (roofed(x, z, g)) { P[o + 1] = -1000; continue; }
        P[o] = x; P[o + 2] = z; P[o + 1] = d2 < 6.25 ? -1000 : g + .03 + sh[i] * Math.abs(Math.sin(sa[i] * (3.1 + sv[i]) + i)); }
      SAND.g.setDrawRange(0, C.s); SAND.g.attributes.position.needsUpdate = true; SAND.p.visible = true; } else SAND.p.visible = false;
    /* poussière des rais (volumes à moins de 24 m) */
    { const P = MOTE.pos; let n = 0; for (let v = 0; v < VOL.length && v < 8; v++) { const b = VOL[v], mx = (b[0] + b[1]) / 2, mz = (b[4] + b[5]) / 2; if ((mx - cx) ** 2 + (mz - cz) ** 2 > 24 * 24) continue; const cnt = Math.round(C.m * b[6]);
        for (let i = 0; i < cnt; i++) { const j = (v * NM * 2 + i), q = j * 3, ph = mp[q] * 6.283, sx = mp[q + 1], sz = mp[q + 2], t = clock * (.035 + .03 * sx);
          const fx = (sx + t * .7 + .08 * Math.sin(clock * .3 + ph)) % 1, fy = ((mp[q] * 7.13 + t * .35 + .1 * Math.sin(clock * .21 + ph * 1.7)) % 1 + 1) % 1, fz = (sz + .08 * Math.sin(clock * .27 + ph * .7) + 1) % 1;
          const x = b[0] + (b[1] - b[0]) * fx, y = b[2] + (b[3] - b[2]) * fy, z = b[4] + (b[5] - b[4]) * fz, o = n * 3;
          if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < 1.44) { P[o] = 0; P[o + 1] = -1000; P[o + 2] = 0; } else { P[o] = x; P[o + 1] = y; P[o + 2] = z; } n++; } }
      MOTE.g.setDrawRange(0, n); if (n) MOTE.g.attributes.position.needsUpdate = true; MOTE.p.visible = n > 0; }
    /* voile de poussière (film) */
    if (C.h > 0 && !under) { const P = HAZE.pos; for (let i = 0; i < C.h; i++) { const o = i * 3; if (P[o + 1] < -100 && (i + Math.floor(clock * 7)) % 9) continue; const sp = hv[i] * (1.1 + gust) * dt, x = P[o] + wind.x * sp, z = P[o + 2] + wind.z * sp, dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (P[o + 1] < -100 || d2 > 36 * 36) { spawnHaze(i, cx, cz, false); continue; } P[o] = x; P[o + 2] = z; if (d2 < 30) P[o + 1] = -999; }
      HAZE.g.setDrawRange(0, C.h); HAZE.g.attributes.position.needsUpdate = true; HAZE.p.visible = true; } else HAZE.p.visible = false;
    /* tourbillons lointains : se forment, montent, retombent (cycle de 70 à 90 s), dérivent lentement */
    if (!under) { const P = DEV.pos; let n = 0; for (let d = 0; d < 2; d++) { const D = DEVILS[d], a0 = clock * D.w + D.ph, x0 = D.cx + Math.cos(a0) * D.r, z0 = D.cz + Math.sin(a0) * D.r, cyc = (clock / (d ? 88 : 71) + D.ph) % 1, env = Math.sin(Math.PI * Math.min(1, cyc * 1.25)) ** .7, Hm = 3 + 13 * env, g0 = L.amGround(x0, z0);
        for (let i = 0; i < C.d; i++) { const j = d * ND * 2 + i, h = dh[j] * Hm; da[j] += dt * (2.6 - 1.2 * dh[j]); const r = (.35 + h * .2) * dr[j], o = n * 3; P[o] = x0 + Math.cos(da[j]) * r + wind.x * h * .25; P[o + 1] = g0 + h * (.9 + .1 * dr[j]); P[o + 2] = z0 + Math.sin(da[j]) * r + wind.z * h * .25; n++; } }
      DEV.g.setDrawRange(0, n); DEV.g.attributes.position.needsUpdate = true; DEV.p.visible = true; } else DEV.p.visible = false;
  }

  const W = E.world, up0 = W.update; let cost = 0, costN = 0;
  W.update = function (dt, time, c) {
    up0.call(W, dt, time, c);
    if (built !== 'ambre' || W.id !== 'ambre') { if (built && W.id !== 'ambre') unbuild(); return; }
    if ((qT -= dt) <= 0) { qT = 1; const q = level(); if (q !== life) { life = q; C = counts(); group.visible = life > 0; } }
    if (!group.visible || !c) return;
    const t0 = performance.now(); try { update(Math.min(dt, .1), c); } catch (e) { group.visible = false; built = ''; console.warn('[ambre] air disabled', e); } cost += performance.now() - t0; costN++;
  };
  E.on('loading', e => {
    if (!e || !e.active) return;
    if ((e.phase === 'map' || e.phase === 'init') && built && e.map !== 'ambre') { unbuild(); return; }
    if (e.phase === 'units' && E.world.id === 'ambre' && e.map === 'ambre') { try { build(); } catch (x) { built = ''; group.visible = false; console.warn('[ambre] air build', x); } }
  });
  const api = { film(on = true) { filmWanted = !!on; if (built) applyFilm(filmWanted); return film; },
    get filmOn() { return film; }, wind, get stats() { return { ms: costN ? cost / costN : 0, frames: costN, built, life, film, sand: C.s, haze: C.h, motes: MOTE.g.drawRange.count, devils: DEV.g.drawRange.count }; }, resetStats() { cost = 0; costN = 0; } };
  E.ambreAir = api;
  return api;
}
