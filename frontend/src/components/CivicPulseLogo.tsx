interface CivicPulseLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

/**
 * BETTERBLOCK geometric emblem: a crisp civic-navy city-block badge formed by
 * four neighborhood blocks separated by avenues, with one amber highlighted
 * block symbolizing a problem resolved and a neighborhood made better.
 */
export function CivicPulseLogo({ size = 'md' }: CivicPulseLogoProps) {
  const iconPx = size === 'sm' ? 32 : size === 'lg' ? 44 : 38;

  return (
    <div className={`cp-logo cp-logo--${size}`}>
      <svg
        width={iconPx}
        height={iconPx}
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="cp-logo__mark"
      >
        {/* Architectural outer badge */}
        <rect
          x="1.5"
          y="1.5"
          width="41"
          height="41"
          rx="10"
          fill="#1B4B82"
          stroke="#13233A"
          strokeWidth="1.6"
        />
        {/* Subtle inset border frame */}
        <rect
          x="4.5"
          y="4.5"
          width="35"
          height="35"
          rx="7.5"
          stroke="#FFFFFF"
          strokeOpacity="0.16"
          strokeWidth="1"
        />

        {/* Bottom-left city block */}
        <rect x="9" y="23.5" width="11.5" height="11.5" rx="2.6" fill="#FFFFFF" />
        {/* Top-left city block */}
        <rect
          x="9"
          y="9"
          width="11.5"
          height="11.5"
          rx="2.6"
          fill="#DCE8F5"
        />
        {/* Bottom-right city block */}
        <rect
          x="23.5"
          y="23.5"
          width="11.5"
          height="11.5"
          rx="2.6"
          fill="#DCE8F5"
        />

        {/* Highlighted top-right block (upgraded / resolved civic block) */}
        <rect
          x="23.5"
          y="9"
          width="11.5"
          height="11.5"
          rx="2.6"
          fill="#F59E0B"
          stroke="#FFF7ED"
          strokeWidth="1"
        />
        {/* Crisp checkmark inside the amber block */}
        <path
          d="M26.6 14.9L28.5 16.8L32 12.8"
          stroke="#13233A"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Subtle crossroads center dot */}
        <circle cx="22" cy="22" r="1.5" fill="#F59E0B" />
      </svg>

      <span className="cp-logo__wordmark">
        <span className="cp-logo__text">
          BETTER<span className="cp-logo__accent">BLOCK</span>
        </span>
      </span>
    </div>
  );
}
