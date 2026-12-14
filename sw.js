// Service worker · Enredaditos GaLia v1.5.1
// Permite instalar la app y abrirla aunque falle el internet.
const VERSION = 'enr-1.5.1';
const SHELL = ['./', 'index.html', 'css/estilos.css', 'js/core.js', 'js/fotos.js', 'js/vistas.js', 'js/mas.js', 'js/aprender.js', 'js/cotizacion.js', 'config.js', 'manifest.json',
               'img/logo.png', 'img/logo-horizontal.png', 'img/sello-horizontal.png', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('enr-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase y fuentes van directo
  if (/\.(jpg|jpeg|png|webp|gif|svg)$/i.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copia = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); return res;
    })));
  } else {
    e.respondWith(fetch(e.request).then(res => {
      const copia = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
