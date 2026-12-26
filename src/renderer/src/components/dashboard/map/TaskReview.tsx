import { useEffect, useState } from 'react'
import { ArrowLeft, Bookmark, BookmarkCheck, GitCompareArrows, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { getRuntimeGitBranchCompare } from '@/runtime/source-control/git/runtime-git-diff-client'
import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitBranchCompareResult } from '../../../../../shared/git/diff/git-diff-compare-types'
import { taskGitContext } from './use-task-git'
import { taskChanges } from './task-file-groups'
import { TaskChangeTree } from './TaskChangeTree'
import { reviewKey, readMarker, writeMarker, reviewRange } from './task-review'

type Selection = {
  workspace: DashboardWorkspace
  head: string
  base: string
}

export function SinceCommit({ workspace, head, base, onBack }: Selection & { onBack: () => void }) {
  const t = useTranslate()
  const [result, show] = useState<GitBranchCompareResult | null | 'loading'>('loading')
  const { worktreeId, executionHostId, workspaceKind } = workspace
  useEffect(() => {
    let active = true
    async function load() {
      const ctx = taskGitContext({ worktreeId, executionHostId, workspaceKind })
      return ctx ? getRuntimeGitBranchCompare(ctx, base) : null
    }
    void load()
      .catch(() => null)
      .then((value) => {
        if (active) {
          show(value)
        }
      })
    return () => {
      active = false
    }
  }, [worktreeId, executionHostId, workspaceKind, base, head])
  const ready = result && result !== 'loading' ? result : null
  const range = ready ? reviewRange(ready.summary, base, head) : null
  return (
    <div className="min-w-0">
      <Button data-task-git-back="" variant="ghost-inset" size="xs" onClick={onBack}>
        <ArrowLeft />
        {t('taskFlow.history', 'Recent commits')}
      </Button>
      <div className="my-2 space-y-1 rounded-lg border bg-card p-2.5">
        <p className="text-xs font-medium">
          {t('taskAccess.committed', 'Changes between commits')}
        </p>
        <p className="font-mono text-2xs text-muted-foreground">
          {base.slice(0, 8)} → {head.slice(0, 8)}
        </p>
      </div>
      {result === 'loading' ? (
        <Loader2 className="size-4 animate-spin" />
      ) : ready && range ? (
        ready.entries.length > 0 ? (
          <TaskChangeTree
            workspace={workspace}
            changes={taskChanges(ready.entries)}
            comparison={range}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            {t('taskAccess.unchanged', 'No file changes between these commits.')}
          </p>
        )
      ) : (
        <p role="status" className="text-xs text-muted-foreground">
          {ready?.summary.status === 'ready' && ready.summary.headOid !== head
            ? t('taskAccess.moved', 'The branch changed. Refresh Git and try again.')
            : ready?.summary.status === 'ready' && ready.summary.mergeBase !== base
              ? t(
                  'taskAccess.diverged',
                  'This commit is outside the current branch history. Choose another commit.'
                )
              : t(
                  'taskAccess.cannotCompare',
                  'Could not compare commits. Refresh or choose another commit.'
                )}
        </p>
      )}
    </div>
  )
}

export function ReviewMarker({
  workspace,
  head,
  onCompare
}: {
  workspace: DashboardWorkspace
  head: string
  onCompare: (id: string) => void
}) {
  const t = useTranslate()
  const scope = reviewKey(workspace)
  const [marker, setMarker] = useState(() => readMarker(scope))
  const save = (id: string | null) => {
    if (writeMarker(scope, id)) {
      setMarker(id ?? undefined)
    } else {
      toast.error(
        t('taskAccess.saveMarkerFailed', 'Could not save the reading position on this device.')
      )
    }
  }
  return (
    <div className="mb-1.5 flex min-w-0 flex-wrap items-center gap-1 text-2xs text-muted-foreground">
      {marker && marker !== head && (
        <Button variant="outline" size="xs" onClick={() => onCompare(marker)}>
          <GitCompareArrows />
          {t('taskAccess.after', 'Changes since {{id}}', { id: marker.slice(0, 7) })}
        </Button>
      )}
      {marker === head ? (
        <span className="inline-flex items-center gap-1">
          <BookmarkCheck className="size-3.5" />
          {t('taskAccess.marked', 'Read through {{id}}', { id: head.slice(0, 7) })}
        </span>
      ) : (
        <Button variant="ghost-muted-inset" size="xs" onClick={() => save(head)}>
          <Bookmark />
          {t('taskAccess.mark', 'Mark read through here')}
        </Button>
      )}
      {marker && (
        <Button
          variant="ghost-muted-inset"
          className="ml-auto"
          size="icon-xs"
          aria-label={t('taskAccess.forget', 'Remove reading position')}
          onClick={() => save(null)}
        >
          <X />
        </Button>
      )}
    </div>
  )
}
