import { useChurch } from '../api/church.js';
import { CHURCH_MAP_EMBED_URL } from '../api/maps.js';
import { t } from '../i18n.js';
import { PhoneIcon } from './Icons.jsx';
import SocialLinks from './SocialLinks.jsx';
import './AboutContacts.css';

// Контакты на странице «О церкви»: слева на белом фоне адрес, телефоны, e-mail и значки соцсетей — без подписей,
// по виду и так понятно, что есть что; справа живая карта. Подпись есть только у телефона, если её дали в настройках
// («офис»): номеров бывает несколько. Пункты без данных не показываются.
export default function AboutContacts() {
  const church = useChurch();
  const address = church?.postalAddress || [church?.city, church?.address].filter(Boolean).join(', ');
  const phones = church?.phones ?? [];

  return (
    <section className="about-section contacts" id="contacts" aria-labelledby="contacts-title">
      <h2 className="about-h2" id="contacts-title">Контакты</h2>

      <div className="contacts-body">
        <div className="contacts-list">
          <address className="contacts-address">{address}</address>

          {phones.length > 0 && (
            <ul className="contacts-phones">
              {phones.map((phone) => (
                <li key={phone.url + phone.text} className="contacts-phones-item">
                  <a
                    href={phone.url}
                    className="contacts-phone"
                    aria-label={[`${t('Позвонить')}: ${phone.value}`, phone.text].filter(Boolean).join(', ')}
                  >
                    <PhoneIcon size={18} />
                    <span>{phone.value}</span>
                  </a>
                  {phone.text && <span className="contacts-phone-note" aria-hidden="true">{phone.text}</span>}
                </li>
              ))}
            </ul>
          )}

          {church?.email && <a href={`mailto:${church.email}`} className="contacts-link">{church.email}</a>}

          <SocialLinks />
        </div>

        <div className="contacts-map">
          <iframe src={CHURCH_MAP_EMBED_URL} title={t('Яндекс Карта')} loading="lazy" />
        </div>
      </div>
    </section>
  );
}
