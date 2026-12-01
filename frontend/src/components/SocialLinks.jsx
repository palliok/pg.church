import { useChurch } from '../api/church.js';
import { t } from '../i18n.js';
import SocialIcon from './SocialIcon.jsx';
import './SocialLinks.css';

// Ряд круглых значков соцсетей из настроек сайта. Стоит в «Контактах» на странице «О церкви»
// и в карточке «О церкви» на главной. Без заполненных соцсетей ряда нет.
export default function SocialLinks({ className = '' }) {
  const social = useChurch()?.social ?? [];
  if (social.length === 0) return null;

  return (
    <span className={`social-links ${className}`}>
      {social.map((s) => (
        <a key={s.code} href={s.href} target="_blank" rel="noreferrer" aria-label={t(s.label)} title={t(s.label)}>
          <SocialIcon code={s.code} size={22} />
        </a>
      ))}
    </span>
  );
}
