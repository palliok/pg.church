import { useEffect, useId, useMemo, useRef } from 'react';
import './ChristmasSky.css';

// Рождественская ночь под праздничным событием (цвета «Сочельник» и «Рождество» в админке). Над всем — Вифлеемская
// звезда: мерцает и бросает вниз луч. Две картинки:
// - shepherds (сочельник) — ночное поле, где «были пастухи, которые содержали ночную стражу у стада своего» (Лк. 2:8):
//   небо темнеет от хвои к ночи, мерцают звёзды, идёт снег; на холмах стадо, пастух с посохом смотрит на звезду,
//   второй сидит у костра;
// - stable (Рождество) — мы внутри хлева: стены из досок тонут в темноте, а светится Младенец в яслях; рядом Мария
//   и Иосиф, вол и осёл. Звезда видна в окне под крышей и «остановилась над местом» (Мф. 2:9) — её луч падает
//   на ясли, в луче кружатся пылинки.
// На десктопе слои чуть сдвигаются за мышью — у картинки появляется глубина.
// Стоит первым в карточке: родитель (.is-christmas, global.css) изолирован, картинка рисуется под содержимым.
// variant — poster (афиша) или card (карточка на главной); seed — номер события: у каждого своё небо и свои холмы.
export default function ChristmasSky({ variant = 'card', scene = 'stable', seed = 1 }) {
  const ref = useRef(null);
  const poster = variant === 'poster';
  const stable = scene === 'stable';
  const { stars, flakes, far, near } = useMemo(() => night(seed, poster), [seed, poster]);

  useParallax(ref);

  return (
    <span ref={ref} className={`xmas-sky is-${variant} is-${scene}`} aria-hidden="true">
      {stable ? <span className="xmas-window" /> : (
        <span className="xmas-layer xmas-stars">
          {stars.map((s, i) => (
            <span key={i} className="xmas-dot" style={{ left: `${s.x}%`, top: `${s.y}%`, '--d': `${s.size}px`, '--o': s.opacity, '--t': `${s.time}s`, '--delay': `${-s.delay}s` }} />
          ))}
        </span>
      )}
      <span className="xmas-beam" />
      <span className="xmas-layer xmas-star-wrap">
        <span className="xmas-halo" />
        <svg className="xmas-star" viewBox="-50 -50 100 100">
          <path className="xmas-star-long" d={STAR_LONG} />
          <path className="xmas-star-short" d={STAR_SHORT} />
          <circle className="xmas-star-core" r="7" />
        </svg>
      </span>
      {stable ? <Stable /> : (
        <>
          <svg className="xmas-layer xmas-hills is-far" viewBox="0 0 2400 200" preserveAspectRatio="xMinYMax slice"><path d={far} /></svg>
          <Shepherds />
          <svg className="xmas-layer xmas-hills is-near" viewBox="0 0 2400 200" preserveAspectRatio="xMaxYMax slice"><path d={near} /></svg>
        </>
      )}
      {/* В поле — снег, в хлеву — пылинки в луче звезды (ChristmasSky.css). */}
      <span className="xmas-snow">
        {flakes.map((f, i) => (
          <span key={i} className="xmas-flake" style={{ left: `${f.x}%`, '--d': `${f.size}px`, '--o': f.opacity, '--t': `${f.time}s`, '--delay': `${-f.delay}s`, '--sway': `${f.sway}px` }} />
        ))}
      </span>
    </span>
  );
}

// Обе сцены — рисунок на 360 × 140, ноги фигур стоят на линии y ≈ 98: на гребне пригорка или на полу хлева.
// Фигуры — тёмные силуэты: на свету и на небе они видны, текст поверх них читается. Где сцена стоит в карточке,
// задают --scene-right, --scene-bottom и --scene-h (ChristmasSky.css). Пригорок, пол и свет выходят за края рисунка
// (overflow: visible) — сцена сливается с картинкой без ступенек.
// У пастухов пригорок цвета дальних холмов, его склоны пологими уходят вниз, ближние холмы — перед ним; крайние
// овцы слева (stray) пасутся ниже по склону, и где тесно, их прячут стили.
const MOUND = 'M-300 330C-200 260 -60 148 0 140C60 132 110 108 170 101C220 96 290 96 322 100C342 103 354 114 360 124C366 134 420 200 520 300V600H-300Z';

