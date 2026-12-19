import { Link } from 'react-router-dom'
import { useTenant } from '@/contexts/TenantContext'
import { formatPrice } from '@/lib/format'
import {
  getPrimaryImage,
  isPinnedProperty,
  type CatalogProperty,
} from '@/lib/properties'
import { getPropertyTypeMeta, PropertyTypeIcon } from '@/lib/propertyTypes'
import { PinIcon } from '@/components/customer/PropertyIcons'
import { buttonClasses, Card, Chip } from '@/components/ui'

type PropertyCardProps = {
  property: CatalogProperty
}

export function PropertyCard({ property }: PropertyCardProps) {
  const { basePath } = useTenant()
  const image = getPrimaryImage(property.property_images)
  const photoCount = property.property_images.length
  const typeMeta = getPropertyTypeMeta(property.property_type)
  const pinned = isPinnedProperty(property)

  const factChips: string[] = []
  if (property.bedrooms != null && property.bedrooms > 0) {
    factChips.push(`${property.bedrooms} BHK`)
  }
  if (property.size_label?.trim()) {
    factChips.push(property.size_label.trim())
  }
  if (property.parking != null && property.parking > 0) {
    factChips.push(`${property.parking} parking`)
  }
  if (factChips.length < 3 && property.bullet_facts.length > 0) {
    const firstFact = property.bullet_facts[0]?.trim()
    if (firstFact) factChips.push(firstFact)
  }
  const visibleChips = factChips.slice(0, 3)

  const topAmenities = [...(property.nearby_amenities ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, 3)
  const nearText =
    topAmenities.length > 0
      ? topAmenities
          .map((item) => {
            const label =
              item.category.charAt(0).toUpperCase() + item.category.slice(1)
            return `${label} ${item.travel_time}`
          })
          .join(' · ')
      : null

  return (
    <Link
      to={`${basePath}/properties/${property.id}`}
      className="pressable block rounded-[16px]"
    >
      <Card padding="none" className="flex h-full flex-col overflow-hidden">
        <div className="relative aspect-[4/3] w-full bg-[#ECE8E1]">
          {image ? (
            <img
              src={image.public_url}
              alt={image.alt_text ?? property.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center gap-2 ${typeMeta.tintClass}`}
            >
              <PropertyTypeIcon type={property.property_type} className="h-10 w-10" />
              <span className="text-[16px] font-medium">No photo</span>
            </div>
          )}

          {pinned && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--primary)] px-3 py-1 text-[16px] font-semibold leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.22)]">
              <span aria-hidden="true">★</span>
              <span>Featured</span>
            </span>
          )}

          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[16px] font-semibold leading-none text-[var(--ink)] shadow-[0_2px_8px_rgba(0,0,0,0.16)]">
            <PropertyTypeIcon type={property.property_type} className="h-4 w-4 text-[var(--primary)]" />
            <span>{typeMeta.shortLabel}</span>
          </span>

          {photoCount > 0 && (
            <span className="absolute right-3 bottom-3 rounded-full bg-[#1A1A1A]/80 px-2.5 py-1 text-[16px] font-semibold leading-none text-white">
              1/{photoCount}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <p className="text-price text-[var(--primary)]">
            {formatPrice(property.price_min, property.price_max)}
          </p>

          <h3 className="text-title mt-1.5 line-clamp-2 text-[var(--ink)]">
            {property.title}
          </h3>

          <p className="text-meta mt-1.5 flex items-start gap-1.5 text-[var(--muted)]">
            <PinIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <span className="line-clamp-1">{property.location}</span>
          </p>

          {visibleChips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {visibleChips.map((chip) => (
                <Chip key={chip}>{chip}</Chip>
              ))}
            </div>
          )}

          {nearText && (
            <p className="text-meta mt-3 line-clamp-1 text-[var(--muted)]">
              Near: {nearText}
            </p>
          )}

          <div className="mt-auto pt-4">
            <span className={buttonClasses({ variant: 'outline', size: 'lg', fullWidth: true })}>
              View details
            </span>
          </div>
        </div>
      </Card>
    </Link>
  )
}
