import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useTenant } from '@/contexts/TenantContext'
import type { TenantBroker } from '@/lib/tenant'
import { buildCallLink, buildWhatsAppLink } from '@/lib/format'
import { PhoneIcon, PlayIcon, WhatsAppIcon } from '@/components/customer/PropertyIcons'
import { buttonClasses, EmptyState } from '@/components/ui'

export const DEFAULT_CATALOG_WHATSAPP_MESSAGE =
  "Hi, I saw your properties on your website. I'd like to know more."

export type CustomerOutletContext = {
  broker: TenantBroker
  setPropertyCount: (count: number | null) => void
  setLightboxOpen: (open: boolean) => void
  setWhatsappMessage: (message: string | null) => void
}

export function CustomerLayout() {
  const { broker, isSlugRoute, loading, error, devHint } = useTenant()
  const [propertyCount, setPropertyCount] = useState<number | null>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [whatsappMessage, setWhatsappMessage] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        <header className="border-b border-[var(--border)] bg-[var(--surface)]">
          <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
            <div className="skeleton-shimmer h-7 w-48 rounded-[10px]" />
            <div className="skeleton-shimmer mt-2 h-5 w-36 rounded-[10px]" />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="grid gap-4 md:grid-cols-2 min-[1100px]:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-soft)]"
              >
                <div className="skeleton-shimmer aspect-[4/3] w-full" />
                <div className="space-y-3 p-4">
                  <div className="skeleton-shimmer h-8 w-36 rounded-[10px]" />
                  <div className="skeleton-shimmer h-6 w-3/4 rounded-[10px]" />
                  <div className="skeleton-shimmer h-5 w-1/2 rounded-[10px]" />
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    )
  }

  if (error || !broker) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
        <EmptyState
          className="w-full max-w-md"
          title={isSlugRoute ? 'Page not found' : 'Site not ready'}
          message={
            isSlugRoute
              ? 'This broker page could not be found.'
              : error ?? 'No broker found for this domain.'
          }
          action={
            !isSlugRoute && devHint ? (
              <p className="text-[16px] text-[var(--muted)]">{devHint}</p>
            ) : undefined
          }
        />
      </div>
    )
  }

  const callHref = buildCallLink(broker.phone)
  const waHref = buildWhatsAppLink(
    broker.whatsapp,
    whatsappMessage ?? DEFAULT_CATALOG_WHATSAPP_MESSAGE,
  )

  const countLabel =
    propertyCount === null
      ? 'Property listings'
      : `${propertyCount} ${propertyCount === 1 ? 'property' : 'properties'} available`

  const outletContext: CustomerOutletContext = {
    broker,
    setPropertyCount,
    setLightboxOpen,
    setWhatsappMessage,
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-[120px]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.015em] text-[var(--primary)] sm:text-[26px]">
            {broker.company_name}
          </h1>
          <p className="mt-1 text-[16px] font-medium text-[var(--muted)]">
            {countLabel}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Outlet context={outletContext} />
      </main>

      <footer className="mx-auto max-w-6xl space-y-4 px-4 pt-6 text-center sm:px-6">
        {broker.youtube_url && (
          <div>
            <a
              href={broker.youtube_url}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: 'outline', size: 'lg' })}
            >
              <PlayIcon className="h-5 w-5 shrink-0 text-[#CC0000]" />
              <span>Watch more tours on YouTube</span>
            </a>
          </div>
        )}
        <p className="text-[16px] font-medium text-[var(--muted)]">
          Listing by {broker.company_name}
        </p>
      </footer>

      {!lightboxOpen && (callHref || waHref) && (
        <div
          className="pointer-events-none fixed inset-x-0 z-40"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            {callHref ? (
              <a
                href={callHref}
                className="pressable pointer-events-auto inline-flex min-h-[56px] min-w-[132px] items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 text-[18px] font-semibold text-white shadow-[0_6px_16px_rgba(0,0,0,0.22)] hover:bg-[var(--primary-hover)]"
              >
                <PhoneIcon className="h-5 w-5 shrink-0" />
                <span>Call</span>
              </a>
            ) : (
              <span />
            )}

            {waHref ? (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="pressable pointer-events-auto inline-flex min-h-[56px] min-w-[132px] items-center justify-center gap-2 rounded-full bg-[var(--whatsapp)] px-5 text-[18px] font-semibold text-white shadow-[0_6px_16px_rgba(0,0,0,0.22)] hover:bg-[var(--whatsapp-hover)]"
              >
                <WhatsAppIcon className="h-5 w-5 shrink-0" />
                <span>WhatsApp</span>
              </a>
            ) : (
              <span />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
