import { useId } from 'react';

export type FestivalArtworkKey =
  | 'diwali'
  | 'holi'
  | 'sankranti'
  | 'navratri'
  | 'ganesh'
  | 'janmashtami'
  | 'shivratri'
  | 'rakhi'
  | 'eid'
  | 'republic'
  | 'independence'
  | 'dussehra'
  | 'chhath'
  | 'onam'
  | 'pongal'
  | 'ugadi'
  | 'gurunanak'
  | 'christmas'
  | 'buddha'
  | 'mahavir';

export interface FestivalArtworkProps {
  artworkKey?: string;
  title?: string;
  className?: string;
}

function renderDiya(cx: number, cy: number, scale = 1, key?: string) {
  return (
    <g key={key} transform={`translate(${cx} ${cy}) scale(${scale})`}>
      <circle cx="0" cy="-22" r="22" fill="#FFE082" opacity="0.28" />
      <path
        d="M0 -38 C10 -22 10 -10 0 -4 C-10 -10 -10 -22 0 -38 Z"
        fill="#FFE082"
      />
      <path
        d="M0 -28 C5 -19 5 -12 0 -8 C-5 -12 -5 -19 0 -28 Z"
        fill="#FF9F1C"
      />
      <path
        d="M-24 -2 Q0 8 24 -2 Q18 14 0 14 Q-18 14 -24 -2 Z"
        fill="#E5B95C"
      />
    </g>
  );
}

function renderStars(pts: Array<[number, number, number]>, color = '#FFF3C4') {
  return pts.map(([x, y, r], i) => (
    <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={0.45 + (i % 3) * 0.18} />
  ));
}

