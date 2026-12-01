import { useCallback, useState } from 'react';

import NotifyModal, { BellIcon } from './NotifyModal.jsx';

// Колокольчик в шапке десктопа: открывает шторку «Уведомления». На телефоне тот же пункт — в меню-бургере.
export default function NotifyButton() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button type="button" className="notify-bell" aria-label="Уведомления" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <BellIcon />
      </button>
      {open && <NotifyModal onClose={close} />}
    </>
  );
}
