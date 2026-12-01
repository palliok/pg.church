// Ссылки на Яндекс Карты.
// Церковь открываем карточкой организации: на телефоне она сразу открывается в приложении
// с названием, фото и маршрутом. Поиск по голому адресу показывает безымянную точку.
export const CHURCH_MAP_URL = 'https://yandex.ru/maps/org/54522682685/';

// Карта для встраивания с меткой самой организации (oid — как в CHURCH_MAP_URL): на метке название церкви,
// а «Открыть в Яндекс Картах» открывает её карточку. Метка из Конструктора карт была безымянной.
// Без ol=biz: с ним поверх карты сразу открывается большая карточка организации и закрывает её.
// pt — заметная метка-булавка над значком церкви (цвет виджет не меняет, она всегда синяя).
// Центр чуть севернее церкви, чтобы метка с подписью стояла посередине карты.
export const CHURCH_MAP_EMBED_URL = 'https://yandex.ru/map-widget/v1/?ll=30.313463%2C60.03352&z=16&oid=54522682685&pt=30.31348%2C60.03331%2Cpm2lbl';

// «Большая Озёрная, 27» и «большая озерная 27» — один адрес.
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');

// Ссылка на место события: адрес церкви — карточка церкви, другой адрес — поиск с городом,
// чтобы Яндекс не искал улицу с таким названием в другом месте.
export function placeMapUrl(addr, church) {
  if (!addr) return null;
  if (church?.address && norm(addr) === norm(church.address)) return CHURCH_MAP_URL;
  const city = church?.city && !norm(addr).includes(norm(church.city)) ? `${church.city}, ` : '';
  return `https://yandex.ru/maps/?text=${encodeURIComponent(city + addr)}`;
}

// Метро «Озерки · 7 минут пешком» по частям: станция, число минут и остаток подписи.
// Если подпись другого вида — станцией считается она вся.
export function metroParts(metro) {
  const [station, walk] = metro.split(' · ');
  const match = walk?.match(/^(\d+)\s+(.+)$/);

  return { station, minutes: match?.[1] ?? null, rest: match ? match[2] : walk ?? null };
}
