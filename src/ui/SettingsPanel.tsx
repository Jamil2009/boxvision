import type { SourceKind } from '../app/controller';
import { ROUND_LENGTHS, type Settings } from '../app/settings';
import { REST_LENGTHS, ROUND_COUNTS } from '../core/workout';
import { formatClock } from './format';
import { useI18n } from '../i18n/context';
import { MODEL_INFO, type ModelVariant } from '../pose/poseEngine';
import { Segmented, SelectRow, Switch } from './controls';
import { Icon } from './Icon';
import { useVoices } from './useVoices';

interface SettingsPanelProps {
  settings: Settings;
  source: SourceKind | null;
  running: boolean;
  onChange: (patch: Partial<Settings>) => void;
  onTestVoice: () => void;
}

const MODELS: readonly ModelVariant[] = ['lite', 'full', 'heavy'];

export function SettingsPanel({
  settings,
  source,
  running,
  onChange,
  onTestVoice,
}: SettingsPanelProps) {
  const { t } = useI18n();
  const voices = useVoices(t.meta.lang);
  // A saved voice from another language falls back to automatic.
  const voiceValue = voices.some((v) => v.name === settings.voiceName) ? settings.voiceName : '';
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
          options={ROUND_COUNTS.map((n) => ({ value: n, label: n === 1 ? s.oneRound : String(n) }))}
          onChange={(rounds) => {
            onChange({ rounds });
          }}
        />
        {settings.rounds > 1 && settings.roundLengthSec > 0 && (
          <SelectRow
            label={s.rest}
            value={settings.restSec}
            disabled={running}
            options={REST_LENGTHS.map((sec) => ({ value: sec, label: formatClock(sec * 1000) }))}
            onChange={(restSec) => {
              onChange({ restSec });
            }}
          />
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
        {voices.length > 0 ? (
          <>
            <SelectRow
              label={s.coachVoice}
              value={voiceValue}
              options={[
                { value: '', label: s.voiceAuto },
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
              <span className="panel__hint">{s.voiceHint}</span>
            </div>
          </>
        ) : (
          <p className="panel__hint">{s.voiceNone}</p>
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
