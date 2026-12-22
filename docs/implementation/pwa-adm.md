# Intervised 2.0 — PWA & Admin Command Center (ADM)

Implemented across the unified `PrinceJonaa/intervised` React/Vite codebase without introducing a separate backend, legacy v1 revival, or unnecessary dependencies.

## PWA Architecture (`PWA01–PWA06`)

- **Manifest & Icons:** `public/manifest.webmanifest` (`id: "/"`, `start_url: "/?source=pwa"`, `scope: "/"`, `display: "standalone"`, `theme_color: "#001428"`) with crisp PNG renders generated from `public/mark.svg`: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and `apple-touch-icon.png`.
- **Service Worker (`public/sw.js`):** Single controlling worker at scope `/`, preserving `intervised-free-mp3-v1` byte-range offline playback from `public/radio-sw.js` (also updated in `src/Radio.tsx`). Precaches only public shell assets (`/offline.html`, manifest, icons). Never intercepts or caches `/api/*`, `/account`, authenticated HTML, or payment state.
- **Controlled updates & offline honesty:** `src/pwa.ts` + `src/components/PwaChrome.tsx` provide an explicit **Reload app** update prompt (`SKIP_WAITING` only on click so uploads/audio/recordings are never interrupted), an honest offline connectivity banner, and optional platform-specific **Install app** guidance (native Chromium prompt + Safari iOS Share → Add to Home Screen instructions).
- **Standalone presentation:** Public browser navigation (`Home / Work / Catalog / Systems / Account`) remains untouched. In installed standalone mode (`display-mode: standalone` / `navigator.standalone`), `/` adds a compact quick-launch strip and the mobile bottom nav switches to `Home / Explore / Projects / Account`. Installed mode grants no extra authority.
- **Logout hygiene:** `clearPrivateClientCaches()` clears `intervised.adm.*` preferences and sends `CLEAR_PRIVATE_STATE` to the service worker on sign-out.
- **Push notifications:** `public/sw.js` handles `push` / `notificationclick` with generic lock-screen text and same-origin path validation. `src/components/SystemsHealth.tsx` requests permission strictly on user click and clearly distinguishes client permission from server-side Web Push relay (still pending VAPID key configuration and push subscription storage).

## Admin Command Center (`ADM01–ADM10`)

- **Shell (`src/pages/Owner.tsx`):** Preserves all existing owner tabs (`Overview`, `Operations`, `Inbox`, `Commerce`, `Projects`, `People`, `Assignments`, `Media`, `Academy` when `reviewer`, `Systems`, `Activity`, `My workspace`), adding a collapsible desktop sidebar, mobile bottom shortcuts (`Overview / Projects / Schedule / More` sheet), online/offline & display-mode status badges, and offline mutation guards.
- **Charts (`src/components/AdminCharts.tsx`):** Accessible `BarBreakdownChart` and `TrendSparkline` SVG charts with **View as table** toggle, zero-vs-unavailable honesty, and drill-down click actions. Strictly computed from real backend records — zero sample figures.
- **Tables & Export (`src/components/AdminTable.tsx`):** Search, sort, status filter, desktop column visibility toggle, pagination, formula-injection-safe CSV export (`=`, `+`, `-`, `@` neutralized), and responsive mobile record cards.
- **Projects Kanban & Schedule Day View:** Toggle `Projects` between Kanban board (`Active / Awaiting review / Delivered / Archived`) and `Table`. Toggle `Operations → Schedule` between `America/New_York` day-grouped calendar view and list view, with CSV exports for bookings, clients, and finance ledger entries.
- **Universal Command Center (`src/components/CommandCenter.tsx`):** `Cmd/Ctrl+K` (desktop) and Search button (mobile); keyboard arrows + Enter + Escape + focus restoration; role-filtered tabs, quick actions, and loaded record search.
- **Systems Health (`src/components/SystemsHealth.tsx`):** Live `/api/health` latency check, R2 storage state, offline storage quota, browser capability matrix, opt-in notification readiness, and link to self-hosted SoundCraft (`https://intervised-soundcraft.pages.dev`).
- **Saved Views (`src/admPrefs.ts`):** Device-scoped dashboard preferences (`sidebarOpen`, `density`, `dateRange`, `projectsView`, `showCharts`, `showActivity`) with `Reset defaults`, cleared on logout.

## Remaining External Verifications

- Real physical iOS Safari (Add to Home Screen + Open as Web App + standalone push) and Android Chrome install matrix.
- Server-side Web Push delivery requires VAPID keys and a D1 push-subscription table (deliberately not faked as active).
- Post-TOTP-enrollment authenticated visual check on `https://www.intervised.com/account` (and optional `finance_access` grant before live E11 Finance/Agreements checks).
