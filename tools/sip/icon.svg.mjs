// Sip app icon, as an SVG string. full=true → full-bleed square (iOS/maskable); otherwise rounded.
export function iconSVG({ full = true, pad = 0 } = {}) {
  const D = 'M50 3C50 3 46.5 15 36 30C25.5 45 16 55.5 16 67C16 85 31 97 50 97C69 97 84 85 84 67C84 55.5 74.5 45 64 30C53.5 15 50 3 50 3Z';
  const s = 6.1 * (1 - pad), tx = 512 - 50 * s, ty = 530 - 50 * s;
  const r = full ? 0 : 228;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bg" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#55D6FF"/><stop offset="0.5" stop-color="#1E6BFF"/><stop offset="1" stop-color="#1131A8"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.22" cy="0.08" r="0.75"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="drop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D3EFFF"/></linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6FD8FF"/><stop offset="1" stop-color="#2A7BFF"/></linearGradient>
    <clipPath id="dc"><path d="${D}"/></clipPath>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="22" stdDeviation="26" flood-color="#06205E" flood-opacity=".38"/></filter>
    <clipPath id="tile"><rect width="1024" height="1024" rx="${r}"/></clipPath>
  </defs>
  <g clip-path="url(#tile)">
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <rect width="1024" height="1024" fill="url(#glow)"/>
    <path d="M-20 860 Q 160 800 340 860 T 700 860 T 1060 860 V1100 H-20Z" fill="#fff" opacity=".07"/>
    <path d="M-20 920 Q 160 870 340 920 T 700 920 T 1060 920 V1100 H-20Z" fill="#fff" opacity=".06"/>
    <g filter="url(#sh)"><path transform="translate(${tx} ${ty}) scale(${s})" d="${D}" fill="url(#drop)"/></g>
    <g clip-path="url(#dc)" transform="translate(${tx} ${ty}) scale(${s})">
      <path d="M0 74 Q 12.5 69 25 74 T 50 74 T 75 74 T 100 74 V110 H0Z" fill="url(#water)"/>
      <path d="M0 74 Q 12.5 69 25 74 T 50 74 T 75 74 T 100 74" fill="none" stroke="#fff" stroke-width="1.4" opacity=".85"/>
    </g>
    <g transform="translate(${tx} ${ty}) scale(${s})">
      <ellipse cx="39.5" cy="58.5" rx="4.6" ry="5.8" fill="#0B1B33"/>
      <ellipse cx="60.5" cy="58.5" rx="4.6" ry="5.8" fill="#0B1B33"/>
      <circle cx="38.2" cy="56.6" r="1.7" fill="#fff"/>
      <circle cx="59.2" cy="56.6" r="1.7" fill="#fff"/>
      <ellipse cx="31" cy="66" rx="4" ry="2.3" fill="#FF6F91" opacity=".45"/>
      <ellipse cx="69" cy="66" rx="4" ry="2.3" fill="#FF6F91" opacity=".45"/>
      <path d="M44.5 65.5 Q50 70 55.5 65.5" fill="none" stroke="#0B1B33" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="33" cy="40" rx="3" ry="7.5" transform="rotate(30 33 40)" fill="#fff" opacity=".95"/>
    </g>
  </g>
</svg>`;
}
