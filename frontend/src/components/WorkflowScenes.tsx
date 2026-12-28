/**
 * Cohesive 4-frame visual storyboard depicting the exact same neighborhood
 * street transitioning from pothole -> phone report -> road repair -> clear road.
 * Built as crisp vector scenes matching CivicPulse's public-service palette.
 */

function SharedStreetBackdrop({ clear = false }: { clear?: boolean }) {
  return (
    <g>
      {/* Sky */}
      <rect width="320" height="200" fill={clear ? '#E5F2FC' : '#EDF3F9'} />
      {/* Soft clouds */}
      <path
        d="M42 46C42 39 48 34 55 34C60 34 64 36 67 40C71 39 76 42 76 46Z"
        fill="#FFFFFF"
      />
      <path
        d="M214 38C214 31 220 26 227 26C232 26 237 29 240 33C245 32 251 35 251 38Z"
        fill="#FFFFFF"
      />
      {/* Gentle sun on resolved frame */}
      {clear && (
        <>
          <circle cx="272" cy="40" r="16" fill="#FDE68A" />
          <circle cx="272" cy="40" r="10" fill="#F59E0B" />
        </>
      )}

      {/* Low neighborhood buildings */}
      <rect x="0" y="76" width="52" height="58" fill="#DCE6F2" />
      <rect x="10" y="88" width="12" height="14" rx="1.5" fill="#FFFFFF" />
      <rect x="30" y="88" width="12" height="14" rx="1.5" fill="#FFFFFF" />

      <rect x="58" y="64" width="66" height="70" fill="#CFE0F1" />
      <rect x="69" y="76" width="14" height="14" rx="1.5" fill="#FFFFFF" />
      <rect x="93" y="76" width="14" height="14" rx="1.5" fill="#FFFFFF" />
      <rect x="69" y="99" width="14" height="14" rx="1.5" fill="#FFFFFF" />
      <rect x="93" y="99" width="14" height="14" rx="1.5" fill="#FFFFFF" />

      <rect x="200" y="70" width="58" height="64" fill="#DCE6F2" />
      <rect x="211" y="82" width="12" height="13" rx="1.5" fill="#FFFFFF" />
      <rect x="232" y="82" width="12" height="13" rx="1.5" fill="#FFFFFF" />

      <rect x="266" y="80" width="54" height="54" fill="#CFE0F1" />
      <rect x="278" y="92" width="12" height="12" rx="1.5" fill="#FFFFFF" />
      <rect x="298" y="92" width="12" height="12" rx="1.5" fill="#FFFFFF" />

      {/* Street trees */}
      <rect x="150" y="100" width="6" height="34" fill="#64748B" />
      <circle cx="153" cy="90" r="18" fill={clear ? '#86C89E' : '#B4CCE3'} />
      <circle cx="141" cy="98" r="12" fill={clear ? '#6EB688' : '#9EBBD8'} />

      <rect x="249" y="102" width="5" height="32" fill="#64748B" />
      <circle cx="251.5" cy="95" r="14" fill={clear ? '#86C89E' : '#B4CCE3'} />

      {/* Sidewalk curb */}
      <rect x="0" y="128" width="320" height="14" fill="#CBD5E1" />
      <rect x="0" y="126" width="320" height="4" fill="#94A3B8" />

      {/* Asphalt road */}
      <rect x="0" y="142" width="320" height="58" fill="#3C4E63" />
      {/* Road lane dashes */}
      <rect x="14" y="170" width="36" height="5" rx="2" fill="#F8FAFC" opacity="0.88" />
      <rect x="86" y="170" width="36" height="5" rx="2" fill="#F8FAFC" opacity="0.88" />
      <rect x="166" y="170" width="36" height="5" rx="2" fill="#F8FAFC" opacity="0.88" />
      <rect x="248" y="170" width="36" height="5" rx="2" fill="#F8FAFC" opacity="0.88" />
    </g>
  );
}

