import { useEffect, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { resolveWorktreeGitCopyNow } from '@/lib/workspace/ownership/worktree-git-copy'
import type { RuntimeGitContext } from '@/runtime/source-control/git/runtime-git-client-context'
import {
  getRuntimeGitStatus,
  getRuntimeGitHistory
} from '@/runtime/source-control/git/runtime-git-status-client'
import { splitWorktreeIdForFilesystem } from '../../../../../shared/worktree/id'
import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitHistoryResult } from '../../../../../shared/git/history/git-history-types'
import type { GitStatusResult } from '../../../../../shared/git/status/git-status-types'

type Identity = Pick<DashboardWorkspace, 'worktreeId' | 'executionHostId' | 'workspaceKind'>
export function taskGitContext({
  worktreeId,
  executionHostId,
  workspaceKind
}: Identity): RuntimeGitContext | null {
  if (workspaceKind !== 'worktree') {
    return null
  }
  const parsed = splitWorktreeIdForFilesystem(worktreeId)
  const copy = resolveWorktreeGitCopyNow(worktreeId, executionHostId)
  if (!parsed || !copy || copy.hostId !== executionHostId) {
    return null
  }
  return {
    worktreeId,
    worktreePath: parsed.worktreePath,
    target: copy.transport,
    connectionId: copy.connectionId
  }
}

type Snapshot = {
  status: GitStatusResult | null
  history: GitHistoryResult | null
  checkedAt: number
}

// One mounted worktree owns these results. Never use the active editor's host or its unqualified Git slots.
export function useTaskGit(workspace: DashboardWorkspace) {
  const { workspaceKind, executionHostId, worktreeId, branch } = workspace
  const [revision, setRevision] = useState(0)
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [pending, setPending] = useState(true)
  useEffect(
    () =>
      installWindowVisibilityInterval({
        intervalMs: 60_000,
        run: () => setRevision((value) => value + 1),
        jitterOnVisible: true
      }),
    []
  )
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const read = async () => {
      const context = taskGitContext({ workspaceKind, executionHostId, worktreeId })
      if (!context) {
        return { history: null, status: null }
      }
      const [state, log] = await Promise.allSettled([
        getRuntimeGitStatus(context, { admissionTier: 'interactive', signal }),
        getRuntimeGitHistory(context, { limit: 12, refs: 'head' })
      ])
      const status = state.status === 'fulfilled' && !state.value.readError ? state.value : null
      const history = log.status === 'fulfilled' ? log.value : null
      return { status, history }
    }
    setPending(true)
    void read()
      .catch(() => ({ status: null, history: null }))
      .then((data) => {
        if (!signal.aborted) {
          setSnapshot({ ...data, checkedAt: Date.now() })
          setPending(false)
        }
      })
    return () => controller.abort()
  }, [workspaceKind, executionHostId, worktreeId, branch, revision])
  return { snapshot, pending, refresh: () => setRevision((value) => value + 1) }
}
