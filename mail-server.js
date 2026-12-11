'use strict';
/* FRONT ZÉRO — [mails] the player e-mails, sent by the game server. Created by account-server.js (guarded: without this file, or when it is
   off, the game runs exactly as before and no address is kept).

   SWITCH
     FZ_MAIL_PASS   the mailbox password (OVH Zimbra). Without it the module is OFF: one log line, nothing captured, nothing sent.
     FZ_MAIL=0      everything off, even with a password.
     FZ_MAIL_HOST / FZ_MAIL_PORT   default ssl0.ovh.net:465 (implicit TLS, certificate checked). FZ_MAIL_USER default: the From address.
     FZ_MAIL_FROM   default « FRONT ZÉRO <contact@frontzero.io> ».   FZ_MAIL_MAX_HOUR (40) / FZ_MAIL_MAX_DAY (250): sending caps.
     FZ_MAIL_KEY    32 bytes (64 hex or base64) that encrypt the addresses at rest. Without it: a key derived (HKDF) from FZ_FRONT_SECRET,
                    else a random key kept on the data disk (warned). Old keys still decrypt: records are re-encrypted with the current one.
     FZ_MAIL_PROVIDER  'smtp' (the only one today): the sender sits behind send({ from, to, raw }) so an HTTP API (e.g. Brevo) can replace it.
     Local tests only (refused when RENDER or NODE_ENV=production): FZ_MAIL_TLS=0 (plain TCP, only to 127.0.0.1), FZ_MAIL_TEST_NOW (a file
     holding the clock of this module, ms), FZ_MAIL_TICK_MS / FZ_MAIL_SCAN_MS / FZ_MAIL_GAP_MS (timers).

   WHAT IS KEPT (<data>/mail/, never in the account file)
     contacts/<account>.json  the address, AES-256-GCM (bound to the account id), the mail language, the news consent (on/off, date, version
                              and language of the box's exact text, where it was ticked), the unsubscribe token, the last news mail date,
                              the news campaigns already sent, a bounce mark. Deleted with the account (account-store onRemove, purge too).
     queue.json               mails waiting (account ids, never an address except the Stripe address of a payment, encrypted, for that one
                              mail), the send times of the last 24 h (the caps survive a restart), the last 20 errors, counters.
     keys.jsonl               de-duplication keys (one welcome per account, one mail per payment...), kept 400 days.
   No log line ever holds an address (a short hash at most) nor the password.

   MAILS (mail-templates.js renders them at send time)
     service: welcome, order, plus_on, plus_renew, plus_cancel, plus_end, refund (to the account's address; for a payment without one: the
              address Stripe collected for that payment, used once, not kept).
     news (only with the box ticked): back7, back30, season_new, season_end. At most one per 7 days, never 21:00-09:00 Paris, never to a
              player seen in the last 3 days; List-Unsubscribe (mailto + https) and List-Unsubscribe-Post: One-Click.

   ROUTES
     GET  /api/mail/info                public   { on, cv }
     GET  /api/me/mail                  session  { on, has, mask, mkt, mktAt, cv, lang }
     PUT  /api/me/mail {lang?, mkt?, cv?, from?}   mkt:true needs cv = the current consent version (409 otherwise)
     POST /api/me/mail/google {credential}         links the account's Google address (same Google account, email_verified)
     GET  /api/admin/mail                owner   queue counts, caps, last errors, settings (never the password)
     POST /api/admin/mail/preview {kind, lang, to} owner   one example mail of any kind, any language, to a typed address
     POST /api/admin/mail/unsub {email}  owner   news off for an address (an unsubscribe request received by e-mail)
     GET|POST /mail/desinscription?t=…   the unsubscribe page (GET shows a button, POST unsubscribes; one-click POST from mail apps too) */

const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), tls = require('tls'), net = require('net');
const { pathToFileURL } = require('url');
const T = require('./mail-templates.js');
let AS = null; try { AS = require('./account-store.js'); } catch { AS = null; }
const writeAtomic = AS && AS.writeAtomic, writeAtomicSync = AS && AS.writeAtomicSync;
const ACC_RE = (AS && AS.ID_RE) || /^[a-f0-9]{32}$/;

const MIN = 60e3, H = 36e5, DAY = 864e5;
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const TOK_RE = /^[A-Za-z0-9_-]{32}$/;
const DEV_SECRET = 'fz-front-dev-secret-not-for-production';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = v => (Number.isFinite(+v) ? Math.floor(+v) : 0);
const okEmail = e => typeof e === 'string' && e.length <= 254 && EMAIL_RE.test(e);
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const hashOf = e => sha('fz-mail-log|' + String(e).toLowerCase()).slice(0, 10);       // the only trace of an address in a log line
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** A short order reference shown to the player, FZ-XXXXXXXX, from a Stripe id (same id -> same reference). */
function refOf(seed) { const h = crypto.createHash('sha256').update('fz-ref|' + String(seed || '')).digest(); let s = ''; for (let i = 0; i < 8; i++) s += B32[h[i] & 31]; return 'FZ-' + s; }
const mask = e => { if (!okEmail(e)) return ''; const [u, d] = e.split('@'); const parts = d.split('.'); const tld = parts.pop(); return `${u[0]}•••@${parts[0][0]}•••.${tld}`; };
const langOf = T.langOf;
/** The first language of an Accept-Language header that the game speaks, else null. */
function acceptLang(h) { for (const part of String(h || '').split(',')) { const l = part.trim().slice(0, 2).toLowerCase(); if (T.LANGS.includes(l)) return l; } return null; }
// [fuite-intl] 11/12: ONE formatter, made once. A new Intl.DateTimeFormat on every call (the mail pump asks every 3 s, even with nothing to send) kept ~26 KB of
// native ICU memory each that Node never gave back: +30 MB an hour with the server empty, until Render restarted it at 512 MB (6/12, 11/12).
const PARIS_HOUR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
const parisHour = t => +PARIS_HOUR.format(new Date(t));
const quietAt = t => { const h = parisHour(t); return h >= 21 || h < 9; };

/* ---------- settings ---------- */
function config(env) {
  const prod = !!env.RENDER || String(env.NODE_ENV || '').toLowerCase() === 'production';
  const fromRaw = String(env.FZ_MAIL_FROM || 'FRONT ZÉRO <contact@frontzero.io>').trim();
  const m = /^\s*"?([^"<>]*?)"?\s*<([^<>\s]+)>\s*$/.exec(fromRaw);
  const fromName = m ? m[1].trim() : '', fromAddr = m ? m[2] : fromRaw;
  const plain = String(env.FZ_MAIL_TLS || '').trim() === '0';
  const c = {
    host: String(env.FZ_MAIL_HOST || 'ssl0.ovh.net').trim(), port: int(env.FZ_MAIL_PORT) || 465, tls: !plain,
    user: String(env.FZ_MAIL_USER || fromAddr).trim(), fromName: fromName || 'FRONT ZÉRO', fromAddr,
    maxHour: Math.max(1, int(env.FZ_MAIL_MAX_HOUR) || 40), maxDay: Math.max(1, int(env.FZ_MAIL_MAX_DAY) || 250),
    provider: String(env.FZ_MAIL_PROVIDER || 'smtp').trim().toLowerCase(),
    server: String(env.FZ_MAIL_SERVER_URL || env.RENDER_EXTERNAL_URL || 'https://front-zero.onrender.com').trim().replace(/\/+$/, ''),
    img: 'https://frontzero.io/mail/', prod,
    tick: Math.min(60e3, Math.max(200, int(env.FZ_MAIL_TICK_MS) || 3000)), scan: Math.min(H, Math.max(500, int(env.FZ_MAIL_SCAN_MS) || 10 * MIN)),
    gap: Math.min(60e3, Math.max(0, env.FZ_MAIL_GAP_MS === undefined ? 1500 : int(env.FZ_MAIL_GAP_MS))),
  };
  if (String(env.FZ_MAIL || '').trim() === '0') return { ...c, on: false, why: 'FZ_MAIL=0' };
  if (!String(env.FZ_MAIL_PASS || '')) return { ...c, on: false, why: 'no FZ_MAIL_PASS' };
  if (!okEmail(fromAddr)) return { ...c, on: false, why: 'FZ_MAIL_FROM is not an address' };
  if (plain && (c.host !== '127.0.0.1' || prod)) return { ...c, on: false, why: 'FZ_MAIL_TLS=0 refused (only for a local test server on 127.0.0.1)' };
  if (!PROVIDERS[c.provider]) return { ...c, on: false, why: 'unknown FZ_MAIL_PROVIDER ' + c.provider.slice(0, 20) };
  if (!/^https?:\/\/[^/\s]+$/.test(c.server)) return { ...c, on: false, why: 'FZ_MAIL_SERVER_URL is not a site address' };
  return { ...c, on: true, why: '' };
}

