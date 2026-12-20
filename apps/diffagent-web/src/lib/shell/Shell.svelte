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
    Navbar,
    NavbarActions,
    NavbarBrand,
    NavbarProvider,
    Notice,
    Pane,
    Tabs,
    TabsList,
    TabsTrigger,
    WhichKey,
    WhichKeyProvider,
    themeService,
    useTheme,
  } from '@cloudvoyant/helical-svelte'
  import Plus from 'lucide-svelte/icons/plus'
  import SlidersHorizontal from 'lucide-svelte/icons/sliders-horizontal'
  import { BotAvatarBadge, BotDock, BotsPresenter, CreateBotDialog } from '../bots/index'
  import { apiClient, type ApiClient } from '../clients/apiClient'
  import {
    desktopClient,
    errorMessage,
    type AppInfo,
    type DesktopClient,
  } from '../clients/desktopClient'
  import DiffagentLogo from './DiffagentLogo.svelte'
  import EmptyState from './EmptyState.svelte'
  import RightSidebar from './RightSidebar.svelte'
  import { ShellHotkeysPresenter } from './hotkeys.svelte'
  import { ShellPresenter } from './presenter.svelte'
  import { WORKSPACE_TABS } from './view-models'

  // Constants -----------------------------------------------------------------
  const THEME_MODE_STORAGE_KEY = 'diffagent-theme-mode'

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

  const botsPresenter = untrack(() => new BotsPresenter(api))
  const shellPresenter = untrack(() => new ShellPresenter())
  const hotkeysPresenter = untrack(
    () =>
      new ShellHotkeysPresenter({
        onCreateBot: () => {
          shellPresenter.closeUserMenu()
          botsPresenter.openCreateBot()
        },
        onToggleSettings: () => shellPresenter.toggleRightSidebar(Boolean(botsPresenter.activeBot)),
        onOpenConnectors: () => shellPresenter.openConnectors(),
        onSelectTab: (tab) => shellPresenter.setTab(tab),
      }),
  )
  let appInfo = $state<AppInfo | null>(null)
  let startupReady = $state(false)
  let startupError = $state<string | null>(null)

  const activeBot = $derived(botsPresenter.activeBot)
  const header = $derived(shellPresenter.headerViewModel(activeBot?.name ?? null))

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
        const [info] = await Promise.all([client.getAppInfo(), botsPresenter.loadBots()])
        if (!active) return
        if (!botsPresenter.activeBot) shellPresenter.closeRightSidebar()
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
    hotkeysPresenter.setCommandStyle(next)
  }

  function handleTabChange(tabId: string | null): void {
    if (tabId === 'chat' || tabId === 'stats' || tabId === 'sessions') {
      shellPresenter.setTab(tabId)
    }
  }

  function handleSelectBot(botId: string): void {
    if (botsPresenter.selectBot(botId)) {
      shellPresenter.showBotSurface()
    }
  }
</script>

<svelte:head><title>{header.documentTitle}</title></svelte:head>

<WhichKeyProvider
  preset="helix"
  storageKey="diffagent"
  scoped={false}
  keymap={hotkeysPresenter.keymap}
  commands={hotkeysPresenter.commands}
