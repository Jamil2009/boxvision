import { dec } from './number';
import type { Recommendation, RoundFocus } from '../core/programs';
import type { HandRole, PunchKind } from '../core/types';
import type { Messages } from './en';

const KIND = { straight: 'Düz zərbə', hook: 'Yan zərbə', uppercut: 'Aperkot' };
const ROLE = { lead: 'Qabaq', rear: 'Arxa' };

/** Course lessons (core/course.ts) by id: title, task, how to do it. */
const LESSON_TEXT = {
  stance: {
    title: 'Duruş və müdafiə',
    task: 'Duruşda hərəkət et və yüngül ceblər vur: 10 və ya daha çox. Hər birindən sonra əlcək dərhal yanağa qayıdır.',
    points: [
      'Ayaqlar çiyin enində, qabaq ayaq irəlidə, dizlər yumşaq.',
      'Əlcəklər yanaq sümüklərində, dirsəklər bədəni örtür.',
      'Çənə aşağı, gözlər əlcəklərin üstündən baxır.',
    ],
  },
  handsHome: {
    title: 'Əllər evə',
    task: 'Sakit tempdə ceb və düz zərbə. Əlcək üzə qayıtmayınca zərbə bitmir.',
    points: [
      'Əlcək getdiyi xətt ilə geri qayıdır.',
      'Bir əl vuranda o biri müdafiədədir.',
      'Getmək sürətli, qayıtmaq daha sürətli.',
    ],
  },
  jab: {
    title: 'Ceb (1)',
    task: 'Yalnız qabaq əllə ceb vur: 20 və ya daha çox.',
    points: [
      'Yanaqdan düz irəli, sonda yumruq çevrilir.',
      'Qabaq ayaqla kiçik addım məsafə qazandırır.',
      'Arxa əlcək çənədə qalır.',
    ],
  },
  doubleJab: {
    title: 'İkiqat ceb',
    task: 'Məşqçi «bir» və ya «bir-bir» deyir. Düz o qədər ceblə cavab ver.',
    points: [
      'İkinci ceb birincisi yarıya qədər qayıdanda başlayır.',
      'İki zərbə arasında əli aşağı salma.',
      'Səsə reaksiya ver, əvvəlcədən yox.',
    ],
  },
  fastJab: {
    title: 'Sürətli ceb',
    task: 'Maksimum sürətlə kəskin ceblər, 30 və ya daha çox, müdafiəni salmadan.',
    points: [
      'Qol son ana qədər rahatdır, sonra kəskin zərbə.',
      'Hər zərbədə kəskin nəfəs ver.',
      'Sürət təkcə zərbə deyil, həm də qayıdışdır.',
    ],
  },
  cross: {
    title: 'Düz zərbə (2)',
    task: 'Yalnız arxa əllə düz zərbə vur: 20 və ya daha çox.',
    points: [
      'Arxa ayaqla itələ, bud və çiyni çevir.',
      'Zərbə zamanı arxa daban qalxır.',
      'Qabaq əlcək çənəni örtür.',
    ],
  },
  oneTwo: {
    title: 'Bir-iki',
    task: 'Məşqçi 1, 2 və ya 1-2 deyir. Düzgün əllərlə, düzgün ardıcıllıqla cavab ver.',
    points: [
      'Əvvəl ceb; ceb qayıdarkən düz zərbə gedir.',
      'Hər iki zərbə eyni xətt üzrə.',
      'İkilikdən sonra müdafiəyə qayıt.',
    ],
  },
  oneTwoFree: {
    title: 'Bir-iki sərbəst',
    task: 'Bir yarım dəqiqə öz ritmində ikiliklər: 12 və ya daha çox, aralarında müdafiə.',
    points: [
      'Kombinasiyalar arasında hərəkət et: addım irəli, addım geri.',
      'İçində say: bir-iki, sıfırla.',
      'Hərəkət edərkən əllər yuxarıda.',
    ],
  },
  leadHook: {
    title: 'Qabaq əllə yan zərbə (3)',
    task: 'Qabaq əllə yan zərbələr vur: 15 və ya daha çox. Dirsək yuxarı, qol düz bucaq altında bükülü.',
    points: [
      'Qabaq ayaqda dön: zərbə budlardan gəlir.',
      'Dirsək çiyin hündürlüyündə, biləkaltı üfüqi.',
      'Qısa zərbə: əlcək geniş getmir.',
    ],
  },
  oneTwoThree: {
    title: 'Bir-iki-üç',
    task: 'Məşqçi 1-2 və 1-2-3 deyir. Qabaq əllə yan zərbə ilə bitir.',
    points: [
      'Düz zərbə səni çevirir, yan zərbə geri çevirir.',
      'Yan zərbə zamanı arxa əlcək çənədə.',
      'Üç zərbə, sonra müdafiəyə.',
    ],
  },
  rearHook: {
    title: 'Arxa əllə yan zərbə (4)',
    task: 'Arxa əllə yan zərbələr vur: 15 və ya daha çox.',
    points: [
      'Arxa ayaqda dön, daban yuxarı.',
      'Dirsək yuxarı, qol bükülü, qısa qövs.',
      'Qabaq əlcək çənəni örtür.',
    ],
  },
  uppercuts: {
    title: 'Aperkotlar (5, 6)',
    task: 'Hər iki əllə aperkot vur: 15 və ya daha çox.',
    points: [
      'Bir az otur, sonra ayaqlarla yuxarı itələ.',
      'Ovuc özünə tərəf, əlcək hədəfin çənəsinin altından qalxır.',
      'Əlcəyi əvvəlcədən belə salma: zərbə görünür.',
    ],
  },
  uppercutCombo: {
    title: 'Aperkotlu kombinasiyalar',
    task: 'Məşqçi 6-3-2, 5-2 və 1-6-3 deyir. Ardıcıllıqla cavab ver.',
    points: [
      'Aperkot yan zərbəyə yol açır.',
      'Kompakt qal: dirsəklər bədənə yaxın.',
      'Düz zərbə ilə bitir və müdafiəyə qayıt.',
    ],
  },
  coachCombos: {
    title: 'Məşqçinin kombinasiyaları',
    task: 'Bir yarım dəqiqə məşqçinin tam kombinasiyaları. 60%-ə düzgün cavab ver.',
    points: [
      'Başlamazdan əvvəl əmri sonadək dinlə.',
      'Kombinasiyalar arasında əllər müdafiəyə.',
      'Hər zərbədə nəfəs ver.',
    ],
  },
  finalRound: {
    title: 'Final raundu',
    task: 'İki dəqiqə hər şey birlikdə: dəqiqədə 50 zərbə, 20 kombinasiya, müdafiə yuxarıda, əllər tez geri.',
    points: [
      'Düz, yan zərbələri və aperkotları qarışdır.',
      'Kombinasiyalar arasında hərəkət et.',
      'Zəngə qədər tempi saxla.',
    ],
  },
};

