// FRONT ZÉRO — [ventes] ADMIN › VENTES (client, OWNERS only). admin-ui.js loads this file only once GET /api/admin/admins said the account is an
// owner; the server (sales-server.js) computes every figure and refuses anyone else (403), so this public file grants nothing and holds nothing.
// Shows: the URSSAF rates (asked in red until set), the « Portefeuille » (today, this month, this year, since the start: gross turnover, refunds,
// declared net turnover, Stripe fees and the lost part, URSSAF estimate, estimated net gain, sales, average basket), the last 12 months as bars,
// the sales newest first (25 a page; test-mode sales greyed on request) and a CSV export for the accountant (made by the server, saved here).
// French only (owner's screen). Desktop: four period cards and a table; phone (≤ 860 px): one period at a time (chips) and one card per sale.
const C = { net: '#3987e5', gain: '#199e70' };       // the STATS tab's validated set (stats-admin-ui.js): blue / green on #15170f
const ST_C = { paid: '#8fb35a', refunded: '#a5a18a', partial: '#f0ae2e', dispute_open: '#ff8a70', dispute_won: '#8fb35a', dispute_lost: '#ff6a4d' };
const PER = [['day', 'Aujourd’hui'], ['month', 'Ce mois'], ['year', 'Cette année'], ['all', 'Depuis le début']];
const CSS = `
#fzadm .fzsl{display:grid;gap:12px;align-content:start}
#fzadm .fzsl-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzadm .fzsl-bar button,#fzadm .fzsl-chips button,#fzadm .fzsl-pager button,#fzadm .fzsl-rate button{min-height:40px;padding:0 14px;font-size:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none;color:#d8c9a3}
#fzadm .fzsl button:hover:not(:disabled),#fzadm .fzsl button:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzadm .fzsl button[aria-pressed="true"],#fzadm .fzsl button.is-main{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzsl button.is-main:hover:not(:disabled),#fzadm .fzsl button.is-main:focus-visible{color:#17140a;background:#ffc24a}
#fzadm .fzsl button:disabled{opacity:.45;cursor:default}
#fzadm .fzsl-bar .fzadm-hint{margin-left:auto}
#fzadm .fzsl-alert{margin:0;padding:10px 12px;font-size:17px;line-height:1.35;border-left:3px solid #f0ae2e;background:rgba(240,174,46,.08);color:#e6d9b4}
#fzadm .fzsl-alert.is-red{border-left-color:#e0492f;background:rgba(224,73,47,.12);color:#ffb39f;font-weight:700}
#fzadm .fzsl-alert code{font-family:Consolas,"Courier New",monospace;font-size:15px;color:#f4ecd8;overflow-wrap:anywhere}
#fzadm .fzsl-sec{display:grid;gap:10px;padding:12px 14px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.02)}
#fzadm .fzsl-sec>h4{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0;font-size:18px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f4ecd8}
#fzadm .fzsl-sec>h4 small{font-size:14px;font-weight:600;letter-spacing:.04em;text-transform:none;color:#8d8a76}
#fzadm .fzsl-sec p{margin:0;font-size:15px;line-height:1.35;color:#a5a18a}
#fzadm .fzsl-rate{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 14px}
#fzadm .fzsl-rate.is-red{padding:10px 12px;border:1px solid rgba(224,73,47,.6);background:rgba(224,73,47,.08)}
#fzadm .fzsl-rate label{display:grid;gap:4px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a5a18a}
#fzadm .fzsl-rate input{width:130px;min-height:40px;padding:4px 10px;font:inherit;font-size:19px;color:#f4ecd8;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.35);outline:0}
#fzadm .fzsl-rate input:focus{border-color:#f0ae2e}
#fzadm .fzsl-rate input[aria-invalid="true"]{border-color:#e0492f}
#fzadm .fzsl-rate .fzsl-now{font-size:18px;color:#f4ecd8}
#fzadm .fzsl-rate .fzsl-now b{font-variant-numeric:tabular-nums}
#fzadm .fzsl-rate .err{flex:1 0 100%;margin:0;font-size:15px;color:#ff8a70}
#fzadm .fzsl-chips{display:none;gap:4px;flex-wrap:wrap}
#fzadm .fzsl-chips button{flex:1 1 auto;min-height:44px;padding:0 8px;font-size:15px}
#fzadm .fzsl-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
#fzadm .fzsl-card{display:grid;gap:8px;align-content:start;padding:10px 12px;border:1px solid rgba(201,185,143,.14);border-top:2px solid rgba(240,174,46,.6);background:rgba(0,0,0,.22)}
#fzadm .fzsl-card h5{display:flex;justify-content:space-between;gap:8px;margin:0;font-size:15px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f0ae2e}
#fzadm .fzsl-card h5 small{font-size:13px;font-weight:600;letter-spacing:.02em;text-transform:none;color:#8d8a76;text-align:right}
#fzadm .fzsl-gain span{display:block;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8d8a76}
#fzadm .fzsl-gain b{display:block;font-size:31px;font-weight:800;line-height:1.05;color:#f4ecd8;font-variant-numeric:tabular-nums}
#fzadm .fzsl-gain b.is-neg{color:#ff8a70}
#fzadm .fzsl-gain small{display:block;font-size:13px;color:#8d8a76}
#fzadm .fzsl-dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;margin:0;font-size:16px;line-height:1.3}
#fzadm .fzsl-dl dt{font-size:16px;font-weight:500;letter-spacing:0;text-transform:none;color:#a5a18a}
#fzadm .fzsl-dl dd{margin:0;font-size:17px;font-weight:700;text-align:right;color:#f4ecd8;font-variant-numeric:tabular-nums;white-space:nowrap;overflow-wrap:normal}
#fzadm .fzsl-dl .k{font-weight:800;color:#f4ecd8}
#fzadm .fzsl-dl dt.k{text-transform:uppercase;letter-spacing:.06em;font-size:15px}
#fzadm .fzsl-dl dd.s{grid-column:1/-1;margin:-3px 0 2px;font-size:13px;font-weight:500;color:#8d8a76;text-align:left;white-space:normal}
#fzadm .fzsl-dl>.rule{grid-column:1/-1;height:1px;margin:3px 0;padding:0;border:0;background:rgba(201,185,143,.16)}
#fzadm .fzsl-dl .is-ask{color:#ff8a70;font-weight:700}
#fzadm .fzsl-tag{display:inline-block;margin-left:6px;padding:0 5px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;border:1px solid currentColor;vertical-align:1px;color:#c9b98f}
#fzadm .fzsl-tag.is-test{color:#9085e9}
#fzadm .fzsl-chart svg{display:block;width:100%;height:auto;overflow:visible}
#fzadm .fzsl-chart svg text{font-family:inherit;font-size:12px;fill:#8d8a76}
#fzadm .fzsl-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;padding:0;list-style:none;font-size:14px;color:#d8c9a3}
#fzadm .fzsl-legend i{display:inline-block;width:12px;height:12px;margin-right:6px;border-radius:2px;vertical-align:-1px}
#fzadm .fzsl details summary{cursor:pointer;font-size:14px;color:#bdb59c}
#fzadm .fzsl-tbl{overflow:auto}
#fzadm .fzsl table{border-collapse:collapse;width:100%;font-size:15px;color:#d8c9a3}
#fzadm .fzsl th,#fzadm .fzsl td{padding:6px 8px;border-bottom:1px solid rgba(201,185,143,.1);text-align:left;vertical-align:top}
#fzadm .fzsl th{position:sticky;top:0;background:#16180f;color:#8d8a76;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
#fzadm .fzsl th.n,#fzadm .fzsl td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
#fzadm .fzsl td small{display:block;font-size:13px;color:#8d8a76;white-space:normal}
#fzadm .fzsl td b{font-weight:700;color:#f4ecd8}
#fzadm .fzsl td.neg b{color:#ff8a70}
#fzadm .fzsl td i{color:#8d8a76}
#fzadm .fzsl tr.is-test td{opacity:.5}
#fzadm .fzsl-st{display:inline-block;padding:1px 7px;font-size:13px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;border:1px solid currentColor;white-space:nowrap}
#fzadm .fzsl-pager{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;font-size:16px;color:#a5a18a}
#fzadm .fzsl-foot{font-size:14px!important;color:#8d8a76!important}
#fzadm .fzadm-log .la.sales{color:#5fc79a}
@media (min-width:861px) and (max-width:1180px){#fzadm .fzsl-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:860px){
  #fzadm .fzadm-tab{padding:0 4px;font-size:15px;letter-spacing:.04em}       /* owners have one tab more (VENTES): the tab bar stays on two rows */
  #fzadm .fzsl-sec{padding:10px}
  #fzadm .fzsl-bar .fzadm-hint{flex:1 0 100%;margin-left:0}
  #fzadm .fzsl-bar button{flex:1 1 auto}
  #fzadm .fzsl-chips{display:flex}
  #fzadm .fzsl-cards{grid-template-columns:minmax(0,1fr)}
  #fzadm .fzsl-card:not(.is-on){display:none}
  #fzadm .fzsl-rate label{flex:1 1 40%}
  #fzadm .fzsl-rate input{width:100%}
  #fzadm .fzsl-rate button{flex:1 1 100%}
  #fzadm .fzsl-list table,#fzadm .fzsl-list tbody,#fzadm .fzsl-list tr,#fzadm .fzsl-list td{display:block}
  #fzadm .fzsl-list thead{display:none}
  #fzadm .fzsl-list tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 12px;margin-bottom:8px;padding:8px 10px;border:1px solid rgba(201,185,143,.14);border-left:3px solid rgba(240,174,46,.5);background:rgba(0,0,0,.18)}
  #fzadm .fzsl-list td{padding:0;border:0;min-width:0}
  #fzadm .fzsl-list td.n{text-align:left}
  #fzadm .fzsl-list td::before{content:attr(data-l);display:block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8d8a76}
  #fzadm .fzsl-list td.wide{grid-column:1/-1}
  #fzadm .fzsl-chart th,#fzadm .fzsl-chart td{padding:4px 5px;font-size:13px}
}
`;

