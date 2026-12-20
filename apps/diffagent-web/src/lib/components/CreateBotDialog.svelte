<script lang="ts">
  import type { AvatarShape, CreateBotInput } from 'diffagent-db'
  import { Button, Input } from '@cloudvoyant/helical-svelte'
  import X from 'lucide-svelte/icons/x'
  import BotAvatarBadge from './BotAvatarBadge.svelte'

  // Constants -----------------------------------------------------------------
  const SHAPES: readonly AvatarShape[] = ['squircle', 'circle', 'diamond', 'hex', 'triangle']

  const COLOR_SWATCHES = [
    { label: 'Cobalt', primary: '#2563eb', secondary: '#93c5fd' },
    { label: 'Violet', primary: '#7c3aed', secondary: '#ddd6fe' },
    { label: 'Emerald', primary: '#059669', secondary: '#a7f3d0' },
    { label: 'Amber', primary: '#d97706', secondary: '#fde68a' },
    { label: 'Crimson', primary: '#dc2626', secondary: '#fecaca' },
    { label: 'Slate', primary: '#1e293b', secondary: '#cbd5e1' },
  ] as const

  // Props ---------------------------------------------------------------------
  interface CreateBotDialogProps {
    open: boolean
    onClose: () => void
    onCreate: (input: CreateBotInput) => Promise<void>
  }
  let { open, onClose, onCreate }: CreateBotDialogProps = $props()

  // State ---------------------------------------------------------------------
  let name = $state('')
  let shape = $state<AvatarShape>('squircle')
  let colorIndex = $state(0)
  let submitting = $state(false)
  let errorMessage = $state<string | null>(null)

  const selectedSwatch = $derived(COLOR_SWATCHES[colorIndex] ?? COLOR_SWATCHES[0])
  const previewAvatar = $derived({
    id: 'bot-01',
    primaryColor: selectedSwatch.primary,
    secondaryColor: selectedSwatch.secondary,
    shape,
  })
  const canSubmit = $derived(name.trim().length > 0 && !submitting)

  // Methods -------------------------------------------------------------------
  function resetForm(): void {
    name = ''
    shape = 'squircle'
    colorIndex = 0
    errorMessage = null
  }

  function handleClose(): void {
    if (submitting) return
    resetForm()
    onClose()
  }

  async function handleSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (!canSubmit) return
    submitting = true
    errorMessage = null
    try {
      await onCreate({
        name: name.trim(),
        avatar: previewAvatar,
      })
      resetForm()
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err)
    } finally {
      submitting = false
    }
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
    role="presentation"
    data-testid="create-bot-backdrop"
    onclick={(event) => {
      if (event.target === event.currentTarget) handleClose()
    }}
  >
    <div
      class="w-full max-w-md rounded-xl border border-border bg-background p-5 text-foreground shadow-xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bot-heading"
      data-testid="create-bot-dialog"
    >
      <div class="flex items-center justify-between">
        <h2 id="create-bot-heading" class="text-sm font-semibold">New bot</h2>
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close dialog"
          onclick={handleClose}
        >
          <X size={15} />
        </button>
      </div>

      <form class="mt-4 flex flex-col gap-4" onsubmit={handleSubmit}>
        <div class="flex justify-center py-2">
          <BotAvatarBadge name={name || 'New Bot'} avatar={previewAvatar} size="lg" />
        </div>

        <label class="flex flex-col gap-1.5">
          <span class="text-xs font-medium text-foreground">Name</span>
          <Input
            value={name}
            oninput={(event) => {
              name = event.currentTarget.value
            }}
            placeholder="Incident Helper"
            data-testid="create-bot-name-input"
            autofocus
          />
        </label>

        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-medium text-foreground">Avatar shape</span>
          <div class="grid grid-cols-5 gap-2">
            {#each SHAPES as item (item)}
              <button
                type="button"
                class="flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-[11px] capitalize transition-colors {shape ===
                item
                  ? 'border-primary bg-accent/60 text-foreground'
                  : 'border-border bg-background text-muted-foreground hover:bg-accent/40'}"
                data-testid="create-bot-shape-{item}"
                aria-pressed={shape === item}
                onclick={() => {
                  shape = item
                }}
              >
                <BotAvatarBadge
                  name={name || 'DA'}
                  avatar={{ ...previewAvatar, shape: item }}
                  size="sm"
                />
              </button>
            {/each}
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-medium text-foreground">Color</span>
          <div class="flex items-center gap-2">
            {#each COLOR_SWATCHES as swatch, idx (swatch.primary)}
              <button
                type="button"
                class="h-7 w-7 rounded-full transition-transform {colorIndex === idx
                  ? 'scale-105 ring-2 ring-foreground ring-offset-2 ring-offset-background'
                  : 'hover:scale-105'}"
                style="background-color: {swatch.primary}"
                aria-label="Color {swatch.label}"
                aria-pressed={colorIndex === idx}
                data-testid="create-bot-color-{swatch.label.toLowerCase()}"
                onclick={() => {
                  colorIndex = idx
                }}
              ></button>
            {/each}
          </div>
        </div>

        <p class="text-[11px] text-muted-foreground">
          Scaffolds <code>SOUL.md</code> and <code>skills/</code> inside your local Diffagent agents directory
          automatically.
        </p>

        {#if errorMessage}
          <p
            class="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            role="alert"
          >
            {errorMessage}
          </p>
        {/if}

        <div class="mt-1 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onclick={handleClose}>Cancel</Button>
          <Button type="submit" size="sm" disabled={!canSubmit} data-testid="create-bot-submit">
            {submitting ? 'Creating…' : 'Create bot'}
          </Button>
        </div>
      </form>
    </div>
  </div>
{/if}
