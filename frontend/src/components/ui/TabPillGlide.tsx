import React, { useLayoutEffect, useRef, useState } from 'react';

export interface TabItem {
  id: string;
  label: string;
}

export interface TabPillGlideProps {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}

/**
 * Reusable tab bar with a sliding active pill indicator and arrow-key navigation.
 */
export function TabPillGlide({
  tabs,
  activeId,
  onChange,
  ariaLabel = 'Tabs',
}: TabPillGlideProps) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  useLayoutEffect(() => {
    const update = () => {
      const activeEl = tabRefs.current[activeId];
      if (!activeEl) return;
      setPill({
        left: activeEl.offsetLeft - 4,
        width: activeEl.offsetWidth,
      });
    };

    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [activeId, tabs]);

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex = index;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft')
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    else return;

    e.preventDefault();
    const targetTab = tabs[nextIndex];
    if (targetTab) {
      onChange(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  return (
    <div
      className="cp-tabs"
      role="tablist"
      aria-label={ariaLabel}
    >
      <span
        className="cp-tabs__pill"
        aria-hidden="true"
        style={{
          transform: `translateX(${pill.left}px)`,
          width: `${pill.width}px`,
        }}
      />
      {tabs.map((tab, idx) => {
        const selected = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="cp-tabs__btn"
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
