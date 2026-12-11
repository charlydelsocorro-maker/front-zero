// FRONT ZÉRO — FRONT+ monthly camouflage [front-plus]: one weapon finish per calendar month (Paris time), given at once to every FRONT+ account
// for each month it PAID (plus-server.js), shared by the browser and the server. No import/export on purpose (like exclusive-data.js): the server
// loads it with require(); the browser does `import './plus-camo.js?v=rc10.23'` then reads globalThis.FZPlusCamo.
// Ids: s0_plus_<yyyy><mm> (e.g. s0_plus_202612). The « s<n>_ » shape is the one cosmetics.js (PASS_ID, registerFinishes, cleanCos) and the game
// server (FIN_PASS) already accept for finishes added by a module: no change there. Ownership: the server wallet (wallet-server.js w.own), so the
// camo is really owned (and shown to the others) even when data.js TEST_UNLOCK_ALL is false; the page mirrors it (eclats-wallet.js).
// Looks: existing pattern generators of weapon-skins.js only (no new texture code, no new shader), 12 palettes, one per calendar month.
(function (root) {
  'use strict';
  const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
  const RE = /^s0_plus_(20\d{2})(0[1-9]|1[0-2])$/;
  const FIRST = Object.freeze({ y: 2026, m: 12 });       // FRONT+ opens in December 2026
  const MONTHS = [
    ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
    ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
    ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
    ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'],
  ];
  /* one look per calendar month: pattern (weapon-skins.js), colours darkest first, accent, and its word in the six languages */
  const LOOK = [
    { pattern: 'facet', c: [0x141c26, 0x2f4458, 0x8fa9bf, 0xe6eef4], accent: 0xf2d27a, w: ['Givre royal', 'Royal Frost', 'Escarcha real', 'Königsfrost', 'Geada real', 'Brina reale'] },
    { pattern: 'crackle', c: [0x0b0706, 0x2a110a, 0x6b2410, 0xff7a2e], accent: 0xffc36a, w: ['Braise noire', 'Black Ember', 'Brasa negra', 'Schwarze Glut', 'Brasa negra', 'Brace nera'] },
    { pattern: 'woodland', c: [0x101a10, 0x24402a, 0x4f7a3a, 0xa8d06a], accent: 0xe8c860, w: ['Sève', 'Sap', 'Savia', 'Saft', 'Seiva', 'Linfa'] },
    { pattern: 'shatter', c: [0x1c2329, 0x2f4450, 0x5f8a9a, 0xcfe6ec], accent: 0xf0ae2e, w: ['Averse', 'Downpour', 'Aguacero', 'Platzregen', 'Aguaceiro', 'Acquazzone'] },
    { pattern: 'tiger', c: [0x140808, 0x4a1010, 0xa82020, 0xe8c9a0], accent: 0xf2d27a, w: ['Coquelicot', 'Poppy', 'Amapola', 'Mohn', 'Papoila', 'Papavero'] },
    { pattern: 'topo', c: [0x3a2a14, 0x7a5a2a, 0xc69a4a, 0xf2deaa], accent: 0xfff0b8, w: ['Dune d’or', 'Golden Dune', 'Duna de oro', 'Goldene Düne', 'Duna de ouro', 'Duna d’oro'] },
    { pattern: 'veined', c: [0x07080c, 0x161a26, 0x2e3550, 0x8fb0ff], accent: 0xcfe0ff, w: ['Orage', 'Thunderstorm', 'Tormenta', 'Gewitter', 'Trovoada', 'Temporale'] },
    { pattern: 'heat', c: [0x1a0a06, 0x6a2a12, 0xd0682a, 0xffd27a], accent: 0xffe3a0, w: ['Fournaise', 'Furnace', 'Horno', 'Glutofen', 'Fornalha', 'Fornace'] },
    { pattern: 'splinter', c: [0x14080f, 0x3a1630, 0x6a2a52, 0xc79ab8], accent: 0xe8bf5a, w: ['Vendange', 'Harvest', 'Vendimia', 'Weinlese', 'Vindima', 'Vendemmia'] },
    { pattern: 'mottle', c: [0x2a160c, 0x5c2e14, 0x9a5424, 0xd8a060], accent: 0x2fd6d8, w: ['Rouille', 'Rust', 'Óxido', 'Rost', 'Ferrugem', 'Ruggine'] },
    { pattern: 'digital', c: [0x23272a, 0x3e4549, 0x6c7579, 0xb8c0c2], accent: 0xf0ae2e, w: ['Brume', 'Mist', 'Bruma', 'Nebel', 'Bruma', 'Bruma'] },
    { pattern: 'gilded', c: [0x0a1626, 0x1c3554, 0x6a8fb8, 0xf4e6b0], accent: 0xf2d27a, w: ['Étoile polaire', 'Pole Star', 'Estrella polar', 'Polarstern', 'Estrela polar', 'Stella polare'] },
  ];
  const pad = n => String(n).padStart(2, '0');
  const idOf = (y, m) => `s0_plus_${y}${pad(m)}`;
  const isCamo = id => typeof id === 'string' && RE.test(id) && monthOf(id) >= FIRST.y * 12 + FIRST.m - 1;
  /** id -> month index y * 12 + (m - 1), or -1 */
  function monthOf(id) { const x = RE.exec(typeof id === 'string' ? id : ''); return x ? Number(x[1]) * 12 + Number(x[2]) - 1 : -1; }
  /** The calendar month (Paris time) of a moment: { y, m (1..12) }. */
  let parisMonthFmt = null;       // [fuite-intl] 11/12: made once (see mail-server.js parisHour)
  function parisMonth(t) {
    try {
      const p = (parisMonthFmt || (parisMonthFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }))).formatToParts(new Date(t));
      return { y: Number(p.find(x => x.type === 'year').value), m: Number(p.find(x => x.type === 'month').value) };
    } catch { const d = new Date(t); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 }; }
  }
  /** The camo of the month a moment falls in (Paris time). */
  const idAt = t => { const p = parisMonth(t); return idOf(p.y, p.m); };
  const li = lang => { const i = LANGS.indexOf(lang); return i < 0 ? 0 : i; };
  /** « FRONT+ Étoile polaire · Décembre 2026 » (each language; at most 40 characters: the month word is dropped first when longer). */
  function names(id) {
    const k = monthOf(id); if (k < 0) return null;
    const y = Math.floor(k / 12), m = k % 12, L = LOOK[m];
    return LANGS.map((_, i) => { const full = `FRONT+ ${L.w[i]} · ${MONTHS[i][m]} ${y}`; return full.length <= 40 ? full : `FRONT+ · ${MONTHS[i][m]} ${y}`; });
  }
  /** The finish definition of a camo id, in the shape cosmetics.js registerFinishes takes, or null. */
  function def(id) {
    if (!isCamo(id)) return null;
    const k = monthOf(id), L = LOOK[k % 12];
    return { id, pattern: L.pattern, rarity: 'legendary', c: L.c.slice(), accent: L.accent, n: names(id), level: 1, source: 'plus', season: null, price: null, picture: false };
  }
  /** Every camo id from December 2026 to the month after `t` (the page registers these; the server lists them as premium ids). */
  function ids(t) {
    const p = parisMonth(Number.isFinite(t) ? t : Date.now()), last = p.y * 12 + p.m, out = [];
    for (let k = FIRST.y * 12 + FIRST.m - 1; k <= last && out.length < 600; k++) out.push(idOf(Math.floor(k / 12), k % 12 + 1));
    return out;
  }
  const defs = t => ids(t).map(def);
  /** « Décembre 2026 » (the month of a camo id, in a language). */
  function monthName(id, lang) { const k = monthOf(id); return k < 0 ? '' : `${MONTHS[li(lang)][k % 12]} ${Math.floor(k / 12)}`; }
  const name = (id, lang) => { const n = names(id); return n ? n[li(lang)] : String(id || ''); };

  const api = Object.freeze({ LANGS, RE, FIRST, isCamo, idOf, idAt, parisMonth, def, defs, ids, name, monthName });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZPlusCamo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
