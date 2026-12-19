import type { ReactNode } from 'react'

export type PropertyTypeValue =
  | 'apartment'
  | 'house'
  | 'bungalow'
  | 'baganbari'
  | 'plot'
  | 'commercial'
  | 'farmhouse'

export type PropertyTypeMeta = {
  value: PropertyTypeValue
  label: string
  shortLabel: string
  tintClass: string
}

export const PROPERTY_TYPE_LIST: readonly PropertyTypeMeta[] = [
  {
    value: 'apartment',
    label: 'Flat / Apartment',
    shortLabel: 'Flat',
    tintClass: 'bg-[#E9EFF8] text-[#14315C]',
  },
  {
    value: 'house',
    label: 'Independent House',
    shortLabel: 'House',
    tintClass: 'bg-[#EEF2EB] text-[#284D37]',
  },
  {
    value: 'bungalow',
    label: 'Bungalow',
    shortLabel: 'Bungalow',
    tintClass: 'bg-[#F5EFE6] text-[#6B4423]',
  },
  {
    value: 'baganbari',
    label: 'Baganbari (Garden House)',
    shortLabel: 'Baganbari',
    tintClass: 'bg-[#E6F4EC] text-[#0E7A4B]',
  },
  {
    value: 'plot',
    label: 'Plot / Land',
    shortLabel: 'Plot / Land',
    tintClass: 'bg-[#F6F0DF] text-[#7A5400]',
  },
  {
    value: 'commercial',
    label: 'Commercial',
    shortLabel: 'Commercial',
    tintClass: 'bg-[#ECEEF2] text-[#334155]',
  },
  {
    value: 'farmhouse',
    label: 'Farmhouse',
    shortLabel: 'Farmhouse',
    tintClass: 'bg-[#EBF3E8] text-[#2D5A27]',
  },
] as const

export function getPropertyTypeMeta(value: string): {
  value: string
  label: string
  shortLabel: string
  tintClass: string
} {
  const found = PROPERTY_TYPE_LIST.find((item) => item.value === value)
  if (found) return found

  const fallbackLabel = value
    ? value
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
    : 'Property'

  return {
    value: value || 'other',
    label: fallbackLabel,
    shortLabel: fallbackLabel,
    tintClass: 'bg-[#F1EDE6] text-[#4B5563]',
  }
}

export function PropertyTypeIcon({
  type,
  className = 'h-6 w-6',
}: {
  type: string
  className?: string
}): ReactNode {
  switch (type) {
    case 'apartment':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3" />
        </svg>
      )
    case 'house':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
          <path d="M9.5 21v-6h5v6" />
        </svg>
      )
    case 'bungalow':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M2 12 12 5l10 7" />
          <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
          <path d="M2 16h20M9 20v-4h6v4" />
        </svg>
      )
    case 'baganbari':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M3 13 10 7l7 6" />
          <path d="M5 12v8h10v-8" />
          <path d="M19 20v-5" />
          <circle cx="19" cy="11.5" r="3" />
        </svg>
      )
    case 'plot':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M4 6l8-3 8 3v12l-8 3-8-3V6z" />
          <path d="M12 3v18M4 12l8 3 8-3" />
        </svg>
      )
    case 'commercial':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M3 9l1.5-5h15L21 9" />
          <path d="M4 9v11h16V9" />
          <path d="M3 9c0 1.66 1.34 3 3 3s3-1.34 3-3c0 1.66 1.34 3 3 3s3-1.34 3-3c0 1.66 1.34 3 3 3s3-1.34 3-3" />
          <path d="M9.5 20v-5h5v5" />
        </svg>
      )
    case 'farmhouse':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M3 11 12 4l9 7" />
          <path d="M5 10v10h14V10" />
          <path d="M8 20v-6h8v6M8 14l8 6M16 14l-8 6" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
        </svg>
      )
  }
}
