import { useCallback, useState } from 'react';
import { ContactSheet } from './ContactWays.jsx';

// Окошко контактов для страницы: open(title, items) показывает, sheet — вставить в разметку,
// isOpen — чтобы сторис под ним стояли на паузе.
export default function useContactSheet() {
  const [state, setState] = useState(null);
  const close = useCallback(() => setState(null), []);
  const open = useCallback((title, items) => setState({ title, items }), []);
  const sheet = state ? <ContactSheet title={state.title} items={state.items} onClose={close} /> : null;

  return { sheet, open, isOpen: state !== null };
}
