import { selects } from "./selects";
export type PortfolioFrame = {
  series?: string;
  id: string;
  title: string;
  alt: string;
  position?: string;
  width: number;
  height: number;
};
const legacy: PortfolioFrame[] = [
  {
    id: "red-stoop",
    width: 700,
    height: 470,
    title: "Red stoop",
    alt: "An artist sits on the steps of a red, graffiti-covered stoop.",
    position: "47% 60%",
  },
  {
    id: "band-live",
    width: 700,
    height: 467,
    title: "Band under magenta light",
    alt: "A band performs in front of a circular stage backdrop.",
    position: "51% 51%",
  },
  {
    id: "street-duo",
    width: 700,
    height: 470,
    title: "Between takes",
    alt: "Two artists walk down a New York sidewalk at dusk.",
  },
  {
    id: "band-stoop",
    width: 700,
    height: 470,
    title: "Black Boy Band on the stoop",
    alt: "Three artists sit on the stairs in front of a brick building.",
    position: "50% 53%",
  },
  {
    id: "mural-portrait",
    width: 700,
    height: 467,
    title: "Mural-wall portrait",
    alt: "An artist in black poses against a painted mural.",
    position: "50% 42%",
  },
  {
    id: "lighting-set",
    width: 700,
    height: 467,
    title: "On set",
    alt: "A softbox frames a portrait setup inside an industrial space.",
    position: "57% 53%",
  },
  {
    id: "brick-portrait",
    width: 700,
    height: 470,
    title: "Stoop portrait",
    alt: "An artist seated by an iron railing on a brick stoop.",
    position: "57% 43%",
  },
  {
    id: "gallery-duet",
    width: 700,
    height: 467,
    title: "Gallery performance",
    alt: "A violinist and DJ perform in a room lined with artwork.",
    position: "47% 49%",
  },
  {
    id: "session-playback",
    width: 700,
    height: 467,
    title: "Session playback",
    alt: "Two artists review a recording at a workstation.",
  },
  {
    id: "venue-stage",
    width: 700,
    height: 467,
    title: "Before doors",
    alt: "Magenta light falls across an empty stage and its amplifiers.",
  },
  {
    id: "brownstone-portrait",
    width: 700,
    height: 467,
    title: "Brownstone exterior",
    alt: "An artist stands beside the iron railing outside a brownstone.",
    position: "50% 40%",
  },
  {
    id: "band-jacket",
    width: 700,
    height: 470,
    title: "BBB after dark",
    alt: "An artist wearing a Black Boy Band jacket stands against city lights.",
  },
  {
    id: "corner-store",
    width: 470,
    height: 700,
    title: "Corner-store portrait",
    alt: "An artist stands in the aisle of a brightly lit shop.",
    position: "50% 40%",
  },
  {
    id: "night-sign",
    width: 700,
    height: 470,
    title: "Night light",
    alt: "A shop sign under two colored lights.",
  },
];
const frames = [...legacy, ...selects];
function sequence(ids: string[]) {
  return ids.map((id) => {
    const frame = frames.find((p) => p.id === id || p.id === "curated-s-" + id);
    if (!frame) throw Error("Missing frame " + id);
    return frame;
  });
}
export const homeFrames = sequence([
  "mel-duo",
  "genesis-closed-eyes",
  "rose-neon-duo",
  "jona-reina-collab",
  "mel-bench",
  "rose-fashion",
  "night-sign",
]);
export const workFrames = sequence([
  "red-stoop",
  "band-live",
  "genesis-gaze",
  "mel-cinematic",
  "rose-pink",
  "genesis-street",
  "band-jacket",
  "rose-neon-solo",
]);
const lead = sequence([
  "mel-duo",
  "genesis-closed-eyes",
  "rose-live-vocal",
  "jona-reina-violin",
  "genesis-street",
  "rose-neon-duo",
  "mel-bench",
  "genesis-gaze",
  "rose-fashion",
]);
export const photos: PortfolioFrame[] = [
  ...lead,
  ...legacy,
  ...selects.filter((p) => !lead.includes(p)),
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
