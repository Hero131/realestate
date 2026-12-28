import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import {
  computeCommissionAmount,
  fetchAdminPropertyDetail,
  markPropertyInStock,
  markPropertySold,
  type AdminPropertyDetail,
  type MarkSoldInput,
} from '@/lib/adminProperties'
import {
  deletePropertyImages,
  fetchPropertyImagesForCleanup,
} from '@/lib/propertyImages'
import { supabase } from '@/lib/supabase'
import { buildCallLink, buildWhatsAppLink, formatPrice } from '@/lib/format'
import { getPropertyTypeMeta } from '@/lib/propertyTypes'
import { parseGoogleMapsInput } from '@/lib/maps'
import { parseYouTubeId, youTubeThumbnailUrl } from '@/lib/youtube'
import {
  EditIcon,
  ExternalLinkIcon,
  LockIcon,
  PlayIcon,
  StarIcon,
  TrashIcon,
} from '@/components/admin/AdminIcons'
import {
  AmenityIcon,
  BackIcon,
  CheckIcon,
  PhoneIcon,
  PinIcon,
  WhatsAppIcon,
} from '@/components/customer/PropertyIcons'
import { MarkSoldSheet } from '@/components/admin/MarkSoldSheet'
import {
  Button,
  buttonClasses,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  Skeleton,
  StatusBadge,
  Toast,
} from '@/components/ui'

