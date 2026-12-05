// FRONT ZÉRO — SABOTAGE: the charge as a thing in the world (CORRECTIF 2). [sabotage]
// One model: a dark canvas bag, three charge blocks strapped with orange tape, a timer box, a short antenna and a red light.
// It stands on the ground where its carrier fell (bigger, upright so it shows above his body, its light blinking) and hangs on the carrier's
// back (light steady). Everyone sees both;
// only the Saboteurs get it on the minimap (sabotage-mode.js decides that).
// Cost: two small meshes on the ground, two on the carrier. Built when the mode starts, which is before the load's GPU warm-up: their
// program is linked behind the loading screen (it is also the program of the weapons on the ground). Nothing runs per frame: the blink is a
// timer that only exists while the charge lies on the ground.
import * as THREE from 'three';

const BAG = 0x2b2d27, BAG_D = 0x1d1f1b, BLOCK = 0xb9a679, TAPE = 0xe8901a, BOX = 0x141414, LIGHT = 0xd4261a, GLOW = 0xff1000;
const GROUND_SCALE = 1.5, BACK_SCALE = 1.12, BLINK_MS = 420, LIT = 1.8, DIM = 0.05;

let geo = null, lightGeo = null, bodyMat = null, backLit = null;
/** Box pieces merged into one vertex-coloured geometry: [cx, cy, cz, w, h, d, colour]. The bag's inner face is z = 0, the outer side +z. */
function merged(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [x, y, z, w, h, d, hex] of parts) {
    const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = b.attributes.position, N = b.attributes.normal; c.setHex(hex);
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); }
    b.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere(); return g;
}
function build() {
  if (geo) return;
  const parts = [
    [0, 0, 0.05, 0.26, 0.24, 0.10, BAG],                   // the bag
    [0, 0.135, 0.05, 0.24, 0.03, 0.09, BAG_D],             // its flap
    [-0.135, -0.02, 0.05, 0.012, 0.2, 0.06, BAG_D], [0.135, -0.02, 0.05, 0.012, 0.2, 0.06, BAG_D],       // side straps
  ];
  for (const x of [-0.078, 0, 0.078]) parts.push([x, -0.005, 0.125, 0.07, 0.2, 0.05, BLOCK]);       // three charge blocks on the outer side
  for (const y of [-0.06, 0.05]) parts.push([0, y, 0.128, 0.256, 0.028, 0.058, TAPE], [0, y, 0.05, 0.27, 0.028, 0.112, TAPE]);       // the orange tape round the blocks and round the bag: seen from every side
  parts.push([0.02, 0.0, 0.163, 0.1, 0.06, 0.03, BOX]);       // timer box
  parts.push([0.105, 0.17, 0.06, 0.008, 0.12, 0.008, BOX]);   // antenna
  geo = merged(parts);
  lightGeo = merged([[-0.012, 0.0, 0.188, 0.04, 0.04, 0.026, LIGHT], [0.105, 0.24, 0.06, 0.028, 0.028, 0.028, LIGHT]]);       // on the timer, and at the antenna tip
  // Same program as the weapons lying on the ground (MeshStandardMaterial, vertex colours, no map): emissive is a uniform, not a variant.
  bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.22 });
  backLit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.22, emissive: GLOW, emissiveIntensity: LIT * 0.7 });
}
function pack(lightMat, name) {
  const g = new THREE.Group(); g.name = name;
  const body = new THREE.Mesh(geo, bodyMat), lit = new THREE.Mesh(lightGeo, lightMat);
  for (const m of [body, lit]) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; g.add(m); }
  return g;
}

