import { useChurch } from '../api/church.js';
import SocialIcon from './SocialIcon.jsx';

// Строка в подвале: куда написать об ошибке на сайте. Это связь с командой разработки, а не контакт церкви,
// поэтому она не в «Контактах». Аккаунт задаётся в админке (настройка «Telegram команды сайта»), без него строки нет.
export default function SiteFeedback() {
  const feedback = useChurch()?.siteFeedback;
  if (!feedback) return null;

  return (
    <p className="site-footer-feedback">
      <span>Нашли ошибку или есть идея, как улучшить сайт?</span>{' '}
      <a href={feedback.href} target="_blank" rel="noreferrer" title={feedback.username}>
        <SocialIcon code="TG" size={13} />
        <span>Написать разработчикам</span>
      </a>
    </p>
  );
}