export function AdminPropertyDetailPage() {
  const { id } = useParams()
  const { broker } = useAuth()
  const navigate = useNavigate()

  const [property, setProperty] = useState<AdminPropertyDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showSoldSheet, setShowSoldSheet] = useState(false)
  const [showRevertConfirm, setShowRevertConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error'
  } | null>(null)

  async function loadDetail(propertyId: string) {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAdminPropertyDetail(propertyId)
      if (!data) {
        setProperty(null)
        setError('Property not found.')
      } else {
        setProperty(data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load property.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!id) return
    loadDetail(id)
  }, [id])

  async function handleConfirmSold(sale: MarkSoldInput) {
    if (!property || !broker) return
    setBusy(true)
    try {
      await markPropertySold(broker.id, property.id, sale)
      await loadDetail(property.id)
      setShowSoldSheet(false)
      setToast({ message: 'Moved to Sold', variant: 'success' })
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not mark as sold.',
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmRevert() {
    if (!property) return
    setBusy(true)
    try {
      await markPropertyInStock(property.id)
      await loadDetail(property.id)
      setShowRevertConfirm(false)
      setToast({ message: 'Moved back to In stock', variant: 'success' })
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not update stock.',
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmDelete() {
    if (!property) return
    setBusy(true)
    try {
      const images = await fetchPropertyImagesForCleanup(property.id)
      const { error: delErr } = await supabase
        .from('properties')
        .delete()
        .eq('id', property.id)
      if (delErr) throw delErr
      await deletePropertyImages(images)
      navigate('/admin/properties', { replace: true })
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not delete property.',
        variant: 'error',
      })
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-[52px] w-28 rounded-[14px]" />
        <Skeleton className="aspect-[4/3] w-full rounded-[16px]" />
        <Skeleton className="h-44 w-full rounded-[16px]" />
      </div>
    )
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/admin/properties"
          className={buttonClasses({ variant: 'outline' })}
        >
          <BackIcon className="h-5 w-5" />
          <span>Back</span>
        </Link>
        <EmptyState
          title="Property not found"
          message={error ?? 'This listing could not be loaded.'}
        />
      </div>
    )
  }

  const cover = property.property_images[0] ?? null
  const videoId = parseYouTubeId(property.video_url)
  const typeMeta = getPropertyTypeMeta(property.property_type)
  const priv = property.property_private
  const isSold = property.availability === 'sold'

  const ownerCallHref = buildCallLink(priv?.owner_phone)
  const ownerWaHref = buildWhatsAppLink(
    priv?.owner_phone,
    `Hi${priv?.owner_name ? ` ${priv.owner_name}` : ''}, calling about ${property.code} (${property.title}).`,
  )

  const expectedBase = priv?.expected_price ?? property.price_max ?? property.price_min
  const expectedCommission = computeCommissionAmount(
    priv?.commission_type,
    priv?.commission_value,
    expectedBase,
  )
  const saleCommission = computeCommissionAmount(
    priv?.commission_type,
    priv?.commission_value,
    priv?.sold_price,
  )

  const parsedPublicMap = parseGoogleMapsInput(property.map_url)
  const mapsOpenUrl =
    parsedPublicMap?.url ??
    (priv?.exact_address?.trim()
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          priv.exact_address.trim(),
        )}`
      : null)

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Top row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/properties"
          className={buttonClasses({ variant: 'outline' })}
        >
          <BackIcon className="h-5 w-5" />
          <span>Back</span>
        </Link>

        <Button
          variant="danger"
          disabled={busy}
          onClick={() => setShowDeleteConfirm(true)}
        >
          <TrashIcon className="h-5 w-5" />
          <span>Delete</span>
        </Button>
      </div>

      {/* Header badges */}
      <div className="flex flex-wrap items-center gap-2.5">
        {property.code ? (
          <span className="rounded-[12px] bg-[var(--primary)] px-3.5 py-1.5 text-[22px] font-extrabold leading-none text-white">
            {property.code}
          </span>
        ) : (
          <span className="rounded-[12px] border border-[var(--border)] bg-[#F5F2EC] px-3 py-1.5 text-[16px] font-semibold leading-none text-[var(--muted)]">
            Draft - code assigned on publish
          </span>
        )}
        <StatusBadge status={property.status} />
        <span
          className={`inline-flex items-center rounded-full px-3 py-1.5 text-[16px] font-semibold leading-none ${
            isSold
              ? 'bg-[#1A1A1A] text-white'
              : 'bg-[#EFF4FA] text-[var(--primary)]'
          }`}
        >
          {isSold ? 'Sold' : 'In stock'}
        </span>
        {property.featured_rank != null && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--draft-bg)] px-3 py-1.5 text-[16px] font-semibold leading-none text-[var(--draft-ink)]">
            <StarIcon className="h-4 w-4" />
            <span>Pinned #{property.featured_rank}</span>
          </span>
        )}
      </div>

      {/* Media preview: cover + video thumbnail */}
      {(cover || videoId) && (
        <div className={`grid gap-3 ${cover && videoId ? 'sm:grid-cols-2' : ''}`}>
          {cover && (
            <div className="aspect-[4/3] overflow-hidden rounded-[16px] border border-[var(--border)] bg-[#ECE8E1]">
              <img
                src={cover.public_url}
                alt={cover.alt_text ?? property.title}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          {videoId && property.video_url && (
            <a
              href={property.video_url}
              target="_blank"
              rel="noreferrer"
              className="group relative aspect-[4/3] overflow-hidden rounded-[16px] border border-[var(--border)] bg-black"
            >
              <img
                src={youTubeThumbnailUrl(videoId)}
                alt="Property tour video"
                className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-white shadow-lg">
                  <PlayIcon className="ml-1 h-8 w-8" />
                </span>
              </span>
              <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/75 px-3 py-1 text-[16px] font-semibold text-white">
                Video tour
              </span>
            </a>
          )}
        </div>
      )}

      {/* What customers see */}
      <Card padding="lg" className="space-y-4">
        <p className="text-[16px] font-semibold uppercase tracking-wide text-[var(--muted)]">
          What customers see
        </p>

        <p className="text-price text-[var(--primary)]">
          {formatPrice(property.price_min, property.price_max)}
        </p>
        <h2 className="text-[22px] font-extrabold leading-tight text-[var(--ink)]">
          {property.title}
        </h2>
        <p className="flex items-start gap-2 text-[18px] text-[var(--muted)]">
          <PinIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{property.location}</span>
        </p>

        <div className="flex flex-wrap gap-2">
          <Chip>{typeMeta.label}</Chip>
          {property.bedrooms != null && property.bedrooms > 0 && (
            <Chip>{property.bedrooms} BHK</Chip>
          )}
          {property.size_label && <Chip>{property.size_label}</Chip>}
          {property.parking != null && property.parking > 0 && (
            <Chip>{property.parking} parking</Chip>
          )}
        </div>

        {property.bullet_facts.length > 0 && (
          <ul className="space-y-2 border-t border-[var(--border)] pt-4 text-[18px]">
            {property.bullet_facts.map((fact) => (
              <li key={fact} className="flex items-start gap-2">
                <CheckIcon className="mt-1 h-5 w-5 shrink-0 text-[var(--published-ink)]" />
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        )}

        {property.nearby_amenities.length > 0 && (
          <div className="border-t border-[var(--border)] pt-4">
            <p className="text-[16px] font-bold text-[var(--muted)]">Nearby</p>
            <ul className="mt-2 divide-y divide-[var(--border)]">
              {property.nearby_amenities.map((amenity) => (
                <li
                  key={amenity.id}
                  className="flex items-center justify-between gap-3 py-2 text-[16px]"
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--ink)]">
                    <AmenityIcon category={amenity.category} className="h-4 w-4 text-[var(--primary)]" />
                    <span className="truncate">{amenity.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-[var(--muted)]">
                    {amenity.travel_time}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Sale block (shown when sold) */}
      {isSold && (
        <Card padding="lg" className="border-[var(--primary)]/30 bg-[#EFF4FA]">
          <h3 className="text-[20px] font-bold text-[var(--primary)]">Sale</h3>
          <dl className="mt-3 space-y-2 text-[18px]">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--muted)]">Sold price</dt>
              <dd className="font-bold text-[var(--ink)]">
                {priv?.sold_price != null ? formatPrice(priv.sold_price, null) : 'Not entered'}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--muted)]">Buyer</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {priv?.buyer_name || 'Not entered'}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--muted)]">Sold date</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {priv?.sold_on || 'Not entered'}
              </dd>
            </div>
            {saleCommission != null && (
              <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--primary)]/15 pt-2">
                <dt className="text-[var(--muted)]">Commission</dt>
                <dd className="font-bold text-[var(--primary)]">
                  {priv?.commission_type === 'percent'
                    ? `${priv.commission_value}% ≈ ${formatPrice(saleCommission, null)}`
                    : formatPrice(saleCommission, null)}
                </dd>
              </div>
            )}
          </dl>
        </Card>
      )}

      {/* Owner details (private) */}
      <Card padding="lg" className="bg-[#F5F2EC]">
        <div className="flex items-center gap-2 text-[var(--ink)]">
          <LockIcon className="h-5 w-5 text-[var(--muted)]" />
          <h3 className="text-[20px] font-bold">Owner details (private)</h3>
        </div>
        <p className="mt-1 text-[16px] font-medium text-[var(--muted)]">
          Only you can see this
        </p>

        {!priv ? (
          <p className="mt-4 text-[18px] text-[var(--muted)]">
            No owner details saved yet. Tap Edit to add them.
          </p>
        ) : (
          <div className="mt-4 space-y-4 text-[18px]">
            {priv.owner_name && (
              <div>
                <p className="text-[16px] font-medium text-[var(--muted)]">Owner name</p>
                <p className="font-bold text-[var(--ink)]">{priv.owner_name}</p>
              </div>
            )}

            {priv.owner_phone && (
              <div className="space-y-2">
                <p className="text-[16px] font-medium text-[var(--muted)]">Owner phone</p>
                <p className="font-bold text-[var(--ink)]">{priv.owner_phone}</p>
                <div className="flex flex-wrap gap-3">
                  {ownerCallHref && (
                    <a
                      href={ownerCallHref}
                      className={buttonClasses({ variant: 'primary' })}
                    >
                      <PhoneIcon className="h-5 w-5" />
                      <span>Call</span>
                    </a>
                  )}
                  {ownerWaHref && (
                    <a
                      href={ownerWaHref}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonClasses({ variant: 'whatsapp' })}
                    >
                      <WhatsAppIcon className="h-5 w-5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {priv.owner_alt_phone && (
              <div>
                <p className="text-[16px] font-medium text-[var(--muted)]">Alternate phone</p>
                <p className="font-semibold text-[var(--ink)]">{priv.owner_alt_phone}</p>
              </div>
            )}

            {priv.exact_address && (
              <div>
                <p className="text-[16px] font-medium text-[var(--muted)]">Exact address</p>
                <p className="whitespace-pre-line font-medium text-[var(--ink)]">
                  {priv.exact_address}
                </p>
              </div>
            )}

            {mapsOpenUrl && (
              <div>
                <a
                  href={mapsOpenUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses({ variant: 'outline' })}
                >
                  <ExternalLinkIcon className="h-5 w-5" />
                  <span>Open in Maps</span>
                </a>
              </div>
            )}

            {priv.expected_price != null && (
              <div>
                <p className="text-[16px] font-medium text-[var(--muted)]">Expected price</p>
                <p className="font-bold text-[var(--primary)]">
                  {formatPrice(priv.expected_price, null)}
                </p>
              </div>
            )}

            {priv.commission_value != null && (
              <div>
                <p className="text-[16px] font-medium text-[var(--muted)]">Commission</p>
                <p className="font-bold text-[var(--ink)]">
                  {priv.commission_type === 'percent'
                    ? expectedCommission != null
                      ? `${priv.commission_value}% ≈ ${formatPrice(expectedCommission, null)}`
                      : `${priv.commission_value}%`
                    : formatPrice(priv.commission_value, null)}
                </p>
              </div>
            )}

            {priv.notes && (
              <div>
                <p className="text-[16px] font-medium text-[var(--muted)]">Notes</p>
                <p className="whitespace-pre-line text-[var(--ink)]">{priv.notes}</p>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Sticky bottom actions */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-3 lg:left-64"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3">
          <Link
            to={`/admin/properties/${property.id}/edit`}
            className={buttonClasses({ variant: 'outline', size: 'xl', fullWidth: true })}
          >
            <EditIcon className="h-5 w-5" />
            <span>Edit</span>
          </Link>

          {isSold ? (
            <Button
              variant="primary"
              size="xl"
              fullWidth
              disabled={busy}
              onClick={() => setShowRevertConfirm(true)}
            >
              Back to in stock
            </Button>
          ) : (
            <Button
              variant="primary"
              size="xl"
              fullWidth
              disabled={busy}
              onClick={() => setShowSoldSheet(true)}
            >
              Mark sold
            </Button>
          )}
        </div>
      </div>

      <MarkSoldSheet
        open={showSoldSheet}
        code={property.code ?? ''}
        title={property.title}
        defaultPrice={property.price_max ?? property.price_min ?? null}
        loading={busy}
        onCancel={() => setShowSoldSheet(false)}
        onConfirm={handleConfirmSold}
      />

      <ConfirmDialog
        open={showRevertConfirm}
        title="Move back to in stock?"
        message="The sale details will be cleared."
        confirmLabel="Move to in stock"
        variant="primary"
        loading={busy}
        onCancel={() => setShowRevertConfirm(false)}
        onConfirm={handleConfirmRevert}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title={`Delete ${property.code} ${property.title}?`}
        message="Photos and owner details are removed too. This cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        loading={busy}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDelete}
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
