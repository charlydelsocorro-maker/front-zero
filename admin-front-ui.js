// FRONT ZÉRO — admin panel, FRONT tab and the exclusive items of an account card (client, admins only; loaded by admin-ui.js on demand).
// FRONT: the season, its countdown, every linked account by season points (banned and excluded ones marked, with why), the podium as it would
// be granted now with each place's rewards, « Exclure du classement » / « Rétablir » (any admin, logged), the exclusions, the hall of fame,
// and on a TEST SERVER only (the server says test: 1) « Clore la saison (test) ». Card: the title shown and the exclusive grants (season,
// place, « à venir »); owners give or take an exclusive item (POST /api/admin/edit; the server refuses anyone else: owner_only).
import './exclusive-data.js?v=rc10.23';

const EX = () => globalThis.FZExclusiveData || null;
const TX = {
  tabFront: ['Front', 'Front'],
  fSeason: ['Saison {n} · fin le {d} · dans {left}', 'Season {n} · ends {d} · in {left}'],
  fCount: ['{n} compte(s) classé(s), {l} lié(s) au front', '{n} ranked account(s), {l} linked to the front'],
  fTest: ['SERVEUR DE TEST', 'TEST SERVER'],
  fClose: ['Clore la saison (test)', 'Close the season (test)'], fCloseDone: ['Saison {s} close : {p}', 'Season {s} closed: {p}'],
  fCloseNote: ['Uniquement sur un serveur de test (FZ_FRONT_TEST_CLOSE, jamais sur Render) : l’horloge du front passe à la fin de la saison, le podium reçoit ses récompenses.', 'Test servers only (FZ_FRONT_TEST_CLOSE, never on Render): the front\'s clock jumps to the season end, the podium gets its rewards.'],
  fPodium: ['Podium si la saison finissait maintenant', 'Podium if the season ended now'],
  fRank: ['Classement (comptes liés)', 'Ranking (linked accounts)'],
  fNone: ['Aucun compte classé pour l’instant.', 'No ranked account yet.'],
  fBanned: ['Banni', 'Banned'], fExcl: ['Exclu', 'Excluded'], fGone: ['Supprimé', 'Deleted'],
  fExclude: ['Exclure', 'Exclude'], fRestore: ['Rétablir', 'Restore'], fReason: ['Motif (facultatif)', 'Reason (optional)'],
  fExcluded: ['{p} retiré du classement', '{p} taken out of the ranking'], fRestored: ['{p} remis dans le classement', '{p} back in the ranking'],
  fExclT: ['Exclus du classement', 'Excluded from the ranking'], fExclBy: ['par {who} le {d}', 'by {who} on {d}'],
  fFame: ['Tableau d’honneur', 'Hall of fame'], fFameNone: ['Aucune saison close.', 'No season closed yet.'],
  fOpen: ['Récompenses en cours de distribution : {s}', 'Rewards being given: {s}'],
  fPts: ['{n} pts', '{n} pts'],
  xTitle: ['Titre affiché', 'Title shown'], xNoTitle: ['aucun', 'none'],
  xGrants: ['Objets exclusifs', 'Exclusive items'], xNone: ['Aucun objet exclusif.', 'No exclusive item.'],
  xSoon: ['à venir', 'coming'], xSeason: ['S{n} · {r}e', 'S{n} · #{r}'],
  xGive: ['Donner', 'Give'], xTake: ['Retirer', 'Take back'], xOwners: ['Seuls les propriétaires donnent ou retirent un objet exclusif.', 'Only owners give or take an exclusive item.'],
  xGiven: ['{x} donné à {p}', '{x} given to {p}'], xTaken: ['{x} retiré à {p}', '{x} taken from {p}'],
  aFront: ['Front', 'Front'],
};

