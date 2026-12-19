const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/

/**
 * Extracts an 11-character YouTube video ID from watch, youtu.be, shorts, embed, or live URLs.
 */
export function parseYouTubeId(input: string | null | undefined): string | null {
  const trimmed = (input ?? '').trim()
  if (!trimmed) return null

  let url: URL
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '')

  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0] ?? ''
    return YOUTUBE_ID_PATTERN.test(id) ? id : null
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const vParam = url.searchParams.get('v')
    if (vParam && YOUTUBE_ID_PATTERN.test(vParam)) {
      return vParam
    }

    const segments = url.pathname.split('/').filter(Boolean)
    if (
      segments.length >= 2 &&
      (segments[0] === 'shorts' ||
        segments[0] === 'embed' ||
        segments[0] === 'live' ||
        segments[0] === 'v')
    ) {
      const id = segments[1]
      return YOUTUBE_ID_PATTERN.test(id) ? id : null
    }
  }

  return null
}

export function canonicalYouTubeUrl(input: string | null | undefined): string | null {
  const id = parseYouTubeId(input)
  return id ? `https://www.youtube.com/watch?v=${id}` : null
}

export function youTubeThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
}

export function youTubeMaxResThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
}

export function youTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`
}
