# BoxVision

**An AI boxing coach that runs in the browser.** Point a phone at yourself and BoxVision counts your punches, measures how fast they are and warns you out loud when your guard drops. It works with a live camera or a recorded video. Nothing is uploaded: pose estimation runs on the device.

> Status: v0.1 — rule-based detector, validated on synthetic data, first tests on real footage. See [Accuracy](#accuracy) for what is and isn't measured yet.

## The problem

In a group class one coach watches 10–20 people. Beginners, and children especially, repeat the same mistakes for months: dropping the hands after a punch, telegraphing, slowing down at the end of a round. Video analysis exists for professional teams, not for an ordinary gym in Baku.

## What it does

|                      |                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Punch counting**   | Lead and rear hand, live and per round                                                                              |
| **Punch speed**      | Peak wrist speed in m/s for every punch                                                                             |
| **Punch type**       | Straight, hook or uppercut (rule-based, v1)                                                                         |
| **Guard monitor**    | A spoken "Hands up" when a hand stays below the jaw for over 0.5 s                                                  |
| **Round report**     | Punch rate over time, speed of each punch, fatigue (speed at the end vs the start), type breakdown, CSV/JSON export |
| **Framing feedback** | Tells you to step back or face the camera when the pose can't be measured reliably                                  |

## How it works

```
camera / video ──► MediaPipe Pose (33 landmarks, image + metric 3D)
                      │
                      ▼
               One Euro filter ──► arm extension, wrist speed, elbow angle
                      │
          ┌───────────┴────────────┐
          ▼                        ▼
   punch detector            guard monitor
   (per arm state machine)   (wrist vs jaw line)
          │                        │
          └──────► session ◄───────┘
                 summary & report
```

**Pose.** [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (Apache-2.0) gives 33 body landmarks per frame twice: in image coordinates and in metric 3D "world" coordinates centred on the hips. The 3D coordinates matter: a jab thrown towards the camera barely moves in the image but moves 40 cm in depth.

**Smoothing.** Landmarks jitter by a few millimetres. A [One Euro filter](https://gery.casiez.net/1euro/) smooths them with a cutoff that rises with speed. It stays smooth when the hand is still and lags little during a punch. Tuning mattered: with the textbook parameters the filter flattened punch speed peaks by about 30 %.

**Punch detection.** For each arm:

$$\text{extension} = \frac{\lVert \text{wrist} - \text{shoulder} \rVert}{\lVert \text{elbow} - \text{shoulder} \rVert + \lVert \text{wrist} - \text{elbow} \rVert}$$

This is 0.4 in guard and 1.0 with a straight arm, independent of body size and camera distance. A punch is an extension that rises by at least 0.12, reaches at least 0.5 and peaks at a wrist speed (relative to the shoulder) between a threshold (2.5 m/s by default) and 12 m/s. Anything faster is a tracking glitch. Retraction is also fast, but its extension decreases, so it never counts. A punch must also start from the guard. A fast swing beginning at belly height is a gesture, not a punch.

**Punch type.** Straight if the elbow opens past 145°. Otherwise uppercut if the wrist moves mainly upwards, and hook if it doesn't.

**Guard.** The guard line sits between the mouth and the shoulders. A wrist below it for more than 0.5 s, outside a punch, counts as one guard drop.

## Accuracy

| Test                                                          | Result                                                                                                                                               |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Synthetic round, 60 fps, no noise (72 punches, all six types) | 100 % recall, 100 % precision, 100 % type accuracy                                                                                                   |
| Synthetic round, 30 fps, 4 mm landmark noise                  | ≥ 95 % recall and precision (enforced by tests)                                                                                                      |
| Real footage (3 phone clips, 8–19 s)                          | Runs end to end. Repeat runs of one clip differ by 1–2 punches when the browser skips frames (shown in the report). **Ground-truth counts pending.** |

The synthetic athlete (`src/core/synthetic.ts`) is a kinematic model: minimum-jerk hand paths and two-link arm IK, scripted with known punches. It is a regression test, not proof of real-world accuracy. The next step is to compare against counts made by hand and by a coach on real gym footage.

## Run it

Requires Node.js 20+.

```bash
npm install
npm run assets   # copies the MediaPipe runtime and downloads the pose models into public/
npm run dev      # http://localhost:5173
```

```bash
npm run check    # typecheck + lint + format + unit tests
npm run build    # static site in dist/, works from any sub-path
```

The camera needs HTTPS or `localhost`. During development, `?video=/path/to/clip.mp4` loads a local video without the file picker.

## Engineering notes

- **Self-hosted model and runtime.** No CDN is contacted at runtime. Google endpoints are unreachable from mainland China, where this project will be reviewed.
- **Pure core.** `src/core` has no DOM dependencies: the analyser takes frames and returns events, deterministically. That is what makes it testable and lets recorded sessions be re-analysed.
- **Real-time loop outside React.** The 60 fps work (inference, filtering, drawing) lives in `AnalysisController`. React receives throttled snapshots at 10 Hz.
- **Video file analysis.** A recorded video is played at ¼ speed, and pose detection runs inside `requestVideoFrameCallback`. Each frame is stamped with its own media time, not the clock at render time. That difference showed up as speed noise. Before each run the MediaPipe tracker is recreated and given media-time timestamps, so its smoothing doesn't depend on the wall clock. If the browser still skips frames, playback slows down again (down to 1/16×) and the report states how many were skipped. Seeking frame by frame would be exact, but phone videos have sparse keyframes and every seek re-decodes from the last one, at about 1 frame per second. Exact decoding with WebCodecs is on the roadmap.
- **Robust to bad input.** Landmarks outside the frame (MediaPipe extrapolates hidden limbs) are ignored. Physically impossible speeds (> 12 m/s) are treated as tracking glitches. A duplicated frame is skipped rather than read as time going backwards. Framing problems ("step back", "face the camera") are shown live.
- **Privacy.** Video never leaves the browser. Recorded footage of people in the gym is git-ignored (`data/raw/`).
- **Accessibility.** Keyboard operable (Space starts and stops a round), visible focus rings, `prefers-reduced-motion` respected, colour never the only cue (icon + text for warnings), table views for every chart.

## Project structure

```
src/
  core/      analysis: filters, punch detector, guard monitor, summary, synthetic athlete (+ tests)
  pose/      MediaPipe wrapper
  app/       real-time controller, overlay drawing, audio cues, settings
  ui/        React components: stage, live panel, settings, report, charts
scripts/     asset preparation
```

## Roadmap

1. Record and hand-label 300–500 punches in the gym. Measure count accuracy against a coach.
2. Replace rule-based typing with a classifier trained on landmark sequences (scikit-learn, then a small 1D CNN), and report a confusion matrix.
3. Decode video files with WebCodecs (every frame, no playback) for bit-for-bit reproducible file analysis.
4. Compare pose models (MediaPipe Full vs Heavy vs RTMPose) on the same labelled clips.
5. Test with 5–10 boxers from the gym and collect coach feedback.

## Author

Jamil Faraj, Baku. Built as part of a computer science portfolio.

Pose estimation: MediaPipe © Google, Apache License 2.0.
