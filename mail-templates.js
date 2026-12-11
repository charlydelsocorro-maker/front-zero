'use strict';
// FRONT ZÉRO — [mails] the player e-mails: subject, HTML and plain text, in the six languages of the game (French is the reference).
// Pure functions, no I/O: mail-server.js renders a mail at the moment it is sent (fresh front state, the player's current language).
//
// Design: original to FRONT ZÉRO (dark field panels, cream type, amber accents, the diamond mark), 600 px tables with inline styles,
// readable in Gmail, Outlook (Word engine: ghost tables), Apple Mail, light and dark modes, phones first (fluid images, stacking columns).
// No script, no tracking pixel, no remote font (the condensed headings fall back on Arial Narrow / Helvetica Neue Condensed / Arial).
// Pictures are plain JPG/PNG served from https://frontzero.io/mail/ (built by the game's own map shots), each with an alt text.
//
// Kinds: service mails (welcome, order, plus_on, plus_renew, plus_cancel, plus_end, refund) go to every account that has an address;
// marketing mails (back7, back30, season_new, season_end) only to players who ticked the box: they carry the one-click unsubscribe link.
// CONSENT (the box's text, per language) and CONSENT_VERSION are the reference: account-panel.js shows the same words (a test checks it).

const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const KINDS = ['welcome', 'order', 'plus_on', 'plus_renew', 'plus_cancel', 'plus_end', 'refund', 'back7', 'back30', 'season_new', 'season_end'];
const MARKETING = new Set(['back7', 'back30', 'season_new', 'season_end']);
const CONSENT_VERSION = '2026-12-03';
const CONSENT = Object.freeze({
  fr: 'Recevoir par e-mail les nouvelles du front (saisons, nouveautés). Désinscription en un clic.',
  en: 'Get news from the front by email (seasons, new features). Unsubscribe in one click.',
  es: 'Recibir por correo las noticias del frente (temporadas, novedades). Baja con un solo clic.',
  de: 'Neuigkeiten von der Front per E-Mail erhalten (Saisons, Neuheiten). Abmeldung mit einem Klick.',
  pt: 'Receber por e-mail as notícias da frente (temporadas, novidades). Cancelamento com um clique.',
  it: 'Ricevere via e-mail le notizie dal fronte (stagioni, novità). Disiscrizione con un clic.',
});
const SITE = 'https://frontzero.io';
const PLUS = Object.freeze({ cents: 499, instant: 400, daily: 20, days: 30, xp: 10 });       // = eclats-offers.js OFFERS.PLUS and plus-server.js XP_PCT

/* ---------- palette (game panels, cream, amber) ---------- */
const C = { page: '#0b0d0a', card: '#14170f', head: '#0f120c', tile: '#1b1f16', line: '#2c3025', title: '#f4ecd8', body: '#d9cfb3', muted: '#a39e86', amber: '#f0ae2e', amberText: '#f5b94a', ink: '#17140a', green: '#9cc264', red: '#ff8a72' };
const HEAD = "'Barlow Condensed','Arial Narrow','HelveticaNeue-CondensedBold','Helvetica Neue',Arial,sans-serif";
const BODY = "Arial,'Helvetica Neue',Helvetica,sans-serif";

