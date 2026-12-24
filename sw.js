/* Nhện Nhí Học Vui – chơi không cần mạng (bản mở từ trang web / cài lên màn hình chính).
   - Trang game: có mạng thì lấy bản mới nhất (cập nhật như cũ), mất mạng thì mở bản đã lưu.
   - Biểu tượng, manifest: dùng bản đã lưu, có mạng thì làm mới ngầm.
   - Lệnh kiểm tra bản mới (?t=…) không trả bản lưu: mất mạng thì báo "không kết nối được mạng".
   - Bảng xếp hạng, YouTube (trang khác) không đi qua đây. Điểm của bé vẫn nằm trong bộ nhớ trình duyệt như cũ. */
const C = 'nhennhi-v1';
const PAGE = './';
const FILES = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => { })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nhennhi-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const isPage = (req, url) => req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;

  if (isPage(req, url)) {
    if (url.searchParams.has('t')) return;   // kiểm tra bản mới: luôn hỏi mạng thật
    e.respondWith((async () => {
      const c = await caches.open(C);
      try {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch(req, { signal: ctl.signal }); clearTimeout(tm);
        if (r.ok && (r.headers.get('content-type') || '').includes('html')) await c.put(PAGE, r.clone());
        return r;
      } catch (err) {
        const hit = await c.match(PAGE);
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }
  // biểu tượng, manifest…: bản lưu trước, làm mới ngầm
  e.respondWith((async () => {
    const c = await caches.open(C), hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('', { status: 504 });
  })());
});
