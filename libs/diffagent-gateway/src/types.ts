import type { ApprovalRequest, BotSkillRecord, ModelUsageTotals } from 'diffagent-db'

// Types -----------------------------------------------------------------------
/** Prior chat turn supplied to `AgentGateway.streamTurn`. */
export interface GatewayHistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

/** Input payload for executing one streaming agent turn. */
export interface GatewayTurnInput {
  botId: string
  botName: string
  model: string
  soul: string
  skills: readonly BotSkillRecord[]
  history: readonly GatewayHistoryMessage[]
  prompt: string
}

/** Typed event emitted over SSE while an agent turn streams. */
export type GatewayStreamEvent =
  | { type: 'step_start'; stepId: string; kind: 'tool' | 'generation' | 'retriever'; label: string }
  | { type: 'step_end'; stepId: string; durationMs: number; summary: string }
  | { type: 'text_delta'; delta: string }
  | { type: 'approval_required'; approval: ApprovalRequest }
  | { type: 'turn_complete'; usage: ModelUsageTotals & { durationMs: number } }
  | {
      type: 'turn_error'
      code: 'provider_unconfigured' | 'upstream_error' | 'aborted'
      message: string
    }

/**
 * Isolated execution boundary for streaming agent turns.
 *
 * Swapping Pi SDK + OpenRouter for a full multi-step agent backend affects only this interface.
 */
export interface AgentGateway {
  /** Execute one streaming prompt turn and yield ordered `GatewayStreamEvent` frames. */
  streamTurn(input: GatewayTurnInput, signal?: AbortSignal): AsyncIterable<GatewayStreamEvent>
}