/* ---------- encryption at rest ---------- */
function keyring(env, dir) {
  const keys = []; let warn = '';
  const add = (k, tag) => { const kid = tag + sha(k).slice(0, 8); if (!keys.some(x => x.kid === kid)) keys.push({ kid, key: k }); };
  const raw = String(env.FZ_MAIL_KEY || '').trim();
  if (raw) { const k = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64'); if (k.length === 32) add(k, 'k'); else warn = 'FZ_MAIL_KEY is not 32 bytes (64 hex characters or base64): ignored'; }
  const fsec = String(env.FZ_FRONT_SECRET || '');
  if (fsec && fsec !== DEV_SECRET) add(Buffer.from(crypto.hkdfSync('sha256', fsec, 'fz-mail-at-rest', 'front-zero mail address key v1', 32)), 'f');
  const local = path.join(dir, 'salt.key');
  try { const k = fs.readFileSync(local); if (k.length === 32) add(k, 's'); } catch { /* none yet */ }
  return {
    warn, get all() { return keys; }, get current() { return keys[0] || null; },
    /** The local key, made on first need when no other key exists (warned once by the caller). */
    ensure() {
      if (keys.length) return keys[0];
      const k = crypto.randomBytes(32); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(local, k, { mode: 0o600 }); add(k, 's');
      return keys[0];
    },
  };
}
function seal(ring, text, aad) {
  const k = ring.current || ring.ensure(), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k.key, iv);
  c.setAAD(Buffer.from('fz-mail|' + aad)); const ct = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return ['v1', k.kid, iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}
function unseal(ring, s, aad) {
  const p = typeof s === 'string' ? s.split('.') : [];
  if (p.length !== 5 || p[0] !== 'v1') return null;
  const k = ring.all.find(x => x.kid === p[1]); if (!k) return null;
  try { const d = crypto.createDecipheriv('aes-256-gcm', k.key, Buffer.from(p[2], 'base64url')); d.setAAD(Buffer.from('fz-mail|' + aad)); d.setAuthTag(Buffer.from(p[3], 'base64url')); return Buffer.concat([d.update(Buffer.from(p[4], 'base64url')), d.final()]).toString('utf8'); } catch { return null; }
}
const kidOf = s => (typeof s === 'string' ? s.split('.')[1] || '' : '');

/* ---------- MIME ---------- */
function qp(text) {
  const lines = String(text).replace(/\r\n|\r|\n/g, '\n').split('\n'), out = [];
  for (const line of lines) {
    const bytes = Buffer.from(line, 'utf8'); let cur = '';
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i], last = i === bytes.length - 1;
      let piece = (b >= 33 && b <= 126 && b !== 61) || ((b === 32 || b === 9) && !last) ? String.fromCharCode(b) : '=' + b.toString(16).toUpperCase().padStart(2, '0');
      if (cur.length + piece.length > 75) { out.push(cur + '='); cur = ''; }
      cur += piece;
    }
    out.push(cur);
  }
  return out.join('\r\n');
}
/** RFC 2047 encoded words (UTF-8, base64), each at most 75 characters, never splitting a character. */
function encWord(s) {
  s = String(s); if (/^[\x20-\x7e]*$/.test(s)) return s;
  const words = []; let cur = '';
  for (const ch of s) { const next = cur + ch; if (Buffer.byteLength(next) > 42) { words.push(cur); cur = ch; } else cur = next; }
  if (cur) words.push(cur);
  return words.map(w => '=?UTF-8?B?' + Buffer.from(w).toString('base64') + '?=').join('\r\n ');
}
const rfcDate = t => { const d = new Date(t), D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()], M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()], p = n => String(n).padStart(2, '0'); return `${D}, ${p(d.getUTCDate())} ${M} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0000`; };
/** -> the whole message (CRLF lines). m: { fromName, fromAddr, to, subject, text, html, lang, at, unsub?: { https, mailto }, kind } */
function buildMime(m) {
  const b = 'fz-' + crypto.randomBytes(12).toString('hex'), dom = m.fromAddr.split('@')[1];
  const h = [
    `From: ${encWord(m.fromName)} <${m.fromAddr}>`, `To: <${m.to}>`, `Reply-To: <${m.fromAddr}>`, `Subject: ${encWord(m.subject)}`, `Date: ${rfcDate(m.at)}`,
    `Message-ID: <${crypto.randomBytes(16).toString('hex')}@${dom}>`, 'MIME-Version: 1.0', `Content-Language: ${m.lang}`,
  ];
  if (m.unsub) h.push(`List-Unsubscribe: <${m.unsub.mailto}>, <${m.unsub.https}>`, 'List-Unsubscribe-Post: List-Unsubscribe=One-Click', 'Precedence: bulk');
  else h.push('Auto-Submitted: auto-generated', 'X-Auto-Response-Suppress: OOF, AutoReply');
  h.push(`X-FZ-Kind: ${m.kind}`, `Content-Type: multipart/alternative; boundary="${b}"`);
  return [...h, '', `--${b}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: quoted-printable', '', qp(m.text),
    `--${b}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: quoted-printable', '', qp(m.html), `--${b}--`, ''].join('\r\n');
}

/* ---------- senders: send({ from, to, raw }) -> { ok } | { ok: false, temp?, perm?, auth?, code, msg } ---------- */
const scrub = s => String(s || '').replace(/[^\s<>"]+@[^\s<>"]+/g, '<addr>').replace(/[\r\n]+/g, ' ').slice(0, 200);
function smtpSender(cfg, pass) {
  const ehloName = cfg.fromAddr.split('@')[1] || 'localhost';
  return {
    name: 'smtp',
    send({ from, to, raw }) {
      return new Promise(resolve => {
        let sock = null, buf = '', waiter = null, done = false, step = 'connect', timer = null;
        const finish = r => { if (done) return; done = true; clearTimeout(timer); try { sock && sock.end(); } catch { /* gone */ } setTimeout(() => { try { sock && sock.destroy(); } catch { /* gone */ } }, 1000).unref(); resolve(r); };
        const arm = ms => { clearTimeout(timer); timer = setTimeout(() => finish({ ok: false, temp: true, code: 0, msg: 'timeout at ' + step }), ms); timer.unref(); };
        const onData = d => {
          buf += d.toString('utf8');
          for (;;) {
            const lines = buf.split('\r\n'); if (lines.length < 2) return;
            const endIdx = lines.findIndex((l, i) => i < lines.length - 1 && /^\d{3}(?: |$)/.test(l));
            if (endIdx < 0) return;
            const resp = lines.slice(0, endIdx + 1); buf = lines.slice(endIdx + 1).join('\r\n');
            const code = +resp[endIdx].slice(0, 3);
            const w = waiter; waiter = null; if (w) w({ code, lines: resp });
          }
        };
        const read = ms => new Promise(r => { arm(ms); waiter = r; });
        const cmd = (line, ms) => { sock.write(line + '\r\n'); return read(ms || 30e3); };
        const fail = (r, perm) => finish({ ok: false, code: r.code, msg: step + ': ' + scrub(r.lines.join(' ')), ...(r.code >= 500 && r.code < 600 ? (perm ? { perm: true } : { hard: true }) : { temp: true }) });
        (async () => {
          arm(15e3);
          sock = cfg.tls ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host, minVersion: 'TLSv1.2', rejectUnauthorized: true }) : net.connect({ host: cfg.host, port: cfg.port });
          sock.on('data', onData);
          sock.on('error', e => finish({ ok: false, temp: true, code: 0, msg: step + ': ' + scrub(e && (e.code || e.message)) }));
          sock.on('close', () => finish({ ok: false, temp: true, code: 0, msg: 'closed at ' + step }));
          step = 'greeting'; let r = await read(30e3); if (r.code !== 220) return fail(r);
          step = 'ehlo'; r = await cmd('EHLO ' + ehloName); if (r.code !== 250) return fail(r);
          const caps = r.lines.map(l => l.slice(4).toUpperCase()), authLine = caps.find(l => l.startsWith('AUTH')) || '';
          step = 'auth';
          if (/\bPLAIN\b/.test(authLine) || !/\bLOGIN\b/.test(authLine)) {
            r = await cmd('AUTH PLAIN ' + Buffer.from('\0' + cfg.user + '\0' + pass).toString('base64'));
          } else {
            r = await cmd('AUTH LOGIN'); if (r.code !== 334) return fail(r);
            r = await cmd(Buffer.from(cfg.user).toString('base64')); if (r.code !== 334) return fail(r);
            r = await cmd(Buffer.from(pass).toString('base64'));
          }
          if (r.code !== 235) return finish({ ok: false, auth: r.code === 535 || r.code === 534 || r.code === 530, temp: r.code < 500 || r.code === 535, code: r.code, msg: 'auth refused (' + r.code + ')' });       // never the line itself (it may echo what was sent)
          step = 'mail from'; r = await cmd(`MAIL FROM:<${from}>`); if (r.code !== 250) return fail(r);
          step = 'rcpt to'; r = await cmd(`RCPT TO:<${to}>`); if (r.code !== 250 && r.code !== 251) return fail(r, true);
          step = 'data'; r = await cmd('DATA'); if (r.code !== 354) return fail(r);
          step = 'body'; sock.write(raw.replace(/\r\n\./g, '\r\n..').replace(/^\./, '..') + (raw.endsWith('\r\n') ? '' : '\r\n') + '.\r\n'); r = await read(60e3);
          if (r.code !== 250) return fail(r, true);
          step = 'quit'; try { sock.write('QUIT\r\n'); } catch { /* fine */ }
          finish({ ok: true, code: 250 });
        })().catch(e => finish({ ok: false, temp: true, code: 0, msg: step + ': ' + scrub(e && e.message) }));
      });
    },
  };
}
const PROVIDERS = { smtp: smtpSender };       // an HTTP API sender (Brevo...) is one more entry here: (cfg, secret) -> { name, send }

