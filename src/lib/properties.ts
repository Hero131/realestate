import { supabase } from '@/lib/supabase'
import type { NearbyAmenity, Property, PropertyImage } from '@/types/database'

export type CatalogAmenity = Pick<
  NearbyAmenity,
  'id' | 'name' | 'category' | 'travel_time' | 'sort_order'
>

export type CatalogProperty = Property & {
  property_images: Pick<PropertyImage, 'id' | 'public_url' | 'sort_order' | 'alt_text'>[]
  nearby_amenities?: CatalogAmenity[]
}

export type PropertyDetails = CatalogProperty & {
  nearby_amenities: NearbyAmenity[]
}

export type CatalogFilters = {
  location: string
  propertyType: string
  maxBudget: string
}

export function getPrimaryImage(
  images: CatalogProperty['property_images'],
): Pick<PropertyImage, 'id' | 'public_url' | 'sort_order' | 'alt_text'> | null {
  if (images.length === 0) return null
  return [...images].sort((a, b) => a.sort_order - b.sort_order)[0]
}

export async function fetchPublishedProperties(
  brokerId: string,
): Promise<CatalogProperty[]> {
  const { data, error } = await supabase
    .from('properties')
    .select(
      '*, property_images(id, public_url, sort_order, alt_text), nearby_amenities(id, name, category, travel_time, sort_order)',
    )
    .eq('broker_id', brokerId)
    .eq('status', 'published')
    .order('is_featured', { ascending: false })
    .order('updated_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function fetchPropertyDetails(
  brokerId: string,
  propertyId: string,
): Promise<PropertyDetails | null> {
  const { data, error } = await supabase
    .from('properties')
    .select(
      '*, property_images(id, public_url, sort_order, alt_text), nearby_amenities(*)',
    )
    .eq('broker_id', brokerId)
    .eq('id', propertyId)
    .eq('status', 'published')
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  return {
    ...data,
    nearby_amenities: [...(data.nearby_amenities ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
    property_images: [...(data.property_images ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
  }
}

export async function fetchSuggestedProperties(
  brokerId: string,
  current: Pick<Property, 'id' | 'property_type' | 'location' | 'price_min' | 'price_max'>,
  limit = 3,
): Promise<CatalogProperty[]> {
  const { data, error } = await supabase
    .from('properties')
    .select(
      '*, property_images(id, public_url, sort_order, alt_text), nearby_amenities(id, name, category, travel_time, sort_order)',
    )
    .eq('broker_id', brokerId)
    .eq('status', 'published')
    .eq('availability', 'in_stock')
    .neq('id', current.id)
    .order('is_featured', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(24)

  if (error) throw error
  const candidates = data ?? []
  const currentType = current.property_type.trim().toLowerCase()
  const currentLoc = current.location.trim().toLowerCase()
  const currentPrice = current.price_min ?? current.price_max

  function score(item: CatalogProperty): number {
    let points = 0
    if (item.property_type.trim().toLowerCase() === currentType) {
      points += 3
    }
    const itemLoc = item.location.trim().toLowerCase()
    if (
      currentLoc &&
      itemLoc &&
      (itemLoc === currentLoc ||
        itemLoc.includes(currentLoc) ||
        currentLoc.includes(itemLoc))
    ) {
      points += 2
    }
    const itemPrice = item.price_min ?? item.price_max
    if (currentPrice && itemPrice && currentPrice > 0 && itemPrice > 0) {
      const ratio = itemPrice / currentPrice
      if (ratio >= 0.6 && ratio <= 1.4) {
        points += 1
      }
    }
    if (isPinnedProperty(item)) {
      points += 0.5
    }
    return points
  }

  return [...candidates]
    .sort((a, b) => {
      const diff = score(b) - score(a)
      if (diff !== 0) return diff
      const aTime = Date.parse(a.updated_at || a.created_at || '') || 0
      const bTime = Date.parse(b.updated_at || b.created_at || '') || 0
      return bTime - aTime
    })
    .slice(0, limit)
}

export function filterProperties(
  properties: CatalogProperty[],
  filters: CatalogFilters,
): CatalogProperty[] {
  const locationQuery = filters.location.trim().toLowerCase()
  const maxBudget = filters.maxBudget.trim()
    ? Number.parseInt(filters.maxBudget, 10)
    : null

  return properties.filter((property) => {
    if (
      filters.propertyType &&
      property.property_type !== filters.propertyType
    ) {
      return false
    }

    if (
      locationQuery &&
      !property.location.toLowerCase().includes(locationQuery)
    ) {
      return false
    }

    if (maxBudget != null && !Number.isNaN(maxBudget)) {
      const listingMin = property.price_min
      const listingMax = property.price_max ?? property.price_min

      if (listingMin == null && listingMax == null) {
        return true
      }

      const effectiveMin = listingMin ?? listingMax
      if (effectiveMin != null && effectiveMin > maxBudget) {
        return false
      }
    }

    return true
  })
}

export function isPinnedProperty(
  property: Pick<Property, 'featured_rank'>,
): boolean {
  const rank = property.featured_rank
  return rank != null && rank >= 1 && rank <= 3
}

export function sortByFeaturedRank<T extends Pick<Property, 'featured_rank' | 'updated_at' | 'created_at'>>(
  properties: T[],
): T[] {
  return [...properties].sort((a, b) => {
    const aPinned = isPinnedProperty(a)
    const bPinned = isPinnedProperty(b)

    if (aPinned && bPinned) {
      return (a.featured_rank as number) - (b.featured_rank as number)
    }
    if (aPinned) return -1
    if (bPinned) return 1

    const aTime = Date.parse(a.updated_at || a.created_at || '') || 0
    const bTime = Date.parse(b.updated_at || b.created_at || '') || 0
    return bTime - aTime
  })
}
