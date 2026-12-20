import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { createLibLogger, type Logger } from 'tsutils/server/logging'
import { DiffagentBotError } from './errors.js'
import { buildDefaultSoul, SAFE_BOT_SLUG_PATTERN } from './templates.js'

// Types -----------------------------------------------------------------------
/** Paths created when scaffolding a bot directory on disk. */
export interface ScaffoldedBotPaths {
  agentDir: string
  soulPath: string
  skillsDir: string
}

/** Local skill document read from or written to `$DIFFAGENT_HOME/agents/{slug}/skills/{name}/SKILL.md`. */
export interface BotSkillFile {
  name: string
  path: string
  content: string
  updatedAt: string
}

// API -------------------------------------------------------------------------
/**
 * Disk store exposing declarative bot directives (`SOUL.md`) and skills (`skills/{name}/SKILL.md`)
 * under `$DIFFAGENT_HOME/agents/{slug}/` with strict slug and path-containment validation.
 */
export class BotDiskStore {
  private readonly homeDir: string
  private readonly agentsRoot: string
  private readonly logger: Logger

  /**
   * Create a bot disk store anchored at `homeDir`.
   *
   * @param homeDir - Resolved `DIFFAGENT_HOME` directory path.
   * @param logger - Optional category logger for disk-boundary diagnostics.
   */
  constructor(homeDir: string, logger: Logger = createLibLogger(['bot', 'disk'])) {
    this.homeDir = resolve(homeDir)
    this.agentsRoot = join(this.homeDir, 'agents')
    this.logger = logger
  }

  /** Return the resolved `$DIFFAGENT_HOME/agents` root directory. */
  getAgentsRoot(): string {
    return this.agentsRoot
  }

  /** Return the validated `$DIFFAGENT_HOME/agents/{slug}` directory path without mutating disk. */
  resolveBotDir(slug: string): string {
    const safeSlug = assertSafeSlug(slug, 'botId')
    return assertContainedPath(this.agentsRoot, join(this.agentsRoot, safeSlug))
  }

  /**
   * Scaffold `$DIFFAGENT_HOME/agents/{slug}/SOUL.md` and `skills/` on disk.
   *
   * @param slug - Validated bot slug.
   * @param initialSoul - Optional Markdown directive written to `SOUL.md`; defaults to `buildDefaultSoul`.
   * @param displayName - Human-readable bot name used when `initialSoul` is omitted.
   * @returns Absolute paths of the created directory, `SOUL.md`, and `skills/`.
   */
  async scaffoldBot(
    slug: string,
    initialSoul?: string,
    displayName?: string,
  ): Promise<ScaffoldedBotPaths> {
    const botDir = this.resolveBotDir(slug)
    const soulPath = assertContainedPath(botDir, join(botDir, 'SOUL.md'))
    const skillsDir = assertContainedPath(botDir, join(botDir, 'skills'))
    const content = initialSoul ?? buildDefaultSoul(displayName ?? slug)

    await mkdir(skillsDir, { recursive: true })
    await writeFile(soulPath, content.endsWith('\n') ? content : `${content}\n`, 'utf8')
    this.logger.info('bot.disk.scaffolded {slug} {agentDir}', { slug, agentDir: botDir })
    return { agentDir: botDir, soulPath, skillsDir }
  }

