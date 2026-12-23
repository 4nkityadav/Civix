import React, { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface MascotCarStageProps {
  googleButtonHovered: boolean;
  googleButtonRef: React.RefObject<HTMLButtonElement>;
  children: React.ReactNode;
}

interface EyeSpec {
  id: string;
  cx: number;
  cy: number;
  pupilRadius: number;
  maxOffset: number;
}

const EYES: EyeSpec[] = [
  // Teal (round, left)
  { id: 'teal-l', cx: 106, cy: 96, pupilRadius: 5.8, maxOffset: 5.8 },
  { id: 'teal-r', cx: 136, cy: 96, pupilRadius: 5.8, maxOffset: 5.8 },
  // Coral (tall cone, centre)
  { id: 'coral-l', cx: 193, cy: 90, pupilRadius: 6.4, maxOffset: 6.4 },
  { id: 'coral-r', cx: 227, cy: 90, pupilRadius: 6.4, maxOffset: 6.4 },
  // Plum (square, right)
  { id: 'plum-l', cx: 281, cy: 100, pupilRadius: 5.6, maxOffset: 5.4 },
  { id: 'plum-r', cx: 311, cy: 100, pupilRadius: 5.6, maxOffset: 5.4 },
];

const VIEWBOX_W = 420;
const VIEWBOX_H = 208;

/**
 * Symmetrical SVG illustration of three original mascots (round teal,
 * tall cone coral, square plum) riding in a rounded open marigold car.
 * The login card inside `children` is real HTML, with six SVG hands
 * overlapping its top border so all three appear to hold it together.
 */
export function MascotCarStage({
  googleButtonHovered,
  googleButtonRef,
  children,
}: MascotCarStageProps) {
  const reducedMotion = usePrefersReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const pupilRefs = useRef<Record<string, SVGGElement | null>>({});

  // Store animation state in refs so requestAnimationFrame runs at 60fps
  // without causing React re-renders.
  const pointerRef = useRef<{ x: number; y: number; lastActive: number }>({
    x: 0,
    y: 0,
    lastActive: 0,
  });
  const hoverRef = useRef(googleButtonHovered);
  const reducedRef = useRef(reducedMotion);
  const currentOffsetsRef = useRef<Array<{ x: number; y: number }>>(
    EYES.map(() => ({ x: 0, y: 0 })),
  );

  // Staggered natural blinks for each mascot
  const [blinking, setBlinking] = useState({
    teal: false,
    coral: false,
    plum: false,
  });

  useEffect(() => {
    hoverRef.current = googleButtonHovered;
  }, [googleButtonHovered]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  // Occasional staggered blinking
  useEffect(() => {
    if (reducedMotion) return;

    const timers: number[] = [];
    const scheduleBlink = (key: 'teal' | 'coral' | 'plum', initialDelay: number) => {
      const trigger = () => {
        setBlinking((prev) => ({ ...prev, [key]: true }));
        const closeId = window.setTimeout(() => {
          setBlinking((prev) => ({ ...prev, [key]: false }));
        }, 150);
        timers.push(closeId);

        const nextDelay = 3000 + Math.random() * 2800;
        const nextId = window.setTimeout(trigger, nextDelay);
        timers.push(nextId);
      };

      const startId = window.setTimeout(trigger, initialDelay);
      timers.push(startId);
    };

    scheduleBlink('teal', 2100);
    scheduleBlink('coral', 3600);
    scheduleBlink('plum', 4800);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [reducedMotion]);

  // Pointer & touch tracking + idle glance loop via requestAnimationFrame
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updatePointer = (x: number, y: number) => {
      pointerRef.current.x = x;
      pointerRef.current.y = y;
      pointerRef.current.lastActive = performance.now();
    };

    const onMouseMove = (e: MouseEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) updatePointer(touch.clientX, touch.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) updatePointer(touch.clientX, touch.clientY);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });

    let rafId = 0;

    const applyPupilTransforms = () => {
      EYES.forEach((eye, idx) => {
        const g = pupilRefs.current[eye.id];
        const pos = currentOffsetsRef.current[idx];
        if (g && pos) {
          g.setAttribute(
            'transform',
            `translate(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)})`,
          );
        }
      });
    };

    if (reducedRef.current) {
      currentOffsetsRef.current.forEach((pos) => {
        pos.x = 0;
        pos.y = 0;
      });
      applyPupilTransforms();
      return () => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchstart', onTouchStart);
      };
    }

    // Gentle idle glance waypoints for touch devices / idle screens
    const idleWaypoints = [
      { x: 0, y: 0.7 }, // toward the card
      { x: -0.65, y: -0.1 }, // left
      { x: 0.65, y: -0.1 }, // right
      { x: 0, y: 0.25 }, // straight ahead
      { x: 0.35, y: 0.75 }, // button area
    ];

    const step = (now: number) => {
      const svg = svgRef.current;
      if (svg) {
        const rect = svg.getBoundingClientRect();
        const scaleX = rect.width / VIEWBOX_W || 1;
        const scaleY = rect.height / VIEWBOX_H || 1;

        const isHoveringBtn = hoverRef.current && googleButtonRef.current;
        const idleMs = now - pointerRef.current.lastActive;
        const isIdle = pointerRef.current.lastActive === 0 || idleMs > 2600;

        let targetClientX = pointerRef.current.x;
        let targetClientY = pointerRef.current.y;

        if (isHoveringBtn && googleButtonRef.current) {
          const btnRect = googleButtonRef.current.getBoundingClientRect();
          targetClientX = btnRect.left + btnRect.width / 2;
          targetClientY = btnRect.top + btnRect.height / 2;
        } else if (isIdle) {
          const index = Math.floor(now / 2200) % idleWaypoints.length;
          const wp = idleWaypoints[index] ?? { x: 0, y: 0.4 };
          targetClientX = rect.left + rect.width * (0.5 + wp.x * 0.42);
          targetClientY = rect.top + rect.height * (0.65 + wp.y * 0.5);
        }

        EYES.forEach((eye, idx) => {
          const eyeScreenX = rect.left + eye.cx * scaleX;
          const eyeScreenY = rect.top + eye.cy * scaleY;
          const dx = targetClientX - eyeScreenX;
          const dy = targetClientY - eyeScreenY;
          const distance = Math.hypot(dx, dy);

          let tx = 0;
          let ty = 0;
          if (distance > 0.5) {
            const reach = Math.min(distance / 115, 1) * eye.maxOffset;
            tx = (dx / distance) * reach;
            ty = (dy / distance) * reach;
          }

          // Strict safety clamp inside the eye sclera circle
          const clampedDist = Math.hypot(tx, ty);
          if (clampedDist > eye.maxOffset) {
            tx = (tx / clampedDist) * eye.maxOffset;
            ty = (ty / clampedDist) * eye.maxOffset;
          }

          const cur = currentOffsetsRef.current[idx];
          if (cur) {
            const ease = isHoveringBtn ? 0.2 : 0.14;
            cur.x += (tx - cur.x) * ease;
            cur.y += (ty - cur.y) * ease;
          }
        });

        applyPupilTransforms();
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchstart', onTouchStart);
    };
  }, [googleButtonRef, reducedMotion]);

  return (
    <div className="mascot-stage">
      {/* Upper illustration: three original mascots riding in a rounded open car */}
      <svg
        ref={svgRef}
        className="mascot-stage__svg"
        viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
        role="img"
        aria-label="Three friendly CivicPulse mascots riding together in a small open car and holding up the login card."
      >
        <defs>
          <clipPath id="cp-eye-teal-l">
            <circle cx="106" cy="96" r="13.5" />
          </clipPath>
          <clipPath id="cp-eye-teal-r">
            <circle cx="136" cy="96" r="13.5" />
          </clipPath>
          <clipPath id="cp-eye-coral-l">
            <circle cx="193" cy="90" r="14.5" />
          </clipPath>
          <clipPath id="cp-eye-coral-r">
            <circle cx="227" cy="90" r="14.5" />
          </clipPath>
          <clipPath id="cp-eye-plum-l">
            <circle cx="281" cy="100" r="12.5" />
          </clipPath>
          <clipPath id="cp-eye-plum-r">
            <circle cx="311" cy="100" r="12.5" />
          </clipPath>
        </defs>

        {/* Quiet road shadow line */}
        <ellipse cx="210" cy="197" rx="164" ry="8" fill="#E9DFCE" />

        {/* Bouncing group: mascots + car body */}
        <g className={reducedMotion ? '' : 'car-bounce'}>
          {/* Rear seat rim behind mascots */}
          <path
            d="M70 132 H350 C360 132 366 139 366 149 V162 H54 V149 C54 139 60 132 70 132 Z"
            fill="#D49520"
            stroke="#1F2A37"
            strokeWidth="3"
            strokeLinejoin="round"
          />

          {/* MASCOT 1: Round Teal (left) */}
          <g className="mascot-teal">
            {/* Tiny playful hair tuft */}
            <path
              d="M114 55 C110 43 121 40 123 50 C128 42 136 47 130 57"
              fill="#0F7C78"
              stroke="#1F2A37"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse
              cx="121"
              cy="106"
              rx="46"
              ry="49"
              fill="#0F7C78"
              stroke="#1F2A37"
              strokeWidth="3"
            />
            {/* Soft tonal highlight */}
            <path
              d="M87 95 C87 76 100 66 116 64"
              fill="none"
              stroke="#249E99"
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Small marigold civic badge */}
            <circle
              cx="99"
              cy="132"
              r="5.5"
              fill="#F2B134"
              stroke="#1F2A37"
              strokeWidth="2"
            />
            {/* Subtle rosy cheeks when smiling at Google button */}
            <ellipse
              cx="94"
              cy="113"
              rx="6"
              ry="3.5"
              fill="#F2B134"
              opacity={googleButtonHovered ? 0.55 : 0.25}
              style={{ transition: 'opacity 180ms ease' }}
            />
            <ellipse
              cx="148"
              cy="113"
              rx="6"
              ry="3.5"
              fill="#F2B134"
              opacity={googleButtonHovered ? 0.55 : 0.25}
              style={{ transition: 'opacity 180ms ease' }}
            />

            {/* Teal eyes */}
            <g>
              <circle
                cx="106"
                cy="96"
                r="13.5"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.6"
              />
              <g clipPath="url(#cp-eye-teal-l)">
                <g
                  ref={(el) => {
                    pupilRefs.current['teal-l'] = el;
                  }}
                >
                  <circle cx="106" cy="96" r="5.8" fill="#1F2A37" />
                  <circle cx="104" cy="93.8" r="2" fill="#FFFFFF" />
                </g>
                <rect
                  x="91"
                  y="81"
                  width="30"
                  height="30"
                  fill="#0F7C78"
                  style={{
                    transformOrigin: '106px 81px',
                    transform: blinking.teal ? 'scaleY(1)' : 'scaleY(0)',
                    transition: 'transform 95ms ease',
                  }}
                />
              </g>

              <circle
                cx="136"
                cy="96"
                r="13.5"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.6"
              />
              <g clipPath="url(#cp-eye-teal-r)">
                <g
                  ref={(el) => {
                    pupilRefs.current['teal-r'] = el;
                  }}
                >
                  <circle cx="136" cy="96" r="5.8" fill="#1F2A37" />
                  <circle cx="134" cy="93.8" r="2" fill="#FFFFFF" />
                </g>
                <rect
                  x="121"
                  y="81"
                  width="30"
                  height="30"
                  fill="#0F7C78"
                  style={{
                    transformOrigin: '136px 81px',
                    transform: blinking.teal ? 'scaleY(1)' : 'scaleY(0)',
                    transition: 'transform 95ms ease',
                  }}
                />
              </g>
            </g>

            {/* Teal expression */}
            {googleButtonHovered ? (
              <path
                d="M110 116 Q121 129 132 116 Z"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M113 118 Q121 124 129 118"
                fill="none"
                stroke="#1F2A37"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* MASCOT 2: Tall Cone-Shaped Coral (centre) */}
          <g className="mascot-coral">
            {/* Soft rounded cone body */}
            <path
              d="M161 154 L194 34 C198 18 222 18 226 34 L259 154 Z"
              fill="#EE6C4D"
              stroke="#1F2A37"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* Playful marigold band stripe */}
            <path
              d="M186 64 L234 64 L231 53 L189 53 Z"
              fill="#F2B134"
              stroke="#1F2A37"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Subtle highlight line on left edge */}
            <path
              d="M178 134 L191 84"
              fill="none"
              stroke="#F68D73"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Tiny dot cap button */}
            <circle
              cx="210"
              cy="22"
              r="4.5"
              fill="#F2B134"
              stroke="#1F2A37"
              strokeWidth="2.2"
            />
            {/* Coral eyebrows — perk up on hover */}
            <path
              d={
                googleButtonHovered
                  ? 'M183 71 Q193 65 201 70'
                  : 'M184 73 Q193 69 201 73'
              }
              fill="none"
              stroke="#1F2A37"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={
                googleButtonHovered
                  ? 'M219 70 Q227 65 237 71'
                  : 'M219 73 Q227 69 236 73'
              }
              fill="none"
              stroke="#1F2A37"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Coral eyes */}
            <g>
              <circle
                cx="193"
                cy="90"
                r="14.5"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.6"
              />
              <g clipPath="url(#cp-eye-coral-l)">
                <g
                  ref={(el) => {
                    pupilRefs.current['coral-l'] = el;
                  }}
                >
                  <circle cx="193" cy="90" r="6.4" fill="#1F2A37" />
                  <circle cx="190.8" cy="87.6" r="2.2" fill="#FFFFFF" />
                </g>
                <rect
                  x="177"
                  y="74"
                  width="32"
                  height="32"
                  fill="#EE6C4D"
                  style={{
                    transformOrigin: '193px 74px',
                    transform: blinking.coral ? 'scaleY(1)' : 'scaleY(0)',
                    transition: 'transform 95ms ease',
                  }}
                />
              </g>

              <circle
                cx="227"
                cy="90"
                r="14.5"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.6"
              />
              <g clipPath="url(#cp-eye-coral-r)">
                <g
                  ref={(el) => {
                    pupilRefs.current['coral-r'] = el;
                  }}
                >
                  <circle cx="227" cy="90" r="6.4" fill="#1F2A37" />
                  <circle cx="224.8" cy="87.6" r="2.2" fill="#FFFFFF" />
                </g>
                <rect
                  x="211"
                  y="74"
                  width="32"
                  height="32"
                  fill="#EE6C4D"
                  style={{
                    transformOrigin: '227px 74px',
                    transform: blinking.coral ? 'scaleY(1)' : 'scaleY(0)',
                    transition: 'transform 95ms ease',
                  }}
                />
              </g>
            </g>

            {/* Coral expression: playful smirk normally, open happy grin on hover */}
            {googleButtonHovered ? (
              <path
                d="M196 112 Q210 128 224 112 Z"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M201 115 Q211 121 221 113"
                fill="none"
                stroke="#1F2A37"
                strokeWidth="2.7"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* MASCOT 3: Square Plum (right) */}
          <g className="mascot-plum">
            <rect
              x="255"
              y="68"
              width="82"
              height="84"
              rx="18"
              fill="#6D4C7D"
              stroke="#1F2A37"
              strokeWidth="3"
            />
            {/* Playful top antenna flag / clip tab */}
            <rect
              x="312"
              y="56"
              width="12"
              height="14"
              rx="4"
              fill="#F2B134"
              stroke="#1F2A37"
              strokeWidth="2.4"
            />
            {/* Highlight stroke */}
            <path
              d="M266 105 V86 C266 80 271 77 278 77"
              fill="none"
              stroke="#8A679B"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Relaxed eyebrows */}
            <path
              d={
                googleButtonHovered
                  ? 'M271 82 Q281 76 290 82'
                  : 'M272 84 H288'
              }
              fill="none"
              stroke="#1F2A37"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={
                googleButtonHovered
                  ? 'M302 82 Q311 76 321 82'
                  : 'M303 84 H319'
              }
              fill="none"
              stroke="#1F2A37"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Plum eyes */}
            <g>
              <circle
                cx="281"
                cy="100"
                r="12.5"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.6"
              />
              <g clipPath="url(#cp-eye-plum-l)">
                <g
                  ref={(el) => {
                    pupilRefs.current['plum-l'] = el;
                  }}
                >
                  <circle cx="281" cy="100" r="5.6" fill="#1F2A37" />
                  <circle cx="279" cy="98" r="1.9" fill="#FFFFFF" />
                </g>
                <rect
                  x="267"
                  y="86"
                  width="28"
                  height="28"
                  fill="#6D4C7D"
                  style={{
                    transformOrigin: '281px 86px',
                    transform: blinking.plum ? 'scaleY(1)' : 'scaleY(0)',
                    transition: 'transform 95ms ease',
                  }}
                />
              </g>

              <circle
                cx="311"
                cy="100"
                r="12.5"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.6"
              />
              <g clipPath="url(#cp-eye-plum-r)">
                <g
                  ref={(el) => {
                    pupilRefs.current['plum-r'] = el;
                  }}
                >
                  <circle cx="311" cy="100" r="5.6" fill="#1F2A37" />
                  <circle cx="309" cy="98" r="1.9" fill="#FFFFFF" />
                </g>
                <rect
                  x="297"
                  y="86"
                  width="28"
                  height="28"
                  fill="#6D4C7D"
                  style={{
                    transformOrigin: '311px 86px',
                    transform: blinking.plum ? 'scaleY(1)' : 'scaleY(0)',
                    transition: 'transform 95ms ease',
                  }}
                />
              </g>
            </g>

            {/* Plum expression: steady friendly smile, big smile on hover */}
            {googleButtonHovered ? (
              <path
                d="M284 120 Q296 133 308 120 Z"
                fill="#FFFFFF"
                stroke="#1F2A37"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M287 123 Q296 127 305 122"
                fill="none"
                stroke="#1F2A37"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Rounded open car front chassis */}
          <path
            d="M44 150 C44 141 51 136 60 136 H360 C369 136 376 141 376 150 L379 168 C380 179 372 186 361 186 H59 C48 186 40 179 41 168 Z"
            fill="#F2B134"
            stroke="#1F2A37"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Small windshield wing on left */}
          <path
            d="M52 136 L68 118 C71 115 76 116 76 121 V136 Z"
            fill="#FBF6EC"
            stroke="#1F2A37"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Cream side stripe */}
          <rect
            x="64"
            y="153"
            width="292"
            height="8"
            rx="4"
            fill="#FBF6EC"
            stroke="#1F2A37"
            strokeWidth="2"
          />
          {/* Headlight & taillight dots */}
          <circle
            cx="45"
            cy="158"
            r="6"
            fill="#FBF6EC"
            stroke="#1F2A37"
            strokeWidth="2.4"
          />
          <circle
            cx="375"
            cy="158"
            r="5"
            fill="#EE6C4D"
            stroke="#1F2A37"
            strokeWidth="2.2"
          />
          {/* Tiny wheel arches */}
          <path
            d="M84 186 A28 28 0 0 1 140 186"
            fill="#FBF6EC"
            stroke="#1F2A37"
            strokeWidth="3"
          />
          <path
            d="M280 186 A28 28 0 0 1 336 186"
            fill="#FBF6EC"
            stroke="#1F2A37"
            strokeWidth="3"
          />
        </g>

        {/* Left wheel — turns slowly */}
        <g transform="translate(112, 184)">
          <g className={reducedMotion ? '' : 'wheel-spin'}>
            <circle
              cx="0"
              cy="0"
              r="20"
              fill="#1F2A37"
              stroke="#1F2A37"
              strokeWidth="2"
            />
            <circle cx="0" cy="0" r="11.5" fill="#FBF6EC" />
            <line
              x1="-10"
              y1="0"
              x2="10"
              y2="0"
              stroke="#1F2A37"
              strokeWidth="2.4"
            />
            <line
              x1="0"
              y1="-10"
              x2="0"
              y2="10"
              stroke="#1F2A37"
              strokeWidth="2.4"
            />
            <circle cx="0" cy="0" r="4" fill="#F2B134" stroke="#1F2A37" strokeWidth="1.8" />
          </g>
        </g>

        {/* Right wheel — turns slowly */}
        <g transform="translate(308, 184)">
          <g className={reducedMotion ? '' : 'wheel-spin'}>
            <circle
              cx="0"
              cy="0"
              r="20"
              fill="#1F2A37"
              stroke="#1F2A37"
              strokeWidth="2"
            />
            <circle cx="0" cy="0" r="11.5" fill="#FBF6EC" />
            <line
              x1="-10"
              y1="0"
              x2="10"
              y2="0"
              stroke="#1F2A37"
              strokeWidth="2.4"
            />
            <line
              x1="0"
              y1="-10"
              x2="0"
              y2="10"
              stroke="#1F2A37"
              strokeWidth="2.4"
            />
            <circle cx="0" cy="0" r="4" fill="#F2B134" stroke="#1F2A37" strokeWidth="1.8" />
          </g>
        </g>
      </svg>

      {/* Real HTML login card with six overlapping SVG mascot hands */}
      <div className="mascot-card-wrap">
        <svg
          className="mascot-hands-overlay"
          viewBox="0 0 420 34"
          aria-hidden="true"
        >
          {/* Teal mascot hands (left) */}
          <rect
            x="64"
            y="2"
            width="24"
            height="22"
            rx="11"
            fill="#0F7C78"
            stroke="#1F2A37"
            strokeWidth="2.8"
          />
          <rect
            x="130"
            y="4"
            width="24"
            height="22"
            rx="11"
            fill="#0F7C78"
            stroke="#1F2A37"
            strokeWidth="2.8"
          />
          {/* Coral mascot hands (centre) */}
          <rect
            x="176"
            y="2"
            width="25"
            height="24"
            rx="12"
            fill="#EE6C4D"
            stroke="#1F2A37"
            strokeWidth="2.8"
          />
          <rect
            x="219"
            y="2"
            width="25"
            height="24"
            rx="12"
            fill="#EE6C4D"
            stroke="#1F2A37"
            strokeWidth="2.8"
          />
          {/* Plum mascot hands (right) */}
          <rect
            x="266"
            y="4"
            width="24"
            height="22"
            rx="11"
            fill="#6D4C7D"
            stroke="#1F2A37"
            strokeWidth="2.8"
          />
          <rect
            x="332"
            y="2"
            width="24"
            height="22"
            rx="11"
            fill="#6D4C7D"
            stroke="#1F2A37"
            strokeWidth="2.8"
          />
        </svg>

        {children}
      </div>
    </div>
  );
}
