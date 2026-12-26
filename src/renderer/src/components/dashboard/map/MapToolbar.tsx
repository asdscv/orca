import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  ListChecks,
  Search,
  SquareTerminal,
  X
} from 'lucide-react'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { dashboardBucketLabel } from '../dashboard-bucket-label'
import type { TaskRow } from './project-task-map'

export function MapToolbar({
  results,
  onInspect,
  counts,
  showSessions,
  pendingCount,
  pendingOnly,
  togglePending,
  sessionsOnly,
  toggleSessions,
  filter,
  setFilter,
  search,
  setSearch,
  searchInputRef
}: {
  results: TaskRow[]
  onInspect: (row: TaskRow) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
  showSessions: boolean
  pendingCount: number
  pendingOnly: boolean
  togglePending: () => void
  sessionsOnly: boolean
  toggleSessions: () => void
  counts: Record<DashboardBucket, number>
  filter: DashboardBucket | null
  setFilter: (bucket: DashboardBucket | null) => void
  search: string
  setSearch: (search: string) => void
}) {
  const t = useTranslate()
  const [selected, setSelected] = useState<string | null>(null)
  const index = Math.max(
    0,
    results.findIndex((row) => row.key === selected)
  )
  const match = results[index]
  const name = match?.workspace.taskTitle || match?.workspace.worktreeName
  function move(direction: number) {
    const next = results[(index + direction + results.length) % results.length]
    if (next) {
      setSelected(next.key)
      searchInputRef.current?.focus()
    }
  }
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
      <div className="relative min-w-36 flex-1">
        <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
        <Input
          ref={searchInputRef}
          value={search}
          onChange={(event) => {
            setSelected(null)
            setSearch(event.target.value)
          }}
          onKeyDown={(event) => {
            if (
              !match ||
              isImeOwnedKeyboardEvent(event) ||
              event.ctrlKey ||
              event.metaKey ||
              event.altKey ||
              event.shiftKey
            ) {
              return
            }
            if (event.key === 'Enter') {
              event.preventDefault()
              onInspect(match)
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              move(event.key === 'ArrowDown' ? 1 : -1)
            }
          }}
          placeholder={t('taskMap.search', 'Find a task, branch or agent')}
          aria-label={t('taskMap.search', 'Find a task, branch or agent')}
          density="compact"
          inset="leadingIcon"
          adornment="trailing"
          className="h-8"
        />
        {search && (
          <Button
            data-task-search-clear=""
            size="icon-xs"
            variant="ghost-inset"
            aria-label={t('dashboardPopout.search.clear', 'Clear search')}
            className="absolute top-1 right-1"
            onClick={() => {
              setSearch('')
              searchInputRef.current?.focus()
            }}
          >
            <X />
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-0.5">
        {(pendingCount > 0 || pendingOnly) && (
          <Button
            variant={pendingOnly ? 'secondary' : 'ghost-muted-inset'}
            size="xs"
            aria-pressed={pendingOnly}
            onClick={togglePending}
          >
            <ListChecks />
            {t('taskAccess.pending', '{{count}} open steps', { count: pendingCount })}
          </Button>
        )}
        {(showSessions || sessionsOnly) && (
          <Button
            size="xs"
            variant={sessionsOnly ? 'secondary' : 'ghost-muted-inset'}
            aria-pressed={sessionsOnly}
            onClick={toggleSessions}
          >
            <SquareTerminal />
            {t('taskMap.openSessions', 'Open sessions')}
          </Button>
        )}
        {DASHBOARD_BUCKET_ORDER.filter((bucket) => counts[bucket] > 0 || filter === bucket).map(
          (bucket) => (
            <Button
              key={bucket}
              size="xs"
              variant={filter === bucket ? 'secondary' : 'ghost-muted-inset'}
              aria-pressed={filter === bucket}
              onClick={() => setFilter(filter === bucket ? null : bucket)}
            >
              <span aria-hidden="true">
                <AgentStateDot state={bucket === 'attention' ? 'waiting' : bucket} title={null} />
              </span>
              {dashboardBucketLabel(bucket, t)}{' '}
              <span className="tabular-nums">{counts[bucket]}</span>
            </Button>
          )
        )}
      </div>
      {match && (
        <div className="flex w-full min-w-0 items-center gap-1">
          {results.length > 1 && (
            <>
              <Button
                size="icon-xs"
                variant="ghost-inset"
                aria-label={t('taskAccess.prevResult', 'Previous result')}
                onClick={() => move(-1)}
              >
                <ArrowUp />
              </Button>
              <Button
                size="icon-xs"
                variant="ghost-inset"
                aria-label={t('taskAccess.nextResult', 'Next result')}
                onClick={() => move(1)}
              >
                <ArrowDown />
              </Button>
            </>
          )}
          <span className="shrink-0 text-2xs tabular-nums text-muted-foreground">
            {index + 1} / {results.length}
          </span>
          <Button
            size="xs"
            variant="secondary"
            className="flex-1 min-w-0 justify-start"
            onClick={() => onInspect(match)}
          >
            <span className="truncate" aria-live="polite">
              {match.workspace.repoName} · {name}{' '}
              {match.workspace.hostLabel && ` · ${match.workspace.hostLabel}`}
            </span>
            <span className="ml-auto hidden text-2xs text-muted-foreground @sm:block">
              {t('taskFlow.title', 'Task diagram')}
            </span>
            <CornerDownLeft />
          </Button>
        </div>
      )}
    </div>
  )
}