  /**
   * Read `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`, returning `null` when absent.
   *
   * @param slug - Validated bot slug.
   * @returns Directive Markdown content or `null` if `SOUL.md` has not been created yet.
   */
  async readDirective(slug: string): Promise<string | null> {
    const botDir = this.resolveBotDir(slug)
    const soulPath = assertContainedPath(botDir, join(botDir, 'SOUL.md'))
    try {
      return await readFile(soulPath, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  /**
   * Write updated directive Markdown to `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`.
   *
   * @param slug - Validated bot slug.
   * @param content - Updated `SOUL.md` Markdown body.
   * @returns Absolute path of the written `SOUL.md` file.
   */
  async writeDirective(slug: string, content: string): Promise<string> {
    const botDir = this.resolveBotDir(slug)
    const soulPath = assertContainedPath(botDir, join(botDir, 'SOUL.md'))
    await mkdir(botDir, { recursive: true })
    await writeFile(soulPath, content.endsWith('\n') ? content : `${content}\n`, 'utf8')
    this.logger.debug('bot.disk.directive.written {slug} {bytes}', {
      slug,
      bytes: Buffer.byteLength(content, 'utf8'),
    })
    return soulPath
  }

  /**
   * List all skills stored under `$DIFFAGENT_HOME/agents/{slug}/skills/{skillName}/SKILL.md`.
   *
   * @param slug - Validated bot slug.
   * @returns Alphabetically sorted array of skill files read from disk.
   */
  async listSkills(slug: string): Promise<BotSkillFile[]> {
    const botDir = this.resolveBotDir(slug)
    const skillsDir = assertContainedPath(botDir, join(botDir, 'skills'))
    let entries
    try {
      entries = await readdir(skillsDir, { withFileTypes: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }

    const skills: BotSkillFile[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !SAFE_BOT_SLUG_PATTERN.test(entry.name)) continue
      const skillPath = assertContainedPath(skillsDir, join(skillsDir, entry.name, 'SKILL.md'))
      try {
        const [content, info] = await Promise.all([readFile(skillPath, 'utf8'), stat(skillPath)])
        skills.push({
          name: entry.name,
          path: `agents/${slug}/skills/${entry.name}/SKILL.md`,
          content,
          updatedAt: info.mtime.toISOString(),
        })
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
        throw error
      }
    }
    return skills.sort((a, b) => a.name.localeCompare(b.name))
  }

  /**
   * Read a single skill file at `$DIFFAGENT_HOME/agents/{slug}/skills/{skillName}/SKILL.md`.
   *
   * @param slug - Validated bot slug.
   * @param skillName - Validated skill directory slug.
   * @returns Skill file metadata and content, or `null` when absent.
   */
  async readSkill(slug: string, skillName: string): Promise<BotSkillFile | null> {
    const safeSkill = assertSafeSlug(skillName, 'skillName')
    const botDir = this.resolveBotDir(slug)
    const skillPath = assertContainedPath(botDir, join(botDir, 'skills', safeSkill, 'SKILL.md'))
    try {
      const [content, info] = await Promise.all([readFile(skillPath, 'utf8'), stat(skillPath)])
      return {
        name: safeSkill,
        path: `agents/${slug}/skills/${safeSkill}/SKILL.md`,
        content,
        updatedAt: info.mtime.toISOString(),
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  /**
   * Create or update `$DIFFAGENT_HOME/agents/{slug}/skills/{skillName}/SKILL.md`.
   *
   * @param slug - Validated bot slug.
   * @param skillName - Validated skill directory slug.
   * @param content - Markdown contents of `SKILL.md`.
   * @returns Written skill metadata record.
   */
  async writeSkill(slug: string, skillName: string, content: string): Promise<BotSkillFile> {
    const safeSkill = assertSafeSlug(skillName, 'skillName')
    const botDir = this.resolveBotDir(slug)
    const skillDir = assertContainedPath(botDir, join(botDir, 'skills', safeSkill))
    const skillPath = assertContainedPath(skillDir, join(skillDir, 'SKILL.md'))

    await mkdir(skillDir, { recursive: true })
    await writeFile(skillPath, content.endsWith('\n') ? content : `${content}\n`, 'utf8')
    const info = await stat(skillPath)
    this.logger.info('bot.disk.skill.written {slug} {skillName}', { slug, skillName: safeSkill })
    return {
      name: safeSkill,
      path: `agents/${slug}/skills/${safeSkill}/SKILL.md`,
      content,
      updatedAt: info.mtime.toISOString(),
    }
  }

  /**
   * Delete `$DIFFAGENT_HOME/agents/{slug}/skills/{skillName}/` from disk.
   *
   * @param slug - Validated bot slug.
   * @param skillName - Validated skill directory slug.
   * @returns `true` if the skill directory existed and was removed.
   */
  async deleteSkill(slug: string, skillName: string): Promise<boolean> {
    const safeSkill = assertSafeSlug(skillName, 'skillName')
    const botDir = this.resolveBotDir(slug)
    const skillDir = assertContainedPath(botDir, join(botDir, 'skills', safeSkill))
    try {
      await stat(skillDir)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
      throw error
    }
    await rm(skillDir, { recursive: true, force: true })
    this.logger.info('bot.disk.skill.deleted {slug} {skillName}', { slug, skillName: safeSkill })
    return true
  }

  /**
   * Remove `$DIFFAGENT_HOME/agents/{slug}/` when deleting a bot.
   *
   * @param slug - Validated bot slug.
   */
  async deleteBotDir(slug: string): Promise<void> {
    const botDir = this.resolveBotDir(slug)
    await rm(botDir, { recursive: true, force: true })
    this.logger.info('bot.disk.deleted {slug}', { slug })
  }

  /** Remove all scaffolded directories under `$DIFFAGENT_HOME/agents/` during isolated test resets. */
  async clearAllBots(): Promise<void> {
    await rm(this.agentsRoot, { recursive: true, force: true })
    await mkdir(this.agentsRoot, { recursive: true })
    this.logger.debug('bot.disk.cleared {agentsRoot}', { agentsRoot: this.agentsRoot })
  }
}

// Helpers ---------------------------------------------------------------------
function assertSafeSlug(value: string, fieldName: string): string {
  const trimmed = value.trim()
  if (!SAFE_BOT_SLUG_PATTERN.test(trimmed)) {
    throw new DiffagentBotError(
      'invalid_slug',
      `${fieldName} "${value}" must match ${SAFE_BOT_SLUG_PATTERN.source} without path separators`,
    )
  }
  return trimmed
}

function assertContainedPath(rootDir: string, targetPath: string): string {
  const resolvedRoot = resolve(rootDir)
  const resolvedTarget = resolve(targetPath)
  const rel = relative(resolvedRoot, resolvedTarget)
  if (
    !rel ||
    rel.startsWith('..') ||
    rel.includes(`..${process.platform === 'win32' ? '\\' : '/'}`)
  ) {
    throw new DiffagentBotError('path_escape', 'Resolved bot path escapes DIFFAGENT_HOME')
  }
  return resolvedTarget
}
