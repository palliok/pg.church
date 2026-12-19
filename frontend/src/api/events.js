import { useMemo } from 'react';
import { getLang, t } from '../i18n.js';
import { toContactBlocks } from './contacts.js';
import { dayLabel, dayStamp, formatDate, isoDate, isoTime, shortDate } from './dates.js';
import { useApi } from './useApi.js';

function toSermon(sermon) {
  return {
    ...sermon,
    initial: t(sermon.initial),
    name: t(sermon.name),
    role: t(sermon.role),
    topic: t(sermon.topic),
    ref: t(sermon.ref),
    intro: t(sermon.intro),
    verse: t(sermon.verse),
    verseRef: t(sermon.verseRef),
    outline: sermon.outline.map((point) => ({ ...point, text: t(point.text) })),
    durationLabel: sermon.durationMinutes ? `${t('Слушать')} ${sermon.durationMinutes} ${t('мин')}` : null,
  };
}

// Месяц и день недели на языке сайта. Месяц — тем же сокращением, что и в объявлениях (shortDate);
// английский день недели строит Intl, а для киргизского в Chrome нет данных Intl — берём из словаря.
function dateLabels(raw) {
  const { mon } = shortDate(isoDate(raw.startsAt));

  switch (getLang()) {
    case 'en':
      return { mon, dowLabel: formatDate(isoDate(raw.startsAt), 'en', { weekday: 'long' }) };
    case 'ky':
      return { mon, dowLabel: t(raw.dowLabel) };
    default:
      return { mon, dowLabel: raw.dowLabel };
  }
}

// Направления расписания (фильтр и цвета на странице расписания). Ключ — значение поля category.
export const EVENT_CATEGORIES = ['Богослужение', 'Таинство', 'Молодёжь', 'Молитва', 'Дети', 'Общение'];

// Подпись направления на языке сайта; «Общение» показываем как «Малые группы».
export const categoryLabel = (category) => t(category === 'Общение' ? 'Малые группы' : category);

const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// Поле category пока есть только в моках (src/api/mocks.js). Бэкенд отдаёт лишь свободный тег из админки
// («Воскресенье», «Будни», «Молодёжь»), поэтому направление угадываем по тегу и названию.
const CATEGORY_HINTS = [
  ['Молодёжь', /молод/i],
  ['Дети', /дет/i],
  ['Молитва', /молит/i],
  ['Общение', /групп|общени|обед|чаепити/i],
  ['Таинство', /крещени|причасти|вечеря/i],
  ['Богослужение', /богослуж|воскрес|спевк/i],
];

// Важное событие (main) без подсказки — скорее всего, богослужение; но «Причастие» или «Детский клуб»
// тоже бывают важными, поэтому сначала подсказки.
function eventCategory(raw) {
  if (raw.category) return raw.category;

  const text = `${raw.tag ?? ''} ${raw.title}`;
  return CATEGORY_HINTS.find(([, pattern]) => pattern.test(text))?.[0] ?? (raw.main ? 'Богослужение' : null);
}

// Цвета, которые сотрудник выбирает в админке (поле color), — какому типу оформления они соответствуют.
// «Сочельник» и «Рождество» — свой тип: хвойная плашка со звездой (global.css, .is-christmas).
const KIND_BY_COLOR = { dark: 'service', wine: 'oneoff', light: 'regular', 'christmas-eve': 'christmas', christmas: 'christmas' };

// Тип события задаёт цвет его карточки — одинаково в карусели на главной и на странице события:
// богослужение — тёмная, важное разовое событие (main) — винная, остальные встречи — тёплые серые.
// Цвет, выбранный в админке, главнее: «Концерт хора» можно сделать тёмным, а служение — светлым.
export function eventKind(event) {
  if (KIND_BY_COLOR[event.color]) return KIND_BY_COLOR[event.color];
  if (event.category === 'Богослужение') return 'service';
  return event.main ? 'oneoff' : 'regular';
}

// Картинка под праздничным событием (ChristmasSky): в сочельник — пастухи в поле, на Рождество — хлев с яслями.
export function christmasScene(event) {
  return event.color === 'christmas-eve' ? 'shepherds' : 'stable';
}

