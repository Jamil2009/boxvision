import { ARM, LM, SKELETON } from '../core/landmarks';
import type { HandRole, ImageLandmark, Side } from '../core/types';

/** Canvas can't read CSS variables cheaply per frame, so the overlay palette lives here. */
export const OVERLAY = {
  lead: '#3987e5',
  rear: '#d95926',
  torso: 'rgba(240, 239, 236, 0.6)',
  ring: '#0d0d0d',
  warning: '#fab219',
  guide: 'rgba(240, 239, 236, 0.28)',
  demoSurface: '#141413',
  demoFloor: '#2c2c2a',
  chipBg: 'rgba(13, 13, 13, 0.82)',
  chipText: '#f0efec',
} as const;

export interface Flash {
  side: Side;
  role: HandRole;
  /** performance.now() when the punch was detected. */
  at: number;
  label: string;
}

export interface SceneInput {
  image: ImageLandmark[] | null;
  roleBySide: Record<Side, HandRole>;
  guardDown: Record<Side, boolean>;
  guardLineRatio: number;
  flashes: readonly Flash[];
  now: number;
  demo: boolean;
  mirror: boolean;
}

const MIN_VIS = 0.5;
const RING_MS = 380;
const LABEL_MS = 900;
const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);

export function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: SceneInput,
): void {
  ctx.clearRect(0, 0, width, height);
  if (input.demo) drawDemoBackdrop(ctx, width, height, input.image);

  const pts = input.image;
  if (!pts) return;
  const px = (p: ImageLandmark): [number, number] => [
    (input.mirror ? 1 - p.x : p.x) * width,
    p.y * height,
  ];
  const visible = (i: number): ImageLandmark | null => {
    const p = pts[i];
    return p && p.visibility >= MIN_VIS ? p : null;
  };

  const stroke = Math.max(2, height * 0.0055);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawEdges = (edges: readonly (readonly [number, number])[], color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = stroke;
    ctx.beginPath();
    for (const [a, b] of edges) {
      const pa = visible(a);
      const pb = visible(b);
      if (!pa || !pb) continue;
      ctx.moveTo(...px(pa));
      ctx.lineTo(...px(pb));
    }
    ctx.stroke();
  };

  drawGuardLine(ctx, width, height, input, stroke);
  drawEdges(SKELETON.torso, OVERLAY.torso);
  // On camera footage the real head is visible; the synthetic figure needs one drawn.
  if (input.demo) drawDemoHead(ctx, pts, px, stroke);
  drawEdges(SKELETON.left, OVERLAY[input.roleBySide.left]);
  drawEdges(SKELETON.right, OVERLAY[input.roleBySide.right]);

  // Joints: filled dot with a 2px ring in the backdrop colour so it reads over the lines.
  const dot = (p: ImageLandmark, r: number, fill: string): void => {
    const [x, y] = px(p);
    ctx.beginPath();
    ctx.arc(x, y, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = OVERLAY.ring;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  for (const side of ['left', 'right'] as const) {
    const color = OVERLAY[input.roleBySide[side]];
    const { shoulder, elbow, wrist } = ARM[side];
    for (const i of [shoulder, elbow]) {
      const p = visible(i);
      if (p) dot(p, stroke * 0.9, color);
    }
    const w = visible(wrist);
    if (w) dot(w, stroke * 1.5, input.guardDown[side] ? OVERLAY.warning : color);
  }

  drawFlashes(ctx, input, px, visible, stroke);
}

function drawDemoHead(
  ctx: CanvasRenderingContext2D,
  pts: ImageLandmark[],
  px: (p: ImageLandmark) => [number, number],
  stroke: number,
): void {
  const nose = pts[LM.nose];
  const sL = pts[LM.leftShoulder];
  const sR = pts[LM.rightShoulder];
  if (!nose || !sL || !sR) return;
  const [nx, ny] = px(nose);
  const [lx, ly] = px(sL);
  const [rx, ry] = px(sR);
  const r = Math.max(stroke * 3, Math.abs(ly - ny) * 0.42);
  const neckX = (lx + rx) / 2;
  const neckY = (ly + ry) / 2;
  ctx.strokeStyle = OVERLAY.torso;
  ctx.lineWidth = stroke;
  ctx.beginPath();
  ctx.moveTo(neckX, neckY);
  ctx.lineTo(nx, ny + r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(nx, ny, r, 0, Math.PI * 2);
  ctx.fillStyle = OVERLAY.demoSurface;
  ctx.fill();
  ctx.stroke();
}

function drawGuardLine(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: SceneInput,
  stroke: number,
): void {
  const pts = input.image;
  if (!pts) return;
  const mL = pts[LM.mouthLeft];
  const mR = pts[LM.mouthRight];
  const sL = pts[LM.leftShoulder];
  const sR = pts[LM.rightShoulder];
  if (!mL || !mR || !sL || !sR || Math.min(mL.visibility, mR.visibility) < MIN_VIS) return;
  const mouthY = (mL.y + mR.y) / 2;
  const shoulderY = (sL.y + sR.y) / 2;
  const y = (mouthY + input.guardLineRatio * (shoulderY - mouthY)) * height;
  const cx = ((sL.x + sR.x) / 2) * width;
  const half = Math.abs(sL.x - sR.x) * width * 0.9;
  const x = input.mirror ? width - cx : cx;
  const down = input.guardDown.left || input.guardDown.right;
  ctx.strokeStyle = down ? OVERLAY.warning : OVERLAY.guide;
  ctx.lineWidth = Math.max(1, stroke * 0.4);
  ctx.beginPath();
  ctx.moveTo(x - half, y);
  ctx.lineTo(x + half, y);
  ctx.stroke();
}

function drawFlashes(
  ctx: CanvasRenderingContext2D,
  input: SceneInput,
  px: (p: ImageLandmark) => [number, number],
  visible: (i: number) => ImageLandmark | null,
  stroke: number,
): void {
  for (const f of input.flashes) {
    const age = Math.max(0, input.now - f.at);
    const w = visible(ARM[f.side].wrist);
    if (!w || age > LABEL_MS) continue;
    const [x, y] = px(w);
    const color = OVERLAY[f.role];

    if (age < RING_MS) {
      const k = easeOut(age / RING_MS);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = color;
      ctx.lineWidth = stroke * 0.8;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0, stroke * (2 + 6 * k)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Speed chip above the wrist; fades during its last 250 ms.
    const fade = Math.min(1, (LABEL_MS - age) / 250);
    const fontPx = Math.max(12, stroke * 4.2);
    ctx.font = `600 ${fontPx}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    const tw = ctx.measureText(f.label).width;
    const padX = fontPx * 0.55;
    const h = fontPx * 1.7;
    const bx = x - tw / 2 - padX;
    const by = y - stroke * 6 - h;
    ctx.globalAlpha = fade;
    ctx.fillStyle = OVERLAY.chipBg;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + padX * 2, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(bx + padX * 0.9, by + h / 2, fontPx * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OVERLAY.chipText;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(f.label, bx + padX * 1.45, by + h / 2 + 1);
    ctx.globalAlpha = 1;
  }
}

function drawDemoBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  image: ImageLandmark[] | null,
): void {
  ctx.fillStyle = OVERLAY.demoSurface;
  ctx.fillRect(0, 0, width, height);
  const ankle = image?.[LM.leftAnkle];
  const floorY = (ankle ? ankle.y + 0.02 : 0.95) * height;
  ctx.strokeStyle = OVERLAY.demoFloor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();
}
