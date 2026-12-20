<script lang="ts">
  import {
    Chart,
    HStack,
    Notice,
    Select,
    SelectContent,
    SelectIndicator,
    SelectItem,
    SelectItemIndicator,
    SelectItemText,
    SelectTrigger,
    SelectValue,
    ToggleGroup,
    ToggleGroupItem,
  } from '@cloudvoyant/helical-svelte'
  import type { BotRecord, ChannelKind, MetricsGranularity, MetricsResponseDto } from 'diffagent-db'
  import { StatCard } from 'diffagent-ui'
  import Check from 'lucide-svelte/icons/check'
  import ChevronDown from 'lucide-svelte/icons/chevron-down'
  import Download from 'lucide-svelte/icons/download'
  import { apiClient, type ApiClient } from '../clients/apiClient'
  import EmptyState from '../shell/EmptyState.svelte'
  import { formatCostMicros, formatDurationBadge } from '../utils/markdown'

  // Constants -----------------------------------------------------------------
  const GRANULARITIES: readonly { id: MetricsGranularity; label: string }[] = [
    { id: 'day', label: 'D' },
    { id: 'week', label: 'W' },
    { id: 'month', label: 'M' },
    { id: 'year', label: 'Y' },
  ]

  const CHANNEL_ITEMS: readonly { value: 'all' | ChannelKind; label: string }[] = [
    { value: 'all', label: 'All channels' },
    { value: 'desktop', label: 'Desktop' },
    { value: 'slack', label: 'Slack' },
    { value: 'discord', label: 'Discord' },
    { value: 'web', label: 'Web' },
  ]

  // Props ---------------------------------------------------------------------
  interface StatsViewProps {
    bot: BotRecord
    api?: ApiClient
  }
  let { bot, api = apiClient }: StatsViewProps = $props()

  // State ---------------------------------------------------------------------
  let granularity = $state<MetricsGranularity>('week')
  let channel = $state<'all' | ChannelKind>('all')
  let model = $state<string>('all')
  let metrics = $state<MetricsResponseDto | null>(null)
  let loading = $state(true)
  let errorText = $state<string | null>(null)

  let loadSeq = 0
  const currentBotId = $derived(bot.id)

  const modelItems = $derived([
    { value: 'all', label: 'All models' },
    ...(metrics?.availableModels ?? []).map((modelId) => ({ value: modelId, label: modelId })),
  ])

  const csvUrl = $derived(
    api.buildMetricsCsvUrl({
      botId: currentBotId,
      channel: channel === 'all' ? undefined : channel,
      model: model === 'all' ? undefined : model,
      granularity,
    }),
  )

  const runsChartData = $derived(
    (metrics?.buckets ?? []).map((bucket) => ({
      bucket: bucket.bucketStart.slice(5),
      succeeded: bucket.counters.succeeded,
      failed: bucket.counters.failed,
    })),
  )

  const tokenChartData = $derived(
    (metrics?.buckets ?? []).map((bucket) => ({
      bucket: bucket.bucketStart.slice(5),
      input: bucket.counters.tokensInput,
      output: bucket.counters.tokensOutput,
      cached: bucket.counters.tokensCached,
    })),
  )

  const totalTokens = $derived(
    metrics
      ? metrics.totals.tokensInput + metrics.totals.tokensOutput + metrics.totals.tokensCached
      : 0,
  )

  const errorRatePct = $derived(
    metrics && metrics.totals.runs > 0
      ? ((metrics.totals.failed / metrics.totals.runs) * 100).toFixed(1)
      : '0.0',
  )

  const avgCostPerRun = $derived(
    metrics && metrics.totals.runs > 0
      ? formatCostMicros(Math.round(metrics.totals.costUsdMicros / metrics.totals.runs))
      : '$0.0000',
  )

  const totalChannelRuns = $derived(
    Math.max(
      1,
      (metrics?.byChannel ?? []).reduce((sum, entry) => sum + entry.counters.runs, 0),
    ),
  )

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    const botId = currentBotId
    const nextGranularity = granularity
    const nextChannel = channel === 'all' ? undefined : channel
    const nextModel = model === 'all' ? undefined : model
    void loadMetrics(botId, nextGranularity, nextChannel, nextModel)
  })

  // Methods -------------------------------------------------------------------
  async function loadMetrics(
    botId: string,
    nextGranularity: MetricsGranularity,
    nextChannel: ChannelKind | undefined,
    nextModel: string | undefined,
  ): Promise<void> {
    const seq = ++loadSeq
    loading = true
    errorText = null
    try {
      const payload = await api.queryMetrics({
        botId,
        granularity: nextGranularity,
        channel: nextChannel,
        model: nextModel,
      })
      if (seq !== loadSeq) return
      metrics = payload
    } catch (err) {
      if (seq !== loadSeq) return
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      if (seq === loadSeq) loading = false
    }
  }

  function formatCompactInt(value: number): string {
    return value.toLocaleString('en-US')
  }
