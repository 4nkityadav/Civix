/**
 * Cohesive anime-watercolor SVG stand-in for Step 02 ("Photo & Upload")
 * matching the cream-and-terracotta Indian street, balcony railings, utility
 * wires, dappled sunlight, bougainvillea, and rolled-sleeve light-blue-shirt
 * boy from step-1-spot.jpg / step-3-repair.jpg / step-4-resolved.jpg.
 * Swap with a generated JPG once image-gen quota resets (~2h 15m).
 */
export function Step2ReportWatercolor() {
  return (
    <svg
      viewBox="0 0 640 360"
      className="wf-scene-img"
      role="img"
      aria-label="A friendly boy in a light blue shirt taking a photo of a pothole on his phone along a sunny Indian street"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="wc2-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5C9ED0" />
          <stop offset="55%" stopColor="#9AC7E6" />
          <stop offset="100%" stopColor="#E4EFF7" />
        </linearGradient>
        <linearGradient id="wc2-road" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A6A39B" />
          <stop offset="55%" stopColor="#8B8881" />
          <stop offset="100%" stopColor="#6C6A64" />
        </linearGradient>
        <linearGradient id="wc2-walk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EBDCB8" />
          <stop offset="100%" stopColor="#D6BD8E" />
        </linearGradient>
        <filter id="wc2-paper" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.04"
            numOctaves="3"
            result="noise"
          />
          <feColorMatrix
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.055 0"
            in="noise"
            result="softNoise"
          />
          <feComposite in="SourceGraphic" in2="softNoise" operator="over" />
        </filter>
      </defs>

      <g filter="url(#wc2-paper)">
        {/* Sky & warm anime cumulus clouds */}
        <rect width="640" height="360" fill="url(#wc2-sky)" />
        <g fill="#FCF8EE">
          <ellipse cx="355" cy="110" rx="68" ry="38" />
          <ellipse cx="412" cy="86" rx="56" ry="42" />
          <ellipse cx="465" cy="114" rx="58" ry="30" />
          <ellipse cx="298" cy="126" rx="46" ry="24" />
          <ellipse cx="170" cy="88" rx="44" ry="19" opacity="0.7" />
        </g>
        <g fill="#E8DFCE" opacity="0.6">
          <ellipse cx="385" cy="126" rx="85" ry="14" />
          <ellipse cx="440" cy="130" rx="55" ry="11" />
        </g>

        {/* Distant city buildings */}
        <rect x="275" y="148" width="52" height="84" fill="#E6D8BC" stroke="#6E5A44" strokeWidth="1.2" />
        <rect x="330" y="160" width="44" height="72" fill="#EED9B7" stroke="#6E5A44" strokeWidth="1.2" />
        <rect x="378" y="142" width="60" height="90" fill="#DFAA8B" stroke="#6E5A44" strokeWidth="1.2" />

        {/* Left cream Indian house with balcony & roof tiles */}
        <polygon points="0,12 168,86 168,236 0,236" fill="#F2E4C4" stroke="#5C4936" strokeWidth="1.6" />
        <polygon points="0,8 175,86 175,98 0,24" fill="#C47855" stroke="#5C4936" strokeWidth="1.4" />
        {/* Balcony */}
        <polygon points="32,126 144,146 144,154 32,135" fill="#E5CFA5" stroke="#5C4936" strokeWidth="1.4" />
        <path
          d="M36 105 L140 124 M36 105 V130 M56 109 V134 M76 112 V137 M96 116 V141 M116 119 V144 M136 123 V148"
          stroke="#3E3834"
          strokeWidth="1.4"
        />
        <rect x="52" y="76" width="38" height="44" fill="#5D735E" stroke="#5C4936" strokeWidth="1.4" />
        <rect x="102" y="88" width="32" height="40" fill="#5D735E" stroke="#5C4936" strokeWidth="1.4" />

        {/* Left compound wall & wrought iron gate */}
        <polygon points="0,192 215,222 215,256 0,256" fill="#E8D4B0" stroke="#6B5640" strokeWidth="1.5" />
        <rect x="64" y="206" width="44" height="44" fill="#635347" opacity="0.22" />
        <path
          d="M66 206 V250 M75 207 V250 M84 208 V250 M93 209 V250 M102 210 V250"
          stroke="#463E38"
          strokeWidth="1.4"
        />

        {/* Right cream & terracotta buildings with green shutters */}
        <polygon points="484,88 640,28 640,248 484,248" fill="#E29B79" stroke="#5C4936" strokeWidth="1.6" />
        <polygon points="418,124 488,104 488,242 418,242" fill="#F0DFBC" stroke="#5C4936" strokeWidth="1.4" />
        <rect x="528" y="96" width="38" height="54" fill="#516F58" stroke="#5C4936" strokeWidth="1.5" />
        <rect x="582" y="82" width="40" height="56" fill="#516F58" stroke="#5C4936" strokeWidth="1.5" />
        <rect x="434" y="142" width="28" height="40" fill="#5D735E" stroke="#5C4936" strokeWidth="1.4" />
        {/* Right compound wall */}
        <polygon points="442,224 640,202 640,260 442,260" fill="#D59577" stroke="#6B5640" strokeWidth="1.5" />

        {/* Utility pole & overhead wires */}
        <line x1="406" y1="106" x2="406" y2="238" stroke="#6B6257" strokeWidth="3.2" />
        <line x1="392" y1="116" x2="420" y2="116" stroke="#6B6257" strokeWidth="2.4" />
        <path d="M0 98 Q205 134 394 116" stroke="#4D4A46" strokeWidth="1.1" fill="none" opacity="0.65" />
        <path d="M0 112 Q210 148 418 116" stroke="#4D4A46" strokeWidth="1.0" fill="none" opacity="0.55" />

        {/* Lush green foliage & pink bougainvillea */}
        <g fill="#6D9B59">
          <circle cx="232" cy="196" r="28" />
          <circle cx="254" cy="206" r="20" fill="#84B16B" />
          <circle cx="430" cy="184" r="28" />
          <circle cx="595" cy="148" r="46" />
          <circle cx="556" cy="172" r="30" fill="#84B16B" />
        </g>
        <g fill="#73A15D">
          <circle cx="42" cy="40" r="56" />
          <circle cx="114" cy="26" r="42" />
          <circle cx="164" cy="54" r="30" fill="#8BB770" />
        </g>
        <g fill="#D85B8E">
          <circle cx="122" cy="194" r="10" />
          <circle cx="140" cy="188" r="12" />
          <circle cx="158" cy="198" r="9" />
          <circle cx="174" cy="206" r="10" />
          <circle cx="132" cy="205" r="8" fill="#EC85AF" />
          <circle cx="506" cy="206" r="11" />
          <circle cx="524" cy="202" r="9" fill="#EC85AF" />
        </g>

        {/* Sunlit road and tiled sidewalk */}
        <polygon points="215,236 442,236 640,360 190,360" fill="url(#wc2-road)" />
        <polygon points="0,236 215,236 276,360 0,360" fill="url(#wc2-walk)" stroke="#7D6951" strokeWidth="1.2" />

        {/* Sidewalk tile joints */}
        <g stroke="#B89B72" strokeWidth="1.2" opacity="0.72">
          <line x1="0" y1="268" x2="230" y2="268" />
          <line x1="0" y1="306" x2="249" y2="306" />
          <line x1="115" y1="236" x2="82" y2="360" />
          <line x1="175" y1="236" x2="180" y2="360" />
        </g>

        {/* Curb */}
        <polygon points="210,236 222,236 288,360 270,360" fill="#CFC4AE" stroke="#736654" strokeWidth="1.2" />

        {/* Dappled tree shadows on sidewalk & road */}
        <g fill="#5C636B" opacity="0.22">
          <ellipse cx="95" cy="330" rx="64" ry="16" />
          <ellipse cx="520" cy="286" rx="86" ry="20" />
          <ellipse cx="565" cy="322" rx="74" ry="18" />
        </g>

        {/* White dashed road stripe */}
        <polygon points="360,264 374,264 398,290 378,290" fill="#F8FAFC" opacity="0.78" />
        <polygon points="416,320 438,320 472,356 444,356" fill="#F8FAFC" opacity="0.82" />

        {/* Pothole on the road */}
        <ellipse cx="384" cy="316" rx="60" ry="18" fill="#6F5943" stroke="#4D4238" strokeWidth="2" />
        <ellipse cx="384" cy="319" rx="44" ry="11" fill="#8C7357" />
        <circle cx="368" cy="318" r="4" fill="#524437" />
        <circle cx="396" cy="321" r="3.5" fill="#524437" />
        <circle cx="409" cy="314" r="2.8" fill="#524437" />

        {/* Anime boy in rolled-sleeve light blue button-up shirt photographing pothole */}
        <g transform="translate(184, 126)">
          {/* Ground shadow */}
          <ellipse cx="-2" cy="198" rx="34" ry="8" fill="#8A7254" opacity="0.45" />
          {/* Grey sneakers */}
          <rect x="-20" y="188" width="17" height="9" rx="4" fill="#646A73" stroke="#2D333B" strokeWidth="1.2" />
          <rect x="4" y="188" width="17" height="9" rx="4" fill="#646A73" stroke="#2D333B" strokeWidth="1.2" />
          {/* Dark navy trousers */}
          <path
            d="M-16 114 L-16 190 H-3 L0 132 L4 190 H17 L16 114 Z"
            fill="#394B63"
            stroke="#222C3A"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Light blue button-up shirt */}
          <path
            d="M-21 54 C-18 44 18 44 21 54 L23 118 H-22 Z"
            fill="#8BB8DC"
            stroke="#2C4257"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line x1="2" y1="52" x2="2" y2="117" stroke="#53799B" strokeWidth="1.3" />
          {/* Rolled sleeve on right arm */}
          <path d="M11 60 L44 82" stroke="#8BB8DC" strokeWidth="12" strokeLinecap="round" />
          <path d="M11 60 L44 82" stroke="#2C4257" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          <circle cx="48" cy="85" r="6" fill="#E6B68C" stroke="#5A3E2A" strokeWidth="1.4" />
          {/* Head & anime hair */}
          <circle cx="1" cy="30" r="18.5" fill="#E6B68C" stroke="#5A3E2A" strokeWidth="1.6" />
          <path
            d="M-18 28 C-18 8 20 6 22 27 C17 18 11 16 4 21 C-1 17 -10 19 -18 28 Z"
            fill="#2B221E"
          />
          {/* Eyes & soft focused smile */}
          <circle cx="9.5" cy="31" r="2.2" fill="#231E1B" />
          <path d="M6 40 Q11 43 15 39" stroke="#6E3B25" strokeWidth="1.5" fill="none" strokeLinecap="round" />

          {/* Smartphone aimed down at the pothole */}
          <rect
            x="45"
            y="68"
            width="19"
            height="31"
            rx="3.5"
            fill="#1E293B"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            transform="rotate(28 54 83)"
          />
          <rect
            x="48.5"
            y="72"
            width="12"
            height="21"
            rx="1.8"
            fill="#BAE6FD"
            transform="rotate(28 54 83)"
          />
        </g>

        {/* Camera capture brackets framing the pothole */}
        <g stroke="#FFFFFF" strokeWidth="2.8" fill="none" strokeLinecap="round" opacity="0.92">
          <path d="M316 296 V284 H330" />
          <path d="M452 296 V284 H438" />
          <path d="M316 336 V348 H330" />
          <path d="M452 336 V348 H438" />
        </g>
      </g>
    </svg>
  );
}
