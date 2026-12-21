export const films = {
  afterDark: {
    title: "After Dark",
    action: "Play After Dark",
    duration: "00:12",
    src: "/clips/after-dark.mp4",
    poster: "/photos/curated-s-mel-direct-gaze-small.webp",
    description:
      "Eight stills from Mel, Genesis and The Rose, set to Nothing New from Step Dad.",
    captions: "/clips/after-dark.vtt",
  },
  reel: {
    title: "In the Room",
    action: "Play studio reel",
    duration: "00:16",
    src: "/reel.mp4",
    poster: "/photos/band-live-small.webp",
    description:
      "Performance, recording and portrait photography from the studio archive, set to “Nothing New” from the Step Dad beat pack.",
    captions: "/reel.vtt",
  },
  studio: {
    title: "The World Around It",
    action: "Watch the studio explainer",
    duration: "00:24",
    src: "/clips/meet-intervised.mp4",
    poster: "/photos/red-stoop-small.webp",
    description:
      "Follow one Black Boy Band portrait from the camera original to the finished edit and the band’s music page. Set to “December Rain” from the Step Dad beat pack.",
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
