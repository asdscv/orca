import { useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, FileCode2, Folder, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { FileComparison } from './task-review'
import {
  groupTaskFiles,
  type ChangeFilter,
  type TaskFileEntry,
  type taskChanges
} from './task-file-groups'
import { TaskPatch } from './TaskPatch'

type Props = {
  workspace: DashboardWorkspace
  changes: ReturnType<typeof taskChanges>
  comparison?: FileComparison
  observedAt?: number
}

function fileState(entry: TaskFileEntry, t: Translate) {
  const status = 'area' in entry && entry.area === 'untracked' ? 'untracked' : entry.status
  switch (status) {
    case 'untracked':
      return t('taskFlow.untracked', 'Untracked')
    case 'added':
      return t('taskFlow.added', 'Added')
    case 'deleted':
      return t('taskFlow.deleted', 'Deleted')
    case 'renamed':
      return t('taskFlow.renamed', 'Renamed')
    case 'copied':
      return t('taskFlow.copied', 'Copied')
    case 'modified':
      return t('taskFlow.modified', 'Modified')
  }
}

export function TaskChangeTree({ workspace, changes, comparison, observedAt }: Props) {
  const t = useTranslate()
  const [query, search] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const [area, filterBy] = useState<ChangeFilter | null>(null)
  const filter = area && changes[area] ? area : null
  const filters: { key: ChangeFilter; label: string }[] = [
    {
      key: 'conflicts',
      label: t('taskFlow.conflicts', '{{count}} conflicts', { count: changes.conflicts })
    },
    { key: 'staged', label: t('taskFlow.index', '{{count}} staged', { count: changes.staged }) },
    {
      key: 'untracked',
      label: t('taskAccess.newFiles', '{{count}} untracked', { count: changes.untracked })
    }
  ]
  const [selectedFolder, setFolder] = useState<string | null>(null)
  const folders = changes.folders.slice(0, 4)
  const folder =
    folders.length > 1 && folders.some(([name]) => name === selectedFolder) ? selectedFolder : null
  const [limit, show] = useState(32)
  const [picked, pick] = useState<string | null>(null)
  const { groups, remaining, total } = useMemo(
    () => groupTaskFiles(changes.files, query, limit, folder, filter),
    [changes.files, query, limit, folder, filter]
  )
  function resetSelection() {
    pick(null)
    show(32)
  }
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-muted-foreground tabular-nums">
        <span aria-live="polite">
          {filter || query || folder
            ? t('taskAccess.fileCount', '{{count}} of {{total}} files', {
                count: total,
                total: changes.files.length
              })
            : t('taskFlow.files', '{{count}} files', { count: changes.files.length })}
        </span>
        {filters.map(
          ({ key, label }) =>
            changes[key] > 0 && (
              <Button
                key={key}
                size="xs"
                variant={filter === key ? 'secondary' : 'ghost-muted-inset'}
                aria-pressed={filter === key}
                onClick={() => {
                  filterBy(filter === key ? null : key)
                  resetSelection()
                }}
              >
                <span className={key === 'conflicts' ? 'text-destructive' : undefined}>
                  {label}
                </span>
              </Button>
            )
        )}
        {(filter || folder) && (
          <Button
            data-task-file-filter-clear=""
            variant="ghost-muted-inset"
            size="xs"
            onClick={() => {
              filterBy(null)
              setFolder(null)
              resetSelection()
            }}
          >
            <X />
            {t('taskAccess.clearFilters', 'Reset filters')}
          </Button>
        )}
      </div>
      {folders.length > 1 && (
        <div
          className="grid grid-cols-2 gap-1"
          role="group"
          aria-label={t('taskFlow.byFolder', 'Files by folder')}
        >
          {folders.map(([name, count]) => (
            <Button
              variant={folder === name ? 'secondary' : 'outline'}
              size="xs"
              className="h-auto min-w-0 justify-start"
              aria-pressed={folder === name}
              onClick={() => {
                setFolder(folder === name ? null : name)
                resetSelection()
              }}
              key={name}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
                <span className="flex min-w-0 items-center gap-1 text-2xs">
                  <span className="truncate font-mono">{name}</span>
                  <span className="ml-auto tabular-nums">{count}</span>
                </span>
                <span className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-muted-foreground"
                    style={{ width: `${(count * 100) / changes.files.length}%` }}
                  />
                </span>
              </span>
            </Button>
          ))}
        </div>
      )}
      {(changes.files.length > 5 || query) && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2 size-3.5 text-muted-foreground" />
          <Input
            ref={input}
            density="compact"
            inset="leadingIcon"
            adornment="trailing"
            className="h-8"
            placeholder={t('taskFlow.findFile', 'Find a changed file')}
            aria-label={t('taskFlow.findFile', 'Find a changed file')}
            value={query}
            onChange={(e) => {
              search(e.target.value)
              resetSelection()
            }}
          />
          {query && (
            <Button
              data-task-file-search-clear=""
              size="icon-xs"
              variant="ghost-inset"
              className="absolute top-1 right-1"
              aria-label={t('dashboardPopout.search.clear', 'Clear search')}
              onClick={() => {
                search('')
                resetSelection()
                input.current?.focus()
              }}
            >
              <X />
            </Button>
          )}
        </div>
      )}
      {groups.map(([folder, files]) => (
        <div className="min-w-0" key={folder}>
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <Folder className="size-3.5 shrink-0" />
            <span title={folder} className="truncate font-mono">
              {folder || '/'}
            </span>
          </div>
          <div className="ml-1.5 border-l pl-3">
            {files.map((file) => (
              <div className="relative pt-1" key={file.path}>
                <span aria-hidden className="absolute top-4 -left-3 w-3 border-t" />
                {file.entries.map((entry) => {
                  const area = 'area' in entry ? entry.area : 'commit'
                  const key = JSON.stringify([entry.path, area])
                  const selected = picked === key
                  const Toggle = selected ? ChevronDown : ChevronRight
                  const status = file.conflict
                    ? t('taskFlow.conflict', 'Conflict')
                    : fileState(entry, t)
                  const unavailable =
                    file.conflict || ('submoduleRoot' in entry && entry.submoduleRoot !== undefined)
                  return (
                    <div className="min-w-0" key={key}>
                      <Button
                        size="xs"
                        className="min-w-0 w-full justify-start"
                        variant={selected ? 'secondary' : 'ghost-inset'}
                        data-task-patch-close={selected && !unavailable ? '' : undefined}
                        aria-expanded={selected && !unavailable}
                        disabled={unavailable}
                        onClick={() => pick(selected ? null : key)}
                        title={entry.oldPath ? [entry.oldPath, entry.path].join(' → ') : entry.path}
                      >
                        {unavailable ? <FileCode2 /> : <Toggle />}
                        <span className="truncate font-mono font-normal">{file.name}</span>
                        <span className="ml-auto shrink-0 text-2xs font-normal text-muted-foreground">
                          {area === 'staged' ? t('taskFlow.staged', 'Staged') : status}
                        </span>
                        {entry.added != null && (
                          <span className="font-mono text-2xs text-[color:var(--git-decoration-added)]">
                            +{entry.added}
                          </span>
                        )}
                        {entry.removed != null && (
                          <span className="font-mono text-2xs text-[color:var(--git-decoration-deleted)]">
                            −{entry.removed}
                          </span>
                        )}
                      </Button>
                      {selected && !unavailable && (
                        <TaskPatch
                          key={observedAt}
                          entry={entry}
                          workspace={workspace}
                          comparison={comparison}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
      {!groups.length && (
        <p className="text-xs text-muted-foreground">
          {t('taskFlow.noFiles', 'No matching files')}
        </p>
      )}
      {remaining > 0 && (
        <Button size="xs" variant="outline" onClick={() => show(limit + 32)}>
          {t('taskFlow.remaining', 'Show more · {{count}} remaining', { count: remaining })}
        </Button>
      )}
    </div>
  )
}
