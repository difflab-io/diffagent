<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { cn } from '@cloudvoyant/helical-ui'
  import { statCardStyles } from './styles'
  import type { StatCardProps, StatCardTone } from './types'

  // Props ---------------------------------------------------------------------
  let {
    label,
    value,
    hint = null,
    badge = null,
    tone = 'default',
    testId,
    class: className = '',
  }: StatCardProps = $props()

  // Methods -------------------------------------------------------------------
  function dotClass(nextTone: StatCardTone): string {
    if (nextTone === 'success') return 'bg-emerald-500'
    if (nextTone === 'warning') return 'bg-amber-500'
    if (nextTone === 'danger') return 'bg-destructive'
    return 'bg-muted-foreground'
  }
</script>

<Ark
  as="div"
  class={cn(statCardStyles.root(), className)}
  data-slot="stat-card"
  data-testid={testId}
>
  <div class="flex items-center justify-between gap-2">
    <span class="text-xs font-medium text-muted-foreground">{label}</span>
    {#if badge}
      <span class="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <span class="inline-block size-1.5 rounded-full {dotClass(tone)}"></span>
        <span>{badge}</span>
      </span>
    {/if}
  </div>
  <p class="text-xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
    {value}
  </p>
  {#if hint}
    <p class="truncate text-[11px] tabular-nums text-muted-foreground">{hint}</p>
  {/if}
</Ark>
