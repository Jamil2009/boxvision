/**
 * The course on screen: the six levels with their lessons, one lesson's page (demo, how to do
 * it, the task and what passes it) and the result card shown in the report after a lesson.
 */
import {
  LESSONS,
  LEVEL_COUNT,
  lessonById,
  lessonsOfLevel,
  lessonState,
  nextLesson,
  passedCount,
  type CourseProgress,
  type Goal,
  type GoalCheck,
  type LessonId,
  type LessonResult,
} from '../core/course';
import { useI18n } from '../i18n/context';
import { dec } from '../i18n/number';
import type { Messages } from '../i18n/en';
import { Icon } from './Icon';
import { MoveDemo } from './MoveDemo';
import { useFocusOnMount } from './useFocusOnMount';

/** "jab, cross" for punch numbers. */
const punchNames = (t: Messages, numbers: readonly number[]): string =>
  numbers.map((n) => t.course.numbers[n - 1] ?? String(n)).join(', ');

/** What a goal asks for, in words. */
function goalText(goal: Goal, t: Messages, locale: string): string {
  const g = t.course.goal;
  switch (goal.kind) {
    case 'punches':
      return g.punches(goal.count, goal.numbers ? punchNames(t, goal.numbers) : null);
    case 'share':
      return g.share(Math.round(goal.share * 100), punchNames(t, goal.numbers));
    case 'guard':
      return g.guard(dec(goal.perMin, goal.perMin % 1 ? 1 : 0, locale));
    case 'return':
      return g.return(goal.maxMs);
    case 'speed':
      return g.speed(dec(goal.min, 1, locale));
    case 'drill':
      return g.drill(Math.round(goal.accuracy * 100));
    case 'combos':
      return g.combos(goal.count);
    case 'pace':
      return g.pace(goal.perMin);
  }
}

/** What was measured for a goal, in the goal's unit. */
function valueText(c: GoalCheck, t: Messages, locale: string): string {
  const v = c.value;
  if (v === null) return t.course.result.notMeasured;
  switch (c.goal.kind) {
    case 'share':
    case 'drill':
      return `${Math.round(v * 100)}%`;
    case 'guard':
    case 'pace':
      return `${dec(v, 1, locale)} / ${t.units.minShort}`;
    case 'speed':
      return `${dec(v, 1, locale)} ${t.units.mps}`;
    case 'return':
      return `${Math.round(v)} ms`;
    default:
      return String(Math.round(v));
  }
}

const lengthText = (sec: number, locale: string): string => dec(sec / 60, sec % 60 ? 1 : 0, locale);

interface CourseProps {
  progress: CourseProgress;
  /** The lesson page open, or null for the list of levels. */
  open: LessonId | null;
  onOpen: (id: LessonId | null) => void;
  onStart: (id: LessonId) => void;
  onSkip: (id: LessonId) => void;
}

export function Course({ progress, open, onOpen, onStart, onSkip }: CourseProps) {
  return open ? (
    <LessonPage
      key={open}
      id={open}
      progress={progress}
      onBack={() => {
        onOpen(null);
      }}
      onStart={onStart}
      onSkip={onSkip}
    />
  ) : (
    <CourseMap progress={progress} onOpen={onOpen} />
  );
}

