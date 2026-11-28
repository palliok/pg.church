import { aboutPhotos } from '../data/aboutPhotos.js';

// Подпись «Фото: авторы · CC BY-SA» внизу страницы — для снимков с Викисклада, которые на ней есть.
export default function PhotoCredits({ ids, className = '' }) {
  return (
    <p className={`photo-credits ${className}`}>
      <span>Фото: </span>
      {ids.map((id, i) => (
        <span key={id}>
          {i > 0 && ', '}
          <a href={aboutPhotos[id].href} target="_blank" rel="noreferrer">{aboutPhotos[id].author}</a>
        </span>
      ))}
      <span> · CC BY-SA, Wikimedia Commons</span>
    </p>
  );
}
