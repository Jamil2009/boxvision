/**
 * Texts of the static pages (scripts/pages.ts) that the app's dictionaries don't already have:
 * titles, descriptions and introductions. Lessons, skills, goals and the camera guide come from
 * src/i18n, so the pages and the app never disagree.
 */
import type { Locale } from '../src/i18n/locales';

/** Course levels 1–6 in order. */
export const LEVEL_PAGES = [
  'stance',
  'jab',
  'cross',
  'hooks',
  'uppercuts',
  'combinations',
] as const;
export type LevelPage = (typeof LEVEL_PAGES)[number];
export type PageId = 'home' | 'test' | 'counter' | 'course' | LevelPage;

export interface PageText {
  /** Short name in menus and lists. */
  nav: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
}

export interface Texts {
  openApp: string;
  takeTest: string;
  startCourse: string;
  more: string;
  author: string;
  pages: Record<PageId, PageText>;
  /** Why this punch matters, one short paragraph a level. */
  why: { title: string; text: Record<LevelPage, string> };
  lesson: string;
  nextLevel: string;
  numbersTitle: string;
  numbersText: string;
  test: {
    rounds: string;
    skills: string;
    skillsText: string;
    skillCol: string;
    zeroCol: string;
    fullCol: string;
    /** The two ends of each skill's scale. */
    anchors: Record<'guard' | 'speed' | 'return' | 'combos' | 'pace', [string, string]>;
    levels: string;
    levelsText: string;
    points: (from: number, to: number) => string;
    improve: string;
  };
  counter: {
    how: string;
    accuracy: string;
    accuracyText: string[];
    camera: string;
    privacy: string;
    privacyText: string;
    reportAlt: string;
    reportCaption: string;
  };
}

