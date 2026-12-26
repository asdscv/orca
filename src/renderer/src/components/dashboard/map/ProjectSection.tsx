import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Folder,
  Plus,
  SquareTerminal,
  Workflow
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type {
  DashboardCard,
  DashboardRevealAgentArgs,
  DashboardWorkspace
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { SessionNode, WorkspaceNode, type TaskMapActions } from './TaskMapNodes'
import type { projectSections } from './project-task-map'
import { terminalTarget } from './project-task-map'
import { ProjectPin, QuickProject } from './QuickProject'

type Props = TaskMapActions & {
  now: number
  active: boolean
  pinned: boolean
  onTogglePin: () => void
  section: ReturnType<typeof projectSections>[number]
  byPane: Map<string, DashboardCard>
  onRevealTab: (args: DashboardRevealAgentArgs) => void
  onNewTask?: (workspace: DashboardWorkspace) => void
  onInspect: (key: string) => void
}

export function ProjectSection({
  section,
  now,
  active,
  pinned,
  onTogglePin,
  byPane,
  onOpenWorkspace,
  onOpenTerminal,
  onRevealTab,
  onInspect,
  onNewTask
}: Props) {
  const t = useTranslate()
  const [folded, toggleFolded] = useState(false)
  const { project, rows } = section
  const Toggle = folded ? ChevronRight : ChevronDown
  const target = rows.find((row) => row.workspace.workspaceKind === 'worktree')?.workspace
  const canCreate =
    target && project.nodes.every((row) => row.workspace.executionHostId === target.executionHostId)
  const only = rows.length === 1 && project.nodes.length === 1 ? rows[0] : undefined
  if (
    only &&
    !project.nodes[0].agents.length &&
    (only.workspace.terminalTabs?.length ?? 0) <= 1 &&
    !only.workspace.review
  ) {
    return (
      <QuickProject
        row={only}
        active={active}
        pinned={pinned}
        onTogglePin={onTogglePin}
        onRevealTab={onRevealTab}
        onOpenWorkspace={onOpenWorkspace}
        onInspect={onInspect}
        onNewTask={onNewTask}
      />
    )
  }
  return (
    <section className="mb-3 min-w-0" aria-label={project.name}>
      <div className="mb-2 flex flex-wrap items-center gap-1.5 border-b pb-2">
        <Button
          variant="ghost-inset"
          size="sm"
          aria-expanded={!folded}
          onClick={() => toggleFolded(!folded)}
          className="min-w-0 max-w-full justify-start"
        >
          <Toggle />
          <Folder />
          <span className="truncate font-semibold">{project.name}</span>
        </Button>
        <ProjectPin name={project.name} pinned={pinned} onToggle={onTogglePin} />
        {active && (
          <span className="text-2xs text-muted-foreground">
            {t('taskMap.active', 'Current project')}
          </span>
        )}
        <span className="text-2xs text-muted-foreground tabular-nums">
          {section.agents > 0
            ? t('taskMap.summary', '{{spaces}} workspaces · {{sessions}} agents', {
                spaces: rows.length,
                sessions: section.agents
              })
            : t('taskAccess.workspaces', '{{count}} workspaces', { count: rows.length })}
          {section.terminals > 0 && (
            <>
              {' '}
              {' · '}
              {t('taskMap.terminals', '{{count}} terminals', { count: section.terminals })}
            </>
          )}
        </span>
        {onNewTask && canCreate && target && (
          <Button className="ml-auto" size="xs" variant="outline" onClick={() => onNewTask(target)}>
            <Plus />
            {t('taskMap.newTask', 'New task')}
          </Button>
        )}
      </div>
      {!folded &&
        rows.map((row) => (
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
              <div className="flex min-w-0 flex-col items-start gap-1">
                <WorkspaceNode row={row} onOpenWorkspace={onOpenWorkspace} />
                <Button
                  size="xs"
                  variant="ghost-inset"
                  onClick={() => onInspect(row.key)}
                  aria-label={t('taskFlow.inspect', 'Task diagram for {{name}}', {
                    name: row.workspace.taskTitle || row.workspace.worktreeName
                  })}
                >
                  <Workflow />
                  {t('taskFlow.title', 'Task diagram')}
                  <ChevronRight />
                </Button>
              </div>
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
                          index === row.agents.length + row.tabs.length - 1 ? 'h-8' : 'bottom-0',
                          row.agents.length + row.tabs.length === 1 && '@xl:hidden'
                        )}
                      />
                      {'paneKey' in card ? (
                        <SessionNode
                          now={now}
                          card={card}
                          parent={card.parentPaneKey ? byPane.get(card.parentPaneKey) : undefined}
                          onOpenTerminal={onOpenTerminal}
                        />
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-12 w-full min-w-0 justify-start"
                          onClick={() => onRevealTab(terminalTarget(row.workspace, card.id))}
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
    </section>
  )
}
