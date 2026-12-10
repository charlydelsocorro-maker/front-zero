// FRONT ZÉRO — the account panel (loaded by account-ui.js on click, never at boot). Loads Google Identity Services
// (https://accounts.google.com/gsi/client) only here, renders Google's own button, then: pseudo for a new account, done.
// Signed in: pseudo, sync state, « Télécharger mes données », « Se déconnecter », « Supprimer mon compte » (with a confirmation).
// [admin-2] « Mon compte »: profile picture (« Changer de photo » opens the picker of avatars.js: the game's own pictures only), pseudo, member
// since, level with its XP bar, credits, Éclats, the Éclats purchases (GET /api/pay/wallet), and what is kept on the account vs on this device.
// Links to confidentialite.html and mentions-legales.html. Six languages. Escape closes it without touching the menu behind.
// [mails] When the server sends mails (GET /api/mail/info): the news box (unticked) at sign-up, an « E-mails » section (masked address, the
// same box to change one's mind, « Ajouter mon adresse Google maintenant » for an older account) and the keep text that mentions the address.
const GIS_URL = 'https://accounts.google.com/gsi/client';
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {
  title: ['Compte FRONT ZÉRO', 'FRONT ZÉRO account', 'Cuenta FRONT ZÉRO', 'FRONT ZÉRO-Konto', 'Conta FRONT ZÉRO', 'Account FRONT ZÉRO'],
  keep: ['On garde seulement un pseudo et ta progression de jeu. Jamais ton e-mail, ton nom ni ta photo.', 'We only keep a nickname and your game progress. Never your email, your name or your picture.', 'Solo guardamos un apodo y tu progreso de juego. Nunca tu correo, tu nombre ni tu foto.', 'Wir speichern nur einen Spielernamen und deinen Spielfortschritt. Nie deine E-Mail, deinen Namen oder dein Foto.', 'Guardamos apenas um nome de jogador e o teu progresso. Nunca o teu e-mail, o teu nome nem a tua foto.', 'Conserviamo solo un nickname e i tuoi progressi di gioco. Mai la tua email, il tuo nome o la tua foto.'],
  carry: ['Ta progression actuelle (niveau {l}, {c} ₡) sera rattachée à ton compte.', 'Your current progress (level {l}, {c} ₡) will be added to your account.', 'Tu progreso actual (nivel {l}, {c} ₡) se añadirá a tu cuenta.', 'Dein aktueller Fortschritt (Level {l}, {c} ₡) wird deinem Konto hinzugefügt.', 'O teu progresso atual (nível {l}, {c} ₡) será juntado à tua conta.', 'I tuoi progressi attuali (livello {l}, {c} ₡) saranno aggiunti al tuo account.'],
  minors: ['Moins de 15 ans ? Demande l’accord d’un parent avant de créer un compte.', 'Under 15? Ask a parent for permission before creating an account.', '¿Menos de 15 años? Pide permiso a un padre o madre antes de crear una cuenta.', 'Unter 15? Frag vorher einen Elternteil um Erlaubnis.', 'Menos de 15 anos? Pede autorização a um dos pais antes de criar uma conta.', 'Meno di 15 anni? Chiedi il permesso a un genitore prima di creare un account.'],
  loading: ['Chargement de Google…', 'Loading Google…', 'Cargando Google…', 'Google wird geladen…', 'A carregar o Google…', 'Caricamento di Google…'],
  gisFail: ['Google ne répond pas. Vérifie ta connexion ou réessaie plus tard.', 'Google is not answering. Check your connection or try again later.', 'Google no responde. Revisa tu conexión o inténtalo más tarde.', 'Google antwortet nicht. Prüfe deine Verbindung oder versuche es später.', 'O Google não responde. Verifica a ligação ou tenta mais tarde.', 'Google non risponde. Controlla la connessione o riprova più tardi.'],
  localNote: ['La connexion Google ne marche que sur le site public du jeu.', 'Google sign-in only works on the game’s public site.', 'El acceso con Google solo funciona en el sitio público del juego.', 'Die Google-Anmeldung funktioniert nur auf der öffentlichen Seite des Spiels.', 'O início de sessão Google só funciona no site público do jogo.', 'L’accesso con Google funziona solo sul sito pubblico del gioco.'],
  off: ['Les comptes ne sont pas disponibles sur ce serveur.', 'Accounts are not available on this server.', 'Las cuentas no están disponibles en este servidor.', 'Konten sind auf diesem Server nicht verfügbar.', 'As contas não estão disponíveis neste servidor.', 'Gli account non sono disponibili su questo server.'],
  pseudoT: ['Choisis ton pseudo', 'Choose your nickname', 'Elige tu apodo', 'Wähle deinen Spielernamen', 'Escolhe o teu nome de jogador', 'Scegli il tuo nickname'],
  pseudoH: ['3 à 16 caractères : lettres, chiffres, _ et -. Les autres joueurs le verront.', '3 to 16 characters: letters, digits, _ and -. Other players will see it.', 'De 3 a 16 caracteres: letras, cifras, _ y -. Los demás jugadores lo verán.', '3 bis 16 Zeichen: Buchstaben, Ziffern, _ und -. Andere Spieler sehen ihn.', '3 a 16 caracteres: letras, algarismos, _ e -. Os outros jogadores vão vê-lo.', 'Da 3 a 16 caratteri: lettere, cifre, _ e -. Gli altri giocatori lo vedranno.'],
  create: ['Créer mon compte', 'Create my account', 'Crear mi cuenta', 'Konto erstellen', 'Criar a minha conta', 'Crea il mio account'],
  cancel: ['Annuler', 'Cancel', 'Cancelar', 'Abbrechen', 'Cancelar', 'Annulla'],
  close: ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Fechar', 'Chiudi'],
  free: ['Disponible', 'Available', 'Disponible', 'Verfügbar', 'Disponível', 'Disponibile'],
  checking: ['Vérification…', 'Checking…', 'Comprobando…', 'Wird geprüft…', 'A verificar…', 'Verifica…'],
  'why.format': ['3 à 16 caractères : lettres, chiffres, _ ou -.', '3 to 16 characters: letters, digits, _ or -.', 'De 3 a 16 caracteres: letras, cifras, _ o -.', '3 bis 16 Zeichen: Buchstaben, Ziffern, _ oder -.', '3 a 16 caracteres: letras, algarismos, _ ou -.', 'Da 3 a 16 caratteri: lettere, cifre, _ o -.'],
  'why.taken': ['Ce pseudo est déjà pris.', 'This nickname is taken.', 'Ese apodo ya está ocupado.', 'Dieser Name ist schon vergeben.', 'Esse nome já está ocupado.', 'Questo nickname è già preso.'],
  'why.blocked': ['Ce pseudo n’est pas accepté. Choisis-en un autre.', 'This nickname is not allowed. Pick another one.', 'Ese apodo no está permitido. Elige otro.', 'Dieser Name ist nicht erlaubt. Wähle einen anderen.', 'Esse nome não é permitido. Escolhe outro.', 'Questo nickname non è consentito. Scegline un altro.'],
  'why.reserved': ['Ce pseudo est réservé.', 'This nickname is reserved.', 'Ese apodo está reservado.', 'Dieser Name ist reserviert.', 'Esse nome está reservado.', 'Questo nickname è riservato.'],
  "heroT": ["Garde ta progression partout","Keep your progress everywhere","Guarda tu progreso en todas partes","Behalte deinen Fortschritt überall","Guarda o teu progresso em todo o lado","Conserva i progressi ovunque"],
  "b1": ["Ta progression suit ton compte sur tous tes appareils","Your progress follows your account on every device","Tu progreso te sigue en todos tus dispositivos","Dein Fortschritt folgt dir auf jedem Gerät","O teu progresso acompanha-te em todos os aparelhos","I tuoi progressi ti seguono su ogni dispositivo"],
  "b2": ["Ton pseudo est réservé : personne d’autre ne peut le prendre","Your nickname is reserved: nobody else can take it","Tu apodo queda reservado: nadie más puede usarlo","Dein Name ist reserviert: niemand sonst kann ihn nehmen","O teu nome fica reservado: mais ninguém o pode usar","Il tuo nickname è riservato: nessun altro può prenderlo"],
  "b3": ["Rien à installer, c’est gratuit","Nothing to install, it’s free","Nada que instalar, es gratis","Nichts zu installieren, kostenlos","Nada para instalar, é grátis","Niente da installare, è gratis"],
  "gchip": ["Compte Google","Google account","Cuenta de Google","Google-Konto","Conta Google","Account Google"],
  "saved": ["Progression sauvegardée automatiquement · {t}","Progress saved automatically · {t}","Progreso guardado automáticamente · {t}","Fortschritt automatisch gespeichert · {t}","Progresso guardado automaticamente · {t}","Progressi salvati automaticamente · {t}"],
  "savedNow": ["Progression sauvegardée automatiquement","Progress saved automatically","Progreso guardado automáticamente","Fortschritt automatisch gespeichert","Progresso guardado automaticamente","Progressi salvati automaticamente"],
  "saving": ["Sauvegarde en cours…","Saving…","Guardando…","Speichern läuft…","A guardar…","Salvataggio in corso…"],
  "lvl": ["Niveau {n}","Level {n}","Nivel {n}","Level {n}","Nível {n}","Livello {n}"],
  export: ['Télécharger mes données (fichier)','Download my data (file)','Descargar mis datos (archivo)','Meine Daten herunterladen (Datei)','Descarregar os meus dados (ficheiro)','Scarica i miei dati (file)'],
  signOut: ['Se déconnecter de cet appareil','Sign out of this device','Cerrar sesión en este dispositivo','Von diesem Gerät abmelden','Terminar sessão neste aparelho','Esci da questo dispositivo'],
  signOutNote: ['En te déconnectant, cet appareil repart d’une progression d’invité. La tienne reste sur ton compte.', 'Signing out puts this device back to a guest progress. Yours stays on your account.', 'Al cerrar sesión, este dispositivo vuelve a un progreso de invitado. El tuyo queda en tu cuenta.', 'Nach dem Abmelden startet dieses Gerät mit einem Gastfortschritt. Deiner bleibt im Konto.', 'Ao terminar a sessão, este aparelho volta a um progresso de convidado. O teu fica na conta.', 'Uscendo, questo dispositivo torna a un progresso da ospite. Il tuo resta nell’account.'],
  delete: ['Supprimer mon compte','Delete my account','Eliminar mi cuenta','Mein Konto löschen','Eliminar a minha conta','Elimina il mio account'],
  delT: ['Supprimer ton compte ?', 'Delete your account?', '¿Eliminar tu cuenta?', 'Konto löschen?', 'Eliminar a tua conta?', 'Eliminare il tuo account?'],
  delB: ['Ton compte « {p} », ta progression enregistrée et toutes tes sessions seront effacés du serveur. C’est définitif. Sur cet appareil, la progression repartira de zéro.', 'Your account “{p}”, your saved progress and all your sessions will be erased from the server. This cannot be undone. On this device, progress will start from zero.', 'Tu cuenta «{p}», tu progreso guardado y todas tus sesiones se borrarán del servidor. Es definitivo. En este dispositivo el progreso empezará de cero.', 'Dein Konto „{p}“, dein gespeicherter Fortschritt und alle Sitzungen werden vom Server gelöscht. Das ist endgültig. Auf diesem Gerät beginnt der Fortschritt bei null.', 'A tua conta «{p}», o progresso guardado e todas as sessões serão apagados do servidor. É definitivo. Neste aparelho o progresso recomeça do zero.', 'Il tuo account «{p}», i progressi salvati e tutte le sessioni saranno cancellati dal server. È definitivo. Su questo dispositivo i progressi ripartiranno da zero.'],
  delFirst: ['Télécharger mes données d’abord', 'Download my data first', 'Descargar mis datos antes', 'Zuerst meine Daten herunterladen', 'Descarregar os meus dados primeiro', 'Scarica prima i miei dati'],
  delGo: ['Supprimer définitivement', 'Delete for good', 'Eliminar definitivamente', 'Endgültig löschen', 'Eliminar definitivamente', 'Elimina definitivamente'],
  deleted: ['Compte supprimé. Le jeu redémarre…', 'Account deleted. The game restarts…', 'Cuenta eliminada. El juego se reinicia…', 'Konto gelöscht. Das Spiel startet neu…', 'Conta eliminada. O jogo vai reiniciar…', 'Account eliminato. Il gioco si riavvia…'],
  signedOut: ['Déconnecté. Le jeu redémarre…', 'Signed out. The game restarts…', 'Sesión cerrada. El juego se reinicia…', 'Abgemeldet. Das Spiel startet neu…', 'Sessão terminada. O jogo vai reiniciar…', 'Disconnesso. Il gioco si riavvia…'],
  welcome: ['Bienvenue, {p} ! Ta progression est sauvegardée.', 'Welcome, {p}! Your progress is saved.', '¡Bienvenido, {p}! Tu progreso está guardado.', 'Willkommen, {p}! Dein Fortschritt ist gespeichert.', 'Bem-vindo, {p}! O teu progresso está guardado.', 'Benvenuto, {p}! I tuoi progressi sono salvati.'],
  exported: ['Fichier téléchargé.', 'File downloaded.', 'Archivo descargado.', 'Datei heruntergeladen.', 'Ficheiro descarregado.', 'File scaricato.'],
  'err.network': ['Serveur injoignable. Réessaie dans un moment.', 'Server unreachable. Try again in a moment.', 'Servidor inaccesible. Inténtalo en un momento.', 'Server nicht erreichbar. Versuche es gleich noch einmal.', 'Servidor inacessível. Tenta daqui a pouco.', 'Server irraggiungibile. Riprova tra poco.'],
  'err.rate': ['Trop d’essais. Attends quelques secondes.', 'Too many tries. Wait a few seconds.', 'Demasiados intentos. Espera unos segundos.', 'Zu viele Versuche. Warte ein paar Sekunden.', 'Demasiadas tentativas. Espera uns segundos.', 'Troppi tentativi. Aspetta qualche secondo.'],
  'err.token': ['La connexion Google a échoué. Réessaie.', 'Google sign-in failed. Try again.', 'El acceso con Google ha fallado. Inténtalo de nuevo.', 'Die Google-Anmeldung ist fehlgeschlagen. Versuche es erneut.', 'O início de sessão Google falhou. Tenta outra vez.', 'L’accesso con Google non è riuscito. Riprova.'],
  'err.ticket': ['Délai dépassé : recommence la connexion avec Google.', 'Too slow: sign in with Google again.', 'Tiempo agotado: vuelve a entrar con Google.', 'Zeit abgelaufen: melde dich erneut mit Google an.', 'Tempo esgotado: volta a entrar com o Google.', 'Tempo scaduto: accedi di nuovo con Google.'],
  'err.many': ['Trop de comptes créés depuis cette connexion aujourd’hui.', 'Too many accounts created from this connection today.', 'Demasiadas cuentas creadas desde esta conexión hoy.', 'Heute wurden zu viele Konten über diese Verbindung erstellt.', 'Demasiadas contas criadas a partir desta ligação hoje.', 'Troppi account creati da questa connessione oggi.'],
  'err.auth': ['Ta session a expiré. Reconnecte-toi avec Google.', 'Your session expired. Sign in with Google again.', 'Tu sesión ha caducado. Vuelve a entrar con Google.', 'Deine Sitzung ist abgelaufen. Melde dich erneut mit Google an.', 'A tua sessão expirou. Volta a entrar com o Google.', 'La sessione è scaduta. Accedi di nuovo con Google.'],
  'err.other': ['Une erreur est survenue. Réessaie.', 'Something went wrong. Try again.', 'Algo ha fallado. Inténtalo de nuevo.', 'Etwas ist schiefgelaufen. Versuche es erneut.', 'Algo correu mal. Tenta outra vez.', 'Qualcosa è andato storto. Riprova.'],
  privacy: ['Confidentialité', 'Privacy', 'Privacidad', 'Datenschutz', 'Privacidade', 'Privacy'],
  legal: ['Mentions légales', 'Legal notice', 'Aviso legal', 'Impressum', 'Aviso legal', 'Note legali'],
  cgv: ['CGV', 'Terms of Sale', 'Condiciones de venta', 'AGB', 'Condições de venda', 'Condizioni di vendita'],       // [paiement-reel] cgv.html
  mine: ['Mon compte', 'My account', 'Mi cuenta', 'Mein Konto', 'A minha conta', 'Il mio account'],
  /* [mails] e-mails (mail-server.js): shown only when the server's mail system is on. mailConsent = mail-templates.js CONSENT, word for word (a test checks it). */
  keepMail: ['On garde ton pseudo, ta progression de jeu et ton adresse Google (chiffrée), pour les e-mails liés à ton compte et à tes achats. Jamais ton nom ni ta photo.', 'We keep your nickname, your game progress and your Google address (encrypted), for emails about your account and your purchases. Never your name or your picture.', 'Guardamos tu apodo, tu progreso de juego y tu dirección de Google (cifrada), para los correos sobre tu cuenta y tus compras. Nunca tu nombre ni tu foto.', 'Wir speichern deinen Spielernamen, deinen Spielfortschritt und deine Google-Adresse (verschlüsselt), für E-Mails zu deinem Konto und deinen Käufen. Niemals deinen Namen oder dein Foto.', 'Guardamos o teu nome de jogador, o teu progresso e o teu endereço Google (cifrado), para os e-mails sobre a tua conta e as tuas compras. Nunca o teu nome nem a tua foto.', 'Conserviamo il tuo nickname, i tuoi progressi e il tuo indirizzo Google (cifrato), per le e-mail sul tuo account e sui tuoi acquisti. Mai il tuo nome né la tua foto.'],
  mailConsent: ['Recevoir par e-mail les nouvelles du front (saisons, nouveautés). Désinscription en un clic.', 'Get news from the front by email (seasons, new features). Unsubscribe in one click.', 'Recibir por correo las noticias del frente (temporadas, novedades). Baja con un solo clic.', 'Neuigkeiten von der Front per E-Mail erhalten (Saisons, Neuheiten). Abmeldung mit einem Klick.', 'Receber por e-mail as notícias da frente (temporadas, novidades). Cancelamento com um clique.', 'Ricevere via e-mail le notizie dal fronte (stagioni, novità). Disiscrizione con un clic.'],
  mailT: ['E-mails', 'Emails', 'Correos', 'E-Mails', 'E-mails', 'E-mail'],
  mailHas: ['Adresse : {m}', 'Address: {m}', 'Dirección: {m}', 'Adresse: {m}', 'Endereço: {m}', 'Indirizzo: {m}'],
  mailNone: ['Ton adresse Google sera ajoutée à ta prochaine connexion avec Google.', 'Your Google address will be added the next time you sign in with Google.', 'Tu dirección de Google se añadirá la próxima vez que inicies sesión con Google.', 'Deine Google-Adresse wird bei deiner nächsten Anmeldung mit Google hinzugefügt.', 'O teu endereço Google será adicionado na próxima vez que entrares com o Google.', 'Il tuo indirizzo Google verrà aggiunto al prossimo accesso con Google.'],
  mailAdd: ['Ajouter mon adresse Google maintenant', 'Add my Google address now', 'Añadir mi dirección de Google ahora', 'Meine Google-Adresse jetzt hinzufügen', 'Adicionar já o meu endereço Google', 'Aggiungi ora il mio indirizzo Google'],
  mailSvc: ['Tu reçois les e-mails liés à ton compte et à tes achats (bienvenue, confirmations de commande). Jamais de publicité sans ton accord.', 'You get emails about your account and your purchases (welcome, order confirmations). Never advertising without your consent.', 'Recibes los correos sobre tu cuenta y tus compras (bienvenida, confirmaciones de pedido). Nunca publicidad sin tu permiso.', 'Du erhältst E-Mails zu deinem Konto und deinen Käufen (Willkommen, Bestellbestätigungen). Niemals Werbung ohne deine Zustimmung.', 'Recebes os e-mails sobre a tua conta e as tuas compras (boas-vindas, confirmações de encomenda). Nunca publicidade sem o teu acordo.', 'Ricevi le e-mail sul tuo account e sui tuoi acquisti (benvenuto, conferme d’ordine). Mai pubblicità senza il tuo consenso.'],
  mailSaved: ['Préférence enregistrée.', 'Preference saved.', 'Preferencia guardada.', 'Einstellung gespeichert.', 'Preferência guardada.', 'Preferenza salvata.'],
  mailAdded: ['Adresse ajoutée.', 'Address added.', 'Dirección añadida.', 'Adresse hinzugefügt.', 'Endereço adicionado.', 'Indirizzo aggiunto.'],
  mailOther: ['Ce compte Google n’est pas celui de ton compte FRONT ZÉRO.', 'This Google account is not the one of your FRONT ZÉRO account.', 'Esta cuenta de Google no es la de tu cuenta de FRONT ZÉRO.', 'Dieses Google-Konto gehört nicht zu deinem FRONT ZÉRO-Konto.', 'Esta conta Google não é a da tua conta FRONT ZÉRO.', 'Questo account Google non è quello del tuo account FRONT ZÉRO.'],
  mailUnver: ['Google n’a pas confirmé cette adresse : elle n’est pas enregistrée.', 'Google has not confirmed this address: it is not saved.', 'Google no ha confirmado esta dirección: no se guarda.', 'Google hat diese Adresse nicht bestätigt: Sie wird nicht gespeichert.', 'O Google não confirmou este endereço: não é guardado.', 'Google non ha confermato questo indirizzo: non viene salvato.'],
  mailBounce: ['Le dernier e-mail n’a pas pu être livré à cette adresse.', 'The last email could not be delivered to this address.', 'El último correo no se pudo entregar en esta dirección.', 'Die letzte E-Mail konnte an diese Adresse nicht zugestellt werden.', 'O último e-mail não pôde ser entregue neste endereço.', 'L’ultima e-mail non è stata recapitata a questo indirizzo.'],
  since: ['Membre depuis le {d}', 'Member since {d}', 'Miembro desde el {d}', 'Mitglied seit {d}', 'Membro desde {d}', 'Membro dal {d}'],
  change: ['Changer de photo', 'Change picture', 'Cambiar foto', 'Bild ändern', 'Mudar foto', 'Cambia immagine'],
  avT: ['Photo de profil', 'Profile picture', 'Foto de perfil', 'Profilbild', 'Foto de perfil', 'Immagine del profilo'],
  backAcc: ['Retour au compte', 'Back to the account', 'Volver a la cuenta', 'Zurück zum Konto', 'Voltar à conta', 'Torna all’account'],
  credits: ['Crédits', 'Credits', 'Créditos', 'Credits', 'Créditos', 'Crediti'],
  xpTo: ['{a} / {b} XP vers le niveau {n}', '{a} / {b} XP to level {n}', '{a} / {b} XP para el nivel {n}', '{a} / {b} XP bis Level {n}', '{a} / {b} XP para o nível {n}', '{a} / {b} XP per il livello {n}'],
  buys: ['Achats d’Éclats', 'Éclats purchases', 'Compras de Éclats', 'Éclats-Käufe', 'Compras de Éclats', 'Acquisti di Éclats'],
  noBuys: ['Aucun achat pour l’instant.', 'No purchase yet.', 'Ninguna compra por ahora.', 'Noch kein Kauf.', 'Nenhuma compra por agora.', 'Nessun acquisto per ora.'],
  buysErr: ['Historique indisponible pour le moment.', 'History unavailable right now.', 'Historial no disponible ahora.', 'Verlauf gerade nicht verfügbar.', 'Histórico indisponível agora.', 'Cronologia non disponibile ora.'],
  testTag: ['test', 'test', 'prueba', 'Test', 'teste', 'test'],
  passBuy: ['Brevet d’officier (saison {n})', 'Officer’s commission (season {n})', 'Despacho de oficial (temporada {n})', 'Offizierspatent (Saison {n})', 'Patente de oficial (temporada {n})', 'Brevetto da ufficiale (stagione {n})'],       // [passe-799] the commission paid in euros
  syncT: ['Ce qui est synchronisé', 'What is synced', 'Qué se sincroniza', 'Was synchronisiert wird', 'O que é sincronizado', 'Cosa viene sincronizzato'],
  onAcc: ['Sur ton compte, sur tous tes appareils', 'On your account, on all your devices', 'En tu cuenta, en todos tus dispositivos', 'Auf deinem Konto, auf allen Geräten', 'Na tua conta, em todos os teus aparelhos', 'Sul tuo account, su tutti i dispositivi'],
  onAccL: ['Niveau et XP · crédits · armes, tenues, finitions, équipements et accessoires · photo de profil · équipement choisi · records d’armes · achats d’Éclats', 'Level and XP · credits · weapons, outfits, finishes, gear and accessories · profile picture · loadout · weapon records · Éclats purchases', 'Nivel y XP · créditos · armas, trajes, acabados, equipo y accesorios · foto de perfil · equipamiento elegido · récords de armas · compras de Éclats', 'Level und XP · Credits · Waffen, Outfits, Oberflächen, Ausrüstung und Zubehör · Profilbild · Loadout · Waffenrekorde · Éclats-Käufe', 'Nível e XP · créditos · armas, fatos, acabamentos, equipamento e acessórios · foto de perfil · equipamento escolhido · recordes de armas · compras de Éclats', 'Livello e XP · crediti · armi, tenute, finiture, equipaggiamento e accessori · immagine del profilo · equipaggiamento scelto · record delle armi · acquisti di Éclats'],
  onDev: ['Sur cet appareil seulement', 'On this device only', 'Solo en este dispositivo', 'Nur auf diesem Gerät', 'Só neste aparelho', 'Solo su questo dispositivo'],
  onDevL: ['Solde d’Éclats (tes achats restent enregistrés sur ton compte) · passe saisonnier · série de connexion', 'Éclats balance (your purchases stay recorded on your account) · season pass · login streak', 'Saldo de Éclats (tus compras quedan registradas en tu cuenta) · pase de temporada · racha de conexión', 'Éclats-Guthaben (deine Käufe bleiben auf deinem Konto gespeichert) · Saisonpass · Login-Serie', 'Saldo de Éclats (as tuas compras ficam registadas na tua conta) · passe de temporada · série de entradas', 'Saldo di Éclats (i tuoi acquisti restano registrati sul tuo account) · pass stagionale · serie di accessi'],
};
const LOCALES = ['fr-FR', 'en-GB', 'es-ES', 'de-DE', 'pt-PT', 'it-IT'];
const CSS = `
#fzacc-panel{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,9,6,.84);color:#d8c9a3;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif}
#fzacc-panel *{box-sizing:border-box}
.fzacc-box{position:relative;width:100%;max-width:540px;max-height:calc(100vh - 32px);overflow:auto;display:grid;gap:14px;padding:24px 26px 20px;border:1px solid rgba(201,185,143,.3);border-left:4px solid #e8a628;background:linear-gradient(180deg,#191c14,#11130e);clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)}
.fzacc-box h2{margin:0;padding-right:40px;font-size:30px;font-weight:800;letter-spacing:.06em;line-height:1.05;text-transform:uppercase;color:#f4ecd8}
.fzacc-box p{margin:0;font-size:19px;line-height:1.3}
.fzacc-box .fzacc-small{font-size:16px;color:#a5a18a}
.fzacc-x{position:absolute;top:12px;right:12px;width:40px;height:40px;font:inherit;font-size:28px;line-height:1;color:#d8c9a3;background:transparent;border:1px solid rgba(201,185,143,.25);cursor:pointer}
.fzacc-x:hover,.fzacc-x:focus-visible{border-color:#e8a628;color:#f4ecd8;outline:0}
.fzacc-gis{display:flex;align-items:center;justify-content:center;min-height:56px;padding:6px 0}
.fzacc-gis .fzacc-wait{font-size:17px;color:#a5a18a}
.fzacc-row{display:flex;flex-wrap:wrap;gap:10px}
.fzacc-btn{min-height:44px;padding:8px 18px;font:inherit;font-size:19px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#d8c9a3;background:transparent;border:1px solid rgba(201,185,143,.4);cursor:pointer}
.fzacc-btn:hover,.fzacc-btn:focus-visible{border-color:#e8a628;color:#f4ecd8;outline:0}
.fzacc-btn[disabled]{opacity:.45;cursor:default}
.fzacc-btn.is-main{color:#181407;background:#e8a628;border-color:#e8a628}
.fzacc-btn.is-main:hover,.fzacc-btn.is-main:focus-visible{background:#ffc041}
.fzacc-btn.is-danger{color:#ff9a86;border-color:rgba(224,73,47,.6)}
.fzacc-btn.is-danger.is-main{color:#fff;background:#c2391f;border-color:#c2391f}
.fzacc-field{display:grid;gap:6px}
.fzacc-field input{width:100%;height:50px;padding:0 14px;font:inherit;font-size:24px;font-weight:700;letter-spacing:.04em;color:#f4ecd8;background:rgba(0,0,0,.35);border:1px solid rgba(201,185,143,.4);outline:0}
.fzacc-field input:focus{border-color:#e8a628}
.fzacc-st{min-height:22px;font-size:17px}
.fzacc-st.is-ok{color:#9cc264}.fzacc-st.is-bad{color:#ff8a72}
.fzacc-msg{padding:8px 12px;font-size:18px;border-left:3px solid #9cc264;background:rgba(156,194,100,.1)}
.fzacc-msg.is-bad{border-left-color:#e0492f;background:rgba(224,73,47,.12)}
.fzacc-links{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:16px}
.fzacc-links a{color:#a5a18a}
@media (max-width:760px),(pointer:coarse){.fzacc-links a{display:inline-flex;align-items:center;min-height:44px}}
.fzacc-links a:hover,.fzacc-links a:focus-visible{color:#f4ecd8;outline:0}
.fzacc-sep{height:1px;background:rgba(201,185,143,.16)}
@media (max-width:560px){.fzacc-box{padding:20px 16px 16px}.fzacc-box h2{font-size:25px}.fzacc-btn{flex:1 1 auto}}
#fzacc-panel{transition:opacity .18s ease}#fzacc-panel.is-out{opacity:0}
.fzacc-box{animation:fzacc-in .24s cubic-bezier(.2,.8,.2,1) both}#fzacc-panel.is-out .fzacc-box{transform:translateY(8px) scale(.985);transition:transform .18s ease}
@keyframes fzacc-in{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
.fzacc-ico{flex:none;width:22px;height:22px}
.fzacc-id{display:flex;align-items:center;gap:14px;min-width:0;padding-right:44px}
.fzacc-av{flex:none;display:flex;align-items:center;justify-content:center;width:64px;height:64px;font-size:34px;font-weight:800;line-height:1;color:#17140a;background:linear-gradient(160deg,#ffd27a,#d98f1c);box-shadow:0 0 0 3px rgba(240,174,46,.18);clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)}
.fzacc-idt{min-width:0;display:grid;gap:5px;justify-items:start}
.fzacc-idt b{max-width:100%;font-size:34px;font-weight:800;letter-spacing:.04em;line-height:1;color:#f0ae2e;overflow-wrap:anywhere}
.fzacc-chip2{display:inline-flex;align-items:center;gap:6px;padding:2px 9px;font-size:14px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#a5a18a;border:1px solid rgba(201,185,143,.28);border-radius:20px}
.fzacc-chip2 svg{width:14px;height:14px}
.fzacc-stats{display:flex;flex-wrap:wrap;gap:8px}
.fzacc-stat{display:inline-flex;align-items:baseline;gap:6px;padding:6px 12px;font-size:19px;font-weight:700;letter-spacing:.04em;color:#f4ecd8;background:rgba(0,0,0,.3);border:1px solid rgba(201,185,143,.18)}
.fzacc-stat em{font-style:normal;font-size:14px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#a5a18a}
.fzacc-save{display:flex;align-items:center;gap:10px;padding:11px 14px;font-size:18px;line-height:1.25;color:#cfe2a8;background:rgba(156,194,100,.09);border:1px solid rgba(156,194,100,.28)}
.fzacc-save svg{flex:none;width:22px;height:22px;color:#9cc264}
.fzacc-save.is-busy{color:#f0d9a0;background:rgba(240,174,46,.08);border-color:rgba(240,174,46,.3)}
.fzacc-spin{flex:none;width:18px;height:18px;margin:2px;border:2px solid rgba(240,174,46,.3);border-top-color:#f0ae2e;border-radius:50%;animation:fzacc-rot .8s linear infinite}
@keyframes fzacc-rot{to{transform:rotate(360deg)}}
.fzacc-acts{display:grid;gap:8px}
.fzacc-act{display:flex;align-items:center;gap:14px;width:100%;min-height:54px;padding:8px 14px;font:inherit;font-size:20px;font-weight:700;letter-spacing:.04em;text-align:left;color:#e6dcc0;background:rgba(255,255,255,.03);border:1px solid rgba(201,185,143,.22);cursor:pointer;transition:border-color .14s,background .14s,transform .14s,color .14s}
.fzacc-act svg{color:#f0ae2e;transition:transform .14s}
.fzacc-act:hover,.fzacc-act:focus-visible{border-color:#f0ae2e;background:rgba(240,174,46,.09);color:#fff6e0;outline:0}
.fzacc-act:hover svg,.fzacc-act:focus-visible svg{transform:translateX(2px)}
.fzacc-act:focus-visible,.fzacc-dz>button:focus-visible,.fzacc-x:focus-visible,.fzacc-btn:focus-visible{outline:2px solid #f0ae2e;outline-offset:2px}
.fzacc-act[disabled]{opacity:.5;cursor:default}
.fzacc-note{margin:-2px 0 0 4px;padding-left:12px;border-left:2px solid rgba(201,185,143,.22);font-size:16px;line-height:1.3;color:#a5a18a}
.fzacc-dz>button{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 4px;font:inherit;font-size:17px;letter-spacing:.04em;color:#8d8a76;background:none;border:0;cursor:pointer;transition:color .14s}
.fzacc-dz>button:hover,.fzacc-dz>button:focus-visible{color:#ff9a86}
.fzacc-dz>button svg{width:16px;height:16px;transition:transform .2s}.fzacc-dz.is-open>button svg{transform:rotate(90deg)}
.fzacc-dzb{display:grid;grid-template-rows:0fr;transition:grid-template-rows .22s ease,opacity .2s;opacity:0}.fzacc-dz.is-open .fzacc-dzb{grid-template-rows:1fr;opacity:1}
.fzacc-dzb>div{overflow:hidden;min-height:0;padding:3px}.fzacc-dzb .fzacc-btn{margin-top:4px}
.fzacc-hero{display:grid;gap:6px;padding-right:44px}.fzacc-hero h3{margin:0;font-size:26px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#f0ae2e}
.fzacc-ben{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.fzacc-ben li{display:flex;align-items:center;gap:12px;font-size:19px;line-height:1.25;color:#e6dcc0}
.fzacc-ben li svg{flex:none;width:34px;height:34px;padding:7px;color:#f0ae2e;background:rgba(240,174,46,.1);border:1px solid rgba(240,174,46,.3)}
.fzacc-gis{min-height:64px;padding:12px;background:rgba(240,174,46,.07);border:1px solid rgba(240,174,46,.4);box-shadow:0 0 22px rgba(240,174,46,.12)}
@media (max-width:560px){.fzacc-av{width:54px;height:54px;font-size:28px}.fzacc-idt b{font-size:28px}.fzacc-act{font-size:18px}.fzacc-hero h3{font-size:23px}}
.fzacc-box.is-wide{max-width:640px}
.fzacc-avbtn{position:relative;flex:none;width:76px;height:76px;padding:0;border:0;background:none;cursor:pointer;border-radius:14px}
.fzacc-avbtn .fzav{width:76px;height:76px;filter:drop-shadow(0 4px 10px rgba(0,0,0,.5))}
.fzacc-avbtn::after{content:"";position:absolute;right:-5px;bottom:-5px;width:26px;height:26px;border-radius:50%;background:#f0ae2e url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2317140a' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20h4L19 9l-4-4L4 16z'/%3E%3C/svg%3E") center/15px no-repeat;box-shadow:0 0 0 2px #14170f}
.fzacc-avbtn:hover,.fzacc-avbtn:focus-visible{outline:2px solid #f0ae2e;outline-offset:3px}
.fzacc-since{font-size:15px;color:#a5a18a}
.fzacc-chg{min-height:36px;padding:0 12px;font:inherit;font-size:15px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#f0ae2e;background:none;border:1px solid rgba(240,174,46,.5);cursor:pointer}
.fzacc-chg:hover,.fzacc-chg:focus-visible{color:#17140a;background:#f0ae2e;outline:0}
.fzacc-lvl{display:grid;gap:5px;flex:1 1 220px;min-width:0;padding:6px 12px;background:rgba(0,0,0,.3);border:1px solid rgba(201,185,143,.18)}
.fzacc-lvl b{font-size:19px;letter-spacing:.04em;color:#f4ecd8}
.fzacc-bar{height:6px;background:rgba(201,185,143,.16);overflow:hidden}.fzacc-bar i{display:block;height:100%;background:linear-gradient(90deg,#b07d1f,#f0ae2e)}
.fzacc-lvl small{font-size:14px;color:#a5a18a}
.fzacc-sec{display:grid;gap:8px}
.fzacc-sec h3{margin:0;font-size:15px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#a5a18a}
.fzacc-buys{display:grid;gap:4px;margin:0;padding:0;list-style:none}
.fzacc-buys li{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:7px 10px;font-size:17px;background:rgba(255,255,255,.03);border:1px solid rgba(201,185,143,.12)}
.fzacc-buys li b{color:#f4ecd8}.fzacc-buys li span{color:#a5a18a;font-size:15px;white-space:nowrap}.fzacc-buys em{margin-left:6px;padding:0 5px;font-style:normal;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8fb8d8;border:1px solid rgba(143,184,216,.5)}
.fzacc-sync{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fzacc-sync div{padding:8px 10px;font-size:15px;line-height:1.3;color:#cfc6aa;background:rgba(255,255,255,.03);border:1px solid rgba(201,185,143,.12);border-top:2px solid #9cc264}
.fzacc-sync div.is-dev{border-top-color:#8d8a76}
.fzacc-sync b{display:block;margin-bottom:3px;font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#f4ecd8}
.fzacc-back{justify-self:start;min-height:40px;padding:0 12px;font:inherit;font-size:16px;font-weight:700;letter-spacing:.06em;color:#d8c9a3;background:none;border:1px solid rgba(201,185,143,.3);cursor:pointer}
.fzacc-back:hover,.fzacc-back:focus-visible{border-color:#f0ae2e;color:#f4ecd8;outline:0}
@media (max-width:560px){.fzacc-sync{grid-template-columns:1fr}.fzacc-avbtn,.fzacc-avbtn .fzav{width:64px;height:64px}}
.fzacc-chk{display:flex;align-items:flex-start;gap:12px;min-height:44px;padding:8px 10px;font-size:18px;line-height:1.3;color:#e6dcc0;background:rgba(255,255,255,.03);border:1px solid rgba(201,185,143,.16);cursor:pointer}
.fzacc-chk input{flex:none;width:22px;height:22px;margin:1px 0 0;accent-color:#f0ae2e;cursor:pointer}
.fzacc-chk:hover,.fzacc-chk:focus-within{border-color:rgba(240,174,46,.55)}.fzacc-chk[hidden]{display:none}
.fzacc-mail{font-size:17px;color:#f4ecd8;overflow-wrap:anywhere}.fzacc-mailgis{display:flex;justify-content:flex-start;min-height:48px}
@media (prefers-reduced-motion:reduce){.fzacc-box,.fzacc-spin{animation:none}#fzacc-panel,#fzacc-panel.is-out .fzacc-box,.fzacc-act,.fzacc-act svg,.fzacc-dzb,.fzacc-dz>button svg{transition:none}}
`;

