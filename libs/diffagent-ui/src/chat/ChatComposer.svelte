<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { Button } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import ArrowUp from 'lucide-svelte/icons/arrow-up'
  import Square from 'lucide-svelte/icons/square'
  import { chatStyles } from './styles'
  import type { ChatComposerProps } from './types'

  // Constants -----------------------------------------------------------------
  const MAX_TEXTAREA_HEIGHT_PX = 176

  // Props ---------------------------------------------------------------------
  let {
    value,
    onInput,
    onSubmit,
    onCancel,
    placeholder = 'Message…',
    streaming = false,
    disabled = false,
    class: className = '',
  }: ChatComposerProps = $props()

  // State ---------------------------------------------------------------------
  let textareaEl = $state<HTMLTextAreaElement | null>(null)
  const canSend = $derived(value.trim().length > 0 && !disabled && !streaming)

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    void value
    resizeTextarea()
  })

  // Methods -------------------------------------------------------------------
  function resizeTextarea(): void {
    if (!textareaEl) return
    textareaEl.style.height = 'auto'
    const nextHeight = Math.min(textareaEl.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)
    textareaEl.style.height = `${nextHeight}px`
    textareaEl.style.overflowY =
      textareaEl.scrollHeight > MAX_TEXTAREA_HEIGHT_PX ? 'auto' : 'hidden'
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (canSend) onSubmit()
    }
  }
</script>

<Ark
  as="form"
  data-slot="chat-composer"
  data-testid="chat-composer"
  class={cn(chatStyles.floatingComposer(), className)}
  onsubmit={(event: SubmitEvent) => {
    event.preventDefault()
    if (canSend) onSubmit()
  }}
>
  <textarea
    bind:this={textareaEl}
    rows={1}
    class="max-h-44 min-h-6 w-full flex-1 resize-none bg-transparent py-1 text-[14px] leading-6 text-foreground placeholder:text-muted-foreground/75 focus:outline-none"
    {value}
    {placeholder}
    {disabled}
    data-testid="chat-composer-input"
    oninput={(event) => {
      onInput(event.currentTarget.value)
      resizeTextarea()
    }}
    onkeydown={handleKeyDown}></textarea>

  <div class="flex shrink-0 items-center pb-0.5">
    {#if streaming && onCancel}
      <Button
        type="button"
        variant="outline"
        color="danger"
        size="icon"
        class="size-8 rounded-xl"
        aria-label="Stop response"
        data-testid="chat-cancel-stream"
        onclick={onCancel}
      >
        <Square size={12} fill="currentColor" />
      </Button>
    {:else}
      <Button
        type="submit"
        variant="solid"
        color={canSend ? 'primary' : 'secondary'}
        size="icon"
        class="size-8 rounded-xl transition-colors {canSend
          ? 'bg-foreground text-background hover:bg-foreground/90'
          : 'bg-muted text-muted-foreground opacity-70'}"
        disabled={!canSend}
        aria-label="Send message"
        data-testid="chat-send-button"
      >
        <ArrowUp size={15} strokeWidth={2} />
      </Button>
    {/if}
  </div>
</Ark>
