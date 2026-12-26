import { useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { AgentQuestionIcon } from '@/components/agent/status/AgentQuestionIcon'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { taskName, type TaskMapActions } from './TaskMapNodes'
import type { DashboardCard } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'

export function WaitingSessions({
  cards,
  onOpenTerminal
}: { cards: DashboardCard[] } & Pick<TaskMapActions, 'onOpenTerminal'>) {
  const t = useTranslate()
  const [paneKey, select] = useState<string | null>(null)
  const index = Math.max(
    0,
    cards.findIndex((card) => card.paneKey === paneKey)
  )
  const current = cards[index]
  if (!current) {
    return null
  }
  const move = (offset: number) =>
    select(cards[(index + offset + cards.length) % cards.length].paneKey)
  const detail = current.askSummary || current.lastAgentMessage || taskName(current)
  return (
    <section
      className="mb-3 min-w-0 rounded-xl border bg-card p-2.5"
      aria-label={t('taskMap.todos', 'Next up')}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
        <AgentQuestionIcon className="size-4 shrink-0" />
        <h3 className="font-semibold">{t('taskMap.todos', 'Next up')}</h3>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          {current.repoName} · {current.worktreeName}
        </span>
        {cards.length > 1 && (
          <div className="flex items-center gap-1">
            <Button
              size="icon-xs"
              variant="ghost-inset"
              aria-label={t('taskAccess.prevQuestion', 'Previous waiting session')}
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </Button>
            <span className="text-2xs text-muted-foreground tabular-nums">
              {index + 1} / {cards.length}
            </span>
            <Button
              size="icon-xs"
              variant="ghost-inset"
              aria-label={t('taskAccess.nextQuestion', 'Next waiting session')}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      <div className="mt-1 flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1 text-xs" aria-live="polite">
          <p className="line-clamp-2 wrap-anywhere">{detail}</p>
        </div>
        <Button size="xs" onClick={() => onOpenTerminal(current)}>
          {t('taskFlow.session', 'Open session')}
          <ArrowUpRight />
        </Button>
      </div>
    </section>
  )
}