let gisLoad = null, gisInit = '', current = null, prompted = false, onCred = null;       // GIS is initialised once per page: its callback goes to the panel open now
let mailInfo = null;       // [mails] GET /api/mail/info, once per page: { on, cv } (off, missing or unreachable: { on: false } and nothing about mails is shown)
const mailOn = sync => (mailInfo || (mailInfo = sync.call('GET', '/api/mail/info', undefined, { noAuth: true }).then(r => (r && r.status === 200 && r.j && r.j.on ? { on: true, cv: String(r.j.cv || '') } : { on: false }), () => ({ on: false })).then(v => { if (!v.on) setTimeout(() => { mailInfo = null; }, 60e3); return v; })));
function loadGis() {
  const ok = () => !!(window.google && window.google.accounts && window.google.accounts.id);
  if (ok()) return Promise.resolve(window.google.accounts.id);
  if (gisLoad) return gisLoad;
  gisLoad = new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = GIS_URL; s.async = true; s.defer = true;
    const to = setTimeout(() => reject(new Error('timeout')), 15000);
    s.onload = () => { clearTimeout(to); if (ok()) resolve(window.google.accounts.id); else reject(new Error('gis')); };
    s.onerror = () => { clearTimeout(to); reject(new Error('gis')); };
    document.head.append(s);
  });
  gisLoad.catch(() => { gisLoad = null; document.querySelectorAll(`script[src="${GIS_URL}"]`).forEach(x => x.remove()); });
  return gisLoad;
}

