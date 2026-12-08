// Sol8 EARTH service worker
// 1) 画面一式（precache.json）は、全部取り込めたときだけ新しい版へ切り替える
// 2) 地理院タイルは保存しない（ブラウザ通常のHTTPキャッシュに任せる）。
//    事前保存・オフライン同梱は国土地理院への照会後に有効化する（docs/DATA_LICENSES.md）
const VERSION = 'b99ae3aeb00b';
const SHELL = `sol8earth-shell-${VERSION}`;
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const m = await (await fetch('./precache.json', { cache: 'no-store' })).json();
    const c = await caches.open(SHELL);
    await c.addAll(m.files.map((f) => `./${f}`));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('sol8earth-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 設定と内容は通信優先（管理側の変更をすぐ反映）、つながらなければ保存分
  const fresh = u.pathname.includes('/tenants/') || u.pathname.includes('/content/');
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    if (fresh) {
      try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch { return (await c.match(e.request, { ignoreSearch: true })) ?? Response.error(); }
    }
    return (await c.match(e.request, { ignoreSearch: true })) ?? fetch(e.request);
  })());
});
