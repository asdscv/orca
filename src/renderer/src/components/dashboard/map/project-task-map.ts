import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket,
  type DashboardCard,
  type DashboardRevealAgentArgs,
  type DashboardSnapshot,
  type DashboardWorkspace
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { getCyclicLineageChildKeys } from '../../../../../shared/worktree/lineage/resolved-worktree-lineage'
import {
  composeQuickOpenText,
  toComposedSearchQuery
} from '../../../../../shared/quick-open/quick-open-path-search'
import { EMPTY_DASHBOARD_FILTERS, matchesDashboardCard } from '../board/agent-board-filtering'
import type { TaskBrief } from './task-progress'

type TaskNode = {
  key: string
  workspace: DashboardWorkspace
  agents: DashboardCard[]
  plan?: TaskBrief
}

export type TaskPlans = ReadonlyMap<DashboardWorkspace, TaskBrief>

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

export function projectTasks(snapshot: DashboardSnapshot, plans?: TaskPlans): Project[] {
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
    const node: TaskNode = { key, workspace, agents: [], plan: plans?.get(workspace) }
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

export function orderProjects(projects: Project[], pins: ReadonlySet<string>) {
  const weight = (project: Project) =>
    pins.has(project.id)
      ? 0
      : project.nodes.some((node) => node.workspace.workspaceKind === 'worktree')
        ? 1
        : 2
  return projects.toSorted((a, b) => weight(a) - weight(b))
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

export function terminalTarget(
  workspace: DashboardWorkspace,
  tabId: string
): DashboardRevealAgentArgs {
  const { repoId, worktreeId, executionHostId } = workspace
  return { repoId, worktreeId, executionHostId, tabId, leafId: null }
}

export function taskRows(
  project: Project,
  search: string,
  filter: DashboardBucket | null
): TaskRow[] {
  const terms = [...new Set(search.trim().split(/\s+/).filter(Boolean))].map(toComposedSearchQuery)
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
      node.plan?.next,
      w.hostLabel,
      w.hostKind,
      w.workspaceStatusLabel,
      w.review && `#${w.review.number}`
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    // A query can span workspace and session fields, but never two different sessions.
    const remaining = terms.filter(
      ({ lower, composed }) =>
        !text.includes(lower) &&
        (composed === null || !composeQuickOpenText(text).includes(composed))
    )
    const agents = node.agents.filter(
      (card) =>
        (!filter || card.bucket === filter) &&
        remaining.every((term) => matchesDashboardCard(card, term, EMPTY_DASHBOARD_FILTERS))
    )
    const claimedTabs = new Set(node.agents.map((card) => card.tabId))
    const tabs = filter
      ? []
      : (w.terminalTabs ?? []).filter(
          (tab) =>
            !claimedTabs.has(tab.id) &&
            remaining.every(
              ({ lower, composed }) =>
                tab.title.toLowerCase().includes(lower) ||
                (composed !== null &&
                  composeQuickOpenText(tab.title.toLowerCase()).includes(composed))
            )
        )
    if ((remaining.length || filter) && !agents.length && !tabs.length) {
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
  sessionsOnly: boolean,
  options?: { pins: ReadonlySet<string>; pendingOnly: boolean }
) {
  return projects
    .map((project) => {
      const rows = taskRows(project, search, filter).filter(
        (row) =>
          (!sessionsOnly || row.agents.length + row.tabs.length > 0) &&
          (!options?.pendingOnly || Boolean(row.plan?.next))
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
    .sort(
      (a, b) =>
        Number(!!options?.pins.has(b.project.id)) - Number(!!options?.pins.has(a.project.id)) ||
        a.priority - b.priority
    )
}
