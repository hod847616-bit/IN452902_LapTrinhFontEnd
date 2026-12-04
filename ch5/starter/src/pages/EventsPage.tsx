import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ClubFilter } from '../features/clubs/components/ClubFilter'
import { useClubs } from '../features/clubs/hooks/use-clubs'
import { EventList } from '../features/events/components/EventList'
import { SearchBar } from '../features/events/components/SearchBar'
import { useEvents } from '../features/events/hooks/use-events'
import { totalPages } from '../shared/api/pagination'
import { ErrorState } from '../shared/ui/ErrorState'
import { PageContainer } from '../shared/ui/PageContainer'
import { Pagination } from '../shared/ui/Pagination'
import { Spinner } from '../shared/ui/Spinner'

const PAGE_SIZE = 9

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const clubId = searchParams.get('clubId') ?? ''
  const past = searchParams.get('past') === '1'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [now] = useState(() => new Date())
  const events = useEvents({
    q: q || undefined,
    clubId: clubId || undefined,
    from: past ? undefined : now,
    page,
    pageSize: PAGE_SIZE,
  })
  const clubs = useClubs()

  function updateFilter(patch: { q?: string; clubId?: string; past?: boolean; page?: number }) {
    const next = new URLSearchParams(searchParams)
    if ('q' in patch) {
      if (patch.q) next.set('q', patch.q)
      else next.delete('q')
    }
    if ('clubId' in patch) {
      if (patch.clubId) next.set('clubId', patch.clubId)
      else next.delete('clubId')
    }
    if ('past' in patch) {
      if (patch.past) next.set('past', '1')
      else next.delete('past')
    }
    if ('page' in patch && patch.page && patch.page > 1) {
      next.set('page', String(patch.page))
    } else {
      next.delete('page')
    }
    setSearchParams(next)
  }

  return (
    <PageContainer>
      <h1>Lịch sự kiện</h1>
      <p className="mt-3 mb-8 max-w-[60ch] text-lg text-ink-muted">
        Học kỳ I, năm học 2026–2027. Sự kiện có nhãn <strong>Sắp hết chỗ</strong> chỉ còn dưới 20% số chỗ — đăng ký
        sớm nhé.
      </p>

      <div className="mb-6 grid gap-4 rounded-md border border-line bg-surface p-4 sm:grid-cols-[2fr_1fr]">
        <SearchBar key={q} defaultValue={q} onSearch={(value) => updateFilter({ q: value })} />
        <ClubFilter clubs={clubs.data ?? []} value={clubId} onChange={(value) => updateFilter({ clubId: value })} />
        <label className="flex items-center gap-2 sm:col-span-2">
          <input
            type="checkbox"
            checked={past}
            onChange={(e) => updateFilter({ past: e.target.checked })}
            className="size-4.5 accent-primary"
          />
          Hiện cả sự kiện đã diễn ra
        </label>
      </div>

      {events.isPending ? (
        <Spinner label="Đang tải sự kiện…" />
      ) : events.isError ? (
        <ErrorState error={events.error} onRetry={() => events.refetch()} />
      ) : (
        <>
          <p role="status" className="mb-4 text-sm text-ink-muted">
            Tìm thấy {events.data.totalCount} sự kiện
          </p>
          <div className={events.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
            <EventList events={events.data.items} clubs={clubs.data ?? []} now={now} />
          </div>
          <Pagination
            page={page}
            totalPages={totalPages(events.data)}
            onChange={(nextPage) => updateFilter({ page: nextPage })}
          />
        </>
      )}
    </PageContainer>
  )
}
