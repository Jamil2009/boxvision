import {
  programFor,
  RETEST_DAYS,
  retestDue,
  weakestSkill,
  type Assessment,
} from '../core/assessment';
import {
  LESSONS,
  nextLesson,
  passedCount,
  type CourseProgress,
  type LessonId,
} from '../core/course';
import { weekSummary, type HistoryEntry } from '../core/history';
import { PROGRAMS } from '../core/programs';
import { useI18n } from '../i18n/context';
import { StatTile } from './controls';
import { Icon } from './Icon';
import { LevelBadge, SkillBars } from './skills';
import { useFocusOnMount } from './useFocusOnMount';

interface TodayProps {
  /** Test results, newest first. */
  assessments: readonly Assessment[];
  history: readonly HistoryEntry[];
  onTakeTest: () => void;
  /** Starts the program that trains the weakest skill. */
  onStartProgram: (id: keyof typeof PROGRAMS) => void;
  onFreeTraining: () => void;
  course: CourseProgress;
  onOpenLesson: (id: LessonId) => void;
}

/** The next lesson of the course, with how far along the course is. */
function CourseCard({
  course,
  onOpenLesson,
}: {
  course: CourseProgress;
  onOpenLesson: (id: LessonId) => void;
}) {
  const { t } = useI18n();
  const c = t.course;
  const next = nextLesson(course);
  const passed = passedCount(course);
  return (
    <section className="card today-course" aria-labelledby="today-course-title">
      <div>
        <h2 id="today-course-title" className="today-focus__kicker">
          {c.todayTitle} · {c.progress(passed, LESSONS.length)}
        </h2>
        <p className="today-course__next">
          {next ? c.todayNext(next.level, c.lessons[next.id].title) : c.complete}
        </p>
      </div>
      {next && (
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            onOpenLesson(next.id);
          }}
        >
          <Icon name="course" size={18} />
          {c.continue}
        </button>
      )}
    </section>
  );
}

/**
 * The first screen inside the app: where the athlete stands and what to do today. Before the
 * first test it is one thing only, the test; after it, the level, the weakest skill with its
 * drill and workout, and when to test again.
 */
export function Today({
  assessments,
  history,
  onTakeTest,
  onStartProgram,
  onFreeTraining,
  course,
  onOpenLesson,
}: TodayProps) {
  const { t } = useI18n();
  const d = t.today;
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const latest = assessments[0] ?? null;
  const previous = assessments[1] ?? null;

  if (!latest) {
    return (
      <article className="report today" aria-labelledby="today-title">
        <section className="card today-start">
          <span className="today-start__kicker">{t.testResult.title}</span>
          <h1 id="today-title" className="today-start__title" ref={titleRef} tabIndex={-1}>
            {d.newTitle}
          </h1>
          <p className="today-start__intro">{d.newIntro}</p>
          <ol className="today-steps">
            {d.steps.map((step, i) => (
              <li key={step} className="today-steps__item">
                <span className="today-steps__num">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="today-start__actions">
            <button type="button" className="btn btn--primary" onClick={onTakeTest}>
              <Icon name="camera" size={18} />
              {d.takeTest}
            </button>
            <span className="today-start__length">{d.testLength}</span>
          </div>
          <button type="button" className="today-start__free" onClick={onFreeTraining}>
            {d.freeTraining} →
          </button>
        </section>
        <CourseCard course={course} onOpenLesson={onOpenLesson} />
      </article>
    );
  }

  const weakest = weakestSkill(latest);
  const program = programFor(weakest);
  const retest = retestDue(latest, new Date());
  const week = weekSummary(history, new Date());

  return (
    <article className="report today" aria-labelledby="today-title">
      <header className="report__head">
        <h1 id="today-title" className="report__title" ref={titleRef} tabIndex={-1}>
          {d.title}
        </h1>
        <div className="report__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onFreeTraining}>
            <Icon name="target" size={16} />
            {d.freeTraining}
          </button>
        </div>
      </header>

      <div className="today-grid">
        <section className="card today-level">
          <LevelBadge assessment={latest} previous={previous} />
          <div className={`today-retest${retest.due ? ' today-retest--due' : ''}`}>
            <span>
              {retest.due ? d.retestDue : d.retestIn(Math.max(1, RETEST_DAYS - retest.days))}
            </span>
            {retest.due && (
              <button type="button" className="btn btn--primary btn--sm" onClick={onTakeTest}>
                <Icon name="camera" size={16} />
                {d.retake}
              </button>
            )}
          </div>
        </section>

        <section className="card today-focus" aria-labelledby="today-focus-title">
          <h2 id="today-focus-title" className="today-focus__kicker">
            {d.focusTitle}
          </h2>
          <p className="today-focus__lead">
            {d.focusLead(t.skills.names[weakest], latest.scores[weakest] ?? 0)}
          </p>
          <p className="today-focus__tip">{t.skills.tips[weakest]}</p>
          <div className="today-focus__program">
            <span>{d.workout(t.programs.names[program])}</span>
            <span className="panel__hint">{t.programs.about[program]}</span>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              onStartProgram(program);
            }}
          >
            <Icon name="play" size={18} />
            {d.startWorkout}
          </button>
        </section>
      </div>

      <CourseCard course={course} onOpenLesson={onOpenLesson} />

      <section className="card">
        <h2 className="card__title">{d.allSkills}</h2>
        <SkillBars assessment={latest} previous={previous} highlight={weakest} />
      </section>

      <section className="card">
        <h2 className="card__title">{d.weekTitle}</h2>
        <div className="tiles tiles--3" style={{ marginTop: 12 }}>
          <StatTile label={d.weekRounds} value={week.rounds} />
          <StatTile label={d.weekPunches} value={week.punches} />
          <StatTile label={d.streak} value={week.streakDays} />
        </div>
      </section>
    </article>
  );
}
