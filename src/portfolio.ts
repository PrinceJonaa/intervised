export type PortfolioFrame = {
  id: string;
  title: string;
  alt: string;
  position?: string;
};
export const photos: PortfolioFrame[] = [
  {
    id: "red-stoop",
    title: "Red stoop",
    alt: "An artist sits on the steps of a red, graffiti-covered stoop.",
    position: "47% 60%",
  },
  {
    id: "band-live",
    title: "Band under magenta light",
    alt: "A band performs in front of a circular stage backdrop.",
    position: "51% 51%",
  },
  {
    id: "floral-portrait",
    title: "Flower-wall portrait",
    alt: "An artist in a burgundy sweater poses against a wall of flowers.",
    position: "48% 40%",
  },
  {
    id: "street-duo",
    title: "Between takes",
    alt: "Two artists walk down a New York sidewalk at dusk.",
  },
  {
    id: "mic-and-dj",
    title: "Mic and DJ",
    alt: "A rapper performs beside a DJ in a yellow hoodie.",
    position: "48% 44%",
  },
  {
    id: "mural-portrait",
    title: "Mural-wall portrait",
    alt: "An artist in black poses against a painted mural.",
    position: "50% 42%",
  },
  {
    id: "lighting-set",
    title: "On set",
    alt: "A softbox frames a portrait setup inside an industrial space.",
    position: "57% 53%",
  },
  {
    id: "red-cap",
    title: "Red-cap performance",
    alt: "A performer in a red cap stands at the microphone.",
    position: "50% 35%",
  },
  {
    id: "monochrome-violin",
    title: "Violin in monochrome",
    alt: "A violinist plays in a black-and-white stage portrait.",
    position: "50% 36%",
  },
  {
    id: "session-playback",
    title: "Session playback",
    alt: "Two artists review a recording at a workstation.",
  },
  {
    id: "venue-stage",
    title: "Before doors",
    alt: "Magenta light falls across an empty stage and its amplifiers.",
  },
  {
    id: "brownstone-portrait",
    title: "Brownstone exterior",
    alt: "An artist stands beside the iron railing outside a brownstone.",
    position: "50% 40%",
  },
  {
    id: "band-stoop",
    title: "Black Boy Band on the stoop",
    alt: "Three artists sit on the stairs in front of a brick building.",
  },
  {
    id: "band-jacket",
    title: "BBB after dark",
    alt: "An artist wearing a Black Boy Band jacket stands against city lights.",
  },
  {
    id: "corner-store",
    title: "Corner-store portrait",
    alt: "An artist stands in the aisle of a brightly lit shop.",
    position: "50% 40%",
  },
  {
    id: "night-sign",
    title: "Night light",
    alt: "A shop sign under two colored lights.",
  },
];
export const heroPhotos = photos.slice(0, 6);
export const featuredProjects = [
  {
    slug: "heartz4sale",
    title: "Heartz4Sale",
    detail:
      "The artist site brings releases, videos, shows and booking into one place. Visitors can move from the latest release to the artist’s video archive or go directly to a booking inquiry.",
    description:
      "Artist website for HBKREVENGE with a release catalog, video archive and booking.",
    link: "https://heartz4sale.com",
    type: "Artist website",
  },
  {
    slug: "black-boy-band",
    title: "Black Boy Band",
    detail:
      "BBB.TV uses an interactive television to organize Black Boy Band’s music, videos, member pages, live information and drops. Its channels give fans a way to explore the band’s world at their own pace.",
    description:
      "An interactive artist site built around the channels of BBB.TV.",
    link: "https://blackboyband.vercel.app",
    type: "Interactive artist site",
  },
];
