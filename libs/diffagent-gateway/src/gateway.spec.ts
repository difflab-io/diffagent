import { describe, expect, it } from 'bun:test'
import { DEFAULT_BOT_MODEL } from 'diffagent-db'
import { PiOpenRouterGateway } from './openrouter.js'
import type { GatewayStreamEvent } from './types.js'

const HAS_OPENROUTER_KEY = Boolean(process.env.OPENROUTER_API_KEY?.trim())

describe('given the Pi SDK OpenRouter gateway', () => {
  it('when OPENROUTER_API_KEY is missing, then it emits provider_unconfigured without throwing', async () => {
    // Arrange
    const gateway = new PiOpenRouterGateway({ apiKey: null })
    const events: GatewayStreamEvent[] = []

    // Act
    for await (const event of gateway.streamTurn({
      botId: 'support-triage',
      botName: 'Support Triage',
      model: DEFAULT_BOT_MODEL,
      soul: '# Support Triage',
      skills: [],
      history: [],
      prompt: 'Reply with OK.',
    })) {
      events.push(event)
    }

    // Assert
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('turn_error')
    if (events[0]?.type === 'turn_error') {
      expect(events[0].code).toBe('provider_unconfigured')
    }
  })

  describe('when streaming a prompt with a live key', () => {
    const liveIt = HAS_OPENROUTER_KEY ? it : it.skip

    liveIt(
      'then it emits incremental text_delta chunks and Difflab-aligned usage counters',
      async () => {
        // Arrange
        const gateway = new PiOpenRouterGateway()
        const deltas: string[] = []
        let completedUsage: {
          tokensInput: number
          tokensOutput: number
          tokensCached: number
          costUsdMicros: number
          durationMs: number
        } | null = null

        // Act
        for await (const event of gateway.streamTurn({
          botId: 'support-triage',
          botName: 'Support Triage',
          model: process.env.DIFFAGENT_DEFAULT_MODEL ?? DEFAULT_BOT_MODEL,
          soul: '# Support Triage\nReply in five words or fewer.',
          skills: [],
          history: [],
          prompt: 'Say hello from Diffagent.',
        })) {
          if (event.type === 'text_delta') deltas.push(event.delta)
          if (event.type === 'turn_complete') completedUsage = event.usage
          if (event.type === 'turn_error') {
            throw new Error(`Unexpected live gateway error: ${event.code} ${event.message}`)
          }
        }

        // Assert
        expect(deltas.length).toBeGreaterThan(0)
        expect(deltas.join('').trim().length).toBeGreaterThan(0)
        expect(completedUsage).not.toBeNull()
        expect(completedUsage!.tokensOutput).toBeGreaterThan(0)
        expect(completedUsage!.durationMs).toBeGreaterThan(0)
      },
      30000,
    )
  })
})
