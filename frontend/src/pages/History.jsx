import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { churchHistory, historyAnchor } from '../data/churchHistory.js';
import { aboutPhotos } from '../data/aboutPhotos.js';
import LongArrow from '../components/LongArrow.jsx';
import PhotoCredits from '../components/PhotoCredits.jsx';
import PhotoViewer from '../components/PhotoViewer.jsx';
import { t } from '../i18n.js';
import { curl } from '../curl.js';
import usePageTitle from '../components/usePageTitle.js';
import './History.css';

// Линия, как у Анненкирхе: длинные пологие проходы через всю ширину. Строится из узлов
// { x, y, dir }: в каждом узле линия идёт строго горизонтально (dir — вправо 1 или влево -1).
// Между узлами с одним направлением — плавная S-кривая; между узлами с разным — разворот-петля
// шириной 0,75·k. Часть разворотов видна на панели (у правого края, за снимками), часть — за краем.
// Узел с curl — завиток, как у Анненкирхе (src/curl.js).
const TURN = 240;

function nodesPath(nodes) {
  if (nodes.length < 2) return '';
  const f = (n) => n.toFixed(1);
  let d = `M${f(nodes[0].x)} ${f(nodes[0].y)}`;
  let a = nodes[0];
  for (let i = 1; i < nodes.length; i++) {
    const b = nodes[i];
    const k = a.dir === b.dir ? Math.abs(b.x - a.x) * 0.5 : b.k ?? TURN;
    d += ` C${f(a.x + a.dir * k)} ${f(a.y)} ${f(b.x - b.dir * k)} ${f(b.y)} ${f(b.x)} ${f(b.y)}`;
    a = b;
    // Завиток в узле: петля над линией (side -1) или под ней (1), дальше линия идёт из конца петли.
    if (b.curl) {
      const c = curl([b.x, b.y], [b.dir, 0], [0, b.curl.side], b.curl.a, b.curl.b, b.curl);
      d += c.d;
      a = { x: c.end[0], y: c.end[1], dir: b.dir };
    }
  }
  return d;
}

// Разворот справа от y1 вниз к y2: видимая петля у правого края панели (не дальше чем в 14px от него)
// или за краем. Петля почти круглая, но не шире трети строки.
// Разворот слева от y1 вниз к y2 — видимая петля у левого края панели (не дальше чем в 14px от него).
function leftTurn(y1, y2, w, pad) {
  const k = Math.min((y2 - y1) * 0.66, w * 0.24);
  const x = -pad + 0.75 * k + 14;
  return [{ x, y: y1, dir: -1 }, { x, y: y2, dir: 1, k }];
}

// Разворот вправо-вниз посреди панели: петля, правый край которой — на right.
function centerTurn(y1, y2, right) {
  const k = Math.min((y2 - y1) * 0.66, 260);
  const x = right - 0.75 * k;
  return [{ x, y: y1, dir: 1 }, { x, y: y2, dir: -1, k }];
}

function rightTurn(y1, y2, w, pad, visible) {
  if (!visible) return [{ x: w + 340, y: y1, dir: 1 }, { x: w + 340, y: y2, dir: -1 }];
  const k = Math.min((y2 - y1) * 0.66, w * 0.3);
  const x = w + pad - 0.75 * k - 14;
  return [{ x, y: y1, dir: 1 }, { x, y: y2, dir: -1, k }];
}

// Десктоп: проходы по очереди слева направо и справа налево — у глав слева к картинкам справа и наоборот.
// Справа развороты через раз видны на панели, слева — всегда за краем (у глав слева нет места для петли).
// Завитки — все разные по форме и размеру, там, где на линии свободно. wide — десктоп, narrow — телефон.
// a, b — длина и полвысота петли, side — над линией (-1) или под ней (1), lean/back/exit — форма (src/curl.js).
const CURLS = {
  // Большая петля, «падающая» вперёд, — в пустой колонке картинок (у главы нет снимков).
  1926: {
    wide: { atW: 0.74, dy: 6, a: 130, b: 74, side: 1, lean: 0.5, back: 0.75, exit: 1.3 },
    narrow: { atW: 0.74, a: 34, b: 30, side: 1, lean: 0.1, back: 0.5 },
  },
  // Высокая узкая — над линией рядом с годом.
  1955: {
    wide: { dx: 250, a: 52, b: 58, side: -1, lean: 0.1, back: 0.45, exit: 1.4 },
    narrow: { atW: 0.72, a: 44, b: 24, side: 1 },
  },
  // Широкая плоская, сильно наклонённая.
  1984: {
    wide: { dx: 280, a: 100, b: 28, side: -1, lean: 0.55, back: 0.9, exit: 1.2 },
    narrow: { atW: 0.7, a: 56, b: 18, side: 1, lean: 0.55, back: 0.85 },
  },
};

