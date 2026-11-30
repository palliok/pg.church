const rnd = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;

const ridge = (seed, base, amp, jag) => {
  let d = 'M-20 320 L-20 ' + base;
  for (let x = -20, i = 0; x <= 420; x += jag ? 26 : 20, i++) {
    const y = jag
      ? base - amp * rnd(seed + i)
      : base - (amp * (Math.sin(x * 0.014 + seed) + 0.6 * Math.sin(x * 0.037 + seed * 2))) / 1.6;
    d += ` L${x} ${y.toFixed(1)}`;
  }
  return d + ' L420 320Z';
};

const LIGHT = '#fff3c4';
const CLOTH = '#efe6cf';
const line = (c, w = 3.4) => ({ stroke: c, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' });

// Человек силуэтом: ступни в (0, 0), рост около 44. pose: stand — стоит, arms — руки вверх, raise — одна рука вверх,
// reach — тянется вперёд, kneel — на коленях, bow — склонил голову. dir: -1 — лицом влево. halo — свет вокруг головы
// (так на картинках отмечен Иисус), lamb — ягнёнок на плечах.
function Fig({ c, pose = 'stand', s = 1, dir = 1, halo, lamb }) {
  const kneel = pose === 'kneel';
  const hx = pose === 'bow' ? 4 : kneel ? 2 : 0;
  const hy = kneel ? -28 : pose === 'bow' ? -35 : -38;
  return (
    <g transform={`scale(${s * dir} ${s})`}>
      {halo && (
        <>
          <circle cx={hx} cy={hy} r="17" fill={LIGHT} opacity=".22" />
          <circle cx={hx} cy={hy} r="10.5" fill={LIGHT} opacity=".75" />
        </>
      )}
      {kneel
        ? <path d="M-10 0Q-11-17-1-22Q8-19 8-11L16-7Q18 0 16 0Z" fill={c} />
        : <path d="M-9 0Q-10-26 0-31Q10-26 9 0Z" fill={c} />}
      {lamb && (
        <g fill={CLOTH}>
          <path d="M-12-30-13-21M-7-29-8-21M9-29 10-21M13-30 14-22" {...line(CLOTH, 2.4)} />
          <ellipse cx="0" cy="-32" rx="16" ry="7" />
          <circle cx="17" cy="-37" r="5" />
          <circle cx="19" cy="-38" r="1.2" fill="#3a3030" />
        </g>
      )}
      <circle cx={hx} cy={hy} r="6" fill={c} />
      {pose === 'arms' && <path d="M-5-25-15-47M5-25 15-47" {...line(c)} />}
      {pose === 'raise' && <path d="M5-25 11-49" {...line(c)} />}
      {pose === 'reach' && <path d="M5-24 21-30" {...line(c)} />}
      {kneel && <path d="M4-17 16-26" {...line(c)} />}
    </g>
  );
}

// Холм, на котором стоят крест или фигура.
const mound = (c, w = 70, h = 26) => <path d={`M${-w} 4Q0 ${-h * 2} ${w} 4Z`} fill={c} />;

const crossShape = (c, s = 1) => (
  <g fill={c} transform={`scale(${s})`}>
    <rect x="-3" y="-52" width="6" height="66" />
    <rect x="-21" y="-38" width="42" height="6" />
  </g>
);

const FX = {
  star: () => (
    <g>
      <circle r="28" fill="#fff3b0" opacity=".2" />
      <circle r="14" fill="#fff3b0" opacity=".35" />
      <path d="M0-20 3-3 20 0 3 3 0 20-3 3-20 0-3-3Z" fill="#fffbe0" />
    </g>
  ),
  cross: (c) => crossShape(c),
  tomb: (c) => (
    <g>
      <path d="M-44 24Q-40-32 0-36Q40-32 44 24Z" fill={c} />
      <path d="M-13 24V-6Q0-18 13-6V24Z" fill="#0b0b12" />
      <circle cx="36" cy="12" r="15" fill="#8a8794" />
    </g>
  ),
  boat: (c) => (
    <g fill={c}>
      <path d="M-30 0H30L20 12H-20Z" />
      <rect x="-1.5" y="-40" width="3" height="40" />
      <path d="M3-38 26-6H3Z" opacity=".85" />
    </g>
  ),
  stable: (c) => (
    <g>
      <circle cy="6" r="34" fill="#ffc14d" opacity=".18" />
      <path d="M-34 22V-6L0-30 34-6V22Z" fill={c} />
      <rect x="-9" y="-2" width="18" height="24" fill="#ffc14d" />
    </g>
  ),
  palms: (c) => (
    <g stroke={c} fill="none" strokeWidth="3" strokeLinecap="round">
      <path d="M0 24Q4-10 0-40M0-40Q-16-44-26-30M0-40Q16-46 28-32M0-40Q-6-56-18-58M0-40Q8-56 20-56" />
      <path transform="translate(48 8)" d="M0 24Q-3-6 0-28M0-28Q-14-30-22-18M0-28Q14-32 24-20M0-28Q6-42 16-42" />
    </g>
  ),
  people: (c) => (
    <g fill={c}>
      {[-22, 0, 20].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 2 : 0})`}>
          <circle cy="-22" r="5" />
          <path d="M-7 14Q-8-14 0-16Q8-14 7 14Z" />
        </g>
      ))}
    </g>
  ),

  // ----- Для истории Евангелия -----
  fig: (c, o) => <Fig c={c} {...o} />,
  // Свет творения: лучи во все стороны из одной точки.
  burst: (c = LIGHT, o = {}) => (
    <g fill={c}>
      {Array.from({ length: 18 }, (_, i) => (
        <path key={i} d={`M0 0-${i % 2 ? 5 : 9}-320 ${i % 2 ? 5 : 9}-320Z`} transform={`rotate(${i * 20})`} opacity={i % 2 ? 0.08 : 0.14} />
      ))}
      <circle r="70" opacity=".12" />
      <circle r="34" opacity=".3" />
      {!o.soft && <circle r="15" fill="#fffdf0" />}
    </g>
  ),
  // Земля — край шара снизу кадра.
  globe: () => (
    <g>
      <circle r="262" fill="#8fd6ff" opacity=".18" />
      <circle r="246" fill="#1d4f8f" />
      <path d="M-120-212Q-60-236-10-226Q30-214 20-190Q60-200 90-180Q70-150 20-160Q-20-150-60-176Q-110-170-120-212Z" fill="#3c8f5c" />
      <path d="M90-232Q150-214 186-170Q140-176 120-196Q96-200 90-232Z" fill="#3c8f5c" />
      <path d="M-200-140Q-170-170-150-150Q-160-120-200-140Z" fill="#3c8f5c" />
      <circle r="246" fill="none" stroke="#bfeaff" strokeWidth="3" opacity=".7" />
    </g>
  ),
  // Три Лица — три сплетённых кольца света.
  rings: () => (
    <g>
      <circle r="78" fill={LIGHT} opacity=".12" />
      <circle r="44" fill={LIGHT} opacity=".14" />
      {[[0, -16], [-14, 9], [14, 9]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="26" fill="none" stroke="#fffbe8" strokeWidth="3.2" />
      ))}
    </g>
  ),
  tree: (c, o = {}) => (
    <g transform={`scale(${o.s ?? 1})`}>
      <path d="M-6 0Q-3-30-7-54L7-54Q3-30 6 0Z" fill={o.trunk ?? '#4a3020'} />
      {[[-26, -62, 24], [0, -84, 28], [26, -62, 24], [-12, -50, 19], [14, -48, 19]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i === 1 && o.hi ? o.hi : c} />
      ))}
      {o.hi && <circle cx="-20" cy="-70" r="12" fill={o.hi} />}
      {o.fruit && [[-20, -60], [8, -78], [24, -54], [-4, -46], [30, -72], [-30, -76]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.6" fill={o.fruit} />
      ))}
    </g>
  ),
  serpent: (c) => (
    <g>
      <path d="M-5-6C12-14-12-24 5-33C16-39 7-48-3-50" {...line(c, 3.2)} />
      <circle cx="-4" cy="-51" r="3.4" fill={c} />
    </g>
  ),
  deadtree: (c) => (
    <g>
      <path d="M-5 0Q-2-26-3-52L3-52Q2-26 5 0Z" fill={c} />
      <path d="M0-28-20-48-28-50M0-38 18-60 26-64M-1-50-8-70M18-60 18-72M-20-48-22-62" {...line(c, 2.6)} />
    </g>
  ),
  bolt: () => (
    <g>
      <path d="M0 0-11 36H1L-9 74 15 28H3L11 0Z" fill="#fff6c0" />
    </g>
  ),
  cloud: (c, o = {}) => (
    <g fill={c} opacity={o.op ?? 1} transform={`scale(${o.s ?? 1})`}>
      {[[-28, 0, 14], [-10, -9, 19], [12, -5, 17], [30, 1, 12]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}
      <rect x="-40" y="0" width="82" height="12" rx="6" />
    </g>
  ),
  // Город ночью: дома с окнами.
  houses: (c) => (
    <g>
      {[[-96, 36, 40], [-62, 28, 58], [-36, 30, 38], [-8, 26, 70], [20, 32, 46], [50, 26, 60], [78, 34, 42]].map(([x, w, h], i) => (
        <g key={x}>
          <rect x={x} y={-h} width={w} height={h + 4} fill={c} />
          {Array.from({ length: Math.floor(h / 16) }, (_, j) => (
            <rect key={j} x={x + 6 + (j % 2) * (w - 18)} y={-h + 8 + j * 14} width="6" height="7" fill="#ffcf6b" opacity={rnd(i * 7 + j) > 0.45 ? 0.8 : 0.15} />
          ))}
        </g>
      ))}
    </g>
  ),
  crowd: (c) => (
    <g>
      {[[-80, 0.78, 1], [-56, 0.9, -1], [-30, 0.84, 1], [-6, 0.95, 1], [20, 0.82, -1], [44, 0.9, 1], [70, 0.8, -1], [92, 0.86, 1]].map(([x, s, dir], i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 3 : 0})`}><Fig c={c} s={s} dir={dir} pose={i % 3 ? 'bow' : 'stand'} /></g>
      ))}
    </g>
  ),
  // Столп света сверху.
  beam: () => (
    <g fill={LIGHT}>
      <path d="M-16-280H16L64 0H-64Z" opacity=".16" />
      <path d="M-8-280H8L30 0H-30Z" opacity=".22" />
      <ellipse cx="0" cy="2" rx="60" ry="8" opacity=".35" />
    </g>
  ),
  // Пропасть: два обрыва, в провале видна даль; координаты — кадра целиком.
  cliffs: (c, o = {}) => (
    <g>
      <path d="M-20 360V246Q70 236 150 242L174 250L162 360Z" fill={c} />
      <path d="M420 360V246Q330 234 252 242L228 252L240 360Z" fill={o.far ?? c} />
      {o.broken && [[186, 266, -24], [202, 284, 16], [214, 300, -38]].map(([x, y, r]) => (
        <rect key={x} x={x - 8} y={y - 4} width="16" height="8" fill={o.broken} transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </g>
  ),
  // Крест мостом через пропасть.
  bridge: (c) => (
    <g>
      <circle cx="200" cy="220" r="60" fill={LIGHT} opacity=".2" />
      <rect x="194" y="196" width="12" height="170" fill={c} />
      <rect x="146" y="238" width="108" height="10" fill={c} />
    </g>
  ),
  // Синай: гора в дыму, на вершине огонь.
  sinai: (c) => (
    <g>
      <path d="M30 262L172 74Q200 56 228 76L370 262Z" fill={c} />
      <circle cx="200" cy="70" r="30" fill="#ffb04a" opacity=".25" />
      <path d="M184 76Q182 62 190 50Q192 62 197 58Q196 44 204 34Q206 52 212 54Q216 46 214 40Q224 58 216 76Z" fill="#ff9a3a" />
      <path d="M193 76Q192 66 198 60Q200 66 204 64Q208 70 207 76Z" fill="#ffe6a0" />
      <g transform="translate(200 26) scale(1.5)">{FX.cloud('#7a5a6a', { op: 0.85 })}</g>
      <g transform="translate(140 40)">{FX.cloud('#7a5a6a', { op: 0.6 })}</g>
      <g transform="translate(262 34)">{FX.cloud('#7a5a6a', { op: 0.6 })}</g>
    </g>
  ),
  tablets: (c) => (
    <g>
      {[-26, 2].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 0V-32Q0-44 12-44Q24-44 24-32V0Z" fill={CLOTH} stroke={c} strokeWidth="2" />
          {[-30, -22, -14, -6].map((y) => <path key={y} d={`M5 ${y}H19`} {...line(c, 1.6)} />)}
        </g>
      ))}
    </g>
  ),
  tents: (c) => (
    <g fill={c}>
      {[[-60, 1], [-30, 0.8], [40, 0.9], [70, 0.75]].map(([x, s]) => (
        <path key={x} d="M-16 0 0-20 16 0Z" transform={`translate(${x} 0) scale(${s})`} />
      ))}
    </g>
  ),
  // Город вдали: стены, башни, купол.
  walls: (c) => (
    <g fill={c}>
      <rect x="-50" y="-16" width="100" height="18" />
      <rect x="-44" y="-30" width="14" height="32" />
      <rect x="28" y="-28" width="14" height="30" />
      <rect x="-14" y="-30" width="30" height="16" />
      <path d="M-14-30Q1-50 16-30Z" />
    </g>
  ),
  scroll: () => <rect x="-4" y="-14" width="8" height="18" rx="3" fill={CLOTH} />,
  // Сидящие слушатели — головы и плечи рядами.
  seated: (c) => (
    <g fill={c}>
      {[[-70, 0], [-46, 2], [-22, 0], [24, 2], [48, 0], [72, 2], [-58, 14], [-30, 16], [36, 16], [62, 14]].map(([x, y]) => (
        <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
          <circle cy="-14" r="4.5" />
          <path d="M-8 0Q-8-10 0-10Q8-10 8 0Z" />
        </g>
      ))}
    </g>
  ),
  mound: (c, o = {}) => mound(c, o.w, o.h),
  crosses: (c) => (
    <g>
      {mound(c, 120, 30)}
      <g transform="translate(-52 -14)">{crossShape(c, 0.75)}</g>
      <g transform="translate(52 -14)">{crossShape(c, 0.75)}</g>
      <g transform="translate(0 -26)">{crossShape(c, 1.05)}</g>
    </g>
  ),
  lamb: (c = CLOTH) => (
    <g>
      <path d="M-7 0V8M6 0V8" {...line('#3a3030', 2.2)} />
      <ellipse cx="0" cy="-2" rx="12" ry="7.5" fill={c} />
      <circle cx="12" cy="-6" r="4.5" fill="#3a3030" />
    </g>
  ),
  lion: () => (
    <g>
      <ellipse cx="0" cy="-6" rx="20" ry="8" fill="#d9a050" />
      <circle cx="18" cy="-12" r="11" fill="#a8642a" />
      <circle cx="20" cy="-11" r="6.5" fill="#d9a050" />
      <path d="M-20-6Q-30-4-30-14" {...line('#d9a050', 2.4)} />
    </g>
  ),
  flowers: (c) => (
    <g>
      {[[-70, 0], [-44, 4], [-20, -2], [30, 3], [56, -1], [80, 4]].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M0 0V-10" {...line('#2f6b3e', 1.6)} />
          <circle cy="-11" r="3.4" fill={i % 2 ? c : '#fff3c4'} />
        </g>
      ))}
    </g>
  ),
  birds: (c) => (
    <g>
      {[[0, 0, 1], [22, 10, 0.8], [-18, 14, 0.7]].map(([x, y, s]) => (
        <path key={x} d="M-7 0Q-3-5 0 0Q3-5 7 0" transform={`translate(${x} ${y}) scale(${s})`} {...line(c, 1.8)} />
      ))}
    </g>
  ),
  // Росток с цветком — новая жизнь.
  sprout: () => (
    <g>
      <path d="M0 0Q-4-24 2-46" {...line('#3f8a4a', 4)} />
      <path d="M-1-18Q-26-26-30-10Q-12-4-1-18Z" fill="#5fae5a" />
      <path d="M1-28Q26-40 32-22Q14-14 1-28Z" fill="#5fae5a" />
      {Array.from({ length: 6 }, (_, i) => (
        <ellipse key={i} cx="2" cy="-55" rx="5" ry="9" fill="#fff3c4" transform={`rotate(${i * 60} 2 -46)`} />
      ))}
      <circle cx="2" cy="-46" r="5" fill="#f5b744" />
    </g>
  ),
  // Открытая дверь, из неё на землю падает свет.
  door: (c) => (
    <g>
      <path d="M-22 0 22 0 86 46H-86Z" fill={LIGHT} opacity=".3" />
      <circle cy="-40" r="70" fill={LIGHT} opacity=".12" />
      <rect x="-32" y="-92" width="64" height="96" fill={c} />
      <rect x="-22" y="-82" width="44" height="82" fill="#ffe6a0" />
      <path d="M22-82 40-90V6L22 0Z" fill="#3a2410" />
    </g>
  ),
  // Половина неба во тьме: слева тьма, справа свет.
  dark: () => (
    <g>
      <defs>
        <linearGradient id="sc-dark" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#08050f" stopOpacity=".8" />
          <stop offset=".45" stopColor="#08050f" stopOpacity=".55" />
          <stop offset=".7" stopColor="#08050f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="-20" y="0" width="440" height="320" fill="url(#sc-dark)" />
    </g>
  ),
  path: (c) => <path d="M-50 60Q-10 20 20 0Q40-14 90-24L96-20Q50-8 34 6Q10 28 10 60Z" fill={c} />,
};

