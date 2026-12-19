export function formatPropertyCode(n: number): string {
  const safe = Math.max(0, Math.floor(n))
  if (safe < 1000) {
    return `P${String(safe).padStart(3, '0')}`
  }
  return `P${safe}`
}

/**
 * Accepts "P012", "p12", "12", " p 0012 " and returns canonical "P012" (or null if invalid).
 */
export function normalizePropertyCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '')
  if (!cleaned) return null

  const match = /^P?(\d+)$/.exec(cleaned)
  if (!match) return null

  const num = Number.parseInt(match[1], 10)
  if (Number.isNaN(num) || num <= 0) return null

  return formatPropertyCode(num)
}
