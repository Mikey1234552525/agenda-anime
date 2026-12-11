// ATTENTION (v116) : ce fichier n'est PLUS utilise.
// Depuis la v116, c'est le service worker de l'appli (sw.js) qui gere les
// messages Firebase (importScripts + onBackgroundMessage + notificationclick).
// Raison : le SDK Firebase, appele sans serviceWorkerRegistration, cherche ce
// fichier aux chemins ABSOLUS racine du domaine (/firebase-messaging-sw.js),
// qui n'existent pas — YumeCal est heberge dans un sous-dossier
// (/agenda-anime/) — et getToken() echouait avec
// « messaging/failed-service-worker-registration ». Le fichier est garde ici
// pour reference, ne pas le supprimer.
// YumeCal — service worker Firebase Cloud Messaging (notifications push
// en arrière-plan). Fichier séparé du service worker de cache (sw.js) :
// Firebase l'enregistre sous le scope « firebase-cloud-messaging-push-scope »,
// il ne remplace donc pas le service worker de l'appli.
// La config est la clé cliente publique (comme dans app.js) ; la sécurité
// vient des règles Firestore et du robot GitHub Actions, pas de ce fichier.

// Si ce fichier est chargé directement dans un navigateur (et pas comme
// service worker), importScripts n'existe pas : on ne fait rien.
if (typeof importScripts === 'function') {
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

  // Messages envoyés par le robot GitHub (data-only) : on construit la
  // notification ici (titre + épisode + heure), avec l'icône de l'appli.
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

  // Toucher la notification ouvre l'appli (ou la ramène au premier plan).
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
}
