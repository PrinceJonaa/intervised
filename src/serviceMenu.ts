import { groups, offers } from "./offers.ts";
import type { CatalogItem } from "./e11.ts";
const group = (title: string) =>
  offers.filter((i) => groups[i.slug] === title).map((i) => i.slug);
export const menu: Record<string, string[]> = {
  "website-bug-fix": [
    "quick",
    "links",
    "mobile",
    "responsive",
    "form",
    "deploy",
    "speed",
    "checkout",
    "security",
    "migration",
    "seo",
    "audit",
  ],
  "recording-session": [...group("Recording"), "complete-song-package"],
  "mixing-and-mastering": group("Mixing and mastering"),
  "complete-song": group("Release packages"),
  "artist-website": group("Artist websites"),
  "landing-page": ["launch"],
  "dns-email-configuration": ["dns"],
  "website-maintenance": ["care", "manage", "redesign"],
  "youtube-episode-editing": ["episode"],
  "ai-video-enhancement": ["enhance"],
  "portrait-photography": ["portrait", "photos"],
  "on-location-filming": ["event", "reel"],
  "music-video": ["video-small", "video-standard", "cinema", "narrative"],
  artwork: [
    "cover",
    "thumb",
    "flyer",
    "animated",
    "canvas",
    "lyrics",
    "visualizer",
  ],
  "short-form-video-editing": ["edit-1", "edit-3", "edit-5"],
  "technical-research": group("Research"),
  "api-integration": ["api", "database", "auth", "payments"],
  "ai-agent-mcp-integration": [
    "mcp",
    "tool",
    "assistant",
    "agent",
    "agents",
    "platform",
  ],
  "local-ai-setup": ["local"],
  "ai-workflow-setup": ["automation", "workspace-ai"],
  "computer-troubleshooting": ["help", "dev", "git"],
  lessons: group("Lessons").filter((id) => id !== "help"),
};
export function choices(service: string, list: CatalogItem[]) {
  return (menu[service] || []).flatMap((id) =>
    list.filter((i) => i.slug === id && i.state === "published"),
  );
}
export function priceLabel(items: CatalogItem[]) {
  const cheapest = items.reduce<CatalogItem | undefined>(
    (a, b) => (!a || a.priceCents > b.priceCents ? b : a),
    undefined,
  );
  if (!cheapest) return "By request";
  return (
    (items.length > 1 || cheapest.quoteOnly ? "From " : "") +
    "$" +
    (cheapest.priceCents / 100).toLocaleString("en-US") +
    (["care", "manage", "pass", "rd"].includes(cheapest.slug) ? "/mo" : "")
  );
}
export function serviceLink(id: string) {
  const service = Object.keys(menu).find((k) => menu[k].includes(id));
  return service
    ? "/services/" + service + "?item=" + encodeURIComponent(id)
    : "/services";
}
