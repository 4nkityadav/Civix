import indiaMap from '@svg-maps/india';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface MapLocation {
  id: string;
  name: string;
  path: string;
}

interface CityMarker {
  name: string;
  stateId: string;
  x: number;
  y: number;
  pilot?: boolean;
}

// Approximate SVG coordinates aligned to @svg-maps/india (viewBox: 0 0 612 696).
const CITY_MARKERS: CityMarker[] = [
  { name: 'Ludhiana', stateId: 'pb', x: 186, y: 162, pilot: true },
  { name: 'Delhi', stateId: 'dl', x: 205, y: 213 },
  { name: 'Jaipur', stateId: 'rj', x: 171, y: 249 },
  { name: 'Ahmedabad', stateId: 'gj', x: 112, y: 344 },
  { name: 'Mumbai', stateId: 'mh', x: 128, y: 444 },
  { name: 'Hyderabad', stateId: 'tg', x: 234, y: 472 },
  { name: 'Bengaluru', stateId: 'ka', x: 206, y: 556 },
  { name: 'Chennai', stateId: 'tn', x: 259, y: 558 },
  { name: 'Kolkata', stateId: 'wb', x: 401, y: 363 },
  { name: 'Guwahati', stateId: 'as', x: 500, y: 263 },
];

const VIEWBOX_W = 612;
const VIEWBOX_H = 696;
const LIGHT_RADIUS = 165;

// Tasteful muted atlas shades assigned uniquely across states on hover/select.
const STATE_SHADES: Array<{ fill: string; stroke: string }> = [
  { fill: '#FDE68A', stroke: '#B45309' }, // amber
  { fill: '#BBF7D0', stroke: '#15803D' }, // sage green
  { fill: '#BFDBFE', stroke: '#1D4ED8' }, // civic blue
  { fill: '#FED7AA', stroke: '#C2410C' }, // terracotta
  { fill: '#99F6E4', stroke: '#0F766E' }, // teal
  { fill: '#C7D2FE', stroke: '#3730A3' }, // slate indigo
  { fill: '#FECDD3', stroke: '#BE123C' }, // clay rose
  { fill: '#E9D5FF', stroke: '#6B21A8' }, // muted plum
  { fill: '#D9F99D', stroke: '#4D7C0F' }, // olive leaf
  { fill: '#BAE6FD', stroke: '#0369A1' }, // azure
];

function getStateShade(stateId: string, index: number) {
  let hash = index;
  for (let i = 0; i < stateId.length; i += 1) {
    hash = (hash * 31 + stateId.charCodeAt(i)) >>> 0;
  }
  return STATE_SHADES[hash % STATE_SHADES.length]!;
}

/**
 * Interactive dark-theme map of India. Moving the cursor near or over the map
 * smoothly illuminates borders, land texture, nearby states, and key city pins.
 */
