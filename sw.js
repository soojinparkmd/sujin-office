/* 박수진 비서실 — 오프라인에서도 열리도록 하는 서비스 워커 */
const CACHE = 'sujin-office-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './office_map.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// 페이지 이동은 항상 네트워크를 먼저 보고, 실패할 때만 캐시를 쓴다.
// (그래야 새 버전을 올렸을 때 예전 화면이 계속 보이지 않는다.)
function networkFirst(req, fallback) {
  return fetch(req, { cache: 'no-store' })
    .then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
      return res;
    })
    .catch(() => caches.match(req).then((hit) => hit || caches.match(fallback)));
}

// 이미지·아이콘은 캐시를 먼저 쓰고 뒤에서 갱신한다.
function cacheFirst(req) {
  return caches.match(req).then((hit) => {
    if (hit) return hit;
    return fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
      return res;
    });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './index.html'));
    return;
  }

  if (url.origin === self.location.origin) {
    if (/\.(png|jpe?g|webp|svg|ico)$/i.test(url.pathname)) {
      event.respondWith(cacheFirst(req));
    } else {
      event.respondWith(networkFirst(req, './index.html'));
    }
    return;
  }

  // 폰트 등 외부 자원: 네트워크 우선, 실패하면 캐시
  event.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req))
  );
});
