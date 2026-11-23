import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ links: [] as Array<{
  state: string; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; invoke: ReturnType<typeof vi.fn>;
  events: Record<string, (...args: unknown[]) => unknown>; reconnected?: () => Promise<void>; reconnecting?: () => void;
}> }))
vi.mock('./http-api', () => ({ currentAccessToken: async () => 'test-token' }))
vi.mock('@microsoft/signalr', () => ({
  HubConnectionState: { Connected: 'Connected' }, LogLevel: { Error: 4 },
  HubConnectionBuilder: class {
    withUrl() { return this } withAutomaticReconnect() { return this } configureLogging() { return this }
    build() {
      const link = {
        state: 'Disconnected', events: {} as Record<string, (...args: unknown[]) => unknown>,
        start: vi.fn(async () => { link.state = 'Connected' }),
        stop: vi.fn(async () => { link.state = 'Disconnected' }),
        invoke: vi.fn(async () => ({ subscribed: true })),
        on(name: string, callback: (...args: unknown[]) => unknown) { link.events[name] = callback },
        onreconnected(callback: () => Promise<void>) { Object.assign(link, { reconnected: callback }) },
        onreconnecting(callback: () => void) { Object.assign(link, { reconnecting: callback }) },
        onclose() {},
      }
      state.links.push(link)
      return link
    }
  },
}))
import { openRealtime, resetRealtimeClient } from './realtime-client'
const tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
const handlers = () => ({ onEvent: vi.fn(), onStatus: vi.fn() })
afterEach(async () => { resetRealtimeClient(); await tick(); state.links.length = 0 })

describe('shared realtime resource subscriptions', () => {
  it('preserves the legacy contacts subscription', async () => {
    openRealtime('workspace', handlers())
    await tick()
    expect(state.links).toHaveLength(1)
    expect(state.links[0].invoke).toHaveBeenCalledWith('Subscribe', 'workspace')
  })

  it('shares one connection for simultaneous contact and deal listeners, and narrows on release', async () => {
    const contact = handlers(); const deal = handlers()
    const releaseContact = openRealtime('workspace', contact)
    openRealtime('workspace', deal, ['deals'])
    await tick()
    expect(state.links).toHaveLength(1)
    const link = state.links[0]
    expect(link.invoke).toHaveBeenLastCalledWith('SubscribeResources', 'workspace', ['contacts', 'deals'])
    const event = { event_id: 'event-1', resource: 'deals', action: 'updated', record_id: 'deal' }
    link.events['record-changed'](event)
    link.events['record-changed'](event)
    expect(deal.onEvent).toHaveBeenCalledExactlyOnceWith(event)
    expect(contact.onEvent).not.toHaveBeenCalled()
    releaseContact()
    await tick()
    expect(link.invoke).toHaveBeenLastCalledWith('SubscribeResources', 'workspace', ['deals'])
  })

  it('rejects late events from an old workspace connection', async () => {
    const old = handlers(); const current = handlers()
    openRealtime('old', old, ['deals'])
    await tick()
    const first = state.links[0]
    openRealtime('new', current, ['deals'])
    await tick()
    first.events['record-changed']({ event_id: 'old-event', resource: 'deals' })
    expect(current.onEvent).not.toHaveBeenCalled()
    expect(old.onEvent).not.toHaveBeenCalled()
    expect(first.stop).toHaveBeenCalled()
  })

  it('resubscribes to deals after reconnecting', async () => {
    const listener = handlers()
    openRealtime('workspace', listener, ['deals'])
    await tick()
    const link = state.links[0]
    link.invoke.mockClear()
    link.reconnecting!()
    await link.reconnected!()
    expect(link.invoke).toHaveBeenCalledWith('SubscribeResources', 'workspace', ['deals'])
    expect(listener.onStatus).toHaveBeenLastCalledWith('connected', undefined)
  })
})
