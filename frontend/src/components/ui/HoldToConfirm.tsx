import React, { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export interface HoldToConfirmProps {
  label: string;
  confirmedLabel?: string;
  durationMs?: number;
  onConfirm: () => void;
  disabled?: boolean;
}

/**
 * Reusable hold-to-confirm button for destructive or irreversible actions.
 * Supports mouse/touch hold AND keyboard hold (Space or Enter).
 */
export function HoldToConfirm({
  label,
  confirmedLabel = 'Confirmed',
  durationMs = 1200,
  onConfirm,
  disabled = false,
}: HoldToConfirmProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const holdingRef = useRef(false);

  const stop = (reset = true) => {
    holdingRef.current = false;
    startRef.current = null;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (reset) {
      setProgress(0);
    }
  };

  useEffect(() => () => stop(false), []);

  const startHold = () => {
    if (disabled || confirmed || holdingRef.current) return;
    if (reducedMotion) {
      setConfirmed(true);
      setProgress(1);
      onConfirm();
      return;
    }

    holdingRef.current = true;
    startRef.current = performance.now();

    const tick = (now: number) => {
      if (!holdingRef.current || startRef.current === null) return;
      const ratio = Math.min((now - startRef.current) / durationMs, 1);
      setProgress(ratio);
      if (ratio >= 1) {
        stop(false);
        setConfirmed(true);
        onConfirm();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (e.repeat) return;
      e.preventDefault();
      startHold();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!confirmed) stop(true);
    }
  };

  return (
    <button
      type="button"
      className={`cp-hold-btn${confirmed ? ' is-confirmed' : ''}`}
      disabled={disabled}
      aria-label={`${label} (hold to confirm)`}
      onPointerDown={startHold}
      onPointerUp={() => !confirmed && stop(true)}
      onPointerLeave={() => !confirmed && stop(true)}
      onPointerCancel={() => !confirmed && stop(true)}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={() => !confirmed && stop(true)}
    >
      <span
        className="cp-hold-btn__fill"
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden="true"
      />
      <span className="cp-hold-btn__label">
        {confirmed ? confirmedLabel : label}
      </span>
    </button>
  );
}
