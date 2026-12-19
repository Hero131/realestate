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
          setPropertyCount(data.length)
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

  const filteredAndSorted = useMemo(() => {
    const isAbove2Cr = budgetPreset === 'above_2cr'
    const baseFiltered = filterProperties(properties, {
      propertyType: selectedType,
      location,
      maxBudget: isAbove2Cr ? '' : budgetPreset,
    })

    const budgetMatched = isAbove2Cr
      ? baseFiltered.filter((property) => {
          const high = property.price_max ?? property.price_min
          return high != null && high > 20_000_000
        })
      : baseFiltered

    return sortByFeaturedRank(budgetMatched)
  }, [properties, selectedType, budgetPreset, location])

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
          properties={properties}
          selectedType={selectedType}
          budgetPreset={budgetPreset}
          location={location}
          resultCount={filteredAndSorted.length}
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

      {!loading && !error && filteredAndSorted.length === 0 && (
        <EmptyState
          icon={<PinIcon className="h-6 w-6" />}
          title="No properties match."
          message={
            properties.length === 0
              ? 'New listings will appear here soon.'
              : 'Clear filters or call the broker to ask about more options.'
          }
          action={
            <>
              {properties.length > 0 && (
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

      {!loading && !error && filteredAndSorted.length > 0 && (
        <section className="grid gap-4 md:grid-cols-2 min-[1100px]:grid-cols-3">
          {filteredAndSorted.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </section>
      )}
    </div>
  )
}
