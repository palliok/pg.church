import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n.js';
import { apiGet } from './client.js';
import { useApi } from './useApi.js';

const lineText = (parts) => parts.map((part) => part.text).join('');

function toSummary(raw) {
  const category = t(raw.category);
  const sub = t(raw.sub);

  return {
    ...raw,
    title: t(raw.title),
    category,
    // «Поклонение · тональность E»: готовый перевод из словаря или сборка из частей.
    sub: sub !== raw.sub ? sub : [category, raw.key ? `${t('тональность')} ${raw.key}` : null].filter(Boolean).join(' · '),
  };
}

// Переводы текстов песен в словаре записаны целыми строфами. Переведённая
// строфа показывается без аккордов: они расставлены по слогам русского текста.
function toSection(section) {
  const text = section.lines.map(lineText).join('\n');
  const translated = t(text);

  return {
    ...section,
    label: t(section.label),
    lines: translated !== text ? translated.split('\n').map((line) => [{ chord: null, text: line }]) : section.lines,
  };
}

function toVariant(raw) {
  const sections = raw.sections.map(toSection);

  return {
    ...raw,
    label: t(raw.label),
    sections,
    hasChords: sections.some((section) => section.lines.some((parts) => parts.some((part) => part.chord))),
  };
}

// Песня с вариантами текста; основной — первым.
function toSong(raw) {
  return { ...toSummary(raw), variants: raw.variants.map(toVariant) };
}

// Весь сборник без текстов, по номерам.
export function useSongs() {
  const { data, ...status } = useApi('/songs');
  const songs = useMemo(() => (data ?? []).map(toSummary), [data]);

  return { songs, ...status };
}

// Ответы поиска, пока открыта вкладка: стёр букву или вернулся из песни — список сразу, без запроса.
// Хранится обещание, чтобы одинаковые запросы не уходили дважды; неудачный ответ забывается — «Повторить» спросит снова.
const searchCache = new Map();
const searchAnswers = new Map();
const SEARCH_CACHE_SIZE = 100;

function searchSongs(term) {
  if (!searchCache.has(term)) {
    const request = apiGet(`/songs?q=${encodeURIComponent(term)}`).then((data) => {
      const songs = data.map(toSummary);
      searchAnswers.set(term, songs);
      return songs;
    });
    request.catch(() => {
      if (searchCache.get(term) === request) searchCache.delete(term);
    });
    searchCache.set(term, request);
    if (searchCache.size > SEARCH_CACHE_SIZE) {
      const oldest = searchCache.keys().next().value;
      searchCache.delete(oldest);
      searchAnswers.delete(oldest);
    }
  }

  return searchCache.get(term);
}

// Поиск по названию, номеру и строке текста. Отдаёт последний полученный ответ { term, songs } — даже если он
// на прежний запрос: пока ответ на новый в пути, список не пустеет на каждую букву. Ответ на более ранний
// запрос, пришедший позже, новый не заменяет. error и errorTerm — последний запрос не удался.
export function useSongSearch(term) {
  const [answer, setAnswer] = useState(() => ({ term, songs: searchAnswers.get(term) ?? null, error: null, errorTerm: null }));
  const [attempt, setAttempt] = useState(0);
  const asked = useRef(0);
  const shown = useRef(0);

  useEffect(() => {
    if (!term) return;
    const order = ++asked.current;
    const show = (update) => {
      if (order < shown.current) return;
      shown.current = order;
      setAnswer(update);
    };

    searchSongs(term).then(
      (songs) => show({ term, songs, error: null, errorTerm: null }),
      (error) => show((prev) => ({ ...prev, error, errorTerm: term })),
    );
  }, [term, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Готовый ответ из кэша — сразу, не дожидаясь эффекта.
  const cached = term ? searchAnswers.get(term) : undefined;

  return { ...(cached ? { term, songs: cached, error: null, errorTerm: null } : answer), retry };
}

// Песня с текстом и аккордами; id === null — ничего не загружать.
export function useSong(id) {
  const { data, ...status } = useApi(id === null ? null : `/songs/${encodeURIComponent(id)}`);
  const song = useMemo(() => (data ? toSong(data) : null), [data]);

  return { song, ...status };
}
