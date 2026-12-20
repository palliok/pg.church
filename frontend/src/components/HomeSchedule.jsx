import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { getLang, t } from '../i18n.js';
import { churchToday, dayStamp, daysFromToday, isoDate, isoTime, monthLabel, shortDate, startsIn, weekdayLabel } from '../api/dates.js';
import { christmasScene, eventKind } from '../api/events.js';
import ChristmasSky from './ChristmasSky.jsx';
import { EventTag, LiveTag, NoticeTag } from './EventVisuals.jsx';
import LongArrow from './LongArrow.jsx';
import { HomeScheduleSkeleton } from './Skeletons.jsx';
import './HomeSchedule.css';

// Событий в ленте с запасом: сколько из них видно, решает высота блока, остальные уходят под кнопку.
const LIST_LIMIT = 8;

// Блок «Расписание» на главной (десктоп): сверху карточка ближайшего события, под ней — та же лента, что на странице
// расписания: по дням, слева число и день недели, справа строки «время, название, одна строка подписи». Богослужение
// и главное событие — плашкой цвета своей афиши, у идущих — «идёт сейчас».
// Лента обрезается кнопкой «Всё расписание» и растворяется под ней — видно, что событий дальше больше.
// events — ближайшие события по порядку, now — текущее время.
export default function HomeSchedule({ events, loading, error, now, className = '' }) {
  // Карточкой — ближайшее событие, которое начинается сегодня или позже: многодневное, начавшееся раньше, —
  // в ленте под сегодняшним днём. Если других нет, карточкой и оно.
  const today = dayStamp(churchToday());
  const next = events.find((e) => dayStamp(isoDate(e.startsAt)) >= today) ?? events[0];
  const days = groupByDay(events.filter((e) => e !== next).slice(0, LIST_LIMIT));

  return (
    <div className={`home-sched ${className}`}>
      {next && <NextCard event={next} />}

      <div className="home-sched-list">
        {loading && !next && <HomeScheduleSkeleton />}
        {days.map(({ date, items }) => (
          <FeedDay key={dayStamp(date)} date={date}>
            {items.map((e) => <FeedRow key={e.id} event={e} date={date} now={now} />)}
          </FeedDay>
        ))}
        {!next && !loading && !error && <div className="home-sched-note">Ближайших событий нет.</div>}
        {error && <div role="alert" className="home-sched-note">Не удалось загрузить данные.</div>}
      </div>

      <Link to="/schedule" className="home-sched-all">Всё расписание</Link>
    </div>
  );
}

// Ближайшее событие — карточка цвета своей афиши (eventKind): сверху пометка, если есть, и название; ниже дата,
// как на афише, — число и столбик «месяц / день недели», под ними время, справа от времени место и стрелка.
// Та же карточка — ближайшее богослужение на странице контактов (pages/Contacts.jsx).
export function NextCard({ event: e }) {
  const info = [e.place, e.live && t('Трансляция')].filter(Boolean).join(' · ');

  return (
    <Link to={`/schedule/${e.id}`} className={`home-next is-${eventKind(e)}`}>
      {eventKind(e) === 'christmas' && <ChristmasSky scene={christmasScene(e)} seed={e.id} />}
      {e.notice && <span className="home-next-pill">{e.notice}</span>}
      <span className="home-next-title">{e.title}</span>
      <NextDate event={e} />
      <span className="home-next-foot">
        <NextTime event={e} />
        {info && <span className="home-next-info">{info}</span>}
        <LongArrow width={28} stroke={2.6} />
      </span>
    </Link>
  );
}

