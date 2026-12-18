import { catalog } from "./catalog";
export const labels: Record<string, string> = {
  "/": "Creative & technical studio in NYC",
  "/beats": "Step Dad Beats",
  "/work": "Selected work",
  "/work/heartz4sale": "Heartz4Sale",
  "/work/black-boy-band": "Black Boy Band",
  "/work/studio-signal": "Studio signal",
  "/work/signal-room": "Signal room",
  "/work/the-service-finder": "The service finder",
  "/about": "About the studio",
  "/contact": "Get in touch",
  "/services": "Find a service",
  "/request/custom": "Start a custom project",
  "/lab": "The Lab",
  "/lab/signal-room": "Signal room",
  "/journal": "Journal",
  "/journal/sonic-architecture-for-worship": "Sonic Architecture for Worship",
  "/journal/the-theology-of-automation": "The Theology of Automation",
  "/academy": "Academy",
  "/careers": "Careers",
  "/terms": "Terms",
  "/privacy": "Privacy",
  "/field": "The Field",
  "/field/attention": "Attention",
  "/field/care": "Care",
  "/field/enough": "Enough",
};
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
