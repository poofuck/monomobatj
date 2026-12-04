import React from 'react';

interface BrandLogoProps {
  brandId?: string;
  name: string;
  size?: number;
  className?: string;
}

interface BrandVisual {
  bg: string;
  fg: string;
  render: (fg: string) => React.ReactNode;
}

const BRAND_VISUALS: Record<string, BrandVisual> = {
  // === TAJIKISTAN BRANDS ===
  siyoma: {
    bg: '#0284C7',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M12 5C15 9.1 17 11.7 17 14.2C17 16.9 14.8 19 12 19C9.2 19 7 16.9 7 14.2C7 11.7 9 9.1 12 5Z"
          fill={fg}
        />
        <path d="M9.1 15.3L11.4 12L13 14.1L14.3 12.6L15.7 15.3H9.1Z" fill="#0284C7" />
        <path d="M10.7 13L11.4 12L12.1 13H10.7Z" fill="#E0F2FE" />
      </>
    ),
  },
  paykar: {
    bg: '#009944',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M7.2 17V8.2H16.8V17H14.2V10.6H9.8V17H7.2Z"
          fill={fg}
        />
        <path
          d="M12.2 6.6C13.8 5.2 16 5.2 17.2 6.6C15.6 7.5 13.7 7.6 12.2 6.6Z"
          fill="#BEF264"
        />
      </>
    ),
  },
  tcell: {
    bg: '#6C2C91',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M5.6 7.8C5.6 6.5 6.7 5.6 8 5.6H16C17.3 5.6 18.4 6.5 18.4 7.8V13.8C18.4 15.1 17.3 16 16 16H11.2L8 18.4V16C6.7 16 5.6 15.1 5.6 13.8V7.8Z"
          fill={fg}
        />
        <path
          d="M8.8 8.7H15.2M12 8.7V13.9"
          stroke="#6C2C91"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </>
    ),
  },
  babilon: {
    bg: '#D91F26',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M7.6 6.8H13C14.7 6.8 15.8 7.7 15.8 9.1C15.8 10.2 15.1 11 14 11.4C15.4 11.7 16.3 12.7 16.3 14.1C16.3 15.8 15 17 13 17H7.6V6.8Z"
          stroke={fg}
          strokeWidth="2.1"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M7.6 11.6H13.4" stroke={fg} strokeWidth="2" strokeLinecap="round" />
        <path d="M16.2 7.2C17.4 7.8 18.2 9 18.2 10.4" stroke="#FBBF24" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  alif: {
    bg: '#23B563',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M15.4 6.6C12.2 7.2 9.4 9.8 8.8 13.4C8.4 15.8 9.8 17.4 12.1 17.4C14.4 17.4 15.8 15.8 15.8 13.3V6.6H15.4Z"
          stroke={fg}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="15.8" cy="17.2" r="1.3" fill={fg} />
      </>
    ),
  },
  dushanbecity: {
    bg: '#14234B',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="4.5" y="16.8" width="15" height="1.7" rx="0.85" fill="#38BDF8" />
        <text
          x="12"
          y="14.6"
          textAnchor="middle"
          fill={fg}
          fontSize="9.8"
          fontWeight="900"
          letterSpacing="0.02em"
          fontFamily="Manrope, sans-serif"
        >
          DC
        </text>
      </>
    ),
  },
  somonair: {
    bg: '#003882',
    fg: '#F59E0B',
    render: (fg) => (
      <>
        <path
          d="M6.8 11.2L8.4 7.4L10.6 9.8L12 6.6L13.4 9.8L15.6 7.4L17.2 11.2H6.8Z"
          fill={fg}
        />
        <path
          d="M6 15.8C9.4 14.3 13.4 13.4 18 13.2C15.8 15.5 12.6 17.1 8.4 17.6L6 15.8Z"
          fill="#FFFFFF"
        />
      </>
    ),
  },
  barqitojik: {
    bg: '#0B4F8A',
    fg: '#FACC15',
    render: (fg) => (
      <>
        <path
          d="M13.2 5.4L7.8 12.6H11.6L10.8 17.6L16.2 10.4H12.4L13.2 5.4Z"
          fill={fg}
        />
        <path
          d="M6.2 18.2C8.4 17 10.4 17 12 18.2C13.6 19.4 15.6 19.4 17.8 18.2"
          stroke="#7DD3FC"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  eskhata: {
    bg: '#23A3DC',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M15.4 7.4C14.1 6.5 12.4 6.2 10.7 6.8C8 7.7 6.6 10.6 7.5 13.4C8.4 16.2 11.4 17.7 14.2 16.8C15.2 16.5 16 15.9 16.6 15.1C14.3 15.6 11.9 14.2 11.2 11.9C10.5 9.6 11.8 7.3 14.1 6.7C14.6 6.6 15 6.9 15.4 7.4Z"
          fill="#F4C467"
        />
        <path
          d="M12.2 10.2H16.6M12.2 12.5H15.8"
          stroke={fg}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </>
    ),
  },
  talco: {
    bg: '#1E4D8C',
    fg: '#E2E8F0',
    render: (fg) => (
      <>
        <polygon
          points="12,5.6 17.6,8.8 17.6,15.2 12,18.4 6.4,15.2 6.4,8.8"
          stroke={fg}
          strokeWidth="1.9"
          fill="#0F2D59"
        />
        <text
          x="12"
          y="14.7"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="7.6"
          fontWeight="900"
          fontFamily="Manrope, sans-serif"
        >
          Al
        </text>
      </>
    ),
  },
  megafontj: {
    bg: '#00B956',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.8" stroke={fg} strokeWidth="1.5" fill="none" />
        <circle cx="9.6" cy="12" r="1.7" fill={fg} />
        <circle cx="14.4" cy="9.6" r="1.45" fill="#731982" />
        <circle cx="14.4" cy="14.4" r="1.45" fill={fg} />
      </>
    ),
  },
  zetmobile: {
    bg: '#4F46E5',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M7.5 7.5H16.5L7.5 16.5H16.5"
        stroke={fg}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    ),
  },
  orienbank: {
    bg: '#991B1B',
    fg: '#FCD34D',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.6" stroke={fg} strokeWidth="2.2" fill="none" />
        <circle cx="12" cy="12" r="2" fill={fg} />
      </>
    ),
  },
  amid: {
    bg: '#15803D',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M6.8 16.8L11.6 6.8H13.4L17.6 16.8H15L14.1 14.4H10.1L9.2 16.8H6.8ZM10.8 12.4H13.4L12.1 9.1L10.8 12.4Z"
          fill={fg}
        />
        <circle cx="16.4" cy="7.4" r="1.6" fill="#FACC15" />
      </>
    ),
  },
  obizulol: {
    bg: '#0284C7',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M6.2 10.2C8.2 8.8 10.2 8.8 12 10.2C13.8 11.6 15.8 11.6 17.8 10.2"
          stroke={fg}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M6.2 14.4C8.2 13 10.2 13 12 14.4C13.8 15.8 15.8 15.8 17.8 14.4"
          stroke={fg}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  somontj: {
    bg: '#F97316',
    fg: '#FFFFFF',
    render: (fg) => (
      <text
        x="12"
        y="15.7"
        textAnchor="middle"
        fill={fg}
        fontSize="10.2"
        fontWeight="800"
        fontFamily="Manrope, sans-serif"
      >
        S.tj
      </text>
    ),
  },
  spitamen: {
    bg: '#115E59',
    fg: '#FDE68A',
    render: (fg) => (
      <path
        d="M12 6L17.2 8.2V12.4C17.2 15.4 14.9 17.3 12 18.2C9.1 17.3 6.8 15.4 6.8 12.4V8.2L12 6Z"
        stroke={fg}
        strokeWidth="1.9"
        fill="none"
      />
    ),
  },

  // === GLOBAL TOP-TIER BRANDS ===
  mcdonalds: {
    bg: '#DA291C',
    fg: '#FFC72C',
    render: (fg) => (
      <path
        d="M5.5 17C6.1 10.8 7.6 7.5 9.4 7.5C10.9 7.5 11.8 10 12 13.2C12.2 10 13.1 7.5 14.6 7.5C16.4 7.5 17.9 10.8 18.5 17"
        stroke={fg}
        strokeWidth="2.3"
        strokeLinecap="round"
        fill="none"
      />
    ),
  },
  aliexpress: {
    bg: '#FF4747',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6.5" y="9" width="11" height="8.5" rx="2.2" stroke={fg} strokeWidth="1.8" fill="none" />
        <path d="M9.2 9V7.8C9.2 6.4 10.5 5.4 12 5.4C13.5 5.4 14.8 6.4 14.8 7.8V9" stroke={fg} strokeWidth="1.7" fill="none" />
        <path d="M9.6 13.2C10.6 14.5 13.4 14.5 14.4 13.2" stroke={fg} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  amazon: {
    bg: '#131921',
    fg: '#FF9900',
    render: (fg) => (
      <>
        <text x="12" y="13.8" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="Manrope, sans-serif">
          a
        </text>
        <path d="M6.8 15.8C9.8 18 14.3 18 17.2 15.6" stroke={fg} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M15.6 15.2L17.6 15.4L16.9 17.3" stroke={fg} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  starlink: {
    bg: '#0F172A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M5.8 16.5C8.5 11.4 13.2 8.2 18.2 7.2" stroke={fg} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <circle cx="17.5" cy="7.5" r="1.5" fill="#38BDF8" />
        <path d="M8.5 16.8C10.8 13.4 13.8 11.4 17.2 10.8" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  adidas: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.2 16.8L8.4 13L10.3 16.8H6.2Z" fill={fg} />
        <path d="M10.4 16.8L13.1 10.4L15.1 16.8H10.4Z" fill={fg} />
        <path d="M14.7 16.8L17.6 7.8L19.4 16.8H14.7Z" fill={fg} />
      </>
    ),
  },
  nike: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M6.4 13.4C5.4 15 6.4 16.7 8.7 15.8L18.4 10.4L9.7 13.6C8.5 14 7.7 13.4 8.2 12C7.4 12.4 6.8 12.9 6.4 13.4Z"
        fill={fg}
      />
    ),
  },
  zara: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.5 7.5H16.5L7.5 16.5H16.5" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  spotify: {
    bg: '#1DB954',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7 9.6C10.4 8.5 14.2 8.7 17.2 10.2" stroke={fg} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M7.8 12.5C10.6 11.7 13.7 11.9 16.3 13.1" stroke={fg} strokeWidth="1.7" strokeLinecap="round" fill="none" />
        <path d="M8.7 15.2C10.9 14.7 13.3 14.8 15.2 15.8" stroke={fg} strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  netflix: {
    bg: '#141414',
    fg: '#E50914',
    render: (fg) => (
      <path d="M8 17.5V6.5L16 17.5V6.5" stroke={fg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  youtube: {
    bg: '#FF0000',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M10 8.6L16.2 12L10 15.4V8.6Z" fill={fg} />
    ),
  },
  visa: {
    bg: '#1A1F71',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.5 8.5L10.6 16.5H12.8L17.5 8.5H15L11.8 14.4L9.2 8.5H6.5Z" fill={fg} />
        <rect x="6" y="7.5" width="3.5" height="1.6" fill="#F7B600" />
      </>
    ),
  },
  toyota: {
    bg: '#EB0A1E',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7" ry="4.8" stroke={fg} strokeWidth="1.5" fill="none" />
        <ellipse cx="12" cy="12" rx="2.3" ry="4.5" stroke={fg} strokeWidth="1.4" fill="none" />
        <ellipse cx="12" cy="10.2" rx="4.8" ry="1.8" stroke={fg} strokeWidth="1.4" fill="none" />
      </>
    ),
  },
  mercedes: {
    bg: '#0F172A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.8" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M12 5.8V12M12 12L6.8 15.6M12 12L17.2 15.6" stroke={fg} strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  tesla: {
    bg: '#CC0000',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.2 8.2C9.5 7 14.5 7 17.8 8.2" stroke={fg} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M7.5 9.8H16.5L12 17.5L11.2 10.6" stroke={fg} strokeWidth="1.7" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  google: {
    bg: '#FFFFFF',
    fg: '#4285F4',
    render: () => (
      <>
        <path d="M17.4 12.2C17.4 11.7 17.3 11.3 17.2 10.9H12V13.2H15C14.8 14 14.3 14.7 13.6 15.1V16.7H15.7C16.8 15.6 17.4 14.1 17.4 12.2Z" fill="#4285F4" />
        <path d="M12 17.7C13.5 17.7 14.8 17.2 15.7 16.7L13.6 15.1C13.1 15.4 12.6 15.6 12 15.6C10.5 15.6 9.3 14.6 8.9 13.3H6.8V14.9C7.7 16.6 9.7 17.7 12 17.7Z" fill="#34A853" />
        <path d="M8.9 13.3C8.7 12.9 8.7 12.5 8.7 12C8.7 11.5 8.7 11.1 8.9 10.7V9.1H6.8C6.3 10 6.1 11 6.1 12C6.1 13 6.3 14 6.8 14.9L8.9 13.3Z" fill="#FBBC05" />
        <path d="M12 8.4C12.8 8.4 13.6 8.7 14.2 9.2L15.8 7.6C14.8 6.7 13.5 6.2 12 6.2C9.7 6.2 7.7 7.4 6.8 9.1L8.9 10.7C9.3 9.4 10.5 8.4 12 8.4Z" fill="#EA4335" />
      </>
    ),
  },
  apple: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M14.9 12.4C14.9 10.9 16.1 10.1 16.2 10C15.5 9 14.3 8.8 13.9 8.8C12.9 8.7 12 9.4 11.5 9.4C11 9.4 10.2 8.8 9.4 8.8C8.3 8.8 7.3 9.5 6.8 10.5C5.7 12.4 6.5 15.2 7.6 16.8C8.1 17.5 8.8 18.4 9.6 18.3C10.4 18.3 10.7 17.8 11.7 17.8C12.7 17.8 12.9 18.3 13.8 18.3C14.6 18.3 15.2 17.5 15.7 16.8C16.3 15.9 16.6 15 16.6 14.9C16.6 14.9 14.9 14.2 14.9 12.4Z"
          fill={fg}
        />
        <path d="M13.5 7.4C14 6.8 14.3 6 14.2 5.2C13.4 5.3 12.6 5.7 12.1 6.3C11.7 6.8 11.4 7.6 11.5 8.4C12.3 8.4 13.1 8 13.5 7.4Z" fill={fg} />
      </>
    ),
  },
  lufthansa: {
    bg: '#05164D',
    fg: '#FFAD00',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.8" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M7.5 13.2L16.5 9.5L13 13.2L15.5 14.8L7.5 13.2Z" fill={fg} />
      </>
    ),
  },
  qatarair: {
    bg: '#5C0632',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M7 16.2C8.4 12.8 11.2 10.4 16.5 8.2C13.8 11.2 12.4 13.5 11.8 16.2H7ZM12.8 8.8C13.9 7.8 15.4 7 17.4 6.5"
        stroke={fg}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    ),
  },
  emirates: {
    bg: '#D71921',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.5 15.5C9.2 14.5 14.2 14.5 17.5 15.5M8.5 11.8H15.5M9.5 8.6H14.5" stroke={fg} strokeWidth="1.9" strokeLinecap="round" fill="none" />
    ),
  },
  spacex: {
    bg: '#0B1120',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7 7.8L15.8 16.4" stroke={fg} strokeWidth="2.1" strokeLinecap="round" />
        <path d="M7.2 16.6C10.2 12.4 14 9.2 18.2 7" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      </>
    ),
  },

  // === RESERVE GLOBAL BRANDS ===
  nvidia: {
    bg: '#76B900',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M5.8 12C7.6 8.8 10.2 7.6 13.2 8.2C15.8 8.7 17.5 10.5 18.2 12C16.4 15 13.8 16.2 10.8 15.6C9.2 15.3 8 14.2 7.5 12.8C9.2 14 11.8 14.2 13.8 12.4C12.4 11 10.2 10.8 8.5 12"
        stroke={fg}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    ),
  },
  microsoft: {
    bg: '#FFFFFF',
    fg: '#111827',
    render: () => (
      <>
        <rect x="6.5" y="6.5" width="4.8" height="4.8" rx="0.6" fill="#F25022" />
        <rect x="12.7" y="6.5" width="4.8" height="4.8" rx="0.6" fill="#7FBA00" />
        <rect x="6.5" y="12.7" width="4.8" height="4.8" rx="0.6" fill="#00A4EF" />
        <rect x="12.7" y="12.7" width="4.8" height="4.8" rx="0.6" fill="#FFB900" />
      </>
    ),
  },
  openai: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.6" stroke={fg} strokeWidth="1.6" fill="none" />
        <polygon points="12,8.4 15.1,10.2 15.1,13.8 12,15.6 8.9,13.8 8.9,10.2" stroke={fg} strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  samsung: {
    bg: '#1428A0',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7.2" ry="4.4" stroke={fg} strokeWidth="1.5" fill="none" transform="rotate(-14 12 12)" />
        <text x="12" y="14.6" textAnchor="middle" fill={fg} fontSize="8.2" fontWeight="800" fontFamily="Manrope, sans-serif">
          S
        </text>
      </>
    ),
  },
  cocacola: {
    bg: '#F40009',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M5.8 13.6C8.8 10.6 13 10.6 18.2 13.4M6.4 15.4C10.2 12.8 14 12.8 17.6 15.2"
        stroke={fg}
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    ),
  },
  meta: {
    bg: '#0866FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M6.8 14.2C6.8 10.8 8.6 8.8 10.2 8.8C11.7 8.8 12.6 11 13.8 13.2C14.7 14.8 15.5 15.4 16.3 15.4C17.2 15.4 17.8 14.6 17.8 13.5C17.8 10.6 15.9 8.8 14.2 8.8C12.7 8.8 11.7 10.8 10.5 13C9.6 14.6 8.8 15.4 8 15.4C7.2 15.4 6.8 14.9 6.8 14.2Z"
        stroke={fg}
        strokeWidth="1.8"
        fill="none"
      />
    ),
  },
  mastercard: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: () => (
      <>
        <circle cx="9.6" cy="12" r="4.6" fill="#EB001B" />
        <circle cx="14.4" cy="12" r="4.6" fill="#F79E1B" fillOpacity="0.9" />
      </>
    ),
  },
  disney: {
    bg: '#113CCF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.5 11.2C9.2 7.6 14.8 7.6 17.5 11.2" stroke={fg} strokeWidth="1.7" strokeLinecap="round" fill="none" />
        <text x="12" y="16.5" textAnchor="middle" fill={fg} fontSize="9.5" fontWeight="800" fontFamily="Manrope, sans-serif">
          D+
        </text>
      </>
    ),
  },
  ferrari: {
    bg: '#FFD600',
    fg: '#111827',
    render: (fg) => (
      <>
        <rect x="6.5" y="5.6" width="11" height="1.8" rx="0.8" fill="#16A34A" />
        <rect x="6.5" y="7.6" width="11" height="1.5" rx="0.5" fill="#DC2626" />
        <path d="M9.5 17.2L11.5 10.8L14.8 12.2L12.6 14.2L14.5 17.2H9.5Z" fill={fg} />
      </>
    ),
  },
  rolex: {
    bg: '#006039',
    fg: '#D4AF37',
    render: (fg) => (
      <path
        d="M6.8 16.4H17.2L18 9.8L14.6 12.5L12 7.8L9.4 12.5L6 9.8L6.8 16.4Z"
        fill={fg}
      />
    ),
  },
  lv: {
    bg: '#4A3222',
    fg: '#E7C888',
    render: (fg) => (
      <text x="12" y="15.5" textAnchor="middle" fill={fg} fontSize="10.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        LV
      </text>
    ),
  },
  starbucks: {
    bg: '#00704A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="7.5" stroke={fg} strokeWidth="1.6" fill="none" />
        <path d="M12 6.6L13.3 10.2H17L14 12.4L15.1 16L12 13.8L8.9 16L10 12.4L7 10.2H10.7L12 6.6Z" fill={fg} />
      </>
    ),
  },
  porsche: {
    bg: '#18181B',
    fg: '#F59E0B',
    render: (fg) => (
      <>
        <path d="M7.2 6.5H16.8V12.5C16.8 15.4 14.8 17.2 12 18C9.2 17.2 7.2 15.4 7.2 12.5V6.5Z" stroke={fg} strokeWidth="1.7" fill="none" />
        <path d="M12 6.5V17.6M7.4 11.8H16.6" stroke="#DC2626" strokeWidth="1.4" />
      </>
    ),
  },
  bmw: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: () => (
      <>
        <circle cx="12" cy="12" r="6.4" stroke="#E2E8F0" strokeWidth="1.4" fill="none" />
        <path d="M12 6.4A5.6 5.6 0 0 1 17.6 12H12V6.4Z" fill="#FFFFFF" />
        <path d="M12 6.4A5.6 5.6 0 0 0 6.4 12H12V6.4Z" fill="#0066B1" />
        <path d="M12 17.6A5.6 5.6 0 0 1 6.4 12H12V17.6Z" fill="#FFFFFF" />
        <path d="M12 17.6A5.6 5.6 0 0 0 17.6 12H12V17.6Z" fill="#0066B1" />
      </>
    ),
  },
  sony: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="14.8" textAnchor="middle" fill={fg} fontSize="6.6" fontWeight="800" letterSpacing="0.06em" fontFamily="Manrope, sans-serif">
        SONY
      </text>
    ),
  },
  paypal: {
    bg: '#003087',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M8.4 17V7.2H13C14.8 7.2 15.8 8.3 15.6 10C15.4 11.7 14.2 12.6 12.4 12.6H10.5L9.8 17H8.4Z" fill={fg} />
        <path d="M11.6 17L12.6 11H15.2C16.6 11 17.3 11.8 17.1 13.1C16.9 14.3 16 15 14.6 15H13.1L12.8 17H11.6Z" fill="#009CDE" />
      </>
    ),
  },
  stripe: {
    bg: '#635BFF',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16" textAnchor="middle" fill={fg} fontSize="12.5" fontWeight="800" fontFamily="Manrope, sans-serif">
        S
      </text>
    ),
  },
  aws: {
    bg: '#232F3E',
    fg: '#FF9900',
    render: (fg) => (
      <>
        <text x="12" y="13.2" textAnchor="middle" fill="#FFFFFF" fontSize="7.8" fontWeight="800" fontFamily="Manrope, sans-serif">
          AWS
        </text>
        <path d="M7.2 15.5C10.2 17.5 13.8 17.5 16.8 15.5" stroke={fg} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  shell: {
    bg: '#FFD500',
    fg: '#DD1D21',
    render: (fg) => (
      <path
        d="M12 6.8C8.2 6.8 6.2 9.8 6.8 13.2L8.8 16.8H15.2L17.2 13.2C17.8 9.8 15.8 6.8 12 6.8Z"
        stroke={fg}
        strokeWidth="2"
        fill="none"
      />
    ),
  },
  telegram: {
    bg: '#26A5E4',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M17.5 7.2L6.2 11.6L10.5 13.1L15.4 9.5L11.8 14L15.6 16.8L17.5 7.2Z" fill={fg} />
    ),
  },
  alibaba: {
    bg: '#FF6A00',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M6.2 14.2C6.2 10.6 9 8.2 12.4 8.2C15.5 8.2 17.8 10.2 17.8 12.8C17.8 14.9 16.2 16.2 14.2 16.2C12.2 16.2 11 14.8 10.4 13.1C9.5 14.8 7.8 15.8 6.2 14.2Z"
        stroke={fg}
        strokeWidth="2"
        fill="none"
      />
    ),
  },
  ebay: {
    bg: '#FFFFFF',
    fg: '#E53238',
    render: () => (
      <g fontSize="8.8" fontWeight="800" fontFamily="Manrope, sans-serif" textAnchor="middle">
        <text x="6.5" y="15" fill="#E53238">e</text>
        <text x="11.2" y="15" fill="#0064D2">b</text>
        <text x="16" y="15" fill="#86B817">y</text>
      </g>
    ),
  },
  vodafone: {
    bg: '#E60000',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M13.8 7C10.8 7.5 8.8 10 8.8 12.8C8.8 15.2 10.6 16.8 12.8 16.8C14.8 16.8 16.2 15.4 16.2 13.5C16.2 11.7 14.9 10.5 13.1 10.5C12.3 10.5 11.7 10.7 11.3 11C11.6 9.3 12.5 8 13.8 7Z"
        fill={fg}
      />
    ),
  },
  delta: {
    bg: '#003366',
    fg: '#E31837',
    render: (fg) => <path d="M12 6.2L18 16.8H6L12 6.2Z" fill={fg} />,
  },
  jetbrains: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6" y="15.5" width="7" height="1.8" rx="0.9" fill="#FF318C" />
        <text x="12" y="13.2" textAnchor="middle" fill={fg} fontSize="9.5" fontWeight="800" fontFamily="Manrope, sans-serif">
          JB
        </text>
      </>
    ),
  },
  att: {
    bg: '#00A8E0',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.8" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M5.8 9.8H18.2M5.4 12.4H18.6M6.4 15H17.6" stroke={fg} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  tmobile: {
    bg: '#E20074',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.5 7.5H16.5M12 7.5V16.8" stroke={fg} strokeWidth="2.5" strokeLinecap="round" />
        <rect x="6.5" y="12" width="2" height="2" fill={fg} />
        <rect x="15.5" y="12" width="2" height="2" fill={fg} />
      </>
    ),
  },

  // === NEW GLOBAL BRANDS (SSS .. D) ===
  tsmc: {
    bg: '#B91C1C',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="7" y="7" width="10" height="10" rx="2" stroke={fg} strokeWidth="1.7" fill="none" />
        <path d="M9.5 4.8V7M14.5 4.8V7M9.5 17V19.2M14.5 17V19.2M4.8 9.5H7M4.8 14.5H7M17 9.5H19.2M17 14.5H19.2" stroke={fg} strokeWidth="1.4" strokeLinecap="round" />
        <rect x="10" y="10" width="4" height="4" rx="0.8" fill={fg} />
      </>
    ),
  },
  jpmorgan: {
    bg: '#1E293B',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        JPM
      </text>
    ),
  },
  berkshire: {
    bg: '#1E3A5F',
    fg: '#FDE68A',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="10" fontWeight="800" fontFamily="Manrope, sans-serif">
        BH
      </text>
    ),
  },
  aramco: {
    bg: '#006847',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.6" stroke={fg} strokeWidth="1.6" fill="none" />
        <path d="M8.4 13.8C9.8 10.2 12.2 8.6 15.8 8.2C14.8 11.8 12.6 14.2 8.4 13.8Z" fill="#38BDF8" />
      </>
    ),
  },
  intel: {
    bg: '#0068B5',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="8.8" fontWeight="800" fontFamily="Manrope, sans-serif">
          intel
        </text>
        <rect x="17.2" y="7.2" width="2" height="2" rx="0.4" fill="#38BDF8" />
      </>
    ),
  },
  amd: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.5 7.5H16.5V16.5L13.5 13.5V10.5H10.5L7.5 7.5ZM7.5 11.2V16.5H12.8L10.3 14H10V13.7L7.5 11.2Z" fill={fg} />
    ),
  },
  oracle: {
    bg: '#C74634',
    fg: '#FFFFFF',
    render: (fg) => (
      <rect x="5.8" y="8.8" width="12.4" height="6.4" rx="3.2" stroke={fg} strokeWidth="2.1" fill="none" />
    ),
  },
  uber: {
    bg: '#0F172A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="8.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        Uber
      </text>
    ),
  },
  airbnb: {
    bg: '#FF5A5F',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M12 6.4C14.4 9.8 16.5 12.8 16.5 14.8C16.5 16.4 15.2 17.4 13.8 17.4C12.8 17.4 12.2 16.8 12 16.1C11.8 16.8 11.2 17.4 10.2 17.4C8.8 17.4 7.5 16.4 7.5 14.8C7.5 12.8 9.6 9.8 12 6.4Z" stroke={fg} strokeWidth="1.8" fill="none" />
    ),
  },
  ikea: {
    bg: '#0051BA',
    fg: '#FFDA1A',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7.6" ry="4.6" fill={fg} />
        <text x="12" y="14.4" textAnchor="middle" fill="#0051BA" fontSize="6.6" fontWeight="900" fontFamily="Manrope, sans-serif">
          IKEA
        </text>
      </>
    ),
  },
  adobe: {
    bg: '#FF0000',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.8 17L10.8 7H6.8V17ZM17.2 17V7H13.2L17.2 17ZM12 10.8L14.2 17H12.4L11.7 15.1H10.1L12 10.8Z" fill={fg} />
    ),
  },
  cisco: {
    bg: '#049FD9',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.5 13V11M9.2 14.2V9.8M12 15.5V8.5M14.8 14.2V9.8M17.5 13V11" stroke={fg} strokeWidth="1.9" strokeLinecap="round" />
    ),
  },
  siemens: {
    bg: '#009999',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="11.5" fontWeight="800" fontFamily="Manrope, sans-serif">
        S
      </text>
    ),
  },
  volkswagen: {
    bg: '#001E50',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.8" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M8.8 7.6L12 13L15.2 7.6M7.6 10.4L10.2 16.4L12 13.5L13.8 16.4L16.4 10.4" stroke={fg} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  honda: {
    bg: '#CC0000',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.8 7.4L9 16.6M16.2 7.4L15 16.6M8.6 12.2H15.4" stroke={fg} strokeWidth="2.2" strokeLinecap="round" />
    ),
  },
  pepsi: {
    bg: '#004B93',
    fg: '#FFFFFF',
    render: () => (
      <>
        <circle cx="12" cy="12" r="6.2" fill="#FFFFFF" />
        <path d="M6.4 10.6C8.8 7 14.5 6.4 17.4 9.8C14.2 9.4 10.6 10.8 6.4 10.6Z" fill="#E32934" />
        <path d="M6.6 14.4C10.5 13.4 14.4 12.2 17.6 13.2C16.2 17.2 9.5 18.2 6.6 14.4Z" fill="#004B93" />
      </>
    ),
  },
  redbull: {
    bg: '#1D2951',
    fg: '#DB0A40',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="4.6" fill="#FFCC00" />
        <path d="M6.2 13.6L11.2 11.2L9.5 14.8L6.2 13.6Z" fill={fg} />
        <path d="M17.8 13.6L12.8 11.2L14.5 14.8L17.8 13.6Z" fill={fg} />
      </>
    ),
  },
  boeing: {
    bg: '#0039A6',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.2" stroke={fg} strokeWidth="1.4" fill="none" />
        <path d="M6.4 15.2L17.8 8.6L14 14.2L6.4 15.2Z" fill={fg} />
      </>
    ),
  },
  puma: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.4 15.4C9.2 11.8 12.4 9.8 17.6 8.2C16.2 11.4 14.4 13.4 12.2 14.2L14.6 16.4H11.6L9.8 14.4L6.4 15.4Z" fill={fg} />
    ),
  },
  hm: {
    bg: '#E50010',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.8" fontWeight="900" fontFamily="Manrope, sans-serif">
        H&amp;M
      </text>
    ),
  },
  uniqlo: {
    bg: '#E60012',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        UQ
      </text>
    ),
  },
  kfc: {
    bg: '#C8102E',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.6" fontWeight="900" fontFamily="Manrope, sans-serif">
        KFC
      </text>
    ),
  },
  burgerking: {
    bg: '#F5EBDC',
    fg: '#D62300',
    render: (fg) => (
      <>
        <path d="M7 10.2C7.6 7.8 16.4 7.8 17 10.2H7Z" fill="#FF8732" />
        <rect x="6.5" y="11.2" width="11" height="2" rx="1" fill={fg} />
        <path d="M7.2 14.2H16.8C16.4 16.2 7.6 16.2 7.2 14.2Z" fill="#FF8732" />
      </>
    ),
  },
  ford: {
    bg: '#003478',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7.6" ry="4.5" stroke={fg} strokeWidth="1.4" fill="none" />
        <text x="12" y="14.4" textAnchor="middle" fill={fg} fontSize="6.8" fontWeight="800" fontFamily="Manrope, sans-serif">
          Ford
        </text>
      </>
    ),
  },
  hyundai: {
    bg: '#002C5F',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7.4" ry="4.6" stroke={fg} strokeWidth="1.4" fill="none" />
        <path d="M8.8 15L10.4 9M13.6 15L15.2 9M9.6 12.2L14.4 11.6" stroke={fg} strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  nintendo: {
    bg: '#E60012',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6.5" y="7.5" width="4.6" height="9" rx="2" stroke={fg} strokeWidth="1.6" fill="none" />
        <rect x="12.9" y="7.5" width="4.6" height="9" rx="2" fill={fg} />
        <circle cx="8.8" cy="10.4" r="1" fill={fg} />
        <circle cx="15.2" cy="13.4" r="1" fill="#E60012" />
      </>
    ),
  },
  steam: {
    bg: '#1B2838',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="14.8" cy="9.4" r="2.6" stroke={fg} strokeWidth="1.6" fill="none" />
        <circle cx="9.2" cy="14.8" r="2" stroke={fg} strokeWidth="1.6" fill="none" />
        <path d="M10.8 13.4L13 11.2" stroke={fg} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  dhl: {
    bg: '#FFCC00',
    fg: '#D40511',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.4" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        DHL
      </text>
    ),
  },
  dominos: {
    bg: '#006491',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6.5" y="7.5" width="5.2" height="9" rx="1.2" fill="#E31837" />
        <rect x="12.3" y="7.5" width="5.2" height="9" rx="1.2" fill={fg} />
        <circle cx="9.1" cy="12" r="1.1" fill={fg} />
        <circle cx="14.9" cy="10.2" r="1" fill="#006491" />
        <circle cx="14.9" cy="13.8" r="1" fill="#006491" />
      </>
    ),
  },
  subway: {
    bg: '#008C15',
    fg: '#FFC600',
    render: (fg) => (
      <>
        <path d="M7.2 10H15.2L13.6 8.2M16.8 14H8.8L10.4 15.8" stroke={fg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  booking: {
    bg: '#003580',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="11.2" y="15.8" textAnchor="middle" fill={fg} fontSize="11.5" fontWeight="900" fontFamily="Manrope, sans-serif">
          B
        </text>
        <circle cx="16.4" cy="14.8" r="1.4" fill="#009FE3" />
      </>
    ),
  },
  shopify: {
    bg: '#5E8E3E',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.8 9.2H16.2L15.4 17H8.6L7.8 9.2Z" stroke={fg} strokeWidth="1.7" strokeLinejoin="round" fill="none" />
        <path d="M9.8 9.2V7.8C9.8 6.6 10.8 5.8 12 5.8C13.2 5.8 14.2 6.6 14.2 7.8V9.2" stroke={fg} strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  xbox: {
    bg: '#107C10',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.4" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M8.5 8.5C10.8 10.6 13.2 13.2 15.5 15.5M15.5 8.5C13.2 10.6 10.8 13.2 8.5 15.5" stroke={fg} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  twitch: {
    bg: '#9146FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.2 6.8H17.2V13.8L14.2 16.8H11.6L9.4 18.4V16.8H7.2V6.8Z" stroke={fg} strokeWidth="1.6" strokeLinejoin="round" fill="none" />
        <path d="M11.2 9.8V12.6M14.4 9.8V12.6" stroke={fg} strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  discord: {
    bg: '#5865F2',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.2 8.8C9.6 7.8 14.4 7.8 16.8 8.8L17.8 15.2C15.4 16.4 13.6 16.4 12 15.6C10.4 16.4 8.6 16.4 6.2 15.2L7.2 8.8Z" fill={fg} />
        <circle cx="9.8" cy="12.2" r="1.2" fill="#5865F2" />
        <circle cx="14.2" cy="12.2" r="1.2" fill="#5865F2" />
      </>
    ),
  },
  zoom: {
    bg: '#2D8CFF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6.4" y="8.6" width="8.2" height="6.8" rx="1.6" fill={fg} />
        <path d="M15.2 10.8L18 9V15L15.2 13.2V10.8Z" fill={fg} />
      </>
    ),
  },
  revolut: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16" textAnchor="middle" fill={fg} fontSize="12.5" fontWeight="900" fontFamily="Manrope, sans-serif">
        R
      </text>
    ),
  },
  wise: {
    bg: '#9FE870',
    fg: '#163300',
    render: (fg) => (
      <path d="M6.8 8.4H16.6L14.2 11.8L16.2 15.4H10.4L12.6 12H8.4L6.8 8.4Z" fill={fg} />
    ),
  },
  volvo: {
    bg: '#1E293B',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="11.2" cy="12.8" r="5" stroke={fg} strokeWidth="1.7" fill="none" />
        <path d="M14.8 9.2L17.6 6.4M14.6 6.4H17.6V9.4" stroke={fg} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  kia: {
    bg: '#05141F',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.8" fontWeight="800" letterSpacing="0.06em" fontFamily="Manrope, sans-serif">
        KIA
      </text>
    ),
  },
  fedex: {
    bg: '#4D148C',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="8.8" y="15.2" textAnchor="middle" fill={fg} fontSize="8.8" fontWeight="900" fontFamily="Manrope, sans-serif">
          F
        </text>
        <text x="15.2" y="15.2" textAnchor="middle" fill="#FF6600" fontSize="8.8" fontWeight="900" fontFamily="Manrope, sans-serif">
          Ex
        </text>
      </>
    ),
  },
  airbus: {
    bg: '#00205B',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.5 16L12 6.8L17.5 16H14.8L12 11.2L9.2 16H6.5Z" fill={fg} />
        <path d="M9.2 13.8H14.8" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  dunkin: {
    bg: '#FF671F',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="9.4" y="15.4" textAnchor="middle" fill={fg} fontSize="10" fontWeight="900" fontFamily="Manrope, sans-serif">
          D
        </text>
        <text x="15.2" y="15.4" textAnchor="middle" fill="#FFE600" fontSize="10" fontWeight="900" fontFamily="Manrope, sans-serif">
          D
        </text>
      </>
    ),
  },
  pizzahut: {
    bg: '#EE3A43',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6 14.6L12 8.2L18 14.6H6Z" fill={fg} />
        <rect x="6.8" y="15.6" width="10.4" height="1.5" rx="0.7" fill="#FDE047" />
      </>
    ),
  },
  etsy: {
    bg: '#F1641E',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.8" textAnchor="middle" fill={fg} fontSize="11.5" fontWeight="800" fontFamily="Georgia, serif">
        E
      </text>
    ),
  },
  shein: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.2" fontWeight="800" letterSpacing="0.06em" fontFamily="Manrope, sans-serif">
        SH
      </text>
    ),
  },
  asics: {
    bg: '#001E62',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.6 15.2C7.6 10.6 10.4 8.2 14.6 8.2C16.4 8.2 17.2 9.4 16.4 11.4C15.5 13.6 12.6 15.8 9.2 15.8C8.2 15.8 7.6 15.5 7.6 15.2Z" stroke={fg} strokeWidth="2" fill="none" />
    ),
  },
  reebok: {
    bg: '#CC0000',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.4 15.2L17.6 9.6M9.6 8.2L13.8 16.2" stroke={fg} strokeWidth="2.1" strokeLinecap="round" />
    ),
  },
  reddit: {
    bg: '#FF4500',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="13.2" rx="5.6" ry="4" fill={fg} />
        <circle cx="10" cy="13" r="0.9" fill="#FF4500" />
        <circle cx="14" cy="13" r="0.9" fill="#FF4500" />
        <path d="M12 9.2L13.4 6.6L15.8 7.2" stroke={fg} strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  pinterest: {
    bg: '#E60023',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16" textAnchor="middle" fill={fg} fontSize="12.5" fontWeight="900" fontFamily="Manrope, sans-serif">
        P
      </text>
    ),
  },
  dropbox: {
    bg: '#0061FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <polygon points="8.6,7.2 12,9.5 8.6,11.8 5.4,9.5" fill={fg} />
        <polygon points="15.4,7.2 18.6,9.5 15.4,11.8 12,9.5" fill={fg} />
        <polygon points="8.6,12.2 12,14.5 8.6,16.8 5.4,14.5" fill={fg} />
        <polygon points="15.4,12.2 18.6,14.5 15.4,16.8 12,14.5" fill={fg} />
      </>
    ),
  },
  figma: {
    bg: '#1E1E1E',
    fg: '#FFFFFF',
    render: () => (
      <>
        <circle cx="10" cy="8.2" r="2.1" fill="#F24E1E" />
        <circle cx="14" cy="8.2" r="2.1" fill="#FF7262" />
        <circle cx="10" cy="12" r="2.1" fill="#A259FF" />
        <circle cx="14" cy="12" r="2.1" fill="#1ABCFE" />
        <circle cx="10" cy="15.8" r="2.1" fill="#0ACF83" />
      </>
    ),
  },
  slack: {
    bg: '#4A154B',
    fg: '#FFFFFF',
    render: () => (
      <>
        <rect x="7" y="10.2" width="4.4" height="1.8" rx="0.9" fill="#36C5F0" />
        <rect x="12.6" y="12" width="4.4" height="1.8" rx="0.9" fill="#ECB22E" />
        <rect x="10.2" y="12.6" width="1.8" height="4.4" rx="0.9" fill="#E01E5A" />
        <rect x="12" y="7" width="1.8" height="4.4" rx="0.9" fill="#2EB67D" />
      </>
    ),
  },
  robinhood: {
    bg: '#00C805',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.2 16.8C9.8 12.2 12.6 8.8 16.8 6.8C15.8 11.2 13.4 14.4 9.6 15.8L8.2 16.8Z" fill={fg} />
    ),
  },
  mazda: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="6.6" ry="5.2" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M6.8 9.2L12 13.4L17.2 9.2" stroke={fg} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  ryanair: {
    bg: '#073590',
    fg: '#F1C933',
    render: (fg) => (
      <path d="M8 16.5V7.5L16.5 10.5L13.5 16.5H8Z" stroke={fg} strokeWidth="1.9" strokeLinejoin="round" fill="none" />
    ),
  },
  wendys: {
    bg: '#E2203D',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16" textAnchor="middle" fill={fg} fontSize="11.5" fontWeight="900" fontFamily="Manrope, sans-serif">
        W
      </text>
    ),
  },
  papajohns: {
    bg: '#007A33',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="800" fontFamily="Manrope, sans-serif">
        PJ
      </text>
    ),
  },
  wish: {
    bg: '#00D67D',
    fg: '#111827',
    render: (fg) => (
      <>
        <path
          d="M5.8 9.2L8.1 15.6L11.6 10.6L14.6 15.6L17.4 8.6"
          stroke={fg}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M16.2 7.2L18.4 8.2L17.2 10.2" stroke={fg} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  groupon: {
    bg: '#53A318',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16" textAnchor="middle" fill={fg} fontSize="12" fontWeight="900" fontFamily="Manrope, sans-serif">
        G
      </text>
    ),
  },
  crocs: {
    bg: '#48A942',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12.5" rx="6.2" ry="4" fill={fg} />
        <circle cx="9.6" cy="11.8" r="0.9" fill="#48A942" />
        <circle cx="12" cy="11.4" r="0.9" fill="#48A942" />
        <circle cx="14.4" cy="11.8" r="0.9" fill="#48A942" />
      </>
    ),
  },
  gap: {
    bg: '#122344',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.4" fontWeight="700" fontFamily="Georgia, serif">
        GAP
      </text>
    ),
  },
  vimeo: {
    bg: '#1AB7EA',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7 9.4L10.4 16.4C13.4 14.8 16.4 11.4 17.2 8.2C15.6 7.8 14.4 8.6 13.8 10.2L12.4 12.6L10.2 8.4L7 9.4Z" fill={fg} />
    ),
  },
  soundcloud: {
    bg: '#FF5500',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.4 14.8V12.2M8.8 14.8V10.4M11.2 14.8V9.2" stroke={fg} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M13 14.8H16.8C17.7 14.8 18.2 14.1 18.2 13.3C18.2 12.5 17.6 11.9 16.8 11.9C16.6 10.4 15.4 9.2 13.8 9.2C13.4 9.2 13.2 9.3 13 9.4V14.8Z" fill={fg} />
      </>
    ),
  },
  skype: {
    bg: '#00AFF0',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="8.6" cy="8.8" r="3.4" fill="#0078D4" opacity="0.45" />
        <circle cx="15.4" cy="15.2" r="3.4" fill="#0078D4" opacity="0.45" />
        <circle cx="12" cy="12" r="6.4" fill="#008AD7" />
        <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="11.2" fontWeight="900" fontFamily="Manrope, sans-serif">
          S
        </text>
      </>
    ),
  },
  viber: {
    bg: '#7360F2',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.8 8.4C8.4 11.8 12.2 15.6 15.6 15.2L16.4 13.4L14.2 12.4L13.4 13.2C12.2 12.6 11.4 11.8 10.8 10.6L11.6 9.8L10.6 7.6L8.8 8.4Z" fill={fg} />
    ),
  },
  trello: {
    bg: '#0079BF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="7" y="7" width="4.2" height="10" rx="1" fill={fg} />
        <rect x="12.8" y="7" width="4.2" height="6.4" rx="1" fill={fg} />
      </>
    ),
  },
  notion: {
    bg: '#FFFFFF',
    fg: '#111827',
    render: (fg) => (
      <>
        <rect x="6.5" y="6.5" width="11" height="11" rx="2" stroke={fg} strokeWidth="1.6" fill="none" />
        <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="9.4" fontWeight="900" fontFamily="Georgia, serif">
          N
        </text>
      </>
    ),
  },
  fiat: {
    bg: '#96172E',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="7.4" fontWeight="900" letterSpacing="0.06em" fontFamily="Manrope, sans-serif">
        FIAT
      </text>
    ),
  },
  wizzair: {
    bg: '#C6007E',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="7.4" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        WIZZ
      </text>
    ),
  },

  // === EXPANDED GLOBAL BRANDS (D .. S) ===
  xiaomi: {
    bg: '#FF6900',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="9.6" fontWeight="900" fontFamily="Manrope, sans-serif">
        mi
      </text>
    ),
  },
  lego: {
    bg: '#D01012',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="7.2" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        LEGO
      </text>
    ),
  },
  newbalance: {
    bg: '#CF0A2C',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        NB
      </text>
    ),
  },
  levis: {
    bg: '#C41230',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M5.5 8.5H18.5L17.2 15.8C15 14.5 13.5 14.8 12 16C10.5 14.8 9 14.5 6.8 15.8L5.5 8.5Z" fill={fg} fillOpacity="0.2" stroke={fg} strokeWidth="1.5" />
    ),
  },
  sephora: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M12 6.2C14.8 8.8 15.2 12.2 12 17.8C8.8 14.6 9.2 10.6 12 6.2Z" fill={fg} />
    ),
  },
  decathlon: {
    bg: '#0082C3',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.5" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        DEC
      </text>
    ),
  },
  canva: {
    bg: '#00C4CC',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M15.4 9.2C13.6 7.4 10 7.8 8.4 10.2C6.8 12.6 7.6 15.8 10.2 16.6C12.4 17.3 14.6 16.2 15.8 14.4" stroke={fg} strokeWidth="2.3" strokeLinecap="round" fill="none" />
    ),
  },
  lg: {
    bg: '#A50034',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.2" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M11.6 8.8V13.8H14.6" stroke={fg} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <circle cx="9.6" cy="10.2" r="0.9" fill={fg} />
      </>
    ),
  },
  hp: {
    bg: '#0096D6',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10.4" fontWeight="800" fontStyle="italic" fontFamily="Manrope, sans-serif">
        hp
      </text>
    ),
  },
  dell: {
    bg: '#007DB8',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="7.4" fontWeight="900" fontFamily="Manrope, sans-serif">
        DELL
      </text>
    ),
  },
  canon: {
    bg: '#BC0024',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.6" stroke={fg} strokeWidth="1.7" fill="none" />
        <circle cx="12" cy="12" r="2.2" fill={fg} />
      </>
    ),
  },
  nissan: {
    bg: '#1F2937',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6" stroke={fg} strokeWidth="1.4" fill="none" />
        <rect x="5.4" y="10.4" width="13.2" height="3.2" rx="0.8" fill={fg} />
      </>
    ),
  },
  renault: {
    bg: '#FFCC33',
    fg: '#111827',
    render: (fg) => (
      <polygon points="12,5.6 17.2,12 12,18.4 6.8,12" stroke={fg} strokeWidth="2.1" fill="none" />
    ),
  },
  ups: {
    bg: '#351C15',
    fg: '#FFB500',
    render: (fg) => (
      <>
        <path d="M7.2 7H16.8V13C16.8 15.6 14.8 17.4 12 18.2C9.2 17.4 7.2 15.6 7.2 13V7Z" stroke={fg} strokeWidth="1.6" fill="none" />
        <text x="12" y="14.2" textAnchor="middle" fill={fg} fontSize="6.6" fontWeight="900" fontFamily="Manrope, sans-serif">
          ups
        </text>
      </>
    ),
  },
  shazam: {
    bg: '#0088FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M9.4 13.8C8.2 12.6 8.2 10.6 9.4 9.4L11.2 7.6M14.6 10.2C15.8 11.4 15.8 13.4 14.6 14.6L12.8 16.4" stroke={fg} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    ),
  },
  duolingo: {
    bg: '#58CC02',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="9.2" cy="11.6" r="2.3" fill={fg} />
        <circle cx="14.8" cy="11.6" r="2.3" fill={fg} />
        <circle cx="9.2" cy="11.6" r="1" fill="#111827" />
        <circle cx="14.8" cy="11.6" r="1" fill="#111827" />
        <polygon points="12,13 13.4,15.2 10.6,15.2" fill="#FF9600" />
      </>
    ),
  },
  krispykreme: {
    bg: '#00704A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.8" stroke={fg} strokeWidth="2.6" fill="none" />
        <circle cx="12" cy="12" r="2.2" fill="#D22630" />
      </>
    ),
  },
  underarmour: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.6 7.8C7.6 11.2 9.6 12.6 12 12.6C14.4 12.6 16.4 11.2 16.4 7.8" stroke={fg} strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M7.6 16.2C7.6 12.8 9.6 11.4 12 11.4C14.4 11.4 16.4 12.8 16.4 16.2" stroke={fg} strokeWidth="2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  converse: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M12 6.8L13.5 10.4H17.4L14.2 12.6L15.4 16.4L12 14.1L8.6 16.4L9.8 12.6L6.6 10.4H10.5L12 6.8Z" fill={fg} />
    ),
  },
  vans: {
    bg: '#C8102E',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="7.4" fontWeight="900" fontFamily="Manrope, sans-serif">
        VANS
      </text>
    ),
  },
  lacoste: {
    bg: '#006E3A',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.2 14.2C8.4 11.8 12 11.4 17.8 12.6L15.4 14.8H7.2L6.2 14.2Z" fill={fg} />
    ),
  },
  mango: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.6" fontWeight="700" letterSpacing="0.06em" fontFamily="Georgia, serif">
        MNG
      </text>
    ),
  },
  bershka: {
    bg: '#18181B',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.2" fontWeight="900" fontFamily="Manrope, sans-serif">
        BSK
      </text>
    ),
  },
  asus: {
    bg: '#00539B',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="7.2" fontWeight="900" fontFamily="Manrope, sans-serif">
        ASUS
      </text>
    ),
  },
  lenovo: {
    bg: '#E2231A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.6" fontWeight="800" fontFamily="Manrope, sans-serif">
        Len
      </text>
    ),
  },
  acer: {
    bg: '#83B81A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15" textAnchor="middle" fill={fg} fontSize="8" fontWeight="800" fontFamily="Manrope, sans-serif">
        acer
      </text>
    ),
  },
  logitech: {
    bg: '#00B8FC',
    fg: '#111827',
    render: (fg) => (
      <>
        <path d="M9.6 8.2V14.4C9.6 15.6 10.6 16.4 11.8 16.4H14.6" stroke={fg} strokeWidth="2.3" strokeLinecap="round" fill="none" />
        <circle cx="15.2" cy="9.4" r="1.6" fill={fg} />
      </>
    ),
  },
  subaru: {
    bg: '#013C74',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7.2" ry="4.6" stroke={fg} strokeWidth="1.4" fill="none" />
        <circle cx="9.2" cy="12" r="1.4" fill={fg} />
        <circle cx="13.2" cy="10.4" r="0.9" fill={fg} />
        <circle cx="15.2" cy="12" r="0.9" fill={fg} />
        <circle cx="13.2" cy="13.6" r="0.9" fill={fg} />
      </>
    ),
  },
  suzuki: {
    bg: '#E30613',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.5 7.4L15.5 11.2L8.5 12.8L15.5 16.6" stroke={fg} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  easyjet: {
    bg: '#FF6600',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="9.5" fontWeight="900" fontFamily="Manrope, sans-serif">
        eJ
      </text>
    ),
  },
  tacobell: {
    bg: '#702082',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M8.2 15.2C8.2 10.2 9.8 7.5 12 7.5C14.2 7.5 15.8 10.2 15.8 15.2H8.2Z" fill={fg} />
        <circle cx="12" cy="16.4" r="1.3" fill="#FDE047" />
      </>
    ),
  },
  baskinrobbins: {
    bg: '#FF4F9A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="900" fontFamily="Manrope, sans-serif">
        31
      </text>
    ),
  },
  cinnabon: {
    bg: '#006D77',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M12 12C12 10.4 13.8 10.4 13.8 12C13.8 14.2 10 14.4 10 11.8C10 8.8 15.4 8.4 15.8 12C16.2 15.6 11.8 17.2 8.4 15.2" stroke={fg} strokeWidth="1.9" strokeLinecap="round" fill="none" />
    ),
  },
  costacoffee: {
    bg: '#6D1F37',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="9.8" cy="12" rx="1.8" ry="3.4" fill={fg} transform="rotate(-15 9.8 12)" />
        <ellipse cx="14.2" cy="12" rx="1.8" ry="3.4" fill={fg} transform="rotate(15 14.2 12)" />
      </>
    ),
  },
  pullbear: {
    bg: '#1F2937',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.6" fontWeight="800" fontFamily="Manrope, sans-serif">
        P&amp;B
      </text>
    ),
  },
  columbia: {
    bg: '#0072CE',
    fg: '#FFFFFF',
    render: (fg) => (
      <polygon points="12,6.2 17.8,12 12,17.8 6.2,12" stroke={fg} strokeWidth="2" fill="none" />
    ),
  },
  fila: {
    bg: '#0B1F3A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="7.4" y="7.4" width="9.2" height="2.2" rx="1" fill="#E31837" />
        <path d="M8.6 11.8V16.6M8.6 12.2H14.8" stroke={fg} strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  timberland: {
    bg: '#C88A2E',
    fg: '#111827',
    render: (fg) => (
      <>
        <circle cx="12" cy="11" r="4.6" fill={fg} />
        <rect x="11" y="14.8" width="2" height="3.2" fill={fg} />
      </>
    ),
  },
  skechers: {
    bg: '#004B87',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.8" textAnchor="middle" fill={fg} fontSize="12" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        S
      </text>
    ),
  },
  patreon: {
    bg: '#FF424D',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="7" y="7" width="2.4" height="10" rx="0.8" fill="#111827" />
        <circle cx="14.2" cy="10.6" r="3.4" fill={fg} />
      </>
    ),
  },
  behance: {
    bg: '#1769FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="900" fontFamily="Manrope, sans-serif">
        Bē
      </text>
    ),
  },
  coursera: {
    bg: '#0056D2',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M15.4 9.2C14.2 7.8 11.2 7.6 9.4 9.4C7.6 11.2 7.6 14 9.4 15.4C11.2 16.8 14.2 16.6 15.4 15" stroke={fg} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    ),
  },
  udemy: {
    bg: '#A435F0',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M9 10.6V14.4C9 15.8 10.3 16.8 12 16.8C13.7 16.8 15 15.8 15 14.4V10.6" stroke={fg} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M9.4 8.8L12 6.6L14.6 8.8" stroke={fg} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  opera: {
    bg: '#FF1B2D',
    fg: '#FFFFFF',
    render: (fg) => (
      <ellipse cx="12" cy="12" rx="5.2" ry="6.4" stroke={fg} strokeWidth="2.6" fill="none" />
    ),
  },
  evernote: {
    bg: '#00A82D',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M8.5 7.4C8.5 6.8 9.2 6.4 10.2 6.4H14.6L16.8 8.6V14.4C16.8 16.2 15.4 17.6 13.5 17.6H11.4C10.5 17.6 10 17 10 16.2C10 15.4 10.6 15 11.4 15H12.8V13.8H9.2C7.8 13.8 6.8 12.8 6.8 11.4V9.8C6.8 8.4 7.6 7.4 8.5 7.4Z"
          fill={fg}
        />
        <path d="M14.4 6.4V8.8H16.8" fill="#00A82D" />
        <circle cx="11.4" cy="10.4" r="0.95" fill="#00A82D" />
      </>
    ),
  },
  kickstarter: {
    bg: '#05CE78',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.8 7V17M15.4 7.4L10.4 12L15.6 16.8" stroke={fg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  fiverr: {
    bg: '#1DBF73',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="11.2" y="15.8" textAnchor="middle" fill={fg} fontSize="10.4" fontWeight="900" fontFamily="Manrope, sans-serif">
          fi
        </text>
        <circle cx="16.2" cy="14.8" r="1.4" fill={fg} />
      </>
    ),
  },
  mitsubishi: {
    bg: '#E60012',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <polygon points="12,6.4 14.2,10.2 12,13.6 9.8,10.2" fill={fg} />
        <polygon points="12,13.6 16.4,13.6 18,16.8 13.6,16.8" fill={fg} />
        <polygon points="12,13.6 7.6,13.6 6,16.8 10.4,16.8" fill={fg} />
      </>
    ),
  },
  peugeot: {
    bg: '#0F172A',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8 7H16V13.2C16 15.6 14.2 17.2 12 18C9.8 17.2 8 15.6 8 13.2V7Z" stroke={fg} strokeWidth="1.7" fill="none" />
    ),
  },
  skoda: {
    bg: '#4BA82E',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6" stroke={fg} strokeWidth="1.5" fill="none" />
        <path d="M7.6 13.4L16.4 10.2L13.2 14.4L7.6 13.4Z" fill={fg} />
      </>
    ),
  },
  littlecaesars: {
    bg: '#FF671F',
    fg: '#111827',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="900" fontFamily="Manrope, sans-serif">
        LC
      </text>
    ),
  },
  forever21: {
    bg: '#FDE047',
    fg: '#111827',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="9.4" fontWeight="900" fontFamily="Manrope, sans-serif">
        F21
      </text>
    ),
  },
  primark: {
    bg: '#0096D6',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="9" fontWeight="800" letterSpacing="0.05em" fontFamily="Manrope, sans-serif">
        PMK
      </text>
    ),
  },
  icq: {
    bg: '#24B42E',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="8.2" r="2" fill={fg} />
        <circle cx="15.6" cy="11" r="2" fill={fg} />
        <circle cx="14.2" cy="15.2" r="2" fill={fg} />
        <circle cx="9.8" cy="15.2" r="2" fill={fg} />
        <circle cx="8.4" cy="11" r="2" fill={fg} />
        <circle cx="12" cy="12" r="2" fill="#FDE047" />
      </>
    ),
  },
  myspace: {
    bg: '#030303',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="8.4" cy="10.4" r="1.4" fill={fg} />
        <circle cx="12" cy="9.6" r="1.6" fill={fg} />
        <circle cx="15.8" cy="8.8" r="1.8" fill={fg} />
        <rect x="7" y="12.6" width="2.8" height="4.2" rx="1" fill={fg} />
        <rect x="10.4" y="12" width="3.2" height="4.8" rx="1" fill={fg} />
        <rect x="14" y="11.4" width="3.6" height="5.4" rx="1" fill={fg} />
      </>
    ),
  },
  tumblr: {
    bg: '#001935',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16.4" textAnchor="middle" fill={fg} fontSize="13.5" fontWeight="900" fontFamily="Georgia, serif">
        t
      </text>
    ),
  },
  dailymotion: {
    bg: '#0066DC',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10.2" fontWeight="900" fontFamily="Manrope, sans-serif">
        dm
      </text>
    ),
  },
  flickr: {
    bg: '#F8FAFC',
    fg: '#111827',
    render: () => (
      <>
        <circle cx="9.2" cy="12" r="3" fill="#0063DC" />
        <circle cx="14.8" cy="12" r="3" fill="#FF0084" />
      </>
    ),
  },
  imgur: {
    bg: '#1BB76E',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="8" r="1.7" fill={fg} />
        <rect x="10.6" y="11" width="2.8" height="6.2" rx="1.2" fill={fg} />
      </>
    ),
  },
  '9gag': {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M12 5.4L17.6 8.6V15.4L12 18.6L6.4 15.4V13.5L12 16.6L15.6 14.5V11.6L12 13.6L6.4 10.4V8.6L12 5.4ZM12 7.5L8.7 9.4L12 11.3L15.3 9.4L12 7.5Z"
          fill={fg}
        />
      </>
    ),
  },
  deviantart: {
    bg: '#05CC47',
    fg: '#111827',
    render: (fg) => (
      <path d="M14.8 6.4H12.2L10.6 9.8H8.2V12.8H9.8L8.4 17.6H11L12.6 14.2H15.8V11.2H13.6L14.8 6.4Z" fill={fg} />
    ),
  },
  wattpad: {
    bg: '#FF500A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.8" textAnchor="middle" fill={fg} fontSize="11.5" fontWeight="900" fontFamily="Manrope, sans-serif">
        W
      </text>
    ),
  },
  quora: {
    bg: '#B92B27',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.8" textAnchor="middle" fill={fg} fontSize="12" fontWeight="800" fontFamily="Georgia, serif">
        Q
      </text>
    ),
  },
  foursquare: {
    bg: '#F94877',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.5 6.8H16.2L14.6 12.6H11.6L9.4 17.2V6.8Z" stroke={fg} strokeWidth="1.9" strokeLinejoin="round" fill="none" />
    ),
  },
  bandcamp: {
    bg: '#1DA0C3',
    fg: '#FFFFFF',
    render: (fg) => (
      <polygon points="8.6,8.2 17.8,8.2 15.4,15.8 6.2,15.8" fill={fg} />
    ),
  },
  prezi: {
    bg: '#3181FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.6" stroke={fg} strokeWidth="1.8" fill="none" />
        <circle cx="12" cy="12" r="2.2" fill={fg} />
      </>
    ),
  },
  bitly: {
    bg: '#EE6123',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10.2" fontWeight="900" fontFamily="Manrope, sans-serif">
        bit
      </text>
    ),
  },
  wetransfer: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="9.2" fontWeight="900" fontFamily="Manrope, sans-serif">
        we
      </text>
    ),
  },
  winrar: {
    bg: '#1E293B',
    fg: '#FFFFFF',
    render: () => (
      <>
        <rect x="6" y="6.4" width="12" height="3.3" rx="0.8" fill="#A855F7" />
        <rect x="6" y="10.3" width="12" height="3.3" rx="0.8" fill="#2563EB" />
        <rect x="6" y="14.2" width="12" height="3.3" rx="0.8" fill="#22C55E" />
        <rect x="16.2" y="7.1" width="1.4" height="1.9" rx="0.3" fill="#FFFFFF" opacity="0.85" />
        <rect x="16.2" y="11" width="1.4" height="1.9" rx="0.3" fill="#FFFFFF" opacity="0.85" />
        <rect x="16.2" y="14.9" width="1.4" height="1.9" rx="0.3" fill="#FFFFFF" opacity="0.85" />
        <rect x="10.7" y="5.8" width="2.6" height="12.4" rx="0.5" fill="#F59E0B" />
        <rect x="11.3" y="10.8" width="1.4" height="2.2" rx="0.3" fill="#78350F" />
      </>
    ),
  },
  dacia: {
    bg: '#3F5243',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.5 9.2L10.5 12L6.5 14.8M17.5 9.2L13.5 12L17.5 14.8M10.5 12H13.5" stroke={fg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  smart: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M12.6 8.1C9.8 8.1 7.6 9.8 7.6 12C7.6 14.2 9.8 15.9 12.6 15.9" stroke={fg} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <polygon points="13.6,8.8 18,12 13.6,15.2" fill="#F59E0B" />
      </>
    ),
  },
  spirit: {
    bg: '#FFEC00',
    fg: '#111827',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.8" fontWeight="900" fontStyle="italic" fontFamily="Manrope, sans-serif">
        SP
      </text>
    ),
  },

  // === RESERVE CIS BRANDS ===
  yandex: {
    bg: '#FC3F1D',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="16.2" textAnchor="middle" fill={fg} fontSize="13.5" fontWeight="800" fontFamily="Manrope, sans-serif">
        Я
      </text>
    ),
  },
  sber: {
    bg: '#21A038',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M17.6 10.6A6.2 6.2 0 1 1 14.5 6.4" stroke={fg} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <path d="M9.3 12.1L11.7 14L17.4 8.6" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  tbank: {
    bg: '#FFDD2D',
    fg: '#111827',
    render: (fg) => (
      <path
        d="M6.8 6.8H17.2V11.8C17.2 14.9 14.9 17.1 12 18C9.1 17.1 6.8 14.9 6.8 11.8V6.8ZM9.2 9.5V11H11.1V15H12.9V11H14.8V9.5H9.2Z"
        fill={fg}
      />
    ),
  },
  wildberries: {
    bg: '#A71F8E',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.5" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="800" fontFamily="Manrope, sans-serif">
        WB
      </text>
    ),
  },
  ozon: {
    bg: '#005BFF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.6" stroke={fg} strokeWidth="2.6" fill="none" />
        <circle cx="12" cy="12" r="1.6" fill="#F91155" />
      </>
    ),
  },
  vk: {
    bg: '#0077FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="10.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        VK
      </text>
    ),
  },
  aeroflot: {
    bg: '#00458C',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M5.5 14.8L18.5 8.5L13.6 14.8H18L11.2 16.5L5.5 14.8Z" fill={fg} />
    ),
  },
  gazprom: {
    bg: '#0079C2',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M12 6C14.3 9 15.8 11.2 15.8 13.5C15.8 15.9 14.1 17.8 12 17.8C9.9 17.8 8.2 15.9 8.2 13.5C8.2 11.8 9.2 10 10.6 8.3C10.5 9.8 11.2 10.7 12.1 11.2C12 9.4 12.5 7.7 12 6Z"
        fill={fg}
      />
    ),
  },
  rosatom: {
    bg: '#005AA7',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7" ry="2.8" stroke={fg} strokeWidth="1.4" fill="none" transform="rotate(30 12 12)" />
        <ellipse cx="12" cy="12" rx="7" ry="2.8" stroke={fg} strokeWidth="1.4" fill="none" transform="rotate(-30 12 12)" />
        <circle cx="12" cy="12" r="1.8" fill={fg} />
      </>
    ),
  },
  dodo: {
    bg: '#FF6900',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M9 17.5C9 14.5 10.2 12 12.6 10.6C14 9.8 15.8 9.6 17.3 10.2C16.5 8 14.4 6.5 11.8 6.5C8.5 6.5 6.2 8.9 6.2 12.1C6.2 14.7 7.3 16.5 9 17.5ZM14.2 12.2C15.5 12.2 16.6 13.3 16.6 14.6C16.6 16.2 15.1 17.5 12.6 17.5H10.8C11.1 14.3 12.4 12.2 14.2 12.2Z"
        fill={fg}
      />
    ),
  },
  vkusvill: {
    bg: '#16A34A',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M6.8 15.8C8.4 10.2 11.8 7 17.2 6.8C16.9 12.3 13.9 16.2 8.2 17.1C9.8 14.4 12.1 11.9 14.5 9.8C11.5 11.1 9.1 13.1 6.8 15.8Z"
        fill={fg}
      />
    ),
  },
  kinopoisk: {
    bg: '#18181B',
    fg: '#FF5500',
    render: (fg) => (
      <path d="M8.5 6.8V17.2M15.8 7.2L10.6 12L16.2 16.8" stroke={fg} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  avito: {
    bg: '#F8FAFC',
    fg: '#111827',
    render: () => (
      <>
        <circle cx="8.5" cy="9" r="3" fill="#00AAFF" />
        <circle cx="15.5" cy="8.5" r="2.2" fill="#97CF26" />
        <circle cx="9.2" cy="15.5" r="2.1" fill="#A169F7" />
        <circle cx="15.2" cy="15" r="3.2" fill="#FF6163" />
      </>
    ),
  },
  '2gis': {
    bg: '#76B900',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M12 6.2C9.2 6.2 7 8.4 7 11.2C7 14.5 12 18.2 12 18.2C12 18.2 17 14.5 17 11.2C17 8.4 14.8 6.2 12 6.2ZM12 13C10.9 13 10 12.1 10 11C10 9.9 10.9 9 12 9C13.1 9 14 9.9 14 11C14 12.1 13.1 13 12 13Z"
        fill={fg}
      />
    ),
  },
  lamoda: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.5 6.8V16.8H16" stroke={fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  mts: {
    bg: '#E30611',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M12 6C9.4 6 7.5 9.7 7.5 13C7.5 15.9 9.5 17.8 12 17.8C14.5 17.8 16.5 15.9 16.5 13C16.5 9.7 14.6 6 12 6Z"
        fill={fg}
      />
    ),
  },
  beeline: {
    bg: '#FFCC00',
    fg: '#111827',
    render: (fg) => (
      <>
        <rect x="4" y="6.8" width="16" height="3.2" rx="1.6" fill={fg} />
        <rect x="4" y="13.6" width="16" height="3.2" rx="1.6" fill={fg} />
      </>
    ),
  },
  s7: {
    bg: '#B6D900',
    fg: '#111827',
    render: (fg) => (
      <text x="12" y="15.8" textAnchor="middle" fill={fg} fontSize="11" fontWeight="800" fontFamily="Manrope, sans-serif">
        S7
      </text>
    ),
  },
  lukoil: {
    bg: '#D51E2D',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.5 7V16.8H15.8" stroke={fg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  nornickel: {
    bg: '#004F9F',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.5 16.8V7.2L16.5 16.8V7.2" stroke={fg} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  // --- CIS Tier B (+18) ---
  alfabank: {
    bg: '#EF3124',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M8.2 15.2L12 6.8L15.8 15.2M9.6 12.6H14.4" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <line x1="7.5" y1="18" x2="16.5" y2="18" stroke={fg} strokeWidth="2.1" strokeLinecap="round" />
      </>
    ),
  },
  vtb: {
    bg: '#002882',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <line x1="6.8" y1="8.4" x2="17.6" y2="8.4" stroke="#00AAFF" strokeWidth="2.1" strokeLinecap="round" />
        <line x1="6" y1="12" x2="16.8" y2="12" stroke={fg} strokeWidth="2.1" strokeLinecap="round" />
        <line x1="5.2" y1="15.6" x2="16" y2="15.6" stroke="#00AAFF" strokeWidth="2.1" strokeLinecap="round" />
      </>
    ),
  },
  megafon: {
    bg: '#00B956',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="5.5" stroke={fg} strokeWidth="2" fill="none" />
        <circle cx="9.8" cy="12" r="1.4" fill="#731982" />
        <circle cx="14.2" cy="10.2" r="1.3" fill={fg} />
        <circle cx="14.2" cy="13.8" r="1.3" fill={fg} />
      </>
    ),
  },
  tele2: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.4" textAnchor="middle" fill={fg} fontSize="8.6" fontWeight="800" fontFamily="Manrope, sans-serif">
        T2
      </text>
    ),
  },
  rostelecom: {
    bg: '#7700FF',
    fg: '#FF4F12',
    render: (fg) => (
      <>
        <path d="M8.5 6.8C13.5 6.8 16.5 9.2 16.5 12C16.5 14.8 13.5 17.2 8.5 17.2V6.8Z" fill={fg} />
        <path d="M8.5 9.8C11.2 9.8 12.8 10.8 12.8 12C12.8 13.2 11.2 14.2 8.5 14.2V9.8Z" fill="#FFFFFF" />
      </>
    ),
  },
  magnit: {
    bg: '#E30613',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7 16.5V7.5L12 13L17 7.5V16.5" stroke={fg} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  pyaterochka: {
    bg: '#E31E24',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12.5" r="5.6" fill={fg} />
        <text x="12" y="15.8" textAnchor="middle" fill="#E31E24" fontSize="10" fontWeight="800" fontFamily="Manrope, sans-serif">
          5
        </text>
        <path d="M12.5 5.4C14.8 5.2 16.4 6.2 16.8 7.5C14.8 7.8 13.2 7 12.5 5.4Z" fill="#009B3A" />
      </>
    ),
  },
  perekrestok: {
    bg: '#007A33',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M12 6.5C15 6.5 17.2 8.8 17.2 12C17.2 15.2 14.8 17.4 11.8 17.4C9.2 17.4 7.2 15.6 7.2 13C7.2 10.6 9.1 9 11.5 9" stroke={fg} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="12.2" cy="12.4" r="1.6" fill="#97D700" />
      </>
    ),
  },
  dns: {
    bg: '#FF7900',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="7.6" fontWeight="800" fontFamily="Manrope, sans-serif">
        DNS
      </text>
    ),
  },
  mvideo: {
    bg: '#E31235',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.4 16.2V8L10.6 13L14.8 8V16.2" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="17.8" cy="15.2" r="1.4" fill={fg} />
      </>
    ),
  },
  hh: {
    bg: '#D6001C',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        hh
      </text>
    ),
  },
  kaspersky: {
    bg: '#006D5C',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M8.5 7V17" stroke={fg} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M15.8 7.5L10.5 12L15.8 16.5" stroke="#29E3B5" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  ivi: {
    bg: '#EA003D',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10" fontWeight="800" fontFamily="Manrope, sans-serif">
        ivi
      </text>
    ),
  },
  okko: {
    bg: '#3B1E7A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="8.6" cy="12" r="3.2" stroke={fg} strokeWidth="2" fill="none" />
        <circle cx="15.4" cy="12" r="3.2" stroke="#A78BFA" strokeWidth="2" fill="none" />
      </>
    ),
  },
  sportmaster: {
    bg: '#0055A5',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.8 14.5C9 9.5 13 8.2 17.5 8.8" stroke="#E31E24" strokeWidth="2.3" strokeLinecap="round" fill="none" />
        <path d="M7.5 16.6C10.5 13.2 13.8 12.2 17.2 12.6" stroke={fg} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="15.6" cy="7" r="1.4" fill={fg} />
      </>
    ),
  },
  detmir: {
    bg: '#0072CE',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="8.8" cy="10" r="2.2" fill="#FFD100" />
        <circle cx="15.2" cy="10" r="2.2" fill="#E31E24" />
        <path d="M7.8 14.2C9.2 16.6 14.8 16.6 16.2 14.2" stroke={fg} strokeWidth="2.1" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  kamaz: {
    bg: '#004A98',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.2 14.5C8.5 11.2 12.2 9.4 17.6 8.6C15.6 11.5 14.4 13.8 15.2 16.2C12.2 14.8 9.2 14.5 6.2 14.5Z" fill={fg} />
    ),
  },
  rzd: {
    bg: '#E21A1A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M5.8 14.8L8.4 9.2H12.2L10.6 12.6H7.2" stroke={fg} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M12.6 9.2H17.8L14.4 14.8H18.2" stroke={fg} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  // --- CIS Tier C (+23) ---
  lada: {
    bg: '#1B365D',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12" rx="7.2" ry="4.8" stroke={fg} strokeWidth="1.7" fill="none" />
        <path d="M8.5 14.4C10.5 11.5 12.4 9.2 15.2 8.6C14.2 11.4 13.8 13.2 14.8 14.4H8.5Z" fill={fg} />
      </>
    ),
  },
  gaz: {
    bg: '#1D4ED8',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.2 15.8L9.6 11.6L13.8 10.8L16.8 7.8M13.8 10.8L16.4 15.8M9.6 11.6L8 8.6" stroke={fg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  belaz: {
    bg: '#EAB308',
    fg: '#111827',
    render: (fg) => (
      <>
        <rect x="6" y="8.5" width="9.5" height="6" rx="1.2" fill={fg} />
        <rect x="15.8" y="10.2" width="2.8" height="4.3" rx="0.8" fill={fg} />
        <circle cx="8.6" cy="16" r="1.9" fill={fg} />
        <circle cx="15.6" cy="16" r="1.9" fill={fg} />
      </>
    ),
  },
  uralair: {
    bg: '#1D3C85',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6 15.2L12.6 7.5L18.2 15.2H14.6L12.4 11.8L9.8 15.2H6Z" fill={fg} />
        <path d="M6.8 16.8H17.2" stroke="#E11D48" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  pobeda: {
    bg: '#0066CC',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.2 16.5V7.8H13.5C15.5 7.8 16.8 9 16.8 10.8C16.8 12.6 15.5 13.8 13.5 13.8H7.2" stroke={fg} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="16.4" cy="15.8" r="1.5" fill="#FACC15" />
      </>
    ),
  },
  belavia: {
    bg: '#0057B8',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M12 5.4L13.4 9.2L17.2 7.8L14.8 11.2L18.4 12L14.8 12.8L17.2 16.2L13.4 14.8L12 18.6L10.6 14.8L6.8 16.2L9.2 12.8L5.6 12L9.2 11.2L6.8 7.8L10.6 9.2Z"
          fill={fg}
        />
        <circle cx="12" cy="12" r="2.2" fill="#0057B8" />
        <circle cx="12" cy="12" r="1.1" fill="#93C5FD" />
      </>
    ),
  },
  cdek: {
    bg: '#1AB248',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M6.8 9.2H15.8L13.2 12L17.2 12L10.4 16.8L11.8 13H6.8V9.2Z" fill={fg} />
    ),
  },
  boxberry: {
    bg: '#ED1651',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M12 6.2L17.5 9.2V15.2L12 18.2L6.5 15.2V9.2L12 6.2Z" stroke={fg} strokeWidth="1.9" strokeLinejoin="round" fill="none" />
        <path d="M6.5 9.2L12 12.2L17.5 9.2M12 12.2V18.2" stroke={fg} strokeWidth="1.8" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  lenta: {
    bg: '#003C96',
    fg: '#FFCC00',
    render: (fg) => (
      <path d="M12 5.8L13.8 10.2L18.4 10.6L14.8 13.6L15.9 18.2L12 15.6L8.1 18.2L9.2 13.6L5.6 10.6L10.2 10.2Z" fill={fg} />
    ),
  },
  fixprice: {
    bg: '#16A34A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.3" textAnchor="middle" fill={fg} fontSize="8.6" fontWeight="800" fontFamily="Manrope, sans-serif">
        FIX
      </text>
    ),
  },
  cian: {
    bg: '#0468FF',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.4 12.2L12 7L17.6 12.2V17.2H6.4V12.2Z" stroke={fg} strokeWidth="2" strokeLinejoin="round" fill="none" />
        <rect x="10.4" y="13.2" width="3.2" height="4" fill={fg} />
      </>
    ),
  },
  citilink: {
    bg: '#FF5200',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M15.8 8.4C14.8 7.4 13.4 6.8 11.8 6.8C8.8 6.8 6.6 9.1 6.6 12C6.6 14.9 8.8 17.2 11.8 17.2C13.5 17.2 14.9 16.5 15.9 15.4" stroke={fg} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    ),
  },
  eldorado: {
    bg: '#E31E24',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M15.8 7.5H8.2V16.5H15.8" stroke={fg} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <line x1="8.2" y1="12" x2="14.5" y2="12" stroke="#22C55E" strokeWidth="2.3" strokeLinecap="round" />
      </>
    ),
  },
  goldapple: {
    bg: '#C8F526',
    fg: '#111827',
    render: (fg) => (
      <>
        <path d="M12 8.2C9.2 8.2 7.2 10.2 7.2 13C7.2 15.8 9.2 17.8 12 17.8C14.8 17.8 16.8 15.8 16.8 13C16.8 10.2 14.8 8.2 12 8.2Z" fill={fg} />
        <path d="M12 8.2C12 6.5 13.4 5.5 15 5.4" stroke={fg} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  letual: {
    bg: '#002F87',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M8.5 7V16.6H15.5" stroke={fg} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M15.2 6.8L16 8.4L17.6 9.2L16 10L15.2 11.6L14.4 10L12.8 9.2L14.4 8.4Z" fill="#FFD100" />
      </>
    ),
  },
  gloriajeans: {
    bg: '#1E293B',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10" fontWeight="800" fontFamily="Manrope, sans-serif">
        GJ
      </text>
    ),
  },
  ostin: {
    bg: '#27272A',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="10.8" cy="12" r="4.6" stroke={fg} strokeWidth="2.2" fill="none" />
        <circle cx="17.2" cy="8.2" r="1.4" fill="#EF4444" />
      </>
    ),
  },
  teremok: {
    bg: '#D97706',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.5 11.5L12 6.6L17.5 11.5" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M8.5 11.5V17H15.5V11.5" stroke={fg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  shokoladnitsa: {
    bg: '#4A2318',
    fg: '#FDE68A',
    render: (fg) => (
      <>
        <path d="M7.2 10.2H15V13.8C15 15.5 13.5 16.6 11.1 16.6C8.7 16.6 7.2 15.5 7.2 13.8V10.2Z" fill={fg} />
        <path d="M15 11H16.6C17.4 11 18 11.6 18 12.4C18 13.2 17.4 13.8 16.6 13.8H15" stroke={fg} strokeWidth="1.6" fill="none" />
        <rect x="6.5" y="17.2" width="10.2" height="1.25" rx="0.6" fill={fg} />
        <path d="M9.6 8.3C9.6 7.3 10.3 7.2 10.3 6.2M12.5 8.3C12.5 7.3 13.2 7.2 13.2 6.2" stroke={fg} strokeWidth="1.45" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  kroshkakartoshka: {
    bg: '#15803D',
    fg: '#FDE047',
    render: (fg) => (
      <>
        <ellipse cx="12" cy="12.5" rx="6.2" ry="4.6" fill={fg} />
        <circle cx="9.8" cy="11.6" r="1" fill="#15803D" />
        <circle cx="14.2" cy="11.6" r="1" fill="#15803D" />
        <path d="M9.6 14.2C10.8 15.2 13.2 15.2 14.4 14.2" stroke="#15803D" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  samokat: {
    bg: '#FF335F',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="8" cy="15.8" r="1.8" fill={fg} />
        <circle cx="16.2" cy="15.8" r="1.8" fill={fg} />
        <path d="M8 15.8H14.5L15.8 8.2H13.4" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  litres: {
    bg: '#FF6900',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6.2" y="7.2" width="10.2" height="2.4" rx="1.2" fill={fg} />
        <rect x="8.2" y="10.8" width="9.6" height="2.4" rx="1.2" fill={fg} />
        <rect x="6.2" y="14.4" width="11.4" height="2.4" rx="1.2" fill={fg} />
      </>
    ),
  },
  rutube: {
    bg: '#00A1E7',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <polygon points="9.2,8.2 16.6,12 9.2,15.8" fill={fg} />
        <circle cx="17.2" cy="7.4" r="1.5" fill="#FF3B30" />
      </>
    ),
  },
  // --- CIS Tier D (+27) ---
  uaz: {
    bg: '#166534',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="6.8" stroke={fg} strokeWidth="1.35" fill="none" opacity="0.9" />
        <path
          d="M6.4 10.6C8.8 11.2 10.6 12.2 12 14.4C13.4 12.2 15.2 11.2 17.6 10.6C15.4 10 13.4 10.4 12 12C10.6 10.4 8.6 10 6.4 10.6Z"
          fill={fg}
        />
      </>
    ),
  },
  moskvich: {
    bg: '#B91C1C',
    fg: '#FFFFFF',
    render: (fg) => (
      <path
        d="M7 17V9.4L9.2 7.4L12 10.6L14.8 7.4L17 9.4V17H14.8V11.2L12 14.2L9.2 11.2V17H7Z"
        fill={fg}
      />
    ),
  },
  paz: {
    bg: '#2563EB',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6" y="8" width="12" height="7" rx="1.8" stroke={fg} strokeWidth="1.9" fill="none" />
        <line x1="6" y1="12" x2="18" y2="12" stroke={fg} strokeWidth="1.6" />
        <circle cx="8.8" cy="16.4" r="1.5" fill={fg} />
        <circle cx="15.2" cy="16.4" r="1.5" fill={fg} />
      </>
    ),
  },
  mtz: {
    bg: '#DC2626',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="7" y="8.6" width="9.5" height="5.2" rx="1.2" fill={fg} />
        <circle cx="8.8" cy="15.6" r="2.2" fill={fg} />
        <circle cx="15.4" cy="16.2" r="1.6" fill={fg} />
      </>
    ),
  },
  pochta: {
    bg: '#0055A6',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6" y="8" width="12" height="8.4" rx="1.4" stroke={fg} strokeWidth="1.9" fill="none" />
        <path d="M6.4 8.6L12 13L17.6 8.6" stroke={fg} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  delovlin: {
    bg: '#F59E0B',
    fg: '#111827',
    render: (fg) => (
      <>
        <path d="M6.2 9H17.8M6.2 12.2H15.2M6.2 15.4H12.6" stroke={fg} strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="15.4,13.6 18.6,15.4 15.4,17.2" fill={fg} />
      </>
    ),
  },
  utair: {
    bg: '#1E3A8A',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.6" textAnchor="middle" fill={fg} fontSize="10" fontWeight="800" fontFamily="Manrope, sans-serif">
        UT
      </text>
    ),
  },
  nordwind: {
    bg: '#CC1228',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M6.2 15.6L9.8 7.8L13.2 13.2L17.4 7.4L14.4 16.2L11 11L7.8 16.2L6.2 15.6Z"
          fill={fg}
        />
      </>
    ),
  },
  svetofor: {
    bg: '#18181B',
    fg: '#FFFFFF',
    render: () => (
      <>
        <circle cx="12" cy="7.2" r="2" fill="#EF4444" />
        <circle cx="12" cy="12" r="2" fill="#FACC15" />
        <circle cx="12" cy="16.8" r="2" fill="#22C55E" />
      </>
    ),
  },
  dixy: {
    bg: '#F97316',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8 7.5H12.2C15 7.5 16.8 9.4 16.8 12C16.8 14.6 15 16.5 12.2 16.5H8V7.5Z" stroke={fg} strokeWidth="2.3" strokeLinejoin="round" fill="none" />
    ),
  },
  verny: {
    bg: '#E11D48',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="7" stroke={fg} strokeWidth="1.5" fill="none" opacity="0.45" />
        <path d="M7.6 12.4L10.7 15.5L16.8 8.7" stroke={fg} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  youla: {
    bg: '#6D28D9',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M12 5.6V7.8" stroke={fg} strokeWidth="2" strokeLinecap="round" />
        <path d="M6.2 10.2C8.4 8.8 15.6 8.8 17.8 10.2L12 18.2L6.2 10.2Z" fill={fg} />
        <path d="M7.6 11.4H16.4" stroke="#6D28D9" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  kufar: {
    bg: '#00A651',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <rect x="6.5" y="9" width="11" height="7.5" rx="1.6" stroke={fg} strokeWidth="1.9" fill="none" />
        <path d="M9.5 9V7.6C9.5 6.8 10.3 6.4 12 6.4C13.7 6.4 14.5 6.8 14.5 7.6V9" stroke={fg} strokeWidth="1.8" fill="none" />
      </>
    ),
  },
  kari: {
    bg: '#A21CAF',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="15.2" textAnchor="middle" fill={fg} fontSize="8.4" fontWeight="800" fontFamily="Manrope, sans-serif">
        kari
      </text>
    ),
  },
  funday: {
    bg: '#0EA5E9',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="3.6" fill="#FDE047" />
        <path d="M12 5.6V7.2M12 16.8V18.4M5.6 12H7.2M16.8 12H18.4" stroke={fg} strokeWidth="1.9" strokeLinecap="round" />
      </>
    ),
  },
  befree: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="11.2" y="15.4" textAnchor="middle" fill={fg} fontSize="9.8" fontWeight="900" fontFamily="Manrope, sans-serif">
          bf
        </text>
        <circle cx="17.2" cy="8.2" r="1.8" fill="#14D6C8" />
      </>
    ),
  },
  sela: {
    bg: '#156E47',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="7.2" stroke={fg} strokeWidth="1.6" fill="none" />
        <text x="12" y="14.2" textAnchor="middle" fill={fg} fontSize="6.4" fontWeight="800" letterSpacing="0.02em" fontFamily="Manrope, sans-serif">
          sela
        </text>
      </>
    ),
  },
  cofix: {
    bg: '#111827',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <text x="12" y="14.6" textAnchor="middle" fill={fg} fontSize="6.8" fontWeight="900" letterSpacing="-0.02em" fontFamily="Manrope, sans-serif">
          cofix
        </text>
        <rect x="7" y="16.4" width="10" height="1.3" rx="0.65" fill="#FDE68A" />
      </>
    ),
  },
  onepricecoffee: {
    bg: '#F59E0B',
    fg: '#111827',
    render: (fg) => (
      <text x="12" y="15.8" textAnchor="middle" fill={fg} fontSize="10.2" fontWeight="800" fontFamily="Manrope, sans-serif">
        1P
      </text>
    ),
  },
  sushiwok: {
    bg: '#EF4444',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M6.8 11.2H17.2C16.8 14.8 14.8 16.8 12 16.8C9.2 16.8 7.2 14.8 6.8 11.2Z" fill={fg} />
        <path d="M9.6 6.8L12.6 10.6M14.6 6.8L13.6 10.6" stroke={fg} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  mumu: {
    bg: '#1E293B',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="9.2" cy="10" r="2.2" fill={fg} />
        <circle cx="15" cy="14" r="2.6" fill={fg} />
        <circle cx="15.2" cy="8.8" r="1.4" fill="#FDE047" />
        <circle cx="8.6" cy="15.2" r="1.5" fill={fg} />
      </>
    ),
  },
  pikabu: {
    bg: '#8AC858',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path d="M7.6 12.4H16.4L15.1 17.6H8.9L7.6 12.4Z" fill="#D97706" />
        <path
          d="M7 12.4C6.6 10.6 7.8 9.2 9.4 9.2C10 7.6 11.2 6.8 12.4 6.8C13.8 6.8 15 7.7 15.4 9.2C16.8 9.3 17.6 10.7 17 12.4H7Z"
          fill={fg}
        />
        <circle cx="10.4" cy="10.8" r="0.95" fill="#18181B" />
        <circle cx="13.6" cy="10.8" r="0.95" fill="#18181B" />
      </>
    ),
  },
  livejournal: {
    bg: '#1D4ED8',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M7.5 16.5L15.4 8.6L17.4 10.6L9.5 18.5L6.5 18.8L7.5 16.5Z" stroke={fg} strokeWidth="1.8" strokeLinejoin="round" fill="none" />
    ),
  },
  okru: {
    bg: '#EE8208',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="8.8" r="2.4" stroke={fg} strokeWidth="2" fill="none" />
        <path d="M8.4 13.2C10.2 14.6 13.8 14.6 15.6 13.2M12 14.2L9.4 17.4M12 14.2L14.6 17.4" stroke={fg} strokeWidth="2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  mailru: {
    bg: '#005FF9',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12" r="2.6" stroke={fg} strokeWidth="1.9" fill="none" />
        <path d="M14.6 12V13.4C14.6 14.4 15.4 15 16.2 14.4C17.2 13.6 17.6 12.2 17.4 10.8C16.9 8 14.5 6.2 11.6 6.4C8.4 6.6 6.2 9.4 6.5 12.6C6.8 15.6 9.5 17.8 12.6 17.6C13.8 17.5 14.9 17.1 15.8 16.4" stroke={fg} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  rambler: {
    bg: '#315EFB',
    fg: '#FFFFFF',
    render: (fg) => (
      <path d="M8.5 16.8V7.4H13.4C15.2 7.4 16.4 8.5 16.4 10.1C16.4 11.6 15.2 12.6 13.4 12.6H8.5M13 12.6L16.4 16.8" stroke={fg} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  },
  drweb: {
    bg: '#65A30D',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <circle cx="12" cy="12.2" r="2.8" fill={fg} />
        <path d="M7.2 8.4L9.6 10.6M16.8 8.4L14.4 10.6M6.4 12.2H9.2M14.8 12.2H17.6M7.6 16.2L9.8 14M16.4 16.2L14.2 14" stroke={fg} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  smartavia: {
    bg: '#330072',
    fg: '#FFFFFF',
    render: (fg) => (
      <>
        <path
          d="M6.4 15.4C9.2 12.8 12.6 10.6 17.8 8.4C15.6 12.2 12.8 14.8 8.8 16.4L6.4 15.4Z"
          fill="#FF585D"
        />
        <path
          d="M7.2 11.6C9.8 9.4 13.4 7.8 17.4 7.2C14.4 9.6 11.6 11.4 8.4 12.6L7.2 11.6Z"
          fill={fg}
        />
      </>
    ),
  },
  regru: {
    bg: '#00B862',
    fg: '#FFFFFF',
    render: (fg) => (
      <text x="12" y="14.9" textAnchor="middle" fill={fg} fontSize="7" fontWeight="900" letterSpacing="-0.02em" fontFamily="Manrope, sans-serif">
        reg.ru
      </text>
    ),
  },
};

export function BrandLogo({ brandId, name, size = 20, className = '' }: BrandLogoProps) {
  const visual = brandId ? BRAND_VISUALS[brandId] : undefined;
  const monogram = name.replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 2).toUpperCase() || 'M';
  const bg = visual?.bg ?? '#1E293B';
  const fg = visual?.fg ?? '#FFFFFF';
  const needsBorder = bg === '#FFFFFF' || bg === '#F8FAFC';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="6"
        fill={bg}
        stroke={needsBorder ? '#E2E8F0' : 'none'}
        strokeWidth={needsBorder ? '1.2' : '0'}
      />
      {visual ? (
        visual.render(fg)
      ) : (
        <text
          x="12"
          y="15.4"
          textAnchor="middle"
          fill={fg}
          fontSize="9.5"
          fontWeight="800"
          fontFamily="Manrope, sans-serif"
        >
          {monogram}
        </text>
      )}
    </svg>
  );
}