export const TEXTS: Record<Locale, Texts> = {
  en: {
    openApp: 'Open BoxVision',
    takeTest: 'Take the test',
    startCourse: 'Start the course',
    more: 'More from BoxVision',
    author: 'Made by',
    pages: {
      home: {
        nav: 'AI boxing coach',
        title: 'Free AI boxing coach in your browser: test, lessons, punch counter',
        description:
          'BoxVision is a free AI boxing coach that works through your phone camera: a skill test with your level, 15 lessons from stance to combinations, and a punch counter. No sign-up.',
        h1: 'A free AI boxing coach in your browser',
        lead: 'Stand in front of your phone camera and BoxVision counts your punches, measures their speed, watches your guard and calls combinations out loud. It is free, needs no account and works offline.',
      },
      test: {
        nav: 'Boxing skill test',
        title: 'Boxing skill test: find out your level in 4 minutes',
        description:
          'A free boxing test through your phone camera: three one-minute rounds give you a level from beginner to elite and scores for guard, speed, hand return, combinations and pace.',
        h1: 'Boxing test: what is your level?',
        lead: 'Three one-minute rounds in front of your phone camera give you a score out of 100, a level and five skill scores. With rest it takes 4 minutes.',
      },
      counter: {
        nav: 'Punch counter',
        title: 'Punch counter app for shadow boxing: count punches with your camera',
        description:
          'Count punches with your phone camera, no sensors or gloves needed. BoxVision tells jabs, hooks and uppercuts apart, measures speed and guard. How it works and how accurate it is.',
        h1: 'Count your punches with a phone camera',
        lead: 'BoxVision counts every punch you throw at the air or the bag and tells which hand and which punch it was. No sensors: it only needs a phone camera, or a video you already have.',
      },
      course: {
        nav: 'Boxing course for beginners',
        title: 'Boxing for beginners: free course of 15 lessons at home',
        description:
          'A free boxing course to train at home: stance and guard, jab, cross, hooks, uppercuts and combinations. 15 short lessons, and the camera checks if you did it.',
        h1: 'Boxing for beginners: a course you can do at home',
        lead: 'Fifteen short lessons take you from your stance to combinations. Each one is a round of one or two minutes in front of the camera: the app counts your punches and tells you whether you passed.',
      },
      stance: {
        nav: 'Stance and guard',
        title: 'Boxing stance and guard for beginners: how to stand and hold your hands',
        description:
          'How to stand in boxing: feet, knees, elbows and gloves, and how to bring your hands back to the guard. Two short lessons you can check with your phone camera.',
        h1: 'Boxing stance and guard',
        lead: 'Every punch starts from the stance and ends in the guard. Learn these two first, and everything after them becomes easier.',
      },
      jab: {
        nav: 'Jab',
        title: 'How to throw a jab in boxing: technique and 3 drills for beginners',
        description:
          'How to throw a jab: straight from the cheek, turn the fist, bring the hand back. Then a double jab and a fast jab. Three short lessons checked by your phone camera.',
        h1: 'How to throw a jab',
        lead: 'The jab is a straight punch with the lead hand. It is the fastest punch in boxing and the one thrown most often.',
      },
      cross: {
        nav: 'Cross and one-two',
        title: 'How to throw a cross and the one-two (1-2) combination in boxing',
        description:
          'How to throw a cross with the rear hand: push off the foot, turn the hip and shoulder. Then join it to the jab: the one-two. Three short lessons for beginners.',
        h1: 'How to throw a cross and the one-two',
        lead: 'The cross is a straight punch with the rear hand. After a jab it makes the one-two, the first combination every boxer learns.',
      },
      hooks: {
        nav: 'Hooks',
        title: 'How to throw a hook in boxing: lead hook, rear hook and the 1-2-3',
        description:
          'How to throw a hook: elbow at shoulder height, arm bent, turn from the hips. Lead hook, rear hook and the 1-2-3 combination in three short lessons.',
        h1: 'How to throw a hook',
        lead: 'A hook travels in a short arc and lands from the side, around a guard that stops straight punches.',
      },
      uppercuts: {
        nav: 'Uppercuts',
        title: 'How to throw an uppercut in boxing: technique and combinations',
        description:
          'How to throw an uppercut: bend the knees, drive up from the legs, palm towards you. Then the combinations 6-3-2, 5-2 and 1-6-3. Two short lessons.',
        h1: 'How to throw an uppercut',
        lead: 'The uppercut goes up from below, between the opponent’s hands. It works at close range.',
      },
      combinations: {
        nav: 'Combinations',
        title: 'Boxing combinations by numbers: what 1-2-3 means, and drills',
        description:
          'Boxing punch numbers from 1 to 6 and combinations for beginners: 1-2, 1-2-3, 1-2-3-2, 1-6-3 and more. The app calls them out loud and checks your answer.',
        h1: 'Boxing combinations by numbers',
        lead: 'Coaches call punches by number, because “one, two, three” is faster to say than “jab, cross, lead hook”. Learn six numbers and you can follow any call.',
      },
    },
    why: {
      title: 'Why it matters',
      text: {
        stance:
          'With the feet apart and the knees soft you can move in any direction and stay balanced after a punch. Hands at the cheekbones protect the chin and have the shortest way to the target.',
        jab: 'The lead hand is the closest to the opponent, so the jab arrives first. It measures the distance, interrupts attacks and opens the way for stronger punches.',
        cross:
          'The rear hand travels further, so the whole body has time to join in: foot, hip, shoulder. That is where the power of the cross comes from, not from the arm.',
        hooks:
          'After straight punches the opponent’s gloves are in front of the face and the sides are open. The strength of a hook comes from turning the body; the arm only keeps its bent shape.',
        uppercuts:
          'When the opponent leans forward or closes the guard, straight punches hit the gloves. The uppercut passes between them, and it lifts the head for the hook that follows.',
        combinations:
          'One punch is easy to block. Two or three in a row, from different sides, make the opponent choose what to cover. That is why most training is done in combinations.',
      },
    },
    lesson: 'Lesson',
    nextLevel: 'Next level',
    numbersTitle: 'Punch numbers',
    numbersText:
      'Odd numbers are the lead hand, even numbers the rear hand. The lead hand is the left one if you stand orthodox, and the right one if you are a southpaw.',
    test: {
      rounds: 'Three rounds of one minute',
      skills: 'What the test measures',
      skillsText:
        'Each skill gets a score from 0 to 100 on a straight line between two values, so you can see exactly what to improve.',
      skillCol: 'Skill',
      zeroCol: '0 points',
      fullCol: '100 points',
      anchors: {
        guard: ['4 drops a minute', 'no drops'],
        speed: ['3 m/s', '9 m/s'],
        return: ['0.45 s', '0.15 s'],
        combos: ['no calls answered', 'every call, in 0.5 s'],
        pace: ['30 punches a minute', '150 a minute, held to the bell'],
      },
      levels: 'Boxing levels',
      levelsText:
        'The score is the average of the five skills. These levels are BoxVision’s own scale: a way to see your progress, not an official rank.',
      points: (from, to) => `${from}–${to} points`,
      improve: 'How to improve each skill',
    },
    counter: {
      how: 'How it counts',
      accuracy: 'How accurate is it?',
      accuracyText: [
        'We marked every punch by hand in two real gym videos and compared. In the first the app found all the clear punches, and 92% of its detections were right. In the second, a very fast one, it found 84%, and 82% were right.',
        'Both videos were filmed from the side, where the body hides one arm. Uppercuts with a tightly bent elbow are recognised less reliably than straights and hooks. You can check it on your own video: the app has a labelling tool.',
      ],
      camera: 'How to place the phone',
      privacy: 'Where does the video go?',
      privacyText:
        'Nowhere. The recognition runs inside your browser, the video is never uploaded, and there is no account. After the first visit it works without internet.',
      reportAlt: 'BoxVision round summary with the number of punches, speed and guard drops',
      reportCaption: 'The report after a demo round',
    },
  },
  ru: {
    openApp: 'Открыть BoxVision',
    takeTest: 'Пройти тест',
    startCourse: 'Начать курс',
    more: 'Ещё в BoxVision',
    author: 'Автор:',
    pages: {
      home: {
        nav: 'ИИ-тренер по боксу',
        title: 'Бесплатный ИИ-тренер по боксу в браузере: тест, уроки, счёт ударов',
        description:
          'BoxVision — бесплатный тренер по боксу на искусственном интеллекте. Через камеру телефона: тест уровня, 15 уроков от стойки до комбинаций и счётчик ударов. Без регистрации.',
        h1: 'Бесплатный ИИ-тренер по боксу в браузере',
        lead: 'Встань перед камерой телефона, и BoxVision посчитает удары, измерит их скорость, проследит за защитой и будет вслух называть комбинации. Это бесплатно, без регистрации и работает без интернета.',
      },
      test: {
        nav: 'Тест уровня в боксе',
        title: 'Тест по боксу: узнай свой уровень за 4 минуты',
        description:
          'Бесплатный тест по боксу через камеру телефона: три раунда по минуте дают уровень от новичка до элиты и оценки за защиту, скорость, возврат рук, комбинации и темп.',
        h1: 'Тест по боксу: какой у тебя уровень?',
        lead: 'Три раунда по минуте перед камерой телефона, и ты получаешь балл из 100, уровень и пять оценок навыков. Вместе с отдыхом это 4 минуты.',
      },
      counter: {
        nav: 'Счётчик ударов',
        title: 'Счётчик ударов в боксе через камеру телефона, без датчиков',
        description:
          'Считай удары камерой телефона, без датчиков и умных перчаток. BoxVision отличает прямые, боковые и апперкоты, измеряет скорость и защиту. Как это работает и насколько точно.',
        h1: 'Счётчик ударов через камеру телефона',
        lead: 'BoxVision считает каждый удар в бою с тенью или по мешку и показывает, какой рукой и какой это был удар. Датчики не нужны: хватит камеры телефона или готового видео.',
      },
      course: {
        nav: 'Курс бокса для начинающих',
        title: 'Бокс для начинающих дома: бесплатный курс из 15 уроков',
        description:
          'Бесплатный курс бокса для занятий дома: стойка и защита, джеб, прямой, боковые, апперкоты и комбинации. 15 коротких уроков, а камера проверяет, получилось ли.',
        h1: 'Бокс для начинающих: курс, который можно пройти дома',
        lead: 'Пятнадцать коротких уроков ведут от стойки до комбинаций. Каждый урок — это раунд на одну-две минуты перед камерой: программа считает удары и говорит, сдан ли урок.',
      },
      stance: {
        nav: 'Стойка и защита',
        title: 'Боксёрская стойка и защита для начинающих: как стоять и держать руки',
        description:
          'Как стоять в боксе: ноги, колени, локти и перчатки, и как возвращать руки к защите. Два коротких урока, которые можно проверить камерой телефона.',
        h1: 'Боксёрская стойка и защита',
        lead: 'Каждый удар начинается из стойки и заканчивается в защите. Начни с них, и всё остальное пойдёт легче.',
      },
      jab: {
        nav: 'Джеб',
        title: 'Как бить джеб в боксе: техника и 3 упражнения для начинающих',
        description:
          'Как правильно бить джеб: прямо от щеки, повернуть кулак, вернуть руку. Затем двойной и быстрый джеб. Три коротких урока с проверкой через камеру телефона.',
        h1: 'Как бить джеб',
        lead: 'Джеб — это прямой удар передней рукой. Он самый быстрый в боксе, и бьют его чаще всего.',
      },
      cross: {
        nav: 'Прямой и двойка',
        title: 'Как бить прямой задней рукой (кросс) и двойку в боксе',
        description:
          'Как бить прямой задней рукой, он же кросс: оттолкнуться ногой, повернуть бедро и плечо. Потом соединить его с джебом в двойку. Три коротких урока для начинающих.',
        h1: 'Как бить прямой и двойку',
        lead: 'Прямой задней рукой называют ещё кроссом. Вместе с джебом он даёт двойку, первую комбинацию каждого боксёра.',
      },
      hooks: {
        nav: 'Боковые',
        title: 'Как бить боковой удар (хук) в боксе: техника и комбинация 1-2-3',
        description:
          'Как бить боковой: локоть на высоте плеча, рука согнута, поворот от бедра. Боковой передней, боковой задней и комбинация 1-2-3 в трёх коротких уроках.',
        h1: 'Как бить боковой удар',
        lead: 'Боковой удар, или хук, идёт по короткой дуге и попадает сбоку, в обход защиты, которая закрывает от прямых.',
      },
      uppercuts: {
        nav: 'Апперкоты',
        title: 'Как бить апперкот в боксе: техника и комбинации',
        description:
          'Как бить апперкот: согнуть колени, толкнуться ногами вверх, ладонь к себе. Затем комбинации 6-3-2, 5-2 и 1-6-3. Два коротких урока.',
        h1: 'Как бить апперкот',
        lead: 'Апперкот идёт снизу вверх, между рук соперника. Он работает на ближней дистанции.',
      },
      combinations: {
        nav: 'Комбинации',
        title: 'Комбинации в боксе по номерам: что значит 1-2-3 и как их тренировать',
        description:
          'Номера ударов в боксе от 1 до 6 и комбинации для начинающих: 1-2, 1-2-3, 1-2-3-2, 1-6-3 и другие. Программа называет их вслух и проверяет ответ.',
        h1: 'Комбинации в боксе по номерам',
        lead: 'Тренеры называют удары номерами: «раз, два, три» сказать быстрее, чем «джеб, прямой, боковой передней». Выучи шесть номеров, и ты поймёшь любую команду.',
      },
    },
    why: {
      title: 'Зачем это нужно',
      text: {
        stance:
          'Когда ноги расставлены, а колени мягкие, можно двигаться в любую сторону и не терять равновесие после удара. Руки у скул закрывают подбородок, и от них до цели самый короткий путь.',
        jab: 'Передняя рука ближе всего к сопернику, поэтому джеб долетает первым. Им измеряют дистанцию, сбивают атаки и готовят сильные удары.',
        cross:
          'Задней руке лететь дальше, поэтому успевает включиться всё тело: стопа, бедро, плечо. Сила удара идёт оттуда, а не из руки.',
        hooks:
          'После прямых ударов перчатки соперника стоят перед лицом, а бока открыты. Сила бокового в повороте корпуса, рука только держит согнутую форму.',
        uppercuts:
          'Когда соперник наклоняется вперёд или закрывается, прямые попадают в перчатки. Апперкот проходит между ними и поднимает голову под следующий боковой.',
        combinations:
          'Один удар легко закрыть. Два или три подряд с разных сторон заставляют соперника выбирать, что защищать. Поэтому на тренировках бьют в основном комбинациями.',
      },
    },
    lesson: 'Урок',
    nextLevel: 'Следующий уровень',
    numbersTitle: 'Номера ударов',
    numbersText:
      'Нечётные номера — передняя рука, чётные — задняя. У правши в стойке передняя рука левая, у левши правая.',
    test: {
      rounds: 'Три раунда по минуте',
      skills: 'Что измеряет тест',
      skillsText:
        'Каждый навык получает от 0 до 100 баллов по прямой линии между двумя значениями, поэтому сразу видно, что улучшать.',
      skillCol: 'Навык',
      zeroCol: '0 баллов',
      fullCol: '100 баллов',
      anchors: {
        guard: ['руки падают 4 раза в минуту', 'ни разу'],
        speed: ['3 м/с', '9 м/с'],
        return: ['0,45 с', '0,15 с'],
        combos: ['ни одного верного ответа', 'все верно, за 0,5 с'],
        pace: ['30 ударов в минуту', '150 в минуту до самого гонга'],
      },
      levels: 'Уровни',
      levelsText:
        'Общий балл — среднее пяти навыков. Это собственная шкала BoxVision: она показывает твой прогресс и не заменяет спортивный разряд.',
      points: (from, to) => `${from}–${to} баллов`,
      improve: 'Как улучшить каждый навык',
    },
    counter: {
      how: 'Как он считает',
      accuracy: 'Насколько это точно?',
      accuracyText: [
        'Мы вручную отметили каждый удар в двух настоящих видео из зала и сравнили. В первом программа нашла все явные удары, и 92% её срабатываний были верными. Во втором, очень быстром, она нашла 84%, и верными были 82%.',
        'Оба видео сняты сбоку, где корпус закрывает одну руку. Апперкоты с сильно согнутым локтем распознаются хуже, чем прямые и боковые. Точность можно проверить на своём видео: в программе есть инструмент разметки.',
      ],
      camera: 'Как поставить телефон',
      privacy: 'Куда уходит видео?',
      privacyText:
        'Никуда. Распознавание работает прямо в браузере, видео не загружается в интернет, регистрации нет. После первого посещения всё работает без сети.',
      reportAlt: 'Итоги раунда в BoxVision: число ударов, скорость и падения рук',
      reportCaption: 'Отчёт после демо-раунда',
    },
  },
  az: {
    openApp: 'BoxVision-u aç',
    takeTest: 'Testi keç',
    startCourse: 'Kursa başla',
    more: 'BoxVision-da daha nə var',
    author: 'Müəllif:',
    pages: {
      home: {
        nav: 'Süni intellektli boks məşqçisi',
        title: 'Brauzerdə pulsuz süni intellektli boks məşqçisi: test, dərslər, zərbə sayğacı',
        description:
          'BoxVision telefon kamerası ilə işləyən pulsuz boks məşqçisidir: səviyyə testi, duruşdan kombinasiyalara qədər 15 dərs və zərbə sayğacı. Qeydiyyat yoxdur.',
        h1: 'Brauzerdə pulsuz süni intellektli boks məşqçisi',
        lead: 'Telefon kamerasının qarşısında dur: BoxVision zərbələri sayır, sürətini ölçür, müdafiənə baxır və kombinasiyaları səslə deyir. Pulsuzdur, qeydiyyat istəmir və internetsiz işləyir.',
      },
      test: {
        nav: 'Boks səviyyə testi',
        title: 'Boks testi: səviyyəni 4 dəqiqəyə öyrən',
        description:
          'Telefon kamerası ilə pulsuz boks testi: bir dəqiqəlik üç raund səviyyəni və beş bacarıq balını verir: müdafiə, sürət, əlin qayıdışı, kombinasiyalar və temp.',
        h1: 'Boks testi: səviyyən nədir?',
        lead: 'Telefon kamerasının qarşısında bir dəqiqəlik üç raund: 100-dən bal, səviyyə və beş bacarıq qiyməti alırsan. İstirahətlə birlikdə 4 dəqiqə çəkir.',
      },
      counter: {
        nav: 'Zərbə sayğacı',
        title: 'Telefon kamerası ilə boks zərbə sayğacı, sensorsuz',
        description:
          'Zərbələri telefon kamerası ilə say, sensor və ağıllı əlcək lazım deyil. BoxVision düz, yan zərbə və aperkotu ayırır, sürəti və müdafiəni ölçür. Necə işləyir və nə qədər dəqiqdir.',
        h1: 'Telefon kamerası ilə zərbə sayğacı',
        lead: 'BoxVision havaya və ya kisəyə vurduğun hər zərbəni sayır, hansı əl və hansı zərbə olduğunu göstərir. Sensor lazım deyil: telefon kamerası və ya hazır video kifayətdir.',
      },
      course: {
        nav: 'Yeni başlayanlar üçün boks kursu',
        title: 'Yeni başlayanlar üçün boks: evdə pulsuz 15 dərslik kurs',
        description:
          'Evdə məşq üçün pulsuz boks kursu: duruş və müdafiə, ceb, düz zərbə, yan zərbələr, aperkotlar və kombinasiyalar. 15 qısa dərs, nəticəni kamera yoxlayır.',
        h1: 'Yeni başlayanlar üçün boks: evdə keçə biləcəyin kurs',
        lead: 'On beş qısa dərs səni duruşdan kombinasiyalara aparır. Hər dərs kamera qarşısında bir-iki dəqiqəlik raunddur: proqram zərbələri sayır və dərsi keçib-keçmədiyini deyir.',
      },
      stance: {
        nav: 'Duruş və müdafiə',
        title: 'Boksda duruş və müdafiə: necə durmalı, əlləri necə tutmalı',
        description:
          'Boksda necə durmaq lazımdır: ayaqlar, dizlər, dirsəklər, əlcəklər və əllərin müdafiəyə qayıtması. Telefon kamerası ilə yoxlanan iki qısa dərs.',
        h1: 'Boksda duruş və müdafiə',
        lead: 'Hər zərbə duruşdan başlayır və müdafiədə bitir. Əvvəlcə bunları öyrən, qalanı asan olacaq.',
      },
      jab: {
        nav: 'Ceb',
        title: 'Boksda ceb necə vurulur: texnika və yeni başlayanlar üçün 3 məşq',
        description:
          'Ceb necə vurulur: yanaqdan düz irəli, yumruğu çevir, əli geri qaytar. Sonra ikiqat və sürətli ceb. Telefon kamerası ilə yoxlanan üç qısa dərs.',
        h1: 'Ceb necə vurulur',
        lead: 'Ceb qabaq əllə vurulan düz zərbədir. Boksun ən sürətli və ən çox işlənən zərbəsidir.',
      },
      cross: {
        nav: 'Düz zərbə və ikilik',
        title: 'Boksda arxa əllə düz zərbə (kross) və ikilik necə vurulur',
        description:
          'Arxa əllə düz zərbə (kross) necə vurulur: ayaqla itələ, budu və çiyni çevir. Sonra onu ceblə birləşdir: ikilik. Yeni başlayanlar üçün üç qısa dərs.',
        h1: 'Düz zərbə və ikilik necə vurulur',
        lead: 'Arxa əllə vurulan düz zərbəyə kross da deyilir. Cebdən sonra o, hər boksçunun öyrəndiyi ilk kombinasiyanı, ikiliyi yaradır.',
      },
      hooks: {
        nav: 'Yan zərbələr',
        title: 'Boksda yan zərbə (huk) necə vurulur: texnika və 1-2-3',
        description:
          'Yan zərbə necə vurulur: dirsək çiyin hündürlüyündə, qol bükülü, dönüş buddan. Qabaq əllə yan, arxa əllə yan və 1-2-3 kombinasiyası üç qısa dərsdə.',
        h1: 'Yan zərbə necə vurulur',
        lead: 'Yan zərbə, yəni huk, qısa qövslə gedir və düz zərbələri saxlayan müdafiənin yanından dəyir.',
      },
      uppercuts: {
        nav: 'Aperkotlar',
        title: 'Boksda aperkot necə vurulur: texnika və kombinasiyalar',
        description:
          'Aperkot necə vurulur: dizləri bük, ayaqlardan yuxarı itələ, ovuc özünə tərəf. Sonra 6-3-2, 5-2 və 1-6-3 kombinasiyaları. İki qısa dərs.',
        h1: 'Aperkot necə vurulur',
        lead: 'Aperkot aşağıdan yuxarı, rəqibin əllərinin arasından gedir. Yaxın məsafədə işləyir.',
      },
      combinations: {
        nav: 'Kombinasiyalar',
        title: 'Nömrələrlə boks kombinasiyaları: 1-2-3 nə deməkdir və necə məşq etməli',
        description:
          'Boksda 1-dən 6-ya qədər zərbə nömrələri və yeni başlayanlar üçün kombinasiyalar: 1-2, 1-2-3, 1-2-3-2, 1-6-3. Proqram onları səslə deyir və cavabını yoxlayır.',
        h1: 'Nömrələrlə boks kombinasiyaları',
        lead: 'Məşqçilər zərbələri nömrə ilə deyir: «bir, iki, üç» demək «ceb, düz, qabaq əllə yan» deməkdən tezdir. Altı nömrəni öyrən və istənilən əmri başa düş.',
      },
    },
    why: {
      title: 'Bu nəyə lazımdır',
      text: {
        stance:
          'Ayaqlar aralı, dizlər yumşaq olanda istənilən tərəfə hərəkət edə və zərbədən sonra tarazlığı saxlaya bilirsən. Almacıq sümüklərinin yanındakı əllər çənəni qoruyur və hədəfə ən qısa yolda durur.',
        jab: 'Qabaq əl rəqibə ən yaxındır, ona görə ceb birinci çatır. Onunla məsafə ölçülür, hücumlar kəsilir və güclü zərbələrə yol açılır.',
        cross:
          'Arxa əlin yolu daha uzundur, ona görə bütün bədən qoşulmağa macal tapır: ayaq, bud, çiyin. Zərbənin gücü qoldan yox, oradan gəlir.',
        hooks:
          'Düz zərbələrdən sonra rəqibin əlcəkləri üzünün qarşısında olur, yanlar açıq qalır. Yan zərbənin gücü gövdənin dönüşündədir, qol yalnız bükülü formasını saxlayır.',
        uppercuts:
          'Rəqib irəli əyiləndə və ya bağlananda düz zərbələr əlcəklərə dəyir. Aperkot onların arasından keçir və başı növbəti yan zərbə üçün qaldırır.',
        combinations:
          'Bir zərbənin qarşısını almaq asandır. Müxtəlif tərəflərdən ardıcıl iki-üç zərbə rəqibi nəyi qoruyacağını seçməyə məcbur edir. Ona görə məşqlərin çoxu kombinasiyalarla keçir.',
      },
    },
    lesson: 'Dərs',
    nextLevel: 'Növbəti səviyyə',
    numbersTitle: 'Zərbə nömrələri',
    numbersText:
      'Tək nömrələr qabaq əl, cüt nömrələr arxa əldir. Sağaxay duruşunda qabaq əl sol əldir, solaxay duruşunda sağ əldir.',
    test: {
      rounds: 'Bir dəqiqəlik üç raund',
      skills: 'Test nəyi ölçür',
      skillsText:
        'Hər bacarıq iki qiymət arasındakı düz xətt üzrə 0-dan 100-ə qədər bal alır, ona görə nəyi yaxşılaşdırmaq lazım olduğu dərhal görünür.',
      skillCol: 'Bacarıq',
      zeroCol: '0 bal',
      fullCol: '100 bal',
      anchors: {
        guard: ['əllər dəqiqədə 4 dəfə düşür', 'heç vaxt düşmür'],
        speed: ['3 m/s', '9 m/s'],
        return: ['0,45 san', '0,15 san'],
        combos: ['heç bir düzgün cavab', 'hamısı düzgün, 0,5 saniyəyə'],
        pace: ['dəqiqədə 30 zərbə', 'zəngə qədər dəqiqədə 150'],
      },
      levels: 'Səviyyələr',
      levelsText:
        'Ümumi bal beş bacarığın ortasıdır. Bu, BoxVision-un öz şkalasıdır: irəliləyişini göstərir, rəsmi idman dərəcəsi deyil.',
      points: (from, to) => `${from}–${to} bal`,
      improve: 'Hər bacarığı necə yaxşılaşdırmalı',
    },
    counter: {
      how: 'Necə sayır',
      accuracy: 'Nə qədər dəqiqdir?',
      accuracyText: [
        'Zaldan iki real videoda hər zərbəni əl ilə qeyd edib müqayisə etdik. Birincidə proqram bütün aydın zərbələri tapdı və tapdıqlarının 92%-i düzgün idi. Çox sürətli ikinci videoda 84%-ni tapdı, onların 82%-i düzgün idi.',
        'Hər iki video yandan çəkilib, orada bədən bir qolu gizlədir. Dirsəyi çox bükülü aperkotlar düz və yan zərbələrdən pis tanınır. Dəqiqliyi öz videonda yoxlaya bilərsən: proqramda qeyd aləti var.',
      ],
      camera: 'Telefonu necə qoymalı',
      privacy: 'Video hara gedir?',
      privacyText:
        'Heç yerə. Tanıma birbaşa brauzerdə işləyir, video internetə yüklənmir, qeydiyyat yoxdur. İlk girişdən sonra internetsiz də işləyir.',
      reportAlt: 'BoxVision raund yekunu: zərbə sayı, sürət və müdafiənin düşməsi',
      reportCaption: 'Demo raunddan sonra hesabat',
    },
  },
  zh: {
    openApp: '打开 BoxVision',
    takeTest: '开始测试',
    startCourse: '开始课程',
    more: 'BoxVision 的更多内容',
    author: '作者：',
    pages: {
      home: {
        nav: 'AI 拳击教练',
        title: '免费 AI 拳击教练，浏览器即可使用：测试、课程、出拳计数',
        description:
          'BoxVision 是一款免费的 AI 拳击教练，用手机摄像头即可训练：水平测试、从站姿到组合拳的 15 节课，以及出拳计数。无需注册。',
        h1: '浏览器里的免费 AI 拳击教练',
        lead: '站在手机摄像头前，BoxVision 会统计你的出拳、测量拳速、留意你的防守，并大声报出组合拳。完全免费，无需注册，离线也能用。',
      },
      test: {
        nav: '拳击水平测试',
        title: '拳击水平测试：4 分钟了解你的水平',
        description:
          '用手机摄像头完成的免费拳击测试：三个一分钟回合，给出从新手到精英的等级，以及防守、速度、收拳、组合和节奏五项评分。',
        h1: '拳击测试：你是什么水平？',
        lead: '在手机摄像头前打三个一分钟回合，你会得到满分 100 的总分、一个等级和五项技能评分。加上休息共 4 分钟。',
      },
      counter: {
        nav: '出拳计数器',
        title: '用手机摄像头统计出拳数：空击计数器，无需传感器',
        description:
          '用手机摄像头统计出拳，无需传感器或智能拳套。BoxVision 能区分刺拳、勾拳和上勾拳，并测量速度与防守。了解它的原理和准确度。',
        h1: '用手机摄像头统计出拳',
        lead: '无论空击还是打沙袋，BoxVision 都会统计每一拳，并显示是哪只手、哪种拳。不需要传感器，只要手机摄像头或一段现成的视频。',
      },
      course: {
        nav: '拳击入门课程',
        title: '拳击入门：在家就能学的 15 节免费课程',
        description:
          '适合在家练习的免费拳击课程：站姿与防守、刺拳、后手直拳、勾拳、上勾拳和组合拳。15 节短课，由摄像头检查你是否达标。',
        h1: '拳击入门：在家就能完成的课程',
        lead: '十五节短课带你从站姿学到组合拳。每节课是摄像头前一到两分钟的一个回合：应用统计你的出拳，并告诉你是否通过。',
      },
      stance: {
        nav: '站姿与防守',
        title: '拳击站姿与防守入门：怎么站、手怎么放',
        description:
          '拳击该怎么站：双脚、膝盖、手肘和拳套的位置，以及如何把手收回防守。两节短课，可用手机摄像头检查。',
        h1: '拳击站姿与防守',
        lead: '每一拳都从站姿开始，在防守中结束。先学好这两样，后面的一切都会更容易。',
      },
      jab: {
        nav: '刺拳',
        title: '拳击刺拳怎么打：动作要领与 3 个入门练习',
        description:
          '刺拳怎么打：从脸颊直线出拳，末端转拳，迅速收回。接着练双刺拳和快速刺拳。三节短课，由手机摄像头检查。',
        h1: '刺拳怎么打',
        lead: '刺拳是前手打出的直拳，是拳击中最快、使用最多的一种拳。',
      },
      cross: {
        nav: '直拳与一二连击',
        title: '后手直拳与一二连击（1-2）怎么打：拳击入门',
        description:
          '后手直拳怎么打：后脚蹬地，转髋转肩。再与刺拳连成一二连击。三节适合初学者的短课。',
        h1: '后手直拳与一二连击怎么打',
        lead: '后手直拳是后手打出的直拳。接在刺拳之后就是一二连击，是每位拳手学会的第一个组合。',
      },
      hooks: {
        nav: '勾拳',
        title: '拳击勾拳（平勾拳）怎么打：前手勾拳、后手勾拳与 1-2-3 组合',
        description:
          '勾拳怎么打：手肘与肩同高，手臂弯曲，由髋部转动发力。前手勾拳、后手勾拳和 1-2-3 组合，共三节短课。',
        h1: '勾拳怎么打',
        lead: '勾拳沿短弧线从侧面命中，可以绕过挡住直拳的防守。',
      },
      uppercuts: {
        nav: '上勾拳',
        title: '拳击上勾拳怎么打：动作要领与组合',
        description:
          '上勾拳怎么打：微屈膝，由腿部向上发力，掌心朝向自己。再练 6-3-2、5-2 和 1-6-3 组合。两节短课。',
        h1: '上勾拳怎么打',
        lead: '上勾拳自下而上，从对手双手之间穿过，适合近距离使用。',
      },
      combinations: {
        nav: '组合拳',
        title: '拳击组合拳编号：1-2-3 是什么意思，如何练习',
        description:
          '拳击中 1 到 6 的出拳编号，以及适合初学者的组合：1-2、1-2-3、1-2-3-2、1-6-3 等。应用会大声报出组合并检查你的动作。',
        h1: '用编号学拳击组合拳',
        lead: '教练用数字喊拳，因为“一、二、三”比“刺拳、后手直拳、前手勾拳”说得更快。记住六个数字，你就能跟上任何口令。',
      },
    },
    why: {
      title: '为什么重要',
      text: {
        stance:
          '双脚分开、膝盖放松，你就能向任何方向移动，出拳后也能保持平衡。双手放在颧骨旁既保护下巴，离目标的距离也最短。',
        jab: '前手离对手最近，所以刺拳最先到达。它用来测量距离、打断进攻，并为更重的拳打开通道。',
        cross: '后手的路程更长，全身都来得及参与：脚、髋、肩。后手直拳的力量来自这里，而不是手臂。',
        hooks:
          '直拳之后，对手的拳套挡在脸前，两侧就会露出空当。勾拳的力量来自身体转动，手臂只是保持弯曲的形状。',
        uppercuts:
          '当对手前倾或收紧防守时，直拳会打在拳套上。上勾拳从中间穿过，并把头抬起，为接下来的勾拳创造机会。',
        combinations:
          '单独一拳很容易挡住。从不同方向连续打出两三拳，对手就必须选择防哪里。所以大部分训练都以组合拳进行。',
      },
    },
    lesson: '课程',
    nextLevel: '下一级',
    numbersTitle: '出拳编号',
    numbersText: '单数是前手，双数是后手。正架的前手是左手，反架的前手是右手。',
    test: {
      rounds: '三个一分钟回合',
      skills: '测试测量什么',
      skillsText: '每项技能按两个数值之间的直线得到 0 到 100 分，你能清楚看到该提高什么。',
      skillCol: '技能',
      zeroCol: '0 分',
      fullCol: '100 分',
      anchors: {
        guard: ['每分钟掉手 4 次', '从不掉手'],
        speed: ['3 米/秒', '9 米/秒'],
        return: ['0.45 秒', '0.15 秒'],
        combos: ['没有答对口令', '全部答对，0.5 秒内'],
        pace: ['每分钟 30 拳', '每分钟 150 拳，保持到铃响'],
      },
      levels: '等级',
      levelsText:
        '总分是五项技能的平均值。这是 BoxVision 自己的评分标准，用来看你的进步，并非官方等级。',
      points: (from, to) => `${from}–${to} 分`,
      improve: '如何提高每项技能',
    },
    counter: {
      how: '它如何计数',
      accuracy: '准确度如何？',
      accuracyText: [
        '我们在两段真实的拳馆视频中手工标注了每一拳并进行对比。第一段中，应用找到了所有清晰的出拳，其识别结果有 92% 正确。第二段速度很快，它找到了 84%，其中 82% 正确。',
        '两段视频都是从侧面拍摄的，身体会挡住一只手臂。手肘弯得很深的上勾拳，识别可靠性低于直拳和勾拳。你可以用自己的视频检验：应用内有标注工具。',
      ],
      camera: '手机怎么摆放',
      privacy: '视频会传到哪里？',
      privacyText:
        '哪里都不会。识别在你的浏览器中运行，视频从不上传，也没有账号。首次访问之后，没有网络也能使用。',
      reportAlt: 'BoxVision 回合总结：出拳数、速度和掉手次数',
      reportCaption: '演示回合后的报告',
    },
  },
};
