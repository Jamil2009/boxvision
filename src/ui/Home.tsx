import { useRef } from 'react';
import { useI18n } from '../i18n/context';
import { LOCALE_ORDER, MESSAGES } from '../i18n/locales';
import { dec } from '../i18n/number';
import { Icon, type IconName } from './Icon';
import { useFocusOnMount } from './useFocusOnMount';

interface HomeProps {
  /** Goes straight to training: the cover is one tap from a round. */
  onOpen: () => void;
}

const CARD_ICONS: readonly IconName[] = ['history', 'target', 'lock', 'check'];

/** F1 of the punch counter on hand-labelled real footage (README, research/evaluate.ts). */
const MEASURED_F1 = 0.92;

/**
 * The cover: what BoxVision is, in one screen, then one tap into the app. Editorial outside
 * (big condensed type, moving strips), so the idea is remembered; the instrument inside stays
 * calm. Motion stops for people who ask for reduced motion.
 */
export function Home({ onOpen }: HomeProps) {
  const { t, locale } = useI18n();
  const h = t.home;
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const cardsRef = useRef<HTMLDivElement>(null);

  // The strip carries the slogan in every language the app speaks.
  const facts = [
    ...h.facts,
    ...LOCALE_ORDER.filter((l) => l !== locale).map((l) =>
      MESSAGES[l].home.headline.replaceAll('\n', ' '),
    ),
  ];
  // The statement's second line is in Chinese, or in English for Chinese readers.
  const echo = (locale === 'zh' ? MESSAGES.en : MESSAGES.zh).home.leadTitle;

  const scrollCards = (dir: 1 | -1): void => {
    const box = cardsRef.current;
    const card = box?.querySelector<HTMLElement>('.home-card');
    box?.scrollBy({ left: dir * ((card?.offsetWidth ?? 300) + 16) });
  };

  return (
    <article className="home" aria-labelledby="home-title">
      <section className="home-hero">
        <div className="home-hero__rays" aria-hidden="true" />
        <h1
          id="home-title"
          className="home-hero__title"
          ref={titleRef}
          tabIndex={-1}
          lang={t.meta.lang}
        >
          {h.headline.split('\n').map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </h1>

        <div className="ticker" aria-hidden="true">
          <div className="ticker__track">
            {[0, 1].map((copy) =>
              facts.map((f, i) => (
                <span key={`${copy}-${i}`} className="ticker__item">
                  {f}
                  <b>»</b>
                </span>
              )),
            )}
          </div>
        </div>
        {/* The ticker is decoration; the same facts, readable once, for screen readers. */}
        <ul className="visually-hidden">
          {h.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>

        <div className="home-hero__quotes">
          <p className="home-quote">
            {h.quote1}
            <small>{h.quote1Text}</small>
          </p>
          <p className="home-quote home-quote--right">
            {h.quote2}
            <small>{h.quote2Text}</small>
          </p>
        </div>

        <div className="home-hero__cta">
          <button type="button" className="home-btn home-btn--primary" onClick={onOpen}>
            {h.open}
            <span aria-hidden="true">→</span>
          </button>
          <a className="home-btn" href="#home-how">
            {h.how}
          </a>
        </div>
        <p className="home-hero__note">{h.note}</p>
      </section>

      <section className="home-lead" id="home-how">
        <h2 className="home-lead__title">
          {h.leadTitle}
          <span className="home-lead__echo" lang={locale === 'zh' ? 'en' : 'zh-CN'}>
            {echo}
          </span>
        </h2>
        <div className="home-lead__body">
          <p>{h.leadP1}</p>
          <p>{h.leadP2}</p>
          <dl className="home-numbers">
            <div>
              <dt>{h.numbers.f1}</dt>
              <dd>{dec(MEASURED_F1, 2, locale)}</dd>
            </div>
            <div>
              <dt>{h.numbers.landmarks}</dt>
              <dd>33</dd>
            </div>
            <div>
              <dt>{h.numbers.uploaded}</dt>
              <dd>
                <em>0</em>
              </dd>
            </div>
            <div>
              <dt>{h.numbers.languages}</dt>
              <dd>{LOCALE_ORDER.length}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="home-features" aria-label={h.featuresLabel}>
        <div className="marquee" aria-hidden="true">
          <div className="marquee__track">
            {[0, 1].map((copy) =>
              h.marquee.map((w, i) => (
                <span key={`${copy}-${i}`} className="marquee__word">
                  <span className={i % 3 === 1 ? 'marquee__solid' : 'marquee__dim'}>{w}</span>
                  <span className="marquee__star">✳</span>
                </span>
              )),
            )}
          </div>
        </div>
        {/* Focusable, so the row can be scrolled with arrow keys too. */}
        <div className="home-cards" ref={cardsRef} tabIndex={0} aria-label={h.featuresLabel}>
          {h.cards.map((c, i) => (
            <article key={c.title} className="home-card">
              <div className="home-card__art" aria-hidden="true">
                <Icon name={CARD_ICONS[i] ?? 'target'} size={64} />
              </div>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
              <span className="home-card__pill">{c.tag}</span>
            </article>
          ))}
        </div>
        <div className="home-cards__nav">
          <button
            type="button"
            aria-label={h.prev}
            onClick={() => {
              scrollCards(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={h.next}
            onClick={() => {
              scrollCards(1);
            }}
          >
            ›
          </button>
        </div>
        <div className="home-features__cta">
          <button type="button" className="home-btn home-btn--primary" onClick={onOpen}>
            {h.open}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>
    </article>
  );
}
