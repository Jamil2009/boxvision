/** Minimal stroke icon set (24×24 grid, 1.75 stroke), drawn for this app. */
const PATHS = {
  camera: (
    <>
      <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.6l1.4-2h7l1.4 2h1.6A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
    </>
  ),
  play: (
    <path d="M7 4.8v14.4a.8.8 0 0 0 1.2.7l11.5-7.2a.8.8 0 0 0 0-1.4L8.2 4.1a.8.8 0 0 0-1.2.7z" />
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  alert: (
    <>
      <path d="M10.3 4.2 2.6 17.6A2 2 0 0 0 4.3 20.6h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" />
      <path d="M12 9.5v4.5" />
      <path d="M12 17.2h.01" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4 18.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-.5" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4.5V11h-6.5" />
    </>
  ),
  close: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  trash: (
    <>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" />
      <path d="M6.5 7l.9 11.2A2 2 0 0 0 9.4 20h5.2a2 2 0 0 0 2-1.8L17.5 7" />
    </>
  ),
  history: (
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4.5V9h4.5" />
      <path d="M12 8v4.2l2.8 1.8" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </>
  ),
  arrowDown: (
    <>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </>
  ),
  arrowUp: (
    <>
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </>
  ),
  pause: (
    <>
      <rect x="6.5" y="5" width="3.5" height="14" rx="1" />
      <rect x="14" y="5" width="3.5" height="14" rx="1" />
    </>
  ),
  frameBack: (
    <>
      <path d="M6.5 5v14" />
      <path d="M18 5.8v12.4a.6.6 0 0 1-.9.5L9.6 12.5a.6.6 0 0 1 0-1l7.5-6.2a.6.6 0 0 1 .9.5z" />
    </>
  ),
  frameForward: (
    <>
      <path d="M17.5 5v14" />
      <path d="M6 5.8v12.4a.6.6 0 0 0 .9.5l7.5-6.2a.6.6 0 0 0 0-1L6.9 5.3a.6.6 0 0 0-.9.5z" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.1V5a1.5 1.5 0 0 1 1.5-1.5h7.1a1.5 1.5 0 0 1 1 .4l7.4 7.4a1.5 1.5 0 0 1 0 2.1l-7.1 7.1a1.5 1.5 0 0 1-2.1 0l-7.4-7.4a1.5 1.5 0 0 1-.4-1z" />
      <circle cx="8.5" cy="8.5" r="1.3" />
    </>
  ),
  undo: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

/** Brand mark: a fist's path to impact — a dot and its trailing arc. */
/**
 * The BoxVision glove (public/logo-glove.svg), drawn in the current text colour so it sits on
 * the dark header. The fine creases are dropped below ~32 px, where they would blur.
 */
export function BrandMark({ size = 26 }: { size?: number }) {
  const detailed = size >= 32;
  return (
    <svg
      width={(size * 56) / 74}
      height={size}
      viewBox="0 0 56 74"
      fill="none"
      stroke="currentColor"
      strokeWidth={detailed ? 2.8 : 3.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8.2 49.6 C5.6 41 3.6 31 2.6 22.5 C1.6 13 5.2 6.4 13 3.6 C19 1.6 27.5 1.4 34 2.6 C40.6 3.9 44.6 8 44.8 13.6 L44.8 16" />
      <path d="M44.8 16 C49.4 15.4 53 19.4 53.4 25.6 C53.8 32.2 50.6 38.6 38.6 49.6" />
      <path d="M38.2 11.4 C39.6 14.8 39.6 18.6 39.4 22 C39.2 26.6 40.4 30 42.6 32.2" />
      <path d="M7 17.4 C9.6 18.2 10.6 21 12 23.4 C14.6 27.6 19.6 29.6 25.2 29.4 C31.8 29.2 36.4 26.6 38.2 22.6" />
      {detailed && <path d="M6.2 23.4 C7.6 23 9 23 10.2 23.4" />}
      {detailed && <path d="M35.6 36.4 C35.6 32.8 37.4 30 39.6 28.8" />}
      <path d="M8.2 49.6 C14 50.6 19.6 50.6 22.4 50.2 M27 50.2 C31 50 35 49.8 38.6 49.6" />
      <path d="M8.2 49.6 L8.2 68 C8.2 69.4 9.2 70.2 10.8 70.4 C14.6 71 18 71.4 21.4 71.4 C23 71.4 24.2 70.6 24.8 69.6 C25.4 70.6 26.6 71.4 28.2 71.4 C31.6 71.4 35 71 38.8 70.4 C40.4 70.2 41.4 69.4 41.4 68 L41.4 49.2" />
      <path d="M22.4 50.2 C20.8 46.4 20.6 42.6 22.2 40.2 C23.6 38 26 38 27.4 40.2 C29 42.6 28.8 46.4 27 50.2" />
      <path d="M24.8 51 L24.8 69" />
      <path d="M20.2 54.6 L24.8 57.4 L29.4 54.6 M20.2 59.6 L24.8 62.4 L29.4 59.6 M20.2 64.6 L24.8 66.8 L29.4 64.6" />
    </svg>
  );
}
