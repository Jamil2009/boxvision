import type { CoachNote } from '../core/coachNotes';
import { useI18n } from '../i18n/context';
import { dec } from '../i18n/number';
import { formatClock } from './format';
import { Icon, type IconName } from './Icon';

const TONE_ICON: Record<CoachNote['tone'], IconName> = {
  fix: 'alert',
  tip: 'target',
  good: 'check',
};

const pct = (x: number): number => Math.round(Math.abs(x) * 100);

/** The coach's notes on the round: each with its numbers and one drill to do next. */
export function CoachNotesCard({ notes }: { notes: readonly CoachNote[] }) {
  const { t, locale } = useI18n();
  const c = t.coachNotes;
  if (notes.length === 0) return null;

  const words = (n: CoachNote): { title: string; body: string; drill: string } => {
    switch (n.id) {
      case 'guardDrops':
        return {
          ...c.guardDrops,
          body: c.guardDrops.body(n.count, t.punch.hand(n.hand).toLowerCase()),
        };
      case 'guardSolid':
        return { ...c.guardSolid, body: c.guardSolid.body(n.minutes) };
      case 'handsOut':
        return {
          ...c.handsOut,
          body: c.handsOut.body(pct(n.share), dec(n.medianMs / 1000, 2, locale)),
        };
      case 'leadOnly':
        return { ...c.leadOnly, body: c.leadOnly.body(pct(n.share)) };
      case 'rearHeavy':
        return { ...c.rearHeavy, body: c.rearHeavy.body(pct(n.share)) };
      case 'straightsOnly':
        return { ...c.straightsOnly, body: c.straightsOnly.body(pct(n.share)) };
      case 'singles':
        return { ...c.singles, body: c.singles.body(pct(n.share)) };
      case 'combosGood':
        return { ...c.combosGood, body: c.combosGood.body(n.longest, n.code) };
      case 'paceFade':
        return { ...c.paceFade, body: c.paceFade.body(pct(n.drop)) };
      case 'speedFade':
        return { ...c.speedFade, body: c.speedFade.body(pct(n.drop)) };
      case 'workoutFade':
        return { ...c.workoutFade, body: c.workoutFade.body(pct(n.drop)) };
      case 'idleGap':
        return { ...c.idleGap, body: c.idleGap.body(n.seconds, formatClock(n.atMs)) };
      case 'paceUp':
        return { ...c.paceUp, body: c.paceUp.body(pct(n.change)) };
      case 'paceDown':
        return { ...c.paceDown, body: c.paceDown.body(pct(n.change)) };
      case 'drillLow':
        return { ...c.drillLow, body: c.drillLow.body(pct(n.accuracy)) };
      case 'reactionSlow':
        return { ...c.reactionSlow, body: c.reactionSlow.body(dec(n.ms / 1000, 2, locale)) };
      case 'drillGood':
        return { ...c.drillGood, body: c.drillGood.body(pct(n.accuracy)) };
      case 'speedRecord':
        return { ...c.speedRecord, body: c.speedRecord.body(dec(n.speed, 1, locale)) };
      case 'tooShort':
        return c.tooShort;
    }
  };

  return (
    <section className="card coach-notes" aria-labelledby="coach-notes-title">
      <h2 id="coach-notes-title" className="card__title">
        {c.title}
      </h2>
      <p className="card__subtitle">{c.subtitle}</p>
      <ul className="coach-notes__list">
        {notes.map((n) => {
          const w = words(n);
          return (
            <li key={n.id} className={`coach-note coach-note--${n.tone}`}>
              <span className="coach-note__icon" aria-hidden="true">
                <Icon name={TONE_ICON[n.tone]} size={18} />
              </span>
              <div className="coach-note__text">
                <p className="coach-note__head">
                  <span className="coach-note__tone">{c[n.tone]}</span>
                  <strong>{w.title}</strong>
                </p>
                <p className="coach-note__body">{w.body}</p>
                <p className="coach-note__drill">
                  <span>{c.drill}:</span> {w.drill}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
