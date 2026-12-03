'use strict';
/* FRONT ZÉRO — player accounts on disk (server). No package.
   Where: FZ_DATA_DIR when set (Render: the persistent disk, /var/data), else <game>/.data for local work (a dot folder: never served
   by the game server, never copied by the public build). A copy of the game inside a frozen folder (rc*, play) uses the system temp
   folder instead, so a frozen version is never written to.
     <dir>/salt.key              32 random bytes (hex), made once. The Google account id is kept only as HMAC-SHA256(salt, sub).
     <dir>/accounts/<id>.json    one file per account; <id> = 32 hex chars made here (never from a request).
   Why one file per account: a sync rewrites only that player's few kilobytes (one big file would rewrite every player at each sync),
   a damaged file costs one account, deleting an account deletes its file. Each write: temp file, fsync, rename over (atomic on the same
   disk), then fsync of the folder where the system allows it. Writes are async (libuv thread pool) so the game loop never waits on the disk;
   writes of one account are serialised and coalesced (the latest version wins); a last synchronous flush runs at process exit.
   Record: { v:1, id, sub (salted hash), pseudo, created, updated, seen, rev, profile, sessions:[{h, c, u, e, r?}], ban?, wallet?, adj? }.
   ban (admin-server.js): { until: ms | null (permanent), reason, by: admin account id, at: ms, total?: true, key? }; past `until` it no longer counts
   (kept as history). total: a « bannissement total » (total-ban.js: Google identity, addresses, devices); key: its id for the devices' check.
   ips: [{ h, at }] the last 6 addresses this account used (30 days), as salted HMACs (ipHash), never the address itself: only for total bans.
   adj (adjustments, serverUpdate below): server-driven changes every device of the player applies ONCE at its next sync (account-sync.js):
     [{ id, kind: 'set' | 'add' | 'del', field (whitelisted path, admin-server.js FIELDS), value, rev, at, by?, ack? }]
     rev = the sync revision the change made (a device that merged from a revision >= rev has it); ack = when a device first saved from such a
     revision. Kept 120 days, at most 40 entries (a device offline longer gets the synced part of the change through the profile anyway).
   [front-classement] excl: the authoritative list of the exclusive items this account was granted (exclusive-data.js ids: season podium outfit,
     finish and titles, exclusive pictures): [{ id, kind, at, by, season?, rank?, pending? }]. pending: a « récompense à venir » (the item is not
     in the game yet; front-rank.js gives it when it ships): not owned until then. A record without the field (older than this) owns the
     exclusive pictures its profile already holds (avOwned, given by an admin before), nothing else. title: the title shown next to the pseudo
     (one of the granted titles, or absent). Both live only here: PUT /api/me strips what is not granted, the game server checks meta.ex.
   [paiement-reel] wallet: the Éclats wallet. v: 2 = the server wallet (wallet-server.js: balance, ledger, premium items owned, consents), the only
     authority for a signed-in account; without v (older record): { ec, bought } (Éclats credited by payments and admins), migrated at its first touch.
   Never stored here: email, name, picture, the raw Google id, raw session tokens (only their SHA-256). [mails] When the mail system is on,
     mail-server.js keeps the account's Google address apart (<dir>/mail/contacts, encrypted) and forgets it through onRemove (deletion, purge).
   Sessions: 32 random bytes (base64url) given to the client once; 90 days; a session used more than 7 days after it was made is
   replaced by a new one (the old one keeps working 60 s for requests already on their way); at most 8 per account.
   Memory: the indexes (Google hash, pseudo, session hashes) for every account, full records only for the last 256 used. */

const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), os = require('os');

const DAY = 864e5;
const T = { session: 90 * DAY, rotateAfter: 7 * DAY, grace: 60e3, touch: 6 * 36e5, ticket: 10 * 60e3, inactive: 3 * 365 * DAY };
const MAX_SESSIONS = 8, CACHE = 256;
const ID_RE = /^[a-f0-9]{32}$/, TOKEN_RE = /^[A-Za-z0-9_-]{43}$/, HEX64 = /^[a-f0-9]{64}$/;

/* ---------- where ---------- */
function dataDir(env = process.env) {
  if (env.FZ_DATA_DIR) return path.resolve(String(env.FZ_DATA_DIR));
  const here = path.resolve(__dirname);
  if (here.split(path.sep).some(s => /^(rc[\d.]*|play|play-prev)$/i.test(s))) return path.join(os.tmpdir(), 'front-zero-data-' + path.basename(here));
  return path.join(here, '.data');
}

