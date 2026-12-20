// Only same-origin, explicitly saved, freely downloadable catalog MP3s.
// No HTML, API, authenticated media, generic fetch caching or background sync.
const store = "intervised-free-mp3-v1";
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    url.search ||
    !/^\/beats\/[a-z0-9-]+\.mp3$/.test(url.pathname) ||
    !["GET", "HEAD"].includes(req.method)
  )
    return;
  event.respondWith(read(req).catch(() => fetch(req)));
});
async function read(request) {
  const response = await (await caches.open(store)).match(request.url);
  if (!response) return fetch(request);
  const blob = await response.blob(),
    size = blob.size;
  const raw = request.headers.get("Range");
  const range = raw && /^bytes=(\d*)-(\d*)$/.exec(raw);
  if (raw && (!range || (!range[1] && !range[2]))) return fetch(request);
  const start = range
    ? range[1]
      ? Number(range[1])
      : Math.max(0, size - Number(range[2]))
    : 0;
  const end =
    range && range[1] && range[2]
      ? Math.min(size - 1, Number(range[2]))
      : size - 1;
  if (start > end || start >= size)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + size },
    });
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Content-Type": "audio/mpeg",
    "Content-Length": String(end - start + 1),
  });
  if (range)
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  return new Response(
    request.method === "HEAD" ? null : blob.slice(start, end + 1),
    { status: range ? 206 : 200, headers },
  );
}
