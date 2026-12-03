/* CreatorTube cache: after the first successful load the page opens instantly from the phone, even on a slow connection.
   A new version is fetched in the background and the app tells you to reload when it arrives. */
var CT_CACHE = 'ct-cache-v1';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CT_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;     /* only our own files; Firebase / Cloudinary / Google are never touched */
  if (url.pathname.slice(-6) === '/sw.js') return;
  e.respondWith(caches.open(CT_CACHE).then(function (cache) {
    return cache.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var changed = hit && hit.headers.get('etag') && res.headers.get('etag') && hit.headers.get('etag') !== res.headers.get('etag');
          cache.put(req, res.clone());
          if (changed) { self.clients.matchAll().then(function (cl) { cl.forEach(function (c) { c.postMessage({ type: 'ct-updated' }); }); }); }
        }
        return res;
      }).catch(function () { return null; });
      if (hit) { e.waitUntil(net); return hit; }          /* instant from cache, refresh in the background */
      return net.then(function (res) { return res || new Response('Offline', { status: 503 }); });
    });
  }));
});
