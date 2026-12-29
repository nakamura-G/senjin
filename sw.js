// 閃迅 offline cache.
// Updates: the page itself is always fetched fresh from the network (bypassing the
// browser's HTTP cache) when online, and falls back to the cached copy offline.
// Bump VERSION on every release so the new service worker installs and old caches are cleared.
const VERSION = 'senjin-v117';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './apple-touch-icon.png', './icon-192.png', './icon-512.png',
  './three.min.js', './gfx.js', './art/kit.js', './art/nature.js', './art/arch.js', './art/ninja.js', './art/kuno-mesh.js', './chars.js', './sato.js', './kuni.js', './foes.js', './yashiki.js', './sora.js', './ui.js', './kumo.js', './jonai.js', './art/kumo-chars.bin', './art/kumo-stage.bin', './art/kumo-jonai.bin',
  './fonts/KaiseiTokumin-ExtraBold.woff2', './fonts/ShipporiMincho-Bold.woff2', './fonts/YujiSyuku-Regular.woff2', './fonts/ZenKakuGothicNew-Medium.woff2', './fonts/ZenKakuGothicNew-Bold.woff2'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const save = (key, res) => { if (res && res.ok) { const c = res.clone(); caches.open(VERSION).then(x => x.put(key, c)); } return res; };
  const url = new URL(e.request.url), root = new URL(self.registration.scope).pathname;
  // Only the game's own files are handled here. Anything else (docs pages, the gameplay video, other sites)
  // goes straight to the network untouched: Safari plays videos with Range requests, which must not be cached or rewritten.
  if (url.origin !== location.origin || url.pathname.startsWith(root + 'docs/') || e.request.headers.has('range')) return;
  const isPage = url.pathname === root || url.pathname === root + 'index.html';
  if (isPage) {
    // Network first, never from the HTTP cache, so a relaunch always gets the latest version.
    e.respondWith(fetch(e.request.url, {cache: 'no-store'})
      .then(res => save('./index.html', res))
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request).then(res => save(e.request, res))));
});
