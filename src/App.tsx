import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  Clapperboard,
  ExternalLink,
  Film,
  Filter,
  Gauge,
  Globe2,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Tags,
  Tv,
} from 'lucide-react'
import {
  countries,
  fetchSchedule,
  formatAirstamp,
  formatDate,
  getCountryLabel,
  getImage,
  getNetworkLabel,
  getRuntime,
  getScheduleUrl,
  getSearchUrl,
  scoreShow,
  searchShows,
  stripHtml,
  type ScheduleEpisode,
  type SearchResult,
  type TvShow,
} from './lib/tvmazeApi'

type SortMode = 'match' | 'rating' | 'premiered' | 'name'
type StatusFilter = 'all' | 'Running' | 'Ended'

type WatchItem = {
  id: number
  name: string
  url: string
  image: string
  network: string
  rating: number | null
  genres: string[]
}

const watchKey = 'react-series-scout-desk:watchlist'
const today = new Date().toISOString().slice(0, 10)

const sortLabels: Record<SortMode, string> = {
  match: 'Scout match',
  rating: 'Highest rating',
  premiered: 'Newest premiere',
  name: 'Name',
}

function loadWatchlist(): WatchItem[] {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const stored = window.localStorage.getItem(watchKey)
    return stored ? (JSON.parse(stored) as WatchItem[]) : []
  } catch {
    return []
  }
}