function renderScene(key: string) {
  switch (key) {
    case 'diwali':
      return (
        <>
          <circle cx="320" cy="110" r="95" fill="none" stroke="#F5D07A" strokeOpacity="0.18" strokeWidth="1.5" />
          <circle cx="320" cy="110" r="132" fill="none" stroke="#F5D07A" strokeOpacity="0.12" strokeWidth="1.5" strokeDasharray="5 7" />
          {renderStars([[92, 42, 2.5], [160, 28, 1.8], [238, 48, 2], [404, 38, 2.2], [488, 26, 2], [556, 54, 2.5], [512, 92, 1.6], [122, 94, 1.6]])}
          {renderDiya(185, 152, 0.85, 'd1')}
          {renderDiya(320, 146, 1.15, 'd2')}
          {renderDiya(455, 152, 0.85, 'd3')}
        </>
      );

    case 'holi':
      return (
        <>
          <circle cx="145" cy="95" r="78" fill="#E91E63" opacity="0.34" />
          <circle cx="255" cy="135" r="68" fill="#FF9800" opacity="0.38" />
          <circle cx="385" cy="86" r="82" fill="#00BCD4" opacity="0.3" />
          <circle cx="495" cy="130" r="72" fill="#FFC107" opacity="0.4" />
          <circle cx="325" cy="115" r="50" fill="#9C27B0" opacity="0.26" />
          {renderStars([[195, 42, 5], [220, 56, 3], [430, 44, 4.5], [462, 62, 2.8], [308, 38, 3.8], [116, 148, 4]], '#FFFFFF')}
        </>
      );

    case 'sankranti':
      return (
        <>
          <circle cx="148" cy="112" r="58" fill="#FFE082" opacity="0.26" />
          <circle cx="148" cy="112" r="36" fill="#FFD54F" />
          {/* Kites */}
          <path d="M350 74 Q320 120 280 215" fill="none" stroke="#FFF3D1" strokeOpacity="0.45" strokeWidth="1.5" />
          <path d="M350 40 L376 72 L350 104 L324 72 Z" fill="#E53935" />
          <path d="M350 40 L376 72 L350 72 Z" fill="#FFCA28" />
          <path d="M350 104 L340 116 L360 116 Z" fill="#FFCA28" />
          <path d="M492 98 Q468 145 450 220" fill="none" stroke="#FFF3D1" strokeOpacity="0.45" strokeWidth="1.5" />
          <path d="M492 66 L514 92 L492 118 L470 92 Z" fill="#26A69A" />
          <path d="M492 66 L514 92 L492 92 Z" fill="#FFF176" />
          <path d="M492 118 L484 128 L500 128 Z" fill="#FFF176" />
        </>
      );

    case 'navratri':
      return (
        <>
          <path d="M90 0 Q320 82 550 0" fill="none" stroke="#FFB300" strokeWidth="10" strokeDasharray="1 18" strokeLinecap="round" opacity="0.7" />
          <circle cx="320" cy="126" r="72" fill="none" stroke="#FFE082" strokeOpacity="0.28" strokeWidth="2" />
          <circle cx="320" cy="126" r="50" fill="none" stroke="#FFE082" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="4 6" />
          {/* Stylized Kalash */}
          <path d="M300 112 Q320 92 340 112 Z" fill="#81C784" />
          <circle cx="320" cy="100" r="10" fill="#A16535" />
          <path d="M294 114 L346 114 Q354 148 332 164 L308 164 Q286 148 294 114 Z" fill="#E5B95C" />
          <path d="M304 114 L336 114 L332 108 L308 108 Z" fill="#C84B31" />
        </>
      );

    case 'ganesh':
      return (
        <>
          <circle cx="320" cy="112" r="88" fill="#FFE082" opacity="0.16" />
          <circle cx="320" cy="112" r="62" fill="none" stroke="#F5D07A" strokeOpacity="0.45" strokeWidth="1.8" />
          {/* Lotus petals */}
          <path d="M320 56 Q342 94 320 132 Q298 94 320 56 Z" fill="#F6C453" opacity="0.9" />
          <path d="M286 126 Q296 86 320 132 Q294 140 286 126 Z" fill="#EF9A53" opacity="0.86" />
          <path d="M354 126 Q344 86 320 132 Q346 140 354 126 Z" fill="#EF9A53" opacity="0.86" />
          <path d="M258 140 Q282 118 320 140 Q290 156 258 140 Z" fill="#E5B95C" opacity="0.8" />
          <path d="M382 140 Q358 118 320 140 Q350 156 382 140 Z" fill="#E5B95C" opacity="0.8" />
          <circle cx="320" cy="166" r="4" fill="#FFF3D1" />
          <path d="M260 166 L306 166 M334 166 L380 166" stroke="#F5D07A" strokeOpacity="0.55" strokeWidth="1.5" />
        </>
      );

    case 'janmashtami':
      return (
        <>
          {renderStars([[90, 34, 2], [176, 56, 1.5], [260, 26, 2], [412, 32, 1.8], [520, 48, 2.2], [568, 86, 1.6], [116, 118, 1.6]])}
          {/* Glowing peacock feather */}
          <ellipse cx="428" cy="96" rx="34" ry="48" transform="rotate(24 428 96)" fill="#00897B" opacity="0.65" />
          <ellipse cx="428" cy="98" rx="22" ry="30" transform="rotate(24 428 98)" fill="#1E88E5" opacity="0.85" />
          <ellipse cx="428" cy="100" rx="12" ry="16" transform="rotate(24 428 100)" fill="#F9C74F" />
          <ellipse cx="428" cy="102" rx="7" ry="10" transform="rotate(24 428 102)" fill="#1A237E" />
          {/* Minimal flute */}
          <g transform="rotate(-14 295 142)">
            <rect x="155" y="136" width="275" height="12" rx="6" fill="#E5B95C" />
            {[210, 240, 270, 300, 330, 360].map((x) => (
              <circle key={x} cx={x} cy="142" r="2.8" fill="#3B2314" />
            ))}
          </g>
        </>
      );

    case 'shivratri':
      return (
        <>
          {renderStars([[86, 36, 1.8], [148, 72, 1.4], [218, 28, 2], [430, 34, 1.8], [504, 64, 2.2], [564, 38, 1.5]])}
          {/* Crescent moon */}
          <path d="M328 42a44 44 0 1 0 38 66a35 35 0 1 1-38-66Z" fill="#FFF3D1" opacity="0.92" />
          {/* Sacred Tripundra lines */}
          <g stroke="#E5E9F4" strokeWidth="4" strokeLinecap="round" opacity="0.72">
            <line x1="250" y1="146" x2="390" y2="146" />
            <line x1="262" y1="160" x2="378" y2="160" />
            <line x1="274" y1="174" x2="366" y2="174" />
          </g>
          <circle cx="320" cy="160" r="6" fill="#C84B31" />
        </>
      );

    case 'rakhi':
      return (
        <>
          <path d="M0 110 Q160 88 265 110 M375 110 Q480 132 640 110" fill="none" stroke="#F5C76B" strokeWidth="7" />
          <path d="M0 110 Q160 88 265 110 M375 110 Q480 132 640 110" fill="none" stroke="#D81B60" strokeWidth="2.5" strokeDasharray="8 6" />
          <circle cx="250" cy="110" r="8" fill="#FFF6DE" />
          <circle cx="390" cy="110" r="8" fill="#FFF6DE" />
          <circle cx="320" cy="110" r="54" fill="#F5D07A" opacity="0.22" />
          <circle cx="320" cy="110" r="42" fill="#E5B95C" stroke="#FFF6DE" strokeWidth="2.5" />
          <circle cx="320" cy="110" r="27" fill="#C84B31" />
          <circle cx="320" cy="110" r="12" fill="#FFE082" />
        </>
      );

    case 'eid':
      return (
        <>
          {renderStars([[92, 42, 2], [174, 28, 1.5], [244, 62, 1.8], [430, 38, 2.2], [516, 26, 1.8], [568, 72, 1.5]])}
          {/* Mosque dome silhouette */}
          <path d="M0 220 L0 176 L110 176 L110 156 Q160 98 210 156 L210 176 L430 176 L430 162 Q480 116 530 162 L530 176 L640 176 L640 220 Z" fill="#0B2E26" opacity="0.65" />
          {/* Crescent & star */}
          <path d="M332 42a38 38 0 1 0 32 58a30 30 0 1 1-32-58Z" fill="#F6D57A" />
          <polygon points="366,64 370,75 381,75 372,82 375,93 366,86 357,93 360,82 351,75 362,75" fill="#F6D57A" />
        </>
      );

    case 'republic':
    case 'independence':
      return (
        <>
          <path d="M0 0 L640 0 L640 82 Q440 118 220 72 Q90 48 0 88 Z" fill="#FF9933" opacity="0.88" />
          <path d="M0 142 Q180 100 380 146 Q520 176 640 132 L640 220 L0 220 Z" fill="#138808" opacity="0.88" />
          {/* Minimal 12-spoke Ashoka Chakra emblem */}
          <g transform="translate(320 110)">
            <circle r="32" fill="none" stroke="#000080" strokeWidth="3.2" />
            <circle r="5" fill="#000080" />
            {Array.from({ length: 12 }).map((_, i) => {
              const a = (i * Math.PI) / 6;
              return (
                <line
                  key={i}
                  x1="0"
                  y1="0"
                  x2={Math.cos(a) * 30}
                  y2={Math.sin(a) * 30}
                  stroke="#000080"
                  strokeWidth="1.4"
                />
              );
            })}
          </g>
        </>
      );

    case 'dussehra':
      return (
        <>
          <circle cx="320" cy="148" r="82" fill="#FFE082" opacity="0.22" />
          <circle cx="320" cy="148" r="54" fill="#FFCA28" opacity="0.85" />
          {/* Stylized golden bow & arrow */}
          <path d="M232 162 Q320 40 408 162" fill="none" stroke="#FFF3D1" strokeWidth="5" strokeLinecap="round" />
          <line x1="232" y1="162" x2="408" y2="162" stroke="#FFF3D1" strokeWidth="1.8" strokeOpacity="0.65" />
          <line x1="320" y1="172" x2="320" y2="38" stroke="#FFF3D1" strokeWidth="4" strokeLinecap="round" />
          <polygon points="320,26 310,46 330,46" fill="#FFE082" />
        </>
      );

    case 'chhath':
      return (
        <>
          <circle cx="320" cy="128" r="78" fill="#FFE082" opacity="0.3" />
          <circle cx="320" cy="128" r="46" fill="#FFC857" />
          {/* River horizon & shimmering sun reflection */}
          <rect x="0" y="138" width="640" height="82" fill="#6E281F" opacity="0.55" />
          <g stroke="#FFE082" strokeWidth="3" strokeLinecap="round" opacity="0.62">
            <line x1="264" y1="154" x2="376" y2="154" />
            <line x1="280" y1="168" x2="360" y2="168" />
            <line x1="296" y1="182" x2="344" y2="182" />
            <line x1="308" y1="196" x2="332" y2="196" />
          </g>
        </>
      );

    case 'onam':
      return (
        <>
          {/* Concentric Pookalam floral ring */}
          <circle cx="320" cy="110" r="88" fill="#1E7E5A" />
          <circle cx="320" cy="110" r="74" fill="#FF9800" stroke="#FFF8E1" strokeWidth="4" strokeDasharray="10 8" />
          <circle cx="320" cy="110" r="56" fill="#C84B31" />
          <circle cx="320" cy="110" r="40" fill="#FFD54F" stroke="#FFF8E1" strokeWidth="3" strokeDasharray="6 6" />
          <circle cx="320" cy="110" r="22" fill="#FFF8E1" />
          <circle cx="320" cy="110" r="10" fill="#E53935" />
        </>
      );

    case 'pongal':
      return (
        <>
          <circle cx="320" cy="70" r="56" fill="#FFE082" opacity="0.28" />
          <circle cx="320" cy="70" r="28" fill="#FFD54F" />
          {/* Overflowing Pongal pot */}
          <path d="M266 130 Q320 96 374 130 Q382 178 348 192 L292 192 Q258 178 266 130 Z" fill="#C45A32" />
          <ellipse cx="320" cy="126" rx="46" ry="12" fill="#FFFDF5" />
          <circle cx="294" cy="134" r="7" fill="#FFFDF5" />
          <circle cx="348" cy="136" r="6" fill="#FFFDF5" />
          <path d="M268 158 Q320 174 372 158" fill="none" stroke="#FFE082" strokeWidth="3" strokeDasharray="6 6" />
          {/* Sugarcane stalks */}
          <line x1="168" y1="220" x2="212" y2="38" stroke="#66BB6A" strokeWidth="9" strokeLinecap="round" opacity="0.82" />
          <line x1="472" y1="220" x2="428" y2="38" stroke="#66BB6A" strokeWidth="9" strokeLinecap="round" opacity="0.82" />
        </>
      );

    case 'ugadi':
      return (
        <>
          {/* Mango leaf toran garland */}
          <path d="M0 24 Q320 62 640 24" fill="none" stroke="#D98A1A" strokeWidth="3" />
          {[90, 155, 220, 285, 355, 420, 485, 550].map((x, idx) => (
            <path
              key={x}
              d={`M${x} ${32 + Math.sin(idx * 0.45) * 10} Q${x + 12} 66 ${x} 90 Q${x - 12} 66 ${x} ${32 + Math.sin(idx * 0.45) * 10} Z`}
              fill={idx % 2 === 0 ? '#2E7D32' : '#43A047'}
              opacity="0.88"
            />
          ))}
          <circle cx="320" cy="138" r="34" fill="#E5B95C" />
          <circle cx="320" cy="108" r="14" fill="#FFE082" />
        </>
      );

    case 'gurunanak':
      return (
        <>
          <circle cx="320" cy="110" r="88" fill="#FFE082" opacity="0.2" />
          <circle cx="320" cy="110" r="60" fill="none" stroke="#F5D07A" strokeWidth="2.5" strokeOpacity="0.65" />
          <circle cx="320" cy="110" r="34" fill="none" stroke="#F5D07A" strokeWidth="5" />
          <line x1="320" y1="54" x2="320" y2="166" stroke="#F5D07A" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M276 146 Q254 102 288 70" fill="none" stroke="#F5D07A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M364 146 Q386 102 352 70" fill="none" stroke="#F5D07A" strokeWidth="3.5" strokeLinecap="round" />
        </>
      );

    case 'christmas':
      return (
        <>
          {renderStars([[96, 40, 2], [176, 82, 1.5], [244, 34, 2.2], [412, 42, 1.8], [500, 68, 2.2], [568, 34, 1.6]], '#FFFFFF')}
          {/* Star */}
          <polygon points="320,26 326,44 345,44 330,55 335,72 320,61 305,72 310,55 295,44 314,44" fill="#FFE082" />
          {/* Layered minimal pines */}
          <polygon points="320,86 266,184 374,184" fill="#1B5E20" />
          <polygon points="320,104 252,198 388,198" fill="#2E7D32" />
          <polygon points="212,130 176,204 248,204" fill="#144519" opacity="0.82" />
          <polygon points="428,130 392,204 464,204" fill="#144519" opacity="0.82" />
        </>
      );

    case 'buddha':
    case 'mahavir':
      return (
        <>
          <circle cx="320" cy="96" r="68" fill="#FFF3D1" opacity="0.3" />
          <circle cx="320" cy="96" r="40" fill="#FFF5DA" />
          <circle cx="320" cy="96" r="24" fill="none" stroke="#D99B26" strokeWidth="2.5" strokeOpacity="0.65" />
          {/* Tranquil lotus */}
          <path d="M320 120 Q338 152 320 182 Q302 152 320 120 Z" fill="#F5C76B" />
          <path d="M276 174 Q292 138 320 182 Q290 190 276 174 Z" fill="#E5A93B" />
          <path d="M364 174 Q348 138 320 182 Q350 190 364 174 Z" fill="#E5A93B" />
        </>
      );

    default:
      return (
        <>
          <circle cx="320" cy="110" r="80" fill="none" stroke="#F5D07A" strokeOpacity="0.28" strokeWidth="1.8" />
          <circle cx="320" cy="110" r="52" fill="#F5D07A" opacity="0.18" />
          <circle cx="320" cy="110" r="22" fill="#FFE8B6" opacity="0.85" />
          {renderStars([[120, 50, 2], [200, 160, 1.8], [460, 48, 2.2], [520, 152, 1.8]])}
        </>
      );
  }
}

