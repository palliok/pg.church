import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { aboutPhotos } from '../data/aboutPhotos.js';
import { t } from '../i18n.js';
import LongArrow from './LongArrow.jsx';
import './HistoryTeaser.css';

// Блок «История церкви» на странице «О церкви» — «Открытка»: старая открытка Озерков с Троицкой церковью,
// которая с 1961 года — дом нашей церкви. По нажатию открытка переворачивается: на обороте — коротко история
// и адрес церкви.
export default function HistoryTeaser() {
  const ref = useRef(null);
  const backRef = useRef(null);
  const [seen, setSeen] = useState(false);
  const [back, setBack] = useState(false);
  const [backH, setBackH] = useState(0);

  // Высота оборота: на телефоне он выше лицевой стороны, и перевёрнутая открытка вытягивается до неё.
  useEffect(() => {
    const el = backRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBackH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const flip = () => setBack((b) => !b);

  return (
    <section ref={ref} className={`about-section hc${seen ? ' is-seen' : ''}`} id="history" aria-labelledby="hc-title">
      {/* Заголовок не виден — открытка говорит сама за себя; он нужен экранным дикторам и структуре страницы. */}
      <h2 className="visually-hidden" id="hc-title">Привет из Озерков</h2>

      <div className={`hc-card${back ? ' is-back' : ''}`} onClick={flip}>
        <div className="hc-inner" style={{ '--hc-back-h': `${backH}px` }}>
          <figure className="hc-face hc-front" aria-hidden={back}>
            <img src={aboutPhotos.postcard.src} alt={t(aboutPhotos.postcard.caption)} loading="lazy" />
          </figure>
          <div className="hc-face hc-back" ref={backRef} aria-hidden={!back}>
            <div className="hc-msg">
              <p>В 1864 году у Шуваловского озера миссионер Иоганн Онкен крестил первых шестерых баптистов Петербурга.</p>
              <p>Здесь началась история баптистов Петербурга — и сюда же, почти через сто лет, вернулась церковь. В 1961 году она получила свой дом — ту самую Троицкую церковь с открытки.</p>
              <p className="hc-sign">Круг замкнулся.</p>
            </div>
            <div className="hc-addr">
              <p className="hc-lines">
                <span>Санкт-Петербург</span>
                <span>Озерки, Поклонная гора</span>
                <span>Большая Озёрная, 27</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="hc-actions">
        <button type="button" className="hc-flip" aria-pressed={back} onClick={flip}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9a6 6 0 0 1 10.5-4M15 9a6 6 0 0 1-10.5 4M13.5 1.5V5H10M4.5 16.5V13H8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {back ? 'Лицевая сторона' : 'Перевернуть открытку'}
        </button>
        <Link to="/about/history" className="about-cta">
          Читать историю
          <LongArrow width={22} stroke={3} />
        </Link>
      </div>
    </section>
  );
}
