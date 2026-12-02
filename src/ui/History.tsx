import { useFocusOnMount } from './useFocusOnMount';
import { useState } from 'react';
import type { HistoryEntry } from '../core/history';
import { personalBests, weekSummary } from '../core/history';
import { useI18n } from '../i18n/context';
import { BackupCard } from './BackupCard';
import { PaceChart } from './charts';
import { StatTile } from './controls';
import { formatClock, formatSpeed } from './format';
import { Icon } from './Icon';
import { ComboCode } from './Report';

/** Rounds shown at first and added per "show more". */
const PAGE = 50;

interface HistoryProps {
  entries: readonly HistoryEntry[];
  onDelete: (id: string) => void;
  onClear: () => void;
  onBack: () => void;
  onImported: (entries: HistoryEntry[]) => void;
}

export function History({ entries, onDelete, onClear, onBack, onImported }: HistoryProps) {
  // A year of training is ~1000 rounds: rendering them all at once took 2 s. Newest first, in pages.
  const [shown, setShown] = useState(PAGE);
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const { t, locale } = useI18n();
  const h = t.history;
  const bests = personalBests(entries);
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const hasCoach = entries.some((e) => e.drill);
  const week = weekSummary(entries, new Date());
  const vsWeek =
    week.vsLastWeek === null
      ? undefined
      : h.vsLastWeek(Math.round(Math.abs(week.vsLastWeek) * 100), week.vsLastWeek >= 0);

  return (
    <article className="report" aria-labelledby="history-title">
      <header className="report__head">
        <div>
          <h1 id="history-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {h.title}
          </h1>
          <p className="report__meta">{h.subtitle}</p>
        </div>
        <div className="report__actions">
          {entries.length > 0 && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                if (window.confirm(h.confirmClear)) onClear();
              }}
            >
              <Icon name="trash" size={16} />
              {h.clear}
            </button>
          )}
          <button type="button" className="btn btn--primary btn--sm" onClick={onBack}>
            <Icon name="target" size={16} />
            {t.app.train}
          </button>
        </div>
      </header>

      {entries.length === 0 ? (
        <section className="card history-empty">
          <Icon name="history" size={28} />
          <p>{h.empty}</p>
        </section>
      ) : (
        <>
          <section className="card">
            <h2 className="card__title">{h.weekTitle}</h2>
            <div className="tiles tiles--4" style={{ marginTop: 12 }}>
              <StatTile label={h.weekRounds} value={week.rounds} />
              <StatTile
                label={h.weekPunches}
                value={week.punches.toLocaleString(locale)}
                note={vsWeek}
              />
              <StatTile
                label={h.weekMinutes}
                value={week.minutes === 0 && week.rounds > 0 ? '<1' : week.minutes}
                unit={t.units.minShort}
              />
              <StatTile
                label={h.streak}
                value={week.streakDays}
                unit={h.days(week.streakDays)}
                note={week.streakDays > 0 ? h.streakNote : h.streakStart}
              />
            </div>
          </section>

          <section className="card">
            <h2 className="card__title">{h.allTime}</h2>
            <div className="tiles tiles--4" style={{ marginTop: 12 }}>
              <StatTile label={h.sessions} value={bests.rounds} />
              <StatTile label={h.totalPunches} value={bests.totalPunches.toLocaleString(locale)} />
              <StatTile
                label={h.bestPace}
                value={bests.bestPace ? Math.round(bests.bestPace.perMinute) : '—'}
                unit={h.perMin}
                note={
                  bests.bestPace ? dateFmt.format(new Date(bests.bestPace.startedAt)) : undefined
                }
              />
              <StatTile
                label={h.fastest}
                value={formatSpeed(bests.fastest?.peakSpeed ?? null, locale)}
                unit={t.units.mps}
                note={bests.fastest ? dateFmt.format(new Date(bests.fastest.startedAt)) : undefined}
              />
            </div>
          </section>

          {entries.length >= 2 && (
            <section className="card">
              <h2 className="card__title">{h.paceTitle}</h2>
              <p className="card__subtitle">{h.paceSubtitle}</p>
              <PaceChart entries={entries} />
            </section>
          )}

          <section className="card card--flush">
            <div className="table-scroll">
              <table className="table history-table">
                <thead>
                  <tr>
                    <th scope="col">{h.date}</th>
                    <th scope="col">{h.duration}</th>
                    <th scope="col">{h.punches}</th>
                    <th scope="col">{h.pace}</th>
                    <th scope="col">{h.peak}</th>
                    <th scope="col">{h.drops}</th>
                    <th scope="col">{t.report.combosTitle}</th>
                    {hasCoach && <th scope="col">{h.coach}</th>}
                    <th scope="col">
                      <span className="visually-hidden">{h.remove}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.slice(0, shown).map((e) => {
                    const date = dateFmt.format(new Date(e.startedAt));
                    const isBest = e.id === bests.bestPace?.id || e.id === bests.fastest?.id;
                    return (
                      <tr key={e.id}>
                        <td>
                          <span className="history-date">
                            {date}
                            {isBest && (
                              <span className="badge" title={h.record}>
                                {h.record}
                              </span>
                            )}
                          </span>
                          <span className="muted history-source">
                            {e.source === 'camera' ? t.source.cameraLong : t.source.fileLong}
                          </span>
                        </td>
                        <td>{formatClock(e.durationMs)}</td>
                        <td>{e.total}</td>
                        <td>{Math.round(e.perMinute)}</td>
                        <td>{formatSpeed(e.peakSpeed, locale)}</td>
                        <td>{e.guardDrops}</td>
                        <td>{e.topCombo ? <ComboCode code={e.topCombo} /> : '—'}</td>
                        {hasCoach && (
                          <td>{e.drill ? `${Math.round(e.drill.accuracy * 100)}%` : '—'}</td>
                        )}
                        <td>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={h.removeLabel(date)}
                            title={h.remove}
                            onClick={() => {
                              onDelete(e.id);
                            }}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {entries.length > shown && (
              <div className="history-more">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => {
                    setShown((n) => n + PAGE);
                  }}
                >
                  {h.showMore(Math.min(PAGE, entries.length - shown), entries.length - shown)}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      <BackupCard entries={entries} onImported={onImported} />
    </article>
  );
}