// Сочельник: пастухи и стадо у костра.
function Shepherds() {
  const glow = useId();

  return (
    <svg className="xmas-layer xmas-scene" viewBox="0 0 360 140" preserveAspectRatio="xMaxYMax meet">
      <defs>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#ffb257" stopOpacity=".55" />
          <stop offset=".45" stopColor="#ff9a3c" stopOpacity=".18" />
          <stop offset="1" stopColor="#ff9a3c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path className="xmas-mound" d={MOUND} />
      <circle className="xmas-fire-glow" cx="229" cy="94" r="46" fill={`url(#${glow})`} />
      <g className="xmas-figures">
        <Sheep x={48} y={125} scale={.8} grazing stray />
        <Sheep x={84} y={116} scale={.9} stray />
        <Sheep x={120} y={108} scale={.95} grazing />
        <Sheep x={154} y={103} scale={1} />
        <SittingShepherd x={204} y={100} />
        <StandingShepherd x={262} y={97} />
        <Sheep x={302} y={99} scale={1} flip />
        <Sheep x={336} y={105} scale={.9} flip grazing />
        <path d="M220 100l18-4M222 96l16 4" className="xmas-logs" />
      </g>
      <g className="xmas-fire" transform="translate(229 98)">
        <path className="xmas-flame" d="M0 0C-6 -2 -7 -9 -2 -16C-2 -10 2 -11 2 -15C6 -10 7 -3 0 0Z" />
        <path className="xmas-flame is-core" d="M0 0C-3 -1 -3 -5 0 -9C1 -6 3 -5 3 -3C3 -1 2 0 0 0Z" />
      </g>
    </svg>
  );
}

// Рождество: внутри хлева. Свет идёт от Младенца в яслях: ложится на доски стен (фон, ChristmasSky.css) и солому
// на полу и гаснет к краям карточки. Мария стоит на коленях у яслей, Иосиф — с посохом, вол лежит, осёл стоит
// за ним.
function Stable() {
  const glow = useId();
  const floor = useId();
  const straw = useId();
  const halo = useId();

  return (
    <svg className="xmas-layer xmas-scene" viewBox="0 0 360 140" preserveAspectRatio="xMaxYMax meet">
      <defs>
        <radialGradient id={glow} cx="262" cy="84" r="320" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffc06a" stopOpacity=".9" />
          <stop offset=".1" stopColor="#f7a24c" stopOpacity=".55" />
          <stop offset=".3" stopColor="#d07a35" stopOpacity=".26" />
          <stop offset=".6" stopColor="#9a5424" stopOpacity=".1" />
          <stop offset="1" stopColor="#9a5424" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={floor} cx="262" cy="99" r="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a5a2a" />
          <stop offset=".3" stopColor="#3f2b16" />
          <stop offset="1" stopColor="#17110c" />
        </radialGradient>
        <radialGradient id={straw} cx="262" cy="95" r="170" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f6d08e" />
          <stop offset=".5" stopColor="#a8743a" stopOpacity=".6" />
          <stop offset="1" stopColor="#a8743a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={halo}>
          <stop offset="0" stopColor="#fff6dc" stopOpacity=".95" />
          <stop offset=".35" stopColor="#ffe3a3" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect className="xmas-stable-glow" x="-1500" y="-1500" width="3500" height="3000" fill={`url(#${glow})`} />
      <path d="M-2000 98H2400V900H-2000Z" fill={`url(#${floor})`} />
      <path d={HAY} fill={`url(#${straw})`} />
      <path className="xmas-straw" d={STRAW} stroke={`url(#${straw})`} />
      <g className="xmas-figures">
        <Donkey x={170} y={99} />
        <Ox x={212} y={99.5} />
        <Mary x={243} y={99} />
        <Joseph x={292} y={99} />
        <path d="M251 85H273L270.5 91.5H253.5Z" />
        <path className="xmas-staff" d="M253 99.5L259 90.5M259 99.5L253 90.5M265 99.5L271 90.5M271 99.5L265 90.5" />
      </g>
      <path className="xmas-straw" d={MANGER_STRAW} stroke={`url(#${straw})`} />
      <circle className="xmas-baby-halo" cx="262" cy="82" r="18" fill={`url(#${halo})`} />
      <g className="xmas-baby">
        <ellipse cx="261" cy="83" rx="6.5" ry="2.6" />
        <circle cx="267.5" cy="82.2" r="2.3" />
      </g>
    </svg>
  );
}

