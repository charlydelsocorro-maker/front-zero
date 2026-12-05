'use strict';
/* FRONT ZÉRO — [visites] site visit statistics for the admins (ADMIN › VISITES), server side. Required by server/server.js (at the game root, like
   stats-server.js); without it: no visit is counted and nothing else changes. First-party only: the pages talk to this server, no third party.
   What the pages send (site-visits.js), a few small beacons per page load:
     POST /api/visit {e:'v', v, p, r, us, um, uc, s, d, w, l, z, a, ret, in, wd}   -> 204   the page was opened (once per page load)
     POST /api/visit {e:'h'|'s'|'x', v, t, st}                                      -> 204   heartbeat (60 s, visible tab), a step reached, page hidden / left
       v: a random id made by the page for this load only (kept in its memory, never stored); p: the path; r: the referrer HOST only ('' none, 'self'
       this site); us / um / uc: utm_source / utm_medium / utm_campaign; s: the short ?s= code; d: phone | tablet | computer; w: screen width bucket
       0-5; l: language; z: time zone (an approximate country); a: installed app; ret: the browser already had the game's own data before this load;
       in: signed in at load; wd: navigator.webdriver; t: seconds the page was visible; st: the steps reached (bits: 1 solo match, 2 online room
       created or joined, 4 signed in or account made during the visit, 8 account made, 16 shop opened, 32 payment page opened).
   Accepted as application/json or text/plain (navigator.sendBeacon). The address and the user agent are read, never written: the user agent gives
   the system, the browser, the in-app browser (TikTok, Instagram...: they often send no referrer) and the robots, counted apart; the unique visitors
   of a day are a truncated keyed hash of (address + user agent) with a random salt of the day. The salt lives in memory only, changes at midnight
   (Paris) and on a restart (a small overcount), and is never written anywhere.
   Kept in <data dir>/visits/ (atomic writes): days-YYYY-MM.json (one aggregate per day, Paris time; 25 months at most, then removed) and
   raw-YYYY-MM-DD.jsonl (the events, without address, user agent or hash; 14 days at most).
   Admin view (owners and named admins, the ADMIN › STATS rule: account-server.js adminOf):
     GET /api/admin/visits?days=1|7|30|90       -> totals, live (pages open in the last 5 minutes), per day, per hour, sources, campaigns, countries...
     GET /api/admin/visits/csv?days=1|7|30|90   -> { name, csv }   French headers, ';' separator, decimal comma
   Limits: per address 2 events/s (burst 60) and 1 new visit / 20 s (burst 20); per visit 1 update / 5 s (burst 8); every page together 50 events/s
   (burst 500); admin reads 2/s (burst 20) per address. Bodies of 1 KB at most. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const DAY = 864e5, RAW_DAYS = 14, KEEP_MONTHS = 25, MAX_BODY = 1024, LIVE_MS = 5 * 60e3, STATE_MS = 6 * 3600e3, MAX_STATES = 50000, MAX_SEEN = 400000, T_MAX = 4 * 3600;
const STEPS = [['solo', 1], ['online', 2], ['acct', 4], ['new', 8], ['shop', 16], ['pay', 32]], BIT = Object.fromEntries(STEPS);
const FUNNEL = ['online', 'acct', 'shop', 'pay'];       // in this order; « kept »: reached this step AND the one before (the visit for the first). [en-ligne] no 'solo' step any more: every match is online (the bit stays readable in old days)
const DEVS = new Set(['phone', 'tablet', 'computer']);
const DUR = [[10, '0'], [30, '10'], [60, '30'], [180, '60'], [600, '180'], [1800, '600'], [Infinity, '1800']];
const durKey = s => DUR.find(([lim]) => s < lim)[1];
const CAP = { src: 40, host: 200, camp: 100, cc: 250, dev: 8, os: 12, br: 40, lang: 60, sw: 8, pg: 50, nr: 4, db: 8 };
const ID_RE = /^[A-Za-z0-9_-]{16}$/, PATH_RE = /^\/[A-Za-z0-9._~/-]{0,63}$/, HOST_RE = /^(?=.{1,100}$)[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?)*$/,
  UTM_RE = /^[a-z0-9._+-]{1,40}$/, CODE_RE = /^[a-z0-9_-]{1,16}$/, LANG_RE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i, TZ_RE = /^(?:UTC|GMT|[A-Za-z_]{2,20}(?:\/[A-Za-z0-9_+-]{1,30}){1,2})$/, DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const fmtDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtHour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
const dayKey = t => fmtDay.format(new Date(t));       // YYYY-MM-DD, Paris time
const hourOf = t => (parseInt(fmtHour.format(new Date(t)), 10) || 0) % 24;
const dayNum = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / DAY);
const keyOf = n => new Date(n * DAY).toISOString().slice(0, 10);

/* ---------- what a user agent says (read, never kept) ---------- */
const BOT_RE = /bot\b|bot\/|bot;|crawl|spider|slurp|scrap|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|preview|prerender|facebookexternalhit|facebookcatalog|meta-externalagent|embedly|quora link|whatsapp\/|google-inspectiontool|googleother|feedfetcher|mediapartners|python|curl\/|wget|httpclient|okhttp|go-http-client|node-fetch|undici|axios|java\/|libwww|puppeteer|playwright|phantomjs|selenium|webdriver/i;
const isBot = ua => !ua || ua.length < 12 || (BOT_RE.test(ua) && !/cubot/i.test(ua));
const IAB = [['tiktok', /musical_ly|bytedancewebview|bytelocale|tiktok|trill_|aweme/i], ['instagram', /instagram/i], ['facebook', /fban\/|fbav\/|fb_iab|fbios|fb4a|messengerforios|messengerlite|orca-android/i],
  ['snapchat', /snapchat/i], ['x', /twitter(?!bot)|twitterandroid/i], ['discord', /discord(?!bot)/i], ['reddit', /reddit(?!bot)/i], ['linkedin', /linkedinapp/i], ['pinterest', /pinterest(?!bot)/i], ['telegram', /telegram(?!bot)/i]];
