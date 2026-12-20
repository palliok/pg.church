import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BELIEFS, BELIEF_COLORS } from '../data/beliefs.js';
import InlineRich from '../components/InlineRich.jsx';
import LongArrow from '../components/LongArrow.jsx';
import { t } from '../i18n.js';
import usePageTitle from '../components/usePageTitle.js';
import './Beliefs.css';

const CHAPTERS = BELIEFS.map((b, i) => ({ ...b, ...BELIEF_COLORS[i] }));
// Длины фаз прокрутки в долях высоты экрана: карточка расширяется, главы (каждой — своя), карточка сужается.
const EXPAND = 0.6;
const CHAPTER = 0.9;
const SHRINK = 0.6;
// Шторка идёт 1,1 с и закрывает карточку целиком к середине — тогда под ней меняется глава.
const SWAP_MS = 550;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// Высота экрана для фаз прокрутки — высота сцены (100vh в CSS, как и у дорожки). Не window.innerHeight:
// на телефоне он меняется, когда браузер прячет и показывает адресную строку, и карточка дёргалась,
// а у границы главы шторка срабатывала туда-обратно.
const screenH = (sc) => sc?.offsetHeight || window.innerHeight;
// Шторка — голубая, как на обложке «О церкви»; на голубой главе — тёмная, иначе её не видно.
const curtainOf = (c) => (c.bg === 'var(--c-main)' ? 'var(--c-ink)' : 'var(--c-main)');

