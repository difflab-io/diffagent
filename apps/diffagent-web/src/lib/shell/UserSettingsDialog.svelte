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
  } from '@cloudvoyant/helical-svelte'
  import type { UserSettingsRecord } from 'diffagent-db'
  import Check from 'lucide-svelte/icons/check'
  import ChevronDown from 'lucide-svelte/icons/chevron-down'
  import X from 'lucide-svelte/icons/x'
  import { apiClient, type ApiClient } from '../clients/apiClient'

  // Constants -----------------------------------------------------------------
  const MODEL_OPTIONS: readonly { value: string; label: string }[] = [
    { value: 'deepseek/deepseek-chat-v3-0324', label: 'deepseek/deepseek-chat-v3-0324' },
    { value: 'google/gemini-2.0-flash-001', label: 'google/gemini-2.0-flash-001' },
    { value: 'openai/gpt-4o-mini', label: 'openai/gpt-4o-mini' },
    { value: 'anthropic/claude-3.5-haiku', label: 'anthropic/claude-3.5-haiku' },
  ]

  // Props ---------------------------------------------------------------------
  interface UserSettingsDialogProps {
    open: boolean
    api?: ApiClient
    onClose: () => void
  }
  let { open, api = apiClient, onClose }: UserSettingsDialogProps = $props()

  // State ---------------------------------------------------------------------
  let settings = $state<UserSettingsRecord | null>(null)
  let displayName = $state('')
  let defaultModel = $state('deepseek/deepseek-chat-v3-0324')
  let loading = $state(false)
  let saving = $state(false)
  let saved = $state(false)
  let errorText = $state<string | null>(null)

  const isOpen = $derived(open)

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    if (!isOpen) return
    void loadSettings()
  })

  // Methods -------------------------------------------------------------------
  async function loadSettings(): Promise<void> {
    loading = true
    saved = false
    errorText = null
    try {
      const loaded = await api.getUserSettings()
      settings = loaded
      displayName = loaded.displayName
      defaultModel = loaded.defaultModel
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      loading = false
    }
  }

  async function saveSettings(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (saving) return
    saving = true
    saved = false
    errorText = null
    try {
      const updated = await api.updateUserSettings({
        displayName: displayName.trim(),
        defaultModel: defaultModel.trim(),
      })
      settings = updated
      saved = true
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      saving = false
    }
  }
</script>

{#if open}
  <Dialog
    open={true}
    onOpenChange={({ open: nextOpen }) => {
      if (!nextOpen) onClose()
    }}
  >
    <DialogBackdrop />
    <DialogContent class="max-w-lg" data-testid="user-settings-dialog">
      <DialogHeader class="flex flex-row items-start justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <DialogTitle class="text-sm font-semibold">User settings</DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            Local Diffagent host paths, OpenRouter provider status, and default model.
          </DialogDescription>
        </div>
        <DialogDismiss aria-label="Close user settings" data-testid="user-settings-close">
          <X size={14} />
        </DialogDismiss>
      </DialogHeader>

      {#if errorText}
        <div class="mt-3">
          <Notice variant="error">{errorText}</Notice>
        </div>
      {/if}

      {#if loading && !settings}
        <p class="py-8 text-center text-xs text-muted-foreground">Loading settings…</p>
      {:else if settings}
        <form class="mt-3 flex flex-col gap-3.5" onsubmit={saveSettings}>
          <div class="rounded-xl bg-muted/40 p-3 text-xs">
            <dl class="flex flex-col gap-2">
              <div class="flex items-center justify-between gap-3">
                <dt class="text-muted-foreground">Home directory</dt>
                <dd
                  class="max-w-72 truncate font-mono text-[11px] text-foreground"
                  data-testid="user-settings-home-dir"
                  title={settings.homeDir}
                >
                  {settings.homeDir}
                </dd>
              </div>
              <div class="flex items-center justify-between gap-3">
                <dt class="text-muted-foreground">Local API</dt>
                <dd
                  class="max-w-72 truncate font-mono text-[11px] text-foreground"
                  data-testid="user-settings-api-url"
                >
                  {api.baseUrl}
                </dd>
              </div>
              <div class="flex items-center justify-between gap-3">
                <dt class="text-muted-foreground">OpenRouter</dt>
                <dd
                  class="inline-flex items-center gap-1.5 font-mono text-[11px]"
                  data-testid="user-settings-provider-status"
                >
                  <span
                    class="inline-block size-1.5 rounded-full {settings.openRouterKeyConfigured
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'}"
                  ></span>
                  <span class="text-foreground">
                    {settings.openRouterKeyConfigured
                      ? 'OPENROUTER_API_KEY configured'
                      : 'OPENROUTER_API_KEY missing'}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          <Field>
            <FieldLabel class="text-xs font-medium text-muted-foreground">Display name</FieldLabel>
            <Input
              size="sm"
              data-testid="user-display-name"
              value={displayName}
              oninput={(event) => {
                displayName = (event.currentTarget as HTMLInputElement).value
                saved = false
              }}
            />
          </Field>

          <Field>
            <FieldLabel class="text-xs font-medium text-muted-foreground">
              Default OpenRouter model
            </FieldLabel>
            <Select
              items={[...MODEL_OPTIONS]}
              value={[defaultModel]}
              size="sm"
              onValueChange={({ value: next }) => {
                const picked = next[0]
                if (picked) {
                  defaultModel = picked
                  saved = false
                }
              }}
            >
              <SelectTrigger
                aria-label="Default OpenRouter model"
                data-testid="user-default-model"
                data-model-value={defaultModel}
                class="h-8 w-full justify-between font-mono text-xs"
              >
                <SelectValue placeholder="Select model" />
                <SelectIndicator>
                  <ChevronDown size={13} class="text-muted-foreground" />
                </SelectIndicator>
              </SelectTrigger>
              <SelectContent class="z-50">
                {#each MODEL_OPTIONS as item (item.value)}
                  <SelectItem {item} data-testid="user-model-option-{item.value}">
                    <SelectItemText class="font-mono text-xs">{item.label}</SelectItemText>
                    <SelectItemIndicator>
                      <Check size={12} />
                    </SelectItemIndicator>
                  </SelectItem>
                {/each}
              </SelectContent>
            </Select>
          </Field>

          <DialogFooter class="mt-1 flex items-center justify-between sm:justify-between">
            <div>
              {#if saved}
                <span
                  class="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                  data-testid="user-settings-saved"
                >
                  <span class="inline-block size-1.5 rounded-full bg-emerald-500"></span>
                  <span>Saved</span>
                </span>
              {/if}
            </div>

            <div class="flex items-center gap-2">
              <Button type="button" variant="outline" color="secondary" size="sm" onclick={onClose}>
                Close
              </Button>
              <Button
                type="submit"
                variant="solid"
                size="sm"
                disabled={saving}
                data-testid="user-settings-save"
              >
                {saving ? 'Saving…' : 'Save settings'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      {/if}
    </DialogContent>
  </Dialog>
{/if}
