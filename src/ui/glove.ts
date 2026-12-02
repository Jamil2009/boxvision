/**
 * The BoxVision glove (public/logo-glove.svg) as path data in a 56×74 box, shared by the
 * header mark and the share card, so every rendering of the logo is the same drawing.
 */
export const GLOVE_VIEWBOX = { width: 56, height: 74 } as const;

export const GLOVE_PATHS: readonly string[] = [
  'M8.2 49.6 C5.6 41 3.6 31 2.6 22.5 C1.6 13 5.2 6.4 13 3.6 C19 1.6 27.5 1.4 34 2.6 C40.6 3.9 44.6 8 44.8 13.6 L44.8 16',
  'M44.8 16 C49.4 15.4 53 19.4 53.4 25.6 C53.8 32.2 50.6 38.6 38.6 49.6',
  'M38.2 11.4 C39.6 14.8 39.6 18.6 39.4 22 C39.2 26.6 40.4 30 42.6 32.2',
  'M7 17.4 C9.6 18.2 10.6 21 12 23.4 C14.6 27.6 19.6 29.6 25.2 29.4 C31.8 29.2 36.4 26.6 38.2 22.6',
  'M6.2 23.4 C7.6 23 9 23 10.2 23.4',
  'M35.6 36.4 C35.6 32.8 37.4 30 39.6 28.8',
  'M8.2 49.6 C14 50.6 19.6 50.6 22.4 50.2 M27 50.2 C31 50 35 49.8 38.6 49.6',
  'M8.2 49.6 L8.2 68 C8.2 69.4 9.2 70.2 10.8 70.4 C14.6 71 18 71.4 21.4 71.4 C23 71.4 24.2 70.6 24.8 69.6 C25.4 70.6 26.6 71.4 28.2 71.4 C31.6 71.4 35 71 38.8 70.4 C40.4 70.2 41.4 69.4 41.4 68 L41.4 49.2',
  'M22.4 50.2 C20.8 46.4 20.6 42.6 22.2 40.2 C23.6 38 26 38 27.4 40.2 C29 42.6 28.8 46.4 27 50.2',
  'M24.8 51 L24.8 69',
  'M20.2 54.6 L24.8 57.4 L29.4 54.6 M20.2 59.6 L24.8 62.4 L29.4 59.6 M20.2 64.6 L24.8 66.8 L29.4 64.6',
];

/** The two small creases: dropped below ~32 px, where they would only blur. */
export const GLOVE_DETAIL = new Set([4, 5]);
