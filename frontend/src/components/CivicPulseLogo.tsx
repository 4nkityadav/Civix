interface CivicPulseLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

/**
 * BETTERBLOCK civic emblem in official public-service navy & subtle saffron:
 * open white "C" roundabout ring, street crosslines, and amber survey diamond.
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
          rx="9"
          fill="#1B4B82"
          stroke="#143A66"
          strokeWidth="1.5"
        />
        {/* Open architectural "C" ring */}
        <path
          d="M27.8 12.2A11 11 0 1 0 27.8 27.8"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
        />
        {/* Subtle city street axis crosslines */}
        <line
          x1="12"
          y1="20"
          x2="32.5"
          y2="20"
          stroke="#93B4D8"
          strokeWidth="1.35"
        />
        <line
          x1="20"
          y1="10.5"
          x2="20"
          y2="29.5"
          stroke="#93B4D8"
          strokeWidth="1.35"
        />
        {/* Saffron/amber survey diamond marking the exact civic point */}
        <rect
          x="16.1"
          y="16.1"
          width="7.8"
          height="7.8"
          rx="1.2"
          transform="rotate(45 20 20)"
          fill="#F59E0B"
          stroke="#1B4B82"
          strokeWidth="1.4"
        />
      </svg>
      <span className="cp-logo__text">
        BETTER<span className="cp-logo__accent">BLOCK</span>
      </span>
    </div>
  );
}
