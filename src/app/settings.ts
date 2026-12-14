import { DEFAULT_ANALYZER_CONFIG, type AnalyzerConfig } from '../core/analyzer';
import type { DrillLevel } from '../core/drill';
import { PROGRAM_IDS, type ProgramId } from '../core/programs';
import { REST_LENGTHS, ROUND_COUNTS } from '../core/workout';
import type { Stance } from '../core/types';
import type { ModelVariant } from '../pose/models';

export type Sensitivity = 'low' | 'medium' | 'high';

export interface Settings {
  stance: Stance;
  sensitivity: Sensitivity;
  /** Round length in seconds; 0 = no limit. */
  roundLengthSec: number;
  model: ModelVariant;
  audioCues: boolean;
  mirror: boolean;
  /** Coach mode: the app calls combinations and scores the answers (live camera). */
  coach: boolean;
  coachLevel: DrillLevel;
  /** A lesson's own combinations for the coach (set for the lesson only, never stored). */
  coachCombos: readonly (readonly number[])[] | null;
  /** '' = BoxVision's recorded neural voice; 'device' = the device's best; else a voice name. */
  voiceName: string;
  /** Rounds in a workout (1 = a single round), and the rest between them, s. */
  rounds: number;
  restSec: number;
  /** Round bell and the ten-second clapper. */
  bell: boolean;
  /** A ready-made workout program, or 'custom' for the rounds above. */
  program: ProgramId;
  /** Record camera rounds (in memory only) for the video review. */
  recordRounds: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  stance: 'orthodox',
  sensitivity: 'medium',
  roundLengthSec: 180,
  model: 'full',
  audioCues: true,
  mirror: true,
  coach: false,
  coachLevel: 'basic',
  coachCombos: null,
  voiceName: '',
  rounds: 3,
  restSec: 60,
  bell: true,
  program: 'custom',
  recordRounds: true,
};

/**
 * How pronounced and how fast an arm extension must be to count as a punch. Medium is the
 * setting calibrated on hand-labelled clips; Low ignores half-hearted shots, High counts short
 * close-range ones.
 */
export const SENSITIVITY: Record<Sensitivity, { minGain: number; minRiseRate: number }> = {
  low: { minGain: 0.12, minRiseRate: 1.0 },
  medium: { minGain: 0.08, minRiseRate: 0.6 },
  high: { minGain: 0.06, minRiseRate: 0.45 },
};

export const ROUND_LENGTHS = [0, 60, 120, 180] as const;

export function analyzerConfigFor(settings: Settings): AnalyzerConfig {
  return {
    ...DEFAULT_ANALYZER_CONFIG,
    stance: settings.stance,
    punch: {
      ...DEFAULT_ANALYZER_CONFIG.punch,
      ...SENSITIVITY[settings.sensitivity],
    },
  };
}

const STORAGE_KEY = 'boxvision.settings.v1';

const oneOf = <T>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** Reads settings from localStorage, keeping only valid values so a stale entry can't break the app. */
export function loadSettings(): Settings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
    const r = raw as Record<string, unknown>;
    const d = DEFAULT_SETTINGS;
    return {
      stance: oneOf(r.stance, ['orthodox', 'southpaw'] as const, d.stance),
      sensitivity: oneOf(r.sensitivity, ['low', 'medium', 'high'] as const, d.sensitivity),
      roundLengthSec: oneOf(r.roundLengthSec, ROUND_LENGTHS, d.roundLengthSec as 180),
      model: oneOf(r.model, ['lite', 'full', 'heavy'] as const, d.model),
      audioCues: typeof r.audioCues === 'boolean' ? r.audioCues : d.audioCues,
      mirror: typeof r.mirror === 'boolean' ? r.mirror : d.mirror,
      coach: typeof r.coach === 'boolean' ? r.coach : d.coach,
      coachLevel: oneOf(r.coachLevel, ['basic', 'advanced'] as const, d.coachLevel),
      coachCombos: null,
      voiceName: typeof r.voiceName === 'string' ? r.voiceName : d.voiceName,
      rounds: oneOf(r.rounds, ROUND_COUNTS, d.rounds as 3),
      restSec: oneOf(r.restSec, REST_LENGTHS, d.restSec as 60),
      bell: typeof r.bell === 'boolean' ? r.bell : d.bell,
      program: oneOf(r.program, PROGRAM_IDS, d.program),
      recordRounds: typeof r.recordRounds === 'boolean' ? r.recordRounds : d.recordRounds,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode or quota: settings simply won't persist.
  }
}
