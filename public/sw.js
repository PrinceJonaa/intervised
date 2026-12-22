// Intervised unified PWA service worker.
// Boundaries:
// - Precaches only the public offline fallback, manifest, and app icons.
// - Preserves explicit byte-range offline playback for freely downloadable /beats/*.mp3 files.
// - Never caches /api/*, /account, authenticated HTML, payment state, or private media.
// - Updates strictly via explicit SKIP_WAITING message so active uploads, recordings, or audio stay safe.
const SHELL_CACHE = "intervised-shell-v1";
const MP3_STORE = "intervised-free-mp3-v1";
const SHELL_ASSETS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith("intervised-shell-") && key !== SHELL_CACHE,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (type === "CLEAR_PRIVATE_STATE") {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== MP3_STORE)
            .map((k) => caches.delete(k)),
        ),
      ),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (!["GET", "HEAD"].includes(req.method)) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API, Supabase, or private account/session paths.
  if (url.pathname.startsWith("/api/") || url.pathname === "/account") return;

  // Saved free catalog MP3 byte-range playback (exact parity with radio-sw.js).
  if (!url.search && /^\/beats\/[a-z0-9-]+\.mp3$/.test(url.pathname)) {
    event.respondWith(readSavedMp3(req).catch(() => fetch(req)));
    return;
  }

  // Static precached shell assets (icons, manifest, offline page).
  if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(SHELL_CACHE)
        .then((cache) => cache.match(url.pathname))
        .then((hit) => hit || fetch(req)),
    );
    return;
  }

  // Public HTML navigations: network-first, honest offline fallback only.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(async () => {
        const hit = await caches.open(SHELL_CACHE).then((c) => c.match("/offline.html"));
        return (
          hit ||
          new Response("You are offline. Reconnect to reach Intervised.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      }),
    );
  }
});

// Privacy-preserving push: generic text by default (no private details on lock screen).
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const safePath =
    typeof payload.url === "string" && payload.url.startsWith("/") && !payload.url.startsWith("//")
      ? payload.url
      : "/account";
  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.slice(0, 80)
      : "Intervised Studio";
  const body =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body.slice(0, 140)
      : "You have a studio update. Open Intervised to view.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: safePath },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target =
    event.notification.data &&
    typeof event.notification.data.url === "string" &&
    event.notification.data.url.startsWith("/") &&
    !event.notification.data.url.startsWith("//")
      ? event.notification.data.url
      : "/account";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((c) => {
        try {
          return new URL(c.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });
      if (existing && "focus" in existing) {
        if ("navigate" in existing) existing.navigate(target).catch(() => undefined);
        return existing.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});

async function readSavedMp3(request) {
  const response = await (await caches.open(MP3_STORE)).match(request.url);
  if (!response) return fetch(request);
  const blob = await response.blob();
  const size = blob.size;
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
