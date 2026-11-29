/* Jackpot Monitor Europe – Service Worker
   App-Dateien: cache-first. Daten (data/*.json): network-first, bei Offline letzter Stand aus dem Cache.
   Die App zeigt dann den Offline-Hinweis; zwischengespeicherte Daten werden nie als aktuell ausgegeben. */
const V = 'jme-v1';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'leaflet.js', 'leaflet.markercluster.js', 'leaflet-bundle.css', 'echarts.min.js', 'manifest.json', 'config.js', 'icons/icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.pathname.includes('/data/') || u.pathname.endsWith('.json') && !u.pathname.endsWith('manifest.json')) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
    return;
  }
  if (u.origin !== location.origin) return; // Kartenkacheln usw. nicht cachen
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
