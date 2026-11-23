import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr'
import { currentAccessToken } from './http-api'

/** A change notice. Only current readers receive a record id; invalidation may omit it. No field values travel here. */
export interface RealtimeEvent {
  event_id: string
  resource: string
  action: string
  record_id: string | null
  occurred_at: string
  contract_version: number
}

/** `revoked` means the server withdrew the subscription on this open connection. */
export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'revoked'

export interface RealtimeHandlers {
  onEvent: (event: RealtimeEvent) => void
  onStatus: (status: RealtimeStatus, reason?: string) => void
}

interface Entry extends RealtimeHandlers {
  id: number
  workspaceId: string
  resources: string[]
}

const hubUrl = (process.env.NEXT_PUBLIC_REALTIME_URL || '/hubs/realtime').replace(/\/$/, '')
/** Backoff for our own retries after the client's automatic reconnect gives up. */
const retryDelays = [0, 1000, 3000, 10000, 30000]
/** Duplicates are allowed by the at-least-once outbox, so recently seen ids are ignored. */
const seenLimit = 500

const entries = new Map<number, Entry>()
let nextEntry = 1
let connection: HubConnection | null = null
let workspace: string | null = null
let starting: Promise<boolean> | null = null
let startingTarget: string | null = null
let generation = 0
let retry: ReturnType<typeof setTimeout> | null = null
let retryAttempt = 0
let status: RealtimeStatus = 'disconnected'
let subscribedKey: string | null = null
let subscribing: Promise<boolean> | null = null
const seen = new Set<string>()
const seenOrder: string[] = []

function notify(next: RealtimeStatus, reason?: string) {
  status = next
  for (const entry of entries.values()) if (entry.workspaceId === workspace) entry.onStatus(next, reason)
}

function remember(event: RealtimeEvent): boolean {
  if (seen.has(event.event_id)) return false
  seen.add(event.event_id)
  seenOrder.push(event.event_id)
  const oldest = seenOrder.length > seenLimit ? seenOrder.shift() : undefined
  if (oldest !== undefined) seen.delete(oldest)
  return true
}

function deliver(event: RealtimeEvent) {
  if (!remember(event)) return
  for (const entry of entries.values())
    if (entry.workspaceId === workspace && entry.resources.includes(event.resource)) entry.onEvent(event)
}

async function subscribe(link: HubConnection, target: string): Promise<boolean> {
  if (connection !== link || workspace !== target) return false
  if (subscribing) {
    await subscribing
    return subscribe(link, target)
  }
  const resources = [...new Set([...entries.values()].filter(entry => entry.workspaceId === target)
    .flatMap(entry => entry.resources))].sort()
  const key = resources.join(',')
  if (!key) return false
  if (key === subscribedKey) return true
  notify('connecting')
  const attempt = (async () => {
  try {
    // The refusal is a value: the server never sends exception details to a client.
    const result = await link.invoke<{ subscribed: boolean; reason?: string | null }>(
      ...(key === 'contacts' ? ['Subscribe', target] : ['SubscribeResources', target, resources]) as [string, ...unknown[]])
    if (connection !== link || workspace !== target) return false
    if (result?.subscribed) { subscribedKey = key; notify('connected'); return true }
    notify('revoked', result?.reason || 'workspace_forbidden')
    return false
  } catch {
    // The transport died while negotiating; the close handler schedules the retry.
    return false
  }
  })()
  subscribing = attempt
  try { return await attempt } finally { if (subscribing === attempt) subscribing = null }
}

function scheduleRetry() {
  notify('disconnected')
  if (retry || entries.size === 0 || !workspace) return
  const delay = retryDelays[Math.min(retryAttempt++, retryDelays.length - 1)]
  retry = setTimeout(() => {
    retry = null
    const target = workspace
    if (target && entries.size > 0) void ensure(target)
  }, delay)
}

async function stop() {
  generation++
  status = 'disconnected'
  if (retry) { clearTimeout(retry); retry = null }
  const link = connection
  connection = null
  workspace = null
  starting = null
  startingTarget = null
  subscribedKey = null
  subscribing = null
  if (!link) return
  try { await link.stop() } catch { /* the transport is already gone */ }
}

async function start(target: string): Promise<boolean> {
  const stopping = stop()
  const epoch = generation
  await stopping
  if (generation !== epoch || ![...entries.values()].some(entry => entry.workspaceId === target)) return false
  workspace = target
  const link = new HubConnectionBuilder()
    .withUrl(hubUrl, {
      // Same in-memory token as the HTTP transport, asked for again on every (re)connect.
      accessTokenFactory: async () => (await currentAccessToken()) || '',
    })
    .withAutomaticReconnect(retryDelays)
    .configureLogging(LogLevel.Error)
    .build()
  connection = link
  const current = () => connection === link && workspace === target
  link.on('record-changed', (event: RealtimeEvent) => { if (current()) deliver(event) })
  link.on('subscription-revoked', (reason: string) => {
    if (current()) { subscribedKey = null; notify('revoked', reason) }
  })
  link.onreconnecting(() => { if (current()) { subscribedKey = null; notify('reconnecting') } })
  link.onreconnected(async () => {
    // Groups belong to the old connection; the subscription is re-authorized before any delivery.
    if (current() && await subscribe(link, target)) retryAttempt = 0
  })
  link.onclose(() => { if (current()) { subscribedKey = null; scheduleRetry() } })
  notify('connecting')
  try {
    await link.start()
  } catch {
    // The first attempt failed (API down, session expired); the retry loop owns what comes next.
    if (current()) scheduleRetry()
    return false
  }
  if (!await subscribe(link, target)) return false
  retryAttempt = 0
  return true
}

function ensure(target: string): Promise<boolean> {
  if (workspace === target && connection?.state === HubConnectionState.Connected) return subscribe(connection, target)
  if (startingTarget === target && starting) return starting
  const attempt = start(target).finally(() => {
    if (starting === attempt) { starting = null; startingTarget = null }
  })
  starting = attempt
  startingTarget = target
  return attempt
}

/**
 * Joins the one connection this tab keeps for the signed-in user and asks to be told about changes
 * in `workspaceId`. Release the returned function when the screen stops caring; the connection is
 * closed when nothing is left listening. A different workspace replaces the subscription, so a tab
 * never listens to two workspaces at once.
 */
export function openRealtime(workspaceId: string, handlers: RealtimeHandlers, resources = ['contacts']): () => void {
  const id = nextEntry++
  entries.set(id, { ...handlers, id, workspaceId, resources })
  handlers.onStatus(status === 'connected' ? 'connecting' : status)
  void ensure(workspaceId)
  return () => {
    if (!entries.delete(id)) return
    if (entries.size === 0) void stop()
    else if (workspace) void ensure(workspace)
  }
}

/** Only for tests: forget every listener and the remembered event ids. */
export function resetRealtimeClient() {
  entries.clear()
  seen.clear()
  seenOrder.length = 0
  retryAttempt = 0
  void stop()
}