// Последний день события. У события на весь день окончание — сам последний день,
// а событие со временем, которое кончается ровно в полночь, последним днём считает предыдущий.
function lastDay(raw) {
  const start = isoDate(raw.startsAt);
  if (!raw.endsAt) return start;

  const end = isoDate(raw.endsAt);
  const stamp = dayStamp(end) - (!raw.allDay && isoTime(raw.endsAt) === '00:00' ? 86_400_000 : 0);
  if (stamp <= dayStamp(start)) return start;

  const date = new Date(stamp);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

// Даты многодневного события: «19 – 21 декабря», «December 19 – 21», «28 декабря – 3 января».
function dayRange(start, last) {
  if (start.year !== last.year || start.month !== last.month) return `${dayLabel(start)} – ${dayLabel(last)}`;

  return getLang() === 'en' ? `${dayLabel(start)} – ${last.day}` : `${start.day} – ${dayLabel(last)}`;
}

// Окончание многодневного события для карточки, где день начала показан крупно: «до 20 декабря, 15:00»,
// у события на весь день — «по 21 декабря». По-киргизски предлог не подставить — дата идёт через тире.
function untilLabel(raw, last) {
  const until = raw.allDay ? dayLabel(last) : `${dayLabel(isoDate(raw.endsAt))}, ${isoTime(raw.endsAt)}`;

  switch (getLang()) {
    case 'en':
      return `${raw.allDay ? 'through' : 'until'} ${until}`;
    case 'ky':
      return `– ${until}`;
    default:
      return `${raw.allDay ? 'по' : 'до'} ${until}`;
  }
}

// Время события: «11:00 – 13:00», «19:00» без окончания, «Весь день»; у многодневного —
// «19:00 – 20 декабря, 15:00» или даты целиком, если оно идёт весь день.
function timeRange(raw, multiDay, last) {
  if (raw.allDay) return multiDay ? dayRange(isoDate(raw.startsAt), last) : t('Весь день');

  const start = isoTime(raw.startsAt);
  if (multiDay) return `${start} – ${dayLabel(isoDate(raw.endsAt))}, ${isoTime(raw.endsAt)}`;

  const end = raw.endsAt ? isoTime(raw.endsAt) : null;
  return end && end !== start ? `${start} – ${end}` : start;
}

// Приводит событие из API к виду, который ждут страницы: тексты переводятся
// словарём, как раньше моки, подписи даты — на языке сайта. Нужен и объявлениям со связанным событием.
export function toEvent(raw) {
  const labels = dateLabels(raw);
  const place = t(raw.place);
  const last = lastDay(raw);
  const multiDay = dayStamp(last) > dayStamp(raw);
  const event = {
    ...raw,
    ...labels,
    dateLabel: dayLabel(raw),
    title: t(raw.title),
    tag: t(raw.tag),
    notice: t(raw.notice),
    place,
    addr: t(raw.addr),
    desc: raw.desc.map(t),
    when: [labels.dowLabel, raw.timeLabel, place].filter(Boolean).join(' · '),
    dowShort: t(WEEKDAYS_SHORT[raw.dow - 1]),
    // Многодневное событие расписание показывает в каждом его дне, до lastDay включительно.
    multiDay,
    lastDay: last,
    timeRange: timeRange(raw, multiDay, last),
    untilLabel: multiDay ? untilLabel(raw, last) : null,
    // Короткая подпись времени для плашек и строк: у многодневного — весь диапазон.
    timeShort: multiDay ? timeRange(raw, multiDay, last) : raw.timeLabel ?? t('Весь день'),
    category: eventCategory(raw),
    // Ссылки и телефоны, люди и основная кнопка на афише.
    ...toContactBlocks(raw),
  };

  if (raw.sermon) event.sermon = toSermon(raw.sermon);
  if (raw.hymns) event.hymns = raw.hymns.map((hymn) => ({ ...hymn, title: t(hymn.title) }));

  return event;
}

// Расписание: без from — начиная с сегодняшнего дня; from и to — даты «2026-10-01».
export function useEvents({ limit, from, to } = {}) {
  const query = new URLSearchParams(Object.entries({ from, to, limit }).filter(([, value]) => value != null)).toString();
  const { data, ...status } = useApi(query ? `/events?${query}` : '/events');
  const events = useMemo(() => (data ?? []).map(toEvent), [data]);

  return { events, ...status };
}

// Событие с проповедью и гимнами; event равен null, пока идёт загрузка или события нет.
export function useEvent(id) {
  const { data, ...status } = useApi(`/events/${encodeURIComponent(id)}`);
  const event = useMemo(() => (data ? toEvent(data) : null), [data]);

  return { event, ...status };
}
