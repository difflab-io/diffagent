import { createLibLogger } from 'tsutils/logging'
import {
  getModels,
  stream,
  type AssistantMessage,
  type Context,
  type Message,
  type Model,
  type Usage,
} from '@mariozechner/pi-ai'
import { DEFAULT_BOT_MODEL, type BotSkillRecord } from 'diffagent-db'
import type { AgentGateway, GatewayStreamEvent, GatewayTurnInput } from './types.js'

// Constants -------------------------------------------------------------------
const logger = createLibLogger(['gateway'])
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'

// Types -----------------------------------------------------------------------
/** Configuration options for `PiOpenRouterGateway`. */
export interface PiOpenRouterGatewayOptions {
  apiKey?: string | null
  defaultModel?: string
}

// Helpers ---------------------------------------------------------------------
function toCostUsdMicros(usage: Usage | undefined): number {
  const totalUsd = usage?.cost?.total ?? 0
  if (!Number.isFinite(totalUsd) || totalUsd <= 0) return 0
  return Math.round(totalUsd * 1_000_000)
}

function buildFallbackAssistantMessage(
  content: string,
  modelId: string,
  now: number,
): AssistantMessage {
  return {
    role: 'assistant',
    content: [{ type: 'text', text: content }],
    api: 'openai-completions',
    provider: 'openrouter',
    model: modelId,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: 'stop',
    timestamp: now,
  }
}

/**
 * Compose the system prompt injected into Pi SDK from the bot's `SOUL.md` and disk skills.
 *
 * @param soul - Contents of `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`.
 * @param skills - Active `skills/{name}/SKILL.md` files read from disk.
 * @returns Combined system prompt string.
 */
export function buildSystemPrompt(soul: string, skills: readonly BotSkillRecord[]): string {
  const sections: string[] = []
  const trimmedSoul = soul.trim()
  if (trimmedSoul) {
    sections.push(trimmedSoul)
  }
  if (skills.length > 0) {
    const skillBlocks = skills.map(
      (skill) => `### Skill: ${skill.name} (${skill.path})\n${skill.content.trim()}`,
    )
    sections.push(`## Installed Skills\n\n${skillBlocks.join('\n\n')}`)
  }
  return sections.join('\n\n') || 'You are a concise, helpful local Diffagent assistant.'
}

/**
 * Resolve a Pi SDK `Model` descriptor for OpenRouter, falling back to an OpenAI-compatible descriptor.
 *
 * @param modelId - OpenRouter model slug (for example `deepseek/deepseek-chat-v3-0324`).
 * @returns Pi SDK `Model` object ready for `stream()`.
 */
export function resolveOpenRouterModel(modelId: string): Model<'openai-completions'> {
  const catalog = getModels('openrouter')
  const match = catalog.find((item) => item.id === modelId)
  if (match && match.api === 'openai-completions') {
    return match as Model<'openai-completions'>
  }
  return {
    id: modelId,
    name: modelId,
    api: 'openai-completions',
    provider: 'openrouter',
    baseUrl: OPENROUTER_BASE_URL,
    reasoning: false,
    input: ['text'],
    cost: { input: 0.14, output: 0.28, cacheRead: 0.014, cacheWrite: 0 },
    contextWindow: 65536,
    maxTokens: 4096,
  }
}

function buildGatewayContext(input: GatewayTurnInput, modelId: string): Context {
  const systemPrompt = buildSystemPrompt(input.soul, input.skills)
  const now = Date.now()
  const messages: Message[] = input.history.map((turn, index) => {
    const timestamp = now - (input.history.length - index) * 1000
    return turn.role === 'user'
      ? { role: 'user', content: turn.content, timestamp }
      : buildFallbackAssistantMessage(turn.content, modelId, timestamp)
  })
  messages.push({ role: 'user', content: input.prompt, timestamp: now })
  return { systemPrompt, messages }
}

interface TurnUsageAccumulator {
  tokensInput: number
  tokensOutput: number
  tokensCached: number
  costUsdMicros: number
}

function createTurnError(
  code: 'provider_unconfigured' | 'upstream_error' | 'aborted',
  message: string,
): GatewayStreamEvent {
  return { type: 'turn_error', code, message }
}

function recordDoneUsage(target: TurnUsageAccumulator, usage: Usage | undefined): void {
  target.tokensInput = usage?.input ?? 0
  target.tokensOutput = usage?.output ?? 0
  target.tokensCached = usage?.cacheRead ?? 0
  target.costUsdMicros = toCostUsdMicros(usage)
}

function mapPiErrorEvent(
  botId: string,
  reason: string,
  errorMessage: string | undefined,
): GatewayStreamEvent {
  const code = reason === 'aborted' ? 'aborted' : 'upstream_error'
  const message = errorMessage ?? 'OpenRouter stream failed'
  logger.error('gateway.openrouter.stream.error {botId} {code} {message}', {
    botId,
    code,
    message,
  })
  return createTurnError(code, message)
}

