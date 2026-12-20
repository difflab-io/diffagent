import type { BotDiskStore } from 'diffagent-bot'
import type {
  BotConnectionPolicy,
  BotRecord,
  BotSkillRecord,
  CreateBotInput,
  DiffagentDbClient,
  UpdateBotInput,
} from 'diffagent-db'
import { createLibLogger, type Logger } from 'tsutils/server/logging'
import { ApiHttpError } from '../error.js'

// API -------------------------------------------------------------------------
/**
 * Domain service coordinating bot metadata (`DiffagentDbClient`) with disk directives (`BotDiskStore`).
 */
export class BotService {
  private readonly db: DiffagentDbClient
  private readonly botStore: BotDiskStore
  private readonly logger: Logger

  /**
   * Construct a bot service over the configured persistence client and bot disk store.
   *
   * @param db - Persistence boundary (`MockDiffagentDbClient` or real database client).
   * @param botStore - Local `$DIFFAGENT_HOME/agents/{slug}/` disk store from `diffagent-bot`.
   * @param logger - Optional category logger.
   */
  constructor(
    db: DiffagentDbClient,
    botStore: BotDiskStore,
    logger: Logger = createLibLogger(['api', 'bots']),
  ) {
    this.db = db
    this.botStore = botStore
    this.logger = logger
  }

  /** List all configured bots, syncing disk `SOUL.md` when present. */
  async listBots(): Promise<BotRecord[]> {
    const bots = await this.db.listBots()
    return await Promise.all(
      bots.map(async (bot) => {
        const diskSoul = await this.botStore.readDirective(bot.slug)
        return diskSoul !== null ? { ...bot, soul: diskSoul } : bot
      }),
    )
  }

  /** Fetch one bot by slug, throwing `404` when missing. */
  async getBotOrThrow(botId: string): Promise<{ bot: BotRecord; agentDir: string }> {
    const agentDir = this.botStore.resolveBotDir(botId)
    const bot = await this.db.getBot(botId)
    if (!bot) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    const diskSoul = await this.botStore.readDirective(bot.slug)
    return {
      bot: diskSoul !== null ? { ...bot, soul: diskSoul } : bot,
      agentDir,
    }
  }

  /** Create a bot in storage and scaffold `$DIFFAGENT_HOME/agents/{slug}/SOUL.md` and `skills/`. */
  async createBot(input: CreateBotInput): Promise<{ bot: BotRecord; agentDir: string }> {
    if (input.slug !== undefined) {
      this.botStore.resolveBotDir(input.slug)
    }
    const bot = await this.db.createBot(input)
    const paths = await this.botStore.scaffoldBot(bot.slug, bot.soul, bot.name)
    this.logger.info('bot.created {botId} {agentDir}', { botId: bot.id, agentDir: paths.agentDir })
    return { bot, agentDir: paths.agentDir }
  }

  /** Update a bot's metadata and write any updated `SOUL.md` to disk. */
  async updateBot(
    botId: string,
    patch: UpdateBotInput,
  ): Promise<{ bot: BotRecord; agentDir: string }> {
    const agentDir = this.botStore.resolveBotDir(botId)
    const updated = await this.db.updateBot(botId, patch)
    if (!updated) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    if (patch.soul !== undefined) {
      await this.botStore.writeDirective(updated.slug, patch.soul)
    }
    this.logger.info('bot.updated {botId}', { botId: updated.id })
    return { bot: updated, agentDir }
  }

  /** Delete a bot from storage and remove its local directory. */
  async deleteBot(botId: string): Promise<void> {
    this.botStore.resolveBotDir(botId)
    const deleted = await this.db.deleteBot(botId)
    if (!deleted) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    await this.botStore.deleteBotDir(botId)
    this.logger.info('bot.deleted {botId}', { botId })
  }

  /** Replace per-bot connector enablement and tool approval policies. */
  async updateConnections(
    botId: string,
    connections: BotConnectionPolicy[],
  ): Promise<{ bot: BotRecord; agentDir: string }> {
    const agentDir = this.botStore.resolveBotDir(botId)
    const updated = await this.db.updateBotConnections(botId, connections)
    if (!updated) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    this.logger.info('bot.connections.updated {botId} {count}', {
      botId: updated.id,
      count: connections.length,
    })
    return { bot: updated, agentDir }
  }

  /** List skills stored under `$DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/SKILL.md`. */
  async listSkills(botId: string): Promise<BotSkillRecord[]> {
    const { bot } = await this.getBotOrThrow(botId)
    return await this.botStore.listSkills(bot.slug)
  }

  /** Create or update `$DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/SKILL.md`. */
  async putSkill(botId: string, skillName: string, content: string): Promise<BotSkillRecord> {
    const { bot } = await this.getBotOrThrow(botId)
    return await this.botStore.writeSkill(bot.slug, skillName, content)
  }

  /** Delete `$DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/`. */
  async deleteSkill(botId: string, skillName: string): Promise<void> {
    const { bot } = await this.getBotOrThrow(botId)
    const deleted = await this.botStore.deleteSkill(bot.slug, skillName)
    if (!deleted) {
      throw new ApiHttpError(404, 'not_found', `Skill "${skillName}" not found for bot "${botId}"`)
    }
  }
}
