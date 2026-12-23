import { dec } from './number';
import { plural } from './plural';
import type { Recommendation, RoundFocus } from '../core/programs';
import type { HandRole, PunchKind } from '../core/types';

/**
 * English, the reference dictionary: every other locale must have exactly this shape
 * (enforced by the `Messages` type). `**text**` marks emphasis in guide copy.
 */
const KIND = { straight: 'Straight', hook: 'Hook', uppercut: 'Uppercut' };
const ROLE = { lead: 'Lead', rear: 'Rear' };

/** Course lessons (core/course.ts) by id: title, task, how to do it. */
const LESSON_TEXT = {
  stance: {
    title: 'Stance and guard',
    task: 'Move in your stance and throw easy jabs: 10 or more. After each one the glove goes straight back to the cheek.',
    points: [
      'Feet shoulder-width apart, lead foot forward, knees soft.',
      'Gloves at the cheekbones, elbows in to cover the body.',
      'Chin down, eyes over the gloves.',
    ],
  },
  handsHome: {
    title: 'Hands home',
    task: 'Jab and cross at an easy pace. A punch isn’t over until the glove is back at your face.',
    points: [
      'The glove comes back along the line it went out.',
      'The other hand stays up while one punches.',
      'Out fast, back faster.',
    ],
  },
  jab: {
    title: 'The jab (1)',
    task: 'Throw only jabs with the lead hand: 20 or more.',
    points: [
      'Straight out from the cheek; turn the fist over at the end.',
      'A small step with the lead foot adds reach.',
      'The rear glove stays at the chin.',
    ],
  },
  doubleJab: {
    title: 'Double jab',
    task: 'The coach calls “one” or “one-one”. Answer with exactly that many jabs.',
    points: [
      'The second jab starts when the first is halfway back.',
      'Don’t drop the hand between the two.',
      'React to the voice, not before it.',
    ],
  },
  fastJab: {
    title: 'Fast jab',
    task: 'Snap jabs as fast as you can, 30 or more, without dropping the guard.',
    points: [
      'Keep the arm loose until the last moment, then snap.',
      'Breathe out sharply on every punch.',
      'Speed is the return as much as the punch.',
    ],
  },
  cross: {
    title: 'The cross (2)',
    task: 'Throw only crosses with the rear hand: 20 or more.',
    points: [
      'Push off the rear foot and turn the hip and shoulder.',
      'The rear heel lifts as you punch.',
      'The lead glove covers the chin.',
    ],
  },
  oneTwo: {
    title: 'One-two',
    task: 'The coach calls 1, 2 or 1-2. Answer with the right hands, in order.',
    points: [
      'Jab first; the cross goes as the jab comes back.',
      'Both punches travel the same line.',
      'Back to the guard after the two.',
    ],
  },
  oneTwoFree: {
    title: 'One-two on your own',
    task: 'A minute and a half of 1-2s at your own rhythm: 12 or more, guard up between them.',
    points: [
      'Move between combinations: a step in, a step out.',
      'Count in your head: one-two, reset.',
      'Hands stay up while you move.',
    ],
  },
  leadHook: {
    title: 'Lead hook (3)',
    task: 'Throw lead hooks: 15 or more. Elbow up, arm bent at a right angle.',
    points: [
      'Turn on the lead foot: the hook comes from the hips.',
      'Elbow at shoulder height, forearm level.',
      'A short punch: the glove doesn’t swing wide.',
    ],
  },
  oneTwoThree: {
    title: 'One-two-three',
    task: 'The coach calls 1-2 and 1-2-3. Finish with the lead hook.',
    points: [
      'The cross turns you; the hook turns you back.',
      'The rear glove stays at the chin during the hook.',
      'Three punches, then back to the guard.',
    ],
  },
  rearHook: {
    title: 'Rear hook (4)',
    task: 'Throw rear hooks: 15 or more.',
    points: [
      'Turn on the rear foot, heel up.',
      'Elbow up, arm bent, a short arc.',
      'The lead glove covers the chin.',
    ],
  },
  uppercuts: {
    title: 'Uppercuts (5, 6)',
    task: 'Throw uppercuts with both hands: 15 or more.',
    points: [
      'Bend the knees a little, then drive up from the legs.',
      'Palm towards you; the glove rises under the target’s chin.',
      'Don’t drop the glove to the waist first: that shows it coming.',
    ],
  },
  uppercutCombo: {
    title: 'Uppercut combinations',
    task: 'The coach calls 6-3-2, 5-2 and 1-6-3. Answer in order.',
    points: [
      'The uppercut opens the way for the hook.',
      'Stay compact: elbows close to the body.',
      'Finish with a straight punch and reset.',
    ],
  },
  coachCombos: {
    title: 'The coach’s combinations',
    task: 'A minute and a half of the coach’s full combinations. Answer 60% of them right.',
    points: [
      'Hear the whole call before you start.',
      'Hands back to the guard between combinations.',
      'Breathe out on every punch.',
    ],
  },
  finalRound: {
    title: 'Final round',
    task: 'Two minutes of everything: 50 punches a minute, 20 combinations, guard up, hands back fast.',
    points: [
      'Mix straight punches, hooks and uppercuts.',
      'Move between combinations.',
      'Keep it up to the bell.',
    ],
  },
};

