// 閃迅 offline cache.
// 画面（index.html）はいつもネットから新しい物を取り、部品（.js・.bin）は ?v=番号 つきの名前で取る。
// 番号が同じ物だけを渡すので、新しい画面と古い部品が混ざらない（Ver 1.23 で起きた：城内の処理が無い古い kumo.js が使われた）。
// 版を上げるときは tools/bump.py を使う（VERSION と index.html の ?v= を同じ番号にする）。
const VERSION = 'senjin-v124';
const Q = '?v=' + VERSION.split('-v')[1], num = k => +(/^senjin-v(\d+)$/.exec(k) || [0, 0])[1];
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './apple-touch-icon.png', './icon-192.png', './icon-512.png',
  './three.min.js', './gfx.js', './art/kit.js', './art/nature.js', './art/arch.js', './art/ninja.js', './art/yuru-koga.js', './art/yuru-kuno.js', './chars.js', './sato.js', './kuni.js', './foes.js', './yashiki.js', './sora.js', './ui.js', './nuno.js', './kumo.js', './jonai.js', './art/kumo-chars.bin', './art/kumo-stage.bin', './art/kumo-jonai.bin',
  './fonts/KaiseiTokumin-ExtraBold.woff2', './fonts/ShipporiMincho-Bold.woff2', './fonts/YujiSyuku-Regular.woff2', './fonts/ZenKakuGothicNew-Medium.woff2', './fonts/ZenKakuGothicNew-Bold.woff2'
];
const NAMES = FILES.map(u => /\.(js|bin)$/.test(u) ? u + Q : u);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(NAMES.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // 1つ前の版は残す（遊んでいる途中で新しい版に替わっても、その画面の部品を渡せるように）
  e.waitUntil(caches.keys().then(ks => { const prev = ks.filter(k => k !== VERSION && num(k) >= 118).sort((a, b) => num(b) - num(a))[0]; return Promise.all(ks.filter(k => k !== VERSION && k !== prev).map(k => caches.delete(k))); })
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url), root = new URL(self.registration.scope).pathname;
  // Only the game's own files are handled here. Anything else (docs pages, the gameplay video, other sites)
  // goes straight to the network untouched: Safari plays videos with Range requests, which must not be cached or rewritten.
  if (url.origin !== location.origin || url.pathname.startsWith(root + 'docs/') || e.request.headers.has('range')) return;
  if (url.pathname === root + '__v') { e.respondWith(new Response(VERSION)); return; }   // 今動いている版の番号（index.html の最後が使う）
  const mine = caches.open(VERSION);
  if (url.pathname === root || url.pathname === root + 'index.html') {
    // Network first, never from the HTTP cache, so a relaunch always gets the latest version. ここでは保存しない（部品とそろった物だけを install で保存する）
    e.respondWith(fetch(e.request.url, {cache: 'no-store'}).catch(() => mine.then(c => c.match('./index.html'))));
    return;
  }
  e.respondWith(mine.then(c => c.match(e.request)).then(hit => hit || caches.match(e.request)).then(hit => hit ||
    fetch(e.request).catch(err => mine.then(c => c.match(e.request, {ignoreSearch: true})).then(r => { if (r) return r; throw err; }))));
});
