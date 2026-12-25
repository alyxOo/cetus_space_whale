// Lets the game run without a connection. The page itself comes fresh from the net when there is one, the maps of the planets are kept.
const STORE = 'cetus-' + __VERSION__;
const MAPS = 'cetus-maps';
const MARKS = __MAPS__; // by the name of each map, another one as soon as something else is in it

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STORE).then((store) => store.addAll(__FILES__)));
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
  if (url.pathname.includes('/maps/')) event.respondWith(kept(request, url));
  else event.respondWith(fresh(request));
});

/** a map is fetched once, and again when it was changed */
async function kept(request, { origin, pathname }) {
  const store = await caches.open(MAPS);
  const address = `${origin}${pathname}?${MARKS[pathname.split('/').pop()]}`;
  const map = await store.match(address);
  if (map) return map;
  const anyMark = { ignoreSearch: true };
  try {
    const answer = await fetch(request, { cache: 'no-cache' }); // or the browser may hand over the one from before
    if (!answer.ok) return answer;
    const copy = answer.clone();
    const before = await store.keys(request, anyMark);
    await Promise.all(before.map((old) => store.delete(old)));
    await store.put(address, copy);
    return answer;
  } catch {
    return (await store.match(request, anyMark)) ?? Response.error(); // the map from before is better than none
  }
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
