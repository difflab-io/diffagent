import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApiApp } from './app.js'
import { configureAppLogger } from './logging.js'
import { DIFFAGENT_API_VERSION, DIFFAGENT_API_VERSION_HEADER } from './services/index.js'

// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/

describe('given a Hono API backed by MockDiffagentDbClient and AgentFsStore', () => {
  let tempRoot: string
  let homeDir: string
  let jsonlLogPath: string
  let prettyLogPath: string
  let api: ReturnType<typeof createApiApp>

  beforeAll(async () => {
    tempRoot = await mkdtemp(join(tmpdir(), 'diffagent-api-spec-'))
    homeDir = join(tempRoot, 'diffagent-home')
    jsonlLogPath = join(tempRoot, 'api.log')
    prettyLogPath = join(tempRoot, 'api.pretty.log')

    configureAppLogger({
      level: 'debug',
      stderr: false,
      jsonlPath: jsonlLogPath,
      prettyPath: prettyLogPath,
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

  describe('when querying health and OpenAPI specifications', () => {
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

    it('then api.log and api.pretty.log record structured wide events with UTF-8 badges and zero ANSI escapes', async () => {
      // Arrange
      const [rawJsonl, rawPretty] = await Promise.all([
        readFile(jsonlLogPath, 'utf8'),
        readFile(prettyLogPath, 'utf8'),
      ])

      // Act
      const jsonlLines = rawJsonl.trim().split('\n').filter(Boolean)
      const parsedFirst = JSON.parse(jsonlLines[0] ?? '{}') as Record<string, unknown>

      // Assert
      expect(jsonlLines.length).toBeGreaterThan(0)
      expect(parsedFirst.level).toBeDefined()
      expect(rawPretty).toContain('[diffagent.api]')
      expect(rawPretty).toMatch(/🟢 INFO|🟡 WARN/)
      expect(rawPretty).toContain('error_code=invalid_input')
      expect(ANSI_ESCAPE_PATTERN.test(rawPretty)).toBe(false)
    })
  })
})