// Страница «Во что мы верим». Обычная страница с прокруткой, внутри — дорожка с закреплённой сценой:
// карточка открывается под заголовком; когда доходит до верха экрана, при прокрутке расширяется до краёв;
// дальше прокрутка листает главы — смена, как появление обложки с видео на «О церкви» (шторка, заголовок
// строкой из-под маски, абзацы следом); после последней главы карточка сужается обратно, и страница идёт
// к приглашению и подвалу. Анонс — components/BeliefsTeaser.jsx, его пункты ведут к главам (#grace).
export default function Beliefs() {
  usePageTitle(t('Во что мы верим'));
  const { hash } = useLocation();
  const track = useRef(null);
  const scene = useRef(null);
  const swapTimer = useRef(0);
  // active — глава по прокрутке (по ней полоски), shown — что сейчас на карточке: меняется под шторкой.
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const [wipe, setWipe] = useState({ n: 0, dir: 1 });
  const [swaps, setSwaps] = useState(0);
  const activeRef = useRef(0);

  const show = useCallback((i) => {
    const dir = i > activeRef.current ? 1 : -1;
    activeRef.current = i;
    setActive(i);
    if (reducedMotion()) {
      setShown(i);
      setSwaps((n) => n + 1);
      return;
    }
    setWipe((w) => ({ n: w.n + 1, dir }));
    clearTimeout(swapTimer.current);
    swapTimer.current = setTimeout(() => {
      setShown(i);
      setSwaps((n) => n + 1);
    }, SWAP_MS);
  }, []);

  // Где на странице начинается глава i — для полосок, «Дальше» и перехода по якорю.
  const chapterTop = (i) => {
    const el = track.current;
    if (!el) return 0;
    const vh = screenH(scene.current);
    return el.getBoundingClientRect().top + window.scrollY + (EXPAND + (i + 0.35) * CHAPTER) * vh;
  };
  const scrollToChapter = (i, smooth = true) => {
    window.scrollTo({ top: chapterTop(i), behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  };

  // Прокрутка: насколько карточка раскрыта (--e: 0 — в рамке страницы, 1 — во весь экран) и какая глава.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = track.current;
      const sc = scene.current;
      if (!el || !sc) return;
      const vh = screenH(sc);
      const r = el.getBoundingClientRect();
      const y = -r.top;
      const end = r.height - vh;
      const e = Math.min(clamp01(y / (EXPAND * vh)), clamp01((end - y) / (SHRINK * vh)));
      sc.style.setProperty('--e', e.toFixed(4));
      // Поля рамки — как у контейнера страницы: дорожка стоит в нём.
      sc.style.setProperty('--side', `${r.left}px`);
      const i = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor((y - EXPAND * vh) / (CHAPTER * vh))));
      if (i !== activeRef.current) show(i);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    tick();
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
      clearTimeout(swapTimer.current);
    };
  }, [show]);

  // Переход к главе с «О церкви» (#grace): после того как AppLayout прокрутил страницу наверх.
  useEffect(() => {
    const i = CHAPTERS.findIndex((c) => `#${c.id}` === hash);
    if (i < 0) return undefined;
    const id = setTimeout(() => scrollToChapter(i, false), 80);
    return () => clearTimeout(id);
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  const c = CHAPTERS[shown];
  const last = active === CHAPTERS.length - 1;
  return (
    <div className="page-enter container page-bg bp" style={{ '--title-chars': t('Во что мы верим').length }}>
      {/* Крупный фоновый заголовок, как на других страницах (page-bg в global.css). */}
      <h1 className="page-title page-title--bg">Во что мы верим</h1>

      <div ref={track} className="bx" style={{ '--track': `${1 + EXPAND + CHAPTERS.length * CHAPTER + SHRINK}` }}>
        <div
          ref={scene}
          className="bx-scene"
          style={{
            '--ch-bg': c.bg,
            '--ch-ink': c.ink,
            '--ch-light': c.light[0],
            '--ch-light-a': c.light[1],
            '--ch-deep': c.deep[0],
            '--ch-deep-a': c.deep[1],
            '--ch-curtain': curtainOf(CHAPTERS[active]),
          }}
        >
          <div className="bx-card">
            {/* Первый проход — при открытии страницы, как у обложки; дальше — при каждой смене главы. */}
            <span key={wipe.n} className={`bx-curtain${wipe.dir < 0 ? ' is-back' : ''}`} aria-hidden="true" />

            <div className="bx-frame">
              <div className="bx-top">
                <Link to="/about" className="bx-back">← О церкви</Link>
                <ol className="bx-bars">
                  {CHAPTERS.map((x, i) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        className={`bx-bar${i <= active ? ' is-on' : ''}`}
                        onClick={() => scrollToChapter(i)}
                        aria-label={t(x.title)}
                        aria-current={i === active ? 'step' : undefined}
                      />
                    </li>
                  ))}
                </ol>
              </div>

              {/* key — после каждой подмены текст появляется заново; первый раз — позже, вслед за шторкой. */}
              <section
                key={swaps}
                id={c.id}
                className={`bx-ch bq-reveal is-seen${swaps === 0 ? ' is-first' : ''}`}
                style={{ '--bq-delay': swaps === 0 ? '.95s' : '.4s', '--bq-step': '28ms' }}
                aria-live="polite"
                aria-labelledby="bx-title"
              >
                <h2 className="bx-title" id="bx-title"><span>{c.title}</span></h2>
                {/* Главная мысль — крупно, в стиле блока на «О церкви»: выделенные слова и картинки в строке. */}
                <p className="bx-lead bq-rich"><InlineRich text={t(c.text[0])} /></p>
                <div className="bx-text">
                  {c.text.slice(1).map((p, j) => <p key={p} style={{ '--j': j }}>{p}</p>)}
                </div>
              </section>

              {!last && (
                <button type="button" className="bx-next" onClick={() => scrollToChapter(active + 1)} aria-label="Дальше">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 4v16M5 13l7 7 7-7" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bp-end">
        <p className="bp-end-text">Двери открыты для каждого — будем рады видеть тебя</p>
        <Link to="/schedule" className="bp-cta">
          Расписание встреч
          <LongArrow width={22} stroke={3} />
        </Link>
      </div>
    </div>
  );
}