function Pothole({ patched = false }: { patched?: boolean }) {
  if (patched) {
    return (
      <ellipse cx="192" cy="158" rx="34" ry="10" fill="#2F3F52" opacity="0.55" />
    );
  }
  return (
    <g>
      <ellipse cx="192" cy="158" rx="34" ry="11" fill="#1E293B" />
      <ellipse cx="192" cy="160" rx="27" ry="7.5" fill="#0F172A" />
      <path d="M164 156L154 152M220 156L230 150M182 168L178 175" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function CitizenPerson({
  x,
  pose,
}: {
  x: number;
  pose: 'look' | 'phone' | 'walk';
}) {
  return (
    <g transform={`translate(${x}, 0)`}>
      {/* Ground shadow */}
      <ellipse cx="0" cy="136" rx="16" ry="4" fill="#94A3B8" opacity="0.6" />
      {/* Legs */}
      {pose === 'walk' ? (
        <>
          <path d="M-4 108L-11 134" stroke="#1E3A5F" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M4 108L12 134" stroke="#1E3A5F" strokeWidth="6.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M-5 108L-7 134" stroke="#1E3A5F" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M5 108L7 134" stroke="#1E3A5F" strokeWidth="6.5" strokeLinecap="round" />
        </>
      )}
      {/* Torso (civic blue shirt) */}
      <path
        d={
          pose === 'look'
            ? 'M-12 76C-10 71 10 71 12 76L14 111H-10Z'
            : 'M-12 76C-10 71 10 71 12 76L12 111H-12Z'
        }
        fill="#1B4B82"
      />
      {/* Head */}
      <circle
        cx={pose === 'look' ? 3 : 0}
        cy={pose === 'look' ? 62 : 60}
        r="11.5"
        fill="#F3C7A3"
      />
      {/* Hair */}
      <path
        d={
          pose === 'look'
            ? 'M-8 60C-8 50 13 48 14 59C9 55 -1 55 -8 60Z'
            : 'M-11 58C-11 47 11 46 11 58C6 54 -6 54 -11 58Z'
        }
        fill="#1F2937"
      />
      {/* Smile on walk */}
      {pose === 'walk' && (
        <path
          d="M-3 64Q0 68 4 64"
          stroke="#7C2D12"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {/* Arms */}
      {pose === 'look' && (
        <path
          d="M8 80L19 95"
          stroke="#1B4B82"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      )}
      {pose === 'walk' && (
        <>
          <path d="M-10 80L-17 97" stroke="#1B4B82" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M10 80L17 97" stroke="#1B4B82" strokeWidth="5.5" strokeLinecap="round" />
        </>
      )}
      {pose === 'phone' && (
        <>
          <path d="M9 80L25 88" stroke="#1B4B82" strokeWidth="5.5" strokeLinecap="round" />
          {/* Smartphone */}
          <rect
            x="24"
            y="78"
            width="11"
            height="19"
            rx="2.5"
            fill="#0F172A"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            transform="rotate(14 29 88)"
          />
          <rect
            x="26"
            y="81"
            width="7"
            height="12"
            rx="1"
            fill="#93C5FD"
            transform="rotate(14 29 88)"
          />
        </>
      )}
    </g>
  );
}

/** Frame 1: Citizen spots a pothole on the road */
export function SceneSpotPotholeSvg() {
  return (
    <svg viewBox="0 0 320 200" className="wf-scene-svg" role="img" aria-label="A citizen sees a pothole on the road">
      <SharedStreetBackdrop />
      <Pothole />
      <CitizenPerson x={112} pose="look" />
      {/* Dotted gaze line */}
      <line
        x1="128"
        y1="72"
        x2="176"
        y2="146"
        stroke="#D97706"
        strokeWidth="2"
        strokeDasharray="4 4"
        opacity="0.85"
      />
      {/* Alert badge */}
      <circle cx="192" cy="126" r="14" fill="#D97706" stroke="#FFFFFF" strokeWidth="2.5" />
      <rect x="190.2" y="118.5" width="3.6" height="9" rx="1.8" fill="#FFFFFF" />
      <circle cx="192" cy="132" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

/** Frame 2: Citizen snaps & reports via mobile phone */
export function SceneReportMobileSvg() {
  return (
    <svg viewBox="0 0 320 200" className="wf-scene-svg" role="img" aria-label="The citizen reports the pothole using a mobile phone">
      <SharedStreetBackdrop />
      <Pothole />
      {/* Camera capture lines framing the pothole */}
      <path d="M148 144V138H156M236 144V138H228M148 171V176H156M236 171V176H228" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <line x1="145" y1="88" x2="180" y2="142" stroke="#1B4B82" strokeWidth="1.8" strokeDasharray="3 4" opacity="0.65" />
      <CitizenPerson x={108} pose="phone" />
      {/* Signal pin rising from phone */}
      <path
        d="M192 66C184 66 177.5 72.3 177.5 80C177.5 90.2 192 103 192 103C192 103 206.5 90.2 206.5 80C206.5 72.3 200 66 192 66Z"
        fill="#1B4B82"
        stroke="#FFFFFF"
        strokeWidth="2.5"
      />
      <circle cx="192" cy="80" r="5" fill="#F59E0B" />
      {/* Subtle transmission arcs */}
      <path d="M150 76Q160 64 172 68" stroke="#1B4B82" strokeWidth="2" strokeLinecap="round" fill="none" strokeDasharray="3 3" />
    </svg>
  );
}

/** Frame 3: Repair team patches the road */
export function SceneRepairTeamSvg() {
  return (
    <svg viewBox="0 0 320 200" className="wf-scene-svg" role="img" aria-label="Local repair team fixes the pothole on the road">
      <SharedStreetBackdrop />
      <Pothole patched />
      {/* Worker 1 */}
      <g transform="translate(132, 8)">
        <ellipse cx="0" cy="144" rx="16" ry="4" fill="#1E293B" opacity="0.35" />
        <path d="M-5 114L-7 142M5 114L7 142" stroke="#1E3A5F" strokeWidth="6.5" strokeLinecap="round" />
        <rect x="-12" y="80" width="24" height="35" rx="5" fill="#1B4B82" />
        {/* Safety vest */}
        <rect x="-11" y="82" width="22" height="28" rx="3" fill="#F59E0B" />
        <rect x="-11" y="96" width="22" height="4" fill="#FEF3C7" />
        <circle cx="0" cy="68" r="11" fill="#F3C7A3" />
        {/* Hard hat */}
        <path d="M-12 66C-12 55 12 55 12 66Z" fill="#EAB308" />
        <rect x="-14" y="65" width="28" height="3.5" rx="1.5" fill="#CA8A04" />
        {/* Shovel angled to patch */}
        <line x1="10" y1="90" x2="48" y2="146" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="52" cy="149" rx="10" ry="4.5" fill="#64748B" />
      </g>

      {/* Safety cone */}
      <g transform="translate(242, 128)">
        <ellipse cx="0" cy="24" rx="14" ry="3.5" fill="#1E293B" opacity="0.3" />
        <path d="M-10 23L-3 0H3L10 23Z" fill="#EA580C" />
        <rect x="-6.5" y="10" width="13" height="4" fill="#FFFFFF" />
        <rect x="-13" y="21" width="26" height="4" rx="1.5" fill="#C2410C" />
      </g>
    </svg>
  );
}

/** Frame 4: Road is clean, smooth, and resolved */
export function SceneRoadClearSvg() {
  return (
    <svg viewBox="0 0 320 200" className="wf-scene-svg" role="img" aria-label="The road is repaired, smooth, and clear">
      <SharedStreetBackdrop clear />
      {/* Smooth spotless road + smiling citizen */}
      <CitizenPerson x={118} pose="walk" />
      {/* Resolved check badge */}
      <circle cx="222" cy="116" r="20" fill="#16A34A" stroke="#FFFFFF" strokeWidth="3.5" />
      <path
        d="M212.5 116.5L219 123L232 109.5"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
