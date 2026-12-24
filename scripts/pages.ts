/**
 * Static pages for search engines, written into dist/ after `vite build`.
 *
 * The app is one page that draws itself with JavaScript, so a search engine sees one title and
 * a few sentences. This writes real pages, one per subject and language (/ru/course/jab/,
 * /en/test/ …): the test, the punch counter and every level of the course, with the drawings
 * from the lessons, no JavaScript, and a button into the right place in the app.
 *
 * Lessons, skills, goals and the camera guide come from src/i18n and src/core; only titles and
 * introductions live in scripts/pages-text.ts. Also writes sitemap.xml.
 *
 * Run: npm run build (it runs this last).
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LEVEL_FLOOR, LEVELS, SKILLS } from '../src/core/assessment';
import { LESSONS, type Goal, type Lesson } from '../src/core/course';
import { LOCALE_ORDER, MESSAGES, type Locale } from '../src/i18n/locales';
import { dec } from '../src/i18n/number';
import { MoveStill } from '../src/ui/MoveDemo';
import { LEVEL_PAGES, TEXTS, type LevelPage, type PageId } from './pages-text';

const SITE = 'https://boxvisionaz.com/';
const DIST = path.resolve('dist');
const PAGES: readonly PageId[] = ['home', 'test', 'counter', 'course', ...LEVEL_PAGES];
const slug = (p: PageId): string =>
  p === 'home'
    ? ''
    : p === 'counter'
      ? 'punch-counter/'
      : p === 'test' || p === 'course'
        ? `${p}/`
        : `course/${p}/`;
const LANG_LABEL: Record<Locale, string> = { az: 'AZ', ru: 'RU', en: 'EN', zh: '中文' };
const htmlLang = (l: Locale): string => (l === 'zh' ? 'zh-CN' : l);
/** Browsers' Azerbaijani data prints 0.6; Azerbaijani writes 0,6, like Russian. */
const numberLocale = (l: Locale): string => (l === 'az' ? 'ru' : l);

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Dictionary text with **emphasis**. */
const rich = (s: string): string => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const url = (l: Locale, p: PageId): string => `${SITE}${l}/${slug(p)}`;
const href = (l: Locale, p: PageId): string => `/${l}/${slug(p)}`;

// ── Parts ────────────────────────────────────────────────────────────────────

const para = (text: string, cls = ''): string =>
  `<p${cls ? ` class="${cls}"` : ''}>${rich(text)}</p>`;
const list = (items: readonly string[]): string =>
  `<ul class="list">${items.map((x) => `<li>${rich(x)}</li>`).join('')}</ul>`;
const section = (title: string, ...body: string[]): string =>
  `<section>\n<h2>${esc(title)}</h2>\n${body.join('\n')}\n</section>`;
const button = (l: Locale, label: string, open = ''): string =>
  `<p><a class="btn" href="/?lang=${l}${open ? `&amp;open=${open}` : ''}">${esc(label)}</a></p>`;
const num = (n: number): string => `<span class="num${n % 2 ? '' : ' num--rear'}">${n}</span>`;

function move(l: Locale, n: number): string {
  const name = MESSAGES[l].course.numbers[n - 1] ?? String(n);
  const svg = renderToStaticMarkup(createElement(MoveStill, { punch: n, label: name }));
  return `<figure class="move">${svg}<figcaption>${num(n)}${esc(name)}</figcaption></figure>`;
}

/** Links to other pages with their descriptions. */
const links = (l: Locale, pages: readonly PageId[]): string =>
  `<ul class="links">${pages
    .map((p) => {
      const t = TEXTS[l].pages[p];
      return `<li><a href="${href(l, p)}"><b>${esc(t.nav)}</b><span>${esc(t.lead)}</span></a></li>`;
    })
    .join('')}</ul>`;

