import type { CatalogItem, Division } from "./e11.ts";
type Row = [string, string, number, string, number?];
export const groups: Record<string, string> = {};
export const offers: CatalogItem[] = [];
function add(division: Division, group: string, rows: Row[]) {
  for (const [slug, name, dollars, summary, minutes = 0] of rows) {
    groups[slug] = group;
    offers.push({
      slug,
      name,
      division,
      summary,
      version: 1,
      state: "published",
      kind: group === "Extras" ? "addon" : "package",
      priceCents: dollars * 100,
      billingUnit: "package",
      quoteOnly: minutes < 0,
      durationMin: Math.max(minutes, 0),
      bufferMin: minutes >= 180 ? 30 : 15,
      resources: minutes > 0 ? ["studio-a"] : [],
      deliveryScope: summary,
      depositOptions: [50, 100],
      taxBps: 0,
      bundleOverrides: [],
      termsNote:
        "One revision unless specified. Additional work and external costs require written approval.",
    });
  }
}
add("Web", "Artist websites", [
  [
    "link",
    "Artist Link",
    49,
    "One branded mobile page with photo, contact and up to eight links. 1–2 business days.",
  ],
  [
    "launch",
    "Artist Launch",
    99,
    "One page with bio, streaming embeds and featured release. 2–3 business days.",
  ],
  [
    "identity",
    "Artist Identity",
    199,
    "Discography, gallery, video and electronic press kit. 3–5 business days.",
  ],
  [
    "professional",
    "Artist Professional",
    349,
    "Up to five pages with contact form, domain setup and search metadata. 5–7 business days.",
  ],
  [
    "commerce",
    "Artist Commerce",
    599,
    "Artist site with one storefront, ten products, hosted checkout and catalog handoff. 1–2 weeks.",
  ],
  [
    "universe",
    "Artist Universe",
    999,
    "Interactive release campaign, motion and media. 2–3 weeks.",
    -1,
  ],
  [
    "collective",
    "Collective Platform",
    1799,
    "Artist profiles, events, catalog, administration and commerce. 3–5 weeks.",
    -1,
  ],
  [
    "signature",
    "Signature Experience",
    2999,
    "Immersive storytelling, custom interactions and infrastructure. Milestone delivery.",
    -1,
  ],
]);
add("Web", "Extras", [
  ["page", "Additional page", 49, "One standard page"],
  ["epk", "Press kit", 79, "Downloadable electronic press kit"],
  ["domain", "Domain setup", 35, "Connect one owned domain"],
  ["motion", "Animation", 149, "One animated section"],
  ["profile", "Artist profile", 49, "One additional profile"],
  ["newsletter", "Newsletter", 79, "One signup integration"],
  ["analytics", "Analytics", 49, "One tracking integration"],
  ["store", "Store expansion", 199, "Additional catalog work", -1],
  ["handoff", "Ownership lesson", 79, "Private site walkthrough"],
]);
add("Web", "Repairs", [
  [
    "quick",
    "Quick website fix",
    39,
    "One reproducible minor issue, up to 30 minutes.",
  ],
  ["links", "Broken buttons or links", 29, "Up to five existing links."],
  [
    "deploy",
    "Deployment repair",
    79,
    "One existing build or deployment configuration.",
  ],
  ["dns", "Domain or DNS repair", 59, "One domain and one provider."],
  [
    "mobile",
    "Mobile layout repair",
    99,
    "One page with broken spacing, overflow or navigation.",
  ],
  [
    "responsive",
    "Mobile redesign",
    199,
    "Reflow up to three existing standard pages.",
  ],
  [
    "speed",
    "Performance pass",
    149,
    "One site, image and loading improvements with measurements.",
  ],
  [
    "seo",
    "Search foundations",
    99,
    "Titles and descriptions for up to five pages.",
  ],
  ["form", "Contact form repair", 79, "One existing form and delivery test."],
  [
    "checkout",
    "Checkout repair",
    199,
    "One existing payment integration and test.",
  ],
  ["migration", "Site migration", 249, "One static site up to five pages."],
  [
    "security",
    "Configuration review",
    199,
    "Read-only review of access and site settings.",
  ],
  ["redesign", "Site redesign", 399, "Visual refresh of an existing site.", -1],
  ["audit", "Website audit", 149, "Prioritized repair plan for one site."],
  ["care", "Basic maintenance", 29, "Monthly site check and small update.", -1],
  ["manage", "Active management", 99, "Monthly updates and monitoring.", -1],
]);
add("Systems", "Integrations", [
  ["dev", "Developer setup", 79, "One machine and toolchain."],
  ["git", "GitHub and deployment", 99, "One repository and deployment target."],
  ["workspace-ai", "AI workspace", 149, "One editor and model provider."],
  [
    "api",
    "API integration",
    249,
    "One documented endpoint in an existing project.",
  ],
  ["automation", "Workflow automation", 299, "One trigger and two actions."],
  ["database", "Database setup", 249, "One database and up to three tables."],
  ["auth", "Authentication", 349, "One sign-in provider and protected route."],
  [
    "payments",
    "Payment integration",
    449,
    "One hosted checkout and verified webhook.",
  ],
  [
    "mcp",
    "MCP installation",
    149,
    "One existing server, one client and a test call.",
  ],
  [
    "tool",
    "Custom MCP tool",
    499,
    "A purpose-built tool with documentation.",
    -1,
  ],
  [
    "assistant",
    "Knowledge assistant",
    599,
    "Search and answer from your approved material.",
    -1,
  ],
  [
    "local",
    "Local AI setup",
    299,
    "Hardware review, model installation and testing.",
    -1,
  ],
  [
    "agent",
    "Agent workflow",
    799,
    "Custom automation with approval controls.",
    -1,
  ],
  [
    "agents",
    "Multi-agent prototype",
    1499,
    "Coordinated agents and reproducible demonstration.",
    -1,
  ],
  [
    "platform",
    "Business platform",
    2499,
    "Custom workflows, data and application.",
    -1,
  ],
]);
add("Systems", "Research", [
  [
    "feasibility",
    "Feasibility study",
    99,
    "One question, constraints and recommendation.",
  ],
  ["compare", "Tool comparison", 149, "Three tools against one use case."],
  [
    "code",
    "Codebase investigation",
    199,
    "Trace one issue and report findings.",
  ],
  ["architecture", "Architecture plan", 349, "System diagram and milestones."],
  [
    "experiment",
    "Reproducible experiment",
    599,
    "One hypothesis, runnable test and findings.",
  ],
  ["prototype", "Proof of concept", 999, "Working prototype and handoff.", -1],
  ["rd", "Research partnership", 1500, "Monthly research and experiments.", -1],
]);
add("Audio", "Recording", [
  ...[1, 2, 3, 4, 6, 8].map((h, i): Row => [
    "recording-" + h + "h",
    h + " hour recording",
    [45, 80, 115, 150, 220, 280][i],
    "Guided NYC tracking and vocal takes.",
    h * 60,
  ]),
  ["pass", "Monthly studio pass", 399, "12 recording hours per month.", -1],
]);
add("Audio", "Mixing and mastering", [
  [
    "express",
    "Express vocal mix",
    25,
    "One lead over a stereo beat. Level and tone pass.",
  ],
  [
    "master",
    "Mastering",
    35,
    "One finished stereo mix, final level and WAV export.",
  ],
  [
    "vocal",
    "Vocal mix",
    59,
    "Balance, tone, dynamics and effects over your instrumental.",
  ],
  [
    "finish",
    "Vocal mix and master",
    79,
    "Vocal mix over a stereo beat and release WAV.",
  ],
  ["multi", "Multitrack mix", 119, "One song, up to 16 tracks."],
  ["mix24", "Mix and master", 179, "One song, up to 24 tracks."],
  ["mix48", "Advanced mix and master", 249, "One song, up to 48 tracks."],
  ["ep", "EP mix and master", 599, "Five songs, up to 16 tracks each."],
  ["album", "Album mix and master", 1099, "Ten songs, up to 16 tracks each."],
]);
add("Audio", "Release packages", [
  [
    "complete-song-package",
    "Single Starter",
    100,
    "Two hours, eligible catalog beat, express mix and master.",
    120,
  ],
  [
    "ready",
    "Release Ready",
    199,
    "Three hours, standard mix and master and cover.",
    180,
  ],
  [
    "release-launch",
    "Artist Launch bundle",
    399,
    "Two hours, finished single, cover, promo clip and starter site.",
    120,
  ],
  [
    "release-full",
    "Complete Release",
    799,
    "Two hours, finished single, express video, identity site and release assets. Shoot scheduled separately.",
    120,
  ],
]);
add("Visuals", "Artwork and edits", [
  ["thumb", "Thumbnail", 19, "One YouTube thumbnail."],
  ["cover", "Cover artwork", 39, "One digital single cover."],
  ["flyer", "Event flyer", 49, "One digital flyer."],
  ["animated", "Animated cover", 59, "One motion loop from supplied artwork."],
  ["canvas", "Spotify Canvas", 49, "One vertical loop."],
  ["lyrics", "Lyric video", 99, "One song with supplied lyrics."],
  ["visualizer", "Music visualizer", 129, "One song with looping visuals."],
  ...[1, 3, 5].map((n, i): Row => [
    "edit-" + n,
    n + " short-form edit" + (n > 1 ? "s" : ""),
    [49, 129, 199][i],
    "Vertical cuts up to 60 seconds each from supplied selects.",
  ]),
]);
add("Visuals", "Shoots", [
  ["portrait", "Portraits", 79, "30 minutes at one location, three edits.", 30],
  [
    "photos",
    "Artist photoshoot",
    129,
    "One hour, one location and six edits.",
    60,
  ],
  [
    "reel",
    "Performance reel",
    149,
    "One filmed and edited vertical performance.",
    60,
  ],
  [
    "event",
    "Event coverage",
    249,
    "Two hours of coverage and a highlight cut.",
    120,
  ],
  [
    "video-small",
    "Express music video",
    299,
    "One hour, one location, basic grade and one vertical clip.",
    60,
  ],
  [
    "video-standard",
    "Standard music video",
    499,
    "Three hours, two locations, custom grade, two clips and two revisions.",
    180,
  ],
  [
    "cinema",
    "Cinematic video",
    899,
    "Four hours, up to three locations, three clips and three revisions.",
    -1,
  ],
  [
    "narrative",
    "Narrative video",
    1499,
    "Treatment and narrative production.",
    -1,
  ],
]);
add("Systems", "Lessons", [
  ["help", "Technical help", 35, "30 minutes of guided troubleshooting.", 30],
  ["site-class", "Website management", 79, "One hour updating your site.", 60],
  ["ai-class", "AI development", 99, "One hour configuring your tools.", 60],
  ["music-class", "Production lesson", 59, "One hour in your DAW.", 60],
  ["workshop", "Technical workshop", 149, "Two hours of guided practice.", 120],
  [
    "series",
    "Four lessons",
    279,
    "Four one-hour sessions, first session booked now.",
    60,
  ],
  [
    "personal",
    "Personalized program",
    499,
    "Custom learning plan and coaching.",
    -1,
  ],
]);
export function extrasFor(slug: string) {
  if(slug.startsWith("recording-"))return offers.filter(o=>["express","master"].includes(o.slug));
  return groups[slug] === "Artist websites"
    ? offers.filter(
        (o) =>
          o.kind === "addon" &&
          !o.quoteOnly &&
          !(slug === "identity" && o.slug === "epk") &&
          !(slug === "professional" && o.slug === "domain"),
      )
    : [];
}

add("Visuals", "Artwork and edits", [
  [
    "episode",
    "YouTube episode edit",
    149,
    "Single camera, up to 30 minutes of footage and one cut up to ten minutes.",
  ],
  [
    "enhance",
    "Enhancement test",
    49,
    "One 15-second clip with a before and after. No third-party fees included.",
  ],
]);
