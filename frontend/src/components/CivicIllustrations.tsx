interface IllustrationProps {
  size?: number;
  className?: string;
}

/**
 * Original BETTERBLOCK line-art spot illustrations in the official public-service
 * style: crisp civic navy outlines (#1B4B82), white fills, a soft sky-blue backdrop
 * circle (#DCE8F6), and a light slate secondary accent (#CBD5E1).
 */

export function ReportSpotSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Soft sky-blue backdrop circle */}
      <circle cx="52" cy="28" r="19" fill="#DCE8F6" />
      {/* Subtle cool-grey secondary grid square */}
      <rect x="10" y="46" width="22" height="22" rx="5" fill="#DCE2EA" />
      {/* Clipboard / report document */}
      <rect
        x="21"
        y="22"
        width="32"
        height="40"
        rx="4.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <rect
        x="30"
        y="17"
        width="14"
        height="8"
        rx="2.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.2"
      />
      <line
        x1="29"
        y1="36"
        x2="45"
        y2="36"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="29"
        y1="44"
        x2="42"
        y2="44"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="29"
        y1="52"
        x2="39"
        y2="52"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Small location pin overlapping bottom right */}
      <path
        d="M55 36C49.5 36 45 40.3 45 45.6C45 52.3 55 61 55 61C55 61 65 52.3 65 45.6C65 40.3 60.5 36 55 36Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="55" cy="45.5" r="3.4" fill="#D97706" />
    </svg>
  );
}

export function ReportsListSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="50" cy="29" r="20" fill="#DCE8F6" />
      <circle cx="19" cy="57" r="10" fill="#DCE2EA" />
      {/* Back sheet */}
      <rect
        x="26"
        y="19"
        width="33"
        height="40"
        rx="4"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.2"
      />
      {/* Front sheet */}
      <rect
        x="19"
        y="26"
        width="35"
        height="39"
        rx="4.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
      />
      {/* Checkmarks + lines */}
      <path
        d="M26 37L28.5 39.5L32.5 35"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="36.5"
        y1="37.5"
        x2="47"
        y2="37.5"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M26 46.5L28.5 49L32.5 44.5"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="36.5"
        y1="47"
        x2="47"
        y2="47"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="29" cy="56" r="2.2" fill="#D97706" />
      <line
        x1="36.5"
        y1="56"
        x2="45"
        y2="56"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NearbyMapSvg({ size = 64, className = '' }: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="51" cy="28" r="19" fill="#DCE8F6" />
      <rect x="11" y="45" width="20" height="20" rx="10" fill="#DCE2EA" />
      {/* Folded street map */}
      <path
        d="M17 31L32 25L48 31L63 25V57L48 63L32 57L17 63V31Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <line x1="32" y1="25" x2="32" y2="57" stroke="#1B4B82" strokeWidth="2" />
      <line x1="48" y1="31" x2="48" y2="63" stroke="#1B4B82" strokeWidth="2" />
      {/* Pin hovering neatly above map */}
      <path
        d="M40 16C34.5 16 30 20.4 30 25.8C30 32.8 40 42 40 42C40 42 50 32.8 50 25.8C50 20.4 45.5 16 40 16Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="25.6" r="3.4" fill="#D97706" />
    </svg>
  );
}

export function SummaryChartSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="51" cy="29" r="19" fill="#DCE8F6" />
      <rect x="11" y="48" width="22" height="16" rx="4" fill="#DCE2EA" />
      {/* Card base */}
      <rect
        x="18"
        y="24"
        width="44"
        height="36"
        rx="5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
      />
      {/* Bars */}
      <rect
        x="27"
        y="42"
        width="6"
        height="11"
        rx="1.5"
        fill="#DCE8F6"
        stroke="#1B4B82"
        strokeWidth="1.8"
      />
      <rect
        x="37"
        y="34"
        width="6"
        height="19"
        rx="1.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="1.8"
      />
      <rect x="47" y="30" width="6" height="23" rx="1.5" fill="#1B4B82" />
      <circle cx="50" cy="24" r="3" fill="#D97706" />
    </svg>
  );
}

export function CitizenGroupSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="52" cy="29" r="19" fill="#DCE8F6" />
      {/* Soft grey gear behind left bottom */}
      <circle cx="21" cy="54" r="11" fill="#DCE2EA" />
      <circle cx="21" cy="54" r="4.5" fill="#FFFFFF" />
      {/* Back right person */}
      <circle
        cx="53"
        cy="34"
        r="7"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.3"
      />
      <path
        d="M43 56C43 49 47.5 45 53 45C58.5 45 63 49 63 56H43Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Middle person */}
      <circle
        cx="41"
        cy="32"
        r="7.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.3"
      />
      <path
        d="M30 56C30 48.5 34.8 44 41 44C47.2 44 52 48.5 52 56H30Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Front left person */}
      <circle
        cx="29"
        cy="34"
        r="7.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.3"
      />
      <path
        d="M18 56C18 49 22.8 44.5 29 44.5C35.2 44.5 40 49 40 56H18Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AuthorityDeskSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="52" cy="29" r="19" fill="#DCE8F6" />
      <rect x="11" y="45" width="20" height="20" rx="5" fill="#DCE2EA" />
      {/* Official civic shield */}
      <path
        d="M40 18L59 25V40C59 51 50.8 59.5 40 63C29.2 59.5 21 51 21 40V25L40 18Z"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M32 40.5L37.8 46.2L49 34.5"
        stroke="#1B4B82"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="26" r="2.6" fill="#D97706" />
    </svg>
  );
}

export function ProfileCardSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="52" cy="28" r="18" fill="#DCE8F6" />
      <rect x="10" y="47" width="18" height="16" rx="4" fill="#DCE2EA" />
      <rect
        x="17"
        y="24"
        width="46"
        height="34"
        rx="5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
      />
      <circle
        cx="31"
        cy="38"
        r="5.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.1"
      />
      <path
        d="M23 51C23 47 26.5 44.5 31 44.5C35.5 44.5 39 47 39 51"
        stroke="#1B4B82"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <line
        x1="44"
        y1="36"
        x2="56"
        y2="36"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="44"
        y1="44"
        x2="53"
        y2="44"
        stroke="#1B4B82"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MaintenanceGearSvg({
  size = 64,
  className = '',
}: IllustrationProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="52" cy="28" r="19" fill="#DCE8F6" />
      <circle cx="20" cy="54" r="11" fill="#DCE2EA" />
      <circle
        cx="41"
        cy="41"
        r="14"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.4"
      />
      <circle
        cx="41"
        cy="41"
        r="5.5"
        fill="#FFFFFF"
        stroke="#1B4B82"
        strokeWidth="2.2"
      />
      <line
        x1="41"
        y1="22"
        x2="41"
        y2="27"
        stroke="#1B4B82"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <line
        x1="41"
        y1="55"
        x2="41"
        y2="60"
        stroke="#1B4B82"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <line
        x1="22"
        y1="41"
        x2="27"
        y2="41"
        stroke="#1B4B82"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <line
        x1="55"
        y1="41"
        x2="60"
        y2="41"
        stroke="#1B4B82"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="57" cy="27" r="3.2" fill="#D97706" />
    </svg>
  );
}
