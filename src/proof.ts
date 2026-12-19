// Public captures of actual interfaces, not synthetic mockups or client outcome claims.
export type Proof = {
  title: string;
  poster: string;
  video?: string;
  description: string;
  source: string;
  kind: "interface-capture" | "regression-proof";
};
export const projectProof: Record<string, Proof> = {
  heartz4sale: {
    title: "Home to booking",
    poster: "/proof/heartz4sale.webp",
    video: "/proof/heartz4sale.mp4",
    description:
      "The artist homepage, release navigation and booking form. No booking was submitted.",
    source: "Public Heartz4Sale interface capture · December 19, 2026",
    kind: "interface-capture",
  },
  "black-boy-band": {
    title: "Music channel",
    poster: "/proof/black-boy-band.webp",
    video: "/proof/black-boy-band.mp4",
    description:
      "The band's music channel and navigation in a silent capture. External streaming and 3D effects were not exercised.",
    source: "Public BBB interface capture · December 19, 2026",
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
