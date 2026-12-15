'use strict';
/* FRONT ZERO: static host + authoritative room referee. Run: node server.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT) || 8080;
const ROOT = fs.realpathSync.native(path.resolve(__dirname, '..'));
const SERVER_DIR = fs.realpathSync.native(__dirname);
// Internet hosting only (unset on a LAN). FZ_ORIGINS: comma-separated page origins allowed to open the game socket.
// FZ_TRUST_PROXY=1: behind a host's proxy, read the player's address from X-Forwarded-For for the per-address limit.
const ORIGINS = new Set((process.env.FZ_ORIGINS || '').split(',').map(s => s.trim().toLowerCase().replace(/\/$/, '')).filter(Boolean));
const TRUST_PROXY = process.env.FZ_TRUST_PROXY === '1';
// Test-only multiplier for game timers (0.02 to 1). Fire-rate limits are never scaled.
const SCALE = Math.min(1, Math.max(0.02, Number(process.env.FZ_TIME_SCALE) || 1));
const T = ms => Math.max(1, ms * SCALE);

const MAX_PLAYERS = 12, MAX_ROOMS = 200, MAX_PER_IP = 32, MAX_PAYLOAD = 8192;
// [cinquante] Zone up to 50 soldiers (humans + bots, player 29/11): room option zs (2..50). Its humans are capped lower for the free host's CPU
// (measured on the dev PC with 16 humans + 34 bots; FZ_ZONE_HUMANS overrides). A room above 12 takes only clients that announced z50 (older pages: client_outdated).
const ZONE_MAX = 50, ZONE_HUMANS = Math.max(MAX_PLAYERS, Math.min(ZONE_MAX, Number(process.env.FZ_ZONE_HUMANS) || 16));
const zsOf = room => (room && room.mode === 'zone' && Number.isInteger(room.zs) && room.zs > 0 ? room.zs : 0);
const bigZone = room => zsOf(room) > MAX_PLAYERS;
const capOf = room => (bigZone(room) ? Math.min(zsOf(room), ZONE_HUMANS) : MAX_PLAYERS);       // seats for humans in this room
const zsOk = v => Number.isInteger(v) && v >= 2 && v <= ZONE_MAX;
const TICK_MS = 50, HEARTBEAT_MS = 15000, UNJOINED_TTL = 120000;
const SOFT_BUFFER = 512 * 1024, HARD_BUFFER = 4 * 1024 * 1024;

// Must stay in sync with ALL_WEAPONS in data.js and CLASSES in data.js. At start-up the table is refreshed from data.js when this
// Node version can import it (see syncWeapons below); the literal values are the fallback.
// kind: hitscan (default) | melee | projectile | thrown. proj: blast radius (0 = direct hit only), speed, fuse, self-damage factor.
const WEAPONS = {
  p9:    { dmg: 26,  rpm: 380,  pellets: 1,  range: 32,  hs: 1.7, mag: 14,  reload: 1.1 },
  hp:    { dmg: 48,  rpm: 220,  pellets: 1,  range: 38,  hs: 1.8, mag: 7,   reload: 1.5 },
  rev:   { dmg: 62,  rpm: 150,  pellets: 1,  range: 42,  hs: 1.9, mag: 6,   reload: 2.2 },
  mp:    { dmg: 16,  rpm: 950,  pellets: 1,  range: 18,  hs: 1.4, mag: 20,  reload: 1.3 },
  knife: { dmg: 75,  rpm: 110,  pellets: 1,  range: 2.1, hs: 1,   mag: 1,   reload: 0, kind: 'melee' },
  ar:    { dmg: 24,  rpm: 640,  pellets: 1,  range: 48,  hs: 1.6, mag: 30,  reload: 1.7 },
  car:   { dmg: 22,  rpm: 780,  pellets: 1,  range: 44,  hs: 1.6, mag: 30,  reload: 1.5 },
  akr:   { dmg: 31,  rpm: 560,  pellets: 1,  range: 46,  hs: 1.6, mag: 30,  reload: 1.9 },
  brst:  { dmg: 28,  rpm: 900,  pellets: 1,  range: 55,  hs: 1.7, mag: 30,  reload: 1.8, burst: 3, burstGap: 0.24 },
  bat:   { dmg: 44,  rpm: 420,  pellets: 1,  range: 70,  hs: 1.7, mag: 20,  reload: 2.1 },
  smg:   { dmg: 17,  rpm: 900,  pellets: 1,  range: 24,  hs: 1.4, mag: 36,  reload: 1.4 },
  pdw:   { dmg: 15,  rpm: 1080, pellets: 1,  range: 20,  hs: 1.4, mag: 40,  reload: 1.5 },
  hsmg:  { dmg: 24,  rpm: 620,  pellets: 1,  range: 28,  hs: 1.5, mag: 25,  reload: 1.6 },
  sg:    { dmg: 14,  rpm: 95,   pellets: 9,  range: 15,  hs: 1.3, mag: 6,   reload: 2.2 },
  asg:   { dmg: 11,  rpm: 300,  pellets: 8,  range: 13,  hs: 1.3, mag: 8,   reload: 2.6 },
  dbs:   { dmg: 17,  rpm: 220,  pellets: 10, range: 11,  hs: 1.3, mag: 2,   reload: 1.9 },
  lmg:   { dmg: 27,  rpm: 620,  pellets: 1,  range: 52,  hs: 1.5, mag: 75,  reload: 3.2 },
  mini:  { dmg: 16,  rpm: 1500, pellets: 1,  range: 40,  hs: 1.3, mag: 200, reload: 4.6, spin: 0.6 },
  dmr:   { dmg: 58,  rpm: 260,  pellets: 1,  range: 95,  hs: 1.9, mag: 12,  reload: 2 },
  sr:    { dmg: 200, rpm: 48,   pellets: 1,  range: 120, hs: 2,   mag: 5,   reload: 2.6 },
  hsr:   { dmg: 320, rpm: 30,   pellets: 1,  range: 160, hs: 2,   mag: 4,   reload: 3.4 },
  rl:    { dmg: 140, rpm: 40,   pellets: 1,  range: 200, hs: 1,   mag: 1,   reload: 2.8, reserve: 4,  kind: 'projectile', proj: { radius: 5.5, speed: 46, fuse: 6,   self: 0.6 } },
  gl:    { dmg: 95,  rpm: 110,  pellets: 1,  range: 120, hs: 1,   mag: 6,   reload: 3.2, reserve: 12, kind: 'projectile', proj: { radius: 4.2, speed: 30, fuse: 2.2, self: 0.6 } },
  xbow:  { dmg: 95,  rpm: 38,   pellets: 1,  range: 140, hs: 2,   mag: 1,   reload: 1.6, kind: 'projectile', proj: { radius: 0, speed: 90, fuse: 8, self: 0 } },
  frag:  { dmg: 120, rpm: 45,   pellets: 1,  range: 40,  hs: 1,   mag: 1,   reload: 0.9, reserve: 1,  kind: 'thrown', proj: { radius: 5, speed: 19, fuse: 2.6, self: 1 } },
};
// Derived referee limits per weapon:
//  rate/cap  token bucket for shots: +15 % over the legal sustained rate. Burst weapons get one burst of credit, the minigun a
//            jitter allowance, single-shot weapons (rocket, bolt, grenade) one round per reload.
//  ttl       how long a shot can still produce a hit (ms): 1.5 s for bullets, the flight time for bolts
//  maxMul    cap on one hit, as a multiple of dmg: the headshot factor, or 2 for a knife in the back
//  life      rounds per life (mag + reserve) for weapons with limited spare ammunition
function prepWeapon(w) {
  const rps = w.rpm / 60, kind = w.kind || 'hitscan', pr = w.proj || null;
  w.kind = kind; w.blast = !!(pr && pr.radius > 0);
  if (w.burst > 1) { w.rate = w.burst / ((w.burst - 1) / rps + (w.burstGap || 0)) * 1.15; w.cap = w.burst + 1; }
  else if (w.mag === 1 && kind !== 'melee') { w.rate = 1.15 / Math.max(w.reload || 0, kind === 'thrown' ? 1 / rps : 0, 0.3); w.cap = 1.2; }
  else { w.rate = rps * 1.15; w.cap = Math.max(2, Math.ceil(rps * 0.2)); }
  w.ttl = pr ? Math.min(12000, (pr.fuse || 2) * 1000 + 600) : kind === 'melee' ? 700 : CREDIT_TTL;
  w.maxMul = kind === 'melee' ? 2 : w.hs;
  w.life = w.reserve === undefined ? Infinity : w.mag + w.reserve;
  return w;
}
const CLASSES = {
  assaut:    { hp: 100, armor: 60 },
  eclaireur: { hp: 90,  armor: 15 },
  lourd:     { hp: 130, armor: 70 },
  medic:     { hp: 100, armor: 30 },       // [medic] its perk (faster medical use, +1 carried) lives in gear-data.js CLASS_PERK, read by gear-referee.js from p.cls
};
const HP_REGEN = false;       // [no-regen] owner 1/12/2026: health never regenerates by itself in any mode; only items bring it back
const MODES = new Set(['ffa', 'tdm', 'dom', 'bomb', 'zombie']);
const TEAM_MODES = new Set(['tdm', 'dom', 'bomb']);
const MODE_RULES = {
  ffa: { limit: 60, time: 960000 }, tdm: { limit: 150, time: 1200000 }, dom: { limit: 400, time: 1200000 },       // [bots] matches about twice as long (player, 29/11); modes.js ONLINE_LIMIT shows the same numbers
};
const BOMB = { freeze: 5000, round: 100000, fuse: 40000, plant: 3000, defuse: 5000, gap: 5000, win: 9, half: 8, defuseR: 3.5 };       // [bots] first to 9, sides swap after 8 (was 5 / 4)
// [sabotage] SABOTAGE plays Bombe's rounds with its own numbers (sabotage-referee.js RULES) plus a solde, purchases and kits
const BOMBISH = new Set(['bomb', 'sabotage']);
// [bombe-eco] the « economy » matches: SABOTAGE, and Bombe when every human in it announced it (be: 1); m.eco is set at the match start
const ECO = m => !!Sab && Sab.ecoM(m);
const RB = m => (ECO(m) ? Sab.rulesOf(m.mode) : BOMB);       // [bombe-eco] Bombe with the solde: its own numbers, a 15 s freeze to buy
/** [bombe-eco] Planting and defusing: the feet within this height of the site's floor (or the bomb's), never through a floor or a ceiling
    (mirrors sabotage-rules.js SITE_DY and modes.js). */
const SITE_DY = 1.8;
const ZOMBIE = { waves: 10, gap: 12000, first: 5000, bleed: 30000, revive: 3000, reviveR: 3, maxHit: 50 };
const DOM = { capture: 8000, radius: 6 };
const RESPAWN_MS = 3000, MAX_SPEED = 25, MAX_RAY = 185, CREDIT_TTL = 1500, ASSIST_MS = 10000;
// Explosions: a splash hit must name a victim within the blast radius (+ SPLASH_SLACK m for lag) of a detonation the shooter reported
// less than BOOM_TTL ms ago, and one detonation can hurt at most SPLASH_CAP victims, each once.
const SPLASH_SLACK = 2.5, SPLASH_CAP = 12, BOOM_TTL = 1500, MELEE_SLACK = 3;
for (const id of Object.keys(WEAPONS)) prepWeapon(WEAPONS[id]);
// Balance lives in data.js (an ES module): refresh the table from it when this Node can import it; otherwise the literals above stand.
(function syncWeapons() {
  let url; try { url = require('url').pathToFileURL(path.join(__dirname, '..', 'data.js')).href; } catch { return; }
  import(url).then(mod => {
    const list = mod && Array.isArray(mod.ALL_WEAPONS) ? mod.ALL_WEAPONS : null; if (!list) return;
    let n = 0;
    for (const d of list) {
      if (!d || typeof d.id !== 'string' || !/^[a-z0-9]{1,8}$/.test(d.id) || !(d.dmg > 0) || !(d.rpm > 0) || !(d.range > 0) || !(d.mag > 0)) continue;
      const w = { dmg: d.dmg, rpm: d.rpm, pellets: Math.max(1, d.pellets | 0), range: d.range, hs: d.hs > 0 ? d.hs : 1, mag: d.mag, reload: d.reload > 0 ? d.reload : 0 };
      if (d.burst > 1) { w.burst = d.burst | 0; w.burstGap = d.burstGap > 0 ? d.burstGap : 0; }
      if (d.reserve !== undefined && d.reserve >= 0) w.reserve = d.reserve | 0;
      if (d.kind === 'melee' || d.kind === 'projectile' || d.kind === 'thrown') w.kind = d.kind;
      if (d.proj && d.proj.speed > 0) w.proj = { radius: d.proj.radius > 0 ? d.proj.radius : 0, speed: d.proj.speed, fuse: d.proj.fuse > 0 ? d.proj.fuse : 3, self: d.proj.self >= 0 ? d.proj.self : 1 };
      if ((w.kind === 'projectile' || w.kind === 'thrown') && !w.proj) continue;
      if (d.flame && d.flame.dps > 0 && d.flame.t > 0) w.flame = { dps: d.flame.dps, t: d.flame.t };
      WEAPONS[d.id] = prepWeapon(w); n++;
      if (d.slot === 1) SIDEARMS.add(d.id);
    }
    console.log(`weapon table: ${n} weapons read from data.js`);
  }).catch(() => { console.log('weapon table: data.js not importable here, using the built-in values'); });
})();
// Attachments: what fits each weapon. Must stay in sync with WEAPON_SLOTS in attachments.js (a test compares them); this server is deployed without that file.
// No attachment changes damage or rate of fire, so the shot limits stay as they are; only the magazine size depends on them.
// [admin-live] second wave of accessories (attachments.js: one long magazine 'ext'; grips stub, hstop, bipod; sights mrd, x2, x3, x6): the client table
// (.handoff/attach2/scripts/table.mjs <game> server) plus every id the first wave allowed, 'fast' included where it was (the rc4 client still sends it).
const ATT_ALLOW = Object.fromEntries(Object.entries({
  p9: 'dot mrd sup comp ext laser fast', hp: 'dot mrd sup comp ext laser fast', rev: 'dot mrd laser', mp: 'dot mrd sup comp ext laser fast',
  ar: 'dot mrd holo x2 x3 x4 sup comp hider ext vg ag stub hstop bipod laser fast', car: 'dot mrd holo x2 x3 x4 sup comp hider ext vg ag stub hstop bipod laser fast',
  akr: 'dot mrd holo x2 x3 x4 sup comp hider ext vg ag stub hstop bipod laser fast', brst: 'dot mrd holo x2 x3 x4 sup comp hider ext vg ag stub hstop laser fast',
  bat: 'dot mrd holo x2 x3 x4 x6 sup comp hider ext vg ag stub hstop bipod laser fast', smg: 'dot mrd holo x2 sup comp hider ext vg ag laser fast',
  pdw: 'dot mrd holo x2 sup comp hider ext vg ag stub hstop laser fast', hsmg: 'dot mrd holo x2 sup comp hider ext vg ag stub hstop laser fast', sg: 'dot mrd holo comp hider ext laser',
  asg: 'dot mrd holo comp hider ext vg ag stub hstop laser fast', dbs: 'dot mrd laser', lmg: 'dot mrd holo x2 x3 x4 comp hider ext laser', mini: 'dot mrd holo laser',
  dmr: 'dot mrd holo x3 x4 x6 sup comp hider ext vg ag stub hstop laser fast', sr: 'sup comp ext laser bipod fast', hsr: 'comp laser fast', rl: 'laser', gl: 'dot mrd holo laser',
  xbow: 'dot mrd x3 x4 x6 laser', bpc: 'dot mrd holo x2 x3 x4 sup comp hider ext vg ag stub hstop bipod laser fast', cqc: 'dot mrd holo x2 sup comp hider ext vg ag stub hstop laser fast',
  hbr: 'dot mrd holo x3 x4 x6 sup comp hider ext vg ag stub hstop bipod laser fast', ssr: 'dot mrd holo x2 x3 x4 ext vg ag stub hstop bipod laser fast',
  dsmg: 'dot mrd holo x2 sup comp hider vg ag laser', ssmg: 'dot mrd holo x2 ext vg ag stub hstop laser fast', fsmg: 'dot mrd sup comp hider ext laser fast', lsg: 'dot mrd laser',
  dsg: 'dot mrd holo comp hider vg ag stub hstop laser', sawn: 'laser', bplmg: 'dot mrd holo x2 x3 x4 comp hider ext laser', dlmg: 'dot mrd holo x2 comp hider laser',
  lsr: 'dot mrd x3 x4 x6 laser', asr: 'comp ext laser bipod fast', scout: 'sup comp ext laser bipod fast', bp: 'dot mrd sup comp ext laser fast', p22: 'dot mrd ext laser fast',
  lsp: 'dot mrd comp ext laser fast', flame: 'laser', bow: 'laser', flare: 'laser',
}).map(([k, v]) => [k, new Set(v.split(' '))]));
const ATT_SLOT = { dot: 'o', mrd: 'o', holo: 'o', x2: 'o', x3: 'o', x4: 'o', x6: 'o', sup: 'm', comp: 'm', hider: 'm', ext: 'g', fast: 'g', vg: 'u', ag: 'u', stub: 'u', hstop: 'u', bipod: 'u', laser: 'r' };
/** A clean copy of a list of attachments, or null when it is not legal on this weapon. */
function attClean(id, list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list) || list.length > 5) return null;
  const allow = ATT_ALLOW[id], seen = new Set(), out = [];
  for (const a of list) {
    if (typeof a !== 'string' || !allow || !allow.has(a) || seen.has(ATT_SLOT[a])) return null;
    seen.add(ATT_SLOT[a]); out.push(a);
  }
  return out;
}
const attMag = (w, att) => (att && att.includes('ext') ? Math.max(w.mag + 1, Math.round(w.mag * 1.35)) : w.mag);
const RELAY_ACTIONS = new Set(['reload', 'emote', 'chat', 'jump', 'marker']);
const LIMITS = {
  state: [30, 40], shot: [40, 40], hit: [120, 120], action: [40, 60], boom: [8, 12],
  lobby: [8, 16], join: [2, 5], ping: [2, 5], all: [200, 300], err: [10, 20], loot: [20, 30], prop: [40, 60], gx: [30, 45], flow: [6, 12],
};

