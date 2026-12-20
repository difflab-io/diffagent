<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { getDocumentWhichKeyController, type CommandStyle } from '@cloudvoyant/helical-ui'
  import {
    Button,
    CommandMenu,
    CommandPalette,
    CommandProvider,
    Pane,
    WhichKey,
    WhichKeyProvider,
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

  // Constants -----------------------------------------------------------------
  const WORKSPACE_TABS: readonly TopBarTab[] = [
    { id: 'chat', label: 'Chat' },
    { id: 'stats', label: 'Stats' },
    { id: 'sessions', label: 'Sessions' },
  ]

  // Props ---------------------------------------------------------------------
  interface ShellProps {
    client?: DesktopClient
    api?: ApiClient
  }
  let { client = desktopClient, api = apiClient }: ShellProps = $props()

  // State ---------------------------------------------------------------------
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
              data-testid="top-bar-settings"
              aria-pressed={consoleStore.settingsOpen}
              onclick={() => consoleStore.toggleSettings()}
            >
              <SlidersHorizontal size={13} strokeWidth={1.75} />
              <span>Settings</span>
            </Button>
          {/if}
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
          onOpenUserMenu={() => consoleStore.toggleUserMenu()}
        >
          {#snippet renderAvatar(item)}
            {@const bot = consoleStore.bots.find((entry) => entry.id === item.id)}
            {#if bot}
              <BotAvatarBadge name={bot.name} avatar={bot.avatar} size="md" />
            {/if}
          {/snippet}
        </AvatarRail>

        {#if consoleStore.userMenuOpen}
          <div
            class="absolute bottom-3 left-16 z-40 w-56 rounded-lg border border-border bg-background p-2 text-xs shadow-lg"
            role="menu"
            aria-label="Account menu"
            data-testid="user-account-menu"
          >
            <div class="border-b border-border px-2.5 py-2">
              <p class="font-semibold text-foreground">Sam</p>
              <p class="truncate text-[11px] text-muted-foreground">
                {appInfo ? `${appInfo.name} v${appInfo.version}` : 'diffagent-desktop'}
              </p>
              {#if appInfo?.homeDir}
                <p class="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                  {appInfo.homeDir}
                </p>
              {/if}
            </div>
            <button
              type="button"
              role="menuitem"
              class="mt-1 flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-foreground hover:bg-accent"
              onclick={() => consoleStore.openUserSettings()}
            >
              User settings
            </button>
          </div>
        {/if}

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
            <div
              class="border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive"
              role="alert"
            >
              {startupError ?? consoleStore.error}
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
                  <Plus size={14} strokeWidth={1.75} />
                  <span>Create bot</span>
                </Button>
              {/snippet}
            </EmptyState>
          {:else if consoleStore.activeTab === 'chat'}
            <section
              class="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center"
              data-testid="bot-chat-pane"
            >
              <BotAvatarBadge name={activeBot.name} avatar={activeBot.avatar} size="lg" />
              <h1 class="mt-1 text-base font-semibold text-foreground">{activeBot.name}</h1>
              <p class="max-w-md text-xs text-muted-foreground">
                Persistent chat ready for <code>{activeBot.model}</code>. Streaming chat and unread
                controls land in Phase 3.
              </p>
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
          <aside
            class="flex w-80 shrink-0 flex-col border-l border-border bg-background p-4"
            aria-label="Bot settings"
            data-testid="bot-settings-drawer"
          >
            <h2 class="text-xs font-semibold text-foreground">{activeBot.name} settings</h2>
            <p class="mt-2 text-xs text-muted-foreground">
              General (model, appearance, SOUL.md, skills) and Connections tabs land in Phase 4.
            </p>
          </aside>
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