// С какой главы направление линии на десктопе меняется на обратное: после 1961 линия не уходит
// за левый край к 1983, а волной проходит через весь экран и подходит к 1983 справа.
const FLIP_FROM = churchHistory.findIndex((h) => h.year === '1983');

// Направление линии в точке главы: по очереди вправо и влево, с FLIP_FROM — наоборот.
const dirAt = (i) => (i % 2 ? -1 : 1) * (FLIP_FROM >= 0 && i >= FLIP_FROM ? -1 : 1);

// items — рамки глав ({ top, bottom }): по ним находится промежуток между главами для волны.
function linePath(dots, items, w, pad) {
  const out = 340;
  const nodes = [{ x: dirAt(0) > 0 ? -out : w + out, y: dots[0].y - 70, dir: dirAt(0) }];
  dots.forEach((p, i) => {
    const dir = dirAt(i);
    // Завиток главы (CURLS): x — от точки года (dx) или доля ширины (atW). Если линия идёт вправо, он
    // после точки, если влево — перед ней (линия приходит справа).
    const c = CURLS[churchHistory[i]?.year]?.wide;
    const twist = c && { x: c.atW ? w * c.atW : p.x + c.dx, y: p.y + (c.dy ?? 0), dir, curl: c };
    if (twist && dir < 0) nodes.push(twist);
    nodes.push({ x: p.x, y: p.y, dir });
    if (twist && dir > 0) nodes.push(twist);
    const next = dots[i + 1];
    const nextDir = dirAt(i + 1);
    if (!next) {
      nodes.push({ x: dir > 0 ? w + out : -out, y: p.y + 70, dir });
    } else if (dir > 0 && nextDir < 0) {
      nodes.push(...rightTurn(p.y + 70, next.y - 70, w, pad, i % 4 === 0));
    } else if (dir < 0 && nextDir > 0) {
      nodes.push({ x: -out, y: p.y + 70, dir: -1 }, { x: -out, y: next.y - 70, dir: 1 });
    } else {
      // Направление то же: видимый разворот у края (петлёй за снимками), волна в промежутке между главами
      // и видимая петля ближе к центру — линия не уходит за экран.
      const gap = items[i] && items[i + 1] ? (items[i].bottom + items[i + 1].top) / 2 : (p.y + next.y) / 2;
      if (dir < 0) {
        nodes.push(
          ...leftTurn(p.y + 70, gap - 20, w, pad),
          { x: w * 0.3, y: gap + 26, dir: 1 },
          ...centerTurn(gap - 90, gap + 70, w * 0.84),
        );
      } else {
        nodes.push(
          { x: w + out, y: p.y + 70, dir: 1 },
          { x: w + out, y: gap - 10, dir: -1 },
          { x: w * 0.7, y: gap + 30, dir: -1 },
          { x: w * 0.38, y: gap - 26, dir: -1 },
          { x: -out, y: gap + 10, dir: -1 },
          { x: -out, y: next.y - 70, dir: 1 },
        );
      }
    }
  });
  return nodesPath(nodes);
}

// Телефон: картинки над текстом. Линия входит слева из-за края, наискосок проходит за снимками главы,
// справа разворачивается (через раз — петлёй на экране, за снимками), приходит к точке над годом
// и уходит за левый край — вниз мимо текста она идёт уже за экраном.
function linePathNarrow(dots, media, w, pad) {
  const out = 130;
  return nodesPath(dots.flatMap((p, i) => {
    const m = media[i];
    const head = m ? [{ x: -out, y: m.top + 30, dir: 1 }] : [];
    // У главы без снимков колонка картинок пустая: разворот — за краем, и линия возвращается к точке
    // ниже места под иллюстрацию, чтобы не перечёркивать его.
    const empty = m && m.h < 40;
    const turn = m ? rightTurn(m.y + 20, empty ? p.y - 16 : p.y - 80, w, pad, !empty && i % 2 === 0) : [{ x: w + out, y: p.y - 80, dir: -1 }];
    // У остановок со снимком — завиток под линией справа от года.
    const c = CURLS[churchHistory[i]?.year]?.narrow;
    const twist = c ? [{ x: w * c.atW, y: p.y, dir: -1, curl: c }] : [];
    return [
      ...head,
      ...turn,
      ...twist,
      { x: p.x, y: p.y, dir: -1 },
      { x: -out, y: p.y + 40, dir: -1 },
    ];
  }));
}