// Солома на полу и в яслях — короткие травинки вразнобой (наклон и высота от номера травинки, а не случайные:
// картинка одна и та же при каждом показе). На полу под травинками — невысокий валик соломы.
function straw(from, to, base, step, tall) {
  let path = '';
  for (let x = from, i = 0; x <= to; x += step, i++) {
    const lean = Math.sin(i * 78.233) * 1.3;
    const height = tall * (.4 + Math.abs(Math.sin(i * 4.1)) * .6);
    path += `M${(x + Math.sin(i * 12.9898) * step * .5).toFixed(1)} ${base}l${lean.toFixed(1)} ${(-height).toFixed(1)}`;
  }
  return path;
}
function hay(from, to, base) {
  let path = `M${from} ${base}`;
  for (let x = from, i = 0; x < to; i++) {
    const width = 5 + Math.abs(Math.sin(i * 1.7)) * 7;
    const height = 1.2 + Math.abs(Math.sin(i * 2.7)) * 2.8;
    path += `Q${(x + width / 2).toFixed(1)} ${(base - height * 2).toFixed(1)} ${(x + width).toFixed(1)} ${base}`;
    x += width;
  }
  return `${path}Z`;
}
const HAY = hay(96, 440, 100);
const STRAW = straw(100, 430, 99.5, 4.5, 4.5);
const MANGER_STRAW = straw(251, 273, 85.5, 2, 3.5);

// Осёл смотрит на ясли: длинные уши, голова опущена. Копыта — в (x, y).
function Donkey({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="-20" rx="14.5" ry="8.5" />
      <rect x="-11" y="-15" width="2.8" height="15" />
      <rect x="-6.5" y="-15" width="2.8" height="15" />
      <rect x="5" y="-15" width="2.8" height="15" />
      <rect x="9.5" y="-15" width="2.8" height="15" />
      <path d="M6 -26C8.5 -31 12 -36 15 -39.5L21.5 -36C19 -30 16 -23 12 -15Z" />
      <ellipse cx="21.5" cy="-31.5" rx="8" ry="4.3" transform="rotate(58 21.5 -31.5)" />
      <path d="M15 -37.5L11.5 -50L18 -39Z" />
      <path d="M18 -38.5L19 -51L21 -37.5Z" />
      <path className="xmas-staff" d="M-14 -23C-17 -19 -17.5 -12 -16.5 -8" />
      <ellipse cx="-16.5" cy="-7" rx="1.4" ry="2.4" />
    </g>
  );
}

