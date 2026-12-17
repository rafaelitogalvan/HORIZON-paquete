import React from 'react';

interface IconProps {
  size?: number;
}

const SvgBase: React.FC<{ size?: number; children: React.ReactNode }> = ({ size = 16, children }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const RfIconMap: Record<string, React.FC<IconProps>> = {
  'radioenlace-3d': ({ size }) => (
    <SvgBase size={size}>
      <path d="M3 16V7M17 16V7" />
      <ellipse cx="10" cy="8" rx="6.5" ry="3.2" strokeDasharray="2 1.5" />
      <line x1="3.5" y1="8" x2="16.5" y2="8" />
      <rect x="8.5" y="10.5" width="3" height="5.5" />
    </SvgBase>
  ),
  'perfil-2d': ({ size }) => (
    <SvgBase size={size}>
      <path d="M2 15h16M3 15V6M17 15V6" />
      <path d="M3 6.5 Q10 2 17 6.5 Q10 11 3 6.5" />
      <rect x="8.5" y="9" width="3" height="6" />
    </SvgBase>
  ),
  'arquitectura': ({ size }) => (
    <SvgBase size={size}>
      <rect x="2" y="4" width="5" height="4" rx="1" />
      <rect x="13" y="4" width="5" height="4" rx="1" />
      <rect x="7.5" y="12.5" width="5" height="4" rx="1" />
      <path d="M7 6h6M15.5 8v6.5h-3M7.5 14.5H4.5V8" />
    </SvgBase>
  ),
  'respuesta-temporal': ({ size }) => (
    <SvgBase size={size}>
      <path d="M2.5 16.5h15M2.5 3.5v13" />
      <path d="M3.5 6.5h4l3.5 7.5c1-4.5 2.5-7 6-7.5" />
    </SvgBase>
  ),
  'comparacion': ({ size }) => (
    <SvgBase size={size}>
      <path d="M2.5 16h15" />
      <path d="M3 6h4l3 7 3-6 4-1" />
      <path d="M3 9c3.5 0 5-3 7-3s3.5 5 7 3" strokeDasharray="2 1.5" />
    </SvgBase>
  ),
  'contraste-26ghz': ({ size }) => (
    <SvgBase size={size}>
      <path d="M2.5 16.5h15M2.5 3.5v13" />
      <path d="M3.5 6c3 0 4.5 8.5 6.5 8.5S13.5 6 16.5 6" />
      <circle cx="7" cy="9" r="0.9" fill="currentColor" />
      <circle cx="10" cy="14" r="0.9" fill="currentColor" />
      <circle cx="13" cy="9.5" r="0.9" fill="currentColor" />
    </SvgBase>
  ),
  'apc': ({ size }) => (
    <SvgBase size={size}>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 10l3.8-3.2" />
      <path d="M6.5 13.5h7" strokeDasharray="1.8 1.4" />
    </SvgBase>
  ),
  'estabilidad': ({ size }) => (
    <SvgBase size={size}>
      <circle cx="10" cy="10" r="6" strokeDasharray="2 1.5" />
      <path d="M2.5 10h15M10 2.5v15" />
      <circle cx="7.5" cy="10" r="1.5" fill="currentColor" />
    </SvgBase>
  ),
  'planos-fase': ({ size }) => (
    <SvgBase size={size}>
      <path d="M3 17L17 3" strokeDasharray="2 1.5" />
      <path d="M3 13c3.5-5 8-5.5 14-1.5" />
      <path d="M5 15V9.5h4.5V7h3" />
    </SvgBase>
  ),
  'bifurcaciones': ({ size }) => (
    <SvgBase size={size}>
      <path d="M2.5 10h6.5" />
      <path d="M9 10c2.2-2.5 4.8-4.5 8.5-5" />
      <path d="M9 10c2.2 2.5 4.8 4.5 8.5 5" />
      <line x1="9" y1="3.5" x2="9" y2="16.5" strokeDasharray="1.6 1.6" />
    </SvgBase>
  ),
  'atlas': ({ size }) => (
    <SvgBase size={size}>
      <rect x="3" y="3" width="14" height="14" rx="1.5" />
      <path d="M3 10h14M11 3v14" />
      <circle cx="13.5" cy="13" r="1.4" fill="currentColor" />
    </SvgBase>
  ),
  'superficies-3d': ({ size }) => (
    <SvgBase size={size}>
      <path d="M3 13.5l7-4 7 4-7 4-7-4z" />
      <path d="M3 9.5l7-4 7 4" />
      <path d="M6.5 7.5v6M13.5 7.5v6" />
    </SvgBase>
  ),
  'optimizacion': ({ size }) => (
    <SvgBase size={size}>
      <path d="M3 16.5h14M3 3.5v13" />
      <path d="M4.5 5.5c2 5.5 5.5 8 11.5 9" />
      <circle cx="7.5" cy="10.5" r="1.3" fill="currentColor" />
      <circle cx="11.5" cy="13" r="1.3" fill="currentColor" />
    </SvgBase>
  ),
  'laboratorio': ({ size }) => (
    <SvgBase size={size}>
      <path d="M7.5 3h5M8.5 3v4.5L4.5 15a1.5 1.5 0 001.3 2.2h8.4a1.5 1.5 0 001.3-2.2l-4-7.5V3" />
      <path d="M6.5 12.5h7" />
    </SvgBase>
  ),
  'sensibilidad-mc': ({ size }) => (
    <SvgBase size={size}>
      <path d="M2.5 16h15" />
      <path d="M3.5 16c2.2 0 3.8-10.5 6.5-10.5S14.3 16 16.5 16" />
      <path d="M7 16v-4M10 16V6M13 16v-5" />
    </SvgBase>
  ),
  'experimentos': ({ size }) => (
    <SvgBase size={size}>
      <rect x="3" y="4" width="14" height="12" rx="1.5" />
      <path d="M3 8.5h14M7 12h6" />
    </SvgBase>
  ),
  'multipanel': ({ size }) => (
    <SvgBase size={size}>
      <rect x="2.5" y="3" width="15" height="14" rx="1.5" />
      <path d="M9.5 3v14M9.5 10h8" />
    </SvgBase>
  ),
};
