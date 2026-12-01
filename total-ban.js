'use strict';
/* FRONT ZÉRO — total bans (« bannissement total »), server side. Required by account-server.js; without this file a total ban is refused and the
   ordinary account ban works as before.
   A total ban keeps the account ban (account-store.js record.ban, with total: true and a key) and adds, while it runs:
     - the Google identity (the salted HMAC of the Google id, never the id itself): Google sign-in and account creation with it are refused, even
       after the account is deleted;
     - the addresses recently seen for that account, as salted HMACs (account-store.js noteIp): online play (create / join / quick) and the account API
       are refused from them, except for admin sessions. Addresses an admin used in the last 30 days are never put on the list (the owner and a
       banned player on the same home network);
     - a device mark, set by the page itself (account-status.js) when a refusal carrying `total` reaches it.
   Stored in <data dir>/bans.json, written atomically (temp file, fsync, rename), one entry per total ban:
     { key, acct, pseudo, sh, iphs: [hash], skipped, until: ms | null, reason, at, by, held: [hash], shared }
   [admin-live] held: the addresses left out because an admin used them (the owner's home network); shared: true when the admin asked to block them
   too (« même box »): then everyone on that network is refused except admin sessions. share() switches it on later for a running ban.
   key: random, shown to the devices so they can ask GET /api/bans/check?key= whether the ban still runs (and lift their mark when it does not).
   Lifting the ban (POST /api/admin/unban) removes the entry. Entries past `until` stop counting at once and are removed at the daily upkeep.
   [admin-live] A guest (no account) can be banned the same way (guest-admin.js): the entry then has no `acct` but `gid`, the salted handle of the
   guest id of its device (24 hex), plus the hashes of the addresses that guest used; its device gets the mark from the refusal on the game socket.
   Honest limits: a VPN, a mobile network or a new box changes the address; clearing the browser data removes the device mark; a shared address
   (family, school, mobile carrier) also blocks the other people behind it while the ban runs. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { writeAtomic } = require('./account-store.js');

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const HEX64 = /^[a-f0-9]{64}$/, KEY_RE = /^[A-Za-z0-9_-]{16,64}$/, ID_RE = /^[a-f0-9]{32}$/, GH_RE = /^[a-f0-9]{24}$/;

function createBanList({ dir, now = Date.now }) {
  const file = path.join(dir, 'bans.json');
  let list = [];
  const live = e => e.until === null || e.until > now();
  const clean = e => (isObj(e) && KEY_RE.test(String(e.key || '')) && (ID_RE.test(String(e.acct || '')) || GH_RE.test(String(e.gid || ''))) && (e.until === null || Number.isFinite(e.until)) ? {
    key: e.key, acct: ID_RE.test(String(e.acct || '')) ? e.acct : null, ...(ID_RE.test(String(e.acct || '')) ? null : { gid: e.gid }), pseudo: String(e.pseudo || '').slice(0, 16), sh: HEX64.test(String(e.sh || '')) ? e.sh : null,
    iphs: Array.isArray(e.iphs) ? e.iphs.filter(h => HEX64.test(String(h))).slice(0, 12) : [], skipped: Math.max(0, Math.floor(+e.skipped || 0)),
    until: e.until, reason: String(e.reason || '').slice(0, 200), at: Number(e.at) || 0, by: String(e.by || '').slice(0, 40),
    held: Array.isArray(e.held) ? e.held.filter(h => HEX64.test(String(h))).slice(0, 12) : [], shared: e.shared === true,
  } : null);
  if (fs.existsSync(file)) {
    try { const o = JSON.parse(fs.readFileSync(file, 'utf8')); list = (isObj(o) && Array.isArray(o.list) ? o.list : []).map(clean).filter(Boolean); }
    catch (e) {       // a damaged file is kept aside, never overwritten silently
      const aside = file + '.damaged-' + Date.now(); try { fs.renameSync(file, aside); } catch { /* left in place */ }
      console.error('[bans] bans.json unreadable, moved aside to', path.basename(aside), '-', e.message);
    }
  }
  let bySub = new Map(), byIph = new Map(), byKey = new Map(), byGid = new Map();
  function reindex() {
    bySub = new Map(); byIph = new Map(); byKey = new Map(); byGid = new Map();
    for (const e of list) { byKey.set(e.key, e); if (e.sh) bySub.set(e.sh, e); if (e.gid) byGid.set(e.gid, e); for (const h of e.iphs) byIph.set(h, e); }
  }
  reindex();
  let chain = Promise.resolve();
  function save() {
    const text = JSON.stringify({ v: 1, list });
    chain = chain.then(() => fs.promises.mkdir(dir, { recursive: true, mode: 0o700 })).then(() => writeAtomic(file, text)).catch(e => console.error('[bans] write failed:', e && e.message));
    return chain;
  }
  const hit = e => (e && live(e) ? e : null);
  return {
    file,
    /** A new total ban (replaces an older one of the same account, or of the same guest). -> the entry */
    add(entry) {
      const e = clean({ ...entry, key: entry.key || crypto.randomBytes(12).toString('base64url') }); if (!e) return null;
      list = list.filter(x => (e.acct ? x.acct !== e.acct : x.gid !== e.gid)); list.push(e); reindex();
      return { entry: e, saved: save() };
    },
    /** Lifts every total ban of this account. -> how many entries removed */
    removeAcct(acct) { const n = list.length; list = list.filter(x => x.acct !== acct); if (list.length !== n) { reindex(); save(); } return n - list.length; },
    /** [admin-live] Lifts the ban of this guest handle. -> how many entries removed */
    removeGid(gid) { const n = list.length; list = list.filter(x => x.gid !== gid); if (list.length !== n) { reindex(); save(); } return n - list.length; },
    byGid: gid => hit(byGid.get(gid)),
    /** [admin-live] « Même box »: the held addresses (and `more`, e.g. the account's addresses seen since) join the running ban of this account or
        guest. -> { entry, added: [hash], saved } | null */
    share(who, more) {
      const e = list.find(x => (who.acct ? x.acct === who.acct : who.gid ? x.gid === who.gid : false) && live(x)); if (!e) return null;
      const before = new Set(e.iphs), add = [...e.held, ...(Array.isArray(more) ? more : [])].filter(h => HEX64.test(String(h)) && !before.has(h));
      e.iphs = [...new Set([...e.iphs, ...add])].slice(0, 12); e.held = []; e.shared = true; e.skipped = 0; reindex();
      return { entry: e, added: [...new Set(add)].filter(h => e.iphs.includes(h)), saved: save() };
    },
    /** [admin-live] The running total bans (copies), newest first. */
    entries: () => list.filter(live).map(e => ({ ...e, iphs: e.iphs.slice(), held: e.held.slice() })).sort((a, b) => b.at - a.at),
    bySub: sh => hit(bySub.get(sh)),
    byIph: h => hit(byIph.get(h)),
    byKey: k => (typeof k === 'string' ? byKey.get(k) || null : null),
    ofAcct: acct => hit(list.find(x => x.acct === acct)),
    live,
    /** Daily upkeep: entries past their end removed. */
    purge() { const n = list.length; list = list.filter(live); if (list.length !== n) { reindex(); save(); } return n - list.length; },
    get size() { return list.filter(live).length; },
    flush: () => chain,
  };
}

module.exports = { createBanList, KEY_RE };
