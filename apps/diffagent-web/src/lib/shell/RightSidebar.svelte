<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Ark } from '@ark-ui/svelte/factory'
  import { Button, Tabs, TabsList, TabsTrigger } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import X from 'lucide-svelte/icons/x'

  // Props ---------------------------------------------------------------------
  export interface RightSidebarTab {
    id: string
    label: string
  }

  interface RightSidebarProps {
    open: boolean
    title: string
    subtitle?: string
    tabs?: readonly RightSidebarTab[]
    activeTab?: string
    onTabChange?: (tabId: string) => void
    onClose: () => void
    children?: Snippet
    class?: string
    'data-testid'?: string
  }

  let {
    open,
    title,
    subtitle,
    tabs = [],
    activeTab,
    onTabChange,
    onClose,
    children,
    class: className = '',
    'data-testid': testId = 'bot-settings-drawer',
  }: RightSidebarProps = $props()

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    if (!open || typeof window === 'undefined') return
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeydown)
    return () => {
      window.removeEventListener('keydown', handleKeydown)
    }
  })
</script>

{#if open}
  <Ark
    as="aside"
    class={cn(
      'flex h-full w-96 shrink-0 flex-col overflow-hidden border-l border-border bg-card text-foreground',
      className,
    )}
    aria-label={title}
    data-slot="right-sidebar"
    data-testid={testId}
  >
    <div class="border-b border-border bg-sidebar px-4 py-2.5">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h2 class="truncate text-xs font-semibold text-foreground">{title}</h2>
          {#if subtitle}
            <p class="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">{subtitle}</p>
          {/if}
        </div>
        <Button
          type="button"
          variant="text"
          color="secondary"
          size="icon"
          class="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label="Close {title}"
          data-testid="right-sidebar-close"
          onclick={onClose}
        >
          <X size={13} strokeWidth={1.75} />
        </Button>
      </div>

      {#if tabs.length > 0 && activeTab}
        <div class="mt-2.5">
          <Tabs
            value={activeTab}
            onValueChange={({ value }) => {
              if (value) onTabChange?.(value)
            }}
          >
            <TabsList
              aria-label="{title} sections"
              class="grid h-7 w-full grid-cols-2 rounded-md bg-muted/70 p-0.5"
            >
              {#each tabs as tab (tab.id)}
                <TabsTrigger
                  value={tab.id}
                  data-testid="settings-tab-{tab.id}"
                  class="h-6 cursor-pointer rounded-[5px] text-xs font-medium data-[selected]:bg-background data-[selected]:text-foreground data-[selected]:shadow-xs"
                >
                  {tab.label}
                </TabsTrigger>
              {/each}
            </TabsList>
          </Tabs>
        </div>
      {/if}
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
      {@render children?.()}
    </div>
  </Ark>
{/if}
