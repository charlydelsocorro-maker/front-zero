// FRONT ZÉRO — ADMIN › BUGS, client (loaded by admin-ui.js, so only after the server said admin:true). Grants nothing: every call goes to /api/admin/bugs,
// which the server checks (owner or named admin; bugs-server.js). Reports sent by the players (« Signaler un bug », bug-report.js): filters by status,
// category and date, the picture, the context the page gave (version, map, mode, screen, device, browser, graphics, FPS, ping, console errors), the status
// (nouveau / en cours / corrigé / refusé) with an optional reply the player reads in « Mon compte », and DELETE (two clicks). The tab shows a badge with
// the number of new reports. Reply fields are made once and reused by every redraw (draft, focus and caret survive; typed keys stay in the field).
const TX = {
  tab: ['Bugs', 'Bugs'], new: ['Nouveau', 'New'], doing: ['En cours', 'In progress'], fixed: ['Corrigé', 'Fixed'], refused: ['Refusé', 'Declined'],
  display: ['Affichage', 'Display'], map: ['Carte', 'Map'], game: ['Jeu / commandes', 'Gameplay / controls'], net: ['Réseau / lag', 'Network / lag'], shop: ['Boutique / paiement', 'Shop / payment'], account: ['Compte', 'Account'], other: ['Autre', 'Other'],
  allSt: ['Tous les états', 'All states'], allCat: ['Toutes les catégories', 'All categories'], allDate: ['Toutes les dates', 'Any date'], d1: ['24 dernières heures', 'Last 24 hours'], d7: ['7 derniers jours', 'Last 7 days'], d30: ['30 derniers jours', 'Last 30 days'],
  refresh: ['Actualiser', 'Refresh'], count: ['{n} signalement(s), {k} nouveau(x)', '{n} report(s), {k} new'], none: ['Aucun signalement.', 'No report.'],
  by: ['par {p} le {d}', 'by {p} on {d}'], guest: ['un invité', 'a guest'], steps: ['Que faisait le joueur', 'What the player was doing'], details: ['Détails', 'Details'], hide: ['Masquer', 'Hide'],
  photo: ['Capture jointe', 'Attached screenshot'], reply: ['Réponse au joueur (facultative, 1000 caractères)', 'Reply to the player (optional, 1000 characters)'], save: ['Enregistrer', 'Save'], del: ['Supprimer', 'Delete'], sure: ['Confirmer ?', 'Confirm?'],
  saved: ['Enregistré', 'Saved'], err: ['Erreur : {e}', 'Error: {e}'], inMatch: ['en partie', 'in a match'], inMenu: ['dans le menu', 'in the menu'], errors: ['Erreurs de la console ({n})', 'Console errors ({n})'],
  version: ['version', 'version'], screen: ['écran', 'screen'], fps: ['FPS', 'FPS'], ping: ['ping', 'ping'], gfx: ['graphismes', 'graphics'], lang: ['langue', 'language'], history: ['Historique', 'History'], loading: ['chargement…', 'loading…'],
  usage: ['{n} sur {m} places, {b} Mo', '{n} of {m} slots, {b} MB'],
};
const STATUSES = ['new', 'doing', 'fixed', 'refused'], CATS = ['display', 'map', 'game', 'net', 'shop', 'account', 'other'];
const COLORS = { new: '#e0492f', doing: '#f0ae2e', fixed: '#8fb35a', refused: '#8d8a76' };
const CSS = `
#fzadm .fzadm-tab .fzbg-badge{display:inline-block;min-width:20px;margin-left:6px;padding:0 6px;font-size:13px;font-weight:800;line-height:20px;letter-spacing:0;text-align:center;color:#fff;background:#c23a22;border-radius:10px;vertical-align:middle}
#fzadm .fzbg-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzadm .fzbg-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}
#fzadm .fzbg-it{display:grid;gap:6px;padding:10px;border:1px solid rgba(201,185,143,.15);border-left:4px solid var(--c,#8d8a76);background:rgba(255,255,255,.025)}
#fzadm .fzbg-it h4{margin:0;font-size:18px;color:#f4ecd8;overflow-wrap:anywhere}#fzadm .fzbg-it h4 em{font-style:normal;color:var(--c)}
#fzadm .fzbg-it p{margin:0;font-size:16px;overflow-wrap:anywhere;white-space:pre-wrap}#fzadm .fzbg-it small{font-size:13px;color:#8d8a76;overflow-wrap:anywhere}
#fzadm .fzbg-it img{width:100%;max-width:520px;max-height:300px;object-fit:contain;background:#000;border:1px solid rgba(201,185,143,.2)}
#fzadm .fzbg-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}#fzadm .fzbg-row input[type=text]{flex:1 1 220px;width:auto}
#fzadm .fzbg-ctx{padding:6px 8px;font-size:14px;line-height:1.35;color:#bdb59c;background:rgba(0,0,0,.25)}#fzadm .fzbg-ctx pre{margin:4px 0 0;max-height:130px;overflow:auto;font:12px/1.3 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:#d8c9a3}
`;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function create(ctx) {
  const { api, toast, i18n, h } = ctx;
  const li = () => (i18n && i18n.lang === 'fr' ? 0 : 1);
  const L = (k, v) => String((TX[k] || [k])[li()] || (TX[k] || [k])[0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  const fmt = t => new Date(t).toLocaleString(li() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  try { if (!document.getElementById('fzbg-css')) document.head.append(h('style', { id: 'fzbg-css', text: CSS })); } catch { /* cosmetic */ }
  const st = { items: null, total: 0, counts: null, max: 0, bytes: 0, status: '', cat: '', date: '', arm: null, open: new Set(), detail: new Map(), imgs: new Map(), loadedAt: 0 };
  const B = (label, fid, fn, cls) => h('button', { type: 'button', class: cls || 'fzadm-mini', 'data-fid': fid, text: label, onclick: fn });
  const fields = new Map();       // reply fields: made once, reused by every redraw (the same pattern as the live panel and the map notes)
  function field(key, attrs) {
    let inp = fields.get(key); if (inp) return inp;
    inp = h('input', attrs);
    const mark = () => { inp._sel = [inp.selectionStart, inp.selectionEnd]; };
    for (const ev of ['input', 'keyup', 'select', 'click']) inp.addEventListener(ev, mark);
    inp.addEventListener('focus', () => { if (inp._sel) { try { inp.setSelectionRange(inp._sel[0], inp._sel[1]); } catch { /* none */ } } });
    inp.addEventListener('keydown', e => { if (e.key !== 'Tab') e.stopPropagation(); });
    for (const ev of ['keyup', 'keypress']) inp.addEventListener(ev, e => { if (e.key !== 'Tab') e.stopPropagation(); });
    fields.set(key, inp); return inp;
  }
  const since = () => (st.date === 'd1' ? Date.now() - 864e5 : st.date === 'd7' ? Date.now() - 7 * 864e5 : st.date === 'd30' ? Date.now() - 30 * 864e5 : 0);
  /** Only the counters (the badge): one small call, no report is sent. */
  async function count() { const r = await api('GET', '/api/admin/bugs?count=1'); if (r.status === 200 && r.j && r.j.counts) { st.counts = r.j.counts; st.max = r.j.max; st.bytes = r.j.bytes; ctx.render(); } }
  async function load() {
    const q = new URLSearchParams(); if (st.status) q.set('status', st.status); if (st.cat) q.set('cat', st.cat); if (st.date) q.set('since', String(since()));
    const r = await api('GET', '/api/admin/bugs' + (q.toString() ? '?' + q : ''));
    if (r.status === 200) { st.items = r.j.items || []; st.total = r.j.total || 0; st.counts = r.j.counts || st.counts; st.max = r.j.max; st.bytes = r.j.bytes; for (const k of fields.keys()) if (!st.items.some(i => 'reply:' + i.id === k)) fields.delete(k); }
    else if (r.status !== 0) toast(L('err', { e: (r.j && r.j.err) || r.status }), true);
    ctx.render();
  }
  async function img(id) {
    if (st.imgs.has(id)) return st.imgs.get(id);
    const r = await api('GET', '/api/admin/bugs/img?id=' + encodeURIComponent(id));
    if (r.status !== 200 || !r.j || typeof r.j.img !== 'string') return null; st.imgs.set(id, r.j.img); return r.j.img;
  }
  async function detail(id) {
    const r = await api('GET', '/api/admin/bugs/detail?id=' + encodeURIComponent(id));
    if (r.status === 200 && r.j && r.j.item) { st.detail.set(id, r.j.item); ctx.render(); }
  }
  const imgEl = id => { const e = h('img', { alt: L('photo'), loading: 'lazy', 'data-fid': 'bug:img:' + id }); img(id).then(u => { if (u) e.src = u; }); return e; };
  const badge = () => (st.counts ? st.counts.new || 0 : 0);

  function ctxBox(b) {
    const d = st.detail.get(b.id); if (!d) return h('div', { class: 'fzbg-ctx', text: L('loading') });
    const c = d.ctx || {}, mname = c.map ? (() => { try { const k = 'map.' + c.map, v = i18n && i18n.t ? i18n.t(k) : ''; return v && v !== k ? v : c.map; } catch { return c.map; } })() : '';
    const line = [`${L('version')} ${c.rel || '-'}`, c.inMatch ? `${L('inMatch')} ${mname || '-'} · ${c.mode || '-'}` : L('inMenu'), `${L('screen')} ${c.vp ? c.vp.w + '×' + c.vp.h : '-'} (${c.screen || '-'}, ×${c.dpr || '-'})`, `${c.device || '-'} · ${c.browser || '-'}`, `${L('gfx')} ${c.gfx || '-'}`,
      `${L('fps')} ${c.fps == null ? '-' : c.fps}`, `${L('ping')} ${c.ping == null ? '-' : c.ping + ' ms'}`, `${L('lang')} ${c.lang || '-'}`].join(' · ');
    const errs = d.errors || [], hist = (d.history || []).map(x => `${fmt(x.at)} · ${L(x.status)}${x.by ? ' · ' + x.by : ''}${x.reply ? ' · ' + x.reply : ''}`);
    return h('div', { class: 'fzbg-ctx', 'data-fid': 'bug:ctx:' + b.no }, line, errs.length ? h('div', null, L('errors', { n: errs.length }), h('pre', { text: errs.join('\n') })) : null, hist.length ? h('div', null, L('history'), h('pre', { text: hist.join('\n') })) : null);
  }
  function pane() {
    if (!st.items) load();
    const col = h('div', { class: 'fzadm-col' });
    const mk = (fid, label, opts, cur, set) => { const s = h('select', { 'data-fid': fid, 'aria-label': label }, h('option', { value: '', text: label }), ...opts.map(o => h('option', { value: o, text: L(o), ...(cur === o ? { selected: true } : null) }))); s.addEventListener('change', () => { set(s.value); load(); }); return s; };
    const c = st.counts;
    col.append(h('div', { class: 'fzbg-bar' }, mk('bugs:filter-status', L('allSt'), STATUSES, st.status, v => { st.status = v; }), mk('bugs:filter-cat', L('allCat'), CATS, st.cat, v => { st.cat = v; }), mk('bugs:filter-date', L('allDate'), ['d1', 'd7', 'd30'], st.date, v => { st.date = v; }),
      B(L('refresh'), 'bugs:refresh', () => load()), h('span', { class: 'fzadm-hint', 'data-fid': 'bugs:count', text: st.items ? L('count', { n: st.total, k: c ? c.new : 0 }) + (st.max && c ? ' · ' + L('usage', { n: c.new + c.doing + c.fixed + c.refused, m: st.max, b: (st.bytes / 1048576).toFixed(1) }) : '') : '…' })));
    const ul = h('ul', { class: 'fzbg-list', 'data-fid': 'bugs:list' });
    if (st.items && !st.items.length) ul.append(h('li', { class: 'fzadm-hint', text: L('none') }));
    for (const b of st.items || []) {
      const sel = h('select', { 'data-fid': 'bug:status:' + b.no, 'aria-label': 'status' }, ...STATUSES.map(s => h('option', { value: s, text: L(s), ...(b.status === s ? { selected: true } : null) })));
      const rep = field('reply:' + b.id, { type: 'text', maxlength: '1000', value: b.reply || '', placeholder: L('reply'), 'data-fid': 'bug:reply:' + b.no, 'aria-label': L('reply') });
      const saveSt = async () => { const r = await api('PATCH', '/api/admin/bugs', { id: b.id, status: sel.value, reply: rep.value }); if (r.status === 200) { Object.assign(b, r.j.item); st.detail.delete(b.id); toast(L('saved')); await count(); load(); } else toast(L('err', { e: r.j && r.j.err }), true); };
      const open = st.open.has(b.id);
      ul.append(h('li', { class: 'fzbg-it', style: '--c:' + COLORS[b.status], 'data-fid': 'bug:' + b.no },
        h('h4', null, `n°${b.no} · ${L(b.cat)} · `, h('em', { text: L(b.status) })),
        h('p', { text: b.text }), b.steps ? h('p', null, h('b', { text: L('steps') + ' : ' }), b.steps) : null, b.img ? imgEl(b.id) : null,
        h('small', { text: L('by', { p: b.author && b.author.pseudo ? b.author.pseudo : L('guest'), d: fmt(b.at) }) }),
        open ? ctxBox(b) : null,
        h('div', { class: 'fzbg-row' }, sel, rep, B(L('save'), 'bug:save:' + b.no, saveSt),
          B(open ? L('hide') : L('details'), 'bug:more:' + b.no, () => { if (open) st.open.delete(b.id); else { st.open.add(b.id); if (!st.detail.has(b.id)) detail(b.id); } ctx.render(); }),
          B(st.arm === 'del:' + b.id ? L('sure') : L('del'), 'bug:del:' + b.no, async () => { if (st.arm !== 'del:' + b.id) { st.arm = 'del:' + b.id; ctx.render(); return; } st.arm = null; const r = await api('DELETE', '/api/admin/bugs?id=' + encodeURIComponent(b.id)); if (r.status === 200) { await count(); load(); } else toast(L('err', { e: r.j && r.j.err }), true); }))));
    }
    col.append(ul);
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }
  return { pane, load, count, badge, label: () => L('tab') };
}
