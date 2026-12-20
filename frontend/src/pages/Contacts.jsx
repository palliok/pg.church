import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useChurch } from '../api/church.js';
import { daysFromToday } from '../api/dates.js';
import { eventKind, useEvents } from '../api/events.js';
import { useLive } from '../api/live.js';
import { CHURCH_MAP_EMBED_URL, CHURCH_MAP_URL, metroParts } from '../api/maps.js';
import ChurchBrand from '../components/ChurchBrand.jsx';
import { WayRow } from '../components/ContactWays.jsx';
import { NextCard } from '../components/HomeSchedule.jsx';
import { ShareLineIcon } from '../components/Icons.jsx';
import LiveModal from '../components/LiveModal.jsx';
import LongArrow from '../components/LongArrow.jsx';
import SocialIcon from '../components/SocialIcon.jsx';
import { ContactsSkeleton } from '../components/Skeletons.jsx';
import usePageTitle from '../components/usePageTitle.js';
import { t } from '../i18n.js';
import './Contacts.css';

// Разделы сайта внизу страницы: кто пришёл по ссылке из соцсети, может пойти дальше.
const SITE_LINKS = [
  ['/schedule', 'Расписание'],
  ['/songs', 'Сборник песен'],
  ['/announcements', 'Объявления'],
  ['/about', 'О церкви'],
  ['/donate', 'Пожертвование'],
];

// Ник из адреса соцсети: vk.com/churchpg → @churchpg. Путь с вложенными частями (приглашение, канал по id)
// или пустой не показываем — тогда под названием ничего нет.
function socialHandle(href) {
  try {
    const path = new URL(href).pathname.replace(/^\/+|\/+$/g, '');
    return /^@?[\w.-]{2,40}$/.test(path) ? `@${path.replace(/^@/, '')}` : null;
  } catch {
    return null;
  }
}

// Страница контактов /contacts — «таплинк» церкви: одна ссылка для профиля в соцсетях и мессенджерах.
// Без шапки и таб-бара сайта, одной колонкой: эфир, если идёт, ближайшее богослужение, соцсети плитками,
// телефоны и почта, адрес с картой и маршрутом, ниже — разделы сайта. Кнопка вверху делится самой страницей.
export default function Contacts() {
  usePageTitle(t('Контакты'));
  const church = useChurch();
  const { share, toast } = useSharePage();

  return (
    <main className="ct page-enter">
      <h1 className="visually-hidden">{t('Контакты')}</h1>

      <header className="ct-top">
        <Link to="/" className="ct-brand" aria-label="На главную">
          <ChurchBrand />
        </Link>
        <button type="button" className="ct-share" onClick={share} aria-label="Поделиться">
          <ShareLineIcon size={19} />
        </button>
      </header>

      <LiveCard />
      <NextService />

      {church ? (
        <>
          <Socials social={church.social ?? []} />
          <Ways phones={church.phones ?? []} email={church.email} />
          <Address church={church} />
        </>
      ) : <ContactsSkeleton />}

      <nav className="ct-site" aria-label={t('Разделы сайта')}>
        {SITE_LINKS.map(([to, label]) => <Link key={to} to={to} className="ct-site-link">{t(label)}</Link>)}
      </nav>

      {toast && <div className="ct-toast" role="status">{toast}</div>}
    </main>
  );
}

