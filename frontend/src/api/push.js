import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiSend } from './client.js';
import { getLang } from '../i18n.js';

// Push-уведомления (Web Push): браузер подписывается у своего push-сервиса ключом сайта (GET /push),
// подписка и выбранные темы уходят на бэкенд (POST /push/subscriptions), показывает уведомления public/sw.js.

// Темы, как их понимает бэкенд (App\Enums\PushTopic).
export const PUSH_TOPICS = ['live', 'announcements', 'events'];

const TOPICS_KEY = 'push:topics';
const SYNCED_KEY = 'push:synced';
// Раз в неделю подписка заново отправляется на сервер: браузер мог сменить адрес, а сервер — удалить старый.
const RESYNC_MS = 7 * 24 * 3600 * 1000;

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Приватный режим или переполнение — темы просто не запомнятся.
  }
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

// Что умеет браузер: 'ok'; 'ios-home' — iPhone, где push работает только у сайта на экране «Домой»; 'unsupported'.
function pushSupport() {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'ok';
  return isIos() && !isStandalone() ? 'ios-home' : 'unsupported';
}

function keyBytes(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

function sameKey(buffer, bytes) {
  const current = buffer ? new Uint8Array(buffer) : null;
  return current?.length === bytes.length && current.every((byte, i) => byte === bytes[i]);
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

async function sendSubscription(subscription, topics) {
  await apiSend('POST', '/push/subscriptions', { ...subscription.toJSON(), lang: getLang(), topics });
  writeStorage(TOPICS_KEY, topics);
  writeStorage(SYNCED_KEY, Date.now());
}

// Регистрирует service worker при загрузке сайта и раз в неделю обновляет подписку на сервере.
export function registerPushWorker() {
  if (pushSupport() !== 'ok') return;

  navigator.serviceWorker.register('/sw.js').then(async () => {
    const topics = readStorage(TOPICS_KEY);
    if (!Array.isArray(topics) || Date.now() - (readStorage(SYNCED_KEY) ?? 0) < RESYNC_MS) return;

    const subscription = await currentSubscription();
    if (subscription && Notification.permission === 'granted') await sendSubscription(subscription, topics);
  }).catch(() => {});
}

// Состояние подписки этого браузера и действия с ней.
// status: 'loading' | 'unsupported' | 'ios-home' | 'denied' | 'off' | 'on'; topics — выбранные темы (у 'on').
// error: null | 'denied' (запретили в окне браузера) | 'unavailable' (на сервере не настроено) | 'failed'.
export function usePush() {
  const [state, setState] = useState(() => {
    const support = pushSupport();
    return { status: support === 'ok' ? 'loading' : support, topics: PUSH_TOPICS };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (pushSupport() !== 'ok') return undefined;

    currentSubscription().then((subscription) => {
      if (cancelled) return;
      const saved = readStorage(TOPICS_KEY);
      const topics = Array.isArray(saved) && saved.length ? saved : PUSH_TOPICS;

      if (Notification.permission === 'denied') setState({ status: 'denied', topics });
      else setState({ status: subscription && Notification.permission === 'granted' ? 'on' : 'off', topics });
    }).catch(() => !cancelled && setState({ status: 'off', topics: PUSH_TOPICS }));

    return () => { cancelled = true; };
  }, []);

  // Включить уведомления или сменить темы. Разрешение спрашивается первым делом: браузеры
  // показывают окно только сразу после нажатия на кнопку.
  const enable = useCallback(async (topics) => {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setError('denied');
        if (permission === 'denied') setState((s) => ({ ...s, status: 'denied' }));
        return;
      }

      const { publicKey } = await apiGet('/push');
      if (!publicKey) {
        setError('unavailable');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const serverKey = keyBytes(publicKey);
      let subscription = await registration.pushManager.getSubscription();

      // Подписка со старым ключом сайта больше не работает — подписываемся заново.
      if (subscription && !sameKey(subscription.options.applicationServerKey, serverKey)) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey });

      await sendSubscription(subscription, topics);
      setState({ status: 'on', topics });
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }, []);

  // Отключить уведомления: сервер забывает подписку, браузер отписывается у push-сервиса.
  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await apiSend('DELETE', '/push/subscriptions', { endpoint: subscription.endpoint });
        await subscription.unsubscribe();
      }
      writeStorage(TOPICS_KEY, null);
      writeStorage(SYNCED_KEY, null);
      setState({ status: 'off', topics: PUSH_TOPICS });
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }, []);

  return { ...state, busy, error, enable, disable };
}