export const az: Messages = {
  meta: {
    lang: 'az-AZ',
    name: 'Azərbaycanca',
    title: 'BoxVision — brauzerdə süni intellektli boks məşqçisi',
  },
  app: {
    onDevice: 'Cihazda',
    privacy: ' · video brauzerdən çıxmır',
    footer: 'BoxVision · müəllif Jamil Faraj · poz tanıma: MediaPipe (Apache-2.0)',
    language: 'Dil',
    train: 'Məşq',
    history: 'Tarixçə',
    today: 'Bu gün',
    course: 'Kurs',
    progress: 'İnkişaf',
    label: 'İşarələmə',
    controls: 'Raundun idarəsi və statistika',
    nav: 'Bölmələr',
  },
  units: { mps: 'm/s', sec: 'san', minShort: 'dəq', min: (n: number) => `${n} dəq` },
  punch: {
    kind: (k: PunchKind) => KIND[k],
    role: (r: HandRole) => ROLE[r],
    hand: (r: HandRole) => `${ROLE[r]} əl`,
    name: (r: HandRole, k: PunchKind) =>
      k === 'straight'
        ? r === 'lead'
          ? 'Cəb'
          : 'Kross'
        : `${KIND[k]} (${ROLE[r].toLowerCase()} əl)`,
    // Azerbaijani nouns stay singular after a number.
    count: (n: number) => `${n} zərbə`,
  },
  source: {
    camera: 'Kamera',
    file: 'Video',
    demo: 'Demo',
    cameraLong: 'Canlı kamera',
    fileLong: 'Video fayl',
    demoLong: 'Sintetik demo',
  },
  stage: {
    label: 'Kamera görüntüsü',
    timeRemaining: 'Qalan vaxt',
    timeElapsed: 'Keçən vaxt',
    handsUp: (hand: string) => `Əllər yuxarı · ${hand.toLowerCase()}`,
    progress: 'Videonun təhlili',
    setupTitle: 'Raunda hazırlaşın',
    steps: [
      'Telefonu 2–3 m məsafədə, qarşıdan bir az bucaq altında qoyun.',
      'Baş, hər iki qol və omba kadrda olsun.',
      'Yaxşı işıq olsun; 60 fps video sürətli zərbələri daha yaxşı tutur.',
    ],
    useCamera: 'Kameranı aç',
    analyzeVideo: 'Videonu təhlil et',
    tryDemo: 'Demoya bax',
    loadingModel: 'Poz modeli yüklənir…',
    modelFailed: (msg: string) => `Poz modelini yükləmək alınmadı: ${msg}`,
    tryAgain: 'Yenidən cəhd et',
    quality: {
      none: 'Kadrda idmançı yoxdur',
      good: 'İdmançı izlənir',
      partial: 'Geri çəkilin — hər iki qol kadrda olsun',
      faceHidden: 'Müdafiəni yoxlamaq üçün üzünüzü kameraya çevirin',
    },
    remove: { camera: 'Kameranı söndür', file: 'Videonu çıxar', demo: 'Demonu bağla' },
    demoChip: 'Sintetik demo',
  },
  panel: {
    input: 'Mənbə',
    inputLabel: 'Video mənbəyi',
    guide: 'Kamera necə qoyulur',
    start: { camera: 'Raundu başla', file: 'Videonu təhlil et', demo: 'Demo raund' },
    stop: 'Dayandır',
    space: 'Boşluq',
    thisRound: 'Bu raund',
    live: 'Canlı',
    elapsed: (clock: string) => `${clock} keçdi`,
    punches: 'Zərbələr',
    perMinute: 'Dəqiqədə',
    peakSpeed: 'Maks. sürət',
    guardDrops: 'Müdafiə endirmələri',
    recent: 'Son zərbələr',
    emptyRunning: 'Zərbə vurun — burada görünəcək.',
    emptyIdle: 'Zərbələri saymaq üçün raundu başladın.',
    splitLabel: (lead: number, rear: number) => `Qabaq əl: ${lead} zərbə, arxa əl: ${rear} zərbə`,
  },
  settings: {
    title: 'Ayarlar',
    stance: 'Duruş',
    orthodox: 'Ortodoks',
    southpaw: 'Solaxay',
    sensitivity: 'Həssaslıq',
    low: 'Aşağı',
    medium: 'Orta',
    high: 'Yüksək',
    roundLength: 'Raundun müddəti',
    noLimit: 'Limitsiz',
    rounds: 'Raundlar',
    oneRound: 'Bir raund',
    rest: 'Raundlar arası istirahət',
    bell: 'Qonq, 10 saniyə siqnalı və elanlar',
    model: 'Poz modeli',
    voice: 'Müdafiə endiriləndə səsli xəbərdarlıq',
    mirror: 'Kameranı güzgülə',
    recordRounds: 'Video təhlil üçün raundu yaz',
    recordHint: 'Yalnız telefonun yaddaşında; növbəti raund onu əvəz edir.',
    coach: 'Məşqçi rejimi: kombinasiyaları deyir',
    coachLevel: 'Kombinasiyalar',
    basic: 'Sadə',
    advanced: 'Mürəkkəb',
    coachHint: 'Canlı kamera ilə işləyir.',
    coachVoice: 'Məşqçinin səsi',
    voiceNeural: 'BoxVision məşqçisi (neyron səs)',
    voiceNeuralHint: 'Microsoft neyron səsi ilə yazılıb və tətbiqə daxildir: internetsiz işləyir.',
    voiceAuto: 'Cihazın səsi (avtomatik)',
    voiceTest: 'Səsi yoxla',
    voiceNone: 'Bu cihazda bu dil üçün səs yoxdur: yalnız siqnal və ekran.',
    voiceHint:
      'Ən təbii səslər Microsoft Edge brauzerindəki “Natural” səslərdir; onları Microsoft internet vasitəsilə sintez edir.',
  },
  coach: {
    throw: 'Vur',
    hit: (ms: number) => `Düzgün · ${dec(ms / 1000, 2, 'az')} san`,
    partial: 'Tam deyil',
    miss: 'Buraxıldı',
    getReady: 'Hazırlaşın…',
  },
  report: {
    title: 'Raundun nəticəsi',
    skipped: (n: number) => `${n} video kadr buraxıldı`,
    newRound: 'Yeni raund',
    overview: 'Ümumi baxış',
    heroLabel: (_total: number, perMinute: number) => `zərbə · dəqiqədə ${perMinute}`,
    peakSpeed: 'Maks. sürət',
    meanSpeed: 'Orta sürət',
    guardDrops: 'Müdafiə endirmələri',
    dropsByHand: (lead: number, rear: number) => `qabaq ${lead} · arxa ${rear}`,
    fatigue: 'Sürət: son və əvvəl',
    fatigueNeeds: (n: number) => `Ən azı ${n} zərbə lazımdır`,
    rateTitle: 'Temp',
    rateSubtitle: (sec: number) => `Hər ${sec} saniyədə zərbə`,
    speedTitle: 'Zərbə sürəti',
    speedSubtitle: 'Hər zərbədə biləyin maksimal sürəti, m/s',
    typesTitle: 'Zərbə növləri',
    typesSubtitle: 'Əl və növ üzrə',
    hand: 'Əl',
    total: 'Cəmi',
    combosTitle: 'Kombinasiyalar',
    combosSubtitle: 'Bir-birindən 0,7 san ərzində vurulan zərbələr',
    combosEmpty: 'Hələ kombinasiya yoxdur — iki və daha çox zərbəni birləşdirin.',
    combosLegend:
      '1 cəb · 2 kross · 3 qabaq əllə yan · 4 arxa əllə yan · 5 qabaq əllə aperkot · 6 arxa əllə aperkot',
    combosCount: (n: number) => `${n} kombinasiya`,
    longest: (n: number) => `ən uzunu: ${n} zərbə`,
    coachTitle: 'Məşqçi rejimi',
    coachSubtitle: 'Deyilən kombinasiyalar və cavablarınız',
    accuracy: 'Dəqiqlik',
    reaction: 'Orta reaksiya',
    best: 'Ən yaxşı reaksiya',
    called: 'Əmr',
    result: 'Nəticə',
    methodTitle: 'Necə ölçülür',
    method: {
      pose: (model: string) =>
        `**Poz.** MediaPipe Pose (${model} modeli) hər kadrda bədənin 33 nöqtəsini birbaşa bu cihazda tapır.`,
      punch: (sensitivity: string) =>
        `**Zərbə.** Qolun sürətli və aydın düzəlməsi. Həm kadrda, həm 3D-də ölçülür, ona görə qarşıdan da, yandan da işləyir (həssaslıq: ${sensitivity}). Eyni anda iki qol bir zərbə sayılır.`,
      type: '**Növ.** Dirsək 145°-dən çox açılırsa — düz zərbə, bilək əsasən yuxarı gedirsə — aperkot, əks halda yan zərbə. Qaydalara əsaslanır; növbəti addım öyrədilmiş klassifikatordur.',
      guard:
        '**Müdafiə.** Zərbədən kənar biləyin 0,5 saniyədən çox çənə xəttindən aşağı qalması bir endirmə sayılır.',
    },
  },
  charts: {
    rateLabel: 'Zaman intervalları üzrə zərbələr, qabaq və arxa əl',
    speedLabel: 'Raund ərzində hər zərbənin maksimal sürəti',
    asTable: 'Cədvəl kimi göstər',
    interval: 'İnterval',
    meanSpeed: 'Orta sürət, m/s',
    time: 'Vaxt',
    punch: 'Zərbə',
    speed: 'Sürət, m/s',
    at: (clock: string) => `vaxt: ${clock}`,
    paceLabel: 'Hər saxlanmış raundda dəqiqədə zərbə sayı',
  },
  history: {
    title: 'Məşq tarixçəsi',
    subtitle: 'Raundlar yalnız bu cihazda saxlanılır.',
    empty:
      'Hələ raund yoxdur. Kamera ilə raund keçirin və ya video təhlil edin — burada görünəcək.',
    weekTitle: 'Bu həftə',
    weekRounds: 'Raundlar',
    weekPunches: 'Zərbələr',
    weekMinutes: 'Vaxt',
    vsLastWeek: (pct: number, up: boolean) => `keçən həftəyə görə ${up ? '+' : '−'}${pct}%`,
    streak: 'Seriya',
    days: () => 'gün',
    streakNote: 'ardıcıl məşqlə',
    streakStart: 'başlamaq üçün bu gün məşq edin',
    allTime: 'Bütün dövr',
    sessions: 'Raundlar',
    totalPunches: 'Bütün zərbələr',
    bestPace: 'Ən yaxşı temp',
    perMin: 'dəq-də',
    fastest: 'Ən sürətli zərbə',
    paceTitle: 'Tempin dəyişməsi',
    paceSubtitle: 'Dəqiqədə zərbə, hər raund üçün bir nöqtə',
    date: 'Tarix',
    duration: 'Müddət',
    punches: 'Zərbələr',
    pace: 'Dəq-də',
    peak: 'Maks., m/s',
    drops: 'Müdafiə endirmələri',
    coach: 'Məşqçi',
    remove: 'Sil',
    removeLabel: (date: string) => `${date} tarixli raundu sil`,
    clear: 'Tarixçəni təmizlə',
    confirmClear:
      'Bu cihazdakı bütün saxlanmış raundlar silinsin? Bunu geri qaytarmaq mümkün olmayacaq.',
    showMore: (next: number, left: number) => `Daha ${next} göstər (${left} qalıb)`,
    record: 'Şəxsi rekord',
  },
  programs: {
    label: 'Proqram',
    names: {
      lesson: 'Dərs',
      test: 'BoxVision testi',
      auto: 'Avto: raundlarıma görə seçim',
      custom: 'Öz raundlarım',
      fundamentals: 'Əsaslar',
      classic: 'Klassik 3 × 3',
      endurance: 'Dözümlülük 6 × 3',
      intervals: 'Sürət intervalları',
    },
    about: {
      lesson: 'Kursdan bir dərs raundu.',
      test: 'Hər biri bir dəqiqəlik üç raund: sürət, məşqçinin kombinasiyaları, maksimum temp. Səviyyəni və beş bacarığın qiymətini verir.',
      auto: 'Son raundlarınıza görə bugünkü proqramı seçir.',
      custom: 'Raundlar, müddət və istirahət — sizin qurduğunuz kimi.',
      fundamentals:
        'Yeni başlayanlar üçün: isinmə raundu, sonra məşqçinin dediyi əsas kombinasiyalarla iki raund.',
      classic: 'Texnika, sonra mürəkkəb kombinasiyalar, sonra adi tempinizdən 10% sürətli raund.',
      endurance:
        'Altı çempionat raundu. 2-ci raunddan başlayaraq birinci raundun tempinin ən azı 90%-ni saxlayın.',
      intervals: 'Adi tempinizdən 30% yüksək səkkiz 30 saniyəlik sıçrayış, 30 san istirahət.',
    },
    todayPick: 'Bu gün',
    why: (r: Recommendation): string =>
      r.reason === 'new'
        ? `hələ üçdən az tam raund var (${r.fullRounds}): əsaslardan başlayaq`
        : r.reason === 'combosLow'
          ? `məşqçinin kombinasiyaları ${Math.round(r.accuracy * 100)}% hallarda alınır: əvvəlcə texnika`
          : r.reason === 'fade'
            ? `son raunda qədər temp ${Math.round(-r.drop * 100)}% düşür: dözümlülük üzərində işləyək`
            : r.reason === 'combosGood'
              ? `kombinasiyaların ${Math.round(r.accuracy * 100)}%-i alınır: mürəkkəblərinə keçək`
              : r.reason === 'steady'
                ? 'temp son raunda qədər saxlanılır: indi sürəti artıraq'
                : 'balanslı məşq: texnika, kombinasiyalar, temp',
    focus: (f: RoundFocus) =>
      f.kind === 'lesson'
        ? LESSON_TEXT[f.id].title
        : f.kind === 'speed'
          ? 'Maksimum sürətlə düz zərbələr, əllər müdafiəyə qayıdır'
          : f.kind === 'burst'
            ? 'Zəngə qədər dayanmadan bütün gücünlə'
            : f.kind === 'combos'
              ? f.level === 'basic'
                ? 'Məşqçi: əsas kombinasiyalar'
                : 'Məşqçi: mürəkkəb kombinasiyalar'
              : f.kind === 'pace'
                ? `Temp: adidən ${Math.round((f.factor - 1) * 100)}% yüksək`
                : f.kind === 'hold'
                  ? `Birinci raundun tempinin ${Math.round(f.share * 100)}%-ni saxla`
                  : 'Sərbəst kölgə ilə döyüş',
    focusShort: (f: RoundFocus) =>
      f.kind === 'lesson'
        ? LESSON_TEXT[f.id].title
        : f.kind === 'speed'
          ? 'Sürət'
          : f.kind === 'burst'
            ? 'Maksimum'
            : f.kind === 'combos'
              ? 'Kombinasiyalar'
              : f.kind === 'pace'
                ? 'Temp'
                : f.kind === 'hold'
                  ? 'Tempi saxla'
                  : 'Sərbəst',
    target: (n: number) => `hədəf dəqiqədə ${n}`,
    paceNow: (now: number, target: number) => `dəqiqədə ${now} / ${target}`,
    summary: (rounds: number, total: string) => `${rounds} raund · istirahətlə ${total}`,
    restEach: (time: string) => `istirahət ${time}`,
    total: (time: string) => `cəmi ${time}`,
    goalsMet: 'Hədəflər yerinə yetirilib',
    goalsNote: 'temp hədəfləri, tam raundlar',
    goal: 'Hədəf',
    task: 'Tapşırıq',
    met: 'yerinə yetirilib',
    notMet: 'yerinə yetirilməyib',
  },
  workout: {
    roundOf: (i: number, n: number) => `Raund ${i} / ${n}`,
    rest: 'İstirahət',
    next: (i: number, n: number) => `Raund ${i} / ${n} qonqla başlayacaq`,
    lastRound: (i: number, punches: number, perMin: number) =>
      `Raund ${i}: ${punches} zərbə · dəqiqədə ${perMin}`,
    startNow: 'İndi başla',
    finish: 'Məşqi bitir',
    start: 'Məşqə başla',
    startRound: (i: number) => `Raund ${i}: başla`,
    plan: (rounds: number, round: string, rest: string) =>
      `${rounds} raund × ${round}, istirahət ${rest} · qonq və 10 san siqnalı`,
    reportTitle: (n: number) => `Məşq · ${n} raund`,
    roundsOf: (done: number, total: number) => `${total} raunddan ${done}`,
    cardTitle: 'Raundlar üzrə',
    cardSubtitle: 'İlk qonqdan sonuncuya qədər temp necə saxlanıldı',
    totalPunches: 'Bütün raundlarda zərbələr',
    avgPace: 'Orta temp',
    paceChange: 'Tempin dəyişməsi',
    speedChange: 'Sürətin dəyişməsi',
    firstToLast: 'son raund birinciyə nisbətən',
    needFull: 'iki tam raund lazımdır',
    round: 'Raund',
    best: 'ən yaxşı',
    partial: (time: string) => `dayandırılıb: ${time}`,
    vsLast: (pct: number, up: boolean, when: string) =>
      `Temp əvvəlki raunddan ${pct}% ${up ? 'yüksəkdir' : 'aşağıdır'} (${when})`,
    sameAsLast: (when: string) => `Temp əvvəlki raunddakı kimidir (${when})`,
  },
  labeler: {
    title: 'Zərbələrin işarələnməsi',
    subtitle: 'Sayğacın dəqiqliyini ölçmək üçün hər zərbəni əl ilə işarələyin.',
    chooseVideo: 'Video seçin',
    changeVideo: 'Başqa video',
    import: 'İdxal',
    export: 'İxrac',
    analyze: 'Bu videonu təhlil et',
    emptyTitle: 'Videonu işarələyin və müqayisə edin',
    emptyText:
      'Məşq videosunu açın, yavaş sürətdə oynadın və hər zərbədə qol tam açılan anda düyməni basın. Sonra eyni videonu təhlil edin: hesabat sayğacın hansı zərbələri tapdığını, buraxdığını və ya artıq saydığını göstərəcək. İşarələr bu cihazda saxlanılır.',
    play: 'Oynat',
    pause: 'Fasilə',
    prevFrame: 'Əvvəlki kadr',
    nextFrame: 'Növbəti kadr',
    frame: (n: number) => `kadr ${n}`,
    speed: 'Oynatma sürəti',
    timeline: 'Zaman xətti',
    labelsTrack: 'İşarələr',
    detectorTrack: 'Detektor',
    handUnknown: 'Əl bəlli deyil',
    unsure: 'şübhəli',
    legendMissed: 'buraxılıb',
    legendExtra: 'artıq',
    tip: 'Məsləhət: 0,25× sürətdə reaksiya gecikməniz saniyənin yüzdə birlərinə qədər azalır. Dəqiq an üçün fasilə verib kadr-kadr keçin.',
    padLabel: 'Cari kadrda zərbəni işarələ',
    unsureNext: 'Şübhəli',
    close: 'Videonu bağla (işarələr saxlanılır)',
    keysTitle: 'Düymələr',
    keys: [
      {
        key: '1 – 6',
        text: 'Nömrəyə görə zərbə: 1 cəb, 2 kross, 3–4 yan zərbələr, 5–6 aperkotlar',
      },
      { key: 'X', text: 'Zərbə, əl bəlli deyil' },
      { key: 'Shift', text: '+ düymə: şübhəli, qiymətləndirmədə nəzərə alınmır' },
      { key: 'Del', text: 'Ən yaxın işarəni sil' },
      { key: '← →', text: 'Bir kadr; Shift ilə bir saniyə' },
      { key: '↑ ↓', text: 'Daha sürətli / daha yavaş' },
      { key: 'Boşluq', text: 'Oynat / fasilə' },
      { key: 'Ctrl Z', text: 'Geri al' },
    ],
    sureCount: () => 'zərbə işarələnib',
    unsureCount: () => 'şübhəli an',
    vsDetector: (found: number, total: number, extra: number) =>
      `Bu videonun son təhlili: ${total} zərbədən ${found} tapılıb, ${extra} artıq.`,
    listTitle: 'İşarələr',
    listEmpty: 'Hələ işarə yoxdur. Qol tam açılanda 1–6 və ya X basın.',
    anyPunch: 'Zərbə',
    undo: 'Geri al',
    undone: 'Geri alındı',
    remove: 'Sil',
    removeLabel: (time: string) => `${time} anındakı işarəni sil`,
    removed: (time: string) => `${time} anındakı işarə silindi`,
    nothingNear: 'Göstəricinin yanında işarə yoxdur',
    imported: (n: number) => `${n} işarə idxal edildi`,
    importBad: 'Bu fayl BoxVision işarə faylı deyil.',
    importOther: (name: string) =>
      `Bu işarələr «${name}» üçün edilib. Yenə də bu videoya tətbiq edilsin?`,
    importReplace: 'Cari işarələr idxal edilənlərlə əvəz edilsin?',
  },
  check: {
    title: 'İşarələrinizə görə dəqiqlik',
    subtitle: (labels: number, unsure: number) =>
      `${labels} işarələnmiş zərbə${unsure > 0 ? `, ${unsure} şübhəli` : ''} · ±0,18 san daxilində aşkarlama sayılır`,
    found: 'Tapılan zərbələr',
    precision: 'Düzgün aşkarlamalar',
    hand: 'Əl düzgün',
    type: 'Növ düzgün',
    of: (a: number, b: number) => `${a} / ${b}`,
    noData: 'işarələnməyib',
    missed: 'Buraxılanlar',
    extra: 'Artıqlar',
    none: 'yoxdur',
    matrixTitle: 'Zərbə növü: işarəyə görə (sətirlər) və detektora görə (sütunlar)',
    labelled: 'İşarə',
    hint: 'Sayğacın bu videoda nə qədər dəqiq olduğunu görmək üçün onu əl ilə işarələyin.',
    labelIt: 'Bu videonu işarələ',
  },
  backup: {
    title: 'Başqa cihaza köçürmə',
    subtitle:
      'Raundlar və işarələr yalnız bu brauzerdə saxlanılır. Onları fayla yazın, faylı telefonda və ya başqa kompüterdə açın (messencer, kabel və ya fleş ilə) və orada idxal edin. İnternetə heç nə göndərilmir; idxal yalnız əlavə edir, heç nəyi silmir.',
    export: 'Fayla saxla',
    import: 'Fayldan idxal',
    exported: (n: number) => `Fayla ${n} raund saxlanıldı.`,
    imported: (rounds: number, videos: number) =>
      `Əlavə edildi: ${rounds} raund${videos > 0 ? `, ${videos} videonun işarələri` : ''}.`,
    nothingNew: 'Bu fayldakı hər şey artıq buradadır.',
    storageFull:
      'Brauzer məlumatı saxlamağa icazə vermədi (yaddaş dolub və ya gizli rejim). Heç nə daimi dəyişdirilmədi.',
    skipped: (n: number) => `${n} raund yerləşmədi: tarixçə doludur.`,
    notBackup: 'Bu, BoxVision ehtiyat nüsxə faylı deyil.',
  },
  home: {
    headline: 'Hər\nzərbə\nsayılır',
    facts: [
      'Telefonda süni intellekt',
      '33 bədən nöqtəsi',
      'Saniyədə 60 kadr',
      'İnternetsiz işləyir',
      'Buluda 0 bayt',
    ],
    quote1: 'Telefonun — məşqçin.',
    quote1Text: 'Poza tanınması brauzerdə işləyir. Hesab, server, video yükləmə yoxdur.',
    quote2: 'Siqnalsız zallar üçün.',
    quote2Text: 'Əsas ekrana quraşdırılır, oflayn işləyir, xaricdən heç nə yükləmir.',
    open: 'Tətbiqi aç',
    how: 'Necə işləyir',
    note: 'Qeydiyyatsız · quraşdırmasız · telefonun brauzerində açılır',
    leadTitle: 'Hər zərbəni görən kamera.',
    leadP1:
      'BoxVision istənilən telefonun kamerasını boks məşqçisinə çevirir. Poza modeli hər kadrda bədənin 33 nöqtəsini tapır; zalda işarələnmiş videolar üzərində qurulub yoxlanılmış detektor zərbələri sayır, cəbi yan zərbədən ayırır və sürəti ölçür.',
    leadP2:
      'BoxVision testi ilə başlayın: hər biri bir dəqiqəlik üç raund səviyyənizi və beş bacarığın qiymətini verir. Sonra tətbiq ən zəif bacarığınızı məşq etdirir — qonqla raundlar, səslə deyilən kombinasiyalar — və iki həftədən bir yenidən yoxlayır ki, nəyin artdığı görünsün. Azərbaycan, rus, ingilis və Çin dillərində.',
    numbers: {
      f1: 'Real videolarda F1',
      landmarks: 'Kadrda bədən nöqtəsi',
      uploaded: 'Göndərilən bayt',
      languages: 'Dillər',
    },
    featuresLabel: 'İmkanlar',
    marquee: ['Test', 'Səviyyə', 'Məşqçi', 'Oflayn', 'İnkişaf'],
    cards: [
      {
        title: 'Səviyyən',
        text: 'Bir dəqiqəlik üç raund müdafiəni, sürəti, əlin qayıdışını, kombinasiyaları və tempi 0-dan 100-ə qədər qiymətləndirir. Təkrar test iki həftədən bir.',
        tag: 'Test',
      },
      {
        title: 'Səsli məşqçi',
        text: '“Bir, iki, üç!” — tətbiq kombinasiyanı deyir, necə vurduğunuza baxır, əllərin ardıcıllığını və reaksiyanı qiymətləndirir.',
        tag: 'Səs',
      },
      {
        title: 'Məxfilik əsasdır',
        text: 'Təhlükəsizlik siyasəti tətbiqin özündən başqa heç kimlə əlaqə saxlamasına imkan vermir. Raundlarınız telefonda qalır.',
        tag: 'Kənara 0 bayt',
      },
      {
        title: 'Ölçülüb',
        text: 'Videonuzu əl ilə işarələyin — hesabat sayğacın nəyi tapdığını, buraxdığını və ya artıq saydığını göstərəcək.',
        tag: 'F1 0,92',
      },
    ],
    prev: 'Geri',
    next: 'İrəli',
    home: 'Əsas səhifə',
  },
  review: {
    open: 'Video təhlil',
    title: 'Video təhlil',
    subtitle: (punches: number, time: string) => `${punches} zərbə · ${time}`,
    back: 'Hesabata qayıt',
    prevPunch: 'Əvvəlki zərbə',
    nextPunch: 'Növbəti zərbə',
    punchOf: (i: number, n: number) => `zərbə ${i} / ${n}`,
    drop: 'Müdafiə endirildi',
    keys: '← → zərbədən zərbəyə · Boşluq — fasilə',
    noVideo: 'Bu raundun videosu yazılmayıb: təhlil yalnız skeleti göstərir.',
  },
  share: {
    open: 'Paylaş',
    title: 'Raund kartı',
    send: 'Göndər',
    save: 'Şəkli saxla',
    close: 'Bağla',
    saved: 'Yükləmələrə saxlanıldı.',
    private: 'Telefonunuzda hazırlanıb: siz göndərənə qədər şəkil heç yerə getmir.',
    making: 'Kart hazırlanır',
    alt: 'Nəticələrlə raund kartı',
    punches: () => 'zərbə',
    favourite: (code: string) => `Sevimli kombinasiya: ${code}`,
    workoutLine: (rounds: number, change: number | null) =>
      `${rounds} raund${change === null ? '' : ` · temp ${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}% son raunda qədər`}`,
    footer: 'Telefonda süni intellekt · video heç yerə göndərilmir · boxvision',
  },
  coachNotes: {
    title: 'Məşqçinin məsləhətləri',
    subtitle: 'Bu raundun rəqəmlərinə görə: nəyi düzəltməli, nəyi sınamalı, nə alındı.',
    fix: 'Düzəlt',
    tip: 'Sına',
    good: 'Yaxşı',
    drill: 'Tapşırıq',
    guardDrops: {
      title: 'Əlləri yuxarıda saxla',
      body: (count: number, hand: string) => `Müdafiə ${count} dəfə endi, daha çox ${hand}.`,
      drill:
        'Hər zərbədən sonra əlcəyi düz çənəyə qaytar. Yavaş “bir-iki” raundu, hər qayıdışda “geri” de.',
    },
    handsOut: {
      title: 'Əli geri qaytar',
      body: (pct: number, sec: string) =>
        `Zərbələrin ${pct}%-dən sonra əl 0,35 s-dən çox irəlidə qaldı (adətən ${sec} s-də qayıdır). İrəlidə qalan əl əks-zərbə deməkdir.`,
      drill:
        'Sürətli qayıdışla “bir-iki” raundu: əlcək çənəyə getdiyi qədər sürətlə qayıdır. Əl gecikəndə tərəf-müqabil başına toxunur.',
    },
    guardSolid: {
      title: 'Müdafiə saxlanıldı',
      body: (min: number) => `${min} dəqiqədə müdafiə bir dəfə də enmədi.`,
      drill: 'Növbəti: eyni raund daha yüksək templə. Yorğun əllər əsl sınaqdır.',
    },
    leadOnly: {
      title: 'Arxa əllə də işlə',
      body: (pct: number) => `Zərbələrin ${pct}%-i qabaq əllə. Güc arxa əldədir.`,
      drill: '1-2, 1-1-2 və 1-2-3 raundu: hər cəbdən sonra kross.',
    },
    rearHeavy: {
      title: 'Cəblə başla',
      body: (pct: number) =>
        `Zərbələrin ${pct}%-i arxa əllə. Cəb olmadan güclü zərbəni əvvəlcədən görmək asandır.`,
      drill: 'Hər kombinasiyanın cəblə başladığı raund: 1-2, 1-1-2, 1-2-1.',
    },
    straightsOnly: {
      title: 'Yan zərbələr və aperkotlar əlavə et',
      body: (pct: number) =>
        `Zərbələrin ${pct}%-i düz zərbədir. Müxtəlif bucaqlar oxunmağa çətindir.`,
      drill: 'Kölgə ilə döyüş: 1-2-3, 1-6-3 və 2-3-2.',
    },
    singles: {
      title: 'Zərbələri birləşdir',
      body: (pct: number) => `Zərbələrin ${pct}%-i tək-tək vurulub.`,
      drill: 'Bir raund tək zərbə yoxdur: ən azı iki zərbə, sonra hərəkət.',
    },
    combosGood: {
      title: 'Yaxşı kombinasiyalar',
      body: (n: number, code: string) => `Ən uzun kombinasiya: ardıcıl ${n} zərbə (${code}).`,
      drill: 'Növbəti: hər kombinasiyanı yana addımla bitir.',
    },
    paceFade: {
      title: 'Temp düşdü',
      body: (pct: number) => `Raundun son üçdə birində birincidən ${pct}% az zərbə var.`,
      drill: 'Raunda bir az sakit başla və ya “Dözümlülük” proqramı ilə məşq et.',
    },
    speedFade: {
      title: 'Zərbələr yavaşladı',
      body: (pct: number) => `Orta zərbə sürəti raundun əvvəlindən sonuna ${pct}% düşdü.`,
      drill: 'Sürət intervalları: 30 saniyə maksimum, 30 saniyə istirahət.',
    },
    workoutFade: {
      title: 'Temp raunddan raunda düşdü',
      body: (pct: number) => `Birinci tam raunddan sonuncuya temp ${pct}% düşdü.`,
      drill: '“Dözümlülük 6 × 3” birinci raundun tempinin 90%-ni tələb edir — ona tədricən çat.',
    },
    idleGap: {
      title: 'Yerində dayanma',
      body: (sec: number, at: string) => `${at} anından ${sec} saniyə zərbəsiz.`,
      drill: 'Hərəkət edərkən cəbi işlət: gözləmək raundu rəqibə verir.',
    },
    paceUp: {
      title: 'Keçən dəfədən sürətli',
      body: (pct: number) => `Temp əvvəlki raunddan ${pct}% yüksəkdir.`,
      drill: 'Bu tempi saxla və bir raund da əlavə et.',
    },
    paceDown: {
      title: 'Keçən dəfədən yavaş',
      body: (pct: number) => `Temp əvvəlki raunddan ${pct}% aşağıdır.`,
      drill: 'Hədəf qoy: “Klassik” proqramı 3-cü raundda temp hədəfi verir.',
    },
    drillLow: {
      title: 'Əvvəl düzgün əl, sonra sürət',
      body: (pct: number) => `Məşqçinin kombinasiyaları ${pct}% hallarda alındı.`,
      drill: 'Əsas kombinasiyalar, daha yavaş: əvvəl əllərin düzgün ardıcıllığı, sonra sürət.',
    },
    reactionSlow: {
      title: 'Daha tez reaksiya ver',
      body: (sec: string) => `Əmrə orta reaksiya ${sec} san.`,
      drill: 'Hərəkətə əmrin ilk səsindən başla, sonuna qədər qulaq asmadan.',
    },
    drillGood: {
      title: 'Əmrlərə dəqiq',
      body: (pct: number) => `Məşqçinin kombinasiyaları ${pct}% hallarda alındı.`,
      drill: 'Məşqçini mürəkkəb kombinasiyalara keçir.',
    },
    speedRecord: {
      title: 'Yeni sürət rekordu',
      body: (speed: string) => `Ən sürətli zərbə: ${speed} m/s, sənin ən yaxşı nəticən.`,
      drill: 'Yorğunluqla sürət düşür: son raundda onu yenidən yoxla.',
    },
    tooShort: {
      title: 'Məsləhət üçün çox qısadır',
      body: 'Məşqçiyə ən azı 30 saniyə və 10 zərbə lazımdır.',
      drill: '1 dəqiqəlik raund başla.',
    },
  },
  guide: {
    eyebrow: (i: number, n: number) => `Kameranın qurulması · ${i}/${n}`,
    steps: [
      {
        title: 'Telefonu hara qoymalı',
        points: [
          'Telefonu **2–3 m** məsafədə, qabaq çiyninizə doğru təxminən **30°** çevirib qoyun.',
          '**Arxadan yox**: bədən hər iki qolu gizlədir.',
          '**Düz yandan yox**: uzaq qol bədənin arxasında itir.',
        ],
      },
      {
        title: 'Hansı hündürlükdə və nə qədər uzaqda',
        points: [
          'Telefonu təxminən **sinə hündürlüyünə** (1,2–1,4 m) qaldırın, obyektiv düz olsun.',
          'Ştativdən istifadə edin və ya telefonu möhkəm bir şeyə söykəyin. Tərpənən kamera tərpənən zərbə kimi görünür.',
        ],
      },
      {
        title: 'Kadrda nə olmalıdır',
        points: [
          'Baş, **tam açılmış hər iki qol** və omba kadrın içində qalmalıdır.',
          'Bir uzun cəb vurun və əlcəyin kadrdan çıxmadığını yoxlayın.',
        ],
      },
      {
        title: 'İşıq və video ayarları',
        points: [
          'Üzünüzü işığa çevirin. Arxadakı parlaq pəncərə sizi siluetə çevirir.',
          'Telefon imkan verirsə, **üfüqi** və **60 fps** ilə çəkin: 30-da sürətli zərbələr bulanır.',
        ],
      },
    ],
    art: {
      goodView: 'Qarşıdan, 30° yana',
      goodNote: 'hər iki qol görünür',
      behindView: 'Arxadan',
      behindNote: 'bədən qolları gizlədir',
      sideView: 'Düz yandan',
      sideNote: 'uzaq qol görünmür',
      height: '1,2–1,4 m',
      distance: '2–3 m',
      chest: 'sinə hündürlüyü',
      framingGood: 'Baş, əlcəklər və omba kadrda',
      framingGoodNote: 'qol açılanda da',
      framingBad: 'Çox yaxın',
      framingBadNote: 'baş və əlcək kəsilib',
      lightGood: 'İşıq üzərində',
      lightGoodNote: 'lampa və ya pəncərə qarşıda',
      lightBad: 'Pəncərə arxada',
      lightBadNote: 'qara siluetə çevrilirsən',
      fps: '60 fps',
      landscape: 'üfüqi',
    },
    stepsLabel: 'Addımlar',
    stepLabel: (i: number, title: string) => `Addım ${i}: ${title}`,
    dontShow: 'Hər raunddan əvvəl göstərmə',
    close: 'Bağla',
    back: 'Geri',
    next: 'İrəli',
    startCamera: 'Kameranı aç',
    chooseVideo: 'Video seç',
    done: 'Hazırdır',
    link: 'Kamera necə qoyulur',
  },
  skills: {
    names: {
      guard: 'Müdafiə',
      speed: 'Sürət',
      return: 'Əlin qayıdışı',
      combos: 'Kombinasiyalar',
      pace: 'Temp və dözümlülük',
    },
    about: {
      guard: 'Əllərin çənədən aşağı nə qədər az düşdüyü',
      speed: 'Düz zərbələrin nə qədər sürətli olduğu',
      return: 'Hər əlin müdafiəyə nə qədər tez qayıtdığı',
      combos: 'Məşqçinin dediyi kombinasiyalar',
      pace: 'Dəqiqədə zərbələr və tempin zəngə qədər saxlanması',
    },
    tips: {
      guard:
        'Zərbələr arasında əlcəklər yanaq sümüklərində qalır. Məşq: bir raund «bir-iki», hər zərbədən sonra əlcəklə çənəyə toxun.',
      speed:
        'Sürət rahatlıqdan gəlir: əl son ana qədər sərbəstdir, sonra kəskin zərbə. Məşq: «Sürət intervalları», 30 saniyəlik düz zərbə seriyaları.',
      return:
        'Əl geri qayıtmayınca zərbə bitmir. Məşq: bir raund tək ceblər, əlcək getdiyi kimi sürətlə qayıdır.',
      combos:
        'Rəqəmlərlə düşün: 1-2, 1-2-3, 1-1-2. Məşq: «Klassik», məşqçi kombinasiyaları deyir və hər cavabı qiymətləndirir.',
      pace: 'Hər zərbədə nəfəs ver, ayaqlar hərəkətdə olsun. Məşq: «Dözümlülük», altı raund, birinci raundun tempinin 90%-ni saxla.',
    },
    raw: {
      guard: (n: string) => `dəqiqədə ${n} dəfə əl düşür`,
      speed: (v: string) => `median ${v}`,
      return: (ms: number) => `${ms} ms-də qayıdır`,
      combosCoach: (pct: number) => `əmrlərin ${pct}%-i yerinə yetirildi`,
      combosShare: (pct: number) => `zərbələrin ${pct}%-i kombinasiyalarda`,
      pace: (n: number) => `dəqiqədə ${n} zərbə`,
    },
    notMeasured: 'ölçülmədi',
  },
  levels: { beginner: 'Yeni başlayan', amateur: 'Həvəskar', advanced: 'Təcrübəli', elite: 'Elit' },
  today: {
    title: 'Bu gün',
    newTitle: 'Səviyyəni öyrən',
    newIntro:
      'BoxVision testi kamera qarşısında hər biri bir dəqiqəlik üç raunddur. O, səviyyəni və beş bacarığın qiymətini verir, məşqlər isə ən zəif bacarığın ətrafında qurulur.',
    steps: [
      'Sürət: tam sürətlə düz zərbələr',
      'Kombinasiyalar: məşqçinin əmrlərini yerinə yetir',
      'Temp: zəngə qədər bütün gücünlə',
    ],
    takeTest: 'Testdən keç',
    testLength: 'istirahətlə 4 dəqiqə · kamera',
    freeTraining: 'Sərbəst məşq',
    level: 'Səviyyən',
    score: 'Bal',
    toNext: (points: number, level: string) => `«${level}» səviyyəsinə ${points} bal qalıb`,
    topLevel: 'Ən yüksək səviyyə',
    sinceLast: (delta: number) =>
      delta === 0
        ? 'əvvəlki testdəki kimi'
        : `əvvəlki testdən ${delta > 0 ? '+' : '−'}${Math.abs(delta)}`,
    focusTitle: 'Bu günün fokusu',
    focusLead: (skill: string, score: number) => `${skill}: 100-dən ${score}, ən zəif bacarığın.`,
    workout: (name: string) => `Bu günün məşqi: «${name}»`,
    startWorkout: 'Məşqə başla',
    retestIn: (days: number) => `Növbəti test ${days} gündən sonra`,
    retestDue: 'İki həftə keçib: testi yenidən keç və nəyin dəyişdiyinə bax.',
    retake: 'Testi yenidən keç',
    weekTitle: 'Bu həftə',
    weekRounds: 'Raundlar',
    weekPunches: 'Zərbələr',
    streak: 'Ardıcıl günlər',
    allSkills: 'Bütün bacarıqlar',
  },
  progress: {
    title: 'İnkişaf',
    subtitle: 'BoxVision testinin nəticələri, testdən testə',
    empty: 'Hələ test yoxdur. BoxVision testindən keç, bacarıqların burada görünəcək.',
    skillsTitle: 'Bacarıqlar',
    latest: 'Son test',
    first: 'İlk test',
    overTime: 'Zamanla bal',
    needTwo: 'Qrafik ikinci testdən sonra görünəcək.',
    tests: 'Bütün testlər',
    date: 'Tarix',
    overall: 'Bal',
    level: 'Səviyyə',
    delete: 'Sil',
    confirmDelete: 'Bu test nəticəsi silinsin?',
    lab: 'Laboratoriya',
    labAbout:
      'İşarələmə aləti: öz videonda zərbələri əl ilə qeyd et və sayğacın nə qədər dəqiq olduğunu yoxla.',
    openLab: 'İşarələməni aç',
  },
  testResult: {
    title: 'BoxVision testi',
    incomplete:
      'Test bitmədi: hər üç raund zəngə qədər getməli və ən azı 10 zərbə olmalıdır. Heç nə saxlanmadı.',
    demo: 'Demo test: nəticə saxlanmır.',
    saved: '«İnkişaf» bölməsinə saxlanıldı.',
    open: 'İnkişafı aç',
  },
  course: {
    title: 'Kurs',
    subtitle: 'Duruşdan kombinasiyalara: altı səviyyə, dərs-dərs',
    level: (n: number) => `Səviyyə ${n}`,
    levels: [
      'Duruş və müdafiə',
      'Ceb',
      'Düz zərbə və ikilik',
      'Yan zərbələr',
      'Aperkotlar',
      'Kombinasiyalar',
    ],
    progress: (done: number, total: number) => `${total} dərsdən ${done}-i keçilib`,
    nextUp: 'Növbəti dərs',
    continue: 'Davam et',
    complete: 'Kurs bitdi',
    completeText: 'Bütün dərslər keçilib. Səviyyəni test və proqramlarla saxla.',
    state: { passed: 'Keçilib', skipped: 'Buraxılıb', open: 'Açıq', locked: 'Bağlı' },
    lessonOf: (level: number, i: number, n: number) => `Səviyyə ${level} · dərs ${i}/${n}`,
    how: 'Necə etməli',
    task: 'Tapşırıq',
    goalsTitle: 'Keçmək üçün',
    start: 'Dərsə başla',
    length: (min: string) => `${min} dəq · kamera`,
    withCoach: 'Məşqçi zərbələri səslə deyir: hər əmrə cavab ver.',
    skip: 'Dərsi burax',
    skipConfirm: 'Dərs buraxılsın? Növbəti açılacaq, buna sonra qayıda bilərsən.',
    back: 'Bütün dərslər',
    slow: 'Yavaş',
    normal: 'Normal',
    attempts: (n: number) => `${n} cəhd`,
    numbers: [
      'ceb',
      'düz zərbə',
      'qabaq əllə yan',
      'arxa əllə yan',
      'qabaq əllə aperkot',
      'arxa əllə aperkot',
    ],
    goal: {
      punches: (count: number, which: string | null) =>
        which ? `${count} və ya daha çox zərbə: ${which}` : `${count} və ya daha çox zərbə`,
      share: (pct: number, which: string) => `zərbələrin ən azı ${pct}%-i: ${which}`,
      guard: (perMin: string) => `müdafiənin düşməsi: dəqiqədə ən çox ${perMin}`,
      return: (ms: number) => `əllər müdafiəyə ${ms} ms və ya daha tez qayıdır`,
      speed: (v: string) => `median sürət ${v} m/s və ya çox`,
      drill: (pct: number) => `məşqçinin əmrlərinin ${pct}%-i düzgün`,
      combos: (n: number) => `${n} və ya daha çox kombinasiya`,
      pace: (n: number) => `dəqiqədə ${n} və ya daha çox zərbə`,
    },
    result: {
      passed: 'Dərs keçildi',
      failed: 'Hələ yox: yenidən cəhd et',
      incomplete: 'Zəngdən əvvəl dayandırıldı: dərs yalnız raund sona çatanda sayılır.',
      demo: 'Demo: irəliləyiş saxlanmır.',
      you: 'səndə',
      notMeasured: 'ölçülmədi',
      next: 'Növbəti dərs',
      retry: 'Yenidən',
      toCourse: 'Bütün dərslər',
    },
    todayTitle: 'Kurs',
    todayNext: (level: number, title: string) => `Səviyyə ${level}: ${title}`,
    lessons: LESSON_TEXT,
  },
  voice: {
    handsUp: ['Əllər yuxarı!', 'Müdafiəni saxla!', 'Əllər, əllər!'],
    test: 'Salam, mən sənin məşqçinəm. Bir, iki, üç!',
    numbers: ['bir', 'iki', 'üç', 'dörd', 'beş', 'altı'],
    round: (n: number) => `Raund ${n}!`,
    lastRound: 'Son raund!',
    rest: 'İstirahət.',
    tenSeconds: 'On saniyə!',
    done: 'Əla iş!',
  },
  errors: {
    cameraBlocked:
      'Kameraya giriş bloklanıb. Brauzer ayarlarında bu sayt üçün kameraya icazə verin və yenidən cəhd edin.',
    noCamera: 'Bu cihazda kamera tapılmadı.',
    cameraBusy: 'Kameradan başqa tətbiq istifadə edir. Onu bağlayın və yenidən cəhd edin.',
    insecure: 'Kamera yalnız HTTPS və ya localhost üzərində işləyir.',
    cameraGeneric: 'Kameranı açmaq alınmadı.',
    videoFormat: 'Brauzer bu video formatını dəstəkləmir.',
    videoGeneric: 'Videonu açmaq alınmadı.',
  },
};
