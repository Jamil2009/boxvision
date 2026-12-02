import type { SourceKind } from '../app/controller';
import { VOICE_DEVICE, VOICE_NEURAL } from '../app/audioCues';
import { ROUND_LENGTHS, type Settings } from '../app/settings';
import {
  PROGRAM_IDS,
  PROGRAMS,
  programDurationSec,
  type Program,
  type Recommendation,
  type RoundPlan,
} from '../core/programs';
import { REST_LENGTHS, ROUND_COUNTS } from '../core/workout';
import { formatClock } from './format';
import { useI18n } from '../i18n/context';
import { MODEL_INFO, type ModelVariant } from '../pose/models';
import { Segmented, SelectRow, Switch } from './controls';
import { Icon } from './Icon';
import { useRecordedVoice } from './useRecordedVoice';
import { useVoices } from './useVoices';

interface SettingsPanelProps {
  settings: Settings;
  source: SourceKind | null;
  running: boolean;
  /** What automatic mode would pick today, and why. */
  recommendation: Recommendation;
  onChange: (patch: Partial<Settings>) => void;
  onTestVoice: () => void;
}

const MODELS: readonly ModelVariant[] = ['lite', 'full', 'heavy'];

export function SettingsPanel({
  settings,
  source,
  running,
  recommendation,
  onChange,
  onTestVoice,
}: SettingsPanelProps) {
  const { t, locale } = useI18n();
  const voices = useVoices(t.meta.lang);
  const recorded = useRecordedVoice(locale);
  // A saved voice from another language falls back to automatic.
  // A device voice saved under another language falls back to the neural voice.
  const voiceValue =
    settings.voiceName === VOICE_DEVICE || voices.some((v) => v.name === settings.voiceName)
      ? settings.voiceName
      : recorded
        ? VOICE_NEURAL
        : VOICE_DEVICE;
  const s = t.settings;
  const coachAvailable = source === 'camera' || source === null;
  return (
    <div className="panel__section">
      <div className="panel__heading">{s.title}</div>
      <Segmented
        label={s.stance}
        value={settings.stance}
        disabled={running}
        options={[
          { value: 'orthodox', label: s.orthodox },
          { value: 'southpaw', label: s.southpaw },
        ]}
        onChange={(stance) => {
          onChange({ stance });
        }}
      />
      <Segmented
        label={s.sensitivity}
        value={settings.sensitivity}
        disabled={running}
        options={[
          { value: 'low', label: s.low },
          { value: 'medium', label: s.medium },
          { value: 'high', label: s.high },
        ]}
        onChange={(sensitivity) => {
          onChange({ sensitivity });
        }}
      />

      <div className="coach-setting">
        <Switch
          label={s.coach}
          checked={settings.coach}
          disabled={running || !coachAvailable}
          onChange={(coach) => {
            onChange({ coach });
          }}
        />
        {settings.coach && coachAvailable && (
          <Segmented
            label={s.coachLevel}
            value={settings.coachLevel}
            disabled={running}
            options={[
              { value: 'basic', label: s.basic },
              { value: 'advanced', label: s.advanced },
            ]}
            onChange={(coachLevel) => {
              onChange({ coachLevel });
            }}
          />
        )}
        {!coachAvailable && <p className="panel__hint">{s.coachHint}</p>}
      </div>

      <div>
        <SelectRow
          label={t.programs.label}
          value={settings.program}
          disabled={running || source === 'file'}
          options={PROGRAM_IDS.map((id) => ({ value: id, label: t.programs.names[id] }))}
          onChange={(program) => {
            onChange({ program });
          }}
        />
        {settings.program === 'custom' ? (
          <>
            <SelectRow
              label={s.roundLength}
              value={settings.roundLengthSec}
              disabled={running}
              options={ROUND_LENGTHS.map((sec) => ({
                value: sec,
                label: sec === 0 ? s.noLimit : t.units.min(sec / 60),
              }))}
              onChange={(roundLengthSec) => {
                onChange({ roundLengthSec });
              }}
            />
            <SelectRow
              label={s.rounds}
              value={settings.rounds}
              disabled={running || settings.roundLengthSec === 0}
              options={ROUND_COUNTS.map((n) => ({
                value: n,
                label: n === 1 ? s.oneRound : String(n),
              }))}
              onChange={(rounds) => {
                onChange({ rounds });
              }}
            />
            {settings.rounds > 1 && settings.roundLengthSec > 0 && (
              <SelectRow
                label={s.rest}
                value={settings.restSec}
                disabled={running}
                options={REST_LENGTHS.map((sec) => ({
                  value: sec,
                  label: formatClock(sec * 1000),
                }))}
                onChange={(restSec) => {
                  onChange({ restSec });
                }}
              />
            )}
          </>
        ) : (
          <>
            {settings.program === 'auto' && (
              <p className="auto-pick">
                <span className="auto-pick__label">{t.programs.todayPick}</span>
                <strong>{t.programs.names[recommendation.id]}</strong>
                <span className="auto-pick__why">{t.programs.why(recommendation)}</span>
              </p>
            )}
            <ProgramSummary
              program={PROGRAMS[settings.program === 'auto' ? recommendation.id : settings.program]}
              hideAbout={settings.program === 'auto'}
            />
          </>
        )}
        <Switch
          label={s.bell}
          checked={settings.bell}
          onChange={(bell) => {
            onChange({ bell });
          }}
        />
        <SelectRow
          label={s.model}
          value={settings.model}
          disabled={running}
          options={MODELS.map((m) => ({
            value: m,
            label: `${MODEL_INFO[m].label} · ${MODEL_INFO[m].sizeMb} MB`,
          }))}
          onChange={(model) => {
            onChange({ model });
          }}
        />
        <Switch
          label={s.voice}
          checked={settings.audioCues}
          onChange={(audioCues) => {
            onChange({ audioCues });
          }}
        />
        <SelectRow
          label={s.coachVoice}
          value={voiceValue}
          options={[
            ...(recorded ? [{ value: VOICE_NEURAL, label: s.voiceNeural }] : []),
            ...(voices.length > 0 ? [{ value: VOICE_DEVICE, label: s.voiceAuto }] : []),
            ...voices.map((v) => ({ value: v.name, label: v.label })),
          ]}
          onChange={(voiceName) => {
            onChange({ voiceName });
          }}
        />
        <div className="voice-test">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onTestVoice}>
            <Icon name="play" size={14} />
            {s.voiceTest}
          </button>
          <span className="panel__hint">
            {voiceValue === VOICE_NEURAL
              ? s.voiceNeuralHint
              : voices.length > 0
                ? s.voiceHint
                : s.voiceNone}
          </span>
        </div>
        {(source === 'camera' || source === null) && (
          <>
            <Switch
              label={s.recordRounds}
              checked={settings.recordRounds}
              disabled={running}
              onChange={(recordRounds) => {
                onChange({ recordRounds });
              }}
            />
            <p className="panel__hint">{s.recordHint}</p>
          </>
        )}
        {/* Mirroring only applies to the live camera. */}
        {(source === 'camera' || source === null) && (
          <Switch
            label={s.mirror}
            checked={settings.mirror}
            onChange={(mirror) => {
              onChange({ mirror });
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Consecutive identical rounds read better as one line: "2–6 · 3:00 · hold pace". */
function groupRounds(program: Program): { from: number; to: number; plan: RoundPlan }[] {
  const groups: { from: number; to: number; plan: RoundPlan }[] = [];
  program.rounds.forEach((plan, i) => {
    const last = groups[groups.length - 1];
    if (last && JSON.stringify(last.plan) === JSON.stringify(plan)) last.to = i + 1;
    else groups.push({ from: i + 1, to: i + 1, plan });
  });
  return groups;
}

/** What a ready-made program asks for, round by round, so there are no surprises. */
function ProgramSummary({ program, hideAbout = false }: { program: Program; hideAbout?: boolean }) {
  const { t } = useI18n();
  const p = t.programs;
  return (
    <div className="program-summary">
      {!hideAbout && <p className="panel__hint">{p.about[program.id]}</p>}
      <ol className="program-summary__rounds">
        {groupRounds(program).map((g) => (
          <li key={g.from}>
            <span className="tabular muted">{g.from === g.to ? g.from : `${g.from}–${g.to}`}</span>
            <span className="tabular muted">{formatClock(g.plan.lengthSec * 1000)}</span>
            {p.focus(g.plan.focus)}
          </li>
        ))}
      </ol>
      <p className="panel__hint tabular">
        {p.restEach(formatClock(program.restSec * 1000))} ·{' '}
        {p.total(formatClock(programDurationSec(program) * 1000))}
      </p>
    </div>
  );
}
