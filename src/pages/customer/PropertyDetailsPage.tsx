import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom'
import type { CustomerOutletContext } from '@/components/customer/CustomerLayout'
import { EmiCalculator } from '@/components/customer/EmiCalculator'
import { ExternalLinkIcon } from '@/components/admin/AdminIcons'
import {
  AmenityIcon,
  AreaIcon,
  BackIcon,
  BedIcon,
  CarIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PhoneIcon,
  PinIcon,
  PlayIcon,
  ShareIcon,
} from '@/components/customer/PropertyIcons'
import {
  Button,
  buttonClasses,
  Chip,
  EmptyState,
  Skeleton,
  StatusBadge,
  Toast,
} from '@/components/ui'
import { useTenant } from '@/contexts/TenantContext'
import { buildCallLink, formatPrice, propertyShareUrl } from '@/lib/format'
import { parseGoogleMapsInput } from '@/lib/maps'
import {
  fetchPropertyDetails,
  isPinnedProperty,
  type PropertyDetails,
} from '@/lib/properties'
import { getPropertyTypeMeta, PropertyTypeIcon } from '@/lib/propertyTypes'
import {
  parseYouTubeId,
  youTubeEmbedUrl,
  youTubeMaxResThumbnailUrl,
  youTubeThumbnailUrl,
} from '@/lib/youtube'

