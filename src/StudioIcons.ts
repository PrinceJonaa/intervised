import { createLucideIcon, type LucideIcon } from "lucide-react";
import type { Division } from "./model";

// A 24-unit master grid keeps the detail readable down to the small card mark.
// Use a separate stroke for brass accents so forced colors can override both.
function mark(name: string, outline: string, accent: string) {
  return createLucideIcon("Studio" + name, [
    ["path", { key: "outline", d: outline }],
    ["path", { key: "detail", className: "studio-detail", d: accent }],
  ]);
}
export const HomeMark = mark(
  "Home",
  "M2 11 12 2.8 22 11M5 9v12h14V9",
  "M10 21v-7h4v7",
);
export const WorkMark = mark(
  "Work",
  "M3 6h13v15H3zM7 3h13v15",
  "M7 16l3-4 3 4M7 9.5h.5",
);
export const CatalogMark = mark(
  "Catalog",
  "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 1 0 0-19M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  "M5.5 12A6.5 6.5 0 0 1 12 5.5M18.5 12a6.5 6.5 0 0 1-6.5 6.5",
);
export const AccountMark = mark(
  "Account",
  "M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21c0-8.6 16-8.6 16 0",
  "M8 20.5h8",
);
export const MenuMark = mark("Menu", "M2 6h20M2 18h20M2 12h12", "M18 12h4");
export const CalendarMark = mark(
  "Calendar",
  "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  "M8 15.5l2.5 2.5 5-5",
);
const systems = mark(
  "Systems",
  "M12 2 22 7l-10 5L2 7zM2 16l10 5 10-5",
  "M2 11.5l10 5 10-5",
);
export const icons: Record<Division, LucideIcon> = {
  Systems: systems,
  Audio: mark("Audio", "M2 10v4M7 6v12M17 8v8M22 10v4", "M12 2v20"),
  Visuals: mark(
    "Visuals",
    "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 1 0 0-19M5 6h10l5 11M4 17l5-11",
    "M5 17h14",
  ),
  Web: mark(
    "Web",
    "M2 4h20v16H2zM2 8h20M5 6h.1",
    "M9 12l-3 2.5L9 17m6-5 3 2.5-3 2.5",
  ),
};
export const serviceIcons: Record<string, LucideIcon> = {
  "website-bug-fix": icons.Web,
  "recording-session": mark(
    "Mic",
    "M9 6a3 3 0 1 1 6 0v5a3 3 0 1 1-6 0zM12 18v4M8 22h8",
    "M5 10v1a7 7 0 0 0 14 0v-1",
  ),
  "mixing-and-mastering": mark(
    "Faders",
    "M5 3v5m0 4v9M12 3v11m0 4v3M19 3v3m0 4v11",
    "M3 8h4v4H3zM10 14h4v4h-4zM17 6h4v4h-4z",
  ),
  "ai-workflow-setup": mark(
    "Workflow",
    "M3 3h7v7H3zM14 14h7v7h-7z",
    "M10 6.5h7.5V10M14 17.5H6.5V14",
  ),
  "short-form-video-editing": mark("Short", "M6 3h12v18H6z", "M10 9l5 3-5 3z"),
  "youtube-episode-editing": mark(
    "Episode",
    "M2 4h20v13H2zM5 21h14",
    "M10 8l5 2.5-5 2.5z",
  ),
  "ai-video-enhancement": mark(
    "Grade",
    "M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4",
    "M12 6a6 6 0 1 0 0 12zM15 7l1 1m0 3 2 2m-3 3 1 1",
  ),
  "portrait-photography": mark(
    "Camera",
    "M2 7h5l2-3h6l2 3h5v13H2zM18.5 10h.2",
    "M12 9a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
  ),
  "on-location-filming": mark(
    "Video",
    "M2 6h13v12H2zM15 10l7-4v12l-7-4",
    "M5 9h3",
  ),
  "landing-page": mark("Page", "M3 4h18v16H3zM3 9h18", "M7 13h10M7 16h5"),
  "artist-website": mark(
    "Artist",
    "M3 4h18v16H3zM3 8h18",
    "M7 17l3-4 2 2 3-4 3 6",
  ),
  "dns-email-configuration": mark("Mail", "M2 5h20v14H2z", "M3 6l9 7 9-7"),
  "computer-troubleshooting": mark(
    "Monitor",
    "M2 4h20v13H2zM12 17v4M8 21h8",
    "M5 11h4l2-4 2 7 2-3h4",
  ),
  "api-integration": mark(
    "Link",
    "M10 7l2-2a5 5 0 0 1 7 7l-2 2M14 17l-2 2a5 5 0 0 1-7-7l2-2",
    "M8 16l8-8",
  ),
  "ai-agent-mcp-integration": mark(
    "Agent",
    "M8 4 3 12l5 8m8-16 5 8-5 8",
    "M12 8l4 4-4 4-4-4z",
  ),
  "local-ai-setup": mark(
    "Chip",
    "M5 5h14v14H5zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
    "M9 9h6v6H9z",
  ),
  "technical-research": mark(
    "Study",
    "M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15 15l6 6",
    "M7 11v1m3-5v5m3-3v3",
  ),
  "complete-song": CatalogMark,
  "music-video": mark(
    "Slate",
    "M3 10h18v11H3zM3 10 2 6l18-4 1 4z",
    "M7 5l3 3m3-4 3 3m-9 8h10",
  ),
  artwork: icons.Visuals,
  "website-maintenance": systems,
  lessons: mark(
    "Book",
    "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1z",
    "M12 6v14",
  ),
};
export const ServicesMark = mark(
  "Services",
  "M3 3h7v7H3zM3 14h7v7H3zM14 14h7v7h-7z",
  "M17.5 1.8 22.2 6.5 17.5 11.2 12.8 6.5z",
);
