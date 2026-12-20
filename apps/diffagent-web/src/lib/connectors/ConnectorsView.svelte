<script lang="ts">
  import {
    Button,
    Dialog,
    DialogBackdrop,
    DialogContent,
    DialogDescription,
    DialogDismiss,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Field,
    FieldLabel,
    Input,
    Notice,
    Select,
    SelectContent,
    SelectIndicator,
    SelectItem,
    SelectItemIndicator,
    SelectItemText,
    SelectTrigger,
    SelectValue,
    Tabs,
    TabsList,
    TabsTrigger,
  } from '@cloudvoyant/helical-svelte'
  import type { ConnectorCategory, ConnectorRecord } from 'diffagent-db'
  import Check from 'lucide-svelte/icons/check'
  import ChevronDown from 'lucide-svelte/icons/chevron-down'
  import Plus from 'lucide-svelte/icons/plus'
  import X from 'lucide-svelte/icons/x'
  import { apiClient, type ApiClient } from '../clients/apiClient'
  import EmptyState from '../shell/EmptyState.svelte'
  import ConnectorTile from './ConnectorTile.svelte'

  // Constants -----------------------------------------------------------------
  type FilterTab = 'all' | 'connected' | ConnectorCategory

  const FILTER_TABS: readonly { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'connected', label: 'Connected' },
    { id: 'channels', label: 'Channels' },
    { id: 'tools', label: 'Tools & SaaS' },
    { id: 'custom_mcp', label: 'Custom MCP' },
  ]

  const TRANSPORT_ITEMS: readonly { value: 'stdio' | 'http'; label: string }[] = [
    { value: 'stdio', label: 'stdio (local process)' },
    { value: 'http', label: 'http (streamable HTTP)' },
  ]

  // Props ---------------------------------------------------------------------
  interface ConnectorsViewProps {
    api?: ApiClient
  }
  let { api = apiClient }: ConnectorsViewProps = $props()

  // State ---------------------------------------------------------------------
  let activeTab = $state<FilterTab>('all')
  let connectors = $state<ConnectorRecord[]>([])
  let loading = $state(true)
  let busyId = $state<string | null>(null)
  let errorText = $state<string | null>(null)

  let mcpDialogOpen = $state(false)
  let mcpName = $state('')
  let mcpTransport = $state<'stdio' | 'http'>('stdio')
  let mcpEndpoint = $state('')
  let mcpCredentialRef = $state('env:')
  let mcpSaving = $state(false)
  let mcpError = $state<string | null>(null)

  const filteredConnectors = $derived(filterConnectors(connectors, activeTab))

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    void loadConnectors()
  })

  // Methods -------------------------------------------------------------------
  function filterConnectors(list: ConnectorRecord[], tab: FilterTab): ConnectorRecord[] {
    if (tab === 'all') return list
    if (tab === 'connected') return list.filter((item) => item.status === 'connected')
    return list.filter((item) => item.category === tab)
  }

  function categoryLabel(category: ConnectorCategory): string {
    if (category === 'channels') return 'Channel'
    if (category === 'tools') return 'Tools & SaaS'
    return 'Custom MCP'
  }

  async function loadConnectors(): Promise<void> {
    loading = true
    errorText = null
    try {
      connectors = await api.listConnectors()
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      loading = false
    }
  }

  async function handleAction(
    connectorId: string,
    action: 'connect' | 'disconnect' | 'reconnect',
  ): Promise<void> {
    busyId = connectorId
    errorText = null
    try {
      const updated = await api.patchConnector(connectorId, action)
      connectors = connectors.map((item) => (item.id === updated.id ? updated : item))
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      busyId = null
    }
  }

  function openMcpDialog(): void {
    mcpName = ''
    mcpTransport = 'stdio'
    mcpEndpoint = ''
    mcpCredentialRef = 'env:'
    mcpError = null
    mcpDialogOpen = true
  }

  function closeMcpDialog(): void {
    mcpDialogOpen = false
    mcpError = null
  }

  async function submitCustomMcp(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (mcpSaving) return
    mcpSaving = true
    mcpError = null
    try {
      const created = await api.createCustomMcp({
        name: mcpName.trim(),
        transport: mcpTransport,
        endpointOrCommand: mcpEndpoint.trim(),
        credentialRef: mcpCredentialRef.trim(),
      })
      connectors = [...connectors, created]
      activeTab = 'custom_mcp'
      mcpDialogOpen = false
    } catch (err) {
      mcpError = err instanceof Error ? err.message : String(err)
    } finally {
      mcpSaving = false
    }
  }
</script>

<section
  class="flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-xs"
  data-testid="connectors-view"
