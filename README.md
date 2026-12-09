# Agenda anime 🎌

Les sorties anime de chaque jour, tes anime suivis, et une alerte quand un épisode sort.

## Utiliser l'appli

1. Ouvre le site (GitHub Pages, voir ci-dessous).
2. Choisis le jour avec les onglets Lun / Mar / Mer / Jeu / Ven / Sam / Dim — le jour actuel est sélectionné par défaut.
3. Recherche un anime avec la barre de recherche.
4. **Grille avec covers** : chaque anime s'affiche en carte avec sa cover en grand. **Tape sur une carte (ou sa cover) pour suivre / ne plus suivre** l'anime — une pastille **★ Suivi** apparaît sur les cartes suivies. Le bouton ☆ Suivre / ★ Suivi fait la même chose.
5. Le filtre **⭐ Mes suivis** n'affiche que les anime que tu suis ce jour-là.
6. **Si la liste ne s'affiche pas** : utilise le formulaire **« ➕ Ajouter un anime à mes suivis »** (titre + jour). L'anime est enregistré sur ton téléphone et apparaît dans « Mes anime suivis », même sans aucune donnée de sorties. Chaque suivi peut être retiré avec le bouton **✕ Retirer**.

Les covers viennent de `data.json` (URLs Adkami, ajoutées lors du relevé hebdomadaire) ou de l'API Jikan quand elle répond. Si un anime n'a pas de cover, la carte affiche un dégradé sombre avec la première lettre du titre — aucune image n'est inventée.

Tes suivis sont enregistrés sur ton téléphone (localStorage), rien n'est envoyé à un serveur.

## Installer sur téléphone (Android)

Ouvre le site dans Chrome, puis « Installer l'appli » (bouton dans l'appli si proposé, ou menu ⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application »). L'appli fonctionne ensuite en plein écran, comme une appli normale, avec sa propre icône (lune et calendrier sur fond sombre, `assets/icons/icon-192.png` et `icon-512.png`, déclarées dans `manifest.json` avec `purpose: any` et `maskable`).

## Rythme hebdomadaire

**Tous les dimanches soir (vers 20 h)**, Muse relève l'agenda Adkami du lundi au dimanche suivant, met à jour `data.json` (sorties + covers) et envoie un récap de la semaine dans le chat, avec les anime suivis en premier. En plus, Muse prévient le jour même quand un épisode d'un anime suivi sort.

## Source des données

- **Ordre de chargement (corrigé le 9 déc. 2026)** : l'appli charge **d'abord `data.json`** (données enregistrées dans le dépôt) et les affiche immédiatement, **puis** essaie l'API Jikan en arrière-plan. Si Jikan répond, ses données fraîches remplacent celles de `data.json`. Si Jikan ne répond pas, l'appli garde les données de `data.json` et l'explique clairement — plus jamais une liste vide sans explication.
- **Jikan actuellement indisponible (testé le 9 déc. 2026)** : l'API publique de MyAnimeList (`https://api.jikan.moe/v4/schedules`) ne répond pas depuis cet environnement (curl sans réponse, navigateurs en timeout / connexion fermée, plusieurs tentatives). AniList testé le même jour : bloqué (403). `data.json` est donc mis à jour quotidiennement avec les vraies sorties relevées sur l'agenda Adkami, et l'ajout manuel d'anime suivis fonctionne même sans aucune donnée.
- **Adkami n'a pas d'API** : l'appli ne peut donc pas scraper Adkami en direct (le site est en plus protégé par Cloudflare). Chaque fiche renvoie vers Adkami et vers MyAnimeList.
- Les données Jikan sont mises en cache 6 h dans le navigateur.

## Notifications

Les notifications push natives ne sont pas possibles avec GitHub Pages seul (il faudrait un serveur). C'est **Muse qui prévient Alix dans le chat** quand un épisode d'un anime suivi sort.

## Fichiers

- `index.html` — page principale
- `app.js` — récupération des données, suivis, recherche, filtres
- `styles.css` — interface sombre, mobile d'abord
- `manifest.json` — PWA, avec icônes PNG 192 et 512 (`assets/icons/`)
- `assets/icons/icon-192.png`, `assets/icons/icon-512.png` — icône de l'appli (lune + calendrier)
- `sw.js` — service worker (cache de l'appli, pas des données)
- `data.json` — cache initial / repli si l'API ne répond pas

## Activer le site (GitHub Pages)

Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