/* ---------- pseudo rules ---------- */
const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;
const RESERVED = new Set(['admin', 'administrateur', 'administrator', 'moderateur', 'moderator', 'modo', 'mod', 'support', 'staff', 'system', 'systeme', 'serveur', 'server',
  'frontzero', 'front-zero', 'front_zero', 'soldat', 'soldier', 'bot', 'bots', 'google', 'officiel', 'official', 'equipe', 'team', 'root', 'null', 'undefined', 'anonyme', 'anonymous', 'invite', 'guest']);
// Insults, slurs and hate, French and English, after normalisation (lower case, common digit swaps, repeated letters collapsed).
// Long words are looked for anywhere in the pseudo; short ones only as a whole part (split on _ and -) or as the whole pseudo,
// so that "Technique", "Computer" or "Scunthorpe" stay allowed.
const BLOCK_ANY = ['conard', 'conase', 'salope', 'salaud', 'encule', 'batard', 'merde', 'putain', 'enfoire', 'couile', 'tapete', 'gouine', 'negre', 'bougnoul', 'youpin',
  'branleur', 'pouf', 'tamere', 'fuck', 'bitch', 'bastard', 'ashole', 'whore', 'niger', 'niga', 'fagot', 'hitler', 'pusy', 'porn', 'shit', 'motherf', 'nazis'];
const BLOCK_PART = ['pute', 'pd', 'pede', 'fdp', 'ntm', 'tg', 'nique', 'con', 'cone', 'bite', 'cul', 'suce', 'suceur', 'cunt', 'slut', 'fag', 'dick', 'cock', 'retard', 'rape', 'nazi', 'kk', 'sex', 'anus', 'tepu', 'chienasse'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's' };
const normWord = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[0134578@$9]/g, c => LEET[c]).replace(/(.)\1+/g, '$1');
/** null when the pseudo is fine, else 'format' | 'reserved' | 'blocked'. */
function checkPseudo(p) {
  if (typeof p !== 'string' || !PSEUDO_RE.test(p)) return 'format';
  const low = p.toLowerCase();
  if (RESERVED.has(low) || RESERVED.has(low.replace(/[_-]/g, ''))) return 'reserved';
  const parts = low.split(/[_-]+/).filter(Boolean).map(normWord), whole = normWord(low.replace(/[_-]+/g, ''));
  if (BLOCK_ANY.some(w => whole.includes(w))) return 'blocked';
  if (BLOCK_PART.some(w => whole === w || parts.includes(w))) return 'blocked';
  return null;
}
const pseudoKey = p => String(p).toLowerCase();

/* ---------- atomic files ---------- */
let seq = 0;
const tmpOf = f => `${f}.tmp-${process.pid}-${(++seq).toString(36)}`;
function fsyncDirSync(dir) { try { const fd = fs.openSync(dir, 'r'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } } catch { /* not possible on every system (Windows) */ } }
function renameRetrySync(a, b) {       // Windows: an indexer or a virus scanner can hold the file for a moment
  for (let i = 0; ; i++) { try { fs.renameSync(a, b); return; } catch (e) { if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; const until = Date.now() + 20 * (i + 1); while (Date.now() < until) { /* short wait */ } } }
}
async function renameRetry(a, b) {
  for (let i = 0; ; i++) { try { await fsp.rename(a, b); return; } catch (e) { if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 20 * (i + 1))); } }
}
function writeAtomicSync(file, text) {
  const tmp = tmpOf(file), fd = fs.openSync(tmp, 'w', 0o600);
  try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  try { renameRetrySync(tmp, file); } catch (e) { try { fs.rmSync(tmp, { force: true }); } catch { /* gone */ } throw e; }
  fsyncDirSync(path.dirname(file));
}
async function writeAtomic(file, text) {
  const tmp = tmpOf(file), fh = await fsp.open(tmp, 'w', 0o600);
  try { await fh.writeFile(text); await fh.sync(); } finally { await fh.close(); }
  try { await renameRetry(tmp, file); } catch (e) { await fsp.rm(tmp, { force: true }).catch(() => {}); throw e; }
  fsyncDirSync(path.dirname(file));
}

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
/** A record's ban as kept in memory: { until (ms | null = permanent), reason } or null (none, or a damaged field). */
const banShape = b => (isObj(b) && (b.until === null || Number.isFinite(b.until)) ? { until: b.until, reason: typeof b.reason === 'string' ? b.reason.slice(0, 200) : '', ...(b.total ? { total: true, key: String(b.key || '').slice(0, 64) } : null) } : null);
const IP_KEEP = 30 * DAY, IP_MAX = 6, IP_TOUCH = 6 * 36e5;
const banLive = (b, t) => !!b && (b.until === null || b.until > t);
const ADJ_KEEP = 120 * DAY, ADJ_MAX = 40;
/** Adjustments kept: the last 40 of the last 120 days. */
const trimAdj = (list, t) => list.filter(a => isObj(a) && Number.isFinite(a.at) && t - a.at < ADJ_KEEP).slice(-ADJ_MAX);
/* [front-classement] exclusive grants (exclusive-data.js). Without that file nothing is exclusive and nothing changes. */
let EX = null; try { EX = require('./exclusive-data.js'); } catch { EX = null; }
const EXCL_MAX = 200;
/** The grant entries of a record: its excl list, or (older record) the exclusive pictures its profile holds. */
function exclEntries(rec) {
  if (Array.isArray(rec.excl)) return rec.excl.filter(e => isObj(e) && typeof e.id === 'string');
  if (!EX || !isObj(rec.profile)) return [];
  const p = rec.profile, out = [];
  for (const id of new Set([...(Array.isArray(p.avOwned) ? p.avOwned : []), ...(typeof p.av === 'string' ? [p.av] : [])])) if (EX.kindOf(id) === 'avatar' && Array.isArray(p.avOwned) && p.avOwned.includes(id)) out.push({ id, kind: 'avatar', at: rec.updated || rec.created || 0, by: 'before' });
  return out;
}
const exclIds = rec => new Set(exclEntries(rec).filter(e => !e.pending).map(e => e.id));

