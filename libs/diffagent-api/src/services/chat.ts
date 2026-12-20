import { randomUUID } from 'node:crypto'
import type { BotDiskStore } from 'diffagent-bot'
import type {
  ApprovalDecision,
  ApprovalRequest,
  ChatMessageRecord,
  DiffagentDbClient,
  ExecutionStep,
  MessageFeed,
  ModelUsageTotals,
} from 'diffagent-db'
import type { AgentGateway, GatewayStreamEvent } from 'diffagent-gateway'
import { createLibLogger, type Logger } from 'tsutils/server/logging'
import { ApiHttpError } from '../error.js'

// Types -----------------------------------------------------------------------
/** SSE frame yielded by `ChatService.streamReply` for Hono `streamSSE`. */
export type ChatSsePayload =
  | { event: 'message_start'; data: { userMessage: ChatMessageRecord; assistantMessageId: string } }
  | { event: 'step_start'; data: { step: ExecutionStep } }
  | { event: 'step_end'; data: { stepId: string; durationMs: number; summary: string } }
  | { event: 'text_delta'; data: { delta: string } }
  | { event: 'approval_required'; data: { approval: ApprovalRequest } }
  | { event: 'turn_complete'; data: { message: ChatMessageRecord } }
  | { event: 'turn_error'; data: { code: string; message: string } }

interface TurnAccumulator {
  steps: ExecutionStep[]
  accumulated: string
  approval: ApprovalRequest | null
  usage: (ModelUsageTotals & { durationMs: number }) | null
  failedEvent: Extract<GatewayStreamEvent, { type: 'turn_error' }> | null
}

function applyGatewayEvent(acc: TurnAccumulator, event: GatewayStreamEvent): ChatSsePayload | null {
  if (event.type === 'step_start') {
    const step: ExecutionStep = {
      id: event.stepId,
      kind: event.kind,
      label: event.label,
      summary: 'Running…',
      durationMs: 0,
      status: 'running',
    }
    acc.steps.push(step)
    return { event: 'step_start', data: { step } }
  }
  if (event.type === 'step_end') {
    const target = acc.steps.find((item) => item.id === event.stepId)
    if (target) {
      target.durationMs = event.durationMs
      target.summary = event.summary
      target.status = 'completed'
    }
    return {
      event: 'step_end',
      data: { stepId: event.stepId, durationMs: event.durationMs, summary: event.summary },
    }
  }
  if (event.type === 'text_delta') {
    acc.accumulated += event.delta
    return { event: 'text_delta', data: { delta: event.delta } }
  }
  if (event.type === 'approval_required') {
    acc.approval = event.approval
    return { event: 'approval_required', data: { approval: event.approval } }
  }
  if (event.type === 'turn_complete') {
    acc.usage = event.usage
    return null
  }
  acc.failedEvent = event
  return { event: 'turn_error', data: { code: event.code, message: event.message } }
}

function buildConversationHistory(
  feed: MessageFeed | null,
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return (feed?.messages ?? [])
    .filter((msg) => msg.role === 'user' || msg.role === 'assistant')
    .slice(-12)
    .map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    }))
}

// API -------------------------------------------------------------------------
/**
 * Domain service orchestrating persistent bot chat streams, unread cursors, approvals, and Pi SDK turns.
 */
export class ChatService {
  private readonly db: DiffagentDbClient
  private readonly botStore: BotDiskStore
  private readonly gateway: AgentGateway
  private readonly logger: Logger

  /**
   * Construct a chat service over storage, local bot disk files, and the LLM gateway.
   *
   * @param db - Persistence boundary (`DiffagentDbClient`).
   * @param botStore - Disk store providing `SOUL.md` and `skills/{skillName}/SKILL.md`.
   * @param gateway - Streaming `AgentGateway` (Pi SDK + OpenRouter).
   * @param logger - Optional category logger.
   */
  constructor(
    db: DiffagentDbClient,
    botStore: BotDiskStore,
    gateway: AgentGateway,
    logger: Logger = createLibLogger(['api', 'chat']),
  ) {
    this.db = db
    this.botStore = botStore
    this.gateway = gateway
    this.logger = logger
  }

  /** Fetch the persistent desktop message feed and unread metadata for a bot. */
  async getMessageFeed(botId: string): Promise<MessageFeed> {
    this.botStore.resolveBotDir(botId)
    const feed = await this.db.listMessages(botId)
    if (!feed) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    return feed
  }

  /** Mark a bot's stream as read through `lastReadMessageId`. */
  async markRead(botId: string, lastReadMessageId: string): Promise<{ unreadCount: number }> {
    this.botStore.resolveBotDir(botId)
    const result = await this.db.markRead(botId, lastReadMessageId)
    if (!result) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    this.logger.debug('chat.marked_read {botId} {lastReadMessageId}', { botId, lastReadMessageId })
    return result
  }

