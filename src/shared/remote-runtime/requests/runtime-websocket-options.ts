import { lookup, resolve4, resolve6 } from 'node:dns'
import type { LookupFunction } from 'node:net'
import { remoteRuntimeConnectOptions } from '../remote-runtime-connect-bound'
import { REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES } from '../remote-runtime-memory-limits'

// A newly published tunnel can still be negatively cached by the OS.
const retryNegativeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, options, (error, address, family) => {
    if (error?.code !== 'ENOTFOUND' || hostname !== process.env.ORCA_WSS_DNS_FALLBACK_HOST) {
      callback(error, address, family)
      return
    }
    const ipv6 = options.family === 6 || options.family === 'IPv6'
    const resolve = ipv6 ? resolve6 : resolve4
    const version = ipv6 ? 6 : 4
    resolve(hostname, (failure, answers) => {
      if (failure || !answers?.length) {
        callback(error, '', 0)
      } else if (options.all) {
        callback(
          null,
          answers.map((ip) => ({ address: ip, family: version }))
        )
      } else {
        callback(null, answers[0], version)
      }
    })
  })
}

export function runtimeWebSocketOptions(
  endpoint: string,
  connectTimeoutMs?: number,
  perMessageDeflate = false
) {
  const host = process.env.ORCA_WSS_DNS_FALLBACK_HOST
  const retryDns =
    host &&
    endpoint.startsWith('wss://') &&
    URL.canParse(endpoint) &&
    new URL(endpoint).hostname === host
  return remoteRuntimeConnectOptions(
    {
      maxPayload: REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES,
      perMessageDeflate,
      ...(retryDns ? { lookup: retryNegativeLookup } : {})
    },
    connectTimeoutMs
  )
}
