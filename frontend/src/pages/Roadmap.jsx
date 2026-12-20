import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MONTHS, PHASES, SPAN_END, SPAN_START } from '../data/roadmap.js';
import {
  AdminDemo, BaseDemo, KeysDemo, MediaDemo, PeopleDemo, PreachDemo, PrepDemo, RoomsDemo, ScheduleDemo, ShopDemo,
} from '../components/RoadmapDemos.jsx';
import LongArrow from '../components/LongArrow.jsx';
import usePageTitle from '../components/usePageTitle.js';
import './Roadmap.css';

const GEN = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const BASE = PHASES.findIndex((p) => p.key === 'base');
const DEMOS = {
  prep: PrepDemo, shop: ShopDemo, admin: AdminDemo, base: BaseDemo, people: PeopleDemo, schedule: ScheduleDemo,
  preach: PreachDemo, media: MediaDemo, keys: KeysDemo, rooms: RoomsDemo,
};

// Дата из плана — дни от эпохи по UTC, чтобы шкала не зависела от часового пояса посетителя.
const dayOf = (iso) => Date.parse(iso) / 864e5;
const pct = (iso) => ((dayOf(iso) - dayOf(SPAN_START)) / (dayOf(SPAN_END) - dayOf(SPAN_START))) * 100;
const short = (iso) => `${Number(iso.slice(8))} ${GEN[Number(iso.slice(5, 7)) - 1]}`;
const range = (p) => `${short(p.start)} — ${short(p.end)}`;
const plural = (n, one, few, many) => {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return one;
  return a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

// Сегодня по местной дате, в тех же днях, что и шкала.
function todayDay() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5;
}

// Счётчик в шапке: до старта плана, пока он не начался; пока идёт — до конца.
function countdown(today) {
  const start = dayOf(PHASES[0].start);
  const end = dayOf(PHASES.at(-1).end);
  if (today < start) return { n: start - today, label: `${plural(start - today, 'день', 'дня', 'дней')} до старта` };
  if (today <= end) return { n: end - today, label: `${plural(end - today, 'день', 'дня', 'дней')} до финиша` };
  return null;
}

// Этап по умолчанию — тот, что идёт сейчас или будет следующим.
function currentPhase(today) {
  return (PHASES.find((p) => dayOf(p.end) >= today) ?? PHASES[0]).key;
}