>
  <CommandProvider
    bind:open={hotkeysPresenter.commandOpen}
    items={hotkeysPresenter.commandItems}
    style={hotkeysPresenter.commandStyle}
    onStyleChange={handleCommandStyleChange}
  >
    <NavbarProvider>
      <div
        class="app-shell flex h-dvh min-h-0 flex-col overflow-hidden bg-background text-foreground"
        data-app-ready={startupReady ? 'true' : 'false'}
        data-app-version={appInfo ? `${appInfo.name} v${appInfo.version}` : ''}
      >
        <Navbar
          variant="sticky"
          density="compact"
          data-testid="top-bar"
          class="relative z-20 flex h-10 max-w-none shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 px-3 py-0 text-xs text-foreground select-none backdrop-blur-sm"
        >
          <NavbarBrand class="flex min-w-0 items-center gap-2">
            <DiffagentLogo class="size-5" />
            <span class="text-xs font-semibold tracking-tight text-foreground">diffagent</span>
            {#if header.title}
              <span class="text-muted-foreground/60" aria-hidden="true">&gt;</span>
              <span
                class="truncate text-xs font-medium text-foreground"
                data-testid="top-bar-title"
              >
                {header.title}
              </span>
            {/if}
          </NavbarBrand>

          {#if header.showWorkspaceTabs}
            <div class="absolute left-1/2 -translate-x-1/2">
              <Tabs
                value={shellPresenter.activeTab}
                onValueChange={({ value }) => handleTabChange(value)}
              >
                <TabsList
                  aria-label="Bot workspace views"
                  class="relative h-7 rounded-md bg-muted/70 p-0.5"
                >
                  {#each WORKSPACE_TABS as tab (tab.id)}
                    <TabsTrigger
                      value={tab.id}
                      data-testid="top-tab-{tab.id}"
                      class="relative z-10 h-6 cursor-pointer rounded-[5px] px-2.5 text-xs font-medium data-[selected]:bg-background data-[selected]:text-foreground data-[selected]:shadow-xs"
                    >
                      {tab.label}
                    </TabsTrigger>
                  {/each}
                </TabsList>
              </Tabs>
            </div>
          {/if}

          <NavbarActions class="flex shrink-0 items-center gap-1.5">
            {#if header.showSettingsButton}
              <Button
                type="button"
                variant="outline"
                color="secondary"
                size="sm"
                class="h-6 gap-1.5 px-2 text-[11px] {shellPresenter.rightSidebarOpen
                  ? 'border-foreground/20 bg-muted text-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'}"
                data-testid="top-bar-settings"
                aria-pressed={shellPresenter.rightSidebarOpen}
                onclick={() => shellPresenter.toggleRightSidebar(Boolean(activeBot))}
              >
                <SlidersHorizontal size={12} strokeWidth={1.75} />
                <span>Settings</span>
              </Button>
            {/if}
            <LightSwitch
              mode={themeService.themeMode}
              onModeChange={(next) => themeService.setThemeMode(next)}
            />
          </NavbarActions>
        </Navbar>

        <div class="relative flex min-h-0 flex-1 overflow-hidden">
          <BotDock
            items={botsPresenter.dockItems}
            activeId={botsPresenter.activeBotId}
            onSelect={handleSelectBot}
            onCreate={() => {
              shellPresenter.closeUserMenu()
              botsPresenter.openCreateBot()
            }}
            connectorsActive={shellPresenter.surface === 'connectors'}
            onOpenConnectors={() => shellPresenter.openConnectors()}
            userInitials="SA"
            userLabel="Account menu"
            userMenuOpen={shellPresenter.userMenuOpen}
            onUserMenuOpenChange={(nextOpen) => {
              shellPresenter.userMenuOpen = nextOpen
            }}
          >
            {#snippet renderAvatar(item)}
              {@const bot = botsPresenter.bots.find((entry) => entry.id === item.id)}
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
                  color="secondary"
                  size="sm"
                  role="menuitem"
                  class="mt-1 h-7 w-full justify-start px-2 text-xs font-normal text-foreground"
                  onclick={() => shellPresenter.openUserSettings()}
                >
                  User settings
                </Button>
              </div>
            {/snippet}
          </BotDock>

          <Pane
            paneId="main"
            paneTitle="Main"
            paneOrder={1}
            role="main"
            tabindex={-1}
            aria-label="Main content"
            class="main-pane relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background text-foreground outline-none"
          >
            {#if startupError || botsPresenter.error}
              <div class="border-b border-border/60 px-4 py-2">
                <Notice variant="error">{startupError ?? botsPresenter.error}</Notice>
              </div>
            {/if}

            {#if botsPresenter.loading}
              <EmptyState title="Loading bots" description="Connecting to local Diffagent API." />
            {:else if shellPresenter.surface === 'connectors'}
              <EmptyState
                title="Connectors"
                description="Connectors hub and custom MCP registration land in Phase 6."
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
                    onclick={() => botsPresenter.openCreateBot()}
                  >
                    <Plus size={13} strokeWidth={1.75} />
                    <span>Create bot</span>
                  </Button>
                {/snippet}
              </EmptyState>
            {:else if shellPresenter.activeTab === 'chat'}
              <section
                class="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center"
                data-testid="bot-chat-pane"
              >
                <div
                  class="flex max-w-md flex-col items-center gap-2 rounded-xl border border-border/60 bg-card/60 px-8 py-6"
                >
                  <BotAvatarBadge name={activeBot.name} avatar={activeBot.avatar} size="lg" />
                  <h1 class="mt-1 text-sm font-semibold text-foreground">{activeBot.name}</h1>
                  <Badge variant="subtle" color="secondary" size="xs" class="font-mono">
                    {activeBot.model}
                  </Badge>
                  <p class="mt-1 text-xs text-muted-foreground">
                    Persistent desktop chat stream lands in Phase 3.
                  </p>
                </div>
              </section>
            {:else if shellPresenter.activeTab === 'stats'}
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

          {#if shellPresenter.surface === 'bot' && activeBot}
            <RightSidebar
              open={shellPresenter.rightSidebarOpen}
              title="{activeBot.name} settings"
              subtitle="agents/{activeBot.slug}/SOUL.md"
              onClose={() => shellPresenter.closeRightSidebar()}
              data-testid="bot-settings-drawer"
            >
              <p class="text-xs text-muted-foreground">
                General (model, appearance, SOUL.md, skills) and Connections tabs land in Phase 4.
              </p>
            </RightSidebar>
          {/if}
        </div>

        <CreateBotDialog
          open={botsPresenter.createBotOpen}
          onClose={() => botsPresenter.closeCreateBot()}
          onCreate={async (input) => {
            await botsPresenter.createBot(input)
            shellPresenter.setTab('chat')
          }}
        />

        <CommandPalette />
        <CommandMenu hotkey="Mod+k" />
      </div>
    </NavbarProvider>
  </CommandProvider>

  <WhichKey />
</WhichKeyProvider>
