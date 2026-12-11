// FRONT ZÉRO — map inspector, client (loaded by admin-ui.js for the CARTES tab, so only after the server said admin:true). Grants nothing: every note is
// a call to /api/admin/mapnotes, which the server checks (owner or named admin) and stores (mapnotes-server.js).
// CARTES: every map (thumbnail, open notes, INSPECTER), the notes with filters by map and status, their status and reply, ALLER VOIR, and for an owner
// the read key for the developer (« Clé de lecture pour Claude »: shown once, stored hashed on the server, revocable).
// Inspector: the map alone (game.js cfg.inspect: no room, no bot, no damage, no clock), MARCHE (collisions, eye level) or VOL (through walls; F toggles,
// Space / Ctrl up / down, Shift faster; on a phone the stick plus big buttons). A centre crosshair names what it aims at (object, material, distance,
// x y z). « À CORRIGER », « À AJOUTER », « À ENLEVER », « À DÉPLACER »: the view is held, a photo taken, quick tags and a text (its draft survives
// every redraw; typed keys never reach the game), then saved with the camera pose and the aimed point. Notes show as pins coloured by status;
// a pin jumps to its saved view and shows its photo and comment. Escape and the release-mouse key always give the mouse back.
import * as THREE from 'three';
import { MAPS } from './maps.js?v=rc10.23';
// [ambre-admin] maps built but kept out of every player menu until the owner validates them: only this admin inspector lists them.
const ADMIN_ONLY = ['ambre'];
const allMaps = () => MAPS.concat(ADMIN_ONLY.filter(id => !MAPS.some(m => m.id === id)).map(id => ({ id, name: id })));
import { MODES } from './data.js?v=rc10.23';