/** What a lesson asks for, in the app's own words (as in src/ui/Course.tsx). */
function goalText(goal: Goal, l: Locale): string {
  const t = MESSAGES[l].course;
  const loc = numberLocale(l);
  const names = (ns: readonly number[]) => ns.map((n) => t.numbers[n - 1] ?? String(n)).join(', ');
  switch (goal.kind) {
    case 'punches':
      return t.goal.punches(goal.count, goal.numbers ? names(goal.numbers) : null);
    case 'share':
      return t.goal.share(Math.round(goal.share * 100), names(goal.numbers));
    case 'guard':
      return t.goal.guard(dec(goal.perMin, goal.perMin % 1 ? 1 : 0, loc));
    case 'return':
      return t.goal.return(goal.maxMs);
    case 'speed':
      return t.goal.speed(dec(goal.min, goal.min % 1 ? 1 : 0, loc));
    case 'drill':
      return t.goal.drill(Math.round(goal.accuracy * 100));
    case 'combos':
      return t.goal.combos(goal.count);
    case 'pace':
      return t.goal.pace(goal.perMin);
  }
}

function lessonBlock(l: Locale, lesson: Lesson, drawn: Set<number>): string {
  const t = MESSAGES[l].course;
  const text = t.lessons[lesson.id];
  // Each punch is drawn once a page, in the lesson that introduces it.
  const fresh = [...new Set(lesson.demo)].filter((n) => !drawn.has(n));
  fresh.forEach((n) => drawn.add(n));
  const art = fresh.length
    ? `<div class="moves${fresh.length > 1 ? ' moves--2' : ''}">${fresh.map((n) => move(l, n)).join('')}</div>`
    : '';
  return `<section class="lesson">
<div>
<h2>${esc(text.title)}</h2>
${list(text.points)}
<h3>${esc(t.task)}</h3>
${para(text.task)}
<h3>${esc(t.goalsTitle)}</h3>
${list(lesson.goals.map((g) => goalText(g, l)))}
</div>
${art}
</section>`;
}

// ── Pages ────────────────────────────────────────────────────────────────────

function homeBody(l: Locale): string {
  const m = MESSAGES[l];
  return [
    button(l, TEXTS[l].openApp),
    links(l, ['test', 'course', 'counter']),
    section(m.home.how, para(m.home.leadP2)),
    section(m.course.title, links(l, LEVEL_PAGES)),
    section(TEXTS[l].counter.privacy, para(TEXTS[l].counter.privacyText)),
  ].join('\n');
}

function testBody(l: Locale): string {
  const m = MESSAGES[l];
  const t = TEXTS[l].test;
  const rows = SKILLS.map((s) => {
    const [zero, full] = t.anchors[s];
    return `<tr><th scope="row">${esc(m.skills.names[s])}<small>${esc(m.skills.about[s])}</small></th><td>${esc(zero)}</td><td>${esc(full)}</td></tr>`;
  });
  const levels = LEVELS.map((lv, i) => {
    const next = LEVELS.at(i + 1);
    const top = next ? LEVEL_FLOOR[next] - 1 : 100;
    return `<div><dt>${esc(m.levels[lv])}</dt><dd>${esc(t.points(LEVEL_FLOOR[lv], top))}</dd></div>`;
  });
  return [
    button(l, TEXTS[l].takeTest, 'test'),
    section(t.rounds, list(m.today.steps)),
    section(
      t.skills,
      para(t.skillsText),
      `<div class="scroll"><table><thead><tr><th scope="col">${esc(t.skillCol)}</th><th scope="col">${esc(t.zeroCol)}</th><th scope="col">${esc(t.fullCol)}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`,
    ),
    section(t.levels, `<dl class="levels">${levels.join('')}</dl>`, para(t.levelsText)),
    section(
      t.improve,
      `<div class="tips">${SKILLS.map((s) => `<div><h3>${esc(m.skills.names[s])}</h3>${para(m.skills.tips[s])}</div>`).join('')}</div>`,
    ),
  ].join('\n');
}