const phoneQuery = () => window.matchMedia?.('(max-width: 860px)').matches ?? false;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Страница «Развитие сайта» (/roadmap): план на полгода. Слева — этапы по месяцам и что входит в выбранный,
// справа — живой макет того, как это будет работать: в нём можно нажимать. Выбранный этап — в адресе (#media).
export default function Roadmap() {
  usePageTitle('Развитие сайта');
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [today] = useState(todayDay);
  const facts = useRef(null);
  // Выбранный этап живёт в адресе: без него — тот, что идёт сейчас или будет следующим.
  const fromHash = hash.slice(1);
  const active = PHASES.some((p) => p.key === fromHash) ? fromHash : currentPhase(today);

  // На телефоне описание этапа под планом: если его не видно, прокручиваем к нему.
  const select = (key) => {
    navigate({ hash: `#${key}` }, { replace: true });
    const el = facts.current;
    if (el && phoneQuery() && el.getBoundingClientRect().top > window.innerHeight * 0.7) {
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const index = PHASES.findIndex((p) => p.key === active);
  const phase = PHASES[index];
  const Demo = DEMOS[phase.key];
  const timer = countdown(today);
  const todayAt = today >= dayOf(SPAN_START) && today < dayOf(SPAN_END) ? (today - dayOf(SPAN_START)) / (dayOf(SPAN_END) - dayOf(SPAN_START)) * 100 : null;

  return (
    <div className="page-enter container page-bg rm-page" style={{ '--title-chars': 'Развитие'.length }}>
      <h1 className="page-title page-title--bg">Развитие</h1>

      <header className="rm-head">
        <p className="rm-lead">Команды сами ведут свои графики — сайт собирает их в одно расписание</p>
        <dl className="rm-stats">
          <div><dt>этапов</dt><dd>{PHASES.length}</dd></div>
          <div><dt>месяцев</dt><dd>{MONTHS.length}</dd></div>
          {timer && <div><dt>{timer.label}</dt><dd>{timer.n}</dd></div>}
        </dl>
      </header>

      {/* Части идут сеткой: на телефоне макет сразу под условием готовности, на десктопе — справа во всю высоту. */}
      <div className="rm-body">
        <section className="rm-plan" aria-label="Этапы по месяцам" style={{ '--months': MONTHS.length }}>
          <div className="rm-months" aria-hidden="true">
            {MONTHS.map((m) => <span key={m}><b className="rm-m-full">{m}</b><b className="rm-m-short">{m.slice(0, 3)}</b></span>)}
          </div>
          <ol className="rm-rows">
            {PHASES.map((p, i) => (
              <li key={p.key}>
                <button
                  type="button"
                  className={`rm-row${p.key === active ? ' is-on' : ''}${i === BASE ? ' is-base' : ''}`}
                  aria-pressed={p.key === active}
                  onClick={() => select(p.key)}
                >
                  <span className="rm-row-label">
                    <span className="rm-row-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="rm-row-name">{p.name}</span>
                  </span>
                  <span className="rm-track">
                    {i >= BASE && <span className={`rm-gate${i === BASE ? ' is-from' : ''}`} style={{ left: `${pct(PHASES[BASE].end)}%` }} />}
                    {todayAt !== null && <span className="rm-today" style={{ left: `${todayAt}%` }} />}
                    <span className="rm-bar" style={{ left: `${pct(p.start)}%`, width: `${pct(p.end) - pct(p.start)}%` }} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {/* Подпись к пунктиру основы: заканчивается на нём, под последней строкой. */}
          <p className="rm-gate-note" style={{ '--at': `${pct(PHASES[BASE].end)}%` }}>
            <span><span>с {short(PHASES[BASE].end)} — вход для команд</span></span>
          </p>
        </section>

        <section ref={facts} className="rm-facts" key={`facts-${phase.key}`} aria-live="polite">
          <div className="rm-facts-head">
            <span className="rm-facts-num">{String(index + 1).padStart(2, '0')}</span>
            <div className="rm-facts-title">
              <h2>{phase.name}</h2>
              <p>{range(phase)}</p>
            </div>
          </div>

          <p className="rm-done">
            <span className="rm-done-label">Готово, когда</span>
            <span className="rm-done-text">{phase.done}</span>
          </p>

          {(phase.seen || phase.after) && (
            <p className="rm-tags">
              {phase.seen && <span className={`rm-tag${phase.seen === 'Видно всем' ? ' is-public' : ''}`}>{phase.seen}</span>}
              {phase.after?.map((text) => <span key={text} className="rm-tag">{text}</span>)}
            </p>
          )}
        </section>

        <section className="rm-demo" aria-label={`Пример: ${phase.name}`}>
          <div className="rm-demo-top">
            <span className="rm-demo-label">Как это будет</span>
            <span className="rm-demo-hint">пример — нажимайте</span>
          </div>
          <Demo key={phase.key} />
        </section>

        <section className="rm-more" key={`more-${phase.key}`}>
          <div className="rm-lists">
            <div>
              <h3 className="rm-list-title">Первый выпуск</h3>
              <ul className="rm-chips">{phase.first.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
            {phase.later.length > 0 && (
              <div>
                <h3 className="rm-list-title">Потом</h3>
                <ul className="rm-chips is-later">{phase.later.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            )}
          </div>

          <nav className="rm-step" aria-label="Соседние этапы">
            {index > 0 && (
              <button type="button" className="rm-step-btn is-prev" onClick={() => select(PHASES[index - 1].key)}>
                <LongArrow width={22} stroke={4} /><span>{PHASES[index - 1].name}</span>
              </button>
            )}
            {index < PHASES.length - 1 && (
              <button type="button" className="rm-step-btn is-next" onClick={() => select(PHASES[index + 1].key)}>
                <span>{PHASES[index + 1].name}</span><LongArrow width={22} stroke={4} />
              </button>
            )}
          </nav>
        </section>
      </div>
    </div>
  );
}
