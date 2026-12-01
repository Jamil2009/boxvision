import type { SourceKind } from '../app/controller';
import { ROUND_LENGTHS, type Settings } from '../app/settings';
import { MODEL_INFO, type ModelVariant } from '../pose/poseEngine';
import { Segmented, SelectRow, Switch } from './controls';

interface SettingsPanelProps {
  settings: Settings;
  source: SourceKind | null;
  running: boolean;
  onChange: (patch: Partial<Settings>) => void;
}

const MODELS: readonly ModelVariant[] = ['lite', 'full', 'heavy'];

export function SettingsPanel({ settings, source, running, onChange }: SettingsPanelProps) {
  return (
    <div className="panel__section">
      <div className="panel__heading">Settings</div>
      <Segmented
        label="Stance"
        value={settings.stance}
        disabled={running}
        options={[
          { value: 'orthodox', label: 'Orthodox' },
          { value: 'southpaw', label: 'Southpaw' },
        ]}
        onChange={(stance) => {
          onChange({ stance });
        }}
      />
      <Segmented
        label="Sensitivity"
        value={settings.sensitivity}
        disabled={running}
        options={[
          { value: 'low', label: 'Low' },
          { value: 'medium', label: 'Medium' },
          { value: 'high', label: 'High' },
        ]}
        onChange={(sensitivity) => {
          onChange({ sensitivity });
        }}
      />
      <div>
        <SelectRow
          label="Round length"
          value={settings.roundLengthSec}
          disabled={running}
          options={ROUND_LENGTHS.map((s) => ({
            value: s,
            label: s === 0 ? 'No limit' : `${s / 60} min`,
          }))}
          onChange={(roundLengthSec) => {
            onChange({ roundLengthSec });
          }}
        />
        <SelectRow
          label="Pose model"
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
          label="Voice cue on dropped guard"
          checked={settings.audioCues}
          onChange={(audioCues) => {
            onChange({ audioCues });
          }}
        />
        {/* Mirroring only applies to the live camera. */}
        {(source === 'camera' || source === null) && (
          <Switch
            label="Mirror camera"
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
