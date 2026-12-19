import { FormEvent, useEffect, useState } from 'react'
import {
  addBrokerDomain,
  deleteBrokerDomain,
  fetchBrokerDomains,
  setPrimaryBrokerDomain,
} from '@/lib/domains'
import { isValidHostname, normalizeHostname } from '@/lib/hostname'
import type { Domain } from '@/types/database'
import { Button, ConfirmDialog, Field, Input } from '@/components/ui'

type DomainsSectionProps = {
  brokerId: string
}

export function DomainsSection({ brokerId }: DomainsSectionProps) {
  const [domains, setDomains] = useState<Domain[]>([])
  const [hostname, setHostname] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Domain | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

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
      setError('Enter a valid website address like yourcompany.com')
      return
    }

    setSubmitting(true)

    try {
      await addBrokerDomain(brokerId, normalized)
      setHostname('')
      setMessage(`Added ${normalized}. Ask support to finish connecting it.`)
      await loadDomains()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add website address.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSetPrimary(domain: Domain) {
    setMessage(null)
    setError(null)

    try {
      await setPrimaryBrokerDomain(brokerId, domain.id)
      setMessage(`${domain.hostname} is now your main website address.`)
      await loadDomains()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update main address.')
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setMessage(null)
    setError(null)

    try {
      await deleteBrokerDomain(target.id)
      setPendingDelete(null)
      setMessage(`Removed ${target.hostname}.`)
      await loadDomains()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove address.')
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-[16px] text-[var(--muted)]">
        Your default website link already works. Add your own web address here only if you bought one.
      </p>

      <form className="space-y-4" onSubmit={handleAddDomain}>
        <Field label="Your web address" htmlFor="custom-domain" error={error}>
          <Input
            id="custom-domain"
            type="text"
            value={hostname}
            onChange={(event) => setHostname(event.target.value)}
            placeholder="yourdomain.com"
            hasError={Boolean(error)}
          />
        </Field>

        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add address'}
        </Button>
      </form>

      {message && (
        <p className="rounded-[14px] border border-[#B7DFCA] bg-[var(--published-bg)] px-4 py-3 text-[16px] font-medium text-[var(--published-ink)]">
          {message}
        </p>
      )}

      {loading && <p className="text-[16px] text-[var(--muted)]">Loading…</p>}

      {!loading && domains.length === 0 && (
        <p className="text-[16px] text-[var(--muted)]">No custom domain added yet.</p>
      )}

      {domains.length > 0 && (
        <ul className="divide-y divide-[var(--border)]">
          {domains.map((domain) => (
            <li
              key={domain.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div className="min-w-0">
                <p className="break-all text-[18px] font-bold text-[var(--ink)]">
                  {domain.hostname}
                </p>
                {domain.is_primary && (
                  <span className="mt-1 inline-block rounded-full bg-[#EFF4FA] px-3 py-1 text-[16px] font-semibold text-[var(--primary)]">
                    Main
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                {!domain.is_primary && (
                  <Button
                    variant="outline"
                    onClick={() => handleSetPrimary(domain)}
                  >
                    Make main
                  </Button>
                )}
                <Button
                  variant="danger"
                  onClick={() => setPendingDelete(domain)}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Remove ${pendingDelete?.hostname ?? ''}?`}
        message="Your default website link will continue working."
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
