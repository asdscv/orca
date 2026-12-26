import { useState } from 'react'
import { ClipboardList, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { TaskRow } from './project-task-map'
import type { taskChanges } from './task-file-groups'
import type { TaskGitSnapshot } from './task-map-session'

type Props = {
  task: TaskRow
  snapshot: TaskGitSnapshot | null
  changes: ReturnType<typeof taskChanges>
  pending: boolean
}

function prepareHandoff({ task, snapshot, changes, pending }: Props, t: Translate) {
  const { workspace: w, plan } = task
  const lines = [
    [w.repoName, w.branch || w.worktreeName, w.review && `#${w.review.number}`]
      .filter(Boolean)
      .join(' · ')
  ]
  if (w.taskTitle) {
    lines.push(w.taskTitle)
  }
  if (!pending && snapshot) {
    const id = snapshot.history?.items[0]?.id
    if (id) {
      lines.push(t('taskAccess.latest', 'Latest commit · {{id}}', { id: id.slice(0, 8) }))
    }
    if (snapshot.status) {
      const info = [
        changes.files.length === 0 && !snapshot.status.didHitLimit
          ? t('taskFlow.clean', 'No uncommitted files')
          : t('taskAccess.uncommitted', '{{count}} uncommitted files', {
              count: changes.files.length
            })
      ]
      if (changes.conflicts) {
        info.push(t('taskFlow.conflicts', '{{count}} conflicts', { count: changes.conflicts }))
      }
      if (snapshot.status.didHitLimit) {
        info.push(t('taskFlow.limit', 'Git returned a partial file list'))
      }
      lines.push(info.join(' · '))
    }
  }
  if (plan) {
    const label = t('taskAccess.plan', 'Next steps')
    lines.push(`${label} · ${plan.completed}/${plan.total}`)
    lines.push(plan.next ?? t('taskAccess.done', 'Checklist complete'))
  }
  return lines.join('\n')
}

export function TaskHandoff(props: Props) {
  const t = useTranslate()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const title = t('taskAccess.handoff', 'Handoff note')
  async function copy() {
    try {
      await window.api.ui.writeClipboardText(text)
      toast.success(t('taskAccess.copied', 'Handoff copied'))
      setOpen(false)
    } catch {
      toast.error(t('taskAccess.copyFailed', 'Select the text to copy it manually.'))
    }
  }
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        if (value) {
          setText(prepareHandoff(props, t))
        }
        setOpen(value)
      }}
    >
      <PopoverTrigger asChild>
        <Button size="xs" variant="ghost-inset" disabled={props.pending && !open}>
          <ClipboardList />
          {title}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={title} className="w-80 max-w-[calc(100vw-2rem)]">
        <div className="scrollbar-sleek max-h-[var(--radix-popover-content-available-height)] space-y-2 overflow-y-auto p-3 text-xs">
          <h4 className="font-semibold">{title}</h4>
          <p className="text-muted-foreground">
            {t(
              'taskAccess.handoffHint',
              'Edit before copying. Chat and terminal output are excluded.'
            )}
          </p>
          <Textarea
            aria-label={title}
            value={text}
            rows={6}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex justify-end">
            <Button size="sm" disabled={!text.trim()} onClick={() => void copy()}>
              <Copy />
              {t('taskAccess.copy', 'Copy note')}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
