# YumeCal 🌙

Les sorties anime de chaque jour, tes anime suivis, et une alerte quand un épisode sort.

## Utiliser l'appli

1. Ouvre le site (GitHub Pages, voir ci-dessous).
2. Choisis le jour avec les onglets Lun / Mar / Mer / Jeu / Ven / Sam / Dim — le jour actuel est sélectionné par défaut.
3. Recherche un anime avec la barre de recherche.
4. **Grille avec covers** : chaque anime s'affiche en carte avec sa cover en grand. **Tape sur une carte (ou sa cover) pour suivre / ne plus suivre** l'anime — une pastille **★ Suivi** apparaît sur les cartes suivies. Le bouton ☆ Suivre / ★ Suivi fait la même chose.
5. Le filtre **⭐ Mes suivis** n'affiche que les anime que tu suis ce jour-là.
6. **Si la liste ne s'affiche pas** : utilise le formulaire **« ➕ Ajouter un anime à mes suivis »** (titre + jour). L'anime est enregistré sur ton téléphone et apparaît dans « Mes anime suivis », même sans aucune donnée de sorties. Chaque suivi peut être retiré avec le bouton **✕ Retirer**.

Les covers viennent d'AniList (quand l'appli récupère la semaine en cours automatiquement), de `data.json` (relevé hebdomadaire Adkami) ou de l'API Jikan quand elle répond. Si un anime n'a pas de cover, la carte affiche un dégradé sombre avec la première lettre du titre — aucune image n'est inventée.

Tes suivis sont enregistrés sur ton téléphone (localStorage) et, si tu es connecté à ton compte YumeCal, synchronisés sur ton compte (Firebase) pour les retrouver sur tous tes appareils.

## Installer sur téléphone (Android)

Ouvre le site dans Chrome, puis « Installer l'appli » (bouton dans l'appli si proposé, ou menu ⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application »). L'appli fonctionne ensuite en plein écran, comme une appli normale, avec sa propre icône (lune et calendrier sur fond sombre, `assets/icons/icon-192.png` et `icon-512.png`, déclarées dans `manifest.json` avec `purpose: any` et `maskable`).

## Rythme hebdomadaire

Depuis la v48, l'appli récupère toute seule la semaine en cours via l'API AniList quand `data.json` est périmé : plus besoin du relevé manuel pour que les sorties restent à jour. **Tous les dimanches soir (vers 20 h)**, Muse relève quand même l'agenda Adkami du lundi au dimanche suivant et met à jour `data.json` (sorties + covers) : ces données restent la référence quand elles sont fraîches, car elles seules donnent la langue (VF / VOSTFR / Multi) et les titres Adkami. Un récap de la semaine est envoyé dans le chat, avec les anime suivis en premier. En plus, l'appli envoie une notification push le jour même quand un épisode d'un anime suivi sort (voir « Notifications push » ci-dessous).

## Source des données

