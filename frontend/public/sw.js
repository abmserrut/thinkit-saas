const CACHE_NAME = 'thinkit-pwa-v5';
const SHELL_ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

async function cacheHtmlAssets(cache, htmlResponse) {
  if (!htmlResponse || htmlResponse.status !== 200) return;
  const contentType = htmlResponse.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html')) return;

  let html = '';
  try {
    html = await htmlResponse.clone().text();
  } catch {
    return;
  }

  const assetPattern = /(?:href|src)="(\/assets\/[A-Za-z0-9_.-]+\.(?:css|js))"/g;
  const assets = new Set();
  for (const match of html.matchAll(assetPattern)) {
    const assetPath = match[1];
    if (!assetPath.startsWith('/assets/')) continue;
    let resolved;
    try {
      resolved = new URL(assetPath, self.location.origin);
    } catch {
      continue;
    }
    if (resolved.origin !== self.location.origin) continue;
    if (!resolved.pathname.startsWith('/assets/')) continue;
    assets.add(resolved.pathname);
    if (assets.size >= 20) break;
  }

  await Promise.all(
    Array.from(assets).map(async (assetPath) => {
      try {
        const cached = await cache.match(assetPath);
        if (cached) return;
        const response = await fetch(assetPath);
        if (response && response.status === 200) {
          await cache.put(assetPath, response.clone());
        }
      } catch {
        // Best-effort precache.
      }
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        const rootResponse = await fetch('/').catch(() => null);
        if (rootResponse && rootResponse.status === 200) {
          await cacheHtmlAssets(cache, rootResponse.clone());
          await cache.put('/', rootResponse.clone()).catch(() => {});
        }
        await cache.addAll(SHELL_ASSETS).catch(() => {});
      })
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

async function cacheFirst(req) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);
    if (cached) return cached;
    const res = await fetch(req);
    if (res && res.status === 200) {
      const copy = res.clone();
      cache.put(req, copy).catch(() => {});
    }
    return res;
  } catch {
    return Response.error();
  }
}

async function networkFirst(req) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(req, { signal: controller.signal });
    clearTimeout(timer);
    if (res && res.status === 200) {
      const copy = res.clone();
      const requestUrl = new URL(req.url);
      const isHtmlShell =
        requestUrl.origin === self.location.origin &&
        (requestUrl.pathname === '/' || requestUrl.pathname === '/index.html') &&
        (res.headers.get('content-type') || '').toLowerCase().includes('text/html');
      if (isHtmlShell) {
        const assetCopy = res.clone();
        caches
          .open(CACHE_NAME)
          .then(async (cache) => {
            await cache.put(req, copy).catch(() => {});
            await cacheHtmlAssets(cache, assetCopy);
          })
          .catch(() => {});
      } else {
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
      }
    }
    return res;
  } catch {
    clearTimeout(timer);
    const cached = await caches.match(req);
    if (cached) return cached;
    if (req.mode === 'navigate') {
      const shell = (await caches.match('/')) || (await caches.match('/index.html'));
      if (shell) return shell;
    }
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api') ||
    url.pathname.startsWith('/uploads')
  ) {
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(req));
    return;
  }

  event.respondWith(networkFirst(req));
});
