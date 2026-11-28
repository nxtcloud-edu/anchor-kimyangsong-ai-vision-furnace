import type { SVGProps } from 'react'

/** Inline SVG glyphs drawn after the reference screenshots. They inherit `currentColor`. */
type P = SVGProps<SVGSVGElement> & { size?: number }

const base = (size: number, p: P) => ({
  width: size,
  height: size,
  fill: 'none',
  stroke: 'currentColor',
  'aria-hidden': true,
  ...p,
})

export const HomeIcon = ({ size = 30, ...p }: P) => (
  <svg viewBox="0 0 30 30" strokeWidth={2.2} strokeLinejoin="round" {...base(size, p)}>
    <path d="M2 12.2 15 2l13 10.2V28H2Z" />
  </svg>
)

export const ScheduleIcon = ({ size = 30, ...p }: P) => (
  <svg viewBox="0 0 30 30" strokeWidth={2} {...base(size, p)}>
    <rect x="1" y="1" width="28" height="28" />
    <path d="M1 8h28M1 15h28M1 22h28" />
  </svg>
)

/** Ring with a centre dot and eight ticks — used for 설정 and 시스템 설정. */
export const GearIcon = ({ size = 30, ...p }: P) => (
  <svg viewBox="0 0 30 30" {...base(size, p)}>
    <circle cx="15" cy="15" r="10" strokeWidth={2.6} />
    <circle cx="15" cy="15" r="2.3" fill="currentColor" stroke="none" />
    <path d="M15 1v4M15 25v4M1 15h4M25 15h4" strokeWidth={3.2} />
    <path d="m5.1 5.1 2.2 2.2M22.7 22.7l2.2 2.2M5.1 24.9l2.2-2.2M22.7 7.3l2.2-2.2" strokeWidth={2.4} />
  </svg>
)

export const GridIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} {...base(size, p)}>
    <rect x="1" y="1" width="30" height="30" />
    <path d="M8.5 1v30M16 1v30M23.5 1v30M1 8.5h30M1 16h30M1 23.5h30" />
  </svg>
)

export const CameraIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" {...base(size, p)}>
    <rect x="1.5" y="1.5" width="29" height="29" strokeWidth={2.2} />
    <rect x="10" y="10" width="12" height="12" fill="currentColor" stroke="none" />
  </svg>
)

export const NetworkIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...base(size, p)}>
    <path d="m7.5 12.5 8 6v-6l9 7" />
  </svg>
)

export const HeatIcon = ({ size = 34, ...p }: P) => (
  <svg viewBox="0 0 34 32" strokeWidth={2.4} strokeLinecap="round" {...base(size, p)}>
    <path d="M6 18.5C1.5 21.5 2.5 27 9 28.8c5 1.4 11 1.4 16 0 6.5-1.8 7.5-7.3 3-10.3" />
    <path d="M8.5 24c5 2.6 12 2.6 17 0" />
    <path d="M12 3.5c-3 3-3 5 0 8s3 5.5 0 9M17.5 3c-3 3-3 5 0 8s3 5.5 0 9.5M23 3.5c-3 3-3 5 0 8s3 5.5 0 9" />
  </svg>
)

export const SafeIcon = ({ size = 37, ...p }: P) => (
  <svg viewBox="0 0 37 37" strokeWidth={2.2} strokeLinejoin="round" {...base(size, p)}>
    <path d="M18.5 1.5 35.5 18.5 18.5 35.5 1.5 18.5Z" />
    <path d="M18.5 7.5 29.5 18.5 18.5 29.5 7.5 18.5Z" fill="currentColor" stroke="none" />
  </svg>
)

export const WarnIcon = ({ size = 44, ...p }: P) => (
  <svg viewBox="0 0 44 44" {...base(size, p)}>
    <circle cx="22" cy="22" r="20.5" strokeWidth={2} />
    <path d="M22 11.5v14" strokeWidth={3.4} strokeLinecap="round" />
    <circle cx="22" cy="31.5" r="2.1" fill="currentColor" stroke="none" />
  </svg>
)

export const InfoIcon = ({ size = 44, ...p }: P) => (
  <svg viewBox="0 0 44 44" {...base(size, p)}>
    <circle cx="22" cy="22" r="20.5" strokeWidth={2} />
    <circle cx="22" cy="13" r="2.4" fill="currentColor" stroke="none" />
    <path d="M22 19v13" strokeWidth={3.6} strokeLinecap="round" />
  </svg>
)

export const TrayIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} strokeLinejoin="round" {...base(size, p)}>
    <path d="M2 18h8l2 4h8l2-4h8v10H2Z" />
    <path d="M6 18V6h20v12" />
  </svg>
)

export const SparkleIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} strokeLinejoin="round" {...base(size, p)}>
    <path d="M13 3c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z" />
    <path d="M24 19c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5Z" />
  </svg>
)

export const GaugeIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} strokeLinecap="round" {...base(size, p)}>
    <circle cx="16" cy="16" r="13.5" />
    <path d="m16 16 6-6" />
    <circle cx="16" cy="16" r="2" fill="currentColor" stroke="none" />
  </svg>
)

export const MoonIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} strokeLinejoin="round" {...base(size, p)}>
    <path d="M26 20.5A11.5 11.5 0 0 1 11.5 6a11.5 11.5 0 1 0 14.5 14.5Z" />
  </svg>
)

export const DeviceIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} {...base(size, p)}>
    <rect x="2" y="2" width="28" height="28" rx="3" />
    <circle cx="16" cy="9.5" r="1.8" fill="currentColor" stroke="none" />
    <path d="M16 14v10" strokeWidth={2.8} strokeLinecap="round" />
  </svg>
)

export const QrIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} {...base(size, p)}>
    <rect x="2" y="2" width="11" height="11" />
    <rect x="19" y="2" width="11" height="11" />
    <rect x="2" y="19" width="11" height="11" />
    <path d="M19 19h4v4h-4zM26 26h4v4h-4zM19 27v3M27 19h3" />
  </svg>
)

export const UpdateIcon = ({ size = 32, ...p }: P) => (
  <svg viewBox="0 0 32 32" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...base(size, p)}>
    <path d="M27 16A11 11 0 1 1 23.8 8.2" />
    <path d="M27 3v7h-7" />
  </svg>
)

export const ArrowDownIcon = ({ size = 34, ...p }: P) => (
  <svg viewBox="0 0 34 34" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" {...base(size, p)}>
    <path d="M17 2v29M4 18l13 13 13-13" />
  </svg>
)

export const ArrowUpIcon = ({ size = 34, ...p }: P) => (
  <svg viewBox="0 0 34 34" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" {...base(size, p)}>
    <path d="M17 32V3M4 16 17 3l13 13" />
  </svg>
)

export const PlayIcon = ({ size = 38, ...p }: P) => (
  <svg viewBox="0 0 32 38" {...base(size, p)} width={(size * 32) / 38} fill="currentColor" stroke="none">
    <path d="M0 0 32 19 0 38Z" />
  </svg>
)
