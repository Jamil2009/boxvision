/** A point in 3D. For world landmarks the unit is metres, origin at the hip centre. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * A pose landmark in normalised image coordinates: x and y in [0, 1] relative to the
 * frame (y grows downwards), plus the model's confidence that the point is visible.
 */
export interface ImageLandmark extends Vec3 {
  visibility: number;
}

/** One analysed video frame: the same 33 BlazePose landmarks in two coordinate systems. */
export interface PoseFrame {
  /** Milliseconds on the session clock (monotonic within a session). */
  t: number;
  /** Normalised image coordinates; used for drawing and for "is the hand below the chin". */
  image: ImageLandmark[];
  /** Metric 3D coordinates; used for speed and angles, so they don't depend on camera distance. */
  world: Vec3[];
  /** Frame width ÷ height, to measure image distances undistorted. Defaults to 16:9. */
  aspect?: number;
}

/** Anatomical side of the athlete (not the side of the screen). */
export type Side = 'left' | 'right';

export type Stance = 'orthodox' | 'southpaw';

/** Lead hand is the one closer to the opponent: left for orthodox, right for southpaw. */
export type HandRole = 'lead' | 'rear';

export type PunchKind = 'straight' | 'hook' | 'uppercut';

export interface PunchEvent {
  id: number;
  /** Session time of peak arm extension, ms. */
  t: number;
  side: Side;
  role: HandRole;
  kind: PunchKind;
  /** Peak wrist speed relative to the shoulder, m/s. */
  peakSpeed: number;
  /** Time from the start of the extension to its peak, ms. */
  durationMs: number;
  /** Largest elbow angle reached during the punch, degrees (180 = fully straight). */
  elbowAngle: number;
  /**
   * Time from the peak until the hand was back near the guard, ms. null: not back within
   * RETURN_LIMIT_MS (the hand hung out after the punch). Absent: not measured (arm lost from
   * view, or a round recorded before this was added).
   */
  returnMs?: number | null;
}

export interface GuardDropEvent {
  id: number;
  /** Session time the hand first went below the guard line, ms. */
  t: number;
  side: Side;
  role: HandRole;
}

/** Per-frame readings for one arm, for the live HUD. */
export interface ArmReading {
  /** 0 (fist at shoulder) … 1 (arm fully straight). */
  extension: number;
  /** Wrist speed relative to the shoulder, m/s. */
  speed: number;
  guardDown: boolean;
  tracked: boolean;
}
