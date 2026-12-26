import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Check,
  GitCompareArrows,
  ChevronRight,
  Files,
  GitCommitHorizontal,
  Loader2,
  RefreshCw
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useTranslate } from '@/i18n/use-translate'
import { getIntlLocaleForCopy } from '@/i18n/i18n'
import {
  formatGitHistoryAge,
  formatGitHistoryTimestamp
} from '@/components/right-sidebar/source-control/sync/git-history-format'
import { GitHistoryGraphSvg } from '@/components/right-sidebar/source-control/sync/git-history-graph-svg'
import { getRuntimeGitCommitCompare } from '@/runtime/source-control/git/runtime-git-diff-client'
import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitCommitCompareResult } from '../../../../../shared/git/diff/git-diff-compare-types'
import type {
  GitHistoryItem,
  GitHistoryResult
} from '../../../../../shared/git/history/git-history-types'
import {
  appendGitHistoryViewModels,
  buildDefaultGitHistoryColorMap
} from '../../../../../shared/git/history/git-history-graph'
import { taskGitContext, useTaskGit } from './use-task-git'
import { TaskChangeTree } from './TaskChangeTree'
import { ReviewMarker, SinceCommit } from './TaskReview'
import type { TaskMapSession } from './task-map-session'
import { TaskHandoff } from './TaskHandoff'
import type { TaskRow } from './project-task-map'
import { taskChanges } from './task-file-groups'

function CommitFiles({
  workspace,
  commit,
  onCompare,
  onBack
}: {
  workspace: DashboardWorkspace
  commit: GitHistoryItem
  onCompare?: () => void
  onBack: () => void
}) {
  const t = useTranslate()
  const [result, setResult] = useState<GitCommitCompareResult | null | 'loading'>('loading')
  const { worktreeId, workspaceKind, executionHostId } = workspace
  const id = commit.id
  useEffect(() => {
    let active = true
    const load = async () => {
      const context = taskGitContext({ worktreeId, workspaceKind, executionHostId })
      if (!context) {
        return null
      }
      const response = await getRuntimeGitCommitCompare(context, id)
      return response.summary.status === 'ready' && response.summary.commitOid === id
        ? response
        : null
    }
    void load()
      .catch(() => null)
      .then((data) => {
        if (active) {
          setResult(data)
        }
      })
    return () => {
      active = false
    }
  }, [id, worktreeId, workspaceKind, executionHostId])
  return (
    <div className="min-w-0">
      <Button data-task-git-back="" size="xs" variant="ghost-inset" onClick={onBack}>
        <ArrowLeft />
        {t('taskFlow.history', 'Recent commits')}
      </Button>
      <div className="my-2 space-y-1 rounded-lg border bg-card p-3 text-xs">
        <div className="font-mono text-2xs text-muted-foreground">
          {commit.id.slice(0, 8)} ·{' '}
          {formatGitHistoryTimestamp(commit.timestamp, getIntlLocaleForCopy('taskFlow.history'))}
        </div>
        <p className="font-medium wrap-anywhere">{commit.subject}</p>
        {onCompare && (
          <Button size="xs" variant="outline" onClick={onCompare}>
            <GitCompareArrows />
            {t('taskAccess.toHead', 'Compare with latest')}
          </Button>
        )}
        {commit.parentIds.length > 1 && (
          <p className="text-2xs text-muted-foreground">
            {t('taskFlow.firstParent', 'Merge compared with its first parent')}
          </p>
        )}
      </div>
      {result === 'loading' ? (
        <Loader2 className="size-4 animate-spin" />
      ) : result ? (
        <TaskChangeTree
          workspace={workspace}
          changes={taskChanges(result.entries)}
          comparison={result.summary}
        />
      ) : (
        <p className="text-xs text-muted-foreground">
          {t('taskFlow.commitError', 'Could not load this commit')}
        </p>
      )}
    </div>
  )
}