/** Heights of public/shots/report-*.webp (1568 wide): texts wrap differently per language. */
const SHOT_HEIGHT: Record<Locale, number> = { az: 1397, ru: 1266, en: 1241, zh: 1241 };

function counterBody(l: Locale): string {
  const m = MESSAGES[l];
  const t = TEXTS[l].counter;
  const how = m.report.method;
  return [
    button(l, TEXTS[l].openApp),
    `<figure class="shot"><img src="/shots/report-${l}.webp" width="1568" height="${SHOT_HEIGHT[l]}" alt="${esc(t.reportAlt)}"><figcaption>${esc(t.reportCaption)}</figcaption></figure>`,
    section(
      t.how,
      list([how.pose('full'), how.punch(m.settings.medium.toLowerCase()), how.type, how.guard]),
    ),
    section(t.accuracy, ...t.accuracyText.map((x) => para(x))),
    section(
      t.camera,
      `<div class="tips">${m.guide.steps.map((s) => `<div><h3>${esc(s.title)}</h3>${list(s.points)}</div>`).join('')}</div>`,
    ),
    section(t.privacy, para(t.privacyText)),
  ].join('\n');
}

function courseBody(l: Locale): string {
  return [button(l, TEXTS[l].startCourse, 'course'), links(l, LEVEL_PAGES)].join('\n');
}

const combo = (c: readonly number[]): string => `<li>${c.map(num).join('')}</li>`;

function levelBody(l: Locale, page: LevelPage): string {
  const t = TEXTS[l];
  const level = LEVEL_PAGES.indexOf(page) + 1;
  const next = LEVEL_PAGES.at(level);
  const lessons = LESSONS.filter((x) => x.level === level);
  // The combinations page shows all six punches first, so the lessons need no drawings.
  const all = [1, 2, 3, 4, 5, 6];
  const drawn = new Set<number>(page === 'combinations' ? all : []);
  const calls = [
    ...new Map(
      LESSONS.filter((x) => x.level <= level)
        .flatMap((x) => x.calls ?? [])
        .filter((c) => c.length > 1)
        .map((c) => [c.join('-'), c] as const),
    ).values(),
  ];
  return [
    section(t.why.title, para(t.why.text[page])),
    ...(page === 'combinations'
      ? [
          section(
            t.numbersTitle,
            para(t.numbersText),
            `<div class="six">${all.map((n) => move(l, n)).join('')}</div>`,
          ),
          section(
            MESSAGES[l].skills.names.combos,
            `<ul class="combos">${calls.map(combo).join('')}</ul>`,
          ),
        ]
      : []),
    ...lessons.map((x) => lessonBlock(l, x, drawn)),
    button(l, t.startCourse, 'course'),
    ...(next ? [section(t.nextLevel, links(l, [next]))] : []),
  ].join('\n');
}

function body(l: Locale, page: PageId): string {
  switch (page) {
    case 'home':
      return homeBody(l);
    case 'test':
      return testBody(l);
    case 'counter':
      return counterBody(l);
    case 'course':
      return courseBody(l);
    default:
      return levelBody(l, page);
  }
}

const isLevel = (p: PageId): p is LevelPage => (LEVEL_PAGES as readonly PageId[]).includes(p);

/** Subjects offered at the end of a page. */
const related = (page: PageId): PageId[] =>
  (['test', 'course', 'counter'] as const).filter((p) => p !== page);

// ── Shell ────────────────────────────────────────────────────────────────────

const CSP =
  "default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'";

