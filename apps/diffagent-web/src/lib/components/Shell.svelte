<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { getDocumentWhichKeyController, type CommandStyle } from '@cloudvoyant/helical-ui'
  import {
    Badge,
    Button,
    CommandMenu,
    CommandPalette,
    CommandProvider,
    LightSwitch,
    Notice,
    Pane,
    Sidebar,
    SidebarProvider,
    WhichKey,
    WhichKeyProvider,
    themeService,
    useTheme,
  } from '@cloudvoyant/helical-svelte'
  import { AvatarRail, EmptyState, TopBar, type AvatarRailItem, type TopBarTab } from 'diffagent-ui'
  import Plus from 'lucide-svelte/icons/plus'
  import SlidersHorizontal from 'lucide-svelte/icons/sliders-horizontal'
  import { apiClient, type ApiClient } from '../clients/apiClient'
  import {
    desktopClient,
    errorMessage,
    type AppInfo,
    type DesktopClient,
  } from '../clients/desktopClient'
  import { ConsoleStore, type WorkspaceTab } from '../services/consoleStore.svelte'
  import { HotkeyService } from '../services/hotkeyService.svelte'
  import BotAvatarBadge from './BotAvatarBadge.svelte'
  import CreateBotDialog from './CreateBotDialog.svelte'
  import DiffagentLogo from './DiffagentLogo.svelte'

  // Constants -----------------------------------------------------------------
  const THEME_MODE_STORAGE_KEY = 'diffagent-theme-mode'

  const WORKSPACE_TABS: readonly TopBarTab[] = [
    { id: 'chat', label: 'Chat' },
    { id: 'stats', label: 'Stats' },
    { id: 'sessions', label: 'Sessions' },
  ]

  function readStoredThemeMode(): 'light' | 'dark' | 'system' {
    if (typeof window === 'undefined') return 'system'
    try {
      const stored = window.localStorage.getItem(THEME_MODE_STORAGE_KEY)
      if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
    } catch {
      // Ignore storage failures in restricted contexts.
    }
    return 'system'
  }

  // Props ---------------------------------------------------------------------
  interface ShellProps {
    client?: DesktopClient
    api?: ApiClient
  }
  let { client = desktopClient, api = apiClient }: ShellProps = $props()

  // State ---------------------------------------------------------------------
  if (typeof window !== 'undefined') {
    useTheme({
      defaultTheme: 'helical-ui',
      defaultMode: readStoredThemeMode(),
    })
  }

  const consoleStore = untrack(() => new ConsoleStore(api))
  const hotkeys = untrack(
    () =>
      new HotkeyService({
        onCreateBot: () => consoleStore.openCreateBot(),
        onToggleSettings: () => consoleStore.toggleSettings(),
        onOpenConnectors: () => consoleStore.openConnectors(),
        onSelectTab: (tab) => consoleStore.setTab(tab),
      }),
  )
  let appInfo = $state<AppInfo | null>(null)
  let startupReady = $state(false)
  let startupError = $state<string | null>(null)

  const railItems = $derived<AvatarRailItem[]>(
    consoleStore.bots.map((bot) => ({
      id: bot.id,
      label: bot.name,
      unreadCount: bot.unreadCount,
      status: 'online',
    })),
  )

  const activeBot = $derived(consoleStore.activeBot)
  const topBarTitle = $derived(
    consoleStore.surface === 'connectors' ? 'Connectors' : (activeBot?.name ?? null),
  )
  const topBarBadge = $derived(consoleStore.surface === 'bot' && activeBot ? 'Local' : null)
  const topBarTabs = $derived(consoleStore.surface === 'bot' && activeBot ? WORKSPACE_TABS : [])

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    return themeService.onModeChange((mode) => {
      try {
        window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode)
      } catch {
        // Ignore storage failures in restricted contexts.
      }
    })
  })

  onMount(() => {
    let active = true

    void (async () => {
      try {
        const [info] = await Promise.all([client.getAppInfo(), consoleStore.loadBots()])
        if (!active) return
        appInfo = info
        await client.markFrontendReady()
        if (!active) return
        startupReady = true
        await tick()
        requestAnimationFrame(() => {
          if (active && (!document.activeElement || document.activeElement === document.body)) {
            getDocumentWhichKeyController(document)?.focusPane('main')
          }
        })
      } catch (err) {
        if (active) {
          startupError = errorMessage(err)
          startupReady = true
        }
      }
    })()

    return () => {
      active = false
    }
  })

  // Methods -------------------------------------------------------------------
  function handleCommandStyleChange(next: CommandStyle): void {
    hotkeys.setCommandStyle(next)
  }

  function handleTabChange(tabId: string): void {
    if (tabId === 'chat' || tabId === 'stats' || tabId === 'sessions') {
      consoleStore.setTab(tabId as WorkspaceTab)
    }
  }
