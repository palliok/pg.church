import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import christImg from '../assets/story/jesus-8.jpg';
import touchImg from '../assets/story/jesus-5.jpg';
import golgothaImg from '../assets/story/jesus-6.jpg';
import choirImg from '../assets/history/choir-1985.jpg';
import './InlineRich.css';

// Картинки, которые можно вставить в строку: иллюстрации из истории про Иисуса и снимок из архива церкви.
// pos и size — кадр: фигуры крупнее, пустое небо за краем, голова в кадре.
const IMAGES = {
  // Кадр прижат к верху: когда капсула раздвигается, обрезается низ, а голова остаётся в кадре.
  christ: { src: christImg, pos: '72% 6%' },
  golgotha: { src: golgothaImg },
  touch: { src: touchImg, pos: '74% 38%', size: 'auto 170%' },
  // Хористы и служители Дома молитвы, 1985 год — «семья».
  choir: { src: choirImg, pos: '7% 76%', size: 'auto 270%' },
};

// Разметка строки (ключ словаря — русская строка вместе с ней, перевод размечается по-своему):
//   *слово* — Prata, _слово_ — курсив PT Serif, [слово] — контурная капсула, ~слово~ — подчёркнуто;
//   @id сразу после выделения — ссылка на главу /about/beliefs#id;
//   {cross} — голубой крестик, {img:имя} — капсула с картиной, {circle:имя} — кружок с картиной.
// Где между частями нет пробела, строка между ними не переносится («Божий{img:christ},»).
const TOKEN = /(\*[^*]+\*|_[^_]+_|\[[^\]]+\]|~[^~]+~)(?:@([a-z]+))?|\{(cross|img|circle)(?::([a-z]+))?\}/g;
const LOOKS = { '*': 'serif', _: 'italic', '[': 'pill', '~': 'plain' };

// Голубой крестик в строке — как знак сайта: вертикаль длиннее, перекладина выше середины.
const Cross = () => (
  <svg className="bq-cross" viewBox="0 0 20 24" aria-hidden="true">
    <path d="M8 0h4v24H8zM2 6h16v4H2z" />
  </svg>
);

// Картина в капсуле или кружке.
const Pic = ({ name, frame }) => {
  const im = IMAGES[name];
  return (
    <span className={`bq-img is-${frame}`}>
      <span className="bq-pic" style={{ backgroundImage: `url(${im.src})`, backgroundPosition: im.pos, backgroundSize: im.size }} aria-hidden="true" />
    </span>
  );
};

const VISUALS = {
  cross: () => <Cross />,
  img: (name) => <Pic name={name} frame="pill" />,
  circle: (name) => <Pic name={name} frame="circle" />,
};

// Текст с разными шрифтами, капсулами и картинками в строке (блок «Во что мы верим» на «О церкви» и главы
// страницы). Строку передают уже переведённой. Каждое слово и вставка — отдельная единица с номером --i:
// по нему они по очереди появляются (InlineRich.css, классы bq-reveal и is-seen у предка).
export default function InlineRich({ text }) {
  let n = 0;
  const unit = (cls, content) => <span className={`bq-u ${cls}`} style={{ '--i': n++ }}>{content}</span>;
  // Части строки по порядку; space — был ли перед частью пробел.
  const atoms = [];
  let space = false;
  const plain = (s) => {
    for (const m of s.matchAll(/(\s*)(\S+)/g)) {
      atoms.push({ node: unit('bq-word', <span>{m[2]}</span>), space: space || m[1].length > 0 });
      space = false;
    }
    if (/\s$/.test(s)) space = true;
  };

  let from = 0;
  for (const m of text.matchAll(TOKEN)) {
    plain(text.slice(from, m.index));
    from = m.index + m[0].length;
    const sp = space;
    space = false;
    if (m[1]) {
      const cls = `bq-link is-${LOOKS[m[1][0]]}`;
      const inner = m[1].slice(1, -1);
      const el = m[2] ? <Link to={`/about/beliefs#${m[2]}`} className={cls}>{inner}</Link> : <span className={cls}>{inner}</span>;
      atoms.push({ node: unit('bq-word', el), space: sp });
    } else {
      atoms.push({ node: unit(`bq-pop is-${m[3]}`, VISUALS[m[3]](m[4])), space: sp });
    }
  }
  plain(text.slice(from));

  // Части без пробела между ними — в одну обёртку без переноса. Пробел — снаружи единиц:
  // внутри inline-block он схлопнулся бы.
  const groups = [];
  atoms.forEach((a, i) => {
    if (i > 0 && !a.space) groups[groups.length - 1].push(a);
    else groups.push([a]);
  });
  return groups.map((g, gi) => (
    <Fragment key={gi}>
      {gi > 0 && ' '}
      {g.length > 1
        ? <span className="bq-keep">{g.map((a, ai) => <Fragment key={ai}>{a.node}</Fragment>)}</span>
        : g[0].node}
    </Fragment>
  ));
}
