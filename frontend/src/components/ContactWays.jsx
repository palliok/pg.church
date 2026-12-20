import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n.js';
import { directWay } from '../api/contacts.js';
import { CheckIcon, CopyIcon, ExternalIcon, PhoneIcon } from './Icons.jsx';
import LongArrow from './LongArrow.jsx';
import SocialIcon from './SocialIcon.jsx';
import './ContactWays.css';

// Люди и способы связи в объявлениях и событиях: плашки, основная кнопка и окошко со всеми способами.

// Насколько нужно смахнуть шторку вниз, чтобы она закрылась.
const SWIPE_CLOSE = 60;

// Названия способов связи: для экранного диктора и строк без номера (приглашение в Max).
const WAY_NAMES = {
  phone: 'Телефон',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  max: 'Max',
  vk: 'ВКонтакте',
  email: 'Почта',
  link: 'Сайт',
};

const lineProps = (size) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { display: 'block', flex: '0 0 auto' },
});

// WhatsApp — облачко с хвостиком и трубкой внутри, одним цветом, как остальные значки.
function WhatsappIcon({ size }) {
  return (
    <svg {...lineProps(size)}>
      <path d="M3.6 20.4l1.2-3.9A8.6 8.6 0 1 1 7.6 19.4z" />
      <path transform="translate(6.6 6.6) scale(.45)" fill="currentColor" stroke="none" d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.98.98 0 0 0-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
    </svg>
  );
}

