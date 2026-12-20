<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { Badge, HStack, Tabs, TabsList, TabsTrigger } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import { topBarStyles } from './styles'
  import type { TopBarProps } from './types'

  // Props ---------------------------------------------------------------------
  let {
    brandLabel = 'diffagent',
    brandIcon,
    title = null,
    badge = null,
    tabs = [],
    activeTab = null,
    onTabChange,
    avatar,
    actions,
    insetTrafficLights = false,
    class: className = '',
  }: TopBarProps = $props()

  // State ---------------------------------------------------------------------
  const rootClasses = $derived(cn(topBarStyles.root({ insetTrafficLights }), className))
</script>

<Ark as="header" class={rootClasses} data-slot="top-bar" data-tauri-drag-region>
  <HStack class="min-w-0 items-center gap-2" data-tauri-drag-region>
    <HStack class="shrink-0 items-center gap-1.5" data-tauri-drag-region>
      {#if brandIcon}
        {@render brandIcon()}
      {/if}
      <span
        class="shrink-0 text-sm font-medium tracking-tight text-foreground"
        data-tauri-drag-region
      >
        {brandLabel}
      </span>
    </HStack>

    {#if title}
      <span class="text-xs text-muted-foreground" aria-hidden="true">&gt;</span>
      <HStack class="min-w-0 items-center gap-1.5">
        {#if avatar}
          {@render avatar()}
        {/if}
        <span class="truncate text-xs font-medium text-foreground" data-testid="top-bar-title">
          {title}
        </span>
        {#if badge}
          <Badge variant="subtle" color="secondary" size="xs">{badge}</Badge>
        {/if}
      </HStack>
    {/if}
  </HStack>

  {#if tabs.length > 0 && onTabChange}
    <div class="absolute left-1/2 -translate-x-1/2">
      <div class={topBarStyles.tabsTrack()}>
        <Tabs
          value={activeTab ?? tabs[0]?.id}
          onValueChange={(details) => {
            if (details.value) onTabChange(details.value)
          }}
        >
          <TabsList class={topBarStyles.tabsList()} aria-label="Workspace views">
            {#each tabs as tab (tab.id)}
              <TabsTrigger
                value={tab.id}
                class={topBarStyles.tabTrigger()}
                data-testid="top-tab-{tab.id}"
              >
                {tab.label}
              </TabsTrigger>
            {/each}
          </TabsList>
        </Tabs>
      </div>
    </div>
  {/if}

  <HStack class="items-center justify-end gap-2">
    {#if actions}
      {@render actions()}
    {/if}
  </HStack>
</Ark>
