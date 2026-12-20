import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { t } from '../i18n.js';
import CalendarOptions from '../components/CalendarOptions.jsx';
import ChristmasSky from '../components/ChristmasSky.jsx';
import { MainButtonLink, PersonPill, WayPill } from '../components/ContactWays.jsx';
import useContactSheet from '../components/useContactSheet.jsx';
import { BackIcon, CalendarIcon, ExternalIcon, PhoneIcon, PinIcon, ShareLineIcon } from '../components/Icons.jsx';
import LiveModal from '../components/LiveModal.jsx';
import LoadStatus from '../components/LoadStatus.jsx';
import { EventSkeleton } from '../components/Skeletons.jsx';
import LongArrow from '../components/LongArrow.jsx';
import { directWay, onlyPhones } from '../api/contacts.js';
import { christmasScene, eventKind, useEvent, useEvents } from '../api/events.js';
import { useLive } from '../api/live.js';
import { useChurch } from '../api/church.js';
import { churchToday, dayStamp, isoDate, isoTime, monthLabel, shortDate, weekdayLabel } from '../api/dates.js';
import { placeMapUrl } from '../api/maps.js';
import usePageTitle from '../components/usePageTitle.js';
import './EventDetail.css';

// Дата «2026-10-01» со сдвигом на days дней — границы запроса «Рядом в расписании».
function shiftDate({ year, month, day }, days) {
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

// Три события, ближайшие по времени к этому (раньше и позже), по порядку дат.
function useNearby(event) {
  const { events } = useEvents({ from: shiftDate(event, -7), to: shiftDate(event, 21) });

  return useMemo(() => {
    const start = Date.parse(event.startsAt);

    return events
      .filter((e) => e.id !== event.id)
      .sort((a, b) => Math.abs(Date.parse(a.startsAt) - start) - Math.abs(Date.parse(b.startsAt) - start))
      .slice(0, 3)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  }, [event, events]);
}

// Сообщение внизу экрана на пару секунд: «Ссылка скопирована».
function useToast() {
  const [toast, setToast] = useState('');
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = useCallback((text) => {
    clearTimeout(timer.current);
    setToast(text);
    timer.current = setTimeout(() => setToast(''), 2000);
  }, []);

  return [toast, show];
}

export default function EventDetail() {
  const { id } = useParams();
  const { event: ev, loading, error, retry } = useEvent(id);
  usePageTitle(ev?.title);

  if (loading || error) {
    return (
      <div className="page-enter container ev-page">
        {error ? <LoadStatus error={error} onRetry={retry} /> : <EventSkeleton />}
      </div>
    );
  }

  if (!ev) {
    return (
      <div className="page-enter container ev-page">
        <p>Событие не найдено.</p>
        <Link to="/schedule">← К расписанию</Link>
      </div>
    );
  }

  // Основная кнопка — на афише, остальные ссылки, телефоны и люди — плашками под описанием (API их уже разделил).
  const hasContacts = ev.links.length > 0 || ev.people.length > 0;

  return (
    <div className="page-enter container ev-page">
      <TopBar event={ev} />
      <Poster event={ev} />

      <div className="ev-main">
        <div className="ev-body">
          {(ev.desc.length > 0 || hasContacts) && <About paragraphs={ev.desc} links={ev.links} people={ev.people} />}
          {ev.sermon && <Sermon eventId={ev.id} sermon={ev.sermon} />}
          {ev.hymns?.length > 0 && <Hymns hymns={ev.hymns} />}
        </div>
        <Nearby event={ev} />
      </div>
    </div>
  );
}

// Строка над афишей: назад к расписанию, справа «Добавить в календарь» (меню вариантов) и «Поделиться».
function TopBar({ event: ev }) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [toast, showToast] = useToast();
  const actionsRef = useRef(null);

  // Меню календаря закрывается нажатием мимо него и клавишей Escape.
  useEffect(() => {
    if (!calendarOpen) return undefined;

    const onPointer = (e) => {
      if (!actionsRef.current?.contains(e.target)) setCalendarOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setCalendarOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [calendarOpen]);

  // Системное меню «Поделиться», а где его нет — ссылка в буфер обмена.
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: ev.title, url: window.location.href });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      showToast(t('Ссылка скопирована'));
    } catch (shareError) {
      // Пользователь закрыл меню «Поделиться» — это не ошибка.
      if (shareError?.name !== 'AbortError') showToast(t('Не удалось скопировать ссылку'));
    }
  };

  return (
    <div className="ev-top">
      <Link to="/schedule" className="ev-back">
        <BackIcon />
        Расписание
      </Link>

      <div className="ev-top-actions" ref={actionsRef}>
        <button
          type="button"
          className="ev-icon-btn"
          onClick={() => setCalendarOpen((open) => !open)}
          aria-expanded={calendarOpen}
          aria-label={t('Добавить в календарь')}
          title={t('Добавить в календарь')}
        >
          <CalendarIcon />
        </button>
        <button type="button" className="ev-icon-btn" onClick={share} aria-label={t('Поделиться')} title={t('Поделиться')}>
          <ShareLineIcon />
        </button>

        {calendarOpen && (
          <div className="ev-cal-menu">
            <CalendarOptions
              style={{ marginTop: 0 }}
              options={[
                { label: t('Google Календарь'), href: ev.calendar.google, external: true },
                { label: 'Outlook', href: ev.calendar.outlook, external: true },
                { label: t('Apple, Яндекс и другие'), hint: t('файл .ics'), href: ev.calendar.ics },
              ]}
            />
          </div>
        )}
      </div>

      {toast && <div className="ev-toast" role="status">{toast}</div>}
    </div>
  );
}

