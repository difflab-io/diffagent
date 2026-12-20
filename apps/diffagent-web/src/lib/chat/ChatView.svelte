<script lang="ts">
  import { tick } from 'svelte'
  import { Button, Notice } from '@cloudvoyant/helical-svelte'
  import type { BotRecord, ChatMessageRecord, ExecutionStep } from 'diffagent-db'
  import { ChatComposer, ChatMessage, ScrollToBottomButton, UnreadDivider } from 'diffagent-ui'
  import { apiClient, type ApiClient, type ChatStreamEvent } from '../clients/apiClient'
  import {
    formatCostMicros,
    formatDurationBadge,
    formatMessageTime,
    formatTokensBadge,
    renderSafeMarkdown,
  } from '../utils/markdown'
  import { BotAvatarBadge } from '../bots/index'

  // Constants -----------------------------------------------------------------
  const SCROLL_BOTTOM_THRESHOLD_PX = 48

  const STARTER_PROMPTS: readonly string[] = [
    'Summarize recent status',
    'Check open issues and blockers',
    'Draft a quick update',
  ]

  // Props ---------------------------------------------------------------------
  interface ChatViewProps {
    bot: BotRecord
    api?: ApiClient
    onUnreadChange?: (botId: string, unreadCount: number) => void
  }
  let { bot, api = apiClient, onUnreadChange }: ChatViewProps = $props()

  // State ---------------------------------------------------------------------
  let messages = $state<ChatMessageRecord[]>([])
  let firstUnreadId = $state<string | null>(null)
  let loading = $state(true)
  let draft = $state('')
  let streaming = $state(false)
  let streamError = $state<string | null>(null)
  let lastFailedPrompt = $state<string | null>(null)

  let isAtBottom = $state(true)
  let scrolledUpUnreadCount = $state(0)
  let viewportEl = $state<HTMLDivElement | null>(null)

  let activeAbort: AbortController | null = null
  let loadSequence = 0

  const currentBotId = $derived(bot.id)

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    const id = currentBotId
    void loadFeed(id)
    return () => {
      activeAbort?.abort()
      activeAbort = null
    }
  })

  // Methods -------------------------------------------------------------------
  async function loadFeed(botId: string): Promise<void> {
    const seq = ++loadSequence
    loading = true
    streamError = null
    scrolledUpUnreadCount = 0
    try {
      const feed = await api.listMessages(botId)
      if (seq !== loadSequence) return
      messages = feed.messages
      firstUnreadId = feed.firstUnreadId
      await tick()
      if (seq !== loadSequence) return

      if (feed.firstUnreadId) {
        // Keep the New messages divider visible for this visit while clearing the rail badge.
        scrollToBottomInstant()
        isAtBottom = true
        if (feed.messages.length > 0) {
          await acknowledgeRead(botId, feed.messages[feed.messages.length - 1]!.id)
        }
      } else {
        scrollToBottomInstant()
        isAtBottom = true
      }
    } catch (err) {
      if (seq !== loadSequence) return
      streamError = err instanceof Error ? err.message : String(err)
    } finally {
      if (seq === loadSequence) {
        loading = false
      }
    }
  }

  function updateScrollMetrics(): void {
    if (!viewportEl) return
    const distanceFromBottom =
      viewportEl.scrollHeight - viewportEl.scrollTop - viewportEl.clientHeight
    const nearBottom = distanceFromBottom <= SCROLL_BOTTOM_THRESHOLD_PX
    isAtBottom = nearBottom
    if (nearBottom) {
      scrolledUpUnreadCount = 0
      const latest = messages[messages.length - 1]
      if (latest && bot.unreadCount > 0) {
        void acknowledgeRead(bot.id, latest.id)
      }
    }
  }

  function scrollToBottomInstant(): void {
    if (!viewportEl) return
    viewportEl.scrollTop = viewportEl.scrollHeight
    requestAnimationFrame(() => {
      if (viewportEl) {
        viewportEl.scrollTop = viewportEl.scrollHeight
      }
    })
  }

  async function jumpToBottom(): Promise<void> {
    if (!viewportEl) return
    viewportEl.scrollTop = viewportEl.scrollHeight
    isAtBottom = true
    scrolledUpUnreadCount = 0
    const latest = messages[messages.length - 1]
    if (latest) {
      await acknowledgeRead(bot.id, latest.id)
    }
  }

  async function acknowledgeRead(botId: string, lastReadMessageId: string): Promise<void> {
    try {
      await api.markRead(botId, lastReadMessageId)
      onUnreadChange?.(botId, 0)
    } catch {
      // Non-fatal read cursor sync error; next scroll retries automatically.
    }
  }

  interface ActiveStreamState {
    targetBotId: string
    targetBotName: string
    prompt: string
    assistantId: string
    assistantAdded: boolean
    streamedSteps: ExecutionStep[]
    streamedContent: string
    wasAtBottomBeforeSend: boolean
  }

  async function applyStreamFrame(frame: ChatStreamEvent, state: ActiveStreamState): Promise<void> {
    if (bot.id !== state.targetBotId) {
      if (frame.event === 'turn_complete') onUnreadChange?.(state.targetBotId, 1)
      return
    }
    if (frame.event === 'message_start') {
      await handleMessageStart(frame.data, state)
    } else if (frame.event === 'step_start') {
      state.streamedSteps = [...state.streamedSteps, frame.data.step]
      patchAssistantMessage(state.assistantId, { steps: state.streamedSteps })
    } else if (frame.event === 'step_end') {
      state.streamedSteps = state.streamedSteps.map((step) =>
        step.id === frame.data.stepId
          ? {
              ...step,
              durationMs: frame.data.durationMs,
              summary: frame.data.summary,
              status: 'completed',
            }
          : step,
      )
      patchAssistantMessage(state.assistantId, { steps: state.streamedSteps })
    } else if (frame.event === 'text_delta') {
      await handleTextDelta(frame.data.delta, state)
    } else if (frame.event === 'approval_required') {
      patchAssistantMessage(state.assistantId, { approval: frame.data.approval })
    } else if (frame.event === 'turn_complete') {
      await handleTurnComplete(frame.data.message, state)
    } else if (frame.event === 'turn_error') {
      handleTurnError(frame.data.code, frame.data.message, state)
    }
  }

  async function handleMessageStart(
    data: { userMessage: ChatMessageRecord; assistantMessageId: string },
    state: ActiveStreamState,
  ): Promise<void> {
    state.assistantId = data.assistantMessageId
    messages = [
      ...messages,
      data.userMessage,
      {
        id: state.assistantId,
        botId: state.targetBotId,
        role: 'assistant',
        author: state.targetBotName,
        content: '',
        createdAt: new Date().toISOString(),
        durationMs: null,
        usage: null,
        steps: [],
        approval: null,
      },
    ]
    state.assistantAdded = true
    await tick()
    if (state.wasAtBottomBeforeSend) scrollToBottomInstant()
  }

  async function handleTextDelta(delta: string, state: ActiveStreamState): Promise<void> {
    state.streamedContent += delta
    patchAssistantMessage(state.assistantId, { content: state.streamedContent })
    await tick()
    if (isAtBottom) {
      scrollToBottomInstant()
    } else if (scrolledUpUnreadCount === 0) {
      scrolledUpUnreadCount = 1
    }
  }

  async function handleTurnComplete(
    completedMessage: ChatMessageRecord,
    state: ActiveStreamState,
  ): Promise<void> {
    messages = messages.map((msg) => (msg.id === state.assistantId ? completedMessage : msg))
    await tick()
    if (isAtBottom) {
      scrollToBottomInstant()
      await acknowledgeRead(state.targetBotId, completedMessage.id)
    } else {
      scrolledUpUnreadCount = Math.max(1, scrolledUpUnreadCount)
    }
  }

  function handleTurnError(code: string, message: string, state: ActiveStreamState): void {
    if (code === 'aborted') {
      streamError = 'Response cancelled.'
    } else {
      streamError = message
      lastFailedPrompt = state.prompt
    }
    if (state.assistantAdded && state.streamedContent.trim().length === 0) {
      messages = messages.filter((msg) => msg.id !== state.assistantId)
    }
  }

  async function sendPrompt(explicitPrompt?: string): Promise<void> {
    const prompt = (explicitPrompt ?? draft).trim()
    if (!prompt || streaming) return

    draft = ''
    streamError = null
    lastFailedPrompt = null
    firstUnreadId = null
    streaming = true

    const abortController = new AbortController()
    activeAbort = abortController

    const state: ActiveStreamState = {
      targetBotId: bot.id,
      targetBotName: bot.name,
      prompt,
      assistantId: `stream-${Date.now()}`,
      assistantAdded: false,
      streamedSteps: [],
      streamedContent: '',
      wasAtBottomBeforeSend: isAtBottom,
    }

    try {
      for await (const frame of api.streamChat(state.targetBotId, prompt, abortController.signal)) {
        await applyStreamFrame(frame, state)
      }
    } catch (err) {
      const code = abortController.signal.aborted ? 'aborted' : 'upstream_error'
      const message = err instanceof Error ? err.message : String(err)
      handleTurnError(code, message, state)
    } finally {
      if (activeAbort === abortController) {
        activeAbort = null
      }
      streaming = false
    }
  }

  function patchAssistantMessage(id: string, patch: Partial<ChatMessageRecord>): void {
    messages = messages.map((msg) => (msg.id === id ? { ...msg, ...patch } : msg))
  }

  function cancelStream(): void {
    activeAbort?.abort()
  }

  /** Allow external refresh (for example after incoming messages arrive while scrolled up). */
  export async function refreshMessages(): Promise<void> {
    const previousCount = messages.length
    const feed = await api.listMessages(bot.id)
    const addedCount = Math.max(0, feed.messages.length - previousCount)
    messages = feed.messages
    if (addedCount > 0 && !isAtBottom) {
      scrolledUpUnreadCount += addedCount
    } else if (addedCount > 0 && isAtBottom) {
      await tick()
      scrollToBottomInstant()
      const latest = feed.messages[feed.messages.length - 1]
      if (latest) await acknowledgeRead(bot.id, latest.id)
    }
  }
