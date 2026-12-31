import React, { useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export interface VelocityTiltProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

/**
 * Reusable velocity-based tilt wrapper meant for draggable cards only.
 */
export function VelocityTilt({
  children,
  className = '',
  maxTiltDeg = 7,
}: VelocityTiltProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [transform, setTransform] = useState('translate3d(0,0,0) rotate(0deg)');
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    setDragging(true);
    startXRef.current = e.clientX;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || reducedMotion) return;
    const now = performance.now();
    const dt = Math.max(now - lastTimeRef.current, 1);
    const vx = (e.clientX - lastXRef.current) / dt; // px/ms
    const dx = e.clientX - startXRef.current;

    const tilt = Math.max(-maxTiltDeg, Math.min(maxTiltDeg, vx * 10));
    setTransform(
      `translate3d(${dx.toFixed(1)}px, 0, 0) rotate(${tilt.toFixed(2)}deg)`,
    );

    lastXRef.current = e.clientX;
    lastTimeRef.current = now;
  };

  const handlePointerUp = () => {
    setDragging(false);
    setTransform('translate3d(0,0,0) rotate(0deg)');
  };

  return (
    <div
      className={`cp-velocity-card ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        transform,
        transition: dragging
          ? 'none'
          : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {children}
    </div>
  );
}
