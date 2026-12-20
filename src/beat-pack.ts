export type Track = {
  slug: string;
  title: string;
  bpm: number;
  key: string;
  genre?: string;
  mood?: string;
  producer?: string;
  license?: string;
};
export type Pack = {
  slug: string;
  name: string;
  zip: string;
  artwork: string;
  tracks: readonly Track[];
};
export const packs: readonly Pack[] = [
  {
    slug: "step-dad",
    name: "Step Dad",
    zip: "/beats/step-dad-mp3-pack.zip",
    artwork: "/photos/night-sign-small.webp",
    tracks: [
      {
        slug: "december-rain",
        title: "December Rain",
        bpm: 138,
        key: "F minor",
      },
      { slug: "best-dream", title: "Best Dream", bpm: 150, key: "D minor" },
      { slug: "nothing-new", title: "Nothing New", bpm: 134, key: "F minor" },
      {
        slug: "what-ru-doing",
        title: "What R U Doing",
        bpm: 153,
        key: "G minor",
      },
      { slug: "your-house", title: "Your House", bpm: 135, key: "C minor" },
    ],
  },
];
export const beatPack = packs[0];
export const productPath = (pack: Pack) => "/catalog/product/" + pack.slug;
export const facets = [
  "bpm",
  "key",
  "genre",
  "mood",
  "producer",
  "license",
] as const;
export function matches(pack: Pack, track: Track, params: URLSearchParams) {
  const q = params.get("q")?.trim().toLowerCase();
  return (
    (!q ||
      [pack.name, track.title, ...facets.map((f) => track[f])]
        .join(" ")
        .toLowerCase()
        .includes(q)) &&
    facets.every(
      (f) => !params.get(f) || String(track[f] ?? "") === params.get(f),
    )
  );
}
