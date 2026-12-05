// FRONT ZÉRO — season titles next to the names (client): lobby player list, end-of-match scoreboard, « Mon compte ». Loaded by front-ui.js
// a few seconds after start (guarded: without it, no tag and nothing else changes). The titles are exclusive-data.js ids, granted and chosen
// on the server (front-rank.js): the player's own one comes from GET /api/me/titles (session), the others' from GET /api/titles?p=… (public,
// cached 5 minutes, 24 names per request, like the lobby pictures of avatars.js). Nothing runs during a match (the observer is off).
import './exclusive-data.js?v=rc10.11';

const EX = () => globalThis.FZExclusiveData || null;
let TD = null;       // titles-data.js (the badges of the season titles): used when present, else the words of exclusive-data.js
import('./titles-data.js?v=rc10.11').then(m => { TD = m && typeof m.titleBadgeHtml === 'function' ? m : null; if (inst) inst.paint(); }).catch(() => { TD = null; });
const tdKnows = id => !!(TD && TD.titleById && TD.titleById(id));
const CSS = `
.fzt-tag{display:inline-flex;align-items:center;gap:5px;flex:0 1 auto;min-width:0;max-width:48%;margin-left:2px;padding:1px 8px;font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.08em;line-height:1.35;text-transform:uppercase;color:var(--tc,#f2c14e);border:1px solid currentColor;background:rgba(0,0,0,.4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;clip-path:polygon(5px 0,100% 0,calc(100% - 5px) 100%,0 100%)}
.fzt-tag::before{content:"";flex:none;width:6px;height:6px;background:currentColor;transform:rotate(45deg)}
.fzt-tag.is-td{padding:0;border:0;background:none;clip-path:none}
.fzt-tag.is-td::before{display:none}
.fzt-tag.is-td>.fz-title{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.fzf-table .fzt-tag{margin-left:8px;font-size:12px;max-width:60%}
.fzacc-idt .fzt-tag{max-width:100%;font-size:14px}
@media (max-width:560px){.fzt-tag{font-size:11px;padding:0 6px;max-width:42%}}
`;
const PSEUDO = /^[A-Za-z0-9_-]{3,16}$/;

