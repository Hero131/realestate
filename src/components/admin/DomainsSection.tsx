import { FormEvent, useEffect, useState } from 'react'
import {
  addBrokerDomain,
  deleteBrokerDomain,
  fetchBrokerDomains,
  setPrimaryBrokerDomain,
} from '@/lib/domains'
import { isValidHostname, normalizeHostname } from '@/lib/hostname'
import type { Domain } from '@/types/database'

type DomainsSectionProps = {
  brokerId: string
  brokerSlug: string
}

export function DomainsSection({ brokerId, brokerSlug }: DomainsSectionProps) {
  const [domains, setDomains] = useState<Domain[]>([])
  const [hostname, setHostname] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const defaultUrl = `${window.location.origin}/broker/${brokerSlug}`

  async function handleCopyDefaultUrl() {
    try {
      await navigator.clipboard.writeText(defaultUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy URL. Please copy it manually.')
    }
  }

  async function loadDomains() {
    setLoading(true)
    setError(null)

    try {
      const data = await fetchBrokerDomains(brokerId)
      setDomains(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load domains.')
      setDomains([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDomains()
  }, [brokerId])

  async function handleAddDomain(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    setError(null)

    const normalized = normalizeHostname(hostname)
    if (!isValidHostname(normalized)) {
      setError('Enter a valid domain like sharma.com')
      return
    }

    setSubmitting(true)

    try {
      await addBrokerDomain(brokerId, normalized)
      setHostname('')
      setMessage(`Added ${normalized}. Point this domain to your app in Cloudflare.`)
      await loadDomains()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add domain.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSetPrimary(domain: Domain) {
    setMessage(null)
    setError(null)

    try {
      await setPrimaryBrokerDomain(brokerId, domain.id)
      setMessage(`${domain.hostname} is now the primary domain.`)
      await loadDomains()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update primary domain.')
    }
  }

  async function handleDelete(domain: Domain) {
    if (!window.confirm(`Remove ${domain.hostname}?`)) return

    setMessage(null)
    setError(null)

    try {
      await deleteBrokerDomain(domain.id)
      setMessage(`Removed ${domain.hostname}.`)
      await loadDomains()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove domain.')
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
      <h2 className="text-2xl font-semibold text-stone-900">Your URL &amp; domains</h2>
      <p className="mt-2 text-lg text-stone-600">
        Share your default property catalog link, or optionally connect a custom domain.
      </p>

      <div className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-lg font-semibold text-stone-900">Default URL</span>
          {!loading && domains.length === 0 && (
            <span className="rounded-full bg-stone-200 px-3 py-1 text-sm font-medium text-stone-800">
              Primary
            </span>
          )}
        </div>
        <p className="mt-2 break-all text-lg text-stone-800">{defaultUrl}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleCopyDefaultUrl}
            className="rounded-xl bg-stone-900 px-5 py-3 text-lg font-semibold text-white hover:bg-stone-800"
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
          <a
            href={defaultUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-stone-300 bg-white px-5 py-3 text-lg font-medium text-stone-800 hover:bg-stone-100"
          >
            Open
          </a>
        </div>
      </div>

      <form className="mt-6 space-y-4 border-t border-stone-200 pt-6" onSubmit={handleAddDomain}>
        <label className="block">
          <span className="mb-2 block text-lg font-medium text-stone-800">
            Optional custom domain
          </span>
          <input
            type="text"
            value={hostname}
            onChange={(event) => setHostname(event.target.value)}
            placeholder="yourdomain.com"
            className="w-full rounded-xl border border-stone-300 px-4 py-3 text-lg outline-none focus:border-stone-500"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-stone-900 px-6 py-3 text-lg font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
        >
          {submitting ? 'Adding…' : 'Add domain'}
        </button>
      </form>

      {message && (
        <p className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-lg text-green-800">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-lg text-red-700">
          {error}
        </p>
      )}

      {loading && <p className="mt-6 text-lg text-stone-600">Loading domains…</p>}

      {!loading && domains.length === 0 && (
        <p className="mt-6 text-lg text-stone-600">
          No custom domains yet. Your Default URL above is active.
        </p>
      )}

      {domains.length > 0 && (
        <ul className="mt-6 divide-y divide-stone-200">
          {domains.map((domain) => (
            <li
              key={domain.id}
              className="flex flex-wrap items-center justify-between gap-4 py-5"
            >
              <div>
                <p className="text-xl font-semibold text-stone-900">{domain.hostname}</p>
                {domain.is_primary && (
                  <span className="mt-2 inline-block rounded-full bg-stone-100 px-3 py-1 text-sm font-medium text-stone-700">
                    Primary
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                {!domain.is_primary && (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(domain)}
                    className="rounded-xl border border-stone-300 px-5 py-3 text-lg font-medium text-stone-800 hover:bg-stone-100"
                  >
                    Set primary
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(domain)}
                  className="rounded-xl border border-red-300 px-5 py-3 text-lg font-medium text-red-700 hover:bg-red-50"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
