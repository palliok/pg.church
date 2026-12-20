import { useEffect } from 'react';
import { t } from '../i18n.js';

// Заголовок вкладки «Расписание — Поклонная гора»: виден в истории браузера, закладках и выдаче поисковиков, которые
// выполняют JS. Без title (главная, данные ещё грузятся) — заголовок сайта, как в index.html.
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — ${t('Поклонная гора')}` : t('Поклонная гора — церковь');
  }, [title]);
}
