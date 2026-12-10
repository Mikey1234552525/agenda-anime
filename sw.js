const CACHE_NAME = 'agenda-anime-v52';
const APP_SHELL = ['.', 'index.html', 'styles.css?v=52', 'app.js?v=52', 'manifest.json', 'data.json', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Ne jamais mettre en cache les données des API (Jikan, AniList) : elles
  // doivent rester fraîches.
  if (url.hostname === 'api.jikan.moe' || url.hostname === 'graphql.anilist.co') return;
  // data.json et app.js : réseau d'abord, sinon cache — sinon le téléphone
  // garde indéfiniment l'ancienne version vide.
  if (url.pathname.endsWith('data.json') || url.pathname.endsWith('app.js')) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(
      (cached) => cached || fetch(event.request).catch(() => caches.match('index.html'))
    )
  );
});