export const en = {
  meta: {
    /** BCP 47 tag for speech synthesis and Intl. */
    lang: 'en-US',
    name: 'English',
    title: 'BoxVision — AI boxing coach in your browser',
  },
  app: {
    onDevice: 'On-device',
    privacy: ' · video never leaves this browser',
    footer: 'BoxVision · built by Jamil Faraj · pose estimation by MediaPipe (Apache-2.0)',
    language: 'Language',
    train: 'Train',
    history: 'History',
    today: 'Today',
    course: 'Course',
    progress: 'Progress',
    label: 'Labels',
    controls: 'Round controls and live statistics',
    nav: 'Sections',
  },
  units: { mps: 'm/s', sec: 's', minShort: 'min', min: (n: number) => `${n} min` },
  punch: {
    kind: (k: PunchKind) => KIND[k],
    role: (r: HandRole) => ROLE[r],
    hand: (r: HandRole) => `${ROLE[r]} hand`,
    /** Boxing shorthand: lead straight = jab, rear straight = cross. */
    name: (r: HandRole, k: PunchKind) =>
      k === 'straight' ? (r === 'lead' ? 'Jab' : 'Cross') : `${ROLE[r]} ${KIND[k].toLowerCase()}`,
    count: (n: number) => plural('en', n, { one: '# punch', other: '# punches' }),
  },
  source: {
    camera: 'Camera',
    file: 'Video',
    demo: 'Demo',
    cameraLong: 'Live camera',
    fileLong: 'Video file',
    demoLong: 'Synthetic demo',
  },
  stage: {
    label: 'Camera view',
    timeRemaining: 'Time remaining',
    timeElapsed: 'Time elapsed',
    handsUp: (hand: string) => `Hands up · ${hand.toLowerCase()}`,
    progress: 'Video analysis progress',
    setupTitle: 'Set up your round',
    steps: [
      'Put the phone 2–3 m away, facing you at a slight angle.',
      'Keep your head, both arms and hips in frame.',
      'Use good light; 60 fps video catches fast punches best.',
    ],
    useCamera: 'Use camera',
    analyzeVideo: 'Analyze a video',
    tryDemo: 'Try the demo',
    loadingModel: 'Loading pose model…',
    modelFailed: (msg: string) => `The pose model failed to load: ${msg}`,
    tryAgain: 'Try again',
    quality: {
      none: 'No athlete in frame',
      good: 'Athlete tracked',
      partial: 'Step back — keep both arms in frame',
      faceHidden: 'Face the camera to check your guard',
    },
    remove: { camera: 'Turn off the camera', file: 'Remove the video', demo: 'Close the demo' },
    demoChip: 'Synthetic demo',
  },
  panel: {
    input: 'Input',
    inputLabel: 'Input source',
    guide: 'Set-up guide',
    start: { camera: 'Start round', file: 'Analyze video', demo: 'Start demo round' },
    stop: 'Stop round',
    space: 'Space',
    thisRound: 'This round',
    live: 'Live',
    elapsed: (clock: string) => `${clock} elapsed`,
    punches: 'Punches',
    perMinute: 'Per minute',
    peakSpeed: 'Peak speed',
    guardDrops: 'Guard drops',
    recent: 'Recent punches',
    emptyRunning: 'Throw a punch — it will appear here.',
    emptyIdle: 'Start a round to log punches.',
    splitLabel: (lead: number, rear: number) =>
      `Lead hand ${plural('en', lead, { one: '# punch', other: '# punches' })}, rear hand ${plural('en', rear, { one: '# punch', other: '# punches' })}`,
  },
  settings: {
    title: 'Settings',
    stance: 'Stance',
    orthodox: 'Orthodox',
    southpaw: 'Southpaw',
    sensitivity: 'Sensitivity',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    roundLength: 'Round length',
    noLimit: 'No limit',
    rounds: 'Rounds',
    oneRound: 'One round',
    rest: 'Rest between rounds',
    bell: 'Bell, 10-second clapper and round calls',
    model: 'Pose model',
    voice: 'Voice cue on dropped guard',
    mirror: 'Mirror camera',
    recordRounds: 'Record rounds for video review',
    recordHint: 'Kept in this phone’s memory only; replaced by the next round.',
    coach: 'Coach mode: calls combos',
    coachLevel: 'Combos',
    basic: 'Basic',
    advanced: 'Advanced',
    coachHint: 'Works with the live camera.',
    coachVoice: 'Coach voice',
    voiceNeural: 'BoxVision coach (neural voice)',
    voiceNeuralHint:
      'Recorded with a Microsoft neural voice and built into the app: works offline.',
    voiceAuto: 'Device voice (automatic)',
    voiceTest: 'Test voice',
    voiceNone: 'No voice for this language on this device: tones and screen only.',
    voiceHint:
      'The most natural voices are the “Natural” ones in Microsoft Edge; they are synthesized online by Microsoft.',
  },
  coach: {
    throw: 'Throw',
    hit: (ms: number) => `Hit · ${dec(ms / 1000, 2)} s`,
    partial: 'Not quite',
    miss: 'Missed',
    getReady: 'Get ready…',
  },
  report: {
    title: 'Round summary',
    skipped: (n: number) =>
      plural('en', n, { one: '# video frame skipped', other: '# video frames skipped' }),
    newRound: 'New round',
    overview: 'Overview',
    heroLabel: (total: number, perMinute: number) =>
      `${plural('en', total, { one: 'punch', other: 'punches' })} · ${perMinute} per minute`,
    peakSpeed: 'Peak speed',
    meanSpeed: 'Mean speed',
    guardDrops: 'Guard drops',
    dropsByHand: (lead: number, rear: number) => `${lead} lead · ${rear} rear`,
    fatigue: 'Speed, end vs start',
    fatigueNeeds: (n: number) => `Needs ${n}+ punches`,
    rateTitle: 'Punch rate',
    rateSubtitle: (sec: number) => `Punches per ${sec} seconds`,
    speedTitle: 'Punch speed',
    speedSubtitle: 'Peak wrist speed of each punch, m/s',
    typesTitle: 'Punch types',
    typesSubtitle: 'By hand and type',
    hand: 'Hand',
    total: 'Total',
    combosTitle: 'Combinations',
    combosSubtitle: 'Punches thrown within 0.7 s of each other',
    combosEmpty: 'No combinations yet — chain two or more punches.',
    combosLegend: '1 jab · 2 cross · 3 lead hook · 4 rear hook · 5 lead uppercut · 6 rear uppercut',
    combosCount: (n: number) => plural('en', n, { one: '# combination', other: '# combinations' }),
    longest: (n: number) => `longest: ${n} punches`,
    coachTitle: 'Coach drill',
    coachSubtitle: 'Called combinations and how you answered',
    accuracy: 'Accuracy',
    reaction: 'Mean reaction',
    best: 'Best reaction',
    called: 'Called',
    result: 'Result',
    methodTitle: 'How this is measured',
    method: {
      pose: (model: string) =>
        `**Pose.** MediaPipe Pose (${model} model) finds 33 body landmarks in each frame, on this device.`,
      punch: (sensitivity: string) =>
        `**Punch.** A fast, pronounced straightening of the arm, measured both in the image and in 3D so it works from the front and from the side (${sensitivity} sensitivity). Two arms at the same instant count once.`,
      type: '**Type.** Straight if the elbow opens past 145°, uppercut if the wrist travels mainly upwards, otherwise hook. Rule-based; a trained classifier is next.',
      guard:
        '**Guard.** A wrist below the jaw line for more than 0.5 s outside a punch counts as one drop.',
    },
  },
  charts: {
    rateLabel: 'Punches per time interval, split by lead and rear hand',
    speedLabel: 'Peak speed of every punch over the round',
    asTable: 'Show as table',
    interval: 'Interval',
    meanSpeed: 'Mean speed, m/s',
    time: 'Time',
    punch: 'Punch',
    speed: 'Speed, m/s',
    at: (clock: string) => `at ${clock}`,
    paceLabel: 'Punches per minute in each saved round',
  },
  history: {
    title: 'Training history',
    subtitle: 'Rounds are saved on this device only.',
    empty: 'No rounds yet. Finish a camera round or analyze a video and it will appear here.',
    weekTitle: 'This week',
    weekRounds: 'Rounds',
    weekPunches: 'Punches',
    weekMinutes: 'Time',
    vsLastWeek: (pct: number, up: boolean) => `${up ? '+' : '−'}${pct}% vs last week`,
    streak: 'Streak',
    days: (n: number) => plural('en', n, { one: 'day', other: 'days' }),
    streakNote: 'in a row with a round',
    streakStart: 'train today to start one',
    allTime: 'All time',
    sessions: 'Rounds',
    totalPunches: 'Punches, all time',
    bestPace: 'Best pace',
    perMin: 'per min',
    fastest: 'Fastest punch',
    paceTitle: 'Pace over time',
    paceSubtitle: 'Punches per minute, one point per round',
    date: 'Date',
    duration: 'Duration',
    punches: 'Punches',
    pace: 'Per min',
    peak: 'Peak, m/s',
    drops: 'Guard drops',
    coach: 'Coach',
    remove: 'Delete',
    removeLabel: (date: string) => `Delete round from ${date}`,
    clear: 'Clear history',
    confirmClear: 'Delete all saved rounds from this device? This cannot be undone.',
    showMore: (next: number, left: number) => `Show ${next} more (${left} left)`,
    record: 'Personal best',
  },
  programs: {
    label: 'Program',
    names: {
      lesson: 'Lesson',
      test: 'BoxVision Test',
      auto: 'Auto: picked from my rounds',
      custom: 'Your own rounds',
      fundamentals: 'Fundamentals',
      classic: 'Classic 3 × 3',
      endurance: 'Endurance 6 × 3',
      intervals: 'Speed intervals',
    },
    about: {
      lesson: 'One round of a course lesson.',
      test: 'Three one-minute rounds: speed, the coach’s combinations, all-out pace. Gives your level and five skill scores.',
      auto: 'Chooses today’s program from your recent rounds.',
      custom: 'Rounds, length and rest as you set them.',
      fundamentals:
        'For beginners: a warm-up round, then two rounds of basic combinations called by the coach.',
      classic: 'Technique, then advanced combinations, then a round 10% above your usual pace.',
      endurance:
        'Six championship rounds. From round 2, keep at least 90% of your first-round pace.',
      intervals: 'Eight 30-second bursts at 30% above your usual pace, 30 s rest.',
    },
    todayPick: 'Today',
    why: (r: Recommendation): string =>
      r.reason === 'new'
        ? `fewer than 3 full rounds saved yet (${r.fullRounds}): start with the basics`
        : r.reason === 'combosLow'
          ? `the coach’s combinations land ${Math.round(r.accuracy * 100)}% of the time: technique first`
          : r.reason === 'fade'
            ? `your pace drops ${Math.round(-r.drop * 100)}% by the last round: build endurance`
            : r.reason === 'combosGood'
              ? `${Math.round(r.accuracy * 100)}% of combinations land: time for harder ones`
              : r.reason === 'steady'
                ? 'your pace holds to the last round: now push the speed'
                : 'a balanced session: technique, combinations, pace',
    focus: (f: RoundFocus): string =>
      f.kind === 'lesson'
        ? LESSON_TEXT[f.id].title
        : f.kind === 'speed'
          ? 'Straight punches at full speed, hands back to the guard'
          : f.kind === 'burst'
            ? 'Everything you have, non-stop to the bell'
            : f.kind === 'combos'
              ? f.level === 'basic'
                ? 'Coach: basic combinations'
                : 'Coach: advanced combinations'
              : f.kind === 'pace'
                ? `Pace: ${Math.round((f.factor - 1) * 100)}% above your usual`
                : f.kind === 'hold'
                  ? `Hold ${Math.round(f.share * 100)}% of round 1 pace`
                  : 'Free shadow boxing',
    focusShort: (f: RoundFocus): string =>
      f.kind === 'lesson'
        ? LESSON_TEXT[f.id].title
        : f.kind === 'speed'
          ? 'Speed'
          : f.kind === 'burst'
            ? 'All out'
            : f.kind === 'combos'
              ? 'Combinations'
              : f.kind === 'pace'
                ? 'Pace'
                : f.kind === 'hold'
                  ? 'Hold pace'
                  : 'Free',
    target: (n: number) => `target ${n}/min`,
    paceNow: (now: number, target: number) => `${now} / ${target} per min`,
    summary: (rounds: number, total: string) => `${rounds} rounds · ${total} with rest`,
    restEach: (time: string) => `rest ${time}`,
    total: (time: string) => `${time} in total`,
    goalsMet: 'Goals met',
    goalsNote: 'pace targets, full rounds',
    goal: 'Target',
    task: 'Task',
    met: 'met',
    notMet: 'not met',
  },
  workout: {
    roundOf: (i: number, n: number) => `Round ${i} / ${n}`,
    rest: 'Rest',
    next: (i: number, n: number) => `Round ${i} of ${n} starts after the bell`,
    lastRound: (i: number, punches: number, perMin: number) =>
      `Round ${i}: ${plural('en', punches, { one: '# punch', other: '# punches' })} · ${perMin} per min`,
    startNow: 'Start now',
    finish: 'Finish workout',
    start: 'Start workout',
    startRound: (i: number) => `Start round ${i}`,
    plan: (rounds: number, round: string, rest: string) =>
      `${rounds} × ${round} rounds, ${rest} rest · bell and 10-second clapper`,
    reportTitle: (n: number) =>
      `Workout · ${plural('en', n, { one: '# round', other: '# rounds' })}`,
    roundsOf: (done: number, total: number) => `${done} of ${total} rounds`,
    cardTitle: 'Round by round',
    cardSubtitle: 'How your output held up from the first bell to the last',
    totalPunches: 'Punches, all rounds',
    avgPace: 'Average pace',
    paceChange: 'Pace change',
    speedChange: 'Speed change',
    firstToLast: 'last round vs first',
    needFull: 'needs two full rounds',
    round: 'Round',
    best: 'best',
    partial: (time: string) => `stopped at ${time}`,
    vsLast: (pct: number, up: boolean, when: string) =>
      `${pct}% ${up ? 'faster' : 'slower'} pace than your last round (${when})`,
    sameAsLast: (when: string) => `Same pace as your last round (${when})`,
  },
  labeler: {
    title: 'Punch labeling',
    subtitle: 'Mark every punch by hand to measure how accurate the counter is.',
    chooseVideo: 'Choose video',
    changeVideo: 'Another video',
    import: 'Import',
    export: 'Export',
    analyze: 'Analyze this video',
    emptyTitle: 'Label a video, then compare',
    emptyText:
      'Open a training video, play it slowly and press a key the moment each punch reaches full extension. Then analyze the same video: the report shows which punches the counter found, missed or invented. Labels are saved on this device.',
    play: 'Play',
    pause: 'Pause',
    prevFrame: 'Previous frame',
    nextFrame: 'Next frame',
    frame: (n: number) => `frame ${n}`,
    speed: 'Playback speed',
    timeline: 'Timeline',
    labelsTrack: 'Labels',
    detectorTrack: 'Detector',
    handUnknown: 'Hand unclear',
    unsure: 'unsure',
    legendMissed: 'missed',
    legendExtra: 'extra',
    tip: 'Tip: at 0.25× your reaction delay shrinks to a few hundredths of a second. For the exact moment, pause and step frame by frame.',
    padLabel: 'Mark a punch at the playhead',
    unsureNext: 'Unsure',
    close: 'Close the video (labels stay saved)',
    keysTitle: 'Keys',
    keys: [
      { key: '1 – 6', text: 'Punch by number: 1 jab, 2 cross, 3–4 hooks, 5–6 uppercuts' },
      { key: 'X', text: 'A punch, hand unclear' },
      { key: 'Shift', text: '+ key: unsure, ignored when scoring' },
      { key: 'Del', text: 'Remove the nearest label' },
      { key: '← →', text: 'One frame; with Shift, one second' },
      { key: '↑ ↓', text: 'Faster / slower' },
      { key: 'Space', text: 'Play / pause' },
      { key: 'Ctrl Z', text: 'Undo' },
    ],
    sureCount: (n: number) => plural('en', n, { one: 'punch labeled', other: 'punches labeled' }),
    unsureCount: (n: number) => plural('en', n, { one: 'unsure moment', other: 'unsure moments' }),
    vsDetector: (found: number, total: number, extra: number) =>
      `Last analysis of this video: found ${found} of ${total}, ${extra} extra.`,
    listTitle: 'Labels',
    listEmpty: 'No labels yet. Press 1–6 or X when a punch reaches full extension.',
    anyPunch: 'Punch',
    undo: 'Undo',
    undone: 'Undone',
    remove: 'Remove',
    removeLabel: (time: string) => `Remove label at ${time}`,
    removed: (time: string) => `Removed label at ${time}`,
    nothingNear: 'No label near the playhead',
    imported: (n: number) =>
      plural('en', n, { one: 'Imported # label', other: 'Imported # labels' }),
    importBad: 'This file is not a BoxVision label file.',
    importOther: (name: string) =>
      `These labels were made for “${name}”. Use them for this video anyway?`,
    importReplace: 'Replace the current labels with the imported ones?',
  },
  check: {
    title: 'Accuracy against your labels',
    subtitle: (labels: number, unsure: number) =>
      `${plural('en', labels, { one: '# labeled punch', other: '# labeled punches' })}${unsure > 0 ? `, ${unsure} unsure` : ''} · a detection within ±0.18 s counts`,
    found: 'Punches found',
    precision: 'Detections correct',
    hand: 'Hand correct',
    type: 'Type correct',
    of: (a: number, b: number) => `${a} of ${b}`,
    noData: 'not labeled',
    missed: 'Missed',
    extra: 'Extra',
    none: 'none',
    matrixTitle: 'Punch type: labeled (rows) vs detected (columns)',
    labelled: 'Labeled',
    hint: 'Label this video by hand to see how accurate the counter is on it.',
    labelIt: 'Label this video',
  },
  backup: {
    title: 'Move to another device',
    subtitle:
      'Rounds and labels live only in this browser. Save them to a file, open the file on your phone or another computer (by messenger, cable or USB stick) and import it there. Nothing is sent over the internet; importing merges, it never deletes.',
    export: 'Save to file',
    import: 'Import file',
    exported: (n: number) =>
      plural('en', n, { one: 'Saved # round to the file.', other: 'Saved # rounds to the file.' }),
    imported: (rounds: number, videos: number) =>
      `Added ${plural('en', rounds, { one: '# round', other: '# rounds' })}${videos > 0 ? ` and labels for ${plural('en', videos, { one: '# video', other: '# videos' })}` : ''}.`,
    nothingNew: 'Everything in this file is already here.',
    storageFull:
      'This browser refused to save the data (storage full or private mode). Nothing was changed permanently.',
    skipped: (n: number) =>
      plural('en', n, {
        one: '# older round did not fit: history is full.',
        other: '# older rounds did not fit: history is full.',
      }),
    notBackup: 'This is not a BoxVision backup file.',
  },
  home: {
    /** Display lines separated by \n; each language breaks its slogan its own way. */
    headline: 'Every\npunch\ncounted',
    facts: ['On-device AI', '33 body landmarks', '60 fps', 'Works offline', '0 bytes uploaded'],
    quote1: 'Your phone is the coach.',
    quote1Text: 'Pose estimation runs in the browser. No account, no server, no video upload.',
    quote2: 'Built for gyms with no signal.',
    quote2Text: 'Installs to the home screen, works offline, loads nothing from abroad.',
    open: 'Open the app',
    how: 'How it works',
    note: 'No sign-up · nothing to install · opens in your phone’s browser',
    leadTitle: 'A camera that sees every punch.',
    leadP1:
      'BoxVision turns any phone camera into a boxing coach. A pose model finds 33 body landmarks in every frame; a detector built and measured on labeled gym footage counts punches, tells a jab from a hook and times your speed.',
    leadP2:
      'Start with the BoxVision Test: three one-minute rounds give you a level and five skill scores. Then it trains your weakest skill with rounds, a bell and combinations called out loud, and retests you every two weeks to show what moved. In Azerbaijani, Russian, English and Chinese.',
    numbers: {
      f1: 'F1 on real footage',
      landmarks: 'Landmarks per frame',
      uploaded: 'Bytes uploaded',
      languages: 'Languages',
    },
    featuresLabel: 'Features',
    marquee: ['Test', 'Level', 'Coach', 'Offline', 'Progress'],
    cards: [
      {
        title: 'Your level',
        text: 'Three one-minute rounds score your guard, speed, hand return, combinations and pace from 0 to 100. Retest every two weeks.',
        tag: 'Test',
      },
      {
        title: 'Coach calls',
        text: '“One, two, three!” — the app calls a combination, watches you throw it and scores hand order and reaction.',
        tag: 'Voice',
      },
      {
        title: 'Private by design',
        text: 'A security policy lets the app talk to nobody but itself. Your rounds stay on your phone.',
        tag: '0 bytes out',
      },
      {
        title: 'Measured',
        text: 'Label your own video by hand; the report shows what the counter found, missed or invented.',
        tag: 'F1 0.92',
      },
    ],
    prev: 'Previous',
    next: 'Next',
    home: 'Home',
  },
  review: {
    open: 'Video review',
    title: 'Video review',
    subtitle: (punches: number, time: string) =>
      `${plural('en', punches, { one: '# punch', other: '# punches' })} · ${time}`,
    back: 'Back to the report',
    prevPunch: 'Previous punch',
    nextPunch: 'Next punch',
    punchOf: (i: number, n: number) => `punch ${i} of ${n}`,
    drop: 'Guard dropped',
    keys: '← → punch by punch · Space pause',
    noVideo: 'No video of this round was recorded: the review shows the skeleton only.',
  },
  share: {
    open: 'Share',
    title: 'Round card',
    send: 'Share',
    save: 'Save image',
    close: 'Close',
    saved: 'Saved to your downloads.',
    private: 'Made on your phone: the image goes nowhere until you send it.',
    making: 'Making the card',
    alt: 'Round card with the results',
    punches: (n: number) => plural('en', n, { one: 'punch', other: 'punches' }),
    favourite: (code: string) => `Favourite combination: ${code}`,
    workoutLine: (rounds: number, change: number | null) =>
      `${plural('en', rounds, { one: '# round', other: '# rounds' })}${change === null ? '' : ` · pace ${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}% first to last`}`,
    footer: 'AI on the phone · no video uploaded · boxvision',
  },
  coachNotes: {
    title: 'Coach’s notes',
    subtitle: 'From this round’s numbers: what to fix, what to try, what went well.',
    fix: 'Fix',
    tip: 'Try',
    good: 'Good',
    drill: 'Drill',
    guardDrops: {
      title: 'Keep your hands up',
      body: (count: number, hand: string) =>
        `Your guard dropped ${plural('en', count, { one: 'once', other: '# times' })}, mostly the ${hand}.`,
      drill:
        'After every punch, bring the glove straight back to your chin. One round of slow 1-2s, saying “back” on every return.',
    },
    handsOut: {
      title: 'Bring the hand back',
      body: (pct: number, sec: string) =>
        `After ${pct}% of your punches the hand stayed out longer than 0.35 s (typical return: ${sec} s). A hand left out is how the counter lands.`,
      drill:
        'One round of 1-2 with the snap back: the glove returns to the chin as fast as it went out. A partner taps your head whenever a hand stays out.',
    },
    guardSolid: {
      title: 'Guard held',
      body: (min: number) =>
        `No guard drops in ${plural('en', min, { one: '# minute', other: '# minutes' })}.`,
      drill: 'Next: the same round at a higher pace. Tired hands are the test.',
    },
    leadOnly: {
      title: 'Use the rear hand too',
      body: (pct: number) =>
        `${pct}% of your punches came from the lead hand. The rear hand carries the power.`,
      drill: 'One round of 1-2, 1-1-2 and 1-2-3: every jab followed by a cross.',
    },
    rearHeavy: {
      title: 'Start with the jab',
      body: (pct: number) =>
        `${pct}% of your punches came from the rear hand. Without a jab, the power shot is easy to see coming.`,
      drill: 'One round where every combination starts with the jab: 1-2, 1-1-2, 1-2-1.',
    },
    straightsOnly: {
      title: 'Add hooks and uppercuts',
      body: (pct: number) =>
        `${pct}% of your punches were straights. Mixed angles are harder to read.`,
      drill: 'Shadow box 1-2-3, 1-6-3 and 2-3-2.',
    },
    singles: {
      title: 'Put punches together',
      body: (pct: number) => `${pct}% of your punches were thrown one at a time.`,
      drill: 'For one round, throw nothing alone: at least two punches, then move.',
    },
    combosGood: {
      title: 'Good combinations',
      body: (n: number, code: string) => `Your longest combination was ${n} punches (${code}).`,
      drill: 'Next: finish every combination with a step out to the side.',
    },
    paceFade: {
      title: 'Your pace faded',
      body: (pct: number) =>
        `In the last third of the round you threw ${pct}% fewer punches than in the first.`,
      drill: 'Start the round a little calmer, or build up with the Endurance program.',
    },
    speedFade: {
      title: 'Your punches slowed down',
      body: (pct: number) =>
        `Mean punch speed fell ${pct}% from the start of the round to the end.`,
      drill: 'Speed intervals: 30 seconds all-out, 30 seconds rest.',
    },
    workoutFade: {
      title: 'Output dropped across the rounds',
      body: (pct: number) => `From the first full round to the last, your pace fell ${pct}%.`,
      drill: 'Endurance 6 × 3 asks for 90% of round one; build up to it.',
    },
    idleGap: {
      title: 'Don’t stand still',
      body: (sec: number, at: string) => `${sec} seconds without a punch from ${at}.`,
      drill: 'Keep a jab working while you move: waiting gives the round away.',
    },
    paceUp: {
      title: 'Faster than last time',
      body: (pct: number) => `Your pace is ${pct}% higher than in your previous round.`,
      drill: 'Hold this pace and add one more round.',
    },
    paceDown: {
      title: 'Slower than last time',
      body: (pct: number) => `Your pace is ${pct}% lower than in your previous round.`,
      drill: 'Set a target: the Classic program puts a pace number on round 3.',
    },
    drillLow: {
      title: 'Right hand first, then speed',
      body: (pct: number) => `You hit ${pct}% of the coach’s combinations.`,
      drill: 'Basic combinations, slower: get the hand order right before going fast.',
    },
    reactionSlow: {
      title: 'React faster',
      body: (sec: string) => `Your mean reaction to a call was ${sec} s.`,
      drill: 'Move on the first sound of the call, not after hearing all of it.',
    },
    drillGood: {
      title: 'Sharp on the calls',
      body: (pct: number) => `You hit ${pct}% of the coach’s combinations.`,
      drill: 'Switch the coach to advanced combinations.',
    },
    speedRecord: {
      title: 'New speed record',
      body: (speed: string) => `Fastest punch: ${speed} m/s, your best so far.`,
      drill: 'Speed fades with fatigue: check it again in your last round.',
    },
    tooShort: {
      title: 'Too short for advice',
      body: 'The coach needs at least 30 seconds and 10 punches.',
      drill: 'Start a 1-minute round.',
    },
  },
  guide: {
    eyebrow: (i: number, n: number) => `Camera set-up · ${i} of ${n}`,
    steps: [
      {
        title: 'Where to put the phone',
        points: [
          'Put the phone **2–3 m** away, turned about **30°** towards your lead shoulder.',
          '**Not from behind**: your body hides both arms.',
          '**Not straight from the side**: the far arm disappears behind you.',
        ],
      },
      {
        title: 'How high and how far',
        points: [
          'Raise the phone to about **chest height** (1.2–1.4 m), lens level.',
          'Use a tripod, or lean the phone against something solid. A moving camera looks like moving punches.',
        ],
      },
      {
        title: 'What must be in the picture',
        points: [
          'Head, **both arms at full reach** and your hips must stay inside the frame.',
          'Throw a long jab once and check your glove doesn’t leave the picture.',
        ],
      },
      {
        title: 'Light and video settings',
        points: [
          'Face the light. A bright window behind you turns you into a silhouette.',
          'Record in **landscape** at **60 fps** if your phone allows it: fast punches blur at 30.',
        ],
      },
    ],
    art: {
      goodView: 'In front, 30° to the side',
      goodNote: 'both arms visible',
      behindView: 'From behind',
      behindNote: 'the body hides the arms',
      sideView: 'Straight from the side',
      sideNote: 'the far arm is hidden',
      height: '1.2–1.4 m',
      distance: '2–3 m',
      chest: 'chest height',
      framingGood: 'Head, gloves and hips in',
      framingGoodNote: 'even with the arm straight',
      framingBad: 'Too close',
      framingBadNote: 'head and glove cut off',
      lightGood: 'Light on you',
      lightGoodNote: 'lamp or window in front',
      lightBad: 'Window behind you',
      lightBadNote: 'you become a black shape',
      fps: '60 fps',
      landscape: 'landscape',
    },
    stepsLabel: 'Guide steps',
    stepLabel: (i: number, title: string) => `Step ${i}: ${title}`,
    dontShow: 'Don’t show before every round',
    close: 'Close',
    back: 'Back',
    next: 'Next',
    startCamera: 'Start camera',
    chooseVideo: 'Choose video',
    done: 'Done',
    link: 'How to set up the camera',
  },
  skills: {
    names: {
      guard: 'Guard',
      speed: 'Speed',
      return: 'Hand return',
      combos: 'Combinations',
      pace: 'Pace & stamina',
    },
    about: {
      guard: 'How rarely your hands drop below the jaw',
      speed: 'How fast your straight punches are',
      return: 'How fast each hand comes back to the guard',
      combos: 'Throwing the combinations the coach calls',
      pace: 'Punches a minute, held to the bell',
    },
    tips: {
      guard:
        'Between punches the gloves stay at your cheekbones. Drill: a round of 1-2, touching your chin with the glove after every punch.',
      speed:
        'Speed comes from staying loose until the last moment, then snapping. Drill: Speed intervals, 30-second bursts of straight punches.',
      return:
        'A punch isn’t over until the hand is home. Drill: a round of single jabs, the glove coming back as fast as it went out.',
      combos:
        'Think in numbers: 1-2, 1-2-3, 1-1-2. Drill: Classic, where the coach calls combinations and scores every answer.',
      pace: 'Breathe out on every punch and keep the feet moving. Drill: Endurance, six rounds holding 90% of your first-round pace.',
    },
    raw: {
      guard: (n: string) => `${n} guard drops a minute`,
      speed: (v: string) => `median ${v}`,
      return: (ms: number) => `back in ${ms} ms`,
      combosCoach: (pct: number) => `${pct}% of calls answered`,
      combosShare: (pct: number) => `${pct}% of punches in combinations`,
      pace: (n: number) => `${n} punches a minute`,
    },
    notMeasured: 'not measured',
  },
  levels: { beginner: 'Beginner', amateur: 'Amateur', advanced: 'Advanced', elite: 'Elite' },
  today: {
    title: 'Today',
    newTitle: 'Find out your level',
    newIntro:
      'The BoxVision Test is three one-minute rounds in front of the camera. It gives you a level and five skill scores, and your training is built around the weakest one.',
    steps: [
      'Speed: straight punches at full speed',
      'Combinations: answer the coach’s calls',
      'Pace: everything you have, to the bell',
    ],
    takeTest: 'Take the test',
    testLength: '4 minutes with rest · camera',
    freeTraining: 'Free training',
    level: 'Your level',
    score: 'Score',
    toNext: (points: number, level: string) =>
      `${plural('en', points, { one: '# point', other: '# points' })} to ${level}`,
    topLevel: 'The top level',
    sinceLast: (delta: number) =>
      delta === 0
        ? 'same as the last test'
        : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} since the last test`,
    focusTitle: 'Today’s focus',
    focusLead: (skill: string, score: number) => `${skill}: ${score} of 100, your weakest skill.`,
    workout: (name: string) => `Today’s workout: ${name}`,
    startWorkout: 'Start workout',
    retestIn: (days: number) =>
      `Next test in ${plural('en', days, { one: '# day', other: '# days' })}`,
    retestDue: 'Two weeks have passed: retake the test and see what moved.',
    retake: 'Retake the test',
    weekTitle: 'This week',
    weekRounds: 'Rounds',
    weekPunches: 'Punches',
    streak: 'Days in a row',
    allSkills: 'All skills',
  },
  progress: {
    title: 'Progress',
    subtitle: 'Your BoxVision Test results, test after test',
    empty: 'No tests yet. Take the BoxVision Test and your skills appear here.',
    skillsTitle: 'Skills',
    latest: 'Last test',
    first: 'First test',
    overTime: 'Score over time',
    needTwo: 'The chart appears after your second test.',
    tests: 'All tests',
    date: 'Date',
    overall: 'Score',
    level: 'Level',
    delete: 'Delete',
    confirmDelete: 'Delete this test result?',
    lab: 'Lab',
    labAbout:
      'The punch labelling tool: mark punches by hand on your own video and check how accurate the counter is.',
    openLab: 'Open the labelling tool',
  },
  testResult: {
    title: 'BoxVision Test',
    incomplete:
      'The test isn’t finished: all three rounds must run to the bell, with at least 10 punches. Nothing was saved.',
    demo: 'Demo test: the result is not saved.',
    saved: 'Saved to Progress.',
    open: 'Open Progress',
  },
  course: {
    title: 'Course',
    subtitle: 'From stance to combinations: six levels, one lesson at a time',
    level: (n: number) => `Level ${n}`,
    levels: ['Stance and guard', 'Jab', 'Cross and one-two', 'Hooks', 'Uppercuts', 'Combinations'],
    progress: (done: number, total: number) => `${done} of ${total} lessons passed`,
    nextUp: 'Next lesson',
    continue: 'Continue',
    complete: 'Course complete',
    completeText: 'Every lesson is done. Keep your level up with the test and the programs.',
    state: { passed: 'Passed', skipped: 'Skipped', open: 'Open', locked: 'Locked' },
    lessonOf: (level: number, i: number, n: number) => `Level ${level} · lesson ${i} of ${n}`,
    how: 'How to do it',
    task: 'The task',
    goalsTitle: 'To pass',
    start: 'Start the lesson',
    length: (min: string) => `${min} min · camera`,
    withCoach: 'The coach calls the punches out loud: answer each call.',
    skip: 'Skip this lesson',
    skipConfirm: 'Skip this lesson? The next one opens and you can come back to it later.',
    back: 'All lessons',
    slow: 'Slow',
    normal: 'Normal',
    attempts: (n: number) => plural('en', n, { one: '# attempt', other: '# attempts' }),
    numbers: ['jab', 'cross', 'lead hook', 'rear hook', 'lead uppercut', 'rear uppercut'],
    goal: {
      punches: (count: number, which: string | null) =>
        which ? `${count} punches or more: ${which}` : `${count} punches or more`,
      share: (pct: number, which: string) => `${pct}% of your punches or more: ${which}`,
      guard: (perMin: string) => `guard drops: ${perMin} a minute at most`,
      return: (ms: number) => `hands back to the guard in ${ms} ms or faster`,
      speed: (v: string) => `median speed ${v} m/s or more`,
      drill: (pct: number) => `${pct}% of the coach’s calls answered right`,
      combos: (n: number) => `${n} combinations or more`,
      pace: (n: number) => `${n} punches a minute or more`,
    },
    result: {
      passed: 'Lesson passed',
      failed: 'Not yet: try again',
      incomplete: 'Stopped before the bell: a lesson counts only when the round runs to the end.',
      demo: 'Demo: progress is not saved.',
      you: 'you',
      notMeasured: 'not measured',
      next: 'Next lesson',
      retry: 'Try again',
      toCourse: 'All lessons',
    },
    todayTitle: 'Course',
    todayNext: (level: number, title: string) => `Level ${level}: ${title}`,
    lessons: LESSON_TEXT,
  },
  voice: {
    handsUp: ['Hands up!', 'Guard up!', 'Hands, hands!'],
    test: 'Hi, I am your coach. One, two, three!',
    /** Spoken names of punch numbers 1–6, as a coach calls them. */
    numbers: ['one', 'two', 'three', 'four', 'five', 'six'],
    round: (n: number) => `Round ${n}!`,
    lastRound: 'Last round!',
    rest: 'Rest.',
    tenSeconds: 'Ten seconds!',
    done: 'Great work!',
  },
  errors: {
    cameraBlocked:
      'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.',
    noCamera: 'No camera was found on this device.',
    cameraBusy: 'The camera is in use by another app. Close it and try again.',
    insecure: 'The camera only works over HTTPS or on localhost.',
    cameraGeneric: 'Could not start the camera.',
    videoFormat: 'This video format is not supported by the browser.',
    videoGeneric: 'Could not open this video.',
  },
};

export type Messages = typeof en;
