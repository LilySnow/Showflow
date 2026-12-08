// Output and stage windows pass keys on to the operator window, so a
// presentation clicker keeps working when one of them has focus.
import { useEffect } from 'react';
import type { RemoteKey } from '../../shared/types';
import { api } from '../api';

export function keyAction(e: KeyboardEvent): RemoteKey | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  switch (e.key) {
    case 'ArrowRight':
    case 'ArrowDown':
    case 'PageDown':
    case ' ':
      return 'next';
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'PageUp':
      return 'prev';
    case 'b':
    case 'B':
    case '.': // many clickers send "." for black screen
      return 'black';
    case 'c':
    case 'C':
    case 'F2':
      return 'clearText';
    case 'F3':
      return 'clearBackground';
    case 'F1':
    case 'Escape':
      return 'clearAll';
    default:
      return null;
  }
}

export function useRemoteKeys(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const action = keyAction(e);
      if (!action) return;
      e.preventDefault();
      api().keys.send(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
