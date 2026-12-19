// Моки публичного API для режима `npm run dev:mock` / `build:mock`: фронт работает без бэкенда.
// Ответы повторяют форматы /api/v1 (backend/README.md) и демо-наполнение DemoContentSeeder.
// Модуль подгружается из client.js динамически и в обычную сборку не попадает.

const WEEKDAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const MONTHS_SHORT = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];
const MONTHS_GENITIVE = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const pad = (n) => String(n).padStart(2, '0');

// Дата через days дней от сегодня, в заданное время.
function fromToday(days, hours = 12, minutes = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00+03:00`;

const dateParts = (date) => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
  mon: MONTHS_SHORT[date.getMonth()],
});

const dayAndMonth = (date) => `${date.getDate()} ${MONTHS_GENITIVE[date.getMonth()]}`;

const ADDRESS = 'Большая Озёрная, 27';

// ===== Контакты и трансляция =====

const church = {
  name: 'Поклонная гора',
  city: 'Санкт-Петербург',
  address: ADDRESS,
  postalAddress: '194214, Санкт-Петербург, ул. Большая Озёрная, д. 27',
  metro: 'Озерки · 7 минут пешком',
  phones: [
    { type: 'phone', text: 'дежурный администратор', value: '+7 (911) 123-43-43', url: 'tel:+79111234343' },
    { type: 'phone', text: 'офис', value: '+7 (812) 000-00-11', url: 'tel:+78120000011' },
  ],
  email: 'baptizo@mail.ru',
  social: [
    { code: 'VK', label: 'ВКонтакте', href: 'https://vk.com/churchpg' },
    { code: 'MAX', label: 'Max', href: 'https://max.ru/' },
    { code: 'TG', label: 'Telegram', href: 'https://t.me/' },
    { code: 'YT', label: 'YouTube', href: 'https://www.youtube.com/' },
  ],
  siteFeedback: { username: '@lab_vibe404', href: 'https://t.me/lab_vibe404' },
  duty: {
    hours: '11:00–18:00',
    shifts: [
      { weekday: 2, dow: 'Вт', name: 'Синичкин Алексей Валерьевич' },
      { weekday: 3, dow: 'Ср', name: 'Синичкин Алексей Валерьевич' },
      { weekday: 3, dow: 'Ср', name: 'Третьяк Антон Иванович' },
      { weekday: 4, dow: 'Чт', name: 'Швецов Павел Борисович' },
      { weekday: 5, dow: 'Пт', name: 'Мищенко Александр Иванович' },
    ],
  },
  calendarFeed: { ics: '#', webcal: '#', google: '#' },
};

const LIVE_LINKS = [
  { url: 'https://www.youtube.com/', platform: 'youtube', name: 'YouTube' },
  { url: 'https://vkvideo.ru/', platform: 'vk', name: 'VK Видео' },
  { url: 'https://rutube.ru/', platform: 'rutube', name: 'Rutube' },
];

// Число площадок можно задать адресом страницы: `?live=1` или `?live=2` — чтобы посмотреть все варианты модалки,
// `?live=0` — эфира нет. signLink (сурдоперевод) бэкенд пока не отдаёт.
function live() {
  const count = new URLSearchParams(window.location.search).get('live');
  const links = count == null ? LIVE_LINKS : LIVE_LINKS.slice(0, Number(count));

  return {
    isLive: links.length > 0,
    links,
    signLink: links.length > 0 ? { url: 'https://www.youtube.com/', platform: 'youtube', name: 'YouTube' } : null,
    text: 'Идёт воскресное богослужение — присоединяйся онлайн',
  };
}

// ===== Песни =====

const CATEGORIES = [
  { id: 1, name: 'Поклонение' },
  { id: 2, name: 'Прославление' },
  { id: 3, name: 'Гимны' },
];

const SONG_TITLES = [
  'Свят, свят, свят', 'Ты верен', 'Хвалите Господа', 'Милость без границ',
  'Ближе к Тебе', 'Вечная любовь', 'Твой свет во мне', 'Я верю',
  'Господь — пастырь мой', 'Славлю Тебя', 'Дух Святой, приди', 'Ты — моя скала',
  'Аллилуйя навсегда', 'В руках Твоих', 'Милосердие Твоё', 'Царь царей',
  'Ты рядом', 'Песнь искупленных', 'Свобода во Христе', 'Твоя благодать',
  'Немеркнущий свет', 'Радость моя', 'Голгофский крест', 'Живая вода',
];

const LYRICS = [
  ['verse', 'Куплет 1', ['[E]Свят, свят, свят Гос[A]подь Вседержи[E]тель,', 'Вся зем[C#m]ля пол[A]на славы Тво[H7]ей.']],
  ['chorus', 'Припев', ['Те[A]бе поём хва[E]лу, Тебе одно[H7]му,', 'Дос[A]тоин Ты при[E]нять честь и [H7]си[E]лу.']],
  ['interlude', 'Проигрыш', ['[A] [E] | [H7] [E] x2']],
  ['verse', 'Куплет 2', ['[E]Пред престолом Тво[A]им прекло[E]няюсь,', 'В серд[C#m]це ти[A]шина и по[H7]кой.']],
  // Заголовок без текста — повтор: на сайте под ним текст припева выше.
  ['chorus', 'Припев x2', []],
];

// Строка ChordPro → части { chord, text }, как отдаёт App\Support\ChordPro.
function chordLine(line) {
  const chunks = line.split(/\[([^\]]+)\]/);
  const parts = chunks[0] === '' ? [] : [{ chord: null, text: chunks[0] }];

  for (let i = 1; i < chunks.length; i += 2) parts.push({ chord: chunks[i], text: chunks[i + 1] });

  return parts;
}

// Как lyrics на бэке: только строки со словами, проигрыш из одних аккордов в них не попадает.
const PLAIN_LINES = LYRICS.filter(([type]) => type !== 'interlude').flatMap(([, , lines]) => lines.map((line) => line.replace(/\[[^\]]+\]/g, '')));

const SECTIONS = LYRICS.map(([type, label, lines]) => ({ type, label, lines: lines.map(chordLine) }));

const songs = SONG_TITLES.map((title, index) => {
  const category = CATEGORIES[index % 3];

  return { id: index + 1, num: 60 + index * 7, title, sub: null, category: category.name, categoryId: category.id, key: 'E', line: PLAIN_LINES[0] };
});

// У первой песни два варианта текста, чтобы был виден переключатель; основной — первым, как на бэке.
const songWithText = (song) => ({
  ...song,
  variants: [
    {
      letter: 'а', label: 'PG music', isDefault: true, key: 'E', capo: 2, tempo: 87, time: '6/8', hasChords: true, sections: SECTIONS,
      composer: 'Джон Дайкс', lyricist: 'Иван Проханов', artist: null,
    },
    ...(song.id === 1 ? [{
      letter: 'б', label: '3 хор', isDefault: false, key: null, capo: null, tempo: null, time: null, composer: null, lyricist: null, artist: null, hasChords: false,
      sections: SECTIONS.slice(0, 2).map((section) => ({ ...section, lines: section.lines.map((parts) => [{ chord: null, text: parts.map((part) => part.text).join('') }]) })),
    }] : []),
  ],
});

// Слова как на бэке: строчные, «ё» как «е», знаки препинания — разделители.
const searchTokens = (text) => text.toLowerCase().replaceAll('ё', 'е').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const hasWords = (text, words) => words.every((word) => searchTokens(text).some((token) => token.startsWith(word)));

// Упрощённо, как на бэке: слова с начала слова в названии или тексте, совпавшие в названии выше;
// строка с совпадением вместо первой; «60б» — песня с этим вариантом. Опечатки мок не прощает.
function searchSongs(term) {
  const query = term.trim().toLowerCase();
  const numbered = query.match(/^(\d+)\s*([а-яё])$/);

  if (numbered) {
    const song = songs.find((item) => String(item.num) === numbered[1]);
    const variant = song && songWithText(song).variants.find((item) => item.letter === numbered[2]);
    return variant ? [{ ...song, line: song.line, variant: variant.letter }] : [];
  }

  const words = [...new Set(searchTokens(query))];
  if (!words.length) return [];

  // У всех песен мока один текст.
  const lyrics = PLAIN_LINES.join(' ');
  const line = PLAIN_LINES.find((text) => words.some((word) => hasWords(text, [word])));
  const inTitle = (song) => Number(hasWords(song.title, words));

  return songs
    .filter((song) => String(song.num).startsWith(query) || hasWords(`${song.title} ${lyrics}`, words))
    .sort((a, b) => inTitle(b) - inTitle(a) || a.num - b.num)
    .map((song) => ({ ...song, line: line ?? song.line }));
}

// ===== События =====

const sermon = {
  id: 1,
  initial: 'АС',
  name: 'Алексей Синичкин',
  role: 'Старший пастор',
  topic: 'Надежда, которая не разочаровывает',
  ref: 'Римлянам 5:1–5',
  intro: 'Разговор о том, почему христианская надежда — это не оптимизм и не самовнушение, а что-то более прочное.',
  verse: '«А надежда не постыжает, потому что любовь Божия излилась в сердца наши Духом Святым, данным нам».',
  verseRef: 'Римлянам 5:5',
  outline: [
    'Оправдание даёт нам мир с Богом',
    'Скорби производят стойкость характера',
    'Характер рождает надежду',
    'Надежда держится не на нас, а на любви Божьей',
  ].map((text, index) => ({ n: index + 1, text })),
  audioUrl: null,
  durationMinutes: 42,
  durationLabel: 'Слушать 42 мин',
};

// ===== Люди и способы связи =====
// Тот же формат, что у links, contacts и mainButton в API (PresentsContactWays на бэке): способ связи
// { type, text, value, url }, человек { type: 'person', id, name, role, ways }. Номера ненастоящие.
const phoneWay = (value, text = null) => ({ type: 'phone', text, value, url: `tel:+${value.replace(/\D/g, '')}` });
const messengerWay = (type, value) => ({
  type, text: null, value, url: `${type === 'telegram' ? 'https://t.me/+' : 'https://wa.me/'}${value.replace(/\D/g, '')}`,
});
const linkWay = (text, url) => (url.includes('t.me/')
  ? { type: 'telegram', text, value: null, url }
  : { type: 'link', text, value: new URL(url).hostname.replace(/^www\./, ''), url });

const PEOPLE = {
  anna: { type: 'person', id: 1, name: 'Анна', role: 'социальное служение', ways: [phoneWay('+7 (921) 000-12-34'), messengerWay('telegram', '+7 (921) 000-12-34')] },
  marina: { type: 'person', id: 2, name: 'Марина', role: 'детское служение', ways: [phoneWay('+7 (911) 000-45-67'), messengerWay('whatsapp', '+7 (911) 000-45-67')] },
  oleg: { type: 'person', id: 3, name: 'Олег', role: null, ways: [phoneWay('+7 (905) 000-78-90'), messengerWay('telegram', '+7 (905) 000-78-90')] },
  alexey: { type: 'person', id: 4, name: 'Пастор Алексей', role: null, ways: [phoneWay('+7 (921) 000-55-11'), phoneWay('+7 (812) 000-00-11', 'офис')] },
};

// links и people — строки ссылок и люди, main — что из них в основной кнопке, mainText — её надпись.
// Что в кнопке, плашками не повторяется; без надписи у кнопки текст ссылки или имя, у нескольких — «Связаться».
function contactBlocks({ links = [], people = [], main = [], mainText = null }) {
  return {
    links: links.filter((link) => !main.includes(link)),
    contacts: people.filter((person) => !main.includes(person)),
    mainButton: main.length > 0
      ? { text: mainText ?? (main.length > 1 ? 'Связаться' : main[0].name ?? main[0].text), items: main }
      : null,
  };
}

// category — направление (тег в ленте и фильтр расписания); бэкенд его пока не отдаёт
// (описано в README фронтенда, раздел «Моки»).
// endsAt — окончание многодневного события; у события на весь день (allDay) — его последний день в 00:00, как на бэке.
function event(id, { title, tag, category, startsAt, minutes, endsAt = null, allDay = false, place, addr = ADDRESS, desc, notice = null, color = null, contacts = {}, main = false, live: hasStream = false, withSermon = false, hymnNums = [] }) {
  const weekday = WEEKDAYS[startsAt.getDay()];
  const time = allDay ? null : `${pad(startsAt.getHours())}:${pad(startsAt.getMinutes())}`;
  // Гимны — песни с буквой выбранного варианта, если он не основной: у песни 60 — «б».
  const hymns = songs.filter((song) => hymnNums.includes(song.num)).map((song) => ({ ...song, variant: song.id === 1 ? 'б' : null }));

  return {
    id,
    title,
    tag,
    notice,
    color,
    category,
    main,
    live: hasStream,
    ...contactBlocks(contacts),
    streamUrl: null,
    startsAt: iso(startsAt),
    endsAt: endsAt ? iso(endsAt) : minutes ? iso(new Date(startsAt.getTime() + minutes * 60_000)) : null,
    allDay,
    ...dateParts(startsAt),
    dow: startsAt.getDay() || 7,
    dowLabel: weekday,
    timeLabel: time,
    when: [weekday, time, place].filter(Boolean).join(' · '),
    place,
    addr,
    desc,
    sermon: withSermon ? sermon : null,
    hymns,
    hymnIds: hymns.map((song) => song.id),
    calendar: { ics: '#', google: '#', outlook: '#' },
  };
}

// Регулярные встречи: [день недели (0 — воскресенье), часы, минуты, длительность в минутах, повтор, событие].
// Длительность null — время окончания не указано (в админке оно необязательное): в ленте видно только начало.
// Повтор: 'week' — каждую неделю, 'twoWeeks' — через неделю, 'month' — в первый такой день месяца.
const REGULAR = [
  [0, 11, 0, null, 'week', {
    title: 'Богослужение',
    tag: 'Воскресенье',
    category: 'Богослужение',
    place: 'Главный зал',
    desc: [
      'Воскресное богослужение — время совместного поклонения, молитвы и слова. Приходите заранее, чтобы найти место и познакомиться с теми, кто рядом.',
      'После служения — чай и общение в фойе. Детская программа проходит параллельно, для малышей открыта комната с 10:45.',
    ],
    main: true,
    live: true,
  }],
  [0, 13, 15, null, 'month', {
    title: 'Причастие',
    tag: 'Воскресенье',
    category: 'Таинство',
    place: 'Главный зал',
    desc: ['Вечеря Господня в первое воскресенье месяца — вспоминаем жертву Христа и благодарим Его вместе.'],
    main: true,
  }],
  [0, 14, 0, 90, 'twoWeeks', {
    title: 'Обед общения',
    tag: 'Общение',
    category: 'Общение',
    place: 'Кафе церкви',
    desc: ['После богослужения остаёмся на простой обед — познакомиться и поговорить без спешки.'],
    notice: 'Запись закрыта',
  }],
  [1, 19, 0, null, 'week', {
    title: 'Хор',
    tag: 'Будни',
    category: 'Общение',
    place: 'Главный зал',
    desc: ['Репетиция церковного хора. Новым голосам рады — прослушивания нет.'],
  }],
  [2, 19, 0, null, 'week', {
    title: 'Разбор Библии',
    tag: 'Будни',
    category: 'Общение',
    place: 'Малый зал',
    desc: ['Читаем книгу Библии главу за главой, задаём вопросы и ищем ответы вместе.'],
  }],
  [3, 19, 0, null, 'week', {
    title: 'Молитвенная встреча',
    tag: 'Будни',
    category: 'Молитва',
    place: 'Малый зал',
    desc: ['Собираемся вместе, чтобы молиться друг за друга, за город и за тех, кто ищет Бога.'],
  }],
  [4, 19, 30, null, 'week', {
    title: 'Малая группа',
    tag: 'Общение',
    category: 'Общение',
    place: 'Каб. 2',
    desc: ['Несколько человек читают Библию, говорят о жизни и молятся друг за друга. Приходить можно без подготовки.'],
  }],
  [5, 19, 30, null, 'week', {
    title: 'Молодёжная встреча',
    tag: 'Молодёжь',
    category: 'Молодёжь',
    place: 'Молодёжный зал',
    desc: ['Игры, обсуждение и время в слове для тех, кому от 14 до 25.'],
    live: true,
  }],
  [6, 11, 0, 120, 'twoWeeks', {
    title: 'Детский клуб',
    tag: 'Дети',
    category: 'Дети',
    place: 'Детская комната',
    desc: ['Истории из Библии, поделки и игры для детей от 5 до 11 лет.'],
    notice: 'Осталось 20 мест',
    contacts: (() => {
      const form = linkWay('Анкета', 'https://forms.example.com/kids-club');
      // Регистрация — анкетой или у Марины: кнопка открывает окошко с выбором.
      return { links: [form, linkWay('Программа занятий', 'https://example.com/kids-club')], people: [PEOPLE.marina], main: [form, PEOPLE.marina], mainText: 'Регистрация' };
    })(),
    main: true,
  }],
  [6, 12, 0, null, 'month', {
    title: 'Крещение',
    tag: 'Суббота',
    category: 'Таинство',
    place: 'Главный зал',
    desc: ['Водное крещение по вере. Если хотите креститься, напишите пастору — перед крещением проходят несколько встреч.'],
    notice: 'Нужна регистрация',
    contacts: { people: [PEOPLE.alexey], main: [PEOPLE.alexey], mainText: 'Записаться' },
    main: true,
  }],
];

// Разовые события: [через сколько дней, часы, минуты, длительность в минутах, событие].
// Концерт — карточка главного события (не богослужения) в карусели на главной. Рождественский вечер — сегодня,
// ближайшим: картинка «внутри хлева» (цвет «Рождество», ChristmasSky) видна сразу на главной и на афише, хвойная
// плашка — в ленте; служение в сочельник — ночное поле с пастухами (цвет «Сочельник»).
const ONE_OFF = [
  [0, 19, 0, 120, {
    title: 'Рождественский вечер',
    tag: 'Праздник',
    category: 'Общение',
    place: 'Главный зал',
    desc: [
      'Рождественские гимны при свечах, сценка о Рождестве от детского служения и короткое слово о том, зачем Бог стал человеком.',
      'После — чай с пирогами в фойе. Приходите всей семьёй и зовите друзей.',
    ],
    color: 'christmas',
    main: true,
    live: true,
  }],
  [5, 18, 0, 90, {
    title: 'Служение в сочельник',
    tag: 'Праздник',
    category: 'Богослужение',
    place: 'Главный зал',
    desc: ['Читаем о рождении Христа по Евангелию от Луки, поём рождественские гимны и молимся вместе.'],
    color: 'christmas-eve',
    live: true,
  }],
  [2, 18, 0, 120, {
    title: 'Концерт хора',
    tag: 'Праздник',
    category: 'Общение',
    place: 'Главный зал',
    desc: [
      'Вечер музыки и свидетельств: хор и оркестр церкви исполняют гимны и песни прославления.',
      'Приходите с друзьями и родными — после концерта чай в фойе.',
    ],
    notice: 'Вход свободный',
    main: true,
  }],
];

// Многодневные события: [первый день от сегодня, последний день, начало и окончание [часы, минуты]
// или null — на весь день, событие]. Неделя молитвы уже идёт: видна в расписании сегодня и с пометкой «идёт сейчас» на главной.
const MULTI_DAY = [
  [-2, 2, null, {
    title: 'Неделя молитвы',
    tag: 'Молитва',
    category: 'Молитва',
    place: 'Малый зал',
    desc: [
      'Каждый день недели зал открыт для молитвы: приходите в любое время, когда вам удобно.',
      'Список молитвенных нужд церкви лежит у входа.',
    ],
  }],
  [9, 11, [[19, 0], [15, 0]], {
    title: 'Выезд молодёжи',
    tag: 'Молодёжь',
    category: 'Молодёжь',
    place: 'База отдыха «Лосево»',
    addr: 'Лосево, Ленинградская область',
    desc: [
      'Три дня за городом: разборы Библии, игры, песни у костра и много общения.',
      'Отправление в пятницу вечером от церкви, возвращение в воскресенье днём.',
    ],
    notice: 'Нужна регистрация',
    main: true,
  }],
];

// Расписание от трёх недель назад до шести недель вперёд, чтобы листать месяцы.
// Проповедь и гимны — у ближайшего воскресного богослужения.
function buildEvents() {
  const list = [];

  for (let days = -21; days <= 42; days += 1) {
    const date = fromToday(days, 0);

    for (const [weekday, hours, minutes, duration, repeat, props] of REGULAR) {
      if (date.getDay() !== weekday) continue;
      if (repeat === 'twoWeeks' && Math.floor((days + 21) / 7) % 2 === 1) continue;
      if (repeat === 'month' && date.getDate() > 7) continue;

      const startsAt = fromToday(days, hours, minutes);
      const nextSunday = props.title === 'Богослужение' && days > 0 && days <= 7;

      list.push({
        ...props,
        startsAt,
        minutes: duration,
        withSermon: nextSunday,
        hymnNums: nextSunday ? [60, 88, 214] : [],
      });
    }
  }

  for (const [days, hours, minutes, duration, props] of ONE_OFF) {
    list.push({ ...props, startsAt: fromToday(days, hours, minutes), minutes: duration, withSermon: false, hymnNums: [] });
  }

  for (const [first, last, time, props] of MULTI_DAY) {
    const [[startH, startM], [endH, endM]] = time ?? [[0, 0], [0, 0]];
    list.push({ ...props, startsAt: fromToday(first, startH, startM), endsAt: fromToday(last, endH, endM), allDay: !time, withSermon: false, hymnNums: [] });
  }

  return list
    .sort((a, b) => a.startsAt - b.startsAt)
    .map((props, index) => event(index + 1, props));
}

const events = buildEvents();

// В списке расписания проповедь и гимны не загружаются — как в EventController::index.
const eventSummary = ({ sermon: _sermon, hymns: _hymns, hymnIds: _hymnIds, ...rest }) => rest;

// GET /events: from и to — даты «2026-10-01», без from — с сегодняшнего дня, limit — до 50 по умолчанию.
// Многодневное событие, начавшееся раньше from, попадает, пока не закончилось, — как в EventController::index.
function eventsBetween(params) {
  const from = params.get('from') ?? iso(fromToday(0, 0)).slice(0, 10);
  const to = params.get('to') ?? '9999-12-31';

  return events
    .filter((item) => (item.endsAt ?? item.startsAt).slice(0, 10) >= from && item.startsAt.slice(0, 10) <= to)
    .slice(0, Number(params.get('limit')) || 50)
    .map(eventSummary);
}

// ===== Объявления =====
// Тот же формат, что у /api/v1/announcements (AnnouncementResource на бэке).
// publishedAt — когда опубликовано (для сортировки, на сайте не показывается);
// eventDate — конкретный день события «YYYY-MM-DD» или null, если дня нет; eventDateEnd — последний день,
// если событие на несколько дней; deadline — срок «до» у объявления без дня события.
// details — строки с иконками: { type: 'when' | 'where', text }. links, contacts и mainButton — ссылки и телефоны,
// люди и основная кнопка (contactBlocks выше): кнопка — крупная внизу сторис на телефоне, на десктопе — белой пилюлей.
// Без основной кнопки внизу только «Поделиться».
// weekly — регулярное «каждую неделю»: { dow: 1–7 (пн–вс), time }; event — связанное событие из расписания
// в том же виде, что в /events (здесь — ближайшее с таким названием).

const isoDay = (date) => iso(date).slice(0, 10);

// Ближайшее событие расписания с таким названием, начиная с сегодня.
function nextEvent(title) {
  const today = isoDay(fromToday(0, 0));
  const found = events.find((item) => item.title === title && item.startsAt.slice(0, 10) >= today);

  return found ? eventSummary(found) : null;
}

function announcement(id, daysAgo, title, body, { important = false, isMain = false, eventIn = null, eventDays = 1, deadlineIn = null, weekly = null, event = null, when = null, where = null, contacts = {} } = {}) {
  return {
    id,
    title,
    body,
    important,
    isMain,
    publishedAt: iso(fromToday(-daysAgo)),
    eventDate: eventIn === null ? null : isoDay(fromToday(eventIn)),
    eventDateEnd: eventIn === null || eventDays < 2 ? null : isoDay(fromToday(eventIn + eventDays - 1)),
    deadline: deadlineIn === null ? null : isoDay(fromToday(deadlineIn)),
    weekly,
    event: event ? nextEvent(event) : null,
    details: [
      ...(when ? [{ type: 'when', text: when }] : []),
      ...(where ? [{ type: 'where', text: where }] : []),
    ],
    ...contactBlocks(contacts),
  };
}

// По дате, новые сверху — как будет отдавать бэкенд.
const announcements = [
  announcement(1, 0, 'Сбор продуктов для нуждающихся', 'Приносите крупы, консервы и средства гигиены. Всё передадим семьям нашего района.', {
    deadlineIn: 9, when: 'После служений', where: 'Фойе, стол у входа', contacts: { people: [PEOPLE.anna], main: [PEOPLE.anna] },
  }),
  announcement(2, 2, 'Запись в детский лагерь', 'Открыта запись на летнюю смену для детей 7–12 лет. Мест: 30.', {
    important: true,
    isMain: true,
    eventIn: 20,
    eventDays: 7,
    where: 'База «Сосновый бор», Ленобласть',
    contacts: (() => {
      const form = linkWay('Анкета для записи', 'https://forms.yandex.ru/');
      return { links: [linkWay('Что взять с собой', 'https://pg.church/'), form], people: [PEOPLE.marina], main: [form, PEOPLE.marina], mainText: 'Записаться' };
    })(),
  }),
  announcement(3, 4, 'Нужны волонтёры на кухню', 'Ищем помощников готовить обеды после воскресного служения. Можно на одно воскресенье в месяц.', {
    important: true, contacts: { links: [linkWay('Написать в Telegram', 'https://t.me/')], people: [PEOPLE.oleg], main: [PEOPLE.oleg] },
  }),
  announcement(4, 6, 'Изучение Библии для молодёжи', 'Каждую пятницу разбираем Евангелие от Марка. Приходите с друзьями.', {
    event: 'Молодёжная встреча', contacts: { links: [linkWay('Чат молодёжи в Telegram', 'https://t.me/')] },
  }),
  announcement(5, 9, 'Членское собрание после богослужения', 'В воскресенье после богослужения — членское собрание церкви в главном зале.\nПросим членов церкви остаться.', {
    important: true, event: 'Богослужение', when: 'После служения',
  }),
  announcement(6, 14, 'Генеральная уборка зала', 'Наводим порядок перед зимой: моем окна, разбираем склад, чистим стулья. Перчатки выдадим.', {
    eventIn: (6 - new Date().getDay() + 7) % 7 || 7, when: 'С 10:00', where: 'Главный зал', contacts: { links: [linkWay('Записаться', 'https://forms.yandex.ru/')] },
  }),
  announcement(7, 16, 'Подготовка к крещению', 'Если вы хотите принять крещение, приходите на подготовительные встречи. Всего четыре встречи.', {
    eventIn: 12, when: 'После служения', where: 'Малый зал', contacts: { people: [PEOPLE.alexey], main: [PEOPLE.alexey] },
  }),
  announcement(8, 18, 'Молитвенное служение по средам', 'Собираемся вместе молиться о церкви, городе и друг о друге.', {
    weekly: { dow: 3, time: '19:30' }, where: 'Малый зал',
  }),
  announcement(9, 20, 'Сбор тёплых вещей', 'Принимаем куртки, шапки и обувь в хорошем состоянии. Передадим в приют «Ночлежка».', {
    deadlineIn: 14, when: 'До и после служений', where: 'Фойе', contacts: { people: [PEOPLE.anna] },
  }),
  announcement(10, 25, 'Семейный пикник', 'Едем всей церковью на природу: игры для детей, обед на костре. Возьмите плед и хорошее настроение.', {
    important: true, eventIn: 5, when: 'С 12:00', where: 'Парк Сосновка', contacts: { links: [linkWay('Записаться', 'https://forms.yandex.ru/')] },
  }),
  announcement(11, 30, 'Женская конференция «Свет»', 'Два дня общения, поклонения и семинаров для сестёр. Регистрация обязательна.', {
    eventIn: 26, eventDays: 2, where: 'Главный зал', contacts: (() => {
      const form = linkWay('Регистрация', 'https://forms.yandex.ru/');
      return { links: [form, phoneWay('+7 (911) 000-45-67', 'Запись по телефону')], people: [PEOPLE.marina], main: [form] };
    })(),
  }),
];

// ===== Новости и блог =====

const TAGS = {
  Вера: { label: 'Вера', color: '#ffffff', text: '#0d0d0d' },
  Новичкам: { label: 'Новичкам', color: 'var(--c-main)', text: '#0d0d0d' },
  Вопросы: { label: 'Вопросы', color: '#ffffff', text: '#0d0d0d' },
  Церковь: { label: 'Церковь', color: 'var(--c-third)', text: '#ffffff' },
  Семья: { label: 'Семья', color: '#ffffff', text: '#0d0d0d' },
  Отношения: { label: 'Отношения', color: 'var(--c-second)', text: '#ffffff' },
};

const posts = [
  ['news', 3, 'Как прошёл выезд молодёжи на природу', 'Молодёжка выбралась на выходные за город: разговоры у костра, игры и время в слове.', ['Вера', 'Новичкам']],
  ['news', 8, 'Запустили курс для тех, кто только начинает', 'Шестинедельный курс об основах веры для новых прихожан и всех, кто хочет разобраться.', ['Вопросы', 'Церковь']],
  ['news', 16, 'Детский праздник ко Дню защиты детей', 'Игры, мастер-классы и много смеха — детский двор церкви устроил праздник для всех семей.', ['Семья', 'Отношения']],
  ['blog', 5, 'Как читать Библию, если только начал', null, ['Вера', 'Новичкам']],
  ['blog', 12, 'Зачем вообще нужна церковь', null, ['Вопросы', 'Церковь']],
  ['blog', 20, 'О прощении — простыми словами', null, ['Семья', 'Отношения']],
].map(([type, daysAgo, title, excerpt, tags], index) => {
  const date = fromToday(-daysAgo);

  return { id: index + 1, type, title, excerpt, image: null, publishedAt: iso(date), date: dayAndMonth(date), tags: tags.map((name) => TAGS[name]) };
});

// ===== Пожертвования =====

// Заглушка вместо QR-кода: настоящий строит бэкенд по ГОСТ Р 56042-2014.
const QR_PLACEHOLDER = `data:image/svg+xml;base64,${btoa(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29"><rect width="29" height="29" fill="#fff"/>'
  + '<path d="M2 2h7v7H2zM20 2h7v7h-7zM2 20h7v7H2z" fill="none" stroke="#0d0d0d" stroke-width="2"/>'
  + '<path d="M4 4h3v3H4zM22 4h3v3h-3zM4 22h3v3H4zM12 3h2v2h-2zM15 6h2v2h-2zM12 10h5v2h-5zM11 14h2v4h-2zM15 15h4v2h-4zM20 12h2v2h-2zM23 14h3v2h-3zM14 20h2v5h-2zM18 19h2v2h-2zM21 22h5v2h-5zM18 24h2v2h-2zM3 12h4v2H3zM6 15h2v3H6z" fill="#0d0d0d"/></svg>',
)}`;

const donation = {
  accounts: [{
    id: 1,
    title: 'Пожертвование на уставную деятельность',
    fields: [
      { key: 'recipient', label: 'Получатель', value: 'Местная религиозная организация Санкт-Петербургская Церковь евангельских христиан-баптистов' },
      { key: 'inn', label: 'ИНН', value: '7802038805' },
      { key: 'kpp', label: 'КПП', value: '780201001' },
      { key: 'bank', label: 'Банк', value: 'СЕВЕРО-ЗАПАДНЫЙ БАНК ПАО СБЕРБАНК' },
      { key: 'account', label: 'Расчётный счёт', value: '40703810555000000365' },
      { key: 'correspondentAccount', label: 'Корреспондентский счёт', value: '30101810500000000653' },
      { key: 'bic', label: 'БИК', value: '044030653' },
    ],
    paymentPurpose: 'Пожертвование на уставную деятельность',
    qrCode: QR_PLACEHOLDER,
  }],
};

// ===== Маршруты =====

const findById = (list, id) => list.find((item) => item.id === Number(id));

const ROUTES = [
  [/^\/church$/, () => church],
  [/^\/live$/, live],
  [/^\/announcements$/, () => announcements],
  [/^\/push$/, () => ({ publicKey: MOCK_PUSH_KEY })],
  [/^\/donation$/, () => donation],
  [/^\/events$/, eventsBetween],
  [/^\/events\/(\d+)$/, (_params, id) => findById(events, id)],
  [/^\/events\/(\d+)\/sermon$/, (_params, id) => findById(events, id)?.sermon],
  [/^\/songs$/, (params) => (params.get('q') ? searchSongs(params.get('q')) : songs)],
  [/^\/songs\/(\d+)$/, (_params, id) => {
    const song = findById(songs, id);
    return song && songWithText(song);
  }],
  [/^\/song-categories$/, () => CATEGORIES],
  [/^\/posts$/, (params) => posts.filter((post) => !params.get('type') || post.type === params.get('type'))],
  [/^\/posts\/(\d+)$/, (_params, id) => {
    const post = findById(posts, id);
    return post && { ...post, body: post.excerpt };
  }],
];

// Открытый ключ VAPID для мока: браузер подпишется по-настоящему, но уведомлений никто не пришлёт.
const MOCK_PUSH_KEY = 'BKYuiof_Zs8aNyCLbB8w35rLJRtD5aVxqcaVcHRk87d-cYIwXBwPM1qiruK9PMrHynlPA-_NIKfop-Z_yIPRlm8';

// Ответ мока на запись (подписка на уведомления): сервер только запоминал бы темы.
export async function mockSend(method, path, body) {
  await new Promise((resolve) => { setTimeout(resolve, 250); });

  if (path === '/push/subscriptions') {
    return { status: 200, data: method === 'DELETE' ? null : { topics: body.topics } };
  }
  return { status: 404 };
}

// Ответ мока по пути API: { status, data }. Небольшая задержка — чтобы были видны состояния загрузки.
export async function mockGet(path) {
  const [pathname, query = ''] = path.split('?');
  const params = new URLSearchParams(query);

  await new Promise((resolve) => { setTimeout(resolve, 250); });

  for (const [pattern, handler] of ROUTES) {
    const match = pathname.match(pattern);
    if (!match) continue;

    const data = handler(params, ...match.slice(1));
    return data == null ? { status: 404 } : { status: 200, data: structuredClone(data) };
  }

  return { status: 404 };
}