const TX = {
  tab: ['Cartes', 'Maps'], inspect: ['Inspecter', 'Inspect'], open: ['{n} à traiter', '{n} open'], none: ['aucune note', 'no note'],
  allMaps: ['Toutes les cartes', 'All maps'], allSt: ['Tous les états', 'All states'], todo: ['À faire', 'To do'], doing: ['En cours', 'In progress'], fixed: ['Corrigé', 'Fixed'], refused: ['Refusé', 'Refused'],
  fix: ['À corriger', 'To fix'], add: ['À ajouter', 'To add'], remove: ['À enlever', 'To remove'], move: ['À déplacer', 'To move'],
  collision: ['traverse / collision', 'clip / collision'], float: ['flotte', 'floats'], hole: ['trou / vide', 'hole / gap'], block: ['bloque le passage', 'blocks the way'], texture: ['texture', 'texture'], light: ['lumière', 'light'], empty: ['trop vide', 'too empty'], other: ['autre', 'other'],
  goSee: ['Aller voir', 'Go see'], del: ['Supprimer', 'Delete'], sure: ['Confirmer ?', 'Confirm?'], save: ['Enregistrer', 'Save'], cancel: ['Annuler', 'Cancel'], reply: ['Réponse (facultatif)', 'Reply (optional)'],
  notes: ['{n} note(s)', '{n} note(s)'], refresh: ['Actualiser', 'Refresh'], key: ['Clé de lecture pour Claude', 'Read key for Claude'], keyNew: ['Nouvelle clé', 'New key'], keyRevoke: ['Révoquer la clé', 'Revoke the key'],
  keyShow: ['Copie-la maintenant dans .deploy/mapnotes-key.txt : elle ne sera plus affichée. Lecture seule : notes et photos.', 'Copy it now into .deploy/mapnotes-key.txt: it will not be shown again. Read-only: notes and pictures.'],
  keyOn: ['Clé active depuis le {d}', 'Key active since {d}'], keyOff: ['Aucune clé de lecture', 'No read key'], copy: ['Copier', 'Copy'], copied: ['Copié', 'Copied'],
  walk: ['Marche', 'Walk'], fly: ['Vol', 'Fly'], quit: ['Quitter', 'Leave'], up: ['Monter', 'Up'], down: ['Descendre', 'Down'],
  hint: ['Clic : prendre la souris · ² ou Échap : la rendre · 1 2 3 4 : noter · F : marche / vol · Espace / Ctrl : monter / descendre · Maj : plus vite · E : porte', 'Click: grab the mouse · ` or Escape: free it · 1 2 3 4: note · F: walk / fly · Space / Ctrl: up / down · Shift: faster · E: door'],
  aimNone: ['Rien visé', 'Nothing aimed at'], dist: ['{d} m', '{d} m'], textPh: ['Ce qu’il faut faire (facultatif, 1000 caractères)', 'What should be done (optional, 1000 characters)'], modeLbl: ['Mode concerné', 'Mode'], allModes: ['Tous les modes', 'All modes'],
  saved: ['Note enregistrée', 'Note saved'], err: ['Erreur : {e}', 'Error: {e}'], busy: ['Quitte ton salon d’abord.', 'Leave your room first.'], by: ['par {p} le {d}', 'by {p} on {d}'], photo: ['Photo de la vue', 'View photo'], close: ['Fermer', 'Close'],
  title: ['Inspecteur', 'Inspector'], noteOf: ['Note du {d}', 'Note of {d}'],
};
const KINDS = ['fix', 'add', 'remove', 'move'], TAGS = ['collision', 'float', 'hole', 'block', 'texture', 'light', 'empty', 'other'], STATUSES = ['todo', 'doing', 'fixed', 'refused'];
const COLORS = { todo: '#e0492f', doing: '#f0ae2e', fixed: '#8fb35a', refused: '#8d8a76' };
const PAGE_REL = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const CSS = `
#fzadm .fzmi-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzadm .fzmi-maps{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
#fzadm .fzmi-map{display:grid;gap:6px;padding:6px;border:1px solid rgba(201,185,143,.18);background:rgba(0,0,0,.2)}
#fzadm .fzmi-map img{width:100%;aspect-ratio:16/9;object-fit:cover;background:#1a1c15}
#fzadm .fzmi-map b{font-size:17px;color:#f4ecd8}#fzadm .fzmi-map small{font-size:13px;color:#a5a18a}#fzadm .fzmi-map small.is-open{color:#ff9f86}
#fzadm .fzmi-notes{display:grid;gap:6px;margin:0;padding:0;list-style:none}
#fzadm .fzmi-note{display:grid;grid-template-columns:150px minmax(0,1fr);gap:10px;padding:8px;border:1px solid rgba(201,185,143,.15);border-left:4px solid var(--c,#8d8a76);background:rgba(255,255,255,.025)}
#fzadm .fzmi-note img{width:150px;aspect-ratio:16/9;object-fit:cover;background:#1a1c15}
#fzadm .fzmi-note p{margin:0;font-size:16px;overflow-wrap:anywhere}#fzadm .fzmi-note small{color:#8d8a76;font-size:13px}
#fzadm .fzmi-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}#fzadm .fzmi-row input[type=text]{flex:1 1 200px;width:auto}
#fzadm .fzmi-key{padding:8px 10px;border:1px dashed #f0ae2e;background:rgba(240,174,46,.07)}#fzadm .fzmi-key code{font-size:15px;color:#ffcf7a;user-select:all}
@media (max-width:860px){#fzadm .fzmi-note{grid-template-columns:minmax(0,1fr)}#fzadm .fzmi-note img{width:100%}}
#hud.fz-inspect>:not([data-h="cross"]):not([data-h="msg"]):not([data-h="load"]):not([data-h="pause"]){visibility:hidden!important}
html.fz-inspecting #gx-slots,html.fz-inspecting #gx-hot,html.fz-inspecting #ftc .ftc-b:not([data-id="jump"]):not([data-id="crouch"]){display:none!important}
#fzinsp{position:fixed;inset:0;z-index:40;pointer-events:none;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;color:#d8c9a3}
#fzinsp *{box-sizing:border-box}#fzinsp button,#fzinsp input,#fzinsp select{font:inherit;pointer-events:auto}
#fzinsp .fzi-top{position:absolute;left:max(8px,env(safe-area-inset-left,0px));right:max(8px,env(safe-area-inset-right,0px));top:max(8px,env(safe-area-inset-top,0px));display:flex;flex-wrap:wrap;align-items:center;gap:6px;pointer-events:none}
#fzinsp .fzi-top h3{margin:0 6px 0 0;padding:4px 10px;font-size:18px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#f4ecd8;background:rgba(12,14,10,.82);border-left:3px solid #f0ae2e}
#fzinsp .fzi-b{min-height:44px;min-width:44px;padding:0 14px;font-size:16px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#ece2c6;border:1px solid rgba(201,185,143,.45);background:rgba(12,14,10,.86);cursor:pointer}
#fzinsp .fzi-b:hover,#fzinsp .fzi-b:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzinsp .fzi-b[aria-pressed="true"]{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}#fzinsp .fzi-b.is-red{color:#fff;background:#a8321d;border-color:#c23a22}
#fzinsp .fzi-aim{position:absolute;left:50%;top:calc(50% + 22px);transform:translateX(-50%);max-width:min(560px,92vw);padding:5px 10px;font-size:14px;line-height:1.25;color:#f4ecd8;background:rgba(10,12,8,.72);border:1px solid rgba(201,185,143,.25);text-align:center;white-space:pre-line}
#fzinsp .fzi-dot{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#f0ae2e;box-shadow:0 0 0 2px rgba(0,0,0,.6)}
#fzinsp .fzi-kinds{position:absolute;left:50%;bottom:max(10px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:8px;width:min(760px,96vw)}
#fzinsp .fzi-kinds .fzi-b{flex:1 1 140px;min-height:56px;font-size:18px}
#fzinsp .fzi-k-fix{border-left:5px solid #e0492f!important}#fzinsp .fzi-k-add{border-left:5px solid #8fb35a!important}#fzinsp .fzi-k-remove{border-left:5px solid #c86bd8!important}#fzinsp .fzi-k-move{border-left:5px solid #6fa8dc!important}
#fzinsp .fzi-ud{position:absolute;right:max(10px,env(safe-area-inset-right,0px));bottom:calc(max(10px,env(safe-area-inset-bottom,0px)) + 70px);display:none;flex-direction:column;gap:8px}
#fzinsp .fzi-ud .fzi-b{width:64px;height:64px;padding:0;font-size:13px}
#fzinsp.is-touch .fzi-ud{display:flex}
#fzinsp .fzi-hint{position:absolute;left:50%;top:calc(max(8px,env(safe-area-inset-top,0px)) + 52px);transform:translateX(-50%);max-width:94vw;padding:3px 10px;font-size:13px;color:#bdb59c;background:rgba(10,12,8,.6);text-align:center}
#fzinsp.is-touch .fzi-hint{display:none}
#fzinsp .fzi-pin{position:absolute;left:0;top:0;width:30px;height:30px;margin:-30px 0 0 -15px;border:2px solid #fff;border-radius:50% 50% 50% 0;transform-origin:50% 100%;background:var(--c);box-shadow:0 2px 6px rgba(0,0,0,.6);cursor:pointer;pointer-events:auto;rotate:-45deg}
#fzinsp .fzi-pin span{display:block;rotate:45deg;font-size:12px;font-weight:800;color:#17140a}
#fzinsp .fzi-panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(720px,96vw);max-height:94vh;overflow:auto;display:grid;gap:10px;padding:14px 16px;border:1px solid rgba(201,185,143,.3);border-top:3px solid #f0ae2e;background:rgba(14,16,11,.97);pointer-events:auto}
#fzinsp .fzi-panel h4{margin:0;font-size:22px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#f4ecd8}
#fzinsp .fzi-panel img{width:100%;max-height:34vh;object-fit:contain;background:#000}
#fzinsp .fzi-tags{display:flex;flex-wrap:wrap;gap:6px}#fzinsp .fzi-tags .fzi-b{min-height:40px;font-size:14px}
#fzinsp .fzi-panel input[type=text]{width:100%;min-height:46px;padding:6px 10px;font-size:18px;color:#f4ecd8;border:1px solid rgba(201,185,143,.4);background:rgba(0,0,0,.4)}
#fzinsp .fzi-panel select{min-height:40px;color:#f4ecd8;background:#14170f;border:1px solid rgba(201,185,143,.4)}
#fzinsp .fzi-panel p{margin:0;font-size:15px;color:#bdb59c;overflow-wrap:anywhere}#fzinsp .fzi-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
@media (max-height:460px){#fzinsp .fzi-kinds .fzi-b{min-height:46px;font-size:15px;flex-basis:110px}#fzinsp .fzi-panel{padding:8px 10px;gap:6px}#fzinsp .fzi-panel img{max-height:26vh}#fzinsp .fzi-ud .fzi-b{width:54px;height:54px}#fzinsp .fzi-aim{top:calc(50% + 14px);font-size:12px}}
`;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function create(ctx) {
  const { api, toast, i18n, h } = ctx;
  const li = () => (i18n && i18n.lang === 'fr' ? 0 : 1);
  const L = (k, v) => String((TX[k] || [k])[li()] || (TX[k] || [k])[0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  const fmt = t => new Date(t).toLocaleString(li() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const mapName = id => { try { const k = 'map.' + id, v = i18n && i18n.t ? i18n.t(k) : ''; if (v && v !== k) return v; } catch { /* fallback */ } const m = allMaps().find(x => x.id === id); return m ? m.name : id; };
  try { if (!document.getElementById('fzmi-css')) document.head.append(h('style', { id: 'fzmi-css', text: CSS })); } catch { /* cosmetic */ }
  const game = () => globalThis.FZGame || null;
  const st = { items: null, counts: {}, map: '', status: '', key: null, keyShown: null, arm: null, pendingGoto: null, inspMap: null };
  const imgs = new Map();       // note id -> picture (data URL)
  const B = (label, fid, fn, cls, extra) => h('button', { type: 'button', class: (cls || 'fzlv-b'), 'data-fid': fid, text: label, onclick: fn, ...(extra || null) });

  /* the same field pattern as the live panel: made once, reused by every redraw (draft, focus, caret); keys stay in it */
  const fields = new Map();
  function field(key, attrs, keys) {
    let inp = fields.get(key); if (inp) return inp;
    inp = h('input', attrs);
    const mark = () => { inp._sel = [inp.selectionStart, inp.selectionEnd]; };
    for (const ev of ['input', 'keyup', 'select', 'click']) inp.addEventListener(ev, mark);
    inp.addEventListener('focus', () => { if (inp._sel) { try { inp.setSelectionRange(inp._sel[0], inp._sel[1]); } catch { /* none */ } } });
    inp.addEventListener('keydown', e => { if (e.key === 'Tab') return; e.stopPropagation(); if (keys && keys.enter && e.key === 'Enter') { e.preventDefault(); keys.enter(); } else if (keys && keys.escape && e.key === 'Escape') { e.preventDefault(); keys.escape(); } });
    for (const ev of ['keyup', 'keypress']) inp.addEventListener(ev, e => { if (e.key !== 'Tab') e.stopPropagation(); });
    fields.set(key, inp); return inp;
  }
  const dropField = k => { const f = fields.get(k); fields.delete(k); if (f && f.isConnected) f.remove(); };

  /* ---------- server ---------- */
  async function load() {
    const q = new URLSearchParams(); if (st.map) q.set('map', st.map); if (st.status) q.set('status', st.status);
    const r = await api('GET', '/api/admin/mapnotes' + (q.toString() ? '?' + q : ''));
    if (r.status === 200) { st.items = r.j.items || []; st.counts = r.j.counts || {}; } else if (r.status !== 0) toast(L('err', { e: (r.j && r.j.err) || r.status }), true);
    const k = await api('GET', '/api/admin/mapnotes/key'); if (k.status === 200) st.key = k.j;
    ctx.render(); if (st.inspMap) drawPins(true);
  }
  async function img(id) {
    if (imgs.has(id)) return imgs.get(id);
    const r = await api('GET', '/api/admin/mapnotes/img?id=' + encodeURIComponent(id));       // a data URL in JSON: the session stays inside the account module
    if (r.status !== 200 || !r.j || typeof r.j.img !== 'string') return null; imgs.set(id, r.j.img); return r.j.img;
  }
  const imgEl = (id, cls) => { const e = h('img', { alt: L('photo'), class: cls || '', loading: 'lazy' }); img(id).then(u => { if (u) e.src = u; }); return e; };

  /* ---------- CARTES tab ---------- */
  function pane() {
    if (!st.items) load();
    const col = h('div', { class: 'fzadm-col' });
    const selMap = h('select', { 'data-fid': 'maps:filter-map', 'aria-label': L('allMaps') }, h('option', { value: '', text: L('allMaps') }), ...allMaps().map(m => h('option', { value: m.id, text: mapName(m.id), ...(st.map === m.id ? { selected: true } : null) })));
    selMap.addEventListener('change', () => { st.map = selMap.value; load(); });
    const selSt = h('select', { 'data-fid': 'maps:filter-status', 'aria-label': L('allSt') }, h('option', { value: '', text: L('allSt') }), ...STATUSES.map(s => h('option', { value: s, text: L(s), ...(st.status === s ? { selected: true } : null) })));
    selSt.addEventListener('change', () => { st.status = selSt.value; load(); });
    col.append(h('div', { class: 'fzmi-bar' }, selMap, selSt, B(L('refresh'), 'maps:refresh', () => load(), 'fzadm-mini'), h('span', { class: 'fzadm-hint', text: st.items ? L('notes', { n: st.items.length }) : '…' })));
    if (st.key && st.key.owner) {       // owners only: the developer's read key
      const box = h('div', { class: 'fzmi-key', 'data-fid': 'maps:key' }, h('b', { text: L('key') + ' — ' }), h('span', { text: st.key.set ? L('keyOn', { d: fmt(st.key.at) }) : L('keyOff') }), ' ',
        B(L('keyNew'), 'maps:key-new', async () => { const r = await api('POST', '/api/admin/mapnotes/key', { op: 'new' }); if (r.status === 200) { st.keyShown = r.j.key; await load(); } else toast(L('err', { e: r.j && r.j.err }), true); }, 'fzadm-mini'),
        st.key.set ? B(st.arm === 'revoke' ? L('sure') : L('keyRevoke'), 'maps:key-revoke', async () => { if (st.arm !== 'revoke') { st.arm = 'revoke'; ctx.render(); return; } st.arm = null; st.keyShown = null; await api('POST', '/api/admin/mapnotes/key', { op: 'revoke' }); load(); }, 'fzadm-mini') : null);
      if (st.keyShown) box.append(h('p', { class: 'fzadm-hint', text: L('keyShow') }), h('div', { class: 'fzmi-row' }, h('code', { 'data-fid': 'maps:key-value', text: st.keyShown }), B(L('copy'), 'maps:key-copy', () => { try { navigator.clipboard.writeText(st.keyShown); toast(L('copied')); } catch { /* select it */ } }, 'fzadm-mini')));
      col.append(box);
    }
    const grid = h('div', { class: 'fzmi-maps' });
    for (const m of allMaps()) {
      const c = st.counts[m.id] || {}, open = (c.todo || 0) + (c.doing || 0), pic = h('img', { src: 'map-shots/' + m.id + '.webp', alt: '', loading: 'lazy' });
      pic.addEventListener('error', () => { pic.style.visibility = 'hidden'; });
      grid.append(h('div', { class: 'fzmi-map', 'data-fid': 'maps:map:' + m.id }, pic, h('b', { text: mapName(m.id) }), h('small', { class: open ? 'is-open' : '', text: open ? L('open', { n: open }) : L('none') }),
        B(L('inspect'), 'maps:inspect:' + m.id, () => inspect(m.id, null), 'fzlv-b is-pri')));
    }
    col.append(grid);
    const ul = h('ul', { class: 'fzmi-notes' });
    for (const n of st.items || []) {
      const sel = h('select', { 'data-fid': 'note:status:' + n.id, 'aria-label': 'status' }, ...STATUSES.map(s => h('option', { value: s, text: L(s), ...(n.status === s ? { selected: true } : null) })));
      const rep = field('reply:' + n.id, { type: 'text', maxlength: '1000', value: n.reply || '', placeholder: L('reply'), 'data-fid': 'note:reply:' + n.id, 'aria-label': L('reply') });
      const saveSt = async () => { const r = await api('PATCH', '/api/admin/mapnotes', { id: n.id, status: sel.value, reply: rep.value }); if (r.status === 200) { Object.assign(n, r.j.note); toast(L('saved')); load(); } else toast(L('err', { e: r.j && r.j.err }), true); };
      ul.append(h('li', { class: 'fzmi-note', style: '--c:' + COLORS[n.status], 'data-fid': 'note:' + n.id }, n.img ? imgEl(n.id) : h('span'),
        h('div', { class: 'fzmi-text' }, h('p', null, h('b', { text: `${L(n.kind)} · ${mapName(n.map)}` }), n.tags.length ? ' — ' + n.tags.map(t => L(t)).join(', ') : ''), n.text ? h('p', { text: n.text }) : null,
          h('small', { text: L('by', { p: (n.author && n.author.pseudo) || '?', d: fmt(n.at) }) + (n.aim && n.aim.obj ? ' · ' + n.aim.obj : '') }),
          h('div', { class: 'fzmi-row' }, sel, rep, B(L('save'), 'note:save:' + n.id, saveSt, 'fzadm-mini'), B(L('goSee'), 'note:goto:' + n.id, () => inspect(n.map, n), 'fzlv-b is-pri'),
            B(st.arm === 'del:' + n.id ? L('sure') : L('del'), 'note:del:' + n.id, async () => { if (st.arm !== 'del:' + n.id) { st.arm = 'del:' + n.id; ctx.render(); return; } st.arm = null; const r = await api('DELETE', '/api/admin/mapnotes?id=' + encodeURIComponent(n.id)); if (r.status === 200) load(); else toast(L('err', { e: r.j && r.j.err }), true); }, 'fzadm-mini')))));
    }
    col.append(ul);
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }

  /* ---------- the inspector ---------- */
  let ov = null, raf = 0, aimT = 0, offs = [], ray = null;
  const touch = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 940;
  function inspect(mapId, note) {
    const g = game(), net = ctx.net;
    if (!g) return;
    if (net && net.room) { toast(L('busy'), true); return; }
    st.inspMap = mapId; st.pendingGoto = note || null;
    ctx.close();
    for (const f of offs) { try { f(); } catch { /* gone */ } } offs = [];
    offs.push(g.on('matchStart', () => { if (!g.inspector || !g.inspector.on) return; showOverlay(); if (st.pendingGoto) { const n = st.pendingGoto; st.pendingGoto = null; g.inspector.goTo(n.pose); showNote(n); } }));
    offs.push(g.on('quit', () => endInspect()), g.on('matchEnd', () => endInspect()), g.on('fatal', () => endInspect()), g.on('inspectEsc', () => { try { const b = ov && ov.querySelector('[data-fid="insp:fly"]'); if (b) b.focus(); } catch { /* gone */ } }));
    // [insp-keys] Owner (2/12/2026): 1 2 3 4 (the row above AZERTY, or the keypad) open À CORRIGER / À AJOUTER / À ENLEVER / À DÉPLACER at once,
    // mouse grabbed or not; the form then gives the mouse back. Capture phase, so the game never reads them as weapon keys; ignored while a form or note is open or a field has focus.
    const onKey = e => {
      if (!ov || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code || ''); if (!m) return;
      e.preventDefault(); e.stopPropagation();
      if (!ov.querySelector('.fzi-panel')) openForm(KINDS[+m[1] - 1]);
    };
    addEventListener('keydown', onKey, true); offs.push(() => removeEventListener('keydown', onKey, true));
    g.startMatch({ mode: 'ffa', map: mapId, online: false, bots: 0, difficulty: 'normal', inspect: true });
  }
  function endInspect() {
    if (!st.inspMap) return;
    st.inspMap = null; cancelAnimationFrame(raf); raf = 0; for (const f of offs) { try { f(); } catch { /* gone */ } } offs = [];
    dropField('insp:text'); if (ov) { ov.remove(); ov = null; }
    document.documentElement.classList.remove('fz-inspecting'); const hud = document.getElementById('hud'); if (hud) hud.classList.remove('fz-inspect');
    setTimeout(() => { ctx.open('maps'); load(); }, 0);
  }
  function showOverlay() {
    if (ov) ov.remove();
    document.documentElement.classList.add('fz-inspecting'); const hud = document.getElementById('hud'); if (hud) hud.classList.add('fz-inspect');
    ov = h('div', { id: 'fzinsp', class: touch() ? 'is-touch' : '', 'data-fid': 'insp:overlay' });
    const g = game(), I = g.inspector;
    const flyB = B(I.fly ? L('fly') : L('walk'), 'insp:fly', () => { I.setFly(!I.fly); syncTop(); }, 'fzi-b', { 'aria-pressed': I.fly ? 'true' : 'false' });
    const syncTop = () => { flyB.textContent = I.fly ? L('fly') : L('walk'); flyB.setAttribute('aria-pressed', I.fly ? 'true' : 'false'); };
    ov._syncTop = syncTop;
    ov.append(h('div', { class: 'fzi-top' }, h('h3', { text: L('title') + ' · ' + mapName(st.inspMap) }), flyB, B(L('quit'), 'insp:quit', () => g.quit(), 'fzi-b is-red')),
      h('div', { class: 'fzi-hint', text: L('hint') }), h('div', { class: 'fzi-dot' }), h('div', { class: 'fzi-aim', 'data-fid': 'insp:aim', text: L('aimNone') }), h('div', { class: 'fzi-pins' }));
    const kinds = h('div', { class: 'fzi-kinds' });
    KINDS.forEach((k, i) => kinds.append(B((touch() ? '' : (i + 1) + ' · ') + L(k), 'insp:kind:' + k, () => openForm(k), 'fzi-b fzi-k-' + k)));       // [insp-keys] the key number on a keyboard
    const hold = (fid, label, name) => { const b = B(label, fid, null, 'fzi-b'); const set = on => { try { g.input.set(name, on); } catch { /* none */ } }; b.addEventListener('pointerdown', e => { e.preventDefault(); set(true); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => set(false)); return b; };
    ov.append(kinds, h('div', { class: 'fzi-ud' }, hold('insp:up', L('up'), 'jump'), hold('insp:down', L('down'), 'crouch')));
    document.body.append(ov);
    loop();
  }
  /* what the centre aims at: the nearest visible mesh of the map (6 times a second) */
  function aim() {
    const g = game(); if (!g || !g.inspector || !g.inspector.on) return null;
    const I = g.internals, cam = I.camera; ray = ray || new THREE.Raycaster(); ray.far = 400;
    ray.setFromCamera({ x: 0, y: 0 }, cam);
    const hits = ray.intersectObjects(I.scene.children, true);
    for (const x of hits) {
      const o = x.object; if (!o.isMesh || !o.visible || (I.vm && I.vm.group && isChild(o, I.vm.group))) continue;
      let ok = true; for (let p = o; p; p = p.parent) if (p.visible === false) { ok = false; break; } if (!ok) continue;
      let name = ''; for (let p = o; p && !name; p = p.parent) if (p.name && p.type !== 'Scene') name = p.name;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const n = x.face ? x.face.normal.clone().transformDirection(o.matrixWorld) : null;
      return { obj: (name || o.geometry && o.geometry.type || 'mesh') + (o.userData && o.userData.kind ? ' (' + o.userData.kind + ')' : ''), kind: o.geometry ? o.geometry.type.replace(/Geometry$/, '') : '', mat: mat ? (mat.name || mat.type) + (mat.color ? ' #' + mat.color.getHexString() : '') : '', dist: x.distance, x: x.point.x, y: x.point.y, z: x.point.z, nx: n ? n.x : undefined, ny: n ? n.y : undefined, nz: n ? n.z : undefined };
    }
    return null;
  }
  const isChild = (o, g) => { for (let p = o; p; p = p.parent) if (p === g) return true; return false; };
  let lastAim = null;
  const pinEls = new Map(), v3 = new THREE.Vector3();
  function drawPins(rebuild) {
    if (!ov) return; const box = ov.querySelector('.fzi-pins'); if (!box) return;
    if (rebuild) { box.textContent = ''; pinEls.clear(); }
    for (const n of (st.items || []).filter(x => x.map === st.inspMap)) {
      if (pinEls.has(n.id)) continue;
      const p = h('button', { type: 'button', class: 'fzi-pin', style: '--c:' + COLORS[n.status], title: L(n.kind) + ' · ' + L(n.status), 'aria-label': L(n.kind) + ' · ' + L(n.status), 'data-fid': 'insp:pin:' + n.id }, h('span', { text: L(n.kind)[0] }));
      p.addEventListener('click', () => { const g = game(); if (g && g.inspector) g.inspector.goTo(n.pose); showNote(n); });
      box.append(p); pinEls.set(n.id, { el: p, n });
    }
  }
  function loop() {
    cancelAnimationFrame(raf);
    const step = t => {
      raf = requestAnimationFrame(step);
      const g = game(); if (!ov || !g || !g.inspector || !g.inspector.on) return;
      if (!g.inspector.frozen && t - aimT > 160) { aimT = t; lastAim = aim(); const el = ov.querySelector('[data-fid="insp:aim"]'); if (el) el.textContent = lastAim ? `${lastAim.obj} · ${lastAim.kind}\n${lastAim.mat}\n${L('dist', { d: lastAim.dist.toFixed(1) })} · x ${lastAim.x.toFixed(2)}  y ${lastAim.y.toFixed(2)}  z ${lastAim.z.toFixed(2)}` : L('aimNone'); if (ov._syncTop) ov._syncTop(); }
      const cam = g.internals.camera, W = innerWidth, H = innerHeight;
      for (const { el, n } of pinEls.values()) {
        const a = n.aim || n.pose; v3.set(a.x, a.y + (n.aim ? 0.05 : 0), a.z).project(cam);
        const vis = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
        el.style.display = vis ? '' : 'none'; if (vis) el.style.transform = `translate(${Math.round((v3.x * 0.5 + 0.5) * W)}px,${Math.round((-v3.y * 0.5 + 0.5) * H)}px)`;
      }
    };
    raf = requestAnimationFrame(step); drawPins(true);
  }
  function panel(content) {
    let p = ov.querySelector('.fzi-panel'); if (p) p.remove();
    p = h('div', { class: 'fzi-panel', role: 'dialog', 'aria-modal': 'true' }, ...content); ov.append(p);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* none */ }
    return p;
  }
  function closePanel() { const p = ov && ov.querySelector('.fzi-panel'); if (p) p.remove(); const g = game(); if (g && g.inspector) g.inspector.freeze(false); }
  function showNote(n) {
    if (!ov) return;
    panel([h('h4', { text: `${L(n.kind)} · ${L(n.status)}` }), n.img ? imgEl(n.id) : null, h('p', { text: (n.tags || []).map(t => L(t)).join(', ') }), n.text ? h('p', { style: 'color:#f4ecd8;font-size:18px', text: n.text }) : null,
      n.reply ? h('p', { text: '↳ ' + n.reply }) : null, h('p', { text: L('by', { p: (n.author && n.author.pseudo) || '?', d: fmt(n.at) }) }), h('div', { class: 'fzi-row' }, B(L('close'), 'insp:note-close', closePanel, 'fzi-b'))]);
  }
  function openForm(kind) {
    const g = game(); if (!g || !g.inspector) return;
    const I = g.inspector, shot = (() => { try { return I.capture(1280); } catch { return null; } })(), pose = I.pose(), aimed = lastAim;
    I.freeze(true);
    const tags = new Set();
    const tagBox = h('div', { class: 'fzi-tags' });
    for (const t of TAGS) { const b = B(L(t), 'insp:tag:' + t, () => { if (tags.has(t)) tags.delete(t); else tags.add(t); b.setAttribute('aria-pressed', tags.has(t) ? 'true' : 'false'); }, 'fzi-b', { 'aria-pressed': 'false' }); tagBox.append(b); }
    const mode = h('select', { 'data-fid': 'insp:mode', 'aria-label': L('modeLbl') }, h('option', { value: 'all', text: L('allModes') }), ...MODES.map(m => h('option', { value: m.id, text: m.name || m.id })));
    const close = () => { dropField('insp:text'); closePanel(); };
    const text = field('insp:text', { type: 'text', maxlength: '1000', placeholder: L('textPh'), 'data-fid': 'insp:text', 'aria-label': L('textPh') }, { enter: () => save(), escape: close });
    async function save() {
      const body = { map: st.inspMap, mode: mode.value, rel: PAGE_REL || 'dev', kind, tags: [...tags], text: text.value, pose, ...(aimed ? { aim: aimed } : null), vp: { w: innerWidth, h: innerHeight }, device: matchMedia('(pointer: coarse)').matches ? (Math.min(innerWidth, innerHeight) < 600 ? 'phone' : 'tablet') : 'desktop', img: shot };
      if (aimed && aimed.nx === undefined) { delete body.aim.nx; delete body.aim.ny; delete body.aim.nz; }
      const r = await api('POST', '/api/admin/mapnotes', body);
      if (r.status === 201) { toast(L('saved')); (st.items || (st.items = [])).unshift(r.j.note); drawPins(false); close(); grabBack(); flash(L('saved')); load(); }
      else flash(L('err', { e: (r.j && (r.j.path || r.j.err)) || r.status }));
    }
    const p = panel([h('h4', { text: L(kind) }), shot ? h('img', { src: shot, alt: L('photo') }) : null, h('p', { text: aimed ? `${aimed.obj} · ${aimed.mat} · ${aimed.dist.toFixed(1)} m` : L('aimNone') }), tagBox,
      h('div', { class: 'fzi-row' }, h('span', { text: L('modeLbl') }), mode), text, h('div', { class: 'fzi-row' }, B(L('save'), 'insp:save', save, 'fzi-b is-red'), B(L('cancel'), 'insp:cancel', () => { close(); grabBack(); }, 'fzi-b'))]);
    p.dataset.fid = 'insp:form';
    setTimeout(() => { try { text.focus(); } catch { /* gone */ } }, 0);
  }
  // [insp-mouse] Saved or cancelled with a click (or Enter): take the mouse back so the view turns again at once (owner, 2/12). Escape keeps it free.
  function grabBack() { if (touch()) return; try { const g = game(); if (g && g.inspector && g.inspector.grab) g.inspector.grab(); } catch { /* the next click on the map grabs it */ } }
  function flash(t) { try { const g = game(); g.hud.message(t, { kind: 'info', dur: 2 }); } catch { /* none */ } }
  return { pane, inspect, load, get inspecting() { return st.inspMap; }, destroy() { endInspect(); } };
}
