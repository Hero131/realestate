import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { fetchAdminProperties, type AdminProperty } from '@/lib/adminProperties'
import { formatPrice } from '@/lib/format'
import { normalizePropertyCode } from '@/lib/propertyCode'
import { getPrimaryImage } from '@/lib/properties'
import { SearchIcon } from '@/components/admin/AdminIcons'
import { Button, Card, EmptyState, Input, StatusBadge } from '@/components/ui'

export function FindPage() {
  const { broker } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialQ = searchParams.get('q') ?? ''

  const inputRef = useRef<HTMLInputElement>(null)
  const [properties, setProperties] = useState<AdminProperty[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState(initialQ)
  const [notFoundCode, setNotFoundCode] = useState<string | null>(() =>
    normalizePropertyCode(initialQ),
  )

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!broker?.id) return
    const brokerId = broker.id
    let active = true

    async function load() {
      setLoading(true)
      try {
        const data = await fetchAdminProperties(brokerId)
        if (!active) return
        setProperties(data)

        if (initialQ) {
          const code = normalizePropertyCode(initialQ)
          if (code) {
            const match = data.find((p) => p.code?.toUpperCase() === code)
            if (match) {
              navigate(`/admin/properties/${match.id}`, { replace: true })
              return
            }
            setNotFoundCode(code)
          }
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [broker, initialQ, navigate])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const raw = query.trim()
    if (!raw) return

    const code = normalizePropertyCode(raw)
    if (code) {
      const match = properties.find((p) => p.code?.toUpperCase() === code)
      if (match) {
        navigate(`/admin/properties/${match.id}`)
        return
      }
      setNotFoundCode(code)
      return
    }

    setNotFoundCode(null)
  }

  const textMatches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return properties
    const normalizedCode = normalizePropertyCode(q)

    return properties.filter((p) => {
      if (normalizedCode && p.code?.toUpperCase().includes(normalizedCode)) {
        return true
      }
      return (
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        (p.code?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [properties, query])

  return (
    <div className="space-y-5">
      <h2 className="text-[26px] font-extrabold text-[var(--ink)]">Find property</h2>

      <Card padding="md">
        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="find-code-input" className="block text-[18px] font-bold text-[var(--ink)]">
            Code, title, or area
          </label>
          <div className="flex gap-3">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                ref={inputRef}
                id="find-code-input"
                type="text"
                autoFocus
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  if (notFoundCode) setNotFoundCode(null)
                }}
                placeholder="P012, p12, 12, or area…"
                className="min-h-[56px] pl-12"
              />
            </div>
            <Button type="submit" variant="primary" size="xl">
              Find
            </Button>
          </div>
          <p className="text-[16px] text-[var(--muted)]">
            Type a number like &ldquo;12&rdquo; or &ldquo;P012&rdquo; and press Enter.
          </p>
        </form>
      </Card>

      {notFoundCode && (
        <p
          role="status"
          className="rounded-[14px] border border-[#F5C2C0] bg-[var(--danger-bg)] px-4 py-3 text-[18px] font-semibold text-[var(--danger)]"
        >
          No property with code {notFoundCode}
        </p>
      )}

      {!loading && textMatches.length === 0 && (
        <EmptyState
          title="No matching properties"
          message="Try a different code, title, or area."
        />
      )}

      {!loading && textMatches.length > 0 && (
        <ul className="space-y-3">
          {textMatches.map((property) => {
            const cover = getPrimaryImage(property.property_images)
            return (
              <li key={property.id}>
                <Link
                  to={`/admin/properties/${property.id}`}
                  className="pressable block rounded-[16px]"
                >
                  <Card padding="md" className="flex items-center gap-3">
                    <div className="h-[64px] w-[64px] shrink-0 overflow-hidden rounded-[12px] bg-[#ECE8E1]">
                      {cover ? (
                        <img
                          src={cover.public_url}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[16px] font-bold text-[var(--muted)]">
                          {property.code}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {property.code ? (
                          <span className="rounded-[8px] bg-[#EFF4FA] px-2 py-0.5 text-[16px] font-bold text-[var(--primary)]">
                            {property.code}
                          </span>
                        ) : (
                          <span className="rounded-[8px] border border-[var(--border)] bg-[#F5F2EC] px-2 py-0.5 text-[16px] font-semibold text-[var(--muted)]">
                            Draft - code assigned on publish
                          </span>
                        )}
                        <StatusBadge status={property.status} />
                      </div>
                      <p className="mt-1 truncate text-[18px] font-bold text-[var(--ink)]">
                        {property.title}
                      </p>
                      <p className="truncate text-[16px] text-[var(--muted)]">
                        {property.location} · {formatPrice(property.price_min, property.price_max)}
                      </p>
                    </div>
                  </Card>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
