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
  } from '@cloudvoyant/helical-svelte'
  import {
    listAvatars,
    PRIMARY_COLOR_SWATCHES,
    renderAvatarSvg,
    SECONDARY_COLOR_SWATCHES,
  } from 'diffagent-avatar'
  import type { CreateBotInput } from 'diffagent-db'
  import { AvatarPicker, type AvatarPickerOption } from 'diffagent-ui'
  import X from 'lucide-svelte/icons/x'

  // Constants -----------------------------------------------------------------
  const CATALOG = listAvatars()

  // Props ---------------------------------------------------------------------
  interface CreateBotDialogProps {
    open: boolean
    onClose: () => void
    onCreate: (input: CreateBotInput) => Promise<void>
  }
  let { open, onClose, onCreate }: CreateBotDialogProps = $props()

  // State ---------------------------------------------------------------------
  let name = $state('')
  let avatarId = $state('bot-01')
  let primaryColor = $state('#2563eb')
  let secondaryColor = $state('#93c5fd')
  let submitting = $state(false)
  let errorMessage = $state<string | null>(null)

  const previewSvg = $derived(renderAvatarSvg({ id: avatarId, primaryColor, secondaryColor }, 52))

  const pickerOptions = $derived<AvatarPickerOption[]>(
    CATALOG.map((item) => ({
      id: item.id,
      name: item.name,
      svg: renderAvatarSvg(
        {
          id: item.id,
          primaryColor: item.id === avatarId ? primaryColor : item.defaultPrimary,
          secondaryColor: item.id === avatarId ? secondaryColor : item.defaultSecondary,
        },
        24,
      ),
    })),
  )

  const canSubmit = $derived(name.trim().length > 0 && !submitting)

  // Methods -------------------------------------------------------------------
  function resetForm(): void {
    name = ''
    avatarId = 'bot-01'
    primaryColor = '#2563eb'
    secondaryColor = '#93c5fd'
    errorMessage = null
  }

  function handleSelectAvatar(nextId: string): void {
    avatarId = nextId
    const match = CATALOG.find((item) => item.id === nextId)
    if (match) {
      primaryColor = match.defaultPrimary
      secondaryColor = match.defaultSecondary
    }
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
        avatar: {
          id: avatarId,
          primaryColor,
          secondaryColor,
          shape: 'squircle',
        },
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
        <Field>
          <FieldLabel class="text-xs font-medium text-muted-foreground">Name</FieldLabel>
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

        <AvatarPicker
          avatars={pickerOptions}
          selectedId={avatarId}
          {previewSvg}
          {primaryColor}
          {secondaryColor}
          primarySwatches={PRIMARY_COLOR_SWATCHES}
          secondarySwatches={SECONDARY_COLOR_SWATCHES}
          onSelectAvatar={handleSelectAvatar}
          onPrimaryColorChange={(hex) => {
            primaryColor = hex
          }}
          onSecondaryColorChange={(hex) => {
            secondaryColor = hex
          }}
        />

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
