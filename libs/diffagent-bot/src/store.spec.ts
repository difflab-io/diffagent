import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DiffagentBotError } from './errors.js'
import { BotDiskStore } from './store.js'
import { buildDefaultSoul } from './templates.js'

// Setup -----------------------------------------------------------------------
let tempRoot = ''
let store: BotDiskStore

beforeAll(async () => {
  tempRoot = await mkdtemp(join(tmpdir(), 'diffagent-bot-spec-'))
  store = new BotDiskStore(join(tempRoot, 'diffagent-home'))
})

// Tests -----------------------------------------------------------------------
describe('Given an isolated bot directory on disk', () => {
  describe('When a bot is scaffolded with the default directive', () => {
    it('writes SOUL.md and reads the directive back from disk', async () => {
      // Arrange
      const expected = buildDefaultSoul('Release Captain')

      // Act
      const paths = await store.scaffoldBot('release-captain', undefined, 'Release Captain')
      const directive = await store.readDirective('release-captain')

      // Assert
      expect(paths.soulPath).toContain(join('agents', 'release-captain', 'SOUL.md'))
      expect(directive).toBe(expected)
    })
  })

  describe('When updating a bot directive and managing its skills', () => {
    it('persists updated SOUL.md content and skill files on disk', async () => {
      // Arrange
      const nextDirective = '# Release Captain\n\nVerify changelogs before tagging.'

      // Act
      await store.writeDirective('release-captain', nextDirective)
      await store.writeSkill('release-captain', 'release-check', '# Release Check\n\nRun checks.')
      const [directive, skill, skills] = await Promise.all([
        store.readDirective('release-captain'),
        store.readSkill('release-captain', 'release-check'),
        store.listSkills('release-captain'),
      ])
      const removed = await store.deleteSkill('release-captain', 'release-check')

      // Assert
      expect(directive?.trim()).toBe(nextDirective)
      expect(skill?.name).toBe('release-check')
      expect(skills.map((item) => item.name)).toEqual(['release-check'])
      expect(removed).toBe(true)
      expect(await store.listSkills('release-captain')).toEqual([])
    })
  })

  describe('When given a path-traversal slug', () => {
    it('rejects the slug with DiffagentBotError without mutating disk', async () => {
      // Arrange
      const badSlug = '../escape'

      // Act & Assert
      expect(() => store.resolveBotDir(badSlug)).toThrow(DiffagentBotError)
      await expect(store.writeSkill('release-captain', '../escape', 'bad')).rejects.toThrow(
        DiffagentBotError,
      )
    })
  })
})

// Cleanup ---------------------------------------------------------------------
afterAll(async () => {
  if (tempRoot) {
    await rm(tempRoot, { recursive: true, force: true })
  }
})