const iabOf = ua => { for (const [k, re] of IAB) if (re.test(ua)) return k; return null; };
function osOf(ua, dev) {
  if (/windows phone/i.test(ua)) return 'other';
  if (/windows nt|win64|win32/i.test(ua)) return 'windows';
  if (/iphone|ipod/i.test(ua)) return 'ios';
  if (/ipad/i.test(ua)) return 'ipados';
  if (/android/i.test(ua)) return 'android';
  if (/cros/i.test(ua)) return 'chromeos';
  if (/macintosh|mac os x/i.test(ua)) return dev === 'computer' ? 'macos' : 'ipados';       // an iPad says « Macintosh »: the page saw a touch screen
  if (/linux|x11/i.test(ua)) return 'linux';
  return 'other';
}
function brOf(ua, iab) {
  if (iab) return 'app:' + iab;
  if (/edg(e|a|ios)?\//i.test(ua)) return 'edge';
  if (/opr\/|opera|opt\//i.test(ua)) return 'opera';
  if (/samsungbrowser/i.test(ua)) return 'samsung';
  if (/yabrowser/i.test(ua)) return 'yandex';
  if (/ucbrowser/i.test(ua)) return 'uc';
  if (/firefox\/|fxios/i.test(ua)) return 'firefox';
  if (/crios|chrome\/|chromium/i.test(ua)) return 'chrome';
  if (/safari\//i.test(ua) || (/applewebkit/i.test(ua) && /mobile\//i.test(ua))) return 'safari';
  return 'other';
}

/* ---------- where the visit comes from ---------- */
const CODES = { tt: 'tiktok', tiktok: 'tiktok', yt: 'youtube', youtube: 'youtube', ig: 'instagram', insta: 'instagram', instagram: 'instagram', x: 'x', tw: 'x', twitter: 'x',
  fb: 'facebook', facebook: 'facebook', meta: 'facebook', sc: 'snapchat', snap: 'snapchat', snapchat: 'snapchat', rd: 'reddit', reddit: 'reddit', dc: 'discord', discord: 'discord',
  ttv: 'twitch', twitch: 'twitch', google: 'google', bing: 'bing', li: 'linkedin', linkedin: 'linkedin', pin: 'pinterest', pinterest: 'pinterest', tg: 'telegram', telegram: 'telegram', wa: 'whatsapp', whatsapp: 'whatsapp' };
const HOSTS = [
  [/(^|\.)tiktok\.com$|^com\.zhiliaoapp\.musically$|^com\.ss\.android\.ugc\.trill$/, 'tiktok'], [/(^|\.)youtube\.com$|^youtu\.be$|^com\.google\.android\.youtube$/, 'youtube'],
  [/(^|\.)instagram\.com$|^com\.instagram\.android$/, 'instagram'], [/^t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$|^com\.twitter\.android$/, 'x'],
  [/(^|\.)facebook\.com$|^fb\.com$|^fb\.me$|(^|\.)messenger\.com$|^com\.facebook\.(katana|orca|lite)$/, 'facebook'], [/(^|\.)snapchat\.com$|^com\.snapchat\.android$/, 'snapchat'],
  [/(^|\.)reddit\.com$|^redd\.it$|^com\.reddit\.frontpage$/, 'reddit'], [/(^|\.)discord(app)?\.com$|^discord\.gg$|^com\.discord$/, 'discord'], [/(^|\.)twitch\.tv$|^tv\.twitch\.android\.app$/, 'twitch'],
  [/(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\.android$/, 'linkedin'], [/(^|\.)pinterest\.[a-z.]+$|^pin\.it$/, 'pinterest'], [/^t\.me$|(^|\.)telegram\.org$|^org\.telegram\.messenger$/, 'telegram'],
  [/(^|\.)whatsapp\.com$|^wa\.me$|^com\.whatsapp$/, 'whatsapp'], [/^google\.[a-z]{2,3}(\.[a-z]{2})?$|^news\.google\.com$|^com\.google\.android\.googlequicksearchbox$/, 'google'], [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)(duckduckgo\.com|qwant\.com|ecosia\.org|startpage\.com|yandex\.[a-z.]+|baidu\.com|lilo\.org|search\.brave\.com|yahoo\.com|naver\.com|seznam\.cz|ask\.com|aol\.com)$/, 'search']];
function sourceOf(b, iab) {
  const code = (b.us && CODES[b.us]) || (b.s && CODES[b.s]) || null;
  if (code) return { k: code };
  if (b.us || b.s) return { k: 'utm' };       // a campaign tag nobody knows: still a campaign
  if (b.r === 'self') return { k: 'internal' };
  if (b.r) { for (const [re, k] of HOSTS) if (re.test(b.r)) return { k }; return { k: 'site', host: b.r }; }
  if (iab) return { k: iab };       // in-app browsers often hide the referrer: their user agent still says where the visitor is
  return { k: 'direct' };
}
const campOf = b => { const u = b.us || b.um || b.uc ? [b.us || '-', b.um || '-', b.uc || '-'].join('|') : ''; return u + (b.s ? (u ? ' ' : '') + 's=' + b.s : ''); };

/* ---------- an approximate country: time zone, else the language's region ---------- */
const TZ = new Map();
for (const [cc, zones] of Object.entries({
  FR: 'Europe/Paris', MC: 'Europe/Monaco', BE: 'Europe/Brussels', LU: 'Europe/Luxembourg', CH: 'Europe/Zurich', DE: 'Europe/Berlin Europe/Busingen', AT: 'Europe/Vienna', NL: 'Europe/Amsterdam',
  GB: 'Europe/London Europe/Belfast', IE: 'Europe/Dublin', ES: 'Europe/Madrid Atlantic/Canary Africa/Ceuta', PT: 'Europe/Lisbon Atlantic/Madeira Atlantic/Azores', IT: 'Europe/Rome', VA: 'Europe/Vatican',
  SM: 'Europe/San_Marino', MT: 'Europe/Malta', AD: 'Europe/Andorra', GI: 'Europe/Gibraltar', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', SK: 'Europe/Bratislava', HU: 'Europe/Budapest', SI: 'Europe/Ljubljana',
  HR: 'Europe/Zagreb', BA: 'Europe/Sarajevo', RS: 'Europe/Belgrade', ME: 'Europe/Podgorica', MK: 'Europe/Skopje', AL: 'Europe/Tirane', BG: 'Europe/Sofia', RO: 'Europe/Bucharest', MD: 'Europe/Chisinau',
  UA: 'Europe/Kiev Europe/Kyiv Europe/Uzhgorod Europe/Zaporozhye Europe/Simferopol', BY: 'Europe/Minsk', LT: 'Europe/Vilnius', LV: 'Europe/Riga', EE: 'Europe/Tallinn', FI: 'Europe/Helsinki Europe/Mariehamn',
  SE: 'Europe/Stockholm', NO: 'Europe/Oslo Arctic/Longyearbyen', DK: 'Europe/Copenhagen', IS: 'Atlantic/Reykjavik', FO: 'Atlantic/Faroe', GR: 'Europe/Athens', TR: 'Europe/Istanbul Asia/Istanbul',
  CY: 'Asia/Nicosia Europe/Nicosia Asia/Famagusta', LI: 'Europe/Vaduz', GG: 'Europe/Guernsey', JE: 'Europe/Jersey', IM: 'Europe/Isle_of_Man',
  RU: 'Europe/Moscow Europe/Kaliningrad Europe/Samara Europe/Volgograd Europe/Saratov Europe/Ulyanovsk Europe/Astrakhan Europe/Kirov Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Yakutsk Asia/Vladivostok Asia/Magadan Asia/Kamchatka',
  MA: 'Africa/Casablanca', EH: 'Africa/El_Aaiun', DZ: 'Africa/Algiers', TN: 'Africa/Tunis', LY: 'Africa/Tripoli', EG: 'Africa/Cairo', SN: 'Africa/Dakar', CI: 'Africa/Abidjan', ML: 'Africa/Bamako',
  BF: 'Africa/Ouagadougou', NE: 'Africa/Niamey', GN: 'Africa/Conakry', TG: 'Africa/Lome', BJ: 'Africa/Porto-Novo', NG: 'Africa/Lagos', CM: 'Africa/Douala', GA: 'Africa/Libreville', CG: 'Africa/Brazzaville',
  CD: 'Africa/Kinshasa Africa/Lubumbashi', CF: 'Africa/Bangui', TD: 'Africa/Ndjamena', MR: 'Africa/Nouakchott', ZA: 'Africa/Johannesburg', KE: 'Africa/Nairobi', ET: 'Africa/Addis_Ababa', RW: 'Africa/Kigali',
  BI: 'Africa/Bujumbura', DJ: 'Africa/Djibouti', GH: 'Africa/Accra', AO: 'Africa/Luanda', MZ: 'Africa/Maputo', ZW: 'Africa/Harare', ZM: 'Africa/Lusaka', UG: 'Africa/Kampala', TZ: 'Africa/Dar_es_Salaam',
  SD: 'Africa/Khartoum', NA: 'Africa/Windhoek', MG: 'Indian/Antananarivo', MU: 'Indian/Mauritius', KM: 'Indian/Comoro', RE: 'Indian/Reunion', YT: 'Indian/Mayotte', SC: 'Indian/Mahe', MV: 'Indian/Maldives',
  US: 'America/New_York America/Chicago America/Denver America/Los_Angeles America/Phoenix America/Anchorage America/Detroit America/Boise America/Juneau America/Adak America/Sitka America/Nome America/Menominee Pacific/Honolulu',
  CA: 'America/Toronto America/Montreal America/Vancouver America/Edmonton America/Winnipeg America/Regina America/Halifax America/St_Johns America/Moncton America/Glace_Bay America/Goose_Bay America/Whitehorse America/Yellowknife America/Iqaluit',
  MX: 'America/Mexico_City America/Cancun America/Monterrey America/Tijuana America/Merida America/Chihuahua America/Mazatlan America/Hermosillo', GT: 'America/Guatemala', SV: 'America/El_Salvador',
  HN: 'America/Tegucigalpa', NI: 'America/Managua', CR: 'America/Costa_Rica', PA: 'America/Panama', CU: 'America/Havana', DO: 'America/Santo_Domingo', HT: 'America/Port-au-Prince', JM: 'America/Jamaica',
  PR: 'America/Puerto_Rico', MQ: 'America/Martinique', GP: 'America/Guadeloupe', BL: 'America/St_Barthelemy', MF: 'America/Marigot', GF: 'America/Cayenne', PM: 'America/Miquelon', CO: 'America/Bogota',
  VE: 'America/Caracas', PE: 'America/Lima', EC: 'America/Guayaquil', BO: 'America/La_Paz', CL: 'America/Santiago', PY: 'America/Asuncion', UY: 'America/Montevideo', AR: 'America/Buenos_Aires',
  BR: 'America/Sao_Paulo America/Fortaleza America/Recife America/Bahia America/Belem America/Manaus America/Cuiaba America/Campo_Grande America/Porto_Velho America/Rio_Branco America/Maceio America/Araguaina America/Santarem America/Noronha America/Boa_Vista',
  SR: 'America/Paramaribo', GY: 'America/Guyana', TT: 'America/Port_of_Spain', BB: 'America/Barbados', BS: 'America/Nassau', CW: 'America/Curacao', AW: 'America/Aruba',
  JP: 'Asia/Tokyo', KR: 'Asia/Seoul', KP: 'Asia/Pyongyang', CN: 'Asia/Shanghai Asia/Urumqi Asia/Chongqing Asia/Harbin', HK: 'Asia/Hong_Kong', MO: 'Asia/Macau', TW: 'Asia/Taipei', PH: 'Asia/Manila',
  SG: 'Asia/Singapore', MY: 'Asia/Kuala_Lumpur Asia/Kuching', ID: 'Asia/Jakarta Asia/Makassar Asia/Jayapura Asia/Pontianak', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh Asia/Saigon', KH: 'Asia/Phnom_Penh',
  LA: 'Asia/Vientiane', MM: 'Asia/Yangon Asia/Rangoon', BD: 'Asia/Dhaka', IN: 'Asia/Kolkata Asia/Calcutta', NP: 'Asia/Kathmandu Asia/Katmandu', LK: 'Asia/Colombo', PK: 'Asia/Karachi', AF: 'Asia/Kabul',
  IR: 'Asia/Tehran', AE: 'Asia/Dubai', OM: 'Asia/Muscat', QA: 'Asia/Qatar', BH: 'Asia/Bahrain', KW: 'Asia/Kuwait', SA: 'Asia/Riyadh', IQ: 'Asia/Baghdad', JO: 'Asia/Amman', SY: 'Asia/Damascus',
  LB: 'Asia/Beirut', IL: 'Asia/Jerusalem Asia/Tel_Aviv', PS: 'Asia/Gaza Asia/Hebron', AZ: 'Asia/Baku', GE: 'Asia/Tbilisi', AM: 'Asia/Yerevan', UZ: 'Asia/Tashkent Asia/Samarkand', KZ: 'Asia/Almaty Asia/Aqtobe Asia/Qyzylorda',
  KG: 'Asia/Bishkek', TJ: 'Asia/Dushanbe', TM: 'Asia/Ashgabat', MN: 'Asia/Ulaanbaatar', BN: 'Asia/Brunei', TL: 'Asia/Dili', BT: 'Asia/Thimphu',
  NZ: 'Pacific/Auckland Pacific/Chatham', NC: 'Pacific/Noumea', PF: 'Pacific/Tahiti Pacific/Marquesas Pacific/Gambier', WF: 'Pacific/Wallis', FJ: 'Pacific/Fiji', GU: 'Pacific/Guam', PG: 'Pacific/Port_Moresby',
  VU: 'Pacific/Efate', WS: 'Pacific/Apia', TO: 'Pacific/Tongatapu', TF: 'Indian/Kerguelen',
})) for (const z of zones.split(' ')) TZ.set(z, cc);
const TZ_PREFIX = [['America/Indiana/', 'US'], ['America/Kentucky/', 'US'], ['America/North_Dakota/', 'US'], ['America/Argentina/', 'AR'], ['Australia/', 'AU'], ['Canada/', 'CA'], ['US/', 'US'], ['Brazil/', 'BR'], ['Mexico/', 'MX']];
function countryOf(z, l) {
  let c = z ? TZ.get(z) || null : null;
  if (!c && z) for (const [p, cc] of TZ_PREFIX) if (z.startsWith(p)) { c = cc; break; }
  if (!c && l) { const m = /^[a-z]{2,3}-([a-z]{2})$/i.exec(l); if (m) c = m[1].toUpperCase(); }       // « UTC » or an unknown zone: the language's region
  return c || '??';
}

/* ---------- labels (French: the tab and the CSV) ---------- */
const SRC_L = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', x: 'X (Twitter)', facebook: 'Facebook', snapchat: 'Snapchat', reddit: 'Reddit', discord: 'Discord', twitch: 'Twitch',
  linkedin: 'LinkedIn', pinterest: 'Pinterest', telegram: 'Telegram', whatsapp: 'WhatsApp', google: 'Google', bing: 'Bing', search: 'Autres moteurs de recherche', site: 'Autres sites',
  internal: 'Pages du site (navigation interne)', utm: 'Autres campagnes (utm, ?s=)', direct: 'Accès direct (adresse tapée, favori, appli sans référent)' };
const DEV_L = { phone: 'Téléphone', tablet: 'Tablette', computer: 'Ordinateur' };
const OS_L = { windows: 'Windows', macos: 'macOS', ios: 'iOS (iPhone)', ipados: 'iPadOS (iPad)', android: 'Android', linux: 'Linux', chromeos: 'ChromeOS', other: 'Autre' };
const BR_L = { chrome: 'Chrome (et Brave)', safari: 'Safari', firefox: 'Firefox', edge: 'Edge', opera: 'Opera', samsung: 'Samsung Internet', yandex: 'Yandex', uc: 'UC Browser', other: 'Autre' };
const SW_L = ['moins de 400 px', '400 à 767 px', '768 à 1 023 px', '1 024 à 1 365 px', '1 366 à 1 919 px', '1 920 px et plus'];
const NR_L = { n: 'Nouveaux (première visite sur ce navigateur)', r: 'Revenants (le navigateur avait déjà les données du jeu)', x: 'Inconnu' };
const DB_L = { 0: 'moins de 10 s', 10: '10 à 30 s', 30: '30 s à 1 min', 60: '1 à 3 min', 180: '3 à 10 min', 600: '10 à 30 min', 1800: '30 min et plus' };
const FUNNEL_L = { visit: 'Visites', solo: 'Partie solo lancée', online: 'Partie en ligne (salon créé ou rejoint)', acct: 'Compte (connexion ou création)', shop: 'Boutique ouverte', pay: 'Paiement ouvert (Stripe)' };
const dn = (() => { const m = {}; for (const t of ['region', 'language']) { try { m[t] = new Intl.DisplayNames(['fr'], { type: t }); } catch { m[t] = null; } } return m; })();
const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const named = (t, k) => { try { const v = dn[t] && dn[t].of(k); return v && v !== k ? cap1(v) : k; } catch { return k; } };
function labelOf(map, k) {
  switch (map) {
    case 'src': return SRC_L[k] || k;
    case 'cc': return k === '??' ? 'Inconnu' : named('region', k);
    case 'dev': return DEV_L[k] || k;
    case 'os': return OS_L[k] || k;
    case 'br': return k.startsWith('app:') ? `${SRC_L[k.slice(4)] || k.slice(4)} (navigateur de l’appli)` : BR_L[k] || k;
    case 'lang': return k === '??' ? 'Inconnue' : named('language', k);
    case 'sw': return SW_L[+k] || k;
    case 'nr': return NR_L[k] || k;
    case 'db': return DB_L[k] || k;
    case 'pg': return k === '/' ? '/ (le jeu)' : k;
    case 'camp': { const [u, s] = k.split(' '); const parts = []; for (const x of [u, s]) { if (!x) continue; if (x.startsWith('s=')) parts.push('lien court ?s=' + x.slice(2)); else parts.push(x.split('|').join(' / ')); } return parts.join(' · ') || k; }
    default: return k;
  }
}
const csvCell = v => { let s = v === null || v === undefined ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

/* ---------- one day ---------- */
const MAPS = ['src', 'host', 'camp', 'cc', 'dev', 'os', 'br', 'lang', 'sw', 'pg', 'nr', 'db', 'f', 'k'];
const blank = () => ({ n: 0, u: 0, b: 0, h: new Array(24).fill(0), pwa: 0, in: 0, m: 0, ds: 0, bo: 0, ...Object.fromEntries(MAPS.map(k => [k, {}])) });
function fixDay(v) {
  const o = blank(); if (!isObj(v)) return o;
  for (const k of ['n', 'u', 'b', 'pwa', 'in', 'm', 'ds', 'bo']) o[k] = Math.max(0, Math.floor(+v[k] || 0));
  if (Array.isArray(v.h)) for (let i = 0; i < 24; i++) o.h[i] = Math.max(0, Math.floor(+v.h[i] || 0));
  for (const k of MAPS) if (isObj(v[k])) for (const [x, y] of Object.entries(v[k])) if (x.length <= 120 && Number.isFinite(+y) && +y > 0) o[k][x] = Math.floor(+y);
  return o;
}
const bump = (map, k, cap, n = 1) => { if (!(k in map) && Object.keys(map).length >= cap) k = '~'; map[k] = (map[k] || 0) + n; };
/** What one visit adds to its day beyond the visit itself (duration, bounce, steps): recomputed after each update, the difference applied. */
function contrib(s) {
  const o = {};
  if (s.m && !s.ghost) { o.m = 1; o.ds = Math.min(s.t, T_MAX); o['db:' + durKey(s.t)] = 1; if (s.t < 10 && !s.st) o.bo = 1; }
  for (const [k, bit] of STEPS) if (s.st & bit) o['f:' + k] = 1;
  if (s.st & 3) o['f:play'] = 1;
  let prev = true; for (const k of FUNNEL) { const has = !!(s.st & BIT[k]); if (has && prev) o['k:' + k] = 1; prev = has; }
  return o;
}
function applyDelta(d, a, b) {
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = (b[key] || 0) - (a[key] || 0); if (!x) continue;
    const i = key.indexOf(':');
    if (i < 0) d[key] = Math.max(0, (d[key] || 0) + x);
    else { const m = d[key.slice(0, i)], k = key.slice(i + 1), v = (m[k] || 0) + x; if (v > 0) m[k] = v; else delete m[k]; }
  }
}

module.exports = function createVisits(api) {
  const { dir, writeAtomic, accounts, ORIGINS, TRUST_PROXY } = api;
  const now = api.now || Date.now;
  const D = path.join(dir, 'visits');
  fs.mkdirSync(D, { recursive: true, mode: 0o700 });
  const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { if (fs.existsSync(f)) { try { fs.renameSync(f, f + '.damaged-' + Date.now()); } catch { /* kept */ } console.error('[visits]', path.basename(f), 'unreadable, moved aside'); } return null; } };
  const days = new Map(), states = new Map();       // states: visit id -> { day, t, m, st, last, bot?, ghost? } (memory only, 6 hours)
  for (const f of fs.readdirSync(D)) {
    const mm = /^days-(\d{4}-\d{2})\.json$/.exec(f); if (!mm) continue;
    const o = readJson(path.join(D, f)); if (isObj(o) && isObj(o.days)) for (const [k, v] of Object.entries(o.days)) if (DAY_RE.test(k) && k.startsWith(mm[1])) days.set(k, fixDay(v));
  }
  const dayOf = k => { let d = days.get(k); if (!d) days.set(k, d = blank()); return d; };

  /* ---------- storage: one file per month (only the months that changed are written) ---------- */
  let chain = Promise.resolve(), timer = 0; const dirtyM = new Set();
  const fileOf = m => path.join(D, 'days-' + m + '.json');
  const monthText = m => { const o = {}; for (const [k, v] of days) if (k.startsWith(m)) o[k] = v; return Object.keys(o).length ? JSON.stringify({ v: 1, month: m, days: o }) : null; };
  function saveNow() {
    clearTimeout(timer); timer = 0;
    const jobs = [...dirtyM].map(m => [m, monthText(m)]); dirtyM.clear();
    for (const [m, text] of jobs) chain = chain.then(() => (text ? writeAtomic(fileOf(m), text) : fs.promises.rm(fileOf(m), { force: true }))).catch(e => console.error('[visits] write failed:', e && e.message));
    return chain;
  }
  function saveSync() {       // a deploy (SIGTERM): what the last seconds changed is written before the server stops
    clearTimeout(timer); timer = 0;
    for (const m of dirtyM) { try { const text = monthText(m); if (!text) fs.rmSync(fileOf(m), { force: true }); else if (api.writeAtomicSync) api.writeAtomicSync(fileOf(m), text); else { const tmp = fileOf(m) + '.tmp-' + process.pid; fs.writeFileSync(tmp, text, { mode: 0o600 }); fs.renameSync(tmp, fileOf(m)); } } catch (e) { console.error('[visits] exit write failed:', e && e.message); } }
    dirtyM.clear();
  }
  const dirty = k => { dirtyM.add(k.slice(0, 7)); if (!timer) { timer = setTimeout(saveNow, 10000); if (timer.unref) timer.unref(); } };
  function raw(t, o) {       // the events of the last 14 days (no address, no user agent, no hash), one file per day
    const line = JSON.stringify({ t, ...o }) + '\n';
    chain = chain.then(() => fs.promises.appendFile(path.join(D, 'raw-' + dayKey(t) + '.jsonl'), line, { mode: 0o600 })).catch(e => console.error('[visits] raw', e && e.message));
  }
  if (api.exitFlush !== false) process.once('SIGTERM', saveSync);

  /* ---------- the open visits after a restart: read back from the last hours of events (their counts are already in the days) ---------- */
  {
    const t = now(), from = t - STATE_MS;
    for (const k of [dayKey(t - DAY), dayKey(t)]) {
      let text = ''; try { text = fs.readFileSync(path.join(D, 'raw-' + k + '.jsonl'), 'utf8'); } catch { continue; }
      for (const line of text.split('\n')) {
        if (!line) continue; let e; try { e = JSON.parse(line); } catch { continue; }
        if (!isObj(e) || !(e.t >= from) || typeof e.v !== 'string' || !ID_RE.test(e.v)) continue;
        let s = states.get(e.v);
        if (e.e === 'v') { if (!s) states.set(e.v, { day: dayKey(e.t), t: 0, m: false, st: 0, last: e.t, ...(e.bot ? { bot: true } : null) }); continue; }
        if (!s) states.set(e.v, s = { day: dayKey(e.t), t: 0, m: false, st: 0, last: e.t, ghost: true });
        if (Number.isInteger(e.d)) { s.t = Math.max(s.t, e.d); s.m = true; } if (Number.isInteger(e.st)) s.st |= e.st & 63; s.last = Math.max(s.last, e.t);
      }
    }
  }
  console.log(`[visits] ${days.size} day(s), ${states.size} open visit(s)`);

  /* ---------- unique visitors of the day: a keyed hash, its salt in memory only ---------- */
  let salt = null, saltDay = '', seen = new Set();
  function rotate(t) { const k = dayKey(t); if (k !== saltDay) { salt = crypto.randomBytes(32); saltDay = k; seen = new Set(); } }
  function fresh(ip, ua, t) {
    rotate(t);
    const h = crypto.createHmac('sha256', salt).update(ip + '\n' + ua).digest('base64url').slice(0, 12);       // 72 bits, never written
    if (seen.has(h)) return false; if (seen.size < MAX_SEEN) seen.add(h); return true;
  }

  /* ---------- retention: raw events 14 days, days 25 months ---------- */
  function purge() {
    const tk = dayKey(now()), today = dayNum(tk); let n = 0;
    const [y, mo, d] = tk.split('-').map(Number), cut = keyOf(Math.round(Date.UTC(y, mo - 1 - KEEP_MONTHS, d) / DAY));       // the same day 25 months ago: only the days after it stay
    for (const k of [...days.keys()]) if (k <= cut) { days.delete(k); dirtyM.add(k.slice(0, 7)); n++; }
    try { for (const f of fs.readdirSync(D)) {
      const r = /^raw-(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(f); if (r && dayNum(r[1]) <= today - RAW_DAYS) { fs.rmSync(path.join(D, f), { force: true }); n++; continue; }
      const m = /^days-(\d{4}-\d{2})\.json$/.exec(f); if (m && m[1] < cut.slice(0, 7)) dirtyM.add(m[1]);       // a whole month gone: its file goes at the next write
    } } catch { /* none */ }
    if (dirtyM.size) dirty([...dirtyM][0] + '-01');
    return n;
  }
  function sweep() { const t = now(); for (const [k, s] of states) if (s.last < t - STATE_MS) states.delete(k); rotate(t); }
  { const t1 = setTimeout(purge, 60e3), t2 = setInterval(purge, DAY), t3 = setInterval(sweep, 60e3); for (const x of [t1, t2, t3]) if (x.unref) x.unref(); }

  /* ---------- limits ---------- */
  const buckets = new Map();
  function take(k, rate, cap) { const t = now(); let b = buckets.get(k); if (!b) buckets.set(k, b = { n: cap, at: t }); b.n = Math.min(cap, b.n + Math.max(0, t - b.at) / 1000 * rate); b.at = t; if (b.n < 1) return false; b.n -= 1; return true; }
  { const sw = setInterval(() => { const t = now(); for (const [k, b] of buckets) if (t - b.at > 600e3) buckets.delete(k); }, 60e3); if (sw.unref) sw.unref(); }

  /* ---------- events ---------- */
  const V_KEYS = new Set(['e', 'v', 'p', 'r', 'us', 'um', 'uc', 's', 'd', 'w', 'l', 'z', 'a', 'ret', 'in', 'wd']), U_KEYS = new Set(['e', 'v', 't', 'st']);
  const opt = (v, re, max) => v === undefined || v === null || (typeof v === 'string' && v.length <= max && re.test(v));
  function valid(b) {
    if (!['v', 'h', 's', 'x'].includes(b.e)) return 'e';
    const keys = b.e === 'v' ? V_KEYS : U_KEYS;
    for (const k of Object.keys(b)) if (!keys.has(k)) return 'unknown:' + k.slice(0, 20);
    if (typeof b.v !== 'string' || !ID_RE.test(b.v)) return 'v';
    if (b.e !== 'v') return !int(b.t, 0, T_MAX) ? 't' : !int(b.st, 0, 63) ? 'st' : null;
    if (typeof b.p !== 'string' || !PATH_RE.test(b.p)) return 'p';
    if (!(b.r === undefined || b.r === '' || b.r === 'self' || opt(b.r, HOST_RE, 100))) return 'r';
    for (const k of ['us', 'um', 'uc']) if (!opt(b[k], UTM_RE, 40)) return k;
    if (!opt(b.s, CODE_RE, 16)) return 's';
    if (!DEVS.has(b.d)) return 'd';
    if (!int(b.w, 0, 5)) return 'w';
    if (!opt(b.l, LANG_RE, 16)) return 'l';
    if (!opt(b.z, TZ_RE, 40)) return 'z';
    for (const k of ['a', 'in', 'wd']) if (b[k] !== undefined && typeof b[k] !== 'boolean') return k;
    if (!(b.ret === undefined || b.ret === null || typeof b.ret === 'boolean')) return 'ret';
    return null;
  }
  function trim() { if (states.size <= MAX_STATES) return; for (const k of states.keys()) { states.delete(k); if (states.size <= MAX_STATES) break; } }
  function onStart(b, ua, ip, t) {
    const old = states.get(b.v);
    if (old && !old.ghost) return;       // the same page load sent it twice: counted once
    const key = old ? old.day : dayKey(t), d = dayOf(key);
    if (b.wd === true || isBot(ua)) { d.b++; states.set(b.v, { day: key, t: 0, m: false, st: 0, last: t, bot: true }); trim(); raw(t, { e: 'v', v: b.v, bot: 1 }); dirty(key); return; }       // a robot: counted apart, nothing else
    const iab = iabOf(ua), src = sourceOf(b, iab), camp = campOf(b), cc = countryOf(b.z, b.l), os = osOf(ua, b.d), br = brOf(ua, iab);
    const lang = b.l ? b.l.split('-')[0].toLowerCase() : '??', pg = b.p.replace(/index\.html$/, '') || '/', nr = b.ret === true ? 'r' : b.ret === false ? 'n' : 'x';
    d.n++; d.h[hourOf(t)]++; if (fresh(ip, ua, t)) d.u++;
    bump(d.src, src.k, CAP.src); if (src.host) bump(d.host, src.host.replace(/^www\./, ''), CAP.host); if (camp) bump(d.camp, camp, CAP.camp);
    bump(d.cc, cc, CAP.cc); bump(d.dev, b.d, CAP.dev); bump(d.os, os, CAP.os); bump(d.br, br, CAP.br); bump(d.lang, lang, CAP.lang); bump(d.sw, String(b.w), CAP.sw); bump(d.pg, pg, CAP.pg); bump(d.nr, nr, CAP.nr);
    if (b.a) d.pwa++; if (b.in) d.in++;
    if (old) { const before = contrib(old); delete old.ghost; old.last = Math.max(old.last, t); applyDelta(d, before, contrib(old)); }       // its update came first: now a full visit
    else { states.set(b.v, { day: key, t: 0, m: false, st: 0, last: t }); trim(); }
    raw(t, { e: 'v', v: b.v, p: pg, src: src.k, ...(src.host ? { host: src.host } : null), ...(camp ? { camp } : null), cc, dev: b.d, os, br, lang, w: b.w, a: !!b.a, ret: nr, in: !!b.in });
    dirty(key);
  }
  function onUpdate(b, t) {
    let s = states.get(b.v);
    if (s && s.bot) return;
    if (!s) { states.set(b.v, s = { day: dayKey(t), t: 0, m: false, st: 0, last: t, ghost: true }); trim(); }       // its start was not seen (a restart, a lost beacon): its steps count, never a second visit
    const before = contrib(s);
    s.last = Math.max(s.last, t); s.t = Math.max(s.t, b.t); s.m = true; s.st |= b.st;
    applyDelta(dayOf(s.day), before, contrib(s)); dirty(s.day);       // the day may not exist yet (an update first): made now, its steps kept
    raw(t, { e: b.e, v: b.v, d: b.t, st: b.st });
  }
  function live() { const t = now() - LIVE_MS; let n = 0; for (const s of states.values()) if (!s.bot && s.last >= t) n++; return n; }

  /* ---------- the admin view ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  function merge(o, d) {
    for (const k of ['n', 'u', 'b', 'pwa', 'in', 'm', 'ds', 'bo']) o[k] += d[k];
    for (let i = 0; i < 24; i++) o.h[i] += d.h[i];
    for (const k of MAPS) for (const [x, y] of Object.entries(d[k])) o[k][x] = (o[k][x] || 0) + y;
  }
  const rows = (o, map) => Object.entries(o[map]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, n]) => ({ k, n, label: k === '~' ? 'Autres' : labelOf(map, k) }));
  function view(n) {
    const t = now(), today = dayNum(dayKey(t)), list = [];
    for (let i = today - n + 1; i <= today; i++) list.push(keyOf(i));
    const o = blank(), daily = [];
    for (const k of list) {
      const d = days.get(k) || blank(); merge(o, d);
      daily.push({ d: k, n: d.n, u: d.u, b: d.b, avg: d.m ? Math.round(d.ds / d.m) : null, bounce: d.m ? r1(100 * d.bo / d.m) : null, play: d.f.play || 0, ...Object.fromEntries(STEPS.map(([s]) => [s, d.f[s] || 0])) });
    }
    const pc = (a, b) => (b ? r1(100 * a / b) : null);
    return {
      days: n, from: list[0], to: list[list.length - 1], at: t, tz: 'Europe/Paris',
      totals: { visits: o.n, uniq: o.u, bots: o.b, measured: o.m, avgDur: o.m ? Math.round(o.ds / o.m) : null, bounces: o.bo, bounceRate: pc(o.bo, o.m), play: o.f.play || 0, playRate: pc(o.f.play || 0, o.n),
        acct: o.f.acct || 0, created: o.f.new || 0, createdRate: pc(o.f.new || 0, o.n), shop: o.f.shop || 0, pay: o.f.pay || 0, pwa: o.pwa, signedIn: o.in },
      live: { n: live(), minutes: LIVE_MS / 60e3 },
      daily, hours: o.h,
      tables: { src: rows(o, 'src'), host: rows(o, 'host'), camp: rows(o, 'camp'), cc: rows(o, 'cc'), dev: rows(o, 'dev'), os: rows(o, 'os'), br: rows(o, 'br'), lang: rows(o, 'lang'),
        sw: rows(o, 'sw').sort((a, b) => +a.k - +b.k), pg: rows(o, 'pg'), nr: rows(o, 'nr'), dur: DUR.map(([, k]) => ({ k, n: o.db[k] || 0, label: DB_L[k] })) },
      funnel: [{ k: 'visit', n: o.n, kept: o.n, label: FUNNEL_L.visit }, ...FUNNEL.map(k => ({ k, n: o.f[k] || 0, kept: o.k[k] || 0, label: FUNNEL_L[k] }))],
    };
  }
  function csv(n) {
    const v = view(n), L = [], row = (...c) => L.push(c.map(csvCell).join(';')), dec = x => (x === null || x === undefined ? '' : String(x).replace('.', ','));
    const pc = (a, b) => (b ? dec(r1(100 * a / b)) : '');
    row('FRONT ZÉRO : visites du site', `du ${v.from} au ${v.to} (heure de Paris)`);
    row('Robots écartés des chiffres', v.totals.bots);
    row('Visiteurs uniques', 'comptés jour par jour (empreinte du jour) : sur plusieurs jours, c’est la somme des jours');
    L.push('');
    row('Date', 'Visites', 'Visiteurs uniques', 'Durée moyenne (s)', 'Rebond (%)', 'Partie lancée', 'Partie solo', 'Partie en ligne', 'Compte (connexion ou création)', 'Compte créé', 'Boutique', 'Paiement ouvert', 'Robots');
    for (const r of v.daily) row(r.d, r.n, r.u, r.avg === null ? '' : r.avg, dec(r.bounce), r.play, r.solo, r.online, r.acct, r.new, r.shop, r.pay, r.b);
    const T = v.tables;
    for (const [title, list] of [['Source', T.src], ['Autre site', T.host], ['Campagne', T.camp], ['Pays (approximatif)', T.cc], ['Appareil', T.dev], ['Système', T.os], ['Navigateur', T.br],
      ['Langue', T.lang], ['Largeur d’écran', T.sw], ['Page', T.pg], ['Nouveaux / revenants', T.nr]]) {
      if (!list.length) continue;
      L.push(''); row(title, 'Visites', '% des visites');
      for (const x of list) row(x.label, x.n, pc(x.n, v.totals.visits));
    }
    L.push(''); row('Durée de la visite (page visible)', 'Visites', '% des visites mesurées'); for (const x of T.dur) row(x.label, x.n, pc(x.n, v.totals.measured));
    L.push(''); row('Heure (Paris)', 'Visites'); v.hours.forEach((x, h) => row(`${h} h`, x));
    L.push(''); row('Parcours', 'Visites', '% des visites', '% gardés depuis l’étape d’avant');
    v.funnel.forEach((f, i) => row(f.label, f.n, pc(f.n, v.totals.visits), i ? pc(f.kept, v.funnel[i - 1].n) : ''));
    row('Compte créé', v.totals.created, pc(v.totals.created, v.totals.visits), '');
    return { name: `visites-front-zero-${v.to}-${n === 1 ? 'jour' : n + 'j'}.csv`, csv: L.join('\r\n') + '\r\n' };
  }

  /* ---------- HTTP ---------- */
  function cors(req) {
    const origin = req.headers.origin; if (!origin) return { ok: true, h: {} };
    const o = String(origin).toLowerCase().replace(/\/$/, ''); let same = false;
    try { same = new URL(o).host === String(req.headers.host || '').toLowerCase(); } catch { /* none */ }
    if (!ORIGINS || !ORIGINS.size || same || ORIGINS.has(o)) return { ok: true, h: { 'Access-Control-Allow-Origin': String(origin), Vary: 'Origin' } };
    return { ok: false, h: {} };
  }
  function readBody(req) {
    return new Promise(res => {
      if (!/^(application\/json|text\/plain)/i.test(String(req.headers['content-type'] || ''))) { req.resume(); return res({ code: 415 }); }       // text/plain: navigator.sendBeacon
      if (Number(req.headers['content-length']) > MAX_BODY) { req.resume(); return res({ code: 413 }); }
      const chunks = []; let size = 0, done = false;
      const tm = setTimeout(() => { if (!done) { done = true; res({ code: 408 }); req.destroy(); } }, 8000);
      req.on('data', d => { if (done) return; size += d.length; if (size > MAX_BODY) { done = true; clearTimeout(tm); req.resume(); return res({ code: 413 }); } chunks.push(d); });
      req.on('end', () => { if (done) return; done = true; clearTimeout(tm); try { res({ body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); } catch { res({ code: 400 }); } });
      req.on('error', () => { if (!done) { done = true; clearTimeout(tm); res({ code: 400 }); } });
    });
  }
  const bearer = req => { const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(String(req.headers.authorization || '')); return m ? m[1] : null; };
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/visit') && !url.startsWith('/api/admin/visits')) return false;
    let u; try { u = new URL(url, 'http://x'); } catch { return false; }
    const P = u.pathname, admin = P === '/api/admin/visits' || P === '/api/admin/visits/csv';
    if (P !== '/api/visit' && !admin) return false;
    const c = cors(req);
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...c.h };
    let sent = false;
    const end = (code, obj) => { if (sent) return; sent = true; try { res.writeHead(code, { ...headers, ...(obj === undefined ? null : { 'Content-Type': 'application/json; charset=utf-8' }) }); res.end(obj === undefined ? undefined : JSON.stringify(obj)); } catch { /* gone */ } };
    if (!c.ok) { req.resume(); end(403, { v: 1, err: 'origin' }); return true; }
    if (req.method === 'OPTIONS') { sent = true; res.writeHead(204, { ...headers, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';       // read for the limits and the day's hash, never written
    if (admin) {
      if (req.method !== 'GET') { req.resume(); end(405, { v: 1, err: 'method' }); return true; }
      req.resume();
      if (!take('r|' + ip, 2, 20)) { end(429, { v: 1, err: 'rate_limited' }); return true; }
      const A = accounts && accounts(), acct = A && typeof A.adminOf === 'function' ? A.adminOf(bearer(req)) : null;
      if (!acct) { end(403, { v: 1, err: 'forbidden' }); return true; }
      const n = Number(u.searchParams.get('days') || 7); if (![1, 7, 30, 90].includes(n) || [...u.searchParams.keys()].some((k, i) => k !== 'days' || i > 0)) { end(400, { v: 1, err: 'schema', path: 'days' }); return true; }
      try { end(200, { v: 1, ...(P === '/api/admin/visits' ? view(n) : csv(n)) }); } catch (e) { console.error('[visits] view', e && e.message); end(500, { v: 1, err: 'server_error' }); }
      return true;
    }
    if (req.method !== 'POST') { req.resume(); end(405, { v: 1, err: 'method' }); return true; }
    if (!take('g', 50, 500) || !take('i|' + ip, 2, 60)) { req.resume(); end(429, { v: 1, err: 'rate_limited' }); return true; }
    const ua = String(req.headers['user-agent'] || '').slice(0, 512);
    readBody(req).then(r => {
      if (r.code) return end(r.code, { v: 1, err: ({ 400: 'bad_body', 408: 'timeout', 413: 'too_large', 415: 'json_only' })[r.code] });
      const b = r.body; if (!isObj(b)) return end(400, { v: 1, err: 'schema', path: 'body' });
      const bad = valid(b); if (bad) return end(400, { v: 1, err: 'schema', path: bad });
      const t = now();
      if (b.e === 'v') { if (!take('v|' + ip, 1 / 20, 20)) return end(429, { v: 1, err: 'rate_limited' }); onStart(b, ua, ip, t); }
      else { if (!take('u|' + b.v, 0.2, 8)) return end(429, { v: 1, err: 'rate_limited' }); onUpdate(b, t); }
      return end(204);
    }).catch(e => { console.error('[visits] event', e && e.message); end(500, { v: 1, err: 'server_error' }); });
    return true;
  }
  /** Every /api/ answer of this server says « visits counted here » (Server-Timing: fzv, readable by the page through its resource timing): the
   *  page sends its visit only after seeing it on a request it made anyway (the maintenance poll at boot), so a server without this module (a
   *  static test server, an older release) never receives a beacon and the console stays clean. Called first for every request (server.js). */
  function mark(req, res) {
    if (!String(req.url || '').startsWith('/api/') || res.headersSent) return;
    res.setHeader('Server-Timing', 'fzv'); res.setHeader('Timing-Allow-Origin', '*');
  }
  return { http, mark, view, csv, purge, live, flush: saveNow, flushSync: saveSync, tick: () => sweep(), get days() { return days.size; }, get open() { return states.size; },
    saltTag: () => (salt ? crypto.createHash('sha256').update(salt).digest('hex').slice(0, 8) : null) };       // the tests: tells a salt changed, never the salt
};
Object.assign(module.exports, { dayKey, sourceOf, countryOf, iabOf, osOf, brOf, isBot, csvCell });