export function IndiaCivicMap() {
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const maskCircleRef = useRef<SVGCircleElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const statePathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const stateGlowRefs = useRef<Record<string, SVGPathElement | null>>({});
  const markerHaloRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const centersRef = useRef<Record<string, { x: number; y: number }>>({});

  const pointerTargetRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 186,
    y: 162, // start softly near Ludhiana pilot marker
    active: false,
  });
  const currentPosRef = useRef<{ x: number; y: number; strength: number }>({
    x: 186,
    y: 162,
    strength: 0.42,
  });

  const [activeState, setActiveState] = useState<{
    id: string;
    name: string;
    fill: string;
    stroke: string;
  } | null>(null);

  const locations = useMemo<MapLocation[]>(() => indiaMap.locations, []);

  const stateShadeMap = useMemo(() => {
    const map: Record<string, { fill: string; stroke: string }> = {};
    locations.forEach((loc, idx) => {
      map[loc.id] = getStateShade(loc.id, idx);
    });
    return map;
  }, [locations]);

  // Measure state bounding box centers once so proximity illumination is exact.
  useEffect(() => {
    const centers: Record<string, { x: number; y: number }> = {};
    for (const loc of locations) {
      const el = statePathRefs.current[loc.id];
      if (!el) continue;
      try {
        const box = el.getBBox();
        centers[loc.id] = {
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
        };
      } catch {
        // Ignore if element is temporarily detached
      }
    }
    centersRef.current = centers;
  }, [locations]);

  // Smooth cursor-following illumination loop via requestAnimationFrame.
  useEffect(() => {
    const applyFrame = (x: number, y: number, strength: number) => {
      if (maskCircleRef.current) {
        maskCircleRef.current.setAttribute('cx', x.toFixed(1));
        maskCircleRef.current.setAttribute('cy', y.toFixed(1));
        maskCircleRef.current.setAttribute(
          'r',
          (LIGHT_RADIUS * (0.55 + strength * 0.65)).toFixed(1),
        );
        maskCircleRef.current.setAttribute(
          'opacity',
          (0.3 + strength * 0.7).toFixed(3),
        );
      }

      if (ringRef.current) {
        ringRef.current.setAttribute('cx', x.toFixed(1));
        ringRef.current.setAttribute('cy', y.toFixed(1));
        ringRef.current.setAttribute('opacity', (strength * 0.28).toFixed(3));
      }

      const centers = centersRef.current;
      for (const loc of locations) {
        const glowEl = stateGlowRefs.current[loc.id];
        const center = centers[loc.id];
        if (!glowEl || !center) continue;
        const dist = Math.hypot(x - center.x, y - center.y);
        const proximity = Math.max(0, 1 - dist / 155);
        const lit = proximity * proximity * strength;
        glowEl.style.opacity = lit.toFixed(3);
      }

      for (const marker of CITY_MARKERS) {
        const halo = markerHaloRefs.current[marker.name];
        if (!halo) continue;
        const dist = Math.hypot(x - marker.x, y - marker.y);
        const near = Math.max(0, 1 - dist / 135) * strength;
        halo.setAttribute('r', (7 + near * 11).toFixed(1));
        halo.setAttribute(
          'opacity',
          (marker.pilot ? 0.35 + near * 0.55 : near * 0.75).toFixed(3),
        );
      }
    };

    if (reducedMotion) {
      applyFrame(186, 162, 0.55);
      return;
    }

    let rafId = 0;

    const tick = (now: number) => {
      const target = pointerTargetRef.current;
      const cur = currentPosRef.current;

      // When cursor is away, gently drift near Ludhiana/central India so map feels alive.
      const desiredX = target.active
        ? target.x
        : 225 + Math.sin(now * 0.00055) * 65;
      const desiredY = target.active
        ? target.y
        : 280 + Math.cos(now * 0.00042) * 85;
      const desiredStrength = target.active ? 1 : 0.44;

      const ease = target.active ? 0.16 : 0.04;
      cur.x += (desiredX - cur.x) * ease;
      cur.y += (desiredY - cur.y) * ease;
      cur.strength += (desiredStrength - cur.strength) * 0.09;

      applyFrame(cur.x, cur.y, cur.strength);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [locations, reducedMotion]);

  const updatePointerFromClient = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const scale = Math.min(rect.width / VIEWBOX_W, rect.height / VIEWBOX_H);
    const renderedW = VIEWBOX_W * scale;
    const renderedH = VIEWBOX_H * scale;
    const offsetX = rect.left + (rect.width - renderedW) / 2;
    const offsetY = rect.top + (rect.height - renderedH) / 2;

    const x = (clientX - offsetX) / scale;
    const y = (clientY - offsetY) / scale;

    pointerTargetRef.current.x = x;
    pointerTargetRef.current.y = y;
    pointerTargetRef.current.active = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updatePointerFromClient(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current.active = false;
    setActiveState(null);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (touch) updatePointerFromClient(touch.clientX, touch.clientY);
  };

  return (
    <section
      ref={containerRef}
      className="map-panel"
      aria-label="Interactive map of India"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onTouchMove={handleTouchMove}
      onTouchEnd={handlePointerLeave}
    >
      <div className="map-panel__dots" aria-hidden="true" />

      <div className="map-panel__svg-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
          className="india-map-svg"
          role="img"
          aria-label="Map of India that lights up as you move your cursor near it"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {/* Soft radial cursor spotlight mask */}
            <radialGradient
              id="cp-map-spotlight-grad"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="78%" stopColor="#FFFFFF" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>

            <mask id="cp-map-light-mask">
              <rect
                x="0"
                y="0"
                width={VIEWBOX_W}
                height={VIEWBOX_H}
                fill="#000"
              />
              <circle
                ref={maskCircleRef}
                cx="186"
                cy="162"
                r={LIGHT_RADIUS}
                fill="url(#cp-map-spotlight-grad)"
                opacity="0.45"
              />
            </mask>

            {/* Fine cartographic dot pattern shown where the map highlights */}
            <pattern
              id="cp-map-grid-dots"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="2"
                cy="2"
                r="1.05"
                fill="#1B4B82"
                fillOpacity="0.28"
              />
            </pattern>
          </defs>

          {/* 0. Darker outer country silhouette boundary */}
          <g className="india-map__outline" pointerEvents="none">
            {locations.map((loc) => (
              <path
                key={`outline-${loc.id}`}
                d={loc.path}
                fill="#1e293b"
                stroke="#1e293b"
                strokeWidth="3.4"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* 1. Base atlas outline of India with darker internal state borders */}
          <g className="india-map__base">
            {locations.map((loc) => {
              const shade = stateShadeMap[loc.id]!;
              const isHovered = activeState?.id === loc.id;
              return (
                <path
                  key={`base-${loc.id}`}
                  ref={(el) => {
                    statePathRefs.current[loc.id] = el;
                  }}
                  d={loc.path}
                  className="india-state-base"
                  style={
                    isHovered
                      ? { fill: shade.fill, stroke: shade.stroke, strokeWidth: 1.8 }
                      : undefined
                  }
                  onPointerEnter={() =>
                    setActiveState({
                      id: loc.id,
                      name: loc.name,
                      fill: shade.fill,
                      stroke: shade.stroke,
                    })
                  }
                  onClick={() =>
                    setActiveState({
                      id: loc.id,
                      name: loc.name,
                      fill: shade.fill,
                      stroke: shade.stroke,
                    })
                  }
                />
              );
            })}
          </g>

          {/* 2. Per-state proximity highlight layer */}
          <g className="india-map__proximity" pointerEvents="none">
            {locations.map((loc) => {
              const isHovered = activeState?.id === loc.id;
              return (
                <path
                  key={`glow-${loc.id}`}
                  ref={(el) => {
                    stateGlowRefs.current[loc.id] = el;
                  }}
                  d={loc.path}
                  className="india-state-proximity"
                  style={{ opacity: 0, display: isHovered ? 'none' : undefined }}
                />
              );
            })}
          </g>

          {/* 3. Cursor-masked civic-blue highlight outline + dot texture */}
          <g mask="url(#cp-map-light-mask)" pointerEvents="none">
            {locations.map((loc) => {
              const isHovered = activeState?.id === loc.id;
              const shade = stateShadeMap[loc.id]!;
              return (
                <path
                  key={`lit-${loc.id}`}
                  d={loc.path}
                  fill="url(#cp-map-grid-dots)"
                  stroke={isHovered ? shade.stroke : '#334155'}
                  strokeWidth={isHovered ? '2' : '1.4'}
                  strokeLinejoin="round"
                />
              );
            })}
          </g>

          {/* Subtle drafting reticle following cursor */}
          <circle
            ref={ringRef}
            cx="186"
            cy="162"
            r="46"
            fill="none"
            stroke="#1B4B82"
            strokeWidth="0.9"
            strokeDasharray="3 5"
            opacity="0"
            pointerEvents="none"
          />

          {/* 4. Major city markers */}
          <g className="india-map__markers" pointerEvents="none">
            {CITY_MARKERS.map((marker) => (
              <g key={marker.name}>
                <circle
                  ref={(el) => {
                    markerHaloRefs.current[marker.name] = el;
                  }}
                  cx={marker.x}
                  cy={marker.y}
                  r={marker.pilot ? 11 : 7}
                  fill={marker.pilot ? '#D97706' : '#1B4B82'}
                  opacity={marker.pilot ? 0.22 : 0}
                />
                <circle
                  cx={marker.x}
                  cy={marker.y}
                  r={marker.pilot ? 4.3 : 2.9}
                  fill={marker.pilot ? '#D97706' : '#1B4B82'}
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                />
              </g>
            ))}
          </g>
        </svg>
      </div>

      {/* Quiet editorial caption bar at the bottom of the map half */}
      <div className="map-panel__footer">
        <div className="map-caption">
          <span
            className="map-caption__dot"
            aria-hidden="true"
            style={
              activeState ? { backgroundColor: activeState.stroke } : undefined
            }
          />
          <span>
            {activeState ? activeState.name : 'Move cursor to light up India'}
          </span>
        </div>
        <span className="map-caption__meta">
          Initial pilot · Ludhiana, Punjab
        </span>
      </div>
    </section>
  );
}
