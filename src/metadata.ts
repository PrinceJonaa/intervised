import { packs, productPath } from "./beat-pack";
import { catalog } from "./catalog";
export const labels: Record<string, string> = {
  "/": "Creative & technical studio in NYC",
  "/catalog": "Catalog",
  ...(packs.length ? { "/catalog/beats": "Beats" } : {}),
  ...Object.fromEntries(packs.map((p) => [productPath(p), p.name + " Beats"])),
  "/photography": "Photography",
  "/systems": "Systems",
  "/systems/rhythm-cut": "RhythmCut",
  "/systems/rhythm-cut/workspace": "RhythmCut video editor",
  "/account": "Account",
  "/work-with-us": "Work with us",
  "/work": "Selected work",
  "/work/heartz4sale": "Heartz4Sale",
  "/work/black-boy-band": "Black Boy Band",
  "/work/studio-signal": "Studio signal",
  "/work/signal-room": "Signal room",
  "/work/the-service-finder": "The service finder",
  "/about": "About the studio",
  "/contact": "Get in touch",
  "/services": "Find a service",
  "/packages": "Build a package",
  "/booking": "Book a recording session",
  "/prices": "Studio rates", "/availability": "Studio availability", "/orders": "My orders",
  "/request/custom": "Start a custom project",
  "/lab": "The Lab",
  "/lab/signal-room": "Signal room",
  "/journal": "Journal",
  "/journal/sonic-architecture-for-worship": "Sonic Architecture for Worship",
  "/journal/the-theology-of-automation": "The Theology of Automation",
  "/academy": "Academy",
  "/academy/workspace": "Academy workspace",
  "/careers": "Careers",
  "/terms": "Terms",
  "/privacy": "Privacy",
  "/field": "The Field",
  "/field/attention": "Attention",
  "/field/care": "Care",
  "/field/enough": "Enough",
};
export function canonicalFor(path: string) {
  return path === "/beats" ? "/catalog/product/step-dad" : path;
}
export function titleFor(path: string) {
  if (path === "/") return "Intervised — " + labels["/"];
  const slug = path.split("/").pop() || "";
  const service = catalog.find((s) => s.slug === slug);
  const label =
    labels[path] ||
    service?.name ||
    slug.replace(/-/g, " ").replace(/^./, (l) => l.toUpperCase());
  return (
    (service && path.startsWith("/request/") ? "Request · " : "") +
    label +
    " — Intervised"
  );
}