// Иллюстрации к главам в стиле картинок сайта (drawing в data/churchHistory.js): файлы из assets/history/drawings/.
const DRAWINGS = import.meta.glob('../assets/history/drawings/*.{png,webp,jpg}', { eager: true, import: 'default' });

// Иллюстрация главы. Пока файла нет — в разработке заглушка с описанием, что нарисовать, на сайте — ничего.
function Drawing({ drawing }) {
  const src = DRAWINGS[`../assets/history/drawings/${drawing.file}`];
  if (src) return <img className="hp-drawing" src={src} alt="" loading="lazy" decoding="async" />;
  if (!import.meta.env.DEV) return null;
  return (
    <div className="hp-drawing is-stub" aria-hidden="true">
      <b>Рисунок · {drawing.file}</b>
      <span>{drawing.about}</span>
    </div>
  );
}

// Все снимки страницы по порядку — их листает просмотр на весь экран.
const ALL_PHOTOS = churchHistory.flatMap((h) => (h.photos ?? []).map((id) => aboutPhotos[id]));

// Наклон снимков-карточек по очереди: соседние снимки смотрят в разные стороны.
const TILTS = [-3, 2.5, -1.8, 3.2];

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Страница «История церкви»: тёмная панель, через неё вьётся голубая линия с точками на годах.
// Главы стоят зигзагом, рядом снимки в белых рамках и рисунки. Линия дорисовывается по мере прокрутки.
export default function History() {
  usePageTitle(t('История'));
  const panel = useRef(null);
  const wrap = useRef(null);
  const dots = useRef([]);
  const media = useRef([]);
  const { hash } = useLocation();
  const [geo, setGeo] = useState(null);
  const [passed, setPassed] = useState(-1);
  const [viewing, setViewing] = useState(null);

  // Панель шире страницы на её поля, рамку задаёт clip-path (History.css): поля рамки (--side) — как у контейнера.
  // Начинаешь листать — рамка раскрывается до краёв экрана (--e от 0 до 1), к концу панели сужается обратно,
  // как карточка на «Во что мы верим». Высота экрана — documentElement.clientHeight: на телефоне она не меняется,
  // когда браузер прячет адресную строку, в отличие от window.innerHeight, — иначе рамка дёргалась бы.
  // Объявлено до построения линии: та берёт поле панели, а оно зависит от --side.
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return undefined;
    let raf = 0;
    const measure = () => {
      const page = el.parentElement;
      const side = page.getBoundingClientRect().left + (parseFloat(getComputedStyle(page).paddingLeft) || 0);
      el.style.setProperty('--side', `${side}px`);
    };
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const h = document.documentElement.clientHeight;
      // Раскрыта, когда верх панели дошёл до верха экрана, но не быстрее, чем за 240px прокрутки.
      const open = clamp01(window.scrollY / Math.max(r.top + window.scrollY, 240));
      // Снова в рамке, когда низ панели поднялся на треть экрана, — или в самом конце страницы, если под панелью
      // так далеко не докрутить (на десктопе под ней только подписи к снимкам и подвал).
      const below = document.documentElement.scrollHeight - (r.bottom + window.scrollY);
      const close = clamp01((r.bottom - Math.max(0.35 * h, h - below)) / (0.5 * h));
      el.style.setProperty('--e', Math.min(open, close).toFixed(4));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const resize = () => { measure(); on(); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', resize);
    measure();
    tick();
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Линия строится по настоящим положениям точек и перестраивается, когда меняется высота
  // (загрузились снимки и шрифты, повернули телефон).
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const build = () => {
      const box = el.getBoundingClientRect();
      const rect = (node) => {
        if (!node) return null;
        const r = node.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, top: r.top - box.top, h: r.height };
      };
      const dotRects = dots.current.map(rect).filter(Boolean);
      const mediaRects = churchHistory.map((_, i) => rect(media.current[i]));
      const itemRects = dots.current.map((d) => {
        const r = d?.closest('.hp-item')?.getBoundingClientRect();
        return r ? { top: r.top - box.top, bottom: r.bottom - box.top } : null;
      });
      const narrow = window.matchMedia('(max-width: 860px)').matches;
      // Поле панели справа: видимая петля разворота может заходить в него, но не дальше края рамки
      // (панель шире на --side, его в поле не считаем, иначе в рамке петля обрезалась бы).
      const p = el.closest('.hp-panel');
      const pad = (parseFloat(getComputedStyle(p).paddingRight) || 0) - (parseFloat(p.style.getPropertyValue('--side')) || 0);
      const d = narrow
        ? linePathNarrow(dotRects, mediaRects, box.width, pad)
        : linePath(dotRects, itemRects, box.width, pad);
      setGeo({ w: box.width, h: box.height, d });
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Сколько линии нарисовано (--drawn, 0…1) и до какой главы дочитали — по прокрутке: до отметки на 70% экрана.
  // Высота экрана — documentElement.clientHeight, как у рамки: от window.innerHeight на телефоне линия
  // подёргивалась бы, когда браузер прячет и показывает адресную строку.
  useEffect(() => {
    const still = reducedMotion();
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = wrap.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const line = document.documentElement.clientHeight * 0.7 - box.top;
      el.style.setProperty('--drawn', still ? 1 : Math.min(1, Math.max(0, line / box.height)).toFixed(4));
      let n = -1;
      dots.current.forEach((d, i) => { if (d && d.getBoundingClientRect().top - box.top <= line) n = i; });
      setPassed(still ? churchHistory.length - 1 : n);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    tick();
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Переход по году со страницы «О церкви» (#y1961): к главе, после того как AppLayout прокрутил страницу наверх.
  useEffect(() => {
    if (!hash) return undefined;
    const id = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' }), 80);
    return () => clearTimeout(id);
  }, [hash]);

  return (
    <div className="page-enter container page-bg hp" style={{ '--title-chars': t('История').length }}>
      {/* Крупный фоновый заголовок, как на других страницах (page-bg в global.css). */}
      <h1 className="page-title page-title--bg">История</h1>

      <div className="hp-panel" ref={panel}>
        <div className="hp-head">
          <Link to="/about" className="hp-back">← О церкви</Link>
        </div>

        <div className="hp-line" ref={wrap}>
          {geo && (
            <svg className="hp-path" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
              <path d={geo.d} pathLength="1" />
            </svg>
          )}

          <ol className="hp-list">
            {churchHistory.map((h, i) => {
              const photos = (h.photos ?? []).map((id) => aboutPhotos[id]);
              return (
                <li key={h.year} id={historyAnchor(h)} className={`hp-item ${i % 2 ? 'is-right' : 'is-left'}${photos.length ? ' has-photo' : ''}${h.moment ? ' is-moment' : ''}${i === FLIP_FROM ? ' is-wave-in' : ''}${i <= passed ? ' is-on' : ''}`}>
                  {/* Год крупно на фоне — как число на карточках главной. */}
                  {!h.moment && <span className="hp-ghost" aria-hidden="true">{h.year}</span>}

                  <div className="hp-text">
                    {/* Иллюстрация — только у глав без снимков, если в данных не сказано иначе (withPhotos). */}
                    {h.drawing && (!photos.length || h.drawing.withPhotos) && <Drawing drawing={h.drawing} />}
                    <div className="hp-yearbox">
                      {/* Точка на линии над годом. */}
                      <span className="hp-dot" ref={(el) => { dots.current[i] = el; }} aria-hidden="true" />
                      <h2 className="hp-year">{h.year}</h2>
                    </div>
                    {(h.body ?? []).map((p, j) => <p key={j}>{p}</p>)}
                    {h.today && (
                      <Link to="/schedule" className="hp-cta">
                        Расписание встреч
                        <LongArrow width={22} stroke={3} />
                      </Link>
                    )}
                  </div>

                  <div className="hp-media" ref={(el) => { media.current[i] = el; }}>
                    {photos.length > 0 && (
                      <div className={`hp-photos is-${Math.min(photos.length, 3)}${h.leadPhoto ? ' has-lead' : ''}`}>
                        {photos.map((p, j) => (
                          <figure key={p.caption} className={`hp-photo${p.height > p.width ? ' is-tall' : ''}`} style={{ '--tilt': `${TILTS[(i + j) % TILTS.length]}deg` }}>
                            {/* Снимок открывается на весь экран. */}
                            <button type="button" className="hp-photo-open" onClick={() => setViewing(ALL_PHOTOS.indexOf(p))} aria-label={`${t('Открыть фото')}: ${t(p.caption)}`}>
                              <img src={p.src} width={p.width} height={p.height} alt="" loading="lazy" decoding="async" />
                            </button>
                            <figcaption>{t(p.caption)}</figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <PhotoCredits ids={['lake', 'house', 'church']} />

      {viewing !== null && (
        <PhotoViewer photos={ALL_PHOTOS} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}
    </div>
  );
}