>
  <div
    class="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-sidebar px-4 py-1 text-sidebar-foreground"
  >
    <div class="inline-flex items-center rounded-md border border-border/70 bg-muted/40 p-0.5">
      <Tabs
        value={activeTab}
        onValueChange={(details) => {
          if (details.value) activeTab = details.value as FilterTab
        }}
      >
        <TabsList
          class="inline-flex items-center gap-0 rounded-sm p-0 [&_[data-part=indicator]]:rounded-sm [&_[data-part=indicator]]:bg-background [&_[data-part=indicator]]:shadow-xs"
          aria-label="Connector categories"
        >
          {#each FILTER_TABS as tab (tab.id)}
            <TabsTrigger
              value={tab.id}
              data-testid="connectors-tab-{tab.id}"
              class="h-5 sm:h-5 cursor-pointer rounded-sm border-0 px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground aria-selected:font-semibold aria-selected:text-foreground"
            >
              {tab.label}
            </TabsTrigger>
          {/each}
        </TabsList>
      </Tabs>
    </div>

    <Button
      type="button"
      variant="solid"
      size="sm"
      class="h-6 gap-1 px-2.5 text-[11px]"
      data-testid="add-custom-mcp-button"
      onclick={openMcpDialog}
    >
      <Plus size={12} strokeWidth={1.75} />
      <span>Custom MCP</span>
    </Button>
  </div>

  <div class="min-h-0 flex-1 overflow-y-auto p-6">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-6">
      {#if errorText}
        <Notice variant="error">{errorText}</Notice>
      {/if}

      {#if loading && connectors.length === 0}
        <p class="py-12 text-center text-xs text-muted-foreground">Loading connectors…</p>
      {:else if filteredConnectors.length === 0}
        <EmptyState
          title="No connectors in this category"
          description="Register a custom MCP server or switch category tabs."
        />
      {:else}
        <div
          class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
          data-testid="connectors-grid"
        >
          {#each filteredConnectors as connector (connector.id)}
            <ConnectorTile
              id={connector.id}
              name={connector.name}
              subtitle={connector.subtitle}
              categoryLabel={categoryLabel(connector.category)}
              status={connector.status}
              transport={connector.transport}
              credentialRef={connector.credentialRef}
              toolCount={connector.tools.length}
              busy={busyId === connector.id}
              onAction={(action) => void handleAction(connector.id, action)}
            />
          {/each}
        </div>
      {/if}
    </div>
  </div>

  {#if mcpDialogOpen}
    <Dialog
      open={true}
      onOpenChange={({ open: nextOpen }) => {
        if (!nextOpen) closeMcpDialog()
      }}
    >
      <DialogBackdrop />
      <DialogContent class="max-w-md" data-testid="custom-mcp-dialog">
        <DialogHeader class="flex flex-row items-start justify-between gap-2">
          <div class="flex flex-col gap-0.5">
            <DialogTitle class="text-sm font-semibold">Register Custom MCP</DialogTitle>
            <DialogDescription class="text-xs text-muted-foreground">
              Plaintext API tokens are rejected; reference an <code>env:</code> or
              <code>keychain:</code> entry.
            </DialogDescription>
          </div>
          <DialogDismiss aria-label="Close custom MCP dialog">
            <X size={14} />
          </DialogDismiss>
        </DialogHeader>

        {#if mcpError}
          <div class="mt-3" data-testid="custom-mcp-error">
            <Notice variant="error">{mcpError}</Notice>
          </div>
        {/if}

        <form class="mt-3 flex flex-col gap-3" onsubmit={submitCustomMcp}>
          <Field>
            <FieldLabel class="text-xs font-medium text-muted-foreground">Server name</FieldLabel>
            <Input
              size="sm"
              data-testid="custom-mcp-name"
              value={mcpName}
              placeholder="Repo Search MCP"
              oninput={(event) => {
                mcpName = (event.currentTarget as HTMLInputElement).value
              }}
            />
          </Field>

          <Field>
            <FieldLabel class="text-xs font-medium text-muted-foreground">Transport</FieldLabel>
            <Select
              items={[...TRANSPORT_ITEMS]}
              value={[mcpTransport]}
              size="sm"
              onValueChange={({ value: next }) => {
                const picked = next[0] as 'stdio' | 'http' | undefined
                if (picked) mcpTransport = picked
              }}
            >
              <SelectTrigger
                aria-label="Transport"
                data-testid="custom-mcp-transport"
                class="h-8 w-full justify-between font-mono text-xs"
              >
                <SelectValue placeholder="Select transport" />
                <SelectIndicator>
                  <ChevronDown size={13} class="text-muted-foreground" />
                </SelectIndicator>
              </SelectTrigger>
              <SelectContent class="z-50">
                {#each TRANSPORT_ITEMS as item (item.value)}
                  <SelectItem {item}>
                    <SelectItemText class="font-mono text-xs">{item.label}</SelectItemText>
                    <SelectItemIndicator>
                      <Check size={12} />
                    </SelectItemIndicator>
                  </SelectItem>
                {/each}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel class="text-xs font-medium text-muted-foreground">
              {mcpTransport === 'stdio' ? 'Command' : 'Endpoint URL'}
            </FieldLabel>
            <Input
              size="sm"
              data-testid="custom-mcp-endpoint"
              value={mcpEndpoint}
              placeholder={mcpTransport === 'stdio'
                ? 'bunx @diffagent/repo-search --stdio'
                : 'https://mcp.internal.example/search'}
              oninput={(event) => {
                mcpEndpoint = (event.currentTarget as HTMLInputElement).value
              }}
            />
          </Field>

          <Field>
            <FieldLabel class="text-xs font-medium text-muted-foreground">
              Credential reference
            </FieldLabel>
            <Input
              size="sm"
              data-testid="custom-mcp-credential"
              value={mcpCredentialRef}
              placeholder="env:REPO_SEARCH_TOKEN or keychain:diffagent/repo-search"
              oninput={(event) => {
                mcpCredentialRef = (event.currentTarget as HTMLInputElement).value
              }}
            />
          </Field>

          <DialogFooter class="mt-1">
            <Button
              type="button"
              variant="outline"
              color="secondary"
              size="sm"
              onclick={closeMcpDialog}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="solid"
              size="sm"
              disabled={mcpSaving}
              data-testid="custom-mcp-submit"
            >
              {mcpSaving ? 'Registering…' : 'Register MCP'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  {/if}
</section>
