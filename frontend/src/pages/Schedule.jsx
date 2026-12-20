import { getLang, t } from '../i18n.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useChurch } from '../api/church.js';
import { churchToday, dayLabel, dayStamp, daysFromToday, isoDate, isoTime, shortDate, weekdayLabel } from '../api/dates.js';
import { EVENT_CATEGORIES, categoryLabel, eventKind, useEvents } from '../api/events.js';
import CalendarOptions from '../components/CalendarOptions.jsx';
import { CalendarAddIcon } from '../components/Icons.jsx';
import LoadStatus from '../components/LoadStatus.jsx';
import LongArrow from '../components/LongArrow.jsx';
import { ScheduleFeedSkeleton, ScheduleMonthSkeleton } from '../components/Skeletons.jsx';
import usePageTitle from '../components/usePageTitle.js';
import './Schedule.css';

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// Цвет точки и тон карточки дня в календаре «Месяц» по направлению; главное событие недели — всегда синее.
const CATEGORY_STYLE = {
  'Богослужение': { color: '#02407d', tone: 'purple' },
  'Таинство': { color: '#02407d', tone: 'purple' },
  'Молодёжь': { color: 'var(--c-third)', tone: 'wine' },
  'Дети': { color: 'var(--c-third)', tone: 'wine' },
  'Молитва': { color: '#231f20', tone: 'dark' },
  'Общение': { color: '#00b7e3', tone: 'yellow' },
};
const LEGEND = [['#02407d', 'Богослужение'], ['var(--c-third)', 'Молодёжь и дети'], ['#231f20', 'Молитва'], ['#00b7e3', 'Общение']];

