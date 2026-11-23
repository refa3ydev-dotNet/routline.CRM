import { spawn, execFile, type ChildProcess } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'

interface TestServerIdentity {
  service: string
  environment: string
  isolated_database: boolean
  database: string
  database_prefix: string
  storage: string
  instance_id: string
}

const DEFAULT_TEST_SERVER_URL = 'http://127.0.0.1:18000'
const DEFAULT_FRONTEND_URL = 'http://localhost:3100'

function assertValidIdentity(data: unknown, source: string): TestServerIdentity {
  if (!data || typeof data !== 'object') {
    throw new Error(`[Real E2E] ${source} returned non-JSON or empty identity payload.`)
  }
  const id = data as Partial<TestServerIdentity>
  if (
    id.service !== 'Routine.TestServer' ||
    id.environment !== 'Testing' ||
    id.isolated_database !== true ||
    id.storage !== 'TestStorageStore' ||
    typeof id.database !== 'string' ||
    !id.database.startsWith('RoutineCrm_E2E_') ||
    typeof id.instance_id !== 'string' ||
    id.instance_id.length === 0
  ) {
    throw new Error(
      `[Real E2E] Refusing to run tests against ${source}: unexpected server identity (${JSON.stringify(data)}).`
    )
  }
  return id as TestServerIdentity
}

async function fetchIdentity(url: string): Promise<TestServerIdentity> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const res = await fetch(`${url}/api/v1/test-server/identity`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const json = await res.json()
    return assertValidIdentity(json, url)
  } finally {
    clearTimeout(timer)
  }
}

async function isPortOpen(host: string, port: number): Promise<boolean> {
  return await new Promise((resolve) => {
    const socket = new net.Socket()
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => {
      socket.destroy()
      resolve(false)
    })
    socket.connect(port, host)
  })
}

