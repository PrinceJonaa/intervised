export const films = {
  reel: {
    title: "Live & on set",
    action: "Play studio reel",
    duration: "00:15",
    src: "/reel.mp4",
    poster: "/photos/band-live-small.webp",
    description:
      "Live performance footage, portraits and a behind-the-scenes look at the studio’s photography.",
    captions: "/reel.vtt",
  },
  studio: {
    title: "Meet Intervised",
    action: "Watch the studio explainer",
    duration: "00:32",
    src: "/clips/meet-intervised.mp4",
    poster: "/photos/red-stoop-small.webp",
    description:
      "Follow an illustrative release through audio, visuals, web and systems. The film uses Intervised’s archive photographs, an original instrumental score and on-screen text.",
    captions: "/clips/meet-intervised.vtt",
  },
  band: {
    title: "Black Boy Band",
    action: "Watch the Black Boy Band film",
    duration: "00:12",
    src: "/clips/black-boy-band.mp4",
    poster: "/photos/band-stoop-small.webp",
    description:
      "An editorial cut from the Black Boy Band photo sessions. Color, studio details and street portraits introduce BBB.TV.",
    captions: "/clips/black-boy-band.vtt",
  },
} as const;
export type Film = (typeof films)[keyof typeof films];
