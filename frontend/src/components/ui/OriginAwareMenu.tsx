import React, { useEffect, useRef, useState } from 'react';

export interface MenuItem {
  id: string;
  label: string;
  onSelect: () => void;
}

export interface OriginAwareMenuProps {
  trigger: React.ReactNode;
  items: MenuItem[];
  align?: 'left' | 'right';
  ariaLabel?: string;
}

/**
 * Reusable profile/action menu that opens outward from its trigger corner
 * using CSS transform-origin. Closes on Escape or outside click.
 */
export function OriginAwareMenu({
  trigger,
  items,
  align = 'right',
  ariaLabel = 'Menu',
}: OriginAwareMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="cp-menu">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        className="outline-btn"
        onClick={() => setOpen((prev) => !prev)}
      >
        {trigger}
      </button>

      <div
        role="menu"
        aria-hidden={!open}
        className={`cp-menu__panel cp-menu__panel--${align}`}
        style={{
          opacity: open ? 1 : 0,
          transform: open ? 'scale(1)' : 'scale(0.92)',
          pointerEvents: open ? 'auto' : 'none',
        }}
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            tabIndex={open ? 0 : -1}
            className="cp-menu__item"
            onClick={() => {
              setOpen(false);
              item.onSelect();
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