// «Поделиться» страницей: системное меню, а где его нет — адрес в буфер обмена (как у объявлений).
function useSharePage() {
  const [toast, setToast] = useState('');
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const showToast = (text) => {
    clearTimeout(timer.current);
    setToast(text);
    timer.current = setTimeout(() => setToast(''), 2000);
  };

  const share = async () => {
    const url = window.location.origin + window.location.pathname;

    try {
      if (navigator.share) {
        await navigator.share({ title: t('Поклонная гора — церковь'), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast(t('Ссылка скопирована'));
    } catch (error) {
      // Пользователь закрыл меню «Поделиться» — это не ошибка.
      if (error?.name !== 'AbortError') showToast(t('Не удалось скопировать ссылку'));
    }
  };

  return { share, toast };
}

// Тире не начинает строку: пробел перед ним — неразрывный.
const noHangingDash = (text) => text.replace(/ —/g, ' —');

// Идёт трансляция — тёмная плашка над всем остальным, по нажатию — выбор площадки, как у плашки «В эфире» на сайте.
function LiveCard() {
  const live = useLive();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  if (!live?.isLive || (live.links.length === 0 && !live.signLink)) return null;

  return (
    <>
      <button type="button" className="ct-live" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
        <span className="ct-live-tag"><span className="live-dot" />В эфире</span>
        <span className="ct-live-text">{noHangingDash(live.text || t('Идёт воскресное богослужение — присоединяйся онлайн'))}</span>
        <span className="ct-live-play" aria-hidden="true">
          <svg width="12" height="13" viewBox="0 0 10 11"><path d="M2 1.2v8.6a.7.7 0 0 0 1.05.6l6.6-4.3a.7.7 0 0 0 0-1.2L3.05.6A.7.7 0 0 0 2 1.2Z" fill="currentColor" /></svg>
        </span>
      </button>
      {open && <LiveModal live={live} onClose={close} />}
    </>
  );
}

// Ближайшее богослужение — карточка с главной (тёмная, у праздничных — своя). Пока грузится — заготовка того же
// размера, чтобы блоки ниже не прыгали; не загрузилось или богослужений впереди нет — карточки нет.
function NextService() {
  const { events, loading } = useEvents({ limit: 30 });
  // Время открытия страницы: на ней не сидят часами, обновлять раз в минуту, как на главной, незачем.
  const [now] = useState(Date.now);
  // Закончившиеся сегодня пропускаем, как на главной; событие на весь день идёт до конца последнего дня.
  const next = useMemo(() => events.find((e) => ['service', 'christmas'].includes(eventKind(e))
    && (e.allDay ? daysFromToday(e.lastDay) >= 0 : Date.parse(e.endsAt ?? e.startsAt) > now)), [events, now]);

  if (loading) return <span className="ct-next-skel skel" aria-hidden="true" />;

  return next ? <NextCard event={next} /> : null;
}

// Соцсети плитками по две в ряд: значок, название и ник. Нечётная последняя — во всю ширину.
function Socials({ social }) {
  if (social.length === 0) return null;

  return (
    <ul className="ct-social">
      {social.map((s) => {
        const handle = socialHandle(s.href);

        return (
          <li key={s.code}>
            <a href={s.href} target="_blank" rel="noopener noreferrer" className="ct-social-tile">
              <span className="ct-social-icon"><SocialIcon code={s.code} size={22} /></span>
              <LongArrow width={22} stroke={3} />
              <span className="ct-social-name">{t(s.label)}</span>
              {handle && <span className="ct-social-handle">{handle}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

// Телефоны и почта одной плашкой — строки как в окошке способов связи: крупно номер, под ним подпись, кнопка «Копировать».
function Ways({ phones, email }) {
  if (phones.length === 0 && !email) return null;

  return (
    <div className="cw-card ct-ways">
      {phones.map((phone) => <WayRow key={phone.url + phone.text} way={phone} main={phone.value} meta={phone.text} />)}
      {email && <WayRow way={{ type: 'email', text: null, value: email, url: `mailto:${email}` }} main={email} />}
    </div>
  );
}

// Адрес: карта, под ней адрес и метро, голубая кнопка «Маршрут» открывает карточку церкви в Яндекс Картах.
function Address({ church }) {
  const metro = church.metro ? metroParts(church.metro) : null;

  return (
    <section className="ct-place" aria-label={t('Адрес')}>
      <div className="ct-map">
        <iframe src={CHURCH_MAP_EMBED_URL} title={t('Яндекс Карта')} loading="lazy" />
      </div>

      <div className="ct-place-text">
        <address className="ct-address">{church.address}</address>
        {metro && (
          <div className="ct-metro">
            <span className="ct-metro-icon" aria-hidden="true">М</span>
            <span>{metro.station}</span>
            {metro.minutes && <span className="ct-metro-num">{metro.minutes}</span>}
            {metro.rest && <span className="ct-metro-rest">{metro.rest}</span>}
          </div>
        )}
      </div>

      <a href={CHURCH_MAP_URL} target="_blank" rel="noopener noreferrer" className="ct-route">
        Маршрут
        <LongArrow width={22} stroke={3} />
      </a>
    </section>
  );
}
