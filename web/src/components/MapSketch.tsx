import type { Config } from '@/map/types';

/** A map's colours at a glance, drawn without loading a map. */
export function MapSketch({ colors, marker, className }: { colors: Config['colors']; marker: string; className?: string }) {
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width="160" height="90" fill={colors.land} />
      <path d="M0 62c22-9 34 4 52 8s22 20 22 20H0Z" fill={colors.water} />
      <path d="M104 0h56v36c-18 9-34 6-44-6S102 10 104 0Z" fill={colors.nature} />
      <g fill={colors.building}><rect x="22" y="16" width="16" height="11" rx="1" /><rect x="42" y="14" width="11" height="13" rx="1" /><rect x="96" y="60" width="17" height="11" rx="1" /><rect x="118" y="60" width="11" height="15" rx="1" /></g>
      <g fill="none" strokeLinecap="round">
        <path d="M-5 42 60 36 100 50 165 44M62-5 60 36 78 95" stroke={colors.outline} strokeWidth="6" /><path d="M-5 42 60 36 100 50 165 44M62-5 60 36 78 95" stroke={colors.road} strokeWidth="4.4" />
        <path d="M165 78 100 50 84-5" stroke={colors.outline} strokeWidth="7" /><path d="M165 78 100 50 84-5" stroke={colors.highway} strokeWidth="5.4" />
      </g>
      <rect x="14" y="48" width="30" height="3" rx="1.5" fill={colors.label} opacity=".75" />
      <path transform="translate(91 22)" d="M9 0C4 0 0 4 0 8.800 0 15.400 9 22.500 9 22.500s9-7.100 9-13.700C18 4 14 0 9 0Z" fill={marker} />
    </svg>
  );
}
