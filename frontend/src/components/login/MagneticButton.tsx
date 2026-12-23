import React, { useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface MagneticButtonProps {
  children: React.ReactNode;
  disabled?: boolean;
  strength?: number;
  className?: string;
}

/**
 * Subtle magnetic pull wrapper used ONLY for the primary Google sign-in button.
 * Automatically disabled when reduced motion is preferred or button is busy.
 */
export function MagneticButton({
  children,
  disabled = false,
  strength = 0.16,
  className = '',
}: MagneticButtonProps) {
  const reducedMotion = usePrefersReducedMotion();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  const active = !disabled && !reducedMotion;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || e.pointerType === 'touch') return;
    const node = wrapperRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const rawX = (e.clientX - centerX) * strength;
    const rawY = (e.clientY - centerY) * strength;
    const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
    setOffset({ x: clamp(rawX, 6), y: clamp(rawY, 4) });
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || e.pointerType === 'touch') return;
    setIsHovering(true);
  };

  const handlePointerLeave = () => {
    setIsHovering(false);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <div
      ref={wrapperRef}
      className={`magnetic-wrap ${className}`}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform:
          active && (offset.x !== 0 || offset.y !== 0)
            ? `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)`
            : 'translate3d(0, 0, 0)',
        transition: isHovering
          ? 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {children}
    </div>
  );
}
