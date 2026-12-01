// FRONT ZÉRO — ADMIN › STATS (client, admins only; loaded on demand by admin-ui.js). Reads GET /api/admin/stats?days=7|30|90 (stats-server.js) and
// draws it: activity (players per day, accounts and guests; matches per day; average length; matches per player per day), retention (D1 / D7 / D30
// of the new players by first-seen day), economy (credits per player per day and per match by mode, share of each payout line, time to the first
// purchase, credits spent versus earned, leaver rate, purchases by rarity) and money (Éclats bought, FRONT+ once it exists).
// Charts are plain SVG and HTML drawn here (no library), sized to the panel, readable from 390 px wide; every chart has its numbers in a table.
// Colours: a categorical set validated for colour-blind separation on this dark surface (accounts / guests; the payout lines), one hue per entity.
const TX = {
  p7: ['7 jours', '7 days'], p30: ['30 jours', '30 days'], p90: ['90 jours', '90 days'], refresh: ['Actualiser', 'Refresh'], range: ['Du {a} au {b} (heure de Paris)', 'From {a} to {b} (Paris time)'],
  empty: ['Pas encore de données sur cette période : les pages envoient leurs statistiques à la fin de chaque partie (nouvelle version de la page).', 'No data for this period yet: pages send their statistics at the end of each match (new page version).'],
  act: ['Activité', 'Activity'], players: ['Joueurs', 'Players'], matches: ['Parties', 'Matches'], avgDur: ['Durée moyenne', 'Average length'], perPlayer: ['Parties / joueur / jour', 'Matches / player / day'],
  acc: ['Comptes', 'Accounts'], guests: ['Invités', 'Guests'], playersDay: ['Joueurs par jour', 'Players per day'], matchesDay: ['Parties terminées par jour', 'Finished matches per day'], online: ['en ligne {a} · solo {b}', 'online {a} · solo {b}'],
  ret: ['Rétention des nouveaux joueurs', 'New player retention'], retDef: ['Un nouveau joueur compte pour D1, D7, D30 s’il est revenu au moins 1, 7 ou 30 jours après sa première visite (comptes, invités en ligne et joueurs vus par les statistiques).', 'A new player counts for D1, D7, D30 if they came back at least 1, 7 or 30 days after their first visit (accounts, online guests and players seen by the statistics).'],
  cohort: ['Première visite', 'First visit'], dash: ['— : pas encore (cohorte trop récente pour ce délai)', '—: not yet (cohort too recent for that delay)'], newN: ['Nouveaux', 'New'], notYet: ['pas encore', 'not yet'], ofN: ['sur {n}', 'of {n}'],
  eco: ['Économie', 'Economy'], crPD: ['Crédits / joueur / jour', 'Credits / player / day'], crPM: ['Crédits / partie', 'Credits / match'], leave: ['Abandons', 'Leavers'], spentEarned: ['Dépensés / gagnés', 'Spent / earned'],
  leaveD: ['{l} parties quittées avant la fin sur {t}', '{l} matches left before the end out of {t}'], byMode: ['Crédits moyens par partie, par mode', 'Average credits per match, by mode'], nM: ['{n} partie(s)', '{n} match(es)'],
  parts: ['Part de chaque ligne du gain', 'Share of each payout line'], soloCut: ['Retenue solo (×0,5) : {v} crédits', 'Solo rate (×0.5): {v} credits'], boosted: ['Parties boostées (recrues) : {n}', 'Boosted matches (recruits): {n}'],
  part: ['Participation', 'Participation'], win: ['Victoire ou égalité', 'Victory or draw'], perf: ['Performance', 'Performance'], streak: ['Série', 'Streak'], first: ['1re victoire du jour', 'First win of the day'], boost: ['Recrue ×2', 'Recruit ×2'],
  flow: ['Crédits gagnés et dépensés par jour', 'Credits earned and spent per day'], earned: ['Gagnés', 'Earned'], spent: ['Dépensés', 'Spent'],
  firstBuy: ['Premier achat des nouveaux joueurs', 'First purchase of new players'], newP: ['Nouveaux joueurs', 'New players'], buyers: ['Ont acheté', 'Bought'], medH: ['Délai médian', 'Median delay'], medM: ['Parties avant', 'Matches before'],
  rarity: ['Achats par rareté', 'Purchases by rarity'], kinds: ['Achats par type', 'Purchases by kind'], buys: ['{n} achat(s) · {c} crédits · {e} Éclats dépensés', '{n} purchase(s) · {c} credits · {e} Éclats spent'],
  money: ['Argent', 'Money'], ecBought: ['Éclats achetés', 'Éclats bought'], buysN: ['Achats', 'Purchases'], amount: ['Montant', 'Amount'], testN: ['dont {n} en mode test', '{n} in test mode'], ecDay: ['Éclats achetés par jour', 'Éclats bought per day'],
  plus: ['FRONT+', 'FRONT+'], plusNone: ['Pas encore en service : rien à compter.', 'Not live yet: nothing to count.'], plusN: ['{n} activation(s)', '{n} activation(s)'],
  table: ['Voir les chiffres', 'Show the numbers'], day: ['Jour', 'Day'], h: ['{v} h', '{v} h'], none: ['—', '—'],
  common: ['commun', 'common'], uncommon: ['peu commun', 'uncommon'], rare: ['rare', 'rare'], epic: ['épique', 'epic'], legendary: ['légendaire', 'legendary'], prestige: ['prestige', 'prestige'], front: ['front', 'front'], 'none ': ['sans rareté', 'no rarity'],
  k_weapon: ['armes', 'weapons'], k_outfit: ['tenues', 'outfits'], k_special: ['tenues spéciales', 'special outfits'], k_finish: ['finitions', 'finishes'], k_gear: ['équipements', 'gear'], k_att: ['accessoires', 'attachments'], k_av: ['photos', 'pictures'], k_pass: ['passe', 'pass'], k_plus: ['FRONT+', 'FRONT+'], k_other: ['autres', 'other'],
  err: ['Refusé : {e}', 'Refused: {e}'],
};
// validated categorical set (dataviz validate_palette.js, dark surface #15170f: lightness band, chroma, CVD ΔE >= 8, contrast all PASS)
const C = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9'];
const PART_C = { part: C[0], win: C[1], perf: C[2], streak: C[3], first: C[4], boost: C[5] };       // a draw counts with the victory line: one hue per entity
const CSS = `
#fzadm .fzst{display:grid;gap:14px}
#fzadm .fzst-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzadm .fzst-bar button{min-height:40px;padding:0 14px;font-size:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none;color:#d8c9a3}
#fzadm .fzst-bar button[aria-pressed="true"]{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzst-sec{display:grid;gap:10px;padding:12px 14px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.02)}
#fzadm .fzst-sec>h4{margin:0;font-size:18px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f4ecd8}
#fzadm .fzst-sec p{margin:0;font-size:15px;line-height:1.35;color:#a5a18a}
#fzadm .fzst-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#fzadm .fzst-tile{padding:8px 10px;border:1px solid rgba(201,185,143,.12);background:rgba(0,0,0,.18)}
#fzadm .fzst-tile b{display:block;font-size:28px;font-weight:800;line-height:1.1;color:#f4ecd8}
#fzadm .fzst-tile span{display:block;font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8d8a76}
#fzadm .fzst-tile small{display:block;font-size:14px;color:#a5a18a}
#fzadm .fzst-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:12px}
#fzadm .fzst-chart{display:grid;gap:4px;min-width:0;align-content:start}
#fzadm .fzst-chart h5{margin:0;font-size:15px;font-weight:700;letter-spacing:.06em;color:#d8c9a3}
#fzadm .fzst-chart svg{display:block;width:100%;height:auto;overflow:visible}
#fzadm .fzst-chart svg text{font-family:inherit;font-size:12px;fill:#8d8a76}
#fzadm .fzst-chart svg .v{fill:#d8c9a3}
#fzadm .fzst-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;padding:0;list-style:none;font-size:14px;color:#d8c9a3}
#fzadm .fzst-legend i{display:inline-block;width:12px;height:12px;margin-right:6px;border-radius:2px;vertical-align:-1px}
#fzadm .fzst-hb{display:grid;gap:6px}
#fzadm .fzst-hb>div{display:grid;grid-template-columns:minmax(80px,30%) 1fr auto;align-items:center;gap:8px;font-size:15px;color:#d8c9a3}
#fzadm .fzst-hb .t{height:14px;background:rgba(255,255,255,.04)}
#fzadm .fzst-hb .t i{display:block;height:100%;border-radius:0 2px 2px 0}
#fzadm .fzst-hb b{font-weight:700;color:#f4ecd8;white-space:nowrap}
#fzadm .fzst-stack{display:flex;gap:2px;height:22px}
#fzadm .fzst-stack i{display:block;height:100%}
#fzadm .fzst-stack i:first-child{border-radius:2px 0 0 2px}#fzadm .fzst-stack i:last-child{border-radius:0 2px 2px 0}
#fzadm .fzst details summary{cursor:pointer;font-size:14px;color:#bdb59c}
#fzadm .fzst-tbl{overflow:auto;max-height:340px}
#fzadm .fzst table{border-collapse:collapse;width:100%;font-size:14px;color:#d8c9a3}
#fzadm .fzst th,#fzadm .fzst td{padding:4px 8px;border-bottom:1px solid rgba(201,185,143,.1);text-align:right;white-space:nowrap}
#fzadm .fzst th:first-child,#fzadm .fzst td:first-child{text-align:left}
#fzadm .fzst th{position:sticky;top:0;background:#16180f;color:#8d8a76;font-weight:700;letter-spacing:.06em;text-transform:uppercase;font-size:12px}
`;

