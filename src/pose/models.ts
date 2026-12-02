/**
 * Pose model variants. Kept apart from poseEngine.ts so the settings can list them without
 * pulling the MediaPipe runtime into the first page load.
 */
export type ModelVariant = 'lite' | 'full' | 'heavy';

export const MODEL_INFO: Record<ModelVariant, { label: string; sizeMb: number }> = {
  lite: { label: 'Lite', sizeMb: 6 },
  full: { label: 'Full', sizeMb: 9 },
  heavy: { label: 'Heavy', sizeMb: 31 },
};
