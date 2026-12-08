// The right-click menu and the confirm dialog that modules (and the core) use.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ConfirmOptions, MenuItem } from './module';

export interface MenuState {
  x: number;
  y: number;
  items: (MenuItem | null)[];
}

export function ContextMenu({ menu, onClose }: { menu: MenuState; onClose(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: menu.x, y: menu.y });

  // keep the menu inside the window
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      x: Math.min(menu.x, window.innerWidth - r.width - 6),
      y: Math.min(menu.y, window.innerHeight - r.height - 6),
    });
  }, [menu]);

  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e.type === 'mousedown' && ref.current?.contains(e.target as Node)) return;
      onClose();
    };
    window.addEventListener('mousedown', close, true);
    window.addEventListener('keydown', close, true);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('mousedown', close, true);
      window.removeEventListener('keydown', close, true);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="context-menu" style={{ left: pos.x, top: pos.y }} role="menu" onContextMenu={(e) => e.preventDefault()}>
      {menu.items.map((item, i) =>
        item ? (
          <button
            key={i}
            role="menuitem"
            className={item.danger ? 'danger-text' : ''}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onClick();
            }}
          >
            {item.label}
          </button>
        ) : (
          <div key={i} className="context-sep" />
        ),
      )}
    </div>
  );
}

export function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer(ok: boolean): void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onAnswer(false);
      if (e.key === 'Enter') onAnswer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAnswer]);
  return (
    <div className="modal-backdrop confirm-backdrop" onMouseDown={() => onAnswer(false)}>
      <div className="modal confirm" onMouseDown={(e) => e.stopPropagation()} role="alertdialog">
        <h2>{options.title}</h2>
        {options.message && <p>{options.message}</p>}
        <div className="confirm-buttons">
          <button onClick={() => onAnswer(false)}>Cancel</button>
          <button autoFocus className={options.danger ? 'danger' : 'primary'} onClick={() => onAnswer(true)}>
            {options.confirmLabel ?? 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}
