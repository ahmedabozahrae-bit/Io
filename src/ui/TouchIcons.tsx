import { TouchButtonLayout } from '../core/types';

export function TouchIcon({ id, size = 22 }: { id: TouchButtonLayout['id'] | 'gyro'; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 28 28',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (id) {
    case 'fire':
      // Bold tactical muzzle reticle + spark burst
      return (
        <svg {...props}>
          <circle cx="14" cy="14" r="6" />
          <circle cx="14" cy="14" r="1.8" fill="currentColor" stroke="none" />
          <path d="M14 2v4M14 22v4M2 14h4M22 14h4" />
          <path d="M6.5 6.5l2 2M19.5 19.5l2 2M21.5 6.5l-2 2M8.5 19.5l-2 2" strokeWidth="1.5" />
        </svg>
      );
    case 'ads':
      // Precision optical scope rings + stadia
      return (
        <svg {...props}>
          <circle cx="14" cy="14" r="9" />
          <circle cx="14" cy="14" r="4" strokeWidth="1.4" />
          <path d="M14 2v6M14 20v6M2 14h6M20 14h6" />
          <circle cx="14" cy="14" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'jump':
      // Twin tactical chevron boots launch arrow
      return (
        <svg {...props}>
          <path d="M7 17l7-7 7 7" strokeWidth="2.4" />
          <path d="M8 22l6-6 6 6" strokeWidth="1.8" opacity="0.7" />
          <path d="M11 6h6" strokeWidth="1.6" />
        </svg>
      );
    case 'slide':
      // Low-profile angled dash operator silhouette
      return (
        <svg {...props}>
          <circle cx="18" cy="7" r="2.2" fill="currentColor" stroke="none" />
          <path d="M6 21l8-4 6-6" strokeWidth="2.4" />
          <path d="M4 23h17" strokeWidth="1.6" opacity="0.7" />
          <path d="M4 13h5M3 16.5h4" strokeWidth="1.5" />
        </svg>
      );
    case 'crouch':
      // Tactical kneeling crouch silhouette
      return (
        <svg {...props}>
          <circle cx="15" cy="7.5" r="2.4" fill="currentColor" stroke="none" />
          <path d="M10 14l4-2.5 3.5 3-1.5 5H20" strokeWidth="2.3" />
          <path d="M9 14.5l3 5.5H8" strokeWidth="2.2" />
          <path d="M5 23h18" strokeWidth="1.5" opacity="0.6" />
        </svg>
      );
    case 'reload':
      // Curved magazine arrows + bullet
      return (
        <svg {...props}>
          <path d="M6 12a8 8 0 0 1 13.7-4.5L22 10" />
          <path d="M22 5v5h-5" />
          <path d="M22 16a8 8 0 0 1-13.7 4.5L6 18" />
          <path d="M6 23v-5h5" />
          <rect x="12.2" y="10.5" width="3.6" height="7" rx="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'swap':
      // Dual opposing weapon swap arrows
      return (
        <svg {...props}>
          <path d="M5 10h16l-4-4" strokeWidth="2.2" />
          <path d="M23 18H7l4 4" strokeWidth="2.2" />
        </svg>
      );
    case 'grenade':
      // Segmented pineapple frag grenade silhouette
      return (
        <svg {...props}>
          <path d="M11 6h6v3h-6z" />
          <path d="M17 6c3 0 4 2 4 5" strokeWidth="1.6" />
          <circle cx="19" cy="5.5" r="2" strokeWidth="1.5" />
          <ellipse cx="14" cy="17" rx="6" ry="7.2" fill="currentColor" fillOpacity="0.18" />
          <path d="M8.5 14h11M8.5 20h11M14 10v14" strokeWidth="1.3" />
        </svg>
      );
    case 'fury':
      // High-energy overdrive lightning diamond
      return (
        <svg {...props}>
          <polygon points="14,2 25,14 14,26 3,14" strokeWidth="1.8" />
          <path d="M15.5 7L9.5 15h4.5l-1.5 6 6-8H14z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'gyro':
      // 3-axis gyroscope tilt sensor icon
      return (
        <svg {...props}>
          <circle cx="14" cy="14" r="2.2" fill="currentColor" stroke="none" />
          <ellipse cx="14" cy="14" rx="10" ry="4.5" />
          <ellipse cx="14" cy="14" rx="10" ry="4.5" transform="rotate(60 14 14)" />
          <ellipse cx="14" cy="14" rx="10" ry="4.5" transform="rotate(-60 14 14)" />
        </svg>
      );
  }
}
