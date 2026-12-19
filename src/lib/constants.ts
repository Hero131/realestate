import { PROPERTY_TYPE_LIST, type PropertyTypeValue } from '@/lib/propertyTypes'

export const PROPERTY_TYPES = PROPERTY_TYPE_LIST.map((item) => ({
  value: item.value,
  label: item.label,
}))

export const PROPERTY_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'unpublished', label: 'Unpublished' },
] as const

export type PropertyType = PropertyTypeValue
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number]['value']

export function formatPrice(priceMin: number | null, priceMax: number | null): string {
  if (priceMin == null && priceMax == null) return 'Price on request'

  const format = (value: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(value)

  if (priceMin != null && priceMax != null && priceMin !== priceMax) {
    return `${format(priceMin)} – ${format(priceMax)}`
  }

  return format(priceMin ?? priceMax!)
}

export function statusLabel(status: string): string {
  return PROPERTY_STATUSES.find((item) => item.value === status)?.label ?? status
}
