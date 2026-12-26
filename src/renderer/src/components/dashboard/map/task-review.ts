import type { DashboardWorkspace } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type {
  GitBranchCompareSummary,
  GitCommitCompareSummary
} from '../../../../../shared/git/diff/git-diff-compare-types'

export type ReviewRange = { baseRef: string; baseOid: string; headOid: string; mergeBase: string }
export type FileComparison = GitCommitCompareSummary | ReviewRange

const key = 'orca.taskMap.readThrough.v1'
const isOid = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)

export function reviewKey(w: DashboardWorkspace) {
  return JSON.stringify([w.executionHostId, w.repoId, w.worktreeId, w.branch ?? null])
}

function readRecords(storage: Storage) {
  const raw = storage.getItem(key)
  let data: unknown
  try {
    data = JSON.parse(raw ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(data)) {
    return []
  }
  return data
    .filter(
      (entry): entry is [string, string] =>
        Array.isArray(entry) && typeof entry[0] === 'string' && isOid(entry[1])
    )
    .slice(0, 128)
}

export function readMarker(scope: string) {
  try {
    return readRecords(localStorage).find(([id]) => id === scope)?.[1]
  } catch {
    return undefined
  }
}

export function writeMarker(scope: string, oid: string | null) {
  if (oid !== null && !isOid(oid)) {
    return false
  }
  try {
    const records = readRecords(localStorage).filter(([id]) => id !== scope)
    if (oid) {
      records.unshift([scope, oid])
    }
    localStorage.setItem(key, JSON.stringify(records.slice(0, 128)))
    return true
  } catch {
    return false
  }
}

// A rewritten branch can have a common ancestor without containing the commit the user marked.
export function reviewRange(
  summary: GitBranchCompareSummary,
  base: string,
  head: string
): ReviewRange | null {
  if (
    summary.status !== 'ready' ||
    !isOid(base) ||
    !isOid(head) ||
    summary.baseOid !== base ||
    summary.headOid !== head ||
    summary.mergeBase !== base
  ) {
    return null
  }
  return { baseRef: base, baseOid: base, headOid: head, mergeBase: base }
}