async function runCommand(cmd: string, args: string[], cwd: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(cmd, args, { cwd, stdio: 'pipe' })
    let output = ''
    proc.stdout?.on('data', (d) => { output += d.toString() })
    proc.stderr?.on('data', (d) => { output += d.toString() })
    proc.on('error', reject)
    proc.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}\n${output}`))
    })
  })
}

async function waitFor<T>(fn: () => Promise<T>, timeoutMs: number, label: string, abortIf?: () => string | null): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let lastErr: unknown
  while (Date.now() < deadline) {
    const abortReason = abortIf?.()
    if (abortReason) {
      throw new Error(`[Real E2E] ${label} aborted: ${abortReason}`)
    }
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 400))
    }
  }
  throw new Error(`[Real E2E] Timed out waiting for ${label}: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`)
}

async function killProcessTree(proc: ChildProcess): Promise<void> {
  if (proc.exitCode !== null || !proc.pid) return
  if (process.platform === 'win32') {
    await new Promise<void>((resolve) => {
      execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], () => resolve())
    })
  } else {
    try {
      proc.kill('SIGTERM')
    } catch {}
  }
}

export default async function globalSetup() {
  const testServerUrl = (process.env.ROUTINE_TEST_SERVER_URL || DEFAULT_TEST_SERVER_URL).replace(/\/$/, '')
  const frontendUrl = (process.env.ROUTINE_E2E_BASE_URL || DEFAULT_FRONTEND_URL).replace(/\/$/, '')
  const useExternal = process.env.ROUTINE_REAL_E2E_USE_EXTERNAL === '1'

  process.env.ROUTINE_TEST_SERVER_URL = testServerUrl
  process.env.ROUTINE_E2E_BASE_URL = frontendUrl

  if (useExternal) {
    const direct = await fetchIdentity(testServerUrl)
    const proxied = await fetchIdentity(frontendUrl)
    if (direct.instance_id !== proxied.instance_id || direct.database !== proxied.database) {
      throw new Error(
        `[Real E2E] Frontend proxy ${frontendUrl} is not forwarding to TestServer ${testServerUrl}.`
      )
    }
    process.env.ROUTINE_TEST_SERVER_INSTANCE_ID = direct.instance_id
    process.env.ROUTINE_TEST_SERVER_DB = direct.database
    return async () => {}
  }

  const tsParsed = new URL(testServerUrl)
  const feParsed = new URL(frontendUrl)
  const tsHost = tsParsed.hostname
  const tsPort = Number(tsParsed.port || '18000')
  const feHost = feParsed.hostname === 'localhost' ? '127.0.0.1' : feParsed.hostname
  const fePort = Number(feParsed.port || '3100')

  if (await isPortOpen(tsHost, tsPort)) {
    throw new Error(
      `[Real E2E] Port ${tsPort} on ${tsHost} is already in use. Refusing to share a port with an existing API server.`
    )
  }
  if (await isPortOpen(feHost, fePort)) {
    throw new Error(
      `[Real E2E] Port ${fePort} on ${feHost} is already in use. Refusing to reuse an unverified Next.js server.`
    )
  }

  const rootDir = process.cwd()
  const backendDir = path.resolve(rootDir, '..', 'backend')
  const buildConfig = process.env.ROUTINE_TEST_SERVER_CONFIG === 'Release' ? 'Release' : 'Debug'
  const testServerProj = path.join(backendDir, 'tests', 'Routine.TestServer', 'Routine.TestServer.csproj')
  const testServerDll = path.join(backendDir, 'tests', 'Routine.TestServer', 'bin', buildConfig, 'net10.0', 'Routine.TestServer.dll')

  await runCommand('dotnet', ['build', testServerProj, '-c', buildConfig, '-v', 'q'], rootDir)

  let testServerProc: ChildProcess | null = null
  let nextProc: ChildProcess | null = null
  let cleanedUp = false
  const serverLogs: string[] = []
  const nextLogs: string[] = []

  const cleanup = async () => {
    if (cleanedUp) return
    cleanedUp = true

    if (nextProc) {
      await killProcessTree(nextProc)
      nextProc = null
    }

    if (testServerProc && testServerProc.exitCode === null) {
      const exited = new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 20000)
        testServerProc!.once('exit', () => {
          clearTimeout(timer)
          resolve(true)
        })
      })

      try {
        await fetch(`${testServerUrl}/api/v1/test-shutdown`, { method: 'POST' })
      } catch {
        // Fallback below if shutdown endpoint unreachable
      }

      const cleanExit = await exited
      if (!cleanExit && testServerProc.exitCode === null) {
        console.error('[Real E2E] TestServer did not exit gracefully within 20s; forcing termination.')
        await killProcessTree(testServerProc)
      }
      testServerProc = null
    }
  }

  try {
    testServerProc = spawn('dotnet', ['exec', testServerDll], {
      cwd: rootDir,
      env: {
        ...process.env,
        ROUTINE_TEST_SERVER_URL: testServerUrl,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    const pushLog = (buf: string[], chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line.trim()) {
          buf.push(line)
          if (buf.length > 40) buf.shift()
        }
      }
    }

    testServerProc.stdout?.on('data', (d: Buffer) => {
      pushLog(serverLogs, d)
      if (process.env.ROUTINE_REAL_E2E_VERBOSE === '1') process.stdout.write(d)
    })
    testServerProc.stderr?.on('data', (d: Buffer) => {
      pushLog(serverLogs, d)
      if (process.env.ROUTINE_REAL_E2E_VERBOSE === '1') process.stderr.write(d)
    })

    const identity = await waitFor(
      async () => {
        const id = await fetchIdentity(testServerUrl)
        const ready = await fetch(`${testServerUrl}/health/ready`)
        if (!ready.ok) throw new Error(`health/ready returned ${ready.status}`)
        return id
      },
      60000,
      'Routine.TestServer',
      () => (testServerProc?.exitCode !== null ? `exited with code ${testServerProc?.exitCode}\n${serverLogs.join('\n')}` : null)
    )

    process.env.ROUTINE_TEST_SERVER_INSTANCE_ID = identity.instance_id
    process.env.ROUTINE_TEST_SERVER_DB = identity.database

    nextProc = spawn(
      process.execPath,
      [path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next'), 'dev', '--webpack', '-p', String(fePort)],
      {
        cwd: rootDir,
        env: {
          ...process.env,
          ROUTINE_BACKEND_URL: testServerUrl,
          ROUTINE_NEXT_DIST_DIR: '.next-e2e',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    )

    nextProc.stdout?.on('data', (d: Buffer) => pushLog(nextLogs, d))
    nextProc.stderr?.on('data', (d: Buffer) => pushLog(nextLogs, d))

    await waitFor(
      async () => {
        const loginRes = await fetch(`${frontendUrl}/login`)
        if (!loginRes.ok) throw new Error(`/login returned ${loginRes.status}`)
        const proxied = await fetchIdentity(frontendUrl)
        if (proxied.instance_id !== identity.instance_id || proxied.database !== identity.database) {
          throw new Error('Next.js proxy identity mismatch')
        }
        return proxied
      },
      120000,
      'Next.js E2E frontend',
      () => (nextProc?.exitCode !== null ? `exited with code ${nextProc?.exitCode}\n${nextLogs.join('\n')}` : null)
    )

    return cleanup
  } catch (err) {
    await cleanup()
    throw err
  }
}
