import { useMemo } from 'react'
import { getPrimaryImage, type CatalogProperty } from '@/lib/properties'
import { getPropertyTypeMeta, PropertyTypeIcon } from '@/lib/propertyTypes'
import { CheckIcon, GridIcon } from '@/components/customer/PropertyIcons'
import { Select } from '@/components/ui'

export const BUDGET_PRESETS = [
  { value: '', label: 'Any budget' },
  { value: '3000000', label: 'Under ₹30 Lakh' },
  { value: '6000000', label: 'Under ₹60 Lakh' },
  { value: '10000000', label: 'Under ₹1 Cr' },
  { value: '20000000', label: 'Under ₹2 Cr' },
  { value: 'above_2cr', label: 'Any above ₹2 Cr' },
] as const

type PropertyFiltersProps = {
  properties: CatalogProperty[]
  selectedType: string
  budgetPreset: string
  location: string
  resultCount: number
  onTypeChange: (value: string) => void
  onBudgetChange: (value: string) => void
  onLocationChange: (value: string) => void
  onClearAll: () => void
}

type TypeTile = {
  value: string
  label: string
  count: number
  imageUrl: string | null
  tintClass: string
}

function pluralProperties(count: number): string {
  return `${count} ${count === 1 ? 'property' : 'properties'}`
}

export function PropertyFilters({
  properties,
  selectedType,
  budgetPreset,
  location,
  resultCount,
  onTypeChange,
  onBudgetChange,
  onLocationChange,
  onClearAll,
}: PropertyFiltersProps) {
  const typeTiles = useMemo<TypeTile[]>(() => {
    const grouped = new Map<string, { count: number; imageUrl: string | null }>()

    for (const property of properties) {
      const existing = grouped.get(property.property_type)
      const cover = getPrimaryImage(property.property_images)?.public_url ?? null

      if (!existing) {
        grouped.set(property.property_type, { count: 1, imageUrl: cover })
      } else {
        existing.count += 1
        if (!existing.imageUrl && cover) existing.imageUrl = cover
      }
    }

    const firstCover =
      properties.map((p) => getPrimaryImage(p.property_images)?.public_url).find(Boolean) ??
      null

    const allTile: TypeTile = {
      value: '',
      label: 'All properties',
      count: properties.length,
      imageUrl: firstCover,
      tintClass: 'bg-[#E9EFF8] text-[var(--primary)]',
    }

    const rest: TypeTile[] = [...grouped.entries()].map(([typeValue, info]) => {
      const meta = getPropertyTypeMeta(typeValue)
      return {
        value: typeValue,
        label: meta.label,
        count: info.count,
        imageUrl: info.imageUrl,
        tintClass: meta.tintClass,
      }
    })

    return [allTile, ...rest]
  }, [properties])

  const locations = useMemo(() => {
    const unique = new Map<string, string>()
    for (const property of properties) {
      const trimmed = property.location.trim()
      if (!trimmed) continue
      const key = trimmed.toLowerCase()
      if (!unique.has(key)) unique.set(key, trimmed)
    }
    return [...unique.values()].sort((a, b) => a.localeCompare(b))
  }, [properties])

  const hasActiveFilters = Boolean(selectedType || budgetPreset || location)

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-[20px] font-bold leading-snug text-[var(--ink)]">
          Browse by type
        </h2>

        <div className="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
          {typeTiles.map((tile) => {
            const isSelected =
              tile.value === '' ? selectedType === '' : selectedType === tile.value

            return (
              <button
                key={tile.value || '__all__'}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  if (tile.value === '' || selectedType === tile.value) {
                    onTypeChange('')
                  } else {
                    onTypeChange(tile.value)
                  }
                }}
                className="pressable w-[148px] shrink-0 snap-start text-left"
              >
                <div
                  className={`relative h-[88px] w-[148px] overflow-hidden rounded-[16px] bg-[#ECE8E1] ${
                    isSelected
                      ? 'ring-[3px] ring-[var(--primary)] ring-offset-2 ring-offset-[var(--bg)]'
                      : 'border border-[var(--border)]'
                  }`}
                >
                  {tile.imageUrl ? (
                    <img
                      src={tile.imageUrl}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center ${tile.tintClass}`}
                    >
                      {tile.value === '' ? (
                        <GridIcon className="h-7 w-7" />
                      ) : (
                        <PropertyTypeIcon type={tile.value} className="h-7 w-7" />
                      )}
                    </div>
                  )}

                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-[0_2px_6px_rgba(0,0,0,0.2)]"
                    >
                      <CheckIcon className="h-4 w-4" />
                    </span>
                  )}
                </div>

                <p className="mt-2 truncate text-[16px] font-bold leading-snug text-[var(--ink)]">
                  {tile.label}
                </p>
                <p className="text-[16px] font-medium leading-snug text-[var(--muted)]">
                  {pluralProperties(tile.count)}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          aria-label="Budget"
          value={budgetPreset}
          onChange={(event) => onBudgetChange(event.target.value)}
        >
          {BUDGET_PRESETS.map((preset) => (
            <option key={preset.value || 'any'} value={preset.value}>
              {preset.label}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Location"
          value={location}
          onChange={(event) => onLocationChange(event.target.value)}
        >
          <option value="">All areas</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </Select>
      </div>

      {hasActiveFilters && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[16px] font-semibold text-[var(--muted)]">
            {resultCount} found
          </p>
          <button
            type="button"
            onClick={onClearAll}
            className="pressable inline-flex min-h-[52px] items-center justify-center rounded-[14px] px-4 text-[16px] font-semibold text-[var(--primary)] hover:bg-[#ECE8E1]"
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  )
}
