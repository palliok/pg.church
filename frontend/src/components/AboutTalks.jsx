import { useEffect, useRef, useState } from 'react';
import { useChurch } from '../api/church.js';
import { groupByDay, todayWeekday } from '../duty.js';
import { t } from '../i18n.js';
import './AboutTalks.css';

const WEEK = [[1, 'Пн'], [2, 'Вт'], [3, 'Ср'], [4, 'Чт'], [5, 'Пт'], [6, 'Сб'], [7, 'Вс']];

// Беседы со служителями на странице «О церкви» — по левому краю, как «Контакты» под ним: заголовок и часы,
// неделя семью плитками, под ней пояснение. Сегодняшний день — на светло-голубом поле, как «Во что мы верим»;
// плитки выезжают по очереди, когда раздел появляется на экране. Без дежурств раздела нет.
export default function AboutTalks() {
  const church = useChurch();
  // Звонить предлагают по первому номеру из настроек — он дежурного администратора.
  const phone = church?.phones?.[0];
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  const days = groupByDay(church?.duty?.shifts ?? []);
  const hasDays = days.length > 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [hasDays]);

  if (!hasDays) return null;

  const today = todayWeekday();
  const week = WEEK.map(([weekday, dow]) => ({ weekday, dow, names: days.find((d) => d.weekday === weekday)?.names ?? [] }));

  return (
    <section ref={ref} className={`about-section tw${seen ? ' is-seen' : ''}`} id="talks" aria-labelledby="tw-title">
      <div className="tw-head">
        <h2 className="about-h2" id="tw-title">Беседы со служителями</h2>
        {church.duty.hours && <span className="tw-hours">{church.duty.hours}</span>}
      </div>

      <ol className="tw-days">
        {week.map((d, i) => (
          <li
            key={d.weekday}
            className={`tw-day${d.names.length ? '' : ' is-off'}${d.weekday === today ? ' is-today' : ''}`}
            style={{ '--i': i }}
          >
            <span className="tw-dow">{t(d.dow)}</span>
            {d.weekday === today && <span className="tw-today">Сегодня</span>}
            <span className="tw-names">
              {d.names.length > 0
                ? d.names.map((name) => <span key={name}>{name}</span>)
                : <span className="tw-none">Бесед нет</span>}
            </span>
          </li>
        ))}
      </ol>

      <div className="tw-notes">
        <p>В эти часы в церкви дежурит служитель — приходите, если хочется поговорить лично. После богослужений к служителям тоже можно подойти.</p>
        <p>
          В другое время звоните дежурному администратору
          {phone && <>: <a href={phone.url}>{phone.value}</a></>}
        </p>
      </div>
    </section>
  );
}