export function create(ctx) {
  const { api, toast, h } = ctx;
  const errText = r => (ctx.errText ? ctx.errText(r) : 'Erreur : ' + ((r && r.j && r.j.err) || (r && r.status)));
  const eur = c => (Number.isFinite(c) ? (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : '—');
  const minus = c => (Number.isFinite(c) && c ? '− ' + eur(c) : eur(0));
  const pct = v => (Number.isFinite(v) ? String(v).replace('.', ',') + ' %' : '—');
  const nf = n => (Number.isFinite(n) ? n.toLocaleString('fr-FR') : '—');
  const at = (t, o) => (Number.isFinite(t) ? new Date(t).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', ...o }) : '—');
  const noon = k => Date.UTC(+k.slice(0, 4), +(k.slice(5, 7) || 1) - 1, +(k.slice(8, 10) || 1), 12);
  try { if (!document.getElementById('fzsl-css')) document.head.append(h('style', { id: 'fzsl-css', text: CSS })); } catch { /* cosmetic */ }
  const st = { data: null, page: 1, test: false, busy: false, per: 'month', edit: false, draft: null, rateErr: null, saving: false, polls: 0, jump: false };
  let pollT = 0;
  const open = () => !!document.querySelector('[data-fid="sales:pane"]');

  async function load() {
    if (st.busy) return; st.busy = true; clearTimeout(pollT); pollT = 0;
    const r = await api('GET', `/api/admin/sales?page=${st.page}&test=${st.test ? 1 : 0}`); st.busy = false;
    if (r.status === 200 && r.j && r.j.totals) {
      st.data = r.j; st.page = r.j.page;
      if (r.j.pending > 0 && st.polls < 8) { st.polls++; pollT = setTimeout(() => { if (open()) load(); }, 2500); } else st.polls = 0;       // fees being read at Stripe: shown as they come
    } else if (r.status !== 429) toast(errText(r), true);
    ctx.render();
  }
  async function exportCsv() {
    const r = await api('GET', `/api/admin/sales/csv?test=${st.test ? 1 : 0}`);
    if (r.status !== 200 || !r.j || typeof r.j.csv !== 'string') { toast(errText(r), true); return; }
    const url = URL.createObjectURL(new Blob(['﻿' + r.j.csv], { type: 'text/csv;charset=utf-8' }));       // the BOM: Excel reads the accents right
    const a = h('a', { href: url, download: String(r.j.name || 'ventes.csv'), hidden: true }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
    toast(`Export prêt : ${r.j.name} (${nf(r.j.rows)} vente${r.j.rows > 1 ? 's' : ''})`);
  }
  const parsePct = s => { const t = String(s === undefined || s === null ? '' : s).trim().replace(/\s*%$/, '').replace(',', '.'); if (t === '') return null; return /^\d{1,2}(\.\d{1,2})?$/.test(t) ? Number(t) : NaN; };
  async function saveRate() {
    const u = parsePct(st.draft.u), v = parsePct(st.draft.v);
    st.rateErr = Number.isNaN(u) || (u !== null && !(u > 0 && u <= 50)) ? 'u' : Number.isNaN(v) || (v !== null && v > 50) ? 'v' : null;
    if (st.rateErr) { ctx.render(); return; }
    st.saving = true; ctx.render();
    const r = await api('POST', '/api/admin/sales/rate', { urssaf: u, vl: v === null ? 0 : v });
    st.saving = false;
    if (r.status === 200) { st.edit = false; st.draft = null; toast(r.j.changed ? 'Taux enregistré : les estimations sont recalculées.' : 'Taux inchangé.'); load(); }
    else { toast(errText(r), true); ctx.render(); }
  }

  /* ---------- pieces ---------- */
  const B = (text, fid, fn, extra) => h('button', { type: 'button', 'data-fid': fid, text, onclick: fn, ...(extra || null) });
  function rateBlock(d) {
    const r = d.rate, unset = r.urssaf === null;
    if (!unset && !st.edit) {
      return h('div', { class: 'fzsl-rate', 'data-fid': 'sales:rate' },
        h('span', { class: 'fzsl-now' }, 'URSSAF ', h('b', { text: pct(r.urssaf) }), r.vl ? [' · versement libératoire ', h('b', { text: pct(r.vl) })] : ' · sans versement libératoire'),
        h('span', { class: 'fzadm-hint', text: r.at ? `réglé le ${at(r.at, { day: 'numeric', month: 'long', year: 'numeric' })}${r.byPseudo ? ' par ' + r.byPseudo : ''}` : '' }),
        B('Modifier', 'sales:rate-edit', () => { st.edit = true; st.draft = { u: String(r.urssaf).replace('.', ','), v: r.vl ? String(r.vl).replace('.', ',') : '' }; ctx.render(); }));
    }
    if (!st.draft) st.draft = { u: unset ? '' : String(r.urssaf).replace('.', ','), v: r.vl ? String(r.vl).replace('.', ',') : '' };
    const inp = (k, fid, label, ph) => h('label', null, label, h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-fid': fid, value: st.draft[k], placeholder: ph, 'aria-invalid': st.rateErr === k ? 'true' : null,
      oninput: e => { st.draft[k] = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); saveRate(); } } }));
    return h('div', { class: 'fzsl-rate' + (unset ? ' is-red' : ''), 'data-fid': 'sales:rate' },
      unset ? h('p', { class: 'fzsl-alert is-red', style: 'flex:1 0 100%', 'data-fid': 'sales:rate-ask', text: 'Indique ton taux URSSAF (voir ta déclaration : vente de marchandises, prestations de services BIC ou BNC)' }) : null,
      inp('u', 'sales:rate-u', 'Taux URSSAF (%)', 'ex. 12,3'), inp('v', 'sales:rate-v', 'Versement libératoire (%)', '0 si non'),
      B(st.saving ? 'Enregistrement…' : 'Enregistrer', 'sales:rate-save', () => saveRate(), { class: 'is-main', disabled: st.saving || null }),
      !unset ? B('Annuler', 'sales:rate-cancel', () => { st.edit = false; st.draft = null; st.rateErr = null; ctx.render(); }) : null,
      st.rateErr ? h('p', { class: 'err', role: 'alert', text: st.rateErr === 'u' ? 'Taux URSSAF : un pourcentage entre 0,01 et 50, deux décimales au plus (ex. 12,3). Vide = pas encore de taux.' : 'Versement libératoire : un pourcentage entre 0 et 50, deux décimales au plus (vide = 0).' }) : null);
  }
  function card(key, label, T, d) {
    const sub = key === 'day' ? at(noon(d.periods.day), { weekday: 'long', day: 'numeric', month: 'long' }) : key === 'month' ? at(noon(d.periods.month + '-15'), { month: 'long', year: 'numeric' }) : key === 'year' ? d.periods.year : 'toutes les ventes';
    const noRate = T.urssaf === null, u = noRate ? null : T.urssaf + (T.vl || 0);
    const dl = h('dl', { class: 'fzsl-dl' },
      h('dt', { text: 'Chiffre d’affaires brut' }), h('dd', { text: eur(T.gross) }),
      h('dt', { text: 'Remboursements' }), h('dd', { text: minus(T.refunds) }),
      T.lostDisp ? h('dd', { class: 's', text: `dont litiges perdus : ${eur(T.lostDisp)}` }) : null,
      h('div', { class: 'rule' }),
      h('dt', { class: 'k', text: 'CA net déclaré' }), h('dd', { class: 'k', 'data-fid': `sales:${key}:net`, text: eur(T.net) }),
      h('dt', { text: 'Frais Stripe' }), h('dd', { 'data-fid': `sales:${key}:fees`, text: minus(T.fees) }),
      T.feesLost || T.est || T.dispUnknown ? h('dd', { class: 's', text: [T.feesLost ? `dont ${eur(T.feesLost)} perdus (remboursements, litiges)` : '', T.est ? `${T.est} estimé${T.est > 1 ? 's' : ''}` : '', T.dispUnknown ? `frais de litige : voir Stripe (${T.dispUnknown})` : ''].filter(Boolean).join(' · ') }) : null,
      h('dt', { text: 'URSSAF estimée' }), noRate ? h('dd', { class: 'is-ask', text: 'taux à indiquer' }) : h('dd', { 'data-fid': `sales:${key}:urssaf`, text: minus(u) }),
      !noRate && T.vl ? h('dd', { class: 's', text: `dont versement libératoire : ${eur(T.vl)}` }) : null,
      h('div', { class: 'rule' }),
      h('dt', { text: 'Ventes' }), h('dd', { 'data-fid': `sales:${key}:n`, text: nf(T.n) }),
      h('dt', { text: 'Panier moyen' }), h('dd', { text: T.avg === null ? '—' : eur(T.avg) }),
      T.open ? h('dd', { class: 's', text: `Litiges ouverts : ${eur(T.open)} retenus par Stripe en attendant` }) : null);
    return h('div', { class: 'fzsl-card' + (st.per === key ? ' is-on' : ''), 'data-fid': 'sales:card:' + key },
      h('h5', null, label, h('small', { text: sub })),
      h('div', { class: 'fzsl-gain' }, h('span', { text: 'Gain net estimé' }), h('b', { class: T.gain < 0 ? 'is-neg' : null, 'data-fid': `sales:${key}:gain`, text: eur(T.gain) }), noRate ? h('small', { text: 'avant URSSAF (taux non indiqué)' }) : null),
      dl);
  }
  /* the last 12 months: CA net and estimated gain side by side (SVG, sized to the panel) */
  const NS = 'http://www.w3.org/2000/svg';
  const S = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) e.setAttribute(k, String(v)); for (const k of kids) if (k) e.append(k); return e; };
  const niceMax = v => { if (!(v > 0)) return 100; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  function monthChart(months) {
    const box = document.querySelector('#fzadm .fzadm-body'), W = Math.max(280, Math.min(1100, (box ? box.clientWidth : innerWidth) - (innerWidth <= 860 ? 44 : 64))), H = 180;
    const pl = 58, pr = 6, pt = 10, pb = 24, iw = W - pl - pr, ih = H - pt - pb, n = months.length;
    const hi = niceMax(Math.max(0, ...months.map(m => Math.max(m.net, m.gain)))), lo = Math.min(0, ...months.map(m => Math.min(m.net, m.gain))), loN = lo < 0 ? -niceMax(-lo) : 0;
    const Y = v => pt + ih * (hi - v) / (hi - loN);
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'CA net déclaré et gain net estimé, par mois, sur 12 mois', 'data-fid': 'sales:chart' });
    for (const v of loN ? [loN, 0, hi / 2, hi] : [0, hi / 2, hi]) { const y = Y(v); svg.append(S('line', { x1: pl, x2: W - pr, y1: y, y2: y, stroke: `rgba(201,185,143,${v === 0 ? '.32' : '.12'})`, 'stroke-width': 1 })); svg.append(S('text', { x: pl - 6, y: y + 4, 'text-anchor': 'end' }, document.createTextNode(eur(v).replace(/,00\s?€$/, ' €')))); }
    const slot = iw / n, bw = Math.max(3, Math.min(22, slot * 0.34)), every = Math.max(1, Math.ceil(n * 44 / iw));
    months.forEach((m, i) => {
      const x0 = pl + slot * i + slot / 2 - bw - 1;
      [['net', C.net, 'CA net déclaré'], ['gain', C.gain, 'Gain net estimé']].forEach(([k, col, lab], j) => {
        const v = m[k]; if (!v) return;
        const y1 = Y(Math.max(0, v)), y2 = Y(Math.min(0, v));
        svg.append(S('rect', { x: (x0 + j * (bw + 2)).toFixed(1), y: y1.toFixed(1), width: bw.toFixed(1), height: Math.max(1, y2 - y1).toFixed(1), rx: 2, fill: col }, S('title', null, document.createTextNode(`${at(noon(m.m + '-15'), { month: 'long', year: 'numeric' })} — ${lab} : ${eur(v)}`))));
      });
      if (i % every === 0 || i === n - 1) svg.append(S('text', { x: (pl + slot * i + slot / 2).toFixed(1), y: H - 6, 'text-anchor': 'middle' }, document.createTextNode(at(noon(m.m + '-15'), { month: 'short' }).replace('.', ''))));
    });
    return svg;
  }
  function saleRow(x) {
    const cell = (l, cls, ...kids) => h('td', { 'data-l': l, class: cls || null }, ...kids);
    const feeKids = [h('b', { text: eur(x.fee) }), x.real ? null : h('span', { class: 'fzsl-tag', title: x.zone === 'uk' ? 'Estimation : carte du Royaume-Uni' : x.zone === 'intl' ? 'Estimation : carte hors EEE' : 'Estimation : carte de l’EEE', text: 'estimé' }),
      x.disp ? h('small', { text: x.dispFee === null ? 'frais de litige : voir Stripe' : `+ litige ${eur(x.dispFee)}` }) : null, x.feeLost ? h('small', { text: 'perdus' }) : null];
    return h('tr', { class: x.test ? 'is-test' : null, 'data-fid': 'sales:row:' + x.sid },
      cell('Date', null, h('b', { text: x.date }), h('small', { text: x.time })),
      cell('Joueur', null, x.pseudo ? h('b', { text: x.pseudo }) : h('i', { text: 'compte supprimé' })),
      cell('Article', 'wide', x.item),
      cell('Payé', 'n', h('b', { text: eur(x.cents) }), x.refunded || x.lost ? h('small', { text: `${x.lost ? 'repris' : 'remboursé'} ${eur(x.refunded + x.lost)}` }) : null),
      cell('Frais Stripe', 'n', ...feeKids),
      cell('URSSAF', 'n', x.urssaf === null ? h('i', { text: '—' }) : h('b', { text: eur(x.urssaf + (x.vl || 0)) })),
      cell('Net estimé', 'n' + (x.net < 0 ? ' neg' : ''), h('b', { text: eur(x.net) })),
      cell('Statut', null, h('span', { class: 'fzsl-st', style: 'color:' + (ST_C[x.st] || '#d8c9a3'), 'data-fid': 'sales:st:' + x.sid, text: x.stText }), x.test ? h('span', { class: 'fzsl-tag is-test', text: 'test' }) : null),
      cell('Paiement', null, x.pm || h('i', { text: '—' })));
  }

  /* ---------- the tab ---------- */
  function pane() {
    if (!st.data && !st.busy) load();
    const prev = document.querySelector('[data-fid="sales:pane"]'), keepTop = prev ? prev.scrollTop : 0;
    const col = h('div', { class: 'fzadm-col fzsl', 'data-fid': 'sales:pane' });
    const d = st.data;
    col.append(h('div', { class: 'fzsl-bar' },
      B('Actualiser', 'sales:refresh', () => { st.polls = 0; load(); }),
      B('Exporter CSV', 'sales:csv', () => exportCsv(), { class: 'is-main', disabled: !d || null, title: 'Une ligne par vente, pour la comptabilité (séparateur « ; », virgule décimale)' }),
      B(d && d.tests ? `Ventes de test (${d.tests})` : 'Ventes de test', 'sales:test', () => { st.test = !st.test; st.page = 1; load(); }, { 'aria-pressed': st.test ? 'true' : 'false', title: 'Les afficher en gris dans la liste (jamais comptées dans les totaux)' }),
      h('span', { class: 'fzadm-hint', 'data-fid': 'sales:mode', text: d ? `${d.mode === 'live' ? 'Paiements réels' : d.mode === 'test' ? 'Stripe en mode test sur ce serveur' : 'Stripe non configuré sur ce serveur'} · à jour à ${at(d.at, { hour: '2-digit', minute: '2-digit' })}` : 'Chargement…' })));
    if (!d) return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
    // alerts: the permission for exact fees, fees being read
    if (d.perm.bt === 'missing') col.append(h('p', { class: 'fzsl-alert', 'data-fid': 'sales:perm' }, 'Frais Stripe estimés : la clé Stripe du serveur ne peut pas lire les frais réels. Pour les frais exacts, ajoute à la clé restreinte la permission « Balance Transactions : lecture »',
      d.perm.need ? [' (Stripe demande : ', h('code', { text: d.perm.need }), ')'] : null, `. Nouvel essai automatique ${at(d.perm.next, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`));
    else if (d.perm.bt === 'off') col.append(h('p', { class: 'fzsl-alert', 'data-fid': 'sales:perm', text: 'Stripe n’est pas configuré sur ce serveur : tous les frais sont estimés.' }));
    if (d.pending > 0) col.append(h('p', { class: 'fzsl-alert', 'data-fid': 'sales:pending', text: `Lecture des frais chez Stripe : ${d.pending} vente${d.pending > 1 ? 's' : ''} en cours…` }));
    col.append(rateBlock(d));
    // portefeuille
    col.append(h('section', { class: 'fzsl-sec', 'data-fid': 'sales:wallet' }, h('h4', null, 'Portefeuille', h('small', { text: 'paiements réels seulement · heure de Paris' })),
      h('div', { class: 'fzsl-chips', role: 'group', 'aria-label': 'Période' }, ...PER.map(([k, l]) => B(l, 'sales:per:' + k, () => { st.per = k; ctx.render(); }, { 'aria-pressed': st.per === k ? 'true' : 'false' }))),
      h('div', { class: 'fzsl-cards' }, ...PER.map(([k, l]) => card(k, l, d.totals[k], d)))));
    // months
    const ms = d.months || [], any = ms.some(m => m.net || m.gain);
    col.append(h('section', { class: 'fzsl-sec fzsl-chart', 'data-fid': 'sales:months' }, h('h4', null, 'Par mois', h('small', { text: '12 derniers mois' })),
      any ? h('ul', { class: 'fzsl-legend' }, h('li', null, h('i', { style: 'background:' + C.net }), 'CA net déclaré'), h('li', null, h('i', { style: 'background:' + C.gain }), 'Gain net estimé')) : null,
      any ? monthChart(ms) : h('p', { text: 'Pas encore de vente réelle sur les 12 derniers mois.' }),
      any ? h('details', { 'data-fid': 'sales:months-table' }, h('summary', { text: 'Voir les chiffres' }), h('div', { class: 'fzsl-tbl' }, h('table', null,
        h('thead', null, h('tr', null, ...['Mois', 'Ventes', 'CA brut', 'CA net', 'Frais Stripe', 'Gain net estimé'].map((x, i) => h('th', { class: i ? 'n' : null, text: x })))),
        h('tbody', null, ...ms.slice().reverse().map(m => h('tr', null, h('td', { text: at(noon(m.m + '-15'), { month: 'long', year: 'numeric' }) }), ...[nf(m.n), eur(m.gross), eur(m.net), eur(m.fees), eur(m.gain)].map(v => h('td', { class: 'n', text: v })))))))) : null));
    // the sales
    const list = h('section', { class: 'fzsl-sec fzsl-list', 'data-fid': 'sales:list' }, h('h4', null, 'Ventes', h('small', { 'data-fid': 'sales:count', text: `${nf(d.total)} vente${d.total > 1 ? 's' : ''}${st.test ? ' (tests compris)' : ' réelles'}${d.pages > 1 ? ` · page ${d.page} sur ${d.pages}` : ''}` })));
    if (!d.items.length) list.append(h('p', { 'data-fid': 'sales:empty', text: 'Aucune vente pour l’instant : elles apparaissent ici dès que Stripe confirme un paiement.' }));
    else {
      list.append(h('div', { class: 'fzsl-tbl' }, h('table', null,
        h('thead', null, h('tr', null, ...[['Date'], ['Joueur'], ['Article'], ['Payé', 1], ['Frais Stripe', 1], ['URSSAF', 1], ['Net estimé', 1], ['Statut'], ['Paiement']].map(([x, n]) => h('th', { class: n ? 'n' : null, scope: 'col', text: x })))),
        h('tbody', null, ...d.items.map(saleRow)))));
      if (d.pages > 1) list.append(h('div', { class: 'fzsl-pager' },
        B('‹ Précédent', 'sales:prev', () => { st.page = Math.max(1, d.page - 1); st.jump = true; load(); }, { disabled: d.page <= 1 || null }),
        h('span', { text: `page ${d.page} / ${d.pages}` }),
        B('Suivant ›', 'sales:next', () => { st.page = Math.min(d.pages, d.page + 1); st.jump = true; load(); }, { disabled: d.page >= d.pages || null })));
    }
    const e = d.est || {}, f = z => (e[z] ? `${String(e[z].pct).replace('.', ',')} % + ${eur(e[z].fixed)}` : '');
    list.append(h('p', { class: 'fzsl-foot', 'data-fid': 'sales:foot', text: `Frais Stripe : réels quand Stripe les donne, sinon « estimé » (${f('eea')} carte de l’EEE, ${f('uk')} Royaume-Uni, ${f('intl')} autres pays). Un remboursement ne rend pas les frais Stripe. URSSAF : estimation sur le montant encaissé (payé − remboursements − litiges perdus), sans déduire les frais Stripe : en micro-entreprise on déclare le chiffre d’affaires brut. Les remboursements et litiges perdus comptent le jour où ils arrivent.` }));
    col.append(list);
    const jump = st.jump; st.jump = false;
    queueMicrotask(() => { if (!col.isConnected) return; if (jump) { const t = col.querySelector('[data-fid="sales:list"]'); if (t) col.scrollTop += t.getBoundingClientRect().top - col.getBoundingClientRect().top - 8; } else col.scrollTop = keepTop; });       // a redraw keeps the place; a new page shows the list
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }
  let rT = 0;
  const onResize = () => { clearTimeout(rT); rT = setTimeout(() => { if (open()) ctx.render(); }, 250); };       // the chart is drawn to the panel's width
  window.addEventListener('resize', onResize);
  return { pane, load, destroy() { clearTimeout(pollT); clearTimeout(rT); window.removeEventListener('resize', onResize); } };
}
