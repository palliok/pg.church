import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ContactsCard from '../components/ContactsCard.jsx';
import HistoryTeaser from '../components/HistoryTeaser.jsx';
import LongArrow from '../components/LongArrow.jsx';
import PhotoCredits from '../components/PhotoCredits.jsx';
import TalksCard from '../components/TalksCard.jsx';
import { t } from '../i18n.js';
import { aboutPhotos } from '../data/aboutPhotos.js';
import './About.css';

// Призвание члена церкви на Поклонной горе — текст церкви, порядок и ключевые слова как в оригинале.
const CALLING = [
  { word: 'Библия', text: 'Духовно растём во Христе через наставление в Слове Божьем — лично и общинно, на богослужениях и в домашних группах.' },
  { word: 'Молитва', text: 'Молимся Господу лично и общинно — за всех людей и друг за друга.' },
  { word: 'Благовестие', text: 'Возвещаем Евангелие Иисуса Христа там, где Господь поместил нас.' },
  { word: 'Служение', text: 'Служим в любви Христа друг другу и всем людям.' },
  { word: 'Жертвенность', text: 'Жертвуем на служение и развитие церкви — регулярно и щедро.' },
  { word: 'Послушание', text: 'Находимся в послушании авторитету поместной церкви и её служителям.' },
  { word: 'Личная святость', text: 'Живём жизнью, достойной звания ученика Иисуса Христа.' },
];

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

      {/* Призвание: заголовок слева (на десктопе закреплён), семь пунктов справа — на тёмном поле. Девиз — на обложке. */}
      <section className="about-section about-calling" id="calling" aria-labelledby="about-calling-title">
        <div className="about-calling-head">
          <h2 className="about-h2" id="about-calling-title">Призвание члена церкви</h2>
          <p className="about-calling-intro">Следуя этому призванию, мы:</p>
        </div>
        <ul className="about-calling-list">
          {CALLING.map((c) => (
            <li key={c.word}>
              <span className="about-calling-word">{c.word}</span>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      </section>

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
