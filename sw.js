/* VTT Balthazar (mesa As Chaves de Cinza) — PWA offline.
   Rede primeiro (sem cache HTTP) para código/página: versão nova não
   fica presa nem no cache do service worker nem no do navegador —
   era um caminho p/ o jogador ficar em versão antiga e a tela dele
   parar de acompanhar a mesa. Cache primeiro só p/ mapas/tokens/
   ícones. A cada publicação que mude a sincronização, suba o nome do
   CACHE junto do APP_BUILD (js/06): o activate apaga os caches velhos.
   Só funciona servido por https/localhost; via file:// nada disto roda. */
const CACHE = 'vtt-balthazar-v47-20261231-visual1';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './css/vtt.css',
  './js/01-base-dados.js', './js/02-mapa-interacao.js',
  './js/03-combate-magias.js', './js/04-monstros-mundos.js',
  './js/05-classes-criacao.js', './js/06-login-rede.js',
  './js/07-etapas4567.js', './js/08-boot.js',
  './js/09-etapa8-itens.js', './js/10-etapa9-mapa.js',
  './js/11-etapa10-chat.js', './js/12-etapa11-mesa.js',
  './js/13-etapa12-ajuda.js',
  './icons/icon-192.png', './icons/icon-512.png',
  './mapas/taverna.webp', './mapas/estrada.webp', './mapas/caverna.webp'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => Promise.allSettled(CORE.map(url =>
      fetch(url, { cache: 'no-store' }).then(res => {
        if (res && res.ok) return cache.put(url, res);
      }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING')
    self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase/CDN: rede
  const codeLike = req.mode === 'navigate'
    || /\.(?:html|js|css|webmanifest)$/.test(url.pathname);
  if (codeLike) {
    // no-store: nem o cache HTTP do navegador serve JS velho.
    let fresh;
    try { fresh = fetch(req, { cache: 'no-store' }); }
    catch (e) { fresh = fetch(req); }
    event.respondWith(fresh.then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req)
      .then(hit => hit || caches.match('./index.html'))));
    return;
  }
  event.respondWith(caches.match(req).then(hit => hit || fetch(req)
    .then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
      }
      return res;
    })));
});
