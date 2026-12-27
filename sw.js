// ごはんどうしよ（試作）：「共有」で届いたものを受け取る係
// 同じ住所（github.io）にある他のアプリのデータやキャッシュには触りません
const DB_NAME = 'gohan-share-test';
const MAX_PHOTOS = 3;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

function saveShare(data) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('share');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('share', 'readwrite');
      tx.objectStore('share').put(data, 'latest');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

async function receive(request) {
  const home = self.registration.scope;
  try {
    const form = await request.formData();
    const files = form.getAll('photos').filter((f) => typeof f !== 'string' && f.size > 0);
    const photos = [];
    for (const f of files.slice(0, MAX_PHOTOS)) {
      photos.push({ name: f.name, type: f.type, size: f.size, data: await f.arrayBuffer() });
    }
    await saveShare({
      title: String(form.get('title') || ''),
      text: String(form.get('text') || ''),
      url: String(form.get('url') || ''),
      photos,
      photoCount: files.length,
      time: Date.now()
    });
    return Response.redirect(home + '?shared=1', 303);
  } catch (err) {
    return Response.redirect(home + '?shared=error', 303);
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.href.startsWith(self.registration.scope + 'share-target')) {
    e.respondWith(receive(e.request));
  }
});
