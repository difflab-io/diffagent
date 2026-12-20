<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { Badge } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import type { UnreadDividerProps } from './types'

  // Props ---------------------------------------------------------------------
  let { label = 'New messages', class: className = '' }: UnreadDividerProps = $props()
</script>

<Ark
  as="div"
  role="separator"
  aria-label={label}
  data-slot="unread-divider"
  data-testid="unread-divider"
  class={cn('my-2 flex items-center gap-3 select-none', className)}
>
  <span class="h-px flex-1 bg-destructive/40"></span>
  <Badge variant="subtle" color="danger" size="xs" class="font-mono uppercase tracking-wider">
    {label}
  </Badge>
  <span class="h-px flex-1 bg-destructive/40"></span>
</Ark>