/* ---------- static files ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream',
  '.webmanifest': 'application/manifest+json',
};
const isInside = (dir, p) => p === dir || p.startsWith(dir + path.sep);
const samePath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
const insideFold = (dir, p) => process.platform === 'win32' ? isInside(dir.toLowerCase(), p.toLowerCase()) : isInside(dir, p);

function resolveStatic(rawUrl) {
  let pathname;
  try { pathname = decodeURIComponent(String(rawUrl).split(/[?#]/)[0]); } catch { return null; }
  if (!pathname.startsWith('/') || /[\0\\:*?"<>|]/.test(pathname)) return null;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const segs = pathname.split('/').filter(Boolean);
  for (const s of segs) {
    // Leading dot covers dotfiles and traversal; trailing dot/space and ~ cover Windows aliases.
    if (s.startsWith('.') || /[. ]$/.test(s) || s.includes('~')) return null;
  }
  if (!segs.length || ['server', 'node_modules'].includes(segs[0].toLowerCase())) return null;
  const type = MIME[path.extname(segs[segs.length - 1]).toLowerCase()];
  if (!type) return null;
  const full = path.resolve(ROOT, ...segs);
  if (!insideFold(ROOT, full)) return null;
  let real;
  try { real = fs.realpathSync.native(full); } catch { return null; }
  if (!insideFold(ROOT, real) || insideFold(SERVER_DIR, real) || samePath(real, SERVER_DIR)) return null;
  // Re-check the resolved path so a symlink cannot reach a dot directory.
  if (path.relative(ROOT, real).split(path.sep).some(s => s.startsWith('.'))) return null;
  return { file: real, type };
}

const server = http.createServer((req, res) => {
  try { if (Visits) Visits.mark(req, res); } catch { /* a header only */ }       // [visites] /api/ answers carry Server-Timing: fzv (the page sends its visit only to a server that counts them)
  try { if (Maint && Maint.http(req, res)) return; } catch (e) { console.error('maintenance http', e); }       // /api/maint and /api/maint/live (maint-server.js)
  try { if (MapNotes && MapNotes.http(req, res)) return; } catch (e) { console.error('map notes http', e); }       // /api/admin/mapnotes, /api/mapnotes/* (mapnotes-server.js)       // /api/maint and /api/maint/live (maint-server.js)
  try { if (Stats && Stats.http(req, res)) return; } catch (e) { console.error('stats http', e); }       // /api/stats/*, /api/admin/stats (stats-server.js)
  try { if (Visits && Visits.http(req, res)) return; } catch (e) { console.error('visits http', e); }       // [visites] /api/visit, /api/admin/visits (visits-server.js)
  try { if (Bugs && Bugs.http(req, res)) return; } catch (e) { console.error('bug reports http', e); }       // /api/bug, /api/bug/mine, /api/admin/bugs, /api/bugs/* (bugs-server.js)
  try { if (Online && Online.http(req, res)) return; } catch (e) { console.error('room list http', e); }       // /api/ping and /api/rooms (room-list.js)
  try { if (Front && Front.http(req, res)) return; } catch (e) { console.error('front http', e); }       // /api/front and /api/front/me (front-war.js)
  try { if (Accounts && Accounts.http(req, res)) return; } catch (e) { console.error('accounts http', e); }       // /api/auth/*, /api/me, /api/account (account-server.js)
  const headers = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  const fail = (code, text) => { res.writeHead(code, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' }); res.end(req.method === 'HEAD' ? undefined : text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return fail(405, 'Method not allowed'); }
  const hit = resolveStatic(req.url);
  if (!hit) return fail(404, 'Not found');
  fs.stat(hit.file, (err, st) => {
    if (err || !st.isFile()) return fail(404, 'Not found');
    res.writeHead(200, { ...headers, 'Content-Type': hit.type, 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(hit.file);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
});

/* ---------- helpers ---------- */
const rooms = new Map();
const ipCount = new Map();
let nextId = 1;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = v => Math.round(v * 100) / 100;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const other = t => (t === 'A' ? 'B' : 'A');
const validMap = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(v);

function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  return v.slice(0, max * 4).normalize('NFKC').replace(/[\p{C}<>&"'`\\/]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
}
const cleanName = v => cleanText(v, 16) || 'Soldat';

function makeCode() {
  for (let tries = 0; tries < 50; tries++) {
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
}

function take(p, key) {
  const [rate, cap] = LIMITS[key], now = Date.now();
  const b = p.limits[key] || (p.limits[key] = { n: cap, at: now });
  b.n = Math.min(cap, b.n + (now - b.at) / 1000 * rate); b.at = now;
  if (b.n < 1) return false;
  b.n -= 1; return true;
}

let Relay = null;       // compact protocol and write coalescing (net-relay.js at the root); the server runs without it
function raw(p, text, volatile) {
  const ws = p.ws;
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > HARD_BUFFER) { ws.terminate(); return; }
  if (volatile && ws.bufferedAmount > (Relay ? Relay.softLimit(p) : SOFT_BUFFER)) return;
  if (Relay) Relay.cork(p);
  ws.send(text, err => { if (err) { /* socket closing: close handler cleans up */ } });
}
const send = (p, o) => raw(p, JSON.stringify(o));
function all(room, o, except) {
  if (room.watchers && room.watchers.size && Live) Live.mirror(room, o);       // [admin-live] the invisible spectators get what the room gets
  if (Relay && o.t === 'shot') return Relay.shot(room, o, except);
  const s = JSON.stringify(o);
  for (const q of room.players.values()) if (q !== except) raw(q, s);
}
const notify = (room, type, data, except) => all(room, { t: 'action', type, data, from: null }, except);

function reject(p, code) {
  if (take(p, 'err')) send(p, { t: 'error', code });
}
function strike(p, code) {
  const now = Date.now();
  if (now - p.strikeAt > 10000) { p.strikes = 0; p.strikeAt = now; }
  p.strikes++;
  if (code) reject(p, code);
  if (p.strikes > 100) p.ws.close(1008, 'abuse');
}

/* ---------- room views ---------- */
const publicPlayer = q => ({ id: q.id, name: q.name, ready: q.ready, team: q.team, status: q.status, cls: q.cls, ...(q.att ? { att: q.att } : null), ...(q.fin ? { fin: q.fin } : null), ...(q.fit ? { fit: q.fit } : null), ...(q.bot ? { bot: 1 } : null) });
function roomView(room) {
  return {
    code: room.code, hostId: room.hostId, mode: room.mode === 'zone' && room.sq > 1 ? 'zone' + room.sq : room.mode, map: room.map, state: room.state, maxPlayers: capOf(room), ...(room.mode === 'zone' ? { zs: zsOf(room) } : null),       // zs [cinquante]: soldiers asked for (0: the map's count); 'zone2'..'zone4': Zone in squads (data.js MODES; only clients that know squads sit in such a room)
    players: [...room.players.values()].map(publicPlayer), domPoints: room.domPoints, sites: room.sites, ...(Online ? Online.view(room) : null),
    ...(room.match && ECO(room.match) && room.mode === 'bomb' ? { eco: 1 } : null),       // [bombe-eco] this Bombe match is played with the solde (start, late join)
  };
}
function sendRoom(room) {
  const view = roomView(room);
  for (const q of room.players.values()) send(q, { t: 'room', ...view, you: q.id });
  if (room.watchers && room.watchers.size) for (const w of room.watchers.values()) send(w, { t: 'room', ...view, you: w.id, watch: 1 });
}
function timeLeft(m) {
  if (BOMBISH.has(m.mode) || m.mode === 'zombie') return Math.max(0, Math.round(m.phaseEnds - Date.now()));       // [sabotage]
  return Math.max(0, Math.round(m.endsAt - Date.now()));
}
function scoreView(room) {
  const m = room.match;
  return {
    mode: room.mode, teams: m ? { ...m.teamScore } : { A: 0, B: 0 }, timeLeft: m ? timeLeft(m) : 0,
    players: [...room.players.values()].map(q => ({ id: q.id, team: q.team, kills: q.kills, deaths: q.deaths, assists: q.assists, score: q.score, status: q.status })),
    points: m && m.points ? m.points.map(c => ({ x: c.x, y: c.y, z: c.z, r: c.r, owner: c.owner, progress: r2(c.progress) })) : undefined,
    wave: m && m.mode === 'zombie' ? m.wave : undefined, remaining: m && m.mode === 'zombie' ? m.remaining : undefined,
  };
}
const sendScore = room => all(room, { t: 'score', ...scoreView(room) });
function roundView(room, extra) {
  const m = room.match;
  const v = { mode: m.mode, phase: m.phase, timeLeft: timeLeft(m) };
  if (BOMBISH.has(m.mode)) {       // [sabotage]
    Object.assign(v, { round: m.round, attackers: m.attackers, defenders: other(m.attackers), wins: { ...m.teamScore }, bomb: m.bomb ? { site: m.bomb.site, x: m.bomb.x, y: m.bomb.y, z: m.bomb.z } : null });
    if (ECO(m)) Object.assign(v, Sab.roundExtra(room));       // [sabotage] buy window left, rounds to win, half; [bombe-eco] ECO
  } else if (m.mode === 'zombie') {
    Object.assign(v, { wave: m.wave, totalWaves: ZOMBIE.waves, remaining: m.remaining });
  }
  return { ...v, ...extra };
}
const sendRound = (room, extra) => all(room, { t: 'round', ...roundView(room, extra) });

/* ---------- teams ---------- */
function teamCount(room, t) { let n = 0; for (const q of room.players.values()) if (q.team === t) n++; return n; }
const smaller = room => (teamCount(room, 'A') <= teamCount(room, 'B') ? 'A' : 'B');
function normalizeTeams(room) {
  for (const q of room.players.values()) {
    if (room.mode === 'ffa' || room.mode === 'zone') q.team = null;
    else if (room.mode === 'zombie') q.team = 'A';
    else if (q.team !== 'A' && q.team !== 'B') q.team = null;
  }
}
function balance(room) {
  normalizeTeams(room);
  if (!TEAM_MODES.has(room.mode)) return;
  for (const q of room.players.values()) if (!q.team) q.team = smaller(room);
  for (;;) {
    const a = teamCount(room, 'A'), b = teamCount(room, 'B');
    if (Math.abs(a - b) <= 1) return;
    const big = a > b ? 'A' : 'B';
    const list = [...room.players.values()].filter(q => q.team === big);
    const mover = list.reverse().find(q => q.id !== room.hostId) || list[0];
    mover.team = other(big);
  }
}

/* ---------- player life ---------- */
function resetLife(p) {
  const c = CLASSES[p.cls];
  p.hp = c.hp; p.maxHp = c.hp; p.armor = c.armor; p.status = 'alive'; p.snap = true;
  p.respawnAt = 0; p.bleedAt = 0; p.regenAt = 0; p.damageBy.clear(); p.credits.length = 0; p.revive = null;
  p.used = {};      // rounds fired this life with limited-reserve weapons (live projectiles and detonations outlive their owner on purpose)
  p.inv = null; p.life = (p.life | 0) + 1;      // what this life carries (reported by loot-aware clients, then kept by the server); null = older client
  p.gx = null; p.maxArmor = c.armor;            // equipment of this life (gear-referee.js); the client announces its loadout after each spawn
  p.sgUntil = 0;                                // spawn protection (spawn-guard.js): only a respawn starts it, never a match start or a revive
  if (Sab && p.room && p.room.eco) Sab.life(p);       // [sabotage] same base health for all, armour only from buying (no class perk); [bombe-eco] room.eco: set at the match start
}
function respawn(room, p, extra) {
  resetLife(p);
  p.snapTill = extra && extra.round ? Date.now() + 1500 : 0;       // [sabotage] round start (Bombe, SABOTAGE): a position sent before the client saw the respawn must not pin him there (see onState)
  all(room, { t: 'respawn', id: p.id, hp: p.hp, armor: p.armor, team: p.team, life: p.life, ...extra });
  guardStart(room, p);
}
function applyDamage(room, target, amount, attacker, weapon, head, pierce) {       // [chute] pierce: the vest takes no part (a fall)
  if (guarded(target)) { if (attacker && attacker !== target) target.damageBy.delete(attacker.id); return false; }      // spawn protection: no damage of any kind, no assist credit
  const absorbed = pierce ? 0 : Math.min(target.armor, amount * 0.6);
  target.armor = r2(target.armor - absorbed);
  target.hp = r2(Math.max(0, target.hp - (amount - absorbed)));
  target.regenAt = Date.now() + (CLASSES[target.cls].regen || 5) * 1000;
  if (room.match && room.match.gx) room.match.gx.onDamage(target);
  const msg = { t: 'damage', target: target.id, from: attacker ? attacker.id : null, amount: r2(amount), hp: target.hp, armor: target.armor, head: !!head, weapon: weapon || null };
  send(target, msg);
  if (attacker && attacker !== target) send(attacker, msg);
  if (room.watchers && room.watchers.size && Live) Live.mirror(room, msg);       // [admin-live] the spectator sees the followed soldier's health
  if (target.bot && Online) Online.damaged(room, target, msg);       // an online bot: its simulating client mirrors the health (net-bots.js)
  return target.hp <= 0;
}
function killPlayer(room, victim, killer, weapon, head) {
  if (room.match && room.match.mode === 'zone' && Zone && Zone.lethal && Zone.lethal(room, victim, killer, weapon)) return;       // Zone in squads: downed while a squadmate stands (squad-referee.js)
  const m = room.match, now = Date.now();
  victim.status = 'dead'; victim.hp = 0; victim.deaths++; victim.plantCancel = true; victim.diedAt = now;       // diedAt: the death grace of net-relay.js
  const assists = [];
  for (const [id, at] of victim.damageBy) {
    if (id !== killer.id && now - at < ASSIST_MS) {
      const q = room.players.get(id);
      if (q) { q.assists++; q.score += 50; assists.push(id); }
    }
  }
  victim.damageBy.clear();
  const self = killer === victim;       // own explosive: a death, no kill, no point
  if (!self) { killer.kills++; killer.score += head ? 125 : 100; }
  all(room, { t: 'death', id: victim.id, by: self ? null : killer.id, weapon, head: !!head, assists });
  dropLoot(room, victim); gearDeath(room, victim);
  if (m.mode === 'zone') { victim.respawnAt = 0; sendScore(room); if (Zone) Zone.onKilled(room, victim); return; }      // no respawn: the referee keeps the placement
  if (ECO(m)) Sab.killed(room, victim, killer, self);       // [sabotage] +250 to the killer, the dead soldier's kit is lost; [bombe-eco] ECO
  if (BOMBISH.has(m.mode)) { clearActs(m, victim); sendScore(room); checkBombElimination(room); return; }       // [sabotage]
  victim.respawnAt = now + T(Front ? Front.respawnMs(room, RESPAWN_MS) : RESPAWN_MS);       // faster reinforcements on a front objective with that rule (front-war.js)
  if (m.mode === 'tdm' && !self) m.teamScore[killer.team]++;
  sendScore(room);
  if (self) return;
  if (m.mode === 'ffa' && killer.kills >= MODE_RULES.ffa.limit) endMatch(room, killer.id, 'score');
  else if (m.mode === 'tdm' && m.teamScore[killer.team] >= MODE_RULES.tdm.limit) endMatch(room, killer.team, 'score');
}

/* ---------- loot: what a dead soldier leaves on the ground ----------
   The server owns every drop (id, contents, lifetime) and every pickup, so an item cannot be duplicated. Clients that know about loot
   report what they carry ('inv'); from then on the server counts their shots against it. Older clients never report: no drop, old rules. */
const LOOT = { ttl: 30000, cap: 24, takeR: 4.5, takeY: 3.2 };
const SIDEARMS = new Set(['p9', 'hp', 'rev', 'mp', 'knife']);
const slotOf = id => (WEAPONS[id].kind === 'thrown' ? 2 : SIDEARMS.has(id) ? 1 : 0);
const slotIn = (sab, id) => (sab && id === 'knife' ? 3 : slotOf(id));       // [sabotage] the knife is carried on top of the sidearm
const lootView = (d, now) => ({ id: d.id, k: d.k, w: d.w, a: d.a, r: d.r, x: d.x, y: d.y, z: d.z, ttl: Math.max(0, d.exp - now), ...(d.att && d.att.length ? { att: d.att } : null), ...(d.fin ? { fin: d.fin } : null), ...(d.tm ? { tm: d.tm } : null) });       // [sabotage] tm: only that team may take it
const lootLeft = e => e.a + Math.max(e.r, 0);
function carried(p, id) {
  if (!p.inv) return null;
  if (p.inv.g && p.inv.g.id === id) return p.inv.g;
  return p.inv.w.find(e => e.id === id) || null;
}
function addDrops(room, list, x, y, z) {
  const m = room.match;
  if (!m || !m.drops || !list.length) return;
  const now = Date.now(), items = [], gone = [];
  for (const o of list) {
    const d = { id: ++m.lootId, k: o.k, w: o.w, a: o.a, r: o.r, x: r2(x), y: r2(y), z: r2(z), exp: now + T(LOOT.ttl), att: o.att || null, fin: finOk(o.fin) || (o.w === 'knife' && melOk(o.fin)) ? o.fin : null };       // [armes-1p] a knife keeps its melee cosmetic on the ground
    if (o.tm === 'A' || o.tm === 'B') d.tm = o.tm;       // [sabotage] a weapon left for a teammate
    m.drops.set(d.id, d); items.push(lootView(d, now));
  }
  while (m.drops.size > LOOT.cap) { const id = m.drops.keys().next().value; m.drops.delete(id); gone.push(id); }      // oldest first
  if (gone.length) all(room, { t: 'loot', op: 'del', ids: gone });
  all(room, { t: 'loot', op: 'add', items: items.filter(i => m.drops.has(i.id)) });
}
function dropLoot(room, v) {
  if (room.match && ECO(room.match)) return Sab.dropDeath(room, v);       // [sabotage] only the main weapon falls, for the dead soldier's team; [bombe-eco] ECO
  const inv = v.inv;
  v.inv = null;
  if (!inv || !v.hasPos || !room.match || room.mode === 'zombie') return;
  const list = [];
  for (const e of inv.w) if (WEAPONS[e.id].life === Infinity || lootLeft(e) > 0) list.push({ k: 'w', w: e.id, a: e.a, r: e.r, att: e.att, fin: v.fin && (e.id === 'knife' && v.fin.mel ? v.fin.mel : v.fin[e.id]) });
  if (inv.g && inv.g.a > 0) list.push({ k: 'g', w: inv.g.id, a: inv.g.a, r: 0 });
  addDrops(room, list, v.x, v.y, v.z);
}
function clearLoot(room) {
  const m = room.match;
  if (!m || !m.drops || !m.drops.size) return;
  m.drops.clear();
  all(room, { t: 'loot', op: 'clear' });
}
function tickLoot(room, now) {
  const m = room.match;
  if (!m.drops || !m.drops.size) return;
  let gone = null;
  for (const d of m.drops.values()) {       // same lifetime for all: the map is in expiry order
    if (now < d.exp) break;
    (gone || (gone = [])).push(d.id);
  }
  if (!gone) return;
  for (const id of gone) m.drops.delete(id);
  all(room, { t: 'loot', op: 'del', ids: gone });
}
function onInv(p, m) {
  const room = p.room;
  if (!room || !room.match || room.mode === 'zombie' || p.status !== 'alive' || m.l !== p.life) return;      // a report from a previous life is stale, not abuse
  const sab = ECO(room.match);       // [sabotage] main weapon, sidearm and knife; only what the kit owns is kept; [bombe-eco] ECO
  if (!Array.isArray(m.w) || m.w.length < 1 || m.w.length > (sab ? 3 : 2)) return strike(p, 'bad_inv');
  let list = [];
  for (const e of m.w) {
    const w = isObj(e) && typeof e.id === 'string' && Object.hasOwn(WEAPONS, e.id) ? WEAPONS[e.id] : null;
    if (!w || w.kind === 'thrown' || !Number.isInteger(e.a) || !Number.isInteger(e.r) || e.a < 0) return strike(p, 'bad_inv');
    // Once this life is known, the attachments on a carried weapon are the server's (a looted weapon gets its list from the drop), not the report's.
    const held = p.inv && p.inv.w.find(q => q.id === e.id), att = held ? held.att || [] : attClean(e.id, e.att);
    if (!att || e.a > attMag(w, att)) return strike(p, 'bad_inv');
    if (w.reserve === undefined ? e.r !== -1 : e.r < 0 || e.r > w.reserve) return strike(p, 'bad_inv');
    if (list.some(q => slotIn(sab, q.id) === slotIn(sab, e.id))) return strike(p, 'bad_inv');       // [sabotage] slotIn
    list.push({ id: e.id, a: e.a, r: e.r, att });
  }
  let g = null;
  if (m.g !== undefined && m.g !== null) {
    const w = isObj(m.g) && typeof m.g.id === 'string' && Object.hasOwn(WEAPONS, m.g.id) ? WEAPONS[m.g.id] : null;
    if (!w || w.kind !== 'thrown' || !Number.isInteger(m.g.n) || m.g.n < 0 || m.g.n > w.life) return strike(p, 'bad_inv');
    g = { id: m.g.id, a: m.g.n, r: 0 };
  }
  if (sab) { list = Sab.filterInv(p, list); g = Sab.filterFrag(p, g); }       // [sabotage] a weapon not owned is refused, never added
  if (!p.inv) { p.inv = { w: list, g }; return; }
  // After the first report of a life the server owns the contents: a report moves rounds between magazine and reserve, it never adds any.
  for (const e of list) {
    const cur = p.inv.w.find(q => q.id === e.id), w = WEAPONS[e.id];
    if (!cur) continue;       // crossed a swap on the wire
    if (w.life === Infinity) { cur.a = e.a; continue; }
    const total = Math.min(lootLeft(e), lootLeft(cur));
    cur.a = Math.min(e.a, total); cur.r = total - cur.a;
  }
  // Grenades are not read back from later reports: the client may count one as gone while the throw animation runs, before its shot arrives.
  // The server's own count (first report, accepted throws, pickups) stays right, and a grenade still in hand at death falls with the body.
}
function onTake(p, m) {
  const room = p.room, g = room && room.match;
  if (!g || !g.drops || room.mode === 'zombie') return;
  if (!Number.isInteger(m.id)) return strike(p, 'bad_take');
  const fail = () => send(p, { t: 'loot', op: 'fail', id: m.id });
  const d = g.drops.get(m.id);
  if (!d || p.status !== 'alive' || !p.inv || !p.hasPos || !canFight(room)) return fail();
  if (Math.hypot(p.x - d.x, p.z - d.z) > LOOT.takeR || Math.abs(p.y - d.y) > LOOT.takeY) return fail();
  const sab = ECO(room.match);       // [sabotage] a dropped weapon is for its team only, and becomes part of the kit; [bombe-eco] ECO
  if (sab && !Sab.canTake(p, d)) return fail();
  const w = WEAPONS[d.w], gone = () => { g.drops.delete(d.id); all(room, { t: 'loot', op: 'del', ids: [d.id] }); };
  const left = () => { if (lootLeft(d) > 0) all(room, { t: 'loot', op: 'upd', id: d.id, a: d.a, r: d.r }); else gone(); };
  if (d.k === 'x') {       // equipment item (gear-referee.js keeps the counts)
    const n = g.gx ? g.gx.take(p, d.w, d.a) : 0;
    if (!(n > 0)) return fail();
    d.a -= n; left();
    return send(p, { t: 'loot', op: 'got', id: d.id, k: 'x', w: d.w, n });
  }
  if (d.k === 'g') {
    const cur = p.inv.g && p.inv.g.id === d.w ? p.inv.g : null, have = cur ? cur.a : 0, n = Math.min(w.life - have, d.a);
    if (!(n > 0)) return fail();
    if (cur) cur.a += n; else p.inv.g = { id: d.w, a: n, r: 0 };
    d.a -= n; left();
    return send(p, { t: 'loot', op: 'got', id: d.id, k: 'g', w: d.w, n });
  }
  const mine = p.inv.w.find(e => e.id === d.w);
  if (m.swap !== true) {       // walking over: only spare rounds for a limited weapon already carried
    if (!mine || w.life === Infinity) return fail();
    const n = Math.min(w.reserve - mine.r, lootLeft(d));
    if (!(n > 0)) return fail();
    mine.r += n;
    const fromR = Math.min(n, Math.max(d.r, 0)); d.r -= fromR; d.a -= n - fromR; left();
    return send(p, { t: 'loot', op: 'got', id: d.id, k: 'a', w: d.w, n });
  }
  if (mine) return fail();
  const slot = slotIn(sab, d.w), i = p.inv.w.findIndex(e => slotIn(sab, e.id) === slot), out = i >= 0 ? p.inv.w[i] : null, item = { id: d.w, a: d.a, r: d.r, att: d.att || [] };       // [sabotage] slotIn
  if (i >= 0) p.inv.w[i] = item; else p.inv.w.push(item);
  gone();
  if (out && (WEAPONS[out.id].life === Infinity || lootLeft(out) > 0)) addDrops(room, [{ k: 'w', w: out.id, a: out.a, r: out.r, att: out.att, fin: p.fin && (out.id === 'knife' && p.fin.mel ? p.fin.mel : p.fin[out.id]), ...(sab ? { tm: p.team } : null) }], p.x, p.y, p.z);
  send(p, { t: 'loot', op: 'got', id: d.id, k: 'w', w: d.w, a: d.a, r: d.r, ...(d.att && d.att.length ? { att: d.att } : null) });
  publishAtt(p, room);
  if (sab) Sab.took(room, p, d.w);       // [sabotage]
}
/* Weapon finishes: purely visual. Unknown ids are ignored (never a strike), so a newer client's catalogue cannot get anyone kicked. Ownership lives in the player's save.
   Only clients that sent 'fin' once receive it; the public rc4 client never does. Must stay in sync with FINISHES in cosmetics.js (a test compares them). */
const FIN_IDS = new Set(('ecl_jaune ecl_rouge ecl_blanc ecl_arctique ecl_desert ecl_foret ecl_cyan ecl_or pix_foret pix_sable pix_neige sylve givre fauve eclats carbone acier obsidienne cuivre dorure'
  + ' map_depot map_vieille_ville map_port map_bunker map_col_blanc map_sept_vents map_noirval map_val_cendre map_roqueseche'
  + ' map_barrage map_marais map_cite').split(' '));
// Season-pass finishes ('s1_signal'...) are accepted by their pattern, so a new season needs no server change. Still purely visual; unknown to a client = factory look.
const FIN_PASS = /^s\d+_[a-z0-9_]{1,24}$/;
const finOk = id => typeof id === 'string' && (FIN_IDS.has(id) || FIN_PASS.test(id) || !!(Accounts && Accounts.isExcl(id)));       // [front-classement] + exclusive finishes (exclusive-data.js), owner checked in onFin
/* [armes-1p] Melee cosmetics: looks of the base knife only. The weapon stays 'knife', so damage, rate, reach and the melee checks below always use the
   knife's numbers whatever is worn. Sent in the finish map under the key 'mel'; an unknown id is ignored (never a strike). Must stay in sync with
   MELEE_SKINS in melee-skins.js (a test compares them). */
const MEL_IDS = new Set(('mel_vigie_acier mel_vigie_brunie mel_vigie_damas mel_croc_sable mel_croc_nuit mel_croc_corail mel_taillis_chantier mel_taillis_braise mel_taillis_givre'
  + ' mel_corbeau_fer mel_corbeau_cendre mel_corbeau_aube mel_liane_jungle mel_liane_rouille mel_liane_laque mel_billot_acier mel_billot_carbone mel_billot_ornoir'
  + ' mel_aurore_aurore mel_aurore_braise mel_aurore_spectre').split(' '));
const melOk = id => typeof id === 'string' && MEL_IDS.has(id);
function onFin(p, m) {
  const room = p.room; if (!room || !isObj(m.w)) return;
  const out = {}; let n = 0;
  for (const id of Object.keys(m.w)) { if (++n > 80) break; if (id === 'mel') { if (melOk(m.w[id])) out.mel = m.w[id]; continue; } if (Object.hasOwn(WEAPONS, id) && finOk(m.w[id]) && (!Front || Front.finOk(p, m.w[id])) && (!Accounts || Accounts.exclOk(p, m.w[id]))) out[id] = m.w[id]; }       // a front season finish only for who earned it; an exclusive one only for its owner's account
  const first = !p.finAware; p.finAware = true; p.fin = Object.keys(out).length ? out : null;
  const s = JSON.stringify({ t: 'fin', id: p.id, w: out });
  for (const q of room.players.values()) {
    if (q === p) continue;
    if (q.finAware) raw(q, s);
    if (first && q.fin) send(p, { t: 'fin', id: q.id, w: q.fin });        // what the others already wear
  }
  if (Live) Live.mirror(room, s);
}
/* Premium outfits: purely visual, same rules as the finishes. Unknown ids count as "none" (never a strike). Must stay in sync with OUTFIT_SETS of the outfit-*.js modules (outfits.js lists them). */
const FIT_EXTRA = /^s1-[a-z0-9-]{1,40}$/;       // season-pass colourways: their own namespace, accepted by pattern (a client without that colourway shows the standard uniform)
const FIT_IDS = new Set(('eclipse-noir-jaune eclipse-noir-rouge eclipse-noir-blanc eclipse-arctique eclipse-desert eclipse-foret eclipse-acier-cyan eclipse-or-noir' +
  ' colosse-acier colosse-sable colosse-nuit colosse-glacier fantome-sous-bois fantome-steppe fantome-neige fantome-cendre as-sauge as-nuit as-sable as-ciel' +
  ' demineur-kaki demineur-olive demineur-ardoise demineur-signal' +
  ' abysse-fosse abysse-lagon abysse-ecume abysse-algue blizzard-banquise blizzard-toundra blizzard-aurore blizzard-balise ronin-encre ronin-laque ronin-bronze ronin-brume' +
  ' sentinelle-garde sentinelle-rempart sentinelle-vigie sentinelle-minuit' +
  ' lamaneur-couchant lamaneur-conteneur lamaneur-maree lamaneur-brume' +
  ' caravanier-depot caravanier-tole caravanier-tranchee caravanier-sirocco' +
  ' faubourg-vieille-ville faubourg-brique faubourg-pave faubourg-chaux' +
  ' sourcier-roqueseche sourcier-citerne sourcier-garrigue sourcier-terre-cuite' +
  ' cordee-col-blanc cordee-balise cordee-ardoise cordee-myrtille' +
  ' ecluse-sigma ecluse-olive ecluse-alerte ecluse-rouille' +
  ' baliseur-sept-vents baliseur-piste baliseur-carburant baliseur-hangar' +
  ' torchere-noirval torchere-torchere torchere-bitume torchere-kaki' +
  ' brulis-val-cendre brulis-meleze brulis-tison brulis-lichen' +
  ' serre-frein-valferrade serre-frein-wagonnet serre-frein-minerai serre-frein-houille' +
  ' descendeur-aiguenoire descendeur-conduite descendeur-turbine descendeur-embrun' +
  ' roselier-saulnes roselier-vasiere roselier-heron roselier-tourbe' +
  ' ecarteur-verriere ecarteur-gravats ecarteur-suie ecarteur-signal' +       // map outfits (outfit-map-<map>.js)
  ' aerostier-cuir aerostier-nuit aerostier-givre enclume-magma enclume-cobalt enclume-cendre grand-duc-fauve grand-duc-harfang grand-duc-cendre' +       // [premium] Prestige outfits
  ' tempete-orage tempete-violet tempete-blanc cristal-quartz cristal-amethyste cristal-fume' +       // [prestige-2] Prestige outfits
  ' chacal-lapis chacal-obsidienne chacal-albatre dragon-braise dragon-jade dragon-givre' +       // [prestige-3] Prestige outfits
  ' orbite-lunaire orbite-secours orbite-nuit' +       // [prestige-4] Prestige outfit ORBITE
  ' ecorce-chene ecorce-bouleau ecorce-erable' +       // [prestige-4] Prestige outfit ÉCORCE
  ' neon-cyan neon-acide neon-violet' +       // [prestige-4] Prestige outfit LUMIVEINE (set neon)
  ' scarabee-emeraude scarabee-amethyste scarabee-onyx' +       // [prestige-4] Prestige outfit CÉTOINE (set scarabee)
  ' varegue-ours varegue-loup varegue-sang' +       // [prestige-4] Prestige outfit BRISE-FJORD (set varegue)
  ' jaquemart-ceramique jaquemart-arc jaquemart-onyx').split(' '));       // [robot] Prestige outfit
function onFit(p, m) {
  const room = p.room; if (!room) return;
  const first = !p.fitAware; p.fitAware = true; p.fit = typeof m.o === 'string' && (FIT_IDS.has(m.o) || FIT_EXTRA.test(m.o) || !!(Accounts && Accounts.isExcl(m.o))) && (!Accounts || Accounts.exclOk(p, m.o)) ? m.o : null;       // [front-classement] an exclusive outfit only for its owner's account (anybody else: the standard uniform)
  const s = JSON.stringify({ t: 'fit', id: p.id, o: p.fit });
  for (const q of room.players.values()) {
    if (q === p) continue;
    if (q.fitAware) raw(q, s);
    if (first && q.fit) send(p, { t: 'fit', id: q.id, o: q.fit });        // what the others already wear
  }
  if (Live) Live.mirror(room, s);
}
/* What a player has mounted, for the other screens. The report is validated; unlock levels live in the player's own save and are not checked here. */
function onAtt(p, m) {
  const room = p.room;
  if (!room || !isObj(m.w)) return strike(p, 'bad_att');
  const keys = Object.keys(m.w);
  if (keys.length > 2) return strike(p, 'bad_att');
  const out = {};
  for (const id of keys) {
    if (!Object.hasOwn(WEAPONS, id)) return strike(p, 'bad_att');
    const held = p.inv && p.inv.w.find(q => q.id === id), l = held ? held.att || [] : attClean(id, m.w[id]);
    if (!l) return strike(p, 'bad_att');
    out[id] = l;
  }
  p.att = out;
  all(room, { t: 'att', id: p.id, w: out }, p);
}
function publishAtt(p, room) {
  if (!p.inv) return;
  const out = {}; for (const e of p.inv.w) out[e.id] = e.att || [];
  p.att = out; all(room, { t: 'att', id: p.id, w: out }, p);
}

/* ---------- world props: doors, glass, explosive drums ----------
   The server has no map geometry: the first client to finish loading sends the list of positions (identical on every client, derived from the
   map), later ones must announce the same map. From then on the server owns every state. Older clients never send 'prop' and ignore what they receive. */
const PROP = { useR: 3.8, useMs: 240, maxDoors: 80, maxPanes: 640, maxDrums: 40, slack: 1.5, boomTtl: 2500, chainMs: 240, chainDepth: 5, perTick: 1,
  kinds: [{ hp: 60, burn: 2400, radius: 4.8, damage: 130 }, { hp: 35, burn: 1600, radius: 3.8, damage: 105 }] };
function propView(ps) { return { op: 'sync', d: ps.doors.map(d => (d.o ? d.s || 2 : 0)), g: [...ps.broken], b: ps.drums.filter(b => b.st > 0).map(b => [b.id, b.st]) }; }
function propManifest(p, room, m) {
  const g = room.match;
  if (typeof m.h !== 'string' || m.h !== room.map) return send(p, { t: 'prop', op: 'off' });
  if (g.props) {       // same map, but another build of it (a client from an older page): its ids would not mean the same props
    if (!Array.isArray(m.d) || !Array.isArray(m.b) || m.d.length !== g.props.doors.length * 3 || m.b.length !== g.props.drums.length * 3 || m.g !== g.props.panes) send(p, { t: 'prop', op: 'off' });
    return;
  }
  const ints = (a, max, per) => Array.isArray(a) && a.length <= max * per && a.length % per === 0 && a.every(v => Number.isInteger(v) && Math.abs(v) < 60000);
  if (!ints(m.d, PROP.maxDoors, 3) || !ints(m.b, PROP.maxDrums, 3) || !Number.isInteger(m.g) || m.g < 0 || m.g > PROP.maxPanes) return strike(p, 'bad_prop');
  const doors = [], drums = [];
  for (let i = 0; i < m.d.length; i += 3) doors.push({ x: m.d[i] / 10, z: m.d[i + 1] / 10, o0: !!m.d[i + 2], o: !!m.d[i + 2], at: 0 });
  for (let i = 0; i < m.b.length; i += 3) { const k = PROP.kinds[m.b[i + 2] ? 1 : 0]; drums.push({ id: drums.length, x: m.b[i] / 10, z: m.b[i + 1] / 10, k, hp: k.hp, st: 0, fuseAt: 0, by: null, gen: 0 }); }
  g.props = { doors, drums, panes: m.g, broken: new Set(), booms: [] };
}
function resetProps(room) {
  const ps = room.match && room.match.props;
  if (!ps) return;
  for (const d of ps.doors) { d.o = d.o0; d.s = 0; d.at = 0; }
  for (const b of ps.drums) { b.hp = b.k.hp; b.st = 0; b.fuseAt = 0; b.by = null; b.gen = 0; }
  ps.broken.clear(); ps.booms.length = 0;
  all(room, { t: 'prop', op: 'reset' });
}
function hurtDrum(room, ps, b, amount, byId, now) {
  if (b.st === 2 || !(amount > 0)) return;
  b.hp -= amount; if (byId) b.by = byId;
  if (b.hp <= 0) { b.fuseAt = b.st === 1 ? Math.min(b.fuseAt, now + 80) : now + 80; if (b.st === 0) { b.st = 1; all(room, { t: 'prop', op: 'brl', id: b.id }); } }
  else if (b.st === 0 && b.hp <= b.k.hp * 0.5) { b.st = 1; b.fuseAt = now + T(b.k.burn); all(room, { t: 'prop', op: 'brl', id: b.id }); }
}
function tickProps(room, now) {
  const ps = room.match.props;
  if (!ps) return;
  let blown = 0;
  for (const b of ps.drums) {
    if (b.st !== 1 || now < b.fuseAt || blown >= PROP.perTick) continue;
    blown++; b.st = 2;
    ps.booms.push({ x: b.x, z: b.z, k: b.k, by: b.by, at: now, seen: new Set() });
    if (ps.booms.length > 12) ps.booms.shift();
    all(room, { t: 'prop', op: 'boom', id: b.id, by: b.by });
    if (b.gen >= PROP.chainDepth) continue;
    for (const o of ps.drums) {           // the blast reaches its neighbours a moment later: a chain is visible and bounded
      if (o === b || o.st === 2 || Math.hypot(o.x - b.x, o.z - b.z) > b.k.radius * 0.85) continue;
      o.gen = Math.max(o.gen, b.gen + 1); if (b.by) o.by = b.by;
      const at = now + PROP.chainMs + o.id * 12;
      o.fuseAt = o.st === 1 ? Math.min(o.fuseAt, at) : at;
      if (o.st === 0) { o.st = 1; all(room, { t: 'prop', op: 'brl', id: o.id }); }
    }
  }
}
function onProp(p, m) {
  const room = p.room, g = room && room.match;
  if (!g) return;
  if (m.a === 'man') return propManifest(p, room, m);
  const ps = g.props;
  if (m.a === 'req') { if (ps) send(p, { t: 'prop', ...propView(ps) }); return; }
  if (!ps) return;
  const now = Date.now();
  if (m.a === 'use') {
    if (!Number.isInteger(m.id) || !(m.id >= 0 && m.id < ps.doors.length)) return strike(p, 'bad_prop');
    const d = ps.doors[m.id], botDoor = m.z === 1 && ((room.mode === 'zombie' && room.hostId === p.id) || (room.mode === 'zone' && !!room.match.zone && room.match.zone.sim === p.id) || (!!Online && Online.isBotSim(room, p)));       // the host moves the zombies, the zone's simulating client its bots, the bot simulator the online bots (net-bots.js)
    if (!botDoor && (p.status !== 'alive' || !p.hasPos || Math.hypot(p.x - d.x, p.z - d.z) > PROP.useR)) return;
    if (now - d.at < PROP.useMs) return;
    d.at = now; d.o = !d.o; if (d.o) d.s = m.s > 0 ? 1 : -1;
    return all(room, { t: 'prop', op: 'door', id: m.id, o: d.o ? 1 : 0, s: m.s > 0 ? 1 : -1 });
  }
  if (m.a === 'gl') {
    if (!Array.isArray(m.ids) || m.ids.length > 16) return strike(p, 'bad_prop');
    const fresh = [];
    for (const id of m.ids) { if (!Number.isInteger(id) || id < 0 || id >= ps.panes) return strike(p, 'bad_prop'); if (!ps.broken.has(id)) { ps.broken.add(id); fresh.push(id); } }
    if (fresh.length) all(room, { t: 'prop', op: 'gl', ids: fresh }, p);
    return;
  }
  if (m.a === 'hit') {
    const w = typeof m.w === 'string' && Object.hasOwn(WEAPONS, m.w) ? WEAPONS[m.w] : null;
    if (!w || !Number.isInteger(m.id) || !(m.id >= 0 && m.id < ps.drums.length) || !num(m.d, 0, 1000)) return strike(p, 'bad_prop');
    if (!canFight(room)) return;
    const b = ps.drums[m.id], reach = Math.max(w.range * 1.6, (w.proj ? w.proj.radius + 40 : 0), 30);
    if (p.hasPos && Math.hypot(p.x - b.x, p.z - b.z) > reach) return;
    return hurtDrum(room, ps, b, Math.min(m.d, w.dmg * Math.max(1, w.pellets) * 1.25), p.id, now);
  }
  return strike(p, 'bad_prop');
}
// Blast of a drum: reported per victim by the player it is credited to, checked like a grenade's splash.
function onPropSplash(p, m, room) {
  if (!canFight(room)) return reject(p, 'not_live');
  if (typeof m.target !== 'string' || m.target.length > 16 || !num(m.damage, 0.01, 1e6) || m.splash !== true) return strike(p, 'bad_hit');
  const ps = room.match.props, now = Date.now();
  if (!ps) return reject(p, 'no_boom');
  const zombie = isNpc(room, m.target), target = zombie ? null : room.players.get(m.target);
  if (!zombie && !target) return reject(p, 'bad_target');
  if (target) {
    if (target.status !== 'alive') return reject(p, 'target_dead');
    if (target !== p && (room.mode === 'zombie' || (TEAM_MODES.has(room.mode) && target.team === p.team) || (room.sq > 1 && Zone && Zone.allies(room, target, p)))) return reject(p, 'friendly_fire');       // room.sq: squadmates (squad-referee.js)
  }
  while (ps.booms.length && now - ps.booms[0].at > PROP.boomTtl) ps.booms.shift();
  let q = null, dist = 0;
  for (let i = ps.booms.length - 1; i >= 0 && !q; i--) {
    const c = ps.booms[i];
    if (c.by !== p.id || c.seen.has(m.target)) continue;
    if (target && target.hasPos) { const d = Math.hypot(target.x - c.x, target.z - c.z); if (d > c.k.radius + PROP.slack) continue; dist = d; }
    q = c;
  }
  if (!q) return reject(p, 'no_boom');
  q.seen.add(m.target);
  const fall = 1 - 0.9 * Math.max(0, dist - PROP.slack) / q.k.radius, amount = Math.min(m.damage, q.k.damage * fall);
  if (!(amount > 0)) return;
  if (zombie) {
    if (room.mode === 'zone') { Zone.botHit(room, m.target, p, amount, false, 'frag'); return; }
    const host = room.players.get(room.hostId);
    if (host) send(host, { t: 'action', type: 'z_hit', from: p.id, data: { zombie: m.target, damage: r2(amount), head: false, weapon: 'frag' } });
    return;
  }
  if (target !== p) target.damageBy.set(p.id, now);
  if (applyDamage(room, target, amount, p, 'barrel', false)) killPlayer(room, target, p, 'barrel', false);
}

/* ---------- match flow ---------- */
function startMatch(room) {
  balance(room);
  room.eco = !!Sab && Sab.ecoFor(room);       // [bombe-eco] SABOTAGE, or Bombe with only pages that know its solde (be: 1)
  for (const q of room.players.values()) { q.kills = q.deaths = q.assists = q.score = 0; q.spec = false; q.frozen = false; resetLife(q); }       // [admin-live] spectator and frozen flags end with the match
  room.paused = null;
  const now = Date.now();
  const m = room.match = { mode: room.mode, startedAt: now, phase: 'live', phaseEnds: 0, endsAt: 0, teamScore: { A: 0, B: 0 }, lastScoreTick: now, drops: new Map(), lootId: 0 };
  m.gx = makeGear(room); m.bk = makeBreach(room);
  m.eco = room.eco;       // [bombe-eco]
  room.state = 'playing';
  if (MODE_RULES[m.mode]) m.endsAt = now + T(MODE_RULES[m.mode].time);
  if (m.mode === 'dom') m.points = room.domPoints ? buildPoints(room.domPoints) : null;
  if (BOMBISH.has(m.mode)) { m.round = 0; m.attackers = 'A'; m.bomb = null; m.plantAct = null; m.defuseAct = null; }       // [sabotage] BOMBISH
  if (ECO(m)) Sab.matchStart(room);       // [sabotage] solde 800 for everyone, free kits; [bombe-eco] ECO
  if (m.mode === 'zombie') { m.wave = 0; m.remaining = 0; m.seen = new Set(); m.phase = 'intermission'; m.phaseEnds = now + T(ZOMBIE.first); }
  if (m.mode === 'zone' && Zone) Zone.start(room);
  const view = roomView(room);
  for (const q of room.players.values()) send(q, { t: 'start', ...view, you: q.id, hp: q.hp, armor: q.armor, life: q.life });
  if (BOMBISH.has(m.mode)) beginBombRound(room);       // [sabotage] BOMBISH
  else if (m.mode === 'zombie') sendRound(room);
  sendScore(room);
  if (Front) Front.onStart(room);       // living front: this map's special rule and war damage, to the clients that know the front (front-war.js)
}
function endMatch(room, winner, reason) {
  if (!room.match) return;
  const final = scoreView(room), flow = !!Flow && Flow.check(room, reason);      // end-of-match vote (room-vote.js), only if every client in the room supports it
  all(room, { t: 'end', mode: room.mode, winner, reason, ...final, ...(flow ? { flow: 1 } : null) });
  room.paused = null; if (Live) Live.onEnd(room, 'end');       // [admin-live] the invisible spectators go back to their admin panel
  if (Front) Front.onEnd(room, winner, reason, final);       // living front: the match counts for each player's side (front-war.js, guarded inside)
  room.match = null; room.state = 'lobby'; room.eco = false;       // [bombe-eco]
  for (const q of room.players.values()) { q.ready = false; q.status = 'lobby'; q.respawnAt = 0; q.bleedAt = 0; q.revive = null; }
  if (flow) Flow.begin(room, final, winner, reason);
  sendRoom(room);
}
function timeUpWinner(room) {
  const m = room.match;
  if (m.mode === 'ffa') {
    const sorted = [...room.players.values()].sort((a, b) => b.kills - a.kills);
    return sorted.length > 1 && sorted[0].kills === sorted[1].kills ? null : (sorted[0] ? sorted[0].id : null);
  }
  if (m.teamScore.A === m.teamScore.B) return null;
  return m.teamScore.A > m.teamScore.B ? 'A' : 'B';
}

/* domination */
function buildPoints(list) { return list.map(c => ({ x: c.x, y: c.y, z: c.z, r: c.r, owner: null, progress: 0 })); }
function tickDom(room, dt) {
  const m = room.match;
  if (!m.points) return;
  const rate = dt / T(DOM.capture);
  for (let i = 0; i < m.points.length; i++) {
    const c = m.points[i];
    let a = 0, b = 0;
    for (const q of room.players.values()) {
      if (q.status === 'alive' && q.hasPos && dist2d(q, c) <= c.r) { if (q.sgUntil && guardPoint(room, q, c)) continue; if (q.team === 'A') a++; else if (q.team === 'B') b++; }
    }
    if (a && b) continue;
    const before = c.owner;
    if (a || b) {
      const dir = a ? 1 : -1;
      c.progress = clamp(c.progress + dir * rate * Math.min(3, a + b), -1, 1);
    } else {
      const home = c.owner === 'A' ? 1 : c.owner === 'B' ? -1 : 0;
      if (c.progress !== home) {
        const step = Math.sign(home - c.progress) * rate;
        c.progress = Math.abs(home - c.progress) <= rate ? home : c.progress + step;
      }
    }
    if (c.progress >= 1) c.owner = 'A';
    else if (c.progress <= -1) c.owner = 'B';
    else if ((c.owner === 'A' && c.progress <= 0) || (c.owner === 'B' && c.progress >= 0)) c.owner = null;
    if (c.owner !== before) { notify(room, 'dom_capture', { index: i, owner: c.owner }); sendScore(room); }
  }
  const now = Date.now();
  if (now - m.lastScoreTick >= T(1000)) {
    m.lastScoreTick = now;
    for (const c of m.points) if (c.owner) m.teamScore[c.owner]++;
    sendScore(room);
    for (const t of ['A', 'B']) if (m.teamScore[t] >= MODE_RULES.dom.limit) return endMatch(room, t, 'score');
  }
}

/* bomb */
function clearActs(m, p) {
  if (m.plantAct && (!p || m.plantAct.by === p.id)) m.plantAct = null;
  if (m.defuseAct && (!p || m.defuseAct.by === p.id)) m.defuseAct = null;
}
function beginBombRound(room) {
  const m = room.match, B = RB(m);       // [sabotage] RB: SABOTAGE's own numbers
  m.round++;
  const swapped = m.round === B.half + 1;
  if (swapped) { m.attackers = other(m.attackers); notify(room, 'side_swap', { attackers: m.attackers }); }
  m.phase = 'freeze'; m.phaseEnds = Date.now() + T(B.freeze); m.bomb = null; clearActs(m); clearLoot(room); resetProps(room); if (m.gx) m.gx.clear(); if (m.bk) m.bk.reset();
  const sab = ECO(m);       // [bombe-eco] SABOTAGE or Bombe with the solde
  if (sab) Sab.roundStart(room, swapped);       // [sabotage] kits kept by survivors, lost by the dead, everything reset at the swap; told before the respawns
  for (const q of room.players.values()) if (q.team && !q.spec) respawn(room, q, { round: m.round });       // q.spec: moved to the spectators by an admin
  if (sab) Sab.roundReady(room);       // [sabotage] the bots buy, every client learns what they carry
  sendRound(room);
}
function endBombRound(room, winner, reason) {
  const m = room.match;
  if (!m || m.phase === 'intermission') return;
  clearActs(m);
  m.teamScore[winner]++;
  m.phase = 'intermission'; m.phaseEnds = Date.now() + T(RB(m).gap);       // [sabotage] RB
  if (ECO(m)) Sab.roundEnd(room, winner, reason);       // [sabotage] round pay, loss streaks, survivors' kits, end-of-round line; [bombe-eco] ECO
  sendRound(room, { winner, reason });
  sendScore(room);
  if (m.teamScore[winner] >= RB(m).win) endMatch(room, winner, 'rounds');
}
function aliveOn(room, t) { let n = 0; for (const q of room.players.values()) if (q.team === t && q.status === 'alive') n++; return n; }
function checkBombElimination(room) {
  const m = room.match;
  if (!m || !BOMBISH.has(m.mode) || m.phase === 'intermission') return;       // [sabotage]
  const d = other(m.attackers);
  if (aliveOn(room, d) === 0) return endBombRound(room, m.attackers, 'elimination');
  if (!m.bomb && aliveOn(room, m.attackers) === 0) endBombRound(room, d, 'elimination');
}
function tickBomb(room) {
  const m = room.match, now = Date.now();
  if (ECO(m)) Sab.tick(room);       // [sabotage] a charge on the ground goes to the first Saboteur who walks over it; [bombe-eco] ECO
  if (m.plantAct) {
    const q = room.players.get(m.plantAct.by), site = room.sites && room.sites[m.plantAct.site];
    if (!q || q.status !== 'alive' || !site || dist2d(q, site) > site.r || Math.abs(q.y - site.y) > SITE_DY || m.phase !== 'live') {       // [bombe-eco] SITE_DY: he left the site's floor
      m.plantAct = null; notify(room, 'plant_cancel', { by: q ? q.id : null });
    } else if (now >= m.plantAct.ends) {
      m.bomb = { site: m.plantAct.site, x: r2(q.x), y: r2(q.y), z: r2(q.z), by: q.id };
      m.plantAct = null; m.phase = 'planted'; m.phaseEnds = now + T(RB(m).fuse);       // [sabotage] RB
      q.score += 150;
      if (ECO(m)) Sab.planted(room, q);       // [sabotage] +300 to the planter; [bombe-eco] ECO
      notify(room, 'bomb_planted', { by: q.id, site: m.bomb.site, x: m.bomb.x, y: m.bomb.y, z: m.bomb.z, fuse: T(RB(m).fuse) });
      sendRound(room); sendScore(room);
    }
  }
  if (m.defuseAct) {
    const q = room.players.get(m.defuseAct.by);
    if (!q || q.status !== 'alive' || !m.bomb || dist2d(q, m.bomb) > RB(m).defuseR || Math.abs(q.y - m.bomb.y) > SITE_DY) {       // [bombe-eco] SITE_DY: not through a floor
      m.defuseAct = null; notify(room, 'defuse_cancel', { by: q ? q.id : null });
    } else if (now >= m.defuseAct.ends) {
      q.score += 150; m.defuseAct = null;
      if (ECO(m)) Sab.defused(room, q);       // [sabotage] +300 to the defuser; [bombe-eco] ECO
      notify(room, 'bomb_defused', { by: q.id });
      return endBombRound(room, other(m.attackers), 'defused');
    }
  }
  if (now < m.phaseEnds) return;
  if (m.phase === 'freeze') { m.phase = 'live'; m.phaseEnds = now + T(RB(m).round); if (ECO(m)) Sab.live(room); sendRound(room); }       // [sabotage] RB; where each soldier starts (buying in the spawn area); [bombe-eco] ECO
  else if (m.phase === 'live') endBombRound(room, other(m.attackers), 'time');
  else if (m.phase === 'planted') { notify(room, 'bomb_exploded', { site: m.bomb.site }); endBombRound(room, m.attackers, 'detonated'); }
  else if (m.phase === 'intermission') beginBombRound(room);
}

/* zombie */
const waveSize = (w, n) => 6 + 4 * w + 2 * Math.max(0, n - 1);
function beginWave(room) {
  const m = room.match;
  m.wave++; m.remaining = waveSize(m.wave, room.players.size); m.seen = new Set();
  m.phase = 'live'; m.phaseEnds = Date.now() + T(600000);
  for (const q of room.players.values()) if (q.status !== 'alive' && !q.spec) respawn(room, q, { wave: m.wave });
  sendRound(room); sendScore(room);
}
function checkWipe(room) {
  const m = room.match;
  if (!m || m.mode !== 'zombie' || m.phase !== 'live') return;
  for (const q of room.players.values()) if (q.status === 'alive') return;
  endMatch(room, null, 'wiped');
}
function waveCleared(room) {
  const m = room.match;
  if (m.wave >= ZOMBIE.waves) return endMatch(room, 'humans', 'survived');
  m.phase = 'intermission'; m.phaseEnds = Date.now() + T(ZOMBIE.gap);
  for (const q of room.players.values()) if (q.status !== 'alive' && !q.spec) respawn(room, q, { wave: m.wave });
  sendRound(room, { cleared: m.wave }); sendScore(room);
}
function tickZombie(room) {
  const m = room.match, now = Date.now();
  for (const q of room.players.values()) {
    if (q.status === 'downed' && now >= q.bleedAt) {
      q.status = 'dead'; q.bleedAt = 0;
      all(room, { t: 'death', id: q.id, by: null, final: true });
      checkWipe(room);
      if (!room.match) return;
    }
    if (q.revive) {
      const t = room.players.get(q.revive.target);
      if (q.status !== 'alive' || !t || t.status !== 'downed' || dist2d(q, t) > ZOMBIE.reviveR) {
        notify(room, 'revive_cancel', { by: q.id }); q.revive = null;
      } else if (now >= q.revive.ends) {
        q.revive = null; q.score += 100;
        const keep = { x: t.x, y: t.y, z: t.z };
        resetLife(t); Object.assign(t, keep); t.snap = false;
        t.hp = Math.round(t.maxHp / 2); t.armor = 0; t.regenAt = now + 5000;
        all(room, { t: 'respawn', id: t.id, hp: t.hp, armor: t.armor, team: t.team, revived: true, by: q.id });
        sendScore(room);
      }
    }
  }
  if (m.phase === 'intermission' && now >= m.phaseEnds) beginWave(room);
  else if (m.phase === 'live' && now >= m.phaseEnds) endMatch(room, null, 'time');
}

/** [en-ligne] Is this name an account's pseudo? (the bots never take one: bot-names.js through net-bots.js and zone-referee.js). Memory lookup, called at runtime only. */
function pseudoTaken(n) { try { return !!(Accounts && Accounts.store && Accounts.store.pseudoTaken(n)); } catch { return false; } }
/* zone (battle royale): its own module at the game root. If it is missing the server still runs, without this mode. */
let Zone = null;
try {
  Zone = require('../zone-referee.js')({ all, send, WEAPONS, CLASSES, T, applyDamage, killPlayer, addDrops, endMatch, strike, r2, num, isObj, canFight, sendScore, scale: SCALE, pseudoTaken });
  MODES.add('zone');
} catch (e) { console.warn('zone mode unavailable:', e.message); }
/* [sabotage] SABOTAGE (sabotage-referee.js + sabotage-rules.js at the root): Bombe's rounds with a solde, purchases and kits. Without them: no such mode. */
let Sab = null;
try {
  Sab = require('../sabotage-referee.js')({ send, all, WEAPONS, addDrops, T });
  MODES.add('sabotage'); TEAM_MODES.add('sabotage');
} catch (e) { Sab = null; console.warn('sabotage mode unavailable:', e.message); }
/** Zone Duo / Trio / Quatuor arrive as 'zone2'..'zone4' (data.js MODES): the room plays 'zone' with room.sq = 2..4 (squad-referee.js, loaded by zone-referee.js). */
const sqMode = v => { const x = typeof v === 'string' && Zone && Zone.squads ? /^zone([234])$/.exec(v) : null; return x ? { sq: +x[1] } : null; };
const isNpc = (room, id) => (room.mode === 'zombie' && /^z\d{1,9}$/.test(id)) || (room.mode === 'zone' && !!Zone && Zone.isBotId(id));
/* end-of-match flow (results, map vote, next match): its own module at the game root. If it is missing, rooms keep the old end of match. */
let Flow = null;
try { Flow = require('../room-vote.js')({ all, send, strike, reject, sendRoom, startMatch: room => startGuarded(room), scale: SCALE }); }
catch (e) { Flow = null; console.warn('match flow unavailable:', e.message); }

/* main tick */
let lastTick = Date.now();
function tickRoom(room, now, dt) {
  const m = room.match;
  if (MODE_RULES[m.mode] && now >= m.endsAt) return endMatch(room, timeUpWinner(room), 'time');
  for (const q of room.players.values()) {
    if (q.status === 'dead' && q.respawnAt && now >= q.respawnAt && !q.spec) respawn(room, q);
    if (HP_REGEN && q.status === 'alive' && q.regenAt && now >= q.regenAt && q.hp < q.maxHp && m.mode !== 'zone') {       // [no-regen] off: owner 1/12, health never comes back by itself
      const c = CLASSES[q.cls];
      q.hp = Math.min(q.maxHp, q.hp + dt / 1000 * (c.regen ? 34 : 17));
      if (now - q.hpSent >= 250 || q.hp >= q.maxHp) { q.hpSent = now; send(q, { t: 'action', type: 'hp', data: { hp: r2(q.hp), armor: q.armor }, from: null }); }
    }
  }
  if (m.mode === 'dom') tickDom(room, dt);
  else if (BOMBISH.has(m.mode)) tickBomb(room);       // [sabotage]
  else if (m.mode === 'zombie') tickZombie(room);
  else if (m.mode === 'zone' && Zone) Zone.tick(room, now);
  if (!room.match) return;
  tickLoot(room, now);
  tickProps(room, now);
  tickBurn(room, now);
  if (!room.match) return;
  if (m.gx) m.gx.tick(now, dt);
  if (!room.match) return;
  const batch = [];
  for (const q of room.players.values()) {
    if (!q.dirty) continue;
    q.dirty = false;
    batch.push({ id: q.id, x: r2(q.x), y: r2(q.y), z: r2(q.z), yaw: r2(q.yaw), pitch: r2(q.pitch), vx: r2(q.vx), vz: r2(q.vz), weapon: q.weapon, crouch: q.crouch, status: q.status });
  }
  if (m.mode === 'zone' && Zone) Zone.stateBatch(room, batch);
  if (Live && room.watchers && room.watchers.size) Live.mirrorStates(room, batch, now);       // [admin-live] JSON positions for the invisible spectators
  if (Relay) Relay.states(room, batch, now);
  else if (batch.length) {
    const s = JSON.stringify({ t: 'states', ts: now, s: batch });
    for (const q of room.players.values()) raw(q, s, true);
  }
}
setInterval(() => {
  const now = Date.now(), dt = Math.min(250, now - lastTick);
  lastTick = now;
  for (const room of rooms.values()) {
    if (room.paused && room.match) continue;       // [admin-live] paused by an admin: clock, bots, zone, objectives, respawns and burns stand still
    if (!room.match) { if (room.flow && Flow) Flow.tick(room, now); continue; }
    try { tickRoom(room, now, dt); }
    catch (e) { console.error('tick error', room.code, e); endMatch(room, null, 'server_error'); }
  }
  if (Relay) Relay.endTick();
}, TICK_MS);

/* ---------- message handlers ---------- */
function needRoom(p) { if (!p.room) { reject(p, 'not_in_room'); return null; } return p.room; }
function needHost(p) {
  const room = needRoom(p);
  if (!room) return null;
  if (room.hostId !== p.id) { reject(p, 'not_host'); return null; }
  return room;
}
function addToRoom(p, room, name) {
  p.name = cleanName(name); p.room = room; p.ready = false; p.team = null; p.status = 'lobby';
  p.kills = p.deaths = p.assists = p.score = 0;
  room.players.set(p.id, p);
  normalizeTeams(room);
  if (room.match) {
    if (TEAM_MODES.has(room.mode)) p.team = room.fx && (p.fxSide === 'A' || p.fxSide === 'B') ? p.fxSide : smaller(room);       // [front-direct] a front match: the player's side is its team (front-war.js joinErr)
    if (ECO(room.match)) Sab.joined(room, p);       // [sabotage] a late joiner: starting solde, free kit, plays from the next round; [bombe-eco] ECO
    resetLife(p);
    if (BOMBISH.has(room.mode) || room.mode === 'zone' || (room.mode === 'zombie' && room.match.phase === 'live')) { p.status = 'dead'; p.hp = 0; }       // [sabotage] BOMBISH
    sendRoom(room);
    send(p, { t: 'start', ...roomView(room), you: p.id, hp: p.hp, armor: p.armor, late: true, life: p.life });
    if (room.match.drops && room.match.drops.size) { const now = Date.now(); send(p, { t: 'loot', op: 'sync', items: [...room.match.drops.values()].map(d => lootView(d, now)) }); }
    if (BOMBISH.has(room.mode) || room.mode === 'zombie') send(p, { t: 'round', ...roundView(room) });       // [sabotage]
    sendScore(room);
    if (room.paused) send(p, { t: 'adm', op: 'pause', on: 1, reason: room.paused.reason || '', at: room.paused.at });       // [admin-live] a late joiner of a paused match
  } else sendRoom(room);
}
/** [admin-live] maintenance (maint-server.js): during the notice and the update, no new room, join, quick play or match, admins excepted (they test). */
const isAdminSock = p => !!(p && p.acct && Accounts && Accounts.isAdmin(p.acct));
const maintBlocks = p => !!(Maint && Maint.blocks(isAdminSock(p)));
/** A match may start during maintenance only in a room of admins (and bots). */
function maintStops(room) { if (!Maint || Maint.phase() === 'off') return false; for (const q of room.players.values()) if (!q.bot && !isAdminSock(q)) return true; return false; }
function startGuarded(room) {
  if (!maintStops(room)) return startMatch(room);
  room.flow = null; room.state = 'lobby';
  for (const q of room.players.values()) q.ready = false;
  all(room, { t: 'flow', op: 'lobby', why: 'maintenance' }); sendRoom(room);
}
function onCreate(p, m) {
  if (p.room) return reject(p, 'already_in_room');
  if (maintBlocks(p)) return reject(p, 'maintenance');
  if (rooms.size >= MAX_ROOMS) return reject(p, 'server_full');
  const sqm = sqMode(m.mode), mode = sqm ? 'zone' : m.mode === undefined ? 'ffa' : m.mode, map = m.map === undefined ? 'default' : m.map;       // sqm: Zone Duo / Trio / Quatuor
  if (!MODES.has(mode)) return strike(p, 'bad_mode');
  if (!validMap(map)) return strike(p, 'bad_map');
  if (Online && !Online.mayCreate(p, m)) return;       // per-address creation rate, public rooms per address (room-list.js)
  const code = makeCode();
  if (!code) return reject(p, 'server_full');
  p.zv = m.zv === 1; p.mf = m.mf === 1; p.sqv = m.sqv === 1; p.z50 = m.z50 === 1;
  p.be = m.be === 1;       // [bombe-eco] this page plays Bombe with the solde and the carried bomb
  if (mode === 'zone' && !p.zv) return reject(p, 'client_outdated');
  if (sqm && !p.sqv) return reject(p, 'client_outdated');
  const room = { code, hostId: p.id, mode, map, state: 'lobby', players: new Map(), match: null, domPoints: null, sites: null, sq: sqm ? sqm.sq : 0, zs: mode === 'zone' && p.z50 && zsOk(m.zs) ? m.zs : 0 };
  rooms.set(code, room);
  if (Online) Online.setup(room, p, m);       // private or public, bots on or off (room-list.js)
  addToRoom(p, room, m.name);
  if (Online) Online.created(room, p);       // the bots fill the room
}
function onJoin(p, m) {
  if (p.room) return reject(p, 'already_in_room');
  if (maintBlocks(p)) return reject(p, 'maintenance');
  if (typeof m.code !== 'string' || !/^[A-Za-z]{6}$/.test(m.code)) return strike(p, 'bad_code');
  const room = rooms.get(m.code.toUpperCase());
  if (!room) return reject(p, 'room_not_found');
  if (room.fx) { let fe = 'room_not_found'; try { fe = Front ? Front.joinErr(room, p) : fe; } catch (e) { console.error('front join', e); } if (fe) return reject(p, fe); }       // [front-direct] a front match: only a side whose front line it is, with a free seat
  if (room.match && room.mode === 'bomb' && ECO(room.match) && m.be !== 1) return reject(p, 'client_outdated');       // [bombe-eco] an older page could not buy nor fire in a Bombe match with the solde (checked before a bot gives up its seat)
  if (Online && !Online.beforeJoin(room, p, m)) return;       // a bot gives up its seat in a full room (room-list.js)
  p.zv = m.zv === 1; p.mf = m.mf === 1; p.sqv = m.sqv === 1; p.z50 = m.z50 === 1;
  p.be = m.be === 1;       // [bombe-eco]
  if (bigZone(room) && !p.z50) return reject(p, 'room_full');       // [cinquante] an older page could not run 50 soldiers; 'room_full' is the closest message it knows (rc8.3 ignores client_outdated in the menu)
  if (room.players.size >= capOf(room)) return reject(p, 'room_full');
  if (room.mode === 'zone' && !p.zv) return reject(p, 'client_outdated');      // a client without this mode could not play it
  if (room.mode === 'zone' && room.sq > 1 && !p.sqv) return reject(p, 'client_outdated');      // nor squads (rc7 and older)
  if (Flow) Flow.beforeJoin(room, p);
  addToRoom(p, room, m.name);
  if (Flow) Flow.afterJoin(room, p);
  if (Online) Online.afterJoin(room, p);
}
function onReady(p, m) {
  const room = needRoom(p);
  if (!room) return;
  if (typeof m.v !== 'boolean') return strike(p, 'bad_ready');
  if (room.state !== 'lobby') return reject(p, 'not_in_lobby');
  p.ready = m.v; sendRoom(room);
}
function onTeam(p, m) {
  const room = needRoom(p);
  if (!room) return;
  if (!['A', 'B', 'auto', null].includes(m.team)) return strike(p, 'bad_team');
  if (room.state !== 'lobby') return reject(p, 'not_in_lobby');
  if (!TEAM_MODES.has(room.mode)) return reject(p, 'no_teams_in_mode');
  if (m.team === 'A' || m.team === 'B') p.team = m.team;
  else { p.team = null; p.team = smaller(room); }
  if (Online) Online.onConfig(room);       // the bots even out the sides again
  sendRoom(room);
}
function onConfig(p, m) {
  const room = needHost(p);
  if (!room) return;
  if (room.state !== 'lobby') return reject(p, 'not_in_lobby');
  const sqm = sqMode(m.mode);       // Zone Duo / Trio / Quatuor: every client in the room must know squads
  if (sqm) for (const q of room.players.values()) if (!q.bot && !q.sqv) return reject(p, 'client_outdated');
  if (m.mode !== undefined && !sqm && !MODES.has(m.mode)) return strike(p, 'bad_mode');
  if (m.map !== undefined && !validMap(m.map)) return strike(p, 'bad_map');
  if (m.mode !== undefined && (sqm ? 'zone' : m.mode) !== 'zone' && room.players.size > MAX_PLAYERS) return reject(p, 'room_full');       // [cinquante] a big Zone room cannot turn into a 12-seat mode
  if (m.mode !== undefined) { room.mode = sqm ? 'zone' : m.mode; room.sq = sqm ? sqm.sq : 0; }
  if (m.zs !== undefined && room.mode === 'zone' && p.z50) { const e = zoneSize(room, m.zs); if (e) reject(p, e); }       // the mode and map still change
  if (bigZone(room)) for (const q of room.players.values()) if (!q.bot && !q.z50) { room.zs = 0; break; }       // back to Zone with an older page in the room: the map's own count
  if (m.map !== undefined && m.map !== room.map) { room.map = m.map; room.domPoints = null; room.sites = null; }
  for (const q of room.players.values()) if (q.id !== room.hostId) q.ready = false;
  normalizeTeams(room);
  if (Online) Online.onConfig(room);       // a new mode may have bots or not (room-list.js)
  sendRoom(room);
}
/** [cinquante] The host sets the Zone size (config, room options). Above 12 every human in the room must know it (z50), and the humans already in must fit. Returns an error code or null. */
function zoneSize(room, v) {
  if (room.mode !== 'zone' || !Zone) return 'bad_mode';
  if (!zsOk(v)) return 'bad_opts';
  if (room.state !== 'lobby' || room.match) return 'not_in_lobby';
  if (v > MAX_PLAYERS) for (const q of room.players.values()) if (!q.bot && !q.z50) return 'client_outdated';
  const old = room.zs; room.zs = v;
  if (room.players.size > capOf(room)) { room.zs = old; return 'room_full'; }
  return null;
}
function onStart(p) {
  const room = needHost(p);
  if (!room) return;
  if (room.state !== 'lobby') return reject(p, 'already_started');
  if (room.fx) return reject(p, 'not_host');       // [front-direct] a front match starts by itself and is played once (front-war.js)
  if (maintStops(room)) return reject(p, 'maintenance');
  if (room.mode !== 'zombie' && room.mode !== 'zone' && room.players.size < 2) return reject(p, 'not_enough_players');
  if (room.mode === 'zone') for (const q of room.players.values()) if (!q.zv || (room.sq > 1 && !q.bot && !q.sqv) || (bigZone(room) && !q.bot && !q.z50)) return reject(p, 'client_outdated');
  for (const q of room.players.values()) if (q.id !== room.hostId && !q.ready) return reject(p, 'players_not_ready');
  startMatch(room);
}
function onState(p, m) {
  const room = p.room;
  if (!room || !room.match || p.status !== 'alive') return;
  if (!num(m.x, -5000, 5000) || !num(m.y, -200, 1000) || !num(m.z, -5000, 5000) || !num(m.yaw, -1e4, 1e4) || !num(m.pitch, -2, 2)
    || !num(m.vx, -60, 60) || !num(m.vz, -60, 60) || !WEAPONS[m.weapon] || typeof m.crouch !== 'boolean') return strike(p, 'bad_state');
  const now = Date.now();
  let x = m.x, y = m.y, z = m.z;
  if (p.zoneTp && Zone) Zone.onState(p, m);
  if (p.hasPos && !p.snap && !(p.snapTill > now)) {       // [sabotage] snapTill: the round-start spot is taken as is, even after a late report of the old position
    // Clamp teleports to the fastest legal movement instead of trusting the client.
    const dt = Math.min(1, (now - p.stateAt) / 1000), max = MAX_SPEED * dt + 1;
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.hypot(dx, dy, dz);
    if (d > max) { const k = max / d; x = p.x + dx * k; y = p.y + dy * k; z = p.z + dz * k; }
  }
  Object.assign(p, { x, y, z, yaw: m.yaw, pitch: m.pitch, vx: m.vx, vz: m.vz, weapon: m.weapon, crouch: m.crouch, hasPos: true, snap: false, stateAt: now, dirty: true });
  if (Relay) Relay.track(p, now);       // sample time + lag-compensation history (net-relay.js); online bots come through here too
  if (FallRef) FallRef.track(p, now);       // [chute] highest recent positions: the top of a fall the page will report
}
function canFight(room) {
  const m = room.match;
  if (!m) return false;
  if (BOMBISH.has(m.mode)) return m.phase === 'live' || m.phase === 'planted';       // [sabotage]
  return m.phase === 'live';
}
function onShot(p, m) {
  const room = needRoom(p);
  if (!room) return;
  if (!canFight(room)) return reject(p, 'not_live');
  if (p.status !== 'alive' && !(Relay && Relay.grace(p, WEAPONS[m.weapon], Date.now()))) return reject(p, 'dead');       // grace: it left before the death (net-relay.js)
  if (p.down && Zone && Zone.downed && Zone.downed(p)) return reject(p, 'downed');       // Zone in squads: a downed soldier cannot shoot
  const w = WEAPONS[m.weapon];
  if (!w || w.gx) return strike(p, 'bad_weapon');       // equipment charges never go through 'shot': the referee opens their blast itself
  if (ECO(room.match) && !Sab.mayFire(p, m.weapon)) return reject(p, 'not_owned');       // [sabotage] only what was bought (or picked up from a teammate); [bombe-eco] ECO
  for (const k of ['ox', 'oy', 'oz']) if (!num(m[k], -6000, 6000)) return strike(p, 'bad_shot');
  for (const k of ['dx', 'dy', 'dz']) if (!num(m[k], -1.5, 1.5)) return strike(p, 'bad_shot');
  const len = Math.hypot(m.dx, m.dy, m.dz);
  if (len < 0.5 || len > 1.5) return strike(p, 'bad_shot');
  if (p.hasPos && !p.snap && Math.hypot(m.ox - p.x, m.oy - (p.y + 1.5), m.oz - p.z) > 4) return reject(p, 'bad_origin');
  // Optional mirror data for projectiles: id and launch velocity (a thrown grenade carries part of the thrower's speed).
  const pr = w.proj || null; let pid = 0, vel = null;
  if (pr) {
    if (m.pid !== undefined) { if (!num(m.pid, 0, 1e9)) return strike(p, 'bad_shot'); pid = Math.floor(m.pid); }
    if (m.vx !== undefined || m.vy !== undefined || m.vz !== undefined) {
      const lim = pr.speed * 1.5 + 15;
      if (!num(m.vx, -lim, lim) || !num(m.vy, -lim, lim) || !num(m.vz, -lim, lim) || Math.hypot(m.vx, m.vy, m.vz) > lim) return strike(p, 'bad_shot');
      vel = [r2(m.vx), r2(m.vy), r2(m.vz)];
    }
  }
  // Per-weapon bucket (see prepWeapon): bursts and jitter are tolerated, the sustained rate is capped at the legal rate +15 %.
  const now = Date.now();
  const b = p.fire[m.weapon] || (p.fire[m.weapon] = { n: w.cap, at: now });
  b.n = Math.min(w.cap, b.n + (now - b.at) / 1000 * w.rate); b.at = now;
  if (b.n < 1) { if (Relay && Relay.deferShot(p, m)) return; return reject(p, 'fire_rate'); }       // a clump after a network stall waits for its legal turn
  if (w.life !== Infinity && room.mode !== 'zombie') {       // limited spare rounds per life (zombie waves resupply, so no cap there)
    const used = p.used[m.weapon] || 0;
    if (p.inv) { const e = carried(p, m.weapon); if (!e || lootLeft(e) <= 0) return reject(p, 'no_ammo'); }      // loot-aware client: the rounds it really carries
    else if (used >= w.life) return reject(p, 'no_ammo');
    p.used[m.weapon] = used + 1;
  }
  b.n -= 1;
  if (p.inv && w.kind !== 'melee') { const e = carried(p, m.weapon); if (e) { if (e.a > 0) e.a--; else if (e.r > 0) e.r--; } }
  if (w.blast) {       // explosive: no direct-hit credit; the detonation ('boom') opens the splash hits
    p.live.push({ weapon: m.weapon, pid, at: now, x: m.ox, y: m.oy, z: m.oz });
    if (p.live.length > 16) p.live.shift();
  } else {
    p.credits.push({ weapon: m.weapon, n: w.pellets, at: now, exp: now + w.ttl });
    if (p.credits.length > 32) p.credits.shift();
  }
  const out = { t: 'shot', id: p.id, ox: r2(m.ox), oy: r2(m.oy), oz: r2(m.oz), dx: +(m.dx / len).toFixed(4), dy: +(m.dy / len).toFixed(4), dz: +(m.dz / len).toFixed(4), weapon: m.weapon };
  if (w.kind !== 'hitscan') { out.k = w.kind === 'melee' ? 'm' : w.kind === 'thrown' ? 't' : 'p'; if (pr) { out.pid = pid; if (vel) { out.vx = vel[0]; out.vy = vel[1]; out.vz = vel[2]; } } }
  all(room, out, p);
  if (p.sgUntil) guardEnd(room, p, w.kind === 'thrown' ? 'throw' : 'fire');       // an accepted shot, swing or throw ends the spawn protection
}
// A client reports that one of its own explosive projectiles went off. Relayed for the visuals; remembered to validate the splash hits.
function onBoom(p, m) {
  const room = needRoom(p);
  if (!room) return;
  if (!canFight(room)) return reject(p, 'not_live');
  const w = WEAPONS[m.weapon];
  if (!w || !w.blast) return strike(p, 'bad_weapon');
  if (!num(m.x, -6000, 6000) || !num(m.y, -200, 1000) || !num(m.z, -6000, 6000) || (m.pid !== undefined && !num(m.pid, 0, 1e9))) return strike(p, 'bad_boom');
  const now = Date.now(), pid = m.pid === undefined ? 0 : Math.floor(m.pid), pr = w.proj;
  while (p.live.length && now - p.live[0].at > 15000) p.live.shift();
  let i = p.live.findIndex(s => s.weapon === m.weapon && s.pid === pid);
  if (i < 0) i = p.live.findIndex(s => s.weapon === m.weapon);
  if (i < 0) return reject(p, 'no_shot');
  const s = p.live[i], age = (now - s.at) / 1000;
  // It cannot outlive its fuse nor have flown further than its speed allows (+12 m/s inherited from a moving thrower).
  if (age > pr.fuse + 1.5 || Math.hypot(m.x - s.x, m.y - s.y, m.z - s.z) > (pr.speed + 12) * Math.min(pr.fuse, age + 0.5) + 3) { p.live.splice(i, 1); return reject(p, 'bad_boom'); }
  p.live.splice(i, 1);
  p.booms.push({ weapon: m.weapon, x: m.x, y: m.y, z: m.z, at: now, hits: 0, seen: new Set() });
  if (p.booms.length > 6) p.booms.shift();
  all(room, { t: 'boom', id: p.id, x: r2(m.x), y: r2(m.y), z: r2(m.z), weapon: m.weapon, pid }, p);
}
// Splash damage: reported by the shooter per victim, right after the detonation it belongs to.
function onSplash(p, m, room, w) {
  const now = Date.now(), pr = w.proj;
  const zombie = isNpc(room, m.target);
  const target = zombie ? null : room.players.get(m.target);
  if (!zombie && !target) return reject(p, 'bad_target');
  const self = target === p;
  if (target) {
    if (target.status !== 'alive') return reject(p, 'target_dead');
    if (self ? !(pr.self > 0) : (room.mode === 'zombie' || (TEAM_MODES.has(room.mode) && target.team === p.team) || (room.sq > 1 && Zone && Zone.allies(room, target, p)))) return reject(p, 'friendly_fire');       // room.sq: squadmates
  }
  while (p.booms.length && now - p.booms[0].at > BOOM_TTL) p.booms.shift();
  let boom = null, dist = 0;
  for (let i = p.booms.length - 1; i >= 0 && !boom; i--) {
    const q = p.booms[i];
    if (q.weapon !== m.weapon || q.hits >= SPLASH_CAP || q.seen.has(m.target)) continue;
    if (target && target.hasPos) {       // distance from the blast to the nearest point of the body (feet to head)
      const tp = Relay ? Relay.seen(p, target, now) : target;       // lag compensation: the target where the shooter saw it, when that is closer
      const cy = clamp(q.y, target.y, target.y + 1.8), d = Math.min(Math.hypot(target.x - q.x, cy - q.y, target.z - q.z), Math.hypot(tp.x - q.x, clamp(q.y, tp.y, tp.y + 1.8) - q.y, tp.z - q.z));
      if (d > pr.radius + SPLASH_SLACK) continue;
      dist = d;
    }
    boom = q;
  }
  if (!boom) return reject(p, 'no_boom');
  boom.hits++; boom.seen.add(m.target);
  // Same falloff as the client (100 % at the centre, 10 % at the edge), measured SPLASH_SLACK closer to forgive lag.
  const fall = 1 - 0.9 * Math.max(0, dist - SPLASH_SLACK) / pr.radius;
  const amount = Math.min(m.damage, w.dmg * fall * (self ? pr.self : 1));
  if (!(amount > 0)) return;
  if (zombie) {
    if (room.mode === 'zone') { Zone.botHit(room, m.target, p, amount, false, m.weapon); return; }
    const host = room.players.get(room.hostId);
    if (host) send(host, { t: 'action', type: 'z_hit', from: p.id, data: { zombie: m.target, damage: r2(amount), head: false, weapon: m.weapon } });
    return;
  }
  if (!self) target.damageBy.set(p.id, now);
  if (applyDamage(room, target, amount, p, m.weapon, false)) killPlayer(room, target, p, m.weapon, false);
}
function onHit(p, m) {
  const room = needRoom(p);
  if (!room) return;
  if (m.weapon === 'barrel') return onPropSplash(p, m, room);
  if (!canFight(room)) return reject(p, 'not_live');
  const w = WEAPONS[m.weapon];
  if (!w) return strike(p, 'bad_weapon');
  if (typeof m.target !== 'string' || m.target.length > 16 || !num(m.damage, 0.01, 1e6) || typeof m.head !== 'boolean') return strike(p, 'bad_hit');
  if (w.blast) { if (m.splash !== true) return reject(p, 'no_shot'); return onSplash(p, m, room, w); }       // a grenade can go off after its owner died
  if (p.status !== 'alive' && !(Relay && Relay.grace(p, w, Date.now()))) return reject(p, 'dead');       // grace: it left before the death (net-relay.js)
  const zombie = isNpc(room, m.target);
  const target = zombie ? null : room.players.get(m.target);
  if (!zombie && (!target || target === p)) return reject(p, 'bad_target');
  if (target) {
    if (target.status !== 'alive') return reject(p, 'target_dead');
    if (room.mode === 'zombie' || (TEAM_MODES.has(room.mode) && target.team === p.team) || (room.sq > 1 && Zone && Zone.allies(room, target, p))) return reject(p, 'friendly_fire');       // room.sq: squadmates
  }
  const now = Date.now();
  while (p.credits.length && now > (p.credits[0].exp || p.credits[0].at + CREDIT_TTL)) p.credits.shift();
  const credit = p.credits.find(c => c.weapon === m.weapon && c.n > 0 && now <= (c.exp || c.at + CREDIT_TTL));
  if (!credit) return reject(p, 'no_shot');
  let falloff = 1;
  if (target && p.hasPos && target.hasPos) {
    const tp = Relay ? Relay.seen(p, target, now) : target;       // lag compensation: where the shooter saw the target, when that is closer
    const d = Math.min(Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z), Math.hypot(p.x - tp.x, p.y - tp.y, p.z - tp.z));
    if (d > MAX_RAY) return reject(p, 'out_of_range');
    if (w.kind === 'melee') { if (d > w.range + MELEE_SLACK) return reject(p, 'out_of_range'); }
    else if (w.flame) { if (d > w.range + MELEE_SLACK) return reject(p, 'out_of_range'); }       // a flame does not carry past its reach
    else if (d > w.range * 1.1) falloff = 0.55; // the client applies .55 beyond weapon range
  }
  const perPellet = w.kind === 'melee' ? w.dmg * w.maxMul : w.dmg * falloff * (m.head ? w.hs : 1);      // a knife doubles from behind
  const pellets = Math.min(credit.n, Math.max(1, Math.ceil(m.damage / perPellet - 1e-6)));
  credit.n -= pellets;
  let amount = Math.min(m.damage, perPellet * pellets);
  if (target && ECO(room.match)) amount = Sab.helmet(target, amount, w, m.head);       // [sabotage] a helmet halves the headshot bonus; [bombe-eco] ECO
  if (zombie) {
    if (room.mode === 'zone') { Zone.botHit(room, m.target, p, amount, m.head, m.weapon); return; }
    const host = room.players.get(room.hostId);
    if (host) send(host, { t: 'action', type: 'z_hit', from: p.id, data: { zombie: m.target, damage: r2(amount), head: m.head, weapon: m.weapon } });
    return;
  }
  target.damageBy.set(p.id, now);
  if (applyDamage(room, target, amount, p, m.weapon, m.head)) killPlayer(room, target, p, m.weapon, m.head);
  else if (w.flame && !guarded(target)) { const b = target.burn; target.burn = { by: p.id, weapon: m.weapon, until: now + w.flame.t * 1000, next: b ? b.next : now + 250 }; }       // the server owns the burn: same damage for every client
}
/* Damage over time after a flame hit. Ends on death, on respawn, or when its time is up. */
function tickBurn(room, now) {
  for (const t of room.players.values()) {
    const b = t.burn; if (!b) continue;
    if (t.status !== 'alive' || now >= b.until || !canFight(room)) { t.burn = null; continue; }
    if (now < b.next) continue;
    b.next += 250; const w = WEAPONS[b.weapon], by = room.players.get(b.by) || null;
    if (!w || !w.flame) { t.burn = null; continue; }
    if (by) t.damageBy.set(by.id, now);
    if (applyDamage(room, t, w.flame.dps * .25, by, b.weapon, false)) { t.burn = null; killPlayer(room, t, by || t, b.weapon, false); }
  }
}

function cleanFlat(data) {
  if (data === undefined || data === null) return {};
  if (!isObj(data)) return null;
  const keys = Object.keys(data);
  if (keys.length > 8) return null;
  const out = {};
  for (const k of keys) {
    if (!/^[A-Za-z0-9_]{1,16}$/.test(k)) return null;
    const v = data[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string') out[k] = cleanText(v, 120);
    else return null;
  }
  return out;
}
function cleanPoint(c, defR) {
  if (!isObj(c) || !num(c.x, -5000, 5000) || !num(c.z, -5000, 5000)) return null;
  if (c.y !== undefined && !num(c.y, -200, 1000)) return null;
  if (c.r !== undefined && !num(c.r, 1, 40)) return null;
  return { x: r2(c.x), y: r2(c.y || 0), z: r2(c.z), r: clamp(c.r === undefined ? defR : c.r, 1.5, 15) };
}
function onAction(p, msg) {
  const room = needRoom(p);
  if (!room) return;
  const type = msg.type, d = msg.data;
  if (typeof type !== 'string' || type.length > 24) return strike(p, 'bad_action');
  const m = room.match, isHost = room.hostId === p.id;
  const hostOnly = () => { if (isHost) return true; reject(p, 'not_host'); return false; };
  if (Zone && /^(zone_|zb_)/.test(type)) { if (!m || m.mode !== 'zone') return; return Zone.onAction(p, room, type, d); }       // a report still on the wire when the match ended is not an error
  switch (type) {
    case 'loadout': {
      if (!isObj(d) || !Object.hasOwn(CLASSES, String(d.cls))) return strike(p, 'bad_class');
      p.cls = d.cls;
      if (!m) { resetLife(p); p.status = 'lobby'; sendRoom(room); }
      return;
    }
    case 'dom_points': {
      if (!hostOnly()) return;
      if (!isObj(d) || !Array.isArray(d.points) || d.points.length !== 3) return strike(p, 'bad_points');
      const pts = d.points.map(c => cleanPoint(c, DOM.radius));
      if (pts.includes(null)) return strike(p, 'bad_points');
      if (m && m.mode === 'dom' && m.points) return reject(p, 'points_locked');
      room.domPoints = pts;
      if (m && m.mode === 'dom') { m.points = buildPoints(pts); sendScore(room); }
      return sendRoom(room);
    }
    case 'bomb_sites': {
      if (!hostOnly()) return;
      if (!isObj(d)) return strike(p, 'bad_sites');
      const A = cleanPoint(d.A, 5), B = cleanPoint(d.B, 5);
      if (!A || !B) return strike(p, 'bad_sites');
      if (m && BOMBISH.has(m.mode) && room.sites) return reject(p, 'sites_locked');       // [sabotage]
      room.sites = { A, B };
      return sendRoom(room);
    }
    case 'plant_start': {
      if (!m || !BOMBISH.has(m.mode)) return reject(p, 'wrong_mode');       // [sabotage]
      if (!isObj(d) || (d.site !== 'A' && d.site !== 'B')) return strike(p, 'bad_site');
      if (!room.sites) return reject(p, 'sites_missing');
      if (m.phase !== 'live' || p.status !== 'alive' || p.team !== m.attackers) return reject(p, 'cannot_plant');
      if (m.plantAct) return reject(p, 'plant_in_progress');
      if (ECO(m) && !Sab.mayPlant(room, p)) return reject(p, 'no_charge');       // [sabotage] one charge per round: only its carrier plants; [bombe-eco] ECO: Bombe too
      if (!p.hasPos || dist2d(p, room.sites[d.site]) > room.sites[d.site].r || Math.abs(p.y - room.sites[d.site].y) > SITE_DY) return reject(p, 'not_at_site');       // [bombe-eco] on the site's floor, not under or above it
      m.plantAct = { by: p.id, site: d.site, ends: Date.now() + T(RB(m).plant) }; if (p.sgUntil) guardEnd(room, p, 'plant');       // [sabotage] RB
      return notify(room, 'plant_start', { by: p.id, site: d.site, duration: T(RB(m).plant) });
    }
    case 'plant_cancel':
      if (m && m.plantAct && m.plantAct.by === p.id) { m.plantAct = null; notify(room, 'plant_cancel', { by: p.id }); }
      return;
    case 'defuse_start': {
      if (!m || !BOMBISH.has(m.mode)) return reject(p, 'wrong_mode');       // [sabotage] BOMBISH, RB
      if (m.phase !== 'planted' || p.status !== 'alive' || p.team === m.attackers) return reject(p, 'cannot_defuse');
      if (m.defuseAct) return reject(p, 'defuse_in_progress');
      if (!p.hasPos || dist2d(p, m.bomb) > RB(m).defuseR || Math.abs(p.y - m.bomb.y) > SITE_DY) return reject(p, 'not_at_bomb');       // [bombe-eco] not through a floor or a ceiling
      m.defuseAct = { by: p.id, ends: Date.now() + T(RB(m).defuse) }; if (p.sgUntil) guardEnd(room, p, 'defuse');
      return notify(room, 'defuse_start', { by: p.id, duration: T(RB(m).defuse) });
    }
    case 'defuse_cancel':
      if (m && m.defuseAct && m.defuseAct.by === p.id) { m.defuseAct = null; notify(room, 'defuse_cancel', { by: p.id }); }
      return;
    case 'sab_buy': case 'sab_req': {       // [sabotage] a purchase, or the solde and kit after the map load
      if (!m || !ECO(m)) return reject(p, 'wrong_mode');       // [bombe-eco] ECO: Bombe with the solde too
      if (Sab.onAction(room, p, type, d) === 'bad') return strike(p, 'bad_buy');
      return;
    }
    case 'z_sync': {
      if (!hostOnly()) return;
      if (!m || m.mode !== 'zombie') return reject(p, 'wrong_mode');
      if (!isObj(d) || !Array.isArray(d.zombies) || d.zombies.length > 64) return strike(p, 'bad_zombies');
      const zs = [];
      for (const z of d.zombies) {
        if (!isObj(z) || !Number.isInteger(z.id) || z.id < 0 || z.id > 1e9 || !num(z.x, -5000, 5000) || !num(z.z, -5000, 5000)) return strike(p, 'bad_zombies');
        zs.push({ id: z.id, x: r2(z.x), y: num(z.y, -200, 1000) ? r2(z.y) : 0, z: r2(z.z), yaw: num(z.yaw, -1e4, 1e4) ? r2(z.yaw) : 0, hp: num(z.hp, 0, 1e5) ? r2(z.hp) : 0, state: cleanText(z.state, 12) });
      }
      if (Live) Live.mirrorZombies(room, p, zs);       // [admin-live] JSON copy for the invisible spectators
      if (Relay) return Relay.zombies(room, p, zs);
      const s = JSON.stringify({ t: 'action', type: 'z_sync', from: p.id, data: { zombies: zs } });
      for (const q of room.players.values()) if (q !== p) raw(q, s, true);
      return;
    }
    case 'z_kill': {
      if (!hostOnly()) return;
      if (!m || m.mode !== 'zombie' || m.phase !== 'live') return reject(p, 'wrong_mode');
      if (!isObj(d) || !Number.isInteger(d.id) || d.id < 0 || d.id > 1e9) return strike(p, 'bad_zombie');
      if (m.seen.has(d.id)) return reject(p, 'duplicate_zombie');
      m.seen.add(d.id); m.remaining--;
      const killer = typeof d.by === 'string' ? room.players.get(d.by) : null;
      if (killer) { killer.kills++; killer.score += 50; }
      notify(room, 'z_kill', { id: d.id, by: killer ? killer.id : null, remaining: m.remaining });
      sendScore(room);
      if (m.remaining <= 0) waveCleared(room);
      return;
    }
    case 'z_damage': {
      if (!hostOnly()) return;
      if (!m || m.mode !== 'zombie' || m.phase !== 'live') return reject(p, 'wrong_mode');
      if (!isObj(d) || typeof d.target !== 'string' || !num(d.damage, 0.01, 1000)) return strike(p, 'bad_damage');
      const t = room.players.get(d.target);
      if (!t || t.status !== 'alive') return reject(p, 'bad_target');
      if (applyDamage(room, t, Math.min(d.damage, ZOMBIE.maxHit), null, 'zombie', false)) {
        t.status = 'downed'; t.hp = 0; t.deaths++; t.bleedAt = Date.now() + T(ZOMBIE.bleed); t.revive = null;
        all(room, { t: 'death', id: t.id, by: null, downed: true, bleedMs: T(ZOMBIE.bleed) });
        sendScore(room);
        checkWipe(room);
      }
      return;
    }
    case 'revive_start': {
      if (!m || m.mode !== 'zombie') return reject(p, 'wrong_mode');
      if (!isObj(d) || typeof d.target !== 'string') return strike(p, 'bad_target');
      const t = room.players.get(d.target);
      if (p.status !== 'alive' || !t || t === p || t.status !== 'downed') return reject(p, 'cannot_revive');
      if (!p.hasPos || !t.hasPos || dist2d(p, t) > ZOMBIE.reviveR) return reject(p, 'too_far');
      p.revive = { target: t.id, ends: Date.now() + T(ZOMBIE.revive) };
      return notify(room, 'revive_start', { by: p.id, target: t.id, duration: T(ZOMBIE.revive) });
    }
    case 'revive_cancel':
      if (p.revive) { p.revive = null; notify(room, 'revive_cancel', { by: p.id }); }
      return;
    default: {
      if (!RELAY_ACTIONS.has(type)) return strike(p, 'bad_action');
      const clean = cleanFlat(d);
      if (!clean) return strike(p, 'bad_action');
      all(room, { t: 'action', type, from: p.id, data: clean }, p);
    }
  }
}

/* ---------- equipment (gear-referee.js at the root, like the Zone referee: the deploy copies only server.js from this folder) ---------- */
let GearRef = null;
try {
  const data = require('../gear-data.js'); GearRef = require('../gear-referee.js');
  const defs = data.blastDefs(); for (const id of Object.keys(defs)) if (!WEAPONS[id]) { WEAPONS[id] = prepWeapon(defs[id]); WEAPONS[id].gx = true; }
} catch (e) { GearRef = null; console.log('equipment referee not available:', e.message); }
function makeGear(room) {
  if (!GearRef) return null;
  return GearRef.createGearCore({
    now: () => Date.now(), all: (o, except) => all(room, o, except), send, players: () => room.players.values(), canFight: () => canFight(room),
    isEnemy: (a, b) => a !== b && room.mode !== 'zombie' && !(TEAM_MODES.has(room.mode) && a.team === b.team) && !(room.sq > 1 && Zone && Zone.allies(room, a, b)),
    npcs: () => room.mode === 'zombie' || room.mode === 'zone', emptyStart: () => room.mode === 'zone',
    blast(owner, id, x, y, z, oid) { owner.live.push({ weapon: id, pid: oid, at: Date.now(), x, y, z }); if (owner.live.length > 16) owner.live.shift(); },       // the owner's client then reports boom and splash hits as for a grenade
    hurt(q, amount, owner, id) { if (!(amount > 0) || !room.match || q.status !== 'alive') return; const by = owner || q; if (owner && q !== owner) q.damageBy.set(owner.id, Date.now()); if (applyDamage(room, q, amount, by, id, false)) killPlayer(room, q, by, id, false); },
    refill(p) { if (p.inv) for (const e of p.inv.w) { const w = WEAPONS[e.id]; if (w.reserve !== undefined) e.r = w.reserve; } },
    placeCheck(p, m, it, now) { const b = room.match && room.match.bk; return b ? b.placeCheck(p, m, it, now) : 'off'; },       // breaching charge (breach-referee.js)
    detonated(o, now) { const b = room.match && room.match.bk; if (b) b.detonated(o, now); },
    loadout(p) { return ECO(room.match) ? Sab.gearLoad(p) : null; },       // [sabotage] the slots of a life come from the kit; [bombe-eco] ECO
  });
}
/* ---------- breachable walls (breach-referee.js + map-breach-data.js at the root, like the gear referee). Without them: no breach, as before.
   The server has no map geometry: it holds which panels are blown and checks the charge (panel, distance, plant time), then tells every client. */
let BreachRef = null;
try { require('../map-breach-data.js'); BreachRef = require('../breach-referee.js'); } catch (e) { BreachRef = null; console.log('breach referee not available:', e.message); }
function makeBreach(room) {
  if (!BreachRef || !GearRef) return null;
  try { return BreachRef.createBreachCore({ now: () => Date.now(), map: () => room.map, all: o => all(room, o), send }); } catch (e) { console.error('breach setup', e); return null; }
}
function onBreach(p, m) {
  const b = p.room && p.room.match && p.room.match.bk; if (!b || typeof m.a !== 'string') return;
  if (m.a === 'plant' && p.sgUntil && Guard) guardEnd(p.room, p, 'gear');       // starting a plant is an action: no more spawn protection
  b.msg(p, m);
}
function onGear(p, m) { const g = p.room && p.room.match && p.room.match.gx; if (g && typeof m.a === 'string') { if (p.sgUntil && Guard && Guard.isGearAct(m.a)) guardEnd(p.room, p, 'gear'); g.msg(p, m); } }
function gearDeath(room, v) {
  const g = room.match && room.match.gx; if (!g) return;
  const left = g.onDeath(v);
  if (left && left.length && v.hasPos && room.mode !== 'zombie' && !ECO(room.match)) addDrops(room, left.map(e => ({ k: 'x', w: e.id, a: e.n, r: 0 })), v.x, v.y, v.z);       // [sabotage] there only the main weapon falls; [bombe-eco] ECO
}

/* ---------- spawn protection (spawn-guard.js at the root, like the gear referee). Without the file the server runs as before. ----------
   A respawn starts it (length per mode), the player's first shot, throw, gear use, plant, defuse or capture ends it, and applyDamage refuses
   every hit meanwhile. Every client gets {t:'sg', id, ms} (ms 0 = over); clients that do not know 'sg' (rc5) ignore it and keep playing. */
let Guard = null;
try { Guard = require('../spawn-guard.js'); } catch (e) { Guard = null; console.log('spawn protection not available:', e.message); }
/* [chute] fall damage (fall-referee.js + fall-rules.js at the root): the page reports a landing, this server checks it against the positions it saw. Without them no page ever reports one. */
let FallRef = null;
try { FallRef = require('../fall-referee.js')({ send, all, reject, strike, canFight, applyDamage, killPlayer, sendScore, checkWipe, ZOMBIE, T, num, isObj }); } catch (e) { FallRef = null; console.log('fall damage not available:', e.message); }
function guarded(p) { return !!Guard && !!p.sgUntil && Guard.blocksDamage(p, Date.now()); }
function guardStart(room, p) { if (!Guard || !room.match) return; const ms = Guard.start(p, room.mode, Date.now()); if (ms > 0) all(room, { t: 'sg', id: p.id, ms }); }
function guardEnd(room, p, why) { if (Guard && room && Guard.end(p, why, Date.now())) all(room, { t: 'sg', id: p.id, ms: 0, why }); }
/** Domination: a protected player stays out of the count; walking onto a point he would change ends the protection. */
function guardPoint(room, q, c) { if (!Guard) return false; const was = q.sgUntil, held = Guard.onPoint(q, c.owner === q.team, c.progress * (q.team === 'A' ? 1 : -1), Date.now()); if (was && !q.sgUntil && !held) all(room, { t: 'sg', id: q.id, ms: 0, why: 'capture' }); return held; }
/** A client that finished loading asks who is protected right now (late joiners included). */
function onGuard(p, m) {
  const room = p.room; if (!Guard || !room || !room.match || !isObj(m) || m.a !== 'req') return;
  const now = Date.now(), l = []; for (const q of room.players.values()) { const ms = Guard.left(q, now); if (ms > 0) l.push([q.id, Math.round(ms)]); }
  send(p, { t: 'sg', op: 'sync', l });
}

try { Relay = require('../net-relay.js')({ take, strike, reject, dispatch: (p, m) => HANDLERS[m.t][1](p, m), onState, onAction, WEAPONS, raw, OPEN: WebSocket.OPEN, HARD_BUFFER }); }
catch (e) { Relay = null; console.warn('compact protocol unavailable:', e.message); }
const HANDLERS = {
  nc: ['lobby', (p, m) => { if (Relay) Relay.onCaps(p, m); }], ncw: ['loot', (p, m) => { if (Relay) Relay.onWeapon(p, m); }],
  create: ['join', onCreate], join: ['join', onJoin], ready: ['lobby', onReady], team: ['lobby', onTeam], config: ['lobby', onConfig],
  flow: ['flow', (p, m) => { if (Flow) Flow.onMessage(p, m); }], sg: ['flow', onGuard],
  fl: ['hit', (p, m) => { if (FallRef) FallRef.onFall(p, m); }],       // [chute] a landing that hurts (fall-referee.js)
  start: ['lobby', onStart], state: ['state', onState], shot: ['shot', onShot], hit: ['hit', onHit], boom: ['boom', onBoom], action: ['action', onAction], inv: ['loot', onInv], take: ['loot', onTake], att: ['loot', onAtt], fin: ['loot', onFin], fit: ['loot', onFit], prop: ['prop', onProp], gx: ['gx', onGear], bk: ['prop', onBreach],
  ping: ['ping', (p, m) => { if (num(m.c, 0, 1e15)) send(p, { t: 'pong', c: m.c, ts: Date.now() }); else strike(p, 'bad_ping'); }],
};
/* ---------- public rooms, quick play and online bots (room-list.js and net-bots.js at the root). Without them: private rooms only, no bots. ---------- */
let Online = null;
try {
  Online = require('../room-list.js')({ rooms, MODES, TEAM_MODES, MAX_PLAYERS, LIMITS, ORIGINS, TRUST_PROXY, WEAPONS, send, reject, strike, notify, sendRoom, sendScore, onCreate, onJoin, startMatch: room => { if (!maintStops(room)) startMatch(room); },
    guardStart, validMap, isObj, num, onState, onShot, onHit, onBoom, onAction, resetLife, checkBombElimination, FIT_IDS, capOf, bigZone, zoneSize, ZONE_MAX, ZONE_HUMANS, pseudoTaken });       // pseudoTaken [en-ligne]
  Object.assign(HANDLERS, Online.handlers);
} catch (e) { Online = null; console.warn('public rooms and online bots unavailable:', e.message); }
/* ---------- living front (front-war.js and front-store.js at the root): sides, territories, weekly offensive, seasons. Without them: no front. ---------- */
let Front = null;
try { Front = require('../front-war.js')({ rooms, T, ORIGINS, TRUST_PROXY, LIMITS, send,
  reject, onCreate, onJoin, startMatch: room => { if (!maintStops(room)) startMatch(room); }, sendScore, CLASSES, MAX_PLAYERS, online: () => Online }); Object.assign(HANDLERS, Front.handlers); }       // [front-direct] the front's own matches (fq)
catch (e) { Front = null; console.warn('living front unavailable:', e.message); }
/* ---------- player accounts (account-server.js, auth-google.js, account-store.js at the root): Google sign-in, profile sync. Without them: guests only. ---------- */
let Accounts = null;
try { Accounts = require('../account-server.js')({ ORIGINS, TRUST_PROXY, rooms, send, take, leave: leaveRoom, sockets: () => wss.clients, live: () => Live, maint: () => Maint, front: () => Front, bugs: () => Bugs, sendRoom, sendScore }); if (Accounts && Accounts.handlers) Object.assign(HANDLERS, Accounts.handlers); }       // rooms, sockets, leave: admin tools (admin-server.js: online view, kick, ban); front: the season ranking (front-rank.js)
catch (e) { Accounts = null; console.warn('player accounts unavailable:', e.message); }

/* ---------- [admin-live] live admin control (admin-live.js) and maintenance mode (maint-server.js) at the root. Without them: as before. ---------- */
let Live = null, Maint = null;
try {
  Live = require('../admin-live.js')({ rooms, send, raw, all, sendRoom, sendScore, sendRound, roomView, scoreView, lootView, killPlayer, respawn, endMatch, leaveRoom, capOf, bigZone, TEAM_MODES, OPEN: WebSocket.OPEN,
    zone: () => Zone, accounts: () => Accounts, maint: () => Maint, checkBomb: checkBombElimination,
    propSync(p, room) { const ps = room.match && room.match.props; if (ps) send(p, { t: 'prop', ...propView(ps) }); },
    guardSync(p, room) { if (!Guard || !room.match) return; const now = Date.now(), l = []; for (const q of room.players.values()) { const ms = Guard.left(q, now); if (ms > 0) l.push([q.id, Math.round(ms)]); } send(p, { t: 'sg', op: 'sync', l }); } });
} catch (e) { Live = null; console.warn('live admin control unavailable:', e.message); }
try {
  const AS = require('../account-store.js');
  Maint = require('../maint-server.js')({ dir: AS.dataDir(process.env), writeAtomic: AS.writeAtomic, ORIGINS, TRUST_PROXY, root: ROOT,
    broadcast(msg) { const s = JSON.stringify(msg); for (const ws of wss.clients) if (ws.player) raw(ws.player, s); },
    onZero() { for (const room of [...rooms.values()]) { if (!room.match) continue; room.paused = null; try { endMatch(room, Live ? null : null, 'maintenance'); } catch (e) { console.error('maintenance end', room.code, e); } } } });
} catch (e) { Maint = null; console.warn('maintenance mode unavailable:', e.message); }
/* map notes of the admin map inspector (mapnotes-server.js at the root). Without it: no notes. */
let MapNotes = null;
try { const AS = require('../account-store.js'); MapNotes = require('../mapnotes-server.js')({ dir: AS.dataDir(process.env), writeAtomic: AS.writeAtomic, accounts: () => Accounts, ORIGINS, TRUST_PROXY }); }
catch (e) { MapNotes = null; console.warn('map notes unavailable:', e.message); }
/* [stats] match statistics for the admins (stats-server.js at the root). Without it: no statistics. */
let Stats = null;
try { const AS = require('../account-store.js'); Stats = require('../stats-server.js')({ dir: AS.dataDir(process.env), writeAtomic: AS.writeAtomic, accounts: () => Accounts, ORIGINS, TRUST_PROXY }); }
catch (e) { Stats = null; console.warn('stats unavailable:', e.message); }
/* [visites] site visit statistics for the admins (visits-server.js at the root): the pages' audience beacons, no cookie, no address kept. Without it: no visit counted. */
let Visits = null;
try { const AS = require('../account-store.js'); Visits = require('../visits-server.js')({ dir: AS.dataDir(process.env), writeAtomic: AS.writeAtomic, writeAtomicSync: AS.writeAtomicSync, accounts: () => Accounts, ORIGINS, TRUST_PROXY }); }
catch (e) { Visits = null; console.warn('visits unavailable:', e.message); }
/* bug reports (« SIGNALER UN BUG », bugs-server.js at the root). Without it: no reports. */
let Bugs = null;
try { const AS = require('../account-store.js'); Bugs = require('../bugs-server.js')({ dir: AS.dataDir(process.env), writeAtomic: AS.writeAtomic, accounts: () => Accounts, ORIGINS, TRUST_PROXY }); }
catch (e) { Bugs = null; console.warn('bug reports unavailable:', e.message); }

/* ---------- connection lifecycle ---------- */
function leaveRoom(p) {
  const room = p.room;
  if (!room) return;
  room.players.delete(p.id); p.room = null;
  if (Online) { try { Online.onLeave(room, p); } catch (e) { console.error('room list leave', e); } }       // no human left: the bots go too; otherwise one takes the seat
  if (room.players.size === 0) { if (Live) Live.onEnd(room, 'closed'); room.match = null; rooms.delete(room.code); return; }
  const m = room.match;
  if (m && m.gx) m.gx.onLeave(p);
  if (m && BOMBISH.has(m.mode)) {       // [sabotage]
    if (ECO(m)) Sab.left(room, p);       // [sabotage] its carrier leaves: the charge falls where he stood; [bombe-eco] ECO
    if (m.plantAct && m.plantAct.by === p.id) { m.plantAct = null; notify(room, 'plant_cancel', { by: p.id }); }
    if (m.defuseAct && m.defuseAct.by === p.id) { m.defuseAct = null; notify(room, 'defuse_cancel', { by: p.id }); }
  }
  notify(room, 'player_left', { id: p.id, name: p.name });
  if (room.hostId === p.id) {
    room.hostId = room.players.keys().next().value;
    const h = room.players.get(room.hostId);
    notify(room, 'host_changed', { id: room.hostId });
    if (m && m.mode === 'zombie') send(h, { t: 'action', type: 'z_resync', from: null, data: { wave: m.wave, remaining: m.remaining, phase: m.phase, killed: [...m.seen] } });
  }
  if (m) {
    if (m.mode === 'ffa' && room.players.size < 2) endMatch(room, room.players.keys().next().value, 'forfeit');
    else if (TEAM_MODES.has(m.mode) && (teamCount(room, 'A') === 0 || teamCount(room, 'B') === 0)) endMatch(room, teamCount(room, 'A') ? 'A' : 'B', 'forfeit');
    else if (BOMBISH.has(m.mode)) checkBombElimination(room);       // [sabotage]
    else if (m.mode === 'zombie') checkWipe(room);
    else if (m.mode === 'zone' && Zone) Zone.onLeave(room, p);
  }
  if (!m && Flow) Flow.onLeave(room, p);
  if (rooms.has(room.code)) sendRoom(room);
}

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD, perMessageDeflate: false });
try { require('../mem-watch.js')({ rooms, sockets: () => wss.clients, server, trustProxy: TRUST_PROXY }); } catch (e) { console.log('memory watch not available:', e.message); }       // [mem-watch] the memory in the log every 10 min and at once over 300 / 380 / 440 MB (Render restarted the service over its 512 MB on 6/12)
server.on('upgrade', (req, socket, head) => {
  let pathname = '';
  try { pathname = new URL(req.url, 'http://x').pathname; } catch { /* rejected below */ }
  const forwarded = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
  const ip = forwarded || req.socket.remoteAddress || '?';
  const refuse = line => { socket.write(`HTTP/1.1 ${line}\r\nConnection: close\r\n\r\n`); socket.destroy(); };
  if (pathname !== '/ws') return refuse('404 Not Found');
  if (ORIGINS.size) {
    const origin = String(req.headers.origin || '').toLowerCase();
    let sameHost = false;
    try { sameHost = new URL(origin).host === String(req.headers.host || '').toLowerCase(); } catch { /* no usable origin */ }
    if (!sameHost && !ORIGINS.has(origin)) return refuse('403 Forbidden');
  }
  if ((ipCount.get(ip) || 0) >= MAX_PER_IP) return refuse('429 Too Many Requests');
  ipCount.set(ip, (ipCount.get(ip) || 0) + 1);
  wss.handleUpgrade(req, socket, head, ws => onConnection(ws, ip));
});

function onConnection(ws, ip) {
  const p = {
    id: 'p' + (nextId++).toString(36), ws, ip, room: null, name: 'Soldat', ready: false, team: null, cls: 'assaut', status: 'lobby',
    hp: 100, maxHp: 100, armor: 60, kills: 0, deaths: 0, assists: 0, score: 0,
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, weapon: 'ar', crouch: false, hasPos: false, snap: true, stateAt: 0, dirty: false,
    respawnAt: 0, bleedAt: 0, regenAt: 0, hpSent: 0, revive: null, damageBy: new Map(), credits: [], fire: {}, limits: {}, used: {}, live: [], booms: [],
    strikes: 0, strikeAt: Date.now(), connectedAt: Date.now(), alive: true,
  };
  ws.player = p;
  ws.on('pong', () => { p.alive = true; });
  ws.on('error', () => { /* close always follows */ });
  ws.on('close', () => {
    const n = (ipCount.get(ip) || 1) - 1;
    if (n <= 0) ipCount.delete(ip); else ipCount.set(ip, n);
    try { leaveRoom(p); } catch (e) { console.error('leave error', e); }
    if (Live && p.watch) Live.unwatch(p, null);
    p.ws = null;
  });
  ws.on('message', (data, isBinary) => {
    p.alive = true;
    if (!take(p, 'all')) return strike(p, 'rate_limited');
    if (isBinary) { if (p.watch || (Live && Live.dropBinary(p))) return; if (!Relay) return strike(p, 'bad_message'); try { Relay.onBinary(p, data); } catch (e) { console.error('binary frame error', e); reject(p, 'server_error'); } return; }
    let m;
    try { m = JSON.parse(data.toString('utf8')); } catch { return strike(p, 'bad_json'); }
    if (isObj(m) && Live && (m.t === 'watch' || m.t === 'unwatch' || p.watch) && m.t !== 'ping' && m.t !== 'nc') {       // [admin-live] the invisible spectator: its own small protocol
      if (m.t === 'watch') { if (!take(p, 'join')) return; let e = null; try { e = Live.watch(p, m); } catch (x) { console.error('watch', x); e = 'server_error'; } if (e) reject(p, e); return; }
      if (!take(p, 'lobby')) return;
      try { Live.fromWatcher(p, m); } catch (x) { console.error('watcher message', x); }
      return;
    }
    if (!isObj(m) || typeof m.t !== 'string' || !Object.hasOwn(HANDLERS, m.t)) return strike(p, 'bad_message');
    if (Accounts && (m.t === 'create' || m.t === 'join' || m.t === 'quick' || m.t === 'fq')) { let go = true; try { go = Accounts.onJoinMsg(p, m) !== false; } catch (e) { console.error('accounts join', e); } if (!go) return; }       // account pseudo as the name (m.acct); false: suspended account, already answered 'banned'
    if (Live && p.room && Live.drop(p, m)) return;       // [admin-live] paused room, frozen or muted player: dropped, never a strike
    const [bucket, fn] = HANDLERS[m.t];
    if (!take(p, bucket)) return m.t === 'state' ? undefined : strike(p, 'rate_limited');       // a burst of old positions after a Wi-Fi stall is not abuse
    if (Relay && p.dq && Relay.hold(p, m)) return;
    try { fn(p, m); } catch (e) { console.error('handler error', m.t, e); reject(p, 'server_error'); }
  });
  send(p, { t: 'welcome', nc: Relay ? Relay.version : 0, id: p.id, ts: Date.now(), loot: 1, att: 1, fin: 1, fit: 1, props: 1, zone: Zone ? 1 : 0, sq: Zone && Zone.squads ? 1 : 0, ...(Zone ? { z50: ZONE_MAX, zh: ZONE_HUMANS } : null), xw: Object.hasOwn(WEAPONS, 'bpc') ? 1 : 0, gx: GearRef ? 1 : 0, bk: BreachRef && GearRef ? 1 : 0, mf: Flow ? 1 : 0, sab: Sab ? 1 : 0, sg: Guard ? 1 : 0, fall: FallRef ? 1 : 0, ...(Online ? Online.caps : null), ...(Front ? Front.caps : null), att2: 1, ...(Live ? { al: 1 } : null), ...(Maint ? Maint.welcome() : null) });       // att2: second wave of accessories; al: live admin control; mt / rel: maintenance state and release tag; [chute] fall: the page may report hurting landings
}

setInterval(() => {
  const now = Date.now();
  for (const ws of wss.clients) {
    const p = ws.player;
    if (!p.alive || (!p.room && now - p.connectedAt > UNJOINED_TTL)) { ws.terminate(); continue; }
    p.alive = false;
    try { ws.ping(); } catch { ws.terminate(); }
  }
}, HEARTBEAT_MS);

function shutdown() {
  for (const ws of wss.clients) ws.close(1001, 'server shutting down');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('error', e => { console.error(e.message); process.exit(1); });
server.listen(PORT, () => console.log(`FRONT ZERO server on http://localhost:${PORT} (WebSocket /ws)`));
