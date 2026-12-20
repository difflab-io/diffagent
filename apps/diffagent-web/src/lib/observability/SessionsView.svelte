<script lang="ts">
  import {
    HStack,
    Input,
    Notice,
    Splitter,
    SplitterPanel,
    SplitterResizeTrigger,
    SplitterResizeTriggerIndicator,
    ToggleGroup,
    ToggleGroupItem,
  } from '@cloudvoyant/helical-svelte'
  import type { BotRecord, ChannelKind, SessionDetail, SessionSummary } from 'diffagent-db'
  import { ChatMessage } from 'diffagent-ui'
  import Search from 'lucide-svelte/icons/search'
  import { BotAvatarBadge } from '../bots/index'
  import { apiClient, type ApiClient } from '../clients/apiClient'
  import EmptyState from '../shell/EmptyState.svelte'
  import {
    formatCostMicros,
    formatDurationBadge,
    formatMessageTime,
    formatTokensBadge,
    renderSafeMarkdown,
  } from '../utils/markdown'

  // Constants -----------------------------------------------------------------
  const CHANNEL_FILTERS: readonly { id: 'all' | ChannelKind; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'desktop', label: 'Desktop' },
    { id: 'slack', label: 'Slack' },
    { id: 'discord', label: 'Discord' },
    { id: 'web', label: 'Web' },
  ]

  // Props ---------------------------------------------------------------------
  interface SessionsViewProps {
    bot: BotRecord
    api?: ApiClient
  }
  let { bot, api = apiClient }: SessionsViewProps = $props()

  // State ---------------------------------------------------------------------
  let channelFilter = $state<'all' | ChannelKind>('all')
  let searchQuery = $state('')
  let sessions = $state<SessionSummary[]>([])
  let selectedId = $state<string | null>(null)
  let detail = $state<SessionDetail | null>(null)
  let listLoading = $state(true)
  let detailLoading = $state(false)
  let errorText = $state<string | null>(null)

  let listSeq = 0
  let detailSeq = 0
  const currentBotId = $derived(bot.id)

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    const botId = currentBotId
    const channel = channelFilter === 'all' ? undefined : channelFilter
    const q = searchQuery
    void loadSessions(botId, channel, q)
  })

  // Methods -------------------------------------------------------------------
  async function loadSessions(
    botId: string,
    channel: ChannelKind | undefined,
    q: string,
  ): Promise<void> {
    const seq = ++listSeq
    listLoading = true
    errorText = null
    try {
      const items = await api.listSessions(botId, { channel, q })
      if (seq !== listSeq) return
      sessions = items
      if (items.length === 0) {
        selectedId = null
        detail = null
        return
      }
      const nextId = items.some((item) => item.id === selectedId) ? selectedId! : items[0]!.id
      selectedId = nextId
      await loadSessionDetail(botId, nextId)
    } catch (err) {
      if (seq !== listSeq) return
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      if (seq === listSeq) listLoading = false
    }
  }

  async function loadSessionDetail(botId: string, sessionId: string): Promise<void> {
    const seq = ++detailSeq
    detailLoading = true
    try {
      const loaded = await api.getSession(botId, sessionId)
      if (seq !== detailSeq) return
      detail = loaded
    } catch (err) {
      if (seq !== detailSeq) return
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      if (seq === detailSeq) detailLoading = false
    }
  }

  function selectSession(sessionId: string): void {
    selectedId = sessionId
    void loadSessionDetail(bot.id, sessionId)
  }

  function statusDotClass(status: SessionSummary['status']): string {
    if (status === 'error') return 'bg-destructive'
    if (status === 'active') return 'bg-emerald-500'
    return 'bg-muted-foreground/50'
  }
</script>

<section
  class="flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-xs"
  data-testid="sessions-view"
