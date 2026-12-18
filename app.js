// YumeCal — sorties de la semaine via l'API publique AniList (GraphQL,
// gratuite, sans clé, CORS autorisé : elle marche directement depuis le
// navigateur du téléphone). data.json reste la référence quand il est
// frais (titres Adkami, langue VF/VOSTFR/Multi) et le repli hors ligne.
// Jikan (MyAnimeList) ne sert plus qu'en dernier recours.
// Adkami n'a pas d'API et bloque les appels serveur (Cloudflare) : on ne
// prétend donc pas scraper Adkami. Les fiches renvoient vers la plateforme
// de streaming choisie et MAL, jamais vers Adkami (les fiches AniList
// gardent leur lien AniList).

const DAYS = [
  { key: 'monday', short: { fr: 'Lun', en: 'Mon' }, full: { fr: 'Lundi', en: 'Monday' } },
  { key: 'tuesday', short: { fr: 'Mar', en: 'Tue' }, full: { fr: 'Mardi', en: 'Tuesday' } },
  { key: 'wednesday', short: { fr: 'Mer', en: 'Wed' }, full: { fr: 'Mercredi', en: 'Wednesday' } },
  { key: 'thursday', short: { fr: 'Jeu', en: 'Thu' }, full: { fr: 'Jeudi', en: 'Thursday' } },
  { key: 'friday', short: { fr: 'Ven', en: 'Fri' }, full: { fr: 'Vendredi', en: 'Friday' } },
  { key: 'saturday', short: { fr: 'Sam', en: 'Sat' }, full: { fr: 'Samedi', en: 'Saturday' } },
  { key: 'sunday', short: { fr: 'Dim', en: 'Sun' }, full: { fr: 'Dimanche', en: 'Sunday' } },
];

// --- Langue du site : français ou anglais (sauf les titres des anime) ---
// Toute l'interface passe par ce dictionnaire : le texte fixe de la page
// (data-i18n dans index.html) et les messages construits dans ce fichier
// (t('clé')). La langue des résumés suit celle du site.
const LANG_KEY = 'agenda-anime-lang';
const SUMMARY_LANG_KEY = 'agenda-anime-summary-lang'; // ancien réglage (migré)
const STRINGS = {
  fr: {
    installApp: "📲 Installer l'appli", tabAgenda: "📅 Agenda", tabToday: "🕐 Aujourd'hui", tabSuivis: "Suivis",
    filterAll: "Toutes",
    statusLoading: "Chargement des sorties du jour…", emptyMsg: "Aucun anime trouvé pour ce jour / ce filtre.",
    todayTitle: "Aujourd'hui", todayEmpty: "Aucun épisode ne sort aujourd'hui.", followedH2: "⭐ Mes anime suivis",
    sortTime: "🕐 Prochaine sortie", sortName: "🔤 Nom", sortAired: "✅ Sortis", sortDay: "📅 Par jour", sortAll: "📋 Tout",
    suivisEmpty: "Tu ne suis encore aucun anime. Dans l'onglet Agenda ou « Aujourd'hui », tape sur une cover ou sur « ☆ Suivre » pour en suivre un : il apparaîtra ici.",
    suivisNoneUpcoming: "Aucune sortie à venir — tous tes suivis sont déjà sortis cette semaine. Vois « Tout » pour les revoir.",
    suivisNoneAired: "Aucun épisode sorti cette semaine pour l'instant.",
    settingsH2: "⚙️ Paramètres", notifH3: "🔔 Notifications",
    notifP: "Badge 🔔 et notification push quand un épisode suivi sort.",
    countdownH3: "⏳ Compte à rebours dans Suivis", countdownP: "Petit compteur sous chaque anime suivi (« Dans 2 h 15 »).",
    colorH3: "🎨 Couleur de l'appli", colorP: "Change la couleur principale (onglets, pastilles, cloche).",
    platformH3: "▶️ Plateforme de streaming",
    platformP: "Choisis une ou plusieurs plateformes : les liens des cartes et des suivis t'y renvoient, sur la page de l'anime. Le clic sur une notification ouvre la première choisie.",
    langH3: "🌐 Langue du site", langP: "La langue de toute l'appli (sauf les titres des anime) et des résumés.",
    accountH3: "👤 Compte", googleBtn: "Se connecter avec Google", emailPh: "Adresse e-mail", emailAria: "Adresse e-mail",
    passwordPh: "Mot de passe (6 caractères min.)", passwordAria: "Mot de passe",
    signInBtn: "Se connecter", signUpBtn: "Créer un compte", signOutBtn: "Se déconnecter",
    aboutH2: "ℹ️ À propos",
    profileAria: "Profil", profileH2: "👤 Mon profil", profileNameLabel: "Nom affiché", profileNameP: "Le nom et la photo affichés sur ton profil. Tape sur ta photo pour la changer.", profilePhotoSaved: "Photo enregistrée.", profilePhotoRemove: "Retirer ma photo", profilePhotoAria: "Changer ma photo de profil",
    profileNamePh: "Ton nom…", profileSaveBtn: "Enregistrer", profileSaved: "Profil enregistré.", menuProfile: "👤 Mon profil", menuSettings: "⚙️ Paramètres", menuCustom: "🎨 Personnalisation", menuAbout: "ℹ️ À propos", customH2: "🎨 Personnalisation",
    resetH3: "🗑️ Réinitialiser mes suivis", resetP: "Retirer tous les anime suivis d'un coup.", resetBtn: "Tout retirer",
    aboutH3: "ℹ️ À propos",
    aboutP: "YumeCal v135 — ton agenda anime : les sorties du jour, tes suivis, ta collection et tes stats.<br><br>Nouveautés récentes :<br>v135 — affiches officielles : les mini-anime chibi (ex. Maomao no Hitorigoto, Hotaru no Yomeiri: Choitashi) affichent automatiquement l'affiche de leur série principale au lieu de l'image chibi.<br>v134 — sauvegarde cloud allégée : ta collection, tes épisodes vus et tes mangas suivis sont stockés sous une forme compacte, pour que la synchronisation entre appareils ne bute plus sur la limite Firebase. Rien ne change à l'écran, et tes données sont conservées telles quelles.<br>v133 — heures de diffusion encore plus justes : les anime dont Adkami compte les épisodes en cumulatif (ex. Ranma 1/2 S3 ép. 35) retrouvent aussi leur vraie heure AniList (16:55), comme Seitokai.<br>v132 — heures alignées sur la vraie diffusion : l'appli récupère les heures AniList en arrière-plan et les applique à l'agenda, aux suivis et au compte à rebours, comme les notifications (fini le décalage avec l'agenda Adkami, par exemple Seitokai à 16:30 et non 18:00).<br>v131 — historique des notifications dans le menu profil : épisodes sortis et nouveaux chapitres des 7 derniers jours, pastille de nouveautés et filtres par type (anime, manga, webtoon) dans les Paramètres.<br>v130 — zoom bloqué sur le site : plus de pincement ni de double-tap qui zoome, et plus de zoom automatique quand tu tapes dans une recherche.<br>v129 — stats manga corrigées : genres comptés en entier, vrais comptes manga/webtoon/manhua, total de chapitres cohérent dans la fiche (Jujutsu Kaisen 271 partout).<br><br>L'historique complet est sur <a href=\"https://github.com/Mikey1234552525/agenda-anime\" target=\"_blank\" rel=\"noopener\">GitHub ↗</a>",
    siteTitleTitle: "Retour à l'accueil", settingsAria: "Paramètres", notifAria: "Activer ou couper les notifications",
    viewsAria: "Vues de l'appli", daysAria: "Jours de la semaine", filterLangAria: "Filtrer par langue", sortAria: "Trier mes suivis",
    countdownAria: "Compte à rebours dans Suivis", colorPink: "Rose", colorPurple: "Violet", colorBlue: "Bleu", colorGreen: "Vert",
    colorOrange: "Orange", colorRed: "Rouge", colorWhite: "Blanc", colorBlack: "Noir",
    remind15H3: "⏰ Rappel 15 min avant", remind15P: "Une notification en plus, environ 15 min avant la sortie d'un épisode suivi.", muteAnime: "Couper les notifications pour cet anime", unmuteAnime: "Réactiver les notifications pour cet anime", muteAllOff: "🔕 Tout couper", muteAllOn: "🔔 Tout activer", markSeen: "Marquer cet épisode comme vu", markUnseen: "Retirer la marque « vu » de cet épisode", seenBtn: "✓ Vu", seenUntilEp: "Vu jusqu'à l'ép.", progressH: "📺 Ma progression", seasonLabel: "Saison", seenCount: "vus", seasonSeen: "vue", seasonAll: "✓ Toute la saison", seasonClear: "Tout retirer", bottomNavAria: "Navigation principale", navAgendaLabel: "Agenda", navSuivisLabel: "Suivis", navCollectionLabel: "Collection", navMangaLabel: "Mangas", navStatsLabel: "Stats", navHomeAria: "Agenda", navSuivisAria: "Mes suivis", navCollectionAria: "Ma collection", collectionH2: "📚 Ma collection", collectionSearchPh: "Rechercher un anime à ajouter…", collectionSearchHint: "Tape au moins 2 lettres pour chercher un anime (AniList).", collectionSearching: "Recherche en cours…", collectionNoResult: "Aucun anime trouvé pour cette recherche.", collectionSearchError: "La recherche n'a pas abouti, réessaie.", collectionAlready: "Déjà dans ta collection.", collectionAdded: "ajouté à ta collection", collectionRemoved: "retiré de ta collection", collectionEmpty: "Aucun anime dans ta collection pour l'instant. Marque des épisodes comme vus dans une fiche, ou ajoute un anime avec la recherche ci-dessus.", collectionStatsAnime: "anime", collectionStatsEps: "épisodes vus", collectionStatsSeasons: "saisons terminées", collectionSeason: "saison", collectionSeasons: "saisons", collectionEpisode: "épisode", collectionEpisodes: "épisodes", collectionWatched: "vus", collectionWatchedOne: "vu", collectionRemove: "✕ Retirer", statsH2: "📊 Mes stats", navStatsAria: "Mes stats", statsByGenre: "Par genre", statsByDemo: "Par public", statsOther: "Autres", statsUnclassified: "Non classé", statsDemoOther: "Autre", statsLoading: "Récupération des genres…", statsEmpty: "Aucun anime dans ta collection pour l'instant. Ajoute des anime depuis « Ma collection » pour voir tes stats.",
    anilistImportBtn: "📥 Importer depuis AniList", anilistImportAgain: "🔄 Resynchroniser AniList", anilistImportUserPh: "Ton pseudo AniList", anilistImportGo: "Importer", anilistImportEditUser: "✎ Pseudo", anilistImporting: "Import en cours…", anilistImportDone: "Import terminé", anilistImportNew: "nouveaux", anilistImportUpdated: "mis à jour", anilistImportSkipped: "ignorés", anilistImportNotFound: "Pseudo introuvable ou liste privée — vérifie ton pseudo AniList (la liste doit être publique).", anilistImportError: "L'import n'a pas abouti, réessaie.", anilistImportEmpty: "Aucun anime à importer (liste vide, ou que des manga / webtoons / films).",
    topBtnAria: "Remonter en haut",
    todayWord: "Aujourd'hui", untitled: "Sans titre", timeNotGiven: "Heure non indiquée", scoreDash: "Score : —",
    episodesDash: "Épisodes : —", episodesCount: "{n} ép.", followBtn: "☆ Suivre", followingBtn: "★ Suivi",
    trendingH2: "🔥 Tendances de la semaine", trendingLoading: "Chargement des tendances…", recsH2: "✨ Pour toi", recsLoading: "Recommandations en cours…", detailTrailer: "▶ Bande-annonce", detailCharacters: "Personnages", detailSimilar: "✨ Tu aimeras aussi",
    addedManually: "· ajouté manuellement", manualSynopsis: "Ajouté manuellement à tes suivis.", airingToday: "🔔 Sort aujourd'hui", episodeAired: "✅ Épisode sorti", removeBtn: "✕ Retirer",
    shownPlural: "{n} anime affichés sur {total} ce jour-là", shownSingular: "{n} anime affiché sur {total} ce jour-là",
    statusDayCount: "{n} anime ce jour-là", statusDayCached: " (données en cache, moins de 6 h)", statusDayMal: " (données du jour, via MyAnimeList)",
    statusApiEmpty: "Aucun anime trouvé pour ce jour-là dans l’API. Tes suivis manuels sont toujours dans « Mes anime suivis ».",
    statusSavedEmpty: "Aucune sortie enregistrée pour ce jour pour le moment.",
    statusFetchingWeek: "Récupération des sorties de la semaine…",
    statusAnilist: "{n} anime ce jour-là (sorties de la semaine, via AniList — mise à jour automatique).",
    statusAnilistEmpty: "Aucun anime trouvé pour ce jour-là via AniList.",
    statusAnilistDown: "AniList ne répond pas pour le moment. Recherche d’une autre source…",
    statusAnilistSaved: "AniList ne répond pas pour le moment — voici les dernières données enregistrées (semaine précédente). Tes suivis sont toujours là.",
    statusJikanDown: "L’API des sorties (Jikan) ne répond pas pour le moment — voici les dernières données enregistrées. Tes suivis sont toujours là.",
    statusNoData: "Impossible de récupérer les sorties du jour (ni AniList ni Jikan ne répondent) et aucune donnée enregistrée pour ce jour.",
    toastAdded: "« {title} » ajouté à tes suivis",
    dupWarning: "⚠️ Doublon : {titles} — suivi 2 fois. Retire l’un des deux.", resetNone: "Tu ne suis aucun anime.",
    resetConfirm: "Retirer tous tes anime suivis ?", resetDone: "Suivis réinitialisés.",
    notifOn: "🔔 Notifications activées", notifOff: "🔕 Notifications désactivées",
    pushNoBrowser: "Ton navigateur ne gère pas les notifications push.",
    pushSettingUp: "Notifications push en cours de mise en place…",
    pushNeedAccount: "Connecte-toi à ton compte pour recevoir les notifications push sur ce téléphone.",
    pushBlocked: "Notifications bloquées pour ce site : autorise-les dans les réglages du navigateur ou du téléphone.",
    pushOffSetting: "Notifications coupées (réglage) — réactive-les avec la cloche 🔔.",
    pushOn: "Notifications push activées sur ce téléphone ✅",
    pushReady: "Notifications push prêtes : touche la cloche 🔔 pour les autoriser.",
    pushTokenError: "Autorisation accordée, mais le jeton n'a pas pu être créé : {err}.",
    pushTokenPending: "Autorisation accordée, jeton en attente : touche 🔄 Réessayer.",
    pushRetry: "🔄 Réessayer l'inscription push",
    authInvalidEmail: "Adresse e-mail invalide.", authUserDisabled: "Ce compte est désactivé.",
    authUserNotFound: "Aucun compte avec cette adresse e-mail.", authWrongPassword: "Mot de passe incorrect.",
    authWrongCreds: "Adresse e-mail ou mot de passe incorrect.",
    authEmailInUse: "Un compte existe déjà avec cette adresse e-mail.",
    authWeakPassword: "Mot de passe trop faible (6 caractères minimum).", authNetwork: "Pas de connexion réseau.",
    authTooMany: "Trop de tentatives, réessaie plus tard.", authCancelled: "Connexion annulée.",
    authPopupBusy: "Une autre connexion était déjà en cours.",
    authGoogleNotAllowed: "Ce site n’est pas encore autorisé pour la connexion Google (réglage à faire dans la console Firebase).",
    authRetryLater: "Réessaie plus tard.",
    accountUnavailable: "Compte indisponible pour le moment (vérifie ta connexion). Tes suivis restent enregistrés sur ce téléphone.",
    googleAccount: "compte Google",
    accountSignedInAs: "Connecté en tant que {email} (compte Google). Tes suivis et tes réglages sont synchronisés sur tous tes appareils.",
    accountSignedOut: "Non connecté. Connecte-toi pour garder tes suivis et tes réglages sur tous tes appareils.",
    accountUnavailableShort: "La connexion est indisponible pour le moment (vérifie ta connexion).",
    accountNeedEmailPass: "Écris ton adresse e-mail et un mot de passe d’au moins 6 caractères.",
    accountCreateFail: "Création du compte impossible : {err}",
    accountSignedOutMsg: "Déconnecté. Tes suivis restent sur ce téléphone.",
    accountSynced: "Connecté : tes suivis sont synchronisés.",
    cardAriaFollowed: "{title} (suivi) — taper pour voir la fiche", cardAriaNotFollowed: "{title} (pas suivi) — taper pour voir la fiche",
    detailAria: "Fiche de l'anime", detailCloseAria: "Fermer la fiche", detailFirstAired: "1re diffusion",
    detailLang: "Langue", detailNextEp: "Prochain épisode", detailLoading: "Détails en cours de chargement…",
    detailNoDesc: "Pas de description pour cet anime.",
    detailEnNote: "Résumé en anglais — pas de version française trouvée.",
    releasesDay: "Sorties — {day}", unknownError: "erreur inconnue",
    countdownIn: "⏳ Dans {dur}", countdownAired: "✅ Sorti", followAria: "Suivre ou ne plus suivre",
    streamingH: "▶️ Où regarder", streamingOn: "En streaming", streamingNone: "Aucune plateforme d'abonnement trouvée en France pour cet anime.",
    themesH: "🎵 Génériques", themesLoading: "Génériques en cours de chargement…", themesWatch: "▶ Voir", themesListen: "♪ Écouter", themesPlayError: "Lecture impossible ici.", themesOpenExternal: "Ouvrir sur AnimeThemes ↗",
    menuIdentify: "🔍 Reconnaître un anime", identifyH2: "🔍 Reconnaître un anime", identifyP: "Choisis une capture d'écran d'un anime : on retrouve l'anime, l'épisode et le moment exact. Ta capture est envoyée à trace.moe pour l'analyse, elle n'est pas conservée.", identifyChoose: "Choisir une capture", identifyNoFile: "Aucun fichier choisi", identifyBtn: "🔍 Identifier", identifySearching: "Recherche en cours…", identifyPick: "Choisis d'abord une image.", identifyNoResult: "Aucun anime reconnu sur cette image. Essaie une autre capture, plus nette.", identifyQuota: "Quota trace.moe du jour épuisé (100 recherches par jour) ou recherche déjà en cours. Réessaie plus tard.", identifyTooBig: "Image trop lourde (25 Mo max).", identifyError: "La recherche n'a pas abouti, réessaie.", identifyUncertain: "Résultat incertain", identifyEpisode: "Épisode", identifyEpisodeUnknown: "Épisode inconnu", identifySimilarity: "Similarité",
    navMangaAria: "Mes mangas", mangaH2: "📖 Mes mangas & webtoons", mangaSearchPh: "Rechercher un manga…", mangaSearchHint: "Tape au moins 2 lettres pour chercher un manga (MangaDex).", mangaSearching: "Recherche en cours…", mangaNoResult: "Aucun manga trouvé pour cette recherche.", mangaSearchError: "La recherche n'a pas abouti, réessaie.", mangaEmpty: "Tu ne suis encore aucun manga. Cherche un titre ci-dessus et tape sur « Suivre ».", mangaFollow: "Suivre", mangaAdded: "ajouté à tes mangas suivis", mangaRemoved: "retiré de tes mangas suivis", mangaLatest: "Dernier chapitre", mangaNoChapter: "Aucun chapitre en français ou en anglais sur MangaDex pour le moment.", mangaChaptersLoading: "Chapitres en cours de récupération…", mangaCredit: "Données : MangaDex", mangaRead: "Lire ↗", mangaStatusOngoing: "En cours", mangaStatusCompleted: "Terminé", mangaStatusHiatus: "En pause", mangaStatusCancelled: "Annulé", mangaSyncBtn: "📥 Synchroniser depuis AniList", mangaSyncAgain: "🔄 Resynchroniser AniList", mangaSyncing: "Synchronisation AniList…", mangaSyncDone: "Synchro terminée", mangaSyncMatched: "appariés MangaDex", mangaSyncUnmatched: "non trouvés sur MangaDex", mangaSyncEmpty: "Aucun manga en cours ou en pause sur AniList.", mangaSyncFailed: "recherches MangaDex échouées, à réessayer", mangaMatchFailed: "Recherche MangaDex échouée, resynchronise pour réessayer", mangaReadUpTo: "Lu jusqu'au ch. {n}", mangaNotStarted: "Pas encore commencé", mangaNotOnDex: "Pas trouvé sur MangaDex", mangaNewChapter: "🆕 Nouveau chapitre", mangaSortAll: "📋 Tout", mangaSortNew: "🆕 Nouveaux chapitres", mangaSortReading: "En cours", mangaSortNotStarted: "Pas commencés", mangaSortName: "🔤 Nom", mangaSortAria: "Trier mes mangas", mangaFilteredEmpty: "Aucun manga dans cette catégorie pour l'instant.", mangaDetailAria: "Fiche du manga", mangaProgressH: "📖 Ma lecture", mangaProgressLabel: "Chapitre lu", mangaChaptersRange: "Chapitres {a}–{b}", mangaRangeRead: "{n}/{total} lus", mangaNoChapterKnown: "Aucun chapitre connu pour l'instant : saisis ton chapitre lu ci-dessous.", mangaChapterAria: "Chapitre {n}", mangaChaptersCount: "{n} chapitres", mangaVolumesCount: "{n} tomes", mangaWatchAnime: "📺 Voir l'anime", mangaFollowBtn: "☆ Suivre ce manga", mangaUnfollowBtn: "✕ Retirer de mes mangas", mangaNoDesc: "Pas de description pour ce manga.", mangaDescEnNote: "Description en anglais — pas de version française trouvée.", mangaNotifH3: "📖 Nouveaux chapitres manga", mangaNotifP: "Une notification quand un nouveau chapitre d'un manga ou webtoon suivi sort sur MangaDex (français ou anglais).", mangaNotifAria: "Nouveaux chapitres manga", statsMangaH: "📖 Lecture manga & webtoons", statsMangaFollowed: "mangas suivis", statsMangaChapters: "chapitres lus", statsMangaReading: "en cours", statsMangaNotStarted: "pas commencés", statsMangaFinished: "séries terminées", statsMangaFinishedRead: "terminées et lues en entier", statsMangaByGenre: "Genres des mangas & webtoons", statsMangaByFormat: "Manga / webtoon", statsMangaMetaLoading: "Récupération des genres manga…", statsMangaMetaUnavailable: "Genres manga indisponibles pour le moment.",
    menuNews: "📰 Actus anime", newsH2: "📰 Actus anime", newsLoading: "Actus en cours de chargement…", newsError: "Actus indisponibles pour le moment.", newsFresh: "Actus du {date}", newsCached: "Dernière mise à jour : {date}",
    menuHistory: "🔔 Notifications", historyH2: "🔔 Notifications", historyEmpty: "Rien de nouveau ces 7 derniers jours. Les épisodes de tes suivis et les nouveaux chapitres de tes mangas & webtoons apparaîtront ici.", historyAllFiltered: "Tous les types sont désactivés dans les Paramètres. Réactive au moins un type pour voir l'historique.", historyLoading: "Récupération des derniers chapitres…", historyToday: "Aujourd'hui", historyYesterday: "Hier", historyEpReleased: "Ép. {n} sorti", historyEpReleasedNoNum: "Épisode sorti", historyChapterReleased: "Ch. {n} sorti", historyFiltersH3: "🔔 Historique des notifications", historyFiltersP: "Choisis ce qui apparaît dans l'historique (menu profil → Notifications). Ces choix ne changent pas les notifications push, qui gardent leurs interrupteurs ci-dessus.", historyFilterAnime: "📺 Épisodes anime", historyFilterManga: "📖 Chapitres manga", historyFilterWebtoon: "📱 Chapitres webtoon", historyFilterAnimeAria: "Épisodes anime dans l'historique", historyFilterMangaAria: "Chapitres manga dans l'historique", historyFilterWebtoonAria: "Chapitres webtoon dans l'historique",
    statsAnilistH: "Tes stats AniList", statsAnilistLoading: "Récupération de tes stats AniList…", statsAnilistUnavailable: "Stats AniList indisponibles pour le moment.", statsAnilistNeedUser: "Ajoute ton pseudo AniList dans « Ma collection » pour voir tes stats AniList.", statsAnilistAnime: "anime au total", statsAnilistEps: "épisodes vus", statsAnilistDays: "jours passés à regarder", statsAnilistMean: "note moyenne", statsStatusWatching: "En cours", statsStatusCompleted: "Terminés", statsStatusPlanning: "À voir", statsStatusPaused: "En pause", statsStatusDropped: "Abandonnés", statsStatusRepeating: "En re-visionnage",
  },
  en: {
    installApp: "📲 Install the app", tabAgenda: "📅 Schedule", tabToday: "🕐 Today", tabSuivis: "Following",
    filterAll: "All",
    statusLoading: "Loading today's releases…", emptyMsg: "No anime found for this day / filter.",
    todayTitle: "Today", todayEmpty: "No episode airs today.", followedH2: "⭐ My followed anime",
    sortTime: "🕐 Next release", sortName: "🔤 Name", sortAired: "✅ Aired", sortDay: "📅 By day", sortAll: "📋 All",
    suivisEmpty: "You're not following any anime yet. In the Schedule or 'Today' tab, tap a cover or '☆ Follow' to follow one: it will show up here.",
    suivisNoneUpcoming: "No upcoming releases — all your followed anime already aired this week. See “All” to review them.",
    suivisNoneAired: "No episode aired this week yet.",
    settingsH2: "⚙️ Settings", notifH3: "🔔 Notifications",
    notifP: "🔔 badge and push notification when a followed episode airs.",
    countdownH3: "⏳ Countdown in Following", countdownP: "Small countdown under each followed anime ('In 2 h 15').",
    colorH3: "🎨 App color", colorP: "Change the main color (tabs, chips, bell).",
    platformH3: "▶️ Streaming platform",
    platformP: "Pick one or more platforms: the links in cards and Following take you there, to the anime's page. Tapping a notification opens the first one picked.",
    langH3: "🌐 Site language", langP: "The language of the whole app (except anime titles) and of the summaries.",
    accountH3: "👤 Account", googleBtn: "Sign in with Google", emailPh: "Email address", emailAria: "Email address",
    passwordPh: "Password (6 characters min.)", passwordAria: "Password",
    signInBtn: "Sign in", signUpBtn: "Create an account", signOutBtn: "Sign out",
    aboutH2: "ℹ️ About",
    profileAria: "Profile", profileH2: "👤 My profile", profileNameLabel: "Display name", profileNameP: "The name and photo shown on your profile. Tap your photo to change it.", profilePhotoSaved: "Photo saved.", profilePhotoRemove: "Remove my photo", profilePhotoAria: "Change my profile photo",
    profileNamePh: "Your name…", profileSaveBtn: "Save", profileSaved: "Profile saved.", menuProfile: "👤 My profile", menuSettings: "⚙️ Settings", menuCustom: "🎨 Personalization", menuAbout: "ℹ️ About", customH2: "🎨 Personalization",
    resetH3: "🗑️ Reset my follows", resetP: "Remove all followed anime at once.", resetBtn: "Remove all",
    aboutH3: "ℹ️ About",
    aboutP: "YumeCal v135 — your anime schedule: today's releases, your follows, your collection and your stats.<br><br>Recent updates:<br>v135 — official posters: chibi mini-anime (e.g. Maomao no Hitorigoto, Hotaru no Yomeiri: Choitashi) now automatically show their main series poster instead of the chibi image.<br>v134 — lighter cloud save: your collection, watched episodes and followed manga are stored in a compact form, so syncing between devices no longer hits the Firebase limit. Nothing changes on screen, and your data is kept as is.<br>v133 — even more accurate airing times: shows whose episodes Adkami counts cumulatively (e.g. Ranma 1/2 S3 ep. 35) now also get their real AniList time (16:55), just like Seitokai.<br>v132 — times aligned with the real broadcast: the app fetches AniList airing times in the background and applies them to the schedule, your follows and the countdown, just like the notifications (no more Adkami schedule offset, e.g. Seitokai at 16:30 instead of 18:00).<br>v131 — notification history in the profile menu: released episodes and new chapters from the last 7 days, a new-items badge and per-type filters (anime, manga, webtoon) in Settings.<br>v130 — zoom locked on the site: no more pinch or double-tap zoom, and no auto-zoom when you tap into a search field.<br>v129 — fixed manga stats: all genres counted, real manga/webtoon/manhua counts, consistent chapter total in the sheet (Jujutsu Kaisen 271 everywhere).<br><br>Full history on <a href=\"https://github.com/Mikey1234552525/agenda-anime\" target=\"_blank\" rel=\"noopener\">GitHub ↗</a>",
    siteTitleTitle: "Back to home", settingsAria: "Settings", notifAria: "Turn notifications on or off",
    viewsAria: "App views", daysAria: "Days of the week", filterLangAria: "Filter by language", sortAria: "Sort my follows",
    countdownAria: "Countdown in Following", colorPink: "Pink", colorPurple: "Purple", colorBlue: "Blue", colorGreen: "Green",
    colorOrange: "Orange", colorRed: "Red", colorWhite: "White", colorBlack: "Black",
    remind15H3: "⏰ Reminder 15 min before", remind15P: "One extra notification, about 15 min before a followed episode airs.", muteAnime: "Mute notifications for this anime", unmuteAnime: "Unmute notifications for this anime", muteAllOff: "🔕 Mute all", muteAllOn: "🔔 Unmute all", markSeen: "Mark this episode as seen", markUnseen: "Unmark this episode as seen", seenBtn: "✓ Seen", seenUntilEp: "Seen up to ep.", progressH: "📺 My progress", seasonLabel: "Season", seenCount: "seen", seasonSeen: "seen", seasonAll: "✓ Whole season", seasonClear: "Clear all", bottomNavAria: "Main navigation", navAgendaLabel: "Schedule", navSuivisLabel: "Follows", navCollectionLabel: "Collection", navMangaLabel: "Manga", navStatsLabel: "Stats", navHomeAria: "Schedule", navSuivisAria: "My follows", navCollectionAria: "My collection", collectionH2: "📚 My collection", collectionSearchPh: "Search for an anime to add…", collectionSearchHint: "Type at least 2 letters to search for an anime (AniList).", collectionSearching: "Searching…", collectionNoResult: "No anime found for this search.", collectionSearchError: "Search failed, please retry.", collectionAlready: "Already in your collection.", collectionAdded: "added to your collection", collectionRemoved: "removed from your collection", collectionEmpty: "No anime in your collection yet. Mark episodes as seen in a detail sheet, or add an anime with the search above.", collectionStatsAnime: "anime", collectionStatsEps: "episodes seen", collectionStatsSeasons: "seasons finished", collectionSeason: "season", collectionSeasons: "seasons", collectionEpisode: "episode", collectionEpisodes: "episodes", collectionWatched: "seen", collectionWatchedOne: "seen", collectionRemove: "✕ Remove", statsH2: "📊 My stats", navStatsAria: "My stats", statsByGenre: "By genre", statsByDemo: "By audience", statsOther: "Other", statsUnclassified: "Unclassified", statsDemoOther: "Other", statsLoading: "Fetching genres…", statsEmpty: "No anime in your collection yet. Add some from “My collection” to see your stats.",
    anilistImportBtn: "📥 Import from AniList", anilistImportAgain: "🔄 Sync AniList again", anilistImportUserPh: "Your AniList username", anilistImportGo: "Import", anilistImportEditUser: "✎ Username", anilistImporting: "Importing…", anilistImportDone: "Import done", anilistImportNew: "new", anilistImportUpdated: "updated", anilistImportSkipped: "skipped", anilistImportNotFound: "Username not found or list is private — check your AniList username (the list must be public).", anilistImportError: "Import failed, please retry.", anilistImportEmpty: "No anime to import (empty list, or only manga / webtoons / movies).",
    topBtnAria: "Back to top",
    todayWord: "Today", untitled: "Untitled", timeNotGiven: "Time not given", scoreDash: "Score: —",
    episodesDash: "Episodes: —", episodesCount: "{n} ep.", followBtn: "☆ Follow", followingBtn: "★ Following",
    trendingH2: "🔥 Trending this week", trendingLoading: "Loading trending…", recsH2: "✨ For you", recsLoading: "Loading recommendations…", detailTrailer: "▶ Trailer", detailCharacters: "Characters", detailSimilar: "✨ You may also like",
    addedManually: "· added manually", manualSynopsis: "Added manually to your follows.", airingToday: "🔔 Airing today", episodeAired: "✅ Episode out", removeBtn: "✕ Remove",
    shownPlural: "{n} anime shown out of {total} today", shownSingular: "{n} anime shown out of {total} today",
    statusDayCount: "{n} anime today", statusDayCached: " (cached data, less than 6 h old)", statusDayMal: " (today's data, via MyAnimeList)",
    statusApiEmpty: "No anime found for this day in the API. Your manual follows are still in \"My followed anime\".",
    statusSavedEmpty: "No saved release for this day yet.",
    statusFetchingWeek: "Fetching this week's releases…",
    statusAnilist: "{n} anime today (this week's releases, via AniList — updated automatically).",
    statusAnilistEmpty: "No anime found for this day via AniList.",
    statusAnilistDown: "AniList is not responding right now. Trying another source…",
    statusAnilistSaved: "AniList is not responding right now — here is the latest saved data (previous week). Your follows are still here.",
    statusJikanDown: "The releases API (Jikan) is not responding right now — here is the latest saved data. Your follows are still here.",
    statusNoData: "Could not fetch today's releases (neither AniList nor Jikan is responding) and there is no saved data for this day.",
    toastAdded: "« {title} » added to your follows",
    dupWarning: "⚠️ Duplicate: {titles} — followed twice. Remove one of them.", resetNone: "You're not following any anime.",
    resetConfirm: "Remove all your followed anime?", resetDone: "Follows reset.",
    notifOn: "🔔 Notifications on", notifOff: "🔕 Notifications off",
    pushNoBrowser: "Your browser does not support push notifications.",
    pushSettingUp: "Setting up push notifications…",
    pushNeedAccount: "Sign in to your account to receive push notifications on this phone.",
    pushBlocked: "Notifications are blocked for this site: allow them in your browser or phone settings.",
    pushOffSetting: "Notifications off (setting) — turn them back on with the bell 🔔.",
    pushOn: "Push notifications on for this phone ✅",
    pushReady: "Push notifications ready: tap the bell 🔔 to allow them.",
    pushTokenError: "Permission granted, but the token could not be created: {err}.",
    pushTokenPending: "Permission granted, token pending: tap 🔄 Retry.",
    pushRetry: "🔄 Retry push registration",
    authInvalidEmail: "Invalid email address.", authUserDisabled: "This account is disabled.",
    authUserNotFound: "No account with this email address.", authWrongPassword: "Wrong password.",
    authWrongCreds: "Incorrect email address or password.",
    authEmailInUse: "An account already exists with this email address.",
    authWeakPassword: "Password too weak (6 characters minimum).", authNetwork: "No network connection.",
    authTooMany: "Too many attempts, try again later.", authCancelled: "Sign-in cancelled.",
    authPopupBusy: "Another sign-in was already in progress.",
    authGoogleNotAllowed: "This site is not yet allowed for Google sign-in (a setting to change in the Firebase console).",
    authRetryLater: "Try again later.",
    accountUnavailable: "Account unavailable right now (check your connection). Your follows stay saved on this phone.",
    googleAccount: "Google account",
    accountSignedInAs: "Signed in as {email} (Google account). Your follows and settings are synced on all your devices.",
    accountSignedOut: "Not signed in. Sign in to keep your follows and settings on all your devices.",
    accountUnavailableShort: "Sign-in is unavailable right now (check your connection).",
    accountNeedEmailPass: "Enter your email address and a password of at least 6 characters.",
    accountCreateFail: "Could not create the account: {err}",
    accountSignedOutMsg: "Signed out. Your follows stay on this phone.",
    accountSynced: "Signed in: your follows are synced.",
    cardAriaFollowed: "{title} (followed) — tap to see details", cardAriaNotFollowed: "{title} (not followed) — tap to see details",
    detailAria: "Anime details", detailCloseAria: "Close details", detailFirstAired: "First aired",
    detailLang: "Language", detailNextEp: "Next episode", detailLoading: "Loading details…",
    detailNoDesc: "No description for this anime.",
    detailEnNote: "Summary in English — no French version found.",
    releasesDay: "Releases — {day}", unknownError: "unknown error",
    countdownIn: "⏳ In {dur}", countdownAired: "✅ Aired", followAria: "Follow or unfollow",
    streamingH: "▶️ Where to watch", streamingOn: "Streaming on", streamingNone: "No subscription streaming found in France for this anime.",
    themesH: "🎵 Themes", themesLoading: "Loading themes…", themesWatch: "▶ Watch", themesListen: "♪ Listen", themesPlayError: "Playback failed here.", themesOpenExternal: "Open on AnimeThemes ↗",
    menuIdentify: "🔍 Identify an anime", identifyH2: "🔍 Identify an anime", identifyP: "Pick a screenshot of an anime: we find the anime, the episode and the exact moment. Your screenshot is sent to trace.moe for analysis and is not kept.", identifyChoose: "Choose a screenshot", identifyNoFile: "No file chosen", identifyBtn: "🔍 Identify", identifySearching: "Searching…", identifyPick: "Pick an image first.", identifyNoResult: "No anime recognized in this image. Try another, clearer screenshot.", identifyQuota: "Today's trace.moe quota is used up (100 searches a day) or a search is already running. Try again later.", identifyTooBig: "Image too large (25 MB max).", identifyError: "Search failed, please retry.", identifyUncertain: "Uncertain result", identifyEpisode: "Episode", identifyEpisodeUnknown: "Unknown episode", identifySimilarity: "Similarity",
    navMangaAria: "My manga", mangaH2: "📖 My manga & webtoons", mangaSearchPh: "Search for a manga…", mangaSearchHint: "Type at least 2 letters to search for a manga (MangaDex).", mangaSearching: "Searching…", mangaNoResult: "No manga found for this search.", mangaSearchError: "Search failed, please retry.", mangaEmpty: "You don't follow any manga yet. Search for a title above and tap “Follow”.", mangaFollow: "Follow", mangaAdded: "added to your followed manga", mangaRemoved: "removed from your followed manga", mangaLatest: "Latest chapter", mangaNoChapter: "No French or English chapter on MangaDex for now.", mangaChaptersLoading: "Fetching chapters…", mangaCredit: "Data: MangaDex", mangaRead: "Read ↗", mangaStatusOngoing: "Ongoing", mangaStatusCompleted: "Completed", mangaStatusHiatus: "On hiatus", mangaStatusCancelled: "Cancelled", mangaSyncBtn: "📥 Sync from AniList", mangaSyncAgain: "🔄 Sync AniList again", mangaSyncing: "Syncing AniList…", mangaSyncDone: "Sync done", mangaSyncMatched: "matched on MangaDex", mangaSyncUnmatched: "not found on MangaDex", mangaSyncEmpty: "No manga in progress or paused on AniList.", mangaSyncFailed: "MangaDex searches failed, please retry", mangaMatchFailed: "MangaDex search failed, sync again to retry", mangaReadUpTo: "Read up to ch. {n}", mangaNotStarted: "Not started yet", mangaNotOnDex: "Not found on MangaDex", mangaNewChapter: "🆕 New chapter", mangaSortAll: "📋 All", mangaSortNew: "🆕 New chapters", mangaSortReading: "Reading", mangaSortNotStarted: "Not started", mangaSortName: "🔤 Name", mangaSortAria: "Sort my manga", mangaFilteredEmpty: "No manga in this category yet.", mangaDetailAria: "Manga details", mangaProgressH: "📖 My reading", mangaProgressLabel: "Chapter read", mangaChaptersRange: "Chapters {a}–{b}", mangaRangeRead: "{n}/{total} read", mangaNoChapterKnown: "No chapter known yet: enter your chapter read below.", mangaChapterAria: "Chapter {n}", mangaChaptersCount: "{n} chapters", mangaVolumesCount: "{n} volumes", mangaWatchAnime: "📺 Watch the anime", mangaFollowBtn: "☆ Follow this manga", mangaUnfollowBtn: "✕ Remove from my manga", mangaNoDesc: "No description for this manga.", mangaDescEnNote: "Description in English — no French version found.", mangaNotifH3: "📖 New manga chapters", mangaNotifP: "A notification when a new chapter of a followed manga or webtoon is released on MangaDex (French or English).", mangaNotifAria: "New manga chapters", statsMangaH: "📖 Manga & webtoon reading", statsMangaFollowed: "followed manga", statsMangaChapters: "chapters read", statsMangaReading: "reading", statsMangaNotStarted: "not started", statsMangaFinished: "finished series", statsMangaFinishedRead: "finished and fully read", statsMangaByGenre: "Manga & webtoon genres", statsMangaByFormat: "Manga / webtoon", statsMangaMetaLoading: "Fetching manga genres…", statsMangaMetaUnavailable: "Manga genres unavailable for now.",
    menuNews: "📰 Anime news", newsH2: "📰 Anime news", newsLoading: "Loading news…", newsError: "News unavailable for now.", newsFresh: "News from {date}", newsCached: "Last updated: {date}",
    menuHistory: "🔔 Notifications", historyH2: "🔔 Notifications", historyEmpty: "Nothing new in the last 7 days. Episodes from your follows and new chapters from your manga & webtoons will show up here.", historyAllFiltered: "Every type is turned off in Settings. Turn at least one type back on to see the history.", historyLoading: "Fetching the latest chapters…", historyToday: "Today", historyYesterday: "Yesterday", historyEpReleased: "Ep. {n} released", historyEpReleasedNoNum: "Episode released", historyChapterReleased: "Ch. {n} released", historyFiltersH3: "🔔 Notification history", historyFiltersP: "Choose what shows up in the history (profile menu → Notifications). These choices do not change push notifications, which keep their own switches above.", historyFilterAnime: "📺 Anime episodes", historyFilterManga: "📖 Manga chapters", historyFilterWebtoon: "📱 Webtoon chapters", historyFilterAnimeAria: "Anime episodes in the history", historyFilterMangaAria: "Manga chapters in the history", historyFilterWebtoonAria: "Webtoon chapters in the history",
    statsAnilistH: "Your AniList stats", statsAnilistLoading: "Fetching your AniList stats…", statsAnilistUnavailable: "AniList stats unavailable for now.", statsAnilistNeedUser: "Add your AniList username in “My collection” to see your AniList stats.", statsAnilistAnime: "anime in total", statsAnilistEps: "episodes watched", statsAnilistDays: "days spent watching", statsAnilistMean: "mean score", statsStatusWatching: "Watching", statsStatusCompleted: "Completed", statsStatusPlanning: "Planning", statsStatusPaused: "Paused", statsStatusDropped: "Dropped", statsStatusRepeating: "Rewatching",
  },
};
function getLang() {
  try {
    const l = localStorage.getItem(LANG_KEY);
    if (l === 'en' || l === 'fr') return l;
    const old = localStorage.getItem(SUMMARY_LANG_KEY);
    if (old === 'en' || old === 'fr') { try { localStorage.setItem(LANG_KEY, old); } catch { /* stockage indisponible */ } return old; }
  } catch { /* stockage indisponible */ }
  return 'fr';
}
// La langue des résumés suit celle du site.
function getSummaryLang() { return getLang(); }
function t(key, vars) {
  const lang = getLang();
  let s = (STRINGS[lang] && STRINGS[lang][key] !== undefined) ? STRINGS[lang][key] : STRINGS.fr[key];
  if (s === undefined) return key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
function epShort(n) { return (getLang() === 'en' ? 'Ep. ' : 'Ép. ') + n; }
function dayShort(key) {
  const d = DAYS.find((x) => x.key === key);
  return d ? (d.short[getLang()] || d.short.fr) : key;
}
function dayFull(key) {
  const d = DAYS.find((x) => x.key === key);
  return d ? (d.full[getLang()] || d.full.fr) : key;
}
function dayLabel(key) { return dayFull(key); }
// Applique la langue à toute la page (textes fixes + listes + fiche ouverte).
function applyLang() {
  const lang = getLang();
  const dict = STRINGS[lang] || STRINGS.fr;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { const v = dict[el.dataset.i18n]; if (v !== undefined) el.textContent = v; });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { const v = dict[el.dataset.i18nHtml]; if (v !== undefined) el.innerHTML = v; });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { const v = dict[el.dataset.i18nPlaceholder]; if (v !== undefined) el.placeholder = v; });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { const v = dict[el.dataset.i18nAria]; if (v !== undefined) el.setAttribute('aria-label', v); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { const v = dict[el.dataset.i18nTitle]; if (v !== undefined) el.setAttribute('title', v); });
  document.querySelectorAll('.lang-chip-site').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  refreshBaseStatus();
  renderDays();
  renderList();
  renderToday();
  renderFollowedSection();
  if (currentView === 'collection') renderCollection();
  if (currentView === 'history' && typeof renderHistory === 'function') renderHistory({ noFetch: true });
  if (typeof trendingMem !== 'undefined' && trendingMem) renderTrending(trendingMem);
  if (typeof recsMem !== 'undefined' && recsMem) renderRecs(recsMem.items);
  refreshCountdowns();
  renderPushStatus();
  renderAccount();
  if (typeof detailCurrent !== 'undefined' && detailCurrent) renderDetailSheet();
}

// JS : 0 = dimanche … 6 = samedi. DAYS commence lundi.
const JS_DAY_TO_INDEX = [6, 0, 1, 2, 3, 4, 5];

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 h
const FOLLOWED_KEY = 'agenda-anime-followed';
const SNAPSHOT_KEY = 'agenda-anime-followed-info';
const NOTIF_KEY = 'agenda-anime-notifs'; // 'on' (défaut) ou 'off'

const daysNav = document.getElementById('days');
const statusEl = document.getElementById('status');
const animeListEl = document.getElementById('animeList');
const dayTitleEl = document.getElementById('dayTitle');
const emptyMsgEl = document.getElementById('emptyMsg');
const followedSection = document.getElementById('followedSection');
const followedListEl = document.getElementById('followedList');
const sortByTimeBtn = document.getElementById('sortByTime');
const sortByNameBtn = document.getElementById('sortByName');
const sortByAiredBtn = document.getElementById('sortByAired');
const sortByDayBtn = document.getElementById('sortByDay');
const sortByAllBtn = document.getElementById('sortByAll');
const installBtn = document.getElementById('installBtn');
const notifBtn = document.getElementById('notifBtn');
const notifToast = document.getElementById('notifToast');
const agendaView = document.getElementById('agendaView');
const suivisView = document.getElementById('suivisView');
const collectionView = document.getElementById('collectionView');
const statsView = document.getElementById('statsView');
const tabAgenda = document.getElementById('tabAgenda');
const tabToday = document.getElementById('tabToday');
const tabSuivis = document.getElementById('tabSuivis');
const todayView = document.getElementById('todayView');
const settingsView = document.getElementById('settingsView');
const profileBtn = document.getElementById('profileBtn');
const profileBtnContent = document.getElementById('profileBtnContent');
const profileMenu = document.getElementById('profileMenu');
const profileMenuHead = document.getElementById('profileMenuHead');
const profileMenuAvatar = document.getElementById('profileMenuAvatar');
const profileMenuName = document.getElementById('profileMenuName');
const profileMenuEmail = document.getElementById('profileMenuEmail');
const menuSignInBtn = document.getElementById('menuSignInBtn');
const menuProfileBtn = document.getElementById('menuProfileBtn');
const menuSettingsBtn = document.getElementById('menuSettingsBtn');
const menuHistoryBtn = document.getElementById('menuHistoryBtn');
const menuHistoryBadge = document.getElementById('menuHistoryBadge');
const menuCustomBtn = document.getElementById('menuCustomBtn');
const menuAboutBtn = document.getElementById('menuAboutBtn');
const menuSignOutBtn = document.getElementById('menuSignOutBtn');
const profileView = document.getElementById('profileView');
const aboutView = document.getElementById('aboutView');
const customView = document.getElementById('customView');
const profileAvatarPreview = document.getElementById('profileAvatarPreview');
const profileNameInput = document.getElementById('profileNameInput');
const profileSaveBtn = document.getElementById('profileSaveBtn');
const profilePhotoBtn = document.getElementById('profilePhotoBtn');
const profilePhotoInput = document.getElementById('profilePhotoInput');
const profilePhotoRemoveBtn = document.getElementById('profilePhotoRemoveBtn');
const setNotifs = document.getElementById('setNotifs');
const muteAllBtn = document.getElementById('muteAllBtn');
const setCountdowns = document.getElementById('setCountdowns');
const setRemind15 = document.getElementById('setRemind15');
const setMangaNotifs = document.getElementById('setMangaNotifs');
const setHistoryAnime = document.getElementById('setHistoryAnime');
const setHistoryManga = document.getElementById('setHistoryManga');
const setHistoryWebtoon = document.getElementById('setHistoryWebtoon');
const resetFollowedBtn = document.getElementById('resetFollowedBtn');
const todayListEl = document.getElementById('todayList');
const todayEmptyEl = document.getElementById('todayEmpty');
const todayTitleEl = document.getElementById('todayTitle');
const suivisCountEl = document.getElementById('suivisCount');
const suivisEmptyEl = document.getElementById('suivisEmpty');
const suivisFilteredEmptyEl = document.getElementById('suivisFilteredEmpty');
const collectionStatsEl = document.getElementById('collectionStats');
const collectionSearchInput = document.getElementById('collectionSearchInput');
const anilistImportBtn = document.getElementById('anilistImportBtn');
const anilistImportEditBtn = document.getElementById('anilistImportEditBtn');
const anilistImportForm = document.getElementById('anilistImportForm');
const anilistImportUserInput = document.getElementById('anilistImportUser');
const anilistImportGoBtn = document.getElementById('anilistImportGo');
const anilistImportStatusEl = document.getElementById('anilistImportStatus');
const collectionSearchStatusEl = document.getElementById('collectionSearchStatus');
const collectionSearchResultsEl = document.getElementById('collectionSearchResults');
const collectionListEl = document.getElementById('collectionList');
const collectionEmptyEl = document.getElementById('collectionEmpty');
const navHome = document.getElementById('navHome');
const navSuivis = document.getElementById('navSuivis');
const navCollection = document.getElementById('navCollection');
const navStats = document.getElementById('navStats');
const navManga = document.getElementById('navManga');
const mangaView = document.getElementById('mangaView');
const mangaSearchInput = document.getElementById('mangaSearchInput');
const mangaSearchStatusEl = document.getElementById('mangaSearchStatus');
const mangaSearchResultsEl = document.getElementById('mangaSearchResults');
const mangaListEl = document.getElementById('mangaList');
const mangaEmptyEl = document.getElementById('mangaEmpty');
const mangaFilteredEmptyEl = document.getElementById('mangaFilteredEmpty');
const mangaSyncBtn = document.getElementById('mangaSyncBtn');
const mangaSyncEditBtn = document.getElementById('mangaSyncEditBtn');
const mangaSyncForm = document.getElementById('mangaSyncForm');
const mangaSyncUserInput = document.getElementById('mangaSyncUser');
const mangaSyncGoBtn = document.getElementById('mangaSyncGo');
const mangaSyncStatusEl = document.getElementById('mangaSyncStatus');
const menuNewsBtn = document.getElementById('menuNewsBtn');
const menuIdentifyBtn = document.getElementById('menuIdentifyBtn');
const newsView = document.getElementById('newsView');
const historyView = document.getElementById('historyView');
const historyContentEl = document.getElementById('historyContent');
const historyEmptyEl = document.getElementById('historyEmpty');
const historyStatusEl = document.getElementById('historyStatus');
const newsContentEl = document.getElementById('newsContent');
const identifyView = document.getElementById('identifyView');
const identifyInput = document.getElementById('identifyInput');
const identifyFileNameEl = document.getElementById('identifyFileName');
const identifyPreviewEl = document.getElementById('identifyPreview');
const identifyGoBtn = document.getElementById('identifyGo');
const identifyStatusEl = document.getElementById('identifyStatus');
const identifyResultsEl = document.getElementById('identifyResults');
const topBtn = document.getElementById('topBtn');

let currentView = 'agenda'; // 'agenda' | 'today' | 'suivis' | 'collection' | 'stats' | 'settings' | 'profil' | 'custom' | 'about' | 'manga' | 'news' | 'identify' | 'history'

// --- Page gardée au rafraîchissement (v125) ---
// Vue courante + jour agenda consulté, mémorisés localement. Le jour
// n'est restauré que le même jour calendaire : le lendemain, l'agenda
// repart sur le jour actuel (mais la vue, elle, est gardée).
const NAV_STATE_KEY = 'agenda-anime-nav-state';
const NAV_VIEWS = ['agenda', 'today', 'suivis', 'collection', 'stats', 'settings', 'profil', 'custom', 'about', 'manga', 'news', 'identify', 'history'];
function localDateStamp(date) {
  const d = date || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function parseNavState(raw, todayStamp, todayDayKey) {
  let obj = null;
  try { obj = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { obj = null; }
  const view = (obj && NAV_VIEWS.includes(obj.view)) ? obj.view : 'agenda';
  const dayValid = obj && DAYS.some((d) => d.key === obj.day);
  const day = (dayValid && obj.date === todayStamp) ? obj.day : todayDayKey;
  return { view, day };
}
function readNavState() {
  let raw = null;
  try { raw = localStorage.getItem(NAV_STATE_KEY); } catch { raw = null; }
  return parseNavState(raw, localDateStamp(), DAYS[JS_DAY_TO_INDEX[new Date().getDay()]].key);
}
function saveNavState() {
  try {
    localStorage.setItem(NAV_STATE_KEY, JSON.stringify({
      view: currentView,
      day: (typeof currentDay !== 'undefined' ? currentDay : DAYS[JS_DAY_TO_INDEX[new Date().getDay()]].key),
      date: localDateStamp(),
    }));
  } catch { /* stockage indisponible */ }
}

// --- Vues Agenda / Sort aujourd'hui / Suivis ---
function showView(view, opts) {
  currentView = NAV_VIEWS.includes(view) ? view : 'agenda';
  view = currentView;
  closeProfileMenu();
  agendaView.hidden = view !== 'agenda';
  todayView.hidden = view !== 'today';
  suivisView.hidden = view !== 'suivis';
  collectionView.hidden = view !== 'collection';
  statsView.hidden = view !== 'stats';
  settingsView.hidden = view !== 'settings';
  profileView.hidden = view !== 'profil';
  customView.hidden = view !== 'custom';
  aboutView.hidden = view !== 'about';
  mangaView.hidden = view !== 'manga';
  newsView.hidden = view !== 'news';
  identifyView.hidden = view !== 'identify';
  if (historyView) historyView.hidden = view !== 'history';
  tabAgenda.classList.toggle('active', view === 'agenda');
  tabAgenda.setAttribute('aria-pressed', String(view === 'agenda'));
  tabToday.classList.toggle('active', view === 'today');
  tabToday.setAttribute('aria-pressed', String(view === 'today'));
  tabSuivis.classList.toggle('active', view === 'suivis');
  tabSuivis.setAttribute('aria-pressed', String(view === 'suivis'));
  if (profileBtn) profileBtn.classList.toggle('active', view === 'profil' || view === 'custom' || view === 'about' || view === 'history' || view === 'settings');
  navHome.classList.toggle('active', view === 'agenda');
  navSuivis.classList.toggle('active', view === 'suivis');
  if (navCollection) navCollection.classList.toggle('active', view === 'collection');
  if (navStats) navStats.classList.toggle('active', view === 'stats');
  if (navManga) navManga.classList.toggle('active', view === 'manga');
  document.querySelectorAll('[data-desktop-view]').forEach((b) => {
    const active = b.dataset.desktopView === view;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  saveNavState();
  if (view === 'today') renderToday();
  if (view === 'collection') renderCollection();
  if (view === 'stats') renderStats();
  if (view === 'manga') renderManga();
  if (view === 'news') renderNews();
  if (view === 'history') { markHistorySeen(); renderHistory(); }
  if (view === 'suivis') renderFollowedSection();
  if (view === 'settings') renderSettings();
  if (view === 'profil') renderProfile();
  if (!(opts && opts.restore)) window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- Compte à rebours ---
// Les heures de data.json sont celles affichées dans l'appli : on les
// interprète dans le fuseau du téléphone.
let weekData = { days: {} };
function episodeDate(dayKey, timeStr) {
  const today = new Date();
  const todayIdx = JS_DAY_TO_INDEX[today.getDay()];
  const dayIdx = DAYS.findIndex((d) => d.key === dayKey);
  const offset = (dayIdx - todayIdx + 7) % 7;
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  const m = /^(\d{1,2}):(\d{2})/.exec(timeStr || '');
  if (m) date.setHours(+m[1], +m[2], 0, 0);
  return date;
}
function formatDuration(ms, withSeconds) {
  if (ms <= 0) return '';
  const dayUnit = getLang() === 'en' ? ' d' : ' j';
  if (ms >= 86400000) {
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    return d + dayUnit + (h ? ' ' + h + ' h' : '');
  }
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return withSeconds
    ? h + ' h ' + String(m).padStart(2, '0') + ' min ' + String(sec).padStart(2, '0') + ' s'
    : h + ' h ' + String(m).padStart(2, '0');
  if (m > 0) return withSeconds
    ? m + ' min ' + String(sec).padStart(2, '0') + ' s'
    : m + ' min';
  return withSeconds ? sec + ' s' : sec + ' s';
}
// Date de la PROCHAINE diffusion d'un anime : si l'heure d'aujourd'hui
// est déjà passée, c'est celle de la semaine prochaine (jamais « Sorti »).
function nextAirDate(dayKey, timeStr) {
  const date = episodeDate(dayKey, timeStr);
  if (date <= new Date()) date.setDate(date.getDate() + 7);
  return date;
}
// Épisode de CETTE semaine déjà diffusé : le jour est passé, ou c'est
// aujourd'hui et l'heure est passée. (La semaine en cours va de lundi à
// dimanche, comme les données ; l'épisode de la semaine dernière ne compte
// pas.)
function episodeAiredThisWeek(dayKey, timeStr) {
  const todayIdx = JS_DAY_TO_INDEX[new Date().getDay()];
  const dayIdx = DAYS.findIndex((d) => d.key === dayKey);
  if (dayIdx < 0) return false;
  if (dayIdx < todayIdx) return true;
  if (dayIdx > todayIdx) return false;
  const m = /^(\d{1,2}):(\d{2})/.exec(timeStr || '');
  if (!m) return false;
  const now = new Date();
  return +m[1] < now.getHours() || (+m[1] === now.getHours() && +m[2] <= now.getMinutes());
}
// Date de la prochaine diffusion, pour l'affichage hybride dans Suivis :
// « Mer. 16 déc. • 16:30 » (FR) / « Wed, Dec 16 • 16:30 » (EN).
function formatNextAirDate(ms) {
  const d = new Date(ms);
  const dayIdx = JS_DAY_TO_INDEX[d.getDay()];
  const day = DAYS[dayIdx] ? (DAYS[dayIdx].short[getLang()] || DAYS[dayIdx].short.fr) : '';
  const months = DETAIL_MONTHS[getLang()] || DETAIL_MONTHS.fr;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (getLang() === 'en') return '📅 ' + day + ', ' + months[d.getMonth()] + ' ' + d.getDate() + ' • ' + hh + ':' + mm;
  return '📅 ' + day + '. ' + d.getDate() + ' ' + months[d.getMonth()] + ' • ' + hh + ':' + mm;
}
function refreshCountdowns() {
  document.querySelectorAll('[data-target]').forEach((el) => {
    const diff = +el.dataset.target - Date.now();
    if (diff > 0) {
      // Hybride dans Suivis (data-hybrid) : compte à rebours quand c'est
      // proche (moins de 24 h), date de la prochaine diffusion sinon.
      if (el.hasAttribute('data-hybrid') && diff >= 86400000) {
        el.textContent = formatNextAirDate(+el.dataset.target);
      } else {
        // Compte à rebours court (« ⏳ 2 h 37 ») dans « Aujourd'hui » où la
        // place est comptée ; « Dans … » ailleurs.
        el.textContent = el.hasAttribute('data-short')
          ? '⏳ ' + formatDuration(diff, false)
          : t('countdownIn', { dur: formatDuration(diff, false) });
      }
      el.classList.remove('done');
    } else {
      el.textContent = t('countdownAired');
      el.classList.add('done');
    }
  });
}
setInterval(refreshCountdowns, 1000);
refreshCountdowns();

// --- Onglet « Aujourd'hui » : les sorties du jour, triées par heure,
// avec l'heure à côté du titre. ---
function timeMinutes(a) {
  const t = a.broadcast && a.broadcast.time ? a.broadcast.time : '';
  const m = /^(\d{1,2}):(\d{2})/.exec(t);
  return m ? (+m[1]) * 60 + (+m[2]) : 24 * 60;
}
async function renderToday() {
  if (!todayListEl) return;
  const today = todayKey();
  const found = DAYS.find((d) => d.key === today);
  if (todayTitleEl) todayTitleEl.textContent = t('todayWord') + (found ? ' · ' + dayFull(today) : '');
  const dataJson = (weekData && weekData.days && Object.keys(weekData.days).length)
    ? weekData // semaine déjà chargée par loadDay (AniList si data.json périmé)
    : await fetchDataJson();
  const localItems = Array.isArray(dataJson.days[today]) ? dataJson.days[today] : [];
  const items = mergeItems(localItems, manualItemsForDay(today))
    .slice()
    .sort((a, b) => timeMinutes(a) - timeMinutes(b));
  todayListEl.innerHTML = '';
  if (todayEmptyEl) todayEmptyEl.hidden = items.length > 0;
  items.forEach((a) => {
    const title = a.title_english || a.title || t('untitled');
    const shown = shownTitle(a.title, title);
    const time = a.broadcast && a.broadcast.time ? a.broadcast.time : '—';
    const following = isFollowedItem(a);
    const li = document.createElement('li');
    li.className = 'today-row';
    // Mini-affiche à côté de l'heure ; repli dégradé + initiale si pas d'image.
    const img = a.images && a.images.jpg ? a.images.jpg.image_url : '';
    const firstLetter = String(shown.main).trim().charAt(0).toUpperCase() || 'A';
    const thumbStyle = 'width:32px;height:42px;object-fit:cover;border-radius:6px;flex-shrink:0;';
    const thumb = img
      ? '<img class="today-thumb" style="' + thumbStyle + '" src="' + esc(img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' +
        '<div class="today-thumb today-thumb-fallback" style="' + thumbStyle + 'display:none" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>'
      : '<div class="today-thumb today-thumb-fallback" style="' + thumbStyle + '" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
    li.innerHTML =
      '<span class="today-time">' + esc(time) + '</span>' +
      thumb +
      '<span class="today-title" title="' + esc(shown.tip) + '">' + esc(shown.main) + '</span>' +
      '<span class="today-ep">' + (a.episodes ? epShort(a.episodes) : '') + '</span>' +
      (time !== '—' ? '<span class="today-countdown" data-short data-target="' + episodeDate(today, time).getTime() + '">⏳…</span>' : '') +
      '<button class="follow-btn' + (following ? ' following' : '') + '" type="button" aria-label="' + t('followAria') + '">' +
        (following ? '★' : '☆') +
      '</button>';
    li.querySelector('.follow-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFollow(a, today);
    });
    // Taper sur la ligne ouvre la fiche de l'anime.
    li.addEventListener('click', () => openDetail(a, today));
    todayListEl.appendChild(li);
  });
}

// --- Notifications par anime (couper la notif pour un anime précis) ---
const MUTED_NOTIFS_KEY = 'agenda-anime-muted-notifs';
function getMutedNotifs() {
  try {
    const raw = localStorage.getItem(MUTED_NOTIFS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
function isNotifMuted(id) { return getMutedNotifs().includes(String(id)); }
function setNotifMuted(id, muted) {
  const key = String(id);
  const arr = getMutedNotifs().filter((x) => x !== key);
  if (muted) arr.push(key);
  try { localStorage.setItem(MUTED_NOTIFS_KEY, JSON.stringify(arr)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
  renderFollowedSection();
}
// --- Marquer un épisode comme vu (v89) ---
// L'état « vu » est attaché à l'épisode précis de la semaine, pas à
// l'anime : clé = identifiant du suivi + numéro de l'épisode de la
// semaine + date/heure de diffusion de CETTE semaine (lundi-dimanche).
// Quand la semaine suivante arrive (nouvelle date, nouvel épisode), la
// clé change toute seule : la carte n'est plus marquée vue.
const SEEN_EPISODES_KEY = 'agenda-anime-seen-episodes';
function getSeenEpisodes() {
  try {
    const raw = localStorage.getItem(SEEN_EPISODES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
// Date/heure de diffusion de l'épisode de CETTE semaine (lundi-dimanche),
// stable du lundi au dimanche : c'est elle qui fait expirer la marque « vu »
// à l'épisode suivant (contrairement à episodeDate, qui donne la PROCHAINE
// diffusion et basculerait dès le lendemain de la sortie).
function thisWeekAirMs(dayKey, timeStr) {
  const dayIdx = DAYS.findIndex((d) => d.key === dayKey);
  if (dayIdx < 0) return 0;
  const today = new Date();
  const todayIdx = JS_DAY_TO_INDEX[today.getDay()];
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - todayIdx);
  const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIdx);
  const m = /^(\d{1,2}):(\d{2})/.exec(timeStr || '');
  if (m) date.setHours(+m[1], +m[2], 0, 0);
  return date.getTime();
}
function seenKeyFor(id, info, airTime, weekEp) {
  const ep = (weekEp != null && weekEp !== '') ? weekEp : '?';
  const airMs = (info && info.day && airTime) ? thisWeekAirMs(info.day, airTime) : 0;
  return String(id) + '|ep' + String(ep) + '|' + airMs;
}
function isEpisodeSeen(key) { return getSeenEpisodes().includes(String(key)); }
function setEpisodeSeen(key, seen) {
  const k = String(key);
  // On ne garde que les marques récentes (moins de 4 semaines) : les
  // anciennes clés ne serviront plus jamais, la semaine ayant changé.
  const cutoff = Date.now() - 28 * 86400000;
  const arr = getSeenEpisodes().filter((x) => {
    if (x === k) return false;
    const parts = x.split('|');
    const ms = parts.length === 3 ? Number(parts[2]) : 0;
    return !ms || ms >= cutoff;
  });
  if (seen) arr.push(k);
  try { localStorage.setItem(SEEN_EPISODES_KEY, JSON.stringify(arr)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
  renderFollowedSection();
}
// --- Dernier épisode vu par suivi (v90) ---
// Quand on marque l'épisode de la semaine comme vu, on retient aussi son
// numéro : la carte affiche « Vu jusqu'à l'ép. X », et ça reste affiché
// même quand la semaine suivante arrive (contrairement à la marque « vu »
// de la semaine, qui expire). On n'avance que vers l'avant : marquer un
// épisode plus ancien ne fait pas reculer le compteur.
const LAST_SEEN_KEY = 'agenda-anime-last-seen';
function getLastSeen() {
  try {
    const raw = localStorage.getItem(LAST_SEEN_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch { return {}; }
}
function lastSeenEp(id) {
  const n = getLastSeen()[String(id)];
  return (typeof n === 'number' && n > 0) ? n : null;
}
function setLastSeen(id, ep) {
  const map = getLastSeen();
  const prev = map[String(id)];
  if (typeof prev === 'number' && prev >= ep) return;
  map[String(id)] = ep;
  try { localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(map)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
function clearLastSeen(id) {
  const map = getLastSeen();
  if (!(String(id) in map)) return;
  delete map[String(id)];
  try { localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(map)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
// Recalcule « Vu jusqu'à l'ép. X » depuis la carte des épisodes vus
// (v93) : la ligne reflète le plus grand épisode vu de la saison en cours,
// et disparaît quand on décoche tout (avant, elle ne faisait qu'avancer
// et ne pouvait plus s'effacer).
function recomputeLastSeen(id, prog, showKey) {
  const seenList = watchedEps(showKey, prog.currentSeason).filter((x) => x > 0);
  if (!seenList.length) { clearLastSeen(id); return; }
  const maxRel = Math.max.apply(null, seenList);
  const n = appEpNumber(prog, prog.currentSeason, maxRel);
  const map = getLastSeen();
  map[String(id)] = n;
  try { localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(map)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}

// --- Épisodes vus par saison (v92) ---
// Clé = slug du titre nettoyé (même clé que tmdb.json et plex.json),
// valeur = { saison: [n° d'épisodes vus] }. Les numéros sont ceux de
// l'appli (ceux des cartes) pour la saison en cours, et ceux de TMDB
// pour les saisons passées quand le découpage est fiable. Une saison
// sans liste d'épisodes se marque d'un bloc avec l'épisode 0 (jamais
// affiché comme un épisode).
const WATCHED_KEY = 'agenda-anime-watched';
function getWatched() {
  try {
    const raw = localStorage.getItem(WATCHED_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch { return {}; }
}
// Clé des marques et des entrées de collection : le titre de base (sans
// « S2 », « Season 2 », « II »…), comme l'import AniList depuis la v107
// (v109). Avant, une fiche ouverte depuis l'agenda (« Tokyo Revengers
// S4 ») créait des marques sous la clé suffixée, et la boucle « Vu
// jusqu'à » de migrateWatchedToCollection recréait l'entrée supprimée
// par la migration à chaque affichage — d'où la carte « Tokyo Revengers
// S4 » survivante et la marque comptée deux fois.
function showKeyFor(anime) {
  const title = (anime && (anime.title_english || anime.title)) || '';
  const arc = arcAliasFor(title);
  return arc ? arc.base : dupKeyFor(title);
}
const ANILIST_IMPORT_QUERY = 'query ($name: String) { MediaListCollection(userName: $name, type: ANIME, status_in: [CURRENT, COMPLETED, PAUSED]) { lists { entries { progress status media { id title { romaji english native } coverImage { large } episodes format genres tags { name } } } } } }';
// Décrit ce que l'import AniList ferait d'une entrée, sans rien écrire :
// la clé de collection, les infos de l'entrée, et les épisodes à cocher
// (numéros relatifs à leur saison). Les films et les entrées sans média
// sont ignorés (null). Les manga et webtoons n'arrivent jamais ici : la
// requête AniList demande type: ANIME uniquement (v103).
function buildAnilistImport(entry, seasonsFor) {
  const m = entry && entry.media;
  if (!m || m.format === 'MOVIE') return null;
  // Titre romaji d'abord (comme les données de la semaine, les suivis et
  // tmdb.json) : le titre anglais perd le marqueur de saison (« Season 2 »
  // est retiré par cleanTitleForSearch) et changerait la clé de collection.
  const title = (m.title && (m.title.romaji || m.title.english)) || '';
  if (!title) return null;
  const arc = arcAliasFor(title);
  const slug = arc ? arc.base : dupKeyFor(title);
  if (!slug) return null;
  const totalEps = m.episodes != null ? Number(m.episodes) : null;
  let p = Number(entry.progress) || 0;
  if (p <= 0 && entry.status === 'COMPLETED' && totalEps) p = totalEps;
  if (totalEps) p = Math.min(p, totalEps);
  const seasons = (typeof seasonsFor === 'function' ? seasonsFor(title) : null) || (totalEps ? [{ n: 1, eps: totalEps }] : [{ n: 1, eps: null }]);
  const marker = parseSeasonFromTitle(title);
  const marks = [];
  if (p > 0) {
    if (marker != null) {
      // L'entrée AniList est une saison précise : sa progression compte
      // dans cette saison-là.
      marks.push({ season: marker, eps: Array.from({ length: p }, (_, i) => i + 1) });
    } else {
      // Pas de marqueur : la progression se répartit sur les saisons,
      // dans l'ordre (S1 puis S2…).
      let left = p;
      const sorted = seasons.slice().sort((a, b) => a.n - b.n);
      for (const s of sorted) {
        if (left <= 0) break;
        if (s.eps == null) { marks.push({ season: s.n, eps: Array.from({ length: left }, (_, i) => i + 1) }); left = 0; break; }
        const take = Math.min(left, s.eps);
        if (take > 0) marks.push({ season: s.n, eps: Array.from({ length: take }, (_, i) => i + 1) });
        left -= take;
      }
    }
  }
  return {
    slug,
    marker,
    title: arc ? arc.baseTitle : baseTitleFor(title),
    cover: (m.coverImage && m.coverImage.large) || '',
    anilistId: m.id || null,
    totalEps,
    seasons: (typeof seasonsFor === 'function' ? seasonsFor(title) : null) || null,
    genres: Array.isArray(m.genres) ? m.genres.filter((g) => typeof g === 'string' && g) : [],
    tags: Array.isArray(m.tags) ? m.tags.map((tg) => tg && tg.name).filter((n) => typeof n === 'string' && n) : [],
    marks,
  };
}
// Plusieurs entrées AniList peuvent partager la même clé (ex. S1/S2/S3
// d'une même série) : on accumule leurs nombres d'épisodes par saison,
// pour que le total de la carte soit la somme des saisons (v104). Sans
// ça, « Tate no Yuusha » affichait « 50 vus / 12 épisodes ».
function mergeAnilistSeasons(acc, slug, marker, totalEps) {
  if (totalEps == null) return acc;
  const m = acc[slug] || (acc[slug] = {});
  const sNo = marker != null ? marker : 1;
  m[sNo] = Math.max(m[sNo] || 0, totalEps);
  return acc;
}
function finalizeAnilistSeasons(acc, slug) {
  const m = acc[slug];
  if (!m) return null;
  const seasons = Object.keys(m).map((n) => ({ n: Number(n), eps: m[n] })).sort((a, b) => a.n - b.n);
  if (seasons.length < 2) return { seasons: null, total: seasons[0].eps };
  return { seasons, total: seasons.reduce((a, x) => a + x.eps, 0) };
}
// Choix du découpage de saisons (v125) : un découpage détaillé connu
// (entrée de collection, ex. AniList 28 + 10) passe avant la saison
// cumulative unique de TMDB (38 d'un bloc), qui masquait les marques de
// la saison 2 dans la fiche (Frieren : carte « 12 vus », fiche
// « Saison 1 — 2/38 vus »). À découpages détaillés des deux côtés, TMDB
// reste la référence sauf si l'entrée connaît plus d'épisodes.
function chooseSeasonList(tmdbSeasons, entrySeasons) {
  const valid = (l) => (Array.isArray(l) && l.length && l.every((x) => x && x.n >= 1 && x.eps > 0)) ? l : null;
  const tmdb = valid(tmdbSeasons);
  const entry = valid(entrySeasons);
  if (!entry) return tmdb;
  if (!tmdb) return entry;
  const sum = (l) => l.reduce((a, x) => a + x.eps, 0);
  if (entry.length > 1 && (tmdb.length === 1 || sum(entry) >= sum(tmdb))) return entry;
  return tmdb;
}
// Lecture de la liste AniList, avec une nouvelle tentative (45 s max par
// essai) : sur téléphone, la première requête peut échouer (réseau,
// limite de débit) alors que la liste est bien publique (v104).
async function fetchAnilistImportList(name) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(ANILIST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ query: ANILIST_IMPORT_QUERY, variables: { name } }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('http ' + res.status);
      return await res.json();
    } catch (e) {
      if (attempt === 3) return null;
      await new Promise((r) => setTimeout(r, attempt === 1 ? 2000 : 5000));
    } finally { clearTimeout(timer); }
  }
  return null;
}
// Importe la liste AniList (anime seulement) dans la collection : les
// entrées manquantes sont créées, la progression est ajoutée (jamais
// retirée), un seul enregistrement à la fin. Les anime retirés de la
// collection à la main ne reviennent pas tout seuls.
async function importAnilistList(userName) {
  const name = String(userName || '').trim();
  if (!name) return { ok: false, error: 'empty' };
  const json = await fetchAnilistImportList(name);
  if (!json) return { ok: false, error: 'network' };
  const lists = (json && json.data && json.data.MediaListCollection && json.data.MediaListCollection.lists) || null;
  if (!lists) return { ok: false, error: 'not-found' };
  const entries = lists.flatMap((l) => l.entries || []);
  const removed = new Set(getRemovedCollection());
  const coll = getCollection();
  const watched = getWatched();
  const seasonsAcc = {};
  let added = 0, updated = 0, skipped = 0;
  for (const e of entries) {
    const item = buildAnilistImport(e, tmdbSeasonsFor);
    if (!item) continue;
    if (removed.has(item.slug)) { skipped++; continue; }
    // Saisons cumulées (v104, élargi v125) : toujours accumulées, pour
    // garder le découpage AniList détaillé même quand TMDB regroupe la
    // série en une saison cumulative. L'application ci-dessous ne
    // remplace un découpage détaillé existant que si le nouveau connaît
    // au moins autant d'épisodes.
    mergeAnilistSeasons(seasonsAcc, item.slug, item.marker, item.totalEps);
    const existing = coll[item.slug];
    let entryUpdated = false;
    if (!existing) {
      coll[item.slug] = {
        title: item.title,
        cover: item.cover,
        malId: item.anilistId != null ? 'anilist-' + item.anilistId : null,
        totalEps: item.totalEps,
        anilistId: item.anilistId,
        tmdbId: (bakedTmdbMap && bakedTmdbMap[item.slug] && bakedTmdbMap[item.slug].tmdb_id) || null,
        seasons: item.seasons,
        genres: item.genres || [],
        tags: item.tags || [],
      };
      added++;
    } else {
      if (!existing.cover && item.cover) { existing.cover = item.cover; entryUpdated = true; }
      if (existing.totalEps == null && item.totalEps != null) { existing.totalEps = item.totalEps; entryUpdated = true; }
      if (!existing.anilistId && item.anilistId != null) { existing.anilistId = item.anilistId; }
      // Genres et tags pour les stats (v112) : on complète quand l'entrée
      // n'en a pas encore (anciennes importations).
      if ((!Array.isArray(existing.genres) || !existing.genres.length) && item.genres && item.genres.length) { existing.genres = item.genres; entryUpdated = true; }
      if ((!Array.isArray(existing.tags) || !existing.tags.length) && item.tags && item.tags.length) { existing.tags = item.tags; entryUpdated = true; }
    }
    // Progression : on ne fait qu'ajouter (jamais retirer).
    for (const mk of item.marks) {
      const k = item.slug, sKey = String(mk.season);
      const cur = (watched[k] && Array.isArray(watched[k][sKey])) ? watched[k][sKey] : [];
      const merged = Array.from(new Set([...cur, ...mk.eps])).sort((a, b) => a - b);
      if (merged.length !== cur.length) {
        if (!watched[k]) watched[k] = {};
        watched[k][sKey] = merged;
        entryUpdated = true;
      }
    }
    if (entryUpdated && existing) updated++;
  }
  // On applique les saisons cumulées aux entrées concernées. Pour une
  // seule saison, on garde le plus grand nombre d'épisodes vu (deux
  // entrées AniList peuvent porter le même titre, l'une à 13, l'autre
  // à 12 — sinon la carte affiche « 13 vus / 12 épisodes »).
  for (const slug of Object.keys(seasonsAcc)) {
    const fin = finalizeAnilistSeasons(seasonsAcc, slug);
    if (fin && coll[slug]) {
      const cur = coll[slug].seasons;
      const curTotal = Array.isArray(cur) ? cur.reduce((a, x) => a + (x.eps || 0), 0) : 0;
      if (fin.seasons && (!Array.isArray(cur) || cur.length < 2 || fin.total >= curTotal)) {
        coll[slug].seasons = fin.seasons;
        coll[slug].totalEps = Math.max(coll[slug].totalEps || 0, fin.total);
      } else if (!coll[slug].seasons && fin.total != null) { coll[slug].totalEps = Math.max(coll[slug].totalEps || 0, fin.total); }
    }
  }
  saveCollection(coll);
  try { localStorage.setItem(WATCHED_KEY, JSON.stringify(watched)); } catch { /* stockage indisponible */ }
  setAnilistUser(name);
  scheduleCloudSave();
  return { ok: true, added, updated, skipped, total: entries.length, collectionSize: Object.keys(coll).length };
}
function refreshAnilistImportBtn() {
  if (!anilistImportBtn) return;
  const saved = getAnilistUser();
  anilistImportBtn.textContent = saved ? t('anilistImportAgain') : t('anilistImportBtn');
  if (anilistImportEditBtn) anilistImportEditBtn.hidden = !saved;
}
async function runAnilistImport(name) {
  if (anilistImportStatusEl) { anilistImportStatusEl.hidden = false; anilistImportStatusEl.textContent = t('anilistImporting'); }
  if (anilistImportBtn) anilistImportBtn.disabled = true;
  if (anilistImportGoBtn) anilistImportGoBtn.disabled = true;
  const r = await importAnilistList(name);
  if (anilistImportBtn) anilistImportBtn.disabled = false;
  if (anilistImportGoBtn) anilistImportGoBtn.disabled = false;
  if (!r.ok) {
    if (anilistImportStatusEl) anilistImportStatusEl.textContent = r.error === 'not-found' ? t('anilistImportNotFound') : t('anilistImportError');
    return;
  }
  if (r.total === 0) {
    if (anilistImportStatusEl) anilistImportStatusEl.textContent = t('anilistImportEmpty');
    return;
  }
  if (anilistImportForm) anilistImportForm.hidden = true;
  if (anilistImportStatusEl) anilistImportStatusEl.textContent = '✅ ' + t('anilistImportDone') + ' : ' + (r.collectionSize != null ? r.collectionSize : (r.added + r.updated)) + ' ' + t('collectionStatsAnime') + ' (' + r.added + ' ' + t('anilistImportNew') + ', ' + r.updated + ' ' + t('anilistImportUpdated') + (r.skipped ? ', ' + r.skipped + ' ' + t('anilistImportSkipped') : '') + ')';
  refreshAnilistImportBtn();
  renderCollection();
}
function bindAnilistImport() {
  if (anilistImportBtn) anilistImportBtn.addEventListener('click', () => {
    const saved = getAnilistUser();
    if (saved) { runAnilistImport(saved); return; }
    if (anilistImportForm) anilistImportForm.hidden = false;
    if (anilistImportUserInput) anilistImportUserInput.focus();
  });
  if (anilistImportGoBtn) anilistImportGoBtn.addEventListener('click', () => {
    const name = (anilistImportUserInput && anilistImportUserInput.value.trim()) || '';
    if (!name) return;
    runAnilistImport(name);
  });
  if (anilistImportUserInput) anilistImportUserInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const name = anilistImportUserInput.value.trim();
      if (name) runAnilistImport(name);
    }
  });
  if (anilistImportEditBtn) anilistImportEditBtn.addEventListener('click', () => {
    if (anilistImportForm) anilistImportForm.hidden = false;
    if (anilistImportUserInput) { anilistImportUserInput.value = getAnilistUser(); anilistImportUserInput.focus(); }
  });
}
function watchedEps(showKey, season) {
  const m = getWatched()[String(showKey)];
  const arr = (m && Array.isArray(m[String(season)])) ? m[String(season)] : [];
  return arr.filter((n) => typeof n === 'number');
}
function isEpWatched(showKey, season, ep) { return watchedEps(showKey, season).includes(ep); }
function setEpWatched(showKey, season, ep, watched) {
  const map = getWatched();
  const k = String(showKey);
  const sKey = String(season);
  let arr = watchedEps(k, season).filter((n) => n !== ep);
  if (watched) arr.push(ep);
  arr.sort((a, b) => a - b);
  if (!map[k]) map[k] = {};
  if (arr.length) map[k][sKey] = arr; else delete map[k][sKey];
  if (!Object.keys(map[k]).length) delete map[k];
  try { localStorage.setItem(WATCHED_KEY, JSON.stringify(map)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
function setSeasonWatched(showKey, season, count, watched) {
  const map = getWatched();
  const k = String(showKey);
  const sKey = String(season);
  if (!map[k]) map[k] = {};
  if (watched && count != null) {
    const arr = [];
    for (let i = 1; i <= count; i++) arr.push(i);
    map[k][sKey] = arr;
  } else if (watched) {
    map[k][sKey] = [0];
  } else {
    delete map[k][sKey];
  }
  if (map[k] && !Object.keys(map[k]).length) delete map[k];
  try { localStorage.setItem(WATCHED_KEY, JSON.stringify(map)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
function isSeasonWatched(showKey, season, count) {
  const arr = watchedEps(showKey, season);
  if (count != null) return count > 0 && arr.filter((n) => n > 0).length >= count;
  return arr.includes(0);
}

// --- Ma collection (v95) ---
// Les anime vus, avec leurs saisons et leurs épisodes, et les statistiques.
// Clé = slug du titre nettoyé (même clé que tmdb.json, plex.json et la
// carte des épisodes vus). Un anime entre dans la collection quand on
// marque un épisode comme vu, ou quand on l'ajoute avec la recherche.
const COLLECTION_KEY = 'agenda-anime-collection';
const COLLECTION_REMOVED_KEY = 'agenda-anime-collection-removed';
function getCollection() {
  try {
    const raw = localStorage.getItem(COLLECTION_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch { return {}; }
}
function saveCollection(map) {
  try { localStorage.setItem(COLLECTION_KEY, JSON.stringify(map)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
function getRemovedCollection() {
  try {
    const raw = localStorage.getItem(COLLECTION_REMOVED_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function saveRemovedCollection(arr) {
  try { localStorage.setItem(COLLECTION_REMOVED_KEY, JSON.stringify(arr)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
// Ajoute un anime à la collection s'il n'y est pas déjà (sans rien
// écraser). anime = fiche de l'appli (titre, affiche, mal_id, épisodes).
// Les genres et tags (AniList) sont conservés quand ils sont présents
// (v112, pour les stats) ; sinon la fiche « Stats » les récupère ensuite.
function normalizeGenreList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((g) => (typeof g === 'string' ? g : (g && g.name) || '')).filter((g) => typeof g === 'string' && g);
}
function ensureCollectionEntry(anime) {
  const slug = showKeyFor(anime);
  if (!slug) return null;
  const map = getCollection();
  const genres = normalizeGenreList(anime && anime.genres);
  const tags = normalizeGenreList(anime && anime.tags);
  if (map[slug]) {
    // L'entrée existe déjà : on complète juste les genres/tags manquants.
    const ex = map[slug];
    let filled = false;
    if ((!Array.isArray(ex.genres) || !ex.genres.length) && genres.length) { ex.genres = genres; filled = true; }
    if ((!Array.isArray(ex.tags) || !ex.tags.length) && tags.length) { ex.tags = tags; filled = true; }
    if (filled) saveCollection(map);
    return ex;
  }
  const title = anime.title_english || anime.title;
  const baked = bakedTmdbMap && bakedTmdbMap[slug];
  const malId = String(anime.mal_id || '');
  map[slug] = {
    title,
    cover: (anime.images && anime.images.jpg && anime.images.jpg.image_url) || '',
    malId: anime.mal_id || null,
    totalEps: anime.episodes != null ? Number(anime.episodes) : null,
    anilistId: malId.startsWith('anilist-') ? Number(malId.slice(8)) : null,
    tmdbId: (baked && baked.tmdb_id) || null,
    seasons: tmdbSeasonsFor(title) || null,
    genres,
    tags,
  };
  saveCollection(map);
  return map[slug];
}
function removeCollectionEntry(slug) {
  const map = getCollection();
  if (map[slug]) { delete map[slug]; saveCollection(map); }
  const removed = getRemovedCollection();
  if (!removed.includes(slug)) { removed.push(slug); saveRemovedCollection(removed); }
}
// Anime déjà vus (carte des épisodes) sans entrée : on les ajoute à la
// collection à partir des meilleures infos disponibles (tmdb.json pour le
// titre et les saisons, la semaine en cours ou les suivis pour l'affiche).
// Migration v106/v107 : les titres « 2nd Season », « Season 2 », « S2 »,
// « II »… (romaji AniList) avaient leur propre clé au lieu de la clé de
// base — la fiche de la saison 2 n'affichait donc que la saison 1, et
// une même série pouvait avoir deux cartes. On regroupe : les marques de
// la saison 1 de l'ancienne clé vont dans la saison N de la clé de base,
// et l'entrée de collection est fusionnée (saisons + total). Les titres
// d'entrée qui gardent un suffixe de saison sont nettoyés. Idempotente.
function seasonSuffixInfo(slug) {
  let m = /-(\d+)(?:st|nd|rd|th)-season$/.exec(slug);
  if (m) return { base: slug.slice(0, m.index), n: parseInt(m[1], 10) };
  m = /-season-(\d+)$/.exec(slug);
  if (m) return { base: slug.slice(0, m.index), n: parseInt(m[1], 10) };
  m = /-s(\d+)$/.exec(slug);
  if (m) return { base: slug.slice(0, m.index), n: parseInt(m[1], 10) };
  m = /-(ii|iii|iv)$/.exec(slug);
  if (m) return { base: slug.slice(0, m.index), n: { ii: 2, iii: 3, iv: 4 }[m[1]] };
  return null;
}
// Fusion de deux découpages de saisons d'une même série : union par
// saison, sauf quand l'un des deux est une seule saison cumulative
// (ex. Tokyo Revengers 63 ép. en une saison chez TMDB) — on ne la
// compte pas deux fois avec une saison plus tardive, et on préfère le
// découpage détaillé quand il existe (v108).
function mergeSeasonLists(baseSeasons, oldSeasons) {
  const sum = (l) => l.reduce((a, x) => a + (x.eps || 0), 0);
  const base = Array.isArray(baseSeasons) ? baseSeasons.slice() : [];
  const old = Array.isArray(oldSeasons) ? oldSeasons.slice() : [];
  if (old.length > 1 && base.length === 1 && (base[0].eps || 0) >= sum(old)) return old.sort((a, b) => a.n - b.n);
  if (base.length === 1 && (base[0].eps || 0) >= 40 && old.some((x) => x.n > base[0].n)) return base;
  if (old.length === 1 && (old[0].eps || 0) >= 40 && base.some((x) => x.n > old[0].n)) return base;
  const out = base.slice();
  for (const s of old) {
    const ex = out.find((x) => x.n === s.n);
    if (ex) ex.eps = Math.max(ex.eps || 0, s.eps || 0);
    else out.push({ n: s.n, eps: s.eps });
  }
  return out.sort((a, b) => a.n - b.n);
}
function migrateOrdinalSeasonKeys() {
  const watched = getWatched();
  const coll = getCollection();
  let changed = false;
  for (const oldKey of Object.keys(watched)) {
    const info = seasonSuffixInfo(oldKey);
    if (!info || !info.base || info.n < 1) continue;
    const { base, n } = info;
    if (!watched[base]) watched[base] = {};
    for (const [s, arr] of Object.entries(watched[oldKey])) {
      const target = String(s === '1' ? n : Number(s));
      const cur = Array.isArray(watched[base][target]) ? watched[base][target] : [];
      const merged = Array.from(new Set([...cur, ...(Array.isArray(arr) ? arr : [])])).sort((a, b) => a - b);
      if (merged.length !== cur.length) { watched[base][target] = merged; changed = true; }
    }
    delete watched[oldKey];
    changed = true;
  }
  for (const oldSlug of Object.keys(coll)) {
    const info = seasonSuffixInfo(oldSlug);
    if (!info || !info.base || info.n < 1) continue;
    const { base, n } = info;
    const oldEntry = coll[oldSlug];
    const baseEntry = coll[base];
    if (baseEntry) {
      const oldSeasons = Array.isArray(oldEntry.seasons) ? oldEntry.seasons : (oldEntry.totalEps != null ? [{ n: 1, eps: oldEntry.totalEps }] : []);
      // Une seule saison « 1 » = la saison N elle-même ; plusieurs
      // saisons = déjà le découpage de la série, on les prend telles quelles.
      const singleSeason = oldSeasons.length === 1 && oldSeasons[0].n === 1;
      const remapped = oldSeasons.map((s) => ({ n: singleSeason ? n : s.n, eps: s.eps }));
      const baseSeasons = Array.isArray(baseEntry.seasons) ? baseEntry.seasons.slice() : (baseEntry.totalEps != null ? [{ n: 1, eps: baseEntry.totalEps }] : []);
      const mergedSeasons = mergeSeasonLists(baseSeasons, remapped);
      baseEntry.seasons = mergedSeasons;
      baseEntry.totalEps = mergedSeasons.reduce((a, x) => a + (x.eps || 0), 0);
      if (!baseEntry.cover && oldEntry.cover) baseEntry.cover = oldEntry.cover;
      if (!baseEntry.anilistId && oldEntry.anilistId) baseEntry.anilistId = oldEntry.anilistId;
      delete coll[oldSlug];
      changed = true;
    } else {
      // Pas d'entrée de base : on renomme (les saisons sont déjà celles
      // de la série si l'entrée les connaît, sinon la saison N seule).
      if (!Array.isArray(oldEntry.seasons) || !oldEntry.seasons.length) oldEntry.seasons = [{ n, eps: oldEntry.totalEps != null ? oldEntry.totalEps : null }];
      oldEntry.title = baseTitleFor(oldEntry.title || '');
      coll[base] = oldEntry;
      delete coll[oldSlug];
      changed = true;
    }
  }
  // Titres d'entrée : « Hanma Baki Season 2 » devient « Hanma Baki »
  // quand la clé est déjà celle de la série.
  for (const slug of Object.keys(coll)) {
    const entry = coll[slug];
    if (!entry || typeof entry.title !== 'string') continue;
    const base = baseTitleFor(entry.title);
    if (base && base !== entry.title && slugify(base) === slug) { entry.title = base; changed = true; }
  }
  if (changed) {
    try { localStorage.setItem(WATCHED_KEY, JSON.stringify(watched)); } catch { /* stockage indisponible */ }
    saveCollection(coll);
    scheduleCloudSave();
  }
}
// Regroupement des arcs AniList sous leur série (v110) : les entrées
// « Tokyo Revengers: Seiya Kessen-hen » (saison 2) et « Tenjiku-hen »
// (saison 3) sont fusionnées dans « Tokyo Revengers ». Leurs marques,
// stockées en saison 1 (l'import ne connaissait pas le n° de saison),
// sont déplacées dans leur saison ; les marques cumulatives de la
// saison 4 (ex. ép. 61 stocké tel quel) sont converties en n° relatif
// grâce au découpage détaillé de tmdb.json (S1 24 + S2 13 + S3 13 = 50,
// donc ép. 61 -> ép. 11 de la saison 4). Idempotente : sans entrée
// d'arc, ne fait rien (la conversion ne retouche pas une marque déjà
// relative).
function migrateSeriesArcs() {
  const watched = getWatched();
  const coll = getCollection();
  let changed = false;
  for (const [arcSlug, arc] of Object.entries(SERIES_ARC_ALIASES)) {
    const baseEntry = coll[arc.base];
    const arcEntry = coll[arcSlug];
    if (arcEntry) {
      if (!baseEntry) {
        // Pas d'entrée de base : l'arc devient l'entrée de base.
        arcEntry.title = arc.baseTitle;
        coll[arc.base] = arcEntry;
        delete coll[arcSlug];
        changed = true;
      } else {
        // Fusion des saisons : le découpage détaillé est préféré.
        const detailed = tmdbSeasonsFor(baseEntry.title);
        if (detailed && detailed.length > 1) {
          baseEntry.seasons = detailed;
          baseEntry.totalEps = detailed.reduce((a, x) => a + (x.eps || 0), 0);
        }
        delete coll[arcSlug];
        changed = true;
      }
    }
    // Marques de l'arc (saison 1) -> saison de l'arc sous la clé de base.
    const arcMarks = watched[arcSlug];
    if (arcMarks) {
      const baseMarks = watched[arc.base] || (watched[arc.base] = {});
      for (const [sNo, eps] of Object.entries(arcMarks)) {
        const target = (Number(sNo) === 1) ? arc.season : Number(sNo);
        const cur = baseMarks[target] || (baseMarks[target] = []);
        for (const ep of eps || []) {
          if (typeof ep === 'number' && ep > 0 && !cur.includes(ep)) cur.push(ep);
        }
        if (cur.length) cur.sort((a, b) => a - b);
      }
      delete watched[arcSlug];
      changed = true;
    }
  }
  // Conversion des marques cumulatives de la saison 4 de Tokyo
  // Revengers (ép. 61 = 11e de la saison 4) en n° relatif.
  const tr = coll['tokyo-revengers'];
  const trSeasons = tr && tmdbSeasonsFor(tr.title);
  if (tr && trSeasons && trSeasons.length > 1) {
    const s4 = trSeasons.find((x) => x.n === 4);
    const offset = trSeasons.filter((x) => x.n < 4).reduce((a, x) => a + (x.eps || 0), 0);
    const marks = watched['tokyo-revengers'];
    if (s4 && s4.eps != null && marks && Array.isArray(marks[4])) {
      const fixed = marks[4].map((ep) => (typeof ep === 'number' && ep > s4.eps ? ep - offset : ep));
      if (JSON.stringify(fixed) !== JSON.stringify(marks[4])) {
        marks[4] = Array.from(new Set(fixed)).filter((n) => typeof n === 'number' && n > 0).sort((a, b) => a - b);
        changed = true;
      }
    }
  }
  if (changed) {
    // Comme migrateOrdinalSeasonKeys : getWatched() relit le stockage
    // à chaque appel, donc les marques déplacées ci-dessus seraient
    // perdues sans cette écriture (v111 — c'est ce qui faisait
    // ressusciter les cartes d'arcs sous forme de slugs en v110).
    try { localStorage.setItem(WATCHED_KEY, JSON.stringify(watched)); } catch { /* stockage indisponible */ }
    saveCollection(coll);
    scheduleCloudSave();
  }
}
function migrateWatchedToCollection() {
  // D'abord, les marques « Vu jusqu'à » (v90) : l'épisode vu est reporté
  // dans la carte des épisodes (v96), sinon un anime marqué seulement avec
  // le bouton « ✓ Vu » de la carte n'apparaissait pas dans la collection.
  const lastSeen = getLastSeen();
  for (const [malId, ep] of Object.entries(lastSeen)) {
    if (ep == null) continue;
    let item = null;
    for (const dayItems of Object.values(weekData.days || {})) {
      item = (dayItems || []).find((a) => String(a.mal_id) === String(malId)) || null;
      if (item) break;
    }
    const snap = item ? null : getSnapshots()[malId];
    const title = item ? (item.title_english || item.title) : (snap && snap.title);
    if (!title) continue;
    const slug = showKeyFor({ title });
    if (getRemovedCollection().includes(slug)) continue;
    const prog = resolveSeasons(item || { title, episodes: Number(ep) }, tmdbSeasonsFor(title) || tmdbSeasonsFor(baseTitleFor(title)));
    if (prog.currentEp != null) {
      const rel = Number(ep) - prog.currentOffset;
      const cur = prog.seasons.find((x) => x.n === prog.currentSeason);
      if (rel >= 1 && (cur == null || cur.eps == null || rel <= cur.eps) && !isEpWatched(slug, prog.currentSeason, rel)) {
        setEpWatched(slug, prog.currentSeason, rel, true);
      }
    }
  }
  const watched = getWatched();
  const map = getCollection();
  const removed = getRemovedCollection();
  let changed = false;
  for (const slug of Object.keys(watched)) {
    if (map[slug] || removed.includes(slug)) continue;
    const seen = Object.values(watched[slug] || {}).flat().filter((n) => typeof n === 'number' && n > 0);
    if (!seen.length) continue;
    const baked = bakedTmdbMap && bakedTmdbMap[slug];
    let weekItem = null;
    for (const dayItems of Object.values(weekData.days || {})) {
      weekItem = (dayItems || []).find((a) => showKeyFor(a) === slug) || null;
      if (weekItem) break;
    }
    const snap = Object.entries(getSnapshots()).find(([, sn]) => showKeyFor({ title: sn.title }) === slug);
    // Le titre de la semaine d'abord : il porte le marqueur de saison
    // (« (saison 2) »), que le titre TMDB n'a pas.
    const title = (weekItem && (weekItem.title_english || weekItem.title)) || (snap && snap[1].title) || (baked && baked.title) || slug;
    map[slug] = {
      title,
      cover: (weekItem && weekItem.images && weekItem.images.jpg && weekItem.images.jpg.image_url) || (snap && snap[1].image) || '',
      malId: (weekItem && weekItem.mal_id) || (snap && snap[0]) || null,
      totalEps: (weekItem && weekItem.episodes != null) ? Number(weekItem.episodes) : null,
      anilistId: null,
      tmdbId: (baked && baked.tmdb_id) || null,
      seasons: (baked && baked.seasons) || null,
    };
    changed = true;
  }
  if (changed) saveCollection(map);
}
// Saisons et épisode en cours d'une entrée de la collection (même logique
// que la fiche : les saisons suivent le modèle de l'appli, les comptes
// TMDB ne servent que quand ils sont fiables).
function resolveCollectionProg(slug, entry) {
  const watched = getWatched()[slug] || {};
  const maxSeen = Math.max.apply(null, [0].concat(Object.values(watched).flat().filter((n) => typeof n === 'number' && n > 0)));
  let latestEp = null;
  if (entry.malId) {
    for (const dayItems of Object.values(weekData.days || {})) {
      const hit = (dayItems || []).find((a) => String(a.mal_id) === String(entry.malId));
      if (hit && hit.episodes != null) { latestEp = Number(hit.episodes); break; }
    }
  }
  if (latestEp == null) latestEp = entry.totalEps != null ? entry.totalEps : (maxSeen || null);
  const seasons = chooseSeasonList(tmdbSeasonsFor(entry.title), entry.seasons);
  const prog = resolveSeasons({ title: entry.title, episodes: latestEp }, seasons);
  return { prog, maxSeen };
}
// Statistiques de la collection : nombre d'anime, épisodes vus, saisons
// terminées, épisodes connus au total.
function collectionStats() {
  const entries = getCollection();
  let animeCount = 0, epsWatched = 0, seasonsDone = 0, epsTotal = 0;
  for (const [slug, entry] of Object.entries(entries)) {
    animeCount++;
    const { prog } = resolveCollectionProg(slug, entry);
    const watched = getWatched()[slug] || {};
    epsWatched += Object.values(watched).flat().filter((n) => typeof n === 'number' && n > 0).length;
    for (const sn of prog.seasons) {
      if (sn.eps != null) epsTotal += sn.eps;
      const arr = (watched[String(sn.n)] || []).filter((n) => typeof n === 'number');
      const seen = arr.filter((n) => n > 0).length;
      if (sn.eps != null && seen >= sn.eps) seasonsDone++;
      else if (sn.eps == null && arr.includes(0)) seasonsDone++;
    }
  }
  return { animeCount, epsWatched, seasonsDone, epsTotal };
}

// --- Stats (v112) : début ---
// Fonctions pures pour l'onglet « 📊 Stats » : aucune ne touche au DOM ni
// au stockage, elles ne lisent que les entrées qu'on leur passe. Le test
// Node les extrait de ce bloc et les vérifie telles quelles.
const GENRE_FR = {
  Action: 'Action', Adventure: 'Aventure', Comedy: 'Comédie', Drama: 'Drame',
  Fantasy: 'Fantastique', Horror: 'Horreur', Mystery: 'Mystère',
  Psychological: 'Psychologique', Romance: 'Romance', 'Sci-Fi': 'Science-fiction',
  'Slice of Life': 'Tranche de vie', Sports: 'Sport', Supernatural: 'Surnaturel',
  Thriller: 'Thriller', Ecchi: 'Ecchi', Mecha: 'Mecha', Music: 'Musique',
};
const STATS_DEMO_ORDER = ['Shounen', 'Seinen', 'Shojo', 'Josei'];
const STATS_TOP_GENRES = 6;
function translateGenre(genre, lang) {
  if (lang === 'fr') return GENRE_FR[genre] || genre;
  return genre;
}
function primaryGenre(entry) {
  const g = entry && Array.isArray(entry.genres) ? entry.genres.filter((x) => typeof x === 'string' && x) : [];
  return g.length ? g[0] : null;
}
function demographicOf(entry) {
  const tags = entry && Array.isArray(entry.tags) ? entry.tags.filter((x) => typeof x === 'string' && x) : [];
  // AniList écrit « Shounen » / « Shoujo », d'autres sources « Shonen » /
  // « Shojo » : on compare en minuscules sans le « u » de « ou ».
  const norm = (s) => s.toLowerCase().replace(/ou/g, 'o');
  const normalized = tags.map(norm);
  for (const d of STATS_DEMO_ORDER) {
    if (normalized.includes(norm(d))) return d;
  }
  return 'Autre';
}
// Couleurs du camembert : une couleur par part. « Non classé » a la sienne
// (sarcelle) pour ne jamais reprendre celle d'un genre quand il y a
// 8 parts : l'ancienne palette n'en avait que 7 et la 8e retombait sur
// le bleu d'Action (v113).
const STATS_COLORS = ['#5b8def', '#ef8fa3', '#ff9f43', '#3fbf7f', '#9b7ede', '#ff6b6b', '#8a8f98'];
const STATS_UNCLASSIFIED_COLOR = '#2bb3a3';
function statsSliceColor(key, index) {
  if (key === '__non-classe__') return STATS_UNCLASSIFIED_COLOR;
  return STATS_COLORS[index % STATS_COLORS.length];
}
// Compte TOUS les genres de chaque entrée (v129) : l'ordre des genres
// AniList n'est pas un ordre de pertinence (Action, premier par ordre
// alphabétique, écrasait le camembert manga : 83/86). Chaque entrée
// contribue donc à chacun de ses genres, dédupliqués ; les 6 premiers
// genres, puis « Autres », et « Non classé » pour les entrées sans
// genre. Le total central reste le nombre d'entrées, la somme des
// parts peut le dépasser. Même comptage anime et manga.
function computeGenreStats(entries) {
  const counts = {};
  let unclassified = 0, total = 0;
  for (const entry of Object.values(entries || {})) {
    total++;
    const genres = Array.from(new Set(
      (entry && Array.isArray(entry.genres) ? entry.genres : [])
        .filter((x) => typeof x === 'string' && x)));
    if (!genres.length) { unclassified++; continue; }
    for (const g of genres) counts[g] = (counts[g] || 0) + 1;
  }
  const ranked = Object.keys(counts).map((genre) => ({ genre, count: counts[genre] })).sort((a, b) => b.count - a.count || String(a.genre).localeCompare(String(b.genre)));
  const top = ranked.slice(0, STATS_TOP_GENRES);
  const rest = ranked.slice(STATS_TOP_GENRES);
  const slices = top.map((x) => ({ key: x.genre, count: x.count }));
  const restCount = rest.reduce((a, x) => a + x.count, 0);
  if (restCount > 0) slices.push({ key: '__autres__', count: restCount });
  if (unclassified > 0) slices.push({ key: '__non-classe__', count: unclassified });
  return { total, slices, unclassified };
}
// Compte les anime par public (démographie AniList) : Shonen, Seinen,
// Shojo, Josei, puis « Autre » pour ceux sans tag démographique. Trié par
// effectif décroissant, « Autre » toujours en dernier.
function computeDemoStats(entries) {
  const counts = { Shounen: 0, Seinen: 0, Shojo: 0, Josei: 0, Autre: 0 };
  let total = 0;
  for (const entry of Object.values(entries || {})) {
    total++;
    const d = demographicOf(entry);
    counts[d] = (counts[d] || 0) + 1;
  }
  const rows = STATS_DEMO_ORDER.map((d) => ({ demo: d, count: counts[d] || 0 })).sort((a, b) => b.count - a.count);
  rows.push({ demo: 'Autre', count: counts.Autre || 0 });
  return { total, rows };
}
// Segments du camembert SVG : pour chaque part, la longueur de l'arc et
// son décalage, sur un cercle de rayon r (circonférence C = 2πr).
// La somme des longueurs vaut C quand les parts couvrent tout le total.
function donutSegments(counts, radius) {
  const total = counts.reduce((a, n) => a + n, 0);
  const C = 2 * Math.PI * radius;
  let start = 0;
  return counts.map((n) => {
    const len = total > 0 ? (n / total) * C : 0;
    const seg = { len, offset: -start };
    start += len;
    return seg;
  });
}
// Fusionne les genres/tags récupérés depuis AniList dans la carte de
// collection (fraîchement relue) : ne touche que les entrées concernées,
// n'écrase jamais des genres déjà présents. Retourne le nombre d'entrées
// complétées. L'appelant enregistre ensuite avec saveCollection.
function applyGenreBackfill(coll, fetched) {
  let changed = 0;
  const byId = {};
  for (const f of fetched || []) {
    if (f && f.anilistId != null) byId[f.anilistId] = f;
  }
  for (const entry of Object.values(coll || {})) {
    if (!entry || entry.anilistId == null) continue;
    const f = byId[entry.anilistId];
    if (!f) continue;
    const hasGenres = Array.isArray(entry.genres) && entry.genres.length > 0;
    const hasTags = Array.isArray(entry.tags) && entry.tags.length > 0;
    const newGenres = Array.isArray(f.genres) ? f.genres.filter((g) => typeof g === 'string' && g) : [];
    const newTags = Array.isArray(f.tags) ? f.tags.filter((tg) => typeof tg === 'string' && tg) : [];
    let entryChanged = false;
    if (!hasGenres && newGenres.length) { entry.genres = newGenres; entryChanged = true; }
    if (!hasTags && newTags.length) { entry.tags = newTags; entryChanged = true; }
    if (entryChanged) changed++;
  }
  return changed;
}
// --- Stats manga & webtoons (v128) ---
// Metadonnees AniList par anilistId : { genres, format, status,
// chapters }. Les suivis manuels sans anilistId comptent en
// « Non classe » (camembert et repartition), comme les anime sans genre.
function mangaMetaOf(entry, metaById) {
  if (!entry || entry.anilistId == null) return null;
  return (metaById || {})[entry.anilistId] || null;
}
function computeMangaGenreStats(list, metaById) {
  const entries = (Array.isArray(list) ? list : []).map((m) => ({
    genres: (mangaMetaOf(m, metaById) || {}).genres || [],
  }));
  return computeGenreStats(entries);
}
// AniList n'a pas de format MANHWA/MANHUA : format vaut MANGA pour
// tout, c'est countryOfOrigin qui distingue (JP manga, KR webtoon,
// CN/TW manhua). Format ou pays inconnu : « Non classé », jamais
// « Manga » par défaut (v129, avant : une seule barre « Manga 86 »).
const MANGA_COUNTRY_LABELS = { JP: 'Manga', KR: 'Webtoon', CN: 'Manhua', TW: 'Manhua' };
function mangaFormatLabel(meta) {
  if (!meta) return null;
  if (meta.format === 'MANHWA') return 'Webtoon';
  if (meta.format === 'MANHUA') return 'Manhua';
  return MANGA_COUNTRY_LABELS[meta.country] || null;
}
function computeMangaFormatStats(list, metaById) {
  const counts = { Manga: 0, Webtoon: 0, Manhua: 0, __non_classe__: 0 };
  let total = 0;
  for (const m of Array.isArray(list) ? list : []) {
    total++;
    const label = mangaFormatLabel(mangaMetaOf(m, metaById));
    if (label) counts[label]++; else counts.__non_classe__++;
  }
  const rows = ['Manga', 'Webtoon', 'Manhua']
    .map((label) => ({ label, count: counts[label] }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
  if (counts.__non_classe__ > 0) rows.push({ label: '__non_classe__', count: counts.__non_classe__ });
  return { total, rows };
}
// Series terminees (statut AniList FINISHED/CANCELLED) et terminees
// lues en entier : progression >= borne corrigee v128/v129 (total
// AniList ramene au dernier chapitre MangaDex quand l'ecart est un
// simple comptage, Jujutsu Kaisen 272 -> 271 lu en entier), pas le
// total brut. dexLatestById : dernier chapitre MangaDex connu par id
// d'entree (cache feed / entree), en repli m.dexLatest.
function computeMangaFinishedStats(list, metaById, dexLatestById) {
  let finished = 0, finishedRead = 0, known = 0;
  for (const m of Array.isArray(list) ? list : []) {
    const meta = mangaMetaOf(m, metaById);
    if (!meta || !meta.status) continue;
    known++;
    if (meta.status !== 'FINISHED' && meta.status !== 'CANCELLED') continue;
    finished++;
    const dexLatest = (dexLatestById && m && dexLatestById[m.id] != null)
      ? dexLatestById[m.id] : (m && m.dexLatest);
    const bound = (typeof mangaChapterBoundTotal === 'function')
      ? mangaChapterBoundTotal(meta.chapters, dexLatest)
      : Math.floor(Number(meta.chapters));
    const progress = Math.max(0, Math.floor(Number(m && m.progress) || 0));
    if (bound != null && isFinite(bound) && bound > 0 && progress >= bound) finishedRead++;
  }
  return { finished, finishedRead, known };
}
// --- Stats (v112) : fin ---

// --- Titres français (v114) : début ---
// Fonctions pures pour l'affichage des titres français : aucune ne
// touche au DOM ni au stockage, elles ne lisent que ce qu'on leur passe.
// Le test Node les extrait de ce bloc et les vérifie telles quelles.
// Le titre français vient de tmdb.json (title_fr, récupéré depuis TMDB
// seulement quand une vraie traduction fr-FR existe — le nom renvoyé
// par /tv/{id}?language=fr-FR n'est pas fiable seul : TMDB y met le
// nom anglais quand il n'y a pas de titre français).
function frenchTitleForMap(map, title) {
  // Même clé que tmdbSeasonsFor : alias d'arc + slug du titre nettoyé ;
  // pour les titres en « : <sous-titre> » (« Shingeki no Kyojin: The
  // Final Season »), on essaie aussi le titre de base ; pour les titres
  // en « S3 » (« Kusuriya no Hitorigoto S3 »), on essaie aussi le titre
  // sans le marqueur de saison (v118) — les clés de tmdb.json sont les
  // titres de base, sans suffixe.
  const arc = arcAliasFor(title || '');
  const keys = [arc ? arc.base : slugify(cleanTitleForSearch(title || ''))];
  const base = String(title || '').replace(/\s*:\s*[^:]*$/, '').trim();
  const baseKey = slugify(cleanTitleForSearch(base));
  if (baseKey && baseKey !== keys[0]) keys.push(baseKey);
  const cleanSlug = slugify(cleanTitleForSearch(title || ''));
  const baseSlug = slugify(baseTitleFor(title || ''));
  if (baseSlug && baseSlug !== keys[0] && !keys.includes(baseSlug)) keys.push(baseSlug);
  for (const k of keys) {
    const entry = map && map[k];
    const fr = entry && typeof entry.title_fr === 'string' ? entry.title_fr.trim() : '';
    // Un title_fr égal au titre romaji (à la casse et au marqueur de
    // saison près) n'apporte rien : on le traite comme absent.
    if (fr && slugify(fr) !== cleanSlug && slugify(fr) !== baseSlug) return fr;
  }
  return null;
}
function shownTitleFor(displayTitle, romajiTitle, frenchTitle, lang) {
  // {main, sub, tip} : main = titre affiché, sub = titre original en
  // petit sous le titre français (vide quand aucun titre français n'est
  // affiché), tip = texte de l'infobulle. En français, le titre
  // français quand il existe ; en anglais, toujours le titre affiché
  // aujourd'hui.
  const disp = displayTitle || romajiTitle || '';
  const fr = (lang === 'fr' && frenchTitle) ? frenchTitle : '';
  const main = fr || disp;
  const sub = (fr && romajiTitle && romajiTitle !== fr) ? romajiTitle : '';
  return { main, sub, tip: sub ? main + ' (' + sub + ')' : main };
}
// --- Titres français (v114) : fin ---

// --- Rappel 15 min avant la sortie (réglage, activé par défaut) ---
const REMIND15_KEY = 'agenda-anime-remind15';
function getRemind15() {
  try { return localStorage.getItem(REMIND15_KEY) !== 'off'; }
  catch { return true; }
}

// --- Notifications nouveaux chapitres manga (v126, activées par défaut) ---
// Le robot lit prefs.mangaNotifs dans Firestore ; l'interrupteur est
// dans Paramètres, comme le rappel 15 min.
const MANGA_NOTIFS_KEY = 'agenda-anime-manga-notifs';
function getMangaNotifs() {
  try { return localStorage.getItem(MANGA_NOTIFS_KEY) !== 'off'; }
  catch { return true; }
}

// --- Historique notifications (v131) : début ---
// Fil d'activité récente reconstruit depuis les données de l'appli
// (épisodes des suivis sortis, derniers chapitres FR/EN des mangas et
// webtoons suivis), pas depuis les push reçues : il reste complet même
// si une notification a été ratée ou coupée. Fenêtre : 7 jours.
// Fonctions pures ci-dessous (testées en Node), puis stockage et rendu.
const HISTORY_WINDOW_DAYS = 7;
function normalizeHistoryFilters(raw) {
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  return {
    anime: src.anime !== false,
    manga: src.manga !== false,
    webtoon: src.webtoon !== false,
  };
}
function historyCategoryVisible(category, filters) {
  const f = normalizeHistoryFilters(filters);
  if (category === 'anime') return f.anime;
  if (category === 'manga') return f.manga;
  if (category === 'webtoon') return f.webtoon;
  // Catégorie lecture inconnue (suivi manuel sans métadonnées AniList) :
  // visible dès qu'au moins un filtre lecture est actif.
  return f.manga || f.webtoon;
}
// Catégorie lecture d'un suivi, par pays d'origine AniList comme en
// v129 (JP manga, KR webtoon, CN/TW manhua). Choix v131 : le manhua
// est regroupé avec le webtoon dans les filtres (3 interrupteurs).
function mangaHistoryCategory(meta) {
  if (!meta) return 'unknown';
  if (meta.format === 'MANHWA' || meta.format === 'MANHUA') return 'webtoon';
  if (meta.country === 'JP') return 'manga';
  if (meta.country === 'KR' || meta.country === 'CN' || meta.country === 'TW') return 'webtoon';
  return 'unknown';
}
function historyTitleKey(s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// Date/heure de diffusion de l'épisode de CETTE semaine (lundi-dimanche)
// pour un jour + une heure, relative à nowMs (même logique que
// thisWeekAirMs, en fonction pure).
function historyWeekAirMs(dayKey, timeStr, nowMs, dayOrder) {
  const order = Array.isArray(dayOrder) && dayOrder.length ? dayOrder : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const dayIdx = order.indexOf(dayKey);
  if (dayIdx < 0) return 0;
  const m = /^(\d{1,2}):(\d{2})/.exec(timeStr || '');
  if (!m) return 0;
  const now = new Date(nowMs);
  const todayIdx = (now.getDay() + 6) % 7; // lundi = 0
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIdx);
  const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + dayIdx);
  date.setHours(+m[1], +m[2], 0, 0);
  return date.getTime();
}
// Événements épisodes des anime suivis : épisode de cette semaine s'il
// est sorti, plus l'épisode précédent (numéro - 1, 7 jours avant) pour
// couvrir la fenêtre de 7 jours en début de semaine. Les anime mis en
// sourdine (mutedNotifs) sont masqués. La fenêtre et les filtres sont
// appliqués ensuite par buildHistoryFeed.
function buildEpisodeHistoryEvents(input) {
  const opts = input || {};
  const ids = Array.isArray(opts.ids) ? opts.ids : [];
  const snapshots = opts.snapshots || {};
  const weekDays = opts.weekDays || {};
  const muted = new Set((opts.mutedIds || []).map(String));
  const nowMs = opts.nowMs != null ? opts.nowMs : Date.now();
  const events = [];
  for (const id of ids) {
    if (muted.has(String(id))) continue;
    const info = snapshots[id];
    if (!info || !info.day) continue;
    const items = Array.isArray(weekDays[info.day]) ? weekDays[info.day] : [];
    const titleKeys = new Set([historyTitleKey(info.title), historyTitleKey(info.titleRomaji)].filter(Boolean));
    const hit = items.find((a) => String(a.mal_id) === String(id))
      || items.find((a) => titleKeys.has(historyTitleKey(a.title_english || a.title)) || titleKeys.has(historyTitleKey(a.title)));
    const airTime = info.time || (hit && hit.broadcast && hit.broadcast.time) || '';
    if (!airTime) continue;
    const atMs = historyWeekAirMs(info.day, airTime, nowMs, opts.dayOrder);
    if (!atMs) continue;
    const weekEpRaw = hit && hit.episodes != null ? Number(hit.episodes) : null;
    const weekEp = (weekEpRaw != null && isFinite(weekEpRaw) && weekEpRaw > 0) ? weekEpRaw : null;
    const base = {
      kind: 'episode',
      category: 'anime',
      id: String(id),
      title: info.title || (hit && (hit.title_english || hit.title)) || '',
      titleRomaji: info.titleRomaji || (hit && hit.title) || '',
      cover: info.image || (hit && hit.images && hit.images.jpg ? hit.images.jpg.image_url : '') || '',
      dayKey: info.day,
      airTime,
      info,
      weekHit: hit || null,
    };
    if (atMs <= nowMs) events.push({ ...base, episode: weekEp, atMs });
    if (weekEp != null && weekEp > 1) {
      events.push({ ...base, episode: weekEp - 1, atMs: atMs - 7 * 86400000 });
    }
  }
  return events;
}
// Événements chapitres : dernier chapitre FR/EN connu de chaque suivi
// (latestByEntryId : { chapitre, atMs } par id d'entrée). Un seul
// événement par manga/webtoon, celui du dernier chapitre.
function buildChapterHistoryEvents(input) {
  const opts = input || {};
  const list = Array.isArray(opts.list) ? opts.list : [];
  const latestByEntryId = opts.latestByEntryId || {};
  const metaById = opts.metaById || {};
  const events = [];
  for (const m of list) {
    if (!m || m.id == null) continue;
    const latest = latestByEntryId[m.id];
    if (!latest) continue;
    const atMs = typeof latest.atMs === 'number' ? latest.atMs : Date.parse(latest.atMs || latest.date || '');
    if (!atMs || !isFinite(atMs)) continue;
    if (latest.chapter == null || latest.chapter === '') continue;
    const meta = m.anilistId != null ? metaById[m.anilistId] : null;
    events.push({
      kind: 'chapter',
      category: mangaHistoryCategory(meta),
      id: String(m.id),
      title: m.title || '',
      titleRomaji: '',
      cover: m.cover || '',
      chapter: latest.chapter,
      atMs,
      entry: m,
    });
  }
  return events;
}
// Fil final : fenêtre de jours, filtres par type, doublons retirés
// (même anime suivi depuis deux sources), tri décroissant par date.
function buildHistoryFeed(input) {
  const opts = input || {};
  const nowMs = opts.nowMs != null ? opts.nowMs : Date.now();
  const windowDays = opts.windowDays != null ? opts.windowDays : HISTORY_WINDOW_DAYS;
  const cutoff = nowMs - windowDays * 86400000;
  const filters = normalizeHistoryFilters(opts.filters);
  const all = []
    .concat(Array.isArray(opts.episodes) ? opts.episodes : [])
    .concat(Array.isArray(opts.chapters) ? opts.chapters : []);
  const seen = new Set();
  const out = [];
  for (const ev of all) {
    if (!ev || !(ev.atMs > cutoff) || ev.atMs > nowMs) continue;
    if (!historyCategoryVisible(ev.category, filters)) continue;
    const key = ev.kind === 'episode'
      ? 'ep|' + historyTitleKey(ev.titleRomaji || ev.title) + '|' + ev.episode + '|' + ev.atMs
      : 'ch|' + ev.id + '|' + ev.chapter;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ev);
  }
  out.sort((a, b) => (b.atMs - a.atMs) || String(a.title || '').localeCompare(String(b.title || ''), 'fr'));
  return out;
}
// Regroupement par jour calendaire local, ordre décroissant conservé.
function groupHistoryByDay(items, nowMs) {
  const now = new Date(nowMs != null ? nowMs : Date.now());
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;
  const groups = [];
  const byKey = new Map();
  for (const ev of Array.isArray(items) ? items : []) {
    const d = new Date(ev.atMs);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        dayStart,
        labelKind: dayStart === todayStart ? 'today' : (dayStart === yesterdayStart ? 'yesterday' : 'date'),
        items: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(ev);
  }
  groups.sort((a, b) => b.dayStart - a.dayStart);
  return groups;
}
// Nouveautés depuis la dernière visite (pastille du menu). Jamais
// visité : tout le fil compte, pour signaler la nouveauté.
function countHistoryNew(items, lastSeenMs) {
  const list = Array.isArray(items) ? items : [];
  if (!lastSeenMs) return list.length;
  return list.filter((ev) => ev && ev.atMs > lastSeenMs).length;
}
// --- Historique notifications (v131) : fin ---

// Réglages de l'historique : filtres par type (synchronisés cloud via
// prefs.historyFilters) et dernière visite (local, pour la pastille).
const HISTORY_FILTERS_KEY = 'agenda-anime-history-filters';
const HISTORY_LAST_SEEN_KEY = 'agenda-anime-history-last-seen';
function getHistoryFilters() {
  try {
    const raw = localStorage.getItem(HISTORY_FILTERS_KEY);
    return normalizeHistoryFilters(raw ? JSON.parse(raw) : null);
  } catch { return normalizeHistoryFilters(null); }
}
function saveHistoryFilters(filters) {
  try { localStorage.setItem(HISTORY_FILTERS_KEY, JSON.stringify(normalizeHistoryFilters(filters))); }
  catch { /* stockage indisponible */ }
}
function getHistoryLastSeen() {
  try {
    const n = Number(localStorage.getItem(HISTORY_LAST_SEEN_KEY));
    return isFinite(n) && n > 0 ? n : 0;
  } catch { return 0; }
}
function markHistorySeen() {
  try { localStorage.setItem(HISTORY_LAST_SEEN_KEY, String(Date.now())); }
  catch { /* stockage indisponible */ }
  updateHistoryBadge();
}
// Derniers chapitres connus depuis le cache feed (lu en une fois),
// sans tenir compte de son âge : la date du chapitre reste vraie, le
// rafraîchissement à l'ouverture de la vue mettra à jour si besoin.
function chapterLatestFromCache(list) {
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(MANGA_FEED_CACHE_KEY) || '{}') || {}; }
  catch { cache = {}; }
  const out = {};
  for (const m of Array.isArray(list) ? list : []) {
    const dexId = mangaDexIdOfEntry(m);
    if (!dexId) continue;
    const hit = cache[dexId];
    const ch = hit && hit.chapter;
    if (!ch || !ch.attributes || ch.attributes.chapter == null) continue;
    const date = ch.attributes.publishAt || ch.attributes.readableAt || ch.attributes.createdAt;
    const atMs = date ? Date.parse(date) : NaN;
    if (!isFinite(atMs)) continue;
    out[m.id] = { chapter: ch.attributes.chapter, atMs };
  }
  return out;
}
function currentHistoryFeed() {
  const nowMs = Date.now();
  const episodes = buildEpisodeHistoryEvents({
    ids: getFollowed(),
    snapshots: getSnapshots(),
    weekDays: (typeof weekData !== 'undefined' && weekData && weekData.days) || {},
    mutedIds: getMutedNotifs(),
    nowMs,
    dayOrder: DAYS.map((d) => d.key),
  });
  const mangaList = getMangaFollowed();
  const chapters = buildChapterHistoryEvents({
    list: mangaList,
    latestByEntryId: chapterLatestFromCache(mangaList),
    metaById: getMangaStatsMeta(),
  });
  return buildHistoryFeed({ episodes, chapters, filters: getHistoryFilters(), nowMs });
}
function updateHistoryBadge() {
  if (!menuHistoryBadge) return;
  let count = 0;
  try { count = countHistoryNew(currentHistoryFeed(), getHistoryLastSeen()); }
  catch { count = 0; }
  menuHistoryBadge.hidden = count <= 0;
  menuHistoryBadge.textContent = count > 99 ? '99+' : String(count);
}
let historyFeedCache = [];
let historyRenderSeq = 0;
let historyRefreshing = false;
function formatHistoryTime(atMs) {
  const d = new Date(atMs);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function formatHistoryDayLabel(group) {
  if (group.labelKind === 'today') return t('historyToday');
  if (group.labelKind === 'yesterday') return t('historyYesterday');
  const d = new Date(group.dayStart);
  return d.toLocaleDateString(getLang() === 'en' ? 'en-US' : 'fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}
function renderHistoryView() {
  if (!historyContentEl) return;
  const filters = getHistoryFilters();
  const allOff = !filters.anime && !filters.manga && !filters.webtoon;
  historyFeedCache = currentHistoryFeed();
  if (historyStatusEl) {
    historyStatusEl.hidden = !historyRefreshing;
    if (historyRefreshing) historyStatusEl.textContent = t('historyLoading');
  }
  if (historyEmptyEl) {
    historyEmptyEl.hidden = historyFeedCache.length > 0;
    historyEmptyEl.textContent = allOff ? t('historyAllFiltered') : t('historyEmpty');
  }
  const groups = groupHistoryByDay(historyFeedCache, Date.now());
  let index = 0;
  historyContentEl.innerHTML = groups.map((group) => {
    const rows = group.items.map((ev) => {
      const i = index++;
      const shown = ev.kind === 'episode'
        ? shownTitle(ev.titleRomaji || ev.title, ev.title)
        : { main: ev.title, sub: '', tip: ev.title };
      const icon = ev.category === 'anime' ? '📺' : (ev.category === 'webtoon' ? '📱' : '📖');
      const label = ev.kind === 'episode'
        ? (ev.episode != null ? t('historyEpReleased', { n: ev.episode }) : t('historyEpReleasedNoNum'))
        : t('historyChapterReleased', { n: ev.chapter });
      const firstLetter = String(shown.main || '?').trim().charAt(0).toUpperCase() || '?';
      const thumb = ev.cover
        ? '<img class="history-thumb" src="' + esc(ev.cover) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' +
          '<div class="history-thumb history-thumb-fallback" style="display:none" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>'
        : '<div class="history-thumb history-thumb-fallback" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
      return '<li><button class="history-row" type="button" data-history-index="' + i + '">' +
        thumb +
        '<span class="history-row-body"><strong class="history-row-title" title="' + esc(shown.tip || shown.main) + '">' + esc(shown.main) + '</strong>' +
        (shown.sub ? '<small class="title-sub">' + esc(shown.sub) + '</small>' : '') +
        '<small class="history-row-sub">' + icon + ' ' + esc(label) + ' · ' + formatHistoryTime(ev.atMs) + '</small></span>' +
        '</button></li>';
    }).join('');
    return '<h3 class="history-day-title">' + esc(formatHistoryDayLabel(group)) + '</h3>' +
      '<ul class="history-list">' + rows + '</ul>';
  }).join('');
  historyContentEl.querySelectorAll('[data-history-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ev = historyFeedCache[Number(btn.getAttribute('data-history-index'))];
      if (!ev) return;
      if (ev.kind === 'chapter') {
        const entry = getMangaFollowed().find((x) => String(x.id) === String(ev.id)) || ev.entry;
        if (entry) openMangaDetail(entry);
        return;
      }
      if (ev.weekHit) { openDetail(ev.weekHit, ev.dayKey || ''); return; }
      const info = ev.info || {};
      openDetail({
        mal_id: ev.id,
        title: info.title || ev.title,
        title_english: info.title || ev.title,
        images: { jpg: { image_url: ev.cover || '' } },
        broadcast: { time: ev.airTime || '' },
        episodes: ev.episode,
        genres: [],
        synopsis: '',
        url: info.url || '',
        source: info.url && info.url.includes('anilist') ? 'anilist' : 'mal',
      }, ev.dayKey || '');
    });
  });
}
// Ouverture de la vue : affichage immédiat depuis les données en main,
// puis rafraîchissement des derniers chapitres (cache feed 1 h,
// requêtes rythmées comme dans Mes mangas) et des métadonnées de
// catégorie, puis ré-affichage.
async function renderHistory(opts) {
  renderHistoryView();
  if (opts && opts.noFetch) return;
  const seq = ++historyRenderSeq;
  ensureMangaStatsMeta();
  const followed = getMangaFollowed();
  const pending = followed.filter((m) => {
    const dexId = mangaDexIdOfEntry(m);
    return dexId && mangaFeedCacheGet(dexId) === undefined;
  });
  if (!pending.length) return;
  historyRefreshing = true;
  renderHistoryView();
  try {
    for (const m of pending) {
      if (seq !== historyRenderSeq) return;
      const dexId = mangaDexIdOfEntry(m);
      const ch = await fetchMangaLatest(dexId);
      if (ch && ch.attributes && ch.attributes.chapter != null) {
        rememberMangaDexLatests({ [m.id]: parseFloat(ch.attributes.chapter) });
      }
      if (seq !== historyRenderSeq) return;
      // Pas de re-rendu a chaque chapitre recupere (86 suivis : la vue
      // clignoterait) ; le fil en cache reste affiche, le rendu final
      // arrive a la fin du rafraichissement.
      await new Promise((r) => setTimeout(r, 250));
    }
  } finally {
    if (seq === historyRenderSeq) {
      historyRefreshing = false;
      if (currentView === 'history') {
        renderHistoryView();
        // Tout ce qui vient d'être affiché est vu : la pastille reste à 0.
        markHistorySeen();
      } else {
        updateHistoryBadge();
      }
    }
  }
}

// --- Notifications (bouton cloche) ---
function getNotifs() {
  try { return localStorage.getItem(NOTIF_KEY) !== 'off'; }
  catch { return true; }
}
let toastTimer = null;
let toastUrl = '';
function showToast(message, url) {
  notifToast.textContent = message;
  toastUrl = url || '';
  notifToast.style.cursor = toastUrl ? 'pointer' : '';
  notifToast.hidden = false;
  requestAnimationFrame(() => notifToast.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    notifToast.classList.remove('show');
    setTimeout(() => { notifToast.hidden = true; }, 300);
  }, 2500);
}
// Toucher l'alerte (quand elle renvoie vers la plateforme) ouvre la page
// de l'anime sur la plateforme choisie.
if (notifToast) {
  notifToast.addEventListener('click', () => {
    if (toastUrl) window.open(toastUrl, '_blank', 'noopener');
  });
}

// --- Couleur de l'appli : tout le site suit la couleur choisie ---
// La couleur principale recolore les boutons, mais aussi les fonds, les
// cartes, les bordures et le dégradé de l'en-tête, calculés à partir de
// sa teinte. Le rose par défaut garde les couleurs d'origine.
const THEME_KEY = 'agenda-anime-accent';
const DEFAULT_ACCENT = '#ef8fa3';
function getAccent() {
  try { return localStorage.getItem(THEME_KEY) || DEFAULT_ACCENT; }
  catch { return DEFAULT_ACCENT; }
}
function hexToHue(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return Math.round(h * 60);
}
// Palette dérivée d'une couleur d'accent (v125) : les fonds actifs, le
// texte sur fond sombre, les bordures et l'interrupteur restent lisibles
// pour les 8 couleurs. Le blanc garde un curseur sombre sur piste
// blanche ; le noir utilise un remplissage clair (un fond #1a1a1a se
// confondait avec le fond de page) tout en restant monochrome.
function accentPalette(color) {
  const c = String(color || DEFAULT_ACCENT).toLowerCase();
  if (c === '#ffffff') {
    return { fill: '#ffffff', text: '#f2f2f7', border: '#9a9ab0', header: '#55556e', switchOn: '#ffffff', switchKnob: '#1a1a1a', onAccent: '#1a1a1a' };
  }
  if (c === '#1a1a1a') {
    return { fill: '#e8e8f0', text: '#f2f2f7', border: '#8a8a9e', header: '#333344', switchOn: '#e8e8f0', switchKnob: '#1a1a1a', onAccent: '#1a1a1a' };
  }
  return { fill: c, text: c, border: c, header: c, switchOn: c, switchKnob: '#ffffff', onAccent: '#ffffff' };
}
function applyAccent(color) {
  const root = document.documentElement;
  const pal = accentPalette(color);
  root.style.setProperty('--accent', color);
  root.style.setProperty('--accent-fill', pal.fill);
  root.style.setProperty('--accent-text', pal.text);
  root.style.setProperty('--accent-border', pal.border);
  root.style.setProperty('--header-accent', pal.header);
  root.style.setProperty('--switch-on', pal.switchOn);
  root.style.setProperty('--switch-knob', pal.switchKnob);
  root.style.setProperty('--on-accent', pal.onAccent);
  const n = parseInt(String(color || '').slice(1), 16) || 0;
  const ar = (n >> 16 & 255) / 255, ag = (n >> 8 & 255) / 255, ab = (n & 255) / 255;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (color === DEFAULT_ACCENT) {
    // Couleurs d'origine : on retire les surcharges de fond.
    ['--bg', '--bg-card', '--bg-card2', '--border', '--header-mid', '--header-end', '--glow'].forEach((v) => root.style.removeProperty(v));
    if (themeMeta) themeMeta.setAttribute('content', '#0f0f1a');
  } else {
    const h = hexToHue(color);
    // Couleur grise (blanc, noir) : palette neutre, sans teinte.
    const gray = Math.max(ar, ag, ab) - Math.min(ar, ag, ab) < 0.08;
    const sat = (v) => (gray ? 0 : v);
    root.style.setProperty('--bg', 'hsl(' + h + ', ' + sat(40) + '%, 6%)');
    root.style.setProperty('--bg-card', 'hsl(' + h + ', ' + sat(35) + '%, 10%)');
    root.style.setProperty('--bg-card2', 'hsl(' + h + ', ' + sat(30) + '%, 14%)');
    root.style.setProperty('--border', 'hsl(' + h + ', ' + sat(25) + '%, 20%)');
    root.style.setProperty('--header-mid', 'hsl(' + h + ', ' + sat(50) + '%, 16%)');
    root.style.setProperty('--header-end', 'hsl(' + h + ', ' + sat(55) + '%, 12%)');
    root.style.setProperty('--glow', 'hsla(' + h + ', ' + sat(70) + '%, 60%, 0.18)');
    if (themeMeta) themeMeta.setAttribute('content', 'hsl(' + h + ', ' + sat(40) + '%, 6%)');
  }
  document.querySelectorAll('.theme-swatch').forEach((b) => b.classList.toggle('active', b.dataset.color === color));
}
applyAccent(getAccent());

// --- Résumés en français (Wikipédia en français) ---
// Les descriptions AniList sont en anglais. On cherche le résumé français
// sur Wikipédia : recherche du titre, puis lecture de l'intro de l'article
// trouvé (on vérifie que l'intro parle bien de l'anime, sinon on refuse,
// par exemple la page du studio, pas celle de l'anime).
const WIKI_FR_API = 'https://fr.wikipedia.org/w/api.php';
const WIKI_FR_SUMMARY = 'https://fr.wikipedia.org/api/rest_v1/page/summary/';
const summaryCache = new Map(); // slug du titre → promesse du résumé français
function truncateSummary(text, max) {
  const limit = max || 700;
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= limit) return t;
  const cut = t.slice(0, limit);
  const lastDot = cut.lastIndexOf('. ');
  return (lastDot > 300 ? cut.slice(0, lastDot + 1) : cut + '…');
}
async function fetchFrenchSummary(title, englishTitle) {
  const key = slugify(title || '');
  if (!key || key === 'anime') return null;
  if (summaryCache.has(key)) return summaryCache.get(key);
  const p = (async () => {
    const queries = [];
    [title, englishTitle].forEach((t) => { if (t && !queries.includes(t)) queries.push(t); });
    for (const q of queries) {
      try {
        const res = await fetch(WIKI_FR_API + '?action=query&format=json&list=search&srsearch=' + encodeURIComponent(q) + '&srlimit=3&srnamespace=0&origin=*');
        if (!res.ok) continue;
        const json = await res.json();
        const results = ((json.query || {}).search) || [];
        for (const r of results.slice(0, 2)) {
          try {
            const res2 = await fetch(WIKI_FR_SUMMARY + encodeURIComponent(r.title));
            if (!res2.ok) continue;
            const d = await res2.json();
            if (!d || d.type === 'disambiguation' || !d.extract) continue;
            const norm = (s) => slugify(s || '');
            const hay = norm(d.extract.slice(0, 400));
            const needles = [title, englishTitle].map(norm).filter((n) => n && n !== 'anime');
            const pageSlug = norm(r.title);
            const ok = needles.some((n) => hay.includes(n)) || pageSlug === key || pageSlug.includes(key) || key.includes(pageSlug);
            if (!ok) continue;
            return truncateSummary(d.extract);
          } catch { continue; }
        }
      } catch { continue; }
    }
    return null;
  })();
  summaryCache.set(key, p);
  return p;
}

// Nettoie un titre avant une recherche : enlève « (saison 2) », « Saison 2 »,
// « (season 2) », « Season 2 » — ces suffixes empêchent AniList, Wikipédia
// et les autres bases de retrouver l'anime.
function cleanTitleForSearch(title) {
  return String(title || '')
    .replace(/\s*\(\s*saison\s+\d+\s*\)\s*$/i, '')
    .replace(/\s*\(\s*season\s+\s*\d+\s*\)\s*$/i, '')
    .replace(/\s+saison\s+\d+\s*$/i, '')
    .replace(/\s+season\s+\d+\s*$/i, '')
    // « 2nd Season », « 3rd Season »… (romaji AniList) : même traitement
    // que « Season 2 » (v106) — sinon la saison 2 n'est jamais trouvée.
    .replace(/\s*\(\s*\d+(?:st|nd|rd|th)\s+season\s*\)\s*$/i, '')
    .replace(/\s+\d+(?:st|nd|rd|th)\s+season\s*$/i, '')
    .trim();
}

// Titre de base d'une série (sans marqueur de saison) : cleanTitleForSearch
// + retrait d'un « S2 » / « II » final (v107). Sert aux clés de
// collection, à l'import et à la détection des doublons — jamais aux
// recherches TMDB/Plex, dont les clés gardent leurs suffixes.
function baseTitleFor(title) {
  return cleanTitleForSearch(title || '')
    .replace(/\s+s\d+\s*$/i, '')
    .replace(/\s+(?:ii|iii|iv)\s*$/i, '')
    .replace(/[:·]\s*$/, '')
    .trim();
}
function dupKeyFor(title) {
  return slugify(baseTitleFor(title));
}
// Arcs listés séparément sur AniList mais qui sont des saisons de la
// même série (v110) : regroupés sous la clé de base, avec leur n° de
// saison. Ex. « Tokyo Revengers: Seiya Kessen-hen » (saison 2) et
// « Tenjiku-hen » (saison 3) rejoignent « Tokyo Revengers » (saison 1
// + « S4 » = saison 4). Table explicite : un titre « : <sous-titre> »
// n'est pas toujours une saison (ex. « Fruits Basket: The Final » est
// bien une saison, mais un sous-titre peut aussi être un film ou un
// spin-off), donc on ne devine pas, on liste.
const SERIES_ARC_ALIASES = {
  'tokyo-revengers-seiya-kessen-hen': { base: 'tokyo-revengers', baseTitle: 'Tokyo Revengers', season: 2 },
  'tokyo-revengers-tenjiku-hen': { base: 'tokyo-revengers', baseTitle: 'Tokyo Revengers', season: 3 },
};
function arcAliasFor(title) {
  const k = dupKeyFor(title || '');
  return (k && SERIES_ARC_ALIASES[k]) || null;
}

// Numéro de saison dans un titre : « (saison 2) », « S2 », « season 2 ».
function parseSeasonFromTitle(title) {
  const t = String(title || '');
  const arc = arcAliasFor(t);
  if (arc) return arc.season;
  const m = /\(\s*saison\s+(\d+)\s*\)\s*$/i.exec(t)
    || /\s+saison\s+(\d+)\s*$/i.exec(t)
    || /\s+S(\d+)\s*$/i.exec(t)
    || /\(\s*season\s+(\d+)\s*\)\s*$/i.exec(t)
    || /\s+season\s+(\d+)\s*$/i.exec(t)
    || /\(\s*(\d+)(?:st|nd|rd|th)\s+season\s*\)\s*$/i.exec(t)
    || /\s+(\d+)(?:st|nd|rd|th)\s+season\s*$/i.exec(t);
  if (m) return parseInt(m[1], 10);
  const r = /\s+(II|III|IV)\s*$/i.exec(t);
  if (r) return { II: 2, III: 3, IV: 4 }[r[1].toUpperCase()] || null;
  return null;
}
// Saisons d'un anime et saison en cours, pour la progression par
// saison/épisode (v92). seasons : [{n, eps, air}] de TMDB (tmdb.json) ou
// null. latestEp : n° de l'épisode de la semaine dans les données
// (cumulatif ou relatif selon la série — Adkami mélange les deux).
// Renvoie { seasons: [{n, eps|null}], currentSeason, currentEp,
// currentOffset } : eps est null quand le nombre d'épisodes de la saison
// est inconnu (la saison n'a alors que le bouton « saison vue », sans
// liste d'épisodes) ; currentOffset convertit le n° relatif de la saison
// en cours vers le n° affiché sur les cartes (0 quand l'appli numérote
// déjà comme la saison).
function resolveSeasons(anime, seasons) {
  const latestEp = (anime && anime.episodes != null) ? Number(anime.episodes) : null;
  const hint = parseSeasonFromTitle(anime ? (anime.title_english || anime.title) : '');
  const list = (Array.isArray(seasons) ? seasons : [])
    .filter((x) => x && x.n >= 1 && x.eps > 0)
    .sort((a, b) => a.n - b.n);
  // Modèle cumulatif de TMDB : une seule « saison » qui contient toute la
  // série (ex. Kusuriya : 60 épisodes d'un coup) — ses nombres ne
  // découpent pas les saisons de l'appli, on l'ignore pour les comptes.
  const split = list.length >= 2 || (list.length === 1 && (hint == null || hint === 1));
  const usable = split ? list : [];
  const today = new Date().toISOString().slice(0, 10);
  let current = null;
  let currentOffset = 0;
  if (hint != null) {
    const s = usable.find((x) => x.n === hint);
    if (s && latestEp != null) {
      if (latestEp <= s.eps) {
        current = { season: hint, rel: latestEp };
      } else {
        const prev = usable.filter((x) => x.n < hint).reduce((a, x) => a + x.eps, 0);
        const rel = latestEp - prev;
        current = { season: hint, rel: (rel >= 1 && rel <= s.eps) ? rel : Math.min(latestEp, s.eps) };
        if (rel >= 1 && rel <= s.eps) currentOffset = prev;
      }
    } else {
      current = { season: hint, rel: latestEp };
    }
  }
  if (!current && usable.length && latestEp != null) {
    // Pas de marqueur de saison dans le titre : la saison en cours est la
    // plus récente dont la diffusion a commencé (dates TMDB).
    const aired = usable.filter((x) => !x.air || x.air <= today);
    const cur = aired.length ? aired[aired.length - 1] : usable[usable.length - 1];
    const prev = usable.filter((x) => x.n < cur.n).reduce((a, x) => a + x.eps, 0);
    if (latestEp > prev && latestEp <= prev + cur.eps) {
      current = { season: cur.n, rel: latestEp - prev };
      currentOffset = prev;
    } else if (latestEp <= cur.eps) {
      current = { season: cur.n, rel: latestEp };
    } else {
      current = { season: cur.n, rel: Math.min(latestEp, cur.eps) };
    }
  }
  if (!current && usable.length) current = { season: usable[usable.length - 1].n, rel: null };
  if (!current) current = { season: hint || 1, rel: latestEp };
  // Liste affichée : saisons 1..saison en cours (modèle de l'appli, pas
  // celui de TMDB). Nombre d'épisodes : TMDB quand le découpage est
  // fiable, sinon null (saison vue d'un bloc) ; la saison en cours a
  // toujours une liste, jusqu'au dernier épisode diffusé.
  const shown = [];
  for (let n = 1; n <= current.season; n++) {
    const x = usable.find((y) => y.n === n);
    let eps = x ? x.eps : null;
    if (n === current.season) eps = current.rel != null ? current.rel : (eps || null);
    shown.push({ n, eps });
  }
  return { seasons: shown, currentSeason: current.season, currentEp: current.rel, currentOffset };
}
// N° affiché sur les cartes d'un épisode repéré par saison + n° dans la
// saison (sert à faire avancer « Vu jusqu'à l'ép. X » depuis la fiche).
function appEpNumber(prog, season, rel) {
  if (season === prog.currentSeason) return rel + (prog.currentOffset || 0);
  const prev = (prog.seasons || []).filter((x) => x.n < season && x.eps != null).reduce((a, x) => a + x.eps, 0);
  return prev + rel;
}

// MyAnimeList (via Jikan, gratuit, sans clé) et Kitsu (gratuit, sans clé) :
// deux sources de secours pour le résumé quand ni Wikipédia (français) ni
// AniList (anglais) n'en ont. En anglais, signalé comme tel dans la fiche.
const jikanSynopsisCache = new Map();
async function fetchJikanSynopsis(title) {
  const key = slugify(title || '');
  if (!key || key === 'anime') return null;
  if (jikanSynopsisCache.has(key)) return jikanSynopsisCache.get(key);
  const p = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      let res;
      try {
        res = await fetch('https://api.jikan.moe/v4/anime?q=' + encodeURIComponent(title) + '&limit=3&order_by=members&sort=desc', { signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) return null;
      const json = await res.json();
      for (const a of (json.data || [])) {
        if (!a.synopsis) continue;
        const norm = (s) => slugify(s || '');
        const titles = [a.title, a.title_english, a.title_japanese].map(norm).filter((t) => t && t !== 'anime');
        const ok = titles.some((t) => t === key || t.includes(key) || (t.length >= 10 && key.includes(t)));
        if (!ok) continue;
        return truncateSummary(a.synopsis, 1000);
      }
      return null;
    } catch { return null; }
  })();
  jikanSynopsisCache.set(key, p);
  return p;
}
const kitsuSynopsisCache = new Map();
async function fetchKitsuSynopsis(title) {
  const key = slugify(title || '');
  if (!key || key === 'anime') return null;
  if (kitsuSynopsisCache.has(key)) return kitsuSynopsisCache.get(key);
  const p = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      let res;
      try {
        res = await fetch('https://kitsu.io/api/edge/anime?filter[text]=' + encodeURIComponent(title) + '&page[limit]=3', { headers: { Accept: 'application/vnd.api+json' }, signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) return null;
      const json = await res.json();
      for (const a of (json.data || [])) {
        const at = a.attributes || {};
        if (!at.synopsis) continue;
        const norm = (s) => slugify(s || '');
        const titles = [at.canonicalTitle, at.titles && at.titles.en, at.titles && at.titles.en_jp].map(norm).filter((t) => t && t !== 'anime');
        const ok = titles.some((t) => t === key || t.includes(key) || (t.length >= 10 && key.includes(t)));
        if (!ok) continue;
        return truncateSummary(at.synopsis, 1000);
      }
      return null;
    } catch { return null; }
  })();
  kitsuSynopsisCache.set(key, p);
  return p;
}

// --- Résumés officiels via TMDB (The Movie Database) ---
// Deux chemins : tmdb.json (résumés préparés côté Muse avec la clé gardée
// dans le coffre sécurisé, jamais dans le code) d'abord, puis appel direct
// à TMDB si TMDB_API_KEY est renseignée (clé cliente publique, comme celle
// de Firebase : visible dans le code, TMDB la limite en débit par clé).
// Sans tmdb.json ni clé, la chaîne habituelle (Wikipédia, AniList,
// MyAnimeList, Kitsu) s'applique.
// Résumé officiel d'un anime via TMDB : recherche de la série, puis détails
// en français si possible, sinon en anglais. Renvoie { text, lang } ou null.
const TMDB_API_KEY = '';
const tmdbCache = new Map();
// Résumés TMDB préparés côté Muse (tmdb.json, généré avec la clé API
// gardée dans le coffre sécurisé, jamais dans le code) : une entrée par
// titre de la semaine, en français quand TMDB l'a. Consulté avant tout
// appel direct à TMDB, donc gratuit et instantané.
let bakedTmdbPromise = null;
let bakedTmdbMap = null;
async function loadBakedTmdbMap() {
  try {
    if (!bakedTmdbPromise) {
      bakedTmdbPromise = fetch('tmdb.json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    }
    const baked = await bakedTmdbPromise;
    if (baked && baked.items) bakedTmdbMap = baked.items;
    return bakedTmdbMap;
  } catch (_) {
    return null;
  }
}
// Saisons TMDB d'un anime [{n, eps, air}] ou null (tmdb.json, v92).
function tmdbSeasonsFor(title) {
  const arc = arcAliasFor(title || '');
  const key = arc ? arc.base : slugify(cleanTitleForSearch(title || ''));
  const entry = bakedTmdbMap && bakedTmdbMap[key];
  return (entry && Array.isArray(entry.seasons) && entry.seasons.length) ? entry.seasons : null;
}
// Titre à afficher pour un anime (v114) : en français, le titre
// français TMDB quand tmdb.json le connaît, sinon le titre affiché
// aujourd'hui. Le titre romaji sert à retrouver l'entrée (les clés de
// tmdb.json sont en romaji). Renvoie {main, sub, tip}.
function shownTitle(romajiTitle, displayTitle) {
  const fr = getLang() === 'fr' ? frenchTitleForMap(bakedTmdbMap, romajiTitle) : null;
  return shownTitleFor(displayTitle, romajiTitle, fr, getLang());
}
async function fetchBakedTmdb(searchTitle) {
  try {
    const map = await loadBakedTmdbMap();
    if (!map) return null;
    const arc = arcAliasFor(searchTitle || '');
    const entry = map[arc ? arc.base : slugify(searchTitle || '')];
    if (!entry || !entry.text) return null;
    return { text: entry.text, lang: entry.lang || getSummaryLang() };
  } catch (_) {
    return null;
  }
}
// Pages Plex directes préparées côté Muse (plex.json, généré sans clé
// via l'API publique de recherche Plex) : quand Plex connaît la série,
// le lien Plex mène directement sur sa page (watch.plex.tv/show/<slug>),
// sinon il reste la recherche Plex. Même principe que tmdb.json.
let bakedPlexMap = null;
let bakedPlexPromise = null;
function fetchBakedPlex() {
  if (!bakedPlexPromise) {
    bakedPlexPromise = fetch('plex.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((baked) => {
        bakedPlexMap = (baked && baked.items) || {};
        return bakedPlexMap;
      });
  }
  return bakedPlexPromise;
}
function plexDirectUrl(title) {
  if (!bakedPlexMap) return null;
  const entry = bakedPlexMap[slugify(cleanTitleForSearch(title || ''))];
  return (entry && entry.plex_slug) ? 'https://watch.plex.tv/show/' + entry.plex_slug : null;
}
fetchBakedPlex().then(() => { if (currentView === 'suivis') renderFollowedSection(); });
loadBakedTmdbMap().then(() => {
  // Les titres français arrivent avec tmdb.json : on re-rend les vues
  // qui affichent des titres (v114).
  if (currentView === 'suivis') renderFollowedSection();
  if (currentView === 'collection') renderCollection();
  if (currentView === 'agenda' || currentView === 'today') { renderList(); renderToday(); }
  if (detailCurrent) renderDetailSheet();
  if (trendingMem) renderTrending(trendingMem);
  if (recsMem) renderRecs(recsMem.items);
});

async function fetchTmdbSynopsis(searchTitle) {
  const baked = await fetchBakedTmdb(searchTitle);
  if (baked) return baked;
  if (!TMDB_API_KEY) return null;
  const lang = getSummaryLang();
  const key = slugify(searchTitle || '') + '|' + lang;
  if (tmdbCache.has(key)) return tmdbCache.get(key);
  const p = (async () => {
    try {
      const q = String(searchTitle || '').trim();
      if (!q) return null;
      const searchRes = await fetch('https://api.themoviedb.org/3/search/tv?api_key=' + TMDB_API_KEY + '&query=' + encodeURIComponent(q) + '&language=en-US&include_adult=false&page=1');
      if (!searchRes.ok) return null;
      const searchJson = await searchRes.json();
      const norm = (s) => slugify(s || '');
      const target = norm(q);
      const rawQ = q.toLowerCase();
      const hit = ((searchJson && searchJson.results) || []).find((r) => {
        // Comparaison sur le titre brut (pour les titres 100 % japonais,
        // dont le slug est vide) puis sur les slugs, sans le repli 'anime'
        // de slugify qui ferait correspondre n'importe quel titre.
        const rawNames = [r.name, r.original_name].filter(Boolean).map((s) => String(s).toLowerCase());
        if (rawNames.some((n) => n === rawQ)) return true;
        const names = [r.name, r.original_name].map(norm).filter((n) => n && n !== 'anime');
        return names.some((n) => n === target || n.includes(target) || (target.length >= 8 && target.includes(n)));
      });
      if (!hit) return null;
      const langs = lang === 'fr' ? ['fr-FR', 'en-US'] : ['en-US'];
      for (const l of langs) {
        const detRes = await fetch('https://api.themoviedb.org/3/tv/' + hit.id + '?api_key=' + TMDB_API_KEY + '&language=' + l);
        if (!detRes.ok) continue;
        const det = await detRes.json();
        if (det && det.overview) return { text: truncateSummary(det.overview, 1000), lang: l === 'fr-FR' ? 'fr' : 'en' };
      }
      return null;
    } catch { return null; }
  })();
  tmdbCache.set(key, p);
  return p;
}

// Si la fiche n'a toujours aucune description après AniList, essaie
// MyAnimeList puis Kitsu (en anglais). Ne fait rien si un résumé existe déjà.
async function ensureExtraDescription(anime, searchTitle) {
  try {
    const detail = await fetchAnilistDetail(searchTitle);
    if (detail && !anime.detail) anime.detail = detail;
  } catch { /* AniList indisponible */ }
  if (descriptionFor(anime, anime.detail).text) return;
  const extra = (await fetchJikanSynopsis(searchTitle)) || (await fetchKitsuSynopsis(searchTitle));
  if (extra) anime.extraDescription = extra;
}

// --- Plateforme de streaming : où l'utilisateur regarde ses anime ---
// Les liens des cartes et des suivis — et le clic sur une notification —
// renvoient vers la recherche de l'anime sur cette plateforme (la page de
// la série : le lien direct vers un épisode précis n'existe pas sans
// l'identifiant interne de la plateforme). Exception : Plex, dont la page
// directe de la série est connue via plex.json quand Plex la référence.
// URLs de recherche vérifiées :
// Crunchyroll et ADN testées, Netflix et Prime Video en 200.
const PLATFORMS = {
  crunchyroll: { name: 'Crunchyroll', search: (q) => 'https://www.crunchyroll.com/fr/search?q=' + encodeURIComponent(q) },
  adn: { name: 'ADN', search: (q) => 'https://animationdigitalnetwork.com/video?search=' + encodeURIComponent(q) },
  netflix: { name: 'Netflix', search: (q) => 'https://www.netflix.com/search?q=' + encodeURIComponent(q) },
  prime: { name: 'Prime Video', search: (q) => 'https://www.primevideo.com/search/?phrase=' + encodeURIComponent(q) },
  plex: { name: 'Plex', search: (q) => plexDirectUrl(q) || 'https://watch.plex.tv/search?query=' + encodeURIComponent(q) },
};
const PLATFORM_KEY = 'agenda-anime-platforms';
function getPlatforms() {
  try {
    const raw = localStorage.getItem(PLATFORM_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        const ok = arr.filter((p) => PLATFORMS[p]);
        if (ok.length) return ok;
      }
    }
    // Migration de l'ancien réglage unique (une seule plateforme).
    const old = localStorage.getItem('agenda-anime-platform');
    if (old && PLATFORMS[old]) return [old];
  } catch { /* stockage indisponible */ }
  return ['crunchyroll'];
}
// Première plateforme choisie : c'est elle que le clic sur une
// notification ouvre (une notification ne peut ouvrir qu'une seule page).
function getPlatform() { return getPlatforms()[0] || 'crunchyroll'; }
function platformName(platform) { return (PLATFORMS[platform] || PLATFORMS.crunchyroll).name; }
function platformUrlFor(title, platform) {
  const p = PLATFORMS[platform || getPlatform()] || PLATFORMS.crunchyroll;
  return p.search(title || '');
}
function platformLinksFor(title) {
  return getPlatforms().map((p) =>
    '<a href="' + esc(platformUrlFor(title, p)) + '" target="_blank" rel="noopener">▶ ' + esc(platformName(p)) + ' ↗</a>');
}
function applyPlatform() {
  const selected = getPlatforms();
  document.querySelectorAll('.platform-chip').forEach((b) => b.classList.toggle('active', selected.includes(b.dataset.platform)));
}

// --- Paramètres ---
const COUNTDOWN_KEY = 'agenda-anime-countdowns';
function getCountdowns() {
  try { return localStorage.getItem(COUNTDOWN_KEY) !== 'off'; }
  catch { return true; }
}
function renderSettings() {
  if (setNotifs) setNotifs.checked = getNotifs();
  if (setRemind15) setRemind15.checked = getRemind15();
  if (setMangaNotifs) setMangaNotifs.checked = getMangaNotifs();
  const historyFilters = getHistoryFilters();
  if (setHistoryAnime) setHistoryAnime.checked = historyFilters.anime;
  if (setHistoryManga) setHistoryManga.checked = historyFilters.manga;
  if (setHistoryWebtoon) setHistoryWebtoon.checked = historyFilters.webtoon;
  if (setCountdowns) setCountdowns.checked = getCountdowns();
  renderAccount();
}

function applyNotifs(showFeedback) {
  const on = getNotifs();
  notifBtn.classList.toggle('on', on);
  notifBtn.classList.toggle('off', !on);
  notifBtn.textContent = on ? '🔔' : '🔕';
  notifBtn.setAttribute('aria-pressed', String(on));
  if (setNotifs) setNotifs.checked = on;
  if (showFeedback) {
    notifBtn.classList.remove('ring');
    void notifBtn.offsetWidth; // relance l'animation
    notifBtn.classList.add('ring');
    showToast(on ? t('notifOn') : t('notifOff'));
  }
  renderFollowedSection();
  // Sans demande d'autorisation ici (pas de geste utilisateur garanti) :
  // on ne fait qu'aligner le token si l'autorisation existe déjà.
  syncPushWithSetting(false);
}

// --- Compte Firebase : suivis et réglages synchronisés en ligne ---
// La config est une clé cliente publique par conception ; la sécurité
// vient des règles Firestore (chaque utilisateur ne voit que son doc).
// Si le SDK ne charge pas (hors ligne), tout continue en localStorage.
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBvZtn4JSUIc8qrsbhh94O9BwzF--BQ6nE',
  authDomain: 'agenda-anime-edae1.firebaseapp.com',
  projectId: 'agenda-anime-edae1',
  storageBucket: 'agenda-anime-edae1.firebasestorage.app',
  messagingSenderId: '596936783008',
  appId: '1:596936783008:web:9093883dbda47332c005c5',
};
const accountStatusEl = document.getElementById('accountStatus');
const googleSignInBtn = document.getElementById('googleSignInBtn');
const emailAuthForm = document.getElementById('emailAuthForm');
const accountEmailInput = document.getElementById('accountEmail');
const accountPasswordInput = document.getElementById('accountPassword');
const emailSignUpBtn = document.getElementById('emailSignUpBtn');
const accountMsgEl = document.getElementById('accountMsg');
const signOutBtn = document.getElementById('signOutBtn');
let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;
let cloudUser = null; // utilisateur Firebase connecté (null sinon)
let cloudSyncTimer = null;

try {
  if (typeof firebase !== 'undefined' && firebase.apps) {
    firebaseApp = firebase.apps.length ? firebase.apps[0] : firebase.initializeApp(FIREBASE_CONFIG);
    firebaseAuth = firebase.auth();
    firebaseDb = firebase.firestore();
  }
} catch { /* SDK indisponible : localStorage seul */ }

// --- Notifications push (Firebase Cloud Messaging, gratuit) ---
// La clé VAPID PUBLIQUE est ici (branchée en v51) : elle est publique
// par conception, comme la clé API web Firebase. Le robot GitHub Actions
// envoie ensuite la notification à l'heure de sortie, en lisant les
// tokens dans le document Firestore de l'utilisateur.
const FCM_VAPID_KEY = 'BE1qX-JsKO7oCwCAIFqfs3hFJQhmGCWESJBcMC4bYidlPLIhtEhElQTuLGd_ep-xygNnmqHUjXZcM0GHA8V_lY8';
const FCM_TOKEN_KEY = 'agenda-anime-fcm-token';
let firebaseMessaging = null;

try {
  if (firebaseApp && typeof firebase !== 'undefined' && typeof firebase.messaging === 'function') {
    firebaseMessaging = firebase.messaging();
  }
} catch { /* messaging indisponible : pas de push, l'appli continue */ }

function fcmConfigured() {
  return !!(firebaseMessaging && FCM_VAPID_KEY && FCM_VAPID_KEY !== '___VAPID_KEY___');
}
function pushSupported() {
  try {
    return ('Notification' in window) && ('serviceWorker' in navigator) &&
      typeof firebase !== 'undefined' && typeof firebase.messaging === 'function' &&
      firebase.messaging.isSupported();
  } catch { return false; }
}
function getStoredFcmToken() {
  try { return localStorage.getItem(FCM_TOKEN_KEY) || ''; }
  catch { return ''; }
}
function storeFcmTokenLocally(token) {
  try {
    if (token) localStorage.setItem(FCM_TOKEN_KEY, token);
    else localStorage.removeItem(FCM_TOKEN_KEY);
  } catch { /* stockage indisponible */ }
}

async function savePushTokenToCloud(token) {
  if (!firebaseReady() || !cloudUser || !token) return;
  try {
    await firebaseDb.collection('users').doc(cloudUser.uid).set({
      fcmTokens: firebase.firestore.FieldValue.arrayUnion(token),
    }, { merge: true });
  } catch { /* hors ligne : le token reste en local, on le renverra à la prochaine connexion */ }
}
async function removePushTokenFromCloud(token) {
  if (!firebaseReady() || !cloudUser || !token) return;
  try {
    await firebaseDb.collection('users').doc(cloudUser.uid).set({
      fcmTokens: firebase.firestore.FieldValue.arrayRemove(token),
    }, { merge: true });
  } catch { /* hors ligne : le token restera dans le cloud jusqu'à la prochaine synchro */ }
}

// --- Diagnostic push (v115) : début ---
// Le jeton FCM ne se créait pas sur le téléphone d'Alix (autorisation
// accordée, interrupteur ON, mais ligne d'état bloquée sur « prêtes ») et
// l'erreur de getToken() était avalée silencieusement. On mémorise donc
// l'erreur réelle (code ou message du SDK, jamais inventée) et la ligne
// d'état l'affiche ; la décision du texte est une fonction pure testable.
const PUSH_ERROR_KEY = 'agenda-anime-push-error';
let pushLastError = '';
try { pushLastError = localStorage.getItem(PUSH_ERROR_KEY) || ''; } catch { /* stockage indisponible */ }
function pushErrorText(err) {
  if (!err) return '';
  const raw = (err.code || err.message || String(err) || '').toString();
  return raw.slice(0, 200);
}
function setPushLastError(err) {
  pushLastError = pushErrorText(err);
  try {
    if (pushLastError) localStorage.setItem(PUSH_ERROR_KEY, pushLastError);
    else localStorage.removeItem(PUSH_ERROR_KEY);
  } catch { /* stockage indisponible */ }
}
// Décision pure du texte de statut push : retourne { key, vars? } où key
// est une clé i18n. L'erreur n'est montrée que quand l'autorisation est
// accordée : sinon c'est elle qu'il faut d'abord obtenir.
function pushStatusDecision({ supported, configured, signedIn, permission, notifsOn, token, error }) {
  if (!supported) return { key: 'pushNoBrowser' };
  if (!configured) return { key: 'pushSettingUp' };
  if (!signedIn) return { key: 'pushNeedAccount' };
  if (permission === 'denied') return { key: 'pushBlocked' };
  if (!notifsOn) return { key: 'pushOffSetting' };
  if (permission === 'granted' && token) return { key: 'pushOn' };
  if (permission === 'granted' && error) return { key: 'pushTokenError', vars: { err: error } };
  if (permission === 'granted') return { key: 'pushTokenPending' };
  return { key: 'pushReady' };
}
// --- Diagnostic push (v115) : fin ---

// Récupère (ou renouvelle) le token push de ce téléphone et l'enregistre
// dans le document cloud de l'utilisateur. allowPrompt = vrai seulement
// quand l'utilisateur vient de toucher la cloche ou l'interrupteur :
// la demande d'autorisation doit partir d'un geste, sinon le navigateur
// l'ignore. Sans autorisation, on ne fait rien et l'appli continue.
async function ensurePushToken(allowPrompt) {
  if (!fcmConfigured() || !pushSupported()) { renderPushStatus(); return null; }
  if (!getNotifs()) { renderPushStatus(); return null; }
  try {
    if (Notification.permission === 'default') {
      if (!allowPrompt) { renderPushStatus(); return null; }
      const result = await Notification.requestPermission();
      if (result !== 'granted') { renderPushStatus(); return null; }
    }
    if (Notification.permission !== 'granted') { renderPushStatus(); return null; }
    // v116 : on passe l'enregistrement du service worker de l'appli elle-meme.
    // Sans ca, le SDK enregistre son service worker par defaut aux chemins
    // absolus racine (/firebase-messaging-sw.js), qui n'existent pas :
    // l'appli est dans /agenda-anime/ et getToken() echouait avec
    // « messaging/failed-service-worker-registration ».
    let registration;
    try {
      registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error('service worker non pret (delai depasse)')), 10000)),
      ]);
    } catch (err) {
      setPushLastError(err);
      renderPushStatus();
      return null;
    }
    const token = await firebaseMessaging.getToken({ vapidKey: FCM_VAPID_KEY, serviceWorkerRegistration: registration });
    if (!token) {
      setPushLastError({ message: 'getToken a renvoyé un jeton vide' });
      renderPushStatus();
      return null;
    }
    setPushLastError(null); // succès : on efface l'erreur mémorisée
    const previous = getStoredFcmToken();
    if (previous && previous !== token) await removePushTokenFromCloud(previous);
    storeFcmTokenLocally(token);
    await savePushTokenToCloud(token);
    renderPushStatus();
    return token;
  } catch (err) {
    // v115 : on mémorise l'erreur réelle au lieu de l'avaler — la ligne
    // d'état l'affiche pour comprendre pourquoi le jeton n'arrive pas
    // (clé VAPID, service worker, navigateur, réseau…).
    setPushLastError(err);
    renderPushStatus();
    return null;
  }
}

// Aligne l'inscription push sur le réglage Notifications : activé → on
// (re)demande le token ; coupé → on retire le token du cloud pour ne plus
// recevoir de notification sur ce téléphone.
async function syncPushWithSetting(allowPrompt) {
  if (!fcmConfigured() || !pushSupported()) { renderPushStatus(); return; }
  if (!getNotifs()) {
    const token = getStoredFcmToken();
    if (token) { storeFcmTokenLocally(''); await removePushTokenFromCloud(token); }
    renderPushStatus();
    return;
  }
  await ensurePushToken(allowPrompt);
}

// Message reçu appli ouverte : petite alerte dans l'appli (toast).
if (firebaseMessaging && typeof firebaseMessaging.onMessage === 'function') {
  firebaseMessaging.onMessage((payload) => {
    const data = (payload && payload.data) || {};
    const notif = (payload && payload.notification) || {};
    const title = data.title || notif.title || 'YumeCal';
    const body = data.body || notif.body || '';
    if (body) showToast('🔔 ' + title + ' — ' + body, data.url || '');
  });
}
// Le token peut changer (réinstallation, expiration) : on le renouvelle.
if (firebaseMessaging && typeof firebaseMessaging.onTokenRefresh === 'function') {
  firebaseMessaging.onTokenRefresh(async () => {
    try {
      // v116 : meme service worker que dans ensurePushToken (voir ci-dessus).
      const registration = await navigator.serviceWorker.ready;
      const token = await firebaseMessaging.getToken({ vapidKey: FCM_VAPID_KEY, serviceWorkerRegistration: registration });
      if (token) { storeFcmTokenLocally(token); await savePushTokenToCloud(token); }
    } catch (err) {
      // v115 : on memorise l'erreur pour le diagnostic (la ligne d'etat
      // l'affiche si le jeton n'est pas enregistre) ; on reessaiera au
      // prochain chargement.
      setPushLastError(err);
      renderPushStatus();
    }
  });
}

const pushStatusEl = document.getElementById('pushStatus');
const pushRetryBtn = document.getElementById('pushRetryBtn');
function renderPushStatus() {
  if (!pushStatusEl) return;
  const decision = pushStatusDecision({
    supported: pushSupported(),
    configured: fcmConfigured(),
    signedIn: !!cloudUser,
    permission: (typeof Notification !== 'undefined' && Notification.permission) || 'default',
    notifsOn: getNotifs(),
    token: getStoredFcmToken(),
    error: pushLastError,
  });
  pushStatusEl.textContent = t(decision.key, decision.vars);
  // Bouton « Réessayer » (v115) : visible seulement quand les notifications
  // sont activées mais qu'aucun jeton n'est enregistré et qu'un nouvel
  // essai peut aider (autorisation à obtenir ou jeton à recréer).
  if (pushRetryBtn) {
    pushRetryBtn.hidden = !(
      decision.key === 'pushReady' ||
      decision.key === 'pushTokenPending' ||
      decision.key === 'pushTokenError'
    );
  }
}

function firebaseReady() {
  return !!(firebaseApp && firebaseAuth && firebaseDb);
}

function accountMsg(text) {
  if (accountMsgEl) accountMsgEl.textContent = text || '';
}

function friendlyAuthError(err) {
  const messages = {
    'auth/invalid-email': t('authInvalidEmail'),
    'auth/user-disabled': t('authUserDisabled'),
    'auth/user-not-found': t('authUserNotFound'),
    'auth/wrong-password': t('authWrongPassword'),
    'auth/invalid-credential': t('authWrongCreds'),
    'auth/invalid-login-credentials': t('authWrongCreds'),
    'auth/email-already-in-use': t('authEmailInUse'),
    'auth/weak-password': t('authWeakPassword'),
    'auth/network-request-failed': t('authNetwork'),
    'auth/too-many-requests': t('authTooMany'),
    'auth/popup-closed-by-user': t('authCancelled'),
    'auth/cancelled-popup-request': t('authPopupBusy'),
    'auth/unauthorized-domain': t('authGoogleNotAllowed'),
  };
  if (err && err.code && messages[err.code]) return messages[err.code];
  return t('authRetryLater');
}

function renderAccount() {
  if (!accountStatusEl) return;
  if (!firebaseReady()) {
    accountStatusEl.textContent = t('accountUnavailable');
    if (googleSignInBtn) googleSignInBtn.hidden = true;
    if (emailAuthForm) emailAuthForm.hidden = true;
    if (signOutBtn) signOutBtn.hidden = true;
    renderPushStatus();
    return;
  }
  if (cloudUser) {
    accountStatusEl.textContent = t('accountSignedInAs', { email: cloudUser.email || t('googleAccount') });
    if (googleSignInBtn) googleSignInBtn.hidden = true;
    if (emailAuthForm) emailAuthForm.hidden = true;
    if (signOutBtn) signOutBtn.hidden = false;
  } else {
    accountStatusEl.textContent = t('accountSignedOut');
    if (googleSignInBtn) googleSignInBtn.hidden = false;
    if (emailAuthForm) emailAuthForm.hidden = false;
    if (signOutBtn) signOutBtn.hidden = true;
  }
  renderPushStatus();
  renderProfileButton();
}

// --- Profil : nom affiché, avatar, bouton et menu en haut à droite ---
const DISPLAY_NAME_KEY = 'agenda-anime-display-name';
function getDisplayName() {
  try { const v = localStorage.getItem(DISPLAY_NAME_KEY); if (v) return v; } catch { /* stockage indisponible */ }
  return (cloudUser && cloudUser.displayName) || '';
}
const ANILIST_USER_KEY = 'agenda-anime-anilist-user';
function getAnilistUser() {
  try { return localStorage.getItem(ANILIST_USER_KEY) || ''; } catch { return ''; }
}
function setAnilistUser(name) {
  try { localStorage.setItem(ANILIST_USER_KEY, name); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
function profileInitial() {
  const name = getDisplayName() || (cloudUser && cloudUser.email) || '';
  return (name.trim().charAt(0) || '?').toUpperCase();
}
const AVATAR_PHOTO_KEY = 'agenda-anime-avatar-photo';
function getAvatarPhoto() {
  try { return localStorage.getItem(AVATAR_PHOTO_KEY) || ''; } catch { /* stockage indisponible */ }
  return '';
}
function avatarInnerHtml() {
  const custom = getAvatarPhoto();
  if (custom) return '<img src="' + custom + '" alt="">';
  if (cloudUser && cloudUser.photoURL) return '<img src="' + esc(cloudUser.photoURL) + '" alt="">';
  return esc(profileInitial());
}
function handleProfilePhotoFile(file) {
  if (!file || !file.type || file.type.indexOf('image/') !== 0) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      try { localStorage.setItem(AVATAR_PHOTO_KEY, canvas.toDataURL('image/jpeg', 0.85)); } catch { /* stockage indisponible */ }
      scheduleCloudSave();
      renderProfile();
      showToast(t('profilePhotoSaved'));
    };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}
function removeProfilePhoto() {
  try { localStorage.removeItem(AVATAR_PHOTO_KEY); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
  renderProfile();
}
function renderProfileButton() {
  if (!profileBtn) return;
  if (cloudUser) {
    profileBtn.classList.remove('login-pill');
    profileBtn.classList.add('has-avatar');
    if (profileBtnContent) profileBtnContent.innerHTML = '<span class="profile-avatar">' + avatarInnerHtml() + '</span>';
    profileBtn.setAttribute('aria-label', getDisplayName() || t('profileAria'));
  } else {
    profileBtn.classList.remove('has-avatar');
    profileBtn.classList.add('login-pill');
    if (profileBtnContent) profileBtnContent.innerHTML = '🔑 <span class="login-label">' + esc(t('signInBtn')) + '</span>';
    profileBtn.setAttribute('aria-label', t('signInBtn'));
  }
}
function renderProfileMenu() {
  if (!profileMenu) return;
  const logged = !!cloudUser;
  if (profileMenuHead) profileMenuHead.hidden = !logged;
  if (profileMenuAvatar) profileMenuAvatar.innerHTML = avatarInnerHtml();
  if (profileMenuName) profileMenuName.textContent = logged ? (getDisplayName() || (cloudUser.email || '')) : '';
  if (profileMenuEmail) profileMenuEmail.textContent = logged ? (cloudUser.email || '') : '';
  if (menuSignInBtn) menuSignInBtn.hidden = logged;
  if (menuProfileBtn) menuProfileBtn.hidden = !logged;
  if (menuSignOutBtn) menuSignOutBtn.hidden = !logged;
}
function openProfileMenu() { renderProfileMenu(); if (profileMenu) { profileMenu.hidden = false; if (profileBtn) profileBtn.setAttribute('aria-expanded', 'true'); } }
function closeProfileMenu() { if (profileMenu) { profileMenu.hidden = true; if (profileBtn) profileBtn.setAttribute('aria-expanded', 'false'); } }
function toggleProfileMenu() { if (!profileMenu) return; if (profileMenu.hidden) openProfileMenu(); else closeProfileMenu(); }
function renderProfile() {
  renderAccount();
  if (profileAvatarPreview) profileAvatarPreview.innerHTML = avatarInnerHtml();
  if (profileNameInput && document.activeElement !== profileNameInput) profileNameInput.value = getDisplayName();
  if (profilePhotoRemoveBtn) profilePhotoRemoveBtn.hidden = !getAvatarPhoto();
  renderProfileButton();
}
async function saveProfileName() {
  if (!profileNameInput) return;
  const name = profileNameInput.value.trim().slice(0, 30);
  try { localStorage.setItem(DISPLAY_NAME_KEY, name); } catch { /* stockage indisponible */ }
  if (cloudUser && cloudUser.updateProfile) {
    try { await cloudUser.updateProfile({ displayName: name }); } catch { /* le nom reste en local */ }
  }
  scheduleCloudSave();
  renderProfile();
  showToast(t('profileSaved'));
}

// --- Fusion cloud par entree (v128) : debut ---
// Avant : a la connexion, le cloud remplacait en bloc mangas suivis,
// collection et episodes vus locaux, et chaque sauvegarde reecrivait
// tout le tableau local (dernier ecrivain gagne) : un appareil pouvait
// ecraser les progressions de l'autre (ecart constate chez Alix :
// 87 mangas / 4 454 chapitres sur le telephone contre 86 / 13 202
// dans un autre navigateur). Desormais fusion par entree : union,
// progression = max, metadonnees conservees, retires respectes.
function mergeRemovedLists(a, b) {
  const out = [];
  for (const k of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (typeof k === 'string' && k && !out.includes(k)) out.push(k);
  }
  return out;
}
function mangaEntryMergeKeys(m) {
  const keys = [];
  if (!m) return keys;
  if (typeof m.id === 'string' && m.id) keys.push(m.id);
  if (m.anilistId != null) keys.push('anilist-' + m.anilistId);
  if (m.mangadexId) keys.push(String(m.mangadexId));
  const t1 = normalizeMangaTitle(m.title);
  if (t1) keys.push('title:' + t1);
  const t2 = normalizeMangaTitle(m.titleEnglish);
  if (t2 && t2 !== t1) keys.push('title:' + t2);
  return keys;
}
function mergeTwoMangaEntries(a, b) {
  const pick = (x, y) => (x != null && x !== '' ? x : (y != null && y !== '' ? y : x));
  const chapters = [a.chapters, b.chapters].filter((n) => n != null && isFinite(Number(n))).map(Number);
  const merged = {
    ...b, ...a,
    id: a.id || b.id,
    anilistId: a.anilistId != null ? a.anilistId : (b.anilistId != null ? b.anilistId : null),
    mangadexId: a.mangadexId || b.mangadexId || null,
    title: pick(a.title, b.title) || '',
    titleEnglish: pick(a.titleEnglish, b.titleEnglish) || '',
    cover: pick(a.cover, b.cover) || '',
    progress: Math.max(clampMangaProgress(a.progress), clampMangaProgress(b.progress)),
    dexLatest: Math.max(Number(a.dexLatest) || 0, Number(b.dexLatest) || 0) || null,
    chapters: chapters.length ? Math.max(...chapters) : null,
    year: pick(a.year, b.year) || null,
    status: pick(a.status, b.status) || '',
    source: pick(a.source, b.source) || '',
  };
  merged.mangaMatchFailed = !merged.mangadexId && !!a.mangaMatchFailed && !!b.mangaMatchFailed;
  return merged;
}
function mergeMangaFollowedLists(localList, cloudList, removedKeys) {
  const removed = new Set(Array.isArray(removedKeys) ? removedKeys : []);
  const out = [];
  const byKey = new Map();
  const add = (entry) => {
    if (!entry || typeof entry.id !== 'string' || !entry.id) return;
    const keys = mangaEntryMergeKeys(entry);
    if (keys.some((k) => removed.has(k))) return;
    const found = keys.map((k) => byKey.get(k)).find(Boolean);
    if (found) {
      const merged = mergeTwoMangaEntries(found, entry);
      const idx = out.indexOf(found);
      if (idx >= 0) out[idx] = merged; else out.push(merged);
      // Toutes les clés qui pointaient sur l'ancien objet (id ou titre
      // de l'autre entrée, perdus dans la fusion) doivent suivre vers
      // l'entrée fusionnée, sinon une 3e entrée appariée par une de
      // ces clés fusionnerait avec un objet périmé et sa progression
      // pourrait être perdue (v129).
      for (const [k, v] of byKey) if (v === found) byKey.set(k, merged);
      mangaEntryMergeKeys(merged).forEach((k) => byKey.set(k, merged));
      keys.forEach((k) => byKey.set(k, merged));
    } else {
      const copy = { ...entry, progress: clampMangaProgress(entry.progress) };
      out.push(copy);
      keys.forEach((k) => byKey.set(k, copy));
    }
  };
  (Array.isArray(localList) ? localList : []).forEach(add);
  (Array.isArray(cloudList) ? cloudList : []).forEach(add);
  return out;
}
// Episodes vus : union par serie et par saison (aucune marque perdue).
function mergeWatchedMaps(localMap, cloudMap) {
  const out = {};
  for (const src of [cloudMap, localMap]) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    for (const [slug, seasons] of Object.entries(src)) {
      if (!seasons || typeof seasons !== 'object' || Array.isArray(seasons)) continue;
      const target = out[slug] || (out[slug] = {});
      for (const [season, eps] of Object.entries(seasons)) {
        if (!Array.isArray(eps)) continue;
        const set = new Set([...(target[season] || []), ...eps.filter((n) => isFinite(Number(n))).map(Number)]);
        target[season] = Array.from(set).sort((x, y) => x - y);
      }
    }
  }
  return out;
}
// Collection anime : union par cle, champs non vides conserves,
// genres/tags en union, decoupage de saisons le plus detaille.
function mergeTwoCollectionEntries(a, b) {
  const pick = (x, y) => (x != null && x !== '' ? x : (y != null && y !== '' ? y : x));
  const unionList = (x, y) => Array.from(new Set([
    ...(Array.isArray(x) ? x : []), ...(Array.isArray(y) ? y : []),
  ].filter((v) => typeof v === 'string' && v)));
  const seasonsOf = (e) => (Array.isArray(e.seasons) && e.seasons.length) ? e.seasons : null;
  const sa = seasonsOf(a), sb = seasonsOf(b);
  const sumEps = (l) => (l || []).reduce((acc, s) => acc + (Number(s && s.eps) || 0), 0);
  const seasons = !sa ? sb : !sb ? sa
    : (sb.length > sa.length || (sb.length === sa.length && sumEps(sb) > sumEps(sa)) ? sb : sa);
  const totals = [a.totalEps, b.totalEps].filter((n) => n != null && isFinite(Number(n))).map(Number);
  return {
    ...b, ...a,
    title: pick(a.title, b.title) || '',
    cover: pick(a.cover, b.cover) || '',
    anilistId: a.anilistId != null ? a.anilistId : (b.anilistId != null ? b.anilistId : null),
    totalEps: totals.length ? Math.max(...totals) : null,
    seasons: seasons || null,
    genres: unionList(a.genres, b.genres),
    tags: unionList(a.tags, b.tags),
  };
}
function mergeCollectionMaps(localMap, cloudMap, removedKeys) {
  const removed = new Set(Array.isArray(removedKeys) ? removedKeys : []);
  const out = {};
  for (const src of [cloudMap, localMap]) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    for (const [slug, entry] of Object.entries(src)) {
      if (!entry || typeof entry !== 'object' || removed.has(slug)) continue;
      out[slug] = out[slug] ? mergeTwoCollectionEntries(entry, out[slug]) : { ...entry };
    }
  }
  return out;
}
// --- Fusion cloud par entree (v128) : fin ---

// --- Compaction cloud (v134) : début ---
// Le document users/{uid} a dépassé la limite Firestore de 40 000
// entrées d'index (12 déc. 2026) : Firestore indexe chaque valeur
// feuille des maps/tableaux imbriqués (collection, épisodes vus,
// mangas suivis…). Les gros blocs sont donc écrits en chaînes JSON
// (1 entrée d'index chacun) et les anciens champs imbriqués sont
// supprimés à chaque sauvegarde. Lecture double format : le JSON
// fait foi, l'ancien champ sert de repli (document pas encore migré)
// et d'union de sécurité si un vieil appareil l'a réécrit.
function parseCloudJson(json, fallback) {
  if (typeof json !== 'string' || !json) return fallback;
  try {
    const v = JSON.parse(json);
    return (v && typeof v === 'object') ? v : fallback;
  } catch { return fallback; }
}
function normalizeCloudData(cloud) {
  const c = (cloud && typeof cloud === 'object') ? cloud : {};
  const prefs = Object.assign({}, c.prefs || {});
  const watchedJson = parseCloudJson(prefs.watchedJson, null);
  prefs.watched = watchedJson
    ? mergeWatchedMaps(watchedJson, prefs.watched)
    : prefs.watched;
  const collectionJson = parseCloudJson(prefs.collectionJson, null);
  prefs.collection = collectionJson
    ? mergeCollectionMaps(collectionJson, prefs.collection, prefs.collectionRemoved)
    : prefs.collection;
  const mangaJson = parseCloudJson(prefs.mangaFollowedJson, null);
  prefs.mangaFollowed = mangaJson
    ? mergeMangaFollowedLists(mangaJson, prefs.mangaFollowed, prefs.mangaRemoved)
    : prefs.mangaFollowed;
  const lastSeenJson = parseCloudJson(prefs.lastSeenJson, null);
  if (lastSeenJson) {
    const merged = Object.assign({}, prefs.lastSeen || {});
    for (const [k, v] of Object.entries(lastSeenJson)) {
      merged[k] = Math.max(Number(merged[k]) || 0, Number(v) || 0);
    }
    prefs.lastSeen = merged;
  }
  const seenJson = parseCloudJson(prefs.seenEpisodesJson, null);
  if (Array.isArray(seenJson)) {
    prefs.seenEpisodes = Array.from(new Set([
      ...seenJson,
      ...(Array.isArray(prefs.seenEpisodes) ? prefs.seenEpisodes : []),
    ]));
  }
  const snapshotsJson = parseCloudJson(c.snapshotsJson, null);
  const snapshots = snapshotsJson
    ? Object.assign({}, c.snapshots || {}, snapshotsJson)
    : c.snapshots;
  return Object.assign({}, c, { snapshots, prefs });
}
// Payload d'écriture : gros blocs en chaînes JSON, anciens champs
// imbriqués supprimés (deleteField = FieldValue.delete()). Re-supprimés
// à chaque sauvegarde, au cas où un vieil appareil les réécrirait.
function buildCloudPayload(data, deleteField) {
  const d = (data && typeof data === 'object') ? data : {};
  const prefs = Object.assign({}, d.prefs || {});
  const payloadPrefs = Object.assign({}, prefs, {
    watchedJson: JSON.stringify(prefs.watched || {}),
    watched: deleteField,
    collectionJson: JSON.stringify(prefs.collection || {}),
    collection: deleteField,
    mangaFollowedJson: JSON.stringify(prefs.mangaFollowed || []),
    mangaFollowed: deleteField,
    lastSeenJson: JSON.stringify(prefs.lastSeen || {}),
    lastSeen: deleteField,
    seenEpisodesJson: JSON.stringify(prefs.seenEpisodes || []),
    seenEpisodes: deleteField,
  });
  return Object.assign({}, d, {
    snapshotsJson: JSON.stringify(d.snapshots || {}),
    snapshots: deleteField,
    prefs: payloadPrefs,
  });
}
// --- Compaction cloud (v134) : fin ---

// Données locales complètes, telles qu'on les enregistre dans le cloud.
function collectLocalData() {
  return {
    followed: getFollowed(),
    snapshots: getSnapshots(),
    prefs: {
      notifs: getNotifs() ? 'on' : 'off',
      countdowns: getCountdowns(),
      accent: getAccent(),
      displayName: getDisplayName(),
      avatarPhoto: getAvatarPhoto(),
      platform: getPlatform(),
      platforms: getPlatforms(),
      lang: getLang(),
      remind15: getRemind15(),
      mangaNotifs: getMangaNotifs(),
      historyFilters: getHistoryFilters(),
      mutedNotifs: getMutedNotifs(),
      seenEpisodes: getSeenEpisodes(),
      lastSeen: getLastSeen(),
      watched: getWatched(),
      collection: getCollection(),
      collectionRemoved: getRemovedCollection(),
      anilistUser: getAnilistUser(),
      mangaFollowed: getMangaFollowed(),
      mangaRemoved: getMangaRemoved(),
    },
  };
}

// Écrit les données locales dans le cloud, avec un petit délai
// anti-rebond (on ne réécrit pas à chaque appui).
function scheduleCloudSave() {
  if (!firebaseReady() || !cloudUser) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => { saveToCloud(); }, 800);
}

let cloudSaveInFlight = false;
let cloudSavePending = false;
async function saveToCloud() {
  if (!firebaseReady() || !cloudUser) return;
  if (cloudSaveInFlight) { cloudSavePending = true; return; }
  cloudSaveInFlight = true;
  try {
    // Lecture-fusion-ecriture (v128) : on fusionne d'abord ce que le
    // cloud contient (autre appareil) avec le local, par entree, pour
    // ne jamais ecraser les progressions de l'autre appareil.
    const ref = firebaseDb.collection('users').doc(cloudUser.uid);
    const data = collectLocalData();
    try {
      const snap = await ref.get();
      if (snap.exists) {
        const cloud = normalizeCloudData(snap.data() || {});
        const cp = cloud.prefs || {};
        data.followed = Array.from(new Set([
          ...data.followed,
          ...(Array.isArray(cloud.followed) ? cloud.followed : []),
        ]));
        data.snapshots = Object.assign({}, cloud.snapshots || {}, data.snapshots || {});
        data.prefs.mangaRemoved = mergeRemovedLists(data.prefs.mangaRemoved, cp.mangaRemoved);
        data.prefs.mangaFollowed = mergeMangaFollowedLists(data.prefs.mangaFollowed, cp.mangaFollowed, data.prefs.mangaRemoved);
        data.prefs.collectionRemoved = mergeRemovedLists(data.prefs.collectionRemoved, cp.collectionRemoved);
        data.prefs.collection = mergeCollectionMaps(data.prefs.collection, cp.collection, data.prefs.collectionRemoved);
        data.prefs.watched = mergeWatchedMaps(data.prefs.watched, cp.watched);
        // Convergence locale : l'appareil recupere aussi l'union.
        try {
          localStorage.setItem(MANGA_FOLLOWED_KEY, JSON.stringify(data.prefs.mangaFollowed));
          localStorage.setItem(MANGA_REMOVED_KEY, JSON.stringify(data.prefs.mangaRemoved));
          localStorage.setItem(COLLECTION_KEY, JSON.stringify(data.prefs.collection));
          localStorage.setItem(COLLECTION_REMOVED_KEY, JSON.stringify(data.prefs.collectionRemoved));
          localStorage.setItem(WATCHED_KEY, JSON.stringify(data.prefs.watched));
        } catch { /* stockage indisponible */ }
        if (currentView === 'stats') renderStats();
        if (currentView === 'manga') renderManga();
        if (currentView === 'collection') renderCollection();
      }
    } catch (e) {
      console.warn('[yumecal] lecture cloud impossible, écriture du local tel quel :', e && e.message);
    }
    await ref.set(buildCloudPayload(data, firebase.firestore.FieldValue.delete()), { merge: true });
  } catch (e) {
    // Pas d'alerte visible, mais plus d'échec silencieux invisible :
    // la sauvegarde cloud a échoué, on reste en local et on
    // réessaiera au prochain changement.
    console.warn('[yumecal] sauvegarde cloud échouée (données gardées en local) :', e && e.message);
  }
  finally {
    cloudSaveInFlight = false;
    if (cloudSavePending) { cloudSavePending = false; scheduleCloudSave(); }
  }
}

// À la connexion : si le document cloud n'existe pas, on l'envoie depuis
// le local ; sinon on fusionne (union des suivis, préférences cloud
// prioritaires sauf si absentes), puis on renvoie le résultat.
async function syncFromCloud(user) {
  if (!firebaseReady()) return;
  try {
    const ref = firebaseDb.collection('users').doc(user.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set(buildCloudPayload(collectLocalData(), firebase.firestore.FieldValue.delete()), { merge: true });
      return;
    }
    const cloud = normalizeCloudData(snap.data() || {});
    const local = collectLocalData();
    const mergedIds = Array.from(new Set([
      ...local.followed,
      ...(Array.isArray(cloud.followed) ? cloud.followed : []),
    ]));
    const mergedSnaps = Object.assign({}, cloud.snapshots || {}, local.snapshots || {});
    saveFollowed(mergedIds, mergedSnaps);
    const prefs = cloud.prefs || {};
    if (prefs.notifs === 'on' || prefs.notifs === 'off') {
      try { localStorage.setItem(NOTIF_KEY, prefs.notifs); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.countdowns === 'boolean') {
      try { localStorage.setItem(COUNTDOWN_KEY, prefs.countdowns ? 'on' : 'off'); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.accent === 'string' && prefs.accent) {
      try { localStorage.setItem(THEME_KEY, prefs.accent); } catch { /* stockage indisponible */ }
    }
    if (Array.isArray(prefs.platforms) && prefs.platforms.length) {
      const ok = prefs.platforms.filter((p) => PLATFORMS[p]);
      if (ok.length) {
        try { localStorage.setItem(PLATFORM_KEY, JSON.stringify(ok)); } catch { /* stockage indisponible */ }
      }
    } else if (typeof prefs.platform === 'string' && PLATFORMS[prefs.platform]) {
      try { localStorage.setItem(PLATFORM_KEY, JSON.stringify([prefs.platform])); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.avatarPhoto === 'string' && prefs.avatarPhoto) {
      try { localStorage.setItem(AVATAR_PHOTO_KEY, prefs.avatarPhoto); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.displayName === 'string' && prefs.displayName) {
      try { localStorage.setItem(DISPLAY_NAME_KEY, prefs.displayName); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.anilistUser === 'string' && prefs.anilistUser) {
      try { localStorage.setItem(ANILIST_USER_KEY, prefs.anilistUser); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.remind15 === 'boolean') {
      try { localStorage.setItem(REMIND15_KEY, prefs.remind15 ? 'on' : 'off'); } catch { /* stockage indisponible */ }
    }
    if (typeof prefs.mangaNotifs === 'boolean') {
      try { localStorage.setItem(MANGA_NOTIFS_KEY, prefs.mangaNotifs ? 'on' : 'off'); } catch { /* stockage indisponible */ }
    }
    if (prefs.historyFilters && typeof prefs.historyFilters === 'object') {
      saveHistoryFilters(prefs.historyFilters);
    }
    if (Array.isArray(prefs.mutedNotifs)) {
      try { localStorage.setItem(MUTED_NOTIFS_KEY, JSON.stringify(prefs.mutedNotifs.filter((x) => typeof x === 'string'))); } catch { /* stockage indisponible */ }
    }
    if (Array.isArray(prefs.seenEpisodes)) {
      try { localStorage.setItem(SEEN_EPISODES_KEY, JSON.stringify(prefs.seenEpisodes.filter((x) => typeof x === 'string'))); } catch { /* stockage indisponible */ }
    }
    if (prefs.lastSeen && typeof prefs.lastSeen === 'object' && !Array.isArray(prefs.lastSeen)) {
      try { localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(prefs.lastSeen)); } catch { /* stockage indisponible */ }
    }
    // Fusion par entree (v128) : union local + cloud, progression max,
    // retires respectes. Avant, le cloud remplacait tout en bloc.
    const mergedWatched = mergeWatchedMaps(local.prefs.watched, prefs.watched);
    try { localStorage.setItem(WATCHED_KEY, JSON.stringify(mergedWatched)); } catch { /* stockage indisponible */ }
    const mergedCollectionRemoved = mergeRemovedLists(local.prefs.collectionRemoved, prefs.collectionRemoved);
    try { localStorage.setItem(COLLECTION_REMOVED_KEY, JSON.stringify(mergedCollectionRemoved)); } catch { /* stockage indisponible */ }
    const mergedCollection = mergeCollectionMaps(local.prefs.collection, prefs.collection, mergedCollectionRemoved);
    try { localStorage.setItem(COLLECTION_KEY, JSON.stringify(mergedCollection)); } catch { /* stockage indisponible */ }
    const mergedMangaRemoved = mergeRemovedLists(local.prefs.mangaRemoved, prefs.mangaRemoved);
    try { localStorage.setItem(MANGA_REMOVED_KEY, JSON.stringify(mergedMangaRemoved)); } catch { /* stockage indisponible */ }
    const mergedManga = mergeMangaFollowedLists(local.prefs.mangaFollowed, prefs.mangaFollowed, mergedMangaRemoved);
    try { localStorage.setItem(MANGA_FOLLOWED_KEY, JSON.stringify(mergedManga)); } catch { /* stockage indisponible */ }
    if (typeof prefs.lang === 'string' && (prefs.lang === 'fr' || prefs.lang === 'en')) {
      try { localStorage.setItem(LANG_KEY, prefs.lang); } catch { /* stockage indisponible */ }
    } else if (typeof prefs.summaryLang === 'string' && (prefs.summaryLang === 'fr' || prefs.summaryLang === 'en')) {
      try { localStorage.setItem(LANG_KEY, prefs.summaryLang); } catch { /* stockage indisponible */ }
    }
    applyAccent(getAccent());
    applyPlatform();
    applyLang();
    applyNotifs(false);
    renderList();
    renderFollowedSection();
    renderToday();
    refreshCountdowns();
    updateHistoryBadge();
    if (currentView === 'history') renderHistory({ noFetch: true });
    if (currentView === 'settings') renderSettings();
    await ref.set(buildCloudPayload(collectLocalData(), firebase.firestore.FieldValue.delete()), { merge: true });
  } catch (e) {
    console.warn('[yumecal] synchronisation cloud échouée (données gardées en local) :', e && e.message);
  }
}

async function signInWithGoogle() {
  if (!firebaseReady()) { accountMsg(t('accountUnavailableShort')); return; }
  const provider = new firebase.auth.GoogleAuthProvider();
  // Sur téléphone (et dans l'appli installée), la fenêtre surgissante est
  // peu fiable et peut rester bloquée sur la page Firebase : on passe
  // directement par une redirection Google, qui revient ensuite dans le
  // même onglet (v101).
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (isMobile) {
    try { await firebaseAuth.signInWithRedirect(provider); }
    catch (e) { accountMsg('Connexion Google impossible : ' + friendlyAuthError(e)); }
    return;
  }
  try {
    await firebaseAuth.signInWithPopup(provider);
  } catch (err) {
    // Sur téléphone, la fenêtre surgissante est souvent bloquée : on
    // passe par une redirection vers Google, qui revient ensuite ici.
    if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
      try { await firebaseAuth.signInWithRedirect(provider); }
      catch (e2) { accountMsg('Connexion Google impossible : ' + friendlyAuthError(e2)); }
      return;
    }
    accountMsg('Connexion Google impossible : ' + friendlyAuthError(err));
  }
}

async function signInWithEmail() {
  if (!firebaseReady()) { accountMsg(t('accountUnavailableShort')); return; }
  const email = accountEmailInput ? accountEmailInput.value.trim() : '';
  const password = accountPasswordInput ? accountPasswordInput.value : '';
  if (!email || password.length < 6) {
    accountMsg(t('accountNeedEmailPass'));
    return;
  }
  try {
    await firebaseAuth.signInWithEmailAndPassword(email, password);
    accountMsg('');
  } catch (err) {
    accountMsg('Connexion impossible : ' + friendlyAuthError(err));
  }
}

async function signUpWithEmail() {
  if (!firebaseReady()) { accountMsg(t('accountUnavailableShort')); return; }
  const email = accountEmailInput ? accountEmailInput.value.trim() : '';
  const password = accountPasswordInput ? accountPasswordInput.value : '';
  if (!email || password.length < 6) {
    accountMsg(t('accountNeedEmailPass'));
    return;
  }
  try {
    await firebaseAuth.createUserWithEmailAndPassword(email, password);
    accountMsg('');
  } catch (err) {
    accountMsg(t('accountCreateFail', { err: friendlyAuthError(err) }));
  }
}

async function signOutAccount() {
  if (!firebaseReady()) return;
  // Ce téléphone ne doit plus recevoir les notifications push du compte :
  // on retire son token avant de se déconnecter.
  const token = getStoredFcmToken();
  if (token) { storeFcmTokenLocally(''); removePushTokenFromCloud(token); }
  try { await firebaseAuth.signOut(); } catch { /* déjà déconnecté */ }
  // Les données locales restent sur le téléphone : rien n'est effacé.
  showToast(t('accountSignedOutMsg'));
  renderPushStatus();
}

if (firebaseAuth) {
  firebaseAuth.getRedirectResult().catch((err) => {
    accountMsg('Connexion Google impossible : ' + friendlyAuthError(err));
  });
  firebaseAuth.onAuthStateChanged((user) => {
    const wasConnected = !!cloudUser;
    cloudUser = user || null;
    renderAccount();
    if (user && !wasConnected) {
      syncFromCloud(user);
      // Si les notifications sont déjà autorisées sur ce téléphone, on
      // (re)envoie le token push dans le document cloud.
      syncPushWithSetting(false);
      showToast(t('accountSynced'));
    }
  });
}

if (googleSignInBtn) googleSignInBtn.addEventListener('click', signInWithGoogle);
if (emailAuthForm) emailAuthForm.addEventListener('submit', (e) => {
  e.preventDefault();
  signInWithEmail();
});
if (emailSignUpBtn) emailSignUpBtn.addEventListener('click', signUpWithEmail);
if (signOutBtn) signOutBtn.addEventListener('click', signOutAccount);

let currentDay = readNavState().day; // jour consulté restauré (v125), sinon jour actuel
let currentItems = [];
let langFilter = 'all'; // all | VOSTFR | VF | MULTI
let baseStatus = ''; // Message de fond (total du jour / erreur API) : la ligne
// de statut n'est écrite que par updateStatus(), jamais directement,
// sinon une réponse Jikan tardive écrase le compteur filtré.
// baseStatusFn recalcule baseStatus dans la langue du moment : sans elle,
// la ligne restait en français après un passage en anglais.
let baseStatusFn = null;
function refreshBaseStatus() { if (baseStatusFn) baseStatus = baseStatusFn(); }

// Affiche la ligne de statut : le compteur filtré quand un filtre est actif,
// sinon le message de fond. Appelée à la fin de chaque renderList().
function updateStatus(shownCount) {
  if (langFilter !== 'all') {
    statusEl.textContent = t(shownCount > 1 ? 'shownPlural' : 'shownSingular', { n: shownCount, total: currentItems.length }) +
      (langFilter !== 'all' ? ' (' + langFilter + ')' : '') + '.';
  } else {
    statusEl.textContent = baseStatus;
  }
  statusEl.hidden = !statusEl.textContent.trim();
}

// Langue d'un épisode : lue dans les genres (données Adkami) ou le synopsis.
// Les fiches venues de Jikan n'ont pas de langue : elles ne s'affichent
// que sous le filtre « Toutes ».
function itemLang(a) {
  const names = (a.genres || []).map((g) => String(g.name || '').toUpperCase());
  if (names.includes('MULTI')) return 'MULTI';
  if (names.includes('VF')) return 'VF';
  if (names.includes('VOSTFR')) return 'VOSTFR';
  const syn = (a.synopsis || '').toUpperCase();
  if (syn.includes('MULTI')) return 'MULTI';
  if (/\bVF\b/.test(syn)) return 'VF';
  if (syn.includes('VOSTFR')) return 'VOSTFR';
  return '';
}

function getFollowed() {
  try { return JSON.parse(localStorage.getItem(FOLLOWED_KEY) || '[]'); }
  catch { return []; }
}

function getSnapshots() {
  try { return JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || '{}'); }
  catch { return {}; }
}

function saveFollowed(ids, snapshots) {
  localStorage.setItem(FOLLOWED_KEY, JSON.stringify(ids));
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshots));
  scheduleCloudSave();
}

function isFollowed(malId) {
  return getFollowed().includes(malId);
}

// Id sous lequel un anime est suivi, même s'il s'affiche sous l'id d'une
// autre source (AniList, Jikan ou Adkami) : on compare aussi les titres
// normalisés, pour ne pas afficher « Suivre » sur un anime déjà suivi et
// ne pas créer de doublon dans « Mes anime suivis ».
// Clés d'un anime pour la détection des doublons : titre anglais + titre
// romaji, plus les titres de l'entrée correspondante dans les données de
// la semaine (un même anime peut s'appeler « Tensei shitara Ken deshita »
// dans l'agenda et « Tensei Shitara Ken Deshita 2nd Season » dans les
// Tendances, sans titre anglais en commun) — v107.
function followKeysFor(anime) {
  const keys = new Set();
  for (const t of [anime.title_english, anime.title]) {
    const k = dupKeyFor(t || '');
    if (k && k !== 'anime') keys.add(k);
  }
  const days = (typeof weekData !== 'undefined' && weekData && weekData.days) || {};
  for (const dayItems of Object.values(days)) {
    for (const a of dayItems || []) {
      const ak = dupKeyFor(a.title_english || a.title);
      const ak2 = dupKeyFor(a.title || '');
      if ((ak && keys.has(ak)) || (ak2 && keys.has(ak2))) {
        if (ak && ak !== 'anime') keys.add(ak);
        if (ak2 && ak2 !== 'anime') keys.add(ak2);
      }
    }
  }
  return keys;
}

function storedFollowIdFor(anime) {
  const ids = getFollowed();
  if (ids.includes(anime.mal_id)) return anime.mal_id;
  const snapshots = getSnapshots();
  // Un même anime suivi depuis l'agenda puis depuis les Tendances est
  // reconnu comme déjà suivi, au lieu d'être suivi deux fois (v107).
  const keys = followKeysFor(anime);
  if (!keys.size) return null;
  for (const id of ids) {
    const snap = snapshots[id];
    if (!snap) continue;
    if (keys.has(dupKeyFor(snap.title || '')) || keys.has(dupKeyFor(snap.titleRomaji || ''))) return id;
  }
  return null;
}

// Suivis en double (même anime suivi depuis deux sources, ex. agenda et
// Tendances) : groupés par clés qui se croisent (v107).
function findFollowDuplicates(ids, snapshots) {
  const groups = [];
  for (const id of ids || []) {
    const info = (snapshots && snapshots[id]) || {};
    const keys = followKeysFor({ title: info.titleRomaji || info.title || '', title_english: info.title || '' });
    if (!keys.size) continue;
    let g = groups.find((x) => [...x.keys].some((k) => keys.has(k)));
    if (!g) { g = { keys: new Set(), titles: [] }; groups.push(g); }
    for (const k of keys) g.keys.add(k);
    g.titles.push(info.title || '');
  }
  return groups.filter((g) => g.titles.length > 1).map((g) => g.titles[0]);
}

function isFollowedItem(anime) {
  return storedFollowIdFor(anime) !== null;
}

function removeFollow(malId) {
  const ids = getFollowed();
  const snapshots = getSnapshots();
  const i = ids.indexOf(malId);
  if (i >= 0) ids.splice(i, 1);
  delete snapshots[malId];
  saveFollowed(ids, snapshots);
  renderList();
  renderFollowedSection();
}

function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'anime';
}

// Anime suivis manuellement pour un jour donné, présentés comme des fiches
// (même format que Jikan) pour qu'ils apparaissent aussi dans la liste du jour.
function manualItemsForDay(dayKey) {
  const snapshots = getSnapshots();
  return getFollowed()
    .filter((id) => String(id).startsWith('manual-') && snapshots[id] && snapshots[id].day === dayKey)
    .map((id) => ({
      mal_id: id,
      title: snapshots[id].title,
      title_english: snapshots[id].title,
      images: { jpg: { image_url: '' } },
      broadcast: { time: '' },
      score: null,
      episodes: null,
      genres: [],
      synopsis: t('manualSynopsis'),
      url: '',
      manual: true,
    }));
}

function mergeItems(baseItems, extraItems) {
  const seen = new Set(baseItems.map((a) => String(a.mal_id)));
  return baseItems.concat(extraItems.filter((a) => !seen.has(String(a.mal_id))));
}

function toggleFollow(anime, dayKey) {
  const ids = getFollowed();
  const snapshots = getSnapshots();
  // Un anime peut être suivi sous l'id d'une autre source (ex. suivi sur
  // une fiche AniList puis affiché avec l'id Adkami) : on retrouve l'id
  // enregistré par le titre avant de retirer, et on n'ajoute pas de doublon.
  const existingId = storedFollowIdFor(anime);
  const wasFollowing = existingId !== null;
  if (wasFollowing) {
    const i = ids.indexOf(existingId);
    if (i >= 0) ids.splice(i, 1);
    delete snapshots[existingId];
  } else {
    ids.push(anime.mal_id);
    snapshots[anime.mal_id] = {
      title: anime.title_english || anime.title,
      titleRomaji: anime.title || '',
      image: anime.images && anime.images.jpg ? anime.images.jpg.image_url : '',
      day: dayKey || currentDay,
      url: anime.url || '',
      time: anime.broadcast && anime.broadcast.time ? anime.broadcast.time : '',
    };
  }
  saveFollowed(ids, snapshots);
  renderList();
  renderFollowedSection();
  renderToday();
  // On reste sur la page où on est : plus de bascule automatique vers
  // Suivis quand on suit un anime, juste un petit message de confirmation.
  if (!wasFollowing) showToast(t('toastAdded', { title: anime.title_english || anime.title }));
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function shortSynopsis(text) {
  if (!text) return '';
  return text.length > 160 ? text.slice(0, 157).trim() + '…' : text;
}

async function fetchFromJikan(dayKey) {
  const cacheKey = 'agenda-anime-cache-' + dayKey;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached.ts && Date.now() - cached.ts < CACHE_TTL_MS && Array.isArray(cached.data)) {
        return { items: cached.data, fromCache: true };
      }
    }
  } catch { /* cache illisible : on refait l'appel */ }

  const url = 'https://api.jikan.moe/v4/schedules?filter=' + dayKey + '&sfw=true&limit=25';
  const res = await fetch(url);
  if (!res.ok) throw new Error('API Jikan indisponible (HTTP ' + res.status + ')');
  const json = await res.json();
  const items = Array.isArray(json.data) ? json.data : [];
  try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: items })); } catch { /* stockage plein */ }
  return { items, fromCache: false };
}

// --- AniList : sorties de la semaine en cours, sans relevé manuel ---
// API GraphQL publique, gratuite, sans clé, CORS autorisé (elle marche
// directement depuis le navigateur du téléphone). On demande les
// diffusions de la semaine en cours (lundi-dimanche, fuseau du téléphone)
// avec le numéro d'épisode, l'heure exacte et la cover. Les titres sont
// ceux d'AniList (romaji) : pas de langue VF/VOSTFR/Multi — le filtre de
// langue ne s'applique qu'aux données de data.json (voir itemLang).

// --- Affiches officielles (v135) : début ---
// Certains mini-anime chibi (ONA de 1-2 min, ex. « Maomao no Hitorigoto
// 3rd Season », « Hotaru no Yomeiri: Choitashi ») ont leur propre fiche
// AniList avec une cover chibi. L'utilisateur préfère l'affiche officielle
// de la série principale : on détecte ces mini-anime (format ONA très
// court, ou mention chibi/mini dans le titre ou la description) et on
// prend la cover de la relation parente AniList (série TV principale).
// Overrides vérifiés à la main (slug du mini-anime → affiche officielle
// de la série principale, source Kitsu) en repli si la relation manque.
const COVER_OVERRIDES = {
  'hotaru-no-yomeiri-choitashi': 'https://media.kitsu.app/anime/50471/poster_image/large-9a05f244f74b31ac1d41074ec61d4f38.jpeg',
};
function isMiniChibi(m) {
  if (!m) return false;
  const title = ((m.title && (m.title.romaji || m.title.english)) || '').toLowerCase();
  const desc = String(m.description || '').toLowerCase();
  const shortOna = m.format === 'ONA' && m.duration && m.duration <= 6;
  const labelled = /chibi|mini anime|choitashi/.test(title + ' ' + desc);
  return !!(shortOna || (m.format === 'ONA' && labelled));
}
function preferredCover(m) {
  const own = (m && m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || '';
  if (!isMiniChibi(m)) return own;
  const edges = (m.relations && m.relations.edges) || [];
  const parent = edges.find((e) => e.relationType === 'PARENT' && e.node && e.node.coverImage)
    || edges.find((e) => e.node && e.node.format === 'TV' && (!e.node.duration || e.node.duration > 10) && e.node.coverImage);
  const parentCover = parent && parent.node.coverImage && (parent.node.coverImage.extraLarge || parent.node.coverImage.large);
  if (parentCover) return parentCover;
  const slug = slugify((m.title && (m.title.romaji || m.title.english)) || '');
  return COVER_OVERRIDES[slug] || own;
}
// --- Affiches officielles (v135) : fin ---

const ANILIST_URL = 'https://graphql.anilist.co';
const ANILIST_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 h, comme Jikan
const ANILIST_QUERY = 'query ($start: Int, $end: Int, $page: Int) { Page(page: $page, perPage: 50) { pageInfo { hasNextPage } airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) { airingAt episode media { id idMal isAdult title { romaji english native } coverImage { large extraLarge } duration relations { edges { relationType node { id format duration coverImage { large extraLarge } } } } averageScore description siteUrl startDate { year month day } studios { nodes { name isAnimationStudio } } genres episodes status format } } } }';

function currentWeekBounds() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7), 0, 0, 0, 0);
  const start = Math.floor(monday.getTime() / 1000);
  const mondayKey = monday.getFullYear() + '-' + String(monday.getMonth() + 1).padStart(2, '0') + '-' + String(monday.getDate()).padStart(2, '0');
  return { start, end: start + 7 * 86400, monday, mondayKey };
}

// data.json est frais si sa date de génération est dans la semaine en
// cours (ou le dimanche juste avant, quand le relevé est fait le dimanche
// soir pour la semaine qui commence le lundi). Sinon, c'est la semaine
// précédente : on passe à AniList.
function isDataJsonFresh(dataJson) {
  const g = dataJson && dataJson.generated_at ? String(dataJson.generated_at) : '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(g);
  if (!m) return false;
  const gen = new Date(+m[1], +m[2] - 1, +m[3]);
  const earliest = new Date(currentWeekBounds().monday);
  earliest.setDate(earliest.getDate() - 1);
  return gen >= earliest;
}

function stripHtml(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&apos;/g, "'")
    .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&hellip;/g, '…')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

// Détails d'un anime AniList, pour la fiche détail : description, studio,
// date de première diffusion, genres, nombre total d'épisodes, statut.
function anilistMediaToDetail(m) {
  const studios = (m.studios && m.studios.nodes) || [];
  const main = studios.find((s) => s.isAnimationStudio) || studios[0];
  const sd = m.startDate || {};
  return {
    id: m.id || null,
    description: stripMarkdown(stripHtml(m.description || '')),
    studio: main ? main.name : '',
    startDate: sd.year ? { year: sd.year, month: sd.month || null, day: sd.day || null } : null,
    genres: Array.isArray(m.genres) ? m.genres : [],
    episodesTotal: m.episodes || null,
    status: m.status || '',
    format: m.format || '',
    score: m.averageScore ? +(m.averageScore / 10).toFixed(1) : null,
    // Bande-annonce (YouTube seulement), personnages principaux et anime
    // similaires (recommandations AniList). Absents pour les fiches de la
    // semaine, qui ne demandent pas ces champs : on renvoie vide.
    trailer: (m.trailer && m.trailer.site === 'youtube' && m.trailer.id) ? { id: m.trailer.id, site: 'youtube' } : null,
    characters: ((m.characters && m.characters.edges) || []).filter((e) => e.role === 'MAIN').map((e) => ({ name: e.node && e.node.name ? e.node.name.full : '', image: e.node && e.node.image ? e.node.image.medium : '' })).filter((c) => c.name).slice(0, 10),
    similar: ((m.recommendations && m.recommendations.edges) || []).map((e) => e.node && e.node.mediaRecommendation).filter(Boolean).map((r) => ({ id: r.id, title: (r.title && (r.title.romaji || r.title.english)) || '', image: (r.coverImage && r.coverImage.large) || '', score: r.averageScore ? +(r.averageScore / 10).toFixed(1) : null })).filter((r) => r.title).slice(0, 6),
  };
}

// Une diffusion AniList → une fiche au format de l'appli (même format que
// Jikan / data.json : mal_id, titres, images.jpg.image_url, broadcast.time,
// episodes, genres, synopsis, url). Les heures sont celles du téléphone.
function anilistItemToAppItem(s) {
  const m = s.media || {};
  const titles = m.title || {};
  const title = titles.romaji || titles.english || titles.native || t('untitled');
  const d = new Date(s.airingAt * 1000);
  const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const img = preferredCover(m);
  return {
    mal_id: 'anilist-' + m.id,
    title,
    title_english: titles.english || titles.romaji || title,
    title_japanese: titles.native || '',
    images: { jpg: { image_url: img } },
    broadcast: { time },
    score: m.averageScore ? +(m.averageScore / 10).toFixed(1) : null,
    episodes: s.episode || null,
    genres: [],
    synopsis: stripHtml(m.description || ''),
    url: m.siteUrl || '',
    source: 'anilist',
    detail: anilistMediaToDetail(m),
  };
}

// Recherche d'un anime sur AniList par son titre, pour la fiche détail
// quand les données de la semaine n'ont pas les détails (data.json).
const ANILIST_SEARCH_QUERY = 'query ($s: String) { Media(search: $s, type: ANIME) { id title { romaji english native } description startDate { year month day } studios { nodes { name isAnimationStudio } } genres episodes status format averageScore coverImage { large extraLarge } siteUrl trailer { id site } characters(page: 1, perPage: 12, sort: ROLE) { edges { role node { name { full } image { medium } } } } recommendations(page: 1, perPage: 6, sort: RATING_DESC) { edges { node { mediaRecommendation { id title { romaji english } coverImage { large } averageScore } } } } } }';
const detailCache = new Map(); // slug du titre → promesse des détails
async function fetchAnilistDetail(title) {
  const key = slugify(title || '');
  if (!key || key === 'anime') return null;
  if (detailCache.has(key)) return detailCache.get(key);
  const p = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let res;
      try {
        res = await fetch(ANILIST_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ query: ANILIST_SEARCH_QUERY, variables: { s: title } }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) return null;
      const json = await res.json();
      const m = json.data && json.data.Media;
      return m ? anilistMediaToDetail(m) : null;
    } catch { return null; }
  })();
  detailCache.set(key, p);
  return p;
}

// --- Tendances, fiches enrichies, recommandations ---
// Mini-carte (cover + titre + note) pour les rangées Tendances,
// Recommandations et « Tu aimeras aussi » de la fiche. Un tap ouvre la
// fiche détail de l'anime.
function miniCardHtml(it) {
  const shown = shownTitle(it.title);
  const t = shown.main;
  const img = it.image || '';
  const firstLetter = String(t).trim().charAt(0).toUpperCase() || 'A';
  return '<div class="trend-card" data-mini-id="' + esc(it.id || '') + '" role="button" tabindex="0">' +
    (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<div class="trend-card-fallback"><span>' + esc(firstLetter) + '</span></div>') +
    '<p class="trend-card-title" title="' + esc(shown.tip) + '">' + esc(t) + '</p>' +
    (it.score ? '<p class="trend-card-score">⭐ ' + it.score + '</p>' : '') +
  '</div>';
}
function openMiniCard(it) {
  openDetail({ mal_id: 'anilist-' + it.id, title: it.title, title_english: it.title, images: { jpg: { image_url: it.image || '' } }, score: it.score || null, source: 'anilist', url: 'https://anilist.co/anime/' + it.id }, undefined);
}
function bindMiniCards(row, items) {
  if (!row) return;
  row.querySelectorAll('.trend-card').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-mini-id');
      const it = (items || []).find((x) => String(x.id) === String(id));
      if (it) openMiniCard(it);
    });
  });
}

// Tendances de la semaine (AniList, tri par tendance), en cache 6 h comme
// la semaine AniList, pour ne pas refaire la requête à chaque ouverture.
const ANILIST_TRENDING_QUERY = 'query { Page(page: 1, perPage: 10) { media(sort: TRENDING_DESC, type: ANIME, isAdult: false) { id title { romaji english } coverImage { large } averageScore siteUrl } } }';
const TRENDING_CACHE_KEY = 'agenda-anime-trending';
let trendingMem = null;
async function fetchTrending() {
  if (trendingMem) return trendingMem;
  try {
    const cached = JSON.parse(localStorage.getItem(TRENDING_CACHE_KEY) || 'null');
    if (cached && cached.at && Date.now() - cached.at < ANILIST_CACHE_TTL_MS && Array.isArray(cached.items) && cached.items.length) {
      trendingMem = cached.items;
      return trendingMem;
    }
  } catch { /* pas de cache */ }
  try {
    const res = await fetch(ANILIST_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ query: ANILIST_TRENDING_QUERY }) });
    if (!res.ok) return trendingMem || [];
    const json = await res.json();
    const list = ((json.data && json.data.Page && json.data.Page.media) || []).map((m) => ({
      id: m.id, title: (m.title && (m.title.romaji || m.title.english)) || '', image: (m.coverImage && m.coverImage.large) || '', score: m.averageScore ? +(m.averageScore / 10).toFixed(1) : null, url: m.siteUrl || '',
    })).filter((it) => it.title);
    if (list.length) {
      trendingMem = list;
      try { localStorage.setItem(TRENDING_CACHE_KEY, JSON.stringify({ at: Date.now(), items: list })); } catch { /* stockage indisponible */ }
    }
    return trendingMem || [];
  } catch { return trendingMem || []; }
}
function renderTrending(items) {
  const section = document.getElementById('trendingSection');
  const row = document.getElementById('trendingRow');
  const loading = document.getElementById('trendingLoading');
  if (loading) loading.hidden = true;
  if (!section || !row) return;
  if (!items || !items.length) { section.hidden = true; return; }
  section.hidden = false;
  row.innerHTML = items.map(miniCardHtml).join('');
  bindMiniCards(row, items);
}
async function loadTrending() {
  const loading = document.getElementById('trendingLoading');
  if (loading) loading.hidden = false;
  renderTrending(await fetchTrending());
}

// Recommandations pour les suivis : on agrège les « similaires » AniList
// des anime suivis, sans doublon et sans ceux déjà suivis, meilleurs
// d'abord (un par anime suivi à tour de rôle, pour ne pas laisser un seul
// anime dominer la liste).
function collectRecs(similarLists, followedTitles, max) {
  const seen = new Set();
  const followed = new Set((followedTitles || []).map((t) => slugify(t)));
  const out = [];
  const lists = (similarLists || []).filter(Boolean);
  const limit = max || 10;
  let i = 0, added = true;
  while (out.length < limit && added) {
    added = false;
    for (const list of lists) {
      if (out.length >= limit) break;
      const it = list[i];
      if (!it) continue;
      const key = String(it.id || slugify(it.title));
      if (seen.has(key) || followed.has(slugify(it.title || ''))) continue;
      seen.add(key);
      out.push(it);
      added = true;
    }
    i++;
  }
  return out;
}
let recsMem = null; // { key, items } : recommandations déjà calculées
function renderRecs(items) {
  const section = document.getElementById('recsSection');
  const row = document.getElementById('recsRow');
  const loading = document.getElementById('recsLoading');
  if (loading) loading.hidden = true;
  if (!section || !row) return;
  if (!items || !items.length) { section.hidden = true; return; }
  section.hidden = false;
  row.innerHTML = items.map(miniCardHtml).join('');
  bindMiniCards(row, items);
}
async function loadRecommendations() {
  const ids = getFollowed();
  const section = document.getElementById('recsSection');
  const loading = document.getElementById('recsLoading');
  if (!ids.length) { if (section) section.hidden = true; return; }
  const key = ids.slice().sort().join('|');
  if (recsMem && recsMem.key === key) { renderRecs(recsMem.items); return; }
  if (loading) loading.hidden = false;
  if (section) section.hidden = false;
  const snapshots = getSnapshots();
  const titles = ids.slice(0, 5).map((id) => (snapshots[id] && snapshots[id].title) || '');
  const details = await Promise.all(titles.map((t) => t ? fetchAnilistDetail(cleanTitleForSearch(t)) : Promise.resolve(null)));
  const followedTitles = ids.map((id) => (snapshots[id] && snapshots[id].title) || '');
  const items = collectRecs(details.map((d) => (d && d.similar) || []), followedTitles, 10);
  recsMem = { key, items };
  renderRecs(items);
}

let anilistWeekMem = null; // { key, days } : semaine déjà récupérée en mémoire

// Semaine en cours via AniList : { days: { monday: [...], ... } }.
// En cache 6 h (localStorage + mémoire) pour ne pas refaire 4-5 requêtes
// à chaque changement de jour. Lève une exception si AniList ne répond pas.
async function fetchAnilistWeek() {
  const bounds = currentWeekBounds();
  if (anilistWeekMem && anilistWeekMem.key === bounds.mondayKey) return { days: anilistWeekMem.days };
  const cacheKey = 'agenda-anime-anilist-week-v135-' + bounds.mondayKey;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached.ts && Date.now() - cached.ts < ANILIST_CACHE_TTL_MS && cached.days) {
        anilistWeekMem = { key: bounds.mondayKey, days: cached.days };
        return { days: cached.days };
      }
    }
  } catch { /* cache illisible : on refait l'appel */ }

  const days = { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] };
  let page = 1;
  let hasNext = true;
  while (hasNext && page <= 8) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let res;
    try {
      res = await fetch(ANILIST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ query: ANILIST_QUERY, variables: { start: bounds.start, end: bounds.end, page } }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error('AniList indisponible (HTTP ' + res.status + ')');
    const json = await res.json();
    if (json.errors) throw new Error('AniList : ' + ((json.errors[0] && json.errors[0].message) || t('unknownError')));
    const pageData = (json.data && json.data.Page) || {};
    const list = Array.isArray(pageData.airingSchedules) ? pageData.airingSchedules : [];
    list.forEach((s) => {
      const m = s.media;
      if (!m || m.isAdult) return; // on garde l'appli tout public, comme le filtre sfw de Jikan
      const d = new Date(s.airingAt * 1000);
      const dayKey = DAYS[JS_DAY_TO_INDEX[d.getDay()]].key;
      days[dayKey].push(anilistItemToAppItem(s));
    });
    hasNext = !!(pageData.pageInfo && pageData.pageInfo.hasNextPage);
    page += 1;
  }
  try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), days })); } catch { /* stockage plein */ }
  anilistWeekMem = { key: bounds.mondayKey, days };
  return { days };
}

// --- Heures AniList (v132) : début ---
// Les heures de data.json (agenda Adkami) sont parfois en retard sur la
// vraie diffusion (ex. Seitokai ni mo Ana wa Aru! ép. 10 annoncé 18:00
// alors qu'il sort à 16:30 heure de Paris). Le robot notifications suit
// déjà AniList : on fusionne donc les heures réelles AniList dans la
// semaine data.json, sans rien changer d'autre (titres, covers, langue
// VF/VOSTFR/Multi et mal_id Adkami conservés, aucune entrée ajoutée).
const AIRING_DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function normalizeAiringTitle(title) {
  return String(title || '')
    .replace(/½/g, ' 1/2 ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b\d+(st|nd|rd|th) season\b/g, ' ')
    .replace(/\bseason \d+\b/g, ' ')
    .replace(/\bs\d+\b/g, ' ')
    .replace(/\s+(ii|iii|iv)$/, '')
    .replace(/\s+/g, ' ').trim();
}

function airingTitleKeys(item) {
  const keys = new Set();
  [item && item.title, item && item.title_english].forEach((title) => {
    const key = normalizeAiringTitle(title);
    if (key) keys.add(key);
  });
  return keys;
}

// Fusion pure : semaine data.json + semaine AniList (même format d'items,
// broadcast.time déjà en heure locale) -> { days, changed }. Appariement
// par titre normalisé (romaji ou anglais). Trois passes, de la plus sûre
// à la plus tolérante : (1) numéro d'épisode identique des deux côtés ;
// (2) épisode inconnu d'un côté, titre seul ; (3) numérotations
// différentes (cumulatif Adkami contre relatif saison AniList, ex.
// Ranma 1/2 S3 ép. 35 contre ép. 11) seulement si le titre correspond à
// exactement UNE entrée data.json et UNE diffusion AniList dans la
// semaine. Une diffusion AniList ne sert jamais à deux entrées. Si la
// diffusion tombe un autre jour, l'entrée est déplacée (une seule fois,
// sans doublon). Aucune entrée data.json n'est supprimée ni ajoutée :
// le total de la semaine est conservé. Sans correspondance, l'entrée
// Adkami est inchangée. Les entrées d'origine ne sont pas modifiées.
function mergeAiringTimes(dataDays, anilistDays) {
  const data = dataDays || {};
  const anilist = anilistDays || {};
  const candidates = [];
  AIRING_DAY_ORDER.forEach((day) => {
    (Array.isArray(anilist[day]) ? anilist[day] : []).forEach((item) => {
      const time = item && item.broadcast && item.broadcast.time ? String(item.broadcast.time) : '';
      if (!time) return;
      candidates.push({
        day,
        time,
        episode: item.episodes != null ? Number(item.episodes) : null,
        keys: airingTitleKeys(item),
        used: false,
      });
    });
  });
  const dayOrder = AIRING_DAY_ORDER.concat(
    Object.keys(data).filter((d) => !AIRING_DAY_ORDER.includes(d)));
  const entries = [];
  dayOrder.forEach((day) => {
    (Array.isArray(data[day]) ? data[day] : []).forEach((item) => {
      entries.push({
        day,
        item,
        keys: airingTitleKeys(item),
        episode: item && item.episodes != null ? Number(item.episodes) : null,
        match: null,
      });
    });
  });
  const titleMatches = (entry, cand) => {
    let hit = false;
    entry.keys.forEach((key) => { if (cand.keys.has(key)) hit = true; });
    return hit;
  };
  // Comptes d'unicité par titre, calculés avant toute passe : combien
  // d'entrées data.json et de diffusions AniList partagent le titre.
  entries.forEach((entry) => {
    entry.candMatches = candidates.filter((cand) => titleMatches(entry, cand));
  });
  candidates.forEach((cand) => {
    cand.entryMatches = entries.filter((entry) => titleMatches(entry, cand));
  });
  const runPass = (accept) => {
    entries.forEach((entry) => {
      if (entry.match) return;
      let best = null;
      let bestScore = -1;
      entry.candMatches.forEach((cand) => {
        if (cand.used || !accept(entry, cand)) return;
        const score = cand.day === entry.day ? 1 : 0;
        if (score > bestScore) { best = cand; bestScore = score; }
      });
      if (best) {
        entry.match = best;
        best.used = true;
      }
    });
  };
  // (1) Épisode identique des deux côtés.
  runPass((entry, cand) => entry.episode != null && cand.episode != null
    && entry.episode === cand.episode);
  // (2) Épisode inconnu d'un côté : titre seul (comportement v132),
  // seulement si l'appariement reste sans ambiguïté d'usage.
  runPass((entry, cand) => entry.episode == null || cand.episode == null);
  // (3) Numérotations différentes (cumulatif contre relatif saison) :
  // titre unique des deux côtés, sinon on ne devine pas.
  runPass((entry, cand) => entry.candMatches.length === 1
    && cand.entryMatches.length === 1);
  const days = {};
  AIRING_DAY_ORDER.forEach((day) => { days[day] = []; });
  Object.keys(data).forEach((day) => { if (!days[day]) days[day] = []; });
  let changed = 0;
  entries.forEach((entry) => {
    const best = entry.match;
    const oldTime = entry.item && entry.item.broadcast && entry.item.broadcast.time
      ? String(entry.item.broadcast.time) : '';
    if (best && (best.time !== oldTime || best.day !== entry.day)) {
      days[best.day].push(Object.assign({}, entry.item, {
        broadcast: Object.assign({}, entry.item.broadcast || {}, { time: best.time }),
      }));
      changed += 1;
    } else {
      days[entry.day].push(entry.item);
    }
  });
  return { days, changed };
}
// --- Heures AniList (v132) : fin ---

let alignedWeekCache = null; // { key, days } : semaine data.json déjà alignée sur AniList
let airingAlignAttemptedKey = '';
let weekSource = ''; // 'data' (data.json) ou 'anilist' (semaine AniList complète)

function airingAlignKey(dataJson) {
  return currentWeekBounds().mondayKey + '|' + ((dataJson && dataJson.generated_at) || '');
}

// En arrière-plan, une fois par semaine/session : récupère la semaine
// AniList (cache 6 h existant) et applique ses heures réelles à la
// semaine data.json affichée. Échec AniList = silence total, heures
// Adkami conservées. Re-rend les vues sans toucher à la navigation.
async function alignWeekTimesWithAnilist(dataJson) {
  const key = airingAlignKey(dataJson);
  if (airingAlignAttemptedKey === key) return;
  airingAlignAttemptedKey = key;
  try {
    const week = await fetchAnilistWeek();
    const merged = mergeAiringTimes(dataJson.days || {}, week.days || {});
    alignedWeekCache = { key, days: merged.days };
    if (!merged.changed || weekSource !== 'data') return;
    weekData = { days: merged.days, generated_at: dataJson.generated_at || '' };
    currentItems = mergeItems(
      Array.isArray(weekData.days[currentDay]) ? weekData.days[currentDay] : [],
      manualItemsForDay(currentDay));
    renderList();
    renderToday();
    renderFollowedSection();
    refreshCountdowns();
    updateHistoryBadge();
    if (currentView === 'history' && typeof renderHistory === 'function') renderHistory({ noFetch: true });
  } catch { /* AniList injoignable : comportement actuel inchangé */ }
}

// data.json est la source de secours, chargée D'ABORD : l'appli affiche
// ses données immédiatement, même si l'API Jikan ne répond pas.
async function fetchDataJson() {
  try {
    const res = await fetch('data.json?v=6');
    if (!res.ok) return { days: {} };
    const json = await res.json();
    return { days: json.days || {}, generated_at: json.generated_at || '' };
  } catch { return { days: {} }; }
}

function renderDays() {
  daysNav.innerHTML = '';
  DAYS.forEach((d) => {
    const btn = document.createElement('button');
    btn.className = 'day-btn' + (d.key === currentDay ? ' active' : '');
    btn.textContent = dayShort(d.key);
    btn.setAttribute('aria-label', dayFull(d.key));
    btn.addEventListener('click', () => {
      currentDay = d.key;
      saveNavState();
      // Le filtre de langue reste tel quel quand on change de jour : si
      // VF est choisi, il reste sur VF (pareil pour VOSTFR et Multi).
      renderDays();
      loadDay();
    });
    daysNav.appendChild(btn);
  });
}

function renderList() {
  let items = currentItems;
  if (langFilter !== 'all') items = items.filter((a) => itemLang(a) === langFilter);
  // Cartes triées par heure de sortie, comme dans « Sort aujourd'hui ».
  items = items.slice().sort((a, b) => timeMinutes(a) - timeMinutes(b));

  dayTitleEl.textContent = t('releasesDay', { day: dayLabel(currentDay) }) + (langFilter !== 'all' ? ' · ' + langFilter : '');
  animeListEl.innerHTML = '';
  emptyMsgEl.hidden = items.length > 0;

  items.forEach((a, i) => {
    const li = document.createElement('li');
    li.style.animationDelay = Math.min(i, 12) * 40 + 'ms';
    const img = a.images && a.images.jpg ? a.images.jpg.image_url : '';
    const title = a.title_english || a.title || t('untitled');
    const shown = shownTitle(a.title, title);
    const timeRaw = a.broadcast && a.broadcast.time ? a.broadcast.time : '';
    const lang = itemLang(a);
    const langTxt = lang === 'MULTI' ? 'Multi' : lang;
    const epPill = (a.episodes && timeRaw)
      ? epShort(a.episodes) + ' • ' + timeRaw + (langTxt ? ' • ' + langTxt : '')
      : (timeRaw || t('timeNotGiven'));
    const score = a.score ? '⭐ ' + a.score : t('scoreDash');
    const eps = a.episodes ? t('episodesCount', { n: a.episodes }) : t('episodesDash');
    const genres = (a.genres || []).map((g) => g.name).join(' · ');
    const following = isFollowedItem(a);

    // Grille avec covers : la cover (image quand elle existe, sinon
    // dégradé + première lettre du titre) est en haut de la carte.
    // Taper sur la carte bascule le suivi — pas d'image inventée.
    li.className = 'card' + (following ? ' followed' : '');
    li.tabIndex = 0;
    li.setAttribute('role', 'button');
    li.setAttribute('aria-pressed', String(following));
    li.setAttribute('aria-label', t(following ? 'cardAriaFollowed' : 'cardAriaNotFollowed', { title: shown.main }));
    const firstLetter = shown.main.trim().charAt(0).toUpperCase() || 'A';
    // Fallback onerror : si la cover ne charge pas (ex. image.adkami.com
    // protégé par Cloudflare côté navigateur), on masque l'image cassée et
    // on affiche le dégradé + initiale — jamais de carte vide.
    const fallbackDiv = '<div class="cover cover-fallback" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
    const cover = img
      ? '<img class="cover" src="' + esc(img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' + fallbackDiv.replace('class="cover cover-fallback"', 'class="cover cover-fallback" style="display:none"')
      : fallbackDiv;

    li.innerHTML =
      '<span class="follow-badge" aria-hidden="true">' + t('followingBtn') + '</span>' +
      cover +
      '<div class="card-body">' +
        '<h3>' + esc(shown.main) + '</h3>' +
        (shown.sub ? '<p class="card-title-sub">' + esc(shown.sub) + '</p>' : '') +
        '<p class="meta">' + esc(epPill) + '</p>' +
        (genres ? '<p class="genres">' + esc(genres) + '</p>' : '') +
        (a.synopsis ? '<p class="synopsis">' + esc(shortSynopsis(a.synopsis)) + '</p>' : '') +
        '<div class="card-actions">' +
          '<button class="follow-btn' + (following ? ' following' : '') + '" data-mal="' + a.mal_id + '">' +
            (following ? t('followingBtn') : t('followBtn')) +
          '</button>' +
          (a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + (a.source === 'anilist' ? 'AniList ↗' : 'MyAnimeList ↗') + '</a>' : '') +
        '</div>' +
      '</div>';

    // Taper n'importe où sur la carte (cover comprise) ouvre la fiche,
    // sauf sur les liens (MyAnimeList / plateforme) qui gardent leur action.
    // Le bouton Suivre garde son action (il ne déclenche pas la fiche).
    li.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      openDetail(a, currentDay);
    });
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDetail(a, currentDay);
      }
    });
    li.querySelector('.follow-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFollow(a);
    });
    animeListEl.appendChild(li);
  });
  updateStatus(items.length);
}

// Heure de diffusion d'un anime suivi : celle enregistrée quand on l'a
// suivi, sinon on la retrouve dans les données de la semaine par son titre.
// Heure de diffusion d'un suivi : l'heure enregistrée d'abord, sinon celle
// de la semaine en cours, retrouvée par mal_id (stable quand le titre
// change, ex. « Tensei Ken » corrigé en « Tensei shitara Ken deshita » en
// v67), puis par titre comme avant.
function findAirTime(info, id) {
  // L'heure de la semaine en cours d'abord (alignée sur AniList, v132) :
  // celle figée dans le suivi au moment du « Suivre » peut être l'ancienne
  // heure Adkami. Recherche par id sur toute la semaine, l'entrée a pu
  // changer de jour après alignement.
  const days = weekData.days || {};
  if (id) {
    for (const d of DAYS) {
      const byId = (days[d.key] || []).find((a) => String(a.mal_id) === String(id));
      if (byId && byId.broadcast && byId.broadcast.time) return byId.broadcast.time;
    }
  }
  const items = (days[info.day] || []);
  // Titre exact d'abord, puis titre normalisé (les titres AniList en romaji
  // peuvent différer légèrement des titres Adkami).
  const slug = slugify(info.title);
  const hit = items.find((a) => (a.title_english || a.title) === info.title || a.title === info.title)
    || items.find((a) => slugify(a.title_english || a.title) === slug && slug !== 'anime')
    || items.find((a) => {
      const s = slugify(a.title_english || a.title);
      return s !== 'anime' && slug !== 'anime' && (s.includes(slug) || slug.includes(s));
    });
  if (hit && hit.broadcast && hit.broadcast.time) return hit.broadcast.time;
  return info.time || '';
}

// Tri des suivis : 'time' (prochaine sortie, défaut) ou 'name' (A → Z).
// Choix conservé dans le téléphone, comme le filtre de langue.
const FOLLOWED_SORT_KEY = 'agenda-anime-followed-sort';
function getFollowedSort() {
  try {
    const mode = localStorage.getItem(FOLLOWED_SORT_KEY);
    return mode === 'name' || mode === 'aired' || mode === 'day' || mode === 'all' ? mode : 'time';
  } catch { return 'time'; }
}
function setFollowedSort(mode) {
  try { localStorage.setItem(FOLLOWED_SORT_KEY, mode === 'name' || mode === 'aired' || mode === 'day' || mode === 'all' ? mode : 'time'); } catch { /* stockage indisponible */ }
  renderFollowedSection();
}

// Heure de la PROCHAINE sortie d'un suivi (en ms), ou Infinity si on ne
// la connaît pas (anime ajouté manuellement sans horaire) : ces derniers
// vont en fin de liste.
function nextAirTimeFor(info, id) {
  if (!info || !info.day) return Infinity;
  const t = findAirTime(info, id);
  if (!t) return Infinity;
  return nextAirDate(info.day, t).getTime();
}

// Épisode de la semaine déjà diffusé pour un suivi (horaire connu et passé).
function isAired(info, id) {
  if (!info || !info.day) return false;
  const t = findAirTime(info, id);
  return Boolean(t) && episodeAiredThisWeek(info.day, t);
}

function renderFollowedSection() {
  const snapshots = getSnapshots();
  const ids = getFollowed();
  if (suivisCountEl) suivisCountEl.textContent = ids.length ? '(' + ids.length + ')' : '';
  if (suivisEmptyEl) suivisEmptyEl.hidden = ids.length > 0;
  followedListEl.innerHTML = '';
  // Même anime suivi deux fois (agenda + Tendances, ex. Tensei) : on
  // l'affiche en haut de la liste pour qu'il soit retiré (v107).
  const dupTitles = findFollowDuplicates(ids, snapshots);
  if (dupTitles.length) {
    const warn = document.createElement('div');
    warn.className = 'followed-dup-warn';
    warn.textContent = t('dupWarning', { titles: dupTitles.join(', ') });
    followedListEl.appendChild(warn);
  }
  const notifsOn = getNotifs();
  const today = todayKey();
  // Un titre peut changer dans les données (ex. « Tensei Ken » corrigé en
  // « Tensei shitara Ken deshita » en v67) : on remet le suivi à jour par
  // mal_id, stable, pour que l'horaire, le tri et le résumé TMDB suivent
  // le nouveau titre. L'horaire est aussi recopié dans le suivi quand il
  // manquait, pour ne plus dépendre de la recherche par titre.
  let healedSnapshots = false;
  ids.forEach((id) => {
    const info = snapshots[id];
    if (!info || !info.day) return;
    // Recherche sur toute la semaine : après alignement AniList (v132),
    // l'entrée a pu changer de jour et d'heure ; le suivi suit.
    let hit = null;
    let hitDay = '';
    for (const d of DAYS) {
      const found = (weekData.days[d.key] || []).find((a) => String(a.mal_id) === String(id));
      if (found) { hit = found; hitDay = d.key; break; }
    }
    if (!hit) return;
    const newTitle = hit.title_english || hit.title;
    if (newTitle && newTitle !== info.title) { info.title = newTitle; healedSnapshots = true; }
    if (hitDay && info.day !== hitDay) { info.day = hitDay; healedSnapshots = true; }
    if (hit.broadcast && hit.broadcast.time && info.time !== hit.broadcast.time) { info.time = hit.broadcast.time; healedSnapshots = true; }
  });
  if (healedSnapshots) saveFollowed(ids, snapshots);
  // Tri des suivis (v102) : « Prochaine sortie » ne montre que les
  // épisodes pas encore sortis, « Sortis » que ceux déjà sortis, « Tout »
  // les montre tous (à venir d'abord, sortis ensuite). « Nom » et
  // « Par jour » montrent tout aussi. Égalité : le nom départage.
  const sortMode = getFollowedSort();
  let visibleIds = ids.slice();
  if (sortMode === 'time') visibleIds = visibleIds.filter((id) => !isAired(snapshots[id] || {}, id));
  else if (sortMode === 'aired') visibleIds = visibleIds.filter((id) => isAired(snapshots[id] || {}, id));
  const sortedIds = visibleIds.sort((a, b) => {
    const infoA = snapshots[a] || {};
    const infoB = snapshots[b] || {};
    const tA = String(infoA.title || '');
    const tB = String(infoB.title || '');
    const nextA = nextAirTimeFor(infoA, a);
    const nextB = nextAirTimeFor(infoB, b);
    if (sortMode === 'day') {
      // Par jour : de lundi à dimanche, puis par heure de diffusion, puis
      // par nom. Sans jour connu, en fin de liste.
      const dA = DAYS.findIndex((d) => d.key === infoA.day);
      const dB = DAYS.findIndex((d) => d.key === infoB.day);
      const dayA = dA < 0 ? 7 : dA;
      const dayB = dB < 0 ? 7 : dB;
      if (dayA !== dayB) return dayA - dayB;
      if (nextA !== nextB) return nextA - nextB;
      return tA.localeCompare(tB, 'fr');
    }
    if (sortMode === 'aired') {
      // Sortis : le plus récemment sorti d'abord ; sans horaire, en fin.
      if (nextA === Infinity && nextB === Infinity) return tA.localeCompare(tB, 'fr');
      if (nextA === Infinity) return 1;
      if (nextB === Infinity) return -1;
      if (nextA !== nextB) return nextB - nextA;
      return tA.localeCompare(tB, 'fr');
    }
    if (sortMode === 'name') {
      const byName = tA.localeCompare(tB, 'fr');
      if (byName !== 0) return byName;
      return nextA - nextB;
    }
    if (sortMode === 'all') {
      // Tout : à venir d'abord (le plus proche), puis sortis (le plus
      // récent d'abord), puis sans horaire.
      const gA = isAired(infoA, a) ? 1 : 0;
      const gB = isAired(infoB, b) ? 1 : 0;
      if (gA !== gB) return gA - gB;
      if (gA === 1) {
        if (nextA === Infinity && nextB === Infinity) return tA.localeCompare(tB, 'fr');
        if (nextA === Infinity) return 1;
        if (nextB === Infinity) return -1;
        if (nextA !== nextB) return nextB - nextA;
        return tA.localeCompare(tB, 'fr');
      }
      if (nextA !== nextB) return nextA - nextB;
      return tA.localeCompare(tB, 'fr');
    }
    // 'time' : prochaines sorties d'abord (le plus proche), sans horaire
    // en fin de liste.
    if (nextA !== nextB) return nextA - nextB;
    return tA.localeCompare(tB, 'fr');
  });
  // État des boutons de tri + note selon le tri choisi.
  if (sortByTimeBtn) {
    sortByTimeBtn.classList.toggle('active', sortMode === 'time');
    sortByTimeBtn.setAttribute('aria-pressed', String(sortMode === 'time'));
  }
  if (sortByNameBtn) {
    sortByNameBtn.classList.toggle('active', sortMode === 'name');
    sortByNameBtn.setAttribute('aria-pressed', String(sortMode === 'name'));
  }
  if (sortByAiredBtn) {
    sortByAiredBtn.classList.toggle('active', sortMode === 'aired');
    sortByAiredBtn.setAttribute('aria-pressed', String(sortMode === 'aired'));
  }
  if (sortByDayBtn) {
    sortByDayBtn.classList.toggle('active', sortMode === 'day');
    sortByDayBtn.setAttribute('aria-pressed', String(sortMode === 'day'));
  }
  if (sortByAllBtn) {
    sortByAllBtn.classList.toggle('active', sortMode === 'all');
    sortByAllBtn.setAttribute('aria-pressed', String(sortMode === 'all'));
  }
  // Message quand le filtre ne montre rien (ex. tout est déjà sorti).
  if (suivisFilteredEmptyEl) {
    const noneVisible = ids.length > 0 && sortedIds.length === 0;
    suivisFilteredEmptyEl.hidden = !noneVisible;
    if (noneVisible) suivisFilteredEmptyEl.textContent = sortMode === 'aired' ? t('suivisNoneAired') : t('suivisNoneUpcoming');
  }
  // Bouton tout couper / tout activer les notifications des suivis.
  if (muteAllBtn) {
    const allMuted = ids.length > 0 && ids.every((x) => isNotifMuted(x));
    muteAllBtn.textContent = allMuted ? t('muteAllOn') : t('muteAllOff');
    muteAllBtn.hidden = ids.length === 0;
  }
  sortedIds.forEach((id) => {
    const info = snapshots[id] || { title: 'Anime #' + id };
    const shown = shownTitle(info.titleRomaji || info.title, info.title);
    const muted = isNotifMuted(id);
    const li = document.createElement('li');
    const firstLetter = String(shown.main || 'A').trim().charAt(0).toUpperCase() || 'A';
    // Petit compte à rebours sous le titre : prochaine diffusion de l'anime.
    const airTime = info.day ? findAirTime(info, id) : '';
    // Épisode de la semaine pour ce suivi (numéro + horaire) : c'est lui
    // que le bouton « ✓ Vu » marque, pas l'anime en général. Son numéro
    // s'affiche aussi sur la carte (v102).
    const weekHit = info.day ? (weekData.days[info.day] || []).find((a) => String(a.mal_id) === String(id)) : null;
    const weekEp = (weekHit && weekHit.episodes != null) ? Number(weekHit.episodes) : null;
    // Épisode de la semaine déjà diffusé : texte vert, même le jour même
    // (le badge doré « Sort aujourd'hui » reste en plus pour dire que
    // c'est aujourd'hui).
    const airedText = (airTime && episodeAiredThisWeek(info.day, airTime))
      ? ' <small class="aired-badge">' + t('episodeAired') + '</small>'
      : '';
    const countdownLine = (getCountdowns() && airTime)
      ? '<br><span class="followed-countdown" data-hybrid data-target="' + nextAirDate(info.day, airTime).getTime() + '">⏳…</span>'
      : '';
    // Dernier épisode vu (v90) : reste affiché même après le changement de
    // semaine, pour savoir quel épisode on a regardé en dernier.
    const lastEp = lastSeenEp(id);
    const lastSeenText = (lastEp != null)
      ? '<br><small class="last-seen">✓ ' + t('seenUntilEp') + ' ' + lastEp + '</small>'
      : '';
    const seenKey = seenKeyFor(id, info, airTime, weekEp);
    const seen = isEpisodeSeen(seenKey);
    if (seen) li.classList.add('seen');
    // Mini-affiche à côté du titre ; repli dégradé + initiale si pas d'image.
    // Taille en style inline aussi, pour que l'image reste petite même si
    // le téléphone a encore une vieille feuille de style en cache.
    const thumbStyle = 'width:48px;height:64px;object-fit:cover;border-radius:8px;flex-shrink:0;';
    const thumb = info.image
      ? '<img class="followed-thumb" style="' + thumbStyle + '" src="' + esc(info.image) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' +
        '<div class="followed-thumb followed-thumb-fallback" style="' + thumbStyle + 'display:none" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>'
      : '<div class="followed-thumb followed-thumb-fallback" style="' + thumbStyle + '" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
    li.innerHTML =
      thumb +
      '<span class="followed-title-wrap" style="flex:1;min-width:0"><strong class="followed-title" title="' + esc(shown.tip) + '">' + esc(shown.main) + '</strong>' +
      (shown.sub ? '<br><small class="title-sub">' + esc(shown.sub) + '</small>' : '') +
      (info.day ? ' <small>· ' + esc(dayLabel(info.day)) + '</small>' : '') +
      (weekEp != null ? ' <small>· ' + epShort(weekEp) + '</small>' : '') +
      (info.manual ? ' <small>' + t('addedManually') + '</small>' : '') +
      (notifsOn && info.day === today ? ' <small class="today-badge">🔔 Sort aujourd\'hui</small>' : '') +
      airedText +
      countdownLine + lastSeenText + '</span>' +
      '<span class="followed-actions">' + platformLinksFor(info.title).join(' · ') +
      (info.url ? ' · <a href="' + esc(info.url) + '" target="_blank" rel="noopener">MAL ↗</a>' : '') +
      ' · <button class="mute-btn' + (muted ? ' muted' : '') + '" type="button" aria-pressed="' + String(!muted) + '" title="' + esc(muted ? t('unmuteAnime') : t('muteAnime')) + '">' + (muted ? '🔕' : '🔔') + '</button>' +
      ' · <button class="seen-btn' + (seen ? ' seen' : '') + '" type="button" aria-pressed="' + String(seen) + '" title="' + esc(seen ? t('markUnseen') : t('markSeen')) + '">' + esc(t('seenBtn')) + '</button>' +
      ' · <button class="unfollow-btn" type="button">✕ Retirer</button></span>';
    li.querySelector('.unfollow-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      removeFollow(id);
    });
    li.querySelector('.mute-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      setNotifMuted(id, !isNotifMuted(id));
    });
    li.querySelector('.seen-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !isEpisodeSeen(seenKey);
      if (weekEp != null) {
        // La fiche « Ma progression » (v92) partage la même marque :
        // l'épisode de la semaine est coché/décoché dans sa saison, et la
        // ligne « Vu jusqu'à » est recalculée (v93) : elle s'efface quand
        // on décoche tout.
        const prog = resolveSeasons(weekHit || { title: info.title, episodes: weekEp }, tmdbSeasonsFor(info.title));
        const showKey = showKeyFor({ title: info.title });
        if (next) ensureCollectionEntry(weekHit || { mal_id: id, title: info.title, title_english: info.title, images: { jpg: { image_url: info.image || '' } }, episodes: weekEp, source: 'mal' });
        if (prog.currentEp != null) {
          setEpWatched(showKey, prog.currentSeason, prog.currentEp, next);
          recomputeLastSeen(id, prog, showKey);
        } else if (next) {
          setLastSeen(id, weekEp);
        } else if (lastSeenEp(id) === weekEp) {
          clearLastSeen(id);
        }
      }
      setEpisodeSeen(seenKey, next);
    });
    // Taper sur l'anime suivi ouvre sa fiche (détails + bouton Suivre).
    li.addEventListener('click', (e) => {
      if (e.target.closest('a') || e.target.closest('button')) return;
      const pseudo = {
        mal_id: id,
        title: info.title,
        title_english: info.title,
        images: { jpg: { image_url: info.image || '' } },
        broadcast: { time: airTime },
        // N° de l'épisode de la semaine (v93) : sans lui, la fiche ne
        // connaît pas l'épisode en cours et la saison en cours n'a pas
        // de liste d'épisodes (bug v92 sur Koori).
        episodes: weekEp,
        genres: [],
        synopsis: '',
        url: info.url || '',
        source: info.url && info.url.includes('anilist') ? 'anilist' : 'mal',
      };
      openDetail(pseudo, info.day || '');
    });
    followedListEl.appendChild(li);
  });
  loadRecommendations();
}

// --- Page « Ma collection » (v95) ---
// La page liste les anime vus (marqués dans une fiche ou ajoutés avec la
// recherche), avec leurs saisons, leurs épisodes et les statistiques.
// La recherche passe par AniList (gratuit, sans clé, comme les sorties de
// la semaine) : on ne peut pas appeler TMDB depuis l'appli, la clé reste
// côté Muse et les données TMDB sont préparées dans tmdb.json.
const COLLECTION_SEARCH_QUERY = 'query ($s: String) { Page(page: 1, perPage: 8) { media(search: $s, type: ANIME, sort: SEARCH_MATCH) { id title { romaji english native } coverImage { large } episodes averageScore startDate { year } format genres tags { name } } } }';
let collectionSearchTimer = null;
let collectionSearchSeq = 0;
async function searchCollectionAnimes(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(ANILIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ query: COLLECTION_SEARCH_QUERY, variables: { s: query } }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = (json.data && json.data.Page && json.data.Page.media) || [];
    return list.map((m) => ({
      anilistId: m.id,
      title: (m.title && (m.title.romaji || m.title.english)) || '',
      titleEnglish: (m.title && (m.title.english || m.title.romaji)) || '',
      cover: (m.coverImage && m.coverImage.large) || '',
      episodes: m.episodes || null,
      score: m.averageScore ? +(m.averageScore / 10).toFixed(1) : null,
      year: (m.startDate && m.startDate.year) || null,
      format: m.format || '',
      genres: Array.isArray(m.genres) ? m.genres.filter((g) => typeof g === 'string' && g) : [],
      tags: Array.isArray(m.tags) ? m.tags.map((tg) => tg && tg.name).filter((n) => typeof n === 'string' && n) : [],
    })).filter((r) => r.title);
  } catch { return null; }
  finally { clearTimeout(timer); }
}
function collectionPseudo(slug, entry) {
  const { prog } = resolveCollectionProg(slug, entry);
  return {
    mal_id: entry.malId || ('collection-' + slug),
    title: entry.title,
    titleRomaji: entry.titleRomaji || entry.title,
    title_english: entry.title,
    images: { jpg: { image_url: entry.cover || '' } },
    broadcast: { time: '' },
    episodes: prog.currentEp,
    genres: [],
    synopsis: '',
    url: entry.anilistId ? 'https://anilist.co/anime/' + entry.anilistId : '',
    source: entry.anilistId ? 'anilist' : 'mal',
  };
}
function renderCollection() {
  if (!collectionListEl) return;
  refreshAnilistImportBtn();
  migrateOrdinalSeasonKeys();
  migrateSeriesArcs();
  migrateWatchedToCollection();
  const entries = getCollection();
  const stats = collectionStats();
  // Statistiques : nombre d'anime, épisodes vus, saisons terminées, et
  // une barre de progression globale (vus / épisodes connus).
  if (collectionStatsEl) {
    const pct = stats.epsTotal > 0 ? Math.min(100, Math.round(stats.epsWatched / stats.epsTotal * 100)) : 0;
    collectionStatsEl.innerHTML =
      '<div class="collection-stats-row">' +
        '<div class="collection-stat"><b>' + stats.animeCount + '</b><span>' + t('collectionStatsAnime') + '</span></div>' +
        '<div class="collection-stat"><b>' + stats.epsWatched + '</b><span>' + t('collectionStatsEps') + '</span></div>' +
        '<div class="collection-stat"><b>' + stats.seasonsDone + '</b><span>' + t('collectionStatsSeasons') + '</span></div>' +
      '</div>' +
      (stats.epsTotal > 0 ? '<div class="collection-bar"><span style="width:' + pct + '%"></span></div>' : '');
  }
  const slugs = Object.keys(entries).sort((a, b) => String(entries[a].title || '').localeCompare(String(entries[b].title || ''), 'fr'));
  if (collectionEmptyEl) collectionEmptyEl.hidden = slugs.length > 0;
  collectionListEl.innerHTML = '';
  slugs.forEach((slug) => {
    const entry = entries[slug];
    const shown = shownTitle(entry.titleRomaji || entry.title, entry.title);
    const { prog } = resolveCollectionProg(slug, entry);
    const watched = getWatched()[slug] || {};
    const seenCount = Object.values(watched).flat().filter((n) => typeof n === 'number' && n > 0).length;
    const totalKnown = prog.seasons.reduce((a, x) => a + (x.eps || 0), 0);
    const pct = totalKnown > 0 ? Math.min(100, Math.round(seenCount / totalKnown * 100)) : 0;
    const firstLetter = String(shown.main || 'A').trim().charAt(0).toUpperCase() || 'A';
    const thumbStyle = 'width:48px;height:64px;object-fit:cover;border-radius:8px;flex-shrink:0;';
    const thumb = entry.cover
      ? '<img class="followed-thumb" style="' + thumbStyle + '" src="' + esc(entry.cover) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' +
        '<div class="followed-thumb followed-thumb-fallback" style="' + thumbStyle + 'display:none" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>'
      : '<div class="followed-thumb followed-thumb-fallback" style="' + thumbStyle + '" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
    const li = document.createElement('li');
    li.innerHTML =
      thumb +
      '<span class="followed-title-wrap" style="flex:1;min-width:0"><strong class="followed-title" title="' + esc(shown.tip) + '">' + esc(shown.main) + '</strong>' +
      (shown.sub ? '<br><small class="title-sub">' + esc(shown.sub) + '</small>' : '') +
      ' <small>· ' + prog.seasons.length + ' ' + (prog.seasons.length === 1 ? t('collectionSeason') : t('collectionSeasons')) + ' · ' + (totalKnown > 0 ? totalKnown + ' ' + (totalKnown === 1 ? t('collectionEpisode') : t('collectionEpisodes')) : '—') + '</small>' +
      '<br><small>' + seenCount + ' ' + (seenCount === 1 ? t('collectionWatchedOne') : t('collectionWatched')) + '</small>' +
      (totalKnown > 0 ? '<span class="collection-bar"><span style="width:' + pct + '%"></span></span>' : '') +
      '<span class="collection-card-actions"><button class="unfollow-btn" type="button">' + t('collectionRemove') + '</button></span></span>';
    li.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openDetail(collectionPseudo(slug, entry));
    });
    li.querySelector('.unfollow-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      removeCollectionEntry(slug);
      showToast('« ' + entry.title + ' » ' + t('collectionRemoved'));
      renderCollection();
    });
    collectionListEl.appendChild(li);
  });
}
// --- Vue « 📊 Stats » (v112) ---
// Camembert par genre, barres par public, totaux de la collection.
// Les genres manquants sont récupérés depuis AniList (par lots de 50)
// puis la vue est re-rendue : la première ouverture peut donc montrer
// des « Non classé » qui se remplissent ensuite.
let statsGenresLoading = false;
async function fetchAnilistGenres(ids) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(ANILIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ query: 'query ($ids: [Int]) { Page(page: 1, perPage: 50) { media(id_in: $ids, type: ANIME) { id genres tags { name } } } }', variables: { ids } }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = (json.data && json.data.Page && json.data.Page.media) || [];
    return list.map((m) => ({
      anilistId: m.id,
      genres: Array.isArray(m.genres) ? m.genres.filter((g) => typeof g === 'string' && g) : [],
      tags: Array.isArray(m.tags) ? m.tags.map((tg) => tg && tg.name).filter((n) => typeof n === 'string' && n) : [],
    }));
  } catch { return null; }
  finally { clearTimeout(timer); }
}
async function ensureStatsGenres() {
  if (statsGenresLoading) return;
  const entries = getCollection();
  const ids = Object.values(entries).filter((e) => e && e.anilistId != null && !(Array.isArray(e.genres) && e.genres.length)).map((e) => e.anilistId);
  if (!ids.length) return;
  statsGenresLoading = true;
  try {
    const fetched = [];
    for (let i = 0; i < ids.length; i += 50) {
      const batch = await fetchAnilistGenres(ids.slice(i, i + 50));
      if (batch) fetched.push(...batch);
    }
    if (fetched.length) {
      // Relecture fraîche avant d'écrire (leçon v110/v111).
      const map = getCollection();
      if (applyGenreBackfill(map, fetched) > 0) saveCollection(map);
    }
  } finally { statsGenresLoading = false; }
  if (currentView === 'stats') renderStats();
}
function statsGenreLabel(key) {
  if (key === '__autres__') return t('statsOther');
  if (key === '__non-classe__') return t('statsUnclassified');
  return translateGenre(key, getLang());
}
// Camembert + legende (genres anime et manga, meme presentation).
function statsDonutHtml(genre, totalLabel, ariaLabel) {
  const radius = 52, C = 2 * Math.PI * radius;
  const segs = donutSegments(genre.slices.map((s) => s.count), radius);
  const donut = '<svg class="stats-donut" width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="' + esc(ariaLabel) + '">' +
    '<circle cx="75" cy="75" r="52" fill="none" class="stats-donut-bg" stroke-width="24"/>' +
    genre.slices.map((s, i) => {
      const seg = segs[i];
      if (!seg || seg.len <= 0) return '';
      return '<circle cx="75" cy="75" r="52" fill="none" stroke="' + statsSliceColor(s.key, i) + '" stroke-width="24" stroke-dasharray="' + seg.len.toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + seg.offset.toFixed(1) + '" transform="rotate(-90 75 75)"/>';
    }).join('') +
    '<text x="75" y="72" text-anchor="middle" class="stats-donut-total">' + genre.total + '</text>' +
    '<text x="75" y="92" text-anchor="middle" class="stats-donut-label">' + esc(totalLabel) + '</text></svg>';
  const legend = '<ul class="stats-legend">' + genre.slices.map((s, i) =>
    '<li><span class="stats-dot" style="background:' + statsSliceColor(s.key, i) + '"></span>' + esc(statsGenreLabel(s.key)) + ' · <b>' + s.count + '</b></li>'
  ).join('') + '</ul>';
  return '<div class="stats-donut-wrap">' + donut + legend + '</div>';
}
// Metadonnees AniList des mangas suivis (genres, format, statut,
// chapitres) pour les Stats (v128) : cache local, lots de 50 comme
// les genres anime, rafraichi apres 7 jours (statut/termine).
const MANGA_STATS_META_KEY = 'agenda-anime-manga-stats-meta';
const MANGA_STATS_META_TTL = 7 * 24 * 60 * 60 * 1000;
let mangaStatsMetaLoading = false;
let mangaStatsMetaFailed = false;
function getMangaStatsMeta() {
  try {
    const obj = JSON.parse(localStorage.getItem(MANGA_STATS_META_KEY) || '{}');
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch { return {}; }
}
function mangaStatsMetaMissingIds(list, meta, nowMs) {
  const now = nowMs != null ? nowMs : Date.now();
  const ids = [];
  for (const m of Array.isArray(list) ? list : []) {
    if (!m || m.anilistId == null || ids.includes(m.anilistId)) continue;
    const cached = (meta || {})[m.anilistId];
    if (!cached || !cached.fetchedAt || cached.country === undefined || now - cached.fetchedAt > MANGA_STATS_META_TTL) ids.push(m.anilistId);
  }
  return ids;
}
async function fetchAnilistMangaMeta(ids) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(ANILIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ query: 'query ($ids: [Int]) { Page(page: 1, perPage: 50) { media(id_in: $ids, type: MANGA) { id genres format countryOfOrigin status chapters } } }', variables: { ids } }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = (json.data && json.data.Page && json.data.Page.media) || [];
    return list.map((m) => ({
      anilistId: m.id,
      genres: Array.isArray(m.genres) ? m.genres.filter((g) => typeof g === 'string' && g) : [],
      format: m.format || '',
      country: m.countryOfOrigin || null,
      status: m.status || '',
      chapters: m.chapters != null ? Number(m.chapters) : null,
    }));
  } catch { return null; }
  finally { clearTimeout(timer); }
}
async function ensureMangaStatsMeta() {
  if (mangaStatsMetaLoading || mangaStatsMetaFailed) return;
  const ids = mangaStatsMetaMissingIds(getMangaFollowed(), getMangaStatsMeta());
  if (!ids.length) return;
  mangaStatsMetaLoading = true;
  let anyOk = false;
  try {
    const fetched = [];
    for (let i = 0; i < ids.length; i += 50) {
      const batch = await fetchAnilistMangaMeta(ids.slice(i, i + 50));
      if (batch) { anyOk = true; fetched.push(...batch); }
    }
    if (fetched.length) {
      const meta = getMangaStatsMeta();
      const now = Date.now();
      for (const f of fetched) {
        meta[f.anilistId] = { genres: f.genres, format: f.format, country: f.country, status: f.status, chapters: f.chapters, fetchedAt: now };
      }
      try { localStorage.setItem(MANGA_STATS_META_KEY, JSON.stringify(meta)); } catch { /* stockage indisponible */ }
    }
    if (!anyOk) mangaStatsMetaFailed = true;
  } finally { mangaStatsMetaLoading = false; }
  if (currentView === 'stats') renderStats();
  if (currentView === 'history') renderHistory({ noFetch: true });
  updateHistoryBadge();
}
// Section lecture manga des Stats (v126 compteurs locaux, v128
// camembert genres, repartition manga/webtoon, series terminees).
// Compteurs immediats ; le reste se remplit a l'arrivee des donnees
// AniList, sans bloquer la vue. AniList injoignable : compteurs seuls.
function mangaStatsHtml() {
  const list = getMangaFollowed();
  const stats = mangaReadingStats(list);
  if (!stats.total) return '';
  const meta = getMangaStatsMeta();
  const missing = mangaStatsMetaMissingIds(list, meta).length;
  const hasMeta = list.some((m) => mangaMetaOf(m, meta));
  if (missing > 0 && !mangaStatsMetaFailed) ensureMangaStatsMeta();
  let html = '<h3 class="stats-sub">' + esc(t('statsMangaH')) + '</h3>' +
    '<div class="collection-stats-row anilist-stats-row">' +
      '<div class="collection-stat"><b>' + stats.total + '</b><span>' + esc(t('statsMangaFollowed')) + '</span></div>' +
      '<div class="collection-stat"><b>' + stats.chaptersRead + '</b><span>' + esc(t('statsMangaChapters')) + '</span></div>' +
      '<div class="collection-stat"><b>' + stats.reading + '</b><span>' + esc(t('statsMangaReading')) + '</span></div>' +
      '<div class="collection-stat"><b>' + stats.notStarted + '</b><span>' + esc(t('statsMangaNotStarted')) + '</span></div>';
  if (hasMeta) {
    const dexLatestById = {};
    for (const m of list) {
      let num = (m && m.dexLatest != null) ? Number(m.dexLatest) : null;
      const dexId = mangaDexIdOfEntry(m);
      if (dexId) {
        const ch = mangaFeedCacheGet(dexId);
        const cachedNum = ch && ch.attributes && ch.attributes.chapter != null
          ? parseFloat(ch.attributes.chapter) : null;
        if (isFinite(cachedNum) && cachedNum > 0) num = Math.max(num || 0, cachedNum);
      }
      if (num != null && isFinite(num) && num > 0) dexLatestById[m.id] = num;
    }
    const fin = computeMangaFinishedStats(list, meta, dexLatestById);
    html +=
      '<div class="collection-stat"><b>' + fin.finished + '</b><span>' + esc(t('statsMangaFinished')) + '</span></div>' +
      '<div class="collection-stat"><b>' + fin.finishedRead + '</b><span>' + esc(t('statsMangaFinishedRead')) + '</span></div>';
  }
  html += '</div>';
  if (hasMeta) {
    const genre = computeMangaGenreStats(list, meta);
    html += '<h3 class="stats-sub">' + esc(t('statsMangaByGenre')) + '</h3>' +
      statsDonutHtml(genre, t('statsMangaFollowed'), t('statsMangaByGenre'));
    const formats = computeMangaFormatStats(list, meta);
    if (formats.rows.length) {
      const maxFmt = Math.max.apply(null, formats.rows.map((r) => r.count).concat([1]));
      html += '<h3 class="stats-sub">' + esc(t('statsMangaByFormat')) + '</h3>' +
        '<ul class="stats-bars">' + formats.rows.map((r, i) =>
          '<li><span class="stats-bar-label">' + esc(r.label === '__non_classe__' ? t('statsUnclassified') : r.label) + '</span>' +
          '<span class="stats-bar-track"><span class="stats-bar-fill" style="width:' + Math.round(r.count / maxFmt * 100) + '%;background:' + (r.label === '__non_classe__' ? STATS_UNCLASSIFIED_COLOR : STATS_COLORS[i % STATS_COLORS.length]) + '"></span></span>' +
          '<b>' + r.count + '</b></li>'
        ).join('') + '</ul>';
    }
  }
  if (missing > 0 && !mangaStatsMetaFailed) {
    html += '<p class="empty">' + esc(t('statsMangaMetaLoading')) + '</p>';
  } else if (!hasMeta && mangaStatsMetaFailed) {
    html += '<p class="empty">' + esc(t('statsMangaMetaUnavailable')) + '</p>';
  }
  return html;
}
function renderStats() {
  const statsEl = document.getElementById('statsContent');
  if (!statsEl) return;
  const totals = collectionStats();
  const entries = getCollection();
  if (!totals.animeCount) {
    const mangaHtml = mangaStatsHtml();
    statsEl.innerHTML = (mangaHtml || '<p class="empty">' + esc(t('statsEmpty')) + '</p>') +
      '<div id="anilistStatsSection"></div>';
    renderAnilistStatsSection();
    return;
  }
  const genre = computeGenreStats(entries);
  const demo = computeDemoStats(entries);
  const missing = Object.values(entries).filter((e) => e && e.anilistId != null && !(Array.isArray(e.genres) && e.genres.length)).length;
  const donutWrap = statsDonutHtml(genre, t('collectionStatsAnime'), t('statsByGenre'));
  const maxDemo = Math.max.apply(null, demo.rows.map((r) => r.count).concat([1]));
  const bars = '<ul class="stats-bars">' + demo.rows.map((r, i) =>
    '<li><span class="stats-bar-label">' + esc(r.demo === 'Autre' ? t('statsDemoOther') : r.demo) + '</span>' +
    '<span class="stats-bar-track"><span class="stats-bar-fill" style="width:' + Math.round(r.count / maxDemo * 100) + '%;background:' + STATS_COLORS[i % STATS_COLORS.length] + '"></span></span>' +
    '<b>' + r.count + '</b></li>'
  ).join('') + '</ul>';
  statsEl.innerHTML =
    '<div class="collection-stats-row">' +
      '<div class="collection-stat"><b>' + totals.animeCount + '</b><span>' + esc(t('collectionStatsAnime')) + '</span></div>' +
      '<div class="collection-stat"><b>' + totals.epsWatched + '</b><span>' + esc(t('collectionStatsEps')) + '</span></div>' +
      '<div class="collection-stat"><b>' + totals.seasonsDone + '</b><span>' + esc(t('collectionStatsSeasons')) + '</span></div>' +
    '</div>' +
    '<h3 class="stats-sub">' + esc(t('statsByGenre')) + '</h3>' +
    donutWrap +
    '<h3 class="stats-sub">' + esc(t('statsByDemo')) + '</h3>' + bars +
    (missing > 0 ? '<p class="empty">' + esc(t('statsLoading')) + '</p>' : '') +
    mangaStatsHtml() +
    '<div id="anilistStatsSection"></div>';
  if (missing > 0) ensureStatsGenres();
  renderAnilistStatsSection();
}
function renderCollectionSearchResults(results) {
  if (!collectionSearchResultsEl) return;
  collectionSearchResultsEl.innerHTML = '';
  (results || []).forEach((r) => {
    const slug = slugify(cleanTitleForSearch(r.titleEnglish || r.title));
    const already = !!getCollection()[slug];
    const shown = shownTitle(r.title, r.titleEnglish || r.title);
    const firstLetter = String(shown.main || 'A').trim().charAt(0).toUpperCase() || 'A';
    const meta = [r.episodes != null ? r.episodes + ' ' + (r.episodes === 1 ? t('collectionEpisode') : t('collectionEpisodes')) : null, r.year || null, r.score != null ? '★ ' + r.score : null].filter(Boolean).join(' · ');
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'collection-search-result';
    btn.innerHTML =
      (r.cover
        ? '<img src="' + esc(r.cover) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">'
        : '<div class="followed-thumb-fallback" style="width:40px;height:56px;border-radius:6px;flex-shrink:0" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>') +
      '<span style="flex:1;min-width:0"><strong title="' + esc(shown.tip) + '">' + esc(shown.main) + '</strong>' +
      (shown.sub ? '<br><small class="title-sub">' + esc(shown.sub) + '</small>' : '') +
      (meta ? '<br><small>' + esc(meta) + '</small>' : '') +
      (already ? '<br><small>✓ ' + t('collectionAlready') + '</small>' : '') +
      '</span>';
    btn.addEventListener('click', () => {
      const map = getCollection();
      if (map[slug]) {
        openDetail(collectionPseudo(slug, map[slug]));
        return;
      }
      const removed = getRemovedCollection();
      if (removed.includes(slug)) saveRemovedCollection(removed.filter((x) => x !== slug));
      map[slug] = {
        title: r.titleEnglish || r.title,
        titleRomaji: r.title,
        cover: r.cover || '',
        malId: 'anilist-' + r.anilistId,
        totalEps: r.episodes,
        anilistId: r.anilistId,
        tmdbId: null,
        seasons: null,
        genres: r.genres || [],
        tags: r.tags || [],
      };
      saveCollection(map);
      showToast('« ' + (r.titleEnglish || r.title) + ' » ' + t('collectionAdded'));
      if (collectionSearchInput) collectionSearchInput.value = '';
      if (collectionSearchResultsEl) collectionSearchResultsEl.innerHTML = '';
      if (collectionSearchStatusEl) collectionSearchStatusEl.hidden = true;
      renderCollection();
    });
    li.appendChild(btn);
    collectionSearchResultsEl.appendChild(li);
  });
}
function bindCollectionSearch() {
  if (!collectionSearchInput) return;
  collectionSearchInput.addEventListener('input', () => {
    clearTimeout(collectionSearchTimer);
    const q = collectionSearchInput.value.trim();
    if (collectionSearchResultsEl) collectionSearchResultsEl.innerHTML = '';
    if (q.length < 2) {
      if (collectionSearchStatusEl) { collectionSearchStatusEl.textContent = t('collectionSearchHint'); collectionSearchStatusEl.hidden = false; }
      return;
    }
    if (collectionSearchStatusEl) { collectionSearchStatusEl.textContent = t('collectionSearching'); collectionSearchStatusEl.hidden = false; }
    const seq = ++collectionSearchSeq;
    collectionSearchTimer = setTimeout(async () => {
      const results = await searchCollectionAnimes(q);
      if (seq !== collectionSearchSeq) return;
      if (results === null) {
        if (collectionSearchStatusEl) { collectionSearchStatusEl.textContent = t('collectionSearchError'); collectionSearchStatusEl.hidden = false; }
        return;
      }
      if (!results.length) {
        if (collectionSearchStatusEl) { collectionSearchStatusEl.textContent = t('collectionNoResult'); collectionSearchStatusEl.hidden = false; }
        return;
      }
      if (collectionSearchStatusEl) collectionSearchStatusEl.hidden = true;
      renderCollectionSearchResults(results);
    }, 400);
  });
}

// Nombre d'anime affichés avec le filtre actuel (langue) — même logique
// que renderList(). Sert à la ligne de statut quand on vient de changer
// de jour, avant la fin du chargement.
function countShown() {
  let items = currentItems.slice();
  if (langFilter !== 'all') items = items.filter((a) => itemLang(a) === langFilter);
  return items.length;
}

// Jikan en dernier recours : ne sert que quand il n'y a aucune donnée
// enregistrée pour le jour (ou qu'AniList n'a rien donné). Les données
// enregistrées (Adkami) restent la référence quand elles existent.
async function tryJikanForDay(dayKey, localItems) {
  try {
    const { items, fromCache } = await fetchFromJikan(dayKey);
    if (dayKey !== currentDay) return;
    if (localItems.length === 0) {
      currentItems = mergeItems(items, manualItemsForDay(dayKey));
      baseStatusFn = () => items.length
        ? t('statusDayCount', { n: items.length }) + (fromCache ? t('statusDayCached') : t('statusDayMal')) + '.'
        : t('statusApiEmpty');
      baseStatus = baseStatusFn();
    }
  } catch (err) {
    if (dayKey !== currentDay) return;
    // Jikan ne répond pas : on garde ce qui est déjà affiché.
    if (currentItems.length > 0) {
      baseStatusFn = () => t('statusJikanDown');
      baseStatus = baseStatusFn();
    } else {
      statusEl.classList.add('error');
      baseStatusFn = () => t('statusNoData');
      baseStatus = baseStatusFn();
    }
  }
}

async function loadDay() {
  const dayKey = currentDay;
  statusEl.classList.remove('error');

  // 1) data.json D'ABORD : affichage immédiat, même sans réseau.
  const dataJson = await fetchDataJson();
  if (dayKey !== currentDay) return;
  const localItems = Array.isArray(dataJson.days[dayKey]) ? dataJson.days[dayKey] : [];
  const fresh = isDataJsonFresh(dataJson);

  if (fresh) {
    // Données enregistrées à jour : ce sont elles la référence (titres
    // Adkami, langue VF/VOSTFR/Multi). En arrière-plan, on aligne leurs
    // heures sur la vraie diffusion AniList (v132), comme le robot
    // notifications ; si AniList ne répond pas, rien ne change.
    weekSource = 'data';
    if (alignedWeekCache && alignedWeekCache.key === airingAlignKey(dataJson)) {
      weekData = { days: alignedWeekCache.days, generated_at: dataJson.generated_at || '' };
    } else {
      weekData = dataJson;
      alignWeekTimesWithAnilist(dataJson);
    }
    currentItems = mergeItems(
      Array.isArray(weekData.days[dayKey]) ? weekData.days[dayKey] : [],
      manualItemsForDay(dayKey));
    renderList();
    if (currentItems.length > 0) {
      baseStatusFn = () => '';
      baseStatus = baseStatusFn();
    } else {
      baseStatusFn = () => t('statusSavedEmpty');
      baseStatus = baseStatusFn();
    }
    updateStatus(countShown());
    // Jikan en arrière-plan, seulement s'il n'y a rien pour ce jour.
    if (localItems.length === 0) await tryJikanForDay(dayKey, localItems);
  } else {
    // Données enregistrées périmées (autre semaine) : on récupère la
    // semaine en cours via AniList, pour ne plus dépendre du relevé manuel.
    baseStatusFn = () => t('statusFetchingWeek');
    baseStatus = baseStatusFn();
    currentItems = manualItemsForDay(dayKey);
    renderList();
    try {
      const week = await fetchAnilistWeek();
      if (dayKey !== currentDay) return;
      weekSource = 'anilist';
      weekData = week;
      const apiItems = Array.isArray(week.days[dayKey]) ? week.days[dayKey] : [];
      currentItems = mergeItems(apiItems, manualItemsForDay(dayKey));
      renderList();
      baseStatusFn = () => apiItems.length
        ? t('statusAnilist', { n: apiItems.length })
        : t('statusAnilistEmpty');
      baseStatus = baseStatusFn();
      updateStatus(countShown());
    } catch (err) {
      if (dayKey !== currentDay) return;
      // AniList ne répond pas : repli sur les données enregistrées, même
      // périmées, puis Jikan en dernier recours s'il n'y a vraiment rien.
      weekSource = 'data';
      weekData = dataJson;
      currentItems = mergeItems(localItems, manualItemsForDay(dayKey));
      renderList();
      if (currentItems.length > 0) {
        baseStatusFn = () => t('statusAnilistSaved');
        baseStatus = baseStatusFn();
        updateStatus(countShown());
      } else {
        baseStatusFn = () => t('statusAnilistDown');
        baseStatus = baseStatusFn();
        updateStatus(countShown());
        await tryJikanForDay(dayKey, localItems);
      }
    }
  }
  renderList();
  renderFollowedSection();
  refreshCountdowns();
}

// Boutons de tri des suivis : par prochaine sortie ou par nom.
if (muteAllBtn) muteAllBtn.addEventListener('click', () => {
  const ids = getFollowed();
  const allMuted = ids.length > 0 && ids.every((x) => isNotifMuted(x));
  try { localStorage.setItem(MUTED_NOTIFS_KEY, JSON.stringify(allMuted ? [] : ids.slice())); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
  renderFollowedSection();
});
if (sortByTimeBtn) sortByTimeBtn.addEventListener('click', () => setFollowedSort('time'));
if (sortByNameBtn) sortByNameBtn.addEventListener('click', () => setFollowedSort('name'));
if (sortByAiredBtn) sortByAiredBtn.addEventListener('click', () => setFollowedSort('aired'));
if (sortByDayBtn) sortByDayBtn.addEventListener('click', () => setFollowedSort('day'));
if (sortByAllBtn) sortByAllBtn.addEventListener('click', () => setFollowedSort('all'));

// Filtre VF / VOSTFR / Multi
document.querySelectorAll('.lang-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    langFilter = btn.dataset.lang || 'all';
    document.querySelectorAll('.lang-chip').forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    renderList();
  });
});

// Jour du jour : l'appli s'ouvre toujours sur l'onglet du jour actuel, et
// si elle reste ouverte d'un jour sur l'autre, elle bascule toute seule
// sur le nouveau jour quand on la rouvre / quand on y revient.
function todayKey() {
  return DAYS[JS_DAY_TO_INDEX[new Date().getDay()]].key;
}
// Bascule sur le nouveau jour seulement quand la date a vraiment changé
// depuis l'ouverture (v125) : revenir sur l'appli le même jour ne doit
// pas écraser le jour consulté restauré/choisi.
let lastKnownDateStamp = localDateStamp();
function goToTodayIfChanged() {
  const stamp = localDateStamp();
  if (stamp === lastKnownDateStamp) return;
  lastKnownDateStamp = stamp;
  const today = todayKey();
  if (today !== currentDay) {
    currentDay = today;
    saveNavState();
    renderDays();
    loadDay();
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) goToTodayIfChanged();
});
window.addEventListener('pageshow', goToTodayIfChanged);

// Bouton cloche : active / coupe les notifications dans l'appli.
notifBtn.addEventListener('click', () => {
  try { localStorage.setItem(NOTIF_KEY, getNotifs() ? 'off' : 'on'); } catch { /* stockage indisponible */ }
  applyNotifs(true);
  scheduleCloudSave();
  // Geste utilisateur : on peut demander l'autorisation push ici.
  if (getNotifs()) syncPushWithSetting(true);
});

// Onglets Agenda / Aujourd'hui / Suivis / Paramètres + barre du bas
// Le nom du site ramène à l'accueil : vue Agenda, jour actuel, haut de page.
const siteTitle = document.getElementById('siteTitle');
if (siteTitle) siteTitle.addEventListener('click', () => {
  lastKnownDateStamp = localDateStamp();
  const today = todayKey();
  if (today !== currentDay) {
    currentDay = today;
    renderDays();
    loadDay();
  }
  showView('agenda'); // enregistre aussi le jour actuel
});

tabAgenda.addEventListener('click', () => showView('agenda'));
tabToday.addEventListener('click', () => showView('today'));
tabSuivis.addEventListener('click', () => showView('suivis'));
if (profileBtn) profileBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleProfileMenu(); });
if (menuSignInBtn) menuSignInBtn.addEventListener('click', () => { closeProfileMenu(); showView('profil'); });
if (menuProfileBtn) menuProfileBtn.addEventListener('click', () => { closeProfileMenu(); showView('profil'); });
if (menuSettingsBtn) menuSettingsBtn.addEventListener('click', () => { closeProfileMenu(); showView('settings'); });
if (menuHistoryBtn) menuHistoryBtn.addEventListener('click', () => { closeProfileMenu(); showView('history'); });
if (menuCustomBtn) menuCustomBtn.addEventListener('click', () => { closeProfileMenu(); showView('custom'); });
if (menuAboutBtn) menuAboutBtn.addEventListener('click', () => { closeProfileMenu(); showView('about'); });
if (menuNewsBtn) menuNewsBtn.addEventListener('click', () => { closeProfileMenu(); showView('news'); });
if (menuIdentifyBtn) menuIdentifyBtn.addEventListener('click', () => { closeProfileMenu(); showView('identify'); });
if (menuSignOutBtn) menuSignOutBtn.addEventListener('click', () => { closeProfileMenu(); signOutAccount(); });
if (profileSaveBtn) profileSaveBtn.addEventListener('click', saveProfileName);
if (profilePhotoBtn && profilePhotoInput) profilePhotoBtn.addEventListener('click', () => profilePhotoInput.click());
if (profilePhotoInput) profilePhotoInput.addEventListener('change', () => {
  const file = profilePhotoInput.files && profilePhotoInput.files[0];
  profilePhotoInput.value = '';
  handleProfilePhotoFile(file);
});
if (profilePhotoRemoveBtn) profilePhotoRemoveBtn.addEventListener('click', removeProfilePhoto);
document.addEventListener('click', (e) => {
  if (profileMenu && !profileMenu.hidden && !profileMenu.contains(e.target) && profileBtn && !profileBtn.contains(e.target)) closeProfileMenu();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeProfileMenu(); });
renderProfileButton();

// Interrupteurs de l'onglet Paramètres.
if (setNotifs) setNotifs.addEventListener('change', () => {
  try { localStorage.setItem(NOTIF_KEY, setNotifs.checked ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  applyNotifs(true);
  scheduleCloudSave();
  // Geste utilisateur : on peut demander l'autorisation push ici.
  if (setNotifs.checked) syncPushWithSetting(true);
});
// Bouton « Réessayer l'inscription push » (v115) : relance la demande de
// jeton sur un geste utilisateur, puis la ligne d'état affiche le résultat
// (✅ si le jeton est créé, sinon l'erreur réelle du SDK).
if (pushRetryBtn) pushRetryBtn.addEventListener('click', async () => {
  pushRetryBtn.disabled = true;
  try { await ensurePushToken(true); } finally { pushRetryBtn.disabled = false; }
  renderPushStatus();
});
if (setRemind15) setRemind15.addEventListener('change', () => {
  try { localStorage.setItem(REMIND15_KEY, setRemind15.checked ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
});
if (setMangaNotifs) setMangaNotifs.addEventListener('change', () => {
  try { localStorage.setItem(MANGA_NOTIFS_KEY, setMangaNotifs.checked ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
});
// Filtres de l'historique des notifications (v131) : appliqués tout de
// suite à la vue et à la pastille, synchronisés cloud. Sans effet sur
// les notifications push.
[['anime', setHistoryAnime], ['manga', setHistoryManga], ['webtoon', setHistoryWebtoon]].forEach(([key, el]) => {
  if (!el) return;
  el.addEventListener('change', () => {
    const filters = getHistoryFilters();
    filters[key] = el.checked;
    saveHistoryFilters(filters);
    scheduleCloudSave();
    updateHistoryBadge();
    if (currentView === 'history') renderHistory({ noFetch: true });
  });
});
if (setCountdowns) setCountdowns.addEventListener('change', () => {
  try { localStorage.setItem(COUNTDOWN_KEY, setCountdowns.checked ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  renderFollowedSection();
  scheduleCloudSave();
});
if (resetFollowedBtn) resetFollowedBtn.addEventListener('click', () => {
  if (!getFollowed().length) { showToast(t('resetNone')); return; }
  if (window.confirm(t('resetConfirm'))) {
    saveFollowed([], {});
    renderList();
    renderFollowedSection();
    renderToday();
    showToast(t('resetDone'));
  }
});

// Pastilles de couleur : changent la couleur principale de l'appli.
document.querySelectorAll('.theme-swatch').forEach((b) => b.addEventListener('click', () => {
  const color = b.dataset.color;
  try { localStorage.setItem(THEME_KEY, color); } catch { /* stockage indisponible */ }
  applyAccent(color);
  scheduleCloudSave();
}));

// Choix des plateformes : on peut en sélectionner plusieurs (une pastille
// = une plateforme). On garde toujours au moins une plateforme choisie.
// Les liens des cartes et des suivis changent tout de suite, et le réglage
// est synchronisé sur le compte.
document.querySelectorAll('.platform-chip').forEach((b) => b.addEventListener('click', () => {
  const platform = b.dataset.platform;
  if (!PLATFORMS[platform]) return;
  let selected = getPlatforms();
  if (selected.includes(platform)) {
    if (selected.length === 1) return;
    selected = selected.filter((p) => p !== platform);
  } else {
    selected = selected.concat(platform);
  }
  try { localStorage.setItem(PLATFORM_KEY, JSON.stringify(selected)); } catch { /* stockage indisponible */ }
  applyPlatform();
  scheduleCloudSave();
  renderList();
  renderFollowedSection();
}));
applyPlatform();

// Choix de la langue du site : français ou anglais (sauf les titres des anime).
// La langue des résumés suit celle du site.
document.querySelectorAll('.lang-chip-site').forEach((b) => b.addEventListener('click', () => {
  const lang = b.dataset.lang;
  if (lang !== 'fr' && lang !== 'en') return;
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
  if (detailCurrent) {
    const anime = detailCurrent.anime;
    if (lang === 'fr' && !anime.summaryFr) {
      summaryLoading = true;
      fetchFrenchSummary(cleanTitleForSearch(anime.title || anime.title_english), cleanTitleForSearch(anime.title_english)).then((fr) => {
        summaryLoading = false;
        if (fr) anime.summaryFr = fr;
        if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
      });
    }
    // Le résumé TMDB dépend de la langue : on le recharge dans la nouvelle langue.
    anime.tmdb = null;
    tmdbLoading = true;
    fetchTmdbSynopsis(cleanTitleForSearch(anime.title || anime.title_english)).then((tm) => {
      tmdbLoading = false;
      if (tm) anime.tmdb = tm;
      if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
    });
  }
  applyLang();
}));

// --- Fiche détail d'un anime ---
// Taper sur une carte ou une ligne « Aujourd'hui » ouvre la fiche : grande
// affiche, description, date de première diffusion, studio, genres, note,
// prochaine sortie. Le bouton Suivre est sur sa propre ligne, et les liens
// vers les plateformes choisies sont EN DESSOUS (jamais au même niveau).
const detailOverlay = document.createElement('div');
detailOverlay.id = 'detailOverlay';
detailOverlay.className = 'detail-overlay';
detailOverlay.hidden = true;
// Tailles et position en style inline aussi : si le téléphone a encore une
// vieille feuille de style en cache, la fiche reste utilisable et surtout
// l'affiche ne s'affiche jamais en taille réelle (c'est elle qui faisait
// dézoomer toute la page en élargissant la fenêtre).
detailOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:50;justify-content:center;';
detailOverlay.innerHTML = '<div class="detail-sheet" role="dialog" aria-modal="true" aria-label="' + t('detailAria') + '" style="width:100%;max-width:560px;max-height:88vh;overflow-y:auto;background:var(--bg-card, #17172a);color:var(--text, #fff);padding:12px 16px 28px;"><button class="detail-close" type="button" aria-label="' + t('detailCloseAria') + '">✕</button><div id="detailContent"></div></div>';
document.body.appendChild(detailOverlay);
const detailContentEl = document.getElementById('detailContent');
let detailCurrent = null; // { anime, dayKey }
let detailLoading = false;
let summaryLoading = false;
let extraLoading = false;
let tmdbLoading = false;
let themesLoading = false;
let themePlayer = null; // lecteur générique intégré (v123) : { anime, index, kind, media, slot }

const DETAIL_MONTHS = {
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
function formatStartDate(sd) {
  if (!sd || !sd.year) return '';
  const months = DETAIL_MONTHS[getLang()] || DETAIL_MONTHS.fr;
  if (sd.month && sd.day) return sd.day + ' ' + months[sd.month - 1] + ' ' + sd.year;
  if (sd.month) return months[sd.month - 1] + ' ' + sd.year;
  return String(sd.year);
}
function statusLabel(status) {
  const map = {
    fr: { FINISHED: 'Terminé', RELEASING: 'En cours', NOT_YET_RELEASED: 'Bientôt', CANCELLED: 'Annulé', HIATUS: 'En pause' },
    en: { FINISHED: 'Finished', RELEASING: 'Airing', NOT_YET_RELEASED: 'Coming soon', CANCELLED: 'Cancelled', HIATUS: 'On hiatus' },
  };
  return (map[getLang()] || map.fr)[status] || '';
}
function detailFor(anime) {
  const d = anime.detail;
  if (d && (d.description || d.studio || d.startDate || (d.genres && d.genres.length) || d.trailer || (d.characters && d.characters.length) || (d.similar && d.similar.length))) return d;
  return null;
}
// Description à afficher : en français, le résumé Wikipédia s'il existe,
// sinon la description anglaise (signalée comme telle dans la fiche) ;
// en anglais, la description AniList directement. Le faux résumé
// « Épisode 11 — VOSTFR » de data.json n'en est pas un : on l'ignore.
function descriptionFor(anime, detail) {
  const lang = getSummaryLang();
  // Le résumé officiel TMDB dans la langue du site passe en premier.
  if (anime.tmdb && anime.tmdb.lang === lang) return anime.tmdb;
  if (lang === 'fr' && anime.summaryFr) return { text: anime.summaryFr, lang: 'fr' };
  if (detail && detail.description) return { text: detail.description, lang: 'en' };
  if (anime.extraDescription) return { text: anime.extraDescription, lang: 'en' };
  if (anime.tmdb) return anime.tmdb; // officiel, dans l'autre langue, en dernier recours
  const s = anime.synopsis || '';
  if (s && !/^Épisode \d+\s*[—–-]/.test(s)) return { text: s, lang: getSummaryLang() === 'fr' ? 'fr' : 'en' };
  return { text: '', lang: '' };
}
function openDetail(anime, dayKey) {
  stopThemePlayer(); // ouvrir une fiche arrête le générique de la précédente
  detailCurrent = { anime, dayKey: dayKey || '' };
  detailLoading = false;
  summaryLoading = false;
  extraLoading = false;
  tmdbLoading = false;
  themesLoading = false;
  // Génériques AnimeThemes (v121) : par ID AniList quand il est connu
  // (fiche collection, mini-carte) ou dès que la fiche AniList arrive.
  const startThemes = (id) => {
    if (!id || anime.themes) return;
    themesLoading = true;
    renderDetailSheet();
    fetchAnimeThemes(id).then((themes) => {
      themesLoading = false;
      if (themes) anime.themes = themes;
      if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
    });
  };
  startThemes(resolveAnilistId(anime));
  renderDetailSheet();
  detailOverlay.hidden = false;
  detailOverlay.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  const searchTitle = cleanTitleForSearch(anime.title_english || anime.title);
  if (!detailFor(anime)) {
    detailLoading = true;
    renderDetailSheet();
    fetchAnilistDetail(searchTitle).then((fetched) => {
      detailLoading = false;
      if (!fetched) { if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet(); return; }
      anime.detail = fetched;
      if (fetched.id) startThemes(fetched.id);
      if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
    });
  }
  if (getSummaryLang() === 'fr' && !anime.summaryFr) {
    summaryLoading = true;
    renderDetailSheet();
    fetchFrenchSummary(cleanTitleForSearch(anime.title || anime.title_english), cleanTitleForSearch(anime.title_english)).then((fr) => {
      summaryLoading = false;
      if (fr) anime.summaryFr = fr;
      if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
    });
  }
  // Résumé officiel via TMDB (dans la langue du site, sinon en anglais).
  tmdbLoading = true;
  renderDetailSheet();
  fetchTmdbSynopsis(searchTitle).then((tm) => {
    tmdbLoading = false;
    if (tm) anime.tmdb = tm;
    if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
  });
  // Dernier recours pour la description : MyAnimeList puis Kitsu.
  extraLoading = true;
  renderDetailSheet();
  ensureExtraDescription(anime, searchTitle).finally(() => {
    extraLoading = false;
    if (detailCurrent && detailCurrent.anime === anime) renderDetailSheet();
  });
}
function closeDetail() {
  stopThemePlayer(); // fermer la fiche arrête toute lecture de générique
  detailCurrent = null;
  detailOverlay.hidden = true;
  detailOverlay.style.display = 'none';
  document.body.style.overflow = '';
}
// État de l'accordéon « Ma progression » dans la fiche (une seule saison
// ouverte à la fois, la saison en cours par défaut).
let detailProgressKey = '';
let detailProgressOpen = null;
// Section « Ma progression » (v92) : saisons dépliantes, épisodes à cocher
// un par un, ou saison entière d'un coup. Les numéros sont ceux de l'appli
// pour la saison en cours (ceux des cartes) et ceux de TMDB pour les
// saisons passées quand le découpage est fiable.
function progressHtml(anime) {
  const key = showKeyFor(anime);
  const title = (anime && (anime.title_english || anime.title)) || '';
  // Saisons : TMDB d'abord, sinon celles de l'entrée de collection (ex.
  // celles cumulées par l'import AniList) — avant, la fiche n'utilisait
  // que TMDB, donc une série multi-saisons hors tmdb.json n'affichait
  // qu'une seule saison, avec un compteur incohérent (v105).
  const collEntry = getCollection()[key];
  const seasons = chooseSeasonList(tmdbSeasonsFor(title), collEntry && collEntry.seasons);
  // L'épisode de la semaine d'une entrée de collection est relatif à sa
  // saison (ex. 25 pour la saison 2 d'Ansatsu) : resolveSeasons attend
  // le numéro cumulé (47), sinon la saison 2 n'affiche que 3 pastilles
  // (« 25/3 vus ») — on recalcule le cumulé (v107).
  let latestEp = anime.episodes;
  if (collEntry) {
    const cprog = resolveCollectionProg(key, collEntry);
    if (cprog && cprog.prog && cprog.prog.currentEp != null) latestEp = (cprog.prog.currentOffset || 0) + cprog.prog.currentEp;
  }
  const prog = resolveSeasons({ ...anime, episodes: latestEp }, seasons);
  // Les marques peuvent être sous la clé romaji ou anglaise selon le
  // point d'entrée (fiche semaine, Tendances, import) : on lit les deux.
  const altKeys = [...new Set([
    key,
    slugify(cleanTitleForSearch(anime.title || '')),
    slugify(cleanTitleForSearch(anime.title_english || '')),
    slugify(baseTitleFor(anime.title || '')),
    slugify(baseTitleFor(anime.title_english || '')),
  ])].filter((k) => k && k !== 'anime');
  const seenIn = (n) => { const out = new Set(); for (const k of altKeys) for (const e of watchedEps(k, n)) out.add(e); return [...out].sort((a, b) => a - b); };
  const isSeen = (n, ep) => altKeys.some((k) => isEpWatched(k, n, ep));
  const seasonSeen = (n, eps) => altKeys.some((k) => isSeasonWatched(k, n, eps));
  // Repli (v101) : sans saisons TMDB et sans n° d'épisode (fiche ouverte
  // depuis Tendances, la recherche ou la collection), la saison 1 n'avait
  // aucune liste. On utilise le total AniList quand il est connu, pour
  // que les épisodes s'affichent quand même.
  if (prog.seasons.length === 1 && prog.seasons[0].eps == null) {
    const d = detailFor(anime);
    if (d && d.episodesTotal) prog.seasons[0].eps = d.episodesTotal;
  }
  if (detailProgressKey !== key) { detailProgressKey = key; detailProgressOpen = prog.currentSeason; }
  // Migration v90 -> v92 : une marque « Vu jusqu'à » antérieure (sans
  // entrée dans la carte des épisodes) est reportée dans la saison en
  // cours, pour que la fiche et la carte disent la même chose.
  if (isFollowedItem(anime)) {
    const last = lastSeenEp(anime.mal_id);
    const cur = prog.seasons.find((x) => x.n === prog.currentSeason);
    if (last != null && cur && cur.eps != null) {
      const rel = last - (prog.currentOffset || 0);
      if (rel >= 1 && rel <= cur.eps && !isEpWatched(key, prog.currentSeason, rel)) {
        setEpWatched(key, prog.currentSeason, rel, true);
      }
    }
  }
  const rows = prog.seasons.map((sn) => {
    const eps = sn.eps;
    const seenList = seenIn(sn.n);
    const seenCount = seenList.filter((n) => n > 0).length;
    const allSeen = seasonSeen(sn.n, eps);
    const open = detailProgressOpen === sn.n;
    const countText = eps != null
      ? seenCount + '/' + eps + ' ' + t('seenCount')
      : (allSeen ? '✓ ' + t('seasonSeen') : '');
    const head = '<button class="prog-season-head' + (open ? ' open' : '') + '" type="button" data-prog-season="' + sn.n + '">' +
      '<span>' + t('seasonLabel') + ' ' + sn.n + '</span>' +
      '<span class="prog-count">' + countText + '</span>' +
      '<span class="prog-chev">' + (open ? '▾' : '▸') + '</span>' +
    '</button>';
    let body = '';
    if (open) {
      if (eps != null) {
        let chips = '';
        for (let i = 1; i <= eps; i++) {
          chips += '<button class="prog-ep' + (isSeen(sn.n, i) ? ' seen' : '') + '" type="button" data-prog-season="' + sn.n + '" data-prog-ep="' + i + '">' + epShort(i) + '</button>';
        }
        body = '<div class="prog-eps">' + chips + '</div>' +
          '<button class="prog-all" type="button" data-prog-season="' + sn.n + '" data-prog-count="' + eps + '">' + (allSeen ? t('seasonClear') : t('seasonAll')) + '</button>';
      } else {
        body = '<button class="prog-all" type="button" data-prog-season="' + sn.n + '" data-prog-count="">' + (allSeen ? t('seasonClear') : t('seasonAll')) + '</button>';
      }
    }
    return '<div class="prog-season">' + head + body + '</div>';
  }).join('');
  return '<div class="detail-progress-wrap"><h3 class="detail-sub-h">' + t('progressH') + '</h3><div class="detail-progress">' + rows + '</div></div>';
}

// Re-rend juste la section « Ma progression » (v94) : le reste de la fiche
// (personnages, liens, position de défilement) ne bouge pas quand on coche.
function refreshProgress() {
  if (!detailCurrent) return;
  const wrap = detailContentEl.querySelector('.detail-progress-wrap');
  if (!wrap) return;
  wrap.outerHTML = progressHtml(detailCurrent.anime);
  bindProgress(detailCurrent.anime);
}
function bindProgress(anime) {
  const progEl = detailContentEl.querySelector('.detail-progress');
  if (!progEl) return;
  const key = showKeyFor(anime);
  const collEntry = getCollection()[key];
  let latestEp = anime.episodes;
  if (collEntry) {
    const cprog = resolveCollectionProg(key, collEntry);
    if (cprog && cprog.prog && cprog.prog.currentEp != null) latestEp = (cprog.prog.currentOffset || 0) + cprog.prog.currentEp;
  }
  const prog = resolveSeasons({ ...anime, episodes: latestEp },
    chooseSeasonList(tmdbSeasonsFor((anime && (anime.title_english || anime.title)) || ''), collEntry && collEntry.seasons));
  progEl.querySelectorAll('.prog-season-head').forEach((b) => {
    b.addEventListener('click', () => {
      const n = Number(b.getAttribute('data-prog-season'));
      detailProgressOpen = (detailProgressOpen === n) ? null : n;
      refreshProgress();
    });
  });
  progEl.querySelectorAll('.prog-ep').forEach((b) => {
    b.addEventListener('click', () => {
      const n = Number(b.getAttribute('data-prog-season'));
      const ep = Number(b.getAttribute('data-prog-ep'));
      const next = !isEpWatched(key, n, ep);
      setEpWatched(key, n, ep, next);
      if (next) ensureCollectionEntry(anime);
      // La carte Suivis « Vu jusqu'à l'ép. X » suit (v93) : elle avance
      // quand on coche, recule ou s'efface quand on décoche.
      if (isFollowedItem(anime) && n === prog.currentSeason) recomputeLastSeen(anime.mal_id, prog, key);
      refreshProgress();
    });
  });
  progEl.querySelectorAll('.prog-all').forEach((b) => {
    b.addEventListener('click', () => {
      const n = Number(b.getAttribute('data-prog-season'));
      const countAttr = b.getAttribute('data-prog-count');
      const count = countAttr ? Number(countAttr) : null;
      const wasAll = isSeasonWatched(key, n, count);
      setSeasonWatched(key, n, count, !wasAll);
      if (!wasAll) ensureCollectionEntry(anime);
      if (isFollowedItem(anime) && n === prog.currentSeason && count != null) recomputeLastSeen(anime.mal_id, prog, key);
      refreshProgress();
    });
  });
}
function renderDetailSheet() {
  if (!detailCurrent) return;
  const anime = detailCurrent.anime;
  const dayKey = detailCurrent.dayKey;
  const title = anime.title_english || anime.title || t('untitled');
  const shown = shownTitle(anime.titleRomaji || anime.title, title);
  const detail = detailFor(anime);
  const img = anime.images && anime.images.jpg ? anime.images.jpg.image_url : '';
  const firstLetter = String(shown.main).trim().charAt(0).toUpperCase() || 'A';
  const coverStyle = 'width:108px;height:152px;object-fit:cover;border-radius:12px;flex-shrink:0;';
  const cover = img
    ? '<img class="detail-cover" style="' + coverStyle + '" width="108" height="152" src="' + esc(img) + '" alt="" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' +
      '<div class="detail-cover detail-cover-fallback" style="' + coverStyle + 'display:none" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>'
    : '<div class="detail-cover detail-cover-fallback" style="' + coverStyle + '" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
  const score = anime.score || (detail && detail.score) || null;
  const status = detail ? statusLabel(detail.status) : '';
  const totalEps = detail && detail.episodesTotal;
  // La fiche AniList trouvée par titre peut être celle d'une autre saison
  // (ex. Koori no Jouheki : 14 ép. « Terminé » alors que l'ép. 25 sort jeudi) :
  // si le prochain épisode dépasse le total annoncé, on n'affiche ni le total
  // ni un statut « Terminé » qui contredit la sortie à venir.
  const nextEpNum = anime.episodes ? parseInt(anime.episodes, 10) : 0;
  const metaMismatch = !!(nextEpNum && totalEps && nextEpNum > totalEps);
  const metaStatus = (metaMismatch && /finish|termin/i.test(status || '')) ? '' : status;
  const meta = [score ? '⭐ ' + score : '', metaStatus, (!metaMismatch && totalEps) ? t('episodesCount', { n: totalEps }) : ''].filter(Boolean).join(' · ');
  const genres = detail && detail.genres.length ? detail.genres : [];
  const lang = itemLang(anime);
  const time = anime.broadcast && anime.broadcast.time ? anime.broadcast.time : '';
  const nextEp = time
    ? epShort(anime.episodes || '?') + ' · ' + (dayKey ? dayLabel(dayKey) + ' ' : '') + time
    : '';
  const synopsis = descriptionFor(anime, detail);
  const following = isFollowedItem(anime);
  const chars = detail && detail.characters ? detail.characters : [];
  const similar = detail && detail.similar ? detail.similar : [];
  const trailerLink = (detail && detail.trailer) ? '<a href="https://www.youtube.com/watch?v=' + esc(detail.trailer.id) + '" target="_blank" rel="noopener">' + t('detailTrailer') + ' ↗</a>' : '';
  const infoRows = [];
  if (detail && detail.studio) infoRows.push('<div><span>Studio</span><b>' + esc(detail.studio) + '</b></div>');
  if (detail && detail.startDate) infoRows.push('<div><span>' + t('detailFirstAired') + '</span><b>' + esc(formatStartDate(detail.startDate)) + '</b></div>');
  if (lang) infoRows.push('<div><span>' + t('detailLang') + '</span><b>' + esc(lang) + '</b></div>');
  if (nextEp) infoRows.push('<div><span>' + t('detailNextEp') + '</span><b>' + esc(nextEp) + '</b></div>');
  const providers = tmdbProvidersFor(anime.titleRomaji || anime.title);
  if (providers) infoRows.push('<div><span>' + t('streamingOn') + '</span><b>' + (providers.link ? '<a href="' + esc(providers.link) + '" target="_blank" rel="noopener">' + esc(providers.providers.join(' · ')) + ' ↗</a>' : esc(providers.providers.join(' · '))) + '</b></div>');
  // Lecteur générique (v123) : on note si une lecture est en cours avant
  // le re-rendu (arrivées async, bouton Suivre…) pour la reprendre après.
  const themeWasPlaying = !!(themePlayer && themePlayer.anime === anime && !themePlayer.media.paused && !themePlayer.media.ended);
  detailContentEl.innerHTML =
    '<div class="detail-head">' + cover +
      '<div class="detail-head-text">' +
        '<h2>' + esc(shown.main) + '</h2>' +
        (shown.sub ? '<p class="detail-sub">' + esc(shown.sub) + '</p>' : '') +
        (anime.title_japanese ? '<p class="detail-sub">' + esc(anime.title_japanese) + '</p>' : '') +
        (meta ? '<p class="detail-meta">' + esc(meta) + '</p>' : '') +
        (genres.length ? '<p class="detail-genres">' + genres.map((g) => '<span class="chip">' + esc(g) + '</span>').join('') + '</p>' : '') +
      '</div>' +
    '</div>' +
    (infoRows.length ? '<div class="detail-info">' + infoRows.join('') + '</div>' : '') +
    (synopsis.text ? '<p class="detail-synopsis">' + esc(synopsis.text) + '</p>' : '') +
    (synopsis.text && getSummaryLang() === 'fr' && synopsis.lang === 'en' && !summaryLoading && !extraLoading && !tmdbLoading ? '<p class="detail-loading">' + t('detailEnNote') + '</p>' : '') +
    (detailLoading || summaryLoading || extraLoading || tmdbLoading ? '<p class="detail-loading">' + t('detailLoading') + '</p>' : '') +
    (!synopsis.text && !detailLoading && !summaryLoading && !extraLoading && !tmdbLoading ? '<p class="detail-loading">' + t('detailNoDesc') + '</p>' : '') +
    '<button class="detail-follow' + (following ? ' following' : '') + '" type="button">' +
      (following ? t('followingBtn') : t('followBtn')) +
    '</button>' +
    progressHtml(anime) +
    (chars.length ? '<h3 class="detail-sub-h">' + t('detailCharacters') + '</h3><div class="detail-chars">' + chars.map((c) => '<div class="detail-char">' + (c.image ? '<img src="' + esc(c.image) + '" alt="" loading="lazy">' : '<div class="detail-char-fallback"><span>' + esc(String(c.name).trim().charAt(0).toUpperCase() || '?') + '</span></div>') + '<span>' + esc(c.name) + '</span></div>').join('') + '</div>' : '') +
    (similar.length ? '<h3 class="detail-sub-h">' + t('detailSimilar') + '</h3><div class="trend-row detail-similar-row">' + similar.map(miniCardHtml).join('') + '</div>' : '') +
    themesHtml(anime) +
    (themesLoading ? '<p class="detail-loading">' + t('themesLoading') + '</p>' : '') +
    '<div class="detail-links">' +
      trailerLink +
      platformLinksFor(title).join('') +
      (anime.url ? '<a href="' + esc(anime.url) + '" target="_blank" rel="noopener">' + (anime.source === 'anilist' ? 'AniList ↗' : 'MyAnimeList ↗') + '</a>' : '') +
    '</div>';
  const similarRow = detailContentEl.querySelector('.detail-similar-row');
  if (similarRow && similar.length) bindMiniCards(similarRow, similar);
  const followBtn = detailContentEl.querySelector('.detail-follow');
  if (followBtn) followBtn.addEventListener('click', () => {
    toggleFollow(anime, dayKey || undefined);
    renderDetailSheet();
  });
  bindProgress(anime);
  bindThemePlayers(anime);
  restoreThemePlayer(anime, themeWasPlaying);
}
detailOverlay.addEventListener('click', (e) => {
  if (e.target === detailOverlay) closeDetail();
});
detailOverlay.querySelector('.detail-close').addEventListener('click', closeDetail);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && detailCurrent) closeDetail();
});

// ============================================================
// Nouveautés v121 : où regarder, génériques, reconnaissance
// d'anime par capture, mangas suivis, actus, stats AniList.
// ============================================================

// --- Où regarder en streaming (v121) : début ---
const PROVIDER_DISPLAY = {
  'Animation Digital Network': 'ADN',
  'Anime Digital Network Amazon Channel': 'ADN',
  'Disney Plus': 'Disney+',
  'Amazon Prime Video': 'Prime Video',
  'Netflix Standard with Ads': 'Netflix',
  'Crunchyroll Amazon Channel': 'Crunchyroll',
};
function providerDisplayName(name) { return PROVIDER_DISPLAY[name] || String(name || ''); }
// Entrée tmdb.json d'un titre (mêmes clés que frenchTitleForMap : alias
// d'arc, titre de base sans « : sous-titre », titre sans marqueur S2/S3/S4).
function tmdbEntryFor(title) {
  if (!bakedTmdbMap) return null;
  const arc = arcAliasFor(title || '');
  const keys = [arc ? arc.base : slugify(cleanTitleForSearch(title || ''))];
  const base = String(title || '').replace(/\s*:\s*[^:]*$/, '').trim();
  const baseKey = slugify(cleanTitleForSearch(base));
  if (baseKey && baseKey !== keys[0]) keys.push(baseKey);
  const baseSlug = slugify(baseTitleFor(title || ''));
  if (baseSlug && baseSlug !== keys[0] && !keys.includes(baseSlug)) keys.push(baseSlug);
  for (const k of keys) { if (bakedTmdbMap[k]) return bakedTmdbMap[k]; }
  return null;
}
// Plateformes d'abonnement FR d'un anime (tmdb.json, champ providers_fr),
// ou null si tmdb.json ne connaît pas l'anime ou n'a pas d'offre FR.
function tmdbProvidersFor(title) {
  const entry = tmdbEntryFor(title);
  if (!entry || !entry.providers_fr || !Array.isArray(entry.providers_fr.flatrate)) return null;
  const flat = entry.providers_fr.flatrate.filter(Boolean);
  if (!flat.length) return null;
  // Plusieurs offres TMDB se replient sur le même libellé (ex. « Netflix »
  // et « Netflix Standard with Ads ») : on dédoublonne après mapping.
  const providers = [];
  flat.map(providerDisplayName).forEach((p) => { if (p && !providers.includes(p)) providers.push(p); });
  return { providers, link: entry.providers_fr.link || '' };
}
// --- Où regarder en streaming (v121) : fin ---

// --- Génériques AnimeThemes (v121) : début ---
const ANIME_THEMES_URL = 'https://graphql.animethemes.moe/';
const ANIME_THEMES_QUERY = 'query ($ids: [Int!]) { findAnimeByExternalSite(site: ANILIST, id: $ids) { slug animethemes { type sequence song { title { romaji } performances { artist { name { main } } } } animethemeentries { version episodes videos { nodes { link resolution nc audio { link } } } } } } }';
const animeThemesCache = new Map();
function pickThemeVideo(entry) {
  // Une seule vidéo par entrée : la version sans crédit (nc) en 1080 si
  // elle existe, sinon la meilleure résolution disponible.
  const nodes = (entry && entry.videos && entry.videos.nodes) || [];
  if (!nodes.length) return { video: '', audio: '' };
  const sorted = nodes.slice().sort((a, b) => {
    const ncA = a.nc ? 1 : 0, ncB = b.nc ? 1 : 0;
    if (ncA !== ncB) return ncB - ncA;
    return (b.resolution || 0) - (a.resolution || 0);
  });
  const best = sorted[0] || {};
  return { video: best.link || '', audio: (best.audio && best.audio.link) || '' };
}
function normalizeAnimeThemes(json) {
  const found = (json && json.data && json.data.findAnimeByExternalSite) || [];
  const anime = found[0];
  if (!anime || !Array.isArray(anime.animethemes)) return [];
  // AnimeThemes renvoie parfois sequence: null (ex. le 2e ED de Frieren,
  // « bliss ») : on numérote dans l'ordre par type, sinon la fiche
  // affiche « ED » sans numéro. La numérotation suit la vraie séquence
  // (un générique filtré faute de vidéo consomme quand même son numéro).
  const maxSeq = {};
  return anime.animethemes.map((th) => {
    const first = (th.animethemeentries || [])[0] || {};
    const picked = pickThemeVideo(first);
    const songTitle = (th.song && th.song.title && th.song.title.romaji) || '';
    const artist = ((th.song && th.song.performances) || []).map((p) => (p.artist && p.artist.name && p.artist.name.main) || '').filter(Boolean).join(', ');
    const type = th.type || '';
    let seq = th.sequence || null;
    if (seq == null) seq = (maxSeq[type] || 0) + 1;
    maxSeq[type] = Math.max(maxSeq[type] || 0, seq);
    return { type, sequence: seq, song: songTitle, artist, episodes: first.episodes || '', video: picked.video, audio: picked.audio };
  }).filter((th) => th.video || th.audio);
}
async function fetchAnimeThemes(anilistId) {
  const id = parseInt(anilistId, 10);
  if (!id) return null;
  if (animeThemesCache.has(id)) return animeThemesCache.get(id);
  const p = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let res;
      try {
        res = await fetch(ANIME_THEMES_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ query: ANIME_THEMES_QUERY, variables: { ids: [id] } }),
          signal: controller.signal,
        });
      } finally { clearTimeout(timer); }
      if (!res.ok) return null;
      return normalizeAnimeThemes(await res.json());
    } catch { return null; }
  })();
  animeThemesCache.set(id, p);
  return p;
}
function resolveAnilistId(anime) {
  if (!anime) return null;
  if (anime.anilistId) return anime.anilistId;
  const m = /^anilist-(\d+)$/.exec(String(anime.mal_id || ''));
  if (m) return parseInt(m[1], 10);
  return null;
}
// Libellé d'un générique, ex. « OP1 « Yuusha » — YOASOBI » (v123).
function themeLabel(th) {
  return (th.type || '') + (th.sequence ? th.sequence : '') +
    (th.song ? ' « ' + th.song + ' »' : '') + (th.artist ? ' — ' + th.artist : '');
}
// URL média d'un générique selon le lecteur demandé (v123).
function themeMediaUrl(th, kind) {
  if (!th) return '';
  return kind === 'audio' ? (th.audio || '') : (th.video || '');
}
// Bascule du lecteur intégré (v123) : retaper le même bouton referme,
// tout autre tap ouvre le nouveau lecteur (un seul actif à la fois).
function themePlayerNext(current, index, kind) {
  if (current && current.index === index && current.kind === kind) return null;
  return { index, kind };
}
// Section « Génériques » de la fiche : une ligne par générique avec les
// boutons Voir / Écouter qui ouvrent le lecteur intégré (v123) au lieu
// d'ouvrir AnimeThemes dans un nouvel onglet.
function themesHtml(anime) {
  if (!anime.themes || !anime.themes.length) return '';
  const btn = (i, kind, url, label) => {
    if (!url) return '';
    const active = !!(themePlayer && themePlayer.anime === anime && themePlayer.index === i && themePlayer.kind === kind);
    return '<button class="detail-theme-btn' + (active ? ' active' : '') + '" type="button" data-theme-index="' + i +
      '" data-theme-kind="' + kind + '" aria-expanded="' + active + '">' + label + '</button>';
  };
  return '<h3 class="detail-sub-h">' + t('themesH') + '</h3><div class="detail-themes">' +
    // Titre sur sa ligne, boutons toujours en dessous, alignés en bas
    // de chaque générique quelle que soit la longueur du titre (v125).
    anime.themes.map((th, i) => '<div class="detail-theme-wrap"><div class="detail-theme"><span class="detail-theme-title">' + esc(themeLabel(th)) + '</span>' +
      '<span class="detail-theme-actions">' + btn(i, 'video', th.video, t('themesWatch')) + btn(i, 'audio', th.audio, t('themesListen')) + '</span>' +
      '</div></div>').join('') + '</div>';
}
function updateThemeButtons() {
  detailContentEl.querySelectorAll('.detail-theme-btn').forEach((b) => {
    const active = !!(themePlayer && detailCurrent && themePlayer.anime === detailCurrent.anime &&
      themePlayer.index === Number(b.dataset.themeIndex) && themePlayer.kind === b.dataset.themeKind);
    b.classList.toggle('active', active);
    b.setAttribute('aria-expanded', String(active));
  });
}
// Arrête et referme le lecteur intégré, s'il y en a un (v123).
function stopThemePlayer() {
  if (!themePlayer) return;
  const media = themePlayer.media;
  const slot = themePlayer.slot;
  themePlayer = null;
  try { media.pause(); } catch { /* déjà arrêté */ }
  media.removeAttribute('src');
  try { media.load(); } catch { /* rien à décharger */ }
  if (slot && slot.parentNode) slot.parentNode.removeChild(slot);
  updateThemeButtons();
}
// Tap sur Voir / Écouter : ouvre le lecteur sous la ligne du générique
// et lance la lecture ; retaper le même bouton referme (v123). Le src
// n'est posé qu'au tap : aucun préchargement à l'ouverture de la fiche.
function toggleThemePlayer(anime, index, kind) {
  const current = (themePlayer && themePlayer.anime === anime) ? themePlayer : null;
  const next = themePlayerNext(current, index, kind);
  stopThemePlayer();
  if (!next) return;
  const th = (anime.themes || [])[index];
  const url = themeMediaUrl(th, kind);
  const wrap = detailContentEl.querySelectorAll('.detail-theme-wrap')[index];
  if (!url || !wrap) return;
  const slot = document.createElement('div');
  slot.className = 'detail-theme-player';
  const media = document.createElement(kind);
  media.className = 'detail-theme-media';
  media.controls = true;
  if (kind === 'video') { media.playsInline = true; media.setAttribute('playsinline', ''); }
  media.preload = 'auto';
  const err = document.createElement('p');
  err.className = 'detail-theme-error';
  err.hidden = true;
  err.textContent = t('themesPlayError');
  // Secours : le lien AnimeThemes reste accessible si la lecture échoue.
  const ext = document.createElement('a');
  ext.className = 'detail-theme-external';
  ext.href = url;
  ext.target = '_blank';
  ext.rel = 'noopener';
  ext.textContent = t('themesOpenExternal');
  media.addEventListener('error', () => { media.hidden = true; err.hidden = false; }, true);
  slot.append(media, err, ext);
  wrap.appendChild(slot);
  themePlayer = { anime, index, kind, media, slot };
  media.src = url;
  updateThemeButtons();
  const p = media.play();
  if (p && p.catch) p.catch(() => { /* lecture refusée : les contrôles restent là */ });
}
function bindThemePlayers(anime) {
  detailContentEl.querySelectorAll('.detail-theme-btn').forEach((b) => {
    b.addEventListener('click', () => toggleThemePlayer(anime, Number(b.dataset.themeIndex), b.dataset.themeKind));
  });
}
// Après un re-rendu de la fiche (données async, bouton Suivre…), le
// lecteur ouvert est replacé sous sa ligne sans perdre son état ; si la
// lecture était en cours et que le re-rendu l'a mise en pause, on reprend.
function restoreThemePlayer(anime, wasPlaying) {
  if (!themePlayer || themePlayer.anime !== anime) return;
  const wrap = detailContentEl.querySelectorAll('.detail-theme-wrap')[themePlayer.index];
  if (!wrap) { stopThemePlayer(); return; }
  wrap.appendChild(themePlayer.slot);
  updateThemeButtons();
  if (wasPlaying && themePlayer.media.paused && !themePlayer.media.ended) {
    const p = themePlayer.media.play();
    if (p && p.catch) p.catch(() => { /* reprise refusée : contrôles visibles */ });
  }
}
// --- Génériques AnimeThemes (v121) : fin ---

// --- Reconnaître un anime par capture — trace.moe (v121) : début ---
const TRACE_URL = 'https://api.trace.moe/search?anilistInfo';
function formatTraceTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function traceTopResults(json, n) {
  const results = (json && Array.isArray(json.result)) ? json.result : [];
  return results.slice(0, n || 3).map((r) => ({
    anilistId: (r.anilist && r.anilist.id) ? r.anilist.id : (typeof r.anilist === 'number' ? r.anilist : null),
    titleRomaji: (r.anilist && r.anilist.title && r.anilist.title.romaji) || '',
    titleEnglish: (r.anilist && r.anilist.title && r.anilist.title.english) || '',
    episode: (r.episode == null ? null : r.episode),
    from: r.from || 0,
    to: r.to || 0,
    similarity: typeof r.similarity === 'number' ? r.similarity : 0,
    video: r.video || '',
    image: r.image || '',
  }));
}
function traceErrorKey(status) {
  if (status === 402) return 'identifyQuota';
  if (status === 413) return 'identifyTooBig';
  return 'identifyError';
}
async function identifyImageFile(file) {
  // Redimensionne la capture à ~640 px de large avant l'envoi (recommandé
  // par trace.moe : plus rapide, sans perte de précision). En cas d'échec,
  // on envoie le fichier d'origine.
  let blob = file;
  try {
    blob = (await downscaleImageFile(file, 640)) || file;
  } catch { blob = file; }
  const form = new FormData();
  form.append('image', blob, 'capture.jpg');
  const res = await fetch(TRACE_URL, { method: 'POST', body: form });
  if (!res.ok) {
    const err = new Error('trace.moe ' + res.status);
    err.status = res.status;
    throw err;
  }
  return res.json();
}
function downscaleImageFile(file, maxWidth) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        if (img.naturalWidth <= maxWidth) { URL.revokeObjectURL(url); resolve(null); return; }
        const scale = maxWidth / img.naturalWidth;
        const canvas = document.createElement('canvas');
        canvas.width = maxWidth;
        canvas.height = Math.round(img.naturalHeight * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob((b) => resolve(b || null), 'image/jpeg', 0.85);
      } catch { URL.revokeObjectURL(url); resolve(null); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}
// --- Reconnaître un anime par capture (v121) : fin ---

// --- Mangas suivis — MangaDex (v121) : début ---
// MangaDex n'autorise pas les appels directs depuis un autre site (CORS) :
// l'appli passe par le proxy public proxy.cors.dev, qui renvoie les
// données avec Access-Control-Allow-Origin: *. En cas d'échec du proxy,
// la recherche affiche simplement une erreur, sans rien casser d'autre.
const MANGADEX_PROXY = 'https://proxy.cors.dev/';
const MANGADEX_API = 'https://api.mangadex.org';
// Tags MangaDex (groupe « format », liste publique /manga/tag) exclus de
// la recherche : sans eux, « Frieren » renvoyait surtout des doujinshi
// et des anthologies avant le titre canonique.
const MANGADEX_EXCLUDED_TAGS = [
  'b13b2a48-c720-44a9-9c77-39c9979373fb', // Doujinshi
  '51d83883-4103-437c-b4b1-731cb73d786c', // Anthology
];
const MANGA_FOLLOWED_KEY = 'agenda-anime-manga-followed';
const MANGA_FEED_CACHE_KEY = 'agenda-anime-manga-feed-cache';
function getMangaFollowed() {
  try { const raw = JSON.parse(localStorage.getItem(MANGA_FOLLOWED_KEY) || '[]'); return Array.isArray(raw) ? raw : []; } catch { return []; }
}
function saveMangaFollowed(list) {
  try { localStorage.setItem(MANGA_FOLLOWED_KEY, JSON.stringify(list)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
function mangaDisplayTitle(m) {
  const titles = (m && m.attributes && m.attributes.title) || {};
  const alt = ((m && m.attributes && m.attributes.altTitles) || []).map((a) => a && (a.en || a.fr || a['ja-ro'])).find(Boolean);
  return titles.en || titles.fr || titles['ja-ro'] || alt || '';
}
function mangaStatusLabel(status) {
  return { ongoing: t('mangaStatusOngoing'), completed: t('mangaStatusCompleted'), hiatus: t('mangaStatusHiatus'), cancelled: t('mangaStatusCancelled') }[status] || status || '';
}
function mangaCoverUrl(m) {
  const rel = ((m && m.relationships) || []).find((r) => r.type === 'cover_art');
  const file = rel && rel.attributes && rel.attributes.fileName;
  if (!file || !m.id) return '';
  return MANGADEX_PROXY + 'https://uploads.mangadex.org/covers/' + m.id + '/' + file + '.256.jpg';
}
function mangaChapterUrl(ch) {
  if (!ch) return '';
  if (ch.attributes && ch.attributes.externalUrl) return ch.attributes.externalUrl;
  return 'https://mangadex.org/chapter/' + ch.id;
}
function mangaChapterLabel(ch) {
  if (!ch) return '';
  const a = ch.attributes || {};
  const num = a.chapter != null ? 'Ch. ' + a.chapter : '';
  const lang = (a.translatedLanguage || '').toUpperCase();
  const date = a.publishAt ? formatMangaDate(a.publishAt) : '';
  return [num, lang, date].filter(Boolean).join(' · ');
}
function formatMangaDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  if (getLang() === 'en') return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}
function mangaSearchUrl(query) {
  const p = new URLSearchParams();
  p.append('title', query);
  p.append('limit', '10');
  p.append('contentRating[]', 'safe');
  p.append('contentRating[]', 'suggestive');
  p.append('availableTranslatedLanguage[]', 'fr');
  p.append('availableTranslatedLanguage[]', 'en');
  p.append('includes[]', 'cover_art');
  p.append('order[relevance]', 'desc');
  MANGADEX_EXCLUDED_TAGS.forEach((id) => p.append('excludedTags[]', id));
  return MANGADEX_PROXY + MANGADEX_API + '/manga?' + p.toString();
}
// Tri des résultats MangaDex (v122) : le classement par pertinence de
// l'API met encore les dérivés avant le titre canonique (ex. « Sousou no
// Frieren: Betsutan » avant « Sousou no Frieren »). On remonte les titres
// les plus proches de la recherche, et on relègue ce qui porte encore un
// tag Doujinshi ou Anthology (filet de sécurité si le filtre de la
// requête est ignoré). Tri stable : à score égal, l'ordre de l'API reste.
function mangaHasExcludedFormatTag(m) {
  const tags = (m && m.attributes && m.attributes.tags) || [];
  return tags.some((tg) => tg && MANGADEX_EXCLUDED_TAGS.indexOf(tg.id) >= 0);
}
function mangaTitleScore(m, query) {
  const title = (mangaDisplayTitle(m) || '').toLowerCase();
  const q = String(query || '').trim().toLowerCase();
  if (!q) return 0;
  if (title === q) return 100;
  if (title.indexOf(q) === 0) return 80;
  const at = title.indexOf(q);
  if (at < 0) return 0;
  // Titre canonique = le plus court parmi ceux qui contiennent la requête.
  return Math.max(0, 60 - Math.floor((title.length - q.length) / 5));
}
function sortMangaSearchResults(results, query) {
  return (results || []).slice().map((m, i) => ({ m, i, score: mangaTitleScore(m, query) - (mangaHasExcludedFormatTag(m) ? 50 : 0) }))
    .sort((a, b) => (b.score - a.score) || (a.i - b.i))
    .map((x) => x.m);
}
function mangaFeedUrl(mangaId) {
  const p = new URLSearchParams();
  p.append('translatedLanguage[]', 'fr');
  p.append('translatedLanguage[]', 'en');
  p.append('order[chapter]', 'desc');
  p.append('limit', '1');
  p.append('contentRating[]', 'safe');
  p.append('contentRating[]', 'suggestive');
  return MANGADEX_PROXY + MANGADEX_API + '/manga/' + mangaId + '/feed?' + p.toString();
}
async function mangadexFetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { headers: { 'Accept': 'application/json' }, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; } finally { clearTimeout(timer); }
}
async function searchMangaDex(query) {
  const json = await mangadexFetchJson(mangaSearchUrl(query));
  if (!json || !Array.isArray(json.data)) return null;
  return sortMangaSearchResults(json.data, query);
}
function mangaFeedCacheGet(id) {
  try {
    const cache = JSON.parse(localStorage.getItem(MANGA_FEED_CACHE_KEY) || '{}');
    const hit = cache[id];
    if (hit && Date.now() - hit.at < 60 * 60 * 1000) return hit.chapter;
  } catch { /* ignore */ }
  return undefined;
}
function mangaFeedCacheSet(id, chapter) {
  try {
    const cache = JSON.parse(localStorage.getItem(MANGA_FEED_CACHE_KEY) || '{}');
    cache[id] = { at: Date.now(), chapter: chapter || null };
    localStorage.setItem(MANGA_FEED_CACHE_KEY, JSON.stringify(cache));
  } catch { /* ignore */ }
}
// Dernier chapitre MangaDex connu, conserve dans l'entree (v129) :
// sert a la borne corrigee des Stats (terminees lues en entier) meme
// quand le cache feed (1 h) est expire. Max strict, jamais de baisse.
function rememberMangaDexLatests(numByEntryId) {
  const pairs = Object.entries(numByEntryId || {})
    .filter(([, n]) => isFinite(Number(n)) && Number(n) > 0);
  if (!pairs.length) return;
  const list = getMangaFollowed();
  let changed = false;
  for (const [id, n] of pairs) {
    const entry = list.find((x) => x.id === id);
    if (entry && Number(n) > (Number(entry.dexLatest) || 0)) {
      entry.dexLatest = Number(n);
      changed = true;
    }
  }
  if (changed) saveMangaFollowed(list);
}
const mangaLatestInFlight = new Map();
async function fetchMangaLatest(mangaId) {
  const cached = mangaFeedCacheGet(mangaId);
  if (cached !== undefined) return cached;
  if (mangaLatestInFlight.has(mangaId)) return mangaLatestInFlight.get(mangaId);
  const p = fetchMangaLatestUncached(mangaId);
  mangaLatestInFlight.set(mangaId, p);
  try { return await p; } finally { mangaLatestInFlight.delete(mangaId); }
}
async function fetchMangaLatestUncached(mangaId) {
  const json = await mangadexFetchJson(mangaFeedUrl(mangaId));
  // Échec réseau/proxy : on ne met rien en cache (v125), sinon un hoquet
  // du proxy affichait « aucun chapitre » pendant une heure.
  if (!json || !Array.isArray(json.data)) return null;
  const ch = json.data[0] || null;
  mangaFeedCacheSet(mangaId, ch);
  return ch;
}
// --- Mangas suivis — MangaDex (v121) : fin ---

// --- Synchro mangas AniList (v124) : début ---
// Sens unique AniList → YumeCal (lecture seule, pas d'OAuth) : les
// mangas/webtoons « en cours » et « en pause » de la liste AniList
// rejoignent les suivis, avec la progression lue. Chaque titre est
// apparié à MangaDex par titre normalisé strict (romaji ou anglais) ;
// l'appariement est gardé dans l'entrée (mangadexId) pour ne pas
// re-chercher à chaque synchro. Les suivis manuels ne sont jamais
// retirés, la progression ne diminue jamais, et un manga retiré à la
// main ne revient pas tout seul (liste des retirés, comme la collection).
const ANILIST_MANGA_QUERY = 'query ($name: String) { MediaListCollection(userName: $name, type: MANGA, status_in: [CURRENT, PAUSED]) { lists { entries { progress status media { id title { romaji english } coverImage { large } chapters format } } } } }';
const MANGA_REMOVED_KEY = 'agenda-anime-manga-removed';
function getMangaRemoved() {
  try { const raw = JSON.parse(localStorage.getItem(MANGA_REMOVED_KEY) || '[]'); return Array.isArray(raw) ? raw : []; } catch { return []; }
}
function saveMangaRemoved(list) {
  try { localStorage.setItem(MANGA_REMOVED_KEY, JSON.stringify(list)); } catch { /* stockage indisponible */ }
  scheduleCloudSave();
}
// Normalisation de titre pour l'appariement strict : minuscules, sans
// accents ni ponctuation, espaces simples. « Frieren: Beyond Journey's
// End » et « Frieren Beyond Journeys End » donnent la même clé.
function normalizeMangaTitle(s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// Tous les titres connus d'un résultat MangaDex (principal + alternatifs).
function mangaDexTitleVariants(m) {
  const a = (m && m.attributes) || {};
  const out = Object.values(a.title || {});
  (a.altTitles || []).forEach((alt) => { if (alt) out.push(...Object.values(alt)); });
  return out.filter((v) => typeof v === 'string' && v);
}
// Appariement strict : un résultat MangaDex n'est retenu que si un de
// ses titres est EXACTEMENT (après normalisation) le romaji ou l'anglais
// AniList. Un mauvais appariement est pire qu'aucun. Les doujinshi et
// anthologies sont écartés même en cas d'égalité.
function matchMangaDexResult(results, titles) {
  const targets = new Set((titles || []).map(normalizeMangaTitle).filter(Boolean));
  if (!targets.size) return null;
  for (const m of results || []) {
    if (!m || !m.id || mangaHasExcludedFormatTag(m)) continue;
    if (mangaDexTitleVariants(m).some((v) => targets.has(normalizeMangaTitle(v)))) return m;
  }
  return null;
}
// Recherche MangaDex pour l'appariement : sans filtre de langue (on veut
// l'identifiant même si aucun chapitre FR/EN n'existe encore), mêmes
// exclusions doujinshi/anthologie que la recherche manuelle.
function mangaMatchSearchUrl(query) {
  const p = new URLSearchParams();
  p.append('title', query);
  p.append('limit', '10');
  p.append('contentRating[]', 'safe');
  p.append('contentRating[]', 'suggestive');
  p.append('contentRating[]', 'erotica');
  p.append('order[relevance]', 'desc');
  MANGADEX_EXCLUDED_TAGS.forEach((id) => p.append('excludedTags[]', id));
  return MANGADEX_PROXY + MANGADEX_API + '/manga?' + p.toString();
}
// Entrées AniList normalisées : romans et one-shots exclus (pas de suivi
// de chapitres), doublons entre listes fusionnés (progression max).
function normalizeAnilistManga(json) {
  const lists = (json && json.data && json.data.MediaListCollection && json.data.MediaListCollection.lists) || null;
  if (!lists) return null;
  const byId = new Map();
  for (const l of lists) {
    for (const e of l.entries || []) {
      const m = e && e.media;
      if (!m || m.id == null) continue;
      if (m.format === 'NOVEL' || m.format === 'ONE_SHOT') continue;
      const title = (m.title && (m.title.romaji || m.title.english)) || '';
      if (!title) continue;
      const progress = Math.max(0, Number(e.progress) || 0);
      const prev = byId.get(m.id);
      if (prev) { prev.progress = Math.max(prev.progress, progress); continue; }
      byId.set(m.id, {
        anilistId: m.id,
        title,
        titleEnglish: (m.title && m.title.english) || '',
        cover: (m.coverImage && m.coverImage.large) || '',
        progress,
        chapters: m.chapters != null ? Number(m.chapters) : null,
      });
    }
  }
  return Array.from(byId.values());
}
// Fusion synchro → suivis existants (fonction pure, sans écriture).
// synced : entrées AniList avec mangadexId déjà résolu (ou null).
// Règles : aucun doublon (même anilistId, même mangadexId, ou même titre
// normalisé qu'un suivi manuel), jamais de retrait, progression = max,
// cover et titre AniList sur les entrées synchronisées, retirés à la
// main ignorés. L'id d'une entrée synchronisée reste « anilist-<id> »
// (stable même si l'appariement MangaDex arrive plus tard).
function mergeMangaSync(existing, synced, removed) {
  const removedSet = new Set(removed || []);
  const list = (existing || []).map((x) => ({ ...x }));
  let added = 0, updated = 0, skipped = 0;
  for (const s of synced || []) {
    if (removedSet.has('anilist-' + s.anilistId) || (s.mangadexId && removedSet.has(s.mangadexId))) { skipped++; continue; }
    const found = list.find((x) =>
      (x.anilistId != null && x.anilistId === s.anilistId) ||
      (s.mangadexId && (x.mangadexId === s.mangadexId || x.id === s.mangadexId)) ||
      normalizeMangaTitle(x.title) === normalizeMangaTitle(s.title));
    if (!found) {
      list.push({
        id: 'anilist-' + s.anilistId,
        anilistId: s.anilistId,
        mangadexId: s.mangadexId || null,
        title: s.title,
        cover: s.cover || '',
        progress: s.progress || 0,
        chapters: s.chapters != null ? s.chapters : null,
        mangaMatchFailed: !!s.matchFailed,
        source: 'anilist',
      });
      added++;
      continue;
    }
    let changed = false;
    if (found.anilistId == null) { found.anilistId = s.anilistId; changed = true; }
    if (s.mangadexId && found.mangadexId !== s.mangadexId) { found.mangadexId = s.mangadexId; changed = true; }
    if (s.cover && found.cover !== s.cover) { found.cover = s.cover; changed = true; }
    if (s.title && found.title !== s.title) { found.title = s.title; changed = true; }
    const prog = Math.max(Number(found.progress) || 0, Number(s.progress) || 0);
    if (found.progress !== prog) { found.progress = prog; changed = true; }
    if (s.chapters != null && found.chapters !== s.chapters) { found.chapters = s.chapters; changed = true; }
    // État d'appariement (v125) : un échec réseau n'est pas un
    // « pas trouvé » définitif, la prochaine synchro réessaiera.
    const failed = !found.mangadexId && !!s.matchFailed;
    if (!!found.mangaMatchFailed !== failed) { found.mangaMatchFailed = failed; changed = true; }
    if (changed) updated++;
  }
  return { list, added, updated, skipped };
}
// Badge « nouveau chapitre » : le dernier chapitre dépasse la lecture.
// Pour un manga pas commencé (progression 0), seulement si le chapitre
// est récent (30 jours), sinon tous les vieux titres portaient le badge
// en permanence (v125).
function mangaHasNewChapter(progress, chapterNum, chapterDate, nowMs) {
  if (progress == null || chapterNum == null) return false;
  if (!(Number(chapterNum) > Number(progress))) return false;
  if (Number(progress) > 0) return true;
  const at = chapterDate ? new Date(chapterDate).getTime() : NaN;
  if (isNaN(at)) return false;
  const now = nowMs != null ? nowMs : Date.now();
  return now - at <= 30 * 24 * 60 * 60 * 1000;
}
async function fetchAnilistMangaList(name) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(ANILIST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ query: ANILIST_MANGA_QUERY, variables: { name } }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('http ' + res.status);
      return await res.json();
    } catch (e) {
      if (attempt === 3) return null;
      await new Promise((r) => setTimeout(r, attempt === 1 ? 2000 : 5000));
    } finally { clearTimeout(timer); }
  }
  return null;
}
// Appariement MangaDex d'un titre AniList : recherche romaji, puis
// anglais si le romaji ne donne rien de strict. Rythmé par l'appelant.
async function matchMangaDexFor(item) {
  const queries = [item.title, item.titleEnglish].filter((q, i, a) => q && a.indexOf(q) === i);
  let anyFailed = false;
  for (const q of queries) {
    let answered = false;
    // Retry sur échec ou réponse vide (v125) : le proxy MangaDex a des
    // hoquets transitoires, un seul essai donnait 0 apparié chez Alix.
    for (let attempt = 1; attempt <= 3; attempt++) {
      const json = await mangadexFetchJson(mangaMatchSearchUrl(q));
      const valid = !!(json && Array.isArray(json.data));
      if (valid && json.data.length) {
        answered = true;
        const hit = matchMangaDexResult(json.data, [item.title, item.titleEnglish]);
        if (hit) return { id: hit.id, status: 'matched' };
        break;
      }
      if (valid && attempt === 3) answered = true; // vide confirmé après retries
      if (attempt < 3) await new Promise((r) => setTimeout(r, attempt === 1 ? 600 : 1200));
    }
    if (!answered) anyFailed = true;
    await new Promise((r) => setTimeout(r, 350));
  }
  return { id: null, status: anyFailed ? 'failed' : 'not-found' };
}
// Synchro complète : liste AniList, appariements manquants seulement
// (cache dans l'entrée), fusion, un seul enregistrement à la fin.
async function syncMangaFromAnilist(userName, onProgress) {
  const name = String(userName || '').trim();
  if (!name) return { ok: false, error: 'empty' };
  const json = await fetchAnilistMangaList(name);
  if (!json) return { ok: false, error: 'network' };
  const items = normalizeAnilistManga(json);
  if (!items) return { ok: false, error: 'not-found' };
  const existing = getMangaFollowed();
  const knownDex = new Map();
  existing.forEach((x) => {
    if (x.anilistId != null && x.mangadexId) knownDex.set(x.anilistId, x.mangadexId);
    if (x.anilistId == null && x.id && x.id.indexOf('anilist-') !== 0) knownDex.set('title:' + normalizeMangaTitle(x.title), x.id);
  });
  let matched = 0, failed = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    item.mangadexId = knownDex.get(item.anilistId) || knownDex.get('title:' + normalizeMangaTitle(item.title)) || null;
    item.matchFailed = false;
    if (!item.mangadexId) {
      if (onProgress) onProgress(i + 1, items.length);
      const r = await matchMangaDexFor(item);
      item.mangadexId = r.id;
      item.matchFailed = r.status === 'failed';
      await new Promise((r2) => setTimeout(r2, 350));
    }
    if (item.mangadexId) matched++;
    else if (item.matchFailed) failed++;
  }
  const merged = mergeMangaSync(existing, items, getMangaRemoved());
  saveMangaFollowed(merged.list);
  setAnilistUser(name);
  return { ok: true, total: items.length, matched, failed, unmatched: items.length - matched - failed, added: merged.added, updated: merged.updated, skipped: merged.skipped };
}
// --- Synchro mangas AniList (v124) : fin ---
// --- Fiche manga, tri/filtre, stats de lecture (v126) : début ---
// Tap sur une carte « Mes mangas » : fiche au même style que la fiche
// anime. Données AniList quand l'identifiant est connu (description,
// genres, statut, chapitres/tomes, adaptation anime, recommandations),
// sinon MangaDex via le proxy existant. Pour un suivi manuel sans
// anilistId, on ne retient une fiche AniList que si le titre correspond
// EXACTEMENT (normalisé) et l'année ne contredit pas : sinon aucun
// bouton « Voir l'anime », un mauvais lien est pire qu'aucun.
function mangaDexIdOfEntry(m) {
  if (!m) return null;
  if (m.mangadexId) return m.mangadexId;
  return (m.id && String(m.id).indexOf('anilist-') !== 0) ? m.id : null;
}
function clampMangaProgress(v) {
  const n = Math.floor(Number(v));
  if (!isFinite(n) || n < 0) return 0;
  return Math.min(n, 99999);
}
// Grille de chapitres de la fiche manga (v127, manga et webtoons) :
// pastilles par chapitre, tranches de 100 depliables, comme les
// episodes des anime. Borne dure seulement si le total officiel est
// connu (manga termine, total AniList/MangaDex) : Jujutsu Kaisen
// s'arrete a 271 (borne corrigee v128, voir mangaChapterBoundTotal). Total inconnu (en cours) : grille jusqu'au dernier
// chapitre connu ou a la progression, saisie libre au-dela, car Alix
// lit parfois en avance sur MangaDex (Blue Lock lu 309, dernier 177).
// Borne dure corrigee (v128) : le total AniList compte parfois un
// chapitre extra (Jujutsu Kaisen : 272 chez AniList, dernier chapitre
// reel 271 sur MangaDex). Quand le dernier chapitre MangaDex FR/EN
// connu est proche du total (>= 90 %, traduction complete, simple
// ecart de comptage), la borne devient min(total, dernier MangaDex).
// Traduction en retard (dernier loin sous le total) : borne = total.
function mangaChapterBoundTotal(officialTotal, dexLatest) {
  const total = Math.floor(Number(officialTotal));
  if (!isFinite(total) || total <= 0) return null;
  const dex = Math.floor(Number(dexLatest));
  if (isFinite(dex) && dex > 0 && dex >= total * 0.9) return Math.min(total, dex);
  return total;
}
function mangaChapterHardCap(officialTotal, progress, dexLatest) {
  const bound = mangaChapterBoundTotal(officialTotal, dexLatest);
  if (bound == null) return null;
  // Une progression deja au-dela de la borne n'est jamais reduite.
  return Math.max(bound, clampMangaProgress(progress));
}
function mangaChapterGridMax(officialTotal, latestKnown, progress, dexLatestForCap) {
  const cap = mangaChapterHardCap(officialTotal, progress,
    dexLatestForCap != null ? dexLatestForCap : latestKnown);
  if (cap != null) return cap;
  const latest = Math.floor(Number(latestKnown));
  return Math.max(isFinite(latest) && latest > 0 ? latest : 0, clampMangaProgress(progress));
}
function clampMangaChapterInput(value, officialTotal, progress, dexLatest) {
  const n = clampMangaProgress(value);
  const cap = mangaChapterHardCap(officialTotal, progress, dexLatest);
  return cap != null ? Math.min(n, cap) : n;
}
function mangaChapterRanges(gridMax) {
  const max = Math.floor(Number(gridMax));
  const ranges = [];
  if (!isFinite(max) || max <= 0) return ranges;
  for (let start = 1; start <= max; start += 100) {
    ranges.push({ start, end: Math.min(start + 99, max) });
  }
  return ranges;
}
function mangaChapterRangeStart(chapter, gridMax) {
  const ranges = mangaChapterRanges(gridMax);
  if (!ranges.length) return null;
  const n = clampMangaProgress(chapter);
  if (n <= 0) return ranges[0].start;
  const found = ranges.find((r) => n >= r.start && n <= r.end);
  return found ? found.start : ranges[ranges.length - 1].start;
}
// Tap sur une pastille : progression reglee a ce chapitre. Retap sur le
// chapitre courant : on redescend d'un cran, comme decocher un episode.
function mangaChapterTapTarget(chapter, progress) {
  const n = clampMangaProgress(chapter);
  const p = clampMangaProgress(progress);
  return n === p ? Math.max(0, p - 1) : n;
}
// Descriptions MangaDex/AniList : le markdown brut (**gras**, ---,
// [texte](url)) ne doit pas s'afficher tel quel dans la fiche.
function stripMarkdown(text) {
  return String(text || '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/(^|\s)\*([^\*\n]+)\*/g, '$1$2')
    .replace(/(^|\s)_([^_\n]+)_/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|\s)#{1,6}\s+/g, '$1')
    .replace(/\s+---\s+/g, ' — ')
    .replace(/\s+/g, ' ').trim();
}
// Stats de lecture locales (onglet Stats) : aucun appel réseau.
function mangaReadingStats(list) {
  const items = Array.isArray(list) ? list : [];
  let chaptersRead = 0, reading = 0, notStarted = 0;
  for (const m of items) {
    const p = clampMangaProgress(m && m.progress);
    chaptersRead += p;
    if (p > 0) reading++; else notStarted++;
  }
  return { total: items.length, chaptersRead, reading, notStarted };
}
// Tri/filtre de la liste manga (fonction pure). latestById : par id
// d'entrée, { chapterNum, chapterDate, hasNew } quand le dernier
// chapitre est connu (cache MangaDex) ; inconnu = pas de badge.
const MANGA_SORT_MODES = ['all', 'new', 'reading', 'notstarted', 'name'];
function sortFilterManga(list, mode, latestById) {
  const items = (Array.isArray(list) ? list : []).slice();
  const latest = latestById || {};
  if (mode === 'new') {
    return items
      .filter((m) => latest[m.id] && latest[m.id].hasNew)
      .sort((a, b) => {
        const da = latest[a.id].chapterDate ? new Date(latest[a.id].chapterDate).getTime() : 0;
        const db = latest[b.id].chapterDate ? new Date(latest[b.id].chapterDate).getTime() : 0;
        if (db !== da) return db - da;
        return (latest[b.id].chapterNum || 0) - (latest[a.id].chapterNum || 0);
      });
  }
  if (mode === 'reading') return items.filter((m) => clampMangaProgress(m.progress) > 0);
  if (mode === 'notstarted') return items.filter((m) => clampMangaProgress(m.progress) === 0);
  if (mode === 'name') return items.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' }));
  return items;
}
const MANGA_SORT_KEY = 'agenda-anime-manga-sort';
function getMangaSortMode() {
  try {
    const v = localStorage.getItem(MANGA_SORT_KEY);
    return MANGA_SORT_MODES.includes(v) ? v : 'all';
  } catch { return 'all'; }
}
// Adaptation anime d'un manga (relations AniList) : relation ADAPTATION
// vers un anime, format TV préféré quand il y en a plusieurs.
function pickAnimeAdaptation(edges) {
  const cands = (Array.isArray(edges) ? edges : [])
    .filter((e) => e && e.relationType === 'ADAPTATION' && e.node && e.node.type === 'ANIME' && e.node.id != null)
    .map((e) => e.node);
  if (!cands.length) return null;
  const tv = cands.find((n) => n.format === 'TV');
  const n = tv || cands[0];
  return {
    id: n.id,
    title: (n.title && (n.title.romaji || n.title.english)) || '',
    cover: (n.coverImage && n.coverImage.large) || '',
    format: n.format || '',
  };
}
function normalizeAnilistMangaDetail(m) {
  if (!m || m.id == null) return null;
  const recos = ((m.recommendations && m.recommendations.edges) || [])
    .map((e) => e && e.node && e.node.mediaRecommendation)
    .filter((r) => r && r.id != null && r.id !== m.id && (!r.type || r.type === 'MANGA') && r.format !== 'NOVEL' && r.format !== 'ONE_SHOT')
    .map((r) => ({
      id: r.id,
      title: (r.title && (r.title.romaji || r.title.english)) || '',
      cover: (r.coverImage && r.coverImage.large) || '',
      score: r.averageScore ? +(r.averageScore / 10).toFixed(1) : null,
    }))
    .filter((r) => r.title)
    .slice(0, 6);
  return {
    anilistId: m.id,
    titleRomaji: (m.title && m.title.romaji) || '',
    titleEnglish: (m.title && m.title.english) || '',
    titleNative: (m.title && m.title.native) || '',
    description: stripHtml(m.description || ''),
    descriptionLang: m.description ? 'en' : '',
    genres: Array.isArray(m.genres) ? m.genres.filter((g) => typeof g === 'string' && g) : [],
    status: m.status || '',
    chapters: m.chapters != null ? Number(m.chapters) : null,
    volumes: m.volumes != null ? Number(m.volumes) : null,
    score: m.averageScore ? +(m.averageScore / 10).toFixed(1) : null,
    cover: (m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || '',
    year: (m.startDate && m.startDate.year) || null,
    adaptation: pickAnimeAdaptation(m.relations && m.relations.edges),
    recommendations: recos,
    siteUrl: m.siteUrl || ('https://anilist.co/manga/' + m.id),
  };
}
function normalizeMangaDexDetail(json) {
  const m = json && json.data;
  if (!m || !m.id) return null;
  const a = m.attributes || {};
  const desc = a.description || {};
  const tags = (Array.isArray(a.tags) ? a.tags : [])
    .map((tg) => tg && tg.attributes && tg.attributes.name && (tg.attributes.name.en || tg.attributes.name.fr))
    .filter(Boolean)
    .slice(0, 8);
  const lastChapter = a.lastChapter ? parseFloat(a.lastChapter) : null;
  const lastVolume = a.lastVolume ? parseFloat(a.lastVolume) : null;
  return {
    mangadexId: m.id,
    title: mangaDisplayTitle(m),
    descriptionFr: desc.fr ? stripMarkdown(stripHtml(desc.fr)) : '',
    descriptionEn: desc.en ? stripMarkdown(stripHtml(desc.en)) : '',
    genres: tags,
    status: a.status || '',
    chapters: (lastChapter != null && isFinite(lastChapter)) ? lastChapter : null,
    volumes: (lastVolume != null && isFinite(lastVolume)) ? lastVolume : null,
    cover: mangaCoverUrl(m),
    year: a.year || null,
  };
}
// Appariement AniList sûr pour un suivi manuel : titre normalisé exact
// (romaji ou anglais) et année compatible quand les deux sont connues.
function isExactAnilistMangaMatch(detail, title, year) {
  if (!detail || !title) return false;
  const target = normalizeMangaTitle(title);
  if (!target) return false;
  const titles = [detail.titleRomaji, detail.titleEnglish].map(normalizeMangaTitle).filter(Boolean);
  if (!titles.includes(target)) return false;
  if (year && detail.year && Number(year) !== Number(detail.year)) return false;
  return true;
}
const ANILIST_MANGA_DETAIL_FIELDS = 'id title { romaji english native } description genres status chapters volumes averageScore coverImage { large extraLarge } startDate { year } format siteUrl relations { edges { relationType node { id type format title { romaji english } coverImage { large } } } } recommendations(page: 1, perPage: 6, sort: RATING_DESC) { edges { node { mediaRecommendation { id type format title { romaji english } coverImage { large } averageScore } } } }';
const mangaDetailCache = new Map();
async function fetchAnilistMangaDetail(query, variables, cacheKey) {
  if (mangaDetailCache.has(cacheKey)) return mangaDetailCache.get(cacheKey);
  const p = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let res;
      try {
        res = await fetch(ANILIST_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ query, variables }),
          signal: controller.signal,
        });
      } finally { clearTimeout(timer); }
      if (!res.ok) return null;
      const json = await res.json();
      return normalizeAnilistMangaDetail(json && json.data && json.data.Media);
    } catch { return null; }
  })();
  mangaDetailCache.set(cacheKey, p);
  return p;
}
async function fetchMangaDexDetail(dexId) {
  const key = 'dex:' + dexId;
  if (mangaDetailCache.has(key)) return mangaDetailCache.get(key);
  const p = (async () => {
    const json = await mangadexFetchJson(MANGADEX_PROXY + MANGADEX_API + '/manga/' + dexId + '?includes[]=cover_art');
    return normalizeMangaDexDetail(json);
  })();
  mangaDetailCache.set(key, p);
  return p;
}
// Fusion AniList + MangaDex pour la fiche : AniList pilote (genres,
// statut, adaptation, recos), la description française MangaDex passe
// avant l'anglaise AniList quand le site est en français.
async function resolveMangaDetail(entry) {
  const dexId = mangaDexIdOfEntry(entry);
  const dexPromise = dexId ? fetchMangaDexDetail(dexId) : Promise.resolve(null);
  let ani = null;
  if (entry.anilistId != null) {
    ani = await fetchAnilistMangaDetail(
      'query ($id: Int) { Media(id: $id, type: MANGA) { ' + ANILIST_MANGA_DETAIL_FIELDS + ' } }',
      { id: entry.anilistId }, 'ani:' + entry.anilistId);
  }
  const dex = await dexPromise;
  if (!ani && entry.anilistId == null && entry.title) {
    const found = await fetchAnilistMangaDetail(
      'query ($s: String) { Media(search: $s, type: MANGA) { ' + ANILIST_MANGA_DETAIL_FIELDS + ' } }',
      { s: entry.title }, 'search:' + normalizeMangaTitle(entry.title));
    if (isExactAnilistMangaMatch(found, entry.title, entry.year || (dex && dex.year))) ani = found;
  }
  const lang = getLang();
  let description = '', descriptionLang = '';
  if (lang === 'fr' && dex && dex.descriptionFr) { description = dex.descriptionFr; descriptionLang = 'fr'; }
  else if (ani && ani.description) { description = ani.description; descriptionLang = 'en'; }
  else if (dex && (dex.descriptionEn || dex.descriptionFr)) {
    description = dex.descriptionEn || dex.descriptionFr;
    descriptionLang = dex.descriptionEn ? 'en' : 'fr';
  }
  return {
    anilistId: (ani && ani.anilistId) || entry.anilistId || null,
    mangadexId: dexId,
    title: (ani && (ani.titleRomaji || ani.titleEnglish)) || entry.title || (dex && dex.title) || '',
    titleEnglish: (ani && ani.titleEnglish) || '',
    titleNative: (ani && ani.titleNative) || '',
    cover: (ani && ani.cover) || entry.cover || (dex && dex.cover) || '',
    description,
    descriptionLang,
    genres: (ani && ani.genres.length) ? ani.genres : ((dex && dex.genres) || []),
    status: (ani && ani.status) || (dex && dex.status) || entry.status || '',
    chapters: (ani && ani.chapters != null) ? ani.chapters : ((dex && dex.chapters != null) ? dex.chapters : (entry.chapters != null ? entry.chapters : null)),
    // Total officiel (borne dure de la grille, v127) : seulement un
    // manga termine/annule dont le total est connu. En cours : null,
    // aucune borne, la lecture en avance reste possible.
    chaptersTotal: (ani && ani.chapters != null && (ani.status === 'FINISHED' || ani.status === 'CANCELLED'))
      ? ani.chapters
      : ((dex && dex.chapters != null && (dex.status === 'completed' || dex.status === 'cancelled')) ? dex.chapters : null),
    dexLastChapter: dex && dex.chapters != null ? dex.chapters : null,
    volumes: (ani && ani.volumes != null) ? ani.volumes : ((dex && dex.volumes != null) ? dex.volumes : null),
    score: ani ? ani.score : null,
    year: (ani && ani.year) || entry.year || (dex && dex.year) || null,
    adaptation: ani ? ani.adaptation : null,
    recommendations: ani ? ani.recommendations : [],
    siteUrl: ani ? ani.siteUrl : '',
  };
}
function mangaDetailStatusLabel(status) {
  const map = { RELEASING: 'mangaStatusOngoing', FINISHED: 'mangaStatusCompleted', HIATUS: 'mangaStatusHiatus', CANCELLED: 'mangaStatusCancelled', NOT_YET_RELEASED: 'mangaStatusOngoing' };
  if (map[status]) return t(map[status]);
  return mangaStatusLabel(status);
}
function findFollowedManga(entry, detail) {
  const dexId = (detail && detail.mangadexId) || mangaDexIdOfEntry(entry);
  const aniId = (detail && detail.anilistId) || entry.anilistId || null;
  return getMangaFollowed().find((x) =>
    x.id === entry.id ||
    (aniId != null && x.anilistId === aniId) ||
    (dexId && (x.mangadexId === dexId || x.id === dexId))) || null;
}

// Panneau fiche manga : même présentation que la fiche anime.
const mangaDetailOverlay = document.createElement('div');
mangaDetailOverlay.id = 'mangaDetailOverlay';
mangaDetailOverlay.className = 'detail-overlay';
mangaDetailOverlay.hidden = true;
mangaDetailOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:51;justify-content:center;';
mangaDetailOverlay.innerHTML = '<div class="detail-sheet" role="dialog" aria-modal="true" aria-label="' + t('mangaDetailAria') + '" style="width:100%;max-width:560px;max-height:88vh;overflow-y:auto;background:var(--bg-card, #17172a);color:var(--text, #fff);padding:12px 16px 28px;"><button class="detail-close" type="button" aria-label="' + t('detailCloseAria') + '">✕</button><div id="mangaDetailContent"></div></div>';
document.body.appendChild(mangaDetailOverlay);
const mangaDetailContentEl = document.getElementById('mangaDetailContent');
let mangaDetailCurrent = null; // { entry, detail, latest, loading, seq }
let mangaDetailSeq = 0;
function openMangaDetail(entry) {
  const seq = ++mangaDetailSeq;
  mangaDetailCurrent = { entry, detail: null, latest: undefined, loading: true, seq };
  renderMangaDetail();
  mangaDetailOverlay.hidden = false;
  mangaDetailOverlay.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  const dexId = mangaDexIdOfEntry(entry);
  const latestPromise = dexId ? fetchMangaLatest(dexId) : Promise.resolve(null);
  resolveMangaDetail(entry).then((detail) => {
    if (!mangaDetailCurrent || mangaDetailCurrent.seq !== seq) return;
    mangaDetailCurrent.detail = detail;
    mangaDetailCurrent.loading = false;
    // Appariement AniList exact trouvé pour un suivi manuel : on le
    // garde dans l'entrée, la fiche suivante sera directe.
    const followed = findFollowedManga(entry, detail);
    if (followed && followed.anilistId == null && detail.anilistId != null) {
      const list = getMangaFollowed();
      const target = list.find((x) => x.id === followed.id);
      if (target) { target.anilistId = detail.anilistId; saveMangaFollowed(list); }
    }
    renderMangaDetail();
  });
  latestPromise.then((ch) => {
    if (ch && ch.attributes && ch.attributes.chapter != null) {
      rememberMangaDexLatests({ [entry.id]: parseFloat(ch.attributes.chapter) });
    }
    if (!mangaDetailCurrent || mangaDetailCurrent.seq !== seq) return;
    mangaDetailCurrent.latest = ch;
    renderMangaDetail();
  });
}
function closeMangaDetail() {
  mangaDetailCurrent = null;
  mangaDetailOverlay.hidden = true;
  mangaDetailOverlay.style.display = 'none';
  document.body.style.overflow = '';
}
function mangaRecoHtml(r) {
  const firstLetter = String(r.title || '?').trim().charAt(0).toUpperCase() || '?';
  return '<div class="trend-card" data-manga-reco="' + esc(String(r.id)) + '" role="button" tabindex="0">' +
    (r.cover ? '<img src="' + esc(r.cover) + '" alt="" loading="lazy">' : '<div class="trend-card-fallback"><span>' + esc(firstLetter) + '</span></div>') +
    '<p class="trend-card-title" title="' + esc(r.title) + '">' + esc(r.title) + '</p>' +
    (r.score ? '<p class="trend-card-score">⭐ ' + r.score + '</p>' : '') +
  '</div>';
}
function renderMangaDetail() {
  if (!mangaDetailCurrent || !mangaDetailContentEl) return;
  const { entry, detail, latest, loading } = mangaDetailCurrent;
  const title = (detail && detail.title) || entry.title || t('untitled');
  const sub = detail && detail.titleEnglish && detail.titleEnglish !== title ? detail.titleEnglish : '';
  const cover = (detail && detail.cover) || entry.cover || '';
  const firstLetter = String(title).trim().charAt(0).toUpperCase() || '?';
  const coverStyle = 'width:108px;height:152px;object-fit:cover;border-radius:12px;flex-shrink:0;';
  const coverHtml = cover
    ? '<img class="detail-cover" style="' + coverStyle + '" width="108" height="152" src="' + esc(cover) + '" alt="" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}">' +
      '<div class="detail-cover detail-cover-fallback" style="' + coverStyle + 'display:none" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>'
    : '<div class="detail-cover detail-cover-fallback" style="' + coverStyle + '" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>';
  const followed = findFollowedManga(entry, detail);
  const progress = followed ? clampMangaProgress(followed.progress) : 0;
  const status = detail ? mangaDetailStatusLabel(detail.status) : (entry.status ? mangaStatusLabel(entry.status) : '');
  const meta = [
    detail && detail.score ? '⭐ ' + detail.score : '',
    status,
    detail && detail.year ? String(detail.year) : '',
  ].filter(Boolean).join(' · ');
  const genres = detail && detail.genres.length ? detail.genres : [];
  // Borne corrigee (v128) calculee tot : l'en-tete affiche le total
  // corrige (Jujutsu Kaisen 271), pas le total brut AniList (272).
  const latestNum = latest && latest.attributes && latest.attributes.chapter != null
    ? parseFloat(latest.attributes.chapter) : null;
  const officialTotal = detail && detail.chaptersTotal != null ? detail.chaptersTotal : null;
  const dexKnown = Math.max(
    isFinite(latestNum) && latestNum > 0 ? latestNum : 0,
    detail && detail.dexLastChapter != null ? detail.dexLastChapter : 0) || null;
  const dexLatestForCap = (isFinite(latestNum) && latestNum > 0)
    ? latestNum
    : (detail && detail.dexLastChapter != null ? detail.dexLastChapter : null);
  const chapterBound = mangaChapterBoundTotal(officialTotal, dexLatestForCap);
  const displayChapters = chapterBound != null ? chapterBound
    : (detail && detail.chapters != null ? detail.chapters : null);
  const infoRows = [];
  if (displayChapters != null) infoRows.push('<div><span>' + (getLang() === 'en' ? 'Chapters' : 'Chapitres') + '</span><b>' + esc(t('mangaChaptersCount', { n: displayChapters })) + '</b></div>');
  if (detail && detail.volumes != null) infoRows.push('<div><span>' + (getLang() === 'en' ? 'Volumes' : 'Tomes') + '</span><b>' + esc(t('mangaVolumesCount', { n: detail.volumes })) + '</b></div>');
  const dexId = (detail && detail.mangadexId) || mangaDexIdOfEntry(entry);
  if (dexId) {
    const latestText = latest === undefined
      ? t('mangaChaptersLoading')
      : (latest ? t('mangaLatest') + ' : ' + mangaChapterLabel(latest) : t('mangaNoChapter'));
    infoRows.push('<div><span>MangaDex</span><b>' + esc(latestText) + '</b></div>');
  } else if (entry.mangaMatchFailed) {
    infoRows.push('<div><span>MangaDex</span><b>' + esc(t('mangaMatchFailed')) + '</b></div>');
  } else if (entry.anilistId != null || (detail && detail.anilistId != null)) {
    infoRows.push('<div><span>MangaDex</span><b>' + esc(t('mangaNotOnDex')) + '</b></div>');
  }
  const hasNew = !!(latest && followed && mangaHasNewChapter(progress,
    latest.attributes && latest.attributes.chapter != null ? parseFloat(latest.attributes.chapter) : null,
    latest.attributes && (latest.attributes.publishAt || latest.attributes.readableAt || latest.attributes.createdAt)));
  const readUrl = latest ? mangaChapterUrl(latest) : (dexId ? 'https://mangadex.org/title/' + dexId : '');
  const recos = detail && detail.recommendations.length ? detail.recommendations : [];
  // Grille de chapitres (v127) : borne dure si total officiel connu,
  // sinon jusqu'au dernier chapitre MangaDex connu ou a la progression.
  // La grille va jusqu'au plus grand des deux connus (dexKnown) quand
  // il n'y a pas de borne.
  const chapterCap = mangaChapterHardCap(officialTotal, progress, dexLatestForCap);
  const gridMax = mangaChapterGridMax(officialTotal, dexKnown, progress, dexLatestForCap);
  const ranges = mangaChapterRanges(gridMax);
  const openRangeStart = mangaDetailCurrent.openRange === undefined
    ? mangaChapterRangeStart(progress, gridMax)
    : mangaDetailCurrent.openRange;
  const rangesHtml = ranges.map((r) => {
    const open = openRangeStart === r.start;
    const readInRange = Math.max(0, Math.min(progress, r.end) - r.start + 1);
    let pills = '';
    if (open) {
      for (let n = r.start; n <= r.end; n++) {
        pills += '<button class="prog-ep manga-chapter' + (n <= progress ? ' seen' : '') + (n === progress ? ' current' : '') +
          '" type="button" data-manga-chapter="' + n + '" aria-label="' + esc(t('mangaChapterAria', { n })) +
          '" aria-pressed="' + (n <= progress) + '">' + n + '</button>';
      }
    }
    return '<div class="prog-season">' +
      '<button class="prog-season-head' + (open ? ' open' : '') + '" type="button" data-manga-range="' + r.start + '">' +
        '<span>' + esc(t('mangaChaptersRange', { a: r.start, b: r.end })) + '</span>' +
        '<span class="prog-count">' + esc(t('mangaRangeRead', { n: progress >= r.start ? readInRange : 0, total: r.end - r.start + 1 })) + '</span>' +
        '<span class="prog-chev">' + (open ? '▾' : '▸') + '</span>' +
      '</button>' +
      (open ? '<div class="prog-eps manga-chapters">' + pills + '</div>' : '') +
    '</div>';
  }).join('');
  mangaDetailContentEl.innerHTML =
    '<div class="detail-head">' + coverHtml +
      '<div class="detail-head-text">' +
        '<h2>' + esc(title) + '</h2>' +
        (sub ? '<p class="detail-sub">' + esc(sub) + '</p>' : '') +
        (detail && detail.titleNative ? '<p class="detail-sub">' + esc(detail.titleNative) + '</p>' : '') +
        (meta ? '<p class="detail-meta">' + esc(meta) + (hasNew ? ' <span class="manga-new-badge">' + esc(t('mangaNewChapter')) + '</span>' : '') + '</p>' : '') +
        (genres.length ? '<p class="detail-genres">' + genres.map((g) => '<span class="chip">' + esc(g) + '</span>').join('') + '</p>' : '') +
      '</div>' +
    '</div>' +
    (infoRows.length ? '<div class="detail-info">' + infoRows.join('') + '</div>' : '') +
    (detail && detail.description ? '<p class="detail-synopsis">' + esc(detail.description) + '</p>' : '') +
    (detail && detail.description && getLang() === 'fr' && detail.descriptionLang === 'en' ? '<p class="detail-loading">' + t('mangaDescEnNote') + '</p>' : '') +
    (loading ? '<p class="detail-loading">' + t('detailLoading') + '</p>' : '') +
    (!loading && detail && !detail.description ? '<p class="detail-loading">' + t('mangaNoDesc') + '</p>' : '') +
    '<button class="detail-follow' + (followed ? ' following' : '') + '" type="button" data-manga-detail-follow>' +
      (followed ? t('mangaUnfollowBtn') : t('mangaFollowBtn')) +
    '</button>' +
    (followed
      ? '<div class="manga-progress-wrap"><h3 class="detail-sub-h">' + t('mangaProgressH') + '</h3>' +
        '<p class="detail-loading manga-progress-state">' + esc(progress > 0 ? t('mangaReadUpTo', { n: progress }) : t('mangaNotStarted')) + '</p>' +
        (ranges.length
          ? '<div class="detail-progress manga-ranges">' + rangesHtml + '</div>'
          : '<p class="detail-loading">' + esc(loading ? t('detailLoading') : t('mangaNoChapterKnown')) + '</p>') +
        '<div class="manga-progress-input-row">' +
          '<label>' + esc(t('mangaProgressLabel')) +
            ' <input type="number" inputmode="numeric" min="0" max="' + (chapterCap != null ? chapterCap : 99999) + '" step="1" value="' + progress + '" data-manga-progress-input aria-label="' + esc(t('mangaProgressLabel')) + '">' +
          '</label>' +
          (chapterBound != null ? '<span class="manga-progress-cap">/ ' + chapterBound + '</span>' : '') +
        '</div></div>'
      : '') +
    (detail && detail.adaptation
      ? '<button class="detail-follow following manga-anime-btn" type="button" data-manga-watch-anime>' + t('mangaWatchAnime') + '</button>'
      : '') +
    (readUrl ? '<a class="manga-read-btn" href="' + esc(readUrl) + '" target="_blank" rel="noopener">' + t('mangaRead') + '</a>' : '') +
    ((dexId || (detail && detail.siteUrl))
      ? '<div class="detail-links">' +
        (dexId ? '<a href="https://mangadex.org/title/' + esc(dexId) + '" target="_blank" rel="noopener">MangaDex ↗</a>' : '') +
        (detail && detail.siteUrl ? '<a href="' + esc(detail.siteUrl) + '" target="_blank" rel="noopener">AniList ↗</a>' : '') +
        '</div>'
      : '') +
    (recos.length ? '<h3 class="detail-sub-h">' + t('detailSimilar') + '</h3><div class="trend-row manga-reco-row">' + recos.map(mangaRecoHtml).join('') + '</div>' : '');
  const followBtn = mangaDetailContentEl.querySelector('[data-manga-detail-follow]');
  if (followBtn) followBtn.addEventListener('click', () => {
    const current = findFollowedManga(entry, detail);
    if (current) {
      saveMangaFollowed(getMangaFollowed().filter((x) => x.id !== current.id));
      const removed = getMangaRemoved();
      [current.id, current.mangadexId, current.anilistId != null ? 'anilist-' + current.anilistId : null]
        .filter(Boolean).forEach((k) => { if (!removed.includes(k)) removed.push(k); });
      saveMangaRemoved(removed);
      showToast('« ' + title + ' » ' + t('mangaRemoved'));
    } else {
      const list = getMangaFollowed();
      const aniId = (detail && detail.anilistId) || entry.anilistId || null;
      list.push({
        id: entry.id || (aniId != null ? 'anilist-' + aniId : dexId),
        anilistId: aniId,
        mangadexId: dexId || null,
        title,
        cover: cover || '',
        progress: 0,
        chapters: detail && detail.chapters != null ? detail.chapters : null,
        status: entry.status || '',
        year: (detail && detail.year) || entry.year || null,
        source: aniId != null ? 'anilist' : 'mangadex',
      });
      saveMangaFollowed(list);
      saveMangaRemoved(getMangaRemoved().filter((k) =>
        k !== entry.id && k !== dexId && (aniId == null || k !== 'anilist-' + aniId)));
      showToast('« ' + title + ' » ' + t('mangaAdded'));
    }
    renderManga();
    renderMangaDetail();
  });
  const saveProgress = (value, openTargetRange) => {
    const current = findFollowedManga(entry, detail);
    if (!current) return;
    const next = clampMangaChapterInput(value, officialTotal, progress, dexLatestForCap);
    if (openTargetRange && mangaDetailCurrent) {
      mangaDetailCurrent.openRange = mangaChapterRangeStart(next, mangaChapterGridMax(officialTotal, dexKnown, next, dexLatestForCap));
    }
    const list = getMangaFollowed();
    const target = list.find((x) => x.id === current.id);
    if (!target) return;
    target.progress = next;
    saveMangaFollowed(list);
    renderManga();
    renderMangaDetail();
  };
  mangaDetailContentEl.querySelectorAll('[data-manga-range]').forEach((b) => {
    b.addEventListener('click', () => {
      const start = Number(b.getAttribute('data-manga-range'));
      if (mangaDetailCurrent) mangaDetailCurrent.openRange = (openRangeStart === start) ? null : start;
      renderMangaDetail();
    });
  });
  mangaDetailContentEl.querySelectorAll('[data-manga-chapter]').forEach((b) => {
    b.addEventListener('click', () => saveProgress(mangaChapterTapTarget(Number(b.getAttribute('data-manga-chapter')), progress)));
  });
  const progressInput = mangaDetailContentEl.querySelector('[data-manga-progress-input]');
  if (progressInput) progressInput.addEventListener('change', () => saveProgress(progressInput.value, true));
  const watchBtn = mangaDetailContentEl.querySelector('[data-manga-watch-anime]');
  if (watchBtn && detail && detail.adaptation) watchBtn.addEventListener('click', () => {
    const adaptation = detail.adaptation;
    closeMangaDetail();
    openMiniCard({ id: adaptation.id, title: adaptation.title, image: adaptation.cover, score: null });
  });
  const recoRow = mangaDetailContentEl.querySelector('.manga-reco-row');
  if (recoRow && recos.length) {
    recoRow.querySelectorAll('[data-manga-reco]').forEach((el) => {
      el.addEventListener('click', () => {
        const r = recos.find((x) => String(x.id) === el.getAttribute('data-manga-reco'));
        if (r) openMangaDetail({ id: 'anilist-' + r.id, anilistId: r.id, title: r.title, cover: r.cover, progress: 0 });
      });
    });
  }
}
mangaDetailOverlay.addEventListener('click', (e) => {
  if (e.target === mangaDetailOverlay) closeMangaDetail();
});
mangaDetailOverlay.querySelector('.detail-close').addEventListener('click', closeMangaDetail);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mangaDetailCurrent) closeMangaDetail();
});
// --- Fiche manga, tri/filtre, stats de lecture (v126) : fin ---


// --- Actus anime — RSS via rss2json (v121) : début ---
const NEWS_CACHE_KEY = 'agenda-anime-news-cache';
const NEWS_TTL_MS = 3 * 60 * 60 * 1000;
const NEWS_FEEDS = [
  { source: 'Crunchyroll', url: 'https://cr-news-api-service.prd.crunchyrollsvc.com/v1/fr-FR/rss' },
  { source: 'ANN', url: 'https://www.animenewsnetwork.com/news/rss.xml' },
];
function newsSourceLabel(source) { return source === 'ANN' ? 'Anime News Network' : source; }
// Image d'un item RSS quand le flux en expose une (v125) : thumbnail,
// enclosure, ou première balise img du contenu. Le flux ANN via rss2json
// n'en expose aucune (vérifié le 12 déc. 2026 : thumbnail vide,
// enclosure vide, pas d'img) — voir enrichNewsImages plus bas.
function newsThumbFromItem(item) {
  if (!item) return '';
  const direct = String(item.thumbnail || '').trim();
  if (direct) return direct;
  const enc = item.enclosure;
  if (enc && typeof enc === 'object') {
    const fromEnc = String(enc.thumbnail || enc.link || enc.url || '').trim();
    if (/^https?:\/\//.test(fromEnc)) return fromEnc;
  }
  const html = String(item.content || '') + ' ' + String(item.description || '');
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  return (m && /^https?:\/\//.test(m[1])) ? m[1] : '';
}
function normalizeNewsItem(item, source) {
  if (!item || !item.title || !item.link) return null;
  const raw = String(item.pubDate || '').trim().replace(' ', 'T');
  const date = raw ? new Date(raw.endsWith('Z') ? raw : raw + 'Z') : null;
  return {
    title: String(item.title).trim(),
    link: String(item.link).trim(),
    date: (date && !isNaN(date)) ? date.toISOString() : '',
    thumb: newsThumbFromItem(item),
    source,
  };
}
// Image de partage (og:image) d'une page d'article (v125).
function extractOgImage(html) {
  const text = String(html || '');
  const m = /<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(text)
    || /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i.exec(text);
  const url = m ? m[1].replace(/&amp;/g, '&').trim() : '';
  return /^https?:\/\//.test(url) ? url : '';
}
// Les actus ANN arrivent sans image dans le flux : on récupère la vraie
// image de l'article (og:image) via le même proxy CORS que MangaDex,
// après l'affichage, sans bloquer la liste. Aucune image inventée : en
// cas d'échec, le placeholder reste. Concurrence limitée à 3.
async function enrichNewsImages(items) {
  const todo = (items || []).filter((it) => it && !it.thumb && /^https:\/\/(www\.)?animenewsnetwork\.com\//.test(it.link || ''));
  if (!todo.length) return false;
  let changed = false;
  let next = 0;
  async function worker() {
    while (next < todo.length) {
      const it = todo[next++];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch('https://proxy.cors.dev/' + it.link, { signal: controller.signal });
        if (res.ok) {
          const img = extractOgImage(await res.text());
          if (img) { it.thumb = img; changed = true; }
        }
      } catch { /* placeholder conservé */ } finally { clearTimeout(timer); }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return changed;
}
function mergeNewsItems(lists) {
  const seen = new Set();
  const all = [];
  (lists || []).flat().forEach((it) => {
    if (!it || seen.has(it.link)) return;
    seen.add(it.link);
    all.push(it);
  });
  all.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return all.slice(0, 20);
}
function formatNewsDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  if (getLang() === 'en') return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}
async function fetchNewsLive() {
  try {
    const results = await Promise.all(NEWS_FEEDS.map(async (f) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(f.url) + '&count=10', { signal: controller.signal });
        if (!res.ok) return [];
        const json = await res.json();
        if (!json || json.status !== 'ok' || !Array.isArray(json.items)) return [];
        return json.items.map((it) => normalizeNewsItem(it, f.source)).filter(Boolean);
      } catch { return []; } finally { clearTimeout(timer); }
    }));
    const merged = mergeNewsItems(results);
    return merged.length ? merged : null;
  } catch { return null; }
}
async function fetchNewsBaked() {
  try {
    const res = await fetch('news.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !Array.isArray(json.items)) return null;
    return { items: json.items, generatedAt: json.generated_at || '' };
  } catch { return null; }
}
// --- Actus anime (v121) : fin ---

// --- Stats AniList (v121) : début ---
const ANILIST_STATS_QUERY = 'query ($name: String) { User(name: $name) { statistics { anime { count meanScore minutesWatched episodesWatched statuses { status count } } } } }';
const ANILIST_STATS_CACHE_KEY = 'agenda-anime-anilist-stats';
const ANILIST_STATS_TTL_MS = 60 * 60 * 1000;
let anilistStatsMem = null;
function formatDecimal1(x) {
  const v = Math.round((x || 0) * 10) / 10;
  return String(v).replace('.', getLang() === 'en' ? '.' : ',');
}
function anilistStatusLabel(status) {
  return { CURRENT: t('statsStatusWatching'), COMPLETED: t('statsStatusCompleted'), PLANNING: t('statsStatusPlanning'), PAUSED: t('statsStatusPaused'), DROPPED: t('statsStatusDropped'), REPEATING: t('statsStatusRepeating') }[status] || status || '';
}
// Alix ne note pas ses anime sur AniList : meanScore vaut 0, afficher
// « 0 » serait trompeur — on affiche un tiret. (v122)
function anilistMeanScoreLabel(meanScore) {
  if (!meanScore) return '—';
  return formatDecimal1(meanScore);
}
function normalizeAnilistStats(json) {
  const a = json && json.data && json.data.User && json.data.User.statistics && json.data.User.statistics.anime;
  if (!a) return null;
  // Les stats AniList peuvent être à zéro alors que la liste est bien
  // remplie (agrégation en retard côté AniList) : on ne les affiche pas.
  if (!a.count) return null;
  return {
    count: a.count,
    meanScore: a.meanScore || 0,
    minutesWatched: a.minutesWatched || 0,
    episodesWatched: a.episodesWatched || 0,
    statuses: (Array.isArray(a.statuses) ? a.statuses : []).filter((s) => s && s.count > 0),
  };
}
async function fetchAnilistStats(name) {
  if (!name) return null;
  try {
    const cached = JSON.parse(localStorage.getItem(ANILIST_STATS_CACHE_KEY) || 'null');
    if (cached && Date.now() - cached.at < ANILIST_STATS_TTL_MS && cached.name === name && cached.stats) return cached.stats;
  } catch { /* ignore */ }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let res;
    try {
      res = await fetch(ANILIST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ query: ANILIST_STATS_QUERY, variables: { name } }),
        signal: controller.signal,
      });
    } finally { clearTimeout(timer); }
    if (!res.ok) return null;
    const stats = normalizeAnilistStats(await res.json());
    if (stats) {
      try { localStorage.setItem(ANILIST_STATS_CACHE_KEY, JSON.stringify({ at: Date.now(), name, stats })); } catch { /* ignore */ }
    }
    return stats;
  } catch { return null; }
}
// --- Stats AniList (v121) : fin ---

// --- Rendu des vues v121 ---
let mangaSearchTimer = null;
let mangaSearchSeq = 0;
let mangaRenderSeq = 0;
function renderManga(opts) {
  if (!mangaListEl) return;
  refreshMangaSyncBtn();
  const seq = ++mangaRenderSeq;
  const followed = getMangaFollowed();
  const mode = getMangaSortMode();
  document.querySelectorAll('[data-manga-sort]').forEach((b) => {
    const active = b.getAttribute('data-manga-sort') === mode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  const sortRow = document.querySelector('.manga-sort');
  if (sortRow) sortRow.hidden = followed.length === 0;
  if (mangaEmptyEl) mangaEmptyEl.hidden = followed.length > 0;
  // Dernier chapitre connu (cache) pour le badge et le tri « Nouveaux
  // chapitres » dès l'affichage, sans attendre le réseau.
  const latestById = {};
  const cachedChapter = {};
  followed.forEach((m) => {
    const dexId = mangaDexIdOfEntry(m);
    if (!dexId) return;
    const ch = mangaFeedCacheGet(dexId);
    if (ch === undefined) return;
    cachedChapter[m.id] = ch;
    if (ch) {
      const num = ch.attributes && ch.attributes.chapter != null ? parseFloat(ch.attributes.chapter) : null;
      const date = ch.attributes && (ch.attributes.publishAt || ch.attributes.readableAt || ch.attributes.createdAt);
      latestById[m.id] = { chapterNum: num, chapterDate: date, hasNew: mangaHasNewChapter(m.progress, num, date) };
    }
  });
  rememberMangaDexLatests(Object.fromEntries(
    Object.entries(latestById).map(([id, v]) => [id, v.chapterNum])));
  const shown = sortFilterManga(followed, mode, latestById);
  if (mangaFilteredEmptyEl) {
    mangaFilteredEmptyEl.hidden = !(followed.length > 0 && shown.length === 0);
    mangaFilteredEmptyEl.textContent = t('mangaFilteredEmpty');
  }
  mangaListEl.innerHTML = '';
  shown.forEach((m) => {
    const li = document.createElement('li');
    li.className = 'manga-card';
    const title = m.title || '';
    const firstLetter = String(title).trim().charAt(0).toUpperCase() || '?';
    const dexId = mangaDexIdOfEntry(m);
    const progressLine = m.progress != null
      ? '<br><small>' + esc(m.progress > 0 ? t('mangaReadUpTo', { n: m.progress }) : t('mangaNotStarted')) + '</small>'
      : '';
    const cached = cachedChapter[m.id];
    const latestText = !dexId
      ? (m.mangaMatchFailed ? t('mangaMatchFailed') : t('mangaNotOnDex'))
      : (cached === undefined ? t('mangaChaptersLoading') : (cached ? t('mangaLatest') + ' : ' + mangaChapterLabel(cached) : t('mangaNoChapter')));
    const hasNew = !!(latestById[m.id] && latestById[m.id].hasNew);
    li.innerHTML =
      (m.cover
        ? '<img src="' + esc(m.cover) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">'
        : '<div class="followed-thumb-fallback" style="width:40px;height:56px;border-radius:6px;flex-shrink:0" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>') +
      '<div class="manga-card-body"><strong>' + esc(title) + '</strong>' +
      ' <span class="manga-new-badge" data-manga-new="' + esc(m.id) + '"' + (hasNew ? '' : ' hidden') + '>' + esc(t('mangaNewChapter')) + '</span>' +
      (m.status ? '<br><small>' + esc(mangaStatusLabel(m.status)) + (m.year ? ' · ' + esc(String(m.year)) : '') + '</small>' : '') +
      progressLine +
      '<br><small class="manga-latest" data-manga-latest="' + esc(m.id) + '">' + esc(latestText) + '</small></div>' +
      '<div class="manga-card-actions"><button class="chip manga-read-btn" type="button" data-manga-read="' + esc(m.id) + '"' + (cached ? '' : ' hidden') + '>' + esc(t('mangaRead')) + '</button>' +
      '<button class="chip" type="button" data-manga-unfollow="' + esc(m.id) + '" aria-label="' + esc(t('collectionRemove')) + '">✕</button></div>';
    // Tap sur la carte : fiche manga (v126). Les boutons gardent leur
    // action sans ouvrir la fiche.
    li.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('a')) return;
      openMangaDetail(m);
    });
    const readBtn = li.querySelector('[data-manga-read]');
    if (readBtn && cached) {
      readBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.open(mangaChapterUrl(cached), '_blank', 'noopener');
      });
    }
    mangaListEl.appendChild(li);
  });
  mangaListEl.querySelectorAll('[data-manga-unfollow]').forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = btn.getAttribute('data-manga-unfollow');
    const entry = getMangaFollowed().find((x) => x.id === id);
    saveMangaFollowed(getMangaFollowed().filter((x) => x.id !== id));
    // Retiré à la main : la synchro AniList ne le ramènera pas (v124).
    if (entry) {
      const removed = getMangaRemoved();
      [entry.id, entry.mangadexId, entry.anilistId != null ? 'anilist-' + entry.anilistId : null]
        .filter(Boolean).forEach((k) => { if (!removed.includes(k)) removed.push(k); });
      saveMangaRemoved(removed);
    }
    renderManga();
  }));
  // Dernier chapitre de chaque suivi apparié pas encore en cache, un
  // par un (limite MangaDex). En tri « Nouveaux chapitres », on
  // ré-affiche une fois les badges connus pour filtrer/trier juste.
  (async () => {
    let fetchedAny = false;
    for (const m of followed) {
      if (seq !== mangaRenderSeq) return;
      const dexId = mangaDexIdOfEntry(m);
      if (!dexId || cachedChapter[m.id] !== undefined) continue;
      fetchedAny = true;
      const ch = await fetchMangaLatest(dexId);
      if (ch && ch.attributes && ch.attributes.chapter != null) {
        rememberMangaDexLatests({ [m.id]: parseFloat(ch.attributes.chapter) });
      }
      if (seq !== mangaRenderSeq) return;
      const el = mangaListEl.querySelector('[data-manga-latest="' + CSS.escape(m.id) + '"]');
      if (el) {
        if (!ch) { el.textContent = t('mangaNoChapter'); }
        else {
          el.textContent = t('mangaLatest') + ' : ' + mangaChapterLabel(ch);
          const badge = mangaListEl.querySelector('[data-manga-new="' + CSS.escape(m.id) + '"]');
          if (badge && mangaHasNewChapter(m.progress, ch.attributes && ch.attributes.chapter != null ? parseFloat(ch.attributes.chapter) : null, ch.attributes && (ch.attributes.publishAt || ch.attributes.readableAt || ch.attributes.createdAt))) badge.hidden = false;
          const readBtn = mangaListEl.querySelector('[data-manga-read="' + CSS.escape(m.id) + '"]');
          if (readBtn) {
            readBtn.hidden = false;
            readBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              window.open(mangaChapterUrl(ch), '_blank', 'noopener');
            });
          }
        }
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    updateHistoryBadge();
    if (fetchedAny && mode === 'new' && !(opts && opts.final) && seq === mangaRenderSeq) {
      renderManga({ final: true });
    }
  })();
}
function bindMangaSort() {
  document.querySelectorAll('[data-manga-sort]').forEach((b) => {
    b.addEventListener('click', () => {
      const mode = b.getAttribute('data-manga-sort');
      if (!MANGA_SORT_MODES.includes(mode)) return;
      try { localStorage.setItem(MANGA_SORT_KEY, mode); } catch { /* stockage indisponible */ }
      renderManga();
    });
  });
}
function renderMangaSearchResults(results) {
  if (!mangaSearchResultsEl) return;
  mangaSearchResultsEl.innerHTML = '';
  (results || []).forEach((m) => {
    const title = mangaDisplayTitle(m) || t('untitled');
    const already = getMangaFollowed().some((x) => x.id === m.id || x.mangadexId === m.id);
    const status = m.attributes && m.attributes.status;
    const year = m.attributes && m.attributes.year;
    const firstLetter = String(title).trim().charAt(0).toUpperCase() || '?';
    const meta = [status ? mangaStatusLabel(status) : null, year || null].filter(Boolean).join(' · ');
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'collection-search-result';
    btn.innerHTML =
      (mangaCoverUrl(m)
        ? '<img src="' + esc(mangaCoverUrl(m)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">'
        : '<div class="followed-thumb-fallback" style="width:40px;height:56px;border-radius:6px;flex-shrink:0" aria-hidden="true"><span>' + esc(firstLetter) + '</span></div>') +
      '<span style="flex:1;min-width:0"><strong>' + esc(title) + '</strong>' +
      (meta ? '<br><small>' + esc(meta) + '</small>' : '') +
      (already ? '<br><small>✓ ' + esc(t('collectionAlready')) + '</small>' : '') +
      '</span>';
    btn.addEventListener('click', () => {
      if (getMangaFollowed().some((x) => x.id === m.id || x.mangadexId === m.id)) return;
      const list = getMangaFollowed();
      list.push({ id: m.id, mangadexId: m.id, title, cover: mangaCoverUrl(m), status: status || '', year: year || null });
      saveMangaFollowed(list);
      // Ré-ajout explicite : il sort de la liste des retirés (v124).
      saveMangaRemoved(getMangaRemoved().filter((k) => k !== m.id));
      showToast('« ' + title + ' » ' + t('mangaAdded'));
      if (mangaSearchInput) mangaSearchInput.value = '';
      mangaSearchResultsEl.innerHTML = '';
      if (mangaSearchStatusEl) mangaSearchStatusEl.hidden = true;
      renderManga();
    });
    li.appendChild(btn);
    mangaSearchResultsEl.appendChild(li);
  });
}
function bindMangaSearch() {
  if (!mangaSearchInput) return;
  mangaSearchInput.addEventListener('input', () => {
    clearTimeout(mangaSearchTimer);
    const q = mangaSearchInput.value.trim();
    if (mangaSearchResultsEl) mangaSearchResultsEl.innerHTML = '';
    if (q.length < 2) {
      if (mangaSearchStatusEl) { mangaSearchStatusEl.textContent = t('mangaSearchHint'); mangaSearchStatusEl.hidden = false; }
      return;
    }
    if (mangaSearchStatusEl) { mangaSearchStatusEl.textContent = t('mangaSearching'); mangaSearchStatusEl.hidden = false; }
    const seq = ++mangaSearchSeq;
    mangaSearchTimer = setTimeout(async () => {
      const results = await searchMangaDex(q);
      if (seq !== mangaSearchSeq) return;
      if (results === null) {
        if (mangaSearchStatusEl) { mangaSearchStatusEl.textContent = t('mangaSearchError'); mangaSearchStatusEl.hidden = false; }
        return;
      }
      if (!results.length) {
        if (mangaSearchStatusEl) { mangaSearchStatusEl.textContent = t('mangaNoResult'); mangaSearchStatusEl.hidden = false; }
        return;
      }
      if (mangaSearchStatusEl) mangaSearchStatusEl.hidden = true;
      renderMangaSearchResults(results);
    }, 400);
  });
}
function refreshMangaSyncBtn() {
  if (!mangaSyncBtn) return;
  const saved = getAnilistUser();
  mangaSyncBtn.textContent = saved ? t('mangaSyncAgain') : t('mangaSyncBtn');
  if (mangaSyncEditBtn) mangaSyncEditBtn.hidden = !saved;
}
async function runMangaSync(name) {
  if (mangaSyncStatusEl) { mangaSyncStatusEl.hidden = false; mangaSyncStatusEl.textContent = t('mangaSyncing'); }
  if (mangaSyncBtn) mangaSyncBtn.disabled = true;
  if (mangaSyncGoBtn) mangaSyncGoBtn.disabled = true;
  const r = await syncMangaFromAnilist(name, (i, n) => {
    if (mangaSyncStatusEl) mangaSyncStatusEl.textContent = t('mangaSyncing') + ' (' + i + '/' + n + ')';
  });
  if (mangaSyncBtn) mangaSyncBtn.disabled = false;
  if (mangaSyncGoBtn) mangaSyncGoBtn.disabled = false;
  if (!r.ok) {
    if (mangaSyncStatusEl) mangaSyncStatusEl.textContent = r.error === 'not-found' ? t('anilistImportNotFound') : t('anilistImportError');
    return;
  }
  if (r.total === 0) {
    if (mangaSyncStatusEl) mangaSyncStatusEl.textContent = t('mangaSyncEmpty');
    return;
  }
  if (mangaSyncForm) mangaSyncForm.hidden = true;
  if (mangaSyncStatusEl) mangaSyncStatusEl.textContent = '✅ ' + t('mangaSyncDone') + ' : ' + r.total + ' mangas (' + r.matched + ' ' + t('mangaSyncMatched') + (r.unmatched ? ', ' + r.unmatched + ' ' + t('mangaSyncUnmatched') : '') + (r.failed ? ', ' + r.failed + ' ' + t('mangaSyncFailed') : '') + ')';
  refreshMangaSyncBtn();
  renderManga();
}
function bindMangaSync() {
  if (mangaSyncBtn) mangaSyncBtn.addEventListener('click', () => {
    const saved = getAnilistUser();
    if (saved) { runMangaSync(saved); return; }
    if (mangaSyncForm) mangaSyncForm.hidden = false;
    if (mangaSyncUserInput) mangaSyncUserInput.focus();
  });
  if (mangaSyncGoBtn) mangaSyncGoBtn.addEventListener('click', () => {
    const name = (mangaSyncUserInput && mangaSyncUserInput.value.trim()) || '';
    if (name) runMangaSync(name);
  });
  if (mangaSyncUserInput) mangaSyncUserInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const name = mangaSyncUserInput.value.trim();
      if (name) runMangaSync(name);
    }
  });
  if (mangaSyncEditBtn) mangaSyncEditBtn.addEventListener('click', () => {
    if (mangaSyncForm) mangaSyncForm.hidden = false;
    if (mangaSyncUserInput) { mangaSyncUserInput.value = getAnilistUser(); mangaSyncUserInput.focus(); }
  });
  refreshMangaSyncBtn();
}
async function renderNews() {
  if (!newsContentEl) return;
  newsContentEl.innerHTML = '<p class="empty">' + esc(t('newsLoading')) + '</p>';
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(NEWS_CACHE_KEY) || 'null'); } catch { /* ignore */ }
  // Affiche tout de suite, puis complète les images ANN manquantes et
  // ré-affiche (v125). Le cache est mis à jour sans changer son âge.
  const show = (items, generatedAt, isCached, cacheAt) => {
    renderNewsItems(items, generatedAt, isCached);
    enrichNewsImages(items).then((changed) => {
      if (!changed || currentView !== 'news') return;
      if (cacheAt != null) {
        try { localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify({ at: cacheAt, items, generatedAt })); } catch { /* ignore */ }
      }
      renderNewsItems(items, generatedAt, isCached);
    });
  };
  if (cached && cached.items && Date.now() - cached.at < NEWS_TTL_MS) {
    show(cached.items, cached.generatedAt, true, cached.at);
    return;
  }
  const live = await fetchNewsLive();
  if (live) {
    const at = new Date().toISOString();
    const atMs = Date.now();
    try { localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify({ at: atMs, items: live, generatedAt: at })); } catch { /* ignore */ }
    show(live, at, false, atMs);
    return;
  }
  const baked = await fetchNewsBaked();
  if (baked) { show(baked.items, baked.generatedAt, true, null); return; }
  if (cached && cached.items) { show(cached.items, cached.generatedAt, true, cached.at); return; }
  newsContentEl.innerHTML = '<p class="empty">' + esc(t('newsError')) + '</p>';
}
function renderNewsItems(items, generatedAt, isCached) {
  if (!newsContentEl) return;
  const dateLabel = generatedAt ? formatNewsDate(generatedAt) : '';
  newsContentEl.innerHTML =
    (dateLabel ? '<p class="empty">' + esc(t(isCached ? 'newsCached' : 'newsFresh', { date: dateLabel })) + '</p>' : '') +
    '<ul class="news-list">' + items.map((it) => {
      const fallback = '<div class="news-thumb-fallback" aria-hidden="true"><span class="news-thumb-icon">📰</span><span class="news-thumb-source">' + esc(it.source || '') + '</span></div>';
      return '<li class="news-card"><a href="' + esc(it.link) + '" target="_blank" rel="noopener">' +
        (it.thumb ? '<img src="' + esc(it.thumb) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.nextElementSibling;if(f){f.style.display=\'flex\';}"><div class="news-thumb-fallback" style="display:none" aria-hidden="true"><span class="news-thumb-icon">📰</span><span class="news-thumb-source">' + esc(it.source || '') + '</span></div>' : fallback) +
        '<span class="news-card-body"><strong>' + esc(it.title) + '</strong>' +
        '<small>' + esc(newsSourceLabel(it.source)) + (it.date ? ' · ' + esc(formatNewsDate(it.date)) : '') + '</small></span></a></li>';
    }).join('') + '</ul>';
}
let identifyBusy = false;
let identifyFile = null;
function bindIdentify() {
  if (!identifyInput) return;
  identifyInput.addEventListener('change', () => {
    const file = identifyInput.files && identifyInput.files[0];
    identifyFile = file || null;
    if (identifyFileNameEl) {
      identifyFileNameEl.textContent = file ? file.name : t('identifyNoFile');
      identifyFileNameEl.title = file ? file.name : '';
    }
    if (identifyPreviewEl) {
      if (file) {
        const url = URL.createObjectURL(file);
        identifyPreviewEl.innerHTML = '<img src="' + esc(url) + '" alt="">';
      } else identifyPreviewEl.innerHTML = '';
    }
    if (identifyResultsEl) identifyResultsEl.innerHTML = '';
    if (identifyStatusEl) identifyStatusEl.hidden = true;
  });
  if (identifyGoBtn) identifyGoBtn.addEventListener('click', async () => {
    if (identifyBusy) return;
    if (!identifyFile) {
      if (identifyStatusEl) { identifyStatusEl.textContent = t('identifyPick'); identifyStatusEl.hidden = false; }
      return;
    }
    identifyBusy = true;
    if (identifyStatusEl) { identifyStatusEl.textContent = t('identifySearching'); identifyStatusEl.hidden = false; }
    if (identifyResultsEl) identifyResultsEl.innerHTML = '';
    try {
      const json = await identifyImageFile(identifyFile);
      const results = traceTopResults(json, 3);
      if (!results.length) {
        if (identifyStatusEl) identifyStatusEl.textContent = t('identifyNoResult');
        return;
      }
      if (identifyStatusEl) identifyStatusEl.hidden = true;
      renderIdentifyResults(results);
    } catch (e) {
      if (identifyStatusEl) identifyStatusEl.textContent = t(traceErrorKey(e && e.status));
    } finally { identifyBusy = false; }
  });
}
function renderIdentifyResults(results) {
  if (!identifyResultsEl) return;
  identifyResultsEl.innerHTML = results.map((r, i) => {
    const shown = shownTitle(r.titleRomaji, r.titleEnglish || r.titleRomaji);
    const sim = Math.round(r.similarity * 100);
    const uncertain = r.similarity < 0.90;
    return '<div class="identify-result">' +
      (r.video && i === 0 ? '<video src="' + esc(r.video) + '" autoplay muted loop playsinline></video>' : (r.image ? '<img src="' + esc(r.image) + '" alt="" loading="lazy">' : '')) +
      '<div class="identify-result-body"><strong>' + esc(shown.main) + '</strong>' +
      (shown.sub ? '<br><small class="title-sub">' + esc(shown.sub) + '</small>' : '') +
      '<br><small>' + esc(t('identifyEpisode')) + ' : ' + (r.episode != null ? esc(String(r.episode)) : esc(t('identifyEpisodeUnknown'))) + ' · ' + esc(formatTraceTime(r.from)) + ' – ' + esc(formatTraceTime(r.to)) + '</small>' +
      '<br><small>' + esc(t('identifySimilarity')) + ' : ' + sim + ' %' + (uncertain ? ' · ' + esc(t('identifyUncertain')) : '') + '</small></div></div>';
  }).join('');
}
function renderAnilistStatsSection() {
  const el = document.getElementById('anilistStatsSection');
  if (!el) return;
  const name = getAnilistUser();
  if (!name) {
    el.innerHTML = '<h3 class="stats-sub">' + esc(t('statsAnilistH')) + '</h3><p class="empty">' + esc(t('statsAnilistNeedUser')) + '</p>';
    return;
  }
  if (anilistStatsMem) { renderAnilistStatsContent(el, anilistStatsMem); return; }
  el.innerHTML = '<h3 class="stats-sub">' + esc(t('statsAnilistH')) + '</h3><p class="empty">' + esc(t('statsAnilistLoading')) + '</p>';
  fetchAnilistStats(name).then((stats) => {
    if (currentView !== 'stats') return;
    const el2 = document.getElementById('anilistStatsSection');
    if (!el2) return;
    if (!stats) {
      el2.innerHTML = '<h3 class="stats-sub">' + esc(t('statsAnilistH')) + '</h3><p class="empty">' + esc(t('statsAnilistUnavailable')) + '</p>';
      return;
    }
    anilistStatsMem = stats;
    renderAnilistStatsContent(el2, stats);
  });
}
function renderAnilistStatsContent(el, stats) {
  const maxStatus = Math.max.apply(null, stats.statuses.map((s) => s.count).concat([1]));
  el.innerHTML = '<h3 class="stats-sub">' + esc(t('statsAnilistH')) + '</h3>' +
    '<div class="collection-stats-row anilist-stats-row">' +
      '<div class="collection-stat"><b>' + stats.count + '</b><span>' + esc(t('statsAnilistAnime')) + '</span></div>' +
      '<div class="collection-stat"><b>' + stats.episodesWatched + '</b><span>' + esc(t('statsAnilistEps')) + '</span></div>' +
      '<div class="collection-stat"><b>' + esc(formatDecimal1(stats.minutesWatched / 1440)) + '</b><span>' + esc(t('statsAnilistDays')) + '</span></div>' +
      '<div class="collection-stat"><b>' + esc(anilistMeanScoreLabel(stats.meanScore)) + '</b><span>' + esc(t('statsAnilistMean')) + ' /100</span></div>' +
    '</div>' +
    (stats.statuses.length ? '<ul class="stats-bars">' + stats.statuses.map((s, i) =>
      '<li><span class="stats-bar-label">' + esc(anilistStatusLabel(s.status)) + '</span>' +
      '<span class="stats-bar-track"><span class="stats-bar-fill" style="width:' + Math.round(s.count / maxStatus * 100) + '%;background:' + STATS_COLORS[i % STATS_COLORS.length] + '"></span></span>' +
      '<b>' + s.count + '</b></li>'
    ).join('') + '</ul>' : '');
}

// Petite flèche « remonter en haut » : apparaît quand on a défilé.
if (topBtn) {
  const updateTopBtn = () => topBtn.classList.toggle('show', window.scrollY > 300);
  window.addEventListener('scroll', updateTopBtn, { passive: true });
  topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  updateTopBtn();
}
document.querySelectorAll('[data-desktop-view]').forEach((b) => {
  b.addEventListener('click', () => showView(b.dataset.desktopView));
});
navHome.addEventListener('click', () => showView('agenda'));
navSuivis.addEventListener('click', () => showView('suivis'));
if (navCollection) navCollection.addEventListener('click', () => showView('collection'));
if (navStats) navStats.addEventListener('click', () => showView('stats'));
if (navManga) navManga.addEventListener('click', () => showView('manga'));
migrateOrdinalSeasonKeys();
bindCollectionSearch();
bindAnilistImport();
refreshAnilistImportBtn();
bindMangaSearch();
bindMangaSync();
bindMangaSort();
bindIdentify();

// Installation PWA
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

// Service worker (cache de l'appli uniquement, pas des données Jikan)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

renderDays();
applyNotifs(false);
renderAccount();
renderPushStatus();
renderFollowedSection();
applyLang();
updateHistoryBadge();
loadDay().then(() => {
  updateHistoryBadge();
  if (currentView === 'history') renderHistory({ noFetch: true });
});
loadTrending();
// Restauration de la page consultée avant le rafraîchissement (v125) :
// showView déclenche le chargement propre à chaque vue (actus, mangas,
// collection, stats...). L'agenda charge déjà en arrière-plan.
const restoredView = readNavState().view;
if (restoredView !== 'agenda') showView(restoredView, { restore: true });