// Зерно поверх градиента афиши, чтобы цвет не был плоским, как у пластика.
function Grain() {
  const id = useId();

  return (
    <svg className="ev-grain" aria-hidden="true">
      <filter id={id}>
        <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id})`} />
    </svg>
  );
}

// Кружок «▶» в кнопке трансляции.
function PlayDot() {
  return (
    <span className="ev-play" aria-hidden="true">
      <svg width="9" height="9" viewBox="0 0 8 8">
        <path fill="currentColor" d="M0 0l8 4-8 4z" />
      </svg>
    </span>
  );
}

// Афиша: цвет — по типу события (eventKind), сверху пометки и название, внизу дата, место и главная кнопка.
// Главная кнопка — «Смотреть трансляцию», если её можно смотреть, иначе основная кнопка события (например, регистрация).
// Основная кнопка с одним способом сразу звонит или открывает ссылку, с несколькими — окошко с выбором.
function Poster({ event: ev }) {
  const live = useLive();
  const [liveOpen, setLiveOpen] = useState(false);
  const closeLive = useCallback(() => setLiveOpen(false), []);
  const church = useChurch();
  const contacts = useContactSheet();
  const routeUrl = placeMapUrl(ev.addr, church);

  // Эфир идёт, а событие сегодня: ссылки в «В эфире» общие, и у будущего богослужения нельзя показать сегодняшнюю трансляцию.
  const today = dayStamp(churchToday());
  const isToday = today >= dayStamp(isoDate(ev.startsAt)) && today <= dayStamp(ev.lastDay);
  const liveNow = Boolean(ev.live && live?.isLive && isToday);
  // «Смотреть» — прямая ссылка события или, пока идёт эфир, выбор площадки, как в плашке «В эфире».
  const canWatch = Boolean(ev.streamUrl) || Boolean(liveNow && (live.links.length > 0 || live.signLink));
  const main = ev.mainButton;
  const call = main && directWay(main.items)?.type === 'phone' ? directWay(main.items) : null;

  const watchButton = ev.streamUrl ? (
    <a href={ev.streamUrl} target="_blank" rel="noreferrer" className="ev-cta"><PlayDot />Смотреть трансляцию</a>
  ) : (
    <button type="button" className="ev-cta" onClick={() => setLiveOpen(true)} aria-haspopup="dialog"><PlayDot />Смотреть трансляцию</button>
  );
  // Кнопка сразу звонит — значок трубки и номер после надписи: на компьютере по нему не позвонить, его нужно видеть.
  const mainButton = (primary) => (
    <MainButtonLink button={main} className={primary ? 'ev-cta' : 'ev-cta is-secondary'} onOpen={contacts.open}>
      {(call || onlyPhones(main.items)) && <PhoneIcon size={18} />}
      {main.text}
      {call && call.value !== main.text && <span className="ev-cta-value">· {call.value}</span>}
      {!call && !onlyPhones(main.items) && <ExternalIcon size={16} />}
    </MainButtonLink>
  );
  // Во время эфира главная — трансляция, а основная кнопка встаёт рядом второй.
  const primary = canWatch ? watchButton : main && mainButton(true);
  const secondary = canWatch && main && mainButton(false);

  // Место и адрес одной строкой; перенос — после запятой, адрес не разрывается.
  const placeText = (
    <span className="ev-place-text">
      {ev.place}
      {ev.place && ev.addr && ', '}
      {ev.addr && (
        <span className="ev-place-addr">
          {ev.addr}
          {routeUrl && <span className="ev-place-out"><ExternalIcon /></span>}
        </span>
      )}
    </span>
  );
  const pin = <span className="ev-place-pin"><PinIcon /></span>;
  const place = (ev.place || ev.addr) && (
    routeUrl
      ? <a href={routeUrl} target="_blank" rel="noreferrer" className="ev-place">{pin}{placeText}</a>
      : <div className="ev-place">{pin}{placeText}</div>
  );

  return (
    <section className={`ev-poster is-${eventKind(ev)}`}>
      {eventKind(ev) === 'christmas' && <ChristmasSky variant="poster" scene={christmasScene(ev)} seed={ev.id} />}
      <Grain />

      <div className="ev-poster-head">
        {(liveNow || ev.notice) && (
          <div className="ev-poster-tags">
            {liveNow && <span className="ev-pill"><span className="ev-pill-dot" />В эфире</span>}
            {ev.notice && <span className="ev-pill"><span className="ev-pill-dot" />{ev.notice}</span>}
          </div>
        )}
        <h1 className="ev-title">{ev.title}</h1>
      </div>

      <div className="ev-poster-foot">
        <EventWhen event={ev} />
        {(place || primary) && (
          <div className="ev-poster-info">
            {place}
            {primary && <div className="ev-ctas">{primary}{secondary}</div>}
          </div>
        )}
      </div>

      {liveOpen && live && <LiveModal live={live} onClose={closeLive} />}
      {contacts.sheet}
    </section>
  );
}

// Число и справа столбиком месяц и день недели. Месяц — часть даты, поэтому крупнее и цветом текста;
// день недели — подпись, мельче и приглушённым цветом. monShort — короткий месяц для диапазона на телефоне,
// где полный («сентября», September) не помещается в афишу.
function DatePart({ day, mon, monShort, dow }) {
  return (
    <span className="ev-when-part">
      <span className="ev-when-day">{day}</span>
      <span className="ev-when-side">
        <span className="ev-when-mon">
          {monShort ? (
            <>
              <span className="ev-when-mon-full">{mon}</span>
              <span className="ev-when-mon-short">{monShort}</span>
            </>
          ) : mon}
        </span>
        <span className="ev-when-dow">{dow}</span>
      </span>
    </span>
  );
}

// Дата и время на афише: «20 ДЕКАБРЯ / ВОСКРЕСЕНЬЕ», строкой ниже «11:00».
// Окончание в тот же день — через тире и на ступень мельче: «19:00 – 21:00». Несколько дней — «25–27 ДЕК / ПТ – ВС»,
// время «19:00 ⟶ 15:00» (стрелка — окончание в другой день); разные месяцы — у каждого числа свой столбик.
// У события на весь день строки времени нет.
function EventWhen({ event: ev }) {
  const start = isoDate(ev.startsAt);
  const last = ev.lastDay;
  const first = shortDate(start);
  const end = shortDate(last);
  const otherMonth = ev.multiDay && (start.month !== last.month || start.year !== last.year);

  let dates;
  if (otherMonth) {
    dates = (
      <>
        <DatePart day={start.day} mon={monthLabel(start)} monShort={first.mon} dow={first.dow} />
        <span className="ev-when-dash">–</span>
        <DatePart day={last.day} mon={monthLabel(last)} monShort={end.mon} dow={end.dow} />
      </>
    );
  } else if (ev.multiDay) {
    dates = <DatePart day={`${start.day}–${last.day}`} mon={monthLabel(start)} monShort={first.mon} dow={`${first.dow} – ${end.dow}`} />;
  } else {
    dates = <DatePart day={start.day} mon={monthLabel(start)} dow={weekdayLabel(start)} />;
  }

  const startTime = ev.allDay ? null : isoTime(ev.startsAt);
  const endTime = !ev.allDay && ev.endsAt ? isoTime(ev.endsAt) : null;
  let time = null;
  if (startTime && ev.multiDay && endTime) {
    time = (
      <span className="ev-when-time is-small">
        <span className="ev-when-t">{startTime}</span>
        <span className="ev-when-arrow"><LongArrow width={22} stroke={2.5} /><span className="visually-hidden"> – </span></span>
        <span className="ev-when-t">{endTime}</span>
      </span>
    );
  } else if (startTime && endTime && endTime !== startTime) {
    time = (
      <span className="ev-when-time is-small">
        <span className="ev-when-t">{startTime}<span className="ev-when-sep">{' – '}</span>{endTime}</span>
      </span>
    );
  } else if (startTime) {
    time = <span className="ev-when-time"><span className="ev-when-t">{startTime}</span></span>;
  }

  return (
    <div className={ev.multiDay ? 'ev-when is-range' : 'ev-when'}>
      <div className="ev-when-date">{dates}</div>
      {time}
    </div>
  );
}

// Описание: первый абзац сразу, остальные раскрываются кнопкой «Читать полностью»; ниже — ссылки, телефоны и люди.
function About({ paragraphs, links = [], people = [] }) {
  const [open, setOpen] = useState(false);
  const contacts = useContactSheet();
  const [lead, ...rest] = paragraphs;

  return (
    <section className="ev-section ev-about">
      {lead && <p className="ev-text">{lead}</p>}
      {open && rest.map((text, i) => <p key={i} className="ev-text">{text}</p>)}
      {rest.length > 0 && (
        <button type="button" className="ev-more" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          {/* Через t(): React меняет текст в том же узле, а translatePage() такие правки не видит. */}
          {open ? t('Свернуть ↑') : t('Читать полностью ↓')}
        </button>
      )}
      {(links.length > 0 || people.length > 0) && (
        <div className="ev-links">
          {links.map((link) => <WayPill key={link.url + link.text} way={link} className="ev-out" arrow={<ExternalIcon size={14} />} />)}
          {people.map((person) => <PersonPill key={person.id} person={person} className="ev-out" onOpen={contacts.open} />)}
        </div>
      )}
      {contacts.sheet}
    </section>
  );
}

// Место Писания: книга подписью, главы и стихи — шрифтом цифр («Римлянам» и «5:1–5»).
function splitRef(ref) {
  const match = ref?.match(/^(.*?)\s*(\d[\d:,–\-\s]*)$/);
  return match ? [match[1], match[2]] : [ref, ''];
}

// Проповедь — светлая карточка: тема, проповедник, место Писания и переход к конспекту.
function Sermon({ eventId, sermon }) {
  const [book, verses] = splitRef(sermon.ref);

  return (
    <section className="ev-section">
      <h2 className="ev-h2">Проповедь</h2>
      <Link to={`/schedule/${eventId}/sermon`} className="ev-sermon">
        <span className="ev-sermon-topic">«{sermon.topic}»</span>
        <span className="ev-sermon-who">
          <span className="ev-sermon-initial">{sermon.initial}</span>
          <span className="ev-sermon-name">
            <span className="ev-sermon-person">{sermon.name}</span>
            {sermon.ref && (
              <span className="ev-sermon-ref">
                {book && <span className="ev-sermon-book">{book}</span>}
                {verses && <span className="ev-sermon-verses">{verses}</span>}
              </span>
            )}
          </span>
        </span>
        <span className="ev-sermon-btn">
          Конспект
          <LongArrow width={22} stroke={2.6} />
        </span>
      </Link>
    </section>
  );
}

// Гимны служения — номер шрифтом цифр и название, справа стрелка; ссылка на весь сборник в заголовке.
function Hymns({ hymns }) {
  return (
    <section className="ev-section">
      <div className="ev-section-head">
        <h2 className="ev-h2">Гимны</h2>
        <Link to="/songs" className="ev-head-link">
          Сборник
          <LongArrow width={24} stroke={2.6} />
        </Link>
      </div>
      <div className="ev-hymns">
        {hymns.map((song) => (
          <Link key={`${song.id}${song.variant ?? ''}`} to={`/songs/${song.id}${song.variant ? `?v=${encodeURIComponent(song.variant)}` : ''}`} className="ev-hymn">
            <span className="ev-hymn-num">{song.num}{song.variant}</span>
            <span className="ev-hymn-title">{song.title}</span>
            <span className="ev-hymn-arrow"><LongArrow width={24} stroke={2.6} /></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

// «Рядом в расписании» — ближайшие события строками с плиткой даты. Пока грузятся или их нет — блока нет.
function Nearby({ event }) {
  const events = useNearby(event);
  if (events.length === 0) return null;

  return (
    <section className="ev-section ev-nearby">
      <h2 className="ev-h2">Рядом в расписании</h2>
      <nav className="ev-nearby-list" aria-label={t('Соседние события')}>
        {events.map((e) => (
          <Link key={e.id} to={`/schedule/${e.id}`} className="ev-near">
            <span className="ev-near-date">
              <span className="ev-near-num">{e.day}</span>
              <span className="ev-near-mon">{e.mon}</span>
            </span>
            <span className="ev-near-body">
              <span className="ev-near-title">{e.title}</span>
              <span className="ev-near-time">{e.timeShort}</span>
            </span>
            <LongArrow width={28} stroke={2.6} />
          </Link>
        ))}
      </nav>
    </section>
  );
}
