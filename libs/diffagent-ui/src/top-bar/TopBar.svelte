<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { cn } from '@cloudvoyant/helical-ui'
  import { topBarStyles } from './styles'
  import type { TopBarProps } from './types'

  // Props ---------------------------------------------------------------------
  let {
    brandLabel = 'diffagent',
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
  <div class="flex min-w-0 items-center gap-2.5" data-tauri-drag-region>
    <div class="flex shrink-0 items-center gap-1.5" data-tauri-drag-region>
      <span
        class="flex h-6 w-6 items-center justify-center rounded-md bg-foreground text-[11px] font-bold tracking-tight text-background"
        aria-hidden="true"
      >
        da
      </span>
      <span class="text-xs font-semibold tracking-tight text-foreground">{brandLabel}</span>
    </div>

    {#if title}
      <span class="h-4 w-px bg-border" aria-hidden="true"></span>
      <div class="flex min-w-0 items-center gap-2">
        {#if avatar}
          {@render avatar()}
        {/if}
        <span class="truncate text-xs font-semibold text-foreground" data-testid="top-bar-title">
          {title}
        </span>
        {#if badge}
          <span
            class="shrink-0 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
          >
            {badge}
          </span>
        {/if}
      </div>
    {/if}
  </div>

  <div class="flex items-center justify-center">
    {#if tabs.length > 0 && onTabChange}
      <div class={topBarStyles.tabList()} role="tablist" aria-label="Workspace views">
        {#each tabs as tab (tab.id)}
          {@const isActive = activeTab === tab.id}
          <button
            type="button"
            role="tab"
            class={topBarStyles.tabButton({ active: isActive })}
            aria-selected={isActive}
            data-testid="top-tab-{tab.id}"
            onclick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="flex items-center justify-end gap-2">
    {#if actions}
      {@render actions()}
    {/if}
  </div>
</Ark>
