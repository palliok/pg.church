import { useState } from 'react';
import { t } from '../i18n.js';
import { useChurch } from '../api/church.js';
import { churchToday } from '../api/dates.js';
import LongArrow from './LongArrow.jsx';
import './TalksCard.css';

const WEEKDAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

// Личные беседы со служителями — тёмная карточка как «Ближайшее» в расписании: день недели на фоне,
// кто принимает сегодня (или в ближайший день бесед), часы; стрелками листаются остальные дни.
// Стоит на главной под «О церкви» и на странице «О церкви» рядом с адресом. Без данных её нет.
export default function TalksCard({ className = '' }) {
  const duty = useChurch()?.duty;
  const days = groupByDay(duty?.shifts ?? []);
  if (days.length === 0) return null;

  return <Talks days={days} hours={duty.hours} className={className} />;
}

function Talks({ days, hours, className }) {
  const today = isoWeekday(churchToday());
  const nearest = Math.max(0, days.findIndex((d) => d.weekday >= today));
  const [index, setIndex] = useState(nearest);
  const day = days[index] ?? days[0];
  const step = (by) => setIndex((i) => (i + by + days.length) % days.length);

  return (
    <section className={`talks ${className}`} aria-label={t('Личные беседы со служителями')}>
      <div className="talks-card">
        <span className="talks-mark" aria-hidden="true">{day.dow}</span>
        <h2 className="talks-label">
          Личные беседы со служителями
          <span className="talks-when"> · {whenLabel(day.weekday, today)}</span>
        </h2>
        <span className="talks-names" aria-live="polite">
          {day.names.map((name) => <span key={name}>{shortName(name)}</span>)}
        </span>
        <span className="talks-foot">
          {hours ? <span className="talks-hours">{hours}</span> : <span />}
          {days.length > 1 && (
            <span className="talks-nav">
              <button type="button" aria-label="Предыдущий день" onClick={() => step(-1)}>
                <LongArrow width={18} stroke={3} />
              </button>
              <button type="button" aria-label="Следующий день" onClick={() => step(1)}>
                <LongArrow width={18} stroke={3} />
              </button>
            </span>
          )}
        </span>
      </div>
      <p className="talks-other">В другое время для беседы есть дежурный администратор</p>
    </section>
  );
}

// День недели по ISO: 1 — понедельник, 7 — воскресенье, как weekday в API.
function isoWeekday({ year, month, day }) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
}

// «Сегодня», «Завтра» или название дня недели.
function whenLabel(weekday, today) {
  if (weekday === today) return t('Сегодня');
  if (weekday === today % 7 + 1) return t('Завтра');
  return t(WEEKDAYS[weekday - 1]);
}

// Фамилия и имя без отчества — крупным шрифтом полное ФИО не помещается в строку.
function shortName(name) {
  return name.split(' ').slice(0, 2).join(' ');
}

// Служители одного дня — вместе: в среду беседуют двое. API отдаёт смены по порядку дней.
function groupByDay(shifts) {
  const days = [];
  for (const shift of shifts) {
    const last = days.at(-1);
    if (last?.weekday === shift.weekday) last.names.push(shift.name);
    else days.push({ weekday: shift.weekday, dow: shift.dow, names: [shift.name] });
  }
  return days;
}
