import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import {
  computeCommissionAmount,
  duplicateProperty,
  fetchAdminProperties,
  fetchAdminPropertyDetail,
  setPropertyCoverImage,
  setPropertyFeaturedRank,
  syncPropertyAmenities,
  upsertPropertyPrivate,
  type AdminProperty,
  type AmenityDraft,
} from '@/lib/adminProperties'
import { formatPrice } from '@/lib/format'
import { parseGoogleMapsInput } from '@/lib/maps'
import {
  deletePropertyImage,
  uploadPropertyImage,
} from '@/lib/propertyImages'
import {
  getPropertyTypeMeta,
  PROPERTY_TYPE_LIST,
  PropertyTypeIcon,
  type PropertyTypeValue,
} from '@/lib/propertyTypes'
import { supabase } from '@/lib/supabase'
import {
  canonicalYouTubeUrl,
  parseYouTubeId,
  youTubeThumbnailUrl,
} from '@/lib/youtube'
import type { PropertyImage } from '@/types/database'
import {
  CameraIcon,
  ChevronDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  LockIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from '@/components/admin/AdminIcons'
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  WhatsAppIcon,
} from '@/components/customer/PropertyIcons'
import {
  Button,
  buttonClasses,
  Card,
  ConfirmDialog,
  Field,
  Input,
  inputBaseClasses,
  Select,
  Skeleton,
  Toast,
} from '@/components/ui'

type PriceUnit = 'lakh' | 'crore'

const BEDROOM_OPTIONS = [1, 2, 3, 4, 5] as const
const MINUTE_CHIPS = ['5', '10', '15', '20'] as const

const HIGHLIGHT_SUGGESTIONS = [
  'Ready to move',
  'Corner plot',
  'Gated society',
  'Park facing',
  'Lift',
  'Power backup',
  '24x7 water',
  'Vastu compliant',
  'Near main road',
  'East facing',
  'Parking available',
] as const

const AMENITY_QUICK_CHIPS = [
  { category: 'school', label: 'School' },
  { category: 'hospital', label: 'Hospital' },
  { category: 'metro', label: 'Metro/Train' },
  { category: 'bus', label: 'Bus' },
  { category: 'market', label: 'Market' },
  { category: 'park', label: 'Park' },
] as const

type FormState = {
  propertyType: PropertyTypeValue | ''
  bedrooms: number | null
  location: string
  priceInput: string
  priceMaxInput: string
  priceUnit: PriceUnit
  priceOnRequest: boolean
  showMaxPrice: boolean
  title: string
  videoUrl: string
  mapUrl: string
  highlights: string[]
  amenities: AmenityDraft[]
  sizeLabel: string
  hasParking: boolean
  featuredRank: number | null
  ownerName: string
  ownerPhone: string
  ownerAltPhone: string
  exactAddress: string
  expectedPrice: string
  commissionType: 'percent' | 'amount'
  commissionValue: string
  notes: string
}

const emptyForm: FormState = {
  propertyType: '',
  bedrooms: null,
  location: '',
  priceInput: '',
  priceMaxInput: '',
  priceUnit: 'lakh',
  priceOnRequest: false,
  showMaxPrice: false,
  title: '',
  videoUrl: '',
  mapUrl: '',
  highlights: [],
  amenities: [],
  sizeLabel: '',
  hasParking: false,
  featuredRank: null,
  ownerName: '',
  ownerPhone: '',
  ownerAltPhone: '',
  exactAddress: '',
  expectedPrice: '',
  commissionType: 'percent',
  commissionValue: '',
  notes: '',
}

function unitToRupees(value: string, unit: PriceUnit): number | null {
  const cleaned = value.trim()
  if (!cleaned) return null
  const num = Number.parseFloat(cleaned)
  if (Number.isNaN(num) || num <= 0) return null
  const mult = unit === 'crore' ? 10_000_000 : 100_000
  return Math.round(num * mult)
}

function rupeesToUnitString(value: number | null, unit: PriceUnit): string {
  if (value == null || value <= 0) return ''
  const mult = unit === 'crore' ? 10_000_000 : 100_000
  const scaled = value / mult
  return Number(scaled.toFixed(2)).toString()
}

function parseMinutesText(travelTime: string): string {
  const match = /^(\d+)/.exec(travelTime.trim())
  return match ? match[1] : travelTime.trim()
}

function parseOptionalInt(value: string): number | null {
  const digits = value.replace(/[^\d]/g, '')
  if (!digits) return null
  const parsed = Number.parseInt(digits, 10)
  return Number.isNaN(parsed) ? null : parsed
}

function parseOptionalDecimal(value: string): number | null {
  const cleaned = value.trim()
  if (!cleaned) return null
  const parsed = Number.parseFloat(cleaned)
  return Number.isNaN(parsed) ? null : parsed
}

function buildAutoTitle(
  type: string,
  bedrooms: number | null,
  location: string,
): string {
  if (!type) return ''
  const typeLabel = getPropertyTypeMeta(type).shortLabel
  const hideBeds = type === 'plot' || type === 'commercial'
  const bedPrefix =
    !hideBeds && bedrooms != null && bedrooms > 0
      ? `${bedrooms >= 5 ? '5+' : bedrooms} BHK `
      : ''
  const loc = location.trim()
  return loc ? `${bedPrefix}${typeLabel} in ${loc}` : `${bedPrefix}${typeLabel}`
}

type UploadQueueItem = {
  localId: string
  status: 'uploading' | 'error'
}

type AccordionProps = {
  title: string
  added: boolean
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}

function MoreDetailsAccordion({
  title,
  added,
  open,
  onToggle,
  children,
}: AccordionProps) {
  return (
    <Card padding="none" className="overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="pressable flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F6F3EE] sm:px-6"
      >
        <span className="min-w-0 truncate text-[18px] font-bold text-[var(--ink)]">
          {title}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-[16px] font-semibold leading-none ${
              added
                ? 'bg-[var(--published-bg)] text-[var(--published-ink)]'
                : 'bg-[#F1EDE6] text-[var(--muted)]'
            }`}
          >
            {added ? 'Added' : 'Optional'}
          </span>
          <ChevronDownIcon
            className={`h-5 w-5 text-[var(--muted)] transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="space-y-4 border-t border-[var(--border)] p-4 sm:p-6">
          {children}
        </div>
      )}
    </Card>
  )
}

