import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  getRuntimeGitBranchDiff,
  getRuntimeGitCommitDiff,
  getRuntimeGitDiff
} from '@/runtime/source-control/git/runtime-git-diff-client'
import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitDiffResult } from '../../../../../shared/git/diff/git-diff-compare-types'
import type { FileComparison } from './task-review'
import type { TaskFileEntry } from './task-file-groups'
import { taskGitContext } from './use-task-git'

type Props = {
  workspace: DashboardWorkspace
  entry: TaskFileEntry
  comparison?: FileComparison
}
type Line = { kind: '+' | '-'; line: number; text: string }
type Preview = { lines: Line[]; limited: boolean } | 'binary' | 'limit' | 'failed' | 'pending'

async function preview(diff: GitDiffResult): Promise<Preview> {
  if (diff.kind === 'binary') {
    return diff.tooLarge || diff.tooLargeForConnection ? 'limit' : 'binary'
  }
  if (
    diff.largeDiffRenderLimit ||
    diff.originalContent.length + diff.modifiedContent.length > 160_000
  ) {
    return 'limit'
  }
  const { diffLines } = await import('diff')
  const chunks = diffLines(diff.originalContent, diff.modifiedContent, {
    maxEditLength: 1500,
    timeout: 50
  })
  if (!chunks) {
    return 'limit'
  }
  let before = 1
  let after = 1
  let limited = false
  const lines: Line[] = []
  for (const chunk of chunks) {
    if (chunk.added || chunk.removed) {
      const text = chunk.value.split('\n')
      if (text.at(-1) === '') {
        text.pop()
      }
      for (const [i, value] of text.entries()) {
        if (lines.length >= 40) {
          return { lines, limited: true }
        }
        if (value.length > 300) {
          limited = true
        }
        lines.push({
          kind: chunk.added ? '+' : '-',
          line: (chunk.added ? after : before) + i,
          text: value.slice(0, 300)
        })
      }
    }
    if (!chunk.added) {
      before += chunk.count
    }
    if (!chunk.removed) {
      after += chunk.count
    }
  }
  return { lines, limited }
}

export function TaskPatch({ workspace, entry, comparison }: Props) {
  const t = useTranslate()
  const [data, show] = useState<Preview>('pending')
  const { worktreeId, executionHostId, workspaceKind } = workspace
  const { path, oldPath } = entry
  const staged = 'area' in entry && entry.area === 'staged'
  const oid = comparison && 'commitOid' in comparison ? comparison.commitOid : undefined
  const parent = comparison && 'parentOid' in comparison ? comparison.parentOid : undefined
  const base = comparison && 'baseOid' in comparison ? comparison.baseOid : undefined
  const head = comparison && 'headOid' in comparison ? comparison.headOid : undefined
  useEffect(() => {
    let current = true
    const read = async (): Promise<Preview> => {
      const context = taskGitContext({ worktreeId, executionHostId, workspaceKind })
      if (!context) {
        return 'failed'
      }
      const file = { filePath: path, oldPath }
      if (head && base) {
        const compare = { baseOid: base, baseRef: base, headOid: head, mergeBase: base }
        return preview(await getRuntimeGitBranchDiff(context, { ...file, compare }))
      }
      const diff = oid
        ? await getRuntimeGitCommitDiff(context, { ...file, commitOid: oid, parentOid: parent })
        : await getRuntimeGitDiff(context, { ...file, staged })
      return preview(diff)
    }
    void read().then(
      (value) => {
        if (current) {
          show(value)
        }
      },
      () => {
        if (current) {
          show('failed')
        }
      }
    )
    return () => {
      current = false
    }
  }, [worktreeId, executionHostId, workspaceKind, path, oldPath, staged, oid, parent, head, base])
  return (
    <div
      className="my-1 min-w-0 rounded-md border bg-card p-2 text-2xs text-muted-foreground"
      role="region"
      aria-label={t('taskFlow.preview', 'Changed lines')}
    >
      {oldPath && (
        <p className="mb-1 truncate font-mono">
          {oldPath} → {path}
        </p>
      )}
      {data === 'pending' ? (
        <Loader2 className="size-4 animate-spin" />
      ) : data === 'binary' ? (
        t('taskFlow.binary', 'Binary file')
      ) : data === 'limit' ? (
        t('taskFlow.large', 'Too large for an inline preview')
      ) : data === 'failed' ? (
        t('taskFlow.patchError', 'Could not read this diff')
      ) : (
        <>
          {!data.lines.length && t('taskFlow.noLines', 'No changed text lines')}
          <div className="scrollbar-sleek max-h-60 overflow-auto font-mono leading-5">
            {data.lines.map((line) => (
              <div
                key={[line.kind, line.line].join(':')}
                className={cn(
                  'flex w-max min-w-full whitespace-pre',
                  line.kind === '+'
                    ? 'text-[color:var(--git-decoration-added)]'
                    : 'text-[color:var(--git-decoration-deleted)]'
                )}
              >
                <span className="mr-2 w-9 shrink-0 text-right text-muted-foreground">
                  {line.line}
                </span>
                {line.kind} {line.text}
              </div>
            ))}
          </div>
          {data.limited && <p>{t('taskFlow.partial', 'Preview shortened')}</p>}
        </>
      )}
    </div>
  )
}
