import { GLOVE_PATHS, GLOVE_VIEWBOX } from './glove';

/**
 * The round card: one picture with the round's numbers in the BoxVision look, drawn on the
 * phone (canvas) for WeChat, Instagram or a coach. Portrait 1080 × 1350, the size feeds and
 * chats show whole. Nothing is uploaded: the image only leaves when the athlete shares it.
 */
export interface CardData {
  /** "ROUND SUMMARY", or the workout's name. */
  title: string;
  date: string;
  total: string;
  totalLabel: string;
  /** Up to four figures, two per row. */
  stats: readonly { label: string; value: string; unit?: string }[];
  /** One more line, e.g. the favourite combination or the workout's pace change. */
  extra: string | null;
  slogan: string;
  footer: string;
}

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const INK = '#0d0d0d';
const TEXT = '#f0efec';
const GREY = '#9e9d97';
const BRAND = '#d92b2b';
const DISPLAY =
  '"Oswald Variable", Oswald, "Arial Narrow", "PingFang SC", "Microsoft YaHei", sans-serif';
const BODY =
  'system-ui, -apple-system, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif';

/** Shrinks a font until the text fits, so long words in any language never spill. */
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (px: number) => string,
  px: number,
  maxWidth: number,
): void {
  let size = px;
  ctx.font = font(size);
  while (size > 12 && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = font(size);
  }
}

function drawGlove(ctx: CanvasRenderingContext2D, x: number, y: number, height: number): void {
  const scale = height / GLOVE_VIEWBOX.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = TEXT;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of GLOVE_PATHS) ctx.stroke(new Path2D(d));
  ctx.restore();
}

/** The cover's crimson fan, rising from below the big number. */
function drawRays(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  const radius = CARD_HEIGHT;
  const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.75);
  fade.addColorStop(0, 'rgba(217, 43, 43, 0.16)');
  fade.addColorStop(1, 'rgba(217, 43, 43, 0)');
  ctx.fillStyle = fade;
  for (let a = 0; a < 360; a += 12) {
    const r0 = ((180 + a) * Math.PI) / 180;
    const r1 = ((180 + a + 4) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, r0, r1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Draws the card. Waits for the display face first, or the canvas would use a fallback. */
export async function renderCard(data: CardData): Promise<HTMLCanvasElement> {
  try {
    await document.fonts.load(`700 100px ${DISPLAY}`, data.total + data.title + data.slogan);
  } catch {
    // The fallback faces in DISPLAY still draw a readable card.
  }
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const pad = 84;
  const inner = CARD_WIDTH - pad * 2;

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  drawRays(ctx, CARD_WIDTH / 2, 760);

  // Header: the glove and the name, the date on the right.
  drawGlove(ctx, pad, 80, 64);
  ctx.fillStyle = TEXT;
  ctx.textBaseline = 'middle';
  ctx.font = `600 44px ${DISPLAY}`;
  ctx.fillText('BoxVision', pad + 70, 114);
  ctx.fillStyle = GREY;
  ctx.textAlign = 'right';
  fit(ctx, data.date, (px) => `400 ${px}px ${BODY}`, 28, 420);
  ctx.fillText(data.date, CARD_WIDTH - pad, 114);
  ctx.textAlign = 'left';

  // Title.
  ctx.fillStyle = BRAND;
  ctx.textBaseline = 'alphabetic';
  fit(ctx, data.title.toUpperCase(), (px) => `700 ${px}px ${DISPLAY}`, 64, inner);
  ctx.fillText(data.title.toUpperCase(), pad, 260);

  // The number.
  ctx.fillStyle = TEXT;
  fit(ctx, data.total, (px) => `700 ${px}px ${DISPLAY}`, 330, inner);
  ctx.fillText(data.total, pad - 8, 580);
  ctx.fillStyle = GREY;
  fit(ctx, data.totalLabel.toUpperCase(), (px) => `500 ${px}px ${DISPLAY}`, 46, inner);
  ctx.fillText(data.totalLabel.toUpperCase(), pad, 650);

  // Figures, two per row.
  const colW = inner / 2;
  data.stats.slice(0, 4).forEach((s, i) => {
    const x = pad + (i % 2) * colW;
    const y = 760 + Math.floor(i / 2) * 170;
    ctx.fillStyle = GREY;
    fit(ctx, s.label, (px) => `400 ${px}px ${BODY}`, 28, colW - 24);
    ctx.fillText(s.label, x, y);
    ctx.fillStyle = TEXT;
    ctx.font = `700 92px ${DISPLAY}`;
    ctx.fillText(s.value, x, y + 96);
    if (s.unit) {
      const w = ctx.measureText(s.value).width;
      ctx.fillStyle = GREY;
      ctx.font = `500 34px ${DISPLAY}`;
      ctx.fillText(s.unit, x + w + 12, y + 96);
    }
  });

  if (data.extra) {
    ctx.fillStyle = TEXT;
    fit(ctx, data.extra, (px) => `500 ${px}px ${BODY}`, 32, inner);
    ctx.fillText(data.extra, pad, 1130);
  }

  // The slogan on a crimson band, the footer under it.
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, 1180, CARD_WIDTH, 96);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fit(ctx, data.slogan.toUpperCase(), (px) => `700 ${px}px ${DISPLAY}`, 54, CARD_WIDTH - 80);
  ctx.fillText(data.slogan.toUpperCase(), CARD_WIDTH / 2, 1230);
  ctx.fillStyle = GREY;
  fit(ctx, data.footer, (px) => `400 ${px}px ${BODY}`, 24, CARD_WIDTH - 80);
  ctx.fillText(data.footer, CARD_WIDTH / 2, 1312);
  return canvas;
}

export const cardBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
