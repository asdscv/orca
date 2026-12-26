export type WorkItem = { offset: number; label: string; done: boolean }
export type TaskBrief = { completed: number; total: number; next: string | undefined }

// Keep offsets in the original string. Changing a checkbox must preserve surrounding notes and line endings.
export function readWorkItems(notes: string) {
  const items: WorkItem[] = []
  let fence: string | undefined
  let pos = 0
  for (const line of notes.split('\n')) {
    const body = line.trimStart()
    const marker = /^(?:`{3,}|~{3,})/.exec(body)?.[0]
    if (fence) {
      if (marker?.startsWith(fence) && !body.slice(marker.length).trim()) {
        fence = undefined
      }
    } else if (marker) {
      fence = marker
    } else {
      const match = /^( {0,3}[-*+] +\[)([ xX])\]\s+(.+)/.exec(line)
      const label = match?.[3].trim()
      if (match && label) {
        items.push({ offset: pos + match[1].length, label, done: match[2] !== ' ' })
      }
    }
    pos += line.length + 1
  }
  return { items, canAppend: !fence }
}

export function taskBrief(notes: string): TaskBrief | undefined {
  if (!notes.includes('[')) {
    return undefined
  }
  const { items } = readWorkItems(notes)
  if (!items.length) {
    return undefined
  }
  return {
    completed: items.filter((item) => item.done).length,
    total: items.length,
    next: items.find((item) => !item.done)?.label.slice(0, 240)
  }
}

export function appendWorkItem(notes: string, text: string): string {
  const label = text.replace(/[\r\n]+/g, ' ').trim()
  if (!label || !readWorkItems(notes).canAppend) {
    return notes
  }
  const eol = notes.includes('\r\n') ? '\r\n' : '\n'
  const newline = notes && !notes.endsWith('\n') ? eol : ''
  return `${notes}${newline}- [ ] ${label}`
}

export function toggleWorkItem(notes: string, item: WorkItem): string {
  const { offset, label, done } = item
  const actual = readWorkItems(notes).items.find((entry) => entry.offset === offset)
  if (!actual || actual.label !== label || actual.done !== done) {
    return notes
  }
  return `${notes.slice(0, offset)}${done ? ' ' : 'x'}${notes.slice(offset + 1)}`
}
