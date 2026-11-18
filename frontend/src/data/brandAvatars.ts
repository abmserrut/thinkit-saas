const toDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export interface BrandAvatar {
  id: string;
  name: string;
  url: string;
}

export const BRAND_CARTOON_AVATARS: BrandAvatar[] = [
  {
    id: 'mr-neurona',
    name: 'Mr. Neurona',
    url: toDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#4f46e5"/>
      <circle cx="60" cy="22" r="7" fill="#34d399"/>
      <path d="M60 28v10M40 42l-10-10M80 42l10-10" stroke="#a5b4fc" stroke-width="4" stroke-linecap="round"/>
      <circle cx="60" cy="66" r="28" fill="#eef2ff" stroke="#312e81" stroke-width="4"/>
      <circle cx="50" cy="62" r="4.5" fill="#1e1b4b"/>
      <circle cx="70" cy="62" r="4.5" fill="#1e1b4b"/>
      <path d="M49 74c4 6 18 6 22 0" fill="none" stroke="#1e1b4b" stroke-width="4" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'lady-spark',
    name: 'Lady Spark',
    url: toDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#059669"/>
      <polygon points="60,12 67,30 86,30 71,41 77,58 60,47 43,58 49,41 34,30 53,30" fill="#fde047"/>
      <circle cx="60" cy="70" r="26" fill="#ecfdf5" stroke="#064e3b" stroke-width="4"/>
      <circle cx="51" cy="67" r="4" fill="#064e3b"/>
      <circle cx="69" cy="67" r="4" fill="#064e3b"/>
      <circle cx="44" cy="73" r="3" fill="#fb7185"/>
      <circle cx="76" cy="73" r="3" fill="#fb7185"/>
      <path d="M51 77c4 5 14 5 18 0" fill="none" stroke="#064e3b" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'mr-nodo',
    name: 'Mr. Nodo',
    url: toDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#0f172a"/>
      <circle cx="26" cy="30" r="6" fill="#38bdf8"/><circle cx="94" cy="30" r="6" fill="#34d399"/>
      <path d="M26 30L46 50M94 30L74 50" stroke="#6366f1" stroke-width="3.5"/>
      <rect x="34" y="42" width="52" height="48" rx="18" fill="#e0e7ff" stroke="#4f46e5" stroke-width="4"/>
      <rect x="41" y="57" width="15" height="11" rx="3" fill="#1e293b"/>
      <rect x="64" y="57" width="15" height="11" rx="3" fill="#1e293b"/>
      <line x1="56" y1="62" x2="64" y2="62" stroke="#1e293b" stroke-width="3"/>
      <path d="M50 77h20" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'mr-brain',
    name: 'Mr. Brain',
    url: toDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#6366f1"/>
      <path d="M34 55c-8-14 6-30 22-26 6-8 22-8 26 2 14-2 24 14 14 26 6 12-4 28-20 28H46c-14 0-20-16-12-30z" fill="#fbcfe8" stroke="#312e81" stroke-width="4"/>
      <path d="M60 32v18" stroke="#be185d" stroke-width="3" stroke-linecap="round"/>
      <circle cx="50" cy="60" r="4" fill="#1e1b4b"/>
      <circle cx="70" cy="60" r="4" fill="#1e1b4b"/>
      <path d="M52 72c4 4 12 4 16 0" fill="none" stroke="#1e1b4b" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'lady-think',
    name: 'Lady Think',
    url: toDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#0d9488"/>
      <circle cx="60" cy="62" r="28" fill="#fef3c7" stroke="#134e4a" stroke-width="4"/>
      <path d="M32 54c4-20 52-20 56 0" fill="#4f46e5"/>
      <path d="M46 60c2-3 6-3 8 0M66 60c2-3 6-3 8 0" fill="none" stroke="#134e4a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M52 74c5 4 11 4 16 0" fill="none" stroke="#134e4a" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="88" cy="28" r="7" fill="#fde047"/>
    </svg>`),
  },
  {
    id: 'angry-thought',
    name: 'Angry Thought',
    url: toDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#e11d48"/>
      <path d="M32 68c-8-12 2-32 18-32 4-10 22-12 28-2 14-2 24 14 14 28 4 14-8 26-22 26H48c-12 0-20-8-16-20z" fill="#fff1f2" stroke="#4c0519" stroke-width="4"/>
      <path d="M42 54l12 5M78 54l-12 5" stroke="#4c0519" stroke-width="4" stroke-linecap="round"/>
      <circle cx="49" cy="63" r="3.5" fill="#4c0519"/>
      <circle cx="71" cy="63" r="3.5" fill="#4c0519"/>
      <path d="M50 77c4-5 16-5 20 0" fill="none" stroke="#4c0519" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`),
  },
];