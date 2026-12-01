import { useChurch } from '../api/church.js';
import { t } from '../i18n.js';
import { PhoneIcon } from './Icons.jsx';
import { CHURCH_MAP_EMBED_URL, CHURCH_MAP_URL, metroParts } from '../api/maps.js';
import './ContactsCard.css';

// Блок «Адрес»: карта сверху, под ней плашка с адресом, метро и телефоном (соцсети на главной — полоской под «О церкви»)
// (оформление — макет design_handoff_overview, блок 13). Раскладка плашки зависит от ширины самого блока:
// он стоит и в узких колонках, и на всю ширину.
export default function ContactsCard({ className = '' }) {
  const church = useChurch();
  const metro = church?.metro ? metroParts(church.metro) : null;

  return (
    <div className={`contacts-card ${className}`}>
      <div className="contacts-card-inner">
        <div className="contacts-card-map">
          <iframe src={CHURCH_MAP_EMBED_URL} title="Яндекс Карта" />
        </div>

        <div className="contacts-card-plate">
          <div className="contacts-card-place">
            {/* Адрес открывает карту целиком — там можно построить маршрут. */}
            <a href={CHURCH_MAP_URL} target="_blank" rel="noreferrer" title={t('На карте')} className="contacts-card-address">
              {church?.address}
            </a>

            {metro && (
              <div className="contacts-card-metro">
                <span className="contacts-card-metro-icon">М</span>
                <span>{metro.station}</span>
                {metro.rest && <span className="contacts-card-metro-dot" aria-hidden="true" />}
                {metro.minutes && <span className="contacts-card-metro-num">{metro.minutes}</span>}
                {metro.rest && <span className="contacts-card-metro-rest">{metro.rest}</span>}
              </div>
            )}
          </div>

          <div className="contacts-card-actions">
            {church?.phone && (
              <a href={church.phoneHref} className="contacts-card-phone" aria-label={`${t('Позвонить')}: ${church.phone}`}>
                <PhoneIcon />
                <span>{church.phone}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