>
  {#if errorText}
    <div class="border-b border-border/60 px-4 py-2">
      <Notice variant="error">{errorText}</Notice>
    </div>
  {/if}

  <Splitter
    panels={[
      { id: 'session-list', minSize: 24, maxSize: 48 },
      { id: 'session-transcript', minSize: 52 },
    ]}
    defaultSize={[32, 68]}
    class="flex min-h-0 flex-1 overflow-hidden"
  >
    <SplitterPanel id="session-list" class="flex min-h-0 flex-col border-r border-border">
      <div class="flex flex-col gap-2 border-b border-border bg-sidebar p-3">
        <div class="relative">
          <Search
            size={12}
            class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            size="sm"
            data-testid="sessions-search"
            class="h-7 pl-7.5 text-xs"
            value={searchQuery}
            placeholder="Search sessions…"
            oninput={(event) => {
              searchQuery = (event.currentTarget as HTMLInputElement).value
            }}
          />
        </div>

        <div class="rounded-md border border-border/70 bg-muted/45 p-0.5">
          <ToggleGroup
            value={[channelFilter]}
            multiple={false}
            aria-label="Filter sessions by channel"
            class="flex w-full gap-0.5"
            onValueChange={({ value: next }) => {
              const candidate = next[0] as 'all' | ChannelKind | undefined
              if (candidate) channelFilter = candidate
            }}
          >
            {#each CHANNEL_FILTERS as filter (filter.id)}
              <ToggleGroupItem
                value={filter.id}
                variant="default"
                size="sm"
                data-testid="sessions-channel-{filter.id}"
                class="h-6 flex-1 justify-center rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs"
              >
                {filter.label}
              </ToggleGroupItem>
            {/each}
          </ToggleGroup>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto p-2" data-testid="sessions-list">
        {#if listLoading && sessions.length === 0}
          <p class="p-4 text-center text-xs text-muted-foreground">Loading sessions…</p>
        {:else if sessions.length === 0}
          <EmptyState
            title="No matching sessions"
            description="Adjust the channel filter or search query to inspect other conversations."
          />
        {:else}
          <ul class="flex flex-col gap-1">
            {#each sessions as session (session.id)}
              {@const isSelected = session.id === selectedId}
              <li>
                <button
                  type="button"
                  data-testid="session-row-{session.id}"
                  aria-current={isSelected ? 'true' : undefined}
                  class="flex w-full cursor-pointer flex-col gap-1 rounded-lg px-3 py-2.5 text-left transition-colors {isSelected
                    ? 'bg-muted text-foreground'
                    : 'hover:bg-muted/50'}"
                  onclick={() => selectSession(session.id)}
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="truncate text-xs font-medium text-foreground">
                      {session.title}
                    </span>
                    <span
                      class="inline-flex shrink-0 items-center gap-1 text-[10px] capitalize text-muted-foreground"
                    >
                      <span
                        class="inline-block size-1.5 rounded-full {statusDotClass(session.status)}"
                      ></span>
                      {session.status}
                    </span>
                  </div>
                  <div
                    class="flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
                  >
                    <span class="truncate capitalize"
                      >{session.channel} · {session.participant}</span
                    >
                    <span class="shrink-0 font-mono text-[10px] tabular-nums">
                      {session.messageCount} msg · {formatDurationBadge(session.durationMs) ??
                        '0ms'}
                    </span>
                  </div>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </SplitterPanel>

    <SplitterResizeTrigger
      id="session-list:session-transcript"
      class="flex w-1.5 cursor-col-resize items-center justify-center bg-transparent hover:bg-border/70"
    >
      <SplitterResizeTriggerIndicator class="h-8 w-0.5 rounded-full bg-border" />
    </SplitterResizeTrigger>

    <SplitterPanel
      id="session-transcript"
      class="flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
    >
      {#if detailLoading && !detail}
        <div class="flex flex-1 items-center justify-center text-xs text-muted-foreground">
          Loading transcript…
        </div>
      {:else if !detail}
        <EmptyState
          title="Select a session"
          description="Pick any Desktop, Slack, Discord, or Web session to read its full transcript."
        />
      {:else}
        <header
          class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-sidebar/70 px-6 py-2.5 text-sidebar-foreground"
          data-testid="session-detail-header"
        >
          <div class="min-w-0">
            <h2 class="truncate text-xs font-semibold text-foreground">{detail.title}</h2>
            <p class="mt-0.5 truncate text-[11px] text-muted-foreground">
              <span class="capitalize">{detail.channel}</span> · {detail.channelContext} ·
              <span class="font-mono text-[10px]">{detail.id}</span>
            </p>
          </div>

          <HStack
            class="shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums text-muted-foreground"
          >
            <span>
              {formatTokensBadge({
                tokensInput: detail.tokensInput,
                tokensOutput: detail.tokensOutput,
              }) ?? '0 tok'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatCostMicros(detail.costUsdMicros) ?? '$0.0000'}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDurationBadge(detail.durationMs) ?? '0ms'}</span>
          </HStack>
        </header>

        <div
          class="min-h-0 flex-1 overflow-y-auto px-6 py-6"
          data-testid="session-transcript-messages"
        >
          <div class="mx-auto flex w-full max-w-3xl flex-col gap-6">
            {#each detail.messages as msg (msg.id)}
              <ChatMessage
                id={msg.id}
                role={msg.role}
                author={msg.author}
                timestamp={formatMessageTime(msg.createdAt)}
                content={msg.content}
                renderedHtml={msg.role === 'assistant' && msg.content
                  ? renderSafeMarkdown(msg.content)
                  : null}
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
          </div>
        </div>
      {/if}
    </SplitterPanel>
  </Splitter>
</section>
