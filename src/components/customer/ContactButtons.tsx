import { buildCallLink, buildWhatsAppLink } from '@/lib/format'
import type { TenantBroker } from '@/lib/tenant'
import { PhoneIcon, WhatsAppIcon } from '@/components/customer/PropertyIcons'

type ContactButtonsProps = {
  broker: TenantBroker
  whatsappMessage?: string
  className?: string
}

export function ContactButtons({
  broker,
  whatsappMessage,
  className = '',
}: ContactButtonsProps) {
  const callLink = buildCallLink(broker.phone)
  const chatLink = buildWhatsAppLink(broker.whatsapp, whatsappMessage)

  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      {callLink ? (
        <a
          href={callLink}
          className="pressable flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[var(--primary)] px-5 py-3 text-[18px] font-semibold text-white hover:bg-[var(--primary-hover)]"
        >
          <PhoneIcon className="h-5 w-5 shrink-0" />
          <span>Call</span>
        </a>
      ) : (
        <span className="flex min-h-[52px] flex-1 items-center justify-center rounded-[14px] bg-[#ECE8E1] px-5 py-3 text-[18px] font-medium text-[var(--muted)]">
          Call unavailable
        </span>
      )}

      {chatLink ? (
        <a
          href={chatLink}
          target="_blank"
          rel="noreferrer"
          className="pressable flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[var(--whatsapp)] px-5 py-3 text-[18px] font-semibold text-white hover:bg-[var(--whatsapp-hover)]"
        >
          <WhatsAppIcon className="h-5 w-5 shrink-0" />
          <span>WhatsApp</span>
        </a>
      ) : (
        <span className="flex min-h-[52px] flex-1 items-center justify-center rounded-[14px] bg-[#ECE8E1] px-5 py-3 text-[18px] font-medium text-[var(--muted)]">
          WhatsApp unavailable
        </span>
      )}
    </div>
  )
}
