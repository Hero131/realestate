import { FormEvent, useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { updateBrokerProfile } from '@/lib/broker'
import { DomainsSection } from '@/components/admin/DomainsSection'
import { ChevronDownIcon } from '@/components/admin/AdminIcons'
import { Button, Card, Field, Input, Toast } from '@/components/ui'

export function SettingsPage() {
  const { broker, refreshBroker } = useAuth()
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [domainOpen, setDomainOpen] = useState(false)

  const [companyName, setCompanyName] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{
    message: string
    variant: 'success' | 'error'
  } | null>(null)

  useEffect(() => {
    if (!broker) return
    setCompanyName(broker.company_name)
    setPhone(broker.phone ?? '')
    setWhatsapp(broker.whatsapp ?? '')
    setYoutubeUrl(broker.youtube_url ?? '')
  }, [broker])

  async function handleSaveDetails(event: FormEvent) {
    event.preventDefault()
    if (!broker) return
    setSaving(true)

    try {
      await updateBrokerProfile(broker.id, {
        company_name: companyName,
        phone,
        whatsapp,
        youtube_url: youtubeUrl,
      })
      await refreshBroker()
      setToast({ message: 'Saved', variant: 'success' })
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not save details.',
        variant: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-[26px] font-extrabold text-[var(--ink)]">Settings</h2>

      {/* Collapsible: Your details (collapsed by default) */}
      <Card padding="none" className="overflow-hidden">
        <button
          type="button"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen((prev) => !prev)}
          className="pressable flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F6F3EE]"
        >
          <span className="text-[20px] font-bold text-[var(--ink)]">
            Your details
          </span>
          <ChevronDownIcon
            className={`h-6 w-6 shrink-0 text-[var(--muted)] transition-transform ${
              detailsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {detailsOpen && (
          <form
            onSubmit={handleSaveDetails}
            className="space-y-5 border-t border-[var(--border)] p-5 sm:p-6"
          >
            <Field label="Company name" htmlFor="broker-company">
              <Input
                id="broker-company"
                type="text"
                required
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
              />
            </Field>

            <Field label="Phone" htmlFor="broker-phone">
              <Input
                id="broker-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+91 98300 11111"
              />
            </Field>

            <Field label="WhatsApp" htmlFor="broker-whatsapp">
              <Input
                id="broker-whatsapp"
                type="tel"
                inputMode="tel"
                value={whatsapp}
                onChange={(event) => setWhatsapp(event.target.value)}
                placeholder="+91 98300 11111"
              />
            </Field>

            <Field
              label="YouTube channel link"
              htmlFor="broker-youtube"
              helperText="Optional"
            >
              <Input
                id="broker-youtube"
                type="url"
                value={youtubeUrl}
                onChange={(event) => setYoutubeUrl(event.target.value)}
                placeholder="https://youtube.com/@yourchannel"
              />
            </Field>

            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save details'}
            </Button>
          </form>
        )}
      </Card>

      {/* Collapsible: Custom domain (optional, collapsed by default) */}
      <Card padding="none" className="overflow-hidden">
        <button
          type="button"
          aria-expanded={domainOpen}
          onClick={() => setDomainOpen((prev) => !prev)}
          className="pressable flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F6F3EE]"
        >
          <span className="text-[20px] font-bold text-[var(--ink)]">
            Custom domain (optional)
          </span>
          <ChevronDownIcon
            className={`h-6 w-6 shrink-0 text-[var(--muted)] transition-transform ${
              domainOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {domainOpen && broker && (
          <div className="border-t border-[var(--border)] p-5 sm:p-6">
            <DomainsSection brokerId={broker.id} />
          </div>
        )}
      </Card>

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
