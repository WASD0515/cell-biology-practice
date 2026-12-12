const VERSION = 'cell-biology-practice-shell-v1';
const FILES = [
  './index.html', './styles.css', './app.js', './engine.js', './bank.js',
  './manifest.webmanifest', './cell-hero.jpg', './icon.png', './icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(
    names.filter(name => name.startsWith('cell-biology-practice-shell-') && name !== VERSION)
      .map(name => caches.delete(name))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(VERSION).then(async cache => {
    const request = event.request.mode === 'navigate' ? './index.html' : event.request;
    return await cache.match(request) || fetch(event.request);
  }));
});
