import type { SVGProps } from 'react'

export type IconName =
  | 'sparkles'
  | 'link'
  | 'users'
  | 'lock'
  | 'unlock'
  | 'sliders'
  | 'exit'
  | 'monitor'
  | 'dice'
  | 'check'
  | 'arrow'
  | 'close'
  | 'copy'
  | 'play'
  | 'stop'
  | 'shield'
  | 'live'
  | 'chevron'
  | 'cards'
  | 'download'
  | 'bell'
  | 'volume'
  | 'mute'
  | 'maximize'
  | 'minimize'

type Props = SVGProps<SVGSVGElement> & {
  name: IconName
  size?: number
}

const paths: Record<IconName, React.ReactNode> = {
  sparkles: (
    <>
      <path d="M12 3.2l1.35 3.85 3.85 1.35-3.85 1.35L12 13.6l-1.35-3.85L6.8 8.4l3.85-1.35L12 3.2Z" />
      <path d="M18.4 14.2l.72 2.08 2.08.72-2.08.72-.72 2.08-.72-2.08-2.08-.72 2.08-.72.72-2.08ZM5.1 13.8l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6.6-1.7Z" />
    </>
  ),
  link: (
    <>
      <path d="M10.2 13.8a4.2 4.2 0 0 0 6 0l2.4-2.4a4.243 4.243 0 0 0-6-6l-1.4 1.4" />
      <path d="M13.8 10.2a4.2 4.2 0 0 0-6 0l-2.4 2.4a4.243 4.243 0 0 0 6 6l1.4-1.4" />
    </>
  ),
  users: (
    <>
      <path d="M16.2 19v-1.6a3.6 3.6 0 0 0-3.6-3.6H7.4A3.6 3.6 0 0 0 3.8 17.4V19" />
      <circle cx="10" cy="7.6" r="3.4" />
      <path d="M20.2 19v-1.6a3.6 3.6 0 0 0-2.7-3.48M15.4 4.32a3.4 3.4 0 0 1 0 6.56" />
    </>
  ),
  lock: (
    <>
      <rect x="4.8" y="10.2" width="14.4" height="9.4" rx="3.2" />
      <path d="M8.4 10.2V7.4a3.6 3.6 0 0 1 7.2 0v2.8" />
      <path d="M12 14v2.2" />
    </>
  ),
  unlock: (
    <>
      <rect x="4.8" y="10.2" width="14.4" height="9.4" rx="3.2" />
      <path d="M8.4 10.2V7.4a3.6 3.6 0 0 1 6.9-1.3" />
      <path d="M12 14v2.2" />
    </>
  ),
  sliders: (
    <>
      <path d="M5 7.5h14M5 12h14M5 16.5h14" />
      <circle cx="9" cy="7.5" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="16.5" r="1.8" fill="currentColor" stroke="none" />
    </>
  ),
  exit: (
    <>
      <path d="M10 4.8H6.6A1.8 1.8 0 0 0 4.8 6.6v10.8a1.8 1.8 0 0 0 1.8 1.8H10" />
      <path d="M14.2 15.6l3.6-3.6-3.6-3.6M17.6 12H9.4" />
    </>
  ),
  monitor: (
    <>
      <rect x="3.4" y="4.6" width="17.2" height="12.2" rx="2.6" />
      <path d="M9 20h6M12 16.8V20" />
      <path d="M8.6 11.2l2.1-2 2.2 2 2.5-3.2" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="8.6" cy="8.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="8.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="8.6" cy="15.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="15.4" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  volume: (
    <>
      <path d="M5 9.5h3.2L12.5 6v12L8.2 14.5H5z" />
      <path d="M15.4 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4" />
    </>
  ),
  mute: (
    <>
      <path d="M5 9.5h3.2L12.5 6v12L8.2 14.5H5z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  maximize: (
    <>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </>
  ),
  minimize: (
    <>
      <path d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5" />
    </>
  ),
  check: <path d="M5 12.6l4.4 4.4L19 7.4" />,
  arrow: <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  copy: (
    <>
      <rect x="8.4" y="8.4" width="11" height="11" rx="2.6" />
      <path d="M15.6 5.6A2.2 2.2 0 0 0 13.4 4H6.6A2.6 2.6 0 0 0 4 6.6v6.8a2.2 2.2 0 0 0 1.6 2.1" />
    </>
  ),
  play: <path d="M9 6.8l8.2 5.2L9 17.2V6.8Z" fill="currentColor" stroke="none" />,
  stop: <rect x="7.2" y="7.2" width="9.6" height="9.6" rx="2.2" fill="currentColor" stroke="none" />,
  shield: (
    <>
      <path d="M12 3.6l7 2.6v5.2c0 4.2-2.9 7.4-7 9-4.1-1.6-7-4.8-7-9V6.2l7-2.6Z" />
      <path d="M9.2 12l2 2 3.6-3.8" />
    </>
  ),
  live: (
    <>
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
      <path d="M6.8 6.8a7.4 7.4 0 0 0 0 10.4M17.2 6.8a7.4 7.4 0 0 1 0 10.4M4.2 4.2a11 11 0 0 0 0 15.6M19.8 4.2a11 11 0 0 1 0 15.6" />
    </>
  ),
  chevron: <path d="M6 9.5l6 5 6-5" />,
  cards: (
    <>
      <rect x="3.4" y="6.4" width="12.6" height="11.2" rx="2.4" />
      <path d="M7.8 3.4h9.2a2.6 2.6 0 0 1 2.6 2.6v9.4" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.2v10.2M8.4 10.8l3.6 3.6 3.6-3.6" />
      <path d="M5.2 17.4v1.4a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6v-1.4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 10.6a6 6 0 0 0-12 0c0 5-2 6.2-2 6.2h16s-2-1.2-2-6.2Z" />
      <path d="M10.1 19.6a2.1 2.1 0 0 0 3.8 0" />
    </>
  ),
}

export function Icon({ name, size = 20, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  )
}
