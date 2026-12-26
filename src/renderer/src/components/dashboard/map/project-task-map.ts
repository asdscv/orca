import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket,
  type DashboardCard,
  type DashboardSnapshot,
  type DashboardWorkspace
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { getCyclicLineageChildKeys } from '../../../../../shared/worktree/lineage/resolved-worktree-lineage'
import {
  composeQuickOpenText,
  toComposedSearchQuery
} from '../../../../../shared/quick-open/quick-open-path-search'
import { EMPTY_DASHBOARD_FILTERS, matchesDashboardCard } from '../board/agent-board-filtering'

type TaskNode = {
  key: string
  workspace: DashboardWorkspace
  agents: DashboardCard[]
}

export type Project = {
  id: string
  name: string
  hosts: Set<string>
  nodes: TaskNode[]
  counts: Record<DashboardBucket, number>
}

function workspaceKey(workspace: DashboardWorkspace, id = workspace.worktreeId): string {
  return JSON.stringify([workspace.repoId, workspace.executionHostId, id])
}

export function projectTasks(snapshot: DashboardSnapshot): Project[] {
  const projects = new Map<string, Project>()
  const nodes = new Map<string, TaskNode>()
  function add(workspace: DashboardWorkspace): TaskNode {
    const key = workspaceKey(workspace)
    const current = nodes.get(key)
    if (current) {
      return current
    }
    const id = workspace.repoId
    let project = projects.get(id)
    if (!project) {
      project = {
        id,
        name: workspace.repoName,
        hosts: new Set(),
        nodes: [],
        counts: { attention: 0, working: 0, done: 0, idle: 0 }
      }
      projects.set(id, project)
    }
    project.hosts.add(workspace.hostLabel || workspace.hostKind)
    const node: TaskNode = { key, workspace, agents: [] }
    nodes.set(key, node)
    project.nodes.push(node)
    return node
  }
  for (const workspace of snapshot.workspaces ?? []) {
    add(workspace)
  }
  // Keep agents beyond the workspace metadata limit, including snapshots from older hosts.
  for (const card of snapshot.cards) {
    if (!card.executionHostId) {
      continue
    }
    const node = add({
      ...card,
      executionHostId: card.executionHostId,
      hostKind: card.hostKind ?? 'remote',
      workspaceKind: card.workspaceKind ?? 'worktree'
    })
    node.agents.push(card)
    projects.get(card.repoId)!.counts[card.bucket]++
  }
  return [...projects.values()]
}

function priority(node: TaskNode): number {
  let rank = DASHBOARD_BUCKET_ORDER.length
  for (const agent of node.agents) {
    rank = Math.min(rank, DASHBOARD_BUCKET_ORDER.indexOf(agent.bucket))
  }
  return rank
}

export type TaskRow = TaskNode & {
  depth: number
  parent?: DashboardWorkspace
  tabs: NonNullable<DashboardWorkspace['terminalTabs']>
}

export function taskRows(
  project: Project,
  search: string,
  filter: DashboardBucket | null
): TaskRow[] {
  const query = toComposedSearchQuery(search.trim())
  const nodes = new Map<string, TaskRow>()
  const parents = new Map<string, string>()
  const available = new Map(project.nodes.map((node) => [node.key, node.workspace]))
  for (const node of project.nodes) {
    const { workspace: w, key } = node
    const text = [
      w.worktreeName,
      w.repoName,
      w.branch,
      w.taskTitle,
      w.hostLabel,
      w.hostKind,
      w.workspaceStatusLabel,
      w.review && `#${w.review.number}`
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    const matched =
      !query.lower ||
      text.includes(query.lower) ||
      (query.composed !== null && composeQuickOpenText(text).includes(query.composed))
    const agents = node.agents.filter(
      (card) =>
        (!filter || card.bucket === filter) &&
        (matched || matchesDashboardCard(card, query, EMPTY_DASHBOARD_FILTERS))
    )
    const claimedTabs = new Set(node.agents.map((card) => card.tabId))
    const tabs = filter
      ? []
      : (w.terminalTabs ?? []).filter(
          (tab) =>
            !claimedTabs.has(tab.id) &&
            (matched ||
              tab.title.toLowerCase().includes(query.lower) ||
              (query.composed !== null &&
                composeQuickOpenText(tab.title.toLowerCase()).includes(query.composed)))
        )
    if ((!matched || filter) && !agents.length && !tabs.length) {
      continue
    }
    nodes.set(key, { ...node, agents, tabs, depth: 0 })
    if (w.parentWorktreeId) {
      parents.set(key, workspaceKey(w, w.parentWorktreeId))
    }
  }
  const cyclic = getCyclicLineageChildKeys(parents)
  const children = new Map<string | undefined, TaskRow[]>()
  for (const node of [...nodes.values()].sort((a, b) => priority(a) - priority(b))) {
    const parent = parents.get(node.key)
    const root = parent && nodes.has(parent) && !cyclic.has(node.key) ? parent : undefined
    const group = children.get(root) ?? []
    group.push(node)
    children.set(root, group)
  }
  const rows: TaskRow[] = []
  const stack = (children.get(undefined) ?? []).map((node) => ({ node, depth: 0 })).toReversed()
  while (stack.length) {
    const { node, depth } = stack.pop()!
    const parent = parents.get(node.key)
    rows.push({
      ...node,
      depth,
      parent: parent && !cyclic.has(node.key) ? available.get(parent) : undefined
    })
    for (const child of (children.get(node.key) ?? []).toReversed()) {
      stack.push({ node: child, depth: depth + 1 })
    }
  }
  return rows
}

export function projectSections(
  projects: Project[],
  search: string,
  filter: DashboardBucket | null,
  sessionsOnly: boolean
) {
  return projects
    .map((project) => {
      const rows = taskRows(project, search, filter).filter(
        (row) => !sessionsOnly || row.agents.length + row.tabs.length > 0
      )
      return {
        project,
        rows,
        priority: rows.reduce(
          (rank, row) => Math.min(rank, priority(row)),
          DASHBOARD_BUCKET_ORDER.length
        ),
        agents: rows.reduce((count, row) => count + row.agents.length, 0),
        terminals: rows.reduce((count, row) => count + row.tabs.length, 0)
      }
    })
    .filter(({ rows }) => rows.length > 0)
    .sort((a, b) => a.priority - b.priority)
}
