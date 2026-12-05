// FRONT ZÉRO — exclusive items: what only the server can give (season podium of the living front, exclusive profile pictures), shared by the
// browser and the server. No import/export on purpose (like avatar-data.js): the server loads it with require(); the browser does
// `import './exclusive-data.js?v=rc10.11'` then reads globalThis.FZExclusiveData.
// The server keeps, per account, the authoritative list of exclusive grants (account record `excl`, account-store.js). With it:
//   - PUT /api/me strips every exclusive id the account was not granted (owned lists, worn outfit, worn finishes, picture);
//   - the game server shows an exclusive outfit or finish to the other players only for an account that owns it (anybody else: the default);
//   - only the owners (FZ_ADMINS) grant or revoke one by hand (admin edit); the season close grants the podium's automatically.
// Ids, by season n (1..999):
//   front-s<n>-champion       outfit of the 1st of season n                 (« ultra détaillée », one owner per season)
//   fin-front-s<n>-vice       weapon finish of the 2nd, usable on every weapon
//   champion-s<n>, vice-champion-s<n>, podium-s<n>   titles of the 1st, 2nd, 3rd (shown next to the pseudo, chosen by the player)
//   laurier                   profile picture of every podium (avatar-data.js, lock excl 'front'); pionnier: early players (excl 'pioneer')
// SEASONS lists the seasons whose items exist in the game (shipped). A season that is not listed, or an item not shipped yet, is granted as a
// placeholder (« récompense à venir »): the grant is recorded as pending and converted (the item given) when a later version ships it.
// To ship season n's items: add its row below with shipped: true (and the picture paths); a server restart converts the pending grants.
(function (root) {
  'use strict';
  const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
  const RE = { outfit: /^front-s([1-9]\d{0,2})-champion$/, finish: /^fin-front-s([1-9]\d{0,2})-vice$/, title: /^(champion|vice-champion|podium)-s([1-9]\d{0,2})$/ };
  const AVATARS = Object.freeze({ laurier: 'front', pionnier: 'pioneer' });       // avatar-data.js { excl } pictures
  const PODIUM_AVATAR = 'laurier', EC_THIRD = 2000;
  const SEASONS = Object.freeze([
    Object.freeze({ n: 1, outfit: 'front-s1-champion', fin: 'fin-front-s1-vice', shipped: Object.freeze({ outfit: true, fin: true }),
      pic: Object.freeze({ outfit: 'outfit-shots/front-s1-champion.webp', fin: 'weapon-shots/fin-fin-front-s1-vice.webp' }) }),
  ]);
  const TITLE_KIND = ['champion', 'vice-champion', 'podium'];       // rank 1, 2, 3
  const TITLE_N = {       // the same words as titles-data.js (the badges of season 1), for every season
    champion: ['Champion du Front · Saison {n}', 'Front Champion · Season {n}', 'Campeón del Frente · Temporada {n}', 'Champion der Front · Saison {n}', 'Campeão da Frente · Temporada {n}', 'Campione del Fronte · Stagione {n}'],
    'vice-champion': ['Vice-champion du Front · Saison {n}', 'Front Runner-up · Season {n}', 'Subcampeón del Frente · Temporada {n}', 'Vizechampion der Front · Saison {n}', 'Vice-campeão da Frente · Temporada {n}', 'Vicecampione del Fronte · Stagione {n}'],
    podium: ['Podium du Front · Saison {n}', 'Front Podium · Season {n}', 'Podio del Frente · Temporada {n}', 'Podium der Front · Saison {n}', 'Pódio da Frente · Temporada {n}', 'Podio del Fronte · Stagione {n}'],
  };
  const TITLE_S = {
    champion: ['Champion · S{n}', 'Champion · S{n}', 'Campeón · T{n}', 'Champion · S{n}', 'Campeão · T{n}', 'Campione · S{n}'],
    'vice-champion': ['Vice-champion · S{n}', 'Runner-up · S{n}', 'Subcampeón · T{n}', 'Vizechampion · S{n}', 'Vice-campeão · T{n}', 'Vicecampione · S{n}'],
    podium: ['Podium · S{n}', 'Podium · S{n}', 'Podio · T{n}', 'Podium · S{n}', 'Pódio · T{n}', 'Podio · S{n}'],
  };
  const TITLE_COLOR = { champion: '#f2c14e', 'vice-champion': '#d6dde6', podium: '#d99a5b' };       // gold, silver, bronze
  const ITEM_N = {
    outfit: ['Tenue du Champion · S{n}', 'Champion’s uniform · S{n}', 'Uniforme del Campeón · T{n}', 'Uniform des Champions · S{n}', 'Uniforme do Campeão · T{n}', 'Uniforme del Campione · S{n}'],
    finish: ['Camouflage Vice-champion · S{n}', 'Runner-up camo · S{n}', 'Camuflaje Subcampeón · T{n}', 'Vizechampion-Tarnung · S{n}', 'Camuflagem Vice-campeão · T{n}', 'Mimetica Vicecampione · S{n}'],
    avatar: { laurier: ['Laurier du front', 'Front laurel', 'Laurel del frente', 'Frontlorbeer', 'Louro da frente', 'Alloro del fronte'], pionnier: ['Pionnier', 'Pioneer', 'Pionero', 'Pionier', 'Pioneiro', 'Pioniere'] },
  };
  const li = lang => { const i = LANGS.indexOf(lang); return i < 0 ? 0 : i; };
  const fill = (s, n) => String(s).replace('{n}', String(n));

  /** 'outfit' | 'finish' | 'title' | 'avatar' | null */
  function kindOf(id) {
    if (typeof id !== 'string' || id.length > 48) return null;
    if (Object.prototype.hasOwnProperty.call(AVATARS, id)) return 'avatar';
    if (RE.outfit.test(id)) return 'outfit';
    if (RE.finish.test(id)) return 'finish';
    if (RE.title.test(id)) return 'title';
    return null;
  }
  const isExclusive = id => kindOf(id) !== null;
  /** The season number of a season item or title, else null. */
  function seasonOf(id) {
    if (typeof id !== 'string') return null;
    let m = RE.outfit.exec(id) || RE.finish.exec(id); if (m) return Number(m[1]);
    m = RE.title.exec(id); return m ? Number(m[2]) : null;
  }
  /** Podium rank a title stands for (1, 2, 3), else 0. */
  function titleRank(id) { const m = RE.title.exec(typeof id === 'string' ? id : ''); return m ? TITLE_KIND.indexOf(m[1]) + 1 : 0; }
  const titleOf = (n, rank) => `${TITLE_KIND[rank - 1]}-s${n}`;

  /** Season n's podium items: { n, outfit: {id, shipped, pic}, finish: {id, shipped, pic}, titles: [1st, 2nd, 3rd], avatar, ec } */
  function season(n) {
    n = Math.max(1, Math.min(999, Math.floor(Number(n) || 1)));
    const row = SEASONS.find(s => s.n === n) || null;
    const out = row ? row.outfit : `front-s${n}-champion`, fin = row ? row.fin : `fin-front-s${n}-vice`;
    return {
      n,
      outfit: { id: out, shipped: !!(row && row.shipped && row.shipped.outfit), pic: row && row.pic ? row.pic.outfit || null : null },
      finish: { id: fin, shipped: !!(row && row.shipped && row.shipped.fin), pic: row && row.pic ? row.pic.fin || null : null },
      titles: [titleOf(n, 1), titleOf(n, 2), titleOf(n, 3)], avatar: PODIUM_AVATAR, ec: EC_THIRD,
    };
  }
  /** What rank 1, 2 or 3 of season n receives: [{ kind: 'outfit' | 'finish' | 'title' | 'avatar' | 'ec', id?, value?, pending? }]. */
  function rewards(n, rank) {
    const s = season(n), out = [];
    if (rank === 1) out.push({ kind: 'outfit', id: s.outfit.id, ...(s.outfit.shipped ? null : { pending: true }) });
    if (rank === 2) out.push({ kind: 'finish', id: s.finish.id, ...(s.finish.shipped ? null : { pending: true }) });
    if (rank === 3) out.push({ kind: 'ec', value: s.ec });
    if (rank >= 1 && rank <= 3) out.push({ kind: 'title', id: s.titles[rank - 1] }, { kind: 'avatar', id: s.avatar });
    return out;
  }
  /** Is this item in the game yet? Titles and pictures always are; a season outfit or finish only once its season row says so. */
  function shipped(id) {
    const k = kindOf(id); if (!k) return false;
    if (k === 'title' || k === 'avatar') return true;
    const s = season(seasonOf(id)); return k === 'outfit' ? s.outfit.id === id && s.outfit.shipped : s.finish.id === id && s.finish.shipped;
  }
  /** The title's words (short: the compact form for lists and the lobby). */
  function titleName(id, lang, short) { const m = RE.title.exec(typeof id === 'string' ? id : ''); const T = short ? TITLE_S : TITLE_N; return m ? fill(T[m[1]][li(lang)] || T[m[1]][0], m[2]) : ''; }
  function titleColor(id) { const m = RE.title.exec(typeof id === 'string' ? id : ''); return m ? TITLE_COLOR[m[1]] : '#e9e1c9'; }
  function itemName(id, lang) {
    const k = kindOf(id); if (!k) return String(id || '');
    if (k === 'title') return titleName(id, lang);
    if (k === 'avatar') return ITEM_N.avatar[id][li(lang)] || ITEM_N.avatar[id][0];
    return fill(ITEM_N[k][li(lang)] || ITEM_N[k][0], seasonOf(id));
  }

  const api = Object.freeze({ LANGS, AVATARS, PODIUM_AVATAR, EC_THIRD, SEASONS, TITLE_KIND, kindOf, isExclusive, seasonOf, titleRank, titleOf, season, rewards, shipped, titleName, titleColor, itemName });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZExclusiveData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
