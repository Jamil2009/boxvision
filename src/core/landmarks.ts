import type { Side } from './types';

/** BlazePose landmark indices used by the analysis (33-point topology). */
export const LM = {
  nose: 0,
  mouthLeft: 9,
  mouthRight: 10,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export const LANDMARK_COUNT = 33;

export interface ArmIndices {
  shoulder: number;
  elbow: number;
  wrist: number;
}

export const ARM: Record<Side, ArmIndices> = {
  left: { shoulder: LM.leftShoulder, elbow: LM.leftElbow, wrist: LM.leftWrist },
  right: { shoulder: LM.rightShoulder, elbow: LM.rightElbow, wrist: LM.rightWrist },
};

/** Skeleton edges drawn on screen, grouped so each arm can carry its own colour. */
export const SKELETON = {
  torso: [
    [LM.leftShoulder, LM.rightShoulder],
    [LM.leftShoulder, LM.leftHip],
    [LM.rightShoulder, LM.rightHip],
    [LM.leftHip, LM.rightHip],
    [LM.leftHip, LM.leftKnee],
    [LM.leftKnee, LM.leftAnkle],
    [LM.rightHip, LM.rightKnee],
    [LM.rightKnee, LM.rightAnkle],
  ],
  left: [
    [LM.leftShoulder, LM.leftElbow],
    [LM.leftElbow, LM.leftWrist],
  ],
  right: [
    [LM.rightShoulder, LM.rightElbow],
    [LM.rightElbow, LM.rightWrist],
  ],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;
