import { useCallback, useEffect, useState } from 'react';

// Установка сайта на экран «Домой» — Android: Chrome и браузеры на его основе. Когда сайт можно установить,
// браузер присылает beforeinstallprompt. Событие сохраняем, а окно установки показываем по кнопке в меню.
// На iPhone такого события нет: там сайт добавляют вручную, шаги — в шторке «Уведомления».

let deferred = null;
const listeners = new Set();
const changed = () => listeners.forEach((fn) => fn());

// Слушать с самого запуска: браузер присылает событие один раз за загрузку, часто ещё до отрисовки меню.
export function listenInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Без этого Chrome сам покажет плашку внизу экрана — поверх нижней панели.
    event.preventDefault();
    deferred = event;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    changed();
  });
}

// Можно ли сейчас установить сайт и действие «Установить».
export function useInstallPrompt() {
  const [available, setAvailable] = useState(() => deferred != null);

  useEffect(() => {
    const update = () => setAvailable(deferred != null);
    listeners.add(update);
    update();
    return () => listeners.delete(update);
  }, []);

  // Событие годится на один показ окна. Отказались — браузер пришлёт новое при следующем заходе.
  const install = useCallback(async () => {
    const event = deferred;
    if (!event) return;
    deferred = null;
    changed();
    try {
      await event.prompt();
    } catch {
      // Окно уже показывали или браузер передумал — кнопка просто пропадёт до следующего события.
    }
  }, []);

  return { available, install };
}