/** E: the engine. Returns { drop(x, y, z, body), lift(), wear(actor|null), get down, get at, get worn, dispose() }. */
export function createChargeThings(E) {
  build();
  const I = E.internals, scene = I.scene, grid = I.grid;
  const groundLit = backLit.clone(); groundLit.emissiveIntensity = LIT;
  const ground = new THREE.Group(), lay = pack(groundLit, 'sab_charge_ground');
  lay.rotation.x = -0.22; lay.position.y = 0.12; ground.add(lay); ground.scale.setScalar(GROUND_SCALE); ground.visible = false; ground.name = 'sab_charge';       // set down upright, leaning back a little: the antenna and its light on top
  scene.add(ground);
  const back = pack(backLit, 'sab_pack'); back.position.set(0, 0.035, 0.262); back.scale.setScalar(BACK_SCALE);       // on the outside of the soldier's own backpack (soldier.js: its back face at z 0.26)
  let worn = null, blinkT = 0, on = true, asideT = [];
  const at = { x: 0, y: 0, z: 0 }, shown = { x: 0, z: 0 }, bv = new THREE.Vector3();
  function blink() { on = !on; groundLit.emissiveIntensity = on ? LIT : DIM; }
  /** The fallen carrier's body lies on it: set it down beside him (0.7 to 1 m, same floor, in sight), where he hides it least.
      Only the picture moves: the server's point (at), the marker and the pickup stay where he fell. */
  function aside(body) {
    if (!ground.visible || !body || !body.sol || !body.sol.mesh || !body.sol.mesh.skeleton) return;
    const sk = body.sol.mesh.skeleton, pts = [];
    for (const n of ['pelvis', 'chest', 'head']) { const b = sk.getBoneByName(n); if (b) { bv.setFromMatrixPosition(b.matrixWorld); pts.push([bv.x, bv.z]); } }
    if (!pts.length) return;
    const clear = (x, z) => { let m = Infinity; for (const p of pts) m = Math.min(m, Math.hypot(p[0] - x, p[1] - z)); return m; };
    if (clear(shown.x, shown.z) >= 0.6) return;
    let best = null, bs = 0.6;
    for (const r of [0.7, 1.0]) for (let k = 0; k < 8; k++) {
      const an = k * Math.PI / 4, x = at.x + Math.sin(an) * r, z = at.z + Math.cos(an) * r, d = grid.ray(x, at.y + 0.6, z, 0, -1, 0, 1.4);
      if (d >= 1.4 || Math.abs(0.6 - d) > 0.3 || !grid.los(at.x, at.y + 0.3, at.z, x, at.y + 0.3, z)) continue;
      const c = clear(x, z); if (c > bs) { bs = c; best = [x, at.y + 0.6 - d, z]; }
    }
    if (best) { shown.x = best[0]; shown.z = best[2]; ground.position.set(best[0], best[1] + 0.005, best[2]); }
  }
  return {
    /** Lays the charge where its carrier fell: on the floor under that point, turned a little (never the same way twice).
        body: his soldier, if this page shows it: once he has fallen (1.2 s, then 2.6 s), the charge is set beside him if he lies on it. */
    drop(x, y, z, body) {
      const d = grid.ray(x, y + 0.6, z, 0, -1, 0, 4), gy = d < 4 ? y + 0.6 - d : y;
      at.x = x; at.y = gy; at.z = z; shown.x = x; shown.z = z;
      ground.position.set(x, gy + 0.005, z); ground.rotation.y = ((x * 12.9898 + z * 78.233) % 6.283);
      ground.visible = true; on = true; groundLit.emissiveIntensity = LIT;
      if (!blinkT) blinkT = setInterval(blink, BLINK_MS);
      for (const t of asideT) clearTimeout(t);
      asideT = body ? [setTimeout(() => aside(body), 1200), setTimeout(() => aside(body), 2600)] : [];
    },
    lift() { ground.visible = false; if (blinkT) { clearInterval(blinkT); blinkT = 0; } for (const t of asideT) clearTimeout(t); asideT = []; },
    /** The carrier wears it (null: nobody). The engine keeps it on him when his soldier is rebuilt (E.carryOn). */
    wear(a) {
      if (worn === a) { if (a && E.carryOn) E.carryOn(a, back); return; }
      if (worn && E.carryOn) E.carryOn(worn, null);
      worn = a || null; if (worn && E.carryOn) E.carryOn(worn, back);
    },
    get down() { return ground.visible; },
    get at() { return at; },
    get shown() { return { x: ground.position.x, z: ground.position.z }; },
    get worn() { return worn; },
    get objects() { return { ground, back, groundLit }; },
    dispose() { this.lift(); this.wear(null); back.removeFromParent(); ground.removeFromParent(); groundLit.dispose(); },
  };
}
