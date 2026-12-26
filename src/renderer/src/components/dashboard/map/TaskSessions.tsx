import { useState } from 'react'
import {
  ArrowUpRight,
  Bot,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  MessagesSquare,
  SquareTerminal
} from 'lucide-react'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { getIntlLocaleForCopy } from '@/i18n/i18n'
import { uiDateTimeFormat } from '@/i18n/ui-intl-formatters'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import {
  dashboardCardDisplayState,
  type DashboardCard,
  type DashboardRevealAgentArgs
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { dashboardBucketLabel } from '../dashboard-bucket-label'
import { taskName, type TaskMapActions } from './TaskMapNodes'
import { orderedSessions } from './task-flow-model'
import type { TaskRow } from './project-task-map'
import { terminalTarget } from './project-task-map'

type Props = Pick<TaskMapActions, 'onOpenTerminal'> & {
  task: TaskRow
  initialPaneKey?: string
  onRevealTab: (args: DashboardRevealAgentArgs) => void
}

function AgentSteps({
  card,
  onOpenTerminal
}: Pick<Props, 'onOpenTerminal'> & { card: DashboardCard }) {
  const t = useTranslate()
  const time = (epoch: number) =>
    uiDateTimeFormat(
      { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
      getIntlLocaleForCopy('taskFlow.started')
    ).format(epoch)
  const prompt = card.lastUserMessage || card.task || card.conversationName
  const stamp = card.finishedAt || card.stateChangedAt
  return (
    <div className="ml-3 min-w-0 border-l pl-4">
      {card.startedAt > 0 && (
        <div className="relative py-2 text-2xs text-muted-foreground">
          <span className="absolute top-3 -left-5 size-2 rounded-full border bg-card" />
          {t('taskFlow.started', 'Started')} · {time(card.startedAt)}
        </div>
      )}
      {prompt && <Step label={t('taskFlow.request', 'Latest request')} body={prompt} />}
      {card.lastAgentMessage && card.lastAgentMessage !== card.askSummary && (
        <Step label={t('taskFlow.reply', 'Latest response')} body={card.lastAgentMessage} />
      )}
      {card.askSummary && (
        <Step label={t('taskFlow.decision', 'Your decision')} body={card.askSummary} />
      )}
      {card.subagents?.length ? (
        <div className="relative py-2">
          <span className="absolute top-4 -left-4 w-3 border-t" />
          <span className="flex items-center gap-1 text-xs font-medium">
            <Bot className="size-3.5" />
            {t('taskFlow.subagents', 'Subagents')} · {card.subagents.length}
          </span>
          <div className="ml-1.5 border-l pl-3">
            {card.subagents.map((child) => (
              <div
                className="relative flex min-w-0 items-center gap-1.5 pt-2 text-xs"
                key={child.id}
              >
                <span className="absolute top-4 -left-3 w-2 border-t" />
                <AgentStateDot state={child.failed ? 'failed' : child.dotState} />
                <span className="truncate">{child.name}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div className="relative flex flex-wrap items-center gap-1.5 py-2 text-xs">
        <span className="absolute top-4 -left-4 w-3 border-t" />
        <AgentStateDot state={dashboardCardDisplayState(card)} />
        <span className="font-medium">{dashboardBucketLabel(card.bucket, t)}</span>
        {stamp > 0 && <span className="text-2xs text-muted-foreground">{time(stamp)}</span>}
      </div>
      <Button variant="outline" size="sm" className="w-full" onClick={() => onOpenTerminal(card)}>
        <MessagesSquare />
        {t('taskFlow.session', 'Open session')}
        <ArrowUpRight />
      </Button>
    </div>
  )
}

function Step({ label, body }: { label: string; body: string }) {
  const [open, setOpen] = useState(false)
  const t = useTranslate()
  return (
    <div className="relative py-2">
      <span className="absolute top-4 -left-4 w-3 border-t" />
      <div className="rounded-lg border bg-card p-2.5">
        <div className="text-2xs font-medium text-muted-foreground">{label}</div>
        <p className="mt-1 text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {open ? body : body.slice(0, 180)}
          {!open && body.length > 180 ? '…' : null}
        </p>
        {body.length > 180 && (
          <Button
            variant="ghost-muted-inset"
            size="xs"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? t('taskFlow.less', 'Show less') : t('taskFlow.more', 'Show more')}
          </Button>
        )}
      </div>
    </div>
  )
}

export function TaskSessions({ task, initialPaneKey, onOpenTerminal, onRevealTab }: Props) {
  const t = useTranslate()
  const [pane, setPane] = useState<string | false | undefined>(initialPaneKey)
  const agents = orderedSessions(task.agents)
  const focused =
    pane === false
      ? undefined
      : (agents.find((row) => row.card.paneKey === pane)?.card ??
        agents.find((row) => row.card.bucket === 'attention')?.card ??
        agents[0]?.card)
  const { workspace, tabs } = task
  return (
    <section className="min-w-0">
      <div className="ml-5 h-5 border-l" />
      <h4 className="mb-2 flex h-6 items-center gap-2 text-xs font-semibold">
        <SquareTerminal className="size-4" />
        {t('taskFlow.sessions', 'Sessions')}
        <span className="font-normal text-muted-foreground">{agents.length + tabs.length}</span>
      </h4>
      <div className="space-y-2">
        {!agents.length && !tabs.length && (
          <p className="text-xs text-muted-foreground">{t('taskMap.noAgent', 'No sessions')}</p>
        )}
        {agents.map(({ card, depth }) => {
          const selected = card.paneKey === focused?.paneKey
          return (
            <div key={card.paneKey} style={{ marginInlineStart: Math.min(3, depth) * 12 }}>
              <Button
                variant={selected ? 'secondary' : 'outline'}
                aria-expanded={selected}
                size="sm"
                className="h-auto w-full min-w-0 justify-start text-left"
                onClick={() => setPane(selected ? false : card.paneKey)}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
                  <span className="flex items-center gap-1.5 text-2xs">
                    {depth > 0 && <CornerDownRight className="size-3.5" />}
                    <AgentTypeIcon agentType={card.agentType} size={14} />
                    {formatAgentTypeLabel(card.agentType)}
                    <span className="ml-auto flex items-center gap-1">
                      <AgentStateDot state={dashboardCardDisplayState(card)} />
                      {dashboardBucketLabel(card.bucket, t)}
                      {selected ? <ChevronDown /> : <ChevronRight />}
                    </span>
                  </span>
                  {!selected && (
                    <span className="line-clamp-2 text-xs wrap-anywhere whitespace-normal">
                      {taskName(card)}
                    </span>
                  )}
                </span>
              </Button>
              {selected && <AgentSteps card={card} onOpenTerminal={onOpenTerminal} />}
            </div>
          )
        })}
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            variant="outline"
            size="sm"
            className="w-full min-w-0 justify-start"
            onClick={() => onRevealTab(terminalTarget(workspace, tab.id))}
          >
            <SquareTerminal />
            <span className="truncate">{tab.title || t('taskMap.terminal', 'Terminal')}</span>
            <ChevronRight className="ml-auto" />
          </Button>
        ))}
      </div>
    </section>
  )
}