</script>

<section
  class="flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-xs"
  data-testid="stats-view"
>
  <div
    class="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-sidebar px-4 py-1 text-sidebar-foreground"
  >
    <HStack class="flex-wrap items-center gap-2">
      <div class="inline-flex items-center rounded-md border border-border/70 bg-muted/45 p-0.5">
        <ToggleGroup
          value={[granularity]}
          multiple={false}
          aria-label="Metrics granularity"
          class="flex items-center gap-0.5"
          onValueChange={({ value: next }) => {
            const picked = next[0] as MetricsGranularity | undefined
            if (picked) granularity = picked
          }}
        >
          {#each GRANULARITIES as option (option.id)}
            <ToggleGroupItem
              value={option.id}
              variant="default"
              size="sm"
              data-testid="stats-granularity-{option.id}"
              class="h-5 rounded-sm px-2 font-mono text-[11px] font-medium text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs"
            >
              {option.label}
            </ToggleGroupItem>
          {/each}
        </ToggleGroup>
      </div>
      <span class="text-xs text-muted-foreground">{bot.name}</span>
    </HStack>

    <HStack class="flex-wrap items-center gap-1.5">
      <Select
        items={[...CHANNEL_ITEMS]}
        value={[channel]}
        size="sm"
        class="w-auto min-w-0"
        onValueChange={({ value: next }) => {
          const picked = next[0] as 'all' | ChannelKind | undefined
          if (picked) channel = picked
        }}
      >
        <SelectTrigger
          aria-label="Filter metrics by channel"
          data-testid="stats-channel-select"
          class="h-6 w-auto min-w-0 gap-1.5 rounded-md border border-border bg-background px-2 font-mono text-[11px] text-foreground shadow-none hover:bg-muted"
        >
          <SelectValue placeholder="All channels" />
          <SelectIndicator>
            <ChevronDown size={12} class="text-muted-foreground" />
          </SelectIndicator>
        </SelectTrigger>
        <SelectContent class="z-50 min-w-36">
          {#each CHANNEL_ITEMS as item (item.value)}
            <SelectItem {item} data-testid="stats-channel-option-{item.value}">
              <SelectItemText class="font-mono text-xs">{item.label}</SelectItemText>
              <SelectItemIndicator>
                <Check size={12} />
              </SelectItemIndicator>
            </SelectItem>
          {/each}
        </SelectContent>
      </Select>

      <Select
        items={modelItems}
        value={[model]}
        size="sm"
        class="w-auto min-w-0"
        onValueChange={({ value: next }) => {
          const picked = next[0]
          if (picked) model = picked
        }}
      >
        <SelectTrigger
          aria-label="Filter metrics by model"
          data-testid="stats-model-select"
          class="h-6 w-auto min-w-0 gap-1.5 rounded-md border border-border bg-background px-2 font-mono text-[11px] text-foreground shadow-none hover:bg-muted"
        >
          <SelectValue placeholder="All models" />
          <SelectIndicator>
            <ChevronDown size={12} class="text-muted-foreground" />
          </SelectIndicator>
        </SelectTrigger>
        <SelectContent class="z-50 min-w-52">
          {#each modelItems as item (item.value)}
            <SelectItem {item} data-testid="stats-model-option-{item.value}">
              <SelectItemText class="font-mono text-xs">{item.label}</SelectItemText>
              <SelectItemIndicator>
                <Check size={12} />
              </SelectItemIndicator>
            </SelectItem>
          {/each}
        </SelectContent>
      </Select>

      <a
        href={csvUrl}
        download="diffagent-metrics-{granularity}.csv"
        data-testid="stats-export-csv"
        class="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-background px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
      >
        <Download size={12} />
        <span>CSV</span>
      </a>
    </HStack>
  </div>

  <div class="min-h-0 flex-1 overflow-y-auto p-6">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-6">
      {#if errorText}
        <Notice variant="error">{errorText}</Notice>
      {/if}

      {#if loading && !metrics}
        <p class="py-12 text-center text-xs text-muted-foreground">Loading metrics…</p>
      {:else if !metrics || metrics.totals.runs === 0}
        <EmptyState
          title="No runs in selected scope"
          description="Widen the channel, model, or granularity filter to view rollups."
        />
      {:else}
        <div
          class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
          data-testid="stats-kpi-grid"
        >
          <StatCard
            label="Total runs"
            value={formatCompactInt(metrics.totals.runs)}
            hint="{metrics.totals.succeeded} ok · {metrics.totals.failed} err"
            testId="kpi-runs"
          />
          <StatCard
            label="Sessions"
            value={formatCompactInt(metrics.totals.custom.sessions ?? metrics.recentRuns.length)}
            hint="Active threads"
            testId="kpi-sessions"
          />
          <StatCard
            label="p50 latency"
            value={formatDurationBadge(metrics.totals.custom.p50DurationMs) ?? '0ms'}
            hint="p95 {formatDurationBadge(metrics.totals.custom.p95DurationMs) ?? '0ms'}"
            testId="kpi-latency"
          />
          <StatCard
            label="Total cost"
            value={formatCostMicros(metrics.totals.costUsdMicros) ?? '$0.0000'}
            hint="avg {avgCostPerRun} / run"
            testId="kpi-cost"
          />
          <StatCard
            label="Total tokens"
            value={formatCompactInt(totalTokens)}
            hint="{formatCompactInt(metrics.totals.tokensInput)} in · {formatCompactInt(
              metrics.totals.tokensOutput,
            )} out"
            testId="kpi-tokens"
          />
          <StatCard
            label="Error rate"
            value="{errorRatePct}%"
            badge={metrics.totals.runs >= 10 && Number(errorRatePct) > 10 ? 'Elevated' : 'Normal'}
            tone={metrics.totals.runs >= 10 && Number(errorRatePct) > 10 ? 'warning' : 'success'}
            hint="{metrics.totals.failed} failed"
            testId="kpi-error-rate"
          />
        </div>

        <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div
            class="flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card/60"
            data-testid="stats-runs-chart"
          >
            <div class="flex h-10 shrink-0 items-center justify-between gap-2 px-5 pt-3">
              <h3 class="text-xs font-medium text-foreground">
                Runs by {metrics.granularity}
              </h3>
              <span class="font-mono text-[11px] tabular-nums text-muted-foreground">
                {formatCompactInt(metrics.totals.runs)} total
              </span>
            </div>
            <div class="px-4 pt-1 pb-4">
              <Chart
                type="bar"
                data={runsChartData}
                xKey="bucket"
                height={200}
                showGrid
                showAxis
                showLegend
                series={[
                  { key: 'succeeded', label: 'Succeeded', color: '#3b82f6' },
                  { key: 'failed', label: 'Failed', color: '#e11d48' },
                ]}
              />
            </div>
          </div>

          <div
            class="flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card/60"
            data-testid="stats-tokens-chart"
          >
            <div class="flex h-10 shrink-0 items-center justify-between gap-2 px-5 pt-3">
              <h3 class="text-xs font-medium text-foreground">
                Tokens by {metrics.granularity}
              </h3>
              <span class="font-mono text-[11px] tabular-nums text-muted-foreground">
                {formatCompactInt(totalTokens)} tok
              </span>
            </div>
            <div class="px-4 pt-1 pb-4">
              <Chart
                type="bar"
                data={tokenChartData}
                xKey="bucket"
                height={200}
                showGrid
                showAxis
                showLegend
                series={[
                  { key: 'input', label: 'Input', color: '#3b82f6' },
                  { key: 'output', label: 'Output', color: '#64748b' },
                  { key: 'cached', label: 'Cached', color: '#cbd5e1' },
                ]}
              />
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div
            class="overflow-hidden rounded-xl border border-border/60 bg-card/60"
            data-testid="stats-channel-breakdown"
          >
            <div
              class="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5"
            >
              <h3 class="text-xs font-medium text-foreground">By channel</h3>
            </div>
            <ul class="flex flex-col gap-3 p-4">
              {#each metrics.byChannel as entry (entry.channel)}
                {@const sharePct = Math.round((entry.counters.runs / totalChannelRuns) * 100)}
                <li class="flex flex-col gap-1.5">
                  <div class="flex items-center justify-between text-xs">
                    <span class="font-medium capitalize text-foreground">{entry.channel}</span>
                    <span class="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {entry.counters.runs} runs ({sharePct}%) ·
                      {formatCostMicros(entry.counters.costUsdMicros) ?? '$0.0000'}
                    </span>
                  </div>
                  <div class="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      class="h-full rounded-full bg-foreground/75"
                      style="width: {sharePct}%;"
                    ></div>
                  </div>
                </li>
              {/each}
            </ul>
          </div>

          <div
            class="overflow-hidden rounded-xl border border-border/60 bg-card/60"
            data-testid="stats-model-usage"
          >
            <div
              class="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5"
            >
              <h3 class="text-xs font-medium text-foreground">Model usage</h3>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                <thead>
                  <tr
                    class="border-b border-border/60 bg-muted/10 text-[11px] font-medium text-muted-foreground"
                  >
                    <th class="px-4 py-2">Model</th>
                    <th class="px-3 py-2 text-right">Calls</th>
                    <th class="px-3 py-2 text-right">Tokens</th>
                    <th class="px-4 py-2 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border/40">
                  {#each metrics.modelUsage as row (row.model)}
                    <tr>
                      <td class="px-4 py-2 text-foreground">{row.model}</td>
                      <td class="px-3 py-2 text-right text-muted-foreground">{row.calls}</td>
                      <td class="px-3 py-2 text-right text-muted-foreground">
                        {formatCompactInt(row.tokensInput + row.tokensOutput)}
                      </td>
                      <td class="px-4 py-2 text-right text-foreground">
                        {formatCostMicros(row.costUsdMicros) ?? '$0.0000'}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div
          class="overflow-hidden rounded-xl border border-border/60 bg-card/60"
          data-testid="stats-top-tools"
        >
          <div
            class="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-2.5"
          >
            <h3 class="text-xs font-medium text-foreground">Top connector tools</h3>
          </div>
          {#if metrics.topTools.length === 0}
            <p class="p-4 text-xs text-muted-foreground">No tool calls recorded in this scope.</p>
          {:else}
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                <thead>
                  <tr
                    class="border-b border-border/60 bg-muted/10 text-[11px] font-medium text-muted-foreground"
                  >
                    <th class="px-4 py-2">Tool</th>
                    <th class="px-3 py-2 text-right">Calls</th>
                    <th class="px-3 py-2 text-right">p50 latency</th>
                    <th class="px-4 py-2 text-right">Error rate</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border/40">
                  {#each metrics.topTools as row (row.tool)}
                    <tr>
                      <td class="px-4 py-2 text-foreground">{row.tool}</td>
                      <td class="px-3 py-2 text-right text-muted-foreground">{row.calls}</td>
                      <td class="px-3 py-2 text-right text-muted-foreground">
                        {row.p50DurationMs}ms
                      </td>
                      <td class="px-4 py-2 text-right text-foreground">
                        {(row.errorRate * 100).toFixed(1)}%
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</section>
