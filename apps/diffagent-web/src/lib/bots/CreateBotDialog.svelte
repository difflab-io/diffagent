<script lang="ts">
  import type { AvatarShape, CreateBotInput } from 'diffagent-db'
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
    ToggleGroup,
    ToggleGroupItem,
  } from '@cloudvoyant/helical-svelte'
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
  <Dialog
    open={true}
    onOpenChange={({ open: nextOpen }) => {
      if (!nextOpen) handleClose()
    }}
  >
    <DialogBackdrop />
    <DialogContent class="max-w-md" data-testid="create-bot-dialog">
      <DialogHeader class="flex flex-row items-start justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <DialogTitle class="text-sm font-semibold">New bot</DialogTitle>
          <DialogDescription class="text-xs text-muted-foreground">
            Scaffolds <code>SOUL.md</code> and <code>skills/</code> in your local Diffagent directory.
          </DialogDescription>
        </div>
        <DialogDismiss aria-label="Close dialog">
          <X size={14} />
        </DialogDismiss>
      </DialogHeader>

      <form class="mt-3 flex flex-col gap-3.5" onsubmit={handleSubmit}>
        <div class="flex justify-center rounded-lg border border-border/60 bg-muted/20 py-3">
          <BotAvatarBadge name={name || 'New Bot'} avatar={previewAvatar} size="lg" />
        </div>

        <Field>
          <FieldLabel class="text-[11px] font-medium">Name</FieldLabel>
          <Input
            size="sm"
            value={name}
            oninput={(event) => {
              name = event.currentTarget.value
            }}
            placeholder="Incident Helper"
            data-testid="create-bot-name-input"
            autofocus
          />
        </Field>

        <Field>
          <FieldLabel class="text-[11px] font-medium">Avatar shape</FieldLabel>
          <ToggleGroup
            value={[shape]}
            multiple={false}
            aria-label="Avatar shape"
            class="grid grid-cols-5 gap-1.5"
            onValueChange={({ value: next }) => {
              const candidate = next[0] as AvatarShape | undefined
              if (candidate) shape = candidate
            }}
          >
            {#each SHAPES as item (item)}
              <ToggleGroupItem
                value={item}
                variant="outline"
                size="sm"
                data-testid="create-bot-shape-{item}"
                class="h-11 justify-center p-1.5"
              >
                <BotAvatarBadge
                  name={name || 'DA'}
                  avatar={{ ...previewAvatar, shape: item }}
                  size="sm"
                />
              </ToggleGroupItem>
            {/each}
          </ToggleGroup>
        </Field>

        <Field>
          <FieldLabel class="text-[11px] font-medium">Color</FieldLabel>
          <ToggleGroup
            value={[String(colorIndex)]}
            multiple={false}
            aria-label="Bot color"
            class="flex flex-wrap items-center gap-1.5"
            onValueChange={({ value: next }) => {
              const parsed = Number(next[0])
              if (!Number.isNaN(parsed)) colorIndex = parsed
            }}
          >
            {#each COLOR_SWATCHES as swatch, idx (swatch.primary)}
              <ToggleGroupItem
                value={String(idx)}
                variant="outline"
                size="sm"
                aria-label="Color {swatch.label}"
                title={swatch.label}
                data-testid="create-bot-color-{swatch.label.toLowerCase()}"
                class="size-7 rounded-full p-0 {colorIndex === idx
                  ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background'
                  : ''}"
              >
                <span class="block size-4 rounded-full" style="background-color: {swatch.primary}"
                ></span>
              </ToggleGroupItem>
            {/each}
          </ToggleGroup>
        </Field>

        {#if errorMessage}
          <Notice variant="error">{errorMessage}</Notice>
        {/if}

        <DialogFooter class="mt-1">
          <Button type="button" variant="outline" color="secondary" size="sm" onclick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!canSubmit} data-testid="create-bot-submit">
            {submitting ? 'Creating…' : 'Create bot'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
{/if}
