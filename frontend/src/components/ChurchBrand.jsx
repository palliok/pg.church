import './ChurchBrand.css';

// Знак ПГ-храм на основе resources/poklonnaya-logo-pg-b/svg/mark.svg, но крест толщиной 8 единиц — почти как ножки «П» и «Г» (8,8)
// и штрихи «церковь». Чтобы толстый крест не слипся с ножками, «П» и «Г» раздвинуты на 1,96: зазор прежний, 4 единицы.
// Перекладина той же толщины и чуть длиннее (±15,4), верхний конец креста — 9 единиц.
// С толстым крестом mark-small не нужен: знак один на все размеры. Тот же знак — в frontend/public/favicon.svg.
const MARK = 'M-33.50 67.86L-8.00 54.60L-8.00 100.50L-16.80 100.50L-16.80 69.09L-24.70 73.20L-24.70 100.50L-33.50 100.50ZM8.00 54.60L33.50 67.86L33.50 77.78L16.80 69.09L16.80 100.50L8.00 100.50ZM-4.00 27H4.00V36H15.40V44H4.00V100.5H-4.00V44H-15.40V36H-4.00Z';

// Логотип: знак ПГ-храм, «церковь» и подпись справа. Голубого уголка больше нет.
// На en и ky текст переводит translatePage(); знак не переводится.
export default function ChurchBrand() {
  return (
    <span className="church-brand">
      <span className="church-brand-word">
        <svg className="church-brand-mark" viewBox="-33.5 27 67 73.5" aria-hidden="true" focusable="false">
          <path d={MARK} fill="currentColor" />
        </svg>
        церковь
      </span>
      <span className="church-brand-side">
        <span className="church-brand-name">на поклонной горе</span>
        <span className="church-brand-city">Санкт-Петербург</span>
      </span>
    </span>
  );
}
