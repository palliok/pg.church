import { t } from '../i18n.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSong, useSongs, useSongSearch } from '../api/songs.js';
import LoadStatus from '../components/LoadStatus.jsx';
import { SongCardSkeleton, SongListSkeleton } from '../components/Skeletons.jsx';
import SongCard from '../components/SongCard.jsx';
import { CloseIcon, SearchIcon } from '../components/Icons.jsx';
import usePageTitle from '../components/usePageTitle.js';
import './Songs.css';

// Значение, которое не менялось delay миллисекунд: чтобы не слать запрос на каждую букву.
function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

// Слова запроса так же, как на бэке (Text::searchWords): строчные, «ё» как «е», знаки препинания — разделители.
function searchWords(text) {
  return [...new Set(text.toLowerCase().replaceAll('ё', 'е').split(/[^\p{L}\p{N}]+/u).filter(Boolean))];
}

// Все слова запроса есть в тексте — с начала какого-нибудь слова, как ищет бэк.
function hasWords(text, words) {
  const tokens = searchWords(text);
  return words.every((word) => tokens.some((token) => token.startsWith(word)));
}

// Текст, как его хранит бэк для поиска (Text::searchable): слова строчными через пробел, «ё» как «е».
function searchable(text) {
  return text.toLowerCase().replaceAll('ё', 'е').split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
}

// Место песни в выдаче, как на бэке (Song::search): название совпало целиком, начинается с запроса,
// содержит все слова; дальше — слова подряд в строке текста, остальные. Внутри — по номеру.
function searchRank(song, words) {
  const phrase = words.join(' ');
  if (hasWords(song.title, words)) {
    const title = searchable(song.title);
    if (title === phrase) return 0;
    return title.startsWith(phrase) ? 1 : 2;
  }
  return ` ${searchable(song.line ?? '')}`.includes(` ${phrase}`) ? 3 : 4;
}

// Ответ на соседний запрос — тот же с буквами больше или меньше — годится, пока ответ на этот в пути.
function isRelated(answered, term) {
  const a = answered.toLowerCase();
  const b = term.toLowerCase();
  return a.startsWith(b) || b.startsWith(a);
}

