// --- Notifications push FCM (v116) : gerees par ce service worker ---
// Le SDK Firebase, quand on appelle getToken() sans serviceWorkerRegistration,
// enregistre son service worker par defaut aux chemins ABSOLUS racine du
// domaine (/firebase-messaging-sw.js, scope /firebase-cloud-messaging-push-scope).
// YumeCal est heberge dans un sous-dossier (/agenda-anime/) : le fichier a la
// racine n'existe pas (404) et getToken() echouait avec
// « messaging/failed-service-worker-registration ». Depuis la v116, c'est donc
// ce service worker (deja enregistre par l'appli) qui gere les messages
// Firebase, et app.js lui passe son enregistrement a getToken().
// La config ci-dessous est la cle cliente publique (comme dans app.js) ; la
// securite vient des regles Firestore et du robot GitHub Actions.
// Si importScripts n'existe pas (fichier charge directement dans un
// navigateur), on ne fait rien ; si le chargement de Firebase echoue
// (hors ligne), le reste du service worker fonctionne quand meme.
if (typeof importScripts === 'function') {
  try {
    importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
    importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

    firebase.initializeApp({
      apiKey: 'AIzaSyBvZtn4JSUIc8qrsbhh94O9BwzF--BQ6nE',
      authDomain: 'agenda-anime-edae1.firebaseapp.com',
      projectId: 'agenda-anime-edae1',
      storageBucket: 'agenda-anime-edae1.firebasestorage.app',
      messagingSenderId: '596936783008',
      appId: '1:596936783008:web:9093883dbda47332c005c5',
    });

    const messaging = firebase.messaging();

    // Messages envoyes par le robot GitHub (data-only) : on construit la
    // notification ici (titre + episode + heure), avec l'icone de l'appli.
    messaging.onBackgroundMessage((payload) => {
      const data = (payload && payload.data) || {};
      const notif = (payload && payload.notification) || {};
      const title = data.title || notif.title || 'YumeCal';
      const body = data.body || notif.body || 'Un épisode suivi vient de sortir.';
      const url = data.url || 'https://mikey1234552525.github.io/agenda-anime/';
      const tag = data.tag || 'yumecal-release';
      return self.registration.showNotification(title, {
        body,
        icon: 'assets/icons/icon-192.png',
        badge: 'assets/icons/badge-192.png',
        tag,
        data: { url },
      });
    });

    // Toucher la notification ouvre l'appli (ou la ramene au premier plan).
    self.addEventListener('notificationclick', (event) => {
      event.notification.close();
      const url = (event.notification.data && event.notification.data.url) ||
        'https://mikey1234552525.github.io/agenda-anime/';
      event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
          for (const client of clientList) {
            if (client.url === url && 'focus' in client) return client.focus();
          }
          if (self.clients.openWindow) return self.clients.openWindow(url);
          return undefined;
        })
      );
    });
  } catch { /* Firebase indisponible : le cache de l'appli fonctionne quand meme */ }
}

const CACHE_NAME = 'agenda-anime-v127';
const APP_SHELL = ['.', 'index.html', 'styles.css?v=127', 'app.js?v=127', 'manifest.json', 'data.json', 'tmdb.json', 'news.json', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/badge-192.png'];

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
  // data.json, tmdb.json, app.js et styles.css : réseau d'abord,
  // sinon cache — sinon le téléphone garde indéfiniment l'ancienne
  // version (et une fiche peut s'afficher sans sa mise en page).
  if (url.pathname.endsWith('data.json') || url.pathname.endsWith('tmdb.json') || url.pathname.endsWith('app.js') || url.pathname.endsWith('styles.css')) {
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
