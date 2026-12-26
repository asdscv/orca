import { useState } from 'react'
import { toast } from 'sonner'
import { Cable, CircleCheck, CircleDashed, CloudOff, Globe, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import {
  useRuntimeHostConfirmedConnected,
  useRuntimeHostStatusSelector
} from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { connectRuntimeHostAndReloadProjects } from '@/runtime/hosts/connections/runtime-environment-explicit-connect'
import {
  isListedRemoteServer,
  type PublicKnownRuntimeEnvironment
} from '../../../../../shared/remote-runtime/host-catalog/runtime-environments'

import { PhoneSetup } from './PhoneSetup'

function routeLabel(server: PublicKnownRuntimeEnvironment) {
  if (server.sshAccess || server.orcadDeployment) {
    return 'SSH'
  }
  const endpoint = server.endpoints.find((item) => item.id === server.preferredEndpointId)
  if (!endpoint) {
    return null
  }
  try {
    const { protocol, host } = new URL(endpoint.endpoint)
    if (!host || (protocol !== 'ws:' && protocol !== 'wss:')) {
      return null
    }
    return protocol === 'wss:' ? `WSS · ${host}` : `WS · ${host}`
  } catch {
    return null
  }
}

function ConnectionRow({ server }: { server: PublicKnownRuntimeEnvironment }) {
  const t = useTranslate()
  const connected = useRuntimeHostConfirmedConnected(server.id)
  const probing = useRuntimeHostStatusSelector(
    server.id,
    (entry) => !entry?.checkedAt || entry.snapshot?.verification === 'checking'
  )
  const [checking, setChecking] = useState(false)
  const [ms, setMs] = useState<number | null>(null)
  const route = routeLabel(server)
  const Route = route?.startsWith('WSS') ? Globe : Cable
  const Status =
    checking || (!connected && probing) ? CircleDashed : connected ? CircleCheck : CloudOff
  async function check() {
    setChecking(true)
    setMs(null)
    const start = performance.now()
    const refreshed = await connectRuntimeHostAndReloadProjects(server.id).catch(() => {
      toast.error(t('taskMap.refreshFailed', 'Could not refresh projects'))
      return false
    })
    setMs(refreshed ? Math.round(performance.now() - start) : null)
    setChecking(false)
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <div className="flex min-w-0 items-center gap-1.5">
        <Status className="size-3.5 shrink-0" />
        <span className="truncate font-medium">{server.name}</span>
        <span className="shrink-0 text-2xs text-muted-foreground" role="status">
          {checking || (!connected && probing)
            ? t('taskMap.checking', 'Checking')
            : connected
              ? t('taskMap.connected', 'Connected')
              : t('taskMap.offline', 'Offline')}
        </span>
      </div>
      {route && (
        <span className="flex min-w-0 items-center gap-1 text-2xs text-muted-foreground">
          <Route className="size-3 shrink-0" />
          <span className="truncate">{route}</span>
        </span>
      )}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
        {ms !== null && connected && (
          <span className="text-2xs text-muted-foreground tabular-nums">
            {t('taskMap.response', 'Check took {{ms}} ms', { ms })}
          </span>
        )}
        {route?.startsWith('WSS') && <PhoneSetup name={server.name} route={route} />}
        <Button size="xs" variant="ghost-inset" onClick={() => void check()} disabled={checking}>
          <RefreshCw className={checking ? 'animate-spin' : undefined} />
          {connected || probing
            ? t('taskMap.check', 'Check connection')
            : t('taskMap.reconnect', 'Reconnect')}
        </Button>
      </div>
    </div>
  )
}

export function TaskMapConnections() {
  const servers = useAppStoreKey('runtimeEnvironments').filter(isListedRemoteServer)
  if (!servers.length) {
    return null
  }
  return (
    <div className="scrollbar-sleek flex max-h-32 shrink-0 flex-col gap-1 overflow-y-auto border-b bg-muted/20 px-3 py-1.5">
      {servers.map((server) => (
        <ConnectionRow key={server.id} server={server} />
      ))}
    </div>
  )
}