// Вол лежит, подогнув ноги, голову повернул к нам: широкий лоб, рога в стороны и вверх, уши торчат.
function Ox({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-17 0C-18 -7 -14 -13 -6 -14.5C2 -16 9 -15 13 -11C15 -8 16 -4 16 0Z" />
      <path d="M10.5 -22C10.5 -24 12.5 -25 16 -25C19.5 -25 21.5 -24 21.5 -22L20 -12C19.5 -9 18 -8 16 -8C14 -8 12.5 -9 12 -12Z" />
      <ellipse cx="8.5" cy="-20.5" rx="3" ry="1.4" transform="rotate(12 8.5 -20.5)" />
      <ellipse cx="23.5" cy="-20.5" rx="3" ry="1.4" transform="rotate(-12 23.5 -20.5)" />
      <path className="xmas-staff" d="M12.5 -24C10 -25 7.5 -26 7 -30M19.5 -24C22 -25 24.5 -26 25 -30" />
    </g>
  );
}

// Мария на коленях у яслей: покрывало до земли, руки протянуты к Младенцу.
function Mary({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-9 0C-10 -8 -8.5 -16 -5 -21C-4 -27 -3 -31.5 0.5 -33C4 -34 7.5 -31.5 7 -27.5C6.8 -25.5 6 -24 5.5 -23L10.5 -16.5L9 -14.5L5.5 -16C6 -11 7.5 -5 9 0Z" />
    </g>
  );
}

// Иосиф стоит с посохом, головной платок до плеч.
function Joseph({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-7.5 0L-5.5 -30Q-5 -37 0 -38Q5 -37 5.5 -30L8 0Z" />
      <path d="M-5 -36Q-6 -45 0 -47Q6 -46 5.5 -39L6 -33L-5.5 -33Z" />
      <circle cx="-1.5" cy="-42" r="3.8" />
      <path d="M4 -31L11 -27.5L11 -25L3.5 -28Z" />
      <path className="xmas-staff" d="M11.5 1V-49" />
    </g>
  );
}

// Овца боком: пушистое тело из кругов, голова, тонкие ноги. Ноги — в (x, y); flip — смотрит влево,
// grazing — голова опущена к траве, stray — отбилась от стада (класс xmas-stray).
function Sheep({ x, y, scale = 1, flip = false, grazing = false, stray = false }) {
  return (
    <g className={stray ? 'xmas-stray' : undefined} transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      <circle cx="-8" cy="-13" r="6" />
      <circle cx="-2" cy="-15.5" r="7" />
      <circle cx="5" cy="-14" r="6.5" />
      <circle cx="0" cy="-10" r="7" />
      <circle cx="-7.5" cy="-9" r="5.5" />
      <circle cx="6.5" cy="-9.5" r="5.5" />
      {grazing ? (
        <ellipse cx="12.5" cy="-6" rx="4.2" ry="2.8" transform="rotate(62 12.5 -6)" />
      ) : (
        <ellipse cx="13" cy="-15.5" rx="4.4" ry="3" transform="rotate(22 13 -15.5)" />
      )}
      <ellipse cx={grazing ? 10 : 10.5} cy={grazing ? -10 : -18} rx="2.4" ry="1" transform={`rotate(-20 ${grazing ? 10 : 10.5} ${grazing ? -10 : -18})`} />
      <rect x="-8.5" y="-5" width="1.8" height="5" />
      <rect x="-4.5" y="-5" width="1.8" height="5" />
      <rect x="3" y="-5" width="1.8" height="5" />
      <rect x="6.6" y="-5" width="1.8" height="5" />
    </g>
  );
}

// Пастух в длинной одежде и головном платке, с посохом; голова чуть запрокинута — смотрит на звезду.
function StandingShepherd({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-8 0L-5.5 -30Q-5 -38 0 -39Q5.5 -38 6 -30L9 0Z" />
      <path d="M-5 -38Q-6 -46 0 -49Q6 -48 6 -41L6.5 -35L-5.5 -34Z" />
      <circle cx="2" cy="-44.5" r="4" />
      <path d="M4 -33L13 -29L13 -26.5L3.5 -29.5Z" />
      <path className="xmas-staff" d="M13.5 1V-48Q13.5 -55 18 -55Q22 -55 22 -50.5" />
    </g>
  );
}

