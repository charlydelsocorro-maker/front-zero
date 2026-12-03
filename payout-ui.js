// [eco2] FRONT ZÉRO - the itemised end-of-match payout and the « next goal » block of the results screens (menu.js end screen and match-flow.js results).
// payoutBlock({ result, profile, lang, nameOf }) -> a DOM element (or null when the result carries no payout): the lines of result.payout (payout.js) that
// appear one by one with a count-up, the total, then what the player is working towards: the cheapest credit item, the next accessory, and the
// session streak bonus that waits for the next match (with the real time it holds until: no fake timer).
// The count-up plays once per payout; a re-render of the screen shows the final numbers at once. Timers stop by themselves when the block leaves the page.
import { streakInfo } from './payout.js?v=rc10.3';
import { OUTFITS } from './data.js?v=rc10.3';
import { FINISHES, finishName } from './cosmetics.js?v=rc10.3';
import { nextReward, rewardName, attPrice, ATTACHMENTS } from './attachments.js?v=rc10.3';

const TXT = {
  fr: { boost: 'Bonus nouvelle recrue ×2 ({n}/{of})', title: 'Paie de fin de partie', part: 'Participation', win: 'Victoire', draw: 'Match nul', perf: 'Performance', streak: 'Série de parties +{pct} %', first: 'Première victoire du jour', solo: 'Partie hors ligne ×0,5', total: 'Total', none: 'Quitter avant la fin ne rapporte rien et casse la série.', goal: 'Encore {n} ₡ pour {name}', goalOk: '{name} : tu peux l’acheter ({n} ₡)', acc: 'Niveau {lv} : {what}', accBuy: ' · ou {what} dès maintenant pour {n} ₡', streakNext: 'Série : la prochaine partie rapporte +{pct} % si elle commence avant {time}', streakMax: 'Série au maximum : +{pct} % si la prochaine partie commence avant {time}', streakNone: 'Enchaîne les parties (moins de 10 min entre deux) : +10 % la 2e, jusqu’à +50 %.', online: 'En ligne, une partie rapporte le double.' },
  en: { boost: 'New recruit bonus ×2 ({n}/{of})', title: 'End-of-match payout', part: 'Participation', win: 'Victory', draw: 'Draw', perf: 'Performance', streak: 'Match streak +{pct}%', first: 'First win of the day', solo: 'Offline match ×0.5', total: 'Total', none: 'Leaving before the end pays nothing and breaks your streak.', goal: '{n} ₡ to go for {name}', goalOk: '{name}: you can buy it ({n} ₡)', acc: 'Level {lv}: {what}', accBuy: ' · or get {what} now for {n} ₡', streakNext: 'Streak: your next match pays +{pct}% if it starts before {time}', streakMax: 'Streak maxed: +{pct}% if your next match starts before {time}', streakNone: 'Chain matches (under 10 min between them): +10% on the 2nd, up to +50%.', online: 'Online, a match pays double.' },
  es: { boost: 'Bono de recluta ×2 ({n}/{of})', title: 'Pago de fin de partida', part: 'Participación', win: 'Victoria', draw: 'Empate', perf: 'Rendimiento', streak: 'Racha de partidas +{pct} %', first: 'Primera victoria del día', solo: 'Partida sin conexión ×0,5', total: 'Total', none: 'Salir antes del final no da nada y rompe la racha.', goal: 'Faltan {n} ₡ para {name}', goalOk: '{name}: ya puedes comprarlo ({n} ₡)', acc: 'Nivel {lv}: {what}', accBuy: ' · o {what} ya por {n} ₡', streakNext: 'Racha: la próxima partida da +{pct} % si empieza antes de {time}', streakMax: 'Racha al máximo: +{pct} % si la próxima partida empieza antes de {time}', streakNone: 'Encadena partidas (menos de 10 min entre ellas): +10 % la 2.ª, hasta +50 %.', online: 'En línea, una partida da el doble.' },
  de: { boost: 'Rekruten-Bonus ×2 ({n}/{of})', title: 'Auszahlung nach dem Match', part: 'Teilnahme', win: 'Sieg', draw: 'Unentschieden', perf: 'Leistung', streak: 'Match-Serie +{pct} %', first: 'Erster Sieg des Tages', solo: 'Offline-Match ×0,5', total: 'Gesamt', none: 'Wer vor dem Ende geht, bekommt nichts und verliert die Serie.', goal: 'Noch {n} ₡ bis {name}', goalOk: '{name}: kaufbar ({n} ₡)', acc: 'Stufe {lv}: {what}', accBuy: ' · oder {what} jetzt für {n} ₡', streakNext: 'Serie: das nächste Match bringt +{pct} %, wenn es vor {time} beginnt', streakMax: 'Serie am Maximum: +{pct} %, wenn das nächste Match vor {time} beginnt', streakNone: 'Matches verketten (unter 10 Min Pause): +10 % ab dem 2., bis +50 %.', online: 'Online zahlt ein Match das Doppelte.' },
  pt: { boost: 'Bónus de recruta ×2 ({n}/{of})', title: 'Pagamento de fim de partida', part: 'Participação', win: 'Vitória', draw: 'Empate', perf: 'Desempenho', streak: 'Série de partidas +{pct} %', first: 'Primeira vitória do dia', solo: 'Partida offline ×0,5', total: 'Total', none: 'Sair antes do fim não rende nada e quebra a série.', goal: 'Faltam {n} ₡ para {name}', goalOk: '{name}: já podes comprar ({n} ₡)', acc: 'Nível {lv}: {what}', accBuy: ' · ou {what} já por {n} ₡', streakNext: 'Série: a próxima partida rende +{pct} % se começar antes de {time}', streakMax: 'Série no máximo: +{pct} % se a próxima partida começar antes de {time}', streakNone: 'Encadeia partidas (menos de 10 min entre elas): +10 % na 2.ª, até +50 %.', online: 'Online, uma partida rende o dobro.' },
  it: { boost: 'Bonus recluta ×2 ({n}/{of})', title: 'Pagamento di fine partita', part: 'Partecipazione', win: 'Vittoria', draw: 'Pareggio', perf: 'Prestazione', streak: 'Serie di partite +{pct} %', first: 'Prima vittoria del giorno', solo: 'Partita offline ×0,5', total: 'Totale', none: 'Uscire prima della fine non dà nulla e spezza la serie.', goal: 'Ancora {n} ₡ per {name}', goalOk: '{name}: puoi comprarlo ({n} ₡)', acc: 'Livello {lv}: {what}', accBuy: ' · o {what} subito per {n} ₡', streakNext: 'Serie: la prossima partita dà +{pct} % se inizia prima delle {time}', streakMax: 'Serie al massimo: +{pct} % se la prossima partita inizia prima delle {time}', streakNone: 'Concatena le partite (meno di 10 min tra l’una e l’altra): +10 % dalla 2ª, fino a +50 %.', online: 'Online, una partita paga il doppio.' },
};
const tx = (lang, k, p) => { let s = (TXT[lang] || TXT.fr)[k] ?? TXT.fr[k] ?? k; if (p) for (const q of Object.keys(p)) s = s.split('{' + q + '}').join(String(p[q])); return s; };
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/* ---------- the next goal ---------- */
/** Cheapest item bought with credits that the player does not own yet: { name, cost, missing } or null. missing > 0: « encore N ₡ pour ». */
export function nextGoal(profile, lang = 'fr', nameOf) {
  let best = null, cheap = null; const cr = profile.data.cr | 0;
  const look = (kind, id, name) => {
    let q; try { q = profile.quote(kind, id); } catch { return; }
    if (!q || !q.known || q.mine || q.notSold || q.cur !== 'credits' || !(q.cost > 0) || q.passTier != null || q.exclusive) return;
    const c = { name, cost: q.cost, missing: Math.max(0, q.cost - cr) };
    if (c.missing > 0) { if (!best || c.cost < best.cost) best = c; } else if (!cheap || c.cost < cheap.cost) cheap = c;
  };
  const nm = (o, fallback) => { try { const v = nameOf ? nameOf(o) : ''; return v || fallback; } catch { return fallback; } };
  for (const o of OUTFITS) look('outfit', o.id, nm(o, o.name));
  if (Array.isArray(globalThis.FZOutfitSets)) for (const o of globalThis.FZOutfitSets) look('outfit', o.id, nm(o, o.colorway ? `${o.name} ${o.colorway}` : o.name));
  for (const f of FINISHES) look('finish', f.id, finishName(f, lang));
  return best || cheap;
}
/** The next accessory / equipment unlock: { level, what, buyName, buyPrice } or null. */
export function nextAccessory(profile, lang = 'fr') {
  const nr = nextReward(profile.level); if (!nr) return null;
  const what = nr.rewards.map(r => rewardName(lang, r)).join(', ');
  const att = nr.rewards.find(r => r.type === 'att' && ATTACHMENTS[r.id] && attPrice(r.id) > 0);
  return { level: nr.level, what, buyName: att ? rewardName(lang, att) : '', buyPrice: att ? attPrice(att.id) : 0 };
}