/* ---------- the module ---------- */
/** api: { env, store, now, front (getter), Admin, auth, withSession, body, shape, allowAcct } */
function createMail(api) {
  const env = api.env || process.env, store = api.store, cfg = config(env);
  const realNow = api.now || Date.now;
  const prod = cfg.prod;
  let clockFile = String(env.FZ_MAIL_TEST_NOW || '').trim(); if (clockFile && prod) { console.error('[mail] FZ_MAIL_TEST_NOW ignored on a production host'); clockFile = ''; }
  // [mails] the test clock is read at every call (no cache): a cached value let a request just after the test moved the clock get the old time
  const now = () => { if (!clockFile) return realNow(); let v = 0; try { v = int(fs.readFileSync(clockFile, 'utf8')); } catch { v = 0; } return v || realNow(); };
  const front = typeof api.front === 'function' ? api.front : () => api.front || null;
  const Admin = api.Admin || null, auth = api.auth || null;
  const dir = path.join(store.dir, 'mail'), cdir = path.join(dir, 'contacts'), qfile = path.join(dir, 'queue.json'), kfile = path.join(dir, 'keys.jsonl');
  const ON = cfg.on;
  const ring = keyring(env, dir);
  if (!ON) console.log(`[mail] off (${cfg.why}): no address is kept, no mail is sent`);
  else {
    console.log(`[mail] on: ${cfg.provider} ${cfg.host}:${cfg.port}${cfg.tls ? ' (TLS)' : ' (PLAIN, local test)'} as ${cfg.fromAddr}; caps ${cfg.maxHour}/h, ${cfg.maxDay}/day`);
    if (ring.warn) console.warn('[mail] ' + ring.warn);
    if (!ring.current) console.warn('[mail] no FZ_MAIL_KEY (nor FZ_FRONT_SECRET): the addresses are encrypted with a key kept on the data disk next to them. Set FZ_MAIL_KEY.');
  }
  const sender = ON ? PROVIDERS[cfg.provider](cfg, String(env.FZ_MAIL_PASS)) : null;
  const tables = { maps: null, factions: null, seasons: null, camo: null };
  if (ON) {
    const imp = f => import(pathToFileURL(path.join(__dirname, f)).href);
    imp('i18n.js').then(m => { tables.maps = m.DICTS; }).catch(() => {});
    imp('front-factions.js').then(m => { tables.factions = m.FACTIONS; }).catch(() => {});
    imp('pass-season.js').then(m => { tables.seasons = m; }).catch(() => {});
    try { tables.camo = require('./plus-camo.js'); } catch { tables.camo = null; }
  }

  /* ----- contacts ----- */
  const contacts = new Map(), byTok = new Map(); let byMail = new Map();
  const idxKey = () => crypto.createHmac('sha256', (ring.current || { key: Buffer.from('fz-no-key') }).key).update('fz-mail-index').digest();
  let IDX = idxKey();
  const idxOf = e => crypto.createHmac('sha256', IDX).update(String(e).toLowerCase()).digest('hex');
  const fileOf = id => path.join(cdir, id + '.json');
  const writing = new Map();
  function saveC(c) {
    const text = JSON.stringify(c), f = fileOf(c.id);
    const prev = writing.get(c.id) || Promise.resolve();
    const p = prev.then(async () => { await fsp.mkdir(cdir, { recursive: true }); if (!contacts.has(c.id)) return; await (writeAtomic ? writeAtomic(f, text) : fsp.writeFile(f, text, { mode: 0o600 })); }).catch(e => console.error('[mail] contact not saved:', e.message));
    writing.set(c.id, p); p.then(() => { if (writing.get(c.id) === p) writing.delete(c.id); });
    return p;
  }
  function loadContacts() {
    let names = []; try { names = fs.readdirSync(cdir).filter(n => /^[a-f0-9]{32}\.json$/.test(n)); } catch { return; }
    let bad = 0, rekey = 0;
    for (const n of names) {
      let c; try { c = JSON.parse(fs.readFileSync(path.join(cdir, n), 'utf8')); } catch { bad++; continue; }
      if (!isObj(c) || c.id + '.json' !== n || !ACC_RE.test(c.id)) { bad++; continue; }
      contacts.set(c.id, c); if (TOK_RE.test(String(c.ut || ''))) byTok.set(c.ut, c.id);
      if (c.e) {
        const e = unseal(ring, c.e, c.id);
        if (e === null) { bad++; continue; }
        byMail.set(idxOf(e), c.id);
        if (ON && ring.current && kidOf(c.e) !== ring.current.kid) { c.e = seal(ring, e, c.id); saveC(c); rekey++; }
      }
    }
    if (names.length) console.log(`[mail] ${contacts.size} contact(s) loaded${bad ? ', ' + bad + ' unreadable (key missing?)' : ''}${rekey ? ', ' + rekey + ' re-encrypted with the current key' : ''}`);
  }
  loadContacts();
  const addrOf = c => (c && c.e ? unseal(ring, c.e, c.id) : null);
  const newTok = () => { let t; do { t = crypto.randomBytes(24).toString('base64url'); } while (byTok.has(t)); return t; };
  function contactOf(id, make) {
    let c = contacts.get(id) || null;
    if (!c && make) { const t = now(); c = { v: 1, id, l: null, at: t, up: t, mkt: { on: false }, ut: newTok(), lm: 0, mk: {} }; contacts.set(id, c); byTok.set(c.ut, id); }
    return c;
  }
  let captured = 0;
  /** Google sign-in (account-server.js): keeps the verified address of the account. created: a new account (the welcome follows). */
  function onGoogle(acc, claims, al, opts) {
    if (!ON || !store || !ACC_RE.test(String(acc || '')) || !isObj(claims) || claims.email_verified !== true || !okEmail(claims.email)) return false;
    const c = contactOf(acc, true), was = addrOf(c), e = String(claims.email);
    if (!c.l) c.l = acceptLang(al) || 'fr';
    if (was === e) return true;
    if (was) byMail.delete(idxOf(was));
    c.e = seal(ring, e, acc); c.up = now(); delete c.bo; byMail.set(idxOf(e), acc);
    saveC(c);
    if (!was && !(opts && opts.created)) { captured++; console.log(`[mail] address added for an existing account at its Google sign-in (${captured} since start)`); }
    else if (was) console.log('[mail] an account changed its Google address');
    return true;
  }
  /** Account deletion (account-store onRemove, purge too): the contact, its queued mails, its token. */
  function forget(acc) {
    const c = contacts.get(acc);
    if (c) { contacts.delete(acc); byTok.delete(c.ut); const e = addrOf(c); if (e) byMail.delete(idxOf(e)); const w = writing.get(acc) || Promise.resolve(); w.then(() => fsp.rm(fileOf(acc), { force: true })).catch(() => {}); }
    const before = Q.items.length; Q.items = Q.items.filter(x => x.acc !== acc);
    if (Q.items.length !== before) saveQ();
  }
  if (store && typeof store.onRemove === 'function') store.onRemove(id => { try { forget(id); } catch (e) { console.error('[mail] forget', e.message); } });

  /* ----- queue ----- */
  let Q = { v: 1, items: [], sent: [], errs: [], stats: { sent: {}, failed: 0, dropped: {} }, pause: 0 };
  try { const q = JSON.parse(fs.readFileSync(qfile, 'utf8')); if (isObj(q) && Array.isArray(q.items)) Q = { ...Q, ...q, stats: { ...Q.stats, ...(isObj(q.stats) ? q.stats : null) } }; } catch { /* none yet */ }
  if (Q.items.length) console.log(`[mail] ${Q.items.length} mail(s) waiting from before the restart`);
  const keys = new Map();
  try {
    const t0 = realNow(); let stale = 0;
    for (const line of fs.readFileSync(kfile, 'utf8').split('\n')) { if (!line) continue; try { const o = JSON.parse(line); if (t0 - o.t < 400 * DAY) keys.set(o.k, o.t); else stale++; } catch { /* torn line */ } }
    if (stale) fs.writeFileSync(kfile, [...keys].map(([k, t]) => JSON.stringify({ k, t })).join('\n') + '\n');
  } catch { /* none yet */ }
  let qTimer = null, qChain = Promise.resolve();
  function saveQ() {
    if (qTimer) return;
    qTimer = setTimeout(() => { qTimer = null; const text = JSON.stringify(Q); qChain = qChain.then(async () => { await fsp.mkdir(dir, { recursive: true }); await (writeAtomic ? writeAtomic(qfile, text) : fsp.writeFile(qfile, text)); }).catch(e => console.error('[mail] queue not saved:', e.message)); }, 200);
  }
  function flushSync() {
    if (!ON && !Q.items.length) return;
    if (qTimer) { clearTimeout(qTimer); qTimer = null; }
    try { fs.mkdirSync(dir, { recursive: true }); (writeAtomicSync || ((f, t) => fs.writeFileSync(f, t)))(qfile, JSON.stringify(Q)); } catch (e) { console.error('[mail] queue not saved at exit:', e.message); }
  }
  const onExit = () => flushSync();
  if (ON) process.once('exit', onExit);
  function noteKey(k) { const t = now(); keys.set(k, t); fs.mkdir(dir, { recursive: true }, () => fs.appendFile(kfile, JSON.stringify({ k, t }) + '\n', e => { if (e) console.error('[mail] key not saved:', e.message); })); }
  const err = (kind, code, msg) => { Q.errs.push({ t: now(), kind, code, msg: scrub(msg) }); if (Q.errs.length > 20) Q.errs.splice(0, Q.errs.length - 20); };
  const SERVICE = new Set(['welcome', 'order', 'plus_on', 'plus_renew', 'plus_cancel', 'plus_end', 'refund']);
  /** Service mail (pay-server.js, plus-server.js, account-server.js). data: { acc, key, email? (Stripe's, for this mail only), ...template data }. -> queued? */
  function event(kind, data) {
    if (!ON || !SERVICE.has(kind) || !isObj(data)) return false;
    const acc = ACC_RE.test(String(data.acc || '')) ? data.acc : null, k = kind + ':' + String(data.key || acc || '').slice(0, 200);
    if (!data.key && !acc) return false;
    if (keys.has(k)) return false;
    const c = acc ? contacts.get(acc) : null;
    let to = null;
    if (!(c && c.e)) { if (okEmail(data.email)) to = data.email; else { Q.stats.noAddress = (Q.stats.noAddress || 0) + 1; saveQ(); return false; } }
    const id = crypto.randomBytes(9).toString('base64url'), t = now();
    const d = { ...data }; delete d.email; delete d.acc; delete d.key;
    const it = { id, kind, acc, key: k, d, at: t, nb: t + (kind === 'welcome' ? 60e3 : 5e3), exp: t + 7 * DAY, tries: 0 };
    if (to) it.to = seal(ring, to, 'q:' + id);
    if (data.lang) it.l = langOf(data.lang);
    Q.items.push(it); noteKey(k); saveQ();
    return true;
  }
  const queuedMkt = acc => Q.items.some(x => x.mkt && x.acc === acc);

  /* ----- the data a mail shows, made at send time ----- */
  const FACT = { A: { name: 'VIGIE', main: '#3cc9a6' }, B: { name: 'FOURNAISE', main: '#e57a3a' } };
  const fac = s => (tables.factions && tables.factions[s]) || FACT[s];
  const mapName = (id, l) => { const d = tables.maps && (tables.maps[l] || tables.maps.fr); return (d && d['map.' + id]) || String(id || '').replace(/-/g, ' ').replace(/^\w/, x => x.toUpperCase()); };
  function frontNow() { try { const F = front(); if (!F || !F.ready || typeof F.publicView !== 'function') return null; return { F, pv: F.publicView() }; } catch { return null; } }
  function frontData(acc, l, seen) {
    const fr = frontNow(); if (!fr) return {};
    const { F, pv } = fr, side = s => ({ name: fac(s).name, color: fac(s).main, terr: int(pv.sides[s].terr), pts: int(pv.sides[s].pts) });
    let mine = null; try { const fid = F.fidOf ? F.fidOf(acc) : null; const pl = fid && F.state && F.state.players ? F.state.players[fid] : null; mine = pl && (pl.s === 'A' || pl.s === 'B') ? pl.s : null; } catch { mine = null; }
    const flips = (pv.ev || []).filter(e => e && e.k === 'flip' && (!seen || e.t > seen) && (e.side === 'A' || e.side === 'B')).slice(-3).reverse().map(e => ({ t: e.t, map: mapName(e.map, l), sideName: fac(e.side).name }));
    const last = Array.isArray(pv.hist) && pv.hist.length ? pv.hist[pv.hist.length - 1] : null;
    return { front: { A: side('A'), B: side('B'), total: Array.isArray(pv.terr) ? pv.terr.length : 0 }, side: mine, flips, season: pv.season.n, seasonEnd: pv.season.end, start: pv.season.start, end: pv.season.end, days: pv.season.days, lastWinner: last && (last.winner === 'A' || last.winner === 'B') ? fac(last.winner).name : null };
  }
  function dataFor(it, l) {
    const d = { ...it.d }, meta = it.acc && store.metaOf ? store.metaOf(it.acc) : null;
    if (meta) d.pseudo = meta.pseudo;
    if (d.camoId && tables.camo) { try { d.camo = tables.camo.name(d.camoId, l); } catch { /* id only */ } }
    if (d.seasonId && tables.seasons) { try { const S = tables.seasons.seasonById(d.seasonId); if (S) d.season = tables.seasons.pick(S.name, l); } catch { /* none */ } }
    if (it.mkt) { const rec = it.acc ? store.get(it.acc) : null; Object.assign(d, frontData(it.acc, l, rec ? rec.seen : 0)); }
    return d;
  }

  /* ----- sending ----- */
  let busy = false, lastSend = 0, authWarned = 0;
  const count = (t, span) => Q.sent.filter(x => t - x < span).length;
  function mktAllowed(it, c, t) {
    if (!c || !c.mkt || !c.mkt.on || !c.e || c.bo) return 'consent';
    if (c.lm && t - c.lm < 7 * DAY) return 'spacing';
    const rec = store.get(it.acc); if (!rec) return 'account';
    if (t - int(rec.seen) < 3 * DAY) return 'played';
    const m = store.metaOf ? store.metaOf(it.acc) : null; if (m && m.ban) return 'banned';
    if (it.mk && c.mk && c.mk[it.mk]) return 'dup';
    return null;
  }
  function drop(it, why) { Q.items = Q.items.filter(x => x !== it); Q.stats.dropped[why] = (Q.stats.dropped[why] || 0) + 1; saveQ(); }
  async function pump() {
    if (!ON || busy) return;
    const t = now();
    if (Q.pause > t || t - lastSend < cfg.gap) return;
    Q.sent = Q.sent.filter(x => t - x < DAY);
    const hour = count(t, H), day = Q.sent.length;
    if (hour >= cfg.maxHour || day >= cfg.maxDay) return;
    for (const it of Q.items.filter(x => x.exp && x.exp < t)) { drop(it, 'expired'); console.log(`[mail] ${it.kind} not sent: expired`); }
    const quiet = quietAt(t), mktRoom = hour < cfg.maxHour * 0.75 && day < cfg.maxDay * 0.8;
    const due = Q.items.filter(x => x.nb <= t && (!x.mkt || (!quiet && mktRoom))).sort((a, b) => (a.mkt ? 1 : 0) - (b.mkt ? 1 : 0) || a.nb - b.nb);
    const it = due[0]; if (!it) return;
    const c = it.acc ? contacts.get(it.acc) : null;
    if (it.mkt) { const no = mktAllowed(it, c, t); if (no) { drop(it, no); return; } }
    const to = it.to ? unseal(ring, it.to, 'q:' + it.id) : addrOf(c);
    if (!okEmail(to)) { drop(it, 'no_address'); return; }
    const l = langOf(it.l || (c && c.l) || 'fr');
    let msg;
    try {
      const r = T.render(it.kind, l, dataFor(it, l), { img: cfg.img, unsub: it.mkt && c ? `${cfg.server}/mail/desinscription?t=${c.ut}` : it.pm ? `${cfg.server}/mail/desinscription?t=apercu-lien-sans-effet-000000000` : null, consentAt: it.mkt && c && c.mkt ? c.mkt.at : it.pm ? t : 0 });
      const subject = (it.preview ? '[' + ({ fr: 'Aperçu', en: 'Preview', es: 'Vista previa', de: 'Vorschau', pt: 'Pré-visualização', it: 'Anteprima' })[l] + '] ' : '') + r.subject;
      msg = buildMime({ fromName: cfg.fromName, fromAddr: cfg.fromAddr, to, subject, text: r.text, html: r.html, lang: l, at: t, kind: it.kind, unsub: it.mkt && c ? { https: `${cfg.server}/mail/desinscription?t=${c.ut}`, mailto: `mailto:${cfg.fromAddr}?subject=unsubscribe%20${c.ut}` } : null });
    } catch (e) { err(it.kind, 0, 'render: ' + e.message); drop(it, 'render'); console.error('[mail] render failed', it.kind, e.message); return; }
    busy = true; const t0 = Date.now();
    let r; try { r = await sender.send({ from: cfg.fromAddr, to, raw: msg }); } catch (e) { r = { ok: false, temp: true, code: 0, msg: e.message }; }
    busy = false; lastSend = now();
    if (r.ok) {
      Q.sent.push(lastSend); Q.items = Q.items.filter(x => x !== it); Q.stats.sent[it.kind] = (Q.stats.sent[it.kind] || 0) + 1;
      if (it.mkt && c) { c.lm = lastSend; c.mk = isObj(c.mk) ? c.mk : {}; if (it.mk) c.mk[it.mk] = lastSend; for (const k of Object.keys(c.mk)) if (lastSend - c.mk[k] > 400 * DAY) delete c.mk[k]; saveC(c); }
      saveQ();
      console.log(`[mail] sent ${it.kind}${it.preview ? ' (preview)' : ''} (${l}) to #${hashOf(to)} in ${Date.now() - t0} ms`);
      return;
    }
    Q.stats.failed++;
    err(it.kind, r.code, r.msg);
    if (r.auth) {
      Q.pause = now() + 30 * MIN; saveQ();
      if (now() - authWarned > H) { authWarned = now(); console.error(`[mail] the mail server refused the login (${r.code}): sending paused 30 min. Check FZ_MAIL_USER and FZ_MAIL_PASS on Render.`); }
      return;
    }
    if (r.perm) {
      drop(it, 'refused');
      if (c && !it.to && !it.preview) { c.bo = now(); saveC(c); }
      console.warn(`[mail] ${it.kind} to #${hashOf(to)} refused for good (${r.code}): ${r.msg}`);
      return;
    }
    it.tries = (it.tries || 0) + 1;
    if (it.tries >= 8) { drop(it, 'gave_up'); console.error(`[mail] ${it.kind} to #${hashOf(to)} given up after 8 tries: ${r.msg}`); return; }
    it.nb = now() + Math.min(6 * H, MIN * 2 ** (it.tries - 1)); saveQ();
    console.warn(`[mail] ${it.kind} to #${hashOf(to)} not sent (${r.code || r.msg}), try ${it.tries}/8, again in ${Math.round((it.nb - now()) / MIN)} min`);
  }

  /* ----- news: who gets which (every scan, only 09:00-21:00 Paris) ----- */
  const dayKey = t => new Date(t).toISOString().slice(0, 10);
  function scan() {
    if (!ON || !store) return 0;
    const t = now(); if (quietAt(t)) return 0;
    const fr = frontNow(), pv = fr && fr.pv, seasonNow = pv && pv.season ? pv.season : null;
    const accs = new Map(); for (const a of store.scan()) accs.set(a.id, a);
    let n = 0;
    for (const c of contacts.values()) {
      if (!c.mkt || !c.mkt.on || !c.e || c.bo) continue;
      const a = accs.get(c.id); if (!a) continue;
      if (store.banOf ? store.banOf(c.id) : a.ban) continue;
      const seen = int(a.seen), idle = t - seen;
      if (idle < 3 * DAY || (c.lm && t - c.lm < 7 * DAY) || queuedMkt(c.id)) continue;
      const mk = isObj(c.mk) ? c.mk : {};
      let pick = null;
      if (seasonNow && seasonNow.end - t <= 48 * H && seasonNow.end - t > 2 * H && !mk['se:' + seasonNow.id]) pick = { kind: 'season_end', mk: 'se:' + seasonNow.id, exp: seasonNow.end - H };
      else if (seasonNow && t - seasonNow.start >= 0 && t - seasonNow.start <= 4 * DAY && int(a.created) < seasonNow.start && !mk['sn:' + seasonNow.id]) pick = { kind: 'season_new', mk: 'sn:' + seasonNow.id, exp: seasonNow.start + 5 * DAY };
      else if (idle >= 30 * DAY && idle <= 365 * DAY && !mk['i30:' + dayKey(seen)]) pick = { kind: 'back30', mk: 'i30:' + dayKey(seen), exp: t + 2 * DAY };
      else if (idle >= 7 * DAY && idle < 30 * DAY && !mk['i7:' + dayKey(seen)]) pick = { kind: 'back7', mk: 'i7:' + dayKey(seen), exp: t + 2 * DAY };
      if (!pick) continue;
      Q.items.push({ id: crypto.randomBytes(9).toString('base64url'), kind: pick.kind, acc: c.id, mkt: true, mk: pick.mk, d: {}, at: t, nb: t, exp: pick.exp, tries: 0 }); n++;
    }
    if (n) { saveQ(); console.log(`[mail] ${n} news mail(s) queued`); }
    return n;
  }
  let pumpT = null, scanT = null, firstScan = null;
  if (ON) {
    pumpT = setInterval(() => { pump().catch(e => { busy = false; console.error('[mail] pump', e.message); }); }, cfg.tick); pumpT.unref();
    scanT = setInterval(() => { try { scan(); } catch (e) { console.error('[mail] scan', e.message); } }, cfg.scan); scanT.unref();
    firstScan = setTimeout(() => { try { scan(); } catch (e) { console.error('[mail] scan', e.message); } }, Math.min(cfg.scan, 2 * MIN)); firstScan.unref();
  }

  /* ----- routes ----- */
  const shape = api.shape, body = api.body, withSession = api.withSession, allowAcct = api.allowAcct || (() => true);
  const info = ctx => { ctx.req.resume(); ctx.end(200, { v: 1, on: ON, cv: T.CONSENT_VERSION }); };
  const mine = (id, extra) => { const c = contacts.get(id), e = addrOf(c); return { v: 1, on: ON, has: !!e, mask: e ? mask(e) : '', mkt: !!(c && c.mkt && c.mkt.on), mktAt: c && c.mkt && c.mkt.on ? c.mkt.at : 0, cv: T.CONSENT_VERSION, lang: (c && c.l) || null, ...(c && c.bo ? { bounced: 1 } : null), ...(extra || null) }; };
  const getMine = ctx => withSession(ctx, (s, extra) => { ctx.req.resume(); ctx.end(200, mine(s.id, extra)); });
  // [mails] a player's own changes have their own budget (8 at once, then one every 4 s): the game's account writes (allowAcct) are never taken
  const mineB = new Map();
  const allowMine = id => { const t = Date.now(); let e = mineB.get(id); if (!e) { if (mineB.size > 5000) for (const [k, v] of mineB) if (t - v.at > 60e3) mineB.delete(k); mineB.set(id, e = { n: 8, at: t }); } e.n = Math.min(8, e.n + (t - e.at) / 4000); e.at = t; if (e.n < 1) return false; e.n -= 1; return true; };
  const putMine = ctx => withSession(ctx, async (s, extra) => {
    if (!allowMine(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, [], ['lang', 'mkt', 'cv', 'from']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (!ON) return ctx.end(503, { v: 1, err: 'mail_off', ...extra });
    if (b.lang !== undefined && !T.LANGS.includes(b.lang)) return ctx.end(400, { v: 1, err: 'schema', path: 'lang', ...extra });
    if (b.mkt !== undefined && typeof b.mkt !== 'boolean') return ctx.end(400, { v: 1, err: 'schema', path: 'mkt', ...extra });
    if (b.mkt === true && b.cv !== T.CONSENT_VERSION) return ctx.end(409, { v: 1, err: 'cv', cv: T.CONSENT_VERSION, ...extra });
    const c = contactOf(s.id, true), t = now();
    if (b.lang) c.l = b.lang; else if (!c.l) c.l = acceptLang(ctx.req.headers['accept-language']) || 'fr';
    if (b.mkt === true && !(c.mkt && c.mkt.on)) { c.mkt = { on: true, at: t, cv: T.CONSENT_VERSION, cl: b.lang || c.l, by: b.from === 'signup' ? 'signup' : 'settings' }; console.log('[mail] news: one more player subscribed'); }
    else if (b.mkt === false && c.mkt && c.mkt.on) { c.mkt = { ...c.mkt, on: false, off: t, offBy: 'settings' }; Q.items = Q.items.filter(x => !(x.mkt && x.acc === s.id)); saveQ(); console.log('[mail] news: a player unsubscribed (settings)'); }
    c.up = t; await saveC(c);
    ctx.end(200, mine(s.id, extra));
  });
  const jtis = new Map();
  const linkGoogle = ctx => withSession(ctx, async (s, extra) => {
    const b = await body(ctx, 8192); if (b === null) return;
    const bad = shape(b, ['credential']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (!ON) return ctx.end(503, { v: 1, err: 'mail_off', ...extra });
    if (!auth || !auth.verifier) return ctx.end(503, { v: 1, err: 'accounts_off', ...extra });
    let claims; try { claims = await auth.verifier.verify(b.credential); } catch (e) { return ctx.end(401, { v: 1, err: 'bad_token', ...extra }); }
    const t = realNow(); for (const [k, v] of jtis) if (v <= t) jtis.delete(k);
    if (claims.jti) { if (jtis.has(claims.jti)) return ctx.end(401, { v: 1, err: 'bad_token', why: 'replay', ...extra }); jtis.set(claims.jti, claims.exp * 1000 + 120e3); }
    if (store.subHash(claims.sub) !== s.rec.sub) return ctx.end(403, { v: 1, err: 'other_google_account', ...extra });
    if (claims.email_verified !== true || !okEmail(claims.email)) return ctx.end(400, { v: 1, err: 'unverified', ...extra });
    onGoogle(s.id, claims, ctx.req.headers['accept-language'], { link: true });
    ctx.end(200, mine(s.id, extra));
  });
  const owner = fn => (ctx, s, extra) => { if (!Admin || !Admin.isOwner(s.id)) { ctx.req.resume(); return ctx.end(403, { v: 1, err: 'owner_only' }); } return fn(ctx, s, extra); };
  function view() {
    const t = now(), sent = Q.sent.filter(x => t - x < DAY);
    let withAddr = 0, opted = 0, bounced = 0; for (const c of contacts.values()) { if (c.e) withAddr++; if (c.mkt && c.mkt.on) opted++; if (c.bo) bounced++; }
    return {
      v: 1, on: ON, why: cfg.why, now: t, quiet: quietAt(t),
      cfg: { provider: cfg.provider, host: cfg.host, port: cfg.port, tls: cfg.tls, user: cfg.user, from: `${cfg.fromName} <${cfg.fromAddr}>`, maxHour: cfg.maxHour, maxDay: cfg.maxDay, server: cfg.server, key: ring.current ? ({ k: 'FZ_MAIL_KEY', f: 'FZ_FRONT_SECRET (HKDF)', s: 'local file (set FZ_MAIL_KEY)' })[ring.current.kid[0]] : 'none yet' },
      queue: { service: Q.items.filter(x => !x.mkt).length, news: Q.items.filter(x => x.mkt).length, due: Q.items.filter(x => x.nb <= t).length, retrying: Q.items.filter(x => x.tries > 0).length, kinds: Q.items.reduce((o, x) => ((o[x.kind] = (o[x.kind] || 0) + 1), o), {}) },
      sent: { hour: sent.filter(x => t - x < H).length, day: sent.length }, paused: Q.pause > t ? Q.pause : 0,
      stats: Q.stats, errs: Q.errs.slice(-20).reverse(),
      contacts: { total: contacts.size, withAddress: withAddr, news: opted, bounced, capturedSinceStart: captured },
      kinds: T.KINDS, langs: T.LANGS,
    };
  }
  const adminView = (ctx) => { ctx.req.resume(); ctx.end(200, view()); };
  let previews = [];
  async function preview(ctx, s) {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, ['kind', 'lang', 'to']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    if (!T.KINDS.includes(b.kind)) return ctx.end(400, { v: 1, err: 'schema', path: 'kind' });
    if (!T.LANGS.includes(b.lang)) return ctx.end(400, { v: 1, err: 'schema', path: 'lang' });
    if (!okEmail(b.to)) return ctx.end(400, { v: 1, err: 'schema', path: 'to' });
    if (!ON) return ctx.end(503, { v: 1, err: 'mail_off', why: cfg.why });
    const t = now(); previews = previews.filter(x => t - x < H); if (previews.length >= 20) return ctx.end(429, { v: 1, err: 'too_many_previews' });
    previews.push(t);
    const id = crypto.randomBytes(9).toString('base64url'), mkt = T.MARKETING.has(b.kind);
    const d = T.sample(b.kind, b.lang, t); if (mkt) { const fd = frontData(s.id, b.lang, 0); if (fd.front) Object.assign(d, fd, { side: fd.side || d.side, flips: fd.flips && fd.flips.length ? fd.flips : d.flips }); }
    Q.items.push({ id, kind: b.kind, acc: null, preview: true, key: 'preview:' + id, d, l: b.lang, to: seal(ring, b.to, 'q:' + id), at: t, nb: t, exp: t + DAY, tries: 0, ...(mkt ? { pm: true } : null) });
    saveQ();
    ctx.end(200, { v: 1, queued: 1, id });
  }
  async function adminUnsub(ctx, s) {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }); }
    const b = await body(ctx, 1024); if (b === null) return;
    const bad = shape(b, ['email']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    if (!okEmail(b.email)) return ctx.end(400, { v: 1, err: 'schema', path: 'email' });
    const id = byMail.get(idxOf(b.email)), c = id ? contacts.get(id) : null;
    let done = false;
    if (c && c.mkt && c.mkt.on) { c.mkt = { ...c.mkt, on: false, off: now(), offBy: 'admin' }; Q.items = Q.items.filter(x => !(x.mkt && x.acc === id)); saveQ(); await saveC(c); done = true; console.log('[mail] news: a player unsubscribed (by the owner, on request)'); }
    ctx.end(200, { v: 1, found: !!c, done });          // found false: no account holds that address; done false + found: it was not subscribed
  }
  const gate = Admin && Admin.gate ? f => Admin.gate(owner(f)) : () => ctx => { ctx.req.resume(); ctx.end(404, { err: 'not_found' }); };
  const routes = {
    'GET /api/mail/info': ['mail', info],       // [mails] « mail »: their own per-address bucket (account-server.js), never the game's « read » / « write »
    'GET /api/me/mail': ['mail', getMine], 'PUT /api/me/mail': ['mail', putMine], 'POST /api/me/mail/google': ['auth', linkGoogle],
    'GET /api/admin/mail': ['read', gate(adminView)], 'POST /api/admin/mail/preview': ['write', gate(preview)], 'POST /api/admin/mail/unsub': ['write', gate(adminUnsub)],
  };

  /* ----- the unsubscribe page ----- */
  const PG = {
    title: ['Nouvelles du front', 'News from the front', 'Noticias del frente', 'Neuigkeiten von der Front', 'Notícias da frente', 'Notizie dal fronte'],
    ask: ['Ne plus recevoir les nouvelles du front (saisons, nouveautés) à l’adresse {m} ? Les e-mails liés à ton compte et à tes achats continueront d’arriver.', 'Stop getting news from the front (seasons, new features) at {m}? Emails about your account and your purchases will keep coming.', '¿Dejar de recibir las noticias del frente (temporadas, novedades) en {m}? Los correos sobre tu cuenta y tus compras seguirán llegando.', 'Keine Neuigkeiten von der Front (Saisons, Neuheiten) mehr an {m}? E-Mails zu deinem Konto und deinen Käufen kommen weiterhin.', 'Deixar de receber as notícias da frente (temporadas, novidades) em {m}? Os e-mails sobre a tua conta e as tuas compras continuam a chegar.', 'Non ricevere più le notizie dal fronte (stagioni, novità) a {m}? Le e-mail sul tuo account e sui tuoi acquisti continueranno ad arrivare.'],
    btn: ['Me désinscrire', 'Unsubscribe me', 'Darme de baja', 'Abmelden', 'Cancelar a subscrição', 'Annulla l’iscrizione'],
    done: ['C’est fait : tu ne recevras plus les nouvelles du front. Pour les recevoir à nouveau, coche la case dans « Mon compte », dans le jeu.', 'Done: you will no longer get news from the front. To get it again, tick the box in “My account”, in the game.', 'Hecho: ya no recibirás las noticias del frente. Para volver a recibirlas, marca la casilla en «Mi cuenta», en el juego.', 'Erledigt: Du erhältst keine Neuigkeiten von der Front mehr. Um sie wieder zu bekommen, setze das Häkchen unter „Mein Konto“ im Spiel.', 'Feito: deixas de receber as notícias da frente. Para as voltar a receber, marca a caixa em «A minha conta», no jogo.', 'Fatto: non riceverai più le notizie dal fronte. Per riceverle di nuovo, spunta la casella in «Il mio account», nel gioco.'],
    already: ['Tu es déjà désinscrit : aucune nouvelle du front ne t’est envoyée.', 'You are already unsubscribed: no news from the front is sent to you.', 'Ya estás dado de baja: no se te envía ninguna noticia del frente.', 'Du bist bereits abgemeldet: Dir werden keine Neuigkeiten von der Front geschickt.', 'Já cancelaste a subscrição: não te é enviada nenhuma notícia da frente.', 'Hai già annullato l’iscrizione: non ti viene inviata nessuna notizia dal fronte.'],
    bad: ['Ce lien n’est pas (ou plus) valable. Si tu reçois encore des e-mails que tu ne veux pas, écris à contact@frontzero.io.', 'This link is not (or no longer) valid. If you still get emails you do not want, write to contact@frontzero.io.', 'Este enlace no es (o ya no es) válido. Si sigues recibiendo correos que no quieres, escribe a contact@frontzero.io.', 'Dieser Link ist nicht (mehr) gültig. Wenn du weiterhin unerwünschte E-Mails erhältst, schreib an contact@frontzero.io.', 'Este link não é (ou já não é) válido. Se continuas a receber e-mails que não queres, escreve para contact@frontzero.io.', 'Questo link non è (o non è più) valido. Se ricevi ancora e-mail che non vuoi, scrivi a contact@frontzero.io.'],
    back: ['Retour au jeu', 'Back to the game', 'Volver al juego', 'Zurück zum Spiel', 'Voltar ao jogo', 'Torna al gioco'],
  };
  const tr = (k, l, v) => { const s = PG[k][Math.max(0, T.LANGS.indexOf(l))]; return v ? s.replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m) : s; };
  const hesc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function pageHtml(l, msg, form) {
    return `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="dark"><title>FRONT ZÉRO · ${hesc(tr('title', l))}</title>
<style>body{margin:0;background:#0b0d0a;color:#d9cfb3;font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}
main{max-width:520px;width:100%;background:#14170f;border:1px solid #2c3025;border-top:3px solid #f0ae2e;border-radius:6px;padding:28px 28px 30px;box-sizing:border-box}
h1{margin:18px 0 12px;font:800 30px/1.1 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#f4ecd8}
p{margin:0 0 20px}button{font:800 18px/1 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#17140a;background:#f0ae2e;border:0;border-radius:4px;padding:15px 28px;cursor:pointer}
button:focus-visible,a:focus-visible{outline:2px solid #f4ecd8;outline-offset:3px}a{color:#f5b94a}</style></head>
<body><main><img src="https://frontzero.io/mail/logo.png" width="147" height="40" alt="FRONT ZÉRO"><h1>${hesc(tr('title', l))}</h1><p>${msg}</p>${form || ''}<p style="margin:22px 0 0;font-size:15px"><a href="https://frontzero.io/">${hesc(tr('back', l))}</a></p></main></body></html>`;
  }
  function readForm(req) {
    return new Promise(resolve => {
      const chunks = []; let size = 0, done = false;
      const fin = v => { if (done) return; done = true; clearTimeout(tm); resolve(v); };
      const tm = setTimeout(() => { fin(''); req.destroy(); }, 5000);
      req.on('data', d => { size += d.length; if (size > 2048) { fin(''); req.resume(); return; } chunks.push(d); });
      req.on('end', () => fin(Buffer.concat(chunks).toString('utf8'))); req.on('error', () => fin(''));
    });
  }
  /** GET shows the button, POST (the button, or a mail app's one-click) unsubscribes. -> true (always ours under /mail/). */
  function page(req, res, ip, allow) {
    let u; try { u = new URL(String(req.url || ''), 'http://x'); } catch { return false; }
    if (u.pathname !== '/mail/desinscription') return false;
    const send = (code, html, extra) => { try { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src https://frontzero.io; form-action 'self'; base-uri 'none'; frame-ancestors 'none'", ...(extra || null) }); res.end(html); } catch { /* gone */ } };
    if (req.method !== 'GET' && req.method !== 'POST') { req.resume(); send(405, '', { Allow: 'GET, POST' }); return true; }
    if (allow && !allow(ip, 'mail')) { req.resume(); send(429, 'Too many requests', { 'Retry-After': '5' }); return true; }       // [mails] the « mail » bucket (not the game's)
    const al = acceptLang(req.headers['accept-language']);
    (async () => {
      let tok = u.searchParams.get('t') || '';
      if (req.method === 'POST') { const form = new URLSearchParams(await readForm(req)); if (!tok) tok = form.get('t') || ''; } else req.resume();
      const id = TOK_RE.test(tok) ? byTok.get(tok) : null, c = id ? contacts.get(id) : null, l = langOf((c && c.l) || al || 'fr');
      if (!c) return send(req.method === 'POST' ? 200 : 404, pageHtml(l, hesc(tr('bad', l))));
      if (req.method === 'GET') {
        if (!(c.mkt && c.mkt.on)) return send(200, pageHtml(l, hesc(tr('already', l))));
        const e = addrOf(c);
        return send(200, pageHtml(l, hesc(tr('ask', l, { m: e ? mask(e) : '—' })), `<form method="post" action="/mail/desinscription?t=${hesc(tok)}"><input type="hidden" name="t" value="${hesc(tok)}"><button type="submit">${hesc(tr('btn', l))}</button></form>`));
      }
      if (c.mkt && c.mkt.on) { c.mkt = { ...c.mkt, on: false, off: now(), offBy: 'link' }; Q.items = Q.items.filter(x => !(x.mkt && x.acc === id)); saveQ(); await saveC(c); console.log('[mail] news: a player unsubscribed (link)'); }
      send(200, pageHtml(l, hesc(tr('done', l))));
    })().catch(e => { console.error('[mail] page', e.message); send(500, 'Error'); });
    return true;
  }

  function exportOf(id) {
    const c = contacts.get(id); if (!c) return null;
    const e = addrOf(c), iso = t => (t ? new Date(t).toISOString() : null);
    return { address: e || null, stored_as: 'AES-256-GCM encrypted, outside the account file', language: c.l || null,
      news: { subscribed: !!(c.mkt && c.mkt.on), since: c.mkt && c.mkt.on ? iso(c.mkt.at) : null, consent_version: c.mkt && c.mkt.cv || null, consent_text: c.mkt && c.mkt.cv && c.mkt.cl ? T.CONSENT[c.mkt.cl] || null : null, unsubscribed_at: c.mkt && !c.mkt.on ? iso(c.mkt.off) : null },
      last_news_mail: iso(c.lm), refused_by_mail_server: c.bo ? iso(c.bo) : null };
  }
  async function close() {
    for (const x of [pumpT, scanT, firstScan]) if (x) { clearInterval(x); clearTimeout(x); }
    for (const p of [...writing.values()]) await p.catch(() => {});
    flushSync(); await qChain.catch(() => {});
    process.removeListener('exit', onExit);
  }
  return {
    on: ON, get capturing() { return ON; }, routes, page, event, onGoogle, forget, exportOf, view, close, flushSync, scan, pump, now,
    /** a new account (account-server.js createAccount): its address (from the ticket) and the welcome mail. */
    signup(acc, email, al) { if (!ON) return false; if (email) onGoogle(acc, { email, email_verified: true }, al, { created: true }); return event('welcome', { acc, key: acc }); },
    langOf: acceptLang, refOf,
  };
}

/** Tests and tools: writes a contact file as the module would (key from env like the module). opts: { lang, mkt: true|false, at } */
function seedContact(dataDir, env, acc, email, opts = {}) {
  const dir = path.join(dataDir, 'mail'), ring = keyring(env, dir); fs.mkdirSync(path.join(dir, 'contacts'), { recursive: true });
  const t = opts.at || Date.now();
  const c = { v: 1, id: acc, e: seal(ring, email, acc), l: opts.lang || 'fr', at: t, up: t, mkt: opts.mkt ? { on: true, at: t, cv: T.CONSENT_VERSION, cl: opts.lang || 'fr', by: 'settings' } : { on: false }, ut: crypto.randomBytes(24).toString('base64url'), lm: opts.lm || 0, mk: {} };
  fs.writeFileSync(path.join(dir, 'contacts', acc + '.json'), JSON.stringify(c));
  return c;
}

module.exports = { createMail, config, buildMime, qp, encWord, smtpSender, seedContact, refOf, keyring, seal, unseal, quietAt, parisHour, PROVIDERS, EMAIL_RE };
