import { useEffect, useRef, useState } from 'react';

// Живые макеты для страницы «Развитие сайта» (pages/Roadmap.jsx): как будет работать каждый этап.
// Данные условные, всё хранится в памяти страницы (кроме отмеченных вопросов подготовки) и никуда не уходит.

const GEN = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const at = (iso) => new Date(`${iso}T00:00:00Z`);
const dayMonth = (iso) => `${at(iso).getUTCDate()} ${GEN[at(iso).getUTCMonth()]}`;
const dow = (iso) => DOW[at(iso).getUTCDay()];
const clock = () => new Date().toTimeString().slice(0, 5);

// Воскресенья подряд с даты from.
function sundays(from, count) {
  return Array.from({ length: count }, (_, i) => new Date(at(from).getTime() + i * 7 * 864e5).toISOString().slice(0, 10));
}

// Всплывающая строка внутри макета — как сообщение бота; гаснет сама.
function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (text) => {
    clearTimeout(timer.current);
    setToast((prev) => ({ text, n: (prev?.n ?? 0) + 1 }));
    timer.current = setTimeout(() => setToast(null), 3200);
  };
  return [toast, show];
}

function Toast({ toast }) {
  return (
    <div className="rmd-toast-slot" aria-live="polite">
      {toast && (
        <p key={toast.n} className="rmd-toast">
          <span className="rmd-toast-from">Бот</span>
          <span>{toast.text}</span>
        </p>
      )}
    </div>
  );
}

// Переключатель-капсула: варианты в одну строку.
// wrap — длинный набор переносится на новую строку отдельными чипами, а не прокручивается.
function Seg({ items, value, onChange, label, wrap = false }) {
  return (
    <div className={`rmd-seg hide-scrollbar${wrap ? ' is-wrap' : ''}`} role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.value} type="button" className={item.value === value ? 'is-on' : ''} aria-pressed={item.value === value} onClick={() => onChange(item.value)}>
          {item.label}
          {item.note && <small>{item.note}</small>}
        </button>
      ))}
    </div>
  );
}

/* ===== Подготовка: вопросы к командам ===== */

const QUESTIONS = [
  { who: 'Пастор', items: ['Где сейчас ведётся график проповедников?', 'Подтверждать каждую запись?', 'На какой срок открывать даты?'] },
  { who: 'Медиа', items: ['Какие позиции и на каких событиях?', 'Сколько людей в команде?', 'За сколько до начала сбор?'] },
  { who: 'Дежурный', items: ['Сколько ключей и от чего?', 'Кому выдавать без согласования?', 'Дежурный по ключам — тот же, что в «Беседах»?'] },
  { who: 'Админ', items: ['Какие помещения и сколько мест?', 'Кто утверждает бронь?'] },
  { who: 'Лавка', items: ['Где сейчас учёт книг?', 'Показывать цены на сайте?', 'Нужна кнопка «Отложить»?'] },
  { who: 'Все', items: ['У всех ли есть Telegram?', 'Согласие на обработку данных'] },
];
const QUESTIONS_KEY = 'roadmap:questions';
const TOTAL = QUESTIONS.reduce((n, q) => n + q.items.length, 0);

function readSolved() {
  try {
    return JSON.parse(localStorage.getItem(QUESTIONS_KEY)) ?? [];
  } catch {
    return [];
  }
}

