import { useMemo, useState } from 'react'
import { ArrowUpRight, Folder, Search, SquareTerminal, X } from 'lucide-react'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { AgentQuestionIcon } from '@/components/agent/status/AgentQuestionIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket,
  type DashboardSnapshot,
  type DashboardRevealAgentArgs
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { dashboardBucketLabel } from '../dashboard-bucket-label'
import { projectTasks, taskRows } from './project-task-map'
import { SessionNode, WorkspaceNode, type TaskMapActions } from './TaskMapNodes'

type Props = TaskMapActions & {
  snapshot: DashboardSnapshot
  activeRepoId?: string | null
  onRevealTab: (args: DashboardRevealAgentArgs) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
}

function MapToolbar({
  counts,
  filter,
  setFilter,
  search,
  setSearch,
  searchInputRef
}: Pick<Props, 'searchInputRef'> & {
  counts: Record<DashboardBucket, number>
  filter: DashboardBucket | null
  setFilter: (bucket: DashboardBucket | null) => void
  search: string
  setSearch: (search: string) => void
}) {
  const t = useTranslate()
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
      <div className="relative min-w-36 flex-1">
        <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
        <Input
          ref={searchInputRef}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('taskMap.search', 'Find a task, branch or agent')}
          aria-label={t('taskMap.search', 'Find a task, branch or agent')}
          density="compact"
          inset="leadingIcon"
          adornment="trailing"
          className="h-8"
        />
        {search && (
          <Button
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
        {DASHBOARD_BUCKET_ORDER.map((bucket) => (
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
            {dashboardBucketLabel(bucket, t)} <span className="tabular-nums">{counts[bucket]}</span>
          </Button>
        ))}
      </div>
    </div>
  )
}