export function PropertyFormPage() {
  const { id: routeId } = useParams()
  const { broker } = useAuth()
  const navigate = useNavigate()

  const [propertyId, setPropertyId] = useState<string | null>(routeId ?? null)
  const propertyIdRef = useRef<string | null>(routeId ?? null)
  const creatingDraftRef = useRef<Promise<string> | null>(null)
  const userTouchedRef = useRef(false)
  const titleManuallyEditedRef = useRef(Boolean(routeId))

  const [form, setForm] = useState<FormState>(emptyForm)
  const [highlightInput, setHighlightInput] = useState('')
  const [code, setCode] = useState<string | null>(null)
  const [availability, setAvailability] = useState<string>('in_stock')
  const [allProperties, setAllProperties] = useState<AdminProperty[]>([])
  const [images, setImages] = useState<PropertyImage[]>([])
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([])
  const [busyImageId, setBusyImageId] = useState<string | null>(null)
  const [pendingDeleteImage, setPendingDeleteImage] = useState<PropertyImage | null>(null)

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(Boolean(routeId))
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [publishing, setPublishing] = useState(false)
  const [showNoPhotoConfirm, setShowNoPhotoConfirm] = useState(false)
  const [pendingSwap, setPendingSwap] = useState<{
    rank: number
    occupant: AdminProperty
  } | null>(null)
  const [publishedSuccess, setPublishedSuccess] = useState<{
    propertyId: string
    title: string
    code: string
    priceText: string
    publicUrl: string
  } | null>(null)
  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error' | 'info'
  } | null>(null)
  const [locationFocused, setLocationFocused] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const autosaveTimerRef = useRef<number | null>(null)
  const hydratedRef = useRef(!routeId)

  useEffect(() => {
    propertyIdRef.current = propertyId
  }, [propertyId])

  useEffect(() => {
    if (!broker?.id) return
    const brokerId = broker.id
    let active = true

    fetchAdminProperties(brokerId)
      .then((rows) => {
        if (active) setAllProperties(rows)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [broker])

  // Load existing property for edit
  useEffect(() => {
    if (!routeId) {
      setLoading(false)
      hydratedRef.current = true
      return
    }
    let active = true

    async function load() {
      if (!routeId) return
      setLoading(true)
      try {
        const data = await fetchAdminPropertyDetail(routeId)
        if (!active) return
        if (!data) {
          setToast({ message: 'Property not found.', variant: 'error' })
          setLoading(false)
          return
        }

        const preferCrore =
          (data.price_min != null && data.price_min >= 10_000_000) ||
          (data.price_max != null && data.price_max >= 10_000_000)
        const unit: PriceUnit = preferCrore ? 'crore' : 'lakh'

        setPropertyId(data.id)
        propertyIdRef.current = data.id
        setCode(data.code)
        setAvailability(data.availability)
        setImages(data.property_images)
        titleManuallyEditedRef.current = true
        setForm({
          propertyType: data.property_type as PropertyTypeValue,
          bedrooms: data.bedrooms,
          location: data.location,
          priceInput: rupeesToUnitString(data.price_min, unit),
          priceMaxInput: rupeesToUnitString(data.price_max, unit),
          priceUnit: unit,
          priceOnRequest: data.price_min == null && data.price_max == null,
          showMaxPrice: data.price_max != null,
          title: data.title,
          videoUrl: data.video_url ?? '',
          mapUrl: data.map_url ?? '',
          highlights: [...(data.bullet_facts ?? [])],
          amenities: data.nearby_amenities.map((a) => ({
            localId: a.id,
            category: a.category,
            name: a.name,
            minutes: parseMinutesText(a.travel_time),
          })),
          sizeLabel: data.size_label ?? '',
          hasParking: data.parking != null && data.parking > 0,
          featuredRank: data.featured_rank,
          ownerName: data.property_private?.owner_name ?? '',
          ownerPhone: data.property_private?.owner_phone ?? '',
          ownerAltPhone: data.property_private?.owner_alt_phone ?? '',
          exactAddress: data.property_private?.exact_address ?? '',
          expectedPrice:
            data.property_private?.expected_price != null
              ? String(data.property_private.expected_price)
              : '',
          commissionType:
            data.property_private?.commission_type === 'amount'
              ? 'amount'
              : 'percent',
          commissionValue:
            data.property_private?.commission_value != null
              ? String(data.property_private.commission_value)
              : '',
          notes: data.property_private?.notes ?? '',
        })
        setSaveStatus('saved')
        hydratedRef.current = true
      } catch (err) {
        if (active) {
          setToast({
            message: err instanceof Error ? err.message : 'Could not load property.',
            variant: 'error',
          })
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [routeId])

  const previousLocations = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of allProperties) {
      const loc = p.location.trim()
      if (!loc) continue
      const key = loc.toLowerCase()
      if (!map.has(key)) map.set(key, loc)
    }
    return [...map.values()].slice(0, 8)
  }, [allProperties])

  const filteredLocations = useMemo(() => {
    const q = form.location.trim().toLowerCase()
    if (!q) return previousLocations.slice(0, 6)
    return previousLocations.filter((l) => l.toLowerCase().includes(q)).slice(0, 6)
  }, [form.location, previousLocations])

  const hideBedrooms =
    form.propertyType === 'plot' || form.propertyType === 'commercial'

  const priceMinRupees = form.priceOnRequest
    ? null
    : unitToRupees(form.priceInput, form.priceUnit)
  const priceMaxRupees =
    form.priceOnRequest || !form.showMaxPrice
      ? null
      : unitToRupees(form.priceMaxInput, form.priceUnit)

  const parsedVideoId = useMemo(() => parseYouTubeId(form.videoUrl), [form.videoUrl])
  const videoError =
    form.videoUrl.trim() && !parsedVideoId
      ? "This doesn't look like a YouTube link"
      : null

  const parsedMap = useMemo(() => parseGoogleMapsInput(form.mapUrl), [form.mapUrl])
  const mapError =
    form.mapUrl.trim() && !parsedMap ? 'Please paste a Google Maps link' : null

  const expectedPriceNum = parseOptionalInt(form.expectedPrice)
  const commissionValueNum = parseOptionalDecimal(form.commissionValue)
  const commissionPreview = computeCommissionAmount(
    form.commissionType,
    commissionValueNum,
    expectedPriceNum ?? priceMaxRupees ?? priceMinRupees,
  )

  const canPublish = Boolean(
    form.propertyType &&
      form.location.trim() &&
      (form.priceOnRequest || priceMinRupees != null),
  )

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    userTouchedRef.current = true
    setForm((curr) => {
      const next = { ...curr, [key]: value }
      if (
        !titleManuallyEditedRef.current &&
        (key === 'propertyType' || key === 'bedrooms' || key === 'location')
      ) {
        next.title = buildAutoTitle(
          next.propertyType,
          next.bedrooms,
          next.location,
        )
      }
      return next
    })
  }

  function buildPropertyPayload(targetStatus?: 'draft' | 'published') {
    const safeType = form.propertyType || 'apartment'
    const safeTitle =
      form.title.trim() ||
      buildAutoTitle(safeType, form.bedrooms, form.location) ||
      'Untitled draft'
    const safeLocation = form.location.trim() || 'Location pending'

    const canonicalVideo = form.videoUrl.trim()
      ? canonicalYouTubeUrl(form.videoUrl)
      : null
    const cleanMapUrl = parsedMap?.url ?? null

    const shouldKeepPin =
      availability !== 'sold' &&
      form.featuredRank != null &&
      targetStatus !== 'draft'

    return {
      title: safeTitle,
      location: safeLocation,
      property_type: safeType,
      price_min: priceMinRupees,
      price_max: priceMaxRupees,
      size_label: form.sizeLabel.trim() || null,
      bedrooms: hideBedrooms ? null : form.bedrooms,
      parking: form.hasParking ? 1 : null,
      bullet_facts: form.highlights,
      video_url: canonicalVideo,
      map_url: cleanMapUrl,
      ...(targetStatus ? { status: targetStatus, is_featured: shouldKeepPin } : {}),
    }
  }

  const ensureDraftRow = useCallback(async (): Promise<string> => {
    if (propertyIdRef.current) return propertyIdRef.current
    if (creatingDraftRef.current) return creatingDraftRef.current
    if (!broker) throw new Error('Not signed in.')

    const promise = (async () => {
      const payload = buildPropertyPayload('draft')
      const { data, error } = await supabase
        .from('properties')
        .insert({
          broker_id: broker.id,
          ...payload,
          status: 'draft',
          is_featured: false,
        })
        .select('id, code')
        .single()

      if (error) throw error

      propertyIdRef.current = data.id
      setPropertyId(data.id)
      setCode(data.code)
      window.history.replaceState(null, '', `/admin/properties/${data.id}/edit`)
      return data.id
    })()

    creatingDraftRef.current = promise
    try {
      return await promise
    } finally {
      creatingDraftRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [broker, form, hideBedrooms, priceMinRupees, priceMaxRupees, parsedMap])

  const persistCurrentState = useCallback(
    async (explicitStatus?: 'draft' | 'published'): Promise<{ id: string; code: string | null }> => {
      if (!broker) throw new Error('Not signed in.')
      const id = await ensureDraftRow()
      const payload = buildPropertyPayload(explicitStatus)

      const { data, error } = await supabase
        .from('properties')
        .update(payload)
        .eq('id', id)
        .select('id, code')
        .single()
      if (error) throw error

      await syncPropertyAmenities(broker.id, id, form.amenities)

      await upsertPropertyPrivate(broker.id, id, {
        owner_name: form.ownerName.trim() || null,
        owner_phone: form.ownerPhone.trim() || null,
        owner_alt_phone: form.ownerAltPhone.trim() || null,
        exact_address: form.exactAddress.trim() || null,
        notes: form.notes.trim() || null,
        expected_price: expectedPriceNum,
        commission_type: form.commissionType,
        commission_value: commissionValueNum,
      })

      if (explicitStatus === 'published') {
        const shouldPin = availability !== 'sold' && form.featuredRank != null
        const conflict = shouldPin
          ? allProperties.find(
              (p) => p.featured_rank === form.featuredRank && p.id !== id,
            )
          : null
        await setPropertyFeaturedRank(
          id,
          shouldPin ? form.featuredRank : null,
          conflict?.id ?? null,
        )
      }

      setCode(data.code)
      return { id: data.id, code: data.code }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      broker,
      ensureDraftRow,
      form,
      hideBedrooms,
      priceMinRupees,
      priceMaxRupees,
      parsedMap,
      availability,
      expectedPriceNum,
      commissionValueNum,
      allProperties,
    ],
  )

  // Autosave (debounced 800ms) once user has touched something or draft exists
  useEffect(() => {
    if (!hydratedRef.current || !userTouchedRef.current || !broker || publishedSuccess) {
      return
    }

    // Only silently create a draft once at least one essential field is filled
    const hasEssentialInput = Boolean(
      form.propertyType || form.location.trim() || priceMinRupees != null || form.priceOnRequest,
    )
    if (!propertyIdRef.current && !hasEssentialInput) {
      return
    }

    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current)
    }

    setSaveStatus('saving')
    autosaveTimerRef.current = window.setTimeout(async () => {
      try {
        await persistCurrentState()
        setSaveStatus('saved')
      } catch {
        setSaveStatus('error')
      }
    }, 800)

    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current)
      }
    }
  }, [form, broker, priceMinRupees, publishedSuccess, persistCurrentState])

  async function handlePhotosSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || !broker) return

    userTouchedRef.current = true
    const files = Array.from(fileList)
    const slots: UploadQueueItem[] = files.map((_, idx) => ({
      localId: `${Date.now()}-${idx}`,
      status: 'uploading',
    }))
    setUploadQueue((curr) => [...curr, ...slots])
    setSaveStatus('saving')

    let targetId: string
    try {
      targetId = await ensureDraftRow()
    } catch (err) {
      setSaveStatus('error')
      setUploadQueue((curr) => curr.filter((s) => !slots.some((x) => x.localId === s.localId)))
      setToast({
        message: err instanceof Error ? err.message : 'Could not prepare draft for photos.',
        variant: 'error',
      })
      return
    }

    const baseSortOrder =
      images.length > 0 ? Math.max(...images.map((i) => i.sort_order)) + 1 : 0

    // Upload all selected photos in parallel
    await Promise.all(
      files.map(async (file, idx) => {
        const slot = slots[idx]
        try {
          const uploaded = await uploadPropertyImage(
            broker.id,
            targetId,
            file,
            baseSortOrder + idx,
          )
          setImages((curr) =>
            [...curr, uploaded].sort((a, b) => a.sort_order - b.sort_order),
          )
          setUploadQueue((curr) => curr.filter((s) => s.localId !== slot.localId))
        } catch {
          setUploadQueue((curr) =>
            curr.map((s) =>
              s.localId === slot.localId ? { ...s, status: 'error' } : s,
            ),
          )
        }
      }),
    )

    setSaveStatus('saved')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleMakeCover(image: PropertyImage) {
    setBusyImageId(image.id)
    try {
      const updated = await setPropertyCoverImage(images, image.id)
      setImages(updated)
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not update cover.',
        variant: 'error',
      })
    } finally {
      setBusyImageId(null)
    }
  }

  async function handleConfirmDeleteImage() {
    if (!pendingDeleteImage) return
    const target = pendingDeleteImage
    setBusyImageId(target.id)
    try {
      await deletePropertyImage(target)
      setImages((curr) => curr.filter((img) => img.id !== target.id))
      setPendingDeleteImage(null)
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not remove photo.',
        variant: 'error',
      })
    } finally {
      setBusyImageId(null)
    }
  }

  async function handlePasteField(field: 'videoUrl' | 'mapUrl') {
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.readText !== 'function'
    ) {
      setToast({
        message: 'Long-press the box and tap Paste.',
        variant: 'info',
      })
      return
    }
    try {
      const text = (await navigator.clipboard.readText()).trim()
      if (!text) {
        setToast({ message: 'Clipboard is empty.', variant: 'info' })
        return
      }
      updateField(field, text)
    } catch {
      setToast({
        message: 'Long-press the box and tap Paste.',
        variant: 'info',
      })
    }
  }

  function handleAddHighlight(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    if (form.highlights.includes(trimmed)) return
    if (form.highlights.length >= 6) {
      setToast({ message: 'Maximum 6 highlights', variant: 'info' })
      return
    }
    updateField('highlights', [...form.highlights, trimmed])
    setHighlightInput('')
  }

  function handleRemoveHighlight(item: string) {
    updateField(
      'highlights',
      form.highlights.filter((h) => h !== item),
    )
  }

  function handleAddAmenity(category: string, label: string) {
    updateField('amenities', [
      ...form.amenities,
      {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        category,
        name: label,
        minutes: '5',
      },
    ])
  }

  function handleUpdateAmenity(
    localId: string,
    patch: Partial<Pick<AmenityDraft, 'name' | 'minutes'>>,
  ) {
    updateField(
      'amenities',
      form.amenities.map((row) =>
        row.localId === localId ? { ...row, ...patch } : row,
      ),
    )
  }

  function handleRemoveAmenity(localId: string) {
    updateField(
      'amenities',
      form.amenities.filter((row) => row.localId !== localId),
    )
  }

  function handlePinSelect(value: string) {
    const nextRank = value ? Number.parseInt(value, 10) : null
    if (nextRank == null) {
      updateField('featuredRank', null)
      return
    }
    const occupant = allProperties.find(
      (p) => p.featured_rank === nextRank && p.id !== propertyIdRef.current,
    )
    if (occupant) {
      setPendingSwap({ rank: nextRank, occupant })
      return
    }
    updateField('featuredRank', nextRank)
  }

  function handlePublishClick() {
    if (!canPublish) return
    if (images.length === 0) {
      setShowNoPhotoConfirm(true)
      return
    }
    executePublish()
  }

  async function executePublish() {
    if (!broker) return
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current)
    }
    setShowNoPhotoConfirm(false)
    setPublishing(true)
    setSaveStatus('saving')

    try {
      const result = await persistCurrentState('published')
      const assignedCode = result.code ?? code ?? ''
      const titleText =
        form.title.trim() ||
        buildAutoTitle(form.propertyType, form.bedrooms, form.location)
      const priceText = formatPrice(priceMinRupees, priceMaxRupees)
      const publicUrl = `${window.location.origin}/broker/${broker.slug}/properties/${result.id}`

      setSaveStatus('saved')
      setPublishedSuccess({
        propertyId: result.id,
        title: titleText,
        code: assignedCode,
        priceText,
        publicUrl,
      })
    } catch (err) {
      setSaveStatus('error')
      setToast({
        message: err instanceof Error ? err.message : 'Could not publish property.',
        variant: 'error',
      })
    } finally {
      setPublishing(false)
    }
  }

  async function handleDuplicateAndAddAnother() {
    if (!broker || !publishedSuccess) return
    try {
      const newId = await duplicateProperty(broker.id, publishedSuccess.propertyId)
      setPublishedSuccess(null)
      navigate(`/admin/properties/${newId}/edit`, { replace: true })
      window.location.reload()
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not duplicate property.',
        variant: 'error',
      })
    }
  }

  function toggleSection(key: string) {
    setOpenSections((curr) => ({ ...curr, [key]: !curr[key] }))
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-[52px] w-28 rounded-[14px]" />
        <Skeleton className="h-44 w-full rounded-[16px]" />
        <Skeleton className="h-64 w-full rounded-[16px]" />
      </div>
    )
  }

  if (publishedSuccess) {
    const waText = `${publishedSuccess.title} - ${publishedSuccess.priceText}. Code ${publishedSuccess.code}. ${publishedSuccess.publicUrl}`
    const waShare = new URL('https://wa.me/')
    waShare.searchParams.set('text', waText)

    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center py-6">
        <Card padding="lg" className="w-full space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--published-bg)] text-[var(--published-ink)]">
            <CheckIcon className="h-9 w-9" />
          </div>
          <div>
            <h2 className="text-[28px] font-extrabold text-[var(--primary)]">
              {publishedSuccess.code} is live
            </h2>
            <p className="mt-2 text-[18px] text-[var(--muted)]">
              {publishedSuccess.title}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <a
              href={waShare.toString()}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: 'whatsapp', size: 'xl', fullWidth: true })}
            >
              <WhatsAppIcon className="h-5 w-5" />
              <span>Share on WhatsApp</span>
            </a>

            <Button
              variant="outline"
              size="xl"
              fullWidth
              onClick={handleDuplicateAndAddAnother}
            >
              <CopyIcon className="h-5 w-5" />
              <span>Add another like this</span>
            </Button>

            <a
              href={publishedSuccess.publicUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: 'primary', size: 'xl', fullWidth: true })}
            >
              <ExternalLinkIcon className="h-5 w-5" />
              <span>View on website</span>
            </a>

            <Link
              to="/admin/properties"
              className="inline-flex min-h-[52px] items-center justify-center text-[16px] font-semibold text-[var(--primary)] hover:underline"
            >
              Back to properties
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  const videoAdded = Boolean(parsedVideoId)
  const mapAdded = Boolean(parsedMap)
  const highlightsAdded = form.highlights.length > 0
  const amenitiesAdded = form.amenities.length > 0
  const extraDetailsAdded = Boolean(
    form.sizeLabel.trim() || form.hasParking || form.featuredRank != null,
  )
  const ownerAdded = Boolean(
    form.ownerName.trim() ||
      form.ownerPhone.trim() ||
      form.ownerAltPhone.trim() ||
      form.exactAddress.trim() ||
      form.expectedPrice.trim() ||
      form.commissionValue.trim() ||
      form.notes.trim(),
  )

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Top bar: simple back arrow (no unsaved-changes confirm) + code status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/admin/properties')}
          className={buttonClasses({ variant: 'outline' })}
        >
          <BackIcon className="h-5 w-5" />
          <span>Back</span>
        </button>

        {code ? (
          <span className="rounded-[12px] bg-[#EFF4FA] px-3.5 py-2 text-[18px] font-extrabold text-[var(--primary)]">
            {code}
          </span>
        ) : (
          <span className="rounded-[12px] border border-[var(--border)] bg-[#F5F2EC] px-3 py-2 text-[16px] font-semibold text-[var(--muted)]">
            Draft - code assigned on publish
          </span>
        )}
      </div>

      {/* ESSENTIALS */}
      <Card padding="lg" className="space-y-6">
        {/* 1. Photos first */}
        <div className="space-y-3">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">1. Photos</h2>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => handlePhotosSelected(event.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="pressable flex min-h-[104px] w-full flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--border)] bg-[#FAF8F5] px-4 py-5 text-[18px] font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
          >
            <CameraIcon className="h-7 w-7" />
            <span>Add photos</span>
          </button>

          {(images.length > 0 || uploadQueue.length > 0) && (
            <ul className="grid grid-cols-3 gap-2.5">
              {images.map((img, idx) => {
                const isCover = idx === 0
                return (
                  <li
                    key={img.id}
                    className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)]"
                  >
                    <div className="relative aspect-square bg-[#ECE8E1]">
                      <img
                        src={img.public_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      {isCover && (
                        <span className="absolute bottom-1 left-1 rounded-full bg-[var(--primary)] px-2 py-0.5 text-[16px] font-semibold leading-tight text-white">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={busyImageId === img.id}
                        onClick={() => setPendingDeleteImage(img)}
                        aria-label="Remove photo"
                        className="pressable absolute top-1 right-1 inline-flex h-[36px] w-[36px] items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <CloseIcon className="h-4 w-4" />
                      </button>
                    </div>
                    {!isCover && (
                      <button
                        type="button"
                        disabled={busyImageId === img.id}
                        onClick={() => handleMakeCover(img)}
                        className="pressable min-h-[40px] w-full text-[16px] font-semibold text-[var(--primary)] hover:bg-[#F3EFE8]"
                      >
                        Make cover
                      </button>
                    )}
                  </li>
                )
              })}

              {uploadQueue.map((slot) => (
                <li
                  key={slot.localId}
                  className="flex aspect-square items-center justify-center rounded-[12px] border border-[var(--border)] bg-[#F6F3EE] p-2 text-center text-[16px]"
                >
                  {slot.status === 'uploading' ? (
                    <span className="font-medium text-[var(--muted)]">Uploading…</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setUploadQueue((curr) =>
                          curr.filter((s) => s.localId !== slot.localId),
                        )
                      }
                      className="font-semibold text-[var(--danger)]"
                    >
                      Failed ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 2. Type tile chips */}
        <div className="space-y-3">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">2. Type</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PROPERTY_TYPE_LIST.map((item) => {
              const selected = form.propertyType === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updateField('propertyType', item.value)}
                  className={`pressable flex min-h-[56px] items-center gap-2.5 rounded-[14px] border px-3.5 py-2.5 text-left text-[16px] font-bold ${
                    selected
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[#F6F3EE]'
                  }`}
                >
                  <PropertyTypeIcon type={item.value} className="h-5 w-5 shrink-0" />
                  <span className="leading-tight">{item.shortLabel}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 3. Bedrooms chips (hidden for plot & commercial) */}
        {!hideBedrooms && (
          <div className="space-y-3">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">
              3. Bedrooms
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {BEDROOM_OPTIONS.map((num) => {
                const selected = form.bedrooms === num
                return (
                  <button
                    key={num}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updateField('bedrooms', selected ? null : num)
                    }
                    className={`pressable min-h-[52px] rounded-[14px] border text-[18px] font-bold ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[#F6F3EE]'
                    }`}
                  >
                    {num === 5 ? '5+' : num}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* 4. Location with previous suggestions */}
        <div className="relative space-y-2">
          <Field label={hideBedrooms ? '3. Location' : '4. Location'} htmlFor="quick-location">
            <Input
              id="quick-location"
              type="text"
              enterKeyHint="next"
              value={form.location}
              onFocus={() => setLocationFocused(true)}
              onBlur={() => window.setTimeout(() => setLocationFocused(false), 150)}
              onChange={(event) => updateField('location', event.target.value)}
              placeholder="e.g. Salt Lake, Kolkata"
            />
          </Field>

          {locationFocused && filteredLocations.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {filteredLocations.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault()
                    updateField('location', loc)
                    setLocationFocused(false)
                  }}
                  className="pressable min-h-[44px] rounded-[12px] border border-[var(--border)] bg-[#FAF8F5] px-3 text-[16px] font-medium text-[var(--primary)] hover:bg-[#EFF4FA]"
                >
                  {loc}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 5. Price with Lakh | Crore toggle */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">
              {hideBedrooms ? '4. Price' : '5. Price'}
            </h2>
            <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[#EFECE6] p-1">
              <button
                type="button"
                onClick={() => updateField('priceUnit', 'lakh')}
                className={`pressable min-h-[44px] rounded-[9px] px-3 text-[16px] font-bold ${
                  form.priceUnit === 'lakh'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Lakh
              </button>
              <button
                type="button"
                onClick={() => updateField('priceUnit', 'crore')}
                className={`pressable min-h-[44px] rounded-[9px] px-3 text-[16px] font-bold ${
                  form.priceUnit === 'crore'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Crore
              </button>
            </div>
          </div>

          {!form.priceOnRequest && (
            <div className="space-y-3">
              <Field
                label={form.showMaxPrice ? `Min price (${form.priceUnit})` : `Price (${form.priceUnit})`}
                htmlFor="quick-price"
                helperText={
                  priceMinRupees != null
                    ? `= ${formatPrice(priceMinRupees, priceMaxRupees)}`
                    : `Example: 45 = ₹45 ${form.priceUnit === 'crore' ? 'Cr' : 'Lakh'}`
                }
              >
                <Input
                  id="quick-price"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="next"
                  value={form.priceInput}
                  onChange={(event) =>
                    updateField(
                      'priceInput',
                      event.target.value.replace(/[^\d.]/g, ''),
                    )
                  }
                  placeholder={form.priceUnit === 'crore' ? '1.2' : '45'}
                />
              </Field>

              {form.showMaxPrice ? (
                <Field
                  label={`Max price (${form.priceUnit})`}
                  htmlFor="quick-price-max"
                >
                  <Input
                    id="quick-price-max"
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="next"
                    value={form.priceMaxInput}
                    onChange={(event) =>
                      updateField(
                        'priceMaxInput',
                        event.target.value.replace(/[^\d.]/g, ''),
                      )
                    }
                    placeholder={form.priceUnit === 'crore' ? '1.5' : '60'}
                  />
                </Field>
              ) : (
                <button
                  type="button"
                  onClick={() => updateField('showMaxPrice', true)}
                  className="text-[16px] font-semibold text-[var(--primary)] hover:underline"
                >
                  + Add max price
                </button>
              )}
            </div>
          )}

          <label className="flex min-h-[48px] items-center gap-3 text-[18px] font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              checked={form.priceOnRequest}
              onChange={(event) =>
                updateField('priceOnRequest', event.target.checked)
              }
              className="h-5 w-5 rounded border-[var(--border)] accent-[var(--primary)]"
            />
            <span>Price on request</span>
          </label>
        </div>

        {/* 6. Auto-suggested editable Title */}
        <Field
          label={hideBedrooms ? '5. Title' : '6. Title'}
          htmlFor="quick-title"
          helperText="Auto-filled from your choices. Edit anytime."
        >
          <Input
            id="quick-title"
            type="text"
            enterKeyHint="done"
            value={form.title}
            onChange={(event) => {
              titleManuallyEditedRef.current = true
              updateField('title', event.target.value)
            }}
            placeholder="e.g. 3 BHK Flat in Salt Lake"
          />
        </Field>
      </Card>

      {/* MORE DETAILS (collapsed accordions) */}
      <div className="space-y-3">
        <p className="px-1 text-[16px] font-bold uppercase tracking-wide text-[var(--muted)]">
          More details (optional)
        </p>

        {/* YouTube tour */}
        <MoreDetailsAccordion
          title="YouTube tour"
          added={videoAdded}
          open={Boolean(openSections.video)}
          onToggle={() => toggleSection('video')}
        >
          <Field
            label="YouTube link of the property tour"
            htmlFor="quick-video"
            helperText="Customers will see this video first."
            error={videoError}
          >
            <div className="flex gap-2">
              <Input
                id="quick-video"
                type="url"
                inputMode="url"
                value={form.videoUrl}
                hasError={Boolean(videoError)}
                onChange={(event) => updateField('videoUrl', event.target.value)}
                placeholder="https://youtu.be/..."
                className="min-w-0 flex-1"
              />
              <Button
                variant="outline"
                onClick={() => handlePasteField('videoUrl')}
              >
                Paste
              </Button>
            </div>
          </Field>

          {parsedVideoId && (
            <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-black">
              <img
                src={youTubeThumbnailUrl(parsedVideoId)}
                alt="YouTube video preview"
                className="aspect-video w-full object-cover"
              />
            </div>
          )}
        </MoreDetailsAccordion>

        {/* Google Map location */}
        <MoreDetailsAccordion
          title="Google Map location"
          added={mapAdded}
          open={Boolean(openSections.map)}
          onToggle={() => toggleSection('map')}
        >
          <Field
            label="Google Maps link or embed code"
            htmlFor="quick-map"
            helperText="Google Maps > find the property > Share > Copy link"
            error={mapError}
          >
            <div className="flex gap-2">
              <Input
                id="quick-map"
                type="text"
                inputMode="url"
                value={form.mapUrl}
                hasError={Boolean(mapError)}
                onChange={(event) => updateField('mapUrl', event.target.value)}
                placeholder="Paste Google Maps link"
                className="min-w-0 flex-1"
              />
              <Button
                variant="outline"
                onClick={() => handlePasteField('mapUrl')}
              >
                Paste
              </Button>
            </div>
          </Field>

          {parsedMap?.embedUrl ? (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-[var(--border)] bg-[#ECE8E1]">
              <iframe
                src={parsedMap.embedUrl}
                title="Property location preview"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
              />
            </div>
          ) : parsedMap ? (
            <p className="rounded-[14px] border border-[#B7DFCA] bg-[var(--published-bg)] px-4 py-3 text-[16px] font-medium text-[var(--published-ink)]">
              Link saved. Customers get an Open in Maps button
            </p>
          ) : null}
        </MoreDetailsAccordion>

        {/* Highlights */}
        <MoreDetailsAccordion
          title="Highlights"
          added={highlightsAdded}
          open={Boolean(openSections.highlights)}
          onToggle={() => toggleSection('highlights')}
        >
          <p className="text-[16px] text-[var(--muted)]">
            Tap to add up to 6 ({form.highlights.length}/6).
          </p>

          <div className="flex flex-wrap gap-2">
            {HIGHLIGHT_SUGGESTIONS.map((item) => {
              const active = form.highlights.includes(item)
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    active ? handleRemoveHighlight(item) : handleAddHighlight(item)
                  }
                  className={`pressable min-h-[44px] rounded-[12px] border px-3 text-[16px] font-semibold ${
                    active
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                      : 'border-[var(--border)] bg-[#FAF8F5] text-[var(--ink)] hover:bg-[#EFF4FA]'
                  }`}
                >
                  {item}
                </button>
              )
            })}
          </div>

          <div className="flex gap-2">
            <Input
              type="text"
              value={highlightInput}
              onChange={(event) => setHighlightInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  handleAddHighlight(highlightInput)
                }
              }}
              placeholder="Add custom highlight"
            />
            <Button
              variant="outline"
              disabled={form.highlights.length >= 6}
              onClick={() => handleAddHighlight(highlightInput)}
            >
              Add
            </Button>
          </div>

          {form.highlights.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.highlights.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[#F5F2EC] pl-3 pr-1 py-1 text-[16px] font-semibold text-[var(--ink)]"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveHighlight(item)}
                    aria-label={`Remove ${item}`}
                    className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-full hover:bg-black/10"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </MoreDetailsAccordion>

        {/* Nearby places */}
        <MoreDetailsAccordion
          title="Nearby places"
          added={amenitiesAdded}
          open={Boolean(openSections.nearby)}
          onToggle={() => toggleSection('nearby')}
        >
          <div className="flex flex-wrap gap-2">
            {AMENITY_QUICK_CHIPS.map((chip) => (
              <button
                key={chip.category}
                type="button"
                onClick={() => handleAddAmenity(chip.category, chip.label)}
                className="pressable inline-flex min-h-[48px] items-center gap-1.5 rounded-[14px] border border-[var(--border)] bg-[#FAF8F5] px-3.5 text-[16px] font-semibold text-[var(--primary)] hover:bg-[#EFF4FA]"
              >
                <PlusIcon className="h-4 w-4" />
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          {form.amenities.length > 0 && (
            <ul className="space-y-3">
              {form.amenities.map((row) => (
                <li
                  key={row.localId}
                  className="space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[#FAF8F5] p-3"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      aria-label="Place name"
                      value={row.name}
                      onChange={(event) =>
                        handleUpdateAmenity(row.localId, { name: event.target.value })
                      }
                      className="min-w-0 flex-1"
                    />
                    <button
                      type="button"
                      aria-label="Remove nearby place"
                      onClick={() => handleRemoveAmenity(row.localId)}
                      className="pressable inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] border border-[#F5C2C0] bg-[var(--surface)] text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                    >
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {MINUTE_CHIPS.map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() =>
                          handleUpdateAmenity(row.localId, { minutes: min })
                        }
                        className={`pressable min-h-[44px] rounded-[12px] border px-3 text-[16px] font-bold ${
                          row.minutes === min
                            ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]'
                        }`}
                      >
                        {min} min
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </MoreDetailsAccordion>

        {/* Size, parking & Pin to top */}
        <MoreDetailsAccordion
          title="Size, parking & Pin to top"
          added={extraDetailsAdded}
          open={Boolean(openSections.extra)}
          onToggle={() => toggleSection('extra')}
        >
          <Field label="Size" htmlFor="quick-size">
            <Input
              id="quick-size"
              type="text"
              value={form.sizeLabel}
              onChange={(event) => updateField('sizeLabel', event.target.value)}
              placeholder="e.g. 1500 sq ft"
            />
          </Field>

          <div className="space-y-2">
            <p className="text-[18px] font-semibold text-[var(--ink)]">Parking</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={form.hasParking}
                onClick={() => updateField('hasParking', true)}
                className={`pressable min-h-[52px] rounded-[14px] border text-[18px] font-bold ${
                  form.hasParking
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                aria-pressed={!form.hasParking}
                onClick={() => updateField('hasParking', false)}
                className={`pressable min-h-[52px] rounded-[14px] border text-[18px] font-bold ${
                  !form.hasParking
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]'
                }`}
              >
                No
              </button>
            </div>
          </div>

          <Field
            label="Pin to top"
            htmlFor="quick-pin"
            helperText={
              availability === 'sold'
                ? 'Sold properties cannot be pinned.'
                : 'Pinned properties appear first.'
            }
          >
            <div className="flex items-center gap-2">
              <StarIcon className="h-5 w-5 shrink-0 text-[var(--primary)]" />
              <Select
                id="quick-pin"
                disabled={availability === 'sold'}
                value={form.featuredRank != null ? String(form.featuredRank) : ''}
                onChange={(event) => handlePinSelect(event.target.value)}
              >
                <option value="">None</option>
                <option value="1">Position 1</option>
                <option value="2">Position 2</option>
                <option value="3">Position 3</option>
              </Select>
            </div>
          </Field>
        </MoreDetailsAccordion>

        {/* Owner details (private) */}
        <MoreDetailsAccordion
          title="Owner details (private)"
          added={ownerAdded}
          open={Boolean(openSections.owner)}
          onToggle={() => toggleSection('owner')}
        >
          <p className="flex items-center gap-2 text-[16px] font-medium text-[var(--muted)]">
            <LockIcon className="h-4 w-4 shrink-0" />
            <span>Only you can see this</span>
          </p>

          <Field label="Owner name" htmlFor="owner-name">
            <Input
              id="owner-name"
              type="text"
              value={form.ownerName}
              onChange={(event) => updateField('ownerName', event.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner phone" htmlFor="owner-phone">
              <Input
                id="owner-phone"
                type="tel"
                inputMode="tel"
                value={form.ownerPhone}
                onChange={(event) => updateField('ownerPhone', event.target.value)}
                placeholder="+91 98300 00000"
              />
            </Field>
            <Field label="Alternate phone" htmlFor="owner-alt-phone">
              <Input
                id="owner-alt-phone"
                type="tel"
                inputMode="tel"
                value={form.ownerAltPhone}
                onChange={(event) => updateField('ownerAltPhone', event.target.value)}
              />
            </Field>
          </div>

          <Field label="Exact address" htmlFor="owner-address">
            <textarea
              id="owner-address"
              rows={3}
              value={form.exactAddress}
              onChange={(event) => updateField('exactAddress', event.target.value)}
              className={`${inputBaseClasses} py-3`}
            />
          </Field>

          <Field
            label="Expected price (₹)"
            htmlFor="owner-expected"
            helperText={
              expectedPriceNum != null
                ? `= ${formatPrice(expectedPriceNum, null)}`
                : 'Optional internal target'
            }
          >
            <Input
              id="owner-expected"
              type="text"
              inputMode="numeric"
              value={form.expectedPrice}
              onChange={(event) =>
                updateField('expectedPrice', event.target.value.replace(/[^\d]/g, ''))
              }
            />
          </Field>

          <div className="space-y-2">
            <span className="block text-[18px] font-semibold text-[var(--ink)]">
              Commission
            </span>
            <div className="flex items-center gap-2">
              <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[#EFECE6] p-1">
                <button
                  type="button"
                  onClick={() => updateField('commissionType', 'percent')}
                  className={`pressable min-h-[44px] min-w-[52px] rounded-[9px] text-[18px] font-bold ${
                    form.commissionType === 'percent'
                      ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => updateField('commissionType', 'amount')}
                  className={`pressable min-h-[44px] min-w-[52px] rounded-[9px] text-[18px] font-bold ${
                    form.commissionType === 'amount'
                      ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  ₹
                </button>
              </div>
              <Input
                type="text"
                inputMode="decimal"
                aria-label="Commission value"
                value={form.commissionValue}
                onChange={(event) =>
                  updateField(
                    'commissionValue',
                    event.target.value.replace(/[^\d.]/g, ''),
                  )
                }
                placeholder={form.commissionType === 'percent' ? '2' : '250000'}
                className="flex-1"
              />
            </div>
            {commissionPreview != null && (
              <p className="text-[16px] font-semibold text-[var(--primary)]">
                {form.commissionType === 'percent'
                  ? `${form.commissionValue}% ≈ ${formatPrice(commissionPreview, null)}`
                  : `= ${formatPrice(commissionPreview, null)}`}
              </p>
            )}
          </div>

          <Field label="Notes" htmlFor="owner-notes">
            <textarea
              id="owner-notes"
              rows={3}
              value={form.notes}
              onChange={(event) => updateField('notes', event.target.value)}
              className={`${inputBaseClasses} py-3`}
            />
          </Field>
        </MoreDetailsAccordion>
      </div>

      {/* Sticky bottom bar: ONE primary [Publish] + "Saved ✓" */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-3 lg:left-64"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="w-24 shrink-0 text-[16px] font-semibold text-[var(--muted)]">
            {saveStatus === 'saving' && 'Saving…'}
            {saveStatus === 'saved' && (
              <span className="text-[var(--published-ink)]">Saved ✓</span>
            )}
            {saveStatus === 'error' && (
              <span className="text-[var(--danger)]">Save failed</span>
            )}
          </div>

          <Button
            variant="whatsapp"
            size="xl"
            fullWidth
            disabled={!canPublish || publishing}
            onClick={handlePublishClick}
          >
            {publishing ? 'Publishing…' : 'Publish'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={showNoPhotoConfirm}
        title="Publish without photos?"
        message="You can add photos anytime after publishing."
        confirmLabel="Publish"
        cancelLabel="Add photos"
        variant="primary"
        loading={publishing}
        onCancel={() => {
          setShowNoPhotoConfirm(false)
          fileInputRef.current?.click()
        }}
        onConfirm={executePublish}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteImage)}
        title="Remove this photo?"
        message="This photo will be removed from the listing."
        confirmLabel="Remove"
        variant="danger"
        loading={pendingDeleteImage ? busyImageId === pendingDeleteImage.id : false}
        onCancel={() => setPendingDeleteImage(null)}
        onConfirm={handleConfirmDeleteImage}
      />

      <ConfirmDialog
        open={Boolean(pendingSwap)}
        title={`Replace ${pendingSwap?.occupant.title ?? ''} at position ${pendingSwap?.rank ?? ''}?`}
        message="The previous listing will be unpinned when you publish."
        confirmLabel="Replace"
        variant="primary"
        onCancel={() => setPendingSwap(null)}
        onConfirm={() => {
          if (!pendingSwap) return
          const rank = pendingSwap.rank
          setPendingSwap(null)
          updateField('featuredRank', rank)
        }}
      />

      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}