</script>

<svelte:head><title>{activeBot ? `${activeBot.name} · Diffagent` : 'Diffagent'}</title></svelte:head
>

<WhichKeyProvider
  preset="helix"
  storageKey="diffagent"
  scoped={false}
  keymap={hotkeys.keymap}
  commands={hotkeys.commands}
>
  <CommandProvider
    bind:open={hotkeys.commandOpen}
    items={hotkeys.commandItems}
    style={hotkeys.commandStyle}
    onStyleChange={handleCommandStyleChange}
  >
    <div
      class="app-shell flex h-dvh min-h-0 flex-col overflow-hidden bg-background text-foreground"
      data-app-ready={startupReady ? 'true' : 'false'}
      data-app-version={appInfo ? `${appInfo.name} v${appInfo.version}` : ''}
    >
      <TopBar
        brandLabel="diffagent"
        title={topBarTitle}
        badge={topBarBadge}
        tabs={topBarTabs}
        activeTab={consoleStore.activeTab}
        onTabChange={handleTabChange}
      >
        {#snippet brandIcon()}
          <DiffagentLogo class="size-4.5" />
        {/snippet}

        {#snippet avatar()}
          {#if consoleStore.surface === 'bot' && activeBot}
            <BotAvatarBadge name={activeBot.name} avatar={activeBot.avatar} size="sm" />
          {/if}
        {/snippet}

        {#snippet actions()}
          {#if consoleStore.surface === 'bot' && activeBot}
            <Button
              type="button"
              variant={consoleStore.settingsOpen ? 'solid' : 'outline'}
              size="sm"
              class="h-6 gap-1 px-2 text-[11px]"
              data-testid="top-bar-settings"
              aria-pressed={consoleStore.settingsOpen}
              onclick={() => consoleStore.toggleSettings()}
            >
              <SlidersHorizontal size={12} strokeWidth={1.75} />
              <span>Settings</span>
            </Button>
          {/if}
          <LightSwitch
            mode={themeService.themeMode}
            onModeChange={(next) => themeService.setThemeMode(next)}
          />
        {/snippet}
      </TopBar>

      <div class="relative flex min-h-0 flex-1 overflow-hidden">
        <AvatarRail
          items={railItems}
          activeId={consoleStore.activeBotId}
          onSelect={(id) => consoleStore.selectBot(id)}
          onCreate={() => consoleStore.openCreateBot()}
          appsActive={consoleStore.surface === 'connectors'}
          onOpenApps={() => consoleStore.openConnectors()}
          userInitials="SA"
          userLabel="Account menu"
          userMenuOpen={consoleStore.userMenuOpen}
          onUserMenuOpenChange={(nextOpen) => {
            consoleStore.userMenuOpen = nextOpen
          }}
        >
          {#snippet renderAvatar(item)}
            {@const bot = consoleStore.bots.find((entry) => entry.id === item.id)}
            {#if bot}
              <BotAvatarBadge name={bot.name} avatar={bot.avatar} size="sm" />
            {/if}
          {/snippet}

          {#snippet userMenu()}
            <div role="menu" aria-label="Account menu">
              <div class="border-b border-border/60 px-2 py-1.5">
                <p class="font-medium text-foreground">Sam</p>
                <p class="truncate font-mono text-[10px] text-muted-foreground">
                  {appInfo ? `${appInfo.name} v${appInfo.version}` : 'diffagent-desktop'}
                </p>
                {#if appInfo?.homeDir}
                  <p class="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                    {appInfo.homeDir}
                  </p>
                {/if}
              </div>
              <Button
                type="button"
                variant="text"
                size="sm"
                role="menuitem"
                class="mt-1 h-7 w-full justify-start px-2 text-xs font-normal"
                onclick={() => consoleStore.openUserSettings()}
              >
                User settings
              </Button>
            </div>
          {/snippet}
        </AvatarRail>

        <Pane
          paneId="main"
          paneTitle="Main"
          paneOrder={1}
          role="main"
          tabindex={-1}
          aria-label="Main content"
          class="main-pane relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background text-foreground outline-none"
        >
          {#if startupError || consoleStore.error}
            <div class="border-b border-border/60 px-4 py-2">
              <Notice variant="error">{startupError ?? consoleStore.error}</Notice>
            </div>
          {/if}

          {#if consoleStore.loading}
            <EmptyState title="Loading bots" description="Connecting to local Diffagent API." />
          {:else if consoleStore.surface === 'connectors'}
            <EmptyState
              title="Connectors"
              description="Square-tile Connectors hub and custom MCP registration land in Phase 6."
            />
          {:else if !activeBot}
            <EmptyState
              title="Create your first bot"
              description="Each bot scaffolds SOUL.md and skills/ locally and opens one persistent desktop chat stream."
            >
              {#snippet actions()}
                <Button
                  type="button"
                  size="sm"
                  data-testid="empty-create-bot"
                  onclick={() => consoleStore.openCreateBot()}
                >
                  <Plus size={13} strokeWidth={1.75} />
                  <span>Create bot</span>
                </Button>
              {/snippet}
            </EmptyState>
          {:else if consoleStore.activeTab === 'chat'}
            <section
              class="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center"
              data-testid="bot-chat-pane"
            >
              <div
                class="flex max-w-md flex-col items-center gap-2 rounded-xl border border-border/60 bg-card/60 px-8 py-6"
              >
                <BotAvatarBadge name={activeBot.name} avatar={activeBot.avatar} size="lg" />
                <h1 class="mt-1 text-sm font-semibold text-foreground">{activeBot.name}</h1>
                <Badge variant="outline" size="xs" class="font-mono">{activeBot.model}</Badge>
                <p class="mt-1 text-xs text-muted-foreground">
                  Persistent desktop chat stream lands in Phase 3.
                </p>
              </div>
            </section>
          {:else if consoleStore.activeTab === 'stats'}
            <EmptyState
              title="Stats · {activeBot.name}"
              description="Difflab-aligned metrics KPIs and charts land in Phase 5."
            />
          {:else}
            <EmptyState
              title="Sessions · {activeBot.name}"
              description="Multi-channel session explorer lands in Phase 5."
            />
          {/if}
        </Pane>

        {#if consoleStore.surface === 'bot' && activeBot && consoleStore.settingsOpen}
          <SidebarProvider
            open={true}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) consoleStore.settingsOpen = false
            }}
            style="--sidebar-width: 22rem;"
            class="h-full min-h-0 w-auto"
          >
            <Sidebar
              collapsible="offcanvas"
              side="right"
              aria-label="Bot settings"
              data-testid="bot-settings-drawer"
              class="h-full border-l border-border bg-card"
            >
              <div class="flex h-full flex-col">
                <div class="border-b border-border bg-sidebar px-4 py-2.5">
                  <p
                    class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Bot Settings
                  </p>
                  <h2 class="mt-0.5 text-xs font-semibold text-foreground">{activeBot.name}</h2>
                </div>
                <div class="p-4 text-xs text-muted-foreground">
                  General (model, appearance, SOUL.md, skills) and Connections tabs land in Phase 4.
                </div>
              </div>
            </Sidebar>
          </SidebarProvider>
        {/if}
      </div>

      <CreateBotDialog
        open={consoleStore.createBotOpen}
        onClose={() => consoleStore.closeCreateBot()}
        onCreate={async (input) => {
          await consoleStore.createBot(input)
        }}
      />

      <CommandPalette />
      <CommandMenu hotkey="Mod+k" />
    </div>
  </CommandProvider>

  <WhichKey />
</WhichKeyProvider>
