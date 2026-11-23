import { afterEach, expect, it, vi } from 'vitest'
import { httpApi, resetApiSession, setApiWorkspace } from './http-api'

afterEach(() => { resetApiSession(); vi.unstubAllGlobals() })

it('cancels the actual fetch when its caller aborts or the workspace changes', async () => {
  const signals: AbortSignal[] = []
  vi.stubGlobal('fetch', vi.fn((_url: unknown, init: RequestInit) => new Promise((_resolve, reject) => {
    const signal = init.signal!
    signals.push(signal)
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
  })))
  setApiWorkspace('workspace-a')
  const controller = new AbortController()
  const first = httpApi.get('/auth/csrf', {}, { signal: controller.signal })
  controller.abort()
  await first
  expect(signals[0].aborted).toBe(true)

  const second = httpApi.get('/auth/csrf')
  setApiWorkspace('workspace-b')
  await second
  expect(signals[1].aborted).toBe(true)
})