export function create(ctx) {
  const { api, toast, i18n, h } = ctx;
  const li = () => (i18n && i18n.lang === 'fr' ? 0 : 1);
  const L = (k, v) => String((TX[k] || [k])[li()] || (TX[k] || [k])[0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  const nf = n => (Number.isFinite(n) ? Math.round(n).toLocaleString(li() ? 'en-GB' : 'fr-FR') : '—');
  const pct = v => (v === null || v === undefined ? '—' : String(v).replace('.', li() ? '.' : ',') + ' %');
  const dShort = k => `${k.slice(8, 10)}/${k.slice(5, 7)}`;
  const dLong = k => new Date(k + 'T12:00:00Z').toLocaleDateString(li() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' });
  const dur = s => (s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s | 0} s`);
  const modeName = m => (ctx.modeName ? ctx.modeName(m) : m);
  try { if (!document.getElementById('fzst-css')) document.head.append(h('style', { id: 'fzst-css', text: CSS })); } catch { /* cosmetic */ }
  const st = { days: 7, data: null, busy: false };
  const B = (label, fid, fn, extra) => h('button', { type: 'button', 'data-fid': fid, text: label, onclick: fn, ...(extra || null) });

  async function load() {
    if (st.busy) return; st.busy = true;
    const r = await api('GET', '/api/admin/stats?days=' + st.days); st.busy = false;
    if (r.status === 200) st.data = r.j; else if (r.status && r.status !== 429) toast(L('err', { e: (r.j && r.j.err) || r.status }), true);
    ctx.render();
  }

  /* ---------- SVG ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const S = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) e.setAttribute(k, String(v)); for (const k of kids) if (k) e.append(k); return e; };
  const width = () => { const box = document.querySelector('#fzadm .fzadm-body'); const w = box ? box.clientWidth : innerWidth; return w < 700 ? Math.max(260, w - 56) : Math.min(560, Math.max(320, (w - 90) / 2)); };
  const niceMax = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  /** Vertical bars by day; series stacked (2 px gaps). rows: [{d, ...}] series: [{key, label, color}] */
  function barChart(rows, series, fid, fmt) {
    const W = width(), H = 170, pl = 40, pr = 6, pt = 10, pb = 22, iw = W - pl - pr, ih = H - pt - pb, n = rows.length;
    const tot = r => series.reduce((s, x) => s + (r[x.key] || 0), 0), max = niceMax(Math.max(...rows.map(tot), 0));
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': series.map(x => x.label).join(', '), 'data-fid': fid });
    for (const f of [0, 0.5, 1]) { const y = pt + ih - ih * f; svg.append(S('line', { x1: pl, x2: W - pr, y1: y, y2: y, stroke: 'rgba(201,185,143,' + (f ? '.12' : '.3') + ')', 'stroke-width': 1 })); svg.append(S('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end' }, document.createTextNode(fmt ? fmt(max * f) : nf(max * f)))); }
    const slot = iw / Math.max(1, n), bw = Math.max(2, Math.min(28, slot * 0.68)), every = Math.max(1, Math.ceil(n * 34 / iw));
    rows.forEach((r, i) => {
      const x = pl + slot * i + (slot - bw) / 2; let y0 = pt + ih;
      series.forEach((s, j) => {
        const v = r[s.key] || 0; if (!v) return;
        const hgt = ih * v / max, top = j < series.length - 1 && series.slice(j + 1).some(z => r[z.key]) ? 0 : Math.min(2, hgt / 2);
        const gap = j > 0 ? 2 : 0;
        svg.append(S('rect', { x: x.toFixed(1), y: (y0 - hgt + gap).toFixed(1), width: bw.toFixed(1), height: Math.max(0.5, hgt - gap).toFixed(1), rx: top, fill: s.color }, S('title', null, document.createTextNode(`${dLong(r.d)} — ${s.label} : ${fmt ? fmt(v) : nf(v)}`))));
        y0 -= hgt;
      });
      if (i % every === 0 || i === n - 1) svg.append(S('text', { x: (pl + slot * i + slot / 2).toFixed(1), y: H - 6, 'text-anchor': 'middle' }, document.createTextNode(dShort(r.d))));
    });
    return svg;
  }
  /** Lines by day, one per series (2 px), markers on the points when there are few. */
  function lineChart(rows, series, fid) {
    const W = width(), H = 170, pl = 48, pr = 8, pt = 10, pb = 22, iw = W - pl - pr, ih = H - pt - pb, n = rows.length;
    const max = niceMax(Math.max(...rows.flatMap(r => series.map(s => r[s.key] || 0)), 0));
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': series.map(x => x.label).join(', '), 'data-fid': fid });
    for (const f of [0, 0.5, 1]) { const y = pt + ih - ih * f; svg.append(S('line', { x1: pl, x2: W - pr, y1: y, y2: y, stroke: 'rgba(201,185,143,' + (f ? '.12' : '.3') + ')', 'stroke-width': 1 })); svg.append(S('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end' }, document.createTextNode(nf(max * f)))); }
    const X = i => pl + (n > 1 ? iw * i / (n - 1) : iw / 2), Y = v => pt + ih - ih * v / max, every = Math.max(1, Math.ceil(n * 34 / iw));
    for (const s of series) {
      svg.append(S('polyline', { points: rows.map((r, i) => `${X(i).toFixed(1)},${Y(r[s.key] || 0).toFixed(1)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      if (n <= 31) rows.forEach((r, i) => svg.append(S('circle', { cx: X(i).toFixed(1), cy: Y(r[s.key] || 0).toFixed(1), r: 4, fill: s.color, stroke: '#15170f', 'stroke-width': 2 }, S('title', null, document.createTextNode(`${dLong(r.d)} — ${s.label} : ${nf(r[s.key] || 0)}`)))));
    }
    rows.forEach((r, i) => { if (i % every === 0 || i === n - 1) svg.append(S('text', { x: X(i).toFixed(1), y: H - 6, 'text-anchor': 'middle' }, document.createTextNode(dShort(r.d)))); });
    return svg;
  }
  const legend = series => h('ul', { class: 'fzst-legend' }, ...series.map(s => h('li', null, h('i', { style: 'background:' + s.color }), s.label)));
  const chart = (title, svg, series) => h('div', { class: 'fzst-chart' }, h('h5', { text: title }), series && series.length > 1 ? legend(series) : null, svg);
  const tile = (label, value, small, fid) => h('div', { class: 'fzst-tile', ...(fid ? { 'data-fid': fid } : null) }, h('span', { text: label }), h('b', { text: value }), small ? h('small', { text: small }) : null);
  const hbars = (rows, fid) => { const max = Math.max(1, ...rows.map(r => r.v)); return h('div', { class: 'fzst-hb', 'data-fid': fid }, ...rows.map(r => h('div', null, h('span', { text: r.label }), h('span', { class: 't' }, h('i', { style: `width:${(100 * r.v / max).toFixed(1)}%;background:${r.color || C[3]}` })), h('b', { text: r.text || nf(r.v) })))); };
  const table = (head, rows, fid) => h('details', { 'data-fid': fid }, h('summary', { text: L('table') }), h('div', { class: 'fzst-tbl' }, h('table', null, h('thead', null, h('tr', null, ...head.map(x => h('th', { text: x })))), h('tbody', null, ...rows.map(r => h('tr', null, ...r.map(c => h('td', { text: String(c) }))))))));

  /* ---------- the tab ---------- */
  function pane() {
    if (!st.data) load();
    const col = h('div', { class: 'fzadm-col fzst', 'data-fid': 'stats:pane' });
    col.append(h('div', { class: 'fzst-bar' }, ...[7, 30, 90].map(n => B(L('p' + n), 'stats:p' + n, () => { st.days = n; st.data = null; ctx.render(); load(); }, { 'aria-pressed': st.days === n ? 'true' : 'false' })),
      B(L('refresh'), 'stats:refresh', () => load()), st.data ? h('span', { class: 'fzadm-hint', text: L('range', { a: dLong(st.data.from), b: dLong(st.data.to) }) }) : h('span', { class: 'fzadm-hint', text: '…' })));
    const d = st.data; if (!d) return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
    const a = d.activity, e = d.economy, rows = a.daily;
    if (!a.matches && !a.players && !e.buys && !d.money.buys) col.append(h('p', { class: 'fzadm-empty', 'data-fid': 'stats:empty', text: L('empty') }));
    // activity
    const sp = [{ key: 'acc', label: L('acc'), color: C[0] }, { key: 'guests', label: L('guests'), color: C[1] }];
    col.append(h('section', { class: 'fzst-sec', 'data-fid': 'stats:activity' }, h('h4', { text: L('act') }),
      h('div', { class: 'fzst-tiles' }, tile(L('players'), nf(a.players), null, 'stats:t-players'), tile(L('matches'), nf(a.matches), L('online', { a: nf(a.online), b: nf(a.solo) }), 'stats:t-matches'), tile(L('avgDur'), a.matches ? dur(a.avgDur) : '—'), tile(L('perPlayer'), a.playerDays ? String(a.perPlayerDay).replace('.', li() ? '.' : ',') : '—')),
      h('div', { class: 'fzst-grid' }, chart(L('playersDay'), barChart(rows, sp, 'stats:chart-players'), sp), chart(L('matchesDay'), barChart(rows, [{ key: 'matches', label: L('matches'), color: C[3] }], 'stats:chart-matches'))),
      table([L('day'), L('acc'), L('guests'), L('matches'), L('avgDur'), L('perPlayer')], rows.slice().reverse().map(r => [dLong(r.d), r.acc, r.guests, r.matches, r.matches ? dur(r.avgDur) : '—', r.perPlayer || '—']), 'stats:table-activity')));
    // retention
    const R = d.retention, rt = k => (R['d' + k] ? R['d' + k].rate : null);
    const coh = R.cohorts.filter(c => c.n > 0).reverse();
    const cell = (c, k) => (c['d' + k] === null ? '—' : `${Math.round(100 * c['d' + k] / c.n)} % (${c['d' + k]})`);       // « — »: the cohort is too recent (said under the table)
    col.append(h('section', { class: 'fzst-sec', 'data-fid': 'stats:retention' }, h('h4', { text: L('ret') }),
      h('div', { class: 'fzst-tiles' }, ...[1, 7, 30].map(k => tile('D' + k, pct(rt(k)), R['d' + k] ? L('ofN', { n: nf(R['d' + k].n) }) : L('notYet'), 'stats:t-d' + k))),
      h('p', { text: L('retDef') }),
      coh.length ? h('div', { class: 'fzst-tbl', 'data-fid': 'stats:cohorts' }, h('table', null, h('thead', null, h('tr', null, ...[L('cohort'), L('newN'), 'D1', 'D7', 'D30'].map(x => h('th', { text: x })))),
        h('tbody', null, ...coh.map(c => h('tr', null, h('td', { text: dLong(c.d) }), h('td', { text: String(c.n) }), h('td', { text: cell(c, 1) }), h('td', { text: cell(c, 7) }), h('td', { text: cell(c, 30) })))))) : null,
      coh.length ? h('p', { text: L('dash') }) : null));
    // economy
    const share = { ...e.share, win: Math.round(10 * ((e.share.win || 0) + (e.share.draw || 0))) / 10 }, pv = { ...e.parts, win: (e.parts.win || 0) + (e.parts.draw || 0) };
    const parts = ['part', 'win', 'perf', 'streak', 'first', 'boost'].filter(k => (pv[k] || 0) > 0);
    const flowS = [{ key: 'cr', label: L('earned'), color: C[0] }, { key: 'spentCr', label: L('spent'), color: C[1] }];
    const fb = e.firstBuy, lv = e.leavers;
    col.append(h('section', { class: 'fzst-sec', 'data-fid': 'stats:economy' }, h('h4', { text: L('eco') }),
      h('div', { class: 'fzst-tiles' }, tile(L('crPD'), nf(e.crPerPlayerDay), null, 'stats:t-crpd'), tile(L('crPM'), nf(e.crPerMatch)), tile(L('leave'), pct(lv.rate), L('leaveD', { l: nf(lv.left), t: nf(lv.left + lv.finished) }), 'stats:t-leave'), tile(L('spentEarned'), pct(e.spentShare), `${nf(e.spentCr)} / ${nf(e.earned)}`)),
      h('div', { class: 'fzst-grid' },
        h('div', { class: 'fzst-chart' }, h('h5', { text: L('byMode') }), e.modes.length ? hbars(e.modes.map(m => ({ label: modeName(m.mode), v: m.avg, text: `${nf(m.avg)} · ${L('nM', { n: nf(m.matches) })}` })), 'stats:modes') : h('p', { text: '—' })),
        h('div', { class: 'fzst-chart', 'data-fid': 'stats:parts' }, h('h5', { text: L('parts') }), parts.length ? legend(parts.map(k => ({ label: `${L(k)} ${pct(share[k])}`, color: PART_C[k] }))) : null,
          parts.length ? h('div', { class: 'fzst-stack', role: 'img', 'aria-label': parts.map(k => `${L(k)} ${pct(share[k])}`).join(', ') }, ...parts.map(k => h('i', { style: `flex:${share[k] || 0.1} 1 0;background:${PART_C[k]}`, title: `${L(k)} : ${pct(share[k])} (${nf(pv[k])})` }))) : h('p', { text: '—' }),
          e.parts.solo ? h('p', { text: L('soloCut', { v: nf(-e.parts.solo) }) }) : null, h('p', { text: L('boosted', { n: nf(e.boosted) }) }))),
      h('div', { class: 'fzst-grid' }, chart(L('flow'), lineChart(rows, flowS, 'stats:chart-flow'), flowS),
        h('div', { class: 'fzst-chart', 'data-fid': 'stats:firstbuy' }, h('h5', { text: L('firstBuy') }), h('div', { class: 'fzst-tiles' }, tile(L('newP'), nf(fb.newPlayers)), tile(L('buyers'), nf(fb.buyers)), tile(L('medH'), fb.medianH === null ? '—' : L('h', { v: String(fb.medianH).replace('.', li() ? '.' : ',') })), tile(L('medM'), fb.medianMatches === null ? '—' : nf(fb.medianMatches))),
          h('h5', { text: L('rarity') }), Object.keys(e.rarity).length ? hbars(Object.entries(e.rarity).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ label: L(k === 'none' ? 'none ' : k), v })), 'stats:rarity') : h('p', { text: '—' }),
          h('p', { text: L('buys', { n: nf(e.buys), c: nf(e.spentCr), e: nf(e.spentEc) }) }))),
      table([L('day'), L('earned'), L('spent'), L('leave')], rows.slice().reverse().map(r => [dLong(r.d), nf(r.cr), nf(r.spentCr), r.left]), 'stats:table-economy')));
    // money
    const m = d.money, eur = c => (c / 100).toLocaleString(li() ? 'en-GB' : 'fr-FR', { style: 'currency', currency: 'EUR' });
    col.append(h('section', { class: 'fzst-sec', 'data-fid': 'stats:money' }, h('h4', { text: L('money') }),
      h('div', { class: 'fzst-grid' }, h('div', { class: 'fzst-tiles', style: 'align-content:start' }, tile(L('buysN'), nf(m.buys), m.test ? L('testN', { n: nf(m.test) }) : null, 'stats:t-ecbuys'), tile(L('ecBought'), nf(m.ec)), tile(L('amount'), eur(m.cents)), tile(L('plus'), m.plus ? L('plusN', { n: nf(m.plus.n) }) : '—', m.plus ? null : L('plusNone'))),
        chart(L('ecDay'), barChart(m.daily, [{ key: 'ec', label: L('ecBought'), color: C[2] }], 'stats:chart-money')))));
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }
  let rT = 0;
  const onResize = () => { clearTimeout(rT); rT = setTimeout(() => { if (document.querySelector('[data-fid="stats:pane"]')) ctx.render(); }, 250); };       // charts are drawn to the panel's width
  window.addEventListener('resize', onResize);
  return { pane, load, destroy() { window.removeEventListener('resize', onResize); } };
}
