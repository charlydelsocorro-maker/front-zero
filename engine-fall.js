// FRONT ZÉRO — [chute] fall damage in a match (rules: fall-rules.js, shared with the server's fall-referee.js).
// game.js loads it with a guarded import() and calls three thin hooks: placed() when the player is put somewhere (spawn, respawn,
// round start, teleport), step() once per frame after the player's move, and nothing else. Without this file the game plays as before.
//   Solo: the engine applies the damage itself (E.damage, armour left out). Online: the page reports the landing ({t:'fl'}) and the server
//   checks it against the positions it saw, then sends the damage or the death to everyone; an older server is never sent anything.
//   Never: in water deeper than WATER_MIN, after a placement, in the map inspector, for the admin spectator, during a freeze.
//   Only the player: bots and zombies are exempt (on the Barrage they walk off 6-8 m drops on their own lanes).
// Feedback: the usual hurt sound and indicator (from the damage itself) and a slightly deeper landing dip of the camera; no flash.
import * as THREE from 'three';
import './fall-rules.js?v=rc10.22';

const R = globalThis.FZFallRules;
const WATER_MIN = 0.2;       // [chute] water at least this deep over the landing point takes the fall (the Marais is 0.35 m deep, the Barrage's trickle 0.05)
const DIP = 0.6;             // [chute] landing strength above the usual maximum (1) for a damaging landing: 1 + DIP at 60 damage and more

/** o = { E, P, player, scene, hud, t, isOnline(), getNet(), damage(a, amount, opt) }; t: the game's translator (i18n.js 'hud.fallDeath') */
export function createFall(o) {
  const { E, P, player, scene, hud, t, isOnline, getNet, damage } = o;
  const tr = R.tracker(), opt = { by: null, weaponId: 'fall', pierce: true };
  const rc = new THREE.Raycaster(), org = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), hits = [];
  let water = null, waterKey = '';
  const st = { landings: 0, hurt: 0, water: 0, skipped: 0, sent: 0, last: null };      // for tests and tools (E.fall.stats)

  /* water: the map's flat water sheets (same lots as engine-water.js; the Cité's glass uses ar_water too, so plain ar_water counts
     only on the maps whose ar_water is water) */
  function waterList() {
    const id = (E.cfg && E.cfg.map) || '', key = id + '|' + ((E.world && E.world.size) || 0);
    if (water && waterKey === key) return water;
    const plainIsWater = id === 'barrage' || id === 'valferrade', list = [];
    scene.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || !m.geometry) return; const nm = m.name || '';
      if (!nm.startsWith('batch-ar_water')) return; const mat = nm.slice(6);
      if (mat === 'ar_water_marsh' || mat === 'ar_water_cave' || (mat === 'ar_water' && plainIsWater)) list.push(m);
    });
    water = list; waterKey = key; return list;
  }
  /** Is there water at least WATER_MIN deep over the feet at (x, y, z)? One downward ray, only on a landing that would hurt. */
  function inWater(x, y, z) {
    const list = waterList(); if (!list.length) return false;
    org.set(x, y + 4, z); rc.set(org, DOWN); rc.near = 0; rc.far = 4 - WATER_MIN + 0.001;
    for (const m of list) { hits.length = 0; m.raycast(rc, hits); for (const h of hits) if (h.point.y >= y + WATER_MIN && h.point.y <= y + 4) return true; }
    return false;
  }

  function landed(h, p) {
    st.landings++;
    const amount = R.damage(h); st.last = { h: Math.round(h * 100) / 100, amount, y: Math.round(p.y * 100) / 100, t: E.time };
    if (!(amount > 0)) return;
    if (inWater(p.x, p.y, p.z)) { st.water++; st.last.water = true; return; }
    if (isOnline()) {
      const net = getNet(); if (!net || !net.fallOk || typeof net.sendFall !== 'function') { st.last.old = true; return; }       // an older server: no fall damage online
      net.sendFall({ h: Math.round(h * 100) / 100, x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, z: Math.round(p.z * 100) / 100 }); st.sent++;
    } else damage(player, amount, opt);
    st.hurt++;
    P.impact = Math.max(P.impact || 0, 1 + DIP * Math.min(1, amount / 60));       // the camera dips a little deeper than the hardest harmless landing
  }

  const off = E.on('kill', e => { try { if (e && e.victim === player && e.weaponId === 'fall' && hud && hud.api) hud.api.message(t('hud.fallDeath'), { kind: 'bad', dur: 2.2 }); } catch { /* optional */ } });
  E.on('matchStart', () => { water = null; waterKey = ''; tr.reset(); });

  return {
    rules: R, stats: st, tracker: tr, inWater,
    /** The player was put somewhere by the game (not by its own move): its next landing never counts. */
    placed() { tr.reset(); },
    /** Once per frame, after the move. b: the body, p: its position; skip: no damage this frame (freeze, inspector, spectator). */
    step(dt, b, p, skip) {
      const h = tr.step(b.grounded, p.x, p.y, p.z, dt);
      if (!(h > 0)) return;
      if (skip || !player.alive) { st.skipped++; return; }
      landed(h, p);
    },
    dispose() { off(); },
  };
}
