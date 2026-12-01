import { churchToday } from './api/dates.js';

// День недели по ISO: 1 — понедельник, 7 — воскресенье, как weekday в API.
export function isoWeekday({ year, month, day }) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
}

// Сегодняшний день недели по времени церкви.
export function todayWeekday() {
  return isoWeekday(churchToday());
}

// Фамилия и имя без отчества — крупным шрифтом полное ФИО не помещается в строку.
export function shortName(name) {
  return name.split(' ').slice(0, 2).join(' ');
}

// Служители одного дня — вместе: в среду беседуют двое. API отдаёт смены по порядку дней.
export function groupByDay(shifts) {
  const days = [];
  for (const shift of shifts) {
    const last = days.at(-1);
    if (last?.weekday === shift.weekday) last.names.push(shift.name);
    else days.push({ weekday: shift.weekday, dow: shift.dow, names: [shift.name] });
  }
  return days;
}
