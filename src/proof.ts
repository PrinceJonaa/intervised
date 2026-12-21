// Public captures of actual interfaces, not synthetic mockups or client outcome claims.
export type Proof = {
  title: string;
  poster: string;
  video?: string;
  description: string;
  source: string;
  live?: string;
  next?: Proof;
  kind: "interface-capture" | "regression-proof";
};
export const projectProof: Record<string, Proof> = {
  heartz4sale: {
    title: "Moving homepage",
    live: "https://heartz4sale.com",
    description: "HBKREVENGE’s homepage with its local video backdrop.",
    source: "Heartz4Sale · Local hero version · December 21, 2026",
    kind: "interface-capture",
    poster: "/proof/heartz4sale.webp",
    video: "/proof/heartz4sale.mp4",
    next: {
      title: "Home to booking",
      poster: "/proof/booking.webp",
      video: "/proof/booking.mp4",
      description:
        "The artist homepage, release navigation and booking form. No booking was submitted.",
      source: "Public Heartz4Sale interface capture · December 19, 2026",
      kind: "interface-capture",
    },
  },
  "black-boy-band": {
    title: "BBB.TV",
    live: "https://blackboyband.com/",
    next: {
      title: "Record shop",
      video: "/proof/shop.mp4",
      poster: "/proof/shop.webp",
      description: "Walk through Prince Jona’s 3D shop. Open the game to play.",
      live: "https://blackboyband.com/members/jona",
      source: "Jona’s channel · Gameplay capture · December 21, 2026",
      kind: "interface-capture",
    },
    poster: "/proof/black-boy-band.webp",
    video: "/proof/black-boy-band.mp4",
    description:
      "Watch the 3D television switch from The Frequency to Social Signal.",
    source:
      "BBB.TV · 3D model by Meipal (CC BY 4.0) · Interface capture · December 21, 2026",
    kind: "interface-capture",
  },
};
export const serviceProof: Record<string, Proof> = {
  "website-bug-fix": {
    title: "320px layout regression",
    poster: "/proof/website-bug-fix.webp",
    description:
      "The actual Intervised homepage before (left, 353px document width on a 320px viewport) and after (right, 320px). This demonstrates a responsive layout fix on our own site.",
    source: "Local development regression capture · December 19, 2026",
    kind: "regression-proof",
  },
  "ai-workflow-setup": {
    title: "Service intake workflow",
    poster: "/proof/service-workflow.webp",
    video: "/proof/service-workflow.mp4",
    description:
      "A working rule-based service search, scope review and request form. This is an example of workflow implementation, not an AI inference demonstration; no request was submitted.",
    source: "Local Intervised service finder capture · December 19, 2026",
    kind: "interface-capture",
  },
};