// Дата карточки — как на афише: «17 ДЕКАБРЯ / ЧЕТВЕРГ»; несколько дней — «15–19 ДЕКАБРЯ / ВТ – СБ»,
// в разных месяцах — у каждого числа свой столбик: «28 ДЕК / ПН – 3 ЯНВ / ВС».
function NextDate({ event: e }) {
  const start = isoDate(e.startsAt);
  const last = e.lastDay;
  const first = shortDate(start);
  const end = shortDate(last);

  let parts;
  if (!e.multiDay) {
    parts = [[start.day, monthLabel(start), weekdayLabel(start)]];
  } else if (start.month === last.month && start.year === last.year) {
    parts = [[`${start.day}–${last.day}`, monthLabel(start), `${first.dow} – ${end.dow}`]];
  } else {
    parts = [[start.day, first.mon, first.dow], [last.day, end.mon, end.dow]];
  }

  return (
    <span className="home-next-date">
      {parts.map(([day, mon, dow], i) => (
        <Fragment key={i}>
          {i > 0 && <span className="home-next-dash">–</span>}
          <span className="home-next-part">
            <span className="home-next-day">{day}</span>
            <span className="home-next-side">
              <span className="home-next-mon">{mon}</span>
              <span className="home-next-dow">{dow}</span>
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

// Время под датой: «19:30»; с окончанием — на ступень мельче, «19:00 – 21:00»; окончание в другой день — «19:00 ⟶ 15:00».
// У события на весь день времени нет.
function NextTime({ event: e }) {
  if (e.allDay) return null;

  const start = isoTime(e.startsAt);
  const end = e.endsAt ? isoTime(e.endsAt) : null;
  if (e.multiDay && end) {
    return (
      <span className="home-next-time is-small">
        {start}
        <span className="home-next-arrow"><LongArrow width={22} stroke={2.5} /><span className="visually-hidden"> – </span></span>
        {end}
      </span>
    );
  }
  if (end && end !== start) {
    return <span className="home-next-time is-small">{start}<span className="home-next-sep">{' – '}</span>{end}</span>;
  }

  return <span className="home-next-time">{start}</span>;
}

// События по дням: каждое — один раз, в день начала; начавшееся раньше и ещё идущее — в сегодняшнем дне.
function groupByDay(events) {
  const today = dayStamp(churchToday());
  const days = new Map();
  for (const e of events) {
    const stamp = Math.max(dayStamp(isoDate(e.startsAt)), today);
    days.set(stamp, [...(days.get(stamp) ?? []), e]);
  }

  return [...days].sort(([a], [b]) => a - b).map(([stamp, items]) => {
    const date = new Date(stamp);
    return { date: { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }, items };
  });
}

// День ленты: число, под ним день недели; у дня другого месяца над днём недели — месяц, иначе «2» в начале января не прочесть.
function FeedDay({ date, children }) {
  const today = churchToday();
  const { dow, mon } = shortDate(date);

  return (
    <section className="home-sched-day" aria-current={daysFromToday(date) === 0 ? 'date' : undefined}>
      <div className="home-sched-date">
        <span className="home-sched-num">{date.day}</span>
        <span className="home-sched-dow">
          {(date.month !== today.month || date.year !== today.year) && <span className="home-sched-mon">{mon}</span>}
          <span>{dow}</span>
        </span>
      </div>
      <div className="home-sched-items">{children}</div>
    </section>
  );
}

// Строка события, как в ленте расписания: время, название и подпись — «идёт сейчас», пометка, срок многодневного
// события, место, трансляция. Плашкой — только в день начала: идущее с прошлых дней — простой строкой.
function FeedRow({ event: e, date, now }) {
  const firstDay = dayStamp(date) === dayStamp(isoDate(e.startsAt));
  const time = !e.allDay && firstDay ? isoTime(e.startsAt) : null;
  // До начала время и так в строке, поэтому «через 3 ч» здесь не пишем — только «идёт сейчас».
  const soon = Date.parse(e.startsAt) <= now ? startsIn(e, { now }) : null;
  // Подпись — частями: что не влезло в строку, уходит целиком, а не обрывается посередине слова.
  const parts = [soon && <span key="soon" className="home-sched-soon">{soon}</span>, e.multiDay && e.untilLabel, e.place, e.live && t('Трансляция')]
    .filter(Boolean);

  return (
    <Link to={`/schedule/${e.id}`} className={`home-sched-row is-${firstDay ? eventKind(e) : 'regular'}`}>
      <span className="home-sched-time">
        {e.allDay ? <span className="home-sched-allday">{t('Весь день')}</span> : time}
      </span>
      <span className="home-sched-main">
        <span className="home-sched-title">{e.title}</span>
        {(e.notice || parts.length > 0) && (
          <span className="home-sched-meta">
            {e.notice && <span className="home-sched-notice">{e.notice}</span>}
            {parts.map((part, i) => <span key={i} className="home-sched-part">{part}</span>)}
          </span>
        )}
      </span>
    </Link>
  );
}

// «Сегодня», «Завтра» или «идёт сейчас»; для остальных дней — null.
function dayWord(event) {
  const days = daysFromToday(event);
  // В ближайших событие с прошедшим началом — многодневное, которое ещё идёт.
  if (days < 0) return t('идёт сейчас');
  if (days === 0) return t('Сегодня');
  return days === 1 ? t('Завтра') : null;
}

// Расписание на мобильной главной (макет design_handoff_overview, блок 05): карусель событий на неделю вперёд
// и в конце карточка «В календарь». Цвет карточки — по типу события (eventKind), как панель на странице события:
// встреча — тёплая серая, богослужение — тёмная, важное разовое событие — винная.
export function ScheduleCarousel({ events, now }) {
  return (
    <div className="home-carousel hide-scrollbar">
      {events.map((e) => <CarouselCard key={e.id} event={e} now={now} />)}
      <Link to="/schedule" className="home-carousel-card is-more">
        <span className="home-carousel-label">Дальше</span>
        <span className="home-carousel-bottom">
          <span className="home-carousel-title">{moreTitle()}</span>
          <span className="home-carousel-more-sub">Все события месяца</span>
        </span>
      </Link>
    </div>
  );
}

// Заголовок последней карточки. Ключ «В календарь» в словаре уже переведён как «Add to calendar»
// (кнопка на странице события), а здесь это переход к расписанию — на en и ky берём «Всё расписание».
function moreTitle() {
  return getLang() === 'ru' ? 'В календарь' : t('Всё расписание');
}

// Карточка события: сверху число и день недели («Чт · Сегодня»), внизу время, название и место.
// У многодневного срок — один раз, сверху: «15–19» и «Вт – Сб» (в разных месяцах — «Дек – Янв»); внизу только время
// «19:00 ⟶ 15:00», у события на весь день времени нет.
function CarouselCard({ event: e, now }) {
  const today = daysFromToday(e) === 0;
  const soon = today ? startsIn(e, { now }) : null;
  const first = shortDate(isoDate(e.startsAt));
  const last = shortDate(e.lastDay);
  const range = e.multiDay && (first.mon === last.mon ? `${first.dow} – ${last.dow}` : `${first.mon} – ${last.mon}`);

  let time = e.timeShort;
  if (e.multiDay) {
    time = e.allDay ? null : (
      <>
        {isoTime(e.startsAt)}
        <span className="home-carousel-arrow"><LongArrow width={22} stroke={2.5} /><span className="visually-hidden"> – </span></span>
        {isoTime(e.endsAt)}
      </>
    );
  }

  return (
    <Link to={`/schedule/${e.id}`} className={`home-carousel-card is-${eventKind(e)}`}>
      {eventKind(e) === 'christmas' && <ChristmasSky scene={christmasScene(e)} seed={e.id} />}
      <span className="home-carousel-top">
        <span className="home-carousel-date">
          <span className={`home-carousel-num${e.multiDay ? ' is-range' : ''}`}>{e.multiDay ? `${e.day}–${e.lastDay.day}` : e.day}</span>
          <span className="home-carousel-label">{[range || e.dowShort, dayWord(e)].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="home-carousel-badges">
          {e.notice && <NoticeTag>{e.notice}</NoticeTag>}
          {e.live && <LiveTag />}
          {soon && <span className="home-carousel-soon">{soon}</span>}
        </span>
      </span>
      <span className="home-carousel-bottom">
        {time && <span className="home-carousel-time">{time}</span>}
        <span className="home-carousel-title">{e.title}</span>
        {e.place && (
          <span className="home-carousel-foot">
            <EventTag>{e.place}</EventTag>
          </span>
        )}
      </span>
    </Link>
  );
}