</script>

<section
  class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
  data-testid="bot-chat-pane"
  data-bot-id={bot.id}
>
  <div
    bind:this={viewportEl}
    tabindex="-1"
    data-pane-focus-target=""
    class="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-28 outline-none"
    data-testid="chat-viewport"
    onscroll={updateScrollMetrics}
  >
    <div class="mx-auto flex w-full max-w-3xl flex-col gap-6">
      {#if loading}
        <p class="py-12 text-center text-xs text-muted-foreground">Loading conversation…</p>
      {:else if messages.length === 0}
        <div
          class="flex flex-col items-center justify-center gap-3 py-16 text-center"
          data-testid="chat-empty-state"
        >
          <BotAvatarBadge name={bot.name} avatar={bot.avatar} size="lg" />
          <div>
            <h2 class="text-sm font-semibold text-foreground">{bot.name}</h2>
            <p class="mt-1 max-w-md text-xs text-muted-foreground">
              Persistent desktop conversation backed by <code>SOUL.md</code>.
            </p>
          </div>
          <div class="mt-2 flex flex-wrap justify-center gap-2">
            {#each STARTER_PROMPTS as promptText (promptText)}
              <Button
                type="button"
                variant="outline"
                color="secondary"
                size="sm"
                class="h-7 rounded-full border-border bg-card px-3 text-xs text-foreground hover:bg-muted"
                onclick={() => {
                  draft = promptText
                }}
              >
                {promptText}
              </Button>
            {/each}
          </div>
        </div>
      {:else}
        {#each messages as msg, index (msg.id)}
          {#if firstUnreadId === msg.id}
            <UnreadDivider />
          {/if}

          {@const isLastStreaming =
            streaming && index === messages.length - 1 && msg.role === 'assistant'}
          <ChatMessage
            id={msg.id}
            role={msg.role}
            author={msg.author}
            timestamp={formatMessageTime(msg.createdAt)}
            content={msg.content}
            renderedHtml={msg.role === 'assistant' && msg.content
              ? renderSafeMarkdown(msg.content)
              : null}
            streaming={isLastStreaming}
            durationLabel={formatDurationBadge(msg.durationMs)}
            tokensLabel={formatTokensBadge(msg.usage)}
            costLabel={formatCostMicros(msg.usage?.costUsdMicros)}
            steps={msg.steps}
          >
            {#snippet avatar()}
              <BotAvatarBadge name={bot.name} avatar={bot.avatar} size="sm" />
            {/snippet}
          </ChatMessage>
        {/each}
      {/if}

      {#if streamError}
        <Notice variant="error" data-testid="chat-error-banner">
          <div class="flex items-center justify-between gap-3">
            <span>{streamError}</span>
            {#if lastFailedPrompt}
              <Button
                type="button"
                variant="outline"
                color="secondary"
                size="sm"
                class="h-6 shrink-0 px-2 text-[11px]"
                data-testid="chat-retry-button"
                onclick={() => void sendPrompt(lastFailedPrompt ?? undefined)}
              >
                Retry
              </Button>
            {/if}
          </div>
        </Notice>
      {/if}
    </div>
  </div>

  <div class="pointer-events-none absolute inset-x-0 bottom-20 z-10 flex justify-center">
    <div class="pointer-events-auto">
      <ScrollToBottomButton
        visible={!isAtBottom}
        unreadCount={scrolledUpUnreadCount}
        onclick={() => void jumpToBottom()}
      />
    </div>
  </div>

  <div
    class="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-background via-background/85 to-transparent px-6 pt-8 pb-4"
  >
    <div class="pointer-events-auto mx-auto w-full max-w-3xl">
      <ChatComposer
        value={draft}
        placeholder="Message {bot.name}…"
        {streaming}
        onInput={(next) => {
          draft = next
        }}
        onSubmit={() => void sendPrompt()}
        onCancel={cancelStream}
      />
    </div>
  </div>
</section>
