<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from '@cloudvoyant/helical-svelte'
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
    userMenuOpen = false,
    onUserMenuOpenChange,
    userMenu,
    renderAvatar,
    density = 'comfortable',
    class: className = '',
  }: AvatarRailProps = $props()

  // State ---------------------------------------------------------------------
  const rootClasses = $derived(cn(avatarRailStyles.root({ density }), className))
</script>

<Ark as="nav" class={rootClasses} data-slot="avatar-rail" aria-label="Bots">
  <div class="flex flex-col items-center gap-2 overflow-y-auto px-1 py-0.5">
    {#each items as item (item.id)}
      {@const isActive = !appsActive && activeId === item.id}
      <div class="relative flex items-center">
        {#if isActive}
          <span
            class="absolute -left-2 h-5 w-0.5 rounded-r-full bg-foreground"
            aria-hidden="true"
            data-slot="avatar-rail-indicator"
          ></span>
        {/if}
        <Tooltip openDelay={150} positioning={{ placement: 'right', gutter: 8 }}>
          <TooltipTrigger
            type="button"
            class={avatarRailStyles.itemButton({ active: isActive })}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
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
                class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[10px] font-semibold leading-none text-destructive-foreground tabular-nums ring-2 ring-sidebar"
                data-testid="rail-unread-{item.id}"
                aria-label="{item.unreadCount} unread messages"
              >
                {item.unreadCount}
              </span>
            {:else if item.status === 'online'}
              <span
                class="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-sidebar"
                aria-hidden="true"
              ></span>
            {/if}
          </TooltipTrigger>
          <TooltipContent class="px-2 py-1 text-xs">{item.label}</TooltipContent>
        </Tooltip>
      </div>
    {/each}

    <Tooltip openDelay={150} positioning={{ placement: 'right', gutter: 8 }}>
      <TooltipTrigger
        type="button"
        class={avatarRailStyles.createButton()}
        aria-label={createLabel}
        data-testid="rail-create-bot"
        onclick={onCreate}
      >
        <Plus size={15} strokeWidth={1.75} />
      </TooltipTrigger>
      <TooltipContent class="px-2 py-1 text-xs">{createLabel}</TooltipContent>
    </Tooltip>
  </div>

  <div class="flex flex-col items-center gap-1.5 pt-2">
    {#if onOpenApps}
      <Tooltip openDelay={150} positioning={{ placement: 'right', gutter: 8 }}>
        <TooltipTrigger
          type="button"
          class={avatarRailStyles.footerButton({ active: appsActive })}
          aria-label={appsLabel}
          aria-pressed={appsActive}
          data-testid="rail-connectors"
          onclick={onOpenApps}
        >
          <LayoutGrid size={16} strokeWidth={1.75} />
        </TooltipTrigger>
        <TooltipContent class="px-2 py-1 text-xs">{appsLabel}</TooltipContent>
      </Tooltip>
    {/if}

    {#if userMenu}
      <Popover
        open={userMenuOpen}
        onOpenChange={(details) => onUserMenuOpenChange?.(details.open)}
        positioning={{ placement: 'right-end', gutter: 8 }}
      >
        <PopoverTrigger
          type="button"
          class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-sidebar-border bg-sidebar-accent font-mono text-[10px] font-semibold text-sidebar-accent-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          aria-label={userLabel}
          data-testid="rail-user-menu"
        >
          {userInitials}
        </PopoverTrigger>
        {#if userMenuOpen}
          <PopoverContent class="w-56 p-1.5 text-xs" data-testid="user-account-menu">
            {@render userMenu()}
          </PopoverContent>
        {/if}
      </Popover>
    {:else if onOpenUserMenu}
      <Tooltip openDelay={150} positioning={{ placement: 'right', gutter: 8 }}>
        <TooltipTrigger
          type="button"
          class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-sidebar-border bg-sidebar-accent font-mono text-[10px] font-semibold text-sidebar-accent-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          aria-label={userLabel}
          data-testid="rail-user-menu"
          onclick={onOpenUserMenu}
        >
          {userInitials}
        </TooltipTrigger>
        <TooltipContent class="px-2 py-1 text-xs">{userLabel}</TooltipContent>
      </Tooltip>
    {/if}
  </div>
</Ark>
