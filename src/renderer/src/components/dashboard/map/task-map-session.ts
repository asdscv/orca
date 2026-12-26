import type { GitHistoryResult } from '../../../../../shared/git/history/git-history-types'
import type { GitStatusResult } from '../../../../../shared/git/status/git-status-types'

export type TaskGitSnapshot = {
  status: GitStatusResult | null
  history: GitHistoryResult | null
  checkedAt: number
}

// One map owns the cache. Never persist a path, commit subject or draft to disk.
export function createTaskMapSession() {
  const snapshots = new Map<string, TaskGitSnapshot>()
  const drafts = new Map<string, string>()
  const listeners = new Set<() => void>()
  return {
    readGit(key: string, now: number) {
      const value = snapshots.get(key)
      if (!value || now < value.checkedAt || now - value.checkedAt >= 120_000) {
        return null
      }
      return value
    },
    saveGit(key: string, value: TaskGitSnapshot) {
      snapshots.delete(key)
      if (!value.status || !value.history || value.status.entries.length > 1000) {
        return
      }
      snapshots.set(key, value)
      if (snapshots.size > 8) {
        const oldest = snapshots.keys().next()
        if (!oldest.done) {
          snapshots.delete(oldest.value)
        }
      }
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    readDraft(key: string) {
      return drafts.get(key) ?? ''
    },
    writeDraft(key: string, text: string, expected?: string) {
      if (expected !== undefined && drafts.get(key) !== expected) {
        return
      }
      if (text) {
        drafts.set(key, text)
      } else {
        drafts.delete(key)
      }
      for (const notify of listeners) {
        notify()
      }
    }
  }
}

export type TaskMapSession = ReturnType<typeof createTaskMapSession>
