// Réseau d'abord, copie locale si la connexion du restaurant décroche.
const CACHE = 'panozzo-v3-2';
const FICHIERS = ['./', 'index.html', 'jeux.html', 'style.css', 'jeux.css', 'config.js', 'commun.js', 'site.js', 'v3.css', 'scene.js', 'vitrine.js', 'img/fond.webp', 'img/mur.webp', 'scene/fond-profondeur.webp',
  ...['margherita', 'reine', 'specialite', 'panozzo'].flatMap(p => [`scene/${p}.webp`, `scene/${p}-relief.webp`]), 'jeux.js',
  'img/logo.svg', 'img/pizza.webp', 'img/pizza-s.webp', 'img/tomate.webp', 'img/olive.webp', 'img/basilic.webp',
  'img/champignon.webp', 'img/mozzarella.webp', 'img/jambon.webp', 'fonts/Lato-Regular.woff2', 'fonts/Lato-Bold.woff2',
  'fonts/Lato-Black.woff2', 'fonts/Yellowtail.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('panozzo-v3-') && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copie))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