/* ---------- the block ---------- */
let cssDone = false;
const CSS = `.fzp{display:grid;gap:8px;width:100%;padding:14px 16px;text-align:left;background:var(--panel,#16191b);border:1px solid var(--line,#2c3236);box-sizing:border-box}
.fzp h3{margin:0 0 2px;font-size:14px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--dim,#9aa3a8)}
.fzp-r{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:17px;font-weight:600;opacity:0;transform:translateY(4px);transition:opacity .22s,transform .22s}
.fzp-r.is-on{opacity:1;transform:none}
.fzp-r b{font-variant-numeric:tabular-nums;font-weight:800;color:var(--amber,#e8a628);white-space:nowrap}
.fzp-r.is-neg b{color:var(--dim,#9aa3a8)}
.fzp-r.is-tot{margin-top:2px;padding-top:8px;border-top:1px solid var(--line,#2c3236);font-size:21px;font-weight:800}
.fzp-r.is-tot b{font-size:26px}
.fzp-g{display:grid;gap:5px;margin-top:4px;padding-top:8px;border-top:1px solid var(--line,#2c3236);opacity:0;transition:opacity .3s}
.fzp-g.is-on{opacity:1}
.fzp-g p{margin:0;font-size:15px;line-height:1.35;color:var(--text,#e6e9ea)}
.fzp-g p.is-dim{color:var(--dim,#9aa3a8);font-size:14px}
.fzp-g p::before{content:'\\25B8';margin-right:7px;color:var(--amber,#e8a628)}
@media (max-width:520px){.fzp{padding:12px}.fzp-r{font-size:16px}.fzp-r.is-tot b{font-size:23px}}
@media (prefers-reduced-motion:reduce){.fzp-r,.fzp-g{transition:none}}`;
function injectCss() { if (cssDone || typeof document === 'undefined') return; cssDone = true; const s = document.createElement('style'); s.id = 'fzp-style'; s.textContent = CSS; document.head.appendChild(s); }
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function payoutBlock({ result, profile, lang = 'fr', nameOf, now = Date.now() }) {
  const pay = result && result.payout; if (!pay || pay.dup) return null;
  injectCss();
  const root = mk('section', 'fzp'); root.setAttribute('data-fid', 'end:payout'); root.setAttribute('aria-label', tx(lang, 'title'));
  root.appendChild(mk('h3', '', tx(lang, 'title')));
  const rows = [];
  const sign = v => (v < 0 ? '−' : '+') + fmt(Math.abs(v)) + ' ₡';
  for (const l of pay.lines) {
    const label = tx(lang, l.k, { pct: l.pct, n: l.n, of: l.of });
    const r = mk('div', 'fzp-r' + (l.v < 0 ? ' is-neg' : '')), b = mk('b', '', sign(0)); r.setAttribute('data-pay', l.k);
    r.append(mk('span', '', label), b); root.appendChild(r); rows.push({ r, b, v: l.v });
  }
  const tot = mk('div', 'fzp-r is-tot'), tb = mk('b', '', '0 ₡'); tot.setAttribute('data-pay', 'total'); tot.append(mk('span', '', tx(lang, 'total')), tb); root.appendChild(tot);
  // what comes next
  const goal = mk('div', 'fzp-g'); goal.setAttribute('data-fid', 'end:goal');
  try {
    const g = nextGoal(profile, lang, nameOf);
    if (g) goal.appendChild(mk('p', '', g.missing > 0 ? tx(lang, 'goal', { n: fmt(g.missing), name: g.name }) : tx(lang, 'goalOk', { n: fmt(g.cost), name: g.name })));
    const a = nextAccessory(profile, lang);
    if (a) goal.appendChild(mk('p', '', tx(lang, 'acc', { lv: a.level, what: a.what }) + (a.buyPrice ? tx(lang, 'accBuy', { what: a.buyName, n: fmt(a.buyPrice) }) : '')));
    const s = streakInfo(profile, now);
    if (pay.left) goal.appendChild(mk('p', 'is-dim', tx(lang, 'none')));
    else if (s.active) { const time = new Date(s.until).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }); goal.appendChild(mk('p', '', tx(lang, s.nextPct >= 50 ? 'streakMax' : 'streakNext', { pct: s.nextPct, time }))); }
    else goal.appendChild(mk('p', 'is-dim', tx(lang, 'streakNone')));
    if (!pay.online) goal.appendChild(mk('p', 'is-dim', tx(lang, 'online')));
  } catch (e) { /* the goals are a nicety: the breakdown stands alone */ }
  if (goal.childNodes.length) root.appendChild(goal);

  const finalize = () => { for (const q of rows) { q.r.classList.add('is-on'); q.b.textContent = sign(q.v); } tot.classList.add('is-on'); tb.textContent = '+' + fmt(pay.total) + ' ₡'; goal.classList.add('is-on'); };
  let reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* no matchMedia */ }
  if (pay.shown || reduced) { finalize(); pay.shown = true; return root; }
  pay.shown = true;
  // sequence: one line every ~330 ms, each counting up over ~300 ms, then the total, then the goals
  const timers = []; let k = 0, run = 0;
  const alive = () => root.isConnected !== false;
  const count = (el, to, fmtFn, ms, done) => { const t0 = performance.now(); const id = setInterval(() => { if (!alive()) { clearInterval(id); return; } const p = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - p, 3); el.textContent = fmtFn(to * e); if (p >= 1) { clearInterval(id); if (done) done(); } }, 30); timers.push(id); };
  const step = () => {
    if (!alive() && run > 0) return; run++;
    if (k < rows.length) { const q = rows[k++]; q.r.classList.add('is-on'); count(q.b, q.v, v => sign(Math.round(v)), 300); timers.push(setTimeout(step, 330)); return; }
    tot.classList.add('is-on'); count(tb, pay.total, v => '+' + fmt(v) + ' ₡', 520, () => { tb.textContent = '+' + fmt(pay.total) + ' ₡'; goal.classList.add('is-on'); });
  };
  timers.push(setTimeout(step, 120));
  // safety: whatever happens, the final numbers are there after 4 s
  timers.push(setTimeout(() => { if (alive()) finalize(); }, 4000));
  return root;
}

/** A short suffix for the « REJOUER » button: the streak bonus the next match would carry ('' when there is none). The streak itself needs nothing: it is kept by the 10-minute window. */
export function againHint(profile, lang = 'fr', now = Date.now()) {
  try { const s = streakInfo(profile, now); return s.active ? ` · +${s.nextPct} %` : ''; } catch { return ''; }
}