function Trail({
  observedAt,
  workspace,
  history
}: {
  workspace: DashboardWorkspace
  history: GitHistoryResult
  observedAt: number
}) {
  const t = useTranslate()
  const [selected, setSelected] = useState<string | null>(null)
  const [base, compare] = useState<string | null>(null)
  const rows = useMemo(() => {
    const items = history.items.slice(0, 12)
    const index = new Map(items.map((item) => [item.id, item]))
    return appendGitHistoryViewModels(
      items,
      { colorIndex: -1, frontier: [] },
      (id) => index.get(id),
      buildDefaultGitHistoryColorMap(history),
      history.currentRef,
      history.remoteRef,
      history.baseRef
    )
  }, [history])
  const picked = rows.find((row) => row.historyItem.id === selected)?.historyItem
  const head = rows[0]?.historyItem.id
  if (base && head && base !== head) {
    return (
      <SinceCommit
        workspace={workspace}
        key={JSON.stringify([base, head])}
        base={base}
        head={head}
        onBack={() => {
          compare(null)
          setSelected(null)
        }}
      />
    )
  }
  if (picked) {
    return (
      <CommitFiles
        key={picked.id}
        workspace={workspace}
        commit={picked}
        onCompare={head && picked.id !== head ? () => compare(picked.id) : undefined}
        onBack={() => setSelected(null)}
      />
    )
  }
  if (!head) {
    return (
      <p className="text-xs text-muted-foreground">{t('taskFlow.noCommits', 'No commits yet')}</p>
    )
  }
  const width = Math.max(
    24,
    ...rows.map((row) => 11 * (Math.max(row.inputSwimlanes.length, row.outputSwimlanes.length) + 1))
  )
  const locale = getIntlLocaleForCopy('taskFlow.history')
  return (
    <div className="min-w-0 @container rounded-lg border bg-card p-2">
      <ReviewMarker workspace={workspace} head={head} onCompare={compare} />
      {rows.map((row) => {
        const item = row.historyItem
        return (
          <div key={item.id} className="flex h-6 min-w-0 items-center">
            <div
              aria-hidden
              className="shrink-0 overflow-hidden"
              style={{ width: Math.min(100, width) }}
            >
              <GitHistoryGraphSvg viewModel={row} visibleWidth={100} />
            </div>
            <Button
              size="xs"
              variant="ghost-inset"
              className="min-w-0 flex-1 justify-start"
              title={item.subject}
              onClick={() => setSelected(item.id)}
            >
              <span className="hidden shrink-0 font-mono text-2xs text-muted-foreground @sm:inline">
                {item.id.slice(0, 7)}
              </span>
              <span className="truncate font-normal">{item.subject}</span>
              <span className="ml-auto shrink-0 text-2xs font-normal text-muted-foreground">
                {item.timestamp && Math.abs(observedAt - item.timestamp) < 60_000
                  ? t('taskMap.now', 'Just updated')
                  : formatGitHistoryAge(item.timestamp, locale)}
              </span>
              <ChevronRight className="size-3" />
            </Button>
          </div>
        )
      })}
    </div>
  )
}

export function TaskGitTrail({ task, session }: { task: TaskRow; session: TaskMapSession }) {
  const { workspace } = task
  const t = useTranslate()
  const { snapshot, pending, refresh } = useTaskGit(workspace, session)
  const [section, selectSection] = useState<string | null>(null)
  const changes = useMemo(() => taskChanges(snapshot?.status?.entries ?? []), [snapshot])
  const { status, history } = snapshot ?? {}
  const upstream = status?.upstreamStatus
  const selected = section ?? (changes.files.length || !history ? 'changes' : 'history')
  const missing = t('taskFlow.unknown', 'Could not read Git data on this host')
  return (
    <section className="min-w-0" aria-busy={pending}>
      <div className="ml-5 h-5 border-l" />
      <header className="mb-2 flex min-h-6 min-w-0 flex-wrap items-center gap-x-2">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold">
          <GitCommitHorizontal className="size-4" />
          {t('taskFlow.checkout', 'Workspace Git')}
        </h4>
        {upstream?.hasUpstream && (
          <span
            className="flex items-center text-2xs text-muted-foreground tabular-nums"
            title={upstream.upstreamName}
          >
            <ArrowUp className="size-3" />
            {upstream.ahead}
            <ArrowDown className="ml-1 size-3" />
            {upstream.behind}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <TaskHandoff task={task} snapshot={snapshot} changes={changes} pending={pending} />
          <Button
            variant="ghost-muted-inset"
            size="xs"
            disabled={pending}
            onClick={refresh}
            title={snapshot ? formatGitHistoryTimestamp(snapshot.checkedAt) : undefined}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw />}
            {pending && snapshot
              ? t('taskAccess.updating', 'Updating last result')
              : t('taskFlow.refresh', 'Refresh Git')}
          </Button>
        </div>
      </header>
      {snapshot ? (
        <Tabs value={selected} onValueChange={selectSection} className="min-w-0">
          <TabsList size="sm" aria-label={t('taskFlow.checkout', 'Workspace Git')}>
            <TabsTrigger value="changes">
              <Files />
              {t('taskFlow.changes', 'Changes')} {status ? changes.files.length : '–'}
              {status?.didHitLimit ? '+' : ''}
            </TabsTrigger>
            <TabsTrigger value="history">
              <GitCommitHorizontal />
              {t('taskFlow.history', 'Recent commits')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="changes">
            {!status ? (
              <p className="text-xs text-muted-foreground">{missing}</p>
            ) : (
              <>
                {status.didHitLimit && (
                  <p className="mb-1 text-xs text-muted-foreground">
                    {t('taskFlow.limit', 'Git returned a partial file list')}
                  </p>
                )}
                {changes.files.length ? (
                  <TaskChangeTree
                    observedAt={snapshot.checkedAt}
                    workspace={workspace}
                    changes={changes}
                  />
                ) : (
                  !status.didHitLimit && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Check className="size-3.5" />
                      {t('taskFlow.clean', 'No uncommitted files')}
                    </p>
                  )
                )}
              </>
            )}
          </TabsContent>
          <TabsContent value="history">
            {history ? (
              <Trail observedAt={snapshot.checkedAt} workspace={workspace} history={history} />
            ) : (
              <p className="text-xs text-muted-foreground">{missing}</p>
            )}
          </TabsContent>
        </Tabs>
      ) : (
        <div
          className="h-16 animate-pulse rounded-lg bg-muted"
          role="status"
          aria-label={t('taskFlow.loading', 'Reading workspace')}
        />
      )}
    </section>
  )
}