function App() {
  const [query, setQuery] = useState('office')
  const [submittedQuery, setSubmittedQuery] = useState('office')
  const [country, setCountry] = useState('US')
  const [scheduleDate, setScheduleDate] = useState(today)
  const [refreshIndex, setRefreshIndex] = useState(0)
  const [results, setResults] = useState<SearchResult[]>([])
  const [schedule, setSchedule] = useState<ScheduleEpisode[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [genreFilter, setGenreFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [minRating, setMinRating] = useState(0)
  const [sortMode, setSortMode] = useState<SortMode>('match')
  const [activeId, setActiveId] = useState<number | null>(null)
  const [watchlist, setWatchlist] = useState<WatchItem[]>(loadWatchlist)

  useEffect(() => {
    let ignore = false
    const controller = new AbortController()

    Promise.all([
      searchShows(submittedQuery, controller.signal),
      fetchSchedule(country, scheduleDate, controller.signal),
    ])
      .then(([nextResults, nextSchedule]) => {
        if (ignore) {
          return
        }

        setResults(nextResults)
        setSchedule(nextSchedule)
        setError('')
        setActiveId((current) => {
          if (current && nextResults.some((result) => result.show.id === current)) {
            return current
          }

          return nextResults[0]?.show.id ?? null
        })
      })
      .catch((requestError: unknown) => {
        const isAbort =
          requestError instanceof Error && requestError.name === 'AbortError'

        if (ignore || isAbort) {
          return
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'TVMaze request failed',
        )
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false)
        }
      })

    return () => {
      ignore = true
      controller.abort()
    }
  }, [country, refreshIndex, scheduleDate, submittedQuery])

  useEffect(() => {
    window.localStorage.setItem(watchKey, JSON.stringify(watchlist))
  }, [watchlist])

  const genres = useMemo(() => {
    const allGenres = new Set<string>()
    results.forEach((result) => {
      result.show.genres.forEach((genre) => allGenres.add(genre))
    })
    return Array.from(allGenres).toSorted()
  }, [results])

  const filteredResults = useMemo(() => {
    return results
      .filter((result) => {
        const show = result.show
        const rating = show.rating.average ?? 0
        const matchesGenre =
          genreFilter === 'all' || show.genres.includes(genreFilter)
        const matchesStatus =
          statusFilter === 'all' || show.status === statusFilter

        return matchesGenre && matchesStatus && rating >= minRating
      })
      .toSorted((left, right) => {
        if (sortMode === 'rating') {
          return (right.show.rating.average ?? 0) - (left.show.rating.average ?? 0)
        }

        if (sortMode === 'premiered') {
          return (
            new Date(right.show.premiered ?? '1900-01-01').getTime() -
            new Date(left.show.premiered ?? '1900-01-01').getTime()
          )
        }

        if (sortMode === 'name') {
          return left.show.name.localeCompare(right.show.name)
        }

        return (
          scoreShow(right.show, genreFilter) - scoreShow(left.show, genreFilter)
        )
      })
  }, [genreFilter, minRating, results, sortMode, statusFilter])

  const activeShow =
    filteredResults.find((result) => result.show.id === activeId)?.show ??
    filteredResults[0]?.show ??
    results[0]?.show ??
    null

  const activeEpisodes = useMemo(() => {
    if (!activeShow) {
      return []
    }

    return schedule.filter((episode) => episode.show.id === activeShow.id)
  }, [activeShow, schedule])

  const stats = useMemo(() => {
    const runningCount = filteredResults.filter(
      (result) => result.show.status === 'Running',
    ).length
    const rated = filteredResults
      .map((result) => result.show.rating.average)
      .filter((rating): rating is number => typeof rating === 'number')
    const averageRating =
      rated.length > 0
        ? rated.reduce((total, rating) => total + rating, 0) / rated.length
        : 0
    const strongest = filteredResults.reduce<SearchResult | null>((current, result) => {
      if (!current) {
        return result
      }

      return scoreShow(result.show, genreFilter) > scoreShow(current.show, genreFilter)
        ? result
        : current
    }, null)

    return {
      runningCount,
      averageRating,
      strongest,
      scheduleCount: schedule.length,
    }
  }, [filteredResults, genreFilter, schedule.length])

  const watchIds = useMemo(
    () => new Set(watchlist.map((item) => item.id)),
    [watchlist],
  )
  const activeWatched = activeShow ? watchIds.has(activeShow.id) : false

  function submitSearch() {
    const trimmed = query.trim()

    if (trimmed.length < 2) {
      setError('Type at least two characters to search.')
      return
    }

    setSubmittedQuery(trimmed)
    setIsLoading(true)
    setError('')
  }

  function refresh() {
    setRefreshIndex((current) => current + 1)
    setIsLoading(true)
    setError('')
  }

  function toggleWatch(show: TvShow) {
    setWatchlist((current) => {
      if (current.some((item) => item.id === show.id)) {
        return current.filter((item) => item.id !== show.id)
      }

      const nextItem: WatchItem = {
        id: show.id,
        name: show.name,
        url: show.url,
        image: getImage(show),
        network: getNetworkLabel(show),
        rating: show.rating.average,
        genres: show.genres,
      }

      return [nextItem, ...current].slice(0, 10)
    })
  }

  return (
    <main className="min-h-screen bg-[#f6f3ef] text-[#1f1a17]">
      <header className="border-b border-[#ddd4ca] bg-[#fffdfa]">
        <div className="mx-auto flex max-w-[1540px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[8px] bg-[#1f1a17] text-[#ffb703]">
                <Clapperboard size={25} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="section-kicker">TVMaze discovery API</p>
                <h1 className="text-3xl font-black sm:text-4xl">
                  Series Scout Desk
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {countries.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className="country-button"
                  aria-pressed={country === item.code}
                  onClick={() => {
                    setCountry(item.code)
                    setIsLoading(true)
                    setError('')
                  }}
                  title={item.label}
                >
                  {item.code}
                </button>
              ))}
            </div>
          </div>

          <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={<Search size={18} aria-hidden="true" />}
              label="Visible shows"
              value={`${filteredResults.length}`}
              hint={`${results.length} loaded for "${submittedQuery}"`}
            />
            <MetricCard
              icon={<Star size={18} aria-hidden="true" />}
              label="Average rating"
              value={stats.averageRating.toFixed(1)}
              hint={`${stats.runningCount} running series`}
            />
            <MetricCard
              icon={<CalendarDays size={18} aria-hidden="true" />}
              label="Schedule entries"
              value={`${stats.scheduleCount}`}
              hint={`${country} on ${scheduleDate}`}
            />
            <MetricCard
              icon={<Gauge size={18} aria-hidden="true" />}
              label="Top scout match"
              value={
                stats.strongest
                  ? `${scoreShow(stats.strongest.show, genreFilter)}`
                  : '0'
              }
              hint={stats.strongest?.show.name ?? 'Waiting for search'}
            />
          </section>
        </div>
      </header>

      <div className="series-shell mx-auto max-w-[1540px] px-4 py-5 sm:px-6 lg:px-8">
        <aside className="series-controls panel p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="section-kicker">Scout controls</p>
              <h2 className="text-xl font-black">Search</h2>
            </div>
            <Filter size={20} aria-hidden="true" />
          </div>

          <label className="field-label" htmlFor="show-search">
            Series title
          </label>
          <div className="search-shell">
            <Search size={17} aria-hidden="true" />
            <input
              id="show-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  submitSearch()
                }
              }}
              placeholder="office, dark, severance..."
            />
          </div>

          <button
            type="button"
            className="primary-action mt-3"
            onClick={submitSearch}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            ) : (
              <Play size={18} aria-hidden="true" />
            )}
            Search shows
          </button>

          <label className="field-label mt-5" htmlFor="schedule-date">
            Schedule date
          </label>
          <input
            id="schedule-date"
            className="date-input"
            type="date"
            value={scheduleDate}
            onChange={(event) => {
              setScheduleDate(event.target.value)
              setIsLoading(true)
              setError('')
            }}
          />

          <label className="field-label mt-5" htmlFor="genre-filter">
            Genre
          </label>
          <select
            id="genre-filter"
            className="select-input"
            value={genreFilter}
            onChange={(event) => setGenreFilter(event.target.value)}
          >
            <option value="all">All genres</option>
            {genres.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>

          <label className="field-label mt-5" htmlFor="status-filter">
            Status
          </label>
          <select
            id="status-filter"
            className="select-input"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="Running">Running</option>
            <option value="Ended">Ended</option>
          </select>

          <label className="field-label mt-5" htmlFor="rating-filter">
            Minimum rating: {minRating.toFixed(1)}
          </label>
          <input
            id="rating-filter"
            className="range-input"
            type="range"
            min="0"
            max="10"
            step="0.5"
            value={minRating}
            onChange={(event) => setMinRating(Number(event.target.value))}
          />

          <label className="field-label mt-5" htmlFor="sort-mode">
            Sort
          </label>
          <select
            id="sort-mode"
            className="select-input"
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
          >
            {Object.entries(sortLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="secondary-action mt-5"
            onClick={refresh}
            disabled={isLoading}
          >
            <RefreshCw size={18} aria-hidden="true" />
            Refresh data
          </button>

          {error ? <div className="error-box mt-4">{error}</div> : null}
        </aside>

        <section className="series-results panel min-w-0 p-4">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="section-kicker">Discovery lane</p>
              <h2 className="text-xl font-black">Series results</h2>
            </div>
            <span className="rounded-[8px] border border-[#ddd4ca] bg-[#fffdfa] px-3 py-1 text-sm font-black">
              {sortLabels[sortMode]}
            </span>
          </div>

          {isLoading ? (
            <div className="empty-state">
              <Loader2 className="animate-spin" size={22} aria-hidden="true" />
              Loading TVMaze data
            </div>
          ) : null}

          {!isLoading && filteredResults.length === 0 ? (
            <div className="empty-state">
              <Search size={22} aria-hidden="true" />
              No matching series
            </div>
          ) : null}

          <div className="show-grid">
            {filteredResults.map((result) => (
              <button
                key={result.show.id}
                type="button"
                className="show-card"
                aria-pressed={activeShow?.id === result.show.id}
                onClick={() => setActiveId(result.show.id)}
              >
                <Poster show={result.show} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-black">
                    {result.show.name}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-2 text-sm font-bold text-[#70665e]">
                    <span>{result.show.status}</span>
                    <span>{getRuntime(result.show)}</span>
                    <span>{getNetworkLabel(result.show)}</span>
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-3">
                    <span className="match-pill">
                      {scoreShow(result.show, genreFilter)} match
                    </span>
                    <span className="rating-pill">
                      {result.show.rating.average?.toFixed(1) ?? 'n/a'}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <aside className="series-details">
          <section className="panel p-4">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="section-kicker">Selected series</p>
                <h2 className="text-xl font-black">
                  {activeShow?.name ?? 'No show selected'}
                </h2>
              </div>
              {activeShow ? (
                <button
                  type="button"
                  className="icon-action"
                  onClick={() => toggleWatch(activeShow)}
                  title={activeWatched ? 'Remove from watchlist' : 'Save to watchlist'}
                  aria-label={
                    activeWatched ? 'Remove from watchlist' : 'Save to watchlist'
                  }
                >
                  {activeWatched ? (
                    <BookmarkCheck size={18} aria-hidden="true" />
                  ) : (
                    <Bookmark size={18} aria-hidden="true" />
                  )}
                </button>
              ) : null}
            </div>

            {activeShow ? (
              <div className="space-y-4">
                <div className="selected-poster">
                  <Poster show={activeShow} large />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <MiniStat
                    icon={<Star size={15} aria-hidden="true" />}
                    label="Rating"
                    value={activeShow.rating.average?.toFixed(1) ?? 'n/a'}
                  />
                  <MiniStat
                    icon={<Gauge size={15} aria-hidden="true" />}
                    label="Match"
                    value={`${scoreShow(activeShow, genreFilter)}`}
                  />
                  <MiniStat
                    icon={<Tv size={15} aria-hidden="true" />}
                    label="Status"
                    value={activeShow.status}
                  />
                </div>

                <dl className="detail-grid">
                  <DetailItem
                    icon={<Globe2 size={16} aria-hidden="true" />}
                    label="Network"
                    value={getNetworkLabel(activeShow)}
                  />
                  <DetailItem
                    icon={<CalendarDays size={16} aria-hidden="true" />}
                    label="Premiered"
                    value={formatDate(activeShow.premiered)}
                  />
                  <DetailItem
                    icon={<Tags size={16} aria-hidden="true" />}
                    label="Country"
                    value={getCountryLabel(activeShow)}
                  />
                </dl>

                {stripHtml(activeShow.summary) ? (
                  <p className="line-clamp-5 rounded-[8px] border border-[#ddd4ca] bg-[#fffdfa] p-3 text-sm font-semibold text-[#5f554e]">
                    {stripHtml(activeShow.summary)}
                  </p>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-1">
                  <a
                    className="external-link"
                    href={activeShow.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    TVMaze page
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                  {activeShow.officialSite ? (
                    <a
                      className="secondary-link"
                      href={activeShow.officialSite}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Official site
                      <ExternalLink size={16} aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="text-sm font-semibold text-[#70665e]">
                Waiting for search data.
              </p>
            )}
          </section>

          <section className="panel p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="section-kicker">On air</p>
                <h2 className="text-xl font-black">Schedule</h2>
              </div>
              <CalendarDays size={20} aria-hidden="true" />
            </div>

            <div className="space-y-2">
              {(activeEpisodes.length > 0 ? activeEpisodes : schedule.slice(0, 6)).map(
                (episode) => (
                  <a
                    key={episode.id}
                    className="schedule-row"
                    href={episode.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Film size={16} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="schedule-title">
                        {episode.show.name}: {episode.name}
                      </span>
                      <span className="text-sm text-[#70665e]">
                        {formatAirstamp(episode.airstamp)}
                      </span>
                    </span>
                  </a>
                ),
              )}
            </div>
          </section>

          <section className="panel p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="section-kicker">Saved board</p>
                <h2 className="text-xl font-black">Watchlist</h2>
              </div>
              <Sparkles size={20} aria-hidden="true" />
            </div>

            <div className="space-y-2">
              {watchlist.length === 0 ? (
                <p className="text-sm font-semibold text-[#70665e]">
                  No saved series yet.
                </p>
              ) : null}

              {watchlist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="watch-row"
                  onClick={() => setActiveId(item.id)}
                >
                  {item.image ? (
                    <img src={item.image} alt="" />
                  ) : (
                    <span className="watch-placeholder" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-black">{item.name}</span>
                    <span className="text-sm text-[#70665e]">
                      {item.network} / {item.rating?.toFixed(1) ?? 'n/a'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="panel p-4">
            <p className="field-label">Search endpoint</p>
            <pre className="query-box">{getSearchUrl(submittedQuery)}</pre>
            <p className="field-label mt-4">Schedule endpoint</p>
            <pre className="query-box">{getScheduleUrl(country, scheduleDate)}</pre>
          </section>
        </aside>
      </div>
    </main>
  )
}

type MetricCardProps = {
  icon: ReactNode
  label: string
  value: string
  hint: string
}

function MetricCard({ icon, label, value, hint }: MetricCardProps) {
  return (
    <article className="panel flex min-w-0 items-start gap-3 p-4">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] bg-[#fff3cf] text-[#b35c00]">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-[#70665e]">{label}</p>
        <p className="text-2xl font-black">{value}</p>
        <p className="truncate text-sm text-[#70665e]">{hint}</p>
      </div>
    </article>
  )
}

type PosterProps = {
  show: TvShow
  large?: boolean
}

function Poster({ show, large = false }: PosterProps) {
  const image = large ? (show.image?.original ?? getImage(show)) : getImage(show)

  if (!image) {
    return (
      <span className={`poster-placeholder ${large ? 'is-large' : ''}`}>
        <Clapperboard size={large ? 36 : 24} aria-hidden="true" />
      </span>
    )
  }

  return (
    <img
      className={`poster-image ${large ? 'is-large' : ''}`}
      src={image}
      alt=""
      loading="lazy"
    />
  )
}

type MiniStatProps = {
  icon: ReactNode
  label: string
  value: string
}

function MiniStat({ icon, label, value }: MiniStatProps) {
  return (
    <div className="mini-stat">
      {icon}
      <span className="text-xs font-bold uppercase text-[#70665e]">{label}</span>
      <span className="truncate text-lg font-black">{value}</span>
    </div>
  )
}

type DetailItemProps = {
  icon: ReactNode
  label: string
  value: string
}

function DetailItem({ icon, label, value }: DetailItemProps) {
  return (
    <div className="detail-item">
      {icon}
      <span className="min-w-0">
        <span className="block text-xs font-bold uppercase text-[#70665e]">
          {label}
        </span>
        <span className="block truncate font-black">{value}</span>
      </span>
    </div>
  )
}

export default App