export function PropertyDetailsPage() {
  const { id } = useParams()
  const { hash } = useLocation()
  const { basePath } = useTenant()
  const { broker, setLightboxOpen, setWhatsappMessage } =
    useOutletContext<CustomerOutletContext>()
  const catalogPath = basePath || '/'

  const [property, setProperty] = useState<PropertyDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false)
  const [videoLightboxOpen, setVideoLightboxOpen] = useState(false)
  const [thumbFallback, setThumbFallback] = useState(false)
  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error'
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const galleryRef = useRef<HTMLDivElement>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)

  const anyLightboxOpen = photoLightboxOpen || videoLightboxOpen

  const openPhotoLightbox = useCallback(
    (open: boolean) => {
      setPhotoLightboxOpen(open)
      setLightboxOpen(open || videoLightboxOpen)
    },
    [setLightboxOpen, videoLightboxOpen],
  )

  const openVideoLightbox = useCallback(
    (open: boolean) => {
      setVideoLightboxOpen(open)
      setLightboxOpen(open || photoLightboxOpen)
    },
    [setLightboxOpen, photoLightboxOpen],
  )

  useEffect(() => {
    return () => {
      setLightboxOpen(false)
      setWhatsappMessage(null)
    }
  }, [setLightboxOpen, setWhatsappMessage])

  useEffect(() => {
    if (!broker?.id || !id) return

    const brokerId = broker.id
    const propertyId = id
    let active = true

    async function load() {
      setLoading(true)
      setError(null)
      setThumbFallback(false)

      try {
        const data = await fetchPropertyDetails(brokerId, propertyId)
        if (!active) return

        if (!data) {
          setProperty(null)
          setError('Property not found.')
        } else {
          setProperty(data)
          setActiveIndex(0)
        }
      } catch (err) {
        if (!active) return
        setProperty(null)
        setError(
          err instanceof Error ? err.message : 'Could not load property.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [broker, id, reloadKey])

  useEffect(() => {
    if (!property) {
      setWhatsappMessage(null)
      return
    }
    const priceText = formatPrice(property.price_min, property.price_max)
    const shareUrl = propertyShareUrl(basePath, property.id)

    if (property.availability === 'sold') {
      setWhatsappMessage(
        `Property code: ${property.code} (sold). Do you have something similar? ${shareUrl}`,
      )
      return
    }

    setWhatsappMessage(
      `Property code: ${property.code}. I'm interested in ${property.title} (${priceText}) in ${property.location}. ${shareUrl}`,
    )
  }, [property, basePath, setWhatsappMessage])

  const videoId = parseYouTubeId(property?.video_url)
  const hasVideo = Boolean(videoId)
  const images = property?.property_images ?? []
  const totalSlides = (hasVideo ? 1 : 0) + images.length

  useEffect(() => {
    if (!anyLightboxOpen) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    if (photoLightboxOpen) {
      const photoIndex = hasVideo ? Math.max(0, activeIndex - 1) : activeIndex
      requestAnimationFrame(() => {
        const container = lightboxRef.current
        if (container) {
          container.scrollLeft = photoIndex * container.clientWidth
        }
      })
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPhotoLightboxOpen(false)
        setVideoLightboxOpen(false)
        setLightboxOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [anyLightboxOpen, photoLightboxOpen, hasVideo, activeIndex, setLightboxOpen])

  function handleGalleryScroll(container: HTMLDivElement) {
    if (container.clientWidth <= 0) return
    const nextIndex = Math.round(container.scrollLeft / container.clientWidth)
    if (nextIndex >= 0 && nextIndex < totalSlides) {
      setActiveIndex(nextIndex)
    }
  }

  function handlePhotoLightboxScroll(container: HTMLDivElement) {
    if (container.clientWidth <= 0) return
    const nextPhotoIdx = Math.round(container.scrollLeft / container.clientWidth)
    if (nextPhotoIdx >= 0 && nextPhotoIdx < images.length) {
      setActiveIndex(hasVideo ? nextPhotoIdx + 1 : nextPhotoIdx)
    }
  }

  async function handleCopyCode() {
    if (!property?.code) return
    try {
      await navigator.clipboard.writeText(property.code)
      setToast({ message: `Code ${property.code} copied`, variant: 'success' })
    } catch {
      setToast({ message: 'Could not copy code.', variant: 'error' })
    }
  }

  async function handleShare() {
    if (!property) return
    const priceText = formatPrice(property.price_min, property.price_max)
    const url = propertyShareUrl(basePath, property.id)
    const text = `Property code: ${property.code} — ${property.title} (${priceText}) in ${property.location}`

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: property.title, text, url })
        return
      } catch {
        // User cancelled or share failed; fall back to WhatsApp share
      }
    }

    const waShare = new URL('https://wa.me/')
    waShare.searchParams.set('text', `${text}\n${url}`)
    window.open(waShare.toString(), '_blank', 'noopener,noreferrer')
  }

  useEffect(() => {
    if (loading || !property || hash !== '#emi') return
    const timer = window.setTimeout(() => {
      document.getElementById('emi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => window.clearTimeout(timer)
  }, [loading, property, hash])

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-[52px] w-28 rounded-[14px]" />
          <Skeleton className="h-[52px] w-28 rounded-[14px]" />
        </div>
        <Skeleton className="aspect-[4/3] w-full rounded-[16px]" />
        <div className="space-y-3">
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      </div>
    )
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <Link
          to={catalogPath}
          className={buttonClasses({ variant: 'outline', size: 'lg' })}
        >
          <BackIcon className="h-5 w-5" />
          <span>Back</span>
        </Link>

        <EmptyState
          title={error === 'Property not found.' ? 'Property not found' : 'Could not load property'}
          message={error ?? 'This listing may have been removed.'}
          action={
            error && error !== 'Property not found.' ? (
              <Button variant="primary" onClick={() => setReloadKey((k) => k + 1)}>
                Retry
              </Button>
            ) : (
              <Link
                to={catalogPath}
                className={buttonClasses({ variant: 'primary', size: 'lg' })}
              >
                Back to listings
              </Link>
            )
          }
        />
      </div>
    )
  }

  const typeMeta = getPropertyTypeMeta(property.property_type)
  const isSold = property.availability === 'sold'
  const pinned = !isSold && isPinnedProperty(property)
  const callHref = buildCallLink(broker.phone)
  const activePhotoIndex = hasVideo ? Math.max(0, activeIndex - 1) : activeIndex
  const parsedMap = parseGoogleMapsInput(property.map_url)
  const emiPrice = property.price_min ?? property.price_max

  const keyFacts: { label: string; value: string; icon: 'bed' | 'size' | 'car' | 'type' }[] = []
  if (property.bedrooms != null && property.bedrooms > 0) {
    keyFacts.push({ label: 'Bedrooms', value: `${property.bedrooms} BHK`, icon: 'bed' })
  }
  if (property.size_label?.trim()) {
    keyFacts.push({ label: 'Size', value: property.size_label.trim(), icon: 'size' })
  }
  if (property.parking != null && property.parking > 0) {
    keyFacts.push({
      label: 'Parking',
      value: `${property.parking} ${property.parking === 1 ? 'space' : 'spaces'}`,
      icon: 'car',
    })
  }
  keyFacts.push({ label: 'Type', value: typeMeta.label, icon: 'type' })

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to={catalogPath}
          className={buttonClasses({ variant: 'outline', size: 'lg' })}
        >
          <BackIcon className="h-5 w-5" />
          <span>Back</span>
        </Link>

        <Button variant="outline" size="lg" onClick={handleShare}>
          <ShareIcon className="h-5 w-5" />
          <span>Share</span>
        </Button>
      </div>

      {/* Sold banner */}
      {isSold && (
        <div
          role="status"
          className="rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-[18px] font-semibold text-[#991B1B]"
        >
          This property has been sold. Ask us for something similar.
        </div>
      )}

      {/* Gallery (slide 1 = video tour if present) */}
      <div className="relative overflow-hidden rounded-[16px] bg-[#ECE8E1]">
        {totalSlides > 0 ? (
          <>
            <div
              ref={galleryRef}
              onScroll={(event) => handleGalleryScroll(event.currentTarget)}
              className="flex snap-x snap-mandatory overflow-x-auto"
            >
              {hasVideo && videoId && (
                <button
                  type="button"
                  onClick={() => openVideoLightbox(true)}
                  aria-label="Play property tour video"
                  className="relative aspect-[4/3] w-full shrink-0 snap-center overflow-hidden bg-black"
                >
                  <img
                    src={
                      thumbFallback
                        ? youTubeThumbnailUrl(videoId)
                        : youTubeMaxResThumbnailUrl(videoId)
                    }
                    alt={`${property.title} video tour`}
                    onLoad={(event) => {
                      // YouTube returns a 120x90 grey placeholder if maxresdefault is missing
                      if (!thumbFallback && event.currentTarget.naturalWidth <= 120) {
                        setThumbFallback(true)
                      }
                    }}
                    onError={() => {
                      if (!thumbFallback) setThumbFallback(true)
                    }}
                    className={`h-full w-full object-cover ${
                      thumbFallback ? 'scale-[1.34]' : ''
                    } ${isSold ? 'opacity-70 grayscale' : ''}`}
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#CC0000] text-white shadow-[0_6px_20px_rgba(0,0,0,0.4)] ring-4 ring-white/90">
                      <PlayIcon className="ml-1 h-9 w-9" />
                    </span>
                  </span>
                  <span className="absolute top-3 left-3 rounded-full bg-[#CC0000] px-3.5 py-1.5 text-[16px] font-bold leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
                    Property Tour
                  </span>
                </button>
              )}

              {images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => {
                    setActiveIndex(hasVideo ? index + 1 : index)
                    openPhotoLightbox(true)
                  }}
                  aria-label={`View photo ${index + 1} full screen`}
                  className="aspect-[4/3] w-full shrink-0 snap-center bg-[#ECE8E1]"
                >
                  <img
                    src={image.public_url}
                    alt={image.alt_text ?? `${property.title} photo ${index + 1}`}
                    loading={index === 0 && !hasVideo ? 'eager' : 'lazy'}
                    className={`h-full w-full object-cover ${
                      isSold ? 'opacity-60 grayscale' : ''
                    }`}
                  />
                </button>
              ))}
            </div>

            {isSold && (
              <span className="pointer-events-none absolute top-3 left-3 rounded-[8px] bg-[#991B1B] px-3 py-1 text-[16px] font-extrabold leading-none tracking-wide text-white shadow-[0_2px_8px_rgba(0,0,0,0.28)]">
                SOLD
              </span>
            )}

            <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-[#1A1A1A]/80 px-3 py-1 text-[16px] font-semibold leading-none text-white">
              {activeIndex + 1}/{totalSlides}
            </span>
          </>
        ) : (
          <div
            className={`flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 ${typeMeta.tintClass} ${
              isSold ? 'opacity-60 grayscale' : ''
            }`}
          >
            <PropertyTypeIcon type={property.property_type} className="h-12 w-12" />
            <span className="text-[18px] font-medium">No photo</span>
          </div>
        )}
      </div>

      {/* Primary info */}
      <section className="space-y-4">
        {/* Price (left) + Code pill (right) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className={`text-price-lg ${
              isSold ? 'text-[var(--muted)]' : 'text-[var(--primary)]'
            }`}
          >
            {formatPrice(property.price_min, property.price_max)}
          </p>
          <span className="inline-flex h-[36px] shrink-0 items-center rounded-[10px] border-2 border-[var(--primary)] bg-[var(--surface)] px-3 text-[16px] font-bold leading-none text-[var(--primary)]">
            {property.code}
          </span>
        </div>

        {/* Copy code button (52px) */}
        <Button variant="outline" size="lg" onClick={handleCopyCode}>
          <CopyIcon className="h-5 w-5" />
          <span>Copy code</span>
        </Button>

        {/* Full-width red video tour button */}
        {hasVideo && (
          <button
            type="button"
            onClick={() => openVideoLightbox(true)}
            className="pressable inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#CC0000] px-5 text-[18px] font-bold text-white shadow-[0_2px_8px_rgba(204,0,0,0.25)] hover:bg-[#A80000]"
          >
            <PlayIcon className="h-5 w-5 shrink-0" />
            <span>Watch full property tour</span>
          </button>
        )}

        <h1 className="text-[24px] font-extrabold leading-tight text-[var(--ink)] sm:text-[28px]">
          {property.title}
        </h1>

        <p className="flex items-start gap-2 text-[18px] text-[var(--muted)]">
          <PinIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{property.location}</span>
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Chip>
            <PropertyTypeIcon type={property.property_type} className="h-4 w-4 text-[var(--primary)]" />
            <span>{typeMeta.shortLabel}</span>
          </Chip>
          {pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary)] px-3 py-1.5 text-[16px] font-semibold leading-none text-white">
              <span aria-hidden="true">★</span>
              <span>Featured</span>
            </span>
          )}
          {isSold ? (
            <span className="inline-flex items-center rounded-full bg-[#991B1B] px-3 py-1.5 text-[16px] font-bold leading-none text-white">
              SOLD
            </span>
          ) : (
            <StatusBadge status={property.status} />
          )}
        </div>
      </section>

      {/* Key facts */}
      <section className="border-t border-[var(--border)] pt-6">
        <h2 className="text-[20px] font-bold text-[var(--ink)]">Key facts</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {keyFacts.map((fact) => (
            <div
              key={fact.label}
              className="flex items-start gap-3"
            >
              <span className="mt-0.5 text-[var(--primary)]">
                {fact.icon === 'bed' && <BedIcon className="h-5 w-5" />}
                {fact.icon === 'size' && <AreaIcon className="h-5 w-5" />}
                {fact.icon === 'car' && <CarIcon className="h-5 w-5" />}
                {fact.icon === 'type' && (
                  <PropertyTypeIcon type={property.property_type} className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[16px] font-medium leading-tight text-[var(--muted)]">
                  {fact.label}
                </p>
                <p className="mt-1 break-words text-[18px] font-bold leading-snug text-[var(--ink)]">
                  {fact.value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Highlights */}
      {property.bullet_facts.length > 0 && (
        <section className="border-t border-[var(--border)] pt-6">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">Highlights</h2>
          <ul className="mt-4 space-y-3 text-[18px] text-[var(--ink)]">
            {property.bullet_facts.map((fact) => (
              <li key={fact} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--published-bg)] text-[var(--published-ink)]">
                  <CheckIcon className="h-4 w-4" />
                </span>
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* EMI calculator (hidden for Price on request) */}
      {emiPrice != null && emiPrice > 0 && (
        <EmiCalculator propertyPrice={emiPrice} />
      )}

      {/* Nearby */}
      {property.nearby_amenities.length > 0 && (
        <section className="border-t border-[var(--border)] pt-6">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">Nearby</h2>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {property.nearby_amenities.map((amenity) => (
              <li
                key={amenity.id}
                className="flex items-center justify-between gap-3 py-3 text-[18px]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#F3EFE8] text-[var(--primary)]">
                    <AmenityIcon category={amenity.category} className="h-5 w-5" />
                  </span>
                  <span className="truncate font-medium text-[var(--ink)]">
                    {amenity.name}
                  </span>
                </div>
                <span className="shrink-0 text-[16px] font-semibold text-[var(--muted)]">
                  {amenity.travel_time}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Location (hidden when no map_url; still shown for sold properties) */}
      {parsedMap && (
        <section className="space-y-4 border-t border-[var(--border)] pt-6">
          <div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Location</h2>
            <p className="mt-1.5 flex items-start gap-2 text-[18px] text-[var(--muted)]">
              <PinIcon className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{property.location}</span>
            </p>
          </div>

          {parsedMap.embedUrl && (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-[var(--border)] bg-[#ECE8E1]">
              <iframe
                src={parsedMap.embedUrl}
                title={`Map showing ${property.title} in ${property.location}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          )}

          <a
            href={parsedMap.url}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: 'primary', size: 'xl', fullWidth: true })}
          >
            <ExternalLinkIcon className="h-5 w-5 shrink-0" />
            <span>Open in Google Maps</span>
          </a>
        </section>
      )}

      {/* Listed by */}
      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <div>
          <h2 className="text-[20px] font-bold text-[var(--ink)]">Listed by</h2>
          <p className="mt-2 text-[20px] font-extrabold text-[var(--primary)]">
            {broker.company_name}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {broker.phone && (
            callHref ? (
              <a
                href={callHref}
                className="pressable inline-flex min-h-[52px] items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[#F6F3EE] px-4 py-2.5 text-[18px] font-semibold text-[var(--primary)] hover:bg-[#ECE8E1]"
              >
                <PhoneIcon className="h-5 w-5 shrink-0" />
                <span>{broker.phone}</span>
              </a>
            ) : (
              <p className="text-[18px] text-[var(--muted)]">{broker.phone}</p>
            )
          )}

          {broker.youtube_url && (
            <a
              href={broker.youtube_url}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: 'outline', size: 'lg' })}
            >
              <PlayIcon className="h-5 w-5 shrink-0 text-[#CC0000]" />
              <span>Watch more tours on YouTube</span>
            </a>
          )}
        </div>
      </section>

      {/* Video tour lightbox player */}
      {videoLightboxOpen && videoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property tour video player"
          className="fixed inset-0 z-50 flex flex-col bg-black"
        >
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="truncate text-[18px] font-bold">
              {property.code} · Property Tour
            </span>
            <button
              type="button"
              onClick={() => openVideoLightbox(false)}
              aria-label="Close video player"
              className="pressable inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <CloseIcon className="h-7 w-7" />
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center px-2 pb-6 sm:px-6">
            <div className="aspect-video w-full max-w-4xl overflow-hidden rounded-[12px] bg-black">
              <iframe
                src={youTubeEmbedUrl(videoId)}
                title={`${property.title} video tour`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}

      {/* Full-screen photo lightbox */}
      {photoLightboxOpen && images.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property photos"
          className="fixed inset-0 z-50 flex flex-col bg-black"
        >
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="rounded-full bg-white/15 px-3 py-1.5 text-[16px] font-semibold">
              {activePhotoIndex + 1}/{images.length}
            </span>
            <button
              type="button"
              onClick={() => openPhotoLightbox(false)}
              aria-label="Close full-screen photos"
              className="pressable inline-flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <CloseIcon className="h-7 w-7" />
            </button>
          </div>

          <div
            ref={lightboxRef}
            onScroll={(event) => handlePhotoLightboxScroll(event.currentTarget)}
            className="flex flex-1 snap-x snap-mandatory items-center overflow-x-auto"
          >
            {images.map((image, index) => (
              <div
                key={image.id}
                className="flex h-full w-full shrink-0 snap-center items-center justify-center p-2"
              >
                <img
                  src={image.public_url}
                  alt={image.alt_text ?? `${property.title} photo ${index + 1}`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ))}
          </div>
        </div>
      )}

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
