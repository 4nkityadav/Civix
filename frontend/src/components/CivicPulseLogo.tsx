interface CivicPulseLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Unique CivicPulse emblem: an architectural open-ring "C" roundabout
 * enclosing stylized city avenues and a solid yellow survey diamond
 * marking the reported spot. Crisp at both favicon and header scale.
 */
export function CivicPulseLogo({ size = 'md' }: CivicPulseLogoProps) {
  const iconPx = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;

  return (
    <div className={`cp-logo cp-logo--${size}`}>
      <svg
        width={iconPx}
        height={iconPx}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="cp-logo__mark"
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="10"
          fill="#1B1915"
          stroke="#3C362E"
          strokeWidth="1.5"
        />
        {/* Open architectural "C" ring */}
        <path
          d="M27.8 12.2A11 11 0 1 0 27.8 27.8"
          stroke="#F5F1E8"
          strokeWidth="3.2"
          strokeLinecap="square"
        />
        {/* City street axis crosslines */}
        <line
          x1="12"
          y1="20"
          x2="32.5"
          y2="20"
          stroke="#6E6557"
          strokeWidth="1.4"
        />
        <line
          x1="20"
          y1="10.5"
          x2="20"
          y2="29.5"
          stroke="#6E6557"
          strokeWidth="1.4"
        />
        {/* Solid yellow survey diamond marking the exact civic point */}
        <rect
          x="16.1"
          y="16.1"
          width="7.8"
          height="7.8"
          rx="1.2"
          transform="rotate(45 20 20)"
          fill="#EAB308"
          stroke="#1B1915"
          strokeWidth="1.4"
        />
      </svg>
      <span className="cp-logo__text">
        Civic<span className="cp-logo__accent">Pulse</span>
      </span>
    </div>
  );
}
