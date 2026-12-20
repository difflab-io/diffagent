<script lang="ts">
  import type { Snippet } from 'svelte'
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
  import { cva } from 'class-variance-authority'
  import LayoutGrid from 'lucide-svelte/icons/layout-grid'
  import Plus from 'lucide-svelte/icons/plus'

  // Constants -----------------------------------------------------------------
  const botDockStyles = {
    root: cva(
      'flex h-full w-13 shrink-0 flex-col items-center justify-between border-r border-border bg-sidebar py-2.5 text-sidebar-foreground select-none',
    ),
    itemButton: cva(
      'group relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      {
        variants: {
          active: {
            true: 'bg-muted text-foreground',
            false: 'opacity-80 hover:bg-muted/70 hover:opacity-100',
          },
        },
        defaultVariants: {
          active: false,
        },
      },
    ),
    createButton: cva(
      'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/70 hover:text-foreground',
    ),
    footerButton: cva(
      'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground',
      {
        variants: {
          active: {
            true: 'bg-muted text-foreground',
            false: '',
          },
        },
        defaultVariants: {
          active: false,
        },
      },
    ),
  }

  // Props ---------------------------------------------------------------------
  export interface BotDockItem {
    id: string
    label: string
    unreadCount?: number
    status?: 'online' | 'idle' | 'error'
  }

  interface BotDockProps {
    items: readonly BotDockItem[]
    activeId: string | null
    onSelect: (id: string) => void
    onCreate: () => void
    createLabel?: string
    connectorsActive?: boolean
    onOpenConnectors?: () => void
    connectorsLabel?: string
    userInitials?: string
    userLabel?: string
    userMenuOpen?: boolean
    onUserMenuOpenChange?: (open: boolean) => void
    userMenu?: Snippet
    renderAvatar?: Snippet<[BotDockItem]>
    class?: string
  }

  let {
    items,
    activeId,
    onSelect,
    onCreate,
    createLabel = 'Create bot',
    connectorsActive = false,
    onOpenConnectors,
    connectorsLabel = 'Connectors',
    userInitials = 'SA',
    userLabel = 'Account menu',
    userMenuOpen = false,
    onUserMenuOpenChange,
    userMenu,
    renderAvatar,
    class: className = '',
  }: BotDockProps = $props()

  // State ---------------------------------------------------------------------
  const rootClasses = $derived(cn(botDockStyles.root(), className))
</script>

<Ark as="nav" class={rootClasses} data-slot="bot-dock" aria-label="Bots">
  <div class="flex flex-col items-center gap-2 overflow-y-auto px-1 py-0.5">
    {#each items as item (item.id)}
      {@const isActive = !connectorsActive && activeId === item.id}
      <div class="relative flex items-center">
        {#if isActive}
          <span
            class="absolute -left-2 h-5 w-0.5 rounded-r-full bg-foreground"
            aria-hidden="true"
            data-slot="bot-dock-indicator"
          ></span>
        {/if}
        <Tooltip openDelay={150} positioning={{ placement: 'right', gutter: 8 }}>
          <TooltipTrigger
            type="button"
            class={botDockStyles.itemButton({ active: isActive })}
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
        class={botDockStyles.createButton()}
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
    {#if onOpenConnectors}
      <Tooltip openDelay={150} positioning={{ placement: 'right', gutter: 8 }}>
        <TooltipTrigger
          type="button"
          class={botDockStyles.footerButton({ active: connectorsActive })}
          aria-label={connectorsLabel}
          aria-pressed={connectorsActive}
          data-testid="rail-connectors"
          onclick={onOpenConnectors}
        >
          <LayoutGrid size={16} strokeWidth={1.75} />
        </TooltipTrigger>
        <TooltipContent class="px-2 py-1 text-xs">{connectorsLabel}</TooltipContent>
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
    {/if}
  </div>
</Ark>
