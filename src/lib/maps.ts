export type ParsedGoogleMap = {
  url: string
  embedUrl: string | null
}

function isGoogleMapsEmbedSrc(value: string): boolean {
  try {
    const parsed = new URL(value)
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'www.google.com' &&
      parsed.pathname.startsWith('/maps/embed')
    )
  } catch {
    return false
  }
}

function extractIframeSrc(input: string): string | null {
  const match = /<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(
    input,
  )
  const rawSrc = match?.[1] ?? match?.[2] ?? match?.[3]
  if (!rawSrc) return null
  return rawSrc.replace(/&amp;/gi, '&').trim()
}

function buildEmbedUrlFromQuery(query: string): string {
  const url = new URL('https://www.google.com/maps')
  url.searchParams.set('q', query)
  url.searchParams.set('output', 'embed')
  return url.toString()
}

/**
 * Safely parses a pasted Google Maps iframe snippet or link.
 * Never returns raw HTML — only validated Google HTTPS URLs.
 */
export function parseGoogleMapsInput(
  input: string | null | undefined,
): ParsedGoogleMap | null {
  const trimmed = (input ?? '').trim()
  if (!trimmed) return null

  // 1. Pasted <iframe> embed snippet: extract ONLY src attribute
  if (/<iframe\b/i.test(trimmed)) {
    const src = extractIframeSrc(trimmed)
    if (!src || !isGoogleMapsEmbedSrc(src)) return null
    return {
      url: src,
      embedUrl: src,
    }
  }

  // 2. Direct URL (normalize scheme to https for clean opening on devices)
  let parsed: URL
  try {
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    parsed = new URL(withScheme)
  } catch {
    return null
  }

  if (parsed.protocol === 'http:') {
    parsed.protocol = 'https:'
  }
  if (parsed.protocol !== 'https:') return null

  const host = parsed.hostname.toLowerCase().replace(/^m\./, '')
  const path = parsed.pathname

  // Embed URL pasted directly
  if (host === 'www.google.com' && path.startsWith('/maps/embed')) {
    const clean = parsed.toString()
    return { url: clean, embedUrl: clean }
  }

  // Short links (cannot build embed URL without redirect resolution)
  if (
    host === 'maps.app.goo.gl' ||
    (host === 'goo.gl' && path.startsWith('/maps'))
  ) {
    return {
      url: parsed.toString(),
      embedUrl: null,
    }
  }

  // Standard Google Maps hosts
  const isGoogleMapsHost =
    host === 'maps.google.com' ||
    ((host === 'google.com' ||
      host === 'www.google.com' ||
      /^([a-z0-9-]+\.)?google\.[a-z.]{2,}$/.test(host)) &&
      (path.startsWith('/maps') || parsed.searchParams.has('q')))

  if (!isGoogleMapsHost) return null

  const cleanUrl = parsed.toString()

  // Extract coordinates from @lat,lng in path
  const coordMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(path)
  if (coordMatch) {
    return {
      url: cleanUrl,
      embedUrl: buildEmbedUrlFromQuery(`${coordMatch[1]},${coordMatch[2]}`),
    }
  }

  // Extract ?q=, ?query=, or ?ll= parameter
  const queryParam =
    parsed.searchParams.get('q') ??
    parsed.searchParams.get('query') ??
    parsed.searchParams.get('ll')
  if (queryParam && queryParam.trim()) {
    return {
      url: cleanUrl,
      embedUrl: buildEmbedUrlFromQuery(queryParam.trim()),
    }
  }

  // Extract /place/<name>
  const placeMatch = /\/maps\/place\/([^/]+)/i.exec(path)
  if (placeMatch?.[1]) {
    let placeName = placeMatch[1].replace(/\+/g, ' ')
    try {
      placeName = decodeURIComponent(placeName)
    } catch {
      // Keep raw segment if malformed percent encoding
    }
    if (placeName.trim()) {
      return {
        url: cleanUrl,
        embedUrl: buildEmbedUrlFromQuery(placeName.trim()),
      }
    }
  }

  return {
    url: cleanUrl,
    embedUrl: null,
  }
}
