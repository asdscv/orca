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
    untracked: all.filter((file) => file.entries.some((e) => 'area' in e && e.area === 'untracked'))
      .length,
    conflicts: all.filter((file) => file.conflict).length,
    staged: all.filter((file) => file.entries.some((e) => 'area' in e && e.area === 'staged'))
      .length
  }
}

function rootFolder(path: string) {
  const slash = path.indexOf('/')
  return slash === -1 ? '/' : path.slice(0, slash + 1)
}

export type ChangeFilter = 'untracked' | 'staged' | 'conflicts'

function byArea(files: TaskFile[], filter: ChangeFilter | null) {
  if (!filter) {
    return files
  }
  if (filter === 'conflicts') {
    return files.filter((file) => file.conflict)
  }
  return files.flatMap((file) => {
    const entries = file.entries.filter((entry) => 'area' in entry && entry.area === filter)
    return entries.length ? [{ ...file, entries }] : []
  })
}

function searchPath(path: string, words: string[]) {
  const text = path.normalize('NFC').toLowerCase()
  return words.every((word) => text.includes(word))
}

export function groupTaskFiles(
  files: TaskFile[],
  search: string,
  limit: number,
  folder: string | null = null,
  filter: ChangeFilter | null = null
) {
  const query = search.trim().normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean)
  const filtered = byArea(files, filter)
  const subset = folder ? filtered.filter((file) => rootFolder(file.path) === folder) : filtered
  const matches = query.length
    ? subset.filter(
        (file) =>
          searchPath(file.path, query) ||
          file.entries.some((e) => e.oldPath && searchPath(e.oldPath, query))
      )
    : subset
  const groups = new Map<string, TaskFile[]>()
  for (const file of matches.slice(0, limit)) {
    const parent = file.path.slice(0, Math.max(0, file.path.lastIndexOf('/')))
    const rows = groups.get(parent) ?? []
    rows.push(file)
    groups.set(parent, rows)
  }
  return {
    groups: [...groups.entries()],
    total: matches.length,
    remaining: Math.max(0, matches.length - limit)
  }
}