/* ---------- the store ---------- */
const EXITS = new Set(); let exitHooked = false;
function hookExit() { if (exitHooked) return; exitHooked = true; const run = () => { for (const f of EXITS) { try { f(); } catch { /* best effort */ } } }; process.on('exit', run); }

function createAccountStore({ dir = dataDir(), now = Date.now, timing = null } = {}) {
  const TT = { ...T, ...(timing || null) };
  const root = path.resolve(dir), accDir = path.join(root, 'accounts');
  const fileOf = id => { if (typeof id !== 'string' || !ID_RE.test(id)) throw new Error('bad account id'); const f = path.join(accDir, id + '.json'); if (path.dirname(f) !== accDir) throw new Error('bad account id'); return f; };
  // Nothing is written until the first real sign-in: a server without sign-in (local work, other tests) leaves no folder behind.
  const accFiles = () => (fs.existsSync(accDir) ? fs.readdirSync(accDir) : []);
  // Salt. Made once; if accounts exist without it, refuse to start (a new salt would orphan every account).
  const saltFile = path.join(root, 'salt.key');
  let salt = null;
  if (fs.existsSync(saltFile)) { salt = fs.readFileSync(saltFile, 'utf8').trim(); if (!HEX64.test(salt)) throw new Error('accounts: salt.key is damaged'); }
  else if (accFiles().some(f => f.endsWith('.json'))) throw new Error('accounts: salt.key is missing while accounts exist; restore it from a backup');
  function ensure() {
    fs.mkdirSync(accDir, { recursive: true, mode: 0o700 });
    if (!salt) { salt = crypto.randomBytes(32).toString('hex'); writeAtomicSync(saltFile, salt + '\n'); }
  }
  const subHash = sub => { if (!salt) ensure(); return crypto.createHmac('sha256', Buffer.from(salt, 'hex')).update('google:' + String(sub)).digest('hex'); };

  // Indexes, rebuilt from the files at start.
  const meta = new Map();       // id -> { sub, pk, pseudo, created, seen, ban, ses: [{h, e}] }   (ban: banShape, so a ban is checked without reading the disk)
  const bySub = new Map(), byPseudo = new Map(), bySession = new Map();
  const cache = new Map();      // id -> record (LRU)
  const pending = new Map(), writing = new Map(), gone = new Set();
  const index = rec => {
    const m = { sub: rec.sub, pk: pseudoKey(rec.pseudo), pseudo: rec.pseudo, created: rec.created, seen: rec.seen || rec.updated || rec.created, ban: banShape(rec.ban), ses: rec.sessions.map(s => ({ h: s.h, e: s.r ? Math.min(s.e, s.r) : s.e })),
      av: isObj(rec.profile) && typeof rec.profile.av === 'string' ? rec.profile.av.slice(0, 48) : null };       // the profile picture, for lists and the lobby (no disk read)
    m.ex = exclIds(rec); m.ti = typeof rec.title === 'string' && m.ex.has(rec.title) ? rec.title : null;       // [front-classement] exclusive items owned and the title shown (the game loop reads these, never the disk)
    m.wo = isObj(rec.wallet) && rec.wallet.v === 2 && Array.isArray(rec.wallet.own) ? new Set(rec.wallet.own) : null;       // [paiement-reel] premium items the server wallet owns (null: not migrated yet)
    const old = meta.get(rec.id); if (old) for (const s of old.ses) if (bySession.get(s.h) === rec.id) bySession.delete(s.h);
    meta.set(rec.id, m); bySub.set(m.sub, rec.id); byPseudo.set(m.pk, rec.id); for (const s of m.ses) bySession.set(s.h, rec.id);
  };
  const unindex = id => { const m = meta.get(id); if (!m) return; meta.delete(id); if (bySub.get(m.sub) === id) bySub.delete(m.sub); if (byPseudo.get(m.pk) === id) byPseudo.delete(m.pk); for (const s of m.ses) if (bySession.get(s.h) === id) bySession.delete(s.h); };
  const okRecord = r => isObj(r) && r.v === 1 && typeof r.id === 'string' && ID_RE.test(r.id) && typeof r.sub === 'string' && HEX64.test(r.sub) && typeof r.pseudo === 'string' && PSEUDO_RE.test(r.pseudo)
    && Number.isInteger(r.rev) && r.rev >= 0 && Array.isArray(r.sessions) && r.sessions.every(s => isObj(s) && HEX64.test(s.h) && Number.isFinite(s.e) && Number.isFinite(s.c)) && (r.profile === null || isObj(r.profile));
  let bad = 0;
  for (const f of accFiles()) {
    if (/\.tmp-/.test(f)) { try { fs.rmSync(path.join(accDir, f), { force: true }); } catch { /* left for next start */ } continue; }       // a write cut by a crash: the previous file is intact
    const m = /^([a-f0-9]{32})\.json$/.exec(f); if (!m) continue;
    let rec = null; try { rec = JSON.parse(fs.readFileSync(path.join(accDir, f), 'utf8')); } catch { rec = null; }
    if (!okRecord(rec) || rec.id !== m[1]) { bad++; continue; }
    index(rec);
  }
  if (bad) console.error(`[accounts] ${bad} account file(s) unreadable, left in place and ignored`);

  function touchCache(id, rec) {
    cache.delete(id); cache.set(id, rec);
    if (cache.size <= CACHE) return;
    for (const k of cache.keys()) { if (cache.size <= CACHE) break; if (k !== id && !pending.has(k) && !writing.has(k)) cache.delete(k); }       // records still being written stay
  }
  function get(id) {
    if (typeof id !== 'string' || !ID_RE.test(id) || !meta.has(id) || gone.has(id)) return null;
    let rec = pending.get(id) || cache.get(id);
    if (!rec) { try { rec = JSON.parse(fs.readFileSync(fileOf(id), 'utf8')); } catch { return null; } if (!okRecord(rec) || rec.id !== id) return null; }
    touchCache(id, rec); return rec;
  }

  /** Saves this record (latest version wins). Resolves when that version is on disk. */
  function persist(rec) {
    index(rec); touchCache(rec.id, rec);
    pending.set(rec.id, rec);
    if (!writing.has(rec.id)) writing.set(rec.id, drain(rec.id));
    const p = writing.get(rec.id); return p;
  }
  async function drain(id) {
    try {
      while (pending.has(id)) {
        const rec = pending.get(id); pending.delete(id);
        if (gone.has(id)) break;
        try { await writeAtomic(fileOf(id), JSON.stringify(rec)); }
        catch (e) { console.error('[accounts] write failed, retrying:', e.message); if (!pending.has(id)) pending.set(id, rec); await new Promise(r => setTimeout(r, 2000)); }
      }
    } finally {
      writing.delete(id);
      if (gone.has(id)) { try { fs.rmSync(fileOf(id), { force: true }); } catch { /* removed already */ } }
    }
  }
  function flushSync() {
    for (const [id, rec] of pending) { if (gone.has(id)) continue; try { writeAtomicSync(fileOf(id), JSON.stringify(rec)); pending.delete(id); } catch (e) { console.error('[accounts] final write failed', id, e.message); } }
  }
  hookExit(); const exitFn = () => flushSync(); EXITS.add(exitFn);

  /* ---------- sessions ---------- */
  function addSession(rec, t) {
    const tok = crypto.randomBytes(32).toString('base64url'), h = sha256(tok), e = t + TT.session;
    rec.sessions.push({ h, c: t, u: t, e });
    rec.sessions.sort((a, b) => b.c - a.c); rec.sessions = rec.sessions.filter(s => s.e > t && !(s.r && s.r <= t)).slice(0, MAX_SESSIONS);
    return { tok, exp: e };
  }
  /** Looks a token up without changing anything (WebSocket). -> { id, pseudo } or null */
  function peekSession(tok) {
    if (typeof tok !== 'string' || !TOKEN_RE.test(tok)) return null;
    const h = sha256(tok), id = bySession.get(h); if (!id) return null;
    const m = meta.get(id), s = m && m.ses.find(x => x.h === h), t = now();
    if (!s || s.e <= t) return null;
    return { id, pseudo: m.pseudo };
  }
  /** A request's token: -> { id, rec, rotated: {tok, exp} | null } or null. Rotates sessions older than 7 days. */
  function useSession(tok, opts) {
    const mayRotate = !(opts && opts.rotate === false);
    if (typeof tok !== 'string' || !TOKEN_RE.test(tok)) return null;
    const h = sha256(tok), id = bySession.get(h); if (!id) return null;
    const rec = get(id); if (!rec) { bySession.delete(h); return null; }
    const t = now(), s = rec.sessions.find(x => x.h === h);
    if (!s || s.e <= t || (s.r && s.r <= t)) { if (s) { rec.sessions = rec.sessions.filter(x => x !== s); persist(rec); } else bySession.delete(h); return null; }
    let rotated = null, dirty = false;
    if (mayRotate && !s.r && t - s.c > TT.rotateAfter) { rotated = addSession(rec, t); s.r = t + TT.grace; if (!rec.sessions.includes(s)) rec.sessions.push(s); dirty = true; }
    if (t - (s.u || 0) > TT.touch) { s.u = t; rec.seen = t; dirty = true; }
    if (dirty) persist(rec);
    return { id, rec, rotated };
  }
  function revokeSession(tok) {
    if (typeof tok !== 'string' || !TOKEN_RE.test(tok)) return false;
    const h = sha256(tok), id = bySession.get(h), rec = id && get(id); if (!rec) return false;
    rec.sessions = rec.sessions.filter(s => s.h !== h); bySession.delete(h); persist(rec); return true;
  }

  /* ---------- accounts ---------- */
  /** sh: subHash(sub) (the raw Google id is never passed around longer than needed). */
  function create({ sh, pseudo, profile, wallet }) {
    const t = now();
    if (typeof sh !== 'string' || !HEX64.test(sh)) return { err: 'sub' };
    if (bySub.has(sh)) return { err: 'exists' };
    const why = checkPseudo(pseudo); if (why) return { err: why };
    if (byPseudo.has(pseudoKey(pseudo))) return { err: 'taken' };
    let id; do id = crypto.randomBytes(16).toString('hex'); while (meta.has(id) || gone.has(id));
    ensure();
    const rec = { v: 1, id, sub: sh, pseudo, created: t, updated: t, seen: t, rev: profile ? 1 : 0, profile: profile || null, sessions: [], ...(isObj(wallet) ? { wallet } : null) };       // [paiement-reel] wallet: a new account's server wallet (wallet-server.js guestWallet)
    const session = addSession(rec, t);
    return { rec, session, saved: persist(rec) };
  }
  function signIn(sh) {
    const id = bySub.get(sh), rec = id && get(id); if (!rec) return null;
    const t = now(), session = addSession(rec, t); rec.seen = t;
    return { rec, session, saved: persist(rec) };
  }
  /** Optimistic write: base must be the revision the client started from. */
  function saveProfile(id, profile, base) {
    const rec = get(id); if (!rec) return null;
    if (base !== rec.rev) return { conflict: true, rev: rec.rev, profile: rec.profile, adj: rec.adj, pseudo: rec.pseudo };
    if (!Array.isArray(rec.excl)) rec.excl = exclEntries(rec);       // [front-classement] an older record's grants are fixed before its profile changes
    const t = now(); rec.profile = profile; rec.rev += 1; rec.updated = t; rec.seen = t;
    if (Array.isArray(rec.adj)) for (const a of rec.adj) if (isObj(a) && !a.ack && Number.isInteger(a.rev) && base >= a.rev) a.ack = t;       // a device merged from a revision that carried it
    return { ok: true, rev: rec.rev, updated: t, saved: persist(rec) };
  }
  /** Deletes the account file and every session of it. Resolves when the file is gone. */
  async function remove(id) {
    if (typeof id !== 'string' || !ID_RE.test(id) || !meta.has(id)) return false;
    gone.add(id); unindex(id); pending.delete(id); cache.delete(id);
    const w = writing.get(id); if (w) await w.catch(() => {});
    await fsp.rm(fileOf(id), { force: true });
    fsyncDirSync(accDir);
    for (const f of removeHooks) { try { f(id); } catch (e) { console.error('[accounts] removal hook:', e && e.message); } }       // [mails] mail-server.js forgets the address
    return true;
  }
  const removeHooks = new Set();       // [mails] onRemove(fn): fn(id) after an account is deleted (by its owner, an admin or the 3-year purge)
  /** Admin (admin-server.js): sets or clears (null) the account's ban. -> { rec, saved } or null (no such account). */
  function setBan(id, ban) {
    const rec = get(id); if (!rec) return null;
    if (ban) rec.ban = { until: ban.until === null ? null : Number(ban.until), reason: String(ban.reason || '').slice(0, 200), by: String(ban.by || ''), at: Number(ban.at) || now(), ...(ban.total ? { total: true, key: String(ban.key || '').slice(0, 64) } : null) };
    else delete rec.ban;
    return { rec, saved: persist(rec) };
  }
  /** Payments (pay-server.js): credits one paid Stripe Checkout Session ONCE. rec.wallet = { ec, bought: [{ sid, pack, ec, cents, test, at }] }.
      -> { dup: true, entry, wallet } when that session was already credited, { dup: false, entry, wallet, saved } otherwise, null without the account. */
  function payCredit(id, e) {
    const rec = get(id); if (!rec || !e || typeof e.sid !== 'string') return null;
    if (!rec.wallet || typeof rec.wallet !== 'object' || Array.isArray(rec.wallet)) rec.wallet = { ec: 0, bought: [] };
    const w = rec.wallet; if (!Array.isArray(w.bought)) w.bought = [];
    const had = w.bought.find(b => b && b.sid === e.sid); if (had) return { dup: true, entry: had, wallet: w };
    const int = v => Math.max(0, Math.floor(Number(v) || 0));
    const entry = { sid: e.sid.slice(0, 220), pack: String(e.pack || '').slice(0, 12), ec: int(e.ec), cents: int(e.cents), test: !!e.test, at: Number(e.at) || now() };
    w.bought.push(entry); w.ec = int(w.ec) + entry.ec;
    return { dup: false, entry, wallet: w, saved: persist(rec) };
  }
  /** Server-driven change of an account (admin tools today; season rewards and Éclats bought on another device next). Synchronous checks, then
      one save. u: { pseudo?, profile?, walletEc?, adj?: [{ id, kind, field, value, by? }] }. Every call makes a new sync revision, so each device
      merges (and gets the adjustments) at its next sync. -> { rec, saved } | { err: 'format' | 'reserved' | 'blocked' | 'taken' } | null (no account). */
  function serverUpdate(id, u = {}) {
    const rec = get(id); if (!rec) return null;
    if (walletHooks) { try { walletHooks.ensure(rec); } catch (e) { console.error('[accounts] wallet', e.message); } }       // [paiement-reel] the server wallet exists before an admin change lands on it
    const before = rec.profile;
    if (!Array.isArray(rec.excl)) rec.excl = exclEntries(rec);       // [front-classement] an older record's grants are fixed before its profile changes
    if (u.pseudo !== undefined && u.pseudo !== rec.pseudo) {
      const why = checkPseudo(u.pseudo); if (why) return { err: why };
      const k = pseudoKey(u.pseudo), owner = byPseudo.get(k); if (owner && owner !== id) return { err: 'taken' };
      const old = pseudoKey(rec.pseudo); if (byPseudo.get(old) === id) byPseudo.delete(old);       // index() adds the new key on persist
      rec.pseudo = u.pseudo;
    }
    if (u.profile !== undefined) rec.profile = u.profile;
    if (u.walletEc !== undefined && walletHooks && walletHooks.adminEc(rec, u.walletEc)) { /* [paiement-reel] the server wallet's ledger */ }
    else if (u.walletEc !== undefined) {
      if (!isObj(rec.wallet)) rec.wallet = { ec: 0, bought: [] };
      if (!Array.isArray(rec.wallet.bought)) rec.wallet.bought = [];
      rec.wallet.ec = Math.max(0, Math.min(1e9, Math.floor(Number(u.walletEc) || 0)));
    }
    const t = now(); rec.rev += 1; rec.updated = t;
    if (Array.isArray(u.adj) && u.adj.length) rec.adj = trimAdj([...(Array.isArray(rec.adj) ? rec.adj.filter(isObj) : []), ...u.adj.map(a => ({ ...a, rev: rec.rev, at: t }))], t);
    if (isObj(u.excl)) applyExcl(rec, u.excl, t);       // [front-classement] in the same write as the items and Éclats they come with
    if (u.title !== undefined) setTitleOn(rec, u.title);
    if (walletHooks) { try { walletHooks.afterUpdate(rec, before, u); } catch (e) { console.error('[accounts] wallet', e.message); } }       // [paiement-reel] premium items given or taken by an admin follow into the wallet
    return { rec, saved: persist(rec) };
  }
  /* ---------- [paiement-reel] the server wallet (wallet-server.js) ---------- */
  let walletHooks = null;
  /** wallet-server.js: { ensure(rec, opts) -> changed, adminEc(rec, value) -> handled, afterUpdate(rec, before, u) }. */
  function setWalletHooks(h) { walletHooks = h || null; }
  /** One synchronous change of a record: fn(rec) -> { dirty, ... }; dirty saves it (the answer's saved). -> that object, or null (no account). */
  function walletTx(id, fn) { const rec = get(id); if (!rec) return null; const r = fn(rec) || {}; if (r.dirty) r.saved = persist(rec); return r; }
  /** Does the server wallet of this account own this premium item? Memory only (the game loop). null: no account, or not migrated yet. */
  function ownsPremium(id, item) { const m = typeof id === 'string' ? meta.get(id) : null; return m && m.wo ? m.wo.has(item) : null; }
  /* ---------- [front-classement] exclusive grants and the title ---------- */
  /** x: { add: [{ id, kind?, season?, rank?, pending?, by? }], del: [ids] }. An added id already granted is left as it is (a pending one becomes
      owned when added again without pending). A removed title that was shown is taken off. */
  function applyExcl(rec, x, t) {
    const list = exclEntries(rec).map(e => ({ ...e }));
    for (const id of Array.isArray(x.del) ? x.del : []) { for (let i = list.length - 1; i >= 0; i--) if (list[i].id === id) list.splice(i, 1); if (rec.title === id) delete rec.title; }
    for (const a of Array.isArray(x.add) ? x.add : []) {
      if (!isObj(a) || typeof a.id !== 'string' || (EX && !EX.isExclusive(a.id))) continue;
      const had = list.find(e => e.id === a.id);
      if (had) { if (had.pending && !a.pending) { delete had.pending; had.done = t; } continue; }
      list.push({ id: a.id, kind: EX ? EX.kindOf(a.id) : String(a.kind || ''), at: t, by: String(a.by || '').slice(0, 40), ...(Number.isInteger(a.season) ? { season: a.season } : null), ...(Number.isInteger(a.rank) ? { rank: a.rank } : null), ...(a.pending ? { pending: true } : null) });
    }
    rec.excl = list.slice(-EXCL_MAX);
  }
  function setTitleOn(rec, title) { if (title === null) delete rec.title; else if (typeof title === 'string' && exclIds(rec).has(title) && EX && EX.kindOf(title) === 'title') rec.title = title; }
  /** The exclusive items this account owns (memory). */
  const exclOf = id => { const m = typeof id === 'string' ? meta.get(id) : null; return m && m.ex ? m.ex : new Set(); };
  /** Does this account own this exclusive item (memory, safe on the game loop)? */
  const hasExcl = (id, item) => exclOf(id).has(item);
  /** The title shown next to the pseudo, or null (memory). */
  const titleOf = id => { const m = typeof id === 'string' ? meta.get(id) : null; return m && m.ti && !banLive(m.ban, now()) ? m.ti : null; };
  /** Titles shown by registered pseudos (memory): { pseudo: title id | null } for the pseudos that are accounts (lobby, scoreboard). */
  function titlesOf(pseudos) {
    const out = {};
    for (const p of pseudos) { const id = typeof p === 'string' ? byPseudo.get(pseudoKey(p)) : null; if (id && meta.has(id) && !gone.has(id)) out[p] = titleOf(id); }
    return out;
  }
  /** The grant entries (record), pending ones included. */
  function exclList(id) { const rec = get(id); return rec ? exclEntries(rec).map(e => ({ ...e })) : []; }
  /** The player chooses the title shown (a granted title, or null for none). -> { rec, saved } | { err: 'not_owned' } | null */
  function setTitle(id, title) {
    const rec = get(id); if (!rec) return null;
    if (title !== null && !(typeof title === 'string' && exclIds(rec).has(title) && EX && EX.kindOf(title) === 'title')) return { err: 'not_owned' };
    if (!Array.isArray(rec.excl)) rec.excl = exclEntries(rec);
    setTitleOn(rec, title);
    return { rec, saved: persist(rec) };
  }
  /** A device that merged from revision `rev` has every adjustment up to it: acknowledged (account-server.js live). -> how many newly acknowledged. */
  function ackAdj(id, rev) {
    const rec = get(id); if (!rec || !Array.isArray(rec.adj) || !Number.isInteger(rev)) return 0;
    const t = now(); let n = 0;
    for (const a of rec.adj) if (isObj(a) && !a.ack && Number.isInteger(a.rev) && a.rev <= rev) { a.ack = t; n++; }
    if (n) persist(rec);
    return n;
  }
  /** Profile pictures of registered pseudos (memory only). -> { pseudo: avatar id | null } for the pseudos that are accounts. */
  function avatarsOf(pseudos) {
    const out = {};
    for (const p of pseudos) { const id = typeof p === 'string' ? byPseudo.get(pseudoKey(p)) : null, m = id && meta.get(id); if (m && !gone.has(id)) out[p] = m.av || null; }
    return out;
  }
  /** The account's payment wallet ({ ec, bought }) or null. */
  function walletOf(id) { const rec = get(id); if (!rec) return null; if (walletHooks) { try { if (walletHooks.ensure(rec)) persist(rec); } catch (e) { console.error('[accounts] wallet', e.message); } } /* [paiement-reel] migrated first (admin edits read the balance here) */ const w = rec.wallet; return w && typeof w === 'object' && !Array.isArray(w) ? { ec: Math.max(0, Math.floor(+w.ec || 0)), bought: Array.isArray(w.bought) ? w.bought : [] } : { ec: 0, bought: [] }; }
  /** The account's ban while it runs: { until (ms | null = permanent), reason } or null. Memory only (safe on the game loop). */
  function banOf(id) { const m = typeof id === 'string' ? meta.get(id) : null; return m && banLive(m.ban, now()) ? { until: m.ban.until, reason: m.ban.reason, ...(m.ban.total ? { total: true, key: m.ban.key } : null) } : null; }
  /** An address as a salted HMAC (the address itself is never stored). */
  const ipHash = ip => { if (!salt) return null; return crypto.createHmac('sha256', Buffer.from(salt, 'hex')).update('ip:' + String(ip || '')).digest('hex'); };
  /** Records that this account used this address (kept: the last 6, 30 days; saved when new or every 6 h). */
  function noteIp(id, ip) {
    const h = ipHash(ip); if (!h || !meta.has(id)) return;
    const rec = get(id); if (!rec) return;
    const t = now(), list = Array.isArray(rec.ips) ? rec.ips.filter(x => isObj(x) && HEX64.test(String(x.h)) && t - x.at < IP_KEEP) : [];
    const had = list.find(x => x.h === h);
    if (had && t - had.at < IP_TOUCH && list.length === (rec.ips || []).length) return;
    if (had) had.at = t; else list.push({ h, at: t });
    rec.ips = list.sort((a, b) => b.at - a.at).slice(0, IP_MAX); persist(rec);
  }
  /** The address hashes this account used in the last 30 days. */
  function recentIps(id) { const rec = get(id); const t = now(); return rec && Array.isArray(rec.ips) ? rec.ips.filter(x => isObj(x) && HEX64.test(String(x.h)) && t - x.at < IP_KEEP).map(x => x.h) : []; }
  /** Admin listing: one light entry per account, from memory. */
  function scan() { const out = []; for (const [id, m] of meta) if (!gone.has(id)) out.push({ id, pseudo: m.pseudo, created: m.created, seen: m.seen, ban: m.ban, av: m.av }); return out; }
  /** Daily upkeep: expired sessions out, accounts unused for 3 years deleted (not while a ban runs: deleting would lift it). */
  async function purge() {
    const t = now(); let sessions = 0, accounts = 0;
    for (const [id, m] of [...meta]) {
      if (t - (m.seen || 0) > TT.inactive && !banLive(m.ban, t)) { await remove(id); accounts++; continue; }
      if (m.ses.some(s => s.e <= t)) { const rec = get(id); if (!rec) continue; const before = rec.sessions.length; rec.sessions = rec.sessions.filter(s => s.e > t && !(s.r && s.r <= t)); sessions += before - rec.sessions.length; persist(rec); }
    }
    if (sessions || accounts) console.log(`[accounts] upkeep: ${sessions} expired session(s), ${accounts} inactive account(s) removed`);
    return { sessions, accounts };
  }
  async function close() { for (const p of [...writing.values()]) await p.catch(() => {}); flushSync(); EXITS.delete(exitFn); }

  return {
    dir: root, get size() { return meta.size; }, subHash, checkPseudo,
    findBySub: sh => bySub.get(sh) || null,
    pseudoTaken: p => typeof p === 'string' && byPseudo.has(pseudoKey(p)),
    get, create, signIn, saveProfile, remove, purge, peekSession, useSession, revokeSession, flushSync, close, setBan, banOf, scan, payCredit, walletOf, serverUpdate, avatarsOf, ackAdj, ipHash, noteIp, recentIps,
    setWalletHooks, walletTx, ownsPremium,       // [paiement-reel]
    onRemove: f => { if (typeof f === 'function') removeHooks.add(f); return () => removeHooks.delete(f); },       // [mails]
    exclOf, hasExcl, titleOf, titlesOf, exclList, setTitle, metaOf: id => { const m = typeof id === 'string' ? meta.get(id) : null; return m && !gone.has(id) ? { pseudo: m.pseudo, av: m.av, ban: banLive(m.ban, now()), ti: titleOf(id) } : null; },       // [front-classement]
    get pendingWrites() { return pending.size + writing.size; },
  };
}

module.exports = { createAccountStore, dataDir, checkPseudo, pseudoKey, writeAtomic, writeAtomicSync, PSEUDO_RE, ID_RE, TOKEN_RE, T, ADJ_KEEP, ADJ_MAX };
