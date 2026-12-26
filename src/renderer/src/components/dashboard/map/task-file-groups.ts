import type { GitBranchChangeEntry } from '../../../../../shared/git/diff/git-diff-compare-types'
import type { GitStatusEntry } from '../../../../../shared/git/status/git-status-types'

export type TaskFileEntry = GitBranchChangeEntry | GitStatusEntry

type TaskFile = {
  name: string
  path: string
  entries: TaskFileEntry[]
  conflict: boolean
}

export function taskChanges(entries: readonly TaskFileEntry[]) {
  const files = new Map<string, TaskFile>()
  for (const entry of entries) {
    const file: TaskFile = files.get(entry.path) ?? {
      name: entry.path.slice(entry.path.lastIndexOf('/') + 1),
      path: entry.path,
      entries: [],
      conflict: false
    }
    file.entries.push(entry)
    if (
      'area' in entry &&
      (entry.conflictStatus === 'unresolved' ||
        (entry.conflictKind && entry.conflictStatus !== 'resolved_locally'))
    ) {
      file.conflict = true
    }
    files.set(file.path, file)
  }
  const all = [...files.values()].sort(
    (a, b) => Number(b.conflict) - Number(a.conflict) || a.path.localeCompare(b.path)
  )
  const folders = new Map<string, number>()
  for (const file of all) {
    const folder = rootFolder(file.path)
    folders.set(folder, (folders.get(folder) ?? 0) + 1)
  }
  return {
    folders: [...folders.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    files: all,
    conflicts: all.filter((file) => file.conflict).length,
    staged: all.filter((file) => file.entries.some((e) => 'area' in e && e.area === 'staged'))
      .length
  }
}

function rootFolder(path: string) {
  const slash = path.indexOf('/')
  return slash === -1 ? '/' : path.slice(0, slash + 1)
}

export function groupTaskFiles(
  files: TaskFile[],
  search: string,
  limit: number,
  folder: string | null = null
) {
  const query = search.trim().toLowerCase()
  const subset = folder ? files.filter((file) => rootFolder(file.path) === folder) : files
  const matches = query
    ? subset.filter(
        (file) =>
          file.path.toLowerCase().includes(query) ||
          file.entries.some((e) => e.oldPath?.toLowerCase().includes(query))
      )
    : subset
  const groups = new Map<string, TaskFile[]>()
  for (const file of matches.slice(0, limit)) {
    const parent = file.path.slice(0, Math.max(0, file.path.lastIndexOf('/')))
    const rows = groups.get(parent) ?? []
    rows.push(file)
    groups.set(parent, rows)
  }
  return { groups: [...groups.entries()], remaining: Math.max(0, matches.length - limit) }
}
