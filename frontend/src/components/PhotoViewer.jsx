import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n.js';
import './PhotoViewer.css';

// Насколько смахнуть снимок пальцем, чтобы перелистнуть.
const SWIPE = 50;

// Просмотр снимка на весь экран: тёмный фон, снимок целиком, подпись и «3 / 12» снизу.
// ← → и смахивание листают снимки по кругу, Esc и клик по фону закрывают.
// Страница под просмотром не прокручивается, фокус после закрытия возвращается на снимок.
export default function PhotoViewer({ photos, index, onIndex, onClose }) {
  const closeRef = useRef(null);
  const touchX = useRef(null);
  const photo = photos[index];
  const many = photos.length > 1;
  const step = (by) => onIndex((index + by + photos.length) % photos.length);

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (many && e.key === 'ArrowRight') onIndex((index + 1) % photos.length);
      if (many && e.key === 'ArrowLeft') onIndex((index - 1 + photos.length) % photos.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, many, photos.length, onIndex, onClose]);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null || !many) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > SWIPE) step(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  return createPortal(
    <div className="pv" role="dialog" aria-modal="true" aria-label={t(photo.caption)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="pv-backdrop" onClick={onClose} />
      <button ref={closeRef} type="button" className="pv-btn pv-close" onClick={onClose} aria-label="Закрыть">✕</button>

      <figure className="pv-figure" key={index}>
        <img src={photo.src} width={photo.width} height={photo.height} alt={t(photo.caption)} />
        <figcaption>
          <span>{t(photo.caption)}</span>
          {many && <span className="pv-count">{index + 1} / {photos.length}</span>}
        </figcaption>
      </figure>

      {many && (
        <>
          <button type="button" className="pv-btn pv-prev" onClick={() => step(-1)} aria-label="Предыдущее фото">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          </button>
          <button type="button" className="pv-btn pv-next" onClick={() => step(1)} aria-label="Следующее фото">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}
