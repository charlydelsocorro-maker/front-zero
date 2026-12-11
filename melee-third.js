// FRONT ZÉRO — melee cosmetics in third person and on the ground. A look only: the soldier still holds the base knife ('knife').
// The model is the first-person one (guns-melee.js, read through guns.js weaponPrims), coloured by its colourway into vertex colours and drawn with
// the shared accessory material (attachments.js): no new material, no new shader program. On a soldier it rides the gun bone, the baked base knife
// is folded away by the bone's scale (the way soldier.js already hides a thrown grenade), and it stays in the hand through death and ragdoll.
// Space: the soldier's gun space (origin = top of the pistol grip, barrel toward -Z); the first-person grip centre lands on (0, -.05, .03), as in
// gun-third.js, so the hand closes on the handle exactly where it closed on the base knife.
import * as THREE from 'three';
import { weaponPrims } from './guns.js?v=rc10.22';
import { attachmentMaterial } from './attachments.js?v=rc10.22';
import { meleeById, meleeBuilder } from './melee-skins.js?v=rc10.22';

const PAL = { mBl: 'blade', mEd: 'edge', mHd: 'handle', mGd: 'guard', mAc: 'accent', mGl: 'glow' };
const LIFT = { mBl: 1.18, mEd: 1.3, mHd: 1, mGd: 1.12, mAc: 1.05, mGl: 1.6 };       // the shared material is not metallic: blades a little lighter so they still read as steel
const HIDE = .0013;       // distinct from the .001 game.js and soldier.js use to empty the hand
const geoCache = new Map(), dropCache = new Map(), _c = new THREE.Color(), _s = new THREE.Vector3();

/** Gun-space arrays of a cosmetic: { pos, nor, col } (non-indexed), or null. Built once per colourway. */
function arrays(id) {
  if (geoCache.has(id)) return geoCache.get(id);
  let out = null;
  try {
    const s = meleeById(id), b = meleeBuilder(id), src = s && b ? weaponPrims(b) : null;
    if (src && src.list && src.list.length) {
      const g = src.cfg.grip || [-.03, -.072], T = [0, -.05 - g[1], .03 + g[0]], pos = [], nor = [], col = [];
      for (const p of src.list) {
        const geo = p.geo.index ? p.geo.toNonIndexed() : p.geo; if (!geo.attributes.normal) geo.computeVertexNormals();
        const pa = geo.attributes.position, na = geo.attributes.normal, key = PAL[p.mat], hex = key ? (s.pal[key] ?? s.pal.accent) : 0x333333, k = LIFT[p.mat] || 1;
        _c.setHex(hex); const r = Math.min(1, _c.r * k), gg = Math.min(1, _c.g * k), bb = Math.min(1, _c.b * k);
        for (let i = 0; i < pa.count; i++) {
          pos.push(pa.getX(i) + T[0], pa.getY(i) + T[1], pa.getZ(i) + T[2]); nor.push(na.getX(i), na.getY(i), na.getZ(i));
          const ny = na.getY(i), sh = ny < -.55 ? .86 : 1; col.push(r * sh, gg * sh, bb * sh);
        }
      }
      out = { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col) };
    }
  } catch (e) { console.warn('[melee] third-person model', id, e); out = null; }
  geoCache.set(id, out); return out;
}
function geometry(a, scale = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(scale === 1 ? a.pos : a.pos.map(v => v * scale), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
  g.computeBoundingSphere(); return g;
}
const meshGeo = new Map();
/** The third-person geometry of a cosmetic (gun space), shared by every soldier who wears it. */
export function meleeGeometry(id) { if (meshGeo.has(id)) return meshGeo.get(id); const a = arrays(id), g = a ? geometry(a) : null; meshGeo.set(id, g); return g; }

/** Shows (id) or removes (null) a melee cosmetic on a soldier holding the base knife. Safe to call again; a failure leaves the base knife. */
export function applyMelee(sol, id) {
  try {
    if (!sol || !sol.mesh || !sol.mesh.skeleton) return false;
    const bone = sol.mesh.skeleton.getBoneByName('gun'); if (!bone) return false;
    const st = sol.__mel || (sol.__mel = { id: null, mesh: null });
    if ((st.id || null) === (id || null)) return !!st.mesh;
    if (st.mesh) { st.mesh.removeFromParent(); st.mesh = null; }
    st.id = id || null;
    const geo = id ? meleeGeometry(id) : null;
    if (!geo) { if (!sol.dead) bone.scale.setScalar(1); return false; }
    /* the gun bone's scale says what to show: HIDE (ours) = the cosmetic alone; .001 (game.js showGun(false), soldier.js throw) = nothing in the
       hand; 1 (a respawn, a death) = put ours back. The mesh always draws at its true size, whatever the bone's scale. */
    const m = new THREE.Mesh(geo, attachmentMaterial(THREE)); m.name = 'melee'; m.castShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false;
    m.updateMatrixWorld = function () {
      const s = bone.scale.x; this.visible = s > HIDE * .9;
      if (s > .5 && st.mesh === this) bone.scale.setScalar(HIDE);       // shown again by somebody else: fold the base knife from the next frame
      this.matrixWorld.copy(bone.matrixWorld); if (s > 1e-6) this.matrixWorld.scale(_s.setScalar(1 / s));
    };
    bone.add(m); st.mesh = m; bone.scale.setScalar(HIDE);
    if (!st.wrapped) {       // death and respawn set the gun bone back to full size: keep the base knife folded and the cosmetic in the hand
      st.wrapped = true; const die0 = sol.die, re0 = sol.respawn;
      sol.die = function (...args) { const r = die0.apply(this, args); if (st.mesh) bone.scale.setScalar(HIDE); return r; };
      if (re0) sol.respawn = function (...args) { const r = re0.apply(this, args); if (st.mesh && bone.scale.x > .5) bone.scale.setScalar(HIDE); return r; };
    }
    return true;
  } catch (e) { console.warn('[melee] third person', e); return false; }
}

/** Ground drop of a knife worn with a cosmetic: the same layout as engine-loot.js gunGeometry (laid on its side, centred, resting on y = 0). */
export function dropGeometry(id) {
  if (dropCache.has(id)) return dropCache.get(id);
  let g = null; const a = arrays(id);
  if (a) {
    const P = new Float32Array(a.pos.length), N = new Float32Array(a.nor.length);
    for (let i = 0; i < a.pos.length; i += 3) { P[i] = -a.pos[i + 1]; P[i + 1] = a.pos[i]; P[i + 2] = a.pos[i + 2]; N[i] = -a.nor[i + 1]; N[i + 1] = a.nor[i]; N[i + 2] = a.nor[i + 2]; }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (let i = 0; i < P.length; i += 3) { P[i] -= cx; P[i + 1] -= y0; P[i + 2] -= cz; }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.flat = true; g.userData.ox = cx; g.userData.oy = y0; g.userData.oz = cz; g.userData.half = Math.max(.06, (z1 - z0) / 2);
  }
  dropCache.set(id, g); return g;
}
/** Builds a colourway's arrays ahead of time (during a match load, one per slice). */
export function prepareMelee(id) { return !!meleeGeometry(id); }
