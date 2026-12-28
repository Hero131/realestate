import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import {
  computeCommissionAmount,
  fetchAdminProperties,
  fetchAdminPropertyDetail,
  setPropertyFeaturedRank,
  syncPropertyAmenities,
  upsertPropertyPrivate,
  type AdminProperty,
  type AmenityDraft,
} from '@/lib/adminProperties'
import { PROPERTY_TYPES, type PropertyType } from '@/lib/constants'
import { formatPrice } from '@/lib/format'
import {
  canonicalYouTubeUrl,
  parseYouTubeId,
  youTubeThumbnailUrl,
} from '@/lib/youtube'
import { supabase } from '@/lib/supabase'
import { PropertyImagesSection } from '@/components/admin/PropertyImagesSection'
import {
  CheckIcon,
  CloseIcon,
  WhatsAppIcon,
} from '@/components/customer/PropertyIcons'
import { BackIcon } from '@/components/customer/PropertyIcons'
import {
  ExternalLinkIcon,
  LockIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from '@/components/admin/AdminIcons'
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

const AMENITY_QUICK_CHIPS = [
  { category: 'school', label: 'School' },
  { category: 'hospital', label: 'Hospital' },
  { category: 'metro', label: 'Metro/Train' },
  { category: 'bus', label: 'Bus' },
  { category: 'market', label: 'Market' },
  { category: 'park', label: 'Park' },
] as const

type FormState = {
  title: string
  propertyType: PropertyType
  location: string
  priceMin: string
  priceMax: string
  bedrooms: string
  sizeLabel: string
  parking: string
  videoUrl: string
  highlights: string[]
  amenities: AmenityDraft[]
  featuredRank: number | null
  ownerName: string
  ownerPhone: string
  ownerAltPhone: string
  exactAddress: string
  mapUrl: string
  expectedPrice: string
  commissionType: 'percent' | 'amount'
  commissionValue: string
  notes: string
}

const emptyForm: FormState = {
  title: '',
  propertyType: 'apartment',
  location: '',
  priceMin: '',
  priceMax: '',
  bedrooms: '',
  sizeLabel: '',
  parking: '',
  videoUrl: '',
  highlights: [],
  amenities: [],
  featuredRank: null,
  ownerName: '',
  ownerPhone: '',
  ownerAltPhone: '',
  exactAddress: '',
  mapUrl: '',
  expectedPrice: '',
  commissionType: 'percent',
  commissionValue: '',
  notes: '',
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

function parseMinutesText(travelTime: string): string {
  const match = /^(\d+)/.exec(travelTime.trim())
  return match ? match[1] : travelTime.trim()
}

export function PropertyFormPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const { broker } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState<FormState>(emptyForm)
  const [highlightInput, setHighlightInput] = useState('')
  const [code, setCode] = useState<string | null>(null)
  const [availability, setAvailability] = useState<string>('in_stock')
  const [allProperties, setAllProperties] = useState<AdminProperty[]>([])
  const [loading, setLoading] = useState(isEditing)
  const [savingMode, setSavingMode] = useState<'draft' | 'publish' | null>(null)
  const [dirty, setDirty] = useState(false)

  const [fieldErrors, setFieldErrors] = useState<{
    title?: string
    location?: string
    videoUrl?: string
  }>({})

  const [pendingSwap, setPendingSwap] = useState<{
    rank: number
    occupant: AdminProperty
  } | null>(null)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [publishedSuccess, setPublishedSuccess] = useState<{
    propertyId: string
    title: string
    code: string
    publicUrl: string
  } | null>(null)

  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error'
  } | null>(null)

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

  useEffect(() => {
    if (!isEditing || !id) {
      setLoading(false)
      return
    }
    let active = true

    async function load() {
      if (!id) return
      setLoading(true)
      try {
        const data = await fetchAdminPropertyDetail(id)
        if (!active) return
        if (!data) {
          setToast({ message: 'Property not found.', variant: 'error' })
          setLoading(false)
          return
        }

        setCode(data.code)
        setAvailability(data.availability)
        setForm({
          title: data.title,
          propertyType: data.property_type as PropertyType,
          location: data.location,
          priceMin: data.price_min != null ? String(data.price_min) : '',
          priceMax: data.price_max != null ? String(data.price_max) : '',
          bedrooms: data.bedrooms != null ? String(data.bedrooms) : '',
          sizeLabel: data.size_label ?? '',
          parking: data.parking != null ? String(data.parking) : '',
          videoUrl: data.video_url ?? '',
          highlights: [...(data.bullet_facts ?? [])],
          amenities: data.nearby_amenities.map((a) => ({
            localId: a.id,
            category: a.category,
            name: a.name,
            minutes: parseMinutesText(a.travel_time),
          })),
          featuredRank: data.featured_rank,
          ownerName: data.property_private?.owner_name ?? '',
          ownerPhone: data.property_private?.owner_phone ?? '',
          ownerAltPhone: data.property_private?.owner_alt_phone ?? '',
          exactAddress: data.property_private?.exact_address ?? '',
          mapUrl: data.property_private?.map_url ?? '',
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
        setDirty(false)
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
  }, [id, isEditing])

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((curr) => ({ ...curr, [key]: value }))
    setDirty(true)
    if (key === 'title' || key === 'location' || key === 'videoUrl') {
      setFieldErrors((curr) => ({ ...curr, [key]: undefined }))
    }
  }

  const parsedVideoId = useMemo(() => parseYouTubeId(form.videoUrl), [form.videoUrl])
  const priceMinNum = parseOptionalInt(form.priceMin)
  const priceMaxNum = parseOptionalInt(form.priceMax)
  const expectedPriceNum = parseOptionalInt(form.expectedPrice)
  const commissionValueNum = parseOptionalDecimal(form.commissionValue)
  const commissionBase = expectedPriceNum ?? priceMaxNum ?? priceMinNum
  const commissionPreview = computeCommissionAmount(
    form.commissionType,
    commissionValueNum,
    commissionBase,
  )

  function handleAddHighlight() {
    const trimmed = highlightInput.trim()
    if (!trimmed) return
    if (form.highlights.length >= 6) {
      setToast({ message: 'Maximum 6 highlights', variant: 'error' })
      return
    }
    if (!form.highlights.includes(trimmed)) {
      updateField('highlights', [...form.highlights, trimmed])
    }
    setHighlightInput('')
  }

  function handleRemoveHighlight(item: string) {
    updateField(
      'highlights',
      form.highlights.filter((h) => h !== item),
    )
  }

  function handleAddAmenity(category: string, defaultLabel: string) {
    updateField('amenities', [
      ...form.amenities,
      {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        category,
        name: defaultLabel,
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
      (p) => p.featured_rank === nextRank && p.id !== id,
    )
    if (occupant) {
      setPendingSwap({ rank: nextRank, occupant })
      return
    }
    updateField('featuredRank', nextRank)
  }

  function validate(): boolean {
    const errors: { title?: string; location?: string; videoUrl?: string } = {}
    if (!form.title.trim()) errors.title = 'Title is required'
    if (!form.location.trim()) errors.location = 'Location is required'
    if (form.videoUrl.trim() && !parseYouTubeId(form.videoUrl)) {
      errors.videoUrl = "This doesn't look like a YouTube link"
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function saveProperty(targetStatus: 'draft' | 'published') {
    if (!broker) return
    if (!validate()) {
      setToast({ message: 'Please fix the highlighted fields.', variant: 'error' })
      return
    }

    setSavingMode(targetStatus === 'published' ? 'publish' : 'draft')

    const canonicalVideo = form.videoUrl.trim()
      ? canonicalYouTubeUrl(form.videoUrl)
      : null

    const shouldKeepPin =
      targetStatus === 'published' && availability !== 'sold' && form.featuredRank != null

    const payload = {
      broker_id: broker.id,
      title: form.title.trim(),
      location: form.location.trim(),
      property_type: form.propertyType,
      price_min: priceMinNum,
      price_max: priceMaxNum,
      size_label: form.sizeLabel.trim() || null,
      bedrooms: parseOptionalInt(form.bedrooms),
      parking: parseOptionalInt(form.parking),
      bullet_facts: form.highlights,
      video_url: canonicalVideo,
      status: targetStatus,
      is_featured: shouldKeepPin,
    }

    try {
      let propertyId = id ?? ''
      let assignedCode = code ?? ''

      if (isEditing && id) {
        const { data, error } = await supabase
          .from('properties')
          .update(payload)
          .eq('id', id)
          .select('id, code')
          .single()
        if (error) throw error
        propertyId = data.id
        assignedCode = data.code ?? ''
      } else {
        const { data, error } = await supabase
          .from('properties')
          .insert(payload)
          .select('id, code')
          .single()
        if (error) throw error
        propertyId = data.id
        assignedCode = data.code ?? ''
      }

      // Sync pin rank safely (clear conflicting property first due to unique index)
      const conflict = shouldKeepPin
        ? allProperties.find(
            (p) => p.featured_rank === form.featuredRank && p.id !== propertyId,
          )
        : null
      await setPropertyFeaturedRank(
        propertyId,
        shouldKeepPin ? form.featuredRank : null,
        conflict?.id ?? null,
      )

      // Save nearby amenities
      await syncPropertyAmenities(broker.id, propertyId, form.amenities)

      // Save private owner details (upsert to property_private only!)
      await upsertPropertyPrivate(broker.id, propertyId, {
        owner_name: form.ownerName.trim() || null,
        owner_phone: form.ownerPhone.trim() || null,
        owner_alt_phone: form.ownerAltPhone.trim() || null,
        exact_address: form.exactAddress.trim() || null,
        map_url: form.mapUrl.trim() || null,
        notes: form.notes.trim() || null,
        expected_price: expectedPriceNum,
        commission_type: form.commissionType,
        commission_value: commissionValueNum,
      })

      setCode(assignedCode)
      setDirty(false)

      if (targetStatus === 'published') {
        const publicUrl = `${window.location.origin}/broker/${broker.slug}/properties/${propertyId}`
        setPublishedSuccess({
          propertyId,
          title: form.title.trim(),
          code: assignedCode,
          publicUrl,
        })
      } else {
        setToast({ message: 'Saved', variant: 'success' })
        if (!isEditing) {
          navigate(`/admin/properties/${propertyId}/edit`, { replace: true })
        }
      }
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not save property.',
        variant: 'error',
      })
    } finally {
      setSavingMode(null)
    }
  }

  function handleBack() {
    if (dirty) {
      setShowLeaveConfirm(true)
      return
    }
    navigate(isEditing && id ? `/admin/properties/${id}` : '/admin/properties')
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-[52px] w-28 rounded-[14px]" />
        <Skeleton className="h-64 w-full rounded-[16px]" />
      </div>
    )
  }

  if (publishedSuccess) {
    const waShare = new URL('https://wa.me/')
    waShare.searchParams.set(
      'text',
      `Check out ${publishedSuccess.title}:\n${publishedSuccess.publicUrl}`,
    )

    return (
      <div className="mx-auto max-w-md py-8">
        <Card padding="lg" className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--published-bg)] text-[var(--published-ink)]">
            <CheckIcon className="h-9 w-9" />
          </div>
          <div>
            <h2 className="text-[26px] font-extrabold text-[var(--ink)]">
              Your property is live
            </h2>
            <p className="mt-2 text-[18px] text-[var(--muted)]">
              {publishedSuccess.code} · {publishedSuccess.title}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <a
              href={publishedSuccess.publicUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: 'primary', size: 'xl', fullWidth: true })}
            >
              <ExternalLinkIcon className="h-5 w-5" />
              <span>View on website</span>
            </a>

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
              onClick={() => {
                setPublishedSuccess(null)
                setForm(emptyForm)
                setCode(null)
                setAvailability('in_stock')
                setDirty(false)
                navigate('/admin/properties/new', { replace: true })
              }}
            >
              <PlusIcon className="h-5 w-5" />
              <span>Add another</span>
            </Button>

            <Link
              to={`/admin/properties/${publishedSuccess.propertyId}`}
              className="inline-flex min-h-[52px] items-center justify-center text-[16px] font-semibold text-[var(--primary)] hover:underline"
            >
              Back to property details
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  const canPinNow = availability !== 'sold'

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={handleBack}>
          <BackIcon className="h-5 w-5" />
          <span>Back</span>
        </Button>

        {isEditing && code ? (
          <span className="rounded-[12px] bg-[#EFF4FA] px-3.5 py-2 text-[18px] font-extrabold text-[var(--primary)]">
            Code: {code}
          </span>
        ) : (
          <span className="text-[16px] font-medium text-[var(--muted)]">
            Code is assigned when you save.
          </span>
        )}
      </div>

      <h2 className="text-[26px] font-extrabold text-[var(--ink)]">
        {isEditing ? 'Edit property' : 'Add property'}
      </h2>

      {/* Basics */}
      <Card padding="lg" className="space-y-4">
        <h3 className="text-[20px] font-bold text-[var(--ink)]">Basics</h3>

        <Field label="Title" htmlFor="prop-title" error={fieldErrors.title}>
          <Input
            id="prop-title"
            type="text"
            value={form.title}
            hasError={Boolean(fieldErrors.title)}
            onChange={(event) => updateField('title', event.target.value)}
            placeholder="e.g. 3 BHK Flat in Salt Lake"
          />
        </Field>

        <Field label="Type" htmlFor="prop-type">
          <Select
            id="prop-type"
            value={form.propertyType}
            onChange={(event) =>
              updateField('propertyType', event.target.value as PropertyType)
            }
          >
            {PROPERTY_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Location / Area" htmlFor="prop-location" error={fieldErrors.location}>
          <Input
            id="prop-location"
            type="text"
            value={form.location}
            hasError={Boolean(fieldErrors.location)}
            onChange={(event) => updateField('location', event.target.value)}
            placeholder="e.g. Salt Lake, Kolkata"
          />
        </Field>
      </Card>

      {/* Price */}
      <Card padding="lg" className="space-y-4">
        <h3 className="text-[20px] font-bold text-[var(--ink)]">Price</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Min price (₹)"
            htmlFor="prop-price-min"
            helperText={
              priceMinNum != null
                ? `= ${formatPrice(priceMinNum, null)}`
                : 'Leave empty for Price on request'
            }
          >
            <Input
              id="prop-price-min"
              type="text"
              inputMode="numeric"
              value={form.priceMin}
              onChange={(event) =>
                updateField('priceMin', event.target.value.replace(/[^\d]/g, ''))
              }
              placeholder="e.g. 8500000"
            />
          </Field>

          <Field
            label="Max price (₹)"
            htmlFor="prop-price-max"
            helperText={
              priceMaxNum != null
                ? `= ${formatPrice(priceMaxNum, null)}`
                : 'Optional range upper limit'
            }
          >
            <Input
              id="prop-price-max"
              type="text"
              inputMode="numeric"
              value={form.priceMax}
              onChange={(event) =>
                updateField('priceMax', event.target.value.replace(/[^\d]/g, ''))
              }
              placeholder="e.g. 9500000"
            />
          </Field>
        </div>
      </Card>

      {/* Details */}
      <Card padding="lg" className="space-y-4">
        <h3 className="text-[20px] font-bold text-[var(--ink)]">Details</h3>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Bedrooms" htmlFor="prop-bedrooms">
            <Input
              id="prop-bedrooms"
              type="text"
              inputMode="numeric"
              value={form.bedrooms}
              onChange={(event) =>
                updateField('bedrooms', event.target.value.replace(/[^\d]/g, ''))
              }
              placeholder="3"
            />
          </Field>

          <Field label="Size" htmlFor="prop-size">
            <Input
              id="prop-size"
              type="text"
              value={form.sizeLabel}
              onChange={(event) => updateField('sizeLabel', event.target.value)}
              placeholder="1500 sq ft"
            />
          </Field>

          <Field label="Parking" htmlFor="prop-parking">
            <Input
              id="prop-parking"
              type="text"
              inputMode="numeric"
              value={form.parking}
              onChange={(event) =>
                updateField('parking', event.target.value.replace(/[^\d]/g, ''))
              }
              placeholder="1"
            />
          </Field>
        </div>

        <Field
          label="Pin to top"
          htmlFor="prop-pin"
          helperText={
            canPinNow
              ? 'Featured listings appear first when published.'
              : 'Sold properties cannot be pinned.'
          }
        >
          <div className="flex items-center gap-2">
            <StarIcon className="h-5 w-5 shrink-0 text-[var(--primary)]" />
            <Select
              id="prop-pin"
              disabled={!canPinNow}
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
      </Card>

      {/* Video tour */}
      <Card padding="lg" className="space-y-4">
        <h3 className="text-[20px] font-bold text-[var(--ink)]">Video tour</h3>

        <Field
          label="YouTube link of the full property tour"
          htmlFor="prop-video"
          helperText="Customers will see this video first."
          error={fieldErrors.videoUrl}
        >
          <Input
            id="prop-video"
            type="url"
            value={form.videoUrl}
            hasError={Boolean(fieldErrors.videoUrl)}
            onChange={(event) => updateField('videoUrl', event.target.value)}
            placeholder="https://youtu.be/..."
          />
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
      </Card>

      {/* Highlights */}
      <Card padding="lg" className="space-y-4">
        <div>
          <h3 className="text-[20px] font-bold text-[var(--ink)]">Highlights</h3>
          <p className="mt-1 text-[16px] text-[var(--muted)]">
            Up to 6 short facts ({form.highlights.length}/6).
          </p>
        </div>

        <div className="flex gap-2">
          <Input
            type="text"
            value={highlightInput}
            onChange={(event) => setHighlightInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleAddHighlight()
              }
            }}
            placeholder="e.g. East-facing corner unit"
          />
          <Button
            variant="outline"
            disabled={form.highlights.length >= 6}
            onClick={handleAddHighlight}
          >
            Add
          </Button>
        </div>

        {form.highlights.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {form.highlights.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 rounded-[14px] border border-[var(--border)] bg-[#F5F2EC] pl-3.5 pr-1.5 py-1.5 text-[16px] font-semibold text-[var(--ink)]"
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
      </Card>

      {/* Photos */}
      {isEditing && id && broker ? (
        <PropertyImagesSection brokerId={broker.id} propertyId={id} />
      ) : (
        <Card padding="lg">
          <h3 className="text-[20px] font-bold text-[var(--ink)]">Photos</h3>
          <p className="mt-2 text-[16px] text-[var(--muted)]">
            Save the property first, then add photos right here.
          </p>
        </Card>
      )}

      {/* Nearby places */}
      <Card padding="lg" className="space-y-4">
        <div>
          <h3 className="text-[20px] font-bold text-[var(--ink)]">Nearby places</h3>
          <p className="mt-1 text-[16px] text-[var(--muted)]">
            Tap a chip to add a nearby school, hospital, or station.
          </p>
        </div>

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
                className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[#FAF8F5] p-3 sm:flex-nowrap"
              >
                <Input
                  type="text"
                  aria-label="Place name"
                  value={row.name}
                  onChange={(event) =>
                    handleUpdateAmenity(row.localId, { name: event.target.value })
                  }
                  placeholder="Name (e.g. City Hospital)"
                  className="min-w-0 flex-1"
                />
                <div className="flex items-center gap-2">
                  <Input
                    type="text"
                    inputMode="numeric"
                    aria-label="Minutes away"
                    value={row.minutes}
                    onChange={(event) =>
                      handleUpdateAmenity(row.localId, {
                        minutes: event.target.value.replace(/[^\d]/g, ''),
                      })
                    }
                    placeholder="5"
                    className="w-20 text-center"
                  />
                  <span className="text-[16px] font-medium text-[var(--muted)]">
                    min
                  </span>
                  <button
                    type="button"
                    aria-label="Remove nearby place"
                    onClick={() => handleRemoveAmenity(row.localId)}
                    className="pressable inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] border border-[#F5C2C0] bg-[var(--surface)] text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Owner details (private) */}
      <Card padding="lg" className="space-y-4 bg-[#F5F2EC]">
        <div>
          <div className="flex items-center gap-2 text-[var(--ink)]">
            <LockIcon className="h-5 w-5 text-[var(--muted)]" />
            <h3 className="text-[20px] font-bold">Owner details (private)</h3>
          </div>
          <p className="mt-1 text-[16px] font-medium text-[var(--muted)]">
            Only you can see this
          </p>
        </div>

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

        <Field label="Map link" htmlFor="owner-map-url" helperText="Optional Google Maps link">
          <Input
            id="owner-map-url"
            type="url"
            value={form.mapUrl}
            onChange={(event) => updateField('mapUrl', event.target.value)}
            placeholder="https://maps.google.com/..."
          />
        </Field>

        <Field
          label="Expected price (₹)"
          htmlFor="owner-expected"
          helperText={
            expectedPriceNum != null
              ? `= ${formatPrice(expectedPriceNum, null)}`
              : 'Optional internal target price'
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
            <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[#E5E0D8] p-1">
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
              placeholder={form.commissionType === 'percent' ? 'e.g. 2' : 'e.g. 250000'}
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
      </Card>

      {/* Sticky bottom bar: [Save draft] [Publish] */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-3 lg:left-64"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3">
          <Button
            variant="outline"
            size="xl"
            fullWidth
            disabled={savingMode !== null}
            onClick={() => saveProperty('draft')}
          >
            {savingMode === 'draft' ? 'Saving…' : 'Save draft'}
          </Button>
          <Button
            variant="whatsapp"
            size="xl"
            fullWidth
            disabled={savingMode !== null}
            onClick={() => saveProperty('published')}
          >
            {savingMode === 'publish' ? 'Publishing…' : 'Publish'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingSwap)}
        title={`Replace ${pendingSwap?.occupant.title ?? ''} at position ${pendingSwap?.rank ?? ''}?`}
        message={`${form.title || 'This property'} will be pinned to position ${pendingSwap?.rank ?? ''} when you save.`}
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

      <ConfirmDialog
        open={showLeaveConfirm}
        title="Leave without saving?"
        message="Your unsaved changes will be lost."
        confirmLabel="Leave"
        cancelLabel="Stay"
        variant="danger"
        onCancel={() => setShowLeaveConfirm(false)}
        onConfirm={() => {
          setShowLeaveConfirm(false)
          navigate(isEditing && id ? `/admin/properties/${id}` : '/admin/properties')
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
