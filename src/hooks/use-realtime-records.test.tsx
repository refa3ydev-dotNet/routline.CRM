import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RealtimeEvent, RealtimeHandlers, RealtimeStatus } from '@/lib/realtime-client'

const channel = vi.hoisted(() => ({
  handlers: null as RealtimeHandlers | null,
  initial: 'disconnected' as RealtimeStatus,
  release: vi.fn(),
}))
vi.mock('@/lib/realtime-client', () => ({
  openRealtime: (_workspace: string, handlers: RealtimeHandlers) => {
    channel.handlers = handlers
    handlers.onStatus(channel.initial)
    return channel.release
  },
}))
import { useRealtimeRecords } from './use-realtime-records'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let container: HTMLDivElement
let root: Root
const notice: RealtimeEvent = { event_id: 'e1', resource: 'contacts', action: 'updated', record_id: 'c1',
  occurred_at: '2026-10-30T00:00:00Z', contract_version: 1 }

beforeEach(() => {
  vi.useFakeTimers()
  channel.initial = 'disconnected'
  channel.release.mockClear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
})

async function mount() {
  const onChange = vi.fn()
  function Probe() {
    useRealtimeRecords({ workspaceId: 'workspace', resources: ['contacts'], onChange })
    return null
  }
  await act(async () => root.render(<Probe />))
  return onChange
}
async function status(value: RealtimeStatus) {
  await act(async () => channel.handlers!.onStatus(value))
}

describe('realtime record reconciliation', () => {
  it('re-reads after the first delayed subscription, covering the HTTP-to-subscribe gap', async () => {
    const onChange = await mount()
    expect(onChange).not.toHaveBeenCalled()
    await status('connecting')
    await status('connected')
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: true })
  })

  it('reconciles an already-connected subscription snapshot without duplicate status reads', async () => {
    channel.initial = 'connected'
    const onChange = await mount()
    await status('connected')
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: true })
  })

  it('re-reads on reconnect and replaces an outstanding burst timer with one complete read', async () => {
    const onChange = await mount()
    await status('connected')
    onChange.mockClear()
    await act(async () => channel.handlers!.onEvent(notice))
    await status('reconnecting')
    await status('connected')
    await act(async () => vi.advanceTimersByTime(1000))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: true })
  })

  it('coalesces watched notices and ignores other resources', async () => {
    const onChange = await mount()
    await act(async () => {
      channel.handlers!.onEvent({ ...notice, resource: 'companies' })
      channel.handlers!.onEvent(notice)
      channel.handlers!.onEvent({ ...notice, event_id: 'e2' })
      vi.advanceTimersByTime(249)
    })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => vi.advanceTimersByTime(1))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: false })
  })

  it('reads within the max wait while a steady stream never goes quiet', async () => {
    const onChange = await mount()
    // A notice every 200ms keeps resetting the 250ms quiet window.
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        channel.handlers!.onEvent({ ...notice, event_id: `s${i}` })
        vi.advanceTimersByTime(200)
      })
    }
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => {
      channel.handlers!.onEvent({ ...notice, event_id: 's3' })
      vi.advanceTimersByTime(149)
    })
    expect(onChange).not.toHaveBeenCalled()
    // 750ms after the first notice, even though the last one is only 150ms old.
    await act(async () => vi.advanceTimersByTime(1))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: false })

    // The cap restarts with the next pending notice instead of carrying the old deadline.
    onChange.mockClear()
    await act(async () => {
      channel.handlers!.onEvent({ ...notice, event_id: 's4' })
      vi.advanceTimersByTime(249)
    })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => vi.advanceTimersByTime(1))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: false })
  })

  it('does not carry a cleared deadline across a resync', async () => {
    const onChange = await mount()
    await status('connected')
    await act(async () => {
      channel.handlers!.onEvent({ ...notice, event_id: 'r1' })
      vi.advanceTimersByTime(600)
    })
    await status('reconnecting')
    await status('connected')
    onChange.mockClear()
    // A fresh notice waits the full quiet window, not the 150ms left of the old cap.
    await act(async () => {
      channel.handlers!.onEvent({ ...notice, event_id: 'r2' })
      vi.advanceTimersByTime(249)
    })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => vi.advanceTimersByTime(1))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: false })
  })

  it('invalidates cached rows when an open subscription is revoked', async () => {
    const onChange = await mount()
    await status('connected')
    onChange.mockClear()
    await status('revoked')
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ resources: ['contacts'], resync: true })
  })

  it('revalidates a later revocation even after a scope-change notice used the same status', async () => {
    const onChange = await mount()
    await status('connected')
    onChange.mockClear()
    await act(async () => channel.handlers!.onStatus('revoked', 'subscription_changed'))
    await act(async () => channel.handlers!.onStatus('revoked', 'subscription_forbidden'))
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange.mock.calls.every(([update]) => update.resync)).toBe(true)
  })
})