const categoryColor = (e) => CATEGORY_STYLE[e.category]?.color ?? '#a3a3a3';
const eventTone = (e) => (e.main ? 'purple' : CATEGORY_STYLE[e.category]?.tone ?? 'dark');
const pad = (n) => String(n).padStart(2, '0');
const daysInMonth = ({ year, month }) => new Date(Date.UTC(year, month, 0)).getUTCDate();
// Месяц на delta вперёд или назад: { year: 2026, month: 12 } и 1 → { year: 2027, month: 1 }.
function shiftMonth({ year, month }, delta) {
  const index = year * 12 + month - 1 + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// Подпись в клетке календаря: время первого события и «+2». У события на весь день и многодневного времени нет.
function cellTime(items) {
  const time = items[0].multiDay ? null : items[0].timeLabel;
  return [time, items.length > 1 && `+${items.length - 1}`].filter(Boolean).join('  ');
}

// «1 событие», «3 события», «7 событий»; в английском — event/events, в киргизском форма одна.
function eventsWord(n) {
  if (getLang() === 'en') return n === 1 ? 'event' : 'events';

  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return t('событие');
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return t('события');
  return t('событий');
}

// Расписание по месяцам (макет «Расписание» в resources/): лента событий по дням или календарь месяца,
// фильтр по направлению и трансляции.
export default function Schedule() {
  usePageTitle(t('Расписание'));
  const today = useMemo(() => churchToday(), []);
  const [ym, setYm] = useState({ year: today.year, month: today.month });
  const [view, setView] = useState('list');
  const [pickedDay, setPickedDay] = useState(null);
  const [cats, setCats] = useState([]);
  const [online, setOnline] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const barRef = useRef(null);

  const dim = daysInMonth(ym);
  const monthPrefix = `${ym.year}-${pad(ym.month)}`;
  const { events, loading, error, retry } = useEvents({ from: `${monthPrefix}-01`, to: `${monthPrefix}-${pad(dim)}`, limit: 200 });

  const filtered = useMemo(
    () => events.filter((e) => (cats.length === 0 || cats.includes(e.category)) && (!online || e.live)),
    [events, cats, online],
  );

  // События по дням месяца; многодневное — в каждом своём дне этого месяца.
  const byDay = useMemo(() => {
    const map = new Map();
    const first = dayStamp({ ...ym, day: 1 });
    const last = dayStamp({ ...ym, day: dim });
    for (const e of filtered) {
      for (let stamp = Math.max(dayStamp(e), first); stamp <= Math.min(dayStamp(e.lastDay), last); stamp += 86_400_000) {
        const day = new Date(stamp).getUTCDate();
        map.set(day, [...(map.get(day) ?? []), e]);
      }
    }
    return new Map([...map].sort(([a], [b]) => a - b));
  }, [filtered, ym, dim]);

  const isCurrentMonth = ym.year === today.year && ym.month === today.month;
  const todayNum = isCurrentMonth ? today.day : null;
  // Выбранный день календаря: сегодня, а в другом месяце — первый день с событиями.
  const selDay = pickedDay ?? todayNum ?? (byDay.keys().next().value ?? 1);
  // В текущем месяце лента начинается с сегодняшнего дня, прошедшие дни сложены в плашку над ним.
  const hiddenDays = todayNum == null ? [] : [...byDay.keys()].filter((day) => day < todayNum);
  // Многодневное событие считаем один раз и не считаем вовсе, если оно ещё видно в ленте.
  const shownEvents = new Set([...byDay].filter(([day]) => !hiddenDays.includes(day)).flatMap(([, items]) => items));
  const hiddenCount = new Set(hiddenDays.flatMap((day) => byDay.get(day)).filter((e) => !shownEvents.has(e))).size;

  const filterCount = cats.length + (online ? 1 : 0);

  // В новом месяце прошедшие дни снова спрятаны.
  function goMonth(next) {
    setYm(next);
    setPickedDay(null);
    setShowPast(false);
  }

  // «Следующий месяц» в конце ленты: новый месяц открывается с начала — со строки управления.
  function goNextMonth() {
    goMonth(shiftMonth(ym, 1));
    barRef.current?.scrollIntoView({ block: 'start' });
  }

  function toggleCat(category) {
    setCats((list) => (list.includes(category) ? list.filter((c) => c !== category) : [...list, category]));
  }

  function resetFilters() {
    setCats([]);
    setOnline(false);
  }

  const viewTabs = [['list', 'Лента', 'Списком'], ['month', 'Месяц', 'Календарь']];

  return (
    <div className="page-enter container page-bg" style={{ '--title-chars': t('Расписание').length }}>
      <h1 className="page-title page-title--bg">Расписание</h1>

      {/* Одна строка: месяц со стрелками и фильтры — то, что решает, какие события видны, — справа «Подписаться».
          Выбранные направления на десктопе видны рядом с кнопкой, чтобы не забыть, что лента отфильтрована.
          Прошедшие дни сложены в плашку в начале ленты — там, где они и раскрываются. */}
      <div className="sched-bar" ref={barRef}>
        <MonthNav ym={ym} onChange={goMonth} />
        <Filters events={events} loading={loading} count={filtered.length} cats={cats} online={online} onToggle={toggleCat} onOnline={() => setOnline((on) => !on)} onReset={resetFilters} />
        {filterCount > 0 && (
          <div className="sched-d sched-active hide-scrollbar">
            {cats.map((category) => (
              <ActiveFilter key={category} label={categoryLabel(category)} onRemove={() => toggleCat(category)} />
            ))}
            {online && <ActiveFilter label={t('С трансляцией')} onRemove={() => setOnline(false)} />}
          </div>
        )}
        <Subscribe />
      </div>
      <div className="sched-seg">
        {viewTabs.map(([key, desktopLabel, mobileLabel]) => (
          <button key={key} type="button" className={view === key ? 'is-on' : ''} onClick={() => setView(key)} aria-pressed={view === key}>
            <span className="sched-d">{desktopLabel}</span>
            <span className="sched-m">{mobileLabel}</span>
          </button>
        ))}
      </div>

      {/* Пока грузится — заготовка ленты или календаря; не загрузилось — сообщение с «Повторить». */}
      {error ? (
        <div style={{ marginTop: 24 }}><LoadStatus error={error} onRetry={retry} /></div>
      ) : loading ? (
        view === 'list' ? <ScheduleFeedSkeleton /> : <ScheduleMonthSkeleton />
      ) : view === 'list' ? (
        <>
          <ListView key={monthPrefix} byDay={byDay} ym={ym} todayNum={todayNum} pastCount={hiddenCount} showPast={showPast} onTogglePast={() => setShowPast((on) => !on)} hasFilters={filterCount > 0} onReset={resetFilters} />
          <NextMonth ym={shiftMonth(ym, 1)} onClick={goNextMonth} />
        </>
      ) : (
        <MonthView ym={ym} byDay={byDay} selDay={selDay} todayNum={todayNum} onPick={setPickedDay} />
      )}
    </div>
  );
}

// Совпадает ли медиазапрос сейчас; следит за поворотом экрана и изменением окна.
function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

// Закрывает всплывающее окно кликом мимо него и клавишей Esc. ref — кнопка вместе с окном; portalRef — окно,
// если оно вынесено в портал: клик внутри них «мимо» не считается.
function useDismiss(open, setOpen, ref, portalRef = null) {
  useEffect(() => {
    if (!open) return undefined;

    const onPointer = (event) => {
      if (!ref.current?.contains(event.target) && !portalRef?.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen, ref, portalRef]);
}

const Chevron = ({ dir }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'M8.5 3 4.5 7l4 4' : dir === 'right' ? 'M5.5 3l4 4-4 4' : 'M3 5.5l4 4 4-4'} />
  </svg>
);

// ⟵ Декабрь ⌄ ⟶ — стрелки листают месяцы, нажатие на название открывает выбор месяца. Стрелки длинные, как в строках
// ленты: галочка в строке одна и значит «открыть выбор». Год у названия — только у другого года («Январь 2027»),
// экранный диктор слышит его всегда. Место под название — по самому длинному месяцу, чтобы стрелка не прыгала.
// В окне выбора год стоит слева, его стрелки — справа, «Сегодня» — только когда открыт другой месяц.
function MonthNav({ ym, onChange }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(ym.year);
  const ref = useRef(null);
  const now = churchToday();
  // Годы в выборе — как в календаре церкви: прошлый, текущий и два вперёд.
  const minYear = now.year - 1;
  const maxYear = now.year + 2;
  const isNow = ym.year === now.year && ym.month === now.month;

  useDismiss(open, setOpen, ref);

  function toggle() {
    setYear(ym.year);
    setOpen((on) => !on);
  }

  function go(next) {
    setOpen(false);
    onChange(next);
  }

  return (
    <div className="sched-monthnav" ref={ref}>
      <button type="button" className="sched-arrow is-prev" onClick={() => go(shiftMonth(ym, -1))} aria-label="Предыдущий месяц"><LongArrow width={22} stroke={5} /></button>
      <button type="button" className="sched-month" onClick={toggle} aria-expanded={open} aria-haspopup="dialog">
        <span className="sched-month-label">
          <span className="sched-month-name">{t(MONTHS[ym.month - 1])}</span>
          <span className={ym.year === now.year ? 'visually-hidden' : 'sched-month-year'}>{ym.year}</span>
        </span>
        <span className="sched-month-caret"><Chevron dir="down" /></span>
      </button>
      <button type="button" className="sched-arrow" onClick={() => go(shiftMonth(ym, 1))} aria-label="Следующий месяц"><LongArrow width={22} stroke={5} /></button>

      {open && (
        <div className="sched-pop" role="dialog" aria-label={t('Выбор месяца')}>
          <div className="sched-pop-head">
            <span className="sched-pop-year">{year}</span>
            {!isNow && <button type="button" className="sched-pop-today" onClick={() => go({ year: now.year, month: now.month })}>Сегодня</button>}
            <button type="button" className="sched-pop-arrow" onClick={() => setYear((y) => y - 1)} disabled={year <= minYear} aria-label="Предыдущий год"><Chevron dir="left" /></button>
            <button type="button" className="sched-pop-arrow" onClick={() => setYear((y) => y + 1)} disabled={year >= maxYear} aria-label="Следующий год"><Chevron dir="right" /></button>
          </div>
          <div className="sched-pop-months">
            {MONTHS.map((name, index) => {
              const month = index + 1;
              const current = year === now.year && month === now.month;
              const classes = [year === ym.year && month === ym.month && 'is-on', current && 'is-now'].filter(Boolean).join(' ');
              return (
                <button key={name} type="button" className={classes || undefined} onClick={() => go({ year, month })} aria-current={current ? 'date' : undefined}>
                  {t(name)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// Кнопка «Фильтры»: на десктопе открывает карточку под собой, на телефоне — шторку снизу: до неё легко дотянуться
// пальцем, и внизу помещается «Показать 12 событий». Пока фильтр включён, кнопка тёмная и с числом.
// Направления можно выбрать несколько; которых в этом месяце нет — не нажать: лента по ним была бы пустой.
// Выбранное остаётся нажимаемым, чтобы его можно было снять и в месяце, где таких событий нет.
function Filters({ events, loading, count, cats, online, onToggle, onOnline, onReset }) {
  const [open, setOpen] = useState(false);
  const phone = useMedia('(max-width: 860px)');
  const ref = useRef(null);
  const panelRef = useRef(null);
  const active = cats.length + (online ? 1 : 0);
  const present = new Set(events.map((e) => e.category));
  const unavailable = (has, on) => !loading && !has && !on;

  useDismiss(open, setOpen, ref, panelRef);

  // Под шторкой страница не прокручивается.
  useEffect(() => {
    if (!open || !phone) return undefined;

    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, [open, phone]);

  const panel = (
    <div className="sched-filters-panel" ref={panelRef} role="dialog" aria-modal={phone || undefined} aria-label={t('Фильтры')}>
      {phone && (
        <>
          <div className="sched-sheet-handle" aria-hidden="true" />
          <div className="sched-sheet-title">Фильтры</div>
        </>
      )}
      <div className="sched-filters-top">
        <span className="sched-filters-label">Направление</span>
        {active > 0 && <button type="button" className="sched-filters-reset" onClick={onReset}>Сбросить</button>}
      </div>
      <div className="sched-filters-chips">
        {EVENT_CATEGORIES.map((category) => {
          const on = cats.includes(category);
          return (
            <button key={category} type="button" className={`sched-type${on ? ' is-on' : ''}`} onClick={() => onToggle(category)} aria-pressed={on} disabled={unavailable(present.has(category), on)}>
              {categoryLabel(category)}
            </button>
          );
        })}
      </div>
      <div className="sched-filters-sep" />
      <button type="button" className={`sched-type sched-type--live${online ? ' is-on' : ''}`} onClick={onOnline} aria-pressed={online} disabled={unavailable(events.some((e) => e.live), online)}>
        С трансляцией
      </button>
      <button type="button" className="sched-filters-apply" onClick={() => setOpen(false)}>
        <span>{t('Показать')} {count} {eventsWord(count)}</span>
        <span className="sched-filters-go"><LongArrow width={20} stroke={5} /></span>
      </button>
    </div>
  );

  return (
    <div className="sched-filters" ref={ref}>
      <button type="button" className={`sched-filters-btn${active ? ' is-active' : ''}${open ? ' is-open' : ''}`} onClick={() => setOpen((on) => !on)} aria-expanded={open} aria-haspopup="dialog">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
        <span className="sched-filters-text">Фильтры</span>
        {active > 0 && <span className="sched-filters-count">{active}</span>}
      </button>
      {/* Шторка — в портале: у страницы есть анимация с transform, и fixed внутри неё встал бы не к экрану. */}
      {open && (phone
        ? createPortal(<div className="sched-sheet"><div className="sched-sheet-backdrop" />{panel}</div>, document.body)
        : panel)}
    </div>
  );
}

// Выбранный фильтр в строке на десктопе: подпись и ✕ — снимается одним нажатием.
function ActiveFilter({ label, onRemove }) {
  return (
    <button type="button" className="sched-active-chip" onClick={onRemove} aria-label={`${t('Снять фильтр')}: ${label}`}>
      {label}
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 2l6 6M8 2 2 8" /></svg>
    </button>
  );
}

// «Следующий месяц · Январь ⟶» в конце ленты: дочитал месяц — листаешь дальше, не возвращаясь к стрелкам наверху.
function NextMonth({ ym, onClick }) {
  return (
    <button type="button" className="sched-next" onClick={onClick}>
      <span className="sched-next-label">{t('Следующий месяц')}</span>
      <span className="sched-next-month">
        {t(MONTHS[ym.month - 1])}
        {ym.year !== churchToday().year && <> <span className="sched-next-year">{ym.year}</span></>}
      </span>
      <LongArrow width={28} stroke={2.6} />
    </button>
  );
}

// Лента: слева число и день недели, справа события дня строками расписания — время, название и одна строка подписи.
// Сегодняшний день — на тёплой подложке, без отдельной метки «Сегодня». В текущем месяце прошедшие дни свёрнуты
// над сегодняшним (PastFold) и раскрываются там же. Прошедший день — тихий: серым, без цветных афиш. key у ListView — месяц.
function ListView({ byDay, ym, todayNum, pastCount, showPast, onTogglePast, hasFilters, onReset }) {
  const days = [...byDay.entries()];
  const past = todayNum == null ? [] : days.filter(([day]) => day < todayNum);
  const upcoming = days.slice(past.length);

  if (days.length === 0) {
    return (
      <div className="sched-empty">
        <div className="sched-empty-title">Ничего не нашлось</div>
        {hasFilters ? (
          <>
            <div className="sched-empty-text">В этом месяце по выбранным фильтрам собраний нет. Снимите часть условий или переключите месяц.</div>
            <button type="button" className="sched-empty-btn" onClick={onReset}>Сбросить фильтры</button>
          </>
        ) : (
          <div className="sched-empty-text">В этом месяце собраний нет.</div>
        )}
      </div>
    );
  }

  const renderDay = ([day, items]) => {
    const isPast = daysFromToday({ ...ym, day }) < 0;
    const classes = ['sched-feed-day', day === todayNum && 'is-today', isPast && 'is-past'].filter(Boolean).join(' ');

    return (
      <section key={day} className={classes} aria-current={day === todayNum ? 'date' : undefined}>
        <div className="sched-feed-date">
          <span className="sched-feed-num">{day}</span>
          <span className="sched-feed-dow">
            <span className="sched-d">{weekdayLabel({ ...ym, day })}</span>
            <span className="sched-m">{shortDate({ ...ym, day }).dow}</span>
          </span>
        </div>
        <div className="sched-feed-items">
          {items.map((e) => <FeedEvent key={e.id} event={e} date={{ ...ym, day }} past={isPast} />)}
        </div>
      </section>
    );
  };

  return (
    <div className="sched-feed-wrap">
      {past.length > 0 && (
        <PastFold count={pastCount} open={showPast} onToggle={onTogglePast}>
          {past.map(renderDay)}
        </PastFold>
      )}
      {upcoming.length > 0 ? (
        <div className="sched-feed">{upcoming.map(renderDay)}</div>
      ) : (
        <div className="sched-empty">
          <div className="sched-empty-title">Собрания этого месяца прошли</div>
          <div className="sched-empty-text">Переключите на следующий месяц или откройте прошедшие.</div>
        </div>
      )}
    </div>
  );
}

// Отступ капсулы от верха экрана, пока раскрытые дни прокручиваются под ней.
const FOLD_STICKY_TOP = 10;

// Прошедшие дни месяца, свёрнутые в линию сгиба с капсулой «Прошедшие · 18 событий ⌄». Дат на ней нет: и так ясно,
// что это дни до сегодняшнего, а числа над «17» спорили бы с ним. По нажатию дни раскрываются вниз, капсула остаётся
// на месте — страница не прыгает. Пока дни раскрыты, капсула «Скрыть прошедшие» плавает у верха экрана — свернуть
// можно из любого места; страница при этом возвращается к линии, и капсула остаётся под пальцем.
function PastFold({ count, open, onToggle, children }) {
  const ref = useRef(null);

  function toggle() {
    const top = ref.current?.getBoundingClientRect().top ?? 0;
    if (open && top < FOLD_STICKY_TOP) window.scrollBy(0, top - FOLD_STICKY_TOP);
    onToggle();
  }

  return (
    <section className={`sched-fold${open ? ' is-open' : ''}`} ref={ref} style={{ '--fold-top': `${FOLD_STICKY_TOP}px` }}>
      <button type="button" className="sched-fold-btn" onClick={toggle} aria-expanded={open} aria-controls="sched-fold-days">
        {/* Через t(): React меняет текст в том же узле, а translatePage() такие правки не видит. */}
        <span>{open ? t('Скрыть прошедшие') : t('Прошедшие')}</span>
        {/* Многодневное, которое ещё идёт, считается в ленте ниже — среди прошедших может не остаться ни одного. */}
        {!open && count > 0 && <span className="sched-fold-count">{count} {eventsWord(count)}</span>}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
      </button>
      {/* Свёрнутые дни не уходят из разметки — высота плавно раскрывается; inert убирает их из фокуса и от экранного диктора. */}
      <div className="sched-fold-body" id="sched-fold-days" inert={!open}>
        <div className="sched-fold-days">{children}</div>
      </div>
    </section>
  );
}

// Что стоит в колонке времени в этот день. «Весь день» — только у события, где это указано (allDay).
// Многодневное событие со временем — время начала в первый день, в остальные колонка пустая: срок — в подписи.
function rowTime(e, date) {
  if (e.allDay) return { allDay: true };
  if (dayStamp(date) === dayStamp(isoDate(e.startsAt))) return { time: isoTime(e.startsAt) };

  return {};
}

// Строка ленты: время, название и подпись — пометка, срок многодневного события, место, трансляция. Описания нет —
// оно на странице события. Богослужение и главное событие — плашкой цвета своей афиши, остальное — простой строкой;
// многодневное событие плашкой только в первый день, в остальные — строкой, чтобы лента не пестрела.
// Прошедшее — простой серой строкой без пометки («Нужна регистрация» уже ни к чему): афиша зовёт прийти, а прийти уже нельзя.
function FeedEvent({ event: e, date, past = false }) {
  const when = rowTime(e, date);
  const stamp = dayStamp(date);
  const firstDay = stamp === dayStamp(isoDate(e.startsAt));
  const info = [e.multiDay && e.untilLabel, e.place, e.live && t('Трансляция')].filter(Boolean).join(' · ');

  return (
    <Link to={`/schedule/${e.id}`} className={`sched-row is-${firstDay && !past ? eventKind(e) : 'regular'}${past ? ' is-past' : ''}`}>
      <span className="sched-row-time">
        {when.allDay ? <span className="sched-row-allday">{t('Весь день')}</span> : when.time}
      </span>
      <span className="sched-row-main">
        <span className="sched-row-title">{e.title}</span>
        {((e.notice && !past) || info) && (
          <span className="sched-row-meta">
            {e.notice && !past && <span className="sched-row-notice">{e.notice}</span>}
            {info && <span>{info}</span>}
          </span>
        )}
      </span>
      <span className="sched-row-arrow"><LongArrow width={28} stroke={2.6} /></span>
    </Link>
  );
}

// Календарь месяца и события выбранного дня.
function MonthView({ ym, byDay, selDay, todayNum, onPick }) {
  const dim = daysInMonth(ym);
  const startDow = (new Date(Date.UTC(ym.year, ym.month - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((startDow + dim) / 7) * 7 }, (_, i) => i - startDow + 1);
  const dayEvents = byDay.get(selDay) ?? [];
  const selDow = (startDow + selDay - 1) % 7;
  const selLabel = `${dayLabel({ ...ym, day: selDay })} · ${t(['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'][selDow]).toLowerCase()}`;

  return (
    <div className="sched-monthview">
      <div className="sched-calendar">
        <div className="sched-weekdays">
          {WEEKDAYS.map((name) => <div key={name}>{t(name)}</div>)}
        </div>
        <div className="sched-grid">
          {cells.map((day, i) => {
            const inMonth = day >= 1 && day <= dim;
            if (!inMonth) return <span key={i} className="sched-cell is-out" />;

            const items = byDay.get(day) ?? [];
            const classes = ['sched-cell', items.length && 'has-events', day === selDay && 'is-sel', day === todayNum && 'is-today'].filter(Boolean).join(' ');

            return (
              <button key={i} type="button" className={classes} onClick={() => onPick(day)} aria-pressed={day === selDay}>
                <span className="sched-cell-num">{day}</span>
                <span className="sched-cell-foot">
                  <span className="sched-cell-time">{items.length ? cellTime(items) : ''}</span>
                  <span className="sched-cell-dots">
                    {items.slice(0, 4).map((e) => <span key={e.id} className="sched-dot" style={{ '--dot': categoryColor(e) }} />)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="sched-legend">
          {LEGEND.map(([color, label]) => (
            <span key={label}><span className="sched-dot" style={{ '--dot': color }} />{label}</span>
          ))}
        </div>
      </div>

      <div className="sched-day">
        <div className="sched-day-head">
          <span className="sched-day-label">{selLabel}</span>
          <span className="sched-day-count">{dayEvents.length} {eventsWord(dayEvents.length)}</span>
        </div>
        <div className="sched-day-list">
          {dayEvents.map((e) => (
            <Link key={e.id} to={`/schedule/${e.id}`} className={`sched-day-card tone-${eventTone(e)}`}>
              <span style={{ minWidth: 0, flex: 1 }} className="sched-day-body">
                <span className="sched-day-time">{e.timeRange}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="sched-day-title">{e.title}</span>
                  <span className="sched-day-place">{[e.place, e.category && categoryLabel(e.category)].filter(Boolean).join(' · ')}</span>
                </span>
              </span>
              <span className="sched-day-knob" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
        {dayEvents.length === 0 && (
          <div className="sched-day-empty">
            <div className="sched-empty-title">Нет встреч</div>
            <div className="sched-empty-text">
              <span className="sched-d">Выберите день с цветной точкой — там есть собрание.</span>
              <span className="sched-m">В этот день собраний не запланировано.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// «+ Подписаться»: расписание календарём, который обновляется сам.
function Subscribe() {
  const feed = useChurch()?.calendarFeed;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!feed) return null;

  async function copyFeedLink() {
    try {
      await navigator.clipboard.writeText(feed.ics);
      setCopied(true);
    } catch {
      window.prompt(t('Ссылка на расписание'), feed.ics);
    }
  }

  return (
    <div className="sched-subscribe">
      <button type="button" className={`sched-subscribe-btn${open ? ' is-on' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <CalendarAddIcon />
        {/* На телефоне видна только иконка, подпись остаётся для экранного диктора. */}
        <span className="sched-subscribe-text">Подписаться</span>
      </button>
      {open && (
        <div className="sched-subscribe-pop">
          <div style={{ font: '500 13px/1.5 var(--f-sans)', color: 'var(--c-gray-text)' }}>
            Расписание появится в вашем календаре и будет обновляться само.
          </div>
          <CalendarOptions
            options={[
              { label: t('Google Календарь'), href: feed.google, external: true },
              { label: t('Apple, Outlook и другие'), href: feed.webcal },
              { label: copied ? t('Ссылка скопирована') : t('Скопировать ссылку'), hint: t('Для Яндекс Календаря и других: «Подписаться по ссылке»'), onClick: copyFeedLink },
            ]}
          />
        </div>
      )}
    </div>
  );
}
