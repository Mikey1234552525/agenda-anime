<p align="center">
  <img src="assets/icons/logo.webp" alt="Logo YumeCal" width="160" />
</p>

<h1 align="center">YumeCal 🌙</h1>

<p align="center">
  <strong>Les sorties anime de chaque jour, tes anime suivis, et une alerte quand un épisode sort.</strong>
</p>

<p align="center">
  <a href="https://mikey1234552525.github.io/agenda-anime/"><img alt="Ouvrir l'appli" src="https://img.shields.io/badge/Ouvrir_l%27appli-YumeCal-ef8fa3?style=for-the-badge" /></a>
  <img alt="Version" src="https://img.shields.io/badge/version-v134-ef8fa3" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-3fbf7f" />
</p>

<p align="center">
  <img src="assets/icons/og-image.png" alt="YumeCal — agenda anime" width="720" />
</p>

---

## ✨ Ce que fait YumeCal

- **📅 Agenda** — les sorties anime de chaque jour (Lun → Dim), avec l'heure, l'épisode et la langue (VF / VOSTFR / Multi).
- **⭐ Suivis** — tes anime suivis avec compte à rebours, badge « Sort aujourd'hui », tris (prochaine sortie, sortis, par jour, nom) et alerte doublon.
- **📚 Ma collection** — les anime vus avec leurs saisons, leurs épisodes et tes statistiques (anime, épisodes vus, saisons terminées) ; recherche AniList pour en ajouter.
- **📺 Ma progression** — dans chaque fiche, coche les épisodes vus saison par saison (ou « Toute la saison »).
- **🔥 Tendances & ✨ Pour toi** — les anime du moment et des recommandations selon tes suivis.
- **🔔 Notifications push** — une alerte quand un épisode suivi sort, et un rappel 15 min avant (désactivable par anime).
- **👤 Compte** — connexion e-mail / Google, suivis et réglages synchronisés sur tous tes appareils.
- **🎨 Personnalisation** — 8 couleurs de thème, site en français ou en anglais.

## 🚀 Utiliser l'appli

