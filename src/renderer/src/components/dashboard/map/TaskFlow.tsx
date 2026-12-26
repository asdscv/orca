import { useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  FolderGit2,
  GitBranch,
  GitPullRequest,
  Laptop,
  Server
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import type { DashboardRevealAgentArgs } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { taskName, type TaskMapActions } from './TaskMapNodes'
import { taskNeighbors } from './task-flow-model'
import { TaskSessions } from './TaskSessions'
import { TaskGitTrail } from './TaskGitTrail'
import { TaskPlan } from './TaskPlan'
import type { TaskMapSession } from './task-map-session'
import type { TaskRow } from './project-task-map'

type Props = TaskMapActions & {
  session: TaskMapSession
  task: TaskRow
  initialPaneKey?: string
  rows: TaskRow[]
  onRevealTab: (args: DashboardRevealAgentArgs) => void
  onSelect: (row: TaskRow) => void
  onBack: () => void
}

export function TaskFlow({
  session,
  task,
  initialPaneKey,
  rows,
  onSelect,
  onBack,
  onRevealTab,
  onOpenTerminal,
  onOpenWorkspace
}: Props) {
  const t = useTranslate()
  const back = useRef<HTMLButtonElement>(null)
  const { workspace: w } = task
  const related = taskNeighbors(rows, task)
  const index = rows.indexOf(task)
  const previous = rows[index - 1]
  const next = rows[index + 1]
  const solo = task.agents.length === 1 ? task.agents[0] : undefined
  const title =
    w.taskTitle ||
    (solo ? taskName(solo) : w.worktreeName === w.branch ? w.repoName : w.worktreeName)
  const Host = w.hostKind === 'local' ? Laptop : Server
  useEffect(() => {
    back.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2">
        <Button ref={back} data-task-flow-back="" variant="ghost-inset" size="xs" onClick={onBack}>
          <ArrowLeft />
          {t('taskFlow.back', 'Back to map')}
        </Button>
        <span className="truncate text-xs text-muted-foreground">{w.repoName}</span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {rows.length > 1 && (
            <>
              <Button
                size="icon-xs"
                variant="ghost-inset"
                disabled={!previous}
                aria-label={t('taskFlow.previous', 'Previous workspace')}
                onClick={() => onSelect(previous)}
              >
                <ChevronLeft />
              </Button>
              <span className="text-2xs text-muted-foreground tabular-nums">
                {index + 1} / {rows.length}
              </span>
              <Button
                size="icon-xs"
                variant="ghost-inset"
                disabled={!next}
                aria-label={t('taskFlow.next', 'Next workspace')}
                onClick={() => onSelect(next)}
              >
                <ChevronRight />
              </Button>
            </>
          )}
          {onOpenWorkspace && (
            <Button size="xs" variant="outline" onClick={() => onOpenWorkspace(w)}>
              {t('taskFlow.open', 'Open workspace')}
              <ArrowUpRight />
            </Button>
          )}
        </div>
      </div>
      <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto bg-muted/20">
        <div className="mx-auto max-w-5xl p-3 @xl:p-4">
          {related.parent && (
            <div className="mb-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <CornerDownRight className="size-3.5" />
              {t('taskFlow.parent', 'Parent')}
              <Button
                size="xs"
                variant="ghost-inset"
                className="min-w-0"
                onClick={() => {
                  if (related.parent) {
                    onSelect(related.parent)
                  }
                }}
              >
                <span className="truncate">{related.parent.workspace.worktreeName}</span>
              </Button>
            </div>
          )}
          <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 shadow-xs">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <FolderGit2 className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-sm font-semibold wrap-anywhere">{title}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {w.branch && (
                  <span className="flex min-w-0 items-center gap-1 font-mono">
                    <GitBranch className="size-3.5 shrink-0" />
                    <span className="truncate">{w.branch}</span>
                  </span>
                )}
                <span className="flex min-w-0 items-center gap-1">
                  <Host className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {w.hostLabel ||
                      (w.hostKind === 'local'
                        ? t('taskMap.local', 'Local')
                        : w.hostKind.toUpperCase())}
                  </span>
                </span>
                {w.review && (
                  <span className="flex items-center gap-1">
                    <GitPullRequest className="size-3.5" />#{w.review.number} · {w.review.state}
                  </span>
                )}
              </div>
            </div>
          </div>
          {related.children.length > 0 && (
            <div className="ml-5 flex flex-wrap items-center gap-1 border-l pt-2 pl-3 text-xs text-muted-foreground">
              <CornerDownRight className="size-3.5" />
              {t('taskFlow.children', 'Branches from here')}
              {related.children.map((child) => (
                <Button
                  key={child.key}
                  variant="outline"
                  size="xs"
                  className="min-w-0 max-w-full"
                  onClick={() => onSelect(child)}
                >
                  <span className="truncate">{child.workspace.worktreeName}</span>
                </Button>
              ))}
            </div>
          )}
          <div className="grid min-w-0 gap-x-5 @xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="min-w-0">
              <TaskSessions
                task={task}
                initialPaneKey={initialPaneKey}
                onOpenTerminal={onOpenTerminal}
                onRevealTab={onRevealTab}
              />
              {w.workspaceKind === 'worktree' && onOpenWorkspace && (
                <TaskPlan key={w.branch} workspace={w} session={session} />
              )}
            </div>
            {w.workspaceKind === 'worktree' && onOpenWorkspace && (
              <TaskGitTrail key={w.branch} task={task} session={session} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
