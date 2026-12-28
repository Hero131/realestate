import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { fetchAdminProperties, type AdminProperty } from '@/lib/adminProperties'
import { fetchBrokerDomains } from '@/lib/domains'
import { normalizePropertyCode } from '@/lib/propertyCode'
import type { Domain } from '@/types/database'
import {
  CopyIcon,
  ExternalLinkIcon,
  PlusIcon,
  SearchIcon,
} from '@/components/admin/AdminIcons'
import { WhatsAppIcon } from '@/components/customer/PropertyIcons'
import { Button, buttonClasses, Card, Input, Toast } from '@/components/ui'

export function DashboardPage() {
  const { broker } = useAuth()
  const navigate = useNavigate()
  const [properties, setProperties] = useState<AdminProperty[]>([])
  const [domains, setDomains] = useState<Domain[]>([])
  const [loading, setLoading] = useState(true)
  const [findInput, setFindInput] = useState('')
  const [findHint, setFindHint] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; variant: 'success' | 'error' } | null>(null)

  useEffect(() => {
    if (!broker?.id) return
    const brokerId = broker.id
    let active = true

    async function load() {
      setLoading(true)
      try {
        const [propRows, domainRows] = await Promise.all([
          fetchAdminProperties(brokerId),
          fetchBrokerDomains(brokerId),
        ])
        if (!active) return
        setProperties(propRows)
        setDomains(domainRows)
      } catch (err) {
        if (active) {
          setToast({
            message: err instanceof Error ? err.message : 'Could not load dashboard.',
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
  }, [broker])

  const counts = useMemo(() => {
    let inStock = 0
    let sold = 0
    let draft = 0

    for (const property of properties) {
      if (property.availability === 'sold') {
        sold += 1
      } else {
        inStock += 1
      }
      if (property.status === 'draft' || property.status === 'unpublished') {
        draft += 1
      }
    }

    return { inStock, sold, draft }
  }, [properties])

  const primaryDomain = useMemo(
    () => domains.find((d) => d.is_primary) ?? domains[0] ?? null,
    [domains],
  )

  const websiteUrl = broker
    ? primaryDomain
      ? `https://${primaryDomain.hostname}`
      : `${window.location.origin}/broker/${broker.slug}`
    : ''

  async function handleCopy() {
    if (!websiteUrl) return
    try {
      await navigator.clipboard.writeText(websiteUrl)
      setToast({ message: 'Website link copied', variant: 'success' })
    } catch {
      setToast({ message: 'Could not copy link. Please copy it manually.', variant: 'error' })
    }
  }

  function handleShareWhatsApp() {
    if (!websiteUrl || !broker) return
    const waUrl = new URL('https://wa.me/')
    waUrl.searchParams.set(
      'text',
      `Browse properties from ${broker.company_name}:\n${websiteUrl}`,
    )
    window.open(waUrl.toString(), '_blank', 'noopener,noreferrer')
  }

  function handleFindSubmit(event: FormEvent) {
    event.preventDefault()
    const raw = findInput.trim()
    if (!raw) return

    const normalized = normalizePropertyCode(raw)
    if (normalized) {
      const match = properties.find(
        (p) => p.code?.toUpperCase() === normalized,
      )
      if (match) {
        navigate(`/admin/properties/${match.id}`)
        return
      }
      setFindHint(`No property with code ${normalized}`)
      navigate(`/admin/find?q=${encodeURIComponent(raw)}`)
      return
    }

    navigate(`/admin/find?q=${encodeURIComponent(raw)}`)
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[26px] font-extrabold leading-tight text-[var(--ink)] sm:text-[30px]">
          Hello, {broker?.company_name ?? 'Broker'}
        </h2>
        <p className="mt-1.5 text-[18px] font-medium text-[var(--muted)]">
          {loading
            ? 'Loading summary…'
            : `${counts.inStock} in stock · ${counts.sold} sold · ${counts.draft} draft`}
        </p>
      </div>

      {/* Hero card: Your website */}
      <Card padding="lg" className="border-[var(--primary)]/20 bg-[var(--surface)]">
        <p className="text-[16px] font-semibold uppercase tracking-wide text-[var(--primary)]">
          Your website
        </p>
        <p className="mt-2 break-all text-[18px] font-bold text-[var(--ink)] sm:text-[20px]">
          {websiteUrl}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Button variant="primary" fullWidth onClick={handleCopy}>
            <CopyIcon className="h-5 w-5 shrink-0" />
            <span>Copy link</span>
          </Button>

          <Button variant="whatsapp" fullWidth onClick={handleShareWhatsApp}>
            <WhatsAppIcon className="h-5 w-5 shrink-0" />
            <span>Share on WhatsApp</span>
          </Button>

          <a
            href={websiteUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: 'outline', fullWidth: true })}
          >
            <ExternalLinkIcon className="h-5 w-5 shrink-0" />
            <span>View site</span>
          </a>
        </div>
      </Card>

      {/* Big Find by code input (56px) */}
      <Card padding="md">
        <form onSubmit={handleFindSubmit} className="space-y-3">
          <label
            htmlFor="home-find-code"
            className="block text-[18px] font-bold text-[var(--ink)]"
          >
            Find by code
          </label>
          <div className="flex gap-3">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                id="home-find-code"
                type="text"
                value={findInput}
                onChange={(event) => {
                  setFindInput(event.target.value)
                  if (findHint) setFindHint(null)
                }}
                placeholder="P001, 12, or area…"
                className="min-h-[56px] pl-12"
              />
            </div>
            <Button type="submit" variant="primary" size="xl">
              Go
            </Button>
          </div>
          {findHint && (
            <p className="text-[16px] font-medium text-[var(--danger)]">{findHint}</p>
          )}
        </form>
      </Card>

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          to="/admin/properties/new"
          className={buttonClasses({ variant: 'primary', size: 'xl', fullWidth: true })}
        >
          <PlusIcon className="h-5 w-5 shrink-0" />
          <span>Add property</span>
        </Link>
        <Link
          to="/admin/properties"
          className={buttonClasses({ variant: 'outline', size: 'xl', fullWidth: true })}
        >
          <span>View all properties</span>
        </Link>
      </div>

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
