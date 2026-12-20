import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AboutContacts from '../components/AboutContacts.jsx';
import AboutTalks from '../components/AboutTalks.jsx';
import BeliefsTeaser from '../components/BeliefsTeaser.jsx';
import HistoryTeaser from '../components/HistoryTeaser.jsx';
import LongArrow from '../components/LongArrow.jsx';
import { t } from '../i18n.js';
import { aboutPhotos } from '../data/aboutPhotos.js';
import usePageTitle from '../components/usePageTitle.js';
import './About.css';

// Видео обложки — файл в frontend/public/video/. Без звука, по кругу; пока файла нет
// или он не загрузился, на обложке сменяются снимки церкви сегодня.
const COVER_VIDEO = '/video/about-cover.mp4';

// Снимки обложки по порядку показа: тёмные и светлые вперемешку. pos — что держать в кадре, когда карточка
// обрезает снимок: на телефоне она вертикальная (важна первая цифра), на десктопе — широкая (вторая).
const SLIDES = [
  { ...aboutPhotos.worship, pos: '58% 30%' },
  { ...aboutPhotos.sermon, pos: '58% 40%' },
  { ...aboutPhotos.choir, pos: '47% 45%' },
  { ...aboutPhotos.street, pos: '45% 70%' },
  { ...aboutPhotos.children, pos: '50% 40%' },
  { ...aboutPhotos.baptismDay, pos: '40% 25%' },
  { ...aboutPhotos.concert, pos: '50% 50%' },
];
const SLIDE_MS = 7000;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Обложка страницы: снимки церкви (или видео) во всю карточку под фоновым заголовком, на ней девиз; фраза о церкви
// и кнопка — на десктопе тоже на карточке, на телефоне под ней одна фраза, чтобы не закрывать людей на снимках. При открытии карточку открывает «шторка», строки выезжают снизу; снимки медленно
// приближаются и сменяют друг друга, при прокрутке слегка сдвигаются. Кнопка в углу останавливает смену
// снимков, а когда загрузилось видео — видео.
function Cover() {
  const card = useRef(null);
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [slide, setSlide] = useState(0);
  // Сколько снимков уже на странице: текущий и следующий, остальные подгружаются по ходу показа, а не все сразу.
  const [mounted, setMounted] = useState(Math.min(2, SLIDES.length));
  const [still, setStill] = useState(reducedMotion);
  const slideRef = useRef(0);
  const loaded = useRef(new Set());

  // Сдвиг снимков при прокрутке: --cover-shift от 0 до 1, пока обложка уходит за верх экрана.
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const r = card.current?.getBoundingClientRect();
      if (r) card.current.style.setProperty('--cover-shift', Math.min(1, Math.max(0, -r.top / r.height)).toFixed(3));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', on, { passive: true });
    tick();
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Смена снимков, пока нет видео и показ не остановлен кнопкой. Следующий снимок показывается, только когда
  // загрузился (иначе на медленной сети карточка уйдёт в пустоту), и тогда же начинает грузиться следующий за ним.
  useEffect(() => {
    if (ready || still) return undefined;
    const id = setInterval(() => {
      const next = (slideRef.current + 1) % SLIDES.length;
      if (!loaded.current.has(next)) return;
      slideRef.current = next;
      setSlide(next);
      setMounted((m) => Math.max(m, Math.min(next + 2, SLIDES.length)));
    }, SLIDE_MS);
    return () => clearInterval(id);
  }, [ready, still]);

  const toggle = () => {
    const v = video.current;
    if (!ready || !v) setStill((s) => !s);
    else if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  let label = still ? 'Включить смену снимков' : 'Остановить смену снимков';
  if (ready) label = playing ? 'Остановить видео' : 'Включить видео';
  const moving = ready ? playing : !still;

  return (
    <section className={`about-cover${still && !ready ? ' is-still' : ''}`}>
      <div className="about-cover-card" ref={card}>
        <div className="about-cover-media" aria-hidden="true">
          <div className="about-cover-zoom">
            {SLIDES.slice(0, mounted).map((s, i) => (
              <img
                key={s.src}
                className={`about-cover-slide${i === slide ? ' is-on' : ''}`}
                src={s.src}
                width={s.width}
                height={s.height}
                alt=""
                style={{ objectPosition: s.pos }}
                fetchPriority={i === 0 ? 'high' : 'low'}
                decoding="async"
                onLoad={() => loaded.current.add(i)}
              />
            ))}
            <video
              ref={video}
              className={`about-cover-video${ready ? ' is-ready' : ''}`}
              src={COVER_VIDEO}
              autoPlay={!reducedMotion()}
              muted
              loop
              playsInline
              preload="metadata"
              onLoadedData={() => setReady(true)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => setReady(false)}
            />
          </div>
        </div>
        <div className="about-cover-shade" aria-hidden="true" />
      </div>

      <div className="about-cover-text">
        <p className="about-cover-title">
          <span>{t('Прославлять Бога, живя по Его слову')}</span>
        </p>
        <div className="about-cover-intro">
          <p className="about-cover-lead">Церковь на Поклонной горе в Озерках сегодня — самая большая община евангельских христиан-баптистов в России.</p>
          <Link to="/schedule" className="about-cover-cta">
            Расписание встреч
            <LongArrow width={22} stroke={3} />
          </Link>
        </div>
      </div>

      <button type="button" className="about-cover-toggle" onClick={toggle} aria-label={label}>
        {moving
          ? <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor" /></svg>
          : <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor" /></svg>}
      </button>
    </section>
  );
}

export default function About() {
  usePageTitle(t('О церкви'));
  return (
    <div className="page-enter container page-bg about" style={{ '--title-chars': t('О церкви').length }}>
      {/* Крупный фоновый заголовок, как на других страницах (page-bg в global.css); обложка закрывает его низ. */}
      <h1 className="page-title page-title--bg">О церкви</h1>

      <Cover />

      <HistoryTeaser />

      {/* Во что мы верим: пять пунктов одной фразой, полный текст — на /about/beliefs. */}
      <BeliefsTeaser />

      {/* Личные беседы со служителями: кто принимает в какой день недели. */}
      <AboutTalks />

      {/* Как связаться и как найти: адрес, телефон, почта, ссылки и карта. */}
      <AboutContacts />
    </div>
  );
}
