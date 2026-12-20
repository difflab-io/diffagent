import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
  type TestInfo,
} from '@playwright/test'
import { spawn, type ChildProcess } from 'node:child_process'
import { appendFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import {
  captureDirectoryTree,
  transformJsonlToPrettyLog,
  writePayloadSnapshot,
  writeTextSnapshot,
} from '../common/pretty-log'
import { assertIsolatedTestHome, isolatedEnv, slugify } from '../common/test-utils'

export { expect }

/** Isolated desktop bridge and live local Hono API context under `e2e/outputs/desktop/<spec>/<slug>/`. */
export interface DesktopContext {
  directory: string
  home: string
  ipcLogPath: string
  apiUrl: string
  apiLogPath: string
  apiPrettyLogPath: string
  payloadsDir: string
  screenshotsDir: string
  emit: (event: string, payload?: unknown) => Promise<void>
  resetApi: (fixture?: 'seeded' | 'empty') => Promise<void>
  saveScreenshot: (name: string) => Promise<string>
  savePayload: (name: string, payload: unknown) => Promise<string>
  saveAgentsTree: (name: string, label: string) => Promise<string>
  writePrettyLog: () => Promise<string>
}

/** Shared Playwright page + desktop host session created once per BDD scenario group. */
export interface DesktopSession {
  page: Page
  desktop: DesktopContext
  close: () => Promise<void>
}

/** Startup options for `launchDesktopSession`. */
export interface LaunchDesktopSessionOptions {
  suite: string
  fixture?: 'seeded' | 'empty'
}

interface BridgeMessage {
  id?: number
  ok?: unknown
  error?: { message?: string } | string
  event?: string
  payload?: unknown
}

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const outputsRoot = join(repoRoot, 'e2e', 'outputs')
const apiServerEntry = join(repoRoot, 'libs', 'diffagent-api', 'src', 'serve.ts')
const desktopBinary = join(
  repoRoot,
  'apps',
  'diffagent-desktop',
  'target',
  'debug',
  process.platform === 'win32' ? 'diffagent-desktop.exe' : 'diffagent-desktop',
)

async function emit(page: Page, event: string, payload?: unknown): Promise<void> {
  if (page.isClosed()) return
  await page
    .evaluate(
      async ({ name, data }) => {
        await (
          window as unknown as {
            desktopTestEmit: (event: string, payload?: unknown) => Promise<void>
          }
        ).desktopTestEmit(name, data)
      },
      { name: event, data: payload },
    )
    .catch(() => {})
}

async function spawnLocalApiServer(options: {
  home: string
  apiLogPath: string
  fixture: 'seeded' | 'empty'
}): Promise<{ process: ChildProcess; apiUrl: string }> {
  const child = spawn('bun', ['run', apiServerEntry], {
    cwd: repoRoot,
    env: {
      ...isolatedEnv(options.home),
      DIFFAGENT_API_PORT: '0',
      DIFFAGENT_API_TESTING: '1',
      DIFFAGENT_API_FIXTURE: options.fixture,
      DIFFAGENT_API_LOG_PATH: options.apiLogPath,
      DIFFAGENT_LOG: 'debug',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const apiUrl = await new Promise<string>((resolveReady, rejectReady) => {
    let stderrBuf = ''
    const timer = setTimeout(() => {
      rejectReady(new Error(`Timed out waiting for local Hono API server. stderr:\n${stderrBuf}`))
    }, 10000)

    child.stderr?.on('data', (chunk: Buffer) => {
      stderrBuf += chunk.toString('utf8')
    })

    child.once('exit', (code) => {
      clearTimeout(timer)
      rejectReady(
        new Error(`Local Hono API server exited early with code ${code}. stderr:\n${stderrBuf}`),
      )
    })

    const rl = createInterface({ input: child.stdout! })
    rl.on('line', (line) => {
      try {
        const parsed = JSON.parse(line.trim()) as { event?: string; apiUrl?: string }
        if (parsed.event === 'ready' && parsed.apiUrl) {
          clearTimeout(timer)
          rl.close()
          resolveReady(parsed.apiUrl)
        }
      } catch {
        // Ignore non-JSON lines on stdout.
      }
    })
  })

  return { process: child, apiUrl }
}

async function startDesktopSession(options: {
  page: Page
  browserContext?: BrowserContext
  specName: string
  slug: string
  headerFile: string
  headerProject: string
  headerLabel: string
  fixture: 'seeded' | 'empty'
}): Promise<DesktopSession> {
  const { page, browserContext, specName, slug } = options
  const directory = join(outputsRoot, 'desktop', specName, slug)
  const home = join(directory, 'diffagent-home')
  const ipcLogPath = join(directory, 'ipc.log')
  const apiLogPath = join(directory, 'api.log')
  const apiPrettyLogPath = join(directory, 'api.pretty.log')
  const payloadsDir = join(directory, 'payloads')
  const screenshotsDir = join(directory, 'screenshots')

  assertIsolatedTestHome(home)
  await rm(directory, { recursive: true, force: true })
  await mkdir(home, { recursive: true })
  await mkdir(payloadsDir, { recursive: true })
  await mkdir(screenshotsDir, { recursive: true })
  await writeFile(
    ipcLogPath,
    `# Spec: ${options.headerFile}\n# Project: ${options.headerProject}\n# Suite: ${options.headerLabel}\n`,
    'utf8',
  )

  let logChain: Promise<void> = Promise.resolve()
  function appendIpcLog(line: string): Promise<void> {
    logChain = logChain.then(() => appendFile(ipcLogPath, `${line}\n`, 'utf8'))
    return logChain
  }

  const apiServer = await spawnLocalApiServer({
    home,
    apiLogPath,
    fixture: options.fixture,
  })

  const bridge = spawn(desktopBinary, ['--ipc-bridge', home], {
    env: {
      ...isolatedEnv(home),
      DIFFAGENT_IPC_BRIDGE: '1',
      DIFFAGENT_API_URL: apiServer.apiUrl,
    },
    stdio: ['pipe', 'pipe', 'inherit'],
  })

  let nextId = 1
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (reason: Error) => void }
  >()

  const rl = createInterface({ input: bridge.stdout })
  rl.on('line', (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    const logged = appendIpcLog(`<- ${trimmed}`)
    let msg: BridgeMessage
    try {
      msg = JSON.parse(trimmed) as BridgeMessage
    } catch {
      return
    }
    if (msg.event) {
      const eventName = msg.event
      const payload = msg.payload
      void logged.then(() => emit(page, eventName, payload))
      return
    }
    if (typeof msg.id === 'number') {
      const waiter = pending.get(msg.id)
      if (!waiter) return
      pending.delete(msg.id)
      if ('error' in msg && msg.error !== undefined) {
        const errMsg =
          typeof msg.error === 'object' && msg.error && 'message' in msg.error
            ? String(msg.error.message)
            : String(msg.error)
        void logged.then(() => waiter.reject(new Error(errMsg)))
      } else {
        const ok = msg.ok
        void logged.then(() => waiter.resolve(ok))
      }
    }
  })

  async function invokeBridge(command: string, args: Record<string, unknown>): Promise<unknown> {
    const id = nextId++
    const frame = JSON.stringify({ id, command, args })
    await appendIpcLog(`-> ${frame}`)
    return new Promise((resolvePromise, rejectPromise) => {
      pending.set(id, { resolve: resolvePromise, reject: rejectPromise })
      bridge.stdin.write(`${frame}\n`)
    })
  }

  const desktop: DesktopContext = {
    directory,
    home,
    ipcLogPath,
    apiUrl: apiServer.apiUrl,
    apiLogPath,
    apiPrettyLogPath,
    payloadsDir,
    screenshotsDir,
    emit: (eventName, payload) => emit(page, eventName, payload),
    resetApi: async (fixture = 'seeded') => {
      const res = await fetch(`${apiServer.apiUrl}/testing/reset`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fixture, cleanAgentsDir: true }),
      })
      expect(res.status).toBe(204)
    },
    saveScreenshot: async (name: string) => {
      const fileName = name.endsWith('.png') ? name : `${name}.png`
      const target = join(screenshotsDir, fileName)
      await page.screenshot({ path: target })
      return target
    },
    savePayload: async (name: string, payload: unknown) => {
      const fileName = name.endsWith('.json') ? name : `${name}.json`
      return await writePayloadSnapshot(payloadsDir, fileName, payload)
    },
    saveAgentsTree: async (name: string, label: string) => {
      const fileName = name.endsWith('.txt') ? name : `${name}.txt`
      const tree = await captureDirectoryTree(join(home, 'agents'), label)
      return await writeTextSnapshot(payloadsDir, fileName, tree)
    },
    writePrettyLog: async () => await transformJsonlToPrettyLog(apiLogPath, apiPrettyLogPath),
  }

  await page.addInitScript((url) => {
    ;(window as unknown as { __DIFFAGENT_API_URL__: string }).__DIFFAGENT_API_URL__ = url
  }, apiServer.apiUrl)
  await page.exposeFunction(
    'desktopTestInvoke',
    async (command: string, args: Record<string, unknown> = {}) => {
      if (command === 'plugin:window|destroy') {
        return null
      }
      return await invokeBridge(command, args)
    },
  )
  await page.goto('/e2e/desktop/fixture.html')
  await expect(page.locator('.document-status')).toContainText('diffagent-desktop v0.1.0')
  await expect(page.getByRole('main', { name: 'Main content' })).toBeFocused()

  return {
    page,
    desktop,
    close: async () => {
      try {
        if (!page.isClosed()) await page.close()
        if (browserContext) await browserContext.close()
      } finally {
        rl.close()
        bridge.stdin.end()
        bridge.kill()
        apiServer.process.kill()
        await transformJsonlToPrettyLog(apiLogPath, apiPrettyLogPath).catch(() => {})
        await logChain.catch(() => {})
      }
    },
  }
}

