export type ShowImage = {
  medium: string
  original: string
}

export type TvShow = {
  id: number
  url: string
  name: string
  type: string
  language: string | null
  genres: string[]
  status: string
  runtime: number | null
  averageRuntime: number | null
  premiered: string | null
  ended: string | null
  officialSite: string | null
  schedule: {
    time: string
    days: string[]
  }
  rating: {
    average: number | null
  }
  weight: number
  network: {
    name: string
    country?: {
      name: string
      code: string
      timezone: string
    }
  } | null
  webChannel: {
    name: string
    country?: {
      name: string
      code: string
      timezone: string
    } | null
  } | null
  image: ShowImage | null
  summary: string | null
}

export type SearchResult = {
  score: number
  show: TvShow
}

export type ScheduleEpisode = {
  id: number
  url: string
  name: string
  season: number
  number: number | null
  type: string
  airdate: string
  airtime: string
  airstamp: string
  runtime: number | null
  rating: {
    average: number | null
  }
  image: ShowImage | null
  summary: string | null
  show: TvShow
}

export const countries = [
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
  { code: 'DE', label: 'Germany' },
  { code: 'JP', label: 'Japan' },
] as const

const TVMAZE_BASE_URL = 'https://api.tvmaze.com'

export function getSearchUrl(query: string) {
  const params = new URLSearchParams({ q: query })
  return `${TVMAZE_BASE_URL}/search/shows?${params.toString()}`
}

export function getScheduleUrl(country: string, date: string) {
  const params = new URLSearchParams({ country, date })
  return `${TVMAZE_BASE_URL}/schedule?${params.toString()}`
}

export async function searchShows(query: string, signal?: AbortSignal) {
  const response = await fetch(getSearchUrl(query), { signal })

  if (!response.ok) {
    throw new Error(`TVMaze search failed with ${response.status}`)
  }

  return (await response.json()) as SearchResult[]
}

export async function fetchSchedule(
  country: string,
  date: string,
  signal?: AbortSignal,
) {
  const response = await fetch(getScheduleUrl(country, date), { signal })

  if (!response.ok) {
    throw new Error(`TVMaze schedule failed with ${response.status}`)
  }

  return (await response.json()) as ScheduleEpisode[]
}

export function getImage(show: TvShow) {
  return show.image?.medium ?? show.image?.original ?? ''
}

export function getNetworkLabel(show: TvShow) {
  return show.network?.name ?? show.webChannel?.name ?? 'Independent'
}

export function getCountryLabel(show: TvShow) {
  return (
    show.network?.country?.code ??
    show.webChannel?.country?.code ??
    show.language ??
    'n/a'
  )
}

export function getRuntime(show: TvShow) {
  const runtime = show.averageRuntime ?? show.runtime
  return typeof runtime === 'number' ? `${runtime} min` : 'n/a'
}

export function stripHtml(html: string | null | undefined) {
  if (!html) {
    return ''
  }

  if (typeof window !== 'undefined') {
    const document = new DOMParser().parseFromString(html, 'text/html')
    return document.body.textContent?.trim() ?? ''
  }

  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

export function formatDate(date: string | null) {
  if (!date) {
    return 'n/a'
  }

  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

export function formatAirstamp(airstamp: string) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
  }).format(new Date(airstamp))
}

export function scoreShow(show: TvShow, selectedGenre: string) {
  const ratingScore = (show.rating.average ?? 0) * 8
  const weightScore = Math.min(show.weight / 2, 35)
  const runningBonus = show.status === 'Running' ? 8 : 0
  const genreBonus =
    selectedGenre === 'all' || show.genres.includes(selectedGenre) ? 6 : 0

  return Math.round(Math.min(ratingScore + weightScore + runningBonus + genreBonus, 100))
}
