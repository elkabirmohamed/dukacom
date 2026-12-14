// Service worker minimal pour DukaCom — met en cache le shell de l'app
// (index.html + assets statiques) afin que la page d'accueil se charge
// même hors connexion. Les données produits restent servies par Firestore
// en temps réel (requête réseau).

const CACHE_NAME = "dukacom-shell-v2";
const SHELL_ASSETS = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // On ne gère que les requêtes GET same-origin.
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // Stratégie « network-first » pour le HTML : on tente le réseau, on
  // retombe sur le cache si hors ligne.
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((r) => r || caches.match("/index.html"))),
    );
    return;
  }

  // Stratégie « network-first » pour les scripts et styles — toujours
  // la dernière version (évite qu'un ancien chunk JS en cache crashe la page).
  if (request.destination === "style" || request.destination === "script") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  // Stratégie « stale-while-revalidate » pour les images seulement.
  if (request.destination === "image") {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