// Сцены: sky — небо сверху вниз; orb — светило [цвет, x, y, радиус]; m — цвета гор от дальних к ближним;
// fx — что стоит на переднем плане, sfx — в небе (на дальнем слое), mid — на среднем слое: [что, x, y, цвет, параметры].
// fg — передний холм [высота, неровность] (0 — без него), bare — без гор совсем. Кадр на телефоне узкий:
// по ширине видно примерно x от 110 до 290 — главное держать в этой полосе.
const SC = {
  dawn: { sky: ['#2b1b6b', '#ff8a5c', '#ffd98a'], orb: ['#fff1c2', 210, 150, 34], m: ['#6b4fa8', '#4a3585', '#2a1f55'], fx: [] },
  bethlehem: { sky: ['#0a0a2e', '#1d1b5c', '#4a3585'], stars: 1, m: ['#25246b', '#191850', '#0d0c30'], fx: [['star', 150, 70], ['stable', 230, 236, '#0a0a1f']] },
  field: { sky: ['#050520', '#141450', '#2b2a7a'], orb: ['#fff3b0', 320, 60, 18], stars: 1, m: ['#1e1e63', '#14144a', '#0a0a2c'], fx: [['star', 200, 80], ['people', 90, 240, '#05051a']] },
  magi: { sky: ['#0c0c3a', '#3a2a7a', '#d9a05a'], stars: 1, m: ['#7a5a6a', '#a3744f', '#5b3d2a'], fx: [['star', 300, 70], ['people', 110, 242, '#1c1208']] },
  desert: { sky: ['#2a2260', '#e0885a', '#ffd48a'], orb: ['#fff1c2', 90, 170, 30], m: ['#b98a6a', '#a3744f', '#6b4a30'], fx: [['people', 250, 244, '#1c1208']] },
  river: { sky: ['#3d7bd6', '#8ec5f0', '#e8f4ff'], orb: ['#fff8d6', 300, 80, 28], m: ['#7fa8c9', '#4f8a6a', '#2f6b4e'], water: 1, fx: [['people', 300, 250, '#173a2a']] },
  galilee: { sky: ['#f08a5d', '#f6c26b', '#fde7b0'], orb: ['#fff3c4', 120, 150, 30], m: ['#c98a6a', '#8d6b8f', '#4a4a7a'], water: 1, fx: [['boat', 250, 222, '#1c1a2e']] },
  cross: { sky: ['#1a0f2e', '#7a2e4f', '#f0784a'], orb: ['#ffb066', 200, 190, 44], m: ['#4a2545', '#2f1a3a', '#150c20'], fx: [['cross', 215, 208, '#0a0510']] },
  tomb: { sky: ['#5a3fa0', '#f59ab0', '#ffe6a0'], orb: ['#fffbe0', 200, 170, 40], rays: 1, m: ['#8a6bb8', '#5e4a8c', '#2f2557'], fx: [['tomb', 190, 236, '#231a3e']] },
  city: { sky: ['#4aa3e8', '#a8dcf5', '#fff4d0'], orb: ['#fff8d6', 80, 70, 26], m: ['#d9b48a', '#b98d62', '#8a6a44'], fx: [['palms', 90, 240, '#2f4a2a'], ['people', 290, 246, '#3a2a1a']] },
  supper: { sky: ['#1a1024', '#3a2040', '#7a4a3a'], orb: ['#ffcf80', 200, 130, 64], m: ['#3a2540', '#2a1a35', '#170e20'], fx: [['people', 200, 236, '#0d0812']] },

  // ----- История Евангелия -----
  // Сотворение
  genesis: { sky: ['#020210', '#0b0b3a', '#2a1d6b'], stars: 1, bare: 1, sfx: [['burst', 200, 105]], fx: [['globe', 200, 492]] },
  trinity: { sky: ['#0a0a2e', '#2b2a7a', '#8c6bd1'], stars: 1, m: ['#4a3f8f', '#2f2a6b', '#1a1745'], sfx: [['burst', 200, 115, '#e8e0ff', { soft: 1 }], ['rings', 200, 115]] },
  eden: {
    sky: ['#3d7bd6', '#9fd3f2', '#fff3cf'], orb: ['#fff8d6', 200, 64, 22], m: ['#8fc0a0', '#5aa06c', '#2f7a46'], fg: [264, 6],
    sfx: [['birds', 250, 70, '#2a4a6a']],
    fx: [['tree', 118, 266, '#3f8f4f', { s: 1.25, hi: '#5fae5a' }], ['tree', 292, 266, '#3f8f4f', { s: 1.05, hi: '#5fae5a' }],
      ['fig', 186, 268, '#173a2a'], ['fig', 212, 268, '#173a2a', { s: 0.94, dir: -1 }], ['flowers', 200, 280, '#ff8a8a']],
  },
  paradise: {
    sky: ['#4aa3e8', '#bde6f7', '#fff8dc'], orb: ['#fff8d6', 260, 80, 26], m: ['#9fcfb0', '#5aa06c', '#2f7a46'], water: 1, fg: [266, 6],
    sfx: [['birds', 150, 80, '#2a4a6a']],
    fx: [['tree', 120, 268, '#3f8f4f', { s: 1.1, hi: '#5fae5a' }], ['lion', 186, 270], ['lamb', 226, 268], ['flowers', 200, 284, '#ffb36b']],
  },
  // Грехопадение
  fall: {
    sky: ['#3a1f4a', '#a0504a', '#f0a060'], orb: ['#ffd08a', 290, 200, 30], m: ['#7a4a5a', '#5a3348', '#2e1a2a'], fg: [264, 5],
    fx: [['tree', 200, 266, '#3a4a2e', { s: 1.45, trunk: '#2a1a14', fruit: '#e0503a' }], ['serpent', 200, 266, '#7aa04a'],
      ['fig', 150, 268, '#1a0e14'], ['fig', 248, 268, '#1a0e14', { pose: 'reach', dir: -1, s: 0.94 }]],
  },
  storm: {
    sky: ['#141018', '#3a2a3a', '#6a4a4a'], m: ['#3a3440', '#2a2430', '#16121a'], fg: [264, 8],
    sfx: [['cloud', 140, 40, '#0e0b12', { s: 1.6 }], ['cloud', 270, 30, '#0e0b12', { s: 1.4 }], ['bolt', 232, 46]],
    fx: [['deadtree', 160, 268, '#0a0709'], ['fig', 232, 270, '#0a0709', { pose: 'bow', dir: -1 }]],
  },
  sinners: {
    sky: ['#0d1020', '#22284a', '#4a4060'], stars: 1, m: ['#2a2e50', '#1e2240', '#121428'], fg: [266, 4],
    mid: [['houses', 200, 232, '#161a34']],
    fx: [['crowd', 200, 270, '#07080f']],
  },
  judgment: {
    sky: ['#05050f', '#141432', '#2a2a5a'], orb: ['#fffbe8', 200, 6, 26], m: ['#1c1c40', '#141430', '#0a0a1c'], fg: [266, 3],
    fx: [['beam', 200, 270], ['fig', 200, 270, '#040409', { pose: 'bow' }]],
  },
  chasm: {
    sky: ['#1a1a40', '#4a3a7a', '#e0a070'], orb: ['#ffe6a0', 268, 120, 30], m: ['#3a2f6a', '#2a2350', '#1a1535'], fg: 0,
    fx: [['cliffs', 0, 0, '#0e0b1c', { broken: '#0e0b1c', far: '#1c1636' }], ['fig', 152, 246, '#0e0b1c', { pose: 'reach' }]],
  },
  // Обетование
  promise: {
    sky: ['#03031a', '#121247', '#2e2a6e'], stars: 1, m: ['#1e1e5a', '#15154a', '#0a0a2c'], fg: [266, 5],
    sfx: [['star', 200, 84]],
    fx: [['fig', 182, 268, '#04040f', { pose: 'raise' }], ['fig', 212, 268, '#04040f', { s: 0.94, dir: -1 }]],
  },
  law: {
    sky: ['#2a1a3a', '#8a4050', '#e08a5a'], m: ['#5a3040', '#3a2030', '#1a0f18'], fg: [266, 4], bareBack: 1,
    sfx: [['sinai', 0, 20, '#3a2030']],
    fx: [['tents', 200, 262, '#120a10'], ['tablets', 200, 272, '#120a10']],
  },
  prophet: {
    sky: ['#2a3a6a', '#e09a6a', '#ffe0a0'], orb: ['#fff1c2', 250, 150, 30], m: ['#a07a7a', '#7a5a5a', '#3a2a2a'], fg: [262, 8],
    mid: [['walls', 262, 206, '#5a4040']],
    fx: [['fig', 170, 266, '#1a1010', { pose: 'raise' }], ['scroll', 160, 245]],
  },
  // Исполнение
  village: {
    sky: ['#4aa3e8', '#a8dcf5', '#fff4d0'], orb: ['#fff8d6', 290, 70, 24], m: ['#d9b48a', '#b98d62', '#8a6a44'], fg: [266, 5],
    mid: [['walls', 140, 212, '#c4986a']],
    fx: [['fig', 200, 270, '#3a2414', { halo: 1 }], ['fig', 160, 272, '#3a2414', { s: 0.9 }], ['fig', 240, 272, '#3a2414', { s: 0.86, dir: -1 }]],
  },
  sermon: {
    sky: ['#f08a5d', '#f6c26b', '#fde7b0'], orb: ['#fff3c4', 270, 150, 26], m: ['#c98a6a', '#8d6b8f', '#4a4a7a'], water: 1, fg: [268, 4],
    fx: [['mound', 200, 262, '#2a1c30', { w: 50, h: 16 }], ['fig', 200, 250, '#1c1424', { halo: 1, pose: 'reach' }], ['seated', 200, 284, '#1c1424']],
  },
  shepherd: {
    sky: ['#2a2260', '#7a4a8a', '#f0a070'], orb: ['#ffe0a0', 130, 170, 24], jag: 1, m: ['#5a3f7a', '#3f2c5e', '#1e1530'], fg: [264, 10],
    fx: [['fig', 205, 270, '#120c1c', { lamb: 1, s: 1.15 }]],
  },
  golgotha: {
    sky: ['#120a1a', '#4a1f35', '#a0403a'], m: ['#3a1a2a', '#26101c', '#120810'], fg: [270, 4],
    sfx: [['cloud', 120, 50, '#0a050c', { s: 1.5, op: 0.9 }], ['cloud', 290, 40, '#0a050c', { s: 1.7, op: 0.9 }]],
    fx: [['crosses', 200, 256, '#070308']],
  },
  sprout: {
    sky: ['#3a2f7a', '#f59ab0', '#ffe6a0'], orb: ['#fffbe0', 200, 205, 36], rays: 1, m: ['#8a6bb8', '#5e4a8c', '#2f2557'], fg: [268, 4],
    fx: [['sprout', 200, 272], ['flowers', 200, 280, '#ff9ab0']],
  },
  ascension: {
    sky: ['#3d7bd6', '#a8d8f5', '#fff6d8'], orb: ['#fffbe8', 200, 30, 26], rays: 1, m: ['#8fb0d0', '#6a90b8', '#3a5a80'], fg: [268, 4], bareBack: 1,
    sfx: [['fig', 200, 118, '#2a3a5a', { pose: 'arms', halo: 1 }], ['cloud', 200, 128, '#ffffff', { s: 1.4, op: 0.92 }], ['cloud', 132, 70, '#ffffff', { op: 0.6 }], ['cloud', 276, 92, '#ffffff', { s: 0.8, op: 0.6 }]],
    fx: [['fig', 160, 272, '#1a2a40', { pose: 'raise', s: 0.85 }], ['fig', 244, 272, '#1a2a40', { s: 0.82, dir: -1 }], ['fig', 272, 274, '#1a2a40', { s: 0.78, dir: -1, pose: 'raise' }]],
  },
  // Спасение
  bridge: {
    sky: ['#3a2f7a', '#f0a080', '#ffe6a0'], orb: ['#fffbe0', 200, 150, 34], rays: 1, m: ['#7a5a9a', '#5a4280', '#2a2050'], fg: 0,
    fx: [['cliffs', 0, 0, '#140f26', { far: '#241c40' }], ['bridge', 0, 0, '#0a0716'], ['fig', 150, 244, '#0a0612', { pose: 'reach' }]],
  },
  door: {
    sky: ['#101030', '#2a2a60', '#5a4a8a'], stars: 1, m: ['#2a2a5a', '#1e1e48', '#10102a'], fg: [268, 3],
    fx: [['door', 220, 266, '#0a0a1a'], ['fig', 150, 270, '#05050f', { pose: 'reach' }]],
  },
  turn: {
    sky: ['#2a3a7a', '#f0a070', '#ffe6a0'], orb: ['#fffbe0', 268, 130, 30], rays: 1, m: ['#6a5a8a', '#4a3a6a', '#1e1830'], fg: [268, 4],
    sfx: [['dark', 0, 0]],
    fx: [['path', 220, 268, '#e6c08a'], ['fig', 196, 270, '#0a0612', { pose: 'reach' }]],
  },
  faith: {
    sky: ['#1a1a40', '#5a4a8a', '#f0c090'], orb: ['#fff1c2', 230, 130, 22], m: ['#4a3a6a', '#33285a', '#181430'], fg: [268, 4],
    fx: [['mound', 236, 262, '#120e22', { w: 60, h: 18 }], ['cross', 236, 236, '#120e22'], ['fig', 176, 270, '#06050c', { pose: 'kneel' }]],
  },
  glory: {
    sky: ['#ffb36b', '#ffd98a', '#fff3d0'], orb: ['#fffbe8', 200, 215, 50], rays: 1, m: ['#e0a070', '#c07850', '#7a4a30'], fg: [268, 4],
    sfx: [['birds', 150, 80, '#7a4a30'], ['birds', 262, 60, '#7a4a30']],
    fx: [['mound', 200, 270, '#4a2a1a', { w: 70, h: 18 }], ['fig', 200, 256, '#2a160c', { pose: 'arms' }], ['flowers', 200, 286, '#fff3c4']],
  },
};

