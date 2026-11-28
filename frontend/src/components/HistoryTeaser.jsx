import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { curl } from '../curl.js';
import LongArrow from './LongArrow.jsx';
import './HistoryTeaser.css';

const norm = ([x, y]) => {
  const l = Math.hypot(x, y);
  return [x / l, y / l];
};

// Круг вокруг фразы: узлы в долях ширины и высоты блока и направление линии в каждом.
// Начинается и кончается в точке слева внизу (там стоит .hc-dot), идёт по часовой стрелке.
// На широком блоке справа внизу, в пустом углу под текстом, — завиток, как у Анненкирхе.
function ringPath(w, h) {
  const nodes = [
    { p: [0.14, 0.84], t: [-0.55, -0.83] },
    { p: [0.06, 0.47], t: [0.1, -1] },
    { p: [0.28, 0.13], t: [1, -0.25] },
    { p: [0.64, 0.1], t: [1, 0.12] },
    { p: [0.93, 0.42], t: [0.05, 1] },
    { p: [0.74, 0.86], t: [-1, 0.1], curl: w >= 700 },
    { p: [0.4, 0.92], t: [-1, -0.05] },
    { p: [0.14, 0.84], t: [-0.55, -0.83] },
  ].map((n) => ({ ...n, p: [n.p[0] * w, n.p[1] * h], t: norm(n.t) }));
  const f = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let d = `M${f(nodes[0].p)}`;
  let a = nodes[0];
  for (let i = 1; i < nodes.length; i++) {
    const b = nodes[i];
    const len = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) * 0.38;
    d += ` C${f([a.p[0] + a.t[0] * len, a.p[1] + a.t[1] * len])} ${f([b.p[0] - b.t[0] * len, b.p[1] - b.t[1] * len])} ${f(b.p)}`;
    a = b;
    if (b.curl) {
      const c = curl(b.p, b.t, [0, -1], 64, 50, { lean: 0.2, back: 0.6 });
      d += c.d;
      a = { p: c.end, t: b.t };
    }
  }
  return d;
}

// Блок «История церкви» на странице «О церкви» — «Круг замкнулся»: одна фраза о том, что церковь
// вернулась в Озерки, где всё началось, и голубая линия (как на странице истории): она начинается
// у точки, обходит фразу кругом с завитком и возвращается в ту же точку. Рисуется, когда блок появляется
// на экране. Круг строится по настоящему размеру блока, чтобы петля не растягивалась.
export default function HistoryTeaser() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  const [box, setBox] = useState(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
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

  return (
    <section className={`about-section hc${seen ? ' is-seen' : ''}`} id="history" ref={ref} aria-labelledby="hc-title">
      {box && (
        <svg className="hc-ring" viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
          <path d={ringPath(box.w, box.h)} pathLength="1" />
        </svg>
      )}
      <span className="hc-dot" aria-hidden="true" />

      <div className="hc-in">
        <h2 className="hc-quote" id="hc-title">Церковь вернулась туда, где всё началось, — в Озерки.</h2>
        <p className="hc-text">У Шуваловского озера в Озерках прошло первое крещение баптистов Петербурга. Почти сто лет спустя, после собраний по всему городу и лет на Охте, церковь получила свой дом в тех же Озерках.</p>
        <Link to="/about/history" className="about-cta">
          Читать историю
          <LongArrow width={22} stroke={3} />
        </Link>
      </div>
    </section>
  );
}