export function ProjectTaskMap({
  snapshot,
  activeRepoId,
  onRevealTab,
  searchInputRef,
  onOpenTerminal,
  onOpenWorkspace
}: Props) {
  const t = useTranslate()
  const projects = useMemo(() => projectTasks(snapshot), [snapshot])
  const [projectId, selectProject] = useState(activeRepoId ?? '')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<DashboardBucket | null>(null)
  const current =
    projects.find((p) => p.id === projectId) ??
    projects.find((p) => p.nodes.some((node) => node.workspace.workspaceKind === 'worktree')) ??
    projects[0]
  const rows = useMemo(
    () => (current ? taskRows(current, search, filter) : []),
    [current, search, filter]
  )
  const byPane = useMemo(
    () => new Map(snapshot.cards.map((card) => [card.paneKey, card])),
    [snapshot]
  )
  const reset = () => {
    setFilter(null)
    setSearch('')
  }
  if (!current) {
    return (
      <p className="m-auto p-6 text-sm text-muted-foreground">
        {t('taskMap.empty', 'Add a project in the sidebar to see its tasks.')}
      </p>
    )
  }
  return (
    <Tabs
      value={current.id}
      onValueChange={(id) => {
        selectProject(id)
        reset()
      }}
      className="@container min-h-0 flex-1"
    >
      <div className="scrollbar-sleek shrink-0 overflow-x-auto px-3 pt-3 pb-1">
        <TabsList aria-label={t('taskMap.projects', 'Projects')} size="sm">
          {projects.map((project) => (
            <TabsTrigger key={project.id} value={project.id} className="max-w-60 shrink-0">
              <span className="truncate">{project.name}</span>
              {projects.some((p) => p.id !== project.id && p.name === project.name) ? (
                <span className="truncate text-2xs text-muted-foreground">
                  {[...project.hosts].join(' · ')}
                </span>
              ) : null}
              {project.counts.attention > 0 ? (
                <span className="flex items-center gap-1">
                  <AgentQuestionIcon className="size-3" />
                  {project.counts.attention}
                </span>
              ) : (
                <span className="text-2xs text-muted-foreground tabular-nums">
                  {project.nodes.length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={current.id} key={current.id} className="flex min-h-0 flex-1 flex-col">
        <MapToolbar
          counts={current.counts}
          filter={filter}
          setFilter={setFilter}
          search={search}
          setSearch={setSearch}
          searchInputRef={searchInputRef}
        />
        <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto bg-muted/20">
          <div className="mx-auto max-w-5xl px-4 py-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
              <Folder className="size-4" />
              <span className="truncate">{current.name}</span>
              <span className="shrink-0 text-2xs font-normal text-muted-foreground">
                {t('taskMap.summary', '{{spaces}} workspaces · {{sessions}} agents', {
                  spaces: rows.length,
                  sessions: rows.reduce((count, row) => count + row.agents.length, 0)
                })}
              </span>
            </div>
            {rows.map((row) => (
              <div
                key={row.key}
                className="relative ml-2 pb-3 pl-5 before:absolute before:top-0 before:bottom-0 before:left-0 before:border-l last:before:bottom-auto last:before:h-6"
              >
                <div className="absolute top-6 left-0 w-5 border-t" />
                <div
                  className="relative grid min-w-0 items-start gap-2 @xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @xl:gap-7"
                  style={{ marginInlineStart: Math.min(row.depth, 3) * 12 }}
                >
                  {row.depth > 0 && (
                    <div
                      className="absolute top-6 right-full border-t"
                      style={{ width: Math.min(row.depth, 3) * 12 }}
                    />
                  )}
                  <WorkspaceNode row={row} onOpenWorkspace={onOpenWorkspace} />
                  {row.agents.length || row.tabs.length ? (
                    <div className="relative ml-3 flex min-w-0 flex-col gap-2 @xl:ml-0">
                      {[...row.agents, ...row.tabs].map((card, index) => (
                        <div
                          key={'paneKey' in card ? card.paneKey : card.id}
                          className="relative min-w-0"
                        >
                          <span
                            aria-hidden
                            className={cn(
                              'absolute top-6 right-full w-2 border-t @xl:w-3.5',
                              index === 0 && '@xl:w-7'
                            )}
                          />
                          <span
                            aria-hidden
                            className={cn(
                              'absolute right-[calc(100%+0.5rem)] border-l @xl:right-[calc(100%+0.875rem)]',
                              index === 0 ? '-top-2 @xl:top-6' : '-top-2',
                              index === row.agents.length + row.tabs.length - 1
                                ? 'h-8'
                                : 'bottom-0',
                              row.agents.length + row.tabs.length === 1 && '@xl:hidden'
                            )}
                          />
                          {'paneKey' in card ? (
                            <SessionNode
                              card={card}
                              parent={
                                card.parentPaneKey ? byPane.get(card.parentPaneKey) : undefined
                              }
                              onOpenTerminal={onOpenTerminal}
                            />
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="min-h-12 w-full min-w-0 justify-start"
                              onClick={() =>
                                onRevealTab({
                                  repoId: row.workspace.repoId,
                                  worktreeId: row.workspace.worktreeId,
                                  executionHostId: row.workspace.executionHostId,
                                  tabId: card.id,
                                  leafId: null
                                })
                              }
                            >
                              <SquareTerminal className="size-4 text-muted-foreground" />
                              <span className="truncate">
                                {card.title || t('taskMap.terminal', 'Terminal')}
                              </span>
                              <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="relative hidden items-center gap-2 pt-4 text-2xs text-muted-foreground @xl:flex">
                      <span className="absolute top-6 right-[calc(100%+0.5rem)] w-5 border-t border-dashed" />
                      {t('taskMap.noAgent', 'No sessions')}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {!rows.length && (
              <div className="flex flex-col items-center gap-3 py-12 text-xs text-muted-foreground">
                {t('taskMap.noMatch', 'No matching tasks')}
                <Button variant="outline" size="sm" onClick={reset}>
                  {t('taskMap.reset', 'Reset filters')}
                </Button>
              </div>
            )}
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}
