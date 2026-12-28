import { Link } from 'react-router-dom'
import { useTenant } from '@/contexts/TenantContext'
import { calcDefaultMonthlyEmi } from '@/lib/emi'
import { formatPrice } from '@/lib/format'
import {
  getPrimaryImage,
  isPinnedProperty,
  type CatalogProperty,
} from '@/lib/properties'
import { getPropertyTypeMeta, PropertyTypeIcon } from '@/lib/propertyTypes'
import { parseYouTubeId } from '@/lib/youtube'
import { PinIcon, PlayIcon } from '@/components/customer/PropertyIcons'
import { buttonClasses, Card, Chip } from '@/components/ui'

type PropertyCardProps = {
  property: CatalogProperty
}

export function PropertyCard({ property }: PropertyCardProps) {
  const { basePath } = useTenant()
  const image = getPrimaryImage(property.property_images)
  const photoCount = property.property_images.length
  const typeMeta = getPropertyTypeMeta(property.property_type)
  const isSold = property.availability === 'sold'
  const pinned = !isSold && isPinnedProperty(property)
  const hasVideo = Boolean(parseYouTubeId(property.video_url))
  const emiPrice = property.price_min ?? property.price_max
  const showEmi = !isSold && emiPrice != null && emiPrice > 0
  const emiFromText = showEmi
    ? `EMI from ≈ ${formatPrice(calcDefaultMonthlyEmi(emiPrice), null)}/month`
    : null
  const detailsUrl = `${basePath}/properties/${property.id}`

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
    <Card padding="none" className="flex h-full flex-col overflow-hidden">
      <Link to={detailsUrl} className="pressable block">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECE8E1]">
          {image ? (
            <img
              src={image.public_url}
              alt={image.alt_text ?? property.title}
              loading="lazy"
              className={`h-full w-full object-cover ${
                isSold ? 'opacity-60 grayscale' : ''
              }`}
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center gap-2 ${typeMeta.tintClass} ${
                isSold ? 'opacity-60 grayscale' : ''
              }`}
            >
              <PropertyTypeIcon type={property.property_type} className="h-10 w-10" />
              <span className="text-[16px] font-medium">No photo</span>
            </div>
          )}

          {/* Centered translucent play circle when property has a video tour */}
          {hasVideo && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 flex h-[56px] w-[56px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white shadow-[0_4px_14px_rgba(0,0,0,0.3)] ring-2 ring-white/80"
            >
              <PlayIcon className="ml-0.5 h-7 w-7" />
            </span>
          )}

          {/* Top-left: SOLD ribbon OR Featured badge */}
          {isSold ? (
            <span className="absolute top-3 left-3 rounded-[8px] bg-[#991B1B] px-3 py-1 text-[16px] font-extrabold leading-none tracking-wide text-white shadow-[0_2px_8px_rgba(0,0,0,0.28)]">
              SOLD
            </span>
          ) : (
            pinned && (
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--primary)] px-3 py-1 text-[16px] font-semibold leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.22)]">
                <span aria-hidden="true">★</span>
                <span>Featured</span>
              </span>
            )
          )}

          {/* Top-right: red Tour video pill */}
          {hasVideo && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#CC0000] px-2.5 py-1 text-[16px] font-semibold leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.24)]">
              <PlayIcon className="h-3.5 w-3.5" />
              <span>Tour video</span>
            </span>
          )}

          {/* Bottom-left: property type */}
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[16px] font-semibold leading-none text-[var(--ink)] shadow-[0_2px_8px_rgba(0,0,0,0.16)]">
            <PropertyTypeIcon type={property.property_type} className="h-4 w-4 text-[var(--primary)]" />
            <span>{typeMeta.shortLabel}</span>
          </span>

          {/* Bottom-right: photo counter */}
          {photoCount > 0 && (
            <span className="absolute right-3 bottom-3 rounded-full bg-[#1A1A1A]/80 px-2.5 py-1 text-[16px] font-semibold leading-none text-white">
              1/{photoCount}
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Link to={detailsUrl} className="block">
          {/* Price (left) + Code pill (right) */}
          <div className="flex items-center justify-between gap-2">
            <p
              className={`text-price min-w-0 truncate ${
                isSold ? 'text-[var(--muted)]' : 'text-[var(--primary)]'
              }`}
            >
              {formatPrice(property.price_min, property.price_max)}
            </p>
            <span className="inline-flex h-[36px] shrink-0 items-center rounded-[10px] border-2 border-[var(--primary)] bg-[var(--surface)] px-2.5 text-[16px] font-bold leading-none text-[var(--primary)]">
              {property.code}
            </span>
          </div>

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
        </Link>

        {emiFromText && (
          <Link
            to={`${detailsUrl}#emi`}
            className="mt-3 inline-flex min-h-[36px] items-center text-[16px] font-semibold text-[var(--primary)] hover:underline"
          >
            {emiFromText}
          </Link>
        )}

        {nearText && (
          <p className="text-meta mt-2 line-clamp-1 text-[var(--muted)]">
            Near: {nearText}
          </p>
        )}

        <div className="mt-auto pt-4">
          <Link
            to={detailsUrl}
            className={buttonClasses({ variant: 'outline', size: 'lg', fullWidth: true })}
          >
            View details
          </Link>
        </div>
      </div>
    </Card>
  )
}