1. Ouvre **[mikey1234552525.github.io/agenda-anime](https://mikey1234552525.github.io/agenda-anime/)**.
2. Choisis le jour (Lun / Mar / Mer / Jeu / Ven / Sam / Dim) — le jour actuel est sélectionné par défaut.
3. Tape sur une carte pour voir sa fiche (résumé, studio, note, prochaine sortie, progression).
4. Tape sur **☆ Suivre** pour suivre un anime — il apparaît dans Suivis et tu reçois une notification à sa sortie.

## 📱 Installer sur téléphone (Android)

Ouvre le site dans Chrome → menu ⋮ → **« Installer l'application »** (ou « Ajouter à l'écran d'accueil »). L'appli fonctionne ensuite en plein écran, comme une appli normale, avec sa propre icône.

## 🔔 Notifications

Quand un épisode d'un anime suivi sort, YumeCal envoie une notification push (même appli fermée) : Firebase Cloud Messaging + un robot GitHub Actions qui vérifie les sorties toutes les 15 minutes. Active-les avec la cloche 🔔 ou dans Paramètres. Le rappel 15 min avant est activé par défaut ; la cloche 🔕 sur chaque suivi coupe les notifications pour cet anime seulement.

## 📊 D'où viennent les données

- **Sorties de la semaine** : relevé hebdomadaire (`data.json`, avec la langue VF / VOSTFR / Multi), puis l'API AniList quand il est périmé.
- **Résumés & saisons** : TMDB, préparés côté serveur et livrés dans `tmdb.json` (résumés officiels en français).
- **Recommandations & recherche** : AniList. **Covers** : jamais d'Adkami — TMDB, AniList et les autres sources vérifiées.

## 🛠️ Technique

HTML / CSS / JS (aucun framework), PWA avec service worker, Firebase (Auth + Firestore + Cloud Messaging), GitHub Actions pour les notifications, GitHub Pages pour l'hébergement. Les données sont dans `data.json`, `tmdb.json` et `plex.json`.

## 🆕 Nouveautés

- **v134 (13 déc. 2026)** — compaction du document cloud Firestore : le document `users/{uid}` dépassait la limite de 40 000 entrées d'index (chaque valeur imbriquée de la collection, des épisodes vus et des mangas suivis compte), donc les sauvegardes de l'appli pouvaient échouer en silence. Les gros blocs (collection, épisodes vus, mangas suivis, snapshots des suivis, dernier épisode vu, épisodes marqués vus) sont maintenant écrits en chaînes JSON (1 entrée d'index chacun) et les anciens champs imbriqués sont supprimés à chaque sauvegarde via `FieldValue.delete()`. Lecture double format avec migration douce (JSON prioritaire, union de sécurité avec l'ancien champ si un vieil appareil l'a réécrit, retirés respectés), fusion par entrée v128 inchangée, échecs de sauvegarde journalisés en console au lieu d'être avalés. Le robot notifications lit `mangaFollowedJson` et `snapshotsJson` en priorité, avec repli sur les anciens champs.
- **v133 (12 déc. 2026)** — appariement des heures AniList tolérant aux numérotations cumulatives : quand Adkami compte les épisodes depuis le début de la série (ex. Ranma ½ (2024) S3 ép. 35) alors qu'AniList compte par saison (ép. 11), l'heure réelle est quand même appliquée (16:55 au lieu de 18:30) si le titre correspond à exactement une entrée de la semaine et une diffusion AniList. Titre partagé (ex. Black Clover ép. 178 et 181) = numéro d'épisode identique toujours exigé, une diffusion AniList ne sert jamais à deux entrées, et la fusion conserve le nombre total d'entrées de la semaine (aucune carte supprimée).
- **v132 (12 déc. 2026)** — heures alignées sur la vraie diffusion : quand la semaine vient de `data.json` (agenda Adkami, parfois en retard, ex. Seitokai ni mo Ana wa Aru! ép. 10 annoncé 18:00 pour une diffusion à 16:30 heure de Paris), l'appli récupère aussi la semaine AniList en arrière-plan (cache 6 h existant) et fusionne les heures réelles dans les données affichées — appariement par titre normalisé et numéro d'épisode, déplacement de jour si besoin, titres/covers/langue/mal_id Adkami conservés, aucune entrée ajoutée. Agenda, Aujourd'hui, Suivis (compte à rebours compris, heure figée du suivi corrigée) et historique re-rendus après fusion ; échec AniList = heures Adkami conservées, en silence. Le robot notifications suivait déjà AniList.
- **v131 (12 déc. 2026)** — historique des notifications dans le menu profil (à côté de Paramètres, pastille de nouveautés) : fil des 7 derniers jours reconstruit depuis les données de l'appli — épisodes des suivis sortis (anime en sourdine masqués) et derniers chapitres FR/EN des mangas & webtoons suivis — regroupé par jour, tap vers la fiche, page gardée au rafraîchissement. Filtres par type dans les Paramètres (📺 épisodes anime / 📖 chapitres manga / 📱 chapitres webtoon, manhua regroupé avec webtoon, catégorie par pays d'origine AniList), synchronisés cloud, sans effet sur les notifications push.
- **v130 (12 déc. 2026)** — zoom bloqué sur le site : meta viewport verrouillé (maximum-scale=1.0, user-scalable=no), touch-action manipulation sur html/body (fini le zoom double-tap, défilements horizontaux Tendances/recommandations préservés en pan-x pan-y) et champs de saisie à 16px minimum (plus de zoom automatique au focus sur iOS ; le champ chapitre lu héritait de 14,4px).
- **v129 (12 déc. 2026)** — correctifs stats manga & webtoons : camembert des genres comptant tous les genres (fini « Action 83/86 », anime alignés), répartition manga/webtoon/manhua via le pays d'origine AniList (le format AniList vaut MANGA pour tout), total de chapitres corrigé aussi dans l'en-tête de la fiche et les « terminées lues en entier » (Jujutsu Kaisen 271 partout), texte central du camembert dans l'anneau, fusion cloud durcie (clés d'appariement périmées) et dernier chapitre MangaDex conservé par entrée.
- **v128 (12 déc. 2026)** — stats manga & webtoons au niveau des stats anime (camembert des genres, répartition manga/webtoon/manhua, séries terminées et lues en entier, métadonnées AniList en cache local), grille de chapitres bornée au dernier chapitre réel quand AniList compte un chapitre extra (Jujutsu Kaisen 271, pas 272), fusion cloud par entrée des mangas suivis, de la collection et des épisodes vus (union, progression max, retirés respectés, à la connexion et à chaque sauvegarde), espacements aérés dans Stats et les cartes de liste.
- **v127 (12 déc. 2026)** — grille de chapitres dans la fiche manga & webtoons (pastilles par chapitre en tranches de 100 dépliables, bornée au total officiel connu, saisie conservée et libre pour les séries en cours), bouton « Lire ↗ » pleine largeur, descriptions MangaDex/AniList nettoyées du markdown, emoji sur « Tu aimeras aussi » et libellés « manga & webtoons » (vue, stats, notifications).
- **v126 (12 déc. 2026)** — fiche manga complète au tap sur une carte (description, genres, statut, chapitres/tomes, dernier chapitre, Lire), chapitre lu réglable au stepper, bouton « 📺 Voir l'anime » vers la fiche de l'adaptation, recommandations manga, tri/filtre de la liste (nouveaux chapitres, en cours, pas commencés, nom), stats de lecture dans Stats, notification push quand un nouveau chapitre FR/EN sort sur MangaDex (interrupteur dans Paramètres) et boutons Suivre alignés en bas des cartes agenda.
- **v125 (12 déc. 2026)** — navigation dans la barre du haut sur ordinateur (barre du bas masquée), page gardée au rafraîchissement, images des actus ANN récupérées depuis l'article, thèmes blanc et noir lisibles (interrupteurs compris), boutons des génériques toujours en bas, synchro manga avec retries et échecs distingués des « pas trouvé », bouton fichier aux couleurs du site, favicon d'onglet, pseudo du menu profil aligné à gauche et moins de défilement vide en bas de page.




Historique complet dans les commits.

---

<p align="center">
  <a href="https://mikey1234552525.github.io/agenda-anime/">▶ Ouvrir YumeCal</a> · Yume = rêve 🌙
</p>
