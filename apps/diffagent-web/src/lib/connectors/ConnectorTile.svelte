<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { Button } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import BookOpen from 'lucide-svelte/icons/book-open'
  import Database from 'lucide-svelte/icons/database'
  import GitBranch from 'lucide-svelte/icons/git-branch'
  import Globe from 'lucide-svelte/icons/globe'
  import Hash from 'lucide-svelte/icons/hash'
  import Layers from 'lucide-svelte/icons/layers'
  import MessageSquare from 'lucide-svelte/icons/message-square'
  import Plug from 'lucide-svelte/icons/plug'
  import Terminal from 'lucide-svelte/icons/terminal'
  import { connectorTileStyles } from './connector-tile-styles'
  import type { ConnectorTileProps, ConnectorTileStatus } from './connector-tile-types'

  // Props ---------------------------------------------------------------------
  let {
    id,
    name,
    subtitle,
    categoryLabel,
    status,
    transport = null,
    credentialRef = null,
    toolCount = 0,
    busy = false,
    onAction,
    class: className = '',
  }: ConnectorTileProps = $props()

  // State ---------------------------------------------------------------------
  const statusText = $derived(labelForStatus(status))
  const actionMeta = $derived(actionForStatus(status))

  // Methods -------------------------------------------------------------------
  function labelForStatus(value: ConnectorTileStatus): string {
    if (value === 'connected') return 'Connected'
    if (value === 'reconnect_required') return 'Needs re-auth'
    return 'Disconnected'
  }

  function statusDotClass(value: ConnectorTileStatus): string {
    if (value === 'connected') return 'bg-emerald-500'
    if (value === 'reconnect_required') return 'bg-amber-500'
    return 'bg-muted-foreground/40'
  }

  function actionForStatus(value: ConnectorTileStatus): {
    action: 'connect' | 'disconnect' | 'reconnect'
    label: string
  } {
    if (value === 'connected') return { action: 'disconnect', label: 'Disconnect' }
    if (value === 'reconnect_required') return { action: 'reconnect', label: 'Reconnect' }
    return { action: 'connect', label: 'Connect' }
  }
</script>

<Ark
  as="article"
  class={cn(connectorTileStyles.root(), className)}
  data-slot="connector-tile"
  data-connector-id={id}
  data-status={status}
  data-testid="connector-tile-{id}"
>
  <div class="flex items-start justify-between gap-2">
    <div
      class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-foreground"
      aria-hidden="true"
    >
      {#if id.includes('slack')}
        <Hash size={15} strokeWidth={1.75} />
      {:else if id.includes('discord')}
        <MessageSquare size={15} strokeWidth={1.75} />
      {:else if id.includes('github')}
        <GitBranch size={15} strokeWidth={1.75} />
      {:else if id.includes('linear')}
        <Layers size={15} strokeWidth={1.75} />
      {:else if id.includes('notion')}
        <BookOpen size={15} strokeWidth={1.75} />
      {:else if id.includes('analytics') || id.includes('db')}
        <Database size={15} strokeWidth={1.75} />
      {:else if transport === 'stdio'}
        <Terminal size={15} strokeWidth={1.75} />
      {:else if transport === 'http'}
        <Globe size={15} strokeWidth={1.75} />
      {:else}
        <Plug size={15} strokeWidth={1.75} />
      {/if}
    </div>

    <span
      class="inline-flex items-center gap-1.5 text-[11px] font-medium {status ===
      'reconnect_required'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-muted-foreground'}"
    >
      <span class="inline-block size-1.5 rounded-full {statusDotClass(status)}"></span>
      <span>{statusText}</span>
    </span>
  </div>

  <div class="flex min-h-0 flex-1 flex-col gap-1">
    <h3 class="truncate text-[13px] font-semibold text-foreground">{name}</h3>
    <p class="line-clamp-2 text-xs leading-snug text-muted-foreground">{subtitle}</p>
    <p class="mt-1 truncate text-[11px] text-muted-foreground">
      {categoryLabel}{#if transport}
        {' '}· <span class="font-mono uppercase">{transport}</span>
      {/if}{#if toolCount > 0}
        {' '}· <span class="font-mono tabular-nums">{toolCount}</span>
        {toolCount === 1 ? 'tool' : 'tools'}
      {/if}
    </p>
    <p
      class="min-h-4 truncate font-mono text-[10px] text-muted-foreground/80"
      title={credentialRef ?? ''}
      data-testid={credentialRef ? `connector-cred-${id}` : undefined}
    >
      {credentialRef ?? ''}
    </p>
  </div>

  <div class="flex items-center justify-end border-t border-border/50 pt-2.5">
    <Button
      type="button"
      variant="outline"
      color="secondary"
      size="sm"
      class="h-7 px-3 text-xs {status === 'connected'
        ? 'border-border text-muted-foreground hover:text-foreground'
        : 'border-foreground/20 bg-foreground text-background hover:bg-foreground/90'}"
      disabled={busy}
      data-testid="connector-action-{id}"
      onclick={() => onAction(actionMeta.action)}
    >
      {busy ? 'Updating…' : actionMeta.label}
    </Button>
  </div>
</Ark>