- **Ordre de chargement (v48, 9 déc. 2026)** : l'appli charge **d'abord `data.json`** (données enregistrées dans le dépôt) et l'affiche immédiatement. Si `data.json` est frais (généré dans la semaine en cours ou le dimanche juste avant), ce sont ces données qui restent affichées : elles seules donnent la langue (VF / VOSTFR / Multi) et les titres Adkami. Si `data.json` est périmé (autre semaine), l'appli récupère la semaine en cours via **l'API AniList** (GraphQL, gratuite, sans clé, CORS autorisé) : épisodes, heures et covers arrivent automatiquement, sans relevé manuel. Si AniList ne répond pas, l'appli garde les données enregistrées et l'explique clairement — plus jamais une liste vide sans explication.
- **AniList (choisie le 9 déc. 2026)** : testée depuis cet environnement, elle est bloquée en 403 par le filtrage réseau local (comme Jikan, injoignable en timeout) — mais plusieurs tests indépendants d'octobre-novembre 2026 confirment qu'elle répond depuis un navigateur normal (CORS `Access-Control-Allow-Origin: *`, limite 90 requêtes/min, 30 en ce moment car l'API est en état dégradé). Les données AniList et Jikan sont mises en cache 6 h dans le navigateur.
- **Jikan (dernier recours)** : l'API publique de MyAnimeList (`https://api.jikan.moe/v4/schedules`) ne sert plus que quand il n'y a aucune donnée pour le jour, ni dans `data.json` ni via AniList. Elle ne répond pas depuis cet environnement (testé le 9 déc. 2026 : timeouts, connexion fermée).
- **Adkami n'a pas d'API** : l'appli ne peut donc pas scraper Adkami en direct (le site est en plus protégé par Cloudflare). Chaque fiche renvoie vers Adkami, vers MyAnimeList ou vers AniList selon sa source.
- **Limites connues** : AniList ne donne pas la langue (VF / VOSTFR / Multi) — quand la semaine vient d'AniList, le filtre de langue n'affiche les résultats que sous « Toutes ». Les titres AniList (romaji) peuvent différer légèrement des titres Adkami : un anime suivi sous un titre peut ne pas retrouver son heure exacte dans la semaine AniList (le compte à rebours ne s'affiche pas dans ce cas, mais le suivi et le badge « Sort aujourd'hui » restent).

## Notifications push

Quand un épisode d'un anime suivi sort, YumeCal envoie une notification push sur le téléphone (même appli fermée). Ça marche grâce à :
- **Firebase Cloud Messaging (gratuit)** : l'appli demande l'autorisation quand on active les notifications (cloche 🔔 ou Paramètres) et enregistre le token de l'appareil dans le document Firestore de l'utilisateur (`fcmTokens`). Couper les notifications retire le token. Le réglage « Notifications » de l'appli est aussi respecté côté envoi.
- **Un robot GitHub Actions (gratuit, dépôt public)** : `.github/workflows/notify-releases.yml` tourne toutes les 15 minutes, récupère les sorties du jour via AniList (`data.json` en repli), compare avec les suivis de chaque utilisateur et envoie la notification à l'heure de sortie. Chaque alerte est enregistrée (`lastNotified`) pour ne jamais être envoyée deux fois. Les notifications peuvent arriver avec quelques minutes de décalage (délai des crons GitHub), jamais à la minute près.
- **Secrets nécessaires** : la clé publique VAPID est dans `app.js` (`FCM_VAPID_KEY`, publique par conception, comme la clé API web Firebase). Le compte de service Firebase (lecture Firestore + envoi Cloud Messaging) est dans le secret GitHub `FIREBASE_SERVICE_ACCOUNT` — jamais dans le dépôt, jamais dans le chat.
- **v51 (10 déc. 2026)** : clé VAPID branchée, notifications push actives.
- **v52 (10 déc. 2026)** : suivis triés par prochaine sortie (le plus proche d'abord, sans horaire connu en fin de liste).
- **v53 (10 déc. 2026)** : boutons de tri des suivis — par prochaine sortie ou par nom (choix conservé dans le téléphone).
- **v54 (10 déc. 2026)** : mini-affiches (36×48) à côté de chaque sortie dans l'onglet « Aujourd'hui ».
- **v55 (10 déc. 2026)** : titres raccourcis avec « … » dans « Aujourd'hui » (titre complet en infobulle), pour des lignes propres sur une seule ligne.
- **v56 (10 déc. 2026)** : lignes « Aujourd'hui » compactées pour tenir sur une seule ligne même sur petit écran — mini-affiches 32×42, compte à rebours court (« ⏳ 2 h 37 »), marges réduites, numéro d'épisode masqué sous 360 px de large.
- **v57 (10 déc. 2026)** : aperçu de lien (Open Graph + Twitter) — image 1200×630 avec le logo YumeCal, le titre et la description, affichée quand on colle le lien dans une messagerie.
- **v58 (10 déc. 2026)** : vraie correction du débordement des lignes « Aujourd'hui » — la liste était en grille sans largeur minimale nulle, les lignes prenaient la largeur du titre le plus long (≈ 1 700 px) et entraînaient toute la page ; `minmax(0, 1fr)` sur la liste et `min-width: 0` sur les lignes, les titres se raccourcissent enfin avec « … ».
- **v59 (10 déc. 2026)** : plateforme de streaming au choix (Crunchyroll, ADN, Netflix, Prime Video) dans Paramètres — les liens Adkami sont retirés partout, remplacés par la plateforme choisie (cartes, suivis, clic sur une notification) ; choix synchronisé sur le compte.
- **v60 (10 déc. 2026)** : plusieurs plateformes sélectionnables à la fois (les liens des cartes et des suivis montrent chaque plateforme choisie ; le clic sur une notification ouvre la première) ; liens des cartes enfin visibles (une règle CSS les masquait) ; pastilles plateforme repliées proprement sans déborder à droite.
- **v61 (10 déc. 2026)** : fiche détail quand on tape sur un anime (carte, ligne « Aujourd'hui » ou suivi) — grande affiche, description, studio, date de première diffusion, genres, note, prochaine sortie ; le bouton Suivre est sur sa propre ligne, les liens des plateformes choisies sont en dessous ; les détails AniList sont récupérés à la demande quand les données de la semaine ne les ont pas.
- **v62 (10 déc. 2026)** : résumés en français dans la fiche (Wikipédia en français, sinon la version anglaise avec une note) + réglage « Langue des résumés » (Français / English) ; Plex ajouté aux plateformes ; liens plateforme retirés des cartes de l'accueil (ils restent dans les Suivis et la fiche) ; correction du dézoom à l'ouverture de la fiche — l'affiche et le panneau ont leurs tailles en style inline (comme les mini-affiches) pour ne jamais dépendre de la feuille de style en cache, et styles.css passe en réseau-d'abord comme app.js.
- **v63 (10 déc. 2026)** : la fiche cherche une description pour (presque) tous les anime — le titre est nettoyé avant chaque recherche (« (saison 2) » retiré, c'est ce qui empêchait de retrouver Koori no Jouheki) et la chaîne de secours est complétée : Wikipédia en français, puis AniList (anglais), puis MyAnimeList via Jikan et Kitsu (anglais, en dernier recours). Le résumé officiel français façon TMDB/Plex demanderait une clé API TMDB gratuite — pas encore branchée.
- **v64 (10 déc. 2026)** : le réglage de langue devient « Langue du site » — toute l'appli passe en français ou en anglais (onglets, jours, boutons, messages, fiche détail, paramètres), sauf les titres des anime ; la langue des résumés suit celle du site. Barre « Ajouter un anime… » supprimée (les anime déjà ajoutés manuellement, comme One Piece, restent dans les suivis).
- **v65 (10 déc. 2026)** : la ligne de statut se traduit aussi en anglais (elle restait en français après le passage en anglais) ; la fiche n'affiche plus un total d'épisodes ni un statut « Terminé » qui contredit le prochain épisode (ex. Koori no Jouheki : plus de « 14 ép. · Terminé » alors que l'ép. 25 sort) ; TMDB est branché dans la chaîne des résumés (résumé officiel en français si possible, sinon en anglais, en premier) — la clé API gratuite reste à renseigner dans `TMDB_API_KEY`.
- **v66 (10 déc. 2026)** : TMDB branché pour de vrai — les résumés officiels sont préparés côté Muse avec la clé API gardée dans le coffre sécurisé (jamais dans le code) et livrés dans `tmdb.json` : 61 titres de la semaine, tous en français (seuls « Ojisan wa Kawaii Mono ga Osuki. » et « Tensei Ken » n'ont pas de résumé TMDB, la chaîne habituelle s'applique pour eux). La fiche affiche donc le résumé officiel TMDB en premier, sans que la clé ne soit visible dans le dépôt public. `tmdb.json` est servi réseau-d'abord comme `data.json`.
- **v67 (10 déc. 2026)** : titre tronqué « Tensei Ken » corrigé en « Tensei shitara Ken deshita » (Reincarnated as a Sword, saison 2, épisode 11 du mercredi) — vérifié sur TMDB (id 134667) et Anime News Network / TVmaze — avec son résumé officiel TMDB en français ajouté dans `tmdb.json` (62 résumés désormais ; seul « Ojisan wa Kawaii Mono ga Osuki. » reste sans résumé TMDB, la chaîne habituelle s'applique pour lui).
- **v68 (10 déc. 2026)** : dans Suivis, l'épisode de la semaine déjà diffusé affiche un texte vert « ✅ Épisode sorti » (le badge doré ne couvrait que le jour même) ; nouveau tri « ✅ Sortis » (les épisodes déjà sortis d'abord) ; l'horaire d'un suivi est retrouvé par mal_id (stable) quand le titre change — la correction « Tensei Ken » → « Tensei shitara Ken deshita » de la v67 avait cassé le compte à rebours du suivi — et le titre du suivi est remis à jour tout seul.
- **v69 (10 déc. 2026)** : dans Suivis, nouveau tri « 📅 Par jour » (de lundi à dimanche, puis par heure), en plus de « 🕐 Prochaine sortie », « 🔤 Nom » et « ✅ Sortis ».
- **v70 (10 déc. 2026)** : dans Suivis, compte à rebours hybride — la date de la prochaine diffusion (« 📅 Mer. 16 déc. • 16:30 ») quand la sortie est à plus de 24 h, le compte à rebours (« ⏳ Dans 3 h 12 ») quand c'est proche. L'onglet « Aujourd'hui » garde son petit compte à rebours.
- **v71 (10 déc. 2026)** : dans Suivis, le texte vert « ✅ Épisode sorti » s'affiche dès que l'épisode est diffusé, même le jour même (avant, il était caché quand le badge doré « 🔔 Sort aujourd'hui » s'affichait — c'est ce qui manquait sur la carte FX Senshi).
- **v72 (10 déc. 2026)** : tendances de la semaine (rangée AniList en haut de l'Agenda), fiches enrichies (bande-annonce YouTube, personnages principaux, « Tu aimeras aussi »), recommandations « ✨ Pour toi » dans Suivis à partir des anime suivis (recommandations AniList, sans doublon ni déjà-suivi).
- **v73 (10 déc. 2026)** : fiches enrichies — tous les personnages principaux (jusqu'à 10, avec leur image, initiale en repli) au lieu de 5 ; la description reste affichée pour chaque anime (chaîne TMDB → Wikipédia FR → AniList → Jikan/Kitsu), y compris pour les anime des tendances et des recommandations.
- **v74 (10 déc. 2026)** : ligne de statut simplifiée dans l'Agenda — « 4 anime ce jour-là. » sans la mention « (données enregistrées du 2026-12-09) ».
- **v75 (10 déc. 2026)** : note de source en bas de page simplifiée — « Source des données : sorties de la semaine récupérées automatiquement via AniList. » sans la mention « (données Adkami enregistrées en repli, Jikan en dernier recours) » ; ligne de statut « 4 anime ce jour-là. » retirée (elle ne s'affiche plus que s'il y a quelque chose à dire : chargement, erreur, filtre actif, jour vide).
- **v76 (10 déc. 2026)** : note de tri retirée dans Suivis (« Triés par prochaine sortie : le plus proche d'abord. » — les boutons montrent déjà le tri actif) ; descriptions des notifications raccourcies (Paramètres : « Badge 🔔 et notification push quand un épisode suivi sort. » ; bas de page : « 🔔 La cloche en haut active ou coupe les notifications push. »).
- **v77 (10 déc. 2026)** : petit espace gardé sous les boutons de tri dans Suivis (12 px) là où était la note de tri retirée en v76, pour que la liste ne colle pas aux boutons.
- **v78 (10 déc. 2026)** : plus de carré bleu au tap sur les boutons (surbrillance de tap transparente, contour de focus masqué après un tap, texte des boutons non sélectionnable) ; le contour reste visible pour la navigation au clavier.
- **v79 (10 déc. 2026)** : barre de recherche retirée de l'Agenda (champ + filtre de recherche dans le code, loupe de la barre du bas retirée aussi car elle ne servait qu'à aller sur la recherche) ; la pastille « ⭐ Mes suivis » et les filtres de langue restent.
- **v80 (10 déc. 2026)** : pastille « ⭐ Mes suivis » retirée de l'Agenda (toute la ligne .controls, filtre onlyFollowed et clés i18n) ; l'onglet Suivis reste, avec ses suivis et ses tris.
- **v81 (10 déc. 2026)** : mini-cartes Tendances un peu plus larges (92 → 104 px, affiche 104×145) pour que les noms tiennent ; hauteur du titre corrigée (max 1,9 em → 2,5 em) car la 2e ligne était coupée à mi-hauteur.
- **v88 (10 déc. 2026)** : rappel 15 min avant la sortie (réglage dans Paramètres, activé par défaut ; le robot envoie « Ép. X · sort dans ~15 min (HH:MM) » dans une fenêtre 13–30 min avant, anti-doublon propre) ; notifications coupables par anime (petite cloche 🔔/🔕 sur chaque suivi, synchronisée dans le cloud) avec « Tout couper / Tout activer » en haut de Suivis. Robot : auto-test 34/34.
- **v87 (10 déc. 2026)** : correctif de la v86 — la photo en haut à droite était devenue un ovale (le bouton a une largeur auto, l'avatar en 100% prenait la largeur naturelle de l'image, 128 px). Tailles fixes partout : bouton 44 px, avatar 44 px, photo bien ronde et remplie.
- **v86 (10 déc. 2026)** : la photo de profil remplit tout le rond du bouton en haut à droite (plus d'anneau de 2 px autour : l'avatar fait 44 px, toute la taille du bouton, sans bordure).
- **v85 (10 déc. 2026)** : liens Plex directs sur la page de l'anime quand Plex le connaît (`plex.json`, 13/63 titres de la semaine — les autres gardent la recherche Plex) ; photo de profil bien ronde en haut à droite (l'image n'était pas limitée à la taille du bouton) ; couleurs Blanc et Noir dans Personnalisation (texte sur accent adapté, palette neutre sans teinte pour le gris).
- **v84 (10 déc. 2026)** : page « À propos » séparée (le texte sort des Paramètres) ; bouton engrenage retiré de l'en-tête — tout passe par le menu du profil (Paramètres, Personnalisation, À propos, Mon profil) ; la vue Paramètres reste une page à part.
- **v83 (10 déc. 2026)** : profil réparé — la ligne « Nom affiché » ne serre plus le texte (retour à la ligne, contrôles en dessous), le menu ne montre plus « Se connecter » quand on est connecté (règle `[hidden]` qui gagne sur les `display` en CSS — c'est aussi ce qui laissait le formulaire e-mail visible quand on était connecté), photo de profil changeable (tape sur la photo, image recadrée en 128 px et synchronisée dans le cloud, bouton « Retirer ma photo »).
- **v82 (10 déc. 2026)** : mise en page ordinateur plus large (colonne 1200 px, 4 cartes par ligne, logo plus grand, fiche détail en fenêtre centrée) ; bouton « Se connecter » et profil modifiable (nom affiché) en haut à droite, avec menu déroulant (Mon profil, Paramètres, Personnalisation, Se déconnecter) sur téléphone et ordinateur ; la couleur passe dans la nouvelle vue Personnalisation, le compte dans la vue Profil ; barres de défilement fines et assorties au thème (plus de grosse barre blanche sous Tendances et dans Suivis).

## Fichiers

- `index.html` — page principale
- `app.js` — récupération des données, suivis, recherche, filtres
- `styles.css` — interface sombre, mobile d'abord
- `manifest.json` — PWA, avec icônes PNG 192 et 512 (`assets/icons/`)
- `assets/icons/icon-192.png`, `assets/icons/icon-512.png` — icône de l'appli (lune + calendrier)
- `sw.js` — service worker (cache de l'appli, pas des données)
- `firebase-messaging-sw.js` — service worker Firebase Cloud Messaging (notifications push en arrière-plan)
- `.github/workflows/notify-releases.yml` — robot GitHub Actions : envoi des notifications toutes les 15 min
- `.github/scripts/notify.js` (+ `package.json`, `package-lock.json`) — script du robot (sorties du jour, suivis Firestore, envoi FCM, anti-doublon)
- `data.json` — données enregistrées (référence quand elles sont fraîches, repli si l'API ne répond pas)

## Activer le site (GitHub Pages)

Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