// Подготовка: вопросы по командам, отмеченные запоминаются в браузере — удобно идти по ним на встрече.
export function PrepDemo() {
  const [who, setWho] = useState(QUESTIONS[0].who);
  const [solved, setSolved] = useState(readSolved);
  const toggle = (id) => {
    const next = solved.includes(id) ? solved.filter((x) => x !== id) : [...solved, id];
    setSolved(next);
    try {
      localStorage.setItem(QUESTIONS_KEY, JSON.stringify(next));
    } catch {
      // приватный режим: отметки живут до перезагрузки
    }
  };
  const group = QUESTIONS.find((q) => q.who === who);
  const count = (q) => q.items.filter((_, i) => solved.includes(`${q.who}:${i}`)).length;

  return (
    <div className="rmd rmd-prep">
      <div className="rmd-score">
        <span className="rmd-big">{solved.length}</span>
        <span className="rmd-score-of">из {TOTAL} решено</span>
      </div>
      <div className="rmd-segbar" aria-hidden="true">
        {QUESTIONS.flatMap((q) => q.items.map((_, i) => <i key={`${q.who}:${i}`} className={solved.includes(`${q.who}:${i}`) ? 'is-on' : ''} />))}
      </div>
      <Seg
        label="Кому вопросы"
        value={who}
        onChange={setWho}
        items={QUESTIONS.map((q) => ({ value: q.who, label: q.who, note: `${count(q)}/${q.items.length}` }))}
      />
      <ul className="rmd-checks">
        {group.items.map((text, i) => {
          const id = `${who}:${i}`;
          return (
            <li key={id}>
              <label className={solved.includes(id) ? 'is-on' : ''}>
                <input type="checkbox" checked={solved.includes(id)} onChange={() => toggle(id)} />
                <span className="rmd-check" aria-hidden="true" />
                <span>{text}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ===== Книжная лавка: витрина ===== */

const BOOKS = [
  { id: 1, title: 'Библия', sub: 'синодальный перевод', cat: 'Библии', price: 900, stock: 'есть', tone: 'ink' },
  { id: 2, title: 'Библия для детей', sub: 'с картинками', cat: 'Детям', price: 650, stock: 'мало', tone: 'main' },
  { id: 3, title: 'Сборник песен', sub: 'Поклонная гора', cat: 'Песни', price: 350, stock: 'есть', tone: 'second' },
  { id: 4, title: 'Новый Завет', sub: 'и Псалтирь', cat: 'Библии', price: 400, stock: 'нет', tone: 'third' },
  { id: 5, title: 'Ноев ковчег', sub: 'раскраска', cat: 'Детям', price: 200, stock: 'есть', tone: 'fir' },
  { id: 6, title: 'Открытки', sub: 'со стихами', cat: 'Подарки', price: 150, stock: 'есть', tone: 'warm' },
];
const CATS = ['Все', 'Библии', 'Детям', 'Песни', 'Подарки'];

// Лавка: категории, поиск, наличие и «Отложить» — лавке уходит сообщение, книга ждёт до воскресенья.
export function ShopDemo() {
  const [cat, setCat] = useState('Все');
  const [query, setQuery] = useState('');
  const [held, setHeld] = useState([]);
  const [toast, showToast] = useToast();
  const q = query.trim().toLowerCase();
  const list = BOOKS.filter((b) => (cat === 'Все' || b.cat === cat) && (!q || `${b.title} ${b.sub}`.toLowerCase().includes(q)));
  const hold = (book) => {
    setHeld([...held, book.id]);
    showToast(`Лавке: «${book.title}» отложить до воскресенья`);
  };

  return (
    <div className="rmd rmd-shop">
      <input className="rmd-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти книгу" />
      <Seg label="Категории" value={cat} onChange={setCat} items={CATS.map((c) => ({ value: c, label: c }))} />
      <ul className="rmd-books">
        {list.map((b) => (
          <li key={b.id} className="rmd-book">
            <div className={`rmd-cover is-${b.tone}`}>
              <span className="rmd-cover-title">{b.title}</span>
              <span className="rmd-cover-sub">{b.sub}</span>
            </div>
            <div className="rmd-book-meta">
              <span className="rmd-price">{b.price} ₽</span>
              <span className={`rmd-stock is-${b.stock === 'есть' ? 'yes' : b.stock === 'мало' ? 'few' : 'no'}`}>{b.stock}</span>
            </div>
            {b.stock === 'нет' ? (
              <button type="button" className="rmd-btn" disabled>Нет в наличии</button>
            ) : held.includes(b.id) ? (
              <button type="button" className="rmd-btn is-done" disabled>Отложено</button>
            ) : (
              <button type="button" className="rmd-btn is-main" onClick={() => hold(b)}>Отложить</button>
            )}
          </li>
        ))}
        {list.length === 0 && <li className="rmd-empty">Ничего не нашлось</li>}
      </ul>
      <Toast toast={toast} />
    </div>
  );
}

/* ===== Админка расписания: календарь и шаблоны ===== */

const WEEK_FROM = '2027-03-15';
const TEMPLATES = [
  { id: 'prayer', dow: 3, time: '19:00', title: 'Молитвенное собрание' },
  { id: 'groups', dow: 4, time: '19:00', title: 'Домашние группы' },
  { id: 'service', dow: 0, time: '11:00', title: 'Богослужение', main: true },
  { id: 'youth', dow: 0, time: '17:00', title: 'Молодёжь' },
];
const weekDays = (w) => Array.from({ length: 7 }, (_, i) => new Date(at(WEEK_FROM).getTime() + (w * 7 + i) * 864e5).toISOString().slice(0, 10));

function Chevron({ back }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 2l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Админка: неделя по дням. «По шаблонам» ставит регулярные служения сами, вручную остаётся только особенное;
// нажатое событие переносится на день раньше или позже.
export function AdminDemo() {
  const [week, setWeek] = useState(0);
  const [events, setEvents] = useState([{ id: 'concert', date: '2027-03-20', time: '18:00', title: 'Концерт хора' }]);
  const [picked, setPicked] = useState(null);
  const [toast, showToast] = useToast();
  const days = weekDays(week);
  const inWeek = events.filter((e) => days.includes(e.date));
  const current = inWeek.find((e) => e.id === picked);

  const goWeek = (w) => {
    setWeek(w);
    setPicked(null);
  };
  const fill = () => {
    const add = TEMPLATES
      .map((tpl) => ({ ...tpl, id: `${tpl.id}-${week}`, date: days.find((d) => at(d).getUTCDay() === tpl.dow), tpl: true }))
      .filter((e) => !events.some((x) => x.id === e.id));
    setEvents([...events, ...add]);
    showToast(add.length ? `Сайт и календари обновлены: +${add.length}` : 'Шаблоны этой недели уже на месте');
  };
  const move = (step) => {
    const i = days.indexOf(current.date) + step;
    setEvents(events.map((e) => (e.id === current.id ? { ...e, date: days[i] } : e)));
    showToast(`Перенесено на ${dow(days[i])}, ${dayMonth(days[i])}`);
  };
  const remove = () => {
    setEvents(events.filter((e) => e.id !== current.id));
    setPicked(null);
  };

  return (
    <div className="rmd rmd-admin">
      <div className="rmd-row">
        <div className="rmd-weeknav">
          <button type="button" aria-label="Прошлая неделя" disabled={week === 0} onClick={() => goWeek(week - 1)}><Chevron back /></button>
          <span>{dayMonth(days[0])} — {dayMonth(days[6])}</span>
          <button type="button" aria-label="Следующая неделя" disabled={week === 2} onClick={() => goWeek(week + 1)}><Chevron /></button>
        </div>
        <span className="rmd-counter"><b>{inWeek.filter((e) => !e.tpl).length}</b> вручную</span>
      </div>
      <ul className="rmd-week">
        {days.map((d) => (
          <li key={d} className="rmd-weekday">
            <span className="rmd-weekday-date"><b>{at(d).getUTCDate()}</b><small>{dow(d)}</small></span>
            <span className="rmd-weekday-events">
              {inWeek.filter((e) => e.date === d).sort((a, b) => a.time.localeCompare(b.time)).map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`rmd-ev${e.main ? ' is-main' : ''}${e.tpl ? ' is-tpl' : ''}${picked === e.id ? ' is-picked' : ''}`}
                  aria-pressed={picked === e.id}
                  onClick={() => setPicked(picked === e.id ? null : e.id)}
                >
                  <time>{e.time}</time>
                  {e.title}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {current ? (
        <div className="rmd-editbar">
          <span className="rmd-editbar-title">{current.title}</span>
          <button type="button" className="rmd-btn is-small" disabled={current.date === days[0]} onClick={() => move(-1)}>← День</button>
          <button type="button" className="rmd-btn is-small" disabled={current.date === days[6]} onClick={() => move(1)}>День →</button>
          <button type="button" className="rmd-btn is-small is-signal" onClick={remove}>Убрать</button>
        </div>
      ) : (
        <button type="button" className="rmd-btn is-ink is-wide" onClick={fill}>Заполнить неделю по шаблонам</button>
      )}
      <Toast toast={toast} />
    </div>
  );
}

/* ===== Общая основа: вход и кабинет ===== */

const MY_PLAN = [
  { id: 'sound', date: '2027-04-18', what: 'Звук', note: 'сбор в 9:30' },
  { id: 'sermon', date: '2027-04-25', what: 'Проповедь', note: 'тема не указана', action: 'Указать тему' },
  { id: 'room', date: '2027-04-29', what: 'Малый зал', note: '19:00–21:00 · бронь' },
];

// Основа: вход через бота без пароля и кабинет «Моё служение» с ближайшими делами человека.
export function BaseDemo() {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState([]);
  const [remind, setRemind] = useState(true);

  if (step === 0) {
    return (
      <div className="rmd rmd-base">
        <div className="rmd-phone is-center">
          <span className="rmd-phone-eyebrow">pg.church/me</span>
          <p className="rmd-phone-title">Вход для команд</p>
          <button type="button" className="rmd-btn is-main is-wide" onClick={() => setStep(1)}>Войти через Telegram</button>
          <span className="rmd-phone-note">без пароля</span>
        </div>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div className="rmd rmd-base">
        <div className="rmd-phone is-chat">
          <span className="rmd-phone-eyebrow">Бот церкви</span>
          <div className="rmd-bubble">
            <p>Ссылка для входа действует 10 минут</p>
            <button type="button" className="rmd-btn is-main is-wide" onClick={() => setStep(2)}>Открыть кабинет</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="rmd rmd-base">
      <div className="rmd-phone">
        <div className="rmd-phone-head">
          <p className="rmd-phone-title">Моё служение</p>
          <button type="button" className="rmd-link" onClick={() => { setStep(0); setDone([]); }}>Выйти</button>
        </div>
        <p className="rmd-teams"><span>Медиа</span><span>Проповедники</span></p>
        <ul className="rmd-plan">
          {MY_PLAN.map((item) => (
            <li key={item.id}>
              <span className="rmd-date">
                <b>{at(item.date).getUTCDate()}</b>
                <span><i>{GEN[at(item.date).getUTCMonth()]}</i><small>{dow(item.date)}</small></span>
              </span>
              <span className="rmd-plan-text">
                <b>{item.what}</b>
                <small>{done.includes(item.id) ? 'тема указана' : item.note}</small>
              </span>
              {item.action && !done.includes(item.id) && (
                <button type="button" className="rmd-btn is-small" onClick={() => setDone([...done, item.id])}>{item.action}</button>
              )}
            </li>
          ))}
        </ul>
        <label className="rmd-switch">
          <span>Напоминать в Telegram</span>
          <input type="checkbox" checked={remind} onChange={() => setRemind(!remind)} />
          <span className="rmd-switch-knob" aria-hidden="true" />
        </label>
      </div>
    </div>
  );
}

/* ===== Справочник церкви: пилот на служителях ===== */

const MEMBERS = [
  { id: 'ak', name: 'Андрей К.', teams: ['Проповедники'], next: 'вс, 6 июн · проповедь' },
  { id: 'ml', name: 'Мария Л.', teams: ['Проповедники', 'Дежурные'], next: 'вс, 6 июн · дежурство' },
  { id: 'sv', name: 'Светлана В.', teams: ['Дети', 'Проповедники'], next: 'вс, 13 июн · детское служение' },
  { id: 'dr', name: 'Дмитрий Р.', teams: ['Медиа'], next: 'вс, 6 июн · звук' },
  { id: 'en', name: 'Елена Н.', teams: ['Медиа'], next: 'вс, 13 июн · слайды' },
  { id: 'it', name: 'Илья Т.', teams: ['Медиа'], next: 'вс, 6 июн · трансляция' },
  { id: 'om', name: 'Ольга М.', teams: ['Прославление', 'Медиа'], next: 'вс, 6 июн · репетиция' },
  { id: 'ps', name: 'Павел С.', teams: ['Молодёжь', 'Медиа'], next: 'вс, 6 июн · молодёжная встреча' },
];
const MEMBER_TEAMS = ['Все', 'Проповедники', 'Медиа', 'Прославление', 'Дети', 'Молодёжь'];
const initials = (name) => name.split(' ').map((w) => w[0]).join('');

// Справочник: сначала только служители — поиск по имени и служению, карточка с ближайшим служением и связью.
// «Все члены» откроются, когда служители проверят справочник на себе.
export function PeopleDemo() {
  const [scope, setScope] = useState('team');
  const [team, setTeam] = useState('Все');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [toast, showToast] = useToast();
  const q = query.trim().toLowerCase();
  const list = MEMBERS.filter((m) => (team === 'Все' || m.teams.includes(team)) && (!q || `${m.name} ${m.teams.join(' ')}`.toLowerCase().includes(q)));

  return (
    <div className="rmd rmd-people">
      <Seg
        label="Кто в справочнике"
        value={scope}
        onChange={setScope}
        items={[{ value: 'team', label: 'Служители', note: 'пилот' }, { value: 'all', label: 'Все члены', note: 'потом' }]}
      />
      {scope === 'all' ? (
        <div className="rmd-locked">
          <span className="rmd-lock" aria-hidden="true" />
          <p className="rmd-locked-title">Все члены церкви</p>
          <p className="rmd-locked-text">Откроем, когда служители проверят справочник на себе</p>
        </div>
      ) : (
        <>
          <input className="rmd-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Имя или служение" />
          <Seg label="Служения" value={team} onChange={setTeam} items={MEMBER_TEAMS.map((t) => ({ value: t, label: t }))} wrap />
          <ul className="rmd-people-list">
            {list.map((m) => (
              <li key={m.id} className={open === m.id ? 'is-open' : ''}>
                <button type="button" className="rmd-person" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>
                  <span className="rmd-avatar" aria-hidden="true">{initials(m.name)}</span>
                  <span className="rmd-person-text">
                    <b>{m.name}</b>
                    <small>{m.teams.join(' · ')}</small>
                  </span>
                </button>
                {open === m.id && (
                  <div className="rmd-person-more">
                    <p><span>Ближайшее</span>{m.next}</p>
                    <div className="rmd-person-actions">
                      <button type="button" className="rmd-btn is-small" onClick={() => showToast(`Звонок: ${m.name} — номер виден только служителям`)}>Позвонить</button>
                      <button type="button" className="rmd-btn is-small is-main" onClick={() => showToast(`Telegram: откроется чат — ${m.name}`)}>Написать</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
            {list.length === 0 && <li className="rmd-empty">Никого не нашлось</li>}
          </ul>
        </>
      )}
      <Toast toast={toast} />
    </div>
  );
}

/* ===== Единое расписание: один день — разные взгляды ===== */

const TODAY = '2027-06-06';
const TODAY_EVENTS = [
  { id: 'rehearsal', time: '09:00', title: 'Репетиция прославления', room: 'Главный зал', public: false, crew: [['Прославление', 'О. М.'], ['Звук', 'Д. Р.']] },
  { id: 'prayer', time: '10:15', title: 'Молитва служителей', room: 'Малый зал', public: false, crew: [['Ведёт', 'А. К.']] },
  { id: 'service', time: '11:00', title: 'Богослужение', room: 'Главный зал', public: true, main: true, live: true, crew: [['Проповедь', 'А. К.'], ['Звук', 'Д. Р.'], ['Трансляция', 'И. Т.'], ['Слайды', 'Е. Н.'], ['Дежурный', 'М. Л.']] },
  { id: 'kids', time: '11:00', title: 'Детское служение', room: 'Детская', public: true, crew: [['Учитель', 'С. В.']] },
  { id: 'youth', time: '17:00', title: 'Молодёжная встреча', room: 'Малый зал', public: true, crew: [['Ведёт', 'П. С.'], ['Звук', 'О. М.']] },
];
const MEDIA_ROLES = ['Звук', 'Трансляция', 'Слайды', 'Камера'];
const isMedia = ([role]) => MEDIA_ROLES.includes(role);
const PEOPLE = new Set(TODAY_EVENTS.flatMap((e) => e.crew.map(([, name]) => name))).size;

function Eye({ on }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M1.5 10S4.6 4.5 10 4.5 18.5 10 18.5 10 15.4 15.5 10 15.5 1.5 10 1.5 10Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="2.6" fill="currentColor" />
      {!on && <path d="M3.5 16.5l13-13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
    </svg>
  );
}

// Единое расписание: один день и кто что видит. Служители — всё и всех, сайт — только публичные события
// с проповедником, медиа — свои позиции. Глаз у события решает, попадёт ли оно на сайт.
export function ScheduleDemo() {
  const [lens, setLens] = useState('team');
  const [pub, setPub] = useState(() => Object.fromEntries(TODAY_EVENTS.map((e) => [e.id, e.public])));
  const shown = (e) => (lens === 'site' ? pub[e.id] : lens === 'media' ? e.crew.some(isMedia) : true);
  const crewOf = (e) => (lens === 'site' ? e.crew.filter(([role]) => role === 'Проповедь') : lens === 'media' ? e.crew.filter(isMedia) : e.crew);
  const lenses = [
    { value: 'team', label: 'Служители', note: String(TODAY_EVENTS.length) },
    { value: 'site', label: 'Сайт', note: String(TODAY_EVENTS.filter((e) => pub[e.id]).length) },
    { value: 'media', label: 'Медиа', note: String(TODAY_EVENTS.filter((e) => e.crew.some(isMedia)).length) },
  ];

  return (
    <div className="rmd rmd-sched">
      <div className="rmd-row">
        <span className="rmd-today">
          <b>{at(TODAY).getUTCDate()}</b>
          <span><i>{GEN[at(TODAY).getUTCMonth()]}</i><small>воскресенье</small></span>
        </span>
        <span className="rmd-counter"><b>{PEOPLE}</b> служат сегодня</span>
      </div>
      <Seg label="Кто смотрит" value={lens} onChange={setLens} items={lenses} />
      <ul className={`rmd-agenda is-${lens}`}>
        {TODAY_EVENTS.filter(shown).map((e) => (
          <li key={e.id} className={`rmd-agenda-item${e.main ? ' is-main' : ''}${pub[e.id] ? '' : ' is-internal'}`}>
            <time>{e.time}</time>
            <div className="rmd-agenda-body">
              <p className="rmd-agenda-title">
                {e.title}
                {e.live && <span className="rmd-live">идёт</span>}
              </p>
              <p className="rmd-agenda-room">{pub[e.id] ? e.room : `${e.room} · внутреннее`}</p>
              {crewOf(e).length > 0 && (
                <p className="rmd-crew">{crewOf(e).map(([role, name]) => <span key={role}><small>{role}</small>{name}</span>)}</p>
              )}
            </div>
            {lens === 'team' && (
              <button
                type="button"
                className={`rmd-eye${pub[e.id] ? ' is-on' : ''}`}
                aria-pressed={pub[e.id]}
                aria-label={`${e.title}: показывать на сайте`}
                onClick={() => setPub({ ...pub, [e.id]: !pub[e.id] })}
              >
                <Eye on={pub[e.id]} />
                <span>{pub[e.id] ? 'на сайте' : 'скрыто'}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ===== Проповедники: запись на даты ===== */

const PREACH_DAYS = sundays('2027-07-04', 13);
const TAKEN = { 1: 'А. К.', 4: 'М. Л.', 6: 'А. К.', 9: 'С. В.', 11: 'М. Л.' };

// Проповедники: свободные воскресенья квартала. Беру дату → ждёт пастора → подтверждено; можно отдать или отметить «не буду».
export function PreachDemo() {
  const [mode, setMode] = useState('take');
  const [mine, setMine] = useState({});
  const [toast, showToast] = useToast();
  const free = PREACH_DAYS.filter((d, i) => !TAKEN[i] && !mine[d]).length;
  const pending = Object.values(mine).filter((s) => s === 'pending').length;

  const tap = (d) => {
    const state = mine[d];
    if (!state) {
      setMine({ ...mine, [d]: mode === 'take' ? 'pending' : 'away' });
      return;
    }
    const next = { ...mine };
    delete next[d];
    setMine(next);
    if (state === 'ok') showToast(`Проповедникам: ${dayMonth(d)} свободно`);
  };
  const confirm = () => {
    setMine(Object.fromEntries(Object.entries(mine).map(([d, s]) => [d, s === 'pending' ? 'ok' : s])));
    showToast('Пастор подтвердил ваши даты');
  };

  return (
    <div className="rmd rmd-preach">
      <div className="rmd-row">
        <Seg label="Что отмечаю" value={mode} onChange={setMode} items={[{ value: 'take', label: 'Беру дату' }, { value: 'away', label: 'Меня не будет' }]} />
        <span className="rmd-counter"><b>{free}</b> свободно</span>
      </div>
      <ul className="rmd-days">
        {PREACH_DAYS.map((d, i) => {
          const state = TAKEN[i] ? 'taken' : mine[d] ?? 'free';
          const label = { taken: TAKEN[i], free: 'свободно', pending: 'ждёт', ok: 'вы', away: 'не буду' }[state];
          return (
            <li key={d}>
              <button type="button" className={`rmd-day is-${state}`} disabled={state === 'taken'} onClick={() => tap(d)}>
                <b>{at(d).getUTCDate()}</b>
                <small>{GEN[at(d).getUTCMonth()]}</small>
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="rmd-btn is-ink is-wide" disabled={pending === 0} onClick={confirm}>
        {pending ? `Подтвердить как пастор · ${pending}` : 'Подтвердить как пастор'}
      </button>
      <Toast toast={toast} />
    </div>
  );
}

/* ===== Медиа-команда: позиции на событиях ===== */

const MEDIA_DAYS = sundays('2027-07-18', 3);
const POSITIONS = ['Звук', 'Слайды', 'Трансляция', 'Камера'];
const MEDIA_START = [
  ['Д. Р.', 'Е. Н.', 'И. Т.', null],
  ['Д. Р.', null, 'И. Т.', 'П. С.'],
  ['О. М.', 'Е. Н.', null, null],
];

// Медиа: воскресенья × позиции. Пустые видно сразу, бот напоминает старшему; нажмите пустую — встанете на неё.
export function MediaDemo() {
  const [grid, setGrid] = useState(MEDIA_START);
  const filled = grid.flat().filter(Boolean).length;
  const gaps = POSITIONS.filter((_, p) => !grid[0][p]);
  const tap = (s, p) => {
    const cell = grid[s][p];
    if (cell && cell !== 'Вы') return;
    setGrid(grid.map((col, i) => (i === s ? col.map((v, j) => (j === p ? (cell ? null : 'Вы') : v)) : col)));
  };

  return (
    <div className="rmd rmd-media">
      <div className="rmd-meter">
        <span className="rmd-meter-text"><b>{filled}</b> из {grid.flat().length} позиций закрыто</span>
        <span className="rmd-meter-bar"><i style={{ width: `${(filled / grid.flat().length) * 100}%` }} /></span>
      </div>
      <table className="rmd-roster">
        <thead>
          <tr>
            <th scope="col"><span className="visually-hidden">Позиция</span></th>
            {MEDIA_DAYS.map((d) => <th key={d} scope="col"><b>{at(d).getUTCDate()}</b> {GEN[at(d).getUTCMonth()]}</th>)}
          </tr>
        </thead>
        <tbody>
          {POSITIONS.map((pos, p) => (
            <tr key={pos}>
              <th scope="row">{pos}</th>
              {MEDIA_DAYS.map((d, s) => {
                const cell = grid[s][p];
                return (
                  <td key={d}>
                    <button
                      type="button"
                      className={`rmd-slot${cell === 'Вы' ? ' is-me' : cell ? ' is-busy' : ' is-gap'}`}
                      disabled={Boolean(cell) && cell !== 'Вы'}
                      onClick={() => tap(s, p)}
                      aria-label={cell ? `${pos}, ${dayMonth(d)}: ${cell}` : `${pos}, ${dayMonth(d)}: пусто, встать`}
                    >
                      {cell ?? '+'}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`rmd-alert${gaps.length ? '' : ' is-ok'}`}>
        <span className="rmd-toast-from">Бот</span>
        <span>{gaps.length ? `До ${dayMonth(MEDIA_DAYS[0])} 4 дня, не хватает: ${gaps.join(', ').toLowerCase()}` : `${dayMonth(MEDIA_DAYS[0])} — все позиции закрыты`}</span>
      </p>
    </div>
  );
}

/* ===== Ключи: журнал выдачи ===== */

const KEYS_START = [
  { id: 'hall', name: 'Главный зал', holder: null },
  { id: 'small', name: 'Малый зал', holder: 'А. К.', until: 'до 21:00' },
  { id: 'kitchen', name: 'Кухня', holder: null },
  { id: 'kids', name: 'Детская', holder: 'М. Л.', until: 'со вчера', late: true },
  { id: 'sound', name: 'Звуковая', holder: null },
];

// Ключи: кто что взял. Взять и вернуть — одной кнопкой, просроченный — напомнить; журнал пишется сам.
export function KeysDemo() {
  const [keys, setKeys] = useState(KEYS_START);
  const [log, setLog] = useState([
    { n: 2, time: '17:10', text: 'Малый зал выдан А. К.' },
    { n: 1, time: 'вчера', text: 'Детская выдана М. Л.' },
  ]);
  const [reminded, setReminded] = useState([]);
  const [toast, showToast] = useToast();
  const write = (text) => setLog([{ n: log[0].n + 1, time: clock(), text }, ...log].slice(0, 4));
  const take = (k) => {
    setKeys(keys.map((x) => (x.id === k.id ? { ...x, holder: 'вы', until: 'до 21:00' } : x)));
    write(`${k.name} — взяли вы`);
  };
  const giveBack = (k) => {
    setKeys(keys.map((x) => (x.id === k.id ? { ...x, holder: null, until: null } : x)));
    write(`${k.name} — вернули`);
  };
  const remind = (k) => {
    setReminded([...reminded, k.id]);
    showToast(`Напомнил ${k.holder} вернуть ключ «${k.name}»`);
  };
  const out = keys.filter((k) => k.holder).length;

  return (
    <div className="rmd rmd-keys">
      <div className="rmd-row">
        <span className="rmd-qr" aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="rmd-qr-text">Открыто по QR-коду у ключницы</span>
        <span className="rmd-counter"><b>{out}</b> на руках</span>
      </div>
      <ul className="rmd-keylist">
        {keys.map((k) => (
          <li key={k.id} className={k.late ? 'is-late' : k.holder === 'вы' ? 'is-mine' : k.holder ? 'is-out' : ''}>
            <span className="rmd-key-dot" aria-hidden="true" />
            <span className="rmd-key-name">
              <b>{k.name}</b>
              <small>{k.holder ? `у ${k.holder === 'вы' ? 'вас' : k.holder} · ${k.until}` : 'на месте'}</small>
            </span>
            {!k.holder && <button type="button" className="rmd-btn is-main is-small" onClick={() => take(k)}>Взять</button>}
            {k.holder === 'вы' && <button type="button" className="rmd-btn is-small" onClick={() => giveBack(k)}>Вернуть</button>}
            {k.late && (
              <button type="button" className="rmd-btn is-small is-signal" disabled={reminded.includes(k.id)} onClick={() => remind(k)}>
                {reminded.includes(k.id) ? 'Напомнили' : 'Напомнить'}
              </button>
            )}
          </li>
        ))}
      </ul>
      <ol className="rmd-log" aria-label="Журнал">
        {log.map((e) => <li key={e.n}><time>{e.time}</time><span>{e.text}</span></li>)}
      </ol>
      <Toast toast={toast} />
    </div>
  );
}

/* ===== Помещения: бронирование ===== */

const ROOMS = ['Главный зал', 'Малый зал', 'Детская'];
const HOURS = Array.from({ length: 12 }, (_, i) => 10 + i);
const ROOM_DAYS = [
  {
    date: '2027-09-12',
    busy: [
      { room: 0, from: 10, to: 13, title: 'Богослужение', event: true },
      { room: 2, from: 11, to: 13, title: 'Детское служение', event: true },
      { room: 1, from: 15, to: 18, title: 'Молодёжь' },
    ],
  },
  {
    date: '2027-09-16',
    busy: [
      { room: 0, from: 18, to: 21, title: 'Репетиция' },
      { room: 1, from: 19, to: 21, title: 'Домашняя группа', repeat: true },
    ],
  },
];

// Помещения: день × помещения × часы. События расписания занимают своё помещение сами; свободный час — в бронь,
// занятый не даст пересечения; администратор подтверждает.
export function RoomsDemo() {
  const [day, setDay] = useState(ROOM_DAYS[0].date);
  const [picks, setPicks] = useState({});
  const [shake, setShake] = useState(null);
  const [toast, showToast] = useToast();
  const busy = ROOM_DAYS.find((d) => d.date === day).busy;
  const busyAt = (room, h) => busy.find((b) => b.room === room && h >= b.from && h < b.to);
  const pickAt = (room, h) => picks[`${day}:${room}:${h}`];
  const pending = Object.values(picks).filter((s) => s === 'pending').length;

  const tap = (room, h) => {
    const b = busyAt(room, h);
    if (b) {
      setShake((prev) => ({ cell: `${room}:${h}`, n: (prev?.n ?? 0) + 1 }));
      showToast(`Занято: ${b.title}, ${b.from}:00–${b.to}:00`);
      return;
    }
    const id = `${day}:${room}:${h}`;
    const next = { ...picks };
    if (next[id]) delete next[id];
    else next[id] = 'pending';
    setPicks(next);
  };
  const confirm = () => {
    setPicks(Object.fromEntries(Object.keys(picks).map((k) => [k, 'ok'])));
    showToast('Бронь подтверждена. Перед началом напомню про ключ');
  };

  return (
    <div className="rmd rmd-rooms">
      <Seg label="День" value={day} onChange={setDay} items={ROOM_DAYS.map((d) => ({ value: d.date, label: `${dow(d.date)}, ${dayMonth(d.date)}` }))} />
      <div className="rmd-sheet" role="group" aria-label="Занятость помещений">
        <div className="rmd-sheet-row is-head">
          <span />
          {ROOMS.map((r) => <span key={r}>{r}</span>)}
        </div>
        {HOURS.map((h) => (
          <div key={h} className="rmd-sheet-row">
            <span className="rmd-hour">{h}:00</span>
            {ROOMS.map((r, room) => {
              const b = busyAt(room, h);
              const p = pickAt(room, h);
              const prevSame = b ? busyAt(room, h - 1) === b : p && pickAt(room, h - 1) === p;
              const nextSame = b ? busyAt(room, h + 1) === b : p && pickAt(room, h + 1) === p;
              const kind = b ? (b.event ? 'is-event' : 'is-busy') : p === 'ok' ? 'is-ok' : p ? 'is-pick' : 'is-free';
              const isShaking = shake?.cell === `${room}:${h}`;
              return (
                <button
                  key={`${r}:${h}:${isShaking ? shake.n : ''}`}
                  type="button"
                  className={`rmd-cell ${kind}${prevSame ? ' is-cont' : ''}${nextSame ? ' is-more' : ''}${isShaking ? ' is-shake' : ''}`}
                  onClick={() => tap(room, h)}
                  aria-label={`${r}, ${h}:00: ${b ? b.title : p ? 'ваша бронь' : 'свободно'}`}
                >
                  {!prevSame && b && <span>{b.repeat ? `↻ ${b.title}` : b.title}</span>}
                  {!prevSame && !b && p && <span>{p === 'ok' ? 'Ваша бронь' : 'Ждёт'}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <button type="button" className="rmd-btn is-ink is-wide" disabled={pending === 0} onClick={confirm}>
        {pending ? `Подтвердить как администратор · ${pending} ч` : 'Подтвердить как администратор'}
      </button>
      <Toast toast={toast} />
    </div>
  );
}
