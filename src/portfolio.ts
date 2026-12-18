export type PortfolioFrame = {
  id: string;
  title: string;
  alt: string;
  position?: string;
};
export const photos: PortfolioFrame[] = [
  {
    id: "artist-detail",
    title: "Artist portrait",
    alt: "A figure in black against a brick wall, face turned down.",
    position: "50% 35%",
  },
  {
    id: "live-stage",
    title: "Live room",
    alt: "The stage and amplifiers under pink and purple lights.",
  },
  {
    id: "violin-detail",
    title: "In the strings",
    alt: "A violin and bow against a dark wall of flowers.",
  },
  {
    id: "production-detail",
    title: "Behind the lighting",
    alt: "A softbox at the edge of a lit industrial photo set.",
  },
];
export const featuredProjects = [
  {
    slug: "heartz4sale",
    title: "Heartz4Sale",
    detail:
      "The artist site brings releases, videos, shows and booking into one place. Visitors can move from the latest release to the artist’s video archive or go directly to a booking inquiry.",
    description:
      "Artist website for HBKREVENGE with a release catalog, video archive and direct booking path.",
    link: "https://heartz4sale.com",
    type: "Artist website",
  },
  {
    slug: "the-isms",
    title: "THE ISMS",
    detail:
      "Intervised contributed web development and data systems for a collective of independent artists. The project gives the collective a shared home for its media, artists and events.",
    description: "Web and data systems for a New York creative collective.",
    link: "https://www.ismsofficial.com",
    type: "Collective infrastructure",
  },
];
