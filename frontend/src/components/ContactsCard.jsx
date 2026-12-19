import { useChurch } from '../api/church.js';
import { t } from '../i18n.js';
import { PhoneIcon } from './Icons.jsx';
import useContactSheet from './useContactSheet.jsx';
import { CHURCH_MAP_EMBED_URL, CHURCH_MAP_URL, metroParts } from '../api/maps.js';
import './ContactsCard.css';

// Блок «Адрес»: карта сверху, под ней плашка с адресом, метро и телефоном (соцсети на главной — полоской под «О церкви»)
// (оформление — макет design_handoff_overview, блок 13). Раскладка плашки зависит от ширины самого блока:
// он стоит и в узких колонках, и на всю ширину.
// Один телефон — кнопка с номером сразу звонит; несколько — «Позвонить» открывает окошко со всеми номерами и подписями,
// как основная кнопка объявления с несколькими способами связи.
export default function ContactsCard({ className = '' }) {
  const church = useChurch();
  const contacts = useContactSheet();
  const metro = church?.metro ? metroParts(church.metro) : null;
  const phones = church?.phones ?? [];

  // В окошке номера — одной плашкой, как способы связи человека: крупно номер, под ним подпись.
  const openPhones = () => {
    const title = t('Телефоны церкви');
    contacts.open(title, [{ type: 'person', id: 'church', name: title, role: null, ways: phones }]);
  };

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
            {phones.length === 1 && (
              <a href={phones[0].url} className="contacts-card-phone" aria-label={`${t('Позвонить')}: ${phones[0].value}`}>
                <PhoneIcon />
                <span>{phones[0].value}</span>
              </a>
            )}
            {phones.length > 1 && (
              <button type="button" className="contacts-card-phone" onClick={openPhones} aria-haspopup="dialog">
                <PhoneIcon />
                <span>Позвонить</span>
              </button>
            )}
          </div>
        </div>
      </div>
      {contacts.sheet}
    </div>
  );
}
