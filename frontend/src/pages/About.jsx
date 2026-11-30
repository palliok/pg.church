import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BeliefsTeaser from '../components/BeliefsTeaser.jsx';
import ContactsCard from '../components/ContactsCard.jsx';
import HistoryTeaser from '../components/HistoryTeaser.jsx';
import LongArrow from '../components/LongArrow.jsx';
import PhotoCredits from '../components/PhotoCredits.jsx';
import TalksCard from '../components/TalksCard.jsx';
import { t } from '../i18n.js';
import { aboutPhotos } from '../data/aboutPhotos.js';
import './About.css';

// Видео обложки — файл в frontend/public/video/. Без звука, по кругу; пока файла нет
// или он не загрузился, на обложке остаётся фотография здания (poster).
const COVER_VIDEO = '/video/about-cover.mp4';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Обложка страницы: видео во всю карточку под фоновым заголовком, поверх — девиз, фраза о церкви
// и кнопка. При открытии карточку открывает «шторка», строки выезжают снизу; при прокрутке видео
// слегка сдвигается. Кнопка в углу останавливает видео (появляется, когда видео загрузилось).
function Cover() {
  const card = useRef(null);
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Сдвиг видео при прокрутке: --cover-shift от 0 до 1, пока обложка уходит за верх экрана.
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

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <section className="about-cover" ref={card}>
      <div className="about-cover-media" aria-hidden="true">
        <video
          ref={video}
          src={COVER_VIDEO}
          poster={aboutPhotos.church.src}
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
      <div className="about-cover-shade" aria-hidden="true" />

      <div className="about-cover-text">
        <p className="about-cover-title">
          <span>{t('Прославлять Бога, живя по Его слову')}</span>
        </p>
        <p className="about-cover-lead">Церковь на Поклонной горе в Озерках сегодня — самая большая община евангельских христиан-баптистов в России.</p>
        <Link to="/schedule" className="about-cover-cta">
          Расписание встреч
          <LongArrow width={22} stroke={3} />
        </Link>
      </div>

      {ready && (
        <button type="button" className="about-cover-toggle" onClick={toggle} aria-label={playing ? 'Остановить видео' : 'Включить видео'}>
          {playing
            ? <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor" /></svg>
            : <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor" /></svg>}
        </button>
      )}
    </section>
  );
}

export default function About() {
  return (
    <div className="page-enter container page-bg about" style={{ '--title-chars': t('О церкви').length }}>
      {/* Крупный фоновый заголовок, как на других страницах (page-bg в global.css); обложка закрывает его низ. */}
      <h1 className="page-title page-title--bg">О церкви</h1>

      <Cover />

      <HistoryTeaser />

      {/* Во что мы верим: пять пунктов одной фразой, полный текст — на /about/beliefs. */}
      <BeliefsTeaser />

      {/* Как нас найти: вход в церковь, карта с адресом и личные беседы со служителями. */}
      <section className="about-section about-visit" id="visit" aria-labelledby="about-visit-title">
        <div className="about-visit-side">
          <h2 className="about-h2" id="about-visit-title">Приходите</h2>
          <p className="about-visit-lead">Мы открыты для всех, кто ищет. Можно просто прийти на богослужение или поговорить со служителем лично.</p>
          <figure className="about-photo">
            <img src={aboutPhotos.portal.src} width={aboutPhotos.portal.width} height={aboutPhotos.portal.height} alt={t(aboutPhotos.portal.caption)} loading="lazy" decoding="async" />
          </figure>
        </div>
        <div className="about-visit-main">
          <ContactsCard />
          <TalksCard />
        </div>
      </section>

      <PhotoCredits ids={['church', 'portal']} />
    </div>
  );
}
