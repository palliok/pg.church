// Service worker сайта: показывает push-уведомления и открывает нужную страницу по нажатию.
// Сообщения шлёт бэкенд (App\Services\Push\PushSender): тип, тексты из базы по-русски, путь страницы
// без языкового префикса и язык подписчика. Постоянные подписи переводятся здесь: словари сайта
// (src/i18n.js) в service worker не попадают, поэтому строки здесь повторяют их. Запросы страниц он не перехватывает — сайт работает как обычно.

const TEXT = {
  en: {
    'В эфире': 'Live now',
    'Идёт богослужение': 'Service is live',
    'Идёт воскресное богослужение — присоединяйся онлайн': 'Sunday worship is live — join us online',
    'Сегодня в': 'Today at',
    'Завтра в': 'Tomorrow at',
    'Сегодня': 'Today',
    'Завтра': 'Tomorrow',
  },
  ky: {
    'В эфире': 'Түз эфирде',
    'Идёт богослужение': 'Кызмат түз эфирде',
    'Идёт воскресное богослужение — присоединяйся онлайн': 'Жекшембидеги кызмат түз эфирде — онлайн кошулуңуз',
    'Сегодня в': 'Бүгүн саат',
    'Завтра в': 'Эртең саат',
    'Сегодня': 'Бүгүн',
    'Завтра': 'Эртең',
  },
};

const LOCALES = { ru: 'ru-RU', en: 'en-GB', ky: 'ky-KG' };
const TIME_ZONE = 'Europe/Moscow';

const tr = (lang, text) => TEXT[lang]?.[text] ?? text;

// День по времени церкви в виде 2026-12-04 — чтобы сравнивать «сегодня» и «завтра».
function churchDay(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

// «Сегодня в 19:00», «Завтра в 19:00» или «пт, 5 декабря, 19:00» — на языке подписчика, по времени церкви.
function eventWhen(message, lang) {
  const start = new Date(message.startsAt);
  if (Number.isNaN(start.getTime())) return '';

  const locale = LOCALES[lang];
  const time = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(start);
  const today = churchDay(new Date());
  const tomorrow = churchDay(new Date(Date.now() + 24 * 3600 * 1000));
  const day = churchDay(start);

  if (day === today || day === tomorrow) {
    const word = day === today ? 'Сегодня' : 'Завтра';
    return message.allDay ? tr(lang, word) : `${tr(lang, `${word} в`)} ${time}`;
  }

  const date = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'long' }).format(start);
  return message.allDay ? date : `${date}, ${time}`;
}

// Заголовок и текст уведомления по типу сообщения.
function notificationText(message, lang) {
  if (message.type === 'live') {
    return { title: tr(lang, 'В эфире'), body: tr(lang, message.body || 'Идёт богослужение') };
  }
  if (message.type === 'event') {
    return { title: message.title, body: [eventWhen(message, lang), message.place].filter(Boolean).join(' · ') };
  }
  return { title: message.title, body: message.body || '' };
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message;
  try {
    message = event.data.json();
  } catch {
    return;
  }

  const lang = message.lang in LOCALES ? message.lang : 'ru';
  const prefix = lang === 'ru' ? '' : `/${lang}`;
  const { title, body } = notificationText(message, lang);

  event.waitUntil(self.registration.showNotification(title || tr(lang, 'В эфире'), {
    body,
    lang,
    tag: message.tag,
    // Второе напоминание о том же событии заменяет первое, но звучит заново, а не подменяет его молча.
    renotify: Boolean(message.tag),
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url: prefix + (message.path || '/') },
  }));
});

// Нажатие на уведомление: открытая вкладка сайта переходит на нужную страницу, иначе открывается новая.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = windows.find((client) => new URL(client.url).origin === self.location.origin);

    if (tab) {
      try {
        const opened = await tab.navigate(url);
        return (opened ?? tab).focus();
      } catch {
        // Вкладка не под управлением этого service worker — откроем новую.
      }
    }
    return self.clients.openWindow(url);
  })());
});