// Пастух сидит лицом к костру, обхватив колени; посох лежит рядом.
function SittingShepherd({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-10 0Q-11.5 -15 -5 -21Q1 -24 4.5 -18Q6.5 -12.5 13 -9Q16.5 -5 15.5 0Z" />
      <path d="M-4.5 -21Q-5.5 -29 0.5 -31Q6 -30.5 5.5 -24L5 -19L-4 -19Z" />
      <circle cx="2" cy="-26.5" r="3.8" />
      <path className="xmas-staff" d="M-22 0.5L-3 -3" />
    </g>
  );
}

// Вифлеемская звезда: четыре длинных луча и четыре коротких по диагоналям — мерцают по очереди.
const STAR_LONG = starPath(50, 0, 8);
const STAR_SHORT = starPath(26, 45, 6);

// Звезда из четырёх лучей длиной length, повёрнутая на angle градусов; valley — как далеко от центра впадины
// между лучами: чем дальше, тем лучи шире у основания.
function starPath(length, angle, valley) {
  const points = Array.from({ length: 8 }, (_, i) => {
    const r = i % 2 === 0 ? length : valley;
    const a = ((angle + i * 45) * Math.PI) / 180;
    return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
}

// Небо, снег и холмы одного события: случайные, но всегда одинаковые для одного seed — карточка не «перетасовывается».
function night(seed, poster) {
  const random = mulberry32(seed * 9973 + (poster ? 7 : 3));
  const between = (min, max) => min + random() * (max - min);

  const stars = Array.from({ length: poster ? 56 : 26 }, () => ({
    x: between(1, 99),
    // Звёзды гуще наверху: внизу поле и снег.
    y: between(1, 72) ** 1.15 / 72 ** .15,
    size: random() < .15 ? between(2, 2.8) : between(1, 1.8),
    opacity: between(.35, .95),
    time: between(2.5, 6),
    delay: between(0, 6),
  }));
  const flakes = Array.from({ length: poster ? 34 : 16 }, () => ({
    x: between(0, 100),
    size: between(1.5, 3.6),
    opacity: between(.35, .85),
    time: between(9, 18),
    delay: between(0, 18),
    sway: between(6, 18) * (random() < .5 ? -1 : 1),
  }));

  // Дальние холмы выше и светлее, ближние — ниже и темнее: поле уходит вдаль.
  return { stars, flakes, far: hills(random, 60, 125), near: hills(random, 135, 172) };
}

// Пологие холмы на 2400 × 200: гребень — сумма трёх синусоид со случайной фазой, от top до bottom по высоте.
function hills(random, top, bottom) {
  const phases = [random(), random(), random()].map((phase) => phase * Math.PI * 2);
  let path = 'M0 200';
  for (let x = 0; x <= 2400; x += 20) {
    const t = (x / 2400) * Math.PI * 2;
    const wave = .5 + .28 * Math.sin(t * 1.3 + phases[0]) + .15 * Math.sin(t * 3.1 + phases[1]) + .07 * Math.sin(t * 7 + phases[2]);
    path += ` L${x} ${(top + (bottom - top) * wave).toFixed(1)}`;
  }
  return `${path} L2400 200Z`;
}

// Простой генератор случайных чисел с зерном — чтобы небо одного события не менялось от показа к показу.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Глубина за мышью: положение указателя над карточкой — в --mx и --my (от −1 до 1), слои сдвигаются на разную
// величину (ChristmasSky.css). Только с мышью и без «уменьшить движение».
function useParallax(ref) {
  useEffect(() => {
    const sky = ref.current;
    const card = sky?.parentElement;
    const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!card || !fine || reduced) return undefined;

    const move = (event) => {
      const box = card.getBoundingClientRect();
      sky.style.setProperty('--mx', (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
      sky.style.setProperty('--my', (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
    };
    const leave = () => {
      sky.style.setProperty('--mx', 0);
      sky.style.setProperty('--my', 0);
    };

    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', leave);
    return () => {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerleave', leave);
    };
  }, [ref]);
}
