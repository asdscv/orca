import { useEffect, useState } from 'react'
import {
  Folder,
  FolderGit2,
  GitBranch,
  Laptop,
  Pin,
  Plus,
  Server,
  SquareTerminal,
  Workflow
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import type {
  DashboardRevealAgentArgs,
  DashboardWorkspace
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { TaskRow } from './project-task-map'
import { terminalTarget } from './project-task-map'
import { PlanPreview } from './TaskPlan'

const pinsKey = 'orca.taskMap.pinnedProjects.v1'

function readPins(): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(pinsKey) ?? '[]')
    if (Array.isArray(ids)) {
      return new Set(ids.filter((id): id is string => typeof id === 'string'))
    }
  } catch {
    // The map also works without persistent browser storage.
  }
  return new Set()
}

export function usePinnedProjects() {
  const [pins, setPins] = useState(readPins)
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === pinsKey || event.key === null) {
        setPins(readPins())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  function toggle(projectId: string) {
    const next = new Set(pins)
    if (next.has(projectId)) {
      next.delete(projectId)
    } else {
      next.add(projectId)
    }
    setPins(next)
    try {
      localStorage.setItem(pinsKey, JSON.stringify([...next]))
    } catch {
      // Keep this window's ordering even in a read-only profile.
    }
  }
  return { pins, toggle }
}

export function ProjectPin({
  name,
  pinned,
  onToggle
}: {
  name: string
  pinned: boolean
  onToggle: () => void
}) {
  const t = useTranslate()
  const label = pinned
    ? t('taskAccess.unpin', 'Unpin {{name}}', { name })
    : t('taskAccess.pin', 'Pin {{name}}', { name })
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon-xs"
          variant={pinned ? 'secondary' : 'ghost-muted-inset'}
          aria-label={label}
          aria-pressed={pinned}
          onClick={onToggle}
        >
          <Pin fill={pinned ? 'currentColor' : 'none'} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

type Props = {
  row: TaskRow
  active: boolean
  pinned: boolean
  onTogglePin: () => void
  onInspect: (key: string) => void
  onRevealTab: (args: DashboardRevealAgentArgs) => void
  onNewTask?: (workspace: DashboardWorkspace) => void
  onOpenWorkspace?: (workspace: DashboardWorkspace) => void
}

export function QuickProject({
  row,
  active,
  pinned,
  onTogglePin,
  onInspect,
  onRevealTab,
  onNewTask,
  onOpenWorkspace
}: Props) {
  const t = useTranslate()
  const { workspace: w, tabs, key } = row
  const git = w.workspaceKind === 'worktree'
  const ProjectIcon = git ? FolderGit2 : Folder
  const Host = w.hostKind === 'local' ? Laptop : Server
  const tab = tabs[0]
  const title =
    w.taskTitle ||
    (w.worktreeName !== w.repoName && w.worktreeName !== w.branch ? w.worktreeName : null)
  const host =
    w.hostLabel || (w.hostKind === 'local' ? t('taskMap.local', 'Local') : w.hostKind.toUpperCase())
  return (
    <section
      aria-label={w.repoName}
      className="mb-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border bg-card p-3 @2xl:grid-cols-[minmax(0,1fr)_auto_auto]"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <div className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-muted @sm:flex">
          <ProjectIcon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1">
            <h3 className="truncate text-sm font-semibold" title={w.repoName}>
              {w.repoName}
            </h3>
            <ProjectPin name={w.repoName} pinned={pinned} onToggle={onTogglePin} />
            {active && (
              <span className="truncate text-2xs text-muted-foreground">
                {t('taskMap.active', 'Current project')}
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {w.branch && (
              <span className="flex min-w-0 items-center gap-1 font-mono">
                <GitBranch className="size-3 shrink-0" />
                <span className="truncate">{w.branch}</span>
              </span>
            )}
            {title && <span className="truncate">{title}</span>}
            <span className="flex min-w-0 items-center gap-1">
              <Host className="size-3 shrink-0" />
              <span className="truncate">{host}</span>
            </span>
          </div>
          {row.plan && <PlanPreview plan={row.plan} />}
        </div>
      </div>
      <div className="col-span-full row-start-2 flex min-w-0 flex-wrap items-center gap-1.5 @2xl:col-span-1 @2xl:col-start-2 @2xl:row-start-1">
        {tab ? (
          <Button
            size="sm"
            variant="outline"
            title={tab.title || undefined}
            aria-label={t('taskAccess.openTab', 'Open terminal {{name}}', {
              name: tab.title || w.repoName
            })}
            onClick={() => onRevealTab(terminalTarget(w, tab.id))}
          >
            <SquareTerminal />
            {t('taskAccess.terminal', 'Open terminal')}
          </Button>
        ) : (
          onOpenWorkspace && (
            <Button size="sm" variant="outline" onClick={() => onOpenWorkspace(w)}>
              <ProjectIcon />
              {t('taskFlow.open', 'Open workspace')}
            </Button>
          )
        )}
        <Button
          variant="ghost-inset"
          size="sm"
          aria-label={t('taskFlow.inspect', 'Task diagram for {{name}}', { name: w.repoName })}
          onClick={() => onInspect(key)}
        >
          <Workflow />
          {t('taskFlow.title', 'Task diagram')}
        </Button>
      </div>
      {git && onNewTask && (
        <Button
          className="col-start-2 row-start-1 @2xl:col-start-3"
          variant="ghost-muted-inset"
          size="sm"
          onClick={() => onNewTask(w)}
        >
          <Plus />
          {t('taskMap.newTask', 'New task')}
        </Button>
      )}
    </section>
  )
}