function CourseMap({
  progress,
  onOpen,
}: {
  progress: CourseProgress;
  onOpen: (id: LessonId) => void;
}) {
  const { t } = useI18n();
  const c = t.course;
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const next = nextLesson(progress);
  const passed = passedCount(progress);
  return (
    <article className="report course" aria-labelledby="course-title">
      <header className="report__head">
        <div>
          <h1 id="course-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {c.title}
          </h1>
          <p className="report__meta">{c.subtitle}</p>
        </div>
      </header>

      <section className="card course-next">
        <div className="course-next__meter" aria-hidden="true">
          <span style={{ width: `${(passed / LESSONS.length) * 100}%` }} />
        </div>
        <p className="course-next__progress">{c.progress(passed, LESSONS.length)}</p>
        {next ? (
          <div className="course-next__row">
            <div>
              <span className="course-next__kicker">{c.nextUp}</span>
              <span className="course-next__title">
                {c.level(next.level)}: {c.lessons[next.id].title}
              </span>
            </div>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onOpen(next.id);
              }}
            >
              <Icon name="play" size={18} />
              {c.continue}
            </button>
          </div>
        ) : (
          <div>
            <span className="course-next__title">{c.complete}</span>
            <p className="panel__hint">{c.completeText}</p>
          </div>
        )}
      </section>

      <ol className="course-levels">
        {Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1).map((level) => {
          const lessons = lessonsOfLevel(level);
          const allDone = lessons.every((l) => lessonState(progress, l.id) === 'passed');
          return (
            <li key={level} className={`card course-level${allDone ? ' course-level--done' : ''}`}>
              <div className="course-level__head">
                <span className="course-level__num">{level}</span>
                <div>
                  <span className="course-level__kicker">{c.level(level)}</span>
                  <h2 className="course-level__title">{c.levels[level - 1]}</h2>
                </div>
              </div>
              <ul className="course-lessons">
                {lessons.map((l) => {
                  const state = lessonState(progress, l.id);
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        className={`course-lesson course-lesson--${state}`}
                        disabled={state === 'locked'}
                        onClick={() => {
                          onOpen(l.id);
                        }}
                      >
                        <span className="course-lesson__icon" aria-hidden="true">
                          {state === 'passed' ? (
                            <Icon name="check" size={16} />
                          ) : state === 'locked' ? (
                            <Icon name="lock" size={14} />
                          ) : state === 'skipped' ? (
                            '–'
                          ) : (
                            <Icon name="play" size={14} />
                          )}
                        </span>
                        <span className="course-lesson__title">{c.lessons[l.id].title}</span>
                        <span className="course-lesson__state">{c.state[state]}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

function LessonPage({
  id,
  progress,
  onBack,
  onStart,
  onSkip,
}: {
  id: LessonId;
  progress: CourseProgress;
  onBack: () => void;
  onStart: (id: LessonId) => void;
  onSkip: (id: LessonId) => void;
}) {
  const { t, locale } = useI18n();
  const c = t.course;
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const lesson = lessonById(id);
  const text = c.lessons[id];
  const siblings = lessonsOfLevel(lesson.level);
  const state = lessonState(progress, id);
  const attempts = progress[id]?.attempts ?? 0;

  return (
    <article className="report lesson" aria-labelledby="lesson-title">
      <header className="report__head">
        <div>
          <p className="report__meta">
            {c.lessonOf(lesson.level, siblings.findIndex((l) => l.id === id) + 1, siblings.length)}{' '}
            · {c.levels[lesson.level - 1]}
          </p>
          <h1 id="lesson-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {text.title}
          </h1>
        </div>
        <div className="report__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onBack}>
            {c.back}
          </button>
        </div>
      </header>

      <div className="lesson-grid">
        <section className="card lesson-demo">
          <MoveDemo sequence={lesson.demo} />
        </section>

        <div className="lesson-side">
          <section className="card">
            <h2 className="lesson__kicker">{c.how}</h2>
            <ul className="lesson-points">
              {text.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>

          <section className="card lesson-task">
            <h2 className="lesson__kicker">{c.task}</h2>
            <p className="lesson-task__text">{text.task}</p>
            {lesson.calls && <p className="panel__hint">{c.withCoach}</p>}
            <h3 className="lesson__kicker">{c.goalsTitle}</h3>
            <ul className="lesson-goals">
              {lesson.goals.map((g, i) => (
                <li key={i}>
                  <Icon name="target" size={14} />
                  {goalText(g, t, locale)}
                </li>
              ))}
            </ul>
            <div className="lesson-task__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  onStart(id);
                }}
              >
                <Icon name="camera" size={18} />
                {c.start}
              </button>
              <span className="panel__hint">
                {c.length(lengthText(lesson.lengthSec, locale))}
                {attempts > 0 && ` · ${c.attempts(attempts)}`}
                {state === 'passed' && ` · ${c.state.passed}`}
              </span>
            </div>
            {state === 'open' && (
              <button
                type="button"
                className="lesson-skip"
                onClick={() => {
                  if (window.confirm(c.skipConfirm)) onSkip(id);
                }}
              >
                {c.skip}
              </button>
            )}
          </section>
        </div>
      </div>
    </article>
  );
}

/** What the report shows after a lesson. */
export interface LessonOutcome {
  result: LessonResult;
  saved: boolean;
}

export function LessonResultCard({
  outcome,
  hasNext,
  onNext,
  onRetry,
  onCourse,
}: {
  outcome: LessonOutcome;
  hasNext: boolean;
  onNext: () => void;
  onRetry: () => void;
  onCourse: () => void;
}) {
  const { t, locale } = useI18n();
  const r = t.course.result;
  const { result, saved } = outcome;
  const passed = result.passed;
  return (
    <section
      className={`card lesson-result lesson-result--${passed ? 'passed' : 'failed'}`}
      aria-labelledby="lesson-result-title"
    >
      <div className="lesson-result__head">
        <span className="lesson-result__badge" aria-hidden="true">
          <Icon name={passed ? 'check' : 'refresh'} size={22} />
        </span>
        <div>
          <span className="lesson__kicker">{t.course.lessons[result.lessonId].title}</span>
          <h2 id="lesson-result-title" className="lesson-result__title">
            {passed ? r.passed : r.failed}
          </h2>
        </div>
      </div>
      {result.incomplete ? (
        <p className="panel__hint">{r.incomplete}</p>
      ) : (
        <ul className="lesson-checks">
          {result.checks.map((c, i) => (
            <li key={i} className={`lesson-check lesson-check--${c.ok ? 'ok' : 'no'}`}>
              <Icon name={c.ok ? 'check' : 'close'} size={16} />
              <span className="lesson-check__goal">{goalText(c.goal, t, locale)}</span>
              <span className="lesson-check__value">
                {r.you}: {valueText(c, t, locale)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!saved && <p className="panel__hint">{r.demo}</p>}
      <div className="lesson-result__actions">
        {passed && hasNext && (
          <button type="button" className="btn btn--primary btn--sm" onClick={onNext}>
            <Icon name="play" size={16} />
            {r.next}
          </button>
        )}
        <button
          type="button"
          className={`btn btn--${passed && hasNext ? 'secondary' : 'primary'} btn--sm`}
          onClick={onRetry}
        >
          <Icon name="refresh" size={16} />
          {r.retry}
        </button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onCourse}>
          {r.toCourse}
        </button>
      </div>
    </section>
  );
}
