import { useMemo, useState, useSyncExternalStore } from 'react'
import { ListChecks, Loader2, Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { useWorktreeMetaWorkspace } from '@/components/sidebar/workspace-card/metadata/use-worktree-meta-workspace'
import { appStoreActions } from '@/store/actions'
import { useTranslate } from '@/i18n/use-translate'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { cn } from '@/lib/class-names'
import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { reviewKey } from './task-review'
import type { TaskMapSession } from './task-map-session'
import { readWorkItems, appendWorkItem, toggleWorkItem, type TaskBrief } from './task-progress'

export function PlanPreview({ plan }: { plan: TaskBrief }) {
  const t = useTranslate()
  return (
    <span className="mt-1.5 flex min-w-0 items-center gap-1.5 text-xs font-normal">
      <ListChecks className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="shrink-0 tabular-nums text-muted-foreground">
        {plan.completed}/{plan.total}
      </span>
      <span className="truncate">{plan.next ?? t('taskAccess.done', 'Checklist complete')}</span>
    </span>
  )
}

export function TaskPlan({
  workspace,
  session
}: {
  workspace: DashboardWorkspace
  session: TaskMapSession
}) {
  const t = useTranslate()
  const { worktreeId, executionHostId, repoId } = workspace
  const { worktree } = useWorktreeMetaWorkspace({
    worktreeId,
    ownerRepoId: repoId,
    executionHostId
  })
  const scope = reviewKey(workspace)
  const input = useSyncExternalStore(session.subscribe, () => session.readDraft(scope))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const notes = worktree?.comment ?? ''
  const { items, canAppend } = useMemo(() => readWorkItems(notes), [notes])
  const completed = items.filter((item) => item.done).length
  const remaining = items.filter((item) => !item.done)
  const visible =
    expanded || items.length <= 5
      ? items
      : [...remaining, ...items.filter((item) => item.done)].slice(0, 5)
  if (!worktree) {
    return null
  }
  const identity = worktree.identity?.key
  const save = async (next: string, creating: boolean) => {
    if (pending || next === notes) {
      return
    }
    setPending(true)
    setError(null)
    const outcome = { stale: false }
    const result = await appStoreActions
      .updateWorktreeMeta(
        worktreeId,
        { comment: next },
        {
          executionHostId,
          suppressHostedReviewRefresh: true,
          shouldApply: (current) => {
            const matches = Boolean(
              current && current.identity?.key === identity && (current.comment ?? '') === notes
            )
            if (!matches) {
              outcome.stale = true
            }
            return matches
          }
        }
      )
      .catch(() => null)
    setPending(false)
    if (outcome.stale) {
      setError(t('taskAccess.stale', 'Notes have changed. Review the list and try again.'))
    } else if (!result?.ok) {
      setError(
        t(
          'taskAccess.saveError',
          'Could not save the checklist. Check your connection and try again.'
        )
      )
    } else if (creating) {
      session.writeDraft(scope, '', input)
      setExpanded(true)
    }
  }
  const add = () => void save(appendWorkItem(notes, input), true)
  const title = t('taskAccess.plan', 'Next steps')
  return (
    <section aria-label={title} className="min-w-0">
      <div className="ml-5 h-4 border-l" />
      <div className="mb-2 flex min-h-6 items-center gap-1.5">
        <h4 className="flex min-w-0 items-center gap-1.5 text-xs font-semibold">
          <ListChecks className="size-4" />
          {title}
        </h4>
        {items.length > 0 && (
          <span className="text-2xs text-muted-foreground tabular-nums">
            {completed} / {items.length}
          </span>
        )}
        <Button
          variant="ghost-muted-inset"
          size="xs"
          className="ml-auto"
          disabled={pending}
          onClick={() =>
            appStoreActions.openModal('edit-meta', {
              worktreeId,
              repoId,
              executionHostId,
              focus: 'comment',
              suppressHostedReviewRefresh: true
            })
          }
        >
          <Pencil />
          {t('taskAccess.notes', 'Edit notes')}
        </Button>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-2.5">
        {items.length > 0 && (
          <Progress
            value={Math.round((100 * completed) / items.length)}
            aria-label={title}
            className="h-1"
          />
        )}
        {visible.map((item) => (
          <label
            key={item.offset}
            className="flex min-w-0 cursor-pointer items-start gap-2 text-xs leading-relaxed"
          >
            <Checkbox
              checked={item.done}
              className="mt-0.5"
              aria-label={item.label}
              disabled={pending}
              onCheckedChange={() => void save(toggleWorkItem(notes, item), false)}
            />
            <span
              className={cn(
                'min-w-0 wrap-anywhere',
                item.done && 'text-muted-foreground line-through'
              )}
            >
              {item.label}
            </span>
          </label>
        ))}
        {items.length > 5 && (
          <Button
            variant="ghost-muted-inset"
            size="xs"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? t('taskFlow.less', 'Show less')
              : t('taskFlow.remaining', 'Show more · {{count}} remaining', {
                  count: items.length - 5
                })}
          </Button>
        )}
        {notes.trim() && !items.length && (
          <p className="line-clamp-4 text-xs wrap-anywhere whitespace-pre-wrap">{notes}</p>
        )}
        {canAppend ? (
          <div className="flex min-w-0 items-center gap-1">
            <Input
              density="compact"
              className="min-w-0 flex-1"
              placeholder={t('taskAccess.add', 'Add next step')}
              aria-label={t('taskAccess.add', 'Add next step')}
              value={input}
              readOnly={pending}
              onChange={(e) => session.writeDraft(scope, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isImeOwnedKeyboardEvent(e)) {
                  e.preventDefault()
                  add()
                }
              }}
            />
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!input.trim() || pending}
              onClick={add}
              aria-label={t('taskAccess.save', 'Save step')}
            >
              {pending ? <Loader2 className="animate-spin" /> : <Plus />}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t('taskAccess.fence', 'Close the code block in your notes to add a step.')}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
