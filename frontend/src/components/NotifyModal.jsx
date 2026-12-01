import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { PUSH_TOPICS, usePush } from '../api/push.js';
import './NotifyModal.css';

// Насколько нужно смахнуть шторку вниз, чтобы она закрылась.
const SWIPE_CLOSE = 60;

// Темы уведомлений — короткими подписями.
const TOPIC_TEXT = {
  live: 'Трансляции',
  announcements: 'Объявления',
  events: 'Важные события',
};

// Колокольчик для кнопки в шапке и пункта меню.
export function BellIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

// Пояснение вместо переключателей, когда включить уведомления здесь нельзя.
function Unavailable({ status }) {
  if (status === 'ios-home') {
    return <p className="notify-text">На iPhone уведомления приходят, только если сайт добавлен на экран «Домой»: «Поделиться» → «На экран „Домой“».</p>;
  }
  if (status === 'denied') {
    return <p className="notify-text">Уведомления запрещены в браузере. Разрешите их в настройках сайта — значок слева от адреса.</p>;
  }
  return <p className="notify-text">Этот браузер не показывает уведомления.</p>;
}

function ErrorText({ error }) {
  if (error === 'denied') return <p className="notify-error" role="alert">Без разрешения браузера уведомления не придут.</p>;
  if (error === 'unavailable') return <p className="notify-error" role="alert">Уведомления пока не работают. Загляните позже.</p>;
  if (error === 'failed') return <p className="notify-error" role="alert">Не получилось. Проверьте интернет и попробуйте ещё раз.</p>;
  return null;
}

// Окно «Уведомления»: три темы переключателями и одна кнопка «Включить». Когда уведомления уже включены,
// переключатель сохраняется сразу, а выключенные все темы — это отписка. На телефоне — шторка снизу.
export default function NotifyModal({ onClose }) {
  const panelRef = useRef(null);
  const touchY = useRef(null);
  const push = usePush();
  const [picked, setPicked] = useState(null);
  const topics = picked ?? push.topics;
  const isOn = push.status === 'on';

  // Esc закрывает, страница под окном не прокручивается, фокус — на окне (без рамки на крестике)
  // и возвращается туда, где был.
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  const onTouchStart = (event) => { touchY.current = event.touches[0].clientY; };
  const onTouchEnd = (event) => {
    if (touchY.current != null && event.changedTouches[0].clientY - touchY.current > SWIPE_CLOSE) onClose();
    touchY.current = null;
  };

  const toggle = async (topic) => {
    const next = PUSH_TOPICS.filter((t) => (t === topic ? !topics.includes(t) : topics.includes(t)));
    setPicked(next);
    if (!isOn) return;
    if (next.length === 0) await push.disable();
    else await push.enable(next);
    setPicked(null);
  };
  const enable = async () => {
    await push.enable(topics);
    setPicked(null);
  };
  const canChoose = isOn || push.status === 'off';

  return createPortal(
    <div className="notify-modal">
      <div className="notify-backdrop" onClick={onClose} />
      <div
        ref={panelRef}
        className="notify-panel"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notify-title"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="notify-handle" aria-hidden="true" />

        <div className="notify-head">
          <h2 className="notify-title" id="notify-title">Уведомления</h2>
          <button type="button" className="notify-close" onClick={onClose} aria-label="Закрыть">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M2 2l10 10M12 2 2 12" />
            </svg>
          </button>
        </div>

        {push.status === 'loading' && <p className="notify-text">Загрузка…</p>}

        {canChoose && (
          <>
            <p className="notify-text">Что присылать на это устройство:</p>

            <div className="notify-topics">
              {PUSH_TOPICS.map((topic) => (
                <label key={topic} className="notify-topic">
                  <span>{TOPIC_TEXT[topic]}</span>
                  <input
                    type="checkbox"
                    className="notify-switch"
                    checked={topics.includes(topic)}
                    disabled={push.busy}
                    onChange={() => toggle(topic)}
                  />
                </label>
              ))}
            </div>

            <ErrorText error={push.error} />

            {!isOn && (
              <button type="button" className="notify-primary" disabled={push.busy || topics.length === 0} onClick={enable}>
                {push.busy ? 'Подождите…' : 'Включить'}
              </button>
            )}

            {isOn && (
              <button type="button" className="notify-off" disabled={push.busy} onClick={push.disable}>
                Отключить все
              </button>
            )}
          </>
        )}

        {['ios-home', 'denied', 'unsupported'].includes(push.status) && <Unavailable status={push.status} />}
      </div>
    </div>,
    document.body,
  );
}
