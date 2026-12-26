import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardCard
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { getCyclicLineageChildKeys } from '../../../../../shared/worktree/lineage/resolved-worktree-lineage'
import type { TaskRow } from './project-task-map'

export function taskNeighbors(rows: TaskRow[], task: TaskRow) {
  const host = task.workspace.executionHostId
  const related = rows.filter(
    (other) =>
      other.workspace.repoId === task.workspace.repoId && other.workspace.executionHostId === host
  )
  return {
    parent: related.find((other) => other.workspace.worktreeId === task.parent?.worktreeId),
    children: related.filter((other) => other.parent?.worktreeId === task.workspace.worktreeId)
  }
}

export function orderedSessions(cards: DashboardCard[]) {
  const byKey = new Map(cards.map((card) => [card.paneKey, card]))
  const edges = new Map<string, string>()
  for (const card of cards) {
    const parent = card.parentPaneKey ? byKey.get(card.parentPaneKey) : null
    if (
      parent &&
      parent.executionHostId === card.executionHostId &&
      parent.worktreeId === card.worktreeId &&
      parent.repoId === card.repoId
    ) {
      edges.set(card.paneKey, parent.paneKey)
    }
  }
  const cyclic = getCyclicLineageChildKeys(edges)
  const groups = new Map<string | undefined, DashboardCard[]>()
  for (const card of [...cards].sort(
    (a, b) =>
      DASHBOARD_BUCKET_ORDER.indexOf(a.bucket) - DASHBOARD_BUCKET_ORDER.indexOf(b.bucket) ||
      b.stateChangedAt - a.stateChangedAt
  )) {
    const key = cyclic.has(card.paneKey) ? undefined : edges.get(card.paneKey)
    const list = groups.get(key) ?? []
    list.push(card)
    groups.set(key, list)
  }
  const pending = (groups.get(undefined) ?? []).map((card) => ({ card, depth: 0 })).toReversed()
  const rows: typeof pending = []
  while (pending.length) {
    const item = pending.pop()!
    rows.push(item)
    for (const child of (groups.get(item.card.paneKey) ?? []).toReversed()) {
      pending.push({ card: child, depth: item.depth + 1 })
    }
  }
  return rows
}
