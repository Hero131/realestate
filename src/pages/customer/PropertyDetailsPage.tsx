import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom'
import type { CustomerOutletContext } from '@/components/customer/CustomerLayout'
import { EmiCalculator } from '@/components/customer/EmiCalculator'
import { ExternalLinkIcon } from '@/components/admin/AdminIcons'
import {
  AmenityIcon,
  BackIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PhoneIcon,
  PinIcon,
  PlayIcon,
  ShareIcon,
} from '@/components/customer/PropertyIcons'
import {
  BottomSheet,
  Button,
  buttonClasses,
  Card,
  EmptyState,
  Skeleton,
  Toast,
} from '@/components/ui'
import { useTenant } from '@/contexts/TenantContext'
import {
  calcDefaultMonthlyEmi,
  DEFAULT_DOWN_PAYMENT_PCT,
  DEFAULT_RATE,
  DEFAULT_YEARS,
} from '@/lib/emi'
import { buildCallLink, formatPrice, propertyShareUrl } from '@/lib/format'
import { parseGoogleMapsInput } from '@/lib/maps'
import {
  fetchPropertyDetails,
  fetchPublishedPropertiesCached,
  getPrimaryImage,
  getSimilarProperties,
  type CatalogProperty,
  type PropertyDetails,
} from '@/lib/properties'
import { getPropertyTypeMeta, PropertyTypeIcon } from '@/lib/propertyTypes'
import {
  parseYouTubeId,
  youTubeEmbedUrl,
  youTubeMaxResThumbnailUrl,
  youTubeThumbnailUrl,
} from '@/lib/youtube'

