import { useMemo, useState, useRef } from 'react'
import { Layers, Search, SquareTerminal, X } from 'lucide-react'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { AgentQuestionIcon } from '@/components/agent/status/AgentQuestionIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useTranslate } from '@/i18n/use-translate'
import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket,
  type DashboardSnapshot,
  type DashboardWorkspace,
  type DashboardRevealAgentArgs
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { dashboardBucketLabel } from '../dashboard-bucket-label'
import { projectTasks, projectSections, taskRows } from './project-task-map'
import { TaskFlow } from './TaskFlow'
import { taskName, type TaskMapActions } from './TaskMapNodes'
import { ProjectSection } from './ProjectSection'

type Props = TaskMapActions & {
  now: number
  onNewTask?: (workspace: DashboardWorkspace) => void
  snapshot: DashboardSnapshot
  activeRepoId?: string | null
  onRevealTab: (args: DashboardRevealAgentArgs) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
}

function MapToolbar({
  counts,
  sessionsOnly,
  toggleSessions,
  filter,
  setFilter,
  search,
  setSearch,
  searchInputRef
}: Pick<Props, 'searchInputRef'> & {
  sessionsOnly: boolean
  toggleSessions: () => void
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
        <Button
          size="xs"
          variant={sessionsOnly ? 'secondary' : 'ghost-muted-inset'}
          aria-pressed={sessionsOnly}
          onClick={toggleSessions}
        >
          <SquareTerminal />
          {t('taskMap.openSessions', 'Open sessions')}
        </Button>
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
  now,
  onNewTask,
  activeRepoId,
  onRevealTab,
  searchInputRef,
  onOpenTerminal,
  onOpenWorkspace
}: Props) {
  const t = useTranslate()
  const projects = useMemo(() => projectTasks(snapshot), [snapshot])
  const [projectId, selectProject] = useState('')
  const [focused, setFocused] = useState<{ repoId: string; key: string } | null>(null)
  const anchor = useRef<HTMLElement | null>(null)
  const rows = useMemo(() => {
    const selected = focused && projects.find((project) => project.id === focused.repoId)
    return selected ? taskRows(selected, '', null) : []
  }, [focused, projects])
  const task = rows.find((row) => row.key === focused?.key)
  const [sessionsOnly, setSessionsOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<DashboardBucket | null>(null)
  const current = projects.find((p) => p.id === projectId)
  const selectedTab = current ? `project:${current.id}` : 'overview'
  const sections = useMemo(
    () => projectSections(current ? [current] : projects, search, filter, sessionsOnly),
    [current, projects, search, filter, sessionsOnly]
  )
  const counts = { attention: 0, working: 0, done: 0, idle: 0 }
  for (const project of current ? [current] : projects) {
    for (const bucket of DASHBOARD_BUCKET_ORDER) {
      counts[bucket] += project.counts[bucket]
    }
  }
  const next = sections
    .flatMap((section) =>
      section.rows.flatMap((row) => row.agents.filter((card) => card.bucket === 'attention'))
    )
    .sort((a, b) => a.stateChangedAt - b.stateChangedAt)[0]
  const byPane = useMemo(
    () => new Map(snapshot.cards.map((card) => [card.paneKey, card])),
    [snapshot]
  )
  const reset = () => {
    setFilter(null)
    setSearch('')
    setSessionsOnly(false)
  }
  if (!projects.length) {
    return (
      <p className="m-auto p-6 text-sm text-muted-foreground">
        {t('taskMap.empty', 'Add a project in the sidebar to see its tasks.')}
      </p>
    )
  }
  return (
    <Tabs
      value={selectedTab}
      onValueChange={(id) => {
        setFocused(null)
        selectProject(id === 'overview' ? '' : id.slice('project:'.length))
        reset()
      }}
      className="@container min-h-0 flex-1"
    >
      <div className="scrollbar-sleek shrink-0 overflow-x-auto px-3 pt-3 pb-1">
        <TabsList aria-label={t('taskMap.projects', 'Projects')} size="sm">
          <TabsTrigger value="overview" className="shrink-0">
            <Layers />
            {t('taskMap.all', 'All projects')}
            <span className="text-2xs tabular-nums">{projects.length}</span>
          </TabsTrigger>
          {projects.map((project) => (
            <TabsTrigger
              key={project.id}
              value={`project:${project.id}`}
              className="max-w-60 shrink-0"
            >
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
      <TabsContent value={selectedTab} key={selectedTab} className="flex min-h-0 flex-1 flex-col">
        {task && (
          <TaskFlow
            key={task.key}
            task={task}
            rows={rows}
            onOpenWorkspace={onOpenWorkspace}
            onOpenTerminal={onOpenTerminal}
            onRevealTab={onRevealTab}
            onSelect={(row) => setFocused({ repoId: row.workspace.repoId, key: row.key })}
            onBack={() => {
              setFocused(null)
              requestAnimationFrame(() => {
                if (anchor.current?.isConnected) {
                  anchor.current.focus({ preventScroll: true })
                }
              })
            }}
          />
        )}
        <div className={task ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
          <MapToolbar
            counts={counts}
            sessionsOnly={sessionsOnly}
            toggleSessions={() => setSessionsOnly((value) => !value)}
            filter={filter}
            setFilter={setFilter}
            search={search}
            setSearch={setSearch}
            searchInputRef={searchInputRef}
          />
          <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto bg-muted/20">
            <div className="mx-auto max-w-5xl px-4 py-4">
              {next && !filter && (
                <div className="mb-4 flex min-w-0 items-center gap-2 rounded-lg border bg-card p-2">
                  <AgentQuestionIcon className="size-4 shrink-0" />
                  <span className="shrink-0 text-xs font-medium">
                    {t('taskMap.todos', 'Next up')}
                  </span>
                  <Button
                    variant="ghost-inset"
                    size="sm"
                    className="min-w-0 flex-1 justify-start"
                    onClick={() => onOpenTerminal(next)}
                  >
                    <span className="truncate">
                      {next.repoName} · {next.askSummary || taskName(next)}
                    </span>
                  </Button>
                </div>
              )}
              {sections.map((section) => (
                <ProjectSection
                  key={section.project.id}
                  section={section}
                  now={now}
                  active={activeRepoId === section.project.id}
                  byPane={byPane}
                  onRevealTab={onRevealTab}
                  onOpenWorkspace={onOpenWorkspace}
                  onOpenTerminal={onOpenTerminal}
                  onNewTask={onNewTask}
                  onInspect={(key) => {
                    anchor.current =
                      document.activeElement instanceof HTMLElement ? document.activeElement : null
                    setFocused({ repoId: section.project.id, key })
                  }}
                />
              ))}
              {!sections.length && (
                <div className="flex flex-col items-center gap-3 py-12 text-xs text-muted-foreground">
                  {t('taskMap.noMatch', 'No matching tasks')}
                  <Button variant="outline" size="sm" onClick={reset}>
                    {t('taskMap.reset', 'Reset filters')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}
