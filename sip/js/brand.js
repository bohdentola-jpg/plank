// Logo mark + wordmark.
import { html } from '../vendor/preact.js';

// Same silhouette as the launch animation's droplet.
export const DROP_PATH = 'M50 3C50 3 46.5 15 36 30C25.5 45 16 55.5 16 67C16 85 31 97 50 97C69 97 84 85 84 67C84 55.5 74.5 45 64 30C53.5 15 50 3 50 3Z';

/** The app-icon tile (rounded square, deep-water gradient, glossy droplet with a wave). */
export function AppIcon({ size = 64, radius = 0.235 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 100 100" aria-hidden="true" style=${`border-radius:${size * radius}px;box-shadow:0 6px 18px rgba(20,60,160,.28)`}>
    <defs>
      <linearGradient id="aibg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3FC5FF" /><stop offset="0.55" stop-color="#1E6BFF" /><stop offset="1" stop-color="#1238B8" /></linearGradient>
      <linearGradient id="aidrop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" /><stop offset="1" stop-color="#CDEFFF" /></linearGradient>
      <linearGradient id="aiwave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5FD0FF" /><stop offset="1" stop-color="#1E6BFF" /></linearGradient>
      <clipPath id="aiclip"><path transform="translate(18 14) scale(.64)" d=${DROP_PATH} /></clipPath>
    </defs>
    <rect width="100" height="100" fill="url(#aibg)" />
    <circle cx="20" cy="12" r="40" fill="#fff" opacity=".10" />
    <path transform="translate(18 14) scale(.64)" d=${DROP_PATH} fill="url(#aidrop)" />
    <g clip-path="url(#aiclip)">
      <path d="M10 60 Q22 54 34 60 T58 60 T82 60 T106 60 V100 H10Z" fill="url(#aiwave)" />
      <path d="M10 60 Q22 54 34 60 T58 60 T82 60 T106 60" fill="none" stroke="#fff" stroke-width="2" opacity=".7" />
    </g>
    <ellipse cx="40" cy="42" rx="3.4" ry="7.5" transform="rotate(28 40 42)" fill="#fff" opacity=".9" />
  </svg>`;
}

export function LogoMark({ size = 28, color = 'currentColor' }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="lmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent-2)" /><stop offset="1" stop-color="var(--accent)" /></linearGradient></defs>
    <path d=${DROP_PATH} fill=${color === 'currentColor' ? 'url(#lmg)' : color} />
    <path d="M24 66 Q37 59 50 66 T76 66" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85" />
  </svg>`;
}
