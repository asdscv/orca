import { ArrowUpRight, CornerDownRight, Folder, GitBranch, Laptop, Server } from 'lucide-react'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { getIntlLocaleForCopy } from '@/i18n/i18n'
import { formatUiShortTimeAgo } from '@/i18n/short-time-ago'
import { translateWorkspaceBoardStatusLabel } from '@/components/sidebar/workspace-status/presentation/workspace-board-status-label'
import { cn } from '@/lib/class-names'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import {
  dashboardCardDisplayState,
  type DashboardCard,
  type DashboardWorkspace
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { dashboardBucketLabel } from '../dashboard-bucket-label'
import type { TaskRow } from './project-task-map'
import { PlanPreview } from './TaskPlan'

export type TaskMapActions = {
  onOpenTerminal: (card: DashboardCard) => void
  onOpenWorkspace?: (workspace: DashboardWorkspace) => void
}

export function taskName(card: DashboardCard): string {
  return (
    card.task ||
    card.lastUserMessage ||
    card.conversationName ||
    formatAgentTypeLabel(card.agentType)
  )
}

export function SessionNode({
  card,
  parent,
  now,
  onOpenTerminal
}: Pick<TaskMapActions, 'onOpenTerminal'> & {
  card: DashboardCard
  parent?: DashboardCard
  now: number
}) {
  const t = useTranslate()
  const name = taskName(card)
  const detail = card.askSummary || card.lastAgentMessage
  return (
    <Button
      variant="outline"
      className="h-auto w-full min-w-0 flex-col items-stretch text-left whitespace-normal"
      onClick={() => onOpenTerminal(card)}
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-1.5 text-xs">
          <AgentTypeIcon agentType={card.agentType} size={14} />
          <span className="truncate">{formatAgentTypeLabel(card.agentType)}</span>
          <span className="ml-auto flex shrink-0 items-center gap-1 text-2xs text-muted-foreground">
            <span aria-hidden="true">
              <AgentStateDot state={dashboardCardDisplayState(card)} unread={card.unseen} />
            </span>
            {dashboardBucketLabel(card.bucket, t)}
          </span>
        </span>
        {parent ? (
          <span className="flex min-w-0 items-center gap-1 text-2xs text-muted-foreground">
            <CornerDownRight className="size-3" />
            <span className="truncate">
              {t('taskMap.from', 'From {{name}}', { name: taskName(parent) })}
            </span>
          </span>
        ) : null}
        <span className="line-clamp-2 text-[13px] wrap-anywhere">{name}</span>
        {card.stateChangedAt > 0 && (
          <span className="text-2xs font-normal text-muted-foreground">
            {now - card.stateChangedAt < 60_000
              ? t('taskMap.now', 'Just updated')
              : t('taskMap.changed', 'Status changed {{age}} ago', {
                  age: formatUiShortTimeAgo(
                    card.stateChangedAt,
                    getIntlLocaleForCopy('taskMap.changed'),
                    now
                  )
                })}
          </span>
        )}
        {detail && detail !== name ? (
          <span
            className={cn(
              'line-clamp-2 text-xs font-normal wrap-anywhere',
              card.askSummary ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {detail}
          </span>
        ) : null}
        {card.subagents?.length ? (
          <span className="ml-1 flex flex-col border-l pl-2">
            {card.subagents.map((child) => (
              <span
                className="flex min-w-0 items-center gap-1 py-0.5 text-xs font-normal"
                key={child.id}
              >
                <AgentStateDot state={child.failed ? 'failed' : child.dotState} />
                <span className="truncate">{child.name}</span>
              </span>
            ))}
          </span>
        ) : null}
      </span>
    </Button>
  )
}

export function WorkspaceNode({
  row,
  onOpenWorkspace
}: Pick<TaskMapActions, 'onOpenWorkspace'> & { row: TaskRow }) {
  const t = useTranslate()
  const w = row.workspace
  const local = w.hostKind === 'local'
  const HostIcon = local ? Laptop : Server
  const host = w.hostLabel || (local ? t('taskMap.local', 'Local') : w.hostKind.toUpperCase())
  const title = w.taskTitle || w.worktreeName
  const sameBranch = w.branch === title
  const body = (
    <span className="flex min-w-0 flex-col gap-1.5">
      {row.parent ? (
        <span className="flex items-center gap-1 text-2xs text-muted-foreground">
          <CornerDownRight className="size-3" />
          <span className="truncate">
            {t('taskMap.from', 'From {{name}}', { name: row.parent.worktreeName })}
          </span>
        </span>
      ) : null}
      <span className="flex min-w-0 items-center gap-1.5">
        {sameBranch && <GitBranch className="size-3.5 text-muted-foreground" />}
        <span
          className={cn(
            'line-clamp-2 text-[13px] font-semibold wrap-anywhere',
            sameBranch && 'font-mono'
          )}
        >
          {title}
        </span>
        {onOpenWorkspace ? (
          <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground" />
        ) : null}
      </span>
      {(!sameBranch || w.review) && (
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-normal text-muted-foreground">
          {!sameBranch && (
            <>
              {w.workspaceKind === 'folder' ? (
                <Folder className="size-3" />
              ) : (
                <GitBranch className="size-3" />
              )}
              <span className="truncate font-mono">
                {w.branch ||
                  (w.workspaceKind === 'folder'
                    ? t('taskMap.folder', 'Folder')
                    : t('taskMap.noBranch', 'No branch'))}
              </span>
            </>
          )}
          {w.review ? (
            <span className="shrink-0">
              #{w.review.number} · {w.review.state}
            </span>
          ) : null}
        </span>
      )}
      <span className="flex items-center gap-1.5 text-2xs font-normal text-muted-foreground">
        <HostIcon className="size-3" />
        <span className="truncate">{host}</span>
        {w.workspaceStatusLabel && (
          <span className="ml-auto truncate">
            {translateWorkspaceBoardStatusLabel(
              { id: w.workspaceStatusId ?? '', label: w.workspaceStatusLabel },
              t
            )}
          </span>
        )}
      </span>
      {row.plan && <PlanPreview plan={row.plan} />}
    </span>
  )
  return onOpenWorkspace ? (
    <Button
      className="h-auto min-w-0 w-full flex-col items-stretch text-left whitespace-normal"
      variant="outline"
      onClick={() => onOpenWorkspace(w)}
    >
      {body}
    </Button>
  ) : (
    <div className="min-w-0 rounded-xl border bg-card px-3 py-2.5 shadow-xs">{body}</div>
  )
}