export function open(ctx) {
  if (current) { current.focus(); return current; }
  const { i18n, profile, sync, readAccount, googleClientId } = ctx;
  const li = () => { const i = LANGS.indexOf(i18n && i18n.lang); return i < 0 ? 0 : i; };
  const L = (k, v) => { let s = (TX[k] && (TX[k][li()] || TX[k][0])) || k; for (const n in v || {}) s = s.split('{' + n + '}').join(String(v[n])); return s; };
  if (!document.getElementById('fzacc-pcss')) { const st = document.createElement('style'); st.id = 'fzacc-pcss'; st.textContent = CSS; document.head.append(st); }
  const opener = document.activeElement;
  const SV = { check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', dl: '<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14"/>', out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', go: '<path d="M9 5l7 7-7 7"/>', dev: '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 21h8M12 17v4"/>', tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.2"/>', free: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 20h14"/>', g: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>' };
  const ico = (n, cls) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('fill', 'none'); e.setAttribute('stroke', 'currentColor'); e.setAttribute('stroke-width', '2.2'); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('stroke-linejoin', 'round'); e.setAttribute('aria-hidden', 'true'); e.setAttribute('class', cls || 'fzacc-ico'); e.innerHTML = SV[n]; return e; };
  const mk = (tag, cls, text, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
  const btn = (label, cls, fid, fn) => { const b = mk('button', 'fzacc-btn' + (cls ? ' ' + cls : ''), label, { type: 'button', 'data-fid': fid }); b.addEventListener('click', fn); return b; };
  const wrap = mk('div', null, null, { id: 'fzacc-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fzacc-h' });
  const box = mk('div', 'fzacc-box'); wrap.append(box);
  const closeBtn = mk('button', 'fzacc-x', '×', { type: 'button', 'aria-label': L('close'), 'data-fid': 'acct:close' });
  closeBtn.addEventListener('click', () => close());
  wrap.addEventListener('pointerdown', e => { if (e.target === wrap) close(); });
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,input,a[href],iframe,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  };
  window.addEventListener('keydown', onKey, true);
  let closed = false, msg = null, view = '';
  function close() {
    if (closed) return; closed = true; current = null;
    window.removeEventListener('keydown', onKey, true);
    try { if (window.google && window.google.accounts && window.google.accounts.id) window.google.accounts.id.cancel(); } catch { /* one tap already gone */ }
    wrap.classList.add('is-out'); let calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { calm = false; }
    if (calm) wrap.remove(); else setTimeout(() => wrap.remove(), 190);
    try { if (opener && opener.isConnected) opener.focus(); } catch { /* focus is a nicety */ }
  }
  const links = () => { const d = mk('div', 'fzacc-links'); const en = li() ? '#en' : ''; d.append(mk('a', null, L('privacy'), { href: 'confidentialite.html' + en, target: '_blank', rel: 'noopener', 'data-fid': 'acct:privacy' }), mk('a', null, L('legal'), { href: 'mentions-legales.html' + en, target: '_blank', rel: 'noopener', 'data-fid': 'acct:legal' }), mk('a', null, L('cgv'), { href: 'cgv.html' + en, target: '_blank', rel: 'noopener', 'data-fid': 'acct:cgv' }) /* [paiement-reel] */, mk('a', null, 'Discord', { href: 'https://discord.gg/Mq3qs22vUR', target: '_blank', rel: 'noopener', 'data-fid': 'acct:discord' })); for (const [n, href] of [['Instagram', 'https://www.instagram.com/frontzerogame/'], ['X', 'https://x.com/frontzerogame'], ['YouTube', 'https://www.youtube.com/@frontzerogame'], ['TikTok', 'https://www.tiktok.com/@frontzerogame']]) d.append(mk('a', null, n, { href, target: '_blank', rel: 'noopener', 'data-fid': 'acct:' + n.toLowerCase() })); return d; };       // [social] the game's official accounts
  const say = (text, bad) => { msg = text ? { text, bad: !!bad } : null; const m = box.querySelector('.fzacc-msg'); if (m) m.remove(); if (msg) { const e = mk('div', 'fzacc-msg' + (bad ? ' is-bad' : ''), msg.text, { role: bad ? 'alert' : 'status' }); const h = box.querySelector('h2'); if (h) h.after(e); else box.prepend(e); } };
  const errText = r => { const e = (r && r.err) || 'other'; if (e === 'network' || (r && r.status === 0)) return L('err.network'); if (e === 'rate_limited') return L('err.rate'); if (e === 'bad_token') return L('err.token'); if (e === 'ticket') return L('err.ticket'); if (e === 'too_many_accounts') return L('err.many'); if (e === 'accounts_off') return L('off'); if (e === 'auth') return L('err.auth'); if (e === 'pseudo' && r.why) return L('why.' + r.why); return L('err.other'); };
  function frame(title) { box.textContent = ''; box.classList.remove('is-wide'); box.append(closeBtn, mk('h2', null, title, { id: 'fzacc-h' })); if (msg) say(msg.text, msg.bad); }

  /* ---------- guest: Google's button ---------- */
  function guest() {
    view = 'guest'; frame(L('title'));
    const P = profile && profile.data ? profile.data : { cr: 0 };
    const hero = mk('div', 'fzacc-hero'); hero.append(mk('h3', null, L('heroT'))); const ben = mk('ul', 'fzacc-ben');
    for (const [ic, k] of [['dev', 'b1'], ['tag', 'b2'], ['free', 'b3']]) { const li2 = mk('li'); li2.append(ico(ic), mk('span', null, L(k))); ben.append(li2); }
    const keepP = mk('p', 'fzacc-small', L('keep')); box.append(hero, ben, keepP);
    mailOn(sync).then(m => { if (m.on && !closed) keepP.textContent = L('keepMail'); });       // [mails] the address is kept only when the mail system is on
    const slot = mk('div', 'fzacc-gis', null, { 'data-fid': 'acct:gis' }); slot.append(mk('span', 'fzacc-wait', L('loading'))); box.append(slot);
    let local = false; try { local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)|\.local$/i.test(location.hostname); } catch { local = false; }
    if (local) box.append(mk('p', 'fzacc-small', L('localNote')));
    box.append(mk('p', 'fzacc-small', L('carry', { l: profile ? profile.level : 1, c: Number(P.cr || 0).toLocaleString(i18n && i18n.lang || 'fr') })), mk('p', 'fzacc-small', L('minors')), links());
    const cid = googleClientId();
    if (!cid) { slot.textContent = ''; slot.append(mk('span', 'fzacc-wait', L('off'))); return; }
    loadGis().then(id => {
      if (closed || view !== 'guest') return;
      if (gisInit !== cid) { id.initialize({ client_id: cid, callback: r => { if (onCred) onCred(r); }, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true, context: 'signin', itp_support: true, use_fedcm_for_prompt: true }); gisInit = cid; }
      slot.textContent = '';
      const w = Math.min(320, Math.max(200, (slot.clientWidth || 326) - 28));
      id.renderButton(slot, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width: w, locale: LANGS[li()] });
      if (!prompted) { prompted = true; try { id.prompt(); } catch { /* One Tap is optional: the button is there */ } }
    }, () => { if (closed) return; slot.textContent = ''; slot.append(mk('span', 'fzacc-wait', L('gisFail'))); });
  }
  let busy = false;
  onCred = onCredential;
  async function onCredential(resp) {
    if (closed || busy || !resp || typeof resp.credential !== 'string') return;
    busy = true; say('');
    const slot = box.querySelector('.fzacc-gis'); if (slot) { slot.textContent = ''; slot.append(mk('span', 'fzacc-wait', L('checking'))); }
    try {
      const r = await sync.signInWithGoogle(resp.credential);
      if (r.need === 'pseudo') return pseudoForm(r.ticket);
      if (r.ok) { say(L('welcome', { p: readAccount().pseudo || '' })); return signedIn(); }
      say(errText(r), true); guest();
    } finally { busy = false; }
  }

  /* ---------- new account: pseudo ---------- */
  function pseudoForm(ticket) {
    view = 'pseudo'; frame(L('pseudoT'));
    const inp = mk('input', null, null, { type: 'text', id: 'fzacc-pseudo', maxlength: '16', autocomplete: 'nickname', spellcheck: 'false', autocapitalize: 'off', 'data-fid': 'acct:pseudo', 'aria-describedby': 'fzacc-ph fzacc-pst' });
    const cur = String(profile && profile.data && profile.data.name || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16); if (cur.length >= 3 && cur.toLowerCase() !== 'soldat') inp.value = cur;
    const st = mk('div', 'fzacc-st', '', { id: 'fzacc-pst', 'aria-live': 'polite' });
    const field = mk('div', 'fzacc-field'); field.append(mk('label', null, L('pseudoT'), { for: 'fzacc-pseudo', class: 'fzacc-small' }), inp, mk('p', 'fzacc-small', L('pseudoH'), { id: 'fzacc-ph' }), st);
    const go = btn(L('create'), 'is-main', 'acct:create', submit), no = btn(L('cancel'), '', 'acct:cancel', () => { say(''); guest(); });
    const row = mk('div', 'fzacc-row'); row.append(go, no);
    /* [mails] the news box: UNticked, shown only when the server sends mails; the address itself is for the account's own mails (keepMail) */
    const news = mk('input', null, null, { type: 'checkbox', id: 'fzacc-news', 'data-fid': 'acct:news-signup' }), newsL = mk('label', 'fzacc-chk', null, { for: 'fzacc-news', hidden: '' });
    newsL.append(news, mk('span', null, L('mailConsent'))); news.checked = false;
    const keepN = mk('p', 'fzacc-small', L('keepMail'), { hidden: '' });
    mailOn(sync).then(m => { if (m.on && !closed) { newsL.removeAttribute('hidden'); keepN.removeAttribute('hidden'); } });
    box.append(field, newsL, row, keepN, mk('p', 'fzacc-small', L('minors')), links());
    let t = 0, seq = 0;
    const local = v => /^[A-Za-z0-9_-]{3,16}$/.test(v);
    const show = (text, cls) => { st.textContent = text; st.className = 'fzacc-st' + (cls ? ' ' + cls : ''); };
    function check() {
      const v = inp.value.trim(); clearTimeout(t);
      if (!v) { show(''); return; }
      if (!local(v)) { show(L('why.format'), 'is-bad'); return; }
      show(L('checking')); const n = ++seq;
      t = setTimeout(async () => { const r = await sync.checkPseudo(v); if (n !== seq || closed) return; if (r.ok === true) show(L('free'), 'is-ok'); else if (r.ok === false) show(L('why.' + r.why), 'is-bad'); else show(''); }, 350);
    }
    inp.addEventListener('input', check);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    async function submit() {
      const v = inp.value.trim(); if (!local(v)) { show(L('why.format'), 'is-bad'); inp.focus(); return; }
      go.disabled = true; no.disabled = true;
      const r = await sync.createAccount(ticket, v);
      if (closed) return;
      go.disabled = false; no.disabled = false;
      if (r.ok) {
        { const m = await mailOn(sync); if (m.on) { const b = { lang: LANGS[li()], from: 'signup', ...(news.checked ? { mkt: true, cv: m.cv } : null) }; await sync.call('PUT', '/api/me/mail', b).catch(() => null); } }       // [mails] the mail language, and the news only if ticked
        if (closed) return;
        say(L('welcome', { p: v })); return signedIn();
      }
      if (r.err === 'pseudo') { show(L('why.' + (r.why || 'format')), 'is-bad'); inp.focus(); return; }
      if (r.err === 'ticket') { say(L('err.ticket'), true); return guest(); }
      say(errText(r), true);
    }
    if (inp.value) check();
    setTimeout(() => { try { inp.focus(); } catch { /* focus */ } }, 0);
  }

  /* ---------- signed in ---------- */
  function ago(t) {
    if (!t) return L('savedNow');
    const s = Math.round((Date.now() - t) / 1000);
    try { const rt = new Intl.RelativeTimeFormat(LANGS[li()], { numeric: 'auto' }); return L('saved', { t: s < 60 ? rt.format(-s, 'second') : s < 3600 ? rt.format(-Math.round(s / 60), 'minute') : s < 86400 ? rt.format(-Math.round(s / 3600), 'hour') : rt.format(-Math.round(s / 86400), 'day') }); }
    catch { return L('savedNow'); }
  }
  let avMod = null;
  const avLoad = () => (avMod ? Promise.resolve(avMod) : import('./avatars.js?v=rc10.17').then(m => (avMod = m)));
  const fmtDate = t => { try { return new Date(t).toLocaleDateString(LOCALES[li()], { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return new Date(t).toISOString().slice(0, 10); } };
  const fmtShort = t => { try { return new Date(t).toLocaleDateString(LOCALES[li()], { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };
  const nf = n => { try { return Number(n).toLocaleString(LOCALES[li()]).replace(/[  ]/g, ' '); } catch { return String(n); } };
  const euro = c => { try { return new Intl.NumberFormat(LOCALES[li()], { style: 'currency', currency: 'EUR' }).format(c / 100).replace(/[  ]/g, ' '); } catch { return (c / 100).toFixed(2) + ' €'; } };
  function signedIn() {
    view = 'in'; const a = readAccount(); frame(L('mine')); box.classList.add('is-wide');
    const nm = a.pseudo || '';
    const id = mk('div', 'fzacc-id'), idt = mk('div', 'fzacc-idt'), chip2 = mk('span', 'fzacc-chip2'); chip2.append(ico('g', 'fzacc-ico'), document.createTextNode(L('gchip')));
    const av = mk('button', 'fzacc-avbtn', null, { type: 'button', 'data-fid': 'acct:avatar', 'aria-label': L('change'), title: L('change') });
    av.append(mk('div', 'fzacc-av', (Array.from(nm)[0] || '?').toUpperCase(), { 'aria-hidden': 'true' }));       // the letter until the picture module is there
    avLoad().then(m => { if (closed || view !== 'in' || !profile) return; av.textContent = ''; av.append(m.avatarEl(m.current(profile), 76)); }).catch(() => { /* the letter stays */ });
    av.addEventListener('click', () => avatarView());
    const chg = mk('button', 'fzacc-chg', L('change'), { type: 'button', 'data-fid': 'acct:avatar-change' }); chg.addEventListener('click', () => avatarView());
    idt.append(mk('b', null, nm, { 'data-fid': 'acct:name' }), chip2);
    if (Number.isFinite(a.created)) idt.append(mk('span', 'fzacc-since', L('since', { d: fmtDate(a.created) }), { 'data-fid': 'acct:since' }));
    idt.append(chg); id.append(av, idt); box.append(id);
    const P = profile && profile.data ? profile.data : null, stats = mk('div', 'fzacc-stats', null, { 'data-fid': 'acct:stats' });
    const stat = (n, u, fid) => { const s2 = mk('span', 'fzacc-stat', null, fid ? { 'data-fid': fid } : null); s2.append(document.createTextNode(n)); if (u) s2.append(mk('em', null, u)); return s2; };
    if (P && Number.isFinite(+profile.level)) {
      const lv = profile.level, into = Math.max(0, Math.floor(+P.xp || 0)) % 1000, box2 = mk('div', 'fzacc-lvl', null, { 'data-fid': 'acct:level' }), bar = mk('div', 'fzacc-bar', null, { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '1000', 'aria-valuenow': String(into), 'aria-label': L('lvl', { n: lv }) }), fill = mk('i');
      fill.style.width = (into / 10) + '%'; bar.append(fill); box2.append(mk('b', null, L('lvl', { n: lv })), bar, mk('small', null, L('xpTo', { a: nf(into), b: nf(1000), n: lv + 1 }))); stats.append(box2);
    }
    if (P) stats.append(stat(nf(Math.floor(+P.cr || 0)), '₡', 'acct:cr'), stat(nf(Math.floor(+P.ec || 0)), 'Éclats', 'acct:ec'));
    if (stats.childElementCount) box.append(stats);
    const state = mk('div', 'fzacc-save', null, { 'data-fid': 'acct:state', role: 'status', 'aria-live': 'polite' }); box.append(state);
    /* [sync-auto] no SYNCHRONISER button (player, 30/11): the game already syncs after each match, every minute when something changed and when the
       tab is left; opening this panel syncs pending changes silently and the "synced N min ago" line keeps itself up to date while it is open */
    const refresh = () => {
      if (closed) return; state.textContent = ''; const wip = sync.dirty(); state.className = 'fzacc-save' + (wip ? ' is-busy' : '');
      if (wip) state.append(mk('span', 'fzacc-spin'), mk('span', null, L('saving'))); else state.append(ico('check'), mk('span', null, ago(readAccount().at)));
    };
    refresh();
    if (sync.dirty()) sync.syncNow('panel').then(r => { if (closed) return; if (r && r.err === 'auth') { say(L('err.auth'), true); return guest(); } refresh(); }, () => {});
    const tick = setInterval(() => { if (closed || view !== 'in') { clearInterval(tick); return; } refresh(); }, 15000);
    // Éclats purchases (the server's wallet: GET /api/pay/wallet)
    const buys = mk('section', 'fzacc-sec', null, { 'data-fid': 'acct:buys' }), bl = mk('ul', 'fzacc-buys'); buys.append(mk('h3', null, L('buys')), bl); bl.append(mk('li', null, '…'));
    sync.call('GET', '/api/pay/wallet').then(r => {
      if (closed || view !== 'in') return; bl.textContent = '';
      if (r.status !== 200 || !r.j || !Array.isArray(r.j.bought)) { bl.append(mk('li', null, L('buysErr'))); return; }
      if (!r.j.bought.length) { bl.append(mk('li', null, L('noBuys'))); return; }
      for (const b of r.j.bought.slice().reverse()) { const row = mk('li'); const w = mk('b', null, b.item ? L('passBuy', { n: String(b.item).replace(/^pass:s/, '') }) : `${nf(b.ec | 0)} Éclats`); /* [passe-799] */ if (b.test) w.append(mk('em', null, L('testTag'))); row.append(w, mk('span', null, `${euro(b.cents | 0)} · ${fmtShort(b.at)}`)); bl.append(row); }
    }, () => { if (!closed) { bl.textContent = ''; bl.append(mk('li', null, L('buysErr'))); } });
    box.append(buys);
    { const plusSec = mk('section', 'fzacc-sec', null, { 'data-fid': 'acct:plus', hidden: '' }); box.insertBefore(plusSec, buys); import('./plus-ui.js?v=rc10.17').then(m => m.accountSection(plusSec, { sync, i18n })).catch(() => plusSec.remove()); }       // [front-plus] « FRONT+ »: actif jusqu'au …, Résilier / Réactiver, the months paid (the section stays out when the account never had it)
    { const bugs = mk('section', 'fzacc-sec', null, { 'data-fid': 'acct:bugs' }); box.append(bugs); import('./bug-report.js?v=rc10.17').then(m => m.mineSection(bugs, { sync, i18n })).catch(() => bugs.remove()); }       // [bugs] « Mes signalements »: status and reply (the section stays out when there is none)
    { const mailSec = mk('section', 'fzacc-sec', null, { 'data-fid': 'acct:mail' }); box.append(mailSec); mailSection(mailSec); }       // [mails] « E-mails » (removed when the server sends no mail)
    const syncSec = mk('section', 'fzacc-sec', null, { 'data-fid': 'acct:synced' }), grid = mk('div', 'fzacc-sync');
    const col = (t, l, cls) => { const d = mk('div', cls); d.append(mk('b', null, t), document.createTextNode(l)); return d; };
    grid.append(col(L('onAcc'), L('onAccL')), col(L('onDev'), L('onDevL'), 'is-dev')); syncSec.append(mk('h3', null, L('syncT')), grid); box.append(syncSec);
    const row = (ic, label, fid, fn) => { const b = mk('button', 'fzacc-act', null, { type: 'button', 'data-fid': fid }); b.append(ico(ic), mk('span', null, label)); b.addEventListener('click', fn); return b; };
    const exp = row('dl', L('export'), 'acct:export', () => download(exp));
    const out = row('out', L('signOut'), 'acct:signout', async () => { out.disabled = true; await sync.signOut(); say(L('signedOut')); setTimeout(() => sync.restart(), 900); });
    const acts = mk('div', 'fzacc-acts'); acts.append(exp, out, mk('p', 'fzacc-note', L('signOutNote'))); box.append(acts);
    const dz = mk('div', 'fzacc-dz'), dzb = mk('div', 'fzacc-dzb', null, { id: 'fzacc-dzb', inert: '' }), dzi = mk('div'); dzb.append(dzi);
    const tg = mk('button', null, null, { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'fzacc-dzb', 'data-fid': 'acct:dz' }); tg.append(ico('go'), mk('span', null, L('delete')));
    tg.addEventListener('click', () => { const o = !dz.classList.contains('is-open'); dz.classList.toggle('is-open', o); tg.setAttribute('aria-expanded', String(o)); if (o) dzb.removeAttribute('inert'); else dzb.setAttribute('inert', ''); });
    const del = btn(L('delete'), 'is-danger', 'acct:delete', confirmDelete); dzi.append(del); dz.append(tg, dzb);
    box.append(mk('div', 'fzacc-sep'), dz, links());
  }
  /* ---------- [mails] « E-mails »: the address (masked), the news box, adding the Google address of an older account now ---------- */
  async function mailSection(sec) {
    // [mails] ONE request: GET /api/me/mail carries « on » and the text version too (no /api/mail/info before it); « off » is remembered like mailOn's
    if (mailInfo) { const m0 = await mailInfo; if (closed || view !== 'in' || !sec.isConnected) return; if (!m0.on) { sec.remove(); return; } }
    const r = await sync.call('GET', '/api/me/mail'); if (closed || view !== 'in' || !sec.isConnected) return;
    if (r.status !== 200 || !r.j || !r.j.on) { if (r.status === 200 && r.j && r.j.on === false && !mailInfo) { mailInfo = Promise.resolve({ on: false }); setTimeout(() => { mailInfo = null; }, 60e3); } sec.remove(); return; }
    const m = { on: true, cv: String(r.j.cv || '') }; if (!mailInfo) mailInfo = Promise.resolve(m);
    let st = r.j;
    if (st.lang !== LANGS[li()]) sync.call('PUT', '/api/me/mail', { lang: LANGS[li()] }).then(x => { if (x.status === 200 && x.j && x.j.on) st = x.j; });       // the mails follow the game's language
    function draw() {
      sec.textContent = ''; sec.append(mk('h3', null, L('mailT')));
      if (st.has) sec.append(mk('div', 'fzacc-mail', L('mailHas', { m: st.mask }), { 'data-fid': 'acct:mail-addr' }));
      else { const add = btn(L('mailAdd'), '', 'acct:mail-add', () => linkGoogle(add)), rw = mk('div', 'fzacc-row'); rw.append(add); sec.append(mk('p', 'fzacc-small', L('mailNone')), rw); }
      if (st.bounced) sec.append(mk('p', 'fzacc-small', L('mailBounce')));
      sec.append(mk('p', 'fzacc-small', L('mailSvc')));
      const cb = mk('input', null, null, { type: 'checkbox', id: 'fzacc-news2', 'data-fid': 'acct:news' }); cb.checked = !!st.mkt;
      const lab = mk('label', 'fzacc-chk', null, { for: 'fzacc-news2' }); lab.append(cb, mk('span', null, L('mailConsent')));
      const stl = mk('div', 'fzacc-st', '', { 'aria-live': 'polite' });
      cb.addEventListener('change', async () => {
        const want = cb.checked; cb.disabled = true;
        const x = await sync.call('PUT', '/api/me/mail', want ? { mkt: true, cv: m.cv, lang: LANGS[li()], from: 'settings' } : { mkt: false });
        cb.disabled = false; if (closed) return;
        if (x.status === 200 && x.j && x.j.on) { st = x.j; cb.checked = !!st.mkt; stl.textContent = L('mailSaved'); stl.className = 'fzacc-st is-ok'; return; }
        if (x.j && x.j.err === 'cv') mailInfo = null;       // the box's text changed on the server: the page reloads it next time
        cb.checked = !want; stl.textContent = errText({ ...(x.j || {}), status: x.status }); stl.className = 'fzacc-st is-bad';
      });
      sec.append(lab, stl);
    }
    function linkGoogle(add) {
      const cid = googleClientId(); if (!cid || add.disabled) return;
      add.disabled = true;
      const slot = mk('div', 'fzacc-mailgis', null, { 'data-fid': 'acct:mail-gis' }); slot.append(mk('span', 'fzacc-wait', L('loading'))); add.after(slot);
      loadGis().then(id => {
        if (closed || view !== 'in') return;
        if (gisInit !== cid) { id.initialize({ client_id: cid, callback: g => { if (onCred) onCred(g); }, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true, context: 'signin', itp_support: true, use_fedcm_for_prompt: true }); gisInit = cid; }
        onCred = async g => {
          if (closed || !g || typeof g.credential !== 'string') return;
          onCred = onCredential;
          const x = await sync.call('POST', '/api/me/mail/google', { credential: g.credential });
          if (closed || view !== 'in') return;
          if (x.status === 200 && x.j && x.j.on) { st = x.j; say(L('mailAdded')); draw(); return; }
          add.disabled = false; slot.remove();
          say(x.j && x.j.err === 'other_google_account' ? L('mailOther') : x.j && x.j.err === 'unverified' ? L('mailUnver') : errText({ ...(x.j || {}), status: x.status }), true);
        };
        slot.textContent = '';
        id.renderButton(slot, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width: 280, locale: LANGS[li()] });
      }, () => { if (closed) return; slot.textContent = ''; slot.append(mk('span', 'fzacc-wait', L('gisFail'))); add.disabled = false; });
    }
    draw();
  }
  /* ---------- the profile picture: the game's own set only (avatars.js) ---------- */
  function avatarView() {
    view = 'avatar'; msg = null; frame(L('avT')); box.classList.add('is-wide');
    const back = mk('button', 'fzacc-back', '← ' + L('backAcc'), { type: 'button', 'data-fid': 'acct:avatar-back' }); back.addEventListener('click', () => signedIn());
    const host = mk('div', null, '…'); box.append(back, host);
    avLoad().then(m => {
      if (closed || view !== 'avatar') return;
      const pk = m.picker({ profile, lang: LANGS[li()], focus: true, onChange: () => { try { sync.syncNow('manual'); } catch { /* the regular sync sends it */ } } });
      host.textContent = ''; host.append(pk.el);
    }, () => { if (!closed) { host.textContent = ''; say(L('err.other'), true); } });
  }
  async function download(b) {
    if (b) b.disabled = true;
    const r = await sync.exportData();
    if (b) b.disabled = false;
    if (closed) return false;
    if (!r.ok) { say(errText(r), true); return false; }
    const blob = new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' }), url = URL.createObjectURL(blob);
    const a = mk('a', null, null, { href: url, download: `front-zero-${(readAccount().pseudo || 'compte').replace(/[^A-Za-z0-9_-]/g, '')}.json` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    say(L('exported')); return true;
  }
  function confirmDelete() {
    view = 'del'; const a = readAccount(); msg = null; frame(L('delT'));
    box.append(mk('p', null, L('delB', { p: a.pseudo || '' })));
    const first = btn(L('delFirst'), '', 'acct:delexport', () => download(first));
    const go = btn(L('delGo'), 'is-danger is-main', 'acct:delconfirm', async () => {
      go.disabled = true; no.disabled = true;
      const r = await sync.deleteAccount();
      if (closed) return;
      if (r.ok) { box.querySelectorAll('button:not(.fzacc-x)').forEach(x => { x.disabled = true; }); say(L('deleted')); setTimeout(() => sync.restart(), 1200); return; }
      go.disabled = false; no.disabled = false; say(errText(r), true);
    });
    const no = btn(L('cancel'), '', 'acct:delcancel', () => signedIn());
    const r1 = mk('div', 'fzacc-row'); r1.append(first); const r2 = mk('div', 'fzacc-row'); r2.append(go, no);
    box.append(r1, r2);
    setTimeout(() => { try { no.focus(); } catch { /* focus */ } }, 0);
  }

  document.body.append(wrap);
  if (readAccount().tok) signedIn(); else guest();
  setTimeout(() => { try { (box.querySelector('input') || box.querySelector('.fzacc-btn') || closeBtn).focus(); } catch { /* focus */ } }, 0);
  current = { close, focus: () => { try { closeBtn.focus(); } catch { /* focus */ } }, get view() { return view; } };
  return current;
}
