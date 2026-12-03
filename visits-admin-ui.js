// FRONT ZÉRO — ADMIN › VISITES (client, admins only; loaded on demand by admin-ui.js like stats-admin-ui.js). [visites]
// Reads GET /api/admin/visits?days=1|7|30|90 (visits-server.js) and draws the site's audience: visits, unique visitors (counted day by day), pages
// open right now, average visible time, bounce, share that starts a match or makes an account; visits per day and per hour (Paris); where the
// visitors come from (networks, other sites, campaigns), country (approximate), device, system, browser, language, screen width, page, new or
// returning, visit length; the path from the visit to the payment page with the share kept at each step. CSV export (made by the server).
// French only (like VENTES). Charts are plain SVG and HTML drawn here, sized to the panel, readable from 390 px wide; every number is also in a table.
const C = { visits: '#3987e5', hours: '#c98500', funnel: '#199e70', bar: '#c98500' };       // the STATS tab's validated set (stats-admin-ui.js) on #15170f
const CSS = `
#fzadm .fzvi{display:grid;gap:14px;align-content:start}
#fzadm .fzvi-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzadm .fzvi-bar button{min-height:40px;padding:0 14px;font-size:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none;color:#d8c9a3}
#fzadm .fzvi-bar button[aria-pressed="true"]{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzvi-bar button:hover,#fzadm .fzvi-bar button:focus-visible{border-color:#f0ae2e;outline:0}
#fzadm .fzvi-bar button[aria-pressed="true"]:focus-visible{box-shadow:0 0 0 2px #15170f,0 0 0 4px #f0ae2e}
#fzadm .fzvi-bar button:disabled{opacity:.45;cursor:default}
#fzadm .fzvi-bar .fzadm-hint{margin-left:auto}
#fzadm .fzvi-sec{display:grid;gap:10px;padding:12px 14px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.02);min-width:0}
#fzadm .fzvi-sec:focus{outline:0}#fzadm .fzvi-sec:focus-visible{outline:2px solid #f0ae2e;outline-offset:2px}
#fzadm .fzvi-sec>h4{margin:0;font-size:18px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f4ecd8}
#fzadm .fzvi-sec p,#fzadm .fzvi-note{margin:0;font-size:15px;line-height:1.35;color:#a5a18a}
#fzadm .fzvi-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#fzadm .fzvi-tile{padding:8px 10px;border:1px solid rgba(201,185,143,.12);background:rgba(0,0,0,.18);min-width:0}
#fzadm .fzvi-tile b{display:block;font-size:28px;font-weight:800;line-height:1.1;color:#f4ecd8}
#fzadm .fzvi-tile span{display:block;font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8d8a76}
#fzadm .fzvi-tile small{display:block;font-size:14px;line-height:1.25;color:#a5a18a}
#fzadm .fzvi-tile.is-live b{color:#9cc264}#fzadm .fzvi-tile.is-live b::before{content:"";display:inline-block;width:10px;height:10px;margin:0 8px 4px 0;border-radius:50%;background:#9cc264;vertical-align:middle}
#fzadm .fzvi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:12px}
#fzadm .fzvi-chart{display:grid;gap:4px;min-width:0;align-content:start}
#fzadm .fzvi-chart h5,#fzadm .fzvi-t h5{margin:0;font-size:15px;font-weight:700;letter-spacing:.06em;color:#d8c9a3}
#fzadm .fzvi-chart svg{display:block;width:100%;height:auto;overflow:visible}
#fzadm .fzvi-chart svg text{font-family:inherit;font-size:12px;fill:#8d8a76}
#fzadm .fzvi details summary{cursor:pointer;font-size:14px;color:#bdb59c}
#fzadm .fzvi details summary:focus-visible{outline:2px solid #f0ae2e;outline-offset:2px}
#fzadm .fzvi-t{display:grid;gap:4px;min-width:0;align-content:start}
#fzadm .fzvi-tbl{overflow:auto}#fzadm .fzvi-days{max-height:340px}#fzadm .fzvi-days:focus{outline:0}#fzadm .fzvi-days:focus-visible{outline:2px solid #f0ae2e;outline-offset:2px}
#fzadm .fzvi table{border-collapse:collapse;width:100%;font-size:14px;color:#d8c9a3}
#fzadm .fzvi th,#fzadm .fzvi td{padding:4px 8px;border-bottom:1px solid rgba(201,185,143,.1);text-align:right;white-space:nowrap}
#fzadm .fzvi th:first-child,#fzadm .fzvi td:first-child{text-align:left;white-space:normal;width:100%}
#fzadm .fzvi th{position:sticky;top:0;background:#16180f;color:#8d8a76;font-weight:700;letter-spacing:.06em;text-transform:uppercase;font-size:12px}
#fzadm .fzvi td.lb{position:relative;padding-bottom:7px;overflow-wrap:anywhere}
#fzadm .fzvi td.lb i{position:absolute;left:8px;bottom:2px;height:3px;border-radius:2px;background:${C.bar};opacity:.85}
#fzadm .fzvi td.more{color:#8d8a76;font-style:italic}
#fzadm .fzvi-empty{margin:0;padding:10px 0;font-size:15px;color:#8d8a76}
#fzadm .fzvi-fun{display:grid;gap:6px}
#fzadm .fzvi-fun>div{display:grid;grid-template-columns:minmax(120px,30%) 1fr auto;align-items:center;gap:4px 10px;font-size:15px;color:#d8c9a3}
#fzadm .fzvi-fun .t{height:16px;background:rgba(255,255,255,.04)}
#fzadm .fzvi-fun .t i{display:block;height:100%;border-radius:0 2px 2px 0;background:${C.funnel}}
#fzadm .fzvi-fun b{font-weight:700;color:#f4ecd8;white-space:nowrap}
#fzadm .fzvi-fun small{grid-column:2/-1;font-size:13px;color:#a5a18a}
#fzadm .fzvi-links{display:grid;gap:2px;margin:0;padding:0;list-style:none;font-size:14px;color:#d8c9a3}
#fzadm .fzvi-links code{font-family:ui-monospace,Consolas,monospace;font-size:13px;color:#f0ae2e;overflow-wrap:anywhere}
#fzadm .fzadm-tab{padding:0 11px}       /* [visites] one more tab (VISITES): the twelve fit on one row of the 1220 px panel */
@media (min-width:861px){#fzadm .fzadm-tabs{flex-wrap:wrap}}       /* [visites] a narrower window: a second row rather than tabs cut off */
@media (max-width:860px){#fzadm .fzadm-tab{padding:0 6px}#fzadm .fzvi-bar .fzadm-hint{margin-left:0;flex:1 1 100%}#fzadm .fzvi-fun>div{grid-template-columns:minmax(0,1fr) auto}#fzadm .fzvi-fun .t{grid-column:1/-1;grid-row:2}#fzadm .fzvi-fun small{grid-column:1/-1}#fzadm .fzvi-tile b{font-size:24px}}
`;
const PERIODS = [[1, 'Aujourd’hui'], [7, '7 jours'], [30, '30 jours'], [90, '90 jours']];

