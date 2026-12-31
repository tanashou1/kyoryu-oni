const cacheName = 'kyoryu-oni-10';
const files = [
  './','index.html','chase.html','play.html','food.html','memory.html','find.html','explore.html',
  'park.css','clear-v5.css','find-v8.css','explore-v6.css','app.js','clear-v5.js',
  'scene-layout-v5.js','wildlife-cg-v3.js','play-cg-v3.js','memory-v5.js','find-v8.js',
  'jurassic-v8.js','explore-v6.js','assets/dinosaurs-cg-v3.png','buddy.svg',
  'app.webmanifest','icon-180.png','icon-192.png','icon-512.png'
];
const paths = new Set(files.map(file => new URL(file,self.registration.scope).pathname));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('kyoryu-oni-') && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !paths.has(url.pathname)) return;
  // Game modes share static HTML and read location.search at runtime.
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(request);
      if (response.ok && !response.redirected) await cache.put(url.pathname,response.clone());
      return response;
    } catch {
      return await cache.match(url.pathname) || Response.error();
    }
  })());
});
