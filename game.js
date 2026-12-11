// FRONT ZÉRO — game engine (CONTRACT.md "Engine API"). Owns rendering, world, input, player physics,
// shooting, actors, bot AI + navigation, HUD and audio hookup. Modes own rules; menus own everything else.
import * as THREE from 'three';
import './engine-lightcull.js?v=rc10.22';       // [fluid] point and spot lights skipped where they do not reach: before any shader is compiled
import { WEAPONS, ALL_WEAPONS, OUTFITS, CLASSES, byId } from './data.js?v=rc10.22';
import { EXTRA_IDS } from './weapons-extra.js?v=rc10.22';
import { createFire } from './engine-fire.js?v=rc10.22';
import { createWorld } from './maps.js?v=rc10.22';
import { createViewModel } from './guns.js?v=rc10.22';
import { createSoldier, outfitHook, setGunBuild } from './soldier.js?v=rc10.22';
import { createGrid, createMover, settleStep } from './engine-grid.js?v=rc10.22';
import { FEEL, groundStep, airStep, fallStep, takeOff, impactOf, fxLevel, createCamFx } from './player-feel.js?v=rc10.22';       // [mouvement] speed curves, exact jump arc, camera effects
import { createNav } from './engine-nav.js?v=rc10.22';
import { createFx, createPost } from './engine-fx.js?v=rc10.22';
import { createHud, makeT } from './engine-hud.js?v=rc10.22';
import { createAI, newBotAI, newZombieAI, ZOMBIES } from './engine-ai.js?v=rc10.22';
import { createProjectiles, rocketTable } from './engine-projectiles.js?v=rc10.22';
import { createLoot } from './engine-loot.js?v=rc10.22';
import { soldierFinish, prepareFinishes, finishReady } from './weapon-skins.js?v=rc10.22';
import { createLasers, measureGun, attachmentGeometry, attachmentMaterial, sanitize } from './attachments.js?v=rc10.22';
import { createProps } from './engine-props.js?v=rc10.22';
import { createGear } from './engine-gear.js?v=rc10.22';
import { matchPay } from './economy.js?v=rc10.22';       // [eco] pay scale of the performance points
import { beginMatch, leaveMatch, settleMatch } from './payout.js?v=rc10.22';       // [eco2] end-of-match payout (no credit during a match)
import * as DEV from './device-profile.js?v=rc10.22';       // [appareil] hardware profile (tier, starting quality)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const RUN = 7.5, SPRINT = 1.24, GRAV = 23, JUMP = 8.1, H_STAND = 1.75, H_LOW = 1.15;
const JUMP_V = takeOff(JUMP, GRAV);       // [mouvement] 7.91 m/s with the exact arc = the 1.36 m apex the old integration gave at 60 fps
const PAL_TEAM = [[0x4c5238, 0x2a2e22, 0x7c7a5c], [0x7d5a3c, 0x3b2a20, 0x9c7c58]];
const PAL_FFA = [[0x6a6a4e, 0x41452f, 0x8a8160], [0x74777a, 0x45484b, 0xa1a3a3], [0x59633e, 0x3a4429, 0x7b7650], [0x8e7a51, 0x6b5a3a, 0xb9a678], [0x2e3540, 0x1c2026, 0x4a5462], [0x6b3a2a, 0x2a211c, 0xb5441f]];
const SURF_COL = { sand: 0x9a8a68, concrete: 0x8a8880, metal: 0xc8b48a, wood: 0x7a5c3a, snow: 0xe8eef4 };
const QL = [[1, 1, 1], [0.85, 1, 1], [0.72, 0, 2], [0.6, 0, 2], [0.5, 0, 3]];
const showGun = (sol, on) => { const b = sol.mesh.skeleton.getBoneByName('gun'); if (b) b.scale.setScalar(on ? 1 : 0.001); };       // found by name: soldier.js may renumber its bones
const CALL = ['Corbeau', 'Mirage', 'Kilo', 'Tango', 'Renard', 'Sierra', 'Écho', 'Bravo', 'Loup', 'Roméo', 'Vautour', 'Orage'];
const callName = i => { const l = (globalThis.FZBotNames && globalThis.FZBotNames.NAMES) || CALL; return l[i % l.length]; };       // [en-ligne] bot-names.js (loaded by modes.js) when present
const W = id => byId(WEAPONS, id) || byId(WEAPONS, 'ar') || WEAPONS[0];
const GX_BLAST = globalThis.FZGearData ? globalThis.FZGearData.blastDefs() : {}; for (const id of Object.keys(GX_BLAST)) GX_BLAST[id].id = id;       // explosive equipment: same shape as a thrown weapon for blasts and kill credit
const WA = id => byId(ALL_WEAPONS, id) || GX_BLAST[id] || W(id);     // network lookups: another client may carry a weapon this page has not unlocked
const newSlot = d => ({ def: d, ammo: d.mag, res: d.reserve === undefined ? -1 : d.reserve });      // res -1 = unlimited spare rounds

let modesPromise = null;
const loadModes = () => modesPromise || (modesPromise = import('./modes.js?v=rc10.22').then(m => (typeof m.createMode === 'function' ? m.createMode : null)).catch(e => { console.warn('[engine] modes.js unavailable, built-in FFA will be used:', e && e.message); return null; }));