// В кадрах Евангелия подпись наезжает на низ картинки — земля и всё, что на ней, подняты на lift.
['genesis', 'trinity', 'eden', 'paradise', 'fall', 'storm', 'sinners', 'judgment', 'chasm', 'promise', 'law', 'prophet',
  'village', 'sermon', 'shepherd', 'golgotha', 'sprout', 'ascension', 'bridge', 'door', 'turn', 'faith', 'glory']
  .forEach((id) => { SC[id].lift = 24; });

const place = ([k, x, y, c, o], i) => (
  <g key={i} transform={`translate(${x} ${y})`}>{FX[k](c, o)}</g>
);

export default function Scene({ id }) {
  const s = SC[id] || SC.dawn;
  const seed = id.length * 3.7 + id.charCodeAt(0) * 0.13;
  const fg = s.fg ?? [268, 26];
  const Layer = ({ d, children }) => (
    <svg className="ly" style={{ '--d': d }} viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {children}
    </svg>
  );

  return (
    <div className="scene">
      <div className="ly" style={{ '--d': 0.1, background: `linear-gradient(${s.sky[0]},${s.sky[1]} 55%,${s.sky[2]})` }} />
      <Layer d={0.3}>
        {s.stars && Array.from({ length: 30 }, (_, i) => (
          <circle key={i} cx={rnd(i) * 400} cy={rnd(i + 50) * 170} r={0.6 + rnd(i + 90) * 1.3} fill="#fff" opacity={0.5 + rnd(i + 9) * 0.5} />
        ))}
        {s.rays && (
          <g transform={`translate(${s.orb[1]} ${s.orb[2]})`} opacity=".16" fill="#fff">
            {Array.from({ length: 9 }, (_, i) => <path key={i} d="M0 0-16-300 16-300Z" transform={`rotate(${-80 + i * 20})`} />)}
          </g>
        )}
        {s.orb && (
          <g>
            <circle cx={s.orb[1]} cy={s.orb[2]} r={s.orb[3] * 1.9} fill={s.orb[0]} opacity=".18" />
            <circle cx={s.orb[1]} cy={s.orb[2]} r={s.orb[3]} fill={s.orb[0]} />
          </g>
        )}
        {s.sfx?.map(place)}
      </Layer>
      {!s.bare && !s.bareBack && <Layer d={0.55}><path d={ridge(seed, 175, 95, true)} fill={s.m[0]} /></Layer>}
      {!s.bare && (
        <Layer d={0.85}>
          <path d={ridge(seed + 2, 205, 50, s.jag)} fill={s.m[1]} />
          {s.water && (
            <g>
              <rect y="212" width="400" height="100" fill={s.sky[1]} />
              {[226, 240, 254].map((y, i) => (
                <path key={y} d={`M${10 + i * 30} ${y}q20-5 40 0t40 0t40 0t40 0t40 0t40 0`} stroke="#fff" strokeWidth="1.6" fill="none" opacity=".5" />
              ))}
            </g>
          )}
          {s.mid?.map(place)}
        </Layer>
      )}
      <Layer d={1.2}>
        {!s.bare && fg !== 0 && <path d={ridge(seed + 5, fg[0] - (s.lift ?? 0), fg[1])} fill={s.m[2]} />}
        <g transform={`translate(0 ${-(s.lift ?? 0)})`}>{s.fx?.map(place)}</g>
      </Layer>
    </div>
  );
}
