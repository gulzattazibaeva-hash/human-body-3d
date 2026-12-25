// Работа без интернета для версии с экрана «Домой» (iPhone, iPad, Android). Включается только там, см. js/iphone.js;
// обычный сайт в браузере всегда загружается свежим.
// Страница сразу открывается из памяти телефона, а новая версия тихо скачивается к следующему запуску.
const CACHE = 'human-body-lab';
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const keyOf = (url) => { const u = new URL(url); u.hash = ''; if (u.origin === location.origin) { u.search = ''; u.pathname = u.pathname.replace(/index\.html$/, ''); } return u.href; };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function refresh(req, key, old) {
  const page = req.mode === 'navigate', res = await fetch(page ? key : req, page ? { cache: 'no-cache' } : undefined);
  if (!res.ok) return res;
  const cache = await caches.open(CACHE);
  if (page && old) {
    const [a, b] = await Promise.all([old.text(), res.clone().text()]);
    if (a === b) return res;
    await cache.put(key, res.clone());
    for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage('new-version');
  } else await cache.put(key, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !(req.url.startsWith(self.registration.scope) || FONTS.test(req.url))) return;
  const key = keyOf(req.url);
  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(key);
    if (!hit) return refresh(req, key);
    if (!FONTS.test(req.url)) e.waitUntil(refresh(req, key, hit.clone()).catch(() => {})); // нет интернета — остаётся сохранённое
    return hit;
  })());
});