export function createEngine(opts) {
  const { canvas, hudRoot, settings, i18n, profile, audio } = opts;
  const t = makeT(i18n);
  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(84, 1, 0.05, 260); scene.add(camera);
  const vmLights = [];
  const world = createWorld(scene, renderer), vm = createViewModel(camera, scene), fx = createFx(scene), post = createPost(renderer, scene, camera);
  // guns.js parents its muzzle light under the viewmodel group, which is hidden when scoped/dead/spectating: every toggle changes the
  // light count and makes three.js rebuild all lit programs (a ~1 s hitch). Keep the light on the camera so the count never changes.
  vm.group.traverse(o => { if (o.isPointLight) vmLights.push(o); }); for (const l of vmLights) { camera.add(l); l.position.set(0.12, -0.08, -0.75); }
  // Weapon light: one spot light on the camera, in the scene from the start with intensity 0 when off, so the light count never changes (no shader rebuild on toggle).
  // It sits ahead of the weapon (so the viewmodel is not washed out) and slides back to the eye near a wall (a light without shadows must not end up behind the surface it lights).
  let torchN = 1;
  const TORCH_I = 85, torch = new THREE.SpotLight(0xfff0d6, 0, 38, THREE.MathUtils.degToRad(16), 0.8, 1.25);   // [restes] softer rim (penumbra 0.55 -> 0.8)
  torch.castShadow = false; torch.position.set(0.1, -0.1, -0.75); torch.target.position.set(0.02, -0.02, -9); camera.add(torch); camera.add(torch.target);
  const grid = createGrid(4), mover = createMover(grid), nav = createNav(grid);
  let groundSurf = 'concrete', sun = null, teamSp = [[], []], splitAx = 0;       // [sabotage] splitAx: the axis the two sides are split on

  /* ---------- events ---------- */
  const subs = new Map();
  const emit = (evt, arg) => { const s = subs.get(evt); if (!s) return; for (const fn of s) { try { fn(arg); } catch (e) { console.error(`[engine] "${evt}" listener`, e); } } };
  const evShot = { actor: null, weaponId: '' }, evDamage = { attacker: null, victim: null, amount: 0, head: false };

  /* ---------- state ---------- */
  const rules = { friendlyFire: false, autoRespawn: true, respawnDelay: 3, regen: false, playerLoadout: true, frozen: false, killFeed: true };       // [no-regen] owner 1/12: health never regenerates by itself in a match
  const actors = [], held = Object.create(null), keyTurn = { l: false, r: false, u: false, d: false };
  const inAxis = { f: 0, s: 0 };      // analog move (touch stick, gamepad: input-*.js), length <= 1; used only while no movement key is held
  const budget = { path: 1, cover: 1, far2: 0, cx: 0, cz: 0 }, stats = { unstuck: 0 };       // far2, cx, cz [cinquante]: in a crowd, bots farther than that from the camera repath half as often (engine-ai.js)
  let cfg = null, mode = null, online = false, net = null, netOff = [], netT = 0, myId = 'player';
  let guard = null;       // spawn protection (engine-guard.js, loaded below): null = the match runs as before
  let fall = null;        // [chute] fall damage (engine-fall.js, loaded below): null = no fall damage, the match runs as before
  let matchSeq = 0, running = false, paused = false, menuOpen = false, loading = false, earned = 0, idSeq = 0, botSeq = 0;
  let loadP = null, solQ = null;   // chunked loading (see startMatch)
  let vw = 1280, vh = 720;   // cached viewport: reading layout sizes every frame forces a reflow whenever the HUD changed
  let locked = false, noLock = false, tipUntil = 0, mouseIn = false, mx0 = 0, my0 = 0, muted = false, focused = true;
  let specTarget = null, specDist = 3.4;
  // [admin-live] watching: an admin's invisible spectator of an online match (no soldier of its own); admPause: the match paused by an admin
  // (everything stands still, input blocked); admFrozen: this player frozen by an admin (no move, no shot). Orders come from the server only ('adm').
  let watching = false, admPause = null, admFrozen = false;
  // [admin-live] inspecting: the admin map inspector (map-inspector.js): the map alone, no room, no bot, no damage, no clock; walk (collisions)
  // or fly (the free camera, through walls); inspFrozen: the view held still while a note is written.
  let inspecting = false, inspFrozen = false;
  const freeCam = { on: false, x: 0, y: 0, z: 0, speed: 9 };
  const specS = { on: false, x: 0, y: 0, z: 0, d: 3.4, of: null, sw: 0 };       // [spectateur] smoothed follow point and distance of the spectator camera

  function makeActor(o) {
    const pos = new THREE.Vector3();
    return { id: o.id, name: o.name || '', kind: o.kind || 'soldier', team: o.team ?? null, pos, yaw: 0, pitch: 0, hp: o.hp || 100, maxHp: o.hp || 100, armor: 0, maxArmor: 0, alive: false,
      isPlayer: !!o.isPlayer, isRemote: !!o.isRemote, weaponId: o.weaponId || 'ar', kills: 0, deaths: 0, data: {}, ai: null,
      vx: 0, vz: 0, wishX: 0, wishZ: 0, wishSpeed: 0, yawT: 0, crouch: 0, crouchT: 0, speed: 4.7, bump: false, hScale: 1, rScale: 1,
      body: { pos, r: 0.32, h: H_STAND, vy: 0, grounded: true, ground: null, stepOff: 0, ceil: false },
      sol: null, wdef: W(o.weaponId || 'ar'), respawnT: -1, respawnAt: null, cols: [], regenT: 0, stepD: 0, lodAcc: 0, lodN: 0, tag: null, shotT: 0, px: 0, pz: 0, zType: o.zType || null, pal: null, shadow: true, ghost: false, kx: 0, kz: 0, ragT: 0 };
  }
  const player = makeActor({ id: 'player', name: '', isPlayer: true }); player.body.r = 0.38; actors.push(player);
  const P = { v: new THREE.Vector3(), slide: 0, slideCd: 0, ws: [], cur: 0, reload: 0, next: 0, ads: 0, eye: 1.62, kick: 0, bob: 0, cls: CLASSES[0], rc: 0, fired: false, sprint: false, sprinting: false, crouched: false, stepD: 0, dryT: -9, hintS: -1, outfit: OUTFITS[0], aim: false, yawPrev: 0, pitchPrev: 0, vmBlock: 0, land: 0, gear: null, burstN: 0, spin: 0, shake: 0, torch: false, torchK: 0 };
  const wNow = () => P.ws[P.cur];

  /* ---------- HUD ---------- */
  const hud = createHud(hudRoot, { settings, i18n, onResume: () => { setPause(false); lock(); }, onQuit: () => { const left = !!admPause && online && !watching; E.quit(); if (left) emit('adminQuit', null); } });       // [admin-live] adminQuit: quitting an admin-paused match also leaves its room (match-flow.js)
  hud.show(false);

  /* ---------- world / map ---------- */
  /* [meubles] meubles des pièces vides (map-furnish.js) : collisions ajoutées après portes, vitres et barils, avant la grille et la navigation */
  let furnMod = null; const furnLoad = import('./map-furnish.js?v=rc10.22').then(m => { furnMod = m; }).catch(e => console.warn('[meubles] indisponible', e && e.message));
  const furnish = id => { if (!furnMod) return; try { furnMod.furnish({ world, scene, id }); } catch (e) { console.warn('[meubles]', e); } };
  const furnishSliced = async (id, slice) => { if (!furnMod) return; try { await furnMod.furnishAsync({ world, scene, id }, slice); } catch (e) { if (e === LOAD_ABORT) throw e; console.warn('[meubles]', e); } };   // [meubles] loading screen: room scan in 6 ms slices
  function loadMap(id) {
    if (world.id !== id) {
      for (const a of actors) if (a.sol) { a.sol.dispose(); a.sol = null; }
      world.load(id); props.attach(id); bkCall('attach', id); furnish(id);       // [meubles]
      grid.build(world.solids); nav.setLevel(world.levelAt); bkCall('navFold', true); try { nav.build(world.size, world.spawns, id); } finally { bkCall('navFold', false); } mapReady();
    }
    fx.clear(); proj.clear();
  }
  /** Everything derived from a freshly built world (shared by the synchronous loadMap and the chunked loader). */
  function mapReady() {
      hud.setMap(world.solids, world.size);
      groundSurf = world.surfaceAt(0, -100, 0);
      sun = null; scene.traverse(o => { if (o.isDirectionalLight && !sun) sun = o; });
      const s = world.size, lo = [], hi = []; let vx = 0, vz = 0;
      for (const p of world.spawns) { vx += p[0] * p[0]; vz += p[1] * p[1]; }
      const ax = vx >= vz ? 0 : 1;
      for (const p of world.spawns) { if (p[ax] < -0.35 * s) lo.push(p); else if (p[ax] > 0.35 * s) hi.push(p); }
      if (lo.length < 2 || hi.length < 2) { const sorted = [...world.spawns].sort((a, b) => a[ax] - b[ax]), n = Math.max(1, Math.floor(sorted.length * 0.4)); teamSp = [sorted.slice(0, n), sorted.slice(-n)]; } else teamSp = [lo, hi];
      splitAx = ax; startBase = null; startCache.clear();       // [sabotage] grouped round starts: recomputed for this map (see sideSpots)
      try { audio.setEnvironment(world.env); } catch { /* audio is optional */ }
      applyGraphics();
  }
  const surfaceOf = b => (b.ground ? b.ground.surface : groundSurf) || groundSurf;

  /* ---------- actors ---------- */
  const isEnemy = (a, b) => { if (!a || !b || a === b || a.ghost || b.ghost) return false; const za = a.kind === 'zombie', zb = b.kind === 'zombie'; if (za || zb) return za !== zb; return a.team === null || b.team === null || a.team !== b.team; };
  const actorById = id => { if (id === myId || id === 'player') return player; for (let i = 0; i < actors.length; i++) if (actors[i].id === id) return actors[i]; return null; };
  /* premium outfits (outfits.js: ÉCLIPSE, COLOSSE, FANTÔME, AS...): loaded on demand, purely visual; if the module fails the standard uniform stays on */
  let fitMod = null, fitLoading = null, fitSent;
  const fitLoad = () => fitLoading || (fitLoading = import('./outfits.js?v=rc10.22').then(m => { fitMod = m; outfitHook.attach = m.attachOutfit; outfitHook.zombie = m.zombieSkin || null; m.hookOutfitShadows(renderer); if (!globalThis.FZOutfitSets) globalThis.FZOutfitSets = m.OUTFIT_SETS; return m; }).catch(e => { console.warn('[outfit] unavailable', e && e.message); return null; }));
  const wornFit = () => { try { const o = profile.specialOutfit && profile.specialOutfit(); return o && fitMod && fitMod.outfitById(o.id) ? o.id : null; } catch { return null; } };
  const wornOutfit = base => { try { const id = wornFit(), fp = id ? fitMod.fpArms(id) : null; return fp ? { ...base, fp, fitId: id } : base; } catch { return base; } };
  function syncFit() { if (!online || !net || !net.sendFit || !net.fitOk) return; const id = wornFit(); if (id === fitSent) return; fitSent = id; try { net.sendFit(id); } catch (e) { console.warn('[outfit] send', e); } }
  /* bot outfits (bot-outfits.js): each match deals a few outfits of the catalogue to its bots, built behind the loading screen; without the module the bots keep the standard uniform */
  let botFit = null;
  const botFitPlan = async () => { try { if (!botFit) botFit = await import('./bot-outfits.js?v=rc10.22'); return fitMod ? botFit.plan(cfg, fitMod, online ? net || cfg.net : null, !!E.warmOutfits, settings.get('graphics.preset')) : null; } catch (e) { console.warn('[bot-outfit] unavailable', e && e.message); return null; } };
  const botFitFor = a => { try { return botFit ? botFit.forBot(a, actors, online ? net : null) : null; } catch (e) { console.warn('[bot-outfit]', e); return null; } };
  const remoteFit = id => { try { return net && net.fitOf ? net.fitOf(id) : null; } catch { return null; } };
  function buildSoldier(a) {
    if (a.isPlayer) return;
    const swap = !!(a.sol && !a.sol.dead && a.sol.type !== a.weaponId);       // [prise] a weapon change: the new weapon comes up from low ready
    if (a.sol) { a.sol.dispose(); a.sol = null; }
    if (!world.id) return;
    if (solQ) { if (solQ.indexOf(a) < 0) solQ.push(a); return; }       // loading: the loader builds them one per slice
    a.pal = a.kind === 'zombie' ? null : a.team === 0 || a.team === 1 ? PAL_TEAM[a.team] : PAL_FFA[Math.abs(a.palI | 0) % PAL_FFA.length];
    a.sol = createSoldier(scene, { palette: a.pal || undefined, weaponId: a.weaponId, kind: a.kind, zombieType: a.zType || undefined, outfit: a.fit || undefined, outfitTeam: a.team, face: (a.id || '') + '|' + (a.name || ''), draw: swap });       // [humains] face: the seed of his skin tone, face and beard a.sol.setGround(groundAt); a.ctN = 0;
    a.sol.root.position.copy(a.pos); a.shadow = true; attSoldier(a); finSoldier(a); melSoldier(a); carrySoldier(a);       // [sabotage] carrySoldier: CORRECTIF 2
  }
  /** [sabotage] What a soldier carries on his back (SABOTAGE: the charge, E.carryOn): on his chest bone, put back on each rebuild of his soldier. */
  function carrySoldier(a) {
    try { const o = a && a.carryObj; if (!o) return; const bone = a.sol && a.kind === 'soldier' ? a.sol.mesh.skeleton.getBoneByName('chest') : null; if (bone) bone.add(o); else o.removeFromParent(); }
    catch (e) { console.warn('[engine] carry', e); }
  }
  /* [armes-1p] the melee cosmetic a remote player wears on the base knife (melee-third.js, loaded on its own): a look only, the weapon stays 'knife' */
  let melTP = null; import('./melee-third.js?v=rc10.22').then(m => { melTP = m; try { for (const a of actors) melSoldier(a); } catch { /* none yet */ } }).catch(e => { console.warn('[melee] third person unavailable', e && e.message); });
  const melWorn = () => { try { return profile.meleeOf ? profile.meleeOf() : null; } catch { return null; } };
  function melSoldier(a) { try { if (!melTP || !a || !a.sol || a.kind !== 'soldier' || !a.isRemote || !net || !net.finOf) return; melTP.applyMelee(a.sol, a.weaponId === 'knife' ? net.finOf(a.id, 'mel') : null); } catch (e) { console.warn('[melee] third person', e); } }
  /* weapon finishes on third-person soldiers (weapon-skins.js): a material swap on the gun bone. A failure here never touches the match. */
  function finSoldier(a) {
    try {
      if (!a || !a.sol || a.kind !== 'soldier' || !a.isRemote || !net || !net.finOf) return;
      const id = net.finOf(a.id, a.weaponId);
      if (id && !finishReady(id)) { prepareFinishes([id]).then(() => finSoldier(a)).catch(() => {}); return; }       // seen mid-match: its texture is built in its own task
      soldierFinish(a.sol, id);
    } catch (e) { console.warn('[engine] finish', e); }
  }
  /** Load: the local player's finishes on the viewmodels, every texture needed, and the two finish programs linked behind the loading screen. */
  async function finLoad(temps, brk) {
    try {
      const map = profile.finishMap ? profile.finishMap() : {}; vm.setFinishes(map); if (vm.setMelee) vm.setMelee(melWorn());
      const ids = [...Object.values(map), ...(cfg.online && cfg.net && cfg.net.finIds ? cfg.net.finIds() : [])];
      if (!ids.length && !cfg.online) return;
      const warmId = ids[0] || 'ecl_rouge'; await prepareFinishes([...ids, warmId]); await brk();
      const s = createSoldier(scene, {}); soldierFinish(s, warmId); temps.push(s); loot.warmFinish(warmId);
    } catch (e) { if (e === LOAD_ABORT) throw e; console.warn('[engine] finish', e); }
  }
  /* attachments on third-person soldiers: one small cached mesh on the gun bone. A failure here never touches the match. */
  const remoteAtt = a => { try { return a.isRemote && net && net.attOf ? sanitize(a.weaponId, net.attOf(a.id, a.weaponId)) : []; } catch { return []; } };
  const attSup = (a, id) => { try { return !!(a.isRemote && net && net.attOf && net.attOf(a.id, id).includes('sup')); } catch { return false; } };
  function attSoldier(a) {
    try {
      if (!a || !a.sol || a.kind !== 'soldier') return;
      const old = a.sol.attMesh; if (old) { old.removeFromParent(); a.sol.attMesh = null; }
      const ids = remoteAtt(a); if (!ids.length) return;
      const bone = a.sol.mesh.skeleton.getBoneByName('gun'), info = bone && measureGun(a.sol, a.weaponId); if (!info) return;
      const m = new THREE.Mesh(attachmentGeometry(THREE, a.weaponId, ids, info), attachmentMaterial(THREE)); m.castShadow = true; m.frustumCulled = false; m.name = 'att'; bone.add(m); a.sol.attMesh = m; if (a.sol.setForegrip) a.sol.setForegrip(ids, info);       // [prise] the support hand on a vertical grip
    } catch (e) { console.warn('[engine] attachments', e); }
  }
  function place(a, at) {
    let x = at[0], z = at[1], y = at.length > 2 ? at[2] : nav.levelY(x, z);
    if (mover.blocked(x, y, z, a.body.r, a.body.h)) { const q = nav.nearest(x, z); x = q[0]; z = q[1]; y = q.length > 2 ? q[2] : 0; }
    a.pos.set(x, y, z); a.body.vy = 0; a.body.grounded = true; a.body.ground = null; a.body.stepOff = 0; a.body.stepV = 0; a.vx = a.vz = 0; a.wishX = a.wishZ = 0; a.px = x; a.pz = z;
    a.yaw = a.yawT = faceOpen(x, y, z, Math.atan2(x, z)); a.pitch = 0;
    if (a === player && fall) fall.placed();       // [chute] spawn, respawn, round start, teleport: the next landing never hurts
  }
  /** Spawn facing: toward the map centre unless a wall stands right there, then the most open of 16 directions (nearest to the centre on ties). */
  function faceOpen(x, y, z, yaw) {
    const ey = y + 1.5; if (grid.ray(x, ey, z, -Math.sin(yaw), 0, -Math.cos(yaw), 8) >= 8) return yaw;
    let best = yaw, bs = -1e9;
    for (let k = 0; k < 16; k++) { const a = yaw + k * Math.PI / 8, d = grid.ray(x, ey, z, -Math.sin(a), 0, -Math.cos(a), 30) - Math.abs(wrap(a - yaw)) * 1.5; if (d > bs) { bs = d; best = a; } }
    return wrap(best);
  }
  function spawnsFor(team) { return (team === 0 || team === 1) && teamSp[team].length ? teamSp[team] : world.spawns; }
  function safeSpawn(o) {
    const team = o ? o.team : undefined, list = spawnsFor(team), avoid = o && Array.isArray(o.avoid) && o.avoid.length ? o.avoid : null;
    if (!list.length) return [0, 0];
    let best = list[0], bs = -Infinity;
    for (let i = 0; i < list.length; i++) {
      const s = list[i]; let d = 60;
      if (avoid) for (const q of avoid) { const p = q && q.pos ? q.pos : q; if (!p) continue; const px = Array.isArray(p) ? p[0] : p.x, pz = Array.isArray(p) ? p[1] : p.z; d = Math.min(d, Math.hypot(s[0] - px, s[1] - pz)); }
      for (let k = 0; k < actors.length; k++) { const b = actors[k]; if (!b.alive) continue; const q = Math.hypot(s[0] - b.pos.x, s[1] - b.pos.z); if (q < 2.5) d -= 40; else if (!avoid && (team === undefined || team === null || b.team !== team || b.kind === 'zombie')) d = Math.min(d, q); }
      d += rnd(0, 9); if (d > bs) { bs = d; best = s; }
    }
    if (best.length > 2) return nav.near3(best[0] + rnd(-.8, .8), best[2], best[1] + rnd(-.8, .8)); return nav.nearest(best[0] + rnd(-1.3, 1.3), best[1] + rnd(-1.3, 1.3));
  }
  /** [sabotage] CORRECTIF 2: a team starts GROUPED (Bombe and SABOTAGE). One base per side and map, the same every round: the side's spawn
      point deepest in its half where a whole team fits on open ground; the other side's base out of its sight when the map allows. Around it,
      a tight formation (rings of 2 m): every spot walkable, nobody inside a wall, prop or vehicle, open sky above, in sight of the base and
      on its level, at least 1.6 m from the others. The same on every client (no random). Each spot is [x, z, y]. */
  const START_GAP = 1.6, START_RING = 2.0;
  let startBase = null; const startCache = new Map();       // reset by mapReady
  // roofed: a map with no open sky at its ends (bunker) asks only for headroom (no ceiling below 2.6 m) instead of open sky
  const openSky = (x, y, z, roofed) => (roofed ? grid.ray(x, y + 0.2, z, 0, 1, 0, 2.4) >= 2.4 : grid.ray(x, y + 1.9, z, 0, 1, 0, 40) >= 40);
  function standOk(x, y, z, roofed) {
    if (mover.blocked(x, y, z, 0.45, H_STAND) || !openSky(x, y, z, roofed)) return false;
    const q = nav.near3(x, y + 0.2, z);       // a walkable node right there, on this level
    return Math.hypot(q[0] - x, q[1] - z) <= 0.9 && (q.length < 3 || Math.abs(q[2] - y) <= 0.6);
  }
  function formation(b, n) {
    const out = [[b[0], b[1], b[2]]], cand = [];
    for (let ring = 1; ring <= 4; ring++) { const k = ring * 6; for (let i = 0; i < k; i++) { const an = (i + (ring & 1) * 0.5) / k * Math.PI * 2; cand.push([b[0] + Math.sin(an) * START_RING * ring, b[1] + Math.cos(an) * START_RING * ring]); } }
    for (const c of cand) {
      if (out.length >= n) break;
      const q = nav.near3(c[0], b[2] + 0.2, c[1]), x = q[0], z = q[1], y = q.length > 2 ? q[2] : nav.levelY(x, z);
      if (Math.abs(y - b[2]) > 0.8 || Math.hypot(x - c[0], z - c[1]) > 0.9) continue;
      let near = false; for (const o of out) if ((o[0] - x) * (o[0] - x) + (o[1] - z) * (o[1] - z) < START_GAP * START_GAP) { near = true; break; }
      if (near || !standOk(x, y, z, b[3] === 1) || !grid.los(b[0], b[2] + 1.2, b[1], x, y + 1.2, z)) continue;
      out.push([x, z, y]);
    }
    return out;
  }
  function startBases() {
    if (startBase) return startBase;
    const deep = s => [...spawnsFor(s)].sort((p, q) => (s ? q[splitAx] - p[splitAx] : p[splitAx] - q[splitAx])).map(p => [p[0], p[1], p.length > 2 ? p[2] : nav.levelY(p[0], p[1])]);
    const fit = (s, roofed) => deep(s).map(b => (roofed ? [b[0], b[1], b[2], 1] : b)).filter(b => standOk(b[0], b[2], b[1], roofed) && formation(b, 5).length >= 5);
    const ok = s => { const l = fit(s, false); return l.length ? l : fit(s, true); };
    const c0 = ok(0), c1 = ok(1), d0 = deep(0)[0] || [0, 0, 0], d1 = deep(1)[0] || [0, 0, 0];
    const b0 = c0[0] || d0, hidden = c1.filter(b => !grid.los(b0[0], b0[2] + 1.6, b0[1], b[0], b[2] + 1.6, b[1]));
    startBase = [b0, hidden[0] || c1[0] || d1];
    return startBase;
  }
  function sideSpots(side, n) {
    const key = side + ':' + n; let out = startCache.get(key);
    if (!out) {
      out = formation(startBases()[side ? 1 : 0], n);
      if (out.length < n) {       // more soldiers than the base takes (never seen with 6): the side's spawn points, then rings round them, never two on one spot
        const sp = spawnsFor(side), free = (x, z) => out.every(q => (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z) >= START_GAP * START_GAP);
        for (let ring = 0; ring <= 3 && out.length < n; ring++) for (let k = 0; k < (ring ? 8 : 1) && out.length < n; k++) for (let i = 0; i < sp.length && out.length < n; i++) {
          const s = sp[i], an = (k + (ring & 1) * 0.5) * Math.PI / 4, x = s[0] + Math.sin(an) * 2.2 * ring, z = s[1] + Math.cos(an) * 2.2 * ring;
          const q = s.length > 2 ? nav.near3(x, s[2], z) : nav.nearest(x, z), y = q.length > 2 ? q[2] : nav.levelY(q[0], q[1]);
          if (free(q[0], q[1]) && !mover.blocked(q[0], y, q[1], player.body.r, H_STAND)) out.push([q[0], q[1], y]);
        }
      }
      startCache.set(key, out);
    }
    return out;
  }
  /** [sabotage] Round start: the spot of every living soldier (id -> [x, z, y]). Per team, sorted by id (humans and bots together), the attackers (team att) on side 0.
      Every client gets the same answer, so nobody waits for a remote soldier's first position to see him at his place. */
  function roundSpots(att) {
    const out = new Map();
    for (const tm of [0, 1]) {
      const ids = []; for (const a of actors) if (a.alive && a.kind !== 'zombie' && a.team === tm) ids.push(String(a.id));
      ids.sort(); const sp = sideSpots(tm === att ? 0 : 1, ids.length);
      for (let i = 0; i < ids.length; i++) if (sp[i]) out.set(ids[i], sp[i]);
    }
    return out;
  }
  /** [sabotage] Moves a living soldier (a remote one too) to a spot without starting a new life (round start). pin: a remote soldier stays
      there, whatever position arrives, until a.pin is cleared (the freeze: nobody moves, and a late report of the old place must not show). */
  function putAt(a, at, pin) {
    if (!a || !a.alive || !at) return;
    place(a, at); if (a.sol) a.sol.root.position.copy(a.pos);
    a.pin = pin ? [a.pos.x, a.pos.y, a.pos.z] : null;
  }
  function addActor(a, at) {
    actors.push(a); buildSoldier(a); a.alive = true; a.hp = a.maxHp;
    place(a, at || safeSpawn({ team: a.team })); if (a.sol) { a.sol.root.position.copy(a.pos); solSt.vx = solSt.vz = 0; solSt.yaw = a.yaw; solSt.aimPitch = 0; solSt.grounded = true; solSt.crouch = 0; a.sol.update(0, solSt); a.sol.respawn(); }
    emit('spawn', { actor: a }); return a;
  }
  function removeActor(a) {
    if (!a || a === player) return; const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1);
    if (a.sol) { a.sol.dispose(); a.sol = null; } if (a.tag) { hud.api.marker('_t' + a.id, null); a.tag = null; } a.alive = false; if (specTarget === a) specTarget = null;
  }
  function setTeam(a, team) { if (!a || a.team === team) return; a.team = team ?? null; if (!a.isPlayer && a.kind !== 'zombie') { const dead = !a.alive; buildSoldier(a); if (dead && a.sol) a.sol.setVisible(false); } }
  function setWeapon(a, id) { if (a.weaponId === id || !byId(WEAPONS, id)) return; a.weaponId = id; a.wdef = W(id); if (a.ai && !a.ai.zombie) a.ai.ammo = a.wdef.mag; const dead = !a.alive; buildSoldier(a); if (dead && a.sol) a.sol.setVisible(false); }

  function respawn(a, o) {
    if (!a) return; const delay = (o && o.delay) || 0;
    if (delay > 0) { a.respawnT = delay; a.respawnAt = (o && o.at) || null; return; }
    if (a.isPlayer) { playerLoadout(); invDirty = true; }       // looted gear ends with the life: back to the player's own loadout
    place(a, (o && o.at) || safeSpawn({ team: a.team })); a.pin = null;       // [sabotage] pin: see putAt
    a.kx = a.kz = 0; a.hp = a.maxHp; a.armor = a.isPlayer && E.kit ? Math.min(a.maxArmor, Math.max(0, E.kit.a | 0)) : a.maxArmor; a.alive = true; a.respawnT = -1; a.respawnAt = null; a.crouch = a.crouchT = 0; a.regenT = 0;       // [sabotage] armour only if bought
    if (a.ai) { const ai = a.ai; ai.path = null; ai.target = null; ai.visible = false; ai.repath = 0; ai.stuck = 0; ai.arrived = false; if (!ai.zombie) { ai.ammo = a.wdef.mag; ai.reloadT = 0; ai.coverOn = false; ai.lostT = 9; ai.huntT = 0; ai.refill = true; } else { ai.wind = 0; } }
    if (a.sol) { a.sol.root.position.copy(a.pos); solSt.vx = solSt.vz = 0; solSt.yaw = a.yaw; solSt.aimPitch = 0; solSt.grounded = true; solSt.crouch = 0; a.sol.setVisible(true); showGun(a.sol, true); a.sol.update(0, solSt); a.sol.respawn(); }
    if (a.isPlayer) { P.v.set(0, 0, 0); P.slide = 0; P.slideHop = false; P.reload = 0; P.ads = 0; P.rc = 0; P.kick = 0; P.sprint = false; P.eye = 1.62; a.body.h = H_STAND; P.hintS = -1; hud.hint(null); hud.spectate(null); specTarget = null; specS.on = false; vm.cancelReload(); for (const w of P.ws) { w.ammo = w.def.mag; w.res = w.def.reserve === undefined ? -1 : w.def.reserve; } if (P.gear) { P.gear.n = E.kit ? Math.max(0, E.kit.g | 0) : P.gear.def.mag + (P.gear.def.reserve || 0); P.gear.next = 0; } P.burstN = 0; P.spin = 0; P.shake = 0; P.next = Math.min(P.next, E.time + 0.2); P.yawPrev = a.yaw; P.pitchPrev = 0; }      // [sabotage] E.kit: the F-1 bought. P.next: E.time restarts at 0 with each match, a stale value would block the trigger
    emit('spawn', { actor: a });
  }
  function heal(a, amount) { if (a && a.alive && amount > 0) a.hp = Math.min(a.maxHp, a.hp + amount); }

  function feedback(a, by, amount, head, dx, dz) {
    if (dx === undefined || (dx === 0 && dz === 0)) { if (by) { dx = a.pos.x - by.pos.x; dz = a.pos.z - by.pos.z; } else { dx = 0; dz = 0; } }
    if (a.sol && a.alive) a.sol.hit(dx, dz, head);
    if (a.ai && by) ai.alert(a, by);
    if (a.isPlayer) {
      try { audio.hurt(); } catch { /* optional */ }
      let rel = null; if (by && by !== a) { const vx = by.pos.x - a.pos.x, vz = by.pos.z - a.pos.z, sn = Math.sin(a.yaw), cs = Math.cos(a.yaw); rel = Math.atan2(vx * cs - vz * sn, -vx * sn - vz * cs); }
      hud.hurt(rel); a.regenT = P.cls.regen || 5;
    }
    if (by === player && a !== player) { hud.hitMarker(head); try { audio.hit(head); } catch { /* optional */ } hud.damageNumber(vw / 2 + rnd(-24, 24), vh / 2 - 30, amount, head); }
  }
  function emitDamage(by, a, amount, head) { evDamage.attacker = by; evDamage.victim = a; evDamage.amount = amount; evDamage.head = head; emit('damage', evDamage); }
  function damage(a, amount, o) {
    if (!a || !a.alive || a.ghost || !(amount > 0)) return false;
    const by = (o && o.by) || null, head = !!(o && o.head);
    if (by && by !== a && !rules.friendlyFire && !isEnemy(by, a)) return false;
    if (guard && guard.blocks(a)) return false;       // spawn protection: bullets, blasts, fire, melee, gear, zombies
    if (online && (a.isPlayer || (a.isRemote && a.kind !== 'zombie') || a.netRef)) { if (a.netRef && a.ai && by && by !== a) ai.alert(a, by); emitDamage(by, a, amount, head); return false; }   // the server referees players (and the online bots this client simulates, netRef: bots-sim.js)
    let dm = amount; if (a.armor > 0 && !(o && o.pierce)) { const ab = Math.min(a.armor, dm * 0.6); a.armor -= ab; dm -= ab; }       // [chute] pierce: a fall, the vest takes no part
    a.hp -= dm; if (!a.isPlayer) a.regenT = 6;
    const dir = o && o.dir; feedback(a, by, amount, head, dir ? (dir.x ?? dir[0]) : undefined, dir ? (dir.z ?? dir[1]) : undefined);
    emitDamage(by, a, amount, head);
    if (a.hp <= 0) { if (E.lethal) { let held = false; try { held = E.lethal(a, o); } catch (e) { console.warn('[engine] lethal', e); } if (held) return false; } kill(a, o); return true; }       // E.lethal (zone-squads.js): a mode may down a soldier instead
    return false;
  }
  function kill(a, o) {
    if (!a || !a.alive) return;
    const by = (o && o.by) || null, head = !!(o && o.head), weaponId = (o && o.weaponId) || (by ? by.weaponId : null);
    a.alive = false; a.hp = 0; a.deaths++; if (by && by !== a) by.kills++;
    let dx = 0, dz = 0; const dir = o && o.dir; if (dir) { dx = dir.x ?? dir[0] ?? 0; dz = dir.z ?? dir[1] ?? 0; } else if (by && by !== a) { dx = a.pos.x - by.pos.x; dz = a.pos.z - by.pos.z; }
    if (a.sol) { grid.gather(a.pos.x, a.pos.y + 1, a.pos.z, 3.2, a.cols); a.sol.setColliders(a.cols); a.sol.die(dx, dz, head, o && o.force > 0 ? o.force : weaponId === 'sg' || weaponId === 'sr' ? 2 : by && by.kind === 'zombie' ? 1.3 : 1);
      const bl = isBlastKill(o, weaponId) ? nearBlast(a) : null;
      if (bl) a.sol.blast(bl.x, bl.y, bl.z, bl.r, 1); else if (hitInfo.on && hitInfo.v === a) a.sol.shove(hitInfo.x, hitInfo.y, hitInfo.z, hitInfo.dx, hitInfo.dy, hitInfo.dz, hitInfo.power);
      a.ragT = 0; }
    a.vx = a.vz = 0; a.kx = a.kz = 0; a.wishX = a.wishZ = 0;
    if (a.tag) { hud.api.marker('_t' + a.id, null); a.tag = null; }
    if (a.isPlayer) { P.slide = 0; P.reload = 0; vm.cancelReload(); vm.cancelGrenade(); P.hintS = -1; if (!rules.autoRespawn) hud.hint(null); }
    if (rules.autoRespawn && !(online && (a.isPlayer || a.isRemote || a.netRef))) a.respawnT = rules.respawnDelay;
    if (rules.killFeed !== false && a.kind !== 'zombie') hud.feedKill(by && by !== a ? (by === player ? t('hud.you') : by.name) : '', a === player ? t('hud.you') : a.name, head, by === player, a === player);
    if (by === player && a !== player) { try { audio.kill(); } catch { /* optional */ } hud.api.message(head ? t('hud.headshot') : t('hud.eliminated'), { kind: 'info', dur: 1.1 }); }
    loot.onDeath(a);       // before the event: a mode may end the round or the match from its listener
    if (a.sol && loot.enabled && a.kind === 'soldier') showGun(a.sol, false);       // the weapon is on the ground now, not in the body's hands
    emit('kill', { killer: by, victim: a, weaponId, head });
  }

  /* ---------- physical hits: where a bullet landed, and the last blasts (a body killed by one flies from its centre) ---------- */
  const hitInfo = { on: false, v: null, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, power: 0 }, ragC = { x: 0, y: 0, z: 0 };
  const blasts = []; for (let i = 0; i < 6; i++) blasts.push({ x: 0, y: 0, z: 0, r: 0, t: -99 }); let blastI = 0, rkT = null;
  const shotPower = def => clamp(1.4 + def.dmg * (def.pellets || 1) / 28, 1.6, 6.5);
  const rocketT = f => rkT || (rkT = rocketTable(f));
  function isBlastKill(o, weaponId) { if (o && o.blast) return true; const d = weaponId ? byId(ALL_WEAPONS, weaponId) || GX_BLAST[weaponId] : null; return !!(d && d.proj && d.proj.radius > 0); }
  function nearBlast(a) {
    let best = null;
    for (let i = 0; i < blasts.length; i++) { const b = blasts[i], age = E.time - b.t; if (age < 0 || age > 1.6 || (best && b.t < best.t)) continue; const dx = a.pos.x - b.x, dz = a.pos.z - b.z, rr = b.r + 3; if (dx * dx + dz * dz < rr * rr) best = b; }
    return best;
  }
  /* ---------- shooting ---------- */
  const hbH = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 }, hbB = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
  let hitT = 0, hitHead = false, shotVictim = null, shotDmg = 0, shotHead = false;
  /* [achever] Zone in squads: a downed soldier is drawn on its knees tipped forward (zone-squads.js tilts its root by -0.95 rad), so its torso
     and head lie 0.6 to 1.3 m from the upright box, which only held its legs: shots at the body or the head went past it, a downed enemy could
     hardly be finished. A soldier whose root is tilted is also hit where it is drawn: spheres on its spine bones and its head, in the pose last
     drawn; the box stays (legs, and where the bots aim), all of it body. Only a downed soldier has a tilted root: nothing changes for the others. */
  const LEAN_R = [0.26, 0.26, 0.27, 0.2];       // sol.bones 0..3: pelvis, spine, chest, neck; the head (4): a 0.2 m sphere 7 cm past its bone
  let leanHead = false;
  function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
    const wx = cx - ox, wy = cy - oy, wz = cz - oz, b = wx * dx + wy * dy + wz * dz, c2 = wx * wx + wy * wy + wz * wz - b * b - r * r;
    if (c2 > 0) return Infinity; const h = Math.sqrt(-c2); return b - h >= 0 ? b - h : b + h >= 0 ? 0 : Infinity;
  }
  function rayLean(a, ox, oy, oz, dx, dy, dz) {
    const B = a.sol.bones, rs = a.rScale; B[4].updateWorldMatrix(true, false);       // root, pelvis, spine, chest, neck, head: no allocation
    let t = Infinity; leanHead = false;
    for (let k = 0; k < 4; k++) { const e = B[k].matrixWorld.elements, q = raySphere(ox, oy, oz, dx, dy, dz, e[12], e[13], e[14], LEAN_R[k] * rs); if (q < t) t = q; }
    const n = B[3].matrixWorld.elements, h = B[4].matrixWorld.elements, hx = h[12] - n[12], hy = h[13] - n[13], hz = h[14] - n[14], k = 0.07 / (Math.sqrt(hx * hx + hy * hy + hz * hz) || 1);
    const q = raySphere(ox, oy, oz, dx, dy, dz, h[12] + hx * k, h[13] + hy * k, h[14] + hz * k, 0.2 * rs); if (q < t) { t = q; leanHead = true; }
    return t;
  }
  function hitActors(shooter, ox, oy, oz, dx, dy, dz, tMax) {
    let best = null; hitT = tMax; hitHead = false;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]; if (a === shooter || !a.alive || a.ghost) continue;
      const lean = !!(a.sol && a.sol.bones && a.sol.root.rotation.x !== 0), reach = lean ? 1.85 : 1.2;       // [achever] a downed soldier lies up to 1.5 m from its feet
      const hs = a.hScale, px = a.pos.x - ox, py = a.pos.y + 0.9 * hs - oy, pz = a.pos.z - oz, along = px * dx + py * dy + pz * dz;
      if (along < -reach || along > hitT + reach) continue;
      const cx = px - dx * along, cy = py - dy * along, cz = pz - dz * along; if (cx * cx + cy * cy + cz * cz > (lean ? reach * reach : 1.7 * hs * hs)) continue;
      const ch = a.crouch > 0.5 ? 0.72 : 1, rs = a.rScale, x = a.pos.x, y = a.pos.y, z = a.pos.z, neck = 1.42 * hs * ch, top = 1.82 * hs * ch;
      hbH.x0 = x - 0.2 * rs; hbH.x1 = x + 0.2 * rs; hbH.y0 = y + neck; hbH.y1 = y + top; hbH.z0 = z - 0.2 * rs; hbH.z1 = z + 0.2 * rs;
      hbB.x0 = x - 0.34 * rs; hbB.x1 = x + 0.34 * rs; hbB.y0 = y; hbB.y1 = y + (lean ? top : neck); hbB.z0 = z - 0.34 * rs; hbB.z1 = z + 0.34 * rs;
      const q = lean ? rayLean(a, ox, oy, oz, dx, dy, dz) : grid.rayBox(ox, oy, oz, dx, dy, dz, hbH), w = grid.rayBox(ox, oy, oz, dx, dy, dz, hbB);
      if (q < hitT) { hitT = q; best = a; hitHead = lean ? leanHead : true; }
      if (w < hitT) { hitT = w; best = a; hitHead = false; }
    }
    return best;
  }
  /** One hitscan ray: tracer, impact, whizz. Leaves the victim in shotVictim/shotDmg/shotHead (damage not applied). */
  function shootRay(shooter, ox, oy, oz, dx, dy, dz, def, mul, mx, my, mz, col, op) {
    let tw; try { tw = props.trace(ox, oy, oz, dx, dy, dz, def); } catch (e) { props.T.n = 0; props.T.solid = null; props.T.ground = false; tw = grid.ray(ox, oy, oz, dx, dy, dz, 180); props.T.solid = grid.hit; props.T.ground = grid.ground; }       // through thin walls, doors and glass
    if (def.flame && tw > def.range) { tw = def.range; props.T.solid = null; props.T.ground = false; props.T.n = 0; }       // a flame stops at its reach
    const solid = props.T.solid, ground = props.T.ground;
    const v = hitActors(shooter, ox, oy, oz, dx, dy, dz, tw), tt = v ? hitT : tw, ex = ox + dx * tt, ey = oy + dy * tt, ez = oz + dz * tt;
    try { props.applyShot(ox, oy, oz, dx, dy, dz, def, shooter, tt, mul === 0); } catch (e) { console.warn('[props] shot', e); }
    if (def.flame) { try { fire.jet(mx, my, mz, dx, dy, dz, def.range); } catch (e) { console.warn('[fire] jet', e); } } else fx.tracer(mx, my, mz, ex, ey, ez, col, op);
    shotVictim = v; shotHead = hitHead; shotDmg = 0; hitInfo.x = ex; hitInfo.y = ey; hitInfo.z = ez; hitInfo.dx = dx; hitInfo.dy = dy; hitInfo.dz = dz;
    if (!v) for (let i = 0; i < actors.length; i++) { const c = actors[i]; if (!c.alive && c.sol && c.sol.dead && c.sol.root.visible && c.sol.shot(ox, oy, oz, dx, dy, dz, tt, shotPower(def))) break; }       // a body on the ground takes the bullet too
    if (v) { shotDmg = def.dmg * (tt > def.range ? 0.55 : 1) * (hitHead ? def.hs : 1) * mul * props.kAt(tt); fx.puff(ex, ey, ez, v.kind === 'zombie' ? 0x3d4a16 : 0x8c1f12, 4); }
    else if (tt < 175 && !def.flame) { const s = solid ? solid.surface : ground ? groundSurf : null; if (s) { fx.puff(ex, ey, ez, SURF_COL[s] || 0x9a8a68, s === 'metal' ? 3 : 4, s === 'metal' ? 1.6 : 1); try { audio.impact(s, impactAt(ex, ey, ez)); } catch { /* optional */ } } }
    if (!def.flame && shooter !== player && v !== player && player.alive) {   // near miss
      const cx = camera.position.x - ox, cy = camera.position.y - oy, cz = camera.position.z - oz, al = cx * dx + cy * dy + cz * dz;
      if (al > 2 && al < tt) { const qx = cx - dx * al, qy = cy - dy * al, qz = cz - dz * al; if (qx * qx + qy * qy + qz * qz < 2.6) { try { audio.whizz(impactAt(ox + dx * al, oy + dy * al, oz + dz * al)); } catch { /* optional */ } } }
    }
  }
  const sndPos = { x: 0, y: 0, z: 0 }, sndShot = { x: 0, y: 0, z: 0, own: false, occluded: false }, sndOwn = { own: true }, sndStep = { x: 0, y: 0, z: 0, own: false, run: true }, sndOwnStep = { own: true, run: false };
  const impactAt = (x, y, z) => { sndPos.x = x; sndPos.y = y; sndPos.z = z; return sndPos; };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vF = new THREE.Vector3(), vO = new THREE.Vector3(), dirV = { x: 0, z: 0 };
  const dmgOpt = { by: null, head: false, weaponId: '', dir: dirV };
  function applyShot(shooter, def, dx, dz) { if (!shotVictim) return; dmgOpt.by = shooter; dmgOpt.head = shotHead; dmgOpt.weaponId = def.id; dirV.x = dx; dirV.z = dz; if (def.kind !== 'melee') { hitInfo.on = true; hitInfo.v = shotVictim; hitInfo.power = shotPower(def); } const burnV = def.flame && !(guard && guard.blocks(shotVictim)) ? shotVictim : null; damage(shotVictim, shotDmg, dmgOpt); hitInfo.on = false; hitInfo.v = null; if (burnV) { try { fire.ignite(burnV, shooter, def, !(online && (burnV.isPlayer || burnV.isRemote || burnV.netRef))); } catch (e) { console.warn('[fire] ignite', e); } } }
  function botFire(a, dx, dy, dz, mul) {
    const def = a.wdef, ox = a.pos.x, oy = a.pos.y + (a.crouch > 0.5 ? 1.05 : 1.5), oz = a.pos.z;
    if (a.sol) { a.sol.fire(); a.sol.muzzle(v1); } else v1.set(ox, oy, oz);
    if (def.kind === 'projectile' || def.kind === 'melee') {
      if (def.kind === 'melee') { if (meleeHit(a, ox, oy, oz, dx, dy, dz, def, mul)) applyShot(a, def, dx, dz); }
      else {
        const s = def.proj.speed, fl = def.proj.flight; let ix = 0, iz = 0;
        if (fl) {       // the AI leads with the nominal speed and aims flat: correct it with the real time of flight and drop of the rocket
          const tg = a.ai && a.ai.target, hl = Math.sqrt(dx * dx + dz * dz);
          if (tg && hl > 1e-3) {
            const T = rocketT(fl), hd = Math.max(3, Math.hypot(tg.pos.x - ox, tg.pos.z - oz)), sc = hd / hl, lead = T.tof(hd) - hd / (s * 0.94);
            const px = dx * sc + (tg.vx || 0) * lead, py = dy * sc + T.drop(hd), pz = dz * sc + (tg.vz || 0) * lead, pl = Math.sqrt(px * px + py * py + pz * pz); dx = px / pl; dy = py / pl; dz = pz / pl;
          }
          ix = a.vx * fl.inherit; iz = a.vz * fl.inherit;
        }
        proj.spawn(def, a, ox, oy, oz, dx * s + ix, dy * s, dz * s + iz, mul, false, 0, v1.x, v1.y, v1.z, ix, 0, iz); shotSound(a, def.id);
      }
      if (!def.silent) a.shotT = 1.5; evShot.actor = a; evShot.weaponId = def.id; emit('shot', evShot); return;
    }
    for (let n = 0; n < def.pellets; n++) {
      let x = dx, y = dy, z = dz; if (def.pellets > 1) { x += rnd(-def.spread, def.spread); y += rnd(-def.spread, def.spread); z += rnd(-def.spread, def.spread); const l = Math.sqrt(x * x + y * y + z * z); x /= l; y /= l; z /= l; }
      shootRay(a, ox, oy, oz, x, y, z, def, mul, v1.x, v1.y, v1.z, 0xffb36a, 0.55); applyShot(a, def, x, z);
    }
    a.shotT = 1.5; shotSound(a, def.id); evShot.actor = a; evShot.weaponId = def.id; emit('shot', evShot);
  }
  function shotSound(a, id) {
    const cp = camera.position, d2 = (a.pos.x - cp.x) ** 2 + (a.pos.z - cp.z) ** 2; if (d2 > 110 * 110) return;
    sndShot.x = a.pos.x; sndShot.y = a.pos.y + 1.4; sndShot.z = a.pos.z; sndShot.own = false; sndShot.occluded = !grid.los(cp.x, cp.y, cp.z, a.pos.x, a.pos.y + 1.5, a.pos.z); sndShot.loud = attSup(a, id) ? 0.4 : 1;
    try { gunSound(id, sndShot); } catch { /* optional */ }
  }
  /** Launchers have their own report when audio.js provides one. */
  function gunSound(id, o) { if (id === 'flame') { if (audio.flame) audio.flame(o); return; } if (id === 'rl' && audio.rocketLaunch) audio.rocketLaunch(o); else if (id === 'gl' && audio.thump) audio.thump(o); else audio.shot(id, o); }
  /** Melee: a short forward sweep (5 rays over ±0.4 rad) against the hitboxes, stopped by walls. Leaves the victim in shotVictim/shotDmg; damage is doubled from behind. */
  let meleeBack = false;
  function meleeHit(s, ox, oy, oz, dx, dy, dz, def, mul) {
    const hl = Math.hypot(dx, dz) || 1, rx = -dz / hl, rz = dx / hl, own = s === player;
    let best = null, bt = def.range, wall = def.range, wallS = null, wallG = false;
    for (let i = 0; i < 5; i++) {
      const an = (i === 0 ? 0 : i < 3 ? 0.2 : 0.4) * (i & 1 ? 1 : -1), c = Math.cos(an), sn = Math.sin(an);
      let x = dx * c + rx * sn, y = dy * c, z = dz * c + rz * sn; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
      const tw = grid.ray(ox, oy, oz, x, y, z, def.range); if (i === 0) { wall = tw; wallS = grid.hit; wallG = grid.ground; }
      const v = hitActors(s, ox, oy, oz, x, y, z, tw); if (v && hitT < bt) { best = v; bt = hitT; }
    }
    meleeBack = false; shotVictim = best; shotHead = false; shotDmg = 0;
    try { if (audio.swing) audio.swing(own ? sndOwn : impactAt(ox, oy, oz)); } catch { /* optional */ }
    if (best) {
      const vx = best.pos.x - s.pos.x, vz = best.pos.z - s.pos.z, vl = Math.hypot(vx, vz) || 1;
      meleeBack = (-Math.sin(best.yaw) * vx - Math.cos(best.yaw) * vz) / vl > 0.3;       // the victim is looking away from the attacker
      shotDmg = def.dmg * (meleeBack ? 2 : 1) * mul;
      fx.puff(ox + dx * bt, oy + dy * bt, oz + dz * bt, best.kind === 'zombie' ? 0x3d4a16 : 0x8c1f12, 5);
      try { if (audio.stab) audio.stab(own ? sndOwn : impactAt(best.pos.x, best.pos.y + 1.2, best.pos.z)); } catch { /* optional */ }
    } else if (wall < def.range) {
      const sf = wallS ? wallS.surface : wallG ? groundSurf : null;
      if (sf) { const ex = ox + dx * wall, ey = oy + dy * wall, ez = oz + dz * wall; fx.puff(ex, ey, ez, SURF_COL[sf] || 0x9a8a68, 3); try { audio.impact(sf, impactAt(ex, ey, ez)); } catch { /* optional */ } }
    }
    return best;
  }
  /* ---------- projectiles / explosions (engine-projectiles.js) ---------- */
  const projHit = { t: 0, head: false }, pDir = { x: 0, z: 0 }, pOpt = { by: null, head: false, weaponId: '', dir: pDir, force: 0, blast: false }, evBoom = { x: 0, y: 0, z: 0, radius: 0, by: null, weaponId: null };
  let fxDensity = 1;
  function projDamage(v, amount, by, weaponId, dx, dz, force, head, splash) {
    if (online && by === player && (v.isRemote || v.netRef || v === player)) {       // the server referees players (and the host its zombies): report, never apply
      if (v !== player && !rules.friendlyFire && !isEnemy(player, v)) return false;
      const sg = v !== player && guard ? guard.hitState(v) : 0; if (sg === 2) return false;       // spawn protection: 1 = the server refuses it (no marker), 2 = older server, not reported
      if (net) { try { net.sendHit({ target: v === player ? myId : v.id, damage: amount, head: !!head, weapon: weaponId, splash: !!splash }); } catch (e) { console.warn('[engine] net send', e); } }
      if (v !== player && !sg) hud.hitMarker(!!head);
      return false;
    }
    pOpt.by = by; pOpt.head = !!head; pOpt.weaponId = weaponId; pDir.x = dx; pDir.z = dz; pOpt.force = force; pOpt.blast = !!splash;
    return damage(v, amount, pOpt);
  }
  function knock(a, ix, iy, iz) {
    if (a.isRemote || (a.ai && a.ai.puppet) || (guard && guard.blocks(a))) return;       // spawn protection: no blast push either
    if (a.isPlayer) { P.v.x += ix; P.v.z += iz; P.slide = 0; const n = Math.hypot(P.v.x, P.v.z); if (n > 16) { P.v.x *= 16 / n; P.v.z *= 16 / n; } }
    else { a.kx += ix; a.kz += iz; const n = Math.hypot(a.kx, a.kz); if (n > 12) { a.kx *= 12 / n; a.kz *= 12 / n; } }       // bounded, and kept apart from the walking speed so the AI cannot cancel it at once
    if (iy > 0) { a.body.vy = Math.min(Math.max(a.body.vy, 0) + iy, 9); a.body.grounded = false; a.body.ground = null; }
  }
  const proj = createProjectiles({
    scene, grid, fx, audio, actors, rules, isEnemy, hit: projHit, camPos: camera.position,
    hitActors(owner, ox, oy, oz, dx, dy, dz, tMax) { const v = hitActors(owner, ox, oy, oz, dx, dy, dz, tMax); projHit.t = hitT; projHit.head = hitHead; return v; },
    damage: projDamage, knock, shake: k => { if (k > P.shake) P.shake = k; },
    bodyBlast(a, x, y, z, radius, k) { a.sol.blast(x, y, z, radius, k); a.ragT = 0; },
    surface: s => (s ? s.surface : groundSurf) || groundSurf, density: () => fxDensity,
    onExplode(x, y, z, radius, by, weaponId, pid, visual) {
      { const b = blasts[blastI]; blastI = (blastI + 1) % blasts.length; b.x = x; b.y = y + 0.25; b.z = z; b.r = radius; b.t = E.time; }
      if (online && net && by === player && !visual && pid && net.sendBoom) { try { net.sendBoom({ x, y, z, weapon: weaponId, pid }); } catch (e) { console.warn('[engine] net send', e); } }
      evBoom.x = x; evBoom.y = y; evBoom.z = z; evBoom.radius = radius; evBoom.by = by; evBoom.weaponId = weaponId; emit('explosion', evBoom);
      try { props.onBlast(x, y, z, radius, by, weaponId, visual); } catch (e) { console.warn('[props] blast', e); }
    },
    breakPane(s, owner, dx, dz) { try { return props.breakPane(s, owner, dx, dz); } catch { return false; } },
  });
  const burnOpt = { by: null, head: false, weaponId: 'flame', dir: { x: 0, z: 0 } };
  const fire = createFire({ scene, grid, proj, camPos: camera.position, density: () => fxDensity, burnDamage(a, amount, by, id) { burnOpt.by = by; burnOpt.weaponId = id; damage(a, amount, burnOpt); burnOpt.by = null; } });
  /** Bow: hold to draw, release to loose. The arrow's speed and damage follow the draw. */
  function bowInput(D, w, trigger, now, dt) {
    if (trigger && P.reload <= 0 && w.ammo > 0 && now >= P.next) P.drawK = Math.min(1, (P.drawK || 0) + dt / D.drawT);
    else if (!trigger) { if ((P.drawK || 0) >= 0.18 && w.ammo > 0 && P.reload <= 0) playerFire(now); P.drawK = 0; }
    else if (P.reload > 0 || w.ammo <= 0) { P.drawK = 0; if (w.ammo <= 0 && !P.fired) playerFire(now); }
    if (trigger) P.fired = true; vm.setPull(P.drawK);
  }
  const netHits = [];
  function playerFire(now) {
    const w = wNow(), D = w.def; if (!player.alive || now < P.next) return;
    if (D.kind === 'melee') { playerMelee(now, D); return; }
    if (P.reload > 0) { if (D.id === 'sg' && w.ammo > 0) { vm.cancelReload(); P.reload = 0; } else return; }
    if (w.ammo <= 0) { if (now - P.dryT > 0.45) { P.dryT = now; try { audio.dry(D.id); } catch { /* optional */ } } startReload();
      if (w.res === 0) { const j = P.cur ? 0 : 1, o = P.ws[j]; hud.api.message(t('noAmmo'), { kind: 'bad', dur: 1 }); if (o && (o.ammo > 0 || o.res !== 0)) switchW(j); }       // nothing left to load: draw the other weapon
      return; }
    P.next = now + 60 / D.rpm; w.ammo--; P.sprint = false;
    vm.fire(); try { sndOwn.loud = D.loudK ?? 1; gunSound(D.id, sndOwn); if (D.kind !== 'projectile' && !D.flame) audio.casing(surfaceOf(player.body)); } catch { /* optional */ }
    camera.updateMatrixWorld(); vO.setFromMatrixPosition(camera.matrixWorld); camera.matrixWorld.extractBasis(vR, vU, vF); vF.negate();
    const sp = Math.hypot(P.v.x, P.v.z), base = D.spread * (1 + ((D.hipK ?? 1) - 1) * (1 - P.ads)) * (1 - P.ads * (D.scopeK ?? (D.scope ? 0.995 : 0.72))) * (1 + sp * 0.05) + (player.body.grounded ? 0 : 0.012 * (1 - P.ads)) + (P.crouched ? -D.spread * 0.2 * (1 - P.ads) : 0);
    if (vm.scoped || !vm.group.visible) v2.copy(vO).addScaledVector(vR, 0.05).addScaledVector(vU, -0.08).addScaledVector(vF, 0.6); else vm.muzzle(v2);
    netHits.length = 0; let any = false; const np = D.kind === 'projectile' ? 0 : D.pellets;
    if (!np) playerLaunch(D, base);
    for (let n = 0; n < np; n++) {
      const sx = rnd(-base, base), sy = rnd(-base, base);
      const dx = vF.x + vR.x * sx + vU.x * sy, dy = vF.y + vR.y * sx + vU.y * sy, dz = vF.z + vR.z * sx + vU.z * sy, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      shootRay(player, vO.x, vO.y, vO.z, dx / l, dy / l, dz / l, D, 1, v2.x, v2.y, v2.z, 0xffdf9e, 0.7);
      const v = shotVictim; if (!v) continue;
      if (online && (v.isRemote || v.netRef)) {       // referee: send, show the marker, never apply locally
        if (!rules.friendlyFire && !isEnemy(player, v)) continue;
        const sg = guard ? guard.hitState(v) : 0; if (sg === 2) continue;       // spawn protection: 1 = reported, the server refuses it, no marker; 2 = older server, not reported
        let h = null; for (const q of netHits) if (q.target === v.id && q.head === shotHead) h = q; if (!h) { h = { target: v.id, damage: 0, head: shotHead, weapon: D.id }; netHits.push(h); } h.damage += shotDmg; if (!sg) any = true;
      } else applyShot(player, D, dx / l, dz / l);
    }
    if (online && net && np) { try { net.sendShot({ ox: vO.x, oy: vO.y, oz: vO.z, dx: vF.x, dy: vF.y, dz: vF.z, weapon: D.id }); for (const h of netHits) net.sendHit(h); } catch (e) { console.warn('[engine] net send', e); } if (any) hud.hitMarker(netHits[0].head); }
    const up = D.rec * (1 - P.ads * 0.45) * (P.crouched ? 0.8 : 1); player.pitch = clamp(player.pitch + up, -1.5, 1.5); P.rc += up * 0.8; player.yaw += rnd(-D.rec, D.rec) * 0.35; P.kick = Math.min(1, P.kick + D.rec * 11 + 0.12);
    if (!D.silent) player.shotT = 1.5; evShot.actor = player; evShot.weaponId = D.id; emit('shot', evShot);
  }
  /** Rocket, launcher grenade or bolt: simulated from the eye (so it cannot start behind a wall), drawn from the muzzle. */
  function playerLaunch(D, spread) {
    const pr = D.proj, sx = rnd(-spread, spread), sy = rnd(-spread, spread);
    let dx = vF.x + vR.x * sx + vU.x * sy, dy = vF.y + vR.y * sx + vU.y * sy, dz = vF.z + vR.z * sx + vU.z * sy; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
    const fl = pr.flight; let ix = 0, iy = 0, iz = 0;       // a rocket keeps part of the shooter's own velocity
    if (fl) { ix = P.v.x * fl.inherit; iz = P.v.z * fl.inherit; const h = Math.hypot(ix, iz); if (h > 6) { ix *= 6 / h; iz *= 6 / h; } iy = player.body.grounded ? 0 : clamp(player.body.vy * fl.inherit, -5, 5); }
    const dk = D.drawT ? Math.min(1, P.drawK || 0) : 1, ks = D.drawT ? 0.42 + 0.58 * dk : 1, km = D.drawT ? 0.35 + 0.65 * dk : 1;       // bow: a partial draw is a slower, weaker arrow
    const vx = dx * pr.speed * ks + ix, vy = dy * pr.speed * ks + iy, vz = dz * pr.speed * ks + iz, pid = proj.spawn(D, player, vO.x, vO.y, vO.z, vx, vy, vz, km, false, 0, v2.x, v2.y, v2.z, ix, iy, iz);
    if (online && net && pid) { try { if (fl || D.drawT) net.sendShot({ ox: vO.x, oy: vO.y, oz: vO.z, dx, dy, dz, weapon: D.id, k: 'p', pid, vx, vy, vz }); else net.sendShot({ ox: vO.x, oy: vO.y, oz: vO.z, dx, dy, dz, weapon: D.id, k: 'p', pid }); } catch (e) { console.warn('[engine] net send', e); } }
  }
  function playerMelee(now, D) {
    P.next = now + 60 / D.rpm; P.sprint = false; vm.fire();
    camera.updateMatrixWorld(); vO.setFromMatrixPosition(camera.matrixWorld); camera.matrixWorld.extractBasis(vR, vU, vF); vF.negate();
    const v = meleeHit(player, vO.x, vO.y, vO.z, vF.x, vF.y, vF.z, D, 1), remote = online && v && (v.isRemote || v.netRef), sg = remote && guard ? guard.hitState(v) : 0;       // sg: spawn protection, see playerFire
    if (online && net) { try { net.sendShot({ ox: vO.x, oy: vO.y, oz: vO.z, dx: vF.x, dy: vF.y, dz: vF.z, weapon: D.id, k: 'm' }); if (remote && sg !== 2 && (rules.friendlyFire || isEnemy(player, v))) { net.sendHit({ target: v.id, damage: shotDmg, head: false, weapon: D.id }); if (!sg) hud.hitMarker(false); } } catch (e) { console.warn('[engine] net send', e); } }
    if (v && !remote) applyShot(player, D, vF.x, vF.z);
    P.kick = Math.min(1, P.kick + 0.3); evShot.actor = player; evShot.weaponId = D.id; emit('shot', evShot);
  }
  /** The grenade key: throw the gear item (profile.data.gear) on an arc from the eye, with part of the player's own velocity. */
  function throwGear() {
    const g = P.gear, now = E.time; if (!g || !player.alive || rules.frozen) return;
    if (g.n <= 0) { if (now - P.dryT > 0.45) { P.dryT = now; try { audio.dry(); } catch { /* optional */ } hud.api.message(t('noGear'), { kind: 'bad', dur: 1 }); } return; }
    if (now < g.next || vm.grenadeBusy) return;
    g.next = now + Math.max(60 / g.def.rpm, g.def.reload || 0); P.sprint = false; P.burstN = 0; P.next = Math.max(P.next, now + 0.62);       // the weapon is aside until just after the release
    vm.throwGrenade(hand => releaseGear(g, hand));
  }
  /** The 'throw' moment of the gesture, once per key press. Counted and sent only here: a gesture cancelled by death spends nothing, the grenade falls with the body. */
  function releaseGear(g, hand) {
    if (g !== P.gear || g.n <= 0 || !player.alive || rules.frozen) return;
    const D = g.def, pr = D.proj, now = E.time; g.n--;
    camera.updateMatrixWorld(); vO.setFromMatrixPosition(camera.matrixWorld); camera.matrixWorld.extractBasis(vR, vU, vF); vF.negate();
    let dx = vF.x + vU.x * 0.16, dy = vF.y + vU.y * 0.16, dz = vF.z + vU.z * 0.16; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
    const vx = dx * pr.speed + P.v.x * 0.6, vy = dy * pr.speed + Math.max(0, player.body.vy) * 0.3, vz = dz * pr.speed + P.v.z * 0.6;
    const pid = proj.spawn(D, player, vO.x, vO.y, vO.z, vx, vy, vz, 1, false, 0, hand.x, hand.y, hand.z);       // pin and throw sounds come from the gesture's own stages
    if (online && net && pid) { try { net.sendShot({ ox: vO.x, oy: vO.y, oz: vO.z, dx, dy, dz, weapon: D.id, k: 't', pid, vx, vy, vz }); } catch (e) { console.warn('[engine] net send', e); } }
    P.next = Math.max(P.next, now + 0.3); P.kick = Math.min(1, P.kick + 0.35); evShot.actor = player; evShot.weaponId = D.id; emit('shot', evShot);
  }
  function startReload() {
    const w = wNow(), D = w.def; if (!player.alive || P.reload > 0 || w.ammo >= D.mag) return;
    if (D.kind === 'melee' || w.res === 0) return;
    P.burstN = 0;
    if (D.id === 'sg') { const empty = w.ammo === 0; P.reload = 1; vm.reload(empty ? 3.1 : 1.45, empty); }
    else { P.reload = D.reload; vm.reload(D.reload, w.ammo === 0); }
  }
  vm.onSound = stage => {
    try { audio.reload(stage, player.weaponId); } catch { /* optional */ }
    if (stage === 'shell' && P.ws.length) { const w = wNow(); if (w.def.id === 'sg' && P.reload > 0 && w.ammo < w.def.mag) { w.ammo++; invDirty = true; } }
  };
  function toggleTorch() { if (!player.alive) return; P.torch = !P.torch; try { if (audio.click) audio.click(); else audio.ui(); } catch { /* optional */ } }
  function switchW(i) {
    if (i === P.cur || !player.alive || !P.ws[i]) return;
    try { gear.cancelUse(); } catch { /* optional */ }
    P.cur = i; P.reload = 0; P.burstN = 0; P.spin = 0; vm.cancelReload(); P.next = vm.grenadeBusy ? Math.max(P.next, E.time + 0.32) : E.time + 0.32; P.kick = 0.3; vm.switchTo(wNow().def, P.outfit); player.weaponId = wNow().def.id; player.wdef = wNow().def;
  }
  function playerLoadout(dry) {
    const d = profile.data; P.cls = byId(CLASSES, d.cls) || CLASSES[0]; P.outfit = wornOutfit(byId(OUTFITS, d.outfit) || OUTFITS[0]);
    if (E.kit) { kitLoadout(E.kit, dry); return; }       // [sabotage] a mode that sells the weapons decides what the player carries
    player.maxHp = P.cls.hp; player.maxArmor = P.cls.armor; player.name = d.name || t('hud.you');
    const sec = byId(WEAPONS, d.secondary), secId = rules.playerLoadout && sec && sec.slot === 1 ? sec.id : 'p9', gdef = rules.playerLoadout && (!d.gx || d.gx.L === 'frag' || (online && !(cfg && cfg.net && cfg.net.gxOk))) ? byId(WEAPONS, 'frag') : null;       // the lethal slot (profile.data.gx): the frag keeps its own path, the other items live in engine-gear.js
    const oldSrv = online && !(cfg && cfg.net && cfg.net.xwOk), known = (id, alt) => (oldSrv && EXTRA_IDS.has(id) ? alt : id);       // a server that predates the second wave would strike these ids
    const prim0 = rules.playerLoadout ? W(d.primary) : W(player.weaponId), prim = W(known(prim0.id, prim0.slot === 1 ? 'p9' : 'ar')), sec1 = known(secId, 'p9'), ids = prim.slot === 0 ? [prim.id, sec1] : [prim.slot === 1 ? prim.id : sec1];
    const useAtt = rules.playerLoadout && (!online || !!(cfg && cfg.net && cfg.net.attOk)), att1 = online && !(cfg && cfg.net && cfg.net.att2Ok), defs = ids.map(id => { const b = W(id); try { return useAtt && profile.armed ? profile.armed(b, att1) : b; } catch { return b; } });       // [attach2] att1: a server without the second wave of accessories gets only the ids it knows       // an older server does not know extended magazines: base weapons there
    if (P.ws.length !== ids.length || P.ws.some((w, i) => w.def !== defs[i])) { P.ws = defs.map(d => newSlot(d)); P.cur = 0; }
    if (gdef && gdef.slot === 2 && gdef.proj) { if (!P.gear || P.gear.def !== gdef) P.gear = { def: gdef, n: gdef.mag + (gdef.reserve || 0), next: 0, label: gdef.name.toUpperCase() }; } else P.gear = null;
    if (dry) { player.weaponId = wNow().def.id; player.wdef = wNow().def; return; }      // the loader equips the viewmodels itself, one per slice
    for (let i = P.ws.length - 1; i >= 0; i--) if (i !== P.cur) vm.equip(P.ws[i].def, P.outfit);
    vm.equip(wNow().def, P.outfit); player.weaponId = wNow().def.id; player.wdef = wNow().def;
  }

  /** [sabotage] E.kit = { p: main weapon id or null, s: sidearm id, g: F-1 grenades, a: armour, hp, label }: what the server says this player owns.
      Base soldier (no class perk: same health, no armour but what was bought, normal speed), the knife always, weapons without accessories. */
  const KIT_CLS = Object.freeze({ ...CLASSES[0], hp: 100, armor: 0, spd: 1 });
  function kitLoadout(kit, dry) {
    P.cls = KIT_CLS; player.maxHp = kit.hp > 0 ? kit.hp : 100; player.maxArmor = kit.maxArmor > 0 ? kit.maxArmor : 50; player.name = profile.data.name || t('hud.you');
    const ids = [kit.p, kit.s || 'p9', 'knife'].filter(id => id && byId(WEAPONS, id) && W(id).slot <= 1), old = P.ws;
    if (old.length !== ids.length || old.some((w, i) => w.def.id !== ids[i])) { P.ws = ids.map(id => old.find(w => w.def.id === id) || newSlot(W(id))); P.cur = 0; }
    const fdef = byId(WEAPONS, 'frag');
    if (kit.g > 0 && fdef) { if (!P.gear || P.gear.def !== fdef) P.gear = { def: fdef, n: kit.g | 0, next: 0, label: fdef.name.toUpperCase() }; } else P.gear = null;
    if (dry) { player.weaponId = wNow().def.id; player.wdef = wNow().def; return; }
    for (let i = P.ws.length - 1; i >= 0; i--) if (i !== P.cur) vm.equip(P.ws[i].def, P.outfit);
    vm.equip(wNow().def, P.outfit); player.weaponId = wNow().def.id; player.wdef = wNow().def;
  }
  /** [sabotage] A new kit from the server (a purchase, a weapon picked up, a new round): the hands follow at once while alive. */
  function setKit(kit) {
    const prev = E.kit; E.kit = kit || null;
    if (!kit || !running || !player.alive) return;
    const cur = P.ws[P.cur] ? P.ws[P.cur].def.id : null, before = P.ws.map(w => w.def.id).join();
    kitLoadout(kit, true);
    if (P.gear && prev && prev.g >= 0) P.gear.n = Math.max(0, Math.min(kit.g | 0, P.gear.n + ((kit.g | 0) - (prev.g | 0))));       // one more F-1 bought: one more in hand, the thrown ones stay thrown
    if (kit.a > ((prev && prev.a) | 0)) player.armor = Math.min(player.maxArmor || kit.a, kit.a);       // armour just bought (a later kit never undoes the damage taken)
    if (P.ws.map(w => w.def.id).join() !== before) {       // a new weapon: in hand at once (a new main weapon first), drawn like a pickup
      const i = kit.p && kit.p !== cur && before.indexOf(kit.p) < 0 ? 0 : Math.max(0, P.ws.findIndex(w => w.def.id === cur));
      P.cur = i; P.reload = 0; P.burstN = 0; P.spin = 0; vm.cancelReload(); P.next = Math.max(P.next, E.time + 0.32); vm.equip(wNow().def, P.outfit); player.weaponId = wNow().def.id; player.wdef = wNow().def;
    }
    invDirty = true;
  }

  /* ---------- player ---------- */
  function updatePlayer(dt) {
    const a = player, b = a.body, p = a.pos;
    if (inspecting && (freeCam.on || inspFrozen)) return;       // [admin-live] flying or holding the view: the body waits where it is
    if (!a.alive) {
      P.eye += (0.4 - P.eye) * Math.min(1, dt * 5); P.ads = 0; P.adsOn = false;
      if (a.respawnT >= 0) { a.respawnT -= dt; const s = Math.max(0, Math.ceil(a.respawnT)); if (s !== P.hintS) { P.hintS = s; hud.hint(t('hud.respawnIn', { s })); } if (a.respawnT < 0) respawn(a, { at: a.respawnAt }); }
      return;
    }
    const turn = dt * 2.4 * (1 - P.ads * 0.45);
    if (keyTurn.l) a.yaw += turn; if (keyTurn.r) a.yaw -= turn; if (keyTurn.u) a.pitch = clamp(a.pitch + turn * 0.7, -1.5, 1.5); if (keyTurn.d) a.pitch = clamp(a.pitch - turn * 0.7, -1.5, 1.5);
    // [insp-mouse] no edge turn in the inspector: a free cursor there is for its buttons (owner, 2/12: « ça fait que tourner à droite »)
    if (!locked && mouseIn && !uiHold && !(inspecting && !noLock)) { const ex = (mx0 / vw - 0.5) * 2, ey = (my0 / vh - 0.5) * 2; if (Math.abs(ex) > 0.82) a.yaw -= Math.sign(ex) * (Math.abs(ex) - 0.82) / 0.18 * dt * 2.6; if (Math.abs(ey) > 0.82) a.pitch = clamp(a.pitch - Math.sign(ey) * (Math.abs(ey) - 0.82) / 0.18 * dt * 1.5, -1.5, 1.5); }       // [sabotage] uiHold: no edge turn under the buy screen
    const frozen = rules.frozen || admFrozen, D = wNow().def;
    const kf = (held.forward ? 1 : 0) - (held.back ? 1 : 0), ks = (held.right ? 1 : 0) - (held.left ? 1 : 0), stick = !kf && !ks && (inAxis.f !== 0 || inAxis.s !== 0);
    const fw = frozen ? 0 : stick ? inAxis.f : kf, st = frozen ? 0 : stick ? inAxis.s : ks, sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
    let wx = -sn * fw + cs * st, wz = -cs * fw - sn * st; const wl = Math.hypot(wx, wz); if (wl > (stick ? 1 : 0)) { wx /= wl; wz /= wl; }       // keys: unit direction as before; a stick keeps its tilt (never above full speed)
    const wantLow = P.slide > 0 || (held.crouch && !frozen);
    if (wantLow) b.h = H_LOW; else if (b.h < H_STAND && !mover.blocked(p.x, p.y, p.z, b.r, H_STAND)) b.h = H_STAND;
    P.crouched = b.h < 1.5 && P.slide <= 0; a.crouch = b.h < 1.5 ? 1 : 0;
    if (held.sprint && fw > 0 && !P.crouched && P.ads < 0.05 && !held.fire && !frozen) P.sprint = true;       // [sprint-maj] Maj held then Z (or held through a turn, a reload): the sprint starts or comes back; a tap still toggles it (onPress)
    if (fw <= 0 || P.crouched || P.ads > 0.4) P.sprint = false;
    P.sprinting = P.sprint && b.grounded && P.slide <= 0;
    const wantAds = P.aim && !frozen && !(P.reload > 0 && D.id !== 'sg') && !P.sprinting && !vm.grenadeBusy;
    if (wantAds && !P.adsOn && D.kind !== 'melee' && D.kind !== 'thrown') { try { if (audio.aim) audio.aim(); } catch { /* optional */ } }       // once per move into the sights
    P.adsOn = wantAds;
    P.ads += ((wantAds ? 1 : 0) - P.ads) * (1 - Math.exp(-dt * 15.94 / (D.aimK ?? 1)));       // same speed as before at 60 fps, now the same at any frame rate
    // [mouvement] the sprint builds up over ~0.35 s and drops at once; it is not lost in the air (a sprint jump lands at sprint speed)
    const sprintOn = P.sprint && P.slide <= 0 && !P.crouched;
    P.sprintK = (P.sprintK || 0) + ((sprintOn ? 1 : 0) - (P.sprintK || 0)) * (1 - Math.exp(-(sprintOn ? FEEL.sprintUp : FEEL.sprintDown) * dt));
    const max = (P.gxSpeed || 1) * RUN * P.cls.spd * D.mob * (1 - P.ads * 0.48) * (P.crouched ? 0.5 : 1) * (P.sprinting ? 1 + (SPRINT - 1) * P.sprintK : 1), sp = Math.hypot(P.v.x, P.v.z);
    P.slideCd -= dt;
    // [maj-espace] the slide's push (x1.3) is earned on the ground: right after a slide jump (P.slideHop) a slide gives none and keeps at most the run / sprint
    // speed, until the player has been on its feet for 0.3 s. Holding slide + jump used to stack the push on every landing: 14.8 m/s against 9.3 sprinting (owner, 3/12).
    if (held.slide && !frozen && b.grounded && P.slide <= 0 && P.slideCd <= 0 && sp > 4.2) { P.slide = P.cls.id === 'eclaireur' ? 0.85 : 0.68; P.slideCd = 0.28; P.slidePush = !P.slideHop; const k = (P.slidePush ? Math.min(sp * 1.3, 14.5 * P.cls.spd) : Math.min(sp, max)) / sp; P.v.x *= k; P.v.z *= k; b.h = H_LOW; try { audio.slide(surfaceOf(b)); } catch { /* optional */ } }
    const mv = P.mv || (P.mv = { x: 0, z: 0 });       // [mouvement] this frame's horizontal move: the integral of the speed over the frame (same path at 30, 60, 144 fps)
    if (b.grounded) {
      if (P.slide > 0) { P.slide -= dt; const k = Math.exp(-1.25 * dt), x0 = P.v.x, z0 = P.v.z; P.v.x = P.v.x * k + wx * 2.6 * dt; P.v.z = P.v.z * k + wz * 2.6 * dt; mv.x = (x0 + P.v.x) * 0.5 * dt; mv.z = (z0 + P.v.z) * 0.5 * dt; if (sp < 3.2) P.slide = 0; }
      else groundStep(P.v, wx * max, wz * max, dt, mv);       // capped acceleration then a quick finish; firmer braking and reversals
    } else airStep(P.v, wx, wz, Math.max(max, sp), dt, mv);       // air control as before (17 m/s², never above the take-off speed)
    let jumped = false;
    const wantJump = held.jump || P.jumpBuf > 0;      // a tap shorter than one frame still counts
    P.jumpBuf = Math.max(0, (P.jumpBuf || 0) - dt);
    if (wantJump && !frozen && b.grounded) {
      P.jumpBuf = 0;
      b.vy = JUMP_V; b.grounded = false; jumped = true; try { audio.jump(); } catch { /* optional */ }
      if (P.slide > 0) { P.slide = 0; P.slideHop = true; if (P.slidePush) { const n = Math.hypot(P.v.x, P.v.z), k = Math.min(n * 1.03, 15.5 * P.cls.spd) / Math.max(n, 0.01); P.v.x *= k; P.v.z *= k; mv.x *= k; mv.z *= k; } }       // [maj-espace] the x1.03 only out of a pushed slide
    }
    const was = b.grounded || jumped, preVy = b.vy, fy = fallStep(b.vy, GRAV, dt, P.fy || (P.fy = [0, 0]));       // [mouvement] exact arc: the same jump height at any frame rate (was 1.29 m at 30 fps, 1.40 m at 144)
    b.vy = fy[1]; const px = p.x, pz = p.z;
    mover.move(b, mv.x, fy[0], mv.z, jumped);
    if (dt > 0) { const ax = (p.x - px) / dt, az = (p.z - pz) / dt; if (Math.abs(p.x - px) < Math.abs(mv.x) * 0.5) P.v.x = ax * P.v.x > 0 ? ax : 0; if (Math.abs(p.z - pz) < Math.abs(mv.z) * 0.5) P.v.z = az * P.v.z > 0 ? az : 0; a.vx = ax; a.vz = az; }       // a wall removes the speed going into it, the rest slides along
    if (!(p.x === p.x && p.y === p.y && p.z === p.z) || p.y < -20) { const q = nav.nearest(0, 0); p.set(q[0], q[2] || 0, q[1]); P.v.set(0, 0, 0); b.vy = 0; }
    if (b.grounded && !was) { if (preVy < -6) { try { audio.land(surfaceOf(b)); } catch { /* optional */ } P.bob = 0; } P.impact = impactOf(-preVy); if (!held.slide) P.slide = 0; }       // [mouvement] landing strength from the touch-down speed (a stair step gives none)
    if (fall) { try { fall.step(dt, b, p, frozen || inspecting || watching); } catch (e) { fall = null; console.warn('[chute] fall damage off', e); } }       // [chute] after the move: height really fallen, no damage in a freeze, the inspector or as spectator
    P.runT = b.grounded && P.slide <= 0 ? (P.runT || 0) + dt : 0; if (P.runT >= 0.3) P.slideHop = false;       // [maj-espace] on its feet for 0.3 s: the next slide pushes again
    P.eye = camFx.eyeStep(P.eye, P.slide > 0 ? 0.92 : b.h < 1.5 ? 1.05 : 1.62, dt);       // [mouvement] crouch / slide / stand: critically damped, no jerk at the start
    settleStep(b, dt);
    { // one head dip per footfall, driven by the distance really covered: no bobbing or footsteps while pushing against a wall
      const gs = Math.min(sp, Math.hypot(a.vx, a.vz)), on = b.grounded && P.slide <= 0 && gs > 0.5;
      if (on) { if ((P.bobA || 0) < 0.02) P.bob = Math.PI; P.bob += gs * dt / (2.15 + 0.35 * (P.sprinting ? P.sprintK : 0)) * Math.PI * 2; if (P.bob >= Math.PI * 2) { P.bob -= Math.PI * 2; P.bobPar = !P.bobPar; sndOwnStep.run = sp > 6; sndOwnStep.vol = P.crouched ? 0.45 : P.sprinting ? 1.2 : 1; try { audio.step(surfaceOf(b), sndOwnStep); } catch { /* optional */ } } }       // crouched: soft, not silent; [mouvement] bobPar: left / right foot, for the head sway
      P.bobA = (P.bobA || 0) + ((on ? clamp(gs / 4.7, 0.35, 1) : 0) - (P.bobA || 0)) * (1 - Math.exp(-10 * dt));
    }
    if (rules.regen && !online && a.hp < a.maxHp) { a.regenT -= dt; if (a.regenT <= 0) a.hp = Math.min(a.maxHp, a.hp + dt * (P.cls.regen ? 34 : 17)); }
  }
  function updateWeapons(dt) {
    const a = player; if (!a.alive) return;
    if (a.weaponId !== wNow().def.id) { const i = P.ws.findIndex(w => w.def.id === a.weaponId); if (i >= 0) switchW(i); else if (byId(WEAPONS, a.weaponId)) { const d = W(a.weaponId); P.ws[d.slot === 0 ? 0 : P.ws.length - 1] = newSlot(d); P.cur = d.slot === 0 ? 0 : P.ws.length - 1; P.reload = 0; vm.cancelReload(); vm.equip(d, P.outfit); a.wdef = d; } else a.weaponId = wNow().def.id; }
    const w = wNow(), D = w.def, now = E.time;
    if (P.reload > 0) {
      if (D.id === 'sg') { if (!vm.reloading) { if (w.ammo < D.mag) vm.reload(1.45, false); else P.reload = 0; } }
      else { P.reload -= dt; if (P.reload <= 0) { P.reload = 0; invDirty = true; if (w.res >= 0) { const n = Math.min(D.mag - w.ammo, w.res); w.ammo += n; w.res -= n; } else w.ammo = D.mag; } }
    }
    const fire = held.fire && !rules.frozen && !admFrozen && !inspecting;       // [admin-live] the inspector never fires
    if (vm.setAmmo && P.reload <= 0) vm.setAmmo(w.ammo);       // rocket / bolt shown to match the magazine (respawn or resupply right after a shot)
    if (D.spin) { const want = (fire || (P.aim && !rules.frozen)) && P.reload <= 0 && w.ammo > 0; P.spin = clamp(P.spin + (want ? dt / D.spin : -dt / (D.spin * 1.5)), 0, 1); if (vm.spin) vm.spin(P.spin, dt); }       // barrels must be up to speed before the first round
    else if (P.spin > 0) { P.spin = 0; if (vm.spin) vm.spin(0, dt); }
    if (!D.drawT && P.drawK) P.drawK = 0;
    if (D.drawT) bowInput(D, w, fire, now, dt);
    else if (D.burst) {       // one pull = D.burst rounds at the weapon's rate, then a pause
      if (fire && !P.fired && P.burstN <= 0 && now >= P.next && P.reload <= 0) P.burstN = D.burst;
      if (P.burstN > 0 && now >= P.next) { const before = w.ammo; playerFire(now); if (w.ammo < before) { if (--P.burstN <= 0) P.next = now + D.burstGap; } else P.burstN = 0; }
      if (fire) P.fired = true;
    } else if (fire && (D.auto || !P.fired) && (!D.spin || P.spin >= 1 || w.ammo <= 0)) { playerFire(now); P.fired = true; }       // an empty rotary gun cannot spin up: the pull still clicks and reloads
    if (!held.fire) P.fired = false;
    if (D.kind === 'projectile' && w.ammo <= 0 && P.reload <= 0 && w.res !== 0 && now > P.next - 60 / D.rpm + 0.4) startReload();       // launchers reload on their own
    if (P.rc > 0 && now > P.next + 0.09) { const e = Math.min(1, (now - P.next - 0.09) / 0.07), w = e * e * (3 - 2 * e), nr = Math.max(0, (P.rc + 0.0375) * Math.exp(-8 * w * dt) - 0.0375), back = P.rc - nr; P.rc = nr; a.pitch -= back; }       // [mouvement] same law (0.3 rad/s + 8 /s), solved exactly per frame, easing in over 70 ms instead of starting at full speed
  }
  const fitFov = f => { const asp = camera.aspect, ref = 16 / 9; if (asp >= ref) return f; return Math.min(128, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(f) / 2) * ref / asp))); };
  const vmSt = { ads: 0, speed: 0, grounded: true, sliding: false, yawDelta: 0, pitchDelta: 0, blocked: 0, dead: false, gait: 0, gaitA: 0, side: 0, vy: 0, fx: 1, impact: -1 };
  let baseFov = 84, reduced = false;
  // [mouvement] camera effects (player-feel.js): head bob and sway on the footfalls, strafe / slide roll, landing dip by fall speed, sprint FOV.
  // Position, roll and FOV only: pitch and yaw stay the player's, so the aim point never moves. fxK: Settings > Gameplay > camera effects (0 / 0.5 / 1), 0 with reduced motion.
  const camFx = createCamFx(), camIn = { k: 1, ads: 0, crouched: false, sliding: false, sprintK: 0, bobA: 0, phase: 0, parity: 0, side: 0, impact: 0 };
  let fxK = 1;
  const readFx = () => { fxK = fxLevel(settings.get('gameplay.cameraFx'), !!settings.get('gameplay.reducedMotion')); };
  readFx(); settings.on('change', path => { if (path === 'gameplay.cameraFx' || path === 'gameplay.reducedMotion') readFx(); });
  function updateCamera(dt) {
    const a = player, b = a.body, p = a.pos, D = wNow().def, sp = Math.hypot(P.v.x, P.v.z);
    if (inspecting && (freeCam.on || inspFrozen)) { if (!inspFrozen) freeCamStep(dt); vm.group.visible = false; return; }       // [admin-live] the inspector flies (or holds its view)
    if (!a.alive && !rules.autoRespawn && a.respawnT < 0) { spectateCam(dt); return; }
    const cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), side = P.v.x * cy - P.v.z * sy;       // speed along the view's right
    camIn.k = fxK; camIn.ads = P.ads; camIn.crouched = P.crouched; camIn.sliding = P.slide > 0; camIn.sprintK = (P.sprintK || 0) * clamp((sp - 3) / 4.5, 0, 1); camIn.bobA = P.bobA || 0; camIn.phase = P.bob; camIn.parity = P.bobPar ? 1 : 0; camIn.side = side; camIn.impact = P.impact || 0;
    const fx = camFx.step(dt, camIn);
    camera.position.set(p.x + cy * fx.x, p.y + P.eye - b.stepOff + fx.y, p.z - sy * fx.x);
    camera.rotation.set(a.pitch, a.yaw, fx.roll, 'YXZ');
    if (P.shake > 0.003) { if (fxK > 0) { const s = P.shake * fxK; camera.rotation.x += rnd(-0.028, 0.028) * s; camera.rotation.y += rnd(-0.028, 0.028) * s; camera.rotation.z += rnd(-0.05, 0.05) * s; camera.position.y += rnd(-0.04, 0.04) * s; } P.shake *= Math.exp(-6.5 * dt); } else P.shake = 0;       // blast shake: scaled by the setting
    const fov = baseFov + (D.fov / 84 * baseFov - baseFov) * P.ads + fx.fov, fit = fitFov(fov);       // fx.fov: +4.5 deg eased in at a sprint, +6 in a slide (was +1.2 / +5.9 from the raw speed)
    if (Math.abs(camera.fov - fit) > 0.05) { camera.fov = fit; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    P.kick = Math.max(0, P.kick - dt * 6.5);
    { const want = P.torch && a.alive ? 1 : 0; if (P.torchK !== want) { P.torchK = want > P.torchK ? Math.min(1, P.torchK + dt * 9) : Math.max(0, P.torchK - dt * 9); torch.intensity = TORCH_I * P.torchK * P.torchK; } if (P.torchK > 0) torch.position.z = -0.12 - 0.63 * (1 - P.vmBlock); }
    camera.getWorldDirection(v1); const wallT = a.alive ? grid.ray(camera.position.x, camera.position.y, camera.position.z, v1.x, v1.y, v1.z, 1.15) : 1.15;
    P.vmBlock += (clamp((1.15 - wallT) / 0.75, 0, 1) - P.vmBlock) * Math.min(1, dt * 14);
    // Flashlight on a near wall: the beam is a point-like spot (I / d^1.25), so a wall at 0.6 m got ~25x the light of one at 10 m and clipped to white. Cap the illuminance at what a wall 10 m away gets; the reach beyond 10 m is untouched. One extra grid ray, only while the lamp is on.
    if (P.torchK > 0) { const wl = grid.ray(camera.position.x, camera.position.y, camera.position.z, v1.x, v1.y, v1.z, 14.8) + torch.position.z; const nk = wl >= 14 ? 1 : Math.pow(Math.max(0.15, wl) / 14, 1.25);   /* [restes] the spot on a near wall stays a third dimmer (14 m reference, was 10): no more blown-out white disc (8e capture, Bunker) */ torchN += (nk - torchN) * Math.min(1, dt * 14); torch.intensity = TORCH_I * P.torchK * P.torchK * torchN; }
    vmSt.ads = P.ads; vmSt.speed = sp; vmSt.grounded = b.grounded; vmSt.sliding = P.slide > 0; vmSt.yawDelta = wrap(a.yaw - P.yawPrev); vmSt.pitchDelta = a.pitch - P.pitchPrev; vmSt.blocked = P.vmBlock; vmSt.dead = !a.alive;
    vmSt.gait = fx.gait; vmSt.gaitA = fx.gaitA; vmSt.side = side; vmSt.vy = b.vy; vmSt.fx = fxK; vmSt.impact = P.impact || 0;       // [mouvement] the weapon steps with the camera, lags behind strafes and jumps
    P.yawPrev = a.yaw; P.pitchPrev = a.pitch;
    vm.update(dt, vmSt); hud.scope(vm.scoped && a.alive, vm.scopeKind); if (dt > 0) P.impact = 0;
    if (inspecting) vm.group.visible = false;       // [admin-live] no weapon in front of the inspector's eye       // [attach2] scopeKind: the reticle of the mounted optic
  }
  function spectateCam(dt) {
    if (watching && freeCam.on) { freeCamStep(dt); return; }
    if (!specTarget || !specTarget.alive) nextSpectate();
    vm.group.visible = false; hud.scope(false);
    const s = specTarget, a = player;
    const tx = s ? s.pos.x : a.pos.x, ty = (s ? s.pos.y : a.pos.y) + 1.55, tz = s ? s.pos.z : a.pos.z;
    // [spectateur] the camera follows a smoothed point instead of the body itself: a bot's sharp turns, strafes, steps and jumps no longer
    // jerk the view (player, 30/11). Snaps on the first frame and after a jump of more than 8 m (respawn, teleport); glides to a new target.
    const S = specS;
    if (!S.on || Math.hypot(tx - S.x, ty - S.y, tz - S.z) > 8) { S.on = true; S.x = tx; S.y = ty; S.z = tz; S.d = specDist; S.of = s; S.sw = 0; }
    else {
      if (S.of !== s) { S.of = s; S.sw = 0.5; }
      S.sw = Math.max(0, S.sw - dt);
      const kh = 1 - Math.exp(-(S.sw > 0 ? 4 : 8) * dt), kv = 1 - Math.exp(-5 * dt);       // about 0.12 s behind on the ground, 0.2 s in height (stairs, landings)
      S.x += (tx - S.x) * kh; S.z += (tz - S.z) * kh; S.y += (ty - S.y) * kv;
    }
    const cp = Math.cos(a.pitch), dx = Math.sin(a.yaw) * cp, dy = -Math.sin(a.pitch) + 0.25, dz = Math.cos(a.yaw) * cp, l = Math.hypot(dx, dy, dz);
    const want = Math.min(specDist, Math.max(0.5, grid.ray(S.x, S.y, S.z, dx / l, dy / l, dz / l, specDist) - 0.25));
    S.d = want < S.d ? want : S.d + (want - S.d) * (1 - Math.exp(-3 * dt));       // a wall pulls the camera in at once (never through it), it eases back out
    const d = S.d;
    camera.position.set(S.x + dx / l * d, S.y + dy / l * d, S.z + dz / l * d); camera.lookAt(S.x, S.y, S.z);
    const fit = fitFov(baseFov - 10); if (Math.abs(camera.fov - fit) > 0.05) { camera.fov = fit; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
  function nextSpectate(dir) {
    if (watching && freeCam.on) specFree(false);
    let first = null, pick = null, after = false, last = null, prev = null;
    for (const b of actors) { if (b === player || !b.alive || b.kind === 'zombie') continue; if (player.team !== null && b.team !== player.team) continue; if (!first) first = b; if (after && !pick) pick = b; if (b === specTarget) { after = true; prev = last; } last = b; }
    if (!first) for (const b of actors) { if (b !== player && b.alive) { first = b; break; } }
    specTarget = dir === -1 ? prev || last || first : pick || first; specLine();
  }
  /** [admin-live] The spectator line: the admin's invisible view, or the dead player's. */
  function specLine() {
    if (watching) { hud.spectate(t('admWatch') + '  ·  ' + (freeCam.on ? t('admFree') : specTarget ? specTarget.name : t('waiting')) + '  ·  ' + t('admKeys')); return; }
    hud.spectate(specTarget ? t('spectating', { name: specTarget.name }) + '  ·  ' + t('specNext') : t('waiting'));
  }
  /** [admin-live] Free camera of the spectator: mouse to look, move keys to fly (jump up, crouch down, sprint faster); it goes through walls. */
  function specFree(on) {
    on = !!on && (watching || inspecting);
    if (inspecting && !on && freeCam.on) { const q = player.pos; place(player, [camera.position.x, camera.position.z, Math.max(nav.levelY(camera.position.x, camera.position.z), camera.position.y - P.eye)]); P.v.set(0, 0, 0); }       // [admin-live] back to walking where the camera is
    if (on && !freeCam.on) { freeCam.x = camera.position.x; freeCam.y = camera.position.y; freeCam.z = camera.position.z; camera.getWorldDirection(v1); player.yaw = Math.atan2(-v1.x, -v1.z); player.pitch = clamp(Math.asin(clamp(v1.y, -1, 1)), -1.5, 1.5); }
    freeCam.on = on; specS.on = false; specLine();
  }
  function freeCamStep(dt) {
    const a = player, kf = (held.forward ? 1 : 0) - (held.back ? 1 : 0), ks = (held.right ? 1 : 0) - (held.left ? 1 : 0), ku = (held.jump ? 1 : 0) - (held.crouch ? 1 : 0);
    const f = kf || inAxis.f, sd = ks || inAxis.s, sp = freeCam.speed * (held.sprint || held.slide ? 2.6 : 1) * dt, cp = Math.cos(a.pitch), sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
    freeCam.x += (-sn * cp * f + cs * sd) * sp; freeCam.z += (-cs * cp * f - sn * sd) * sp; freeCam.y = clamp(freeCam.y + (Math.sin(a.pitch) * f + ku) * sp, -50, 400);
    vm.group.visible = false; hud.scope(false);
    camera.position.set(freeCam.x, freeCam.y, freeCam.z); camera.rotation.set(a.pitch, a.yaw, 0, 'YXZ');
    const fit = fitFov(baseFov); if (Math.abs(camera.fov - fit) > 0.05) { camera.fov = fit; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
  /** [admin-live] An order of the server to this page (net 'adm'): pause, freeze, teleport, notices. Never from another page: the server writes them. */
  function onAdm(m) {
    if (!m || typeof m.op !== 'string') return;
    if (m.op === 'pause') { setAdmPause(m.on === 1 ? { reason: typeof m.reason === 'string' ? m.reason : '' } : null); return; }
    if (m.op === 'watch_end') { if (watching && running) { emit('watchEnd', { why: m.why || '' }); E.quit(); } return; }
    if (!running || watching) return;
    if (m.op === 'freeze') { admFrozen = m.on === 1; for (const k of ['forward', 'back', 'left', 'right', 'fire', 'jump']) held[k] = false; P.v.set(0, 0, 0); hud.adminFrozen(admFrozen); if (admFrozen) hud.api.message(t('admFrozenMsg'), { kind: 'bad', dur: 2.6 }); return; }
    if (m.op === 'tp' && [m.x, m.y, m.z].every(v => typeof v === 'number' && Number.isFinite(v))) { if (player.alive) { place(player, [m.x, m.z, m.y]); P.v.set(0, 0, 0); P.slide = 0; netT = 1; } return; }
    if (m.op === 'note') { const k = { kill: 'admKill', respawn: 'admRespawn', spec: 'admSpec', team: 'admTeam', mute: 'admMute', unmute: 'admUnmute', tp: 'admTp' }[m.k]; if (k) hud.api.message(t(k), { kind: m.k === 'kill' || m.k === 'spec' || m.k === 'mute' ? 'bad' : 'info', dur: 3 }); }
  }
  let admMenu = false;       // [admin-live] the pause menu was opened by the admin pause (closed again on resume)
  function setAdmPause(v) {
    const was = !!admPause; admPause = v;
    if (v) { for (const k in held) held[k] = false; P.aim = false; if (!watching && document.pointerLockElement === canvas) document.exitPointerLock(); }
    hud.adminPause(v ? v.reason : null, !!v);
    // A player can always leave an admin-paused match: the pause menu stays open under the notice (QUITTER LA PARTIE, no REPRENDRE) until the resume.
    if (v && !watching && running && !loading && !isPaused()) { admMenu = true; setPause(true); }
    else if (!v && was && admMenu) { admMenu = false; admPause = null; setPause(false); }
    if (!v) admMenu = false;
    if (!v && was) last = performance.now();
    emit('adminPause', !!v);
  }

  /* ---------- AI / actor simulation ---------- */
  const solSt = { vx: 0, vz: 0, yaw: 0, aimPitch: 0, grounded: true, crouch: 0, y: NaN };       // y: physical height, only set for the walking update
  function groundAt(x, y, z) { return grid.floorAt(x, y, z, 0.4); }
  /** A remote player has no physics here: airborne when clearly above the floor under its body, or leaving a low height fast. */
  function remoteGrounded(a, dt) {
    const p = a.pos, r = a.body.r; let f = grid.floorAt(p.x, p.y, p.z, 0.06);
    for (let i = 0; i < 4; i++) { const h = grid.floorAt(p.x + (i & 1 ? r : -r), p.y, p.z + (i & 2 ? r : -r), 0.06); if (h > f) f = h; }
    const up = p.y - f, vy = dt > 0 && a.ry !== undefined ? (p.y - a.ry) / dt : 0; a.ry = p.y;
    return up < 0.12 || (up < 0.42 && Math.abs(vy) < 3.6);
  }
  /** Bots swap between their primary and their sidearm (the soldier model is rebuilt with the new weapon) and throw grenades. */
  function botWeapon(a, id) { if (a.weaponId === id || !byId(WEAPONS, id)) return; setWeapon(a, id); a.speed = 4.7 * a.wdef.mob; }
  function botThrow(a, def, dx, dy, dz, mul) {
    const ox = a.pos.x, oy = a.pos.y + (a.crouch > 0.5 ? 1.05 : 1.5), oz = a.pos.z, s = def.proj.speed;
    proj.spawn(def, a, ox, oy, oz, dx * s, dy * s, dz * s, mul, false, 0);
    try { if (audio.throw) audio.throw(impactAt(ox, oy, oz)); } catch { /* optional */ }
    if (guard) guard.act(a, 'throw');       // a throw ends the spawn protection
  }
  const ai = createAI({ E: null, grid, nav, budget, stats, botFire, weapons: WEAPONS, gear: WEAPONS.find(w => w.slot === 2 && w.proj) || null, fullLoadout: WEAPONS.some(w => w.slot === 2), setWeapon: botWeapon, botThrow, threat: a => proj.threat(a) || gear.threat(a), smoke: (ax, ay, az, bx, by, bz) => gear.smokeBlocks(ax, ay, az, bx, by, bz), botGear: (a, dt) => { try { gear.botTick(a, dt); } catch (e) { console.warn('[gear] bot', e); } }, botReload: (a, d) => { if (a.sol) a.sol.reload(d); }, zombieSwing: a => { if (a.sol) a.sol.fire(); }, melee: (z, tg, dmg) => { dmgOpt.by = z; dmgOpt.head = false; dmgOpt.weaponId = 'zombie'; dirV.x = tg.pos.x - z.pos.x; dirV.z = tg.pos.z - z.pos.z; damage(tg, dmg, dmgOpt); } });
  /* ---------- loot (engine-loot.js): drops on death, walk-over pickups, the interact key ---------- */
  let invDirty = false, invT = 0;
  function sendInv() {
    if (!online || !net || !net.sendInv || !player.alive || !P.ws.length) return;
    invDirty = false; invT = 0;
    syncAtt();
    try { net.sendInv(P.ws.map(w => (w.def.att ? { id: w.def.id, a: Math.max(0, w.ammo | 0), r: w.res, att: w.def.att } : { id: w.def.id, a: Math.max(0, w.ammo | 0), r: w.res })), P.gear ? { id: P.gear.def.id, n: P.gear.n } : null); } catch (e) { console.warn('[engine] net send', e); }
  }
  /** Tells the room what is mounted on the weapons carried; sent only when it changes. */
  let attSent = '';
  function syncAtt() {
    if (!online || !net || !net.sendAtt || !net.attOk || !P.ws.length) return;
    let key = ''; for (const w of P.ws) key += w.def.id + ':' + (w.def.attKey || '') + ';';
    if (key === attSent) return; attSent = key;
    const map = {}; for (const w of P.ws) map[w.def.id] = w.def.att || [];
    try { net.sendAtt(map); } catch (e) { console.warn('[engine] net send', e); }
  }
  /* laser: the real ray from the eye, stopped by the world or a player; the beam is drawn from the emitter to that point */
  const lasers = createLasers({ THREE, scene, camera, grid, hitActors, hitDist: () => hitT });
  const lzA = new THREE.Vector3(), lzF = new THREE.Vector3(), lzU = new THREE.Vector3(), lzR = new THREE.Vector3();
  function updateLasers() {
    lasers.begin();
    if (player.alive && P.ws.length && wNow().def.laser) {
      camera.matrixWorld.extractBasis(lzR, lzU, lzF); lzF.negate();
      if (!vm.laserPoint(lzA)) lzA.copy(camera.position).addScaledVector(lzU, -0.07).addScaledVector(lzR, 0.05);
      lasers.add(player, lzA.x, lzA.y, lzA.z, camera.position.x, camera.position.y, camera.position.z, lzF.x, lzF.y, lzF.z, 70, !!vm.scoped);
    }
    if (online) for (let i = 0; i < actors.length; i++) {
      const a = actors[i]; if (!a.isRemote || !a.alive || a.ghost || !a.sol || !a.sol.attMesh || !a.sol.root.visible || !remoteAtt(a).includes('laser')) continue;
      const cp = Math.cos(a.pitch || 0), dx = -Math.sin(a.yaw) * cp, dy = Math.sin(a.pitch || 0), dz = -Math.cos(a.yaw) * cp;
      a.sol.muzzle(lzA); lasers.add(a, lzA.x, lzA.y, lzA.z, a.pos.x, a.pos.y + (a.crouch > 0.5 ? 1.05 : 1.5), a.pos.z, dx, dy, dz);
    }
    lasers.end();
  }
  const loot = createLoot({ finOf: id => { try { return id === 'knife' && melWorn() ? melWorn() : profile.finOf ? profile.finOf(id) : null; } catch { return null; } }, melDrop: fin => { try { return melTP && melTP.dropGeometry ? melTP.dropGeometry(fin) : null; } catch { return null; } }, /* [armes-1p] a dropped knife keeps its cosmetic */ scene, grid, mover, camera, player, P, rules, hud, t, settings, audio, vm, i18n, defOf: id => byId(WEAPONS, id) || gxLootDef(id), gearItem: { wants: id => gear.wantsItem(id), gain: (id, n) => gear.gainItem(id, n), drops: () => gear.deathItems() }, now: () => E.time, online: () => online, sendInv,
    sendTake(id, swap) { if (net) { try { net.sendTake(id, swap); } catch (e) { console.warn('[engine] net send', e); } } }, invChanged() { invDirty = true; } });
  /* ---------- world props (engine-props.js): doors, glass, explosive drums, bullet penetration ---------- */
  const props = createProps({ scene, grid, fx, audio, actors, player, hud, t, settings, camera, i18n, rules, world, net: () => net, isHost: () => !!(net && net.room && net.room.hostId === myId),
    explode(x, y, z, radius, damage, by) { proj.explode(x, y, z, { radius, damage, by: by || null, weaponId: 'barrel', mul: 1 }); },
    remoteBlast(x, y, z, radius, damage, byId) { if (byId && byId === myId) proj.explode(x, y, z, { radius, damage, by: player, weaponId: 'barrel', mul: 1 }); else proj.explode(x, y, z, { radius, damage: 0, by: byId ? actorById(byId) : null, weaponId: 'barrel', mul: 1, visual: true }); } });
  /* ---------- equipment (engine-gear.js): lethal, tactical and medical slots ---------- */
  const gxLoot = {}, gxLootDef = id => { const GD = globalThis.FZGearData; if (!GD || !GD.isLive(id) || GD.ITEMS[id].kind === 'weapon') return null; return gxLoot[id] || (gxLoot[id] = { id, name: GD.nameOf(id, i18n.lang), kind: 'thrown', slot: 2, mag: GD.ITEMS[id].carry, reserve: 0, gx: true }); };
  const gear = createGear({ scene, camera, grid, fx, audio, settings, i18n, profile, vm, actors, player, P, rules, hud, hudRoot, isEnemy, proj, getE: () => E, viewH: () => vh, invChanged() { invDirty = true; }, addLootModel: (id, g) => loot.addModel(id, g),
    blastHit(a, amount, id, dx, dz) { projDamage(a, amount, player, id, dx, dz, 2.6, false, true); }, onAct(a) { if (guard) guard.act(a, 'gear'); },
    wallPlace: (id, it) => bkCall('wallPlace', id, it), breachCheck: (p, m, it, now) => (breach ? bkCall('placeCheck', p, m, it, now) : 'off'), breachBlast: (o, now) => bkCall('detonated', o, now) });       // breaching charges (engine-breach.js)
  /* ---------- breachable walls (engine-breach.js, loaded on the first match; a failure there never stops a match) ---------- */
  let breach = null, bkTried = false, bkWarned = false;
  const bkCall = (f, ...a) => { if (!breach) return undefined; try { return breach[f](...a); } catch (e) { console.warn('[breach] ' + f, e); return undefined; } };
  async function bkLoad() {
    if (breach || bkTried) return; bkTried = true;
    try { const m = await import('./engine-breach.js?v=rc10.22'); breach = m.createBreach({ scene, camera, grid, nav, world, fx, audio, settings, i18n, player, P, rules, hud, hudRoot, vm, gear, proj, actors, getE: () => E, density: () => fxDensity }); } catch (e) { breach = null; console.warn('[breach] module', e); }
  }
  const gxPress = s => { try { return gear.press(s); } catch (e) { console.warn('[gear] press', e); return false; } }, gxCancel = () => { try { return gear.cancelUse(); } catch { return false; } };
  let gxWarned = false;
  let lodFrame = 0;
  const CROWD_SH2 = 35 * 35, lodPM = new THREE.Matrix4(), lodFr = new THREE.Frustum(), lodS = new THREE.Sphere();       // [cinquante] crowd LOD
  function updateActors(dt) {
    budget.path = 1; budget.cover = 1;
    // [cinquante] crowd LOD (more than 16 soldiers alive: the 50-soldier Zone; 12-soldier matches never enter it): shadows to 35 m, slower distant
    // animation, and a soldier off screen beyond 35 m is neither drawn, animated (1 frame in 8) nor matrix-updated until it comes back into view.
    let crowdN = 0; for (let i = 0; i < actors.length; i++) { const a = actors[i]; if (a.alive && a.kind !== 'zombie') crowdN++; }
    const crowd = crowdN > 16 && E.crowdLod !== false;       // E.crowdLod = false: off (A/B measurements)
    lodFrame++;
    if (crowd) { lodPM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); lodFr.setFromProjectionMatrix(lodPM); budget.far2 = 60 * 60; budget.cx = camera.position.x; budget.cz = camera.position.z; } else budget.far2 = 0;
    const cp = camera.position, fxv = -Math.sin(camera.rotation.y), fzv = -Math.cos(camera.rotation.y), far2 = camera.far * camera.far, now = performance.now();
    if (fitMod) fitMod.setOutfitView(cp.x, cp.y, cp.z, qLevel, fxv, fzv);
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]; if (a.isPlayer) { if (a.shotT > 0) a.shotT -= dt; continue; }
      if (a.shotT > 0) a.shotT -= dt;
      if (!a.alive) {
        if (a.respawnT >= 0) { a.respawnT -= dt; if (a.respawnT < 0) { respawn(a, { at: a.respawnAt }); continue; } }
        if (a.sol && a.lodHid) { a.lodHid = false; a.sol.setVisible(true); a.sol.root.matrixWorldAutoUpdate = true; }       // [cinquante] killed while the crowd LOD hid it: the body shows
        if (a.sol) {       // the body keeps falling during the respawn delay; its colliders follow it while it travels
          if (a.sol.ragCenter(ragC)) { a.ragT -= dt; if (a.ragT <= 0) { a.ragT = 0.12; grid.gather(ragC.x, ragC.y, ragC.z, 3.4, a.cols); a.sol.setColliders(a.cols); } }
          a.sol.update(dt, solSt);
        }
        continue;
      }
      const b = a.body, ox = a.pos.x, oz = a.pos.z;
      if (a.isRemote && a.kind !== 'zombie') {
        const s = net ? net.remote(a.id, now) : null;
        if (s) { const pn = a.pin; a.ghost = false; if (pn) a.pos.set(pn[0], pn[1], pn[2]); else a.pos.set(s.x, s.y, s.z); a.yaw = s.yaw; a.pitch = s.pitch || 0; a.vx = pn ? 0 : s.vx || 0; a.vz = pn ? 0 : s.vz || 0;       /* [sabotage] pn: held on its round-start spot during the freeze */ a.crouch = s.crouch ? 1 : 0; b.grounded = remoteGrounded(a, dt); if (s.weapon && s.weapon !== a.weaponId) setWeapon(a, s.weapon); if (net.fitOf) { const f = net.fitOf(a.id); if (f !== (a.fit || null)) E.setOutfit(a, f); } }
      } else if (a.isRemote || (a.ai && a.ai.puppet) || !a.ai) {
        if (dt > 0) { a.vx = (a.pos.x - a.px) / dt; a.vz = (a.pos.z - a.pz) / dt; }
      } else {
        if (rules.frozen) { a.wishX = a.wishZ = 0; }
        else if (crowd && (a.pos.x - cp.x) * (a.pos.x - cp.x) + (a.pos.z - cp.z) * (a.pos.z - cp.z) > 3600) { a.aiAcc = (a.aiAcc || 0) + dt; if (((lodFrame + i) & 1) === 0) { ai.update(a, a.aiAcc); a.aiAcc = 0; } }       // [cinquante] a crowd: a bot over 60 m from the camera thinks every other frame (its move still runs every frame)
        else if (a.aiAcc) { const t = dt + a.aiAcc; a.aiAcc = 0; ai.update(a, t); }
        else ai.update(a, dt);
        const k = 1 - Math.exp(-10 * dt); a.vx += (a.wishX * a.wishSpeed - a.vx) * k; a.vz += (a.wishZ * a.wishSpeed - a.vz) * k;
        if (a.kx || a.kz) { const kd = Math.exp(-(b.grounded ? 5.5 : 1) * dt); a.kx *= kd; a.kz *= kd; if (a.kx * a.kx + a.kz * a.kz < 0.01) a.kx = a.kz = 0; }       // blast push
        const wvx = a.vx + a.kx, wvz = a.vz + a.kz;
        b.vy -= GRAV * dt; a.bump = mover.move(b, wvx * dt, b.vy * dt, wvz * dt);
        if (dt > 0) { const mx = (a.pos.x - ox) / dt, mz = (a.pos.z - oz) / dt; if (Math.abs(mx) < Math.abs(wvx) * 0.5) a.kx = 0; if (Math.abs(mz) < Math.abs(wvz) * 0.5) a.kz = 0; a.vx = mx - a.kx; a.vz = mz - a.kz; }
        a.yaw += wrap(a.yawT - a.yaw) * Math.min(1, dt * (a.ai.diff ? a.ai.diff.turn : 6));
        a.crouch += (a.crouchT - a.crouch) * Math.min(1, dt * 8);
        settleStep(b, dt, 15);
        if (!(a.pos.x === a.pos.x && a.pos.y === a.pos.y) || a.pos.y < -20) { const q = nav.nearest(0, 0); a.pos.set(q[0], q[2] || 0, q[1]); b.vy = 0; a.vx = a.vz = 0; }
        if (rules.regen && a.kind !== 'zombie' && a.hp < a.maxHp) { a.regenT -= dt; if (a.regenT <= 0) a.hp = Math.min(a.maxHp, a.hp + dt * 10); }
      }
      a.px = a.pos.x; a.pz = a.pos.z;
      const dx = a.pos.x - cp.x, dz = a.pos.z - cp.z, d2 = dx * dx + dz * dz, sp = Math.hypot(a.vx, a.vz);
      if (!a.sol && d2 < (a.crouch > 0.5 ? 9 : 900) && b.grounded && sp > 1.5) { a.stepD += sp * dt; if (a.stepD > 2.3) { a.stepD = 0; sndStep.x = a.pos.x; sndStep.y = a.pos.y; sndStep.z = a.pos.z; sndStep.run = sp > 3.5; sndStep.vol = a.crouch > 0.5 ? 0.25 : sp > 8.4 ? 1.25 : 1; try { audio.step(surfaceOf(b), sndStep); } catch { /* optional */ } } }
      if (a.tag) { a.tag.x = a.pos.x; a.tag.y = a.pos.y + 2.05 * a.hScale; a.tag.z = a.pos.z; }
      const s = a.sol; if (!s) continue;
      s.root.position.set(a.pos.x, a.pos.y - b.stepOff, a.pos.z);
      let vis = d2 < far2 && !a.ghost;
      a.lodHid = false;
      if (crowd && vis && d2 > CROWD_SH2) { lodS.center.set(a.pos.x, a.pos.y + 0.9, a.pos.z); lodS.radius = 3; if (!lodFr.intersectsSphere(lodS)) { vis = false; a.lodHid = true; } }       // [cinquante] off screen and beyond the shadow reach
      if (s.root.visible !== vis) { s.setVisible(vis); if (crowd || !s.root.matrixWorldAutoUpdate) s.root.matrixWorldAutoUpdate = vis; }       // hidden in a crowd: its bone matrices are not recomputed (the muzzle and the ragdoll read their own pose)
      const sh = d2 < (crowd ? CROWD_SH2 : 55 * 55); if (a.shadow !== sh) { a.shadow = sh; s.mesh.castShadow = sh; }
      const front = dx * fxv + dz * fzv > -3, lod = crowd ? (!vis ? 8 : d2 > 50 * 50 ? 4 : d2 > 30 * 30 || !front ? 2 : 1) : d2 > 60 * 60 ? 3 : d2 > 30 * 30 || !front ? 2 : 1;
      a.lodAcc += dt; if (++a.lodN >= lod) { solSt.vx = a.vx; solSt.vz = a.vz; solSt.yaw = a.yaw; solSt.aimPitch = a.pitch; solSt.grounded = b.grounded; solSt.crouch = a.crouch; solSt.y = a.pos.y; s.update(a.lodAcc, solSt); solSt.y = NaN; a.lodAcc = 0; a.lodN = 0;
        if (s.contacts !== a.ctN) { a.ctN = s.contacts; if (d2 < (a.crouch > 0.5 ? 9 : 900) && b.grounded && sp > 0.8) { sndStep.x = a.pos.x; sndStep.y = a.pos.y; sndStep.z = a.pos.z; sndStep.run = sp > 3.5; sndStep.vol = a.crouch > 0.5 ? 0.25 : sp > 8.4 ? 1.25 : 1; try { audio.step(surfaceOf(b), sndStep); } catch { /* optional */ } } } }       // the footstep plays when the foot touches down
    }
    // soft separation between living bodies (bots yield to the player)
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]; if (!a.alive || a.isRemote || (a.ai && a.ai.puppet)) continue;
      for (let j = i + 1; j < actors.length; j++) {
        const c = actors[j]; if (!c.alive) continue; const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, d2 = dx * dx + dz * dz, r = 0.36 * (a.rScale + c.rScale);
        if (d2 > r * r || d2 < 1e-6 || Math.abs(c.pos.y - a.pos.y) > 1.6) continue;
        const d = Math.sqrt(d2), push = (r - d) * 6, nx = dx / d, nz = dz / d;
        if (!a.isPlayer) { a.vx -= nx * push; a.vz -= nz * push; } if (!c.isPlayer && !c.isRemote && !(c.ai && c.ai.puppet)) { c.vx += nx * push; c.vz += nz * push; }
      }
    }
  }

  /* ---------- graphics / quality ---------- */
  let qLevel = 0, basePr = 1, shadowEvery = 2, shTick = 0, fpsLimit = 0, showFps = false, lastRender = 0;
  let pfN = 0, pfT0 = 0, pfLast = 0, pfBad = false, pfSkip = 2, pfGood = 0, pfRaised = false, pfRetry = 0, pfBack = 120000, fpsN = 0, fpsT = 0, manual = false, vclock = 0, autoRes = true;
  try { qLevel = clamp(parseInt(localStorage.getItem('frontzero.q')) || 0, 0, QL.length - 1); } catch { /* storage unavailable */ }
  // First run on an integrated or unknown GPU: start two steps down (72 % scale, no MSAA) and let the ladder climb, rather than start at the top and stutter down.
  // [appareil] first run: the starting level comes from the hardware profile (device-profile.js: high 0, mid 1, low 2, minimal 4); the ladder below still steps down on its own.
  let devP = null; try { devP = DEV.detect(renderer.getContext()); DEV.measureRefresh(); if (localStorage.getItem('frontzero.q') === null) qLevel = clamp(devP.startQ, 0, QL.length - 1); } catch { /* keep the default */ }
  function resize() {
    const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight); vw = w; vh = h;
    const pr = clamp(basePr * QL[qLevel][0], 0.3, 2);
    post.setSize(w, h, pr); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  /* Raising quality mid-match must not compile programs at first use: a stage (shadows, post-processing, anti-aliasing) that was off when the map loaded stays off until the next load; lowering is immediate. */
  let loadedG = null, gDeferred = false, qPending = null, gNoticeT = 0;
  /* viewmodels built after the load, in idle time (see runLoad); EAGER_VM = weapons whose build adds a shader program, built behind the loading screen */
  let vmLater = []; const EAGER_VM = new Set(['rev']);
  function idleBuild(tok) {
    const ric = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(() => f({ timeRemaining: () => 8 }), 150));
    const step = dl => {
      if (tok !== startGen || !running) { vmLater = []; return; }
      try { let n = 0; while (vmLater.length && (n === 0 || dl.timeRemaining() > 10)) { vm.prebuild(vmLater.shift()); n++; } } catch (e) { console.warn('[vm] prebuild', e); vmLater = []; }
      if (vmLater.length) ric(step);
    };
    ric(step);
  }
  const STAGE_ON = { shadows: v => v !== 'off', postProcessing: v => v !== false, antialiasing: v => v !== 'off' };
  /* [fluid] textures nettes plus loin : filtrage anisotrope des textures de couleur du décor selon le préréglage (bas 4, moyen 8, élevé et ultra 16, mobile 2),
     plafonné par la carte graphique ; une valeur déjà plus haute est gardée (sol à 8). Au chargement seulement : changer l'anisotropie renvoie la texture au GPU
     (derrière l'écran de chargement) ; aucun programme de plus. Mesuré : +0,1 à +0,2 ms GPU en élevé 1080p (Vieille Ville). */
  const ANISO = { mobile: 2, bas: 4, moyen: 8, eleve: 16, ultra: 16 }, ANISO_SLOTS = ['map'];
  function worldAniso() {
    const sc = settings.get('graphics.renderScale') || 1, mx = renderer.capabilities.getMaxAnisotropy() || 1, a = Math.max(1, Math.min(mx, ANISO[settings.get('graphics.preset')] || (sc >= 1 ? 16 : sc >= 0.85 ? 8 : 4))); let n = 0;
    for (const r of scene.children) { if (!/^world-/.test(r.name || '')) continue; r.traverse(o => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k of ANISO_SLOTS) { const t = m[k]; if (t && t.isTexture && t.image && t.anisotropy < a) { t.anisotropy = a; t.needsUpdate = true; n++; } } }); }
    loadStats.aniso = a; loadStats.anisoN = n;
  }
  const stageSnap = () => ({ shadows: STAGE_ON.shadows(settings.get('graphics.shadows')), postProcessing: STAGE_ON.postProcessing(settings.get('graphics.postProcessing')), antialiasing: STAGE_ON.antialiasing(settings.get('graphics.antialiasing')) });
  function applyGraphics() {
    gDeferred = false;
    const g = k => { const v = settings.get('graphics.' + k); if (loadedG && running && STAGE_ON[k] && STAGE_ON[k](v) && !loadedG[k]) { gDeferred = true; return k === 'postProcessing' ? false : 'off'; } return v; };
    autoRes = g('autoResolution') !== false; if (!autoRes) qLevel = 0;
    basePr = Math.min(window.devicePixelRatio || 1, 1.5) * (g('renderScale') || 1);
    const aa = g('antialiasing'), msaaOk = QL[qLevel][1] === 1, sh = g('shadows') || 'medium';
    reduced = !!settings.get('gameplay.reducedMotion');
    post.configure({ post: g('postProcessing') !== false, grain: g('filmGrain') !== false, vignette: g('vignette') !== false, msaa: aa === 'msaa' && msaaOk, fxaa: aa === 'fxaa' || (aa === 'msaa' && !msaaOk), reduced, q: qLevel });
    if (sun) {
      const on = sh !== 'off', size = sh === 'low' ? 1024 : sh === 'high' ? 4096 : 2048;
      if (sun.castShadow !== on) sun.castShadow = on;
      if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      renderer.shadowMap.needsUpdate = true;
    }
    shadowEvery = (sh === 'low' ? 4 : sh === 'high' ? 1 : 2) * QL[qLevel][2]; if (world.setDetail) world.setDetail(qLevel < 3); scene.userData.fzLowP = sh === 'off' ? 1 : 0; if (world.setLow) world.setLow(sh === 'off');
    const dens = g('particles') ?? 1; fx.setDensity(dens); fxDensity = dens;
    scene.traverse(o => { if (o.isPoints && o.material && o.material.userData && o.material.userData.perMap) { const n = o.geometry.attributes.position.count; o.geometry.setDrawRange(0, Math.round(n * Math.min(1, dens))); } });
    camera.far = clamp(g('viewDistance') || 200, 60, 400); baseFov = clamp((g('fov') || 90) - 6, 50, 110);
    fpsLimit = g('fpsLimit') || 0; showFps = !!g('showFps'); if (!showFps) hud.fps(null);
    resize();
  }
  let mouseSens = 1, mouseAds = 0.8, mouseInv = 1;
  function applyMouse() { mouseSens = settings.get('mouse.sensitivity') ?? 1; mouseAds = settings.get('mouse.adsMultiplier') ?? 0.8; mouseInv = settings.get('mouse.invertY') ? -1 : 1; }
  function applyAudio() {
    const m = settings.get('audio.master') ?? 0.8, e = settings.get('audio.effects') ?? 1, off = muted || (!focused && settings.get('audio.muteUnfocused') !== false);
    try { audio.setMasterVolume(off ? 0 : m * e); if (running && (settings.get('audio.music') ?? 0.6) > 0) audio.startAmbience(); else audio.stopAmbience(); } catch { /* optional */ }
  }
  settings.on('change', path => { if (typeof path !== 'string') return; if (path.startsWith('graphics.') || path === 'gameplay.reducedMotion') { applyGraphics(); if (gDeferred && running && performance.now() - gNoticeT > 1500) { gNoticeT = performance.now(); try { hud.api.message(t('gfx.nextMatch'), { kind: 'info', dur: 3.5 }); } catch { /* optional */ } } } else if (path.startsWith('audio.')) applyAudio(); else if (path.startsWith('mouse.')) applyMouse(); if (path.startsWith('gameplay.')) hud.invalidate(); });
  function setQ(l) { qLevel = clamp(l, 0, QL.length - 1); applyGraphics(); pfSkip = 1; try { localStorage.setItem('frontzero.q', qLevel); } catch { /* storage unavailable */ } }
  function perfTick(ms) {
    const gap = ms - pfLast; pfLast = ms;
    if (showFps) { fpsN++; if (ms - fpsT > 500) { hud.fps(Math.round(fpsN * 1000 / (ms - fpsT)) + ' FPS · ' + Math.round(clamp(basePr * QL[qLevel][0], 0.3, 2) / Math.min(window.devicePixelRatio || 1, 1.5) * 100) + ' %'); fpsN = 0; fpsT = ms; } }
    if (!running || paused || menuOpen || document.hidden || manual || !autoRes) { pfN = 0; pfT0 = ms; pfBad = false; return; }
    if (gap > 250) pfBad = true; pfN++; if (ms - pfT0 < 2000) return;
    const fps = pfN * 1000 / (ms - pfT0), bad = pfBad; pfN = 0; pfT0 = ms; pfBad = false;
    // [appareil] target = 60, or the cap, or the screen's refresh when it is slower than 60 Hz (a 50 Hz screen is not a slow machine)
    const rf = devP && devP.refresh >= 45 ? devP.refresh : 60, target = Math.min(60, rf, fpsLimit > 0 ? fpsLimit : 60);
    if (bad && fps >= target * 0.5) return;       // [appareil] a window with one long hitch is ignored (shader compile, GC), unless the machine is slow overall: then it counts, or a very weak device would never step down
    if (pfSkip > 0) { pfSkip--; return; }
    if (fps < target * 0.83) { pfGood = 0; if (pfRaised) { pfRetry = ms + pfBack; pfBack = Math.min(pfBack * 2, 960000); pfRaised = false; } if (qLevel < QL.length - 1) setQ(qLevel + (fps < target * 0.5 && qLevel < QL.length - 2 ? 2 : 1)); }       // [appareil] under half the target: two steps at once
    else { pfRaised = false; if (fps > target * 0.95 && qLevel > 0 && ms > pfRetry) { if (++pfGood >= 4) { pfGood = 0; if (qPending === null) qPending = qLevel - 1; } /* the ladder never steps up inside a match: the higher level applies at the next load */ } else pfGood = 0; }
  }

  /* ---------- input ---------- */
  let uiHold = false;       // [sabotage] a mode's own screen holds the cursor (the SABOTAGE buy screen): no play input, no pause on losing the pointer
  const blocked = () => !running || paused || menuOpen || loading || (!!admPause && !watching) || uiHold;
  function lock(force) {
    if (!running && force !== true) return;
    if (admPause && !watching) return;       // [admin-live] paused by an admin: the cursor stays free for the pause menu
    if (E.lockNeedsFocus && (document.hidden || !document.hasFocus())) return;      // a match started by the end-of-match flow, with no click: never grab the cursor of a window in the background (a click on the canvas locks it)
    try {
      const raw = settings.get('mouse.rawInput') !== false; let r;
      try { r = raw ? canvas.requestPointerLock({ unadjustedMovement: true }) : canvas.requestPointerLock(); } catch { r = canvas.requestPointerLock && canvas.requestPointerLock(); }
      if (r && r.catch) r.catch(e => {
        if (e && e.name === 'NotSupportedError') { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch { /* ignore */ } }
        if (e && e.name === 'WrongDocumentError') { noLock = true; tipUntil = performance.now() + 7000; }
      });
    } catch { /* pointer lock unavailable */ }
  }
  function setPause(v) {
    if (!running || loading) return; v = !!v;
    if (!v && admPause && !watching) { hud.focusQuit(); return; }       // [admin-live] an admin pause cannot be resumed by the player: Escape, the pad or the pause button lead to QUITTER LA PARTIE
    if (online) { if (menuOpen === v) return; menuOpen = v; } else { if (paused === v) return; paused = v; }
    for (const k in held) held[k] = false; P.aim = false; keyTurn.l = keyTurn.r = keyTurn.u = keyTurn.d = false;
    hud.pause(v); if (v) hud.lockTip(null); if (v && document.pointerLockElement === canvas) document.exitPointerLock();
    emit('pause', v);
  }
  const isPaused = () => paused || menuOpen;
  const DOWN_BLOCK = new Set(['grenade', 'tactical', 'medical', 'reload', 'weapon1', 'weapon2', 'nextWeapon', 'inspect', 'slide', 'jump']);
  function onPress(name) {
    switch (name) {
      case 'pause': setPause(!isPaused()); if (!isPaused()) lock(); return;
      case 'toggleMute': muted = !muted; applyAudio(); if (running) hud.api.message(t(muted ? 'muted' : 'unmuted'), { dur: 1 }); return;
      case 'toggleFps': settings.set('graphics.showFps', !settings.get('graphics.showFps')); return;
    }
    if (blocked()) return;
    if (inspecting) { if (name === 'flashlight') specFree(!freeCam.on); else if (name === 'interact') { try { props.press(); } catch { /* none */ } } return; }       // [admin-live] the inspector: F walks / flies, E opens doors, nothing else (no shot, no gear)
    if (watching) { if (name === 'fire') nextSpectate(1); else if (name === 'aim') nextSpectate(-1); else if (name === 'flashlight' || name === 'interact') specFree(!freeCam.on); return; }       // [admin-live] spectator keys
    if (admFrozen && (DOWN_BLOCK.has(name) || name === 'interact' || name === 'fire')) return;       // [admin-live] frozen: no jump, gear, pickup, plant
    if (DOWN_BLOCK.has(name) && player.data && player.data.down) return;       // Zone in squads, downed (zone-squads.js): no gear, weapon or jump whatever the input (keyboard, mouse, gamepad, touch all end here)
    switch (name) {
      case 'jump': P.jumpBuf = 0.12; break;
      case 'reload': startReload(); break;
      case 'weapon1': switchW(0); break;
      case 'weapon2': switchW(P.cur === 1 && P.ws.length > 2 ? 2 : 1); break;       // [sabotage] a third weapon (the knife on top of the sidearm): the same key again
      case 'nextWeapon': switchW((P.cur + 1) % Math.max(1, P.ws.length)); break;       // [sabotage] cycles (two weapons: as before)
      case 'grenade': if (!gxPress('L')) throwGear(); break;
      case 'tactical': gxPress('T'); break;
      case 'medical': gxPress('M'); break;
      case 'flashlight': toggleTorch(); break;
      case 'interact': { if (gxCancel()) break; let took = false; try { took = props.press(); } catch (e) { console.warn('[props] press', e); } if (!took) loot.press(); break; }      // the modes read the same key as held (plant, defuse, revive) and keep priority: no pickup while their prompt shows
      case 'sprint': P.sprint = !P.sprint; break;
      case 'fire': if (gxCancel()) break; if (!player.alive && !rules.autoRespawn) nextSpectate(); break;
    }
  }
  function act(code, down) {
    const name = settings.action(code); if (!name) return null;
    if (!down) { held[name] = false; if (name === 'aim') P.aim = false; return name; }
    if (blocked() && !settings.isPauseSafe(name)) return name;
    if (!held[name]) { held[name] = true; if (name === 'aim') P.aim = true; onPress(name); }
    return name;
  }
  const typing = e => { const tg = e.target; return tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable); };
  addEventListener('keydown', e => {
    if (!running) return;
    if (typing(e)) return;       // [admin-live] an editable field keeps every key (its own Escape closes it): no move, no free camera, no menu key while typing
    if (inspecting && e.code === 'KeyF' && !e.repeat) { specFree(!freeCam.on); e.preventDefault(); return; }       // [admin-live] the inspector: F walks / flies, whatever F is bound to in play
    if (e.code === 'Escape' && inspecting) { if (document.pointerLockElement) document.exitPointerLock(); emit('inspectEsc', null); return; }       // [admin-live] Escape gives the mouse back to the inspector's buttons
    if (e.code === 'Escape') { if (hud.settingsOpen) return; if (watching) { if (document.pointerLockElement) document.exitPointerLock(); emit('watchEsc', null); return; } if (isPaused()) { setPause(false); lock(); } else if (!locked) setPause(true); return; }       // [admin-live] the spectator panel handles Escape
    if (isPaused() && (typing(e) || hud.settingsOpen)) return;
    if (e.repeat) { if (!isPaused() && settings.action(e.code)) e.preventDefault(); return; }
    const name = act(e.code, true);
    if (!name && !isPaused()) { if (e.code === 'ArrowLeft') keyTurn.l = true; else if (e.code === 'ArrowRight') keyTurn.r = true; else if (e.code === 'ArrowUp') keyTurn.u = true; else if (e.code === 'ArrowDown') keyTurn.d = true; }
    if (!isPaused() && (name || e.ctrlKey || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow'))) e.preventDefault();      // Ctrl is the crouch key: no browser shortcut mid-fight
  });
  // Ctrl+W, Ctrl+T and Ctrl+N cannot be cancelled by a page. In fullscreen the keyboard lock captures them; otherwise, closing the tab while crouching asks first.
  const syncKeyboardLock = () => { try { const k = navigator.keyboard; if (!k || !k.lock) return; if (document.fullscreenElement) k.lock(['KeyW', 'KeyT', 'KeyN', 'Tab']).catch(() => {}); else k.unlock(); } catch { /* API absent */ } };
  document.addEventListener('fullscreenchange', syncKeyboardLock);
  addEventListener('beforeunload', e => { if (running && held.crouch && String(settings.get('keys.crouch')).startsWith('Control')) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('keyup', e => { act(e.code, false); if (e.code === 'ArrowLeft') keyTurn.l = false; else if (e.code === 'ArrowRight') keyTurn.r = false; else if (e.code === 'ArrowUp') keyTurn.u = false; else if (e.code === 'ArrowDown') keyTurn.d = false; });
  addEventListener('blur', () => { for (const k in held) held[k] = false; P.aim = false; keyTurn.l = keyTurn.r = keyTurn.u = keyTurn.d = false; focused = false; applyAudio(); });
  addEventListener('focus', () => { focused = true; applyAudio(); });
  document.documentElement.addEventListener('mouseleave', () => { mouseIn = false; });
  // A tap on a phone also fires a compatibility mousemove at the finger. It must never count as a mouse resting at the screen edge:
  // the edge turn of the frame would then fight the touch look all match long (player report, 26/11: "the camera won't move until I leave the page").
  let touchT = -1e9; addEventListener('touchstart', () => { touchT = performance.now(); mouseIn = false; }, { capture: true, passive: true });
  document.addEventListener('pointerlockerror', () => { if (running && !isPaused()) hud.api.message(t('hud.mouseNotLocked'), { kind: 'bad', dur: 1.6 }); });
  document.addEventListener('mousemove', e => {
    if (performance.now() - touchT < 1500 || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) { mouseIn = false; return; }
    mx0 = e.clientX; my0 = e.clientY; mouseIn = true; if (blocked()) return;
    if (inspecting && !locked && !noLock) return;       // [insp-mouse] inspector with a free cursor: moving it towards a button or a pin never turns the view
    const scope = P.ws.length && wNow().def.scope, s = 0.0021 * mouseSens * (1 - P.ads * (1 - mouseAds * (scope ? 0.3 : 0.85)));
    player.yaw -= clamp(e.movementX || 0, -900, 900) * s; player.pitch = clamp(player.pitch - clamp(e.movementY || 0, -900, 900) * s * mouseInv, -1.5, 1.5);
  });
  canvas.addEventListener('mousedown', e => { if (blocked()) return; if (document.pointerLockElement !== canvas) lock(); act('Mouse' + e.button, true); e.preventDefault(); });
  addEventListener('mouseup', e => { act('Mouse' + e.button, false); });
  addEventListener('contextmenu', e => { if (running && !isPaused()) e.preventDefault(); });
  document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === canvas; if (locked && !l && running && !isPaused() && !loading && !watching && !admPause && !inspecting && !uiHold) setPause(true); locked = l; });       // [sabotage] uiHold       // [admin-live] the admin pause card stands alone
  addEventListener('wheel', e => { if (blocked()) return; const code = e.deltaY > 0 ? 'WheelDown' : 'WheelUp'; if (act(code, true)) act(code, false); }, { passive: true });
  addEventListener('resize', resize);

  /* ---------- failure handling: never leave a dead screen ---------- */
  let ctxLost = false, frameErr = 0, startGen = 0;
  /** Abort whatever is going on (a stuck load, a match whose frames keep throwing) and tell the shell (main.js shows the error panel). */
  function fail(kind, e) {
    const message = String((e && e.message) || e || '');
    console.error('[engine] ' + kind + ' failure', e); startGen++;
    try { if (running) stopMatch(); } catch (x) { console.error('[engine] stopMatch', x); running = false; E.running = false; }
    loading = false; try { hud.loading(false); hud.show(false); } catch { /* the HUD is optional here */ }
    emit('fatal', { kind, message });
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); ctxLost = true; console.warn('[engine] WebGL context lost');
    if (running && !online && !isPaused()) setPause(true);      // offline the match waits; online the server goes on and the panel offers to reload
    emit('contextLost', null);
  });
  canvas.addEventListener('webglcontextrestored', () => { ctxLost = false; console.warn('[engine] WebGL context restored'); try { renderer.shadowMap.needsUpdate = true; resize(); } catch { /* the next frame retries */ } emit('contextRestored', null); });

  /* ---------- online ---------- */
  const netState = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, weapon: 'ar', crouch: false };
  function netStart() {
    net = cfg.net; myId = (cfg.room && cfg.room.you) || net.id || 'player'; player.id = myId; netT = 0;
    const on = (ev, fn) => { try { const off = net.on(ev, fn); if (typeof off === 'function') netOff.push(off); } catch (e) { console.warn('[engine] net.on', ev, e); } };
    on('shot', m => {
      const a = actorById(m.id); if (!a || a === player || !a.alive || !running) return;
      const rd = WA(m.weapon);
      if (rd.kind === 'melee' || ((rd.kind === 'projectile' || rd.kind === 'thrown') && rd.proj)) {       // a swing, or a mirror projectile that flies without dealing damage
        if (rd.kind === 'melee') { if (a.sol) a.sol.fire(); try { if (audio.swing) audio.swing(impactAt(m.ox, m.oy, m.oz)); } catch { /* optional */ } }
        else {
          if (rd.kind === 'projectile' && a.sol) { a.sol.fire(); a.sol.muzzle(v1); } else v1.set(m.ox, m.oy, m.oz);
          const s = rd.proj.speed, hv = typeof m.vx === 'number' && typeof m.vy === 'number' && typeof m.vz === 'number';
          const inh = hv && rd.proj.flight;       // a rocket's relayed velocity is aim * nominal speed + what it inherited from its shooter
          proj.spawn(rd, a, m.ox, m.oy, m.oz, hv ? m.vx : m.dx * s, hv ? m.vy : m.dy * s, hv ? m.vz : m.dz * s, 0, true, m.pid | 0, v1.x, v1.y, v1.z, inh ? m.vx - m.dx * s : 0, inh ? m.vy - m.dy * s : 0, inh ? m.vz - m.dz * s : 0);
          if (rd.kind === 'projectile') { if (!rd.silent) a.shotT = 1.5; shotSound(a, m.weapon); } else { try { if (audio.throw) audio.throw(impactAt(m.ox, m.oy, m.oz)); } catch { /* optional */ } }
        }
        evShot.actor = a; evShot.weaponId = m.weapon; emit('shot', evShot); return;
      }
      if (a.sol) { a.sol.fire(); a.sol.muzzle(v1); } else v1.set(m.ox, m.oy, m.oz);
      const quiet = attSup(a, m.weapon);       // a suppressed shooter: no bright streak from the muzzle, and the shot does not show them on the minimap
      shootRay(a, m.ox, m.oy, m.oz, m.dx, m.dy, m.dz, W(m.weapon), 0, v1.x, v1.y, v1.z, quiet ? 0x8f8a7c : 0xffb36a, quiet ? 0.12 : 0.55);
      if (!quiet) a.shotT = 1.5; shotSound(a, m.weapon); evShot.actor = a; evShot.weaponId = m.weapon; emit('shot', evShot);
    });
    on('boom', m => {       // another client's projectile went off: drop its mirror and play the blast here (the server sends the damage)
      if (!running || m.id === myId || typeof m.x !== 'number' || typeof m.y !== 'number' || typeof m.z !== 'number') return;
      const rd = WA(m.weapon); if (rd.proj) proj.remoteBoom(actorById(m.id), m.pid | 0, m.x, m.y, m.z, rd);
    });
    on('damage', m => {
      if (!running) return; const tg = actorById(m.target), from = m.from ? actorById(m.from) : null; if (!tg) return;
      if (typeof m.hp === 'number') tg.hp = m.hp; if (typeof m.armor === 'number') tg.armor = m.armor;
      if (m.weapon === 'flame') { try { fire.ignite(tg, from, WA('flame'), false); } catch { /* optional */ } }       // the server burns players: this is only the picture
      feedback(tg, from, m.amount, !!m.head); emitDamage(from, tg, m.amount, !!m.head);
    });
    on('att', m => { attSoldier(actorById(m.id)); });
    on('fin', m => { const a = actorById(m.id); finSoldier(a); melSoldier(a); });
    try { if (net.sendFin && !watching) { const fm = profile.finishMap ? profile.finishMap() : {}, mk = melWorn(); net.sendFin(mk ? { ...fm, mel: mk } : fm); } } catch (e) { console.warn('[engine] finish', e); }       // [armes-1p] mel: the knife's cosmetic (a server that does not know it ignores it)
    on('gx', m => { gear.onNet(m); });
    on('adm', onAdm);       // [admin-live] pause, freeze, teleport, notices (server.js / admin-live.js)
    if (net.admPause) setAdmPause({ reason: net.admPause.reason || '' });       // paused while this page was loading
    fitSent = undefined; syncFit();
    attSent = ''; syncAtt();
    on('loot', m => { if (running) loot.onNet(m); });
    on('prop', m => { if (running) { try { props.onNet(m); } catch (e) { console.warn('[props] net', e); } } });
    on('bk', m => { if (running) bkCall('onNet', m); });       // breachable walls (engine-breach.js)
    if (net.lootNow) loot.onNet({ op: 'sync', items: net.lootNow() });       // what fell while this client was loading (late joiners too)
    on('death', m => { if (!running) return; const v = actorById(m.id); if (v && v.alive) kill(v, { by: m.by ? actorById(m.by) : null, head: !!m.head, weaponId: m.weapon || null }); });
    on('respawn', m => {
      if (!running) return; const a = actorById(m.id); if (!a) return;
      respawn(a, { at: m.revived || a.isRemote ? [a.pos.x, a.pos.z, a.pos.y] : null, delay: 0 });
      if (typeof m.hp === 'number') { a.hp = m.hp; a.maxHp = Math.max(a.maxHp, m.hp); } if (typeof m.armor === 'number') a.armor = m.armor;
    });
  }
  function netStop() { for (const f of netOff) { try { f(); } catch { /* ignore */ } } netOff.length = 0; net = null; online = false; myId = 'player'; player.id = 'player'; }
  function netTick(dt) {
    invT += dt; if (invDirty && invT >= 0.1 && player.alive) sendInv();
    netT += dt; if (netT < 0.049 || !player.alive) return; netT = 0;       // 0.049: three 60 Hz frames add up to 49.99 ms, so 0.05 made it 4 frames (15 Hz)
    const s = netState; s.x = player.pos.x; s.y = player.pos.y; s.z = player.pos.z; s.yaw = wrap(player.yaw); s.pitch = player.pitch; s.vx = player.vx; s.vz = player.vz; s.weapon = player.weaponId; s.crouch = player.crouch > 0.5;
    try { net.sendState(s); } catch { /* connection lost */ }
  }

  /* ---------- match flow ----------
     Loading is chunked: every step runs for a few milliseconds and gives the frame back, so the page never freezes and the loading screen
     keeps moving. Shader programs are only *created* during the load (they link in the GPU process, see kick) while the textures are
     painted, the GPU receives its work in small submissions, and nothing is shown until it has caught up. Progress: the 'loading' event. */
  // A hidden tab's timers wake once a second at best (once a minute after 5 minutes), which left a match load crawling at ~85 %. A worker's timers are not throttled.
  const wait = (() => {
    let tick = null, n = 0; const q = new Map();
    const worker = () => {
      if (tick === null) try {
        tick = new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'], { type: 'text/javascript' })));
        tick.onmessage = e => { const r = q.get(e.data); if (r) { q.delete(e.data); r(); } };
        tick.onerror = () => { tick = false; for (const r of q.values()) r(); q.clear(); };
      } catch { tick = false; }
      return tick;
    };
    return ms => new Promise(r => { const w = document.hidden && worker(); if (!w) { setTimeout(r, ms); return; } q.set(++n, r); w.postMessage([n, ms]); });
  })();
  const LOAD_ABORT = { aborted: true }, loadEv = { active: false, done: false, progress: 0, phase: '', map: '', mode: '', online: false };
  const loadStats = { ms: 0, programs: 0, late: 0, lateNames: [], fallback: 0, linkMs: 0, quality: 0 };
  const macro = (() => { const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => { const r = q.shift(); if (r) r(); }; return () => new Promise(r => { q.push(r); ch.port2.postMessage(0); }); })();
  let sliceT = 0, audioReady = false, reloadCfg = null;
  try { if (audio.ready && audio.ready.then) audio.ready.then(() => { audioReady = true; }); else audioReady = true; } catch { audioReady = true; }
  function loadProgress(p, phase) { if (p > loadEv.progress) loadEv.progress = p > 1 ? 1 : p; if (phase) loadEv.phase = phase; emit('loading', loadEv); }

  // three.js links a program the first time it is drawn and waits for the result: ~0.4 s each on an integrated GPU, seconds of frozen
  // page (or a hung driver) on a cold start. kick() creates the programs an object will be drawn with (colour pass, and the shadow pass
  // through a stand-in for three's internal depth material) without using them: with KHR_parallel_shader_compile they link in the
  // GPU process and programsLeft() says when they are ready.
  const depthStand = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), lambert = new Map();
  const drawable = o => (o.isMesh || o.isPoints || o.isLine) && o.material && !Array.isArray(o.material);
  function kick(o, seen, anyMap) {
    const m = o.material, kind = (o.isSkinnedMesh ? 's' : '') + (o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : '') + (o.isPoints ? 'p' : ''), sig = m.uuid + kind;
    if (!seen.has(sig)) { seen.add(sig); renderer.setRenderTarget(post.target); renderer.compile(o, camera, scene); }
    if (o.isMesh && o.castShadow && renderer.shadowMap.enabled && sun && sun.visible && sun.castShadow) {
      const side = m.side === THREE.FrontSide ? THREE.BackSide : m.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide, dsig = 'depth' + side + kind;
      if (!seen.has(dsig)) {
        seen.add(dsig); const fog = scene.fog; scene.fog = null; o.material = depthStand; depthStand.side = side; renderer.setRenderTarget(post.composer.readBuffer);
        try { for (let k = 0; k < 2; k++) { if (k && !anyMap) break; depthStand.map = k ? anyMap : null; depthStand.needsUpdate = true; renderer.compile(o, camera, scene); } }
        finally { o.material = m; scene.fog = fog; depthStand.map = null; }
      }
    }
    renderer.setRenderTarget(null);
  }
  async function kickAll(slice) {
    const list = [], seen = new Set(); let anyMap = null;
    scene.traverse(o => { if (drawable(o)) { list.push(o); if (!anyMap && o.castShadow && o.material.map) anyMap = o.material.map; } });
    try { post.prewarm(); } catch (e) { console.warn('[engine] post prewarm', e); }
    for (const o of list) { try { kick(o, seen, anyMap); } catch (e) { renderer.setRenderTarget(null); console.warn('[engine] shader kick', e); } await slice(); }
  }
  const programsLeft = () => { let n = 0; const ps = renderer.info.programs; if (ps && !ctxLost) for (let i = 0; i < ps.length; i++) if (ps[i].isReady && !ps[i].isReady()) n++; return n; };
  /** Resolves once the GPU process has finished everything queued so far (uploads, links, first draws). Never blocks: it polls a fence. */
  async function gpuIdle(maxMs) {
    const gl = renderer.getContext(); if (!gl.fenceSync || ctxLost) { await wait(30); return; }
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush();
    while (performance.now() - t0 < maxMs) { await wait(4); const st = gl.getSyncParameter(s, gl.SYNC_STATUS); if (st === gl.SIGNALED || st === null) break; }
    gl.deleteSync(s);
  }
  /** One hidden frame of the real pipeline with only draw[i..j) drawn (visible and unculled): uploads their buffers and lets the driver build its draw state, one small submission at a time. */
  function warmPass(draw, i, j, shadows) {
    const hidden = [], cull = [], masks = [];
    scene.traverse(o => { if (o.isLight) return; if (!o.visible) { o.visible = true; hidden.push(o); } });
    for (let k = 0; k < draw.length; k++) { const o = draw[k]; masks.push(o.layers.mask); if (k < i || k >= j) o.layers.mask = 0; else if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } }
    try { proj.warm(true); renderer.shadowMap.needsUpdate = !!shadows; renderer.info.reset(); post.render(0, 0); }
    finally { try { proj.warm(false); } catch { /* optional */ } for (let k = 0; k < draw.length; k++) draw[k].layers.mask = masks[k]; for (const o of cull) o.frustumCulled = true; for (const o of hidden) o.visible = false; }
  }
  /** A plain material for whatever a program that failed to link was drawing: something on screen rather than a hole. */
  function lambertFor(m) {
    let l = lambert.get(m);
    if (!l) { l = new THREE.MeshLambertMaterial({ color: m.color ? m.color.getHex() : 0x888888, map: m.map || null, vertexColors: !!m.vertexColors, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, fog: m.fog }); lambert.set(m, l); }
    return l;
  }
  /** Everything the GPU needs before a frame may be shown: programs linked in the background, textures and buffers sent in small pieces, the driver's first draws done. p0..p1 is its share of the progress bar. */
  async function warmGpu(h, temps, p0, p1) {
    const { slice, brk, pause, gate } = h, span = p1 - p0, tLink = performance.now();
    loadProgress(p0, 'shaders'); await brk();
    await kickAll(slice);
    { const t0 = performance.now(); let total = 0;
      for (;;) { const left = programsLeft(), el = performance.now() - t0; if (left > total) total = left; if ((!left && (audioReady || el > 3000)) || el > 20000) break; loadProgress(p0 + span * 0.45 * (total ? 1 - left / total : 1)); await pause(12); } }
    loadStats.linkMs = Math.round(performance.now() - tLink);
    await gpuIdle(8000); gate();
    loadProgress(p0 + span * 0.5, 'final');
    { const texs = new Set(), add = v => { if (v && v.isTexture && v.image && !v.isRenderTargetTexture) texs.add(v); };
      scene.traverse(o => { const m = o.material; if (!m || Array.isArray(m)) return; for (const k in m) add(m[k]); if (m.uniforms) for (const k in m.uniforms) add(m.uniforms[k] && m.uniforms[k].value); });
      let n = 0; sliceT = performance.now();
      for (const tx of texs) { try { renderer.initTexture(tx); } catch { /* uploaded on first draw instead */ } if (!(++n & 3)) { await gpuIdle(2000); gate(); sliceT = performance.now(); } else await slice(); } }   // four textures per submission
    await gpuIdle(8000); gate();
    for (const s of temps) s.root.position.copy(player.pos);
    updateCamera(0); const draw = [], n0 = renderer.info.programs ? renderer.info.programs.length : 0;
    scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) draw.push(o); });
    const chunks = async shadows => {
      for (let i = 0, j; i < draw.length; i = j) {          // ~40k vertices per pass: no single big upload, no whole-map draw
        let n = 0; for (j = i; j < draw.length && (j === i || n < 40000); j++) { const p = draw[j].geometry && draw[j].geometry.attributes && draw[j].geometry.attributes.position; n += p ? p.count : 0; }
        await brk(); if (ctxLost) throw new Error('context lost'); warmPass(draw, i, j, shadows); await gpuIdle(3000); gate(); loadProgress(p0 + span * (0.55 + (shadows ? 0.25 : 0) + 0.2 * j / draw.length));
      }
    };
    warmPass(draw, 0, 0, false); await gpuIdle(4000); gate();          // sky and post passes alone
    await chunks(false);                                                // colour pass, piece by piece
    if (sun && sun.visible && sun.castShadow) await chunks(true);       // then the same pieces into the shadow map
    const ps = renderer.info.programs || []; loadStats.programs = ps.length; loadStats.late = Math.max(0, ps.length - n0); loadStats.lateNames = ps.slice(n0).map(p => p.name || String(p.cacheKey).slice(0, 48));
    // three finishes a program (link check, uniform tables) on its FIRST DRAW, and the link of a program no warm pass drew (measured: a MeshBasic one) blocks the main thread 320-470 ms the first time it appears in play (a 0.4-0.5 s long task about 8-20 s in). Do it here, behind the loading screen.
    { const t0 = performance.now(); let n = 0; for (const p of ps.slice()) { if (typeof p.getUniforms !== 'function') continue; await slice(); try { p.getUniforms(); n++; } catch { /* its first draw reports it */ } gate(); } loadStats.finishMs = Math.round(performance.now() - t0); loadStats.finished = n; }
    const bad = ps.filter(p => p.diagnostics && p.diagnostics.runnable === false);
    if (bad.length && !ctxLost && renderer.properties) {
      let n = 0; for (const o of draw) { const m = o.material; if (!m || Array.isArray(m)) continue; const cp = renderer.properties.get(m).currentProgram; if (!cp || bad.indexOf(cp) < 0) continue; if (o.isMesh && m.isMeshStandardMaterial) { o.material = lambertFor(m); n++; } else if (!m.isMeshLambertMaterial) o.visible = false; }
      console.warn('[engine] ' + bad.length + ' shader program(s) failed to link: ' + n + ' object(s) fall back to a plain material'); loadStats.fallback = n;
      if (n) { await kickAll(slice); for (let k = 0; k < 400 && programsLeft(); k++) await pause(12); await gpuIdle(4000); gate(); }
    }
  }

  /** Starts a match. Returns a promise that resolves when the match is playable (or the load was abandoned). A call made while a load is running returns that load's promise. */
  function startMatch(c) {
    if (loading) return loadP;
    if (running) stopMatch();
    if (c && /^zone[234]$/.test(c.mode)) c = Object.assign({}, c, { mode: 'zone', squad: +c.mode[4] });       // Zone Duo / Trio / Quatuor (data.js MODES): Zone in squads of 2-4 (zone-squads.js)
    return (loadP = runLoad(c));
  }
  async function runLoad(c) {
    const tok = ++startGen, tStart = performance.now(), temps = [];
    const gate = () => { if (tok !== startGen) throw LOAD_ABORT; };
    const brk = async () => { await macro(); gate(); sliceT = performance.now(); };                  // give the frame back
    const slice = () => (performance.now() - sliceT > 6 ? brk() : undefined);                         // ... only once the slice budget is spent
    const pause = async ms => { await wait(ms); gate(); sliceT = performance.now(); };
    const h = { slice, brk, pause, gate };
    cfg = Object.assign({ mode: 'ffa', map: 'depot', online: false, bots: 7, difficulty: 'normal' }, c || {}); E.cfg = cfg; reloadCfg = null;
    loading = true; hud.show(true); hud.reset(); hud.pause(false); hud.loading(true); setGunBuild(false);       // [armes-3p] loading: the weapons in this match are built as their soldiers are
    try { if (qPending !== null) { qLevel = clamp(qPending, 0, QL.length - 1); qPending = null; try { localStorage.setItem('frontzero.q', qLevel); } catch { /* storage unavailable */ } } loadedG = null; applyGraphics(); loadedG = stageSnap(); } catch (e) { console.warn('[engine] graphics at load', e); }       // the load applies the quality asked for; a match then keeps these stages
    loadEv.active = true; loadEv.done = false; loadEv.progress = 0; loadEv.phase = 'init'; loadEv.map = cfg.map; loadEv.mode = cfg.mode; loadEv.online = !!cfg.online; emit('loading', loadEv);
    try { audio.unlock(); } catch { /* optional */ }
    lock(true);                                             // now, while the click that launched the match still counts as a user gesture
    let ok = false;
    try {
      await pause(30);                                      // the loading screen paints first
      const createMode = cfg.fallback ? null : (opts.createMode || await loadModes()); gate(); sliceT = performance.now();
      await fitLoad(); gate(); sliceT = performance.now();
      for (let i = actors.length - 1; i >= 0; i--) if (actors[i] !== player) removeActor(actors[i]);
      Object.assign(rules, { friendlyFire: false, autoRespawn: true, respawnDelay: 3, regen: false, playerLoadout: true, frozen: false, killFeed: true });       // [no-regen]
      inspecting = !!cfg.inspect && !cfg.online; inspFrozen = false;       // [admin-live] map inspector
      watching = !!(cfg.online && cfg.net && (cfg.watch || (cfg.room && cfg.room.watch === 1))); freeCam.on = false; admFrozen = false; admPause = null; hud.adminPause(null, false); hud.adminFrozen(false); hud.watchMode(watching);       // [admin-live]
      online = !!(cfg.online && cfg.net); earned = 0; idSeq = 0; botSeq = 0; E.time = 0; paused = false; menuOpen = false; stats.unstuck = 0;
      E.kit = null; uiHold = false;       // [sabotage] a mode sets its kit in start()
      player.team = null; player.kills = player.deaths = 0; player.data = {}; player.alive = false; player.respawnT = -1; P.ws = []; playerLoadout(true);
      try { vm.setFinishes(profile.finishMap ? profile.finishMap() : null); if (vm.setMelee) vm.setMelee(melWorn()); } catch (e) { console.warn('[engine] finish', e); }       // [armes-1p] the knife's cosmetic, read before the viewmodels are built
      for (let i = P.ws.length - 1; i >= 0; i--) { await brk(); vm.equip(P.ws[i].def, P.outfit); }        // one viewmodel per slice, the current weapon last
      loadProgress(0.04, 'map'); await brk();
      temps.push(createSoldier(scene, {}));                 // stands in for every soldier and ragdoll until the mode has created its own
      const bfp = await botFitPlan(); gate();       // bot outfits of this match: { ids to build, warm (one per set) } or null
      if (fitMod && (online || E.warmOutfits || bfp)) { try { await fitMod.prepareOutfits(brk, bfp ? bfp.ids : undefined); gate(); for (const wid of (bfp && bfp.warm) || fitMod.WARM_IDS || [fitMod.OUTFIT_SETS[0].id]) for (let l = 0; l < 3; l++) { await brk(); temps.push(createSoldier(scene, { outfit: wid, outfitLod: l })); } } catch (e) { if (e === LOAD_ABORT) throw e; console.warn('[outfit] prepare', e); } }       // someone may wear one: geometry and shaders are ready before the first frame
      await finLoad(temps, brk);
      await bkLoad(); await furnLoad; gate();       // [meubles] module prêt avant la carte
      if (world.id !== cfg.map) {
        for (const a of actors) if (a.sol) { a.sol.dispose(); a.sol = null; }
        let kicked = false;
        await world.loadAsync(cfg.map, async lp => {
          if (lp.phase === 'scene' && !kicked) {            // scene graph complete, textures still blank: start the shader links now, paint while they run
            kicked = true; props.attach(cfg.map); bkCall('attach', cfg.map); { let fk = 0; await furnishSliced(cfg.map, () => { const p = slice(); if (p) loadProgress(0.13 + 0.01 * Math.min(1, ++fk / 120), 'map'); return p; }); } await brk(); grid.build(world.solids); await brk(); mapReady(); await brk(); await kickAll(slice);
          }
          loadProgress(lp.phase === 'tex' ? 0.14 + 0.34 * lp.done / Math.max(1, lp.total) : lp.phase === 'ground' ? 0.49 : lp.phase === 'scene' ? 0.13 : 0.08, lp.phase === 'tex' || lp.phase === 'ground' ? 'textures' : 'map');
          await slice();
        });
        gate(); loadProgress(0.5, 'nav');
        bkCall('navFold', true); try { nav.setLevel(world.levelAt); for (const f of nav.buildSteps(world.size, world.spawns, cfg.map)) { loadProgress(0.5 + 0.08 * f); await slice(); } } finally { bkCall('navFold', false); }       // wall panels away while the nav is built
      }
      try { worldAniso(); } catch (e) { console.warn('[engine] anisotropy', e); }       // [fluid] before the textures are sent to the GPU (warmGpu)
      fx.clear(); proj.clear(); proj.resetIds(); try { fire.clear(); } catch { /* optional */ } P.drawK = 0; P.torch = world.env === 'bunker'; P.torchK = 0; torch.intensity = 0;      // the weapon light starts on in the dark map only
      loadProgress(0.58, 'units'); await brk();
      for (const id of vm.attachmentIds()) { try { vm.prebuildAttachment(id); } catch (e) { console.warn('[engine] attachments', e); } await brk(); }       // one accessory model per slice
      try { lasers.setEnv(world.env); lasers.clear(); } catch (e) { console.warn('[engine] attachments', e); }
      await loot.prepare(ALL_WEAPONS.filter(d => byId(WEAPONS, d.id)), brk); gate();       // every ground model now: the first death builds nothing
      loot.begin(cfg.mode !== 'zombie' && (!online || !!cfg.net.lootOk)); invDirty = true;
      try { await gear.prepare(brk); } catch (e) { if (e === LOAD_ABORT) throw e; console.warn('[gear] prepare', e); } gate();
      // Any weapon can end up in hand mid-match: build its viewmodel now, so warmGpu links its shader program (the revolver has its own) behind the loading screen.
      // Only the weapons whose build adds a shader program (EAGER_VM) are built here; every other viewmodel is built in idle time once the match runs (measured: 43 of 45 add no program, 640 ms of load).
      vmLater = [];
      if (loot.enabled) { for (const d of WEAPONS) { if (d.slot > 1) continue; if (vm.prebuild && !EAGER_VM.has(d.id)) { vmLater.push(d); continue; } await brk(); vm.equip(d, P.outfit); } await brk(); vm.equip(wNow().def, P.outfit); }
      if (online) netStart();
      try { gear.begin(online, cfg.net, myId); } catch (e) { console.warn('[gear] begin', e); }
      try { props.begin(online); } catch (e) { console.warn('[props] begin', e); }
      bkCall('begin', online, cfg.net, myId);       // breachable panels whole, their nav strips cut; online it asks the server for the state       // after netStart: the answer to its sync request needs the listener
      running = true; E.running = true; try { beginMatch(profile, Date.now(), Date.now().toString(36) + (++matchSeq)); } catch (e) { console.warn('[eco2] begin', e); }       // [eco2] the match is on: the session streak is at stake
      mode = null; solQ = [];                               // soldiers asked for while the mode starts are built below, one per slice
      if (inspecting) { mode = { id: 'inspect', start() { Object.assign(rules, { autoRespawn: false, regen: false, killFeed: false, friendlyFire: false, playerLoadout: true }); E.respawn(player, { at: null, delay: 0 }); E.hud.set({ timer: null, objective: null, center: '' }); }, update() {}, stop() {} }; mode.start(); }       // [admin-live] the map alone: no bot, no clock, no score
      else if (createMode) { try { mode = createMode(cfg.mode, E, cfg); mode.start(); } catch (e) { console.error('[engine] mode failed to start, using the built-in FFA', e); try { mode && mode.stop && mode.stop(); } catch { /* ignore */ } for (let i = actors.length - 1; i >= 0; i--) if (actors[i] !== player) removeActor(actors[i]); mode = null; } }
      if (!mode && running && tok === startGen) { mode = fallbackMode(E, cfg, t); mode.start(); }
      if (!running || tok !== startGen) throw LOAD_ABORT;   // the mode ended the match while starting
      { const q = solQ; solQ = null;
        for (const a of q) { if (actors.indexOf(a) < 0 || a.sol) continue; await brk(); buildSoldier(a); if (a.sol) { a.sol.root.position.copy(a.pos); solSt.vx = solSt.vz = 0; solSt.yaw = a.yaw; solSt.aimPitch = 0; solSt.grounded = true; solSt.crouch = 0; a.sol.update(0, solSt); a.sol.respawn(); if (!a.alive) a.sol.setVisible(false); } } }
      // bodies that would otherwise be built in the middle of the fight: every zombie type, and online every weapon another player may carry
      if (cfg.mode === 'zombie' && fitMod && fitMod.prepareZombies) { try { await fitMod.prepareZombies(brk); for (const l of [1, 2]) { await brk(); temps.push(createSoldier(scene, { kind: 'zombie', zombieType: 'brute', outfitLod: l })); } } catch (e) { if (e === LOAD_ABORT) throw e; console.warn('[outfit] mutant', e); } }       // the brutes' mutant look: built and its shaders ready before the first frame
      if (cfg.mode === 'zombie') for (const zt of Object.keys(ZOMBIES)) { await brk(); temps.push(createSoldier(scene, { kind: 'zombie', zombieType: zt })); }
      if (online) for (const d of WEAPONS) { if (d.slot > 1) continue; await brk(); createSoldier(null, { weaponId: d.id }).dispose(); }
      if (!player.alive && player.respawnT < 0 && rules.autoRespawn) respawn(player, { at: null, delay: 0 });
      applyAudio(); hud.earn(0);
      loadProgress(0.64, 'audio'); await brk();
      try { if (audio.preload) audio.preload([...new Set(['frag', ...P.ws.map(w => w.def.id), ...actors.map(a => a.weaponId)])]); } catch { /* optional */ }      // recorded sounds of the weapons in this match first (not awaited); [fluid] 'frag': the explosion banks (blast, rumble, debris: 8 buffers) are rendered here by the pump below, not at the first grenade or barrel (40-53 ms frame each time a new one was needed)
      if (typeof audio.pump === 'function') { let left = audio.pump(4); const n0 = left; while (left > 0) { await brk(); left = audio.pump(4); loadProgress(0.64 + 0.06 * (1 - left / n0)); } }
      await warmGpu(h, temps, 0.7, 0.97);
      { const s = temps[0]; s.setColliders(grid.gather(player.pos.x, 1, player.pos.z, 3.2, [])); s.die(0, 1, false, 1); await brk(); for (let i = 0; i < 40; i++) s.update(1 / 60, solSt); }   // JIT the ragdoll solver now, not on the first kill
      for (const s of temps) s.dispose(); temps.length = 0;
      // the frames the player will see first, timed (CPU + GPU): if this machine cannot hold them, step the quality ladder down here, not in the first fight
      for (let step = 0; step < QL.length; step++) {
        let sum = 0; const N = 4;
        for (let k = 0; k < N; k++) { await brk(); const t0 = performance.now(); updateCamera(0); renderer.shadowMap.needsUpdate = k === 0; renderer.info.reset(); post.render(0, k); await gpuIdle(2000); gate(); if (k) sum += performance.now() - t0; }
        if (!autoRes || document.hidden || sum / (N - 1) < 24 || qLevel >= QL.length - 1) break;      // a hidden tab's timings say nothing about this machine
        setQ(qLevel + 1);
      }
      loadStats.quality = qLevel; loadProgress(0.99);
      slowT = 0; pfSkip = 2; pfN = 0; ok = true;
    } catch (e) {
      if (e !== LOAD_ABORT && tok === startGen) {
        if (ctxLost) { console.warn('[engine] load interrupted by a context loss, it restarts when the context is back'); reloadCfg = cfg; stopMatch(); }
        else { console.error('[engine] startMatch failed', e); stopMatch(); hud.show(false); emit('matchEnd', { won: null, title: 'ERREUR', stats: [], credits: 0, xp: 0, error: String(e && e.message || e) }); emit('fatal', { kind: 'start', message: String(e && e.message || e) }); }
      }
    } finally { solQ = null; for (const s of temps) { try { s.dispose(); } catch { /* ignore */ } } }
    if (!ok || tok !== startGen) { if (!loading && loadEv.active) { loadEv.active = false; loadEv.done = false; emit('loading', loadEv); } return; }   // abandoned: whoever stopped it put the rest back
    loading = false; hud.loading(false); loadStats.ms = Math.round(performance.now() - tStart); setGunBuild(true);       // [armes-3p] playing: any other weapon is built in idle time
    loadEv.active = false; loadEv.done = true; loadEv.progress = 1; last = performance.now();
    emit('matchStart', cfg); emit('loading', loadEv);
    if (admPause && !watching && !isPaused()) { admMenu = true; setPause(true); }       // [admin-live] paused while this page loaded: the pause menu (QUITTER LA PARTIE) at once
    if (vmLater.length) { const my = tok; setTimeout(() => idleBuild(my), 3000); }
    if (document.pointerLockElement !== canvas) lock();
  }
  // A restored context comes back empty: three.js would rebuild every program, texture and buffer inside the next frame (the freeze, or the
  // hang, all over again). Rebuild behind the loading screen instead, in the same small steps, at the lowest quality level.
  canvas.addEventListener('webglcontextlost', () => { if (loading && cfg) { reloadCfg = cfg; if (running) stopMatch(); else { startGen++; loading = false; hud.loading(false); } } });
  canvas.addEventListener('webglcontextrestored', async () => {
    try { if (world.restoreGpu) world.restoreGpu(); } catch (e) { console.warn('[engine] world.restoreGpu', e); }
    if (autoRes) setQ(QL.length - 1);
    if (reloadCfg) { const c = reloadCfg; reloadCfg = null; startMatch(c); return; }
    if (loading || !world.id) return;
    const tok = ++startGen, gate = () => { if (tok !== startGen) throw LOAD_ABORT; };
    const brk = async () => { await macro(); gate(); sliceT = performance.now(); }, slice = () => (performance.now() - sliceT > 6 ? brk() : undefined), pause = async ms => { await wait(ms); gate(); sliceT = performance.now(); };
    loading = true; loadEv.active = true; loadEv.done = false; loadEv.progress = 0; loadEv.phase = 'shaders'; loadEv.map = world.id; loadEv.mode = cfg ? cfg.mode : ''; loadEv.online = online; emit('loading', loadEv);
    try { const temps = [createSoldier(scene, {})]; try { await warmGpu({ slice, brk, pause, gate }, temps, 0.02, 0.98); } finally { for (const s of temps) s.dispose(); } }
    catch (e) { if (e !== LOAD_ABORT) console.warn('[engine] re-warm after a context loss failed', e); }
    if (tok !== startGen) { if (!loading && loadEv.active) { loadEv.active = false; emit('loading', loadEv); } return; }
    loading = false; loadEv.active = false; loadEv.done = true; loadEv.progress = 1; last = performance.now(); renderer.shadowMap.needsUpdate = true; emit('loading', loadEv);
  });
  /** Compile every material and upload the first frame while the loading screen is still up (no hitch on the first enemy). */
  function warmup() {
    // HOTFIX (orchestrator, 23 Nov): rendering the whole map unculled in ONE frame hung a player's GPU for over 2 s; Windows then
    // reset the driver (DXGI_ERROR_DEVICE_HUNG), the WebGL context was lost and the screen stayed blank. Disabled until the
    // warm-up is spread over many small frames. Set E.fullWarmup = true to run the old behaviour in tests.
    if (!E.fullWarmup) return;
    try {
      updateCamera(0); const cull = [], hidden = [], extra = [];
      if (cfg.mode === 'zombie') for (const zt of Object.keys(ZOMBIES)) { const s = createSoldier(scene, { kind: 'zombie', zombieType: zt }); s.root.position.set(player.pos.x, player.pos.y, player.pos.z); extra.push(s); }
      scene.traverse(o => { if (o.isLight) return; if (!o.visible) { o.visible = true; hidden.push(o); } if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled) { o.frustumCulled = false; cull.push(o); } });
      proj.warm(true); renderer.shadowMap.needsUpdate = true; renderer.info.reset(); post.render(0, 0); proj.warm(false);
      for (const o of cull) o.frustumCulled = true; for (const o of hidden) o.visible = false;
      { const s = createSoldier(scene, {}); s.root.position.set(player.pos.x, player.pos.y, player.pos.z); s.setColliders(grid.gather(player.pos.x, 1, player.pos.z, 3.2, [])); s.die(0, 1, false, 1); for (let i = 0; i < 40; i++) s.update(1 / 60, solSt); extra.push(s); }   // JIT the ragdoll solver now, not on the first kill
      for (const s of extra) s.dispose();
      renderer.shadowMap.needsUpdate = true;
    } catch (e) { console.warn('[engine] warm-up skipped', e); }
  }
  function stopMatch() {
    setGunBuild(false);       // [armes-3p] back in the menus: a preview builds its weapon at once
    if (loading) { startGen++; loading = false; solQ = null; hud.loading(false); loadEv.active = false; loadEv.done = false; emit('loading', loadEv); }   // a load in flight stops at its next step
    running = false; E.running = false; paused = false; menuOpen = false; E.paused = false;
    if (admPause) setAdmPause(null); admFrozen = false; hud.adminFrozen(false); freeCam.on = false;       // [admin-live]
    if (watching) { watching = false; hud.watchMode(false); try { if (net && net.unwatch) net.unwatch(); else if (cfg && cfg.net && cfg.net.unwatch) cfg.net.unwatch(); } catch { /* closed */ } }
    try { mode && mode.stop && mode.stop(); } catch (e) { console.error('[engine] mode.stop', e); } mode = null;
    E.kit = null; uiHold = false;       // [sabotage]
    if (online || netOff.length) netStop();
    for (const k in held) held[k] = false; P.aim = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    hud.pause(false); hud.show(false); vm.cancelGrenade(); vm.group.visible = false; rules.frozen = false; setPlayClass(false); for (const l of vmLights) l.intensity = 0; torch.intensity = 0; P.torchK = 0; proj.clear(); loot.end(); try { gear.end(); } catch { /* optional */ } lasers.clear(); try { props.end(); } catch { /* optional */ } bkCall('end');
    applyAudio();
  }
  function endMatch(result) {
    if (!running) return; const r = result || {};
    if (watching) { stopMatch(); emit('watchEnd', { why: 'end' }); emit('quit', null); return; }       // [admin-live] an admin watched: no result, no reward, back to the panel
    const wasOnline = online;       // [paye-en-ligne] stopMatch() -> netStop() resets online: read it first, or every online match is paid as offline (x0.5)
    stopMatch();
    try { const pay = settleMatch(profile, r, { online: wasOnline }); r.perf = Math.max(0, +r.perf || 0); r.payout = pay; r.credits = pay.total; r.firstWin = pay.firstWin; if (!pay.dup) { const ev = { total: pay.total, parts: pay.lines.map(l => ({ k: l.k, v: l.v })), mode: cfg && cfg.mode || null, online: wasOnline, won: pay.won, boost: pay.boostN, streak: pay.n, left: false }; emit('payout', ev); try { globalThis.dispatchEvent(new CustomEvent('fz:payout', { detail: ev })); } catch { /* no window */ } } } catch (e) { r.credits = 0; r.payout = null; console.warn('[eco2] payout', e); }       // [eco2] hook for the admin stats: E.on('payout', f) or window 'fz:payout' (nothing is sent anywhere here). Every credit is paid HERE, once, at the end: participation + victory + performance + streak + first win, solo x0.5 (payout.js)
    try { const X = globalThis.FZPlus, b = X && X.xpBonus ? X.xpBonus(r.xp || 0) : 0; if (b > 0) { r.xpPlus = b; r.xp = (r.xp || 0) + b; } } catch { /* [front-plus] +10 % XP while FRONT+ is active (plus-ui.js) */ }
    try { profile.award(r.credits || 0, r.xp || 0); } catch (e) { console.error('[engine] profile.award', e); }
    emit('matchEnd', r);
  }

  /* ---------- frame ---------- */
  let slowT = 0, idle = 0, simMs = 0, renderMs = 0, playCls = false, skipRender = false;
  const setPlayClass = on => { if (on !== playCls) { playCls = on; document.body.classList.toggle('play', on); } };
  const classify = a => { if (a.ghost) return null; if (a.kind === 'zombie') { const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); return d < 32 ? '#9ad04a' : null; } if (!isEnemy(player, a)) return '#7fb2e6'; return a.shotT > 0 || (!(a.crouch > 0.5) && Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) < 24) ? '#e0492f' : null; };       // a crouched enemy shows only when it fires
  const defaultBoard = () => ({ columns: [t('player'), t('kills'), t('deaths')], rows: actors.filter(a => a.kind !== 'zombie').sort((a, b) => b.kills - a.kills).map(a => { const r = [a === player ? t('hud.you') : a.name, a.kills, a.deaths]; r.me = a === player; r.team = a.team; r.alive = a.alive; return r; }) });
  function slowHud() {
    const a = player, w = wNow();
    if (P.clsLang !== i18n.lang + P.cls.id) { P.clsLang = i18n.lang + P.cls.id; P.clsLabel = t('class.' + P.cls.id + '.name').toUpperCase(); }
    hud.vitals(a.hp, a.maxHp, a.armor, a.maxArmor, E.kit && E.kit.label ? E.kit.label : P.clsLabel, a.alive || (!rules.autoRespawn && a.respawnT < 0));       // [sabotage] the side instead of the class
    if (w) hud.weapon(w.def.kind === 'melee' ? '—' : w.ammo, w.def.mag, w.label || (w.label = w.def.name.toUpperCase()), P.reload > 0, w.res);
    if (hud.gear) { if (gear.enabled) hud.gear(-1); else if (P.gear) hud.gear(P.gear.n, P.gear.label, settings.keyLabel ? settings.keyLabel(settings.get('keys.grenade')) : ''); else hud.gear(-1); }
    if (hud.torch) hud.torch(P.torch && a.alive, settings.keyLabel ? settings.keyLabel(settings.get('keys.flashlight')) : '');
    for (let i = 0; i < actors.length; i++) {
      const b = actors[i], want = b !== a && b.alive && !b.ghost && b.kind !== 'zombie' && a.team !== null && b.team === a.team;
      if (want && !b.tag) { b.tag = { x: b.pos.x, y: b.pos.y + 2.05, z: b.pos.z, label: b.tagNote ? b.name + ' · ' + b.tagNote : b.name, color: b.tagNote ? '#e8a628' : '#8fc0f0', small: true }; hud.api.marker('_t' + b.id, b.tag); }       // [sabotage] tagNote: see E.tagNote
      else if (!want && b.tag) { hud.api.marker('_t' + b.id, null); b.tag = null; }
    }
    hud.drawMap(a, actors, classify);
    hud.board(!!held.scoreboard, defaultBoard);
    const lockMsg = isPaused() || locked || uiHold ? null : noLock ? (performance.now() < tipUntil ? t('noLock') : null) : t('hud.lockTip'); hud.lockTip(lockMsg);       // [sabotage] uiHold: no lock tip under the buy screen
    if (watching) specLine();
    else if (!a.alive && !rules.autoRespawn && a.respawnT < 0 && !specTarget) hud.spectate(t('waiting'));
    setPlayClass(!isPaused());
  }
  function frame(ms, dtRaw) {
    const dt = clamp(dtRaw, 0, 0.08), t0 = performance.now(), time = ms / 1000;
    if (running && admPause && !loading) { if (watching) updateCamera(dt); hud.frame(0); }       // [admin-live] paused by an admin: nothing moves, nothing counts down
    else if (running && !paused && !loading) {
      E.time += dt;
      emit('input', dt);      // polled inputs (gamepad: input-pad.js) land in this frame, before the player moves
      updatePlayer(dt);
      updateCamera(dt);
      updateWeapons(dt);
      updateActors(dt);
      try { mode && mode.update(dt); } catch (e) { console.error('[engine] mode.update', e); }
      if (running) {
        emit('tick', dt);
        if (online && net) netTick(dt);
        fx.update(dt); proj.update(dt); try { fire.update(dt); } catch (e) { console.warn('[fire] update', e); } loot.update(dt); try { gear.update(dt); } catch (e) { if (!gxWarned) { gxWarned = true; console.warn('[gear] update', e); } } try { updateLasers(); } catch (e) { console.warn('[engine] laser', e); } try { props.update(dt); } catch (e) { console.warn('[props] update', e); } if (breach) { try { breach.update(dt); } catch (e) { if (!bkWarned) { bkWarned = true; console.warn('[breach] update', e); } } }
        const sp = Math.hypot(P.v.x, P.v.z), D = wNow().def;
        hud.cross(3 + D.spread * 210 * (1 - P.ads) + sp * 0.45 * (1 - P.ads) + P.kick * 7, !(P.ads > 0.7 || !player.alive || vm.scoped));
        hud.frame(dt); hud.markersFrame(camera, vw, vh, player.pos.x, player.pos.y, player.pos.z);
        slowT -= dt; if (slowT <= 0) { slowT = 0.05; slowHud(); }
        if (watching) { player.pos.x = camera.position.x; player.pos.z = camera.position.z; }       // [admin-live] the minimap and the markers centre on the spectator's camera
        try { audio.setListener(camera.position.x, camera.position.y, camera.position.z, player.yaw); } catch { /* optional */ }
      }
    } else if (!running && !loading && world.id) {
      idle += dt * 0.07; vm.group.visible = false; const r = world.size * 0.82;
      const fit = fitFov(62); if (Math.abs(camera.fov - fit) > 0.05) { camera.fov = fit; camera.updateProjectionMatrix(); }
      camera.position.set(Math.cos(idle) * r, 11 + Math.sin(idle * 2) * 1.5, Math.sin(idle) * r); camera.rotation.set(0, 0, 0); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
    }
    vm.tick(dt);
    if (world.id && !loading) { world.update(dt, time, camera.position); if (furnMod) furnMod.update(camera.position); }       // [meubles]
    simMs = performance.now() - t0;
    if (world.id && !skipRender && !loading) {       // the loader draws its own hidden frames; nothing half-built reaches the screen
      if (++shTick % shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
      perfTick(ms);
      renderer.info.reset(); post.render(dt, time);
    }
    renderMs = performance.now() - t0 - simMs;
  }
  let last = performance.now();
  function raf(ms) {
    requestAnimationFrame(raf); if (manual) return;
    const lim = running ? (isPaused() ? 30 : fpsLimit) : (E.menuFps || 10);       // E.menuFps: set by ui-motion.js (menu background)
    if (lim > 0 && ms - lastRender < 1000 / lim - 1.5) return;
    lastRender = ms; const dt = (ms - last) / 1000; last = ms;
    // a frame that throws must not freeze the picture for good: after 20 failures in a row the match is aborted with a visible error
    try { frame(ms, dt); frameErr = 0; } catch (e) { if (++frameErr === 1) console.error('[engine] frame failed', e); if (frameErr >= 20) { frameErr = 0; if (running || loading) fail('frame', e); } }
  }

  /* ---------- public API ---------- */
  const E = {
    running: false, time: 0, cfg: null, rules, actors, player, world, nav, settings, i18n, profile, audio,
    get breach() { return breach; },       // breachable walls (engine-breach.js), for tools and tests
    get paused() { return paused || menuOpen; }, set paused(v) { /* read-only: use the pause action */ },
    /** `loading`: true from startMatch until the match is playable. Progress: on('loading', {active, done, progress 0..1, phase, map, mode, online}). */
    get loadStats() { return loadStats; },
    get loading() { return loading; }, get contextLost() { return ctxLost; },
    /** Extra (not in the contract): give up a stuck load or a broken match; emits 'fatal' ({kind, message}). */
    abort(reason) { if (loading || running) fail('abort', reason); },
    startMatch, endMatch,
    /** [sabotage] kit: what a mode says the player owns (see kitLoadout), null = the profile's loadout. setKit(kit) applies a new one at once. */
    kit: null, setKit,
    /** [sabotage] holdInput(true): a mode's own screen takes the cursor (pointer released, no play input, no pause menu); false gives it back
        (keepFree: without grabbing the pointer again, e.g. when the match is over). */
    holdInput(v, keepFree) {
      v = !!v; if (v === uiHold) return; uiHold = v;
      for (const k in held) held[k] = false; P.aim = false; keyTurn.l = keyTurn.r = keyTurn.u = keyTurn.d = false;
      if (v) { if (document.pointerLockElement === canvas) document.exitPointerLock(); }
      else if (!keepFree && running && !isPaused()) lock();
    },
    get inputHeld() { return uiHold; },
    /** End-of-match flow: drop a load that belongs to a match already over, so the next 'start' is not swallowed by it. */
    stopLoad() { if (loading) stopMatch(); },
    quit() { if (!running) return; try { leaveMatch(profile); emit('payout', { total: 0, parts: [], mode: cfg && cfg.mode || null, online, won: null, boost: 0, streak: 0, left: true }); } catch { /* the streak just stays */ } stopMatch(); emit('quit', null); },       // [eco2] leaving = 0 credits and the session streak is gone
    on(evt, fn) { let s = subs.get(evt); if (!s) subs.set(evt, s = new Set()); s.add(fn); return () => s.delete(fn); },
    addBot(o = {}) {
      const a = makeActor({ id: o.id || 'bot' + (++idSeq), name: o.name || callName(botSeq), team: o.team, weaponId: byId(WEAPONS, o.weaponId) ? o.weaponId : 'ar', hp: o.hp || 100 });
      a.palI = botSeq++; a.ai = newBotAI(o.difficulty || cfg?.difficulty || 'normal', botSeq); a.maxArmor = 0; a.speed = 4.7 * a.wdef.mob;
      a.fit = botFitFor(a);       // an outfit of this match's pool (bot-outfits.js), null = the standard uniform
      return addActor(a, o.at);
    },
    addZombie(o = {}) {
      const type = ZOMBIES[o.type] ? o.type : 'walker', z = ZOMBIES[type];
      const a = makeActor({ id: o.id || 'zom' + (++idSeq), name: o.name || 'Zombie', kind: 'zombie', team: null, weaponId: 'p9', hp: o.hp || z.hp, zType: type });
      a.ai = newZombieAI(type, o, idSeq); a.ai.puppet = !!o.remote; a.speed = a.ai.speed; if (type === 'brute') { a.hScale = 1.12; a.rScale = 1.24; a.body.r = 0.4; a.body.h = 1.95; }
      return addActor(a, o.at);
    },
    /** Cosmetic outfit of an actor (id from OUTFIT_SETS, null = standard uniform). */
    setOutfit(a, id) { if (!a || a.isPlayer || a.kind !== 'soldier') return false; a.fit = id || null; return a.sol ? a.sol.setOutfit(a.fit, { team: a.team }) : true; },
    addRemote(o = {}) {
      let a = actorById(o.id); if (a && a !== player) { if (o.name) a.name = o.name; if (o.team !== undefined) setTeam(a, o.team); if (o.weaponId) setWeapon(a, o.weaponId); return a; }
      a = makeActor({ id: o.id, name: o.name || t('player'), team: o.team, weaponId: byId(WEAPONS, o.weaponId) ? o.weaponId : 'ar', hp: 100, isRemote: true }); a.palI = botSeq++; a.fit = remoteFit(o.id);       // built in its outfit at once (the bots this client then simulates keep it)
      a.ghost = online;       // not there yet: hidden and untouchable until its first state arrives (that client may still be loading)
      return addActor(a, o.at);
    },
    removeActor, clearActors() { for (let i = actors.length - 1; i >= 0; i--) if (actors[i] !== player) removeActor(actors[i]); },
    damage, kill, heal, respawn, setTeam, isEnemy,
    /** [admin-live] The invisible spectator (admin-live-ui.js): follow a player, free camera, previous / next, where the camera is. */
    spectator: {
      get on() { return watching && running; }, get free() { return freeCam.on; }, setFree: v => specFree(v), next: d => nextSpectate(d === -1 ? -1 : 1),
      follow(id) { const a = actors.find(b => b.id === id && b !== player); if (!a) return false; if (freeCam.on) specFree(false); specTarget = a; specS.on = false; specLine(); return true; },
      get target() { return specTarget && !freeCam.on ? { id: specTarget.id, name: specTarget.name } : null; },
      camPos() { return { x: Math.round(camera.position.x * 100) / 100, y: Math.round(camera.position.y * 100) / 100, z: Math.round(camera.position.z * 100) / 100 }; },
      lookAt(x, y, z) { if (!watching) return; specFree(true); freeCam.x = x + 3; freeCam.y = y + 3.2; freeCam.z = z + 3; player.yaw = Math.atan2(freeCam.x - x, freeCam.z - z); player.pitch = -0.6; },
      list() { return actors.filter(b => b !== player && b.kind !== 'zombie' && !b.ghost).map(b => ({ id: b.id, name: b.name, team: b.team, alive: b.alive, hp: Math.max(0, Math.round(b.hp || 0)) })); },
    },
    /** [admin-live] This page's admin states, for tests and tools (orders arrive from the server only). */
    /** [admin-live] The map inspector (map-inspector.js): walk / fly, the view held for a note, the camera pose, a photo of the view. */
    inspector: {
      get on() { return inspecting && running; }, get fly() { return freeCam.on; }, setFly(v) { specFree(!!v); }, get frozen() { return inspFrozen; }, grab() { if (inspecting && running && document.pointerLockElement !== canvas) lock(); }, /* [insp-mouse] grab: after a note is saved */ freeze(v) { inspFrozen = !!v; if (inspFrozen) for (const k in held) held[k] = false; },
      pose() { const c = camera; c.updateMatrixWorld(); c.getWorldDirection(v1); return { x: c.position.x, y: c.position.y, z: c.position.z, yaw: Math.atan2(-v1.x, -v1.z), pitch: Math.asin(clamp(v1.y, -1, 1)), fov: c.fov }; },
      goTo(p) { if (!inspecting || !p) return false; inspFrozen = false; if (!freeCam.on) specFree(true); freeCam.x = p.x; freeCam.y = p.y; freeCam.z = p.z; player.yaw = p.yaw; player.pitch = clamp(p.pitch, -1.5, 1.5); freeCamStep(0); return true; },
      capture(w, q) { post.render(0, 0); const src = renderer.domElement, ww = Math.min(w || 1280, src.width), hh = Math.round(ww * src.height / src.width), o = document.createElement('canvas'); o.width = ww; o.height = hh; o.getContext('2d').drawImage(src, 0, 0, ww, hh); let qq = q || 0.72, url = o.toDataURL('image/jpeg', qq); while (url.length * 0.75 > 150 * 1024 && qq > 0.35) { qq -= 0.08; url = o.toDataURL('image/jpeg', qq); } return url; },
    },
    /** [bugs] bug-report.js: the match as the player sees it, one JPEG data URL of about w px and at most 185 KB (null without a running match). Asked by a click, never per frame. */
    snapshot(w) { if (!running || loading) return null; try { post.render(0, 0); const src = renderer.domElement; let ww = Math.min(w || 1280, src.width), url = ''; for (let k = 0; k < 3; k++, ww = Math.round(ww * 0.8)) { const hh = Math.round(ww * src.height / src.width), o = document.createElement('canvas'); o.width = ww; o.height = hh; o.getContext('2d').drawImage(src, 0, 0, ww, hh); let qq = 0.72; url = o.toDataURL('image/jpeg', qq); while (url.length * 0.75 > 185 * 1024 && qq > 0.35) { qq -= 0.08; url = o.toDataURL('image/jpeg', qq); } if (url.length * 0.75 <= 185 * 1024) break; } return url; } catch { return null; } },
    get inMatch() { return running && !loading; },
    get admin() { return { paused: !!admPause, reason: admPause ? admPause.reason : null, frozen: admFrozen, watching }; },
    /** Blast at a point: radial falloff, cover attenuation, knockback, FX and sound. o = {radius, damage, by, weaponId, self (factor on `by` itself, default 1)}. */
    explode(x, y, z, o) { const q = o || {}; proj.explode(x, y, z, { radius: q.radius, damage: q.damage, by: q.by || null, weaponId: q.weaponId || null, self: q.self, mul: 1 }); },
    /** Remove every live projectile and blast effect (modes call it between rounds). */
    clearProjectiles() { proj.clear(); try { fire.clear(); } catch { /* optional */ } if (!online) { loot.clear(); try { gear.clearRound(); } catch { /* optional */ } try { props.roundReset(); } catch { /* optional */ } bkCall('roundReset'); } },       // the modes call it between rounds; online the server clears the drops
    projectiles: proj,
    /** Extra (not in the contract): full magazines for an actor. */
    refill(a) {
      if (a === player) { for (const w of P.ws) { w.ammo = w.def.mag; w.res = w.def.reserve === undefined ? -1 : w.def.reserve; } if (P.gear) P.gear.n = E.kit ? Math.max(0, E.kit.g | 0) : P.gear.def.mag + (P.gear.def.reserve || 0); P.reload = 0; vm.cancelReload(); }       // [sabotage] the F-1 bought, no more
      else if (a && a.ai && !a.ai.zombie) { a.ai.ammo = a.wdef.mag; a.ai.reloadT = 0; a.ai.refill = true; }
    },
    spawns(team) { return spawnsFor(team); },
    safeSpawn, roundSpots, putAt, sideSpots, startBases,       // [sabotage] round start of Bombe and SABOTAGE: one spot per soldier, the same on every client (sideSpots, startBases: also for the map checks)
    /** [sabotage] A word after a teammate's name tag, in gold (SABOTAGE: who carries the charge); null takes it away. */
    tagNote(a, note) {
      if (!a) return; a.tagNote = note || null;
      if (a.tag) { a.tag.label = a.tagNote ? a.name + ' · ' + a.tagNote : a.name; a.tag.color = a.tagNote ? '#e8a628' : '#8fc0f0'; hud.api.marker('_t' + a.id, a.tag); }
    },
    /** [sabotage] An object a soldier wears on his back (null takes it off); the engine keeps it there when his soldier is rebuilt. */
    carryOn(a, obj) { if (!a) return; if (a.carryObj && a.carryObj !== obj) a.carryObj.removeFromParent(); a.carryObj = obj || null; carrySoldier(a); },
    los: (ax, ay, az, bx, by, bz) => grid.los(ax, ay, az, bx, by, bz),
    hud: hud.api,
    input: { axis: inAxis, held: name => !!held[name], set(name, on) { if (on) { if (!held[name]) { held[name] = true; if (name === 'aim') P.aim = true; onPress(name); } } else { held[name] = false; if (name === 'aim') P.aim = false; } } },
    reward(credits, reason) { const n = Math.round(credits || 0); if (!(n > 0)) return; earned += n; },       // [eco2] performance points only: nothing is shown or paid during the match (payout.js pays at the end)
    get earned() { return earned; },
    /** Dev/test: advance one frame by `ms` with a virtual clock (stops the rAF loop from stepping). Returns the frame cost in ms. */
    debugFrame(ms = 1000 / 60, finish, noRender) { manual = true; vclock += ms; skipRender = !!noRender; const t0 = performance.now(); frame(vclock, ms / 1000); skipRender = false; if (finish) renderer.getContext().finish(); return performance.now() - t0; },
    get device() { return devP; }, setQuality(l) { if (!running) setQ(l); },       // [appareil] profile (tier, reason, refresh) for reports; setQuality: after a graphics reset
    get perf() { return { sim: simMs, render: renderMs, qLevel, pixelRatio: renderer.getPixelRatio(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, navNodes: nav.nodes, solids: grid.size, unstuck: stats.unstuck, pathSearches: nav.searches }; },
    setQuality: setQ, loadMap, lock,
    internals: { P, grid, nav, mover, vm, renderer, scene, camera, hud, loot, props, gear, switchW, startReload, wNow, post, get mode() { return mode; } },       // post: the replay video renders at its own size (replay-export.js)
  };
  ai.setEngine(E);
  globalThis.FZGame = E;       // [admin-live] admin-live-ui.js (loaded for admins only) and server-notice.js (maintenance) reach the running engine here
  E.on('spawn', e => { if (e.actor === player) { try { gear.onSpawn(); } catch (x) { console.warn('[gear] spawn', x); } } });
  E.on('kill', e => { try { gear.onDeath(e.victim); } catch { /* optional */ } });
  E.on('damage', e => { try { gear.onDamage(e.victim); } catch { /* optional */ } });
  E.on('shot', e => { gear.onShot(e); });
  // spawn protection after a respawn (engine-guard.js, rules in spawn-guard.js shared with the server); without it nothing changes
  import('./engine-guard.js?v=rc10.22').then(m => { guard = m.createGuard({ E, scene, hudRoot, t, i18n }); E.spawnGuard = guard; }).catch(e => { guard = null; console.warn('[guard] spawn protection unavailable', e && e.message); });
  // [chute] fall damage (engine-fall.js, rules in fall-rules.js shared with the server); without it nothing changes
  import('./engine-fall.js?v=rc10.22').then(m => { fall = m.createFall({ E, P, player, scene, hud, t, isOnline: () => online, getNet: () => net, damage }); E.fall = fall; }).catch(e => { fall = null; console.warn('[chute] fall damage unavailable', e && e.message); });
  { // per-weapon record: kills and headshots of the match, saved once at its end
    let tally = {};
    E.on('matchStart', () => { tally = {}; });
    E.on('kill', e => { if (e.killer !== player || e.victim === player || !e.weaponId) return; const s = tally[e.weaponId] || (tally[e.weaponId] = { kills: 0, heads: 0 }); s.kills++; if (e.head) s.heads++; });
    E.on('matchEnd', r => { try { if (profile.creditWeapons) profile.creditWeapons(tally, r && r.won === true ? player.weaponId : null); } catch (e) { console.warn('[engine] weapon record', e); } tally = {}; });
  }
  applyGraphics(); applyAudio(); applyMouse();
  requestAnimationFrame(raf);
  return E;
}

/* ---------- built-in fallback mode: FFA against bots (used when modes.js is missing or broken) ---------- */
function fallbackMode(E, cfg, t) {
  const LIMIT = 20, off = [], guns = ['ar', 'smg', 'ar', 'sg', 'lmg', 'ar', 'sr', 'smg', 'p9'];
  let time = 240, sec = -1, kills = 0, deaths = 0, heads = 0, credits = 0, done = false;
  const finish = won => { if (done) return; done = true; E.endMatch({ won, title: t(won ? 'end.win' : 'end.timeUp'), stats: [{ label: t('end.kills'), value: kills }, { label: t('end.deaths'), value: deaths }, { label: t('end.headshots'), value: heads }], perf: credits, xp: kills * 90 + (won ? 500 : 120) }); };       // [eco2]
  const score = () => E.hud.set({ left: { label: t('eliminations'), value: kills + ' / ' + LIMIT, color: '#fff' } });
  return {
    id: 'fallback-ffa',
    start() {
      Object.assign(E.rules, { friendlyFire: false, autoRespawn: true, respawnDelay: 3, regen: false, playerLoadout: true });       // [no-regen]
      const n = Math.max(0, Math.min(12, Number.isFinite(+cfg.bots) ? Math.round(+cfg.bots) : 7));
      for (let i = 0; i < n; i++) E.addBot({ team: null, weaponId: guns[i % guns.length], difficulty: cfg.difficulty || 'normal', hp: 100 });
      E.respawn(E.player, { at: null, delay: 0 });
      off.push(E.on('kill', e => {
        if (e.victim === E.player) deaths++;
        if (e.killer !== E.player || e.victim === E.player) return;
        kills++; if (e.head) heads++; const c = Math.max(1, matchPay(25 + (e.head ? 10 : 0))); credits += c; score();       // [eco2] points, no popup
        if (kills >= LIMIT) setTimeout(() => finish(true), 350);
      }));
      score(); E.hud.set({ timer: time, objective: null, center: '' });
    },
    update(dt) { if (done) return; time -= dt; const s = Math.ceil(time); if (s !== sec) { sec = s; E.hud.set({ timer: Math.max(0, time) }); } if (time <= 0) finish(false); },
    stop() { for (const f of off) f(); off.length = 0; },
  };
}
