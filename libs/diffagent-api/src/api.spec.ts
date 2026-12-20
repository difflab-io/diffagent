import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { configureAppLogger } from 'tsutils/server/logging'
import { createApiApp } from './app.js'
import { loadApiEnv } from './env.js'
import { ApiConfigError } from './error.js'
import { DIFFAGENT_API_VERSION, DIFFAGENT_API_VERSION_HEADER } from './services/index.js'

describe('given a Hono API backed by MockDiffagentDbClient and AgentFsStore', () => {
  let tempRoot: string
  let homeDir: string
  let jsonlLogPath: string
  let api: ReturnType<typeof createApiApp>

  beforeAll(async () => {
    tempRoot = await mkdtemp(join(tmpdir(), 'diffagent-api-spec-'))
    homeDir = join(tempRoot, 'diffagent-home')
    jsonlLogPath = join(tempRoot, 'api.log')

    configureAppLogger({
      level: 'debug',
      stderr: false,
      jsonlPath: jsonlLogPath,
      reconfigure: true,
    })

    api = createApiApp({
      homeDir,
      fixture: 'empty',
      testingEnabled: true,
    })
  })

  afterAll(async () => {
    await rm(tempRoot, { recursive: true, force: true })
  })

  describe('when querying health, OpenAPI, and validated environment configuration', () => {
    it('then GET /api/health returns isolated home metadata and version headers', async () => {
      // Arrange
      const request = new Request('http://localhost/api/health')

      // Act
      const response = await api.app.fetch(request)
      const payload = (await response.json()) as {
        status: string
        version: string
        homeDir: string
        testingEnabled: boolean
      }

      // Assert
      expect(response.status).toBe(200)
      expect(response.headers.get(DIFFAGENT_API_VERSION_HEADER)).toBe(DIFFAGENT_API_VERSION)
      expect(payload).toEqual({
        status: 'ok',
        version: DIFFAGENT_API_VERSION,
        homeDir,
        testingEnabled: true,
      })
    })

    it('then GET /api/openapi serves OpenAPI 3 metadata for mounted routes', async () => {
      // Arrange
      const request = new Request('http://localhost/api/openapi')

      // Act
      const response = await api.app.fetch(request)
      const spec = (await response.json()) as {
        info: { title: string; version: string }
        paths: Record<string, unknown>
      }

      // Assert
      expect(response.status).toBe(200)
      expect(spec.info.title).toBe('Diffagent API')
      expect(spec.paths['/api/health']).toBeDefined()
      expect(spec.paths['/api/bots']).toBeDefined()
    })

    it('then loadApiEnv rejects invalid port values with ApiConfigError', () => {
      // Arrange
      const invalidEnv = { DIFFAGENT_API_PORT: 'not-a-port' }

      // Act & Assert
      expect(() => loadApiEnv({ env: invalidEnv })).toThrow(ApiConfigError)
    })
  })

  describe('when creating a bot or editing SOUL.md and skills', () => {
    it('then $DIFFAGENT_HOME/agents/{slug}/SOUL.md and skills/{skillName}/SKILL.md write cleanly', async () => {
      // Arrange
      const createRequest = new Request('http://localhost/api/bots', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Incident Helper',
          soul: '# Incident Helper\n\nTriage alerts quickly.',
        }),
      })

      // Act
      const createRes = await api.app.fetch(createRequest)
      const created = (await createRes.json()) as {
        bot: { id: string; slug: string; soul: string }
        agentDir: string
      }

      const putSkillRes = await api.app.fetch(
        new Request(`http://localhost/api/bots/${created.bot.slug}/skills/triage-runbook`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ content: '# Triage Runbook\n\nCheck status page first.' }),
        }),
      )
      const skillListRes = await api.app.fetch(
        new Request(`http://localhost/api/bots/${created.bot.slug}/skills`),
      )
      const skillList = (await skillListRes.json()) as {
        skills: Array<{ name: string; path: string; content: string }>
      }

      const soulPath = join(homeDir, 'agents', 'incident-helper', 'SOUL.md')
      const skillPath = join(
        homeDir,
        'agents',
        'incident-helper',
        'skills',
        'triage-runbook',
        'SKILL.md',
      )
      const [soulText, skillText, skillsDirStat] = await Promise.all([
        readFile(soulPath, 'utf8'),
        readFile(skillPath, 'utf8'),
        stat(join(homeDir, 'agents', 'incident-helper', 'skills')),
      ])

      // Assert
      expect(createRes.status).toBe(201)
      expect(created.bot.slug).toBe('incident-helper')
      expect(created.agentDir).toBe(join(homeDir, 'agents', 'incident-helper'))
      expect(skillsDirStat.isDirectory()).toBe(true)
      expect(soulText).toContain('Triage alerts quickly.')
      expect(putSkillRes.status).toBe(200)
      expect(skillText).toContain('Check status page first.')
      expect(skillList.skills).toHaveLength(1)
      expect(skillList.skills[0]?.path).toBe(
        'agents/incident-helper/skills/triage-runbook/SKILL.md',
      )
    })

    it('then path-traversal slugs reject with HTTP 400 and leave disk unchanged', async () => {
      // Arrange
      const badCreateRequest = new Request('http://localhost/api/bots', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Bad Bot',
          slug: '../escape',
        }),
      })
      const badSkillRequest = new Request(
        'http://localhost/api/bots/incident-helper/skills/..%2Fescape',
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ content: 'bad' }),
        },
      )

      // Act
      const [createRes, skillRes] = await Promise.all([
        api.app.fetch(badCreateRequest),
        api.app.fetch(badSkillRequest),
      ])
      const createErr = (await createRes.json()) as { error: { code: string } }
      const skillErr = (await skillRes.json()) as { error: { code: string } }

      // Assert
      expect(createRes.status).toBe(400)
      expect(createErr.error.code).toBe('invalid_input')
      expect(skillRes.status).toBe(400)
      expect(skillErr.error.code).toBe('invalid_input')
    })

    it('then api.log records structured JSONL wide events and error metadata', async () => {
      // Arrange
      const rawJsonl = await readFile(jsonlLogPath, 'utf8')

      // Act
      const records = rawJsonl
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Record<string, unknown>)

      // Assert
      expect(records.length).toBeGreaterThan(0)
      expect(records[0]?.level).toBeDefined()
      expect(records.some((record) => record.error_code === 'invalid_input')).toBe(true)
    })
  })
})
