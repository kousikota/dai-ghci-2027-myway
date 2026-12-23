// Original SVG drawings for direction D, "Jungle Trail". All are decoration: hidden from
// screen readers, so the words around them carry the meaning.

/** Gaja the elephant, the students' guide. */
export function Gaja({ size = 110 }: { size?: number }) {
  return (
    <svg
      className="gaja"
      width={size}
      height={(size * 100) / 110}
      viewBox="0 0 110 100"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="24" cy="44" r="22" fill="#CED4DA" stroke="#1A2E1F" strokeWidth="3" />
      <circle cx="86" cy="44" r="22" fill="#CED4DA" stroke="#1A2E1F" strokeWidth="3" />
      <circle cx="24" cy="44" r="12" fill="#FFA8A8" />
      <circle cx="86" cy="44" r="12" fill="#FFA8A8" />
      <ellipse cx="55" cy="46" rx="28" ry="30" fill="#ADB5BD" stroke="#1A2E1F" strokeWidth="3" />
      <path
        d="M50 66 C48 82 54 92 64 94 C68 94 68 88 64 88 C58 86 58 78 60 66 Z"
        fill="#ADB5BD"
        stroke="#1A2E1F"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="42" r="4" fill="#1A2E1F" />
      <circle cx="65" cy="42" r="4" fill="#1A2E1F" />
      <path d="M40 22 Q55 10 70 22" stroke="#E8590C" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** The start page landscape: hills, a river, and a trail with three flags leading to a book. */
export function TrailScene() {
  return (
    <svg
      className="trail-scene"
      viewBox="0 0 1280 800"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="1280" height="800" fill="#DFF3FF" />
      <circle cx="1130" cy="120" r="58" fill="#FFD43B" />
      <g fill="#FFFFFF">
        <ellipse cx="900" cy="110" rx="70" ry="22" />
        <ellipse cx="940" cy="92" rx="44" ry="22" />
        <ellipse cx="700" cy="180" rx="50" ry="16" />
      </g>
      <path d="M0 470 Q300 370 640 450 T1280 410 V800 H0 Z" fill="#B2F2BB" />
      <path d="M0 590 Q360 500 720 580 T1280 560 V800 H0 Z" fill="#8CE99A" />
      <path
        d="M1240 800 C1180 720 1260 660 1200 600 S1120 520 1160 470"
        stroke="#74C0FC"
        strokeWidth="44"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M660 800 C720 700 900 730 940 620 S1000 490 1110 410"
        stroke="#FFF3BF"
        strokeWidth="30"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M660 800 C720 700 900 730 940 620 S1000 490 1110 410"
        stroke="#E8590C"
        strokeWidth="4"
        strokeDasharray="4 14"
        fill="none"
        strokeLinecap="round"
      />
      <g stroke="#1A2E1F" strokeWidth="4" strokeLinecap="round">
        <path d="M770 724 V650" />
        <path d="M944 610 V536" />
        <path d="M1040 480 V406" />
      </g>
      <path d="M770 650 L826 666 L770 682 Z" fill="#1C7ED6" stroke="#1A2E1F" strokeWidth="3" strokeLinejoin="round" />
      <path d="M944 536 L1000 552 L944 568 Z" fill="#FFD43B" stroke="#1A2E1F" strokeWidth="3" strokeLinejoin="round" />
      <path d="M1040 406 L1096 422 L1040 438 Z" fill="#AE3EC9" stroke="#1A2E1F" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="792" cy="666" r="6" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M966 546 l6 11 h-12 z" fill="none" stroke="#1A2E1F" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="1057" y="416" width="11" height="11" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      <path
        d="M1090 380 L1140 368 L1190 380 L1190 336 L1140 324 L1090 336 Z"
        fill="#FFFFFF"
        stroke="#1A2E1F"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M1140 324 V368" stroke="#1A2E1F" strokeWidth="3" />
      <path d="M1140 300 V312 M1112 308 L1118 318 M1168 308 L1162 318" stroke="#E8590C" strokeWidth="4" strokeLinecap="round" />
      <rect x="676" y="430" width="12" height="44" fill="#8B5E3C" />
      <circle cx="682" cy="420" r="30" fill="#2B8A3E" />
      <rect x="1216" y="380" width="10" height="40" fill="#8B5E3C" />
      <circle cx="1221" cy="372" r="26" fill="#2B8A3E" />
      <rect x="560" y="560" width="12" height="50" fill="#8B5E3C" />
      <circle cx="566" cy="548" r="34" fill="#2F9E44" />
      <circle cx="600" cy="566" r="22" fill="#2B8A3E" />
      <g fill="#FF8787">
        <circle cx="880" cy="760" r="6" />
        <circle cx="1010" cy="700" r="6" />
        <circle cx="700" cy="620" r="5" />
      </g>
    </svg>
  );
}

/** A low strip of rolling hills along the bottom of the area pages. It stretches to any width. */
export function Hills() {
  return (
    <svg className="hills" viewBox="0 0 1280 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M0 60 Q320 10 640 52 T1280 36 V120 H0 Z" fill="#B2F2BB" />
      <path d="M0 92 Q360 52 720 88 T1280 78 V120 H0 Z" fill="#8CE99A" />
    </svg>
  );
}
