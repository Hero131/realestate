import { supabase } from '@/lib/supabase'
import type {
  NearbyAmenity,
  Property,
  PropertyImage,
  PropertyPrivate,
} from '@/types/database'

export type AdminProperty = Property & {
  property_images: Pick<PropertyImage, 'id' | 'public_url' | 'sort_order' | 'alt_text'>[]
}

export type AdminPropertyDetail = Property & {
  property_images: PropertyImage[]
  nearby_amenities: NearbyAmenity[]
  property_private: PropertyPrivate | null
}

export type PropertyPrivateInput = {
  owner_name: string | null
  owner_phone: string | null
  owner_alt_phone: string | null
  exact_address: string | null
  map_url?: string | null
  notes: string | null
  expected_price: number | null
  commission_type: 'percent' | 'amount'
  commission_value: number | null
}

export type MarkSoldInput = {
  sold_price: number | null
  buyer_name: string | null
  sold_on: string | null
}

export type AmenityDraft = {
  localId: string
  category: string
  name: string
  minutes: string
}

export async function fetchAdminProperties(brokerId: string): Promise<AdminProperty[]> {
  const { data, error } = await supabase
    .from('properties')
    .select('*, property_images(id, public_url, sort_order, alt_text)')
    .eq('broker_id', brokerId)
    .order('updated_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as AdminProperty[]
}

export async function fetchAdminPropertyDetail(
  propertyId: string,
): Promise<AdminPropertyDetail | null> {
  const { data: prop, error: propErr } = await supabase
    .from('properties')
    .select('*, property_images(*), nearby_amenities(*)')
    .eq('id', propertyId)
    .maybeSingle()

  if (propErr) throw propErr
  if (!prop) return null

  const { data: priv, error: privErr } = await supabase
    .from('property_private')
    .select('*')
    .eq('property_id', propertyId)
    .maybeSingle()

  if (privErr) throw privErr

  return {
    ...prop,
    property_images: [...(prop.property_images ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
    nearby_amenities: [...(prop.nearby_amenities ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
    property_private: priv ?? null,
  } as AdminPropertyDetail
}

export async function upsertPropertyPrivate(
  brokerId: string,
  propertyId: string,
  input: PropertyPrivateInput,
): Promise<void> {
  const { error } = await supabase.from('property_private').upsert(
    {
      property_id: propertyId,
      broker_id: brokerId,
      owner_name: input.owner_name,
      owner_phone: input.owner_phone,
      owner_alt_phone: input.owner_alt_phone,
      exact_address: input.exact_address,
      ...(input.map_url !== undefined ? { map_url: input.map_url } : {}),
      notes: input.notes,
      expected_price: input.expected_price,
      commission_type: input.commission_type,
      commission_value: input.commission_value,
    },
    { onConflict: 'property_id' },
  )

  if (error) throw error
}

export async function markPropertySold(
  brokerId: string,
  propertyId: string,
  sale: MarkSoldInput,
): Promise<void> {
  const { error: propErr } = await supabase
    .from('properties')
    .update({
      availability: 'sold',
      featured_rank: null,
      is_featured: false,
    })
    .eq('id', propertyId)

  if (propErr) throw propErr

  const { error: privErr } = await supabase.from('property_private').upsert(
    {
      property_id: propertyId,
      broker_id: brokerId,
      sold_price: sale.sold_price,
      buyer_name: sale.buyer_name,
      sold_on: sale.sold_on,
    },
    { onConflict: 'property_id' },
  )

  if (privErr) throw privErr
}

export async function markPropertyInStock(
  propertyId: string,
): Promise<void> {
  const { error: propErr } = await supabase
    .from('properties')
    .update({ availability: 'in_stock' })
    .eq('id', propertyId)

  if (propErr) throw propErr

  const { error: privErr } = await supabase
    .from('property_private')
    .update({
      sold_price: null,
      buyer_name: null,
      sold_on: null,
    })
    .eq('property_id', propertyId)

  if (privErr) throw privErr
}

export async function setPropertyFeaturedRank(
  propertyId: string,
  rank: number | null,
  conflictPropertyId?: string | null,
): Promise<void> {
  if (conflictPropertyId && conflictPropertyId !== propertyId) {
    const { error: clearErr } = await supabase
      .from('properties')
      .update({ featured_rank: null, is_featured: false })
      .eq('id', conflictPropertyId)

    if (clearErr) throw clearErr
  }

  const { error } = await supabase
    .from('properties')
    .update({
      featured_rank: rank,
      is_featured: rank != null,
    })
    .eq('id', propertyId)

  if (error) throw error
}

export async function setPropertyCoverImage(
  images: PropertyImage[],
  targetImageId: string,
): Promise<PropertyImage[]> {
  const target = images.find((img) => img.id === targetImageId)
  if (!target) return images

  const ordered = [
    target,
    ...images
      .filter((img) => img.id !== targetImageId)
      .sort((a, b) => a.sort_order - b.sort_order),
  ]

  for (let index = 0; index < ordered.length; index++) {
    const item = ordered[index]
    if (item.sort_order === index) continue
    const { error } = await supabase
      .from('property_images')
      .update({ sort_order: index })
      .eq('id', item.id)

    if (error) throw error
  }

  return ordered.map((item, index) => ({ ...item, sort_order: index }))
}

export async function syncPropertyAmenities(
  brokerId: string,
  propertyId: string,
  rows: AmenityDraft[],
): Promise<void> {
  const { error: delErr } = await supabase
    .from('nearby_amenities')
    .delete()
    .eq('property_id', propertyId)

  if (delErr) throw delErr

  const validRows = rows
    .map((row, index) => {
      const name = row.name.trim()
      const minutes = row.minutes.trim()
      if (!name || !minutes) return null
      const travelTime = /^\d+$/.test(minutes) ? `${minutes} min` : minutes
      return {
        property_id: propertyId,
        broker_id: brokerId,
        category: row.category,
        name,
        travel_time: travelTime,
        sort_order: index,
      }
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)

  if (validRows.length === 0) return

  const { error: insErr } = await supabase.from('nearby_amenities').insert(validRows)
  if (insErr) throw insErr
}

export function computeCommissionAmount(
  commissionType: string | null | undefined,
  commissionValue: number | null | undefined,
  basePrice: number | null | undefined,
): number | null {
  if (commissionValue == null || Number.isNaN(commissionValue)) return null
  if (commissionType === 'amount') return Math.round(commissionValue)
  if (basePrice == null || Number.isNaN(basePrice)) return null
  return Math.round((basePrice * commissionValue) / 100)
}

export async function duplicateProperty(
  brokerId: string,
  sourcePropertyId: string,
): Promise<string> {
  const source = await fetchAdminPropertyDetail(sourcePropertyId)
  if (!source) {
    throw new Error('Property not found.')
  }

  const { data: created, error: createErr } = await supabase
    .from('properties')
    .insert({
      broker_id: brokerId,
      title: source.title,
      property_type: source.property_type,
      location: source.location,
      price_min: source.price_min,
      price_max: source.price_max,
      bedrooms: source.bedrooms,
      size_label: source.size_label,
      parking: source.parking,
      bullet_facts: source.bullet_facts ?? [],
      video_url: source.video_url,
      map_url: source.map_url,
      status: 'draft',
      availability: 'in_stock',
      featured_rank: null,
      is_featured: false,
    })
    .select('id')
    .single()

  if (createErr) throw createErr

  if (source.nearby_amenities.length > 0) {
    const amenitiesCopy = source.nearby_amenities.map((a, idx) => ({
      property_id: created.id,
      broker_id: brokerId,
      category: a.category,
      name: a.name,
      travel_time: a.travel_time,
      sort_order: idx,
    }))
    await supabase.from('nearby_amenities').insert(amenitiesCopy)
  }

  if (source.property_private) {
    const priv = source.property_private
    await upsertPropertyPrivate(brokerId, created.id, {
      owner_name: priv.owner_name,
      owner_phone: priv.owner_phone,
      owner_alt_phone: priv.owner_alt_phone,
      exact_address: priv.exact_address,
      notes: priv.notes,
      expected_price: priv.expected_price,
      commission_type: priv.commission_type === 'amount' ? 'amount' : 'percent',
      commission_value: priv.commission_value,
    })
  }

  return created.id
}