export function create(ctx) {
  const { api, toast, h } = ctx;
  const nf = n => (Number.isFinite(n) ? Math.round(n).toLocaleString('fr-FR') : '—');
  const pct = v => (v === null || v === undefined || !Number.isFinite(v) ? '—' : String(Math.round(v * 10) / 10).replace('.', ',') + ' %');
  const share = (a, b) => (b > 0 ? (100 * a) / b : null);
  const dShort = k => `${k.slice(8, 10)}/${k.slice(5, 7)}`;
  const dLong = k => new Date(k + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const dur = s => (!Number.isFinite(s) ? '—' : s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s | 0} s`);
  const errText = r => (ctx.errText ? ctx.errText(r) : 'Refusé : ' + ((r && r.j && r.j.err) || (r && r.status) || 'réseau'));
  try { if (!document.getElementById('fzvi-css')) document.head.append(h('style', { id: 'fzvi-css', text: CSS })); } catch { /* cosmetic */ }
  const st = { days: 7, data: null, busy: false, err: null, csv: false };
  const B = (label, fid, fn, extra) => h('button', { type: 'button', 'data-fid': fid, text: label, onclick: fn, ...(extra || null) });

  async function load() {
    if (st.busy) return; st.busy = true;
    const want = st.days, r = await api('GET', '/api/admin/visits?days=' + want); st.busy = false;
    if (want !== st.days) { load(); return; }       // the period changed meanwhile
    if (r.status === 200 && r.j && r.j.totals) { st.data = r.j; st.err = null; } else { st.err = errText(r); if (r.status && r.status !== 429) toast(st.err, true); }
    ctx.render();
  }
  async function exportCsv() {
    if (st.csv) return; st.csv = true;
    const r = await api('GET', '/api/admin/visits/csv?days=' + st.days); st.csv = false;
    if (r.status !== 200 || !r.j || typeof r.j.csv !== 'string') { toast(errText(r), true); return; }
    try {
      const url = URL.createObjectURL(new Blob(['\uFEFF' + r.j.csv], { type: 'text/csv;charset=utf-8' }));       // the BOM: a spreadsheet reads the accents right
      const a = h('a', { href: url, download: String(r.j.name || 'visites.csv'), hidden: true }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30e3);
      toast('Fichier CSV prêt : ' + String(r.j.name || 'visites.csv'));
    } catch { toast('Export impossible sur ce navigateur.', true); }
  }

  /* ---------- SVG bars ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const S = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) e.setAttribute(k, String(v)); for (const k of kids) if (k) e.append(k); return e; };
  const width = () => { const box = document.querySelector('#fzadm .fzadm-body'); const w = box ? box.clientWidth : innerWidth; return w < 700 ? Math.max(260, w - 56) : Math.min(560, Math.max(320, (w - 90) / 2)); };
  const niceMax = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  /** rows: [{ x: label under the bar, v, tip }] */
  function bars(rows, color, fid, label) {
    const W = width(), H = 170, pl = 40, pr = 6, pt = 10, pb = 22, iw = W - pl - pr, ih = H - pt - pb, n = rows.length;
    const max = niceMax(Math.max(...rows.map(r => r.v), 0));
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label, 'data-fid': fid });
    for (const f of [0, 0.5, 1]) { const y = pt + ih - ih * f; svg.append(S('line', { x1: pl, x2: W - pr, y1: y, y2: y, stroke: 'rgba(201,185,143,' + (f ? '.12' : '.3') + ')', 'stroke-width': 1 })); svg.append(S('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end' }, document.createTextNode(nf(max * f)))); }
    const slot = iw / Math.max(1, n), bw = Math.max(2, Math.min(28, slot * 0.68)), every = Math.max(1, Math.ceil(n * 34 / iw));
    rows.forEach((r, i) => {
      const x = pl + slot * i + (slot - bw) / 2, hgt = ih * r.v / max;
      if (r.v > 0) svg.append(S('rect', { x: x.toFixed(1), y: (pt + ih - hgt).toFixed(1), width: bw.toFixed(1), height: Math.max(0.5, hgt).toFixed(1), rx: Math.min(2, hgt / 2), fill: color }, S('title', null, document.createTextNode(r.tip))));
      if (i % every === 0 || i === n - 1) svg.append(S('text', { x: (pl + slot * i + slot / 2).toFixed(1), y: H - 6, 'text-anchor': 'middle' }, document.createTextNode(r.x)));
    });
    return svg;
  }
  const chart = (title, svg) => h('div', { class: 'fzvi-chart' }, h('h5', { text: title }), svg);
  const tile = (label, value, small, fid, cls) => h('div', { class: 'fzvi-tile' + (cls ? ' ' + cls : ''), ...(fid ? { 'data-fid': fid } : null) }, h('span', { text: label }), h('b', { text: value }), small ? h('small', { text: small }) : null);
  const sec = (fid, title, ...kids) => h('section', { class: 'fzvi-sec', 'data-fid': fid, tabindex: '0', role: 'region', 'aria-label': title }, h('h4', { text: title }), ...kids);
  /** A breakdown: label (with a bar for its share), visits, % of the visits. Twelve rows at most, the rest summed in one line. */
  function breakdown(title, list, total, fid, opts = {}) {
    const top = list.slice(0, opts.max || 12), rest = list.slice(top.length), max = Math.max(1, ...list.map(x => x.n));
    const body = top.map(x => h('tr', { 'data-k': x.k }, h('td', { class: 'lb' }, h('span', { text: x.label || x.k }), h('i', { style: `width:calc((100% - 16px) * ${(x.n / max).toFixed(3)})` })), h('td', { text: nf(x.n) }), h('td', { text: pct(share(x.n, total)) })));
    if (rest.length) { const n = rest.reduce((s, x) => s + x.n, 0); body.push(h('tr', null, h('td', { class: 'more', text: `… ${rest.length} autre(s) (détail dans le CSV)` }), h('td', { text: nf(n) }), h('td', { text: pct(share(n, total)) }))); }
    return h('div', { class: 'fzvi-t', 'data-fid': fid }, h('h5', { text: title }),
      list.length ? h('div', { class: 'fzvi-tbl' }, h('table', null, h('thead', null, h('tr', null, h('th', { text: opts.col || 'Élément' }), h('th', { text: 'Visites' }), h('th', { text: opts.pcol || '%' }))), h('tbody', null, ...body)))
        : h('p', { class: 'fzvi-empty', text: opts.empty || 'Rien sur cette période.' }));
  }

  /* ---------- the tab ---------- */
  function pane() {
    if (!st.data && !st.busy && !st.err) load();
    const col = h('div', { class: 'fzadm-col fzvi', 'data-fid': 'visits:pane' });
    const d = st.data;
    col.append(h('div', { class: 'fzvi-bar' }, ...PERIODS.map(([n, label]) => B(label, 'visits:p' + n, () => { if (st.days === n && st.data) return; st.days = n; st.data = null; st.err = null; ctx.render(); load(); }, { 'aria-pressed': st.days === n ? 'true' : 'false' })),
      B('Actualiser', 'visits:refresh', () => load()), B('Exporter CSV', 'visits:csv', () => exportCsv(), { disabled: !d || !d.totals.visits || null, title: 'Une ligne par jour, puis chaque tableau de la période (séparateur « ; », virgule décimale)' }),
      h('span', { class: 'fzadm-hint', 'data-fid': 'visits:range', text: d ? (d.from === d.to ? `${dLong(d.to)} (heure de Paris)` : `Du ${dLong(d.from)} au ${dLong(d.to)} (heure de Paris)`) : st.err || 'Chargement…' })));
    if (!d) return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
    const T = d.totals, V = T.visits;
    if (!V) {
      col.append(h('p', { class: 'fzadm-empty', 'data-fid': 'visits:empty', text: 'Aucune visite comptée pour l’instant sur cette période. Le compteur démarre avec la nouvelle version de la page : chaque ouverture du jeu envoie un petit signal à notre propre serveur (sans cookie).' }));
      if (T.bots) col.append(h('p', { class: 'fzvi-note', text: `${nf(T.bots)} visite(s) de robots écartée(s).` }));
      col.append(linksTip());
      return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
    }
    // headline
    col.append(sec('visits:head', 'Fréquentation',
      h('div', { class: 'fzvi-tiles' },
        tile('Visites', nf(V), T.bots ? `${nf(T.bots)} robot(s) écarté(s)` : 'aucun robot', 'visits:t-visits'),
        tile('Visiteurs uniques', nf(T.uniq), d.days === 1 ? 'aujourd’hui' : 'somme des visiteurs de chaque jour', 'visits:t-uniq'),
        tile('En ce moment', nf(d.live.n), `page ouverte ces ${d.live.minutes} dernières minutes`, 'visits:t-live', 'is-live'),
        tile('Durée moyenne', dur(T.avgDur), T.measured ? `page visible · ${nf(T.measured)} visite(s) mesurée(s)` : 'pas encore mesurée', 'visits:t-dur'),
        tile('Taux de rebond', pct(T.bounceRate), 'parti en moins de 10 s sans rien faire', 'visits:t-bounce'),
        tile('Lancent une partie', pct(T.playRate), `${nf(T.play)} visite(s) : solo ou en ligne`, 'visits:t-play'),
        tile('Créent un compte', pct(T.createdRate), `${nf(T.created)} compte(s) créé(s)`, 'visits:t-acct')),
      h('div', { class: 'fzvi-grid' },
        d.days > 1 ? chart('Visites par jour', bars(d.daily.map(r => ({ x: dShort(r.d), v: r.n, tip: `${dLong(r.d)} : ${nf(r.n)} visite(s), ${nf(r.u)} visiteur(s) unique(s)` })), C.visits, 'visits:chart-days', 'Visites par jour')) : null,
        chart(d.days > 1 ? 'Visites par heure (heure de Paris, toute la période)' : 'Visites par heure (heure de Paris)', bars(d.hours.map((v, i) => ({ x: i % 3 ? '' : i + 'h', v, tip: `${i} h – ${i + 1} h : ${nf(v)} visite(s)` })), C.hours, 'visits:chart-hours', 'Visites par heure'))),
      h('details', { 'data-fid': 'visits:table-days' }, h('summary', { tabindex: '0', text: 'Voir les chiffres jour par jour' }), h('div', { class: 'fzvi-tbl fzvi-days', tabindex: '0', role: 'region', 'aria-label': 'Chiffres jour par jour' }, h('table', null,
        h('thead', null, h('tr', null, ...['Jour', 'Visites', 'Uniques', 'Durée moy.', 'Rebond', 'Partie', 'Compte créé', 'Paiement', 'Robots'].map(x => h('th', { text: x })))),
        h('tbody', null, ...d.daily.slice().reverse().map(r => h('tr', null, h('td', { text: dLong(r.d) }), h('td', { text: nf(r.n) }), h('td', { text: nf(r.u) }), h('td', { text: r.avg === null ? '—' : dur(r.avg) }), h('td', { text: pct(r.bounce) }), h('td', { text: nf(r.play) }), h('td', { text: nf(r.new) }), h('td', { text: nf(r.pay) }), h('td', { text: nf(r.b) })))))))));
    // the path
    const F = d.funnel;
    col.append(sec('visits:funnel', 'Parcours',
      h('div', { class: 'fzvi-fun', 'data-fid': 'visits:funnel-rows' }, ...F.map((f, i) => h('div', { 'data-k': f.k },
        h('span', { text: f.label }), h('span', { class: 't' }, h('i', { style: `width:${(100 * f.n / Math.max(1, V)).toFixed(1)}%` })), h('b', { text: nf(f.n) }),
        i ? h('small', { text: `${pct(share(f.n, V))} des visites · ${pct(share(f.kept, F[i - 1].n))} gardés depuis l’étape d’avant` }) : h('small', { text: '100 %' })))),
      h('p', { text: 'Chaque étape compte les visites qui l’ont atteinte, dans n’importe quel ordre. « Gardés » : parmi les visites de l’étape d’avant, la part qui a aussi atteint celle-ci.' + (T.created ? ` Comptes créés pendant la visite : ${nf(T.created)} (${pct(T.createdRate)} des visites).` : '') })));
    // where from
    const Tb = d.tables;
    col.append(sec('visits:sources', 'D’où viennent les visiteurs',
      h('div', { class: 'fzvi-grid' },
        breakdown('Sources (réseaux, moteurs, sites)', Tb.src, V, 'visits:src', { col: 'Source' }),
        h('div', { class: 'fzvi-t' }, breakdown('Campagnes (utm, liens courts ?s=)', Tb.camp, V, 'visits:camp', { col: 'Campagne', empty: 'Aucune campagne : ajoute ?s=… à tes liens (voir plus bas).' }),
          Tb.host.length ? breakdown('Autres sites', Tb.host, V, 'visits:hosts', { col: 'Site' }) : null)),
      h('p', { text: 'TikTok, Instagram, Facebook… ouvrent souvent le lien dans leur propre navigateur sans dire d’où vient le visiteur : le navigateur de l’appli est alors reconnu et compté comme source. Un lien marqué (?s=tt, utm_source…) passe avant tout.' }),
      linksTip()));
    // who
    col.append(sec('visits:who', 'Qui sont-ils',
      h('div', { class: 'fzvi-grid' },
        breakdown('Pays (approximatif, d’après le fuseau horaire)', Tb.cc, V, 'visits:cc', { col: 'Pays' }),
        breakdown('Appareils', Tb.dev, V, 'visits:dev', { col: 'Appareil' }),
        breakdown('Systèmes', Tb.os, V, 'visits:os', { col: 'Système' }),
        breakdown('Navigateurs', Tb.br, V, 'visits:br', { col: 'Navigateur' }),
        breakdown('Langues', Tb.lang, V, 'visits:lang', { col: 'Langue' }),
        breakdown('Largeur d’écran', Tb.sw, V, 'visits:sw', { col: 'Largeur' }),
        breakdown('Pages', Tb.pg, V, 'visits:pg', { col: 'Page' }),
        h('div', { class: 'fzvi-t' }, breakdown('Nouveaux / revenants', Tb.nr, V, 'visits:nr', { col: 'Visiteur' }),
          h('p', { class: 'fzvi-note', text: `Déjà connectés à un compte en arrivant : ${nf(T.signedIn)} · appli installée (écran d’accueil) : ${nf(T.pwa)}` })))));
    // how long
    col.append(sec('visits:time', 'Durée des visites',
      breakdown('Temps où la page était visible', Tb.dur, T.measured, 'visits:dur', { col: 'Durée', pcol: '% mesurées', max: 8 }),
      h('p', { text: `Mesurée quand la page est cachée ou fermée (${nf(T.measured)} visite(s) sur ${nf(V)}) ; un onglet en arrière-plan ne compte pas. Rebond : moins de 10 s sans lancer de partie ni rien ouvrir.` })));
    col.append(h('p', { class: 'fzvi-note', 'data-fid': 'visits:privacy', text: 'Mesure faite par notre propre serveur, sans cookie et sans rien écrire dans le navigateur. L’adresse IP n’est jamais gardée ; les visiteurs uniques sont comptés chaque jour avec une empreinte dont la clé change à minuit. Robots écartés. Détail des visites gardé 14 jours, totaux par jour 25 mois.' }));
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }
  function linksTip() {
    const L = [['TikTok', 'tt'], ['YouTube', 'yt'], ['Instagram', 'ig'], ['X', 'x'], ['Facebook', 'fb']];
    return h('details', { 'data-fid': 'visits:links' }, h('summary', { tabindex: '0', text: 'Liens à mettre dans tes bios pour reconnaître chaque réseau' }),
      h('ul', { class: 'fzvi-links' }, ...L.map(([n, c]) => h('li', null, `${n} : `, h('code', { text: `https://frontzero.io/?s=${c}` })))),
      h('p', { class: 'fzvi-note', text: 'Pour une campagne précise : https://frontzero.io/?utm_source=tiktok&utm_medium=video&utm_campaign=nom-de-la-campagne' }));
  }
  let rT = 0;
  const onResize = () => { clearTimeout(rT); rT = setTimeout(() => { if (document.querySelector('[data-fid="visits:pane"]')) ctx.render(); }, 250); };       // the charts are drawn to the panel's width
  window.addEventListener('resize', onResize);
  return { pane, load, destroy() { window.removeEventListener('resize', onResize); try { const s = document.getElementById('fzvi-css'); if (s) s.remove(); } catch { /* gone */ } } };
}
