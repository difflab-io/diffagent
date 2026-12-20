<script lang="ts">
  import { Button } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import ArrowDown from 'lucide-svelte/icons/arrow-down'
  import type { ScrollToBottomButtonProps } from './types'

  // Props ---------------------------------------------------------------------
  let {
    visible,
    unreadCount = 0,
    onclick,
    class: className = '',
  }: ScrollToBottomButtonProps = $props()
</script>

{#if visible}
  <Button
    type="button"
    variant="outline"
    color="secondary"
    size="sm"
    class={cn(
      'h-7 gap-1.5 rounded-full border-border bg-card/95 px-3 text-[11px] text-foreground shadow-md backdrop-blur-md hover:bg-muted',
      className,
    )}
    data-slot="scroll-to-bottom"
    data-testid="scroll-to-bottom-button"
    aria-label={unreadCount > 0
      ? `Scroll to bottom (${unreadCount} new messages)`
      : 'Scroll to bottom'}
    {onclick}
  >
    <ArrowDown size={12} strokeWidth={2} />
    {#if unreadCount > 0}
      <span class="font-mono tabular-nums">
        {unreadCount} new {unreadCount === 1 ? 'message' : 'messages'}
      </span>
    {:else}
      <span>Scroll to bottom</span>
    {/if}
  </Button>
{/if}
