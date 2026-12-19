import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { CustomerOutletContext } from '@/components/customer/CustomerLayout'
import { PropertyCard } from '@/components/customer/PropertyCard'
import { PropertyFilters } from '@/components/customer/PropertyFilters'
import { PinIcon } from '@/components/customer/PropertyIcons'
import {
  Button,
  buttonClasses,
  EmptyState,
  PropertyCardSkeleton,
} from '@/components/ui'
import { buildCallLink } from '@/lib/format'
import {
  fetchPublishedProperties,
  filterProperties,
  sortByFeaturedRank,
  type CatalogProperty,
} from '@/lib/properties'

function applyCatalogFilters(
  list: CatalogProperty[],
  selectedType: string,
  budgetPreset: string,
  location: string,
): CatalogProperty[] {
  const isAbove2Cr = budgetPreset === 'above_2cr'
  const baseFiltered = filterProperties(list, {
    propertyType: selectedType,
    location,
    maxBudget: isAbove2Cr ? '' : budgetPreset,
  })

  if (!isAbove2Cr) return baseFiltered

  return baseFiltered.filter((property) => {
    const high = property.price_max ?? property.price_min
    return high != null && high > 20_000_000
  })
}

export function CatalogPage() {
  const { broker, setPropertyCount, setLightboxOpen, setWhatsappMessage } =
    useOutletContext<CustomerOutletContext>()
  const [properties, setProperties] = useState<CatalogProperty[]>([])
  const [selectedType, setSelectedType] = useState('')
  const [budgetPreset, setBudgetPreset] = useState('')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setLightboxOpen(false)
    setWhatsappMessage(null)
  }, [setLightboxOpen, setWhatsappMessage])

  useEffect(() => {
    if (!broker?.id) return

    const brokerId = broker.id
    let active = true

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const data = await fetchPublishedProperties(brokerId)
        if (active) {
          setProperties(data)
          const availableCount = data.filter((p) => p.availability !== 'sold').length
          setPropertyCount(availableCount)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Could not load properties.',
          )
          setProperties([])
          setPropertyCount(0)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [broker, reloadKey, setPropertyCount])

  const inStockAll = useMemo(
    () => properties.filter((p) => p.availability !== 'sold'),
    [properties],
  )

  const soldAll = useMemo(
    () => properties.filter((p) => p.availability === 'sold'),
    [properties],
  )

  const filteredInStock = useMemo(
    () =>
      sortByFeaturedRank(
        applyCatalogFilters(inStockAll, selectedType, budgetPreset, location),
      ),
    [inStockAll, selectedType, budgetPreset, location],
  )

  const filteredSold = useMemo(
    () =>
      [...applyCatalogFilters(soldAll, selectedType, budgetPreset, location)].sort(
        (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at),
      ),
    [soldAll, selectedType, budgetPreset, location],
  )

  const clearFilters = useCallback(() => {
    setSelectedType('')
    setBudgetPreset('')
    setLocation('')
  }, [])

  const callHref = buildCallLink(broker.phone)

  return (
    <div className="space-y-6">
      {!loading && !error && properties.length > 0 && (
        <PropertyFilters
          properties={inStockAll}
          selectedType={selectedType}
          budgetPreset={budgetPreset}
          location={location}
          resultCount={filteredInStock.length}
          onTypeChange={setSelectedType}
          onBudgetChange={setBudgetPreset}
          onLocationChange={setLocation}
          onClearAll={clearFilters}
        />
      )}

      {loading && (
        <div className="grid gap-4 md:grid-cols-2 min-[1100px]:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <PropertyCardSkeleton key={idx} />
          ))}
        </div>
      )}

      {!loading && error && (
        <EmptyState
          title="Could not load properties"
          message={error}
          action={
            <Button
              variant="primary"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Retry
            </Button>
          }
        />
      )}

      {!loading && !error && filteredInStock.length === 0 && (
        <EmptyState
          icon={<PinIcon className="h-6 w-6" />}
          title="No properties match."
          message={
            inStockAll.length === 0
              ? 'New listings will appear here soon.'
              : 'Clear filters or call the broker to ask about more options.'
          }
          action={
            <>
              {inStockAll.length > 0 && (
                <Button variant="primary" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
              {callHref && (
                <a
                  href={callHref}
                  className={buttonClasses({ variant: 'outline', size: 'lg' })}
                >
                  Call broker
                </a>
              )}
            </>
          }
        />
      )}

      {!loading && !error && filteredInStock.length > 0 && (
        <section className="grid gap-4 md:grid-cols-2 min-[1100px]:grid-cols-3">
          {filteredInStock.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </section>
      )}

      {!loading && !error && filteredSold.length > 0 && (
        <section className="space-y-4 pt-4">
          <div className="flex items-baseline justify-between gap-2 border-t border-[var(--border)] pt-5">
            <h2 className="text-[20px] font-bold text-[var(--muted)]">
              Sold properties
            </h2>
            <span className="text-[16px] font-semibold text-[var(--muted)]">
              {filteredSold.length}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 min-[1100px]:grid-cols-3">
            {filteredSold.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
