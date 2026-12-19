import { t } from '../i18n.js';
import { formatPhone } from '../phone.js';

// Ссылки, люди и основная кнопка — общие у объявлений и событий (в API — links, contacts, mainButton).

const WAY_TYPES = ['phone', 'telegram', 'whatsapp', 'max', 'vk', 'email', 'link'];
// Только такие ссылки, чтобы из админки нельзя было подсунуть javascript: и подобное.
const SAFE_URL = /^(https?:\/\/|tel:\+?\d|mailto:)/i;

// Способ связи { type, text, value, url }: text — текст строки ссылок или подпись к номеру («рабочий»),
// value — что показать (номер, ник, домен), url — готовая ссылка. Так же приходят и телефоны церкви.
export function toWay(raw) {
  if (!raw || !WAY_TYPES.includes(raw.type) || !SAFE_URL.test(raw.url ?? '')) return null;

  return {
    type: raw.type,
    text: raw.text ? t(raw.text) : null,
    value: raw.type === 'phone' ? formatPhone(raw.value) : raw.value ?? null,
    url: raw.url,
  };
}

// Человек из справочника { type: 'person', id, name, role, ways }; без способов связи не показывается.
function toPerson(raw) {
  const ways = (raw?.ways ?? []).map(toWay).filter(Boolean);
  if (raw?.type !== 'person' || ways.length === 0) return null;

  return { type: 'person', id: raw.id, name: t(raw.name), role: raw.role ? t(raw.role) : null, ways };
}

const toItem = (raw) => (raw?.type === 'person' ? toPerson(raw) : toWay(raw));

// { links, people, mainButton }: что лежит в основной кнопке, в links и people уже не повторяется (так отдаёт API).
export function toContactBlocks(raw) {
  const items = (raw.mainButton?.items ?? []).map(toItem).filter(Boolean);

  return {
    links: (raw.links ?? []).map(toWay).filter(Boolean),
    people: (raw.contacts ?? []).map(toPerson).filter(Boolean),
    mainButton: items.length > 0 ? { text: t(raw.mainButton.text), items } : null,
  };
}

// Способ, который кнопка открывает сразу: она одна и это ссылка или телефон, или человек с единственным способом.
// Иначе null — кнопка открывает окошко с выбором.
export function directWay(items) {
  if (items.length !== 1) return null;
  const [item] = items;
  if (item.type !== 'person') return item;

  return item.ways.length === 1 ? item.ways[0] : null;
}

// Все способы связи в кнопке — телефоны: на кнопке значок трубки вместо стрелки.
export function onlyPhones(items) {
  return items.every((item) => (item.type === 'person' ? item.ways : [item]).every((way) => way.type === 'phone'));
}
