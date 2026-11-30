import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n.js';
import InlineRich from './InlineRich.jsx';
import LongArrow from './LongArrow.jsx';
import './BeliefsTeaser.css';

// Пять пунктов веры одной фразой; разметка — components/InlineRich.jsx, переводы с той же разметкой —
// в data/i18nExtra.js (порядок слов в языках свой). Выделенные слова ведут к главам /about/beliefs.
const SENTENCE = 'Мы верим {cross} что *Библия*@bible — Слово Божье, [Иисус Христос]@christ — Сын Божий{img:christ}, спасение — дар _благодати,_@grace к Богу можно прийти {circle:touch}~напрямую,~@prayer а церковь — одна {circle:choir}*семья.*@church';

// Блок «Во что мы верим» на странице «О церкви»: пять пунктов одной большой фразой, набранной разными
// шрифтами, с капсулами и иллюстрациями прямо в строке. Когда блок появляется на экране, слова выезжают
// по очереди из-под маски, как заголовок обложки, иллюстрации и крестик «впрыгивают» следом.
export default function BeliefsTeaser() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className={`about-section bq bq-reveal${seen ? ' is-seen' : ''}`} id="beliefs" aria-labelledby="bq-title">
      {/* Заголовок не виден — фраза говорит сама за себя; он нужен экранным дикторам и структуре страницы. */}
      <h2 className="visually-hidden" id="bq-title">Во что мы верим</h2>
      <p className="bq-text bq-rich"><InlineRich text={t(SENTENCE)} /></p>
      <Link to="/about/beliefs" className="bq-cta">
        Читать полностью
        <LongArrow width={22} stroke={3} />
      </Link>
    </section>
  );
}
