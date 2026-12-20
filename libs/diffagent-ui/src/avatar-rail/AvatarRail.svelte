<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { cn } from '@cloudvoyant/helical-ui'
  import LayoutGrid from 'lucide-svelte/icons/layout-grid'
  import Plus from 'lucide-svelte/icons/plus'
  import { avatarRailStyles } from './styles'
  import type { AvatarRailProps } from './types'

  // Props ---------------------------------------------------------------------
  let {
    items,
    activeId,
    onSelect,
    onCreate,
    createLabel = 'Create bot',
    appsActive = false,
    onOpenApps,
    appsLabel = 'Connectors',
    userInitials = 'SA',
    userLabel = 'Account menu',
    onOpenUserMenu,
    renderAvatar,
    density = 'comfortable',
    class: className = '',
  }: AvatarRailProps = $props()

  // State ---------------------------------------------------------------------
  const rootClasses = $derived(cn(avatarRailStyles.root({ density }), className))
</script>

<Ark as="nav" class={rootClasses} data-slot="avatar-rail" aria-label="Bots">
  <div class="flex flex-col items-center gap-2.5 overflow-y-auto px-1 py-0.5">
    {#each items as item (item.id)}
      {@const isActive = !appsActive && activeId === item.id}
      <div class="relative flex items-center">
        {#if isActive}
          <span
            class="absolute -left-2 h-5 w-1 rounded-r-full bg-primary"
            aria-hidden="true"
            data-slot="avatar-rail-indicator"
          ></span>
        {/if}
        <button
          type="button"
          class={avatarRailStyles.itemButton({ active: isActive })}
          aria-label={item.label}
          aria-current={isActive ? 'page' : undefined}
          title={item.label}
          data-testid="rail-bot-{item.id}"
          data-active={isActive ? 'true' : 'false'}
          onclick={() => onSelect(item.id)}
        >
          {#if renderAvatar}
            {@render renderAvatar(item)}
          {:else}
            <span class="text-xs font-semibold">{item.label.slice(0, 2).toUpperCase()}</span>
          {/if}

          {#if (item.unreadCount ?? 0) > 0}
            <span
              class="absolute -top-1 -right-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground shadow-xs"
              data-testid="rail-unread-{item.id}"
              aria-label="{item.unreadCount} unread messages"
            >
              {item.unreadCount}
            </span>
          {:else if item.status === 'online'}
            <span
              class="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-sidebar bg-emerald-500"
              aria-hidden="true"
            ></span>
          {/if}
        </button>
      </div>
    {/each}

    <button
      type="button"
      class={avatarRailStyles.createButton()}
      aria-label={createLabel}
      title={createLabel}
      data-testid="rail-create-bot"
      onclick={onCreate}
    >
      <Plus size={16} strokeWidth={1.75} />
    </button>
  </div>

  <div class="flex flex-col items-center gap-2 pt-2">
    {#if onOpenApps}
      <button
        type="button"
        class={avatarRailStyles.footerButton({ active: appsActive })}
        aria-label={appsLabel}
        aria-pressed={appsActive}
        title={appsLabel}
        data-testid="rail-connectors"
        onclick={onOpenApps}
      >
        <LayoutGrid size={17} strokeWidth={1.6} />
      </button>
    {/if}

    {#if onOpenUserMenu}
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background transition-opacity hover:opacity-90"
        aria-label={userLabel}
        title={userLabel}
        data-testid="rail-user-menu"
        onclick={onOpenUserMenu}
      >
        {userInitials}
      </button>
    {/if}
  </div>
</Ark>
