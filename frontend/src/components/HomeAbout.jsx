import { Link } from 'react-router-dom';
import { useChurch } from '../api/church.js';
import { t } from '../i18n.js';
import LongArrow from './LongArrow.jsx';
import SocialLinks from './SocialLinks.jsx';
import './HomeAbout.css';

// Блок «О церкви» на главной — в пару к расписанию: сверху светлая карточка-ссылка на страницу
// «О церкви» с годом основания на фоне, под ней полоска со значками соцсетей.
// Без заполненных соцсетей полоски нет.
export default function HomeAbout({ className = '' }) {
  return (
    <div className={`home-about ${className}`}>
      <Link to="/about" className="home-about-card">
        <span className="home-about-year" aria-hidden="true">1864</span>
        <span className="home-about-since">С 1864 года</span>
        <span className="home-about-motto">{t('«Прославлять Бога, живя по Его слову»')}</span>
        <span className="home-about-title">
          О церкви
          <LongArrow width={28} stroke={2.6} />
        </span>
      </Link>

      <SocialStrip />
    </div>
  );
}

// Полоска «Мы в соцсетях»: подпись слева, значки справа.
function SocialStrip() {
  if (!useChurch()?.social?.length) return null;

  return (
    <div className="home-social">
      <span className="home-social-label">Мы в соцсетях</span>
      <SocialLinks />
    </div>
  );
}