const PALETTES: Record<string, [string, string]> = {
  diwali: ['#4B1618', '#B84A24'],
  holi: ['#3A1C4E', '#7A2D6B'],
  sankranti: ['#1B5E8A', '#4FA3C7'],
  navratri: ['#6B1622', '#C84B31'],
  ganesh: ['#7B2819', '#C96A22'],
  janmashtami: ['#10183A', '#1F3B6E'],
  shivratri: ['#0F172A', '#28385C'],
  rakhi: ['#7A1D3D', '#C85A32'],
  eid: ['#0D3B32', '#1C6E58'],
  republic: ['#F5F7FA', '#E9EEF5'],
  independence: ['#F5F7FA', '#E9EEF5'],
  dussehra: ['#5E1B16', '#C85B24'],
  chhath: ['#66221C', '#D97B29'],
  onam: ['#FBF3DE', '#EEDCB3'],
  pongal: ['#C65A1E', '#E8A53A'],
  ugadi: ['#FFF5E0', '#F0DCB3'],
  gurunanak: ['#1A274A', '#433864'],
  christmas: ['#0D2136', '#183C46'],
  buddha: ['#2E2536', '#694C3F'],
  mahavir: ['#F9F1DF', '#E8D4AE'],
  default: ['#6E2419', '#B85A2B'],
};

/**
 * Full-bleed stylized lightweight inline SVG header banner for major Indian festivals.
 */
export function FestivalArtwork({
  artworkKey = 'default',
  title = 'Festival banner',
  className = '',
}: FestivalArtworkProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `md-fest-bg-${uid}`;
  const key = artworkKey in PALETTES ? artworkKey : 'default';
  const [from, to] = PALETTES[key];

  return (
    <svg
      viewBox="0 0 640 220"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={title}
      className={`block w-full h-36 sm:h-44 ${className}`}
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="640" height="220" fill={`url(#${gradId})`} />
      {renderScene(key)}
    </svg>
  );
}
