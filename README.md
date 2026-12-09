# Agenda anime 🎌

Les sorties anime de chaque jour, tes anime suivis, et une alerte quand un épisode sort.

## Utiliser l'appli

1. Ouvre le site (GitHub Pages, voir ci-dessous).
2. Choisis le jour avec les onglets Lun / Mar / Mer / Jeu / Ven / Sam / Dim — le jour actuel est sélectionné par défaut.
3. Recherche un anime avec la barre de recherche.
4. Appuie sur **⭐ Suivre** sur un anime pour l'ajouter à « Mes suivis ».
5. Le filtre **⭐ Mes suivis** n'affiche que les anime que tu suis ce jour-là.

Tes suivis sont enregistrés sur ton téléphone (localStorage), rien n'est envoyé à un serveur.

## Installer sur téléphone (Android)

Ouvre le site dans Chrome, puis « Installer l'appli » (bouton dans l'appli si proposé, ou menu ⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application »). L'appli fonctionne ensuite en plein écran, comme une appli normale.

## Source des données

- **Jikan** (API publique de MyAnimeList, sans clé) : `https://api.jikan.moe/v4/schedules` — jour de diffusion, titre, image, heure, score, nombre d'épisodes, genres, synopsis.
- **Adkami n'a pas d'API** : l'appli ne peut donc pas scraper Adkami en direct (le site est en plus protégé par Cloudflare). Chaque fiche renvoie vers Adkami et vers MyAnimeList.
- Les données sont mises en cache 6 h dans le navigateur. Si l'API ne répond pas, l'appli affiche un message clair et utilise `data.json` en repli.

## Notifications

Les notifications push natives ne sont pas possibles avec GitHub Pages seul (il faudrait un serveur). C'est **Muse qui prévient Alix dans le chat** quand un épisode d'un anime suivi sort.

## Fichiers

- `index.html` — page principale
- `app.js` — récupération des données, suivis, recherche, filtres
- `styles.css` — interface sombre, mobile d'abord
- `manifest.json` — PWA (sans icônes PNG pour l'instant : à ajouter plus tard si besoin)
- `sw.js` — service worker (cache de l'appli, pas des données)
- `data.json` — cache initial / repli si l'API ne répond pas

## Activer le site (GitHub Pages)

Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