type ActiveSheet = 'highlights' | 'nearby' | 'emi' | null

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
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null)
  const [thumbFallback, setThumbFallback] = useState(false)
  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error'
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Similar properties state
  const [brokerProperties, setBrokerProperties] = useState<CatalogProperty[] | null>(null)
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similarError, setSimilarError] = useState<string | null>(null)
  const [similarExpanded, setSimilarExpanded] = useState(false)
  const [similarRetryKey, setSimilarRetryKey] = useState(0)

  const galleryRef = useRef<HTMLDivElement>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)
  const emiTileRef = useRef<HTMLButtonElement>(null)
  const similarSectionRef = useRef<HTMLElement>(null)
  const hashHandledRef = useRef<string | null>(null)

  const anyOverlayOpen =
    photoLightboxOpen || videoLightboxOpen || activeSheet !== null

  useEffect(() => {
    setLightboxOpen(anyOverlayOpen)
  }, [anyOverlayOpen, setLightboxOpen])

  useEffect(() => {
    return () => {
      setLightboxOpen(false)
      setWhatsappMessage(null)
    }
  }, [setLightboxOpen, setWhatsappMessage])

  const closeSheet = useCallback(() => {
    setActiveSheet(null)
  }, [])

  // Load property details
  useEffect(() => {
    if (!broker?.id || !id) return

    const brokerId = broker.id
    const propertyId = id
    let active = true

    async function load() {
      setLoading(true)
      setError(null)
      setThumbFallback(false)
      setActiveSheet(null)
      setSimilarExpanded(false)
      hashHandledRef.current = null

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

  // Prefetch broker's published properties (cached in module memory)
  useEffect(() => {
    if (!broker?.id) return
    const brokerId = broker.id
    let active = true

    setSimilarLoading(true)
    setSimilarError(null)

    fetchPublishedPropertiesCached(brokerId)
      .then((rows) => {
        if (active) setBrokerProperties(rows)
      })
      .catch((err) => {
        if (active) {
          setSimilarError(
            err instanceof Error ? err.message : 'Could not load more properties.',
          )
        }
      })
      .finally(() => {
        if (active) setSimilarLoading(false)
      })

    return () => {
      active = false
    }
  }, [broker?.id, similarRetryKey])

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
  const emiPrice = property ? (property.price_min ?? property.price_max) : null
  const showEmiTile = Boolean(
    property &&
      property.availability !== 'sold' &&
      emiPrice != null &&
      emiPrice > 0,
  )

  useEffect(() => {
    if (!photoLightboxOpen && !videoLightboxOpen) return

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
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [photoLightboxOpen, videoLightboxOpen, hasVideo, activeIndex])

  // #emi hash: scroll to EMI tile and open its sheet automatically
  useEffect(() => {
    if (loading || !property || hash !== '#emi' || !showEmiTile) return
    const key = `${property.id}#emi`
    if (hashHandledRef.current === key) return
    hashHandledRef.current = key

    const timer = window.setTimeout(() => {
      emiTileRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setActiveSheet('emi')
    }, 80)

    return () => window.clearTimeout(timer)
  }, [loading, property, hash, showEmiTile])

  const similarProperties = useMemo(() => {
    if (!property || !brokerProperties) return []
    return getSimilarProperties(property, brokerProperties, 6)
  }, [property, brokerProperties])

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

  function handleToggleSimilar() {
    setSimilarExpanded((prev) => {
      const next = !prev
      if (next) {
        requestAnimationFrame(() => {
          similarSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        })
      }
      return next
    })
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-[52px] w-28 rounded-[14px]" />
          <Skeleton className="h-[52px] w-28 rounded-[14px]" />
        </div>
        <Skeleton className="aspect-[4/3] w-full rounded-[16px]" />
        <Card className="space-y-3">
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-[140px] w-full rounded-[16px]" />
          <Skeleton className="h-[140px] w-full rounded-[16px]" />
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
  const callHref = buildCallLink(broker.phone)
  const activePhotoIndex = hasVideo ? Math.max(0, activeIndex - 1) : activeIndex
  const parsedMap = parseGoogleMapsInput(property.map_url)

  // Key facts rows (max 4, skip empty rows)
  const keyFactRows: { label: string; value: string }[] = []
  const sizeParts: string[] = []
  if (property.bedrooms != null && property.bedrooms > 0) {
    sizeParts.push(`${property.bedrooms} BHK`)
  }
  const sizeText = property.size_label?.trim()
  if (sizeParts.length > 0 && sizeText) {
    keyFactRows.push({ label: 'Size', value: `${sizeParts[0]} (${sizeText})` })
  } else if (sizeParts.length > 0) {
    keyFactRows.push({ label: 'Size', value: sizeParts[0] })
  } else if (sizeText) {
    keyFactRows.push({ label: 'Size', value: sizeText })
  }
  keyFactRows.push({ label: 'Type', value: typeMeta.label })
  if (property.parking != null) {
    keyFactRows.push({ label: 'Parking', value: property.parking > 0 ? 'Yes' : 'No' })
  }
  const visibleKeyFacts = keyFactRows.slice(0, 4)

  const highlights = property.bullet_facts.filter((f) => f.trim().length > 0)
  const showHighlightsTile = highlights.length > 0
  const extraHighlightsCount = Math.max(0, highlights.length - 4)

  const amenities = property.nearby_amenities
  const showNearbyTile = amenities.length > 0
  const extraAmenitiesCount = Math.max(0, amenities.length - 3)

  const showRowB = showNearbyTile || showEmiTile
  const showActionCol = Boolean(property.code || parsedMap)
  const showSeeMoreButton =
    similarLoading || Boolean(similarError) || similarProperties.length > 0

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Top bar: Back & Share (untouched) */}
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

      {/* Sold banner (untouched) */}
      {isSold && (
        <div
          role="status"
          className="rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-[18px] font-semibold text-[#991B1B]"
        >
          This property has been sold. Ask us for something similar.
        </div>
      )}

      {/* Gallery (untouched, slide 1 = video tour if present) */}
      <Card padding="none" className="relative overflow-hidden">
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
                  onClick={() => setVideoLightboxOpen(true)}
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
                    setPhotoLightboxOpen(true)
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
      </Card>

      {/* 1. Full-width red video tour button (if video_url) */}
      {hasVideo && (
        <button
          type="button"
          onClick={() => setVideoLightboxOpen(true)}
          className="pressable inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#CC0000] px-5 text-[18px] font-bold text-white shadow-[0_2px_8px_rgba(204,0,0,0.25)] hover:bg-[#A80000]"
        >
          <PlayIcon className="h-5 w-5 shrink-0" />
          <span>Watch full property tour</span>
        </button>
      )}

      {/* 2. TOP INFO CARD (two columns on >360px, drops under on <=360px) */}
      <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
        <div className="flex flex-col gap-3 min-[361px]:flex-row min-[361px]:items-start min-[361px]:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <p
              className={`text-price ${
                isSold ? 'text-[var(--muted)]' : 'text-[var(--primary)]'
              }`}
            >
              {formatPrice(property.price_min, property.price_max)}
            </p>
            <h1 className="text-title text-[var(--ink)]">{property.title}</h1>
            <p className="text-meta flex items-start gap-1.5 text-[var(--muted)]">
              <PinIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{property.location}</span>
            </p>
          </div>

          {showActionCol && (
            <div className="flex shrink-0 flex-row gap-2 min-[361px]:w-[126px] min-[361px]:flex-col">
              {property.code && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label={`Copy property code ${property.code}`}
                  className="pressable inline-flex h-[48px] flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--primary)] bg-[var(--surface)] px-2.5 text-[16px] font-bold leading-none text-[var(--primary)] hover:bg-[#EFF4FA] min-[361px]:w-full min-[361px]:flex-none"
                >
                  <span className="whitespace-nowrap">Code {property.code}</span>
                  <CopyIcon className="h-4 w-4 shrink-0" />
                </button>
              )}

              {parsedMap && (
                <a
                  href={parsedMap.url}
                  target="_blank"
                  rel="noreferrer"
                  className="pressable inline-flex h-[48px] flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border)] bg-[#FAF8F5] px-2.5 text-[16px] font-bold leading-none text-[var(--ink)] hover:bg-[#F3EFE8] min-[361px]:w-full min-[361px]:flex-none"
                >
                  <PinIcon className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                  <span>Location</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. TILE ROW A: Key facts + Highlights */}
      <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
        <div
          className={`flex min-h-[140px] flex-col rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)] ${
            !showHighlightsTile ? 'min-[340px]:col-span-2' : ''
          }`}
        >
          <h2 className="text-[18px] font-bold leading-snug text-[var(--ink)]">
            Key facts
          </h2>
          <div className="mt-3 space-y-2">
            {visibleKeyFacts.map((fact) => (
              <div
                key={fact.label}
                className="rounded-[12px] border border-[var(--border)] bg-[#FAF8F5] px-3 py-2"
              >
                <p className="text-[16px] font-medium leading-tight text-[var(--muted)]">
                  {fact.label}
                </p>
                <p className="mt-0.5 break-words text-[18px] font-bold leading-snug text-[var(--ink)]">
                  {fact.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {showHighlightsTile && (
          <div className="flex min-h-[140px] flex-col rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)]">
            <h2 className="text-[18px] font-bold leading-snug text-[var(--ink)]">
              Highlights
            </h2>
            <ul className="mt-3 space-y-2 text-[16px] leading-snug text-[var(--ink)]">
              {highlights.slice(0, 4).map((fact) => (
                <li key={fact} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--published-ink)]" />
                  <span className="break-words">{fact}</span>
                </li>
              ))}
            </ul>
            {extraHighlightsCount > 0 && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setActiveSheet('highlights')}
                className="pressable mt-auto pt-3 text-left text-[16px] font-bold text-[var(--primary)] hover:underline"
              >
                +{extraHighlightsCount} more
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4. TILE ROW B: Nearby + EMI */}
      {showRowB && (
        <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
          {showNearbyTile && (
            <div
              className={`flex min-h-[140px] flex-col rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)] ${
                !showEmiTile ? 'min-[340px]:col-span-2' : ''
              }`}
            >
              <h2 className="text-[18px] font-bold leading-snug text-[var(--ink)]">
                Nearby
              </h2>
              <ul className="mt-3 space-y-2 text-[16px] leading-snug text-[var(--ink)]">
                {amenities.slice(0, 3).map((amenity) => (
                  <li
                    key={amenity.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <span className="flex min-w-0 items-start gap-1.5">
                      <AmenityIcon
                        category={amenity.category}
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                      />
                      <span className="break-words">{amenity.name}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-[var(--muted)]">
                      {amenity.travel_time}
                    </span>
                  </li>
                ))}
              </ul>
              {extraAmenitiesCount > 0 && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setActiveSheet('nearby')}
                  className="pressable mt-auto pt-3 text-left text-[16px] font-bold text-[var(--primary)] hover:underline"
                >
                  View all
                </button>
              )}
            </div>
          )}

          {showEmiTile && emiPrice != null && (
            <button
              ref={emiTileRef}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setActiveSheet('emi')}
              className={`pressable flex min-h-[140px] flex-col justify-between rounded-[16px] border border-[var(--primary)]/25 bg-[#EFF4FA] p-4 text-left shadow-[var(--shadow-soft)] hover:bg-[#E5EEF8] ${
                !showNearbyTile ? 'min-[340px]:col-span-2' : ''
              }`}
            >
              <span className="text-[18px] font-bold leading-snug text-[var(--ink)]">
                EMI calculator
              </span>
              <div className="mt-3">
                <p className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--primary)]">
                  ≈ {formatPrice(calcDefaultMonthlyEmi(emiPrice), null)}/mo
                </p>
                <p className="mt-1.5 text-[16px] font-medium leading-snug text-[var(--muted)]">
                  {DEFAULT_DOWN_PAYMENT_PCT}% down · {DEFAULT_RATE}% · {DEFAULT_YEARS} yrs
                </p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* 5. See more properties / Similar properties */}
      {showSeeMoreButton && (
        <section ref={similarSectionRef} className="space-y-4">
          <button
            type="button"
            onClick={handleToggleSimilar}
            aria-expanded={similarExpanded}
            className="pressable inline-flex min-h-[56px] w-full items-center justify-center rounded-[14px] border-2 border-[var(--primary)] bg-[var(--surface)] px-5 text-[18px] font-bold text-[var(--primary)] hover:bg-[#EFF4FA]"
          >
            {similarExpanded ? 'Show less' : 'See more properties'}
          </button>

          {similarExpanded && (
            <div className="space-y-3">
              <h2 className="text-[20px] font-bold text-[var(--ink)]">
                Similar properties
              </h2>

              {similarLoading && (
                <div className="space-y-3">
                  {[0, 1, 2].map((idx) => (
                    <Skeleton key={idx} className="h-[112px] w-full rounded-[16px]" />
                  ))}
                </div>
              )}

              {!similarLoading && similarError && (
                <EmptyState
                  title="Could not load properties"
                  message={similarError}
                  action={
                    <Button
                      variant="primary"
                      onClick={() => setSimilarRetryKey((k) => k + 1)}
                    >
                      Retry
                    </Button>
                  }
                />
              )}

              {!similarLoading && !similarError && similarProperties.length > 0 && (
                <ul className="space-y-3">
                  {similarProperties.map((item) => {
                    const thumb = getPrimaryImage(item.property_images)
                    const itemMeta = getPropertyTypeMeta(item.property_type)
                    return (
                      <li key={item.id}>
                        <Link
                          to={`${basePath}/properties/${item.id}`}
                          onClick={() => window.scrollTo({ top: 0, behavior: 'auto' })}
                          className="pressable flex items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-[var(--shadow-soft)] hover:border-[var(--primary)]/40"
                        >
                          <div className="h-[96px] w-[96px] shrink-0 overflow-hidden rounded-[12px] bg-[#ECE8E1]">
                            {thumb ? (
                              <img
                                src={thumb.public_url}
                                alt={thumb.alt_text ?? item.title}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div
                                className={`flex h-full w-full items-center justify-center ${itemMeta.tintClass}`}
                              >
                                <PropertyTypeIcon
                                  type={item.property_type}
                                  className="h-7 w-7"
                                />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1 pr-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[20px] font-extrabold leading-tight text-[var(--primary)]">
                                {formatPrice(item.price_min, item.price_max)}
                              </p>
                              {item.code && (
                                <span className="shrink-0 rounded-[8px] border border-[var(--primary)] px-2 py-0.5 text-[16px] font-bold leading-none text-[var(--primary)]">
                                  {item.code}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[18px] font-bold leading-snug text-[var(--ink)]">
                              {item.title}
                            </p>
                            <p className="flex items-center gap-1 truncate text-[16px] font-medium text-[var(--muted)]">
                              <PinIcon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{item.location}</span>
                            </p>
                          </div>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}

              <Link
                to={catalogPath}
                onClick={() => window.scrollTo({ top: 0, behavior: 'auto' })}
                className={buttonClasses({ variant: 'outline', size: 'lg', fullWidth: true })}
              >
                View all properties
              </Link>
            </div>
          )}
        </section>
      )}

      {/* 6. Embedded Location map section (when embedUrl exists) */}
      {parsedMap?.embedUrl && (
        <Card padding="lg" className="space-y-4">
          <div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Location</h2>
            <p className="mt-1.5 flex items-start gap-2 text-[18px] text-[var(--muted)]">
              <PinIcon className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{property.location}</span>
            </p>
          </div>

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

          <a
            href={parsedMap.url}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: 'primary', size: 'xl', fullWidth: true })}
          >
            <ExternalLinkIcon className="h-5 w-5 shrink-0" />
            <span>Open in Google Maps</span>
          </a>
        </Card>
      )}

      {/* Listed by */}
      <Card padding="lg" className="space-y-4">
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
      </Card>

      {/* Bottom Sheets */}
      <BottomSheet
        open={activeSheet === 'highlights'}
        title="Highlights"
        onClose={closeSheet}
      >
        <ul className="space-y-3 text-[18px] text-[var(--ink)]">
          {highlights.map((fact) => (
            <li key={fact} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--published-bg)] text-[var(--published-ink)]">
                <CheckIcon className="h-4 w-4" />
              </span>
              <span className="break-words">{fact}</span>
            </li>
          ))}
        </ul>
      </BottomSheet>

      <BottomSheet
        open={activeSheet === 'nearby'}
        title="Nearby"
        onClose={closeSheet}
      >
        <ul className="divide-y divide-[var(--border)]">
          {amenities.map((amenity) => (
            <li
              key={amenity.id}
              className="flex items-center justify-between gap-3 py-3 text-[18px]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#F3EFE8] text-[var(--primary)]">
                  <AmenityIcon category={amenity.category} className="h-5 w-5" />
                </span>
                <span className="break-words font-medium text-[var(--ink)]">
                  {amenity.name}
                </span>
              </div>
              <span className="shrink-0 text-[16px] font-semibold text-[var(--muted)]">
                {amenity.travel_time}
              </span>
            </li>
          ))}
        </ul>
      </BottomSheet>

      <BottomSheet
        open={activeSheet === 'emi' && showEmiTile && emiPrice != null}
        title="EMI calculator"
        onClose={closeSheet}
      >
        {emiPrice != null && emiPrice > 0 && (
          <EmiCalculator propertyPrice={emiPrice} />
        )}
      </BottomSheet>

      {/* Video tour lightbox player (untouched) */}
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
              onClick={() => setVideoLightboxOpen(false)}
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

      {/* Full-screen photo lightbox (untouched) */}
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
              onClick={() => setPhotoLightboxOpen(false)}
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