function shell(l: Locale, page: PageId, css: string): string {
  const t = TEXTS[l];
  const p = t.pages[page];
  const trail: PageId[] =
    page === 'home' ? ['home'] : isLevel(page) ? ['home', 'course', page] : ['home', page];
  const author = {
    '@type': 'Person',
    '@id': 'https://jamilfaraj.com/#me',
    name: 'Jamil Faraj',
    url: 'https://jamilfaraj.com/',
  };
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': url(l, page),
        url: url(l, page),
        name: p.title,
        description: p.description,
        inLanguage: htmlLang(l),
        isPartOf: { '@type': 'WebSite', name: 'BoxVision', url: SITE },
        author,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { name: 'BoxVision', item: SITE },
          ...trail.map((x) => ({ name: t.pages[x].nav, item: url(l, x) })),
        ].map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })),
      },
    ],
  };
  const crumbs = trail
    .slice(0, -1)
    .map((x) => `<a href="${href(l, x)}">${esc(t.pages[x].nav)}</a> / `)
    .join('');
  return `<!doctype html>
<html lang="${htmlLang(l)}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${url(l, page)}">
${LOCALE_ORDER.map((x) => `<link rel="alternate" hreflang="${htmlLang(x)}" href="${url(x, page)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${url('en', page)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="BoxVision">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url(l, page)}">
<meta property="og:image" content="${SITE}og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0d0d0d">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
<link rel="icon" href="/icons/icon-96.png?v=2" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png?v=2">
<link rel="stylesheet" href="${css}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="top">
<a class="brand" href="${href(l, 'home')}"><img src="/favicon.svg?v=2" alt="" width="30" height="30">BoxVision</a>
<nav class="langs" aria-label="Language">${LOCALE_ORDER.map((x) => `<a href="${href(x, page)}" hreflang="${htmlLang(x)}" lang="${htmlLang(x)}"${x === l ? ' aria-current="page"' : ''}>${LANG_LABEL[x]}</a>`).join('')}</nav>
</header>
<main>
${crumbs ? `<p class="crumbs">${crumbs}${esc(p.nav)}</p>` : ''}
<h1>${esc(p.h1)}</h1>
${para(p.lead, 'lead')}
${body(l, page)}
${page === 'home' ? '' : section(t.more, links(l, related(page)))}
</main>
<footer class="foot">
<p>${esc(t.author)} <a href="https://jamilfaraj.com/">Jamil Faraj</a>. <a href="https://github.com/Jamil2009/boxvision">GitHub</a></p>
</footer>
</body>
</html>
`;
}

// ── Write ────────────────────────────────────────────────────────────────────

/** Copies the self-hosted display face and returns its @font-face rules. */
function fonts(): string {
  const dir = 'node_modules/@fontsource-variable/oswald';
  const target = path.join(DIST, 'pages/fonts');
  fs.mkdirSync(target, { recursive: true });
  return fs
    .readFileSync(path.join(dir, 'wght.css'), 'utf8')
    .replace(/url\(\.\/files\/([^)]+)\)/g, (_, file: string) => {
      fs.copyFileSync(path.join(dir, 'files', file), path.join(target, file));
      return `url(./fonts/${file})`;
    });
}

const css = `${fonts()}\n${fs.readFileSync('scripts/pages.css', 'utf8')}`;
fs.writeFileSync(path.join(DIST, 'pages/pages.css'), css);
const cssUrl = `/pages/pages.css?v=${createHash('sha256').update(css).digest('hex').slice(0, 8)}`;

for (const l of LOCALE_ORDER) {
  for (const page of PAGES) {
    const dir = path.join(DIST, l, slug(page));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), shell(l, page, cssUrl));
  }
}

const alternates = (page: PageId): string =>
  LOCALE_ORDER.map(
    (l) => `<xhtml:link rel="alternate" hreflang="${htmlLang(l)}" href="${url(l, page)}"/>`,
  ).join('');
fs.writeFileSync(
  path.join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
<url><loc>${SITE}</loc></url>
${PAGES.flatMap((p) => LOCALE_ORDER.map((l) => `<url><loc>${url(l, p)}</loc>${alternates(p)}</url>`)).join('\n')}
</urlset>
`,
);
console.log(`pages: ${String(PAGES.length * LOCALE_ORDER.length)} written`);