/* ---------- language helpers ---------- */
const LOC = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE', pt: 'pt-PT', it: 'it-IT' };
const langOf = l => { const s = String(l || '').toLowerCase().slice(0, 2); return LANGS.includes(s) ? s : 'fr'; };
const idx = l => LANGS.indexOf(langOf(l));
/** French typography: no line break before : ; ! ? » or after «. */
const frSpace = s => s.replace(/ ([:;!?»])/g, ' $1').replace(/« /g, '« ');
function tx(arr, l, vars) {
  let s = Array.isArray(arr) ? (arr[idx(l)] ?? arr[0]) : String(arr);
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k])));
  return langOf(l) === 'fr' ? frSpace(s) : s;
}
// [fuite-intl] 11/12: one formatter per (kind, language), made once (see mail-server.js parisHour).
const IFMT = new Map(), ifmt = (k, C, loc, o) => { const key = k + '|' + loc; let f = IFMT.get(key); if (!f) IFMT.set(key, f = new C(loc, o)); return f; };
const fmtDate = (t, l) => ifmt('date', Intl.DateTimeFormat, LOC[langOf(l)], { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(t));
const fmtDay = (t, l) => ifmt('day', Intl.DateTimeFormat, LOC[langOf(l)], { timeZone: 'Europe/Paris', day: 'numeric', month: 'long' }).format(new Date(t));
const fmtWhen = (t, l) => ifmt('when', Intl.DateTimeFormat, LOC[langOf(l)], { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
/** A name in the quotation marks of the language. */
const quote = (s, l) => ({ fr: `« ${s} »`, en: `“${s}”`, de: `„${s}“` })[langOf(l)] || `«${s}»`;
const money = (cents, l) => ifmt('eur', Intl.NumberFormat, LOC[langOf(l)], { style: 'currency', currency: 'EUR' }).format((cents || 0) / 100);
const num = (n, l) => ifmt('num', Intl.NumberFormat, LOC[langOf(l)], undefined).format(Math.round(n || 0));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const escR = s => esc(s).replace(/FZ-[0-9A-Z]{8}/g, r => `<span style="white-space:nowrap">${r}</span>`);       // [mails] an order reference never breaks at its hyphen (phones)
/** « : » in French, “: ” elsewhere. */
const colon = l => (langOf(l) === 'fr' ? ' : ' : ': ');
const link = (kind, path) => `${SITE}${path || '/'}?utm_source=email&utm_medium=email&utm_campaign=${kind}`;

/* ---------- words shared by every mail ---------- */
const W = {
  team: ['L’équipe FRONT ZÉRO', 'The FRONT ZÉRO team', 'El equipo de FRONT ZÉRO', 'Dein FRONT ZÉRO-Team', 'A equipa FRONT ZÉRO', 'Il team di FRONT ZÉRO'],
  signoff: ['À bientôt sur le front,', 'See you on the front,', 'Nos vemos en el frente,', 'Wir sehen uns an der Front,', 'Até breve na frente,', 'Ci vediamo al fronte,'],
  privacy: ['Confidentialité', 'Privacy', 'Privacidad', 'Datenschutz', 'Privacidade', 'Privacy'],
  legal: ['Mentions légales', 'Legal notice', 'Aviso legal', 'Impressum', 'Aviso legal', 'Note legali'],
  cgv: ['CGV', 'Terms of Sale', 'Condiciones de venta', 'AGB', 'Condições de venda', 'Condizioni di vendita'],
  unsub: ['Se désinscrire en un clic', 'Unsubscribe in one click', 'Darse de baja con un clic', 'Mit einem Klick abmelden', 'Cancelar a subscrição com um clique', 'Annulla l’iscrizione con un clic'],
  help: ['Une question ? Réponds simplement à cet e-mail ou écris à contact@frontzero.io.', 'A question? Just reply to this email or write to contact@frontzero.io.', '¿Alguna pregunta? Responde a este correo o escribe a contact@frontzero.io.', 'Fragen? Antworte einfach auf diese E-Mail oder schreib an contact@frontzero.io.', 'Alguma dúvida? Responde a este e-mail ou escreve para contact@frontzero.io.', 'Domande? Rispondi a questa e-mail o scrivi a contact@frontzero.io.'],
  helpOrder: ['Un souci avec cette commande ? Réponds à cet e-mail ou écris à contact@frontzero.io en donnant la référence {ref}.', 'A problem with this order? Reply to this email or write to contact@frontzero.io with the reference {ref}.', '¿Algún problema con este pedido? Responde a este correo o escribe a contact@frontzero.io indicando la referencia {ref}.', 'Ein Problem mit dieser Bestellung? Antworte auf diese E-Mail oder schreib an contact@frontzero.io mit der Referenz {ref}.', 'Algum problema com esta encomenda? Responde a este e-mail ou escreve para contact@frontzero.io com a referência {ref}.', 'Un problema con questo ordine? Rispondi a questa e-mail o scrivi a contact@frontzero.io indicando il riferimento {ref}.'],
  whyMkt: ['Tu reçois cet e-mail parce que tu as demandé les nouvelles du front le {date}. Pour arrêter, un clic sur le lien ci-dessous suffit (ou décoche la case dans « Mon compte »).', 'You are getting this email because you asked for news from the front on {date}. To stop, one click on the link below is enough (or untick the box in “My account”).', 'Recibes este correo porque pediste las noticias del frente el {date}. Para dejar de recibirlas, basta un clic en el enlace de abajo (o desmarca la casilla en «Mi cuenta»).', 'Du erhältst diese E-Mail, weil du am {date} die Neuigkeiten von der Front bestellt hast. Zum Abbestellen genügt ein Klick auf den Link unten (oder entferne das Häkchen unter „Mein Konto“).', 'Recebes este e-mail porque pediste as notícias da frente a {date}. Para parar, basta um clique no link abaixo (ou desmarca a caixa em «A minha conta»).', 'Ricevi questa e-mail perché il {date} hai chiesto le notizie dal fronte. Per smettere basta un clic sul link qui sotto (o togli la spunta in «Il mio account»).'],
  whyMktNoDate: ['Tu reçois cet e-mail parce que tu as demandé les nouvelles du front. Pour arrêter, un clic sur le lien ci-dessous suffit (ou décoche la case dans « Mon compte »).', 'You are getting this email because you asked for news from the front. To stop, one click on the link below is enough (or untick the box in “My account”).', 'Recibes este correo porque pediste las noticias del frente. Para dejar de recibirlas, basta un clic en el enlace de abajo (o desmarca la casilla en «Mi cuenta»).', 'Du erhältst diese E-Mail, weil du die Neuigkeiten von der Front bestellt hast. Zum Abbestellen genügt ein Klick auf den Link unten (oder entferne das Häkchen unter „Mein Konto“).', 'Recebes este e-mail porque pediste as notícias da frente. Para parar, basta um clique no link abaixo (ou desmarca a caixa em «A minha conta»).', 'Ricevi questa e-mail perché hai chiesto le notizie dal fronte. Per smettere basta un clic sul link qui sotto (o togli la spunta in «Il mio account»).'],
  whyAccount: ['Tu reçois cet e-mail parce que ton compte FRONT ZÉRO est lié à cette adresse Google. Ce type d’e-mail concerne seulement ton compte et tes achats : jamais de publicité.', 'You are getting this email because your FRONT ZÉRO account is linked to this Google address. This kind of email is only about your account and your purchases: never advertising.', 'Recibes este correo porque tu cuenta de FRONT ZÉRO está vinculada a esta dirección de Google. Este tipo de correo solo trata de tu cuenta y tus compras: nunca publicidad.', 'Du erhältst diese E-Mail, weil dein FRONT ZÉRO-Konto mit dieser Google-Adresse verknüpft ist. Solche E-Mails betreffen nur dein Konto und deine Käufe: niemals Werbung.', 'Recebes este e-mail porque a tua conta FRONT ZÉRO está ligada a este endereço Google. Este tipo de e-mail diz respeito apenas à tua conta e às tuas compras: nunca publicidade.', 'Ricevi questa e-mail perché il tuo account FRONT ZÉRO è collegato a questo indirizzo Google. Questo tipo di e-mail riguarda solo il tuo account e i tuoi acquisti: mai pubblicità.'],
  whyPay: ['Tu reçois cet e-mail parce qu’un paiement a été fait sur FRONT ZÉRO avec cette adresse. Il te sert de confirmation : garde-le.', 'You are getting this email because a payment was made on FRONT ZÉRO with this address. It is your confirmation: keep it.', 'Recibes este correo porque se hizo un pago en FRONT ZÉRO con esta dirección. Es tu confirmación: guárdalo.', 'Du erhältst diese E-Mail, weil auf FRONT ZÉRO mit dieser Adresse bezahlt wurde. Sie ist deine Bestätigung: Bewahre sie auf.', 'Recebes este e-mail porque foi feito um pagamento no FRONT ZÉRO com este endereço. É a tua confirmação: guarda-o.', 'Ricevi questa e-mail perché è stato effettuato un pagamento su FRONT ZÉRO con questo indirizzo. È la tua conferma: conservala.'],
  play: ['Jouer maintenant', 'Play now', 'Jugar ahora', 'Jetzt spielen', 'Jogar agora', 'Gioca ora'],
  back: ['Retour au jeu', 'Back to the game', 'Volver al juego', 'Zurück zum Spiel', 'Voltar ao jogo', 'Torna al gioco'],
  ref: ['Référence', 'Reference', 'Referencia', 'Referenz', 'Referência', 'Riferimento'],
  stripeRef: ['Paiement Stripe', 'Stripe payment', 'Pago de Stripe', 'Stripe-Zahlung', 'Pagamento Stripe', 'Pagamento Stripe'],
  date: ['Date', 'Date', 'Fecha', 'Datum', 'Data', 'Data'],
  paid: ['Montant payé (TTC)', 'Amount paid (incl. tax)', 'Importe pagado (IVA incl.)', 'Bezahlter Betrag (inkl. MwSt.)', 'Montante pago (IVA incl.)', 'Importo pagato (IVA incl.)'],
  item: ['Article', 'Item', 'Artículo', 'Artikel', 'Artigo', 'Articolo'],
  account: ['Compte', 'Account', 'Cuenta', 'Konto', 'Conta', 'Account'],
  territories: ['territoires', 'territories', 'territorios', 'Gebiete', 'territórios', 'territori'],
  points: ['points', 'points', 'puntos', 'Punkte', 'pontos', 'punti'],
  yourSide: ['ton camp', 'your side', 'tu bando', 'deine Seite', 'o teu lado', 'la tua fazione'],
  seasonN: ['Saison {n}', 'Season {n}', 'Temporada {n}', 'Saison {n}', 'Temporada {n}', 'Stagione {n}'],
  livingFront: ['Front vivant', 'Living front', 'Frente vivo', 'Lebendige Front', 'Frente viva', 'Fronte vivo'],
};

/* ---------- pictures (GAME/mail/, served from the public site) ---------- */
const HERO = {
  bienvenue: ['Le Port au crépuscule, une carte de FRONT ZÉRO', 'The Harbor at dusk, a FRONT ZÉRO map', 'El Puerto al atardecer, un mapa de FRONT ZÉRO', 'Der Hafen in der Dämmerung, eine FRONT ZÉRO-Karte', 'O Porto ao entardecer, um mapa do FRONT ZÉRO', 'Il Porto al tramonto, una mappa di FRONT ZÉRO'],
  commande: ['Le Dépôt de ravitaillement, une carte de FRONT ZÉRO', 'The Depot and its supplies, a FRONT ZÉRO map', 'El Depósito de suministros, un mapa de FRONT ZÉRO', 'Das Depot mit seinem Nachschub, eine FRONT ZÉRO-Karte', 'O Depósito de abastecimento, um mapa do FRONT ZÉRO', 'Il Deposito dei rifornimenti, una mappa di FRONT ZÉRO'],
  plus: ['Le couloir du Bunker sous une lumière rouge', 'The Bunker corridor under red light', 'El pasillo del Búnker bajo una luz roja', 'Der Gang im Bunker unter rotem Licht', 'O corredor do Bunker sob uma luz vermelha', 'Il corridoio del Bunker sotto una luce rossa'],
  front: ['Fumées au-dessus de la Raffinerie Noirval, sur la ligne de front', 'Smoke over Noirval Refinery, on the front line', 'Humo sobre la Refinería Noirval, en la línea del frente', 'Rauch über der Raffinerie Noirval, an der Frontlinie', 'Fumo sobre a Refinaria Noirval, na linha da frente', 'Fumo sopra la Raffineria Noirval, sulla linea del fronte'],
  saison: ['Le Barrage d’Aiguenoire au petit matin', 'Aiguenoire Dam at first light', 'La Presa de Aiguenoire al amanecer', 'Der Aiguenoire-Staudamm im Morgengrauen', 'A Barragem de Aiguenoire ao amanhecer', 'La Diga di Aiguenoire all’alba'],
  retour: ['Les toits de la Vieille Ville sous la fumée', 'The rooftops of the Old Town under smoke', 'Los tejados de la Ciudad Vieja bajo el humo', 'Die Dächer der Altstadt unter Rauch', 'Os telhados da Cidade Velha sob o fumo', 'I tetti della Città Vecchia sotto il fumo'],
};

/* ---------- the eleven mails: what they say ---------- */
// Each builder returns { subject, pre, kicker, hero, eyebrow, h1, lead: [..], blocks: [..], cta, after: [..], why, mkt }.
// Blocks: { k: 'rows', rows: [[label, value, small?]] } · { k: 'perks', items: [[title, text]] } · { k: 'tiles', items: [[title, text]] }
//         { k: 'front', ... } · { k: 'events', items: [text] } · { k: 'note', text }.
const B = {};

B.welcome = (l, d) => ({
  subject: tx(['Bienvenue sur le front, {p}', 'Welcome to the front, {p}', 'Bienvenido al frente, {p}', 'Willkommen an der Front, {p}', 'Bem-vindo à frente, {p}', 'Benvenuto al fronte, {p}'], l, { p: d.pseudo }),
  pre: tx(['Ton compte est prêt : ta progression te suit sur tous tes appareils.', 'Your account is ready: your progress follows you on every device.', 'Tu cuenta está lista: tu progreso te sigue en todos tus dispositivos.', 'Dein Konto ist bereit: Dein Fortschritt begleitet dich auf jedem Gerät.', 'A tua conta está pronta: o teu progresso acompanha-te em todos os aparelhos.', 'Il tuo account è pronto: i tuoi progressi ti seguono su ogni dispositivo.'], l),
  kicker: tx(['Compte créé', 'Account created', 'Cuenta creada', 'Konto erstellt', 'Conta criada', 'Account creato'], l),
  hero: 'bienvenue',
  eyebrow: tx(['Nouvelle recrue', 'New recruit', 'Nuevo recluta', 'Neuer Rekrut', 'Novo recruta', 'Nuova recluta'], l),
  h1: tx(['Bienvenue, {p}', 'Welcome, {p}', 'Bienvenido, {p}', 'Willkommen, {p}', 'Bem-vindo, {p}', 'Benvenuto, {p}'], l, { p: d.pseudo }),
  lead: [tx(['Ton compte FRONT ZÉRO est prêt. Ta progression, tes armes et tes tenues sont maintenant sauvegardées sur le serveur : elles te suivent sur chaque appareil où tu te connectes avec Google.', 'Your FRONT ZÉRO account is ready. Your progress, weapons and outfits are now saved on the server: they follow you on every device where you sign in with Google.', 'Tu cuenta de FRONT ZÉRO está lista. Tu progreso, tus armas y tus atuendos se guardan ahora en el servidor: te siguen en cada dispositivo donde inicies sesión con Google.', 'Dein FRONT ZÉRO-Konto ist bereit. Dein Fortschritt, deine Waffen und deine Outfits sind jetzt auf dem Server gespeichert: Sie begleiten dich auf jedem Gerät, auf dem du dich mit Google anmeldest.', 'A tua conta FRONT ZÉRO está pronta. O teu progresso, as tuas armas e os teus equipamentos ficam agora guardados no servidor: acompanham-te em cada aparelho onde entrares com o Google.', 'Il tuo account FRONT ZÉRO è pronto. I tuoi progressi, le tue armi e le tue tenute sono ora salvati sul server: ti seguono su ogni dispositivo in cui accedi con Google.'], l)],
  blocks: [{ k: 'tiles', items: [
    [tx(['Jouer tout de suite', 'Play right away', 'Juega ya', 'Sofort spielen', 'Joga já', 'Gioca subito'], l), tx(['Un clic et tu es en partie, en ligne, dans le navigateur, sans rien installer.', 'One click and you are in a match, online, in the browser, nothing to install.', 'Un clic y estás en partida, en línea, en el navegador, sin instalar nada.', 'Ein Klick und du bist im Match, online, im Browser, ohne Installation.', 'Um clique e estás em partida, online, no navegador, sem instalar nada.', 'Un clic e sei in partita, online, nel browser, senza installare nulla.'], l)],
    [tx(['Tenir le front', 'Hold the front', 'Mantén el frente', 'Halte die Front', 'Segura a frente', 'Tieni il fronte'], l), tx(['Sur le front vivant, chaque partie fait avancer ton camp : VIGIE ou FOURNAISE.', 'On the living front, every match pushes your side forward: VIGIE or FOURNAISE.', 'En el frente vivo, cada partida hace avanzar a tu bando: VIGIE o FOURNAISE.', 'An der lebendigen Front bringt jede Runde deine Seite voran: VIGIE oder FOURNAISE.', 'Na frente viva, cada partida faz avançar o teu lado: VIGIE ou FOURNAISE.', 'Sul fronte vivo, ogni partita fa avanzare la tua fazione: VIGIE o FOURNAISE.'], l)],
    [tx(['Progresser', 'Level up', 'Progresa', 'Aufsteigen', 'Progride', 'Progredisci'], l), tx(['Gagne de l’XP, débloque armes, tenues et titres en jouant.', 'Earn XP, unlock weapons, outfits and titles by playing.', 'Gana XP y desbloquea armas, atuendos y títulos jugando.', 'Sammle XP und schalte beim Spielen Waffen, Outfits und Titel frei.', 'Ganha XP e desbloqueia armas, equipamentos e títulos a jogar.', 'Guadagna XP e sblocca armi, tenute e titoli giocando.'], l)],
  ] }],
  cta: { label: tx(['Rejoindre le front', 'Join the front', 'Unirme al frente', 'Zur Front', 'Entrar na frente', 'Raggiungi il fronte'], l), href: link('welcome') },
  after: [tx(['Ton compte garde ton pseudo, ta progression et l’adresse de cet e-mail, seulement pour les messages liés à ton compte (bienvenue, achats). Tu peux télécharger ou supprimer tes données à tout moment dans « Mon compte ».', 'Your account keeps your nickname, your progress and the address of this email, only for messages about your account (welcome, purchases). You can download or delete your data at any time in “My account”.', 'Tu cuenta guarda tu apodo, tu progreso y la dirección de este correo, solo para los mensajes sobre tu cuenta (bienvenida, compras). Puedes descargar o eliminar tus datos cuando quieras en «Mi cuenta».', 'Dein Konto speichert deinen Spielernamen, deinen Fortschritt und die Adresse dieser E-Mail, nur für Nachrichten zu deinem Konto (Willkommen, Käufe). Du kannst deine Daten jederzeit unter „Mein Konto“ herunterladen oder löschen.', 'A tua conta guarda o teu nome de jogador, o teu progresso e o endereço deste e-mail, apenas para mensagens sobre a tua conta (boas-vindas, compras). Podes descarregar ou eliminar os teus dados a qualquer momento em «A minha conta».', 'Il tuo account conserva il tuo nickname, i tuoi progressi e l’indirizzo di questa e-mail, solo per i messaggi sul tuo account (benvenuto, acquisti). Puoi scaricare o eliminare i tuoi dati in qualsiasi momento in «Il mio account».'], l)],
  why: tx(['Tu reçois cet e-mail parce que tu viens de créer un compte FRONT ZÉRO avec cette adresse Google.', 'You are getting this email because you just created a FRONT ZÉRO account with this Google address.', 'Recibes este correo porque acabas de crear una cuenta de FRONT ZÉRO con esta dirección de Google.', 'Du erhältst diese E-Mail, weil du gerade mit dieser Google-Adresse ein FRONT ZÉRO-Konto erstellt hast.', 'Recebes este e-mail porque acabaste de criar uma conta FRONT ZÉRO com este endereço Google.', 'Ricevi questa e-mail perché hai appena creato un account FRONT ZÉRO con questo indirizzo Google.'], l),
});

const PASS_NAME = ['brevet d’officier', 'officer’s commission', 'despacho de oficial', 'Offizierspatent', 'patente de oficial', 'brevetto da ufficiale'];
const PASS_NAME_UP = ['Brevet d’officier', 'Officer’s commission', 'Despacho de oficial', 'Offizierspatent', 'Patente de oficial', 'Brevetto da ufficiale'];
const waiver = (l, d) => tx(['Tu as demandé l’accès immédiat à ce contenu numérique et renoncé ainsi à ton droit de rétractation (CGV du {v}, acceptées le {at}).', 'You asked for immediate access to this digital content and thereby waived your right of withdrawal (Terms of Sale of {v}, accepted on {at}).', 'Solicitaste el acceso inmediato a este contenido digital y renunciaste así a tu derecho de desistimiento (Condiciones de venta del {v}, aceptadas el {at}).', 'Du hast den sofortigen Zugang zu diesem digitalen Inhalt verlangt und damit auf dein Widerrufsrecht verzichtet (AGB vom {v}, akzeptiert am {at}).', 'Pediste o acesso imediato a este conteúdo digital e renunciaste assim ao teu direito de livre resolução (Condições de venda de {v}, aceites a {at}).', 'Hai chiesto l’accesso immediato a questo contenuto digitale e hai così rinunciato al diritto di recesso (Condizioni di vendita del {v}, accettate il {at}).'], l, { v: d.cgv ? fmtDate(Date.parse(d.cgv + 'T12:00:00Z'), l) : '—', at: fmtDate(d.consentAt || d.at, l) });

B.order = (l, d) => {
  const pass = d.item === 'pass', ref = d.ref || '—';
  const rows = [];
  if (d.pseudo) rows.push([tx(W.account, l), d.pseudo]);
  if (pass) rows.push([tx(W.item, l), tx(PASS_NAME_UP, l) + (d.season ? ' · ' + d.season : '')]);
  else {
    rows.push([tx(W.item, l), tx(['Pack de {n} Éclats', 'Pack of {n} Éclats', 'Pack de {n} Éclats', 'Paket mit {n} Éclats', 'Pack de {n} Éclats', 'Pacchetto da {n} Éclats'], l, { n: num(d.base || d.ec, l) })]);
    if (d.offered > 0) rows.push([tx(['Éclats offerts', 'Bonus Éclats', 'Éclats de regalo', 'Bonus-Éclats', 'Éclats oferecidos', 'Éclats in regalo'], l), '+' + num(d.offered, l), d.first ? tx(['doublés : premier achat', 'doubled: first purchase', 'duplicados: primera compra', 'verdoppelt: erster Kauf', 'duplicados: primeira compra', 'raddoppiati: primo acquisto'], l) : '']);
    rows.push([tx(['Total crédité', 'Total credited', 'Total acreditado', 'Gutgeschrieben', 'Total creditado', 'Totale accreditato'], l), num(d.ec, l) + ' Éclats']);
  }
  rows.push([tx(W.paid, l), money(d.cents, l)], [tx(W.date, l), fmtDate(d.at, l)], [tx(W.ref, l), ref, d.sref ? tx(W.stripeRef, l) + colon(l) + d.sref : '']);
  return {
    subject: pass ? tx(['Commande confirmée : brevet d’officier', 'Order confirmed: officer’s commission', 'Pedido confirmado: despacho de oficial', 'Bestellung bestätigt: Offizierspatent', 'Encomenda confirmada: patente de oficial', 'Ordine confermato: brevetto da ufficiale'], l)
      : tx(['Commande confirmée : {n} Éclats', 'Order confirmed: {n} Éclats', 'Pedido confirmado: {n} Éclats', 'Bestellung bestätigt: {n} Éclats', 'Encomenda confirmada: {n} Éclats', 'Ordine confermato: {n} Éclats'], l, { n: num(d.ec, l) }),
    pre: tx(['Merci ! Voici le récapitulatif de ton achat du {d}.', 'Thank you! Here is the summary of your purchase of {d}.', '¡Gracias! Este es el resumen de tu compra del {d}.', 'Danke! Hier ist die Übersicht deines Kaufs vom {d}.', 'Obrigado! Aqui está o resumo da tua compra de {d}.', 'Grazie! Ecco il riepilogo del tuo acquisto del {d}.'], l, { d: fmtDate(d.at, l) }),
    kicker: tx(['Commande', 'Order', 'Pedido', 'Bestellung', 'Encomenda', 'Ordine'], l) + ' ' + ref,
    hero: 'commande',
    eyebrow: tx(['Commande confirmée', 'Order confirmed', 'Pedido confirmado', 'Bestellung bestätigt', 'Encomenda confirmada', 'Ordine confermato'], l),
    h1: pass ? tx(['Brevet d’officier obtenu', 'Officer’s commission obtained', 'Despacho de oficial obtenido', 'Offizierspatent erhalten', 'Patente de oficial obtida', 'Brevetto da ufficiale ottenuto'], l)
      : tx(['{n} Éclats sur ton compte', '{n} Éclats in your account', '{n} Éclats en tu cuenta', '{n} Éclats auf deinem Konto', '{n} Éclats na tua conta', '{n} Éclats nel tuo account'], l, { n: num(d.ec, l) }),
    lead: [pass
      ? tx(['Merci pour ton achat. La piste Officier du passe de saison{s} est ouverte : ses récompenses se débloquent au fil des paliers, en jouant.', 'Thank you for your purchase. The Officer track of the season pass{s} is open: its rewards unlock tier by tier as you play.', 'Gracias por tu compra. La pista Oficial del pase de temporada{s} está abierta: sus recompensas se desbloquean nivel a nivel, jugando.', 'Danke für deinen Kauf. Die Offiziersspur des Saisonpasses{s} ist offen: Ihre Belohnungen werden Stufe für Stufe beim Spielen freigeschaltet.', 'Obrigado pela tua compra. A pista Oficial do passe de temporada{s} está aberta: as recompensas desbloqueiam-se patamar a patamar, a jogar.', 'Grazie per il tuo acquisto. La pista Ufficiale del pass stagionale{s} è aperta: le sue ricompense si sbloccano livello dopo livello, giocando.'], l, { s: d.season ? ' ' + quote(d.season, l) : '' })
      : tx(['Merci pour ton achat. Tes Éclats sont déjà sur ton compte : tu peux les utiliser dans la boutique dès maintenant.', 'Thank you for your purchase. Your Éclats are already in your account: you can spend them in the shop right now.', 'Gracias por tu compra. Tus Éclats ya están en tu cuenta: puedes usarlos en la tienda ahora mismo.', 'Danke für deinen Kauf. Deine Éclats sind schon auf deinem Konto: Du kannst sie sofort im Shop ausgeben.', 'Obrigado pela tua compra. Os teus Éclats já estão na tua conta: podes usá-los na loja agora mesmo.', 'Grazie per il tuo acquisto. I tuoi Éclats sono già nel tuo account: puoi usarli subito nel negozio.'], l)],
    blocks: [{ k: 'rows', rows }, { k: 'note', text: waiver(l, d) }],
    cta: { label: tx(W.back, l), href: link('order') },
    after: [tx(W.helpOrder, l, { ref })],
    why: tx(W.whyPay, l), cgvLink: true,
  };
};

const plusPerks = (l, d) => [
  ['+' + num(PLUS.instant, l) + ' Éclats', tx(['crédités dès le paiement de chaque mois', 'credited as soon as each month is paid', 'acreditados en cuanto se paga cada mes', 'gutgeschrieben, sobald ein Monat bezahlt ist', 'creditados assim que cada mês é pago', 'accreditati appena ogni mese è pagato'], l)],
  ['+' + num(PLUS.daily, l) + ' ' + tx(['Éclats par jour', 'Éclats a day', 'Éclats al día', 'Éclats pro Tag', 'Éclats por dia', 'Éclats al giorno'], l), tx(['à récupérer chaque jour de connexion pendant {d} jours : jusqu’à {m} Éclats par mois', 'to claim each day you play, for {d} days: up to {m} Éclats a month', 'para recoger cada día de conexión durante {d} días: hasta {m} Éclats al mes', 'an jedem Login-Tag abzuholen, {d} Tage lang: bis zu {m} Éclats im Monat', 'a receber em cada dia de ligação durante {d} dias: até {m} Éclats por mês', 'da ritirare ogni giorno di accesso per {d} giorni: fino a {m} Éclats al mese'], l, { d: PLUS.days, m: num(PLUS.instant + PLUS.daily * PLUS.days, l) })],
  ['+' + PLUS.xp + ' % XP', tx(['sur chaque partie, tant que FRONT+ est actif', 'on every match, while FRONT+ is active', 'en cada partida, mientras FRONT+ esté activo', 'in jeder Runde, solange FRONT+ aktiv ist', 'em cada partida, enquanto o FRONT+ estiver ativo', 'in ogni partita, finché FRONT+ è attivo'], l)],
  [tx(['Camouflage du mois', 'Camo of the month', 'Camuflaje del mes', 'Tarnung des Monats', 'Camuflagem do mês', 'Mimetica del mese'], l), (d.camo ? d.camo + ' · ' : '') + tx(['une finition d’arme gardée même après l’abonnement', 'a weapon finish you keep even after the subscription', 'un acabado de arma que conservas incluso tras la suscripción', 'ein Waffen-Finish, das dir auch nach dem Abo bleibt', 'um acabamento de arma que guardas mesmo depois da subscrição', 'una finitura d’arma che resta tua anche dopo l’abbonamento'], l)],
  [tx(['Badge FRONT+', 'FRONT+ badge', 'Insignia FRONT+', 'FRONT+-Abzeichen', 'Insígnia FRONT+', 'Badge FRONT+'], l), tx(['à côté de ton pseudo, dans le salon et au tableau des scores', 'next to your nickname, in the lobby and on the scoreboard', 'junto a tu apodo, en la sala y en el marcador', 'neben deinem Spielernamen, in der Lobby und auf der Anzeigetafel', 'ao lado do teu nome, na sala e no quadro de pontuação', 'accanto al tuo nickname, nella lobby e nel tabellone'], l)],
];
const plusRows = (l, d, period) => {
  const rows = [];
  if (d.pseudo) rows.push([tx(W.account, l), d.pseudo]);
  rows.push([tx(['Formule', 'Plan', 'Plan', 'Abo', 'Plano', 'Piano'], l), tx(['FRONT+ · mensuel', 'FRONT+ · monthly', 'FRONT+ · mensual', 'FRONT+ · monatlich', 'FRONT+ · mensal', 'FRONT+ · mensile'], l)]);
  if (period && d.from && d.to) rows.push([tx(['Période', 'Period', 'Periodo', 'Zeitraum', 'Período', 'Periodo'], l), fmtDay(d.from, l) + ' – ' + fmtDate(d.to, l)]);
  rows.push([tx(W.paid, l), money(d.cents || PLUS.cents, l)], [tx(W.date, l), fmtDate(d.at, l)]);
  if (d.next) rows.push([tx(['Prochain renouvellement', 'Next renewal', 'Próxima renovación', 'Nächste Verlängerung', 'Próxima renovação', 'Prossimo rinnovo'], l), fmtDate(d.next, l), tx(['sauf résiliation', 'unless cancelled', 'salvo cancelación', 'sofern nicht gekündigt', 'salvo cancelamento', 'salvo disdetta'], l)]);
  rows.push([tx(W.ref, l), d.ref || '—', d.sref ? tx(W.stripeRef, l) + colon(l) + d.sref : '']);
  return rows;
};
const cancelHow = l => tx(['Résiliable à tout moment dans le jeu : « Mon compte » › FRONT+ › « Résilier FRONT+ ». FRONT+ reste alors actif jusqu’à la fin du mois payé, sans nouveau prélèvement ; le mois commencé n’est pas remboursé.', 'Cancel at any time in the game: “My account” › FRONT+ › “Cancel FRONT+”. FRONT+ then stays active until the end of the paid month, with no further payment; the month already started is not refunded.', 'Puedes cancelar cuando quieras en el juego: «Mi cuenta» › FRONT+ › «Cancelar FRONT+». FRONT+ sigue activo hasta el final del mes pagado, sin ningún cobro más; el mes empezado no se reembolsa.', 'Jederzeit im Spiel kündbar: „Mein Konto“ › FRONT+ › „FRONT+ kündigen“. FRONT+ bleibt dann bis zum Ende des bezahlten Monats aktiv, ohne weitere Abbuchung; der angefangene Monat wird nicht erstattet.', 'Podes cancelar a qualquer momento no jogo: «A minha conta» › FRONT+ › «Cancelar FRONT+». O FRONT+ fica ativo até ao fim do mês pago, sem nova cobrança; o mês começado não é reembolsado.', 'Puoi disdire in qualsiasi momento nel gioco: «Il mio account» › FRONT+ › «Disdici FRONT+». FRONT+ resta attivo fino alla fine del mese pagato, senza altri addebiti; il mese iniziato non viene rimborsato.'], l);

B.plus_on = (l, d) => ({
  subject: tx(['FRONT+ est actif', 'FRONT+ is active', 'FRONT+ está activo', 'FRONT+ ist aktiv', 'O FRONT+ está ativo', 'FRONT+ è attivo'], l),
  pre: tx(['{n} Éclats crédités, +{x} % d’XP et le camouflage du mois sont à toi.', '{n} Éclats credited, +{x}% XP and the camo of the month are yours.', '{n} Éclats acreditados, +{x} % de XP y el camuflaje del mes son tuyos.', '{n} Éclats gutgeschrieben, +{x} % XP und die Tarnung des Monats gehören dir.', '{n} Éclats creditados, +{x} % de XP e a camuflagem do mês são teus.', '{n} Éclats accreditati, +{x}% di XP e la mimetica del mese sono tuoi.'], l, { n: num(PLUS.instant, l), x: PLUS.xp }),
  kicker: 'FRONT+',
  hero: 'plus',
  eyebrow: tx(['Abonnement activé', 'Subscription started', 'Suscripción activada', 'Abo aktiviert', 'Subscrição ativada', 'Abbonamento attivato'], l),
  h1: tx(['FRONT+ est actif', 'FRONT+ is active', 'FRONT+ está activo', 'FRONT+ ist aktiv', 'O FRONT+ está ativo', 'FRONT+ è attivo'], l),
  lead: [tx(['Merci de soutenir FRONT ZÉRO{p}. Ton abonnement fonctionne dès maintenant ; voici ce que t’apporte chaque mois payé, sans aucun avantage au combat :', 'Thank you for supporting FRONT ZÉRO{p}. Your subscription works right now; here is what each paid month gives you, with no combat advantage at all:', 'Gracias por apoyar FRONT ZÉRO{p}. Tu suscripción funciona desde ya; esto es lo que te da cada mes pagado, sin ninguna ventaja en combate:', 'Danke, dass du FRONT ZÉRO unterstützt{p}. Dein Abo läuft ab sofort; das bringt dir jeder bezahlte Monat, ganz ohne Kampfvorteil:', 'Obrigado por apoiares o FRONT ZÉRO{p}. A tua subscrição funciona desde já; eis o que te dá cada mês pago, sem qualquer vantagem em combate:', 'Grazie per sostenere FRONT ZÉRO{p}. Il tuo abbonamento funziona da subito; ecco cosa ti dà ogni mese pagato, senza alcun vantaggio in combattimento:'], l, { p: d.pseudo ? ', ' + d.pseudo : '' })],
  blocks: [{ k: 'perks', items: plusPerks(l, d) }, { k: 'rows', rows: plusRows(l, d, true) }, { k: 'note', text: cancelHow(l) + ' ' + waiver(l, d) }],
  cta: { label: tx(['Récupérer mes Éclats du jour', 'Claim today’s Éclats', 'Recoger mis Éclats de hoy', 'Heutige Éclats abholen', 'Receber os Éclats de hoje', 'Ritira gli Éclats di oggi'], l), href: link('plus_on') },
  after: [tx(['Stripe t’envoie aussi son propre reçu pour chaque mois payé.', 'Stripe also sends you its own receipt for each paid month.', 'Stripe también te envía su propio recibo por cada mes pagado.', 'Stripe schickt dir außerdem für jeden bezahlten Monat einen eigenen Beleg.', 'A Stripe também te envia o seu próprio recibo por cada mês pago.', 'Stripe ti invia anche la propria ricevuta per ogni mese pagato.'], l), tx(W.helpOrder, l, { ref: d.ref || '—' })],
  why: tx(W.whyPay, l), cgvLink: true,
});

B.plus_renew = (l, d) => ({
  subject: tx(['FRONT+ renouvelé : {n} Éclats crédités', 'FRONT+ renewed: {n} Éclats credited', 'FRONT+ renovado: {n} Éclats acreditados', 'FRONT+ verlängert: {n} Éclats gutgeschrieben', 'FRONT+ renovado: {n} Éclats creditados', 'FRONT+ rinnovato: {n} Éclats accreditati'], l, { n: num(PLUS.instant, l) }),
  pre: tx(['Un nouveau mois de FRONT+ commence. Ton camouflage du mois t’attend.', 'A new month of FRONT+ begins. Your camo of the month is waiting.', 'Empieza un nuevo mes de FRONT+. Tu camuflaje del mes te espera.', 'Ein neuer FRONT+-Monat beginnt. Deine Tarnung des Monats wartet.', 'Começa um novo mês de FRONT+. A tua camuflagem do mês está à tua espera.', 'Inizia un nuovo mese di FRONT+. La tua mimetica del mese ti aspetta.'], l),
  kicker: 'FRONT+',
  hero: 'plus',
  eyebrow: tx(['Abonnement renouvelé', 'Subscription renewed', 'Suscripción renovada', 'Abo verlängert', 'Subscrição renovada', 'Abbonamento rinnovato'], l),
  h1: tx(['Un nouveau mois de FRONT+', 'A new month of FRONT+', 'Un nuevo mes de FRONT+', 'Ein neuer Monat FRONT+', 'Um novo mês de FRONT+', 'Un nuovo mese di FRONT+'], l),
  lead: [tx(['Ton abonnement vient d’être renouvelé. {n} Éclats sont déjà sur ton compte{c}. Pense à tes {d} Éclats quotidiens : jusqu’à {m} Éclats sur le mois.', 'Your subscription has just been renewed. {n} Éclats are already in your account{c}. Remember your {d} daily Éclats: up to {m} Éclats this month.', 'Tu suscripción acaba de renovarse. {n} Éclats ya están en tu cuenta{c}. No olvides tus {d} Éclats diarios: hasta {m} Éclats este mes.', 'Dein Abo wurde gerade verlängert. {n} Éclats sind schon auf deinem Konto{c}. Denk an deine {d} täglichen Éclats: bis zu {m} Éclats in diesem Monat.', 'A tua subscrição acabou de ser renovada. {n} Éclats já estão na tua conta{c}. Lembra-te dos teus {d} Éclats diários: até {m} Éclats este mês.', 'Il tuo abbonamento è appena stato rinnovato. {n} Éclats sono già nel tuo account{c}. Ricorda i tuoi {d} Éclats giornalieri: fino a {m} Éclats questo mese.'], l, {
    n: num(PLUS.instant, l), d: PLUS.daily, m: num(PLUS.instant + PLUS.daily * PLUS.days, l),
    c: d.camo ? tx([', avec le camouflage « {c} »', ', with the “{c}” camo', ', con el camuflaje «{c}»', ', dazu die Tarnung „{c}“', ', com a camuflagem «{c}»', ', con la mimetica «{c}»'], l, { c: d.camo }) : '' })],
  blocks: [{ k: 'rows', rows: plusRows(l, d, true) }, { k: 'note', text: cancelHow(l) }],
  cta: { label: tx(['Récupérer mes Éclats du jour', 'Claim today’s Éclats', 'Recoger mis Éclats de hoy', 'Heutige Éclats abholen', 'Receber os Éclats de hoje', 'Ritira gli Éclats di oggi'], l), href: link('plus_renew') },
  after: [tx(W.helpOrder, l, { ref: d.ref || '—' })],
  why: tx(W.whyPay, l), cgvLink: true,
});

B.plus_cancel = (l, d) => ({
  subject: tx(['Résiliation de FRONT+ confirmée', 'FRONT+ cancellation confirmed', 'Cancelación de FRONT+ confirmada', 'Kündigung von FRONT+ bestätigt', 'Cancelamento do FRONT+ confirmado', 'Disdetta di FRONT+ confermata'], l),
  pre: tx(['FRONT+ reste actif jusqu’au {d}. Aucun nouveau prélèvement.', 'FRONT+ stays active until {d}. No further payment.', 'FRONT+ sigue activo hasta el {d}. Ningún cobro más.', 'FRONT+ bleibt bis {d} aktiv. Keine weitere Abbuchung.', 'O FRONT+ fica ativo até {d}. Nenhuma nova cobrança.', 'FRONT+ resta attivo fino al {d}. Nessun altro addebito.'], l, { d: fmtDate(d.end, l) }),
  kicker: 'FRONT+',
  eyebrow: tx(['Résiliation enregistrée', 'Cancellation recorded', 'Cancelación registrada', 'Kündigung erfasst', 'Cancelamento registado', 'Disdetta registrata'], l),
  h1: tx(['Résiliation confirmée', 'Cancellation confirmed', 'Cancelación confirmada', 'Kündigung bestätigt', 'Cancelamento confirmado', 'Disdetta confermata'], l),
  lead: [tx(['C’est noté{p}. FRONT+ reste actif jusqu’au {d} : d’ici là, tu gardes tous tes avantages, y compris les Éclats quotidiens. Ensuite, plus aucun prélèvement.', 'Done{p}. FRONT+ stays active until {d}: until then you keep every benefit, daily Éclats included. After that, no further payment.', 'Hecho{p}. FRONT+ sigue activo hasta el {d}: hasta entonces conservas todas tus ventajas, incluidos los Éclats diarios. Después, ningún cobro más.', 'Erledigt{p}. FRONT+ bleibt bis {d} aktiv: Bis dahin behältst du alle Vorteile, auch die täglichen Éclats. Danach keine weitere Abbuchung.', 'Feito{p}. O FRONT+ fica ativo até {d}: até lá, manténs todas as vantagens, incluindo os Éclats diários. Depois, nenhuma nova cobrança.', 'Fatto{p}. FRONT+ resta attivo fino al {d}: fino ad allora mantieni tutti i vantaggi, compresi gli Éclats giornalieri. Dopo, nessun altro addebito.'], l, { p: d.pseudo ? ', ' + d.pseudo : '', d: fmtDate(d.end, l) })],
  blocks: [{ k: 'rows', rows: [
    ...(d.pseudo ? [[tx(W.account, l), d.pseudo]] : []),
    [tx(['Fin de FRONT+', 'FRONT+ ends', 'Fin de FRONT+', 'Ende von FRONT+', 'Fim do FRONT+', 'Fine di FRONT+'], l), fmtDate(d.end, l)],
    [tx(['Prochain prélèvement', 'Next payment', 'Próximo cobro', 'Nächste Abbuchung', 'Próxima cobrança', 'Prossimo addebito'], l), tx(['aucun', 'none', 'ninguno', 'keine', 'nenhuma', 'nessuno'], l)],
  ] }, { k: 'note', text: tx(['Tu gardes les Éclats déjà reçus et les camouflages des mois payés. Tu as changé d’avis ? « Réactiver FRONT+ » dans « Mon compte », avant le {d}, annule la résiliation sans rien payer de plus.', 'You keep the Éclats you already received and the camos of the paid months. Changed your mind? “Reactivate FRONT+” in “My account”, before {d}, undoes the cancellation at no extra cost.', 'Conservas los Éclats ya recibidos y los camuflajes de los meses pagados. ¿Cambiaste de idea? «Reactivar FRONT+» en «Mi cuenta», antes del {d}, anula la cancelación sin pagar nada más.', 'Bereits erhaltene Éclats und die Tarnungen der bezahlten Monate bleiben dir. Umentschieden? „FRONT+ reaktivieren“ unter „Mein Konto“ hebt die Kündigung vor dem {d} auf, ohne Mehrkosten.', 'Guardas os Éclats já recebidos e as camuflagens dos meses pagos. Mudaste de ideias? «Reativar o FRONT+» em «A minha conta», antes de {d}, anula o cancelamento sem pagar mais nada.', 'Conservi gli Éclats già ricevuti e le mimetiche dei mesi pagati. Hai cambiato idea? «Riattiva FRONT+» in «Il mio account», prima del {d}, annulla la disdetta senza costi aggiuntivi.'], l, { d: fmtDate(d.end, l) }) }],
  cta: { label: tx(W.back, l), href: link('plus_cancel') },
  after: [tx(W.help, l)],
  why: tx(W.whyAccount, l), cgvLink: true,
});

B.plus_end = (l, d) => ({
  subject: tx(['Ton abonnement FRONT+ est terminé', 'Your FRONT+ subscription has ended', 'Tu suscripción a FRONT+ ha terminado', 'Dein FRONT+-Abo ist beendet', 'A tua subscrição FRONT+ terminou', 'Il tuo abbonamento FRONT+ è terminato'], l),
  pre: tx(['Aucun nouveau prélèvement. Tes camouflages restent à toi.', 'No further payment. Your camos stay yours.', 'Ningún cobro más. Tus camuflajes siguen siendo tuyos.', 'Keine weitere Abbuchung. Deine Tarnungen bleiben dir.', 'Nenhuma nova cobrança. As tuas camuflagens continuam a ser tuas.', 'Nessun altro addebito. Le tue mimetiche restano tue.'], l),
  kicker: 'FRONT+',
  eyebrow: tx(['Abonnement terminé', 'Subscription ended', 'Suscripción terminada', 'Abo beendet', 'Subscrição terminada', 'Abbonamento terminato'], l),
  h1: tx(['FRONT+ est terminé', 'FRONT+ has ended', 'FRONT+ ha terminado', 'FRONT+ ist beendet', 'O FRONT+ terminou', 'FRONT+ è terminato'], l),
  lead: [tx(['Ton abonnement FRONT+ a pris fin le {d}. Aucun nouveau prélèvement ne sera fait. Merci d’avoir soutenu le jeu{p} !', 'Your FRONT+ subscription ended on {d}. No further payment will be taken. Thank you for supporting the game{p}!', 'Tu suscripción a FRONT+ terminó el {d}. No se hará ningún cobro más. ¡Gracias por apoyar el juego{p}!', 'Dein FRONT+-Abo ist am {d} ausgelaufen. Es wird nichts mehr abgebucht. Danke, dass du das Spiel unterstützt hast{p}!', 'A tua subscrição FRONT+ terminou a {d}. Não será feita nenhuma nova cobrança. Obrigado por teres apoiado o jogo{p}!', 'Il tuo abbonamento FRONT+ è terminato il {d}. Non verrà fatto alcun altro addebito. Grazie per aver sostenuto il gioco{p}!'], l, { d: fmtDate(d.end, l), p: d.pseudo ? ', ' + d.pseudo : '' })],
  blocks: [{ k: 'note', text: tx(['Ce qui reste à toi : les Éclats déjà reçus et les camouflages des mois payés. Le badge FRONT+ et le bonus d’XP s’arrêtent avec l’abonnement. Tu peux reprendre FRONT+ quand tu veux, depuis l’écran « Obtenir des Éclats ».', 'What stays yours: the Éclats you already received and the camos of the paid months. The FRONT+ badge and the XP bonus stop with the subscription. You can take FRONT+ again whenever you like, from the “Get Éclats” screen.', 'Lo que sigue siendo tuyo: los Éclats ya recibidos y los camuflajes de los meses pagados. La insignia FRONT+ y el bonus de XP se detienen con la suscripción. Puedes volver a FRONT+ cuando quieras desde la pantalla «Obtener Éclats».', 'Was dir bleibt: die bereits erhaltenen Éclats und die Tarnungen der bezahlten Monate. Das FRONT+-Abzeichen und der XP-Bonus enden mit dem Abo. Du kannst FRONT+ jederzeit wieder abschließen, über den Bildschirm „Éclats erhalten“.', 'O que continua a ser teu: os Éclats já recebidos e as camuflagens dos meses pagos. A insígnia FRONT+ e o bónus de XP terminam com a subscrição. Podes voltar ao FRONT+ quando quiseres, no ecrã «Obter Éclats».', 'Cosa resta tuo: gli Éclats già ricevuti e le mimetiche dei mesi pagati. Il badge FRONT+ e il bonus di XP si fermano con l’abbonamento. Puoi riprendere FRONT+ quando vuoi, dalla schermata «Ottieni Éclats».'], l) }],
  cta: { label: tx(W.back, l), href: link('plus_end') },
  after: [tx(W.help, l)],
  why: tx(W.whyAccount, l), cgvLink: true,
});

B.refund = (l, d) => {
  const what = d.what || 'pack', rows = [];
  if (d.pseudo) rows.push([tx(W.account, l), d.pseudo]);
  rows.push([tx(W.item, l), what === 'pass' ? tx(PASS_NAME_UP, l) : what === 'plus' ? tx(['FRONT+ · un mois', 'FRONT+ · one month', 'FRONT+ · un mes', 'FRONT+ · ein Monat', 'FRONT+ · um mês', 'FRONT+ · un mese'], l) : tx(['Pack de {n} Éclats', 'Pack of {n} Éclats', 'Pack de {n} Éclats', 'Paket mit {n} Éclats', 'Pack de {n} Éclats', 'Pacchetto da {n} Éclats'], l, { n: num(d.base || d.ec, l) })]);       // [mails] the pack by its size (as in the order mail), the bonus included in « taken »
  rows.push([tx(['Montant remboursé', 'Amount refunded', 'Importe reembolsado', 'Erstatteter Betrag', 'Montante reembolsado', 'Importo rimborsato'], l), money(d.cents, l)]);
  rows.push([tx(['Date du remboursement', 'Refund date', 'Fecha del reembolso', 'Datum der Erstattung', 'Data do reembolso', 'Data del rimborso'], l), fmtDate(d.at, l)]);
  if (d.taken > 0) rows.push([tx(['Éclats repris', 'Éclats taken back', 'Éclats retirados', 'Zurückgenommene Éclats', 'Éclats retirados', 'Éclats ritirati'], l), '−' + num(d.taken, l)]);
  if (d.debt > 0) rows.push([tx(['À déduire des prochains Éclats', 'To deduct from future Éclats', 'A descontar de los próximos Éclats', 'Von künftigen Éclats abzuziehen', 'A descontar dos próximos Éclats', 'Da detrarre dai prossimi Éclats'], l), num(d.debt, l)]);
  rows.push([tx(W.ref, l), d.ref || '—', d.sref ? tx(W.stripeRef, l) + colon(l) + d.sref : '']);
  const rule = what === 'pass'
    ? tx(['Comme le prévoient nos CGV (article 11), le brevet d’officier a été retiré, avec les objets de la piste Officier qui en dépendent et les Éclats gagnés sur cette piste.', 'As our Terms of Sale provide (article 11), the officer’s commission has been removed, together with the Officer track items that depend on it and the Éclats earned on that track.', 'Como prevén nuestras Condiciones de venta (artículo 11), se ha retirado el despacho de oficial, junto con los objetos de la pista Oficial que dependen de él y los Éclats ganados en esa pista.', 'Wie in unseren AGB (Artikel 11) vorgesehen, wurde das Offizierspatent entfernt, zusammen mit den davon abhängigen Gegenständen der Offiziersspur und den dort verdienten Éclats.', 'Como preveem as nossas Condições de venda (artigo 11), a patente de oficial foi retirada, com os objetos da pista Oficial que dela dependem e os Éclats ganhos nessa pista.', 'Come previsto dalle nostre Condizioni di vendita (articolo 11), il brevetto da ufficiale è stato ritirato, insieme agli oggetti della pista Ufficiale che ne dipendono e agli Éclats guadagnati su quella pista.'], l)
    : what === 'plus'
      ? tx(['Comme le prévoient nos CGV (articles 6 bis et 11), le mois FRONT+ remboursé perd ses Éclats ({n} à l’activation et ceux récupérés chaque jour) et son camouflage.', 'As our Terms of Sale provide (articles 6 bis and 11), the refunded FRONT+ month loses its Éclats ({n} at activation and those claimed each day) and its camo.', 'Como prevén nuestras Condiciones de venta (artículos 6 bis y 11), el mes de FRONT+ reembolsado pierde sus Éclats ({n} al activarse y los recogidos cada día) y su camuflaje.', 'Wie in unseren AGB (Artikel 6 bis und 11) vorgesehen, verliert der erstattete FRONT+-Monat seine Éclats ({n} bei der Aktivierung und die täglich abgeholten) und seine Tarnung.', 'Como preveem as nossas Condições de venda (artigos 6 bis e 11), o mês FRONT+ reembolsado perde os seus Éclats ({n} na ativação e os recebidos cada dia) e a sua camuflagem.', 'Come previsto dalle nostre Condizioni di vendita (articoli 6 bis e 11), il mese FRONT+ rimborsato perde i suoi Éclats ({n} all’attivazione e quelli ritirati ogni giorno) e la sua mimetica.'], l, { n: num(PLUS.instant, l) })
      : tx(['Comme le prévoient nos CGV (article 11), les Éclats de cette commande ont été repris sur ton solde. Les objets déjà obtenus restent à toi.', 'As our Terms of Sale provide (article 11), the Éclats of this order have been taken back from your balance. Items you already got stay yours.', 'Como prevén nuestras Condiciones de venta (artículo 11), los Éclats de este pedido se han retirado de tu saldo. Los objetos ya obtenidos siguen siendo tuyos.', 'Wie in unseren AGB (Artikel 11) vorgesehen, wurden die Éclats dieser Bestellung von deinem Guthaben abgezogen. Bereits erhaltene Gegenstände bleiben dir.', 'Como preveem as nossas Condições de venda (artigo 11), os Éclats desta encomenda foram retirados do teu saldo. Os objetos já obtidos continuam a ser teus.', 'Come previsto dalle nostre Condizioni di vendita (articolo 11), gli Éclats di questo ordine sono stati ritirati dal tuo saldo. Gli oggetti già ottenuti restano tuoi.'], l);
  const debt = d.debt > 0 ? ' ' + tx(['{n} Éclats manquaient sur ton solde : ils seront déduits des prochains Éclats que tu recevras.', '{n} Éclats were missing from your balance: they will be deducted from the next Éclats you receive.', 'Faltaban {n} Éclats en tu saldo: se descontarán de los próximos Éclats que recibas.', 'Auf deinem Guthaben fehlten {n} Éclats: Sie werden von den nächsten Éclats abgezogen, die du erhältst.', 'Faltavam {n} Éclats no teu saldo: serão descontados dos próximos Éclats que receberes.', 'Mancavano {n} Éclats sul tuo saldo: verranno detratti dai prossimi Éclats che riceverai.'], l, { n: num(d.debt, l) }) : '';
  return {
    subject: tx(['Remboursement traité', 'Refund processed', 'Reembolso tramitado', 'Erstattung bearbeitet', 'Reembolso processado', 'Rimborso elaborato'], l),
    pre: tx(['{a} reviennent sur ton moyen de paiement.', '{a} is on its way back to your payment method.', '{a} vuelven a tu medio de pago.', '{a} gehen zurück auf dein Zahlungsmittel.', '{a} voltam para o teu meio de pagamento.', '{a} tornano sul tuo metodo di pagamento.'], l, { a: money(d.cents, l) }),
    kicker: tx(['Remboursement', 'Refund', 'Reembolso', 'Erstattung', 'Reembolso', 'Rimborso'], l),
    eyebrow: tx(['Remboursement', 'Refund', 'Reembolso', 'Erstattung', 'Reembolso', 'Rimborso'], l),
    h1: tx(['Remboursement traité', 'Refund processed', 'Reembolso tramitado', 'Erstattung bearbeitet', 'Reembolso processado', 'Rimborso elaborato'], l),
    lead: [tx(['Le remboursement de {a} a été traité : il revient sur le moyen de paiement utilisé. Selon ta banque, il apparaît en général sous 5 à 10 jours.', 'The refund of {a} has been processed: it goes back to the payment method you used. Depending on your bank, it usually shows within 5 to 10 days.', 'El reembolso de {a} se ha tramitado: vuelve al medio de pago que usaste. Según tu banco, suele aparecer en 5 a 10 días.', 'Die Erstattung von {a} wurde bearbeitet: Sie geht auf das verwendete Zahlungsmittel zurück. Je nach Bank erscheint sie meist innerhalb von 5 bis 10 Tagen.', 'O reembolso de {a} foi processado: volta para o meio de pagamento utilizado. Consoante o teu banco, aparece normalmente em 5 a 10 dias.', 'Il rimborso di {a} è stato elaborato: torna sul metodo di pagamento usato. A seconda della banca, di solito compare entro 5-10 giorni.'], l, { a: money(d.cents, l) })],
    blocks: [{ k: 'rows', rows }, { k: 'note', text: rule + debt }],
    cta: { label: tx(W.back, l), href: link('refund') },
    after: [tx(W.helpOrder, l, { ref: d.ref || '—' })],
    why: tx(W.whyPay, l), cgvLink: true,
  };
};

/* ---------- the front block (marketing mails) ---------- */
function frontBlock(l, d, caption) {
  const f = d.front; if (!f || !f.A || !f.B) return null;
  return { k: 'front', A: f.A, B: f.B, total: f.total || (f.A.terr + f.B.terr), mine: d.side || null, caption };
}
const standing = (l, d) => {
  const f = d.front; if (!f || !f.A || !f.B) return '';
  const lead = f.A.terr === f.B.terr ? null : f.A.terr > f.B.terr ? 'A' : 'B';
  if (!lead) return tx(['Les deux camps sont à égalité : {n} territoires chacun.', 'Both sides are level: {n} territories each.', 'Los dos bandos están igualados: {n} territorios cada uno.', 'Beide Seiten liegen gleichauf: je {n} Gebiete.', 'Os dois lados estão empatados: {n} territórios cada um.', 'Le due fazioni sono in parità: {n} territori ciascuna.'], l, { n: f.A.terr });
  const w = f[lead], o = f[lead === 'A' ? 'B' : 'A'];
  return tx(['{w} tient {a} territoires, {o} en tient {b}.', '{w} holds {a} territories, {o} holds {b}.', '{w} controla {a} territorios, {o} controla {b}.', '{w} hält {a} Gebiete, {o} hält {b}.', '{w} controla {a} territórios, {o} controla {b}.', '{w} tiene {a} territori, {o} ne tiene {b}.'], l, { w: w.name, a: w.terr, o: o.name, b: o.terr });
};
const sideLine = (l, d) => {
  const f = d.front; if (!f || !d.side || !f[d.side]) return '';
  const me = f[d.side], them = f[d.side === 'A' ? 'B' : 'A'];
  const k = me.terr > them.terr ? 0 : me.terr < them.terr ? 1 : 2;
  return [
    tx(['Ton camp, {s}, est en tête : il faut tenir jusqu’au bout.', 'Your side, {s}, is ahead: now it has to hold until the end.', 'Tu bando, {s}, va en cabeza: hay que aguantar hasta el final.', 'Deine Seite, {s}, liegt vorn: Jetzt heißt es durchhalten.', 'O teu lado, {s}, está à frente: é preciso aguentar até ao fim.', 'La tua fazione, {s}, è in testa: bisogna tenere fino alla fine.'], l, { s: me.name }),
    tx(['Ton camp, {s}, est derrière : il a besoin de toi pour reprendre du terrain.', 'Your side, {s}, is behind: it needs you to win ground back.', 'Tu bando, {s}, va por detrás: te necesita para recuperar terreno.', 'Deine Seite, {s}, liegt zurück: Sie braucht dich, um Boden gutzumachen.', 'O teu lado, {s}, está atrás: precisa de ti para recuperar terreno.', 'La tua fazione, {s}, è indietro: ha bisogno di te per riguadagnare terreno.'], l, { s: me.name }),
    tx(['Ton camp, {s}, est à égalité : chaque partie peut faire basculer la saison.', 'Your side, {s}, is level: every match can tip the season.', 'Tu bando, {s}, está igualado: cada partida puede decidir la temporada.', 'Deine Seite, {s}, liegt gleichauf: Jede Runde kann die Saison entscheiden.', 'O teu lado, {s}, está empatado: cada partida pode decidir a temporada.', 'La tua fazione, {s}, è in parità: ogni partita può decidere la stagione.'], l, { s: me.name }),
  ][k];
};
const flipsBlock = (l, d) => {
  const ev = Array.isArray(d.flips) ? d.flips.slice(0, 3) : [];
  if (!ev.length) return null;
  return { k: 'events', title: tx(['Derniers mouvements', 'Latest moves', 'Últimos movimientos', 'Letzte Bewegungen', 'Últimos movimentos', 'Ultimi movimenti'], l), items: ev.map(e => tx(['{d} · {m} passe à {s}', '{d} · {m} falls to {s}', '{d} · {m} pasa a {s}', '{d} · {m} geht an {s}', '{d} · {m} passa para {s}', '{d} · {m} passa a {s}'], l, { d: fmtDay(e.t, l), m: e.map, s: e.sideName })) };
};
const seasonEnds = (l, d) => d.seasonEnd ? tx(['La saison {n} se termine le {d} : chaque partie compte.', 'Season {n} ends on {d}: every match counts.', 'La temporada {n} termina el {d}: cada partida cuenta.', 'Saison {n} endet am {d}: Jede Runde zählt.', 'A temporada {n} termina a {d}: cada partida conta.', 'La stagione {n} finisce il {d}: ogni partita conta.'], l, { n: d.season || 1, d: fmtDate(d.seasonEnd, l) }) : '';

B.back7 = (l, d) => ({
  subject: tx(['Le front a bougé sans toi', 'The front moved without you', 'El frente se movió sin ti', 'Die Front hat sich ohne dich bewegt', 'A frente mexeu-se sem ti', 'Il fronte si è mosso senza di te'], l),
  pre: (standing(l, d) || tx(['Une semaine sans toi sur le front.', 'A week without you on the front.', 'Una semana sin ti en el frente.', 'Eine Woche ohne dich an der Front.', 'Uma semana sem ti na frente.', 'Una settimana senza di te al fronte.'], l)) + ' ' + tx(['Ton camp a besoin de toi.', 'Your side needs you.', 'Tu bando te necesita.', 'Deine Seite braucht dich.', 'O teu lado precisa de ti.', 'La tua fazione ha bisogno di te.'], l),
  kicker: tx(W.livingFront, l) + (d.season ? ' · ' + tx(W.seasonN, l, { n: d.season }) : ''),
  hero: 'front',
  eyebrow: tx(['Rapport du front', 'Front report', 'Parte del frente', 'Frontbericht', 'Relatório da frente', 'Rapporto dal fronte'], l),
  h1: tx(['Le front a bougé sans toi', 'The front moved without you', 'El frente se movió sin ti', 'Die Front hat sich ohne dich bewegt', 'A frente mexeu-se sem ti', 'Il fronte si è mosso senza di te'], l),
  lead: [tx(['Une semaine qu’on ne t’a pas vu, {p}. Pendant ce temps, la ligne de front n’a pas cessé de bouger.', 'It has been a week since we last saw you, {p}. Meanwhile, the front line never stopped moving.', 'Hace una semana que no te vemos, {p}. Mientras tanto, la línea del frente no ha dejado de moverse.', 'Seit einer Woche haben wir dich nicht gesehen, {p}. In der Zeit hat sich die Frontlinie ständig verschoben.', 'Há uma semana que não te vemos, {p}. Entretanto, a linha da frente não parou de se mexer.', 'È una settimana che non ti vediamo, {p}. Nel frattempo la linea del fronte non ha smesso di muoversi.'], l, { p: d.pseudo }), [standing(l, d), sideLine(l, d)].filter(Boolean).join(' ')].filter(Boolean),
  blocks: [frontBlock(l, d), flipsBlock(l, d)].filter(Boolean),
  cta: { label: tx(['Reprendre ma place', 'Take my place back', 'Recuperar mi puesto', 'Zurück auf meinen Posten', 'Retomar o meu posto', 'Riprendi il mio posto'], l), href: link('back7') },
  after: [seasonEnds(l, d)].filter(Boolean),
  mkt: true,
});

B.back30 = (l, d) => ({
  subject: tx(['Ta place t’attend sur le front', 'Your place on the front is waiting', 'Tu puesto en el frente te espera', 'Dein Platz an der Front wartet', 'O teu posto na frente está à tua espera', 'Il tuo posto al fronte ti aspetta'], l),
  pre: tx(['Un mois sans toi : voici où en est la guerre.', 'A month without you: here is how the war stands.', 'Un mes sin ti: así va la guerra.', 'Ein Monat ohne dich: So steht der Krieg.', 'Um mês sem ti: eis como está a guerra.', 'Un mese senza di te: ecco a che punto è la guerra.'], l),
  kicker: tx(W.livingFront, l),
  hero: 'retour',
  eyebrow: tx(['Rappel au front', 'Called back to the front', 'Llamada al frente', 'Zurück an die Front', 'Chamada à frente', 'Richiamo al fronte'], l),
  h1: tx(['Ta place t’attend', 'Your place is waiting', 'Tu puesto te espera', 'Dein Platz wartet', 'O teu posto espera-te', 'Il tuo posto ti aspetta'], l),
  lead: [tx(['Un mois sans nouvelles, {p} ! Ton compte, ta progression et tes tenues sont toujours là, exactement comme tu les as laissés.', 'A month without news, {p}! Your account, your progress and your outfits are still here, exactly as you left them.', '¡Un mes sin noticias, {p}! Tu cuenta, tu progreso y tus atuendos siguen aquí, tal como los dejaste.', 'Ein Monat ohne Nachricht, {p}! Dein Konto, dein Fortschritt und deine Outfits sind noch da, genau so, wie du sie verlassen hast.', 'Um mês sem notícias, {p}! A tua conta, o teu progresso e os teus equipamentos continuam aqui, tal como os deixaste.', 'Un mese senza notizie, {p}! Il tuo account, i tuoi progressi e le tue tenute sono ancora qui, esattamente come li hai lasciati.'], l, { p: d.pseudo }), standing(l, d)].filter(Boolean),
  blocks: [frontBlock(l, d), { k: 'note', text: tx(['Une partie prend quelques minutes, directement dans ton navigateur, sans rien installer.', 'A match takes a few minutes, right in your browser, with nothing to install.', 'Una partida dura unos minutos, directamente en tu navegador, sin instalar nada.', 'Eine Runde dauert ein paar Minuten, direkt im Browser, ohne Installation.', 'Uma partida demora poucos minutos, diretamente no navegador, sem instalar nada.', 'Una partita dura pochi minuti, direttamente nel browser, senza installare nulla.'], l) }].filter(Boolean),
  cta: { label: tx(['Revenir au combat', 'Back into the fight', 'Volver al combate', 'Zurück in den Kampf', 'Voltar ao combate', 'Torna a combattere'], l), href: link('back30') },
  after: [seasonEnds(l, d)].filter(Boolean),
  mkt: true,
});

B.season_new = (l, d) => ({
  subject: tx(['Saison {n} : le front repart à zéro', 'Season {n}: the front starts from zero', 'Temporada {n}: el frente vuelve a cero', 'Saison {n}: Die Front beginnt bei null', 'Temporada {n}: a frente volta ao zero', 'Stagione {n}: il fronte riparte da zero'], l, { n: d.season }),
  pre: tx(['Nouvelle saison du front vivant, du {a} au {b}. Tout est à reprendre.', 'A new season of the living front, from {a} to {b}. Everything is up for grabs.', 'Nueva temporada del frente vivo, del {a} al {b}. Todo está por conquistar.', 'Neue Saison der lebendigen Front, vom {a} bis {b}. Alles ist wieder offen.', 'Nova temporada da frente viva, de {a} a {b}. Está tudo por conquistar.', 'Nuova stagione del fronte vivo, dal {a} al {b}. Tutto è da riconquistare.'], l, { a: fmtDay(d.start, l), b: fmtDate(d.end - 60e3, l) }),
  kicker: tx(W.livingFront, l) + ' · ' + tx(W.seasonN, l, { n: d.season }),
  hero: 'saison',
  eyebrow: tx(['Nouvelle saison', 'New season', 'Nueva temporada', 'Neue Saison', 'Nova temporada', 'Nuova stagione'], l),
  h1: tx(['La saison {n} est lancée', 'Season {n} has begun', 'Empieza la temporada {n}', 'Saison {n} hat begonnen', 'A temporada {n} começou', 'La stagione {n} è iniziata'], l, { n: d.season }),
  lead: [tx(['Le front vivant repart à zéro{p} : les territoires reviennent à la ligne de départ et les points des deux camps sont remis à zéro. Les premières parties de la saison pèsent lourd.', 'The living front starts from zero{p}: territories go back to the starting line and both sides’ points are reset. The first matches of the season weigh heavily.', 'El frente vivo vuelve a cero{p}: los territorios regresan a la línea de salida y los puntos de los dos bandos se reinician. Las primeras partidas de la temporada pesan mucho.', 'Die lebendige Front beginnt bei null{p}: Die Gebiete kehren zur Startlinie zurück, die Punkte beider Seiten werden zurückgesetzt. Die ersten Runden der Saison zählen viel.', 'A frente viva volta ao zero{p}: os territórios regressam à linha de partida e os pontos dos dois lados voltam a zero. As primeiras partidas da temporada pesam muito.', 'Il fronte vivo riparte da zero{p}: i territori tornano alla linea di partenza e i punti delle due fazioni si azzerano. Le prime partite della stagione contano molto.'], l, { p: d.pseudo ? ', ' + d.pseudo : '' })],
  blocks: [{ k: 'rows', rows: [
    [tx(['Début', 'Starts', 'Inicio', 'Beginn', 'Início', 'Inizio'], l), fmtDate(d.start, l)],
    [tx(['Fin', 'Ends', 'Fin', 'Ende', 'Fim', 'Fine'], l), fmtDate(d.end - 60e3, l)],       // [mails] a season ends at 00:00 Paris: its last day is the day before
    [tx(['Durée', 'Length', 'Duración', 'Dauer', 'Duração', 'Durata'], l), tx(['{n} jours', '{n} days', '{n} días', '{n} Tage', '{n} dias', '{n} giorni'], l, { n: d.days || 20 })],
    ...(d.lastWinner ? [[tx(['Saison précédente', 'Last season', 'Temporada anterior', 'Letzte Saison', 'Temporada anterior', 'Stagione precedente'], l), tx(['victoire de {s}', 'won by {s}', 'victoria de {s}', 'Sieg für {s}', 'vitória de {s}', 'vittoria di {s}'], l, { s: d.lastWinner })]] : []),
  ] }],
  cta: { label: tx(['Rejoindre la saison {n}', 'Join season {n}', 'Unirme a la temporada {n}', 'Saison {n} beitreten', 'Entrar na temporada {n}', 'Entra nella stagione {n}'], l, { n: d.season }), href: link('season_new') },
  after: [],
  mkt: true,
});

B.season_end = (l, d) => ({
  subject: tx(['Plus que 48 h : la saison {n} se joue maintenant', 'Only 48 hours left: season {n} is decided now', 'Solo quedan 48 h: la temporada {n} se decide ahora', 'Nur noch 48 Stunden: Saison {n} wird jetzt entschieden', 'Faltam só 48 h: a temporada {n} decide-se agora', 'Mancano solo 48 ore: la stagione {n} si decide ora'], l, { n: d.season }),
  pre: [standing(l, d), tx(['Fin le {d}.', 'Ends {d}.', 'Termina el {d}.', 'Ende am {d}.', 'Termina a {d}.', 'Fine il {d}.'], l, { d: fmtWhen(d.seasonEnd, l) })].filter(Boolean).join(' '),
  kicker: tx(W.livingFront, l) + ' · ' + tx(W.seasonN, l, { n: d.season }),
  hero: 'front',
  eyebrow: tx(['Dernières 48 heures', 'Final 48 hours', 'Últimas 48 horas', 'Letzte 48 Stunden', 'Últimas 48 horas', 'Ultime 48 ore'], l),
  h1: tx(['La saison {n} se joue maintenant', 'Season {n} is decided now', 'La temporada {n} se decide ahora', 'Saison {n} wird jetzt entschieden', 'A temporada {n} decide-se agora', 'La stagione {n} si decide ora'], l, { n: d.season }),
  lead: [tx(['La saison {n} se termine le {d}{p}.', 'Season {n} ends on {d}{p}.', 'La temporada {n} termina el {d}{p}.', 'Saison {n} endet am {d}{p}.', 'A temporada {n} termina a {d}{p}.', 'La stagione {n} finisce il {d}{p}.'], l, { n: d.season, d: fmtWhen(d.seasonEnd, l), p: d.pseudo ? ', ' + d.pseudo : '' }), [sideLine(l, d) || standing(l, d)].filter(Boolean).join(' ')].filter(Boolean),
  blocks: [frontBlock(l, d), { k: 'note', text: tx(['À la fin de la saison, le camp qui tient le plus de territoires l’emporte (à égalité : celui qui a le plus de points) et ses joueurs actifs sont récompensés ; les trois meilleurs joueurs du classement entrent au palmarès.', 'At the end of the season, the side holding the most territories wins (if level: the one with the most points) and its active players are rewarded; the top three players of the ranking enter the hall of fame.', 'Al final de la temporada gana el bando que controla más territorios (en caso de empate: el que tenga más puntos) y sus jugadores activos reciben recompensas; los tres mejores jugadores de la clasificación entran en el palmarés.', 'Am Saisonende gewinnt die Seite mit den meisten Gebieten (bei Gleichstand: die mit den meisten Punkten), und ihre aktiven Spieler werden belohnt; die drei besten Spieler der Wertung kommen in die Ruhmeshalle.', 'No fim da temporada ganha o lado que controla mais territórios (em caso de empate: o que tiver mais pontos) e os seus jogadores ativos são recompensados; os três melhores jogadores da classificação entram no palmarés.', 'Alla fine della stagione vince la fazione che tiene più territori (in caso di parità: quella con più punti) e i suoi giocatori attivi vengono ricompensati; i tre migliori giocatori della classifica entrano nell’albo d’oro.'], l) }].filter(Boolean),
  cta: { label: tx(['Défendre mon camp', 'Defend my side', 'Defender mi bando', 'Meine Seite verteidigen', 'Defender o meu lado', 'Difendi la mia fazione'], l), href: link('season_end') },
  after: [],
  mkt: true,
});

/* ---------- HTML ---------- */
const P = (s, style) => `<p style="margin:0 0 16px;font-family:${BODY};font-size:16px;line-height:1.6;color:${C.body};${style || ''}">${s}</p>`;
function blockHtml(b, l) {
  if (b.k === 'rows') {
    const rows = b.rows.map(([k, v, sm], i) => `<tr><td class="fz-rk" style="padding:11px 12px 11px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${BODY};font-size:14px;line-height:1.4;color:${C.muted};vertical-align:top;width:44%">${esc(k)}</td><td class="fz-rv" style="padding:11px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${BODY};font-size:15px;line-height:1.4;color:${C.title};font-weight:bold;text-align:right;vertical-align:top">${escR(v)}${sm ? `<br><span style="font-weight:normal;font-size:12px;color:${C.muted};word-break:break-all">${esc(sm)}</span>` : ''}</td></tr>`).join('');
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.tile}" style="background:${C.tile};border:1px solid ${C.line};border-radius:6px;margin:4px 0 20px"><tr><td style="padding:6px 18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table></td></tr></table>`;
  }
  if (b.k === 'perks') {
    const rows = b.items.map(([t, s]) => `<tr><td width="26" style="width:26px;padding:10px 0 10px;vertical-align:top;font-family:${BODY};font-size:14px;line-height:22px;color:${C.amber}">&#9670;</td><td style="padding:10px 0;vertical-align:top;font-family:${BODY};font-size:15px;line-height:1.45;color:${C.body}"><span style="font-family:${HEAD};font-size:19px;font-weight:bold;letter-spacing:.02em;color:${C.title}">${esc(t)}</span><br>${esc(s)}</td></tr>`).join('');
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px">${rows}</table>`;
  }
  if (b.k === 'tiles') {
    const cells = b.items.map(([t, s], i) => `<td class="fz-col" width="33%" valign="top" style="width:33%;vertical-align:top;padding:0 ${i < b.items.length - 1 ? 6 : 0}px 0 ${i ? 6 : 0}px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.tile}" style="background:${C.tile};border:1px solid ${C.line};border-top:2px solid ${C.amber};border-radius:4px"><tr><td style="padding:14px 14px 16px"><div style="font-family:${HEAD};font-size:18px;line-height:1.15;font-weight:bold;text-transform:uppercase;letter-spacing:.04em;color:${C.title};margin:0 0 6px">${esc(t)}</div><div style="font-family:${BODY};font-size:14px;line-height:1.5;color:${C.body}">${esc(s)}</div></td></tr></table></td>`).join('');
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 22px"><tr>${cells}</tr></table>`;
  }
  if (b.k === 'front') {
    const tot = Math.max(1, b.total), pa = Math.max(4, Math.min(96, Math.round(b.A.terr / tot * 100))), pb = 100 - pa;
    const side = (s, key) => {
      const mine = b.mine === key;
      return `<td class="fz-col" width="50%" valign="top" style="width:50%;vertical-align:top;padding:${key === 'A' ? '0 6px 0 0' : '0 0 0 6px'}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.tile}" style="background:${C.tile};border:1px solid ${mine ? s.color : C.line};border-radius:4px"><tr><td style="padding:14px 16px">
<div style="font-family:${HEAD};font-size:15px;font-weight:bold;letter-spacing:.12em;color:${s.color};text-transform:uppercase">${esc(s.name)}${mine ? ` <span style="font-family:${BODY};font-size:11px;letter-spacing:.06em;color:${C.muted};text-transform:none">· ${esc(tx(W.yourSide, l))}</span>` : ''}</div>
<div style="font-family:${HEAD};font-size:38px;line-height:1.05;font-weight:bold;color:${C.title};margin:4px 0 0">${esc(num(s.terr, l))} <span style="font-family:${BODY};font-size:14px;font-weight:normal;color:${C.muted}">${esc(tx(W.territories, l))}</span></div>
<div style="font-family:${BODY};font-size:13px;color:${C.muted};margin-top:2px">${esc(num(s.pts, l))} ${esc(tx(W.points, l))}</div></td></tr></table></td>`;
    };
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 10px"><tr>${side(b.A, 'A')}${side(b.B, 'B')}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr><td width="${pa}%" height="8" bgcolor="${b.A.color}" style="width:${pa}%;height:8px;line-height:8px;font-size:0;background:${b.A.color};border-radius:4px 0 0 4px">&nbsp;</td><td width="${pb}%" height="8" bgcolor="${b.B.color}" style="width:${pb}%;height:8px;line-height:8px;font-size:0;background:${b.B.color};border-radius:0 4px 4px 0">&nbsp;</td></tr>${b.caption ? `<tr><td colspan="2" style="padding-top:8px;font-family:${BODY};font-size:12px;color:${C.muted}">${esc(b.caption)}</td></tr>` : ''}</table>`;
  }
  if (b.k === 'events') {
    const rows = b.items.map((s, i) => `<tr><td style="padding:9px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${BODY};font-size:15px;line-height:1.45;color:${C.body}"><span style="color:${C.amber}">&#9656;</span>&nbsp; ${esc(s)}</td></tr>`).join('');
    return `<div style="font-family:${HEAD};font-size:14px;font-weight:bold;letter-spacing:.14em;text-transform:uppercase;color:${C.muted};margin:4px 0 4px">${esc(b.title)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px">${rows}</table>`;
  }
  if (b.k === 'note') return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px"><tr><td style="border-left:3px solid ${C.amber};padding:2px 0 2px 14px;font-family:${BODY};font-size:14px;line-height:1.55;color:${C.muted}">${esc(b.text)}</td></tr></table>`;
  return '';
}
function button(cta) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 26px"><tr><td align="center" bgcolor="${C.amber}" style="background:${C.amber};border-radius:4px">
<!--[if mso]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${esc(cta.href)}" style="height:48px;v-text-anchor:middle;width:280px;" stroke="f" fillcolor="${C.amber}"><w:anchorlock/><center style="color:${C.ink};font-family:Arial,sans-serif;font-size:16px;font-weight:bold;letter-spacing:1px;">${esc(cta.label.toUpperCase())}</center></v:rect><![endif]-->
<!--[if !mso]><!-- --><a href="${esc(cta.href)}" target="_blank" style="display:inline-block;padding:15px 30px;font-family:${HEAD};font-size:18px;line-height:18px;font-weight:bold;letter-spacing:.1em;text-transform:uppercase;color:${C.ink};text-decoration:none;border-radius:4px;mso-hide:all">${esc(cta.label)}&nbsp;&nbsp;&#8250;</a><!--<![endif]-->
</td></tr></table>`;
}
function html(kind, l, m, ctx) {
  const img = (ctx && ctx.img) || SITE + '/mail/';
  const site = SITE.replace('https://', '');
  const links = [[tx(W.privacy, l), SITE + '/confidentialite.html'], [tx(W.legal, l), SITE + '/mentions-legales.html']];
  if (m.cgvLink) links.push([tx(W.cgv, l), SITE + '/cgv.html']);
  const linkHtml = links.map(([t, h]) => `<a href="${esc(h)}" target="_blank" style="color:${C.muted};text-decoration:underline">${esc(t)}</a>`).join(' &nbsp;·&nbsp; ');
  const unsub = m.mkt && ctx && ctx.unsub ? `<p style="margin:14px 0 0;font-family:${BODY};font-size:13px;line-height:1.5"><a href="${esc(ctx.unsub)}" target="_blank" style="color:${C.amberText};text-decoration:underline;font-weight:bold">${esc(tx(W.unsub, l))}</a></p>` : '';
  const why = m.mkt ? (ctx && ctx.consentAt ? tx(W.whyMkt, l, { date: fmtDate(ctx.consentAt, l) }) : tx(W.whyMktNoDate, l)) : (m.why || tx(W.whyAccount, l));
  const hero = m.hero ? `<tr><td bgcolor="${C.card}" style="background:${C.card};padding:0;font-size:0;line-height:0"><img src="${esc(img + 'hero-' + m.hero + '.jpg')}" width="600" height="240" alt="${esc(tx(HERO[m.hero], l))}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;text-decoration:none;color:${C.muted};font-family:${BODY};font-size:13px;line-height:1.4;background:${C.tile}"></td></tr>` : '';
  const lead = m.lead.map((s, i) => P(escR(s), i === 0 ? 'font-size:17px;color:#e6dcc0' : '')).join('');
  const after = (m.after || []).filter(Boolean).map(s => P(escR(s), `font-size:14px;color:${C.muted}`)).join('');
  return `<!DOCTYPE html>
<html lang="${langOf(l)}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(m.subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0!important;padding:0!important;width:100%!important;background:${C.page}}
a{color:${C.amberText}}
@media (max-width:620px){
  .fz-px{padding-left:22px!important;padding-right:22px!important}
  .fz-h1{font-size:30px!important;line-height:1.08!important}
  .fz-col{display:block!important;width:100%!important;padding:0 0 10px 0!important}
  .fz-kick{display:none!important}
  .fz-rk{width:40%!important}
}
@media (prefers-color-scheme:dark){ .fz-page{background:${C.page}!important} .fz-card{background:${C.card}!important} }
</style>
</head>
<body class="fz-page" bgcolor="${C.page}" style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.page}">${esc(m.pre)}${'&#8199;&#65279;&#847; '.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" class="fz-page" style="background:${C.page}">
<tr><td align="center" style="padding:24px 10px 28px">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="fz-card" bgcolor="${C.card}" style="width:100%;max-width:600px;background:${C.card};border:1px solid ${C.line};border-radius:6px;border-collapse:separate;overflow:hidden">
<tr><td height="3" bgcolor="${C.amber}" style="height:3px;line-height:3px;font-size:0;background:${C.amber}">&nbsp;</td></tr>
<tr><td bgcolor="${C.head}" style="background:${C.head};padding:16px 28px" class="fz-px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="vertical-align:middle"><a href="${esc(link(kind))}" target="_blank" style="text-decoration:none"><img src="${esc(img + 'logo.png')}" width="147" height="40" alt="FRONT ZÉRO" style="display:block;width:147px;height:40px;border:0;outline:none;color:${C.title};font-family:${HEAD};font-size:22px;font-weight:bold;letter-spacing:.06em"></a></td>
<td class="fz-kick" align="right" valign="middle" style="vertical-align:middle;font-family:${HEAD};font-size:13px;font-weight:bold;letter-spacing:.16em;text-transform:uppercase;color:${C.muted}">${esc(m.kicker || '')}</td>
</tr></table></td></tr>
${hero}
<tr><td class="fz-px" bgcolor="${C.card}" style="background:${C.card};padding:${m.hero ? '6px' : '30px'} 40px 8px">
<div style="font-family:${HEAD};font-size:14px;font-weight:bold;letter-spacing:.2em;text-transform:uppercase;color:${C.amber};margin:0 0 8px">${esc(m.eyebrow)}</div>
<h1 class="fz-h1" style="margin:0 0 18px;font-family:${HEAD};font-size:38px;line-height:1.05;font-weight:bold;letter-spacing:.01em;text-transform:uppercase;color:${C.title}">${esc(m.h1)}</h1>
${lead}
${(m.blocks || []).map(b => blockHtml(b, l)).join('\n')}
${m.cta ? button(m.cta) : ''}
${after}
<p style="margin:6px 0 26px;font-family:${BODY};font-size:15px;line-height:1.5;color:${C.body}">${esc(tx(W.signoff, l))}<br><span style="font-family:${HEAD};font-size:17px;font-weight:bold;letter-spacing:.06em;color:${C.title}">${esc(tx(W.team, l))}</span></p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td class="fz-px" style="padding:20px 28px 0;font-family:${BODY};font-size:12px;line-height:1.6;color:${C.muted};text-align:center">
<p style="margin:0 0 8px;font-family:${HEAD};font-size:14px;font-weight:bold;letter-spacing:.12em;color:${C.body}">FRONT ZÉRO &nbsp;·&nbsp; <a href="${esc(link(kind))}" target="_blank" style="color:${C.body};text-decoration:none">${site}</a> &nbsp;·&nbsp; <a href="mailto:contact@frontzero.io" style="color:${C.body};text-decoration:none">contact@frontzero.io</a></p>
<p style="margin:0 0 8px">${esc(why)}</p>
<p style="margin:0">${linkHtml}</p>
${unsub}
</td></tr></table>
</td></tr></table>
</body>
</html>`;
}

/* ---------- plain text ---------- */
function text(kind, l, m, ctx) {
  const out = [], line = '—'.repeat(28);
  out.push('FRONT ZÉRO' + (m.kicker ? ' · ' + m.kicker : ''), line, '', m.eyebrow.toUpperCase(), m.h1, '');
  for (const s of m.lead) out.push(s, '');
  for (const b of m.blocks || []) {
    if (b.k === 'rows') { for (const [k, v, sm] of b.rows) out.push(`${k}${colon(l)}${v}${sm ? ` (${sm})` : ''}`); out.push(''); }
    else if (b.k === 'perks') { for (const [t, s] of b.items) out.push(`◆ ${t} — ${s}`); out.push(''); }
    else if (b.k === 'tiles') { for (const [t, s] of b.items) out.push(`◆ ${t} — ${s}`); out.push(''); }
    else if (b.k === 'front') { for (const k of ['A', 'B']) { const s = b[k]; out.push(`${s.name}${b.mine === k ? ` (${tx(W.yourSide, l)})` : ''}${colon(l)}${num(s.terr, l)} ${tx(W.territories, l)} · ${num(s.pts, l)} ${tx(W.points, l)}`); } out.push(''); }
    else if (b.k === 'events') { out.push(b.title.toUpperCase()); for (const s of b.items) out.push('▸ ' + s); out.push(''); }
    else if (b.k === 'note') out.push(b.text, '');
  }
  if (m.cta) out.push(`${m.cta.label}${colon(l)}${m.cta.href}`, '');
  for (const s of (m.after || []).filter(Boolean)) out.push(s, '');
  out.push(tx(W.signoff, l), tx(W.team, l), '', line);
  out.push('FRONT ZÉRO · frontzero.io · contact@frontzero.io');
  out.push(m.mkt ? (ctx && ctx.consentAt ? tx(W.whyMkt, l, { date: fmtDate(ctx.consentAt, l) }) : tx(W.whyMktNoDate, l)) : (m.why || tx(W.whyAccount, l)));
  out.push(`${tx(W.privacy, l)}${colon(l)}${SITE}/confidentialite.html`, `${tx(W.legal, l)}${colon(l)}${SITE}/mentions-legales.html`);
  if (m.cgvLink) out.push(`${tx(W.cgv, l)}${colon(l)}${SITE}/cgv.html`);
  if (m.mkt && ctx && ctx.unsub) out.push(`${tx(W.unsub, l)}${colon(l)}${ctx.unsub}`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

/** -> { subject, preheader, html, text, marketing } ; ctx: { img, unsub (https link, marketing only), consentAt }. Throws on an unknown kind. */
function render(kind, lang, data, ctx) {
  if (!B[kind]) throw new Error('unknown mail kind ' + kind);
  const l = langOf(lang), m = B[kind](l, data || {});
  if (MARKETING.has(kind)) m.mkt = true;
  return { subject: m.subject, preheader: m.pre, html: html(kind, l, m, ctx || {}), text: text(kind, l, m, ctx || {}), marketing: !!m.mkt };
}

/** Example data of a kind (admin preview, previews of the tests). t: the clock. */
function sample(kind, lang, t) {
  t = Number.isFinite(t) ? t : Date.now();
  let camo = null; try { const PC = require('./plus-camo.js'); camo = m => PC.name(PC.idAt(t + m * 31 * 86400e3), langOf(lang)); } catch { camo = null; }       // the month's camo in the mail's language
  const D = 86400e3, sides = { A: { name: 'VIGIE', color: '#3cc9a6', terr: 7, pts: 18420 }, B: { name: 'FOURNAISE', color: '#e57a3a', terr: 6, pts: 17150 }, total: 13 };
  const base = { pseudo: 'Sentinelle_42', at: t };
  switch (kind) {
    case 'welcome': return base;
    case 'order': return { ...base, item: 'pack', ec: 1100, base: 1000, offered: 100, first: false, cents: 999, ref: 'FZ-7K3Q9D2M', sref: 'pi_3QxExampleOnly000', cgv: CONSENT_VERSION, consentAt: t };
    case 'plus_on': return { ...base, cents: 499, from: t, to: t + 30 * D, next: t + 30 * D, camo: camo ? camo(0) : 'FRONT+ Givre · Décembre 2026', ref: 'FZ-P4N8W2XA', sref: 'in_1QxExampleOnly000', cgv: CONSENT_VERSION, consentAt: t };
    case 'plus_renew': return { ...base, cents: 499, from: t, to: t + 31 * D, next: t + 31 * D, camo: camo ? camo(1) : 'FRONT+ Braise · Janvier 2027', ref: 'FZ-R6T1B5YC', sref: 'in_1QxExampleOnly001' };
    case 'plus_cancel': return { ...base, end: t + 18 * D };
    case 'plus_end': return { ...base, end: t };
    case 'refund': return { ...base, what: 'pack', ec: 1100, base: 1000, cents: 999, taken: 800, debt: 300, ref: 'FZ-7K3Q9D2M', sref: 'pi_3QxExampleOnly000' };
    case 'back7': return { ...base, front: sides, side: 'B', season: 2, seasonEnd: t + 9 * D, flips: [{ t: t - 1 * D, map: 'Le Port', sideName: 'VIGIE' }, { t: t - 2 * D, map: 'Raffinerie Noirval', sideName: 'FOURNAISE' }, { t: t - 4 * D, map: 'Col Blanc', sideName: 'VIGIE' }] };
    case 'back30': return { ...base, front: sides, side: 'A', season: 2, seasonEnd: t + 9 * D };
    case 'season_new': return { ...base, season: 3, start: t, end: t + 20 * D, days: 20, lastWinner: 'VIGIE' };
    case 'season_end': return { ...base, front: sides, side: 'B', season: 2, seasonEnd: t + 47 * 3600e3 };
    default: return base;
  }
}

module.exports = { LANGS, KINDS, MARKETING, CONSENT, CONSENT_VERSION, PLUS, render, sample, langOf, fmtDate, money, num };