/** deps: { api(method, path, body), toast(text, err), h, L (admin-ui's own text function), lang(), render(), selectAccount(id), fmt(t), fmtDay(t), nf(n), pic(id, size, cls), errText(r), st (admin-ui state) } */
const CSS = `
#fzadm .fzadm-fpod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#fzadm .fzadm-fp{padding:8px 10px;border:1px solid rgba(201,185,143,.2);border-top:3px solid #f2c14e;background:rgba(255,255,255,.03)}
#fzadm .fzadm-fp.r2{border-top-color:#cfd7e0}#fzadm .fzadm-fp.r3{border-top-color:#d99a5b}
#fzadm .fzadm-fp b{display:block;font-size:18px;color:#f4ecd8}#fzadm .fzadm-fp small{color:#8d8a76;font-size:14px}
#fzadm .fzadm-fp ul{margin:6px 0 0;padding-left:18px;font-size:14px;color:#d8c9a3}
#fzadm .fzadm-frows{display:grid;gap:4px}
#fzadm .fzadm-fr{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 10px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.02)}
#fzadm .fzadm-fr.is-out{opacity:.72;border-left:3px solid #ec8068}
#fzadm .fzadm-fr .r{min-width:44px;font-weight:800;color:#f0ae2e;text-align:right}
#fzadm .fzadm-fr .pt{margin-left:auto;font-size:15px;color:#d8c9a3;white-space:nowrap}
#fzadm .fzadm-link{padding:0;font:inherit;font-size:17px;font-weight:700;color:#f4ecd8;background:none;border:0;border-bottom:1px dashed rgba(201,185,143,.4);cursor:pointer}
@media (max-width:860px){#fzadm .fzadm-fpod{grid-template-columns:1fr}#fzadm .fzadm-fr{flex-wrap:wrap}#fzadm .fzadm-fr .pt{margin-left:0}}
`;
export function create(deps) {
  const { api, toast, h, render, nf, fmt, pic, errText, st } = deps;
  try { if (!document.getElementById('fzadm-front-css')) { const s = document.createElement('style'); s.id = 'fzadm-front-css'; s.textContent = CSS; document.head.append(s); } } catch { /* cosmetic */ }
  const li = () => (deps.lang && deps.lang() === 'en' ? 1 : 0);
  const L = (k, p) => { const row = TX[k]; let s = row ? row[li()] || row[0] : deps.L ? deps.L(k, p) : k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; };
  const lang = () => (li() ? 'en' : 'fr');
  let data = null, armed = null, busy = false, reason = '', pick = {};       // pick: the item chosen in a card's « Donner » list, per account (kept across redraws)
  /* [reset-lancement] « Remise à zéro pour le lancement » (admin-launch-ui.js, owners only): without it, no such block */
  let launch = null;
  import('./admin-launch-ui.js?v=rc10.23').then(m => { launch = m.create({ ...deps, reload: () => load() }); if (st.tab === 'front' && data) render(); }).catch(e => console.warn('[admin] launch reset unavailable', e));
  const arm = (key, label, fn, cls) => h('button', { type: 'button', class: (cls || 'fzadm-mini') + (armed === key ? ' is-arm' : ''), 'data-fid': 'admin:front:' + key, disabled: busy || null, text: armed === key ? deps.L('sure') : label,
    onclick: () => { if (armed !== key) { armed = key; render(); setTimeout(() => { if (armed === key) { armed = null; render(); } }, 4000); return; } armed = null; fn(); } });
  const left = ms => { ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? `${d} j ${hh} h` : `${hh} h ${m} min`; };
  const itemText = x => { const X = EX(); if (x.kind === 'ec') return `${nf(x.value)} Éclats`; const n = X ? X.itemName(x.id, lang()) : x.id; return x.pending ? `${n} (${L('xSoon')})` : n; };

  async function load() {
    const r = await api('GET', '/api/admin/front');
    if (r.status !== 200) { data = { err: errText(r) }; } else data = r.j;
    if (st.tab === 'front') render();
  }
  async function act(path, body, okText) {
    busy = true; render();
    const r = await api('POST', path, body);
    busy = false;
    if (r.status !== 200) { toast(errText(r), true); render(); return null; }
    if (okText) toast(okText);
    await load(); return r.j;
  }
  function pane() {
    const col = h('div', { class: 'fzadm-col', 'data-fid': 'admin:front' });
    const bar = h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: data && data.season ? L('fCount', { n: data.total | 0, l: data.linked | 0 }) : '…' }), h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:front:refresh', text: deps.L('refresh'), onclick: () => load() }));
    col.append(bar);
    if (!data) { load(); return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col); }
    if (data.err) { col.append(h('p', { class: 'fzadm-note is-ban', text: data.err })); return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col); }
    const s = data.season || {};
    col.append(h('p', { class: 'fzadm-note is-on', 'data-fid': 'admin:front:season' }, h('b', { text: L('fSeason', { n: s.n, d: fmt(s.end), left: left((s.end || 0) - (s.now || Date.now())) }) }), data.test ? h('i', { class: 'fzadm-tag tg-ban', style: 'margin-left:10px', text: L('fTest') }) : null));
    if (Array.isArray(data.open) && data.open.length) col.append(h('p', { class: 'fzadm-note', text: L('fOpen', { s: data.open.join(', ') }) }));
    if (launch && 'launch' in data) { try { col.append(launch.block(data)); } catch (e) { console.warn('[admin] launch block', e); } }       // [reset-lancement] the owner's launch reset
    // podium preview
    const pod = h('div', { class: 'fzadm-fpod', 'data-fid': 'admin:front:podium' });
    for (const p of data.podium || []) pod.append(h('div', { class: 'fzadm-fp r' + p.r }, h('b', { text: `${p.r}. ${p.pseudo || '?'}` }), h('small', { text: L('fPts', { n: nf(p.pts) }) }), h('ul', null, (p.items || []).map(x => h('li', { text: itemText(x) })))));
    col.append(h('p', { class: 'fzadm-hint', text: L('fPodium') }), (data.podium || []).length ? pod : h('p', { class: 'fzadm-note', text: L('fNone') }));
    if (data.test) col.append(h('div', { class: 'fzadm-bar' }, arm('close', L('fClose'), async () => { const j = await act('/api/admin/front/close', {}, null); if (j) toast(L('fCloseDone', { s: j.closed, p: (j.pod || []).map(x => x.r + '. ' + x.pseudo).join(', ') || '—' })); }, 'fzadm-act is-danger'), h('p', { class: 'fzadm-hint', text: L('fCloseNote') })));
    // the ranking
    const rows = h('div', { class: 'fzadm-frows', 'data-fid': 'admin:front:rows' });
    rows.append(h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: L('fRank') }), h('input', { type: 'text', 'data-fid': 'admin:front:reason', maxlength: '200', placeholder: L('fReason'), value: reason, style: 'flex:1;min-width:160px;min-height:36px;padding:0 10px;font:inherit;font-size:15px;color:#f4ecd8;background:#0d0e0b;border:1px solid rgba(201,185,143,.3)', oninput: e => { reason = e.target.value; } })));
    for (const x of data.rows || []) {
      const tag = x.why === 'banned' ? L('fBanned') : x.why === 'excluded' ? L('fExcl') : x.why === 'gone' ? L('fGone') : null;
      rows.append(h('div', { class: 'fzadm-fr' + (x.why ? ' is-out' : ''), 'data-fid': 'admin:front:row:' + (x.pseudo || x.acct) },
        h('span', { class: 'r', text: x.r ? '#' + x.r : '—' }), pic(x.av, 32, 'fzadm-avr'),
        h('button', { type: 'button', class: 'fzadm-link', text: x.pseudo || x.acct.slice(0, 8) + '…', onclick: () => deps.selectAccount(x.acct) }),
        x.ti ? h('i', { class: 'fzadm-tag tg-adm', text: EX() ? EX().titleName(x.ti, lang(), true) : x.ti }) : null,
        tag ? h('i', { class: 'fzadm-tag tg-ban', text: tag }) : null,
        h('span', { class: 'pt', text: L('fPts', { n: nf(x.pts) }) + ' · ' + (x.side === 'A' ? 'VIGIE' : 'FOURNAISE') }),
        x.why === 'excluded' ? arm('restore:' + x.acct, L('fRestore'), () => act('/api/admin/front/restore', { id: x.acct }, L('fRestored', { p: x.pseudo })))
          : x.why ? null : arm('exclude:' + x.acct, L('fExclude'), () => act('/api/admin/front/exclude', { id: x.acct, ...(reason.trim() ? { reason: reason.trim() } : null) }, L('fExcluded', { p: x.pseudo })))));
    }
    if (!(data.rows || []).length) rows.append(h('p', { class: 'fzadm-hint', text: L('fNone') }));
    col.append(rows);
    if ((data.rx || []).length) col.append(h('p', { class: 'fzadm-hint', text: L('fExclT') }), h('ul', { class: 'fzadm-adj' }, data.rx.map(x => h('li', null, h('b', { text: x.pseudo || x.acct.slice(0, 8) }), h('span', { text: L('fExclBy', { who: x.byPseudo || '?', d: fmt(x.at) }) + (x.reason ? ' — ' + x.reason : '') })))));
    const fame = (data.fame || []).slice().reverse();
    col.append(h('p', { class: 'fzadm-hint', text: L('fFame') }), fame.length ? h('ul', { class: 'fzadm-adj', 'data-fid': 'admin:front:fame' }, fame.map(f => h('li', null, h('b', { text: 'S' + f.n }), h('span', { text: (f.pod || []).map(p => `${p.r}. ${p.pseudo} (${nf(p.pts)})`).join(' · ') || '—' })))) : h('p', { class: 'fzadm-note', text: L('fFameNone') }));
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }

  /** The exclusive block of an account card (a: GET /api/admin/account). owner: the caller is an owner. */
  function cardBlock(a, owner) {
    const X = EX(); if (!X) return null;
    const box = h('div', { class: 'fzadm-note', 'data-fid': 'admin:excl' });
    box.append(h('b', { text: L('xTitle') + ' — ' }), a.title ? X.titleName(a.title, lang()) : L('xNoTitle'), h('br'));
    const list = Array.isArray(a.excl) ? a.excl : [];
    box.append(h('b', { text: L('xGrants') + ' — ' }), list.length ? '' : L('xNone'));
    const field = id => { const k = X.kindOf(id); return k === 'outfit' ? 'cos.out' : k === 'finish' ? 'cos.fin' : k === 'avatar' ? 'avOwned' : 'titles'; };
    const edit = async (id, kind) => { const r = await api('POST', '/api/admin/edit', { id: a.id, ops: [{ kind, field: field(id), value: [id] }] }); if (r.status !== 200) { toast(errText(r), true); return; } toast(L(kind === 'add' ? 'xGiven' : 'xTaken', { x: X.itemName(id, lang()), p: a.pseudo })); deps.selectAccount(a.id); };
    const ul = h('ul', { class: 'fzadm-adj' });
    for (const g of list) ul.append(h('li', { 'data-fid': 'admin:excl:' + g.id }, h('b', { text: X.itemName(g.id, lang()) + (g.pending ? ` (${L('xSoon')})` : '') }),
      h('span', { text: (g.season ? L('xSeason', { n: g.season, r: g.rank || '?' }) + ' · ' : '') + fmt(g.at) }), owner && !g.pending ? arm('take:' + g.id, L('xTake'), () => edit(g.id, 'del')) : null));
    if (list.length) box.append(ul);
    if (owner) {       // what an owner may give: this season's and the last closed season's items, the titles, the exclusive pictures
      const have = new Set(list.map(g => g.id)), n = data && data.season ? data.season.n : 1, ids = [];
      for (const k of [Math.max(1, n - 1), n]) { const s = X.season(k); ids.push(s.outfit.id, s.finish.id, ...s.titles); }
      ids.push(...Object.keys(X.AVATARS));
      const opts = [...new Set(ids)].filter(id => !have.has(id)); if (!opts.includes(pick[a.id])) pick[a.id] = opts[0] || '';
      const sel = h('select', { 'data-fid': 'admin:excl:pick', style: 'min-height:36px;margin-right:8px;font:inherit;font-size:15px;color:#f4ecd8;background:#0d0e0b;border:1px solid rgba(201,185,143,.3)', onchange: e => { pick[a.id] = e.target.value; } }, opts.map(id => h('option', { value: id, text: X.itemName(id, lang()), selected: id === pick[a.id] || null })));
      box.append(h('div', { class: 'fzadm-bar', style: 'margin-top:8px' }, sel, arm('give', L('xGive'), () => { if (pick[a.id]) edit(pick[a.id], 'add'); })));
    } else box.append(h('small', { text: L('xOwners') }));
    return box;
  }
  return { pane, load, cardBlock, TX, get data() { return data; } };
}
