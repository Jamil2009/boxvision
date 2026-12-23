# BoxVision

**BoxVision teaches boxing to people who train without a personal coach.** A three-minute test in front of the phone camera gives you a level and five skill scores; every day the app trains your weakest skill, and every two weeks it tests you again to show what moved. During every round it counts your punches, measures their speed and warns you out loud when your guard drops. Nothing is uploaded: pose estimation runs on the device.

**Test → learn → train → feedback → progress** is the whole loop: the test says where you are, the course teaches the punches one lesson at a time, the programs train your weakest skill.

**Try it:** https://boxvisionaz.com (choose **Demo** to see a synthetic round without a camera)

[![CI](https://github.com/Jamil2009/boxvision/actions/workflows/ci.yml/badge.svg)](https://github.com/Jamil2009/boxvision/actions/workflows/ci.yml) ![MIT licence](https://img.shields.io/badge/licence-MIT-d92b2b)

<p>
  <img src="docs/screenshots/cover.png" alt="BoxVision cover page: EVERY PUNCH COUNTED" width="100%">
</p>

| Live training                                                     | Report with the coach's notes                                              |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Training with the live skeleton](docs/screenshots/training.png) | ![Round report with coach's notes and charts](docs/screenshots/report.png) |

| Round card to share                                                  | Phone                                                 | Chinese interface                                                |
| -------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------- |
| ![Shareable round card, 69 punches](docs/screenshots/round-card.png) | ![Cover on a phone](docs/screenshots/cover-phone.png) | ![Cover in Chinese: 每一拳都算数](docs/screenshots/cover-zh.png) |

> **中文简介.** BoxVision 帮助没有私人教练的人学习拳击：在摄像头前完成三分钟的 BoxVision 测试，得到你的水平和五项技能评分（防守、速度、收拳、组合拳、节奏），之后每天针对最弱的技能训练，每两周重新测试。BoxVision 是一个在浏览器中运行的 AI 拳击教练。用手机摄像头对准自己，它会实时统计出拳次数、测量出拳速度，并在你放下护手时语音提醒。姿态识别（MediaPipe，33 个身体关键点）完全在设备上运行：视频不会上传，也不访问境外服务器，可离线使用。每回合结束后，"教练笔记"会根据你的数据给出改进建议和练习方法。界面支持阿塞拜疆语、俄语、英语和中文。

> Status: v1.4. A course of 15 lessons in six levels, each with an animated demo and goals checked by the camera. v1.3: The BoxVision Test with a level and five skill scores, a Today screen built around the weakest skill, and Progress test after test. Before that: Coach's notes after every round, including how fast each hand comes back to the guard; video review with the skeleton and every punch in slow motion; a shareable round card; the coach's own recorded neural voice; a cover page and brand; programs with personal targets and an Auto mode; timed rounds; offline use and home-screen install; a punch labelling tool with an accuracy check. Checked with axe-core, offline and performance tests; 138 unit tests run on every push.

## The problem

Most people who box train on their own for most of the week: at home, after a group class, or in a town with no boxing gym at all. In a group class one coach watches 10–20 people; between classes nobody watches at all. Beginners, and children especially, repeat the same mistakes for months: dropping the hands after a punch, leaving the hand out, slowing down at the end of a round. And they can't tell whether they are getting better. Video analysis exists for professional teams, not for an ordinary athlete in Baku.

BoxVision answers three questions a coach would: **where are you now, what should you work on today, and is it working?**

## The BoxVision Test

Three one-minute rounds with 30 s rest, in front of the camera:

1. **Speed**: straight punches at full speed, hands back to the guard.
2. **Combinations**: the coach calls basic combinations out loud and scores each answer.
3. **Pace**: everything you have, non-stop to the bell.

Each of five skills gets a score from 0 to 100, a straight line between two anchors so a coach can read and argue with every rule (`src/core/assessment.ts`, with tests):

| Skill          | Measured as                                                                           | 0           | 100           |
| -------------- | ------------------------------------------------------------------------------------- | ----------- | ------------- |
| Guard          | guard drops per minute, all three rounds                                              | 4 a minute  | none          |
| Speed          | median peak wrist speed in the speed round                                            | 3 m/s       | 9 m/s         |
| Hand return    | median time back to the guard (a hand left out counts as 0.6 s)                       | 0.45 s      | 0.15 s        |
| Combinations   | the coach's calls answered right (75 %) and reaction time (25 %)                      | —           | all, in 0.5 s |
| Pace & stamina | punches a minute in the last round (70 %) and the last third against the first (30 %) | 30 a minute | 150, held     |

The overall score is the mean, and it sets the level: Beginner (0–34), Amateur (35–54), Advanced (55–74), Elite (75+). A test counts only if all three rounds run to the bell with at least 10 punches. The demo can run the test to show it, but its result is never saved.

**Today** is the first screen inside the app. Before the first test it is one thing only, the test. After it: your level, the weakest skill with a drill and the program that trains it (guard and hand return → Fundamentals, combinations → Classic, speed → Speed intervals, pace → Endurance), this week's rounds, and the days until the next test. **Progress** shows the skill radar against your first test, the score over time and every test.

The anchors are a first calibration from the labelled clips; the gym footage check (below) will tune them.

## The course

Six levels, fifteen lessons, from the stance to the coach's full combinations (`src/core/course.ts`, with tests):

| Level                 | Lessons                                           |
| --------------------- | ------------------------------------------------- |
| 1 · Stance and guard  | Stance and guard · Hands home                     |
| 2 · Jab               | The jab · Double jab · Fast jab                   |
| 3 · Cross and one-two | The cross · One-two (coach) · One-two on your own |
| 4 · Hooks             | Lead hook · One-two-three (coach) · Rear hook     |
| 5 · Uppercuts         | Uppercuts · Uppercut combinations (coach)         |
| 6 · Combinations      | The coach's combinations · Final round            |

Each lesson page shows an animated boxer throwing the lesson's punches at a focus mitt (full speed or slow, numbered in the universal 1–6 system), three points on how to do it, the task and the goals that pass it. A lesson is one timed round on the camera; the goals are things the app measures: punches of the right number (1 jab … 6 rear uppercut), their share, guard drops a minute, median hand return, median speed, combinations, pace, or the share of the coach's calls answered right (the coach calls the lesson's own combinations). The report opens with each goal, the target and what you did. Passing opens the next lesson; a lesson can be skipped, which opens the next one but doesn't count as passed. Hook and uppercut goals ask for a lower share (40 %) because punch type is still rule-based. The demo can run a lesson to show it, never pass one.

## What it does

|                         |                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Punch counting**      | Lead and rear hand, live and per round                                                                                                      |
| **Punch speed**         | Peak wrist speed in m/s for every punch                                                                                                     |
| **Punch type**          | Straight, hook or uppercut (rule-based, v1)                                                                                                 |
| **Guard monitor**       | A spoken "Hands up" when a hand stays below the jaw for over 0.5 s                                                                          |
| **Hand return**         | How fast each hand comes back to the guard after a punch; a coach's note when hands hang out (a hand left out is how the counter lands)     |
| **Round report**        | Punch rate over time, speed of each punch, fatigue (speed at the end vs the start), type breakdown, CSV/JSON export                         |
| **Framing feedback**    | Tells you to step back or face the camera when the pose can't be measured reliably                                                          |
| **Camera set-up guide** | Animated four-step guide before the first round: angle, height, framing, light                                                              |
| **Coach drill**         | The app calls combinations out loud ("one, two, three") and scores each answer: right hands in the right order, and reaction time           |
| **Combinations**        | Detects series such as 1-2 or 1-2-3 in universal punch numbering and ranks the ones you throw most                                          |
| **Training history**    | Every camera or video round of 10 s or more with at least one punch is saved on the device: personal bests, pace over time, delete or clear |
| **Four languages**      | Azerbaijani, Russian, English and Chinese, auto-detected from the browser; spoken cues in the same language                                 |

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

**Punch detection (v2).** For each arm, how straight it is:

$$\text{extension} = \frac{\lVert \text{wrist} - \text{shoulder} \rVert}{\lVert \text{elbow} - \text{shoulder} \rVert + \lVert \text{wrist} - \text{elbow} \rVert}$$

This is ≈ 0.4 in guard and 1.0 with a straight arm, independent of body size and camera distance. It is measured twice and blended:

- in **3D**, which is right when the arm points at the camera (a jab thrown at the lens);
- in the **image plane**, which is right when the arm moves across the frame (filmed from the side). A straight arm stays a straight line in any projection, and MediaPipe's depth guess is weakest exactly in that view.

The blend weight is how foreshortened the arm looks compared with its longest length seen so far.

A punch is a **prominent, fast-rising peak** of extension: a rise of at least 0.08 above the recent minimum, at an average rate of at least 0.6 per second, to a peak of at least 0.7. Retraction never counts, because extension decreases during it. Four more rules came out of real footage:

- A punch whose peak was reached still counts if the arm then disappears behind the body.
- Two arms "punching" within 0.1 s are one punch: the more pronounced one is kept.
- A punch must start from the guard. A fast swing beginning at belly height is a gesture, not a punch.
- Speed (m/s) is measured and reported, but no longer required. In side views the 3D depth is too noisy to gate on it: v1 did, and missed a third of real punches.

**Punch type.** Straight if the elbow opens past 145°. Otherwise uppercut if the wrist moves mainly upwards, and hook if it doesn't.

**Guard.** The guard line sits between the mouth and the shoulders. A wrist below it for more than 0.5 s, outside a punch, counts as one guard drop.

## Workouts

Boxers train in rounds, so the app does too. Set the round length, the number of rounds (1, 3, 4, 6 or 12) and the rest (30, 60 or 90 s):

- A synthesised boxing bell opens each round (one strike) and closes it (three); a clapper sounds ten seconds before the end of a round and of a rest, and the clock turns amber.
- The rest screen counts down, shows the last round's punches and pace, and starts the next round on its own; **Space** or _Start now_ skips the rest.
- The report adds **Round by round**: punches, pace, peak speed and guard drops per round, and how pace and punch speed changed from the first full round to the last, the conditioning number a coach watches. A round stopped early is shown but not compared or ranked.
- After a single round the report compares pace with the previous saved round. History opens with **This week**: rounds, punches against last week, time, and the streak of consecutive training days.
- The **×** on the stage turns off the camera or removes the video at any time outside a round; the labeller has its own × to close a video (its labels stay saved).

## Design

Editorial outside, instrument inside. The first visit opens on a cover: the slogan in huge condensed type ("Каждый удар на счету", "Every punch counted", "Hər zərbə sayılır", "每一拳都算数"), slowly turning rays, a ticker of the facts that matter (on-device, 33 landmarks, offline, 0 bytes uploaded), and one button into the app. Returning athletes land straight on training; the glove logo leads back. Inside, the screens stay calm and readable from 2–3 m, with the same voice: crimson for the main action, the display face for the round clock, big numbers and view titles.

The display face is Oswald (OFL), self-hosted through `@fontsource-variable/oswald`, so nothing loads from Google (blocked in mainland China); only the character sets a page needs are fetched (~70 kB). Chinese, which has no condensed capitals, uses the system's heaviest face. Crimson is reserved for the brand and never encodes data. The cover's motion stops under `prefers-reduced-motion`. The approved concept is kept in `design/concept.html`.

## Coach's notes

After every round the report opens with the coach's notes: at most four, the two most important fixes first, one thing to try, and one thing that went well, each with the round's own numbers and a drill. Examples: "Keep your hands up: your guard dropped 3 times, mostly the rear hand", "Your pace faded: 31 % fewer punches in the last third", "Don't stand still: 14 seconds without a punch from 1:20", "New speed record: 9.1 m/s".

It is a rule-based expert system (`src/core/coachNotes.ts`, with tests), not a language model, on purpose: it runs offline on the phone, sends nothing anywhere, works in mainland China, and can only say what the data shows. The rules cover the guard (drops per minute and which hand), hands hanging out after the punch (back later than 0.35 s on a quarter of punches or more; on real footage a hand typically returns in 0.12–0.15 s), pace and speed fading through the round and across a workout's rounds, hand balance, punch variety, single shots against combinations, standing still, the coach drill's accuracy and reaction time, and the round against the athlete's own previous rounds and speed record. Rounds under 30 s or 10 punches get no advice.

## Video review and round card

**Video review.** After a video analysis or a camera round, the report opens a replay: the round at 0.25×, 0.5× or 1× with the skeleton the model saw drawn over the video, and each punch flashing on the glove that threw it. ← → step punch by punch; each one replays in slow motion ("Cross 8.4 m/s, punch 3 of 30"). The timeline marks punches by hand and guard drops. Camera rounds are recorded for this in memory only (MediaRecorder) and replaced by the next round; a setting turns recording off. The pose track is packed at ~400 bytes per frame (`src/core/replay.ts`, with tests).

**Round card.** One tap makes a 1080 × 1350 picture of the round (or the whole workout) in the BoxVision look, drawn on the device: punches, pace, peak speed, guard drops, time, favourite combination, the slogan. On phones it goes straight to the share sheet (WeChat, Instagram, messages); elsewhere it is saved as a PNG.

## Performance

Measured in the browser with frame timings and long-task observers. The cover, training and demo rounds hold 60 fps with no long tasks. Fixed along the way: history with a year of rounds opened in 2.1 s (now pages of 50: 0.16 s); pose detection kept running behind other views with the camera on (now paused while training is out of sight, camera kept warm); the cover's rays repainted every frame (now one composited layer); and every file analysis lost its opening while the fresh model compiled its GPU programs (394 of ~600 frames skipped; now warmed up on the first frame: 1 skipped).

## Programs

Ready-made workouts, each round with a task: **Fundamentals** (warm-up, then basic combinations called by the coach), **Classic 3 × 3** (technique, advanced combinations, a pace round), **Endurance 6 × 3** (hold 90 % of your first-round pace), **Speed intervals** (8 × 30 s bursts), or your own rounds.

**Auto** picks today's program from your own rounds and says why, with rules a coach would recognise: fewer than three full rounds, or the coach's combinations landing under 60 % → Fundamentals; pace fading 15 %+ from the first round to the last (median of recent sessions) → Endurance; combinations landing 80 %+ → Classic; pace holding → Speed intervals (`recommendProgram` in `src/core/programs.ts`, with tests).

Pace targets are personal: they start from your usual pace, the median of your 10 most recent full camera rounds (45 per minute until you have any), so the same program is hard for a beginner and for a pro. During the round a chip shows your pace against the target, green when on it, amber when below; the rest screen tells you what the next round asks for; the report marks every target met or missed. Pace records likewise count only rounds of a minute or more.

## Daily use

- **Works offline.** After one visit online, a service worker (`public/sw.js`, production builds only) keeps the app, the MediaPipe runtime and the pose model you use, so it opens and counts with no signal. Your data and video never go through it. Installable to the home screen (`manifest.webmanifest`, icons from `scripts/make_icons.py`).
- **Screen stays on** with the camera up and through the whole workout, rests included (Screen Wake Lock API).
- **Move to another device:** History → _Save to file_, then _Import file_ on the phone or another computer. Rounds are matched by id and labels by video, so importing merges, never duplicates, never deletes. No cloud on purpose: the data stays the athlete's, and it works in mainland China.

## Coach drill

With **Coach mode** on (live camera), the app calls a random combination every few seconds, by voice and in large numbers on screen, coloured by hand. It then checks the answer:

- **Hit**: the punches thrown within the answer window used the called hands in the called order (1, 3 and 5 are lead-hand punches; 2, 4 and 6 rear-hand).
- **Reaction time**: from the call to the start of the first punch. Anything faster than 0.12 s counts as anticipation, not reaction.
- Only the hand sequence is scored, not the punch type. Hand detection is reliable, while hook-vs-straight is still rule-based.

The coach has its own voice: every phrase it says (punch numbers, each drill combination as one natural phrase, guard reminders, "Round two!", "Last round!", "Rest.", "Ten seconds!", "Great work!") was synthesized once with Microsoft neural voices (Dmitry for Russian, Babek for Azerbaijani, Andrew for English, Yunjian, a sports voice, for Chinese) and ships with the app as small MP3 files (`public/voice/`, about 300 kB per language, cached for offline use). Played through Web Audio, a combination starts right after its call tone, and the same human voice is heard on every phone, with no dependence on the device's voices and no network. Regenerate with `npm run voice` (`scripts/voice-phrases.ts` lists the phrases from the app's own dictionaries; `scripts/make_voice.py` synthesizes them through edge-tts); a test checks that every phrase the app can ask for has a real recording. The clips were produced through Microsoft's online speech service; check its terms before any commercial use.

In Settings the voice can be switched to one of the device's voices instead (the most human male voice is ranked first), which is also the fallback for a phrase without a recording; if the device has none for the language, the coach stays silent rather than mispronounce.

## Languages

The interface is translated into Azerbaijani, Russian, English and Chinese (`src/i18n`). English is the reference dictionary. The other locales are typed against it, so a missing string is a compile error, and a test checks that every string exists and is non-empty in every language. Plurals use `Intl.PluralRules` ("1 удар / 3 удара / 5 ударов"), dates and decimals use `Intl` formatting (5.4 in English and Chinese, 5,4 in Russian and Azerbaijani), and `<html lang>` follows the choice for screen readers and CJK font selection. The punch numbering 1–6 is the same in every gym in the world, so combinations read the same in all four languages.

## Accuracy

Measured on real phone footage against hand labels (`research/labels.json`), frame by frame, with the same code the app runs:

```bash
npm run eval
```

| Clip                      | Athlete's count     | Hand labels (sure + unsure) | v2 found | **v2.1 found** | v2.1 recall | v2.1 precision | v2.1 F1 (v2)    |
| ------------------------- | ------------------- | --------------------------- | -------- | -------------- | ----------- | -------------- | --------------- |
| 1 — 10 s, side view       | 26                  | 24 + 6                      | 29       | **30**         | 100 %       | 92 %           | **0.96** (0.92) |
| 3 — 19 s, side view, fast | "many more than 28" | 38 + 20                     | 46       | **42**         | 84 %        | 82 %           | **0.83** (0.80) |

(v1 F1 on the same frames: 0.86 and 0.75. Detections on "unsure" moments count neither way. Pose model: MediaPipe Full. With Heavy, v2.1 scores 0.86 and 0.76; averaging both models gave no gain worth doubling the cost.)

**How v2.1 was tuned, and how far to trust it.** `npx tsx research/tune.ts` replays both clips under 3,456 combinations of the detector's settings. With only two clips the risk is fitting them rather than boxing, so it also chooses settings on one clip and scores them on the other: that leave-one-out gain is small (+0.01 F1 on the unseen clip). v2.1 therefore takes only the three changes that every top combination shared and that improve both clips: the retraction that ends a punch (0.05 → 0.04 of extension), the extension smoothing window (50 → 70 ms) and the "punch must start above the chest" line (0.45 → 0.55 of shoulder-to-hip). The honest accuracy figure for new footage waits for the gym recordings in the roadmap.

| Synthetic tests                             | Result                                      |
| ------------------------------------------- | ------------------------------------------- |
| Scripted round, 60 fps, all six punch types | ≥ 95 % recall, 100 % precision (unit tests) |
| Same, 30 fps with 4 mm landmark noise       | ≥ 90 % recall, ≥ 95 % precision             |

**Limits.** The labelled clips were filmed from the side and from behind, where one arm is hidden by the body: no pose model sees it reliably. That is why the app now opens with a camera set-up guide (front, 30° angle, chest height). Uppercuts with a deeply bent elbow are detected less reliably than straights and hooks. A trained classifier on labelled gym footage is the next step.

### Labelling tool (v0.4)

Accuracy can only be as good as the ground truth, so labelling is part of the app (**Labels** tab):

- Open a video, play it at 0.25× or step frame by frame (the frame rate is measured from the decoded frames), and press **1–6** at the moment of full extension: the boxing number gives hand and type (1 jab, 2 cross, 3–4 hooks, 5–6 uppercuts). **X** marks a punch whose hand is unclear, **Shift** marks a moment as unsure (ignored when scoring), **Del** removes, **Ctrl Z** undoes. On touch screens the same keys are buttons.
- Labels save on the device as you go and export as `*.labels.json` (`format: "boxvision.labels"`).
- Analyse the same video and the report adds **Accuracy against your labels**: punches found (recall), detections correct (precision), hand and type accuracy, the times of every miss and extra detection, and a type confusion matrix. The labeller then shows the detector's punches on a second track under yours.
- Exported files dropped into `research/labels/` are picked up by `npm run eval`, which uses the same scoring code (`src/core/evaluation.ts`) as the app.

### Research pipeline

```bash
# 1. Frame-exact pose extraction, every frame, any model (Python 3.12, mediapipe, opencv)
python research/extract_landmarks.py data/raw/clip.mp4 --model full
# 2. Replay through the app's analyser and list every punch
npx tsx research/replay.ts data/raw/landmarks/clip.full.json
# 3. Score against hand labels
npm run eval
```

Footage and landmarks stay in `data/raw/` (git-ignored: they show real people).

## Run it

Requires Node.js 20.19+.

```bash
npm install
npm run assets   # copies the MediaPipe runtime and downloads the pose models into public/
npm run dev      # http://localhost:5173
```

```bash
npm run check    # typecheck + lint + format + unit tests
npm run build    # static site in dist/; the app works from any sub-path, the search pages (scripts/pages.ts) from the domain root
```

The camera needs HTTPS or `localhost`. During development, `?video=/path/to/clip.mp4` loads a local video without the file picker.

## Engineering notes

- **Self-hosted model and runtime.** No CDN is contacted at runtime. Google endpoints are unreachable from mainland China, where this project will be reviewed.
- **Pure core.** `src/core` has no DOM dependencies: the analyser takes frames and returns events, deterministically. That is what makes it testable and lets recorded sessions be re-analysed.
- **Real-time loop outside React.** The 60 fps work (inference, filtering, drawing) lives in `AnalysisController`. React receives throttled snapshots at 10 Hz.
- **Video file analysis.** A recorded video is played at ¼ speed, and pose detection runs inside `requestVideoFrameCallback`. Each frame is stamped with its own media time, not the clock at render time. That difference showed up as speed noise. Before each run the MediaPipe tracker is recreated and given media-time timestamps, so its smoothing doesn't depend on the wall clock. If the browser still skips frames, playback slows down again (down to 1/16×) and the report states how many were skipped. Seeking frame by frame would be exact, but phone videos have sparse keyframes and every seek re-decodes from the last one, at about 1 frame per second. Exact decoding with WebCodecs is on the roadmap.
- **Robust to bad input.** Landmarks outside the frame (MediaPipe extrapolates hidden limbs) are ignored. Physically impossible speeds (> 12 m/s) are treated as tracking glitches. A duplicated frame is skipped rather than read as time going backwards. Framing problems ("step back", "face the camera") are shown live.
- **Privacy.** Video never leaves the browser, and the built app can't send anything anywhere: a Content-Security-Policy allows network requests to its own origin only. (Testing it showed the MediaPipe library trying to post usage logs to a Google endpoint; the policy blocks that.) The coach's recorded voice plays from the app's own files; a device voice, if chosen instead, may be synthesized online (Edge's "Natural" voices are, which the settings say). Recorded footage of people in the gym is git-ignored (`data/raw/`).
- **Accessibility.** Checked with axe-core on every screen in all four languages (no violations). Keyboard operable (Space starts and stops a round; focus moves to each view's heading), visible focus rings, `prefers-reduced-motion` respected, colour never the only cue (icon + text), WCAG AA contrast, table views for every chart. The labeller's timeline is mouse-only; its label list is the keyboard way to the same moments.

## Project structure

```
src/
  core/      analysis: filters, punch detector, guard monitor, summary, synthetic athlete (+ tests)
  pose/      MediaPipe wrapper
  app/       real-time controller, overlay drawing, audio cues, settings, local stores
  ui/        React components: stage, live panel, settings, report, charts, labeller
  i18n/      dictionaries (az, ru, en, zh) with plural rules
research/    pose extraction, replay and evaluation against hand labels
scripts/     asset preparation, coach voice generation
docs/        screenshots
```

## Roadmap

1. Record and hand-label 300–500 punches in the gym (filming guide: `docs/filming-guide.ru.md`). Measure count accuracy against a coach.
2. Replace rule-based typing with a classifier trained on landmark sequences (scikit-learn, then a small 1D CNN), and report a confusion matrix.
3. Decode video files with WebCodecs (every frame, no playback) for bit-for-bit reproducible file analysis.
4. Compare pose models (MediaPipe Full vs Heavy vs RTMPose) on the same labelled clips.
5. Test with 5–10 boxers from the gym and collect coach feedback.

## Author

Jamil Faraj, Baku. Built as part of a computer science portfolio.

Code: MIT licence. Pose estimation: MediaPipe © Google, Apache License 2.0.
