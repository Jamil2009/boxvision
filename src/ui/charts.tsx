import { dec } from '../i18n/number';
import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Bucket } from '../core/summary';
import type { HandRole, PunchEvent } from '../core/types';
import { niceScale, ticks, timeStepSec, topRoundedRect } from './chartGeometry';
import { useI18n } from '../i18n/context';
import type { HistoryEntry } from '../core/history';
import { formatClock } from './format';

const HEIGHT = 220;
const MARGIN = { top: 8, right: 8, bottom: 26, left: 32 };
const BAR_MAX = 24;
const GAP = 2;
const RADIUS = 4;
const SURFACE = '#1a1a19';

function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);
  return [ref, width];
}

function YAxis({
  max,
  step,
  innerW,
  y,
  format,
}: {
  max: number;
  step: number;
  innerW: number;
  y: (v: number) => number;
  format: (v: number) => string;
}) {
  return (
    <g>
      {ticks(max, step).map((t) => (
        <g key={t}>
          <line
            x1={MARGIN.left}
            x2={MARGIN.left + innerW}
            y1={y(t)}
            y2={y(t)}
            stroke={t === 0 ? 'var(--axis)' : 'var(--grid)'}
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
          <text className="chart__tick" x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
            {format(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

function Tooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div className="tooltip" style={{ left: x, top: y }} role="presentation">
      {children}
    </div>
  );
}

function ChartLegend() {
  const { t: msg } = useI18n();
  return (
    <div className="legend" style={{ marginTop: 12 }}>
      {(['lead', 'rear'] as const).map((r) => (
        <span key={r} className="legend__item">
          <span className={`swatch swatch--${r}`} aria-hidden="true" />
          {msg.punch.hand(r)}
        </span>
      ))}
    </div>
  );
}

// ── Punch rate: stacked columns per time bucket ────────────────────────────────

export function RateChart({ buckets }: { buckets: readonly Bucket[] }) {
  const { t: msg, locale } = useI18n();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const { max, step } = niceScale(
    Math.max(1, ...buckets.map((b) => b.counts.lead + b.counts.rear)),
  );
  const y = (v: number): number => MARGIN.top + innerH - (v / max) * innerH;
  const band = buckets.length > 0 ? innerW / buckets.length : 0;
  const barW = Math.min(BAR_MAX, band * 0.6);
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 6));
  const hovered = hover === null ? null : buckets[hover];

  return (
    <>
      <ChartLegend />
      <div className="chart" ref={ref}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={msg.charts.rateLabel}
            onPointerLeave={() => {
              setHover(null);
            }}
          >
            <YAxis max={max} step={step} innerW={innerW} y={y} format={String} />
            {buckets.map((b, i) => {
              const cx = MARGIN.left + band * (i + 0.5);
              const x = cx - barW / 2;
              const leadH = (b.counts.lead / max) * innerH;
              const rearH = (b.counts.rear / max) * innerH;
              const base = y(0);
              const dim = hover !== null && hover !== i ? 0.45 : 1;
              return (
                <g key={b.start} opacity={dim} style={{ transition: 'opacity 120ms' }}>
                  {leadH > 0 && (
                    <path
                      d={
                        rearH > 0
                          ? `M${x},${base}V${base - leadH}H${x + barW}V${base}Z`
                          : topRoundedRect(x, base - leadH, barW, leadH, RADIUS)
                      }
                      fill="var(--lead)"
                    />
                  )}
                  {rearH > 0 && (
                    <path
                      d={topRoundedRect(
                        x,
                        base - leadH - (leadH > 0 ? GAP : 0) - rearH,
                        barW,
                        rearH,
                        RADIUS,
                      )}
                      fill="var(--rear)"
                    />
                  )}
                  {i % labelEvery === 0 && (
                    <text className="chart__tick" x={cx} y={HEIGHT - 6} textAnchor="middle">
                      {formatClock(b.start)}
                    </text>
                  )}
                  <rect
                    x={MARGIN.left + band * i}
                    y={MARGIN.top}
                    width={band}
                    height={innerH}
                    fill="transparent"
                    onPointerEnter={() => {
                      setHover(i);
                    }}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {hovered && hover !== null && (
          <Tooltip
            x={MARGIN.left + band * (hover + 0.5)}
            y={y(hovered.counts.lead + hovered.counts.rear) - 4}
          >
            <div className="tooltip__title tabular">
              {formatClock(hovered.start)}–{formatClock(hovered.end)}
            </div>
            {(['lead', 'rear'] as HandRole[]).map((r) => (
              <div key={r} className="tooltip__row">
                <span className={`swatch swatch--${r}`} />
                {msg.punch.role(r)}{' '}
                <strong className="tabular" style={{ marginLeft: 'auto', color: 'var(--text)' }}>
                  {hovered.counts[r]}
                </strong>
              </div>
            ))}
          </Tooltip>
        )}
      </div>
      <details className="data-table-toggle">
        <summary>{msg.charts.asTable}</summary>
        <div className="table-scroll" style={{ marginTop: 8 }}>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{msg.charts.interval}</th>
                <th scope="col">{msg.punch.role('lead')}</th>
                <th scope="col">{msg.punch.role('rear')}</th>
                <th scope="col">{msg.charts.meanSpeed}</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((b) => (
                <tr key={b.start}>
                  <td>
                    {formatClock(b.start)}–{formatClock(b.end)}
                  </td>
                  <td>{b.counts.lead}</td>
                  <td>{b.counts.rear}</td>
                  <td>{b.meanSpeed === null ? '—' : dec(b.meanSpeed, 1, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

// ── Punch speed: one dot per punch over time ──────────────────────────────────

export function SpeedChart({
  punches,
  durationMs,
}: {
  punches: readonly PunchEvent[];
  durationMs: number;
}) {
  const { t: msg, locale } = useI18n();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<PunchEvent | null>(null);
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const { max, step } = niceScale(Math.max(1, ...punches.map((p) => p.peakSpeed)));
  const span = Math.max(1, durationMs);
  const x = (t: number): number => MARGIN.left + (t / span) * innerW;
  const y = (v: number): number => MARGIN.top + innerH - (v / max) * innerH;
  const tStep = timeStepSec(span / 1000);
  const timeTicks = ticks(Math.floor(span / 1000 / tStep) * tStep, tStep);

  const onMove = (e: ReactPointerEvent<SVGSVGElement>): void => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best: PunchEvent | null = null;
    let bestD = 24; // px hit radius, larger than the 4px dot
    for (const p of punches) {
      const d = Math.hypot(x(p.t) - mx, y(p.peakSpeed) - my);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    setHover(best);
  };

  return (
    <>
      <ChartLegend />
      <div className="chart" ref={ref}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={msg.charts.speedLabel}
            onPointerMove={onMove}
            onPointerLeave={() => {
              setHover(null);
            }}
          >
            <YAxis max={max} step={step} innerW={innerW} y={y} format={String} />
            {timeTicks.map((t) => (
              <text
                key={t}
                className="chart__tick"
                x={x(t * 1000)}
                y={HEIGHT - 6}
                textAnchor="middle"
              >
                {formatClock(t * 1000)}
              </text>
            ))}
            {punches.map((p) => (
              <circle
                key={p.id}
                cx={x(p.t)}
                cy={y(p.peakSpeed)}
                r={hover?.id === p.id ? 6 : 4}
                fill={`var(--${p.role})`}
                stroke={SURFACE}
                strokeWidth={2}
                opacity={hover && hover.id !== p.id ? 0.5 : 1}
              />
            ))}
          </svg>
        )}
        {hover && (
          <Tooltip x={x(hover.t)} y={y(hover.peakSpeed) - 6}>
            <div className="tooltip__title">{msg.punch.name(hover.role, hover.kind)}</div>
            <div className="tooltip__row tabular">
              {dec(hover.peakSpeed, 1, locale)} {msg.units.mps} ·{' '}
              {msg.charts.at(formatClock(hover.t))}
            </div>
          </Tooltip>
        )}
      </div>
      <details className="data-table-toggle">
        <summary>{msg.charts.asTable}</summary>
        <table className="table" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th scope="col">{msg.charts.time}</th>
              <th scope="col">{msg.charts.punch}</th>
              <th scope="col">{msg.charts.speed}</th>
            </tr>
          </thead>
          <tbody>
            {punches.map((p) => (
              <tr key={p.id}>
                <td>{formatClock(p.t)}</td>
                <td>{msg.punch.name(p.role, p.kind)}</td>
                <td>{dec(p.peakSpeed, 1, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

// ── Pace across saved rounds: one series, so no legend; the card title names it ──

export function PaceChart({ entries }: { entries: readonly HistoryEntry[] }) {
  const { t: msg, locale } = useI18n();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  // Oldest on the left: the reader follows progress left to right.
  const points = [...entries].slice(0, 40).reverse();
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const { max, step } = niceScale(Math.max(1, ...points.map((e) => e.perMinute)));
  const x = (i: number): number =>
    MARGIN.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number): number => MARGIN.top + innerH - (v / max) * innerH;
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const path = points.map((e, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(e.perMinute)}`).join('');
  const hovered = hover === null ? null : points[hover];

  const onMove = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(i) - mx) < Math.abs(x(best) - mx)) best = i;
    }
    setHover(best);
  };

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={msg.charts.paceLabel}
          onPointerMove={onMove}
          onPointerLeave={() => {
            setHover(null);
          }}
        >
          <YAxis max={max} step={step} innerW={innerW} y={y} format={String} />
          {points.length > 1 && (
            <path
              d={path}
              fill="none"
              stroke="var(--lead)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {points.map((e, i) => (
            <g key={e.id}>
              <circle
                cx={x(i)}
                cy={y(e.perMinute)}
                r={hover === i ? 6 : 4}
                fill="var(--lead)"
                stroke={SURFACE}
                strokeWidth={2}
              />
              {i % labelEvery === 0 && (
                <text className="chart__tick" x={x(i)} y={HEIGHT - 6} textAnchor="middle">
                  {day.format(new Date(e.startedAt))}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
      {hovered && hover !== null && (
        <Tooltip x={x(hover)} y={y(hovered.perMinute) - 6}>
          <div className="tooltip__title">
            {new Date(hovered.startedAt).toLocaleString(locale, {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </div>
          <div className="tooltip__row tabular">
            {Math.round(hovered.perMinute)} {msg.history.perMin} · {msg.punch.count(hovered.total)}
          </div>
        </Tooltip>
      )}
    </div>
  );
}
