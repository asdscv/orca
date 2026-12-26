import { useMemo, useState, useRef } from 'react'
import { Layers, Pin } from 'lucide-react'
import { MapToolbar } from './MapToolbar'
import { usePinnedProjects } from './QuickProject'
import { AgentQuestionIcon } from '@/components/agent/status/AgentQuestionIcon'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useTranslate } from '@/i18n/use-translate'
import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket,
  type DashboardSnapshot,
  type DashboardWorkspace,
  type DashboardRevealAgentArgs
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import {
  orderProjects,
  projectTasks,
  projectSections,
  taskRows,
  type TaskPlans
} from './project-task-map'
import { createTaskMapSession } from './task-map-session'
import { TaskFlow } from './TaskFlow'
import type { TaskMapActions } from './TaskMapNodes'
import { WaitingSessions } from './WaitingSessions'
import { ProjectSection } from './ProjectSection'

type Props = TaskMapActions & {
  now: number
  onNewTask?: (workspace: DashboardWorkspace) => void
  snapshot: DashboardSnapshot
  plans?: TaskPlans
  activeRepoId?: string | null
  onRevealTab: (args: DashboardRevealAgentArgs) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
}

export function ProjectTaskMap({
  snapshot,
  plans,
  now,
  onNewTask,
  activeRepoId,
  onRevealTab,
  searchInputRef,
  onOpenTerminal,
  onOpenWorkspace
}: Props) {
  const t = useTranslate()
  const [session] = useState(createTaskMapSession)
  const { pins, toggle } = usePinnedProjects()
  const projects = useMemo(
    () => orderProjects(projectTasks(snapshot, plans), pins),
    [snapshot, plans, pins]
  )
  const duplicateNames = useMemo(() => {
    const seen = new Set<string>()
    const duplicates = new Set<string>()
    for (const project of projects) {
      if (seen.has(project.name)) {
        duplicates.add(project.name)
      }
      seen.add(project.name)
    }
    return duplicates
  }, [projects])
  const [projectId, selectProject] = useState('')
  const [focused, setFocused] = useState<{ repoId: string; key: string; paneKey?: string } | null>(
    null
  )
  const anchor = useRef<HTMLElement | null>(null)
  const rows = useMemo(() => {
    const selected = focused && projects.find((project) => project.id === focused.repoId)
    return selected ? taskRows(selected, '', null) : []
  }, [focused, projects])
  const task = rows.find((row) => row.key === focused?.key)
  const [sessionsOnly, setSessionsOnly] = useState(false)
  const [pendingOnly, setPendingOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<DashboardBucket | null>(null)
  const current = projects.find((p) => p.id === projectId)
  const selectedTab = current ? `project:${current.id}` : 'overview'
  const sections = useMemo(
    () =>
      projectSections(current ? [current] : projects, search, filter, sessionsOnly, {
        pins,
        pendingOnly
      }),
    [current, projects, search, filter, sessionsOnly, pins, pendingOnly]
  )
  const counts = { attention: 0, working: 0, done: 0, idle: 0 }
  let pendingCount = 0
  for (const project of current ? [current] : projects) {
    for (const node of project.nodes) {
      if (node.plan) {
        pendingCount += node.plan.total - node.plan.completed
      }
    }
    for (const bucket of DASHBOARD_BUCKET_ORDER) {
      counts[bucket] += project.counts[bucket]
    }
  }
  const waiting = sections
    .flatMap((section) =>
      section.rows.flatMap((row) => row.agents.filter((card) => card.bucket === 'attention'))
    )
    .sort((a, b) => (a.stateChangedAt || Infinity) - (b.stateChangedAt || Infinity))
  const byPane = useMemo(
    () => new Map(snapshot.cards.map((card) => [card.paneKey, card])),
    [snapshot]
  )
  const inspect = (repoId: string, key: string) => {
    anchor.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const agents = sections
      .find((section) => section.project.id === repoId)
      ?.rows.find((row) => row.key === key)?.agents
    setFocused({ repoId, key, paneKey: agents?.length === 1 ? agents[0].paneKey : undefined })
  }
  const reset = () => {
    setFilter(null)
    setSearch('')
    setSessionsOnly(false)
    setPendingOnly(false)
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
              {pins.has(project.id) && <Pin className="size-3" />}
              <span className="truncate">{project.name}</span>
              {duplicateNames.has(project.name) ? (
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
            session={session}
            task={task}
            initialPaneKey={focused?.paneKey}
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
            results={search.trim() ? sections.flatMap((section) => section.rows) : []}
            onInspect={(row) => inspect(row.workspace.repoId, row.key)}
            counts={counts}
            showSessions={(current ? [current] : projects).some((project) =>
              project.nodes.some(
                (node) => !node.agents.length && !node.workspace.terminalTabs?.length
              )
            )}
            pendingCount={pendingCount}
            pendingOnly={pendingOnly}
            togglePending={() => setPendingOnly((value) => !value)}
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
              {waiting.length > 0 && (
                <WaitingSessions cards={waiting} onOpenTerminal={onOpenTerminal} />
              )}
              {sections.map((section) => (
                <ProjectSection
                  key={section.project.id}
                  section={section}
                  pinned={pins.has(section.project.id)}
                  onTogglePin={() => toggle(section.project.id)}
                  now={now}
                  active={activeRepoId === section.project.id}
                  byPane={byPane}
                  onRevealTab={onRevealTab}
                  onOpenWorkspace={onOpenWorkspace}
                  onOpenTerminal={onOpenTerminal}
                  onNewTask={onNewTask}
                  onInspect={(key) => inspect(section.project.id, key)}
                />
              ))}
              {!sections.length && (
                <div className="flex flex-col items-center gap-3 py-12 text-xs text-muted-foreground">
                  {pendingOnly && pendingCount === 0
                    ? t('taskAccess.empty', 'No steps left on your checklists.')
                    : t('taskMap.noMatch', 'No matching tasks')}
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
