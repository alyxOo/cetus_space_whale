// Built by build.mjs from src/sw.js
// Lets the game run without a connection. The page itself comes fresh from the net when there is one, the maps of the planets are kept.
const STORE = 'cetus-' + "8c8f3cb6bbfa";
const MAPS = 'cetus-maps';
const MARKS = {"earth-clouds.jpg":"b41612cf1643","earth-night.jpg":"9b4d3315e5ab","earth.jpg":"584645f988ab","enceladus.jpg":"fc47d40e8ab6","europa.jpg":"c9ec2cfd883e","ganymede.jpg":"20905e9ab367","io.jpg":"6d3444264acc","jupiter.jpg":"7067d67b9c65","mars.jpg":"76d83558f3d0","mercury.jpg":"3c58094f4e95","moon.jpg":"cd77774f683b","neptune.jpg":"60e71ea5680d","saturn.jpg":"126a5ca5e33f","triton.jpg":"fb241b37fc76","venus.jpg":"d886fd18258b"}; // by the name of each map, another one as soon as something else is in it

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