// Почта — конверт.
function MailIcon({ size }) {
  return (
    <svg {...lineProps(size)}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

export function WayIcon({ type, size = 16 }) {
  switch (type) {
    case 'phone': return <PhoneIcon size={size} />;
    case 'telegram': return <SocialIcon code="TG" size={size} />;
    case 'vk': return <SocialIcon code="VK" size={size} />;
    case 'max': return <SocialIcon code="MAX" size={size} />;
    case 'whatsapp': return <WhatsappIcon size={size} />;
    case 'email': return <MailIcon size={size} />;
    default: return <ExternalIcon size={size} />;
  }
}

// Ссылки на сайты и мессенджеры — в новой вкладке, звонок и письмо — как есть.
function wayLinkProps(way) {
  return /^https?:/i.test(way.url) ? { href: way.url, target: '_blank', rel: 'noopener noreferrer' } : { href: way.url };
}

// Строка «Ссылок и телефонов» плашкой. У ссылки в конце стрелка (arrow — своя у каждого места), у остального —
// значок в начале, у телефона ещё и номер: на компьютере по нему не позвонить, его нужно видеть.
export function WayPill({ way, className, arrow = null }) {
  const isLink = way.type === 'link';

  return (
    <a className={className} {...wayLinkProps(way)}>
      {!isLink && <WayIcon type={way.type} size={14} />}
      {way.text}
      {way.type === 'phone' && way.value && <span className="cw-pill-value">· {way.value}</span>}
      {isLink && arrow}
    </a>
  );
}

// Человек плашкой — только имя. По нажатию — окошко со всеми его способами связи, даже если способ один:
// по имени не видно, позвонит плашка или откроет мессенджер.
export function PersonPill({ person, className, onOpen }) {
  return (
    <button type="button" className={`${className} cw-person-pill`} onClick={() => onOpen(person.name, [person])} aria-haspopup="dialog">
      {person.name}
    </button>
  );
}

// Основная кнопка: один способ — обычная ссылка (звонок, чат, анкета), иначе — открывает окошко с выбором.
// Разметка внутри у каждого места своя — children.
export function MainButtonLink({ button, className, onOpen, children }) {
  const way = directWay(button.items);

  if (way) {
    return <a className={className} {...wayLinkProps(way)}>{children}</a>;
  }

  return (
    <button type="button" className={className} onClick={() => onOpen(button.text, button.items)} aria-haspopup="dialog">
      {children}
    </button>
  );
}

// Строка в окошке, как строки расписания: слева значок способа (подписи «Телефон», «Telegram» не нужны — видно
// по значку), крупно главное, под ним моно-капсом пояснение, если есть, справа длинная стрелка. Вся строка — ссылка;
// телефон и почту можно скопировать кнопкой перед стрелкой. Тип для экранного диктора — в aria-label.
// Такие же строки — на странице контактов (pages/Contacts.jsx).
export function WayRow({ way, main, meta }) {
  const [copied, setCopied] = useState(false);
  const canCopy = (way.type === 'phone' || way.type === 'email') && way.value;
  const name = t(WAY_NAMES[way.type]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(way.value);
      setCopied(true);
    } catch {
      // Буфер обмена недоступен — номер и так виден в строке.
    }
  };

  return (
    <div className="cw-row">
      <a className="cw-way" {...wayLinkProps(way)} aria-label={[name === main ? null : name, main, meta].filter(Boolean).join(', ')}>
        <span className="cw-way-icon"><WayIcon type={way.type} size={18} /></span>
        <span className="cw-way-main">{main}</span>
        {meta && <span className="cw-way-meta">{meta}</span>}
      </a>
      {canCopy && (
        <button type="button" className="cw-copy" onClick={copy} aria-label={copied ? 'Скопировано' : 'Копировать'}>
          {copied ? <CheckIcon size={17} /> : <CopyIcon size={17} />}
        </button>
      )}
      <span className="cw-go" aria-hidden="true"><LongArrow width={22} stroke={3} /></span>
    </div>
  );
}

// Способ человека: крупно — номер или ник, под ним — подпись («рабочий»). У ссылок-приглашений номера нет —
// крупно название мессенджера.
function PersonWayRow({ way }) {
  return <WayRow way={way} main={way.value ?? t(WAY_NAMES[way.type])} meta={way.text} />;
}

// Строка «Ссылок и телефонов»: крупно — её текст, под ним — адрес сайта, номер или ник.
function LinkRow({ way }) {
  return <WayRow way={way} main={way.text} meta={way.value} />;
}

// Человек в окошке — тёплая плашка: имя и подпись, под ними его способы. Если в окошке он один,
// имя и подпись уже в заголовке.
function PersonCard({ person, withName }) {
  return (
    <div className="cw-card">
      {withName && (
        <div className="cw-card-head">
          <span className="cw-card-name">{person.name}</span>
          {person.role && <span className="cw-card-role">{person.role}</span>}
        </div>
      )}
      {person.ways.map((way) => <PersonWayRow key={way.url + way.text} way={way} />)}
    </div>
  );
}

const stop = (event) => event.stopPropagation();

// Окошко со способами связи: на телефоне — шторка снизу, на компьютере — карточка по центру, как «Уведомления».
// Внутри — тёплые плашки: строка ссылки или человек со своими способами.
// items — строки ссылок и люди. Нажатия и клавиши дальше не уходят, чтобы сторис под окошком не листались и не закрывались.
export function ContactSheet({ title, items, onClose }) {
  const panelRef = useRef(null);
  const touchY = useRef(null);
  // Окошко одного человека с его именем в заголовке: подпись — под заголовком, в плашке имя не повторяется.
  // Если у кнопки своя надпись («Записаться у Анны»), имя остаётся в плашке.
  const alone = items.length === 1 && items[0].type === 'person' && items[0].name === title ? items[0] : null;

  // Страница под окошком не прокручивается, фокус — на окне и возвращается туда, где был.
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    const onKey = (event) => {
      if (!['Escape', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.stopPropagation();
      if (event.key === 'Escape') onClose();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey, true);
    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey, true);
      previous?.focus?.();
    };
  }, [onClose]);

  const onTouchStart = (event) => {
    touchY.current = panelRef.current?.scrollTop > 0 ? null : event.touches[0].clientY;
  };
  const onTouchEnd = (event) => {
    if (touchY.current != null && event.changedTouches[0].clientY - touchY.current > SWIPE_CLOSE) onClose();
    touchY.current = null;
  };

  return createPortal(
    <div className="cw-modal" onPointerDown={stop} onPointerUp={stop} onTouchStart={stop} onTouchEnd={stop}>
      <div className="cw-backdrop" onClick={onClose} />
      <div
        ref={panelRef}
        className="cw-panel"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cw-title"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="cw-handle" aria-hidden="true" />

        <div className="cw-head">
          <div className="cw-head-text">
            <h2 className="cw-title" id="cw-title">{title}</h2>
            {alone?.role && <p className="cw-subtitle">{alone.role}</p>}
          </div>
          <button type="button" className="cw-close" onClick={onClose} aria-label="Закрыть">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M2 2l10 10M12 2 2 12" />
            </svg>
          </button>
        </div>

        <div className="cw-list">
          {items.map((item) => (item.type === 'person'
            ? <PersonCard key={`person-${item.id}`} person={item} withName={item !== alone} />
            : <div key={item.url + item.text} className="cw-card"><LinkRow way={item} /></div>))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
