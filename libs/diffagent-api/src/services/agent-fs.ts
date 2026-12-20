import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { SAFE_SLUG_PATTERN, type BotSkillRecord } from 'diffagent-db'
import { createLibLogger, type Logger } from 'tsutils/server/logging'
import { ApiHttpError } from '../error.js'

// Types -----------------------------------------------------------------------
/** Paths created when scaffolding a local agent directory on disk. */
export interface ScaffoldedAgentPaths {
  agentDir: string
  soulPath: string
  skillsDir: string
}

// Helpers ---------------------------------------------------------------------
function assertSafeSlug(value: string, fieldName: string): string {
  const trimmed = value.trim()
  if (!SAFE_SLUG_PATTERN.test(trimmed)) {
    throw new ApiHttpError(
      400,
      'invalid_input',
      `${fieldName} "${value}" must match ${SAFE_SLUG_PATTERN.source} without path separators`,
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
    throw new ApiHttpError(400, 'invalid_input', 'Resolved agent path escapes DIFFAGENT_HOME')
  }
  return resolvedTarget
}

// API -------------------------------------------------------------------------
/**
 * Filesystem store managing declarative agent files under `$DIFFAGENT_HOME/agents/{slug}/`.
 *
 * Writes `SOUL.md` and `skills/{skillName}/SKILL.md` with strict path-traversal guards.
 */
export class AgentFsStore {
  private readonly homeDir: string
  private readonly agentsRoot: string
  private readonly logger: Logger

  /**
   * Create a filesystem store anchored at `homeDir`.
   *
   * @param homeDir - Resolved `DIFFAGENT_HOME` directory path.
   * @param logger - Optional category logger for service boundary traces.
   */
  constructor(homeDir: string, logger: Logger = createLibLogger(['api', 'agent-fs'])) {
    this.homeDir = resolve(homeDir)
    this.agentsRoot = join(this.homeDir, 'agents')
    this.logger = logger
  }

  /** Return the resolved `$DIFFAGENT_HOME/agents` root directory. */
  getAgentsRoot(): string {
    return this.agentsRoot
  }

  /** Return the validated `$DIFFAGENT_HOME/agents/{slug}` directory path without mutating disk. */
  resolveAgentDir(slug: string): string {
    const safeSlug = assertSafeSlug(slug, 'botId')
    return assertContainedPath(this.agentsRoot, join(this.agentsRoot, safeSlug))
  }

  /**
   * Scaffold `$DIFFAGENT_HOME/agents/{slug}/SOUL.md` and `skills/` on disk.
   *
   * @param slug - Validated bot slug.
   * @param initialSoul - Markdown content written to `SOUL.md`.
   * @returns Absolute paths of the created directory, `SOUL.md`, and `skills/`.
   */
  async scaffoldAgent(slug: string, initialSoul: string): Promise<ScaffoldedAgentPaths> {
    const agentDir = this.resolveAgentDir(slug)
    const soulPath = assertContainedPath(agentDir, join(agentDir, 'SOUL.md'))
    const skillsDir = assertContainedPath(agentDir, join(agentDir, 'skills'))

    await mkdir(skillsDir, { recursive: true })
    await writeFile(soulPath, initialSoul.endsWith('\n') ? initialSoul : `${initialSoul}\n`, 'utf8')
    this.logger.info('agent.fs.scaffolded {slug} {agentDir}', { slug, agentDir })
    return { agentDir, soulPath, skillsDir }
  }

  /**
   * Read `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`, returning `null` if absent.
   *
   * @param slug - Validated bot slug.
   * @returns File contents or `null` when `SOUL.md` does not exist yet.
   */
  async readSoulOrNull(slug: string): Promise<string | null> {
    const agentDir = this.resolveAgentDir(slug)
    const soulPath = assertContainedPath(agentDir, join(agentDir, 'SOUL.md'))
    try {
      return await readFile(soulPath, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  /**
   * Write updated Markdown content to `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`.
   *
   * @param slug - Validated bot slug.
   * @param content - Updated `SOUL.md` Markdown body.
   * @returns Absolute path of the written `SOUL.md` file.
   */
  async writeSoul(slug: string, content: string): Promise<string> {
    const agentDir = this.resolveAgentDir(slug)
    const soulPath = assertContainedPath(agentDir, join(agentDir, 'SOUL.md'))
    await mkdir(agentDir, { recursive: true })
    await writeFile(soulPath, content.endsWith('\n') ? content : `${content}\n`, 'utf8')
    this.logger.debug('agent.fs.soul.written {slug} {bytes}', {
      slug,
      bytes: Buffer.byteLength(content, 'utf8'),
    })
    return soulPath
  }

  /**
   * List all skills stored under `$DIFFAGENT_HOME/agents/{slug}/skills/{skillName}/SKILL.md`.
   *
   * @param slug - Validated bot slug.
   * @returns Sorted array of skill records read from disk.
   */
  async listSkills(slug: string): Promise<BotSkillRecord[]> {
    const agentDir = this.resolveAgentDir(slug)
    const skillsDir = assertContainedPath(agentDir, join(agentDir, 'skills'))
    let entries
    try {
      entries = await readdir(skillsDir, { withFileTypes: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }

    const skills: BotSkillRecord[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !SAFE_SLUG_PATTERN.test(entry.name)) continue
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
   * Create or update `$DIFFAGENT_HOME/agents/{slug}/skills/{skillName}/SKILL.md`.
   *
   * @param slug - Validated bot slug.
   * @param skillName - Validated skill directory slug.
   * @param content - Markdown contents of `SKILL.md`.
   * @returns Written skill metadata record.
   */
  async writeSkill(slug: string, skillName: string, content: string): Promise<BotSkillRecord> {
    const safeSkill = assertSafeSlug(skillName, 'skillName')
    const agentDir = this.resolveAgentDir(slug)
    const skillDir = assertContainedPath(agentDir, join(agentDir, 'skills', safeSkill))
    const skillPath = assertContainedPath(skillDir, join(skillDir, 'SKILL.md'))

    await mkdir(skillDir, { recursive: true })
    await writeFile(skillPath, content.endsWith('\n') ? content : `${content}\n`, 'utf8')
    const info = await stat(skillPath)
    this.logger.info('agent.fs.skill.written {slug} {skillName}', { slug, skillName: safeSkill })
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
    const agentDir = this.resolveAgentDir(slug)
    const skillDir = assertContainedPath(agentDir, join(agentDir, 'skills', safeSkill))
    try {
      await stat(skillDir)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
      throw error
    }
    await rm(skillDir, { recursive: true, force: true })
    this.logger.info('agent.fs.skill.deleted {slug} {skillName}', { slug, skillName: safeSkill })
    return true
  }

  /**
   * Remove `$DIFFAGENT_HOME/agents/{slug}/` when deleting a bot.
   *
   * @param slug - Validated bot slug.
   */
  async deleteAgentDir(slug: string): Promise<void> {
    const agentDir = this.resolveAgentDir(slug)
    await rm(agentDir, { recursive: true, force: true })
    this.logger.info('agent.fs.deleted {slug}', { slug })
  }

  /**
   * Remove all scaffolded directories under `$DIFFAGENT_HOME/agents/` during isolated test resets.
   */
  async clearAllAgents(): Promise<void> {
    await rm(this.agentsRoot, { recursive: true, force: true })
    await mkdir(this.agentsRoot, { recursive: true })
    this.logger.debug('agent.fs.cleared {agentsRoot}', { agentsRoot: this.agentsRoot })
  }
}