// Текст с подсвеченными словами запроса: с начала слова, без учёта регистра, «е» и «ё» — одно.
// Найденное с опечаткой не подсвечивается.
function highlight(text, words) {
  if (!text || !words.length) return text;

  // В словах только буквы и цифры (searchWords), экранировать нечего; длинные — первыми.
  const pattern = [...words].sort((a, b) => b.length - a.length).map((word) => word.replaceAll('е', '[её]')).join('|');
  const parts = [];
  let from = 0;

  for (const match of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})`, 'giu'))) {
    if (match.index > from) parts.push(text.slice(from, match.index));
    parts.push(<mark key={match.index} className="sb-hl">{match[0]}</mark>);
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push(text.slice(from));

  return parts;
}

// Буква для заголовка в режиме «А—Я»: первая буква названия, Ё — вместе с Е.
function firstLetter(title) {
  const letter = title.match(/[\p{L}\d]/u)?.[0]?.toUpperCase() ?? '#';
  return letter === 'Ё' ? 'Е' : letter;
}

// Где был список, когда открыли песню: поиск, сортировка и прокрутка. Вернувшись к сборнику
// (кнопкой «Назад» или «← К сборнику»), попадаешь на то же место, а не к первой песне.
// Хранится в sessionStorage — пока открыта вкладка; недоступное хранилище просто ничего не помнит.
// Место нужно только на один возврат: прочитав, стираем, и следующий заход в сборник — с начала, по алфавиту.
const SAVED_KEY = 'songs:list';

function loadSaved() {
  try {
    return JSON.parse(sessionStorage.getItem(SAVED_KEY)) ?? {};
  } catch {
    return {};
  }
}

function forgetSaved() {
  try {
    sessionStorage.removeItem(SAVED_KEY);
  } catch {
    // Нечего стирать.
  }
}

function save(state) {
  try {
    sessionStorage.setItem(SAVED_KEY, JSON.stringify({ ...state, y: window.scrollY }));
  } catch {
    // Без хранилища возврат будет к началу списка.
  }
}

// Буква, к которой сейчас прокручен список: последняя, чья первая песня уже дошла до низа закреплённой шапки.
function currentLetter(list, top) {
  let current = null;
  for (const heading of list.querySelectorAll('[data-letter]')) {
    const first = heading.nextElementSibling;
    if (!first || first.getBoundingClientRect().top > top + heading.offsetHeight + 1) break;
    current = heading.dataset.letter;
  }
  return current;
}

// Полоска букв над списком «А—Я»: тап прокручивает к букве, текущая подсвечена и видна в полоске.
function LetterBar({ letters, active, onJump }) {
  const ref = useRef(null);

  // Текущую букву держим в видимой части полоски — прокручиваем только саму полоску, не страницу.
  useEffect(() => {
    const strip = ref.current;
    const button = strip?.querySelector('.is-active');
    if (!button) return;
    const left = button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2;
    strip.scrollTo({ left, behavior: 'smooth' });
  }, [active]);

  return (
    <nav ref={ref} className="sb-abc hide-scrollbar" aria-label={t('Алфавитный указатель')}>
      {letters.map((letter) => (
        <button key={letter} type="button" className={letter === active ? 'is-active' : undefined}
          aria-current={letter === active || undefined} onClick={() => onJump(letter)}>
          {letter}
        </button>
      ))}
    </nav>
  );
}

// На десктопе рядом со списком карточка песни: клик по строке открывает песню в ней, а не на отдельной странице.
const DESKTOP = '(min-width: 861px)';

// Строка списка: номер, название, строка текста и тональность; совпадения с поиском подсвечены.
// variant — буква варианта, где нашлась строка: песня откроется сразу на нём.
function SongRow({ song, line, variant, words, isNum, active, onPick, onOpen }) {
  const pick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!window.matchMedia(DESKTOP).matches) {
      onOpen();
      return;
    }
    e.preventDefault();
    onPick({ id: song.id, variant });
  };

  return (
    <Link to={`/songs/${song.id}${variant ? `?v=${encodeURIComponent(variant)}` : ''}`} className={`sb-row${active ? ' is-active' : ''}`} onClick={pick} aria-current={active || undefined}>
      <span className="sb-num">{isNum ? highlight(String(song.num), words) : song.num}{variant && <small>{variant}</small>}</span>
      <span className="sb-text">
        <span className="sb-title">{isNum ? song.title : highlight(song.title, words)}</span>
        {line && <span className="sb-line">{isNum ? line : highlight(line, words)}</span>}
      </span>
      {song.key && <span className="sb-key">{song.key}</span>}
    </Link>
  );
}

export default function Songs() {
  usePageTitle(t('Сборник песен'));
  const [saved] = useState(loadSaved);
  const [q, setQ] = useState(saved.q ?? '');
  // По умолчанию — по алфавиту: песню чаще ищут по названию, чем по номеру.
  const [sort, setSort] = useState(saved.sort ?? 'alpha');
  // Прокрутка, к которой вернуться, когда список снова построится; один раз.
  const restoreY = useRef(saved.y ?? null);
  // Песня, выбранная в списке для карточки на десктопе, и её вариант: { id, variant }; новый поиск выбор сбрасывает.
  const [picked, setPicked] = useState(null);
  // В эффекте, а не при чтении: в StrictMode начальное значение считается дважды.
  useEffect(forgetSaved, []);

  const { songs, loading, error, retry } = useSongs();
  const term = q.trim();
  // Одни цифры — это номер: ищем по его началу прямо в списке, без запроса.
  const isNum = /^\d+$/.test(term);
  const searchedTerm = useDebounced(isNum ? '' : term, 250);
  const search = useSongSearch(searchedTerm);
  const byWords = Boolean(term) && !isNum;
  // Ответ сервера на этот запрос или, пока он в пути, на соседний (stale): тот же запрос с буквами больше или меньше.
  const answered = byWords && search.songs !== null && search.term === term;
  const stale = byWords && !answered && search.songs !== null && isRelated(search.term, term) ? search.songs : null;
  const serverSongs = answered ? search.songs : stale;
  // Запрос не удался — показываем то, что нашлось без сервера, и предлагаем повторить.
  const searchFailed = byWords && !answered && search.errorTerm === term;

  // Строки с совпадением от сервера (и буква варианта, где оно нашлось): по ним видно, почему песня нашлась.
  const foundLines = useMemo(
    () => new Map((serverSongs ?? []).map((s) => [s.id, { line: s.line, variant: s.variant ?? null }])),
    [serverSongs],
  );

  const words = useMemo(() => searchWords(term), [term]);

  const matched = useMemo(() => {
    if (!term) return songs;
    if (isNum) return songs.filter((s) => String(s.num).startsWith(term));

    // Ответ сервера — в его порядке, самые подходящие выше.
    if (answered) return search.songs;

    // Пока ответа нет — только то, что точно подходит: слова есть в названии или в известной строке текста
    // (первой или найденной прошлым запросом). Порядок — как у сервера: с его ответом строки лишь добавятся.
    const known = new Map(songs.map((s) => [s.id, s]));
    for (const s of stale ?? []) known.set(s.id, s);
    return [...known.values()]
      .filter((s) => hasWords(`${s.title} ${s.line ?? ''}`, words))
      .map((s) => ({ song: s, rank: searchRank(s, words) }))
      .sort((a, b) => a.rank - b.rank || (a.song.num ?? 0) - (b.song.num ?? 0))
      .map(({ song }) => song);
  }, [songs, search.songs, answered, stale, term, words, isNum]);

  // Список группами: по номеру — одна группа без буквы, по алфавиту — группа на каждую букву.
  // У каждой буквы своя группа, чтобы её заголовок при прокрутке выталкивался следующим, а не ложился под него.
  // Результаты поиска — одной группой, самые подходящие выше: по алфавиту нужное название уезжало бы в середину.
  const groups = useMemo(() => {
    if (term || sort === 'num') return [{ letter: null, songs: matched }];

    const result = [];
    [...matched].sort((a, b) => a.title.localeCompare(b.title, 'ru')).forEach((song) => {
      const letter = firstLetter(song.title);
      if (result.at(-1)?.letter !== letter) result.push({ letter, songs: [] });
      result.at(-1).songs.push(song);
    });

    return result;
  }, [matched, sort, term]);

  // Буквы для полоски — только в полном списке по алфавиту: в результатах поиска она лишняя.
  const letters = useMemo(() => (sort === 'alpha' && !term ? groups.map((group) => group.letter) : []), [groups, sort, term]);

  const barRef = useRef(null);
  const listRef = useRef(null);
  // Высота закреплённой шапки (поиск и полоска букв): под неё встают заголовки-буквы и прыжок к букве.
  const [barHeight, setBarHeight] = useState(null);
  const [activeLetter, setActiveLetter] = useState(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    const observer = new ResizeObserver(() => setBarHeight(bar.offsetHeight));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  // Шапка закреплена вверху экрана — помечаем классом: тогда у неё прямые углы, иначе в скруглениях видны строки под ней.
  useEffect(() => {
    const bar = barRef.current;
    const onScroll = () => bar.classList.toggle('is-stuck', bar.getBoundingClientRect().top <= 0);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Текущая буква следит за прокруткой; раз в кадр, чтобы не пересчитывать на каждое событие.
  useEffect(() => {
    if (!letters.length) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      setActiveLetter(currentLetter(listRef.current, barRef.current.getBoundingClientRect().bottom) ?? letters[0]);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [letters]);

  // Прыжок к букве: её первая песня встаёт сразу под шапкой (уже закреплённой) и заголовком-буквой.
  const jump = (letter) => {
    const heading = listRef.current?.querySelector(`[data-letter="${CSS.escape(letter)}"]`);
    const first = heading?.nextElementSibling;
    if (!first) return;
    const top = first.getBoundingClientRect().top + window.scrollY - barRef.current.offsetHeight - heading.offsetHeight;
    window.scrollTo({ top: Math.ceil(top), behavior: 'instant' });
    setActiveLetter(letter);
  };

  const exact = songs.find((s) => String(s.num) === term);
  // Без поиска в карточке — первая песня списка, при поиске — самая подходящая.
  const first = term ? matched[0] : groups[0]?.songs[0];
  const preview = matched.find((s) => s.id === picked?.id) || exact || first || songs[0];
  // Вариант в превью: выбранный в карточке или тот, где нашлась строка.
  const previewVariant = picked && picked.id === preview?.id ? picked.variant : foundLines.get(preview?.id)?.variant ?? null;
  const { song: previewSong } = useSong(preview?.id ?? null);

  // Пока грузится следующая песня, карточка показывает предыдущую, а не пропадает.
  const [shown, setShown] = useState(null);
  if (previewSong && previewSong !== shown) setShown(previewSong);

  // Список готов, когда сборник загружен и, если ищем словами, пришёл ответ сервера.
  const ready = songs.length > 0 && (!term || isNum || answered);
  // Ответа ещё нет: пустой список значит не «ничего не нашлось», а «ищем в текстах».
  const waiting = byWords && !answered && !searchFailed;
  useEffect(() => {
    if (!ready || restoreY.current == null) return;
    const y = restoreY.current;
    restoreY.current = null;
    // После кадра: при смене страницы общий макет сначала прокручивает её наверх.
    requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
  }, [ready]);

  // Уходя на страницу песни, запоминаем место в списке.
  const remember = () => save({ q, sort });

  const inputRef = useRef(null);

  // Новый поиск сбрасывает выбранную песню, очистка строки — нет: выбранная остаётся в карточке.
  // Результаты — с начала: если список был прокручен под закреплённый поиск, поднимаемся к его началу.
  const changeQuery = (value) => {
    setQ(value);
    if (value.trim()) setPicked(null);
    const top = barRef.current.parentElement.getBoundingClientRect().top + window.scrollY;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
  };

  // После очистки можно сразу печатать новый запрос: фокус остаётся в поле, клавиатура телефона не прячется.
  const clear = () => {
    changeQuery('');
    inputRef.current?.focus();
  };

  // «Найти» на клавиатуре телефона прячет её: результаты уже на экране.
  const submit = (e) => {
    e.preventDefault();
    inputRef.current?.blur();
  };

  return (
    <div className="page-enter container page-bg" style={{ '--title-chars': t('Сборник песен').length, '--sb-bar-h': barHeight ? `${barHeight}px` : undefined }}>
      <h1 className="page-title page-title--bg">Сборник песен</h1>

      <div className="songs-layout">
        {/* Поиск и список — один и тот же блок для телефона и десктопа:
            поиск закрепляется при прокрутке, рядом — сортировка. На десктопе справа — превью песни. */}
        <div>
          <div className="sb-bar" ref={barRef}>
            <form role="search" className="sb-bar-row" onSubmit={submit}>
              <label className="sb-search">
                <span className="sb-search-icon"><SearchIcon size={22} /></span>
                <input ref={inputRef} value={q} onChange={(e) => changeQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && q && clear()}
                  placeholder={t('Название, строка или номер')} enterKeyHint="search" autoComplete="off" />
                {q && (
                  <button type="button" className="sb-clear" onClick={clear} aria-label={t('Очистить')}>
                    <CloseIcon size={18} />
                  </button>
                )}
              </label>
              {/* При поиске порядок свой — самые подходящие выше, сортировка вернётся вместе со всем сборником. */}
              <button
                type="button"
                className={`sb-sort${sort === 'num' ? ' is-num' : ''}`}
                onClick={() => setSort(sort === 'num' ? 'alpha' : 'num')}
                disabled={Boolean(term)}
                aria-label={t('Сортировка')}
              >
                {sort === 'num' ? '1—9' : t('А—Я')}
              </button>
            </form>
            {letters.length > 1 && <LetterBar letters={letters} active={activeLetter} onJump={jump} />}
          </div>

          <div className="sb-list" ref={listRef}>
            {groups.map((group) => (
              <section key={group.letter ?? 'all'}>
                {group.letter && (
                  <div className="sb-letter" data-letter={group.letter}>
                    <span>{group.letter}</span>
                  </div>
                )}
                {group.songs.map((song) => (
                  <SongRow key={song.id} song={song} line={foundLines.get(song.id)?.line ?? song.line}
                    variant={foundLines.get(song.id)?.variant} words={words} isNum={isNum}
                    active={song.id === preview?.id} onPick={setPicked} onOpen={remember} />
                ))}
              </section>
            ))}
            {/* Пока сборник грузится — серые строки; не загрузился — сообщение с «Повторить». */}
            {loading && !error && songs.length === 0 && matched.length === 0 && <SongListSkeleton />}
            {error && <LoadStatus error={error} onRetry={retry} />}
            {!error && searchFailed && <LoadStatus error={search.error} onRetry={search.retry} />}
            {!loading && !error && waiting && matched.length === 0 && <LoadStatus />}
            {!loading && !error && !waiting && !searchFailed && matched.length === 0 && (
              <div className="sb-empty">
                <span className="sb-empty-title">Ничего не нашлось</span>
                <span>Попробуйте номер песни или слово из первой строки.</span>
              </div>
            )}
          </div>
        </div>

        <div className="desktop-only sb-preview">
          {!shown && !error && <SongCardSkeleton />}
          {shown && (
            <SongCard
              song={shown}
              variant={shown.id === preview?.id ? previewVariant : null}
              onVariant={(variant) => setPicked({ id: shown.id, variant })}
              nav={<Link to={`/songs/${shown.id}${shown.id === preview?.id && previewVariant ? `?v=${encodeURIComponent(previewVariant)}` : ''}`}
                className="song-card-back" onClick={remember}>Открыть песню ↗</Link>}
            />
          )}
        </div>
      </div>
    </div>
  );
}
