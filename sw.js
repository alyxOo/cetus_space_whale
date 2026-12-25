// Built by build.mjs from src/sw.js
// Lets the game run without a connection. The page itself comes fresh from the net when there is one, the maps of the planets are kept.
const STORE = 'cetus-' + "9473fcd1bf6c";
const MAPS = 'cetus-maps';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STORE).then((store) => store.addAll(["./","manifest.webmanifest","icons/192.png","icons/512.png","icons/maskable.png"])));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith('cetus-') && name !== STORE && name !== MAPS).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/maps/')) event.respondWith(kept(request));
  else event.respondWith(fresh(request));
});

async function kept(request) {
  const store = await caches.open(MAPS);
  const old = await store.match(request);
  if (old) return old;
  const answer = await fetch(request);
  if (answer.ok) store.put(request, answer.clone());
  return answer;
}
async function fresh(request) {
  const store = await caches.open(STORE);
  try {
    const answer = await fetch(request);
    if (answer.ok) store.put(request, answer.clone());
    return answer.status >= 500 ? ((await store.match(request)) ?? answer) : answer; // a server in trouble is as good as no connection
  } catch {
    return (await store.match(request)) ?? (await store.match('./')) ?? Response.error();
  }
}
