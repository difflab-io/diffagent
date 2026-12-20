<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Ark } from '@ark-ui/svelte/factory'
  import { cn } from '@cloudvoyant/helical-ui'

  // Props ---------------------------------------------------------------------
  interface EmptyStateProps {
    title: string
    description?: string
    actions?: Snippet
    class?: string
  }

  let { title, description, actions, class: className = '' }: EmptyStateProps = $props()

  // State ---------------------------------------------------------------------
  const classes = $derived(
    cn(
      'flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-foreground',
      className,
    ),
  )
</script>

<Ark as="section" class={classes} data-slot="empty-state" aria-label={title}>
  <h1 class="text-base font-medium text-foreground">{title}</h1>
  {#if description}
    <p class="max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
  {/if}
  {#if actions}
    <div class="mt-2 flex items-center gap-2">
      {@render actions()}
    </div>
  {/if}
</Ark>