// API -------------------------------------------------------------------------
/**
 * Launch a shared isolated desktop app session for a `beforeAll` scenario group.
 *
 * @param browser - Playwright browser provided to `beforeAll`.
 * @param testInfo - Playwright test metadata used to derive the isolated output folder.
 * @param options - Scenario suite name and initial fixture mode (`seeded` or `empty`).
 * @returns Mounted `page`, isolated `desktop` context, and `close()` teardown hook.
 */
export async function launchDesktopSession(
  browser: Browser,
  testInfo: TestInfo,
  options: LaunchDesktopSessionOptions,
): Promise<DesktopSession> {
  const browserContext = await browser.newContext()
  const page = await browserContext.newPage()
  const specName = basename(testInfo.file, '.spec.ts') || 'shell'
  const slug = slugify(`${testInfo.project.name}-${options.suite}`)

  return await startDesktopSession({
    page,
    browserContext,
    specName,
    slug,
    headerFile: testInfo.file,
    headerProject: testInfo.project.name,
    headerLabel: options.suite,
    fixture: options.fixture ?? 'seeded',
  })
}

// Fixtures --------------------------------------------------------------------
export const test = base.extend<{ desktop: DesktopContext }>({
  desktop: async ({ page }, use, testInfo) => {
    const specName = basename(testInfo.file, '.spec.ts') || 'shell'
    const slug = slugify(`${testInfo.project.name}-${testInfo.title}`)
    const session = await startDesktopSession({
      page,
      specName,
      slug,
      headerFile: testInfo.file,
      headerProject: testInfo.project.name,
      headerLabel: testInfo.title,
      fixture: 'seeded',
    })
    try {
      await use(session.desktop)
    } finally {
      if (testInfo.status !== testInfo.expectedStatus && !page.isClosed()) {
        await testInfo.attach('failure', {
          body: await page.screenshot({ timeout: 2000 }),
          contentType: 'image/png',
        })
      }
      await session.close()
    }
  },
})
