import { useEffect, useId, useRef, useState } from 'react';
import { isGuideDismissed, setGuideDismissed } from '../app/guideStorage';
import { useI18n } from '../i18n/context';
import { Rich } from '../i18n/I18nProvider';
import { FramingArt, HeightArt, LightArt, PositionArt } from './guideArt';
import { Icon } from './Icon';

/**
 * Camera set-up guide, shown before the first camera round or video analysis.
 *
 * The rules come from real footage: a clip filmed from behind and one in pure profile (the
 * far arm hidden by the body) were the two where punch counting failed. Each step shows a drawn
 * boxer the way the phone would see him (src/ui/guideArt.tsx).
 */

/** One illustration per guide step, in the order of `t.guide.steps`. */
const ARTS = [PositionArt, HeightArt, FramingArt, LightArt] as const;
interface SetupGuideProps {
  open: boolean;
  /** Label of the final button, e.g. "Start camera" or "Choose video". */
  finishLabel: string;
  onFinish: () => void;
  onClose: () => void;
}

export function SetupGuide({ open, finishLabel, onFinish, onClose }: SetupGuideProps) {
  const { t } = useI18n();
  const g = t.guide;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [dontShow, setDontShow] = useState(isGuideDismissed);
  const titleId = useId();
  const checkboxId = useId();

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      setStep(0);
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  const current = g.steps[step] ?? g.steps[0];
  const Art = ARTS[step] ?? PositionArt;
  if (!current) return null;
  const last = step === g.steps.length - 1;

  const finish = (): void => {
    setGuideDismissed(dontShow);
    onFinish();
  };

  return (
    <dialog
      ref={dialogRef}
      className="guide"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="guide__art" aria-hidden="true" key={step}>
        <Art />
      </div>
      <div className="guide__body">
        <p className="guide__eyebrow tabular">{g.eyebrow(step + 1, g.steps.length)}</p>
        <h2 id={titleId} className="guide__title">
          {current.title}
        </h2>
        <ul className="guide__points">
          {current.points.map((p, i) => (
            <li key={i}>
              <Rich text={p} />
            </li>
          ))}
        </ul>

        <div className="guide__dots" role="group" aria-label={g.stepsLabel}>
          {g.steps.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-current={i === step ? 'step' : undefined}
              aria-label={g.stepLabel(i + 1, s.title)}
              className="guide__dot"
              onClick={() => {
                setStep(i);
              }}
            />
          ))}
        </div>

        <div className="guide__footer">
          <label className="guide__check" htmlFor={checkboxId}>
            <input
              id={checkboxId}
              type="checkbox"
              checked={dontShow}
              onChange={(e) => {
                setDontShow(e.target.checked);
              }}
            />
            {g.dontShow}
          </label>
          <div className="guide__nav">
            <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
              {g.close}
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={step === 0}
              onClick={() => {
                setStep(step - 1);
              }}
            >
              {g.back}
            </button>
            {last ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={finish}>
                {finishLabel}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  setStep(step + 1);
                }}
              >
                {g.next}
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** Small "how to film" link used next to the input buttons. */
export function GuideLink({ onClick, label }: { onClick: () => void; label?: string }) {
  const { t } = useI18n();
  return (
    <button type="button" className="guide-link" onClick={onClick}>
      <Icon name="camera" size={14} />
      {label ?? t.guide.link}
    </button>
  );
}
