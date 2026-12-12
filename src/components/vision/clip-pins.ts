/** Where each problem mark sits on the recorded view, in percent of the picture. The camera does not move in the clip, so these stay true. */
export const CLIP_PINS = [
  { category: "flooding", x: 33.8, y: 63 },
  { category: "roads", x: 49.8, y: 40 },
  { category: "education", x: 62, y: 20 },
  { category: "waste", x: 78.5, y: 41 },
] as const;
