const ONE_LAKH = 100_000
const ONE_CRORE = 10_000_000

type PriceUnit = 'rupee' | 'lakh' | 'crore'

function formatCompactNumber(value: number): string {
  const fixed = value >= 100 ? value.toFixed(0) : value.toFixed(2)
  return fixed.replace(/\.?0+$/, '')
}

function decomposePrice(value: number): { unit: PriceUnit; text: string } {
  const abs = Math.abs(value)

  if (abs >= ONE_CRORE) {
    return {
      unit: 'crore',
      text: formatCompactNumber(value / ONE_CRORE),
    }
  }

  if (abs >= ONE_LAKH) {
    return {
      unit: 'lakh',
      text: formatCompactNumber(value / ONE_LAKH),
    }
  }

  return {
    unit: 'rupee',
    text: Math.round(value).toLocaleString('en-IN'),
  }
}

function unitSuffix(unit: PriceUnit): string {
  if (unit === 'crore') return ' Cr'
  if (unit === 'lakh') return ' Lakh'
  return ''
}

export function formatPrice(
  min: number | null | undefined,
  max?: number | null | undefined,
): string {
  const hasMin = min != null && !Number.isNaN(min)
  const hasMax = max != null && !Number.isNaN(max)

  if (!hasMin && !hasMax) {
    return 'Price on request'
  }

  if (hasMin && hasMax && min !== max) {
    const low = decomposePrice(min)
    const high = decomposePrice(max)

    if (low.unit === high.unit) {
      return `₹${low.text} – ${high.text}${unitSuffix(high.unit)}`
    }

    return `₹${low.text}${unitSuffix(low.unit)} – ${high.text}${unitSuffix(high.unit)}`
  }

  const single = decomposePrice((hasMin ? min : max) as number)
  return `₹${single.text}${unitSuffix(single.unit)}`
}

export function normalizeIndianPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10) return `91${digits}`
  return digits
}

export function buildCallLink(phone: string | null | undefined): string | null {
  const digits = normalizeIndianPhone(phone)
  return digits ? `tel:+${digits}` : null
}

export function buildWhatsAppLink(
  phone: string | null | undefined,
  message?: string,
): string | null {
  const digits = normalizeIndianPhone(phone)
  if (!digits) return null

  const url = new URL(`https://wa.me/${digits}`)
  if (message && message.trim()) {
    url.searchParams.set('text', message.trim())
  }
  return url.toString()
}

export function propertyShareUrl(basePath: string, id: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const trimmedBase = basePath.trim().replace(/\/+$/, '')
  const normalizedBase =
    trimmedBase && !trimmedBase.startsWith('/') ? `/${trimmedBase}` : trimmedBase

  return `${origin}${normalizedBase}/properties/${id}`
}