let inst = null;
/** deps: { menuRoot, base (server address), account() -> { tok, pseudo } | null, engine, i18n } */
export function install(deps) {
  if (inst) return inst;
  const { menuRoot, engine, i18n } = deps, base = deps.base || '';
  const lang = () => (i18n && i18n.lang) || 'fr';
  try { if (!document.getElementById('fzt-css')) { const s = document.createElement('style'); s.id = 'fzt-css'; s.textContent = CSS; document.head.append(s); } } catch { /* cosmetic */ }
  const cache = new Map();       // lower-case pseudo -> { ti: id | null | undefined (asked), at }
  let pend = new Set(), pendT = 0, mine = null, mineFor = '';
  function lookup() {
    pendT = 0; const names = [...pend].slice(0, 24); pend = new Set([...pend].slice(24)); if (!names.length || !base) return;
    for (const n of names) cache.set(n.toLowerCase(), { ti: undefined, at: Date.now() });
    fetch(base + '/api/titles?p=' + names.map(encodeURIComponent).join(','), { credentials: 'omit', cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => {
      const got = j && j.ti && typeof j.ti === 'object' ? j.ti : {}, low = {}; for (const k of Object.keys(got)) low[k.toLowerCase()] = got[k];
      for (const n of names) { const k = n.toLowerCase(), v = low[k]; cache.set(k, { ti: typeof v === 'string' && EX() && EX().kindOf(v) === 'title' ? v : null, at: Date.now() }); }
      schedule();
    }).catch(() => { for (const n of names) cache.set(n.toLowerCase(), { ti: null, at: Date.now() - 240e3 }); });
    if (pend.size) pendT = setTimeout(lookup, 400);
  }
  const want = name => {
    if (!PSEUDO.test(name)) return null;       // guests (« ~name »), bots
    const k = name.toLowerCase(), c = cache.get(k);
    if (c && (c.ti !== undefined || Date.now() - c.at < 5000) && Date.now() - c.at < 300e3) return c.ti || null;
    pend.add(name); if (!pendT) pendT = setTimeout(lookup, 300); return c ? c.ti || null : null;
  };
  /** My own title (session), asked again when the account changes. */
  function loadMine() {
    const a = deps.account && deps.account(); const key = a ? a.tok.slice(0, 12) : '';
    if (key === mineFor) return; mineFor = key; mine = null;
    if (!a || !base) { schedule(); return; }
    fetch(base + '/api/me/titles', { headers: { Authorization: 'Bearer ' + a.tok }, credentials: 'omit', cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => { mine = j && typeof j.title === 'string' ? j.title : null; schedule(); }).catch(() => { /* no tag */ });
  }
  const kOf = () => (TD ? 'td' : 'x') + lang();
  const tag = id => {
    const X = EX(); if (!X || !id) return null; const s = document.createElement('span'); s.className = 'fzt-tag'; s.dataset.title = id; s.dataset.k = kOf();
    if (tdKnows(id)) { s.classList.add('is-td'); s.innerHTML = TD.titleBadgeHtml(id, lang(), { short: true, size: 15 }); s.title = TD.titleLabel(id, lang()); }
    else { s.style.setProperty('--tc', X.titleColor(id)); s.textContent = X.titleName(id, lang(), true); s.title = X.titleName(id, lang()); }
    return s;
  };
  /** Puts (or updates, or removes) the tag right after `el` (as its next sibling, or inside `host` at the end). */
  function put(after, id, host) {
    const cur = host ? host.querySelector(':scope>.fzt-tag') : after.nextElementSibling && after.nextElementSibling.classList.contains('fzt-tag') ? after.nextElementSibling : null;
    if (!id) { if (cur) cur.remove(); return; }
    if (cur && cur.dataset.title === id && cur.dataset.k === kOf()) return;
    const t = tag(id); if (!t) return;
    if (cur) cur.replaceWith(t); else if (host) host.append(t); else after.after(t);
  }
  const myName = () => { const a = deps.account && deps.account(); return a && a.pseudo ? String(a.pseudo).toLowerCase() : ''; };
  function paint() {
    if (engine && engine.running) return;
    const me = myName();
    // lobby (menu.js): the tag after the name (avatars.js reads the name element's own text: it stays untouched)
    const root = menuRoot && menuRoot.querySelector('.fzm');
    if (root) for (const n of root.querySelectorAll('.fzm-player:not(.is-bot) .fzm-player-name')) {
      const row = n.closest('.fzm-player'), name = String(n.textContent || '').trim(), you = row.classList.contains('is-you') && !!me;
      put(n, you ? mine : want(name));
    }
    // end-of-match scoreboard (match-flow.js)
    for (const td of document.querySelectorAll('#fz-flow .fzf-table tbody tr td:nth-child(2)')) {
      let name = ''; for (const c of td.childNodes) if (c.nodeType === 3) name += c.nodeValue; name = name.trim();
      const you = td.parentElement.classList.contains('is-me') && !!me;
      put(null, you ? mine : name ? want(name) : null, td);
    }
    // « Mon compte » (account-panel.js)
    const acct = document.querySelector('[data-fid="acct:name"]');
    if (acct) put(acct, mine);
  }
  let queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch (e) { console.warn('[titles]', e); } }); }
  const mo = new MutationObserver(() => schedule());
  const on = () => { try { mo.observe(document.body, { childList: true, subtree: true }); } catch { /* no body yet */ } schedule(); };
  const off = () => mo.disconnect();
  on();
  if (engine && engine.on) { engine.on('matchStart', off); for (const ev of ['matchEnd', 'quit', 'fatal']) engine.on(ev, () => { on(); setTimeout(schedule, 300); }); }
  setInterval(() => { if (!document.hidden && !(engine && engine.running)) loadMine(); }, 5000);
  loadMine();
  try { if (i18n && i18n.on) i18n.on('change', () => { for (const t of document.querySelectorAll('.fzt-tag')) t.remove(); schedule(); }); } catch { /* optional */ }
  inst = { paint: schedule, mine(t) { mine = t || null; schedule(); }, get title() { return mine; } };
  try { globalThis.FZTitles = inst; } catch { /* the ranking view sets it through front-ui.js */ }
  return inst;
}