// API -------------------------------------------------------------------------
/**
 * Pi SDK (`@mariozechner/pi-ai`) gateway executing live streaming turns against OpenRouter.
 */
export class PiOpenRouterGateway implements AgentGateway {
  private readonly explicitApiKey: string | null | undefined
  private readonly defaultModel: string

  /**
   * Create a Pi SDK OpenRouter gateway.
   *
   * @param options - Optional API key override (`null` forces unconfigured mode) and default model.
   */
  constructor(options: PiOpenRouterGatewayOptions = {}) {
    this.explicitApiKey = options.apiKey
    this.defaultModel =
      options.defaultModel ?? process.env.DIFFAGENT_DEFAULT_MODEL?.trim() ?? DEFAULT_BOT_MODEL
  }

  /** Stream one prompt turn over Pi SDK + OpenRouter, yielding ordered `GatewayStreamEvent`s. */
  async *streamTurn(
    input: GatewayTurnInput,
    signal?: AbortSignal,
  ): AsyncIterable<GatewayStreamEvent> {
    const apiKey = this.resolveApiKey()
    const modelId = input.model?.trim() || this.defaultModel

    if (!apiKey) {
      logger.warn('gateway.openrouter.unconfigured {botId} {model}', {
        botId: input.botId,
        model: modelId,
      })
      yield createTurnError(
        'provider_unconfigured',
        'OPENROUTER_API_KEY is not configured. Set OPENROUTER_API_KEY to stream live turns.',
      )
      return
    }

    const startedAt = performance.now()
    const stepId = `gen-${Date.now()}`
    const model = resolveOpenRouterModel(modelId)
    const context = buildGatewayContext(input, modelId)

    logger.debug('gateway.openrouter.stream.start {botId} {model} {skillCount}', {
      botId: input.botId,
      model: modelId,
      skillCount: input.skills.length,
    })

    yield { type: 'step_start', stepId, kind: 'generation', label: modelId }

    const usage: TurnUsageAccumulator = {
      tokensInput: 0,
      tokensOutput: 0,
      tokensCached: 0,
      costUsdMicros: 0,
    }

    try {
      const terminated = yield* this.consumePiStream(
        input.botId,
        stream(model, context, { apiKey, signal }),
        usage,
        signal,
      )
      if (terminated) return

      yield* this.finalizeTurn(input.botId, modelId, stepId, startedAt, usage)
    } catch (error) {
      yield this.mapStreamException(input.botId, error, signal)
    }
  }

  private resolveApiKey(): string | null {
    if (this.explicitApiKey !== undefined) return this.explicitApiKey
    return process.env.OPENROUTER_API_KEY?.trim() ?? null
  }

  private async *consumePiStream(
    botId: string,
    eventStream: ReturnType<typeof stream>,
    usage: TurnUsageAccumulator,
    signal?: AbortSignal,
  ): AsyncGenerator<GatewayStreamEvent, boolean> {
    for await (const event of eventStream) {
      if (signal?.aborted) {
        yield createTurnError('aborted', 'Stream cancelled by user.')
        return true
      }
      if (event.type === 'text_delta' && event.delta) {
        yield { type: 'text_delta', delta: event.delta }
      } else if (event.type === 'done') {
        recordDoneUsage(usage, event.message.usage)
      } else if (event.type === 'error') {
        yield mapPiErrorEvent(botId, event.reason, event.error.errorMessage)
        return true
      }
    }
    return false
  }

  private *finalizeTurn(
    botId: string,
    modelId: string,
    stepId: string,
    startedAt: number,
    usage: TurnUsageAccumulator,
  ): Generator<GatewayStreamEvent> {
    const durationMs = Math.max(1, Math.round(performance.now() - startedAt))
    yield {
      type: 'step_end',
      stepId,
      durationMs,
      summary: `${usage.tokensInput} in / ${usage.tokensOutput} out / ${usage.tokensCached} cached`,
    }
    yield {
      type: 'turn_complete',
      usage: { ...usage, durationMs },
    }
    logger.info('gateway.openrouter.stream.complete {botId} {model} {durationMs} {tokensOutput}', {
      botId,
      model: modelId,
      durationMs,
      tokensOutput: usage.tokensOutput,
    })
  }

  private mapStreamException(
    botId: string,
    error: unknown,
    signal?: AbortSignal,
  ): GatewayStreamEvent {
    if (signal?.aborted) {
      return createTurnError('aborted', 'Stream cancelled by user.')
    }
    const message = error instanceof Error ? error.message : String(error)
    logger.error('gateway.openrouter.stream.exception {botId} {message}', { botId, message })
    return createTurnError('upstream_error', message)
  }
}

/**
 * Convenience factory constructing a `PiOpenRouterGateway` instance.
 *
 * @param options - Optional API key override and default OpenRouter model.
 * @returns Configured `AgentGateway`.
 */
export function createOpenRouterGateway(options?: PiOpenRouterGatewayOptions): AgentGateway {
  return new PiOpenRouterGateway(options)
}