  /** Resolve a pending inline tool approval gate on a bot's message feed. */
  async resolveApproval(
    botId: string,
    approvalId: string,
    decision: ApprovalDecision,
  ): Promise<ApprovalRequest> {
    this.botStore.resolveBotDir(botId)
    const resolved = await this.db.resolveApproval(botId, approvalId, decision)
    if (!resolved) {
      throw new ApiHttpError(
        404,
        'not_found',
        `Approval "${approvalId}" not found for bot "${botId}"`,
      )
    }
    this.logger.info('chat.approval.resolved {botId} {approvalId} {decision}', {
      botId,
      approvalId,
      decision,
    })
    return resolved
  }

  /**
   * Append a user message, stream the bot reply from `AgentGateway`, and persist the completed turn.
   *
   * @param botId - Target bot slug.
   * @param content - User prompt text.
   * @param signal - Optional abort signal triggered when the client cancels the SSE request.
   */
  async *streamReply(
    botId: string,
    content: string,
    signal?: AbortSignal,
  ): AsyncIterable<ChatSsePayload> {
    this.botStore.resolveBotDir(botId)
    const bot = await this.db.getBot(botId)
    if (!bot) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }

    const [existingFeed, diskSoul, skills, userSettings] = await Promise.all([
      this.db.listMessages(botId),
      this.botStore.readDirective(bot.slug),
      this.botStore.listSkills(bot.slug),
      this.db.getUserSettings(),
    ])

    const userMessage: ChatMessageRecord = {
      id: `msg-${randomUUID().slice(0, 8)}`,
      botId: bot.id,
      role: 'user',
      author: userSettings.displayName,
      content: content.trim(),
      createdAt: new Date().toISOString(),
      durationMs: null,
      usage: null,
      steps: [],
      approval: null,
    }
    await this.db.appendMessage(bot.id, userMessage)

    const assistantMessageId = `msg-${randomUUID().slice(0, 8)}`
    yield { event: 'message_start', data: { userMessage, assistantMessageId } }

    const acc: TurnAccumulator = {
      steps: [],
      accumulated: '',
      approval: null,
      usage: null,
      failedEvent: null,
    }

    for await (const event of this.gateway.streamTurn(
      {
        botId: bot.id,
        botName: bot.name,
        model: bot.model,
        soul: diskSoul ?? bot.soul,
        skills,
        history: buildConversationHistory(existingFeed),
        prompt: userMessage.content,
      },
      signal,
    )) {
      const sseFrame = applyGatewayEvent(acc, event)
      if (sseFrame) yield sseFrame
    }

    if (acc.failedEvent) {
      await this.persistFailedTurn(bot.id, bot.name, bot.model, assistantMessageId, acc)
      return
    }

    const assistantMessage = await this.persistSucceededTurn(
      bot.id,
      bot.name,
      bot.model,
      assistantMessageId,
      acc,
    )
    yield { event: 'turn_complete', data: { message: assistantMessage } }
  }

  private async persistFailedTurn(
    botId: string,
    botName: string,
    model: string,
    assistantMessageId: string,
    acc: TurnAccumulator,
  ): Promise<void> {
    await this.db.recordRun({
      botId,
      sessionId: `sess_desktop_${botId}`,
      channel: 'desktop',
      model,
      status: acc.failedEvent?.code === 'aborted' ? 'cancelled' : 'failed',
      durationMs: 1,
      tokensInput: 0,
      tokensOutput: 0,
      tokensCached: 0,
      costUsdMicros: 0,
    })
    if (acc.accumulated.trim().length > 0) {
      await this.db.appendMessage(botId, {
        id: assistantMessageId,
        botId,
        role: 'assistant',
        author: botName,
        content: acc.accumulated,
        createdAt: new Date().toISOString(),
        durationMs: null,
        usage: null,
        steps: acc.steps,
        approval: acc.approval,
      })
    }
  }

  private async persistSucceededTurn(
    botId: string,
    botName: string,
    model: string,
    assistantMessageId: string,
    acc: TurnAccumulator,
  ): Promise<ChatMessageRecord> {
    const usage = acc.usage
    const assistantMessage: ChatMessageRecord = {
      id: assistantMessageId,
      botId,
      role: 'assistant',
      author: botName,
      content: acc.accumulated,
      createdAt: new Date().toISOString(),
      durationMs: usage?.durationMs ?? null,
      usage: usage
        ? {
            tokensInput: usage.tokensInput,
            tokensOutput: usage.tokensOutput,
            tokensCached: usage.tokensCached,
            costUsdMicros: usage.costUsdMicros,
          }
        : null,
      steps: acc.steps,
      approval: acc.approval,
    }
    await this.db.appendMessage(botId, assistantMessage)
    await this.db.recordRun({
      botId,
      sessionId: `sess_desktop_${botId}`,
      channel: 'desktop',
      model,
      status: 'succeeded',
      durationMs: usage?.durationMs ?? 1,
      tokensInput: usage?.tokensInput ?? 0,
      tokensOutput: usage?.tokensOutput ?? 0,
      tokensCached: usage?.tokensCached ?? 0,
      costUsdMicros: usage?.costUsdMicros ?? 0,
    })
    return assistantMessage
  }
}
